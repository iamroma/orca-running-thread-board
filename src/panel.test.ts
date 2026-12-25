// Headless panel checks with a tiny DOM mock: verify dismissible close buttons
// on every status and waiting_external filter/pill rendering.
import { assert, test } from 'orca/testing'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import vm from 'node:vm'

function loadPanel(options: { storedTheme?: unknown; hostScheme?: string; storageFails?: boolean } = {}) {
  const source = readFileSync(fileURLToPath(new URL('../panel/app.js', import.meta.url)), 'utf8')
  const makeEl = () => ({
    innerHTML: '',
    scrollTop: 0,
    dataset: {},
    classList: { add() {}, remove() {} },
    querySelectorAll() { return [] },
    addEventListener() {},
  })
  const els: Record<string, ReturnType<typeof makeEl>> = {
    head: makeEl(), warn: makeEl(), tree: makeEl(), foot: makeEl(), toast: makeEl(),
  }
  const listeners: Record<string, Array<(event: any) => void>> = {}
  const requests: Array<{ name: string; input: any }> = []
  const saved: Record<string, unknown> = {}
  const root = {
    dataset: {} as Record<string, string>,
    classList: { add() {}, remove() {}, contains: (name: string) => name === options.hostScheme },
  }
  const context: any = {
    console,
    setTimeout,
    clearTimeout,
    setInterval: () => 0,
    clearInterval() {},
    window: {
      addEventListener() {},
      orca: {
        on: (event: string, fn: (payload: any) => void) => { (listeners[event] ||= []).push(fn) },
        storage: {
          get: async () => options.storedTheme ?? null,
          set: async (key: string, value: unknown) => {
            if (options.storageFails) throw new Error('磁盘已满')
            saved[key] = value
          },
        },
        plugin: {
          request: async (name: string, input: any) => {
            requests.push({ name, input })
            return { ok: true, message: `已打开 ${input?.id ?? ''}` }
          },
        },
      },
    },
    document: {
      visibilityState: 'hidden',
      getElementById: (id: string) => els[id] ?? null,
      documentElement: root,
      addEventListener(type: string, fn: (event: any) => void) {
        (listeners[type] ||= []).push(fn)
      },
      querySelectorAll() { return [] },
    },
  }
  vm.createContext(context)
  vm.runInContext(source, context, { filename: 'panel/app.js' })
  return { context, els, listeners, requests, root, saved }
}

test('工作区只计入真实会话及各层 Worker，并转义路径', () => {
  const { context } = loadPanel()
  const summary = vm.runInContext(`
    const group = {
      kind: 'pseudo', status: 'working', where: '/qa/<case>&', children: [
        { kind: 'session', status: 'working', children: [
          { kind: 'worker', status: 'working', children: [{ kind: 'worker', status: 'waiting' }] },
          { kind: 'worker', status: 'queued' },
        ] },
        { kind: 'session', status: 'waiting_external' },
        { kind: 'session', status: 'done' },
      ],
    }
    subHtml(group)
  `, context)
  assert.ok(summary.includes('运行中 2 · 等待中 1 · 等你处理 1'))
  assert.ok(summary.includes('title="/qa/&lt;case&gt;&amp;"'))
})

test('Bot 也显示运行中 / 等待中 / 等你处理汇总，零值也保留', () => {
  const { context } = loadPanel()
  const result = vm.runInContext(`(() => {
    const bot = {
      id: 'bot:active', kind: 'bot', name: '活跃 Bot', status: 'working',
      canView: true, canDismiss: true, children: [
        { kind: 'session', status: 'working', children: [{ kind: 'worker', status: 'working' }] },
        { kind: 'session', status: 'waiting_external' },
        { kind: 'session', status: 'waiting' },
        { kind: 'session', status: 'done' },
      ],
    }
    const idle = {
      id: 'bot:idle', kind: 'bot', name: '空闲 Bot', status: 'done',
      canView: true, canDismiss: true, children: [{ kind: 'session', status: 'done' }],
    }
    return { bot: subHtml(bot), idle: subHtml(idle), row: nodeHtml(bot) }
  })()`, context)
  assert.ok((result.bot as string).includes('tag-bot') && (result.bot as string).includes('3 个会话在跑'))
  assert.ok((result.bot as string).includes('运行中 2 · 等待中 1 · 等你处理 1'))
  assert.ok((result.idle as string).includes('运行中 0 · 等待中 0 · 等你处理 0'))
  assert.ok(!(result.idle as string).includes('全部会话已完成'), '已完成 Bot 不再显示 Bot · 全部会话已完成')
  assert.ok((result.row as string).includes('data-action="view"') && (result.row as string).includes('data-action="close"'))
})

