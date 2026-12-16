import { STUDY_REGISTRY } from './model'
import { range, tau } from './primitives'

export type Vec3 = readonly [number, number, number]
type Ink = 'tissue' | 'detail' | 'vein' | 'light'
type Part = { points: Vec3[]; ink: Ink; width: number; opacity: number }
type Surface = (u: number, v: number) => Vec3
type Curve = (t: number) => Vec3
const { cos, sin, PI, sqrt, abs } = Math
const rad = PI / 180
const round = (x: number) => Math.round(x * 100) / 100
const add = ([x, y, z]: Vec3, [a, b, c]: Vec3): Vec3 => [x + a, y + b, z + c]
const times = ([x, y, z]: Vec3, k: number): Vec3 => [x * k, y * k, z * k]
const cross = ([x, y, z]: Vec3, [a, b, c]: Vec3): Vec3 => [y * c - z * b, z * a - x * c, x * b - y * a]
const unit = (p: Vec3) => times(p, 1 / (Math.hypot(...p) || 1))
const circle = (a: number, r: number, z = 0): Vec3 => [cos(a) * r, sin(a) * r, z]
const sphere = (a: number, b: number): Vec3 => [cos(a) * cos(b), sin(b), sin(a) * cos(b)]
export const spatialIds = [
  'jellyfish-bell',
  'double-helix',
  'mitochondrial-folds',
  'animal-cell',
  'chloroplast-stacks',
  'leaf-venation',
  'fern-frond',
  'diatom-valve',
  'neuron-arbour',
  'bronchial-tree',
  'iris-fibres',
  'retinal-vessels',
  'cochlear-spiral',
  'renal-section',
  'muscle-belly',
  'long-bone',
  'meridian-cage',
  'orbital-winding',
  'twisted-band',
  'throat-surface',
] as const
export type SpatialId = (typeof spatialIds)[number]
export interface View {
  yaw: number
  pitch: number
  roll: number
  zoom: number
  x: number
  y: number
}
export const homeView: View = { yaw: 22, pitch: -16, roll: 0, zoom: 1, x: 0, y: 0 }
export function rotate([x, y, z]: Vec3, v: View): Vec3 {
  const a = v.yaw * rad,
    b = v.pitch * rad,
    c = v.roll * rad
  const u = x * cos(a) + z * sin(a),
    w = z * cos(a) - x * sin(a),
    t = y * cos(b) - w * sin(b)
  return [u * cos(c) - t * sin(c), u * sin(c) + t * cos(c), y * sin(b) + w * cos(b)]
}

