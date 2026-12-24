import type { Mark, Point, Study } from './definition'
import { clampPoint, dotMark, polyFill, strokeLine } from './engraving'

const { PI, cos, sin, sqrt, abs, max } = Math
const tau = 2 * PI

const rot3 = ([x, y, z]: [number, number, number], yaw: number, pitch: number): [number, number, number] => {
  const cy = cos(yaw)
  const sy = sin(yaw)
  const cp = cos(pitch)
  const sp = sin(pitch)
  const x1 = x * cy + z * sy
  const z1 = -x * sy + z * cy
  return [x1, y * cp - z1 * sp, y * sp + z1 * cp]
}

function mathStudy(
  id: string,
  title: string,
  tags: string[],
  aliases: string[],
  description: string,
  basis: string,
  [label, minV, initial, maxV]: [string, number, number, number],
  draw: (n: number) => Mark[],
): Study {
  return {
    id,
    title,
    category: 'Mathematics',
    provenance: 'math-derived',
    description,
    basis,
    tags: ['scifi', 'futuristic', ...tags],
    aliases,
    parameters: [{ key: 'detail', label, min: minV, max: maxV, step: 1, initial }],
    model: ({ detail }) => ({ marks: draw(detail) }),
  }
}

// 1. 4D 24-Cell Self-Dual Polychoron Projection
function cell24Polytope(rotStep: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  const a = 0.28 + rotStep * 0.18
  // All 24 vertices of the 24-cell: permutations of (±1, ±1, 0, 0)
  const v4: [number, number, number, number][] = []
  for (let i = 0; i < 4; i++) {
    for (let j = i + 1; j < 4; j++) {
      for (const si of [-1, 1]) {
        for (const sj of [-1, 1]) {
          const p: [number, number, number, number] = [0, 0, 0, 0]
          p[i] = si
          p[j] = sj
          v4.push(p)
        }
      }
    }
  }
  const pts = v4.map(([x, y, z, w]): Point => {
    const x1 = x * cos(a) - w * sin(a)
    const w1 = x * sin(a) + w * cos(a)
    const s = 1.65 / (2.8 - w1)
    const p3 = rot3([x1 * s, y * s, z * s], 0.45, 0.35)
    return clampPoint([cx + p3[0] * 78, cy - p3[1] * 78])
  })
  for (let i = 0; i < v4.length; i++) {
    for (let j = i + 1; j < v4.length; j++) {
      const d2 = (v4[i][0] - v4[j][0]) ** 2 + (v4[i][1] - v4[j][1]) ** 2 + (v4[i][2] - v4[j][2]) ** 2 + (v4[i][3] - v4[j][3]) ** 2
      if (abs(d2 - 2) < 1e-4) {
        marks.push(strokeLine([pts[i], pts[j]], i < 8 ? 'accent' : 'ink', { stroke: 'hairline' }))
      }
    }
    marks.push(dotMark(pts[i], 2.4, i < 8 ? 'accent' : 'ink', 'deep'))
  }
  return marks
}

// 2. 4D 600-Cell Coxeter 30-Fold Petrie Projection
function cell600Petrie(rings: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  const radii = [92, 74, 54, 32]
  const activeRings = radii.slice(0, rings)
  const pts: Point[][] = activeRings.map((r, ri) =>
    Array.from({ length: 30 }, (_, i) => {
      const a = (tau * i) / 30 + (ri % 2 ? PI / 30 : 0)
      return [cx + r * cos(a), cy + r * sin(a)]
    }),
  )
  for (let r = 0; r < pts.length; r++) {
    marks.push(strokeLine(pts[r], r === 0 ? 'ink' : 'accent', { closed: true, stroke: 'hairline' }))
    for (let i = 0; i < 30; i++) {
      if (r + 1 < pts.length) {
        marks.push(strokeLine([pts[r][i], pts[r + 1][i]], 'ink', { stroke: 'hairline' }))
        marks.push(strokeLine([pts[r][i], pts[r + 1][(i + 29) % 30]], r === 0 ? 'accent' : 'guide', { stroke: 'hairline' }))
      }
      if (r === 0 && i % 2 === 0) marks.push(dotMark(pts[r][i], 1.8, 'accent', 'deep'))
    }
  }
  return marks
}

// 3. E8 Lie Group 8D Root System Petrie Projection (paired with 3D model!)
function e8LieGroupPetrie(chords: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  // 8 concentric 30-vertex Petrie orbits of the 240 E8 roots (radius ratios from Coxeter H4 folding)
  const radii = [94, 82, 71, 61, 50, 39, 27, 15]
  const rings: Point[][] = radii.map((r, ri) =>
    Array.from({ length: 30 }, (_, i) => {
      const a = (tau * i) / 30 + (ri % 2 ? PI / 30 : 0)
      return [cx + r * cos(a), cy + r * sin(a)]
    }),
  )
  // Stride chords across the outer orbits creating the unmistakable E8 mandala lattice
  const strides = [1, 4, 7, 11].slice(0, chords)
  for (let s = 0; s < strides.length; s++) {
    const k = strides[s]
    const ring = rings[s % 4]
    for (let i = 0; i < 30; i++) {
      marks.push(strokeLine([ring[i], ring[(i + k) % 30]], s === 1 ? 'accent' : 'ink', { stroke: 'hairline' }))
    }
  }
  for (let r = 0; r < rings.length; r++) {
    for (let i = 0; i < 30; i++) {
      if (r < 4 || i % 2 === 0) marks.push(dotMark(rings[r][i], r === 0 ? 1.8 : 1.1, r === 1 || r === 5 ? 'accent' : 'ink', 'deep'))
    }
  }
  return marks
}

