import { LennardJonesPhaseDiagram } from '../../../../components/lab/spatial/diagrams/lennard-jones-phase'
import { TAU, arrow } from '../geometry'
import type { SpatialStill } from '../graduate-studies'
import {
  BOYLE_TEMPERATURE, CUBOCTAHEDRON_EDGES, FCC_CAGE_INSTABILITY_R, FCC_SITES, PAIR_INFLECTION_R, PAIR_MIN_R,
  START_FRACTION, pairForce, phaseState, thermalDisplacement,
} from '../models/lennard-jones-phase'
import type { SpatialLesson, SpatialLine, SpatialPoint, SpatialSurface, Vec3 } from '../types'

const AMBER = '#ffc46b'
const ROSE = '#f472b6'
const TEAL = '#55e6d0'
const SKY = '#7dd3fc'
const VIOLET = '#b59aff'
const SLATE = '#9199ae'

export const WORLD_SCALE = 1.04

/** Proper right-handed rotation (det = +1) tilting the FCC axes so shells separate cleanly in all views. */
const YAW = (31 * Math.PI) / 180
const PITCH = (17 * Math.PI) / 180
const CY = Math.cos(YAW)
const SY = Math.sin(YAW)
const CP = Math.cos(PITCH)
const SP = Math.sin(PITCH)

export function crystalToWorld([x, y, z]: Vec3): Vec3 {
  const x1 = CY * x + SY * z
  const z1 = -SY * x + CY * z
  const y2 = CP * y - SP * z1
  const z2 = SP * y + CP * z1
  return [x1 * WORLD_SCALE, y2 * WORLD_SCALE, z2 * WORLD_SCALE]
}

const FIRST_SHELL_INSTABILITY_R = Math.pow(176 / 40, 1 / 6)

/** Eight {111} triangular faces of the 1st-shell cuboctahedron (vertex indices into FCC_SITES[0..11]). */
const CUBOCTAHEDRON_TRIANGLES: readonly [number, number, number][] = (() => {
  const faces: [number, number, number][] = []
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const idxA = FCC_SITES.findIndex(s => s.shell === 1 && s.integer[0] === sx && s.integer[1] === sy && s.integer[2] === 0)
        const idxB = FCC_SITES.findIndex(s => s.shell === 1 && s.integer[0] === sx && s.integer[1] === 0 && s.integer[2] === sz)
        const idxC = FCC_SITES.findIndex(s => s.shell === 1 && s.integer[0] === 0 && s.integer[1] === sy && s.integer[2] === sz)
        if (idxA >= 0 && idxB >= 0 && idxC >= 0) faces.push([idxA, idxB, idxC])
      }
    }
  }
  return faces
})()

/** Octahedron edges connecting adjacent 2nd-shell axial neighbours (indices into FCC_SITES[12..17]). */
const OCTAHEDRON_EDGES: readonly [number, number][] = (() => {
  const edges: [number, number][] = []
  for (let a = 12; a < 18; a++) {
    for (let b = a + 1; b < 18; b++) {
      const ua = FCC_SITES[a].integer
      const ub = FCC_SITES[b].integer
      if (ua[0] * ub[0] + ua[1] * ub[1] + ua[2] * ub[2] === 0) edges.push([a, b])
    }
  }
  return edges
})()

/** Indices of 4 symmetric 1st-shell sites in the xy-plane used for clean radial force arrows. */
const FIRST_ARROW_INDICES: readonly number[] = FCC_SITES
  .map((site, idx) => (site.shell === 1 && site.integer[2] === 0 ? idx : -1))
  .filter(idx => idx >= 0)

function greatCircle(radius: number, plane: 'xy' | 'xz' | 'yz', segments = 48): Vec3[] {
  return Array.from({ length: segments + 1 }, (_, i) => {
    const t = (TAU * i) / segments
    const c = radius * Math.cos(t)
    const s = radius * Math.sin(t)
    const p: Vec3 = plane === 'xy' ? [c, s, 0] : plane === 'xz' ? [c, 0, s] : [0, c, s]
    return crystalToWorld(p)
  })
}

const R0_RINGS: readonly Vec3[][] = [
  greatCircle(PAIR_MIN_R, 'xy'),
  greatCircle(PAIR_MIN_R, 'xz'),
  greatCircle(PAIR_MIN_R, 'yz'),
]

const signed = (value: number, digits: number) => `${value < 0 ? '−' : '+'}${Math.abs(value).toFixed(digits)}`
const minus = (value: number, digits: number) => `${value < 0 ? '−' : ''}${Math.abs(value).toFixed(digits)}`

