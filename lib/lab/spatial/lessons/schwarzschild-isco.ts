import { SchwarzschildIscoDiagram } from '../../../../components/lab/spatial/diagrams/schwarzschild-isco'
import { TAU } from '../geometry'
import type { SpatialStill } from '../graduate-studies'
import {
  ISCO_BINDING_FRACTION, L_ISCO, MAX_TURNS, R_HORIZON, R_ISCO, R_MARGINALLY_BOUND, R_PHOTON, SHEET_RADIUS,
  circularEnergy, circularProperPeriod, flammHeight, instabilityRate, iscoFrequencyHz, iscoState,
  nearCircularAdvance, newtonianRadius,
  type IscoState,
} from '../models/schwarzschild-isco'
import type { SpatialLesson, SpatialLine, SpatialPoint, SpatialSurface, Vec3 } from '../types'

const HORIZON = '#6366f1'
const ROSE = '#ff9ec4'
const AMBER = '#ffc46b'
const CYAN = '#55e6d0'
const WHITE = '#eff8ff'
const SKY = '#7dd3fc'
const GREY = '#9199ae'

/** World units per M: the sheet's rim at 20 M sits at 3 world units. */
export const WORLD_SCALE = 3 / SHEET_RADIUS
/** The sheet is 12 M tall. Its rim sits 3 M above the world origin and its throat 9 M below, so the default camera looks into the funnel. */
const MID_HEIGHT = flammHeight(SHEET_RADIUS) - 3
/** Azimuth of the release point, chosen so the entry spiral faces the default camera. */
const RELEASE_AZIMUTH = 0.35 * Math.PI
const START = 0.95
const DEG = 180 / Math.PI

/**
 * Schwarzschild equatorial point (r, φ) lifted onto Flamm's paraboloid, then mapped to the
 * right-handed Three.js world by (X, Y, Z) ↦ s·(X, Z − Z_mid, −Y). The hole's axis is world +y,
 * the throat (r = 2 M) is at the bottom, and φ increases anticlockwise seen from above (+y).
 * Because r is the areal radius, the top view is exactly the (r, φ) coordinate plane.
 */
export function sheetToWorld(r: number, phi: number): Vec3 {
  const angle = phi + RELEASE_AZIMUTH
  const y = -WORLD_SCALE * r * Math.sin(angle)
  return [
    WORLD_SCALE * r * Math.cos(angle),
    WORLD_SCALE * (flammHeight(r) - MID_HEIGHT),
    y === 0 ? 0 : y,
  ]
}

const circleAt = (r: number, segments: number): Vec3[] =>
  Array.from({ length: segments + 1 }, (_, i) => sheetToWorld(r, (TAU * i) / segments - RELEASE_AZIMUTH))

type StaticScene = { lines: SpatialLine[]; surfaces: SpatialSurface[] }
let staticScene: StaticScene | undefined