test('面板首次加载默认全部折叠，点击全部展开按钮才展开', () => {
  const { context } = loadPanel()
  const result = JSON.parse(JSON.stringify(vm.runInContext(`(() => {
    applySnapshot({
      generatedAt: 1,
      stats: { liveSessions: 2, runningWorkers: 1, queuedWorkers: 0, waiting: 0, waitingExternal: 0 },
      roots: [
        {
          id: 'bot:bot-a', kind: 'bot', name: 'Bot A', status: 'working', canView: true, canDismiss: true,
          children: [{
            id: 'session:s1', kind: 'session', name: 'S1', status: 'working', canView: true, canDismiss: true,
            children: [{ id: 'worker:w1', kind: 'worker', name: 'W1', status: 'working', canView: true, canDismiss: true, children: [] }],
          }],
        },
        {
          id: 'pseudo:workspaces', kind: 'pseudo', name: '直接工作区（非 Bot）', status: 'working', canView: false, canDismiss: false,
          children: [{
            id: 'pseudo:workspace:id:ws1', kind: 'pseudo', name: 'ws1', status: 'working', canView: false, canDismiss: false,
            children: [{ id: 'session:s2', kind: 'session', name: 'S2', status: 'working', canView: true, canDismiss: true, children: [] }],
          }],
        },
      ],
    })
    const collapsed = [...state.collapsed].sort()
    const head = headEl.innerHTML
    toggleAll()
    const afterExpand = [...state.collapsed]
    const headExpanded = headEl.innerHTML
    return { collapsed, head, afterExpand, headExpanded }
  })()`, context)))
  assert.deepEqual(result.collapsed, ['bot:bot-a', 'pseudo:workspace:id:ws1', 'pseudo:workspaces', 'session:s1'])
  assert.ok((result.head as string).includes('title="全部展开"'))
  assert.deepEqual(result.afterExpand, [])
  assert.ok((result.headExpanded as string).includes('title="全部折叠"'))
})

test('panel renders a close button for every dismissible status and keeps pseudo non-dismissible', () => {
  const { context } = loadPanel()
  const result = vm.runInContext(`(() => {
    const statuses = ['working', 'waiting', 'waiting_external', 'queued', 'done']
    const rendered = {}
    for (const status of statuses) {
      rendered[status] = nodeHtml({
        id: 'session:' + status,
        kind: status === 'queued' ? 'worker' : 'session',
        name: '任务 ' + status,
        status,
        waitNote: status === 'waiting_external' ? '等待中 Item #222' : null,
        canView: true,
        canDismiss: true,
        children: [],
      })
    }
    const pseudo = nodeHtml({
      id: 'pseudo:workspaces', kind: 'pseudo', name: '直接工作区（非 Bot）',
      status: 'working', canView: false, canDismiss: false, children: [],
    })
    const bot = nodeHtml({
      id: 'bot:root', kind: 'bot', name: 'Bot', status: 'working',
      canView: true, canDismiss: true, children: [],
    })
    return { rendered, pseudo, bot, holdPill: pill('waiting_external'), liveHold: isLiveNode({ status: 'waiting_external' }) }
  })()`, context)

  for (const status of ['working', 'waiting', 'waiting_external', 'queued', 'done']) {
    const html = result.rendered[status] as string
    assert.ok(html.includes('data-action="view"'), `view button missing for ${status}`)
    assert.ok(html.includes('data-action="close"'), `close button missing for ${status}`)
    assert.ok(html.includes('>关闭</button>'), `close label missing for ${status}`)
  }
  assert.ok((result.rendered.working as string).includes(' is-run'), 'working rows must deepen the type tint with is-run')
  for (const status of ['waiting', 'waiting_external', 'queued', 'done']) {
    assert.ok(!(result.rendered[status] as string).includes('is-run'), `${status} rows must not use the running tint`)
  }
  assert.ok(result.bot.includes('data-action="close"'), 'Bot root close button missing')
  assert.ok(!result.pseudo.includes('data-action="close"'), 'pseudo root must stay non-dismissible')
  assert.ok(!result.pseudo.includes('data-action="view"'), 'pseudo root must stay non-viewable')
  assert.ok(result.liveHold, 'waiting_external must be in the live filter set')
  assert.ok(result.holdPill.includes('等待中') && result.holdPill.includes('pill hold'))
})

