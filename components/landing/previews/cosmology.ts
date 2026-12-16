import type { Preview, PreviewFrame } from './frame'

const { sin, cos, sqrt, exp, PI } = Math
const tau = 2 * PI
const night = '#071225'
const gold = '#ffb45a'
const ice = '#85e6ff'
const white = '#fff8df'

// Fixed sites keep the stars stationary across frames and reduced-motion renders.
const stars = Array.from({ length: 72 }, (_, i) => [
  (i * .618034) % 1, (i * i * .414214 + .13) % 1, .45 + (i % 5) * .16,
])

function sky({ ctx, w, h, tiny, dot }: PreviewFrame) {
  ctx.fillStyle = night
  ctx.fillRect(0, 0, w, h)
  for (let i = 0; i < (tiny ? 36 : stars.length); i++) {
    const [x, y, r] = stars[i]
    dot(w * x, h * y, r, i % 4 ? '#7794bb88' : '#c9e5ff')
  }
}

function glow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, color)
  g.addColorStop(1, color + '00')
  ctx.fillStyle = g
  ctx.fillRect(x - r, y - r, r * 2, r * 2)
}

function sun(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  glow(ctx, x, y, r * 1.38, '#ff8532')
  const g = ctx.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, '#fffadb')
  g.addColorStop(.75, '#ffce68')
  g.addColorStop(1, '#f07731')
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.arc(x, y, r, 0, tau)
  ctx.fill()
}

// Project the radials and parallels of Flamm's paraboloid onto a tilted plane.
const curvature: Preview = ({ cx, t, tiny, curve, dot, ctx, blue, teal, ink, grid }) => {
  const rim = cx - 8
  const project = (r: number, a: number): [number, number] =>
    [cx + cos(a) * r, 92 - 55 * sqrt((r - 9) / (rim - 9)) + r * .36 * sin(a)]
  for (let i = 0; i < 16; i++) {
    curve(22, u => project(9 + (rim - 9) * u * u, i * tau / 16), i % 2 ? grid : teal, 1)
  }
  for (let i = 0; i <= 7; i++) {
    curve(52, u => project(9 + (rim - 9) * (i / 7) ** 2, u * tau), blue, 1.2)
  }
  sun(ctx, cx, 85, 10)
  const orbit = (u: number) => project(rim * .65, t * 1.8 + u)
  curve(18, u => orbit(u * 1.3 - 1.3), ink, 2.4)
  dot(...orbit(0), tiny ? 4.5 : 3.8, ink)
}

const blackHole: Preview = f => {
  sky(f)
  const { cx, cy, t, ring, dot, curve, ctx } = f
  const rs = 16
  glow(ctx, cx, cy, 37, '#ea5325')
  dot(cx, cy, rs, '#01030a')
  ring(cx, cy, rs, '#ff7749', 2)
  // Photon sphere and innermost stable circular orbit in Schwarzschild radii.
  for (const [r, color] of [[1.5 * rs, gold], [3 * rs, ice]] as const) {
    ring(cx, cy, r, color + '77', 1.4)
    const phase = t * 1.55 * (48 / r) ** 1.5
    const pos = (a: number): [number, number] => [cx + r * cos(a), cy + r * sin(a)]
    curve(22, u => pos(phase - 1.6 * (1 - u)), color, 3.5)
    dot(...pos(phase), 3.6, white)
  }
  const fall = (t * .31 + .1) % 1
  const r = rs + 35 * exp(-4 * fall)
  ctx.globalAlpha = Math.min(1, 6 * fall, 1.65 * (1 - fall))
  dot(cx - r * .8, cy - r * .6, 3, fall > .32 ? '#ff613a' : white)
}

