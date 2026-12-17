import { RutherfordScatteringDiagram } from '../../../../components/lab/spatial/diagrams/rutherford-scattering'
import { TAU, arrow } from '../geometry'
import type { SpatialStill } from '../graduate-studies'
import {
  DEG,
  DETECTOR_RADIUS_FM,
  anomalyAtRadius,
  orbitGeometry,
  orbitPointAtH,
  revolveXY,
  sampleOrbitXY,
  scatteringState,
  solveHyperbolicKepler,
} from '../models/rutherford-scattering'
import type { SpatialLesson, SpatialLine, SpatialPoint, SpatialSurface, Vec3 } from '../types'

const GOLD = '#ffd166'
const AMBER = '#ff9f43'
const CYAN = '#55e6d0'
const ROSE = '#ff6b9d'
const VIOLET = '#b16cea'
const SLATE = '#8fa3bf'

/** Detector sphere radius in world units (kept well inside ±3.15). */
export const DETECTOR_WORLD_RADIUS = 2.68
/** Conversion from femtometres (fm) to scene world units. */
export const FM_TO_WORLD = DETECTOR_WORLD_RADIUS / DETECTOR_RADIUS_FM
/** Physical impact parameters (fm) of the four cylindrical rings in the incoming beam bundle. */
export const BEAM_RINGS_FM = [11, 20, 44, 86] as const
const START = 0.5

/** Convert a 3D model coordinate in fm into world space. */
export const toWorld = ([x, y, z]: Vec3): Vec3 => [x * FM_TO_WORLD, y * FM_TO_WORLD, z * FM_TO_WORLD]
const toWorldXY = ([x, y]: [number, number]): Vec3 => [x * FM_TO_WORLD, y * FM_TO_WORLD, 0]

/** Circle of constant x = x0 and radius r in the yz plane, in world coordinates. */
function yzCircle(xFm: number, radiusFm: number, segments = 48): Vec3[] {
  return Array.from({ length: segments + 1 }, (_, i) => {
    const phi = (TAU * i) / segments
    return toWorld([xFm, radiusFm * Math.cos(phi), radiusFm * Math.sin(phi)])
  })
}

/** Circle in the xy scattering plane of given radius in fm. */
function xyCircle(radiusFm: number, segments = 48): Vec3[] {
  return Array.from({ length: segments + 1 }, (_, i) => {
    const angle = (TAU * i) / segments
    return toWorld([radiusFm * Math.cos(angle), radiusFm * Math.sin(angle), 0])
  })
}

/** Dashed straight segment between two world points. */
function dashedSegment(from: Vec3, to: Vec3, color: string, opacity: number, dashes: number): SpatialLine[] {
  const lines: SpatialLine[] = []
  for (let i = 0; i < dashes; i++) {
    const u0 = i / dashes
    const u1 = Math.min(1, (i + 0.56) / dashes)
    const p0: Vec3 = [from[0] + (to[0] - from[0]) * u0, from[1] + (to[1] - from[1]) * u0, from[2] + (to[2] - from[2]) * u0]
    const p1: Vec3 = [from[0] + (to[0] - from[0]) * u1, from[1] + (to[1] - from[1]) * u1, from[2] + (to[2] - from[2]) * u1]
    lines.push({ points: [p0, p1], color, opacity })
  }
  return lines
}

/** Intersect ray origin + s * dir (s > 0) with the sphere |p| = R in 2D. */
function rayCircleExit(origin: [number, number], dir: [number, number], radius: number): [number, number] {
  const [ox, oy] = origin
  const [dx, dy] = dir
  const dot = ox * dx + oy * dy
  const c = ox * ox + oy * oy - radius * radius
  const disc = Math.max(0, dot * dot - c)
  const s = Math.max(0, -dot + Math.sqrt(disc))
  return [ox + s * dx, oy + s * dy]
}

/** Build a small faceted UV sphere centred at the origin for the gold nucleus. */
function sphereSurface(radiusWorld: number, color: string, opacity: number, nu = 12, nv = 8): SpatialSurface {
  const vertices: Vec3[] = []
  const indices: number[] = []
  for (let iv = 0; iv <= nv; iv++) {
    const theta = (Math.PI * iv) / nv
    const st = Math.sin(theta), ct = Math.cos(theta)
    for (let iu = 0; iu < nu; iu++) {
      const phi = (TAU * iu) / nu
      vertices.push([radiusWorld * ct, radiusWorld * st * Math.cos(phi), radiusWorld * st * Math.sin(phi)])
    }
  }
  for (let iv = 0; iv < nv; iv++) {
    for (let iu = 0; iu < nu; iu++) {
      const next = (iu + 1) % nu
      const a = iv * nu + iu, b = iv * nu + next, c = (iv + 1) * nu + iu, d = (iv + 1) * nu + next
      indices.push(a, c, b, b, c, d)
    }
  }
  return { vertices, indices, color, opacity }
}

