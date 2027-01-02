// 运行线程看板 panel: polls the plugin worker via window.orca.plugin.request.
const SVG = {
  chat: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linejoin="round"><path d="M3 3.75h10A1.25 1.25 0 0 1 14.25 5v5A1.25 1.25 0 0 1 13 11.25h-5.6L4.25 13.5v-2.25H3A1.25 1.25 0 0 1 1.75 10V5A1.25 1.25 0 0 1 3 3.75Z"/></svg>',
  term: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="3" width="12" height="10" rx="2"/><path d="m5.2 6.6 2 1.4-2 1.4M8.6 9.4h2.2"/></svg>',
  folder: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linejoin="round"><path d="M2.2 4.5A1.5 1.5 0 0 1 3.7 3h2.6l1.4 1.5h4.6a1.5 1.5 0 0 1 1.5 1.5v5.5A1.5 1.5 0 0 1 12.3 13H3.7a1.5 1.5 0 0 1-1.5-1.5v-7Z"/></svg>',
  chev: '<svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="m3 4.5 3 3 3-3"/></svg>',
  activity: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M1.5 8.5h2.8l1.5-4.2 2.5 7.4 1.6-3.2h4.6"/></svg>',
  collapse: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 6.2 8 3l3.5 3.2M4.5 9.8 8 13l3.5-3.2"/></svg>',
  expand: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 3 8 6.2 11.5 3M4.5 13 8 9.8 11.5 13"/></svg>',
  filterOff: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"><path d="M5.6 3.2h8.1L9.8 7.7M9.5 9.6v2.7l-3 1.4V8.1L3 4"/><path d="M2.2 2.2 13.8 13.8"/></svg>',
  shield: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"><path d="M8 2 3.2 3.8v3.7c0 2.8 2 4.9 4.8 6.5 2.8-1.6 4.8-3.7 4.8-6.5V3.8L8 2Z"/><path d="m6 7.9 1.5 1.4L10 6.5"/></svg>',
  empty: '<svg viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="20" cy="20" r="13"/><path d="M13 20h4l2.2-5 3.2 10 2.2-5H27"/></svg>',
  warn: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M8 2.2 14 13H2L8 2.2Z"/><path d="M8 6.2v3.2M8 11.3h.01"/></svg>',
  sun: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round"><circle cx="8" cy="8" r="2.8"/><path d="M8 1.6v1.5M8 12.9v1.5M1.6 8h1.5M12.9 8h1.5M3.5 3.5l1 1M11.5 11.5l1 1M12.5 3.5l-1 1M4.5 11.5l-1 1"/></svg>',
  moon: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linejoin="round"><path d="M13.4 9.6A5.7 5.7 0 0 1 6.4 2.6a5.7 5.7 0 1 0 7 7Z"/></svg>',
  search: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><circle cx="7" cy="7" r="4.2"/><path d="m10.2 10.2 3.3 3.3"/></svg>',
  checks: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="m1.8 8.6 2.9 2.9 6-6.6M7.9 11.1l.4.4 6-6.6"/></svg>',
  pin: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"><path class="pin-body" d="M5.6 2.2h4.8l-.6 4.1 2.2 2.2v1.3H4V8.5l2.2-2.2-.6-4.1Z"/><path d="M8 9.8V14"/></svg>',
  item: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="2.5" width="11" height="11" rx="2"/><path d="M5.2 6h5.6M5.2 8.5h5.6M5.2 11h3.4"/></svg>',
  filter: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"><path d="M2.3 3.2h11.4L9.5 8.1v4.2l-3 1.4V8.1L2.3 3.2Z"/></svg>',
}

const emptySnapshot = () => ({
  generatedAt: 0,
  stats: { liveSessions: 0, runningWorkers: 0, queuedWorkers: 0, waiting: 0, waitingExternal: 0 },
  roots: [],
})

const state = {
  /** The board as the worker sent it; `snapshot` is the same in the panel's language. */
  received: null,
  snapshot: emptySnapshot(),
  snapshotKey: '',
  warnings: [],
  collapsed: new Set(),
  collapsedBeforeFilter: null,
  /** null shows the whole tree, otherwise the tile that is on. This and `range` are kept, see saveView(). */
  filter: 'recent',
  flash: null,
  /** In list/board views: branches whose fold state differs from their default, see isCollapsed(). */
  listToggled: new Set(),
  /** Rolling window for 总览; a key of RANGES ('all' | '24h' | '1h'). */
  range: 'all',
  /** In 总览 + 全部: whether the done section is expanded past DONE_PREVIEW_LIMIT. */
  doneExpanded: false,
  /** Sessions kept in view above the list, in the order they were pinned: `{ id, name }`. Shown last pinned first. */
  pins: [],
  /** In the finished list: hide what was already looked at. Off again whenever a filter changes. */
  unreadOnly: false,
  /** Search on top of the filter. Closing it clears both conditions, so none can stay on unseen. */
  searchOpen: false,
  query: '',
  agent: null,
  /** The conditions stay as they are but do not apply, to compare with the whole list. */
  searchPaused: false,
  /** What the user has looked at since it finished; null until read from storage. */
  review: null,
  loaded: false,
  version: null,
  theme: 'light',
}

const THEME_KEY = 'panel.theme.v1'
const avatarCache = new Map()
const LANG_KEY = 'panel.lang.v1'
const REVIEW_KEY = 'panel.reviewed.v1'
const VIEW_KEY = 'panel.view.v1'
const PINS_KEY = 'panel.pins.v1'
/** They take room from the list, and with many of them none stands out. */
const PINS_MAX = 10
/** In 总览 + 全部, show this many latest done tasks before offering a show-all toggle. */
const DONE_PREVIEW_LIMIT = 5
/** Finished tasks stay on the board for 7 days, so older marks can never matter again. */
const REVIEW_KEEP_MS = 8 * 86_400_000
/** Orca's own scheme, which decides whether its theme colours fit the panel's. */
let hostScheme = null
let themeChosen = false
let langChosen = false
let viewChosen = false

const headEl = document.getElementById('head')
const listBarEl = document.getElementById('list-bar')
const searchEl = document.getElementById('search')
const queryEl = document.getElementById('search-query')
const queryCountEl = document.getElementById('search-count')
const queryClearEl = document.getElementById('search-clear')
const agentEl = document.getElementById('search-agent')
const pauseEl = document.getElementById('search-toggle')
const warnEl = document.getElementById('warn')
const treeEl = document.getElementById('tree')
const footEl = document.getElementById('foot')
const toastEl = document.getElementById('toast')

let toastTimer = null
let pollTimer = null
let getInFlight = null

function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  })
}

function initialOf(node) {
  if (node.initial) return node.initial
  const chars = Array.from(String(node.name || '?'))
  return chars[0] || '?'
}

function fmtElapsed(ms) {
  const total = Math.max(0, Math.floor(Number(ms) / 1000))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const sec = total % 60
  const p = (n) => (n < 10 ? `0${n}` : `${n}`)
  return h > 0 ? `${h}:${p(m)}:${p(sec)}` : `${p(m)}:${p(sec)}`
}

function fmtDur(sec) {
  const value = Math.max(0, Math.round(Number(sec) || 0))
  if (value >= 3600) return `${Math.floor(value / 3600)}h ${Math.round((value % 3600) / 60)}m`
  if (value >= 60) {
    const m = Math.floor(value / 60)
    const s = value % 60
    return s ? `${m}m ${s}s` : `${m}m`
  }
  return `${value}s`
}

/** One unit only: a tile is about 60px wide in a narrow sidebar, and the row shows the exact time. */
function fmtWait(ms) {
  const minutes = Math.max(0, Math.floor(Number(ms) / 60_000))
  if (minutes < 1) return '<1m'
  if (minutes < 60) return `${minutes}m`
  const hours = Math.floor(minutes / 60)
  return hours < 24 ? `${hours}h` : `${Math.floor(hours / 24)}d`
}

/** Exact waiting time for a row, to the minute. */
function fmtWaited(ms) {
  const minutes = Math.max(0, Math.floor(Number(ms) / 60_000))
  if (minutes < 60) return fmtWait(ms)
  const hours = Math.floor(minutes / 60)
  return hours < 24 ? `${hours}h ${minutes % 60}m` : `${Math.floor(hours / 24)}d ${hours % 24}h`
}

const pad2 = (value) => String(value).padStart(2, '0')
const fmtDay = (date) => `${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`
const fmtClock = (date) => `${pad2(date.getHours())}:${pad2(date.getMinutes())}`

/** Date and time; the date is left out today unless `full`. */
function fmtStamp(at, full) {
  const date = new Date(at)
  const today = date.toDateString() === new Date().toDateString()
  return today && !full ? fmtClock(date) : `${fmtDay(date)} ${fmtClock(date)}`
}

function fmtFinished(at, now) {
  const minutes = Math.floor((now - at) / 60_000)
  if (minutes < 1) return tr('刚刚', 'just now')
  if (minutes < 60) return tr(`${minutes} 分钟前`, `${minutes}m ago`)
  const date = new Date(at)
  const today = new Date(now)
  if (date.toDateString() === today.toDateString()) return tr(`${Math.floor(minutes / 60)} 小时前`, `${Math.floor(minutes / 60)}h ago`)
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1)
  return date.toDateString() === yesterday.toDateString() ? `${tr('昨天', 'yest.')} ${fmtClock(date)}` : fmtDay(date)
}

function timeText(mode, at, now) {
  if (mode === 'done') return fmtFinished(at, now)
  if (mode === 'waited') return fmtWaited(now - at)
  return mode === 'wait' ? `${tr('已等', 'for')} ${fmtWaited(now - at)}` : fmtElapsed(now - at)
}

/** Each row shows the one time that matters for its status; exact values are in the tooltip. */
function timeHtml(node, inColumn = false) {
  const duration = node.durationSec != null ? `${tr('耗时', 'took')} ${fmtDur(node.durationSec)}` : ''
  let mode = 'run'
  let at = Number(node.startedAt)
  let title = ''
  if (node.status === 'done') {
    mode = 'done'
    at = Number(node.finishedAt)
    if (!at) return duration ? `<span class="time">${duration}</span>` : ''
    const stamp = fmtStamp(at, true)
    title = node.kind === 'session' ? `${tr('最后活动', 'Last active')} ${stamp}` : tr(`${stamp} 完成`, `Done ${stamp}`)
    if (duration) title += `${tr('，', ', ')}${duration}`
  } else {
    if (!at || node.status === 'queued') return ''
    if (node.status !== 'working') mode = 'wait'
    const stamp = fmtStamp(at, true)
    title = mode === 'wait' ? tr(`${stamp} 开始等待`, `Waiting since ${stamp}`) : tr(`${stamp} 开始运行`, `Running since ${stamp}`)
  }
  // In a column of its own, next to the status, the bare figure is enough.
  if (inColumn && mode === 'wait') mode = 'waited'
  return `<span class="time t-${mode}" data-mode="${mode}" data-at="${at}" title="${title}">${timeText(mode, at, Date.now())}</span>`
}

function short(s, n) {
  const text = String(s == null ? '' : s)
  const chars = Array.from(text)
  return chars.length > n ? `${chars.slice(0, n).join('')}…` : text
}

function walk(node, fn) {
  fn(node)
  for (const child of node.children || []) walk(child, fn)
}

function findPath(id, list, trail) {
  const roots = list || state.snapshot.roots || []
  const pathSoFar = trail || []
  for (const node of roots) {
    const path = pathSoFar.concat([node])
    if (node.id === id) return path
    if (node.children && node.children.length) {
      const found = findPath(id, node.children, path)
      if (found) return found
    }
  }
  return null
}

function findNode(id) {
  const path = findPath(id)
  if (path) return path[path.length - 1]
  return (state.snapshot.pinned || []).find((node) => node.id === id) || null
}

/** Time windows for the overview status board (default all); tabs follow this order. */
const RANGES = {
  '1h': { ms: 3_600_000, short: '1h', get label() { return tr('1 小时', '1 hour') }, get phrase() { return tr('最近 1 小时', 'in the last hour') } },
  '12h': { ms: 12 * 3_600_000, short: '12h', get label() { return tr('12 小时', '12 hours') }, get phrase() { return tr('最近 12 小时', 'in the last 12 hours') } },
  '24h': { ms: 24 * 3_600_000, short: '24h', get label() { return tr('24 小时', '24 hours') }, get phrase() { return tr('最近 24 小时', 'in the last 24 hours') } },
  all: { ms: Infinity, get short() { return tr('全部', 'All') }, get label() { return tr('全部', 'All') }, get phrase() { return tr('全部', 'all') } },
}

const RECENT_SECTION_SPECS = [
  { status: 'waiting', id: 'recent:waiting', get name() { return tr('等你处理', 'Needs you') } },
  { status: 'working', id: 'recent:working', get name() { return tr('运行中', 'Running') } },
  { status: 'waiting_external', id: 'recent:waiting_external', get name() { return tr('等待中', 'Waiting') } },
  { status: 'done', id: 'recent:done', get name() { return tr('已完成', 'Done') } },
]

function rangeStart(range, now = Date.now()) {
  const spec = RANGES[range] || RANGES.all
  return Number.isFinite(spec.ms) ? now - spec.ms : -Infinity
}

/** Running and queued tasks are active now; waiting/done use their latest activity or finish time. */
function activityOf(node) {
  if (node.status === 'working' || node.status === 'queued') return Infinity
  return (node.status === 'done' ? node.finishedAt : node.activityAt || node.startedAt) || 0
}

