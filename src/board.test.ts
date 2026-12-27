// Board tests: rebuilding from one observation, retention and ordering.
import { assert, test } from 'orca/testing'
import {
  buildBoard,
  buildSnapshot,
  createBoardMemory,
} from './board.ts'
import type { Observation, ObservedSession } from './collector.ts'
import { RETENTION_MS } from './retention.ts'
import { makeObservation, observedBot, observedSession, observedWorker } from './fixtures.ts'
import type { BoardSnapshot, BoardViewNode } from './protocol.ts'

function findNode(snapshot: BoardSnapshot, id: string): BoardViewNode | null {
  const visit = (nodes: BoardViewNode[]): BoardViewNode | null => {
    for (const node of nodes) {
      const found = node.id === id ? node : visit(node.children)
      if (found) return found
    }
    return null
  }
  return visit(snapshot.roots)
}

function mustFind(snapshot: BoardSnapshot, id: string): BoardViewNode {
  const node = findNode(snapshot, id)
  assert.ok(node, `expected ${id} on the board`)
  return node as BoardViewNode
}

/** Plays refreshes the way the service does: only the in-process memory carries over. */
function simulate() {
  const memory = createBoardMemory()
  return {
    refresh: (observation: Observation, now: number): BoardSnapshot => buildSnapshot(buildBoard(observation, now, memory), now),
  }
}

const T0 = Date.parse('2026-12-20T08:00:00Z')
const DAY = 24 * 60 * 60 * 1000

test('one observation builds Bot -> session -> worker', () => {
  const snapshot = simulate().refresh(makeObservation({
    sessions: [observedSession('sess-1')],
    workers: [observedWorker('w1', { startedAt: T0 })],
  }), T0)
  assert.equal(snapshot.roots.length, 1)
  const root = snapshot.roots[0]
  assert.equal(root.id, 'bot:bot-dev')
  assert.equal(root.kind, 'bot')
  assert.equal(root.status, 'working')
  assert.equal(root.name, '开发工程师')
  assert.equal(root.avatarColor, '#5b4bd0')
  assert.equal(root.canView, true)
  const session = root.children[0]
  assert.equal(session.id, 'session:sess-1')
  assert.equal(session.where, 'Bot 会话')
  assert.equal(session.startedAt, T0)
  assert.equal(session.finishedAt, null)
  const worker = session.children[0]
  assert.equal(worker.id, 'worker:w1')
  assert.equal(worker.agent, 'pi · gpt-5')
  assert.equal(worker.startedAt, T0)
  assert.equal(worker.canView, true)
  assert.deepEqual(snapshot.stats, {
    liveSessions: 1, runningWorkers: 1, queuedWorkers: 0, waiting: 0, waitingExternal: 0,
    today: { workers: 0, sessions: 0, workerMedianSec: null, partial: false },
  })
})

test('tasks that finished without ever being seen running are on the board', () => {
  const snapshot = simulate().refresh(makeObservation({
    sessions: [observedSession('sess-1', { status: 'done', createdAt: T0 - 9_000, activityAt: T0 - 1_000 })],
    workers: [observedWorker('w1', {
      status: 'done', createdAt: T0 - 8_000, startedAt: T0 - 8_000, finishedAt: T0 - 3_000,
    })],
  }), T0)
  assert.equal(snapshot.roots[0].status, 'done')
  const session = mustFind(snapshot, 'session:sess-1')
  assert.equal(session.status, 'done')
  assert.equal(session.canView, true)
  // Orca does not say when an unobserved turn began, so no duration is made up for it.
  assert.equal(session.durationSec, null)
  assert.equal(session.finishedAt, T0 - 1_000, 'its last activity still says when it ended')
  const worker = mustFind(snapshot, 'worker:w1')
  assert.equal(worker.status, 'done')
  assert.equal(worker.durationSec, 5)
  assert.equal(worker.finishedAt, T0 - 3_000)
  assert.equal(worker.startedAt, null)
  assert.equal(snapshot.stats.liveSessions, 0)
})