test('panel snapshot renders waiting_external note/filter/tiles and active close actions', () => {
  const { context, els } = loadPanel()
  const html = vm.runInContext(`(() => {
    applySnapshot({
      generatedAt: 1,
      stats: { liveSessions: 3, runningWorkers: 1, queuedWorkers: 1, waiting: 0, waitingExternal: 1 },
      roots: [{
        id: 'bot:root', kind: 'bot', name: 'Bot', status: 'working', createdAt: 1,
        canView: true, canDismiss: true,
        children: [
          { id: 'session:work', kind: 'session', name: '工作中', status: 'working', createdAt: 2, canView: true, canDismiss: true, children: [] },
          { id: 'session:ext', kind: 'session', name: 'bug处理：DEMO-102', status: 'waiting_external', waitNote: '等待中 Item #222 · 租约占用', createdAt: 3, canView: true, canDismiss: true, children: [
            { id: 'worker:q', kind: 'worker', name: '排队', status: 'queued', createdAt: 4, canView: true, canDismiss: true, children: [] },
          ] },
          { id: 'session:done', kind: 'session', name: '已完成', status: 'done', createdAt: 5, canView: true, canDismiss: true, children: [] },
        ],
      }],
    })
    const filtered = filterRoots([{ id: 'bot:root', status: 'working', children: [
      { id: 'session:ext', status: 'waiting_external', children: [] },
      { id: 'session:done', status: 'done', children: [] },
    ] }])
    return { tree: treeEl.innerHTML, head: headEl.innerHTML, filtered }
  })()`, context)
  const tree = html.tree as string
  assert.ok(tree.includes('data-action="close" data-id="session:work"'), 'active session close missing in DOM')
  assert.ok(tree.includes('data-action="close" data-id="worker:q"'), 'queued worker close missing in DOM')
  assert.ok(tree.includes('data-action="close" data-id="session:ext"'), 'waiting_external close missing in DOM')
  assert.ok(tree.includes('data-action="close" data-id="session:done"'), 'done close missing in DOM')
  assert.ok(tree.includes('data-action="close" data-id="bot:root"'), 'active Bot close missing in DOM')
  assert.ok(tree.includes('wait-note wait-hold'))
  assert.ok(tree.includes('等待中 Item #222'))
  assert.ok(!tree.includes('is-wait'), 'waiting_external must not use amber is-wait row class')
  assert.ok(html.head.includes('<span class="tile-num"><i></i>1</span><span class="tile-label">等待中</span>'))
  assert.ok(html.head.includes('只看运行中、等待中与等你处理'))
  assert.equal(html.filtered.length, 1)
  assert.equal(JSON.stringify(html.filtered[0].children.map((child: any) => child.id)), JSON.stringify(['session:ext']))
  assert.ok(els.tree.innerHTML.includes('close'))
})

