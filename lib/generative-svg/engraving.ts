import {
  closePath,
  cubicTo,
  lineTo,
  moveTo,
  type CircleMark,
  type DashStyle,
  type FillTone,
  type InkRole,
  type Mark,
  type PathCommand,
  type PathMark,
  type Point,
  type StrokeTier,
} from './definition'

const { PI, cos, sin, hypot, abs, min, max, floor } = Math

export type Vec3 = readonly [number, number, number]

export const CANVAS_MIN_X = 8
export const CANVAS_MAX_X = 312
export const CANVAS_MIN_Y = 8
export const CANVAS_MAX_Y = 232

/** Clamps a 2D point safely inside the validated drawing bounds. */
export function clampPoint([x, y]: Point, pad = 10): Point {
  return [max(pad, min(320 - pad, x)), max(pad, min(240 - pad, y))]
}

/** Smoothly maps a value into [0, 1] with cubic Hermite falloff. */
export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = max(0, min(1, (x - edge0) / (edge1 - edge0 || 1)))
  return t * t * (3 - 2 * t)
}

/** Filled circular mark for stipple shading, rivets, pores, optics and accents. */
export function dotMark(center: Point, radius: number, role: InkRole = 'ink', tone?: FillTone): CircleMark {
  return {
    kind: 'circle',
    center: clampPoint(center, 8 + radius),
    radius,
    role,
    paint: 'fill',
    ...(tone ? { tone } : {}),
  }
}

/** Stroked polyline helper with full stroke tier and dash support. */
export function strokeLine(
  points: readonly Point[],
  role: InkRole = 'ink',
  options: { stroke?: StrokeTier; dash?: DashStyle; closed?: boolean; emphasis?: boolean } = {},
): Mark {
  return {
    kind: 'line',
    points,
    role,
    ...(options.closed ? { closed: true } : {}),
    ...(options.stroke ? { stroke: options.stroke } : {}),
    ...(options.dash ? { dash: options.dash } : {}),
    ...(options.emphasis ? { emphasis: true } : {}),
  }
}

/** Closed polygonal fill helper with 4-tier tonal shading support. */
export function polyFill(points: readonly Point[], role: InkRole = 'ink', tone?: FillTone): PathMark {
  const [first, ...rest] = points
  return {
    kind: 'path',
    role,
    paint: 'fill',
    ...(tone ? { tone } : {}),
    commands: [moveTo(first), ...rest.map(lineTo), closePath()],
  }
}

/** Converts an open point sequence into a C¹ Catmull-Rom cubic Bézier stroke path. */
export function cubicSpline(
  points: readonly Point[],
  role: InkRole = 'ink',
  options: { stroke?: StrokeTier; dash?: DashStyle; emphasis?: boolean; tension?: number } = {},
): PathMark {
  if (points.length < 2) throw new Error('cubicSpline requires at least 2 points')
  const k = (options.tension ?? 1) / 6
  const commands: PathCommand[] = [moveTo(points[0])]
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[max(0, i - 1)]
    const p1 = points[i]
    const p2 = points[i + 1]
    const p3 = points[min(points.length - 1, i + 2)]
    const c1 = clampPoint([p1[0] + k * (p2[0] - p0[0]), p1[1] + k * (p2[1] - p0[1])])
    const c2 = clampPoint([p2[0] - k * (p3[0] - p1[0]), p2[1] - k * (p3[1] - p1[1])])
    commands.push(cubicTo(c1, c2, p2))
  }
  return {
    kind: 'path',
    role,
    paint: 'stroke',
    ...(options.stroke ? { stroke: options.stroke } : {}),
    ...(options.dash ? { dash: options.dash } : {}),
    ...(options.emphasis ? { emphasis: true } : {}),
    commands,
  }
}

