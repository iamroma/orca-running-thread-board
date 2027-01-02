// Antigravity provider-internal child work tests against temporary DB / agy-sessions files.
import { assert, test } from 'orca/testing'
import { appendFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { createProviderChildTaskReader } from './provider-child-tasks.ts'

test('provider child task reader lists antigravity subagents and running background commands', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'rtb-provider-child-'))
  const dbPath = join(dir, 'agent-session-domain.db')
  const sessionsRoot = join(dir, 'agy-sessions')
  try {
    const db = new DatabaseSync(dbPath)
    db.exec('CREATE TABLE agent_session_records (session_id TEXT PRIMARY KEY, record_json TEXT NOT NULL)')
    const insert = db.prepare('INSERT INTO agent_session_records (session_id, record_json) VALUES (?, ?)')
    insert.run('s-agy', JSON.stringify({
      provider: 'antigravity',
      providerHandleChain: [{ handle: { transport: 'acp', agent: 'antigravity', nativeId: 'conv-1' } }],
    }))
    insert.run('s-pi', JSON.stringify({
      provider: 'pi',
      providerHandleChain: [{ handle: { transport: 'jsonl-rpc', agent: 'pi', nativeId: '/tmp/x.jsonl' } }],
    }))
    db.close()

    const generated = join(sessionsRoot, 'slot-a', 'brain', 'conv-1', '.system_generated')
    mkdirSync(join(generated, 'subagents'), { recursive: true })
    mkdirSync(join(generated, 'logs'), { recursive: true })
    writeFileSync(join(generated, 'subagents', 'sub-1.json'), JSON.stringify({
      conversationId: 'sub-1',
      subagentDescriptor: { typeName: 'self', role: 'Data Sync Auditor' },
      state: 'SUBAGENT_STATE_ALIVE',
    }))
    writeFileSync(join(generated, 'subagents', 'sub-2.json'), JSON.stringify({
      conversationId: 'sub-2',
      subagentDescriptor: { typeName: 'research' },
      state: 'SUBAGENT_STATE_KILLED',
    }))
    writeFileSync(join(generated, 'subagents', 'sub-3.json'), JSON.stringify({
      conversationId: 'sub-3',
      subagentDescriptor: { role: 'Finished Researcher' },
      state: 'SUBAGENT_STATE_ALIVE',
    }))
    const completedDir = join(sessionsRoot, 'slot-a', 'brain', 'sub-3', '.system_generated', 'logs')
    mkdirSync(completedDir, { recursive: true })
    writeFileSync(join(completedDir, 'transcript.jsonl'), JSON.stringify({
      step_index: 2, type: 'PLANNER_RESPONSE', status: 'DONE', created_at: '2027-01-02T03:00:00Z',
      content: 'done', tool_calls: [],
    }) + '\n')
    const nestedDir = join(sessionsRoot, 'slot-a', 'brain', 'sub-1', '.system_generated', 'logs')
    mkdirSync(nestedDir, { recursive: true })
    writeFileSync(join(nestedDir, 'transcript.jsonl'), JSON.stringify({
      step_index: 1, type: 'GENERIC', status: 'RUNNING', created_at: '2027-01-02T04:00:05Z',
      content: 'Tool is running as a background task with task id: sub-1/task-9\nTask Description: python3 sub.py\n',
    }) + '\n')
    const transcript = join(generated, 'logs', 'transcript.jsonl')
    writeFileSync(transcript, [
      JSON.stringify({
        step_index: 1, type: 'GENERIC', status: 'RUNNING', created_at: '2027-01-02T04:00:00Z',
        content: 'Created At: 2027-01-02T12:00:00+08:00\nTool is running as a background task with task id: conv-1/task-1\nTask Description: sleep 10\nmore lines\n',
      }),
      JSON.stringify({
        step_index: 2, type: 'GENERIC', status: 'RUNNING', created_at: '2027-01-02T04:00:10Z',
        content: 'Tool is running as a background task with task id: conv-1/task-2\nTask Description: python3 long.py\n',
      }),
      JSON.stringify({
        step_index: 3, type: 'GENERIC', status: 'RUNNING',
        content: 'Task "conv-1/task-2" cancelled.',
      }),
      JSON.stringify({
        step_index: 4, type: 'GENERIC', status: 'RUNNING', created_at: '2027-01-02T04:00:20Z',
        content: 'Tool is running as a background task with task id: conv-1/task-3\nTask Description: ./run.sh\n',
      }),
      JSON.stringify({
        step_index: 5, type: 'SYSTEM_MESSAGE', status: 'DONE',
        content: '[Message] timestamp=2027-01-02T04:01:00Z sender=conv-1/task-3 priority=MESSAGE_PRIORITY_HIGH content=Task id "conv-1/task-3" finished with result: ok',
      }),
    ].join('\n') + '\n')

    const reader = createProviderChildTaskReader({ dbPath, sessionsRoot, log: () => {} })
    const first = await reader.read(['s-agy', 's-pi'])
    const subagents = first.filter((task) => task.variant === 'subagent')
    assert.deepEqual(subagents.map((task) => [task.name, task.status]).sort(), [
      ['Data Sync Auditor', 'working'],
      ['Finished Researcher', 'done'],
      ['research', 'done'],
    ])
    const commands = first.filter((task) => task.variant === 'command')
    const parentCommand = commands.find((task) => task.id === 'conv-1/task-1')
    assert.deepEqual(parentCommand && [parentCommand.id, parentCommand.name, parentCommand.status], [
      'conv-1/task-1', 'sleep 10', 'working',
    ])
    assert.equal(parentCommand?.startedAt, Date.parse('2027-01-02T04:00:00Z'))
    const nestedCommand = commands.find((task) => task.id === 'sub-1/task-9')
    assert.deepEqual(nestedCommand && [nestedCommand.name, nestedCommand.status, nestedCommand.parentTaskId], [
      'python3 sub.py', 'working', 'sub-1',
    ])

    appendFileSync(transcript, [
      JSON.stringify({
        step_index: 6, type: 'SYSTEM_MESSAGE', status: 'DONE',
        content: '[Message] timestamp=2027-01-02T04:02:00Z sender=conv-1/task-1 priority=MESSAGE_PRIORITY_HIGH content=Task id "conv-1/task-1" finished with result: ok',
      }),
      JSON.stringify({
        step_index: 7, type: 'GENERIC', status: 'RUNNING', created_at: '2027-01-02T04:03:00Z',
        content: 'Tool is running as a background task with task id: conv-1/task-4\nTask Description: npm test\n',
      }),
    ].join('\n') + '\n')
    const second = await reader.read(['s-agy'])
    assert.ok(second.some((task) => task.variant === 'command' && task.id === 'conv-1/task-4'))
    assert.ok(second.some((task) => task.variant === 'command' && task.id === 'sub-1/task-9'), 'nested command stays while its subagent runs')
    assert.ok(!second.some((task) => task.variant === 'command' && task.id === 'conv-1/task-1'))
    reader.close?.()

    const missing = createProviderChildTaskReader({ dbPath: join(dir, 'missing.db'), log: () => {} })
    assert.deepEqual(await missing.read(['s-agy']), [])
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
