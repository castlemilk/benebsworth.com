import type { DashStyle, FillTone, InkRole, Mark, PathCommand, Point, StrokeTier } from './definition'
import { clampPoint, dotMark, polyFill, strokeLine, type Vec3 } from './engraving'

const { PI, cos, sin, sqrt, hypot, abs, min, max, floor } = Math
const tau = 2 * PI
const round1 = (n: number): number => Math.round(n * 10) / 10
const qClamp = (p: readonly [number, number], pad = 9): Point => {
  const c = clampPoint(p, pad)
  return [round1(c[0]), round1(c[1])]
}

export interface Face3D {
  verts: readonly Vec3[]
  role?: InkRole
  /** Override auto-computed directional shading tone. */
  tone?: FillTone
  /** Draw face perimeter edge. 'auto' draws crisp outline on front/silhouette faces. */
  edge?: 'none' | 'hairline' | 'fine' | 'auto'
  edgeRole?: InkRole
  /** Skip back-facing faces when true. */
  cull?: boolean
}

export interface Wire3D {
  pts: readonly Vec3[]
  role?: InkRole
  stroke?: StrokeTier
  dash?: DashStyle
  closed?: boolean
  emphasis?: boolean
}

export interface Dot3D {
  pt: Vec3
  radius: number
  role?: InkRole
  tone?: FillTone
  /** Render as a 3-layer glossy shaded sphere (body fill + specular highlight + crisp outline). */
  glossy?: boolean
  /** Scale radius proportionally with scene viewport scale (useful for 3D molecular atoms). */
  worldRadius?: boolean
}

export interface Scene3D {
  faces: Face3D[]
  wires?: Wire3D[]
  dots?: Dot3D[]
}

export interface Camera3D {
  yaw?: number
  pitch?: number
  roll?: number
  /** Perspective strength; 0 = orthographic, ~0.0018 = natural telephoto realism. */
  persp?: number
  padX?: number
  padY?: number
  /** Optional explicit center in canvas coords. */
  cx?: number
  cy?: number
  /** Draw wireframe crease lines on every face when true (technical blueprint look). */
  wireframe?: boolean
  /**
   * Edge rendering mode:
   * - 'mesh' (default): per-face perimeter strokes (crisp CAD wireframe look).
   * - 'crease': only true silhouettes + sharp dihedral creases (50-65% smaller SVG, sculpted studio realism!).
   * - 'silhouette': smooth shaded studio solid with only outer silhouette & boundary contours.
   */
  creaseMode?: 'mesh' | 'crease' | 'silhouette'
  /** Cast a soft foreshortened elliptical ground shadow beneath the 3D object. */
  shadow?: boolean
  /** Highlight key-lit silhouette edges with subtle specular rim glints. */
  specularRim?: boolean
  /** Invert light mapping for dark/etched metal contrast. */
  contrast?: 'soft' | 'crisp' | 'high'
}

const add3 = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
const sub3 = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const mul3 = (a: Vec3, k: number): Vec3 => [a[0] * k, a[1] * k, a[2] * k]
const dot3 = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross3 = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]
const norm3 = (a: Vec3): Vec3 => {
  const len = sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]) || 1
  return [a[0] / len, a[1] / len, a[2] / len]
}

export function rotate3D([x, y, z]: Vec3, yaw: number, pitch: number, roll = 0): Vec3 {
  const cy = cos(yaw), sy = sin(yaw)
  const cp = cos(pitch), sp = sin(pitch)
  const x1 = x * cy + z * sy
  const z1 = -x * sy + z * cy
  const y2 = y * cp - z1 * sp
  const z2 = y * sp + z1 * cp
  if (roll === 0) return [x1, y2, z2]
  const cr = cos(roll), sr = sin(roll)
  return [x1 * cr - y2 * sr, x1 * sr + y2 * cr, z2]
}

const KEY_LIGHT: Vec3 = norm3([-0.48, 0.62, 0.62])
const RIM_LIGHT: Vec3 = norm3([0.55, -0.35, 0.75])

function shadeTone(n: Vec3, contrast: 'soft' | 'crisp' | 'high'): FillTone {
  const key = max(0, dot3(n, KEY_LIGHT))
  const rim = max(0, dot3(n, RIM_LIGHT))
  const fresnel = 1 - abs(n[2])
  // Higher darkness -> deeper ink fill; bright lit facets -> mist/wash
  const lit = Math.round((key * 0.72 + rim * 0.18 + (1 - fresnel) * 0.10) * 1e4) / 1e4
  if (contrast === 'high') {
    if (lit > 0.64) return 'mist'
    if (lit > 0.42) return 'wash'
    if (lit > 0.22) return 'shade'
    return 'deep'
  }
  if (contrast === 'soft') {
    if (lit > 0.56) return 'mist'
    if (lit > 0.30) return 'wash'
    return 'shade'
  }
  if (lit > 0.62) return 'mist'
  if (lit > 0.38) return 'wash'
  if (lit > 0.17) return 'shade'
  return 'deep'
}

/**
 * Renders a full 3D scene (shaded faces + wires + dots) with perspective projection,
 * automatic viewport fitting, Painter's depth sorting, directional Lambertian+rim shading,
 * and automatic silhouette/crease contour detection.
 */
