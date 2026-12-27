// 运行线程看板 panel: polls the plugin worker via window.orca.plugin.request.
const SVG = {
  chat: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linejoin="round"><path d="M3 3.75h10A1.25 1.25 0 0 1 14.25 5v5A1.25 1.25 0 0 1 13 11.25h-5.6L4.25 13.5v-2.25H3A1.25 1.25 0 0 1 1.75 10V5A1.25 1.25 0 0 1 3 3.75Z"/></svg>',
  term: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="3" width="12" height="10" rx="2"/><path d="m5.2 6.6 2 1.4-2 1.4M8.6 9.4h2.2"/></svg>',
  folder: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linejoin="round"><path d="M2.2 4.5A1.5 1.5 0 0 1 3.7 3h2.6l1.4 1.5h4.6a1.5 1.5 0 0 1 1.5 1.5v5.5A1.5 1.5 0 0 1 12.3 13H3.7a1.5 1.5 0 0 1-1.5-1.5v-7Z"/></svg>',
  chev: '<svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="m3 4.5 3 3 3-3"/></svg>',
  activity: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M1.5 8.5h2.8l1.5-4.2 2.5 7.4 1.6-3.2h4.6"/></svg>',
  collapse: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 6.2 8 3l3.5 3.2M4.5 9.8 8 13l3.5-3.2"/></svg>',
  expand: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 3 8 6.2 11.5 3M4.5 13 8 9.8 11.5 13"/></svg>',
  shield: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"><path d="M8 2 3.2 3.8v3.7c0 2.8 2 4.9 4.8 6.5 2.8-1.6 4.8-3.7 4.8-6.5V3.8L8 2Z"/><path d="m6 7.9 1.5 1.4L10 6.5"/></svg>',
  empty: '<svg viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="20" cy="20" r="13"/><path d="M13 20h4l2.2-5 3.2 10 2.2-5H27"/></svg>',
  warn: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M8 2.2 14 13H2L8 2.2Z"/><path d="M8 6.2v3.2M8 11.3h.01"/></svg>',
  sun: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round"><circle cx="8" cy="8" r="2.8"/><path d="M8 1.6v1.5M8 12.9v1.5M1.6 8h1.5M12.9 8h1.5M3.5 3.5l1 1M11.5 11.5l1 1M12.5 3.5l-1 1M4.5 11.5l-1 1"/></svg>',
  moon: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linejoin="round"><path d="M13.4 9.6A5.7 5.7 0 0 1 6.4 2.6a5.7 5.7 0 1 0 7 7Z"/></svg>',
  search: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><circle cx="7" cy="7" r="4.2"/><path d="m10.2 10.2 3.3 3.3"/></svg>',
  checks: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="m1.8 8.6 2.9 2.9 6-6.6M7.9 11.1l.4.4 6-6.6"/></svg>',
  filter: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"><path d="M2.3 3.2h11.4L9.5 8.1v4.2l-3 1.4V8.1L2.3 3.2Z"/></svg>',
}

const emptySnapshot = () => ({
  generatedAt: 0,
  stats: { liveSessions: 0, runningWorkers: 0, queuedWorkers: 0, waiting: 0, waitingExternal: 0 },
  roots: [],
})

const state = {
  snapshot: emptySnapshot(),
  snapshotKey: '',
  warnings: [],
  collapsed: new Set(),
  collapsedBeforeFilter: null,
  /** null shows the whole tree, otherwise the tile that is on. The panel opens with what was active last. */
  filter: 'recent',
  flash: null,
  /** In the finished list: branches whose fold state differs from their default, see isCollapsed(). */
  listToggled: new Set(),
  /** How far back 最近活跃 looks; a key of RANGES, not kept when the panel closes. */
  range: 'yesterday',
  /** In the finished list: hide what was already looked at. Off again whenever a filter changes. */
  unreadOnly: false,
  /** Search on top of the filter. Closing it clears both conditions, so none can stay on unseen. */
  searchOpen: false,
  query: '',
  agent: null,
  /** What the user has looked at since it finished; null until read from storage. */
  review: null,
  loaded: false,
  version: null,
  theme: 'light',
}