/** Builds closed periodic C¹ cubic Bézier commands for a ring of landmarks. */
export function closedSplineCommands(points: readonly Point[], tension = 1): PathCommand[] {
  const n = points.length
  if (n < 3) throw new Error('closedSpline requires at least 3 points')
  const k = tension / 6
  const at = (i: number) => points[(i + n) % n]
  const commands: PathCommand[] = [moveTo(at(0))]
  for (let i = 0; i < n; i++) {
    const p0 = at(i - 1)
    const p1 = at(i)
    const p2 = at(i + 1)
    const p3 = at(i + 2)
    const c1 = clampPoint([p1[0] + k * (p2[0] - p0[0]), p1[1] + k * (p2[1] - p0[1])])
    const c2 = clampPoint([p2[0] - k * (p3[0] - p1[0]), p2[1] - k * (p3[1] - p1[1])])
    commands.push(cubicTo(c1, c2, p2))
  }
  commands.push(closePath())
  return commands
}

/** Periodic C¹ cubic Bézier closed contour, either filled with tonal wash or stroked. */
export function closedSpline(
  points: readonly Point[],
  role: InkRole = 'ink',
  options:
    | { paint?: 'fill'; tone?: FillTone; tension?: number }
    | { paint: 'stroke'; stroke?: StrokeTier; dash?: DashStyle; emphasis?: boolean; tension?: number } = {},
): PathMark {
  const commands = closedSplineCommands(points, options.tension ?? 1)
  if (options.paint === 'stroke') {
    return {
      kind: 'path',
      role,
      paint: 'stroke',
      ...(options.stroke ? { stroke: options.stroke } : {}),
      ...(options.dash ? { dash: options.dash } : {}),
      ...(options.emphasis ? { emphasis: true } : {}),
      commands,
    }
  }
  return {
    kind: 'path',
    role,
    paint: 'fill',
    ...(options.tone ? { tone: options.tone } : {}),
    commands,
  }
}

/** Combines multiple closed polygonal/spline contours into one even-odd transparent-hole fill. */
export function compoundFill(
  contours: readonly (readonly Point[])[],
  role: InkRole = 'ink',
  options: { tone?: FillTone; smooth?: boolean; tension?: number } = {},
): PathMark {
  const commands: PathCommand[] = []
  for (const contour of contours) {
    if (options.smooth) {
      commands.push(...closedSplineCommands(contour, options.tension ?? 1))
    } else {
      const [first, ...rest] = contour
      commands.push(moveTo(first), ...rest.map(lineTo), closePath())
    }
  }
  return {
    kind: 'path',
    role,
    paint: 'fill',
    ...(options.tone ? { tone: options.tone } : {}),
    commands,
  }
}

/** Sweeps a variable-width organic calligraphic ribbon along a parametric centerline. */
export function variableRibbon(
  centerline: (t: number) => Point,
  widthAt: (t: number) => number,
  role: InkRole = 'ink',
  options: { steps?: number; tone?: FillTone; outline?: StrokeTier | 'standard' } = {},
): Mark[] {
  const steps = options.steps ?? 28
  const left: Point[] = []
  const right: Point[] = []
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const p = centerline(t)
    const a = centerline(max(0, t - 0.004))
    const b = centerline(min(1, t + 0.004))
    const dx = b[0] - a[0]
    const dy = b[1] - a[1]
    const len = hypot(dx, dy) || 1
    const nx = -dy / len
    const ny = dx / len
    const half = max(0.05, widthAt(t) * 0.5)
    left.push(clampPoint([p[0] + nx * half, p[1] + ny * half]))
    right.push(clampPoint([p[0] - nx * half, p[1] - ny * half]))
  }
  const perimeter = [...left, ...right.reverse()]
  const marks: Mark[] = [polyFill(perimeter, role, options.tone)]
  if (options.outline) {
    marks.push(
      strokeLine(perimeter, role, {
        closed: true,
        ...(options.outline === 'standard' ? {} : { stroke: options.outline }),
      }),
    )
  }
  return marks
}

/** Exact ray-casting point-in-polygon containment test for arbitrary simple polygons. */
export function pointInPolygon([px, py]: Point, polygon: readonly Point[]): boolean {
  let inside = false
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [xi, yi] = polygon[i]
    const [xj, yj] = polygon[j]
    const intersects = yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi
    if (intersects) inside = !inside
  }
  return inside
}

