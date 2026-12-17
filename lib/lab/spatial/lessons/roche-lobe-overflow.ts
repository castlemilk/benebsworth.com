import { RocheLobeOverflowDiagram } from '../../../../components/lab/spatial/diagrams/roche-lobe-overflow'
import { arrow, TAU } from '../geometry'
import type { SpatialStill } from '../graduate-studies'
import {
  binaryGeometry,
  rocheRayRadius,
  rocheState,
  sampleStreamAtFraction,
  type LobeSide,
  type RocheControls,
  type StreamViewMode,
  type Vec2,
} from '../models/roche-lobe-overflow'
import type { SpatialLesson, SpatialLine, SpatialPoint, SpatialSurface, Vec3 } from '../types'

const ROSE = '#fb7185'
const VIOLET = '#a78bfa'
const AMBER = '#ffc46b'
const CYAN = '#55e6d0'
const WHITE = '#eff8ff'
const GREY = '#9199ae'

export const WORLD_SCALE = 2.4
const START = 0.5

/**
 * Right-handed map from corotating orbital coordinates (x, y, z) to world (X, Y up, Z):
 * (x, y, z) ↦ WORLD_SCALE · (x, z, −y), Jacobian determinant +WORLD_SCALE³ > 0.
 * Orbital angular momentum Ω̂ = +z maps to world +Y, so prograde anticlockwise flow appears
 * anticlockwise from above and in the Top camera view.
 */
export function toWorld([x, y, z]: Vec3): Vec3 {
  return [WORLD_SCALE * x, WORLD_SCALE * z, y === 0 ? 0 : -WORLD_SCALE * y]
}

const toWorldXY = ([x, y]: Vec2, z = 0): Vec3 => toWorld([x, y, z])

const signed = (value: number, digits: number) => {
  if (Math.abs(value) < 0.5 * Math.pow(10, -digits)) return (0).toFixed(digits)
  return `${value < 0 ? '−' : '+'}${Math.abs(value).toFixed(digits)}`
}

const asControls = (params: Record<string, number>): RocheControls => ({
  q: params.q,
  fill: params.fill,
  streamView: (params.streamView >= 0.5 ? 1 : 0) as StreamViewMode,
})

type CachedLobeMesh = {
  surface: SpatialSurface
  meridianXZ: Vec3[]
  latRings: Vec3[][]
}

const lobeMeshCache = new Map<string, CachedLobeMesh>()

/**
 * Triangulated 3D equipotential surface mesh + wireframe ribs for a single Roche lobe Φ = phiTarget.
 * Polar angle θ is measured from the axis pointing toward L₁, clustered near θ = 0 so the conical
 * L₁ cusp meets the saddle point cleanly without rounding.
 */
