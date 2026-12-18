import { SkinEffectConductorDiagram } from '../../../../components/lab/spatial/diagrams/skin-effect-conductor'
import { TAU } from '../geometry'
import type { SpatialStill } from '../graduate-studies'
import {
  densityRatio,
  formatFrequency,
  formatLag,
  formatLength,
  formatMagnitude,
  formatRatio,
  formatResistance,
  formatResistanceRatio,
  formatSigned,
  instantaneous,
  skinState,
  type DensitySample,
} from '../models/skin-effect-conductor'
import type { SpatialLesson, SpatialLine, SpatialPoint, SpatialSurface, Vec3 } from '../types'

const AMBER = '#f5a623'
const CYAN = '#55e6d0'
const WHITE = '#eff8ff'
const VIOLET = '#b59aff'
const EMERALD = '#4ade80'
const ROSE = '#ff6b7a'
const SLATE = '#8d99b2'

/** Cross-section radius and the height of |J|/|J_s| = 1, in world units. */
export const DISC_RADIUS = 2.2
export const HEIGHT = 1.6
/** World height of the cross-section plane: below centre, so the bowl above it sits mid-stage. */
export const FLOOR_Y = -0.5
/**
 * Azimuth of the diameter that carries the instantaneous arrows. At 36° it runs across the screen
 * in the default 3D view, so the arrows stand upright on a level baseline.
 */
export const ARROW_AZIMUTH = (36 * Math.PI) / 180
/** Normalised radius at which the section-mean (net current) gauge stands, outside the rim. */
export const GAUGE_RADIUS = 1.2
/** Below this fraction of the surface amplitude the envelope is drawn as part of the floor. */
const FLOOR_LEVEL = 0.02
const START = 0
const LOG_50_HZ = Math.log10(50)

/**
 * Right-handed world frame: +x to the right, +y up, +z toward the default camera. The wire's axis
 * and the positive current direction are +y; the cross-section lies in the x-z plane at y = FLOOR_Y and
 * the plotted quantity J/|J_s| is raised along the axis it flows along. A point of the section at
 * normalised radius s and azimuth φ sits at (s cos φ, ·, −s sin φ), so φ runs counter-clockwise
 * when the section is seen from above, looking back along the current (e_r × e_φ = +y).
 */
export function toWorld(s: number, azimuth: number, value: number): Vec3 {
  return [DISC_RADIUS * s * Math.cos(azimuth), FLOOR_Y + HEIGHT * value, -DISC_RADIUS * s * Math.sin(azimuth)]
}

type Band = 'step' | 'opposed' | 'floor'
const bandOf = (sample: DensitySample): Band =>
  sample.magnitude < FLOOR_LEVEL ? 'floor' : Math.cos(sample.lag) < 0 ? 'opposed' : 'step'
const BAND_COLOR: Record<Band, string> = { step: WHITE, opposed: VIOLET, floor: SLATE }

function ring(s: number, value: number, color: string, opacity: number, segments = 48): SpatialLine {
  const points: Vec3[] = Array.from({ length: segments + 1 }, (_, i) => toWorld(s, (TAU * i) / segments, value))
  return { points, color, opacity }
}

/** Split a polyline into runs of one colour, sharing the vertex where the colour changes. */
function colouredRuns(points: Vec3[], colors: string[], opacity: number): SpatialLine[] {
  const lines: SpatialLine[] = []
  let run: Vec3[] = [points[0]]
  let color = colors[0]
  for (let i = 1; i < points.length; i++) {
    run.push(points[i])
    if (i === points.length - 1 || colors[i] !== color) {
      if (run.length >= 2) lines.push({ points: run, color, opacity })
      run = [points[i]]
      color = colors[i]
    }
  }
  return lines
}

/** The instantaneous profile along a diameter, amber above the section and cyan below, cut at the zero crossings. */
function signedRuns(points: Vec3[], opacity: number): SpatialLine[] {
  const lines: SpatialLine[] = []
  let run: Vec3[] = [points[0]]
  let positive = points[0][1] >= FLOOR_Y
  const flush = () => {
    if (run.length >= 2) lines.push({ points: run, color: positive ? AMBER : CYAN, opacity })
  }
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]
    const b = points[i]
    const nowPositive = b[1] >= FLOOR_Y
    if (nowPositive !== positive) {
      const t = (a[1] - FLOOR_Y) / (a[1] - b[1])
      const crossing: Vec3 = [a[0] + (b[0] - a[0]) * t, FLOOR_Y, a[2] + (b[2] - a[2]) * t]
      run.push(crossing)
      flush()
      run = [crossing]
      positive = nowPositive
    }
    run.push(b)
  }
  flush()
  return lines
}

