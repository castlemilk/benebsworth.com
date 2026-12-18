import { HertzianDipoleDetachmentDiagram } from '../../../../components/lab/spatial/diagrams/hertzian-dipole-detachment'
import { TAU, arrow } from '../geometry'
import type { SpatialStill } from '../graduate-studies'
import {
  DIRECTIVITY,
  DIRECTIVITY_DBI,
  HALF_POWER_BEAMWIDTH_DEG,
  RADIATION_RESISTANCE_COEFFICIENT,
  TAU_PINCH,
  VIEW_RADIUS,
  contourLevels,
  dipoleSummary,
  loopCentres,
  separatrix,
  traceField,
  zeroShells,
  type DipoleParams,
} from '../models/hertzian-dipole-detachment'
import type { SpatialLesson, SpatialLine, SpatialParams, SpatialPoint, SpatialSurface, Vec3 } from '../types'

const AMBER = '#f5a623'
const CYAN = '#55e6d0'
const WHITE = '#eff8ff'
const CRIMSON = '#ff6b7a'
const EMERALD = '#4ade80'
const SLATE = '#8d99b2'

/** World radius of the display window; the model radius ρ = kr is scaled so the window edge lands here. */
export const WORLD_RADIUS = 2.85
/** Entry frame: ωt = 66.6°, with one line freshly cut and the next one necking at the null ring. */
const START = 0.185
/** Azimuths (besides the front plane) at which the power pattern is outlined, as a wireframe doughnut. */
const PATTERN_AZIMUTHS = [Math.PI / 6, Math.PI / 3, Math.PI / 2, (2 * Math.PI) / 3, (5 * Math.PI) / 6]

const toParams = (params: SpatialParams): DipoleParams => ({ radius: params.radius, levels: params.levels, view: params.view })
const viewOf = (params: SpatialParams) => (Math.round(params.view) === 1 ? 1 : 0)
export const worldScale = (params: SpatialParams) => WORLD_RADIUS / VIEW_RADIUS[viewOf(params)]

/**
 * Place a point of a meridional half-plane in the right-handed world frame.
 * The dipole axis (ẑ of the model, θ = 0) is world +y. `s` is the distance from the axis and
 * `alpha` the right-handed azimuth about +y measured from +x, so alpha = 0 is the +x half of the
 * front plane (world z = 0), alpha = π its −x half and alpha = π/2 the half-plane pointing away
 * from the default camera (world −z). The equatorial plane θ = π/2 is the world x–z plane.
 */
export function place(s: number, axial: number, alpha: number, scale: number): Vec3 {
  // Snap the quarter turns so the front plane is exactly z = 0 and the side plane exactly x = 0.
  const snap = (value: number) => (Math.abs(value) < 1e-12 ? 0 : value)
  return [s * snap(Math.cos(alpha)) * scale, axial * scale, 0 - s * snap(Math.sin(alpha)) * scale]
}

/** One whole field line in a half-plane, from the upper half traced by the model. */
function wholeLine(upper: [number, number][], closed: boolean): [number, number][] {
  const lower = upper.map(([s, z]) => [s, -z] as [number, number])
  // A closed line runs out along the upper half and back along the lower half. A line clipped by the
  // window starts and ends on the window edge, passing through its inner end.
  return closed ? [...upper, ...lower.reverse().slice(1)] : [...lower.reverse(), ...upper.slice(1)]
}

/** Flat disc in the equatorial plane. */
function disc(radius: number, scale: number, color: string, opacity: number, segments = 40): SpatialSurface {
  const vertices: Vec3[] = [[0, 0, 0], ...Array.from({ length: segments }, (_, i) => place(radius, 0, (TAU * i) / segments, scale))]
  const indices: number[] = []
  for (let i = 0; i < segments; i++) indices.push(0, 1 + i, 1 + ((i + 1) % segments))
  return { vertices, indices, color, opacity }
}

function ring(radius: number, scale: number, color: string, opacity: number, segments = 64): SpatialLine {
  return {
    points: Array.from({ length: segments + 1 }, (_, i) => place(radius, 0, (TAU * i) / segments, scale)),
    color,
    opacity,
  }
}

/** Three significant figures down to 0.1, two below it. */
export const fixed = (value: number) => (value >= 100 ? value.toFixed(0) : value >= 10 ? value.toFixed(1) : value >= 1 ? value.toFixed(2) : value >= 0.1 ? value.toFixed(3) : value.toPrecision(2))

