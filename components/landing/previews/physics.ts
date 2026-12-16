import { mulberry32 } from '../rng'
import type { Preview } from './frame'

const tau = 2 * Math.PI

const waves: Preview = ({ w, cy, t, teal, orange, violet, grid, line, curve }) => {
  const x = (u: number) => 8 + (w - 16) * u
  const a = (u: number) => 21 * Math.sin(3 * tau * u - 3 * t)
  const b = (u: number) => 21 * Math.sin(4 * tau * u - 4 * t)
  line(8, cy, w - 8, cy, grid)
  curve(80, u => [x(u), cy - a(u)], teal, 2)
  curve(80, u => [x(u), cy - b(u)], orange, 2)
  curve(80, u => [x(u), cy - a(u) - b(u)], violet, 3.6)
}

const bloch: Preview = ({ cx, cy, t, ink, grid, muted, teal, orange, line, dot, ring, curve }) => {
  // Orthographic projection. The field is tilted 0.4 rad from the polar axis.
  const tilt = 0.4, cone = Math.PI / 3 - tilt
  const project = (x: number, y: number, z: number): [number, number] =>
    [cx + 45 * x, cy - 45 * (y * Math.cos(0.48) + z * Math.sin(0.48))]
  const state = (phase: number): [number, number] => {
    const r = Math.sin(cone) * Math.cos(phase)
    return project(
      Math.sin(tilt) * Math.cos(cone) + Math.cos(tilt) * r,
      Math.cos(tilt) * Math.cos(cone) - Math.sin(tilt) * r,
      -Math.sin(cone) * Math.sin(phase),
    )
  }
  ring(cx, cy, 45, muted, 2)
  curve(48, u => project(Math.cos(tau * u), 0, Math.sin(tau * u)), muted)
  line(cx, 9, cx, 111, grid)
  line(cx, cy, ...project(1.15 * Math.sin(tilt), 1.15 * Math.cos(tilt), 0), orange, 2.5)
  curve(48, u => state(tau * u), teal)
  const [x, y] = state(t * 1.5)
  line(cx, cy, x, y, ink, 3)
  dot(cx, cy, 3, ink)
  dot(x, y, 5.5, teal)
}

const bands: Preview = ({ ctx, w, cx, t, teal, violet, blue, grid, bg, curve, line, dot }) => {
  // Three tight-binding dispersions E(k) = E₀ ± 2J cos(ka), k in the first zone.
  const span = w - 26
  ctx.fillStyle = grid
  for (const y of [39, 73]) ctx.fillRect(13, y, span, 8)
  for (const x of [13, cx, w - 13]) line(x, 12, x, 108, grid)
  const colors = [teal, violet, blue]
  for (const [i, color] of colors.entries()) {
    const point = (u: number): [number, number] =>
      [13 + span * u, 94 - 34 * i + (i === 1 ? -13 : 13) * Math.cos(tau * (u - 0.5))]
    curve(48, point, color, 3)
    const k = (t * (0.34 + 0.06 * i) + 0.53 * i) % 2
    const [x, y] = point(1 - Math.abs(k - 1))
    dot(x, y, 6.5, bg)
    dot(x, y, 4.7, color)
  }
}

const tunneling: Preview = ({ ctx, w, cy, t, grid, orange, violet, teal, line, curve }) => {
  // Exact stationary scattering at E = V₀/2, so k = κ. Match ψ and ψ′ at both
  // faces. The reflected amplitude is −i tanh(κd), transmission is sech(κd).
  const span = w - 16, d = 1.25, a = (18 - d) / 2
  const x = (q: number) => 8 + q * span / 18
  const phase = t * 3.6
  const re = (q: number) => {
    if (q < a) return Math.cos(q - a - phase) - Math.tanh(d) * Math.sin(q - a + phase)
    const z = q - a - d
    if (z >= 0) return Math.cos(z - phase) / Math.cosh(d)
    return (Math.cosh(z) * Math.cos(phase) + Math.sinh(z) * Math.sin(phase)) / Math.cosh(d)
  }
  line(8, cy, w - 8, cy, grid)
  ctx.fillStyle = grid
  ctx.fillRect(x(a), 14, x(a + d) - x(a), 92)
  line(x(a), 14, x(a), 106, orange, 2)
  line(x(a + d), 14, x(a + d), 106, orange, 2)
  line(x(a), 14, x(a + d), 14, orange, 2)
  curve(60, u => [x(u * (a + d)), cy - 22 * re(u * (a + d))], violet, 3.5)
  curve(44, u => [x(a + d + a * u), cy - 22 * re(a + d + a * u)], teal, 3.5)
}

const oscillators: Preview = ({ w, t, teal, violet, orange, muted, grid, line, dot, curve }) => {
  // Equal masses, k_c/k = 0.3. A left-only release excites both modes equally.
  const displacement = (s: number, sign: number) =>
    0.5 * (Math.cos(5 * s) + sign * Math.cos(5 * Math.sqrt(1.6) * s))
  const left = 0.31 * w + 11 * displacement(t, 1)
  const right = 0.69 * w + 11 * displacement(t, -1)
  const spring = (x1: number, x2: number, color: string, coils: number) =>
    curve(24, u => [x1 + (x2 - x1) * u, 37 + 5 * Math.sin(coils * tau * u)], color, 2)
  for (const x of [9, w - 9]) line(x, 20, x, 54, muted, 3)
  spring(9, left, muted, 2)
  spring(left, right, orange, 3)
  spring(right, w - 9, muted, 2)
  dot(left, 37, 9, teal)
  dot(right, 37, 9, violet)
  line(9, 84, w - 9, 84, grid)
  for (const sign of [1, -1]) {
    const color = sign === 1 ? teal : violet
    const y = (u: number) => 84 - 19 * displacement(t - 4 * (1 - u), sign)
    curve(80, u => [9 + u * (w - 18), y(u)], color, 2.6)
    dot(w - 9, y(1), 3.5, color)
  }
}

