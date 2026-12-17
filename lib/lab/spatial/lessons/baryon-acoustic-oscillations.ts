import { BaryonAcousticOscillationsDiagram } from '../../../../components/lab/spatial/diagrams/baryon-acoustic-oscillations'
import { TAU, arrow } from '../geometry'
import type { SpatialStill } from '../graduate-studies'
import {
  DECOUPLING_FRACTION,
  DEFAULT_OMEGA_B,
  DEFAULT_OMEGA_M,
  EQUALITY_FRACTION,
  baoState,
  formatComovingDistance,
  formatCosmicAge,
} from '../models/baryon-acoustic-oscillations'
import type { SpatialFrame, SpatialLesson, SpatialLine, SpatialPoint, SpatialSurface, Vec3 } from '../types'

const VIOLET = '#b59aff'
const AMBER = '#ffc46b'
const CYAN = '#55e6d0'
const WHITE = '#eff8ff'
const GREY = '#9199ae'

/** Comoving scale: 200 Mpc maps to 2.70 world units; clip radius 3.04 stays well inside ±3.2. */
export const WORLD_PER_MPC = 2.7 / 200
export const CLIP_WORLD = 3.04
export const PHOTON_BREAKOUT_FRACTION = 0.715

const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5))

type UnitMesh = { vertices: Vec3[]; indices: number[] }

/** Precomputed closed unit sphere for the central dark-matter core. */
function makeUnitSphere(rows: number, cols: number): UnitMesh {
  const vertices: Vec3[] = []
  const indices: number[] = []
  for (let i = 0; i <= rows; i++) {
    const polar = (Math.PI * i) / rows
    const sinP = Math.sin(polar)
    const cosP = Math.cos(polar)
    for (let j = 0; j < cols; j++) {
      const az = (TAU * j) / cols
      vertices.push([sinP * Math.cos(az), cosP, sinP * Math.sin(az)])
      if (i < rows) {
        const a = i * cols + j
        const b = i * cols + ((j + 1) % cols)
        indices.push(a, b, a + cols, b, b + cols, a + cols)
      }
    }
  }
  return { vertices, indices }
}

/**
 * Precomputed 3/4 cutaway unit sphere omitting the front-upper-right octant (x > 0, y > 0, z > 0)
 * so both Three.js and the projected SVG camera look straight inside to the central dark-matter core.
 */
function makeCutawaySphere(rows: number, cols: number): UnitMesh {
  const vertices: Vec3[] = []
  const indices: number[] = []
  const halfRows = Math.floor(rows / 2)
  const quarterCols = Math.floor(cols / 4)
  for (let i = 0; i <= rows; i++) {
    const polar = (Math.PI * i) / rows
    const sinP = Math.sin(polar)
    const cosP = Math.cos(polar)
    for (let j = 0; j < cols; j++) {
      const az = (TAU * j) / cols
      vertices.push([sinP * Math.cos(az), cosP, sinP * Math.sin(az)])
      if (i < rows) {
        if (i < halfRows && j < quarterCols) continue
        const a = i * cols + j
        const b = i * cols + ((j + 1) % cols)
        indices.push(a, b, a + cols, b, b + cols, a + cols)
      }
    }
  }
  return { vertices, indices }
}

const CORE_MESH = makeUnitSphere(8, 16)
const CUTAWAY_MESH = makeCutawaySphere(12, 24)
const HALO_MESH = makeCutawaySphere(10, 24)

function scaleMesh(mesh: UnitMesh, radius: number, color: string, opacity: number): SpatialSurface {
  const r = Math.min(CLIP_WORLD, radius)
  return {
    vertices: mesh.vertices.map(([x, y, z]): Vec3 => [x * r, y * r, z * r]),
    indices: mesh.indices,
    color,
    opacity,
  }
}

