// Service/handler tests with fake storage, collector, opener and host.
import { assert, test } from 'orca/testing'
import { createBoardService } from './service.ts'
import { buildObservation } from './collector.ts'
import type { Observation } from './collector.ts'
import {
  BOT_DEV, WORKTREES, agent, dispatch, finishedWorker, makeObservation, observedBot, observedSession,
  observedWorker,
} from './fixtures.ts'
import { WORKER_CACHE_KEY } from './worker-history.ts'

type ScriptItem = Observation | Error | (() => Observation | Promise<Observation>)

function scriptedCollector(script: ScriptItem[]) {
  let calls = 0
  let index = 0
  return {
    calls: () => calls,
    async collect(): Promise<Observation> {
      calls += 1
      const item = script[Math.min(index, script.length - 1)]
      index += 1
      if (item instanceof Error) throw item
      if (typeof item === 'function') return await item()
      return item
    },
  }
}

function fakeStorage(initial: Record<string, any> = {}) {
  const data: Record<string, any> = { ...initial }
  let getFailure = false
  let setFailure: string | true | false = false
  let writes = 0
  return {
    data,
    writes: () => writes,
    failGet(value = true) { getFailure = value },
    /** Fails every write, or only those to one key. */
    failSet(value: string | boolean = true) { setFailure = value },
    async get(key: string): Promise<any> {
      if (getFailure) throw new Error('storage read boom')
      return data[key] ?? null
    },
    async set(key: string, value: any): Promise<void> {
      if (setFailure === true || setFailure === key) throw new Error('storage write boom')
      writes += 1
      data[key] = JSON.parse(JSON.stringify(value))
    },
  }
}

function fakeOpener(options: { failChat?: string; failWorktree?: string; failItem?: string } = {}) {
  const calls: Array<{ kind: string; params: any }> = []
  return {
    calls,
    async openBotChat(params: any) {
      calls.push({ kind: 'chat', params })
      if (options.failChat) throw new Error(options.failChat)
      return { opened: true }
    },
    async activateWorktree(params: any) {
      calls.push({ kind: 'worktree', params })
      if (options.failWorktree) throw new Error(options.failWorktree)
      return { ok: true }
    },
    async openBotItem(params: any) {
      calls.push({ kind: 'item', params })
      if (options.failItem) throw new Error(options.failItem)
      return { opened: true }
    },
  }
}

function fakeHost(options: { workspaceOpen?: boolean; terminalFocus?: boolean; failWorkspace?: string } = {}) {
  const calls: Array<{ method: string; params: any }> = []
  return {
    calls,
    has(method: string): boolean {
      if (method === 'workspace.open') return options.workspaceOpen !== false
      if (method === 'terminal.focus') return options.terminalFocus === true
      return false
    },
    async call(method: string, params?: any): Promise<any> {
      calls.push({ method, params })
      if (method === 'workspace.open') {
        if (options.failWorkspace) throw new Error(options.failWorkspace)
        return { opened: true }
      }
      if (method === 'terminal.focus') return { focused: true }
      throw new Error(`unknown method ${method}`)
    },
  }
}

function fakeOrca(storage: ReturnType<typeof fakeStorage>, host?: ReturnType<typeof fakeHost>) {
  const logs: string[] = []
  return {
    logs,
    storage,
    host,
    log(message: string) { logs.push(message) },
  }
}

const activeObs = (now: number) => makeObservation({
  bots: [observedBot()],
  sessions: [observedSession('sess-1', { chatId: 'chat-sess-1', botId: 'bot-dev', botName: '开发工程师' })],
  workers: [observedWorker('w1', { startedAt: now - 5_000, creatorSessionId: 'sess-1' })],
})

const doneObs = (now: number) => makeObservation({
  bots: [observedBot()],
  sessions: [observedSession('sess-1', { chatId: 'chat-sess-1', status: 'done', activityAt: now })],
  workers: [observedWorker('w1', { status: 'done', startedAt: now - 15_000, finishedAt: now })],
})