/** Computes exact interior spans of a line segment clipped against any simple polygon. */
export function clipSegmentToPolygon(a: Point, b: Point, polygon: readonly Point[], inset = 0.5): [Point, Point][] {
  const dx = b[0] - a[0]
  const dy = b[1] - a[1]
  const segLen = hypot(dx, dy)
  if (segLen < 1e-6) return []

  const hits: number[] = []
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [x1, y1] = polygon[j]
    const [x2, y2] = polygon[i]
    const ex = x2 - x1
    const ey = y2 - y1
    const denom = dx * ey - dy * ex
    if (abs(denom) < 1e-9) continue
    const qx = x1 - a[0]
    const qy = y1 - a[1]
    const t = (qx * ey - qy * ex) / denom
    const u = (qx * dy - qy * dx) / denom
    if (t >= 0 && t <= 1 && u >= 0 && u < 1) hits.push(t)
  }
  if (hits.length < 2) return []
  hits.sort((u, v) => u - v)

  // Deduplicate near-vertex grazing intersections.
  const unique: number[] = []
  for (const t of hits) {
    if (unique.length === 0 || t - unique[unique.length - 1] > 1e-5) unique.push(t)
  }

  const dtInset = inset / segLen
  const spans: [Point, Point][] = []
  for (let i = 0; i + 1 < unique.length; i++) {
    const t0 = unique[i]
    const t1 = unique[i + 1]
    const mid: Point = [a[0] + dx * (t0 + t1) * 0.5, a[1] + dy * (t0 + t1) * 0.5]
    if (!pointInPolygon(mid, polygon)) continue
    const s0 = t0 + dtInset
    const s1 = t1 - dtInset
    if (s1 - s0 <= 1.2 / segLen) continue
    spans.push([
      [a[0] + dx * s0, a[1] + dy * s0],
      [a[0] + dx * s1, a[1] + dy * s1],
    ])
  }
  return spans
}

export interface HatchOptions {
  angle: number
  spacing: number
  role?: InkRole
  stroke?: StrokeTier
  inset?: number
  /** Optional shading density field in [0, 1]. Spans below `threshold` are omitted. */
  density?: (p: Point) => number
  threshold?: number
  /** Number of sub-intervals used when modulating spans by a density field. */
  subdivisions?: number
}

/** Parallel copperplate-style hatching clipped cleanly inside any closed polygon. */
export function hatchPolygon(polygon: readonly Point[], options: HatchOptions): Mark[] {
  if (polygon.length < 3) return []
  const role = options.role ?? 'ink'
  const stroke = options.stroke ?? 'hairline'
  const inset = options.inset ?? 0.7
  const spacing = max(1.6, options.spacing)
  const ux = cos(options.angle)
  const uy = sin(options.angle)
  const nx = -uy
  const ny = ux

  let minU = Infinity
  let maxU = -Infinity
  let minN = Infinity
  let maxN = -Infinity
  for (const [x, y] of polygon) {
    const u = x * ux + y * uy
    const n = x * nx + y * ny
    if (u < minU) minU = u
    if (u > maxU) maxU = u
    if (n < minN) minN = n
    if (n > maxN) maxN = n
  }

  const marks: Mark[] = []
  const threshold = options.threshold ?? 0.25
  const subdivisions = options.subdivisions ?? 10
  for (let d = minN + spacing * 0.5; d < maxN; d += spacing) {
    const a: Point = [ux * (minU - 4) + nx * d, uy * (minU - 4) + ny * d]
    const b: Point = [ux * (maxU + 4) + nx * d, uy * (maxU + 4) + ny * d]
    const spans = clipSegmentToPolygon(a, b, polygon, inset)
    for (const [p0, p1] of spans) {
      if (!options.density) {
        marks.push(strokeLine([p0, p1], role, { stroke }))
        continue
      }
      // Subdivide each clipped span and emit contiguous runs where density >= threshold.
      let runStart: Point | null = null
      let lastPt: Point = p0
      for (let k = 0; k < subdivisions; k++) {
        const tA = k / subdivisions
        const tB = (k + 1) / subdivisions
        const mid: Point = [p0[0] + (p1[0] - p0[0]) * (tA + tB) * 0.5, p0[1] + (p1[1] - p0[1]) * (tA + tB) * 0.5]
        const qA: Point = [p0[0] + (p1[0] - p0[0]) * tA, p0[1] + (p1[1] - p0[1]) * tA]
        const qB: Point = [p0[0] + (p1[0] - p0[0]) * tB, p0[1] + (p1[1] - p0[1]) * tB]
        if (options.density(mid) >= threshold) {
          if (!runStart) runStart = qA
          lastPt = qB
        } else if (runStart) {
          if (hypot(lastPt[0] - runStart[0], lastPt[1] - runStart[1]) >= 1.4) {
            marks.push(strokeLine([runStart, lastPt], role, { stroke }))
          }
          runStart = null
        }
      }
      if (runStart && hypot(lastPt[0] - runStart[0], lastPt[1] - runStart[1]) >= 1.4) {
        marks.push(strokeLine([runStart, lastPt], role, { stroke }))
      }
    }
  }
  return marks
}

