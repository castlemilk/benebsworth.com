import type { KnowledgeGraph, NodeKind } from '@/lib/knowledge/graph'
import type { FlatMode, LayoutGraph } from '@/lib/knowledge/layout'
import { adjacency, isHubKind, LANES, laneX, markFor, orbitLayout, type Layouts } from '@/lib/knowledge/model'
import type { LayoutReply, LayoutRequest } from './layout-worker'

export type LayoutMode = FlatMode | 'cloud'
export const ZOOM_MIN = 0.1
/** Below this the names have nothing to stand beside, so the map opens here. */
const ZOOM_OPEN = 0.2
export const ZOOM_MAX = 4

// Drawn on dark glass, so the colours come from vars on the screen itself.
const FALLBACK: Record<NodeKind, string> = {
  blog: '#6ea8ff', lab: '#4cd97a', study: '#ff9d6b', tag: '#9a9a92', concept: '#e6c34a', category: '#7d8a9a',
}
const KIND_ORDER = Object.keys(FALLBACK) as NodeKind[]
const TAU = Math.PI * 2
const FOCAL = 820
const CAMERA = 1400
const DEPTHS = 7
const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value))

type Point = { x: number; y: number }
type Box = { x0: number; y0: number; x1: number; y1: number }
type Options = {
  graph: KnowledgeGraph
  layouts: Layouts
  onSelect(id: string | null): void
  /** At most about ten times a second while the zoom is moving. */
  onZoom(zoom: number): void
  onReady(): void
}

/**
 * The map: one canvas, no React. It only paints while something moves and
 * stops its frame loop the rest of the time. Settled positions come with the
 * data. The force layout loads in a worker on the first drag or layer change.
 */
export class GraphMap {
  private readonly context: CanvasRenderingContext2D
  private readonly count: number
  private readonly ids: string[]
  private readonly index = new Map<string, number>()
  private readonly kind: Uint8Array
  private readonly hub: Uint8Array
  private readonly degree: Uint16Array
  private readonly size: Float32Array
  private readonly label: string[]
  private readonly art: (string | undefined)[]
  private readonly source: Uint16Array
  private readonly target: Uint16Array
  private readonly tone: Uint8Array
  private readonly byWeight: Uint16Array
  private readonly links: ReturnType<typeof adjacency>
  private readonly bonds: LayoutGraph['links']

  /** Where nodes are drawn, and where they are heading. */
  private readonly at: Float32Array
  private goal: Float32Array
  private readonly homes: { drift: Float32Array; lanes?: Float32Array }
  private cloud?: Float32Array
  private rings: number[] = []
  /** How far the cloud reaches, strays aside. */
  private ball = 1

  private shown: Uint8Array
  private mode: LayoutMode = 'drift'
  private selected = -1
  private hovered = -1
  private lit: Set<number> | null = null
  private path: number[] = []

  private readonly view = { x: 0, y: 0, zoom: 1 }
  private zoomGoal = 1
  private anchor: Point | null = null
  private flight: { x: number; y: number; zoom: number } | null = null
  private readonly turn = { yaw: -0.5, pitch: 0.24 }
  private turnGoal: { yaw: number; pitch: number } | null = null
  private readonly spin = { yaw: 0, pitch: 0 }
  private readonly projected: Float32Array
  private readonly order: Uint16Array

  private width = 0
  private height = 0
  private ratio = 1
  private frame = 0
  private last = 0
  private awake = 0
  private touched = 0
  private zoomTold = 0
  private onScreen = true
  private ready = false
  private paused = false
  private cost = 6
  private adapted = 0

  private readonly palette: { kind: string[]; ink: string; dim: string }
  private readonly sprites = new Map<number, HTMLCanvasElement | null>()
  private readonly widths = new Map<string, number>()
  private readonly font: string

  private worker: Worker | null = null
  private run = 0
  private readonly pointers = new Map<number, Point>()
  private pinch: { distance: number; zoom: number } | null = null
  private dragged = -1
  private pan: { px: number; py: number; x: number; y: number } | null = null
  private moved = 0
  private readonly motion = window.matchMedia('(prefers-reduced-motion: reduce)')
  private readonly events = new AbortController()
  private readonly observers: { disconnect(): void }[] = []

