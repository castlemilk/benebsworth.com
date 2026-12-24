import { STUDY_REGISTRY } from './model'
import { buildGearAssemblyFaces, buildObservatoryFaces, buildQuartzFaces } from './plates'
import { differentialGrowth } from './growth'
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
  'chambered-nautilus',
  'botanical-ginkgo',
  'scarab-carapace',
  'human-heart-plate',
  'achromatic-lens',
  'mechanical-escapement',
  'quartz-crystal-cluster',
  'geodesic-observatory',
  'vascular-coral-fan',
  'brain-coral-meander',
  'anatomical-skull-plate',
  'precision-bevel-gear',
  'manta-ray-plate',
  'octopus-cephalopod',
  'bat-wing-skeleton',
  'human-brain-lateral',
  'kerr-black-hole',
  'tokamak-fusion-torus',
  'orbital-ring-station',
  'tesseract-hypercube',
  'dyson-ring-hab',
  'o-neill-cylinder',
  'quasar-blazar-jet',
  'calabi-yau-quintic',
  'e8-lie-group-petrie',
  'stargate-chevron-ring',
  'radiolarian-silica-test',
  'bacteriophage-t4-capsid',
  'nuclear-thermal-rocket',
  'vasimr-plasma-thruster',
  'stellarator-w7x-coils',
  'klein-bottle-figure8',
  'trefoil-tubular-knot',
  'fullerene-c60-buckyball',
  'gyroid-tpms-lattice',
  'tourbillon-cage-escapement',
  'great-white-shark-profile',
  'atp-synthase-rotary-motor',
  'arcology-stepped-ziggurat',
  'turbofan-bypass-cutaway',
  'concorde-supersonic-sst',
  'sr71-blackbird-mach3',
  'f1-ground-effect-car',
  'grand-piano-harp',
  'brass-armillary-sphere',
  't-rex-cranial-jaw',
  'woolly-mammoth-tusks',
  'bishop-ring-habitat',
  'bernal-sphere-habitat',
  'magnetron-anode-cavities',
  'caffeine-purine-3d',
  'ferrocene-sandwich-3d',
  'pantheon-coffered-dome',
  'eva-manned-maneuvering-unit',
  'aizawa-strange-attractor',
] as const
export type SpatialId = (typeof spatialIds)[number]
export type SpatialShading = 'shaded' | 'engraved'
export interface View {
  yaw: number
  pitch: number
  roll: number
  zoom: number
  x: number
  y: number
  /** Optional perspective strength in [0, 1]. Omitted or 0 uses orthographic projection. */
  perspective?: number
  /** Optional shading style: physically-lit 'shaded' (default) or line-art 'engraved'. */
  shading?: SpatialShading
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
    case 'chambered-nautilus': {
      const b = 0.174
      const a0 = 4.6
      const shellPt = (u: number, v: number): Vec3 => {
        const th = 0.35 * tau + u * 1.48 * tau
        const r = a0 * Math.exp(b * th)
        const tubeR = r * 0.38
        const a = v * tau
        const rad = r + tubeR * cos(a)
        return [rad * cos(th - 0.45), -rad * sin(th - 0.45), tubeR * 0.85 * sin(a)]
      }
      // Half-cutaway shell revealing the interior septa & siphuncle
      surface((u, v) => shellPt(u, 0.5 + 0.5 * v), 72, 16, 'tissue', 0.84)
      thread((t) => shellPt(t, 0.5), 96, 2.2, 'detail')
      thread((t) => shellPt(t, 0), 96, 1.5, 'detail')
      // Concave internal septa discs & central siphuncle helix
      const septa = 18
      const siph = (t: number): Vec3 => {
        const th = 0.45 * tau + t * 1.18 * tau
        const r = a0 * Math.exp(b * th) * 0.72
        return [r * cos(th - 0.45), -r * sin(th - 0.45), 0]
      }
      thread(siph, 72, 2.4, 'vein')
      for (const i of range(septa)) {
        const u = 0.08 + (0.76 * i) / (septa - 1)
        const th = 0.35 * tau + u * 1.48 * tau
        const r = a0 * Math.exp(b * th)
        const tubeR = r * 0.36
        surface(
          (su, sv) => {
            const ang = (su - 0.5) * PI
            const rad = r + tubeR * sv * cos(ang)
            const bow = 0.12 * (1 - sv * sv)
            return [rad * cos(th - 0.45 - bow), -rad * sin(th - 0.45 - bow), tubeR * sv * 0.82 * sin(ang)]
          },
          10,
          4,
          'vein',
          0.62,
        )
        dot(siph(i / (septa - 1)), 2.2, 'light')
      }
      break
    }
    case 'botanical-ginkgo': {
      const fan = (u: number, v: number): Vec3 => {
        const s = 2 * u - 1
        const cleft = 0.32 * Math.exp(-((s - 0.02) ** 2) / 0.024)
        const rMax = 112 * (1 - 0.14 * s * s - cleft + 0.024 * sin(s * 13 * PI))
        const r = rMax * v
        const ang = -PI / 2 + s * 1.02
        const cup = 18 * sin(v * PI) * (1 - 0.6 * s * s) + 12 * s * v * sin(v * PI)
        return [r * cos(ang), 42 + r * sin(ang), cup]
      }
      surface(fan, 40, 20, 'tissue', 0.88)
      thread((t) => fan(t, 1), 64, 1.5, 'detail')
      for (const i of range(15)) {
        const u = (i + 0.5) / 15
        if (abs(u - 0.51) < 0.04) continue
        thread((t) => fan(u, t), 16, 1.35, i % 2 ? 'vein' : 'detail', true)
      }
      thread((t) => [-10 * sin(t * PI * 0.7), 42 + 64 * t, -6 * sin(t * PI)], 20, 3.6, 'detail', true)
      break
    }
    case 'scarab-carapace': {
      // Domed pronotum
      surface(
        (u, v) => {
          const a = (u - 0.5) * PI
          const b = (v - 0.5) * PI * 0.88
          return [38 * sin(a) * cos(b), -48 + 25 * sin(b), 24 * cos(a) * cos(b)]
        },
        24,
        14,
        'vein',
        0.92,
      )
      // Paired domed elytra shells
      for (const s of [-1, 1]) {
        const elytron = (u: number, v: number): Vec3 => {
          const y = -22 + 106 * v
          const w = 44 * sin(0.18 * PI + 0.82 * PI * v ** 0.86)
          const h = 32 * sin(PI * v) * sqrt(Math.max(0.02, 1 - u * u))
          return [s * (1.5 + w * u), y, h]
        }
        surface(elytron, 14, 24, 'tissue', 0.9)
        for (const k of range(6)) thread((v) => elytron((k + 1) / 7, v), 24, 1.1, 'detail')
        thread((v) => elytron(1, v), 28, 1.6, 'detail')
        // Three articulated legs per side
        thread((t) => [s * (26 + 52 * t), -34 - 46 * t, -8 + 10 * sin(t * PI)], 14, 3.4, 'detail', true)
        thread((t) => [s * (32 + 64 * t), 8 + 30 * t, -10 + 12 * sin(t * PI)], 14, 3.2, 'detail', true)
        thread((t) => [s * (26 + 56 * t), 34 + 62 * t, -10 + 12 * sin(t * PI)], 14, 3.4, 'detail', true)
      }
      // Head & compound eyes
      shell([0, -76, 4], 16, 12, 11, 'detail', 0.92)
      dot([-14, -76, 8], 3.2, 'light')
      dot([14, -76, 8], 3.2, 'light')
      break
    }
    case 'human-heart-plate': {
      // Sculpted ventricular heart body
      const heart = (u: number, v: number): Vec3 => {
        const a = u * tau
        const b = (v - 0.5) * PI
        const taper = 1 - 0.42 * Math.max(0, sin(b))
        return [
          (54 * cos(a) * cos(b)) * taper + 14 * Math.max(0, sin(b)),
          14 + 66 * sin(b),
          44 * sin(a) * cos(b) * taper,
        ]
      }
      surface(heart, 34, 22, 'tissue', 0.88)
      // Aortic arch & 3 superior branches
      const arch = (t: number): Vec3 => [-6 - 22 * cos(t * PI * 1.15) + 14 * t, -26 - 50 * sin(t * PI * 0.92), -6 + 14 * sin(t * PI)]
      thread(arch, 28, 13, 'vein')
      for (const offset of [-14, 0, 14]) thread((t) => [offset, -74 - 22 * t, 4], 8, 6.2, 'vein')
      // Pulmonary trunk
      thread((t) => [-4 + 28 * t, -8 - 44 * t, 20 - 8 * t], 14, 11, 'detail', false, 0.85)
      // Superior vena cava
      thread((t) => [-42, -78 + 54 * t, -6], 12, 10, 'detail', false, 0.8)
      // Coronary arteries hugging the anterior surface
      thread((t) => heart(0.24 - 0.08 * t, 0.25 + 0.65 * t), 24, 2.6, 'vein', true)
      thread((t) => heart(0.14 + 0.18 * t, 0.36 + 0.44 * t), 18, 1.9, 'vein', true)
      thread((t) => heart(0.32 - 0.14 * t, 0.42 + 0.38 * t), 18, 1.8, 'vein', true)
      break
    }
    case 'achromatic-lens': {
      // Half-cutaway optical barrel
      surface(
        (u, v) => {
          const a = PI * 0.2 + u * PI * 1.4
          const x = -48 + 96 * v
          return [x, 62 * cos(a), 62 * sin(a)]
        },
        28,
        14,
        'detail',
        0.62,
      )
      // Crown & flint spherical doublet elements
      const lensSurf = (u: number, v: number, x0: number, bulge: number): Vec3 => {
        const a = u * tau
        const r = 52 * v
        return [x0 + bulge * (1 - v * v), r * cos(a), r * sin(a)]
      }
      surface((u, v) => lensSurf(u, v, -18, -14), 32, 8, 'light', 0.42)
      surface((u, v) => lensSurf(u, v, 8, 12), 32, 8, 'tissue', 0.48)
      surface((u, v) => lensSurf(u, v, 20, 4), 32, 8, 'tissue', 0.36)
      // 3D ray cone entering collimated and converging to focal point at x = 104
      for (const i of range(12)) {
        const a = (i * tau) / 12
        const r = i % 2 ? 42 : 24
        const pIn: Vec3 = [-102, r * cos(a), r * sin(a)]
        const pLens: Vec3 = [8, r * cos(a), r * sin(a)]
        const pFocus: Vec3 = [104, 0, 0]
        segment(pIn, pLens, 1.4, i % 2 ? 'vein' : 'detail')
        segment(pLens, pFocus, 1.4, i % 2 ? 'vein' : 'detail')
      }
      dot([104, 0, 0], 4.5, 'vein')
      break
    }
    case 'mechanical-escapement': {
      // Escape wheel at (-46, 8, -10)
      const ewC: Vec3 = [-46, 8, -12]
      for (const i of range(15)) {
        const a0 = (tau * i) / 15
        const a1 = a0 + tau / 30
        segment(add(ewC, circle(a0, 32)), add(ewC, circle(a1, 50)), 2.2, 'detail')
        segment(add(ewC, circle(a1, 50)), add(ewC, circle(a0 + tau / 15, 32)), 1.6, 'detail')
      }
      thread((t) => add(ewC, circle(t * tau, 32)), 48, 3.2, 'tissue')
      for (const i of range(5)) segment(ewC, add(ewC, circle((tau * i) / 5, 32)), 2.6, 'detail')
      dot(ewC, 5, 'vein')
      // Elevated balance wheel at (46, -4, 18) with coiled 3D hairspring
      const bwC: Vec3 = [46, -4, 18]
      thread((t) => add(bwC, circle(t * tau, 56)), 72, 5.2, 'tissue')
      for (const i of range(3)) segment(bwC, add(bwC, circle((tau * i) / 3, 56)), 3, 'detail')
      for (const i of range(16)) dot(add(bwC, circle((tau * i) / 16, 61)), 2.1, 'detail')
      thread(
        (t) => {
          const a = t * 5.5 * tau
          const r = 7 + 36 * t
          return add(bwC, [r * cos(a), r * sin(a), 6 * (1 - t)])
        },
        180,
        1.4,
        'vein',
      )
      dot(bwC, 5.5, 'vein')
      // Pallet fork bridging the two wheels
      segment([-10, -48, 4], [14, -14, 12], 3.4, 'detail')
      segment([-48, -32, -8], [-10, -48, 4], 3.2, 'detail')
      dot([-44, -26, -8], 4, 'vein')
      dot([-12, -26, -6], 4, 'vein')
      dot([-10, -48, 4], 4, 'vein')
      break
    }
    case 'quartz-crystal-cluster': {
      for (const face of buildQuartzFaces()) {
        parts.push({
          points: face.vertices.map(([vx, vy, vz]) => [vx * 1.12, (vy + 18) * 1.12, vz * 1.12]),
          ink: face.role === 'accent' ? 'vein' : 'tissue',
          width: 0,
          opacity: 0.84,
        })
        for (let i = 0; i < face.vertices.length; i++) {
          const a = face.vertices[i]
          const b = face.vertices[(i + 1) % face.vertices.length]
          segment(
            [a[0] * 1.12, (a[1] + 18) * 1.12, a[2] * 1.12],
            [b[0] * 1.12, (b[1] + 18) * 1.12, b[2] * 1.12],
            0.9,
            'detail',
            0.78,
          )
        }
      }
      break
    }
    case 'geodesic-observatory': {
      const { dome, drum, scope } = buildObservatoryFaces(20)
      const pushFaces = (list: typeof dome, ink: Ink, opacity: number) => {
        for (const face of list) {
          parts.push({
            points: face.vertices.map(([vx, vy, vz]) => [vx * 1.05, (vy + 18) * 1.05, vz * 1.05]),
            ink,
            width: 0,
            opacity,
          })
          for (let i = 0; i < face.vertices.length; i++) {
            const a = face.vertices[i]
            const b = face.vertices[(i + 1) % face.vertices.length]
            segment(
              [a[0] * 1.05, (a[1] + 18) * 1.05, a[2] * 1.05],
              [b[0] * 1.05, (b[1] + 18) * 1.05, b[2] * 1.05],
              0.85,
              ink === 'vein' ? 'vein' : 'detail',
              0.82,
            )
          }
        }
      }
      pushFaces(drum, 'detail', 0.56)
      pushFaces(dome, 'tissue', 0.84)
      pushFaces(scope, 'vein', 0.92)
      thread((t) => [96 * cos(t * tau), 58, 96 * sin(t * tau)], 72, 1.3, 'detail', false, 0.72)
      break
    }
    case 'vascular-coral-fan': {
      // 3D branching gorgonian sea fan with subtle sinusoidal depth undulation
      const fanBranch = (p: Vec3, ang: number, len: number, depth: number, seed: number, w: number) => {
        const dz = sin(seed * 1.9) * len * 0.28
        const curve = (t: number): Vec3 =>
          add(p, [t * len * cos(ang) + 2.2 * sin(t * PI) * cos(seed), t * len * sin(ang), dz * t])
        thread(curve, 6, w, depth > 1 ? 'detail' : 'vein', false, 0.94)
        if (depth === 0) {
          dot(curve(1), 1.3, 'vein')
          return
        }
        for (const s of [-1, 1]) {
          fanBranch(
            curve(1),
            ang + s * (0.42 + 0.14 * sin(seed + s)),
            len * (0.72 + 0.04 * cos(seed)),
            depth - 1,
            seed * 2.1 + s * 0.9,
            w * 0.68,
          )
        }
      }
      thread((t) => [0, 92 - 22 * t, 0], 6, 6.2, 'detail')
      fanBranch([0, 70, 0], -PI / 2 - 0.35, 34, 4, 1.2, 4.4)
      fanBranch([0, 70, 0], -PI / 2 + 0.35, 34, 4, 2.7, 4.4)
      break
    }
    case 'brain-coral-meander': {
      // 3D hemisphere dome with differential-growth meandroid ridges lifted onto the spherical surface
      surface(
        (u, v) => {
          const a = u * tau
          const b = v * PI * 0.48
          return [84 * sin(b) * cos(a), 32 - 72 * cos(b), 84 * sin(b) * sin(a)]
        },
        36,
        14,
        'tissue',
        0.84,
      )
      const ridge2D = differentialGrowth({
        center: [0, 0],
        initialRadius: 36,
        initialNodes: 30,
        iterations: 26,
        maxNodes: 150,
        repulsionRadius: 13,
        splitLength: 5.8,
        boundRadiusX: 72,
        boundRadiusY: 72,
        clamp: false,
      })
      const lift = ([rx, ry]: readonly [number, number]): Vec3 => {
        const r2 = rx * rx + ry * ry
        const h = sqrt(Math.max(0, 86 * 86 - r2))
        return [rx, 32 - h * 0.86, ry]
      }
      for (let i = 0; i < ridge2D.length; i++) {
        const a = lift(ridge2D[i])
        const b = lift(ridge2D[(i + 1) % ridge2D.length])
        segment(a, b, 3.2, 'vein', 0.94)
      }
      break
    }
    case 'anatomical-skull-plate': {
      // Sculpted single-surface 3D human cranium & face with genuinely recessed orbital & nasal concavities!
      const skullPt = (u: number, v: number): Vec3 => {
        // u in [0, 1] azimuth (0.25 = front +Z face, 0.75 = occiput -Z); v in [0, 1] top -> alveolar margin
        const a = u * tau
        const b = (v - 0.48) * PI * 0.96
        const front = Math.max(0, sin(a))
        // Elongated anteroposterior neurocranium tapering into maxilla below
        let rx = 56 * cos(b)
        let rz = 66 * cos(b)
        let y = -18 + 64 * sin(b)

        // Malar / zygomatic prominence on anterolateral midface
        const cheek = Math.exp(-((b - 0.22) ** 2) / 0.08) * Math.exp(-((abs(cos(a)) - 0.72) ** 2) / 0.14) * front
        rx += 9 * cheek
        rz += 6 * cheek

        // Slight brow ridge (superciliary arch) just above orbits
        const brow = Math.exp(-((b - 0.02) ** 2) / 0.025) * front ** 2
        rz += 5 * brow

        // Narrow lower maxillary taper stopping cleanly at the upper alveolar dental plane (y <= 34)
        if (b > 0.25) {
          const t = (b - 0.25) / 1.15
          rx *= 1 - 0.36 * t
          rz *= 1 - 0.24 * t
          y = Math.min(35, y + 6 * t * front)
        }

        // True recessed concave 3D orbital sockets & piriform nasal indentation
        const orbL = Math.exp(-((a - 1.18) ** 2) / 0.055 - ((b - 0.17) ** 2) / 0.032)
        const orbR = Math.exp(-((a - (PI - 1.18)) ** 2) / 0.055 - ((b - 0.17) ** 2) / 0.032)
        const nose = Math.exp(-((a - PI / 2) ** 2) / 0.022 - ((b - 0.44) ** 2) / 0.038)
        const bridge = Math.exp(-((a - PI / 2) ** 2) / 0.014 - ((b - 0.20) ** 2) / 0.024)
        const indent = 1 - 0.30 * (orbL + orbR) - 0.22 * nose + 0.10 * bridge

        return [rx * cos(a) * indent, y, (-6 + rz * sin(a)) * indent]
      }
      surface(skullPt, 44, 24, 'tissue', 0.96)

      // Matte grid orbital & piriform interior sockets (no spoked wheel discs!) + crisp orbital rims
      for (const s of [-1, 1]) {
        surface(
          (u, v) => {
            const x = s * (11 + 24 * u)
            const y = -13 + 18 * v + s * 1.5 * (u - 0.5)
            const edge = 1 - ((2 * u - 1) ** 2 + (2 * v - 1) ** 2) * 0.25
            return [x, y, 42 + 5 * Math.max(0, edge)]
          },
          6,
          5,
          'detail',
          0.92,
        )
        // Trapezoidal orbital rim contour
        thread(
          (t) => {
            const a = t * tau
            const rx = 13.5 * (1 + 0.12 * cos(4 * a))
            const ry = 10.5 * (1 + 0.1 * cos(4 * a))
            return [s * (23 + rx * cos(a)), -4 + ry * sin(a) + 1.5 * cos(a), 50 + 2 * cos(a)]
          },
          28,
          1.8,
          'detail',
        )
        // Sweeping 3D zygomatic arch
        thread(
          (t) => [s * (46 + 8 * sin(t * PI)), 6 - 3 * t, 34 - 44 * t],
          14,
          4.8,
          'tissue',
        )
      }
      // Inverted-pear piriform nasal cavity matte recess
      surface(
        (u, v) => {
          const w = 3 + 7 * sin(v * PI * 0.78)
          return [(2 * u - 1) * w, 10 + 18 * v, 47 + 2 * sin(v * PI)]
        },
        4,
        6,
        'detail',
        0.92,
      )
      // Nasal septum line
      segment([0, 10, 50], [0, 28, 49], 1.2, 'vein')

      // Solid sculpted 3D Mandible surface meeting the maxillary alveolar arch cleanly!
      surface(
        (u, v) => {
          const a = -0.18 + u * (PI + 0.36)
          const jawR = 45 - 6 * sin(a) ** 2
          const ramusLift = Math.max(0, 1 - sin(a) * 1.45) * 32
          const bandH = 21 + 10 * Math.max(0, 1 - sin(a) * 1.3)
          const x = jawR * cos(a)
          const z = 4 + 44 * sin(a) - 3 * v * sin(a)
          const y = 34 - ramusLift + v * bandH + 6 * sin(a) ** 2
          return [x, y, z]
        },
        32,
        8,
        'tissue',
        0.94,
      )

      // Maxillary & mandibular occlusal dental arch + coronal suture
      thread((t) => {
        const a = 0.36 + t * (PI - 0.72)
        return [27 * cos(a), 35 + 2 * sin(a), 18 + 30 * sin(a)]
      }, 24, 2.2, 'detail')
      thread((t) => skullPt(0.06 + t * 0.38, 0.22), 24, 1.3, 'vein')
      break
    }
    case 'precision-bevel-gear': {
      for (const face of buildGearAssemblyFaces()) {
        parts.push({
          points: face.vertices.map(([vx, vy, vz]) => [vx * 1.15, vy * 1.15, vz * 1.15]),
          ink: face.role === 'accent' ? 'vein' : 'tissue',
          width: 0,
          opacity: 0.9,
        })
        for (let i = 0; i < face.vertices.length; i++) {
          const a = face.vertices[i]
          const b = face.vertices[(i + 1) % face.vertices.length]
          segment(
            [a[0] * 1.15, a[1] * 1.15, a[2] * 1.15],
            [b[0] * 1.15, b[1] * 1.15, b[2] * 1.15],
            0.85,
            face.role === 'accent' ? 'vein' : 'detail',
            0.78,
          )
        }
      }
      break
    }
    case 'manta-ray-plate': {
      // Swept diamond hydrofoil pectoral wings with gentle undulating camber
      surface(
        (u, v) => {
          const x = (u - 0.5) * 184
          const ax = abs(x) / 92
          const chord = (1 - 0.72 * ax) * 86
          const yLead = -52 + 46 * ax + 10 * ax * ax
          const y = yLead + v * chord
          const thickness = (1 - ax * 0.85) * sin(v * PI) * 14
          const camber = 10 * sin(ax * PI * 1.15) - 6 * ax
          return [x, y, camber + thickness]
        },
        28,
        14,
        'tissue',
        0.84,
      )
      // Cephalic feeding lobes & eyes
      for (const s of [-1, 1] as const) {
        thread((t) => [s * (14 + 6 * sin(t * PI)), -44 - 24 * t, 4 + 4 * sin(t * PI)], 10, 3.2, 'detail')
        dot([s * 22, -40, 8], 3, 'vein')
      }
      // Long tapering whip tail
      thread((t) => [8 * sin(t * PI * 1.4), 34 + 72 * t, -4 * t], 22, 3.4, 'detail', true)
      break
    }
    case 'octopus-cephalopod': {
      // Bulbous muscular mantle dome
      shell([0, -48, 0], 30, 38, 26, 'tissue', 0.88)
      // Lateral eyes
      for (const s of [-1, 1] as const) dot([s * 18, -14, 18], 5.5, 'detail')
      // Eight curving radial arms with ventral sucker beads
      for (let i = 0; i < 8; i++) {
        const a = (tau * i) / 8 + 0.2
        const arm = (t: number): Vec3 => {
          const r = 14 + 78 * t + 14 * sin(t * PI * 2.1)
          const ang = a + 0.55 * sin(t * PI * 1.6)
          const y = -8 + 82 * t - 18 * sin(t * PI)
          return [r * cos(ang), y, r * sin(ang) * 0.72]
        }
        thread(arm, 22, 5.2, i % 2 === 0 ? 'tissue' : 'detail', true)
        for (let k = 2; k <= 8; k++) {
          const p = arm(k / 9.5)
          dot([p[0], p[1] + 2.5, p[2]], 2.1 * (1 - k / 13), 'vein', 0.9)
        }
      }
      break
    }
    case 'bat-wing-skeleton': {
      // Thoracic sternum & spine axis
      thread((t) => [0, -34 + 84 * t, 8 * sin(t * PI)], 14, 4.2, 'detail')
      for (const s of [-1, 1] as const) {
        const sh: Vec3 = [s * 10, -24, 4]
        const el: Vec3 = [s * 34, -8, -8]
        const wr: Vec3 = [s * 54, -36, 12]
        segment(sh, el, 3.2, 'detail')
        segment(el, wr, 2.8, 'detail')
        // Thumb claw
        segment(wr, [s * 52, -48, 16], 1.8, 'vein')
        // 4 elongated digits (II–V) framing the translucent patagium wing membrane
        const tips: Vec3[] = [
          [s * 104, -38, 18],
          [s * 108, -8, 12],
          [s * 84, 24, 4],
          [s * 48, 36, -6],
        ]
        for (let d = 0; d < tips.length; d++) {
          const tip = tips[d]
          const mid: Vec3 = [(wr[0] + tip[0]) * 0.52, (wr[1] + tip[1]) * 0.48 - 4, (wr[2] + tip[2]) * 0.55 + 5]
          segment(wr, mid, 2.1, 'detail')
          segment(mid, tip, 1.3, 'vein')
        }
        // Translucent scalloped wing patagium panels between consecutive digits
        for (let d = 0; d < tips.length - 1; d++) {
          const a = tips[d]
          const b = tips[d + 1]
          surface(
            (u, v) => [
              wr[0] + (a[0] - wr[0]) * u * (1 - v) + (b[0] - wr[0]) * u * v,
              wr[1] + (a[1] - wr[1]) * u * (1 - v) + (b[1] - wr[1]) * u * v,
              wr[2] + (a[2] - wr[2]) * u * (1 - v) + (b[2] - wr[2]) * u * v + 4 * sin(u * PI) * sin(v * PI),
            ],
            6,
            5,
            'tissue',
            0.48,
          )
        }
      }
      break
    }
    case 'human-brain-lateral': {
      // Paired cerebral hemispheres with longitudinal fissure & cortical undulations
      for (const s of [-1, 1] as const) {
        surface(
          (u, v) => {
            const a = tau * u
            const b = PI * (v - 0.5)
            const [sx, sy, sz] = sphere(a, b)
            const gyri = 1 + 0.045 * sin(a * 6 + b * 5) * cos(b * 4)
            const x = s * (26 + 25 * sx * gyri)
            const y = -12 + 46 * sy * gyri + (sz > 0 ? 6 * sx * sx : 0)
            const z = 58 * sz * gyri
            return [x, y, z]
          },
          22,
          14,
          'tissue',
          0.86,
        )
        // Prominent gyral/sulcal ribbon creases
        for (let g = 0; g < 5; g++) {
          const lat = -0.55 + g * 0.28
          thread(
            (t) => {
              const lon = -0.9 + t * 2.1
              return [
                s * (26 + 26 * cos(lat) * cos(lon) * 0.9),
                -12 + 47 * sin(lat) + 4 * sin(t * PI * 4),
                59 * cos(lat) * sin(lon),
              ]
            },
            18,
            1.4,
            'vein',
          )
        }
      }
      // Striated cerebellum beneath occipital pole
      shell([0, 34, -32], 32, 18, 22, 'detail', 0.85)
      // Pons & medulla brainstem
      surface(
        (u, v) => {
          const a = tau * u
          const r = 12 - 3 * v + 3 * sin(v * PI)
          return [r * cos(a), 26 + 44 * v, -4 - 10 * v + r * sin(a)]
        },
        16,
        10,
        'tissue',
        0.9,
      )
      break
    }
    case 'kerr-black-hole': {
      // Event horizon shadow sphere
      shell([0, 0, 0], 24, 24, 24, 'detail', 0.96)
      // Equatorial relativistic accretion torus disk
      surface(
        (u, v) => {
          const a = tau * u
          const b = tau * v
          const R = 58 + 26 * cos(b)
          const r = 4.5 * sin(b)
          return [R * cos(a), r, R * sin(a)]
        },
        36,
        10,
        'vein',
        0.72,
      )
      // Gravitationally lensed upper & lower warped photon halo rings
      for (const s of [-1, 1] as const) {
        for (let k = 0; k < 4; k++) {
          const radR = 32 + k * 7
          thread(
            (t) => {
              const a = t * PI
              return [radR * cos(a), s * radR * 0.92 * sin(a), -18 * sin(a)]
            },
            26,
            k === 0 ? 2.2 : 1.1,
            k < 2 ? 'vein' : 'detail',
          )
        }
        // Relativistic polar astrophysical jets
        thread((t) => [0, s * (26 + 76 * t), 0], 14, 3.6, 'vein', true)
      }
      break
    }
    case 'tokamak-fusion-torus': {
      // Helically wound plasma core torus
      surface(
        (u, v) => {
          const a = tau * u
          const b = tau * v
          const R = 54
          const r = 18
          return [(R + r * cos(b)) * cos(a), r * 1.25 * sin(b), (R + r * cos(b)) * sin(a)]
        },
        34,
        14,
        'vein',
        0.58,
      )
      // Helical magnetic field lines twisting around the plasma
      for (let h = 0; h < 3; h++) {
        thread(
          (t) => {
            const a = tau * t * 3 + (tau * h) / 3
            const b = tau * t * 8
            const R = 54
            const r = 20
            return [(R + r * cos(b)) * cos(a), r * 1.25 * sin(b), (R + r * cos(b)) * sin(a)]
          },
          72,
          1.4,
          'vein',
        )
      }
      // 12 D-shaped superconducting toroidal field coils
      for (let i = 0; i < 12; i++) {
        const a = (tau * i) / 12
        thread(
          (t) => {
            const b = tau * t
            const rMaj = 54 + 28 * cos(b)
            const y = 34 * sin(b)
            return [rMaj * cos(a), y, rMaj * sin(a)]
          },
          20,
          2.2,
          'detail',
        )
      }
      break
    }
    case 'orbital-ring-station': {
      // Rotating Stanford-torus habitat ring
      surface(
        (u, v) => {
          const a = tau * u
          const b = tau * v
          const R = 74
          const r = 11
          return [(R + r * cos(b)) * cos(a), r * 0.9 * sin(b), (R + r * cos(b)) * sin(a)]
        },
        36,
        12,
        'tissue',
        0.86,
      )
      // Central zero-G docking hub & axial mast
      shell([0, 0, 0], 16, 16, 16, 'detail', 0.9)
      thread((t) => [0, -68 + 136 * t, 0], 14, 4.2, 'detail')
      shell([0, -48, 0], 10, 8, 10, 'vein', 0.88)
      shell([0, 48, 0], 10, 8, 10, 'vein', 0.88)
      // 6 radial pressurized elevator spokes
      for (let i = 0; i < 6; i++) {
        const a = (tau * i) / 6
        segment([14 * cos(a), 0, 14 * sin(a)], [64 * cos(a), 0, 64 * sin(a)], 2.4, i % 2 === 0 ? 'vein' : 'detail')
      }
      // Axial thermal radiator panels
      for (const s of [-1, 1] as const) {
        surface((u, v) => [s * (12 + 34 * u), -58 + 20 * v, 0], 4, 3, 'vein', 0.6)
      }
      break
    }
    case 'tesseract-hypercube': {
      // 16 vertices of 4D hypercube stereographically projected to 3D
      const verts3: Vec3[] = []
      const rotW = 0.45
      for (let i = 0; i < 16; i++) {
        const x = i & 1 ? 1 : -1
        const y = i & 2 ? 1 : -1
        const z = i & 4 ? 1 : -1
        const w = i & 8 ? 1 : -1
        const x1 = x * cos(rotW) - w * sin(rotW)
        const w1 = x * sin(rotW) + w * cos(rotW)
        const k = 96 / (2.55 - w1)
        verts3.push([x1 * k, y * k, z * k])
      }
      // Inner translucent hypercell faces
      for (const face of [
        [0, 1, 3, 2],
        [4, 5, 7, 6],
        [0, 1, 5, 4],
        [2, 3, 7, 6],
      ]) {
        parts.push({ points: face.map((idx) => verts3[idx]), ink: 'tissue', width: 0, opacity: 0.34 })
      }
      // All 32 edges of the 4-cube
      for (let i = 0; i < 16; i++) {
        for (let bit = 0; bit < 4; bit++) {
          const j = i ^ (1 << bit)
          if (j > i) segment(verts3[i], verts3[j], bit === 3 ? 2.4 : 1.7, bit === 3 ? 'vein' : 'detail')
        }
        dot(verts3[i], i & 8 ? 3.8 : 2.8, i & 8 ? 'vein' : 'detail')
      }
      break
    }
    case 'dyson-ring-hab': {
      // Central glowing star sphere
      shell([0, 0, 0], 14, 14, 14, 'vein', 0.94)
      // Outer Ringworld habitable ribbon band
      surface(
        (u, v) => {
          const a = tau * u
          const R = 82
          const h = (v - 0.5) * 18
          return [R * cos(a), h, R * sin(a)]
        },
        42,
        6,
        'tissue',
        0.84,
      )
      // Outer structural rim walls
      for (const s of [-1, 1] as const) {
        thread((t) => [82 * cos(tau * t), s * 9, 82 * sin(tau * t)], 42, 2.2, 'detail')
      }
      // Inner day/night shadow-square ring segments
      const sqCount = 10
      for (let i = 0; i < sqCount; i++) {
        const a0 = (tau * i) / sqCount
        const a1 = a0 + (tau / sqCount) * 0.45
        const R = 48
        surface(
          (u, v) => {
            const a = a0 + (a1 - a0) * u
            const h = (v - 0.5) * 14
            return [R * cos(a), h, R * sin(a)]
          },
          3,
          2,
          'detail',
          0.9,
        )
        const aNext = (tau * (i + 1)) / sqCount
        segment([R * cos(a1), 0, R * sin(a1)], [R * cos(aNext), 0, R * sin(aNext)], 1.2, 'vein')
      }
      break
    }
    case 'o-neill-cylinder': {
      // Counter-rotating main habitat cylinder with alternating land strips and glazing ribs
      surface(
        (u, v) => {
          const a = tau * u
          const x = -54 + 108 * v
          const r = 30
          return [x, r * sin(a), r * cos(a)]
        },
        30,
        14,
        'tissue',
        0.78,
      )
      // Hemispherical end caps + docking axis
      for (const s of [-1, 1] as const) {
        surface(
          (u, v) => {
            const a = tau * u
            const b = (v * PI) / 2
            return [s * (54 + 20 * sin(b)), 30 * cos(b) * sin(a), 30 * cos(b) * cos(a)]
          },
          20,
          6,
          'detail',
          0.86,
        )
      }
      // 3 hinged external planar solar mirrors angled at 45°
      for (let m = 0; m < 3; m++) {
        const a = (tau * m) / 3 + 0.3
        const ny = sin(a)
        const nz = cos(a)
        const ty = -cos(a)
        const tz = sin(a)
        surface(
          (u, v) => {
            const x = -46 + 92 * u
            const spread = 32 + 44 * v
            const w = (u - 0.5) * 0
            return [x + 18 * v + w, spread * ny + 14 * (v - 0.3) * ty, spread * nz + 14 * (v - 0.3) * tz]
          },
          8,
          4,
          'vein',
          0.62,
        )
        segment([-46, 30 * ny, 30 * nz], [46, 30 * ny, 30 * nz], 2, 'detail')
      }
      // Agricultural ring torus at the aft end
      thread((t) => [-74, 42 * sin(tau * t), 42 * cos(tau * t)], 36, 2.2, 'vein')
      break
    }
    case 'quasar-blazar-jet': {
      // Dusty molecular accretion torus around active galactic nucleus
      surface(
        (u, v) => {
          const a = tau * u
          const b = tau * v
          const R = 48
          const r = 16
          return [(R + r * cos(b)) * cos(a), r * 0.72 * sin(b), (R + r * cos(b)) * sin(a)]
        },
        32,
        12,
        'tissue',
        0.74,
      )
      // Central supermassive core
      shell([0, 0, 0], 14, 14, 14, 'detail', 0.96)
      // Twin collimated relativistic plasma jets + helical magnetic field lines
      for (const s of [-1, 1] as const) {
        surface(
          (u, v) => {
            const a = tau * u
            const r = 4 + 14 * v * v
            return [r * cos(a), s * (16 + 80 * v), r * sin(a)]
          },
          16,
          12,
          'vein',
          0.55,
        )
        for (let h = 0; h < 2; h++) {
          thread(
            (t) => {
              const a = tau * t * 3.5 + h * PI
              const r = 6 + 16 * t
              return [r * cos(a), s * (16 + 82 * t), r * sin(a)]
            },
            44,
            1.6,
            'vein',
          )
        }
        for (let k = 1; k <= 3; k++) {
          dot([0, s * (22 + k * 23), 0], 4.8 - k * 0.8, 'vein')
        }
      }
      break
    }
    case 'calabi-yau-quintic': {
      // 3D cross-section of quintic Calabi-Yau manifold z1^5 + z2^5 = 1 projected via 5-fold coordinate sheets
      const n = 5
      for (let k = 0; k < n; k++) {
        const phi0 = (tau * k) / n
        surface(
          (u, v) => {
            const xi = -0.85 + 1.7 * u
            const eta = (v - 0.5) * 1.4
            const r1 = Math.cosh(xi) ** 0.42
            const r2 = Math.sinh(xi)
            const a1 = phi0 + eta * 0.72
            const x = 44 * r1 * cos(a1) + 18 * cos(2 * a1) * cos(eta)
            const z = 44 * r1 * sin(a1) + 18 * sin(2 * a1) * cos(eta)
            const y = 38 * r2 * cos(eta * 1.3) + 14 * sin(a1 * 2)
            return [x * 0.95, y * 0.85, z * 0.95]
          },
          10,
          10,
          k % 2 === 0 ? 'tissue' : 'vein',
          0.56,
        )
      }
      // Highlighted special Lagrangian 3-cycle geodesics
      for (let k = 0; k < n; k++) {
        const a0 = (tau * k) / n
        thread(
          (t) => {
            const a = a0 + t * tau * 0.4
            const r = 56 + 16 * sin(t * PI * 2)
            return [r * cos(a), 36 * sin(t * tau), r * sin(a)]
          },
          28,
          1.7,
          'detail',
        )
      }
      break
    }
    case 'e8-lie-group-petrie': {
      // Concentric 3D Coxeter-plane root shells (nested icosahedral / dodecahedral root orbits)
      const phi = (1 + sqrt(5)) / 2
      const rings = [32, 54, 78]
      const shellPts: Vec3[][] = rings.map((R, ri) => {
        const pts: Vec3[] = []
        const count = ri === 0 ? 12 : ri === 1 ? 20 : 30
        for (let i = 0; i < count; i++) {
          const t = (i + 0.5) / count
          const y = 1 - 2 * t
          const rLat = sqrt(Math.max(0, 1 - y * y))
          const a = tau * i * phi
          pts.push([R * rLat * cos(a), R * y, R * rLat * sin(a)])
        }
        return pts
      })
      for (let ri = 0; ri < shellPts.length; ri++) {
        const pts = shellPts[ri]
        const thresh = ri === 0 ? 38 : ri === 1 ? 44 : 46
        for (let i = 0; i < pts.length; i++) {
          dot(pts[i], ri === 2 ? 2.6 : 2.1, ri === 1 ? 'vein' : 'detail')
          for (let j = i + 1; j < pts.length; j++) {
            const d = Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1], pts[i][2] - pts[j][2])
            if (d < thresh) segment(pts[i], pts[j], ri === 1 ? 1.1 : 0.75, ri === 1 ? 'vein' : 'detail', 0.65)
          }
        }
      }
      // Radial root chords linking inner and outer Coxeter shells
      for (let i = 0; i < shellPts[0].length; i++) {
        segment(shellPts[0][i], shellPts[2][(i * 2) % shellPts[2].length], 0.9, 'vein', 0.5)
      }
      break
    }
    case 'stargate-chevron-ring': {
      // Heavy beveled portal ring torus
      surface(
        (u, v) => {
          const a = tau * u
          const b = tau * v
          const R = 70
          const r = 11
          return [(R + r * cos(b)) * cos(a), (R + r * cos(b)) * sin(a), r * 0.85 * sin(b)]
        },
        40,
        12,
        'tissue',
        0.9,
      )
      // Rippled shimmering event-horizon membrane inside the aperture
      surface(
        (u, v) => {
          const a = tau * u
          const r = 60 * v
          const z = 5.5 * sin(r * 0.24) * cos(a * 3) * (1 - v * 0.3)
          return [r * cos(a), r * sin(a), z]
        },
        28,
        10,
        'vein',
        0.52,
      )
      // 9 outer locking chevron wedges
      for (let i = 0; i < 9; i++) {
        const a = (tau * i) / 9 - PI / 2
        const rIn = 62
        const rOut = 88
        const da = 0.14
        const c0: Vec3 = [rIn * cos(a), rIn * sin(a), 11]
        const c1: Vec3 = [rOut * cos(a - da), rOut * sin(a - da), 11]
        const c2: Vec3 = [rOut * cos(a + da), rOut * sin(a + da), 11]
        parts.push({ points: [c0, c1, c2], ink: 'vein', width: 0, opacity: 0.92 })
        segment(c0, c1, 1.8, 'detail')
        segment(c1, c2, 1.8, 'detail')
        segment(c2, c0, 1.8, 'detail')
      }
      break
    }
    case 'radiolarian-silica-test': {
      // Concentric perforated spherical silica skeleton (inner medullary + outer cortical shell)
      shell([0, 0, 0], 20, 20, 20, 'vein', 0.8)
      // Geodesic outer silica lattice
      const phi = (1 + sqrt(5)) / 2
      const rawVerts: Vec3[] = [
        [-1, phi, 0],
        [1, phi, 0],
        [-1, -phi, 0],
        [1, -phi, 0],
        [0, -1, phi],
        [0, 1, phi],
        [0, -1, -phi],
        [0, 1, -phi],
        [phi, 0, -1],
        [phi, 0, 1],
        [-phi, 0, -1],
        [-phi, 0, 1],
      ]
      const verts: Vec3[] = rawVerts.map((v) => times(unit(v), 46))
      for (let i = 0; i < verts.length; i++) {
        // Tapered radiating opaline spines from every icosahedral vertex
        const dir = unit(verts[i])
        thread((t) => times(dir, 46 + 48 * t), 10, 4.2, 'tissue', true)
        dot(verts[i], 3.4, 'vein')
        for (let j = i + 1; j < verts.length; j++) {
          const d = Math.hypot(verts[i][0] - verts[j][0], verts[i][1] - verts[j][1], verts[i][2] - verts[j][2])
          if (d < 52) segment(verts[i], verts[j], 2.2, 'detail')
        }
      }
      // Mid-radius fenestrated hoop struts
      for (let k = 0; k < 3; k++) {
        thread(
          (t) => {
            const a = tau * t
            return k === 0 ? [44 * cos(a), 44 * sin(a), 0] : k === 1 ? [44 * cos(a), 0, 44 * sin(a)] : [0, 44 * cos(a), 44 * sin(a)]
          },
          32,
          1.5,
          'vein',
        )
      }
      break
    }
    case 'bacteriophage-t4-capsid': {
      // Elongated icosahedral protein capsid head
      const rings: Array<[number, number]> = [
        [-78, 0],
        [-64, 24],
        [-42, 26],
        [-22, 16],
      ]
      for (let r = 0; r < rings.length - 1; r++) {
        const [y0, rad0] = rings[r]
        const [y1, rad1] = rings[r + 1]
        for (let i = 0; i < 6; i++) {
          const a0 = (tau * i) / 6 + (r % 2) * (PI / 6)
          const a1 = (tau * (i + 1)) / 6 + (r % 2) * (PI / 6)
          const p0: Vec3 = [rad0 * cos(a0), y0, rad0 * sin(a0)]
          const p1: Vec3 = [rad0 * cos(a1), y0, rad0 * sin(a1)]
          const q0: Vec3 = [rad1 * cos(a0), y1, rad1 * sin(a0)]
          const q1: Vec3 = [rad1 * cos(a1), y1, rad1 * sin(a1)]
          parts.push({ points: rad0 === 0 ? [p0, q0, q1] : [p0, p1, q1, q0], ink: 'tissue', width: 0, opacity: 0.88 })
          segment(p0, q0, 1.5, 'detail')
          segment(q0, q1, 1.5, 'detail')
        }
      }
      // Contractile helical tail sheath
      surface(
        (u, v) => {
          const a = tau * u
          const r = 8.5 + 1.4 * sin(v * PI * 14)
          return [r * cos(a), -20 + 62 * v, r * sin(a)]
        },
        16,
        18,
        'vein',
        0.84,
      )
      // Hexagonal baseplate
      thread((t) => [16 * cos(tau * t), 44, 16 * sin(tau * t)], 12, 2.6, 'detail')
      // 6 articulated spider-like tail fibers
      for (let i = 0; i < 6; i++) {
        const a = (tau * i) / 6
        const root: Vec3 = [15 * cos(a), 44, 15 * sin(a)]
        const knee: Vec3 = [46 * cos(a), 24, 46 * sin(a)]
        const foot: Vec3 = [72 * cos(a), 80, 72 * sin(a)]
        segment(root, knee, 2.2, 'detail')
        segment(knee, foot, 1.7, 'vein')
        dot(knee, 2.4, 'vein')
        dot(foot, 2.4, 'detail')
      }
      break
    }
    case 'nuclear-thermal-rocket': {
      // Cutaway pressure vessel + de Laval expansion nozzle
      const prof: Array<[number, number]> = [
        [14, -74],
        [34, -56],
        [36, -12],
        [14, 14],
        [11, 24],
        [28, 52],
        [44, 82],
      ]
      surface(
        (u, v) => {
          const a = u * tau * 0.72 + 0.45
          const idx = v * (prof.length - 1)
          const i0 = Math.min(prof.length - 2, Math.floor(idx))
          const f = idx - i0
          const r = prof[i0][0] * (1 - f) + prof[i0 + 1][0] * f
          const y = prof[i0][1] * (1 - f) + prof[i0 + 1][1] * f
          return [r * cos(a), y, r * sin(a)]
        },
        28,
        16,
        'tissue',
        0.88,
      )
      // Cylindrical fission reactor core + control rods
      surface((u, v) => [18 * cos(tau * u), -58 + 44 * v, 18 * sin(tau * u)], 18, 8, 'vein', 0.84)
      for (let i = 0; i < 8; i++) {
        const a = (tau * i) / 8
        segment([11 * cos(a), -62, 11 * sin(a)], [11 * cos(a), -12, 11 * sin(a)], 2.2, 'detail')
      }
      break
    }
    case 'vasimr-plasma-thruster': {
      // Quartz axial plasma chamber + 5 superconducting solenoid rings + diverging magnetic plume
      surface(
        (u, v) => {
          const a = u * tau * 0.78 + 0.35
          const x = -72 + 144 * v
          const r = 14 + 16 * v * v
          return [x, r * cos(a), r * sin(a)]
        },
        24,
        14,
        'tissue',
        0.78,
      )
      for (let i = 0; i < 5; i++) {
        const x = -54 + i * 26
        const r = i === 4 ? 32 : 24
        thread((t) => [x, r * cos(tau * t), r * sin(tau * t)], 26, 3.8, i % 2 === 0 ? 'vein' : 'detail')
      }
      for (let k = 0; k < 6; k++) {
        const a = (tau * k) / 6
        thread(
          (t) => {
            const x = -66 + 158 * t
            const r = 5 + 32 * t * t * t
            return [x, r * cos(a), r * sin(a)]
          },
          20,
          1.4,
          'vein',
        )
      }
      break
    }
    case 'stellarator-w7x-coils': {
      // 5-fold helically twisted fusion plasma ribbon
      surface(
        (u, v) => {
          const a = u * tau
          const b = v * tau
          const R = 52 + 9 * cos(5 * a)
          const r = 11 + 3 * cos(5 * a)
          return [(R + r * cos(b)) * cos(a), 11 * sin(5 * a) + r * sin(b), (R + r * cos(b)) * sin(a)]
        },
        48,
        12,
        'vein',
        0.64,
      )
      // 15 sculpted non-planar modular coils
      for (let i = 0; i < 15; i++) {
        const a0 = (tau * i) / 15
        thread(
          (t) => {
            const b = t * tau
            const twist = a0 + 0.24 * sin(2 * b) * cos(5 * a0)
            const R = 52 + 9 * cos(5 * a0) + (22 + 5 * cos(5 * a0)) * cos(b)
            const y = 11 * sin(5 * a0) + 24 * sin(b)
            return [R * cos(twist), y, R * sin(twist)]
          },
          22,
          2.2,
          'detail',
        )
      }
      break
    }
    case 'klein-bottle-figure8': {
      // Exact figure-8 Klein bottle immersion
      surface(
        (u, v) => {
          const a = u * tau
          const b = v * tau
          const r = 2.4
          const c = r + cos(a / 2) * sin(b) - sin(a / 2) * sin(2 * b)
          return [c * cos(a) * 22, (sin(a / 2) * sin(b) + cos(a / 2) * sin(2 * b)) * 22, c * sin(a) * 22]
        },
        36,
        18,
        'tissue',
        0.74,
      )
      break
    }
    case 'trefoil-tubular-knot': {
      // Solid tubular (2,3) trefoil torus knot
      const knot = (t: number): Vec3 => {
        const a = t * tau
        return [(sin(a) + 2 * sin(2 * a)) * 24, (cos(a) - 2 * cos(2 * a)) * 24, -sin(3 * a) * 24]
      }
      surface(
        (u, v) => {
          const p = knot(u)
          const pNext = knot((u + 0.005) % 1)
          const T = unit([pNext[0] - p[0], pNext[1] - p[1], pNext[2] - p[2]])
          const ref: Vec3 = abs(T[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]
          const N = unit(cross(T, ref))
          const B = unit(cross(T, N))
          const b = v * tau
          const r = 10
          return [
            p[0] + r * (cos(b) * N[0] + sin(b) * B[0]),
            p[1] + r * (cos(b) * N[1] + sin(b) * B[1]),
            p[2] + r * (cos(b) * N[2] + sin(b) * B[2]),
          ]
        },
        48,
        10,
        'vein',
        0.86,
      )
      break
    }
    case 'fullerene-c60-buckyball': {
      // Geodesic frequency-2 fullerene carbon cage
      const phi = (1 + sqrt(5)) / 2
      const rawBaseV: Vec3[] = [
        [-1, phi, 0], [1, phi, 0], [-1, -phi, 0], [1, -phi, 0],
        [0, -1, phi], [0, 1, phi], [0, -1, -phi], [0, 1, -phi],
        [phi, 0, -1], [phi, 0, 1], [-phi, 0, -1], [-phi, 0, 1],
      ]
      const baseV: Vec3[] = rawBaseV.map(unit)
      const baseT: Array<[number, number, number]> = [
        [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11],
        [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
        [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9],
        [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1],
      ]
      for (const [ia, ib, ic] of baseT) {
        const a = baseV[ia], b = baseV[ib], c = baseV[ic]
        const ab = unit(add(a, b)), bc = unit(add(b, c)), ca = unit(add(c, a))
        for (const tri of [[a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]]) {
          const pts = tri.map((v) => times(v, 66))
          parts.push({ points: pts, ink: 'tissue', width: 0, opacity: 0.78 })
          segment(pts[0], pts[1], 1.4, 'detail')
          segment(pts[1], pts[2], 1.4, 'detail')
          segment(pts[2], pts[0], 1.4, 'detail')
        }
      }
      break
    }
    case 'gyroid-tpms-lattice': {
      // Shaded 3D Gyroid minimal-surface tile patch
      surface(
        (u, v) => {
          const x = (u - 0.5) * PI * 1.4
          const z = (v - 0.5) * PI * 1.4
          const y = sin(x) * cos(z) + 0.45 * sin(2 * x) * sin(2 * z)
          return [x * 32, y * 36, z * 32]
        },
        24,
        24,
        'vein',
        0.82,
      )
      break
    }
    case 'tourbillon-cage-escapement': {
      // Paired horological tourbillon carriage rings + 4 pillar posts + spiral hairspring
      for (const y of [-18, 18]) {
        thread((t) => [62 * cos(tau * t), y, 62 * sin(tau * t)], 36, 4.2, 'detail')
      }
      thread((t) => [0, -34 + 68 * t, 0], 10, 4.8, 'vein')
      for (let i = 0; i < 4; i++) {
        const a = (tau * i) / 4
        segment([62 * cos(a), -18, 62 * sin(a)], [62 * cos(a), 18, 62 * sin(a)], 3, 'vein')
        segment([0, 18, 0], [62 * cos(a), 18, 62 * sin(a)], 2, 'detail')
        segment([0, -18, 0], [62 * cos(a), -18, 62 * sin(a)], 2, 'detail')
      }
      thread(
        (t) => {
          const a = t * tau * 4
          const r = 10 + 38 * t
          return [r * cos(a), 0, r * sin(a)]
        },
        64,
        1.8,
        'vein',
      )
      break
    }
    case 'great-white-shark-profile': {
      // Hydrodynamic fusiform 3D shark hull + towering dorsal & crescent caudal fins
      surface(
        (u, v) => {
          const a = u * tau
          const x = -86 + 172 * v
          const r = 24 * sin(v * PI) * (1 - 0.28 * v) + 2
          return [x, r * 1.15 * sin(a), r * 0.78 * cos(a)]
        },
        22,
        20,
        'tissue',
        0.88,
      )
      // Dorsal fin & caudal tail fluke
      parts.push(
        { points: [[-10, -24, 0], [4, -68, 0], [22, -20, 0]], ink: 'detail', width: 0, opacity: 0.92 },
        { points: [[72, -6, 0], [98, -46, 0], [88, 0, 0], [96, 38, 0], [72, 6, 0]], ink: 'vein', width: 0, opacity: 0.9 },
      )
      for (const s of [-1, 1] as const) {
        parts.push({ points: [[-26, 12, s * 14], [4, 24, s * 62], [20, 18, s * 48], [6, 12, s * 14]], ink: 'tissue', width: 0, opacity: 0.88 })
      }
      break
    }
    case 'atp-synthase-rotary-motor': {
      // F0 membrane c-ring rotor + central gamma axle + hexameric F1 catalytic crown
      thread((t) => [0, -68 + 114 * t, 0], 14, 5.2, 'vein')
      for (let i = 0; i < 10; i++) {
        const a = (tau * i) / 10
        thread((t) => [28 * cos(a), 32 + 34 * t, 28 * sin(a)], 6, 4.8, i % 2 === 0 ? 'tissue' : 'detail')
      }
      for (let i = 0; i < 6; i++) {
        const a = (tau * i) / 6
        shell([28 * cos(a), -36, 28 * sin(a)], 16, 24, 16, i % 2 === 0 ? 'vein' : 'tissue', 0.88)
      }
      // Peripheral b-subunit stator arm
      thread((t) => [48 + 14 * sin(t * PI), -54 + 108 * t, 0], 16, 3.6, 'detail')
      break
    }
    case 'arcology-stepped-ziggurat': {
      // 6 stepped brutalist ziggurat arcology terraces + axial comms spire
      for (let i = 0; i < 6; i++) {
        const w = 78 - i * 11
        const y0 = 56 - i * 18
        const y1 = y0 - 15
        const pts0: Vec3[] = [[-w, y0, -w * 0.78], [w, y0, -w * 0.78], [w, y0, w * 0.78], [-w, y0, w * 0.78]]
        const pts1: Vec3[] = [[-w, y1, -w * 0.78], [w, y1, -w * 0.78], [w, y1, w * 0.78], [-w, y1, w * 0.78]]
        parts.push({ points: pts1, ink: i === 5 ? 'vein' : 'tissue', width: 0, opacity: 0.88 })
        for (let k = 0; k < 4; k++) {
          const kn = (k + 1) % 4
          parts.push({ points: [pts0[k], pts0[kn], pts1[kn], pts1[k]], ink: i % 2 === 0 ? 'tissue' : 'detail', width: 0, opacity: 0.84 })
          segment(pts1[k], pts1[kn], 1.4, 'detail')
        }
      }
      thread((t) => [0, -52 - 34 * t, 0], 8, 3.2, 'vein', true)
      break
    }
    case 'turbofan-bypass-cutaway': {
      // Cutaway outer bypass nacelle + central gas-generator core + 12 wide-chord fan blades
      surface(
        (u, v) => {
          const a = u * tau * 0.65 + 0.5
          const x = -66 + 132 * v
          const r = 46 + 8 * sin(v * PI) - 10 * v
          return [x, r * cos(a), r * sin(a)]
        },
        24,
        12,
        'tissue',
        0.82,
      )
      surface(
        (u, v) => {
          const a = u * tau
          const x = -72 + 150 * v
          const r = 24 * sin(v * PI * 0.92) + 4
          return [x, r * cos(a), r * sin(a)]
        },
        20,
        14,
        'vein',
        0.84,
      )
      for (let i = 0; i < 12; i++) {
        const a = (tau * i) / 12
        const a2 = a + 0.24
        parts.push({
          points: [
            [-50, 14 * cos(a), 14 * sin(a)],
            [-46, 44 * cos(a), 44 * sin(a)],
            [-38, 44 * cos(a2), 44 * sin(a2)],
            [-42, 14 * cos(a2), 14 * sin(a2)],
          ],
          ink: i % 2 === 0 ? 'vein' : 'detail',
          width: 0,
          opacity: 0.9,
        })
      }
      break
    }
    case 'concorde-supersonic-sst': {
      // Needle-nosed fuselage with droop snoot + ogival double-delta wing + tail fin + underwing nacelles
      surface(
        (u, v) => {
          const a = u * tau
          const x = -98 + v * 196
          const r = 11.5 * Math.pow(sin(v * PI), 0.58)
          const droop = v < 0.14 ? (0.14 - v) * 34 : 0
          return [x, r * sin(a) + droop, r * cos(a)]
        },
        16,
        18,
        'tissue',
        0.92,
      )
      for (const s of [-1, 1] as const) {
        parts.push({
          points: [
            [-54, 4, s * 10],
            [-14, 5, s * 24],
            [42, 6, s * 66],
            [76, 6, s * 62],
            [82, 5, s * 11],
          ],
          ink: 'tissue',
          width: 0,
          opacity: 0.9,
        })
        parts.push({
          points: [[36, 10, s * 20], [72, 10, s * 20], [72, 18, s * 28], [36, 18, s * 28]],
          ink: 'vein',
          width: 0,
          opacity: 0.9,
        })
      }
      parts.push({ points: [[44, -6, 0], [84, -46, 0], [92, -44, 0], [88, -5, 0]], ink: 'vein', width: 0, opacity: 0.92 })
      break
    }
    case 'sr71-blackbird-mach3': {
      // Blended chined fuselage + twin mid-wing shock-cone nacelles + inward-canted fins
      surface(
        (u, v) => {
          const a = u * tau
          const x = -96 + v * 192
          const rx = (12 + 12 * sin(v * PI)) * Math.pow(sin(v * PI), 0.45)
          const ry = 10 * Math.pow(sin(v * PI), 0.55)
          return [x, ry * sin(a), rx * cos(a)]
        },
        16,
        16,
        'detail',
        0.92,
      )
      for (const s of [-1, 1] as const) {
        parts.push({
          points: [[-42, 2, s * 14], [18, 3, s * 62], [74, 3, s * 54], [84, 2, s * 14]],
          ink: 'tissue',
          width: 0,
          opacity: 0.88,
        })
        surface(
          (u, v) => {
            const a = u * tau
            const x = -6 + v * 84
            const r = 10.5 * (0.4 + 0.6 * sin(v * PI * 0.85))
            return [x, r * sin(a) + 2, s * 36 + r * cos(a)]
          },
          12,
          10,
          'vein',
          0.9,
        )
        parts.push({
          points: [[34, -4, s * 36], [62, -36, s * 28], [76, -34, s * 29], [72, -4, s * 36]],
          ink: 'vein',
          width: 0,
          opacity: 0.9,
        })
      }
      break
    }
    case 'f1-ground-effect-car': {
      // Narrow monocoque nose + sculpted sidepods + 4 wide slick tires + front/rear aero wings
      surface(
        (u, v) => {
          const a = u * tau
          const x = -88 + v * 168
          const rw = 8 + 16 * sin(v * PI)
          const rh = 7 + 9 * sin(v * PI * 0.85)
          return [x, rh * sin(a), rw * cos(a)]
        },
        14,
        14,
        'tissue',
        0.9,
      )
      // Front & rear wings
      parts.push(
        { points: [[-94, 12, -44], [-80, 12, -44], [-80, 12, 44], [-94, 12, 44]], ink: 'vein', width: 0, opacity: 0.94 },
        { points: [[64, -22, -32], [82, -26, -32], [82, -26, 32], [64, -22, 32]], ink: 'vein', width: 0, opacity: 0.94 },
      )
      for (const sx of [-54, 48] as const) {
        for (const sz of [-40, 40] as const) {
          surface(
            (u, v) => {
              const a = u * tau
              return [sx + 16 * cos(a), 8 + 16 * sin(a), sz + (v - 0.5) * 16]
            },
            14,
            4,
            'detail',
            0.94,
          )
        }
      }
      break
    }
    case 'grand-piano-harp': {
      // Curved S-rim piano case + open lid + cast-iron harp strings + 3 turned legs
      const rim: Vec3[] = [
        [-68, 0, -42], [-68, 0, 42], [-18, 0, 42], [12, 0, 26], [56, 0, 20], [74, 0, -4], [60, 0, -34], [14, 0, -42],
      ]
      parts.push({ points: rim, ink: 'tissue', width: 0, opacity: 0.9 })
      parts.push({ points: rim.map(([x, y, z]) => [x, y + 16, z] as Vec3), ink: 'detail', width: 0, opacity: 0.88 })
      for (let i = 0; i < rim.length; i++) {
        const a = rim[i], b = rim[(i + 1) % rim.length]
        parts.push({ points: [a, b, [b[0], b[1] + 16, b[2]], [a[0], a[1] + 16, a[2]]], ink: 'tissue', width: 0, opacity: 0.86 })
      }
      // Raised angled lid
      parts.push({
        points: rim.map(([x, , z]) => [x, -4 - (z + 42) * 0.58, z] as Vec3),
        ink: 'detail',
        width: 0,
        opacity: 0.78,
      })
      for (let s = 0; s < 14; s++) {
        const u = s / 13
        segment([-54, -2, -32 + u * 64], [58 - u * 40, -2, -26 + u * 44], 1.2, 'vein')
      }
      for (const [lx, lz] of [[-56, -34], [-56, 34], [52, -6]] as const) {
        thread((t) => [lx, 16 + t * 48, lz], 6, 4.4, 'detail')
      }
      break
    }
    case 'brass-armillary-sphere': {
      // Nested tilted meridian, equatorial & ecliptic rings around central Earth sphere on pedestal
      shell([0, -4, 0], 16, 16, 16, 'vein', 0.94)
      const tilts: Array<[number, number, number, Ink]> = [
        [62, 0, 0, 'tissue'],
        [56, 0.41, 0.3, 'vein'],
        [50, 1.57, 0, 'tissue'],
        [44, 0.85, 1.1, 'detail'],
      ]
      for (const [r, rx, ry, ink] of tilts) {
        thread(
          (t) => {
            const a = t * tau
            const x0 = r * cos(a)
            const y0 = r * sin(a) * cos(rx)
            const z0 = r * sin(a) * sin(rx)
            return [x0 * cos(ry) + z0 * sin(ry), y0 - 4, -x0 * sin(ry) + z0 * cos(ry)]
          },
          36,
          3.2,
          ink,
        )
      }
      thread((t) => [0, -70 + t * 140, 0], 10, 2.2, 'detail')
      surface((u, v) => {
        const a = u * tau
        const r = 10 + v * 28
        return [r * cos(a), 64 + v * 16, r * sin(a)]
      }, 18, 4, 'tissue', 0.9)
      break
    }
    case 't-rex-cranial-jaw': {
      // Sculpted box-snout theropod cranium + articulated mandible + antorbital fenestrae + tooth row
      surface(
        (u, v) => {
          const a = u * tau
          const x = -72 + v * 144
          const h = 34 * (1 - 0.55 * v) * (0.4 + 0.6 * sin(v * PI))
          const w = 24 * (1 - 0.55 * v) * (0.5 + 0.5 * sin(v * PI))
          return [x, -16 + h * sin(a), w * cos(a)]
        },
        16,
        14,
        'tissue',
        0.92,
      )
      // Articulated lower mandible jaw
      surface(
        (u, v) => {
          const a = u * tau
          const x = -54 + v * 120
          const h = 12 * (1 - 0.35 * v)
          const w = 16 * (1 - 0.45 * v)
          return [x, 22 + v * 18 + h * sin(a), w * cos(a)]
        },
        12,
        12,
        'tissue',
        0.9,
      )
      // Paired upper & lower serrated tooth rows
      for (let i = 0; i < 8; i++) {
        const x = -10 + i * 10
        for (const s of [-1, 1] as const) {
          segment([x, 6, s * 10], [x + 2, 18, s * 9], 2.2, 'vein')
          segment([x, 28 + i * 1.4, s * 8], [x + 1, 18 + i * 1.4, s * 8], 1.8, 'detail')
        }
      }
      break
    }
    case 'woolly-mammoth-tusks': {
      // High-domed woolly mammoth cranium/torso silhouette in 3D + twin sweeping spiral ivory tusks
      shell([-24, -18, 0], 34, 38, 28, 'tissue', 0.9)
      shell([18, 4, 0], 46, 36, 32, 'tissue', 0.88)
      // Trunk curve
      thread((t) => [-54 - 24 * sin(t * PI * 0.7), -4 + t * 72, 0], 18, 7.5, 'detail')
      // Twin dramatic double-curved ivory tusks
      for (const s of [-1, 1] as const) {
        thread(
          (t) => [
            -46 - 48 * sin(t * PI * 0.85),
            6 + 44 * sin(t * PI) - t * 28,
            s * (14 + 34 * sin(t * PI * 0.9)),
          ],
          24,
          4.8,
          'vein',
        )
      }
      for (const [lx, lz] of [[-12, -18], [-12, 18], [42, -16], [42, 16]] as const) {
        thread((t) => [lx, 26 + t * 44, lz], 8, 7.2, 'detail')
      }
      break
    }
    case 'bishop-ring-habitat': {
      // Wide open-air centrifugal orbital ring + inner retaining rim walls + radial tension spokes
      surface(
        (u, v) => {
          const a = u * tau
          const r = 74
          const y = (v - 0.5) * 44
          return [r * cos(a), y, r * sin(a)]
        },
        36,
        6,
        'tissue',
        0.88,
      )
      for (const y of [-22, 22] as const) {
        thread((t) => [74 * cos(t * tau), y, 74 * sin(t * tau)], 36, 3.2, 'vein')
        thread((t) => [66 * cos(t * tau), y, 66 * sin(t * tau)], 36, 2.2, 'detail')
      }
      for (let i = 0; i < 8; i++) {
        const a = (tau * i) / 8
        segment([74 * cos(a), -22, 74 * sin(a)], [74 * cos(a), 22, 74 * sin(a)], 2.2, 'vein')
      }
      break
    }
    case 'bernal-sphere-habitat': {
      // Central rotating habitation sphere + agricultural torus + angled solar-mirror collector petals
      shell([0, 0, 0], 34, 34, 34, 'tissue', 0.9)
      thread((t) => [0, -76 + t * 152, 0], 14, 4.5, 'detail')
      surface(
        (u, v) => {
          const a = u * tau
          const b = v * tau
          const r = 60 + 9 * cos(b)
          return [r * cos(a), 9 * sin(b), r * sin(a)]
        },
        28,
        10,
        'vein',
        0.86,
      )
      for (let i = 0; i < 6; i++) {
        const a = (tau * i) / 6
        const a2 = a + 0.34
        parts.push({
          points: [
            [18 * cos(a), -44, 18 * sin(a)],
            [52 * cos(a), -68, 52 * sin(a)],
            [52 * cos(a2), -68, 52 * sin(a2)],
            [18 * cos(a2), -44, 18 * sin(a2)],
          ],
          ink: i % 2 === 0 ? 'vein' : 'detail',
          width: 0,
          opacity: 0.88,
        })
      }
      break
    }
    case 'magnetron-anode-cavities': {
      // Copper anode block ring + central cathode rod + 8 coupled microwave resonant cylinders
      surface(
        (u, v) => {
          const a = u * tau
          return [66 * cos(a), (v - 0.5) * 44, 66 * sin(a)]
        },
        28,
        4,
        'tissue',
        0.82,
      )
      surface(
        (u, v) => {
          const a = u * tau
          return [12 * cos(a), (v - 0.5) * 62, 12 * sin(a)]
        },
        14,
        4,
        'vein',
        0.94,
      )
      for (let i = 0; i < 8; i++) {
        const a = (tau * i) / 8
        const cx = 42 * cos(a), cz = 42 * sin(a)
        surface(
          (u, v) => {
            const b = u * tau
            return [cx + 10 * cos(b), (v - 0.5) * 48, cz + 10 * sin(b)]
          },
          10,
          3,
          i % 2 === 0 ? 'vein' : 'detail',
          0.9,
        )
      }
      break
    }
    case 'caffeine-purine-3d': {
      // 3D ball-and-stick caffeine alkaloid with color-coded nitrogen/oxygen accents
      const s = 26
      const pts: Array<[Vec3, Ink, number]> = [
        [[-s, s * 0.52, 0], 'vein', 8], [[-s, -s * 0.52, 0], 'tissue', 7], [[-s * 0.1, -s * 1.04, 0], 'vein', 8],
        [[s * 0.8, -s * 0.52, 0], 'tissue', 7], [[s * 0.8, s * 0.52, 0], 'tissue', 7], [[-s * 0.1, s * 1.04, 0], 'tissue', 7],
        [[s * 1.75, s * 0.82, 0], 'vein', 8], [[s * 2.34, 0, 0], 'tissue', 7], [[s * 1.75, -s * 0.82, 0], 'vein', 8],
        [[-s * 1.88, -s * 1.02, 0], 'vein', 8.5], [[-s * 0.1, s * 2.02, 0], 'vein', 8.5],
        [[-s * 1.92, s * 1.06, 8], 'detail', 6.5], [[-s * 0.1, -s * 2.04, -8], 'detail', 6.5], [[s * 2.08, s * 1.78, 8], 'detail', 6.5],
      ]
      const edges: Array<[number, number]> = [
        [0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0], [4, 6], [6, 7], [7, 8], [8, 3],
        [1, 9], [5, 10], [0, 11], [2, 12], [6, 13],
      ]
      for (const [a, b] of edges) segment(pts[a][0], pts[b][0], 3.2, 'detail')
      for (const [p, ink, r] of pts) dot(p, r, ink)
      break
    }
    case 'ferrocene-sandwich-3d': {
      // Central iron(II) sphere sandwiched between twin staggered aromatic cyclopentadienyl pentagons
      shell([0, 0, 0], 18, 18, 18, 'vein', 0.96)
      for (let d = 0; d < 2; d++) {
        const y = d === 0 ? -42 : 42
        const ph = d === 0 ? 0 : PI / 5
        const ring: Vec3[] = []
        for (let i = 0; i < 5; i++) {
          const a = ph + (tau * i) / 5
          ring.push([46 * cos(a), y, 46 * sin(a)])
        }
        parts.push({ points: ring, ink: 'tissue', width: 0, opacity: 0.72 })
        for (let i = 0; i < 5; i++) {
          segment(ring[i], ring[(i + 1) % 5], 3.4, 'detail')
          segment([0, 0, 0], ring[i], 2.2, 'vein', 0.78)
          dot(ring[i], 7.5, 'tissue')
        }
      }
      break
    }
    case 'pantheon-coffered-dome': {
      // Three-quarter cutaway Roman rotunda drum + hemispherical dome + central oculus ring + portico columns
      surface(
        (u, v) => {
          const a = u * tau * 0.74 + 0.5
          const b = v * PI * 0.42
          const r = 64 * cos(b)
          return [r * cos(a), 6 - 58 * sin(b), r * sin(a)]
        },
        26,
        12,
        'tissue',
        0.9,
      )
      surface(
        (u, v) => {
          const a = u * tau * 0.74 + 0.5
          return [64 * cos(a), 6 + v * 46, 64 * sin(a)]
        },
        26,
        6,
        'detail',
        0.88,
      )
      thread((t) => [16 * cos(t * tau), -52, 16 * sin(t * tau)], 24, 3.2, 'vein')
      for (let c = -2; c <= 2; c++) {
        thread((t) => [c * 14, 12 + t * 40, 74], 6, 3.6, 'vein')
      }
      break
    }
    case 'eva-manned-maneuvering-unit': {
      // Orbital MMU propulsion pack + four corner thruster quads + twin extended hand-controller armrests
      const box = (cx: number, cy: number, cz: number, sx: number, sy: number, sz: number, ink: Ink) => {
        const hx = sx / 2, hy = sy / 2, hz = sz / 2
        const f: Vec3[][] = [
          [[cx - hx, cy - hy, cz + hz], [cx + hx, cy - hy, cz + hz], [cx + hx, cy + hy, cz + hz], [cx - hx, cy + hy, cz + hz]],
          [[cx - hx, cy - hy, cz - hz], [cx + hx, cy - hy, cz - hz], [cx + hx, cy + hy, cz - hz], [cx - hx, cy + hy, cz - hz]],
          [[cx - hx, cy - hy, cz - hz], [cx - hx, cy - hy, cz + hz], [cx - hx, cy + hy, cz + hz], [cx - hx, cy + hy, cz - hz]],
          [[cx + hx, cy - hy, cz - hz], [cx + hx, cy - hy, cz + hz], [cx + hx, cy + hy, cz + hz], [cx + hx, cy + hy, cz - hz]],
          [[cx - hx, cy - hy, cz - hz], [cx + hx, cy - hy, cz - hz], [cx + hx, cy - hy, cz + hz], [cx - hx, cy - hy, cz + hz]],
          [[cx - hx, cy + hy, cz - hz], [cx + hx, cy + hy, cz - hz], [cx + hx, cy + hy, cz + hz], [cx - hx, cy + hy, cz + hz]],
        ]
        for (const pts of f) parts.push({ points: pts, ink, width: 0, opacity: 0.9 })
      }
      box(0, 0, -24, 62, 78, 28, 'tissue')
      for (const sx of [-36, 36] as const) {
        for (const sy of [-34, 34] as const) box(sx, sy, -24, 12, 12, 16, 'vein')
        box(sx * 0.72, 16, 16, 10, 12, 58, 'detail')
        thread((t) => [sx * 0.72, 10 - t * 18, 42], 6, 3.2, 'vein')
      }
      break
    }
    case 'aizawa-strange-attractor': {
      // Live RK4 3D toroidal-sphere strange attractor rendered as a continuous depth-shaded ribbon
      const a = 0.95, b = 0.7, c = 0.6, d = 3.5, e = 0.25, f = 0.1
      let x = 0.1, y = 0, z = 0
      const dt = 0.018
      const trail: Vec3[] = []
      for (let i = 0; i < 980; i++) {
        const dx = (z - b) * x - d * y
        const dy = d * x + (z - b) * y
        const dz = c + a * z - (z * z * z) / 3 - (x * x + y * y) * (1 + e * z) + f * z * x * x * x
        x += dx * dt
        y += dy * dt
        z += dz * dt
        if (i >= 140) trail.push([x * 48, -z * 48 + 16, y * 48])
      }
      for (let i = 0; i + 1 < trail.length; i++) {
        segment(trail[i], trail[i + 1], i > trail.length * 0.68 ? 2.1 : 1.4, i > trail.length * 0.68 ? 'vein' : 'tissue', 0.88)
      }
      break
    }
    default:
      throw new Error('Unknown spatial study')
  }
  return parts
}

