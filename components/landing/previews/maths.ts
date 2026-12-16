import type { Preview } from './frame'

type Point = [number, number]
const tau = Math.PI * 2
const { sin, cos, exp, floor } = Math

/** Lazily sample the same path for every tile, independent of frame cadence. */
function cached<T>(make: () => T) {
  let value: T | undefined
  return () => value ??= make()
}

const pendulum = cached(() => {
  // Equal masses and equal rods. Integrate in angular coordinates at 240 Hz.
  let a = 2.12, b = .75, p = 0, q = 0
  return Array.from({ length: 2400 }, () => {
    for (let step = 0; step < 2; step++) {
      const s = sin(a - b), c = cos(a - b)
      const g = 18, denom = 2 - c * c
      const dp = (-2 * g * sin(a) - s * q * q + c * (g * sin(b) - s * p * p)) / denom
      const dq = -g * sin(b) + s * p * p - c * dp
      p += dp / 240
      q += dq / 240
      a += p / 240
      b += q / 240
    }
    const x = 24 * sin(a), y = 46 + 24 * cos(a)
    return { x, y, tipX: x + 24 * sin(b), tipY: y + 24 * cos(b) }
  })
})

const doublePendulum: Preview = ({ ctx, cx, t, curve, line, dot, ink, blue, orange, bg }) => {
  const path = pendulum()
  const n = 300 + floor(t * 120) % (path.length - 300)
  for (let j = 0; j < 6; j++) {
    ctx.globalAlpha = .12 + .14 * j
    curve(15, u => {
      const bob = path[n - 180 + j * 30 + Math.round(30 * u)]
      return [cx + bob.tipX, bob.tipY]
    }, orange, 2.6)
  }
  ctx.globalAlpha = 1
  const { x, y, tipX, tipY } = path[n]
  line(cx, 46, cx + x, y, ink, 2.8)
  line(cx + x, y, cx + tipX, tipY, ink, 2.8)
  dot(cx, 46, 4, ink)
  dot(cx, 46, 1.8, bg)
  dot(cx + x, y, 5.5, blue)
  dot(cx + tipX, tipY, 6.5, orange)
}

function raster(width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  return canvas.getContext('2d')!
}

function logistic(r: number, plot: (y: number) => void) {
  let y = .31
  for (let i = 0; i < 240; i++) {
    y = r * y * (1 - y)
    if (i >= 180) plot(1 - y)
  }
}

let bifurcation: CanvasRenderingContext2D | undefined
const logisticBifurcation: Preview = ({ ctx, w, t, line, dot, violet, orange }) => {
  if (!bifurcation || bifurcation.fillStyle !== violet) {
    const layer = bifurcation = raster(280, 200)
    layer.fillStyle = violet
    layer.globalAlpha = .47
    for (let i = 0; i < 280; i++) {
      logistic(2.7 + i / 280 * 1.3, y => layer.fillRect(i, y * 200 - 2, 2, 4))
    }
  }
  ctx.drawImage(bifurcation.canvas, 9, 10, w - 18, 100)
  const u = .51 + .45 * sin(t * 1.32)
  const x = 9 + u * (w - 18)
  line(x, 9, x, 111, orange, 1.6)
  const seen = new Set<number>()
  logistic(2.7 + u * 1.3, y => {
    const bin = Math.round(y * 18)
    if (!seen.has(bin)) dot(x, 10 + y * 100, 3.2, orange)
    seen.add(bin)
  })
}

// Lotka–Volterra in log coordinates. Close each orbit at its next upward crossing.
const orbits = cached(() => [.27, .55, .83].map(radius => {
  let x = radius, y = 0
  const points: Point[] = []
  do {
    points.push([exp(x), exp(y)])
    x += .025 * (1 - exp(y))
    y += .025 * (exp(x) - 1)
  } while (points.length < 400 && !(x > 0 && y >= 0 && points.at(-1)![1] < 1))
  return points
}))

