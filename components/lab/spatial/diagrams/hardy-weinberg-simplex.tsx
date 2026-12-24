import React from 'react'
import {
  GENERATIONS, fixed, hardyWeinbergState, simplexCoords, type SelectionRegime,
} from '../../../../lib/lab/spatial/models/hardy-weinberg-simplex'
import { PLATE, Plate, plotPoints, type PlateProps } from './plate'

/** Top panel: equilateral De Finetti triangle inside plate pixels. */
const TRI = { left: 52, right: 268, top: 52, bottom: 152 }
/** Bottom panel: q(t) and w̄(t) over 40 generations. */
const PLOT = { left: 42, right: 300, top: 178, bottom: 226 }

const REGIME_TEXT: Record<SelectionRegime, string> = {
  neutral: 'neutral random mating',
  balancing: 'balancing selection (heterozygote advantage)',
  'directional-a': 'selection against the recessive homozygote aa',
  'directional-A': 'selection against the dominant homozygote AA',
}

/**
 * Linked plate for the Hardy–Weinberg simplex Lab.
 * Top panel: flat De Finetti triangle showing the Hardy–Weinberg parabola H = 2pq, the one-step
 * snap from an off-equilibrium start, the 40-generation path and the selection equilibrium.
 * Bottom panel: recessive allele frequency q(t) and mean fitness w̄(t) across 40 generations.
 */
