// Reads Antigravity provider-internal child work (subagents and running background commands) from local files.
import { closeSync, existsSync, openSync, readSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { resolveSessionDbPath } from './session-models.ts'
import type { WorkerVariant } from './protocol.ts'

export type ProviderChildTask = {
  id: string
  parentSessionId: string
  /** Set for a command launched inside a subagent: that subagent's task id. */
  parentTaskId?: string | null
  variant: WorkerVariant
  name: string
  status: 'working' | 'done'
  startedAt: number | null
  finishedAt: number | null
}

export type ProviderChildTaskReader = {
  read(sessionIds: string[]): Promise<ProviderChildTask[]>
  close?(): void
}

export type ProviderChildTaskReaderOptions = {
  /** Explicit session records DB path (tests / unusual installs). */
  dbPath?: string | null
  /** Explicit agy-sessions directory (defaults to next to the session DB). */
  sessionsRoot?: string | null
  env?: NodeJS.ProcessEnv
  home?: string
  platform?: NodeJS.Platform
  now?: () => number
  log?: (message: string) => void
}

type OpenCommand = {
  id: string
  name: string
  startedAt: number | null
}

type TranscriptCache = {
  ino: number
  offset: number
  remainder: Buffer
  size: number
  mtimeMs: number
  turnEnded: boolean
  open: Map<string, OpenCommand>
}

const TASK_START = /^Tool is running as a background task with task id:\s*(\S+)/m
const TASK_DESCRIPTION = /^Task Description:[ \t]*(.*)$/m
const TASK_CANCELLED = /^Task "([^"\r\n]+)" (?:cancelled|is not running)\b/m
const TASK_STATUS_DONE = /\bTask:\s*(\S+)\s+Status:\s*(?:DONE|FAILED|CANCELLED|CANCELED)\b/
const TASK_MESSAGE = /\[Message\][^\n]*?sender=(\S+\/task-\d+)[^\n]*?content=(Background command is still running after )?/
const TASK_FINISHED = /Task id "([^"]+)" (?:finished|cancelled|canceled)/
const TASK_RUNNING_NOTICE = /Background command is still running after /

function cleanText(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const text = value.trim()
  return text.length > 0 ? text : null
}

function shortCommand(value: string): string {
  const firstLine = value.split(/\r?\n/).map((line) => line.trim()).find(Boolean) ?? value.trim()
  const chars = Array.from(firstLine)
  return chars.length > 160 ? `${chars.slice(0, 159).join('')}…` : firstLine
}

function taskLabel(id: string): string {
  const tail = id.split('/').pop()?.trim()
  return tail || id
}

function parseTime(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
    return value < 1e11 ? Math.round(value * 1000) : Math.round(value)
  }
  if (typeof value === 'string' && value.trim()) {
    const at = Date.parse(value)
    if (Number.isFinite(at) && at > 0) return at
  }
  return null
}

function isAliveSubagentState(state: unknown): boolean {
  const value = typeof state === 'string' ? state.toUpperCase() : ''
  if (!value) return true
  return !/(KILLED|COMPLETED|CANCELLED|CANCELED|FAILED|DONE|IDLE)/.test(value)
}