const phasePortrait: Preview = ({ cx, t, curve, dot, blue, teal, orange, ink }) => {
  orbits().forEach((path, i) => {
    const color = [orange, teal, blue][i]
    const at = (u: number): Point => {
      const [x, y] = path[floor(u * path.length) % path.length]
      return [cx + 48 * (x - 1.3), 60 - 48 * (y - 1.3)]
    }
    curve(90, at, color, 2.1)
    dot(...at(t / (2.8 + .38 * i) + i / 3), 4.4, color)
  })
  dot(cx - 14.4, 74.4, 3.2, ink)
}

const conformalGrid: Preview = ({ cx, cy, t, ring, curve, tiny, blue, teal, ink }) => {
  // The Möbius map (z - a) / (1 - az) bends the grid but preserves right angles.
  const a = .48 * sin(t * 1.2 + .43)
  const count = tiny ? 3 : 4
  for (let j = 1 - count; j < count; j++) {
    const v = j / count
    for (const vertical of [true, false]) {
      curve(32, u => {
        const z = (2 * u - 1) * Math.sqrt(1 - v * v)
        const [x, y] = vertical ? [v, z] : [z, v]
        const d = (1 - a * x) ** 2 + (a * y) ** 2
        return [cx + 50 * ((x - a) * (1 - a * x) - a * y * y) / d, cy + 50 * y * (1 - a * a) / d]
      }, vertical ? blue : teal, j === 0 ? 2.8 : 1.6)
    }
  }
  ring(cx, cy, 50, ink, 2)
}

const walks = cached(() => {
  let seed = 43
  return Array.from({ length: 6 }, () => {
    let y = 0
    return Array.from({ length: 65 }, (_, i) => {
      seed = Math.imul(1664525, seed) + 1013904223 >>> 0
      if (i > 0) y += (seed / 2 ** 32 - .5) * 10
      return y
    })
  })
})

const randomWalk: Preview = ({ ctx, w, cy, t, tiny, curve, dot, blue, orange, teal, ink }) => {
  const paths = walks()
  const n = 49 + 15 * sin(.82 * t + .14)
  for (let i = 0; i < (tiny ? 4 : 6); i++) {
    const path = paths[i]
    const at = (u: number): Point => {
      const p = u * n, j = floor(p)
      const y = path[j] + (p - j) * ((path[j + 1] ?? path[j]) - path[j])
      return [10 + p * (w - 20) / 64, cy + y]
    }
    const color = [blue, orange, teal][i % 3]
    ctx.globalAlpha = .2
    curve(64, u => [10 + u * (w - 20), cy + path[Math.round(u * 64)]], color)
    ctx.globalAlpha = 1
    curve(Math.ceil(n), at, color, 2)
    dot(...at(1), 3.3, color)
  }
  dot(10, cy, 3.6, ink)
}

const fourierSeries: Preview = ({ w, cy, t, line, ring, curve, dot, teal, blue, ink, orange, muted }) => {
  const phase = t * 2.2
  const amplitude = 21
  let x = 42, y = cy
  for (const k of [1, 3, 5]) {
    const r = amplitude / k
    const nx = x + r * cos(k * phase), ny = y - r * sin(k * phase)
    ring(x, y, r, k === 1 ? teal : blue, 2)
    line(x, y, nx, ny, ink, 2)
    dot(x, y, 2.6, ink)
    x = nx
    y = ny
  }
  line(x, y, 78, y, muted)
  curve(90, u => {
    const p = phase - tau * u
    return [78 + (w - 86) * u, cy - amplitude * (sin(p) + sin(3 * p) / 3 + sin(5 * p) / 5)]
  }, blue, 2.8)
  dot(x, y, 3.8, orange)
  dot(78, y, 3.4, orange)
}

const butterfly = cached(() => {
  let x = 1, y = 1, z = 1
  const path: Point[] = []
  for (let i = 0; i < 4400; i++) {
    // Midpoint integration of the Lorenz system, projected onto its x-z plane.
    const mx = x + .005 * 10 * (y - x)
    const my = y + .005 * (x * (28 - z) - y)
    const mz = z + .005 * (x * y - 8 * z / 3)
    x += .01 * 10 * (my - mx)
    y += .01 * (mx * (28 - mz) - my)
    z += .01 * (mx * my - 8 * mz / 3)
    if (i >= 1600) path.push([x, z])
  }
  return path
})

