import { JahnTellerDiagram, fixed, phaseLabel } from '../../../../components/lab/spatial/diagrams/jahn-teller'
import { arrow } from '../geometry'
import type { SpatialStill } from '../graduate-studies'
import {
  TAU, adiabaticEnergies, conicalIntersections, labMeasurement, reducedCoupling, sheetEnergy, trimerShape,
  type Coupling, type Vec2,
} from '../models/jahn-teller'
import type { SpatialFrame, SpatialLesson, SpatialLine, SpatialParams, SpatialSurface, Vec3 } from '../types'

const SKY = '#7dd3fc'
const VIOLET = '#b59aff'
const AMBER = '#ffc46b'
const ROSE = '#ff9ec4'
const WHITE = '#eff8ff'
const LIME = '#bef264'
const COPPER = '#ffbd79'
const TEAL = '#7edecf'

/** A loop that reaches no further than this from the symmetric geometry (in ρ₀) is drawn on the close stage. */
export const CLOSE_REACH = 2.4
/** Outer intersections are drawn on the wide stage when they lie within this radius, in ρ₀. */
export const OUTER_CONE_RANGE = 3.9
const OUTER_CAP_RADIUS = 0.45

/**
 * How the model is laid out in world units. Both stages are linear: a point (Qx, Qy) at energy E sits at
 * x = scale · Qx, z = −scale · Qy and height y = datum + rise · E/E_JT, so the central intersection is at
 * y = datum. The close stage frames the trough; the wide stage frames the three outer intersections.
 */
export type Stage = {
  wide: boolean
  /** Radius of the drawn disc, in ρ₀. */
  viewRadius: number
  /** World units per ρ₀. */
  scale: number
  /** World units of height per E_JT. */
  rise: number
  /** World height of zero energy, the central intersection. */
  datum: number
  /** The lower sheet is drawn up to this energy, in E_JT, and the central cap of the upper sheet up to `capCeiling`. */
  ceiling: number
  capCeiling: number
  /** Length of the eigenvector arrow and of its trail ticks, world units. */
  arrow: number
  tick: number
  /** Atom displacement of the X₃ sketch per ρ₀, in circumradii: an exaggeration for legibility. */
  amplitude: number
  /** Whether the three outer intersections are inside the drawn disc. */
  outerCones: boolean
}

export function stageFor(g: number, radius: number, offset: number): Stage {
  const m = labMeasurement(g, radius, offset, 0)
  const loopTop = Math.max(...m.profile.lower) / m.unit
  const reach = m.loop.offset + m.loop.radius
  const wide = reach > CLOSE_REACH + 1e-9
  const outerCones = wide && m.outerRadius <= OUTER_CONE_RANGE
  const scale = wide ? 0.62 : 1
  // The arrow shortens on large loops so its tip stays inside the ±3 world-unit scene.
  const arrow = Math.min(0.85, 2.95 - scale * reach)
  return wide
    ? {
        wide, viewRadius: 4.2, scale, rise: 0.2, datum: -1.1, capCeiling: 6, arrow, tick: 0.26, amplitude: 0.2, outerCones,
        ceiling: Math.min(19, Math.max(4, 1.08 * loopTop + 0.6, outerCones ? m.outerEnergy + 1.2 : 0)),
      }
    : {
        wide, viewRadius: 2.6, scale, rise: 0.7, datum: -0.3, capCeiling: 2, arrow, tick: 0.34, amplitude: 0.32, outerCones,
        ceiling: Math.min(4.6, Math.max(0.5, 1.15 * loopTop + 0.3)),
      }
}

/** World position of the point (Qx, Qy) at energy `energy` (in E_JT), raised by `lift` world units. */
export const toWorld = (stage: Stage, qx: number, qy: number, energy: number, lift = 0): Vec3 =>
  [stage.scale * qx, stage.datum + stage.rise * energy + lift, -stage.scale * qy]

