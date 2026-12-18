import { BesselDrumModesDiagram } from '../../../../components/lab/spatial/diagrams/bessel-drum-modes'
import { TAU } from '../geometry'
import type { SpatialStill } from '../graduate-studies'
import {
  DRUMHEAD,
  MIX_MAX,
  M_MAX,
  N_MAX,
  drumState,
  modeSubscript,
  radialProfile,
  type DrumState,
} from '../models/bessel-drum-modes'
import type { SpatialLesson, SpatialLine, SpatialPoint, SpatialSurface, Vec3 } from '../types'

const UP = '#b16cea'
const DOWN = '#ff9f43'
const NODE = '#f4f8ff'
const STRING = '#55e6d0'
const REF = '#8fa3bf'

/** World units per rim radius a. */
export const RIM_WORLD = 2.4
/** World units per unit of peak displacement. Drawn hugely exaggerated: a real head moves millimetres. */
export const HEIGHT_WORLD = 0.8
/** Height of the membrane's rest plane, lifted so drum and string together sit around the origin. */
export const REST_Y = 0.6
/** The comparison string runs along x in front of and below the drum. */
export const STRING_Z = 2.75
export const STRING_Y = -0.9
export const STRING_HEIGHT = 0.38
const START = 0.25

/**
 * Orientation: right-handed with +y up. The membrane rests in the horizontal plane y = REST_Y, centred
 * on the y axis, and its displacement is along +y. The polar angle θ is measured from +x and increases
 * anticlockwise seen from above, so membrane coordinates (ρ cos θ, ρ sin θ, u) map to world
 * (x, y, z) = (R ρ cos θ, REST_Y + H u, −R ρ sin θ), a proper rotation followed by a lift.
 */
export const toWorld = (rho: number, theta: number, u: number): Vec3 =>
  [RIM_WORLD * rho * Math.cos(theta), REST_Y + HEIGHT_WORLD * u, -RIM_WORLD * rho * Math.sin(theta)]

/** Point on the comparison string at s ∈ [0, 1] with displacement y in units of its peak. */
export const stringPoint = (s: number, y: number): Vec3 =>
  [RIM_WORLD * (2 * s - 1), STRING_Y + STRING_HEIGHT * y, STRING_Z]

/** 96 steps of 3.75° put every nodal diameter for m ≤ 4 on a mesh edge. */
const ANGLE_STEPS = 96
const UNIFORM_RINGS = 18
const RIB_SAMPLES = 96
const SPOKE_SAMPLES = 40
const DIAMETER_SAMPLES = 64
const STRING_SAMPLES = 96

type ModeMesh = {
  /** Unit-disc position (ρ, θ) and the two unit-peak mode shapes at every vertex; vertex 0 is the centre. */
  rho: number[]
  theta: number[]
  selected: number[]
  fundamental: number[]
  triangles: number[]
  /** The two mode shapes at each triangle's centroid, which decide the side it is coloured as. */
  centroidSelected: number[]
  centroidFundamental: number[]
  /** Deformed rings and spokes that carry the shape in the projected view. */
  ribRadii: number[]
  spokeAngles: number[]
  /** Radial profiles [selected, fundamental] sampled once per mode: on each rib, along a spoke, along the x diameter, at the antinode. */
  ribProfile: [number, number][]
  spokeProfile: [number, number][]
  diameterProfile: [number, number][]
  antinodeProfile: [number, number]
}

const meshCache = new Map<string, ModeMesh>()