function isRecent(node, now = Date.now()) {
  return activityOf(node) >= rangeStart(state.range, now)
}

function recentBucketKey(status) {
  if (status === 'waiting' || status === 'blocked') return 'waiting'
  if (status === 'working' || status === 'queued') return 'working'
  if (status === 'waiting_external') return 'waiting_external'
  return 'done'
}

/** Latest relevant timestamp for descending ordering within a status section. */
function recentSortKey(node) {
  if (node.status === 'working' || node.status === 'queued') {
    let began = node.startedAt || node.createdAt || 0
    walk(node, (n) => {
      if (isTask(n) && (n.status === 'working' || n.status === 'queued')) {
        began = Math.max(began, n.startedAt || n.createdAt || 0)
      }
    })
    return began
  }
  return activityOf(node)
}

/**
 * Session-aggregated buckets for the recent status board.
 * - Each session appears once under its own status (its Workers stay folded inside it).
 * - Any descendant Worker in `waiting`/`blocked` is additionally promoted into `waiting` so it is never missed.
 * - Orphan Workers (no owning session) enter their own status bucket directly.
 * When `cutoff` is `-Infinity`, returns the full 7-day baseline for overflow detection.
 */
function recentBuckets(cutoff, now = Date.now()) {
  const buckets = { waiting: [], working: [], waiting_external: [], done: [] }
  const inWindow = (node) => activityOf(node) >= cutoff

  const promoteWaitingWorkers = (children, origin, taskTrail) => {
    for (const child of children || []) {
      if (child.kind === 'worker') {
        if ((child.status === 'waiting' || child.status === 'blocked') && inWindow(child)) {
          buckets.waiting.push({
            ...child,
            unit: true,
            promoted: true,
            origin: origin.join(' › '),
            promotedOrigin: taskTrail.join(' › '),
            children: [],
          })
        }
        promoteWaitingWorkers(child.children, [...origin, child.name], [...taskTrail, child.name])
      }
    }
  }

  const visit = (node, origin) => {
    if (node.kind === 'session') {
      if (inWindow(node)) {
        buckets[recentBucketKey(node.status)].push({ ...node, unit: true, origin: origin.join(' › ') })
      }
      promoteWaitingWorkers(node.children, [...origin, node.name], [node.name])
      return
    }
    if (node.kind === 'worker') {
      if (inWindow(node)) {
        buckets[recentBucketKey(node.status)].push({ ...node, unit: true, origin: origin.join(' › ') })
      }
      promoteWaitingWorkers(node.children, [...origin, node.name], [node.name])
      return
    }
    const path = node.id === 'pseudo:workspaces' ? origin : [...origin, node.name]
    for (const child of node.children || []) visit(child, path)
  }

  for (const root of state.snapshot.roots || []) visit(root, [])
  for (const key of Object.keys(buckets)) {
    buckets[key].sort((a, b) => {
      if (key === 'working') {
        const aq = a.status === 'queued' ? 1 : 0
        const bq = b.status === 'queued' ? 1 : 0
        if (aq !== bq) return aq - bq
      }
      const diff = recentSortKey(b) - recentSortKey(a)
      return diff !== 0 ? diff : String(a.id).localeCompare(String(b.id))
    })
  }
  return buckets
}

/** When anything on the board was last active, whatever the range; 0 without tasks. */
function lastActivity() {
  let at = 0
  for (const root of state.snapshot.roots || []) walk(root, (node) => { if (isTask(node)) at = Math.max(at, activityOf(node)) })
  return at
}

/** Something still running has no last activity yet: that is now. */
function lastActivityText(at) {
  return at === Infinity ? tr('刚刚', 'just now') : fmtFinished(at, Date.now())
}

function recentCount(now = Date.now()) {
  const buckets = recentBuckets(rangeStart(state.range, now), now)
  return buckets.waiting.length + buckets.working.length + buckets.waiting_external.length + buckets.done.length
}

function matchesFilter(node, filter) {
  if (!filter) return node.kind !== 'pseudo'
  // Same scope as count(): a container's derived status is not a task.
  if (node.kind !== 'session' && node.kind !== 'worker') return false
  if (filter === 'recent') return isRecent(node)
  return node.status === filter || (filter === 'waiting' && node.status === 'blocked')
}

const UNKNOWN_AGENT = 'agent'

/** The label is `agent · model`; only the agent is offered as a choice, models are found by text. */
function agentOf(node) {
  return String(node.agent || '').split(' · ')[0].trim() || UNKNOWN_AGENT
}

function foldText(text) {
  return String(text == null ? '' : text).normalize('NFKC').toLowerCase()
}

/** What is entered, whether it applies or not. */
function searchConditions() {
  return { words: foldText(state.query).split(/\s+/).filter(Boolean), agent: state.agent }
}

function currentSearch() {
  return state.searchPaused ? { words: [], agent: null } : searchConditions()
}

function isSearching(search = currentSearch()) {
  return search.words.length > 0 || Boolean(search.agent)
}

function isFiltered() {
  return Boolean(state.filter) || isSearching()
}

/** `names` holds the node's own name and those above it, so a session also finds its Workers. */
function matchesSearch(node, names, search) {
  if (search.agent && !(isTask(node) && agentOf(node) === search.agent)) return false
  const text = `${names}\n${foldText(node.agent)}`
  return search.words.every((word) => text.includes(word))
}

// Filter ON: keep only matching nodes, but retain any ancestor of a visible node so
// the underlying hierarchy stays intact; branches with no matching nodes are pruned.
// `hit` tells the matches from the ancestors kept around them.
function filterRoots(roots, filter, search, above = '') {
  const visit = (node, trail) => {
    const names = node.id === 'pseudo:workspaces' ? trail : `${trail}\n${foldText(node.name)}`
    const kids = (node.children || []).map((child) => visit(child, names)).filter(Boolean)
    const hit = matchesFilter(node, filter) && matchesSearch(node, names, search)
    if (kids.length === 0 && !hit) return null
    // Summaries describe the whole group, not just what the filter leaves visible.
    return node.kind === 'bot' || node.kind === 'pseudo'
      ? { ...node, children: kids, hit, counts: count(node) }
      : { ...node, children: kids, hit }
  }
  return (roots || []).map((root) => visit(root, above)).filter(Boolean)
}

/** Finished, waiting and recent status board views are section-based lists; the other views keep the hierarchy. */
function isListView() {
  return state.filter === 'done' || state.filter === 'waiting_external' || state.filter === 'recent'
}

/** Views whose rows come and go by themselves, so they have default folds of their own. */
function hasOwnFolds() {
  return isListView()
}

/** Tasks of one status without the hierarchy around them; each names where it belongs instead. */
function unitsOf(status) {
  const units = []
  const visit = (node, origin) => {
    if (node.kind === 'session' || node.kind === 'worker') {
      if (node.status === status) units.push({ ...node, unit: true, origin: origin.join(' › ') })
      return
    }
    // The outer container of workspace groups says nothing about where a task belongs.
    const path = node.id === 'pseudo:workspaces' ? origin : [...origin, node.name]
    for (const child of node.children || []) visit(child, path)
  }
  for (const root of state.snapshot.roots || []) visit(root, [])
  return units
}

/**
 * What gets reviewed: a finished session, its Workers inside it. A finished Worker is listed on its
 * own only when no session owns it; those of a session still going belong to unfinished work.
 */
function doneUnits() {
  return unitsOf('done').sort((a, b) => (b.finishedAt || 0) - (a.finishedAt || 0))
}

/** Only sessions wait for something external, and never with a Worker still going: finished ones are left out. */
function waitUnits() {
  return unitsOf('waiting_external')
    .map((unit) => ({ ...unit, children: [] }))
    .sort((a, b) => {
      const aAt = a.startedAt ?? Number.NEGATIVE_INFINITY
      const bAt = b.startedAt ?? Number.NEGATIVE_INFINITY
      if (aAt !== bAt) return bAt - aAt
      return String(a.id).localeCompare(String(b.id))
    })
}

/** Full target count shown on the cross-tab link when tasks fall outside the selected time window. */
function fullTabCount(status, stats) {
  if (status === 'done') return doneUnits().length
  if (status === 'waiting_external') return waitUnits().length
  if (status === 'waiting') return stats.waiting
  return stats.working
}

/** The overview status board: 4 priority swimlanes within the selected window (all / 24h / 1h). */
function recentSections(search = currentSearch(), now = Date.now()) {
  const cutoff = rangeStart(state.range, now)
  const buckets = recentBuckets(cutoff, now)
  const full = Number.isFinite(cutoff) ? recentBuckets(-Infinity, now) : buckets
  const stats = totalStats(state.snapshot.roots)
  const searching = isSearching(search)
  const filterUnit = (unit) => filterRoots([unit], null, search, foldText(unit.origin))[0]

  const sections = RECENT_SECTION_SPECS.map((spec) => {
    const raw = buckets[spec.status]
    const children = searching ? raw.map(filterUnit).filter(Boolean) : raw
    const hasOverflow = !searching && full[spec.status].length > raw.length
    return {
      id: spec.id,
      kind: 'section',
      status: spec.status,
      name: spec.name,
      children,
      fullCount: hasOverflow ? fullTabCount(spec.status, stats) : 0,
    }
  })
  return sections.filter((section) => section.children.length > 0)
}

/** The waiting list: the latest wait leads, with 1 day first, then 1–3 days, then over 3 days. */
function waitSections(now = Date.now()) {
  const day = 24 * 3_600_000
  const sections = [
    { id: 'wait:long', name: tr('3 天以上', 'Over 3 days'), until: now - 3 * day },
    { id: 'wait:days', name: tr('1–3 天', '1–3 days'), until: now - day },
    { id: 'wait:day', name: tr('1 天内', 'Within a day'), until: Infinity },
  ].map((section) => ({ ...section, kind: 'section', children: [] }))
  for (const unit of listedUnits()) {
    sections.find((section) => (unit.startedAt || Infinity) <= section.until).children.push(unit)
  }
  return sections.filter((section) => section.children.length > 0).reverse()
}

/** The finished list: newest first, split by how long ago. */
function doneSections(now = Date.now()) {
  const today = new Date(now)
  const midnight = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime()
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1).getTime()
  const sections = [
    { id: 'done:hour', name: tr('最近 1 小时', 'Last hour'), from: now - 3_600_000 },
    { id: 'done:today', name: tr('今天', 'Today'), from: midnight },
    { id: 'done:yesterday', name: tr('昨天', 'Yesterday'), from: yesterday },
    { id: 'done:older', name: tr('更早', 'Earlier'), from: -Infinity },
  ].map((section) => ({ ...section, kind: 'section', children: [] }))
  for (const unit of listedUnits()) {
    sections.find((section) => (unit.finishedAt || 0) >= section.from).children.push(unit)
  }
  const filled = sections.filter((section) => section.children.length > 0)
  // Older tasks start folded, unless there is nothing else to show or the list was narrowed down.
  return filled.map((section) => ({ ...section, folded: section.id === 'done:older' && filled.length > 1 && !state.unreadOnly && !isSearching() }))
}

function isNew(node) {
  const at = node.finishedAt || 0
  // A recent Worker can keep an older session on the board after its mark was cleaned up.
  if (at <= Date.now() - REVIEW_KEEP_MS) return false
  return Boolean(state.review) && node.status === 'done' && at > state.review.since
    && at > (state.review.seen[node.id] || 0)
}

function displayedRoots() {
  if (state.filter === 'done') return doneSections()
  if (state.filter === 'waiting_external') return waitSections()
  if (state.filter === 'recent') return recentSections()
  return shownTree()
}

function shownTree(search = currentSearch()) {
  const roots = state.snapshot.roots || []
  if (!state.filter && !isSearching(search)) return roots
  return filterRoots(roots, state.filter, search)
}

/** What a list view shows, before any split into sections. */
function listedUnits(search = currentSearch()) {
  if (state.filter === 'recent') {
    const buckets = recentBuckets(rangeStart(state.range))
    const all = RECENT_SECTION_SPECS.flatMap((spec) => buckets[spec.status])
    if (!isSearching(search)) return all
    return all.map((unit) => filterRoots([unit], null, search, foldText(unit.origin))[0]).filter(Boolean)
  }
  const all = state.filter === 'waiting_external' ? waitUnits() : doneUnits()
  const units = state.unreadOnly ? all.filter(isNew) : all
  if (!isSearching(search)) return units
  return units.map((unit) => filterRoots([unit], null, search, foldText(unit.origin))[0]).filter(Boolean)
}

/** Agents among the tasks shown, with how many each would leave; the chosen agent itself is ignored. */
function agentCounts() {
  // Choosing one also ends a pause, so the keyword counts even then.
  const search = { ...searchConditions(), agent: null }
  const counts = new Map()
  const add = (agent) => counts.set(agent, (counts.get(agent) || 0) + 1)
  if (isListView()) {
    for (const unit of listedUnits(search)) {
      const agents = new Set()
      walk(unit, (node) => { if (node.hit !== false) agents.add(agentOf(node)) })
      agents.forEach(add)
    }
  } else {
    for (const root of shownTree(search)) walk(root, (node) => { if (isTask(node) && node.hit !== false) add(agentOf(node)) })
  }
  return counts
}