export function renderScene3D(scene: Scene3D, cam: Camera3D = {}): Mark[] {
  const yaw = cam.yaw ?? 0.56
  const pitch = cam.pitch ?? 0.42
  const roll = cam.roll ?? 0
  const persp = cam.persp ?? 0.0018
  const padX = cam.padX ?? 20
  const padY = cam.padY ?? 18
  const cx = cam.cx ?? 160
  const cy = cam.cy ?? 120
  const contrast = cam.contrast ?? 'crisp'
  const creaseMode = cam.creaseMode ?? (cam.wireframe ? 'mesh' : 'crease')
  const useCrease = creaseMode === 'crease' || creaseMode === 'silhouette'

  const xform = (v: Vec3): Vec3 => rotate3D(v, yaw, pitch, roll)
  const projRaw = (v: Vec3): [number, number, number] => {
    const k = persp > 0 ? 1 / max(0.35, 1 - v[2] * persp) : 1
    return [v[0] * k, -v[1] * k, v[2]]
  }

  // First pass: transform everything and measure tight 2D bounding box
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity
  const track = (px: number, py: number) => {
    if (px < minX) minX = px
    if (px > maxX) maxX = px
    if (py < minY) minY = py
    if (py > maxY) maxY = py
  }

  interface DrawItem {
    order: number
    depth: number
    kind: 'face' | 'wire' | 'dot'
    rawPts: Array<[number, number]>
    role: InkRole
    tone?: FillTone
    edge?: 'none' | 'hairline' | 'fine'
    edgeRole?: InkRole
    stroke?: StrokeTier
    dash?: DashStyle
    closed?: boolean
    emphasis?: boolean
    radius?: number
    glossy?: boolean
    worldRadius?: boolean
  }

  interface EdgeRec {
    a: [number, number]
    b: [number, number]
    n1: Vec3
    n2?: Vec3
    z1: number
    z2?: number
    role: InkRole
    depth: number
  }
  const edgeMap = useCrease ? new Map<string, EdgeRec>() : null
  const vKey = (v: Vec3) => `${Math.round(v[0] * 20)},${Math.round(v[1] * 20)},${Math.round(v[2] * 20)}`

  const items: DrawItem[] = []

  for (let i = 0; i < scene.faces.length; i++) {
    const f = scene.faces[i]
    if (f.verts.length < 3) continue
    const tv = f.verts.map(xform)
    const nRaw = cross3(sub3(tv[1], tv[0]), sub3(tv[2], tv[0]))
    const nLen = hypot(nRaw[0], nRaw[1], nRaw[2])
    if (nLen < 1e-7) continue
    const n: Vec3 = [nRaw[0] / nLen, nRaw[1] / nLen, nRaw[2] / nLen]
    // Back-face culling when requested
    if (f.cull && n[2] < -0.04) continue
    const orientedN: Vec3 = n[2] < 0 ? [-n[0], -n[1], -n[2]] : n
    let depth = 0
    const rawPts: Array<[number, number]> = new Array(tv.length)
    for (let j = 0; j < tv.length; j++) {
      const [px, py, pz] = projRaw(tv[j])
      rawPts[j] = [px, py]
      depth += pz
      track(px, py)
    }
    depth /= tv.length

    if (edgeMap && f.edge !== 'none') {
      const keys = f.verts.map(vKey)
      for (let j = 0; j < tv.length; j++) {
        const jn = (j + 1) % tv.length
        const k1 = keys[j]
        const k2 = keys[jn]
        const ek = k1 < k2 ? `${k1}|${k2}` : `${k2}|${k1}`
        const existing = edgeMap.get(ek)
        if (!existing) {
          edgeMap.set(ek, {
            a: rawPts[j],
            b: rawPts[jn],
            n1: orientedN,
            z1: n[2],
            role: f.edgeRole ?? f.role ?? 'ink',
            depth: (tv[j][2] + tv[jn][2]) * 0.5,
          })
        } else if (!existing.n2) {
          existing.n2 = orientedN
          existing.z2 = n[2]
          existing.depth = max(existing.depth, (tv[j][2] + tv[jn][2]) * 0.5)
        }
      }
    }

    const isSilhouette = abs(orientedN[2]) < 0.34
    const edgeMode = useCrease
      ? 'none'
      : f.edge === 'none'
        ? 'none'
        : f.edge === 'fine' || f.edge === 'hairline'
          ? f.edge
          : cam.wireframe
            ? isSilhouette
              ? 'fine'
              : 'hairline'
            : isSilhouette
              ? 'fine'
              : 'hairline'
    items.push({
      order: items.length,
      depth,
      kind: 'face',
      rawPts,
      role: f.role ?? 'ink',
      tone: f.tone ?? shadeTone(orientedN, contrast),
      edge: edgeMode,
      edgeRole: f.edgeRole ?? f.role ?? 'ink',
    })
  }

  // Emit only true silhouettes, open boundaries, and sharp mechanical creases in crease/silhouette modes.
  // Collected into a dedicated overlay wire pass so faces batch cleanly without interleaving.
  const creaseWires: DrawItem[] = []
  if (edgeMap) {
    const creaseCos = creaseMode === 'silhouette' ? 0.35 : 0.76
    for (const rec of edgeMap.values()) {
      const isBoundary = !rec.n2
      const isSil = rec.z2 !== undefined && rec.z1 * rec.z2 <= 0
      const isCrease = rec.n2 !== undefined && dot3(rec.n1, rec.n2) < creaseCos
      if (!isBoundary && !isSil && !isCrease) continue
      const isRimLit = cam.specularRim && (isSil || isBoundary) && dot3(rec.n1, KEY_LIGHT) > 0.45
      creaseWires.push({
        order: items.length + creaseWires.length,
        depth: rec.depth + 0.12,
        kind: 'wire',
        rawPts: [rec.a, rec.b],
        role: isRimLit ? 'accent' : rec.role,
        stroke: isSil || isBoundary ? 'fine' : 'hairline',
        emphasis: Boolean(isRimLit),
      })
    }
  }

  if (scene.wires) {
    for (const w of scene.wires) {
      if (w.pts.length < 2) continue
      const tv = w.pts.map(xform)
      let depth = 0
      const rawPts: Array<[number, number]> = new Array(tv.length)
      for (let j = 0; j < tv.length; j++) {
        const [px, py, pz] = projRaw(tv[j])
        rawPts[j] = [px, py]
        depth += pz
        track(px, py)
      }
      items.push({
        order: items.length,
        depth: depth / tv.length + 0.08,
        kind: 'wire',
        rawPts,
        role: w.role ?? 'ink',
        stroke: w.stroke,
        dash: w.dash,
        closed: w.closed,
        emphasis: w.emphasis,
      })
    }
  }

  if (scene.dots) {
    for (const d of scene.dots) {
      const tv = xform(d.pt)
      const [px, py, pz] = projRaw(tv)
      track(px, py)
      items.push({
        order: items.length,
        depth: pz + 0.15,
        kind: 'dot',
        rawPts: [[px, py]],
        role: d.role ?? 'accent',
        tone: d.tone ?? 'deep',
        radius: d.radius,
        glossy: d.glossy,
        worldRadius: d.worldRadius,
      })
    }
  }

  if (items.length === 0 || !Number.isFinite(minX)) return []

  const spanX = maxX - minX || 1
  const spanY = maxY - minY || 1
  const availW = 320 - padX * 2
  const availH = 240 - padY * 2
  const scale = min(availW / spanX, availH / spanY)
  const ox = cx - ((minX + maxX) * 0.5) * scale
  const oy = cy - ((minY + maxY) * 0.5) * scale

  // Painter's depth sort: back-to-front with quantized depth + deterministic tie-break
  // so SSR (Node) and browser (Chromium) always produce byte-identical SVG output.
  items.sort((a, b) => Math.round(a.depth * 1e3) - Math.round(b.depth * 1e3) || a.order - b.order)

  const marks: Mark[] = []

  // Optional soft foreshortened elliptical ground shadow beneath the 3D object
  if (cam.shadow) {
    const shY = min(222, oy + maxY * scale + 5)
    const shRx = max(18, min(118, spanX * scale * 0.42))
    const shRy = max(5, min(14, shRx * 0.14))
    const shOuter: Point[] = Array.from({ length: 16 }, (_, i) => qClamp([cx + shRx * cos((tau * i) / 16), shY + shRy * sin((tau * i) / 16)], 9))
    const shInner: Point[] = Array.from({ length: 12 }, (_, i) => qClamp([cx + shRx * 0.56 * cos((tau * i) / 12), shY + shRy * 0.56 * sin((tau * i) / 12)], 9))
    marks.push(polyFill(shOuter, 'ink', 'mist'), polyFill(shInner, 'ink', 'wash'))
  }

  // Batch consecutive same-style wires into compound PathMarks and consecutive same-tone
  // disjoint-bbox faces into compound PathMarks — preserves exact Painter's order and avoids
  // evenodd overlap holes while cutting 3D SVG payload size by ~65-75%.
  type FillBatch = {
    role: InkRole
    tone: FillTone | undefined
    cmds: PathCommand[]
    boxes: Array<[number, number, number, number]>
  }
  type StrokeBatch = {
    key: string
    role: InkRole
    stroke: StrokeTier | undefined
    dash: DashStyle | undefined
    emphasis: boolean | undefined
    cmds: PathCommand[]
  }
  let fillBatch: FillBatch | null = null
  let strokeBatch: StrokeBatch | null = null

  const flushFill = () => {
    if (!fillBatch) return
    marks.push({
      kind: 'path',
      commands: fillBatch.cmds,
      role: fillBatch.role,
      paint: 'fill',
      ...(fillBatch.tone ? { tone: fillBatch.tone } : {}),
    })
    fillBatch = null
  }
  const flushStroke = () => {
    if (!strokeBatch) return
    marks.push({
      kind: 'path',
      commands: strokeBatch.cmds,
      role: strokeBatch.role,
      paint: 'stroke',
      ...(strokeBatch.stroke ? { stroke: strokeBatch.stroke } : {}),
      ...(strokeBatch.dash ? { dash: strokeBatch.dash } : {}),
      ...(strokeBatch.emphasis ? { emphasis: true } : {}),
    })
    strokeBatch = null
  }

  const pushFillPoly = (pts: readonly Point[], role: InkRole, tone: FillTone | undefined) => {
    flushStroke()
    let bMinX = Infinity, bMaxX = -Infinity, bMinY = Infinity, bMaxY = -Infinity
    for (const [x, y] of pts) {
      if (x < bMinX) bMinX = x
      if (x > bMaxX) bMaxX = x
      if (y < bMinY) bMinY = y
      if (y > bMaxY) bMaxY = y
    }
    const overlaps =
      fillBatch !== null &&
      fillBatch.boxes.some(([x0, y0, x1, y1]) => bMinX < x1 - 0.15 && bMaxX > x0 + 0.15 && bMinY < y1 - 0.15 && bMaxY > y0 + 0.15)
    if (!fillBatch || fillBatch.role !== role || fillBatch.tone !== tone || overlaps) {
      flushFill()
      fillBatch = { role, tone, cmds: [], boxes: [] }
    }
    fillBatch.boxes.push([bMinX, bMinY, bMaxX, bMaxY])
    fillBatch.cmds.push({ op: 'M', to: pts[0] })
    for (let k = 1; k < pts.length; k++) fillBatch.cmds.push({ op: 'L', to: pts[k] })
    fillBatch.cmds.push({ op: 'Z' })
  }

  const pushStrokePoly = (
    pts: readonly Point[],
    role: InkRole,
    stroke: StrokeTier | undefined,
    dash: DashStyle | undefined,
    closed: boolean | undefined,
    emphasis: boolean | undefined,
  ) => {
    flushFill()
    const key = `${role}|${stroke ?? ''}|${dash ?? ''}|${emphasis ? 1 : 0}`
    if (!strokeBatch || strokeBatch.key !== key) {
      flushStroke()
      strokeBatch = { key, role, stroke, dash, emphasis, cmds: [] }
    }
    strokeBatch.cmds.push({ op: 'M', to: pts[0] })
    for (let k = 1; k < pts.length; k++) strokeBatch.cmds.push({ op: 'L', to: pts[k] })
    if (closed) strokeBatch.cmds.push({ op: 'Z' })
  }

  for (let i = 0; i < items.length; i++) {
    const it = items[i]
    if (it.kind === 'face') {
      const pts: Point[] = it.rawPts.map(([px, py]) => qClamp([ox + px * scale, oy + py * scale], 9))
      pushFillPoly(pts, it.role, it.tone)
      if (it.edge && it.edge !== 'none') {
        pushStrokePoly(pts, it.edgeRole ?? it.role, it.edge, undefined, true, undefined)
      }
    } else if (it.kind === 'wire') {
      const pts: Point[] = it.rawPts.map(([px, py]) => qClamp([ox + px * scale, oy + py * scale], 9))
      pushStrokePoly(pts, it.role, it.stroke, it.dash, it.closed, it.emphasis)
    } else {
      flushFill()
      flushStroke()
      const [px, py] = it.rawPts[0]
      const rawR = it.worldRadius ? (it.radius ?? 6) * scale : (it.radius ?? 2.5)
      const r = round1(max(1.8, min(14, rawR)))
      const pad = Math.ceil(r) + 9
      const pt = qClamp([ox + px * scale, oy + py * scale], pad)
      if (it.glossy) {
        marks.push(
          dotMark(pt, r, it.role, 'shade'),
          dotMark([round1(pt[0] - r * 0.28), round1(pt[1] - r * 0.28)], round1(max(1.1, r * 0.34)), it.role, 'mist'),
          { kind: 'circle', center: pt, radius: r, role: it.role, stroke: 'fine' },
        )
      } else {
        marks.push(dotMark(pt, r, it.role, it.tone))
      }
    }
  }
  flushFill()
  flushStroke()

  // Emit grouped crease/silhouette overlay strokes in ~2-4 compound PathMarks instead of 150+ polylines
  if (creaseWires.length > 0) {
    const grouped = new Map<string, { role: InkRole; stroke: StrokeTier | undefined; emphasis: boolean | undefined; cmds: PathCommand[] }>()
    for (let i = 0; i < creaseWires.length; i++) {
      const w = creaseWires[i]
      const key = `${w.role}|${w.stroke ?? ''}|${w.emphasis ? 1 : 0}`
      let g = grouped.get(key)
      if (!g) {
        g = { role: w.role, stroke: w.stroke, emphasis: w.emphasis, cmds: [] }
        grouped.set(key, g)
      }
      const p0 = qClamp([ox + w.rawPts[0][0] * scale, oy + w.rawPts[0][1] * scale], 9)
      const p1 = qClamp([ox + w.rawPts[1][0] * scale, oy + w.rawPts[1][1] * scale], 9)
      g.cmds.push({ op: 'M', to: p0 }, { op: 'L', to: p1 })
    }
    for (const g of grouped.values()) {
      marks.push({
        kind: 'path',
        commands: g.cmds,
        role: g.role,
        paint: 'stroke',
        ...(g.stroke ? { stroke: g.stroke } : {}),
        ...(g.emphasis ? { emphasis: true } : {}),
      })
    }
  }

  return marks
}