function modeMesh(state: DrumState): ModeMesh {
  const key = `${state.m}|${state.n}`
  const hit = meshCache.get(key)
  if (hit) return hit
  const { m, n, nodalRadii } = state

  // Ring radii: a uniform set with the nodal circles spliced in, so the colour boundary sits on a ring.
  const rings: number[] = []
  for (let i = 1; i <= UNIFORM_RINGS; i++) {
    const value = i / UNIFORM_RINGS
    if (!nodalRadii.some(node => Math.abs(node - value) < 0.03)) rings.push(value)
  }
  rings.push(...nodalRadii)
  rings.sort((a, b) => a - b)

  const rho = [0], theta = [0], selected = [radialProfile(m, n, 0)], fundamental = [radialProfile(0, 1, 0)]
  for (const ring of rings) {
    const sel = radialProfile(m, n, ring)
    const fund = radialProfile(0, 1, ring)
    for (let j = 0; j < ANGLE_STEPS; j++) {
      const angle = (TAU * j) / ANGLE_STEPS
      rho.push(ring); theta.push(angle)
      selected.push(sel * Math.cos(m * angle)); fundamental.push(fund)
    }
  }
  const triangles: number[] = []
  for (let j = 0; j < ANGLE_STEPS; j++) triangles.push(0, 1 + j, 1 + ((j + 1) % ANGLE_STEPS))
  for (let i = 0; i < rings.length - 1; i++) {
    for (let j = 0; j < ANGLE_STEPS; j++) {
      const next = (j + 1) % ANGLE_STEPS
      const a = 1 + i * ANGLE_STEPS + j, b = 1 + i * ANGLE_STEPS + next
      const c = 1 + (i + 1) * ANGLE_STEPS + j, d = 1 + (i + 1) * ANGLE_STEPS + next
      triangles.push(a, c, b, b, c, d)
    }
  }

  // A triangle is coloured by the mode shapes at its centroid, which is never on a node of both.
  const centroidSelected: number[] = [], centroidFundamental: number[] = []
  for (let t = 0; t < triangles.length; t += 3) {
    let x = 0, y = 0
    for (let k = 0; k < 3; k++) {
      const v = triangles[t + k]
      x += (rho[v] * Math.cos(theta[v])) / 3
      y += (rho[v] * Math.sin(theta[v])) / 3
    }
    const r = Math.hypot(x, y)
    centroidSelected.push(radialProfile(m, n, r) * Math.cos(m * Math.atan2(y, x)))
    centroidFundamental.push(radialProfile(0, 1, r))
  }

  // Ribs sit inside each band between nodal circles, never on one.
  const edges = [0, ...nodalRadii, 1]
  const ribRadii: number[] = []
  for (let b = 0; b < edges.length - 1; b++) {
    const width = edges[b + 1] - edges[b]
    const count = width > 0.7 ? 3 : width > 0.35 ? 2 : 1
    for (let s = 1; s <= count; s++) ribRadii.push(edges[b] + (width * s) / (count + 1))
  }
  // Spokes through the antinode directions kπ/m; the two lowest orders get a few more to carry the shape.
  // The x diameter (θ = 0 and π) is drawn separately, at full strength.
  const spokeAngles = (m === 0
    ? Array.from({ length: 8 }, (_, k) => (TAU * k) / 8)
    : m === 1
      ? Array.from({ length: 8 }, (_, k) => (Math.PI * k) / 4).filter(angle => Math.abs(Math.cos(angle)) > 1e-9)
      : Array.from({ length: 2 * m }, (_, k) => (Math.PI * k) / m)
  ).filter(angle => Math.abs(Math.sin(angle)) > 1e-9)

  const both = (value: number): [number, number] => [radialProfile(m, n, value), radialProfile(0, 1, value)]
  const built: ModeMesh = {
    rho, theta, selected, fundamental, triangles, centroidSelected, centroidFundamental, ribRadii, spokeAngles,
    ribProfile: ribRadii.map(both),
    spokeProfile: Array.from({ length: SPOKE_SAMPLES + 1 }, (_, i) => both(i / SPOKE_SAMPLES)),
    diameterProfile: Array.from({ length: DIAMETER_SAMPLES + 1 }, (_, i) => both(Math.abs((2 * i) / DIAMETER_SAMPLES - 1))),
    antinodeProfile: both(state.antinodeRho),
  }
  meshCache.set(key, built)
  return built
}