function forceLabel(f: number): string {
  if (f > 0.02) return 'repulsive'
  if (f < -0.02) return 'attractive'
  return 'near zero'
}

export const lesson: SpatialLesson = {
  slug: 'lennard-jones-phase',
  blogSlug: 'two-exponents-predict-when-argon-melts-and-boils',
  title: 'Lennard-Jones crystal and virial gas',
  category: 'chemistry',
  description: 'Sum a 12-6 pair potential over an FCC lattice and watch distant neighbours pull argon closer than its two-atom minimum.',
  accent: ROSE,
  diagram: LennardJonesPhaseDiagram,
  cameraDistance: 7.4,
  inspectionStart: START_FRACTION,
  timelineLabel: 'Animation timeline · harmonic thermal vibration cycle (0° to 360°)',
  defaults: { spacing: 1.09, temperature: 1.2, shells: 2 },
  controls: [
    { key: 'spacing', label: 'Nearest-neighbour spacing r/σ', min: 0.96, max: 1.6, step: 0.002, unit: 'σ' },
    { key: 'temperature', label: 'Reduced temperature T*', min: 0.5, max: 5.0, step: 0.02 },
    {
      key: 'shells',
      label: 'Neighbour shells included',
      min: 0,
      max: 2,
      step: 1,
      choices: [
        { label: 'Pair only', value: 0 },
        { label: '1st shell (12)', value: 1 },
        { label: 'Full FCC shells', value: 2 },
      ],
    },
  ],
  presets: [
    { label: 'FCC equilibrium (1.090 σ)', params: { spacing: 1.09, temperature: 1.2, shells: 2 } },
    { label: '1st shell only (1.122 σ)', params: { spacing: 1.122, temperature: 1.2, shells: 1 } },
    { label: 'Boyle gas (T* = 3.42)', params: { spacing: 1.09, temperature: 3.42, shells: 2 } },
    { label: 'Two-atom pair (r₀ = 1.122 σ)', params: { spacing: 1.122, temperature: 0.7, shells: 0 } },
  ],
  stops: [
    { label: 'Equilibrium crossing (0°)', fraction: 0 },
    { label: 'Peak thermal excursion (90°)', fraction: START_FRACTION },
    { label: 'Mid-cycle return (180°)', fraction: 0.5 },
    { label: 'Opposite excursion (270°)', fraction: 0.75 },
  ],
  legend: [
    { color: AMBER, label: 'Reference argon atom and harmonic thermal orbit' },
    { color: ROSE, label: 'Repulsive pair bond (r_j < r₀ = 1.122 σ, outward push)' },
    { color: TEAL, label: 'Attractive pair bond (r_j > r₀ = 1.122 σ, inward pull)' },
    { color: SKY, label: '1st-shell (12) and 2nd-shell (6) argon neighbours' },
    { color: VIOLET, label: 'Two-atom minimum sphere r₀ = 2^(1/6)σ = 1.122 σ' },
    { color: SLATE, label: 'FCC cuboctahedron cage and 3rd-shell (24) outer sites' },
  ],
  explanation: 'An argon atom sits at the centre of its face-centred cubic cluster, surrounded by 12 first-shell neighbours, 6 second-shell neighbours and 24 third-shell neighbours. The violet rings mark the two-atom minimum r₀ = 1.122 σ. At the default crystal spacing 1.090 σ, all 12 first-shell atoms sit inside that sphere so their bonds glow rose and push outward, balancing the teal inward pull of the outer shells. Scrubbing the timeline runs one harmonic thermal vibration cycle whose amplitude scales with reduced temperature T*.',
  limitation: 'Static crystal sums use the classical pairwise Lennard-Jones 12-6 potential with exact FCC shells plus an analytical continuum tail. Real solid argon includes zero-point quantum expansion, anharmonic phonons and weak three-body Axilrod-Teller dispersion, which expand the spacing by roughly 1.2% and shallow the binding energy by 10%.',
  readouts(params, fraction = START_FRACTION) {
    const state = phaseState(
      { spacing: params.spacing, temperature: params.temperature, shells: params.shells },
      fraction,
    )
    const energyLabel = state.mode === 0 ? 'Pair potential U(r)' : 'Cohesive energy u(r) per atom'
    const minStr = state.mode === 0 ? 'min −1.000 ε at 1.122 σ'
      : state.mode === 1 ? 'min −6.000 ε at 1.122 σ'
      : 'min −8.610 ε at 1.090 σ'
    const forceReadout = state.mode === 0
      ? `F₁ = ${signed(state.pairForce1, 2)} ε/σ (${forceLabel(state.pairForce1)})`
      : state.mode === 1
      ? `A₁₂ = 12.00, A₆ = 12.00 · F₁ = ${signed(state.pairForce1, 2)} ε/σ`
      : `A₁₂ = 12.132, A₆ = 14.454 · F₁ ${signed(state.pairForce1, 2)}, F₂ ${signed(state.pairForce2, 2)} ε/σ`
    const instabilityR = state.mode === 0
      ? PAIR_INFLECTION_R
      : state.mode === 1
      ? FIRST_SHELL_INSTABILITY_R
      : FCC_CAGE_INSTABILITY_R
    const thermalReadout = state.cageStable
      ? `${state.harmonicUrms.toFixed(3)} σ (${(state.lindemannRatio * 100).toFixed(1)}% of r · K_E* = ${state.stiffness.toFixed(1)})`
      : state.mode === 0
      ? `unstable stretched bond (r > ${instabilityR.toFixed(3)} σ · k* = ${signed(state.stiffness, 1)})`
      : `unstable tensile cage (r > ${instabilityR.toFixed(3)} σ · P* = ${signed(state.pressure, 2)} ε/σ³)`
    return [
      { label: energyLabel, value: `${minus(state.energy, 3)} ε (${minStr})` },
      { label: 'Lattice sums and radial pair forces', value: forceReadout },
      {
        label: 'Second virial B₂*(T*)',
        value: `${signed(state.virial.total, 3)} σ³ (rep ${signed(state.virial.repulsive, 2)}, att ${signed(state.virial.attractive, 2)} · T_B* = ${BOYLE_TEMPERATURE.toFixed(2)})`,
      },
      { label: 'Thermal RMS displacement u_rms', value: thermalReadout },
    ]
  },
  build(params, phase) {
    const fraction = ((phase % TAU) + TAU) % TAU / TAU
    const state = phaseState(
      { spacing: params.spacing, temperature: params.temperature, shells: params.shells },
      fraction,
    )
    const lines: SpatialLine[] = []
    const points: SpatialPoint[] = []
    const surfaces: SpatialSurface[] = []
    const r = state.spacing
    const isPair = state.mode === 0

    // Pair-minimum reference sphere r₀ = 2^(1/6)σ: marks the exact boundary where pair force flips sign.
    for (const ring of R0_RINGS) lines.push({ points: ring, color: VIOLET, opacity: 0.42 })

    // Reference atom harmonic orbit over one full thermal cycle.
    const orbitPts = Array.from({ length: 49 }, (_, i) =>
      crystalToWorld(thermalDisplacement(0, [0, 0, 0], (TAU * i) / 48, state.visualUrms, isPair)),
    )
    lines.push({ points: orbitPts, color: AMBER, opacity: 0.85 })

    const centreCrystal = state.centreDisplacement
    const centreWorld = crystalToWorld(centreCrystal)
    points.push({ position: centreWorld, color: AMBER, size: 0.115 })

    if (isPair) {
      const unit: Vec3 = [1, 0, 0]
      const disp = thermalDisplacement(1, unit, phase, state.visualUrms, true)
      const siteCrystal: Vec3 = [unit[0] * r + disp[0], unit[1] * r + disp[1], unit[2] * r + disp[2]]
      const siteWorld = crystalToWorld(siteCrystal)
      const dx = siteCrystal[0] - centreCrystal[0]
      const dy = siteCrystal[1] - centreCrystal[1]
      const dz = siteCrystal[2] - centreCrystal[2]
      const dist = Math.hypot(dx, dy, dz)
      const f = pairForce(r)
      const color = f > 0 ? ROSE : TEAL

      // Subtle reference baseline along the bond axis.
      lines.push({ points: [crystalToWorld([-1.4, 0, 0]), crystalToWorld([1.8, 0, 0])], color: SLATE, opacity: 0.3 })
      lines.push({ points: [centreWorld, siteWorld], color, opacity: 0.96 })
      const dir = [dx / dist, dy / dist, dz / dist]
      const sign = f >= 0 ? 1 : -1
      const arrowLen = Math.min(0.45, Math.max(0.14, 0.08 * Math.log1p(Math.abs(f))))
      const tip: Vec3 = [
        siteCrystal[0] + sign * dir[0] * arrowLen,
        siteCrystal[1] + sign * dir[1] * arrowLen,
        siteCrystal[2] + sign * dir[2] * arrowLen,
      ]
      for (const seg of arrow(siteWorld, crystalToWorld(tip), color)) lines.push({ ...seg, opacity: 0.95 })
      points.push({ position: siteWorld, color: SKY, size: 0.095 })
      return { lines, surfaces, points }
    }

    const maxShell = state.mode === 1 ? 1 : 3
    const activeCount = state.mode === 1 ? 12 : FCC_SITES.length
    const siteCrystalPositions: Vec3[] = []
    const siteWorldPositions: Vec3[] = []

    for (let i = 0; i < activeCount; i++) {
      const site = FCC_SITES[i]
      const disp = thermalDisplacement(i + 1, site.unit, phase, state.visualUrms, false)
      const posC: Vec3 = [site.unit[0] * r + disp[0], site.unit[1] * r + disp[1], site.unit[2] * r + disp[2]]
      const posW = crystalToWorld(posC)
      siteCrystalPositions.push(posC)
      siteWorldPositions.push(posW)
    }

    // Translucent 1st-shell cuboctahedron {111} triangular faces and 24 cage edges.
    const firstVertices = siteWorldPositions.slice(0, 12)
    surfaces.push({
      vertices: firstVertices,
      indices: CUBOCTAHEDRON_TRIANGLES.flatMap(([a, b, c]) => [a, b, c]),
      color: SLATE,
      opacity: 0.1,
    })
    for (const [a, b] of CUBOCTAHEDRON_EDGES) {
      lines.push({ points: [siteWorldPositions[a], siteWorldPositions[b]], color: SLATE, opacity: 0.42 })
    }
    if (state.mode === 2) {
      for (const [a, b] of OCTAHEDRON_EDGES) {
        lines.push({ points: [siteWorldPositions[a], siteWorldPositions[b]], color: SLATE, opacity: 0.22 })
      }
    }

    // Radial bonds coloured by repulsive (rose) vs attractive (teal) shell pair force F*(r_m).
    for (let i = 0; i < activeCount; i++) {
      const site = FCC_SITES[i]
      if (site.shell > maxShell) continue
      const posC = siteCrystalPositions[i]
      const posW = siteWorldPositions[i]
      const dx = posC[0] - centreCrystal[0]
      const dy = posC[1] - centreCrystal[1]
      const dz = posC[2] - centreCrystal[2]
      const dist = Math.hypot(dx, dy, dz)
      const f = pairForce(site.radiusRatio * r)
      const bondColor = f > 0 ? ROSE : TEAL
      const opacity = site.shell === 1 ? 0.92 : site.shell === 2 ? 0.72 : 0.34
      lines.push({ points: [centreWorld, posW], color: bondColor, opacity })

      if (site.shell === 1) {
        points.push({ position: posW, color: SKY, size: 0.072 })
      } else if (site.shell === 2) {
        points.push({ position: posW, color: SKY, size: 0.058 })
      } else {
        points.push({ position: posW, color: SLATE, size: 0.042 })
      }

      // Representative force arrows on 4 equatorial 1st-shell atoms and all 6 axial 2nd-shell atoms.
      const drawArrow = (site.shell === 1 && FIRST_ARROW_INDICES.includes(i)) || site.shell === 2
      if (drawArrow) {
        const dir: Vec3 = [dx / dist, dy / dist, dz / dist]
        const sign = f >= 0 ? 1 : -1
        const len = site.shell === 1
          ? Math.min(0.36, Math.max(0.18, 0.18 + 0.08 * Math.log1p(Math.abs(f))))
          : 0.28
        const fromC: Vec3 = [
          posC[0] + (sign > 0 ? 0.04 : -0.04) * dir[0],
          posC[1] + (sign > 0 ? 0.04 : -0.04) * dir[1],
          posC[2] + (sign > 0 ? 0.04 : -0.04) * dir[2],
        ]
        const toC: Vec3 = [
          fromC[0] + sign * len * dir[0],
          fromC[1] + sign * len * dir[1],
          fromC[2] + sign * len * dir[2],
        ]
        for (const seg of arrow(crystalToWorld(fromC), crystalToWorld(toC), bondColor)) {
          lines.push({ ...seg, opacity: site.shell === 1 ? 0.98 : 0.9 })
        }
      }
    }

    return { lines, surfaces, points }
  },
}

export const stills: SpatialStill[] = [
  { name: 'fcc-equilibrium-force-balance', kind: 'scene', fraction: START_FRACTION, view: 'perspective' },
  { name: 'stretched-tensile-crystal', kind: 'scene', params: { spacing: 1.45, temperature: 1.2, shells: 2 }, fraction: START_FRACTION, view: 'perspective' },
  { name: 'contraction-and-boyle-plate', kind: 'plate', params: { spacing: 1.09, temperature: 3.42, shells: 2 }, fraction: START_FRACTION },
]