/** Two-pass intaglio cross-hatching: primary tone lines plus deeper cross-shadow strokes. */
export function crossHatchPolygon(
  polygon: readonly Point[],
  options: HatchOptions & { crossAngle?: number; crossThreshold?: number; crossSpacing?: number },
): Mark[] {
  const primary = hatchPolygon(polygon, options)
  const secondary = hatchPolygon(polygon, {
    ...options,
    angle: options.crossAngle ?? options.angle + PI / 3,
    spacing: options.crossSpacing ?? options.spacing * 1.18,
    threshold: options.crossThreshold ?? 0.58,
  })
  return [...primary, ...secondary]
}

/** Curved form-following engraving strokes swept over a parametric 2D surface patch. */
export function contourHatch(
  patch: (u: number, v: number) => Point,
  options: {
    lines: number
    steps?: number
    axis?: 'u' | 'v'
    role?: InkRole
    stroke?: StrokeTier
    uMin?: number
    uMax?: number
    vMin?: number
    vMax?: number
    /** Returns true where the burin stroke should touch the plate (breaks cleanly across highlights). */
    visibility?: (u: number, v: number) => boolean
  },
): Mark[] {
  const steps = options.steps ?? 24
  const role = options.role ?? 'ink'
  const stroke = options.stroke ?? 'hairline'
  const uMin = options.uMin ?? 0.04
  const uMax = options.uMax ?? 0.96
  const vMin = options.vMin ?? 0.04
  const vMax = options.vMax ?? 0.96
  const marks: Mark[] = []

  for (let i = 0; i < options.lines; i++) {
    const f = options.lines === 1 ? 0.5 : i / (options.lines - 1)
    let segment: Point[] = []
    for (let j = 0; j <= steps; j++) {
      const s = j / steps
      const u = options.axis === 'v' ? uMin + s * (uMax - uMin) : uMin + f * (uMax - uMin)
      const v = options.axis === 'v' ? vMin + f * (vMax - vMin) : vMin + s * (vMax - vMin)
      const visible = !options.visibility || options.visibility(u, v)
      if (visible) {
        segment.push(clampPoint(patch(u, v)))
      } else if (segment.length >= 2) {
        marks.push(strokeLine(segment, role, { stroke }))
        segment = []
      } else {
        segment = []
      }
    }
    if (segment.length >= 2) marks.push(strokeLine(segment, role, { stroke }))
  }
  return marks
}

export interface StippleOptions {
  /** Candidate sample count from the R2 low-discrepancy sequence. */
  samples: number
  /** Max emitted dots (guards SVG size). */
  maxDots?: number
  minRadius?: number
  maxRadius?: number
  role?: InkRole
  tone?: FillTone
  /** Deterministic lighting/shading density in [0, 1]. Higher = denser & slightly larger dots. */
  density: (p: Point) => number
  seed?: number
}

/**
 * Deterministic scientific stipple shading inside any closed polygon.
 * Uses the plastic-constant R2 quasi-random sequence for isotropic, non-clumping dotwork.
 */
