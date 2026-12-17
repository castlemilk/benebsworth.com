import { HohmannTransferDiagram } from '../../../../components/lab/spatial/diagrams/hohmann-transfer'
import { TAU } from '../geometry'
import type { SpatialStill } from '../graduate-studies'
import {
  DEG,
  EARTH_MARS_RATIO,
  keplerState,
  transferFrame,
  type TransferControls,
  type TransferMode,
} from '../models/hohmann-transfer'
import type { SpatialLesson, SpatialLine, SpatialPoint, SpatialSurface, Vec3 } from '../types'

const AMBER = '#ffc46b'
const CYAN = '#55e6d0'
const VIOLET = '#b59aff'
const ROSE = '#ff9ec4'
const SKY = '#38bdf8'
const WHITE = '#eff8ff'
const GREY = '#9199ae'

const START = 0.5
const R_OUTER = 2.62
const LINEAR_LIMIT = 4.2

const asControls = (params: Record<string, number>): TransferControls => ({
  radiusRatio: params.radiusRatio,
  mode: (params.mode >= 0.5 ? 1 : 0) as TransferMode,
  apogeeRatio: params.apogeeRatio,
})

/**
 * Radial display exponent γ(r_max): exact linear Euclidean scale (γ = 1) up to r_max = 4.2,
 * transitioning smoothly to r^γ beyond that so r₁ = 1 stays clearly legible beside r_b = 80.
 */
export function radialExponent(rMax: number): number {
  return rMax <= LINEAR_LIMIT ? 1 : Math.log(LINEAR_LIMIT) / Math.log(rMax)
}

/** Map canonical orbital radius r into world radius inside [0, R_OUTER]. */
export function displayRadius(r: number, rMax: number): number {
  if (r <= 0) return 0
  return R_OUTER * Math.pow(r / rMax, radialExponent(rMax))
}

/**
 * Right-handed map from model orbital coordinates (x, y, z_up) to world (X, Y up, Z):
 * (x, y, z) ↦ (x, z, −y), Jacobian determinant +1. Anticlockwise prograde motion in the
 * model (x, y) plane appears anticlockwise from above (+Y) and in the Top camera view.
 */
export function toWorld([x, y, z = 0]: [number, number, number?]): Vec3 {
  return [x, z, y === 0 ? 0 : -y]
}

/** Map an orbital-plane point (x, y) at optional vertical elevation yUp into world coordinates. */
function mapOrbitPoint(x: number, y: number, rMax: number, yUp = 0): Vec3 {
  const r = Math.hypot(x, y)
  if (r < 1e-12) return [0, yUp, 0]
  const scale = displayRadius(r, rMax) / r
  return toWorld([x * scale, y * scale, yUp])
}

/** Closed horizontal circle in the orbital plane at canonical radius r. */
function orbitRing(r: number, rMax: number, segments = 72, yUp = 0): Vec3[] {
  const rad = displayRadius(r, rMax)
  return Array.from({ length: segments + 1 }, (_, i) => {
    const theta = (TAU * i) / segments
    return toWorld([rad * Math.cos(theta), rad * Math.sin(theta), yUp])
  })
}

/** Sample a Keplerian ellipse arc over true anomaly ν ∈ [nuStart, nuEnd] mapped to world space. */
function ellipseArc(a: number, e: number, nuStart: number, nuEnd: number, rMax: number, segments = 64): Vec3[] {
  const p = a * (1 - e * e)
  return Array.from({ length: segments + 1 }, (_, i) => {
    const nu = nuStart + ((nuEnd - nuStart) * i) / segments
    const r = p / (1 + e * Math.cos(nu))
    return mapOrbitPoint(r * Math.cos(nu), r * Math.sin(nu), rMax, 0)
  })
}