/** Builds a shaded quad mesh from any parametric surface (u, v) in [0, 1]^2 -> Vec3. */
export function parametricSurface3D(
  fn: (u: number, v: number) => Vec3,
  uSteps: number,
  vSteps: number,
  opts: {
    role?: InkRole
    accentFn?: (u: number, v: number) => boolean
    edge?: Face3D['edge']
    cull?: boolean
  } = {},
): Face3D[] {
  const grid: Vec3[][] = []
  for (let j = 0; j <= vSteps; j++) {
    const v = j / vSteps
    const row: Vec3[] = []
    for (let i = 0; i <= uSteps; i++) {
      row.push(fn(i / uSteps, v))
    }
    grid.push(row)
  }
  const faces: Face3D[] = []
  for (let j = 0; j < vSteps; j++) {
    for (let i = 0; i < uSteps; i++) {
      const accent = opts.accentFn?.((i + 0.5) / uSteps, (j + 0.5) / vSteps) ?? false
      faces.push({
        verts: [grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]],
        role: accent ? 'accent' : (opts.role ?? 'ink'),
        edge: opts.edge ?? 'auto',
        cull: opts.cull,
      })
    }
  }
  return faces
}

/**
 * Engineering lathe / surface-of-revolution around the Y axis, with optional
 * architectural/mechanical cutaway (sweep < 2π) and capped cutaway section walls.
 */
