// Headless panel checks with a tiny DOM mock: rows, filters, times, the finished list and themes.
import { assert, test } from 'orca/testing'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import vm from 'node:vm'

function loadPanel(options: { storedTheme?: unknown; storedLang?: unknown; language?: string; hostScheme?: string; storageFails?: boolean; asOpened?: boolean } = {}) {
  const makeEl = () => ({
    innerHTML: '',
    scrollTop: 0,
    dataset: {},
    classList: { add() {}, remove() {} },
    querySelectorAll() { return [] },
    addEventListener() {},
  })
  const els: Record<string, ReturnType<typeof makeEl>> = {
    head: makeEl(), 'list-bar': makeEl(), warn: makeEl(), tree: makeEl(), foot: makeEl(), toast: makeEl(),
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
    navigator: { language: options.language ?? 'zh-CN' },
    setTimeout,
    clearTimeout,
    setInterval: () => 0,
    clearInterval() {},
    window: {
      addEventListener() {},
      orca: {
        on: (event: string, fn: (payload: any) => void) => { (listeners[event] ||= []).push(fn) },
        storage: {
          get: async (key: string) => {
            if (key === 'panel.theme.v1') return options.storedTheme ?? null
            return saved[key] ?? (key === 'panel.lang.v1' ? options.storedLang : null) ?? null
          },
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
  for (const file of ['i18n.js', 'app.js']) {
    const source = readFileSync(fileURLToPath(new URL(`../panel/${file}`, import.meta.url)), 'utf8')
    vm.runInContext(source, context, { filename: `panel/${file}` })
  }
  // 面板打开时选中「最近」；多数测试从完整的树开始。
  if (!options.asOpened) vm.runInContext('state.filter = null', context)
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
    nodeHtml({ id: 'pseudo:x', name: '工作区', ...group })
  `, context)
  assert.ok(summary.includes('title="工作区\n运行中 2 · 等待中 1 · 等你处理 1"'))
  assert.ok(summary.includes('title="/qa/&lt;case&gt;&amp;"'))
})

test('Bot 只占一行，汇总放在名称的悬停提示里', () => {
  const { context } = loadPanel()
  const result = vm.runInContext(`(() => {
    const bot = {
      id: 'bot:active', kind: 'bot', name: '活跃 Bot', status: 'working',
      canView: true, children: [
        { kind: 'session', status: 'working', children: [{ kind: 'worker', status: 'working' }] },
        { kind: 'session', status: 'waiting_external' },
        { kind: 'session', status: 'waiting' },
        { kind: 'session', status: 'done' },
      ],
    }
    const idle = {
      id: 'bot:idle', kind: 'bot', name: '空闲 Bot', status: 'done',
      canView: true, children: [{ kind: 'session', status: 'done' }],
    }
    return { sub: subHtml(bot) + subHtml(idle), idle: nodeHtml(idle), row: nodeHtml({ ...bot, children: [], counts: count(bot) }) }
  })()`, context)
  assert.equal(result.sub, '')
  assert.ok(!(result.row as string).includes('class="sub"'))
  assert.ok((result.row as string).includes('title="活跃 Bot\n运行中 2 · 等待中 1 · 等你处理 1"'))
  assert.ok((result.idle as string).includes('title="空闲 Bot\n运行中 0 · 等待中 0 · 等你处理 0"'))
  assert.ok((result.row as string).includes('data-action="view"'), 'Bot 头像可点')
})

test('面板首次加载默认全部折叠，点击全部展开按钮才展开', () => {
  const { context } = loadPanel()
  const result = JSON.parse(JSON.stringify(vm.runInContext(`(() => {
    applySnapshot({
      generatedAt: 1,
      stats: { liveSessions: 2, runningWorkers: 1, queuedWorkers: 0, waiting: 0, waitingExternal: 0 },
      roots: [
        {
          id: 'bot:bot-a', kind: 'bot', name: 'Bot A', status: 'working', canView: true,
          children: [{
            id: 'session:s1', kind: 'session', name: 'S1', status: 'working', canView: true,
            children: [{ id: 'worker:w1', kind: 'worker', name: 'W1', status: 'working', canView: true, children: [] }],
          }],
        },
        {
          id: 'pseudo:workspaces', kind: 'pseudo', name: '直接工作区（非 Bot）', status: 'working', canView: false,
          children: [{
            id: 'pseudo:workspace:id:ws1', kind: 'pseudo', name: 'ws1', status: 'working', canView: false,
            children: [{ id: 'session:s2', kind: 'session', name: 'S2', status: 'working', canView: true, children: [] }],
          }],
        },
      ],
    })
    const collapsed = [...state.collapsed].sort()
    const head = listBarEl.innerHTML
    toggleAll()
    const afterExpand = [...state.collapsed]
    const headExpanded = listBarEl.innerHTML
    return { collapsed, head, afterExpand, headExpanded }
  })()`, context)))
  assert.deepEqual(result.collapsed, ['bot:bot-a', 'pseudo:workspace:id:ws1', 'pseudo:workspaces', 'session:s1'])
  assert.ok((result.head as string).includes('title="全部展开"'))
  assert.deepEqual(result.afterExpand, [])
  assert.ok((result.headExpanded as string).includes('title="全部折叠"'))
})

test('任务行可聚焦；行里的按钮只有会话的图钉和 Bot 头像', () => {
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
        children: [],
      })
    }
    const pseudo = nodeHtml({
      id: 'pseudo:workspaces', kind: 'pseudo', name: '直接工作区（非 Bot）',
      status: 'working', canView: false, children: [],
    })
    const bot = nodeHtml({
      id: 'bot:root', kind: 'bot', name: 'Bot', status: 'working',
      canView: true, children: [],
    })
    return { rendered, pseudo, bot, badges: ['waiting', 'working', 'waiting_external', 'queued', 'done'].map((status) => badgeHtml({ kind: 'worker', status })), group: [badgeHtml({ kind: 'bot', counts: { waiting: 1, working: 3 } }), badgeHtml({ kind: 'bot', counts: { waiting: 0, working: 0, waitingExternal: 0 } })] }
  })()`, context)

  for (const status of ['working', 'waiting', 'waiting_external', 'queued', 'done']) {
    const html = result.rendered[status] as string
    const buttons = [...html.matchAll(/<button[^>]*data-action="([^"]+)"/g)].map((match) => match[1])
    assert.ok(html.includes('tabindex="0"') && html.split('<button').length - 1 === buttons.length)
    assert.deepEqual(buttons, status === 'queued' ? [] : ['pin'], `buttons for ${status}`)
  }
  assert.ok((result.rendered.working as string).includes(' is-run'), 'running rows are marked for their secondary text')
  for (const status of ['waiting', 'waiting_external', 'queued', 'done']) {
    assert.ok(!(result.rendered[status] as string).includes('is-run'), `${status} rows must not use the running tint`)
  }
  assert.ok(result.bot.includes('data-action="view"'))
  assert.ok(!result.pseudo.includes('data-action="view"'), 'pseudo root must stay non-viewable')
  assert.deepEqual(result.badges.map((html: string) => /badge (\w+)/.exec(html)?.[1] ?? '').join(), 'wait,run,hold,,', '还没结束的才有圆点')
  assert.ok(result.group[0].includes('badge wait') && result.group[0].includes('aria-label="等你处理"'), '分组显示里面最紧急的状态，折叠时也看得到')
  assert.equal(result.group[1], '')
  assert.ok((result.rendered.waiting as string).includes('<span class="status">等你处理</span>'), '状态不只靠颜色')
})

test('panel snapshot renders waiting_external note/tiles and every row', () => {
  const { context, els } = loadPanel()
  const html = vm.runInContext(`(() => {
    applySnapshot({
      generatedAt: 1,
      stats: { liveSessions: 3, runningWorkers: 1, queuedWorkers: 1, waiting: 0, waitingExternal: 1 },
      roots: [{
        id: 'bot:root', kind: 'bot', name: 'Bot', status: 'working', createdAt: 1,
        canView: true,
        children: [
          { id: 'session:work', kind: 'session', name: '工作中', status: 'working', createdAt: 2, canView: true, children: [] },
          { id: 'session:ext', kind: 'session', name: 'bug处理：DEMO-102', status: 'waiting_external', waitNote: '等待中 Item #222 · 租约占用', createdAt: 3, canView: true, children: [
            { id: 'worker:q', kind: 'worker', name: '排队', status: 'queued', createdAt: 4, canView: true, children: [] },
          ] },
          { id: 'session:done', kind: 'session', name: '已完成', status: 'done', createdAt: 5, canView: true, children: [] },
        ],
      }],
    })
    const folded = treeEl.innerHTML
    toggleAll()
    return { folded, tree: treeEl.innerHTML, head: headEl.innerHTML }
  })()`, context)
  const tree = html.tree as string
  assert.ok(!html.folded.includes('session:work'), 'folded branches are not built')
  assert.ok(tree.includes('data-row="session:work"'))
  assert.ok(tree.includes('data-row="worker:q"'))
  assert.ok(tree.includes('data-row="session:ext"'))
  assert.ok(tree.includes('data-row="session:done"'))
  assert.ok(tree.includes('data-action="view" data-id="bot:root"'))
  assert.ok(/class="reason" title="Item #222/.test(tree) && tree.includes('<span class="status">等待中</span>'), '原因不再重复「等待中」')
  assert.ok(!tree.includes('is-wait'), 'waiting_external must not use amber is-wait row class')
  assert.ok(html.head.includes('<span class="tile-num"><i></i>1</span><span class="tile-label">等待中</span>'))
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

test('点任务整行打开，点分组整行展开；行内按钮、双击的第二下和拖选文字不触发', async () => {
  const { context, listeners, requests } = loadPanel()
  vm.runInContext(`applySnapshot({ generatedAt: 1, stats: {}, roots: [{
    id: 'bot:a', kind: 'bot', name: 'A', status: 'working', canView: true, children: [
      { id: 'session:s', kind: 'session', name: 'S', status: 'working', canView: true, children: [
        { id: 'worker:w', kind: 'worker', name: 'W', status: 'working', canView: true, children: [] },
      ] },
      { id: 'session:fixed', kind: 'session', name: 'F', status: 'working', canView: false, children: [] },
    ],
  }] })`, context)
  const collapsed = () => vm.runInContext('[...state.collapsed].join()', context)
  const opened = () => requests.filter((r) => r.name === 'board.view').splice(0).map((r) => r.input.id).join()
  const target = (row: string, button?: Record<string, string>) => ({
    dataset: button ? {} : { row },
    closest: (selector: string) => {
      if (selector === '[data-row]') return { dataset: { row } }
      return button ? { dataset: button } : null
    },
  })
  const click = (row: string, options: { detail?: number; button?: Record<string, string> } = {}) =>
    listeners.click![0]!({ detail: options.detail ?? 1, target: target(row, options.button) })
  const press = (row: string, key: string) => {
    let prevented = false
    listeners.keydown![0]!({ key, target: target(row), preventDefault: () => { prevented = true } })
    return prevented
  }

  assert.equal(collapsed(), 'bot:a,session:s')
  click('bot:a')
  click('bot:a', { detail: 2 })
  assert.equal(collapsed(), 'session:s', '习惯双击分组也只展开一次')
  assert.equal(opened(), '')

  click('session:s')
  click('session:s', { detail: 2 })
  click('session:fixed')
  assert.equal(opened(), 'session:s')
  assert.equal(collapsed(), 'session:s', '点任务不会展开它')
  click('session:s', { button: { toggle: 'session:s' } })
  assert.equal(collapsed(), '')
  click('bot:a', { button: { action: 'view', id: 'bot:a' } })
  assert.equal(opened(), 'session:s,bot:a', '点头像打开 Bot')
  assert.equal(collapsed(), '')

  context.window.getSelection = () => ({ isCollapsed: false })
  click('worker:w')
  assert.equal(opened(), 'session:s,bot:a')
  context.window.getSelection = () => ({ isCollapsed: true })

  assert.equal(press('worker:w', 'Enter'), true)
  assert.equal(opened(), 'session:s,bot:a,worker:w')
  assert.equal(press('session:s', 'ArrowRight'), false, '已展开')
  assert.equal(press('session:s', 'ArrowLeft'), true)
  assert.equal(collapsed(), 'session:s')
  assert.equal(press('session:s', 'a'), false)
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
    const leaf = (id, kind, status, extra) => ({ id, kind, name: id, status, canView: true, children: [], ...extra })
    applySnapshot({
      generatedAt: 1,
      stats: {},
      roots: [{
        id: 'bot:a', kind: 'bot', name: 'A', status: 'working', canView: true,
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
  const tiles = [...els.head.innerHTML.matchAll(/data-status="([^"]+)"/g)].map((match) => match[1])
  assert.deepEqual(tiles, ['recent', 'waiting', 'working', 'waiting_external', 'done'])
  assert.deepEqual(tiles.map(number), ['4', '2', '2', '0', '1'], '总览卡片排第 1 位，默认全部模式按会话聚合 + 等你处理子 Worker 提级计数（s:run + 提级 w:wait + s:wait + s:done）')
  assert.ok(els.head.innerHTML.includes('会话 1 · Worker 1'), 'running count must be split in the tooltip')
  assert.ok(/data-wait-since="\d+">18m</.test(els.head.innerHTML), 'longest wait must be shown')
  assert.ok(/data-status="waiting_external"[^>]* disabled>/.test(els.head.innerHTML), 'empty tiles are not clickable')

  const press = (dataset: Record<string, string>) => listeners.click[0]({ target: { closest: () => ({ dataset }) } })
  const shown = () => [...els.tree.innerHTML.matchAll(/data-row="([^"]+)"/g)].map((match) => match[1])
  const collapsed = () => vm.runInContext('[...state.collapsed].sort().join()', context)
  const before = collapsed()
  press({ stub: 'status', status: 'waiting' })
  assert.deepEqual(shown(), ['bot:a', 's:run', 'w:wait', 's:wait'])
  assert.ok(/data-status="waiting"[^>]*aria-pressed="true"/.test(els.head.innerHTML))
  assert.equal(number('working'), '2', 'tiles always count the whole board')
  assert.ok(els.tree.innerHTML.includes('运行中 2 · 等待中 0 · 等你处理 2'), '汇总不受筛选影响')
  press({ stub: 'status', status: 'done' })
  assert.deepEqual(shown(), ['done:older', 's:done'], 'finished tasks are listed by time, not as a tree')
  press({ stub: 'status', status: 'working' })
  assert.deepEqual(shown(), ['bot:a', 's:run', 'w:run'])
  press({ stub: 'status', status: 'waiting' })
  press({ stub: 'status', status: 'waiting' })
  assert.deepEqual(shown(), ['bot:a'])
  assert.equal(collapsed(), before, 'collapse state from before the first filter must come back')
})

test('筛选中的状态清零后仍可取消', () => {
  const { context, els } = loadPanel()
  vm.runInContext(`
    const snapshot = (status) => ({
      generatedAt: 1,
      stats: {},
      roots: [{ id: 's', kind: 'session', name: 'S', status, canView: true, children: [] }],
    })
    applySnapshot(snapshot('waiting'))
    toggleFilter('waiting')
    applySnapshot(snapshot('done'))
  `, context)
  assert.ok(els.tree.innerHTML.includes('没有等你处理的任务'))
  assert.ok(!/data-status="waiting"[^>]* disabled/.test(els.head.innerHTML))
  assert.equal(vm.runInContext('[30e3, 60e3, 3600e3, 3900e3, 90000e3].map(fmtWait).join()', context), '<1m,1m,1h,1h,1d')
})

test('panel bolds agent/model text, keeps other sub parts plain and colors action buttons', () => {
  const { context } = loadPanel()
  const result = vm.runInContext(`(() => {
    const session = nodeHtml({
      id: 'session:a', kind: 'session', name: '任务', status: 'working',
      agent: 'pi · easyrouter-agent/deepseek-v4.1-flash', where: 'Home Chat',
      canView: true, children: [],
    })
    const worker = nodeHtml({
      id: 'worker:a', kind: 'worker', name: '子任务', status: 'working',
      agent: 'pi · gpt-5', canView: true, children: [],
    })
    const agentOnly = nodeHtml({
      id: 'session:b', kind: 'session', name: '等待', status: 'waiting',
      agent: 'opencode', where: 'Bot 会话', waitNote: '等你处理 Item #1',
      canView: true, children: [],
    })
    const direct = nodeHtml({
      id: 'session:c', kind: 'session', name: '直接', status: 'done',
      agent: 'claude · claude-opus-5-5', where: '工作区',
      canView: true, children: [],
    })
    const escaped = nodeHtml({
      id: 'worker:x', kind: 'worker', name: 'x', status: 'working',
      agent: '<img src=x onerror=1>', canView: true, children: [],
    })
    return { session, worker, agentOnly, direct, escaped }
  })()`, context)

  assert.ok(result.session.includes('<span class="agent-model">pi · easyrouter-agent/deepseek-v4.1-flash</span>'))
  assert.ok(result.session.includes('</span> · Home Chat'), 'location must stay outside bold agent/model')
  assert.ok(result.session.includes('ico-session" title="会话"') && result.session.split('会话').length === 2, '类型由图标表示')
  assert.ok(result.worker.includes('<span class="agent-model">pi · gpt-5</span>'))
  assert.ok(result.worker.includes('ico-worker" title="Worker"'))
  assert.ok(result.agentOnly.includes('<span class="agent-model">opencode</span>'))
  assert.ok(result.agentOnly.includes('class="reason" title="Item #1"') && !result.agentOnly.includes('Bot 会话'))
  assert.ok(result.direct.includes('<span class="agent-model">claude · claude-opus-5-5</span>'))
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
      canView: true, children: [],
    }),
    plain: nodeHtml({
      id: 'session:plain', kind: 'session', name: '普通等待', status: 'waiting',
      waitNote: '等你处理 Item #300', canView: true, children: [],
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
      canView: true, children: [],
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

test('等你处理与等待中列出全部 Item 及内容，点哪一项就打开哪一项', async () => {
  const { context, els, listeners, requests } = loadPanel()
  vm.runInContext(`(() => {
    applySnapshot({
      generatedAt: 1,
      stats: { liveSessions: 2, runningWorkers: 0, queuedWorkers: 0, waiting: 1, waitingExternal: 1 },
      roots: [{ id: 'bot:b', kind: 'bot', name: '进化官', status: 'waiting', canView: true, createdAt: 0, children: [
        { id: 'session:home', kind: 'session', name: 'Home', status: 'waiting', createdAt: 1, canView: true, children: [],
          waitNote: '等你处理 Item #331 等 2 项', waitItem: { botId: 'bot:b', number: 331 },
          waitItems: [
            { botId: 'bot:b', number: 331, title: '更换 JumpServer 口令，并清理 Skill 里的明文凭据', waitText: null, status: 'needs_you' },
            { botId: 'bot:b', number: 332, title: '冲刺第 3 批：同名 Skill 处理、密码迁移合并、38 处矛盾说法核实', waitText: null, status: 'needs_you' },
          ] },
        { id: 'session:ext', kind: 'session', name: 'External', status: 'waiting_external', createdAt: 2, canView: true, children: [],
          waitNote: '等待中 Item #222 等 2 项', waitItem: { botId: 'bot:b', number: 222 },
          waitItems: [
            { botId: 'bot:b', number: 222, title: '修复登录超时界面 UI 与原版不一致', waitText: 'SIT 部署租约被占用', status: 'waiting' },
            { botId: 'bot:b', number: 223, title: '同会话第二项等待', waitText: null, status: 'in_progress' },
          ] },
      ] }],
    })
    state.filter = 'waiting'
    state.collapsed = new Set()
    renderAll()
  })()`, context)
  const waitingHtml = els.tree!.innerHTML
  assert.ok(waitingHtml.includes('Item #331') && waitingHtml.includes('更换 JumpServer 口令，并清理 Skill 里的明文凭据'))
  assert.ok(waitingHtml.includes('Item #332') && waitingHtml.includes('冲刺第 3 批'), '第二个 Item 与内容都要列出')
  assert.ok(!waitingHtml.includes('等 2 项'), '列出全部后不再只显示摘要')
  assert.ok(waitingHtml.includes('data-item-bot="bot:b" data-item-number="332"'))
  assert.ok(waitingHtml.includes('class="item-children"') && (waitingHtml.match(/class="node kind-item"/g) || []).length === 2, '每个 Item 独立一行，作为会话子层级')
  assert.ok(/class="row item-row" data-action="open-item" data-id="session:home" data-item-bot="bot:b" data-item-number="331"/.test(waitingHtml), '整行可点')
  assert.ok(!waitingHtml.includes('class="reason"'), '会话行不再重复 Item 摘要')

  const both = vm.runInContext(`(() => {
    state.collapsed = new Set()
    const html = nodeHtml({
      id: 'session:both', kind: 'session', name: 'Both', status: 'waiting', canView: true,
      waitNote: '等你处理 Item #1 等 2 项', waitItem: { botId: 'bot:b', number: 1 },
      waitItems: [{ botId: 'bot:b', number: 1, title: '待办项', status: 'needs_you' }],
      children: [{ id: 'worker:w1', kind: 'worker', name: 'Worker', status: 'working', canView: true, children: [] }],
    })
    return [html.indexOf('class="item-children"'), html.indexOf('class="children"')]
  })()`, context) as number[]
  assert.ok(both[0] > 0 && both[1] > both[0], '同时有 Item 和 Worker 时 Item 始终排在 Worker 上面')

  vm.runInContext(`state.filter = 'waiting_external'; state.collapsed = new Set(); renderAll()`, context)
  const externalHtml = els.tree!.innerHTML
  assert.ok(externalHtml.includes('Item #222') && externalHtml.includes('修复登录超时界面 UI 与原版不一致') && externalHtml.includes('SIT 部署租约被占用'))
  assert.ok(externalHtml.includes('Item #223') && externalHtml.includes('同会话第二项等待'))
  assert.ok((externalHtml.match(/class="node kind-item"/g) || []).length === 2, '等待中视图也按子层级列出全部 Item')

  const click = listeners.click?.[0]
  assert.ok(click, 'click listener missing')
  const fakeLink = { dataset: { action: 'open-item', id: 'session:home', itemBot: 'bot:b', itemNumber: '332' } }
  click({ target: { closest: (selector: string) => selector.includes('[data-action]') ? fakeLink : null } })
  await new Promise((resolve) => setTimeout(resolve, 0))
  const open = requests.find((r) => r.name === 'board.openItem')
  assert.equal(open?.input.id, 'session:home')
  assert.equal(open?.input.botId, 'bot:b')
  assert.equal(open?.input.number, 332)
})


// 完成列表的共用数据：时间均相对 at 计算。
const doneBoard = (at: string) => `
  const leaf = (id, kind, status, extra) => ({ id, kind, name: id, status, canView: true, children: [], ...extra })
  const ago = (hours) => (${at}) - hours * 3_600_000
  const board = (extra = []) => ({ generatedAt: 1, stats: {}, roots: [
    { id: 'bot:a', kind: 'bot', name: '发布助手', status: 'working', canView: true, children: [
      leaf('s:old', 'session', 'done', { finishedAt: ago(72) }),
      leaf('s:today', 'session', 'done', { finishedAt: ago(3) }),
      leaf('s:run', 'session', 'working', { children: [leaf('w:inside', 'worker', 'done', { finishedAt: ago(0.1) })] }),
      leaf('s:recent', 'session', 'done', { agent: 'Codex', finishedAt: ago(0.5), children: [
        leaf('w:1', 'worker', 'done', { children: [leaf('w:2', 'worker', 'done')] }),
      ] }),
      ...extra,
    ] },
    { id: 'pseudo:workspaces', kind: 'pseudo', name: '直接工作区（非 Bot）', status: 'done', canView: false, children: [
      { id: 'pseudo:project:p', kind: 'pseudo', name: 'demo-shop', status: 'done', canView: false, children: [
        { id: 'pseudo:workspace:x', kind: 'pseudo', name: '优化列表', status: 'done', canView: false, children: [
          leaf('s:yesterday', 'session', 'done', { finishedAt: ago(20) }),
        ] },
      ] },
      { id: 'pseudo:workspace:folder', kind: 'pseudo', name: '文件夹', status: 'done', canView: false, children: [
        leaf('w:orphan', 'worker', 'done', { finishedAt: ago(0.2) }),
      ] },
    ] },
  ] })
`

test('已完成按完成时间从新到旧分段，每个会话一条并注明来源', () => {
  const { context } = loadPanel()
  const result = JSON.parse(JSON.stringify(vm.runInContext(`(() => {
    ${doneBoard('new Date(2026, 0, 10, 12).getTime()')}
    state.snapshot = board()
    return doneSections(ago(0)).map((s) => [s.name, s.children.map((u) => u.id + '@' + u.origin)])
  })()`, context)))
  assert.deepEqual(result, [
    ['最近 1 小时', ['w:orphan@文件夹', 's:recent@发布助手']],
    ['今天', ['s:today@发布助手']],
    ['昨天', ['s:yesterday@demo-shop › 优化列表']],
    ['更早', ['s:old@发布助手']],
  ], '进行中会话里的 Worker 不单独列出')
})

test('已完成列表默认收起更早和会话内的 Worker，新完成的不会自动展开', () => {
  const { context, els, listeners } = loadPanel()
  vm.runInContext(`${doneBoard('Date.now()')}; globalThis.board = board; globalThis.leaf = leaf; applySnapshot(board())`, context)
  const press = (dataset: Record<string, string>) => listeners.click![0]!({ target: { closest: () => ({ dataset }) } })
  const shown = () => [...els.tree!.innerHTML.matchAll(/data-row="([^"]+)"/g)].map((match) => match[1])
  els.tree!.scrollTop = 400
  press({ stub: 'status', status: 'done' })
  assert.equal(els.tree!.scrollTop, 0)
  assert.ok(shown().includes('done:older') && !shown().includes('s:old'))
  assert.ok(shown().includes('s:recent') && !shown().includes('w:1'))
  assert.ok(els.tree!.innerHTML.replace(/<span class="state">.*?<\/span><\/span><\/div>/g, '|').includes('<span class="agent-model">Codex</span></span>|<div class="unit-origin" title="发布助手">发布助手</div>'))

  press({ toggle: 's:recent' })
  assert.ok(shown().includes('w:1') && shown().includes('w:2'))
  vm.runInContext(`applySnapshot(board([leaf('s:new', 'session', 'done', { finishedAt: Date.now(), children: [leaf('w:new', 'worker', 'done')] })]))`, context)
  assert.ok(shown().includes('s:new') && !shown().includes('w:new'))
  assert.ok(shown().includes('w:1'), '手动展开的保持展开')

  press({ stub: 'collapseAll' })
  assert.ok(shown().every((id) => id!.startsWith('done:')))
  press({ stub: 'collapseAll' })
  assert.ok(shown().includes('s:old') && shown().includes('w:new'))
  press({ stub: 'status', status: 'done' })
  assert.deepEqual(shown(), ['bot:a', 'pseudo:workspaces'], '恢复原来的折叠状态')
  vm.runInContext('state.collapsed = new Set(); renderAll()', context)
  assert.deepEqual(shown(), ['bot:a', 's:old', 's:today', 's:run', 'w:inside', 's:recent', 'w:1', 'w:2', 's:new', 'w:new',
    'pseudo:workspaces', 'pseudo:project:p', 'pseudo:workspace:x', 's:yesterday', 'pseudo:workspace:folder', 'w:orphan'], '其他视图仍是树')
})

test('等待中按最新等待在前分段：1天内、1–3天、3天以上，写明原因和所属 Bot，可叠加搜索', async () => {
  const { context, els, press, type, choose, shown, search } = loadSearchPanel()
  vm.runInContext(`
    const wait = (id, hours, extra) => ({ id, kind: 'session', name: id, status: 'waiting_external', canView: true, children: [],
      startedAt: Date.now() - hours * 3_600_000 - 1000, waitNote: '等待中 Item #7 · 等 <租约>', waitItem: { botId: 'b', number: 7 }, ...extra })
    const board = (extra = []) => ({ generatedAt: 1, stats: {}, roots: [
      { id: 'bot:a', kind: 'bot', name: '发布助手', status: 'working', canView: true, children: [
        wait('s:hour', 2, { agent: 'codex · gpt-6', children: [
          { id: 'w:done', kind: 'worker', name: 'w', status: 'done', canView: true, children: [] },
        ] }),
        wait('s:4d', 96), wait('s:plain', 30, { waitNote: '等待中 Item #8', waitItem: { botId: 'b', number: 8 } }), ...extra,
      ] },
      { id: 'bot:b', kind: 'bot', name: '测试助手', status: 'working', canView: true, children: [
        wait('s:9d', 216, { agent: 'pi' }), wait('s:3d', 72),
        { id: 's:run', kind: 'session', name: 'r', status: 'working', canView: true, children: [] },
      ] },
    ] })
    globalThis.wait = wait; globalThis.board = board; applySnapshot(board())
  `, context)
  const folded = shown()
  els.tree!.scrollTop = 400
  press({ stub: 'status', status: 'waiting_external' })
  assert.equal(els.tree!.scrollTop, 0)
  assert.deepEqual(shown(), ['wait:day', 's:hour', 'wait:days', 's:plain', 'wait:long', 's:3d', 's:4d', 's:9d'], '1天内在前，各段内最新的等在前，不带已完成的 Worker')
  const html = els.tree!.innerHTML
  assert.ok(/3 天以上<span class="section-count">3</.test(html))
  assert.ok(html.includes('<div class="reason" title="Item #7 · 等 &lt;租约&gt;"><button class="wait-item-link" type="button" data-action="open-item" data-id="s:9d"'))
  assert.ok(html.includes('<span class="about" title="测试助手 · pi">测试助手 · <span class="agent-model">pi</span></span>'))
  assert.ok(html.includes('>已等 9d') && !html.includes('new-dot') && !html.includes('is-wait'))

  press({ toggle: 'wait:long' })
  assert.deepEqual(shown(), ['wait:day', 's:hour', 'wait:days', 's:plain', 'wait:long'])
  vm.runInContext(`applySnapshot(board([wait('s:new', 0)]))`, context)
  assert.deepEqual(shown(), ['wait:day', 's:new', 's:hour', 'wait:days', 's:plain', 'wait:long'], '最新的等待加在 1 天内的最前，收起的保持收起')

  press({ stub: 'search' })
  await type('测试助手')
  assert.deepEqual(shown(), ['wait:long', 's:3d', 's:9d'], '搜 Bot 名只看它的')
  assert.equal(search.count.textContent, '2 条')
  await type('')
  choose('codex')
  assert.deepEqual(shown(), ['wait:day', 's:hour'])
  await type('没有这个')
  assert.ok(els.tree!.innerHTML.includes('当前只在「等待中」里找'))
  press({ stub: 'search' })
  press({ stub: 'status', status: 'waiting_external' })
  assert.deepEqual(shown(), folded, '恢复原来的树和折叠状态')
})

const pickRange = (press: (dataset: Record<string, string>) => void, range: string) => {
  press({ stub: 'range', range })
}

test('总览 Tab 展示 4 状态全局看板：默认全部（已完成超 5 条先展 5 条）、支持 24h/1h 切换、子 Worker 提级、跨 Tab 联动与搜索隐藏空分区', async () => {
  const { context, els, press, type, shown, search } = loadSearchPanel()
  vm.runInContext(`
    Date.now = () => new Date(2026, 0, 10, 12).getTime()
    const ago = (hours) => Date.now() - hours * 3_600_000
    const leaf = (id, kind, status, hours, children = [], extra) => ({ id, kind, name: id, status, canView: true, children,
      startedAt: status === 'done' ? null : ago(hours), finishedAt: status === 'done' ? ago(hours) : null, ...extra })
    const board = (extra = []) => ({ generatedAt: 1, stats: {}, roots: [
      { id: 'pseudo:workspaces', kind: 'pseudo', name: '直接工作区（非 Bot）', status: 'done', canView: false, children: [
        { id: 'p', kind: 'pseudo', name: 'demo', status: 'done', canView: false, children: [
          leaf('s:d6', 'session', 'done', 120),
          leaf('s:d5', 'session', 'done', 72),
          leaf('s:d4', 'session', 'done', 48),
          leaf('s:16h', 'session', 'done', 16),
          leaf('s:5h', 'session', 'done', 5)] },
        { id: 'p2', kind: 'pseudo', name: 'solo', status: 'working', canView: false, children: [
          leaf('w:orphan-q', 'worker', 'queued', 0.2),
        ] },
      ] },
      { id: 'bot:idle', kind: 'bot', name: '闲置', status: 'done', canView: true, children: [leaf('s:d7', 'session', 'done', 150)] },
      { id: 'bot:a', kind: 'bot', name: '发布助手', status: 'working', canView: true, children: [
        leaf('s:20m', 'session', 'done', 0.3, [leaf('w:20m', 'worker', 'done', 0.3), leaf('w:old', 'worker', 'done', 100)]),
        leaf('s:wait-2h', 'session', 'waiting', 90, [], { activityAt: ago(2) }),
        leaf('s:wait-10d', 'session', 'waiting', 240, [], { activityAt: ago(240) }),
        leaf('s:hold-30h', 'session', 'waiting_external', 90, [], { activityAt: ago(30) }),
        leaf('s:run', 'session', 'working', 30, [
          leaf('w:run', 'worker', 'working', 30),
          leaf('w:sub-wait', 'worker', 'waiting', 0.5, [], { activityAt: ago(0.5), waitNote: '等你处理 · 确认发布' }),
          leaf('w:sub-done', 'worker', 'done', 0.1),
        ]), ...extra,
      ] },
    ] })
    globalThis.leaf = leaf; globalThis.board = board; applySnapshot(board())
  `, context)
  const folded = shown()
  const tile = () => els.head!.innerHTML.match(/data-status="recent".*?<\/i>(\d+)<.*?<span class="tile-sub"[^>]*>([^<]+)</)!.slice(1).join()
  // 默认全部：waiting(w:sub-wait, s:wait-2h, s:wait-10d)=3 + working(s:run, w:orphan-q)=2 + waiting_external(s:hold-30h)=1 + done(7条)=7 => 13
  assert.equal(tile(), '13,刚刚')
  assert.ok(els.head!.innerHTML.includes('<span class="tile-label">总览</span>'))
  assert.ok(!els['list-bar']!.innerHTML.includes('p-range-tabs'))

  press({ stub: 'status', status: 'recent' })
  assert.ok(els['list-bar']!.innerHTML.includes('>全局看板<'))
  assert.deepEqual(
    [...els['list-bar']!.innerHTML.matchAll(/data-range="([^"]+)"[^>]*aria-pressed="(true|false)"/g)].map((m) => `${m[1]}:${m[2]}`),
    ['1h:false', '12h:false', '24h:false', 'all:true'],
    '展示 1h / 12h / 24h / 全部 四档切换且默认 全部',
  )
  // 全部模式下：已完成有 7 条，默认先展最新 5 条，其余 2 条收在「展开其余 2 条（共 7 条）」按钮中；无截断不显示 sec-more
  assert.deepEqual(shown(), [
    'recent:waiting', 'w:sub-wait', 's:wait-2h', 's:wait-10d',
    'recent:working', 's:run', 'w:run', 'w:sub-wait', 'w:sub-done', 'w:orphan-q',
    'recent:waiting_external', 's:hold-30h',
    'recent:done', 's:20m', 'w:20m', 'w:old', 's:5h', 's:16h', 's:d4', 's:d5',
  ], '默认全部模式且 Worker 默认展开，保留超过 7 天的等待任务，已完成先展最新 5 条')
  assert.ok(els.tree!.innerHTML.includes('展开其余 2 条（共 7 条）') && !els.tree!.innerHTML.includes('sec-more'))
  assert.ok(els.tree!.innerHTML.includes('<span class="promoted-tag">子 Worker</span>') && els.tree!.innerHTML.includes('<div class="unit-origin" title="s:run">s:run</div>'))
  assert.ok(els.tree!.innerHTML.includes('<span class="ico-pair"><button class="ico avatar owner-ico ico-btn" type="button" tabindex="-1" data-action="view" data-id="bot:a" title="打开 发布助手 的聊天" aria-label="打开 发布助手 的聊天">发</button><button class="ico ico-btn ico-session" type="button" tabindex="-1" data-action="view" data-id="s:run"'), 'Bot 头像与会话图标均独立可点击')
  assert.ok(els.tree!.innerHTML.includes('<span class="ico-pair"><button class="ico ico-pseudo owner-ico is-muted ico-btn" type="button" tabindex="-1" data-action="view" data-id="s:5h" title="打开工作区 · demo"'), '非 Bot 项目/工作区图标与会话图标均独立可点击')
  assert.ok(!els.tree!.innerHTML.includes('<div class="unit-origin" title="发布助手">'), '全局看板普通会话不再用第三行文字展示 Bot 名')
  assert.ok(!els.tree!.innerHTML.includes('<div class="unit-origin" title="demo">'), '全局看板非 Bot 会话不再用第三行文字展示项目名')
  assert.ok(els.tree!.innerHTML.includes('<span class="status">排队中</span>'))

  // 点击「展开其余 2 条」原地展开剩余已完成任务
  press({ stub: 'expandDone' })
  assert.ok(shown().includes('s:d6') && shown().includes('s:d7') && !els.tree!.innerHTML.includes('sec-show-all'))

  // 会话内的子 Worker 默认展开，折叠后可再展开
  assert.ok(shown().includes('w:run') && shown().includes('w:sub-done'))
  press({ toggle: 's:run' })
  assert.ok(!shown().includes('w:run') && !shown().includes('w:sub-done'))
  press({ toggle: 's:run' })
  assert.ok(shown().includes('w:run') && shown().includes('w:sub-done'))

  // 切到 24h：严格按 24h 截断，等待中变为空分区并显示「近 24h 无 · 查看全部 1 →」，等你处理与已完成露出「全部 N →」
  pickRange(press, '24h')
  assert.deepEqual(shown(), [
    'recent:waiting', 'w:sub-wait', 's:wait-2h',
    'recent:working', 's:run', 'w:run', 'w:sub-wait', 'w:sub-done', 'w:orphan-q',
    'recent:done', 's:20m', 'w:20m', 'w:old', 's:5h', 's:16h',
  ], '24h 截断超 24h 的等待与已完成，保持 s:run 手动展开')
  const html24h = els.tree!.innerHTML
  assert.ok(!html24h.includes('data-id="recent:waiting_external"'), '该时间范围没有任务的状态分区不显示')
  assert.ok(html24h.includes('全部 3 →') && html24h.includes('全部 7 →'))
  const workingBlock = html24h.slice(html24h.indexOf('data-id="recent:working"'), html24h.indexOf('data-id="recent:done"'))
  assert.ok(!workingBlock.includes('sec-more'), '运行中没有溢出时不显示多余链接')
  assert.equal(tile(), '7,刚刚')

  // 切到 12h
  pickRange(press, '12h')
  assert.ok(shown().includes('s:20m') && shown().includes('s:5h') && !shown().includes('s:16h') && !shown().includes('s:wait-10d'))
  // 切到 1h
  pickRange(press, '1h')
  assert.ok(!shown().includes('s:wait-2h') && !shown().includes('s:5h') && shown().includes('s:20m') && shown().includes('w:sub-wait'))
  assert.ok(!els.tree!.innerHTML.includes('近 1h 无') && !els.tree!.innerHTML.includes('data-id="recent:waiting_external"'))
  assert.equal(tile(), '4,刚刚')

  // 跨 Tab 联动跳转：点「全部 7 →」直达「已完成」全量 Tab
  press({ stub: 'jumpStatus', status: 'done' })
  assert.equal(vm.runInContext('state.filter', context), 'done')
  assert.ok(shown().includes('done:older') && shown().includes('s:16h'))
  press({ toggle: 'done:older' })
  assert.ok(shown().includes('s:d4'))

  // 切回总览 24h，验证搜索原地过滤并隐藏 0 命中空分区
  press({ stub: 'status', status: 'recent' })
  pickRange(press, '24h')
  press({ stub: 'search' })
  await type('s:16h')
  assert.deepEqual(shown(), ['recent:done', 's:16h'])
  assert.ok(!els.tree!.innerHTML.includes('data-id="recent:waiting"'), '搜索态隐藏 0 命中空分区')
  assert.equal(search.count.textContent, '1 条')
  await type('没有这个')
  assert.ok(els.tree!.innerHTML.includes('当前只在「全局看板 · 24 小时」里找'))
  await type('s:d7')
  assert.deepEqual(shown(), [])
  press({ stub: 'searchAll' })
  assert.deepEqual(shown(), ['bot:idle', 's:d7'], '保留关键词，改为在全部任务里找')
  press({ stub: 'status', status: 'recent' })
  press({ stub: 'search' })
  press({ stub: 'status', status: 'recent' })
  assert.deepEqual(shown(), folded, '退出筛选后恢复原来的完整树折叠状态')
})

test('总览看板运行中分区内：最近开始的排最前，会话随里面新开始的 Worker 一起顶上去，排队的排在运行中之后', () => {
  const { context, els } = loadPanel()
  const rows = () => [...els.tree!.innerHTML.matchAll(/data-row="([^"]+)"/g)].map((match) => match[1])
  vm.runInContext(`
    const ago = (minutes) => Date.now() - minutes * 60_000
    const leaf = (id, kind, status, minutes, children = []) => ({ id, kind, name: id, status, canView: true, children, createdAt: 1,
      startedAt: status === 'working' ? ago(minutes) : null, finishedAt: status === 'done' ? ago(minutes) : null })
    const board = (extra = []) => ({ generatedAt: 1, stats: {}, roots: [
      { id: 'bot:a', kind: 'bot', name: 'A', status: 'working', canView: true, children: [
        leaf('s:done', 'session', 'done', 1), leaf('s:90m', 'session', 'working', 90, extra), leaf('s:30m', 'session', 'working', 30),
      ] },
      { id: 'bot:b', kind: 'bot', name: 'B', status: 'working', canView: true, children: [leaf('s:5m', 'session', 'working', 5)] },
    ] })
    state.filter = 'recent'
    applySnapshot(board())
  `, context)
  assert.deepEqual(rows(), ['recent:working', 's:5m', 's:30m', 's:90m', 'recent:done', 's:done'])
  vm.runInContext("applySnapshot(board([leaf('w:new', 'worker', 'working', 2)]))", context)
  assert.deepEqual(rows(), ['recent:working', 's:90m', 'w:new', 's:5m', 's:30m', 'recent:done', 's:done'])
  vm.runInContext("applySnapshot(board([{ ...leaf('w:queued', 'worker', 'queued', 0), createdAt: ago(1) }]))", context)
  assert.deepEqual(rows(), ['recent:working', 's:90m', 'w:queued', 's:5m', 's:30m', 'recent:done', 's:done'], '排队的子 Worker 按创建时间带动所属会话顶上去')
})

test('打开面板即选中「总览」默认全部；切到 24h 后超时自动滑出变为轻量空占位并露出全部跳转；再点一次回到折叠完整树', () => {
  const { context, els, listeners } = loadPanel({ asOpened: true })
  const press = (dataset: Record<string, string>) => listeners.click![0]!({ target: { closest: () => ({ dataset }) } })
  vm.runInContext(`
    let clock = new Date(2026, 0, 10, 12, 0).getTime()
    Date.now = () => clock
    const snapshot = { generatedAt: 1, stats: {}, roots: [{ id: 'bot:a', kind: 'bot', name: 'A', status: 'done', canView: true, children: [
      { id: 's', kind: 'session', name: 'S', status: 'done', canView: true, children: [], finishedAt: clock - 23.5 * 3_600_000 },
    ] }] }
    applySnapshot(snapshot)
  `, context)
  const rows = () => [...els.tree!.innerHTML.matchAll(/data-row="([^"]+)"/g)].map((match) => match[1])
  assert.deepEqual(rows(), ['recent:done', 's'], '默认进入总览全局看板')
  assert.ok(/data-status="recent"[^>]*aria-pressed="true"/.test(els.head!.innerHTML))
  assert.ok(/data-active-at="\d+">昨天 12:30</.test(els.head!.innerHTML))
  assert.ok(els['list-bar']!.innerHTML.includes('data-range="all"'))
  assert.ok(els.tree!.innerHTML.includes('data-id="recent:done"') && !els.tree!.innerHTML.includes('data-id="recent:waiting"'), '没有任务的状态分区不显示')

  // 切到 24h 并推进 1 小时，s 超过 24 小时滚动窗口
  pickRange(press, '24h')
  vm.runInContext('clock += 3_600_000; applySnapshot(snapshot)', context)
  assert.deepEqual(rows(), [], '超过 24h 后滑出，所有分区都没有任务')
  assert.ok(els.tree!.innerHTML.includes('最近 24 小时没有活动') && els.tree!.innerHTML.includes('更长的时间范围'))
  assert.ok(!els.tree!.innerHTML.includes('data-id="recent:'))
  press({ stub: 'status', status: 'recent' })
  assert.deepEqual(rows(), ['bot:a'])
  assert.ok(!/data-status="recent"[^>]* disabled/.test(els.head!.innerHTML), '没有 24h 活动时仍可点开')
})

test('记住上次选的格子和时间范围（1h/12h/24h/all）：兼容旧存储迁移、搜索临时切换不记、无效内容用默认值', async () => {
  const board = `applySnapshot({ generatedAt: 1, stats: {}, roots: [{ id: 'bot:a', kind: 'bot', name: 'A', status: 'working', canView: true, children: [
    { id: 's:run', kind: 'session', name: 'S', status: 'working', canView: true, startedAt: Date.now(), children: [
      { id: 'w:run', kind: 'worker', name: 'W', status: 'working', canView: true, startedAt: Date.now(), children: [] }] },
  ] }] })`
  const reopen = async (view?: unknown, late = false) => {
    const panel = loadPanel({ asOpened: true })
    if (view !== undefined) panel.saved['panel.view.v1'] = view
    if (late) vm.runInContext(board, panel.context)
    await vm.runInContext('loadView()', panel.context)
    if (!late) vm.runInContext(board, panel.context)
    return {
      ...panel,
      view: () => vm.runInContext('[state.filter, state.range].join()', panel.context),
      rows: () => [...panel.els.tree!.innerHTML.matchAll(/data-row="([^"]+)"/g)].map((match) => match[1]),
      press: (dataset: Record<string, string>) => panel.listeners.click![0]!({ target: { closest: () => ({ dataset }) } }),
    }
  }
  const first = await reopen()
  assert.equal(first.view(), 'recent,all', '第一次打开默认总览 · 全部')
  pickRange(first.press, '24h')
  assert.deepEqual({ ...first.saved['panel.view.v1'] as object }, { filter: 'recent', range: '24h' })
  assert.equal((await reopen(first.saved['panel.view.v1'])).view(), 'recent,24h')

  // 兼容旧版本存储的 range 值
  assert.equal((await reopen({ filter: 'recent', range: 'hour', recentView: 'opened', recentLayout: 'tree' })).view(), 'recent,1h', '旧 hour 映射为 1h')
  assert.equal((await reopen({ filter: 'recent', range: 'today' })).view(), 'recent,all', '旧 today 回落为默认 all')
  assert.equal((await reopen({ filter: 'recent', range: '12h' })).view(), 'recent,12h', '12h 是有效时间范围')
  assert.equal((await reopen({ filter: 'recent', range: 'week' })).view(), 'recent,all', '旧 week 回落为默认 all')

  first.press({ stub: 'status', status: 'working' })
  for (const late of [false, true]) {
    const again = await reopen(first.saved['panel.view.v1'], late)
    assert.equal(again.view(), 'working,24h')
    assert.deepEqual(again.rows(), ['bot:a', 's:run', 'w:run'], '和点开这个格子时一样展开')
    again.press({ stub: 'status', status: 'working' })
    assert.deepEqual(again.rows(), ['bot:a'], '完整的树仍默认折叠')
    const tree = await reopen(again.saved['panel.view.v1'], late)
    assert.equal(tree.view(), ',24h', '停在完整的树也记住')
    assert.deepEqual(tree.rows(), ['bot:a'])
  }

  first.press({ stub: 'searchAll' })
  assert.equal((first.saved['panel.view.v1'] as any).filter, 'working', '「在全部任务里找」只是临时切换')
  for (const odd of ['x', { filter: 'queued', range: 3 }]) assert.equal((await reopen(odd)).view(), 'recent,all')

  const quick = await reopen()
  quick.saved['panel.view.v1'] = { filter: 'done', range: '1h' }
  const loading = vm.runInContext('loadView()', quick.context)
  pickRange(quick.press, '24h')
  await loading
  assert.equal(quick.view(), 'recent,24h', '读取期间的点击优先')

  const failing = loadPanel({ asOpened: true, storageFails: true })
  vm.runInContext(`${board}; chooseRange('1h')`, failing.context)
  await new Promise((resolve) => setTimeout(resolve, 0))
  assert.ok((failing.els.toast as any).textContent.includes('已切换，但没能保存'))
})

test('完成后没看过的会话有标记，查看或全部标为已读后消失，再跑一轮会重新标记', async () => {
  const { context, els, listeners, saved } = loadPanel()
  const settle = () => new Promise((resolve) => setTimeout(resolve, 0))
  const fresh = () => vm.runInContext('doneUnits().filter(isNew).map((unit) => unit.id).join()', context)
  const press = (dataset: Record<string, string>) => listeners.click![0]!({ target: { closest: () => ({ dataset }) } })
  vm.runInContext(`${doneBoard('Date.now()')}; globalThis.board = board; globalThis.leaf = leaf; applySnapshot(board())`, context)
  assert.equal(fresh(), '', '读到记录前不标记')
  await vm.runInContext('loadReview()', context)
  assert.equal(fresh(), '', '首次使用时，已有的完成任务都算看过')

  saved['panel.reviewed.v1'] = { since: Date.now() - 4 * 3_600_000, seen: {} }
  vm.runInContext('state.review = null', context)
  await vm.runInContext('loadReview()', context)
  assert.equal(fresh(), 'w:orphan,s:recent,s:today')
  assert.ok(els.head!.innerHTML.includes('<span class="tile-sub">未读 3</span>'))
  press({ stub: 'status', status: 'done' })
  assert.equal(els.tree!.innerHTML.match(/class="new-dot"/g)?.length, 3)

  press({ action: 'view', id: 's:recent' })
  await settle()
  assert.equal(fresh(), 'w:orphan,s:today')
  assert.ok((saved['panel.reviewed.v1'] as any).seen['s:recent'] > 0)

  // 看过之后又跑了一轮。
  vm.runInContext(`applySnapshot(board([leaf('s:again', 'session', 'done', { finishedAt: Date.now() })]))
    state.review.seen['s:again'] = Date.now() - 60_000`, context)
  assert.equal(fresh(), 's:again,w:orphan,s:today')

  press({ stub: 'seenAll' })
  await settle()
  assert.equal(fresh(), '')
  assert.ok(!els.tree!.innerHTML.includes('new-dot') && !els['list-bar']!.innerHTML.includes('全部标为已读'))
  vm.runInContext(`applySnapshot(board([leaf('s:later', 'session', 'done', { finishedAt: Date.now() + 5 })]))`, context)
  assert.equal(fresh(), 's:later', '之后完成的仍会标记')
})

test('只看未读只列出没看过的，看过一条少一条，看完可关闭，离开已完成后自动关闭', async () => {
  const { context, els, listeners, saved } = loadPanel()
  const settle = () => new Promise((resolve) => setTimeout(resolve, 0))
  const press = (dataset: Record<string, string>) => listeners.click![0]!({ target: { closest: () => ({ dataset }) } })
  const shown = () => [...els.tree!.innerHTML.matchAll(/data-row="([^"]+)"/g)].map((match) => match[1])
  saved['panel.reviewed.v1'] = { since: Date.now() - 100 * 3_600_000, seen: { 's:today': Date.now(), 's:yesterday': Date.now() } }
  vm.runInContext(`${doneBoard('Date.now()')}; globalThis.board = board; globalThis.leaf = leaf; applySnapshot(board())`, context)
  await vm.runInContext('loadReview()', context)
  press({ stub: 'status', status: 'done' })
  assert.ok(els['list-bar']!.innerHTML.includes('aria-pressed="false"><i></i>只看未读<b>3</b>'))
  assert.ok(els['list-bar']!.innerHTML.includes('共 5 条'))

  els.tree!.scrollTop = 400
  press({ stub: 'unreadOnly' })
  assert.equal(els.tree!.scrollTop, 0)
  assert.deepEqual(shown(), ['done:hour', 'w:orphan', 's:recent', 'done:older', 's:old'], '更早的未读也直接展开')
  assert.ok(els['list-bar']!.innerHTML.includes('aria-pressed="true"><i></i>只看未读<b>3</b>'))
  assert.ok(els['list-bar']!.innerHTML.includes('共 5 条'), '总数不随过滤变化')

  press({ action: 'view', id: 's:recent' })
  await settle()
  assert.deepEqual(shown(), ['done:hour', 'w:orphan', 'done:older', 's:old'])
  vm.runInContext(`applySnapshot(board([leaf('s:new', 'session', 'done', { finishedAt: Date.now() })]))`, context)
  assert.ok(shown().includes('s:new'), '新完成的会出现')

  press({ stub: 'seenAll' })
  await settle()
  assert.deepEqual(shown(), [])
  assert.ok(els.tree!.innerHTML.includes('已完成的都看过了'))
  assert.ok(els['list-bar']!.innerHTML.includes('data-stub="unreadOnly"') && !els['list-bar']!.innerHTML.includes('data-stub="seenAll"'))
  press({ stub: 'unreadOnly' })
  assert.ok(shown().includes('s:recent') && !els['list-bar']!.innerHTML.includes('data-stub="unreadOnly"'))

  press({ stub: 'unreadOnly' })
  press({ stub: 'status', status: 'done' })
  press({ stub: 'status', status: 'done' })
  assert.ok(shown().includes('s:recent'), '重新进入时显示全部')
})

// 搜索区是页面里的固定元素；在公用的 mock 之外补上。
function loadSearchPanel() {
  const panel = loadPanel()
  const field = (id: string) => {
    const classes = new Set<string>()
    return { id, value: '', innerHTML: '', textContent: '', hidden: true, focus() {}, classes,
      classList: { toggle: (name: string, on: boolean) => { on ? classes.add(name) : classes.delete(name) } } }
  }
  const search = { box: field('search'), query: field('search-query'), count: field('search-count'), clear: field('search-clear'), agent: field('search-agent'), pause: field('search-toggle') }
  for (const el of Object.values(search)) (panel.els as any)[el.id] = el
  // 元素在脚本加载时取一次，所以换上新元素后重新执行。
  for (const name of Object.keys(panel.listeners)) delete panel.listeners[name]
  const context: any = vm.createContext({ ...panel.context })
  vm.runInContext(readFileSync(fileURLToPath(new URL('../panel/app.js', import.meta.url)), 'utf8'), context)
  vm.runInContext('state.filter = null', context)
  const fire = (type: string, event: any) => { for (const fn of panel.listeners[type] ?? []) fn(event) }
  return {
    ...panel, context, search, fire,
    press: (dataset: Record<string, string>) => fire('click', { target: { closest: () => ({ dataset }) } }),
    type: async (text: string) => {
      search.query.value = text
      fire('input', { target: search.query })
      await new Promise((resolve) => setTimeout(resolve, 170))
    },
    choose: (agent: string) => { search.agent.value = agent; fire('change', { target: search.agent }) },
    shown: () => [...panel.els.tree!.innerHTML.matchAll(/data-row="([^"]+)"/g)].map((match) => match[1]),
  }
}

const searchBoard = `
  const leaf = (id, kind, name, agent, status, children = []) => ({ id, kind, name, agent, status, canView: true, children, startedAt: 1,
    finishedAt: status === 'done' ? Date.now() - 60_000 * Number(id.replace(/\\D/g, '')) : null })
  const board = { generatedAt: 1, stats: {}, roots: [
    { id: 'bot:a', kind: 'bot', name: '发布助手', status: 'working', canView: true, children: [
      leaf('s1', 'session', '接入登录', 'claude · claude-opus-5-6', 'working', [
        leaf('w2', 'worker', '写回调', 'codex · gpt-6', 'working'),
        leaf('w3', 'worker', '补测试', 'pi', 'done'),
      ]),
      leaf('s4', 'session', '发布 2.4', 'opencode · opencode-go/claude-haiku-5-5', 'done', [leaf('w5', 'worker', '打包', 'codex · gpt-6', 'done'), leaf('w6', 'worker', '公告', 'pi', 'done')]),
    ] },
    { id: 'pseudo:workspaces', kind: 'pseudo', name: '直接工作区（非 Bot）', status: 'done', canView: false, children: [
      { id: 'p', kind: 'pseudo', name: 'Demo-Shop', status: 'done', canView: false, children: [
        leaf('s7', 'session', '优化列表', 'codex · gpt-6', 'done'),
        leaf('w8', 'worker', '孤立任务', null, 'done'),
      ] },
    ] },
  ] }
  applySnapshot(board)
`

test('搜索匹配名称、上级、agent 与模型，多个词都要满足，结果展开且保留上级，清空后恢复折叠', async () => {
  const { context, els, search, press, type, shown } = loadSearchPanel()
  vm.runInContext(searchBoard, context)
  const folded = shown()
  assert.equal(search.box.hidden, true)
  press({ stub: 'search' })
  assert.equal(search.box.hidden, false)
  assert.deepEqual(shown(), folded, '只打开搜索框不改变列表')
  assert.equal(search.count.textContent, '')

  await type('登录')
  assert.deepEqual(shown(), ['bot:a', 's1', 'w2', 'w3'], '会话匹配时带出它的 Worker')
  assert.equal(search.count.textContent, '3 条')
  await type('回调')
  assert.deepEqual(shown(), ['bot:a', 's1', 'w2'])
  assert.equal(search.count.textContent, '1 条', '只为保留层级而显示的上级不计数')
  await type('ｄｅｍｏ  GPT')
  assert.deepEqual(shown(), ['pseudo:workspaces', 'p', 's7'], '不分大小写和全角半角')
  await type('bot')
  assert.deepEqual(shown(), [], '不匹配「直接工作区（非 Bot）」这个固定标题')
  assert.ok(els.tree!.innerHTML.includes('没有匹配的任务'))
  assert.ok(els.head!.innerHTML.includes('</i>2</span><span class="tile-label">运行中'), '统计始终是总数')

  press({ stub: 'clearSearch' })
  assert.equal(search.query.value, '')
  assert.deepEqual(shown(), folded)
})

test('按 agent 筛选只看 agent 本身，数量随其他条件变化，可与状态叠加；关闭搜索清空条件', async () => {
  const { context, search, press, type, choose, shown } = loadSearchPanel()
  vm.runInContext(searchBoard, context)
  const folded = shown()
  press({ stub: 'search' })
  const options = () => [...search.agent.innerHTML.matchAll(/>([^<]+)<\/option>/g)].map((match) => match[1])
  assert.deepEqual(options(), ['全部 Agent', 'codex (3)', 'pi (2)', 'claude (1)', 'opencode (1)', '未识别 (1)'])

  choose('claude')
  assert.deepEqual(shown(), ['bot:a', 's1'], '用 Claude 模型的 opencode 会话不算')
  assert.ok(search.agent.classes.has('is-active'))
  choose('codex')
  assert.deepEqual(shown(), ['bot:a', 's1', 'w2', 's4', 'w5', 'pseudo:workspaces', 'p', 's7'])
  press({ stub: 'status', status: 'working' })
  assert.deepEqual(shown(), ['bot:a', 's1', 'w2'])
  assert.deepEqual(options(), ['全部 Agent', 'claude (1)', 'codex (1)'])
  press({ stub: 'status', status: 'working' })
  assert.deepEqual(shown(), ['bot:a', 's1', 'w2', 's4', 'w5', 'pseudo:workspaces', 'p', 's7'], '取消状态筛选后搜索条件仍在')

  await type('没有这个')
  assert.ok(options().includes('codex (0)'), '选中的 agent 没有结果时仍留在菜单里')
  press({ stub: 'search' })
  assert.equal(search.box.hidden, true)
  assert.equal(vm.runInContext('isFiltered()', context), false)
  assert.deepEqual(shown(), folded)
})

test('已完成列表里可叠加搜索，只因 Worker 匹配的会话直接展开；全部标为已读只标列出的', async () => {
  const { context, els, saved, press, type, choose, shown, search } = loadSearchPanel()
  vm.runInContext(searchBoard, context)
  saved['panel.reviewed.v1'] = { since: Date.now() - 3_600_000, seen: {} }
  await vm.runInContext('loadReview()', context)
  const fresh = () => vm.runInContext('doneUnits().filter(isNew).map((unit) => unit.id).join()', context)
  assert.equal(fresh(), 's4,s7,w8')
  press({ stub: 'status', status: 'done' })
  press({ stub: 'search' })
  assert.ok(search.agent.innerHTML.includes('codex (2)'), '已完成列表按条计数')

  choose('codex')
  assert.deepEqual(shown(), ['done:hour', 's4', 'w5', 's7'])
  assert.ok(els.tree!.innerHTML.includes('折叠 · 1 个 Worker'))
  assert.equal(search.count.textContent, '2 条')
  assert.ok(els['list-bar']!.innerHTML.includes('共 3 条') && els['list-bar']!.innerHTML.includes('只看未读<b>2</b>'))

  await type('demo')
  assert.deepEqual(shown(), ['done:hour', 's7'])
  press({ stub: 'unreadOnly' })
  press({ stub: 'seenAll' })
  await new Promise((resolve) => setTimeout(resolve, 0))
  assert.equal(fresh(), 's4,w8', '没列出来的仍是未读')
  assert.ok(els.tree!.innerHTML.includes('当前只在「已完成 · 未读」里找'))
})

test('暂停搜索条件：列表恢复全部但内容保留，再点恢复；改条件自动生效，关闭搜索一并清空', async () => {
  const { context, press, type, choose, shown, search } = loadSearchPanel()
  vm.runInContext(`
    const leaf = (id, agent) => ({ id, kind: 'session', name: id, status: 'working', agent, canView: true, children: [] })
    applySnapshot({ generatedAt: 1, stats: {}, roots: [{ id: 'bot:a', kind: 'bot', name: 'A', status: 'working', canView: true, children: [
      leaf('登录 1', 'codex'), leaf('登录 2', 'claude'), leaf('支付', 'codex')] }] })
  `, context)
  press({ stub: 'search' })
  assert.equal((search.pause as any).disabled, true, '没有条件时不可点')
  press({ stub: 'searchToggle' })
  await type('登录')
  choose('codex')
  assert.deepEqual(shown(), ['bot:a', '登录 1'])
  assert.ok(search.pause.classes.has('is-active') && (search.pause as any).title.includes('暂停'))

  press({ stub: 'searchToggle' })
  assert.deepEqual(shown(), ['bot:a'], '回到搜索前的折叠状态')
  press({ stub: 'status', status: 'working' })
  assert.deepEqual(shown(), ['bot:a', '登录 1', '登录 2', '支付'])
  assert.deepEqual([search.query.value, search.agent.value, search.count.textContent], ['登录', 'codex', ''])
  assert.ok(search.box.classes.has('is-paused') && (search.pause as any).title.includes('恢复'))
  assert.ok(search.agent.innerHTML.includes('codex (1)') && search.agent.innerHTML.includes('claude (1)'), '数量按关键词生效后算')

  press({ stub: 'searchToggle' })
  assert.deepEqual(shown(), ['bot:a', '登录 1'])
  press({ stub: 'searchToggle' })
  choose('claude')
  assert.deepEqual(shown(), ['bot:a', '登录 2'], '改条件就重新生效')
  press({ stub: 'searchToggle' })
  await type('支付')
  assert.deepEqual(shown(), [])
  press({ stub: 'searchToggle' })
  press({ stub: 'search' })
  assert.equal(vm.runInContext('[state.query, state.agent, state.searchPaused].join()', context), ',,false')
})

test('输入法组字时不搜索，Esc 先清空再关闭；菜单打开时不重建选项', async () => {
  const { context, fire, search, press, type, shown } = loadSearchPanel()
  vm.runInContext(searchBoard, context)
  press({ stub: 'search' })
  const pause = () => new Promise((resolve) => setTimeout(resolve, 170))
  const before = shown()
  search.query.value = 'denglu'
  fire('input', { target: search.query, isComposing: true })
  await pause()
  assert.deepEqual(shown(), before)
  search.query.value = '登录'
  fire('compositionend', { target: search.query })
  await pause()
  assert.equal(search.count.textContent, '3 条')

  const key = (extra = {}) => fire('keydown', { target: search.query, key: 'Escape', preventDefault() {}, ...extra })
  key({ isComposing: true })
  assert.equal(search.query.value, '登录')
  key()
  assert.equal(search.query.value, '')
  assert.equal(search.box.hidden, false)
  key()
  assert.equal(search.box.hidden, true)

  press({ stub: 'search' })
  context.document.activeElement = search.agent
  search.agent.innerHTML = '正在选'
  await type('登录')
  assert.equal(search.agent.innerHTML, '正在选')
})

test('最近看板折叠交互、未读自动标已读与 7 天溢出判定不因折叠子 Worker 误报', async () => {
  const { context, els, saved, press, shown } = loadSearchPanel()
  vm.runInContext(`
    const ago = (hours) => Date.now() - hours * 3_600_000
    const leaf = (id, kind, status, extra) => ({ id, kind, name: id, status, canView: true, children: [], ...extra })
    const board = { generatedAt: 1, stats: {}, roots: [
      { id: 'bot:a', kind: 'bot', name: '发布助手', status: 'working', canView: true, children: [
        leaf('s:run', 'session', 'working', { startedAt: ago(1), children: [
          leaf('w:1', 'worker', 'done', { finishedAt: ago(0.5) }),
          leaf('w:2', 'worker', 'done', { finishedAt: ago(0.4) }),
        ] }),
        leaf('s:done-new', 'session', 'done', { finishedAt: ago(0.2), children: [
          leaf('w:child-done', 'worker', 'done', { finishedAt: ago(0.2) }),
        ] }),
      ] },
    ] }
    globalThis.board = board
    applySnapshot(board)
  `, context)
  saved['panel.reviewed.v1'] = { since: Date.now() - 3_600_000, seen: {} }
  await vm.runInContext('loadReview()', context)
  press({ stub: 'status', status: 'recent' })

  // s:done-new 虽然包含子 Worker，且 s:run 内有 2 个 done Worker，但 7 天内已完成的顶层会话只有 s:done-new 1 条，绝不误报 7 天溢出
  assert.ok(!els.tree!.innerHTML.includes('sec-more'), '所有顶层会话都在 24h 内，不误报 7 天溢出')
  assert.ok(els.tree!.innerHTML.includes('class="new-dot"'), '24h 已完成分区保留未读蓝点')
  assert.ok(els.head!.innerHTML.includes('未读 1'))

  // 点击未读项打开后自动标已读
  press({ action: 'view', id: 's:done-new' })
  await settle()
  assert.ok(!els.tree!.innerHTML.includes('class="new-dot"'), '打开后未读蓝点消除')
  assert.ok(!els.head!.innerHTML.includes('未读 1'))

  // 折叠某个状态分区后刷新快照，保持折叠；点全部折叠/全部展开正常工作
  press({ toggle: 'recent:done' })
  assert.ok(!shown().includes('s:done-new') && shown().includes('s:run'))
  vm.runInContext('applySnapshot(board)', context)
  assert.ok(!shown().includes('s:done-new'), '刷新快照不重置手动折叠的分区')

  press({ stub: 'collapseAll' })
  assert.deepEqual(shown(), ['recent:working', 'recent:done'], '全部折叠仅保留非空分区头')
  press({ stub: 'collapseAll' })
  assert.ok(shown().includes('s:run') && shown().includes('s:done-new'), '再次点击全部展开')
})

const pinsBoard = `
  const ago = (hours) => Date.now() - hours * 3_600_000
  const leaf = (id, kind, status, extra) => ({ id, kind, name: id, status, canView: true, children: [], ...extra })
  const snapshot = (extra) => ({ generatedAt: 1, stats: {}, roots: [
    { id: 'bot:a', kind: 'bot', name: '发布助手', status: 'working', canView: true, children: [
      leaf('session:run', 'session', 'working', { startedAt: ago(1), children: [leaf('worker:1', 'worker', 'working', { startedAt: ago(1) })] }),
      leaf('session:wait', 'session', 'waiting', { startedAt: ago(2), waitNote: '等你批准 <上线>' }),
      ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => leaf('session:' + n, 'session', 'done', { finishedAt: ago(n) })),
    ] },
  ], ...extra })
  globalThis.leaf = leaf; globalThis.snapshot = snapshot; globalThis.ago = ago
  applySnapshot(snapshot())
`
const settlePins = async () => { for (let i = 0; i < 6; i += 1) await settle() }

test('固定会话：在上方单独显示，切换格子和搜索都在，最近固定的在前，最多 10 个，取消后消失', async () => {
  const { context, els, saved, press, type, shown } = loadSearchPanel()
  vm.runInContext(pinsBoard, context)
  const pinned = () => [...els.head!.innerHTML.matchAll(/class="pin-open"[^>]*data-id="([^"]+)"/g)].map((match) => match[1])
  assert.ok(!els.head!.innerHTML.includes('p-pins'), '没有固定时不占地方')
  press({ stub: 'collapseAll' })
  const tiles = () => [...els.head!.innerHTML.matchAll(/<\/i>(\d+)</g)].map((match) => match[1]).join()
  const before = [shown(), tiles()]
  press({ action: 'pin', id: 'session:wait' })
  press({ action: 'pin', id: 'session:run' })
  assert.deepEqual(pinned(), ['session:run', 'session:wait'], '最近固定的在最上面')
  await settlePins()
  assert.deepEqual(JSON.parse(JSON.stringify(saved['panel.pins.v1'])), [{ id: 'session:wait', name: 'session:wait' }, { id: 'session:run', name: 'session:run' }], '连续点击都保存下来')
  assert.deepEqual([shown(), tiles()], before, '列表和数字不变')
  const head = els.head!.innerHTML
  assert.ok(!head.includes('p-pin is-wait') && head.includes('title="发布助手 › session:wait\n等你批准 &lt;上线&gt;"') && />等你处理<\/span>.*<span class="time t-waited"[^>]*>2h 0m</.test(head))
  assert.ok(head.includes('class="pin-state ') && head.includes('<span class="pin-time">'), '状态与时间各自成列对齐')
  assert.ok(head.includes('<span class="pin-state wait"><i class="pin-dot wait"></i><span class="pin-status">等你处理</span>'), '状态圆点与文字在一起并按状态着色')
  assert.ok(head.includes('<span class="pin-state run"><i class="pin-dot run"></i><span class="pin-status">运行中</span>'), '运行中使用蓝色状态')
  assert.ok(head.includes('<i class="pin-dot wait"></i>') && head.includes('<i class="pin-dot run"></i>') && head.includes('<span class="pin-from">发布助手</span>'))
  assert.equal(els.tree!.innerHTML.split('pin-btn is-on').length - 1, 2, '列表里也有标记')

  press({ stub: 'status', status: 'done' })
  press({ stub: 'search' })
  await type('没有这个')
  assert.deepEqual([shown(), pinned()], [[], ['session:run', 'session:wait']])
  press({ stub: 'search' })

  for (const n of [1, 2, 3, 4, 5, 6, 7, 8]) press({ action: 'pin', id: `session:${n}` })
  press({ action: 'pin', id: 'session:9' })
  assert.equal(pinned().length, 10)
  assert.ok((els.toast as any).textContent.includes('最多固定 10 个'))
  press({ action: 'pin', id: 'session:wait' })
  assert.deepEqual(pinned(), [...[8, 7, 6, 5, 4, 3, 2, 1].map((n) => `session:${n}`), 'session:run'])
  await settlePins()
  assert.equal((saved['panel.pins.v1'] as unknown[]).length, 9)
  assert.ok(els['list-bar']!.innerHTML.includes('>任务列表<'))
})

test('固定区域显示 Bot 头像和项目图标，取消固定按钮在最右边', async () => {
  const { context, els, requests } = loadPanel()
  context.window.orca.plugin.request = async (name: string, input: any) => {
    requests.push({ name, input })
    if (name === 'board.botAvatar' && input.id === 'bot:a') {
      return { ok: true, kind: 'image', dataUrl: 'data:image/svg+xml;base64,PHN2Zy8+' }
    }
    return { ok: true }
  }
  vm.runInContext(`
    state.pins = [{ id: 'session:b', name: 'b' }, { id: 'session:p', name: 'p' }]
    applySnapshot({ generatedAt: 1, stats: {}, roots: [
      { id: 'bot:a', kind: 'bot', name: '交付', avatar: 'mascot:J1', status: 'working', canView: true, children: [
        { id: 'session:b', kind: 'session', name: 'Bot 会话', status: 'working', canView: true, children: [] },
      ] },
      { id: 'pseudo:workspaces', kind: 'pseudo', name: '直接工作区（非 Bot）', status: 'working', canView: false, children: [
        { id: 'pseudo:project:p1', kind: 'pseudo', name: '项目一', projectIcon: { kind: 'emoji', emoji: '😁' }, status: 'working', canView: false, children: [
          { id: 'pseudo:workspace:w1', kind: 'pseudo', name: 'ws', status: 'working', canView: false, children: [
            { id: 'session:p', kind: 'session', name: '项目会话', status: 'done', finishedAt: Date.now(), canView: true, children: [] },
          ] },
        ] },
      ] },
    ] })
  `, context)
  await new Promise((resolve) => setTimeout(resolve, 0))
  const head = els.head!.innerHTML
  assert.ok(head.includes('<img class="avatar-img" src="data:image/svg+xml;base64,PHN2Zy8+"'), '固定区显示 Bot 头像')
  assert.ok(head.includes('class="project-emoji"') && head.includes('😁'), '固定区显示项目图标')
  const blocks = [...head.matchAll(/<div class="p-pin[" ][^>]*>([\s\S]*?)<\/div>/g)].map((match) => match[1])
  assert.equal(blocks.length, 2)
  for (const block of blocks) {
    assert.ok(block.lastIndexOf('pin-open') >= 0 && block.lastIndexOf('pin-btn') > block.lastIndexOf('pin-open'), '取消固定按钮放在最右边')
  }
})

test('固定的会话超过 7 天仍显示并能打开，Orca 里没有了会说明；其他窗口的固定不会被覆盖，保存失败会说明', async () => {
  const { context, els, saved, requests } = loadPanel()
  const head = () => els.head!.innerHTML
  saved['panel.pins.v1'] = [{ id: 'session:old', name: '旧名称' }, { id: 'session:gone', name: '删掉的' }, { id: 'bot:a', name: 'x' }, null]
  vm.runInContext(pinsBoard, context)
  await vm.runInContext('syncPins()', context)
  assert.ok(head().includes('旧名称') && !head().includes('已不在 Orca 中'), '后台还没找过时不下结论')
  await vm.runInContext('refreshBoard()', context)
  assert.deepEqual({ ...requests.at(-1)!.input, pinned: [...requests.at(-1)!.input.pinned] }, { pinned: ['session:old', 'session:gone'] })
  vm.runInContext(`state.review = { since: ago(500), seen: {} }
    applySnapshot(snapshot({ pinned: [leaf('session:old', 'session', 'done', { name: '新名称', from: '老项目', finishedAt: ago(180) })], missing: ['session:gone'] }))`, context)
  assert.ok(head().includes('新名称') && !head().includes('旧名称'))
  assert.ok(/p-pin is-gone.*data-id="session:gone"[^>]* disabled.*删掉的.*已不在 Orca 中/.test(head()))
  assert.ok(!els.tree!.innerHTML.includes('session:old'), '不混进列表')
  assert.ok(head().includes('pin-dot new') && head().includes('>未读<') && head().includes('<span class="pin-from">老项目</span>'))
  await vm.runInContext("handleView('session:old')", context)
  assert.deepEqual({ ...requests.filter((request) => request.name === 'board.view').at(-1)!.input }, { id: 'session:old' })
  assert.ok(!head().includes('pin-dot new') && head().includes('>已完成<'), '打开后算看过')

  saved['panel.pins.v1'] = [{ id: 'session:1', name: '另一个窗口固定的' }]
  await vm.runInContext("togglePin('session:run'), pinsTask", context)
  assert.equal((saved['panel.pins.v1'] as Array<{ id: string }>).map((pin) => pin.id).join(), 'session:1,session:run')
  assert.ok(head().includes('data-id="session:1"'))

  const failing = loadPanel({ storageFails: true })
  vm.runInContext(pinsBoard, failing.context)
  await vm.runInContext("togglePin('session:run'), pinsTask", failing.context)
  assert.ok(failing.els.head!.innerHTML.includes('p-pins') && (failing.els.toast as any).textContent.includes('没能保存'))
})

test('会话因较新的 Worker 仍留在看板上时，过期的已读记录清掉后不会重新标记', () => {
  const { context } = loadPanel()
  const fresh = vm.runInContext(`(() => {
    const now = Date.now()
    const day = 86_400_000
    state.review = { since: now - 20 * day, seen: {} }
    return [9, 6].map((days) => isNew({ id: 's', kind: 'session', status: 'done', finishedAt: now - days * day })).join()
  })()`, context)
  assert.equal(fresh, 'false,true')
})

test('已读记录合并时只增不减，并清掉用不到的旧记录；保存失败会说明', async () => {
  const { context } = loadPanel()
  const merged = JSON.parse(JSON.stringify(vm.runInContext(`(() => {
    const now = Date.now()
    const merged = mergeReview(
      { since: now - 5000, seen: { a: now - 100, covered: now - 6000 } },
      { since: now - 9000, seen: { a: now - 300, b: now - 200 } },
    )
    return { since: now - merged.since, a: now - merged.seen.a, ids: Object.keys(merged.seen).sort(), odd: [parseReview('light'), parseReview({ seen: {} })] }
  })()`, context)))
  assert.deepEqual(merged, { since: 5000, a: 100, ids: ['a', 'b'], odd: [null, null] })

  const failing = loadPanel({ storageFails: true })
  vm.runInContext('markSeen({ since: 1, seen: {} })', failing.context)
  await new Promise((resolve) => setTimeout(resolve, 0))
  assert.ok((failing.els.toast as any).textContent.includes('没能保存'))
})

const CHINESE = /[\u4e00-\u9fff「」（），：；。]/
const clickLang = (panel: ReturnType<typeof loadPanel>) =>
  panel.listeners.click![0]!({ target: { closest: () => ({ dataset: { stub: 'lang' } }) } })

test('语言：点按钮切换并保存，下次打开沿用；存储值无效时按系统语言', async () => {
  const panel = loadPanel()
  await settle()
  const head = () => panel.els.head!.innerHTML
  vm.runInContext('applySnapshot({ generatedAt: 1, stats: {}, roots: [] })', panel.context)
  assert.ok(head().includes('title="切换到英文"') && head().includes('>EN</button>'))
  assert.ok(head().indexOf('data-stub="lang"') < head().indexOf('data-stub="theme"'))
  clickLang(panel)
  await settle()
  assert.ok(head().includes('>Threads</span>') && head().includes('title="Switch to Chinese"'))
  assert.ok(panel.els.foot!.innerHTML.includes('Read-only'))
  assert.equal(panel.saved['panel.lang.v1'], 'en')
  clickLang(panel)
  await settle()
  assert.ok(head().includes('运行线程'))
  assert.equal(panel.saved['panel.lang.v1'], 'zh')

  const reopened = loadPanel({ storedLang: 'en' })
  await settle()
  assert.ok(reopened.els.head!.innerHTML.includes('>Threads</span>'))
  const invalid = loadPanel({ storedLang: 'fr' })
  await settle()
  assert.ok(invalid.els.head!.innerHTML.includes('运行线程'))

  const early = loadPanel({ storedLang: 'zh' })
  clickLang(early)
  await settle()
  assert.ok(early.els.head!.innerHTML.includes('>Threads</span>'), '读取完成前的点击优先')

  const failing = loadPanel({ storageFails: true })
  await settle()
  clickLang(failing)
  await settle()
  assert.ok(failing.els.head!.innerHTML.includes('>Threads</span>'))
  assert.equal((failing.els.toast as any).textContent, 'Language switched, but not saved: 磁盘已满')
})

test('没选过语言时跟随系统首选语言，选过的始终优先', async () => {
  const open = async (options: Parameters<typeof loadPanel>[0]) => {
    const { context, els } = loadPanel(options)
    await settle()
    return [vm.runInContext('i18n.lang', context), els.foot!.innerHTML.includes('Read-only')]
  }
  for (const language of ['zh-CN', 'zh-TW', 'zh-Hans-CN', 'zh', 'ZH-cn']) assert.deepEqual(await open({ language }), ['zh', false], language)
  for (const language of ['en-US', 'en-CN', 'ja-JP', 'de', 'zha', '']) assert.deepEqual(await open({ language }), ['en', true], language)
  assert.deepEqual(await open({ language: 'en-US', storedLang: 'zh' }), ['zh', false])
  assert.deepEqual(await open({ language: 'zh-CN', storedLang: 'en' }), ['en', true])
  assert.deepEqual(await open({ language: 'en-US', storedLang: 'fr' }), ['en', true])
})

test('子智能体与后台命令显示为会话下的子行并标明类型', () => {
  const { context } = loadPanel()
  const result = vm.runInContext(`(() => ({
    subagent: nodeHtml({
      id: 'worker:subagent:s1:sub', kind: 'worker', name: 'Data Sync Auditor', status: 'working',
      agent: 'antigravity · gemini-4-neon · high', variant: 'subagent', canView: true, children: [],
    }),
    command: nodeHtml({
      id: 'worker:command:s1:t1', kind: 'worker', name: 'sleep 10', status: 'working',
      agent: 'antigravity · gemini-4-neon · high', variant: 'command', canView: true, children: [],
    }),
  }))()`, context) as Record<string, string>
  assert.ok(result.subagent.includes('<span class="promoted-tag variant-subagent">子智能体</span>'))
  assert.ok(result.subagent.includes('antigravity · gemini-4-neon · high'))
  assert.ok(result.subagent.includes('class="agent-icon-img"'), '子智能体使用 provider 图标')
  assert.ok(result.command.includes('<span class="promoted-tag variant-command">后台命令</span>'))
  assert.ok(result.command.includes('<rect x="2" y="3" width="12" height="10"'), '后台命令使用终端图标')
  assert.ok(!result.command.includes('class="agent-icon"'))
})

test('会话、Worker 显示对应 agent/provider 图标，项目分组显示 Orca 项目图标', () => {
  const { context } = loadPanel()
  const result = vm.runInContext(`(() => {
    const leaf = (id, kind, extra) => ({ id, kind, name: id, status: 'working', children: [], canView: true, ...extra })
    return {
      pi: nodeHtml(leaf('session:a', 'session', { agent: 'pi · easyrouter-agent/deepseek-v4.1-flash · high' })),
      claude: nodeHtml(leaf('session:b', 'session', { agent: 'claude · claude-opus-5-5' })),
      codex: nodeHtml(leaf('worker:c', 'worker', { agent: 'codex · gpt-6' })),
      opencode: nodeHtml(leaf('session:d', 'session', { agent: 'opencode2' })),
      antigravity: nodeHtml(leaf('session:e', 'session', { agent: 'antigravity' })),
      unknown: nodeHtml(leaf('worker:f', 'worker', { agent: 'custom-agent' })),
      projectEmoji: nodeHtml({ id: 'pseudo:project:x', kind: 'pseudo', name: 'proj', status: 'working', canView: false, children: [], projectIcon: { kind: 'emoji', emoji: '😁' } }),
      projectImage: nodeHtml({ id: 'pseudo:project:y', kind: 'pseudo', name: 'proj2', status: 'working', canView: false, children: [], projectIcon: { kind: 'image', dataUrl: 'data:image/png;base64,AAAA' } }),
      projectPlain: nodeHtml({ id: 'pseudo:project:z', kind: 'pseudo', name: 'proj3', status: 'working', canView: false, children: [] }),
    }
  })()`, context) as Record<string, string>
  assert.ok(result.pi.includes('class="agent-icon"') && result.pi.includes('viewBox="0 0 800 800"'), 'pi 使用 pi 图标')
  assert.ok(result.claude.includes('fill="#D97757"'), 'claude 使用 Claude 图标')
  assert.ok(result.codex.includes('class="agent-icon"') && result.codex.includes('fill="currentColor"'), 'Worker 也按 codex 显示')
  assert.ok(result.opencode.includes('viewBox="0 0 512 512"'), 'opencode2 映射到 opencode 图标')
  assert.ok(result.antigravity.includes('class="agent-icon-img"') && result.antigravity.includes('data:image/png;base64,'))
  assert.ok(!result.unknown.includes('class="agent-icon"') && result.unknown.includes('ico-worker" title="Worker"'), '未知 agent 保留类型图标')
  assert.ok(result.projectEmoji.includes('class="project-emoji"') && result.projectEmoji.includes('😁'))
  assert.ok(result.projectImage.includes('class="project-icon-img"') && result.projectImage.includes('data:image/png;base64,AAAA'))
  assert.ok(result.projectEmoji.includes('has-project-icon') && result.projectImage.includes('has-project-icon'))
  assert.ok(result.projectPlain.includes('class="ico ico-pseudo"') && result.projectPlain.includes('<svg'), '无项目图标时保留文件夹图标')
})

test('Bot 图标展示对应头像，读取失败时退回首字', async () => {
  const { context, els, requests } = loadPanel()
  context.window.orca.plugin.request = async (name: string, input: any) => {
    requests.push({ name, input })
    if (name === 'board.botAvatar' && input.id === 'bot:b') {
      return { ok: true, kind: 'image', dataUrl: 'data:image/svg+xml;base64,PHN2Zy8+' }
    }
    if (name === 'board.botAvatar' && input.id === 'bot:emoji') {
      return { ok: true, kind: 'emoji', emoji: '🐳' }
    }
    return { ok: false }
  }
  vm.runInContext(`applySnapshot({ generatedAt: 1, stats: {}, roots: [
    { id: 'bot:b', kind: 'bot', name: '交付', avatar: 'mascot:J1', status: 'working', canView: true, children: [] },
    { id: 'bot:emoji', kind: 'bot', name: '表情', avatar: '🐳', status: 'working', canView: true, children: [] },
    { id: 'bot:plain', kind: 'bot', name: '普通', status: 'working', canView: true, children: [] },
    { id: 'bot:bad', kind: 'bot', name: '失败', avatar: 'mascot:Z9', status: 'working', canView: true, children: [] },
  ] })`, context)
  await new Promise((resolve) => setTimeout(resolve, 0))
  const html = els.tree!.innerHTML
  assert.ok(html.includes('<img class="avatar-img" src="data:image/svg+xml;base64,PHN2Zy8+"'), 'Bot 显示自己的头像图片')
  assert.ok(html.includes('class="avatar-emoji"') && html.includes('🐳'), 'emoji 头像原样显示')
  assert.ok(html.includes('>普<') && html.includes('>失<'), '没有头像或读取失败时显示首字')
  assert.ok(requests.some((r) => r.name === 'board.botAvatar' && r.input.id === 'bot:b'))
  assert.ok(requests.some((r) => r.name === 'board.botAvatar' && r.input.id === 'bot:bad'))
  assert.ok(!requests.some((r) => r.name === 'board.botAvatar' && r.input.id === 'bot:plain'))
})

test('会话模型读取结果展示 agent、model 与 effort', () => {
  const { context } = loadPanel()
  const html = vm.runInContext(`nodeHtml({
    id: 'session:m', kind: 'session', name: '任务', status: 'waiting',
    agent: 'pi · easyrouter-agent/deepseek-v4.1-flash · high', where: 'Bot 会话',
    canView: true, children: [],
  })`, context)
  assert.ok(html.includes('<span class="agent-model">pi · easyrouter-agent/deepseek-v4.1-flash · high</span>'))
})

test('英文界面各视图不残留中文，用户自己的名称不变，切换即时生效', async () => {
  const panel = loadPanel()
  await settle()
  const views = vm.runInContext(`(() => {
    const now = Date.now()
    const task = (id, status, more) => ({ id, kind: 'session', name: 'T ' + id, status, startedAt: now - 9e6, canView: true, children: [], where: 'Bot 会话', agent: 'claude · opus', ...more })
    applyGetResponse({ ok: false, error: 'Orca CLI 超过 5000ms 未响应', warnings: ['工作区列表 读取失败，使用缓存：Orca CLI 输出过大'], version: '1.0.0', snapshot: {
      generatedAt: now, stats: {}, roots: [
        { id: 'pseudo:workspaces', kind: 'pseudo', name: '直接工作区（非 Bot）', status: 'working', canView: false, children: [
          { id: 'pseudo:workspace:x', kind: 'pseudo', name: '工作区', status: 'working', canView: false, children: [
            task('session:12345678-9', 'working', { name: '会话 12345678', where: 'workspace · 工作区', agent: null, children: [
              { id: 'worker:q', kind: 'worker', name: 'Q', status: 'queued', canView: true, children: [] },
              { id: 'worker:d', kind: 'worker', name: 'D', status: 'done', finishedAt: now - 5e6, durationSec: 90, canView: true, children: [] },
            ] }),
          ] },
        ] },
        { id: 'bot:b', kind: 'bot', name: 'B', status: 'waiting', canView: true, children: [
          task('session:w', 'waiting', { waitNote: '等你处理 Item #5 等 3 项', waitItem: { botId: 'b', number: 5 } }),
          task('session:e', 'waiting_external', { waitNote: '等待中 Item #6 · CI', waitItem: { botId: 'b', number: 6 }, where: '群聊 · Team' }),
          task('session:d', 'done', { finishedAt: now - 26 * 36e5 }),
          task('session:n', 'done', { finishedAt: now - 6e4, durationSec: 60 }),
        ] },
      ] } })
    state.review = { since: 1, seen: {} }
    state.pins = [{ id: 'session:w', name: 'x' }, { id: 'session:12345678-9', name: 'x' }, { id: 'session:gone', name: 'Gone' }]
    state.received.missing = ['session:gone']
    i18n.lang = 'en'
    applyLang()
    const out = {}
    const add = (name) => { renderAll(); out[name] = headEl.innerHTML + listBarEl.innerHTML + warnEl.innerHTML + treeEl.innerHTML + footEl.innerHTML }
    for (const filter of [null, 'recent', 'waiting', 'working', 'waiting_external', 'done']) {
      state.filter = filter
      state.collapsed = new Set()
      add(String(filter))
      for (const range of filter === 'recent' ? Object.keys(RANGES) : ['yesterday']) {
        state.range = range
        out['empty ' + filter + range] = emptyFilteredHtml()
      }
      state.query = 'zzz'
      add('search ' + filter)
      state.query = ''
    }
    state.filter = 'done'
    state.unreadOnly = true
    add('unread')
    out.seen = emptyFilteredHtml()
    out.none = emptyHtml()
    return out
  })()`, panel.context) as Record<string, string>
  for (const [view, html] of Object.entries(views)) {
    const left = html.replaceAll('>中</button>', '').match(/.{0,30}[\u4e00-\u9fff「」（），：；。].{0,30}/)
    assert.equal(left?.[0], undefined, view)
  }
  assert.ok(views.null!.includes('>Pinned <b>3</b>') && views.null!.includes('No longer in Orca'))
  assert.ok(views.null!.includes('Session 12345678') && views.null!.includes('Direct workspaces (no Bot)'))
  assert.ok(views.null!.includes('>Item #5</button> (3 items)'), 'Item 仍可点')
  assert.ok(views.waiting_external!.includes('title="Item #6 · CI"'))
  assert.ok(views.null!.includes('Orca CLI did not respond within 5000ms · Workspace list could not be read, using the cache: Orca CLI returned too much output'))

  clickLang(panel)
  assert.ok(vm.runInContext("state.filter = null, state.unreadOnly = false, renderAll(), treeEl.innerHTML", panel.context).includes('直接工作区（非 Bot）'))
  assert.equal(vm.runInContext("i18n.lang = 'en', nodeName({ id: 'session:1', kind: 'session', name: '会话 设计' })", panel.context), '会话 设计')
  assert.equal(vm.runInContext("workerText('Orca 自己的报错')", panel.context), 'Orca 自己的报错')
})

test('worker 会给面板的每句中文都有英文', () => {
  const { context } = loadPanel()
  // Parts of a longer text, which is covered as a whole, and words only written to the log.
  const parts = new Set(['待办', '「7」', '群聊', '读取', '保存', '；'])
  let checked = 0
  for (const file of ['board', 'collector', 'orca-cli', 'service', 'worker-history']) {
    const source = readFileSync(fileURLToPath(new URL(`./${file}.ts`, import.meta.url)), 'utf8')
    for (const line of source.split('\n')) {
      if (/^\s*(\/\/|\/?\*)/.test(line) || /\blog\(|const text = `\[/.test(line)) continue
      for (const [literal] of line.matchAll(/'[^']*'|`(?:\$\{(?:[^{}`]|`[^`]*`)*\}|[^`$])*`/g)) {
        if (!CHINESE.test(literal)) continue
        const text = literal.slice(1, -1)
          .replace('${name} 读取失败', 'Bot 列表 读取失败')
          .replace(/^(.*列表)$/, '$1 读取失败：7')
          .replace('${cliError}（', 'X（')
          .replace('${head} 等', '等你处理 Item #7 等').replace('${base} · ', '等待中 Item #7 · ')
          .replace(/(等你处理|等待中) \$\{label\}/, '$1 Item #7')
          .replace(/\$\{(?:[^{}`]|`[^`]*`)*\}/g, '7')
        if (parts.has(text) || text.startsWith(' 等 ')) continue
        const english = vm.runInContext(`i18n.lang = 'en'; workerText(${JSON.stringify(text)})`, context)
          .replace(/^会话 7$/, 'nodeName()')
        assert.ok(!CHINESE.test(english), `${file}.ts: ${text} -> ${english}`)
        checked += 1
      }
    }
  }
  assert.ok(checked > 50, `only ${checked} texts found`)
})