function hitCount() {
  if (isListView()) return listedUnits().length
  let hits = 0
  for (const root of shownTree()) walk(root, (node) => { if (isTask(node) && node.hit !== false) hits += 1 })
  return hits
}

/** 遍历可见任务树。状态分组按会话和 Worker 各自的状态计数，容器不计入。 */
function count(node) {
  const out = {
    working: 0, workingSessions: 0, workingWorkers: 0, done: 0,
    waiting: 0, waitingExternal: 0, waitingSince: null,
  }
  walk(node, (n) => {
    if (n.kind !== 'session' && n.kind !== 'worker') return
    if (n.status === 'working') {
      out.working += 1
      if (n.kind === 'session') out.workingSessions += 1
      else out.workingWorkers += 1
    } else if (n.status === 'done') out.done += 1
    else if (n.status === 'waiting_external') out.waitingExternal += 1
    else if (n.status === 'waiting' || n.status === 'blocked') {
      out.waiting += 1
      if (n.startedAt) out.waitingSince = Math.min(out.waitingSince ?? n.startedAt, n.startedAt)
    }
  })
  return out
}

function totalStats(roots) {
  return count({ kind: 'pseudo', children: roots || [] })
}

/** Tasks arrive while such a view is open, so there only departures from the default are kept. */
function isCollapsed(node) {
  if (!hasOwnFolds()) return state.collapsed.has(node.id)
  if (node.kind === 'section' && (!node.children || node.children.length === 0)) return false
  // A session listed only for a Worker inside it opens, or the match would stay out of sight.
  // 总览看板默认展开所有分区、会话 Worker、子智能体与后台命令，用户手动折叠的才收起。
  const byDefault = state.filter === 'recent'
    ? false
    : (node.unit === true && node.hit !== false) || node.folded === true
  return byDefault !== state.listToggled.has(node.id)
}

function anyExpanded(roots) {
  let found = false
  for (const root of roots || []) {
    walk(root, (n) => {
      if (n.children && n.children.length && !isCollapsed(n)) found = true
    })
  }
  return found
}

function allBranchIds(roots) {
  const ids = new Set()
  for (const root of roots || []) {
    walk(root, (node) => {
      if (node.children && node.children.length) ids.add(node.id)
    })
  }
  return ids
}

const STATUS_DOTS = { waiting: 'wait', blocked: 'wait', working: 'run', waiting_external: 'hold' }

function statusText(status) {
  return status === 'queued' ? tr('排队中', 'Queued') : STATUS_LABELS[status === 'blocked' ? 'waiting' : status] || esc(status)
}

/** A group has the most urgent status inside it, so that a folded one still tells that the user is needed. */
function groupStatus(node) {
  const counts = node.counts || count(node)
  return counts.waiting > 0 ? 'waiting' : counts.working > 0 ? 'working' : counts.waitingExternal > 0 ? 'waiting_external' : 'done'
}

function badgeHtml(node) {
  const status = isTask(node) ? node.status : groupStatus(node)
  if (!STATUS_DOTS[status]) return ''
  // A task's status is also written next to its time.
  const label = isTask(node) ? 'aria-hidden="true"' : `role="img" aria-label="${statusText(status)}"`
  return `<i class="badge ${STATUS_DOTS[status]}" ${label}></i>`
}

async function loadBotAvatar(node, key) {
  let entry = { status: 'failed' }
  try {
    const result = await request('board.botAvatar', { id: node.id })
    if (result && result.ok && result.kind === 'image' && typeof result.dataUrl === 'string'
      && result.dataUrl.startsWith('data:image/')) {
      entry = { status: 'ready', kind: 'image', dataUrl: result.dataUrl }
    } else if (result && result.ok && result.kind === 'emoji' && typeof result.emoji === 'string' && result.emoji) {
      entry = { status: 'ready', kind: 'emoji', emoji: result.emoji }
    }
  } catch {
    // Keep the letter initial when the avatar cannot be read.
  }
  avatarCache.set(key, entry)
  if (state.loaded) {
    renderHead()
    renderTree()
  }
}

/** The Bot's own avatar when it has one, otherwise the letter initial. */
function botAvatarGlyph(node) {
  const raw = typeof node.avatar === 'string' ? node.avatar.trim() : ''
  if (!raw) return { cls: '', html: esc(initialOf(node)) }
  const key = `${node.id}|${raw}`
  const entry = avatarCache.get(key)
  if (!entry) {
    avatarCache.set(key, { status: 'loading' })
    void loadBotAvatar(node, key)
    return { cls: '', html: esc(initialOf(node)) }
  }
  if (entry.status === 'ready' && entry.kind === 'image') {
    return { cls: ' has-image', html: `<img class="avatar-img" src="${esc(entry.dataUrl)}" alt="" draggable="false">` }
  }
  if (entry.status === 'ready' && entry.kind === 'emoji') {
    return { cls: ' has-emoji', html: `<span class="avatar-emoji" aria-hidden="true">${esc(entry.emoji)}</span>` }
  }
  return { cls: '', html: esc(initialOf(node)) }
}

const AGENT_ICONS = {
  claude: '<svg class="agent-icon" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="M4.709 15.955l4.72-2.647.08-.23-.08-.128H9.2l-.79-.048-2.698-.073-2.339-.097-2.266-.122-.571-.121L0 11.784l.055-.352.48-.321.686.06 1.52.103 2.278.158 1.652.097 2.449.255h.389l.055-.157-.134-.098-.103-.097-2.358-1.596-2.552-1.688-1.336-.972-.724-.491-.364-.462-.158-1.008.656-.722.881.06.225.061.893.686 1.908 1.476 2.491 1.833.365.304.145-.103.019-.073-.164-.274-1.355-2.446-1.446-2.49-.644-1.032-.17-.619a2.97 2.97 0 01-.104-.729L6.283.134 6.696 0l.996.134.42.364.62 1.414 1.002 2.229 1.555 3.03.456.898.243.832.091.255h.158V9.01l.128-1.706.237-2.095.23-2.695.08-.76.376-.91.747-.492.584.28.48.685-.067.444-.286 1.851-.559 2.903-.364 1.942h.212l.243-.242.985-1.306 1.652-2.064.73-.82.85-.904.547-.431h1.033l.76 1.129-.34 1.166-1.064 1.347-.881 1.142-1.264 1.7-.79 1.36.073.11.188-.02 2.856-.606 1.543-.28 1.841-.315.833.388.091.395-.328.807-1.969.486-2.309.462-3.439.813-.042.03.049.061 1.549.146.662.036h1.622l3.02.225.79.522.474.638-.079.485-1.215.62-1.64-.389-3.829-.91-1.312-.329h-.182v.11l1.093 1.068 2.006 1.81 2.509 2.33.127.578-.322.455-.34-.049-2.205-1.657-.851-.747-1.926-1.62h-.128v.17l.444.649 2.345 3.521.122 1.08-.17.353-.608.213-.668-.122-1.374-1.925-1.415-2.167-1.143-1.943-.14.08-.674 7.254-.316.37-.729.28-.607-.461-.322-.747.322-1.476.389-1.924.315-1.53.286-1.9.17-.632-.012-.042-.14.018-1.434 1.967-2.18 2.945-1.726 1.845-.414.164-.717-.37.067-.662.401-.589 2.388-3.036 1.44-1.882.93-1.086-.006-.158h-.055L4.132 18.56l-1.13.146-.487-.456.061-.746.231-.243 1.908-1.312-.006.006z" fill="#D97757"/></svg>',
  codex: '<svg class="agent-icon" viewBox="0 0 24 24" fill="currentColor" fill-rule="evenodd" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="M9.205 8.658v-2.26c0-.19.072-.333.238-.428l4.543-2.616c.619-.357 1.356-.523 2.117-.523 2.854 0 4.662 2.212 4.662 4.566 0 .167 0 .357-.024.547l-4.71-2.759a.797.797 0 00-.856 0l-5.97 3.473zm10.609 8.8V12.06c0-.333-.143-.57-.429-.737l-5.97-3.473 1.95-1.118a.433.433 0 01.476 0l4.543 2.617c1.309.76 2.189 2.378 2.189 3.948 0 1.808-1.07 3.473-2.76 4.163zM7.802 12.703l-1.95-1.142c-.167-.095-.239-.238-.239-.428V5.899c0-2.545 1.95-4.472 4.591-4.472 1 0 1.927.333 2.712.928L8.23 5.067c-.285.166-.428.404-.428.737v6.898zM12 15.128l-2.795-1.57v-3.33L12 8.658l2.795 1.57v3.33L12 15.128zm1.796 7.23c-1 0-1.927-.332-2.712-.927l4.686-2.712c.285-.166.428-.404.428-.737v-6.898l1.974 1.142c.167.095.238.238.238.428v5.233c0 2.545-1.974 4.472-4.614 4.472zm-5.637-5.303l-4.544-2.617c-1.308-.761-2.188-2.378-2.188-3.948A4.482 4.482 0 014.21 6.327v5.423c0 .333.143.571.428.738l5.947 3.449-1.95 1.118a.432.432 0 01-.476 0zm-.262 3.9c-2.688 0-4.662-2.021-4.662-4.519 0-.19.024-.38.047-.57l4.686 2.71c.286.167.571.167.856 0l5.97-3.448v2.26c0 .19-.07.333-.237.428l-4.543 2.616c-.619.357-1.356.523-2.117.523zm5.899 2.83a5.947 5.947 0 005.827-4.756C22.287 18.339 24 15.84 24 13.296c0-1.665-.713-3.282-1.998-4.448.119-.5.19-.999.19-1.498 0-3.401-2.759-5.947-5.946-5.947-.642 0-1.26.095-1.88.31A5.962 5.962 0 0010.205 0a5.947 5.947 0 00-5.827 4.757C1.713 5.447 0 7.945 0 10.49c0 1.666.713 3.283 1.998 4.448-.119.5-.19 1-.19 1.499 0 3.401 2.759 5.946 5.946 5.946.642 0 1.26-.095 1.88-.309a5.96 5.96 0 004.162 1.713z"/></svg>',
  pi: '<svg class="agent-icon" viewBox="0 0 800 800" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="M165.29 165.29 H517.36 V400 H400 V517.36 H282.65 V634.72 H165.29 Z M282.65 282.65 V400 H400 V282.65 Z"/><path fill="currentColor" d="M517.36 400 H634.72 V634.72 H517.36 Z"/></svg>',
  opencode: '<svg class="agent-icon" viewBox="0 0 512 512" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="M320 224V352H192V224H320Z" fill="currentColor" fill-opacity="0.28"/><path fill-rule="evenodd" clip-rule="evenodd" d="M384 416H128V96H384V416ZM320 160H192V352H320V160Z" fill="currentColor"/></svg>',
  antigravity: '<img class="agent-icon-img" src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAEAAAABACAMAAACdt4HsAAABYlBMVEVHcEw5iPw2i/IziPztaDo3ifeJwGA6iPhkhug3ifjtVEg6ivgujO00h/8wivRztHQ0iftrgdLrhy41ifA0iPs+mMJNrp7rWEgwifjgryrcVmJ4wXDiUlmPeMCGxWK3w0FhprPZVmJato0pktxVjflCqKqjbqeLxWKQeL/opSZBp6z1Uj3Xuy01ifwwiPg1h/87if8wh/wvivRCiv4vi+8zktxNjPsvjek1ltEwj+Q5nMTwV0BDpK9Rg+hZifJ5e8tMq6C7ZHk+h/k2h/nOW2lXsJBAn7mGdrx1vG9dgd1Jh/SebZ3lU07meDlitoKuZo1kfszdWlOgvlBWk69wgttBhe/Ia14/iOTaZ01Cj87gpSxzfbOHdqeVcaxMh9O7uz90loxwiKFah77GelWfrVdToKGSe4uud2+kcIXlky6Sm22+qENyp37Mh0iHq2pfpo6tmVeuh2LSszGJhonJlkKWi3VeO12PAAAALXRSTlMARBro/o/8f/1lxVMt8q79vAf6/cv6i23YVBo4QcePmg6TzuC5S3QaM6re4bufpM1dAAADxklEQVRYhZ2X+T9iURTAXz2VVIQYxowxY4wxM7wShWwVSrIvlchStopR+P/n3O0t3tqcH933/d5zzj339sFxBjE40dOz3dbxwegbI/z09AEE221tsf9STJyC4IEIYh2t83+aTVEAht+t8l+aRPC4TVJoNYfBi4tms3b6+voIhjw2fG1JcAFRq9WwoJxv2wdB7GMrBcgE5e18Pr8fy7ZSxPgBRKVSe35+fmyUy2VsiMU+WU8A85UKCBpIcAKCbDZrOYURkkDlqfpcbSDDyUl+HxmspjB84HQ6nyCq1epbo3F3d0INVlNwyniIO2RYW0OGbkv8kNOZTnd1ddXr9cvLt5e3WzDEicHanRjGfB3zl5cvL7e39/fxeBwMFmvA/E79LwQIrmSGtX0rwzSUTqd3dtYBv7k5PLyCOEOGXWywUEP3MObXAUcCMBSvzs62qMFKDV0if4ji+rpYLIJhaxcbzPlxzK+uLi5ubBz2AS8z7MbXzGepX+L7+gqFAjLsIcM5TsL8Un9T8oVSqbS3t7dSTFGDqYDxCwtzc8DnmCGVOscGs4MckvjC3OzsbC6XWyqVNsFAFLs/zFog7Y/w+RwyLG1Khs9mLZDx8/PRaDSHFZugoAZjvlvOR6Mzvb29x8fHS0s4CWRInf80FIwp+RlqOMaGoxWkMG5Cv5Kfnp5KJpMJ0QCKlHETfsl5wKeQIJkARYYYQGHEj0j8DOGxAAyZDBja25HAqAlj8v0RHgqFiAAZlrHhyGXUAjUPIYiG5XZQGDWhT1F/iPKCMCk3tOs/rXbF/qGQz+9wu12dvDAZDCbCCSRACpuuwE3nj/C8h/3dFhCCwWA4HIlEkMGhK+iU56/4zI0F4Qwx6AogAbw/4t3KJRsxkBzsOrxXxqvOSm5wa9EQDjpAwHeqV11YgAyR7zqCUfEAfFrLAZZCJKJ9kHapgZoHZReLiHi01jmX2AC/doYu0aBdwyi7QSG9LvvENmiterUnQB50GsLaNTjEG6A/6zwzaBXJTlA9AlLYBGYYUa15WAJJfZ7jBphBvcsAK0BvzHB4BWRACtUKK4A34jnOzwzv9/GzBPQvOw67QA3vNvIyPmDMw2ERQTCsPMkA8NPoDdObISl8NAdFCh46gkZHyMImCEQh/7aX8gPmPLxbzCBl20l+RKwUwIpACrFfbsZr31JVeAVqoJfGy34E9F/bd+GhBgEPg53xGs+YXriYAU0NT/PXeUW0w8EM3Zyr9f3lOTg4fqq1+lm4icDHEd7kBmiFF58mz9n40IDL2r8yqiQCvN/+D+aPcPZ+RgT3AAAAAElFTkSuQmCC" alt="" draggable="false">',
}