/** Build a subtle translucent dome covering the backscattering hemisphere (x ≤ 0) of the detector shell. */
function rearHemisphereSurface(): SpatialSurface {
  const vertices: Vec3[] = []
  const indices: number[] = []
  const nu = 20, nv = 6
  for (let iv = 0; iv <= nv; iv++) {
    // θ from 90° to 176° around the −x pole.
    const theta = (Math.PI / 2) + ((86 * DEG) * iv) / nv
    const x = DETECTOR_WORLD_RADIUS * Math.cos(theta)
    const rho = DETECTOR_WORLD_RADIUS * Math.sin(theta)
    for (let iu = 0; iu < nu; iu++) {
      const phi = (TAU * iu) / nu
      vertices.push([x, rho * Math.cos(phi), rho * Math.sin(phi)])
    }
  }
  for (let iv = 0; iv < nv; iv++) {
    for (let iu = 0; iu < nu; iu++) {
      const next = (iu + 1) % nu
      const a = iv * nu + iu, b = iv * nu + next, c = (iv + 1) * nu + iu, d = (iv + 1) * nu + next
      indices.push(a, c, b, b, c, d)
    }
  }
  return { vertices, indices, color: SLATE, opacity: 0.08 }
}

/** Revolve a sampled 2D hyperbolic trajectory around the +x beam axis into a translucent cone shell. */
function revolvedConeSurface(profileXY: [number, number][], color: string, opacity: number, nu = 20): SpatialSurface {
  const vertices: Vec3[] = []
  const indices: number[] = []
  const nv = profileXY.length
  for (let iv = 0; iv < nv; iv++) {
    const [x, y] = profileXY[iv]
    for (let iu = 0; iu < nu; iu++) {
      const phi = (TAU * iu) / nu
      vertices.push(toWorld([x, y * Math.cos(phi), y * Math.sin(phi)]))
    }
  }
  for (let iv = 0; iv < nv - 1; iv++) {
    for (let iu = 0; iu < nu; iu++) {
      const next = (iu + 1) % nu
      const a = iv * nu + iu, b = iv * nu + next, c = (iv + 1) * nu + iu, d = (iv + 1) * nu + next
      indices.push(a, b, c, b, d, c)
    }
  }
  return { vertices, indices, color, opacity }
}

const NUCLEUS_SURFACE = sphereSurface(0.095, GOLD, 0.9)
const REAR_DOME_SURFACE = rearHemisphereSurface()

function formatBarns(value: number): string {
  if (value >= 100) return `${value.toFixed(0)} b/sr`
  if (value >= 10) return `${value.toFixed(1)} b/sr`
  return `${value.toFixed(2)} b/sr`
}

function formatFm2(value: number): string {
  if (value >= 1e4) return `${(value / 1e4).toFixed(2)}×10⁴ fm²/sr`
  if (value >= 100) return `${value.toFixed(0)} fm²/sr`
  return `${value.toFixed(1)} fm²/sr`
}

