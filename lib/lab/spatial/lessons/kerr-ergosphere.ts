import { KerrErgosphereDiagram } from '../../../../components/lab/spatial/diagrams/kerr-ergosphere'
import { TAU } from '../geometry'
import type { SpatialStill } from '../graduate-studies'
import {
  EXTREMAL_PENROSE_EFFICIENCY, boyerLindquistPoint, frameDraggingOmega,
  kerrState, staticLimitRadius,
  type KerrControls, type KerrState, type OrbitSense,
} from '../models/kerr-ergosphere'
import type { SpatialLesson, SpatialLine, SpatialPoint, SpatialSurface, Vec3 } from '../types'

const HORIZON = '#6366f1'
const AMBER = '#ffc46b'
const CYAN = '#55e6d0'
const ROSE = '#ff9ec4'
const WHITE = '#eff8ff'
const SKY = '#7dd3fc'
const GREY = '#9199ae'

/** World units per gravitational radius M (fits retrograde ISCO at 8.99M inside ±3.12). */
export const WORLD_SCALE = 0.338
/** Visual height and coordinate-time scale for the probe's local future light cone, in world units. */
const CONE_HEIGHT = 0.78
const START = 0.25

const signed = (value: number, digits: number) => `${value < 0 ? '−' : value > 0 ? '+' : ''}${Math.abs(value).toFixed(digits)}`

const asControls = (params: Record<string, number>): KerrControls => ({
  spin: params.spin,
  radius: params.radius,
  sense: (params.sense ?? 1) < 0 ? -1 : 1,
})

/**
 * Proper right-handed rotation from Boyer-Lindquist oblate Cartesian (X, Y, Z) with +Z spin axis
 * to Three.js world (x, y up, z): (X, Y, Z) ↦ s·(X, Z, −Y). Determinant is +s³ > 0, so prograde
 * rotation (+φ) runs anticlockwise when viewed from above the north pole (+y).
 */
export const blToWorld = ([x, y, z]: Vec3): Vec3 => [
  WORLD_SCALE * x,
  WORLD_SCALE * z,
  y === 0 ? 0 : -WORLD_SCALE * y,
]

type StaticShellCache = {
  ergoSurface: SpatialSurface
  ergoLines: SpatialLine[]
  horizonSurface: SpatialSurface
  horizonParallels: SpatialLine[]
  proRing: SpatialLine[]
  retroRing: SpatialLine[]
  axisLines: SpatialLine[]
  polarPoints: SpatialPoint[]
}

const shellCache = new Map<string, StaticShellCache>()

/** Closed axisymmetric Boyer-Lindquist shell r(θ) meshed with polar caps. */
function buildShell(
  radiusOf: (theta: number) => number,
  a: number,
  nTheta: number,
  nPhi: number,
  color: string,
  opacity: number,
): SpatialSurface {
  const north = blToWorld(boyerLindquistPoint(radiusOf(0), 0, 0, a))
  const south = blToWorld(boyerLindquistPoint(radiusOf(Math.PI), Math.PI, 0, a))
  const vertices: Vec3[] = [north]
  const indices: number[] = []
  const rings = nTheta - 1
  for (let i = 1; i <= rings; i++) {
    const theta = (Math.PI * i) / nTheta
    const r = radiusOf(theta)
    for (let j = 0; j < nPhi; j++) {
      const phi = (TAU * j) / nPhi
      vertices.push(blToWorld(boyerLindquistPoint(r, theta, phi, a)))
    }
  }
  const southIdx = vertices.length
  vertices.push(south)

  for (let j = 0; j < nPhi; j++) {
    const next = (j + 1) % nPhi
    indices.push(0, 1 + j, 1 + next)
  }
  for (let i = 0; i < rings - 1; i++) {
    const rowA = 1 + i * nPhi
    const rowB = 1 + (i + 1) * nPhi
    for (let j = 0; j < nPhi; j++) {
      const next = (j + 1) % nPhi
      indices.push(rowA + j, rowB + j, rowA + next, rowA + next, rowB + j, rowB + next)
    }
  }
  const lastRow = 1 + (rings - 1) * nPhi
  for (let j = 0; j < nPhi; j++) {
    const next = (j + 1) % nPhi
    indices.push(lastRow + j, southIdx, lastRow + next)
  }
  return { vertices, indices, color, opacity }
}