function hexToRgb(hex: string): [number, number, number] {
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)]
}

function mixHex(a: string, b: string, t: number): string {
  const k = Math.max(0, Math.min(1, t))
  const [r1, g1, b1] = hexToRgb(a)
  const [r2, g2, b2] = hexToRgb(b)
  const ch = (x: number, y: number) => Math.round(x + (y - x) * k).toString(16).padStart(2, '0')
  return `#${ch(r1, r2)}${ch(g1, g2)}${ch(b1, b2)}`
}

function palette(id: SpatialId, dark: boolean): Record<Ink, string> {
  const tags = STUDY_REGISTRY.get(id)!.tags
  const green = tags.includes('botanical')
  const blue =
    tags.includes('marine') ||
    tags.includes('optics') ||
    tags.includes('mineralogy') ||
    tags.includes('scifi') ||
    tags.includes('quantum') ||
    id === 'diatom-valve' ||
    id === 'double-helix' ||
    id === 'iris-fibres'
  const brass = tags.includes('horology') || tags.includes('architecture')
  return {
    detail: dark ? '#d6e4df' : green ? '#1b4435' : blue ? '#183850' : brass ? '#26313a' : '#432f34',
    light: dark ? '#fff6df' : '#fff0cf',
    tissue: green ? '#6ea168' : blue ? '#459aa5' : brass ? '#b89464' : '#cf886d',
    vein: green
      ? dark
        ? '#c4dd7e'
        : '#4d7938'
      : blue
        ? dark
          ? '#87dbe0'
          : '#136d80'
        : brass
          ? dark
            ? '#f0b673'
            : '#a54a1f'
          : dark
            ? '#ff9980'
            : '#b63e2d',
  }
}

