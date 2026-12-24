import type { Mark, Point, Study } from './definition'
import {
  clampPoint,
  cubicSpline,
  dotMark,
  polyFill,
  strokeLine,
} from './engraving'

const { PI, cos, sin, exp, sqrt, hypot, abs, atan2, min, max, pow } = Math
const tau = 2 * PI

const rot3 = ([x, y, z]: [number, number, number], yaw: number, pitch: number): [number, number, number] => {
  const cy = cos(yaw)
  const sy = sin(yaw)
  const cp = cos(pitch)
  const sp = sin(pitch)
  const x1 = x * cy + z * sy
  const z1 = -x * sy + z * cy
  const y2 = y * cp - z1 * sp
  const z2 = y * sp + z1 * cp
  return [x1, y2, z2]
}
const proj2 = ([x, y]: [number, number, number], [cx, cy]: Point, scale = 1): Point => [cx + x * scale, cy - y * scale]

function formStudy(
  id: string,
  title: string,
  category: Study['category'],
  tags: string[],
  aliases: string[],
  description: string,
  basis: string,
  [label, minV, initial, maxV]: [string, number, number, number],
  draw: (n: number) => Mark[],
  provenance: Study['provenance'] = 'math-derived',
): Study {
  return {
    id,
    title,
    category,
    provenance,
    description,
    basis,
    tags: ['scifi', 'futuristic', ...tags],
    aliases,
    parameters: [{ key: 'detail', label, min: minV, max: maxV, step: 1, initial }],
    model: ({ detail }) => ({ marks: draw(detail) }),
  }
}

// 1. Tesseract 4D Hypercube Projection (paired with 3D model!)
function tesseractHypercube(rotStep: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  const a = 0.25 + rotStep * 0.22
  const b = 0.35 + rotStep * 0.14
  const verts4: [number, number, number, number][] = []
  for (let i = 0; i < 16; i++) {
    verts4.push([i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1, i & 8 ? 1 : -1])
  }
  const proj2 = verts4.map(([x, y, z, w]): [Point, number] => {
    // 4D rotation in XW and YZ planes
    const x1 = x * cos(a) - w * sin(a)
    const w1 = x * sin(a) + w * cos(a)
    const y1 = y * cos(b) - z * sin(b)
    const z1 = y * sin(b) + z * cos(b)
    // Stereographic 4D -> 3D projection
    const s4 = 1.65 / (2.7 - w1)
    const p3 = rot3([x1 * s4, y1 * s4, z1 * s4], 0.42, 0.32)
    const s3 = 72 / (3.4 - p3[2] * 0.45)
    return [clampPoint([cx + p3[0] * s3 * 2.1, cy - p3[1] * s3 * 2.1]), w1]
  })
  // Highlight one inner 4D hyperface cell with translucent fill
  const faceIdx = [0, 1, 3, 2]
  marks.push(polyFill(faceIdx.map((i) => proj2[i][0]), 'accent', 'wash'))
  const outerFace = [8, 9, 11, 10]
  marks.push(polyFill(outerFace.map((i) => proj2[i][0]), 'ink', 'mist'))
  // All 32 edges of the 4-cube (Hamming distance 1)
  for (let i = 0; i < 16; i++) {
    for (let bit = 0; bit < 4; bit++) {
      const j = i ^ (1 << bit)
      if (j > i) {
        const isWEdge = bit === 3
        marks.push(
          strokeLine([proj2[i][0], proj2[j][0]], isWEdge ? 'accent' : 'ink', {
            stroke: isWEdge ? 'fine' : undefined,
          }),
        )
      }
    }
  }
  for (const [p, w] of proj2) {
    marks.push(dotMark(p, w > 0 ? 3.2 : 2.1, w > 0 ? 'accent' : 'ink', 'deep'))
  }
  return marks
}

// 2. Penrose Aperiodic Rhombus Tiling Patch (Robinson Triangle Subdivision)
function penroseTiling(generations: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  const phi = (1 + sqrt(5)) / 2
  type Tri = [number, Point, Point, Point] // type 0=acute (golden), 1=obtuse
  let tris: Tri[] = []
  for (let i = 0; i < 10; i++) {
    const a0 = ((2 * i - 1) * PI) / 10
    const a1 = ((2 * i + 1) * PI) / 10
    const p1: Point = [cx + 106 * cos(a0), cy + 106 * sin(a0)]
    const p2: Point = [cx + 106 * cos(a1), cy + 106 * sin(a1)]
    tris.push(i % 2 === 0 ? [0, [cx, cy], p1, p2] : [0, [cx, cy], p2, p1])
  }
  const lerpP = (a: Point, b: Point, t: number): Point => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
  for (let g = 0; g < generations; g++) {
    const next: Tri[] = []
    for (const [color, a, b, c] of tris) {
      if (color === 0) {
        const p = lerpP(a, b, 1 / phi)
        next.push([0, c, p, b], [1, p, c, a])
      } else {
        const q = lerpP(b, a, 1 / phi)
        const r = lerpP(b, c, 1 / phi)
        next.push([1, r, c, a], [1, q, r, b], [0, r, q, a])
      }
    }
    tris = next
  }
  for (const [color, a, b, c] of tris) {
    const poly = [clampPoint(a), clampPoint(b), clampPoint(c)]
    marks.push(polyFill(poly, color === 0 ? 'accent' : 'ink', color === 0 ? 'wash' : 'mist'))
    // Draw only the rhombus outer edges (B-C and C-A) to hide triangle diagonals
    marks.push(strokeLine([poly[1], poly[2], poly[0]], 'ink', { stroke: 'hairline' }))
  }
  return marks
}

// 3. Klein Bottle Figure-8 Immersion
function kleinBottle(slices: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 122
  const r0 = 2.45
  const pt3 = (u: number, v: number): [number, number, number] => {
    const cu = cos(u)
    const su = sin(u)
    const ch = cos(u / 2)
    const sh = sin(u / 2)
    const r = r0 + ch * sin(v) - sh * sin(2 * v)
    return [r * cu, r * su, sh * sin(v) + ch * sin(2 * v)]
  }
  for (let i = 0; i < slices; i++) {
    const u = (tau * i) / slices
    const pts = Array.from({ length: 33 }, (_, j) => {
      const v = (tau * j) / 32
      return clampPoint(proj2(rot3(pt3(u, v), 0.72, 0.92), [cx, cy], 27))
    })
    marks.push(strokeLine(pts, i % 4 === 0 ? 'accent' : 'ink', { closed: true, stroke: 'hairline' }))
  }
  for (let j = 0; j < 8; j++) {
    const v = (tau * j) / 8
    const pts = Array.from({ length: 65 }, (_, i) => {
      const u = (tau * i) / 64
      return clampPoint(proj2(rot3(pt3(u, v), 0.72, 0.92), [cx, cy], 27))
    })
    marks.push(strokeLine(pts, j === 0 ? 'accent' : 'ink', { stroke: j === 0 ? 'fine' : 'hairline' }))
  }
  return marks
}

// 4. Hopf Fibration Linked Villarceau Circles
function hopfFibration(fibers: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  // Stereographic projection of S^3 fibers on two nested Hopf tori
  for (const [eta, role] of [[0.58, 'ink'], [0.95, 'accent']] as const) {
    const count = role === 'accent' ? fibers : Math.round(fibers * 1.2)
    for (let k = 0; k < count; k++) {
      const phi = (tau * k) / count
      const pts = Array.from({ length: 49 }, (_, i) => {
        const xi = (tau * i) / 48
        const x1 = cos(xi + phi) * sin(eta)
        const x2 = sin(xi + phi) * sin(eta)
        const x3 = cos(xi - phi) * cos(eta)
        const x4 = sin(xi - phi) * cos(eta)
        const denom = 1.62 - x4
        const p3 = rot3([x1 / denom, x2 / denom, x3 / denom], 0.52, 0.78)
        return clampPoint(proj2(p3, [cx, cy], 98))
      })
      marks.push(strokeLine(pts, role, { closed: true, stroke: 'hairline' }))
    }
  }
  return marks
}