const THEME_KEY = 'panel.theme.v1'
const REVIEW_KEY = 'panel.reviewed.v1'
/** Finished tasks stay on the board for 7 days, so older marks can never matter again. */
const REVIEW_KEEP_MS = 8 * 86_400_000
/** Orca's own scheme, which decides whether its theme colours fit the panel's. */
let hostScheme = null
let themeChosen = false

const headEl = document.getElementById('head')
const searchEl = document.getElementById('search')
const queryEl = document.getElementById('search-query')
const queryCountEl = document.getElementById('search-count')
const queryClearEl = document.getElementById('search-clear')
const agentEl = document.getElementById('search-agent')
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
  if (minutes < 1) return '刚刚'
  if (minutes < 60) return `${minutes} 分钟前`
  const date = new Date(at)
  const today = new Date(now)
  if (date.toDateString() === today.toDateString()) return `${Math.floor(minutes / 60)} 小时前`
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1)
  return date.toDateString() === yesterday.toDateString() ? `昨天 ${fmtClock(date)}` : fmtDay(date)
}

function timeText(mode, at, now) {
  if (mode === 'done') return fmtFinished(at, now)
  return mode === 'wait' ? `已等 ${fmtWaited(now - at)}` : fmtElapsed(now - at)
}

/** Each row shows the one time that matters for its status; exact values are in the tooltip. */
function timeHtml(node) {
  const duration = node.durationSec != null ? `耗时 ${fmtDur(node.durationSec)}` : ''
  let mode = 'run'
  let at = Number(node.startedAt)
  let title = ''
  if (node.status === 'done') {
    mode = 'done'
    at = Number(node.finishedAt)
    if (!at) return duration ? `<span class="time">${duration}</span>` : ''
    title = node.kind === 'session' ? `最后活动 ${fmtStamp(at, true)}` : `${fmtStamp(at, true)} 完成`
    if (duration) title += `，${duration}`
  } else {
    if (!at || node.status === 'queued') return ''
    if (node.status !== 'working') mode = 'wait'
    title = `${fmtStamp(at, true)} 开始${mode === 'wait' ? '等待' : '运行'}`
  }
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
  return path ? path[path.length - 1] : null
}

/** Calendar days, because that is how one looks for something; 7 days is as long as tasks are kept. */
const RANGES = {
  hour: { label: '1 小时', phrase: '最近 1 小时' },
  today: { label: '今天', phrase: '今天' },
  yesterday: { label: '昨天起', phrase: '昨天以来' },
  week: { label: '7 天', phrase: '最近 7 天' },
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
  return at === Infinity ? '刚刚' : fmtFinished(at, Date.now())
}

function recentCount() {
  let recent = 0
  for (const root of state.snapshot.roots || []) walk(root, (node) => { if (isTask(node) && isRecent(node)) recent += 1 })
  return recent
}

