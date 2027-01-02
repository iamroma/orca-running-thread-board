// 看板服务：收集数据并维护短期缓存，处理 board.get / view / openItem。
// view 会切换 Orca 的会话、工作区或终端；数据收集不改变真实任务状态。
import {
  buildBoard,
  buildSnapshot,
  createBoardMemory,
  type Board,
} from './board.ts'
import type { Collector } from './collector.ts'
import { createLiveCollector, agentModelLabel } from './collector.ts'
import { createBotAvatarStore, type BotAvatarStore } from './bot-avatars.ts'
import { createProjectIconStore, type ProjectIconStore } from './project-icons.ts'
import { createProviderChildTaskReader, type ProviderChildTaskReader } from './provider-child-tasks.ts'
import { WORKER_CACHE_KEY } from './worker-history.ts'
import {
  createOrcaCliClient,
  isSafeWorktreeId,
  OrcaCliError,
  type ActivateWorktreeParams,
  type OpenBotChatParams,
  type OpenBotItemParams,
  type OrcaCli,
} from './orca-cli.ts'
import type {
  BoardBotAvatarResponse,
  BoardGetResponse,
  BoardOpenItemResponse,
  BoardSnapshot,
  BoardViewResponse,
  WaitItemInfo,
  WaitItemTarget,
} from './protocol.ts'

export type OrcaHostLike = {
  storage: {
    get(key: string): Promise<any>
    set(key: string, value: any): Promise<any>
  }
  log?(message: string): void
  host?: {
    has(method: string): boolean
    call(method: any, ...args: any[]): Promise<any>
  }
}

export type BoardOpener = {
  openBotChat(params: OpenBotChatParams): Promise<unknown>
  activateWorktree(params: ActivateWorktreeParams): Promise<unknown>
  openBotItem(params: OpenBotItemParams): Promise<unknown>
}

export type BoardServiceOptions = {
  orca: OrcaHostLike
  collector?: Collector
  opener?: BoardOpener
  botAvatars?: BotAvatarStore
  projectIcons?: ProjectIconStore
  childTasks?: ProviderChildTaskReader
  cli?: OrcaCli
  now?: () => number
  ttlMs?: number
  log?: (message: string) => void
}

export type BoardService = {
  get(input?: unknown): Promise<BoardGetResponse>
  view(input: unknown): Promise<BoardViewResponse>
  openItem(input: unknown): Promise<BoardOpenItemResponse>
  botAvatar(input: unknown): Promise<BoardBotAvatarResponse>
  dispose(): void
}

function errorText(error: unknown): string {
  if (error instanceof Error) return error.message
  return String(error)
}

function short(text: string, max: number): string {
  const chars = Array.from(text)
  return chars.length > max ? `${chars.slice(0, max).join('')}…` : text
}

/** 只打开了工作区时的提示：不能说成已打开会话，否则用户会误以为当前标签页就是它。 */
function workspaceOnlyMessage(sessionName: string): string {
  return `已打开所在工作区，请在标签页中选择「${short(sessionName, 22)}」`
}

function validId(input: unknown): string | null {
  if (!input || typeof input !== 'object') return null
  const id = (input as { id?: unknown }).id
  if (typeof id !== 'string') return null
  const trimmed = id.trim()
  if (!trimmed || trimmed.length > 200) return null
  return trimmed
}

/** A specific item chosen from the note's list, only when the node really lists it. */
function itemTargetFrom(
  node: { waitItem: WaitItemTarget | null; waitItems: WaitItemInfo[] },
  input: unknown,
): WaitItemTarget | null {
  const raw = input && typeof input === 'object' ? input as { botId?: unknown; number?: unknown } : {}
  if (typeof raw.botId === 'string' && raw.botId.length > 0 && raw.botId.length <= 200
    && typeof raw.number === 'number' && Number.isInteger(raw.number) && raw.number > 0) {
    const wanted = { botId: raw.botId, number: raw.number }
    const listed = node.waitItems.some((item) => item.botId === wanted.botId && item.number === wanted.number)
    const primary = node.waitItem?.botId === wanted.botId && node.waitItem?.number === wanted.number
    return listed || primary ? wanted : null
  }
  return node.waitItem
}

/** Session ids of the pinned nodes a panel asks for; the panel keeps far fewer than are accepted here. */
function pinnedSessions(input: unknown): string[] {
  const pinned = input && typeof input === 'object' ? (input as { pinned?: unknown }).pinned : null
  if (!Array.isArray(pinned)) return []
  return pinned
    .filter((id): id is string => typeof id === 'string' && id.startsWith('session:') && id.length <= 200)
    .slice(0, 20)
    .map((id) => id.slice('session:'.length))
}