test('board.get returns a snapshot, caches with TTL and dedupes concurrent refreshes', async () => {
  let now = 1_000_000
  const storage = fakeStorage()
  const orca = fakeOrca(storage)
  const observation = activeObs(now)
  const collector = scriptedCollector([observation, observation, observation])
  const service = createBoardService({
    orca,
    collector,
    opener: fakeOpener(),
    now: () => now,
    ttlMs: 800,
    log: () => {},
  })

  const first = await service.get()
  assert.equal(first.ok, true)
  assert.equal(first.snapshot.roots.length, 1)
  assert.equal(first.snapshot.roots[0].id, 'bot:bot-dev')
  assert.equal(collector.calls(), 1)
  // Tasks are Orca's to remember; with nothing closed there is nothing to save.
  assert.equal(storage.writes(), 0)

  // Within TTL: served from the last good snapshot without calling the collector again.
  now += 500
  const cached = await service.get()
  assert.equal(cached.ok, true)
  assert.equal(collector.calls(), 1)

  now += 400
  await service.get()
  assert.equal(collector.calls(), 2)

  // Concurrent refreshes share one collection.
  let release: (obs: Observation) => void = () => {}
  const deferred = new Promise<Observation>((resolve) => { release = resolve })
  const concurrentCollector = scriptedCollector([observation, () => deferred])
  const concurrentStorage = fakeStorage()
  const concurrent = createBoardService({
    orca: fakeOrca(concurrentStorage),
    collector: concurrentCollector,
    opener: fakeOpener(),
    now: () => now,
    ttlMs: 800,
    log: () => {},
  })
  const p1 = concurrent.get()
  const p2 = concurrent.get()
  release(observation)
  const [r1, r2] = await Promise.all([p1, p2])
  assert.equal(r1.ok, true)
  assert.equal(r2.ok, true)
  assert.equal(concurrentCollector.calls(), 1)
  assert.deepEqual(r1.snapshot.roots[0].id, r2.snapshot.roots[0].id)
})

test('board.get keeps last good snapshot on collector error and never blanks the board', async () => {
  let now = 2_000_000
  const storage = fakeStorage()
  const orca = fakeOrca(storage)
  const logs: string[] = []
  const collector = scriptedCollector([
    activeObs(now),
    new Error('orca cli down'),
    doneObs(now),
  ])
  const service = createBoardService({
    orca,
    collector,
    opener: fakeOpener(),
    now: () => now,
    ttlMs: 0,
    log: (message) => logs.push(message),
  })

  const first = await service.get()
  assert.equal(first.ok, true)
  assert.equal(first.snapshot.roots.length, 1)

  now += 2_000
  const failed = await service.get()
  assert.equal(failed.ok, false)
  assert.ok((failed.error ?? '').includes('orca cli down'))
  // Last good board stays visible, with a non-blocking warning.
  assert.equal(failed.snapshot.roots.length, 1)
  assert.equal(failed.snapshot.roots[0].children.length, 1)
  // The panel tells the user how old the data is.
  assert.equal(failed.snapshot.generatedAt, first.snapshot.generatedAt)
  assert.ok(logs.some((line) => line.includes('刷新看板数据失败')))

  // The next successful collection takes over again.
  now += 2_000
  const recovered = await service.get()
  assert.equal(recovered.ok, true)
  const root = recovered.snapshot.roots[0]
  assert.equal(root.status, 'done')
  assert.equal(root.children[0].status, 'done')
})

test('an initial collection failure returns ok:false with an empty snapshot and no crash', async () => {
  const storage = fakeStorage()
  const service = createBoardService({
    orca: fakeOrca(storage),
    collector: scriptedCollector([new Error('no orca')]),
    opener: fakeOpener(),
    now: () => 3_000_000,
    ttlMs: 0,
    log: () => {},
  })
  const result = await service.get()
  assert.equal(result.ok, false)
  assert.deepEqual(result.snapshot.roots, [])
  assert.equal(result.snapshot.generatedAt, 0, 'nothing was read, so there is no data age')
  assert.ok((result.error ?? '').includes('no orca'))
})