  constructor(private readonly canvas: HTMLCanvasElement, private readonly screen: HTMLElement, private readonly options: Options) {
    this.context = canvas.getContext('2d')!
    const { nodes, edges } = options.graph
    this.count = nodes.length
    this.ids = nodes.map(node => node.id)
    nodes.forEach((node, i) => this.index.set(node.id, i))
    this.kind = Uint8Array.from(nodes, node => KIND_ORDER.indexOf(node.kind))
    this.hub = Uint8Array.from(nodes, node => Number(isHubKind(node.kind)))
    this.label = nodes.map(node => node.label.length > 38 ? `${node.label.slice(0, 37)}…` : node.label)
    this.art = nodes.map(node => node.art && markFor(node.art))
    this.source = Uint16Array.from(edges, edge => this.index.get(edge.source)!)
    this.target = Uint16Array.from(edges, edge => this.index.get(edge.target)!)
    this.tone = Uint8Array.from(edges, edge => edge.kind === 'category' ? 0 : edge.kind === 'concept' ? 1 : 2)
    this.degree = new Uint16Array(this.count)
    edges.forEach((_, i) => { this.degree[this.source[i]]++; this.degree[this.target[i]]++ })
    this.size = Float32Array.from(nodes, (_, i) => this.hub[i] ? Math.min(5 + this.degree[i] * 0.55, 15) : Math.min(3 + this.degree[i] * 0.65, 9))
    this.byWeight = Uint16Array.from(nodes.keys()).sort((a, b) => this.hub[b] - this.hub[a] || this.degree[b] - this.degree[a])
    this.links = adjacency(edges)
    this.bonds = edges.map((edge, i) => ({ source: this.source[i], target: this.target[i], kind: edge.kind }))

    this.homes = { drift: Float32Array.from(options.layouts.drift) }
    this.goal = this.homes.drift
    this.at = this.homes.drift.slice()
    this.setLayouts(options.layouts)
    this.shown = new Uint8Array(this.count).fill(1)
    this.projected = new Float32Array(this.count * 4)
    this.order = Uint16Array.from({ length: this.count }, (_, i) => i)

    const style = getComputedStyle(screen)
    const read = (name: string, fallback: string) => style.getPropertyValue(name).trim() || fallback
    this.palette = {
      kind: KIND_ORDER.map(kind => read(`--kg-${kind}`, FALLBACK[kind])),
      ink: read('--kg-ink', '#f2f2ee'), dim: read('--kg-dim', '#8f8f87'),
    }
    this.font = `${style.fontFamily || 'monospace'}`

    this.listen()
    this.resize()
    this.frameAll(true)
    this.wake(400)
  }

  destroy() {
    cancelAnimationFrame(this.frame)
    this.events.abort()
    for (const observer of this.observers) observer.disconnect()
    this.worker?.terminate()
  }

  // ── What the console asks for ──────────────────────────────────────────

  setLayouts({ lanes, cloud }: Layouts) {
    if (lanes) this.homes.lanes ??= Float32Array.from(lanes)
    if (cloud && !this.cloud) {
      this.cloud = Float32Array.from(cloud)
      const reaches = Float32Array.from({ length: this.count }, (_, i) => Math.hypot(cloud[i * 3], cloud[i * 3 + 1], cloud[i * 3 + 2])).sort()
      this.ball = Math.max(1, reaches[Math.floor(this.count * 0.95)])
    }
    if (this.mode === 'lanes' && this.homes.lanes) this.goal = this.homes.lanes
    if (this.mode !== 'drift') this.wake()
  }

  setKinds(kinds: ReadonlySet<NodeKind>) {
    const next = Uint8Array.from(this.kind, kind => Number(kinds.has(KIND_ORDER[kind])))
    if (next.every((value, i) => value === this.shown[i])) return
    this.shown = next
    this.light()
    if (this.mode === 'orbit') this.arrangeOrbit()
    else if (this.mode !== 'cloud') this.settle(0.4)
    this.wake(1200)
  }

  setMode(mode: LayoutMode) {
    if (mode === this.mode) return
    this.halt()
    this.mode = mode
    this.anchor = null
    if (mode === 'cloud') {
      this.flight = null
      if (this.zoomGoal < 0.85) this.zoomGoal = 1
      this.touched = performance.now()
      this.faceSelection()
    } else if (mode === 'orbit') this.arrangeOrbit()
    else {
      this.goal = this.homes[mode] ?? this.homes.drift
      this.frameAll()
      if (this.shown.includes(0)) this.settle(0.4)
    }
    this.wake(1200)
  }

  select(id: string | null) {
    const next = id === null ? -1 : this.index.get(id) ?? -1
    if (next === this.selected) return
    this.selected = next
    this.light()
    if (this.mode === 'orbit') this.arrangeOrbit()
    else if (next >= 0) {
      if (this.mode === 'cloud') this.faceSelection()
      else this.flyTo(this.goal[next * 2], this.goal[next * 2 + 1], Math.max(this.view.zoom, 1.5))
    }
    this.wake()
  }

  /** Light a route through the map and bring all of it into view. */
  setPath(ids: readonly string[]) {
    this.path = ids.map(id => this.index.get(id) ?? -1).filter(i => i >= 0)
    this.light()
    if (this.path.length > 1 && this.mode !== 'cloud') this.frameNodes(this.path, 90, 2.2)
    this.wake()
  }

  setPaused(paused: boolean) {
    this.paused = paused
    if (paused) this.halt()
    else if (this.mode === 'orbit') this.arrangeOrbit()
    else if (this.mode !== 'cloud') this.settle(0.3)
    this.touched = performance.now()
    this.wake()
  }

  panBy(dx: number, dy: number) {
    this.flight = null
    this.turnGoal = null
    if (this.mode === 'cloud') {
      this.turn.yaw += dx * 0.006
      this.turn.pitch = clamp(this.turn.pitch + dy * 0.006, -1.3, 1.3)
    } else {
      this.view.x += dx
      this.view.y += dy
    }
    this.touched = performance.now()
    this.wake()
  }

  zoomTo(zoom: number) {
    this.flight = null
    this.anchor = null
    this.zoomGoal = clamp(zoom, ZOOM_MIN, ZOOM_MAX)
    this.wake()
  }
  zoomBy(factor: number) { this.zoomTo(this.zoomGoal * factor) }

  fit() {
    if (this.mode === 'cloud') this.zoomTo(1)
    else this.frameAll()
  }

  reset() {
    this.turn.yaw = -0.5
    this.turn.pitch = 0.24
    this.spin.yaw = this.spin.pitch = 0
    this.turnGoal = null
    if (this.mode === 'cloud') this.zoomTo(1)
    else this.flyTo(0, 0, 1)
  }

  // ── Camera ─────────────────────────────────────────────────────────────