test('finished tasks stay exactly 7 days after their last activity', () => {
  const observation = makeObservation({
    sessions: [
      observedSession('edge', { status: 'done', createdAt: 1, activityAt: T0 }),
      observedSession('older', { status: 'done', createdAt: 2, activityAt: T0 - 1 }),
      observedSession('parent', { status: 'done', createdAt: 3, activityAt: T0 - DAY }),
    ],
    workers: [
      observedWorker('w-recent', { creatorSessionId: 'parent', status: 'done', startedAt: T0 - DAY, finishedAt: T0 + DAY }),
      observedWorker('w-old', { creatorSessionId: 'parent', status: 'done', startedAt: T0 - DAY, finishedAt: T0 - DAY + 1 }),
    ],
  })
  const atEdge = simulate().refresh(observation, T0 + RETENTION_MS)
  // The aged-out parent is only there to hold its recent Worker.
  assert.deepEqual(atEdge.roots[0].children.map((node) => node.id), ['session:edge', 'session:parent'])
  assert.deepEqual(mustFind(atEdge, 'session:parent').children.map((node) => node.id), ['worker:w-recent'])
  const past = simulate().refresh(observation, T0 + RETENTION_MS + 1)
  assert.equal(findNode(past, 'session:edge'), null)
  assert.ok(findNode(past, 'worker:w-recent'))
  assert.deepEqual(simulate().refresh(observation, T0 + RETENTION_MS + DAY + 1).roots, [])
})

test('activity just before the limit starts a new 7 days; expired tasks come back when active again', () => {
  const old = observedWorker('w-old', { creatorSessionId: 's', status: 'done', createdAt: T0 - 9_000, startedAt: T0 - 9_000, finishedAt: T0 })
  const at = (now: number, patch: Parameters<typeof observedSession>[1]) =>
    Object.keys(sim.refresh(makeObservation({ sessions: [observedSession('s', { createdAt: T0 - 10_000, ...patch })], workers: [old] }), now)
      .roots.flatMap((root) => root.children).reduce((ids, node) => ({ ...ids, [node.id]: 1, ...Object.fromEntries(node.children.map((c) => [c.id, 1])) }), {}))
  const sim = simulate()
  const done = (activityAt: number) => ({ status: 'done' as const, activityAt })
  assert.deepEqual(at(T0 + RETENTION_MS, done(T0)), ['session:s', 'worker:w-old'])

  // Active again one minute before the limit: it stays, and its limit moves with it.
  const again = T0 + RETENTION_MS - 60_000
  assert.deepEqual(at(T0 + RETENTION_MS + DAY, { status: 'working', activityAt: again }), ['session:s'], 'old Workers keep their own limit')
  const finished = again + 2 * DAY
  assert.deepEqual(at(finished + RETENTION_MS, done(finished)), ['session:s'])
  assert.deepEqual(at(finished + RETENTION_MS + 1, done(finished)), [])
  assert.deepEqual(at(finished + 9 * DAY, { status: 'working', activityAt: finished + 9 * DAY }), ['session:s'])
})

test('running, waiting and open-item tasks ignore the 7-day limit', () => {
  const longAgo = T0 - 30 * DAY
  const snapshot = simulate().refresh(makeObservation({
    sessions: [
      observedSession('s-run', { createdAt: longAgo, activityAt: longAgo }),
      observedSession('s-wait', { createdAt: longAgo, activityAt: longAgo, status: 'waiting', waitNote: '等待你处理' }),
      observedSession('s-item', { createdAt: longAgo, activityAt: longAgo, status: 'waiting_external', waitNote: '等待中 Item #7' }),
      observedSession('s-done', { createdAt: longAgo, activityAt: longAgo, status: 'done' }),
    ],
    workers: [observedWorker('w-run', { creatorSessionId: 's-done', startedAt: longAgo, createdAt: longAgo })],
  }), T0)
  assert.deepEqual(snapshot.roots[0].children.map((node) => [node.id, node.status]), [
    ['session:s-done', 'working'],
    ['session:s-item', 'waiting_external'],
    ['session:s-run', 'working'],
    ['session:s-wait', 'waiting'],
  ])
})