/** Same tree, but on every level whatever was active last comes first. */
function byActivity(nodes) {
  const latest = (node) => {
    let at = 0
    walk(node, (n) => { if (isTask(n)) at = Math.max(at, activityOf(n)) })
    return at
  }
  return nodes
    .map((node) => ({ at: latest(node), node: { ...node, children: byActivity(node.children || []) } }))
    .sort((a, b) => (a.at === b.at ? 0 : b.at > a.at ? 1 : -1))
    .map((entry) => entry.node)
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

function currentSearch() {
  return { words: foldText(state.query).split(/\s+/).filter(Boolean), agent: state.agent }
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
    { id: 'wait:long', name: '3 天以上', until: now - 3 * day },
    { id: 'wait:days', name: '1–3 天', until: now - day },
    { id: 'wait:day', name: '1 天内', until: Infinity },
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
    { id: 'done:hour', name: '最近 1 小时', from: now - 3_600_000 },
    { id: 'done:today', name: '今天', from: midnight },
    { id: 'done:yesterday', name: '昨天', from: yesterday },
    { id: 'done:older', name: '更早', from: -Infinity },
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
  return state.filter === 'recent' ? byActivity(kept) : kept
}

/** What a list view shows, before it is split into sections. */
function listedUnits(search = currentSearch()) {
  const all = state.filter === 'waiting_external' ? waitUnits() : doneUnits()
  const units = state.unreadOnly ? all.filter(isNew) : all
  if (!isSearching(search)) return units
  return units.map((unit) => filterRoots([unit], null, search, foldText(unit.origin))[0]).filter(Boolean)
}

/** Agents among the tasks shown, with how many each would leave; the chosen agent itself is ignored. */
function agentCounts() {
  const search = { ...currentSearch(), agent: null }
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
    liveSessions: 0, working: 0, workingSessions: 0, workingWorkers: 0, done: 0,
    waiting: 0, waitingExternal: 0, waitingSince: null,
  }
  walk(node, (n) => {
    if (n.kind !== 'session' && n.kind !== 'worker') return
    if (n.kind === 'session' && n.status !== 'done') out.liveSessions += 1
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
  const holdsWorkers = node.unit === true || (state.filter === 'recent' && node.kind === 'session')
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

function pill(status) {
  if (status === 'working') return '<span class="pill run"><i></i>运行中</span>'
  if (status === 'waiting_external') return '<span class="pill hold"><i></i>等待中</span>'
  if (status === 'waiting' || status === 'blocked') return '<span class="pill wait"><i></i>等你处理</span>'
  if (status === 'queued') return '<span class="pill queue"><i></i>排队中</span>'
  if (status === 'done') return '<span class="pill done"><i></i>已完成</span>'
  return `<span class="pill"><i></i>${esc(status)}</span>`
}

/** Clicking a Bot's row folds it, so its avatar is what opens the Bot's chat. */
function icon(node) {
  let cls = 'ico-worker'
  let glyph = SVG.term
  if (node.kind === 'bot') { cls = 'avatar'; glyph = esc(initialOf(node)) }
  else if (node.kind === 'pseudo') { cls = 'ico-pseudo'; glyph = SVG.folder }
  else if (node.kind === 'session') { cls = 'ico-session'; glyph = SVG.chat }
  if (node.status === 'done' && (node.kind === 'session' || node.kind === 'worker')) cls += ' is-muted'
  if (node.kind !== 'bot' || !canView(node)) return `<span class="ico ${cls}">${glyph}</span>`
  return `<button class="ico ico-btn ${cls}" type="button" tabindex="-1" data-action="view" data-id="${esc(node.id)}" title="打开 Bot 的聊天" aria-label="打开 ${esc(node.name)} 的聊天">${glyph}</button>`
}

function canView(node) {
  return node.kind !== 'pseudo' && node.canView !== false
}

function isTask(node) {
  return node.kind === 'session' || node.kind === 'worker'
}

function kindTag(kind, word) {
  return `<span class="kind-tag tag-${kind}">${word}</span>`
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
  const button = `<button class="wait-item-link" type="button" data-action="open-item" data-id="${esc(node.id)}" title="跳转到对应会话并在 Orca 右侧栏打开 ${esc(label)}">${escapedLabel}</button>`
  return escapedText.slice(0, index) + button + escapedText.slice(index + escapedLabel.length)
}

function groupSummary(counts) {
  return `运行中 ${counts.working} · 等待中 ${counts.waitingExternal} · 等你处理 ${counts.waiting}`
}

/** In the waiting list the reason matters most, so it gets lines of its own; the heading already says 等待中. */
function waitUnitSubHtml(node) {
  const reason = { ...node, waitNote: String(node.waitNote || '').replace(/^等待中\s*/, '') }
  const note = reason.waitNote ? `<div class="unit-wait" title="${esc(reason.waitNote)}">${waitNoteInnerHtml(reason)}</div>` : ''
  const about = [node.origin, node.agent].filter(Boolean).join(' · ')
  const parts = [esc(node.origin), node.agent ? `<span class="agent-model">${esc(node.agent)}</span>` : '']
  return `${note}<div class="unit-origin" title="${esc(about)}">${parts.filter(Boolean).join(' · ')}</div>`
}

function workersInside(node) {
  let workers = 0
  for (const child of node.children || []) walk(child, (n) => { if (n.kind === 'worker') workers += 1 })
  return workers
}

function subHtml(node) {
  if (node.kind === 'bot') {
    const s = node.counts || count(node)
    const status = s.liveSessions > 0 ? `<div>${kindTag('bot', 'Bot')} · ${s.liveSessions} 个会话在跑</div>` : ''
    return `${status}<div class="workspace-summary">${groupSummary(s)}</div>`
  }
  if (node.unit && node.status === 'waiting_external') return waitUnitSubHtml(node)
  if (node.unit) {
    const parts = [kindTag(node.kind, node.kind === 'session' ? '会话' : 'Worker')]
    if (node.agent) parts.push(`<span class="agent-model">${esc(node.agent)}</span>`)
    const workers = workersInside(node)
    // A search leaves only the matching Workers.
    if (workers > 0) parts.push(`${node.hit === undefined ? '含' : '匹配'} ${workers} 个 Worker`)
    // One line of its own: the project comes first and stays readable when a long workspace name is cut.
    const origin = node.origin ? `<div class="unit-origin" title="${esc(node.origin)}">${esc(node.origin)}</div>` : ''
    return parts.join(' · ') + origin
  }
  if (node.kind === 'session') {
    const agentLabel = typeof node.agent === 'string' ? node.agent.trim() : ''
    const where = typeof node.where === 'string' ? node.where.trim() : ''
    const genericWhere = !where || where === 'Bot 会话' || where === '工作区' || where === 'workspace · 工作区'
    const extra = []
    if (agentLabel) {
      extra.push(agentLabel)
      if (where && !genericWhere) extra.push(where)
    } else if (where) {
      extra.push(where)
    }
    let html = kindTag('session', '会话')
    if (agentLabel) {
      const parts = [`<span class="agent-model">${esc(agentLabel)}</span>`]
      if (where && !genericWhere) parts.push(esc(where))
      html += ` · ${parts.join(' · ')}`
    } else if (extra.length) {
      html += ` · ${extra.map((part) => esc(part)).join(' · ')}`
    }
    // Their Workers start folded there, so say that there are some.
    const workers = state.filter === 'recent' ? workersInside(node) : 0
    if (workers > 0) html += ` · ${workers} 个 Worker`
    if (node.waitNote) {
      const noteClass = node.status === 'waiting_external' ? 'wait-note wait-hold' : 'wait-note'
      html += ` · <span class="${noteClass}" title="${esc(node.waitNote)}">${waitNoteInnerHtml(node)}</span>`
    }
    return html
  }
  if (node.kind === 'worker') {
    let text = kindTag('worker', 'Worker')
    if (node.agent) text += ` · <span class="agent-model">${esc(node.agent)}</span>`
    if (node.waitNote) text += ` · <span class="wait-note" title="${esc(node.waitNote)}">${esc(node.waitNote)}</span>`
    return text
  }
  if (node.kind === 'pseudo') {
    const ps = node.counts || count(node)
    const path = node.where ? `<div class="workspace-path" title="${esc(node.where)}">${esc(node.where)}</div>` : ''
    return `<div class="workspace-summary">${groupSummary(ps)}</div>${path}`
  }
  return ''
}

function chevHtml(id, collapsed) {
  const label = collapsed ? '展开' : '折叠'
  return `<button class="chev" type="button" tabindex="-1" data-toggle="${esc(id)}" title="${label}" aria-label="${label}">${SVG.chev}</button>`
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
  const fresh = (node.unit || node.kind === 'session') && isNew(node)
  const done = node.status === 'done'
  const isRunning = node.status === 'working'
  const isWait = node.status === 'waiting' || node.status === 'blocked'
  const isHold = node.status === 'waiting_external'
  const flashing = state.flash && state.flash.id === node.id && Date.now() < state.flash.until

  const chev = hasKids
    ? chevHtml(node.id, collapsed)
    : '<span class="chev-space"></span>'

  const rowCls = `row${done ? ' is-done' : ''}${isRunning ? ' is-run' : ''}${isWait ? ' is-wait' : ''}${isHold ? ' is-hold' : ''}${fresh ? ' is-new' : ''}${isTask(node) && !canView(node) ? ' is-static' : ''}${flashing ? ' flash' : ''}`
  const nodeCls = `node kind-${esc(node.kind)}${collapsed ? ' is-collapsed' : ''}${done ? ' is-done-node' : ''}`
  const aria = hasKids ? ` role="treeitem" aria-expanded="${collapsed ? 'false' : 'true'}"` : ' role="treeitem"'
  // The board holds a week of tasks; what is folded away is not worth building.
  const kidsHtml = hasKids && !collapsed
    ? `<div class="children" role="group">${kids.map(nodeHtml).join('')}</div>`
    : ''

  return `<div class="${nodeCls}" data-id="${esc(node.id)}"${aria}>` +
    `<div class="${rowCls}" data-row="${esc(node.id)}" tabindex="0">` +
      chev + icon(node) +
      `<div class="label"><div class="name" title="${esc(node.name)}">${fresh ? '<span class="new-dot" role="img" aria-label="未读" title="完成后还没看过"></span>' : ''}${esc(node.name)}</div><div class="sub">${subHtml(node)}</div></div>` +
      (node.kind === 'pseudo' ? '' : `<div class="meta"><div class="meta-top">${node.unit ? '' : pill(node.status)}${timeHtml(node)}</div></div>`) +
    '</div>' + kidsHtml + '</div>'
}

function tileHtml(status, label, value, title, sub) {
  const active = state.filter === status
  // An active tile stays clickable at zero, otherwise its filter could not be switched off here.
  // 最近活跃 also stays: at zero, a longer range is what is needed.
  const disabled = value === 0 && !active && status !== 'recent'
  const hint = active ? '再点一次显示全部任务' : (disabled ? '' : '点击只看这些任务')
  const text = [title, hint].filter(Boolean).join('；')
  return `<button class="tile t-${status}${value > 0 ? ' has-value' : ''}${active ? ' is-active' : ''}" type="button"` +
    ` data-stub="status" data-status="${status}" title="${esc(text)}" aria-pressed="${active ? 'true' : 'false'}"${disabled ? ' disabled' : ''}>` +
    `<span class="tile-num${value > 999 ? ' is-long' : ''}"><i></i>${value}</span><span class="tile-label">${label}</span>${sub || ''}</button>`
}

function tilesHtml(stats) {
  const since = stats.waiting > 0 ? stats.waitingSince : null
  const longest = since
    ? `<span class="tile-sub">最久 <span data-wait-since="${Number(since)}">${esc(fmtWait(Date.now() - since))}</span></span>`
    : ''
  const fresh = doneUnits().filter(isNew).length
  const unseen = fresh > 0 ? `<span class="tile-sub">未读 ${fresh}</span>` : ''
  const last = lastActivity()
  const active = last > 0 ? `<span class="tile-sub" data-active-at="${last}">${lastActivityText(last)}</span>` : ''
  return '<div class="p-tiles" role="group" aria-label="任务状态统计">' +
    tileHtml('recent', '最近活跃', recentCount(), `${RANGES[state.range].phrase}有活动的任务，不分状态，正在运行和排队的始终算在内；下方是最近一次活动的时间`, active) +
    tileHtml('waiting', '等你处理', stats.waiting, '需要你回答或批准的会话与 Worker', longest) +
    tileHtml('working', '运行中', stats.working, `会话 ${stats.workingSessions} · Worker ${stats.workingWorkers}（Worker 在跑时，其所属会话也计入）`) +
    tileHtml('waiting_external', '等待中', stats.waitingExternal, '在等外部条件，不需要你处理') +
    tileHtml('done', '已完成', stats.done, '最近 7 天内完成的任务，与下方「今日完成」口径不同' + (fresh > 0 ? `；其中 ${fresh} 条完成后还没看过` : ''), unseen) +
  '</div>'
}

function todayHtml(today) {
  if (!today) return ''
  const least = today.partial ? '≥' : ''
  const parts = [`今日完成 Worker ${least}${Number(today.workers) || 0}`, `会话 ${least}${Number(today.sessions) || 0}`]
  if (today.workerMedianSec != null) {
    const sec = today.workerMedianSec
    parts.push(`Worker 耗时中位数 ${fmtDur(sec < 60 ? sec : Math.round(sec / 60) * 60)}`)
  }
  const title = '今天结束且目前仍为已完成的任务；会话按最后活动时间近似。已完成任务在看板保留 7 天' +
    (today.partial ? '。部分历史尚未读完，实际数量可能更多' : '')
  return `<div class="p-today" title="${esc(title)}">${parts.map((part) => `<span>${part}</span>`).join(' · ')}</div>`
}

function doneBarHtml() {
  if (state.filter !== 'done') return ''
  // Both buttons act on what the search leaves, the total does not depend on it.
  const fresh = listedUnits().filter(isNew).length
  const title = '按完成时间从新到旧；每个会话一条，其 Worker 收在里面；会话还没结束时，里面已完成的 Worker 不单独列出'
  const on = state.unreadOnly
  // While switched on it stays available at zero, otherwise it could not be switched off.
  const unread = fresh > 0 || on
    ? `<button class="pill-btn is-toggle${on ? ' is-active' : ''}" type="button" data-stub="unreadOnly" title="${on ? '显示全部已完成任务' : '只看完成后还没看过的任务'}" aria-pressed="${on ? 'true' : 'false'}"><i></i>只看未读<b>${fresh}</b></button>`
    : ''
  const seenAll = fresh > 0
    ? `<button class="pill-btn" type="button" data-stub="seenAll"${isSearching() ? ' title="只标记当前筛选出来的"' : ''}>${SVG.checks}全部标为已读</button>`
    : ''
  return `<div class="p-done"><span title="${title}">共 ${doneUnits().length} 条</span><span class="p-spacer"></span>${unread}${seenAll}</div>`
}

function recentBarHtml() {
  if (state.filter !== 'recent') return ''
  const choices = Object.keys(RANGES).map((range) => {
    const on = range === state.range
    return `<button class="${on ? 'is-active' : ''}" type="button" data-stub="range" data-range="${range}" aria-pressed="${on ? 'true' : 'false'}">${RANGES[range].label}</button>`
  })
  return `<div class="p-range" role="group" aria-label="最近活跃的时间范围">${choices.join('')}</div>`
}

function themeButtonHtml() {
  const title = state.theme === 'dark' ? '切换到浅色' : '切换到深色'
  return `<button class="p-iconbtn" type="button" data-stub="theme" title="${title}" aria-label="${title}">${state.theme === 'dark' ? SVG.sun : SVG.moon}</button>`
}

function headHtml(stats, roots) {
  const loaded = state.loaded
  const expanded = loaded ? anyExpanded(roots) : false
  const title = expanded ? '全部折叠' : '全部展开'
  const collapseBtn = loaded
    ? `<button class="p-iconbtn" type="button" data-stub="collapseAll" title="${title}" aria-label="${title}">${expanded ? SVG.collapse : SVG.expand}</button>`
    : ''
  const searchTitle = state.searchOpen ? '关闭搜索并清空条件' : '搜索与按 Agent 筛选'
  const searchBtn = loaded
    ? `<button class="p-iconbtn${state.searchOpen ? ' is-active' : ''}" type="button" data-stub="search" title="${searchTitle}" aria-label="${searchTitle}" aria-expanded="${state.searchOpen ? 'true' : 'false'}">${SVG.search}</button>`
    : ''
  return '<div class="p-head">' +
    '<div class="p-title-row">' +
      `<span class="p-activity">${SVG.activity}</span>` +
      '<span class="p-title">运行线程</span>' +
      (state.version ? `<span class="p-version" title="插件版本 ${esc(state.version)}">v${esc(state.version)}</span>` : '') +
      (loaded ? '' : '<span class="p-count">正在读取…</span>') +
      '<span class="p-spacer"></span>' + themeButtonHtml() + searchBtn + collapseBtn +
    '</div>' +
    (loaded ? tilesHtml(stats) + todayHtml(state.snapshot.stats && state.snapshot.stats.today) + doneBarHtml() + recentBarHtml() : '') +
  '</div>'
}

function warnHtml() {
  if (!state.warnings.length) return ''
  const text = state.warnings.join(' · ')
  return `<div class="p-warn" role="status"><span class="p-warn-icon">${SVG.warn}</span>` +
    `<span class="p-warn-text" title="${esc(text)}">${esc(text)}</span></div>`
}

function footHtml() {
  return `<div class="p-foot">${SVG.shield}<span>只读 · 不会停止或修改 Orca 里的任务</span></div>`
}

function emptyHtml() {
  return `<div class="empty">${SVG.empty}` +
    '<div class="empty-title">当前没有在运行的线程</div>' +
    '<div class="empty-sub">新的 Bot 会话或 Worker 启动后会自动出现在这里。</div>' +
    '</div>'
}

const STATUS_LABELS = { waiting: '等你处理', working: '运行中', waiting_external: '等待中', done: '已完成', recent: '最近活跃' }

function emptyFilteredHtml() {
  if (isSearching()) {
    const scope = [STATUS_LABELS[state.filter], state.unreadOnly ? '未读' : '', state.filter === 'recent' ? RANGES[state.range].label : ''].filter(Boolean).join(' · ')
    return `<div class="empty filtered">${SVG.search}` +
      '<div class="empty-title">没有匹配的任务</div>' +
      `<div class="empty-sub">${scope ? `当前只在「${scope}」里找` : '换个关键词或 Agent 试试'}</div>` +
      (state.filter ? '<button class="pill-btn is-outline" type="button" data-stub="searchAll">在全部任务里找</button>' : '') +
      '<button class="pill-btn is-outline" type="button" data-stub="clearSearch">清空搜索条件</button>' +
      '</div>'
  }
  if (state.filter === 'done' && state.unreadOnly) {
    return `<div class="empty filtered">${SVG.checks}` +
      '<div class="empty-title">已完成的都看过了</div>' +
      '<div class="empty-sub">再点一次「只看未读」可显示全部</div>' +
      '</div>'
  }
  if (state.filter === 'done' && totalStats(state.snapshot.roots).done > 0) {
    return `<div class="empty filtered">${SVG.filter}` +
      '<div class="empty-title">还没有整个完成的会话</div>' +
      '<div class="empty-sub">已完成的 Worker 所属会话仍在进行；再点一次上方「已完成」可显示全部任务</div>' +
      '</div>'
  }
  if (state.filter === 'recent') {
    return `<div class="empty filtered">${SVG.empty}` +
      `<div class="empty-title">${RANGES[state.range].phrase}没有活动</div>` +
      (state.range === 'week' ? '' : '<div class="empty-sub">可以在上方换一个更长的时间范围</div>') +
      '</div>'
  }
  const label = STATUS_LABELS[state.filter]
  return `<div class="empty filtered">${SVG.filter}` +
    `<div class="empty-title">没有${label}的任务</div>` +
    `<div class="empty-sub">再点一次上方「${label}」可显示全部任务</div>` +
    '</div>'
}

function renderHead() {
  const snap = state.snapshot
  headEl.innerHTML = headHtml(totalStats(snap.roots), displayedRoots())
}

function renderWarn() {
  warnEl.innerHTML = warnHtml()
}

let shownLayout = ''

/** What time alone can change on screen: which rows there are and in what order, and the 最近活跃 number. */
function layoutKey(roots) {
  return recentCount() + (hasOwnFolds() ? JSON.stringify(roots, ['id', 'children']) : '')
}

function renderTree() {
  const scrollTop = treeEl.scrollTop
  if (!state.loaded) {
    treeEl.innerHTML = `<div class="empty loading">${SVG.empty}` +
      '<div class="empty-title">正在读取本机 Orca 任务…</div>' +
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
  queryCountEl.textContent = isSearching() ? `${hitCount()} 条` : ''
  queryClearEl.hidden = !queryEl.value
  agentEl.classList.toggle('is-active', Boolean(state.agent))
  // Replacing the options would close the menu while it is being used.
  if (document.activeElement === agentEl) return
  const counts = agentCounts()
  if (state.agent && !counts.has(state.agent)) counts.set(state.agent, 0)
  const options = [...counts]
    .sort((a, b) => (a[0] === UNKNOWN_AGENT) - (b[0] === UNKNOWN_AGENT) || b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([agent, tasks]) => `<option value="${esc(agent)}">${agent === UNKNOWN_AGENT ? '未识别' : esc(agent)} (${tasks})</option>`)
  const html = `<option value="">全部 Agent</option>${options.join('')}`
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
  for (const el of treeEl.querySelectorAll('.time[data-at]')) {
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
  if (!node) return '已在 Orca 中打开'
  if (node.kind === 'bot') return `已在 Orca 中打开：Bot · ${node.name}`
  if (node.kind === 'session') return `已在 Orca 中打开：会话 · ${short(node.name, 22)}`
  return `已在 Orca 中打开：Worker 工作区 · ${short(node.name, 20)}`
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
  const key = JSON.stringify({ stats: snapshot.stats, roots: snapshot.roots })
  const changed = key !== state.snapshotKey
  const first = !state.loaded
  state.snapshot = snapshot
  state.snapshotKey = key
  state.loaded = true
  if (first) state.collapsed = allBranchIds(snapshot.roots)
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

/** Says how old the board on screen is; a board that was never read has no age to report. */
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
        const answer = await request('board.get', {})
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
  void pollOnce()
}

async function handleView(id) {
  const node = findNode(id)
  if (!node) {
    showToast('找不到该节点，可能已超过 7 天保留期')
    return
  }
  try {
    const result = await request('board.view', { id })
    if (result && result.ok) {
      expandAncestors(id)
      if (doneUnits().some((unit) => unit.id === id && isNew(unit))) markSeen({ since: 0, seen: { [id]: Date.now() } })
      flashRow(id)
      showToast(result.message || fallbackOpenMessage(node))
      void refreshBoard()
    } else {
      showToast((result && result.error) || '打开失败')
    }
  } catch (error) {
    showToast(`打开失败：${errText(error)}`)
  }
}

async function handleOpenItem(id) {
  const node = findNode(id)
  if (!node) {
    showToast('找不到该节点，可能已超过 7 天保留期')
    return
  }
  try {
    const result = await request('board.openItem', { id })
    if (result && result.ok) {
      expandAncestors(id)
      flashRow(id)
      showToast(result.message || '已在 Orca 中打开对应会话与 Item')
      void refreshBoard()
    } else {
      showToast((result && result.error) || '打开 Item 失败')
    }
  } catch (error) {
    showToast(`打开 Item 失败：${errText(error)}`)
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
}

/** Folds the user changed stay as they are: it is the same view, only longer or shorter. */
function chooseRange(range) {
  if (!Object.hasOwn(RANGES, range) || range === state.range) return
  state.range = range
  treeEl.scrollTop = 0
  renderAll()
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
    if (queryEl.value !== state.query) refilter(() => { state.query = queryEl.value })
  }, 150)
}

function clearSearch(agentToo) {
  clearTimeout(queryTimer)
  queryEl.value = ''
  refilter(() => {
    state.query = ''
    if (agentToo) state.agent = null
  })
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
    showToast(`已标为已读，但没能保存：${errText(error)}`)
  }
}

function markAllSeen() {
  const fresh = listedUnits().filter(isNew)
  if (fresh.length === 0) return
  // Only up to what is on screen: a task finishing right now, or one the search hides, stays unread.
  markSeen(isSearching()
    ? { since: 0, seen: Object.fromEntries(fresh.map((unit) => [unit.id, unit.finishedAt])) }
    : { since: Math.max(...fresh.map((unit) => unit.finishedAt)), seen: {} })
  renderAll()
  showToast(`已将 ${fresh.length} 条标为已读`)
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
    showToast(`主题已切换，但没能保存：${errText(error)}`)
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
    if (target.dataset.stub === 'range') {
      chooseRange(target.dataset.range)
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
    if (agentEl && event.target === agentEl) refilter(() => { state.agent = agentEl.value || null })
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
  if (!treeEl || !headEl || !warnEl || !footEl || !toastEl) return
  footEl.innerHTML = footHtml()
  // Orca marks its scheme as a class on <html> and reports later changes as events.
  hostScheme = ['light', 'dark'].find((scheme) => document.documentElement.classList.contains(scheme)) || null
  bindEvents()
  renderAll()
  void loadTheme()
  // Never keep the panel hidden for a slow read.
  setTimeout(applyTheme, 300)
  setInterval(updateTicking, 1000)
  startPollingNow()
}

boot()
