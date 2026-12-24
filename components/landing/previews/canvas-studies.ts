import { mulberry32 } from '../rng'
import type { Preview } from './frame'

const tau = 2 * Math.PI

const doubleSlit: Preview = ({ ctx, w, h, cy, t, blue, teal, orange, muted, line, curve }) => {
  const bx = w * 0.28
  const gap = 20
  line(bx, 10, bx, cy - gap - 5, muted, 2.2)
  line(bx, cy - gap + 5, bx, cy + gap - 5, muted, 2.2)
  line(bx, cy + gap + 5, bx, h - 10, muted, 2.2)
  for (let i = 0; i < 6; i++) {
    const r = ((i * 15 + t * 24) % 90) + 4
    ctx.save()
    ctx.beginPath()
    ctx.rect(bx + 1, 8, w * 0.48, h - 16)
    ctx.clip()
    ctx.strokeStyle = blue
    ctx.globalAlpha = Math.max(0.15, 0.7 - r / 110)
    ctx.lineWidth = 1.4
    ctx.beginPath(); ctx.arc(bx, cy - gap, r, -Math.PI / 2, Math.PI / 2); ctx.stroke()
    ctx.strokeStyle = teal
    ctx.beginPath(); ctx.arc(bx, cy + gap, r, -Math.PI / 2, Math.PI / 2); ctx.stroke()
    ctx.restore()
  }
  const sx = w - 34
  line(sx, 12, sx, h - 12, muted, 1.2)
  curve(64, u => {
    const y = 12 + (h - 24) * u
    const s = (u - 0.5) * 2
    const c = Math.cos(5.2 * s)
    const sinc = Math.abs(s) < 1e-3 ? 1 : Math.sin(2.4 * s) / (2.4 * s)
    return [sx + 24 * c * c * sinc * sinc, y]
  }, orange, 2)
}

const dopplerMach: Preview = ({ w, cy, t, blue, orange, red, muted, line, ring, dot }) => {
  const phase = (t * 0.28) % 1
  const sx = 24 + (w - 40) * phase
  for (let i = 1; i <= 7; i++) {
    const age = i * 0.11 + (phase % 0.11)
    const x = sx - age * 72
    const r = age * 46
    if (r > 2 && x + r > 4) ring(x, cy, r, i < 3 ? orange : blue, 1.4)
  }
  line(sx, cy, sx - 80, cy - 52, muted, 1.5)
  line(sx, cy, sx - 80, cy + 52, muted, 1.5)
  dot(sx, cy, 4, red)
}

const chladni: Preview = ({ cx, cy, t, orange, blue, muted, dot, ring }) => {
  const s = 44
  ring(cx, cy, s + 3, muted, 1.2)
  const rng = mulberry32(41)
  const m = 3, n = 5
  const mix = Math.sin(t * 0.6) > 0 ? 1 : -1
  for (let i = 0; i < 150; i++) {
    let x = rng(), y = rng()
    for (let k = 0; k < 5; k++) {
      const z = Math.cos(m * Math.PI * x) * Math.cos(n * Math.PI * y) + mix * Math.cos(n * Math.PI * x) * Math.cos(m * Math.PI * y)
      const dx = -m * Math.PI * Math.sin(m * Math.PI * x) * Math.cos(n * Math.PI * y) - mix * n * Math.PI * Math.sin(n * Math.PI * x) * Math.cos(m * Math.PI * y)
      const dy = -n * Math.PI * Math.cos(m * Math.PI * x) * Math.sin(n * Math.PI * y) - mix * m * Math.PI * Math.cos(n * Math.PI * x) * Math.sin(m * Math.PI * y)
      const g = dx * dx + dy * dy + 1e-4
      x = Math.min(0.98, Math.max(0.02, x - 0.35 * z * dx / g))
      y = Math.min(0.98, Math.max(0.02, y - 0.35 * z * dy / g))
    }
    dot(cx + (x - 0.5) * 2 * s, cy + (y - 0.5) * 2 * s, 1.35, i % 3 === 0 ? blue : orange)
  }
}

