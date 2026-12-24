import {
  closePath,
  cubicTo,
  moveTo,
  type DashStyle,
  type FillTone,
  type InkRole,
  type PathCommand,
  type PathMark,
  type Point,
  type StrokeTier,
} from './definition'
import { clampPoint } from './engraving'

const { hypot, max, min, abs, sqrt } = Math

export type ScalarField2D = (x: number, y: number) => number

// ---------------------------------------------------------------------------
// Exact 2D Signed Distance Field Primitives & Smooth Boolean Operators
// ---------------------------------------------------------------------------

/** Exact SDF of a circle centered at (cx, cy) with radius r. */
export function sdCircle(x: number, y: number, cx: number, cy: number, r: number): number {
  return hypot(x - cx, y - cy) - r
}

/** Exact SDF of a capsule / line segment from a to b with radius r. */
export function sdCapsule(x: number, y: number, a: Point, b: Point, r: number): number {
  const pax = x - a[0]
  const pay = y - a[1]
  const bax = b[0] - a[0]
  const bay = b[1] - a[1]
  const h = max(0, min(1, (pax * bax + pay * bay) / (bax * bax + bay * bay || 1)))
  return hypot(pax - bax * h, pay - bay * h) - r
}

/** Exact SDF of a tapered capsule (linearly varying radius rA -> rB). */
export function sdTaperedCapsule(x: number, y: number, a: Point, b: Point, rA: number, rB: number): number {
  const pax = x - a[0]
  const pay = y - a[1]
  const bax = b[0] - a[0]
  const bay = b[1] - a[1]
  const h = max(0, min(1, (pax * bax + pay * bay) / (bax * bax + bay * bay || 1)))
  return hypot(pax - bax * h, pay - bay * h) - (rA + (rB - rA) * h)
}

/** Exact SDF of an axis-aligned rounded box centered at (cx, cy) with half-extents (hx, hy) and corner radius r. */
export function sdRoundedBox(x: number, y: number, cx: number, cy: number, hx: number, hy: number, r = 0): number {
  const qx = abs(x - cx) - hx + r
  const qy = abs(y - cy) - hy + r
  return hypot(max(qx, 0), max(qy, 0)) + min(max(qx, qy), 0) - r
}

/** Smooth approximate SDF of an ellipse centered at (cx, cy) with semi-axes (rx, ry), rotated by angle rad. */
export function sdEllipse(x: number, y: number, cx: number, cy: number, rx: number, ry: number, angle = 0): number {
  const dx = x - cx
  const dy = y - cy
  const c = Math.cos(-angle)
  const s = Math.sin(-angle)
  const px = dx * c - dy * s
  const py = dx * s + dy * c
  const k0 = hypot(px / rx, py / ry)
  if (k0 < 1e-6) return -min(rx, ry)
  const k1 = hypot(px / (rx * rx), py / (ry * ry))
  return (k0 * (k0 - 1)) / (k1 || 1)
}

/** Polynomial smooth-minimum (C¹ organic fillet / anatomical vessel blending). */
export function smin(a: number, b: number, k: number): number {
  if (k <= 0) return min(a, b)
  const h = max(k - abs(a - b), 0) / k
  return min(a, b) - h * h * k * 0.25
}

/** Polynomial smooth-maximum (smooth intersection / smooth subtraction with smax(a, -b, k)). */
export function smax(a: number, b: number, k: number): number {
  return -smin(-a, -b, k)
}

/** Smoothly subtracts shape b from shape a with fillet radius k. */
export function ssub(a: number, b: number, k: number): number {
  return smax(a, -b, k)
}

/** Central-difference unit gradient (outward 2D normal) of a scalar field. */
export function sdfNormal(field: ScalarField2D, x: number, y: number, eps = 0.6): Point {
  const gx = field(x + eps, y) - field(x - eps, y)
  const gy = field(x, y + eps) - field(x, y - eps)
  const len = hypot(gx, gy) || 1
  return [gx / len, gy / len]
}

/**
 * Pseudo-3D relief illumination from any 2D SDF: treats the interior as a smooth convex dome
 * of thickness `depth` and returns directional Lambert illumination in [0, 1].
 */
