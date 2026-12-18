import React from 'react'
import { FOLDED, MAX_DEPTH, reluState } from '../../../../lib/lab/spatial/models/relu-folding-regions'
import { PLATE, Plate, plotPoints, type PlateProps } from './plate'

/** Plate colours for creases by layer, matching amber, cyan and rose in the 3D scene. */
export const LAYER_INK = [PLATE.copper, PLATE.teal, PLATE.rose] as const
/** Series colours of the depth panel. Neither reuses a layer colour, so copper always means layer 1. */
export const FOLDED_INK = PLATE.violet
export const SEEDED_INK = PLATE.blue

const signed = (value: number, digits = 2) => `${value < 0 ? '−' : '+'}${Math.abs(value).toFixed(digits)}`

/**
 * Linked plate for the ReLU linear-region study.
 * Top: the output f along the white cut x₂ = const, a piecewise-linear profile whose knots are
 * coloured by the layer of the unit that switches there.
 * Bottom left: exact region counts of one hidden layer against width, on the curve
 * R₁(n) = 1 + n + n(n − 1)/2.
 * Bottom right: exact region counts against depth at the current width on a logarithmic axis, for
 * the folding construction and the seeded draw, with the bound for one layer of the same n·L units.
 */
export function ReluFoldingRegionsDiagram({ params, fraction }: PlateProps) {
  const state = reluState({ weights: params.weights, width: params.width, depth: params.depth }, fraction)
  const folded = state.weights === FOLDED || state.depth === 1

  // Profile panel: x₁ ∈ [−1, 1] across x ∈ [34, 306], f across y ∈ [108, 52].
  const values = state.profile.curve.map(([, value]) => value)
  const low = Math.min(...values)
  const high = Math.max(...values)
  const span = high - low < 1e-9 ? 1 : high - low
  const px = (t: number) => 34 + 272 * t
  const py = (value: number) => (high - low < 1e-9 ? 80 : 106 - (52 * (value - low)) / span)
  const profilePoints: [number, number][] = state.profile.curve.map(([t, value]) => [px(t), py(value)])

  // Width panel: n ∈ [1, 6] across x ∈ [34, 132], regions ∈ [0, 24] across y ∈ [226, 152].
  const wx = (n: number) => 34 + (98 * (n - 1)) / 5
  const wy = (count: number) => 226 - (74 * count) / 24
  const boundCurve: [number, number][] = Array.from({ length: 51 }, (_, i) => {
    const n = 1 + (5 * i) / 50
    return [wx(n), wy(1 + n + (n * (n - 1)) / 2)]
  })

  // Depth panel: L ∈ [1, 3] across x ∈ [196, 296], regions on log₁₀ from 1 to 1000 across y ∈ [226, 152].
  const dx = (depth: number) => 196 + (100 * (depth - 1)) / (MAX_DEPTH - 1)
  const dy = (count: number) => 226 - (74 * Math.log10(Math.max(1, count))) / 3
  const foldedPts: [number, number][] = state.byDepth.map(row => [dx(row.depth), dy(row.folded)])
  const seededPts: [number, number][] = state.byDepth.map(row => [dx(row.depth), dy(row.seeded)])
  const shallowPts: [number, number][] = state.byDepth.map(row => [dx(row.depth), dy(row.shallow)])
  const current = state.byDepth[state.depth - 1]

  const title =
    `ReLU network with ${state.depth} hidden ${state.depth === 1 ? 'layer' : 'layers'} of ${state.width} units ` +
    `(${state.depth === 1 ? 'base arrangement' : folded ? 'folding construction' : 'seeded draw'}): ` +
    `${state.regions} linear regions in the window from ${state.cells} activation cells, ` +
    `against at most ${state.shallowBound} for one layer of the same ${state.units} units ` +
    `and the product bound ${state.productBound}. ` +
    `Along the cut x₂ = ${signed(state.cut)} the output has ${state.profile.pieces} affine pieces, ` +
    `against at most ${state.shallowPieces} for one layer. ` +
    `At width ${state.width} the folding construction gives ${state.byDepth.map(row => row.folded).join(', ')} regions at depths 1, 2, 3 ` +
    `and the seeded draw gives ${state.byDepth.map(row => row.seeded).join(', ')}.`

  return (
    <Plate title={title} heading="Cut profile and region counts">
      <text x="15" y="42" fontSize="11">
        f along the cut x₂ = {signed(state.cut)} · {state.profile.pieces} pieces
      </text>
      <rect x={px(0)} y="50" width={px(1) - px(0)} height="60" fill="none" stroke={PLATE.guide} />
      {[0.25, 0.5, 0.75].map(t => (
        <path key={`pt-${t}`} d={`M${px(t)} 50V110`} stroke={PLATE.guide} strokeOpacity="0.5" strokeDasharray="2 3" />
      ))}
      {[-1, 0, 1].map(x1 => (
        <text key={`px-${x1}`} x={px((x1 + 1) / 2)} y="122" textAnchor="middle" fontSize="10.5">
          {x1 === 0 ? 'x₁ = 0' : x1 < 0 ? '−1' : '+1'}
        </text>
      ))}
      {high - low >= 1e-9 && (
        <>
          <text x={px(0) - 4} y={py(high) + 3.5} textAnchor="end" fontSize="10.5">
            {signed(high, 1)}
          </text>
          <text x={px(0) - 4} y={py(low) + 3.5} textAnchor="end" fontSize="10.5">
            {signed(low, 1)}
          </text>
        </>
      )}
      <polyline points={plotPoints(profilePoints)} fill="none" stroke={PLATE.ink} strokeWidth="1.6" strokeLinejoin="round" />
      {state.profile.knots.map((knot, i) => (
        <circle
          key={`knot-${i}`}
          cx={px(knot.t).toFixed(2)}
          cy={py(knot.value).toFixed(2)}
          r={state.profile.knots.length > 24 ? 1.9 : 2.7}
          fill={LAYER_INK[knot.layer - 1]}
          stroke={PLATE.paper}
          strokeWidth="0.8"
        />
      ))}

      <text x="15" y="141" fontSize="11">
        One layer by width n
      </text>
      <text x="176" y="141" fontSize="11">
        Width {state.width} by depth L (log)
      </text>

      <path d={`M${wx(1)} 152V226H${wx(6)}`} fill="none" stroke={PLATE.guide} />
      {[8, 16, 24].map(count => (
        <g key={`wy-${count}`}>
          <path d={`M${wx(1)} ${wy(count)}H${wx(6)}`} stroke={PLATE.guide} strokeOpacity="0.6" strokeDasharray="2 3" />
          <text x={wx(1) - 4} y={wy(count) + 3.5} textAnchor="end" fontSize="10.5">
            {count}
          </text>
        </g>
      ))}
      <polyline points={plotPoints(boundCurve)} fill="none" stroke={PLATE.muted} strokeWidth="1.2" strokeDasharray="4 3" />
      <text x={wx(6)} y="219" textAnchor="end" fontSize="10.5" fill={PLATE.muted}>
        dashed: R₁(n)
      </text>
      {state.byWidth.map(row => {
        const active = state.depth === 1 && row.width === state.width
        return (
          <g key={`w-${row.width}`}>
            <circle cx={wx(row.width)} cy={wy(row.regions)} r={active ? 4 : 2.8} fill={PLATE.violet} stroke={PLATE.paper} strokeWidth={active ? 1.4 : 0.8} />
            <text x={wx(row.width)} y="238" textAnchor="middle" fontSize="10.5">
              {row.width}
            </text>
            <text x={wx(row.width) - 4} y={wy(row.regions) - 5} textAnchor="end" fontSize="10.5" fill={PLATE.violet}>
              {row.regions}
            </text>
          </g>
        )
      })}

      <path d={`M${dx(1) - 8} 152V226H${dx(MAX_DEPTH) + 8}`} fill="none" stroke={PLATE.guide} />
      {[1, 10, 100, 1000].map(count => (
        <g key={`dy-${count}`}>
          {count > 1 && <path d={`M${dx(1) - 8} ${dy(count)}H${dx(MAX_DEPTH) + 8}`} stroke={PLATE.guide} strokeOpacity="0.6" strokeDasharray="2 3" />}
          <text x={dx(1) - 12} y={dy(count) + 3.5} textAnchor="end" fontSize="10.5">
            {count}
          </text>
        </g>
      ))}
      {state.byDepth.map(row => (
        <text key={`dl-${row.depth}`} x={dx(row.depth)} y="238" textAnchor="middle" fontSize="10.5">
          {row.depth}
        </text>
      ))}
      <polyline points={plotPoints(shallowPts)} fill="none" stroke={PLATE.muted} strokeWidth="1.2" strokeDasharray="4 3" />
      <polyline points={plotPoints(seededPts)} fill="none" stroke={SEEDED_INK} strokeWidth="1.4" />
      <polyline points={plotPoints(foldedPts)} fill="none" stroke={FOLDED_INK} strokeWidth="1.8" />
      {state.byDepth.map(row => (
        <g key={`dp-${row.depth}`}>
          <circle cx={dx(row.depth)} cy={dy(row.seeded)} r="2.4" fill={SEEDED_INK} stroke={PLATE.paper} strokeWidth="0.8" />
          <circle cx={dx(row.depth)} cy={dy(row.folded)} r="2.8" fill={FOLDED_INK} stroke={PLATE.paper} strokeWidth="0.8" />
        </g>
      ))}
      <circle
        cx={dx(state.depth)}
        cy={dy(state.regions)}
        r="4.6"
        fill="none"
        stroke={folded ? FOLDED_INK : SEEDED_INK}
        strokeWidth="1.6"
      />

      <text x="15" y="256" fontSize="11" fontWeight="600" fill={folded ? FOLDED_INK : SEEDED_INK}>
        {state.regions} regions · {state.depth} × {state.width} units
      </text>
      <text x="305" y="256" textAnchor="end" fontSize="11" fill={PLATE.muted}>
        dashed: one layer ≤ {state.shallowBound}
      </text>
      <text x="15" y="271" fontSize="11">
        <tspan fill={FOLDED_INK}>{`folded ${current.folded}`}</tspan>
        <tspan dx="4" fill={PLATE.ink}>
          ·
        </tspan>
        <tspan dx="4" fill={SEEDED_INK}>{`seeded ${current.seeded}`}</tspan>
      </text>
      <text x="305" y="271" textAnchor="end" fontSize="11" fill={PLATE.ink}>
        cut: one layer ≤ {state.shallowPieces} pieces
      </text>
    </Plate>
  )
}
