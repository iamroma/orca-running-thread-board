// The panel's language. Chinese is what the code is written in; English stands next to it in tr().
// The worker only speaks Chinese, so its texts are translated here, when they are shown.
const LANGS = ['zh', 'en']
/** Until the user chooses: the system's first language, Chinese of any region or else English. */
const i18n = { lang: /^zh\b/i.test(navigator.language) ? 'zh' : 'en' }

function tr(zh, en) {
  return i18n.lang === 'en' ? en : zh
}

/** `3 Workers`, `1 Worker` */
function plural(count, word) {
  return `${count} ${word}${String(count) === '1' ? '' : 's'}`
}

/** How the English rules below read a name that the worker put in 「」. */
const itemLabel = (text) => text.replace(/^「(.*)」$/s, '“$1”').replace(/^待办$/, 'open item')

const LIST_NAMES = { 'Bot 列表': 'Bot list', '工作区列表': 'Workspace list', 'Agent 会话列表': 'Agent session list' }

/** Whole texts of the worker. Names and messages inside them are kept, unless they are the worker's own too. */
const WORKER_TEXTS = [
  // Groups and places
  [/^直接工作区（非 Bot）$/, () => 'Direct workspaces (no Bot)'],
  [/^工作区$/, () => 'Workspace'],
  [/^workspace · 工作区$/, () => 'workspace'],
  [/^Bot 会话$/, () => 'Bot session'],
  [/^群聊 · 群聊$/, () => 'Group chat'],
  [/^群聊 · (.*)$/s, (name) => `Group chat · ${name}`],

  // Why a task waits
  [/^等待你处理$/, () => 'Needs you'],
  [/^等待你处理：(.*)$/s, (reason) => `Needs you: ${reason}`],
  [/^等你处理 (Item #\d+|「.*」|待办) 等 (\d+) 项$/s, (item, count) => `Needs you: ${itemLabel(item)} (${count} items)`],
  [/^等你处理 (Item #\d+|「.*」|待办)$/s, (item) => `Needs you: ${itemLabel(item)}`],
  [/^等待中 (Item #\d+|「.*?」|待办)( · .*?)? 等 (\d+) 项$/s, (item, text, count) => `Waiting on ${itemLabel(item)}${text || ''} (${count} items)`],
  [/^等待中 (Item #\d+|「.*?」|待办)( · .*)?$/s, (item, text) => `Waiting on ${itemLabel(item)}${text || ''}`],

  // Opening something
  [/^已打开所在工作区，请在标签页中选择「(.*)」$/s, (name) => `Workspace opened. Pick “${name}” from its tabs`],
  [/^已在 Orca 中打开：对应会话与 (Item #\d+)$/, (item) => `Opened in Orca: session and ${item}`],
  [/^已在 Orca 中打开：Bot · (.*)$/s, (name) => `Opened in Orca: Bot · ${name}`],
  [/^已在 Orca 中打开：会话 · (.*)$/s, (name) => `Opened in Orca: session · ${name}`],
  [/^已在 Orca 中打开：Worker 工作区 · (.*)$/s, (name) => `Opened in Orca: Worker workspace · ${name}`],
  [/^已在 Orca 中打开：Worker 终端 · (.*)$/s, (name) => `Opened in Orca: Worker terminal · ${name}`],
  [/^无效的节点 ID$/, () => 'Invalid task ID'],
  [/^工作区 ID 无效$/, () => 'Invalid workspace ID'],
  [/^找不到该节点，可能已超过 7 天保留期$/, () => 'Task not found. It may be past the 7 days tasks are kept'],
  [/^直接工作区节点不支持查看$/, () => 'Workspace groups cannot be opened'],
  [/^找不到该 Bot 的 Home Chat，可能已被删除$/, () => 'This Bot’s Home Chat was not found. It may have been deleted'],
  [/^该会话没有可打开的目标（缺少 chat \/ 工作区信息）$/, () => 'This session has nothing to open (no chat or workspace)'],
  [/^该 Worker 没有可打开的工作区或会话$/, () => 'This Worker has no workspace or session to open'],
  [/^该节点没有可跳转的 Item$/, () => 'This task has no Item to open'],
  [/^打开 Item 失败$/, () => 'Could not open the Item'],
  [/^(打开对应会话失败：.*|该会话没有可打开的目标（.*?）)；(打开 Item #\d+ 失败：.*)$/s, (session, item) => `${workerText(session)}; ${workerText(item)}`],
  [/^打开对应会话失败：(.*)$/s, (error) => `Could not open the session: ${workerText(error)}`],
  [/^打开 (Item #\d+) 失败：(.*)$/s, (item, error) => `Could not open ${item}: ${workerText(error)}`],
  [/^打开会话失败：(.*?)；工作区也失败：(.*)$/s, (error, other) => `Could not open the session: ${workerText(error)}; nor its workspace: ${workerText(other)}`],
  [/^打开会话失败：(.*)$/s, (error) => `Could not open the session: ${workerText(error)}`],
  [/^打开 (Bot|Worker) 失败：(.*)$/s, (kind, error) => `Could not open the ${kind}: ${workerText(error)}`],

  // Reading the board
  [/^(刷新失败|无法连接看板后台)(?:，数据截至 ([\d: -]+?))?(?: · (.*))?$/s, (what, at, error) =>
    (what === '刷新失败' ? 'Refresh failed' : 'Cannot reach the board’s worker') + (at ? `, data as of ${at}` : '') + (error ? ` · ${workerText(error)}` : '')],
  [/^看板返回了无效数据$/, () => 'The board returned invalid data'],
  [/^Orca 面板桥不可用$/, () => 'Orca’s panel bridge is unavailable'],
  [/^(Bot 列表|工作区列表|Agent 会话列表) 读取失败(，使用缓存)?：(.*)$/s, (list, cached, error) => unread(LIST_NAMES[list], cached, error)],
  [/^Bot (.*?) 的会话列表读取失败(，使用缓存)?：(.*)$/s, (bot, cached, error) => unread(`Session list of Bot ${bot}`, cached, error)],
  [/^任务标题读取失败（(.*?)）(，使用缓存)?：(.*)$/s, (run, cached, error) => unread(`Task titles (${run})`, cached, error)],
  [/^Needs-you 待办读取失败（(.*?)）：(.*)$/s, (bot, error) => unread(`Needs-you items (${bot})`, '', error)],
  [/^Worker 等待状态读取失败（(.*?)）：(.*)$/s, (id, error) => unread(`Worker wait state (${id})`, '', error)],
  [/^Worker 列表读取失败，使用缓存：(.*)$/s, (error) => unread('Worker list', true, error)],
  [/^Worker 来源信息读取失败：(.*)$/s, (error) => unread('Worker origins', '', error)],
  [/^Worker 历史读取不完整：(.*)$/s, (error) => `Worker history is incomplete: ${workerText(error)}`],
  [/^Worker 历史过长，未能读完需要展示的部分$/, () => 'Worker history is too long, some of it is missing here'],
  [/^正在读取历史 Worker，还剩 (\d+) 个$/, (count) => `Reading past Workers, ${count} left`],
  [/^没有返回派发信息$/, () => 'no dispatch information returned'],

  // Orca CLI
  [/^找不到本机 Orca CLI（(.*)）$/, (names) => `Orca CLI not found on this machine (${names})`],
  [/^Orca CLI 超过 (\d+)ms 未响应$/, (ms) => `Orca CLI did not respond within ${ms}ms`],
  [/^Orca CLI 输出过大$/, () => 'Orca CLI returned too much output'],
  [/^Orca CLI 输出不是 JSON$/, () => 'Orca CLI did not return JSON'],
  [/^Orca CLI 没有输出（(.*)）$/, (exit) => `Orca CLI returned nothing (${exit})`],
  [/^无法启动 Orca CLI：(.*)$/s, (error) => `Could not start Orca CLI: ${error}`],
  [/^打开 Orca 深链超过 (\d+)ms 未响应$/, (ms) => `Orca link did not open within ${ms}ms`],
  [/^打开 Orca 深链失败（(.*)）$/, (exit) => `Could not open the Orca link (${exit})`],
  [/^无法打开 Orca 深链：(.*)$/s, (error) => `Could not open the Orca link: ${error}`],
  // Last, because it can end any of the errors above.
  [/^(.*)（工作区 API：(.*)）$/s, (error, api) => `${workerText(error)} (workspace API: ${workerText(api)})`],
]

function unread(what, cached, error) {
  return `${what} could not be read${cached ? ', using the cache' : ''}: ${workerText(error)}`
}

/** Anything unknown, such as an error of Orca itself, is shown as it came. */
function workerText(text) {
  if (i18n.lang === 'zh' || typeof text !== 'string') return text
  for (const [pattern, english] of WORKER_TEXTS) {
    const match = pattern.exec(text)
    if (match) return english(...match.slice(1))
  }
  return text
}

/** Names come from the user, except for the outer groups and for sessions without a title. */
function nodeName(node) {
  if (node.id === 'pseudo:workspaces' || String(node.id).startsWith('pseudo:workspace:')) return workerText(node.name)
  const untitled = node.kind === 'session' && /^会话 (\S+)$/.exec(node.name)
  return untitled && node.id.startsWith(`session:${untitled[1]}`) ? `Session ${untitled[1]}` : node.name
}

/** The same board with the worker's own words in the panel's language, so that search finds what is shown. */
function localizeSnapshot(snapshot) {
  if (i18n.lang === 'zh') return snapshot
  const visit = (node) => ({ ...node, name: nodeName(node), waitNote: workerText(node.waitNote), children: (node.children || []).map(visit) })
  return { ...snapshot, roots: (snapshot.roots || []).map(visit), pinned: (snapshot.pinned || []).map(visit) }
}