/** Circle in the horizontal XZ equatorial plane at y = yOffset. */
function equatorialRing(radius: number, color: string, opacity: number, samples = 64, yOffset = 0): SpatialLine {
  const r = Math.min(CLIP_WORLD, radius)
  const points: Vec3[] = []
  for (let i = 0; i <= samples; i++) {
    const az = (TAU * i) / samples
    points.push([r * Math.cos(az), yOffset, r * Math.sin(az)])
  }
  return { points, color, opacity }
}

/** Latitude arc on a sphere of radius r, from azimuth azStart to azEnd. */
function latitudeArc(radius: number, polar: number, azStart: number, azEnd: number, color: string, opacity: number, samples = 36): SpatialLine {
  const r = Math.min(CLIP_WORLD, radius)
  const sinP = Math.sin(polar)
  const y = r * Math.cos(polar)
  const points: Vec3[] = []
  for (let i = 0; i <= samples; i++) {
    const az = azStart + ((azEnd - azStart) * i) / samples
    points.push([r * sinP * Math.cos(az), y, r * sinP * Math.sin(az)])
  }
  return { points, color, opacity }
}

/** Meridian arc on a sphere of radius r at fixed azimuth az, from polarStart to polarEnd. */
function meridianArc(radius: number, az: number, polarStart: number, polarEnd: number, color: string, opacity: number, samples = 28): SpatialLine {
  const r = Math.min(CLIP_WORLD, radius)
  const cosA = Math.cos(az)
  const sinA = Math.sin(az)
  const points: Vec3[] = []
  for (let i = 0; i <= samples; i++) {
    const polar = polarStart + ((polarEnd - polarStart) * i) / samples
    const rho = r * Math.sin(polar)
    points.push([rho * cosA, r * Math.cos(polar), rho * sinA])
  }
  return { points, color, opacity }
}

/** Deterministic Fibonacci points on the 7/8 cutaway shell (skipping the open x > 0, y > 0, z > 0 octant). */
function fibonacciShellDirs(count: number, offset = 0): Vec3[] {
  const dirs: Vec3[] = []
  const total = Math.ceil(count * 1.25)
  for (let i = 0; i < total && dirs.length < count; i++) {
    const y = 1 - (2 * (i + 0.5)) / total
    const rho = Math.sqrt(Math.max(0, 1 - y * y))
    const az = ((i * GOLDEN_ANGLE + offset) % TAU + TAU) % TAU
    const x = rho * Math.cos(az)
    const z = rho * Math.sin(az)
    if (x > 0.04 && y > 0.04 && z > 0.04) continue
    dirs.push([x, y, z])
  }
  return dirs
}

const BARYON_DIRS = fibonacciShellDirs(34, 0.3)
const PHOTON_DIRS = fibonacciShellDirs(20, 1.1)
const DM_RING_DIRS = fibonacciShellDirs(22, 2.0)
const CORE_DIRS = Array.from({ length: 16 }, (_, i): { dir: Vec3; frac: number } => {
  const y = 1 - (2 * (i + 0.5)) / 16
  const rho = Math.sqrt(Math.max(0, 1 - y * y))
  const az = i * GOLDEN_ANGLE
  const frac = 0.25 + 0.75 * (((i * 7) % 16) / 15)
  return { dir: [rho * Math.cos(az), y, rho * Math.sin(az)], frac }
})

/** Twelve symmetric outward directions around the sphere for radial photon rays. */
const RAY_DIRS: readonly Vec3[] = [
  ...Array.from({ length: 8 }, (_, k): Vec3 => {
    const az = (TAU * (k + 0.5)) / 8
    return [Math.cos(az), 0, Math.sin(az)]
  }),
  [Math.SQRT1_2 * Math.cos(Math.PI * 0.75), Math.SQRT1_2, Math.SQRT1_2 * Math.sin(Math.PI * 0.75)],
  [Math.SQRT1_2 * Math.cos(Math.PI * 1.25), Math.SQRT1_2, Math.SQRT1_2 * Math.sin(Math.PI * 1.25)],
  [Math.SQRT1_2 * Math.cos(Math.PI * 1.75), -Math.SQRT1_2, Math.SQRT1_2 * Math.sin(Math.PI * 1.75)],
  [Math.SQRT1_2 * Math.cos(Math.PI * 0.25), -Math.SQRT1_2, Math.SQRT1_2 * Math.sin(Math.PI * 0.25)],
]