/** The sheet, its grid and the four named radii never change. */
function buildStatic(): StaticScene {
  // Rings uniform in height z, r = 2 + z²/8, so the steep throat is as well resolved as the rim.
  const ringCount = 13
  const segments = 48
  const radii = Array.from({ length: ringCount }, (_, i) => 2 + ((12 * i) / (ringCount - 1)) ** 2 / 8)
  const vertices: Vec3[] = []
  for (const r of radii) {
    for (let j = 0; j < segments; j++) vertices.push(sheetToWorld(r, (TAU * j) / segments - RELEASE_AZIMUTH))
  }
  const indices: number[] = []
  for (let i = 0; i < ringCount - 1; i++) {
    for (let j = 0; j < segments; j++) {
      const a = i * segments + j
      const b = i * segments + ((j + 1) % segments)
      const c = a + segments
      const d = b + segments
      indices.push(a, c, b, b, c, d)
    }
  }
  const sheet: SpatialSurface = { vertices, indices, color: GREY, opacity: 0.1 }

  // A disc across the throat marks the horizon: the embedding has no surface inside r = 2 M.
  const capVertices: Vec3[] = [[0, -WORLD_SCALE * MID_HEIGHT, 0], ...circleAt(R_HORIZON, 32).slice(0, 32)]
  const capIndices: number[] = []
  for (let j = 0; j < 32; j++) capIndices.push(0, 1 + j, 1 + ((j + 1) % 32))
  const cap: SpatialSurface = { vertices: capVertices, indices: capIndices, color: HORIZON, opacity: 0.5 }

  const lines: SpatialLine[] = []
  for (let k = 0; k < 16; k++) {
    const phi = (TAU * k) / 16 - RELEASE_AZIMUTH
    const meridian = Array.from({ length: 25 }, (_, i) => sheetToWorld(2 + ((12 * i) / 24) ** 2 / 8, phi))
    lines.push({ points: meridian, color: GREY, opacity: k % 4 === 0 ? 0.42 : 0.22 })
  }
  for (const r of [8, 10, 12, 14, 16, 18]) lines.push({ points: circleAt(r, 72), color: GREY, opacity: 0.22 })
  lines.push({ points: circleAt(SHEET_RADIUS, 96), color: GREY, opacity: 0.55 })
  lines.push({ points: circleAt(R_HORIZON, 48), color: HORIZON, opacity: 1 })
  lines.push({ points: circleAt(R_PHOTON, 60), color: ROSE, opacity: 0.95 })
  lines.push({ points: circleAt(R_MARGINALLY_BOUND, 64), color: AMBER, opacity: 0.95 })
  lines.push({ points: circleAt(R_ISCO, 72), color: CYAN, opacity: 1 })
  return { lines, surfaces: [sheet, cap] }
}

type OrbitGeometry = { world: Vec3[]; ghost: Vec3[][] }
const orbitCache = new Map<string, OrbitGeometry>()

function orbitGeometry(state: IscoState): OrbitGeometry {
  const { L, r0 } = state.controls
  const key = `${L}|${r0}`
  const hit = orbitCache.get(key)
  if (hit) return hit
  const world = state.path.phi.map((phi, i) => sheetToWorld(state.path.r[i], phi))

  // One revolution of the Kepler conic with the same L and release point, cut where it leaves the sheet.
  const ghost: Vec3[][] = []
  let run: Vec3[] = []
  for (let i = 0; i <= 180; i++) {
    const phi = (TAU * i) / 180
    const r = newtonianRadius(L, r0, phi)
    if (r >= R_HORIZON && r <= SHEET_RADIUS * (1 + 1e-9)) run.push(sheetToWorld(Math.min(r, SHEET_RADIUS), phi))
    else { if (run.length > 1) ghost.push(run); run = [] }
  }
  if (run.length > 1) ghost.push(run)

  const built = { world, ghost }
  if (orbitCache.size >= 48) orbitCache.delete(orbitCache.keys().next().value as string)
  orbitCache.set(key, built)
  return built
}

function orbitSummary(state: IscoState): string {
  const { orbit, path } = state
  const turns = state.turnsTotal.toFixed(2)
  const tau = state.tauTotal.toFixed(1)
  switch (orbit.kind) {
    case 'plunge':
      return path.end === 'horizon'
        ? `plunge · horizon after ${turns} turns, τ = ${tau} M`
        : `plunge · still spiralling in after ${MAX_TURNS} turns`
    case 'bound':
      return `bound ${orbit.rMin.toFixed(2)} to ${orbit.rMax.toFixed(2)} M · advance ${((orbit.advance ?? 0) * DEG).toFixed(1)}° (6πM/p gives ${((orbit.weakAdvance ?? 0) * DEG).toFixed(1)}°)`
    case 'leaves-sheet':
      return `bound ${orbit.rMin.toFixed(2)} to ${orbit.rMax.toFixed(2)} M · leaves the drawn sheet`
    case 'escape':
      return `unbound (E ≥ 1) · escapes from ${orbit.rMin.toFixed(2)} M`
    case 'circular-isco':
      return `ISCO · binding ${(ISCO_BINDING_FRACTION * 100).toFixed(2)}% · ${iscoFrequencyHz(10).toFixed(1)} Hz for 10 M☉`
    case 'circular-stable':
      return `stable circle · binding ${((1 - circularEnergy(orbit.r0)) * 100).toFixed(2)}% · advance ${(nearCircularAdvance(orbit.r0) * DEG).toFixed(1)}° if nudged`
    case 'circular-unstable':
      return `unstable circle · a nudge grows e-fold every τ = ${(1 / instabilityRate(orbit.r0)).toFixed(2)} M (one lap ${circularProperPeriod(orbit.r0).toFixed(1)} M)`
  }
}