  private get still() { return this.motion.matches }

  private flyTo(x: number, y: number, zoom: number) {
    this.anchor = null
    this.zoomGoal = zoom
    this.flight = { x: -x * zoom, y: -y * zoom, zoom }
    this.wake()
  }

  private frameAll(atOnce = false) {
    const visible: number[] = []
    for (let i = 0; i < this.count; i++) if (this.shown[i]) visible.push(i)
    this.frameNodes(visible, 28, ZOOM_MAX, atOnce, atOnce ? ZOOM_OPEN : ZOOM_MIN)
  }

  /** The middle 98% of each axis: a few strays shouldn't shrink the map. */
  private frameNodes(nodes: number[], margin: number, most: number, atOnce = false, least = ZOOM_MIN) {
    if (!nodes.length || !this.width) return
    const range = (axis: 0 | 1) => {
      const values = Float32Array.from(nodes, i => this.goal[i * 2 + axis]).sort()
      const at = (share: number) => values[Math.min(values.length - 1, Math.floor(share * values.length))]
      return nodes.length > 100 ? [at(0.01), at(0.99)] : [values[0], values[values.length - 1]]
    }
    const [x0, x1] = range(0)
    const [y0, y1] = range(1)
    const zoom = clamp(Math.min((this.width - margin * 2) / (x1 - x0 + 1), (this.height - margin * 2) / (y1 - y0 + 1)), least, most)
    this.flyTo((x0 + x1) / 2, (y0 + y1) / 2, zoom)
    if (atOnce) this.land()
  }

  private land() {
    if (!this.flight) return
    Object.assign(this.view, this.flight)
    this.flight = null
    this.tellZoom(true)
  }

  private tellZoom(now = false) {
    const time = performance.now()
    if (!now && time - this.zoomTold < 100) return
    this.zoomTold = time
    this.options.onZoom(this.view.zoom)
  }

  private faceSelection() {
    if (this.selected < 0 || !this.cloud) return
    const i = this.selected * 3
    const [x, y, z] = [this.cloud[i], this.cloud[i + 1], this.cloud[i + 2]]
    this.turnGoal = { yaw: Math.PI - Math.atan2(x, z), pitch: -Math.atan2(y, Math.max(1, Math.hypot(x, z))) }
  }

  // ── Layout ─────────────────────────────────────────────────────────────

  private arrangeOrbit() {
    if (this.selected < 0) {
      this.rings = []
      this.goal = this.homes.drift
      return
    }
    const { positions, rings } = orbitLayout(this.ids, this.links, this.ids[this.selected], i => this.shown[i] === 1)
    this.goal = positions
    this.rings = rings
    const zoom = clamp(Math.min(this.width, this.height) / (rings[0] * 2 + 120), ZOOM_MIN, 1.6)
    this.flyTo(0, 0, zoom)
  }

  private ask(request: LayoutRequest) {
    if (!this.worker) {
      if (typeof Worker === 'undefined') return
      this.worker = new Worker(new URL('./layout-worker.ts', import.meta.url), { type: 'module' })
      this.worker.onmessage = ({ data }: MessageEvent<LayoutReply>) => {
        if (data.run !== this.run || this.mode === 'cloud') return
        const { positions } = data
        // The pointer owns the node it holds.
        if (this.dragged >= 0) for (const axis of [0, 1]) positions[this.dragged * 2 + axis] = this.goal[this.dragged * 2 + axis]
        this.goal = positions
        if (this.mode !== 'orbit') this.homes[this.mode] = positions
        this.wake(data.settled ? 500 : 300)
      }
      const graph: LayoutGraph = {
        kinds: Array.from(this.kind, kind => KIND_ORDER[kind]), art: this.art.map(Boolean), links: this.bonds,
      }
      this.worker.postMessage({ type: 'start', graph } satisfies LayoutRequest)
    }
    this.worker.postMessage(request)
  }

  /** Let the forces rebalance what's visible. */
  private settle(alpha: number) {
    if (this.mode === 'cloud') return
    this.ask({
      type: 'arrange', run: ++this.run, mode: this.mode, shown: this.shown, positions: Float32Array.from(this.goal),
      alpha, atOnce: this.still || this.paused,
    })
  }

  private halt() {
    this.run++
    this.worker?.postMessage({ type: 'stop' } satisfies LayoutRequest)
  }

  // ── Frames ─────────────────────────────────────────────────────────────

  private wake(ms = 700) {
    this.awake = Math.max(this.awake, performance.now() + ms)
    if (!this.frame && this.onScreen) {
      this.last = performance.now()
      this.frame = requestAnimationFrame(this.step)
    }
  }

  private readonly step = (now: number) => {
    this.frame = 0
    const elapsed = clamp(now - this.last, 0, 64)
    this.last = now
    const began = performance.now()
    const moving = this.advance(elapsed, began)
    this.paint()
    this.adapt(performance.now() - began, began)
    if (!this.ready) { this.ready = true; this.options.onReady() }
    if (this.onScreen && (moving || began < this.awake || this.pointers.size)) this.frame = requestAnimationFrame(this.step)
    else this.tellZoom(true)
  }

  /** Slow frames lower the canvas resolution a step, quick ones restore it. */
  private adapt(cost: number, now: number) {
    this.cost += (cost - this.cost) * 0.08
    if (now - this.adapted < 2500) return
    const most = Math.min(window.devicePixelRatio || 1, 2)
    const want = this.cost > 14 ? Math.max(1, this.ratio - 0.25) : this.cost < 6 ? Math.min(most, this.ratio + 0.25) : this.ratio
    if (want === this.ratio) return
    this.adapted = now
    this.ratio = want
    this.resize()
  }