function agentIconHtml(node) {
  const raw = typeof node.agent === 'string' ? node.agent.trim() : ''
  if (!raw) return ''
  const provider = raw.split(' · ')[0].trim().toLowerCase()
  if (!provider || provider === 'agent') return ''
  const aliases = { opencode2: 'opencode', 'claude-agent-teams': 'claude' }
  return AGENT_ICONS[aliases[provider] || provider] || ''
}

function projectIconHtml(node) {
  const icon = node.projectIcon
  if (!icon || typeof icon !== 'object') return ''
  if (icon.kind === 'emoji' && typeof icon.emoji === 'string' && icon.emoji) {
    return `<span class="project-emoji" aria-hidden="true">${esc(icon.emoji)}</span>`
  }
  if (icon.kind === 'image' && typeof icon.dataUrl === 'string' && icon.dataUrl.startsWith('data:image/')) {
    return `<img class="project-icon-img" src="${esc(icon.dataUrl)}" alt="" draggable="false">`
  }
  return ''
}

/** Clicking a Bot's row folds it, so its avatar is what opens the Bot's chat. */
function icon(node, asButton = false) {
  let cls = 'ico-worker'
  let glyph = SVG.term
  if (node.kind === 'bot') {
    const avatar = botAvatarGlyph(node)
    cls = `avatar${avatar.cls}`
    glyph = avatar.html
  }
  else if (node.kind === 'pseudo') {
    cls = 'ico-pseudo'
    const projectIcon = projectIconHtml(node)
    if (projectIcon) { cls += ' has-project-icon'; glyph = projectIcon }
    else glyph = SVG.folder
  }
  else if (node.kind === 'session') { cls = 'ico-session'; glyph = agentIconHtml(node) || SVG.chat }
  else if (node.kind === 'worker') {
    cls = 'ico-worker'
    glyph = node.variant === 'command' ? SVG.term : (agentIconHtml(node) || SVG.term)
  }
  if (node.status === 'done' && (node.kind === 'session' || node.kind === 'worker')) cls += ' is-muted'
  glyph += badgeHtml(node)
  if (node.kind === 'bot' && canView(node)) {
    return `<button class="ico ico-btn ${cls}" type="button" tabindex="-1" data-action="view" data-id="${esc(node.id)}" title="${tr('打开 Bot 的聊天', 'Open the Bot’s chat')}" aria-label="${tr(`打开 ${esc(node.name)} 的聊天`, `Open the chat of ${esc(node.name)}`)}">${glyph}</button>`
  }
  if (asButton && isTask(node) && canView(node)) {
    const label = node.kind === 'session'
      ? tr(`打开会话 · ${node.name}`, `Open session · ${node.name}`)
      : tr(`打开 Worker · ${node.name}`, `Open Worker · ${node.name}`)
    return `<button class="ico ico-btn ${cls}" type="button" tabindex="-1" data-action="view" data-id="${esc(node.id)}" title="${esc(label)}" aria-label="${esc(label)}">${glyph}</button>`
  }
  const type = { bot: 'Bot', session: tr('会话', 'Session'), worker: 'Worker' }[node.kind]
  return `<span class="ico ${cls}"${type ? ` title="${type}"` : ''}>${glyph}</span>`
}

/** Bot avatar or project/folder icon shown beside a task icon on the overview board; clickable to open its Bot chat or workspace. */
function taskOwnerIconHtml(node) {
  if (!(node.unit === true && state.filter === 'recent')) return ''
  const path = findPath(node.id)
  if (!path || path.length < 2) return ''
  const ancestors = path.slice(0, -1).filter((item) => item.kind === 'bot' || item.kind === 'pseudo')
  if (ancestors.length === 0) return ''
  const muted = node.status === 'done' ? ' is-muted' : ''
  const bot = ancestors.find((item) => item.kind === 'bot')
  if (bot) {
    const avatar = botAvatarGlyph(bot)
    const cls = `ico avatar owner-ico${avatar.cls}${muted}`
    if (canView(bot)) {
      const label = tr(`打开 ${bot.name} 的聊天`, `Open the chat of ${bot.name}`)
      return `<button class="${cls} ico-btn" type="button" tabindex="-1" data-action="view" data-id="${esc(bot.id)}" title="${esc(label)}" aria-label="${esc(label)}">${avatar.html}</button>`
    }
    return `<span class="${cls}" title="${esc(bot.name)}">${avatar.html}</span>`
  }
  const ownerTitle = ancestors.filter((item) => item.id !== 'pseudo:workspaces').map((item) => item.name).join(' › ') || tr('工作区', 'Workspace')
  const project = [...ancestors].reverse().find((item) => item.kind === 'pseudo' && (item.projectIcon || String(item.id).startsWith('pseudo:project:')))
  const projectIcon = node.projectIcon || project?.projectIcon
  const projectHtml = projectIcon ? projectIconHtml({ projectIcon }) : ''
  const cls = `ico ico-pseudo${projectHtml ? ' has-project-icon' : ''} owner-ico${muted}`
  const glyph = projectHtml || SVG.folder
  // Open the owning session's workspace (or the task itself for orphan workers).
  const ownerTarget = path.slice(0, -1).find((item) => item.kind === 'session') || node
  if (ownerTarget && canView(ownerTarget)) {
    const label = tr(`打开工作区 · ${ownerTitle}`, `Open workspace · ${ownerTitle}`)
    return `<button class="${cls} ico-btn" type="button" tabindex="-1" data-action="view" data-id="${esc(ownerTarget.id)}" title="${esc(label)}" aria-label="${esc(label)}">${glyph}</button>`
  }
  return `<span class="${cls}" title="${esc(ownerTitle)}">${glyph}</span>`
}

function rowIconsHtml(node) {
  const owner = taskOwnerIconHtml(node)
  if (!owner) return icon(node)
  return `<span class="ico-pair">${owner}${icon(node, true)}</span>`
}

function canView(node) {
  return node.kind !== 'pseudo' && node.canView !== false
}

function isTask(node) {
  return node.kind === 'session' || node.kind === 'worker'
}

function waitNoteInnerHtml(node) {
  const text = typeof node.waitNote === 'string' ? node.waitNote : ''
  if (!text) return ''
  const number = node.waitItem && node.waitItem.number
  if (number == null) return esc(text)
  const label = `Item #${number}`
  const escapedText = esc(text)
  const escapedLabel = esc(label)
  const index = escapedText.indexOf(escapedLabel)
  if (index < 0) return escapedText
  const button = `<button class="wait-item-link" type="button" data-action="open-item" data-id="${esc(node.id)}" title="${tr(`跳转到对应会话并在 Orca 右侧栏打开 ${escapedLabel}`, `Go to its session and open ${escapedLabel} in Orca’s right sidebar`)}">${escapedLabel}</button>`
  return escapedText.slice(0, index) + button + escapedText.slice(index + escapedLabel.length)
}

function waitItemsOf(node) {
  return Array.isArray(node.waitItems) ? node.waitItems.filter((item) => item && typeof item === 'object') : []
}

/** One item as its own child row of the waiting session, clickable as a whole. */
function waitItemRowHtml(node, item) {
  const number = typeof item.number === 'number' && Number.isInteger(item.number) && item.number > 0 ? item.number : null
  const title = typeof item.title === 'string' ? item.title.trim() : ''
  const waitText = typeof item.waitText === 'string' ? item.waitText.trim() : ''
  const label = number !== null ? `Item #${number}` : (title ? `「${short(title, 18)}」` : tr('待办', 'item'))
  const botId = typeof item.botId === 'string' ? item.botId : ''
  const openable = Boolean(botId) && number !== null
  const action = openable
    ? ` data-action="open-item" data-id="${esc(node.id)}" data-item-bot="${esc(botId)}" data-item-number="${number}"`
    : ''
  const nameHtml = number !== null && title
    ? `<span class="item-number">${esc(label)}</span> <span class="item-title">${esc(title)}</span>`
    : esc(label)
  const reason = waitText && waitText !== title
    ? `<div class="sub"><span class="about" title="${esc(waitText)}">${esc(waitText)}</span></div>`
    : ''
  const full = [label, number !== null ? title : '', reason ? waitText : ''].filter(Boolean).join(' · ')
  const rowId = `${node.id}::item:${number !== null ? number : 'x'}`
  return `<div class="node kind-item" data-id="${esc(rowId)}">` +
    `<div class="row item-row${openable ? '' : ' is-static'}"${action} tabindex="0"${full ? ` title="${esc(full)}"` : ''}>` +
      `<span class="ico ico-item" aria-hidden="true">${SVG.item}</span>` +
      `<div class="label"><div class="line"><div class="name">${nameHtml}</div></div>${reason}</div>` +
    '</div></div>'
}

/** All open items under their waiting session, as a child level of the tree. */
function waitItemsHtml(node) {
  const items = waitItemsOf(node)
  if (items.length === 0) return ''
  return `<div class="item-children" role="group">${items.map((item) => waitItemRowHtml(node, item)).join('')}</div>`
}

/** Counts of a group; its row is one line, so they are only in the tooltip of its name. */
function groupSummary(counts) {
  return `${tr('运行中', 'Running')} ${counts.working} · ${tr('等待中', 'Waiting')} ${counts.waitingExternal} · ${tr('等你处理', 'Needs you')} ${counts.waiting}`
}

/** What a fold hides or shows: the Workers of a task, the sessions of a group. */
function countInside(node) {
  const kind = isTask(node) ? 'worker' : 'session'
  let inside = 0
  for (const child of node.children || []) walk(child, (n) => { if (n.kind === kind) inside += 1 })
  return inside
}

/** What a task runs on; its type is told by the icon. In the time lists also where it belongs. */
function aboutHtml(node) {
  const agent = typeof node.agent === 'string' && node.agent.trim() ? `<span class="agent-model">${esc(node.agent.trim())}</span>` : ''
  if (node.unit && state.filter === 'waiting_external') return [esc(node.origin), agent].filter(Boolean).join(' · ')
  const parts = [agent]
  const where = typeof node.where === 'string' ? node.where.trim() : ''
  if (!node.unit && node.kind === 'session' && where && !['Bot 会话', '工作区', 'workspace · 工作区'].includes(where)) parts.push(esc(workerText(where)))
  return parts.filter(Boolean).join(' · ') || (node.kind === 'session' ? tr('会话', 'Session') : 'Worker')
}

/** The status is left out of single-status lists, except queued workers inside the running bucket. */
function stateHtml(node) {
  const listed = node.unit === true
  const showStatus = !listed || node.status === 'queued'
  const time = timeHtml(node, !listed)
  return `<span class="state">${showStatus ? `<span class="status">${statusText(node.status)}</span>` : ''}${time}</span>`
}

/** Why a task waits, without repeating that it does. Items get their own child rows instead. */
function reasonHtml(node) {
  if (waitItemsOf(node).length > 0) return ''
  const waitNote = String(node.waitNote || '').replace(/^(等待中|等你处理|等待你处理：?|Waiting on|Needs you:?)\s*/, '')
  return waitNote ? `<div class="reason" title="${esc(waitNote)}">${waitNoteInnerHtml({ ...node, waitNote })}</div>` : ''
}

/** Below the name. Groups have no second line, unless a path tells two of the same name apart. */
function subHtml(node) {
  if (node.kind === 'pseudo' && node.where) return `<div class="workspace-path" title="${esc(node.where)}">${esc(node.where)}</div>`
  if (!isTask(node)) return ''
  // On the overview board, Bot/project ownership is shown by the icon beside the session icon;
  // only promoted sub-workers keep their owning session trail here.
  const originText = state.filter === 'recent'
    ? (node.promoted ? node.promotedOrigin : '')
    : (node.unit && state.filter !== 'waiting_external' ? node.origin : '')
  const origin = originText ? `<div class="unit-origin" title="${esc(originText)}">${esc(originText)}</div>` : ''
  const about = aboutHtml(node)
  return `<div class="sub"><span class="about" title="${about.replace(/<[^>]*>/g, '')}">${about}</span>${stateHtml(node)}</div>${origin}${reasonHtml(node)}`
}