function addCutawayRibs(lines: SpatialLine[], radius: number, color: string, rimOpacity: number, ribOpacity: number) {
  // Three cutaway rim edges framing the open octant.
  lines.push(latitudeArc(radius, Math.PI / 2, 0, Math.PI / 2, color, rimOpacity, 20))
  lines.push(meridianArc(radius, 0, 0, Math.PI / 2, color, rimOpacity, 20))
  lines.push(meridianArc(radius, Math.PI / 2, 0, Math.PI / 2, color, rimOpacity, 20))
  // Full equatorial ring outside the open octant plus upper/lower latitude bands.
  lines.push(latitudeArc(radius, Math.PI / 2, Math.PI / 2, TAU, color, ribOpacity, 40))
  lines.push(latitudeArc(radius, Math.PI / 4, Math.PI / 2, TAU, color, ribOpacity * 0.78, 32))
  lines.push(latitudeArc(radius, (3 * Math.PI) / 4, 0, TAU, color, ribOpacity * 0.78, 36))
  // Meridians wrapping around the back and lower hemispheres.
  lines.push(meridianArc(radius, 0, Math.PI / 2, Math.PI, color, ribOpacity * 0.85, 16))
  lines.push(meridianArc(radius, Math.PI / 2, Math.PI / 2, Math.PI, color, ribOpacity * 0.85, 16))
  lines.push(meridianArc(radius, Math.PI, 0, Math.PI, color, ribOpacity * 0.8, 28))
  lines.push(meridianArc(radius, (3 * Math.PI) / 2, 0, Math.PI, color, ribOpacity * 0.8, 28))
}

function formatRedshift(z: number): string {
  if (z >= 10000) return `${Math.round(z)}`
  if (z >= 10) return `${Math.round(z)}`
  if (z >= 0.05) return z.toFixed(1)
  return '0'
}

