import { describe, expect, it } from 'vitest'
import {
  VoronoiRelaxation,
  clipVoronoiCell,
  controls,
  defaults,
  polygonCentroidArea,
  type Bounds,
  type Point,
} from './voronoi-relaxation'

function makeMockCtx() {
  const fills: string[] = []
  const texts: string[] = []
  const state: Record<string, unknown> = { globalAlpha: 1, fillStyle: '', strokeStyle: '' }
  const stack: Record<string, unknown>[] = []
  const ctx = new Proxy(state, {
    get(target, key: string) {
      if (key === 'fillRect') return (x: number, y: number, w: number, h: number) => {
        if (![x, y, w, h].every(Number.isFinite)) throw new Error('Non-finite fillRect')
        fills.push(String(target.fillStyle))
      }
      if (key === 'arc') return (x: number, y: number, r: number) => {
        if (![x, y, r].every(Number.isFinite) || r < 0) throw new Error('Invalid arc')
      }
      if (key === 'moveTo' || key === 'lineTo') return (x: number, y: number) => {
        if (!Number.isFinite(x) || !Number.isFinite(y)) throw new Error('Non-finite path point')
      }
      if (key === 'fillText') return (text: string, x: number, y: number) => {
        if (!Number.isFinite(x) || !Number.isFinite(y)) throw new Error('Non-finite fillText')
        texts.push(text)
      }
      if (key === 'measureText') return (text: string) => ({ width: text.length * 6 })
      if (key === 'save') return () => stack.push({ ...target })
      if (key === 'restore') return () => Object.assign(target, stack.pop())
      return key in target ? target[key] : () => {}
    },
  }) as unknown as CanvasRenderingContext2D
  return { ctx, fills, texts }
}

describe('VoronoiRelaxation pure geometry helpers', () => {
  const box: Bounds = { minX: 0, minY: 0, maxX: 100, maxY: 100 }

  it('computes exact area and centroid of rectangles and triangles', () => {
    const rect: Point[] = [
      { x: 10, y: 20 },
      { x: 50, y: 20 },
      { x: 50, y: 80 },
      { x: 10, y: 80 },
    ]
    const r = polygonCentroidArea(rect)
    expect(r.area).toBeCloseTo(2400, 6)
    expect(r.cx).toBeCloseTo(30, 6)
    expect(r.cy).toBeCloseTo(50, 6)

    const tri: Point[] = [
      { x: 0, y: 0 },
      { x: 6, y: 0 },
      { x: 0, y: 9 },
    ]
    const t = polygonCentroidArea(tri)
    expect(t.area).toBeCloseTo(27, 6)
    expect(t.cx).toBeCloseTo(2, 6)
    expect(t.cy).toBeCloseTo(3, 6)

    expect(polygonCentroidArea([]).area).toBe(0)
  })

  it('partitions the bounding box exactly across all Voronoi cells', () => {
    const sites: Point[] = [
      { x: 25, y: 25 },
      { x: 75, y: 25 },
      { x: 25, y: 75 },
      { x: 75, y: 75 },
      { x: 50, y: 50 },
    ]
    let totalArea = 0
    for (let i = 0; i < sites.length; i++) {
      const cell = clipVoronoiCell(i, sites, box)
      expect(cell.length).toBeGreaterThanOrEqual(3)
      const { area, cx, cy } = polygonCentroidArea(cell)
      expect(area).toBeGreaterThan(0)
      totalArea += area
      // Every cell centroid must stay inside the bounding box
      expect(cx).toBeGreaterThanOrEqual(box.minX)
      expect(cx).toBeLessThanOrEqual(box.maxX)
      expect(cy).toBeGreaterThanOrEqual(box.minY)
      expect(cy).toBeLessThanOrEqual(box.maxY)
    }
    expect(totalArea).toBeCloseTo(10_000, 5)

    // Symmetric centre site (50, 50) among 4 corners forms a rotated square centred at (50, 50)
    const centerCell = clipVoronoiCell(4, sites, box)
    const centerStats = polygonCentroidArea(centerCell)
    expect(centerStats.cx).toBeCloseTo(50, 5)
    expect(centerStats.cy).toBeCloseTo(50, 5)
    expect(centerStats.area).toBeCloseTo(1250, 5)
  })

  it('produces a regular hexagon around a centre site surrounded by 6 ring sites', () => {
    const r = 30
    const sites: Point[] = [{ x: 50, y: 50 }]
    for (let k = 0; k < 6; k++) {
      const ang = (k * Math.PI) / 3
      sites.push({ x: 50 + Math.cos(ang) * r, y: 50 + Math.sin(ang) * r })
    }
    const cell = clipVoronoiCell(0, sites, box)
    expect(cell.length).toBe(6)
    const { cx, cy } = polygonCentroidArea(cell)
    expect(cx).toBeCloseTo(50, 5)
    expect(cy).toBeCloseTo(50, 5)
  })
})

describe('VoronoiRelaxation contract and renderer', () => {
  it('matches every default key to an in-range control', () => {
    const byKey = new Map(controls.map(c => [c.key, c]))
    for (const [key, val] of Object.entries(defaults)) {
      const ctrl = byKey.get(key)
      expect(ctrl).toBeDefined()
      if (ctrl?.type === 'range') {
        expect(val).toBeGreaterThanOrEqual(ctrl.min)
        expect(val).toBeLessThanOrEqual(ctrl.max)
      }
      if (ctrl?.type === 'select') {
        expect(ctrl.options.some(o => o.value === val)).toBe(true)
      }
    }
  })

  it.each([
    [360, 360, 'clustered', { bg: '#0a0a0c', fg: '#ececf0' }],
    [640, 360, 'ring', { bg: '#f7f6f2', fg: '#16161a' }],
  ])('renders cleanly at %dx%d (%s)', (w, h, distribution, theme) => {
    const { ctx, fills, texts } = makeMockCtx()
    const renderer = VoronoiRelaxation.createRenderer(ctx, { w, h, dpr: 1 }, theme)
    const params = { ...defaults, distribution }
    for (let f = 0; f < 15; f++) {
      renderer.step(f * 50, params)
    }
    expect(fills).toContain(theme.bg)
    expect(texts.some(t => t.startsWith('Lloyd CVT'))).toBe(true)
    expect(texts.some(t => t.includes('hex'))).toBe(true)
  })
})