function chevHtml(id, collapsed) {
  const label = collapsed ? tr('展开', 'Expand') : tr('折叠', 'Collapse')
  return `<button class="chev" type="button" tabindex="-1" data-toggle="${esc(id)}" title="${label}" aria-label="${label}">${SVG.chev}</button>`
}

/** At the end of the name, so that rows without anything inside need no room for it. */
function foldHtml(node, collapsed) {
  const inside = countInside(node)
  const what = isTask(node) ? tr(`${inside} 个 Worker`, plural(inside, 'Worker')) : tr(`${inside} 个会话`, plural(inside, 'session'))
  const label = `${collapsed ? tr('展开', 'Expand') : tr('折叠', 'Collapse')} · ${what}`
  return `<button class="fold" type="button" tabindex="-1" data-toggle="${esc(node.id)}" title="${label}" aria-label="${label}">${inside}${SVG.chev}</button>`
}

function sectionHtml(section) {
  const isStatusBoard = Boolean(section.status)
  const items = section.children || []
  const isEmpty = items.length === 0
  const collapsed = !isEmpty && isCollapsed(section)
  if (!isStatusBoard) {
    return `<div class="node kind-section${collapsed ? ' is-collapsed' : ''}" data-id="${section.id}" role="treeitem" aria-expanded="${collapsed ? 'false' : 'true'}">` +
      `<div class="row" data-row="${section.id}" tabindex="0">${chevHtml(section.id, collapsed)}` +
      `<div class="label"><div class="name">${section.name}<span class="section-count">${items.length}</span></div></div></div>` +
      (collapsed ? '' : `<div class="children" role="group">${items.map(nodeHtml).join('')}</div>`) +
    '</div>'
  }
  const rangeSpec = RANGES[state.range] || RANGES.all
  const jumpTitle = tr(`切换到「${section.name}」查看全部`, `Switch to “${section.name}” for all`)
  const moreHtml = !isEmpty && section.fullCount > 0
    ? `<button class="sec-more" type="button" data-stub="jumpStatus" data-status="${esc(section.status)}" title="${esc(jumpTitle)}">${tr(`全部 ${section.fullCount} →`, `All ${section.fullCount} →`)}</button>`
    : ''
  let bodyHtml = ''
  if (isEmpty) {
    const emptyBase = state.range === 'all' ? tr('暂无', 'None') : tr(`近 ${rangeSpec.short} 无`, `None in ${rangeSpec.short}`)
    bodyHtml = section.fullCount > 0
      ? `<div class="sec-empty-row"><span>${emptyBase} ·</span><button class="sec-empty-link" type="button" data-stub="jumpStatus" data-status="${esc(section.status)}" title="${esc(jumpTitle)}">${tr(`查看全部 ${section.fullCount} →`, `View all ${section.fullCount} →`)}</button></div>`
      : `<div class="sec-empty-row"><span>${emptyBase}</span></div>`
  } else if (!collapsed) {
    const limitDone = section.status === 'done' && state.range === 'all' && !isSearching() && !state.doneExpanded && items.length > DONE_PREVIEW_LIMIT
    const visible = limitDone ? items.slice(0, DONE_PREVIEW_LIMIT) : items
    const hidden = items.length - visible.length
    const expandBtn = hidden > 0
      ? `<button class="sec-show-all" type="button" data-stub="expandDone">${tr(`展开其余 ${hidden} 条（共 ${items.length} 条）`, `Show ${hidden} more (${items.length} total)`)}</button>`
      : ''
    bodyHtml = `<div class="sec-body" role="group">${visible.map(nodeHtml).join('')}${expandBtn}</div>`
  }
  const headAttrs = isEmpty ? '' : ` data-row="${esc(section.id)}" tabindex="0"`
  const chev = isEmpty ? `<span class="chev is-static" aria-hidden="true">${SVG.chev}</span>` : chevHtml(section.id, collapsed)
  return `<div class="node kind-section status-section s-${esc(section.status)}${isEmpty ? ' is-empty' : ''}${collapsed ? ' is-collapsed' : ''}" data-id="${esc(section.id)}" role="treeitem"${isEmpty ? '' : ` aria-expanded="${collapsed ? 'false' : 'true'}"`}>` +
    `<div class="row status-section-head${isEmpty ? ' is-static' : ''}"${headAttrs}>` +
      chev +
      `<i class="sec-dot ${esc(section.status)}" aria-hidden="true"></i>` +
      `<span class="sec-name">${esc(section.name)}</span>` +
      `<span class="sec-count">${items.length}</span>` +
      moreHtml +
    '</div>' +
    bodyHtml +
  '</div>'
}

function nodeHtml(node) {
  if (node.kind === 'section') return sectionHtml(node)
  const kids = node.children || []
  const hasKids = kids.length > 0
  const collapsed = isCollapsed(node)
  // Read marks are kept per listed task, so a Worker inside a session has none: having opened it counts too.
  const fresh = (node.unit || node.kind === 'session') && isNew(node)
  const done = node.status === 'done'
  const isRunning = node.status === 'working'
  const isWait = node.status === 'waiting' || node.status === 'blocked'
  const isHold = node.status === 'waiting_external'
  const flashing = state.flash && state.flash.id === node.id && Date.now() < state.flash.until

  const rowCls = `row${done ? ' is-done' : ''}${isRunning ? ' is-run' : ''}${isWait ? ' is-wait' : ''}${isHold ? ' is-hold' : ''}${fresh ? ' is-new' : ''}${isTask(node) && !canView(node) ? ' is-static' : ''}${flashing ? ' flash' : ''}`
  const nodeCls = `node kind-${esc(node.kind)}${collapsed ? ' is-collapsed' : hasKids ? ' is-open' : ''}${done ? ' is-done-node' : ''}`
  const aria = hasKids ? ` role="treeitem" aria-expanded="${collapsed ? 'false' : 'true'}"` : ' role="treeitem"'
  const title = isTask(node) ? node.name : `${node.name}\n${groupSummary(node.counts || count(node))}`
  // The board holds a week of tasks; what is folded away is not worth building.
  const kidsHtml = hasKids && !collapsed
    ? `<div class="children" role="group">${kids.map(nodeHtml).join('')}</div>`
    : ''
  const itemsHtml = waitItemsHtml(node)
  const promotedHtml = (node.promoted ? `<span class="promoted-tag">${tr('子 Worker', 'Sub-worker')}</span>` : '')
    + (node.variant === 'subagent' ? `<span class="promoted-tag variant-subagent">${tr('子智能体', 'Subagent')}</span>` : '')
    + (node.variant === 'command' ? `<span class="promoted-tag variant-command">${tr('后台命令', 'Background command')}</span>` : '')

  return `<div class="${nodeCls}" data-id="${esc(node.id)}"${aria}>` +
    `<div class="${rowCls}" data-row="${esc(node.id)}" tabindex="0">` +
      rowIconsHtml(node) +
      `<div class="label"><div class="line"><div class="name" title="${esc(title)}">${fresh ? `<span class="new-dot" role="img" aria-label="${tr('未读', 'Unread')}" title="${tr('完成后还没看过', 'Not looked at since it was done')}"></span>` : ''}${esc(node.name)}${promotedHtml}</div>${node.kind === 'session' ? pinButtonHtml(node.id) : ''}${hasKids ? foldHtml(node, collapsed) : ''}</div>${subHtml(node)}</div>` +
    '</div>' + itemsHtml + kidsHtml + '</div>'
}

function tileHtml(status, label, value, title, sub) {
  const active = state.filter === status
  // An active tile stays clickable at zero, otherwise its filter could not be switched off here.
  // 最近 also stays: at zero, a longer range is what is needed.
  const disabled = value === 0 && !active && status !== 'recent'
  const hint = active ? tr('再点一次显示全部任务', 'click again to show all tasks') : (disabled ? '' : tr('点击只看这些任务', 'click to show only these'))
  const text = [title, hint].filter(Boolean).join(tr('；', '; '))
  return `<button class="tile t-${status}${value > 0 ? ' has-value' : ''}${active ? ' is-active' : ''}" type="button"` +
    ` data-stub="status" data-status="${status}" title="${esc(text)}" aria-pressed="${active ? 'true' : 'false'}"${disabled ? ' disabled' : ''}>` +
    `<span class="tile-num${value > 999 ? ' is-long' : ''}"><i></i>${value}</span><span class="tile-label">${label}</span>${sub || ''}</button>`
}

function tilesHtml(stats) {
  const since = stats.waiting > 0 ? stats.waitingSince : null
  const longest = since
    ? `<span class="tile-sub">${tr('最久', 'up to')} <span data-wait-since="${Number(since)}">${esc(fmtWait(Date.now() - since))}</span></span>`
    : ''
  const fresh = doneUnits().filter(isNew).length
  const unseen = fresh > 0 ? `<span class="tile-sub">${tr(`未读 ${fresh}`, `${fresh} unread`)}</span>` : ''
  const last = lastActivity()
  const active = last > 0 ? `<span class="tile-sub" data-active-at="${last}">${lastActivityText(last)}</span>` : ''
  const rangeSpec = RANGES[state.range] || RANGES.all
  const overviewTip = state.range === 'all'
    ? tr('按状态分栏汇总全部活跃与近 7 天已完成任务；下方是最近一次活动的时间', 'All active tasks and those done in the last 7 days, grouped by status. Below: when anything was last active')
    : tr(`${rangeSpec.phrase}有活动的任务，按状态分栏展示；下方是最近一次活动的时间`, `Tasks active ${rangeSpec.phrase}, grouped by status. Below: when anything was last active`)
  return `<div class="p-tiles" role="group" aria-label="${tr('任务状态统计', 'Tasks by status')}">` +
    tileHtml('recent', tr('总览', 'All'), recentCount(), overviewTip, active) +
    tileHtml('waiting', tr('等你处理', 'Needs you'), stats.waiting, tr('需要你回答或批准的会话与 Worker', 'Sessions and Workers that need your answer or approval'), longest) +
    tileHtml('working', tr('运行中', 'Running'), stats.working, tr(`会话 ${stats.workingSessions} · Worker ${stats.workingWorkers}（Worker 在跑时，其所属会话也计入）`, `${plural(stats.workingSessions, 'session')} · ${plural(stats.workingWorkers, 'Worker')} (a session counts while one of its Workers runs)`)) +
    tileHtml('waiting_external', tr('等待中', 'Waiting'), stats.waitingExternal, tr('在等外部条件，不需要你处理', 'Waiting for something external, nothing for you to do')) +
    tileHtml('done', tr('已完成', 'Done'), stats.done, tr('最近 7 天内完成的任务', 'Tasks done in the last 7 days') + (fresh > 0 ? tr(`；其中 ${fresh} 条完成后还没看过`, `; ${fresh} not looked at since`) : ''), unseen) +
  '</div>'
}

function doneBarHtml() {
  if (state.filter !== 'done') return ''
  // Both buttons act on what the search leaves, the total does not depend on it.
  const fresh = listedUnits().filter(isNew).length
  const title = tr('按完成时间从新到旧；每个会话一条，其 Worker 收在里面；会话还没结束时，里面已完成的 Worker 不单独列出', 'Latest first; one entry per session with its Workers inside. Done Workers of a session still going are not listed')
  const on = state.unreadOnly
  // While switched on it stays available at zero, otherwise it could not be switched off.
  const unread = fresh > 0 || on
    ? `<button class="pill-btn is-toggle${on ? ' is-active' : ''}" type="button" data-stub="unreadOnly" title="${on ? tr('显示全部已完成任务', 'Show all done tasks') : tr('只看完成后还没看过的任务', 'Show only tasks not looked at since they were done')}" aria-pressed="${on ? 'true' : 'false'}"><i></i>${tr('只看未读', 'Unread only')}<b>${fresh}</b></button>`
    : ''
  const seenAll = fresh > 0
    ? `<button class="pill-btn" type="button" data-stub="seenAll"${isSearching() ? ` title="${tr('只标记当前筛选出来的', 'Marks only what the search shows')}"` : ''}>${SVG.checks}${tr('全部标为已读', 'Mark all read')}</button>`
    : ''
  return `<div class="p-done"><span title="${title}">${tr(`共 ${doneUnits().length} 条`, `${doneUnits().length} in total`)}</span><span class="p-spacer"></span>${unread}${seenAll}</div>`
}

/** Compact 4-step window switcher (1h / 12h / 24h / 全部) for the overview status board. */
function rangeHtml() {
  if (state.filter !== 'recent') return ''
  const label = tr('时间范围筛选', 'Time window')
  const buttons = Object.keys(RANGES).map((range) => {
    const on = range === state.range
    const spec = RANGES[range]
    const tip = range === 'all' ? tr('全部活跃与近 7 天已完成', 'All active and done in 7 days') : spec.phrase
    return `<button class="range-tab${on ? ' is-active' : ''}" type="button" data-stub="range" data-range="${range}" title="${esc(tip)}" aria-pressed="${on ? 'true' : 'false'}">${spec.short}</button>`
  })
  return `<div class="p-range-tabs" role="group" aria-label="${label}">${buttons.join('')}</div>`
}