// 4. Enneper Minimal Surface Saddle Wireframe
function enneperSurface(lines: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  const pt = (u: number, v: number): Point => {
    const x = u - (u * u * u) / 3 + u * v * v
    const y = v - (v * v * v) / 3 + v * u * u
    const z = u * u - v * v
    const p3 = rot3([x, y, z], 0.58, 0.72)
    return clampPoint([cx + p3[0] * 34, cy - p3[1] * 34])
  }
  for (let i = 0; i <= lines; i++) {
    const u = -1.45 + (2.9 * i) / lines
    const pts = Array.from({ length: 28 }, (_, j) => pt(u, -1.45 + (2.9 * j) / 27))
    marks.push(strokeLine(pts, i === Math.floor(lines / 2) ? 'accent' : 'ink', { stroke: 'hairline' }))
  }
  for (let j = 0; j <= lines; j++) {
    const v = -1.45 + (2.9 * j) / lines
    const pts = Array.from({ length: 28 }, (_, i) => pt(-1.45 + (2.9 * i) / 27, v))
    marks.push(strokeLine(pts, j === Math.floor(lines / 2) ? 'accent' : 'ink', { stroke: 'hairline' }))
  }
  return marks
}

// 5. Boy's Surface Real Projective Plane Immersion
function boySurface(slices: number): Mark[] {
  const marks: Mark[] = []
  const s2 = sqrt(2)
  const rawPt = (u: number, v: number): [number, number] => {
    const denom = 2 - s2 * sin(3 * u) * sin(2 * v)
    const x = (s2 * cos(v) * cos(v) * cos(2 * u) + cos(u) * sin(2 * v)) / denom
    const y = (s2 * cos(v) * cos(v) * sin(2 * u) - sin(u) * sin(2 * v)) / denom
    const z = (3 * cos(v) * cos(v)) / denom - 0.85
    const p3 = rot3([x, y, z], 0.55, 0.85)
    return [p3[0], -p3[1]]
  }
  const curves: Array<Array<[number, number]>> = []
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity
  for (let i = 0; i < slices; i++) {
    const u = (PI * i) / slices
    const pts = Array.from({ length: 34 }, (_, j) => {
      const p = rawPt(u, -PI / 2 + (PI * j) / 33)
      if (p[0] < minX) minX = p[0]
      if (p[0] > maxX) maxX = p[0]
      if (p[1] < minY) minY = p[1]
      if (p[1] > maxY) maxY = p[1]
      return p
    })
    curves.push(pts)
  }
  const scale = Math.min(220 / (maxX - minX || 1), 184 / (maxY - minY || 1))
  const ox = 160 - ((minX + maxX) / 2) * scale
  const oy = 120 - ((minY + maxY) / 2) * scale
  for (let i = 0; i < curves.length; i++) {
    const mapped = curves[i].map(([px, py]): Point => clampPoint([ox + px * scale, oy + py * scale]))
    marks.push(strokeLine(mapped, i % 3 === 0 ? 'accent' : 'ink', { stroke: 'hairline' }))
  }
  return marks
}

// 6. Dini Twisted Constant-Negative-Curvature Pseudosphere
function diniPseudosphere(turns: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  const b = 0.22
  const pt = (u: number, v: number): Point => {
    const x = cos(u) * sin(v)
    const y = sin(u) * sin(v)
    const z = cos(v) + Math.log(Math.tan(v / 2)) + b * u
    const p3 = rot3([x, y, z * 0.52], 0.45, 0.72)
    return clampPoint([cx + p3[0] * 74, cy - p3[1] * 74])
  }
  for (let i = 0; i <= 10; i++) {
    const v = 0.2 + (1.55 * i) / 10
    const pts = Array.from({ length: 64 }, (_, j) => pt((tau * turns * j) / 63, v))
    marks.push(strokeLine(pts, i === 5 ? 'accent' : 'ink', { stroke: i === 5 ? 'fine' : 'hairline' }))
  }
  return marks
}

// 7. Costa Genus-1 Minimal Surface Saddle Ribbons
function costaMinimalSurface(slices: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  for (let i = 0; i < slices; i++) {
    const z = -1 + (2 * i) / max(1, slices - 1)
    const pts = Array.from({ length: 56 }, (_, j): Point => {
      const a = (tau * j) / 56
      const r = 34 + 48 * abs(z) + 18 * cos(2 * a) * (1 - abs(z))
      const p3 = rot3([r * cos(a), z * 68, r * sin(a)], 0.42, 0.48)
      return clampPoint([cx + p3[0], cy - p3[1]])
    })
    marks.push(strokeLine(pts, abs(z) < 0.25 ? 'accent' : 'ink', { closed: true, stroke: abs(z) < 0.25 ? 'fine' : 'hairline' }))
  }
  return marks
}