  private advance(elapsed: number, now: number): boolean {
    const still = this.still
    // The same easing whatever the display's refresh rate.
    const ease = (rate: number) => still ? 1 : 1 - Math.exp(-elapsed * rate)
    const { view, turn, spin } = this
    let moving = false

    if (this.flight) {
      const k = ease(0.0105)
      view.x += (this.flight.x - view.x) * k
      view.y += (this.flight.y - view.y) * k
      view.zoom += (this.flight.zoom - view.zoom) * k
      if (Math.abs(this.flight.x - view.x) < 0.5 && Math.abs(this.flight.y - view.y) < 0.5 && Math.abs(this.flight.zoom - view.zoom) < 0.004) this.land()
      else { moving = true; this.tellZoom() }
    } else if (view.zoom !== this.zoomGoal) {
      const before = view.zoom
      const next = before + (this.zoomGoal - before) * ease(0.0135)
      view.zoom = Math.abs(this.zoomGoal - next) < 0.002 ? this.zoomGoal : next
      if (this.mode !== 'cloud') {
        // The point under the pointer or between the fingers stays put.
        const { x, y } = this.anchor ?? { x: 0, y: 0 }
        const scale = view.zoom / before
        view.x = x - (x - view.x) * scale
        view.y = y - (y - view.y) * scale
      }
      moving = true
      this.tellZoom(view.zoom === this.zoomGoal)
    }

    if (this.mode === 'cloud') {
      const target = this.turnGoal
      if (target) {
        const k = ease(0.009)
        const dy = Math.atan2(Math.sin(target.yaw - turn.yaw), Math.cos(target.yaw - turn.yaw))
        turn.yaw += dy * k
        turn.pitch += (target.pitch - turn.pitch) * k
        if (Math.abs(dy) < 0.004 && Math.abs(target.pitch - turn.pitch) < 0.004) this.turnGoal = null
        moving = true
      } else if (!this.pointers.size) {
        if (Math.abs(spin.yaw) + Math.abs(spin.pitch) > 0.0001) {
          turn.yaw += spin.yaw
          turn.pitch = clamp(turn.pitch + spin.pitch, -1.3, 1.3)
          const drag = Math.exp(-elapsed * 0.0063)
          spin.yaw *= drag
          spin.pitch *= drag
          moving = true
        }
        // The slow turn fades back in after a moment of stillness.
        if (!still && !this.paused) {
          turn.yaw += 0.0001 * elapsed * clamp((now - this.touched - 1400) / 1500, 0, 1)
          moving = true
        }
      }
      return moving
    }

    const { at, goal } = this
    const k = ease(0.012)
    let farthest = 0
    for (let i = 0; i < at.length; i++) {
      const gap = goal[i] - at[i]
      if (gap === 0) continue
      at[i] += gap * k
      farthest = Math.max(farthest, Math.abs(gap))
    }
    if (farthest > 0.05) moving = true
    else if (farthest) at.set(goal)
    return moving
  }

  private light() {
    const focus = this.selected >= 0 && this.shown[this.selected] ? this.selected : this.hovered
    if (this.path.length > 1) this.lit = new Set(this.path)
    else if (focus < 0) this.lit = null
    else {
      this.lit = new Set([focus])
      for (const id of this.links.get(this.ids[focus])?.keys() ?? []) this.lit.add(this.index.get(id)!)
    }
  }

  /** A link is bright when it touches the chosen item, or lies on the route. */
  private isBright(source: number, target: number) {
    if (this.path.length > 1) {
      const step = this.path.indexOf(source)
      return step >= 0 && (this.path[step + 1] === target || this.path[step - 1] === target)
    }
    return source === this.selected || target === this.selected || source === this.hovered || target === this.hovered
  }

  private paint() {
    const { context } = this
    context.setTransform(this.ratio, 0, 0, this.ratio, 0, 0)
    context.clearRect(0, 0, this.width, this.height)
    context.globalAlpha = 1
    if (this.mode === 'cloud' && this.cloud) this.paintCloud(this.cloud)
    else this.paintFlat()
    context.globalAlpha = 1
  }

