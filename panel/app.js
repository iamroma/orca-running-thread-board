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
  /** null shows everything; 'live' is the funnel button, otherwise one status from the tiles. */
  filter: null,
  flash: null,
  loaded: false,
  version: null,
  theme: 'light',
}

const THEME_KEY = 'panel.theme.v1'
/** Orca's own scheme, which decides whether its theme colours fit the panel's. */
let hostScheme = null
let themeChosen = false

const headEl = document.getElementById('head')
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

function isLiveNode(node) {
  return node.status === 'working' || node.status === 'waiting' || node.status === 'blocked'
    || node.status === 'waiting_external'
}

function matchesFilter(node, filter) {
  if (filter === 'live') return node.kind !== 'pseudo' && isLiveNode(node)
  // Same scope as count(): a container's derived status is not a task.
  if (node.kind !== 'session' && node.kind !== 'worker') return false
  return node.status === filter || (filter === 'waiting' && node.status === 'blocked')
}

// Filter ON: keep only matching nodes, but retain any ancestor of a visible node so
// the underlying hierarchy stays intact; branches with no matching nodes are pruned.
function filterRoots(roots, filter = 'live') {
  const visit = (node) => {
    const kids = (node.children || []).map(visit).filter(Boolean)
    if (kids.length > 0 || matchesFilter(node, filter)) {
      // Summaries describe the whole group, not just what the filter leaves visible.
      return node.kind === 'bot' || node.kind === 'pseudo'
        ? { ...node, children: kids, counts: count(node) }
        : { ...node, children: kids }
    }
    return null
  }
  return (roots || []).map(visit).filter(Boolean)
}

function displayedRoots() {
  const roots = state.snapshot.roots || []
  return state.filter ? filterRoots(roots, state.filter) : roots
}

