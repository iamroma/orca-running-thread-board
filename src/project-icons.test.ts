// Project icon lookup tests against a temporary Orca profile state DB.
import { assert, test } from 'orca/testing'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { createProjectIconStore, normalizeProjectIcon } from './project-icons.ts'

test('project icon store reads emoji / image icons by repo id and project source ids', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'rtb-project-icons-'))
  const dbPath = join(dir, 'profile-state.db')
  try {
    const db = new DatabaseSync(dbPath)
    db.exec('CREATE TABLE profile_state_documents (domain TEXT, payload TEXT)')
    const insert = db.prepare('INSERT INTO profile_state_documents (domain, payload) VALUES (?, ?)')
    insert.run('repos', JSON.stringify([
      { id: 'repo-a', displayName: 'a', repoIcon: { type: 'emoji', emoji: '😁' } },
      { id: 'repo-b', displayName: 'b', repoIcon: { type: 'image', src: 'data:image/png;base64,AAAA' } },
      { id: 'repo-c', displayName: 'c', repoIcon: null },
    ]))
    insert.run('projects', JSON.stringify([
      { id: 'repo-proj', sourceRepoIds: ['repo-src'], repoIcon: { type: 'emoji', emoji: '🐳' } },
      { id: 'bad', repoIcon: { type: 'image', src: 'javascript:alert(1)' } },
    ]))
    db.close()

    const store = createProjectIconStore({ dbPath, ttlMs: 1000, now: () => 0, log: () => {} })
    const icons = await store.icons()
    assert.deepEqual(icons['repo-a'], { kind: 'emoji', emoji: '😁' })
    assert.deepEqual(icons['repo-b'], { kind: 'image', dataUrl: 'data:image/png;base64,AAAA' })
    assert.deepEqual(icons['repo-proj'], { kind: 'emoji', emoji: '🐳' })
    assert.deepEqual(icons['repo-src'], { kind: 'emoji', emoji: '🐳' })
    assert.equal(icons['repo-c'], undefined)
    assert.equal(icons['bad'], undefined)
    assert.deepEqual(normalizeProjectIcon({ type: 'emoji', emoji: '' }), null)
    assert.deepEqual(normalizeProjectIcon('x'), null)
    store.close?.()

    const missing = createProjectIconStore({ dbPath: join(dir, 'missing.db'), log: () => {} })
    assert.deepEqual(await missing.icons(), {})
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
