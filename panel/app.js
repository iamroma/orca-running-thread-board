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
  /** null shows the whole tree, otherwise the tile that is on. This, `recentView` and `range` are kept, see saveView(). */
  filter: 'recent',
  flash: null,
  /** In the finished list: branches whose fold state differs from their default, see isCollapsed(). */
  listToggled: new Set(),
  /** How far back 最近活跃 looks; a key of RANGES. */
  range: 'today',
  /** What 最近 lists: `activity` of the tasks, or those `opened` from this board. */
  recentView: 'activity',
  /** Task id -> when it was last opened from this board. */
  opened: {},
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
const LANG_KEY = 'panel.lang.v1'
const REVIEW_KEY = 'panel.reviewed.v1'
const OPENED_KEY = 'panel.opened.v1'
const VIEW_KEY = 'panel.view.v1'
const PINS_KEY = 'panel.pins.v1'
/** They take room from the list, and with many of them none stands out. */
const PINS_MAX = 10
const OPENED_KEEP = 50
/** 最近打开 is for picking up where one left off. Hours rather than a calendar day, so it does not empty at midnight. */
const OPENED_SHOW_MS = 12 * 3_600_000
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
  if (mode === 'open') {
    const ago = fmtFinished(at, now)
    return tr(`${ago}${/\d$/.test(ago) ? ' ' : ''}打开`, `opened ${ago}`)
  }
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