// Edge-on disk. The far side is visible above and below the central shadow.
const rayTracer: Preview = f => {
  sky(f)
  const { ctx, cx, cy, t, curve, dot, ring } = f
  ctx.translate(cx, cy)
  ctx.rotate(-.22)
  const half = cx - 7
  glow(ctx, 0, 0, 51, '#f56524')
  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const r = 23 + i * (side < 0 ? 2.5 : .95)
      curve(56, u => {
        const x = (u * 2 - 1) * half
        return [x, side * r * exp(-1.6 * (x / r) ** 2)]
      }, side > 0 || i > 2 ? '#e26229a0' : gold, 2.5)
    }
  }
  dot(0, 0, 21.5, '#02050c')
  ring(0, 0, 22, white, 1.6)
  for (let j = 0; j < 7; j++) {
    const r = half * (.5 + .08 * j)
    const pos = (a: number): [number, number] => [r * cos(a), (5 + j * 1.6) * sin(a)]
    curve(38, u => pos(PI * u), j < 2 ? white : '#ff7d38', 2.5)
    const phase = (t * 2.6 * (half / r) ** 1.5 + j) % PI
    curve(14, u => pos(Math.max(0, phase - .8 * u)), phase > PI / 2 ? white : gold, 1.8)
  }
  glow(ctx, -half * .59, 5, 13, '#ffefc3')
}

const hologram: Preview = ({ ctx, cx, cy, t, dot, ring, blue, teal, dark, tiny }) => {
  const r = 46
  dot(cx, cy, r, dark ? '#0b2947' : '#e4f0fc')
  ctx.translate(cx, cy)
  ctx.rotate(-.28)
  // Equal increments in sin(latitude) give the surface patches equal areas.
  const rows = tiny ? 8 : 12
  const step = PI / rows
  for (let j = 0; j < rows; j++) {
    const y = (2 * j / rows - 1) * r + .85
    const bottom = y + 2 * r / rows - 1.7
    for (let i = 0; i < 2 * rows; i++) {
      const a = (i * step + t * .89) % tau
      if (a > PI + step) continue
      const left = cos(Math.min(PI, a))
      const right = cos(Math.max(0, a - step))
      const topWidth = sqrt(r * r - y * y)
      const baseWidth = sqrt(r * r - bottom * bottom)
      if ((right - left) * topWidth < 2) continue
      ctx.beginPath()
      ctx.moveTo(left * topWidth + .7, y)
      ctx.lineTo(right * topWidth - .7, y)
      ctx.lineTo(right * baseWidth - .7, bottom)
      ctx.lineTo(left * baseWidth + .7, bottom)
      ctx.fillStyle = (i * 7 + j * j + j * i) % 5 < 2 ? teal : blue
      ctx.fill()
    }
  }
  ring(0, 0, r, blue, 1.5)
}

const expansion: Preview = f => {
  sky(f)
  const { cx, cy, t, ctx, dot, line } = f
  // The same scale factor multiplies every comoving distance.
  for (let k = 0; k < 4; k++) {
    const r = 8 * 2 ** (k + (t * .44) % 1)
    if (r > 58) break
    ctx.globalAlpha = Math.min(1, (r - 8) / 6, (58 - r) / 9)
    const color = r > 35 ? '#fa765a' : r > 20 ? gold : ice
    for (let j = 0; j < 9; j++) {
      const a = j * tau / 9 + .22
      const x = r * cos(a) * (cx - 5) / 56
      const y = r * sin(a)
      line(cx + x * .72, cy + y * .72, cx + x, cy + y, color + '85', 1.7)
      dot(cx + x, cy + y, 2.6, color)
    }
  }
  ctx.globalAlpha = 1
  glow(ctx, cx, cy, 10, '#ffca66')
  dot(cx, cy, 3.2, white)
}

// An illustrative, fixed temperature field. Pan in longitude, keeping the
// underlying sky intact. The lower trace shows the first acoustic peaks.
const thermal = ['#113b80', '#2375bb', '#74c4da', '#ffe6a1', '#f9ab51', '#e15336', '#911343']
const field = Array.from({ length: 22 }, (_, j) => Array.from({ length: 64 }, (_, i) => {
  const a = i * tau / 64
  const temp = sin(9 * a + j) + cos(15 * a - j * 2) + sin(3 * a + j * .47) + cos(23 * a + j * 3.4)
  return thermal[Math.max(0, Math.min(6, Math.round(3 + temp * 1.15)))]
}))