/** Equatorial circle at Boyer-Lindquist radius r with 4 subtle cardinal ticks. */
function equatorialRing(r: number, a: number, color: string, opacity: number, segments: number): SpatialLine[] {
  const rho = Math.sqrt(r * r + a * a)
  const ring = Array.from({ length: segments + 1 }, (_, i) => {
    const phi = (TAU * i) / segments
    return blToWorld([rho * Math.cos(phi), rho * Math.sin(phi), 0])
  })
  const tickHalf = Math.min(0.18, Math.max(0.11, rho * 0.03))
  const ticks: SpatialLine[] = [0, Math.PI / 2, Math.PI, 1.5 * Math.PI].map(phi => ({
    points: [
      blToWorld([(rho - tickHalf) * Math.cos(phi), (rho - tickHalf) * Math.sin(phi), 0]),
      blToWorld([(rho + tickHalf) * Math.cos(phi), (rho + tickHalf) * Math.sin(phi), 0]),
    ],
    color,
    opacity: Math.min(1, opacity * 0.72),
  }))
  return [{ points: ring, color, opacity }, ...ticks]
}

function buildStaticShells(state: KerrState): StaticShellCache {
  const a = state.controls.spin
  const sense = state.controls.sense
  const rPlus = state.rPlus

  const horizonSurface = buildShell(() => rPlus, a, 16, 28, HORIZON, 0.34)
  const ergoSurface = buildShell(theta => staticLimitRadius(theta, a), a, 22, 32, AMBER, 0.14)

  const horizonParallels: SpatialLine[] = [Math.PI / 4, Math.PI / 2, (3 * Math.PI) / 4].map(theta => ({
    points: Array.from({ length: 49 }, (_, j) => blToWorld(boyerLindquistPoint(rPlus, theta, (TAU * j) / 48, a))),
    color: HORIZON,
    opacity: theta === Math.PI / 2 ? 0.92 : 0.56,
  }))

  const ergoLines: SpatialLine[] = []
  for (let k = 0; k < 8; k++) {
    const phi = (TAU * k) / 8
    const pts = Array.from({ length: 33 }, (_, i) => {
      const theta = (Math.PI * i) / 32
      return blToWorld(boyerLindquistPoint(staticLimitRadius(theta, a), theta, phi, a))
    })
    ergoLines.push({ points: pts, color: AMBER, opacity: k % 2 === 0 ? 0.68 : 0.34 })
  }
  for (const theta of [Math.PI * 0.32, Math.PI / 2, Math.PI * 0.68]) {
    const rErg = staticLimitRadius(theta, a)
    const pts = Array.from({ length: 65 }, (_, j) => blToWorld(boyerLindquistPoint(rErg, theta, (TAU * j) / 64, a)))
    ergoLines.push({ points: pts, color: AMBER, opacity: theta === Math.PI / 2 ? 0.95 : 0.38 })
  }

  const proRing = equatorialRing(state.rIscoPro, a, CYAN, sense === 1 ? 1.0 : 0.52, 72)
  const retroRing = equatorialRing(state.rIscoRetro, a, ROSE, sense === -1 ? 1.0 : 0.52, 96)

  // Spin axis + small prograde spin-sense arc near the north pole.
  const axisLines: SpatialLine[] = [
    { points: [blToWorld([0, 0, -3.1]), blToWorld([0, 0, 3.1])], color: GREY, opacity: 0.68 },
  ]
  const spinArcR = 0.56
  const spinArcZ = 2.65
  const arcPts = Array.from({ length: 21 }, (_, i) => {
    const phi = -0.35 + (1.65 * Math.PI * i) / 20
    return blToWorld([spinArcR * Math.cos(phi), spinArcR * Math.sin(phi), spinArcZ])
  })
  axisLines.push({ points: arcPts, color: GREY, opacity: a > 0.005 ? 0.80 : 0.35 })
  if (a > 0.005) {
    const endPhi = -0.35 + 1.65 * Math.PI
    const tip = blToWorld([spinArcR * Math.cos(endPhi), spinArcR * Math.sin(endPhi), spinArcZ])
    const tPhi = [-Math.sin(endPhi), Math.cos(endPhi)]
    const rHat = [Math.cos(endPhi), Math.sin(endPhi)]
    const back = 0.22
    const wing = 0.11
    const aWing = blToWorld([
      spinArcR * rHat[0] - back * tPhi[0] + wing * rHat[0],
      spinArcR * rHat[1] - back * tPhi[1] + wing * rHat[1],
      spinArcZ,
    ])
    const bWing = blToWorld([
      spinArcR * rHat[0] - back * tPhi[0] - wing * rHat[0],
      spinArcR * rHat[1] - back * tPhi[1] - wing * rHat[1],
      spinArcZ,
    ])
    axisLines.push({ points: [aWing, tip, bWing], color: GREY, opacity: 0.85 })
  }

  const polarPoints: SpatialPoint[] = [
    { position: blToWorld([0, 0, rPlus]), color: GREY, size: 0.05 },
    { position: blToWorld([0, 0, -rPlus]), color: GREY, size: 0.05 },
  ]

  return { ergoSurface, ergoLines, horizonSurface, horizonParallels, proRing, retroRing, axisLines, polarPoints }
}

