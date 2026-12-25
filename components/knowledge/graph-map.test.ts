// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { KnowledgeGraph } from '@/lib/knowledge/graph'
import type { LayoutRequest } from './layout-worker'
import { GraphMap } from './graph-map'

const graph: KnowledgeGraph = {
  nodes: [
    { id: 'blog:one', kind: 'blog', label: 'Shared post' },
    { id: 'lab:one', kind: 'lab', label: 'Shared lab' },
    { id: 'tag:shared', kind: 'tag', label: 'Shared topic' },
  ],
  edges: [{ source: 'blog:one', target: 'tag:shared', kind: 'tag' }, { source: 'lab:one', target: 'tag:shared', kind: 'tag' }],
}
const layouts = { drift: [-200, 0, 200, 0, 0, 100], lanes: [0, 0, 0, 0, 0, 0], cloud: [0, 0, 0, 90, 0, 0, 0, 90, 0] }

let frames: Map<number, FrameRequestCallback>
let time: number
let still: boolean
let requests: LayoutRequest[]
let canvas: HTMLCanvasElement
let screen: HTMLElement
const onSelect = vi.fn()
const onZoom = vi.fn()
const onReady = vi.fn()

beforeEach(() => {
  frames = new Map(); time = 0; still = false; requests = []
  onSelect.mockReset(); onZoom.mockReset(); onReady.mockReset()
  vi.stubGlobal('matchMedia', () => ({ get matches() { return still }, addEventListener: vi.fn() }))
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} })
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => { frames.set(frames.size + 1, callback); return frames.size })
  vi.stubGlobal('cancelAnimationFrame', () => frames.clear())
  vi.stubGlobal('Worker', class { onmessage = null; postMessage(request: LayoutRequest) { requests.push(request) } terminate() {} })
  vi.spyOn(performance, 'now').mockImplementation(() => time)
  const calls = new Proxy({}, { get: (_, name) => name === 'measureText' ? (text: string) => ({ width: text.length * 6 }) : () => {}, set: () => true })
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(calls as CanvasRenderingContext2D)
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ left: 0, top: 0, width: 800, height: 600 } as DOMRect)
  HTMLCanvasElement.prototype.setPointerCapture = vi.fn()
  screen = document.createElement('div')
  canvas = document.createElement('canvas')
})
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals() })

const open = () => new GraphMap(canvas, screen, { graph, layouts, onSelect, onZoom, onReady })
const run = (count: number) => { for (let i = 0; i < count; i++) { time += 16; const next = [...frames.values()]; frames.clear(); next.forEach(callback => callback(time)) } }
const send = (type: string, x: number, y: number, pointerId = 1) =>
  canvas.dispatchEvent(Object.assign(new MouseEvent(type, { clientX: x, clientY: y, bubbles: true }), { pointerId, pointerType: 'mouse' }))
/** Where a tap finds each node, from the opening frame. */
const spot = (id: string) => {
  for (let x = 0; x <= 800; x += 4) for (let y = 0; y <= 600; y += 4) {
    onSelect.mockClear()
    send('pointerdown', x, y); send('pointerup', x, y)
    if (onSelect.mock.calls[0]?.[0] === id) { onSelect.mockClear(); return { x: x + 8, y } }
  }
  throw new Error(`Couldn't find ${id}`)
}

describe('the knowledge map', () => {
  it('shows its saved layout on the first frame, without a layout engine', () => {
    open(); run(1)
    expect(onReady).toHaveBeenCalledOnce()
    expect(requests).toEqual([])
  })

  it('stops asking for frames once nothing moves', () => {
    open(); run(200)
    expect(frames.size).toBe(0)
  })

  it('keeps turning in the cloud until it is paused', () => {
    const map = open()
    map.setMode('cloud'); run(400)
    expect(frames.size).toBe(1)
    map.setPaused(true); run(200)
    expect(frames.size).toBe(0)
  })

  it('never turns by itself or animates when motion is reduced', () => {
    still = true
    const map = open()
    map.setMode('cloud'); run(200)
    expect(frames.size).toBe(0)
    map.setMode('drift')
    map.setKinds(new Set(['blog', 'tag']))
    expect(requests.filter(request => request.type === 'arrange').at(-1)).toMatchObject({ atOnce: true })
  })

  it('selects on a tap, clears on empty space and ignores a cancelled press', () => {
    open(); run(80)
    const node = spot('blog:one')
    send('pointerdown', node.x, node.y); send('pointercancel', node.x, node.y)
    expect(onSelect).not.toHaveBeenCalled()
    send('pointerdown', node.x, node.y); send('pointerup', node.x, node.y)
    expect(onSelect).toHaveBeenLastCalledWith('blog:one')
    send('pointerdown', 790, 590); send('pointerup', 790, 590)
    expect(onSelect).toHaveBeenLastCalledWith(null)
  })

  it('hands a drag to the layout and lets go when the pointer is lost', () => {
    open(); run(80)
    const node = spot('blog:one')
    send('pointerdown', node.x, node.y); send('pointermove', node.x + 40, node.y + 10)
    expect(requests.map(request => request.type)).toEqual(['start', 'arrange', 'hold'])
    send('lostpointercapture', node.x + 40, node.y + 10)
    expect(requests.at(-1)).toEqual({ type: 'release' })
    send('pointermove', node.x + 90, node.y)
    expect(requests).toHaveLength(4)
    expect(onSelect).not.toHaveBeenCalled()
  })

  it('leaves a node where it was dropped while the layout is paused', () => {
    const map = open(); run(80)
    map.setPaused(true)
    const before = requests.length
    const node = spot('lab:one')
    send('pointerdown', node.x, node.y); send('pointermove', node.x - 60, node.y + 40); send('pointerup', node.x - 60, node.y + 40)
    run(80)
    expect(requests).toHaveLength(before)
    send('pointerdown', node.x - 60, node.y + 40); send('pointerup', node.x - 60, node.y + 40)
    expect(onSelect).toHaveBeenLastCalledWith('lab:one')
  })

  it('drops a flight to a node when the visitor zooms by hand', () => {
    const map = open(); run(80)
    map.select('tag:shared'); run(3)
    map.zoomTo(2); run(120)
    expect(onZoom).toHaveBeenLastCalledWith(2)
  })
})