export function HardyWeinbergSimplexDiagram({ params, fraction }: PlateProps) {
  const state = hardyWeinbergState(
    { s2: params.s2, s1: params.s1, p0: params.p0, f0: params.f0 },
    fraction,
  )
  const { trajectory, current, equilibrium, input, generationIndex } = state
  const gen0 = trajectory[0]
  const gen1 = trajectory[1]

  const triMidX = (TRI.left + TRI.right) / 2
  const triHalfW = (TRI.right - TRI.left) / 2
  const triH = TRI.bottom - TRI.top
  const sx = (D: number, H: number, R: number) => {
    const { u } = simplexCoords(D, H, R)
    return triMidX + u * triHalfW
  }
  const sy = (H: number) => TRI.bottom - H * triH

  // Hardy–Weinberg parabola sampled densely across q ∈ [0, 1].
  const parabola: [number, number][] = Array.from({ length: 81 }, (_, i) => {
    const q = i / 80
    const p = 1 - q
    return [sx(p * p, 2 * p * q, q * q), sy(2 * p * q)]
  })
  const pathPts: [number, number][] = trajectory.map(pt => [sx(pt.D, pt.H, pt.R), sy(pt.H)])

  const tx = (gen: number) => PLOT.left + (PLOT.right - PLOT.left) * (gen / GENERATIONS)
  const py = (val: number) => PLOT.bottom - (PLOT.bottom - PLOT.top) * Math.min(1, Math.max(0, val))

  const qCurve: [number, number][] = trajectory.map(pt => [tx(pt.generation), py(pt.q)])
  const wCurve: [number, number][] = trajectory.map(pt => [tx(pt.generation), py(pt.meanFitness)])

  const p0x = sx(gen0.D, gen0.H, gen0.R)
  const p0y = sy(gen0.H)
  const p1x = sx(gen1.D, gen1.H, gen1.R)
  const p1y = sy(gen1.H)
  const curX = sx(current.D, current.H, current.R)
  const curY = sy(current.H)
  const eqX = sx(equilibrium.DStar, equilibrium.HStar, equilibrium.RStar)
  const eqY = sy(equilibrium.HStar)

  const halo = { paintOrder: 'stroke', stroke: PLATE.paper, strokeWidth: 3, strokeLinejoin: 'round' } as const

  const title = `With s₂ = ${fixed(input.s2, 2)}, s₁ = ${fixed(input.s1, 2)}, initial p₀ = ${fixed(input.p0, 2)} and F₀ = ${fixed(state.effectiveF0, 2)}, the population is under ${REGIME_TEXT[equilibrium.regime]} with equilibrium q* = ${fixed(equilibrium.qStar, 4)} and w̄* = ${fixed(equilibrium.wStar, 4)}. At generation ${generationIndex}, q = ${fixed(current.q, 4)}, genotypes are AA ${fixed(current.D, 4)}, Aa ${fixed(current.H, 4)} and aa ${fixed(current.R, 4)}, and mean fitness is ${fixed(current.meanFitness, 4)}.`

  return <Plate title={title} heading="De Finetti simplex">
    <text x="15" y="42" fontSize="11.2">
      Genotype triangle (D, H, R) · Gen {generationIndex}, q = {fixed(current.q, 4)}
    </text>

    {/* Triangle outline and constant-q guides */}
    <polygon
      points={`${TRI.left},${TRI.bottom} ${TRI.right},${TRI.bottom} ${triMidX},${TRI.top}`}
      fill="none"
      stroke={PLATE.ink}
      strokeWidth="1.2"
    />
    {[0.25, 0.5, 0.75].map(q => {
      const x = triMidX + (2 * q - 1) * triHalfW
      const maxH = 1 - Math.abs(2 * q - 1)
      return <line key={q} x1={x.toFixed(2)} y1={TRI.bottom} x2={x.toFixed(2)} y2={sy(maxH).toFixed(2)} stroke={PLATE.guide} strokeDasharray="2 3" />
    })}

    {/* Hardy–Weinberg parabola H = 2pq */}
    <polyline points={plotPoints(parabola)} fill="none" stroke={PLATE.teal} strokeWidth="1.8" />

    {/* Vertical reference drop from gen 0 onto the HW parabola at the same q₀ */}
    {!gen0.onParabola && (
      <line
        x1={p0x.toFixed(2)}
        y1={p0y.toFixed(2)}
        x2={p0x.toFixed(2)}
        y2={sy(2 * gen0.p * gen0.q).toFixed(2)}
        stroke={PLATE.muted}
        strokeWidth="1"
        strokeDasharray="3 2"
      />
    )}

    {/* Trajectory through 40 generations */}
    <polyline points={plotPoints(pathPts)} fill="none" stroke={PLATE.copper} strokeWidth="1.7" />
    <line x1={p0x.toFixed(2)} y1={p0y.toFixed(2)} x2={p1x.toFixed(2)} y2={p1y.toFixed(2)} stroke={PLATE.copper} strokeWidth="1.7" strokeDasharray="3 2" />

    {/* Key markers: gen 0 hollow ring, equilibrium rose dot, current olive dot */}
    <circle cx={p0x.toFixed(2)} cy={p0y.toFixed(2)} r="3.2" fill={PLATE.paper} stroke={PLATE.copper} strokeWidth="1.4" />
    <circle cx={eqX.toFixed(2)} cy={eqY.toFixed(2)} r="3.5" fill={PLATE.rose} stroke={PLATE.paper} strokeWidth="1.1" />
    <circle cx={curX.toFixed(2)} cy={curY.toFixed(2)} r="3.9" fill={PLATE.olive} stroke={PLATE.paper} strokeWidth="1.2" />

    {/* Vertex and curve labels */}
    <text x={TRI.left - 6} y={TRI.bottom + 2} textAnchor="end" fontSize="10.5" fontWeight="600">AA</text>
    <text x={TRI.right + 6} y={TRI.bottom + 2} fontSize="10.5" fontWeight="600">aa</text>
    <text x={triMidX} y={TRI.top - 4} textAnchor="middle" fontSize="10.5" fontWeight="600">Aa</text>
    <text x={triMidX + 42} y={sy(0.5) - 6} fontSize="10" fill={PLATE.teal} {...halo}>H = 2pq</text>
    <text x={(eqX + (eqX > triMidX ? -6 : 6)).toFixed(2)} y={(eqY - 7).toFixed(2)} textAnchor={eqX > triMidX ? 'end' : 'start'} fontSize="10" fontWeight="600" fill={PLATE.rose} {...halo}>q*</text>

    {/* Bottom panel: q(t) and mean fitness w̄(t) over 40 generations */}
    <text x="15" y="171" fontSize="11.2">
      <tspan fill={PLATE.copper}>q(t)</tspan> and <tspan fill={PLATE.teal}>mean fitness w̄(t)</tspan> over {GENERATIONS} generations
    </text>
    <rect x={PLOT.left} y={PLOT.top} width={PLOT.right - PLOT.left} height={PLOT.bottom - PLOT.top} fill="none" stroke={PLATE.guide} />
    <line x1={PLOT.left} y1={py(0.5).toFixed(2)} x2={PLOT.right} y2={py(0.5).toFixed(2)} stroke={PLATE.guide} strokeDasharray="2 3" />
    <line x1={PLOT.left} y1={py(equilibrium.qStar).toFixed(2)} x2={PLOT.right} y2={py(equilibrium.qStar).toFixed(2)} stroke={PLATE.rose} strokeOpacity="0.7" strokeDasharray="3 2" />

    <text x={PLOT.left - 5} y={PLOT.top + 4} textAnchor="end" fontSize="10">1.0</text>
    <text x={PLOT.left - 5} y={py(0.5) + 3} textAnchor="end" fontSize="10">0.5</text>
    <text x={PLOT.left - 5} y={PLOT.bottom} textAnchor="end" fontSize="10">0.0</text>
    {[0, 10, 20, 30, 40].map(g => (
      <text key={g} x={tx(g).toFixed(2)} y="238" textAnchor="middle" fontSize="10">{g}</text>
    ))}
    <text x={tx(20).toFixed(2)} y="238" textAnchor="middle" fontSize="10" fill={PLATE.muted} dx="18">gen</text>

    <polyline points={plotPoints(wCurve)} fill="none" stroke={PLATE.teal} strokeWidth="1.6" />
    <polyline points={plotPoints(qCurve)} fill="none" stroke={PLATE.copper} strokeWidth="1.8" />
    <line x1={tx(generationIndex).toFixed(2)} y1={PLOT.top} x2={tx(generationIndex).toFixed(2)} y2={PLOT.bottom} stroke={PLATE.ink} strokeOpacity="0.45" />
    <circle cx={tx(generationIndex).toFixed(2)} cy={py(current.meanFitness).toFixed(2)} r="3.1" fill={PLATE.teal} stroke={PLATE.paper} strokeWidth="1" />
    <circle cx={tx(generationIndex).toFixed(2)} cy={py(current.q).toFixed(2)} r="3.4" fill={PLATE.olive} stroke={PLATE.paper} strokeWidth="1.1" />

    {/* Footer readouts */}
    <text x="15" y="254" fontSize="10.5" fontWeight="600" fill={PLATE.copper}>
      Gen {generationIndex}: AA {fixed(current.D, 4)} · Aa {fixed(current.H, 4)} · aa {fixed(current.R, 4)}
    </text>
    <text x="15" y="270" fontSize="10.5" fontWeight="600" fill={PLATE.teal}>
      w̄ = {fixed(current.meanFitness, 4)} · eq q* = {fixed(equilibrium.qStar, 4)}
    </text>
    <text x="305" y="270" textAnchor="end" fontSize="10.5" fill={PLATE.rose}>
      {equilibrium.carrierRatioAtCurrent !== null ? `Aa/aa ${fixed(equilibrium.carrierRatioAtCurrent, 1)}×` : 'aa extinct'}
    </text>
  </Plate>
}