function staticShellsFor(state: KerrState): StaticShellCache {
  const key = `${state.controls.spin}|${state.controls.sense}`
  const hit = shellCache.get(key)
  if (hit) return hit
  const built = buildStaticShells(state)
  if (shellCache.size >= 24) shellCache.delete(shellCache.keys().next().value as string)
  shellCache.set(key, built)
  return built
}

/** Build the tipped local future light cone anchored at the equatorial probe. */
function buildLightCone(
  state: KerrState,
  probeBl: Vec3,
  phi: number,
): { surface: SpatialSurface; lines: SpatialLine[] } {
  const { probe } = state
  const apexWorld = blToWorld(probeBl)
  const rHatX = Math.cos(phi)
  const rHatY = Math.sin(phi)
  const phiHatX = -Math.sin(phi)
  const phiHatY = Math.cos(phi)

  // Local equatorial null displacements over visual coordinate time Δt = CONE_HEIGHT (in world units).
  let rShift = 0
  let rHalf = 0.06
  let phiShift = 0
  let phiHalf = 0.06

  if (probe.insideHorizon) {
    // Inside r_+, future null rays tip strictly inward toward r = 0.
    rShift = -0.26
    rHalf = 0.055
    phiShift = CONE_HEIGHT * probe.r * state.omegaH * 0.45
    phiHalf = 0.055
  } else {
    rHalf = CONE_HEIGHT * probe.radialNullSpeed
    phiShift = CONE_HEIGHT * probe.r * probe.omega
    phiHalf = CONE_HEIGHT * probe.r * probe.deltaOmega
  }

  const nRim = 32
  const rimWorld: Vec3[] = []
  for (let i = 0; i < nRim; i++) {
    const psi = (TAU * i) / nRim
    const drW = rShift + rHalf * Math.cos(psi)
    const dPhiW = phiShift + phiHalf * Math.sin(psi)
    const dx = drW * rHatX + dPhiW * phiHatX
    const dy = drW * rHatY + dPhiW * phiHatY
    rimWorld.push([apexWorld[0] + dx, apexWorld[1] + CONE_HEIGHT, apexWorld[2] - dy])
  }

  const vertices: Vec3[] = [apexWorld, ...rimWorld]
  const indices: number[] = []
  for (let i = 0; i < nRim; i++) {
    indices.push(0, 1 + i, 1 + ((i + 1) % nRim))
  }

  const centerDx = rShift * rHatX + phiShift * phiHatX
  const centerDy = rShift * rHatY + phiShift * phiHatY
  const centreTop: Vec3 = [apexWorld[0] + centerDx, apexWorld[1] + CONE_HEIGHT, apexWorld[2] - centerDy]

  const lines: SpatialLine[] = [
    { points: [...rimWorld, rimWorld[0]], color: WHITE, opacity: 0.96 },
    { points: [apexWorld, centreTop], color: WHITE, opacity: 0.72 },
  ]
  for (let k = 0; k < 8; k++) {
    const rimPt = rimWorld[(k * nRim) / 8]
    lines.push({ points: [apexWorld, rimPt], color: WHITE, opacity: k % 2 === 0 ? 0.82 : 0.46 })
  }

  return {
    surface: { vertices, indices, color: WHITE, opacity: 0.14 },
    lines,
  }
}

