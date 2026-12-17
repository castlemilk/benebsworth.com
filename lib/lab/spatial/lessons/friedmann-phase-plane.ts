import { FriedmannPhasePlaneDiagram } from '../../../../components/lab/spatial/diagrams/friedmann-phase-plane'
import { TAU } from '../geometry'
import type { SpatialStill } from '../graduate-studies'
import {
  OMEGA_LAMBDA_MAX,
  OMEGA_LAMBDA_MIN,
  OMEGA_M_MAX,
  OMEGA_M_MIN,
  PLANCK_PARAMS,
  START_FRACTION,
  barrierPeak,
  effectivePotential,
  phaseSpaceState,
} from '../models/friedmann-phase-plane'
import type { SpatialLesson, SpatialLine, SpatialPoint, SpatialSurface, Vec3 } from '../types'

const INDIGO = '#6366f1'
const CYAN = '#55e6d0'
const AMBER = '#ffc46b'
const ROSE = '#f472b6'
const SKY = '#7dd3fc'
const SLATE = '#9199ae'

export const A_MESH_MIN = 0.14
export const A_MESH_MAX = 2.55
export const V_FLOOR = -2.4
export const V_CEIL = 1.1
export const FLOOR_Y = -1.62

const X_HALF = 2.24
const Z_HALF = 1.92
const Y_HALF = 1.48

/** Map physical (scale factor a, potential/energy V, dark energy Omega_Lambda) into world (x, y up, z). */
export function toWorld(a: number, v: number, omegaLambda: number, lift = 0): Vec3 {
  const ca = Math.min(A_MESH_MAX, Math.max(A_MESH_MIN, a))
  const cv = Math.min(V_CEIL, Math.max(V_FLOOR, v))
  const cl = Math.min(OMEGA_LAMBDA_MAX, Math.max(OMEGA_LAMBDA_MIN, omegaLambda))
  const x = -X_HALF + (2 * X_HALF * (ca - A_MESH_MIN)) / (A_MESH_MAX - A_MESH_MIN)
  const y = -Y_HALF + (2 * Y_HALF * (cv - V_FLOOR)) / (V_CEIL - V_FLOOR) + lift
  const z = -Z_HALF + (2 * Z_HALF * (cl - OMEGA_LAMBDA_MIN)) / (OMEGA_LAMBDA_MAX - OMEGA_LAMBDA_MIN)
  return [x, y, z]
}

const floorPoint = (a: number, omegaLambda: number): Vec3 => {
  const [x, , z] = toWorld(a, V_FLOOR, omegaLambda)
  return [x, FLOOR_Y, z]
}

type TriPt = [number, number, number] // [a, V, omegaLambda]

/** Clip a convex polygon in (a, V, omegaLambda) space against one horizontal V plane. */
function clipPolyV(poly: TriPt[], bound: number, keepAbove: boolean): TriPt[] {
  if (poly.length === 0) return []
  const out: TriPt[] = []
  const inside = (pt: TriPt) => (keepAbove ? pt[1] >= bound : pt[1] <= bound)
  const intersect = (p0: TriPt, p1: TriPt): TriPt => {
    const dv = p1[1] - p0[1]
    const t = Math.abs(dv) < 1e-12 ? 0.5 : (bound - p0[1]) / dv
    return [p0[0] + t * (p1[0] - p0[0]), bound, p0[2] + t * (p1[2] - p0[2])]
  }
  for (let i = 0; i < poly.length; i++) {
    const cur = poly[i]
    const next = poly[(i + 1) % poly.length]
    const cIn = inside(cur)
    const nIn = inside(next)
    if (cIn && nIn) {
      out.push(next)
    } else if (cIn && !nIn) {
      out.push(intersect(cur, next))
    } else if (!cIn && nIn) {
      out.push(intersect(cur, next), next)
    }
  }
  return out
}

