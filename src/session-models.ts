// Read-only lookup of each Orca session's provider/model from the local
// agent-session-domain.db. Node's built-in node:sqlite is used when available;
// every failure (missing DB/module, busy/locked DB, malformed JSON) is logged
// once and degrades to agent-only information.
import { accessSync, closeSync, constants, openSync, readSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

export type SessionModelInfo = {
  provider: string | null
  model: string | null
  /** Reasoning effort / thinking level, when the session record or transcript has one. */
  effort?: string | null
  /** Real session creation time from record_json.createdAt (epoch ms), when present. */
  createdAt: number | null
}

export type SessionModelReader = {
  get(sessionIds: string[]): Promise<Record<string, SessionModelInfo>>
  close?(): void
}

export type SessionModelReaderOptions = {
  /** Explicit DB path (tests / unusual installs). */
  dbPath?: string | null
  env?: NodeJS.ProcessEnv
  home?: string
  platform?: NodeJS.Platform
  /** How long a found provider/model is trusted before re-reading the DB. */
  ttlMs?: number
  /** How long an absent record is trusted before re-reading the DB. */
  missingTtlMs?: number
  /** Backoff after a DB open/query failure. */
  retryMs?: number
  now?: () => number
  log?: (message: string) => void
}

function cleanText(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  return trimmed.length > 0 ? trimmed : null
}

function cleanTimestamp(value: unknown): number | null {
  if (typeof value === 'number') {
    if (!Number.isFinite(value) || value <= 0) return null
    return value < 1e11 ? Math.round(value * 1000) : value
  }
  if (typeof value === 'string') {
    const text = value.trim()
    if (!text) return null
    if (/^\d+(?:\.\d+)?$/.test(text)) return cleanTimestamp(Number(text))
    const at = Date.parse(text)
    return Number.isFinite(at) && at > 0 ? at : null
  }
  return null
}

export function normalizeSessionModelInfo(provider: unknown, model: unknown, createdAt?: unknown, effort?: unknown): SessionModelInfo | null {
  const p = cleanText(provider)
  const m = cleanText(model)
  const c = cleanTimestamp(createdAt)
  const e = cleanText(effort)
  if (!p && !m && c === null) return null
  const info: SessionModelInfo = { provider: p, model: m, createdAt: c }
  if (e) info.effort = e
  return info
}

// Parses a raw record_json row (used by tests and as a defensive reference for the
// shape the SQL JSON extraction reads: provider + options.model + createdAt).
export function parseSessionRecordJson(recordJson: unknown): SessionModelInfo | null {
  if (typeof recordJson !== 'string' || recordJson.length === 0) return null
  let record: unknown
  try {
    record = JSON.parse(recordJson)
  } catch {
    return null
  }
  if (!record || typeof record !== 'object') return null
  const value = record as Record<string, unknown>
  const options = value.options && typeof value.options === 'object'
    ? (value.options as Record<string, unknown>)
    : null
  const provider = cleanText(value.provider)
  const model = cleanText(options?.model) ?? cleanText(value.model)
  const effort = cleanText(options?.effort) ?? cleanText(value.effort)
    ?? cleanText(options?.reasoningEffort) ?? cleanText(options?.thinkingLevel)
  return normalizeSessionModelInfo(provider, model, value.createdAt, effort)
}

export function resolveSessionDbPath(
  env: NodeJS.ProcessEnv = process.env,
  home: string = homedir(),
  platform: NodeJS.Platform = process.platform,
): string | null {
  const candidates: string[] = []
  const explicit = cleanText(env.RTB_SESSION_DB_PATH)
  if (explicit) candidates.push(explicit)
  const userData = cleanText(env.ORCA_USER_DATA_PATH)
  if (userData) candidates.push(join(userData, 'agent-session-domain.db'))
  if (platform === 'darwin') {
    candidates.push(join(home, 'Library', 'Application Support', 'Orca', 'agent-session-domain.db'))
    candidates.push(join(home, 'Library', 'Application Support', 'orca', 'agent-session-domain.db'))
  } else if (platform === 'win32') {
    const appData = cleanText(env.APPDATA)
    if (appData) {
      candidates.push(join(appData, 'Orca', 'agent-session-domain.db'))
      candidates.push(join(appData, 'orca', 'agent-session-domain.db'))
    }
  } else {
    candidates.push(join(home, '.config', 'Orca', 'agent-session-domain.db'))
    candidates.push(join(home, '.config', 'orca', 'agent-session-domain.db'))
    candidates.push(join(home, '.local', 'share', 'Orca', 'agent-session-domain.db'))
    candidates.push(join(home, '.local', 'share', 'orca', 'agent-session-domain.db'))
  }
  for (const candidate of candidates) {
    try {
      accessSync(candidate, constants.R_OK)
      return candidate
    } catch {
      // Try the next location.
    }
  }
  return null
}

type CacheEntry = {
  value: SessionModelInfo | null
  at: number
  expiresAt: number
}

const QUERY = [
  'SELECT',
  '  CASE WHEN json_valid(record_json) THEN json_extract(record_json, \'$.provider\') END AS provider,',
  '  CASE WHEN json_valid(record_json) THEN json_extract(record_json, \'$.options.model\') END AS model,',
  '  CASE WHEN json_valid(record_json) THEN json_extract(record_json, \'$.model\') END AS top_model,',
  '  CASE WHEN json_valid(record_json) THEN json_extract(record_json, \'$.options.effort\') END AS effort,',
  '  CASE WHEN json_valid(record_json) THEN json_extract(record_json, \'$.effort\') END AS top_effort,',
  '  CASE WHEN json_valid(record_json) THEN json_extract(record_json, \'$.createdAt\') END AS created_at,',
  '  CASE WHEN json_valid(record_json) THEN json_extract(record_json, \'$.providerHandleChain\') END AS handle_chain,',
  '  json_valid(record_json) AS valid',
  'FROM agent_session_records WHERE session_id = ?',
].join('\n')

const TRANSCRIPT_CHUNK_BYTES = 64 * 1024

function combineProviderModel(provider: unknown, model: unknown): string | null {
  const p = cleanText(provider)
  const m = cleanText(model)
  if (!m) return null
  if (!p || m.includes('/')) return m
  return `${p}/${m}`
}

function readRange(fd: number, position: number, length: number): string {
  const buffer = Buffer.alloc(length)
  const read = readSync(fd, buffer, 0, length, position)
  return buffer.toString('utf8', 0, read)
}

/** Latest `model_change` / `thinking_level_change` lines from the beginning/end of a pi JSONL transcript. */
function transcriptInfo(path: string): { model: string | null; modelAt: number; effort: string | null; effortAt: number } {
  const empty = { model: null, modelAt: 0, effort: null, effortAt: 0 }
  let size: number
  try {
    const stat = statSync(path)
    if (!stat.isFile() || stat.size === 0) return empty
    size = stat.size
  } catch {
    return empty
  }
  let fd: number
  try {
    fd = openSync(path, 'r')
  } catch {
    return empty
  }
  let bestModel: { value: string; at: number } | null = null
  let bestEffort: { value: string; at: number } | null = null
  try {
    const headLength = Math.min(TRANSCRIPT_CHUNK_BYTES, size)
    const chunks: Array<{ text: string; skipFirst: boolean }> = [
      { text: readRange(fd, 0, headLength), skipFirst: false },
    ]
    if (size > headLength) {
      const tailStart = Math.max(headLength, size - TRANSCRIPT_CHUNK_BYTES)
      chunks.push({ text: readRange(fd, tailStart, size - tailStart), skipFirst: true })
    }
    for (const { text, skipFirst } of chunks) {
      const lines = text.split('\n')
      if (skipFirst) lines.shift()
      for (const line of lines) {
        if (!line.includes('"model_change"') && !line.includes('"thinking_level_change"')) continue
        let event: unknown
        try {
          event = JSON.parse(line)
        } catch {
          continue
        }
        if (!event || typeof event !== 'object') continue
        const value = event as Record<string, unknown>
        const parsedAt = typeof value.timestamp === 'string' ? Date.parse(value.timestamp) : NaN
        const at = Number.isFinite(parsedAt) && parsedAt > 0 ? parsedAt : 0
        if (value.type === 'model_change') {
          const options = value.options && typeof value.options === 'object'
            ? value.options as Record<string, unknown>
            : null
          const model = combineProviderModel(value.provider, cleanText(value.modelId) ?? cleanText(value.model) ?? cleanText(options?.model))
          if (model && (!bestModel || at >= bestModel.at)) bestModel = { value: model, at }
        } else if (value.type === 'thinking_level_change') {
          const options = value.options && typeof value.options === 'object'
            ? value.options as Record<string, unknown>
            : null
          const effort = cleanText(value.thinkingLevel) ?? cleanText(value.effort) ?? cleanText(value.level)
            ?? cleanText(value.reasoningEffort) ?? cleanText(options?.effort)
          if (effort && (!bestEffort || at >= bestEffort.at)) bestEffort = { value: effort, at }
        }
      }
    }
    return {
      model: bestModel?.value ?? null,
      modelAt: bestModel?.at ?? 0,
      effort: bestEffort?.value ?? null,
      effortAt: bestEffort?.at ?? 0,
    }
  } finally {
    try {
      closeSync(fd)
    } catch {
      // Ignore close errors; the transcript is only a read-only fallback.
    }
  }
}

/** Antigravity keeps the chosen model and effort together in the ACP resume cursor (`model-effort`). */
function antigravityCursorInfo(handle: Record<string, unknown> | null): { model: string | null; effort: string | null } {
  const none = { model: null, effort: null }
  if (!handle || cleanText(handle.agent) !== 'antigravity') return none
  const raw = cleanText(handle.resumeCursor)
  if (!raw) return none
  let cursor: unknown
  try {
    cursor = JSON.parse(raw)
  } catch {
    return none
  }
  if (!cursor || typeof cursor !== 'object') return none
  const value = cleanText((cursor as Record<string, unknown>).model)
  if (!value) return none
  const match = /^(.*)-(xhigh|high|medium|low|max)$/.exec(value)
  if (!match) return { model: value, effort: null }
  return { model: cleanText(match[1]), effort: match[2] }
}

/** Some pi / antigravity records leave `options.model` / `options.effort` empty; their handle/cursor still records both. */
function transcriptInfoFromHandleChain(raw: unknown): { model: string | null; effort: string | null } {
  const none = { model: null, effort: null }
  let chain = raw
  if (typeof raw === 'string') {
    try {
      chain = JSON.parse(raw)
    } catch {
      return none
    }
  }
  if (!Array.isArray(chain)) return none
  const seen = new Set<string>()
  let bestModel: { model: string; at: number; order: number } | null = null
  let bestEffort: { effort: string; at: number; order: number } | null = null
  for (let i = chain.length - 1; i >= 0; i -= 1) {
    const entry = chain[i] as { handle?: unknown } | null
    const handle = entry && typeof entry === 'object' && entry.handle && typeof entry.handle === 'object'
      ? entry.handle as Record<string, unknown>
      : null
    let found: { model: string | null; modelAt: number; effort: string | null; effortAt: number } = {
      model: null, modelAt: 0, effort: null, effortAt: 0,
    }
    const nativeId = cleanText(handle?.nativeId)
    if (nativeId && nativeId.toLowerCase().endsWith('.jsonl') && !seen.has(nativeId)) {
      seen.add(nativeId)
      found = transcriptInfo(nativeId)
    }
    const cursor = antigravityCursorInfo(handle)
    if (cursor.model && !found.model) found.model = cursor.model
    if (cursor.effort && !found.effort) found.effort = cursor.effort
    if (found.model && (!bestModel || endsLater(found.modelAt, bestModel, i))) {
      bestModel = { model: found.model, at: found.modelAt, order: i }
    }
    if (found.effort && (!bestEffort || endsLater(found.effortAt, bestEffort, i))) {
      bestEffort = { effort: found.effort, at: found.effortAt, order: i }
    }
  }
  return { model: bestModel?.model ?? null, effort: bestEffort?.effort ?? null }
}

function endsLater(at: number, best: { at: number; order: number }, order: number): boolean {
  return at > best.at || (at === best.at && order > best.order)
}

export function createSessionModelReader(options: SessionModelReaderOptions = {}): SessionModelReader {
  const now = options.now ?? (() => Date.now())
  const ttlMs = options.ttlMs ?? 20_000
  const missingTtlMs = options.missingTtlMs ?? 10_000
  const retryMs = options.retryMs ?? 30_000
  const log = options.log ?? ((message: string) => {
    try {
      // eslint-disable-next-line no-console
      console.warn(message)
    } catch {
      // ignore
    }
  })
  const logged = new Set<string>()
  const logOnce = (message: string): void => {
    if (logged.has(message)) return
    logged.add(message)
    try {
      log(message)
    } catch {
      // Logging must never break the board.
    }
  }

  const cache = new Map<string, CacheEntry>()
  let db: any = null
  let statement: any = null
  let dbPathResolved: string | null | undefined
  let loadPromise: Promise<any | null> | null = null
  let retryAt = 0
  let sqliteUnavailable = false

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

  async function loadDb(): Promise<any | null> {
    if (db) return db
    if (sqliteUnavailable) return null
    if (loadPromise) return loadPromise
    loadPromise = (async () => {
      try {
        const module: any = await import('node:sqlite')
        const DatabaseSync = module?.DatabaseSync ?? module?.default?.DatabaseSync
        if (typeof DatabaseSync !== 'function') {
          sqliteUnavailable = true
          logOnce('当前 Node 不提供 node:sqlite，会话模型仅显示 agent')
          return null
        }
        if (dbPathResolved === undefined) {
          dbPathResolved = options.dbPath !== undefined
            ? options.dbPath
            : resolveSessionDbPath(options.env, options.home, options.platform)
        }
        if (!dbPathResolved) {
          logOnce('找不到 Orca 会话数据库 agent-session-domain.db，会话模型仅显示 agent')
          retryAt = now() + retryMs
          dbPathResolved = undefined
          return null
        }
        const opened = new DatabaseSync(dbPathResolved, { readOnly: true })
        try {
          opened.exec('PRAGMA query_only = ON')
          opened.exec('PRAGMA busy_timeout = 500')
        } catch {
          // Read-only enforcement is best effort here; the connection is opened
          // readOnly already and only SELECT statements are prepared below.
        }
        statement = opened.prepare(QUERY)
        db = opened
        retryAt = 0
        return db
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error)
        logOnce(`无法只读打开 Orca 会话数据库，会话模型仅显示 agent：${message}`)
        retryAt = now() + retryMs
        resetDb()
        return null
      } finally {
        loadPromise = null
      }
    })()
    return loadPromise
  }

  async function query(ids: string[]): Promise<Record<string, SessionModelInfo> | null> {
    const database = await loadDb()
    if (!database || !statement) return null
    try {
      const found: Record<string, SessionModelInfo> = {}
      for (const id of ids) {
        const row = statement.get(id)
        if (!row) continue
        if (row.valid === 0) {
          logOnce(`会话记录 JSON 无效，已跳过：${id.slice(0, 8)}…`)
          continue
        }
        let model = cleanText(row.model) ?? cleanText(row.top_model)
        let effort = cleanText(row.effort) ?? cleanText(row.top_effort)
        if (!model || !effort) {
          const fallback = transcriptInfoFromHandleChain(row.handle_chain)
          if (!model) model = fallback.model
          if (!effort) effort = fallback.effort
        }
        const info = normalizeSessionModelInfo(row.provider, model, row.created_at, effort)
        if (info) found[id] = info
      }
      return found
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      logOnce(`读取 Orca 会话数据库失败，会话模型仅显示 agent：${message}`)
      retryAt = now() + retryMs
      resetDb()
      return null
    }
  }

  return {
    async get(sessionIds: string[]): Promise<Record<string, SessionModelInfo>> {
      const at = now()
      const unique = [...new Set(sessionIds.filter((id) => typeof id === 'string'
        && id.length > 0 && id.length <= 256 && !id.includes('\u0000')))]
      const result: Record<string, SessionModelInfo> = {}
      const due: string[] = []
      for (const id of unique) {
        const entry = cache.get(id)
        if (entry && at < entry.expiresAt) {
          if (entry.value) result[id] = entry.value
          continue
        }
        due.push(id)
      }
      if (due.length === 0) return result
      if (at < retryAt) {
        for (const id of due) {
          const entry = cache.get(id)
          if (entry?.value) result[id] = entry.value
        }
        return result
      }
      const found = await query(due)
      if (!found) {
        for (const id of due) {
          const entry = cache.get(id)
          if (entry?.value) result[id] = entry.value
        }
        return result
      }
      for (const id of due) {
        const value = found[id] ?? null
        cache.set(id, { value, at, expiresAt: at + (value ? ttlMs : missingTtlMs) })
        if (value) result[id] = value
      }
      return result
    },
    close(): void {
      resetDb()
      cache.clear()
    },
  }
}