function processTranscriptEvent(cache: TranscriptCache, event: Record<string, unknown>): void {
  const type = typeof event.type === 'string' ? event.type : ''
  const status = typeof event.status === 'string' ? event.status.toUpperCase() : ''
  const content = typeof event.content === 'string' ? event.content : ''

  if (type === 'PLANNER_RESPONSE') {
    const calls = Array.isArray(event.tool_calls) ? event.tool_calls.length : 0
    cache.turnEnded = status !== 'RUNNING' && calls === 0
  } else if (type !== 'SYSTEM_MESSAGE' || content) {
    cache.turnEnded = false
  }

  if (type === 'GENERIC') {
    if (status === 'RUNNING') {
      const start = TASK_START.exec(content)
      if (start) {
        const id = start[1]
        if (id && !cache.open.has(id)) {
          const description = TASK_DESCRIPTION.exec(content)?.[1]?.trim() ?? ''
          cache.open.set(id, {
            id,
            name: description ? shortCommand(description) : taskLabel(id),
            startedAt: parseTime(event.created_at) ?? parseTime(content.match(/Created At:\s*([^\n]+)/)?.[1] ?? null),
          })
        }
      }
    }
    const cancelled = TASK_CANCELLED.exec(content)
    if (cancelled?.[1]) cache.open.delete(cancelled[1])
    const done = TASK_STATUS_DONE.exec(content)
    if (done?.[1]) cache.open.delete(done[1])
  }

  if (type === 'GENERIC' || type === 'SYSTEM_MESSAGE') {
    const message = TASK_MESSAGE.exec(content)
    if (message) {
      // A "still running" notice keeps the task open; other messages are completion/cancellation notices.
      if (!message[2]) cache.open.delete(message[1])
    } else if (TASK_RUNNING_NOTICE.test(content)) {
      // Keep running.
    }
    const finished = TASK_FINISHED.exec(content)
    if (finished?.[1]) cache.open.delete(finished[1])
    const cancelled = TASK_CANCELLED.exec(content)
    if (cancelled?.[1]) cache.open.delete(cancelled[1])
  }
}

function readNewTranscriptLines(path: string, cache: TranscriptCache): void {
  let stat: ReturnType<typeof statSync>
  try {
    stat = statSync(path)
    if (!stat.isFile()) return
  } catch {
    return
  }
  if (stat.ino !== cache.ino || stat.size < cache.offset) {
    cache.ino = stat.ino
    cache.offset = 0
    cache.remainder = Buffer.alloc(0)
    cache.turnEnded = false
    cache.open.clear()
  }
  if (stat.size === cache.size && stat.mtimeMs === cache.mtimeMs && stat.size === cache.offset + cache.remainder.length) return
  let fd: number
  try {
    fd = openSync(path, 'r')
  } catch {
    return
  }
  try {
    const length = stat.size - cache.offset
    if (length > 0) {
      const buffer = Buffer.alloc(length)
      const read = readSync(fd, buffer, 0, length, cache.offset)
      const data = read === length ? buffer : buffer.subarray(0, read)
      const combined = cache.remainder.length > 0 ? Buffer.concat([cache.remainder, data]) : data
      const lines: Buffer[] = []
      let start = 0
      for (let i = 0; i < combined.length; i += 1) {
        if (combined[i] !== 0x0a) continue
        lines.push(combined.subarray(start, i))
        start = i + 1
      }
      cache.remainder = start >= combined.length ? Buffer.alloc(0) : Buffer.from(combined.subarray(start))
      cache.offset = stat.size - cache.remainder.length
      for (const line of lines) {
        if (line.length === 0) continue
        let event: unknown
        try {
          event = JSON.parse(line.toString('utf8'))
        } catch {
          continue
        }
        if (event && typeof event === 'object' && !Array.isArray(event)) {
          processTranscriptEvent(cache, event as Record<string, unknown>)
        }
      }
    }
  } catch {
    // Ignore a transient transcript read error; the next refresh retries.
  } finally {
    try {
      closeSync(fd)
    } catch {
      // ignore close error
    }
  }
  cache.size = stat.size
  cache.mtimeMs = stat.mtimeMs
}