export function revolvedSolid3D(
  profile: readonly (readonly [number, number])[],
  segments: number,
  opts: {
    sweep?: number
    startAngle?: number
    role?: InkRole
    cutRole?: InkRole
    accentBand?: (idx: number) => boolean
    axis?: 'y' | 'x' | 'z'
    cull?: boolean
    edge?: Face3D['edge']
    offset?: Vec3
  } = {},
): Face3D[] {
  const sweep = opts.sweep ?? tau
  const a0 = opts.startAngle ?? 0
  const axis = opts.axis ?? 'y'
  const off = opts.offset ?? ([0, 0, 0] as const)
  const mapPt = (r: number, h: number, a: number): Vec3 => {
    const ca = r * cos(a)
    const sa = r * sin(a)
    if (axis === 'x') return [off[0] + h, off[1] + ca, off[2] + sa]
    if (axis === 'z') return [off[0] + ca, off[1] + sa, off[2] + h]
    return [off[0] + ca, off[1] + h, off[2] + sa]
  }
  const faces: Face3D[] = []
  for (let s = 0; s < segments; s++) {
    const ang0 = a0 + (sweep * s) / segments
    const ang1 = a0 + (sweep * (s + 1)) / segments
    for (let p = 0; p + 1 < profile.length; p++) {
      const [r0, h0] = profile[p]
      const [r1, h1] = profile[p + 1]
      const accent = opts.accentBand?.(p) ?? false
      faces.push({
        verts: [mapPt(r0, h0, ang0), mapPt(r0, h0, ang1), mapPt(r1, h1, ang1), mapPt(r1, h1, ang0)],
        role: accent ? 'accent' : (opts.role ?? 'ink'),
        edge: opts.edge ?? 'auto',
        cull: opts.cull,
      })
    }
  }
  // Cutaway cross-section end walls when sweep < 2π
  if (sweep < tau - 0.05 && profile.length >= 2) {
    for (const ang of [a0, a0 + sweep]) {
      const wall: Vec3[] = []
      for (const [r, h] of profile) wall.push(mapPt(r, h, ang))
      // Close back toward inner axis if open profile
      if (profile[profile.length - 1][0] > 0.01) wall.push(mapPt(0, profile[profile.length - 1][1], ang))
      if (profile[0][0] > 0.01) wall.push(mapPt(0, profile[0][1], ang))
      faces.push({
        verts: wall,
        role: opts.cutRole ?? 'accent',
        tone: 'shade',
        edge: 'fine',
      })
    }
  }
  return faces
}

