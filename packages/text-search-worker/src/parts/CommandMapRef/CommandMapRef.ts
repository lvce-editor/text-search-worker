import type { RendererWorker } from '@lvce-editor/rpc-registry'

type CommandMap = Parameters<typeof RendererWorker.initializeRendererWorkerForWorker>[0]

export const commandMapRef: CommandMap = Object.create(null)