// 5. Gyroid Triply Periodic Minimal Surface Slice
function gyroidSurface(freq: number): Mark[] {
  const marks: Mark[] = []
  const ox = 44
  const oy = 24
  const w = 232
  const h = 192
  const cols = 40
  const rows = 32
  const gVal = (u: number, v: number, z: number) =>
    sin(u) * cos(v) + sin(v) * cos(z) + sin(z) * cos(u)

  // Contour slices at three depth planes z = 0, 0.55, 1.1
  for (const [zOff, role, stroke] of [
    [0, 'ink', 'fine'],
    [0.55, 'accent', 'hairline'],
    [1.1, 'guide', 'hairline'],
  ] as const) {
    const grid = Array.from({ length: rows + 1 }, (_, r) =>
      Array.from({ length: cols + 1 }, (_, c) => gVal((c / cols) * freq * PI, (r / rows) * freq * PI, zOff)),
    )
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const v00 = grid[r][c]
        const v10 = grid[r][c + 1]
        const v11 = grid[r + 1][c + 1]
        const v01 = grid[r + 1][c]
        const pts: Point[] = []
        const addEdge = (va: number, vb: number, ax: number, ay: number, bx: number, by: number) => {
          if ((va < 0 && vb >= 0) || (va >= 0 && vb < 0)) {
            const t = va / (va - vb)
            pts.push([ox + ((ax + (bx - ax) * t) / cols) * w, oy + ((ay + (by - ay) * t) / rows) * h])
          }
        }
        addEdge(v00, v10, c, r, c + 1, r)
        addEdge(v10, v11, c + 1, r, c + 1, r + 1)
        addEdge(v11, v01, c + 1, r + 1, c, r + 1)
        addEdge(v01, v00, c, r + 1, c, r)
        if (pts.length >= 2) marks.push(strokeLine([pts[0], pts[1]], role, { stroke }))
      }
    }
  }
  marks.push(strokeLine([[ox, oy], [ox + w, oy], [ox + w, oy + h], [ox, oy + h]], 'ink', { closed: true, stroke: 'hairline' }))
  return marks
}

// 6. Brutalist Futuristic Monolith Tower (Isometric)
function brutalistMonolith(tiers: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const base = 212
  const iso = (x: number, y: number, z: number): Point => clampPoint([cx + (x - y) * 0.866, base + (x + y) * 0.42 - z])

  // Draw stacked cantilevered concrete-and-glass monolith blocks
  let curZ = 0
  for (let i = 0; i < tiers; i++) {
    const w = 68 - i * 8
    const d = 56 - i * 6
    const h = 152 / tiers
    const shiftX = i % 2 === 0 ? 0 : 12
    const x0 = -w / 2 + shiftX
    const x1 = w / 2 + shiftX
    const y0 = -d / 2
    const y1 = d / 2
    const top: Point[] = [iso(x0, y0, curZ + h), iso(x1, y0, curZ + h), iso(x1, y1, curZ + h), iso(x0, y1, curZ + h)]
    const left: Point[] = [iso(x0, y1, curZ), iso(x1, y1, curZ), iso(x1, y1, curZ + h), iso(x0, y1, curZ + h)]
    const right: Point[] = [iso(x1, y0, curZ), iso(x1, y1, curZ), iso(x1, y1, curZ + h), iso(x1, y0, curZ + h)]
    marks.push(
      polyFill(left, 'ink', 'wash'),
      polyFill(right, 'ink', 'shade'),
      polyFill(top, i === tiers - 1 ? 'accent' : 'ink', i === tiers - 1 ? 'wash' : 'mist'),
      strokeLine(left, 'ink', { closed: true, stroke: 'fine' }),
      strokeLine(right, 'ink', { closed: true, stroke: 'fine' }),
      strokeLine(top, 'ink', { closed: true, stroke: 'fine' }),
    )
    // Vertical architectural louver slits
    for (let s = 1; s < 5; s++) {
      const f = s / 5
      marks.push(strokeLine([iso(x0 + (x1 - x0) * f, y1, curZ + 3), iso(x0 + (x1 - x0) * f, y1, curZ + h - 3)], 'accent', { stroke: 'hairline' }))
    }
    curZ += h
  }
  // Spire telemetry antenna
  marks.push(strokeLine([iso(0, 0, curZ), iso(0, 0, curZ + 34)], 'accent'))
  marks.push(dotMark(iso(0, 0, curZ + 34), 2.8, 'accent', 'deep'))
  return marks
}

// 7. Arcology Stepped Pyramid Megastructure
function arcologyPyramid(levels: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const baseY = 204
  const iso = (x: number, y: number, z: number): Point => clampPoint([cx + (x - y) * 0.866, baseY + (x + y) * 0.36 - z])

  for (let i = 0; i < levels; i++) {
    const s = 92 * (1 - i / (levels + 0.6))
    const z0 = (i * 144) / levels
    const z1 = ((i + 1) * 144) / levels
    const left: Point[] = [iso(-s, s, z0), iso(s, s, z0), iso(s * 0.88, s * 0.88, z1), iso(-s * 0.88, s * 0.88, z1)]
    const right: Point[] = [iso(s, -s, z0), iso(s, s, z0), iso(s * 0.88, s * 0.88, z1), iso(s * 0.88, -s * 0.88, z1)]
    const terrace: Point[] = [iso(-s * 0.88, -s * 0.88, z1), iso(s * 0.88, -s * 0.88, z1), iso(s * 0.88, s * 0.88, z1), iso(-s * 0.88, s * 0.88, z1)]
    marks.push(
      polyFill(left, 'ink', 'wash'),
      polyFill(right, 'ink', 'shade'),
      polyFill(terrace, i % 2 === 0 ? 'accent' : 'ink', 'mist'),
      strokeLine(left, 'ink', { closed: true, stroke: 'fine' }),
      strokeLine(right, 'ink', { closed: true, stroke: 'fine' }),
      strokeLine(terrace, 'ink', { closed: true, stroke: 'hairline' }),
    )
  }
  // Central sky-well light beam
  marks.push(strokeLine([[cx, 22], [cx, 62]], 'accent', { stroke: 'fine', dash: 'dashed' }))
  return marks
}