export function sdfReliefLight(
  field: ScalarField2D,
  x: number,
  y: number,
  depth = 22,
  lightDir: readonly [number, number, number] = [-0.55, -0.58, 0.6],
): number {
  const d = field(x, y)
  if (d >= 0) return 0
  const [nx, ny] = sdfNormal(field, x, y)
  const edgeFactor = max(0, min(1, 1 + d / depth)) // 1 at boundary, 0 deep inside
  const slope = edgeFactor * edgeFactor
  const nz = sqrt(max(0.05, 1 - slope * slope))
  const lx = nx * slope
  const ly = ny * slope
  const len = Math.hypot(lx, ly, nz) || 1
  const ndotl = (lx * lightDir[0] + ly * lightDir[1] + nz * lightDir[2]) / len
  return max(0, min(1, 0.22 + 0.78 * max(0, ndotl)))
}

// ---------------------------------------------------------------------------
// Marching Squares Isoline Extraction (exact linear edge interpolation)
// ---------------------------------------------------------------------------

export interface MarchingOptions {
  bounds: readonly [number, number, number, number] // [minX, minY, maxX, maxY]
  cols?: number
  rows?: number
  iso?: number
  /** Minimum point count to keep a contour (filters microscopic specks). */
  minPoints?: number
}

/**
 * Extracts ordered open and closed isoline contours f(x, y) = iso using Marching Squares
 * with asymptotic saddle-point disambiguation and topological segment stitching.
 */
export function marchingSquares(
  field: ScalarField2D,
  options: MarchingOptions,
): { points: Point[]; closed: boolean }[] {
  const [minX, minY, maxX, maxY] = options.bounds
  const cols = options.cols ?? 96
  const rows = options.rows ?? 72
  const iso = options.iso ?? 0
  const minPoints = options.minPoints ?? 6
  const dx = (maxX - minX) / cols
  const dy = (maxY - minY) / rows

  // Sample grid
  const grid = new Float64Array((rows + 1) * (cols + 1))
  for (let j = 0; j <= rows; j++) {
    const y = minY + j * dy
    for (let i = 0; i <= cols; i++) {
      grid[j * (cols + 1) + i] = field(minX + i * dx, y) - iso
    }
  }

  const val = (i: number, j: number) => grid[j * (cols + 1) + i]

  // Edge keys uniquely identify shared horizontal/vertical grid edges for exact O(n) stitching.
  type EdgePt = { key: string; pt: Point }
  const interp = (v0: number, v1: number) => {
    const denom = v1 - v0
    return abs(denom) < 1e-12 ? 0.5 : max(0.001, min(0.999, -v0 / denom))
  }

  const topEdge = (i: number, j: number): EdgePt => {
    const t = interp(val(i, j), val(i + 1, j))
    return { key: `h:${i}:${j}`, pt: [minX + (i + t) * dx, minY + j * dy] }
  }
  const bottomEdge = (i: number, j: number): EdgePt => {
    const t = interp(val(i, j + 1), val(i + 1, j + 1))
    return { key: `h:${i}:${j + 1}`, pt: [minX + (i + t) * dx, minY + (j + 1) * dy] }
  }
  const leftEdge = (i: number, j: number): EdgePt => {
    const t = interp(val(i, j), val(i, j + 1))
    return { key: `v:${i}:${j}`, pt: [minX + i * dx, minY + (j + t) * dy] }
  }
  const rightEdge = (i: number, j: number): EdgePt => {
    const t = interp(val(i + 1, j), val(i + 1, j + 1))
    return { key: `v:${i + 1}:${j}`, pt: [minX + (i + 1) * dx, minY + (j + t) * dy] }
  }

  const adj = new Map<string, { pt: Point; neighbors: string[] }>()
  const addSeg = (a: EdgePt, b: EdgePt) => {
    if (a.key === b.key) return
    let na = adj.get(a.key)
    if (!na) {
      na = { pt: a.pt, neighbors: [] }
      adj.set(a.key, na)
    }
    let nb = adj.get(b.key)
    if (!nb) {
      nb = { pt: b.pt, neighbors: [] }
      adj.set(b.key, nb)
    }
    na.neighbors.push(b.key)
    nb.neighbors.push(a.key)
  }

  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const v0 = val(i, j) // top-left
      const v1 = val(i + 1, j) // top-right
      const v2 = val(i + 1, j + 1) // bottom-right
      const v3 = val(i, j + 1) // bottom-left
      const mask = (v0 < 0 ? 8 : 0) | (v1 < 0 ? 4 : 0) | (v2 < 0 ? 2 : 0) | (v3 < 0 ? 1 : 0)
      if (mask === 0 || mask === 15) continue

      switch (mask) {
        case 1:
        case 14:
          addSeg(leftEdge(i, j), bottomEdge(i, j))
          break
        case 2:
        case 13:
          addSeg(bottomEdge(i, j), rightEdge(i, j))
          break
        case 3:
        case 12:
          addSeg(leftEdge(i, j), rightEdge(i, j))
          break
        case 4:
        case 11:
          addSeg(topEdge(i, j), rightEdge(i, j))
          break
        case 5: {
          // Saddle disambiguation via cell center sign
          const center = (v0 + v1 + v2 + v3) * 0.25
          if (center < 0) {
            addSeg(leftEdge(i, j), topEdge(i, j))
            addSeg(bottomEdge(i, j), rightEdge(i, j))
          } else {
            addSeg(leftEdge(i, j), bottomEdge(i, j))
            addSeg(topEdge(i, j), rightEdge(i, j))
          }
          break
        }
        case 6:
        case 9:
          addSeg(topEdge(i, j), bottomEdge(i, j))
          break
        case 7:
        case 8:
          addSeg(leftEdge(i, j), topEdge(i, j))
          break
        case 10: {
          const center = (v0 + v1 + v2 + v3) * 0.25
          if (center < 0) {
            addSeg(leftEdge(i, j), bottomEdge(i, j))
            addSeg(topEdge(i, j), rightEdge(i, j))
          } else {
            addSeg(leftEdge(i, j), topEdge(i, j))
            addSeg(bottomEdge(i, j), rightEdge(i, j))
          }
          break
        }
      }
    }
  }

  // Stitch adjacency graph into clean ordered loops and open polylines
  const visitedEdges = new Set<string>()
  const segId = (a: string, b: string) => (a < b ? `${a}~${b}` : `${b}~${a}`)
  const contours: { points: Point[]; closed: boolean }[] = []

  const traceFrom = (startKey: string, expectClosed: boolean) => {
    const startNode = adj.get(startKey)!
    const firstNext = startNode.neighbors.find((n) => !visitedEdges.has(segId(startKey, n)))
    if (!firstNext) return
    const pts: Point[] = [startNode.pt]
    let prev = startKey
    let curr = firstNext
    visitedEdges.add(segId(prev, curr))

    while (true) {
      const node = adj.get(curr)!
      pts.push(node.pt)
      if (curr === startKey) {
        pts.pop() // remove duplicate closing vertex
        if (pts.length >= minPoints) contours.push({ points: pts, closed: true })
        return
      }
      const next = node.neighbors.find((n) => n !== prev && !visitedEdges.has(segId(curr, n)))
      if (!next) {
        if (!expectClosed && pts.length >= minPoints) contours.push({ points: pts, closed: false })
        return
      }
      visitedEdges.add(segId(curr, next))
      prev = curr
      curr = next
    }
  }

  // Trace open boundary-touching contours first (degree 1 endpoints)
  for (const [key, node] of adj) {
    if (node.neighbors.length === 1) traceFrom(key, false)
  }
  // Then trace all closed loops
  for (const key of adj.keys()) {
    traceFrom(key, true)
  }

  return contours
}