const cmb: Preview = ({ ctx, w, cx, t, blue, ink, curve, dot, tiny }) => {
  const rx = cx - 7
  const ry = rx / 2
  ctx.save()
  ctx.beginPath()
  ctx.ellipse(cx, 43, rx, ry, 0, 0, tau)
  ctx.clip()
  const rows = tiny ? 14 : field.length
  const cols = tiny ? 32 : 64
  const shift = t * 4 % 64
  for (let j = 0; j < rows; j++) {
    const dy = 2 * ry / rows
    const row = field[j]
    // Span the wider edge of each strip. Clip only its two outer cells.
    const y = (Math.abs(2 * j + 1 - rows) - 1) / rows
    const dx = 2 * rx * sqrt(1 - y * y) / cols
    for (let i = -cols / 2; i <= cols / 2; i++) {
      ctx.fillStyle = row[(64 + i + Math.floor(shift)) % 64]
      ctx.fillRect(cx + (i - shift % 1) * dx, 43 - ry + j * dy, dx + .6, dy + .6)
    }
  }
  ctx.restore()
  const peak = (x: number) => exp(-x * x)
  const power = (u: number): [number, number] => [
    9 + u * (w - 18), 108 - 22 * peak((u - .17) * 12) - 13 * peak((u - .43) * 14)
      - 11 * peak((u - .65) * 15) - 6 * peak((u - .88) * 16),
  ]
  curve(68, power, blue, 2.6)
  dot(...power((t * .21) % 1), 3.3, ink)
}

const rotation: Preview = ({ cx, t, w, blue, orange, ink, grid, dot, line, curve }) => {
  // Exponential disc plus a pseudo-isothermal halo, in disc scale lengths.
  function speed(r: number, halo: boolean) {
    if (!r) return 0
    const disc = (1 - (1 + r) * exp(-r)) / r
    return sqrt(disc + (halo ? .23 * (1 - Math.atan(r / 2) / (r / 2)) : 0))
  }
  for (let j = 1; j <= 4; j++) {
    const r = j * 12
    const pos = (a: number): [number, number] => [cx + r * cos(a), 34 + r * .5 * sin(a)]
    curve(48, u => pos(tau * u), grid, 1.4)
    const a = t * 6 * speed(j * 3, true) / j + j * .68
    for (let i = 0; i < 5; i++) dot(...pos(a + i * tau / 5), i ? 1.8 : 3, i ? blue : ink)
  }
  dot(cx, 34, 5, orange)
  line(9, 108, w - 9, 108, grid)
  for (const halo of [false, true]) {
    curve(72, u => [9 + (w - 18) * u, 108 - 64 * speed(u * 12, halo)], halo ? blue : orange, 2.7)
  }
}

const hrDiagram: Preview = ({ w, t, ctx, dot, ring, line, curve, grid, ink, blue, orange, red, teal }) => {
  const x = (u: number) => 17 + u * (w - 31)
  line(10, 10, 10, 108, grid)
  line(10, 108, w - 7, 108, grid)
  for (const [u, v, radius] of stars) {
    const color = u < .27 ? blue : u < .52 ? teal : u < .76 ? orange : red
    dot(x(u), 17 + 79 * u + 15 * (v - .5), 2.3 * radius, color)
    if (u < .29) dot(x(u + .02), 74 + 15 * v + 31 * u, 1.5 * radius, blue)
    if (u > .74) dot(x(u), 17 + 23 * v, 3.1 * radius, u > .9 ? red : orange)
  }
  // The star cools and brightens on its way from the main sequence to a red giant.
  const track = (u: number): [number, number] => [x(.48 + .4 * u), 55 - 34 * u ** 2.7]
  curve(26, track, ink, 1.8)
  const u = (t * .22 + .12) % 1
  const r = 3.1 + u * 3.6
  glow(ctx, ...track(u), r * 2.2, '#ff9461')
  dot(...track(u), r, u > .65 ? red : orange)
  ring(...track(u), r + 2, ink, 1.5)
}