// 8. Seifert Orientable Ribbon Surface on Trefoil
function seifertTrefoil(ribbons: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  for (let r = 0; r < ribbons; r++) {
    const f = -1 + (2 * r) / max(1, ribbons - 1)
    const pts = Array.from({ length: 120 }, (_, i): Point => {
      const t = (tau * i) / 119
      const rad = 2.0 + 0.35 * f * cos(1.5 * t) + cos(3 * t)
      const x = rad * cos(2 * t)
      const y = rad * sin(2 * t)
      const z = sin(3 * t) + 0.45 * f * sin(1.5 * t)
      const p3 = rot3([x, y, z], 0.45, 0.62)
      return clampPoint([cx + p3[0] * 29, cy - p3[1] * 29])
    })
    marks.push(strokeLine(pts, r === 0 || r === ribbons - 1 ? 'accent' : 'ink', { closed: true, stroke: r === 0 || r === ribbons - 1 ? 'fine' : 'hairline' }))
  }
  return marks
}

// 9. Borromean Brunnian Mutually Linked Rings
function borromeanRings(bands: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  const specs: Array<{ rot: number; role: 'ink' | 'accent' }> = [
    { rot: 0, role: 'ink' },
    { rot: tau / 3, role: 'accent' },
    { rot: (2 * tau) / 3, role: 'ink' },
  ]
  for (const { rot, role } of specs) {
    for (let b = 0; b < bands; b++) {
      const scale = 1 - b * 0.08
      const pts = Array.from({ length: 64 }, (_, i): Point => {
        const a = (tau * i) / 64
        const x0 = 86 * scale * cos(a)
        const y0 = 50 * scale * sin(a)
        return clampPoint([cx + x0 * cos(rot) - y0 * sin(rot), cy + x0 * sin(rot) + y0 * cos(rot)])
      })
      marks.push(strokeLine(pts, role, { closed: true, stroke: b === 0 ? undefined : 'hairline' }))
    }
  }
  return marks
}

// 10. Rössler Folded Spiral Strange Attractor
function rosslerAttractor(steps: number): Mark[] {
  const marks: Mark[] = []
  let x = 0.5
  let y = 0.5
  let z = 0.1
  const a = 0.2
  const b = 0.2
  const c = 5.7
  const dt = 0.035
  const pts: Point[] = []
  for (let i = 0; i < steps * 260; i++) {
    const dx = -y - z
    const dy = x + a * y
    const dz = b + z * (x - c)
    x += dx * dt
    y += dy * dt
    z += dz * dt
    if (i > 120 && i % 2 === 0) {
      const p3 = rot3([x, y, z - 6], 0.48, 0.72)
      pts.push(clampPoint([160 + p3[0] * 7.2, 126 - p3[1] * 6.8]))
    }
  }
  const split = Math.floor(pts.length * 0.75)
  marks.push(strokeLine(pts.slice(0, split), 'ink', { stroke: 'hairline' }), strokeLine(pts.slice(split - 1), 'accent', { stroke: 'fine' }))
  return marks
}

// 11. Thomas Cyclically Symmetric 3D Chaos Attractor
function thomasAttractor(steps: number): Mark[] {
  const marks: Mark[] = []
  let x = 0.1
  let y = -0.3
  let z = 0.5
  const b = 0.19
  const dt = 0.12
  const pts: Point[] = []
  for (let i = 0; i < steps * 280; i++) {
    const dx = sin(y) - b * x
    const dy = sin(z) - b * y
    const dz = sin(x) - b * z
    x += dx * dt
    y += dy * dt
    z += dz * dt
    if (i > 60 && i % 2 === 0) {
      const p3 = rot3([x, y, z], 0.65, 0.55)
      pts.push(clampPoint([160 + p3[0] * 24, 120 - p3[1] * 24]))
    }
  }
  const split = Math.floor(pts.length * 0.72)
  marks.push(strokeLine(pts.slice(0, split), 'ink', { stroke: 'hairline' }), strokeLine(pts.slice(split - 1), 'accent', { stroke: 'fine' }))
  return marks
}

// 12. Halvorsen Three-Fold Symmetric Strange Attractor
function halvorsenAttractor(steps: number): Mark[] {
  const marks: Mark[] = []
  let x = -1.48
  let y = -1.51
  let z = 2.04
  const a = 1.4
  const dt = 0.005
  const deriv = (px: number, py: number, pz: number): [number, number, number] => [
    -a * px - 4 * py - 4 * pz - py * py,
    -a * py - 4 * pz - 4 * px - pz * pz,
    -a * pz - 4 * px - 4 * py - px * px,
  ]
  const raw: Point[] = []
  for (let i = 0; i < steps * 260; i++) {
    const [k1x, k1y, k1z] = deriv(x, y, z)
    const [k2x, k2y, k2z] = deriv(x + 0.5 * dt * k1x, y + 0.5 * dt * k1y, z + 0.5 * dt * k1z)
    const [k3x, k3y, k3z] = deriv(x + 0.5 * dt * k2x, y + 0.5 * dt * k2y, z + 0.5 * dt * k2z)
    const [k4x, k4y, k4z] = deriv(x + dt * k3x, y + dt * k3y, z + dt * k3z)
    x += (dt / 6) * (k1x + 2 * k2x + 2 * k3x + k4x)
    y += (dt / 6) * (k1y + 2 * k2y + 2 * k3y + k4y)
    z += (dt / 6) * (k1z + 2 * k2z + 2 * k3z + k4z)
    if (i > 80 && i % 2 === 0) {
      const p3 = rot3([x, y, z], 0.78, 0.62)
      raw.push([p3[0], -p3[1]])
    }
  }
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity
  for (const [px, py] of raw) {
    if (px < minX) minX = px
    if (px > maxX) maxX = px
    if (py < minY) minY = py
    if (py > maxY) maxY = py
  }
  const scale = Math.min(236 / (maxX - minX || 1), 186 / (maxY - minY || 1))
  const ox = 160 - ((minX + maxX) / 2) * scale
  const oy = 120 - ((minY + maxY) / 2) * scale
  const pts = raw.map(([px, py]): Point => clampPoint([ox + px * scale, oy + py * scale]))
  const split = Math.floor(pts.length * 0.74)
  marks.push(strokeLine(pts.slice(0, split), 'ink', { stroke: 'hairline' }), strokeLine(pts.slice(split - 1), 'accent', { stroke: 'fine' }))
  return marks
}