// 8. Geodesic Icosahedral Habitat Pod
function icosahedralPod(freq: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 122
  const phi = (1 + sqrt(5)) / 2
  const raw: [number, number, number][] = [
    [-1, phi, 0], [1, phi, 0], [-1, -phi, 0], [1, -phi, 0],
    [0, -1, phi], [0, 1, phi], [0, -1, -phi], [0, 1, -phi],
    [phi, 0, -1], [phi, 0, 1], [-phi, 0, -1], [-phi, 0, 1],
  ]
  const norm = ([x, y, z]: [number, number, number]): [number, number, number] => {
    const l = hypot(x, y, z)
    return [x / l, y / l, z / l]
  }
  const V = raw.map(norm)
  const F = [
    [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11],
    [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
    [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9],
    [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1],
  ]
  const subTris: [[number, number, number], [number, number, number], [number, number, number]][] = []
  for (const [ia, ib, ic] of F) {
    const a = V[ia]
    const b = V[ib]
    const c = V[ic]
    if (freq === 1) {
      subTris.push([a, b, c])
    } else {
      const m = (u: [number, number, number], v: [number, number, number]) =>
        norm([(u[0] + v[0]) / 2, (u[1] + v[1]) / 2, (u[2] + v[2]) / 2])
      const ab = m(a, b)
      const bc = m(b, c)
      const ca = m(c, a)
      subTris.push([a, ab, ca], [ab, b, bc], [ca, bc, c], [ab, bc, ca])
    }
  }
  const rendered = subTris
    .map((tri) => {
      const rot = tri.map((v) => rot3(v, 0.45, 0.35))
      const z = (rot[0][2] + rot[1][2] + rot[2][2]) / 3
      const e1 = [rot[1][0] - rot[0][0], rot[1][1] - rot[0][1], rot[1][2] - rot[0][2]]
      const e2 = [rot[2][0] - rot[0][0], rot[2][1] - rot[0][1], rot[2][2] - rot[0][2]]
      const nz = e1[0] * e2[1] - e1[1] * e2[0]
      const nx = e1[1] * e2[2] - e1[2] * e2[1]
      const ny = e1[2] * e2[0] - e1[0] * e2[2]
      const nl = hypot(nx, ny, nz) || 1
      const light = (-0.45 * nx + 0.55 * ny + 0.7 * nz) / nl
      return { rot, z, nz, light }
    })
    .filter((f) => f.nz > 0)
    .sort((a, b) => a.z - b.z)

  for (const f of rendered) {
    const poly = f.rot.map((v) => clampPoint(proj2(v, [cx, cy], 86)))
    const tone = f.light > 0.65 ? 'mist' : f.light > 0.3 ? 'wash' : 'shade'
    marks.push(polyFill(poly, f.light > 0.75 ? 'accent' : 'ink', tone))
    marks.push(strokeLine(poly, 'ink', { closed: true, stroke: 'fine' }))
  }
  return marks
}

// 9. Bismuth Hopper Crystal Terraces
function bismuthHopperCrystal(steps: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 128
  const iso = (x: number, y: number, z: number): Point => clampPoint([cx + (x - y) * 0.866, cy + (x + y) * 0.46 - z])

  // Nested stepped square spiral terraces characteristic of synthetic bismuth
  for (let i = 0; i < steps; i++) {
    const s = 78 - i * (62 / steps)
    const z = i * 9 - 24
    const top: Point[] = [iso(-s, -s, z), iso(s, -s, z), iso(s, s, z), iso(-s, s, z)]
    const wallL: Point[] = [iso(-s, s, z - 10), iso(s, s, z - 10), iso(s, s, z), iso(-s, s, z)]
    const wallR: Point[] = [iso(s, -s, z - 10), iso(s, s, z - 10), iso(s, s, z), iso(s, -s, z)]
    marks.push(
      polyFill(wallL, 'ink', 'wash'),
      polyFill(wallR, 'ink', 'shade'),
      polyFill(top, i % 2 === 0 ? 'accent' : 'ink', i % 2 === 0 ? 'wash' : 'mist'),
      strokeLine(wallL, 'ink', { closed: true, stroke: 'hairline' }),
      strokeLine(wallR, 'ink', { closed: true, stroke: 'hairline' }),
      strokeLine(top, i % 2 === 0 ? 'accent' : 'ink', { closed: true, stroke: 'fine' }),
    )
  }
  return marks
}

// 10. Interpenetrating Pyrite Twin Cubes (Iron Cross Twin)
function pyriteTwinCube(striations: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  const drawCube = (yaw: number, pitch: number, scale: number, accentFace: boolean) => {
    const verts: [number, number, number][] = [
      [-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1],
      [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1],
    ].map(([x, y, z]) => rot3([x * scale, y * scale, z * scale], yaw, pitch))
    const faces = [
      [4, 5, 6, 7], [1, 0, 3, 2], [5, 1, 2, 6], [0, 4, 7, 3], [3, 7, 6, 2], [0, 1, 5, 4],
    ]
    for (let fi = 0; fi < faces.length; fi++) {
      const f = faces[fi]
      const pts = f.map((idx) => clampPoint(proj2(verts[idx], [cx, cy], 1)))
      // Screen-space signed area to cull back faces
      let area = 0
      for (let i = 0; i < 4; i++) area += pts[i][0] * pts[(i + 1) % 4][1] - pts[(i + 1) % 4][0] * pts[i][1]
      if (area >= 0) continue
      const tone = fi % 3 === 0 ? 'mist' : fi % 3 === 1 ? 'wash' : 'shade'
      marks.push(polyFill(pts, accentFace && fi === 0 ? 'accent' : 'ink', tone))
      marks.push(strokeLine(pts, 'ink', { closed: true, stroke: 'fine' }))
      // Crystal growth striations alternating direction per face
      for (let s = 1; s <= striations; s++) {
        const t = s / (striations + 1)
        const a: Point = fi % 2 === 0
          ? [pts[0][0] + (pts[1][0] - pts[0][0]) * t, pts[0][1] + (pts[1][1] - pts[0][1]) * t]
          : [pts[0][0] + (pts[3][0] - pts[0][0]) * t, pts[0][1] + (pts[3][1] - pts[0][1]) * t]
        const b: Point = fi % 2 === 0
          ? [pts[3][0] + (pts[2][0] - pts[3][0]) * t, pts[3][1] + (pts[2][1] - pts[3][1]) * t]
          : [pts[1][0] + (pts[2][0] - pts[1][0]) * t, pts[1][1] + (pts[2][1] - pts[1][1]) * t]
        marks.push(strokeLine([a, b], 'ink', { stroke: 'hairline' }))
      }
    }
  }
  drawCube(0.52, 0.42, 54, false)
  drawCube(1.22, -0.58, 54, true)
  return marks
}

// 11. Hexagonal Basalt Columnar Jointing
function hexagonalBasalt(rings: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 148
  const r = 18
  const cols: Array<{ q: number; s: number; h: number }> = []
  for (let q = -rings; q <= rings; q++) {
    for (let s = -rings; s <= rings; s++) {
      if (abs(q + s) > rings) continue
      const h = 38 + 56 * exp(-((q * q + s * s + q * s) / (rings * rings * 0.9))) + ((q * 7 + s * 13) & 3) * 6
      cols.push({ q, s, h })
    }
  }
  // Painter's sort back-to-front by screen y
  cols.sort((a, b) => a.q + 2 * a.s - (b.q + 2 * b.s))
  for (const { q, s, h } of cols) {
    const px = cx + r * 1.65 * (q + s * 0.5)
    const py = cy + r * 0.72 * s
    const hexTop: Point[] = Array.from({ length: 6 }, (_, i) => {
      const a = (tau * i) / 6 + PI / 6
      return clampPoint([px + r * cos(a), py - h + r * 0.48 * sin(a)])
    })
    const hexBot: Point[] = Array.from({ length: 6 }, (_, i) => {
      const a = (tau * i) / 6 + PI / 6
      return clampPoint([px + r * cos(a), py + 24 + r * 0.48 * sin(a)])
    })
    // Front 3 vertical faces (indices 0->1, 1->2, 2->3)
    for (let f = 0; f < 3; f++) {
      const face: Point[] = [hexTop[f], hexTop[f + 1], hexBot[f + 1], hexBot[f]]
      marks.push(polyFill(face, 'ink', f === 0 ? 'wash' : f === 1 ? 'shade' : 'deep'))
      marks.push(strokeLine(face, 'ink', { closed: true, stroke: 'hairline' }))
    }
    const isPeak = h > 86
    marks.push(polyFill(hexTop, isPeak ? 'accent' : 'ink', isPeak ? 'wash' : 'mist'))
    marks.push(strokeLine(hexTop, 'ink', { closed: true, stroke: 'fine' }))
  }
  return marks
}

// 12. Topographic Crater Caldera Contour Map
function craterCaldera(contours: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  // Concentric distorted volcanic rim + central uplift peak contour lines
  for (let i = 0; i < contours; i++) {
    const f = (i + 1) / contours
    const baseR = 14 + 88 * f
    const pts = Array.from({ length: 72 }, (_, j): Point => {
      const a = (tau * j) / 72
      const ridge = 1 + 0.08 * sin(3 * a + 0.6) + 0.05 * cos(5 * a - 0.4) + 0.03 * sin(9 * a)
      return clampPoint([cx + baseR * 1.18 * ridge * cos(a), cy + baseR * 0.88 * ridge * sin(a)])
    })
    const isRim = i === Math.floor(contours * 0.62)
    marks.push(strokeLine(pts, isRim ? 'accent' : 'ink', { closed: true, stroke: isRim ? undefined : 'hairline' }))
  }
  // Elevation cross-section transect axis
  marks.push(strokeLine([[34, cy], [286, cy]], 'guide', { stroke: 'hairline', dash: 'dotted' }))
  marks.push(dotMark([cx, cy], 2.5, 'accent', 'deep'))
  return marks
}

// 13. Celestial Planispheric Astrolabe Rete
function astrolabeRete(pointers: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 122
  const R = 94
  // Outer mater limb with degree graduations
  marks.push(
    { kind: 'circle', center: [cx, cy], radius: R, role: 'ink' },
    { kind: 'circle', center: [cx, cy], radius: R - 10, role: 'ink', stroke: 'fine' },
    { kind: 'circle', center: [cx, cy], radius: 64, role: 'guide', stroke: 'hairline' },
  )
  // Suspension throne ring at top
  marks.push({ kind: 'circle', center: [cx, 18], radius: 8, role: 'ink', stroke: 'fine' })
  // Eccentric ecliptic zodiac circle
  const ecCenter: Point = [cx, cy - 18]
  marks.push(
    { kind: 'circle', center: ecCenter, radius: 58, role: 'accent', stroke: 'fine' },
    { kind: 'circle', center: ecCenter, radius: 50, role: 'accent', stroke: 'hairline' },
  )
  // Almucantar altitude arcs
  for (let a = 1; a <= 4; a++) {
    marks.push({ kind: 'circle', center: [cx, cy + 28 - a * 12], radius: 18 + a * 14, role: 'guide', stroke: 'hairline', dash: 'dotted' })
  }
  // Curved dagger-like star pointers
  for (let i = 0; i < pointers; i++) {
    const a = (tau * i) / pointers + 0.3
    const base: Point = [ecCenter[0] + 54 * cos(a), ecCenter[1] + 54 * sin(a)]
    const tip: Point = [cx + (24 + (i % 3) * 16) * cos(a + 0.25), cy + (24 + (i % 3) * 16) * sin(a + 0.25)]
    marks.push(cubicSpline([base, [(base[0] + tip[0]) / 2 + 8 * sin(a), (base[1] + tip[1]) / 2 - 8 * cos(a)], tip], 'accent', { stroke: 'fine' }))
    marks.push(dotMark(tip, 2, 'accent', 'deep'))
  }
  // Rotating alidade rule
  marks.push(strokeLine([[cx - 82, cy + 44], [cx + 82, cy - 44]], 'ink', { stroke: 'fine' }))
  marks.push(dotMark([cx, cy], 4, 'ink', 'deep'))
  return marks
}

// 14. Armillary Celestial Orrery Rings
function armillaryOrrery(rings: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  const R = 88
  // Tilted meridian, colure, equatorial & ecliptic brass armillary hoops
  for (let i = 0; i < rings; i++) {
    const tilt = (PI * i) / rings
    const pts = Array.from({ length: 64 }, (_, j) => {
      const a = (tau * j) / 64
      const p3 = rot3([R * cos(a), R * sin(a), 0], tilt, 0.55)
      return clampPoint(proj2(p3, [cx, cy], 1))
    })
    marks.push(strokeLine(pts, i === 0 ? 'accent' : 'ink', { closed: true, stroke: i === 0 ? undefined : 'fine' }))
  }
  // Polar axis skewer & central solar sphere
  marks.push(strokeLine([[cx - 48, cy - 84], [cx + 48, cy + 84]], 'accent', { stroke: 'fine' }))
  marks.push(
    { kind: 'circle', center: [cx, cy], radius: 14, role: 'accent', paint: 'fill', tone: 'shade' },
    { kind: 'circle', center: [cx, cy], radius: 14, role: 'ink', stroke: 'fine' },
  )
  // Orbiting planetary beads
  for (const [r, ang] of [[34, 0.7], [56, 2.6], [76, -0.8]] as const) {
    const p: Point = [cx + r * cos(ang), cy + r * 0.52 * sin(ang)]
    marks.push(dotMark(p, 3.6, 'ink', 'deep'))
  }
  return marks
}

// 15. Voronoi Cyber-Armor Tessellation
function voronoiCyberArmor(sites: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  // Deterministic golden-angle phyllotaxis sites bounded by an armored shield silhouette
  const pts: Point[] = Array.from({ length: sites }, (_, i) => {
    const r = 14 + 86 * sqrt((i + 0.5) / sites)
    const a = i * 2.39996323
    return [cx + r * 1.15 * cos(a), cy + r * 0.88 * sin(a)]
  })
  // Clip each Voronoi cell via half-plane intersection (Sutherland-Hodgman)
  const clipPoly = (poly: Point[], ax: number, ay: number, nx: number, ny: number): Point[] => {
    const out: Point[] = []
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i]
      const q = poly[(i + 1) % poly.length]
      const dp = (p[0] - ax) * nx + (p[1] - ay) * ny
      const dq = (q[0] - ax) * nx + (q[1] - ay) * ny
      if (dp <= 0) out.push(p)
      if ((dp <= 0) !== (dq <= 0)) {
        const t = dp / (dp - dq)
        out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t])
      }
    }
    return out
  }
  const box: Point[] = [[44, 28], [276, 28], [276, 212], [44, 212]]
  for (let i = 0; i < pts.length; i++) {
    let cell = box
    const [x0, y0] = pts[i]
    for (let j = 0; j < pts.length; j++) {
      if (i === j) continue
      const [x1, y1] = pts[j]
      cell = clipPoly(cell, (x0 + x1) / 2, (y0 + y1) / 2, x1 - x0, y1 - y0)
      if (cell.length < 3) break
    }
    if (cell.length >= 3) {
      // Inset each armor plate slightly for panel seam gap
      const inset = cell.map(([x, y]): Point => clampPoint([x0 + (x - x0) * 0.9, y0 + (y - y0) * 0.9]))
      const isHighlight = i % 5 === 0
      marks.push(polyFill(inset, isHighlight ? 'accent' : 'ink', isHighlight ? 'wash' : i % 2 === 0 ? 'mist' : 'wash'))
      marks.push(strokeLine(inset, isHighlight ? 'accent' : 'ink', { closed: true, stroke: 'hairline' }))
    }
  }
  return marks
}

