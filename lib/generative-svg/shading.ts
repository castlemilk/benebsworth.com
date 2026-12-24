import type { FillTone, InkRole, Mark, Point, StrokeTier } from './definition'
import { clampPoint, cubicSpline, dotMark, pointInPolygon, strokeLine } from './engraving'

const { hypot, max, min, floor, ceil } = Math

// ---------------------------------------------------------------------------
// 1. Evenly-Spaced Curvature-Aligned Streamline Hatching (Jobard-Lefer + RK4)
// ---------------------------------------------------------------------------

export interface StreamlineHatchOptions {
  /** Closed polygon or containment predicate defining the hatchable interior. */
  contains: ((p: Point) => boolean) | readonly Point[]
  bounds: readonly [number, number, number, number] // [minX, minY, maxX, maxY]
  /** 2D unit direction field at (x, y) — e.g. rotated SDF gradient or principal curvature tangent. */
  direction: (x: number, y: number) => Point
  /** Shadow intensity field in [0, 1]. Streamlines break cleanly where shadow < threshold. */
  shadow: (x: number, y: number) => number
  /** Separation distance between adjacent streamlines (smaller = denser engraving). */
  separation?: number
  /** Termination distance when approaching another streamline (default 0.65 * separation). */
  minDistance?: number
  /** Shadow threshold below which highlights remain clean paper (default 0.28). */
  threshold?: number
  stepSize?: number
  maxSteps?: number
  maxLines?: number
  role?: InkRole
  stroke?: StrokeTier
  /** Emit smooth cubic spline paths instead of polylines (default true). */
  smooth?: boolean
}

/**
 * Jobard–Lefer evenly-spaced RK4 streamline integrator for form-following copperplate engraving.
 * Traces silky, non-colliding curvature lines that break organically across specular highlights.
 */