const galton: Preview = ({ ctx, w, h, cx, t, blue, orange, muted, dot, curve }) => {
  const rows = 6
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c <= r; c++) {
      dot(cx + (c - r / 2) * 14, 14 + r * 9.5, 1.5, muted)
    }
  }
  const bins = 9
  const bw = (w - 30) / bins
  ctx.fillStyle = blue
  ctx.globalAlpha = 0.45
  for (let i = 0; i < bins; i++) {
    const z = (i - (bins - 1) / 2) / 1.8
    const bh = 38 * Math.exp(-0.5 * z * z)
    ctx.fillRect(16 + i * bw, h - 10 - bh, bw - 3, bh)
  }
  ctx.globalAlpha = 1
  curve(40, u => {
    const z = (u - 0.5) * 5
    return [14 + (w - 28) * u, h - 10 - 38 * Math.exp(-0.5 * z * z)]
  }, orange, 2)
  for (let k = 0; k < 4; k++) {
    const p = (t * 0.65 + k * 0.25) % 1
    dot(cx + Math.sin(k * 2.7 + p * 6) * 20 * p, 12 + p * 58, 2.3, orange)
  }
}

const buffon: Preview = ({ w, h, t, grid, orange, blue, line }) => {
  const gap = 20
  for (let y = 16; y < h - 8; y += gap) line(10, y, w - 10, y, grid, 1.2)
  const rng = mulberry32(107)
  const count = 18 + Math.floor((t * 4) % 10)
  for (let i = 0; i < count; i++) {
    const x = 18 + rng() * (w - 36)
    const y = 18 + rng() * (h - 36)
    const a = rng() * Math.PI
    const dx = 8.5 * Math.cos(a), dy = 8.5 * Math.sin(a)
    const hit = Math.floor((y - dy - 16) / gap) !== Math.floor((y + dy - 16) / gap)
    line(x - dx, y - dy, x + dx, y + dy, hit ? orange : blue, hit ? 2 : 1.3)
  }
}

const voronoiRelax: Preview = ({ w, h, cx, cy, t, teal, orange, muted, line, dot }) => {
  const ease = 0.5 - 0.5 * Math.cos(t * 0.9)
  const pts: [number, number][] = []
  const rng = mulberry32(73)
  const cols = 4, rows = 3
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const gx = 20 + ((c + (r % 2) * 0.5) / cols) * (w - 36)
      const gy = 22 + (r / (rows - 1)) * (h - 44)
      const rx = cx + (rng() - 0.5) * 44
      const ry = cy + (rng() - 0.5) * 34
      pts.push([rx + (gx - rx) * ease, ry + (gy - ry) * ease])
    }
  }
  for (let i = 0; i < pts.length; i++) {
    for (let j = i + 1; j < pts.length; j++) {
      const d = Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1])
      if (d < 46) line(pts[i][0], pts[i][1], pts[j][0], pts[j][1], muted, 1)
    }
  }
  for (const [x, y] of pts) dot(x, y, 2.8, ease > 0.5 ? teal : orange)
}

const effusion: Preview = ({ w, h, cx, cy, t, teal, orange, muted, line, dot }) => {
  line(cx, 10, cx, cy - 10, muted, 2.2)
  line(cx, cy + 10, cx, h - 10, muted, 2.2)
  const rng = mulberry32(211)
  for (let i = 0; i < 16; i++) {
    const fast = i < 10
    const sp = fast ? 0.55 : 0.18
    const p = (rng() + t * sp) % 1
    const y = 16 + rng() * (h - 32)
    const x = fast ? 14 + p * (w - 28) : 14 + p * (cx - 22)
    dot(x, fast && x > cx ? cy + (y - cy) * ((x - cx) / (w - cx) + 0.15) : y, fast ? 2 : 3.2, fast ? teal : orange)
  }
}

