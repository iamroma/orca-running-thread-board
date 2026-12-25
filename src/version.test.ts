import { assert, test } from 'orca/testing'
import { readFileSync } from 'node:fs'
import { readPluginVersion } from './version.ts'

test('the version comes from the manifest, and a missing or invalid one is left out', () => {
  const manifest = JSON.parse(readFileSync(new URL('../orca-plugin.json', import.meta.url), 'utf8'))
  assert.equal(readPluginVersion(), manifest.version)
  assert.equal(readPluginVersion(new URL('./no-such-manifest.json', import.meta.url)), null)
  assert.equal(readPluginVersion(new URL('data:application/json,{}')), null)
})
