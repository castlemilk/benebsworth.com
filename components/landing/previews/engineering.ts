import type { Preview } from './frame'

const tau = 2 * Math.PI
type Point = [number, number]

const resonance: Preview = ({ w, t, grid, muted, teal, orange, line, curve, dot }) => {
  // Unit-step capacitor voltage, with the critically damped response for comparison.
  const zeta = 0.115 + 0.055 * Math.sin(t * 1.3)
  const d = Math.sqrt(1 - zeta * zeta)
  const response = (u: number): Point => {
    const x = 22 * u
    const residual = Math.exp(-zeta * x) * (Math.cos(d * x) + zeta / d * Math.sin(d * x))
    return [12 + (w - 24) * u, 56 + 45 * residual]
  }
  line(12, 101, w - 12, 101, grid)
  line(12, 56, w - 12, 56, muted, 1)
  curve(64, u => [12 + (w - 24) * u, 56 + 45 * (1 + 22 * u) * Math.exp(-22 * u)], orange, 2)
  curve(128, response, teal, 3)
  const [x, y] = response((0.12 + t * 0.24) % 1)
  line(x, y, x, 101, grid)
  dot(x, y, 4, teal)
}

const spectrum: Preview = ({ w, t, tiny, grid, teal, blue, orange, curve, line, dot }) => {
  // Draw the same odd-harmonic sum in time and as discrete log-frequency lines.
  const count = tiny ? 4 : 7
  const tilt = 0.97 + 0.22 * Math.sin(1.4 * t)
  const amplitudes = Array.from({ length: count }, (_, i) => (2 * i + 1) ** -tilt)
  line(11, 32, w - 11, 32, grid)
  curve(120, u => {
    const phase = tau * (1.8 * u - 0.3 * t)
    const wave = amplitudes.reduce((v, a, i) => v + a * Math.sin((2 * i + 1) * phase), 0)
    return [11 + u * (w - 22), 32 - 17 * wave]
  }, teal, 2.5)
  line(11, 103, w - 11, 103, grid)
  amplitudes.forEach((a, i) => {
    const x = 18 + (w - 36) * Math.log(2 * i + 1) / Math.log(2 * count - 1)
    const color = i === 0 ? orange : blue
    line(x, 103, x, 103 - 41 * a, color, 3)
    dot(x, 103 - 41 * a, 3, color)
  })
}

const pid: Preview = ({ w, t, grid, orange, teal, line, curve, dot }) => {
  // Replay a square command through the lab's second-order plant, sweeping Kd.
  const kd = 0.37 + 0.35 * Math.sin(t * 1.5)
  const x = (u: number) => 12 + (w - 24) * u
  const y = (v: number) => 91 - v * 62
  const dt = 0.04
  let output = 0, velocity = 0, integral = 0
  const samples = Array.from({ length: 161 }, (_, i) => {
    const error = (i >= 16 && i < 88 ? 1 : 0) - output
    integral += error * dt
    const drive = 2 * error + 2 * integral - kd * velocity
    velocity += (4 * (drive - output) - Math.SQRT2 * 2 * velocity) * dt
    output += velocity * dt
    return y(output)
  })
  for (const v of [0, 0.5, 1]) line(x(0), y(v), x(1), y(v), grid, 1)
  line(x(0.1), y(0), x(0.1), y(1), orange, 2)
  line(x(0.1), y(1), x(0.55), y(1), orange, 2)
  line(x(0.55), y(1), x(0.55), y(0), orange, 2)
  curve(160, u => [x(u), samples[Math.round(u * 160)]], teal, 3)
  const peak = samples.indexOf(Math.min(...samples))
  dot(x(peak / 160), samples[peak], 3.5, teal)
}

const constellation: Preview = ({ cx, cy, t, tiny, grid, teal, violet, orange, blue, ink, line, dot }) => {
  // Ideal I/Q symbols and repeatable scattered samples. Use QPSK on the small tile.
  const side = tiny ? 2 : 4
  const spacing = tiny ? 50 : 24
  const spread = (tiny ? 11 : 5) * (0.83 + 0.25 * Math.sin(1.8 * t))
  line(cx - 49, cy, cx + 49, cy, grid)
  line(cx, cy - 49, cx, cy + 49, grid)
  for (let i = 0; i < side * side; i++) {
    const x = cx + (i % side - (side - 1) / 2) * spacing
    const y = cy + (Math.floor(i / side) - (side - 1) / 2) * spacing
    const color = x < cx ? (y < cy ? blue : violet) : (y < cy ? orange : teal)
    for (let j = 0; j < 10; j++) {
      const angle = i * 7 + j * 2.4 + t * (1 + j * 0.19)
      const radius = spread * Math.sqrt((j + 1) / 10)
      dot(x + radius * Math.cos(angle), y + radius * Math.sin(angle), tiny ? 2.2 : 1.4, color)
    }
    dot(x, y, tiny ? 2.7 : 1.8, ink)
  }
}