// ---------------------------------------------------------------------------
// Polyline Simplification (Ramer-Douglas-Peucker) + Smooth Cubic Bézier Fitting
// ---------------------------------------------------------------------------

function perpDistance(p: Point, a: Point, b: Point): number {
  const dx = b[0] - a[0]
  const dy = b[1] - a[1]
  const len = hypot(dx, dy)
  if (len < 1e-9) return hypot(p[0] - a[0], p[1] - a[1])
  return abs(dx * (a[1] - p[1]) - (a[0] - p[0]) * dy) / len
}

/** Ramer-Douglas-Peucker polyline simplification keeping geometric error <= tolerance. */
export function simplifyPolyline(points: readonly Point[], tolerance = 0.65): Point[] {
  if (points.length <= 2) return [...points]
  let maxDist = 0
  let index = 0
  const last = points.length - 1
  for (let i = 1; i < last; i++) {
    const d = perpDistance(points[i], points[0], points[last])
    if (d > maxDist) {
      maxDist = d
      index = i
    }
  }
  if (maxDist > tolerance) {
    const left = simplifyPolyline(points.slice(0, index + 1), tolerance)
    const right = simplifyPolyline(points.slice(index), tolerance)
    return [...left.slice(0, -1), ...right]
  }
  return [points[0], points[last]]
}