export const lesson: SpatialLesson = {
  slug: 'hertzian-dipole-detachment',
  blogSlug: 'how-a-field-line-lets-go-of-an-antenna',
  title: 'Hertzian dipole field-line detachment',
  category: 'engineering',
  description:
    'Scrub one period of a Hertzian dipole and watch its electric field lines neck down at a null ring that forms at kr = √2, 45.8° after the charge peaks, then leave as closed loops.',
  accent: AMBER,
  diagram: HertzianDipoleDetachmentDiagram,
  cameraDistance: 8.4,
  inspectionStart: START,
  timelineLabel: 'Animation timeline · one period of the dipole, ωt from 0° to 360° with p = p₀ cos ωt',
  defaults: { radius: 1, levels: 6, view: 0 },
  controls: [
    { key: 'radius', label: 'Observation radius kr', min: 0.2, max: 12.5, step: 0.05, unit: 'rad' },
    { key: 'levels', label: 'Field lines per sign', min: 3, max: 9, step: 1 },
    {
      key: 'view',
      label: 'Window',
      min: 0,
      max: 1,
      step: 1,
      choices: [
        { label: 'Near field (r ≤ 0.75 λ)', value: 0 },
        { label: 'Far field (r ≤ 2.25 λ)', value: 1 },
      ],
    },
  ],
  presets: [
    { label: 'Crossover radius (kr = 1)', params: { radius: 1, levels: 6, view: 0 } },
    { label: 'Deep near field (kr = 0.3)', params: { radius: 0.3, levels: 6, view: 0 } },
    { label: 'One wavelength out (kr = 6.3)', params: { radius: 6.3, levels: 9, view: 1 } },
    { label: 'Two wavelengths out (kr = 12.5)', params: { radius: 12.5, levels: 6, view: 1 } },
  ],
  stops: [
    { label: 'Charge peak (ωt = 0°)', fraction: 0 },
    { label: 'First null ring (ωt = 45.8°)', fraction: TAU_PINCH / TAU },
    { label: 'Line being cut (ωt = 66.6°)', fraction: START },
    { label: 'Last line lets go (ωt = 90°)', fraction: 0.25 },
  ],
  legend: [
    { color: AMBER, label: 'Field lines with Ψ > 0 (E runs down the outside of each loop)' },
    { color: CYAN, label: 'Field lines with Ψ < 0 (E runs up the outside of each loop)' },
    { color: WHITE, label: 'Null ring where E = 0 and the figure-of-eight line through it' },
    { color: CRIMSON, label: 'Dipole element and its moment p(t)' },
    { color: EMERALD, label: 'Observation sphere and mean power pattern sin²θ' },
    { color: SLATE, label: 'Dipole axis, equator, λ/4 ticks, window edge and Ψ = 0 spheres' },
  ],
  explanation:
    'Field lines of the exact dipole field are contours of Ψ = sin²θ [cos(kr − ωt)/kr + sin(kr − ωt)], drawn at equal steps of flux in the front plane through the axis; rings in the equatorial plane mark where the same structure, swept around the axis, cuts it. From the charge peak at ωt = 0° until 45.8° every line of the new half cycle still ends on the dipole. Then E falls to zero on a ring at kr = √2 (r = 0.225 λ). The ring shrinks toward the dipole, and each line it meets is cut into a loop that leaves and a stub that falls back. At ωt = 90° the moment is zero and the last line has let go. The green cage is the time-averaged power per solid angle, sin²θ, scaled to the observation sphere.',
  limitation:
    'The source is a point dipole with a uniform current in vacuum, so lines are traced only outside kr = 0.04 and there is no ground, feed line or conductor loss. Lines with |Ψ| above 2/√3 = 1.155 never detach, and loops with |Ψ| between 1 and 1.155 shrink onto their centres and vanish, because a field line is a contour of the instantaneous field, not a conserved object. The loop centres always move faster than c, and the null ring does too except between kr = 0.71 and 1. They are features of the pattern and carry no signal.',
  readouts(params, fraction = START) {
    const state = dipoleSummary(toParams(params), fraction)
    const obs = state.observation
    const ringText = state.nullRing
      ? `kr = ${state.nullRing.rho.toFixed(3)} (r = ${state.nullRing.wavelengths.toFixed(3)} λ) · |Ψ| = ${Math.abs(state.nullRing.psi).toFixed(3)}`
      : `none, next forms at ${state.nextPinchDeg.toFixed(1)}° at kr = 1.414`
    return [
      { label: 'Phase and null ring (E = 0)', value: `ωt = ${state.phaseDeg.toFixed(1)}° · ${ringText}` },
      {
        label: 'Field terms 1/r³ : 1/r² : 1/r at the observation radius',
        value: `kr = ${obs.rho.toFixed(2)} (r = ${obs.wavelengths.toFixed(3)} λ) · ${fixed(obs.ratios[0])} : ${fixed(obs.ratios[1])} : 1`,
      },
      {
        label: 'Wave impedance and reactive share there',
        value: `|E_θ/H_φ| = ${obs.impedance.toFixed(1)} Ω · reactive/radiated = ${fixed(obs.reactive)}`,
      },
      {
        label: 'Radiation resistance, directivity and beamwidth',
        value: `R_r = ${RADIATION_RESISTANCE_COEFFICIENT.toFixed(1)} (dl/λ)² Ω · D = ${DIRECTIVITY.toFixed(2)} (${DIRECTIVITY_DBI.toFixed(2)} dBi) · HPBW ${HALF_POWER_BEAMWIDTH_DEG.toFixed(1)}°`,
      },
    ]
  },
  build(params, phase) {
    const fraction = Math.min(1, Math.max(0, phase / TAU))
    const tau = fraction * TAU
    const rhoView = VIEW_RADIUS[viewOf(params)]
    const scale = worldScale(params)
    const levels = contourLevels(params.levels)
    const loops = traceField(levels, tau, rhoView)
    const lines: SpatialLine[] = []
    const surfaces: SpatialSurface[] = []
    const points: SpatialPoint[] = []
    const at = (pts: [number, number][], alpha: number) => pts.map(([s, z]) => place(s, z, alpha, scale))

    // 1. Reference frame: dipole axis, equator of the front plane, window edge and λ/4 ticks.
    lines.push(
      { points: [[0, -WORLD_RADIUS, 0], [0, WORLD_RADIUS, 0]], color: SLATE, opacity: 0.4 },
      { points: [[-WORLD_RADIUS, 0, 0], [WORLD_RADIUS, 0, 0]], color: SLATE, opacity: 0.4 },
      {
        points: Array.from({ length: 73 }, (_, i) => {
          const th = (TAU * i) / 72
          return [WORLD_RADIUS * Math.sin(th), WORLD_RADIUS * Math.cos(th), 0] as Vec3
        }),
        color: SLATE,
        opacity: 0.3,
      },
    )
    for (let q = 1; (q * TAU) / 4 < rhoView; q++) {
      const x = ((q * TAU) / 4) * scale
      const tick = q % 4 === 0 ? 0.1 : 0.05
      lines.push(
        { points: [[x, -tick, 0], [x, tick, 0]], color: SLATE, opacity: 0.6 },
        { points: [[-x, -tick, 0], [-x, tick, 0]], color: SLATE, opacity: 0.6 },
      )
    }

    // 2. Field lines in both halves of the front plane, all levels.
    const lowest = levels[0]
    for (const loop of loops) {
      const color = loop.level > 0 ? AMBER : CYAN
      const whole = wholeLine(loop.upper, loop.closed)
      lines.push({ points: at(whole, 0), color, opacity: 0.95 }, { points: at(whole, Math.PI), color, opacity: 0.95 })
      // Arrowhead where the outermost line of a shell crosses the equator. E there points along −y
      // for Ψ > 0 and along +y for Ψ < 0.
      if (loop.closed && Math.abs(loop.level) === lowest) {
        const dir = loop.level > 0 ? -1 : 1
        const w = 0.085
        for (const side of [1, -1]) {
          const x = side * loop.outer * scale
          lines.push({ points: [[x - w * 0.6, -dir * w * 0.5, 0], [x, dir * w * 0.7, 0], [x + w * 0.6, -dir * w * 0.5, 0]], color, opacity: 0.95 })
        }
      }
    }

    // 3. The same structure swept about the axis, drawn where it meets the equatorial plane: the
    // Ψ = 0 spheres between shells (also as circles in the front plane) and the loop centres.
    for (const shell of zeroShells(tau, rhoView)) {
      lines.push(ring(shell, scale, SLATE, 0.5), {
        points: Array.from({ length: 65 }, (_, i) => {
          const th = (TAU * i) / 64
          return [shell * Math.sin(th) * scale, shell * Math.cos(th) * scale, 0] as Vec3
        }),
        color: SLATE,
        opacity: 0.28,
      })
    }
    for (const centre of loopCentres(tau, rhoView)) {
      const color = centre.psi > 0 ? AMBER : CYAN
      lines.push(ring(centre.rho, scale, color, 0.6, 56))
      points.push({ position: place(centre.rho, 0, 0, scale), color, size: 0.04 }, { position: place(centre.rho, 0, Math.PI, scale), color, size: 0.04 })
    }

    // 4. Null ring and the figure-of-eight line through it.
    const eight = separatrix(tau, rhoView)
    if (eight) {
      const lobes = [wholeLine(eight.innerLobe, true), wholeLine(eight.outerLobe, true)]
      for (const lobe of lobes) {
        if (lobe.length < 3) continue
        lines.push({ points: at(lobe, 0), color: WHITE, opacity: 0.95 }, { points: at(lobe, Math.PI), color: WHITE, opacity: 0.95 })
      }
      lines.push(ring(eight.nullRho, scale, WHITE, 0.9))
      points.push(
        { position: place(eight.nullRho, 0, 0, scale), color: WHITE, size: 0.07 },
        { position: place(eight.nullRho, 0, Math.PI, scale), color: WHITE, size: 0.07 },
      )
    }

    // 5. The dipole element on the axis and its instantaneous moment p(t) = p₀ cos ωt.
    const half = 0.17
    const moment = Math.cos(tau)
    lines.push({ points: [[0, -half, 0], [0, half, 0]], color: CRIMSON, opacity: 0.95 })
    lines.push(...arrow([0, -half * moment, 0], [0, half * moment, 0], CRIMSON))
    points.push(
      { position: [0, half, 0], color: CRIMSON, size: 0.04 + 0.04 * Math.abs(moment) },
      { position: [0, -half, 0], color: CRIMSON, size: 0.04 + 0.04 * Math.abs(moment) },
    )

    // 6. Observation sphere and the mean power pattern r = r_obs sin²θ, shown when it fits the window.
    if (params.radius <= rhoView) {
      const r = params.radius
      const circle: [number, number][] = Array.from({ length: 49 }, (_, i) => {
        const th = (Math.PI * i) / 48
        return [r * Math.sin(th), r * Math.cos(th)]
      })
      const lobe: [number, number][] = Array.from({ length: 33 }, (_, i) => {
        const th = (Math.PI * i) / 32
        const radius = r * Math.sin(th) ** 2
        return [radius * Math.sin(th), radius * Math.cos(th)]
      })
      lines.push(
        { points: at(circle, 0), color: EMERALD, opacity: 0.55 },
        { points: at(circle, Math.PI), color: EMERALD, opacity: 0.55 },
        ring(r, scale, EMERALD, 0.55),
        { points: at(lobe, 0), color: EMERALD, opacity: 0.8 },
        { points: at(lobe, Math.PI), color: EMERALD, opacity: 0.8 },
      )
      for (const alpha of PATTERN_AZIMUTHS) {
        lines.push({ points: at(lobe, alpha), color: EMERALD, opacity: 0.3 }, { points: at(lobe, alpha + Math.PI), color: EMERALD, opacity: 0.3 })
      }
      // A thin disc inside the observation ring keeps the pattern readable as a body in WebGL.
      surfaces.push(disc(r, scale, EMERALD, 0.06))
      // Half-power directions θ = 45° and 135°, where the pattern radius is half the sphere radius.
      for (const alpha of [0, Math.PI]) {
        for (const sgn of [1, -1]) {
          const edge = place(r * Math.SQRT1_2, sgn * r * Math.SQRT1_2, alpha, scale)
          lines.push({ points: [[0, 0, 0], edge], color: EMERALD, opacity: 0.4 })
          points.push({ position: place((r * Math.SQRT1_2) / 2, (sgn * r * Math.SQRT1_2) / 2, alpha, scale), color: EMERALD, size: 0.045 })
        }
      }
    }

    return { lines, surfaces, points }
  },
}

export const stills: SpatialStill[] = [
  { name: 'line-being-cut', kind: 'scene', fraction: START, view: 'front' },
  { name: 'equatorial-flux-plate', kind: 'plate', fraction: START },
  { name: 'radiated-loops', kind: 'scene', params: { radius: 6.3, levels: 6, view: 1 }, fraction: 0.25, view: 'front' },
]