/** Sample a 1D curve V(u) clipped smoothly to [V_FLOOR, V_CEIL], splitting across clipped gaps. */
function sampleClippedCurve3D(
  samples: TriPt[],
  lift: number,
): Vec3[][] {
  const segments: Vec3[][] = []
  let current: Vec3[] = []
  const inRange = (v: number) => v >= V_FLOOR && v <= V_CEIL
  const interpEdge = (p0: TriPt, p1: TriPt, bound: number): Vec3 => {
    const t = Math.abs(p1[1] - p0[1]) < 1e-12 ? 0.5 : (bound - p0[1]) / (p1[1] - p0[1])
    return toWorld(p0[0] + t * (p1[0] - p0[0]), bound, p0[2] + t * (p1[2] - p0[2]), lift)
  }

  for (let i = 0; i < samples.length; i++) {
    const p = samples[i]
    const prev = i > 0 ? samples[i - 1] : null
    if (prev) {
      const pIn = inRange(p[1])
      const prevIn = inRange(prev[1])
      if (prevIn && !pIn) {
        const bound = p[1] > V_CEIL ? V_CEIL : V_FLOOR
        current.push(interpEdge(prev, p, bound))
        if (current.length >= 2) segments.push(current)
        current = []
        continue
      }
      if (!prevIn && pIn) {
        const bound = prev[1] > V_CEIL ? V_CEIL : V_FLOOR
        current = [interpEdge(prev, p, bound), toWorld(p[0], p[1], p[2], lift)]
        continue
      }
      if (!prevIn && !pIn) {
        // Handle steep jump spanning across the full [V_FLOOR, V_CEIL] window.
        if ((prev[1] < V_FLOOR && p[1] > V_CEIL) || (prev[1] > V_CEIL && p[1] < V_FLOOR)) {
          const b0 = prev[1] < V_FLOOR ? V_FLOOR : V_CEIL
          const b1 = prev[1] < V_FLOOR ? V_CEIL : V_FLOOR
          segments.push([interpEdge(prev, p, b0), interpEdge(prev, p, b1)])
        }
        continue
      }
    }
    if (inRange(p[1])) {
      current.push(toWorld(p[0], p[1], p[2], lift))
    }
  }
  if (current.length >= 2) segments.push(current)
  return segments
}

type SurfaceMeshCache = {
  surface: SpatialSurface
  lines: SpatialLine[]
}

const surfaceCache = new Map<string, SurfaceMeshCache>()

/**
 * Build the smoothly floor-and-ceiling-clipped 3D potential surface V_eff(a; Omega_Lambda)
 * for a given Omega_m, along with iso-Lambda/iso-a contour ribs, barrier ridge, and floor frame.
 */
