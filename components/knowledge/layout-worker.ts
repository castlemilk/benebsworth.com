import { FlatLayout, type FlatMode, type LayoutGraph } from '@/lib/knowledge/layout'

/** Runs the force layout away from the page, so the map keeps its frame rate. */

export type LayoutRequest =
  | { type: 'start'; graph: LayoutGraph }
  /** Take over from these positions and let the forces settle. */
  | { type: 'arrange'; run: number; mode: FlatMode; shown: Uint8Array; positions: Float32Array; alpha: number; atOnce: boolean }
  | { type: 'hold'; index: number; x: number; y: number }
  | { type: 'release' }
  | { type: 'stop' }
export type LayoutReply = { run: number; positions: Float32Array; settled: boolean }

let layout: FlatLayout | null = null
let run = 0
let timer: ReturnType<typeof setTimeout> | undefined
let holding = false

const send = (settled: boolean) => {
  const positions = layout!.positions.slice()
  const reply: LayoutReply = { run, positions, settled }
  postMessage(reply, { transfer: [positions.buffer] })
}
const halt = () => { clearTimeout(timer); timer = undefined }
const step = () => {
  const began = performance.now()
  layout!.tick()
  const settled = !holding && layout!.alpha < 0.02
  send(settled)
  timer = settled ? undefined : setTimeout(step, Math.max(0, 16 - (performance.now() - began)))
}

addEventListener('message', ({ data }: MessageEvent<LayoutRequest>) => {
  if (data.type === 'start') { layout = new FlatLayout(data.graph); return }
  if (!layout) return
  if (data.type === 'arrange') {
    halt()
    holding = false
    run = data.run
    layout.release()
    layout.place(data.positions)
    layout.arrange(data.mode, index => data.shown[index] === 1, data.alpha)
    if (data.atOnce) { layout.tick(200); send(true) } else step()
  } else if (data.type === 'hold') {
    holding = true
    layout.hold(data.index, data.x, data.y)
    if (!timer) step()
  } else if (data.type === 'release') {
    holding = false
    layout.release()
  } else halt()
})
