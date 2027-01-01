// Local session provider/model lookup tests against a temporary SQLite DB.
import { assert, test } from 'orca/testing'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import {
  createSessionModelReader,
  normalizeSessionModelInfo,
  parseSessionRecordJson,
  resolveSessionDbPath,
} from './session-models.ts'

test('parseSessionRecordJson extracts provider, options.model and createdAt defensively', () => {
  assert.deepEqual(
    parseSessionRecordJson(JSON.stringify({
      provider: 'pi',
      options: { model: 'easyrouter-agent/deepseek-v4.1-flash', effort: 'high' },
      createdAt: 1797865380276,
    })),
    { provider: 'pi', model: 'easyrouter-agent/deepseek-v4.1-flash', effort: 'high', createdAt: 1797865380276 },
  )
  assert.deepEqual(
    parseSessionRecordJson(JSON.stringify({ provider: 'opencode' })),
    { provider: 'opencode', model: null, createdAt: null },
  )
  assert.deepEqual(
    parseSessionRecordJson(JSON.stringify({ model: 'top-level-model' })),
    { provider: null, model: 'top-level-model', createdAt: null },
  )
  // A record with only createdAt still carries the real creation time for sorting.
  assert.deepEqual(
    parseSessionRecordJson(JSON.stringify({ createdAt: 1797865380276 })),
    { provider: null, model: null, createdAt: 1797865380276 },
  )
  assert.deepEqual(
    parseSessionRecordJson(JSON.stringify({ createdAt: 1797865380 })),
    { provider: null, model: null, createdAt: 1797865380000 },
  )
  assert.equal(parseSessionRecordJson(JSON.stringify({ createdAt: 'bad' })), null)
  assert.equal(parseSessionRecordJson('not json'), null)
  assert.equal(parseSessionRecordJson('{}'), null)
  assert.equal(parseSessionRecordJson(null), null)
  assert.equal(normalizeSessionModelInfo('  ', ''), null)
  assert.deepEqual(normalizeSessionModelInfo(' pi ', ' m '), { provider: 'pi', model: 'm', createdAt: null })
  assert.deepEqual(
    normalizeSessionModelInfo(' pi ', ' m ', 1797865380276),
    { provider: 'pi', model: 'm', createdAt: 1797865380276 },
  )
})

test('session model reader caches, refreshes after TTL, and survives malformed rows', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'rtb-session-models-'))
  const dbPath = join(dir, 'agent-session-domain.db')
  const cleanup = (): void => { rmSync(dir, { recursive: true, force: true }) }
  try {
    const db = new DatabaseSync(dbPath)
    db.exec('CREATE TABLE agent_session_records (session_id TEXT PRIMARY KEY, record_json TEXT NOT NULL)')
    const insert = db.prepare('INSERT INTO agent_session_records (session_id, record_json) VALUES (?, ?)')
    insert.run('s-pi', JSON.stringify({ provider: 'pi', options: { model: 'model-a', effort: 'high' }, updatedAt: 1, createdAt: 1797865380276 }))
    insert.run('s-opencode', JSON.stringify({ provider: 'opencode', options: { effort: 'x' }, updatedAt: 2 }))
    insert.run('s-only-time', JSON.stringify({ createdAt: 1797865000000 }))
    insert.run('s-bad', '{malformed')
    db.close()

    let clock = 0
    const logs: string[] = []
    const reader = createSessionModelReader({
      dbPath,
      ttlMs: 1000,
      missingTtlMs: 500,
      retryMs: 100,
      now: () => clock,
      log: (message) => logs.push(message),
    })

    const first = await reader.get(['s-pi', 's-opencode', 's-only-time', 's-bad', 's-missing', 's-pi'])
    assert.deepEqual(first['s-pi'], { provider: 'pi', model: 'model-a', effort: 'high', createdAt: 1797865380276 })
    assert.deepEqual(first['s-opencode'], { provider: 'opencode', model: null, effort: 'x', createdAt: null })
    assert.deepEqual(first['s-only-time'], { provider: null, model: null, createdAt: 1797865000000 })
    assert.equal(first['s-bad'], undefined)
    assert.equal(first['s-missing'], undefined)
    assert.ok(logs.some((line) => line.includes('JSON 无效')))

    // Update the temp DB (not Orca's DB); within TTL the cached value is used.
    const writer = new DatabaseSync(dbPath)
    writer.prepare('UPDATE agent_session_records SET record_json = ? WHERE session_id = ?')
      .run(JSON.stringify({ provider: 'pi', options: { model: 'model-b' }, createdAt: 1797865390000 }), 's-pi')
    writer.prepare('UPDATE agent_session_records SET record_json = ? WHERE session_id = ?')
      .run(JSON.stringify({ provider: 'opencode', createdAt: 'bad' }), 's-opencode')
    writer.close()

    clock += 900
    const cached = await reader.get(['s-pi', 's-opencode'])
    assert.deepEqual(cached['s-pi'], { provider: 'pi', model: 'model-a', effort: 'high', createdAt: 1797865380276 })
    assert.deepEqual(cached['s-opencode'], { provider: 'opencode', model: null, effort: 'x', createdAt: null })

    // Past TTL the reader refreshes and sees model/time changes (/model mid-session).
    clock += 200
    const refreshed = await reader.get(['s-pi', 's-opencode'])
    assert.deepEqual(refreshed['s-pi'], { provider: 'pi', model: 'model-b', createdAt: 1797865390000 })
    // Malformed createdAt degrades to null without losing provider/model or crashing.
    assert.deepEqual(refreshed['s-opencode'], { provider: 'opencode', model: null, createdAt: null })

    // Malformed row warning is logged once even when the missing cache expires and queries again.
    clock += 600
    const again = await reader.get(['s-bad', 's-opencode'])
    assert.equal(again['s-opencode']?.provider, 'opencode')
    assert.equal(logs.filter((line) => line.includes('JSON 无效')).length, 1)

    reader.close?.()
  } finally {
    cleanup()
  }
})