export const lesson: SpatialLesson = {
  slug: 'rutherford-scattering',
  blogSlug: 'how-one-backward-alpha-particle-shrank-the-atom',
  title: 'Rutherford hyperbolic scattering',
  description: 'Aim alpha particles at a point nucleus, measure the exact hyperbolic deflection, and see why cross-section falls as csc⁴(θ/2).',
  category: 'physics',
  accent: VIOLET,
  diagram: RutherfordScatteringDiagram,
  cameraDistance: 8.4,
  inspectionStart: START,
  timelineLabel: 'Animation timeline · alpha flight from incoming beam through closest approach to detector',
  defaults: { impact: 0.45, energy: 5.5, cone: 1 },
  controls: [
    { key: 'impact', label: 'Highlighted impact parameter b/d₀', min: 0.1, max: 2.5, step: 0.05 },
    { key: 'energy', label: 'Alpha kinetic energy E', min: 3, max: 12, step: 0.5, unit: ' MeV' },
    {
      key: 'cone',
      label: 'Incoming beam bundle',
      min: 0,
      max: 1,
      step: 1,
      choices: [{ label: 'Single ray', value: 0 }, { label: 'Beam cones', value: 1 }],
    },
  ],
  presets: [
    { label: 'Backscatter (b/d₀ = 0.45)', params: { impact: 0.45, energy: 5.5, cone: 1 } },
    { label: '90° boundary (b = d₀/2)', params: { impact: 0.5, energy: 5.5, cone: 1 } },
    { label: 'Near head-on (b/d₀ = 0.1)', params: { impact: 0.1, energy: 5.5, cone: 0 } },
    { label: 'Fast forward (12 MeV, 2.5)', params: { impact: 2.5, energy: 12, cone: 1 } },
  ],
  stops: [
    { label: 'Incoming beam', fraction: 0 },
    { label: 'Closest approach', fraction: START },
    { label: 'Exiting to detector', fraction: 0.78 },
    { label: 'Detector hit', fraction: 1 },
  ],
  legend: [
    { color: GOLD, label: 'Gold nucleus (Z = 79), head-on d₀ ring, and r_min vector' },
    { color: AMBER, label: 'Highlighted hyperbolic trajectory, live alpha particle, and b' },
    { color: CYAN, label: 'Incoming and outgoing asymptotes with deflection angle θ' },
    { color: ROSE, label: 'Backscatter cones (θ > 90°), 90° detector equator, and b = d₀/2 ring' },
    { color: VIOLET, label: 'Forward-scattered axisymmetric beam cones (θ < 90°)' },
    { color: SLATE, label: 'Spherical detector shell (R = 240 fm) and beam axis' },
  ],
  explanation: 'An incoming cylindrical beam of alpha particles enters from the left along +x and scatters off a fixed gold nucleus (Z = 79) at the origin inside a 240 fm spherical detector shell. Every ray follows an exact repulsive Coulomb hyperbola whose semi-major axis is d₀/2. Rays inside the rose b = d₀/2 ring fold past the 90° equator into the rear hemisphere, while outer violet rays fan forward. The amber ray lies in the front scattering plane with cyan asymptotes meeting at (−d₀/2, b), its deflection arc θ, and its gold closest-approach segment r_min.',
  limitation: 'Non-relativistic point-charge Coulomb scattering with the gold nucleus held fixed at the origin (infinite-target-mass limit; finite ¹⁹⁷Au recoil shifts centre-of-mass energy by ~2%). Atomic electron screening is omitted, which only matters below ~1° for 5.5 MeV alphas, and strong-force nuclear contact is omitted (relevant once r_min drops near the ~9 fm touching radius above ~25 MeV).',
  readouts(params, fraction = START) {
    const state = scatteringState({ impact: params.impact, energy: params.energy }, fraction)
    const { orbit, particle } = state
    const regime = orbit.thetaDeg > 90.05 ? 'backscatter' : orbit.thetaDeg < 89.95 ? 'forward' : 'boundary'
    const phaseNote = Math.abs(state.fraction - 0.5) < 0.015 ? 'at periapsis' : state.fraction < 0.5 ? 'approaching' : 'receding'
    return [
      {
        label: 'Deflection angle θ and eccentricity e',
        value: `${orbit.thetaDeg.toFixed(1)}° (${regime}), e = ${orbit.eccentricity.toFixed(3)}`,
      },
      {
        label: 'Closest approach r_min and head-on d₀',
        value: `${orbit.rMin.toFixed(2)} fm (d₀ = ${orbit.d0.toFixed(2)} fm, b = ${orbit.b.toFixed(2)} fm)`,
      },
      {
        label: 'Cross-section dσ/dΩ (Au, Z = 79)',
        value: `${formatBarns(orbit.dSigmaDOmegaBarns)} (${formatFm2(orbit.dSigmaDOmegaFm2)}, σ>90° = ${orbit.backscatterSigmaBarns.toFixed(2)} b)`,
      },
      {
        label: 'Highlighted alpha at timeline',
        value: `r = ${particle.r.toFixed(2)} fm, v = ${particle.speedFraction.toFixed(3)} v∞ (${phaseNote})`,
      },
    ]
  },
  build(params, phase) {
    const fraction = Math.min(1, Math.max(0, phase / TAU))
    const state = scatteringState({ impact: params.impact, energy: params.energy }, fraction)
    const { orbit, particle, entryXY, exitXY } = state
    const showCones = params.cone >= 0.5

    const lines: SpatialLine[] = []
    const points: SpatialPoint[] = []
    const surfaces: SpatialSurface[] = [NUCLEUS_SURFACE, REAR_DOME_SURFACE]

    // 1. Spherical detector shell (R = 240 fm) and central beam axis.
    lines.push({ points: xyCircle(DETECTOR_RADIUS_FM, 64), color: SLATE, opacity: 0.34 })
    lines.push({
      points: Array.from({ length: 65 }, (_, i) => {
        const angle = (TAU * i) / 64
        return toWorld([DETECTOR_RADIUS_FM * Math.cos(angle), 0, DETECTOR_RADIUS_FM * Math.sin(angle)])
      }),
      color: SLATE,
      opacity: 0.24,
    })
    for (const deg of [30, 60, 120, 150]) {
      const rad = deg * DEG
      lines.push({
        points: yzCircle(DETECTOR_RADIUS_FM * Math.cos(rad), DETECTOR_RADIUS_FM * Math.sin(rad), 48),
        color: SLATE,
        opacity: 0.2,
      })
    }
    // Beam axis through the nucleus along x.
    lines.push({
      points: [toWorld([-DETECTOR_RADIUS_FM, 0, 0]), toWorld([DETECTOR_RADIUS_FM, 0, 0])],
      color: SLATE,
      opacity: 0.35,
    })

    // 2. 90° backscatter boundary equator on the detector sphere and critical b = d₀/2 target ring.
    lines.push({ points: yzCircle(0, DETECTOR_RADIUS_FM, 56), color: ROSE, opacity: 0.65 })
    const critX = -Math.sqrt(Math.max(1, DETECTOR_RADIUS_FM ** 2 - orbit.a ** 2))
    lines.push({ points: yzCircle(critX, orbit.a, 44), color: ROSE, opacity: 0.85 })

    // 3. Gold nucleus head-on turnaround ring (radius d₀ in the xy plane) and central point.
    lines.push({ points: xyCircle(orbit.d0, 48), color: GOLD, opacity: 0.42 })
    points.push({ position: [0, 0, 0], color: GOLD, size: 0.12 })

    // 4. Cylindrical bundle of incoming alpha rays fanning into axisymmetric hyperbolic cones.
    if (showCones) {
      const commonM = particle.M
      const raysPerRing = 6
      for (let ringIdx = 0; ringIdx < BEAM_RINGS_FM.length; ringIdx++) {
        const bFm = BEAM_RINGS_FM[ringIdx]
        const ringOrbit = orbitGeometry(bFm / orbit.d0, state.energyMeV)
        const ringColor = ringOrbit.isBackscatter ? ROSE : VIOLET
        const profileXY = sampleOrbitXY(ringOrbit, 36, DETECTOR_RADIUS_FM)
        const ringHMax = anomalyAtRadius(ringOrbit, DETECTOR_RADIUS_FM)
        const ringMMax = ringOrbit.eccentricity * Math.sinh(ringHMax) + ringHMax
        const clampedM = Math.min(ringMMax, Math.max(-ringMMax, commonM))
        const ringH = solveHyperbolicKepler(clampedM, ringOrbit.eccentricity)
        const ringParticle = orbitPointAtH(ringOrbit, ringH)

        // Entrance ring on the incoming detector cap and outgoing scattering cone ring on the detector.
        const inX = -Math.sqrt(Math.max(1, DETECTOR_RADIUS_FM ** 2 - bFm * bFm))
        lines.push({ points: yzCircle(inX, bFm, 36), color: ringColor, opacity: 0.36 })
        const exitX = DETECTOR_RADIUS_FM * Math.cos(ringOrbit.theta)
        const exitRho = DETECTOR_RADIUS_FM * Math.sin(ringOrbit.theta)
        lines.push({ points: yzCircle(exitX, exitRho, 36), color: ringColor, opacity: 0.45 })

        // Subtle translucent axisymmetric shell for one inner cone and one outer cone.
        if (ringIdx === 0 || ringIdx === 2) {
          const surfaceProfile = sampleOrbitXY(ringOrbit, 16, DETECTOR_RADIUS_FM)
          surfaces.push(revolvedConeSurface(surfaceProfile, ringColor, ringIdx === 0 ? 0.085 : 0.065, 20))
        }

        // Individual rays around the ring, staggered off φ = 0 so they never collide with the highlighted ray.
        for (let j = 0; j < raysPerRing; j++) {
          const phi = (TAU * (j + 0.5)) / raysPerRing
          lines.push({
            points: profileXY.map(xy => toWorld(revolveXY(xy, phi))),
            color: ringColor,
            opacity: ringOrbit.isBackscatter ? 0.58 : 0.42,
          })
          points.push({
            position: toWorld(revolveXY(ringParticle.xy, phi)),
            color: ringColor,
            size: 0.042,
          })
        }
      }
    }

    // 5. Highlighted ray asymptotes and deflection angle θ arc (cyan).
    const [cx, cy] = orbit.centre
    const inAsymStart: [number, number] = [-Math.sqrt(Math.max(1, DETECTOR_RADIUS_FM ** 2 - orbit.b ** 2)), orbit.b]
    const fwdExit = rayCircleExit(orbit.centre, [1, 0], DETECTOR_RADIUS_FM)
    const outExit = rayCircleExit(orbit.centre, orbit.outgoingDir, DETECTOR_RADIUS_FM)

    lines.push(...dashedSegment(toWorldXY(inAsymStart), toWorldXY(orbit.centre), CYAN, 0.72, 6))
    lines.push(...dashedSegment(toWorldXY(orbit.centre), toWorldXY(fwdExit), CYAN, 0.5, 6))
    lines.push(...dashedSegment(toWorldXY(orbit.centre), toWorldXY(outExit), CYAN, 0.85, 7))
    points.push({ position: toWorldXY(orbit.centre), color: CYAN, size: 0.055 })

    // Deflection angle θ arc at the asymptote intersection C = (−d₀/2, b).
    const centreDistWorld = Math.hypot(cx, cy) * FM_TO_WORLD
    const arcRadiusWorld = Math.min(0.42, Math.max(0.14, 0.52 * (DETECTOR_WORLD_RADIUS - centreDistWorld)))
    const arcSamples = 28
    const arcPts: Vec3[] = Array.from({ length: arcSamples + 1 }, (_, i) => {
      const ang = (orbit.theta * i) / arcSamples
      return [cx * FM_TO_WORLD + arcRadiusWorld * Math.cos(ang), cy * FM_TO_WORLD + arcRadiusWorld * Math.sin(ang), 0]
    })
    lines.push({ points: arcPts, color: CYAN, opacity: 0.95 })

    // 6. Highlighted trajectory, impact parameter b bracket, closest approach r_min, and animated alpha particle.
    const highlightedXY = sampleOrbitXY(orbit, 96, DETECTOR_RADIUS_FM)
    lines.push({ points: highlightedXY.map(toWorldXY), color: AMBER, opacity: 1 })
    // Impact parameter segment at beam entry from axis (y = 0) to y = b.
    lines.push({ points: [toWorldXY([inAsymStart[0], 0]), toWorldXY(inAsymStart)], color: AMBER, opacity: 0.78 })
    // Closest approach vector r_min from gold nucleus to periapsis vertex.
    lines.push({ points: [[0, 0, 0], toWorldXY(orbit.periapsis)], color: GOLD, opacity: 0.96 })
    points.push({ position: toWorldXY(orbit.periapsis), color: GOLD, size: 0.075 })

    // Live animated alpha particle and velocity arrow (length proportional to v/v_∞).
    const livePos = toWorldXY(particle.xy)
    points.push({ position: livePos, color: AMBER, size: 0.11 })
    const arrowLen = Math.min(0.42, Math.max(0.08, 0.38 * particle.speedFraction))
    const vNorm = Math.max(1e-6, particle.speedFraction)
    const tipCandidate: Vec3 = [
      livePos[0] + (particle.vDir[0] / vNorm) * arrowLen,
      livePos[1] + (particle.vDir[1] / vNorm) * arrowLen,
      0,
    ]
    const tipMag = Math.hypot(tipCandidate[0], tipCandidate[1])
    const tipWorld: Vec3 = tipMag <= DETECTOR_WORLD_RADIUS + 0.25
      ? tipCandidate
      : [tipCandidate[0] * ((DETECTOR_WORLD_RADIUS + 0.25) / tipMag), tipCandidate[1] * ((DETECTOR_WORLD_RADIUS + 0.25) / tipMag), 0]
    for (const seg of arrow(livePos, tipWorld, AMBER)) lines.push({ ...seg, opacity: 0.92 })

    // Entrance and detector-hit markers on the spherical shell for the highlighted ray.
    points.push({ position: toWorldXY(entryXY), color: AMBER, size: 0.05 })
    points.push({ position: toWorldXY(exitXY), color: CYAN, size: 0.065 })

    return { lines, surfaces, points }
  },
}

export const stills: SpatialStill[] = [
  { name: 'backscatter-cones', kind: 'scene', fraction: START, view: 'perspective' },
  { name: 'single-hyperbola-geometry', kind: 'scene', params: { impact: 0.45, energy: 5.5, cone: 0 }, fraction: 0.78, view: 'front' },
  { name: 'cross-section-plate', kind: 'plate', params: { impact: 0.45, energy: 5.5, cone: 1 }, fraction: START },
]
