import { BrachistochroneCycloidDiagram } from '../../../../components/lab/spatial/diagrams/brachistochrone-cycloid'
import { TAU, arrow } from '../geometry'
import type { SpatialStill } from '../graduate-studies'
import {
  cycloidPoint,
  raceFrame,
  sampleTrackProfile,
  type Point2,
  type TrackKey,
} from '../models/brachistochrone-cycloid'
import type { SpatialLesson, SpatialLine, SpatialPoint, SpatialSurface, Vec3 } from '../types'

const SKY = '#4c9be8'
const ROSE = '#ff9ec4'
const VIOLET = '#b59aff'
const TEAL = '#55e6d0'
const AMBER = '#ffc46b'
const GREY = '#9199ae'

/** World layout: uniform 1.80 world units per metre, gravity downward along −y. */
export const WORLD_SCALE = 1.80
export const WORLD_Y_TOP = 1.22
const RAIL_HALF_WIDTH = 0.062
const Z_LANES: Record<TrackKey, number> = {
  circle: 1.50,
  cycloid: 0.50,
  parabola: -0.50,
  ramp: -1.50,
}
const Z_GANTRY = 1.62

/** Default entry stop: the instant the cycloid bead wins at X/Y = 2.4 (0.893 s of 1.174 s). */
const START = 0.761
const TAUT_MEET = 0.635

const toWorld = (x: number, yDown: number, z: number, xMid: number): Vec3 => [
  WORLD_SCALE * (x - xMid),
  WORLD_Y_TOP - WORLD_SCALE * yDown,
  z,
]

/** Build a 3D twin-rail ribbon with cross-ties for one track profile. */
function buildRail(
  profile: Point2[],
  z: number,
  xMid: number,
  color: string,
  ribbonOpacity: number,
  lineOpacity = 0.95,
): { lines: SpatialLine[]; surface: SpatialSurface } {
  const left: Vec3[] = []
  const right: Vec3[] = []
  const vertices: Vec3[] = []
  const indices: number[] = []
  for (let i = 0; i < profile.length; i++) {
    const p = profile[i]
    const l = toWorld(p.x, p.y, z - RAIL_HALF_WIDTH, xMid)
    const r = toWorld(p.x, p.y, z + RAIL_HALF_WIDTH, xMid)
    left.push(l)
    right.push(r)
    vertices.push(l, r)
    if (i > 0) {
      const a = 2 * (i - 1)
      const b = a + 1
      const c = 2 * i
      const d = c + 1
      indices.push(a, b, c, b, d, c)
    }
  }
  const lines: SpatialLine[] = [
    { points: left, color, opacity: lineOpacity },
    { points: right, color, opacity: lineOpacity },
  ]
  const stride = Math.max(1, Math.floor((profile.length - 1) / 6))
  for (let i = stride; i < profile.length - 1; i += stride) {
    lines.push({ points: [left[i], right[i]], color, opacity: 0.45 })
  }
  return { lines, surface: { vertices, indices, color, opacity: ribbonOpacity } }
}

