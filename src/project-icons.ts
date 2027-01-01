// Reads project / repository icons configured in Orca's local profile state DB (read-only).
import { accessSync, constants } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import type { ProjectIcon } from './protocol.ts'

export type ProjectIconStore = {
  icons(): Promise<Record<string, ProjectIcon>>
  close?(): void
}

export type ProjectIconStoreOptions = {
  dbPath?: string | null
  env?: NodeJS.ProcessEnv
  home?: string
  platform?: NodeJS.Platform
  ttlMs?: number
  retryMs?: number
  now?: () => number
  log?: (message: string) => void
}

function cleanText(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const text = value.trim()
  return text.length > 0 ? text : null
}

export function normalizeProjectIcon(value: unknown): ProjectIcon | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const raw = value as Record<string, unknown>
  const type = cleanText(raw.type)?.toLowerCase() ?? ''
  if (type === 'emoji' || (!type && typeof raw.emoji === 'string')) {
    const emoji = cleanText(raw.emoji)
    return emoji && Array.from(emoji).length <= 16 ? { kind: 'emoji', emoji } : null
  }
  const src = cleanText(raw.src) ?? cleanText(raw.dataUrl) ?? cleanText(raw.image)
  if (src && src.startsWith('data:image/')) return { kind: 'image', dataUrl: src }
  return null
}

export function resolveProfileStateDbPath(
  env: NodeJS.ProcessEnv = process.env,
  home: string = homedir(),
  platform: NodeJS.Platform = process.platform,
): string | null {
  const roots: string[] = []
  const explicit = cleanText(env.RTB_PROFILE_STATE_DB_PATH)
  if (explicit) {
    try {
      accessSync(explicit, constants.R_OK)
      return explicit
    } catch {
      return null
    }
  }
  const userData = cleanText(env.ORCA_USER_DATA_PATH)
  if (userData) roots.push(userData)
  if (platform === 'darwin') {
    roots.push(
      join(home, 'Library', 'Application Support', 'Orca'),
      join(home, 'Library', 'Application Support', 'orca'),
    )
  } else if (platform === 'win32') {
    const appData = cleanText(env.APPDATA)
    const localAppData = cleanText(env.LOCALAPPDATA)
    if (appData) roots.push(join(appData, 'Orca'), join(appData, 'orca'))
    if (localAppData) roots.push(join(localAppData, 'Orca'), join(localAppData, 'orca'))
  } else {
    roots.push(
      join(home, '.config', 'Orca'),
      join(home, '.config', 'orca'),
      join(home, '.local', 'share', 'Orca'),
      join(home, '.local', 'share', 'orca'),
    )
  }
  for (const root of roots) {
    const candidate = join(root, 'profiles', 'local-default', 'profile-state.db')
    try {
      accessSync(candidate, constants.R_OK)
      return candidate
    } catch {
      // Try the next location.
    }
  }
  return null
}

type CacheEntry = { value: Record<string, ProjectIcon>; at: number }

export function createProjectIconStore(options: ProjectIconStoreOptions = {}): ProjectIconStore {
  const now = options.now ?? (() => Date.now())
  const ttlMs = options.ttlMs ?? 10_000
  const retryMs = options.retryMs ?? 30_000
  const env = options.env ?? process.env
  const home = options.home ?? homedir()
  const platform = options.platform ?? process.platform
  const log = options.log ?? (() => {})
  const logged = new Set<string>()
  let cache: CacheEntry | null = null
  let dbPathResolved: string | null | undefined = options.dbPath
  let retryAt = 0
  let sqliteUnavailable = false
  let db: any = null
  let statement: any = null

  const logOnce = (message: string): void => {
    if (logged.has(message)) return
    logged.add(message)
    try {
      log(message)
    } catch {
      // Logging must never break the board.
    }
  }

  const resetDb = (): void => {
    try {
      statement?.finalize?.()
    } catch {
      // ignore
    }
    try {
      db?.close?.()
    } catch {
      // ignore
    }
    statement = null
    db = null
  }

  const loadDb = async (): Promise<any | null> => {
    if (db) return db
    if (sqliteUnavailable) return null
    try {
      const module: any = await import('node:sqlite')
      const DatabaseSync = module?.DatabaseSync ?? module?.default?.DatabaseSync
      if (typeof DatabaseSync !== 'function') {
        sqliteUnavailable = true
        logOnce('当前 Node 不提供 node:sqlite，项目图标仅显示默认图标')
        return null
      }
      if (dbPathResolved === undefined) {
        dbPathResolved = resolveProfileStateDbPath(env, home, platform)
      }
      if (!dbPathResolved) {
        retryAt = now() + retryMs
        dbPathResolved = undefined
        return null
      }
      const opened = new DatabaseSync(dbPathResolved, { readOnly: true })
      try {
        opened.exec('PRAGMA query_only = ON')
        opened.exec('PRAGMA busy_timeout = 500')
      } catch {
        // Best effort; the connection is already read-only and only SELECTs run.
      }
      statement = opened.prepare(
        "SELECT domain, payload FROM profile_state_documents WHERE domain IN ('repos', 'projects')",
      )
      db = opened
      retryAt = 0
      return db
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      logOnce(`无法只读打开 Orca 项目图标数据库，项目仅显示默认图标：${message}`)
      retryAt = now() + retryMs
      resetDb()
      return null
    }
  }

  const readIcons = async (): Promise<Record<string, ProjectIcon>> => {
    const database = await loadDb()
    if (!database || !statement) return {}
    const out: Record<string, ProjectIcon> = {}
    try {
      for (const row of statement.all()) {
        let parsed: unknown
        try {
          parsed = JSON.parse(String(row.payload))
        } catch {
          continue
        }
        if (!Array.isArray(parsed)) continue
        const domain = String(row.domain)
        if (domain === 'projects') {
          for (const entry of parsed) {
            if (!entry || typeof entry !== 'object') continue
            const value = entry as Record<string, unknown>
            const icon = normalizeProjectIcon(value.repoIcon)
            if (!icon) continue
            const id = cleanText(value.id)
            if (id) out[id] = icon
            for (const sourceId of Array.isArray(value.sourceRepoIds) ? value.sourceRepoIds : []) {
              const repoId = cleanText(sourceId)
              if (repoId) out[repoId] = icon
            }
          }
        } else {
          for (const entry of parsed) {
            if (!entry || typeof entry !== 'object') continue
            const value = entry as Record<string, unknown>
            const icon = normalizeProjectIcon(value.repoIcon)
            if (!icon) continue
            const id = cleanText(value.id)
            if (id) out[id] = icon
          }
        }
      }
      return out
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      logOnce(`读取 Orca 项目图标失败，项目仅显示默认图标：${message}`)
      retryAt = now() + retryMs
      resetDb()
      return {}
    }
  }

  return {
    async icons(): Promise<Record<string, ProjectIcon>> {
      const at = now()
      if (cache && at - cache.at < ttlMs) return cache.value
      if (at < retryAt) return cache?.value ?? {}
      const value = await readIcons()
      cache = { value, at }
      return value
    },
    close(): void {
      resetDb()
      cache = null
    },
  }
}