// 13. Multi-Scroll Double-Wing Chaotic Phase Portrait
function multiScrollChaos(scrolls: number): Mark[] {
  const marks: Mark[] = []
  const cy = 120
  for (let s = 0; s < scrolls; s++) {
    const ox = 64 + (192 * s) / max(1, scrolls - 1)
    const pts = Array.from({ length: 72 }, (_, i): Point => {
      const t = i / 71
      const a = t * tau * 3.2
      const r = 10 + 36 * t
      return clampPoint([ox + r * cos(a), cy + r * 1.45 * sin(a)])
    })
    marks.push(strokeLine(pts, s % 2 === 0 ? 'accent' : 'ink', { stroke: 'hairline' }))
    if (s + 1 < scrolls) {
      const nx = 64 + (192 * (s + 1)) / max(1, scrolls - 1)
      marks.push(strokeLine([[ox + 18, cy - 32], [nx - 18, cy + 32]], 'accent', { stroke: 'hairline', dash: 'dotted' }))
    }
  }
  return marks
}

// 14. Douady Rabbit Julia Set Escape Contour
function juliaSetBoundary(detail: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  const cr = -0.123
  const ci = 0.745
  const cols = 28 + detail * 4
  const rows = 22 + detail * 3
  const ox = 44
  const oy = 24
  const w = 232
  const h = 192
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      let zr = -1.55 + (3.1 * c) / (cols - 1)
      let zi = -1.25 + (2.5 * r) / (rows - 1)
      let it = 0
      while (zr * zr + zi * zi < 4 && it < 18) {
        const nr = zr * zr - zi * zi + cr
        zi = 2 * zr * zi + ci
        zr = nr
        it++
      }
      if (it >= 10) {
        const x = ox + (c / (cols - 1)) * w
        const y = oy + (r / (rows - 1)) * h
        marks.push(dotMark([x, y], it === 18 ? 1.8 : 1.1, it >= 16 ? 'accent' : 'ink', it === 18 ? 'deep' : 'shade'))
      }
    }
  }
  marks.push(dotMark([cx, cy], 1.5, 'accent', 'deep'))
  return marks
}

// 15. Heighway Dragon Space-Filling Fractal Curve
function dragonHeighway(order: number): Mark[] {
  const marks: Mark[] = []
  let pts: Point[] = [[86, 146], [234, 146]]
  for (let k = 0; k < order; k++) {
    const next: Point[] = [pts[0]]
    for (let i = 0; i + 1 < pts.length; i++) {
      const [ax, ay] = pts[i]
      const [bx, by] = pts[i + 1]
      const mx = (ax + bx) / 2
      const my = (ay + by) / 2
      const dx = (bx - ax) / 2
      const dy = (by - ay) / 2
      const dir = i % 2 === 0 ? 1 : -1
      next.push([mx - dir * dy, my + dir * dx], [bx, by])
    }
    pts = next
  }
  const clamped = pts.map((pt) => clampPoint(pt))
  const mid = Math.floor(clamped.length / 2)
  marks.push(strokeLine(clamped.slice(0, mid + 1), 'ink', { stroke: 'fine' }), strokeLine(clamped.slice(mid), 'accent', { stroke: 'fine' }))
  return marks
}

// 16. Peano-Gosper Hexagonal Flowsnake Fractal
function gosperFlowsnake(order: number): Mark[] {
  const marks: Mark[] = []
  let str = 'A'
  for (let i = 0; i < order; i++) {
    let next = ''
    for (const ch of str) {
      if (ch === 'A') next += 'A-B--B+A++AA+B-'
      else if (ch === 'B') next += '+A-BB--B-A++A+B'
      else next += ch
    }
    str = next
  }
  let x = 0
  let y = 0
  let a = 0
  const raw: Point[] = [[0, 0]]
  for (const ch of str) {
    if (ch === 'A' || ch === 'B') {
      x += cos(a)
      y += sin(a)
      raw.push([x, y])
    } else if (ch === '+') a += PI / 3
    else if (ch === '-') a -= PI / 3
  }
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity
  for (const [px, py] of raw) {
    if (px < minX) minX = px
    if (px > maxX) maxX = px
    if (py < minY) minY = py
    if (py > maxY) maxY = py
  }
  const scale = Math.min(240 / (maxX - minX || 1), 184 / (maxY - minY || 1))
  const ox = 160 - ((minX + maxX) / 2) * scale
  const oy = 120 - ((minY + maxY) / 2) * scale
  const pts = raw.map(([px, py]): Point => clampPoint([ox + px * scale, oy + py * scale]))
  const split = Math.floor(pts.length * 0.65)
  marks.push(strokeLine(pts.slice(0, split + 1), 'ink', { stroke: 'fine' }), strokeLine(pts.slice(split), 'accent', { stroke: 'fine' }))
  return marks
}