const serviceOn = (
  storage: ReturnType<typeof fakeStorage>,
  observation: ScriptItem | ScriptItem[],
  now: number | (() => number),
  logs: string[] = [],
) => createBoardService({
  orca: fakeOrca(storage),
  collector: scriptedCollector(Array.isArray(observation) ? observation : [observation]),
  opener: fakeOpener(),
  now: typeof now === 'function' ? now : () => now,
  ttlMs: 0,
  log: (message) => logs.push(message),
})

test('an empty store rebuilds finished tasks after a restart', async () => {
  const now = 5_000_000
  const storage = fakeStorage()
  const first = await serviceOn(storage, doneObs(now), now).get()
  const session = first.snapshot.roots[0].children[0]
  assert.equal(session.id, 'session:sess-1')
  assert.equal(session.children[0].durationSec, 15)
  assert.deepEqual(storage.data, {})

  // Nothing was stored, yet a new process shows the same board.
  const restarted = serviceOn(storage, doneObs(now), now + 20_000)
  assert.deepEqual((await restarted.get()).snapshot.roots, first.snapshot.roots)
})

test('board.view opens bots, bot sessions, direct sessions and workers; failures return useful errors', async () => {
  const now = 6_000_000
  const storage = fakeStorage()
  const host = fakeHost({ workspaceOpen: true, terminalFocus: true })
  const opener = fakeOpener()
  const direct = observedSession('direct-1', {
    botId: null,
    botName: null,
    isDirect: true,
    name: '排查回调',
    where: 'workspace · direct-ws',
    chatId: null,
    worktreeId: 'folder:direct',
  })
  const observation = makeObservation({
    bots: [observedBot({ homeChatId: 'chat-home-dev' })],
    sessions: [observedSession('sess-1', { chatId: 'sess-1', botName: '开发工程师' }), direct],
    workers: [observedWorker('w1', { startedAt: now, creatorSessionId: 'sess-1', worktreeId: 'wt-dev-1', terminalId: 'term_w1' })],
  })
  const service = createBoardService({
    orca: fakeOrca(storage, host),
    collector: scriptedCollector([observation]),
    opener,
    now: () => now,
    ttlMs: 0,
    log: () => {},
  })
  assert.equal((await service.get()).ok, true)

  const botView = await service.view({ id: 'bot:bot-dev' })
  assert.equal(botView.ok, true)
  assert.equal(botView.message, '已在 Orca 中打开：Bot · 开发工程师')
  assert.deepEqual(opener.calls.at(-1), {
    kind: 'chat',
    params: { chatId: 'chat-home-dev', botName: '开发工程师', focus: true },
  })

  const sessionView = await service.view({ id: 'session:sess-1' })
  assert.equal(sessionView.ok, true)
  assert.ok((sessionView.message ?? '').startsWith('已在 Orca 中打开：会话'))
  assert.deepEqual(opener.calls.at(-1), {
    kind: 'chat',
    params: { chatId: 'sess-1', botName: '开发工程师', focus: true },
  })

  // Worker prefers focusing its terminal when the host offers it.
  const workerView = await service.view({ id: 'worker:w1' })
  assert.equal(workerView.ok, true)
  assert.ok((workerView.message ?? '').includes('Worker 终端'))
  assert.deepEqual(host.calls.at(-1), { method: 'terminal.focus', params: { terminalId: 'term_w1' } })

  // 非 Bot 会话只能打开工作区，提示不能说成已打开会话。
  const directView = await service.view({ id: 'session:direct-1' })
  assert.equal(directView.ok, true)
  assert.equal(directView.message, '已打开所在工作区，请在标签页中选择「排查回调」')
  assert.deepEqual(host.calls.at(-1), { method: 'workspace.open', params: { workspaceId: 'folder:direct' } })

  // Invalid / missing targets.
  const missing = await service.view({ id: 'worker:missing' })
  assert.equal(missing.ok, false)
  assert.ok((missing.error ?? '').includes('找不到该节点'))
  const invalid = await service.view({ id: '' })
  assert.equal(invalid.ok, false)
  const pseudo = await service.view({ id: 'pseudo:workspaces' })
  assert.equal(pseudo.ok, false)
})