test('行尾时间：运行计时、已等多久、何时完成，准确时间在悬停提示里', () => {
  const { context } = loadPanel()
  const local = (...parts: [number, number, number, number, number]) => new Date(...parts).getTime()
  const now = local(2026, 11, 25, 15, 30)
  const finished = (at: number) => vm.runInContext(`fmtFinished(${at}, ${now})`, context)
  assert.deepEqual([
    now + 5_000, now - 59_000, now - 25 * 60_000, local(2026, 11, 25, 13, 24), local(2026, 11, 25, 0, 0),
    local(2026, 11, 24, 23, 59), local(2026, 11, 24, 0, 0), local(2026, 11, 23, 23, 59),
  ].map(finished), ['刚刚', '刚刚', '25 分钟前', '2 小时前', '15 小时前', '昨天 23:59', '昨天 00:00', '12-23'])
  assert.equal(vm.runInContext('[30e3, 18 * 60e3, 78 * 60e3, 26 * 3600e3].map(fmtWaited).join()', context), '<1m,18m,1h 18m,1d 2h')

  const time = (node: object) => vm.runInContext(`timeHtml(${JSON.stringify({ kind: 'worker', ...node })})`, context) as string
  const at = Date.now() - 18 * 60_000 - 500
  assert.ok(/title="[\d-]+ [\d:]+ 开始运行">18:00</.test(time({ status: 'working', startedAt: at })))
  assert.ok(/title="[\d-]+ [\d:]+ 开始等待">已等 18m</.test(time({ status: 'waiting', startedAt: at })))
  assert.ok(time({ status: 'waiting_external', startedAt: at }).includes('>已等 18m<'))
  assert.ok(/ 完成，耗时 5m 12s">18 分钟前</.test(time({ status: 'done', finishedAt: at, durationSec: 312 })))
  assert.ok(/title="最后活动 [\d-]+ [\d:]+">18 分钟前</.test(time({ kind: 'session', status: 'done', finishedAt: at })))
  assert.equal(time({ status: 'done' }), '')
  assert.equal(time({ status: 'queued', startedAt: at }), '')
})

test('刷新失败时写明数据截至时间，从未读到数据时不写', () => {
  const { context, els } = loadPanel()
  const today = new Date().setHours(0, 5, 0, 0)
  const fail = (generatedAt: number) => {
    vm.runInContext(`applyGetResponse(${JSON.stringify({ ok: false, error: 'CLI 超时', snapshot: { generatedAt, stats: {}, roots: [] } })})`, context)
    return els.warn.innerHTML
  }
  assert.ok(fail(0).includes('>刷新失败 · CLI 超时<'))
  assert.ok(fail(today).includes('>刷新失败，数据截至 00:05 · CLI 超时<'))
  assert.ok(fail(new Date(2026, 0, 2, 3, 4).getTime()).includes('数据截至 01-02 03:04'))
  vm.runInContext("applyGetFailure(new Error('已断开'))", context)
  assert.ok(els.warn.innerHTML.includes('无法连接看板后台，数据截至 01-02 03:04 · 已断开'))
})

const settle = () => new Promise((resolve) => setTimeout(resolve, 0))
const clickTheme = (panel: ReturnType<typeof loadPanel>) =>
  panel.listeners.click[0]({ target: { closest: () => ({ dataset: { stub: 'theme' } }) } })

test('点图标等于查看，双击的第二下不重复打开', async () => {
  const { context, listeners, requests } = loadPanel()
  const html = JSON.parse(JSON.stringify(vm.runInContext(`(() => {
    const row = (kind, extra) => nodeHtml({ id: kind + ':1', kind, name: '名称', status: 'working', canView: true, canDismiss: true, children: [], ...extra })
    applySnapshot({ generatedAt: 1, stats: {}, roots: [{ id: 'session:1', kind: 'session', name: '名称', status: 'working', canView: true, canDismiss: true, children: [] }] })
    return { bot: row('bot'), session: row('session'), worker: row('worker'), pseudo: row('pseudo'), fixed: row('session', { canView: false }) }
  })()`, context)))
  for (const kind of ['bot', 'session', 'worker']) {
    assert.match(html[kind], new RegExp(`<button class="ico ico-btn [^>]*data-action="view" data-id="${kind}:1"`))
  }
  assert.ok(!html.pseudo.includes('ico-btn'), '分组没有可查看的对象')
  assert.ok(!html.fixed.includes('ico-btn'))

  const iconButton = { dataset: { action: 'view', id: 'session:1' } }
  for (const detail of [1, 2]) listeners.click![0]!({ detail, target: { closest: () => iconButton } })
  await new Promise((resolve) => setTimeout(resolve, 0))
  assert.deepEqual(requests.filter((r) => r.name === 'board.view').map((r) => r.input.id), ['session:1'])
})

test('双击整行展开或收起，按钮、图标和没有下级的行不响应', () => {
  const { context, listeners } = loadPanel()
  vm.runInContext(`applySnapshot({ generatedAt: 1, stats: {}, roots: [{
    id: 'bot:a', kind: 'bot', name: 'A', status: 'working', canView: true, canDismiss: true,
    children: [{ id: 'session:leaf', kind: 'session', name: 'S', status: 'working', canView: true, canDismiss: true, children: [] }],
  }] })`, context)
  const collapsed = () => vm.runInContext('[...state.collapsed].join()', context)
  // 双击落在行内文字，或行内的按钮上。
  const on = (row: string, onButton = false) => {
    let prevented = false
    const event = {
      detail: 2,
      preventDefault: () => { prevented = true },
      target: { closest: (selector: string) => selector === '[data-row]' ? { dataset: { row } } : onButton ? {} : null },
    }
    listeners.mousedown![0]!(event)
    listeners.dblclick![0]!(event)
    return prevented
  }
  assert.equal(collapsed(), 'bot:a')
  assert.equal(on('bot:a'), true, '双击时不选中文字')
  assert.equal(collapsed(), '')
  assert.equal(on('session:leaf'), false)
  assert.equal(on('bot:a', true), false)
  assert.equal(collapsed(), '')
  on('bot:a')
  assert.equal(collapsed(), 'bot:a')
})

test('标题旁显示插件版本，未知时不显示', () => {
  const { context } = loadPanel()
  const result = JSON.parse(JSON.stringify(vm.runInContext(`(() => {
    const snapshot = { generatedAt: 1, stats: {}, roots: [] }
    applyGetResponse({ ok: true, snapshot })
    const unknown = headEl.innerHTML
    applyGetResponse({ ok: true, snapshot, version: '0.4.0' })
    return { unknown, known: headEl.innerHTML }
  })()`, context)))
  assert.ok(!result.unknown.includes('p-version'))
  assert.ok(result.known.includes('运行线程</span><span class="p-version" title="插件版本 0.4.0">v0.4.0</span>'))
})

test('主题默认浅色，点击切换深色并记住选择', async () => {
  const panel = loadPanel({ hostScheme: 'light' })
  assert.equal(panel.root.dataset.theme, undefined, 'nothing is shown before the saved choice is known')
  await settle()
  assert.deepEqual(panel.root.dataset, { theme: 'light' })
  assert.ok(panel.els.head.innerHTML.includes('title="切换到深色"'))
  clickTheme(panel)
  await settle()
  assert.deepEqual(panel.root.dataset, { theme: 'dark', ownPalette: '' })
  assert.ok(panel.els.head.innerHTML.includes('title="切换到浅色"'))
  assert.deepEqual(panel.saved, { 'panel.theme.v1': 'dark' })
  // Orca switching afterwards never changes the choice, only whose colours are used.
  panel.listeners.theme[0]({ colorScheme: 'dark' })
  assert.deepEqual(panel.root.dataset, { theme: 'dark' })
})

test('主题沿用上次选择；Orca 为深色时默认仍是浅色；无效值和保存失败不影响使用', async () => {
  const dark = loadPanel({ storedTheme: 'dark' })
  await settle()
  assert.equal(dark.root.dataset.theme, 'dark')

  const invalid = loadPanel({ storedTheme: { odd: 1 }, hostScheme: 'dark' })
  await settle()
  assert.deepEqual(invalid.root.dataset, { theme: 'light', ownPalette: '' })

  const failing = loadPanel({ storageFails: true })
  await settle()
  clickTheme(failing)
  await settle()
  assert.equal(failing.root.dataset.theme, 'dark')
  assert.ok((failing.els.toast as any).textContent.includes('没能保存'))
})

test('状态统计互不重叠，点击只看该状态，再点一次恢复折叠', () => {
  const { context, els, listeners } = loadPanel()
  vm.runInContext(`
    const leaf = (id, kind, status, extra) => ({ id, kind, name: id, status, canView: true, canDismiss: true, children: [], ...extra })
    applySnapshot({
      generatedAt: 1,
      stats: { today: { workers: 12, sessions: 3, workerMedianSec: 372, partial: false } },
      roots: [{
        id: 'bot:a', kind: 'bot', name: 'A', status: 'working', canView: true, canDismiss: true,
        children: [
          leaf('s:run', 'session', 'working', { children: [
            leaf('w:run', 'worker', 'working'),
            leaf('w:wait', 'worker', 'waiting', { startedAt: Date.now() - 18 * 60_000 }),
            leaf('w:queue', 'worker', 'queued'),
          ] }),
          leaf('s:wait', 'session', 'waiting', { startedAt: Date.now() - 5 * 60_000 }),
          leaf('s:done', 'session', 'done'),
        ],
      }],
    })
  `, context)
  const number = (status: string) => els.head.innerHTML
    .match(new RegExp(`data-status="${status}"[^>]*><span class="tile-num"><i></i>(\\d+)<`))?.[1]
  assert.deepEqual(['waiting', 'working', 'waiting_external', 'queued', 'done'].map(number), ['2', '2', '0', '1', '1'])
  assert.ok(els.head.innerHTML.includes('会话 1 · Worker 1'), 'running count must be split in the tooltip')
  assert.ok(/data-wait-since="\d+">18m</.test(els.head.innerHTML), 'longest wait must be shown')
  assert.ok(/data-status="waiting_external"[^>]* disabled>/.test(els.head.innerHTML), 'empty tiles are not clickable')
  assert.ok(els.head.innerHTML.replace(/<\/?span>/g, '').includes('今日完成 Worker 12 · 会话 3 · Worker 耗时中位数 6m'))

  const press = (dataset: Record<string, string>) => listeners.click[0]({ target: { closest: () => ({ dataset }) } })
  const shown = () => [...els.tree.innerHTML.matchAll(/data-row="([^"]+)"/g)].map((match) => match[1])
  const collapsed = () => vm.runInContext('[...state.collapsed].sort().join()', context)
  const before = collapsed()
  press({ stub: 'status', status: 'waiting' })
  assert.deepEqual(shown(), ['bot:a', 's:run', 'w:wait', 's:wait'])
  assert.ok(/data-status="waiting"[^>]*aria-pressed="true"/.test(els.head.innerHTML))
  assert.equal(number('working'), '2', 'tiles always count the whole board')
  assert.ok(els.tree.innerHTML.includes('运行中 2 · 等待中 0 · 等你处理 2'), 'group summaries ignore the filter')
  press({ stub: 'status', status: 'queued' })
  assert.deepEqual(shown(), ['bot:a', 's:run', 'w:queue'])
  press({ stub: 'status', status: 'done' })
  assert.deepEqual(shown(), ['bot:a', 's:done'])
  press({ stub: 'filter' })
  assert.deepEqual(shown(), ['bot:a', 's:run', 'w:run', 'w:wait', 's:wait'])
  press({ stub: 'status', status: 'waiting' })
  press({ stub: 'status', status: 'waiting' })
  assert.ok(shown().includes('s:done'))
  assert.equal(collapsed(), before, 'collapse state from before the first filter must come back')
})

test('筛选中的状态清零后仍可取消；历史不完整时标出下限', () => {
  const { context, els } = loadPanel()
  vm.runInContext(`
    const snapshot = (status) => ({
      generatedAt: 1,
      stats: { today: { workers: 4, sessions: 1, workerMedianSec: null, partial: true } },
      roots: [{ id: 's', kind: 'session', name: 'S', status, canView: true, canDismiss: true, children: [] }],
    })
    applySnapshot(snapshot('waiting'))
    toggleFilter('waiting')
    applySnapshot(snapshot('done'))
  `, context)
  assert.ok(els.tree.innerHTML.includes('没有等你处理的任务'))
  assert.ok(!/data-status="waiting"[^>]* disabled/.test(els.head.innerHTML))
  assert.ok(els.head.innerHTML.replace(/<\/?span>/g, '').includes('今日完成 Worker ≥4 · 会话 ≥1'))
  assert.ok(!els.head.innerHTML.includes('中位数'))
  assert.equal(vm.runInContext('[30e3, 60e3, 3600e3, 3900e3, 90000e3].map(fmtWait).join()', context), '<1m,1m,1h,1h,1d')
})

test('panel bolds agent/model text, keeps other sub parts plain and colors action buttons', () => {
  const { context } = loadPanel()
  const result = vm.runInContext(`(() => {
    const session = nodeHtml({
      id: 'session:a', kind: 'session', name: '任务', status: 'working',
      agent: 'pi · easyrouter-agent/deepseek-v4.1-flash', where: 'Home Chat',
      canView: true, canDismiss: true, children: [],
    })
    const worker = nodeHtml({
      id: 'worker:a', kind: 'worker', name: '子任务', status: 'working',
      agent: 'pi · gpt-5', canView: true, canDismiss: true, children: [],
    })
    const agentOnly = nodeHtml({
      id: 'session:b', kind: 'session', name: '等待', status: 'waiting',
      agent: 'opencode', where: 'Bot 会话', waitNote: '等你处理 Item #1',
      canView: true, canDismiss: true, children: [],
    })
    const direct = nodeHtml({
      id: 'session:c', kind: 'session', name: '直接', status: 'done',
      agent: 'claude · claude-opus-5-5', where: '工作区',
      canView: true, canDismiss: true, children: [],
    })
    const escaped = nodeHtml({
      id: 'worker:x', kind: 'worker', name: 'x', status: 'working',
      agent: '<img src=x onerror=1>', canView: true, canDismiss: true, children: [],
    })
    return { session, worker, agentOnly, direct, escaped }
  })()`, context)

  assert.ok(result.session.includes('<span class="agent-model">pi · easyrouter-agent/deepseek-v4.1-flash</span>'))
  assert.ok(result.session.includes('</span> · Home Chat'), 'location must stay outside bold agent/model')
  assert.ok(result.session.includes('class="kind-tag tag-session"'), 'kind tag must not be wrapped in agent-model')
  assert.ok(result.worker.includes('<span class="agent-model">pi · gpt-5</span>'))
  assert.ok(result.worker.includes('class="kind-tag tag-worker"'))
  assert.ok(result.agentOnly.includes('<span class="agent-model">opencode</span>'))
  assert.ok(result.agentOnly.includes('wait-note') && result.agentOnly.includes('等你处理 Item #1'))
  assert.ok(result.direct.includes('<span class="agent-model">claude · claude-opus-5-5</span>'))
  assert.ok(result.direct.includes('data-action="view"') && result.direct.includes('data-action="close"'))
  assert.ok(result.session.includes('class="btn btn-view"'))
  assert.ok(result.session.includes('class="btn btn-close"'))
  assert.ok(!result.escaped.includes('<img'), 'agent label must stay escaped')
  assert.ok(result.escaped.includes('&lt;img src=x onerror=1&gt;'))
})

test('panel links the concrete Item #N in wait notes and opens its session + sidebar item on click', async () => {
  const { context, listeners, requests } = loadPanel()
  const html = vm.runInContext(`(() => ({
    held: nodeHtml({
      id: 'session:item', kind: 'session', name: 'SDLC v3 流程复盘与优化建议', status: 'waiting_external',
      waitNote: '等待中 Item #199 · Batch A–E 已全部装 live',
      waitItem: { botId: 'bot-dev', number: 199 },
      canView: true, canDismiss: true, children: [],
    }),
    plain: nodeHtml({
      id: 'session:plain', kind: 'session', name: '普通等待', status: 'waiting',
      waitNote: '等你处理 Item #300', canView: true, canDismiss: true, children: [],
    }),
  }))()`, context)
  assert.ok(html.held.includes('class="wait-item-link"'), 'Item #N must render as a clickable link')
  assert.ok(html.held.includes('data-action="open-item" data-id="session:item"'), 'item link must target the node')
  assert.ok(html.held.includes('>Item #199</button>'), 'concrete Item #N must be linked')
  assert.ok(!html.held.includes('data-view='), 'row itself must not be a click target')
  assert.ok(!html.plain.includes('data-action="open-item"'), 'notes without item metadata stay plain text')

  vm.runInContext(`applySnapshot({
    generatedAt: 1,
    stats: { liveSessions: 1, runningWorkers: 0, queuedWorkers: 0, waiting: 0, waitingExternal: 1 },
    roots: [{
      id: 'session:item', kind: 'session', name: 'SDLC v3 流程复盘与优化建议', status: 'waiting_external',
      waitNote: '等待中 Item #199 · Batch A–E 已全部装 live',
      waitItem: { botId: 'bot-dev', number: 199 }, createdAt: 1,
      canView: true, canDismiss: true, children: [],
    }],
  })`, context)

  const click = listeners.click?.[0]
  assert.ok(click, 'click listener missing')
  const fakeLink = { dataset: { action: 'open-item', id: 'session:item' } }
  click({ target: { closest: (selector: string) => selector.includes('[data-action]') ? fakeLink : null } })
  await new Promise((resolve) => setTimeout(resolve, 0))
  assert.ok(requests.some((r) => r.name === 'board.openItem' && r.input.id === 'session:item'), 'item click must call board.openItem')
  assert.ok(!requests.some((r) => r.name === 'board.view'), 'item click must not call board.view')
})

