import { CoriolisRossbyWavesDiagram } from '../../../../components/lab/spatial/diagrams/coriolis-rossby-waves'
import { TAU } from '../geometry'
import type { SpatialStill } from '../graduate-studies'
import {
  DEG, MEANDER_LATITUDE_DEG, REFERENCE_LATITUDE, rossbyState,
  type RossbyControls,
} from '../models/coriolis-rossby-waves'
import type { SpatialLesson, SpatialLine, SpatialPoint, SpatialSurface, Vec3 } from '../types'

const AMBER = '#ffc46b'
const CYAN = '#55e6d0'
const ROSE = '#ff9ec4'
const SKY = '#38bdf8'
const WHITE = '#eff8ff'
const VIOLET = '#b59aff'
const GREY = '#9199ae'

const START = 0.5
const EARTH_R = 2.40
const GUIDE_R = 2.43
const JET_R = 2.50
const RING_R = 2.55
const AXIS_R = 2.82
/** East longitude facing the default perspective camera, so east lies right and west lies left. */
const STAGE_LON = -55 * DEG

const asControls = (params: Record<string, number>): RossbyControls => ({
  wind: params.wind,
  wavenumber: params.wavenumber,
  meridional: params.meridional,
})

/**
 * Right-handed spherical coordinates on Earth: Y points to the North Pole, X points to 0° E,
 * Z points to 90° W. Increasing east longitude runs anticlockwise when viewed from above +Y,
 * preserving the Northern Hemisphere Coriolis orientation (cyclonic = anticlockwise).
 */
export function earthPoint(radius: number, latitude: number, longitude: number): Vec3 {
  const cLat = Math.cos(latitude)
  return [radius * cLat * Math.cos(longitude), radius * Math.sin(latitude), -radius * cLat * Math.sin(longitude)]
}

/** Local right-handed orthonormal frame (east, north, up) at geographic (latitude, longitude). */
export function localBasis(latitude: number, longitude: number): { east: Vec3; north: Vec3; up: Vec3 } {
  const sLat = Math.sin(latitude)
  const cLat = Math.cos(latitude)
  const sLon = Math.sin(longitude)
  const cLon = Math.cos(longitude)
  return {
    east: [-sLon, 0, -cLon],
    north: [-sLat * cLon, cLat, sLat * sLon],
    up: [cLat * cLon, sLat, -cLat * sLon],
  }
}

function addScaled(base: Vec3, u: Vec3, su: number, v: Vec3, sv: number): Vec3 {
  return [
    base[0] + u[0] * su + v[0] * sv,
    base[1] + u[1] * su + v[1] * sv,
    base[2] + u[2] * su + v[2] * sv,
  ]
}

/** Parallel ring at constant latitude. */
function parallelRing(radius: number, latitude: number, segments = 72): Vec3[] {
  return Array.from({ length: segments + 1 }, (_, i) => earthPoint(radius, latitude, (TAU * i) / segments))
}

/** Longitudinal arc at fixed latitude from lonA to lonB. */
function longitudeArc(radius: number, latitude: number, lonA: number, lonB: number, segments = 24): Vec3[] {
  const count = Math.max(2, Math.min(48, Math.ceil((Math.abs(lonB - lonA) / TAU) * segments * 2) + 4))
  return Array.from({ length: count + 1 }, (_, i) =>
    earthPoint(radius, latitude, lonA + ((lonB - lonA) * i) / count),
  )
}

/** Tangent arrowhead along a parallel pointing east (dir = +1) or west (dir = -1). */
function zonalArrowHead(radius: number, latitude: number, longitude: number, dir: 1 | -1, size = 0.085): Vec3[] {
  const tip = earthPoint(radius, latitude, longitude)
  const { east, north } = localBasis(latitude, longitude)
  const back = -dir * size
  const wing = size * 0.52
  return [
    addScaled(tip, east, back, north, wing),
    tip,
    addScaled(tip, east, back, north, -wing),
  ]
}

/**
 * Relative-vorticity spin ring tangent to the sphere at (latitude, longitude).
 * `sense = +1` is cyclonic (anticlockwise viewed from above +up, trough);
 * `sense = -1` is anticyclonic (clockwise viewed from above +up, ridge).
 */