// Width zero denotes a surface, one point a sphere and two points a round strand.
// Split curves at the sample boundaries so the rear portions can pass behind other parts.
export function spatialModel(id: SpatialId) {
  const parts: Part[] = []
  function dot(p: Vec3, width: number, ink: Ink = 'vein', opacity = 1) {
    parts.push({ points: [p], width, ink, opacity })
  }
  function segment(a: Vec3, b: Vec3, width = 1, ink: Ink = 'detail', opacity = 1) {
    parts.push({ points: [a, b], width, ink, opacity })
  }
  function thread(fn: Curve, n: number, w: number, ink: Ink = 'detail', fade = false, opacity = 1) {
    let p = fn(0)
    for (let i = 1; i <= n; i++) {
      const q = fn(i / n)
      segment(p, q, fade ? w * (1 - (0.86 * (i - 1)) / n) : w, ink, opacity)
      p = q
    }
  }
  function surface(fn: Surface, cols: number, rows: number, ink: Ink = 'tissue', opacity = 0.58) {
    const grid = range(rows + 1).map((j) => range(cols + 1).map((i) => fn(i / cols, j / rows)))
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < cols; i++)
        parts.push({
          points: [grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]],
          ink,
          width: 0,
          opacity,
        })
  }
  function shell(c: Vec3, rx: number, ry: number, rz: number, ink: Ink, opacity: number) {
    surface(
      (u, v) => {
        const [x, y, z] = sphere(tau * u, PI * (v - 0.5))
        return add(c, [rx * x, ry * y, rz * z])
      },
      26,
      14,
      ink,
      opacity,
    )
  }
  function branches(p: Vec3, angle: number, l: number, d: number, seed: number, w: number) {
    const z = sin(seed * 1.7) * l * 0.49
    const path = (t: number): Vec3 =>
      add(p, [
        t * l * cos(angle) + 2 * sin(t * PI) * cos(seed),
        t * l * sin(angle) + 1.6 * sin(t * PI) * sin(seed),
        z * t,
      ])
    thread(path, 5, w, d > 1 ? 'vein' : 'detail', false, 0.92)
    if (d === 0) {
      dot(path(1), 0.95, 'vein')
      return
    }
    for (const s of [-1, 1])
      branches(
        path(1),
        angle + s * (0.53 + 0.19 * sin(seed + s)),
        l * (0.69 + 0.05 * cos(seed + s)),
        d - 1,
        seed * 2 + s * 0.81,
        w * 0.67,
      )
  }
  switch (id) {
    case 'jellyfish-bell': {
      const bell = (u: number, v: number): Vec3 => {
        const a = u * tau,
          b = (v * PI) / 2,
          r = (77 + 2.4 * cos(16 * a) * v ** 6) * sin(b)
        return [r * cos(a), -16 - 77 * cos(b) + 4 * cos(16 * a) * v ** 5, r * sin(a)]
      }
      surface(bell, 48, 14, 'tissue', 0.38)
      thread((t) => bell(t, 1), 128, 1.55, 'detail')
      for (const i of range(16)) {
        thread((t) => bell(i / 16, t), 15, 1.2, 'light', false, 0.75)
        const [x, y, z] = bell(i / 16, 1)
        thread(
          (t) => [
            x * (1 - 0.38 * t) + 15 * sin(7 * t + i) * t,
            y + (91 + 17 * cos(i * 3)) * t,
            z * (1 - 0.5 * t) + 10 * sin(t * 9) * t,
          ],
          32,
          1.8,
          'detail',
          true,
        )
      }
      for (const i of range(4)) {
        const a = (tau * i) / 4
        const p = (t: number): Vec3 => [
          24 * cos(a) + 11 * sin(8 * t + a),
          -36 + 137 * t,
          24 * sin(a) + 12 * cos(8 * t + a),
        ]
        surface(
          (u, v) =>
            add(p(v), times(circle(a + v * 19, 1), (u - 0.5) * 23 * (1 - 0.45 * v) * (1 + 0.21 * sin(v * 54)))),
          3,
          38,
          'vein',
          0.6,
        )
        thread(p, 28, 2.8, 'light', true)
        thread(
          (t) => [24 * cos(a) + 12 * cos(t * tau), -48 + 4 * sin(t * tau), 24 * sin(a) + 12 * sin(t * tau)],
          24,
          3,
          'vein',
        )
      }
      break
    }
    case 'double-helix': {
      const strand = (t: number, s: number): Vec3 => [
        195 * (t - 0.5),
        s * 43 * cos(t * tau * 2.7) + 8 * sin(t * tau),
        s * 43 * sin(t * tau * 2.7),
      ]
      for (const s of [-1, 1]) {
        thread((t) => strand(t, s), 128, 6, s > 0 ? 'detail' : 'vein')
        for (const i of range(33)) {
          const t = i / 32,
            p = strand(t, s)
          dot(p, 3.6, s > 0 ? 'detail' : 'vein')
          segment(p, [p[0], 8 * sin(t * tau), 0], 2.9, s > 0 ? 'vein' : 'tissue')
        }
      }
      break
    }
    case 'mitochondrial-folds': {
      const warp = ([x, y, z]: Vec3): Vec3 => [101 * x, 50 * y + 29 * x * x - 18 - 13 * x, 49 * z]
      const body = (u: number, v: number) => warp(sphere(tau * u, PI * (v - 0.5)))
      surface(body, 36, 24, 'tissue', 0.27)
      for (const i of range(11)) {
        const x = (i - 5) * 0.16,
          h = sqrt(1 - x * x),
          s = i % 2 ? 1 : -1
        const fold = (u: number, v: number) =>
          warp([
            x + 0.045 * cos(v * PI) + 0.035 * sin(6 * u + i),
            s * h * (0.93 - 1.55 * sin(v * PI)) * sin(PI * u),
            h * 0.89 * cos(PI * u),
          ])
        surface(fold, 10, 8, 'vein', 0.68)
        thread((t) => fold(0.52, t), 18, 1.2, 'detail')
      }
      for (const i of range(6)) thread((t) => body((0.5 * i) / 6 + 0.5, t), 36, 0.65, 'light', false, 0.65)
      break
    }
    case 'animal-cell': {
      surface(
        (u, v) => {
          const [x, y, z] = sphere(tau * u, (v - 0.5) * PI),
            r = 87 + 7 * sin(x * 5 + y * 4) * cos(z * 6)
          return [r * x * 1.11, r * y, r * z * 0.93]
        },
        36,
        20,
        'tissue',
        0.2,
      )
      dot([-17, -4, 0], 35, 'vein', 0.8)
      dot([-18, -7, 28], 11, 'detail')
      for (const i of range(7)) {
        thread(
          (t) => [29 + 6 * i + 6 * sin(t * 9 + i * 0.65), 101 * (t - 0.5), 23 * cos(t * 7 + i * 0.5)],
          24,
          3.3,
          'vein',
        )
      }
      for (const i of range(8)) {
        const a = (tau * i) / 8
        thread(
          (t) => [
            58 * cos(a + 0.47 * t) + 3 * sin(t * 9),
            60 * sin(a + 0.47 * t),
            36 * cos(a * 3) + 4 * sin(5 * t),
          ],
          10,
          8,
          'detail',
        )
      }
      for (const i of range(74))
        dot(times(sphere(i * 2.4, Math.asin((2 * i) / 74 - 1)), 76), 1.5 + 0.75 * sin(i), 'vein')
      break
    }
    case 'chloroplast-stacks': {
      shell([0, 0, 0], 107, 63, 62, 'tissue', 0.24)
      for (const i of range(7)) {
        const x = (i - 3) * 26,
          y = 13 * sin(i * 3.8),
          z = 24 * sin(i * 1.4)
        for (const j of range(6)) {
          const pos: Vec3 = [x, y + j * 6 - 15, z]
          thread((t) => add(pos, [12 * cos(t * tau), 0, 14 * sin(t * tau)]), 18, 3.8, j % 2 ? 'vein' : 'detail')
          segment(add(pos, [-10, 0, 0]), add(pos, [10, 0, 0]), 5, 'tissue')
        }
        if (i) segment([x - 26, 13 * sin((i - 1) * 3.8), 24 * sin((i - 1) * 1.4)], [x, y, z], 2.8, 'detail')
      }
      break
    }
    case 'leaf-venation': {
      const leaf = (u: number, t: number): Vec3 => [
        (u - 0.5) * 125 * sin(t * PI) + 32 * t - 18,
        88 - 185 * t + 18 * (u - 0.5) * sin(PI * t),
        28 * cos(t * PI) + abs(u - 0.5) * 39 * sin(t * PI) + 3 * sin(16 * t) * sin(PI * t),
      ]
      surface(leaf, 14, 36, 'tissue', 0.76)
      thread((t) => leaf(0.5, t), 42, 3.2, 'detail', true)
      for (const s of [0, 1]) {
        thread((t) => leaf(s, t), 48, 1.2, 'detail')
        for (const i of range(13))
          thread((t) => leaf(0.5 + (s - 0.5) * t, (i + 0.5) / 15 + 0.12 * t * (2 - t)), 12, 1.3, 'vein', true)
      }
      break
    }
    case 'fern-frond': {
      const stem = (t: number): Vec3 => [56 * t * t - 29, 96 - 192 * t, 24 * sin(PI * t)]
      thread(stem, 40, 3, 'detail', true)
      for (const i of range(15))
        for (const s of [-1, 1]) {
          const t = (i + 0.7 + 0.21 * s) / 16,
            l = 77 * (1 - t) ** 0.76 + 8
          const blade = (u: number, v: number) =>
            add(stem(t), [
              s * l * v,
              -l * 0.41 * v + (u - 0.5) * 12 * sin(v * PI) * (1 + 0.24 * sin(41 * v)),
              l * 0.25 * sin(v * 4 + i * 0.21) * v + 4 * u,
            ])
          surface(blade, 2, 24, i % 3 ? 'tissue' : 'vein', 0.94)
          thread((v) => blade(0.5, v), 12, 1.2, 'detail', true)
        }
      break
    }
    case 'diatom-valve': {
      for (const s of [-1, 1]) {
        const disk = (u: number, v: number): Vec3 => circle(tau * u, 95 * v, s * (14 + 18 * (1 - v * v)))
        surface(disk, 42, 8, 'tissue', 0.43)
        for (const i of range(24)) {
          thread((t) => disk(i / 24, t), 9, 1.1)
          for (const j of range(6)) dot(disk((i + 0.5) / 24, 0.24 + j * 0.13), 1.1 + 0.4 * j, 'vein')
        }
        thread((t) => disk(t, 1), 72, 2, 'detail')
      }
      for (const i of range(72))
        segment(circle((i * tau) / 72, 95, 14), circle((i * tau) / 72, 95, -14), 1.2, 'detail')
      break
    }
    case 'neuron-arbour': {
      dot([-37, 0, 0], 20, 'vein')
      dot([-38, 0, 16], 7, 'detail')
      for (const i of range(7)) branches([-37, 0, 0], 0.91 + i * 0.75, 30, 3, i * 0.8, 4)
      const axon = (t: number): Vec3 => [-30 + 111 * t, 8 * sin(t * 6.7), 14 * sin(5 * t)]
      thread(axon, 36, 3, 'vein')
      for (const i of range(5)) thread((t) => axon(0.17 + i * 0.16 + 0.12 * t), 7, 9, 'tissue')
      branches(axon(1), 0, 14, 2, 7, 2)
      break
    }
    case 'bronchial-tree': {
      thread((t) => [0, -95 + 59 * t, 0], 12, 11, 'detail')
      for (const i of range(9)) thread((t) => [6 * cos(t * tau), -92 + i * 6, 6 * sin(t * tau)], 12, 1, 'light')
      for (const s of [-1, 1]) {
        surface(
          (u, v) => {
            const [x, y, z] = sphere(tau * u, PI * (v - 0.5))
            return [s * (48 + 41 * x + 11 * y), 15 + 77 * y, 40 * z]
          },
          24,
          14,
          'tissue',
          0.24,
        )
        segment([0, -36, 0], [s * 42, 0, 0], 7, 'detail')
        branches([s * 42, 0, 0], PI / 2 - s * 0.34, 25, 4, 4 + s, 4)
        branches([s * 42, 0, 0], -PI / 2 + s * 0.22, 18, 3, 8 + s, 3)
      }
      break
    }
    case 'iris-fibres': {
      const lens = (a: number, t: number) =>
        circle(a, 28 + 63 * t, 13 * cos(t * PI * 0.5) + 3 * sin(7 * a) * sin(PI * t))
      surface((u, v) => lens(tau * u, v), 48, 12, 'tissue', 0.89)
      for (const i of range(94))
        thread(
          (t) => lens((tau * i) / 94 + 0.034 * sin(t * 11 + i), t),
          12,
          1.1,
          i % 4 ? 'detail' : 'vein',
          false,
          0.84,
        )
      thread((t) => lens(t * tau, 0), 64, 4)
      break
    }
    case 'retinal-vessels': {
      const bowl = (x: number, y: number): Vec3 => [x, y, 0.005 * (x * x + y * y) - 28]
      surface((u, v) => bowl(100 * v * cos(u * tau), 100 * v * sin(u * tau)), 40, 12, 'tissue', 0.46)
      const vessel = (x: number, y: number, a: number, l: number, d: number) => {
        thread(
          (t) => bowl(x + t * l * cos(a), y + t * l * sin(a) + sin(t * PI) * 2),
          6,
          Math.max(0.78, d * 0.78),
          'vein',
        )
        if (d > 0) for (const s of [-1, 1]) vessel(x + l * cos(a), y + l * sin(a), a + 0.57 * s, l * 0.65, d - 1)
      }
      for (const s of [-1, 1]) {
        vessel(21, 0, s * 2.46, 39, 4)
        vessel(21, 0, s * 1.12, 27, 3)
      }
      dot(bowl(21, 0), 9, 'light')
      break
    }
    case 'cochlear-spiral': {
      const coil = (t: number, a: number): Vec3 => {
        const theta = t * 5 * PI,
          r = 13 + t * 80,
          w = 7 + t * 7
        return circle(theta, r + w * cos(a), 32 - 59 * t + w * sin(a))
      }
      surface((u, v) => coil(u, tau * v), 144, 12, 'tissue', 0.81)
      for (const a of [0, PI / 2, PI, PI * 1.5]) thread((t) => coil(t, a), 180, 1, 'vein')
      for (const i of range(24)) thread((t) => coil(i / 23, t * tau), 14, 0.82, 'detail')
      break
    }
    case 'renal-section': {
      surface(
        (u, v) => {
          const [x, y, z] = sphere(u * tau, PI * (v - 0.5))
          return [x * 65 + 19 * y * y - 15 * Math.exp(-16 * y * y) * Math.max(x, 0), 86 * y, z * 43]
        },
        40,
        24,
        'tissue',
        0.32,
      )
      for (const i of range(9)) {
        const a = 1.07 + i * 0.52
        const tip: Vec3 = [5 + 22 * cos(a), 30 * sin(a), 0]
        surface(
          (u, v) =>
            add(tip, [
              v * (32 * cos(a) + 13 * sin(a) * cos(tau * u)),
              v * (37 * sin(a) - 14 * cos(a) * cos(tau * u)),
              v * 17 * sin(tau * u),
            ]),
          16,
          4,
          'vein',
          0.77,
        )
        segment(tip, [23, 0, 0], 3, 'light')
      }
      thread((t) => [23 + 64 * (1 - Math.exp(-5 * t)), 98 * t * t, 8 * sin(PI * t)], 30, 7, 'vein', true)
      break
    }
    case 'muscle-belly': {
      const bundle = (u: number, v: number): Vec3 => {
        const r = 5 + 42 * sin(PI * v) ** 1.6
        return [212 * v - 106, r * cos(u * tau + 0.5 * v), 0.72 * r * sin(u * tau + 0.5 * v)]
      }
      surface(bundle, 28, 26, 'vein', 0.75)
      for (const i of range(28)) thread((t) => bundle(i / 28, t), 30, 1.7, i % 4 ? 'tissue' : 'light')
      for (const s of [-1, 1]) segment([s * 93, 0, 0], [s * 117, 0, 0], 10, 'light')
      break
    }
    case 'long-bone': {
      const cortex = (u: number, t: number): Vec3 => {
        const y = 2 * t - 1,
          a = u * tau
        const r = sqrt(1 - y * y) * (16 + 38 * abs(y) ** 3 + 27 * Math.exp(-110 * (abs(y) - 0.82) ** 2))
        return [r * cos(a), y * 104 + 5 * cos(2 * a) * y ** 5, r * 0.81 * sin(a)]
      }
      surface(cortex, 28, 44, 'tissue', 0.43)
      segment([0, -57, 0], [0, 57, 0], 16, 'vein', 0.68)
      for (const s of [-1, 1])
        for (const i of range(29)) {
          const a = (tau * i) / 29
          segment(
            [15 * cos(a), s * 59, 13 * sin(a)],
            [26 * cos(a + 2), s * 86, 21 * sin(a + 2)],
            1.25,
            'detail',
            0.68,
          )
        }
      break
    }

    case 'meridian-cage': {
      for (const i of range(12)) thread((t) => times(sphere((i * PI) / 12, t * tau), 91), 48, 1.2)
      for (const i of range(13))
        thread((t) => times(sphere(t * tau, ((i - 6) * PI) / 14), 91), 48, 1.4, i === 6 ? 'vein' : 'detail')
      break
    }
    case 'orbital-winding': {
      const torus = (a: number, b: number) => circle(a, 73 + 25 * cos(b), 25 * sin(b))
      surface((u, v) => torus(u * tau, v * tau), 40, 14, 'tissue', 0.27)
      thread((t) => torus(t * tau, t * tau * 19), 520, 2.4, 'detail')
      break
    }
    case 'twisted-band': {
      const band = (u: number, v: number) =>
        circle(u * tau, 73 + 26 * cos(3 * PI * u) * (2 * v - 1), 26 * sin(3 * PI * u) * (2 * v - 1))
      surface(band, 80, 8, 'tissue', 0.74)
      for (const v of [0, 0.5, 1]) thread((t) => band(t, v), 128, 1.55, v === 0.5 ? 'vein' : 'detail')
      break
    }
    case 'throat-surface': {
      const rule = (a: number, t: number, s: number): Vec3 => [
        29 * cos(a) - s * 65 * t * sin(a),
        73 * t,
        29 * sin(a) + s * 65 * t * cos(a),
      ]
      for (const s of [-1, 1])
        for (const i of range(28))
          thread((t) => rule((i * tau) / 28, 2 * t - 1, s), 14, 1.25, s === 1 ? 'detail' : 'vein')
      for (const t of [-1, 1]) thread((u) => rule(tau * u, t, 1), 64, 2)
      break
    }
    default:
      throw new Error('Unknown spatial study')
  }
  return parts
}