/** Radius along the ray at angle φ where a sheet first rises above `ceiling` (E_JT), capped at `limit`. */
export function clipRadius(coupling: Coupling, phi: number, sheet: -1 | 1, ceiling: number, limit: number) {
  const top = ceiling * 0.5 * coupling.F ** 2 / coupling.K
  const above = (rho: number) => sheetEnergy(rho, phi, coupling, sheet) > top
  for (let i = 1; i <= 240; i++) {
    if (!above(limit * i / 240)) continue
    let low = limit * (i - 1) / 240, high = limit * i / 240
    for (let k = 0; k < 30; k++) {
      const mid = 0.5 * (low + high)
      if (above(mid)) high = mid
      else low = mid
    }
    return low
  }
  return limit
}

type Patch = { surface: SpatialSurface; rings: Vec3[][][]; rim: Vec3[]; spokes: Vec3[][] }

/**
 * A polar patch of one sheet about `centre`: `count` rays, with a vertex at each of `radii` or at the
 * rim where the rim is nearer. `rings[j]` holds the visible arcs of the circle of radius `radii[j]`.
 */
function polarPatch(stage: Stage, coupling: Coupling, sheet: -1 | 1, centre: Vec2, count: number, radii: number[], rim: (phi: number) => number, color: string, opacity: number): Patch {
  const unit = 0.5 * coupling.F ** 2 / coupling.K
  const at = (phi: number, rho: number) => {
    const qx = centre[0] + rho * Math.cos(phi), qy = centre[1] + rho * Math.sin(phi)
    const energies = adiabaticEnergies(qx, qy, coupling)
    return toWorld(stage, qx, qy, (sheet < 0 ? energies.lower : energies.upper) / unit)
  }
  const edges = Array.from({ length: count }, (_, i) => rim(TAU * i / count))
  const grid: Vec3[][] = edges.map((edge, i) => radii.map(rho => at(TAU * i / count, Math.min(rho, edge))))
  const rows = radii.length
  const surface: SpatialSurface = { vertices: grid.flat(), indices: [], color, opacity }
  for (let i = 0; i < count; i++) for (let j = 0; j < rows - 1; j++) {
    const next = (i + 1) % count
    // Cells that lie wholly beyond the rim have collapsed onto it.
    if (radii[j] >= edges[i] && radii[j] >= edges[next]) continue
    const a = i * rows + j, b = next * rows + j
    // The innermost ring is a fan around the shared centre vertex, so its first triangle is empty.
    if (j > 0) surface.indices.push(a, b, a + 1)
    surface.indices.push(a + 1, b, b + 1)
  }
  const rings = radii.map((rho, j) => {
    const inside = edges.map(edge => rho < edge - 1e-9)
    if (inside.every(Boolean)) return [[...grid.map(ray => ray[j]), grid[0][j]]]
    const arcs: Vec3[][] = []
    for (let start = 0; start < count; start++) {
      // An arc starts on the rim, runs through the rays where the circle is inside, and ends on the rim.
      if (inside[start] || !inside[(start + 1) % count]) continue
      const arc = [grid[start][j]]
      for (let i = (start + 1) % count; inside[i]; i = (i + 1) % count) arc.push(grid[i][j])
      arc.push(grid[(start + arc.length) % count][j])
      arcs.push(arc)
    }
    return arcs
  })
  const outline = edges.map((edge, i) => at(TAU * i / count, edge))
  return { surface, rings, rim: [...outline, outline[0]], spokes: grid }
}

type Sheets = { surfaces: SpatialSurface[]; lines: SpatialLine[] }
const sheetCache = new Map<string, Sheets>()