function vorticityRing(
  latitude: number,
  longitude: number,
  ringRadius: number,
  sense: 1 | -1,
  color: string,
): SpatialLine[] {
  const centre = earthPoint(RING_R, latitude, longitude)
  const { east, north } = localBasis(latitude, longitude)
  const segs = 28
  const loop: Vec3[] = Array.from({ length: segs + 1 }, (_, i) => {
    const a = (TAU * i) / segs
    return addScaled(centre, east, ringRadius * Math.cos(a), north, ringRadius * Math.sin(a))
  })
  const lines: SpatialLine[] = [{ points: loop, color, opacity: 0.92 }]
  // Two opposing arrowheads on the east and west flanks highlight the induced meridional flow:
  // northward on the west flank of a ridge and east flank of a trough, driving westward propagation.
  const headLen = ringRadius * 0.48
  const headWing = headLen * 0.55
  for (const angle of [0, Math.PI]) {
    const ca = Math.cos(angle)
    const sa = Math.sin(angle)
    // Radial outward unit vector in tangent plane: (ca, sa).
    // Tangent along spin direction: sense * (-sa, ca).
    const tx = -sense * sa
    const ty = sense * ca
    const tip = addScaled(centre, east, ringRadius * ca, north, ringRadius * sa)
    const left = addScaled(tip, east, -tx * headLen + ca * headWing, north, -ty * headLen + sa * headWing)
    const right = addScaled(tip, east, -tx * headLen - ca * headWing, north, -ty * headLen - sa * headWing)
    lines.push({ points: [left, tip, right], color, opacity: 0.98 })
  }
  return lines
}

/** Build the static Earth sphere mesh and graticule once and reuse across frames. */
const STATIC_EARTH = (() => {
  const surface: SpatialSurface = { vertices: [], indices: [], color: GREY, opacity: 0.11 }
  const lonSegs = 28
  const latSegs = 14
  for (let i = 0; i <= latSegs; i++) {
    const lat = -Math.PI / 2 + (Math.PI * i) / latSegs
    for (let j = 0; j < lonSegs; j++) {
      surface.vertices.push(earthPoint(EARTH_R, lat, (TAU * j) / lonSegs))
      if (i < latSegs) {
        const a = i * lonSegs + j
        const b = i * lonSegs + ((j + 1) % lonSegs)
        surface.indices.push(a, b, a + lonSegs, b, b + lonSegs, a + lonSegs)
      }
    }
  }

  const lines: SpatialLine[] = []
  for (const latDeg of [-60, -30, 0, 30, 60]) {
    lines.push({
      points: parallelRing(EARTH_R * 1.003, latDeg * DEG, 60),
      color: GREY,
      opacity: latDeg === 0 ? 0.42 : 0.25,
    })
  }
  for (let i = 0; i < 12; i++) {
    const lon = (TAU * i) / 12
    lines.push({
      points: Array.from({ length: 37 }, (_, k) => earthPoint(EARTH_R * 1.003, -Math.PI / 2 + (Math.PI * k) / 36, lon)),
      color: GREY,
      opacity: 0.22,
    })
  }
  // Polar rotation axis and small anticlockwise spin indicator at the North Pole.
  lines.push({ points: [[0, -AXIS_R, 0], [0, AXIS_R, 0]], color: GREY, opacity: 0.4 })
  const spinR = 0.28
  const spinY = AXIS_R - 0.14
  const spinArc: Vec3[] = Array.from({ length: 19 }, (_, k) => {
    const a = -0.2 + (1.45 * Math.PI * k) / 18
    return [spinR * Math.cos(a), spinY, -spinR * Math.sin(a)]
  })
  lines.push({ points: spinArc, color: GREY, opacity: 0.6 })
  const tip = spinArc[spinArc.length - 1]
  const prev = spinArc[spinArc.length - 2]
  const dx = tip[0] - prev[0]
  const dz = tip[2] - prev[2]
  const len = Math.hypot(dx, dz)
  const ux = dx / len
  const uz = dz / len
  lines.push({
    points: [
      [tip[0] - ux * 0.08 - uz * 0.045, spinY, tip[2] - uz * 0.08 + ux * 0.045],
      tip,
      [tip[0] - ux * 0.08 + uz * 0.045, spinY, tip[2] - uz * 0.08 - ux * 0.045],
    ],
    color: GREY,
    opacity: 0.65,
  })
  const points: SpatialPoint[] = [
    { position: [0, EARTH_R * 1.005, 0], color: GREY, size: 0.04 },
    { position: [0, -EARTH_R * 1.005, 0], color: GREY, size: 0.04 },
  ]
  return { surface, lines, points }
})()

const signed = (value: number, digits: number) => `${value < 0 ? '−' : '+'}${Math.abs(value).toFixed(digits)}`
const signedZero = (value: number, digits: number) =>
  Math.abs(value) < 0.5 * 10 ** -digits ? `0.${'0'.repeat(digits)}` : signed(value, digits)