test('views that only reach a workspace say so and name the session tab to pick', async () => {
  const host = fakeHost({ workspaceOpen: true })
  const opener = fakeOpener()
  const direct = { botId: null, botName: null, chatId: null, isDirect: true }
  const service = createBoardService({
    orca: fakeOrca(fakeStorage(), host),
    collector: scriptedCollector([makeObservation({
      sessions: [
        observedSession('first', { ...direct, name: '会话一', worktreeId: 'folder:shared' }),
        observedSession('second', { ...direct, name: '会话二', worktreeId: 'folder:shared' }),
        observedSession('nowhere', { ...direct, name: '无工作区', worktreeId: null }),
      ],
      // 自身没有终端和工作区的 Worker 回退到父会话的工作区。
      workers: [observedWorker('w-child', { creatorSessionId: 'second', worktreeId: null, terminalId: null })],
    })]),
    opener,
    log: () => {},
  })
  try {
    const messages: Array<string | undefined> = []
    for (const id of ['session:first', 'session:second', 'worker:w-child']) {
      const result = await service.view({ id })
      assert.equal(result.ok, true)
      messages.push(result.message)
    }
    assert.deepEqual(messages, ['会话一', '会话二', '会话二'].map((name) => `已打开所在工作区，请在标签页中选择「${name}」`))
    assert.deepEqual(host.calls, [1, 2, 3].map(() => ({
      method: 'workspace.open', params: { workspaceId: 'folder:shared' },
    })))
    assert.deepEqual(opener.calls, [])

    const nowhere = await service.view({ id: 'session:nowhere' })
    assert.equal(nowhere.ok, false)
    assert.ok(nowhere.error?.includes('没有可打开的目标'))
  } finally {
    service.dispose()
  }
})

test('board.openItem opens the corresponding session and the Orca sidebar item deep link', async () => {
  const now = 6_500_000
  const storage = fakeStorage()
  const opener = fakeOpener()
  const observation = makeObservation({
    bots: [observedBot()],
    sessions: [observedSession('sess-item', {
      name: 'SDLC v3 流程复盘与优化建议',
      chatId: 'chat-item',
      botId: 'bot-dev',
      botName: '开发工程师',
      status: 'waiting_external',
      waitNote: '等待中 Item #199 · Batch A–E 已全部装 live',
      waitItem: { botId: 'bot-dev', number: 199 },
      waitItems: [
        { botId: 'bot-dev', number: 199, title: '批次回放', waitText: 'Batch A–E 已全部装 live', status: 'waiting' },
        { botId: 'bot-dev', number: 200, title: '第二批回放', waitText: null, status: 'in_progress' },
      ],
    })],
  })
  const service = createBoardService({
    orca: fakeOrca(storage),
    collector: scriptedCollector([observation]),
    opener,
    now: () => now,
    ttlMs: 0,
    log: () => {},
  })
  const snapshot = await service.get()
  assert.equal(snapshot.ok, true)
  const session = snapshot.snapshot.roots[0].children[0]
  assert.deepEqual(session.waitItem, { botId: 'bot-dev', number: 199 })

  const opened = await service.openItem({ id: 'session:sess-item' })
  assert.equal(opened.ok, true)
  assert.ok((opened.message ?? '').includes('Item #199'))
  assert.deepEqual(opener.calls, [
    { kind: 'chat', params: { chatId: 'chat-item', botName: '开发工程师', focus: true } },
    { kind: 'item', params: { botId: 'bot-dev', itemNumber: 199 } },
  ])

  // A second item in the same note opens that item, not just the summary's first one.
  const second = await service.openItem({ id: 'session:sess-item', botId: 'bot-dev', number: 200 })
  assert.equal(second.ok, true)
  assert.ok((second.message ?? '').includes('Item #200'))
  assert.deepEqual(opener.calls.slice(2), [
    { kind: 'chat', params: { chatId: 'chat-item', botName: '开发工程师', focus: true } },
    { kind: 'item', params: { botId: 'bot-dev', itemNumber: 200 } },
  ])
  const unlisted = await service.openItem({ id: 'session:sess-item', botId: 'bot-dev', number: 999 })
  assert.equal(unlisted.ok, false)
  assert.ok((unlisted.error ?? '').includes('没有可跳转'))

  // A node with no item target cannot open an item link.
  const noItem = await service.openItem({ id: 'bot:bot-dev' })
  assert.equal(noItem.ok, false)
  assert.ok((noItem.error ?? '').includes('没有可跳转'))

  // Failures report useful text and still attempt both targets.
  const failService = createBoardService({
    orca: fakeOrca(fakeStorage()),
    collector: scriptedCollector([observation]),
    opener: fakeOpener({ failChat: 'chat gone', failItem: 'deep link rejected' }),
    now: () => now,
    ttlMs: 0,
    log: () => {},
  })
  await failService.get()
  const failed = await failService.openItem({ id: 'session:sess-item' })
  assert.equal(failed.ok, false)
  assert.ok((failed.error ?? '').includes('打开对应会话失败'))
  assert.ok((failed.error ?? '').includes('打开 Item #199 失败'))
})

