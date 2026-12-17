import { MinimalSoapFilmDiagram } from '../../../../components/lab/spatial/diagrams/minimal-soap-film'
import { TAU } from '../geometry'
import type { SpatialStill } from '../graduate-studies'
import {
  STOP_DISCS,
  STOP_EQUILIBRIUM,
  STOP_PINCH,
  STOP_SADDLE,
  catenoidRadius,
  filmFrameState,
  type ProfilePoint,
} from '../models/minimal-soap-film'
import type { SpatialLesson, SpatialLine, SpatialPoint, SpatialSurface, Vec3 } from '../types'

const BLUE = '#4c9be8'
const CYAN = '#55e6d0'
const AMBER = '#ffc46b'
const ROSE = '#ff9ec4'
const WHITE = '#eff8ff'
const GREY = '#9199ae'

/** World units per lower ring radius R₁ = R. Keeps all geometry well within ±3.15 world units. */
export const WORLD_SCALE = 2.15

/**
 * Azimuth angle that sits exactly horizontal (broadside, zero vertical skew) in the default
 * perspective view, so the Lindelöf ring tangents read with no foreshortening.
 */
const BROADSIDE = Math.atan2(0.56, 0.83)

/** Proper right-handed rotation taking model (r cos φ, r sin φ, z) to world (x, y up, z). */
export const toWorldCyl = (r: number, z: number, phi: number): Vec3 => [
  WORLD_SCALE * r * Math.cos(phi),
  WORLD_SCALE * z,
  -WORLD_SCALE * r * Math.sin(phi),
]

/** Build a horizontal circle of radius r at axial height z. */
function horizontalRing(r: number, z: number, segments = 64): Vec3[] {
  return Array.from({ length: segments + 1 }, (_, i) => toWorldCyl(r, z, (TAU * i) / segments))
}

/** Build a revolved triangulated surface from a meridian profile [(r, z), ...]. */
function revolveSurface(profile: ProfilePoint[], nu: number, color: string, opacity: number): SpatialSurface {
  const m = profile.length
  const vertices: Vec3[] = []
  const indices: number[] = []
  for (let i = 0; i < nu; i++) {
    const phi = (TAU * i) / nu
    const c = Math.cos(phi)
    const s = Math.sin(phi)
    for (let j = 0; j < m; j++) {
      const [r, z] = profile[j]
      vertices.push([WORLD_SCALE * r * c, WORLD_SCALE * z, -WORLD_SCALE * r * s])
    }
  }
  for (let i = 0; i < nu; i++) {
    const next = (i + 1) % nu
    for (let j = 0; j < m - 1; j++) {
      const a = i * m + j
      const b = next * m + j
      const c = i * m + j + 1
      const d = next * m + j + 1
      if (profile[j][0] > 1e-6) indices.push(a, b, c)
      if (profile[j + 1][0] > 1e-6) indices.push(c, b, d)
    }
  }
  return { vertices, indices, color, opacity }
}

/** Sample meridian polyline [(r, z), ...] along azimuth phi. */
function meridianLine(profile: ProfilePoint[], phi: number): Vec3[] {
  return profile.map(([r, z]) => toWorldCyl(r, z, phi))
}