const chirp: Preview = ({ cx, w, t, curve, dot, ring, line, ink, teal, blue, grid, orange }) => {
  const p = (t * .23 + .14) % 1
  const phase = (u: number) => u < .75
    ? 35 * (.035 ** .625 - (.785 - u) ** .625)
    : (u - .75) * 77
  const wave = (u: number): [number, number] => {
    const amp = u < .75 ? (.035 / (.785 - u)) ** .25 : exp(-14 * (u - .75))
    return [8 + u * (w - 16), 83 - 25 * amp * cos(phase(u))]
  }
  const sep = 19 * Math.max(0, 1 - p / .75) ** .25
  for (let i = 0; i < 3; i++) ring(cx, 31, 7 + (i * 7 + t * 15) % 21, grid, 1.5)
  for (const sign of [-1, 1]) {
    dot(cx + sign * sep * cos(phase(p) / 2), 31 + sign * sep * sin(phase(p) / 2),
      sep ? 6 : 8, sign < 0 ? blue : ink)
  }
  line(8, 83, w - 8, 83, grid)
  curve(134, wave, teal, 2.5)
  curve(84, u => wave(u * p), blue, 2.6)
  dot(...wave(p), 3.8, orange)
}

const tuning: Preview = ({ cx, t, line, dot, curve, ink, grid, red, teal }) => {
  for (let i = 0; i < 4; i++) {
    const x = cx + (i % 2 ? 1 : -1) * cx * .46
    const y = i < 2 ? 35 : 88
    const tolerance = [.6, .4, .24, .31][i]
    const pos = (a: number, r: number): [number, number] => [x + r * sin(a), y - r * cos(a)]
    curve(40, u => pos((u - .5) * 4.8, 21), grid, 5)
    curve(20, u => pos((2 * u - 1) * tolerance, 21), teal, 5)
    for (let j = -3; j <= 3; j++) line(...pos(j * .72, 14), ...pos(j * .72, 16), ink, 1.3)
    const angle = sin(1.63 * t + i * 1.24) * (1.16 + .87 * sin(.82 * t))
    const needle = i === 3 ? Math.round(angle) : angle
    const color = Math.abs(needle) <= tolerance ? teal : red
    line(x, y, ...pos(needle, 19), ink, 2.7)
    dot(x, y, 4, color)
    line(x - 6, y + 15, x + 6, y + 15, color, 3.8)
  }
}

// Intersect a ray with a circular source, then invert β = θ − θE²/θ
// for both edges. A central crossing closes the two arcs into one ring.
const lensing: Preview = f => {
  sky(f)
  const { ctx, cx, cy, t, dot } = f
  ctx.translate(cx, cy)
  ctx.rotate(-.48)
  const offset = 16 * sin(t * 1.12 + .49)
  for (const size of [8, 5, 2]) {
    const limit = Math.asin(Math.min(1, size / Math.max(.01, Math.abs(offset))))
    for (const axis of [0, PI]) {
      ctx.beginPath()
      for (const side of [1, -1]) {
        for (let i = 0; i <= 48; i++) {
          const a = axis + side * limit * (i / 24 - 1)
          const beta = offset * cos(a) + side * sqrt(Math.max(0, size * size - (offset * sin(a)) ** 2))
          const r = .5 * (beta + sqrt(beta * beta + 4 * 34 ** 2))
          ctx.lineTo(r * cos(a), r * sin(a))
        }
      }
      ctx.fillStyle = size === 8 ? '#318af7' : size === 5 ? ice : white
      ctx.fill()
    }
  }
  glow(ctx, 0, 0, 21, '#f19957')
  dot(0, 0, 7, gold)
  dot(0, 0, 3, white)
}

