// The plugin's worker. Orca starts it on the panel's first request; it rebuilds the
// board from the local Orca CLI (read-only) and keeps only a Worker lineage cache in orca.storage.
import type { OrcaWorkerApi } from 'orca/worker'
import { createBoardService, type BoardService, type BoardServiceOptions } from './service.ts'
import { readPluginVersion } from './version.ts'

let service: BoardService | null = null

export type WorkerOverrides = Omit<BoardServiceOptions, 'orca'>

export function activateWith(orca: OrcaWorkerApi, overrides: WorkerOverrides = {}): BoardService {
  const active = createBoardService({ ...overrides, orca })
  service = active
  const version = readPluginVersion()
  orca.panels.handle('board.get', async (input) => ({ ...await active.get(input), version }))
  orca.panels.handle('board.view', async (input) => active.view(input))
  orca.panels.handle('board.openItem', async (input) => active.openItem(input))
  orca.panels.handle('board.botAvatar', async (input) => active.botAvatar(input))
  return active
}

export default function activate(orca: OrcaWorkerApi): void {
  activateWith(orca)
}

export function deactivate(): void {
  service?.dispose()
  service = null
}