export const lesson: SpatialLesson = {
  slug: 'baryon-acoustic-oscillations',
  blogSlug: 'the-frozen-sound-wave-half-a-billion-light-years-wide',
  title: 'Baryon acoustic oscillation standard ruler',
  category: 'cosmology',
  description: 'Watch a spherical sound wave race outward through the primordial plasma and freeze at 147 Mpc the instant hydrogen recombines.',
  accent: '#6366f1',
  diagram: BaryonAcousticOscillationsDiagram,
  cameraDistance: 8.6,
  inspectionStart: DECOUPLING_FRACTION,
  timelineLabel: 'Animation timeline · cosmic epoch from z = 10⁵ plasma through z = 1060 freeze to z = 0 today',
  defaults: { omegaB: DEFAULT_OMEGA_B, omegaM: DEFAULT_OMEGA_M, silkDamping: 1 },
  controls: [
    { key: 'omegaB', label: 'Baryon density Ω_b h²', min: 0.010, max: 0.050, step: 0.0004 },
    { key: 'omegaM', label: 'Matter density Ω_m h²', min: 0.08, max: 0.24, step: 0.0016 },
    {
      key: 'silkDamping',
      label: 'Silk photon diffusion',
      min: 0,
      max: 1,
      step: 1,
      choices: [{ label: 'Silk damped', value: 1 }, { label: 'Ideal fluid', value: 0 }],
    },
  ],
  presets: [
    { label: 'Planck 2018 cosmology', params: { omegaB: DEFAULT_OMEGA_B, omegaM: DEFAULT_OMEGA_M, silkDamping: 1 } },
    { label: 'Heavy baryon loading', params: { omegaB: 0.050, omegaM: DEFAULT_OMEGA_M, silkDamping: 1 } },
    { label: 'Low-matter universe', params: { omegaB: DEFAULT_OMEGA_B, omegaM: 0.08, silkDamping: 1 } },
    { label: 'Undamped light baryons', params: { omegaB: 0.010, omegaM: DEFAULT_OMEGA_M, silkDamping: 0 } },
  ],
  stops: [
    { label: 'Plasma (z = 10⁵)', fraction: 0 },
    { label: 'Equality (z = 3409)', fraction: EQUALITY_FRACTION },
    { label: 'Decoupling freeze (z = 1060)', fraction: DECOUPLING_FRACTION },
    { label: 'Today (z = 0)', fraction: 1 },
  ],
  legend: [
    { color: VIOLET, label: 'Dark matter peak at r = 0 and secondary seeded ring' },
    { color: AMBER, label: 'Baryon acoustic shell, frozen at r_s(z_drag)' },
    { color: CYAN, label: 'Photon wavefront, free-streaming outward after z = 1060' },
    { color: WHITE, label: 'Comoving sound-horizon caliper r_s and Silk band' },
    { color: GREY, label: 'Comoving ruler rings (50, 100, 150, 200 Mpc)' },
  ],
  explanation: 'An initial overdensity at the origin splits into a violet dark-matter peak pinned at r = 0 and an amber-and-cyan spherical sound wave of coupled baryons and photons. The Lab opens paused at baryon decoupling (z = 1060), where the Planck 2018 acoustic shell stalls just inside the 150 Mpc ruler ring at 147.1 Mpc and cyan photons break free. Scrub forward to watch the photon sphere stream out of frame while gravity seeds a secondary violet dark-matter ring onto the frozen baryon shell.',
  limitation: 'Linear spherical Green’s-function physics in flat ΛCDM with fixed h = 0.6736 and fixed baryon drag redshift z_drag = 1059.9. The sound horizon integral r_s(z) matches Planck 2018 to 0.04% and agrees with Eisenstein & Hu (1998) Eq. 6 to 10⁻⁸ Mpc. In a full Boltzmann recombination solver, z_drag also drifts by a few percent across wide Ω_b h² swings, and late-time nonlinear bulk flows slightly smear the 147 Mpc galaxy peak.',
  readouts(params, fraction = DECOUPLING_FRACTION) {
    const state = baoState(
      { omegaB: params.omegaB, omegaM: params.omegaM, silkDamping: params.silkDamping },
      fraction,
    )
    const status = state.decoupled
      ? 'BAO ruler'
      : Math.abs(state.fraction - DECOUPLING_FRACTION) < 1e-3
        ? 'frozen at z_drag'
        : 'expanding'
    return [
      { label: 'Cosmic epoch and age', value: `z = ${formatRedshift(state.z)} · ${formatCosmicAge(state.cosmicTimeYr)}` },
      { label: 'Baryon shell radius r_s', value: `${state.baryonRadiusMpc.toFixed(1)} Mpc (${status})` },
      { label: 'Sound speed c_s and loading R_b', value: `${state.csActiveOverC.toFixed(3)} c · R_b = ${state.rbActive.toFixed(3)}` },
      {
        label: 'Photon front and Silk width',
        value: `r_γ = ${formatComovingDistance(state.photonRadiusMpc)} · ${state.silkEnabled ? `σ_D = ${state.silkWidthMpc.toFixed(1)} Mpc` : 'σ_D = 0 (ideal)'}`,
      },
    ]
  },
  build(params, phase): SpatialFrame {
    const fraction = Math.min(1, Math.max(0, phase / TAU))
    const state = baoState(
      { omegaB: params.omegaB, omegaM: params.omegaM, silkDamping: params.silkDamping },
      fraction,
    )
    const lines: SpatialLine[] = []
    const surfaces: SpatialSurface[] = []
    const points: SpatialPoint[] = []

    // 1. Equatorial comoving ruler plane: 50, 100, 150 and 200 Mpc rings with tick marks.
    const rulerSpecs: readonly { mpc: number; opacity: number; ticks: boolean }[] = [
      { mpc: 50, opacity: 0.24, ticks: false },
      { mpc: 100, opacity: 0.62, ticks: true },
      { mpc: 150, opacity: 0.80, ticks: true },
      { mpc: 200, opacity: 0.30, ticks: false },
    ]
    for (const spec of rulerSpecs) {
      const r = spec.mpc * WORLD_PER_MPC
      lines.push(equatorialRing(r, GREY, spec.opacity, 64))
      if (spec.ticks) {
        const tickLen = spec.mpc === 150 ? 0.075 : 0.055
        for (let k = 0; k < 8; k++) {
          const az = (TAU * k) / 8
          const c = Math.cos(az)
          const s = Math.sin(az)
          lines.push({
            points: [[(r - tickLen) * c, 0, (r - tickLen) * s], [(r + tickLen) * c, 0, (r + tickLen) * s]],
            color: GREY,
            opacity: spec.opacity,
          })
        }
      }
    }
    const axisMax = 200 * WORLD_PER_MPC
    lines.push({ points: [[-axisMax, 0, 0], [axisMax, 0, 0]], color: GREY, opacity: 0.30 })
    lines.push({ points: [[0, 0, -axisMax], [0, 0, axisMax]], color: GREY, opacity: 0.30 })
    lines.push({ points: [[0, -2.35, 0], [0, 2.35, 0]], color: GREY, opacity: 0.22 })

    // 2. Central violet dark-matter overdensity pinned at r = 0.
    const coreRadius = 0.34
    surfaces.push(scaleMesh(CORE_MESH, coreRadius * 0.62, VIOLET, 0.28))
    surfaces.push(scaleMesh(CORE_MESH, coreRadius, VIOLET, 0.13))
    lines.push(equatorialRing(coreRadius, VIOLET, 0.72, 32))
    lines.push(meridianArc(coreRadius, 0, 0, Math.PI, VIOLET, 0.62, 24))
    lines.push(meridianArc(coreRadius, Math.PI / 2, 0, Math.PI, VIOLET, 0.62, 24))
    for (const sample of CORE_DIRS) {
      const r = sample.frac * coreRadius * 1.05
      points.push({ position: [sample.dir[0] * r, sample.dir[1] * r, sample.dir[2] * r], color: VIOLET, size: 0.044 })
    }

    // 3. Expanding / frozen amber baryon acoustic shell with optional Silk diffusion band.
    const rBaryon = Math.min(CLIP_WORLD - 0.14, Math.max(0.11, state.baryonRadiusMpc * WORLD_PER_MPC))
    const sigmaWorld = state.silkEnabled ? Math.min(0.42, state.silkWidthMpc * WORLD_PER_MPC) : 0
    surfaces.push(scaleMesh(CUTAWAY_MESH, rBaryon, AMBER, state.silkEnabled ? 0.16 : 0.22))
    addCutawayRibs(lines, rBaryon, AMBER, 0.98, 0.68)

    if (sigmaWorld > 0.025 && rBaryon > sigmaWorld + 0.16) {
      const rInner = rBaryon - sigmaWorld
      const rOuter = Math.min(CLIP_WORLD - 0.04, rBaryon + sigmaWorld)
      surfaces.push(scaleMesh(HALO_MESH, rOuter, AMBER, 0.045))
      lines.push(latitudeArc(rInner, Math.PI / 2, Math.PI / 2, TAU, AMBER, 0.42, 40))
      lines.push(latitudeArc(rOuter, Math.PI / 2, Math.PI / 2, TAU, AMBER, 0.44, 40))
      lines.push(latitudeArc(rInner, Math.PI / 2, 0, Math.PI / 2, AMBER, 0.56, 16))
      lines.push(latitudeArc(rOuter, Math.PI / 2, 0, Math.PI / 2, AMBER, 0.58, 16))
    }

    for (let i = 0; i < BARYON_DIRS.length; i++) {
      const d = BARYON_DIRS[i]
      // Deterministic radial scatter across ±0.65 σ_D illustrates Silk photon diffusion in 3D.
      const jitter = sigmaWorld * 0.65 * (((i * 11) % 13) / 6 - 1)
      const r = Math.min(CLIP_WORLD - 0.04, Math.max(0.08, rBaryon + jitter))
      points.push({ position: [d[0] * r, d[1] * r, d[2] * r], color: AMBER, size: state.silkEnabled ? 0.045 : 0.052 })
    }

    // 4. Post-decoupling gravitational mixing: secondary violet DM ring at r_s + amber baryon infall to core.
    if (state.decoupled && state.secondaryDmWeight > 0.004) {
      const mixProgress = Math.min(1, 1 - state.mixingAlpha)
      const dmRingR = Math.max(0.25, rBaryon - 0.045)
      const dmOpacity = 0.04 + 0.12 * Math.min(1, state.secondaryDmWeight * 4.2)
      surfaces.push(scaleMesh(HALO_MESH, dmRingR, VIOLET, dmOpacity))
      lines.push(latitudeArc(dmRingR, Math.PI / 2, Math.PI / 2, TAU, VIOLET, 0.35 + 0.50 * mixProgress, 40))
      lines.push(meridianArc(dmRingR, Math.PI, 0, Math.PI, VIOLET, 0.30 + 0.45 * mixProgress, 24))
      lines.push(meridianArc(dmRingR, (3 * Math.PI) / 2, 0, Math.PI, VIOLET, 0.30 + 0.45 * mixProgress, 24))
      const ringBeadCount = Math.max(4, Math.round(DM_RING_DIRS.length * mixProgress))
      for (let i = 0; i < ringBeadCount; i++) {
        const d = DM_RING_DIRS[i]
        points.push({ position: [d[0] * dmRingR, d[1] * dmRingR, d[2] * dmRingR], color: VIOLET, size: 0.032 + 0.024 * mixProgress })
      }
      // Baryons simultaneously fall back into the central dark-matter potential well.
      const coreBaryonCount = Math.max(2, Math.round(10 * mixProgress))
      for (let i = 0; i < coreBaryonCount; i++) {
        const sample = CORE_DIRS[(i * 3 + 1) % CORE_DIRS.length]
        const r = sample.frac * coreRadius * 0.92
        points.push({ position: [sample.dir[0] * r, sample.dir[1] * r, sample.dir[2] * r], color: AMBER, size: 0.036 })
      }
    }

    // 5. Cyan photon wavefront: tightly coupled before z_drag, detaching at z_drag, free-streaming after.
    const atFreeze = Math.abs(state.fraction - DECOUPLING_FRACTION) < 1e-3
    const rawPhotonWorld = state.photonRadiusMpc * WORLD_PER_MPC
    if (!state.decoupled) {
      const rPhoton = Math.min(CLIP_WORLD - 0.08, Math.max(0.14, rBaryon + (atFreeze ? 0.11 : 0.04)))
      surfaces.push(scaleMesh(HALO_MESH, rPhoton, CYAN, atFreeze ? 0.055 : 0.05))
      addCutawayRibs(lines, rPhoton, CYAN, atFreeze ? 0.92 : 0.74, atFreeze ? 0.58 : 0.42)
      const rayLen = atFreeze ? 0.42 : 0.16
      for (const dir of RAY_DIRS) {
        const r0 = rPhoton
        const r1 = Math.min(CLIP_WORLD, r0 + rayLen)
        if (r1 - r0 > 0.05) {
          for (const seg of arrow([dir[0] * r0, dir[1] * r0, dir[2] * r0], [dir[0] * r1, dir[1] * r1, dir[2] * r1], CYAN)) {
            lines.push({ ...seg, opacity: atFreeze ? 0.92 : 0.60 })
          }
        }
      }
      for (const d of PHOTON_DIRS) {
        points.push({ position: [d[0] * rPhoton, d[1] * rPhoton, d[2] * rPhoton], color: CYAN, size: atFreeze ? 0.048 : 0.038 })
      }
    } else if (rawPhotonWorld <= CLIP_WORLD - 0.04) {
      const rPhoton = rawPhotonWorld
      const fade = Math.max(0.55, 1 - 0.5 * Math.max(0, rPhoton - rBaryon) / (CLIP_WORLD - rBaryon + 0.35))
      surfaces.push(scaleMesh(HALO_MESH, rPhoton, CYAN, 0.10 * fade))
      addCutawayRibs(lines, rPhoton, CYAN, 0.95 * fade, 0.66 * fade)
      const rayLen = Math.min(0.32, CLIP_WORLD - rPhoton)
      if (rayLen > 0.08) {
        for (const dir of RAY_DIRS) {
          for (const seg of arrow(
            [dir[0] * rPhoton, dir[1] * rPhoton, dir[2] * rPhoton],
            [dir[0] * (rPhoton + rayLen), dir[1] * (rPhoton + rayLen), dir[2] * (rPhoton + rayLen)],
            CYAN,
          )) {
            lines.push({ ...seg, opacity: 0.88 * fade })
          }
        }
      }
      for (const d of PHOTON_DIRS) {
        points.push({ position: [d[0] * rPhoton, d[1] * rPhoton, d[2] * rPhoton], color: CYAN, size: 0.046 })
      }
    } else {
      // Photons have streamed past 225 Mpc on their way to the 14 Gpc CMB horizon: draw rim departure rays.
      for (let k = 0; k < 8; k++) {
        const az = (TAU * (k + 0.5)) / 8
        const c = Math.cos(az)
        const s = Math.sin(az)
        for (const seg of arrow([2.72 * c, 0, 2.72 * s], [2.98 * c, 0, 2.98 * s], CYAN)) {
          lines.push({ ...seg, opacity: 0.38 })
        }
      }
    }

    // 6. White comoving sound-horizon caliper from r = 0 to r_s along the front +x cutaway edge.
    for (const seg of arrow([0, 0.02, 0], [rBaryon, 0.02, 0], WHITE)) {
      lines.push({ ...seg, opacity: 0.95 })
    }
    points.push({ position: [0, 0.02, 0], color: WHITE, size: 0.042 })
    points.push({ position: [rBaryon, 0.02, 0], color: WHITE, size: 0.056 })
    if (sigmaWorld > 0.025 && rBaryon > sigmaWorld + 0.14) {
      const xIn = rBaryon - sigmaWorld
      const xOut = Math.min(CLIP_WORLD - 0.04, rBaryon + sigmaWorld)
      lines.push({ points: [[xIn, 0.16, 0], [xOut, 0.16, 0]], color: WHITE, opacity: 0.85 })
      lines.push({ points: [[xIn, 0.10, 0], [xIn, 0.22, 0]], color: WHITE, opacity: 0.85 })
      lines.push({ points: [[xOut, 0.10, 0], [xOut, 0.22, 0]], color: WHITE, opacity: 0.85 })
    }

    return { lines, surfaces, points }
  },
}

export const stills: SpatialStill[] = [
  { name: 'decoupling-freeze', kind: 'scene', fraction: DECOUPLING_FRACTION, view: 'perspective' },
  { name: 'photon-breakout', kind: 'scene', fraction: PHOTON_BREAKOUT_FRACTION, view: 'perspective' },
  { name: 'baryon-loading-plate', kind: 'plate', params: { omegaB: 0.050 }, fraction: DECOUPLING_FRACTION },
]