export function streamlineHatch(options: StreamlineHatchOptions): Mark[] {
  const [minX, minY, maxX, maxY] = options.bounds
  const inside = Array.isArray(options.contains)
    ? (p: Point) => pointInPolygon(p, options.contains as readonly Point[])
    : (options.contains as (p: Point) => boolean)

  const sep = max(2.2, options.separation ?? 4.6)
  const dTest = options.minDistance ?? sep * 0.62
  const dTest2 = dTest * dTest
  const threshold = options.threshold ?? 0.28
  const step = options.stepSize ?? 2.4
  const maxSteps = options.maxSteps ?? 42
  const maxLines = options.maxLines ?? 110
  const role = options.role ?? 'ink'
  const stroke = options.stroke ?? 'hairline'
  const smooth = options.smooth ?? true

  // Spatial occupancy hash grid (cell size = sep)
  const cellSize = sep
  const cols = max(1, ceil((maxX - minX) / cellSize))
  const rows = max(1, ceil((maxY - minY) / cellSize))
  const grid: Point[][] = Array.from({ length: cols * rows }, () => [])

  const cellCoords = (x: number, y: number): [number, number] => [
    max(0, min(cols - 1, floor((x - minX) / cellSize))),
    max(0, min(rows - 1, floor((y - minY) / cellSize))),
  ]

  const isTooClose = (x: number, y: number, dist2: number): boolean => {
    const [cx, cy] = cellCoords(x, y)
    for (let dy = -1; dy <= 1; dy++) {
      const ny = cy + dy
      if (ny < 0 || ny >= rows) continue
      for (let dx = -1; dx <= 1; dx++) {
        const nx = cx + dx
        if (nx < 0 || nx >= cols) continue
        const bucket = grid[ny * cols + nx]
        for (const pt of bucket) {
          const ex = pt[0] - x
          const ey = pt[1] - y
          if (ex * ex + ey * ey < dist2) return true
        }
      }
    }
    return false
  }

  const recordPoint = (pt: Point) => {
    const [cx, cy] = cellCoords(pt[0], pt[1])
    grid[cy * cols + cx].push(pt)
  }

  const unitDir = (x: number, y: number): Point => {
    const [vx, vy] = options.direction(x, y)
    const len = hypot(vx, vy)
    return len > 1e-6 ? [vx / len, vy / len] : [1, 0]
  }

  // RK4 integration step in forward (+1) or backward (-1) direction
  const rk4Step = (x: number, y: number, sign: number): Point => {
    const [k1x, k1y] = unitDir(x, y)
    const [k2x, k2y] = unitDir(x + sign * k1x * step * 0.5, y + sign * k1y * step * 0.5)
    const [k3x, k3y] = unitDir(x + sign * k2x * step * 0.5, y + sign * k2y * step * 0.5)
    const [k4x, k4y] = unitDir(x + sign * k3x * step, y + sign * k3y * step)
    const dx = (k1x + 2 * k2x + 2 * k3x + k4x) / 6
    const dy = (k1y + 2 * k2y + 2 * k3y + k4y) / 6
    const len = hypot(dx, dy) || 1
    return [x + sign * (dx / len) * step, y + sign * (dy / len) * step]
  }

  const traceArm = (start: Point, sign: number): Point[] => {
    const arm: Point[] = []
    let [x, y] = start
    for (let s = 0; s < maxSteps; s++) {
      const [nx, ny] = rk4Step(x, y, sign)
      if (nx < minX || nx > maxX || ny < minY || ny > maxY) break
      if (!inside([nx, ny])) break
      if (options.shadow(nx, ny) < threshold) break
      if (isTooClose(nx, ny, dTest2)) break
      arm.push([nx, ny])
      x = nx
      y = ny
    }
    return arm
  }

  // Deterministic R2 candidate seeds across the bounding box, prioritized by shadow intensity
  const g = 1.324717957244746
  const a1 = 1 / g
  const a2 = 1 / (g * g)
  const w = maxX - minX
  const h = maxY - minY
  const seedPool: { pt: Point; s: number }[] = []
  const sampleCount = min(480, max(160, Math.round((w * h) / (sep * sep * 1.4))))
  for (let i = 1; i <= sampleCount; i++) {
    const pt: Point = [minX + ((0.5 + i * a1) % 1) * w, minY + ((0.5 + i * a2) % 1) * h]
    if (!inside(pt)) continue
    const s = options.shadow(pt[0], pt[1])
    if (s >= threshold + 0.04) seedPool.push({ pt, s })
  }
  // Seed darkest core shadows first so the primary strokes anchor cleanly
  seedPool.sort((a, b) => b.s - a.s)

  const sep2 = sep * sep * 0.85
  const marks: Mark[] = []

  for (const cand of seedPool) {
    if (marks.length >= maxLines) break
    if (isTooClose(cand.pt[0], cand.pt[1], sep2)) continue

    const fwd = traceArm(cand.pt, 1)
    const bwd = traceArm(cand.pt, -1)
    const full: Point[] = [...bwd.reverse(), cand.pt, ...fwd]
    if (full.length < 3) continue

    for (const pt of full) recordPoint(pt)
    const clamped = full.map((p) => clampPoint(p))
    if (smooth && clamped.length >= 4) {
      // Subsample every 2nd point for compact silky cubic paths
      const sparse = clamped.filter((_, idx) => idx === 0 || idx === clamped.length - 1 || idx % 2 === 0)
      marks.push(cubicSpline(sparse, role, { stroke }))
    } else {
      marks.push(strokeLine(clamped, role, { stroke }))
    }
  }

  return marks
}

// ---------------------------------------------------------------------------
// 2. Density-Weighted Voronoi Stippling (Secord / Lloyd's Relaxation)
// ---------------------------------------------------------------------------

export interface VoronoiStippleOptions {
  /** Closed polygon or containment predicate defining the stippled region. */
  contains: ((p: Point) => boolean) | readonly Point[]
  bounds: readonly [number, number, number, number] // [minX, minY, maxX, maxY]
  /** Target luminance/shadow density field in [0, 1]. Higher = denser & larger dots. */
  density: (x: number, y: number) => number
  /** Number of stipple sites to relax (default 95). */
  count?: number
  /** Lloyd relaxation iterations (default 5 — fast convergence with crisp blue-noise feel). */
  iterations?: number
  /** Sampling grid resolution for fast weighted Voronoi centroids (default 44). */
  gridRes?: number
  minRadius?: number
  maxRadius?: number
  role?: InkRole
  tone?: FillTone
  seed?: number
}