/** Cut a polyline wherever its displacement changes sign, colouring each piece by the side it is on. */
function splitBySign(points: Vec3[], values: number[], opacity: number): SpatialLine[] {
  const lines: SpatialLine[] = []
  const sideOf = (value: number) => (Math.abs(value) > 1e-12 ? Math.sign(value) : 0)
  let current: Vec3[] = [points[0]]
  let side = sideOf(values[0])
  const flush = () => {
    if (current.length >= 2) lines.push({ points: current, color: side >= 0 ? UP : DOWN, opacity })
  }
  for (let i = 1; i < points.length; i++) {
    const next = sideOf(values[i])
    if (next !== 0 && side !== 0 && next !== side) {
      // Cut at the sample that sits on the rest plane, or interpolate the crossing between two samples.
      const a = values[i - 1]
      let cut = points[i - 1]
      if (sideOf(a) !== 0) {
        const t = a / (a - values[i])
        const p0 = points[i - 1], p1 = points[i]
        cut = [p0[0] + (p1[0] - p0[0]) * t, p0[1] + (p1[1] - p0[1]) * t, p0[2] + (p1[2] - p0[2]) * t]
        current.push(cut)
      }
      flush()
      current = [cut]
      side = next
    } else if (side === 0) side = next
    current.push(points[i])
  }
  flush()
  return lines
}

/** Dashes along a polyline: every other pair of neighbouring samples. */
function dashed(points: Vec3[], color: string, opacity: number): SpatialLine[] {
  const lines: SpatialLine[] = []
  for (let i = 0; i + 1 < points.length; i += 2) lines.push({ points: [points[i], points[i + 1]], color, opacity })
  return lines
}

/** Circle of radius ρ lying in the rest plane. */
const circle = (rho: number, segments = 72): Vec3[] =>
  Array.from({ length: segments + 1 }, (_, i) => toWorld(rho, (TAU * i) / segments, 0))

const signedCents = (state: DrumState) => state.isFundamental
  ? 'the fundamental itself'
  : `${Math.abs(state.mistuningCents).toFixed(1)} cents ${state.mistuningCents < 0 ? 'below' : 'above'} ${state.harmonic}`