function buildLobeMesh(
  q: number,
  lobe: LobeSide,
  phiTarget: number,
  rMax: number,
  isCritical: boolean,
  color: string,
  opacity: number,
  shrink = 1,
  nTheta = 16,
  nAz = 22,
): CachedLobeMesh {
  const key = `${q.toFixed(4)}|${lobe}|${phiTarget.toFixed(6)}|${color}|${shrink.toFixed(3)}|${nTheta}|${nAz}`
  const hit = lobeMeshCache.get(key)
  if (hit) return { ...hit, surface: { ...hit.surface, opacity } }

  const { x1, x2 } = binaryGeometry(q)
  const xc = lobe === 'donor' ? x2 : x1
  const dirSign = lobe === 'donor' ? -1 : 1

  const rNose = (isCritical ? rMax : rocheRayRadius(q, lobe, dirSign, 0, 0, phiTarget, rMax)) * shrink
  const rBack = rocheRayRadius(q, lobe, -dirSign, 0, 0, phiTarget, rMax) * shrink

  const vertices: Vec3[] = [toWorld([xc + dirSign * rNose, 0, 0])]
  const rings: Vec3[][] = []

  for (let i = 1; i < nTheta; i++) {
    const u = i / nTheta
    const theta = Math.PI * (isCritical ? Math.pow(u, 1.32) : u)
    const cosT = Math.cos(theta)
    const sinT = Math.sin(theta)
    const ring: Vec3[] = []
    for (let j = 0; j < nAz; j++) {
      const az = (TAU * j) / nAz
      const ux = dirSign * cosT
      const uy = sinT * Math.cos(az)
      const uz = sinT * Math.sin(az)
      const r = rocheRayRadius(q, lobe, ux, uy, uz, phiTarget, rMax) * shrink
      const pt = toWorld([xc + r * ux, r * uy, r * uz])
      vertices.push(pt)
      ring.push(pt)
    }
    rings.push(ring)
  }

  const backIndex = vertices.length
  vertices.push(toWorld([xc - dirSign * rBack, 0, 0]))

  const indices: number[] = []
  // Nose cap around L₁ apex (index 0).
  for (let j = 0; j < nAz; j++) {
    const next = (j + 1) % nAz
    indices.push(0, 1 + j, 1 + next)
  }
  // Intermediate quad strips.
  for (let i = 0; i < nTheta - 2; i++) {
    const row0 = 1 + i * nAz
    const row1 = 1 + (i + 1) * nAz
    for (let j = 0; j < nAz; j++) {
      const next = (j + 1) % nAz
      indices.push(row0 + j, row1 + j, row0 + next)
      indices.push(row0 + next, row1 + j, row1 + next)
    }
  }
  // Back pole cap.
  const lastRow = 1 + (nTheta - 2) * nAz
  for (let j = 0; j < nAz; j++) {
    const next = (j + 1) % nAz
    indices.push(backIndex, lastRow + next, lastRow + j)
  }

  // Meridional loop in the vertical XZ plane (y = 0).
  const nMerid = 32
  const upperXZ: Vec3[] = []
  for (let i = 0; i <= nMerid; i++) {
    const u = i / nMerid
    const theta = Math.PI * (isCritical ? Math.pow(u, 1.32) : u)
    const ux = dirSign * Math.cos(theta)
    const uz = Math.sin(theta)
    const r = (i === 0 && isCritical ? rMax : rocheRayRadius(q, lobe, ux, 0, uz, phiTarget, rMax)) * shrink
    upperXZ.push(toWorld([xc + r * ux, 0, r * uz]))
  }
  const meridianXZ: Vec3[] = [...upperXZ]
  for (let i = nMerid - 1; i >= 0; i--) {
    const [wx, wy, wz] = upperXZ[i]
    meridianXZ.push([wx, -wy, wz])
  }

  // Pick 3 evenly spaced latitude rings around the lobe body.
  const pickIdx = [Math.floor(rings.length * 0.25), Math.floor(rings.length * 0.52), Math.floor(rings.length * 0.78)]
  const latRings = pickIdx
    .filter(idx => idx >= 0 && idx < rings.length)
    .map(idx => [...rings[idx], rings[idx][0]])

  const built: CachedLobeMesh = {
    surface: { vertices, indices, color, opacity },
    meridianXZ,
    latRings,
  }
  if (lobeMeshCache.size > 64) lobeMeshCache.clear()
  lobeMeshCache.set(key, built)
  return built
}

/** Small UV sphere mesh centred at a model point (used for the compact accretor core M₁). */
function uvSphereMesh(centreModel: Vec3, radiusModel: number, color: string, opacity: number): SpatialSurface {
  const latSteps = 6
  const lonSteps = 10
  const [cx, cy, cz] = centreModel
  const vertices: Vec3[] = [toWorld([cx, cy, cz + radiusModel])]
  for (let i = 1; i < latSteps; i++) {
    const phi = (Math.PI * i) / latSteps
    const sinP = Math.sin(phi)
    const cosP = Math.cos(phi)
    for (let j = 0; j < lonSteps; j++) {
      const theta = (TAU * j) / lonSteps
      vertices.push(toWorld([
        cx + radiusModel * sinP * Math.cos(theta),
        cy + radiusModel * sinP * Math.sin(theta),
        cz + radiusModel * cosP,
      ]))
    }
  }
  const southIdx = vertices.length
  vertices.push(toWorld([cx, cy, cz - radiusModel]))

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
    indices.push(southIdx, lastRow + j, lastRow + next)
  }
  return { vertices, indices, color, opacity }
}

