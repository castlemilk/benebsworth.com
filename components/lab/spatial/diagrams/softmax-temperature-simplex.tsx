import React from 'react'
import { LOG10_T_MAX, LOG10_T_MIN, simplexState } from '../../../../lib/lab/spatial/models/softmax-temperature-simplex'
import { PLATE, Plate, plotPoints, type PlateProps } from './plate'

const formatT = (T: number) => (T < 1 ? T.toFixed(2) : T < 9.95 ? T.toFixed(2) : T.toFixed(1))
const formatSigned = (v: number, digits: number) => `${v < 0 ? '−' : '+'}${Math.abs(v).toFixed(digits)}`
const formatNumber = (v: number, digits: number) => `${v < 0 ? '−' : ''}${Math.abs(v).toFixed(digits)}`

/**
 * Linked 320 × 278 paper plate:
 * - Upper panel: softmax probabilities p₁, p₂, p₃ against log₁₀(T) from −1 (T = 0.1) to +1 (T = 10).
 * - Lower panel: normalised entropy H(p) / ln 3 (left axis) and perplexity exp(H(p)) (right axis).
 * Marks both T = 1 and the active timeline temperature, plus any interior runner-up peak p₂(T_peak).
 */
export function SoftmaxTemperatureSimplexDiagram({ params, fraction }: PlateProps) {
  const state = simplexState({ gap1: params.gap1, gap2: params.gap2, shift: params.shift }, fraction)
  const xLeft = 40, xRight = 264, xSpan = xRight - xLeft
  const px = (log10T: number) => xLeft + xSpan * ((log10T - LOG10_T_MIN) / (LOG10_T_MAX - LOG10_T_MIN))

  // Upper panel: probabilities in [0, 1].
  const pTop = 49, pBottom = 121, pHeight = pBottom - pTop
  const py = (prob: number) => pBottom - pHeight * prob

  // Lower panel: normalised entropy in [0, 1] (left) and perplexity in [1, 3] (right).
  const eTop = 149, eBottom = 217, eHeight = eBottom - eTop
  const hy = (normH: number) => eBottom - eHeight * normH
  const qy = (perp: number) => eBottom - eHeight * ((perp - 1) / 2)

  const xOne = px(0)
  const xActive = px(state.log10T)

  const curveP1 = plotPoints(state.sweep.map(s => [px(s.log10T), py(s.p[0])]))
  const curveP2 = plotPoints(state.sweep.map(s => [px(s.log10T), py(s.p[1])]))
  const curveP3 = plotPoints(state.sweep.map(s => [px(s.log10T), py(s.p[2])]))
  const curveH = plotPoints(state.sweep.map(s => [px(s.log10T), hy(s.normalisedEntropy)]))
  const curvePerp = plotPoints(state.sweep.map(s => [px(s.log10T), qy(s.perplexity)]))

  const peakInRange = state.runnerUpPeak && state.runnerUpPeak.log10T >= LOG10_T_MIN && state.runnerUpPeak.log10T <= LOG10_T_MAX
    ? state.runnerUpPeak
    : null

  const title = `At temperature T = ${formatT(state.T)} with logit gaps ${state.controls.gap1.toFixed(1)} and ${state.controls.gap2.toFixed(1)} and shift ${formatSigned(state.controls.shift, 1)}, softmax probabilities are p1 = ${state.p[0].toFixed(3)}, p2 = ${state.p[1].toFixed(3)} and p3 = ${state.p[2].toFixed(3)}, normalised entropy H / ln 3 is ${(state.normalisedEntropy * 100).toFixed(1)}%, perplexity exp(H) is ${state.perplexity.toFixed(2)}, and Gibbs free energy is ${formatNumber(state.freeEnergy, 3)}.`

  return (
    <Plate title={title} heading="Cooling the simplex">
      <text x="15" y="42" fontSize="11.5">Probabilities p₁, p₂, p₃ against log₁₀ T</text>
      <rect x={xLeft} y={pTop} width={xSpan} height={pHeight} fill="none" stroke={PLATE.guide} />
      <path d={`M${xLeft} ${py(1 / 3).toFixed(2)}H${xRight}`} stroke={PLATE.guide} strokeDasharray="2 3" />
      <path d={`M${xOne.toFixed(2)} ${pTop}V${pBottom}`} stroke={PLATE.guide} strokeDasharray="3 3" />
      <path d={`M${xActive.toFixed(2)} ${pTop}V${pBottom}`} stroke={PLATE.ink} strokeOpacity="0.45" strokeDasharray="2 2" />
      {[
        { label: '1', y: py(1) + 4 },
        { label: '⅓', y: py(1 / 3) + 4 },
        { label: '0', y: py(0) + 4 },
      ].map(tick => (
        <text key={tick.label} x={xLeft - 5} y={tick.y.toFixed(2)} textAnchor="end" fontSize="10.5">{tick.label}</text>
      ))}
      <polyline points={curveP3} fill="none" stroke={PLATE.violet} strokeWidth="1.6" />
      <polyline points={curveP2} fill="none" stroke={PLATE.teal} strokeWidth="1.8" />
      <polyline points={curveP1} fill="none" stroke={PLATE.copper} strokeWidth="1.8" />
      {peakInRange && (
        <circle
          cx={px(peakInRange.log10T).toFixed(2)}
          cy={py(peakInRange.p[1]).toFixed(2)}
          r="3.8"
          fill={PLATE.paper}
          stroke={PLATE.teal}
          strokeWidth="1.5"
        />
      )}
      <circle cx={xActive.toFixed(2)} cy={py(state.p[2]).toFixed(2)} r="3.2" fill={PLATE.violet} stroke={PLATE.paper} strokeWidth="1.2" />
      <circle cx={xActive.toFixed(2)} cy={py(state.p[1]).toFixed(2)} r="3.2" fill={PLATE.teal} stroke={PLATE.paper} strokeWidth="1.2" />
      <circle cx={xActive.toFixed(2)} cy={py(state.p[0]).toFixed(2)} r="3.4" fill={PLATE.copper} stroke={PLATE.paper} strokeWidth="1.2" />
      {[
        { label: 'p₁', color: PLATE.copper, y: 66 },
        { label: 'p₂', color: PLATE.teal, y: 87 },
        { label: 'p₃', color: PLATE.violet, y: 108 },
      ].map(item => (
        <g key={item.label}>
          <circle cx="276" cy={item.y - 3.5} r="3.2" fill={item.color} />
          <text x="284" y={item.y} fontSize="11" fontWeight="600" fill={item.color}>{item.label}</text>
        </g>
      ))}

      <text x="15" y="141" fontSize="11">
        <tspan fill={PLATE.blue} fontWeight="600">H / ln 3</tspan>
        {' (left) · '}
        <tspan fill={PLATE.rose} fontWeight="600">perplexity exp H</tspan>
        {' (right)'}
      </text>
      <rect x={xLeft} y={eTop} width={xSpan} height={eHeight} fill="none" stroke={PLATE.guide} />
      <path d={`M${xLeft} ${hy(0.5).toFixed(2)}H${xRight}`} stroke={PLATE.guide} strokeDasharray="2 3" />
      <path d={`M${xOne.toFixed(2)} ${eTop}V${eBottom}`} stroke={PLATE.guide} strokeDasharray="3 3" />
      <path d={`M${xActive.toFixed(2)} ${eTop}V${eBottom}`} stroke={PLATE.ink} strokeOpacity="0.45" strokeDasharray="2 2" />
      {[
        { label: '1.0', y: hy(1) + 4 },
        { label: '0.5', y: hy(0.5) + 4 },
        { label: '0', y: hy(0) + 4 },
      ].map(tick => (
        <text key={`h-${tick.label}`} x={xLeft - 5} y={tick.y.toFixed(2)} textAnchor="end" fontSize="10.5" fill={PLATE.blue}>{tick.label}</text>
      ))}
      {[
        { label: '3.0', y: qy(3) + 4 },
        { label: '2.0', y: qy(2) + 4 },
        { label: '1.0', y: qy(1) + 4 },
      ].map(tick => (
        <text key={`q-${tick.label}`} x={xRight + 5} y={tick.y.toFixed(2)} textAnchor="start" fontSize="10.5" fill={PLATE.rose}>{tick.label}</text>
      ))}
      <polyline points={curveH} fill="none" stroke={PLATE.blue} strokeWidth="1.8" />
      <polyline points={curvePerp} fill="none" stroke={PLATE.rose} strokeWidth="1.7" strokeDasharray="4 2" />
      <circle cx={xActive.toFixed(2)} cy={hy(state.normalisedEntropy).toFixed(2)} r="3.2" fill={PLATE.blue} stroke={PLATE.paper} strokeWidth="1.2" />
      <circle cx={xActive.toFixed(2)} cy={qy(state.perplexity).toFixed(2)} r="3.2" fill={PLATE.rose} stroke={PLATE.paper} strokeWidth="1.2" />

      <text x={xLeft} y="233" textAnchor="start" fontSize="10.5" fill={PLATE.muted}>−1 (T 0.1)</text>
      <text x={xOne.toFixed(2)} y="233" textAnchor="middle" fontSize="10.5" fill={PLATE.ink}>0 (T = 1)</text>
      <text x={xRight} y="233" textAnchor="end" fontSize="10.5" fill={PLATE.muted}>+1 (T 10)</text>

      <text x="15" y="252" fontSize="11" fontWeight="600" fill={PLATE.ink}>
        T = {formatT(state.T)} · p = ({state.p[0].toFixed(3)}, {state.p[1].toFixed(3)}, {state.p[2].toFixed(3)})
      </text>
      <text x="15" y="268" fontSize="11" fill={PLATE.blue}>
        H/ln 3 {(state.normalisedEntropy * 100).toFixed(1)}% · exp H {state.perplexity.toFixed(2)}
      </text>
      <text x="305" y="268" textAnchor="end" fontSize="11" fontWeight="600" fill={PLATE.copper}>
        Φ = {formatNumber(state.freeEnergy, 3)}
      </text>
    </Plate>
  )
}