const lorenzAttractor: Preview = ({ ctx, t, cx, tiny, curve, dot, blue, orange }) => {
  const path = butterfly()
  const n = 160 + floor(t * 62) % (path.length - 160)
  const at = (i: number): Point => {
    const [x, z] = path[i]
    return [cx + x * (tiny ? 2.7 : 3.4), 114 - z * 2.15]
  }
  ctx.globalAlpha = .58
  curve(640, u => at(Math.round(u * 1280)), blue, 1.3)
  ctx.globalAlpha = 1
  curve(70, u => at(n - 140 + Math.round(140 * u)), orange, 2.7)
  dot(...at(n), 4.2, orange)
}

// A low resolution Gray–Scott simulation with a five-point periodic Laplacian.
// Keep concentration snapshots, so a second preview never advances the first.
const side = 44
const chemistry = cached(() => {
  const size = side * side
  const field = () => new Float32Array(size)
  let u = field().fill(1), v = field(), nextU = field(), nextV = field()
  const frames: Float32Array[] = []
  for (const [x, y] of [[8, 11], [19, 32], [33, 8], [35, 29], [17, 20]]) {
    for (let i = -2; i <= 2; i++) {
      const start = (y + i) * side + x - 2
      u.fill(.25, start, start + 5)
      v.fill(.5, start, start + 5)
    }
  }
  return (index: number) => {
    while (frames.length <= index) {
      const steps = frames.length === 0 ? 80 : 8
      for (let n = 0; n < steps; n++) {
        for (let i = 0; i < size; i++) {
          const left = i % side === 0 ? i + side - 1 : i - 1
          const right = i % side === side - 1 ? i - side + 1 : i + 1
          const up = (i + size - side) % size, down = (i + side) % size
          const lapU = u[left] + u[right] + u[up] + u[down] - 4 * u[i]
          const lapV = v[left] + v[right] + v[up] + v[down] - 4 * v[i]
          const rate = u[i] * v[i] * v[i]
          nextU[i] = u[i] + .16 * lapU - rate + .029 * (1 - u[i])
          nextV[i] = v[i] + .08 * lapV + rate - .086 * v[i]
        }
        ;[u, nextU] = [nextU, u]
        ;[v, nextV] = [nextV, v]
      }
      frames.push(v.slice())
    }
    return frames[index]
  }
})

const culture = cached(() => ({ layer: raster(side, side), frame: -1, bg: '' }))
const reactionDiffusion: Preview = ({ ctx, t, cx, cy, bg, teal, violet, orange }) => {
  const tile = culture()
  const frame = floor(t * 15) % 120
  if (frame !== tile.frame || bg !== tile.bg) {
    const field = chemistry()(frame)
    const colors = [bg, teal, violet, orange]
    for (let i = 0; i < field.length; i++) {
      const v = field[i]
      tile.layer.fillStyle = colors[v < .08 ? 0 : v < .17 ? 1 : v < .29 ? 2 : 3]
      tile.layer.fillRect(i % side, floor(i / side), 1, 1)
    }
    tile.frame = frame
    tile.bg = bg
  }
  ctx.beginPath()
  ctx.arc(cx, cy, 52, 0, tau)
  ctx.clip()
  ctx.drawImage(tile.layer.canvas, cx - 52, cy - 52, 104, 104)
}

let fractal: { ink: string; canvas: HTMLCanvasElement } | undefined
const mandelbrotJulia: Preview = ({ ctx, cx, cy, t, ink, teal, violet, blue, orange }) => {
  if (fractal?.ink !== ink) {
    const layer = raster(196, 160)
    const bands = [blue, violet, teal, orange]
    for (let j = 0; j < 160; j++) {
      for (let i = 0; i < 196; i++) {
        const re = (i - 98) / 74 - .77, im = (j - 80) / 74
        let x = 0, y = 0, n = 0
        while (x * x + y * y < 4 && n < 60) {
          const nx = x * x - y * y + re
          y = 2 * x * y + im
          x = nx
          n++
        }
        if (n < 5) continue
        layer.fillStyle = n === 60 ? ink : bands[floor(Math.sqrt(n - 5)) % 4]
        layer.fillRect(i, j, 1, 1)
      }
    }
    fractal = { ink, canvas: layer.canvas }
  }
  const scale = .53 + .04 * sin(1.6 * t)
  ctx.translate(cx, cy)
  ctx.rotate(.15 * sin(t))
  ctx.scale(scale, scale)
  ctx.drawImage(fractal.canvas, -98, -80)
}

