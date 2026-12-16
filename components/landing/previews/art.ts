import { makeNoise2D } from '@/lib/lab/noise'
import type { Preview } from './frame'

const tau = 2 * Math.PI
const { sin, cos } = Math
const noise = makeNoise2D(1337)
const fraction = (x: number) => x - Math.floor(x)
type Point = [number, number]

// Advect a fresh cohort of particles through the field. Reconstruct the tail
// from the same seed each frame so a paused preview already has full trails.
const flowField: Preview = ({ ctx, t, w, h, tiny, teal, blue, ink, dot }) => {
  for (let i = 0; i < (tiny ? 64 : 150); i++) {
    const age = fraction(t * .36 + i * .618)
    let x = (noise(i, 1) + 1) * (w + 20) / 2 - 10
    let y = (noise(i, 2) + 1) * (h + 20) / 2 - 10
    ctx.beginPath()
    for (let step = 0; step <= 12; step++) {
      if (step === 3) ctx.moveTo(x, y)
      if (step > 3) ctx.lineTo(x, y)
      if (step === 12) break
      const a = noise(x * .014, y * .014 + t * .15) * 4 + t * .27
      x += cos(a) * age * 3
      y += sin(a) * age * 3
    }
    const color = i % 4 === 0 ? ink : i % 3 === 0 ? blue : teal
    ctx.globalAlpha = sin(age * Math.PI)
    ctx.strokeStyle = color
    ctx.lineWidth = tiny ? 2 : 1.2
    ctx.stroke()
    dot(x, y, tiny ? 2.6 : 1.5, color)
  }
}

// Clip the stage against each perpendicular bisector to obtain a seed's cell.
const voronoi: Preview = ({ ctx, w, h, tiny, t, bg, violet, teal, blue, orange, red, dot }) => {
  const cols = tiny ? 3 : 4
  const seeds = Array.from({ length: cols * 3 }, (_, i) => ({
    x: (i % cols + .5 + .36 * sin(.69 * t + i * 2.7)) * w / cols,
    y: (Math.floor(i / cols) + .5 + .35 * cos(.83 * t + i * 1.3)) * h / 3,
  }))
  const colors = [blue, teal, orange, violet, red]
  seeds.forEach((seed, i) => {
    const { x, y } = seed
    let polygon: Point[] = [[0, 0], [w, 0], [w, h], [0, h]]
    for (const other of seeds) {
      if (other === seed) continue
      const dx = other.x - x, dy = other.y - y
      const distance = ([u, v]: Point) => (u - x - dx / 2) * dx + (v - y - dy / 2) * dy
      const cut: Point[] = []
      let a = polygon[polygon.length - 1], da = distance(a)
      for (const b of polygon) {
        const db = distance(b)
        if ((da < 0) !== (db < 0)) {
          const ratio = da / (da - db)
          cut.push([a[0] + (b[0] - a[0]) * ratio, a[1] + (b[1] - a[1]) * ratio])
        }
        if (db <= 0) cut.push(b)
        a = b
        da = db
      }
      polygon = cut
    }
    const wash = ctx.createRadialGradient(x, y, 0, x, y, 55)
    wash.addColorStop(0, colors[i % colors.length])
    wash.addColorStop(1, bg)
    ctx.beginPath()
    for (const p of polygon) ctx.lineTo(...p)
    ctx.closePath()
    ctx.fillStyle = wash
    ctx.fill()
    ctx.strokeStyle = bg
    ctx.lineWidth = tiny ? 2.5 : 1.5
    ctx.stroke()
    dot(x, y, tiny ? 2.5 : 1.8, bg)
  })
}

// Draw the inverse-square isosurface in horizontal spans. Blobs can join,
// form holes and separate without a pixel buffer or an offscreen canvas.
const metaballs: Preview = ({ ctx, cx, cy, w, h, t, tiny, orange, red, violet }) => {
  const blobs = Array.from({ length: 5 }, (_, i) => ({
    x: cx + cx * .58 * sin(t * (.61 + i * .09) + 2.4 * i),
    y: cy + 36 * cos(t * .91 + 3.7 * i),
    r2: (15 + 4 * cos(1.3 * t + i)) ** 2,
  }))
  const gradient = ctx.createLinearGradient(0, 0, w, h)
  gradient.addColorStop(.12, orange)
  gradient.addColorStop(.5, red)
  gradient.addColorStop(.88, violet)
  ctx.fillStyle = gradient
  const step = tiny ? 2 : 1
  ctx.beginPath()
  for (let y = 0; y < h; y += step) {
    let start = -1
    for (let x = 0; x <= w; x += step) {
      let density = 0
      for (const b of blobs) density += b.r2 / (1 + (x - b.x) ** 2 + (y - b.y) ** 2)
      if (x < w && density >= 1) {
        if (start < 0) start = x
      } else if (start >= 0) {
        ctx.rect(start, y, x - start, step)
        start = -1
      }
    }
  }
  ctx.fill()
  ctx.clip()
  ctx.globalAlpha = .52
  for (const b of blobs) {
    const r = Math.sqrt(b.r2) * 1.5
    const glow = ctx.createRadialGradient(b.x - 4, b.y - 4, 0, b.x, b.y, r)
    glow.addColorStop(0, '#fff3be')
    glow.addColorStop(1, 'transparent')
    ctx.fillStyle = glow
    ctx.fillRect(b.x - r, b.y - r, 2 * r, 2 * r)
  }
}

