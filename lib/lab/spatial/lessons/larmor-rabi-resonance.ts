import { LarmorRabiResonanceDiagram } from '../../../../components/lab/spatial/diagrams/larmor-rabi-resonance'
import { TAU, arrow } from '../geometry'
import type { SpatialStill } from '../graduate-studies'
import {
  STOP_FOUR_PI,
  STOP_PI,
  STOP_PI_HALF,
  STOP_TWO_PI,
  rabiState,
} from '../models/larmor-rabi-resonance'
import type { SpatialLesson, SpatialLine, SpatialPoint, SpatialSurface, Vec3 } from '../types'

const VIOLET = '#b16cea'
const CYAN = '#55e6d0'
const AMBER = '#ffc46b'
const SKY = '#7dd3fc'
const WHITE = '#eff8ff'
const GREY = '#9199ae'

/** Radius of the unit Bloch sphere in world units (kept strictly inside ±3.15). */
export const SPHERE_RADIUS = 2.05
/** World-unit length per Ω₁ for the effective-field arrow Ω_eff = (Ω₁, 0, Δ). */
export const OMEGA_SCALE = 0.94

/**
 * Proper rotation (determinant +1) mapping Bloch coordinates (Sx, Sy, Sz) to world (x, y up, z).
 * +Sz (|↑⟩) maps to +y (up), +Sx (the rotating-frame Ω₁ axis) maps front-left so the tilt angle α
 * is seen broadly, and +Sy (initial resonant sweep direction) opens front-right toward the camera.
 */
const TURN = (-110 * Math.PI) / 180
const COS = Math.cos(TURN)
const SIN = Math.sin(TURN)

export const toWorld = ([x, y, z]: Vec3, scale = SPHERE_RADIUS): Vec3 => [
  scale * (COS * x - SIN * y),
  scale * z,
  scale * (-SIN * x - COS * y),
]

const circleLoop = (fn: (theta: number) => Vec3, segments = 56): Vec3[] =>
  Array.from({ length: segments + 1 }, (_, i) => fn((TAU * i) / segments))

/** Dashed straight segment between two world points as short polylines. */
function dashedSegment(from: Vec3, to: Vec3, color: string, opacity: number, dashes = 7): SpatialLine[] {
  const out: SpatialLine[] = []
  for (let i = 0; i < dashes; i++) {
    const t0 = i / dashes
    const t1 = Math.min(1, (i + 0.55) / dashes)
    out.push({
      points: [
        [from[0] + (to[0] - from[0]) * t0, from[1] + (to[1] - from[1]) * t0, from[2] + (to[2] - from[2]) * t0],
        [from[0] + (to[0] - from[0]) * t1, from[1] + (to[1] - from[1]) * t1, from[2] + (to[2] - from[2]) * t1],
      ],
      color,
      opacity,
    })
  }
  return out
}

const formatSigned = (value: number, digits: number) =>
  Math.abs(value) < 0.5 * 10 ** -digits
    ? (0).toFixed(digits)
    : `${value < 0 ? '−' : '+'}${Math.abs(value).toFixed(digits)}`

const formatSci = (value: number) => {
  if (value === 0) return '0'
  const exp = Math.floor(Math.log10(Math.abs(value)))
  const mantissa = value / 10 ** exp
  const sign = exp < 0 ? '−' : '+'
  return `${mantissa.toFixed(1)}e${sign}${Math.abs(exp)}`
}