// 17. Hilbert Continuous Space-Filling Curve
function hilbertCurve(order: number): Mark[] {
  const marks: Mark[] = []
  const n = 1 << order
  const d2xy = (d: number): [number, number] => {
    let x = 0
    let y = 0
    let t = d
    for (let s = 1; s < n; s <<= 1) {
      const rx = 1 & (t >> 1)
      const ry = 1 & (t ^ rx)
      if (ry === 0) {
        if (rx === 1) {
          x = s - 1 - x
          y = s - 1 - y
        }
        const tmp = x
        x = y
        y = tmp
      }
      x += s * rx
      y += s * ry
      t >>= 2
    }
    return [x, y]
  }
  const total = n * n
  const pad = 184 / max(1, n - 1)
  const pts = Array.from({ length: total }, (_, i): Point => {
    const [gx, gy] = d2xy(i)
    return [68 + gx * pad, 28 + gy * pad]
  })
  const mid = Math.floor(pts.length / 2)
  marks.push(strokeLine(pts.slice(0, mid + 1), 'ink', { stroke: 'fine' }), strokeLine(pts.slice(mid), 'accent', { stroke: 'fine' }))
  return marks
}

// 18. Koch Anti-Snowflake Inward Star Cavity
function kochAntiSnowflake(depth: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 126
  const R = 94
  let pts: Point[] = Array.from({ length: 3 }, (_, i) => [cx + R * cos(-PI / 2 + (tau * i) / 3), cy + R * sin(-PI / 2 + (tau * i) / 3)])
  for (let d = 0; d < depth; d++) {
    const next: Point[] = []
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i]
      const b = pts[(i + 1) % pts.length]
      const p1: Point = [a[0] + (b[0] - a[0]) / 3, a[1] + (b[1] - a[1]) / 3]
      const p2: Point = [a[0] + (2 * (b[0] - a[0])) / 3, a[1] + (2 * (b[1] - a[1])) / 3]
      const dx = p2[0] - p1[0]
      const dy = p2[1] - p1[1]
      // Inward peak for anti-snowflake!
      const peak: Point = [p1[0] + dx * 0.5 - dy * 0.866, p1[1] + dy * 0.5 + dx * 0.866]
      next.push(a, p1, peak, p2)
    }
    pts = next
  }
  const clamped = pts.map((pt) => clampPoint(pt))
  marks.push(polyFill(clamped, 'accent', 'wash'), strokeLine(clamped, 'ink', { closed: true, stroke: 'fine' }))
  return marks
}

// 19. Deterministic Barnsley Affine IFS Fractal Fern
function barnsleyFern(points: number): Mark[] {
  const marks: Mark[] = []
  let x = 0
  let y = 0
  let seed = 42
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0
    return seed / 4294967296
  }
  const total = points * 40
  for (let i = 0; i < total; i++) {
    const r = rand()
    let nx: number
    let ny: number
    if (r < 0.01) {
      nx = 0
      ny = 0.16 * y
    } else if (r < 0.86) {
      nx = 0.85 * x + 0.04 * y
      ny = -0.04 * x + 0.85 * y + 1.6
    } else if (r < 0.93) {
      nx = 0.2 * x - 0.26 * y
      ny = 0.23 * x + 0.22 * y + 1.6
    } else {
      nx = -0.15 * x + 0.28 * y
      ny = 0.26 * x + 0.24 * y + 0.44
    }
    x = nx
    y = ny
    if (i > 15) {
      const px = clampPoint([160 + x * 32, 220 - y * 19.6])
      marks.push(dotMark(px, i % 7 === 0 ? 1.5 : 0.95, y > 6.5 ? 'accent' : 'ink', 'deep'))
    }
  }
  return marks
}

// 20. Order-3 Heptagonal {7,3} Hyperbolic Tessellation
function hyperbolicTiling73(rings: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  const R = 94
  marks.push({ kind: 'circle', center: [cx, cy], radius: R, role: 'ink', paint: 'fill', tone: 'mist' }, { kind: 'circle', center: [cx, cy], radius: R, role: 'ink' })
  // Concentric hyperbolic geodesic heptagonal rings scaled via tanh
  for (let r = 1; r <= rings; r++) {
    const rad = Math.tanh(r * 0.46) * R
    const sides = 7 * r
    const pts: Point[] = Array.from({ length: sides }, (_, i) => [cx + rad * cos((tau * i) / sides), cy + rad * sin((tau * i) / sides)])
    marks.push(strokeLine(pts, r === 1 ? 'accent' : 'ink', { closed: true, stroke: r === 1 ? 'fine' : 'hairline' }))
    if (r > 1) {
      const prevRad = Math.tanh((r - 1) * 0.46) * R
      const prevSides = 7 * (r - 1)
      for (let i = 0; i < prevSides; i++) {
        const a = (tau * i) / prevSides
        marks.push(strokeLine([[cx + prevRad * cos(a), cy + prevRad * sin(a)], [cx + rad * cos(a), cy + rad * sin(a)]], 'ink', { stroke: 'hairline' }))
      }
    }
  }
  return marks
}