export const lesson: SpatialLesson = {
  slug: 'bessel-drum-modes',
  blogSlug: 'a-drum-cannot-play-a-harmonic-series',
  title: 'Bessel modes of a drumhead',
  description: 'Pick a mode of an ideal circular drumhead, count its nodal circles and diameters, and watch its overtone fall out of step with the fundamental at 1.593 times the frequency.',
  category: 'physics',
  accent: UP,
  diagram: BesselDrumModesDiagram,
  cameraDistance: 9,
  inspectionStart: START,
  timelineLabel: 'Animation timeline · four periods of the (0, 1) fundamental, starting at release',
  defaults: { m: 1, n: 1, mix: 0 },
  controls: [
    { key: 'm', label: 'Nodal diameters m', min: 0, max: M_MAX, step: 1 },
    { key: 'n', label: 'Nodal circles n (counting the rim)', min: 1, max: N_MAX, step: 1 },
    { key: 'mix', label: 'Share of the (0, 1) fundamental mixed in', min: 0, max: MIX_MAX, step: 0.05 },
  ],
  presets: [
    { label: '(1, 1) one diameter', params: { m: 1, n: 1, mix: 0 } },
    { label: '(0, 1) fundamental', params: { m: 0, n: 1, mix: 0 } },
    { label: '(2, 1) two diameters', params: { m: 2, n: 1, mix: 0 } },
    { label: '(0, 2) one inner circle', params: { m: 0, n: 2, mix: 0 } },
  ],
  stops: [
    { label: 'Release', fraction: 0 },
    { label: 'After 1 period', fraction: START },
    { label: 'After 2 periods', fraction: 0.5 },
    { label: 'After 3 periods', fraction: 0.75 },
  ],
  legend: [
    { color: UP, label: 'Membrane above its rest plane' },
    { color: DOWN, label: 'Membrane below its rest plane' },
    { color: NODE, label: 'Nodal circles and diameters of the selected (m, n) mode' },
    { color: STRING, label: 'Ideal string carrying the nearest harmonic' },
    { color: REF, label: 'Clamped rim, and both shapes at release (dashed)' },
  ],
  explanation: 'The surface is an ideal circular membrane vibrating in mode (m, n): J_m(j_mn r/a) cos(mθ), released from rest at full displacement. White lines mark where that mode never moves: m diameters and n − 1 circles inside the clamped rim. The timeline counts periods of the (0, 1) fundamental. At each whole period the cyan string, whose partial is an exact integer multiple, lies back on its dashed starting shape, while the drum mode is caught part-way through a cycle because its frequency is a ratio of Bessel zeros. Mix the fundamental into (1, 1) and the head is back in its release shape at none of the later stops.',
  limitation: 'An ideal membrane only: uniform tension, no bending stiffness, no air and no damping, with small slopes so the equation stays linear. Displacement is drawn hugely exaggerated. A real kettledrum departs from these ratios mainly through the air it has to move, which is why timpani can sound pitched. The frequencies in hertz are for one illustrative head (a = 0.33 m, T = 4000 N/m, σ = 0.26 kg/m²), not a measured instrument.',
  readouts(params, fraction = START) {
    const state = drumState({ m: params.m, n: params.n, mix: params.mix }, fraction)
    const sub = modeSubscript(state.m, state.n)
    const diameters = `${state.m} nodal diameter${state.m === 1 ? '' : 's'}`
    const circles = `${state.n - 1} inner circle${state.n === 2 ? '' : 's'}`
    return [
      {
        label: 'Selected mode and its Bessel zero',
        value: `(${state.m}, ${state.n}): j${sub} = ${state.zero.toFixed(4)}, ${diameters}, ${circles}`,
      },
      {
        label: 'Frequency against the nearest harmonic',
        value: `f${sub}/f₀₁ = ${state.ratio.toFixed(4)}, ${signedCents(state)}`,
      },
      {
        label: `Worked drumhead (a = ${DRUMHEAD.radius} m, T = ${DRUMHEAD.tension} N/m, σ = ${DRUMHEAD.arealDensity} kg/m²)`,
        value: state.isFundamental
          ? `f₀₁ = ${state.f01Hz.toFixed(2)} Hz (c = ${state.waveSpeed.toFixed(2)} m/s)`
          : `f₀₁ = ${state.f01Hz.toFixed(2)} Hz, f${sub} = ${state.fmnHz.toFixed(2)} Hz (c = ${state.waveSpeed.toFixed(2)} m/s)`,
      },
      {
        label: 'Cycles completed since release',
        value: `t = ${state.tau.toFixed(2)} T₀₁: drum ${state.drumCycles.toFixed(3)} (phase ${state.drumPhaseDeg.toFixed(1)}°), string ${state.stringCycles.toFixed(3)} (phase ${state.stringPhaseDeg.toFixed(1)}°)`,
      },
    ]
  },
  build(params, phase) {
    const state = drumState({ m: params.m, n: params.n, mix: params.mix }, phase / TAU)
    const mesh = modeMesh(state)
    const { m } = state
    // Amplitudes of the two mode shapes now, and at release (both cosines equal to one).
    const aSel = state.weightSelected * state.cosSelected
    const aFund = state.weightFundamental * state.cosFundamental
    const gSel = state.weightSelected
    const gFund = state.weightFundamental
    // Displacement from a cached radial profile pair [selected, fundamental] at polar angle θ.
    const now = ([sel, fund]: [number, number], theta: number) => aSel * sel * Math.cos(m * theta) + aFund * fund
    const atRelease = ([sel, fund]: [number, number], theta: number) => gSel * sel * Math.cos(m * theta) + gFund * fund

    const lines: SpatialLine[] = []
    const points: SpatialPoint[] = []

    // 1. The membrane, split into the part above and the part below the rest plane.
    const count = mesh.rho.length
    const heights = new Array<number>(count)
    const vertices = new Array<Vec3>(count)
    for (let v = 0; v < count; v++) {
      const u = aSel * mesh.selected[v] + aFund * mesh.fundamental[v]
      heights[v] = Math.abs(u) > 1e-12 ? u : 0
      vertices[v] = toWorld(mesh.rho[v], mesh.theta[v], u)
    }
    // A triangle that straddles the rest plane is cut along it, so the colour boundary is the true zero contour.
    const cutVertex = (p: number, q: number): number => {
      if (heights[q] === 0) return q
      const t = heights[p] / (heights[p] - heights[q])
      const a = vertices[p], b = vertices[q]
      vertices.push([a[0] + (b[0] - a[0]) * t, REST_Y, a[2] + (b[2] - a[2]) * t])
      return vertices.length - 1
    }
    const above: number[] = [], below: number[] = []
    for (let t = 0; t < mesh.centroidSelected.length; t++) {
      const v0 = mesh.triangles[3 * t], v1 = mesh.triangles[3 * t + 1], v2 = mesh.triangles[3 * t + 2]
      const h0 = heights[v0], h1 = heights[v1], h2 = heights[v2]
      const positive = (h0 > 0 ? 1 : 0) + (h1 > 0 ? 1 : 0) + (h2 > 0 ? 1 : 0)
      const negative = (h0 < 0 ? 1 : 0) + (h1 < 0 ? 1 : 0) + (h2 < 0 ? 1 : 0)
      if (positive === 0 && negative === 0) {
        const side = aSel * mesh.centroidSelected[t] + aFund * mesh.centroidFundamental[t]
        ;(side >= -1e-12 ? above : below).push(v0, v1, v2)
      } else if (negative === 0) above.push(v0, v1, v2)
      else if (positive === 0) below.push(v0, v1, v2)
      else {
        // Exactly one vertex is alone on its side; rotate it to the front, keeping the winding.
        const loneSign = positive === 1 ? 1 : -1
        const tri = [v0, v1, v2]
        const k = Math.sign(h0) === loneSign ? 0 : Math.sign(h1) === loneSign ? 1 : 2
        const lone = tri[k], q = tri[(k + 1) % 3], r = tri[(k + 2) % 3]
        const cq = cutVertex(lone, q), cr = cutVertex(lone, r)
        const [loneSide, otherSide] = loneSign > 0 ? [above, below] : [below, above]
        loneSide.push(lone, cq, cr)
        if (cq !== q) otherSide.push(cq, q, r)
        if (cr !== r) otherSide.push(cq, r, cr)
      }
    }
    const surfaces: SpatialSurface[] = [
      { vertices, indices: above, color: UP, opacity: 0.36 },
      { vertices, indices: below, color: DOWN, opacity: 0.36 },
    ]

    // 2. Clamped rim.
    lines.push({ points: circle(1, 96), color: REF, opacity: 0.85 })

    // 3. Deformed rings and spokes, coloured by the side of the rest plane they are on.
    mesh.ribRadii.forEach((rho, r) => {
      const pts: Vec3[] = [], values: number[] = []
      for (let i = 0; i <= RIB_SAMPLES; i++) {
        const theta = (TAU * i) / RIB_SAMPLES
        const u = now(mesh.ribProfile[r], theta)
        pts.push(toWorld(rho, theta, u)); values.push(u)
      }
      lines.push(...splitBySign(pts, values, 0.6))
    })
    for (const theta of mesh.spokeAngles) {
      const pts: Vec3[] = [], values: number[] = []
      for (let i = 0; i <= SPOKE_SAMPLES; i++) {
        const u = now(mesh.spokeProfile[i], theta)
        pts.push(toWorld(i / SPOKE_SAMPLES, theta, u)); values.push(u)
      }
      lines.push(...splitBySign(pts, values, 0.5))
    }

    // 4. The profile along the x diameter now (solid) and at release (dashed).
    const diameterNow: Vec3[] = [], diameterValues: number[] = [], diameterRelease: Vec3[] = []
    for (let i = 0; i <= DIAMETER_SAMPLES; i++) {
      const x = (2 * i) / DIAMETER_SAMPLES - 1
      const rho = Math.abs(x), theta = x < 0 ? Math.PI : 0
      const u = now(mesh.diameterProfile[i], theta)
      diameterNow.push(toWorld(rho, theta, u)); diameterValues.push(u)
      diameterRelease.push(toWorld(rho, theta, atRelease(mesh.diameterProfile[i], theta)))
    }
    lines.push(...splitBySign(diameterNow, diameterValues, 1))
    lines.push(...dashed(diameterRelease, REF, 0.9))

    // 5. Stationary nodes of the selected mode, fading as the fundamental is mixed in.
    const nodeOpacity = 0.35 + 0.6 * state.weightSelected
    for (const rho of state.nodalRadii) lines.push({ points: circle(rho, 72), color: NODE, opacity: nodeOpacity })
    for (const theta of state.nodalAngles) {
      lines.push({ points: [toWorld(1, theta, 0), toWorld(1, theta + Math.PI, 0)], color: NODE, opacity: nodeOpacity })
    }

    // 6. First antinode on the x diameter: where it started, where it is now, and the gap between.
    const antinodeNow = now(mesh.antinodeProfile, 0)
    const antinodeRelease = atRelease(mesh.antinodeProfile, 0)
    const liveBead = toWorld(state.antinodeRho, 0, antinodeNow)
    const releaseBead = toWorld(state.antinodeRho, 0, antinodeRelease)
    if (Math.abs(antinodeNow - antinodeRelease) > 1e-6) lines.push({ points: [releaseBead, liveBead], color: REF, opacity: 0.55 })
    points.push({ position: releaseBead, color: REF, size: 0.11 })
    points.push({ position: liveBead, color: antinodeNow >= 0 ? UP : DOWN, size: 0.075 })

    // 7. The comparison string: fundamental plus the harmonic nearest the drum mode, same weights.
    const p = state.harmonic
    const sSel = state.weightSelected * state.cosStringPartial
    const stringNow: Vec3[] = [], stringRelease: Vec3[] = []
    for (let i = 0; i <= STRING_SAMPLES; i++) {
      const s = i / STRING_SAMPLES
      const partial = Math.sin(p * Math.PI * s)
      const base = Math.sin(Math.PI * s)
      stringNow.push(stringPoint(s, sSel * partial + aFund * base))
      stringRelease.push(stringPoint(s, gSel * partial + gFund * base))
    }
    // The release shape is drawn after the live string, so its dashes still show when the two coincide.
    lines.push({ points: stringNow, color: STRING, opacity: 1 })
    lines.push(...dashed(stringRelease, REF, 0.9))
    points.push({ position: stringPoint(0, 0), color: REF, size: 0.06 })
    points.push({ position: stringPoint(1, 0), color: REF, size: 0.06 })
    const stringAntinode = 1 / (2 * p)
    const partialAtAntinode = Math.sin(p * Math.PI * stringAntinode)
    const baseAtAntinode = Math.sin(Math.PI * stringAntinode)
    points.push({ position: stringPoint(stringAntinode, gSel * partialAtAntinode + gFund * baseAtAntinode), color: REF, size: 0.11 })
    points.push({ position: stringPoint(stringAntinode, sSel * partialAtAntinode + aFund * baseAtAntinode), color: STRING, size: 0.075 })

    return { lines, surfaces, points }
  },
}

export const stills: SpatialStill[] = [
  { name: 'overtone-out-of-step', kind: 'scene', fraction: START, view: 'perspective' },
  { name: 'nodal-circle-and-diameters', kind: 'scene', params: { m: 2, n: 2, mix: 0 }, fraction: 0, view: 'top' },
  { name: 'bessel-zeros-and-ladder', kind: 'plate', fraction: START },
]