/** The two adiabatic sheets as translucent surfaces with a sparse wire mesh. Depends on the parameters only. */
function sheets(g: number, stage: Stage): Sheets {
  const key = [g, stage.wide, stage.ceiling.toFixed(4)].join('|')
  const cached = sheetCache.get(key)
  if (cached) return cached
  const coupling = reducedCoupling(g)
  const lowerRim = (phi: number) => clipRadius(coupling, phi, -1, stage.ceiling, stage.viewRadius)
  // Mesh circles sit at round radii: every 0.2 ρ₀ on the close stage, every 0.2625 ρ₀ on the wide one.
  const cells = stage.wide ? 16 : 13
  const radii = Array.from({ length: cells + 1 }, (_, j) => stage.viewRadius * j / cells)
  const outer = stage.outerCones ? conicalIntersections(coupling).slice(1) : []
  if (outer.length) {
    // Move one odd (undrawn) mesh circle onto the outer intersections so the lower sheet reaches each cone tip.
    let nearest = 1
    for (let j = 1; j < cells; j += 2) if (Math.abs(radii[j] - outer[0].rho) < Math.abs(radii[nearest] - outer[0].rho)) nearest = j
    radii[nearest] = outer[0].rho
  }
  const lower = polarPatch(stage, coupling, -1, [0, 0], 72, radii, lowerRim, SKY, 0.15)
  const capRim = (phi: number) => Math.min(lowerRim(phi), clipRadius(coupling, phi, 1, stage.capCeiling, stage.viewRadius))
  const capReach = Math.max(...Array.from({ length: 36 }, (_, i) => capRim(TAU * i / 36)))
  const cap = polarPatch(stage, coupling, 1, [0, 0], 36, [0, 0.2, 0.4, 0.6, 0.8, 1].map(u => u * capReach), capRim, VIOLET, 0.16)
  const surfaces = [lower.surface, cap.surface]
  const lines: SpatialLine[] = [
    ...lower.rings.flatMap((arcs, j) => j > 0 && j % 2 === 0 ? arcs : []).map(points => ({ points, color: SKY, opacity: 0.28 })),
    ...lower.spokes.filter((_, i) => i % 6 === 0).map(points => ({ points, color: SKY, opacity: 0.28 })),
    { points: lower.rim, color: SKY, opacity: 0.6 },
    ...cap.rings[3].map(points => ({ points, color: VIOLET, opacity: 0.35 })),
    ...cap.spokes.filter((_, i) => i % 6 === 0).map(points => ({ points, color: VIOLET, opacity: 0.35 })),
    { points: cap.rim, color: VIOLET, opacity: 0.7 },
  ]
  for (const point of outer) {
    const patch = polarPatch(stage, coupling, 1, [point.qx, point.qy], 16, [0, 1 / 3, 2 / 3, 1].map(u => u * OUTER_CAP_RADIUS), () => OUTER_CAP_RADIUS, VIOLET, 0.16)
    surfaces.push(patch.surface)
    lines.push({ points: patch.rim, color: VIOLET, opacity: 0.7 }, ...patch.spokes.filter((_, i) => i % 4 === 0).map(points => ({ points, color: VIOLET, opacity: 0.35 })))
  }
  const built = { surfaces, lines }
  if (sheetCache.size > 16) sheetCache.delete(sheetCache.keys().next().value as string)
  sheetCache.set(key, built)
  return built
}

/** The X₃ sketch stands on a small panel facing the default camera, behind and to the right of the surface. */
const TRIMER_CENTRE: Vec3 = [2.4, 1.5, -2.4]
const TRIMER_RIGHT: Vec3 = [0.7809, 0, -0.6247]
const TRIMER_UP: Vec3 = [-0.2431, 0.9208, -0.3039]
const TRIMER_SIZE = 0.46
/** Model coordinates (x, y) of the molecule, turned so atom 1 points up the panel. */
const onPanel = ([x, y]: Vec2): Vec3 => TRIMER_CENTRE.map((c, k) => c + TRIMER_SIZE * (-y * TRIMER_RIGHT[k] + x * TRIMER_UP[k])) as Vec3

const params = (p: SpatialParams) => ({ g: p.quadratic, radius: p.radius, offset: p.offset })