function buildStaticSurface(omegaM: number): SurfaceMeshCache {
  const key = omegaM.toFixed(5)
  const hit = surfaceCache.get(key)
  if (hit) return hit

  const na = 32
  const nl = 24
  const da = (A_MESH_MAX - A_MESH_MIN) / na
  const dl = (OMEGA_LAMBDA_MAX - OMEGA_LAMBDA_MIN) / nl

  const gridV: number[][] = Array.from({ length: na + 1 }, (_, i) => {
    const a = A_MESH_MIN + i * da
    return Array.from({ length: nl + 1 }, (_, j) => {
      const ol = OMEGA_LAMBDA_MIN + j * dl
      return effectivePotential(a, omegaM, ol)
    })
  })

  const vertices: Vec3[] = []
  const indices: number[] = []
  const vertexMap = new Map<string, number>()

  const addVertex = (a: number, v: number, ol: number): number => {
    const vKey = `${Math.round(a * 1e4)},${Math.round(v * 1e4)},${Math.round(ol * 1e4)}`
    const existing = vertexMap.get(vKey)
    if (existing !== undefined) return existing
    const idx = vertices.length
    vertices.push(toWorld(a, v, ol))
    vertexMap.set(vKey, idx)
    return idx
  }

  const emitTri = (p0: TriPt, p1: TriPt, p2: TriPt) => {
    const above = clipPolyV([p0, p1, p2], V_FLOOR, true)
    const clipped = clipPolyV(above, V_CEIL, false)
    if (clipped.length < 3) return
    const i0 = addVertex(...clipped[0])
    for (let k = 1; k < clipped.length - 1; k++) {
      indices.push(i0, addVertex(...clipped[k]), addVertex(...clipped[k + 1]))
    }
  }

  for (let i = 0; i < na; i++) {
    const a0 = A_MESH_MIN + i * da
    const a1 = a0 + da
    for (let j = 0; j < nl; j++) {
      const l0 = OMEGA_LAMBDA_MIN + j * dl
      const l1 = l0 + dl
      const p00: TriPt = [a0, gridV[i][j], l0]
      const p10: TriPt = [a1, gridV[i + 1][j], l0]
      const p11: TriPt = [a1, gridV[i + 1][j + 1], l1]
      const p01: TriPt = [a0, gridV[i][j + 1], l1]
      emitTri(p00, p10, p11)
      emitTri(p00, p11, p01)
    }
  }

  const surface: SpatialSurface = { vertices, indices, color: INDIGO, opacity: 0.17 }
  const lines: SpatialLine[] = []

  // Constant-Omega_Lambda potential ribs sweeping from negative dark energy (back) to high positive dark energy (front).
  const lambdaRibs = [-0.6, -0.3, 0, 0.35, 0.685, 1.05, 1.4, 1.8, 2.2]
  for (const ol of lambdaRibs) {
    const raw: TriPt[] = Array.from({ length: 48 }, (_, k) => {
      const a = A_MESH_MIN + ((A_MESH_MAX - A_MESH_MIN) * k) / 47
      return [a, effectivePotential(a, omegaM, ol), ol]
    })
    for (const seg of sampleClippedCurve3D(raw, 0.008)) {
      lines.push({ points: seg, color: INDIGO, opacity: Math.abs(ol) < 1e-6 ? 0.56 : 0.32 })
    }
  }

  // Constant-a longitudinal ribs showing how -Omega_Lambda * a^2 tilts the potential cliff downward.
  const aRibs = [0.35, 0.65, 1.0, 1.4, 1.8, 2.2, 2.55]
  for (const a of aRibs) {
    const raw: TriPt[] = Array.from({ length: 30 }, (_, k) => {
      const ol = OMEGA_LAMBDA_MIN + ((OMEGA_LAMBDA_MAX - OMEGA_LAMBDA_MIN) * k) / 29
      return [a, effectivePotential(a, omegaM, ol), ol]
    })
    for (const seg of sampleClippedCurve3D(raw, 0.008)) {
      lines.push({ points: seg, color: INDIGO, opacity: Math.abs(a - 1) < 1e-6 ? 0.52 : 0.24 })
    }
  }

  // Barrier ridge curve a_peak(Omega_Lambda) = (Omega_m / (2 Omega_Lambda))^(1/3) across Omega_Lambda > 0.
  const ridgeRaw: TriPt[] = []
  const ridgeFloor: Vec3[] = []
  for (let k = 0; k <= 54; k++) {
    const ol = 0.03 + ((OMEGA_LAMBDA_MAX - 0.03) * k) / 54
    const peak = barrierPeak(omegaM, ol)
    if (!peak) continue
    if (peak.aPeak >= A_MESH_MIN && peak.aPeak <= A_MESH_MAX) {
      ridgeRaw.push([peak.aPeak, peak.vMax, ol])
      ridgeFloor.push(floorPoint(peak.aPeak, ol))
    }
  }
  for (const seg of sampleClippedCurve3D(ridgeRaw, 0.028)) {
    lines.push({ points: seg, color: ROSE, opacity: 0.88 })
  }
  if (ridgeFloor.length >= 2) {
    lines.push({ points: ridgeFloor, color: ROSE, opacity: 0.24 })
  }

  // Flat-universe E = 0 datum rails along the back and left walls of the stage.
  lines.push(
    { points: [toWorld(A_MESH_MIN, 0, OMEGA_LAMBDA_MIN), toWorld(A_MESH_MAX, 0, OMEGA_LAMBDA_MIN)], color: AMBER, opacity: 0.26 },
    { points: [toWorld(A_MESH_MIN, 0, OMEGA_LAMBDA_MIN), toWorld(A_MESH_MIN, 0, OMEGA_LAMBDA_MAX)], color: AMBER, opacity: 0.26 },
  )

  // Architectural base coordinate frame on the floor with Today (a = 1) and Omega_Lambda = 0 guides.
  lines.push(
    {
      points: [
        floorPoint(A_MESH_MIN, OMEGA_LAMBDA_MIN),
        floorPoint(A_MESH_MAX, OMEGA_LAMBDA_MIN),
        floorPoint(A_MESH_MAX, OMEGA_LAMBDA_MAX),
        floorPoint(A_MESH_MIN, OMEGA_LAMBDA_MAX),
        floorPoint(A_MESH_MIN, OMEGA_LAMBDA_MIN),
      ],
      color: SLATE,
      opacity: 0.44,
    },
    { points: [floorPoint(1, OMEGA_LAMBDA_MIN), floorPoint(1, OMEGA_LAMBDA_MAX)], color: SLATE, opacity: 0.48 },
    { points: [floorPoint(A_MESH_MIN, 0), floorPoint(A_MESH_MAX, 0)], color: SLATE, opacity: 0.48 },
    { points: [floorPoint(A_MESH_MIN, OMEGA_LAMBDA_MIN), toWorld(A_MESH_MIN, V_CEIL, OMEGA_LAMBDA_MIN)], color: SLATE, opacity: 0.34 },
  )

  const built: SurfaceMeshCache = { surface, lines }
  if (surfaceCache.size > 32) surfaceCache.clear()
  surfaceCache.set(key, built)
  return built
}