/** Chaikin corner-cutting smoothing (2 passes remove grid stair-stepping cleanly). */
export function smoothPolyline(points: readonly Point[], closed: boolean, passes = 2): Point[] {
  let pts = [...points]
  for (let pass = 0; pass < passes; pass++) {
    const n = pts.length
    if (n < 3) break
    const next: Point[] = []
    if (closed) {
      for (let i = 0; i < n; i++) {
        const a = pts[i]
        const b = pts[(i + 1) % n]
        next.push(
          [0.75 * a[0] + 0.25 * b[0], 0.75 * a[1] + 0.25 * b[1]],
          [0.25 * a[0] + 0.75 * b[0], 0.25 * a[1] + 0.75 * b[1]],
        )
      }
    } else {
      next.push(pts[0])
      for (let i = 0; i < n - 1; i++) {
        const a = pts[i]
        const b = pts[i + 1]
        next.push(
          [0.75 * a[0] + 0.25 * b[0], 0.75 * a[1] + 0.25 * b[1]],
          [0.25 * a[0] + 0.75 * b[0], 0.25 * a[1] + 0.75 * b[1]],
        )
      }
      next.push(pts[n - 1])
    }
    pts = next
  }
  return pts
}

/**
 * Compresses a dense extracted Marching Squares contour into compact, silky C¹ cubic Bézier commands.
 * Applies 1-pass Laplacian smoothing -> RDP simplification -> Catmull-Rom cubic fitting.
 */
export function fitCubicCommands(
  points: readonly Point[],
  closed: boolean,
  tolerance = 0.75,
  tension = 0.9,
): PathCommand[] {
  if (points.length < (closed ? 3 : 2)) return []
  // 1-pass gentle Laplacian smoothing eliminates Marching Squares grid micro-jags
  const n = points.length
  const relaxed: Point[] = points.map((p, i) => {
    if (!closed && (i === 0 || i === n - 1)) return p
    const prev = points[(i - 1 + n) % n]
    const next = points[(i + 1) % n]
    return [0.5 * p[0] + 0.25 * (prev[0] + next[0]), 0.5 * p[1] + 0.25 * (prev[1] + next[1])]
  })

  const simplified = closed
    ? simplifyPolyline([...relaxed, relaxed[0]], tolerance).slice(0, -1)
    : simplifyPolyline(relaxed, tolerance)

  const m = simplified.length
  if (m < (closed ? 3 : 2)) return []

  const k = tension / 6
  const at = (i: number) => (closed ? simplified[(i + m) % m] : simplified[max(0, min(m - 1, i))])
  const commands: PathCommand[] = [moveTo(clampPoint(at(0)))]
  const segCount = closed ? m : m - 1

  for (let i = 0; i < segCount; i++) {
    const p0 = at(i - 1)
    const p1 = at(i)
    const p2 = at(i + 1)
    const p3 = at(i + 2)
    const c1 = clampPoint([p1[0] + k * (p2[0] - p0[0]), p1[1] + k * (p2[1] - p0[1])])
    const c2 = clampPoint([p2[0] - k * (p3[0] - p1[0]), p2[1] - k * (p3[1] - p1[1])])
    commands.push(cubicTo(c1, c2, clampPoint(p2)))
  }
  if (closed) commands.push(closePath())
  return commands
}

/**
 * Extracts all closed contours of a 2D SDF into a single even-odd filled `PathMark`
 * (outer contours + automatic transparent holes!) plus optional crisp fitted outline strokes.
 */
export function sdfToMarks(
  field: ScalarField2D,
  options: MarchingOptions & {
    role?: InkRole
    tone?: FillTone | 'none'
    stroke?: StrokeTier | 'standard' | 'none'
    strokeRole?: InkRole
    dash?: DashStyle
    tolerance?: number
  },
): { marks: PathMark[]; contours: Point[][] } {
  const extracted = marchingSquares(field, options).filter((c) => c.closed)
  const tolerance = options.tolerance ?? 0.8
  const role = options.role ?? 'ink'
  const marks: PathMark[] = []
  const contours: Point[][] = []

  const allFillCommands: PathCommand[] = []
  for (const c of extracted) {
    contours.push(c.points)
    const cmds = fitCubicCommands(c.points, true, tolerance)
    if (cmds.length > 0) allFillCommands.push(...cmds)
  }

  if (allFillCommands.length > 0 && options.tone !== 'none') {
    marks.push({
      kind: 'path',
      role,
      paint: 'fill',
      ...(options.tone ? { tone: options.tone } : {}),
      commands: allFillCommands,
    })
  }
  if (allFillCommands.length > 0 && options.stroke !== 'none') {
    marks.push({
      kind: 'path',
      role: options.strokeRole ?? role,
      paint: 'stroke',
      ...(options.stroke && options.stroke !== 'standard' ? { stroke: options.stroke } : {}),
      ...(options.dash ? { dash: options.dash } : {}),
      commands: allFillCommands,
    })
  }
  return { marks, contours }
}