export function spatialSvg(id: SpatialId, view: View, theme: 'dark' | 'light', parts = spatialModel(id)) {
  const { yaw, pitch, roll, zoom, x, y, perspective, shading } = view
  if (
    ![yaw, pitch, roll, zoom, x, y].every(Number.isFinite) ||
    zoom < 0.5 ||
    zoom > 5 ||
    abs(x) > 500 ||
    abs(y) > 500 ||
    (perspective !== undefined && (!Number.isFinite(perspective) || perspective < 0 || perspective > 1)) ||
    (shading !== undefined && shading !== 'shaded' && shading !== 'engraved') ||
    !spatialIds.includes(id)
  )
    throw new Error('Invalid camera')
  if (theme !== 'dark' && theme !== 'light') throw new Error('Invalid theme')
  const dark = theme === 'dark'
  const colors = palette(id, dark)
  const size = round(250 / zoom)
  const persp = perspective ?? 0
  const dist = persp > 0 ? 780 - 380 * persp : 0
  const project = (v: Vec3): Vec3 => {
    if (dist <= 0) return v
    const k = dist / Math.max(90, dist - v[2])
    return [v[0] * k, v[1] * k, v[2]]
  }
  const order = parts
    .map((part) => {
      const rot = part.points.map((p) => rotate(p, view))
      const pts = dist > 0 ? rot.map(project) : rot
      const z = rot.reduce((v, p) => v + p[2], 0) / rot.length
      return { part, rot, pts, z }
    })
    .sort((a, b) => a.z - b.z)

  const keyLight = unit([-0.44, -0.62, 0.65])
  const fillLight = unit([0.56, 0.36, 0.34])
  const halfVec = unit(add(keyLight, [0, 0, 1]))
  const shadowBase = dark ? '#0e161b' : colors.detail
  const engravedMode = shading === 'engraved'
  const used = new Set<Ink>()

  // Subtle analytical soft ground shadow footprint in shaded mode (transparent radial gradient)
  let shadowMarkup = ''
  if (!engravedMode && order.length > 0) {
    let minX = Infinity
    let maxX = -Infinity
    let maxY = -Infinity
    for (const item of order) {
      for (const pt of item.pts) {
        if (pt[0] < minX) minX = pt[0]
        if (pt[0] > maxX) maxX = pt[0]
        if (pt[1] > maxY) maxY = pt[1]
      }
    }
    if (Number.isFinite(minX) && maxX > minX) {
      const scx = round((minX + maxX) * 0.5 + 8)
      const scy = round(maxY + 12)
      const srx = round(Math.max(24, (maxX - minX) * 0.44))
      const sry = round(Math.max(7, srx * 0.16))
      shadowMarkup = `<ellipse cx="${scx}" cy="${scy}" rx="${srx}" ry="${sry}" fill="url(#ground-ao)"/>`
    }
  }

  // Approximate depth-based crevice ambient occlusion: facets nestled deeper inside the Z envelope darken gently
  let zMin = Infinity
  let zMax = -Infinity
  for (const item of order) {
    if (item.z < zMin) zMin = item.z
    if (item.z > zMax) zMax = item.z
  }
  const zSpan = Math.max(1, zMax - zMin)

  const paths = order
    .map(({ part, rot, pts, z }) => {
      const [p, q] = pts
      const color = colors[part.ink]
      const point = (v: Vec3) => round(v[0]) + ' ' + round(v[1])
      if (pts.length === 1) {
        used.add(part.ink)
        const radius = dist > 0 ? round(part.width * (dist / Math.max(90, dist - z))) : part.width
        return `<circle cx="${round(p[0])}" cy="${round(p[1])}" r="${radius}" fill="url(#${part.ink})" opacity="${part.opacity}"/>`
      }
      if (pts.length === 2) {
        const depth = Math.min(1, Math.max(0, (z + 105) / 210))
        const strokeColor = engravedMode ? (part.ink === 'vein' ? colors.vein : colors.detail) : color
        return `<path d="M${point(p)}L${point(q)}" stroke="${strokeColor}" stroke-width="${round(part.width * (0.85 + 0.28 * depth))}" opacity="${round((0.46 + 0.54 * depth) * part.opacity)}"/>`
      }
      // Compute surface normal from unprojected rotated 3D coordinates for accurate lighting.
      let normal = unit(cross(add(rot[1], times(rot[0], -1)), add(rot[2], times(rot[0], -1))))
      if (normal[2] < 0) normal = times(normal, -1)
      const key = Math.max(0, normal[0] * keyLight[0] + normal[1] * keyLight[1] + normal[2] * keyLight[2])
      const fill = Math.max(0, normal[0] * fillLight[0] + normal[1] * fillLight[1] + normal[2] * fillLight[2])
      const spec = Math.max(0, normal[0] * halfVec[0] + normal[1] * halfVec[1] + normal[2] * halfVec[2]) ** 18
      const fresnel = (1 - Math.abs(normal[2])) ** 2.2
      // Depth-based crevice occlusion (inner/recessed facets receive soft AO darkening)
      const depthNorm = (z - zMin) / zSpan
      const ao = 0.74 + 0.26 * depthNorm

      if (engravedMode) {
        const shadeVal = 1 - Math.min(1, (0.2 + 0.8 * key) * ao)
        const fillOp = round(Math.max(0.05, Math.min(0.55, shadeVal * 0.48 * part.opacity)))
        const inkCol = part.ink === 'vein' ? colors.vein : colors.detail
        return `<path d="M${pts.map(point).join('L')}Z" fill="${inkCol}" fill-opacity="${fillOp}" stroke="${inkCol}" stroke-width="${round(0.32 + 0.35 * fresnel)}" stroke-opacity="${round(0.45 + 0.45 * fresnel)}"/>`
      }

      // 3-point RGB + Crevice AO + Blinn-Phong specular + Fresnel rim shading in pure hex colors.
      const diffuse = Math.min(1, (0.2 + 0.74 * key + 0.18 * fill) * ao)
      const litBase = mixHex(shadowBase, color, 0.34 + 0.66 * diffuse)
      const highlightMix = Math.min(0.7, spec * 0.58 + fresnel * 0.24)
      const shadedFill = mixHex(litBase, colors.light, highlightMix)
      const rimStroke = fresnel > 0.56 ? mixHex(litBase, colors.detail, 0.48) : shadedFill
      const opacity = round(Math.min(1, part.opacity * (0.72 + 0.28 * diffuse + 0.14 * fresnel)))
      return `<path d="M${pts.map(point).join('L')}Z" fill="${shadedFill}" stroke="${rimStroke}" stroke-width="${fresnel > 0.56 ? '.38' : '.22'}" opacity="${opacity}"/>`
    })
    .join('')
  const shadowDef = shadowMarkup
    ? `<radialGradient id="ground-ao" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="${colors.detail}" stop-opacity="${dark ? '.28' : '.16'}"/><stop offset="70%" stop-color="${colors.detail}" stop-opacity="${dark ? '.1' : '.05'}"/><stop offset="100%" stop-color="${colors.detail}" stop-opacity="0"/></radialGradient>`
    : ''
  const defs =
    shadowDef +
    [...used]
      .map(
        (ink) =>
          `<radialGradient id="${ink}" cx="34%" cy="27%" r="75%"><stop stop-color="#fff" stop-opacity=".88"/><stop offset=".38" stop-color="${colors[ink]}"/><stop offset="1" stop-color="${colors.detail}"/></radialGradient>`,
      )
      .join('')
  const recipeView: View = {
    yaw,
    pitch,
    roll,
    zoom,
    x,
    y,
    ...(perspective !== undefined ? { perspective } : {}),
    ...(shading !== undefined ? { shading } : {}),
  }
  const recipe = {
    version: 1,
    study: id,
    projection: persp > 0 ? 'perspective' : 'orthographic',
    theme,
    view: recipeView,
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="750" viewBox="${round(-0.6 * size - x)} ${round(-0.5 * size - y)} ${round(1.2 * size)} ${size}"><title>${STUDY_REGISTRY.get(id)!.title} · 3D view</title><desc>Illustrative model, ${recipe.projection} projection. Not to scale.</desc><metadata>${JSON.stringify(recipe)}</metadata><defs>${defs}</defs>${shadowMarkup}<g stroke-linejoin="round" stroke-linecap="round">${paths}</g></svg>`
}
