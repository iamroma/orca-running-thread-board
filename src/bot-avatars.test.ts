// Local bot avatar lookup tests against temporary bot folders and mascot assets.
import { assert, test } from 'orca/testing'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createBotAvatarStore } from './bot-avatars.ts'

test('bot avatar store reads uploaded images, mascot SVG assets and emoji, with letter fallback', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'rtb-bot-avatars-'))
  const botsRoot = join(dir, 'bots')
  const assetsDir = join(dir, 'assets')
  try {
    mkdirSync(join(botsRoot, 'upload-bot'), { recursive: true })
    writeFileSync(join(botsRoot, 'upload-bot', 'bot.json'), JSON.stringify({
      id: 'b-upload', name: '上传', avatar: 'upload:abc123',
    }))
    writeFileSync(join(botsRoot, 'upload-bot', 'avatar.png'), Buffer.from([137, 80, 78, 71]))

    mkdirSync(join(botsRoot, 'mascot-bot'), { recursive: true })
    writeFileSync(join(botsRoot, 'mascot-bot', 'bot.json'), JSON.stringify({
      id: 'b-mascot', name: '吉祥物', avatar: 'mascot:J1',
    }))
    mkdirSync(assetsDir, { recursive: true })
    writeFileSync(join(assetsDir, 'J1-AbCdEf.svg'), '<svg xmlns="http://www.w3.org/2000/svg"></svg>')

    mkdirSync(join(botsRoot, 'emoji-bot'), { recursive: true })
    writeFileSync(join(botsRoot, 'emoji-bot', 'bot.json'), JSON.stringify({
      id: 'b-emoji', name: '表情', avatar: '🐳',
    }))

    mkdirSync(join(botsRoot, 'plain-bot'), { recursive: true })
    writeFileSync(join(botsRoot, 'plain-bot', 'bot.json'), JSON.stringify({
      id: 'b-plain', name: '普通',
    }))

    const store = createBotAvatarStore({ botsRoot, assetsDir, ttlMs: 1000, now: () => 0, log: () => {} })
    const profiles = await store.profiles()
    assert.deepEqual(profiles, {
      'b-upload': 'upload:abc123',
      'b-mascot': 'mascot:J1',
      'b-emoji': '🐳',
      'b-plain': null,
    })

    const uploaded = await store.resolve('b-upload')
    assert.equal(uploaded?.kind, 'image')
    assert.ok(uploaded?.kind === 'image' && uploaded.dataUrl.startsWith('data:image/png;base64,'))
    const mascot = await store.resolve('b-mascot')
    assert.equal(mascot?.kind, 'image')
    assert.ok(mascot?.kind === 'image' && mascot.dataUrl.startsWith('data:image/svg+xml;base64,'))
    assert.deepEqual(await store.resolve('b-emoji'), { kind: 'emoji', emoji: '🐳' })
    assert.equal(await store.resolve('b-plain'), null)
    assert.equal(await store.resolve('missing', null), null)
    assert.equal(await store.resolve('missing', 'mascot:J1')?.then((value) => value?.kind), 'image')

    // A missing upload file falls back cleanly.
    const noFile = createBotAvatarStore({ botsRoot: join(dir, 'absent'), assetsDir: null, log: () => {} })
    assert.deepEqual(await noFile.profiles(), {})
    assert.equal(await noFile.resolve('b-upload', 'upload:abc123'), null)
    store.close?.()
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
