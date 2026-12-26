// Headless panel checks with a tiny DOM mock: rows, filters, times, the finished list and themes.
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
          get: async (key: string) => key === 'panel.theme.v1' ? options.storedTheme ?? null : saved[key] ?? null,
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
    return { bot: subHtml(bot), idle: subHtml(idle), row: nodeHtml(bot) }
  })()`, context)
  assert.ok((result.bot as string).includes('tag-bot') && (result.bot as string).includes('3 个会话在跑'))
  assert.ok((result.bot as string).includes('运行中 2 · 等待中 1 · 等你处理 1'))
  assert.ok((result.idle as string).includes('运行中 0 · 等待中 0 · 等你处理 0'))
  assert.ok(!(result.idle as string).includes('全部会话已完成'), '已完成 Bot 不再显示 Bot · 全部会话已完成')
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

test('任务行可聚焦且没有行尾按钮；只有 Bot 头像是按钮', () => {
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
    return { rendered, pseudo, bot, holdPill: pill('waiting_external') }
  })()`, context)

  for (const status of ['working', 'waiting', 'waiting_external', 'queued', 'done']) {
    const html = result.rendered[status] as string
    assert.ok(html.includes('tabindex="0"') && !html.includes('<button'), `unexpected button for ${status}`)
  }
  assert.ok((result.rendered.working as string).includes(' is-run'), 'working rows must deepen the type tint with is-run')
  for (const status of ['waiting', 'waiting_external', 'queued', 'done']) {
    assert.ok(!(result.rendered[status] as string).includes('is-run'), `${status} rows must not use the running tint`)
  }
  assert.ok(result.bot.includes('data-action="view"'))
  assert.ok(!result.pseudo.includes('data-action="view"'), 'pseudo root must stay non-viewable')
  assert.ok(result.holdPill.includes('等待中') && result.holdPill.includes('pill hold'))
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
  assert.ok(tree.includes('wait-note wait-hold'))
  assert.ok(tree.includes('等待中 Item #222'))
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
      stats: { today: { workers: 12, sessions: 3, workerMedianSec: 372, partial: false } },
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
  assert.deepEqual(shown(), ['done:older', 's:done'], 'finished tasks are listed by time, not as a tree')
  press({ stub: 'status', status: 'working' })
  assert.deepEqual(shown(), ['bot:a', 's:run', 'w:run'])
  press({ stub: 'status', status: 'waiting' })
  press({ stub: 'status', status: 'waiting' })
  assert.deepEqual(shown(), ['bot:a'])
  assert.equal(collapsed(), before, 'collapse state from before the first filter must come back')
})

test('筛选中的状态清零后仍可取消；历史不完整时标出下限', () => {
  const { context, els } = loadPanel()
  vm.runInContext(`
    const snapshot = (status) => ({
      generatedAt: 1,
      stats: { today: { workers: 4, sessions: 1, workerMedianSec: null, partial: true } },
      roots: [{ id: 's', kind: 'session', name: 'S', status, canView: true, children: [] }],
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
  assert.ok(result.session.includes('class="kind-tag tag-session"'), 'kind tag must not be wrapped in agent-model')
  assert.ok(result.worker.includes('<span class="agent-model">pi · gpt-5</span>'))
  assert.ok(result.worker.includes('class="kind-tag tag-worker"'))
  assert.ok(result.agentOnly.includes('<span class="agent-model">opencode</span>'))
  assert.ok(result.agentOnly.includes('wait-note') && result.agentOnly.includes('等你处理 Item #1'))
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
  assert.ok(els.tree!.innerHTML.includes('<span class="agent-model">Codex</span> · 含 2 个 Worker<div class="unit-origin" title="发布助手">发布助手</div>'))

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
  assert.ok(!els.tree!.innerHTML.includes('new-dot') && !els.head!.innerHTML.includes('全部标为已读'))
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
  assert.ok(els.head!.innerHTML.includes('aria-pressed="false"><i></i>只看未读<b>3</b>'))
  assert.ok(els.head!.innerHTML.includes('共 5 条'))

  els.tree!.scrollTop = 400
  press({ stub: 'unreadOnly' })
  assert.equal(els.tree!.scrollTop, 0)
  assert.deepEqual(shown(), ['done:hour', 'w:orphan', 's:recent', 'done:older', 's:old'], '更早的未读也直接展开')
  assert.ok(els.head!.innerHTML.includes('aria-pressed="true"><i></i>只看未读<b>3</b>'))
  assert.ok(els.head!.innerHTML.includes('共 5 条'), '总数不随过滤变化')

  press({ action: 'view', id: 's:recent' })
  await settle()
  assert.deepEqual(shown(), ['done:hour', 'w:orphan', 'done:older', 's:old'])
  vm.runInContext(`applySnapshot(board([leaf('s:new', 'session', 'done', { finishedAt: Date.now() })]))`, context)
  assert.ok(shown().includes('s:new'), '新完成的会出现')

  press({ stub: 'seenAll' })
  await settle()
  assert.deepEqual(shown(), [])
  assert.ok(els.tree!.innerHTML.includes('已完成的都看过了'))
  assert.ok(els.head!.innerHTML.includes('data-stub="unreadOnly"') && !els.head!.innerHTML.includes('data-stub="seenAll"'))
  press({ stub: 'unreadOnly' })
  assert.ok(shown().includes('s:recent') && !els.head!.innerHTML.includes('data-stub="unreadOnly"'))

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
  const search = { box: field('search'), query: field('search-query'), count: field('search-count'), clear: field('search-clear'), agent: field('search-agent') }
  for (const el of Object.values(search)) (panel.els as any)[el.id] = el
  // 元素在脚本加载时取一次，所以换上新元素后重新执行。
  for (const name of Object.keys(panel.listeners)) delete panel.listeners[name]
  const context: any = vm.createContext({ ...panel.context })
  vm.runInContext(readFileSync(fileURLToPath(new URL('../panel/app.js', import.meta.url)), 'utf8'), context)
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
  assert.ok(els.tree!.innerHTML.includes('匹配 1 个 Worker'))
  assert.equal(search.count.textContent, '2 条')
  assert.ok(els.head!.innerHTML.includes('共 3 条') && els.head!.innerHTML.includes('只看未读<b>2</b>'))

  await type('demo')
  assert.deepEqual(shown(), ['done:hour', 's7'])
  press({ stub: 'unreadOnly' })
  press({ stub: 'seenAll' })
  await new Promise((resolve) => setTimeout(resolve, 0))
  assert.equal(fresh(), 's4,w8', '没列出来的仍是未读')
  assert.ok(els.tree!.innerHTML.includes('当前只在「已完成 · 未读」里找'))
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