test('active to finished keeps tasks, computes durations and derives root state', () => {
  const sim = simulate()
  const worker = { startedAt: T0 - 5_000, createdAt: T0 - 5_000 }
  let snapshot = sim.refresh(makeObservation({
    sessions: [observedSession('sess-1', { activityAt: T0 })],
    workers: [observedWorker('w1', worker)],
  }), T0)
  assert.equal(mustFind(snapshot, 'worker:w1').startedAt, T0 - 5_000)

  // Agent done, worker still active: the session keeps running, timer included. The timer dates
  // from the Worker because the session cannot have started after it.
  const doneSession = observedSession('sess-1', { status: 'done', activityAt: T0 + 4_000 })
  snapshot = sim.refresh(makeObservation({ sessions: [doneSession], workers: [observedWorker('w1', worker)] }), T0 + 10_000)
  assert.equal(snapshot.roots[0].status, 'working')
  assert.equal(mustFind(snapshot, 'session:sess-1').status, 'working')
  assert.equal(mustFind(snapshot, 'session:sess-1').startedAt, T0 - 5_000)

  const finished = makeObservation({
    sessions: [observedSession('sess-1', { status: 'done', activityAt: T0 + 20_000 })],
    workers: [observedWorker('w1', { ...worker, status: 'done', finishedAt: T0 + 19_000 })],
  })
  snapshot = sim.refresh(finished, T0 + 21_000)
  assert.equal(snapshot.roots[0].status, 'done')
  const session = mustFind(snapshot, 'session:sess-1')
  assert.equal(session.status, 'done')
  assert.equal(session.durationSec, 25)
  assert.equal(session.startedAt, null)
  assert.equal(mustFind(snapshot, 'worker:w1').durationSec, 24)
  assert.equal(snapshot.stats.runningWorkers, 0)

  // The same observation later changes nothing but the timestamp.
  assert.deepEqual(sim.refresh(finished, T0 + 60_000).roots, snapshot.roots)
})

test('a running session shows the real start reported by Orca', () => {
  const snapshot = simulate().refresh(makeObservation({
    sessions: [observedSession('sess-1', { startedAt: T0 - 90_000 })],
  }), T0)
  assert.equal(mustFind(snapshot, 'session:sess-1').startedAt, T0 - 90_000)
})

test('waiting and queued statuses are preserved and count in stats', () => {
  const snapshot = simulate().refresh(makeObservation({
    sessions: [observedSession('sess-wait', { status: 'waiting', waitNote: '等待你处理' })],
    workers: [
      observedWorker('w-q', { creatorSessionId: 'sess-wait', status: 'queued', startedAt: T0 }),
      observedWorker('w-w', { creatorSessionId: 'sess-wait', status: 'waiting', waitNote: '等待你处理：审批', startedAt: T0 }),
    ],
  }), T0)
  assert.equal(snapshot.stats.waiting, 2)
  assert.equal(snapshot.stats.queuedWorkers, 1)
  assert.equal(snapshot.stats.runningWorkers, 1)
  assert.equal(mustFind(snapshot, 'session:sess-wait').status, 'waiting')
  assert.equal(mustFind(snapshot, 'worker:w-q').startedAt, null)
  assert.equal(mustFind(snapshot, 'worker:w-w').waitNote, '等待你处理：审批')
})