function palette(id: SpatialId, dark: boolean): Record<Ink, string> {
  const tags = STUDY_REGISTRY.get(id)!.tags
  const green = tags.includes('botanical'),
    blue = tags.includes('marine') || id === 'diatom-valve' || id === 'double-helix' || id === 'iris-fibres'
  return {
    detail: dark ? '#d6e4df' : green ? '#1b4435' : blue ? '#183850' : '#432f34',
    light: dark ? '#fff4da' : '#ffe5ba',
    tissue: green ? '#71a36c' : blue ? '#479da6' : '#cf8b70',
    vein: green
      ? dark
        ? '#c4dd7e'
        : '#4d7938'
      : blue
        ? dark
          ? '#87dbe0'
          : '#136d80'
        : dark
          ? '#ff9980'
          : '#b63e2d',
  }
}

export function spatialSvg(id: SpatialId, view: View, theme: 'dark' | 'light', parts = spatialModel(id)) {
  const { yaw, pitch, roll, zoom, x, y } = view
  if (
    ![yaw, pitch, roll, zoom, x, y].every(Number.isFinite) ||
    zoom < 0.5 ||
    zoom > 5 ||
    abs(x) > 500 ||
    abs(y) > 500 ||
    !spatialIds.includes(id)
  )
    throw new Error('Invalid camera')
  if (theme !== 'dark' && theme !== 'light') throw new Error('Invalid theme')
  const colors = palette(id, theme === 'dark')
  const size = round(250 / zoom)
  const order = parts
    .map((part) => {
      const pts = part.points.map((p) => rotate(p, view))
      const z = pts.reduce((v, p) => v + p[2], 0) / pts.length
      return { part, pts, z }
    })
    .sort((a, b) => a.z - b.z)
  const used = new Set<Ink>()
  const paths = order
    .map(({ part, pts, z }) => {
      const [p, q, r] = pts
      const color = colors[part.ink]
      const point = (v: Vec3) => round(v[0]) + ' ' + round(v[1])
      if (pts.length === 1) {
        used.add(part.ink)
        return `<circle cx="${round(p[0])}" cy="${round(p[1])}" r="${part.width}" fill="url(#${part.ink})" opacity="${part.opacity}"/>`
      }
      if (pts.length === 2) {
        const depth = Math.min(1, Math.max(0, (z + 105) / 210))
        return `<path d="M${point(p)}L${point(q)}" stroke="${color}" stroke-width="${round(part.width * (0.89 + 0.22 * depth))}" opacity="${round((0.47 + 0.53 * depth) * part.opacity)}"/>`
      }
      const normal = unit(cross(add(q, times(p, -1)), add(r, times(p, -1))))
      const light = abs(-0.42 * normal[0] - 0.62 * normal[1] + 0.66 * normal[2])
      const opacity = round(part.opacity * (0.48 + 0.5 * light))
      return `<path d="M${pts.map(point).join('L')}Z" fill="${color}" stroke="${color}" stroke-width=".22" opacity="${opacity}"/>`
    })
    .join('')
  const defs = [...used]
    .map(
      (ink) =>
        `<radialGradient id="${ink}" cx="34%" cy="27%" r="75%"><stop stop-color="#fff" stop-opacity=".83"/><stop offset=".4" stop-color="${colors[ink]}"/><stop offset="1" stop-color="${colors.detail}"/></radialGradient>`,
    )
    .join('')
  const recipe = {
    version: 1,
    study: id,
    projection: 'orthographic',
    theme,
    view: { yaw, pitch, roll, zoom, x, y },
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="750" viewBox="${round(-0.6 * size - x)} ${round(-0.5 * size - y)} ${round(1.2 * size)} ${size}"><title>${STUDY_REGISTRY.get(id)!.title} · 3D view</title><desc>Illustrative model, orthographic projection. Not to scale.</desc><metadata>${JSON.stringify(recipe)}</metadata><defs>${defs}</defs><g stroke-linejoin="round" stroke-linecap="round">${paths}</g></svg>`
}