// 16. Lorenz Butterfly Strange Attractor
function lorenzAttractor(steps: number): Mark[] {
  const marks: Mark[] = []
  let x = 0.1
  let y = 0
  let z = 0
  const dt = 0.0085
  const sigma = 10
  const rho = 28
  const beta = 8 / 3
  const pts: Point[] = []
  for (let i = 0; i < steps * 260; i++) {
    const dx = sigma * (y - x)
    const dy = x * (rho - z) - y
    const dz = x * y - beta * z
    x += dx * dt
    y += dy * dt
    z += dz * dt
    if (i > 120 && i % 2 === 0) {
      const p3 = rot3([x, y, z - 25], 0.35, 0.25)
      pts.push(clampPoint([160 + p3[0] * 4.9, 122 - p3[2] * 4.4]))
    }
  }
  const split = Math.floor(pts.length * 0.72)
  marks.push(strokeLine(pts.slice(0, split), 'ink', { stroke: 'hairline' }))
  marks.push(strokeLine(pts.slice(split - 1), 'accent', { stroke: 'fine' }))
  return marks
}

// 17. Aizawa Torus Strange Attractor (RK4 integration on sculpted apple-torus manifold)
function aizawaAttractor(steps: number): Mark[] {
  const marks: Mark[] = []
  let x = 0.1
  let y = 0
  let z = 0
  const a = 0.95
  const b = 0.7
  const c = 0.6
  const d = 3.5
  const e = 0.25
  const f = 0.1
  const dt = 0.014
  const deriv = (px: number, py: number, pz: number): [number, number, number] => [
    (pz - b) * px - d * py,
    d * px + (pz - b) * py,
    c + a * pz - (pz * pz * pz) / 3 - (px * px + py * py) * (1 + e * pz) + f * pz * px * px * px,
  ]
  const pts: Point[] = []
  const total = steps * 360
  for (let i = 0; i < total; i++) {
    const [k1x, k1y, k1z] = deriv(x, y, z)
    const [k2x, k2y, k2z] = deriv(x + 0.5 * dt * k1x, y + 0.5 * dt * k1y, z + 0.5 * dt * k1z)
    const [k3x, k3y, k3z] = deriv(x + 0.5 * dt * k2x, y + 0.5 * dt * k2y, z + 0.5 * dt * k2z)
    const [k4x, k4y, k4z] = deriv(x + dt * k3x, y + dt * k3y, z + dt * k3z)
    x += (dt / 6) * (k1x + 2 * k2x + 2 * k3x + k4x)
    y += (dt / 6) * (k1y + 2 * k2y + 2 * k3y + k4y)
    z += (dt / 6) * (k1z + 2 * k2z + 2 * k3z + k4z)
    if (i > 120 && i % 2 === 0) {
      const p3 = rot3([x, y, z - 0.3], 0.48, 0.78)
      pts.push(clampPoint([160 + p3[0] * 64, 122 - p3[1] * 64]))
    }
  }
  const split = Math.floor(pts.length * 0.72)
  marks.push(strokeLine(pts.slice(0, split), 'ink', { stroke: 'hairline' }))
  marks.push(strokeLine(pts.slice(split - 1), 'accent', { stroke: 'fine' }))
  return marks
}