/** Small 3D UV sphere mesh centred at the origin (central star / primary body). */
let cachedStar: SpatialSurface | undefined
function centralStarSurface(radius = 0.145): SpatialSurface {
  if (cachedStar) return cachedStar
  const latSteps = 8
  const lonSteps = 12
  const vertices: Vec3[] = [[0, radius, 0]]
  for (let i = 1; i < latSteps; i++) {
    const phi = (Math.PI * i) / latSteps
    const sinP = Math.sin(phi)
    const cosP = Math.cos(phi)
    for (let j = 0; j < lonSteps; j++) {
      const theta = (TAU * j) / lonSteps
      vertices.push([radius * sinP * Math.cos(theta), radius * cosP, radius * sinP * Math.sin(theta)])
    }
  }
  const southIndex = vertices.length
  vertices.push([0, -radius, 0])
  const indices: number[] = []
  for (let j = 0; j < lonSteps; j++) {
    const next = (j + 1) % lonSteps
    indices.push(0, 1 + next, 1 + j)
  }
  for (let i = 0; i < latSteps - 2; i++) {
    const row0 = 1 + i * lonSteps
    const row1 = 1 + (i + 1) * lonSteps
    for (let j = 0; j < lonSteps; j++) {
      const next = (j + 1) % lonSteps
      indices.push(row0 + j, row0 + next, row1 + j)
      indices.push(row1 + j, row0 + next, row1 + next)
    }
  }
  const lastRow = 1 + (latSteps - 2) * lonSteps
  for (let j = 0; j < lonSteps; j++) {
    const next = (j + 1) % lonSteps
    indices.push(southIndex, lastRow + j, lastRow + next)
  }
  cachedStar = { vertices, indices, color: AMBER, opacity: 0.78 }
  return cachedStar
}

/** Horizontal-plane arrow whose barb lies cleanly in XZ so top and perspective views read sharply. */
function planarArrow(from: Vec3, to: Vec3, color: string, opacity = 0.95): SpatialLine[] {
  const dx = to[0] - from[0]
  const dz = to[2] - from[2]
  const len = Math.hypot(dx, dz)
  if (len < 1e-6) return []
  const nx = dx / len
  const nz = dz / len
  const px = -nz
  const pz = nx
  const head = Math.min(0.14, len * 0.34)
  const wing = head * 0.48
  const a: Vec3 = [to[0] - nx * head + px * wing, to[1], to[2] - nz * head + pz * wing]
  const b: Vec3 = [to[0] - nx * head - px * wing, to[1], to[2] - nz * head - pz * wing]
  return [
    { points: [from, to], color, opacity },
    { points: [a, to, b], color, opacity },
  ]
}

/** Vertical-axis arrow whose barb lies diagonally in X–Z so perspective and front views both show crisp wings. */
function verticalArrow(from: Vec3, to: Vec3, color: string, opacity = 0.96): SpatialLine[] {
  const dy = to[1] - from[1]
  const len = Math.abs(dy)
  if (len < 1e-6) return []
  const dir = dy >= 0 ? 1 : -1
  const head = Math.min(0.15, len * 0.25)
  const wing = head * 0.45 * Math.SQRT1_2
  const a: Vec3 = [to[0] + wing, to[1] - dir * head, to[2] + wing]
  const b: Vec3 = [to[0] - wing, to[1] - dir * head, to[2] - wing]
  return [
    { points: [from, to], color, opacity },
    { points: [a, to, b], color, opacity },
  ]
}

/** Vertical 3D velocity-impulse pillar + tangential thrust arrow at a burn node. */
function burnVectors(
  node: Vec3,
  dv: number,
  tangentModel: [number, number],
  lines: SpatialLine[],
  points: SpatialPoint[],
): void {
  const height = Math.min(1.85, 0.24 + 2.65 * dv)
  const tip: Vec3 = [node[0], node[1] + height, node[2]]
  for (const seg of verticalArrow(node, tip, ROSE, 0.96)) {
    lines.push(seg)
  }
  const tLen = Math.min(0.52, 0.16 + 0.9 * dv)
  const tWorld = toWorld([tangentModel[0] * tLen, tangentModel[1] * tLen, 0])
  const thrustTo: Vec3 = [node[0] + tWorld[0], node[1], node[2] + tWorld[2]]
  for (const seg of planarArrow(node, thrustTo, ROSE, 0.88)) {
    lines.push(seg)
  }
  points.push({ position: node, color: ROSE, size: 0.068 })
}

/** Gravitational potential well depth y(R) below the orbital plane (bounded inside [−1.52, −0.28]). */
const wellDepth = (worldR: number) => -0.26 - 0.92 / (worldR + 0.56)

const formatAngleDeg = (rad: number) => {
  const deg = rad / DEG
  return `${deg < -0.05 ? '−' : ''}${Math.abs(deg).toFixed(1)}°`
}

const formatTimeShort = (t: number) => (t >= 100 ? t.toFixed(0) : t.toFixed(2))