/** 遍历可见任务树。状态分组按会话和 Worker 各自的状态计数，容器不计入。 */
function count(node) {
  const out = {
    liveSessions: 0, working: 0, workingSessions: 0, workingWorkers: 0, queued: 0, done: 0,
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
    else if (n.status === 'queued') out.queued += 1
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

function anyExpanded(roots) {
  let found = false
  for (const root of roots || []) {
    walk(root, (n) => {
      if (n.children && n.children.length && !state.collapsed.has(n.id)) found = true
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

/** Where viewing is possible the icon is a shortcut for the 查看 button, which keeps the tab stop. */
function icon(node) {
  let cls = 'ico-worker'
  let glyph = SVG.term
  if (node.kind === 'bot') { cls = 'avatar'; glyph = esc(initialOf(node)) }
  else if (node.kind === 'pseudo') { cls = 'ico-pseudo'; glyph = SVG.folder }
  else if (node.kind === 'session') { cls = 'ico-session'; glyph = SVG.chat }
  if (node.status === 'done' && (node.kind === 'session' || node.kind === 'worker')) cls += ' is-muted'
  if (!canView(node)) return `<span class="ico ${cls}">${glyph}</span>`
  return `<button class="ico ico-btn ${cls}" type="button" tabindex="-1" data-action="view" data-id="${esc(node.id)}" title="点击查看" aria-label="查看">${glyph}</button>`
}

function canView(node) {
  return node.kind !== 'pseudo' && node.canView !== false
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

function subHtml(node) {
  if (node.kind === 'bot') {
    const s = node.counts || count(node)
    const status = s.liveSessions > 0 ? `<div>${kindTag('bot', 'Bot')} · ${s.liveSessions} 个会话在跑</div>` : ''
    return `${status}<div class="workspace-summary">${groupSummary(s)}</div>`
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

function nodeHtml(node) {
  const kids = node.children || []
  const hasKids = kids.length > 0
  const collapsed = state.collapsed.has(node.id)
  const done = node.status === 'done'
  const isRunning = node.status === 'working'
  const isWait = node.status === 'waiting' || node.status === 'blocked'
  const isHold = node.status === 'waiting_external'
  const flashing = state.flash && state.flash.id === node.id && Date.now() < state.flash.until

  const chev = hasKids
    ? `<button class="chev" type="button" data-toggle="${esc(node.id)}" title="${collapsed ? '展开' : '折叠'}（也可双击整行）" aria-label="${collapsed ? '展开' : '折叠'}">${SVG.chev}</button>`
    : '<span class="chev-space"></span>'

  let actions = ''
  if (canView(node)) {
    const viewBtn = `<button class="btn btn-view" type="button" data-action="view" data-id="${esc(node.id)}">查看</button>`
    const closeBtn = node.canDismiss
      ? `<button class="btn btn-close" type="button" data-action="close" data-id="${esc(node.id)}">关闭</button>`
      : ''
    actions = `<div class="actions">${viewBtn}${closeBtn}</div>`
  }

  const rowCls = `row${done ? ' is-done' : ''}${isRunning ? ' is-run' : ''}${isWait ? ' is-wait' : ''}${isHold ? ' is-hold' : ''}${flashing ? ' flash' : ''}`
  const nodeCls = `node kind-${esc(node.kind)}${collapsed ? ' is-collapsed' : ''}${done ? ' is-done-node' : ''}`
  const aria = hasKids ? ` role="treeitem" aria-expanded="${collapsed ? 'false' : 'true'}"` : ' role="treeitem"'
  const kidsHtml = hasKids
    ? `<div class="children" role="group">${kids.map(nodeHtml).join('')}</div>`
    : ''

  return `<div class="${nodeCls}" data-id="${esc(node.id)}"${aria}>` +
    `<div class="${rowCls}" data-row="${esc(node.id)}">` +
      chev + icon(node) +
      `<div class="label"><div class="name" title="${esc(node.name)}">${esc(node.name)}</div><div class="sub">${subHtml(node)}</div></div>` +
      (node.kind === 'pseudo' ? '' : `<div class="meta"><div class="meta-top">${pill(node.status)}${timeHtml(node)}</div>${actions}</div>`) +
    '</div>' + kidsHtml + '</div>'
}

function tileHtml(status, label, value, title, sub) {
  const active = state.filter === status
  // An active tile stays clickable at zero, otherwise its filter could not be switched off here.
  const disabled = value === 0 && !active
  const hint = active ? '再点一次显示全部任务' : (disabled ? '' : '点击只看这些任务')
  const text = [title, hint].filter(Boolean).join('；')
  return `<button class="tile t-${status}${value > 0 ? ' has-value' : ''}${active ? ' is-active' : ''}" type="button"` +
    ` data-stub="status" data-status="${status}" title="${esc(text)}" aria-pressed="${active ? 'true' : 'false'}"${disabled ? ' disabled' : ''}>` +
    `<span class="tile-num"><i></i>${value}</span><span class="tile-label">${label}</span>${sub || ''}</button>`
}

function tilesHtml(stats) {
  const since = stats.waiting > 0 ? stats.waitingSince : null
  const longest = since
    ? `<span class="tile-sub">最久 <span data-wait-since="${Number(since)}">${esc(fmtWait(Date.now() - since))}</span></span>`
    : ''
  return '<div class="p-tiles" role="group" aria-label="任务状态统计">' +
    tileHtml('waiting', '等你处理', stats.waiting, '需要你回答或批准的会话与 Worker', longest) +
    tileHtml('working', '运行中', stats.working, `会话 ${stats.workingSessions} · Worker ${stats.workingWorkers}（Worker 在跑时，其所属会话也计入）`) +
    tileHtml('waiting_external', '等待中', stats.waitingExternal, '在等外部条件，不需要你处理') +
    tileHtml('queued', '排队中', stats.queued, '尚未真正开始运行的 Worker') +
    tileHtml('done', '已完成', stats.done, '看板上保留的已完成任务：7 天内且未关闭，与下方「今日完成」口径不同') +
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
  const title = '今天结束且目前仍为已完成的任务，含已关闭的；会话按最后活动时间近似。已完成任务在看板保留 7 天或直到关闭' +
    (today.partial ? '。部分历史尚未读完，实际数量可能更多' : '')
  return `<div class="p-today" title="${esc(title)}">${parts.map((part) => `<span>${part}</span>`).join(' · ')}</div>`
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
  const live = state.filter === 'live'
  const filterTitle = live ? '显示全部任务' : '只看运行中、等待中与等你处理'
  const filterBtn = loaded
    ? `<button class="p-iconbtn${live ? ' is-active' : ''}" type="button" data-stub="filter" title="${filterTitle}" aria-label="${filterTitle}" aria-pressed="${live ? 'true' : 'false'}">${SVG.filter}</button>`
    : ''
  return '<div class="p-head">' +
    '<div class="p-title-row">' +
      `<span class="p-activity">${SVG.activity}</span>` +
      '<span class="p-title">运行线程</span>' +
      (state.version ? `<span class="p-version" title="插件版本 ${esc(state.version)}">v${esc(state.version)}</span>` : '') +
      (loaded ? '' : '<span class="p-count">正在读取…</span>') +
      '<span class="p-spacer"></span>' + themeButtonHtml() + filterBtn + collapseBtn +
    '</div>' +
    (loaded ? tilesHtml(stats) + todayHtml(state.snapshot.stats && state.snapshot.stats.today) : '') +
  '</div>'
}

function warnHtml() {
  if (!state.warnings.length) return ''
  const text = state.warnings.join(' · ')
  return `<div class="p-warn" role="status"><span class="p-warn-icon">${SVG.warn}</span>` +
    `<span class="p-warn-text" title="${esc(text)}">${esc(text)}</span></div>`
}

function footHtml() {
  return `<div class="p-foot">${SVG.shield}<span>只读 · 关闭只隐藏看板节点，不影响 Orca 真实任务</span></div>`
}

function emptyHtml() {
  return `<div class="empty">${SVG.empty}` +
    '<div class="empty-title">当前没有在运行的线程</div>' +
    '<div class="empty-sub">新的 Bot 会话或 Worker 启动后会自动出现在这里。</div>' +
    '</div>'
}

const STATUS_LABELS = { waiting: '等你处理', working: '运行中', waiting_external: '等待中', queued: '排队中', done: '已完成' }

function emptyFilteredHtml() {
  const label = STATUS_LABELS[state.filter]
  const title = label ? `没有${label}的任务` : '没有运行中、等待中或等你处理的任务'
  const sub = label ? `再点一次上方「${label}」可显示全部任务` : '关掉过滤可查看其他节点'
  return `<div class="empty filtered">${SVG.filter}` +
    `<div class="empty-title">${title}</div>` +
    `<div class="empty-sub">${sub}</div>` +
    '</div>'
}

function renderHead() {
  const snap = state.snapshot
  headEl.innerHTML = headHtml(totalStats(snap.roots), displayedRoots())
}

function renderWarn() {
  warnEl.innerHTML = warnHtml()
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
  if (allRoots.length === 0) treeEl.innerHTML = emptyHtml()
  else if (state.filter && roots.length === 0) treeEl.innerHTML = emptyFilteredHtml()
  else treeEl.innerHTML = roots.length ? roots.map(nodeHtml).join('') : emptyHtml()
  treeEl.scrollTop = scrollTop
}

function renderAll() {
  renderHead()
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
  if (changed || first) renderAll()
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
  void pollOnce()
}

async function handleView(id) {
  const node = findNode(id)
  if (!node) {
    showToast('找不到该节点，可能已被关闭或已结束')
    return
  }
  try {
    const result = await request('board.view', { id })
    if (result && result.ok) {
      expandAncestors(id)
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
    showToast('找不到该节点，可能已被关闭或已结束')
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

async function handleClose(id) {
  try {
    const result = await request('board.dismiss', { id })
    if (result && result.ok) {
      if (result.snapshot && Array.isArray(result.snapshot.roots)) applySnapshot(result.snapshot)
      if (Array.isArray(result.warnings) && result.warnings.length) {
        state.warnings = result.warnings.filter((item) => typeof item === 'string')
        renderWarn()
      }
      showToast(result.message || '已从看板隐藏（不影响 Orca 真实任务）')
      void refreshBoard()
    } else {
      showToast((result && result.error) || '无法关闭该节点')
    }
  } catch (error) {
    showToast(`关闭失败：${errText(error)}`)
  }
}

function toggleCollapse(id) {
  if (state.collapsed.has(id)) state.collapsed.delete(id)
  else state.collapsed.add(id)
  renderAll()
}

function toggleAll() {
  const roots = displayedRoots()
  const expanded = anyExpanded(roots)
  state.collapsed = expanded ? allBranchIds(roots) : new Set()
  renderAll()
}

/** Filters are exclusive: choosing another one switches, choosing the active one shows everything. */
function toggleFilter(filter) {
  if (!state.loaded) return
  if (state.filter !== filter) {
    // Switching between filters keeps the collapse state from before the first one.
    if (!state.filter) state.collapsedBeforeFilter = new Set(state.collapsed)
    state.filter = filter
    state.collapsed = new Set()
  } else {
    state.filter = null
    state.collapsed = new Set(state.collapsedBeforeFilter || allBranchIds(state.snapshot.roots))
    state.collapsedBeforeFilter = null
  }
  renderAll()
}

function applyTheme() {
  const root = document.documentElement
  root.dataset.theme = state.theme
  if (hostScheme === state.theme) delete root.dataset.ownPalette
  else root.dataset.ownPalette = ''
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

/** The branch a double-click folds; null on buttons, links and rows without children. */
function foldTarget(event) {
  const target = event.target
  if (!target || !target.closest || target.closest('button, a')) return null
  const row = target.closest('[data-row]')
  const node = row ? findNode(row.dataset.row) : null
  return node && node.children && node.children.length > 0 ? node.id : null
}

function bindEvents() {
  document.addEventListener('click', (event) => {
    const target = event.target && event.target.closest
      ? event.target.closest('[data-toggle],[data-action],[data-stub]')
      : null
    if (!target) return
    if (target.dataset.stub === 'theme') {
      void toggleTheme()
      return
    }
    if (target.dataset.stub === 'filter') {
      toggleFilter('live')
      return
    }
    if (target.dataset.stub === 'status') {
      toggleFilter(target.dataset.status)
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
    else if (action === 'close') void handleClose(id)
  })

  document.addEventListener('dblclick', (event) => {
    const id = foldTarget(event)
    if (id) toggleCollapse(id)
  })
  // Keeps the double-click from also selecting a word; dragging still selects text.
  document.addEventListener('mousedown', (event) => {
    if (event.detail > 1 && foldTarget(event)) event.preventDefault()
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