// 21. Schottky Möbius Inversion Fractal Circle Chain
function schottkyCircles(depth: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  const drawChain = (x: number, y: number, r: number, lvl: number, skipDir: number) => {
    if (lvl <= 0 || r < 3) return
    marks.push({ kind: 'circle', center: [x, y], radius: r, role: lvl === depth ? 'ink' : 'accent', stroke: lvl >= depth - 1 ? 'fine' : 'hairline' })
    const childR = r * 0.414
    for (let dir = 0; dir < 4; dir++) {
      if (dir === skipDir) continue
      const a = (PI / 2) * dir
      const nx = x + (r - childR) * cos(a)
      const ny = y + (r - childR) * sin(a)
      drawChain(nx, ny, childR, lvl - 1, (dir + 2) % 4)
    }
  }
  drawChain(cx, cy, 92, depth, -1)
  return marks
}

// 22. Modular Times-Table Cardioid Envelope (m·k mod N)
function modularTimesTable(mult: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  const R = 92
  const N = 72
  marks.push({ kind: 'circle', center: [cx, cy], radius: R, role: 'ink', stroke: 'fine' })
  for (let k = 0; k < N; k++) {
    const a0 = PI + (tau * k) / N
    const a1 = PI + (tau * ((k * mult) % N)) / N
    marks.push(strokeLine([[cx + R * cos(a0), cy + R * sin(a0)], [cx + R * cos(a1), cy + R * sin(a1)]], k % 4 === 0 ? 'accent' : 'ink', { stroke: 'hairline' }))
  }
  return marks
}

// 23. Polygonal Maurer Rose Angular Stride Web
function maurerRose(nPetals: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  const d = 29
  const pts: Point[] = Array.from({ length: 121 }, (_, i) => {
    const th = (i * d * PI) / 180
    const r = 92 * sin(nPetals * th)
    return clampPoint([cx + r * cos(th), cy + r * sin(th)])
  })
  const smooth: Point[] = Array.from({ length: 181 }, (_, i) => {
    const th = (tau * i) / 180
    const r = 92 * sin(nPetals * th)
    return clampPoint([cx + r * cos(th), cy + r * sin(th)])
  })
  marks.push(strokeLine(pts, 'ink', { stroke: 'hairline' }), strokeLine(smooth, 'accent', { stroke: 'fine' }))
  return marks
}

// 24. Multi-Gear Hypotrochoid Spirograph Web
function spirographWeb(layers: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  for (let l = 0; l < layers; l++) {
    const R = 74
    const r = 24 - l * 3
    const d = 42 + l * 6
    const pts = Array.from({ length: 180 }, (_, i): Point => {
      const t = (tau * 3 * i) / 179
      const x = (R - r) * cos(t) + d * cos(((R - r) / r) * t)
      const y = (R - r) * sin(t) - d * sin(((R - r) / r) * t)
      return clampPoint([cx + x * 0.92, cy + y * 0.92])
    })
    marks.push(strokeLine(pts, l === 0 ? 'accent' : 'ink', { closed: true, stroke: l === 0 ? 'fine' : 'hairline' }))
  }
  return marks
}

// 25. Reuleaux Constant-Width Rotor inside Wankel Epitrochoid
function reuleauxWankel(phaseStep: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  // Epitrochoid housing chamber
  const housing = Array.from({ length: 96 }, (_, i): Point => {
    const t = (tau * i) / 96
    return clampPoint([cx + 76 * cos(t) + 14 * cos(3 * t), cy + 76 * sin(t) + 14 * sin(3 * t)])
  })
  marks.push(polyFill(housing, 'ink', 'mist'), strokeLine(housing, 'ink', { closed: true }))
  // Rotating curved Reuleaux triangular rotor
  const phi = phaseStep * 0.35
  const e = 12
  const rcx = cx + e * cos(3 * phi)
  const rcy = cy + e * sin(3 * phi)
  const rotorPts: Point[] = []
  for (let side = 0; side < 3; side++) {
    const a0 = phi + (tau * side) / 3
    const a1 = phi + (tau * (side + 1)) / 3
    const v0: Point = [rcx + 68 * cos(a0), rcy + 68 * sin(a0)]
    const v1: Point = [rcx + 68 * cos(a1), rcy + 68 * sin(a1)]
    const mid: Point = [rcx + 42 * cos((a0 + a1) / 2), rcy + 42 * sin((a0 + a1) / 2)]
    for (let j = 0; j < 12; j++) {
      const t = j / 12
      const x = (1 - t) * (1 - t) * v0[0] + 2 * (1 - t) * t * mid[0] + t * t * v1[0]
      const y = (1 - t) * (1 - t) * v0[1] + 2 * (1 - t) * t * mid[1] + t * t * v1[1]
      rotorPts.push(clampPoint([x, y]))
    }
  }
  marks.push(polyFill(rotorPts, 'accent', 'wash'), strokeLine(rotorPts, 'accent', { closed: true }))
  marks.push({ kind: 'circle', center: [rcx, rcy], radius: 18, role: 'ink', stroke: 'fine' }, dotMark([cx, cy], 3.5, 'ink', 'deep'))
  return marks
}