function newtonSummary(state: IscoState): string {
  const { newton } = state
  if (!newton.bound) return `Newton: open conic from ${newton.rMin.toFixed(2)} M`
  if (newton.eccentricity < 5e-4) return `Newton: circle at ${newton.rMin.toFixed(2)} M`
  return `Newton: ellipse ${newton.rMin.toFixed(2)} to ${newton.rMax.toFixed(2)} M`
}

export const lesson: SpatialLesson = {
  slug: 'schwarzschild-isco',
  blogSlug: 'no-circular-orbit-survives-inside-three-schwarzschild-radii',
  title: 'Schwarzschild orbits and the ISCO',
  category: 'cosmology',
  description: 'Lower a particle’s angular momentum below √12 M ≈ 3.464 M and watch the last stable circular orbit vanish at 6M, leaving only the plunge.',
  accent: HORIZON,
  diagram: SchwarzschildIscoDiagram,
  cameraDistance: 8.6,
  inspectionStart: START,
  timelineLabel: 'Animation timeline · proper time τ along the orbit, from release to the end of the drawn path',
  defaults: { L: 3.45, r0: 9, ghost: 1 },
  controls: [
    { key: 'L', label: 'Angular momentum L/M', min: 2.8, max: 4.6, step: 0.005, unit: 'M' },
    { key: 'r0', label: 'Release radius r₀/M (no radial velocity)', min: 3, max: 20, step: 0.05, unit: 'M' },
    {
      key: 'ghost',
      label: 'Newtonian orbit with the same L and release',
      min: 0,
      max: 1,
      step: 1,
      choices: [
        { label: 'Shown', value: 1 },
        { label: 'Hidden', value: 0 },
      ],
    },
  ],
  presets: [
    { label: 'Plunge just below √12', params: { L: 3.45, r0: 9, ghost: 1 } },
    { label: 'Precessing ellipse', params: { L: 4.4, r0: 20, ghost: 1 } },
    // √12 is irrational, so this one preset sits between two slider steps.
    { label: 'ISCO (L = √12 M)', params: { L: L_ISCO, r0: R_ISCO, ghost: 1 } },
    { label: 'Zoom-whirl', params: { L: 3.65, r0: 16.2, ghost: 1 } },
  ],
  stops: [
    { label: 'Release (τ = 0)', fraction: 0 },
    { label: 'Quarter (25%)', fraction: 0.25 },
    { label: 'Half (50%)', fraction: 0.5 },
    { label: 'Late (95%)', fraction: START },
    { label: 'End of the path', fraction: 1 },
  ],
  legend: [
    { color: HORIZON, label: 'Event horizon, r = 2M (the sheet’s throat)' },
    { color: ROSE, label: 'Photon sphere, r = 3M' },
    { color: AMBER, label: 'Marginally bound orbit, r = 4M' },
    { color: CYAN, label: 'ISCO, r = 6M' },
    { color: WHITE, label: 'Geodesic: travelled path bright, path ahead faint' },
    { color: SKY, label: 'Newtonian orbit, same L and release point' },
    { color: GREY, label: 'Flamm’s paraboloid: the curved space of the equatorial plane' },
  ],
  explanation: 'The grey funnel is Flamm’s paraboloid, the curved space of the equatorial plane drawn to scale. It is a map of distances, so nothing rolls down it. The white curve is a freely falling particle released with no radial velocity, integrated from the geodesic equation. Sky blue is the orbit Newton’s gravity gives the same angular momentum from the same release point. On entry L is 3.450 M, 0.4% short of √12 M: Newton predicts an ellipse between 9.00 and 17.57 M, and the geodesic crosses the cyan ISCO ring and reaches the horizon in 1.51 turns. Raise L past 3.464 M and a barrier appears. Try the zoom-whirl, which circles just outside the unstable orbit before climbing back out.',
  limitation: 'A test particle on a geodesic of the exact Schwarzschild metric (G = c = M = 1): no spin, no gas pressure, no radiation reaction, and no gravitational waves carrying L away. The top view is the (r, φ) coordinate plane, true in circumference but compressed in radial distance near the hole. The 3D view shows space at one instant of Schwarzschild time, so the funnel’s slope carries no force. Paths that pass 20 M are cut at the rim, and the Newtonian curve is drawn at the same coordinate r and φ for comparison only.',
  readouts(params, fraction = START) {
    const state = iscoState({ L: params.L, r0: params.r0 }, fraction)
    const { orbit } = state
    return [
      {
        label: 'Angular momentum L · energy E per unit rest mass',
        value: `${orbit.L.toFixed(3)} M · ${orbit.energy.toFixed(4)}`,
      },
      {
        label: `Circular orbits for this L (none below √12 M = ${L_ISCO.toFixed(3)} M)`,
        value: !orbit.circular
          ? 'none: the barrier is gone'
          : orbit.circular.stable - orbit.circular.unstable < 1e-6
            ? `one, marginally stable, at ${orbit.circular.stable.toFixed(2)} M`
            : `${orbit.circular.unstable.toFixed(2)} M unstable · ${orbit.circular.stable.toFixed(2)} M stable`,
      },
      {
        label: `Orbit from r₀ = ${orbit.r0.toFixed(2)} M`,
        value: orbitSummary(state),
      },
      {
        label: `Particle at τ = ${state.tau.toFixed(1)} M`,
        value: `r = ${state.r.toFixed(2)} M after ${state.turns.toFixed(2)} turns · ${newtonSummary(state)}`,
      },
    ]
  },
  build(params, phase) {
    const fraction = Math.min(1, Math.max(0, phase / TAU))
    const state = iscoState({ L: params.L, r0: params.r0 }, fraction)
    staticScene ??= buildStatic()
    const geometry = orbitGeometry(state)
    const here = sheetToWorld(state.r, state.phi)

    const lines: SpatialLine[] = [...staticScene.lines]
    if ((params.ghost ?? 1) >= 0.5) {
      for (const run of geometry.ghost) lines.push({ points: run, color: SKY, opacity: 0.85 })
    }
    // At the end of the path nothing lies ahead: keep a two-point line so the buffers stay valid.
    const ahead = geometry.world.slice(state.index + 1)
    lines.push({ points: [here, ...(ahead.length ? ahead : [here])], color: WHITE, opacity: 0.5 })
    lines.push({ points: [...geometry.world.slice(0, state.index + 1), here], color: WHITE, opacity: 1 })

    // Release point, end of the drawn path, and the particle.
    const points: SpatialPoint[] = [
      { position: geometry.world[0], color: WHITE, size: 0.045 },
      { position: geometry.world[geometry.world.length - 1], color: WHITE, size: 0.045 },
      { position: here, color: WHITE, size: 0.085 },
    ]
    return { lines, surfaces: staticScene.surfaces, points }
  },
}

export const stills: SpatialStill[] = [
  { name: 'plunge-below-root-twelve', kind: 'scene', fraction: START, view: 'perspective' },
  { name: 'zoom-whirl-top-view', kind: 'scene', params: { L: 3.65, r0: 16.2, ghost: 0 }, fraction: 0.25, view: 'top' },
  { name: 'effective-potential-plate', kind: 'plate', params: { L: 3.65, r0: 16.2, ghost: 1 }, fraction: 0.25 },
]