test('today counts tasks finished since local midnight', () => {
  const midnight = new Date(2026, 11, 20).getTime()
  const noon = midnight + DAY / 2
  const done = (id: string, startedAt: number, finishedAt: number) =>
    observedWorker(id, { creatorSessionId: 's-today', status: 'done', createdAt: startedAt, startedAt, finishedAt })
  const observation = (patch: Partial<Parameters<typeof makeObservation>[0]> = {}) => makeObservation({
    sessions: [
      observedSession('s-today', { status: 'done', createdAt: 1, activityAt: noon - 1_000 }),
      observedSession('s-yesterday', { status: 'done', createdAt: 2, activityAt: midnight - 1 }),
    ],
    workers: [
      done('w-yesterday', midnight - 9_000, midnight - 1),
      done('w-across', midnight - 10_000, midnight), // 10s, finished exactly at midnight
      done('w-long', noon - 700_000, noon - 100_000), // 600s
      done('w-unknown', noon - 5_000, noon - 5_000), // no real finish time: counted, not timed
    ],
    ...patch,
  })
  const sim = simulate()
  const expected = { workers: 3, sessions: 1, workerMedianSec: 305, partial: false }
  assert.deepEqual(sim.refresh(observation(), noon).stats.today, expected)
  assert.equal(simulate().refresh(observation({ complete: false }), noon).stats.today.partial, true)
  // The next day starts from zero.
  assert.deepEqual(simulate().refresh(observation(), midnight + DAY).stats.today, {
    workers: 0, sessions: 0, workerMedianSec: null, partial: false,
  })
  // A session that runs again is no longer finished.
  const resumed = observation({ sessions: [observedSession('s-today', { createdAt: 1, activityAt: noon })] })
  assert.equal(simulate().refresh(resumed, noon).stats.today.sessions, 0)
})

test('worker nested under parent worker; missing creator session falls back under pseudo-root', () => {
  const snapshot = simulate().refresh(makeObservation({
    workers: [
      // Listed before its parent on purpose: order in the observation must not matter.
      observedWorker('child', { startedAt: T0 - 500, creatorDispatchId: 'parent', creatorSessionId: 'parent-assignee-session' }),
      observedWorker('parent', { startedAt: T0 - 1000 }),
      observedWorker('orphan', { startedAt: T0 - 200, creatorSessionId: 'ghost-session' }),
      observedWorker('unknown', { startedAt: T0 - 100, creatorSessionId: null }),
    ],
    sessionMeta: {
      'sess-1': observedSession('sess-1', { status: 'done' }),
      'ghost-session': observedSession('ghost-session', {
        name: '缺失的会话', botId: null, botName: null, isDirect: true, where: 'workspace · 未知工作区',
      }),
    },
  }), T0)
  const parentSession = mustFind(snapshot, 'session:sess-1')
  assert.equal(parentSession.status, 'working')
  assert.deepEqual(parentSession.children.map((node) => node.id), ['worker:parent'])
  assert.deepEqual(parentSession.children[0].children.map((node) => node.id), ['worker:child'])
  assert.equal(findNode(snapshot, 'session:parent-assignee-session'), null)
  const pseudo = mustFind(snapshot, 'pseudo:workspaces')
  assert.equal(pseudo.canView, false)
  assert.deepEqual(pseudo.children.map((node) => node.name), ['缺失的会话', '会话 unknown-'])
})

test('direct workspace sessions live under the collapsible pseudo root', () => {
  const sim = simulate()
  const direct = (status: 'working' | 'done') => makeObservation({
    sessions: [observedSession('direct-1', {
      botId: null, botName: null, isDirect: true, where: 'workspace · direct-ws', name: '排查回调', status, activityAt: T0,
    })],
  })
  let snapshot = sim.refresh(direct('working'), T0)
  assert.deepEqual(snapshot.roots.map((root) => root.id), ['pseudo:workspaces'])
  assert.equal(snapshot.roots[0].name, '直接工作区（非 Bot）')
  assert.equal(snapshot.roots[0].children[0].where, 'workspace · direct-ws')
  snapshot = sim.refresh(direct('done'), T0 + 3_000)
  assert.equal(snapshot.roots[0].status, 'done')
})

