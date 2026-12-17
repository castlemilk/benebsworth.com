import { MagnetosphereBowShockDiagram } from '../../../../components/lab/spatial/diagrams/magnetosphere-bow-shock'
import { TAU } from '../geometry'
import type { SpatialStill } from '../graduate-studies'
import {
  DEG, R_GEO, bowShockRadius, formatLocalTime, magnetosphereState, sampleStreamline, shueRadius,
  solarWindStreamline, traceFieldLine,
  type MagnetosphereControls, type MagnetosphereState, type StreamlineData,
} from '../models/magnetosphere-bow-shock'
import type { SpatialLesson, SpatialLine, SpatialPoint, SpatialSurface, Vec3 } from '../types'

const SKY = '#38bdf8'
const CYAN = '#55e6d0'
const VIOLET = '#b59aff'
const AMBER = '#ffc46b'
const ROSE = '#ff9ec4'
const WHITE = '#eff8ff'
const GREY = '#9199ae'

/** World units per Earth radius and horizontal shift so bow shock (+X) and magnetotail (−X) both fit inside ±3.0. */
export const WORLD_SCALE = 0.115
export const X_SHIFT = 0.35
export const GSM_X_MIN = -24.5
export const GSM_X_MAX = 21.8
export const GSM_RHO_MAX = 24.0
const START = 0.5

const asControls = (params: Record<string, number>): MagnetosphereControls => ({
  v_sw: params.v_sw,
  n_p: params.n_p,
  bz: params.bz,
})

/**
 * Proper right-handed rotation from GSM (X sunward, Y duskward, Z north) to Three.js world
 * (x sunward right, y north up, z dawnward out of screen), shifted slightly along x so the
 * dayside bow shock and nightside magnetotail sit balanced inside the ±3.05 stage box.
 * Determinant of the linear part is +1, preserving prograde anticlockwise GEO motion viewed from +Z.
 */
export const gsmToWorld = ([x, y, z]: Vec3): Vec3 => [
  WORLD_SCALE * x + X_SHIFT,
  WORLD_SCALE * z,
  y === 0 ? 0 : -WORLD_SCALE * y,
]

type CachedStage = {
  lines: SpatialLine[]
  surfaces: SpatialSurface[]
  staticPoints: SpatialPoint[]
  streams: StreamlineData[]
}

const stageCache = new Map<string, CachedStage>()

/** Bisect the largest polar angle θ where an axisymmetric surface r(θ) stays inside [xMin, rhoMax]. */
function boundaryTheta(
  radiusOf: (theta: number) => number,
  maxTheta: number,
  xMin: number,
  rhoMax: number,
): number {
  let low = 0.04
  let high = maxTheta
  for (let i = 0; i < 40; i++) {
    const mid = 0.5 * (low + high)
    const r = radiusOf(mid)
    const inside = Number.isFinite(r) && r * Math.cos(mid) >= xMin && r * Math.sin(mid) <= rhoMax
    if (inside) low = mid
    else high = mid
  }
  return low
}

/** Build an axisymmetric shell mesh around the GSM X axis from nose θ = 0 out to θ = thetaMax. */
function axisymmetricShell(
  radiusOf: (theta: number) => number,
  thetaMax: number,
  nTheta: number,
  nPhi: number,
  color: string,
  opacity: number,
): SpatialSurface {
  const vertices: Vec3[] = [gsmToWorld([radiusOf(0), 0, 0])]
  const indices: number[] = []
  for (let i = 1; i <= nTheta; i++) {
    // Cluster rings slightly toward the curved nose for a smoother subsolar profile.
    const u = i / nTheta
    const theta = thetaMax * (0.25 * u + 0.75 * u * u)
    const r = radiusOf(theta)
    const x = r * Math.cos(theta)
    const rho = r * Math.sin(theta)
    for (let j = 0; j < nPhi; j++) {
      const phi = (TAU * j) / nPhi
      vertices.push(gsmToWorld([x, rho * Math.cos(phi), rho * Math.sin(phi)]))
    }
  }
  for (let j = 0; j < nPhi; j++) {
    const next = (j + 1) % nPhi
    indices.push(0, 1 + j, 1 + next)
  }
  for (let i = 1; i < nTheta; i++) {
    const rowA = 1 + (i - 1) * nPhi
    const rowB = 1 + i * nPhi
    for (let j = 0; j < nPhi; j++) {
      const next = (j + 1) % nPhi
      const a = rowA + j
      const b = rowA + next
      const c = rowB + j
      const d = rowB + next
      indices.push(a, c, b, b, c, d)
    }
  }
  return { vertices, indices, color, opacity }
}