export const lesson: SpatialLesson = {
  slug: 'brachistochrone-cycloid',
  blogSlug: 'the-fastest-path-downhill-drops-past-the-finish',
  title: 'Brachistochrone and tautochrone',
  category: 'maths',
  description: 'Race beads down a straight ramp, parabola, circular arc and cycloid, and see when the fastest slide dips below the finish.',
  accent: SKY,
  diagram: BrachistochroneCycloidDiagram,
  cameraDistance: 8.4,
  inspectionStart: START,
  timelineLabel: 'Animation timeline · race clock from release to the ramp finish',
  defaults: { ratio: 2.4, release: 0.45, tracks: 0 },
  controls: [
    { key: 'ratio', label: 'Horizontal span ÷ drop (X/Y)', min: 0.6, max: 3.2, step: 0.01 },
    { key: 'release', label: 'Tautochrone release height fraction', min: 0.15, max: 0.85, step: 0.05 },
    {
      key: 'tracks',
      label: 'Tracks shown',
      min: 0,
      max: 1,
      step: 1,
      choices: [
        { label: 'All four', value: 0 },
        { label: 'Cycloid and ramp', value: 1 },
      ],
    },
  ],
  presets: [
    { label: 'Dips below finish (X/Y = 2.4)', params: { ratio: 2.4, release: 0.45, tracks: 0 } },
    { label: 'Critical flat finish (X/Y = 1.57)', params: { ratio: 1.57, release: 0.45, tracks: 0 } },
    { label: 'Steep drop, no dip (X/Y = 0.8)', params: { ratio: 0.8, release: 0.45, tracks: 0 } },
    { label: 'Wide span, deep dip (X/Y = 3.2)', params: { ratio: 3.2, release: 0.25, tracks: 0 } },
  ],
  stops: [
    { label: 'Released at rest', fraction: 0 },
    { label: 'Lowest point (tautochrone)', fraction: TAUT_MEET },
    { label: 'Cycloid finishes', fraction: START },
    { label: 'Ramp finishes', fraction: 1 },
  ],
  legend: [
    { color: SKY, label: 'Cycloid rail (brachistochrone) and lead bead' },
    { color: ROSE, label: 'Tautochrone bead, release mark and below-finish dip' },
    { color: VIOLET, label: 'Circular arc rail (vertical start) and bead' },
    { color: TEAL, label: 'Parabola rail (flat finish) and bead' },
    { color: AMBER, label: 'Straight ramp (shortest distance) and bead' },
    { color: GREY, label: 'Start/finish bars and horizontal finish plane (y = Y)' },
  ],
  explanation: 'Four parallel frictionless rails connect the same start (0, 0) to the same finish (X, Y) with drop Y = 1 m held fixed: a vertical-start circular arc in front, the cycloid, a flat-finishing parabola and a straight ramp at the back. The translucent grey deck sits at the finish height y = Y. Whenever X/Y exceeds π/2 (about 1.57), the cycloid plunges through that deck and climbs back up to beat every shorter track. A second rose bead starts lower on the cycloid at the chosen release height fraction and meets the lead bead at the exact lowest point in π√(R/g) seconds.',
  limitation: 'Frictionless point masses under uniform gravity g = 9.81 m s⁻² with no air drag and no rolling rotational inertia. Real balls roll rather than slide, scaling every travel time by √(7/5) for a solid sphere without changing the winning curve. The circular competitor uses Galileo’s vertical-start arc through (0, 0) and (X, Y), and the parabola places its horizontal vertex at (X, Y). When X/Y is below π/2, the cycloid’s lowest point lies past the finish and is drawn as a faint extension.',
  readouts(params, fraction = START) {
    const ratio = params.ratio ?? 2.4
    const release = params.release ?? 0.45
    const frame = raceFrame({ ratio, release }, fraction)
    const { geometry: geom, time, tautochrone } = frame
    const { cycloid } = geom
    return [
      {
        label: 'Finish times (cycloid · circle · parabola · ramp)',
        value: `${geom.times.cycloid.toFixed(3)} · ${geom.times.circle.toFixed(3)} · ${geom.times.parabola.toFixed(3)} · ${geom.times.ramp.toFixed(3)} s`,
      },
      {
        label: 'Cycloid dip below finish (θ_end, radius R)',
        value: `${cycloid.dip.toFixed(3)} m (${cycloid.thetaEndDeg.toFixed(1)}°, R = ${cycloid.radius.toFixed(3)} m)`,
      },
      {
        label: 'Tautochrone to bottom (release height above bottom)',
        value: `${cycloid.tautochroneTime.toFixed(3)} s from ${tautochrone.releaseHeightAboveBottom.toFixed(3)} m`,
      },
      {
        label: 'Snell invariant v/sin φ · race clock',
        value: `${cycloid.snellInvariant.toFixed(3)} m/s · t = ${time.toFixed(3)} s`,
      },
    ]
  },
  build(params, phase) {
    const ratio = params.ratio ?? 2.4
    const release = params.release ?? 0.45
    const showAll = (params.tracks ?? 0) < 0.5
    const fraction = Math.min(1, Math.max(0, phase / TAU))
    const frame = raceFrame({ ratio, release }, fraction)
    const { geometry: geom, beads, tautochrone } = frame
    const { cycloid } = geom
    const span = cycloid.span
    const drop = cycloid.drop
    const xExtent = cycloid.dipsBelowFinish ? span : Math.max(span, cycloid.lowestPoint.x)
    const xMid = 0.5 * xExtent

    const lines: SpatialLine[] = []
    const surfaces: SpatialSurface[] = []
    const points: SpatialPoint[] = []

    // Start gantry, finish gate and translucent horizontal finish-level deck at y = Y.
    const startLeft = toWorld(0, 0, -Z_GANTRY, xMid)
    const startRight = toWorld(0, 0, Z_GANTRY, xMid)
    const deckStartLeft = toWorld(0, drop, -Z_GANTRY, xMid)
    const deckStartRight = toWorld(0, drop, Z_GANTRY, xMid)
    const finishLeft = toWorld(span, drop, -Z_GANTRY, xMid)
    const finishRight = toWorld(span, drop, Z_GANTRY, xMid)

    surfaces.push({
      vertices: [deckStartLeft, deckStartRight, finishRight, finishLeft],
      indices: [0, 1, 2, 0, 2, 3],
      color: GREY,
      opacity: 0.09,
    })
    lines.push(
      { points: [startLeft, startRight], color: GREY, opacity: 0.85 },
      { points: [startLeft, deckStartLeft], color: GREY, opacity: 0.45 },
      { points: [startRight, deckStartRight], color: GREY, opacity: 0.45 },
      { points: [finishLeft, finishRight], color: GREY, opacity: 0.9 },
      { points: [deckStartLeft, finishLeft, finishRight, deckStartRight, deckStartLeft], color: GREY, opacity: 0.35 },
      { points: [finishLeft, toWorld(span, drop - 0.14, -Z_GANTRY, xMid)], color: GREY, opacity: 0.7 },
      { points: [finishRight, toWorld(span, drop - 0.14, Z_GANTRY, xMid)], color: GREY, opacity: 0.7 },
    )
    for (const u of [0.25, 0.5, 0.75]) {
      lines.push({
        points: [toWorld(span * u, drop, -Z_GANTRY, xMid), toWorld(span * u, drop, Z_GANTRY, xMid)],
        color: GREY,
        opacity: 0.22,
      })
    }

    // Parallel 3D twin-rail tracks.
    const trackSpecs: { key: TrackKey; color: string; visible: boolean; ribbonOpacity: number }[] = [
      { key: 'cycloid', color: SKY, visible: true, ribbonOpacity: 0.22 },
      { key: 'circle', color: VIOLET, visible: showAll, ribbonOpacity: 0.14 },
      { key: 'parabola', color: TEAL, visible: showAll, ribbonOpacity: 0.14 },
      { key: 'ramp', color: AMBER, visible: true, ribbonOpacity: 0.14 },
    ]
    for (const spec of trackSpecs) {
      if (!spec.visible) continue
      const z = Z_LANES[spec.key]
      const profile = sampleTrackProfile(geom, spec.key, 48)
      const rail = buildRail(profile, z, xMid, spec.color, spec.ribbonOpacity)
      lines.push(...rail.lines)
      surfaces.push(rail.surface)

      const bead = beads[spec.key]
      const beadPos = toWorld(bead.x, bead.y, z, xMid)
      points.push({ position: beadPos, color: spec.color, size: spec.key === 'cycloid' ? 0.115 : 0.098 })
      // Vertical drop stem from each bead to the finish plane highlights dips below y = Y.
      lines.push({
        points: [beadPos, toWorld(bead.x, drop, z, xMid)],
        color: spec.color,
        opacity: spec.key === 'cycloid' ? 0.5 : 0.28,
      })
    }

    // Faint cycloid continuation to θ = π when X/Y < π/2, so the tautochrone bottom stays visible.
    if (!cycloid.dipsBelowFinish) {
      const extPts: Vec3[] = []
      const steps = 20
      for (let i = 0; i <= steps; i++) {
        const th = cycloid.thetaEnd + ((Math.PI - cycloid.thetaEnd) * i) / steps
        const p = cycloidPoint(cycloid.radius, th)
        extPts.push(toWorld(p.x, p.y, Z_LANES.cycloid, xMid))
      }
      lines.push({ points: extPts, color: SKY, opacity: 0.3 })
    }

    // Below-finish dip curtain and drop arrow under the cycloid when θ_end > π.
    if (cycloid.dipsBelowFinish) {
      const thetaCross = Math.acos(1 - drop / cycloid.radius)
      const steps = 24
      const vertices: Vec3[] = []
      const indices: number[] = []
      for (let i = 0; i <= steps; i++) {
        const th = thetaCross + ((cycloid.thetaEnd - thetaCross) * i) / steps
        const p = cycloidPoint(cycloid.radius, th)
        vertices.push(
          toWorld(p.x, drop, Z_LANES.cycloid, xMid),
          toWorld(p.x, p.y, Z_LANES.cycloid, xMid),
        )
        if (i > 0) {
          const a = 2 * (i - 1), b = a + 1, c = 2 * i, d = c + 1
          indices.push(a, b, c, b, d, c)
        }
      }
      surfaces.push({ vertices, indices, color: ROSE, opacity: 0.22 })
      lines.push(
        ...arrow(
          toWorld(cycloid.lowestPoint.x, drop, Z_LANES.cycloid, xMid),
          toWorld(cycloid.lowestPoint.x, cycloid.lowestPoint.y, Z_LANES.cycloid, xMid),
          ROSE,
        ),
      )
    }

    // Tautochrone bead, release tick and swept arc alongside the cycloid rail.
    const zTaut = Z_LANES.cycloid + 0.095
    const rel = tautochrone.releasePoint
    const tautPos = toWorld(tautochrone.point.x, tautochrone.point.y, zTaut, xMid)
    const botPos = toWorld(cycloid.lowestPoint.x, cycloid.lowestPoint.y, zTaut, xMid)
    lines.push({
      points: [
        toWorld(rel.x, rel.y, Z_LANES.cycloid - 0.09, xMid),
        toWorld(rel.x, rel.y, zTaut + 0.07, xMid),
      ],
      color: ROSE,
      opacity: 0.85,
    })
    const swept: Vec3[] = []
    const sweepSteps = 20
    for (let i = 0; i <= sweepSteps; i++) {
      const th = tautochrone.releaseTheta + ((tautochrone.theta - tautochrone.releaseTheta) * i) / sweepSteps
      const p = cycloidPoint(cycloid.radius, th)
      swept.push(toWorld(p.x, p.y, zTaut, xMid))
    }
    lines.push({ points: swept, color: ROSE, opacity: 0.85 })
    points.push(
      { position: toWorld(rel.x, rel.y, zTaut, xMid), color: ROSE, size: 0.052 },
      { position: botPos, color: ROSE, size: 0.052 },
      { position: tautPos, color: ROSE, size: 0.10 },
    )

    return { lines, surfaces, points }
  },
}

export const stills: SpatialStill[] = [
  { name: 'four-rails-race', kind: 'scene', fraction: START, view: 'perspective' },
  { name: 'tautochrone-bottom-meet', kind: 'scene', fraction: TAUT_MEET, view: 'front' },
  { name: 'profile-times-snell', kind: 'plate', fraction: START },
]