/** Flat translucent equatorial accretion disc annulus around M₁. */
function accretionAnnulusMesh(x1: number, rInner: number, rOuter: number, color: string, opacity: number, segments = 48): SpatialSurface {
  const vertices: Vec3[] = []
  const indices: number[] = []
  for (let i = 0; i < segments; i++) {
    const theta = (TAU * i) / segments
    const c = Math.cos(theta)
    const s = Math.sin(theta)
    vertices.push(toWorld([x1 + rInner * c, rInner * s, 0]))
    vertices.push(toWorld([x1 + rOuter * c, rOuter * s, 0]))
  }
  for (let i = 0; i < segments; i++) {
    const next = (i + 1) % segments
    const a = 2 * i
    const b = 2 * i + 1
    const c = 2 * next
    const d = 2 * next + 1
    indices.push(a, b, c, c, b, d)
  }
  return { vertices, indices, color, opacity }
}

/** Closed horizontal circle in the orbital plane z = 0 around (xCenter, 0). */
function horizontalCircle(xCenter: number, radius: number, segments = 56, z = 0): Vec3[] {
  return Array.from({ length: segments + 1 }, (_, i) => {
    const theta = (TAU * i) / segments
    return toWorld([xCenter + radius * Math.cos(theta), radius * Math.sin(theta), z])
  })
}