const smith: Preview = ({ cx, cy, t, tiny, muted, grid, teal, orange, line, curve, ring, dot }) => {
  const radius = 46
  const gamma = (r: number, x: number): Point => {
    const den = (r + 1) ** 2 + x * x
    return [cx + radius * (1 - 2 * (r + 1) / den), cy - radius * 2 * x / den]
  }
  // Constant resistance circles and reactance arcs on the passive half-plane.
  for (const r of tiny ? [1, 3] : [0.2, 1, 3]) {
    ring(cx + radius * r / (1 + r), cy, radius / (1 + r), grid, 1.2)
  }
  for (const x of [-2, -0.5, 0.5, 2]) {
    curve(32, u => u === 1 ? [cx + radius, cy] : gamma(u / (1 - u), x), grid, 1.2)
  }
  line(cx - radius, cy, cx + radius, cy, muted, 1)
  ring(cx, cy, radius, muted, 1.5)
  const sweep = (u: number) => gamma(0.5, 3 * Math.sinh((u - 0.5) * 2.4))
  curve(72, sweep, teal, 3)
  const [x, y] = sweep(0.5 + 0.46 * Math.sin(1.4 * t))
  line(cx, cy, x, y, orange, 2)
  dot(cx, cy, 2, muted)
  dot(x, y, 4, orange)
}

const arm: Preview = ({ cx, t, bg, ink, grid, teal, orange, blue, line, dot, ring, curve }) => {
  // The elbow is the upper intersection of two circles of radius 42.
  const x = cx - 23, y = 87
  const target = (a: number): Point => [cx + 19 + 21 * Math.cos(a), 48 + 22 * Math.sin(a)]
  const [tx, ty] = target(1.4 * t)
  const dx = tx - x, dy = ty - y
  const k = Math.sqrt(42 ** 2 / (dx * dx + dy * dy) - 0.25)
  const ex = x + dx / 2 + k * dy, ey = y + dy / 2 - k * dx
  curve(64, u => target(tau * u), grid, 2)
  line(x - 14, y + 10, x + 14, y + 10, ink, 3)
  line(x, y, x, y + 9, ink, 6)
  line(x, y, ex, ey, blue, 7)
  line(ex, ey, tx, ty, teal, 7)
  for (const [a, b] of [[x, y], [ex, ey]]) {
    dot(a, b, 7, ink)
    dot(a, b, 3, bg)
  }
  dot(tx, ty, 5, orange)
  ring(tx, ty, 9, orange, 1.5)
}

const lock: Preview = ({ w, t, tiny, grid, teal, orange, violet, line, curve }) => {
  const x = (u: number) => 11 + (w - 22) * u
  const reference = (u: number) => tau * ((tiny ? 2.4 : 3.4) * u + 1.2 * u * u - 0.55 * t)
  const error = (u: number) => 2.6 * Math.exp(-4 * u) * Math.cos(9 * u)
  line(x(0), 39, x(1), 39, grid)
  line(x(0), 91, x(1), 91, grid)
  curve(120, u => [x(u), 39 - 23 * Math.sin(reference(u))], orange, 3.8)
  curve(120, u => [x(u), 39 - 23 * Math.sin(reference(u) - error(u))], teal, 2)
  curve(60, u => [x(u), 91 - 8 * error(u)], violet, 2)
}

const bode: Preview = ({ w, t, grid, muted, teal, blue, orange, line, dot, curve }) => {
  // Second-order Butterworth low-pass, sharing the same log-frequency scale.
  const corner = 0.5 + 0.15 * Math.sin(1.3 * t)
  const x = (u: number) => 12 + (w - 24) * u
  const ratio = (u: number) => 10 ** (2 * (u - corner))
  const magnitude = (r: number) => 18 + 7 * Math.log10(1 + r ** 4)
  const phase = (r: number) => 65 + 38 * Math.atan2(Math.SQRT2 * r, 1 - r * r) / Math.PI
  for (const y of [18, 54, 65, 103]) line(x(0), y, x(1), y, grid, 1)
  line(x(corner), 13, x(corner), 106, muted, 1.2)
  curve(64, u => [x(u), magnitude(ratio(u))], blue, 3)
  curve(64, u => [x(u), phase(ratio(u))], teal, 3)
  for (const y of [magnitude(1), phase(1)]) dot(x(corner), y, 3.8, orange)
}

const reflection: Preview = ({ w, t, cy, grid, muted, blue, orange, curve, line, dot }) => {
  // A shorted load reflects voltage with Γ = −1. Both pulses cancel at the load.
  const x = (u: number) => 14 + (w - 28) * u
  const s = (t * 0.53 + 0.34) % 2
  const pulse = (d: number) => 36 * Math.exp(-75 * d * d)
  const voltage = (u: number) => cy - pulse(u - s) + pulse(u + s - 2)
  for (const y of [cy - 43, cy + 43]) line(x(0), y, x(1), y, muted, 2)
  line(x(1), cy - 43, x(1), cy + 43, muted, 3)
  line(x(0), cy, x(1), cy, grid)
  const peak = s < 1 ? s : 2 - s
  const color = s < 1 ? blue : orange
  curve(80, u => [x(u), voltage(u)], color, 3)
  dot(x(peak), voltage(peak), 4, color)
}