test('board.get attaches configured Orca project icons to project group rows', async () => {
  const now = 6_800_000
  const observation = makeObservation({
    bots: [],
    sessions: [observedSession('sess-p', {
      botId: null, botName: null, workspace: 'demo', worktreeId: 'wt-p',
      project: { id: 'repo-p', name: 'demo-project' },
    })],
  })
  const service = createBoardService({
    orca: fakeOrca(fakeStorage()),
    collector: scriptedCollector([observation]),
    projectIcons: { async icons() { return { 'repo-p': { kind: 'emoji', emoji: '😁' } } } },
    now: () => now,
    ttlMs: 0,
    log: () => {},
  })
  try {
    const answer = await service.get()
    assert.equal(answer.ok, true)
    const pseudo = answer.snapshot.roots.find((root) => root.id === 'pseudo:workspaces')
    const project = pseudo?.children.find((child) => child.id === `pseudo:project:${encodeURIComponent('repo-p')}`)
    assert.deepEqual(project?.projectIcon, { kind: 'emoji', emoji: '😁' })
  } finally {
    service.dispose()
  }
})

test('board.get attaches antigravity subagents and background commands under their session', async () => {
  const now = 6_900_000
  const observation = makeObservation({
    bots: [],
    sessions: [observedSession('sess-agy', {
      botId: null, botName: null, agent: 'antigravity', model: 'gemini-4-neon', effort: 'high',
      status: 'working', workspace: 'ws', worktreeId: 'wt-agy',
    })],
  })
  const service = createBoardService({
    orca: fakeOrca(fakeStorage()),
    collector: scriptedCollector([observation]),
    childTasks: {
      async read() {
        return [
          {
            id: 'sub-1', parentSessionId: 'sess-agy', variant: 'subagent', name: 'Data Sync Auditor',
            status: 'working', startedAt: now - 10_000, finishedAt: null,
          },
          {
            id: 'conv/task-1', parentSessionId: 'sess-agy', parentTaskId: 'sub-1', variant: 'command', name: 'sleep 10',
            status: 'working', startedAt: now - 5_000, finishedAt: null,
          },
        ]
      },
    },
    now: () => now,
    ttlMs: 0,
    log: () => {},
  })
  try {
    const answer = await service.get()
    assert.equal(answer.ok, true)
    const session = answer.snapshot.roots.flatMap((root) => root.children).find((node) => node.id === 'session:sess-agy')
    const children = session?.children ?? []
    assert.deepEqual(children.map((node) => [node.kind, node.variant, node.name, node.status]), [
      ['worker', 'subagent', 'Data Sync Auditor', 'working'],
    ])
    assert.equal(children[0].agent, 'antigravity · gemini-4-neon · high')
    assert.deepEqual(children[0].children.map((node) => [node.kind, node.variant, node.name, node.status]), [
      ['worker', 'command', 'sleep 10', 'working'],
    ])
  } finally {
    service.dispose()
  }
})