const chemicalBz: Preview = ({ cx, cy, t, orange, blue, teal, curve }) => {
  for (const dir of [-1, 1]) {
    const ox = cx + dir * 24
    curve(72, u => {
      const r = 3 + u * 34
      const a = dir * (u * 3.1 * tau - t * 2.2)
      return [ox + r * Math.cos(a), cy + r * Math.sin(a)]
    }, dir < 0 ? orange : teal, 2.2)
    curve(56, u => {
      const r = 6 + u * 30
      const a = dir * (u * 3.1 * tau - t * 2.2 + 1.2)
      return [ox + r * Math.cos(a), cy + r * Math.sin(a)]
    }, blue, 1.3)
  }
}

const predatorPrey: Preview = ({ w, cy, t, teal, orange, muted, curve, dot }) => {
  const ox = w * 0.34
  for (let i = 0; i < 3; i++) {
    const r = ((i * 14 + t * 18) % 42) + 4
    curve(36, u => [ox + r * Math.cos(u * tau), cy + r * Math.sin(u * tau)], teal, 2)
    curve(36, u => [ox + Math.max(2, r - 4) * Math.cos(u * tau), cy + Math.max(2, r - 4) * Math.sin(u * tau)], orange, 1.6)
  }
  const px = w * 0.76
  curve(48, u => [px + 18 * Math.cos(u * tau), cy + 26 * Math.sin(u * tau)], muted, 1.3)
  dot(px + 18 * Math.cos(t * 2.2), cy + 26 * Math.sin(t * 2.2), 3.4, orange)
}

const fireflies: Preview = ({ w, h, cy, t, orange, teal, muted, ring, line, dot }) => {
  const rng = mulberry32(313)
  const sync = 0.5 + 0.5 * Math.sin(t * 0.5)
  const phase0 = t * 2.4
  for (let i = 0; i < 18; i++) {
    const x = 14 + rng() * (w * 0.56)
    const y = 16 + rng() * (h - 32)
    const phi = phase0 + (1 - sync) * rng() * tau
    const glow = Math.pow(0.5 + 0.5 * Math.cos(phi), 4)
    dot(x, y, 1.6 + glow * 3.2, glow > 0.45 ? orange : muted)
  }
  const rx = w - 30
  ring(rx, cy, 20, muted, 1.2)
  line(rx, cy, rx + 18 * sync * Math.cos(phase0), cy - 18 * sync * Math.sin(phase0), teal, 2.2)
  dot(rx + 20 * Math.cos(phase0), cy - 20 * Math.sin(phase0), 2.8, orange)
}

const coralDla: Preview = ({ cx, cy, t, teal, orange, blue, line, dot }) => {
  const grow = 0.45 + 0.55 * (0.5 - 0.5 * Math.cos(t * 0.7))
  function branch(x: number, y: number, ang: number, len: number, depth: number) {
    if (depth <= 0 || len < 3) return
    const nx = x + Math.cos(ang) * len
    const ny = y + Math.sin(ang) * len
    line(x, y, nx, ny, depth === 3 ? blue : depth === 2 ? teal : orange, depth * 0.9)
    branch(nx, ny, ang - 0.52, len * 0.68, depth - 1)
    branch(nx, ny, ang + 0.48, len * 0.68, depth - 1)
  }
  for (let k = 0; k < 6; k++) branch(cx, cy, (k * tau) / 6 + 0.2, 20 * grow, 3)
  dot(cx, cy, 3, blue)
}

const seismicTank: Preview = ({ ctx, w, h, cx, cy, t, blue, orange, muted, line, dot }) => {
  const my = cy + 6
  line(8, my, w - 8, my, muted, 1.6)
  const sy = 26
  dot(cx, sy, 3.2, orange)
  for (let i = 0; i < 4; i++) {
    const r = ((i * 18 + t * 26) % 72) + 4
    ctx.save()
    ctx.beginPath(); ctx.rect(8, 8, w - 16, my - 8); ctx.clip()
    ctx.strokeStyle = blue; ctx.lineWidth = 1.6
    ctx.beginPath(); ctx.arc(cx, sy, r, 0, tau); ctx.stroke()
    ctx.restore()
    if (r > my - sy) {
      const r2 = (r - (my - sy)) * 1.55 + (my - sy)
      ctx.save()
      ctx.beginPath(); ctx.rect(8, my, w - 16, h - my - 8); ctx.clip()
      ctx.strokeStyle = orange; ctx.lineWidth = 1.6
      ctx.beginPath(); ctx.arc(cx, sy, r2, 0, tau); ctx.stroke()
      ctx.restore()
    }
  }
}