  private paintFlat() {
    const { context: c, view, width, height, at, palette, lit } = this
    const { zoom } = view
    const ox = width / 2 + view.x
    const oy = height / 2 + view.y

    if (this.mode === 'lanes') {
      const crowded = (laneX(LANES[1]) - laneX(LANES[0])) * zoom < 70
      c.lineWidth = 1
      c.font = `500 11px ${this.font}`
      c.textAlign = 'center'
      for (const kind of LANES) {
        const k = KIND_ORDER.indexOf(kind)
        const x = laneX(kind) * zoom + ox
        c.strokeStyle = palette.ink
        c.globalAlpha = 0.12
        c.setLineDash([4, 6])
        c.beginPath(); c.moveTo(x, 36); c.lineTo(x, height); c.stroke()
        c.globalAlpha = 0.9
        c.fillStyle = palette.kind[k]
        c.fillText(kind.toUpperCase(), x, 16 + (crowded && LANES.indexOf(kind) % 2 ? 13 : 0))
      }
      c.setLineDash([])
      c.textAlign = 'left'
    }
    if (this.mode === 'orbit' && this.selected >= 0) {
      c.setLineDash([3, 6])
      c.strokeStyle = palette.dim
      c.globalAlpha = 0.45
      c.lineWidth = 1
      for (const ring of this.rings) { c.beginPath(); c.arc(ox, oy, ring * zoom, 0, TAU); c.stroke() }
      c.setLineDash([])
    }

    // Quiet links share one stroke per kind. A curve stays inside the box its
    // ends make, so a pair beyond the same edge can't be seen.
    const curved = zoom > 0.42
    const bright: number[] = []
    const styles: [string, number][] = [[palette.ink, 0.07], [palette.kind[4], 0.32], [palette.ink, 0.16]]
    c.lineWidth = Math.min(1, 0.5 + zoom * 0.3)
    const draw = (edge: number) => {
      const s = this.source[edge] * 2
      const t = this.target[edge] * 2
      const x0 = at[s] * zoom + ox, y0 = at[s + 1] * zoom + oy
      const x1 = at[t] * zoom + ox, y1 = at[t + 1] * zoom + oy
      if ((x0 < 0 && x1 < 0) || (x0 > width && x1 > width) || (y0 < 0 && y1 < 0) || (y0 > height && y1 > height)) return
      c.moveTo(x0, y0)
      if (curved) { const mid = (x0 + x1) / 2; c.bezierCurveTo(mid, y0, mid, y1, x1, y1) } else c.lineTo(x1, y1)
    }
    styles.forEach(([style, alpha], tone) => {
      c.strokeStyle = style
      // The rings already say how far away everything is.
      c.globalAlpha = lit ? alpha * (this.mode === 'orbit' ? 0.25 : 0.5) : alpha
      c.beginPath()
      for (let i = 0; i < this.source.length; i++) {
        if (this.tone[i] !== tone || !this.shown[this.source[i]] || !this.shown[this.target[i]]) continue
        if (lit && this.isBright(this.source[i], this.target[i])) bright.push(i)
        else draw(i)
      }
      c.stroke()
    })
    c.globalAlpha = 0.85
    c.lineWidth = this.path.length > 1 ? 2.5 : 1.5
    for (const tone of [0, 1, 2]) {
      c.strokeStyle = tone === 1 ? palette.kind[4] : palette.ink
      c.beginPath()
      for (const i of bright) if (this.tone[i] === tone) draw(i)
      c.stroke()
    }

    // Plain markers share a path per colour. Artwork is drawn one by one.
    const plain: number[][][] = [KIND_ORDER.map(() => []), KIND_ORDER.map(() => [])]
    const pictures: number[] = []
    for (let i = 0; i < this.count; i++) {
      if (!this.shown[i]) continue
      const x = at[i * 2] * zoom + ox
      const y = at[i * 2 + 1] * zoom + oy
      const reach = this.size[i] * 1.7 * zoom + 12
      if (x < -reach || x > width + reach || y < -reach || y > height + reach) continue
      const quiet = lit && !lit.has(i) ? 0 : 1
      if (this.art[i] && this.size[i] * zoom * 3 >= 7 && this.sprite(i)) pictures.push(i)
      else plain[quiet][this.kind[i]].push(i)
    }
    plain.forEach((kinds, loud) => kinds.forEach((nodes, kind) => {
      if (!nodes.length) return
      c.fillStyle = palette.kind[kind]
      const hub = isHubKind(KIND_ORDER[kind])
      const mark = (scale: number, alpha: number) => {
        c.globalAlpha = loud ? alpha : alpha * 0.18
        c.beginPath()
        for (const i of nodes) {
          const x = at[i * 2] * zoom + ox
          const y = at[i * 2 + 1] * zoom + oy
          const r = Math.max(1.2, this.size[i] * zoom * scale)
          if (hub) { c.moveTo(x + r, y); c.arc(x, y, r, 0, TAU) } else c.rect(x - r, y - r, r * 2, r * 2)
        }
        c.fill()
      }
      if (hub && zoom > 0.5) { mark(1, 0.3); mark(0.62, 1) } else mark(hub ? 0.8 : 0.9, 1)
    }))
    for (const i of pictures) {
      const d = this.size[i] * 3 * zoom
      c.globalAlpha = lit && !lit.has(i) ? 0.18 : 1
      c.drawImage(this.sprite(i)!, at[i * 2] * zoom + ox - d / 2, at[i * 2 + 1] * zoom + oy - d / 2, d, d)
    }
    for (const i of this.focused()) this.ring(i, at[i * 2] * zoom + ox, at[i * 2 + 1] * zoom + oy, Math.max(4, this.size[i] * zoom), true)

    // Names keep one readable size at every zoom. The busiest topics claim
    // room first, so moving closer brings in the quieter ones.
    const taken: Box[] = []
    const room = clamp((width * height) / 9000, 12, 80)
    c.textBaseline = 'middle'
    const named = new Set<number>()
    const name = (i: number, strong: boolean) => {
      if (named.has(i)) return
      named.add(i)
      const x = at[i * 2] * zoom + ox
      const y = at[i * 2 + 1] * zoom + oy
      if (x < 0 || x > width || y < 0 || y > height) return
      this.name(i, x, y, Math.max(3, this.size[i] * zoom * (this.art[i] ? 1.5 : 1)), strong, 1, taken)
    }
    for (const i of this.focused()) name(i, true)
    if (this.path.length > 1) for (const i of this.path) name(i, true)
    else if (lit) for (const i of [...lit].sort((a, b) => this.degree[b] - this.degree[a])) name(i, false)
    if (!lit) for (const i of this.byWeight) {
      if (taken.length >= room) break
      if (this.shown[i] && (this.hub[i] || zoom > 1.1)) name(i, false)
    }
  }

