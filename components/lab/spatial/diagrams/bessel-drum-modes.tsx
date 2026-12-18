import React from 'react'
import {
  besselJ,
  besselPeak,
  besselZero,
  drumState,
  modeSubscript,
  modesBelow,
  subscriptDigit,
} from '../../../../lib/lab/spatial/models/bessel-drum-modes'
import { PLATE, Plate, plotPoints, type PlateProps } from './plate'

/** Largest kr drawn in the radial panel; it covers j₄₃ = 14.37, the highest zero the controls reach. */
const X_MAX = 15.2
/** Frequency ratios shown on the ladder. */
const RATIO_MIN = 0.75
const RATIO_MAX = 6.3
const LADDER = modesBelow(RATIO_MAX)

/**
 * Linked ink-on-paper plate for the drumhead modes.
 * - Top panel: the radial profile J_m(kr) against kr, which is the shape along θ = 0 at release. The solid
 *   part runs from the centre to the rim at kr = j_mn, coloured by the side of the rest plane each lobe
 *   started on (violet above, copper below, as in the scene at the Release stop; at later times the scene
 *   colours follow the current sign while this panel keeps the release shape). The dashed part shows the
 *   function carrying on past the rim.
 *   Grid lines at multiples of π show where the zeros of a sine would sit.
 * - Bottom panel: every partial of the drum against the harmonics of a string on one frequency axis.
 * - Dials: cycles completed by the drum mode and by the nearest string harmonic at the timeline instant.
 */