/** Both act on the list only, so they sit in its title. */
function listToolsHtml() {
  const expanded = anyExpanded(displayedRoots())
  const fold = expanded ? tr('全部折叠', 'Collapse all') : tr('全部展开', 'Expand all')
  const search = state.searchOpen ? tr('关闭搜索并清空条件', 'Close and clear the search') : tr('搜索与按 Agent 筛选', 'Search and filter by agent')
  return `<button class="list-tool${state.searchOpen ? ' is-active' : ''}" type="button" data-stub="search" title="${search}" aria-label="${search}" aria-expanded="${state.searchOpen ? 'true' : 'false'}">${SVG.search}</button>` +
    `<button class="list-tool" type="button" data-stub="collapseAll" title="${fold}" aria-label="${fold}">${expanded ? SVG.collapse : SVG.expand}</button>`
}

function listBarHtml() {
  if (!state.loaded) return ''
  const title = state.filter === 'recent' ? tr('全局看板', 'Overview') : tr('任务列表', 'Tasks')
  return `<div class="list-title"><div class="block-title">${title}</div><span class="p-spacer"></span>${rangeHtml()}${listToolsHtml()}</div>${doneBarHtml()}`
}

function themeButtonHtml() {
  const title = state.theme === 'dark' ? tr('切换到浅色', 'Switch to light') : tr('切换到深色', 'Switch to dark')
  return `<button class="p-iconbtn" type="button" data-stub="theme" title="${title}" aria-label="${title}">${state.theme === 'dark' ? SVG.sun : SVG.moon}</button>`
}

/** Shows the language it switches to, readable to those who want it. */
function langButtonHtml() {
  const title = tr('切换到英文', 'Switch to Chinese')
  return `<button class="p-iconbtn p-lang" type="button" data-stub="lang" title="${title}" aria-label="${title}">${tr('EN', '中')}</button>`
}

function isPinned(id) {
  return state.pins.some((pin) => pin.id === id)
}

function pinButtonHtml(id) {
  const on = isPinned(id)
  const label = on ? tr('取消固定', 'Unpin') : tr('固定到上方', 'Pin to the top')
  return `<button class="pin-btn${on ? ' is-on' : ''}" type="button" tabindex="${on ? 0 : -1}" data-action="pin" data-id="${esc(id)}" title="${label}" aria-label="${label}" aria-pressed="${on ? 'true' : 'false'}">${SVG.pin}</button>`
}

/** A pinned session shows its Bot avatar or project icon where it belongs. */
function pinOwnerIcon(path, node) {
  const ancestors = path.slice(0, -1)
  const bot = ancestors.find((item) => item.kind === 'bot')
  if (bot) {
    const avatar = botAvatarGlyph(bot)
    return `<span class="ico avatar pin-owner${avatar.cls}" aria-hidden="true">${avatar.html}</span>`
  }
  const project = [...ancestors].reverse().find((item) => item.kind === 'pseudo' && (item.projectIcon || String(item.id).startsWith('pseudo:project:')))
  const projectIcon = node?.projectIcon || project?.projectIcon
  if (projectIcon) {
    const html = projectIconHtml({ projectIcon })
    if (html) return `<span class="ico ico-pseudo has-project-icon pin-owner" aria-hidden="true">${html}</span>`
  }
  if (project) return `<span class="ico ico-pseudo pin-owner" aria-hidden="true">${SVG.folder}</span>`
  const pseudo = [...ancestors].reverse().find((item) => item.kind === 'pseudo')
  if (pseudo) return `<span class="ico ico-pseudo pin-owner" aria-hidden="true">${SVG.folder}</span>`
  if (node?.kind === 'session') return `<span class="ico ico-session pin-owner" aria-hidden="true">${SVG.chat}</span>`
  return `<span class="ico ico-pseudo pin-owner" aria-hidden="true">${SVG.folder}</span>`
}

function pinHtml(pin) {
  const path = findPath(pin.id) || []
  const node = findNode(pin.id)
  const name = node ? node.name : pin.name
  // Without a node the worker may just not have looked for it yet.
  const gone = !node && (state.snapshot.missing || []).includes(pin.id)
  const fresh = Boolean(node) && isNew(node)
  const above = path.slice(0, -1).filter((parent) => parent.id !== 'pseudo:workspaces').map((parent) => parent.name)
  const from = above[0] || (node && node.from) || ''
  const title = [[...(above.length ? above : [from]), name].filter(Boolean).join(' › '), node ? node.waitNote : '', fresh ? tr('完成后还没看过', 'Not looked at since it was done') : ''].filter(Boolean).join('\n')
  const status = gone ? tr('已不在 Orca 中', 'No longer in Orca') : !node ? '' : fresh ? tr('未读', 'Unread') : statusText(node.status)
  const tone = !node ? (gone ? 'gone' : '') : fresh ? 'new'
    : ({ working: 'run', waiting: 'wait', blocked: 'wait', waiting_external: 'hold', queued: 'hold', done: 'done' }[node.status] || '')
  const dot = `<i class="pin-dot ${tone}"></i>`
  const time = node ? timeHtml(node, true) : ''
  return `<div class="p-pin${gone ? ' is-gone' : ''}">` +
    `<button class="pin-open" type="button" data-action="view" data-id="${esc(pin.id)}" title="${esc(title)}"${node && canView(node) ? '' : ' disabled'}>` +
      pinOwnerIcon(path, node) +
      `<span class="pin-text"><span class="pin-main"><span class="pin-name">${esc(name)}</span><span class="pin-from">${esc(from)}</span></span><span class="pin-state${tone ? ` ${tone}` : ''}">${dot}<span class="pin-status">${status}</span></span><span class="pin-time">${time}</span></span>` +
    '</button>' +
    pinButtonHtml(pin.id) +
    '</div>'
}

/** In the head, so it stays put whatever tile, search or scroll position the list below has. */
function pinsHtml() {
  if (state.pins.length === 0) return ''
  const label = tr('已固定', 'Pinned')
  return `<div class="p-pins" role="group" aria-label="${label}"><div class="block-title">${label} <b>${state.pins.length}</b></div><div class="pins-rows">${[...state.pins].reverse().map(pinHtml).join('')}</div></div>`
}

function headHtml(stats) {
  const loaded = state.loaded
  return '<div class="p-head">' +
    '<div class="p-title-row">' +
      `<span class="p-activity">${SVG.activity}</span>` +
      `<span class="p-title">${tr('运行线程', 'Threads')}</span>` +
      (state.version ? `<span class="p-version" title="${tr('插件版本', 'Plugin version')} ${esc(state.version)}">v${esc(state.version)}</span>` : '') +
      (loaded ? '' : `<span class="p-count">${tr('正在读取…', 'Loading…')}</span>`) +
      '<span class="p-spacer"></span>' + langButtonHtml() + themeButtonHtml() +
    '</div>' +
    (loaded ? tilesHtml(stats) + pinsHtml() : '') +
  '</div>'
}

function warnHtml() {
  if (!state.warnings.length) return ''
  const text = state.warnings.map(workerText).join(' · ')
  return `<div class="p-warn" role="status"><span class="p-warn-icon">${SVG.warn}</span>` +
    `<span class="p-warn-text" title="${esc(text)}">${esc(text)}</span></div>`
}

function footHtml() {
  return `<div class="p-foot">${SVG.shield}<span>${tr('只读 · 不会停止或修改 Orca 里的任务', 'Read-only · never stops or changes tasks in Orca')}</span></div>`
}

function emptyHtml() {
  return `<div class="empty">${SVG.empty}` +
    `<div class="empty-title">${tr('当前没有在运行的线程', 'Nothing is running')}</div>` +
    `<div class="empty-sub">${tr('新的 Bot 会话或 Worker 启动后会自动出现在这里。', 'New Bot sessions and Workers show up here by themselves.')}</div>` +
    '</div>'
}

const STATUS_LABELS = {
  get waiting() { return tr('等你处理', 'Needs you') },
  get working() { return tr('运行中', 'Running') },
  get waiting_external() { return tr('等待中', 'Waiting') },
  get done() { return tr('已完成', 'Done') },
  get recent() { return tr('总览', 'All') },
}
const NONE_ENGLISH = { waiting: 'Nothing needs you', working: 'No running tasks', waiting_external: 'No waiting tasks', done: 'No done tasks' }

function emptyFilteredHtml() {
  if (isSearching()) {
    const rangeSpec = RANGES[state.range] || RANGES.all
    const scope = [
      state.filter === 'recent' ? tr('全局看板', 'Overview') : STATUS_LABELS[state.filter],
      state.unreadOnly ? tr('未读', 'Unread') : '',
      state.filter === 'recent' && state.range !== 'all' ? rangeSpec.label : '',
    ].filter(Boolean).join(' · ')
    return `<div class="empty filtered">${SVG.search}` +
      `<div class="empty-title">${tr('没有匹配的任务', 'No matching tasks')}</div>` +
      `<div class="empty-sub">${scope ? tr(`当前只在「${scope}」里找`, `Only looked in “${scope}”`) : tr('换个关键词或 Agent 试试', 'Try another keyword or agent')}</div>` +
      (state.filter ? `<button class="pill-btn is-outline" type="button" data-stub="searchAll">${tr('在全部任务里找', 'Search all tasks')}</button>` : '') +
      `<button class="pill-btn is-outline" type="button" data-stub="clearSearch">${tr('清空搜索条件', 'Clear search')}</button>` +
      '</div>'
  }
  if (state.filter === 'done' && state.unreadOnly) {
    return `<div class="empty filtered">${SVG.checks}` +
      `<div class="empty-title">${tr('已完成的都看过了', 'You have seen everything that is done')}</div>` +
      `<div class="empty-sub">${tr('再点一次「只看未读」可显示全部', 'Click “Unread only” again to show all')}</div>` +
      '</div>'
  }
  if (state.filter === 'done' && totalStats(state.snapshot.roots).done > 0) {
    return `<div class="empty filtered">${SVG.filter}` +
      `<div class="empty-title">${tr('还没有整个完成的会话', 'No session is completely done yet')}</div>` +
      `<div class="empty-sub">${tr('已完成的 Worker 所属会话仍在进行；再点一次上方「已完成」可显示全部任务', 'The done Workers belong to sessions still going. Click “Done” above again to show all tasks')}</div>` +
      '</div>'
  }
  if (state.filter === 'recent') {
    const rangeSpec = RANGES[state.range] || RANGES.all
    return `<div class="empty filtered">${SVG.empty}` +
      `<div class="empty-title">${state.range === 'all' ? tr('当前没有任务', 'No tasks yet') : tr(`${rangeSpec.phrase}没有活动`, `No activity ${rangeSpec.phrase}`)}</div>` +
      (state.range === 'all' ? '' : `<div class="empty-sub">${tr('可以在上方换一个更长的时间范围', 'Try a longer time range above')}</div>`) +
      '</div>'
  }
  const label = STATUS_LABELS[state.filter]
  return `<div class="empty filtered">${SVG.filter}` +
    `<div class="empty-title">${tr(`没有${label}的任务`, NONE_ENGLISH[state.filter])}</div>` +
    `<div class="empty-sub">${tr(`再点一次上方「${label}」可显示全部任务`, `Click “${label}” above again to show all tasks`)}</div>` +
    '</div>'
}

let shownListBar = ''

function renderHead() {
  const snap = state.snapshot
  // With many pins they scroll in their own frame; a refresh must not jump back to the top.
  const scrolled = [...headEl.querySelectorAll('.pins-rows')].map((el) => el.scrollTop)[0] || 0
  headEl.innerHTML = headHtml(totalStats(snap.roots))
  if (scrolled) for (const el of headEl.querySelectorAll('.pins-rows')) el.scrollTop = scrolled
  // What steers the list sits with it in its frame. Replacing it would close the menu while it is being used.
  const bar = listBarHtml()
  if (bar !== shownListBar) listBarEl.innerHTML = shownListBar = bar
}

function renderWarn() {
  warnEl.innerHTML = warnHtml()
}

let shownLayout = ''

/** What time alone can change on screen: which rows there are and in what order, overflow counts, and the 最近 number. */
function layoutKey(roots) {
  return recentCount() + (hasOwnFolds() ? JSON.stringify(roots, ['id', 'children', 'fullCount']) : '')
}

function renderTree() {
  const scrollTop = treeEl.scrollTop
  if (!state.loaded) {
    treeEl.innerHTML = `<div class="empty loading">${SVG.empty}` +
      `<div class="empty-title">${tr('正在读取本机 Orca 任务…', 'Reading local Orca tasks…')}</div>` +
      '</div>'
    return
  }
  const allRoots = state.snapshot.roots || []
  const roots = displayedRoots()
  shownLayout = layoutKey(roots)
  // Rebuilding the rows would otherwise drop the keyboard position on every refresh.
  const active = document.activeElement
  const focusedRow = active && active.dataset ? active.dataset.row : undefined
  if (allRoots.length === 0) treeEl.innerHTML = emptyHtml()
  else if (isFiltered() && roots.length === 0) treeEl.innerHTML = emptyFilteredHtml()
  else treeEl.innerHTML = roots.length ? roots.map(nodeHtml).join('') : emptyHtml()
  treeEl.scrollTop = scrollTop
  if (focusedRow) {
    for (const row of treeEl.querySelectorAll('.row')) {
      if (row.dataset.row === focusedRow) row.focus({ preventScroll: true })
    }
  }
}