  /** The chosen and pointed-at items, once each. */
  private focused(): number[] {
    return [...new Set([this.selected, this.hovered])].filter(i => i >= 0 && this.shown[i])
  }

  private ring(i: number, x: number, y: number, r: number, ticks: boolean) {
    const { context: c } = this
    c.globalAlpha = 1
    c.strokeStyle = this.palette.kind[this.kind[i]]
    c.lineWidth = 1.6
    c.beginPath(); c.arc(x, y, r + 5, 0, TAU); c.stroke()
    if (!ticks) return
    c.beginPath()
    for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
      c.moveTo(x + dx * (r + 8), y + dy * (r + 8))
      c.lineTo(x + dx * (r + 13), y + dy * (r + 13))
    }
    c.stroke()
  }

  /** Write a name beside its node, or under it for one that must be named. */
  private name(i: number, x: number, y: number, gap: number, strong: boolean, alpha: number, taken: Box[]) {
    const { context: c, width, height, palette } = this
    const font = `${strong ? 600 : this.hub[i] ? 500 : 400} ${strong ? 12 : 11}px ${this.font}`
    c.font = font
    const key = font + this.label[i]
    let length = this.widths.get(key)
    if (length === undefined) this.widths.set(key, length = c.measureText(this.label[i]).width)
    const beside = clamp(y, 9, height - 9)
    const spots = [[x + gap + 5, beside], [x - gap - 5 - length, beside]]
    if (strong) spots.push([clamp(x - length / 2, 4, Math.max(4, width - 4 - length)), y + gap + 18 < height - 9 ? y + gap + 18 : y - gap - 18])
    for (const [left, top] of spots) {
      if (left < 4 || (left + length > width - 4 && left > 4)) continue
      const box = { x0: left - 3, y0: top - 7, x1: left + length + 3, y1: top + 7 }
      if (taken.some(other => box.x0 < other.x1 && box.x1 > other.x0 && box.y0 < other.y1 && box.y1 > other.y0)) continue
      taken.push(box)
      c.globalAlpha = alpha
      c.lineWidth = 3
      c.lineJoin = 'round'
      c.strokeStyle = 'rgb(10 10 10 / 0.9)'
      c.strokeText(this.label[i], left, top)
      c.fillStyle = strong ? palette.ink : palette.dim
      c.fillText(this.label[i], left, top)
      return
    }
  }

  /** The graph as a ball: turn it, divide by depth, paint far to near. */
  private paintCloud(cloud: Float32Array) {
    const { context: c, width, height, projected, palette, lit, order } = this
    const cy = Math.cos(this.turn.yaw), sy = Math.sin(this.turn.yaw)
    const cp = Math.cos(this.turn.pitch), sp = Math.sin(this.turn.pitch)
    // At a zoom of 1 the ball fills the glass, whatever its size.
    const reach = clamp(Math.min(width, height * 1.08) / 2 / (this.ball * FOCAL / CAMERA), 0.2, 1.5)
    let near = Infinity
    let far = -Infinity
    for (let i = 0; i < this.count; i++) {
      const x = cloud[i * 3], y = cloud[i * 3 + 1], z = cloud[i * 3 + 2]
      const depth = Math.max(60, y * sp + (-x * sy + z * cy) * cp + CAMERA)
      const scale = (FOCAL / depth) * this.view.zoom * reach
      projected[i * 4] = width / 2 + (x * cy + z * sy) * scale
      projected[i * 4 + 1] = height / 2 + (y * cp - (-x * sy + z * cy) * sp) * scale
      projected[i * 4 + 2] = scale
      projected[i * 4 + 3] = depth
      if (!this.shown[i]) continue
      near = Math.min(near, depth)
      far = Math.max(far, depth)
    }
    const span = Math.max(1, far - near)
    const fade = (i: number) => Math.max(0.14, 1 - ((projected[i * 4 + 3] - near) / span) * 0.86)

    // Links group into a few depths, which is a dozen strokes, not thousands.
    const bands: number[][] = Array.from({ length: DEPTHS * 2 }, () => [])
    const bright: number[] = []
    for (let i = 0; i < this.source.length; i++) {
      const s = this.source[i], t = this.target[i]
      if (!this.shown[s] || !this.shown[t]) continue
      if (lit && this.isBright(s, t)) { bright.push(i); continue }
      const band = clamp(Math.round((fade(s) + fade(t)) / 2 * (DEPTHS - 1)), 0, DEPTHS - 1)
      bands[band + (this.tone[i] === 1 ? DEPTHS : 0)].push(i)
    }
    const stroke = (edges: number[]) => {
      c.beginPath()
      for (const i of edges) {
        const s = this.source[i] * 4, t = this.target[i] * 4
        c.moveTo(projected[s], projected[s + 1])
        c.lineTo(projected[t], projected[t + 1])
      }
      c.stroke()
    }
    c.lineWidth = 0.7
    bands.forEach((edges, i) => {
      if (!edges.length) return
      const concept = i >= DEPTHS
      c.strokeStyle = concept ? palette.kind[4] : palette.ink
      c.globalAlpha = (concept ? 0.3 : 0.14) * ((i % DEPTHS) / (DEPTHS - 1)) * (lit ? 0.5 : 1)
      stroke(edges)
    })
    c.globalAlpha = 0.85
    c.lineWidth = this.path.length > 1 ? 2.5 : 1.5
    c.strokeStyle = palette.ink
    stroke(bright)

    order.sort((a, b) => projected[b * 4 + 3] - projected[a * 4 + 3])
    for (const i of order) {
      if (!this.shown[i]) continue
      const x = projected[i * 4], y = projected[i * 4 + 1]
      const r = Math.max(1.1, this.size[i] * projected[i * 4 + 2])
      if (x < -r * 2 || x > width + r * 2 || y < -r * 2 || y > height + r * 2) continue
      const alpha = fade(i) * (lit && !lit.has(i) ? 0.12 : 1)
      c.globalAlpha = alpha
      const sprite = this.art[i] && r * 3 >= 6 ? this.sprite(i) : null
      if (sprite) c.drawImage(sprite, x - r * 1.5, y - r * 1.5, r * 3, r * 3)
      else {
        c.fillStyle = palette.kind[this.kind[i]]
        if (!this.hub[i]) c.fillRect(x - r * 0.9, y - r * 0.9, r * 1.8, r * 1.8)
        else {
          c.beginPath(); c.arc(x, y, r * (r > 3 ? 0.62 : 0.9), 0, TAU); c.fill()
          if (r > 3) { c.globalAlpha = alpha * 0.3; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill() }
        }
      }
    }
    const focused = this.focused()
    for (const i of focused) this.ring(i, projected[i * 4], projected[i * 4 + 1], Math.max(3, this.size[i] * projected[i * 4 + 2]), false)

    const taken: Box[] = []
    const room = clamp(Math.round(width / 22), 14, 48)
    c.textBaseline = 'middle'
    const named = new Set<number>()
    const name = (i: number, strong: boolean) => {
      if (named.has(i)) return
      named.add(i)
      this.name(i, projected[i * 4], projected[i * 4 + 1], Math.max(3, this.size[i] * projected[i * 4 + 2]), strong, Math.min(1, fade(i) + 0.15), taken)
    }
    for (const i of focused) name(i, true)
    if (lit) for (const i of lit) name(i, this.path.length > 1)
    else for (const i of this.byWeight) {
      if (taken.length >= room || !this.hub[i]) break
      if (this.shown[i] && projected[i * 4 + 3] < near + span * 0.4) name(i, false)
    }
  }

  /** A round engraving, prepared once. Asked for the first time it's big enough to see. */
  private sprite(i: number): HTMLCanvasElement | null {
    const known = this.sprites.get(i)
    if (known !== undefined) return known
    this.sprites.set(i, null)
    if (!this.ready) { this.sprites.delete(i); return null }
    const image = new Image()
    image.decoding = 'async'
    image.onload = () => {
      const size = 88
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = size
      const c = canvas.getContext('2d')
      if (!c) return
      const middle = size / 2
      c.beginPath(); c.arc(middle, middle, middle - 2, 0, TAU)
      c.save(); c.clip(); c.drawImage(image, 0, 0, size, size); c.restore()
      c.strokeStyle = this.palette.kind[this.kind[i]]
      c.lineWidth = 3
      c.stroke()
      this.sprites.set(i, canvas)
      this.wake(300)
    }
    image.src = this.art[i]!
    return null
  }

  private resize() {
    const box = this.screen.getBoundingClientRect()
    const first = !this.width
    this.width = box.width
    this.height = box.height
    if (first) this.ratio = Math.min(window.devicePixelRatio || 1, 2)
    this.canvas.width = Math.round(box.width * this.ratio)
    this.canvas.height = Math.round(box.height * this.ratio)
    this.wake(100)
  }

  // ── Pointer ────────────────────────────────────────────────────────────

  private local(event: { clientX: number; clientY: number }): Point {
    const box = this.canvas.getBoundingClientRect()
    return { x: event.clientX - box.left, y: event.clientY - box.top }
  }
  private world(point: Point): Point {
    return { x: (point.x - this.width / 2 - this.view.x) / this.view.zoom, y: (point.y - this.height / 2 - this.view.y) / this.view.zoom }
  }

  /** The nearest node within a finger's or a pointer's reach. */
  private find(point: Point, slack: number) {
    let best = -1
    let least = Infinity
    const flat = this.mode !== 'cloud'
    for (let i = 0; i < this.count; i++) {
      if (!this.shown[i]) continue
      const scale = flat ? this.view.zoom : this.projected[i * 4 + 2]
      const x = flat ? this.at[i * 2] * scale + this.width / 2 + this.view.x : this.projected[i * 4]
      const y = flat ? this.at[i * 2 + 1] * scale + this.height / 2 + this.view.y : this.projected[i * 4 + 1]
      const gap = Math.hypot(x - point.x, y - point.y) - this.size[i] * scale
      if (gap < slack && gap < least) { best = i; least = gap }
    }
    return best
  }

  private hover(i: number) {
    if (i === this.hovered) return
    this.hovered = i
    this.canvas.style.cursor = i >= 0 ? 'pointer' : 'grab'
    this.light()
    this.wake(200)
  }

  private listen() {
    const { canvas } = this
    const { signal } = this.events
    const on = <K extends keyof HTMLElementEventMap>(type: K, handler: (event: HTMLElementEventMap[K]) => void, passive = true) =>
      canvas.addEventListener(type, handler, { signal, passive })

    on('pointerdown', event => {
      this.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
      this.touched = performance.now()
      this.wake()
      this.moved = 0
      if (this.pointers.size === 2) {
        const [a, b] = [...this.pointers.values()]
        this.pinch = { distance: Math.max(8, Math.hypot(a.x - b.x, a.y - b.y)), zoom: this.zoomGoal }
        this.moved = 99 // two fingers never count as a tap
        this.drop()
        this.pan = null
        return
      }
      if (this.pointers.size > 2) return
      canvas.setPointerCapture(event.pointerId)
      this.flight = this.turnGoal = null
      this.spin.yaw = this.spin.pitch = 0
      const hit = this.mode === 'cloud' ? -1 : this.find(this.local(event), event.pointerType === 'mouse' ? 6 : 12)
      if (hit >= 0) this.dragged = hit
      else this.startPan(event.clientX, event.clientY)
    })

    on('pointermove', event => {
      const before = this.pointers.get(event.pointerId)
      if (!before) {
        if (event.pointerType === 'mouse') this.hover(this.find(this.local(event), 8))
        return
      }
      const dx = event.clientX - before.x
      const dy = event.clientY - before.y
      this.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
      this.touched = performance.now()
      this.wake()
      if (this.pinch && this.pointers.size === 2) {
        const [a, b] = [...this.pointers.values()]
        const middle = this.local({ clientX: (a.x + b.x) / 2, clientY: (a.y + b.y) / 2 })
        this.anchor = { x: middle.x - this.width / 2, y: middle.y - this.height / 2 }
        this.zoomGoal = clamp(this.pinch.zoom * (Math.hypot(a.x - b.x, a.y - b.y) / this.pinch.distance), ZOOM_MIN, ZOOM_MAX)
        return
      }
      this.moved += Math.abs(dx) + Math.abs(dy)
      if (this.dragged >= 0) {
        if (this.moved < 4) return
        const { x, y } = this.world(this.local(event))
        const i = this.dragged
        if (this.still || this.paused) { this.goal[i * 2] = x; this.goal[i * 2 + 1] = y } else {
          if (!this.held) { this.held = true; this.settle(0.2) }
          this.goal[i * 2] = x
          this.goal[i * 2 + 1] = y
          this.ask({ type: 'hold', index: i, x, y })
        }
        this.at[i * 2] = x
        this.at[i * 2 + 1] = y
      } else if (this.pan && this.mode === 'cloud') {
        this.turn.yaw = this.pan.x + (event.clientX - this.pan.px) * 0.006
        this.turn.pitch = clamp(this.pan.y + (event.clientY - this.pan.py) * 0.006, -1.3, 1.3)
        // A light average keeps a flick true to the hand without spikes.
        this.spin.yaw = clamp(this.spin.yaw * 0.65 + dx * 0.0021, -0.09, 0.09)
        this.spin.pitch = clamp(this.spin.pitch * 0.65 + dy * 0.0021, -0.09, 0.09)
      } else if (this.pan) {
        this.view.x = this.pan.x + event.clientX - this.pan.px
        this.view.y = this.pan.y + event.clientY - this.pan.py
      }
    })

    on('pointerup', event => {
      if (!this.pointers.delete(event.pointerId)) return
      this.touched = performance.now()
      this.wake()
      if (this.pinch) {
        const [rest] = this.pointers.values()
        if (rest) { this.pinch = null; this.startPan(rest.x, rest.y) }
        else this.pinch = this.pan = null
        return
      }
      const tapped = this.moved < 4
      const hit = this.dragged >= 0 ? this.dragged : this.find(this.local(event), event.pointerType === 'mouse' ? 8 : 16)
      this.drop()
      this.pan = null
      if (tapped) { this.spin.yaw = this.spin.pitch = 0; this.options.onSelect(hit >= 0 ? this.ids[hit] : null) }
      else if (this.still) this.spin.yaw = this.spin.pitch = 0
    })
    for (const type of ['pointercancel', 'lostpointercapture'] as const) on(type, event => {
      if (!this.pointers.delete(event.pointerId)) return
      if (!this.pointers.size) this.pinch = null
      this.drop()
      this.pan = null
    })
    on('pointerleave', () => this.hover(-1))
    on('wheel', event => {
      event.preventDefault()
      this.flight = null
      this.touched = performance.now()
      const point = this.local(event)
      this.anchor = { x: point.x - this.width / 2, y: point.y - this.height / 2 }
      this.zoomGoal = clamp(this.zoomGoal * (event.deltaY < 0 ? 1.14 : 0.88), ZOOM_MIN, ZOOM_MAX)
      this.wake()
    }, false)

    this.motion.addEventListener('change', () => { if (this.still) this.halt(); this.wake() }, { signal })
    const sizes = new ResizeObserver(() => {
      const { width, height } = this
      this.resize()
      // A map that was still framed whole stays framed when its box changes.
      if (this.mode !== 'cloud' && width && Math.abs(width - this.width) + Math.abs(height - this.height) > 40 && this.selected < 0) this.frameAll(true)
    })
    sizes.observe(this.screen)
    this.observers.push(sizes)
    if (typeof IntersectionObserver !== 'undefined') {
      const sight = new IntersectionObserver(([entry]) => {
        this.onScreen = entry.isIntersecting
        if (this.onScreen) this.wake()
        else { cancelAnimationFrame(this.frame); this.frame = 0 }
      })
      sight.observe(this.screen)
      this.observers.push(sight)
    }
  }

  private held = false
  private startPan(px: number, py: number) {
    const start = this.mode === 'cloud' ? { x: this.turn.yaw, y: this.turn.pitch } : this.view
    this.pan = { px, py, x: start.x, y: start.y }
  }
  private drop() {
    if (this.held) this.worker?.postMessage({ type: 'release' } satisfies LayoutRequest)
    this.held = false
    this.dragged = -1
  }
}