const selfAttention: Preview = ({ ctx, w, cy, t, line, curve, dot, ring, blue, violet, orange, ink, bg }) => {
  const x = (i: number) => 14 + i * (w - 28) / 5
  const query = floor(t / 1.28) % 6
  for (const head of [-1, 1]) {
    const color = head < 0 ? violet : blue
    const scores = Array.from({ length: 6 }, (_, i) => exp(head * sin(i + t * 1.6)))
    const total = scores.reduce((a, b) => a + b)
    scores.forEach((score, i) => {
      if (i === query) return
      const strength = score / total
      const height = head * (12 + 7 * Math.abs(query - i))
      const arc = (u: number): Point => [x(query) * (1 - u) + x(i) * u, cy + 4 * u * (1 - u) * height]
      ctx.globalAlpha = .3 + 1.7 * strength
      curve(20, arc, color, 1.1 + 6 * strength)
      ctx.globalAlpha = 1
      dot(...arc((t * .84 + i * .27) % 1), 2 + 5 * strength, color)
    })
  }
  line(x(0), cy, x(5), cy, ink)
  for (let i = 0; i < 6; i++) {
    dot(x(i), cy, 6, bg)
    dot(x(i), cy, i === query ? 6 : 4.1, i === query ? orange : ink)
  }
  ring(x(query), cy, 9, orange, 2)
}

const gradientDescent: Preview = ({ ctx, cx, cy, t, line, dot, ring, curve, muted, blue, orange, ink }) => {
  // f = (x² + 4y²)/2. Compare plain gradient descent and momentum.
  ctx.translate(cx, cy)
  ctx.rotate(-.55)
  ctx.globalAlpha = .55
  for (const r of [13, 26, 39, 52]) {
    curve(56, u => [r * cos(tau * u), r * .5 * sin(tau * u)], muted, 1.4)
  }
  ctx.globalAlpha = 1
  ring(0, 0, 4, ink, 2)
  const step = (t * 2.35 + 1.8) % 10
  for (const beta of [0, .72]) {
    const color = beta ? blue : orange
    let x = -37, y = -19, dx = 0, dy = 0
    for (let n = 0; n < step; n++) {
      dx = beta * dx - .43 * x
      dy = beta * dy - .43 * 4 * y
      const f = Math.min(1, step - n)
      line(x, y, x + f * dx, y + f * dy, color, 2.3)
      x += f * dx
      y += f * dy
    }
    dot(x, y, 4.2, color)
  }
  dot(-37, -19, 3.4, ink)
}

const pathfinding: Preview = ({ ctx, w, t, dot, line, orange, ink, blue, teal, grid }) => {
  const cell = (w - 22) / 9
  const x = (i: number) => 11 + cell * (i + .5)
  const y = (j: number) => 12 + 12 * j
  for (let i = 0; i < 9; i++) {
    for (let j = 0; j < 9; j++) {
      const wall = (i === 2 || i === 6) ? j > 2 : i === 4 && j < 6
      ctx.fillStyle = wall ? ink : grid
      ctx.fillRect(x(i) - .4 * cell, y(j) - 4.8, .8 * cell, 9.6)
    }
  }
  // A shortest four-connected path through three alternating walls.
  const path = [[0, 6], [1, 6], [1, 2], [3, 2], [3, 6], [5, 6], [5, 2], [8, 2]]
  let remaining = (t * 5.5 + 3) % 20
  for (let i = 1; i < path.length; i++) {
    const [a, b] = path[i - 1], [c, d] = path[i]
    const length = Math.abs(c - a) + Math.abs(d - b)
    line(x(a), y(b), x(c), y(d), blue, 3.8)
    if (remaining >= 0 && remaining < length) {
      const f = remaining / length
      dot(x(a + f * (c - a)), y(b + f * (d - b)), 5, orange)
    }
    remaining -= length
  }
  dot(x(0), y(6), 5, teal)
  dot(x(8), y(2), 5, orange)
}