test('board.get shows a worker running background commands as child command rows', async () => {
  const now = 6_950_000
  const observation = makeObservation({
    bots: [observedBot()],
    sessions: [observedSession('sess-w', { status: 'working', botName: '开发工程师' })],
    workers: [observedWorker('w1', {
      status: 'working', creatorSessionId: 'sess-w',
      backgroundCommands: [{ command: 'sleep 99', since: now - 2_000 }],
    })],
  })
  const service = createBoardService({
    orca: fakeOrca(fakeStorage()),
    collector: scriptedCollector([observation]),
    childTasks: { async read() { return [] } },
    now: () => now,
    ttlMs: 0,
    log: () => {},
  })
  try {
    const answer = await service.get()
    const nodes: any[] = []
    const visit = (node: any) => { nodes.push(node); for (const child of node.children || []) visit(child) }
    for (const root of answer.snapshot.roots) visit(root)
    const worker = nodes.find((node) => node.id === 'worker:w1')
    assert.ok(worker)
    assert.deepEqual(worker.children.map((node: any) => [node.kind, node.variant, node.name, node.status]), [
      ['worker', 'command', 'sleep 99', 'working'],
    ])
    assert.equal(worker.children[0].startedAt, now - 2_000)
  } finally {
    service.dispose()
  }
})

test('board.view falls back to workspace and returns errors instead of throwing', async () => {
  const now = 7_000_000
  const storage = fakeStorage()
  const host = fakeHost({ workspaceOpen: true, terminalFocus: false })
  const opener = fakeOpener({ failChat: 'chat gone' })
  const observation = makeObservation({
    bots: [observedBot({ homeChatId: 'chat-home-dev' })],
    sessions: [observedSession('sess-1', { chatId: 'sess-1', botName: '开发工程师', worktreeId: 'wt-dev-1' })],
    workers: [observedWorker('w1', { startedAt: now, creatorSessionId: 'sess-1', worktreeId: 'wt-dev-1', terminalId: 'term_w1' })],
  })
  const service = createBoardService({
    orca: fakeOrca(storage, host),
    collector: scriptedCollector([observation]),
    opener,
    now: () => now,
    ttlMs: 0,
    log: () => {},
  })
  await service.get()

  // Bot view cannot fall back: useful error.
  const botView = await service.view({ id: 'bot:bot-dev' })
  assert.equal(botView.ok, false)
  assert.ok((botView.error ?? '').includes('打开 Bot 失败'))

  // Bot session view falls back to its workspace after the chat open failed.
  const sessionView = await service.view({ id: 'session:sess-1' })
  assert.equal(sessionView.ok, true)
  assert.deepEqual(host.calls.at(-1), { method: 'workspace.open', params: { workspaceId: 'wt-dev-1' } })

  // Worker without terminal focus opens its workspace through host workspace.open.
  const workerView = await service.view({ id: 'worker:w1' })
  assert.equal(workerView.ok, true)
  assert.ok((workerView.message ?? '').includes('Worker 工作区'))
  assert.deepEqual(host.calls.at(-1), { method: 'workspace.open', params: { workspaceId: 'wt-dev-1' } })

  // CLI fallback when host workspace.open fails.
  const failingHost = fakeHost({ workspaceOpen: true, failWorkspace: 'host unavailable' })
  const cliOpener = fakeOpener({ failChat: 'chat gone' })
  const serviceNoHost = createBoardService({
    orca: fakeOrca(fakeStorage(), failingHost),
    collector: scriptedCollector([observation]),
    opener: cliOpener,
    now: () => now,
    ttlMs: 0,
    log: () => {},
  })
  await serviceNoHost.get()
  const fallback = await serviceNoHost.view({ id: 'session:sess-1' })
  // Chat fails first, workspace host fails, CLI activate succeeds.
  assert.equal(fallback.ok, true)
  assert.deepEqual(cliOpener.calls.at(-1), { kind: 'worktree', params: { worktreeId: 'wt-dev-1' } })
})