test('session model falls back to the pi transcript when options.model is empty', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'rtb-session-transcript-'))
  const dbPath = join(dir, 'agent-session-domain.db')
  const transcript = join(dir, 'pi-session.jsonl')
  const tailTranscript = join(dir, 'pi-session-tail.jsonl')
  try {
    writeFileSync(transcript, [
      JSON.stringify({ type: 'session', version: 3, id: 'pi-1' }),
      JSON.stringify({ type: 'model_change', provider: 'easyrouter-agent', modelId: 'deepseek-v4.1-flash', timestamp: '2026-12-22T02:54:19.453Z' }),
      JSON.stringify({ type: 'thinking_level_change', thinkingLevel: 'medium', timestamp: '2026-12-22T02:54:19.453Z' }),
      JSON.stringify({ type: 'thinking_level_change', thinkingLevel: 'high', timestamp: '2026-12-22T02:54:19.607Z' }),
      JSON.stringify({ type: 'message', role: 'user', text: 'hi' }),
    ].join('\n'))
    // Past the 64KB head: the only model_change / effort is at the tail.
    writeFileSync(tailTranscript, [
      JSON.stringify({ type: 'message', text: 'x'.repeat(1000) }),
      ...Array.from({ length: 80 }, (_, i) => JSON.stringify({ type: 'message', id: i, text: 'y'.repeat(1000) })),
      JSON.stringify({ type: 'model_change', provider: 'easyrouter-agent', modelId: 'deepseek-v4.1-pro', timestamp: '2026-12-23T02:54:19.453Z' }),
      JSON.stringify({ type: 'thinking_level_change', thinkingLevel: 'xhigh', timestamp: '2026-12-23T02:54:19.607Z' }),
    ].join('\n'))

    const db = new DatabaseSync(dbPath)
    db.exec('CREATE TABLE agent_session_records (session_id TEXT PRIMARY KEY, record_json TEXT NOT NULL)')
    const insert = db.prepare('INSERT INTO agent_session_records (session_id, record_json) VALUES (?, ?)')
    const handle = (nativeId: string) => [{ handle: { transport: 'jsonl-rpc', agent: 'pi', nativeId } }]
    insert.run('s-pi-fallback', JSON.stringify({
      provider: 'pi', options: {}, createdAt: 1797907997002, providerHandleChain: handle(transcript),
    }))
    insert.run('s-pi-direct', JSON.stringify({
      provider: 'pi', options: { model: 'direct/model', effort: 'low' }, providerHandleChain: handle(transcript),
    }))
    insert.run('s-pi-tail', JSON.stringify({
      provider: 'pi', options: {}, providerHandleChain: handle(tailTranscript),
    }))
    insert.run('s-pi-gone', JSON.stringify({
      provider: 'pi', options: {}, providerHandleChain: handle(join(dir, 'missing.jsonl')),
    }))
    insert.run('s-agy', JSON.stringify({
      provider: 'antigravity',
      providerHandleChain: [{
        handle: {
          transport: 'acp', agent: 'antigravity', nativeId: 'agy-uuid',
          resumeCursor: JSON.stringify({ v: 1, auth: 'agy-login', model: 'gemini-4-neon-high', mcp: [] }),
        },
      }],
    }))
    insert.run('s-agy-plain', JSON.stringify({
      provider: 'antigravity',
      providerHandleChain: [{
        handle: {
          transport: 'acp', agent: 'antigravity', nativeId: 'agy-plain',
          resumeCursor: JSON.stringify({ v: 1, model: 'gemini-4-neon' }),
        },
      }],
    }))
    db.close()

    const reader = createSessionModelReader({ dbPath, log: () => {} })
    const found = await reader.get(['s-pi-fallback', 's-pi-direct', 's-pi-tail', 's-pi-gone', 's-agy', 's-agy-plain'])
    assert.deepEqual(found['s-pi-fallback'], {
      provider: 'pi',
      model: 'easyrouter-agent/deepseek-v4.1-flash',
      effort: 'high',
      createdAt: 1797907997002,
    })
    assert.deepEqual(found['s-pi-direct'], {
      provider: 'pi',
      model: 'direct/model',
      effort: 'low',
      createdAt: null,
    }, 'DB options.model / effort stay authoritative')
    assert.deepEqual(found['s-pi-tail'], {
      provider: 'pi',
      model: 'easyrouter-agent/deepseek-v4.1-pro',
      effort: 'xhigh',
      createdAt: null,
    }, 'model_change / thinking_level_change at the tail are found')
    assert.deepEqual(found['s-pi-gone'], { provider: 'pi', model: null, createdAt: null })
    assert.deepEqual(found['s-agy'], {
      provider: 'antigravity',
      model: 'gemini-4-neon',
      effort: 'high',
      createdAt: null,
    }, 'antigravity model / effort fallback from the resume cursor')
    assert.deepEqual(found['s-agy-plain'], {
      provider: 'antigravity',
      model: 'gemini-4-neon',
      createdAt: null,
    })
    reader.close?.()
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('missing session DB is logged once and degrades to an empty model map', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'rtb-session-models-missing-'))
  try {
    const logs: string[] = []
    const reader = createSessionModelReader({
      dbPath: join(dir, 'does-not-exist.db'),
      retryMs: 10_000,
      now: () => 5000,
      log: (message) => logs.push(message),
    })
    const first = await reader.get(['sess-1'])
    assert.deepEqual(first, {})
    const second = await reader.get(['sess-1'])
    assert.deepEqual(second, {})
    assert.equal(logs.length, 1)
    assert.ok(logs[0].includes('无法只读打开 Orca 会话数据库'))
    reader.close?.()
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('resolveSessionDbPath prefers ORCA_USER_DATA_PATH and checks the file exists', () => {
  const dir = mkdtempSync(join(tmpdir(), 'rtb-session-path-'))
  try {
    const dbPath = join(dir, 'agent-session-domain.db')
    const db = new DatabaseSync(dbPath)
    db.exec('CREATE TABLE agent_session_records (session_id TEXT PRIMARY KEY, record_json TEXT NOT NULL)')
    db.close()
    assert.equal(
      resolveSessionDbPath({ ORCA_USER_DATA_PATH: dir }, '/nonexistent-home', 'linux'),
      dbPath,
    )
    assert.equal(resolveSessionDbPath({ ORCA_USER_DATA_PATH: join(dir, 'missing') }, '/nonexistent-home', 'linux'), null)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
