import type { FillTone, InkRole, Mark, Point, StrokeTier } from './definition'
import {
  clampPoint,
  lightToTone,
  polyFill,
  project3D,
  rotate3D,
  stipplePolygon,
  strokeLine,
  type Camera3D,
  type Face3D,
  type Vec3,
} from './engraving'

const { PI, cos, sin, abs, min, max, hypot } = Math

interface Tri {
  id: number
  faceIdx: number
  v3: [Vec3, Vec3, Vec3]
  v2: [Point, Point, Point]
  z: [number, number, number]
  normal: Vec3
  center3: Vec3
  minX: number
  maxX: number
  minY: number
  maxY: number
  maxZ: number
  front: boolean
}

interface EdgeRecord {
  key: string
  a3: Vec3
  b3: Vec3
  a2: Point
  b2: Point
  za: number
  zb: number
  faces: number[]
  normals: Vec3[]
  frontCount: number
  backCount: number
  role: InkRole
}

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]
const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const norm = (v: Vec3): Vec3 => {
  const len = Math.hypot(v[0], v[1], v[2]) || 1
  return [v[0] / len, v[1] / len, v[2] / len]
}
const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
const scale3 = (v: Vec3, k: number): Vec3 => [v[0] * k, v[1] * k, v[2] * k]