export const SCIFI_MATH_STUDIES: readonly Study[] = [
  mathStudy('cell-24-polytope', '24-cell 4D polychoron', ['four-dimensional', 'polyhedra'], ['icositetrachoron', 'self-dual 4D', '24-cell'], 'The uniquely four-dimensional self-dual 24-cell rotated in XW and stereographically projected into 2D.', '24 vertices at permutations of (±1, ±1, 0, 0) joined across all 96 √2 edges.', ['4D rotation', 1, 3, 7], cell24Polytope),
  mathStudy('cell-600-petrie', '600-cell Coxeter Petrie ring', ['four-dimensional', 'polyhedra'], ['hexacosichoron', 'H4 symmetry', '600-cell projection'], 'Concentric 30-fold Coxeter Petrie polygon projection of the 120-vertex four-dimensional 600-cell.', 'Concentric 30-gons linked by alternating Coxeter Petrie symmetry edges.', ['Concentric orbits', 2, 4, 4], cell600Petrie),
  mathStudy('e8-lie-group-petrie', 'E8 Lie group root projection', ['symmetry', 'polyhedra'], ['E8 Gosset polytope', '8D root system', '240 roots'], 'Concentric 30-fold Coxeter-plane projection of the 240 roots of the exceptional eight-dimensional Lie group E₈.', 'Eight concentric 30-vertex orbits joined by modular Coxeter symmetry strides.', ['Symmetry strides', 2, 4, 4], e8LieGroupPetrie),
  mathStudy('enneper-minimal-surface', 'Enneper minimal saddle', ['surfaces', 'differential-geometry'], ['Enneper surface', 'self-intersecting saddle', 'minimal wireframe'], 'A classical self-intersecting minimal surface of zero mean curvature traced by orthogonal curvature lines.', 'Parametric equations (u − u³/3 + uv², v − v³/3 + vu², u² − v²) projected from ℝ³.', ['Mesh lines', 6, 10, 14], enneperSurface),
  mathStudy('boy-surface-immersion', 'Boy’s RP² surface immersion', ['topology', 'surfaces'], ['real projective plane', 'Boy surface', 'threefold immersion'], 'Werner Boy’s three-fold symmetric immersion of the non-orientable real projective plane without pinch points.', 'Apéry parametric immersion of RP² traced across radial u-meridians.', ['Meridian slices', 12, 20, 30], boySurface),
  mathStudy('dini-pseudosphere-twist', 'Dini twisted pseudosphere', ['surfaces', 'differential-geometry'], ['constant negative curvature', 'Dini surface', 'hyperbolic helicoid'], 'A helicoidally twisted surface of constant negative Gaussian curvature extending from a cuspidal tractrix rim.', 'Parametric Dini equations (cos u sin v, sin u sin v, cos v + ln tan(v/2) + bu).', ['Helical turns', 2, 3, 5], diniPseudosphere),
  mathStudy('costa-minimal-surface', 'Costa minimal contour slices', ['surfaces', 'topology'], ['genus-1 minimal surface', 'Costa saddle', 'minimal contours'], 'Stacked horizontal contour sections transitioning across the central saddle waist of a genus-1 minimal surface.', 'Height-parameterized harmonic saddle contours projected obliquely.', ['Elevation slices', 7, 11, 15], costaMinimalSurface),
  mathStudy('seifert-trefoil-surface', 'Seifert trefoil ribbon', ['topology', 'knots'], ['Seifert surface', 'trefoil boundary', 'orientable ribbon'], 'Parallel rulings sweeping across an orientable twisted Seifert surface bounded by a trefoil knot.', 'Ruled ribbon curves spanning a (2,3) trefoil boundary in ℝ³.', ['Surface rulings', 4, 7, 11], seifertTrefoil),
  mathStudy('borromean-rings-link', 'Borromean Brunnian link', ['topology', 'knots'], ['Borromean rings', 'Brunnian link', 'inseparable trio'], 'Three mutually pairwise-unlinked elliptical rings that remain topologically inseparable as a trio.', 'Three 120°-rotated concentric elliptical ribbon loops.', ['Ribbon bands', 1, 3, 5], borromeanRings),
  mathStudy('rossler-spiral-attractor', 'Rössler spiral attractor', ['chaos', 'dynamical-systems'], ['Rossler chaos', 'folded band attractor', 'nonlinear oscillator'], 'A continuous chaotic flow spiraling outward in the xy-plane before folding dramatically upward and back.', 'Euler integration of dx=−y−z, dy=x+ay, dz=b+z(x−c) at a=b=0.2, c=5.7.', ['Orbit length', 4, 7, 10], rosslerAttractor),
  mathStudy('thomas-cyclically-symmetric', 'Thomas 3D cyclic chaos', ['chaos', 'dynamical-systems'], ['Thomas attractor', 'sinusoidal chaos', 'cyclic symmetry'], 'A cyclically symmetric three-dimensional strange attractor driven by coupled sinusoidal feedback.', 'Integration of dx=sin y − bx, dy=sin z − by, dz=sin x − bz at b=0.19.', ['Orbit length', 4, 7, 10], thomasAttractor),
  mathStudy('halvorsen-threefold-chaos', 'Halvorsen 3-fold attractor', ['chaos', 'dynamical-systems'], ['Halvorsen chaos', 'threefold strange attractor', 'quadratic flow'], 'A three-fold rotationally symmetric chaotic flow looping gracefully through three quadratic lobes.', 'Integration of the Halvorsen system at a=1.4 projected along its cyclic diagonal.', ['Orbit length', 4, 7, 10], halvorsenAttractor),
  mathStudy('dadras-multi-scroll', 'Multi-scroll chaotic portrait', ['chaos', 'dynamical-systems'], ['multi-scroll attractor', 'Chua double scroll', 'chaotic spirals'], 'Coupled chaotic spiral scrolls linked by homoclinic saddle-focus transfer bridges.', 'Spiral phase portraits bridged across alternating scroll equilibria.', ['Scroll basins', 2, 3, 4], multiScrollChaos),
  mathStudy('julia-set-boundary', 'Douady rabbit Julia set', ['fractals', 'complex-analysis'], ['Julia fractal', 'Douady rabbit', 'complex dynamics'], 'Thresholded escape-time orbits revealing the three-lobed Douady rabbit Julia set at c = −0.123 + 0.745i.', 'Complex quadratic iteration z → z² + c sampled on a regular grid.', ['Grid density', 2, 4, 6], juliaSetBoundary),
  mathStudy('dragon-heighway-curve', 'Heighway dragon fractal', ['fractals', 'curves'], ['paperfolding fractal', 'dragon curve', 'Heighway dragon'], 'A self-similar space-filling curve constructed by recursively folding a strip of paper ninety degrees.', 'Iterative right-angle midpoint folding up to recursion order k.', ['Fold order', 5, 8, 10], dragonHeighway),
  mathStudy('gosper-flowsnake-curve', 'Peano–Gosper flowsnake', ['fractals', 'curves'], ['Gosper island', 'hexagonal space-filling', 'L-system fractal'], 'A hexagonal L-system space-filling curve whose boundary forms the fractal Gosper island.', 'L-system rewrite rules A → A-B--B+A++AA+B- drawn at 60° turns.', ['L-system order', 2, 3, 3], gosperFlowsnake),
  mathStudy('hilbert-space-filling', 'Hilbert space-filling curve', ['fractals', 'curves'], ['Hilbert Peano curve', 'locality preserving index', 'space-filling curve'], 'A continuous bijection mapping 1D intervals into 2D grids while preserving spatial neighborhood locality.', 'Exact bitwise Hilbert index-to-coordinate decoding across 4ⁿ vertices.', ['Curve order', 2, 4, 5], hilbertCurve),
  mathStudy('koch-anti-snowflake', 'Koch anti-snowflake cavity', ['fractals', 'geometry'], ['inward Koch star', 'anti-snowflake fractal', 'fractal boundary'], 'An inward-carved Koch fractal star enclosing a finite area within an infinitely long perimeter.', 'Iterative inward equilateral-triangle midpoint indentation across triangle edges.', ['Subdivisions', 1, 3, 4], kochAntiSnowflake),
  mathStudy('barnsley-affine-fern', 'Barnsley IFS fractal fern', ['fractals', 'botanical'], ['iterated function system', 'Barnsley fern', 'affine fractal'], 'A self-similar botanical fern emerging purely from four contractive affine matrix transformations.', 'Deterministic PRNG-driven four-map iterated function system.', ['Point density', 6, 10, 14], barnsleyFern),
  mathStudy('hyperbolic-tiling-73', 'Heptagonal {7,3} hyperbolic web', ['hyperbolic', 'tiling'], ['Poincare disk tiling', 'heptagonal tessellation', 'non-Euclidean'], 'A non-Euclidean heptagonal lattice compressed inside the Poincaré disk boundary.', 'Concentric hyperbolic rings scaled by tanh radial geodesics.', ['Hyperbolic rings', 2, 4, 5], hyperbolicTiling73),
  mathStudy('schottky-limit-circles', 'Schottky Möbius circle chain', ['fractals', 'circle-packing'], ['Schottky group', 'Mobius inversion', 'Kleinian limit set'], 'Recursively nested tangent circles generated by reflections in four orthogonal Möbius inversion circles.', 'Four-way recursive tangent circle subdivision scaled by √2 − 1.', ['Inversion depth', 2, 3, 4], schottkyCircles),
  mathStudy('cardioid-nephroid-envelope', 'Modular times-table envelope', ['geometry', 'curves'], ['modulo multiplication', 'cardioid chord envelope', 'times table circle'], 'Straight chords linking k to (m·k) mod N on a circle whose envelope sweeps luminous caustic cusps.', '72 evenly spaced circle chords connecting k → (m·k) mod 72.', ['Multiplier m', 2, 3, 7], modularTimesTable),
  mathStudy('maurer-rose-chords', 'Maurer polygonal rose web', ['polar-curves', 'geometry'], ['Maurer rose', 'rhodonea chords', 'angular stride rose'], 'A crystalline polygonal web connecting stride-separated points along a polar sine rose.', '120 chords connecting θ = k·29° on r = sin(nθ) overlaid with the smooth rose.', ['Rose petals n', 3, 6, 9], maurerRose),
  mathStudy('spirograph-hypotrochoid-web', 'Nested spirograph rosette', ['parametric-curves', 'geometry'], ['hypotrochoid gear', 'spirograph interference', 'epicycle rosette'], 'Overlapping multi-gear hypotrochoid paths weaving a precision optical guilloché rosette.', 'Parametric rolling-circle hypotrochoids stepped across inner gear radii.', ['Gear layers', 2, 3, 5], spirographWeb),
  mathStudy('reuleaux-rotor-wankel', 'Reuleaux Wankel epitrochoid', ['mechanics', 'geometry'], ['constant width rotor', 'Wankel rotary', 'epitrochoid chamber'], 'A curved constant-width Reuleaux triangular rotor orbiting eccentrically inside a two-lobe epitrochoid chamber.', 'Epitrochoid boundary enclosing a phase-rotated quadratic-arc Reuleaux rotor.', ['Rotor phase', 0, 2, 7], reuleauxWankel),
]