/** Add an orbiting geodesic marker and trailing wake arc on an equatorial ISCO circle. */
function iscoOrbitMarker(
  r: number,
  a: number,
  omega: number,
  timeM: number,
  color: string,
  active: boolean,
  lines: SpatialLine[],
  points: SpatialPoint[],
) {
  const rho = Math.sqrt(r * r + a * a)
  const phi0 = omega >= 0 ? Math.PI * 0.62 : Math.PI * 0.85
  const phiNow = phi0 + omega * timeM
  const pos = blToWorld([rho * Math.cos(phiNow), rho * Math.sin(phiNow), 0])
  points.push({ position: pos, color, size: active ? 0.08 : 0.048 })
  if (active && Math.abs(omega * timeM) > 1e-4) {
    const span = Math.sign(omega) * Math.min(Math.abs(omega * timeM), 1.35)
    const wake = Array.from({ length: 21 }, (_, i) => {
      const phi = phiNow - (span * i) / 20
      return blToWorld([rho * Math.cos(phi), rho * Math.sin(phi), 0])
    })
    lines.push({ points: wake, color, opacity: 0.95 })
  }
}

export const lesson: SpatialLesson = {
  slug: 'kerr-ergosphere',
  blogSlug: 'why-you-cannot-stand-still-outside-a-spinning-black-hole',
  title: 'Kerr ergosphere and frame dragging',
  category: 'cosmology',
  description: 'Spin up a black hole, separate its static limit from its event horizon, and measure how much rotational mass Penrose extraction can mine.',
  accent: HORIZON,
  diagram: KerrErgosphereDiagram,
  cameraDistance: 8.4,
  inspectionStart: START,
  timelineLabel: 'Animation timeline · Boyer-Lindquist coordinate time t (0 to 30 M) of ZAMO frame dragging',
  defaults: { spin: 0.9, radius: 1.75, sense: 1 },
  controls: [
    { key: 'spin', label: 'Dimensionless spin a/M', min: 0, max: 0.995, step: 0.005 },
    { key: 'radius', label: 'Equatorial probe radius r/M', min: 1.5, max: 6.0, step: 0.05, unit: 'M' },
    {
      key: 'sense',
      label: 'ISCO orbit sense',
      min: -1,
      max: 1,
      step: 2,
      choices: [
        { label: 'Prograde', value: 1 },
        { label: 'Retrograde', value: -1 },
      ],
    },
  ],
  presets: [
    { label: 'Fast spin inside ergosphere', params: { spin: 0.9, radius: 1.75, sense: 1 } },
    { label: 'Schwarzschild limit (a = 0)', params: { spin: 0, radius: 2.5, sense: 1 } },
    { label: 'Near-extremal (ISCO inside ergosphere)', params: { spin: 0.995, radius: 1.75, sense: 1 } },
    { label: 'Retrograde outside ergosphere', params: { spin: 0.9, radius: 3.5, sense: -1 } },
  ],
  stops: [
    { label: 'Start (t = 0 M)', fraction: 0 },
    { label: 'Quarter cycle (t = 7.5 M)', fraction: START },
    { label: 'Half cycle (t = 15 M)', fraction: 0.5 },
    { label: 'Full cycle (t = 30 M)', fraction: 1 },
  ],
  legend: [
    { color: HORIZON, label: 'Oblate event horizon r_+ rotating rigidly at Ω_H' },
    { color: AMBER, label: 'Pumpkin-shaped ergosphere r_erg(θ), 2M at equator' },
    { color: CYAN, label: 'Prograde ISCO circle r_ISCO,pro and corotating particle' },
    { color: ROSE, label: 'Retrograde ISCO circle r_ISCO,retro and counter-rotating particle' },
    { color: WHITE, label: 'ZAMO probe orbiting at ω(r) with tipped future light cone' },
    { color: SKY, label: 'Vertical static worldline (φ = const) and sheared frame-dragging spokes' },
    { color: GREY, label: 'Black-hole spin axis and north/south polar contact points' },
  ],
  explanation: 'The indigo shell is the oblate Kerr event horizon r_+, enclosed by the amber ergosphere r_erg(θ) that touches the horizon at the poles and bulges to 2M at the equator. Inside that amber shell, g_tt turns positive and spacetime itself is dragged forward so fast that the white future light cone of the equatorial probe tips completely past the sky-blue vertical static worldline (φ = const). Scrub the timeline to watch the probe drift at the ZAMO speed ω(r) while the sky-blue equatorial spokes shear around the spinning horizon. Compare the tight cyan prograde ISCO against the wide rose retrograde ISCO, and push spin to 0.995 to watch the prograde ISCO plunge inside the ergosphere.',
  limitation: 'Geometry and kinematics are exact for a stationary vacuum Kerr black hole in Boyer-Lindquist coordinates (G = c = M = 1), drawn in oblate spheroidal spatial coordinates without gravitational lensing of background light rays. The local light cone depicts exact equatorial coordinate null speeds (dr/dt, r dφ/dt) over a fixed visual Δt so its tilt past the static worldline stays legible; it is a local tangent-space glyph rather than a globally ray-traced null surface. Real astrophysical accretion discs face radiation drag and Thorne’s spin ceiling near a/M ≈ 0.998.',
  readouts(params, fraction = START) {
    const state = kerrState(asControls(params), fraction)
    const senseLabel = state.controls.sense === 1 ? 'prograde' : 'retrograde'
    const driftDeg = (state.probe.zamoDriftRad * 180) / Math.PI
    const probeValue = state.probe.insideHorizon
      ? `g_tt = ${signed(state.probe.metric.gtt, 3)} · inside horizon r_+ (${state.rPlus.toFixed(3)} M)`
      : `g_tt = ${signed(state.probe.metric.gtt, 3)} · ω = ${state.probe.omega.toFixed(3)} M⁻¹ · Ω_min = ${signed(state.probe.omegaMin, 3)}`
    return [
      {
        label: 'Horizon r_+ · equatorial r_erg',
        value: `${state.rPlus.toFixed(3)} M · ${state.rErgEquator.toFixed(3)} M (Ω_H = ${state.omegaH.toFixed(3)} M⁻¹)`,
      },
      {
        label: `ISCO (${senseLabel} active)`,
        value: `${state.activeIsco.radius.toFixed(2)} M (pro ${state.rIscoPro.toFixed(2)} · retro ${state.rIscoRetro.toFixed(2)} M)`,
      },
      {
        label: `ZAMO probe r = ${state.probe.r.toFixed(2)} M · Δφ = ${driftDeg.toFixed(0)}° (t = ${state.timeM.toFixed(1)} M)`,
        value: probeValue,
      },
      {
        label: 'Irreducible mass M_irr · Penrose max η',
        value: `${state.mIrr.toFixed(3)} M · ${(state.etaPenrose * 100).toFixed(2)}% (limit ${(EXTREMAL_PENROSE_EFFICIENCY * 100).toFixed(2)}%)`,
      },
    ]
  },
  build(params, phase) {
    const fraction = Math.min(1, Math.max(0, phase / TAU))
    const state = kerrState(asControls(params), fraction)
    const a = state.controls.spin
    const sense: OrbitSense = state.controls.sense
    const t = state.timeM
    const shells = staticShellsFor(state)

    const lines: SpatialLine[] = [
      ...shells.horizonParallels,
      ...shells.ergoLines,
      ...shells.proRing,
      ...shells.retroRing,
      ...shells.axisLines,
    ]
    const surfaces: SpatialSurface[] = [shells.horizonSurface, shells.ergoSurface]
    const points: SpatialPoint[] = [...shells.polarPoints]

    // Rotating meridian ribs on the event horizon spinning rigidly at Ω_H.
    const phiH = state.omegaH * t
    for (let k = 0; k < 8; k++) {
      const phi = phiH + (TAU * k) / 8
      const pts = Array.from({ length: 25 }, (_, i) => {
        const theta = (Math.PI * i) / 24
        return blToWorld(boyerLindquistPoint(state.rPlus, theta, phi, a))
      })
      lines.push({ points: pts, color: HORIZON, opacity: k % 2 === 0 ? 0.85 : 0.45 })
    }

    // Sheared equatorial frame-dragging spokes: straight at t = 0, twisted by ω(r, π/2)·t.
    const rStart = state.rPlus + 0.03
    const rEnd = state.rIscoRetro
    for (let k = 0; k < 6; k++) {
      const basePhi = (TAU * k) / 6
      const spoke = Array.from({ length: 28 }, (_, i) => {
        const u = i / 27
        // Cluster points closer to the horizon where ω(r) shears steeply.
        const r = rStart + (rEnd - rStart) * u * u
        const phi = basePhi + frameDraggingOmega(r, Math.PI / 2, a) * t
        return blToWorld(boyerLindquistPoint(r, Math.PI / 2, phi, a))
      })
      lines.push({ points: spoke, color: SKY, opacity: 0.36 })
    }

    // Prograde and retrograde ISCO geodesic particles.
    iscoOrbitMarker(state.rIscoPro, a, state.progradeIsco.omega, t, CYAN, sense === 1, lines, points)
    iscoOrbitMarker(state.rIscoRetro, a, state.retrogradeIsco.omega, t, ROSE, sense === -1, lines, points)

    // Probe equatorial reference track, ZAMO drift wake, vertical static worldline, and tipped light cone.
    const probeR = state.probe.r
    const probeRho = Math.sqrt(probeR * probeR + a * a)
    const probeTrack = Array.from({ length: 65 }, (_, i) => {
      const phi = (TAU * i) / 64
      return blToWorld([probeRho * Math.cos(phi), probeRho * Math.sin(phi), 0])
    })
    lines.push({ points: probeTrack, color: WHITE, opacity: 0.30 })

    const probePhi = state.probe.zamoPhi
    if (state.probe.zamoDriftRad > 1e-4) {
      const wakeSpan = Math.min(state.probe.zamoDriftRad, TAU * 0.75)
      const wakePts = Array.from({ length: 29 }, (_, i) => {
        const phi = probePhi - (wakeSpan * i) / 28
        return blToWorld([probeRho * Math.cos(phi), probeRho * Math.sin(phi), 0])
      })
      lines.push({ points: wakePts, color: WHITE, opacity: 0.90 })
    }

    const probeBl: Vec3 = [probeRho * Math.cos(probePhi), probeRho * Math.sin(probePhi), 0]
    const probeWorld = blToWorld(probeBl)
    points.push({ position: probeWorld, color: WHITE, size: 0.092 })

    // Vertical static worldline (φ = const, r = const) in SKY alongside the tipped WHITE future light cone.
    const staticTop: Vec3 = [probeWorld[0], probeWorld[1] + CONE_HEIGHT, probeWorld[2]]
    lines.push({ points: [probeWorld, staticTop], color: SKY, opacity: 0.98 })
    points.push({ position: staticTop, color: SKY, size: 0.05 })

    const cone = buildLightCone(state, probeBl, probePhi)
    surfaces.push(cone.surface)
    lines.push(...cone.lines)

    return { lines, surfaces, points }
  },
}

export const stills: SpatialStill[] = [
  { name: 'kerr-ergosphere-entry', kind: 'scene', fraction: START, view: 'perspective' },
  { name: 'near-extremal-isco-inside', kind: 'scene', params: { spin: 0.995, radius: 1.75, sense: 1 }, fraction: START, view: 'perspective' },
  { name: 'meridian-penrose-plate', kind: 'plate', params: { spin: 0.9, radius: 1.75, sense: 1 }, fraction: START },
]