/**
 * Parallel-transport (Bishop frame) 3D swept variable-radius tube along any space curve.
 * Zero gimbal-lock flips — ideal for knots, tentacles, hoses, coils, spines, and vessels.
 */
export function sweptTube3D(
  curve: (t: number) => Vec3,
  radiusFn: (t: number) => number,
  lengthSteps: number,
  radialSteps: number,
  opts: {
    closed?: boolean
    role?: InkRole
    accentEvery?: number
    edge?: Face3D['edge']
    cull?: boolean
  } = {},
): Face3D[] {
  const closed = opts.closed ?? false
  const pts: Vec3[] = []
  for (let i = 0; i <= lengthSteps; i++) pts.push(curve(i / lengthSteps))

  const tangents: Vec3[] = pts.map((_, i) => {
    const prev = i === 0 ? (closed ? pts[lengthSteps - 1] : pts[0]) : pts[i - 1]
    const next = i === lengthSteps ? (closed ? pts[1] : pts[lengthSteps]) : pts[i + 1]
    return norm3(sub3(next, prev))
  })

  // Initial orthogonal normal via least-aligned basis axis
  const t0 = tangents[0]
  const ref: Vec3 = abs(t0[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]
  let normal = norm3(cross3(t0, ref))
  let binormal = norm3(cross3(t0, normal))

  const rings: Vec3[][] = []
  for (let i = 0; i <= lengthSteps; i++) {
    if (i > 0) {
      // Parallel transport previous normal onto plane perpendicular to tangents[i]
      const ti = tangents[i]
      const proj = sub3(normal, mul3(ti, dot3(normal, ti)))
      const len = hypot(proj[0], proj[1], proj[2])
      if (len > 1e-6) {
        normal = [proj[0] / len, proj[1] / len, proj[2] / len]
        binormal = norm3(cross3(ti, normal))
      }
    }
    const r = radiusFn(i / lengthSteps)
    const ring: Vec3[] = []
    for (let j = 0; j < radialSteps; j++) {
      const a = (tau * j) / radialSteps
      const ca = cos(a) * r
      const sa = sin(a) * r
      ring.push(add3(pts[i], add3(mul3(normal, ca), mul3(binormal, sa))))
    }
    rings.push(ring)
  }

  const faces: Face3D[] = []
  for (let i = 0; i < lengthSteps; i++) {
    const r0 = rings[i]
    const r1 = rings[i + 1]
    const accent = opts.accentEvery ? i % opts.accentEvery === 0 : false
    for (let j = 0; j < radialSteps; j++) {
      const jn = (j + 1) % radialSteps
      faces.push({
        verts: [r0[j], r0[jn], r1[jn], r1[j]],
        role: accent ? 'accent' : (opts.role ?? 'ink'),
        edge: opts.edge ?? 'auto',
        cull: opts.cull,
      })
    }
  }
  return faces
}

/** Shaded 3D extruded prism from any 2D polygon between z0 and z1 (or y0..y1). */
export function extrudedPrism3D(
  poly: readonly (readonly [number, number])[],
  h0: number,
  h1: number,
  opts: {
    axis?: 'y' | 'z'
    role?: InkRole
    capRole?: InkRole
    edge?: Face3D['edge']
    cull?: boolean
    taper?: number
  } = {},
): Face3D[] {
  const axis = opts.axis ?? 'y'
  const taper = opts.taper ?? 1
  let cx = 0, cy = 0
  for (const [x, y] of poly) {
    cx += x
    cy += y
  }
  cx /= poly.length
  cy /= poly.length
  const bot: Vec3[] = poly.map(([x, y]) => (axis === 'y' ? [x, h0, y] : [x, y, h0]))
  const top: Vec3[] = poly.map(([x, y]) => {
    const tx = cx + (x - cx) * taper
    const ty = cy + (y - cy) * taper
    return axis === 'y' ? [tx, h1, ty] : [tx, ty, h1]
  })
  const faces: Face3D[] = []
  for (let i = 0; i < poly.length; i++) {
    const n = (i + 1) % poly.length
    faces.push({
      verts: [bot[i], bot[n], top[n], top[i]],
      role: opts.role ?? 'ink',
      edge: opts.edge ?? 'auto',
      cull: opts.cull,
    })
  }
  faces.push(
    { verts: top, role: opts.capRole ?? opts.role ?? 'ink', edge: opts.edge ?? 'fine', cull: opts.cull },
    { verts: [...bot].reverse(), role: opts.role ?? 'ink', edge: opts.edge ?? 'fine', cull: opts.cull },
  )
  return faces
}

/** Shaded 3D box centered at [cx, cy, cz] with extents [sx, sy, sz]. */
export function box3D(
  center: Vec3,
  size: Vec3,
  opts: { role?: InkRole; topRole?: InkRole; edge?: Face3D['edge'] } = {},
): Face3D[] {
  const [cx, cy, cz] = center
  const hx = size[0] * 0.5, hy = size[1] * 0.5, hz = size[2] * 0.5
  const poly: Array<[number, number]> = [
    [cx - hx, cz - hz],
    [cx + hx, cz - hz],
    [cx + hx, cz + hz],
    [cx - hx, cz + hz],
  ]
  return extrudedPrism3D(poly, cy - hy, cy + hy, {
    axis: 'y',
    role: opts.role,
    capRole: opts.topRole,
    edge: opts.edge ?? 'fine',
  })
}

/** Shaded 3D cylinder / tapered frustum between arbitrary 3D endpoints a and b. */
export function cylinder3D(
  a: Vec3,
  b: Vec3,
  r0: number,
  r1 = r0,
  segs = 10,
  opts: { role?: InkRole; capRole?: InkRole; edge?: Face3D['edge'] } = {},
): Face3D[] {
  const dir = sub3(b, a)
  const len = hypot(dir[0], dir[1], dir[2])
  if (len < 1e-6) return []
  const t = mul3(dir, 1 / len)
  const ref: Vec3 = abs(t[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]
  const u = norm3(cross3(t, ref))
  const v = norm3(cross3(t, u))
  const ring0: Vec3[] = []
  const ring1: Vec3[] = []
  for (let i = 0; i < segs; i++) {
    const ang = (tau * i) / segs
    const ca = cos(ang), sa = sin(ang)
    ring0.push(add3(a, add3(mul3(u, ca * r0), mul3(v, sa * r0))))
    ring1.push(add3(b, add3(mul3(u, ca * r1), mul3(v, sa * r1))))
  }
  const faces: Face3D[] = []
  for (let i = 0; i < segs; i++) {
    const n = (i + 1) % segs
    faces.push({
      verts: [ring0[i], ring0[n], ring1[n], ring1[i]],
      role: opts.role ?? 'ink',
      edge: opts.edge ?? 'auto',
    })
  }
  if (r1 > 0.05) faces.push({ verts: ring1, role: opts.capRole ?? opts.role ?? 'ink', edge: 'fine' })
  if (r0 > 0.05) faces.push({ verts: [...ring0].reverse(), role: opts.role ?? 'ink', edge: 'fine' })
  return faces
}

/** Shaded ellipsoid / sphere built as a clean quad mesh. */
export function sphere3D(
  center: Vec3,
  rx: number,
  ry = rx,
  rz = rx,
  uSteps = 12,
  vSteps = 8,
  opts: { role?: InkRole; edge?: Face3D['edge']; cull?: boolean } = {},
): Face3D[] {
  return parametricSurface3D(
    (u, v) => {
      const a = u * tau
      const b = (v - 0.5) * PI
      return [center[0] + rx * cos(b) * cos(a), center[1] + ry * sin(b), center[2] + rz * cos(b) * sin(a)]
    },
    uSteps,
    vSteps,
    opts,
  )
}

/** Geodesic icosahedral sphere / dome (frequency 1 or 2). */
export function geodesicSphere3D(
  center: Vec3,
  radius: number,
  subdiv: 0 | 1 | 2 = 1,
  opts: { role?: InkRole; hemisphere?: boolean; edge?: Face3D['edge']; accentEvery?: number } = {},
): Face3D[] {
  const phi = (1 + sqrt(5)) / 2
  const rawBaseV: Vec3[] = [
    [-1, phi, 0], [1, phi, 0], [-1, -phi, 0], [1, -phi, 0],
    [0, -1, phi], [0, 1, phi], [0, -1, -phi], [0, 1, -phi],
    [phi, 0, -1], [phi, 0, 1], [-phi, 0, -1], [-phi, 0, 1],
  ]
  const baseV: Vec3[] = rawBaseV.map(norm3)
  let tris: Array<[Vec3, Vec3, Vec3]> = [
    [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11],
    [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
    [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9],
    [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1],
  ].map(([a, b, c]) => [baseV[a], baseV[b], baseV[c]])

  for (let s = 0; s < subdiv; s++) {
    const next: Array<[Vec3, Vec3, Vec3]> = []
    for (const [a, b, c] of tris) {
      const ab = norm3(add3(a, b))
      const bc = norm3(add3(b, c))
      const ca = norm3(add3(c, a))
      next.push([a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca])
    }
    tris = next
  }

  const faces: Face3D[] = []
  for (let i = 0; i < tris.length; i++) {
    const [a, b, c] = tris[i]
    if (opts.hemisphere && (a[1] + b[1] + c[1]) / 3 < -0.05) continue
    faces.push({
      verts: [
        add3(center, mul3(a, radius)),
        add3(center, mul3(b, radius)),
        add3(center, mul3(c, radius)),
      ],
      role: opts.accentEvery && i % opts.accentEvery === 0 ? 'accent' : (opts.role ?? 'ink'),
      edge: opts.edge ?? 'fine',
      cull: true,
    })
  }
  return faces
}

/**
 * True Marching-Squares 2D scalar-field isoline extractor with linear edge interpolation
 * and polyline stitching (produces smooth, compact contours instead of fragmented segments).
 */
export function marchingSquaresContours(
  field: (x: number, y: number) => number,
  levels: readonly number[],
  opts: {
    cols?: number
    rows?: number
    x0?: number
    y0?: number
    w?: number
    h?: number
    accentIndices?: readonly number[]
    stroke?: StrokeTier
    dashIndices?: readonly number[]
  } = {},
): Mark[] {
  const cols = opts.cols ?? 44
  const rows = opts.rows ?? 34
  const x0 = opts.x0 ?? 22
  const y0 = opts.y0 ?? 18
  const w = opts.w ?? 276
  const h = opts.h ?? 204
  const accentSet = new Set(opts.accentIndices ?? [])
  const dashSet = new Set(opts.dashIndices ?? [])

  // Pre-evaluate scalar grid once across all contour levels
  const grid = new Float64Array((cols + 1) * (rows + 1))
  const idx = (c: number, r: number) => r * (cols + 1) + c
  for (let r = 0; r <= rows; r++) {
    const ny = (r / rows) * 2 - 1
    for (let c = 0; c <= cols; c++) {
      const nx = (c / cols) * 2 - 1
      grid[idx(c, r)] = field(nx, ny)
    }
  }

  const marks: Mark[] = []
  const dx = w / cols
  const dy = h / rows

  // Edge table for 16 marching-squares cases (edges: 0=top, 1=right, 2=bottom, 3=left)
  const TABLE: ReadonlyArray<ReadonlyArray<[number, number]>> = [
    [],
    [[3, 2]],
    [[2, 1]],
    [[3, 1]],
    [[0, 1]],
    [[3, 0], [2, 1]],
    [[0, 2]],
    [[3, 0]],
    [[0, 3]],
    [[0, 2]],
    [[0, 1], [3, 2]],
    [[0, 1]],
    [[1, 3]],
    [[1, 2]],
    [[2, 3]],
    [],
  ]

  const keyPt = (x: number, y: number) => `${Math.round(x * 10)},${Math.round(y * 10)}`

  for (let li = 0; li < levels.length; li++) {
    const iso = levels[li]
    const segs: Array<[Point, Point]> = []

    for (let r = 0; r < rows; r++) {
      const py0 = y0 + r * dy
      const py1 = py0 + dy
      for (let c = 0; c < cols; c++) {
        const vTL = grid[idx(c, r)]
        const vTR = grid[idx(c + 1, r)]
        const vBR = grid[idx(c + 1, r + 1)]
        const vBL = grid[idx(c, r + 1)]
        const mask = (vTL >= iso ? 8 : 0) | (vTR >= iso ? 4 : 0) | (vBR >= iso ? 2 : 0) | (vBL >= iso ? 1 : 0)
        const pairs = TABLE[mask]
        if (pairs.length === 0) continue

        const px0 = x0 + c * dx
        const px1 = px0 + dx
        const interp = (va: number, vb: number) => {
          const d = vb - va
          return abs(d) < 1e-9 ? 0.5 : max(0, min(1, (iso - va) / d))
        }
        const edgePt = (e: number): Point => {
          if (e === 0) return [px0 + dx * interp(vTL, vTR), py0]
          if (e === 1) return [px1, py0 + dy * interp(vTR, vBR)]
          if (e === 2) return [px0 + dx * interp(vBL, vBR), py1]
          return [px0, py0 + dy * interp(vTL, vBL)]
        }
        for (const [eA, eB] of pairs) {
          segs.push([qClamp(edgePt(eA)), qClamp(edgePt(eB))])
        }
      }
    }

    // Stitch contiguous segments into clean polylines
    const adj = new Map<string, number[]>()
    const addAdj = (k: string, sIdx: number) => {
      let arr = adj.get(k)
      if (!arr) {
        arr = []
        adj.set(k, arr)
      }
      arr.push(sIdx)
    }
    for (let i = 0; i < segs.length; i++) {
      addAdj(keyPt(segs[i][0][0], segs[i][0][1]), i)
      addAdj(keyPt(segs[i][1][0], segs[i][1][1]), i)
    }

    const used = new Uint8Array(segs.length)
    const isAccent = accentSet.has(li)
    const isDash = dashSet.has(li)
    const role: InkRole = isAccent ? 'accent' : 'ink'
    const stroke: StrokeTier = isAccent ? 'fine' : (opts.stroke ?? 'hairline')

    for (let i = 0; i < segs.length; i++) {
      if (used[i]) continue
      used[i] = 1
      const chain: Point[] = [segs[i][0], segs[i][1]]

      // Extend forward
      for (;;) {
        const tail = chain[chain.length - 1]
        const list = adj.get(keyPt(tail[0], tail[1]))
        let found = -1
        if (list) {
          for (const sIdx of list) {
            if (!used[sIdx]) {
              found = sIdx
              break
            }
          }
        }
        if (found === -1) break
        used[found] = 1
        const [a, b] = segs[found]
        const dA = hypot(a[0] - tail[0], a[1] - tail[1])
        const dB = hypot(b[0] - tail[0], b[1] - tail[1])
        chain.push(dA < dB ? b : a)
      }

      // Extend backward
      for (;;) {
        const head = chain[0]
        const list = adj.get(keyPt(head[0], head[1]))
        let found = -1
        if (list) {
          for (const sIdx of list) {
            if (!used[sIdx]) {
              found = sIdx
              break
            }
          }
        }
        if (found === -1) break
        used[found] = 1
        const [a, b] = segs[found]
        const dA = hypot(a[0] - head[0], a[1] - head[1])
        const dB = hypot(b[0] - head[0], b[1] - head[1])
        chain.unshift(dA < dB ? b : a)
      }

      const closed = chain.length > 3 && hypot(chain[0][0] - chain[chain.length - 1][0], chain[0][1] - chain[chain.length - 1][1]) < 1.2
      marks.push(
        strokeLine(closed ? chain.slice(0, -1) : chain, role, {
          closed,
          stroke,
          ...(isDash ? { dash: 'dashed' as const } : {}),
        }),
      )
    }
  }

  return marks
}

/** True scanline-clipped copperplate cross-hatching inside any arbitrary 2D polygon. */
export function hatchPolygon2D(
  polygon: readonly Point[],
  angle = PI / 4,
  spacing = 6,
  role: InkRole = 'ink',
  stroke: StrokeTier = 'hairline',
): Mark[] {
  if (polygon.length < 3) return []
  const ca = cos(angle), sa = sin(angle)
  // Rotate polygon into scanline-aligned space
  const rot = polygon.map(([x, y]): [number, number] => [x * ca + y * sa, -x * sa + y * ca])
  let minY = Infinity, maxY = -Infinity
  for (const [, ry] of rot) {
    if (ry < minY) minY = ry
    if (ry > maxY) maxY = ry
  }
  const marks: Mark[] = []
  const start = floor(minY / spacing) * spacing + spacing * 0.5
  for (let y = start; y < maxY; y += spacing) {
    const xs: number[] = []
    for (let i = 0; i < rot.length; i++) {
      const [x1, y1] = rot[i]
      const [x2, y2] = rot[(i + 1) % rot.length]
      if ((y1 <= y && y2 > y) || (y2 <= y && y1 > y)) {
        xs.push(x1 + ((y - y1) * (x2 - x1)) / (y2 - y1))
      }
    }
    xs.sort((a, b) => a - b)
    for (let i = 0; i + 1 < xs.length; i += 2) {
      if (xs[i + 1] - xs[i] < 1.5) continue
      const p0 = clampPoint([xs[i] * ca - y * sa, xs[i] * sa + y * ca])
      const p1 = clampPoint([xs[i + 1] * ca - y * sa, xs[i + 1] * sa + y * ca])
      marks.push(strokeLine([p0, p1], role, { stroke }))
    }
  }
  return marks
}

/**
 * Generates a realistic shaded organic/biomechanical body from paired upper & lower
 * silhouette contours, automatically adding dorsal counter-shading, lateral rib contours,
 * and a crisp anatomical silhouette outline.
 */
export function shadedSilhouette2D(
  upper: readonly Point[],
  lower: readonly Point[],
  opts: {
    role?: InkRole
    accentRole?: InkRole
    ribs?: number
    hatch?: boolean
    dorsalBand?: boolean
  } = {},
): Mark[] {
  const role = opts.role ?? 'ink'
  const marks: Mark[] = []
  const outline: Point[] = [...upper, ...[...lower].reverse()].map((p) => clampPoint(p))
  marks.push(polyFill(outline, role, 'wash'))

  // Automatic dorsal-ventral counter-shading band (upper 38% darker like real marine/fauna lighting)
  if (opts.dorsalBand !== false && upper.length === lower.length) {
    const mid: Point[] = upper.map((u, i) => [u[0] * 0.62 + lower[i][0] * 0.38, u[1] * 0.62 + lower[i][1] * 0.38])
    const dorsal: Point[] = [...upper, ...mid.reverse()].map((p) => clampPoint(p))
    marks.push(polyFill(dorsal, role, 'shade'))
  }

  // Optional contour ribs / anatomical banding across body thickness
  if (opts.ribs && opts.ribs > 0 && upper.length === lower.length) {
    const n = upper.length
    for (let r = 1; r <= opts.ribs; r++) {
      const t = r / (opts.ribs + 1)
      const idx = min(n - 1, Math.round(t * (n - 1)))
      const u = upper[idx]
      const l = lower[idx]
      const mx = (u[0] + l[0]) * 0.5 + (u[1] - l[1]) * 0.12
      const my = (u[1] + l[1]) * 0.5
      marks.push(strokeLine([clampPoint(u), clampPoint([mx, my]), clampPoint(l)], role, { stroke: 'hairline' }))
    }
  }

  if (opts.hatch) {
    marks.push(...hatchPolygon2D(outline, PI / 3, 7, role, 'hairline'))
  }

  marks.push(strokeLine(outline, role, { closed: true }))
  return marks
}

export interface LoftStation {
  x: number
  y?: number
  z?: number
  rx: number
  ry: number
  shape?: 'ellipse' | 'chined' | 'arch' | 'flatbot'
}

/**
 * Smoothly lofts a closed 3D hull across cross-section stations along the X axis
 * (ideal for aircraft fuselages, spaceplanes, race cars, ships, whales, dinosaurs, and instruments).
 */
export function loftedHull3D(
  stations: readonly LoftStation[],
  radialSteps = 12,
  opts: {
    role?: InkRole
    accentBand?: (idx: number) => boolean
    edge?: Face3D['edge']
    cull?: boolean
  } = {},
): Face3D[] {
  const ringFor = (st: LoftStation): Vec3[] => {
    const cy = st.y ?? 0
    const cz = st.z ?? 0
    const pts: Vec3[] = []
    for (let j = 0; j < radialSteps; j++) {
      const a = (tau * j) / radialSteps
      let ca = cos(a)
      let sa = sin(a)
      if (st.shape === 'flatbot' && sa < 0) sa *= 0.35
      else if (st.shape === 'chined') {
        ca = Math.sign(ca) * Math.pow(abs(ca), 0.72)
        sa = Math.sign(sa) * Math.pow(abs(sa), 0.72)
      } else if (st.shape === 'arch' && sa < 0) {
        sa *= 0.15
      }
      pts.push([st.x, cy + st.ry * sa, cz + st.rx * ca])
    }
    return pts
  }

  const rings = stations.map(ringFor)
  const faces: Face3D[] = []
  for (let i = 0; i + 1 < rings.length; i++) {
    const r0 = rings[i]
    const r1 = rings[i + 1]
    const accent = opts.accentBand?.(i) ?? false
    for (let j = 0; j < radialSteps; j++) {
      const jn = (j + 1) % radialSteps
      faces.push({
        verts: [r0[j], r0[jn], r1[jn], r1[j]],
        role: accent ? 'accent' : (opts.role ?? 'ink'),
        edge: opts.edge ?? 'auto',
        cull: opts.cull,
      })
    }
  }
  return faces
}

/**
 * Shaded 3D ball-and-stick molecular builder supporting single, double, and triple bonds
 * with automatic element-based ink role accenting and depth-sorted spheres.
 */
export function molecule3D(
  atoms: ReadonlyArray<{ pos: Vec3; r?: number; accent?: boolean }>,
  bonds: ReadonlyArray<readonly [number, number, (1 | 2 | 3)?]>,
  cam: Camera3D = {},
): Mark[] {
  const wires: Wire3D[] = []
  const dots: Dot3D[] = []
  for (const [ia, ib, order = 1] of bonds) {
    const a = atoms[ia].pos
    const b = atoms[ib].pos
    if (order === 1) {
      wires.push({ pts: [a, b], role: 'ink', emphasis: true })
    } else {
      const dir = sub3(b, a)
      const ref: Vec3 = abs(dir[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]
      const off = mul3(norm3(cross3(dir, ref)), order === 2 ? 2.4 : 3.0)
      wires.push(
        { pts: [add3(a, off), add3(b, off)], role: 'accent', stroke: 'fine', emphasis: true },
        { pts: [sub3(a, off), sub3(b, off)], role: 'accent', stroke: 'fine', emphasis: true },
      )
      if (order === 3) wires.push({ pts: [a, b], role: 'ink', stroke: 'fine' })
    }
  }
  for (const atom of atoms) {
    dots.push({
      pt: atom.pos,
      radius: (atom.r ?? 7.5) * 0.95,
      role: atom.accent ? 'accent' : 'ink',
      glossy: true,
      worldRadius: true,
    })
  }
  return renderScene3D({ faces: [], wires, dots }, { shadow: true, padX: 26, padY: 22, ...cam })
}