const sandpile: Preview = ({ ctx, cx, cy, t, blue, teal, orange, red }) => {
  const n = 11
  const cell = 7.5
  const x0 = cx - (n * cell) / 2
  const y0 = cy - (n * cell) / 2
  const colors = [blue, teal, orange, red]
  const pulse = Math.floor(t * 3)
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const dx = Math.abs(c - 5), dy = Math.abs(r - 5)
      const h = (dx * dx + dy * dy + pulse) % 4
      ctx.fillStyle = colors[h]
      ctx.fillRect(x0 + c * cell, y0 + r * cell, cell - 1, cell - 1)
    }
  }
}

const convection: Preview = ({ w, h, cy, t, blue, orange, muted, line, curve, dot }) => {
  line(10, 18, w - 10, 18, blue, 2.2)
  line(10, h - 18, w - 10, h - 18, orange, 2.2)
  const cells = 3
  const cw = (w - 24) / cells
  for (let i = 0; i < cells; i++) {
    const ox = 12 + (i + 0.5) * cw
    const dir = i % 2 === 0 ? 1 : -1
    curve(36, u => [ox + cw * 0.36 * Math.cos(u * tau), cy + 30 * Math.sin(u * tau)], muted, 1.4)
    const a = dir * t * 2.2 + i
    dot(ox + cw * 0.36 * Math.cos(a), cy + 30 * Math.sin(a), 3.2, Math.sin(a) > 0 ? orange : blue)
  }
}

const buckPwm: Preview = ({ w, t, orange, teal, blue, grid, line, curve }) => {
  line(10, 38, w - 10, 38, grid, 1)
  line(10, 86, w - 10, 86, grid, 1)
  const shift = (t * 0.6) % 1
  curve(80, u => {
    const p = (u * 3 + shift) % 1
    return [10 + (w - 20) * u, p < 0.44 ? 18 : 38]
  }, blue, 1.8)
  curve(80, u => {
    const p = (u * 3 + shift) % 1
    const tri = p < 0.44 ? p / 0.44 : (1 - p) / 0.56
    return [10 + (w - 20) * u, 96 - 34 * tri]
  }, orange, 2.2)
  curve(60, u => [10 + (w - 20) * u, 78 + 3 * Math.sin((u * 3 + shift) * tau)], teal, 1.6)
}

const kalman2d: Preview = ({ cx, cy, t, blue, orange, red, muted, curve, ring, dot }) => {
  const pos = (s: number): [number, number] => [cx + 44 * Math.sin(s), cy + 28 * Math.sin(2 * s)]
  curve(72, u => pos(u * tau), muted, 1.3)
  const p = pos(t * 0.9)
  const rng = mulberry32(89)
  for (let i = 0; i < 8; i++) {
    const q = pos(t * 0.9 - i * 0.14)
    dot(q[0] + (rng() - 0.5) * 14, q[1] + (rng() - 0.5) * 14, 1.8, red)
  }
  ring(p[0], p[1], 11 + 4 * Math.sin(t * 2.5), blue, 1.6)
  dot(p[0], p[1], 3.5, orange)
}

const qLearning: Preview = ({ ctx, w, h, t, blue, teal, orange, red, dot }) => {
  const cols = 6, rows = 4
  const cw = (w - 24) / cols, ch = (h - 24) / rows
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const hazard = r === rows - 1 && c > 0 && c < cols - 1
      const goal = r === rows - 1 && c === cols - 1
      ctx.fillStyle = hazard ? red : goal ? orange : (c + r) % 2 === 0 ? blue : teal
      ctx.globalAlpha = hazard || goal ? 0.78 : 0.22 + 0.08 * c
      ctx.fillRect(12 + c * cw, 12 + r * ch, cw - 2, ch - 2)
    }
  }
  ctx.globalAlpha = 1
  const path: [number, number][] = [[0, 3], [0, 2], [1, 2], [2, 2], [3, 2], [4, 2], [5, 2], [5, 3]]
  const idx = (t * 2.8) % (path.length - 1)
  const i = Math.floor(idx), f = idx - i
  const ax = 12 + (path[i][0] + (path[i + 1][0] - path[i][0]) * f + 0.5) * cw
  const ay = 12 + (path[i][1] + (path[i + 1][1] - path[i][1]) * f + 0.5) * ch
  dot(ax, ay, 4, orange)
}