// 18. Apollonian Gasket Circle-Packing Fractal
function apollonianGasket(depth: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  const R = 94
  marks.push({ kind: 'circle', center: [cx, cy], radius: R, role: 'ink' })
  // Complex Descartes theorem recursive circle packing starting from 3 symmetric mutually tangent circles
  type Circ = { k: number; x: number; y: number }
  const s = 1 / (1 + 2 / sqrt(3))
  const r1 = R * s
  const d1 = R - r1
  const c0: Circ = { k: -1 / R, x: cx, y: cy }
  const c1: Circ = { k: 1 / r1, x: cx + d1 * cos(-PI / 2), y: cy + d1 * sin(-PI / 2) }
  const c2: Circ = { k: 1 / r1, x: cx + d1 * cos(PI / 6), y: cy + d1 * sin(PI / 6) }
  const c3: Circ = { k: 1 / r1, x: cx + d1 * cos((5 * PI) / 6), y: cy + d1 * sin((5 * PI) / 6) }

  const drawCirc = (c: Circ, accent: boolean) => {
    const r = abs(1 / c.k)
    if (r < 2.2) return
    marks.push({
      kind: 'circle',
      center: [c.x, c.y],
      radius: r,
      role: accent ? 'accent' : 'ink',
      stroke: r > 18 ? 'fine' : 'hairline',
    })
  }
  drawCirc(c1, false)
  drawCirc(c2, false)
  drawCirc(c3, false)

  // Complex square root helper
  const cMul = (ar: number, ai: number, br: number, bi: number): [number, number] => [ar * br - ai * bi, ar * bi + ai * br]
  const cSqrt = (r: number, i: number): [number, number] => {
    const m = hypot(r, i)
    const a = atan2(i, r) / 2
    return [sqrt(m) * cos(a), sqrt(m) * sin(a)]
  }
  const solve = (a: Circ, b: Circ, c: Circ, old: Circ, lvl: number) => {
    if (lvl <= 0) return
    const k4 = 2 * (a.k + b.k + c.k) - old.k
    if (k4 <= 0 || 1 / k4 < 2.5) return
    const zx = 2 * (a.k * a.x + b.k * b.x + c.k * c.x) - old.k * old.x
    const zy = 2 * (a.k * a.y + b.k * b.y + c.k * c.y) - old.k * old.y
    const next: Circ = { k: k4, x: zx / k4, y: zy / k4 }
    drawCirc(next, lvl === depth)
    solve(a, b, next, c, lvl - 1)
    solve(a, c, next, b, lvl - 1)
    solve(b, c, next, a, lvl - 1)
  }

  // Initial central & outer tangent circles via Descartes theorem
  const kSum = c1.k + c2.k + c3.k
  const kRoot = 2 * sqrt(c1.k * c2.k + c2.k * c3.k + c3.k * c1.k)
  const centerC: Circ = { k: kSum + kRoot, x: cx, y: cy }
  drawCirc(centerC, true)
  solve(c1, c2, centerC, c3, depth)
  solve(c2, c3, centerC, c1, depth)
  solve(c3, c1, centerC, c2, depth)
  // Outer 3 gaps between outer boundary c0 and pairs of c1,c2,c3
  for (const [ca, cb, other] of [
    [c1, c2, c3],
    [c2, c3, c1],
    [c3, c1, c2],
  ] as [Circ, Circ, Circ][]) {
    const kNew = c0.k + ca.k + cb.k + 2 * sqrt(max(0, c0.k * ca.k + ca.k * cb.k + cb.k * c0.k))
    const p1 = cMul(c0.k * c0.x, c0.k * c0.y, ca.k * ca.x, ca.k * ca.y)
    const p2 = cMul(ca.k * ca.x, ca.k * ca.y, cb.k * cb.x, cb.k * cb.y)
    const p3 = cMul(cb.k * cb.x, cb.k * cb.y, c0.k * c0.x, c0.k * c0.y)
    const [sr, si] = cSqrt(p1[0] + p2[0] + p3[0], p1[1] + p2[1] + p3[1])
    const bx = c0.k * c0.x + ca.k * ca.x + cb.k * cb.x
    const by = c0.k * c0.y + ca.k * ca.y + cb.k * cb.y
    const cand1: Circ = { k: kNew, x: (bx + 2 * sr) / kNew, y: (by + 2 * si) / kNew }
    const cand2: Circ = { k: kNew, x: (bx - 2 * sr) / kNew, y: (by - 2 * si) / kNew }
    const dist1 = hypot(cand1.x - other.x, cand1.y - other.y)
    const dist2 = hypot(cand2.x - other.x, cand2.y - other.y)
    const gap = dist1 > dist2 ? cand1 : cand2
    drawCirc(gap, true)
    solve(c0, ca, gap, cb, depth - 1)
    solve(c0, cb, gap, ca, depth - 1)
    solve(ca, cb, gap, c0, depth - 1)
  }
  return marks
}