test('同名工作区按 ID 分组并显示实际路径', () => {
  const sim = simulate()
  const snapshot = sim.refresh(makeObservation({
    sessions: [
      observedSession('direct-a', {
        botId: null, botName: null, isDirect: true, workspace: '项目', worktreeId: 'folder:a',
        workspacePath: 'C:\\team-a\\项目', name: 'hi', status: 'working',
      }),
      observedSession('direct-b', {
        botId: null, botName: null, isDirect: true, workspace: '项目', worktreeId: 'folder:b',
        workspacePath: 'D:\\team-b\\项目', name: 'hi', status: 'waiting', waitNote: '等你处理',
      }),
    ],
  }), T0)
  const pseudo = mustFind(snapshot, 'pseudo:workspaces')
  assert.deepEqual(pseudo.children.map((node) => [node.name, node.where]), [
    ['项目', 'C:\\team-a\\项目'], ['项目', 'D:\\team-b\\项目'],
  ])
  assert.equal(pseudo.children[0].children[0].id, 'session:direct-a')
  assert.equal(pseudo.children[1].children[0].id, 'session:direct-b')
  assert.equal(pseudo.children[1].status, 'working')
  assert.equal(snapshot.stats.waiting, 1)
})

test('session agent/model labels follow the observation and skip empty parts', () => {
  const label = (agent: string | null, model: string | null) => mustFind(simulate().refresh(makeObservation({
    sessions: [observedSession('sess-1', { agent, model })],
  }), T0), 'session:sess-1').agent
  assert.equal(label('pi', 'model-a'), 'pi · model-a')
  assert.equal(label('claude', null), 'claude')
  assert.equal(label(null, 'model-only'), 'model-only')
  assert.equal(label(null, null), null)
})

test('sessions and workers order by real createdAt regardless of status, old first', () => {
  const snapshot = simulate().refresh(makeObservation({
    sessions: [
      observedSession('new', { createdAt: T0 - 1_000 }),
      observedSession('old', { createdAt: T0 - 9_000, status: 'done', activityAt: T0 }),
      observedSession('mid', { createdAt: T0 - 5_000, status: 'waiting', waitNote: '等待你处理' }),
    ],
    workers: [
      observedWorker('w3', { creatorSessionId: 'mid', createdAt: T0 - 100 }),
      observedWorker('w1', { creatorSessionId: 'mid', createdAt: T0 - 900, startedAt: T0 - 900, status: 'done', finishedAt: T0 }),
      observedWorker('w2', { creatorSessionId: 'mid', createdAt: T0 - 500, status: 'queued' }),
      observedWorker('n2', { creatorDispatchId: 'w3', createdAt: T0 - 10 }),
      observedWorker('n1', { creatorDispatchId: 'w3', createdAt: T0 - 50, status: 'waiting', waitNote: '等待你处理' }),
    ],
  }), T0)
  assert.deepEqual(snapshot.roots[0].children.map((node) => node.id), ['session:old', 'session:mid', 'session:new'])
  assert.deepEqual(mustFind(snapshot, 'session:mid').children.map((node) => node.id), ['worker:w1', 'worker:w2', 'worker:w3'])
  assert.deepEqual(mustFind(snapshot, 'worker:w3').children.map((node) => node.id), ['worker:n1', 'worker:n2'])
})

test('直接工作区固定置顶，Bot 之间按最早后代排序且保持稳定', () => {
  const sim = simulate()
  const sessions = (status: 'working' | 'done') => makeObservation({
    sessions: [
      observedSession('dev-old', { createdAt: T0 - 5_000, status, activityAt: T0 }),
      observedSession('dev-new', { createdAt: T0 - 1_000, activityAt: T0 }),
      observedSession('qa-old', { botId: 'bot-qa', botName: '测试工程师', createdAt: T0 - 3_000, status, activityAt: T0 }),
      observedSession('direct', { botId: null, botName: null, createdAt: T0 - 4_000, status, activityAt: T0 }),
    ],
  })
  const order = ['pseudo:workspaces', 'bot:bot-dev', 'bot:bot-qa']
  assert.deepEqual(sim.refresh(sessions('working'), T0).roots.map((root) => root.id), order)
  assert.deepEqual(sim.refresh(sessions('done'), T0 + 1_000).roots.map((root) => root.id), order)
})