const hopfield: Preview = ({ ctx, cx, cy, t, blue, orange, muted }) => {
  const n = 7, cell = 11
  const x0 = cx - (n * cell) / 2, y0 = cy - (n * cell) / 2
  const clean = 0.5 - 0.5 * Math.cos(t * 1.1)
  const rng = mulberry32(55)
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const target = r === 3 || c === 3 || Math.abs(r - 3) === Math.abs(c - 3)
      const flip = rng() > 0.35 + 0.65 * clean
      const on = flip ? !target : target
      ctx.fillStyle = on ? (clean > 0.6 ? orange : blue) : muted
      ctx.globalAlpha = on ? 0.85 : 0.16
      ctx.fillRect(x0 + c * cell, y0 + r * cell, cell - 2, cell - 2)
    }
  }
  ctx.globalAlpha = 1
}

const pulsar: Preview = ({ w, cy, t, blue, orange, violet, line, ring, dot, curve }) => {
  const sx = w * 0.36
  const ang = t * 2.2
  ring(sx, cy, 18, violet, 1.1)
  ring(sx, cy, 28, blue, 0.9)
  line(sx, cy, sx + 44 * Math.cos(ang), cy + 44 * Math.sin(ang), orange, 3)
  line(sx, cy, sx - 44 * Math.cos(ang), cy - 44 * Math.sin(ang), orange, 3)
  dot(sx, cy, 5, blue)
  const px = w * 0.68
  curve(44, u => [px + 10 + 26 * u * u, 16 + 88 * u], orange, 2)
  curve(44, u => [px + 2 + 26 * u * u, 16 + 88 * u], blue, 1.3)
}

const langtonAnt: Preview = ({ ctx, cx, cy, t, blue, teal, orange, dot }) => {
  const rng = mulberry32(91)
  const step = 6
  for (let i = 0; i < 42; i++) {
    const x = cx - 34 + Math.floor(rng() * 8) * step
    const y = cy - 10 + Math.floor(rng() * 8) * step
    ctx.fillStyle = i % 2 === 0 ? blue : teal
    ctx.globalAlpha = 0.55
    ctx.fillRect(x, y, step - 1, step - 1)
  }
  ctx.globalAlpha = 1
  const len = 6 + Math.floor((t * 4) % 9)
  for (let k = 0; k < len; k++) {
    ctx.fillStyle = k % 2 === 0 ? orange : teal
    ctx.fillRect(cx + k * 4.5, cy - k * 4.5, 4, 4)
  }
  dot(cx + len * 4.5, cy - len * 4.5, 2.8, orange)
}

export const previews: Record<string, Preview> = {
  'double-slit-interference': doubleSlit,
  'doppler-mach-cone': dopplerMach,
  'chladni-plate': chladni,
  'galton-board': galton,
  'buffon-needle': buffon,
  'voronoi-relaxation': voronoiRelax,
  'maxwell-boltzmann-effusion': effusion,
  'chemical-clock-bz': chemicalBz,
  'predator-prey-lattice': predatorPrey,
  'firefly-kuramoto': fireflies,
  'coral-dla': coralDla,
  'seismic-wave-tank': seismicTank,
  'sandpile-avalanche': sandpile,
  'convection-cells': convection,
  'buck-converter-pwm': buckPwm,
  'kalman-tracker-2d': kalman2d,
  'q-learning-grid': qLearning,
  'hopfield-memory': hopfield,
  'pulsar-lighthouse': pulsar,
  'langtons-ant-turmites': langtonAnt,
}