// 19. Sierpiński-Menger Isometric Sponge Slice
function mengerSponge(level: number): Mark[] {
  const marks: Mark[] = []
  const ox = 66
  const oy = 26
  const size = 188
  marks.push(polyFill([[ox, oy], [ox + size, oy], [ox + size, oy + size], [ox, oy + size]], 'ink', 'wash'))
  marks.push(strokeLine([[ox, oy], [ox + size, oy], [ox + size, oy + size], [ox, oy + size]], 'ink', { closed: true }))
  const carve = (x: number, y: number, s: number, d: number) => {
    const sub = s / 3
    const hole: Point[] = [[x + sub, y + sub], [x + 2 * sub, y + sub], [x + 2 * sub, y + 2 * sub], [x + sub, y + 2 * sub]]
    marks.push(polyFill(hole, d === level ? 'accent' : 'ink', d === level ? 'deep' : 'shade'))
    marks.push(strokeLine(hole, d === level ? 'accent' : 'ink', { closed: true, stroke: 'hairline' }))
    if (d <= 1) return
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        if (r === 1 && c === 1) continue
        carve(x + c * sub, y + r * sub, sub, d - 1)
      }
    }
  }
  carve(ox, oy, size, level)
  return marks
}

// 20. Cybernetic Geometric Sigil Emblem
function cyberSigilMonogram(spokes: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  // Interlocking sharp angular polygrams and orbital rings
  for (const [r, offset, role] of [
    [90, 0, 'ink'],
    [66, PI / spokes, 'accent'],
    [40, 0, 'ink'],
  ] as const) {
    const pts: Point[] = Array.from({ length: spokes }, (_, i) => {
      const a = -PI / 2 + offset + (tau * i) / spokes
      return [cx + r * cos(a), cy + r * sin(a)]
    })
    marks.push(polyFill(pts, role, 'mist'), strokeLine(pts, role, { closed: true, stroke: 'fine' }))
    // Star chord diagonals
    for (let i = 0; i < spokes; i++) {
      const next = (i + 2) % spokes
      marks.push(strokeLine([pts[i], pts[next]], role, { stroke: 'hairline' }))
    }
  }
  marks.push({ kind: 'circle', center: [cx, cy], radius: 96, role: 'guide', stroke: 'hairline', dash: 'dotted' })
  marks.push(dotMark([cx, cy], 4, 'accent', 'deep'))
  return marks
}

// 21. Wavefunction Interference Quasicrystal Lattice
function wavefunctionLattice(waves: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  // Superposition of N plane waves at equal angles -> quasicrystalline standing-wave contours
  const nx = 34
  const ny = 26
  const ox = 46
  const oy = 26
  const w = 228
  const h = 188
  const evalW = (x: number, y: number) => {
    let s = 0
    for (let k = 0; k < waves; k++) {
      const a = (PI * k) / waves
      s += cos(0.11 * ((x - cx) * cos(a) + (y - cy) * sin(a)))
    }
    return s / waves
  }
  for (let r = 0; r <= ny; r++) {
    for (let c = 0; c <= nx; c++) {
      const x = ox + (c / nx) * w
      const y = oy + (r / ny) * h
      const v = evalW(x, y)
      if (v > 0.22) {
        marks.push(dotMark([x, y], 1 + v * 2.2, v > 0.52 ? 'accent' : 'ink', v > 0.52 ? 'deep' : 'shade'))
      }
    }
  }
  // Wavevector rose lines
  for (let k = 0; k < waves; k++) {
    const a = (PI * k) / waves
    marks.push(
      strokeLine(
        [
          [cx - 98 * cos(a), cy - 98 * sin(a)],
          [cx + 98 * cos(a), cy + 98 * sin(a)],
        ],
        'guide',
        { stroke: 'hairline', dash: 'dotted' },
      ),
    )
  }
  return marks
}

// 22. Catenoid–Helicoid Isometric Bonnet Morph
function catenoidHelicoidMorph(phaseStep: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  const theta = (phaseStep / 6) * (PI / 2)
  const pt3 = (u: number, v: number): [number, number, number] => {
    const x = cos(theta) * Math.sinh(v) * sin(u) + sin(theta) * Math.cosh(v) * cos(u)
    const y = -cos(theta) * Math.sinh(v) * cos(u) + sin(theta) * Math.cosh(v) * sin(u)
    const z = u * cos(theta) + v * sin(theta)
    return [x, y, z * 0.7]
  }
  for (let i = 0; i <= 14; i++) {
    const u = -PI + (tau * i) / 14
    const pts = Array.from({ length: 24 }, (_, j) => {
      const v = -1.25 + (2.5 * j) / 23
      return clampPoint(proj2(rot3(pt3(u, v), 0.55, 0.72), [cx, cy], 32))
    })
    marks.push(strokeLine(pts, i === 7 ? 'accent' : 'ink', { stroke: 'hairline' }))
  }
  for (let j = 0; j <= 10; j++) {
    const v = -1.25 + (2.5 * j) / 10
    const pts = Array.from({ length: 42 }, (_, i) => {
      const u = -PI + (tau * i) / 41
      return clampPoint(proj2(rot3(pt3(u, v), 0.55, 0.72), [cx, cy], 32))
    })
    marks.push(strokeLine(pts, j === 5 ? 'accent' : 'ink', { stroke: j === 5 ? 'fine' : 'hairline' }))
  }
  return marks
}

// 23. Gielis Superformula Parametric Star
function superformulaStar(symmetry: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  const sf = (phi: number, m: number, n1: number, n2: number, n3: number) => {
    const t1 = pow(abs(cos((m * phi) / 4)), n2)
    const t2 = pow(abs(sin((m * phi) / 4)), n3)
    return pow(t1 + t2, -1 / n1)
  }
  for (let k = 0; k < 4; k++) {
    const scale = 82 - k * 17
    const n1 = 0.55 + k * 0.42
    const pts = Array.from({ length: 180 }, (_, i): Point => {
      const a = (tau * i) / 180
      const r = scale * min(1.15, sf(a, symmetry, n1, 1.4, 1.4))
      return clampPoint([cx + r * cos(a), cy + r * sin(a)])
    })
    if (k === 0) marks.push(polyFill(pts, 'accent', 'wash'))
    marks.push(strokeLine(pts, k === 1 ? 'accent' : 'ink', { closed: true, stroke: k === 0 ? undefined : 'hairline' }))
  }
  return marks
}

// 24. Clifford Torus (p, q) Knot
function cliffordTorusKnot(pWind: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  const q = pWind + 2
  const pts = Array.from({ length: 240 }, (_, i) => {
    const t = (tau * i) / 239
    const r = 2 + cos(q * t)
    const p3 = rot3([r * cos(pWind * t), r * sin(pWind * t), -sin(q * t)], 0.52, 0.65)
    return clampPoint(proj2(p3, [cx, cy], 29))
  })
  // Ribbon parallel offset for metallic tubular depth
  const pts2 = Array.from({ length: 240 }, (_, i) => {
    const t = (tau * i) / 239
    const r = 2.18 + cos(q * t)
    const p3 = rot3([r * cos(pWind * t), r * sin(pWind * t), -sin(q * t) + 0.14], 0.52, 0.65)
    return clampPoint(proj2(p3, [cx, cy], 29))
  })
  marks.push(strokeLine(pts2, 'ink', { closed: true, stroke: 'hairline' }))
  marks.push(strokeLine(pts, 'accent', { closed: true, stroke: 'fine' }))
  return marks
}