const clusters = cached(() => {
  const samples: Point[] = []
  for (const [x, y] of [[-29, 15], [0, -28], [28, 18]]) {
    for (let i = 1; i <= 13; i++) {
      const r = 5.6 * Math.sqrt(i)
      samples.push([x + r * cos(2.4 * i), y + r * sin(2.4 * i)])
    }
  }
  let centers: Point[] = [[-44, -24], [-13, -40], [6, 42]]
  return Array.from({ length: 4 }, () => {
    const start = centers
    const sums = centers.map(() => [0, 0, 0])
    const labels = samples.map(([x, y]) => {
      const d = start.map(([a, b]) => (x - a) ** 2 + (y - b) ** 2)
      const group = d.indexOf(Math.min(...d))
      sums[group][0] += x
      sums[group][1] += y
      sums[group][2]++
      return group
    })
    centers = sums.map(([x, y, count]) => [x / count, y / count])
    return { start, end: centers, samples, labels }
  })
})

const kMeans: Preview = ({ ctx, cx, cy, t, line, dot, ring, violet, teal, orange, bg }) => {
  const stages = clusters()
  const step = (t * 1.25 + .2) % stages.length
  const { start, end, samples, labels } = stages[floor(step)]
  const f = .5 - .5 * cos(Math.PI * (step % 1))
  const colors = [violet, teal, orange]
  ctx.translate(cx, cy)
  const centers = start.map(([x, y], i): Point => [x + f * (end[i][0] - x), y + f * (end[i][1] - y)])
  samples.forEach(([x, y], i) => {
    const c = labels[i]
    ctx.globalAlpha = .28
    line(x, y, ...centers[c], colors[c], 1)
    ctx.globalAlpha = 1
    dot(x, y, 2.75, colors[c])
  })
  centers.forEach(([x, y], i) => {
    const r = 5.8 + 1.4 * sin(f * Math.PI)
    dot(x, y, r, bg)
    ring(x, y, r, colors[i], 2.6)
    dot(x, y, 2.5, colors[i])
  })
}

const neuralBoundary: Preview = ({ ctx, cx, cy, t, tiny, curve, dot, blue, orange, ink }) => {
  // A tanh hidden unit bends a linear decision boundary between two half moons.
  const gain = 27 + 12 * sin(t * 1.5 - .85)
  const extent = tiny ? 50 : 51
  const boundary = (u: number): Point => {
    const x = (2 * u - 1) * extent
    return [cx + x, cy + gain * Math.tanh(x / 12) - 1.25 * x]
  }
  for (const sign of [-1, 1]) {
    const color = sign === 1 ? blue : orange
    ctx.beginPath()
    ctx.moveTo(cx - extent, cy - sign * 49)
    for (let j = 0; j <= 50; j++) ctx.lineTo(...boundary(j / 50))
    ctx.lineTo(cx + extent, cy - sign * 49)
    ctx.fillStyle = color
    ctx.globalAlpha = .13
    ctx.fill()
    ctx.globalAlpha = 1
    for (let j = 0; j < 15; j++) {
      const a = Math.PI * j / 14, r = 29 + 2.8 * sin(5 * j)
      dot(cx + sign * (r * cos(a) - 14), cy + sign * (7 - r * sin(a)), 2.9, color)
    }
  }
  curve(50, boundary, ink, 2.7)
}

export const previews: Record<string, Preview> = {
  'double-pendulum': doublePendulum,
  'logistic-bifurcation': logisticBifurcation,
  'phase-portrait': phasePortrait,
  'conformal-grid': conformalGrid,
  'random-walk': randomWalk,
  'fourier-series': fourierSeries,
  'lorenz-attractor': lorenzAttractor,
  'reaction-diffusion': reactionDiffusion,
  'mandelbrot-julia': mandelbrotJulia,
  'self-attention': selfAttention,
  'gradient-descent': gradientDescent,
  pathfinding,
  'k-means': kMeans,
  'neural-boundary': neuralBoundary,
}