test('a session without a known creation time keeps its place while its activity advances', () => {
  const sim = simulate()
  const at = (activityAt: number) => makeObservation({
    sessions: [
      observedSession('unknown', { createdAt: null, activityAt }),
      observedSession('known', { createdAt: T0 + 1_000 }),
      observedSession('from-worker', { createdAt: null, activityAt }),
    ],
    workers: [observedWorker('w1', { creatorSessionId: 'from-worker', createdAt: T0 - 8_000 })],
  })
  const ids = ['session:from-worker', 'session:unknown', 'session:known']
  assert.deepEqual(sim.refresh(at(T0), T0).roots[0].children.map((node) => node.id), ids)
  assert.deepEqual(sim.refresh(at(T0 + 9_000), T0 + 9_000).roots[0].children.map((node) => node.id), ids)
})

test('active worker descendants outrank waiting_external', () => {
  const snapshot = simulate().refresh(makeObservation({
    sessions: [observedSession('sess-1', { status: 'waiting_external', waitNote: '等待中 Item #222 · 租约占用' })],
    workers: [observedWorker('w1', { startedAt: T0 })],
  }), T0)
  const session = mustFind(snapshot, 'session:sess-1')
  assert.equal(session.status, 'working')
  assert.equal(session.waitNote, null)
  assert.equal(snapshot.stats.waitingExternal, 0)
})

test('an external wait counts from its item, which never becomes the start of a run', () => {
  const hour = 3_600_000
  const show = (sim: ReturnType<typeof simulate>, overrides: Partial<ObservedSession>, now = T0) =>
    mustFind(sim.refresh(makeObservation({ sessions: [observedSession('s', overrides)] }), now), 'session:s')
  const waiting = { status: 'waiting_external' as const, activityAt: T0 - hour, startedAt: T0 - hour }
  assert.equal(show(simulate(), { ...waiting, waitingSince: T0 - 72 * hour }).startedAt, T0 - 72 * hour)
  assert.equal(show(simulate(), { ...waiting, waitingSince: null }).startedAt, T0 - hour, 'falls back to the last activity')

  const sim = simulate()
  show(sim, { ...waiting, waitingSince: T0 - 72 * hour })
  assert.equal(show(sim, { status: 'working', activityAt: T0 }).startedAt, T0 - hour)
  const done = show(sim, { status: 'done', activityAt: T0 }, T0 + 1_000)
  assert.equal(done.durationSec, 3600, 'three days of waiting are not three days of work')
})

test('only waiting tasks report their last activity; a live worker counts what its agent did', () => {
  const snapshot = simulate().refresh(makeObservation({
    sessions: [
      observedSession('wait', { status: 'waiting', activityAt: T0 - 5_000 }),
      observedSession('sess-1', { activityAt: T0 - 1_000 }),
    ],
    workers: [
      observedWorker('asks', { status: 'waiting', startedAt: T0 - 90_000, activityAt: T0 - 2_000 }),
      observedWorker('mute', { status: 'waiting', startedAt: T0 - 90_000 }),
    ],
  }), T0)
  const activity = (id: string) => mustFind(snapshot, id).activityAt
  assert.equal(activity('session:wait'), T0 - 5_000)
  assert.equal(activity('session:sess-1'), undefined, 'would change on every read and redraw the panel')
  assert.equal(activity('worker:asks'), T0 - 2_000)
  assert.equal(activity('worker:mute'), T0 - 90_000)
})

test('a worker bot unknown to the bot list still gets a root', () => {
  const snapshot = simulate().refresh(makeObservation({
    bots: [observedBot()],
    sessions: [observedSession('s', { botId: 'bot-gone', botName: '已移除的 Bot' })],
  }), T0)
  assert.equal(snapshot.roots[0].name, '已移除的 Bot')
})