export function BesselDrumModesDiagram({ params, fraction }: PlateProps) {
  const state = drumState({ m: params.m, n: params.n, mix: params.mix }, fraction)
  const { m, n, zero, ratio, harmonic } = state
  const sub = modeSubscript(m, n)
  const peak = besselPeak(m).value

  // Top panel: normalised J_m(kr) for kr from 0 to X_MAX.
  const xLeft = 30, xRight = 306
  const top0 = 50, top1 = 118
  const vMin = -0.8, vMax = 1.05
  const px = (x: number) => xLeft + ((xRight - xLeft) * Math.min(X_MAX, Math.max(0, x))) / X_MAX
  const py = (v: number) => top1 - ((top1 - top0) * (Math.min(vMax, Math.max(vMin, v)) - vMin)) / (vMax - vMin)
  const profile = (x: number) => besselJ(m, x) / peak
  const sample = (from: number, to: number, count: number): [number, number][] =>
    Array.from({ length: count + 1 }, (_, i) => {
      const x = from + ((to - from) * i) / count
      return [px(x), py(profile(x))]
    })

  const zeros: number[] = []
  for (let k = 1; besselZero(m, k) <= X_MAX; k++) zeros.push(besselZero(m, k))
  const lobeEdges = [0, ...zeros.slice(0, n)]
  const lobes = lobeEdges.slice(0, -1).map((from, k) => ({ points: sample(from, lobeEdges[k + 1], 26), up: k % 2 === 0 }))
  const beyond = sample(zero, X_MAX, Math.max(2, Math.round((X_MAX - zero) * 6)))
  const rimX = px(zero)
  const rimLabelRight = rimX < 190

  // Bottom panel: the drum's partials and a string's harmonics on one axis of f / f₀₁.
  const ladderLeft = 46, ladderRight = 306
  const rx = (value: number) => ladderLeft + ((ladderRight - ladderLeft) * (value - RATIO_MIN)) / (RATIO_MAX - RATIO_MIN)
  const drum0 = 151, drum1 = 166
  const string0 = 177, string1 = 192
  const gapY = 171.5
  const selectedX = rx(ratio)
  const harmonicX = rx(harmonic)

  // Phase dials: the hand starts at twelve o'clock and turns clockwise once per cycle.
  const dial = (cx: number, cy: number, phaseDeg: number, color: string) => {
    const angle = (phaseDeg * Math.PI) / 180
    const r = 9
    return (
      <g>
        <circle cx={cx} cy={cy} r={r} fill="none" stroke={PLATE.guide} strokeWidth="1.2" />
        <path d={`M${cx} ${cy - r - 2.5}V${cy - r + 2.5}`} stroke={PLATE.ink} strokeWidth="1.2" />
        <path d={`M${cx} ${cy}L${(cx + r * Math.sin(angle)).toFixed(2)} ${(cy - r * Math.cos(angle)).toFixed(2)}`} stroke={color} strokeWidth="2" strokeLinecap="round" />
        <circle cx={cx} cy={cy} r="1.6" fill={color} />
      </g>
    )
  }

  const diameters = `${m} nodal diameter${m === 1 ? '' : 's'}`
  const circles = `${n - 1} inner nodal circle${n === 2 ? '' : 's'}`
  const mistuning = state.isFundamental
    ? 'the fundamental itself'
    : `${Math.abs(state.mistuningCents).toFixed(1)} cents ${state.mistuningCents < 0 ? 'below' : 'above'} harmonic ${harmonic}`
  const elapsed = `${state.tau.toFixed(2)} T₀₁`
  const title = `Mode (${m}, ${n}) of an ideal drumhead has ${diameters} and ${circles}, with its rim on the Bessel zero j${sub} = ${zero.toFixed(4)}. Its frequency is ${ratio.toFixed(4)} times the fundamental, ${mistuning}; on the worked drumhead that is ${state.fmnHz.toFixed(2)} Hz against a fundamental of ${state.f01Hz.toFixed(2)} Hz. After ${state.tau.toFixed(2)} fundamental periods it has completed ${state.drumCycles.toFixed(3)} cycles (phase ${state.drumPhaseDeg.toFixed(1)}°), while harmonic ${harmonic} of a string has completed ${state.stringCycles.toFixed(3)} (phase ${state.stringPhaseDeg.toFixed(1)}°).`

  return (
    <Plate title={title} heading="Zeros that miss the integers">
      {/* Top panel: radial profile */}
      <text x="15" y="42" fontSize="11.5">Release shape J{subscriptDigit(m)}(kr), solid from centre to rim</text>
      <rect x={xLeft} y={top0} width={xRight - xLeft} height={top1 - top0} fill="none" stroke={PLATE.guide} />
      {[1, 2, 3, 4].map(k => {
        const x = px(k * Math.PI)
        return (
          <g key={k}>
            <path d={`M${x.toFixed(2)} ${top0}V${top1}`} stroke={PLATE.guide} strokeOpacity="0.6" strokeDasharray="2 3" />
            <text x={x} y={top1 + 11} textAnchor="middle" fontSize="10.5" fill={PLATE.muted}>{k === 1 ? 'π' : `${k}π`}</text>
          </g>
        )
      })}
      <text x={xLeft} y={top1 + 11} textAnchor="middle" fontSize="10.5" fill={PLATE.muted}>0</text>
      <text x={xRight} y={top1 + 11} textAnchor="end" fontSize="10.5" fill={PLATE.muted}>kr</text>
      <path d={`M${xLeft} ${py(0).toFixed(2)}H${xRight}`} stroke={PLATE.ink} strokeOpacity="0.55" />
      <polyline points={plotPoints(beyond)} fill="none" stroke={PLATE.muted} strokeWidth="1.2" strokeDasharray="3 3" />
      {lobes.map((lobe, k) => (
        <polyline key={k} points={plotPoints(lobe.points)} fill="none" stroke={lobe.up ? PLATE.violet : PLATE.copper} strokeWidth="2" />
      ))}
      <path d={`M${rimX.toFixed(2)} ${top0}V${top1}`} stroke={PLATE.ink} strokeWidth="1.1" />
      {zeros.map((value, k) => (
        <circle
          key={value}
          cx={px(value)}
          cy={py(0)}
          r={k + 1 === n ? 3.6 : 3}
          fill={k + 1 === n ? PLATE.ink : PLATE.paper}
          stroke={k + 1 <= n ? PLATE.ink : PLATE.muted}
          strokeWidth="1.3"
        />
      ))}
      <text x={rimLabelRight ? rimX + 6 : rimX - 6} y={top0 + 11} textAnchor={rimLabelRight ? 'start' : 'end'} fontSize="10.5" fontWeight="600">
        rim: j{sub} = {zero.toFixed(4)}
      </text>

      {/* Bottom panel: partial ladder */}
      <text x="15" y="142" fontSize="11.5">Partials as multiples of f₀₁</text>
      <text x="305" y="142" textAnchor="end" fontSize="11" fontWeight="600">({m}, {n}) at {ratio.toFixed(4)}</text>
      <text x={ladderLeft - 6} y={drum1 - 4} textAnchor="end" fontSize="10.5" fill={PLATE.violet}>drum</text>
      <text x={ladderLeft - 6} y={string1 - 4} textAnchor="end" fontSize="10.5" fill={PLATE.teal}>string</text>
      <path d={`M${ladderLeft} ${drum1 + 0.5}H${ladderRight}`} stroke={PLATE.guide} />
      <path d={`M${ladderLeft} ${string1 + 0.5}H${ladderRight}`} stroke={PLATE.guide} />
      {LADDER.map(mode => (
        <path key={`${mode.m}-${mode.n}`} d={`M${rx(mode.ratio).toFixed(2)} ${drum0}V${drum1}`} stroke={PLATE.violet} strokeWidth="1.3" strokeOpacity="0.85" />
      ))}
      {[1, 2, 3, 4, 5, 6].map(p => (
        <g key={p}>
          <path d={`M${rx(p).toFixed(2)} ${string0}V${string1}`} stroke={PLATE.teal} strokeWidth={p === harmonic ? 3.2 : 1.8} />
          <text x={rx(p)} y="204" textAnchor="middle" fontSize="10.5" fill={p === harmonic ? PLATE.teal : PLATE.ink} fontWeight={p === harmonic ? '600' : undefined}>{p}</text>
        </g>
      ))}
      <path d={`M${selectedX.toFixed(2)} ${drum0 - 4}V${string1}`} stroke={PLATE.ink} strokeOpacity="0.4" strokeDasharray="1.5 2.5" />
      <path d={`M${selectedX.toFixed(2)} ${drum0 - 4}V${drum1}`} stroke={PLATE.ink} strokeWidth="2.6" />
      {!state.isFundamental && <path d={`M${selectedX.toFixed(2)} ${gapY}H${harmonicX.toFixed(2)}`} stroke={PLATE.ink} strokeWidth="1.4" />}

      {/* Phase dials */}
      {dial(26, 226, state.drumPhaseDeg, PLATE.violet)}
      <text x="41" y="230" fontSize="10.5" fill={PLATE.violet}>drum {state.drumCycles.toFixed(3)} cycles</text>
      {dial(180, 226, state.stringPhaseDeg, PLATE.teal)}
      <text x="195" y="230" fontSize="10.5" fill={PLATE.teal}>string {state.stringCycles.toFixed(3)} cycles</text>

      {/* Footer quantitative summary */}
      <text x="15" y="254" fontSize="11" fontWeight="600">
        {state.isFundamental ? `(0, 1): ${mistuning}` : `(${m}, ${n}): ${mistuning}`}
      </text>
      <text x="305" y="254" textAnchor="end" fontSize="11" fill={PLATE.muted}>t = {elapsed}</text>
      <text x="15" y="270" fontSize="11" fill={PLATE.muted}>
        {state.isFundamental
          ? `f₀₁ = ${state.f01Hz.toFixed(2)} Hz on the worked drumhead`
          : `f₀₁ = ${state.f01Hz.toFixed(2)} Hz · f${sub} = ${state.fmnHz.toFixed(2)} Hz`}
      </text>
    </Plate>
  )
}