export const lesson: SpatialLesson = {
  slug: 'hohmann-transfer',
  blogSlug: 'to-catch-a-spaceship-ahead-of-you-fire-your-brakes',
  title: 'Hohmann transfer and bi-elliptic crossover',
  category: 'earth',
  description: 'Compare direct Hohmann and three-burn bi-elliptic transfers and see why slowing down catches a spacecraft ahead of you.',
  accent: SKY,
  diagram: HohmannTransferDiagram,
  cameraDistance: 8.3,
  inspectionStart: START,
  timelineLabel: 'Animation timeline · transfer fraction from Burn 1 (0) to rendezvous (1)',
  defaults: { radiusRatio: EARTH_MARS_RATIO, mode: 0, apogeeRatio: 2.5 },
  controls: [
    { key: 'radiusRatio', label: 'Target orbit radius ratio r₂ / r₁', min: 1.2, max: 20.0, step: 0.01 },
    {
      key: 'mode',
      label: 'Transfer mode',
      min: 0,
      max: 1,
      step: 1,
      choices: [
        { label: 'Hohmann (2-burn)', value: 0 },
        { label: 'Bi-elliptic (3-burn)', value: 1 },
      ],
    },
    { key: 'apogeeRatio', label: 'Intermediate apogee r_b / r₂', min: 1.5, max: 4.0, step: 0.1 },
  ],
  presets: [
    { label: 'Earth to Mars (1.524)', params: { radiusRatio: EARTH_MARS_RATIO, mode: 0, apogeeRatio: 2.5 } },
    { label: 'Crossover edge (12.0)', params: { radiusRatio: 12.0, mode: 0, apogeeRatio: 2.5 } },
    { label: 'Bi-elliptic wins (20.0)', params: { radiusRatio: 20.0, mode: 1, apogeeRatio: 2.5 } },
    { label: 'Deep swing-out (r_b = 4 r₂)', params: { radiusRatio: 20.0, mode: 1, apogeeRatio: 4.0 } },
  ],
  stops: [
    { label: 'Launch burn (Δv₁)', fraction: 0 },
    { label: 'Mid-transfer coast', fraction: START },
    { label: 'Final approach', fraction: 0.85 },
    { label: 'Rendezvous', fraction: 1 },
  ],
  legend: [
    { color: AMBER, label: 'Central body at focus and primary transfer ellipse (leg 1)' },
    { color: CYAN, label: 'Inner circular departure orbit (r₁ = 1) and origin body' },
    { color: VIOLET, label: 'Outer circular target orbit (r₂) and target planet' },
    { color: ROSE, label: 'Velocity impulses (Δv₁, Δv₂, Δv₃) and bi-elliptic leg 2' },
    { color: SKY, label: 'Launch phase angle φ₀ and Keplerian swept-area sector' },
    { color: WHITE, label: 'Spacecraft and instantaneous orbital velocity vector' },
    { color: GREY, label: 'Gravitational potential funnel (−1/r) and apsidal axis' },
  ],
  explanation: 'Both spacecraft and target planet obey exact two-body Keplerian motion (μ = 1, r₁ = 1, v₁ = 1) solved through Kepler’s equation E − e sin E = M so arrival hits rendezvous cleanly at fraction = 1. Vertical rose arrows rise above each burn node in proportion to Δv₁, Δv₂ and (in bi-elliptic mode) the retrograde braking burn Δv₃, with planar arrows showing thrust direction. The translucent blue fan sweeps equal areas in equal times, while the funnel below marks the −1/r gravity well where low-altitude burns buy the most orbital energy.',
  limitation: 'Coplanar, circular, two-body Keplerian orbits with instantaneous impulsive burns and zero planetary gravity wells (no patched-conic escape or capture losses, no finite-thrust gravity losses, no solar perturbations). Orbits up to r_max = 4.2 r₁ use exact linear Euclidean scaling; larger outer radii compress radially as r^γ while keeping every orbital angle and Keplerian timing exact so the inner orbit remains legible beside r_b = 80 r₁.',
  readouts(params, fraction = START) {
    const state = transferFrame(asControls(params), fraction)
    const { hohmann, biElliptic, spacecraft } = state
    const isBi = state.activeMode === 'bi-elliptic'
    const burnText = isBi
      ? `${biElliptic.totalDv.toFixed(4)} v₁ (${biElliptic.dv1.toFixed(3)} + ${biElliptic.dv2.toFixed(3)} + ${biElliptic.dv3.toFixed(3)})`
      : `${hohmann.totalDv.toFixed(4)} v₁ (${hohmann.dv1.toFixed(4)} + ${hohmann.dv2.toFixed(4)})`
    const pct = hohmann.totalDv > 0 ? (Math.abs(state.dvDifference) / hohmann.totalDv) * 100 : 0
    const vsText = state.biEllipticWins
      ? `Bi-elliptic saves ${Math.abs(state.dvDifference).toFixed(4)} v₁ (${pct.toFixed(1)}%, cross ${state.activeCrossoverRatio.toFixed(2)})`
      : `Hohmann saves ${Math.abs(state.dvDifference).toFixed(4)} v₁ (cross ${state.activeCrossoverRatio.toFixed(2)})`
    const periods = state.totalTime / TAU
    const gapText = state.fraction >= 1 - 1e-9
      ? 'rendezvous 0.0°'
      : `gap ${formatAngleDeg(state.angularGap)}`
    return [
      { label: 'Active transfer Δv / v₁', value: burnText },
      { label: 'Hohmann vs bi-elliptic', value: vsText },
      { label: 'Transfer time and launch phase', value: `${formatTimeShort(state.totalTime)} (${formatTimeShort(periods)} T₁) · φ₀ = ${formatAngleDeg(state.launchPhaseAngle)}` },
      { label: 'Spacecraft radius, speed, gap', value: `r = ${spacecraft.r.toFixed(3)} r₁ · v = ${spacecraft.speed.toFixed(3)} v₁ · ${gapText}` },
    ]
  },
  build(params, phase) {
    const fraction = Math.min(1, Math.max(0, phase / TAU))
    const state = transferFrame(asControls(params), fraction)
    const { controls, hohmann, biElliptic, spacecraft, target, departureBody } = state
    const isBi = state.activeMode === 'bi-elliptic'
    const rMax = isBi ? biElliptic.intermediateApogee : controls.radiusRatio
    const r1World = displayRadius(1, rMax)
    const r2World = displayRadius(controls.radiusRatio, rMax)

    const lines: SpatialLine[] = []
    const points: SpatialPoint[] = []
    const surfaces: SpatialSurface[] = []

    // 1. Central star at the gravitational focus (0, 0, 0).
    surfaces.push(centralStarSurface(0.145))
    const starRing = (n: number, fn: (t: number) => Vec3) => Array.from({ length: n + 1 }, (_, i) => fn((TAU * i) / n))
    lines.push(
      { points: starRing(28, t => [0.155 * Math.cos(t), 0, 0.155 * Math.sin(t)]), color: AMBER, opacity: 0.9 },
      { points: starRing(28, t => [0.155 * Math.cos(t), 0.155 * Math.sin(t), 0]), color: AMBER, opacity: 0.65 },
    )
    points.push({ position: [0, 0, 0], color: AMBER, size: 0.095 })

    // 2. 3D gravitational potential funnel (−1/r) and apsidal reference line beneath the orbital plane.
    for (const frac of [0.14, 0.28, 0.48, 0.72, 1.0]) {
      const wr = R_OUTER * frac
      const wy = wellDepth(wr)
      lines.push({
        points: starRing(48, t => [wr * Math.cos(t), wy, wr * Math.sin(t)]),
        color: GREY,
        opacity: 0.24,
      })
    }
    for (let k = 0; k < 8; k++) {
      const ang = (TAU * k) / 8
      const ca = Math.cos(ang)
      const sa = Math.sin(ang)
      lines.push({
        points: Array.from({ length: 14 }, (_, i) => {
          const wr = 0.16 + ((R_OUTER - 0.16) * i) / 13
          return [wr * ca, wellDepth(wr), wr * sa] as Vec3
        }),
        color: GREY,
        opacity: 0.22,
      })
    }
    lines.push({
      points: [toWorld([-R_OUTER * 1.04, 0, 0]), toWorld([Math.max(r2World, r1World) * 1.04, 0, 0])],
      color: GREY,
      opacity: 0.42,
    })

    // 3. Inner departure orbit (cyan) and outer target orbit (violet).
    lines.push({ points: orbitRing(1, rMax, 72), color: CYAN, opacity: 0.92 })
    lines.push({ points: orbitRing(controls.radiusRatio, rMax, 96), color: VIOLET, opacity: 0.92 })

    // Departure body moving along r₁ = 1 at ω₁ = 1, and target planet moving at ω₂ = ρ^(−3/2).
    const depPos = mapOrbitPoint(departureBody.x, departureBody.y, rMax, 0)
    points.push({ position: depPos, color: CYAN, size: 0.072 })

    const targetStartPos = mapOrbitPoint(
      controls.radiusRatio * Math.cos(target.startAngle),
      controls.radiusRatio * Math.sin(target.startAngle),
      rMax,
      0,
    )
    const targetPos = mapOrbitPoint(target.x, target.y, rMax, 0)
    points.push({ position: targetStartPos, color: VIOLET, size: 0.044 })
    points.push({ position: targetPos, color: VIOLET, size: 0.092 })
    // Subtle target orbital halo so rendezvous alignment reads sharply.
    lines.push({
      points: starRing(20, t => [targetPos[0] + 0.13 * Math.cos(t), 0, targetPos[2] + 0.13 * Math.sin(t)]),
      color: VIOLET,
      opacity: 0.65,
    })

    // 4. Launch phase angle φ₀ arc and reference rays (sky blue — always visible at every fraction).
    const phaseArcR = Math.max(0.32, Math.min(r1World * 0.72, 0.95))
    const phi0 = state.launchPhaseAngle
    const phaseSteps = Math.max(12, Math.ceil(Math.abs(phi0) / (8 * DEG)))
    lines.push({
      points: Array.from({ length: phaseSteps + 1 }, (_, i) => {
        const a = (phi0 * i) / phaseSteps
        return toWorld([phaseArcR * Math.cos(a), phaseArcR * Math.sin(a), 0])
      }),
      color: SKY,
      opacity: 0.9,
    })
    lines.push({
      points: [[0, 0, 0], targetStartPos],
      color: SKY,
      opacity: 0.34,
    })

    // 5. Transfer ellipse(s), Keplerian swept-area sector (sky), and 3D burn impulse vectors (rose).
    const p1Node = mapOrbitPoint(1, 0, rMax, 0)
    if (!isBi) {
      // Hohmann upper transfer half-ellipse (amber) + faint return completion half.
      lines.push({ points: ellipseArc(hohmann.semiMajorAxis, hohmann.eccentricity, 0, Math.PI, rMax, 72), color: AMBER, opacity: 0.98 })
      lines.push({ points: ellipseArc(hohmann.semiMajorAxis, hohmann.eccentricity, Math.PI, TAU, rMax, 48), color: AMBER, opacity: 0.22 })

      // Swept-area sector from Burn 1 up to current spacecraft true anomaly.
      if (fraction > 1e-4) {
        const sectorSteps = Math.max(6, Math.round(36 * fraction))
        const rim: Vec3[] = Array.from({ length: sectorSteps + 1 }, (_, i) => {
          const s = keplerState(hohmann.semiMajorAxis, hohmann.eccentricity, Math.PI * fraction * (i / sectorSteps))
          return mapOrbitPoint(s.x, s.y, rMax, 0)
        })
        const vertices: Vec3[] = [[0, 0, 0], ...rim]
        const indices: number[] = []
        for (let i = 0; i < sectorSteps; i++) indices.push(0, 1 + i, 2 + i)
        surfaces.push({ vertices, indices, color: SKY, opacity: 0.16 })
      }

      // Burn 1 at (1, 0) prograde (+y) and Burn 2 at (−r₂, 0) prograde (−y).
      burnVectors(p1Node, hohmann.dv1, [0, 1], lines, points)
      burnVectors(mapOrbitPoint(-controls.radiusRatio, 0, rMax, 0), hohmann.dv2, [0, -1], lines, points)
    } else {
      // Bi-elliptic Leg 1 (amber: r₁ → −r_b) and Leg 2 (rose: −r_b → +r₂).
      lines.push({ points: ellipseArc(biElliptic.leg1.a, biElliptic.leg1.e, 0, Math.PI, rMax, 72), color: AMBER, opacity: 0.98 })
      lines.push({ points: ellipseArc(biElliptic.leg2.a, biElliptic.leg2.e, Math.PI, TAU, rMax, 72), color: ROSE, opacity: 0.96 })

      // Swept-area fan along traversed leg(s).
      if (fraction > 1e-4) {
        const leg1Reached = Math.min(1, state.time / biElliptic.leg1.time)
        const s1Count = Math.max(4, Math.round(22 * leg1Reached))
        const rim: Vec3[] = Array.from({ length: s1Count + 1 }, (_, i) => {
          const s = keplerState(biElliptic.leg1.a, biElliptic.leg1.e, Math.PI * leg1Reached * (i / s1Count))
          return mapOrbitPoint(s.x, s.y, rMax, 0)
        })
        if (state.leg === 2) {
          const leg2Reached = Math.min(1, (state.time - biElliptic.leg1.time) / biElliptic.leg2.time)
          const s2Count = Math.max(4, Math.round(22 * leg2Reached))
          for (let i = 1; i <= s2Count; i++) {
            const s = keplerState(biElliptic.leg2.a, biElliptic.leg2.e, Math.PI * (1 + leg2Reached * (i / s2Count)))
            rim.push(mapOrbitPoint(s.x, s.y, rMax, 0))
          }
        }
        const vertices: Vec3[] = [[0, 0, 0], ...rim]
        const indices: number[] = []
        for (let i = 0; i < rim.length - 1; i++) indices.push(0, 1 + i, 2 + i)
        surfaces.push({ vertices, indices, color: SKY, opacity: 0.14 })
      }

      // Burn 1 at (+1, 0) prograde (+y), Burn 2 at (−r_b, 0) prograde (−y), Burn 3 at (+r₂, 0) retrograde brake (−y).
      burnVectors(p1Node, biElliptic.dv1, [0, 1], lines, points)
      burnVectors(mapOrbitPoint(-biElliptic.intermediateApogee, 0, rMax, 0), biElliptic.dv2, [0, -1], lines, points)
      burnVectors(mapOrbitPoint(controls.radiusRatio, 0, rMax, 0), biElliptic.dv3, [0, -1], lines, points)
    }

    // 6. Active spacecraft marker (white), focus-to-craft radius vector, gravity-well plumb line and velocity vector.
    const craftPos = mapOrbitPoint(spacecraft.x, spacecraft.y, rMax, 0)
    const craftWorldR = Math.hypot(craftPos[0], craftPos[2])
    points.push({ position: craftPos, color: WHITE, size: 0.085 })
    lines.push({ points: [[0, 0, 0], craftPos], color: WHITE, opacity: 0.42 })
    lines.push({ points: [craftPos, [craftPos[0], wellDepth(craftWorldR), craftPos[2]]], color: GREY, opacity: 0.45 })

    // Velocity direction tangent to the displayed curve (exact Jacobian of r ↦ r^γ).
    const gamma = radialExponent(rMax)
    const rCraft = Math.max(1e-9, spacecraft.r)
    const vr = (spacecraft.x * spacecraft.vx + spacecraft.y * spacecraft.vy) / rCraft
    const vrx = (vr * spacecraft.x) / rCraft
    const vry = (vr * spacecraft.y) / rCraft
    const tx = gamma * vrx + (spacecraft.vx - vrx)
    const ty = gamma * vry + (spacecraft.vy - vry)
    const tMag = Math.max(1e-9, Math.hypot(tx, ty))
    const vLen = Math.min(0.46, 0.18 + 0.24 * Math.min(1.6, spacecraft.speed))
    const vWorld = toWorld([(tx / tMag) * vLen, (ty / tMag) * vLen, 0])
    const rawTip: Vec3 = [
      Math.max(-2.95, Math.min(2.95, craftPos[0] + vWorld[0])),
      craftPos[1],
      Math.max(-2.95, Math.min(2.95, craftPos[2] + vWorld[2])),
    ]
    for (const seg of planarArrow(craftPos, rawTip, WHITE, 0.96)) {
      lines.push(seg)
    }

    return { lines, surfaces, points }
  },
}

export const stills: SpatialStill[] = [
  { name: 'earth-mars-hohmann', kind: 'scene', fraction: START, view: 'perspective' },
  { name: 'bi-elliptic-high-ratio', kind: 'scene', params: { radiusRatio: 20, mode: 1, apogeeRatio: 2.5 }, fraction: 0.74, view: 'perspective' },
  { name: 'delta-v-crossover', kind: 'plate', params: { radiusRatio: 20, mode: 1, apogeeRatio: 2.5 }, fraction: START },
]