export function stipplePolygon(polygon: readonly Point[], options: StippleOptions): Mark[] {
  if (polygon.length < 3) return []
  let minX = Infinity
  let maxX = -Infinity
  let minY = Infinity
  let maxY = -Infinity
  for (const [x, y] of polygon) {
    if (x < minX) minX = x
    if (x > maxX) maxX = x
    if (y < minY) minY = y
    if (y > maxY) maxY = y
  }
  const w = maxX - minX
  const h = maxY - minY
  if (w <= 0 || h <= 0) return []

  const g = 1.324717957244746
  const a1 = 1 / g
  const a2 = 1 / (g * g)
  const seed = options.seed ?? 0.5
  const minR = options.minRadius ?? 0.45
  const maxR = options.maxRadius ?? 1.25
  const maxDots = options.maxDots ?? 140
  const role = options.role ?? 'ink'
  const marks: Mark[] = []

  for (let i = 1; i <= options.samples && marks.length < maxDots; i++) {
    const rx = (seed + i * a1) % 1
    const ry = (seed + i * a2) % 1
    const pt: Point = [minX + rx * w, minY + ry * h]
    if (!pointInPolygon(pt, polygon)) continue
    const d = max(0, min(1, options.density(pt)))
    // Deterministic third low-discrepancy coordinate for density acceptance.
    const gate = (seed + i * 0.6180339887498949) % 1
    if (d <= 0.08 || gate > d) continue
    const r = minR + (maxR - minR) * d
    marks.push(dotMark(pt, r, role, options.tone))
  }
  return marks
}

// ---------------------------------------------------------------------------
// 3D-to-2D Shaded Vector Projection Engine (pure Mark[] output)
// ---------------------------------------------------------------------------

export interface Camera3D {
  yaw: number
  pitch: number
  roll?: number
  center?: Point
  scale?: number
  /** Perspective camera distance; 0 or omitted = orthographic projection. */
  perspective?: number
}

export interface Face3D {
  vertices: readonly Vec3[]
  role?: InkRole
  /** Optional explicit tone override instead of Lambert quantization. */
  tone?: FillTone | 'none'
  /** Optional subtle surface striations drawn along the first edge direction. */
  striations?: number
  doubleSided?: boolean
}

function sub3(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
}

function cross3(a: Vec3, b: Vec3): Vec3 {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
}

function dot3(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
}

function norm3(v: Vec3): Vec3 {
  const len = Math.hypot(v[0], v[1], v[2]) || 1
  return [v[0] / len, v[1] / len, v[2] / len]
}

/** Rotates a 3D point by yaw/pitch/roll (degrees). */
export function rotate3D([x, y, z]: Vec3, camera: Pick<Camera3D, 'yaw' | 'pitch' | 'roll'>): Vec3 {
  const rad = PI / 180
  const a = camera.yaw * rad
  const b = camera.pitch * rad
  const c = (camera.roll ?? 0) * rad
  const u = x * cos(a) + z * sin(a)
  const w = z * cos(a) - x * sin(a)
  const t = y * cos(b) - w * sin(b)
  return [u * cos(c) - t * sin(c), u * sin(c) + t * cos(c), y * sin(b) + w * cos(b)]
}

/** Projects a rotated 3D point into the 320×240 2D canvas. */
export function project3D(p: Vec3, camera: Camera3D): { pt: Point; z: number } {
  const [rx, ry, rz] = rotate3D(p, camera)
  const [cx, cy] = camera.center ?? [160, 120]
  const scale = camera.scale ?? 1
  const k = camera.perspective && camera.perspective > 0 ? camera.perspective / max(40, camera.perspective - rz) : 1
  return { pt: clampPoint([cx + rx * scale * k, cy + ry * scale * k]), z: rz }
}

/** Quantizes a [0, 1] illumination scalar into the 4-tier tonal fill ramp. */
export function lightToTone(light: number): FillTone | 'none' {
  if (light >= 0.82) return 'mist'
  if (light >= 0.58) return 'wash'
  if (light >= 0.34) return 'shade'
  return 'deep'
}