const signed = (value: number, digits: number): string => {
  const abs = Math.abs(value).toFixed(digits)
  return value < 0 && Number(abs) !== 0 ? `−${abs}` : `+${abs}`
}

const minus = (value: number, digits: number): string => {
  const abs = Math.abs(value).toFixed(digits)
  return value < 0 && Number(abs) !== 0 ? `−${abs}` : abs
}

/** Find a clean visual scale factor >= A_MESH_MIN so V_eff(a_vis) lies inside [V_FLOOR, V_CEIL]. */
function clampBallScale(a: number, omegaM: number, omegaLambda: number): number {
  let aVis = Math.min(A_MESH_MAX, Math.max(A_MESH_MIN, a))
  // If deep inside the Big Bang well (V_eff < V_FLOOR), slide aVis to the curve's floor intersection.
  if (effectivePotential(aVis, omegaM, omegaLambda) < V_FLOOR) {
    let lo = A_MESH_MIN
    let hi = Math.min(A_MESH_MAX, 1)
    if (effectivePotential(hi, omegaM, omegaLambda) >= V_FLOOR) {
      for (let i = 0; i < 20; i++) {
        const mid = 0.5 * (lo + hi)
        if (effectivePotential(mid, omegaM, omegaLambda) < V_FLOOR) lo = mid
        else hi = mid
      }
      aVis = hi
    }
  }
  return aVis
}