export const previews: Record<string, Preview> = {
  orbits({ ctx, cx, cy, t, tiny, ring, dot, grid, teal, blue, orange, ink }) {
    const n = tiny ? 5 : 7
    ring(cx, cy, 44, grid)
    dot(cx, cy, 5, orange)
    ring(cx, cy, 10, grid)
    for (let i = 0; i < n; i++) {
      for (let j = 0; j <= 12; j++) {
        const a = t * 1.22 + tau * (i + j / 16) / n
        ctx.globalAlpha = .08 + .92 * (j / 12) ** 2
        dot(cx + 44 * cos(a), cy + 44 * sin(a), j === 12 ? 5 : 1 + j * .19, i % 3 ? teal : i ? blue : ink)
      }
    }
  },
  'flow-field': flowField,
  starfield({ ctx, cx, cy, t, tiny, line, ink, blue, orange }) {
    for (let i = 0; i < (tiny ? 60 : 140); i++) {
      const angle = i * 2.39996
      const depth = fraction(t * .35 + noise(i, 4))
      const r = 5 + 120 * depth ** 3
      const tail = r * (1 - depth * .32)
      const x = cos(angle), y = sin(angle)
      ctx.globalAlpha = Math.min(1, depth * 2)
      line(cx + tail * x, cy + tail * y, cx + r * x, cy + r * y,
        i % 6 === 0 ? orange : i % 3 === 0 ? blue : ink, .55 + depth ** 2 * 2.3)
    }
  },
  'cyclic-automaton'({ ctx, w, h, tiny, t, blue, teal, grid, ink }) {
    // Four central neighbours chase one another. Each other cell follows
    // its inward neighbour one tick later, measured in Manhattan distance.
    const step = tiny ? 10 : 8
    const colors = [ink, blue, teal, grid]
    const phase = t * 1.25
    for (let y = 0; y < h; y += step) for (let x = 0; x < w; x += step) {
      const u = x / step % 12 - 5.5, v = y / step % 12 - 5.5
      const quadrant = v < 0 ? (u < 0 ? 0 : 1) : (u < 0 ? 3 : 2)
      const state = 12 + quadrant - Math.abs(u) - Math.abs(v) + Math.floor(phase)
      ctx.globalAlpha = 1
      ctx.fillStyle = colors[state % 4]
      ctx.fillRect(x, y, step, step)
      ctx.globalAlpha = fraction(phase) ** 2
      ctx.fillStyle = colors[(state + 1) % 4]
      ctx.fillRect(x, y, step, step)
    }
  },
  'ripple-grid'({ ctx, w, h, cx, cy, t, tiny, dot, teal, blue }) {
    const step = tiny ? 10 : 8
    const offset = cx * (.42 + .1 * sin(t * .7))
    for (let y = step / 2; y < h; y += step) for (let x = step / 2; x < w; x += step) {
      const a = Math.hypot(x - cx - offset, y - cy + 12)
      const b = Math.hypot(x - cx + offset, y - cy - 12)
      const wave = .5 + .25 * (sin(a * .15 - t * 3) + sin(b * .15 - t * 3))
      ctx.globalAlpha = .35 + wave * .65
      dot(x, y, .85 + step * .38 * wave, a < b ? blue : teal)
    }
  },
  'mesh-wave'({ cx, cy, t, tiny, curve, blue, teal }) {
    const n = tiny ? 8 : 15
    function project(x: number, y: number): Point {
      const z = 12 * sin(7 * x + 3 * y - t * 2) + 7 * cos(8 * y + t * 1.5)
      return [cx + (x - y) * (cx - 6), cy + 35 * (x + y - 1) - z]
    }
    for (let i = 0; i <= n; i++) {
      curve(n, u => project(u, i / n), teal, 1.2)
      curve(n, u => project(i / n, u), blue, 1.2)
    }
  },
  'voronoi-bloom': voronoi,
  'flow-streams'({ ctx, w, h, t, tiny, curve, ink, teal, orange }) {
    const n = tiny ? 13 : 24
    for (let i = -3; i < n + 4; i++) {
      const v = i / n
      const color = i % 7 === 0 ? orange : i % 3 ? ink : teal
      const path = (u: number): Point => [
        u * w + 20 * cos(6 * v + 5 * u + t),
        v * h + 25 * sin(6 * u - 1.6 * v - t) + 15 * noise(u * 3 + t * .3, v),
      ]
      ctx.globalAlpha = .38
      curve(40, u => path(1.4 * u - .2), color, 1.3)
      ctx.globalAlpha = 1
      curve(14, u => path(fraction(t * .23 + i * .377) * 1.6 + u * .3 - .45), color, 2.4)
    }
  },
  'metaball-bloom': metaballs,
  'spirograph-rose'({ cx, cy, t, tiny, curve, dot, violet, red, orange }) {
    for (let i = 0; i < (tiny ? 2 : 3); i++) {
      const d = 20 - 3 * i + 2 * sin(t + i)
      const color = [violet, red, orange][i]
      const path = (u: number): Point => {
        const a = tau * u * 2, b = tau * u * 5 + .8 * t + .4 * i
        return [cx + 32 * cos(a) + d * cos(b), cy + 32 * sin(a) - d * sin(b)]
      }
      curve(160, path, color, 1.8)
      dot(...path(t * .12 + i / 3), 3, color)
    }
  },
  'dot-lattice'({ ctx, w, h, t, tiny, dot, violet, blue }) {
    const step = tiny ? 15 : 10
    for (let y = step / 2; y < h; y += step) for (let x = step / 2; x < w; x += step) {
      const a = x * .037 + t * .56, b = y * .026 + t * .24
      const swell = .5 + .5 * noise(a, b)
      const dx = step * .24 * noise(a + 13, b), dy = step * .24 * noise(a, b + 11)
      ctx.globalAlpha = .58 + swell * .42
      dot(x + dx, y + dy, step * (.09 + .36 * swell), swell > .55 ? violet : blue)
    }
  },
  'boids-flocking'({ ctx, w, cy, tiny, t, ink, blue, teal }) {
    const n = tiny ? 16 : 34
    for (let i = 0; i < n; i++) {
      const u = fraction(i / n + t * .16)
      const x = u * (w + 24) - 12
      const a = u * 6 + t * .72 + .3 * noise(i, 1)
      const y = cy + 21 * cos(a) + 24 * noise(i, 3)
      const heading = -.85 * sin(a)
      const size = (tiny ? 6 : 4.4) + noise(i, 2)
      const dx = size * cos(heading), dy = size * sin(heading)
      ctx.fillStyle = i % 4 === 0 ? ink : dy > 0 ? blue : teal
      ctx.beginPath()
      ctx.moveTo(x + dx, y + dy)
      ctx.lineTo(x - dx - .67 * dy, y - dy + .67 * dx)
      ctx.lineTo(x - .42 * dx, y - .42 * dy)
      ctx.lineTo(x - dx + .67 * dy, y - dy - .67 * dx)
      ctx.closePath()
      ctx.fill()
    }
  },
  'truchet-tiles'({ ctx, w, h, t, tiny, teal, ink, violet }) {
    const size = tiny ? 24 : 20
    const r = size / 2
    for (let y = 0; y < h; y += size) for (let x = 0; x < w; x += size) {
      const phase = t * .56 + (x + y) / size * .14
      const flip = noise(x + Math.floor(phase), y) > 0
      ctx.beginPath()
      ctx.arc(flip ? x + size : x, y, r, flip ? tau / 4 : 0, flip ? tau / 2 : tau / 4)
      ctx.moveTo(flip ? x : x + r, flip ? y + r : y + size)
      ctx.arc(flip ? x : x + size, y + size, r, flip ? tau * .75 : tau / 2, flip ? tau : tau * .75)
      ctx.lineWidth = size * .23
      ctx.strokeStyle = noise(x, y + 4) > .5 ? violet : ink
      ctx.stroke()
      ctx.globalAlpha = Math.max(0, 1 - fraction(phase) * 2.6)
      ctx.strokeStyle = teal
      ctx.stroke()
      ctx.globalAlpha = 1
    }
  },
}
