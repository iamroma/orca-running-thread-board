// The panel <-> worker contract. Kept in one place so the worker and the panel agree.

export type NodeKind = 'bot' | 'pseudo' | 'session' | 'worker'
export type NodeStatus = 'working' | 'waiting' | 'waiting_external' | 'queued' | 'done'
/** Provider-internal child work rendered as a Worker row: a subagent or a background command. */
export type WorkerVariant = 'subagent' | 'command'

/** The open Orca item that explains a session's wait note, addressable in the board. */
export type WaitItemTarget = {
  botId: string
  number: number
}

/** One open item behind a waiting session, shown in full instead of only the first Item #. */
export type WaitItemInfo = {
  botId: string | null
  number: number | null
  /** The item's own title, i.e. what it asks the user to do. */
  title: string | null
  /** `wait.text` for waiting items; when it waits on something external. */
  waitText?: string | null
  /** `needs_you`, `waiting` or `in_progress`. */
  status?: string | null
}

/** A project's icon set in Orca: an emoji or an uploaded image (data URL). */
export type ProjectIcon =
  | { kind: 'emoji'; emoji: string }
  | { kind: 'image'; dataUrl: string }

export type BoardViewNode = {
  id: string
  kind: NodeKind
  name: string
  status: NodeStatus
  /** Raw Orca avatar for Bot nodes (`mascot:J1`, `upload:<hash>` or emoji). */
  avatar?: string | null
  /** Icon configured for a project / repository in Orca, on its project group row. */
  projectIcon?: ProjectIcon | null
  waitNote?: string | null
  /** Open Orca item shown in waitNote (click to open its session and sidebar item). */
  waitItem?: WaitItemTarget | null
  /** All open items behind a waiting session, with their titles, so none stays hidden. */
  waitItems?: WaitItemInfo[] | null
  /** 会话的位置说明，或用于区分同名工作区分组的本地路径。 */
  where?: string | null
  /** Session/Worker agent label: `<provider> · <model>`, `<provider>` or `<model>` */
  agent?: string | null
  /** Provider-internal worker subtype, when the row is not an Orca orchestration Worker. */
  variant?: WorkerVariant | null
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
  /** Only on `BoardSnapshot.pinned`: its Bot, or its project or workspace; in the tree the parents say so. */
  from?: string | null
  children: BoardViewNode[]
}

export type BoardStats = {
  liveSessions: number
  runningWorkers: number
  queuedWorkers: number
  waiting: number
  waitingExternal: number
}

export type BoardSnapshot = {
  /** When the tasks were read from Orca (epoch ms); 0 while nothing has been read yet. */
  generatedAt: number
  stats: BoardStats
  roots: BoardViewNode[]
  /** Pinned sessions that are no longer on the board, such as those past the 7 days; not in any count. */
  pinned?: BoardViewNode[]
  /** Pinned node ids that Orca does not know any more; not given while its lists are unread. */
  missing?: string[]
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

export type BoardBotAvatarResponse = {
  ok: boolean
  kind?: 'image' | 'emoji'
  dataUrl?: string
  emoji?: string
  error?: string
}

declare module 'orca' {
  interface PluginRequests {
    'board.get': { input?: { pinned?: string[] } | undefined; output: BoardGetResponse }
    'board.view': { input: { id: string }; output: BoardViewResponse }
    'board.openItem': { input: { id: string; botId?: string; number?: number }; output: BoardOpenItemResponse }
    'board.botAvatar': { input: { id: string }; output: BoardBotAvatarResponse }
  }
}