function openedHtml(node) {
  const at = isOpenedView() ? openedAtOf(node) : 0
  if (!at) return ''
  const stamp = fmtStamp(at, true)
  return `<span class="time t-open" data-mode="open" data-at="${at}" title="${tr(`${stamp} 从看板打开`, `Opened from this board ${stamp}`)}">${timeText('open', at, Date.now())}</span>`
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

/** Calendar days, because that is how one looks for something; 7 days is as long as tasks are kept. */
const RANGES = {
  hour: { get label() { return tr('1 小时', '1 hour') }, get phrase() { return tr('最近 1 小时', 'in the last hour') } },
  today: { get label() { return tr('今天', 'Today') }, get phrase() { return tr('今天', 'today') } },
  yesterday: { get label() { return tr('昨天起', '2 days') }, get phrase() { return tr('昨天以来', 'since yesterday') } },
  week: { get label() { return tr('7 天', '7 days') }, get phrase() { return tr('最近 7 天', 'in the last 7 days') } },
}

function rangeStart(range, now = Date.now()) {
  if (range === 'hour') return now - 3_600_000
  if (range === 'week') return now - 7 * 86_400_000
  const today = new Date(now)
  return new Date(today.getFullYear(), today.getMonth(), today.getDate() - (range === 'yesterday' ? 1 : 0)).getTime()
}

/** Running and queued tasks are active now, however long ago they started. */
function activityOf(node) {
  if (node.status === 'working' || node.status === 'queued') return Infinity
  return (node.status === 'done' ? node.finishedAt : node.activityAt || node.startedAt) || 0
}

function isRecent(node) {
  return activityOf(node) >= rangeStart(state.range)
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

function recentCount() {
  let recent = 0
  for (const root of state.snapshot.roots || []) walk(root, (node) => { if (isTask(node) && isRecent(node)) recent += 1 })
  return recent
}

/**
 * Same tree, but on every level whatever has the latest `timeOf` a task comes first. What is running is all
 * active now, so there the last one started leads; its latest output would make the rows swap places all the time.
 */
function latestFirst(nodes, timeOf) {
  const ranked = (node) => {
    let at = 0
    let began = 0
    walk(node, (n) => {
      if (!isTask(n)) return
      const time = timeOf(n)
      at = Math.max(at, time)
      if (time === Infinity) began = Math.max(began, n.startedAt || n.createdAt || 0)
    })
    return { at, began, node: { ...node, children: latestFirst(node.children || [], timeOf) } }
  }
  return nodes
    .map(ranked)
    .sort((a, b) => (a.at === b.at ? b.began - a.began : b.at > a.at ? 1 : -1))
    .map((entry) => entry.node)
}

function matchesFilter(node, filter) {
  if (!filter) return node.kind !== 'pseudo'
  // Same scope as count(): a container's derived status is not a task.
  if (node.kind !== 'session' && node.kind !== 'worker') return false
  if (filter === 'recent') return isOpenedView() ? openedAtOf(node) > 0 : isRecent(node)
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

function isOpenedView() {
  return state.filter === 'recent' && state.recentView === 'opened'
}

/** When the user last opened a task from this board; 0 if never or too long ago to be listed. */
function openedAtOf(node) {
  const at = (isTask(node) && state.opened[node.id]) || 0
  return at >= Date.now() - OPENED_SHOW_MS ? at : 0
}

/** Finished and waiting tasks are listed by time; the other views keep the hierarchy. */
function isListView() {
  return state.filter === 'done' || state.filter === 'waiting_external'
}

/** Views whose rows come and go by themselves, so they have default folds of their own. */
function hasOwnFolds() {
  return isListView() || state.filter === 'recent'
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
    .sort((a, b) => (a.startedAt || Infinity) - (b.startedAt || Infinity) || 0)
}

/** The waiting list: longest wait first, so what may have been forgotten comes up on top. */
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
  return sections.filter((section) => section.children.length > 0)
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
  return shownTree()
}

function shownTree(search = currentSearch()) {
  const roots = state.snapshot.roots || []
  if (!state.filter && !isSearching(search)) return roots
  const kept = filterRoots(roots, state.filter, search)
  if (state.filter !== 'recent') return kept
  return latestFirst(kept, isOpenedView() ? openedAtOf : activityOf)
}

/** What a list view shows, before any split into sections. */
function listedUnits(search = currentSearch()) {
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
  // A session listed only for a Worker inside it opens, or the match would stay out of sight.
  // Among the opened tasks nothing starts folded: they are few, and each was chosen by the user.
  const holdsWorkers = node.unit === true || (state.filter === 'recent' && !isOpenedView() && node.kind === 'session')
  const byDefault = (holdsWorkers && node.hit !== false) || node.folded === true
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

/** Clicking a Bot's row folds it, so its avatar is what opens the Bot's chat. */
function icon(node) {
  let cls = 'ico-worker'
  let glyph = SVG.term
  if (node.kind === 'bot') { cls = 'avatar'; glyph = esc(initialOf(node)) }
  else if (node.kind === 'pseudo') { cls = 'ico-pseudo'; glyph = SVG.folder }
  else if (node.kind === 'session') { cls = 'ico-session'; glyph = SVG.chat }
  if (node.status === 'done' && (node.kind === 'session' || node.kind === 'worker')) cls += ' is-muted'
  glyph += badgeHtml(node)
  const type = { bot: 'Bot', session: tr('会话', 'Session'), worker: 'Worker' }[node.kind]
  if (node.kind !== 'bot' || !canView(node)) return `<span class="ico ${cls}"${type ? ` title="${type}"` : ''}>${glyph}</span>`
  return `<button class="ico ico-btn ${cls}" type="button" tabindex="-1" data-action="view" data-id="${esc(node.id)}" title="${tr('打开 Bot 的聊天', 'Open the Bot’s chat')}" aria-label="${tr(`打开 ${esc(node.name)} 的聊天`, `Open the chat of ${esc(node.name)}`)}">${glyph}</button>`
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

/** The status is left out of the lists that hold only one. */
function stateHtml(node) {
  const listed = node.unit === true
  const time = openedHtml(node) || timeHtml(node, !listed)
  return `<span class="state">${listed ? '' : `<span class="status">${statusText(node.status)}</span>`}${time}</span>`
}

/** Why a task waits, without repeating that it does. */
function reasonHtml(node) {
  const waitNote = String(node.waitNote || '').replace(/^(等待中|等你处理|等待你处理：?|Waiting on|Needs you:?)\s*/, '')
  return waitNote ? `<div class="reason" title="${esc(waitNote)}">${waitNoteInnerHtml({ ...node, waitNote })}</div>` : ''
}

/** Below the name. Groups have no second line, unless a path tells two of the same name apart. */
function subHtml(node) {
  if (node.kind === 'pseudo' && node.where) return `<div class="workspace-path" title="${esc(node.where)}">${esc(node.where)}</div>`
  if (!isTask(node)) return ''
  const origin = node.unit && state.filter !== 'waiting_external' && node.origin ? `<div class="unit-origin" title="${esc(node.origin)}">${esc(node.origin)}</div>` : ''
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
  const collapsed = isCollapsed(section)
  return `<div class="node kind-section${collapsed ? ' is-collapsed' : ''}" data-id="${section.id}" role="treeitem" aria-expanded="${collapsed ? 'false' : 'true'}">` +
    `<div class="row" data-row="${section.id}" tabindex="0">${chevHtml(section.id, collapsed)}` +
    `<div class="label"><div class="name">${section.name}<span class="section-count">${section.children.length}</span></div></div></div>` +
    (collapsed ? '' : `<div class="children" role="group">${section.children.map(nodeHtml).join('')}</div>`) +
  '</div>'
}

function nodeHtml(node) {
  if (node.kind === 'section') return sectionHtml(node)
  const kids = node.children || []
  const hasKids = kids.length > 0
  const collapsed = isCollapsed(node)
  // Read marks are kept per listed task, so a Worker inside a session has none: having opened it counts too.
  const openedAt = isOpenedView() ? openedAtOf(node) : 0
  const fresh = (node.unit || node.kind === 'session' || openedAt > 0) && isNew(node) && !(openedAt >= node.finishedAt)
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

  return `<div class="${nodeCls}" data-id="${esc(node.id)}"${aria}>` +
    `<div class="${rowCls}" data-row="${esc(node.id)}" tabindex="0">` +
      icon(node) +
      `<div class="label"><div class="line"><div class="name" title="${esc(title)}">${fresh ? `<span class="new-dot" role="img" aria-label="${tr('未读', 'Unread')}" title="${tr('完成后还没看过', 'Not looked at since it was done')}"></span>` : ''}${esc(node.name)}</div>${node.kind === 'session' ? pinButtonHtml(node.id) : ''}${hasKids ? foldHtml(node, collapsed) : ''}</div>${subHtml(node)}</div>` +
    '</div>' + kidsHtml + '</div>'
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
  return `<div class="p-tiles" role="group" aria-label="${tr('任务状态统计', 'Tasks by status')}">` +
    tileHtml('recent', tr('最近', 'Recent'), recentCount(), tr(`${RANGES[state.range].phrase}有活动的任务，不分状态，正在运行和排队的始终算在内；下方是最近一次活动的时间`, `Tasks active ${RANGES[state.range].phrase}, whatever their status; running and queued ones always count. Below: when anything was last active`), active) +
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

const RECENT_VIEWS = {
  activity: { get label() { return tr('最近活跃', 'Recently active') }, get title() { return tr('最近有活动的任务，按树形展示', 'Tasks active lately, as a tree') } },
  opened: { get label() { return tr('最近打开', 'Recently opened') }, get title() { return tr('最近 12 小时你从看板打开过的任务，按树形展示，最近打开的在前；直接在 Orca 里切换的不会记录', 'Tasks you opened from this board in the last 12 hours, as a tree, last opened first; switching inside Orca itself is not recorded') } },
}

/** Rarely changed, and remembered, so a menu instead of a row of buttons. */
function rangeHtml() {
  if (state.filter !== 'recent' || isOpenedView()) return ''
  const label = tr('最近活跃的时间范围', 'How far back to look')
  const options = Object.keys(RANGES).map((range) => `<option value="${range}"${range === state.range ? ' selected' : ''}>${RANGES[range].label}</option>`)
  return `<span class="p-range"><select data-stub="range" title="${label}" aria-label="${label}">${options.join('')}</select>${SVG.chev}</span>`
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
  return `<div class="list-title"><div class="block-title">${tr('任务列表', 'Tasks')}</div><span class="p-spacer"></span>${rangeHtml()}${listToolsHtml()}</div>${doneBarHtml()}${recentBarHtml()}`
}

function recentBarHtml() {
  if (state.filter !== 'recent') return ''
  const views = Object.keys(RECENT_VIEWS).map((view) => {
    const on = view === state.recentView
    return `<button class="${on ? 'is-active' : ''}" type="button" data-stub="recentView" data-view="${view}" title="${RECENT_VIEWS[view].title}" aria-pressed="${on ? 'true' : 'false'}">${RECENT_VIEWS[view].label}</button>`
  })
  const viewsHtml = `<div class="p-views" role="group" aria-label="${tr('最近的内容', 'What to list')}">${views.join('')}</div>`
  return viewsHtml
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

function pinButtonHtml(id, dot = '') {
  const on = isPinned(id)
  const label = on ? tr('取消固定', 'Unpin') : tr('固定到上方', 'Pin to the top')
  return `<button class="pin-btn${on ? ' is-on' : ''}" type="button" tabindex="${on ? 0 : -1}" data-action="pin" data-id="${esc(id)}" title="${label}" aria-label="${label}" aria-pressed="${on ? 'true' : 'false'}">${dot}${SVG.pin}</button>`
}

/** The dot leads, so that one look down the edge tells which one needs the user; hovered, it is the pin. */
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
  const dot = `<i class="pin-dot ${node ? (fresh ? 'new' : STATUS_DOTS[node.status] || '') : ''}"></i>`
  return `<div class="p-pin${gone ? ' is-gone' : ''}">${pinButtonHtml(pin.id, dot)}` +
    `<button class="pin-open" type="button" data-action="view" data-id="${esc(pin.id)}" title="${esc(title)}"${node && canView(node) ? '' : ' disabled'}>` +
    `<span class="pin-text"><span class="pin-name">${esc(name)}</span><span class="pin-from">${esc(from)}</span></span><span class="pin-status">${status}</span>${node ? timeHtml(node, true) : ''}</button></div>`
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
  get recent() { return tr('最近', 'Recent') },
}
const NONE_ENGLISH = { waiting: 'Nothing needs you', working: 'No running tasks', waiting_external: 'No waiting tasks', done: 'No done tasks' }

function emptyFilteredHtml() {
  if (isSearching()) {
    const scope = [(state.filter === 'recent' ? RECENT_VIEWS[state.recentView].label : STATUS_LABELS[state.filter]), state.unreadOnly ? tr('未读', 'Unread') : '', state.filter === 'recent' && !isOpenedView() ? RANGES[state.range].label : ''].filter(Boolean).join(' · ')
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
  if (isOpenedView()) {
    return `<div class="empty filtered">${SVG.empty}` +
      `<div class="empty-title">${tr('最近 12 小时没有从看板打开过任务', 'Nothing opened from this board in the last 12 hours')}</div>` +
      `<div class="empty-sub">${tr('在看板里点一个任务打开它，就会记在这里；直接在 Orca 里切换的不会记录', 'Click a task here to open it and it is listed; switching inside Orca itself is not recorded')}</div>` +
      '</div>'
  }
  if (state.filter === 'recent') {
    return `<div class="empty filtered">${SVG.empty}` +
      `<div class="empty-title">${tr(`${RANGES[state.range].phrase}没有活动`, `No activity ${RANGES[state.range].phrase}`)}</div>` +
      (state.range === 'week' ? '' : `<div class="empty-sub">${tr('可以在上方换一个更长的时间范围', 'Try a longer time range above')}</div>`) +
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

/** What time alone can change on screen: which rows there are and in what order, and the 最近 number. */
function layoutKey(roots) {
  return recentCount() + (hasOwnFolds() ? JSON.stringify(roots, ['id', 'children']) : '')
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
  void loadOpened()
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
      if (isTask(node)) markOpened(id)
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

async function handleOpenItem(id) {
  const node = findNode(id)
  if (!node) {
    showToast(workerText('找不到该节点，可能已超过 7 天保留期'))
    return
  }
  try {
    const result = await request('board.openItem', { id })
    if (result && result.ok) {
      expandAncestors(id)
      markOpened(id)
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
    state.filter = state.filter === filter ? null : filter
  })
  void saveView()
}

/** Folds the user changed stay as they are: it is the same view, only longer or shorter. */
function chooseRange(range) {
  if (!Object.hasOwn(RANGES, range) || range === state.range) return
  state.range = range
  treeEl.scrollTop = 0
  renderAll()
  void saveView()
}

function chooseRecentView(view) {
  if (!Object.hasOwn(RECENT_VIEWS, view) || view === state.recentView) return
  refilter(() => { state.recentView = view })
  void saveView()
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

function parseOpened(value) {
  const entries = value && typeof value === 'object' ? Object.entries(value) : []
  return Object.fromEntries(entries.filter(([, at]) => Number.isFinite(at)))
}

/** The later time wins, so windows sharing the storage keep each other's; only the last few are kept. */
function mergeOpened(a, b) {
  const merged = { ...a }
  for (const [id, at] of Object.entries(b)) merged[id] = Math.max(at, merged[id] || 0)
  return Object.fromEntries(Object.entries(merged).sort((x, y) => y[1] - x[1]).slice(0, OPENED_KEEP))
}

async function loadOpened() {
  try {
    state.opened = mergeOpened(state.opened, parseOpened(await window.orca.storage.get(OPENED_KEY)))
  } catch {
    // Retried when the panel is shown again.
  }
  if (state.loaded && isOpenedView()) renderAll()
}

function markOpened(id) {
  state.opened = mergeOpened(state.opened, { [id]: Date.now() })
  void saveOpened()
}

async function saveOpened() {
  try {
    state.opened = mergeOpened(state.opened, parseOpened(await window.orca.storage.get(OPENED_KEY)))
    await window.orca.storage.set(OPENED_KEY, state.opened)
  } catch (error) {
    showToast(`${tr('已打开，但没能记到「最近打开」：', 'Opened, but not saved to “Recently opened”: ')}${errText(error)}`)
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

/** Only when the panel opens: a choice made in another window must not switch this one while it is used. */
async function loadView() {
  try {
    const stored = await window.orca.storage.get(VIEW_KEY)
    // A click made while this was loading wins.
    if (viewChosen || !stored || typeof stored !== 'object') return
    refilter(() => {
      if (stored.filter === null || Object.hasOwn(STATUS_LABELS, stored.filter)) state.filter = stored.filter
      if (Object.hasOwn(RECENT_VIEWS, stored.recentView)) state.recentView = stored.recentView
      if (Object.hasOwn(RANGES, stored.range)) state.range = stored.range
    })
  } catch {
    // Without storage the panel simply opens with today's activity.
  }
}

/** What the user chose to look at. Search, 只看未读 and 在全部任务里找 are passing, so they are not kept. */
async function saveView() {
  viewChosen = true
  try {
    await window.orca.storage.set(VIEW_KEY, { filter: state.filter, recentView: state.recentView, range: state.range })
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

/** Tasks open, groups fold. */
function activateRow(node) {
  if (!isTask(node)) toggleCollapse(node.id)
  else if (canView(node)) void handleView(node.id)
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
    if (target.dataset.stub === 'recentView') {
      chooseRecentView(target.dataset.view)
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
    else if (action === 'open-item') void handleOpenItem(id)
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
    else if (event.target && event.target.dataset && event.target.dataset.stub === 'range') chooseRange(event.target.value)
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