/** Longer than any panel takes to ask again, so panels with different pins do not undo each other's. */
const PINNED_FOR_MS = 60_000

export function createBoardService(options: BoardServiceOptions): BoardService {
  const now = options.now ?? (() => Date.now())
  const ttlMs = options.ttlMs ?? 800
  const cli = options.cli ?? createOrcaCliClient()
  const log = (message: string): void => {
    const text = `[运行线程看板] ${message}`
    try {
      if (options.log) options.log(text)
      else options.orca.log?.(text)
    } catch {
      // Logging must never break the board.
    }
  }
  const collector = options.collector ?? createLiveCollector({
    cli,
    now,
    log,
    workerCache: {
      load: () => options.orca.storage.get(WORKER_CACHE_KEY),
      save: (value) => options.orca.storage.set(WORKER_CACHE_KEY, value),
    },
  })
  const opener: BoardOpener = options.opener ?? cli
  const botAvatars = options.botAvatars ?? createBotAvatarStore({ log })
  const projectIcons = options.projectIcons ?? createProjectIconStore({ log })
  const childTasks = options.childTasks ?? createProviderChildTaskReader({ log })

  const memory = createBoardMemory()
  let board: Board = { nodes: {}, pinned: {}, missing: [] }
  /** Pinned session id -> when a panel last asked for it. */
  const pinnedAt = new Map<string, number>()
  let lastGoodSnapshot: BoardSnapshot | null = null
  let lastWarnings: string[] = []
  let lastCollectAt = -Infinity
  let lastError: string | null = null
  let inFlight: Promise<BoardGetResponse> | null = null
  let disposed = false

  async function runRefresh(): Promise<BoardGetResponse> {
    try {
      for (const [id, at] of pinnedAt) if (now() - at > PINNED_FOR_MS) pinnedAt.delete(id)
      const observation = await collector.collect([...pinnedAt.keys()])
      try {
        const [avatars, icons] = await Promise.all([
          botAvatars.profiles().catch(() => ({} as Record<string, string | null>)),
          projectIcons.icons().catch(() => ({} as Record<string, never>)),
        ])
        for (const bot of observation.bots) bot.avatar = avatars[bot.id] ?? null
        const sessions = new Set([...observation.sessions, ...Object.values(observation.sessionMeta)])
        for (const session of sessions) {
          if (!session.project) continue
          const icon = icons[session.project.id]
          if (icon) session.project.icon = icon
        }
      } catch {
        // Avatars and project icons are decorative; the board still works without them.
      }
      try {
        const sessions = new Map(
          [...observation.sessions, ...Object.values(observation.sessionMeta)]
            .map((session) => [session.orcaSessionId, session]),
        )
        const tasks = await childTasks.read([...sessions.keys()])
        const known = new Set(observation.workers.map((worker) => worker.dispatchId))
        for (const task of tasks) {
          const session = sessions.get(task.parentSessionId)
          if (!session) continue
          const dispatchId = `${task.variant}:${task.parentSessionId}:${task.id}`
          if (known.has(dispatchId)) continue
          known.add(dispatchId)
          const agentLabel = agentModelLabel(session.agent, session.model, session.effort)
            ?? session.agent ?? 'agent'
          observation.workers.push({
            dispatchId,
            taskId: null,
            runId: null,
            name: task.name,
            title: task.name,
            agentLabel,
            variant: task.variant,
            status: task.status,
            waitNote: null,
            startedAt: task.startedAt,
            activityAt: task.startedAt,
            finishedAt: task.finishedAt,
            createdAt: task.startedAt,
            worktreeId: null,
            terminalId: null,
            creatorSessionId: task.parentSessionId,
            creatorDispatchId: task.parentTaskId
              ? `subagent:${task.parentSessionId}:${task.parentTaskId}`
              : null,
            assigneeSessionId: null,
          })
        }
      } catch {
        // Provider-internal child work is additional detail; never break the board when it cannot be read.
      }
      try {
        const withCommands = observation.workers.filter((worker) => (worker.backgroundCommands?.length ?? 0) > 0)
        for (const worker of withCommands) {
          worker.backgroundCommands!.forEach((item, index) => {
            observation.workers.push({
              dispatchId: `command:${worker.dispatchId}:${index}`,
              taskId: null,
              runId: null,
              name: item.command,
              title: item.command,
              agentLabel: worker.agentLabel,
              variant: 'command',
              status: 'working',
              waitNote: null,
              startedAt: item.since,
              activityAt: item.since,
              finishedAt: null,
              createdAt: item.since,
              worktreeId: null,
              terminalId: null,
              creatorSessionId: worker.creatorSessionId ?? null,
              creatorDispatchId: worker.dispatchId,
              assigneeSessionId: null,
            })
          })
        }
      } catch {
        // Background command detail is additional; never break the board.
      }
      const at = now()
      board = buildBoard(observation, at, memory)
      lastError = null
      lastWarnings = observation.warnings ?? []
      const snapshot = buildSnapshot(board, at)
      lastGoodSnapshot = snapshot
      lastCollectAt = at
      return {
        ok: true,
        snapshot,
        ...(lastWarnings.length > 0 ? { warnings: lastWarnings } : {}),
      }
    } catch (error) {
      const message = errorText(error)
      const at = now()
      if (lastError !== message) log(`刷新看板数据失败：${message}`)
      lastError = message
      lastCollectAt = at
      const snapshot = lastGoodSnapshot ?? { ...buildSnapshot(board, at), generatedAt: 0 }
      // The panel words the failure itself, from `error` and the age of the snapshot.
      return { ok: false, error: message, snapshot }
    }
  }

  async function get(input?: unknown): Promise<BoardGetResponse> {
    if (disposed) throw new Error('service disposed')
    const at = now()
    for (const id of pinnedSessions(input)) pinnedAt.set(id, at)
    if (inFlight) return inFlight
    if (!lastError && lastGoodSnapshot && at - lastCollectAt < ttlMs) {
      return {
        ok: true,
        snapshot: lastGoodSnapshot,
        ...(lastWarnings.length > 0 ? { warnings: lastWarnings } : {}),
      }
    }
    const task = runRefresh()
    inFlight = task
    try {
      return await task
    } finally {
      if (inFlight === task) inFlight = null
    }
  }

  // The board only lives in memory; after a restart the first action has to build it.
  async function ensureBoard(): Promise<void> {
    if (!lastGoodSnapshot) await get()
  }

  async function openWorkspace(worktreeId: string): Promise<void> {
    if (!isSafeWorktreeId(worktreeId)) {
      throw new OrcaCliError('invalid_params', '工作区 ID 无效')
    }
    let hostError: string | null = null
    const host = options.orca.host
    if (host?.has('workspace.open')) {
      try {
        const result = await host.call('workspace.open', { workspaceId: worktreeId })
        if (result?.opened !== false) return
      } catch (error) {
        hostError = errorText(error)
      }
    }
    try {
      await opener.activateWorktree({ worktreeId })
    } catch (error) {
      const cliError = errorText(error)
      throw new OrcaCliError(
        error instanceof OrcaCliError ? error.code : 'open_failed',
        hostError ? `${cliError}（工作区 API：${hostError}）` : cliError,
      )
    }
  }

  async function openTerminal(terminalId: string): Promise<boolean> {
    const host = options.orca.host
    if (!host?.has('terminal.focus')) return false
    try {
      const result = await host.call('terminal.focus', { terminalId })
      return result?.focused === true
    } catch {
      return false
    }
  }

  /**
   * 按节点类型打开真实对象，只使用公开的宿主 API 与 orca 命令。Orca 没有公开切换到
   * 非 Bot 会话标签页的方法，这类会话只能打开所在工作区，提示里要如实说明。
   */
  async function view(input: unknown): Promise<BoardViewResponse> {
    const id = validId(input)
    if (!id) return { ok: false, error: '无效的节点 ID' }
    await ensureBoard()
    const node = board.nodes[id] ?? board.pinned[id]
    if (!node) return { ok: false, error: '找不到该节点，可能已超过 7 天保留期' }
    if (node.kind === 'pseudo') return { ok: false, error: '直接工作区节点不支持查看' }

    if (node.kind === 'bot') {
      if (!node.chatId || !node.botName) {
        return { ok: false, error: '找不到该 Bot 的 Home Chat，可能已被删除' }
      }
      try {
        await opener.openBotChat({ chatId: node.chatId, botName: node.botName, focus: true })
        return { ok: true, id, kind: 'bot', message: `已在 Orca 中打开：Bot · ${node.name}` }
      } catch (error) {
        return { ok: false, error: `打开 Bot 失败：${errorText(error)}` }
      }
    }

    if (node.kind === 'session') {
      const message = `已在 Orca 中打开：会话 · ${short(node.name, 22)}`
      if (node.chatId && node.botName) {
        try {
          await opener.openBotChat({ chatId: node.chatId, botName: node.botName, focus: true })
          return { ok: true, id, kind: 'session', message }
        } catch (error) {
          if (!node.worktreeId) return { ok: false, error: `打开会话失败：${errorText(error)}` }
          try {
            await openWorkspace(node.worktreeId)
            return { ok: true, id, kind: 'session', message: workspaceOnlyMessage(node.name) }
          } catch (fallbackError) {
            return { ok: false, error: `打开会话失败：${errorText(error)}；工作区也失败：${errorText(fallbackError)}` }
          }
        }
      }
      if (!node.worktreeId) return { ok: false, error: '该会话没有可打开的目标（缺少 chat / 工作区信息）' }
      try {
        await openWorkspace(node.worktreeId)
        return { ok: true, id, kind: 'session', message: workspaceOnlyMessage(node.name) }
      } catch (error) {
        return { ok: false, error: `打开会话失败：${errorText(error)}` }
      }
    }

    // Worker: prefer its own terminal, then its workspace, then its parent session's target.
    const message = `已在 Orca 中打开：Worker 工作区 · ${short(node.name, 20)}`
    if (node.terminalId && await openTerminal(node.terminalId)) {
      return { ok: true, id, kind: 'worker', message: `已在 Orca 中打开：Worker 终端 · ${short(node.name, 20)}` }
    }
    let lastFailure: string | null = null
    if (node.worktreeId) {
      try {
        await openWorkspace(node.worktreeId)
        return { ok: true, id, kind: 'worker', message }
      } catch (error) {
        lastFailure = errorText(error)
      }
    }
    // Fall back to the parent session (chat or workspace) if the worker has no workspace target.
    let parentId = node.parentId
    const seen = new Set<string>()
    while (parentId && !seen.has(parentId)) {
      seen.add(parentId)
      const parent = board.nodes[parentId]
      if (!parent) break
      if (parent.kind === 'session') {
        if (parent.chatId && parent.botName) {
          try {
            await opener.openBotChat({ chatId: parent.chatId, botName: parent.botName, focus: true })
            return { ok: true, id, kind: 'worker', message: `已在 Orca 中打开：会话 · ${short(parent.name, 22)}` }
          } catch (error) {
            lastFailure = lastFailure ?? errorText(error)
          }
        }
        if (parent.worktreeId) {
          try {
            await openWorkspace(parent.worktreeId)
            return { ok: true, id, kind: 'worker', message: workspaceOnlyMessage(parent.name) }
          } catch (error) {
            lastFailure = lastFailure ?? errorText(error)
          }
        }
        break
      }
      parentId = parent.parentId
    }
    return { ok: false, error: lastFailure ? `打开 Worker 失败：${lastFailure}` : '该 Worker 没有可打开的工作区或会话' }
  }

  async function openItem(input: unknown): Promise<BoardOpenItemResponse> {
    const id = validId(input)
    if (!id) return { ok: false, error: '无效的节点 ID' }
    await ensureBoard()
    const node = board.nodes[id] ?? board.pinned[id]
    if (!node) return { ok: false, error: '找不到该节点，可能已超过 7 天保留期' }
    const target = itemTargetFrom(node, input)
    if (!target) return { ok: false, error: '该节点没有可跳转的 Item' }

    const failures: string[] = []
    let sessionOpened = false
    if (node.chatId && node.botName) {
      try {
        await opener.openBotChat({ chatId: node.chatId, botName: node.botName, focus: true })
        sessionOpened = true
      } catch (error) {
        failures.push(`打开对应会话失败：${errorText(error)}`)
      }
    } else if (node.worktreeId) {
      try {
        await openWorkspace(node.worktreeId)
        sessionOpened = true
      } catch (error) {
        failures.push(`打开对应会话失败：${errorText(error)}`)
      }
    } else {
      failures.push('该会话没有可打开的目标（缺少 chat / 工作区信息）')
    }

    let itemOpened = false
    try {
      await opener.openBotItem({ botId: target.botId, itemNumber: target.number })
      itemOpened = true
    } catch (error) {
      failures.push(`打开 Item #${target.number} 失败：${errorText(error)}`)
    }

    if (!sessionOpened || !itemOpened) {
      return { ok: false, id, kind: node.kind, error: failures.join('；') || '打开 Item 失败' }
    }
    return {
      ok: true,
      id,
      kind: node.kind,
      message: `已在 Orca 中打开：对应会话与 Item #${target.number}`,
    }
  }

  async function botAvatar(input: unknown): Promise<BoardBotAvatarResponse> {
    const id = validId(input)
    if (!id) return { ok: false }
    await ensureBoard()
    const node = board.nodes[id] ?? board.pinned[id]
    if (!node || node.kind !== 'bot' || !node.botId) return { ok: false }
    try {
      const payload = await botAvatars.resolve(node.botId, node.avatar)
      if (!payload) return { ok: false }
      return payload.kind === 'image'
        ? { ok: true, kind: 'image', dataUrl: payload.dataUrl }
        : { ok: true, kind: 'emoji', emoji: payload.emoji }
    } catch {
      return { ok: false }
    }
  }

  return {
    get,
    view,
    openItem,
    botAvatar,
    dispose() {
      disposed = true
      botAvatars.close?.()
      projectIcons.close?.()
      childTasks.close?.()
    },
  }
}