// Sample small seeded simulations independently of render cadence. Retrace the
// same states on the return trip so the loop has no jump or unbounded history.
function sampleLoop<T>(hz: number, step: () => T) {
  const frames: T[] = []
  return (t: number) => {
    const index = Math.round((8 - Math.abs(t % 16 - 8)) * hz)
    while (frames.length <= index) frames.push(step())
    return frames[index]
  }
}

const randomSpin = mulberry32(43)
const spins = Int8Array.from({ length: 140 }, () => randomSpin() < 0.5 ? -1 : 1)
const spinFrame = sampleLoop(12, () => {
  // Metropolis updates with J = 1, T = 2.2 on a periodic 14 × 10 lattice.
  for (let n = 0; n < 48; n++) {
    const i = Math.floor(randomSpin() * spins.length)
    const sum = spins[i % 14 ? i - 1 : i + 13] + spins[i % 14 === 13 ? i - 13 : i + 1]
      + spins[(i + 14) % 140] + spins[(i + 126) % 140]
    if (randomSpin() < Math.exp(-2 * spins[i] * sum / 2.2)) spins[i] *= -1
  }
  return spins.slice()
})

const ising: Preview = ({ ctx, cx, t, tiny, orange, teal }) => {
  const frame = spinFrame(t)
  for (let i = 0; i < frame.length; i++) {
    const column = i % 14
    if (tiny && (column < 2 || column > 11)) continue
    ctx.fillStyle = frame[i] === 1 ? orange : teal
    ctx.fillRect(cx + 10 * (column - 7), 10 + 10 * Math.floor(i / 14), 9.2, 9.2)
  }
}

const randomAngle = mulberry32(117)
const discs = Array.from({ length: 20 }, (_, i) => {
  const angle = randomAngle() * tau
  return { x: 10 + 18 * (i % 5), y: 12 + 22 * Math.floor(i / 5), vx: Math.cos(angle), vy: Math.sin(angle) }
})
function advanceGas() {
  for (const p of discs) {
    p.x += 0.5 * p.vx
    p.y += 0.5 * p.vy
  }
  for (let i = 0; i < discs.length; i++) {
    const p = discs[i]
    for (let j = 0; j < i; j++) {
      const q = discs[j], dx = q.x - p.x, dy = q.y - p.y
      const d2 = dx * dx + dy * dy
      if (d2 >= 64 || !d2) continue
      // Split any finite-step overlap, then swap the normal velocity components.
      const overlap = 4 / Math.sqrt(d2) - 0.5
      p.x -= overlap * dx
      p.y -= overlap * dy
      q.x += overlap * dx
      q.y += overlap * dy
      const normal = ((q.vx - p.vx) * dx + (q.vy - p.vy) * dy) / d2
      if (normal >= 0) continue
      p.vx += normal * dx
      p.vy += normal * dy
      q.vx -= normal * dx
      q.vy -= normal * dy
    }
  }
  for (const p of discs) {
    if (p.x < 4 || p.x > 88) {
      p.vx = p.x < 4 ? Math.abs(p.vx) : -Math.abs(p.vx)
      p.x = p.x < 4 ? 8 - p.x : 176 - p.x
    }
    if (p.y < 4 || p.y > 88) {
      p.vy = p.y < 4 ? Math.abs(p.vy) : -Math.abs(p.vy)
      p.y = p.y < 4 ? 8 - p.y : 176 - p.y
    }
  }
}
const gasFrame = sampleLoop(48, () => {
  advanceGas()
  advanceGas()
  return discs.map(p => ({ ...p, speed: Math.hypot(p.vx, p.vy) }))
})

const gas: Preview = ({ ctx, tiny, t, muted, violet, orange, teal, dot, line, curve }) => {
  const x = tiny ? 14 : 9
  ctx.strokeStyle = muted
  ctx.lineWidth = 2
  ctx.strokeRect(x, 14, 92, 92)
  const bins = new Uint8Array(8)
  const direction = t % 16 > 8 ? -5 : 5
  const tail = (v: number) => Math.max(2, Math.min(90, v))
  for (const p of gasFrame(t)) {
    const color = p.speed < 0.7 ? violet : p.speed > 1.2 ? orange : teal
    line(x + p.x, 14 + p.y, x + tail(p.x - direction * p.vx), 14 + tail(p.y - direction * p.vy), color, 1.8)
    dot(x + p.x, 14 + p.y, 4, color)
    bins[Math.min(7, Math.floor(p.speed / 0.3))]++
  }
  if (tiny) return
  const scale = 78 / Math.max(6, ...bins)
  ctx.fillStyle = teal
  bins.forEach((n, i) => ctx.fillRect(111 + 5 * i, 102 - n * scale, 4, n * scale))
  // The 2D Maxwell speed density for mean square speed 1, scaled to bin counts.
  curve(28, u => {
    const v = 2.4 * u
    return [111 + 40 * u, 102 - 12 * scale * v * Math.exp(-v * v)]
  }, orange, 2.5)
}

export const previews: Record<string, Preview> = {
  'wave-superposition': waves,
  'bloch-sphere': bloch,
  'band-structure': bands,
  'quantum-tunneling': tunneling,
  'coupled-oscillators': oscillators,
  'ising-model': ising,
  'kinetic-gas': gas,
}