const directionWord = (speed: number) => speed < -0.005 ? 'west' : speed > 0.005 ? 'east' : 'stationary'
const formatPeriod = (days: number) => (!Number.isFinite(days) || days > 999 ? 'stationary' : `${days.toFixed(1)} d`)

export const lesson: SpatialLesson = {
  slug: 'coriolis-rossby-waves',
  blogSlug: 'why-jet-stream-meanders-drift-west-against-an-eastward-wind',
  title: 'Rossby planetary waves on a beta-plane',
  category: 'earth',
  description: 'Conserve potential vorticity across mid-latitudes and see why jet-stream meanders propagate west and lock into stationary blocking waves.',
  accent: SKY,
  diagram: CoriolisRossbyWavesDiagram,
  cameraDistance: 8.2,
  inspectionStart: START,
  timelineLabel: 'Animation timeline · 3-day barotropic evolution at 45° N',
  defaults: { wind: 20, wavenumber: 3, meridional: 1 },
  controls: [
    { key: 'wind', label: 'Mean eastward jet speed U', min: 0, max: 50, step: 1, unit: 'm/s' },
    { key: 'wavenumber', label: 'Zonal wavenumber m (around 45° N)', min: 2, max: 8, step: 1 },
    { key: 'meridional', label: 'Meridional confinement l / k₀', min: 0, max: 4, step: 0.5 },
  ],
  presets: [
    { label: 'Retrograde planetary wave', params: { wind: 20, wavenumber: 3, meridional: 1 } },
    { label: 'Stationary blocking wave', params: { wind: 20, wavenumber: 4, meridional: 1 } },
    { label: 'Westward energy (k < l)', params: { wind: 5, wavenumber: 2, meridional: 3 } },
    { label: 'Zero-wind beta drift', params: { wind: 0, wavenumber: 3, meridional: 1 } },
  ],
  stops: [
    { label: 'Day 0 (launch)', fraction: 0 },
    { label: 'Day 1.5 (retrograde split)', fraction: START },
    { label: 'Day 3 (full run)', fraction: 1 },
  ],
  legend: [
    { color: AMBER, label: 'Undulating jet-stream ribbon (Rossby meander)' },
    { color: CYAN, label: 'Cyclonic trough vorticity rings (ζ > 0, anticlockwise)' },
    { color: ROSE, label: 'Anticyclonic ridge vorticity rings (ζ < 0, clockwise)' },
    { color: SKY, label: 'Eastward background jet U, 45° N guide and channel rails' },
    { color: WHITE, label: 'Tracked ridge crest (phase drift c_x) and Day 0 meridian' },
    { color: VIOLET, label: 'Wavepacket energy marker (group drift c_gx)' },
    { color: GREY, label: 'Earth sphere, graticule and rotation axis' },
  ],
  explanation: 'An amber jet-stream ribbon meanders about the 45° N parallel on a spinning Earth. Where the ribbon bends north into higher planetary vorticity f, air gains clockwise (rose) anticyclonic spin; where it dips south into lower f, air gains anticlockwise (cyan) cyclonic spin, conserving ζ + f. Together those vortices push air north on the west side of each ridge and south on the east side, driving crests westward relative to the wind. From the white Day 0 launch meridian, compare three markers: the sky-blue parcel blown east by the jet U, the white ridge crest moving at phase speed c_x, and the violet pulse carrying wave energy at group velocity c_gx.',
  limitation: 'Linearised, unforced barotropic flow on a tangent 45° N beta-plane with uniform eastward wind U and fixed meridional wavenumber l. Real mid-latitude jets have horizontal and vertical shear, baroclinic instability, mountain topography and finite spherical curvature: at ±8° from 45° N the exact spherical change 2Ω(sin λ − sin λ₀) differs from βη by about 7%. Drawn meander amplitude is 8° of latitude (≈ 890 km) and spin-ring radii are visualised to scale cleanly around the globe while all speeds and shifts come from the exact analytical dispersion relation.',
  readouts(params, fraction = START) {
    const state = rossbyState(asControls(params), fraction)
    const regime = Math.abs(state.wavenumber - state.meridional) < 1e-9
      ? 'k = l'
      : state.wavenumber < state.meridional
        ? 'k < l'
        : 'k > l'
    const msText = state.stationaryWavenumber === null
      ? (state.wind <= 0 ? 'none (all west)' : 'none (all east)')
      : `m_s = ${state.stationaryWavenumber.toFixed(2)}`
    return [
      {
        label: 'Zonal phase speed c_x · period',
        value: `${signed(state.phaseSpeed, 2)} m/s (${directionWord(state.phaseSpeed)}) · ${formatPeriod(state.periodDays)}`,
      },
      {
        label: 'Zonal group speed c_gx · regime',
        value: `${signed(state.groupSpeed, 2)} m/s (${directionWord(state.groupSpeed)} · ${regime})`,
      },
      {
        label: 'Stationary mode m_s · stall wind U_s',
        value: `${msText} · U_s = ${state.stationaryWind.toFixed(2)} m/s`,
      },
      {
        label: `Day ${state.timeDays.toFixed(2)} shift: crest · wind · energy`,
        value: `${signedZero(state.phaseShiftDeg, 1)}° · ${signedZero(state.windShiftDeg, 1)}° · ${signedZero(state.groupShiftDeg, 1)}°`,
      },
    ]
  },
  build(params, phase) {
    const fraction = Math.min(1, Math.max(0, phase / TAU))
    const state = rossbyState(asControls(params), fraction)
    const m = state.wavenumber

    const lines: SpatialLine[] = [...STATIC_EARTH.lines]
    const surfaces: SpatialSurface[] = [STATIC_EARTH.surface]
    const points: SpatialPoint[] = [...STATIC_EARTH.points]

    // 1. Reference 45° N parallel and meridional waveguide rails (SKY).
    const wallDeg = 9 + 17 / (1 + 0.85 * state.meridional)
    const wallRad = wallDeg * DEG
    const railOpacity = state.meridional === 0 ? 0.22 : Math.min(0.55, 0.30 + 0.06 * state.meridional)
    lines.push({ points: parallelRing(GUIDE_R, REFERENCE_LATITUDE, 72), color: SKY, opacity: 0.52 })
    lines.push({ points: parallelRing(GUIDE_R, REFERENCE_LATITUDE + wallRad, 64), color: SKY, opacity: railOpacity })
    lines.push({ points: parallelRing(GUIDE_R, REFERENCE_LATITUDE - wallRad, 64), color: SKY, opacity: railOpacity })

    // Short eastward background-wind chevrons along 45° N whose length grows with U.
    if (state.wind > 0.5) {
      const spanRad = (0.04 + 0.14 * (state.wind / 50))
      for (let i = 0; i < 8; i++) {
        const lonA = STAGE_LON + (TAU * (i + 0.5)) / 8 - spanRad * 0.5
        const lonB = lonA + spanRad
        lines.push({ points: longitudeArc(GUIDE_R + 0.01, REFERENCE_LATITUDE, lonA, lonB, 6), color: SKY, opacity: 0.72 })
        lines.push({ points: zonalArrowHead(GUIDE_R + 0.01, REFERENCE_LATITUDE, lonB, 1, 0.065), color: SKY, opacity: 0.85 })
      }
    }

    // 2. Day 0 launch meridian segment crossing the mid-latitude waveguide (WHITE).
    lines.push({
      points: Array.from({ length: 19 }, (_, k) =>
        earthPoint(GUIDE_R + 0.015, REFERENCE_LATITUDE - wallRad + (2 * wallRad * k) / 18, STAGE_LON),
      ),
      color: WHITE,
      opacity: 0.55,
    })

    // 3. Undulating amber jet-stream ribbon at 45° N propagating at exact phase speed c_x (AMBER).
    const ampRad = MEANDER_LATITUDE_DEG * DEG
    const halfWidthRad = (2.1 + 1.1 / (1 + 0.6 * state.meridional)) * DEG
    const segs = 144
    const centreLine: Vec3[] = []
    const northEdge: Vec3[] = []
    const southEdge: Vec3[] = []
    const ribbonVerts: Vec3[] = []
    const ribbonIndices: number[] = []

    for (let i = 0; i <= segs; i++) {
      const lon = STAGE_LON + (TAU * i) / segs
      const wavePhase = m * (lon - STAGE_LON - state.phaseShiftRad)
      const lat = REFERENCE_LATITUDE + ampRad * Math.cos(wavePhase)
      const pMid = earthPoint(JET_R, lat, lon)
      const pNorth = earthPoint(JET_R, lat + halfWidthRad, lon)
      const pSouth = earthPoint(JET_R, lat - halfWidthRad, lon)
      centreLine.push(pMid)
      northEdge.push(pNorth)
      southEdge.push(pSouth)
      ribbonVerts.push(pSouth, pNorth)
      if (i > 0) {
        const prev = (i - 1) * 2
        const curr = i * 2
        ribbonIndices.push(prev, prev + 1, curr, curr, prev + 1, curr + 1)
      }
    }
    surfaces.push({ vertices: ribbonVerts, indices: ribbonIndices, color: AMBER, opacity: 0.24 })
    lines.push({ points: centreLine, color: AMBER, opacity: 1 })
    lines.push({ points: northEdge, color: AMBER, opacity: 0.58 })
    lines.push({ points: southEdge, color: AMBER, opacity: 0.58 })

    // 4. Relative-vorticity spin rings inside each ridge (ROSE, CW) and trough (CYAN, CCW).
    const ringRadius = Math.max(0.14, Math.min(0.30, 0.88 / m))
    const ridgeLat = REFERENCE_LATITUDE + ampRad
    const troughLat = REFERENCE_LATITUDE - ampRad
    for (let k = 0; k < m; k++) {
      const ridgeLon = STAGE_LON + state.phaseShiftRad + (TAU * k) / m
      const troughLon = ridgeLon + Math.PI / m
      lines.push(...vorticityRing(ridgeLat, ridgeLon, ringRadius, -1, ROSE))
      lines.push(...vorticityRing(troughLat, troughLon, ringRadius, 1, CYAN))
      points.push({ position: earthPoint(RING_R, ridgeLat, ridgeLon), color: ROSE, size: 0.042 })
      points.push({ position: earthPoint(RING_R, troughLat, troughLon), color: CYAN, size: 0.042 })
    }

    // 5. Three synchronized Day-0-to-now trackers: wind parcel (SKY), tracked crest (WHITE), energy pulse (VIOLET).
    const windLon = STAGE_LON + state.windShiftRad
    if (Math.abs(state.windShiftRad) > 1e-3) {
      lines.push({ points: longitudeArc(JET_R + 0.035, REFERENCE_LATITUDE, STAGE_LON, windLon), color: SKY, opacity: 0.95 })
      lines.push({ points: zonalArrowHead(JET_R + 0.035, REFERENCE_LATITUDE, windLon, state.windShiftRad > 0 ? 1 : -1, 0.10), color: SKY, opacity: 1 })
    }
    points.push({ position: earthPoint(JET_R + 0.04, REFERENCE_LATITUDE, windLon), color: SKY, size: 0.08 })

    const crestLon = STAGE_LON + state.phaseShiftRad
    if (Math.abs(state.phaseShiftRad) > 1e-3) {
      lines.push({ points: longitudeArc(RING_R + 0.045, ridgeLat, STAGE_LON, crestLon), color: WHITE, opacity: 0.92 })
      lines.push({ points: zonalArrowHead(RING_R + 0.045, ridgeLat, crestLon, state.phaseShiftRad > 0 ? 1 : -1, 0.105), color: WHITE, opacity: 1 })
    }
    points.push({ position: earthPoint(RING_R + 0.05, ridgeLat, crestLon), color: WHITE, size: 0.09 })

    const groupLon = STAGE_LON + state.groupShiftRad
    const groupLat = REFERENCE_LATITUDE - 2.5 * DEG
    if (Math.abs(state.groupShiftRad) > 1e-3) {
      lines.push({ points: longitudeArc(RING_R + 0.08, groupLat, STAGE_LON, groupLon), color: VIOLET, opacity: 0.95 })
      lines.push({ points: zonalArrowHead(RING_R + 0.08, groupLat, groupLon, state.groupShiftRad > 0 ? 1 : -1, 0.105), color: VIOLET, opacity: 1 })
    }
    // Energy packet halo around the group-velocity marker so it stands out even at Day 0.
    const energyCentre = earthPoint(RING_R + 0.085, groupLat, groupLon)
    const { east: ge, north: gn } = localBasis(groupLat, groupLon)
    const halo: Vec3[] = Array.from({ length: 17 }, (_, i) => {
      const a = (TAU * i) / 16
      return addScaled(energyCentre, ge, 0.13 * Math.cos(a), gn, 0.13 * Math.sin(a))
    })
    lines.push({ points: halo, color: VIOLET, opacity: 0.92 })
    points.push({ position: energyCentre, color: VIOLET, size: 0.085 })

    return { lines, surfaces, points }
  },
}

export const stills: SpatialStill[] = [
  { name: 'retrograde-meander', kind: 'scene', fraction: START, view: 'perspective' },
  { name: 'polar-blocking-wave', kind: 'scene', params: { wind: 20, wavenumber: 4, meridional: 1 }, fraction: START, view: 'top' },
  { name: 'dispersion-and-pv-plate', kind: 'plate', fraction: START },
]