/**
 * Deterministic Secord Density-Weighted Voronoi Stippling via Lloyd relaxation.
 * Relaxes stipple sites toward the density-weighted centroid of each Voronoi cell so dot spacing
 * adapts organically to smooth 3D shading gradients with zero clumping or grid artifacts.
 */
export function voronoiStipple(options: VoronoiStippleOptions): Mark[] {
  const [minX, minY, maxX, maxY] = options.bounds
  const inside = Array.isArray(options.contains)
    ? (p: Point) => pointInPolygon(p, options.contains as readonly Point[])
    : (options.contains as (p: Point) => boolean)

  const targetCount = options.count ?? 90
  const iterations = options.iterations ?? 5
  const gridRes = options.gridRes ?? 44
  const minR = options.minRadius ?? 0.36
  const maxR = options.maxRadius ?? 0.95
  const role = options.role ?? 'ink'
  const seed = options.seed ?? 0.41
  const w = maxX - minX
  const h = maxY - minY
  if (w <= 0 || h <= 0) return []

  // 1. Pre-sample interior density pixels once (O(gridRes²)) so Lloyd iterations are blazing fast
  const samples: { x: number; y: number; weight: number }[] = []
  const cols = gridRes
  const rows = max(12, Math.round((gridRes * h) / w))
  const dx = w / cols
  const dy = h / rows
  for (let j = 0; j < rows; j++) {
    const y = minY + (j + 0.5) * dy
    for (let i = 0; i < cols; i++) {
      const x = minX + (i + 0.5) * dx
      if (!inside([x, y])) continue
      const d = max(0, min(1, options.density(x, y)))
      if (d > 0.06) samples.push({ x, y, weight: d * d })
    }
  }
  if (samples.length === 0) return []

  // 2. Initialize sites using deterministic R2 rejection sampling weighted by density
  const g = 1.324717957244746
  const a1 = 1 / g
  const a2 = 1 / (g * g)
  const sites: [number, number][] = []
  for (let i = 1; i <= targetCount * 14 && sites.length < targetCount; i++) {
    const x = minX + ((seed + i * a1) % 1) * w
    const y = minY + ((seed + i * a2) % 1) * h
    if (!inside([x, y])) continue
    const d = max(0, min(1, options.density(x, y)))
    const gate = (seed + i * 0.6180339887498949) % 1
    if (d > 0.1 && gate <= d) sites.push([x, y])
  }
  if (sites.length === 0) return []

  // 3. Density-weighted Lloyd's Voronoi relaxation
  const nSites = sites.length
  const sumX = new Float64Array(nSites)
  const sumY = new Float64Array(nSites)
  const sumW = new Float64Array(nSites)

  for (let iter = 0; iter < iterations; iter++) {
    sumX.fill(0)
    sumY.fill(0)
    sumW.fill(0)

    for (const s of samples) {
      let best = 0
      let bestD2 = Infinity
      for (let k = 0; k < nSites; k++) {
        const ex = s.x - sites[k][0]
        const ey = s.y - sites[k][1]
        const d2 = ex * ex + ey * ey
        if (d2 < bestD2) {
          bestD2 = d2
          best = k
        }
      }
      sumX[best] += s.x * s.weight
      sumY[best] += s.y * s.weight
      sumW[best] += s.weight
    }

    for (let k = 0; k < nSites; k++) {
      if (sumW[k] > 1e-6) {
        const nx = sumX[k] / sumW[k]
        const ny = sumY[k] / sumW[k]
        if (inside([nx, ny])) {
          sites[k][0] = nx
          sites[k][1] = ny
        }
      }
    }
  }

  // 4. Emit crisp filled circular stipple dots scaled by local shadow density
  const marks: Mark[] = []
  for (const [x, y] of sites) {
    const d = max(0, min(1, options.density(x, y)))
    if (d <= 0.08) continue
    const r = minR + (maxR - minR) * d
    marks.push(dotMark([x, y], r, role, options.tone))
  }
  return marks
}