// Integrate the blocked stellar intensity once along the transit chord.
const blocked = Array.from({ length: 121 }, (_, i) => {
  let sum = 0
  for (let j = 0; j < 64; j++) {
    const r = .2 * sqrt((j + .5) / 64)
    const x = (i / 60 - 1) * 1.75 + r * cos(j * 2.4)
    const y = -.2 + r * sin(j * 2.4)
    const mu2 = 1 - x * x - y * y
    if (mu2 > 0) sum += .4 + .6 * sqrt(mu2)
  }
  return sum / 64
})

const transit: Preview = f => {
  sky(f)
  const { ctx, cx, t, dot, curve, line } = f
  const x = (u: number) => cx + (u * 2 - 1) * 49
  const trace = (u: number): [number, number] => [x(u), 83 + 23 * blocked[Math.round(120 * u)]]
  const p = (t * .215 + .125) % 1
  sun(ctx, cx, 41, 28)
  dot(x(p), 35.4, 5.6, '#01030c')
  line(x(p), 46, x(p), trace(p)[1], '#fffbd589', 1.2)
  curve(120, trace, ice, 2.7)
  dot(...trace(p), 3.7, white)
}

const universe: Preview = f => {
  sky(f)
  const { cx, ctx, t, dot, ring, line } = f
  // Logarithmic zoom with crossfades between the planetary, stellar and galactic scales.
  const time = (t * .31 + .24) % 3
  const phase = time % 1
  for (let j = 0; j <= 1; j++) {
    const delta = phase - j
    if (Math.abs(delta) > .64) continue
    const r = 29 * 2 ** (-delta)
    ctx.save()
    ctx.translate(cx, 54)
    ctx.globalAlpha = Math.min(1, (.64 - Math.abs(delta)) / .28)
    const level = (Math.floor(time) + j) % 3
    if (level === 0) {
      dot(0, 0, r, '#146ac8')
      ring(0, 0, r, ice, 1.6)
      ctx.beginPath()
      ctx.arc(0, 0, r, 0, tau)
      ctx.clip()
      for (const [x, y, radius] of stars.slice(0, 24)) {
        const lon = x * tau + t * .65
        if (cos(lon) > 0) dot(r * sin(lon), r * (y * 2 - 1), radius * r * .41, '#75d4a2')
      }
      glow(ctx, -r * .46, -r * .6, r * .8, '#c1f6f9')
    } else if (level === 1) {
      sun(ctx, 0, 0, r)
      for (let i = 0; i < 21; i++) {
        const a = i * tau / 21 + .28 * t
        const length = r * (1.09 + .06 * sin(4 * t + i))
        line(r * cos(a), r * sin(a), length * cos(a), length * sin(a), gold, 2)
      }
    } else {
      ctx.rotate(-.41)
      for (let i = 0; i < 144; i++) {
        const a = i * PI + i / 35 + t * .44
        const d = r * i / 122
        dot(d * cos(a), .64 * d * sin(a) + 5 * sin(i * 13), 1 + i % 3 * .52, i % 4 ? ice : white)
      }
      glow(ctx, 0, 0, r * .58, '#ffd185')
      dot(0, 0, 3.3, white)
    }
    ctx.restore()
  }
  for (let i = -8; i <= 8; i++) {
    const x = cx + (i - phase * 4 + 2) * 5.5
    line(x, 106, x, i % 4 ? 109 : 113, i % 4 ? '#809cc7' : ice)
  }
  dot(cx, 101, 2.5, gold)
}

export const previews: Record<string, Preview> = {
  'spacetime-curvature': curvature,
  'black-hole': blackHole,
  'black-hole-sim': rayTracer,
  'holographic-bound': hologram,
  'cosmic-expansion': expansion,
  'cmb-sky': cmb,
  'rotation-curve': rotation,
  'hr-diagram': hrDiagram,
  'gw-chirp': chirp,
  'fine-tuning': tuning,
  'gravitational-lensing': lensing,
  'exoplanet-transit': transit,
  'universe-scale': universe,
}