export const lesson: SpatialLesson = {
  slug: 'jahn-teller', blogSlug: 'a-molecule-that-cannot-keep-its-symmetry', title: 'Jahn–Teller conical intersection', category: 'chemistry',
  description: 'Carry an electronic state around the conical intersection of the E ⊗ e Jahn–Teller surfaces and measure the sign it comes back with.',
  accent: ROSE, diagram: JahnTellerDiagram, cameraDistance: 8.8, inspectionStart: 0.5,
  timelineLabel: 'Animation timeline · loop angle θ from 0° to 360°',
  defaults: { quadratic: 0, radius: 1, offset: 0 },
  controls: [
    { key: 'quadratic', label: 'Quadratic coupling G/K', min: 0, max: 0.3, step: 0.01 },
    { key: 'radius', label: 'Loop radius', min: 0.2, max: 3.8, step: 0.05, unit: 'ρ₀' },
    { key: 'offset', label: 'Loop centre offset along −Qx', min: 0, max: 2.4, step: 0.05, unit: 'ρ₀' },
  ],
  presets: [
    { label: 'Mexican hat (G = 0)', params: { quadratic: 0, radius: 1, offset: 0 } },
    { label: 'Warped trough, three wells', params: { quadratic: 0.1, radius: 1, offset: 0 } },
    { label: 'Loop that misses the cone', params: { quadratic: 0, radius: 0.8, offset: 1.6 } },
    { label: 'Wide loop around four cones', params: { quadratic: 0.3, radius: 3.7, offset: 0 } },
  ],
  stops: [{ label: 'Start', fraction: 0 }, { label: 'Half way', fraction: 0.5 }, { label: 'Back at the start', fraction: 1 }],
  legend: [
    { color: SKY, label: 'Lower adiabatic sheet' },
    { color: VIOLET, label: 'Upper sheet, drawn near each intersection' },
    { color: WHITE, label: 'Conical intersections' },
    { color: AMBER, label: 'Nuclear loop and marker' },
    { color: ROSE, label: 'Electronic eigenvector (faint: its start and trail)' },
    { color: LIME, label: 'Wells, or the trough ring when G = 0' },
    { color: COPPER, label: 'Saddles between wells' },
    { color: TEAL, label: 'X₃ molecule (faint: equilateral)' },
  ],
  explanation: 'The floor of the scene is the plane of the two distortion coordinates of an X₃ molecule, and height is energy. The blue sheet is the lower electronic surface and the violet cones are the upper one where it comes down to touch. The amber marker walks the nuclei once around a closed loop while the rose arrow shows the real electronic eigenvector carried with it, in the plane of its two components. Compare the arrow with its faint starting copy when the marker returns: it has reversed if the loop encloses an odd number of white intersections.',
  limitation: 'Static adiabatic surfaces of a two-state model with one e mode, linear coupling F and quadratic coupling G, in units where K = F = 1. Height is linear in energy on two stages: 0.7 world units per E_JT up to a 2.4 ρ₀ reach, then 0.2 per E_JT on a wider stage, with the sheets cut off above a ceiling. The nuclei are steered by hand along a circle. Nothing here solves their quantum motion, tunnelling between wells or hops between sheets, and the triangle exaggerates the distortion.',
  readouts(p, fraction = 0.5) {
    const { g, radius, offset } = params(p)
    const m = labMeasurement(g, radius, offset, fraction)
    const cones = `${m.enclosed} cone${m.enclosed === 1 ? '' : 's'} inside`
    const held = m.loop.radius < radius ? ` · radius held at ${m.loop.radius.toFixed(2)} ρ₀` : ''
    return [
      { label: 'Whole loop · geometric phase', value: m.defined ? `${phaseLabel(m)} · state turned ${fixed(m.netTurnDegrees, 1)}° · ${cones}` : 'undefined · the loop crosses a cone' },
      { label: 'This frame · overlap ⟨ψ(0)|ψ(θ)⟩ and lower-sheet energy', value: `${fixed(m.overlap, 3)} at θ = ${m.degrees.toFixed(1)}° · energy ${fixed(m.energy, 3)} E_JT${held}` },
      { label: 'Lower sheet · wells and saddles', value: g > 0
        ? `wells ${fixed(m.wells.energy, 3)} E_JT at ${m.wells.rho.toFixed(3)} ρ₀ · saddles ${fixed(m.saddles.energy, 3)} E_JT at ${m.saddles.rho.toFixed(3)} ρ₀`
        : `trough ${fixed(m.wells.energy, 3)} E_JT at ${m.wells.rho.toFixed(3)} ρ₀, all the way round` },
      { label: 'Barrier to pseudorotation · outer cones', value: g > 0 ? `${m.barrier.toFixed(3)} E_JT · cones at ${m.outerRadius.toFixed(2)} ρ₀` : 'no barrier · no outer cones' },
    ]
  },
  build(p, phase) {
    const { g, radius, offset } = params(p)
    const fraction = Math.min(1, Math.max(0, phase / TAU))
    const m = labMeasurement(g, radius, offset, fraction)
    const { coupling, loop, profile, unit } = m
    const stage = stageFor(g, radius, offset)
    const base = sheets(g, stage)
    const onLower = (qx: number, qy: number, lift = 0.02) => toWorld(stage, qx, qy, adiabaticEnergies(qx, qy, coupling).lower / unit, lift)
    const lines: SpatialLine[] = [...base.lines]
    const points: NonNullable<SpatialFrame['points']> = []

    // Landmarks of the lower sheet: the trough or its wells and saddles, and every intersection in view.
    if (g > 0) {
      for (const phi of [0, 1, 2].map(k => k * TAU / 3)) {
        if (m.wells.rho <= stage.viewRadius) points.push({ position: onLower(m.wells.rho * Math.cos(phi), m.wells.rho * Math.sin(phi)), color: LIME, size: 0.06 })
        const saddle = phi + Math.PI / 3
        points.push({ position: onLower(m.saddles.rho * Math.cos(saddle), m.saddles.rho * Math.sin(saddle)), color: COPPER, size: 0.05 })
      }
    } else if (loop.offset !== 0 || Math.abs(loop.radius - 1) > 0.03) {
      lines.push({ points: Array.from({ length: 73 }, (_, i) => onLower(Math.cos(TAU * i / 72), Math.sin(TAU * i / 72))), color: LIME, opacity: 0.55 })
    }
    for (const cone of conicalIntersections(coupling)) {
      if (cone.rho === 0 || stage.outerCones) points.push({ position: toWorld(stage, cone.qx, cone.qy, cone.energy / unit), color: WHITE, size: 0.06 })
    }

    // The loop: faint all the way round, bright where the marker has been.
    const path = profile.points.map(([qx, qy]) => onLower(qx, qy))
    const travelled = Math.floor(fraction * profile.steps + 1e-9)
    const marker = onLower(m.point[0], m.point[1])
    lines.push({ points: path, color: AMBER, opacity: 0.4 }, { points: [...path.slice(0, travelled + 1), marker], color: AMBER })
    points.push({ position: marker, color: AMBER, size: 0.075 })

    // The carried eigenvector (c₁, c₂) drawn in the horizontal plane with the same orientation as (Qx, Qy).
    const along = (from: Vec3, [c1, c2]: Vec2, length: number): Vec3 => [from[0] + length * c1, from[1], from[2] - length * c2]
    for (let node = 20; node <= travelled; node += 20) lines.push({ points: [path[node], along(path[node], profile.states[node], stage.tick)], color: ROSE, opacity: 0.6 })
    lines.push(...arrow(path[0], along(path[0], profile.states[0], stage.arrow), ROSE).map(line => ({ ...line, opacity: 0.5 })))
    lines.push(...arrow(marker, along(marker, m.state, stage.arrow), ROSE))

    // The X₃ molecule at the marker's (Qx, Qy), beside its equilateral reference.
    const shape = trimerShape(m.point[0], m.point[1], stage.amplitude)
    const reference = trimerShape(0, 0, 0).atoms.map(onPanel), atoms = shape.atoms.map(onPanel)
    lines.push({ points: [...reference, reference[0]], color: TEAL, opacity: 0.3 }, { points: [...atoms, atoms[0]], color: TEAL })
    for (const position of atoms) points.push({ position, color: TEAL, size: 0.07 })

    return { lines, surfaces: base.surfaces, points }
  },
}

export const stills: SpatialStill[] = [
  { name: 'mexican-hat', kind: 'scene', fraction: 1, view: 'perspective' },
  { name: 'half-turn', kind: 'plate', fraction: 1 },
  { name: 'four-cones', kind: 'plate', params: { quadratic: 0.3, radius: 3.7, offset: 0 }, fraction: 1 },
]