/** Build a small 3D Earth sphere of radius 1 R_E centred at the GSM origin. */
function earthSurface(): SpatialSurface {
  const nLat = 10
  const nLon = 16
  const vertices: Vec3[] = []
  const indices: number[] = []
  for (let i = 0; i <= nLat; i++) {
    const lat = -Math.PI / 2 + (Math.PI * i) / nLat
    const cosL = Math.cos(lat)
    const sinL = Math.sin(lat)
    for (let j = 0; j < nLon; j++) {
      const lon = (TAU * j) / nLon
      vertices.push(gsmToWorld([cosL * Math.cos(lon), cosL * Math.sin(lon), sinL]))
      if (i < nLat) {
        const a = i * nLon + j
        const b = i * nLon + ((j + 1) % nLon)
        indices.push(a, b, a + nLon, b, b + nLon, a + nLon)
      }
    }
  }
  return { vertices, indices, color: SKY, opacity: 0.42 }
}

/** Clamp a GSM point safely inside the scene box before transforming to world coordinates. */
function clipFieldLine(raw: Vec3[]): Vec3[] {
  const out: Vec3[] = []
  for (const [x, y, z] of raw) {
    const rho = Math.hypot(y, z)
    const xc = Math.max(GSM_X_MIN, Math.min(GSM_X_MAX, x))
    const scale = rho > GSM_RHO_MAX ? GSM_RHO_MAX / rho : 1
    out.push(gsmToWorld([xc, y * scale, z * scale]))
  }
  return out
}

/** Small arrowhead at the start of an incoming solar-wind streamline pointing along −X_GSM. */
function windArrowhead(xTip: number, rho: number, azimuth: number): SpatialLine {
  const cosP = Math.cos(azimuth)
  const sinP = Math.sin(azimuth)
  const back = 0.95
  const wing = 0.48
  const tip = gsmToWorld([xTip, rho * cosP, rho * sinP])
  const a = gsmToWorld([xTip + back, (rho + wing) * cosP, (rho + wing) * sinP])
  const b = gsmToWorld([xTip + back, Math.max(0.3, rho - wing) * cosP, Math.max(0.3, rho - wing) * sinP])
  return { points: [a, tip, b], color: ROSE, opacity: 0.78 }
}

