// The installed version, read from the manifest so a release only has to change it there.
import { readFileSync } from 'node:fs'

/** Null when the manifest is unreadable or odd; the panel then simply shows no version. */
export function readPluginVersion(manifest: URL = new URL('../orca-plugin.json', import.meta.url)): string | null {
  try {
    const version = JSON.parse(readFileSync(manifest, 'utf8'))?.version
    return typeof version === 'string' && /^\d[\w.+-]{0,39}$/.test(version) ? version : null
  } catch {
    return null
  }
}