/**
 * Projects a collection of 3D faces into painter-sorted, Lambert-shaded 2D SVG marks
 * with back-face culling, crisp contour edges, and optional hairline face striations.
 */
export function shadedFaces(
  faces: readonly Face3D[],
  camera: Camera3D,
  options: {
    lightDir?: Vec3
    cullBackfaces?: boolean
    edgeStroke?: StrokeTier | 'standard' | 'none'
    edgeRole?: InkRole
    accentRim?: boolean
  } = {},
): Mark[] {
  const lightDir = norm3(options.lightDir ?? [-0.45, -0.62, 0.64])
  const cull = options.cullBackfaces ?? true
  const edgeStroke = options.edgeStroke ?? 'fine'

  type Projected = {
    face: Face3D
    pts2: Point[]
    z: number
    light: number
    rim: number
  }
  const visible: Projected[] = []

  for (const face of faces) {
    if (face.vertices.length < 3) continue
    const rotated = face.vertices.map((v) => rotate3D(v, camera))
    const n = norm3(cross3(sub3(rotated[1], rotated[0]), sub3(rotated[2], rotated[0])))
    // In screen space (+x right, +y down, +z toward viewer), front-facing polygons have n[2] > 0 or < 0 depending on winding.
    // Check signed 2D area to determine screen-space front orientation cleanly.
    const proj = face.vertices.map((v) => project3D(v, camera))
    const pts2 = proj.map((p) => p.pt)
    let area2 = 0
    for (let i = 0; i < pts2.length; i++) {
      const [x1, y1] = pts2[i]
      const [x2, y2] = pts2[(i + 1) % pts2.length]
      area2 += x1 * y2 - x2 * y1
    }
    if (cull && !face.doubleSided && area2 >= 0) continue

    const facingNormal: Vec3 = n[2] >= 0 ? n : [-n[0], -n[1], -n[2]]
    const ndotl = max(0, dot3(facingNormal, lightDir))
    const ambient = 0.18
    const light = min(1, ambient + 0.82 * ndotl)
    const rim = 1 - abs(facingNormal[2])
    const z = proj.reduce((sum, p) => sum + p.z, 0) / proj.length
    visible.push({ face, pts2, z, light, rim })
  }

  // Painter's depth sort: far to near.
  visible.sort((a, b) => a.z - b.z)

  const marks: Mark[] = []
  for (const item of visible) {
    const role = item.face.role ?? 'ink'
    const tone = item.face.tone ?? lightToTone(item.light)
    if (tone !== 'none') {
      marks.push(polyFill(item.pts2, role, tone))
    }
    // Optional crystal / machined surface striations across quad faces.
    if (item.face.striations && item.face.striations > 0 && item.pts2.length === 4) {
      const [p0, p1, p2, p3] = item.pts2
      const count = floor(item.face.striations)
      for (let i = 1; i <= count; i++) {
        const t = i / (count + 1)
        const a: Point = [p0[0] + (p3[0] - p0[0]) * t, p0[1] + (p3[1] - p0[1]) * t]
        const b: Point = [p1[0] + (p2[0] - p1[0]) * t, p1[1] + (p2[1] - p1[1]) * t]
        // Slightly inset striations from edges so dihedral corners stay sharp.
        const s0: Point = [a[0] + (b[0] - a[0]) * 0.08, a[1] + (b[1] - a[1]) * 0.08]
        const s1: Point = [a[0] + (b[0] - a[0]) * 0.92, a[1] + (b[1] - a[1]) * 0.92]
        marks.push(strokeLine([s0, s1], role, { stroke: 'hairline' }))
      }
    }
    if (edgeStroke !== 'none') {
      const eRole = options.accentRim && item.rim > 0.72 ? 'accent' : (options.edgeRole ?? role)
      marks.push(
        strokeLine(item.pts2, eRole, {
          closed: true,
          ...(edgeStroke === 'standard' ? {} : { stroke: edgeStroke }),
        }),
      )
    }
  }
  return marks
}