function buildStaticStage(state: MagnetosphereState): CachedStage {
  const { rMp, alpha, bowShock, mach, geoExposure, controls } = state
  const rBsDraw = Math.min(bowShock.rBs, GSM_X_MAX - 0.02)
  const lines: SpatialLine[] = []
  const surfaces: SpatialSurface[] = []
  const staticPoints: SpatialPoint[] = []

  // 1. Outer Farris-Russell bow shock shell (VIOLET) and inner Shue magnetopause bullet (CYAN).
  const bsAsym = bowShock.eccentricity > 1 ? Math.acos(-1 / bowShock.eccentricity) - 0.03 : Math.PI - 0.06
  const bsRadius = (theta: number) => bowShockRadius(rBsDraw, bowShock.eccentricity, theta)
  const thetaMaxBs = boundaryTheta(bsRadius, Math.min(bsAsym, 2.55), GSM_X_MIN, GSM_RHO_MAX)
  surfaces.push(axisymmetricShell(bsRadius, thetaMaxBs, 18, 28, VIOLET, 0.09))

  const mpRadius = (theta: number) => shueRadius(rMp, alpha, theta)
  const thetaMaxMp = boundaryTheta(mpRadius, 2.82, GSM_X_MIN, GSM_RHO_MAX - 1.2)
  surfaces.push(axisymmetricShell(mpRadius, thetaMaxMp, 24, 28, CYAN, 0.14))

  // Solid blue-tinted Earth globe inside the magnetosphere (SKY).
  surfaces.push(earthSurface())

  // Bow shock wireframe meridians (XZ and XY silhouettes) and cross-section rings.
  for (const phi of [0, Math.PI / 2, Math.PI, 1.5 * Math.PI]) {
    const pts: Vec3[] = []
    for (let i = 0; i <= 32; i++) {
      const theta = (thetaMaxBs * i) / 32
      const r = bsRadius(theta)
      pts.push(gsmToWorld([r * Math.cos(theta), r * Math.sin(theta) * Math.cos(phi), r * Math.sin(theta) * Math.sin(phi)]))
    }
    lines.push({ points: pts, color: VIOLET, opacity: 0.68 })
  }
  for (const frac of [0.32, 0.58, 0.80, 1.0]) {
    const theta = thetaMaxBs * frac
    const r = bsRadius(theta)
    const x = r * Math.cos(theta)
    const rho = r * Math.sin(theta)
    const ring = Array.from({ length: 45 }, (_, j) => {
      const phi = (TAU * j) / 44
      return gsmToWorld([x, rho * Math.cos(phi), rho * Math.sin(phi)])
    })
    lines.push({ points: ring, color: VIOLET, opacity: frac === 1 ? 0.42 : 0.28 })
  }
  staticPoints.push({ position: gsmToWorld([rBsDraw, 0, 0]), color: VIOLET, size: 0.068 })

  // Shue magnetopause wireframe meridians and rings (including terminator θ = π/2 when inside stage).
  for (let k = 0; k < 6; k++) {
    const phi = (TAU * k) / 6
    const pts: Vec3[] = []
    for (let i = 0; i <= 36; i++) {
      const theta = (thetaMaxMp * i) / 36
      const r = mpRadius(theta)
      pts.push(gsmToWorld([r * Math.cos(theta), r * Math.sin(theta) * Math.cos(phi), r * Math.sin(theta) * Math.sin(phi)]))
    }
    lines.push({ points: pts, color: CYAN, opacity: k % 3 === 0 ? 0.62 : 0.36 })
  }
  // Also draw the XZ meridional silhouette (φ = ±π/2) crisply for side/perspective readability.
  for (const phi of [Math.PI / 2, 1.5 * Math.PI]) {
    const pts: Vec3[] = []
    for (let i = 0; i <= 36; i++) {
      const theta = (thetaMaxMp * i) / 36
      const r = mpRadius(theta)
      pts.push(gsmToWorld([r * Math.cos(theta), r * Math.sin(theta) * Math.cos(phi), r * Math.sin(theta) * Math.sin(phi)]))
    }
    lines.push({ points: pts, color: CYAN, opacity: 0.72 })
  }
  const mpRingThetas = [0.35 * thetaMaxMp, Math.min(Math.PI / 2, 0.68 * thetaMaxMp), 0.84 * thetaMaxMp, thetaMaxMp]
  for (const theta of mpRingThetas) {
    const r = mpRadius(theta)
    const x = r * Math.cos(theta)
    const rho = r * Math.sin(theta)
    const ring = Array.from({ length: 45 }, (_, j) => {
      const phi = (TAU * j) / 44
      return gsmToWorld([x, rho * Math.cos(phi), rho * Math.sin(phi)])
    })
    lines.push({ points: ring, color: CYAN, opacity: Math.abs(theta - Math.PI / 2) < 0.05 ? 0.56 : 0.34 })
  }
  staticPoints.push({ position: gsmToWorld([rMp, 0, 0]), color: CYAN, size: 0.078 })

  // 2. Earth graticule, magnetic dipole axis and Sun-Earth GSM +X line (GREY).
  for (let i = 0; i < 4; i++) {
    const lon = (Math.PI * i) / 4
    const pts = Array.from({ length: 29 }, (_, j) => {
      const t = (TAU * j) / 28
      return gsmToWorld([Math.cos(t) * Math.cos(lon), Math.cos(t) * Math.sin(lon), Math.sin(t)])
    })
    lines.push({ points: pts, color: GREY, opacity: 0.50 })
  }
  for (const latDeg of [-45, 0, 45]) {
    const lat = latDeg * DEG
    const r = Math.cos(lat)
    const z = Math.sin(lat)
    const pts = Array.from({ length: 29 }, (_, j) => {
      const lon = (TAU * j) / 28
      return gsmToWorld([r * Math.cos(lon), r * Math.sin(lon), z])
    })
    lines.push({ points: pts, color: latDeg === 0 ? SKY : GREY, opacity: latDeg === 0 ? 0.85 : 0.44 })
  }
  // North-south magnetic dipole axis stub and Sun-Earth X_GSM reference axis.
  lines.push({ points: [gsmToWorld([0, 0, -2.3]), gsmToWorld([0, 0, 2.3])], color: GREY, opacity: 0.55 })
  lines.push({ points: [gsmToWorld([GSM_X_MIN, 0, 0]), gsmToWorld([GSM_X_MAX, 0, 0])], color: GREY, opacity: 0.28 })

  // 3. Geosynchronous orbit ring at 6.61 R_E (AMBER) + dayside breach highlight when exposed (ROSE).
  const geoRing = (radius: number, n = 72) => Array.from({ length: n + 1 }, (_, i) => {
    const phi = (TAU * i) / n
    return gsmToWorld([radius * Math.cos(phi), radius * Math.sin(phi), 0])
  })
  lines.push({ points: geoRing(R_GEO, 72), color: AMBER, opacity: 1.0 })
  lines.push({ points: geoRing(R_GEO - 0.14, 60), color: AMBER, opacity: 0.30 })
  lines.push({ points: geoRing(R_GEO + 0.14, 60), color: AMBER, opacity: 0.30 })
  for (let q = 0; q < 4; q++) {
    const phi = (q * Math.PI) / 2
    lines.push({
      points: [
        gsmToWorld([(R_GEO - 0.38) * Math.cos(phi), (R_GEO - 0.38) * Math.sin(phi), 0]),
        gsmToWorld([(R_GEO + 0.38) * Math.cos(phi), (R_GEO + 0.38) * Math.sin(phi), 0]),
      ],
      color: AMBER,
      opacity: 0.65,
    })
  }
  if (geoExposure.exposed) {
    const arcN = 32
    const half = geoExposure.halfAngleRad
    for (const zOff of [-0.09, 0.09]) {
      const arc = Array.from({ length: arcN + 1 }, (_, i) => {
        const phi = -half + (2 * half * i) / arcN
        return gsmToWorld([R_GEO * Math.cos(phi), R_GEO * Math.sin(phi), zOff])
      })
      lines.push({ points: arc, color: ROSE, opacity: 0.96 })
    }
    for (const side of [-1, 1]) {
      const phi = side * half
      staticPoints.push({ position: gsmToWorld([R_GEO * Math.cos(phi), R_GEO * Math.sin(phi), 0]), color: ROSE, size: 0.052 })
    }
  }

  // 4. RK4-traced compressed dayside dipole shells and stretched nightside magnetotail lines (SKY).
  const tailCap = Math.min(22.5, Math.abs(mpRadius(thetaMaxMp) * Math.cos(thetaMaxMp)) + 0.8)
  // Noon meridian (dayside compressed loops + polar cusp/lobe lines sweeping back into tail).
  for (const latDeg of [52, 60, 66, 71, 75]) {
    const pts = clipFieldLine(traceFieldLine(latDeg, 0, rMp, alpha, controls.bz, 1, tailCap))
    if (pts.length >= 2) lines.push({ points: pts, color: SKY, opacity: latDeg <= 66 ? 0.90 : 0.72 })
  }
  // High-latitude southern dayside cusp line sweeping over the south pole.
  for (const latDeg of [75, 79]) {
    const north = clipFieldLine(traceFieldLine(latDeg, 0, rMp, alpha, controls.bz, 1, tailCap))
    const south = clipFieldLine(traceFieldLine(latDeg, 0, rMp, alpha, controls.bz, -1, tailCap))
    if (north.length >= 2) lines.push({ points: north, color: SKY, opacity: 0.58 })
    if (south.length >= 2) lines.push({ points: south, color: SKY, opacity: 0.58 })
  }
  // Midnight meridian (stretched nightside closed plasma-sheet loops + open north/south tail lobes).
  for (const latDeg of [54, 62, 68, 73, 77]) {
    const north = clipFieldLine(traceFieldLine(latDeg, 180, rMp, alpha, controls.bz, 1, tailCap))
    if (north.length >= 2) lines.push({ points: north, color: SKY, opacity: latDeg <= 68 ? 0.85 : 0.65 })
    if (latDeg >= 73) {
      const south = clipFieldLine(traceFieldLine(latDeg, 180, rMp, alpha, controls.bz, -1, tailCap))
      if (south.length >= 2) lines.push({ points: south, color: SKY, opacity: 0.65 })
    }
  }
  // Dawn, dusk and diagonal meridians for unmistakable 3D magnetospheric shell structure.
  for (const lonDeg of [45, 90, 135, 225, 270, 315]) {
    for (const latDeg of [60, 68]) {
      const pts = clipFieldLine(traceFieldLine(latDeg, lonDeg, rMp, alpha, controls.bz, 1, tailCap))
      if (pts.length >= 2) lines.push({ points: pts, color: SKY, opacity: lonDeg % 90 === 0 ? 0.60 : 0.44 })
    }
  }
  for (const lonDeg of [135, 225]) {
    for (const hemi of [1, -1] as const) {
      const pts = clipFieldLine(traceFieldLine(74, lonDeg, rMp, alpha, controls.bz, hemi, tailCap))
      if (pts.length >= 2) lines.push({ points: pts, color: SKY, opacity: 0.48 })
    }
  }

  // 5. Deflected solar-wind streamlines around the bow shock and magnetopause (ROSE).
  const streams: StreamlineData[] = []
  const streamSpecs: { azimuth: number; impactB: number; primary: boolean }[] = [
    // Meridional XZ plane (north & south)
    { azimuth: Math.PI / 2, impactB: 3.6, primary: false },
    { azimuth: Math.PI / 2, impactB: 7.8, primary: true },
    { azimuth: Math.PI / 2, impactB: 12.2, primary: false },
    { azimuth: 1.5 * Math.PI, impactB: 3.6, primary: false },
    { azimuth: 1.5 * Math.PI, impactB: 7.8, primary: true },
    { azimuth: 1.5 * Math.PI, impactB: 12.2, primary: false },
    // Equatorial XY plane (dusk & dawn)
    { azimuth: 0, impactB: 5.2, primary: true },
    { azimuth: 0, impactB: 10.6, primary: false },
    { azimuth: Math.PI, impactB: 5.2, primary: true },
    { azimuth: Math.PI, impactB: 10.6, primary: false },
  ]
  for (const { azimuth, impactB, primary } of streamSpecs) {
    const stream = solarWindStreamline(
      impactB,
      azimuth,
      rMp,
      alpha,
      rBsDraw,
      bowShock.eccentricity,
      mach.densityRatio,
      GSM_X_MAX,
      GSM_X_MIN,
      GSM_RHO_MAX,
    )
    streams.push(stream)
    lines.push({
      points: stream.points.map(gsmToWorld),
      color: ROSE,
      opacity: primary ? 0.74 : 0.48,
    })
    if (primary) {
      const xStart = stream.points[0][0]
      const xHit = stream.points.length > 2 ? stream.points[Math.min(6, stream.points.length - 1)][0] : xStart - 1
      if (xStart - xHit > 1.8) {
        lines.push(windArrowhead(xStart - 1.5, impactB, azimuth))
      }
    }
  }

  return { lines, surfaces, staticPoints, streams }
}