let shownAgents = ''

function renderSearch() {
  if (!searchEl) return
  searchEl.hidden = !state.searchOpen
  if (!state.searchOpen) return
  queryCountEl.textContent = isSearching() ? tr(`${hitCount()} 条`, `${hitCount()} found`) : ''
  queryClearEl.hidden = !queryEl.value
  agentEl.classList.toggle('is-active', Boolean(state.agent))
  const entered = isSearching(searchConditions())
  const paused = entered && state.searchPaused
  const label = paused ? tr('恢复搜索条件', 'Apply the search again') : tr('暂停搜索条件，内容保留', 'Pause the search and keep what is entered')
  searchEl.classList.toggle('is-paused', paused)
  pauseEl.classList.toggle('is-active', entered && !paused)
  pauseEl.disabled = !entered
  pauseEl.title = pauseEl.ariaLabel = label
  pauseEl.innerHTML = paused ? SVG.filterOff : SVG.filter
  // Replacing the options would close the menu while it is being used.
  if (document.activeElement === agentEl) return
  const counts = agentCounts()
  if (state.agent && !counts.has(state.agent)) counts.set(state.agent, 0)
  const options = [...counts]
    .sort((a, b) => (a[0] === UNKNOWN_AGENT) - (b[0] === UNKNOWN_AGENT) || b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([agent, tasks]) => `<option value="${esc(agent)}">${agent === UNKNOWN_AGENT ? tr('未识别', 'Unknown') : esc(agent)} (${tasks})</option>`)
  const html = `<option value="">${tr('全部 Agent', 'All agents')}</option>${options.join('')}`
  if (html !== shownAgents) agentEl.innerHTML = shownAgents = html
  agentEl.value = state.agent || ''
}

function renderAll() {
  renderHead()
  renderSearch()
  renderWarn()
  renderTree()
}

function updateTicking() {
  if (document.visibilityState !== 'visible') return
  for (const el of [...treeEl.querySelectorAll('.time[data-at]'), ...headEl.querySelectorAll('.time[data-at]')]) {
    const text = timeText(el.dataset.mode, Number(el.dataset.at), Date.now())
    if (text !== el.textContent) el.textContent = text
  }
  for (const el of headEl.querySelectorAll('[data-wait-since]')) {
    const since = Number(el.dataset.waitSince)
    if (Number.isFinite(since)) el.textContent = fmtWait(Date.now() - since)
  }
  for (const el of headEl.querySelectorAll('[data-active-at]')) {
    const text = lastActivityText(Number(el.dataset.activeAt))
    if (text !== el.textContent) el.textContent = text
  }
}

function showToast(message) {
  if (!toastEl) return
  toastEl.textContent = String(message == null ? '' : message)
  toastEl.classList.add('show')
  if (toastTimer) clearTimeout(toastTimer)
  toastTimer = setTimeout(() => { toastEl.classList.remove('show') }, 2600)
}

function fallbackOpenMessage(node) {
  if (!node) return tr('已在 Orca 中打开', 'Opened in Orca')
  if (node.kind === 'bot') return workerText(`已在 Orca 中打开：Bot · ${node.name}`)
  if (node.kind === 'session') return workerText(`已在 Orca 中打开：会话 · ${short(node.name, 22)}`)
  return workerText(`已在 Orca 中打开：Worker 工作区 · ${short(node.name, 20)}`)
}

function expandAncestors(id) {
  const path = findPath(id)
  if (!path) return false
  for (let i = 0; i < path.length - 1; i += 1) {
    const node = path[i]
    if (node.children && node.children.length) state.collapsed.delete(node.id)
  }
  return true
}

function flashRow(id) {
  state.flash = { id, until: Date.now() + 950 }
  renderAll()
  const targetId = id
  setTimeout(() => {
    if (state.flash && state.flash.id === targetId && Date.now() >= state.flash.until) {
      state.flash = null
      const rows = treeEl.querySelectorAll('.row')
      for (const row of rows) {
        if (row.dataset.row === targetId) row.classList.remove('flash')
      }
    }
  }, 1000)
}

function applySnapshot(snapshot) {
  const key = JSON.stringify({ stats: snapshot.stats, roots: snapshot.roots, pinned: snapshot.pinned, missing: snapshot.missing })
  const changed = key !== state.snapshotKey
  // Not `loaded`, which a failed first reading sets too.
  const first = !state.snapshotKey
  state.received = snapshot
  state.snapshot = localizeSnapshot(snapshot)
  state.snapshotKey = key
  state.loaded = true
  if (first) state.collapsed = isFiltered() ? new Set() : allBranchIds(snapshot.roots)
  // Tasks move between time sections and out of the recent range even when nothing else changes.
  if (changed || first || layoutKey(displayedRoots()) !== shownLayout) renderAll()
}

function errText(error) {
  if (error && typeof error === 'object' && error.message) return String(error.message)
  return String(error)
}

async function request(name, input) {
  const api = window.orca && window.orca.plugin
  if (!api || typeof api.request !== 'function') throw new Error('Orca 面板桥不可用')
  return api.request(name, input || {}, { timeoutMs: name === 'board.get' ? 15_000 : 20_000 })
}

/** Kept in Chinese like the worker's own warnings, see warnHtml(). Says how old the board on screen is; a board that was never read has no age to report. */
function staleWarning(what, generatedAt, error) {
  const age = generatedAt > 0 ? `，数据截至 ${fmtStamp(generatedAt)}` : ''
  return `${what}${age}${error ? ` · ${error}` : ''}`
}

function applyGetResponse(answer) {
  if (!answer || typeof answer !== 'object' || !answer.snapshot || !Array.isArray(answer.snapshot.roots)) {
    state.warnings = ['看板返回了无效数据']
    renderWarn()
    if (!state.loaded) {
      state.loaded = true
      renderAll()
    }
    return
  }
  let warnings = Array.isArray(answer.warnings)
    ? answer.warnings.filter((item) => typeof item === 'string' && item.length > 0)
    : []
  if (answer.ok === false) warnings = [staleWarning('刷新失败', answer.snapshot.generatedAt, answer.error), ...warnings]
  const version = typeof answer.version === 'string' && answer.version ? answer.version : null
  if (version !== state.version) {
    state.version = version
    if (state.loaded) renderHead()
  }
  applySnapshot(answer.snapshot)
  const changed = JSON.stringify(warnings) !== JSON.stringify(state.warnings)
  state.warnings = warnings
  if (changed) renderWarn()
}

function applyGetFailure(error) {
  state.loaded = true
  state.warnings = [staleWarning('无法连接看板后台', state.snapshot.generatedAt, errText(error))]
  renderWarn()
  if (!state.snapshotKey) renderAll()
}

function refreshBoard() {
  if (!getInFlight) {
    getInFlight = (async () => {
      try {
        const answer = await request('board.get', { pinned: state.pins.map((pin) => pin.id) })
        applyGetResponse(answer)
      } catch (error) {
        applyGetFailure(error)
      } finally {
        getInFlight = null
      }
    })()
  }
  return getInFlight
}

function stopTimer() {
  if (pollTimer) {
    clearTimeout(pollTimer)
    pollTimer = null
  }
}

function schedulePoll(delay) {
  stopTimer()
  if (document.visibilityState !== 'visible') return
  pollTimer = setTimeout(() => {
    pollTimer = null
    void pollOnce()
  }, delay)
}

async function pollOnce() {
  if (document.visibilityState !== 'visible') return
  await refreshBoard()
  schedulePoll(2000)
}

function startPollingNow() {
  if (document.visibilityState !== 'visible') {
    stopTimer()
    return
  }
  stopTimer()
  void loadReview()
  void syncPins()
  void pollOnce()
}

async function handleView(id) {
  const node = findNode(id)
  if (!node) {
    showToast(workerText('找不到该节点，可能已超过 7 天保留期'))
    return
  }
  try {
    const result = await request('board.view', { id })
    if (result && result.ok) {
      expandAncestors(id)
      if (isNew(node) && (node.kind === 'session' || doneUnits().some((unit) => unit.id === id))) markSeen({ since: 0, seen: { [id]: Date.now() } })
      flashRow(id)
      showToast(workerText(result.message) || fallbackOpenMessage(node))
      void refreshBoard()
    } else {
      showToast(workerText(result && result.error) || tr('打开失败', 'Could not open it'))
    }
  } catch (error) {
    showToast(`${tr('打开失败：', 'Could not open it: ')}${workerText(errText(error))}`)
  }
}

function openItemFrom(target) {
  const id = target.dataset.id
  if (!id) return
  const number = Number(target.dataset.itemNumber)
  void handleOpenItem(id, target.dataset.itemBot && Number.isInteger(number) && number > 0
    ? { botId: target.dataset.itemBot, number }
    : null)
}

async function handleOpenItem(id, item) {
  const node = findNode(id)
  if (!node) {
    showToast(workerText('找不到该节点，可能已超过 7 天保留期'))
    return
  }
  try {
    const input = item && item.botId && Number.isInteger(item.number) && item.number > 0
      ? { id, botId: item.botId, number: item.number }
      : { id }
    const result = await request('board.openItem', input)
    if (result && result.ok) {
      expandAncestors(id)
      flashRow(id)
      showToast(workerText(result.message) || tr('已在 Orca 中打开对应会话与 Item', 'Opened its session and Item in Orca'))
      void refreshBoard()
    } else {
      showToast(workerText(result && result.error) || tr('打开 Item 失败', 'Could not open the Item'))
    }
  } catch (error) {
    showToast(`${tr('打开 Item 失败：', 'Could not open the Item: ')}${workerText(errText(error))}`)
  }
}

function toggleId(ids, id) {
  if (ids.has(id)) ids.delete(id)
  else ids.add(id)
}

function toggleCollapse(id) {
  toggleId(hasOwnFolds() ? state.listToggled : state.collapsed, id)
  renderAll()
}

function toggleAll() {
  const roots = displayedRoots()
  const expanded = anyExpanded(roots)
  if (hasOwnFolds()) {
    if (expanded) state.doneExpanded = false
    for (const root of roots) {
      walk(root, (node) => {
        if (node.children && node.children.length && isCollapsed(node) !== expanded) toggleId(state.listToggled, node.id)
      })
    }
  } else state.collapsed = expanded ? allBranchIds(roots) : new Set()
  renderAll()
}

/** Filters are exclusive: choosing another one switches, choosing the active one shows everything. */
function toggleFilter(filter) {
  if (!state.loaded) return
  refilter(() => {
    state.unreadOnly = false
    state.doneExpanded = false
    state.filter = state.filter === filter ? null : filter
  })
  void saveView()
}

/** Switch directly from an overview status section to the full status tab. */
function jumpToStatus(status) {
  if (!state.loaded || !Object.hasOwn(STATUS_LABELS, status)) return
  refilter(() => {
    state.unreadOnly = false
    state.doneExpanded = false
    state.filter = status
  })
  void saveView()
}

/** Folds the user changed stay as they are: it is the same view, only longer or shorter. */
function chooseRange(range) {
  if (!Object.hasOwn(RANGES, range) || range === state.range) return
  state.range = range
  state.doneExpanded = false
  treeEl.scrollTop = 0
  renderAll()
  void saveView()
}

function expandDonePreview() {
  if (state.doneExpanded) return
  state.doneExpanded = true
  renderTree()
}

function toggleUnreadOnly() {
  refilter(() => { state.unreadOnly = !state.unreadOnly })
}

/** Applies a change of conditions. Matches are shown unfolded; without any the earlier folds return. */
function refilter(change) {
  const before = isFiltered()
  // A scroll position means nothing in a view ordered differently or among search results, and vice versa.
  const relaid = () => hasOwnFolds() || isSearching()
  const wasRelaid = relaid()
  change()
  state.listToggled = new Set()
  if (wasRelaid || relaid()) treeEl.scrollTop = 0
  if (isFiltered()) {
    if (!before) state.collapsedBeforeFilter = state.collapsed
    state.collapsed = new Set()
  } else if (before) {
    state.collapsed = new Set(state.collapsedBeforeFilter || allBranchIds(state.snapshot.roots))
    state.collapsedBeforeFilter = null
  }
  renderAll()
}

let queryTimer = null

/** A big board takes a moment to redraw, so wait for a pause in typing. */
function queryChanged() {
  queryClearEl.hidden = !queryEl.value
  clearTimeout(queryTimer)
  queryTimer = setTimeout(() => {
    if (queryEl.value !== state.query) refilter(() => {
      state.query = queryEl.value
      if (state.query) state.searchPaused = false
    })
  }, 150)
}

function clearSearch(agentToo) {
  clearTimeout(queryTimer)
  queryEl.value = ''
  refilter(() => {
    state.query = ''
    if (agentToo) {
      state.agent = null
      state.searchPaused = false
    }
  })
}

function togglePause() {
  if (isSearching(searchConditions())) refilter(() => { state.searchPaused = !state.searchPaused })
}

function toggleSearch() {
  if (!state.loaded) return
  state.searchOpen = !state.searchOpen
  if (state.searchOpen) {
    renderAll()
    queryEl.focus()
  } else if (state.query || state.agent || queryEl.value) clearSearch(true)
  else renderAll()
}

function applyTheme() {
  const root = document.documentElement
  root.dataset.theme = state.theme
  if (hostScheme === state.theme) delete root.dataset.ownPalette
  else root.dataset.ownPalette = ''
}