const modulation: Preview = ({ w, cy, t, tiny, grid, teal, orange, line, curve }) => {
  const x = (u: number) => 11 + (w - 22) * u
  const envelope = (u: number) => 25 + 17 * Math.cos(tau * 1.5 * u - 1.7 * t)
  line(x(0), cy, x(1), cy, grid)
  for (const sign of [-1, 1]) curve(60, u => [x(u), cy + sign * envelope(u)], orange, 1.8)
  curve(180, u => [x(u), cy - envelope(u) * Math.cos(tau * (tiny ? 7 : 11) * u - 7 * t)], teal, 2.2)
}

const poles: Preview = ({ cx, cy, t, muted, grid, teal, orange, violet, ring, line, dot }) => {
  // A fixed natural frequency and changing damping rotate conjugate poles.
  const damping = 0.51 + 0.34 * Math.sin(1.2 * t)
  const x = cx - 39 * damping
  const imaginary = 39 * Math.sqrt(1 - damping * damping)
  const probe = cy - 42 * Math.cos(1.5 * t)
  ring(cx, cy, 39, grid, 1.4)
  line(cx - 49, cy, cx + 49, cy, muted, 1.5)
  line(cx, 12, cx, 108, muted, 1.5)
  for (const y of [cy - imaginary, cy + imaginary]) {
    line(x, y, cx, probe, violet, 1.4)
    line(x - 4, y - 4, x + 4, y + 4, orange, 3)
    line(x - 4, y + 4, x + 4, y - 4, orange, 3)
  }
  ring(cx - 20, cy, 5, teal, 2.6)
  dot(cx, probe, 3.7, violet)
}

const eye: Preview = ({ w, cx, cy, ctx, t, tiny, grid, teal, blue, orange, curve, line, dot }) => {
  // Overlay every three-symbol pattern with cosine interpolation and timing jitter.
  line(11, cy, w - 11, cy, grid)
  ctx.globalAlpha = 0.48
  for (let i = 0; i < (tiny ? 16 : 24); i++) {
    const middle = i & 2 ? 1 : -1
    const offset = 0.025 * Math.sin(t * 1.8 + i * 7.2)
    curve(52, u => {
      const v = u + offset - 0.5
      const end = i & (v < 0 ? 1 : 4) ? 1 : -1
      const signal = middle + (end - middle) * Math.sin(Math.PI * v) ** 2
      const noise = 3 * Math.sin(27 * u + i * 3.5 + 2 * t) + 2 * Math.cos(11 * u + i)
      return [11 + u * (w - 22), cy - 32 * signal + noise]
    }, middle > 0 ? teal : blue, 1.8)
  }
  ctx.globalAlpha = 1
  line(cx, cy - 25, cx, cy + 25, orange, 2.2)
  for (const dy of [-25, 25]) dot(cx, cy + dy, 3, orange)
}

const circuit: Preview = ({ w, cx, t, ink, teal, blue, orange, curve, line, ring, dot }) => {
  // Series resistor and shunt capacitor at ωRC = 1. Output lags by π/4.
  const left = 22, right = w - 22
  const phase = t * 3
  const output = (a: number) => Math.sin(a - Math.PI / 4) * Math.SQRT1_2
  line(left, 17, cx - 18, 17, ink, 2)
  curve(12, u => [cx - 18 + u * 36, 17 + 5 * Math.sin(3 * tau * u)], orange, 2.5)
  line(cx + 18, 17, right, 17, ink, 2)
  line(left, 17, left, 30, ink, 2)
  ring(left, 40, 10, ink, 2)
  curve(16, u => [left - 6 + 12 * u, 40 + 3.5 * Math.sin(tau * u)], blue, 1.6)
  line(left, 50, left, 63, ink, 2)
  line(left, 63, right, 63, ink, 2)
  line(right, 17, right, 36, ink, 2)
  line(right, 44, right, 63, ink, 2)
  for (const y of [36, 44]) line(right - 10, y, right + 10, y, teal, 3)
  dot(right, 17, 3.7, teal)
  const angle = (u: number) => phase + (u - 1) * tau * 1.6
  curve(72, u => [12 + u * (w - 24), 90 - 15 * Math.sin(angle(u))], blue, 2)
  curve(72, u => [12 + u * (w - 24), 90 - 15 * output(angle(u))], teal, 2.8)
  dot(w - 12, 90 - 15 * output(phase), 3.3, teal)
}

export const previews: Record<string, Preview> = {
  'rlc-resonance': resonance,
  'fft-spectrum': spectrum,
  'pid-tuner': pid,
  'constellation-plot': constellation,
  'smith-chart': smith,
  'inverse-kinematics': arm,
  'pll-lock-in': lock,
  'bode-plotter': bode,
  'transmission-line': reflection,
  'am-modulation': modulation,
  'pole-zero': poles,
  'eye-diagram': eye,
  'circuit-sim': circuit,
}