// 25. Isometric AI Compute Server Blade Rack
function isometricServerBlade(blades: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const base = 198
  const iso = (x: number, y: number, z: number): Point => clampPoint([cx + (x - y) * 0.866, base + (x + y) * 0.42 - z])

  // Outer chassis frame
  const hTotal = 148
  const w = 66
  const d = 58
  const leftWall: Point[] = [iso(-w, d, 0), iso(w, d, 0), iso(w, d, hTotal), iso(-w, d, hTotal)]
  const rightWall: Point[] = [iso(w, -d, 0), iso(w, d, 0), iso(w, d, hTotal), iso(w, -d, hTotal)]
  const topCap: Point[] = [iso(-w, -d, hTotal), iso(w, -d, hTotal), iso(w, d, hTotal), iso(-w, d, hTotal)]
  marks.push(
    polyFill(leftWall, 'ink', 'wash'),
    polyFill(rightWall, 'ink', 'shade'),
    polyFill(topCap, 'ink', 'mist'),
    strokeLine(leftWall, 'ink', { closed: true }),
    strokeLine(rightWall, 'ink', { closed: true }),
    strokeLine(topCap, 'ink', { closed: true }),
  )
  // Stacked liquid-cooled compute blades with status LEDs and heatsink louvers
  for (let i = 0; i < blades; i++) {
    const z0 = 8 + (i * (hTotal - 16)) / blades
    const z1 = z0 + (hTotal - 16) / blades - 4
    const front: Point[] = [iso(-w + 4, d, z0), iso(w - 4, d, z0), iso(w - 4, d, z1), iso(-w + 4, d, z1)]
    marks.push(strokeLine(front, 'ink', { closed: true, stroke: 'hairline' }))
    // Status LEDs along front bezel
    for (let l = 0; l < 3; l++) {
      marks.push(dotMark(iso(-w + 14 + l * 10, d, (z0 + z1) / 2), 1.6, l === 0 ? 'accent' : 'ink', 'deep'))
    }
    // Side exhaust louvers
    marks.push(strokeLine([iso(w, -d + 8, (z0 + z1) / 2), iso(w, d - 8, (z0 + z1) / 2)], 'accent', { stroke: 'hairline' }))
  }
  return marks
}