const vertKey = ([x, y, z]: Vec3) => `${Math.round(x * 100)},${Math.round(y * 100)},${Math.round(z * 100)}`
const edgeKey = (a: Vec3, b: Vec3) => {
  const ka = vertKey(a)
  const kb = vertKey(b)
  return ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`
}

/** Möller–Trumbore ray-triangle intersection for analytical crevice ambient occlusion. */
function rayHitsTriangle(origin: Vec3, dir: Vec3, [v0, v1, v2]: readonly [Vec3, Vec3, Vec3], maxDist: number): boolean {
  const e1 = sub(v1, v0)
  const e2 = sub(v2, v0)
  const h = cross(dir, e2)
  const a = dot(e1, h)
  if (abs(a) < 1e-6) return false
  const f = 1 / a
  const s = sub(origin, v0)
  const u = f * dot(s, h)
  if (u < 0 || u > 1) return false
  const q = cross(s, e1)
  const v = f * dot(dir, q)
  if (v < 0 || u + v > 1) return false
  const t = f * dot(e2, q)
  return t > 0.6 && t < maxDist
}

/** Deterministic Fibonacci hemisphere directions aligned around a surface normal. */
function hemisphereRays(normal: Vec3, count: number): Vec3[] {
  const ref: Vec3 = abs(normal[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]
  const t1 = norm(cross(ref, normal))
  const t2 = cross(normal, t1)
  const golden = PI * (3 - Math.sqrt(5))
  const dirs: Vec3[] = []
  for (let i = 0; i < count; i++) {
    const y = (i + 0.5) / count // (0, 1)
    const r = Math.sqrt(max(0, 1 - y * y))
    const theta = golden * i
    const x = cos(theta) * r
    const z = sin(theta) * r
    dirs.push(
      norm([
        t1[0] * x + t2[0] * z + normal[0] * y,
        t1[1] * x + t2[1] * z + normal[1] * y,
        t1[2] * x + t2[2] * z + normal[2] * y,
      ]),
    )
  }
  return dirs
}

/** Exact 2D segment-segment intersection returning parameter t along (a -> b), or -1. */
function segIntersectT(a: Point, b: Point, c: Point, d: Point): number {
  const dx = b[0] - a[0]
  const dy = b[1] - a[1]
  const ex = d[0] - c[0]
  const ey = d[1] - c[1]
  const denom = dx * ey - dy * ex
  if (abs(denom) < 1e-8) return -1
  const qx = c[0] - a[0]
  const qy = c[1] - a[1]
  const t = (qx * ey - qy * ex) / denom
  const u = (qx * dy - qy * dx) / denom
  if (t > 1e-4 && t < 1 - 1e-4 && u >= -1e-4 && u <= 1 + 1e-4) return t
  return -1
}

/** Tests if 2D point p lies inside triangle v2 and returns interpolated screen-space depth z. */
function pointInTriDepth([px, py]: Point, tri: Tri): number | null {
  if (px < tri.minX - 0.1 || px > tri.maxX + 0.1 || py < tri.minY - 0.1 || py > tri.maxY + 0.1) return null
  const [a, b, c] = tri.v2
  const v0x = c[0] - a[0]
  const v0y = c[1] - a[1]
  const v1x = b[0] - a[0]
  const v1y = b[1] - a[1]
  const v2x = px - a[0]
  const v2y = py - a[1]
  const dot00 = v0x * v0x + v0y * v0y
  const dot01 = v0x * v1x + v0y * v1y
  const dot02 = v0x * v2x + v0y * v2y
  const dot11 = v1x * v1x + v1y * v1y
  const dot12 = v1x * v2x + v1y * v2y
  const denom = dot00 * dot11 - dot01 * dot01
  if (abs(denom) < 1e-8) return null
  const inv = 1 / denom
  const u = (dot11 * dot02 - dot01 * dot12) * inv
  const v = (dot00 * dot12 - dot01 * dot02) * inv
  if (u >= -1e-4 && v >= -1e-4 && u + v <= 1 + 1e-4) {
    return tri.z[0] + v * (tri.z[1] - tri.z[0]) + u * (tri.z[2] - tri.z[0])
  }
  return null
}

/** 2D Monotone-Chain Convex Hull for crisp ground cast shadow silhouettes. */
function convexHull2D(points: readonly Point[]): Point[] {
  if (points.length <= 3) return [...points]
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const cross2 = (o: Point, a: Point, b: Point) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
  const lower: Point[] = []
  for (const p of sorted) {
    while (lower.length >= 2 && cross2(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) lower.pop()
    lower.push(p)
  }
  const upper: Point[] = []
  for (let i = sorted.length - 1; i >= 0; i--) {
    const p = sorted[i]
    while (upper.length >= 2 && cross2(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) upper.pop()
    upper.push(p)
  }
  lower.pop()
  upper.pop()
  return [...lower, ...upper]
}

export interface HlrOptions {
  lightDir?: Vec3
  /** Dihedral angle threshold in degrees for sharp crease edge extraction (default 26°). */
  creaseAngleDeg?: number
  /** Draw hidden occluded edges as faint dashed guide lines. */
  showHidden?: boolean
  /** Enable analytical ray-cast ambient occlusion in crevices (default true). */
  ambientOcclusion?: boolean
  /** Number of Fibonacci hemisphere AO rays per face (default 10). */
  aoRays?: number
  /** AO occlusion search radius in 3D model units (default 55). */
  aoRadius?: number
  /** Modulate silhouette line weight by light direction (thicker on shadow side). */
  lightModulatedSilhouettes?: boolean
  /** Optional ground plane Y coordinate (in 3D model space, +Y down) for analytical cast shadow. */
  castShadowY?: number
  /** Emit tonal fills on visible faces (default true). Set false for pure technical HLR line art. */
  fillFaces?: boolean
  /** Optional override for face edge stroke tier. */
  creaseStroke?: StrokeTier
  /** Skip back-face culling for open shells (default true = cull back-faces). */
  cullBackfaces?: boolean
}

export interface HlrResult {
  marks: Mark[]
  stats: {
    totalFaces: number
    visibleFaces: number
    silhouetteEdges: number
    creaseEdges: number
    visibleSegments: number
    hiddenSegments: number
  }
}

/**
 * Exact 3D-to-2D Hidden-Line Removal (HLR), Silhouette & Crease Extraction,
 * Analytical Crevice Ambient Occlusion, Light-Modulated Silhouettes, and Cast Shadows.
 */
export function renderHlrMesh(faces: readonly Face3D[], camera: Camera3D, options: HlrOptions = {}): HlrResult {
  const lightDir = norm(options.lightDir ?? [-0.48, -0.62, 0.62])
  const creaseCos = cos(((options.creaseAngleDeg ?? 26) * PI) / 180)
  const cull = options.cullBackfaces ?? true
  const doAO = options.ambientOcclusion ?? true
  const aoRayCount = options.aoRays ?? 10
  const aoRadius = options.aoRadius ?? 55
  const fillFaces = options.fillFaces ?? true
  const lightMod = options.lightModulatedSilhouettes ?? true
  const creaseStroke = options.creaseStroke ?? 'fine'

  const marks: Mark[] = []

  // 1. Optional Analytical Ground Cast Shadow projected along -lightDir onto y = castShadowY
  if (options.castShadowY !== undefined) {
    const gy = options.castShadowY
    const lDir = norm(options.lightDir ?? [-0.48, -0.62, 0.62])
    // Ensure light has an upward component (-y in screen/model coords) so shadow projects downward onto y = gy
    const ly = lDir[1] < -0.1 ? lDir[1] : -0.65
    const shadowPts: Point[] = []
    for (const face of faces) {
      for (const v of face.vertices) {
        if (v[1] <= gy + 2) {
          const t = (gy - v[1]) / -ly
          const sv: Vec3 = [v[0] - lDir[0] * t * 0.55, gy, v[2] - lDir[2] * t * 0.55]
          shadowPts.push(project3D(sv, camera).pt)
        }
      }
    }
    const hull = convexHull2D(shadowPts)
    if (hull.length >= 3) {
      marks.push(polyFill(hull, 'ink', 'mist'))
      marks.push(
        ...stipplePolygon(hull, {
          samples: 140,
          maxDots: 48,
          minRadius: 0.38,
          maxRadius: 0.78,
          role: 'ink',
          tone: 'shade',
          density: () => 0.42,
        }),
      )
    }
  }

  // 2. Transform faces, build triangles, and extract shared outer edges
  const tris: Tri[] = []
  const faceMeta: {
    face: Face3D
    pts2: Point[]
    rot3: Vec3[]
    zAvg: number
    normal: Vec3
    front: boolean
    ao: number
  }[] = []
  const edgeMap = new Map<string, EdgeRecord>()

  for (let fi = 0; fi < faces.length; fi++) {
    const face = faces[fi]
    if (face.vertices.length < 3) continue
    const rot3 = face.vertices.map((v) => rotate3D(v, camera))
    const proj = face.vertices.map((v) => project3D(v, camera))
    const pts2 = proj.map((p) => p.pt)
    const zs = proj.map((p) => p.z)

    // Signed 2D area determines front-facing orientation cleanly in screen space
    let area2 = 0
    for (let i = 0; i < pts2.length; i++) {
      const [x1, y1] = pts2[i]
      const [x2, y2] = pts2[(i + 1) % pts2.length]
      area2 += x1 * y2 - x2 * y1
    }
    const front = !cull || face.doubleSided ? true : area2 < 0
    let normal = norm(cross(sub(rot3[1], rot3[0]), sub(rot3[2], rot3[0])))
    if (front && normal[2] < 0) normal = scale3(normal, -1)
    if (!front && normal[2] > 0) normal = scale3(normal, -1)

    const zAvg = zs.reduce((s, z) => s + z, 0) / zs.length
    faceMeta.push({ face, pts2, rot3, zAvg, normal, front, ao: 1 })

    // Fan triangulate polygon for exact occlusion & AO ray tests
    for (let k = 1; k + 1 < rot3.length; k++) {
      const v3: [Vec3, Vec3, Vec3] = [rot3[0], rot3[k], rot3[k + 1]]
      const v2: [Point, Point, Point] = [pts2[0], pts2[k], pts2[k + 1]]
      const tz: [number, number, number] = [zs[0], zs[k], zs[k + 1]]
      const center3: Vec3 = [
        (v3[0][0] + v3[1][0] + v3[2][0]) / 3,
        (v3[0][1] + v3[1][1] + v3[2][1]) / 3,
        (v3[0][2] + v3[1][2] + v3[2][2]) / 3,
      ]
      tris.push({
        id: tris.length,
        faceIdx: fi,
        v3,
        v2,
        z: tz,
        normal,
        center3,
        minX: min(v2[0][0], v2[1][0], v2[2][0]),
        maxX: max(v2[0][0], v2[1][0], v2[2][0]),
        minY: min(v2[0][1], v2[1][1], v2[2][1]),
        maxY: max(v2[0][1], v2[1][1], v2[2][1]),
        maxZ: max(tz[0], tz[1], tz[2]),
        front,
      })
    }

    // Register ONLY outer polygon boundary edges (never internal triangulation diagonals)
    for (let i = 0; i < rot3.length; i++) {
      const next = (i + 1) % rot3.length
      const a3 = rot3[i]
      const b3 = rot3[next]
      const key = edgeKey(a3, b3)
      const existing = edgeMap.get(key)
      if (existing) {
        existing.faces.push(fi)
        existing.normals.push(normal)
        if (front) existing.frontCount++
        else existing.backCount++
      } else {
        edgeMap.set(key, {
          key,
          a3,
          b3,
          a2: pts2[i],
          b2: pts2[next],
          za: zs[i],
          zb: zs[next],
          faces: [fi],
          normals: [normal],
          frontCount: front ? 1 : 0,
          backCount: front ? 0 : 1,
          role: face.role ?? 'ink',
        })
      }
    }
  }

  // 3. Analytical Ray-Cast Ambient Occlusion on front-facing faces
  if (doAO && fillFaces) {
    for (let fi = 0; fi < faceMeta.length; fi++) {
      const fm = faceMeta[fi]
      if (!fm.front) continue
      const cx = fm.rot3.reduce((s, p) => s + p[0], 0) / fm.rot3.length
      const cy = fm.rot3.reduce((s, p) => s + p[1], 0) / fm.rot3.length
      const cz = fm.rot3.reduce((s, p) => s + p[2], 0) / fm.rot3.length
      const origin = add([cx, cy, cz], scale3(fm.normal, 0.8))
      const rays = hemisphereRays(fm.normal, aoRayCount)
      let hits = 0
      for (const dir of rays) {
        for (const tri of tris) {
          if (tri.faceIdx === fi) continue
          // Fast sphere-distance reject before Möller–Trumbore
          const dCenter = sub(tri.center3, origin)
          if (dot(dCenter, dCenter) > (aoRadius + 65) ** 2) continue
          if (rayHitsTriangle(origin, dir, tri.v3, aoRadius)) {
            hits++
            break
          }
        }
      }
      fm.ao = 1 - 0.65 * (hits / aoRayCount)
    }
  }

  // 4. Painter-sorted tonal face fills + hairline face striations (with AO-modulated Lambert tone)
  const frontTris = tris.filter((t) => t.front)
  const visibleFaces = faceMeta.filter((f) => f.front).sort((a, b) => a.zAvg - b.zAvg)

  if (fillFaces) {
    for (const fm of visibleFaces) {
      const role = fm.face.role ?? 'ink'
      const ndotl = max(0, dot(fm.normal, lightDir))
      const light = min(1, (0.2 + 0.8 * ndotl) * fm.ao)
      const tone: FillTone | 'none' = fm.face.tone ?? lightToTone(light)
      if (tone !== 'none') {
        marks.push(polyFill(fm.pts2, role, tone))
      }
      // Subtle hairline striations clipped/inset on quad faces
      if (fm.face.striations && fm.face.striations > 0 && fm.pts2.length === 4) {
        const [p0, p1, p2, p3] = fm.pts2
        const count = Math.floor(fm.face.striations)
        for (let i = 1; i <= count; i++) {
          const t = i / (count + 1)
          const a: Point = [p0[0] + (p3[0] - p0[0]) * t, p0[1] + (p3[1] - p0[1]) * t]
          const b: Point = [p1[0] + (p2[0] - p1[0]) * t, p1[1] + (p2[1] - p1[1]) * t]
          marks.push(
            strokeLine(
              [
                clampPoint([a[0] + (b[0] - a[0]) * 0.08, a[1] + (b[1] - a[1]) * 0.08]),
                clampPoint([a[0] + (b[0] - a[0]) * 0.92, a[1] + (b[1] - a[1]) * 0.92]),
              ],
              role,
              { stroke: 'hairline' },
            ),
          )
        }
      }
    }
  }

  // 5. Extract Silhouette, Boundary, and Sharp-Crease Edges + Exact Screen-Space HLR
  let silhouetteEdges = 0
  let creaseEdges = 0
  let visibleSegments = 0
  let hiddenSegments = 0

  for (const edge of edgeMap.values()) {
    const isBoundary = edge.faces.length === 1 && edge.frontCount === 1
    const isSilhouette = edge.frontCount > 0 && edge.backCount > 0
    let isCrease = false
    if (!isSilhouette && edge.frontCount >= 2 && edge.normals.length >= 2) {
      const cosAng = dot(edge.normals[0], edge.normals[1])
      if (cosAng < creaseCos) isCrease = true
    }
    if (!isBoundary && !isSilhouette && !isCrease) continue
    if (isSilhouette || isBoundary) silhouetteEdges++
    if (isCrease) creaseEdges++

    const eMinX = min(edge.a2[0], edge.b2[0])
    const eMaxX = max(edge.a2[0], edge.b2[0])
    const eMinY = min(edge.a2[1], edge.b2[1])
    const eMaxY = max(edge.a2[1], edge.b2[1])
    const eMinZ = min(edge.za, edge.zb)

    // Collect exact 2D intersection splits against all potentially occluding front triangles
    const splits = [0, 1]
    const candidates: Tri[] = []
    for (const tri of frontTris) {
      if (edge.faces.includes(tri.faceIdx)) continue
      if (tri.maxX < eMinX - 0.5 || tri.minX > eMaxX + 0.5 || tri.maxY < eMinY - 0.5 || tri.minY > eMaxY + 0.5) {
        continue
      }
      if (tri.maxZ < eMinZ - 0.2) continue
      candidates.push(tri)
      for (let i = 0; i < 3; i++) {
        const t = segIntersectT(edge.a2, edge.b2, tri.v2[i], tri.v2[(i + 1) % 3])
        if (t > 0) splits.push(t)
      }
    }

    splits.sort((u, v) => u - v)
    const unique: number[] = [splits[0]]
    for (let i = 1; i < splits.length; i++) {
      if (splits[i] - unique[unique.length - 1] > 1e-3) unique.push(splits[i])
    }

    // Light-modulated silhouette weight: shadow-side silhouettes get primary weight, lit-side get fine
    const avgNormal = norm(edge.normals.reduce((acc, n) => add(acc, n), [0, 0, 0] as Vec3))
    const edgeLight = max(0, dot(avgNormal, lightDir))
    const visibleStroke: StrokeTier | undefined =
      isSilhouette || isBoundary
        ? lightMod && edgeLight > 0.52
          ? 'fine'
          : undefined
        : creaseStroke

    // Test each elementary sub-segment for exact depth visibility
    for (let i = 0; i + 1 < unique.length; i++) {
      const t0 = unique[i]
      const t1 = unique[i + 1]
      const tm = (t0 + t1) * 0.5
      const p0: Point = [edge.a2[0] + (edge.b2[0] - edge.a2[0]) * t0, edge.a2[1] + (edge.b2[1] - edge.a2[1]) * t0]
      const p1: Point = [edge.a2[0] + (edge.b2[0] - edge.a2[0]) * t1, edge.a2[1] + (edge.b2[1] - edge.a2[1]) * t1]
      if (hypot(p1[0] - p0[0], p1[1] - p0[1]) < 0.7) continue
      const pm: Point = [edge.a2[0] + (edge.b2[0] - edge.a2[0]) * tm, edge.a2[1] + (edge.b2[1] - edge.a2[1]) * tm]
      const zm = edge.za + (edge.zb - edge.za) * tm

      let occluded = false
      for (const tri of candidates) {
        const zTri = pointInTriDepth(pm, tri)
        if (zTri !== null && zTri > zm + 0.6) {
          occluded = true
          break
        }
      }

      if (!occluded) {
        visibleSegments++
        marks.push(
          strokeLine([clampPoint(p0), clampPoint(p1)], edge.role, visibleStroke ? { stroke: visibleStroke } : {}),
        )
      } else if (options.showHidden) {
        hiddenSegments++
        marks.push(
          strokeLine([clampPoint(p0), clampPoint(p1)], 'guide', { stroke: 'hairline', dash: 'dashed' }),
        )
      }
    }
  }

  return {
    marks,
    stats: {
      totalFaces: faces.length,
      visibleFaces: visibleFaces.length,
      silhouetteEdges,
      creaseEdges,
      visibleSegments,
      hiddenSegments,
    },
  }
}

/** Convenience: builds a triangulated/quad 3D cylinder / lathe solid for CAD & botanical forms. */
export function buildLatheFaces(
  profile: readonly (readonly [number, number])[], // [radius, y]
  sectors: number,
  options: { role?: InkRole; capTop?: boolean; capBottom?: boolean; offset?: Vec3; striations?: number } = {},
): Face3D[] {
  const faces: Face3D[] = []
  const [ox, oy, oz] = options.offset ?? [0, 0, 0]
  const role = options.role ?? 'ink'
  const tau = 2 * PI

  for (let j = 0; j + 1 < profile.length; j++) {
    const [r0, y0] = profile[j]
    const [r1, y1] = profile[j + 1]
    for (let i = 0; i < sectors; i++) {
      const a0 = (tau * i) / sectors
      const a1 = (tau * (i + 1)) / sectors
      const v0: Vec3 = [ox + r0 * cos(a0), oy + y0, oz + r0 * sin(a0)]
      const v1: Vec3 = [ox + r0 * cos(a1), oy + y0, oz + r0 * sin(a1)]
      const v2: Vec3 = [ox + r1 * cos(a1), oy + y1, oz + r1 * sin(a1)]
      const v3: Vec3 = [ox + r1 * cos(a0), oy + y1, oz + r1 * sin(a0)]
      // Outward screen-space winding (negative signed 2D area when front-facing)
      faces.push({
        vertices: [v0, v3, v2, v1],
        role,
        ...(options.striations ? { striations: options.striations } : {}),
      })
    }
  }
  if (options.capTop && profile.length > 0 && profile[0][0] > 0.2) {
    const [r, y] = profile[0]
    const ring: Vec3[] = Array.from({ length: sectors }, (_, i) => [
      ox + r * cos((tau * i) / sectors),
      oy + y,
      oz + r * sin((tau * i) / sectors),
    ])
    faces.push({ vertices: ring, role })
  }
  if (options.capBottom && profile.length > 0 && profile[profile.length - 1][0] > 0.2) {
    const [r, y] = profile[profile.length - 1]
    const ring: Vec3[] = Array.from({ length: sectors }, (_, i) => [
      ox + r * cos((tau * i) / sectors),
      oy + y,
      oz + r * sin((tau * i) / sectors),
    ])
    faces.push({ vertices: ring.reverse(), role })
  }
  return faces
}