/**
 * A vertical arrow standing on the section at (s, azimuth) with signed height `value`. Its head
 * lies in the vertical plane of that diameter and has a floor on its size, so the direction of a
 * short arrow still reads.
 */
function standingArrow(s: number, azimuth: number, value: number, color: string, opacity = 1): SpatialLine[] {
  const foot = toWorld(s, azimuth, 0)
  const tip = toWorld(s, azimuth, value)
  const length = Math.abs(tip[1] - foot[1])
  const head = Math.min(length, Math.min(0.15, Math.max(0.07, length * 0.3)))
  const back = tip[1] - Math.sign(value) * head
  const spread = head * 0.42
  const dx = Math.cos(ARROW_AZIMUTH) * spread
  const dz = -Math.sin(ARROW_AZIMUTH) * spread
  return [
    { points: [foot, tip], color, opacity },
    { points: [[tip[0] - dx, back, tip[2] - dz], tip, [tip[0] + dx, back, tip[2] + dz]], color, opacity },
  ]
}

export const lesson: SpatialLesson = {
  slug: 'skin-effect-conductor',
  blogSlug: 'mains-current-avoids-the-middle-of-a-thick-wire',
  title: 'Skin effect in a round conductor',
  category: 'engineering',
  description:
    'Freeze 50 Hz current in a 60 mm copper bar at its surface peak and find the axis carrying 21% of the surface density, 160° behind and flowing backwards.',
  accent: AMBER,
  diagram: SkinEffectConductorDiagram,
  cameraDistance: 8.4,
  inspectionStart: START,
  timelineLabel: 'Animation timeline · one supply cycle, ωt from 0° to 360°',
  defaults: { logFreq: LOG_50_HZ, radius: 30, material: 0 },
  controls: [
    { key: 'logFreq', label: 'Frequency log₁₀(f / Hz)', min: 1, max: 6, step: 0.001 },
    { key: 'radius', label: 'Conductor radius a', min: 0.5, max: 60, step: 0.01, unit: 'mm' },
    {
      key: 'material',
      label: 'Material',
      min: 0,
      max: 2,
      step: 1,
      choices: [
        { label: 'Copper (58 MS/m)', value: 0 },
        { label: 'Aluminium (35.4 MS/m)', value: 1 },
        { label: 'Steel (6 MS/m, μᵣ = 100)', value: 2 },
      ],
    },
  ],
  presets: [
    { label: 'Copper bar, 60 mm across, 50 Hz', params: { logFreq: LOG_50_HZ, radius: 30, material: 0 } },
    { label: 'House wire, 2.5 mm², 50 Hz', params: { logFreq: LOG_50_HZ, radius: 0.89, material: 0 } },
    { label: 'Same wire at 1 MHz', params: { logFreq: 6, radius: 0.89, material: 0 } },
    { label: 'Steel rod, 20 mm across, 50 Hz', params: { logFreq: LOG_50_HZ, radius: 10, material: 2 } },
  ],
  stops: [
    { label: 'Surface current peaks (ωt = 0°)', fraction: START },
    { label: 'Surface current zero (ωt = 90°)', fraction: 0.25 },
    { label: 'Surface reversed (ωt = 180°)', fraction: 0.5 },
    { label: 'Second zero (ωt = 270°)', fraction: 0.75 },
  ],
  legend: [
    { color: AMBER, label: 'Current flowing up the wire at this instant (arrows and profile)' },
    { color: CYAN, label: 'Current flowing down the wire at this instant' },
    { color: WHITE, label: 'Envelope |J(r)|/|J_s| where the current is in step with the surface (lag within 90° of a whole cycle)' },
    { color: VIOLET, label: 'Envelope where the lag is 90° to 270° (mod 360°): it opposes the surface peak' },
    { color: EMERALD, label: 'Ring one skin depth δ below the surface' },
    { color: ROSE, label: 'Section-mean density (net current) inside its own amplitude gauge' },
    { color: SLATE, label: 'Conductor cross-section, axes and envelope below 2% of the surface' },
  ],
  explanation:
    'The disc is the cross-section of a solid round wire whose axis is vertical. Above it stands the envelope |J(r)|/|J_s| from the exact Bessel solution J₀(kr)/J₀(ka) with k = (1 − j)/δ: a bowl that is 1 at the surface and sags toward the axis. The bowl is white where the current is within a quarter cycle of being in step with the surface current and violet where it lags by 90° to 270° (mod 360°), so it opposes the surface peak. Arrows along one diameter show the current density at this instant, amber up the wire and cyan down it, and the timeline carries them through one supply cycle so a damped wave runs inward from the surface. The rose arrow beside the disc is the average over the section, which is what an ammeter reads.',
  limitation:
    'One isolated, straight, solid, round, homogeneous conductor in the magnetoquasistatic limit: no return conductor nearby (no proximity effect), no strands, no temperature gradient, and displacement current dropped (ωε₀/σ is about 10⁻¹² for copper at 1 MHz). Conductivity is the 20 °C value. Steel is shown with a constant μᵣ = 100, whereas real steel is nonlinear and hysteretic, so its numbers are illustrative only.',
  readouts(params, fraction = START) {
    const state = skinState({ logFreq: params.logFreq, radius: params.radius, material: params.material }, fraction)
    return [
      {
        label: 'Frequency, skin depth and radius in skin depths',
        value: `f = ${formatFrequency(state.frequency)} · δ = ${formatLength(state.delta)} · a/δ = ${formatRatio(state.ratio)}`,
      },
      {
        label: 'AC resistance from the exact Bessel solution',
        value: `R_ac/R_dc = ${formatResistanceRatio(state.resistanceRatio)} · R_ac = ${formatResistance(state.rac)}`,
      },
      {
        label: 'Axis current density against the surface',
        value: `|J(0)|/|J_s| = ${formatMagnitude(state.centreLog10)} · lags ${formatLag(state.centreLagDeg)}`,
      },
      {
        label: 'Instantaneous J/|J_s| on the timeline',
        value: `ωt = ${state.omegaTDeg.toFixed(0)}° · surface ${formatSigned(state.surfaceNow, 3)} · axis ${formatSigned(state.centreNow, 3)} · mean ${formatSigned(state.meanNow, 3)}`,
      },
    ]
  },
  build(params, phase) {
    const fraction = Math.min(1, Math.max(0, phase / TAU))
    const state = skinState({ logFreq: params.logFreq, radius: params.radius, material: params.material }, fraction)
    const x = state.ratio
    const profile = state.profile
    const bands = profile.map(bandOf)

    const lines: SpatialLine[] = []
    const surfaces: SpatialSurface[] = []
    const points: SpatialPoint[] = []

    // 1. The cross-section: rim, the arrow diameter and its perpendicular, and the wire's axis.
    lines.push(
      ring(1, 0, SLATE, 0.85, 64),
      { points: [toWorld(1, ARROW_AZIMUTH + Math.PI, 0), toWorld(1, ARROW_AZIMUTH, 0)], color: SLATE, opacity: 0.75 },
      { points: [toWorld(1, ARROW_AZIMUTH + Math.PI / 2, 0), toWorld(1, ARROW_AZIMUTH - Math.PI / 2, 0)], color: SLATE, opacity: 0.25 },
      { points: [toWorld(0, 0, -1), toWorld(0, 0, 1.1)], color: SLATE, opacity: 0.28 },
    )
    const discSegments = 40
    surfaces.push({
      vertices: [toWorld(0, 0, 0), ...Array.from({ length: discSegments }, (_, i) => toWorld(1, (TAU * i) / discSegments, 0))],
      indices: Array.from({ length: discSegments }, (_, i) => [0, 1 + i, 1 + ((i + 1) % discSegments)]).flat(),
      color: SLATE,
      opacity: 0.1,
    })

    // 2. One skin depth below the surface, when the conductor is thicker than that.
    if (x > 1) lines.push(ring(1 - 1 / x, 0, EMERALD, 0.95, 64))

    // 3. The envelope bowl |J(r)|/|J_s|: eight spokes and five rings, coloured by phase band.
    const spokes = 8
    for (let j = 0; j < spokes; j++) {
      const azimuth = ARROW_AZIMUTH + (TAU * j) / spokes
      const onDiameter = j % (spokes / 2) === 0
      lines.push(
        ...colouredRuns(
          profile.map(sample => toWorld(sample.s, azimuth, sample.magnitude)),
          bands.map(band => BAND_COLOR[band]),
          onDiameter ? 0.95 : 0.36,
        ),
      )
    }
    for (let i = 1; i <= 5; i++) {
      const sample = densityRatio(x, i / 5)
      const band = bandOf(sample)
      if (band === 'floor') continue
      lines.push(ring(sample.s, sample.magnitude, BAND_COLOR[band], i === 5 ? 0.95 : band === 'opposed' ? 0.85 : 0.3 + 0.4 * sample.magnitude))
    }

    // Translucent bowl for the WebGL view, one mesh per phase band.
    const around = 32
    for (const band of ['step', 'opposed'] as const) {
      const vertices: Vec3[] = []
      const indices: number[] = []
      for (let i = 1; i < profile.length; i++) {
        if (bands[i] !== band) continue
        const base = vertices.length
        for (let k = 0; k <= around; k++) {
          const azimuth = (TAU * k) / around
          vertices.push(toWorld(profile[i - 1].s, azimuth, profile[i - 1].magnitude), toWorld(profile[i].s, azimuth, profile[i].magnitude))
        }
        for (let k = 0; k < around; k++) {
          const a = base + 2 * k
          indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
        }
      }
      if (indices.length) surfaces.push({ vertices, indices, color: BAND_COLOR[band], opacity: band === 'step' ? 0.1 : 0.2 })
    }

    // 4. The current density at this instant along the arrow diameter.
    const now = (sample: DensitySample) => instantaneous(sample, state.omegaT)
    // Drawn only where the envelope clears the floor level, so a dead core is not painted with a sign.
    // |J(r)| rises monotonically with r, so the live samples are one outer stretch of the radius.
    const live = profile.filter(sample => sample.magnitude >= FLOOR_LEVEL)
    if (live.length === profile.length) {
      const across = [...profile].reverse().map(sample => toWorld(sample.s, ARROW_AZIMUTH + Math.PI, now(sample)))
        .concat(profile.slice(1).map(sample => toWorld(sample.s, ARROW_AZIMUTH, now(sample))))
      lines.push(...signedRuns(across, 1))
    } else if (live.length >= 2) {
      for (const azimuth of [ARROW_AZIMUTH, ARROW_AZIMUTH + Math.PI]) {
        lines.push(...signedRuns(live.map(sample => toWorld(sample.s, azimuth, now(sample))), 1))
      }
    }

    const stations = new Set<number>(Array.from({ length: 9 }, (_, i) => i / 8))
    if (x >= 5) for (const depth of [0.5, 1, 1.5, 2, 3]) stations.add(Number((1 - depth / x).toFixed(9)))
    for (const s of stations) {
      const value = now(densityRatio(x, s))
      if (Math.abs(value) * HEIGHT < 0.03) continue
      const color = value >= 0 ? AMBER : CYAN
      for (const azimuth of s === 0 ? [ARROW_AZIMUTH] : [ARROW_AZIMUTH, ARROW_AZIMUTH + Math.PI]) {
        lines.push(...standingArrow(s, azimuth, value, color))
        if (s === 0 || s === 1) points.push({ position: toWorld(s, azimuth, value), color, size: 0.055 })
      }
    }

    // 5. Section-mean density (net current over πa²) on a gauge of its own amplitude 1/|ζ|.
    const gaugeAzimuth = ARROW_AZIMUTH + Math.PI
    const amplitude = 1 / state.crowding
    const tick = (value: number): SpatialLine => ({
      points: [toWorld(GAUGE_RADIUS - 0.045, gaugeAzimuth, value), toWorld(GAUGE_RADIUS + 0.045, gaugeAzimuth, value)],
      color: SLATE,
      opacity: 0.85,
    })
    lines.push(
      { points: [toWorld(GAUGE_RADIUS, gaugeAzimuth, -amplitude), toWorld(GAUGE_RADIUS, gaugeAzimuth, amplitude)], color: SLATE, opacity: 0.6 },
      tick(amplitude),
      tick(0),
      tick(-amplitude),
    )
    if (Math.abs(state.meanNow) * HEIGHT >= 0.03) lines.push(...standingArrow(GAUGE_RADIUS, gaugeAzimuth, state.meanNow, ROSE))
    points.push({ position: toWorld(GAUGE_RADIUS, gaugeAzimuth, state.meanNow), color: ROSE, size: 0.06 })

    return { lines, surfaces, points }
  },
}

export const stills: SpatialStill[] = [
  { name: 'copper-bar-surface-peak', kind: 'scene', fraction: START, view: 'perspective' },
  { name: 'profile-and-resistance-plate', kind: 'plate', fraction: START },
  { name: 'house-wire-one-megahertz', kind: 'scene', params: { logFreq: 6, radius: 0.89, material: 0 }, fraction: START, view: 'perspective' },
]