export const lesson: SpatialLesson = {
  slug: 'minimal-soap-film',
  blogSlug: 'why-a-soap-film-snaps-before-the-rings-are-two-radii-apart',
  title: 'Catenoid soap film collapse',
  category: 'maths',
  description: 'Pull two coaxial soap-film rings apart until the stable catenoid turns metastable and snaps into two flat discs.',
  accent: BLUE,
  diagram: MinimalSoapFilmDiagram,
  cameraDistance: 7.2,
  inspectionStart: STOP_EQUILIBRIUM,
  timelineLabel: 'Animation timeline · pinch across the unstable saddle barrier to two Goldschmidt discs',
  defaults: { separation: 0.58, ratio: 1, unstable: 1 },
  controls: [
    { key: 'separation', label: 'Half-separation h/R', min: 0.2, max: 0.75, step: 0.01 },
    { key: 'ratio', label: 'Top ring radius ratio R₂/R₁', min: 0.6, max: 1, step: 0.05 },
    {
      key: 'unstable',
      label: 'Inner unstable branch',
      min: 0,
      max: 1,
      step: 1,
      choices: [{ label: 'Hide', value: 0 }, { label: 'Show', value: 1 }],
    },
  ],
  presets: [
    { label: 'Metastable film (h = 0.58)', params: { separation: 0.58, ratio: 1, unstable: 1 } },
    { label: 'Globally stable (h = 0.40)', params: { separation: 0.4, ratio: 1, unstable: 1 } },
    { label: 'Brink of fold (h = 0.66)', params: { separation: 0.66, ratio: 1, unstable: 1 } },
    { label: 'Snapped to discs (h = 0.75)', params: { separation: 0.75, ratio: 1, unstable: 1 } },
  ],
  stops: [
    { label: 'Equilibrium film', fraction: STOP_EQUILIBRIUM },
    { label: 'Saddle neck (barrier)', fraction: STOP_SADDLE },
    { label: 'Neck pinch-off', fraction: STOP_PINCH },
    { label: 'Goldschmidt discs', fraction: STOP_DISCS },
  ],
  legend: [
    { color: BLUE, label: 'Soap film surface (catenoid, pinching neck, or flat discs)' },
    { color: CYAN, label: 'Active neck waist circle and pinch point' },
    { color: AMBER, label: 'Ghost inner unstable catenoid (area-barrier saddle)' },
    { color: ROSE, label: 'Lindelöf ring tangents (meet the axis at the fold)' },
    { color: WHITE, label: 'Coaxial boundary rings at z = ±h' },
    { color: GREY, label: 'Symmetry axis' },
  ],
  explanation: 'Two white coaxial rings at z = ±h span a blue minimal soap film. Below the Goldschmidt crossover h_g = 0.528 R the outer catenoid has less area than two flat discs; between 0.528 R and the fold h_c = 0.663 R it has more area yet survives metastably behind the amber inner unstable catenoid. The rose tangents at the rings close onto the symmetry axis as h approaches h_c, and beyond h_c the catenoid vanishes into two flat discs. Press play to push the neck across the amber saddle and watch it pinch off.',
  limitation: 'Axisymmetric, weightless soap films with zero pressure difference across the membrane and ideal circular wire boundaries, in units of the lower ring radius R₁. Both catenoid branches, the Goldschmidt crossover and the Lindelöf fold are solved numerically from the exact Beltrami first integral. The pinch-and-recoil timeline uses a smooth one-parameter meridian family whose area climbs to the exact unstable saddle and falls to the two discs, not a Navier–Stokes or Plateau-border simulation.',
  readouts(params, fraction = STOP_EQUILIBRIUM) {
    const h = params.separation ?? 0.58
    const ratio = params.ratio ?? 1
    const state = filmFrameState(h, ratio, fraction)
    const fullSep = (2 * h).toFixed(3)
    const foldSep = (2 * state.fold.h).toFixed(3)
    const regimeText = state.regime === 'stable'
      ? `Globally stable · 2h = ${fullSep} R (fold ${foldSep} R)`
      : state.regime === 'metastable'
        ? `Metastable · 2h = ${fullSep} R (fold ${foldSep} R)`
        : `Snapped to discs · 2h = ${fullSep} R (past fold ${foldSep} R)`

    const diff = state.activeAreaNorm - state.goldschmidtAreaNorm
    const diffStr = `${diff >= 0 ? '+' : '−'}${Math.abs(diff).toFixed(4)}`
    const areaText = state.exists
      ? `${state.activeAreaNorm.toFixed(4)} (two discs ${state.goldschmidtAreaNorm.toFixed(4)} · ${diffStr})`
      : `${state.goldschmidtAreaNorm.toFixed(4)} (two flat Goldschmidt discs)`

    const waistText = state.exists && state.stable && state.unstable
      ? `c₊ = ${state.stable.c.toFixed(3)} R · c₋ = ${state.unstable.c.toFixed(3)} R (active ${state.activeWaistRadius.toFixed(3)} R)`
      : 'no catenoid · active neck 0.000 R'

    const barrierText = state.exists && state.stable
      ? state.stable.waistInside
        ? `ΔA = ${state.barrierNorm.toFixed(4)} · tangents hit r = ${Math.max(0, state.stable.tangentHitR).toFixed(3)} R`
        : `ΔA = ${state.barrierNorm.toFixed(4)} · virtual waist above top ring`
      : `ΔA = 0.0000 · past fold h_c = ${state.fold.h.toFixed(3)} R`

    return [
      { label: 'Regime and total ring separation 2h/R', value: regimeText },
      { label: 'Active film area A/(2πR²)', value: areaText },
      { label: 'Branch waists c₊ (stable), c₋ (unstable)', value: waistText },
      { label: 'Area barrier and Lindelöf tangent hit', value: barrierText },
    ]
  },
  build(params, phase) {
    const h = params.separation ?? 0.58
    const ratio = params.ratio ?? 1
    const showUnstable = (params.unstable ?? 1) >= 0.5
    const fraction = Math.min(1, Math.max(0, phase / TAU))
    const state = filmFrameState(h, ratio, fraction)

    const lines: SpatialLine[] = []
    const surfaces: SpatialSurface[] = []
    const points: SpatialPoint[] = []

    // Symmetry axis and subtle ring centre ticks in GREY.
    const axisHalf = h + 0.28
    lines.push({
      points: [toWorldCyl(0, -axisHalf, 0), toWorldCyl(0, axisHalf, 0)],
      color: GREY,
      opacity: 0.5,
    })
    lines.push({
      points: [toWorldCyl(0.14, -h, BROADSIDE), toWorldCyl(0.14, -h, BROADSIDE + Math.PI)],
      color: GREY,
      opacity: 0.35,
    })
    lines.push({
      points: [toWorldCyl(0.14, h, BROADSIDE), toWorldCyl(0.14, h, BROADSIDE + Math.PI)],
      color: GREY,
      opacity: 0.35,
    })

    // Coaxial wire boundary rings in WHITE.
    lines.push({ points: horizontalRing(1, -h, 64), color: WHITE, opacity: 1 })
    lines.push({ points: horizontalRing(ratio, h, 64), color: WHITE, opacity: 1 })

    // Active soap film mesh and wireframe ribs in BLUE.
    if (state.connected) {
      const fullProfile: ProfilePoint[] = [...state.bottomHalf, ...state.topHalf.slice(1)]
      surfaces.push(revolveSurface(fullProfile, 44, BLUE, 0.24))
      for (let k = 0; k < 12; k++) {
        const phi = BROADSIDE + (TAU * k) / 12
        lines.push({ points: meridianLine(fullProfile, phi), color: BLUE, opacity: k % 6 === 0 ? 0.92 : 0.45 })
      }
      for (const idx of [4, 10, 22, 28]) {
        const [r, z] = fullProfile[idx]
        if (r > 1e-4) lines.push({ points: horizontalRing(r, z, 48), color: BLUE, opacity: 0.48 })
      }
      // Highlighted active waist circle in CYAN.
      lines.push({ points: horizontalRing(state.activeWaistRadius, state.activeWaistZ, 56), color: CYAN, opacity: 1 })
      points.push(
        { position: toWorldCyl(state.activeWaistRadius, state.activeWaistZ, BROADSIDE), color: CYAN, size: 0.065 },
        { position: toWorldCyl(state.activeWaistRadius, state.activeWaistZ, BROADSIDE + Math.PI), color: CYAN, size: 0.065 },
      )
    } else {
      // Two separated caps or flat Goldschmidt discs in BLUE.
      surfaces.push(revolveSurface(state.bottomHalf, 44, BLUE, 0.26))
      surfaces.push(revolveSurface(state.topHalf, 44, BLUE, 0.26))
      for (let k = 0; k < 12; k++) {
        const phi = BROADSIDE + (TAU * k) / 12
        lines.push({ points: meridianLine(state.bottomHalf, phi), color: BLUE, opacity: k % 6 === 0 ? 0.85 : 0.42 })
        lines.push({ points: meridianLine(state.topHalf, phi), color: BLUE, opacity: k % 6 === 0 ? 0.85 : 0.42 })
      }
      for (const idx of [4, 9, 13]) {
        const [rb, zb] = state.bottomHalf[idx]
        const [rt, zt] = state.topHalf[state.topHalf.length - 1 - idx]
        if (rb > 1e-3) lines.push({ points: horizontalRing(rb, zb, 48), color: BLUE, opacity: 0.45 })
        if (rt > 1e-3) lines.push({ points: horizontalRing(rt, zt, 48), color: BLUE, opacity: 0.45 })
      }
      // Central pinch point or separated disc centres in CYAN.
      const botTip = state.bottomHalf[state.bottomHalf.length - 1]
      const topTip = state.topHalf[0]
      points.push(
        { position: toWorldCyl(botTip[0], botTip[1], 0), color: CYAN, size: 0.075 },
        { position: toWorldCyl(topTip[0], topTip[1], 0), color: CYAN, size: 0.075 },
      )
    }

    // Ghost inner unstable catenoid wireframe in AMBER when subcritical and toggled on.
    if (state.exists && state.unstable && showUnstable) {
      const unstable = state.unstable
      const nU = 16
      const uProfile: ProfilePoint[] = Array.from({ length: nU + 1 }, (_, j) => {
        const u = -unstable.u1 + ((unstable.u1 + unstable.u2) * j) / nU
        return [unstable.c * Math.cosh(u), unstable.zm + unstable.c * u]
      })
      surfaces.push(revolveSurface(uProfile, 32, AMBER, 0.09))
      for (let k = 0; k < 10; k++) {
        const phi = BROADSIDE + (TAU * k) / 10
        lines.push({ points: meridianLine(uProfile, phi), color: AMBER, opacity: k % 5 === 0 ? 0.85 : 0.42 })
      }
      for (const frac of [-0.65, 0, 0.65]) {
        const z = unstable.zm + (frac < 0 ? frac * (unstable.zm + h) : frac * (h - unstable.zm))
        const r = catenoidRadius(unstable, z)
        lines.push({ points: horizontalRing(r, z, 40), color: AMBER, opacity: frac === 0 ? 0.95 : 0.5 })
      }
    }

    // Lindelöf ring tangent lines in ROSE on the broadside meridian when the outer catenoid exists.
    if (state.exists && state.stable) {
      const stable = state.stable
      for (const phi of [BROADSIDE, BROADSIDE + Math.PI]) {
        if (stable.waistInside && stable.u2 > 1e-4) {
          const hitR = Math.max(0, stable.tangentHitR)
          const hitZ = Math.max(-h, Math.min(h, stable.tangentHitZ))
          const hitPos = toWorldCyl(hitR, hitZ, phi)
          lines.push(
            { points: [toWorldCyl(1, -h, phi), hitPos], color: ROSE, opacity: 0.9 },
            { points: [toWorldCyl(ratio, h, phi), hitPos], color: ROSE, opacity: 0.9 },
          )
          points.push({ position: hitPos, color: ROSE, size: 0.06 })
        } else {
          // Small-h asymmetric case with virtual waist above the upper ring: draw short inward meridian tangents.
          const sh1 = Math.sinh(stable.u1)
          const sh2 = Math.sinh(stable.u2)
          const len = 0.25
          const d1 = Math.hypot(sh1, 1)
          const d2 = Math.hypot(sh2, 1)
          lines.push(
            { points: [toWorldCyl(1, -h, phi), toWorldCyl(1 - (len * sh1) / d1, -h + len / d1, phi)], color: ROSE, opacity: 0.9 },
            { points: [toWorldCyl(ratio, h, phi), toWorldCyl(ratio - (len * sh2) / d2, h - len / d2, phi)], color: ROSE, opacity: 0.9 },
          )
          points.push({ position: toWorldCyl(ratio, h, phi), color: ROSE, size: 0.06 })
        }
      }
    }

    return { lines, surfaces, points }
  },
}

export const stills: SpatialStill[] = [
  { name: 'metastable-catenoid', kind: 'scene', fraction: STOP_EQUILIBRIUM, view: 'perspective' },
  { name: 'area-fold-catastrophe', kind: 'plate', fraction: STOP_EQUILIBRIUM },
  { name: 'neck-pinch-collapse', kind: 'scene', fraction: STOP_PINCH, view: 'perspective' },
]