export const lesson: SpatialLesson = {
  slug: 'larmor-rabi-resonance',
  blogSlug: 'a-tiny-sideways-field-can-flip-a-spin-upside-down',
  title: 'Rabi oscillations in the rotating frame',
  category: 'physics',
  description: 'Drive a two-level spin with a weak transverse RF field and watch lab-frame spirals simplify into one circle in the rotating frame.',
  accent: VIOLET,
  diagram: LarmorRabiResonanceDiagram,
  cameraDistance: 7.4,
  inspectionStart: STOP_PI,
  timelineLabel: 'Animation timeline · dimensionless time Ω₁t across two resonant Rabi cycles (0 to 4π)',
  defaults: { detuning: 0, drive: 0.08, view: 0 },
  controls: [
    { key: 'detuning', label: 'Detuning Δ / Ω₁', min: -3, max: 3, step: 0.1 },
    { key: 'drive', label: 'RF drive ratio Ω₁ / Ω₀', min: 0.04, max: 0.2, step: 0.02 },
    {
      key: 'view',
      label: 'Reference frame',
      min: 0,
      max: 2,
      step: 1,
      choices: [
        { label: 'Both frames', value: 0 },
        { label: 'Rotating frame', value: 1 },
        { label: 'Lab frame', value: 2 },
      ],
    },
  ],
  presets: [
    { label: 'On resonance (full flip)', params: { detuning: 0, drive: 0.08, view: 0 } },
    { label: 'Half-max detuning (Δ = Ω₁)', params: { detuning: 1, drive: 0.08, view: 0 } },
    { label: 'Far detuned (Δ = 3Ω₁)', params: { detuning: 3, drive: 0.08, view: 0 } },
    { label: 'Very weak drive (Ω₁ = 0.04Ω₀)', params: { detuning: 0, drive: 0.04, view: 0 } },
  ],
  stops: [
    { label: 'π/2 pulse (equator)', fraction: STOP_PI_HALF },
    { label: 'π pulse (full flip)', fraction: STOP_PI },
    { label: '2π return (1 cycle)', fraction: STOP_TWO_PI },
    { label: '4π (2 cycles)', fraction: STOP_FOUR_PI },
  ],
  legend: [
    { color: VIOLET, label: 'Effective field Ω_eff = (Ω₁, 0, Δ) and tilt axis' },
    { color: CYAN, label: 'Rotating-frame Rabi circle, precession cone and spin S′(t)' },
    { color: AMBER, label: 'Lab-frame RK4 spiral trajectory and lab spin S(t)' },
    { color: SKY, label: 'Instantaneous rotating RF field B₁(t) on the equator' },
    { color: WHITE, label: 'Shared latitude ring Sz(t) and spin poles |↑⟩, |↓⟩' },
    { color: GREY, label: 'Unit Bloch sphere wireframe and axes' },
  ],
  explanation: 'A spin starting at the north pole |↑⟩ sits in a strong static field Ω₀ along +z and a weak transverse RF field Ω₁ rotating near Larmor resonance. In the lab frame (amber) direct RK4 integration of dS/dt = S × B(t) traces a tight spiral down the Bloch sphere. Step into the rotating frame (cyan) and the spiral collapses onto a single circle around the tilted effective field Ω_eff = (Ω₁, 0, Δ) (violet). At resonance Δ = 0 the effective field lies on the equator, so a weak 0.08 Ω₀ drive flips the spin 100% to |↓⟩ at t = π/Ω₁.',
  limitation: 'The 3D trajectories and plate use the exact rotating-wave approximation (co-rotating circularly polarised RF field), verified directly against lab-frame RK4 integration. A real single-axis solenoid produces a linearly polarised field whose counter-rotating component adds tiny 2ω ripples and shifts resonance upward by the Bloch–Siegert shift Ω₁²/(4Ω₀) (0.02 Ω₁ at Ω₁/Ω₀ = 0.08). Decoherence (T₁, T₂ relaxation) and field inhomogeneity are omitted, so the Bloch vector stays strictly on the unit sphere.',
  readouts(params, fraction = STOP_PI) {
    const state = rabiState({ detuning: params.detuning, drive: params.drive }, fraction)
    const { effective } = state
    return [
      {
        label: 'Inversion P↓(t) · peak Pmax',
        value: `${(state.inversion * 100).toFixed(1)}% (peak ${(effective.peakInversion * 100).toFixed(1)}%, Sz = ${formatSigned(state.spinRot[2], 3)})`,
      },
      {
        label: 'Effective field Ω_R · tilt α',
        value: `${effective.omegaR.toFixed(3)} Ω₁ · ${effective.tiltDeg.toFixed(1)}° from +z`,
      },
      {
        label: 'Lab Larmor turns per π-pulse',
        value: `${state.larmorTurnsPerPi.toFixed(2)} turns (static B₁ max ${(state.staticMaxInversion * 100).toFixed(2)}%)`,
      },
      {
        label: 'Lab RK4 vs exact RWA',
        value: `max |ΔS| = ${formatSci(state.maxRk4Error)} (2 cycles)`,
      },
    ]
  },
  build(params, phase) {
    const fraction = phase / TAU
    const state = rabiState({ detuning: params.detuning, drive: params.drive }, fraction)
    const view = Math.round(params.view ?? 0)
    const showRot = view === 0 || view === 1
    const showLab = view === 0 || view === 2

    const lines: SpatialLine[] = []
    const points: SpatialPoint[] = []
    const surfaces: SpatialSurface[] = []
    const origin: Vec3 = [0, 0, 0]

    // 1. Unit Bloch sphere wireframe: equator, two orthogonal meridians, ±45° parallels, and axes.
    lines.push({ points: circleLoop(t => toWorld([Math.cos(t), Math.sin(t), 0])), color: GREY, opacity: 0.42 })
    lines.push({ points: circleLoop(t => toWorld([Math.cos(t), 0, Math.sin(t)])), color: GREY, opacity: 0.25 })
    lines.push({ points: circleLoop(t => toWorld([0, Math.cos(t), Math.sin(t)])), color: GREY, opacity: 0.25 })
    for (const lat of [Math.PI / 4, -Math.PI / 4]) {
      const rLat = Math.cos(lat)
      const zLat = Math.sin(lat)
      lines.push({ points: circleLoop(t => toWorld([rLat * Math.cos(t), rLat * Math.sin(t), zLat]), 44), color: GREY, opacity: 0.16 })
    }
    lines.push({ points: [toWorld([0, 0, -1.16]), toWorld([0, 0, 1.16])], color: GREY, opacity: 0.48 })
    lines.push({ points: [toWorld([-1.1, 0, 0]), toWorld([1.1, 0, 0])], color: GREY, opacity: 0.28 })
    lines.push({ points: [toWorld([0, -1.1, 0]), toWorld([0, 1.1, 0])], color: GREY, opacity: 0.28 })

    // Spin poles |↑⟩ (north) and |↓⟩ (south) in WHITE.
    const northPole = toWorld([0, 0, 1])
    const southPole = toWorld([0, 0, -1])
    points.push({ position: northPole, color: WHITE, size: 0.06 })
    points.push({ position: southPole, color: WHITE, size: 0.06 })

    // Shared latitude ring at current Sz(t) showing identical inversion P↓(t) in both frames.
    const sz = state.spinRot[2]
    const rho = Math.sqrt(Math.max(0, 1 - sz * sz))
    if (rho > 0.03) {
      lines.push({
        points: circleLoop(t => toWorld([rho * Math.cos(t), rho * Math.sin(t), sz]), 48),
        color: WHITE,
        opacity: view === 0 ? 0.45 : 0.26,
      })
    }

    // 2. Rotating-frame effective field Ω_eff, right-triangle decomposition, precession cone & circle.
    if (showRot) {
      const effTip = toWorld(state.effective.vector, OMEGA_SCALE)
      const effSphere = toWorld(state.effective.axis, SPHERE_RADIUS)
      // Extend axis ray to the Bloch sphere surface so the cone's symmetry pole is unmistakable.
      lines.push({ points: [origin, effSphere], color: VIOLET, opacity: 0.48 })
      points.push({ position: effSphere, color: VIOLET, size: 0.055 })
      // Bold Ω_eff arrow (length strictly proportional to Ω_R / Ω₁).
      for (const seg of arrow(origin, effTip, VIOLET)) lines.push({ ...seg, opacity: 1 })
      // Dashed right-triangle components showing Δ along z and Ω₁ along x' when Δ ≠ 0.
      if (Math.abs(state.detuning) > 0.05) {
        const zFoot = toWorld([0, 0, state.detuning], OMEGA_SCALE)
        const xFoot = toWorld([1, 0, 0], OMEGA_SCALE)
        lines.push(...dashedSegment(zFoot, effTip, VIOLET, 0.5, 5))
        lines.push(...dashedSegment(xFoot, effTip, VIOLET, 0.38, 6))
      }

      // Rotating-frame precession circle and translucent cone surface from origin to circle.
      const rim = state.rotatingCircle.map(p => toWorld(p))
      lines.push({ points: rim, color: CYAN, opacity: 0.95 })
      const rimUnique = rim.slice(0, -1)
      const count = rimUnique.length
      surfaces.push({
        vertices: [origin, ...rimUnique],
        indices: rimUnique.flatMap((_, i) => [0, 1 + i, 1 + ((i + 1) % count)]),
        color: CYAN,
        opacity: 0.14,
      })

      // Live rotating-frame spin vector S′(t) and tip bead.
      const rotTip = toWorld(state.spinRot)
      for (const seg of arrow(origin, rotTip, CYAN)) lines.push({ ...seg, opacity: 0.96 })
      points.push({ position: rotTip, color: CYAN, size: 0.085 })
    }

    // 3. Lab-frame RK4 spiral trajectory, live lab spin S(t), and spinning RF field B₁(t).
    if (showLab) {
      // Faint preview of the first π-pulse spiral so the lab geometry stays legible even at t = 0.
      lines.push({
        points: state.labPreview.map(p => toWorld(p)),
        color: AMBER,
        opacity: state.tau < 0.15 ? 0.55 : 0.24,
      })
      if (state.labTrail.length >= 2 && state.tau > 1e-4) {
        lines.push({
          points: state.labTrail.map(p => toWorld(p)),
          color: AMBER,
          opacity: 0.95,
        })
      }
      // Live lab-frame spin vector S_RK4(t) and tip bead.
      const labTip = toWorld(state.spinLabRk4)
      for (const seg of arrow(origin, labTip, AMBER)) lines.push({ ...seg, opacity: 1 })
      points.push({ position: labTip, color: AMBER, size: 0.085 })

      // Instantaneous rotating RF field B₁(t) in the equatorial plane (SKY).
      const rfLength = 0.78 + 2.5 * state.drive
      const rfTip = toWorld(state.rfDirectionLab, rfLength)
      for (const seg of arrow(origin, rfTip, SKY)) lines.push({ ...seg, opacity: 0.95 })
      points.push({ position: rfTip, color: SKY, size: 0.06 })
      // Subtle equatorial sweep circle at B₁(t)'s radius.
      lines.push({
        points: circleLoop(t => toWorld([Math.cos(t), Math.sin(t), 0], rfLength), 40),
        color: SKY,
        opacity: 0.32,
      })
    }

    return { lines, surfaces, points }
  },
}

export const stills: SpatialStill[] = [
  { name: 'resonant-flip-both-frames', kind: 'scene', fraction: STOP_PI, view: 'perspective' },
  { name: 'detuned-tilted-cone', kind: 'scene', params: { detuning: 1, drive: 0.08, view: 0 }, fraction: 1 / (4 * Math.SQRT2), view: 'perspective' },
  { name: 'rabi-lorentzian-plate', kind: 'plate', params: { detuning: 1, drive: 0.08, view: 0 }, fraction: 1 / (4 * Math.SQRT2) },
]