test('tasks closed in earlier versions are shown again, and what those versions stored is left alone', async () => {
  const now = 8_000_000
  const old = {
    'board.dismissed.v1': { version: 1, legacyMergedAt: null, since: null, closed: { session: { 'sess-1': now }, worker: { w1: now } } },
    'board.state.v1': { version: 1, nodes: {}, dismissed: {}, updatedAt: now },
  }
  const storage = fakeStorage(JSON.parse(JSON.stringify(old)))
  const [session] = (await serviceOn(storage, doneObs(now), now).get()).snapshot.roots[0].children
  assert.deepEqual([session.id, session.children[0].id], ['session:sess-1', 'worker:w1'])
  assert.deepEqual(storage.data, old)
})

// ---------------------------------------------------------------------------
// Service + live collector over a scripted Orca

function fakeOrcaCli(now: number) {
  const calls: Record<string, number> = {}
  const session = 'chat-short'
  return {
    calls,
    async run(command: string) {
      calls[command] = (calls[command] ?? 0) + 1
      switch (command) {
        case 'botList': return { bots: [BOT_DEV] }
        case 'worktreePs': return { worktrees: WORKTREES }
        // The session ran and finished before anyone looked.
        case 'agentList': return {
          agents: [
            agent({ orcaSessionId: session, state: 'done', title: '两分钟就跑完的会话', updatedAt: now - 60_000 }),
            agent({ orcaSessionId: 'assignee-ctx_1', state: 'done', worktreeId: 'wt-dev-1', updatedAt: now - 70_000 }),
          ],
        }
        case 'workerList': return { workers: [finishedWorker({ dispatchId: 'ctx_1', taskId: 'task_1' })], page: { nextCursor: null } }
        case 'dispatchShow': return {
          dispatch: dispatch({
            id: 'ctx_1', task_id: 'task_1', creator_orca_session_id: session, assignee_orca_session_id: 'assignee-ctx_1',
            created_at: now - 200_000, dispatched_at: now - 200_000, completed_at: now - 70_000,
          }),
        }
        case 'taskList': return { tasks: [{ id: 'task_1', title: '派出去的任务' }] }
        case 'botItems': return { items: [] }
        case 'botChats': return { chats: [] }
        default: throw new Error(`unexpected read ${command}`)
      }
    },
    async openBotChat() { throw new Error('must stay read-only') },
    async activateWorktree() { throw new Error('must stay read-only') },
    async openBotItem() { throw new Error('must stay read-only') },
  }
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 5))

test('a session and worker nobody saw running appear, and rebuild from nothing after a restart', async () => {
  const now = Date.parse('2026-12-22T06:00:00Z')
  for (const storage of [fakeStorage(), fakeStorage()]) {
    const service = createBoardService({ orca: fakeOrca(storage), cli: fakeOrcaCli(now), now: () => now, ttlMs: 0, log: () => {} })
    const { ok, snapshot, warnings } = await service.get()
    assert.equal(ok, true)
    assert.equal(warnings, undefined)
    const [found] = snapshot.roots[0].children
    assert.deepEqual([found.id, found.name, found.status], ['session:chat-short', '两分钟就跑完的会话', 'done'])
    assert.deepEqual(found.children.map((node) => [node.id, node.name, node.status, node.durationSec]), [
      ['worker:ctx_1', '派出去的任务', 'done', 130],
    ])
  }
})