export const lesson: SpatialLesson = {
  slug: 'roche-lobe-overflow',
  blogSlug: 'how-one-star-steals-mass-through-a-saddle-point',
  title: 'Roche equipotentials and binary mass transfer',
  description: "Fill a star's teardrop Roche lobe and follow a Coriolis-deflected gas stream pouring through the L1 saddle into an accretion disc.",
  category: 'cosmology',
  accent: '#6366f1',
  diagram: RocheLobeOverflowDiagram,
  cameraDistance: 7.2,
  inspectionStart: START,
  timelineLabel: 'Animation timeline · ballistic parcel transit from L₁ saddle to ring impact',
  defaults: { q: 0.5, fill: 1.0, streamView: 0 },
  controls: [
    { key: 'q', label: 'Mass ratio q = M_donor / M_accretor', min: 0.15, max: 3.0, step: 0.05 },
    { key: 'fill', label: 'Donor fill factor R_star / R_L', min: 0.6, max: 1.0, step: 0.02 },
    {
      key: 'streamView',
      label: 'Stream view',
      min: 0,
      max: 1,
      step: 1,
      choices: [
        { label: 'Ballistic stream + disc', value: 0 },
        { label: 'Equipotential shells', value: 1 },
      ],
    },
  ],
  presets: [
    { label: 'Semi-detached (q = 0.50)', params: { q: 0.5, fill: 1.0, streamView: 0 } },
    { label: 'Equal masses (q = 1.00)', params: { q: 1.0, fill: 1.0, streamView: 0 } },
    { label: 'Heavy donor (q = 3.00)', params: { q: 3.0, fill: 1.0, streamView: 0 } },
    { label: 'Detached star (f = 0.70)', params: { q: 0.5, fill: 0.7, streamView: 0 } },
  ],
  stops: [
    { label: 'L₁ saddle launch', fraction: 0 },
    { label: 'Closest approach', fraction: START },
    { label: 'Stream impact & ring', fraction: 1 },
  ],
  legend: [
    { color: ROSE, label: 'Donor star (M₂) photosphere at fill factor f' },
    { color: VIOLET, label: 'Critical 3D Roche figure-eight (Φ = Φ_L₁)' },
    { color: AMBER, label: 'Coriolis-deflected RK4 ballistic gas stream' },
    { color: CYAN, label: 'Circularisation accretion ring (R_circ) around M₁' },
    { color: WHITE, label: 'L₁ saddle point and compact accretor M₁ core' },
    { color: GREY, label: 'Outer equipotential contours, binary axis, and L₂ / L₃' },
  ],
  explanation: 'Two stars corotate anticlockwise in a circular binary, carving a figure-eight critical Roche equipotential whose teardrop lobes kiss at a sharp conical cusp at the inner Lagrange saddle L₁. When the rose donor fills its lobe (f = 1), gas spills through L₁ and the Coriolis force bends the RK4 ballistic stream about 20° off the line of centres so it misses the compact accretor M₁ at r_min and shocks onto itself to feed the cyan circularisation ring. Drag q from 0.50 to 3.0 to swell the donor lobe and swing L₁ across the centre of mass, or lower f to detach the star behind a potential barrier.',
  limitation: 'Point-mass synchronous circular Roche geometry with a pressureless ballistic stream: radiative pressure, magnetic fields, finite stellar sound speed at the L₁ nozzle, and viscous disc spreading beyond R_circ are omitted. The critical lobes, L₁/L₂/L₃ saddles, Eggleton vs 3D volume radii, and Jacobi-conserving RK4 trajectory are computed directly from the dimensionless corotating potential.',
  readouts(params, fraction = START) {
    const state = rocheState(asControls(params), fraction)
    const { core, donorFill, parcel, controls } = state
    const { lagrange, stream } = core
    const h = lagrange.hessianL1
    return [
      {
        label: 'Inner saddle x_L1 and donor Roche lobe R_L',
        value: `${signed(lagrange.l1.x, 3)}a, R_L = ${core.rDonorEggleton.toFixed(3)}a`,
      },
      {
        label: 'Closest approach r_min and ring R_circ',
        value: `${stream.rMin.toFixed(4)}a, R_circ = ${core.rCirc.toFixed(4)}a`,
      },
      {
        label: 'L₁ Hessian eigenvalues (λ_x, λ_y, λ_z)',
        value: `${signed(h.lambdaX, 1)}, ${signed(h.lambdaY, 1)}, ${signed(h.lambdaZ, 1)}`,
      },
      {
        label: donorFill.overflowing ? 'Tracked parcel radius r₁ and speed v' : 'Donor fill state and L₁ barrier ΔΦ',
        value: donorFill.overflowing
          ? `${parcel.r1.toFixed(3)}a, ${parcel.speed.toFixed(2)} aΩ (launch ${lagrange.unstableMode.launchAngleDeg.toFixed(1)}°)`
          : `Detached (f = ${controls.fill.toFixed(2)}, ΔΦ = +${donorFill.potentialGap.toFixed(3)})`,
      },
    ]
  },
  build(params, phase) {
    const fraction = ((phase % TAU) + TAU) % TAU / TAU
    const state = rocheState(asControls(params), fraction)
    const { core, donorFill, parcel, controls } = state
    const { geometry, lagrange, stream } = core
    const shellsMode = controls.streamView === 1

    const lines: SpatialLine[] = []
    const surfaces: SpatialSurface[] = []
    const points: SpatialPoint[] = []

    // 1. Critical 3D Roche figure-eight surfaces and wireframe ribs meeting sharply at L₁.
    const lobeOpacity = shellsMode ? 0.19 : 0.11
    const donorCritical = buildLobeMesh(controls.q, 'donor', lagrange.l1.phi, lagrange.b2, true, VIOLET, lobeOpacity, 1, 16, 22)
    const accretorCritical = buildLobeMesh(controls.q, 'accretor', lagrange.l1.phi, lagrange.b1, true, VIOLET, lobeOpacity, 1, 16, 22)
    surfaces.push(donorCritical.surface, accretorCritical.surface)

    const criticalLineOpacity = shellsMode ? 0.95 : 0.72
    lines.push({ points: core.donorCriticalXY.map(p => toWorldXY(p)), color: VIOLET, opacity: criticalLineOpacity })
    lines.push({ points: core.accretorCriticalXY.map(p => toWorldXY(p)), color: VIOLET, opacity: criticalLineOpacity })
    lines.push({ points: donorCritical.meridianXZ, color: VIOLET, opacity: shellsMode ? 0.72 : 0.44 })
    lines.push({ points: accretorCritical.meridianXZ, color: VIOLET, opacity: shellsMode ? 0.72 : 0.44 })
    for (const ring of donorCritical.latRings) {
      lines.push({ points: ring, color: VIOLET, opacity: shellsMode ? 0.48 : 0.25 })
    }
    for (const ring of accretorCritical.latRings) {
      lines.push({ points: ring, color: VIOLET, opacity: shellsMode ? 0.48 : 0.25 })
    }

    // 2. Donor star photosphere (exact hydrostatic equipotential at fill factor f).
    const donorMesh = donorFill.overflowing
      ? buildLobeMesh(controls.q, 'donor', lagrange.l1.phi, lagrange.b2, true, ROSE, shellsMode ? 0.22 : 0.34, 0.975, 14, 20)
      : buildLobeMesh(controls.q, 'donor', donorFill.phiStar, lagrange.b2, false, ROSE, shellsMode ? 0.24 : 0.38, 1, 14, 20)
    surfaces.push(donorMesh.surface)
    lines.push({
      points: state.donorStarXY.map(([x, y]) => toWorld([
        geometry.x2 + (x - geometry.x2) * (donorFill.overflowing ? 0.975 : 1),
        y * (donorFill.overflowing ? 0.975 : 1),
        0,
      ])),
      color: ROSE,
      opacity: shellsMode ? 0.65 : 0.88,
    })
    lines.push({ points: donorMesh.meridianXZ, color: ROSE, opacity: shellsMode ? 0.42 : 0.56 })

    // 3. In Equipotential shells mode, add an inner nested equipotential around M₁ and saddle eigenvector axes.
    if (shellsMode) {
      const innerPhi = lagrange.l1.phi - 0.55
      const innerAcc = buildLobeMesh(controls.q, 'accretor', innerPhi, lagrange.b1, false, VIOLET, 0.14, 1, 12, 18)
      surfaces.push(innerAcc.surface)
      lines.push({ points: innerAcc.meridianXZ, color: VIOLET, opacity: 0.45 })
      if (innerAcc.latRings[1]) lines.push({ points: innerAcc.latRings[1], color: VIOLET, opacity: 0.45 })

      // L₁ saddle Hessian principal axes: unstable ±x (amber) and confining ±y, ±z (cyan).
      const lx = lagrange.l1.x
      const arm = 0.21
      lines.push(...arrow(toWorld([lx, 0, 0]), toWorld([lx - arm, 0, 0]), AMBER))
      lines.push(...arrow(toWorld([lx, 0, 0]), toWorld([lx + arm, 0, 0]), AMBER))
      lines.push(...arrow(toWorld([lx, arm, 0]), toWorld([lx, 0.03, 0]), CYAN))
      lines.push(...arrow(toWorld([lx, -arm, 0]), toWorld([lx, -0.03, 0]), CYAN))
      lines.push(...arrow(toWorld([lx, 0, arm]), toWorld([lx, 0, 0.03]), CYAN))
      lines.push(...arrow(toWorld([lx, 0, -arm]), toWorld([lx, 0, -0.03]), CYAN))
    }

    // 4. Compact accretor star M₁ core (small sphere strictly inside r_min for all q ∈ [0.15, 3.0]).
    surfaces.push(uvSphereMesh([geometry.x1, 0, 0], 0.022, WHITE, 0.85))

    // 5. Cyan circularisation accretion ring & thin translucent disc annulus around M₁.
    const ringActive = donorFill.overflowing
    const rCirc = core.rCirc
    const discInner = Math.max(0.032, Math.min(rCirc * 0.72, stream.rMin * 0.92))
    const discOuter = Math.min(core.rAccretorEggleton * 0.78, rCirc * 1.16)
    surfaces.push(accretionAnnulusMesh(geometry.x1, discInner, discOuter, CYAN, ringActive ? (shellsMode ? 0.12 : 0.26) : 0.05, 44))
    lines.push({
      points: horizontalCircle(geometry.x1, rCirc, 56, 0),
      color: CYAN,
      opacity: ringActive ? (shellsMode ? 0.55 : 0.98) : 0.26,
    })
    lines.push({
      points: horizontalCircle(geometry.x1, discOuter, 48, 0),
      color: CYAN,
      opacity: ringActive ? (shellsMode ? 0.25 : 0.42) : 0.14,
    })
    if (!shellsMode) {
      // Subtle reference circle at exact ballistic closest approach r_min.
      lines.push({
        points: horizontalCircle(geometry.x1, stream.rMin, 40, 0),
        color: CYAN,
        opacity: ringActive ? 0.36 : 0.14,
      })
    }

    // Orbiting prograde accretion-disc beads when overflowing.
    if (ringActive) {
      const nDisc = shellsMode ? 6 : 10
      const spinPhase = fraction * TAU * 2
      const discDotSize = Math.max(0.018, Math.min(0.028, rCirc * WORLD_SCALE * 0.11))
      for (let i = 0; i < nDisc; i++) {
        const ang = (TAU * i) / nDisc + spinPhase
        const rad = i % 2 === 0 ? rCirc : 0.5 * (discInner + discOuter)
        points.push({
          position: toWorld([geometry.x1 + rad * Math.cos(ang), rad * Math.sin(ang), 0]),
          color: CYAN,
          size: shellsMode ? discDotSize * 0.85 : discDotSize,
        })
      }
    }

    // 6. Glowing amber RK4 Coriolis-deflected ballistic gas stream from L₁ around M₁.
    const streamLine: Vec3[] = []
    const upperRibbon: Vec3[] = []
    const lowerRibbon: Vec3[] = []
    const step = Math.max(1, Math.floor(stream.samples.length / 96))
    for (let i = 0; i < stream.samples.length; i += step) {
      const s = stream.samples[i]
      streamLine.push(toWorld([s.x, s.y, s.z]))
      // Slight physical vertical nozzle thickness (tapers through periastron) for 3D depth.
      const dz = 0.014 * Math.min(1, s.r1 / Math.max(0.05, core.rCirc))
      upperRibbon.push(toWorld([s.x, s.y, dz]))
      lowerRibbon.push(toWorld([s.x, s.y, -dz]))
    }
    const last = stream.samples[stream.samples.length - 1]
    streamLine.push(toWorld([last.x, last.y, last.z]))
    upperRibbon.push(toWorld([last.x, last.y, 0.01]))
    lowerRibbon.push(toWorld([last.x, last.y, -0.01]))

    const streamOpacity = ringActive ? (shellsMode ? 0.62 : 1.0) : 0.22
    lines.push({ points: streamLine, color: AMBER, opacity: streamOpacity })
    if (ringActive && !shellsMode) {
      lines.push({ points: upperRibbon, color: AMBER, opacity: 0.42 })
      lines.push({ points: lowerRibbon, color: AMBER, opacity: 0.42 })
      // Radial tick from M₁ to exact periastron r_min.
      lines.push({
        points: [toWorld([geometry.x1, 0, 0]), toWorld([stream.periastron[0], stream.periastron[1], 0])],
        color: AMBER,
        opacity: 0.55,
      })
    }

    // Flowing parcel train along the ballistic stream + highlighted tracked parcel + velocity arrow.
    if (ringActive) {
      const nParcels = shellsMode ? 5 : 9
      for (let i = 1; i < nParcels; i++) {
        const p = sampleStreamAtFraction(stream, (fraction + i / nParcels) % 1)
        points.push({
          position: toWorld([p.x, p.y, p.z]),
          color: AMBER,
          size: 0.028,
        })
      }
      // Tracked parcel beacon (bright amber, distinct from white M₁ core) + scaled velocity arrow.
      const pWorld = toWorld([parcel.x, parcel.y, parcel.z])
      points.push({ position: pWorld, color: AMBER, size: 0.052 })
      if (!shellsMode && parcel.speed > 0.05) {
        const vLen = Math.min(0.22, 0.06 + 0.035 * parcel.speed)
        const ux = parcel.vx / parcel.speed
        const uy = parcel.vy / parcel.speed
        const tip = toWorld([parcel.x + ux * vLen, parcel.y + uy * vLen, parcel.z])
        lines.push(...arrow(pWorld, tip, AMBER))
      }
    }

    // 7. Outer equatorial Roche contours (common envelope, L₂, L₃), line of centres, and rotation cue.
    const envOpacity = shellsMode ? 0.68 : 0.34
    for (const chain of core.commonEnvelopeXY) {
      lines.push({ points: chain.map(p => toWorldXY(p)), color: GREY, opacity: envOpacity })
    }
    for (const chain of core.outerL2ContoursXY) {
      lines.push({ points: chain.map(p => toWorldXY(p)), color: GREY, opacity: shellsMode ? 0.54 : 0.24 })
    }
    if (shellsMode) {
      for (const chain of core.outerL3ContoursXY) {
        lines.push({ points: chain.map(p => toWorldXY(p)), color: GREY, opacity: 0.38 })
      }
    }

    // Line of centres spanning from outer left saddle to outer right saddle.
    const xLeftMost = Math.min(lagrange.l2.x, lagrange.l3.x)
    const xRightMost = Math.max(lagrange.l2.x, lagrange.l3.x)
    lines.push({
      points: [toWorld([xLeftMost, 0, 0]), toWorld([xRightMost, 0, 0])],
      color: GREY,
      opacity: 0.42,
    })

    // Curved anticlockwise orbital rotation arc arrow near the outer front-right rim.
    const arcRadius = 1.18
    const arcPts: Vec3[] = Array.from({ length: 15 }, (_, i) => {
      const ang = -0.58 + (0.42 * i) / 14
      return toWorld([arcRadius * Math.cos(ang), arcRadius * Math.sin(ang), 0])
    })
    lines.push({ points: arcPts, color: GREY, opacity: 0.55 })
    lines.push(...arrow(arcPts[arcPts.length - 2], arcPts[arcPts.length - 1], GREY))

    // 8. Key physical landmarks (star centres and collinear Lagrange saddles L₁, L₂, L₃).
    points.push(
      { position: toWorld([lagrange.l1.x, 0, 0]), color: WHITE, size: 0.062 },
      { position: toWorld([geometry.x1, 0, 0]), color: WHITE, size: 0.044 },
      { position: toWorld([geometry.x2, 0, 0]), color: ROSE, size: 0.044 },
      { position: toWorld([lagrange.l2.x, 0, 0]), color: GREY, size: 0.042 },
      { position: toWorld([lagrange.l3.x, 0, 0]), color: GREY, size: 0.042 },
    )

    return { lines, surfaces, points }
  },
}

export const stills: SpatialStill[] = [
  { name: 'roche-stream-and-disc', kind: 'scene', fraction: START, view: 'perspective' },
  { name: 'heavy-donor-equipotentials', kind: 'scene', params: { q: 3.0, fill: 1.0, streamView: 1 }, fraction: START, view: 'perspective' },
  { name: 'roche-contours-and-scaling', kind: 'plate', params: { q: 0.5, fill: 1.0, streamView: 0 }, fraction: START },
]