export const SCIFI_FORMS_STUDIES: readonly Study[] = [
  formStudy(
    'tesseract-hypercube',
    'Tesseract 4D hypercube',
    'Mathematics',
    ['four-dimensional', 'polyhedra', 'geometry'],
    ['4D hypercube', '8-cell', 'tesseract'],
    'A four-dimensional hypercube rotated in the XW and YZ planes and stereographically projected into 2D.',
    '16 vertices and 32 unit edges of [−1, 1]⁴ under SO(4) rotation and central projection.',
    ['4D rotation', 1, 3, 7],
    tesseractHypercube,
  ),
  formStudy(
    'penrose-tiling-patch',
    'Penrose aperiodic tiling',
    'Mathematics',
    ['tiling', 'quasicrystal', 'geometry'],
    ['P3 rhombus tiling', 'aperiodic mosaic', 'Penrose tiles'],
    'Five-fold rotationally symmetric aperiodic rhombi generated by golden-ratio Robinson triangle deflation.',
    'Recursive subdivision of acute and obtuse Robinson triangles by φ = (1 + √5)/2.',
    ['Deflations', 2, 3, 4],
    penroseTiling,
  ),
  formStudy(
    'klein-bottle-immersion',
    'Klein bottle immersion',
    'Mathematics',
    ['topology', 'surfaces', 'spatial-projection'],
    ['figure-8 Klein bottle', 'non-orientable surface', 'Klein surface'],
    'The figure-8 immersion of the non-orientable Klein bottle traced by parametric meridian and longitude curves.',
    'Parametric figure-8 Klein immersion projected orthographically from ℝ³.',
    ['Meridians', 16, 24, 34],
    kleinBottle,
  ),
  formStudy(
    'hopf-fibration-rings',
    'Hopf fibration fibers',
    'Mathematics',
    ['topology', 'four-dimensional', 'surfaces'],
    ['Villarceau circles', 'S3 Hopf fibration', 'linked fiber torus'],
    'Linked Villarceau circles stereographically projected from the Hopf bundle of the 3-sphere S³.',
    'Stereographic projection of fibers (cos(ξ+φ)sin η, sin(ξ+φ)sin η, cos(ξ−φ)cos η, sin(ξ−φ)cos η).',
    ['Fibers per torus', 8, 14, 20],
    hopfFibration,
  ),
  formStudy(
    'gyroid-minimal-surface',
    'Gyroid minimal surface',
    'Mathematics',
    ['surfaces', 'metamaterials', 'geometry'],
    ['TPMS gyroid', 'triply periodic surface', 'Schoen gyroid'],
    'Zero-level iso-contours of Schoen’s triply periodic gyroid metamaterial lattice across three depth slices.',
    'Implicit surface sin(x)cos(y) + sin(y)cos(z) + sin(z)cos(x) = 0 contoured at three z-planes.',
    ['Lattice periods', 2, 3, 4],
    gyroidSurface,
  ),
  formStudy(
    'brutalist-monolith-tower',
    'Brutalist monolith tower',
    'Illustration',
    ['architecture', 'isometric', 'megastructures'],
    ['cyberpunk tower', 'cantilevered monolith', 'brutalist skyscraper'],
    'Cantilevered architectural concrete blocks with recessed louver slits and a rooftop telemetry spire.',
    'Isometric orthographic extrusion of offset rectangular prism tiers.',
    ['Cantilever tiers', 3, 5, 7],
    brutalistMonolith,
    'illustrative',
  ),
  formStudy(
    'arcology-pyramid-city',
    'Arcology pyramid city',
    'Illustration',
    ['architecture', 'megastructures', 'isometric'],
    ['sci-fi arcology', 'stepped megastructure', 'ziggurat city'],
    'A terraced self-contained urban pyramid stepping inward toward a central atmospheric sky-well.',
    'Isometric stacked pyramidal terraces with alternating shaded facades.',
    ['Terrace tiers', 4, 6, 9],
    arcologyPyramid,
    'illustrative',
  ),
  formStudy(
    'icosahedral-capsule-pod',
    'Geodesic icosahedron pod',
    'Mathematics',
    ['polyhedra', 'architecture', 'spatial-projection'],
    ['geodesic dome pod', 'icosahedral sphere', 'subdivided polyhedron'],
    'A frequency-subdivided spherical icosahedron rendered with back-face culling and directional facet tones.',
    'Unit icosahedron vertices projected to S² after optional midpoint triangle subdivision.',
    ['Subdivision freq', 1, 2, 2],
    icosahedralPod,
  ),
  formStudy(
    'bismuth-hopper-crystal',
    'Bismuth hopper crystal',
    'Illustration',
    ['mineralogy', 'crystals', 'isometric'],
    ['bismuth staircase', 'hopper crystal', 'iridescent crystal'],
    'Stepped rectangular hopper terraces produced when crystal edges grow faster than face interiors.',
    'Isometric concentric square step terraces with shaded vertical risers.',
    ['Hopper steps', 4, 6, 9],
    bismuthHopperCrystal,
    'illustrative',
  ),
  formStudy(
    'pyrite-twin-cube',
    'Pyrite iron-cross twin',
    'Illustration',
    ['mineralogy', 'crystals', 'polyhedra'],
    ['interpenetrating cubes', 'pyrite crystal', 'mineral twin'],
    'Two interpenetrating cubic pyrite crystals bearing orthogonal surface growth striations.',
    'Dual rotated 3D cubes with back-face culling and alternating face-striation lines.',
    ['Striations', 3, 5, 8],
    pyriteTwinCube,
    'illustrative',
  ),
  formStudy(
    'hexagonal-basalt-columns',
    'Hexagonal basalt columns',
    'Illustration',
    ['geology', 'architecture', 'isometric'],
    ['Giant’s Causeway', 'columnar basalt', 'hexagonal pillars'],
    'Polygonal cooling-fracture basalt columns rising in terraced hexagonal steps.',
    'Hexagonal axial grid extruded with radial height profile and painter’s depth order.',
    ['Column rings', 2, 3, 4],
    hexagonalBasalt,
    'illustrative',
  ),
  formStudy(
    'topographic-crater-caldera',
    'Impact crater caldera',
    'Illustration',
    ['planetary', 'topography', 'cartography'],
    ['lunar crater contours', 'caldera elevation map', 'topographic crater'],
    'Elevation contour rings tracing an impact crater rim, terraced inner wall and central peak.',
    'Harmonic-modulated concentric elevation isolines around a central uplift.',
    ['Contour rings', 6, 10, 14],
    craterCaldera,
  ),
  formStudy(
    'astrolabe-celestial-rete',
    'Celestial astrolabe rete',
    'Illustration',
    ['astronomy', 'horology', 'instrumentation'],
    ['planispheric astrolabe', 'star pointers', 'ecliptic rete'],
    'An engraved astronomical astrolabe with eccentric zodiac ring, altitude almucantars and curved star pointers.',
    'Stereographic ecliptic circle, almucantar arcs, rotating alidade and radial star daggers.',
    ['Star pointers', 6, 10, 14],
    astrolabeRete,
    'illustrative',
  ),
  formStudy(
    'armillary-orrery-rings',
    'Armillary celestial orrery',
    'Illustration',
    ['astronomy', 'spatial-projection', 'instrumentation'],
    ['armillary sphere', 'celestial rings', 'brass orrery'],
    'Intersecting celestial meridian and ecliptic hoops revolving around a central solar sphere.',
    'Rotated 3D great circles projected orthographically with a tilted polar axis.',
    ['Celestial hoops', 4, 6, 9],
    armillaryOrrery,
  ),
  formStudy(
    'voronoi-cyber-armor',
    'Voronoi cyber-armor cells',
    'Mathematics',
    ['voronoi', 'tiling', 'cybernetics'],
    ['cellular armor', 'Dirichlet tessellation', 'Voronoi plating'],
    'Inset polygonal armor plates derived from exact half-plane Voronoi cells over a phyllotaxis seed lattice.',
    'Exact Sutherland–Hodgman half-plane Voronoi tessellation over golden-angle spiral generators.',
    ['Armor cells', 14, 22, 32],
    voronoiCyberArmor,
  ),
  formStudy(
    'lorenz-strange-attractor',
    'Lorenz strange attractor',
    'Mathematics',
    ['chaos', 'dynamical-systems', 'curves'],
    ['butterfly attractor', 'Lorenz system', 'chaotic trajectory'],
    'A deterministic chaotic trajectory spiraling endlessly between the two wings of the Lorenz convection system.',
    'Euler integration of dx/dt = σ(y−x), dy/dt = x(ρ−z)−y, dz/dt = xy−βz (σ=10, ρ=28, β=8/3).',
    ['Trajectory length', 4, 7, 10],
    lorenzAttractor,
  ),
  formStudy(
    'aizawa-torus-attractor',
    'Aizawa torus attractor',
    'Mathematics',
    ['chaos', 'dynamical-systems', 'spatial-projection'],
    ['Aizawa attractor', 'torus chaos', '3D strange attractor'],
    'A sculpted chaotic trajectory winding through an axial funnel and returning across a spherical shell.',
    'Numerical integration of the 3D Aizawa system projected from an oblique viewing angle.',
    ['Orbit loops', 4, 7, 10],
    aizawaAttractor,
  ),
  formStudy(
    'apollonian-gasket-fractal',
    'Apollonian gasket fractal',
    'Mathematics',
    ['fractals', 'geometry', 'circle-packing'],
    ['Descartes circle packing', 'Apollonian circles', 'tangent fractal'],
    'Mutually tangent circles packed recursively inside curved triangular gaps via Descartes’ circle theorem.',
    'Recursive curvature and complex center solution k₄ = k₁ + k₂ + k₃ ± 2√(k₁k₂ + k₂k₃ + k₃k₁).',
    ['Packing depth', 2, 3, 4],
    apollonianGasket,
  ),
  formStudy(
    'menger-slice-cantor',
    'Sierpiński–Menger carpet',
    'Mathematics',
    ['fractals', 'geometry', 'tiling'],
    ['Sierpinski carpet', 'Menger sponge face', 'Cantor square'],
    'A recursive cross-section of a Menger sponge removing the central ninth at every scale.',
    'Iterative 3×3 subdivision retaining the 8 perimeter sub-squares up to depth d.',
    ['Recursion depth', 2, 3, 4],
    mengerSponge,
  ),
  formStudy(
    'cyber-sigil-monogram',
    'Cybernetic polygram sigil',
    'Illustration',
    ['glyph', 'geometry', 'hud'],
    ['sci-fi emblem', 'geometric sigil', 'cyber monogram'],
    'Nested angular polygrams and star chords framed inside a calibrated circular telemetry seal.',
    'Concentric rotated N-gons with skip-2 star diagonals.',
    ['Symmetry fold', 5, 7, 9],
    cyberSigilMonogram,
  ),
  formStudy(
    'wavefunction-interference-lattice',
    'Quasicrystal wave lattice',
    'Mathematics',
    ['quasicrystal', 'waves', 'pattern'],
    ['plane-wave quasicrystal', 'interference lattice', 'optical lattice'],
    'Interference maxima of N equal-angle plane waves generating a five-, seven- or nine-fold optical quasicrystal.',
    'Thresholded amplitude map of (1/N) Σ cos(k·r) over N orientations in [0, π).',
    ['Plane waves', 5, 7, 9],
    wavefunctionLattice,
  ),
  formStudy(
    'catenoid-helicoid-morph',
    'Catenoid–helicoid morph',
    'Mathematics',
    ['surfaces', 'differential-geometry', 'spatial-projection'],
    ['Bonnet transformation', 'minimal surface morph', 'catenoid to helicoid'],
    'Isometric bending from a waisted catenoid into a ruled helicoid while preserving zero mean curvature everywhere.',
    'Associated minimal surface family parameterized by Bonnet angle θ ∈ [0, π/2].',
    ['Bonnet phase', 0, 3, 6],
    catenoidHelicoidMorph,
  ),
  formStudy(
    'superformula-botanical-star',
    'Gielis superformula star',
    'Mathematics',
    ['parametric-curves', 'polar-curves', 'geometry'],
    ['superformula', 'Gielis curve', 'superellipse star'],
    'Nested polar contours swept by Johan Gielis’s superformula across changing rotational symmetry.',
    'r(φ) = (|cos(mφ/4)|^n₂ + |sin(mφ/4)|^n₃)^(-1/n₁) at four concentric exponents.',
    ['Symmetry lobes', 5, 8, 12],
    superformulaStar,
  ),
  formStudy(
    'clifford-torus-knot',
    'Clifford (p, q) torus knot',
    'Mathematics',
    ['topology', 'knots', 'spatial-projection'],
    ['torus knot', 'braided knot', '3D knot curve'],
    'A closed non-intersecting curve winding p times longitudinally and q times meridionally around a torus.',
    'Parametric torus knot ((2 + cos qt) cos pt, (2 + cos qt) sin pt, −sin qt) with offset ribbon.',
    ['Longitudinal winds', 2, 3, 5],
    cliffordTorusKnot,
  ),
  formStudy(
    'isometric-server-blade',
    'Compute server blade rack',
    'Illustration',
    ['hardware', 'isometric', 'architecture'],
    ['AI compute rack', 'server chassis', 'blade cluster'],
    'An isometric high-density compute chassis packed with liquid-cooled server blades and status indicators.',
    'Isometric orthographic rack projection with stacked modular compute sleds.',
    ['Compute blades', 4, 6, 9],
    isometricServerBlade,
    'illustrative',
  ),
]