export const lesson: SpatialLesson = {
  slug: 'friedmann-phase-plane',
  blogSlug: 'why-a-flat-universe-still-has-three-fates',
  title: 'Friedmann cosmological phase space',
  description: 'Explore the (Ω_m, Ω_Λ) destiny map and watch how dark energy decouples spatial curvature from cosmic fate.',
  category: 'cosmology',
  accent: INDIGO,
  diagram: FriedmannPhasePlaneDiagram,
  cameraDistance: 8.8,
  inspectionStart: START_FRACTION,
  timelineLabel: 'Animation timeline · cosmic time offset τ = H₀(t − t₀) from origin to far future',
  defaults: { omegaLambda: PLANCK_PARAMS.omegaLambda, omegaM: PLANCK_PARAMS.omegaM, reference: 1 },
  controls: [
    { key: 'omegaLambda', label: 'Dark energy density Ω_Λ', min: OMEGA_LAMBDA_MIN, max: OMEGA_LAMBDA_MAX, step: 0.005 },
    { key: 'omegaM', label: 'Matter density Ω_m', min: OMEGA_M_MIN, max: OMEGA_M_MAX, step: 0.005 },
    {
      key: 'reference',
      label: 'Compare reference',
      min: 0,
      max: 1,
      step: 1,
      choices: [
        { label: 'Planck flat ΛCDM', value: 0 },
        { label: 'Einstein-de Sitter', value: 1 },
      ],
    },
  ],
  presets: [
    { label: 'Planck flat ΛCDM', params: { omegaLambda: 0.685, omegaM: 0.315, reference: 1 } },
    { label: 'Einstein-de Sitter', params: { omegaLambda: 0, omegaM: 1.0, reference: 0 } },
    { label: 'Flat Big Crunch', params: { omegaLambda: -0.4, omegaM: 1.4, reference: 0 } },
    { label: 'No-Big-Bang bounce', params: { omegaLambda: 2.0, omegaM: 0.315, reference: 0 } },
  ],
  stops: [
    { label: 'Origin / pre-bounce', fraction: 0 },
    { label: 'Barrier transition', fraction: 0.28 },
    { label: 'Today (a = 1)', fraction: START_FRACTION },
    { label: 'Far future', fraction: 1 },
  ],
  legend: [
    { color: INDIGO, label: 'Effective potential surface V_eff(a; Ω_Λ) and contour ribs' },
    { color: CYAN, label: 'Active potential slice, rolling universe ball a(τ) and kinetic stem' },
    { color: AMBER, label: 'Curvature energy line E = Ω_k / 2, turning points and flat E = 0 rail' },
    { color: ROSE, label: 'Barrier ridge a_peak(Ω_Λ) separating deceleration from acceleration' },
    { color: SKY, label: 'Reference cosmology slice and synchronised comparison ball' },
    { color: SLATE, label: 'Coordinate frame (a, Ω_Λ) with Today (a = 1) and Ω_Λ = 0 guides' },
  ],
  explanation: 'The 3D surface plots the exact Friedmann effective potential V_eff(a; Ω_Λ) = −(1/2)(Ω_m/a + Ω_Λ a²) over scale factor a left-to-right and dark energy Ω_Λ back-to-front. The cyan ribbon highlights your chosen Ω_Λ slice and carries the rolling universe ball a(τ), linked vertically to the amber curvature energy line E = Ω_k / 2 by a stem of kinetic energy (1/2)(da/dτ)². Where the rose barrier ridge rises above the amber energy line, expansion cannot cross the hill: closed models either recollapse into a Big Crunch or bounce from a minimum scale factor without a Big Bang.',
  limitation: 'Homogeneous, isotropic dust-plus-Lambda FLRW cosmology with radiation neglected (Ω_r = 0, accurate well after matter-radiation equality at z ≈ 3400) and a rigid equation of state w_Λ = −1. Dark energy evolution w(a), early-universe inflation, cosmic structure perturbations, and visual clipping below V_eff = −2.40 near a → 0 are omitted.',
  readouts(params, fraction = START_FRACTION) {
    const state = phaseSpaceState(
      {
        omegaLambda: params.omegaLambda ?? PLANCK_PARAMS.omegaLambda,
        omegaM: params.omegaM ?? PLANCK_PARAMS.omegaM,
        reference: params.reference ?? 1,
      },
      fraction,
    )
    const { active, reference, referenceLabel, current } = state
    const refShort = referenceLabel === 'Einstein-de Sitter' ? 'EdS' : 'Planck'

    const transitionValue = active.reachesTransition && active.zAcc !== null && active.aPeak !== null
      ? `q₀ = ${signed(active.q0, 4)} · z_acc = ${minus(active.zAcc, 3)} (a_peak = ${active.aPeak.toFixed(3)})`
      : active.fate === 'bounce' && active.aMin !== null
      ? `q₀ = ${signed(active.q0, 4)} · bounce a_min = ${active.aMin.toFixed(3)} (z_max = ${(active.maxRedshift ?? 0).toFixed(2)})`
      : active.recollapses && active.aMax !== null
      ? `q₀ = ${signed(active.q0, 4)} · turnaround a_max = ${active.aMax.toFixed(3)} (${(active.crunchLifetimeGyr ?? 0).toFixed(1)} Gyr total)`
      : `q₀ = ${signed(active.q0, 4)} · decelerating coast (Λ = 0)`

    const ageValue = active.hasBigBang
      ? `t₀ = ${active.pastDurationGyr.toFixed(2)} Gyr (H₀t₀ = ${active.pastDurationH0.toFixed(3)}) vs ${refShort} ${reference.pastDurationGyr.toFixed(2)} Gyr`
      : `Bounce ${active.pastDurationGyr.toFixed(2)} Gyr ago (H₀Δt = ${active.pastDurationH0.toFixed(3)}) · E ${signed(active.energy, 3)} < V_max ${signed(active.vMax ?? 0, 3)}`

    const epochValue = current.atSingularity === 'big-bang'
      ? `τ = ${signed(current.tau, 3)} (t = 0.00 Gyr) · a = 0.000 (Big Bang)`
      : current.atSingularity === 'big-crunch'
      ? `τ = ${signed(current.tau, 3)} (t = ${current.cosmicTimeGyr.toFixed(1)} Gyr) · a = 0.000 (Big Crunch)`
      : `τ = ${signed(current.tau, 3)} · a = ${current.a.toFixed(3)} (z = ${signed(current.redshift ?? 0, 2)}) · E ${signed(active.energy, 3)}, K ${current.kinetic.toFixed(3)}`

    return [
      {
        label: 'Cosmic fate and curvature',
        value: `${active.fateLabel} · ${active.curvatureLabel} (Ω_k = ${signed(active.omegaK, 3)})`,
      },
      {
        label: 'Deceleration q₀ and milestone',
        value: transitionValue,
      },
      {
        label: 'Cosmic age (H₀ = 67.4 km/s/Mpc)',
        value: ageValue,
      },
      {
        label: 'Active epoch · a(τ) and energy',
        value: epochValue,
      },
    ]
  },
  build(params, phase) {
    const fraction = Math.min(1, Math.max(0, phase / TAU))
    const state = phaseSpaceState(
      {
        omegaLambda: params.omegaLambda ?? PLANCK_PARAMS.omegaLambda,
        omegaM: params.omegaM ?? PLANCK_PARAMS.omegaM,
        reference: params.reference ?? 1,
      },
      fraction,
    )
    const { active, reference, current, refCurrent } = state
    const staticScene = buildStaticSurface(active.omegaM)

    const lines: SpatialLine[] = [...staticScene.lines]
    const points: SpatialPoint[] = []

    const ol = active.omegaLambda
    const om = active.omegaM
    const energyClamped = Math.min(V_CEIL, Math.max(V_FLOOR, active.energy))

    // 1. Active glowing potential slice V_eff(a) at the chosen (Omega_m, Omega_Lambda).
    const activeCurveRaw: TriPt[] = Array.from({ length: 84 }, (_, k) => {
      const a = A_MESH_MIN + ((A_MESH_MAX - A_MESH_MIN) * k) / 83
      return [a, effectivePotential(a, om, ol), ol]
    })
    for (const seg of sampleClippedCurve3D(activeCurveRaw, 0.024)) {
      lines.push({ points: seg, color: CYAN, opacity: 1 })
    }
    // Shadow of the active slice on the floor so its Omega_Lambda coordinate reads unmistakably.
    lines.push({
      points: [floorPoint(A_MESH_MIN, ol), floorPoint(A_MESH_MAX, ol)],
      color: CYAN,
      opacity: 0.34,
    })

    // 2. Horizontal curvature energy line E = Omega_k / 2 across the active slice.
    lines.push({
      points: [toWorld(A_MESH_MIN, energyClamped, ol, 0.028), toWorld(A_MESH_MAX, energyClamped, ol, 0.028)],
      color: AMBER,
      opacity: 0.96,
    })

    // Highlight forbidden barrier crown above E whenever E < V_max (Bounce or positive-Lambda Crunch).
    if (active.forbiddenRange) {
      const [a1, a2] = active.forbiddenRange
      const fLo = Math.max(A_MESH_MIN, a1)
      const fHi = Math.min(A_MESH_MAX, a2)
      if (fHi > fLo + 1e-3) {
        const crownRaw: TriPt[] = Array.from({ length: 28 }, (_, k) => {
          const a = fLo + ((fHi - fLo) * k) / 27
          return [a, effectivePotential(a, om, ol), ol]
        })
        for (const seg of sampleClippedCurve3D(crownRaw, 0.042)) {
          lines.push({ points: seg, color: ROSE, opacity: 0.98 })
        }
      }
    }

    // Active barrier peak beacon and vertical clearance / overhang stem against E.
    if (active.aPeak !== null && active.vMax !== null && active.aPeak >= A_MESH_MIN && active.aPeak <= A_MESH_MAX) {
      const vPeakClamped = Math.min(V_CEIL, Math.max(V_FLOOR, active.vMax))
      const peakPos = toWorld(active.aPeak, vPeakClamped, ol, 0.042)
      const peakOnE = toWorld(active.aPeak, energyClamped, ol, 0.032)
      lines.push({ points: [peakPos, peakOnE], color: ROSE, opacity: 0.86 })
      points.push({ position: peakPos, color: ROSE, size: 0.08 })
    }

    // Turning point markers where horizontal energy line E meets V_eff(a).
    if (active.aMin !== null && active.aMin >= A_MESH_MIN && active.aMin <= A_MESH_MAX) {
      const turnPos = toWorld(active.aMin, energyClamped, ol, 0.04)
      lines.push({ points: [floorPoint(active.aMin, ol), turnPos], color: AMBER, opacity: 0.5 })
      points.push({ position: turnPos, color: AMBER, size: 0.085 })
    }
    if (active.aMax !== null && active.aMax >= A_MESH_MIN && active.aMax <= A_MESH_MAX) {
      const turnPos = toWorld(active.aMax, energyClamped, ol, 0.04)
      lines.push({ points: [floorPoint(active.aMax, ol), turnPos], color: AMBER, opacity: 0.5 })
      points.push({ position: turnPos, color: AMBER, size: 0.085 })
    }

    // 3. Moving universe ball a(tau), kinetic energy vertical stem, and energy-level bead.
    const aBall = clampBallScale(current.a, om, ol)
    const vBall = Math.min(V_CEIL, Math.max(V_FLOOR, effectivePotential(aBall, om, ol)))
    const ballPos = toWorld(aBall, vBall, ol, 0.05)
    const energyBeadPos = toWorld(aBall, energyClamped, ol, 0.042)
    lines.push(
      { points: [floorPoint(aBall, ol), ballPos], color: CYAN, opacity: 0.32 },
      { points: [ballPos, energyBeadPos], color: CYAN, opacity: 0.95 },
    )
    points.push(
      { position: ballPos, color: CYAN, size: 0.105 },
      { position: energyBeadPos, color: AMBER, size: 0.072 },
    )

    // Today (a = 1) reference anchor dot on the active floor rail.
    points.push({ position: floorPoint(1, ol), color: SLATE, size: 0.05 })

    // 4. Comparison reference cosmology slice (Planck flat LambdaCDM or Einstein-de Sitter) + synchronised ball.
    const refOl = reference.omegaLambda
    const refOm = reference.omegaM
    const refCurveRaw: TriPt[] = Array.from({ length: 56 }, (_, k) => {
      const a = A_MESH_MIN + ((A_MESH_MAX - A_MESH_MIN) * k) / 55
      return [a, effectivePotential(a, refOm, refOl), refOl]
    })
    for (const seg of sampleClippedCurve3D(refCurveRaw, 0.018)) {
      lines.push({ points: seg, color: SKY, opacity: 0.72 })
    }
    lines.push({
      points: [toWorld(A_MESH_MIN, reference.energy, refOl, 0.02), toWorld(A_MESH_MAX, reference.energy, refOl, 0.02)],
      color: SKY,
      opacity: 0.38,
    })
    const refABall = clampBallScale(refCurrent.a, refOm, refOl)
    const refVBall = Math.min(V_CEIL, Math.max(V_FLOOR, effectivePotential(refABall, refOm, refOl)))
    const refBallPos = toWorld(refABall, refVBall, refOl, 0.042)
    lines.push({ points: [refBallPos, toWorld(refABall, reference.energy, refOl, 0.03)], color: SKY, opacity: 0.65 })
    points.push({ position: refBallPos, color: SKY, size: 0.078 })

    return {
      lines,
      surfaces: [staticScene.surface],
      points,
    }
  },
}

export const stills: SpatialStill[] = [
  { name: 'planck-potential-landscape', kind: 'scene', fraction: START_FRACTION, view: 'perspective' },
  { name: 'bounce-barrier-reflection', kind: 'scene', params: { omegaLambda: 2.0, omegaM: 0.315, reference: 0 }, fraction: START_FRACTION, view: 'perspective' },
  { name: 'cosmic-destiny-phase-plate', kind: 'plate', params: { omegaLambda: -0.4, omegaM: 1.4, reference: 0 }, fraction: START_FRACTION },
]