/** Null for anything that is not a review record. */
function parseReview(value) {
  if (!value || typeof value !== 'object' || !Number.isFinite(value.since)) return null
  const seen = {}
  for (const [id, at] of Object.entries(value.seen || {})) if (Number.isFinite(at)) seen[id] = at
  return { since: value.since, seen }
}

/** Marks only ever add up, so windows sharing the storage cannot undo each other. */
function mergeReview(a, b) {
  if (!a || !b) return a || b
  const since = Math.max(a.since, b.since)
  const oldest = Math.max(since, Date.now() - REVIEW_KEEP_MS)
  const seen = {}
  for (const [id, at] of [...Object.entries(a.seen), ...Object.entries(b.seen)]) {
    if (at > oldest) seen[id] = Math.max(at, seen[id] || 0)
  }
  return { since, seen }
}

/** Without a record everything already finished counts as seen; otherwise a week of tasks would be new. */
async function loadReview() {
  try {
    const stored = parseReview(await window.orca.storage.get(REVIEW_KEY))
    state.review = mergeReview(state.review, stored) || { since: Date.now(), seen: {} }
    if (!stored) await window.orca.storage.set(REVIEW_KEY, state.review)
  } catch {
    // Retried when the panel is shown again; until then nothing is marked as new.
  }
  if (state.loaded) renderAll()
}

function markSeen(marks) {
  state.review = mergeReview(state.review, marks)
  void saveReview()
}

async function saveReview() {
  try {
    const stored = parseReview(await window.orca.storage.get(REVIEW_KEY))
    state.review = mergeReview(state.review, stored)
    await window.orca.storage.set(REVIEW_KEY, state.review)
  } catch (error) {
    showToast(`${tr('已标为已读，但没能保存：', 'Marked as read, but not saved: ')}${errText(error)}`)
  }
}

function parsePins(value) {
  const pins = Array.isArray(value) ? value : []
  return pins
    .filter((pin) => pin && typeof pin.id === 'string' && pin.id.startsWith('session:'))
    .map((pin) => ({ id: pin.id, name: String(pin.name || pin.id) }))
    .slice(0, PINS_MAX)
}

let pinsTask = Promise.resolve()

/**
 * Reads the pins and, given a change, applies it to what is stored rather than to what is on screen: another
 * window may have pinned something meanwhile. One at a time, so quick clicks cannot overwrite each other.
 */
function syncPins(change) {
  pinsTask = pinsTask.then(async () => {
    try {
      const stored = parsePins(await window.orca.storage.get(PINS_KEY))
      const pins = change ? change(stored) : stored
      if (change) await window.orca.storage.set(PINS_KEY, pins)
      state.pins = pins
    } catch (error) {
      // Without a change it is read again when the panel is shown again.
      if (change) showToast(`${tr('已更改，但没能保存：', 'Changed, but not saved: ')}${errText(error)}`)
      return
    }
    if (state.loaded) renderAll()
  })
  return pinsTask
}

function togglePin(id) {
  const node = findNode(id)
  const pinned = isPinned(id)
  if (!pinned && !node) return
  if (!pinned && state.pins.length >= PINS_MAX) {
    showToast(tr(`最多固定 ${PINS_MAX} 个，先取消一个再固定`, `Up to ${PINS_MAX} pins; remove one first`))
    return
  }
  const change = (pins) => {
    const others = pins.filter((pin) => pin.id !== id)
    return (pinned ? others : [...others, { id, name: node.name }]).slice(0, PINS_MAX)
  }
  state.pins = change(state.pins)
  renderAll()
  void syncPins(change)
}

function markAllSeen() {
  const fresh = listedUnits().filter(isNew)
  if (fresh.length === 0) return
  // Only up to what is on screen: a task finishing right now, or one the search hides, stays unread.
  markSeen(isSearching()
    ? { since: 0, seen: Object.fromEntries(fresh.map((unit) => [unit.id, unit.finishedAt])) }
    : { since: Math.max(...fresh.map((unit) => unit.finishedAt)), seen: {} })
  renderAll()
  showToast(tr(`已将 ${fresh.length} 条标为已读`, `Marked ${fresh.length} as read`))
}

async function loadTheme() {
  try {
    const stored = await window.orca.storage.get(THEME_KEY)
    // A click made while this was loading wins.
    if (!themeChosen && (stored === 'dark' || stored === 'light')) state.theme = stored
  } catch {
    // The choice is a convenience: without storage the panel simply opens light.
  }
  applyTheme()
  renderHead()
}

async function toggleTheme() {
  themeChosen = true
  state.theme = state.theme === 'dark' ? 'light' : 'dark'
  applyTheme()
  renderHead()
  try {
    await window.orca.storage.set(THEME_KEY, state.theme)
  } catch (error) {
    showToast(`${tr('主题已切换，但没能保存：', 'Theme switched, but not saved: ')}${errText(error)}`)
  }
}

/** Map legacy stored range keys to the current overview windows (1h / 12h / 24h / all). */
function normalizeRange(value) {
  if (value === 'hour') return '1h'
  return Object.hasOwn(RANGES, value) ? value : null
}

/** Only when the panel opens: a choice made in another window must not switch this one while it is used. */
async function loadView() {
  try {
    const stored = await window.orca.storage.get(VIEW_KEY)
    // A click made while this was loading wins.
    if (viewChosen || !stored || typeof stored !== 'object') return
    refilter(() => {
      if (stored.filter === null || Object.hasOwn(STATUS_LABELS, stored.filter)) state.filter = stored.filter
      const range = normalizeRange(stored.range)
      if (range) state.range = range
    })
  } catch {
    // Without storage the panel simply opens with the last 24h status board.
  }
}

/** What the user chose to look at. Search, 只看未读 and 在全部任务里找 are passing, so they are not kept. */
async function saveView() {
  viewChosen = true
  try {
    await window.orca.storage.set(VIEW_KEY, { filter: state.filter, range: state.range })
  } catch (error) {
    showToast(`${tr('已切换，但没能保存：', 'Switched, but not saved: ')}${errText(error)}`)
  }
}

/** Everything on screen, including the parts that are never re-rendered. */
function applyLang() {
  document.documentElement.lang = tr('zh-CN', 'en')
  document.title = tr('运行线程', 'Threads')
  treeEl.ariaLabel = tr('运行线程树', 'Threads')
  footEl.innerHTML = footHtml()
  if (searchEl) {
    queryEl.placeholder = tr('搜任务、Bot、项目、模型', 'Task, Bot, project, model')
    queryEl.ariaLabel = tr('搜索任务', 'Search tasks')
    queryClearEl.title = queryClearEl.ariaLabel = tr('清空关键词', 'Clear the keyword')
    agentEl.title = agentEl.ariaLabel = tr('按 Agent 筛选', 'Filter by agent')
  }
  if (state.received) state.snapshot = localizeSnapshot(state.received)
  renderAll()
}

async function loadLang() {
  try {
    const stored = await window.orca.storage.get(LANG_KEY)
    // A click made while this was loading wins.
    if (langChosen || !LANGS.includes(stored) || stored === i18n.lang) return
    i18n.lang = stored
  } catch {
    // Without storage the panel simply opens in the system's language.
    return
  }
  applyLang()
}

async function toggleLang() {
  langChosen = true
  i18n.lang = i18n.lang === 'zh' ? 'en' : 'zh'
  applyLang()
  try {
    await window.orca.storage.set(LANG_KEY, i18n.lang)
  } catch (error) {
    showToast(`${tr('语言已切换，但没能保存：', 'Language switched, but not saved: ')}${errText(error)}`)
  }
}

/** The row under an event, unless it hit a button inside the row, which has its own action. */
function rowNode(event) {
  const target = event.target
  if (!target || !target.closest || target.closest('button, a')) return null
  const row = target.closest('[data-row]')
  const path = row ? findPath(row.dataset.row, displayedRoots()) : null
  return path ? path[path.length - 1] : null
}

/** Tasks open, non-empty groups fold. */
function activateRow(node) {
  if (!isTask(node)) {
    if (node.children && node.children.length) toggleCollapse(node.id)
  } else if (canView(node)) void handleView(node.id)
}

function hasSelection() {
  const selection = typeof window.getSelection === 'function' ? window.getSelection() : null
  return Boolean(selection) && !selection.isCollapsed
}

function bindEvents() {
  document.addEventListener('click', (event) => {
    const target = event.target && event.target.closest
      ? event.target.closest('[data-toggle],[data-action],[data-stub]')
      : null
    if (!target) {
      // The second click of a double-click would undo or repeat the first; a drag selects text.
      const node = event.detail > 1 || hasSelection() ? null : rowNode(event)
      if (node) activateRow(node)
      return
    }
    if (target.dataset.stub === 'theme') {
      void toggleTheme()
      return
    }
    if (target.dataset.stub === 'lang') {
      void toggleLang()
      return
    }
    if (target.dataset.stub === 'status') {
      toggleFilter(target.dataset.status)
      return
    }
    if (target.dataset.stub === 'jumpStatus') {
      jumpToStatus(target.dataset.status)
      return
    }
    if (target.dataset.stub === 'range') {
      chooseRange(target.dataset.range)
      return
    }
    if (target.dataset.stub === 'expandDone') {
      expandDonePreview()
      return
    }
    if (target.dataset.stub === 'search') {
      toggleSearch()
      return
    }
    if (target.dataset.stub === 'clearQuery' || target.dataset.stub === 'clearSearch') {
      clearSearch(target.dataset.stub === 'clearSearch')
      queryEl.focus()
      return
    }
    if (target.dataset.stub === 'searchToggle') {
      togglePause()
      return
    }
    if (target.dataset.stub === 'unreadOnly') {
      toggleUnreadOnly()
      return
    }
    if (target.dataset.stub === 'searchAll') {
      refilter(() => {
        state.unreadOnly = false
        state.filter = null
      })
      return
    }
    if (target.dataset.stub === 'seenAll') {
      markAllSeen()
      return
    }
    if (target.dataset.stub === 'collapseAll') {
      toggleAll()
      return
    }
    if (target.dataset.toggle) {
      toggleCollapse(target.dataset.toggle)
      return
    }
    const action = target.dataset.action
    const id = target.dataset.id
    if (!id) return
    if (action === 'view') {
      // The second click of a double-click would open the same thing again.
      if (!(event.detail > 1)) void handleView(id)
    }
    else if (action === 'open-item') openItemFrom(target)
    else if (action === 'pin' && !(event.detail > 1)) togglePin(id)
  })

  // A double-click is just a click here, so it should not select a word; dragging still selects.
  document.addEventListener('mousedown', (event) => {
    if (event.detail > 1 && rowNode(event)) event.preventDefault()
  })
  // While an input method is composing, the text is not what the user means yet.
  document.addEventListener('input', (event) => {
    if (queryEl && event.target === queryEl && !event.isComposing) queryChanged()
  })
  document.addEventListener('compositionend', (event) => {
    if (queryEl && event.target === queryEl) queryChanged()
  })
  document.addEventListener('change', (event) => {
    if (agentEl && event.target === agentEl) refilter(() => {
      state.agent = agentEl.value || null
      if (state.agent) state.searchPaused = false
    })
  })
  document.addEventListener('focusout', (event) => {
    if (agentEl && event.target === agentEl) setTimeout(renderSearch, 0)
  })
  document.addEventListener('keydown', (event) => {
    if (queryEl && event.target === queryEl) {
      if (event.key !== 'Escape' || event.isComposing) return
      event.preventDefault()
      if (queryEl.value) clearSearch(false)
      else toggleSearch()
      return
    }
    if (event.target && event.target.dataset && event.target.dataset.action === 'open-item') {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault()
        openItemFrom(event.target)
      }
      return
    }
    if (!event.target || !event.target.dataset || !event.target.dataset.row) return
    const node = rowNode(event)
    if (!node) return
    const foldable = Boolean(node.children && node.children.length)
    if (event.key === 'Enter' || event.key === ' ') activateRow(node)
    else if (event.key === 'ArrowRight' && foldable && isCollapsed(node)) toggleCollapse(node.id)
    else if (event.key === 'ArrowLeft' && foldable && !isCollapsed(node)) toggleCollapse(node.id)
    else return
    event.preventDefault()
  })

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') startPollingNow()
    else stopTimer()
  })
  window.addEventListener('pagehide', stopTimer)

  try {
    if (window.orca && typeof window.orca.on === 'function') {
      window.orca.on('theme', (theme) => {
        hostScheme = (theme && theme.colorScheme) || null
        // Not before the saved choice is applied, or the panel would flash the default.
        if (document.documentElement.dataset.theme) applyTheme()
      })
    }
  } catch {
    // Theme events are optional; without them the panel keeps its own palette.
  }
}

function boot() {
  if (!treeEl || !headEl || !listBarEl || !warnEl || !footEl || !toastEl) return
  // Orca marks its scheme as a class on <html> and reports later changes as events.
  hostScheme = ['light', 'dark'].find((scheme) => document.documentElement.classList.contains(scheme)) || null
  bindEvents()
  applyLang()
  // Asked for first, so the panel is not shown in the other language or with another view before.
  void loadLang()
  void loadView()
  void loadTheme()
  // Never keep the panel hidden for a slow read.
  setTimeout(applyTheme, 300)
  setInterval(updateTicking, 1000)
  startPollingNow()
}

boot()