function stageFor(state: MagnetosphereState): CachedStage {
  const { v_sw, n_p, bz } = state.controls
  const key = `${v_sw}|${n_p}|${bz}`
  const hit = stageCache.get(key)
  if (hit) return hit
  const stage = buildStaticStage(state)
  if (stageCache.size >= 24) stageCache.delete(stageCache.keys().next().value as string)
  stageCache.set(key, stage)
  return stage
}

export const lesson: SpatialLesson = {
  slug: 'magnetosphere-bow-shock',
  blogSlug: 'where-the-solar-wind-stops-ten-earth-radii-upwind',
  title: 'Chapman-Ferraro magnetopause balance',
  category: 'earth',
  description: 'Compress Earth’s dipole field against the solar wind and see why the sixth-root law lets an extreme storm push the boundary inside geosynchronous orbit.',
  accent: SKY,
  diagram: MagnetosphereBowShockDiagram,
  cameraDistance: 7.4,
  inspectionStart: START,
  timelineLabel: 'Animation timeline · geosynchronous orbit local time (00:00 to 24:00 LT) and solar-wind flow',
  defaults: { v_sw: 450, n_p: 6, bz: 0 },
  controls: [
    { key: 'v_sw', label: 'Solar-wind speed v_sw', min: 300, max: 1400, step: 25, unit: 'km/s' },
    { key: 'n_p', label: 'Proton number density n_p', min: 2, max: 60, step: 1, unit: 'cm⁻³' },
    {
      key: 'bz',
      label: 'Southward IMF B_z flaring',
      min: -15,
      max: 0,
      step: 15,
      choices: [
        { label: 'Quiet (B_z ≥ 0)', value: 0 },
        { label: 'Storm (B_z = −15 nT)', value: -15 },
      ],
    },
  ],
  presets: [
    { label: 'Quiet sun (entry)', params: { v_sw: 450, n_p: 6, bz: 0 } },
    { label: 'Slow rarefied wind', params: { v_sw: 300, n_p: 2, bz: 0 } },
    { label: 'Moderate geomagnetic storm', params: { v_sw: 750, n_p: 15, bz: -15 } },
    { label: 'Severe CME (inside GEO)', params: { v_sw: 1200, n_p: 40, bz: -15 } },
  ],
  stops: [
    { label: 'Midnight (00:00 LT)', fraction: 0 },
    { label: 'Dawn (06:00 LT)', fraction: 0.25 },
    { label: 'Subsolar noon (12:00 LT)', fraction: START },
    { label: 'Dusk (18:00 LT)', fraction: 0.75 },
  ],
  legend: [
    { color: CYAN, label: 'Shue et al. (1997) magnetopause surface and subsolar nose r_mp' },
    { color: VIOLET, label: 'Farris-Russell outer bow shock shell and nose r_bs' },
    { color: SKY, label: 'Earth, compressed dayside dipole shells and stretched tail lines' },
    { color: AMBER, label: 'Geosynchronous orbit ring at 6.61 R_E' },
    { color: ROSE, label: 'Deflected solar-wind streamlines and magnetosheath GEO breach arc' },
    { color: WHITE, label: 'GEO spacecraft at active local time and advected solar-wind plasma' },
    { color: GREY, label: 'Earth graticule, magnetic dipole axis and Sun-Earth GSM axis' },
  ],
  explanation: 'The solar wind rushes in from the right (+X_GSM), slows across the violet Farris-Russell bow shock and deflects along rose streamlines around the cyan Shue magnetopause. Inside the cavity, sky-blue dipole field lines are compressed on the dayside and stretched into a magnetotail behind Earth, enclosing the amber geosynchronous orbit ring at 6.61 R_E. The white spacecraft marker orbits GEO across 24 hours of local time as white plasma parcels stream past the shock. Drag solar-wind speed to 1400 km/s or choose Severe CME to push the cyan nose inside the amber ring and light up the exposed dayside breach arc.',
  limitation: 'Subsolar balance uses the ideal Chapman-Ferraro planar image-dipole compression factor (2 B_0) and pure proton ram pressure with an un-tilted dipole. Real 3D cavity curvature (Mead-Beard factor 2.44) and hypersonic Newtonian flow (K ≈ 0.88) shift r_mp by about 9%, while dayside magnetic reconnection under sustained southward IMF B_z erodes the nose another ~0.5 to 1 R_E inward beyond the tail-flaring shift shown by Shue’s α(P_dyn, B_z). Field lines come from a divergence-free Earth + image dipole + 6-filament tail ribbon clipped to the Shue surface, and the bow shock and tail are clipped to the GSM viewing box.',
  readouts(params, fraction = START) {
    const state = magnetosphereState(asControls(params), fraction)
    const { satellite, geoExposure } = state
    const satText = !Number.isFinite(satellite.clearanceRe)
      ? 'deep in nightside tail (shielded)'
      : satellite.insideMagnetosphere
        ? geoExposure.exposed
          ? `shielded (+${satellite.clearanceRe.toFixed(2)} R_E inside, ${geoExposure.exposureHours.toFixed(1)} h/orbit exposed)`
          : `shielded (+${satellite.clearanceRe.toFixed(2)} R_E inside)`
        : `exposed (−${Math.abs(satellite.clearanceRe).toFixed(2)} R_E outside, ${geoExposure.exposureHours.toFixed(1)} h/orbit)`
    return [
      {
        label: 'Subsolar magnetopause r_mp · bow shock r_bs',
        value: `${state.rMp.toFixed(2)} R_E · ${state.bowShock.rBs.toFixed(2)} R_E (M = ${state.mach.mach.toFixed(1)})`,
      },
      {
        label: 'Solar-wind ram pressure P_dyn · Shue flaring α',
        value: `${state.pDynNpa.toFixed(2)} nPa · α = ${state.alpha.toFixed(3)} (terminator ${state.rTerminator.toFixed(2)} R_E)`,
      },
      {
        label: 'Nose magnetic field B_mp · CF surface current K',
        value: `${state.bMpNt.toFixed(1)} nT · ${state.kCfMAm.toFixed(1)} mA/m`,
      },
      {
        label: `GEO spacecraft at ${formatLocalTime(satellite.localTimeHours)}`,
        value: satText,
      },
    ]
  },
  build(params, phase) {
    const fraction = Math.min(1, Math.max(0, phase / TAU))
    const state = magnetosphereState(asControls(params), fraction)
    const stage = stageFor(state)
    const lines: SpatialLine[] = [...stage.lines]
    const points: SpatialPoint[] = [...stage.staticPoints]

    // Advected solar-wind plasma parcels flowing from Sunward inflow through the magnetosheath.
    const parcelsPerStream = 2
    for (let s = 0; s < stage.streams.length; s++) {
      const stream = stage.streams[s]
      const stagger = (s * 0.17) % 1
      for (let k = 0; k < parcelsPerStream; k++) {
        const u = (stagger + k / parcelsPerStream + 2 * fraction) % 1
        points.push({ position: gsmToWorld(sampleStreamline(stream, u)), color: WHITE, size: 0.036 })
      }
    }

    // Active geosynchronous spacecraft marker and radial clearance tie to the magnetopause.
    const sat = state.satellite
    const satWorld = gsmToWorld(sat.positionGsm)
    points.push({ position: satWorld, color: WHITE, size: 0.095 })
    if (Number.isFinite(sat.magnetopauseAtAzimuth) && sat.magnetopauseAtAzimuth <= GSM_RHO_MAX) {
      const mpPoint: Vec3 = [
        sat.magnetopauseAtAzimuth * Math.cos(sat.phiGsm),
        sat.magnetopauseAtAzimuth * Math.sin(sat.phiGsm),
        0,
      ]
      lines.push({
        points: [satWorld, gsmToWorld(mpPoint)],
        color: sat.insideMagnetosphere ? WHITE : ROSE,
        opacity: sat.insideMagnetosphere ? 0.80 : 0.96,
      })
    }

    return { lines, surfaces: stage.surfaces, points }
  },
}

export const stills: SpatialStill[] = [
  { name: 'quiet-magnetosphere', kind: 'scene', fraction: START, view: 'perspective' },
  { name: 'cme-geo-breach', kind: 'scene', params: { v_sw: 1200, n_p: 40, bz: -15 }, fraction: START, view: 'perspective' },
  { name: 'pressure-balance-plate', kind: 'plate', params: { v_sw: 1200, n_p: 40, bz: -15 }, fraction: START },
]
