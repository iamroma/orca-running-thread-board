// The panel <-> worker contract. Kept in one place so the worker and the panel agree.

export type NodeKind = 'bot' | 'pseudo' | 'session' | 'worker'
export type NodeStatus = 'working' | 'waiting' | 'waiting_external' | 'queued' | 'done'

/** The open Orca item that explains a session's wait note, addressable in the board. */
export type WaitItemTarget = {
  botId: string
  number: number
}

export type BoardViewNode = {
  id: string
  kind: NodeKind
  name: string
  status: NodeStatus
  waitNote?: string | null
  /** Open Orca item shown in waitNote (click to open its session and sidebar item). */
  waitItem?: WaitItemTarget | null
  /** 会话的位置说明，或用于区分同名工作区分组的本地路径。 */
  where?: string | null
  /** Session/Worker agent label: `<provider> · <model>`, `<provider>` or `<model>` */
  agent?: string | null
  /** Real task/session creation time (epoch ms) used for chronological ordering. */
  createdAt?: number | null
  /** Epoch milliseconds; only for ticking live nodes (workers/queued are omitted when unset). */
  startedAt?: number | null
  /** Last activity (epoch ms) of a waiting task. The others do without: finished ones have `finishedAt`,
   *  running ones are active now, and a value moving on every read would redraw the panel for nothing. */
  activityAt?: number | null
  /** Whole seconds; present on finished nodes. */
  durationSec?: number | null
  /** Finished nodes only (epoch ms). For a session this is its last activity, the closest Orca reports. */
  finishedAt?: number | null
  initial?: string | null
  avatarColor?: string | null
  canView: boolean
  children: BoardViewNode[]
}

/** Tasks that finished since local midnight and are still finished, closed ones included. */
export type TodayStats = {
  workers: number
  /** Approximate: Orca only reports a finished session's last activity. */
  sessions: number
  /** Median run time of those Workers in whole seconds; null when none has a known duration. */
  workerMedianSec: number | null
  /** Some history could not be read, so the counts are lower bounds. */
  partial: boolean
}

export type BoardStats = {
  liveSessions: number
  runningWorkers: number
  queuedWorkers: number
  waiting: number
  waitingExternal: number
  today: TodayStats
}

export type BoardSnapshot = {
  /** When the tasks were read from Orca (epoch ms); 0 while nothing has been read yet. */
  generatedAt: number
  stats: BoardStats
  roots: BoardViewNode[]
}

export type BoardGetResponse = {
  ok: boolean
  snapshot: BoardSnapshot
  error?: string
  warnings?: string[]
  /** The running plugin's version; added by the worker, null when unknown. */
  version?: string | null
}

export type BoardViewResponse = {
  ok: boolean
  message?: string
  error?: string
  id?: string
  kind?: NodeKind
}

export type BoardOpenItemResponse = BoardViewResponse

declare module 'orca' {
  interface PluginRequests {
    'board.get': { input?: Record<string, never> | undefined; output: BoardGetResponse }
    'board.view': { input: { id: string }; output: BoardViewResponse }
    'board.openItem': { input: { id: string }; output: BoardOpenItemResponse }
  }
}