export function createProviderChildTaskReader(options: ProviderChildTaskReaderOptions = {}): ProviderChildTaskReader {
  const env = options.env ?? process.env
  const home = options.home ?? homedir()
  const platform = options.platform ?? process.platform
  const log = options.log ?? (() => {})
  const now = options.now ?? (() => Date.now())
  let dbPathResolved: string | null | undefined = options.dbPath
  let sessionsRootResolved: string | null | undefined = options.sessionsRoot
  let db: any = null
  let statement: any = null
  let sqliteUnavailable = false
  let loggedError = false
  const sessionHandles = new Map<string, { nativeId: string | null; at: number }>()
  const slotDirs = new Map<string, string | null>()
  let cachedSlotList: string[] | null = null
  const transcripts = new Map<string, TranscriptCache>()

  const logOnce = (message: string): void => {
    if (loggedError) return
    loggedError = true
    try {
      log(message)
    } catch {
      // Logging must never break the board.
    }
  }

  const loadDb = async (): Promise<any | null> => {
    if (db) return db
    if (sqliteUnavailable) return null
    try {
      const module: any = await import('node:sqlite')
      const DatabaseSync = module?.DatabaseSync ?? module?.default?.DatabaseSync
      if (typeof DatabaseSync !== 'function') {
        sqliteUnavailable = true
        return null
      }
      if (dbPathResolved === undefined) dbPathResolved = resolveSessionDbPath(env, home, platform)
      if (!dbPathResolved) return null
      const opened = new DatabaseSync(dbPathResolved, { readOnly: true })
      try {
        opened.exec('PRAGMA query_only = ON')
        opened.exec('PRAGMA busy_timeout = 500')
      } catch {
        // Best effort; the connection is read-only and only SELECTs run.
      }
      statement = opened.prepare('SELECT record_json FROM agent_session_records WHERE session_id = ?')
      db = opened
      return db
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      logOnce(`无法读取 antigravity 子任务数据库：${message}`)
      return null
    }
  }

  const sessionsRoot = (): string | null => {
    if (sessionsRootResolved !== undefined) return sessionsRootResolved
    const dataDir = dbPathResolved ? dirname(dbPathResolved) : null
    if (!dataDir) {
      sessionsRootResolved = null
      return null
    }
    sessionsRootResolved = join(dataDir, 'agy-sessions')
    return sessionsRootResolved
  }

  const slots = (refresh = false): string[] => {
    if (cachedSlotList && !refresh) return cachedSlotList
    const root = sessionsRoot()
    if (!root) {
      cachedSlotList = []
      return cachedSlotList
    }
    try {
      cachedSlotList = readdirSync(root, { withFileTypes: true })
        .filter((entry) => entry.isDirectory())
        .map((entry) => join(root, entry.name))
    } catch {
      cachedSlotList = []
    }
    return cachedSlotList
  }

  const slotFor = (nativeId: string): string | null => {
    if (slotDirs.has(nativeId)) return slotDirs.get(nativeId) ?? null
    for (const dir of slots()) {
      if (existsSync(join(dir, 'brain', nativeId)) || existsSync(join(dir, 'conversations', `${nativeId}.db`))) {
        slotDirs.set(nativeId, dir)
        return dir
      }
    }
    for (const dir of slots(true)) {
      if (existsSync(join(dir, 'brain', nativeId)) || existsSync(join(dir, 'conversations', `${nativeId}.db`))) {
        slotDirs.set(nativeId, dir)
        return dir
      }
    }
    slotDirs.set(nativeId, null)
    return null
  }

  const nativeIdFor = async (sessionId: string): Promise<string | null> => {
    const cached = sessionHandles.get(sessionId)
    if (cached) return cached.nativeId
    const database = await loadDb()
    if (!database || !statement) return null
    try {
      const row = statement.get(sessionId)
      if (!row?.record_json) {
        sessionHandles.set(sessionId, { nativeId: null, at: now() })
        return null
      }
      let record: Record<string, unknown>
      try {
        record = JSON.parse(String(row.record_json))
      } catch {
        sessionHandles.set(sessionId, { nativeId: null, at: now() })
        return null
      }
      if (cleanText(record.provider) !== 'antigravity') {
        sessionHandles.set(sessionId, { nativeId: null, at: now() })
        return null
      }
      const chain = Array.isArray(record.providerHandleChain) ? record.providerHandleChain : []
      let nativeId: string | null = null
      for (let i = chain.length - 1; i >= 0; i -= 1) {
        const handle = (chain[i] as { handle?: unknown } | null)?.handle
        if (!handle || typeof handle !== 'object') continue
        const value = handle as Record<string, unknown>
        if (cleanText(value.agent) !== 'antigravity') continue
        nativeId = cleanText(value.nativeId)
        if (nativeId) break
      }
      sessionHandles.set(sessionId, { nativeId, at: now() })
      return nativeId
    } catch {
      return null
    }
  }

  const readSubagents = (sessionId: string, nativeId: string, slotDir: string): ProviderChildTask[] => {
    const dir = join(slotDir, 'brain', nativeId, '.system_generated', 'subagents')
    let names: string[]
    try {
      names = readdirSync(dir).filter((name) => name.endsWith('.json')).slice(0, 128)
    } catch {
      return []
    }
    const out: ProviderChildTask[] = []
    for (const name of names) {
      const path = join(dir, name)
      let stat: ReturnType<typeof statSync>
      let parsed: unknown
      try {
        stat = statSync(path)
        parsed = JSON.parse(readFileSync(path, 'utf8'))
      } catch {
        continue
      }
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) continue
      const value = parsed as Record<string, unknown>
      const descriptor = value.subagentDescriptor && typeof value.subagentDescriptor === 'object'
        ? value.subagentDescriptor as Record<string, unknown>
        : null
      const id = cleanText(value.conversationId) ?? name.slice(0, -5)
      if (!id) continue
      const nameText = cleanText(descriptor?.role) ?? cleanText(descriptor?.typeName) ?? 'Subagent'
      const startedAt = Math.round(stat.birthtimeMs || stat.ctimeMs || stat.mtimeMs || 0) || null
      const transcriptPath = join(slotDir, 'brain', id, '.system_generated', 'logs', 'transcript.jsonl')
      let working = isAliveSubagentState(value.state)
      let lastActivity = Math.round(stat.mtimeMs || 0) || startedAt
      if (existsSync(transcriptPath)) {
        let cache = transcripts.get(transcriptPath)
        if (!cache) {
          cache = {
            ino: 0, offset: 0, remainder: Buffer.alloc(0), size: 0, mtimeMs: 0, turnEnded: false, open: new Map(),
          }
          transcripts.set(transcriptPath, cache)
        }
        readNewTranscriptLines(transcriptPath, cache)
        // The subagent descriptor file stays ALIVE after a subagent finishes; its own transcript
        // tells whether the turn ended and no background task is still running.
        working = working && (!cache.turnEnded || cache.open.size > 0)
        lastActivity = Math.round(cache.mtimeMs || stat.mtimeMs || 0) || lastActivity
      }
      out.push({
        id,
        parentSessionId: sessionId,
        variant: 'subagent',
        name: nameText,
        status: working ? 'working' : 'done',
        startedAt,
        finishedAt: working ? null : lastActivity,
      })
    }
    return out
  }

  const readCommands = (sessionId: string, nativeId: string, slotDir: string): ProviderChildTask[] => {
    const path = join(slotDir, 'brain', nativeId, '.system_generated', 'logs', 'transcript.jsonl')
    let cache = transcripts.get(path)
    if (!cache) {
      cache = {
        ino: 0, offset: 0, remainder: Buffer.alloc(0), size: 0, mtimeMs: 0, turnEnded: false, open: new Map(),
      }
      transcripts.set(path, cache)
    }
    readNewTranscriptLines(path, cache)
    return [...cache.open.values()].map((task) => ({
      id: task.id,
      parentSessionId: sessionId,
      variant: 'command' as const,
      name: task.name,
      status: 'working' as const,
      startedAt: task.startedAt,
      finishedAt: null,
    }))
  }

  return {
    async read(sessionIds: string[]): Promise<ProviderChildTask[]> {
      const unique = [...new Set(sessionIds.filter((id) => typeof id === 'string' && id.length > 0))]
      if (unique.length === 0) return []
      await loadDb()
      const tasks: ProviderChildTask[] = []
      for (const sessionId of unique) {
        const nativeId = await nativeIdFor(sessionId)
        if (!nativeId) continue
        const slotDir = slotFor(nativeId)
        if (!slotDir) continue
        const own = readSubagents(sessionId, nativeId, slotDir)
        tasks.push(...own)
        for (const subagent of own) {
          if (subagent.variant !== 'subagent' || subagent.status !== 'working') continue
          for (const command of readCommands(sessionId, subagent.id, slotDir)) {
            tasks.push({ ...command, parentTaskId: subagent.id })
          }
        }
        tasks.push(...readCommands(sessionId, nativeId, slotDir))
      }
      return tasks
    },
    close(): void {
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
      transcripts.clear()
      sessionHandles.clear()
      slotDirs.clear()
      cachedSlotList = null
    },
  }
}