test('worker cache lives in its own key, saves re-reading after a restart, and may fail or vanish', async () => {
  const now = Date.parse('2026-12-22T06:00:00Z')
  const open = (storage: ReturnType<typeof fakeStorage>, cli = fakeOrcaCli(now), logs: string[] = []) => ({
    cli, logs, service: createBoardService({ orca: fakeOrca(storage), cli, now: () => now, ttlMs: 0, log: (m) => logs.push(m) }),
  })
  const storage = fakeStorage()
  const first = open(storage)
  const { roots } = (await first.service.get()).snapshot
  await settle()
  assert.equal(first.cli.calls.dispatchShow, 1)
  assert.deepEqual(Object.keys(storage.data), [WORKER_CACHE_KEY])

  const second = open(storage)
  assert.deepEqual((await second.service.get()).snapshot.roots, roots)
  assert.equal(second.cli.calls.dispatchShow, undefined)

  // Damaged cache: read again from Orca.
  storage.data[WORKER_CACHE_KEY] = { version: 1, creators: 'x', workers: { ctx_1: 'zz,,,' } }
  assert.deepEqual((await open(storage).service.get()).snapshot.roots, roots)

  // A cache that cannot be written must not get in the way of the board.
  const failing = fakeStorage()
  failing.failSet(WORKER_CACHE_KEY)
  const third = open(failing)
  const shown = await third.service.get()
  await settle()
  assert.deepEqual(shown.snapshot.roots, roots)
  assert.equal(shown.warnings, undefined)
  assert.deepEqual(failing.data, {})
  assert.ok(third.logs.some((line) => line.includes('归属缓存保存失败')))
})

test('with thousands of tasks, none of them are stored', async () => {
  const now = Date.parse('2026-12-22T06:00:00Z')
  const id = (index: number) => `00000000-0000-4000-8000-${String(index).padStart(12, '0')}`
  const sessions = Array.from({ length: 2_000 }, (_, index) => observedSession(id(index), {
    name: `会话 ${index} ${'很长的标题'.repeat(20)}`, status: 'done', createdAt: now - index * 1_000, activityAt: now - index * 1_000,
  }))
  const storage = fakeStorage()
  const service = serviceOn(storage, makeObservation({ sessions }), now)
  assert.equal((await service.get()).snapshot.roots[0].children.length, 2_000)
  assert.deepEqual(storage.data, {})
})

test('pinned sessions outlive the 7 days without entering the tree or its counts, can be opened, and are reported once unknown', async () => {
  let now = Date.UTC(2026, 11, 30)
  const old = now - 30 * 86_400_000
  const asked: string[][] = []
  const chat = (id: string, lastActivityAt: number) => ({ botName: BOT_DEV.name!, chat: { id, title: id, home: false, closed: false, lastAsked: 'x', lastActivityAt } }) as any
  const opener = fakeOpener()
  let chatsComplete = true
  const service = createBoardService({
    orca: fakeOrca(fakeStorage(), fakeHost()),
    opener,
    now: () => now,
    ttlMs: 0,
    log: () => {},
    collector: {
      async collect(pinned = []) {
        asked.push(pinned)
        return buildObservation({
          now, bots: [BOT_DEV], chats: [chat('new', now), chat('old', old)], agents: [], worktrees: WORKTREES, workers: [], pinned, chatsComplete,
        })
      },
    },
  })
  const plain = (await service.get()).snapshot
  assert.ok(!('pinned' in plain) && !('missing' in plain))

  const { snapshot } = await service.get({ pinned: ['session:old', 'session:new', 'session:gone', 'bot:bot-dev', 7] })
  assert.deepEqual(asked.at(-1), ['old', 'new', 'gone'])
  assert.deepEqual(snapshot.roots, plain.roots)
  assert.deepEqual(snapshot.stats, plain.stats)
  assert.deepEqual(snapshot.pinned!.map((node) => [node.id, node.name, node.status, node.finishedAt]), [['session:old', 'old', 'done', old]])
  assert.equal(snapshot.pinned![0].from, BOT_DEV.name)
  assert.deepEqual(snapshot.missing, ['session:gone'])
  assert.equal((await service.view({ id: 'session:old' })).ok, true)
  assert.equal(opener.calls.at(-1)!.params.chatId, 'old')

  chatsComplete = false
  assert.ok(!('missing' in (await service.get({ pinned: ['session:gone'] })).snapshot), 'an unread chat list proves nothing')
  now += 30_000
  await service.get({ pinned: ['session:new'] })
  assert.deepEqual(asked.at(-1), ['old', 'new', 'gone'], 'two windows with different pins')
  now += 50_000
  await service.get({ pinned: ['session:new'] })
  assert.deepEqual(asked.at(-1), ['new'])
  await service.get({ pinned: 'x' })
})
