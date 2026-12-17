import React from 'react'
import {
  WORKED_N,
  WORKED_S,
  diffusionState,
  kimuraFixation,
  kimuraSingleMutant,
} from '../../../../lib/lab/spatial/models/wright-fisher-drift'
import { PLATE, Plate, plotPoints, type PlateProps } from './plate'

const signed = (value: number, digits: number) => {
  const abs = Math.abs(value).toFixed(digits)
  if (Number(abs) === 0) return '0.0'
  return `${value < 0 ? '−' : '+'}${abs}`
}

const REF_P_SAMPLES = Array.from({ length: 51 }, (_, i) => i / 50)
const REF_S_MAX = 0.05
const REF_S_SAMPLES = Array.from({ length: 51 }, (_, i) => (REF_S_MAX * i) / 50)

/**
 * Linked analytical plate:
 * Top panel: Kimura fixation probability u(p_0) against initial frequency p_0 for neutral,
 * positive, negative, and active scaled selection 2 N_e s, with exact discrete Wright-Fisher mark.
 * Bottom panel: single-mutant fixation probability u(1/(2N)) against selection coefficient s
 * at N = 1000 compared against Haldane's 2s asymptote, highlighting s = +0.02 -> 3.92%.
 */
export function WrightFisherDriftDiagram({ params, fraction }: PlateProps) {
  const selection = params.selection ?? 4
  const p0 = params.p0 ?? 0.1
  const state = diffusionState({ selection, p0 }, fraction)
  const uKimura = state.evolution.kimuraFixationProb
  const uDiscrete = state.evolution.discreteFixationProb
  const uWorked = kimuraSingleMutant(WORKED_N, WORKED_S)

  // Top panel: p_0 in [0, 1] -> x in [46, 302], u in [0, 1] -> y in [122, 50].
  const px = (p: number) => 46 + 256 * p
  const py = (u: number) => 122 - 72 * u
  const kimuraCurve = (gamma: number) =>
    plotPoints(REF_P_SAMPLES.map(p => [px(p), py(kimuraFixation(p, gamma))]))

  // Bottom panel: s in [0, 0.05] -> x in [46, 302], u in [0, 0.10] -> y in [222, 158].
  const sx = (s: number) => 46 + 256 * (s / REF_S_MAX)
  const sy = (u: number) => 222 - 64 * Math.min(1, u / 0.1)
  const singleCurve = plotPoints(REF_S_SAMPLES.map(s => [sx(s), sy(kimuraSingleMutant(WORKED_N, s))]))
  const haldaneLine = plotPoints([[sx(0), sy(0)], [sx(REF_S_MAX), sy(2 * REF_S_MAX)]])

  const workedX = sx(WORKED_S)
  const workedY = sy(uWorked)
  const showLiveSingle = state.singleMutantS >= 0 && state.singleMutantS <= REF_S_MAX

  const title =
    `At scaled selection 2 N_e s = ${signed(selection, 1)} and initial frequency p_0 = ${state.p0.toFixed(2)}, ` +
    `Kimura fixation probability is ${(uKimura * 100).toFixed(1)}% (exact discrete Wright-Fisher ${(uDiscrete * 100).toFixed(1)}%, ` +
    `extinction ${((1 - uKimura) * 100).toFixed(1)}%). ` +
    `At scaled time tau = ${state.tau.toFixed(2)}, ${(state.snapshot.extinctionMass * 100).toFixed(1)}% of replicates are extinct ` +
    `and ${(state.snapshot.fixationMass * 100).toFixed(1)}% are fixed. ` +
    `For a single new mutant at N = ${WORKED_N} with s = +0.02, fixation probability is ${(uWorked * 100).toFixed(2)}% ` +
    `(extinction ${((1 - uWorked) * 100).toFixed(2)}%) versus Haldane's 4.00% asymptote.`

  return (
    <Plate title={title} heading="Selection tilts the odds">
      <text x="15" y="42" fontSize="11">Kimura fixation u(p₀) vs initial frequency p₀</text>
      <rect x="46" y="50" width="256" height="72" fill="none" stroke={PLATE.guide} />
      <path d={`M46 ${py(0.5)}H302`} fill="none" stroke={PLATE.guide} strokeDasharray="2 3" />
      <path d={`M${px(0.5)} 50V122`} fill="none" stroke={PLATE.guide} strokeDasharray="2 3" />

      {[0, 0.5, 1].map(v => (
        <text key={`uy-${v}`} x="41" y={py(v) + 4} textAnchor="end" fontSize="10.5">{v === 0.5 ? '0.5' : String(v)}</text>
      ))}
      {[0, 0.5, 1].map(v => (
        <text key={`px-${v}`} x={px(v)} y="133" textAnchor="middle" fontSize="10.5">{v === 0.5 ? '0.5' : String(v)}</text>
      ))}

      <polyline points={kimuraCurve(-2)} fill="none" stroke={PLATE.rose} strokeWidth="1.25" />
      <polyline points={kimuraCurve(0)} fill="none" stroke={PLATE.muted} strokeWidth="1.2" strokeDasharray="3 3" />
      <polyline points={kimuraCurve(4)} fill="none" stroke={PLATE.olive} strokeWidth="1.25" />
      <polyline points={kimuraCurve(selection)} fill="none" stroke={PLATE.teal} strokeWidth="2.1" />

      <text x="128" y="69" fontSize="10.5" fill={PLATE.olive}>+4</text>
      <text x="195" y="92" fontSize="10.5" fill={PLATE.muted}>0</text>
      <text x="247" y="116" fontSize="10.5" fill={PLATE.rose}>−2</text>

      <path d={`M${px(state.p0).toFixed(2)} 122V${py(uKimura).toFixed(2)}`} fill="none" stroke={PLATE.teal} strokeDasharray="2 2" strokeOpacity="0.5" />
      <circle cx={px(state.p0)} cy={py(uKimura)} r="4.2" fill={PLATE.teal} stroke={PLATE.paper} strokeWidth="1.3" />
      {Math.abs(uDiscrete - uKimura) > 0.004 && (
        <circle cx={px(state.p0)} cy={py(uDiscrete)} r="3" fill="none" stroke={PLATE.violet} strokeWidth="1.2" />
      )}

      <text x="15" y="150" fontSize="11">Single mutant u(1/2N) vs s (N = 1000) · Haldane 2s</text>
      <rect x="46" y="158" width="256" height="64" fill="none" stroke={PLATE.guide} />
      <path d={`M46 ${sy(0.05)}H302`} fill="none" stroke={PLATE.guide} strokeDasharray="2 3" />

      {[0, 0.05, 0.1].map(v => (
        <text key={`sy-${v}`} x="41" y={sy(v) + 4} textAnchor="end" fontSize="10.5">{`${(v * 100).toFixed(0)}%`}</text>
      ))}
      {[0, 0.02, 0.05].map(v => (
        <text key={`sx-${v}`} x={sx(v)} y="233" textAnchor="middle" fontSize="10.5">{v === 0 ? '0' : v.toFixed(2)}</text>
      ))}

      <polyline points={haldaneLine} fill="none" stroke={PLATE.copper} strokeWidth="1.35" strokeDasharray="4 3" />
      <polyline points={singleCurve} fill="none" stroke={PLATE.blue} strokeWidth="1.9" />

      <text x="219" y="170" fontSize="10.5" fill={PLATE.copper}>2s</text>
      <text x="251" y="201" fontSize="10.5" fill={PLATE.blue}>Kimura</text>

      <path d={`M${workedX.toFixed(2)} 222V${workedY.toFixed(2)}H46`} fill="none" stroke={PLATE.copper} strokeDasharray="2 2" strokeOpacity="0.55" />
      <circle cx={workedX} cy={workedY} r="4" fill={PLATE.copper} stroke={PLATE.paper} strokeWidth="1.3" />
      <text x="156" y="213" fontSize="10.5" fill={PLATE.copper} fontWeight="600">s = 0.02: 3.92%</text>

      {showLiveSingle && (
        <circle
          cx={sx(state.singleMutantS)}
          cy={sy(state.singleMutantFixation)}
          r="3.2"
          fill={PLATE.teal}
          stroke={PLATE.paper}
          strokeWidth="1.1"
        />
      )}

      <text x="15" y="251" fontSize="11" fill={PLATE.teal} fontWeight="600">
        {`2Nₑs ${signed(selection, 1)}, p₀ ${state.p0.toFixed(2)} · u ${(uKimura * 100).toFixed(1)}% (WF ${(uDiscrete * 100).toFixed(1)}%)`}
      </text>
      <text x="15" y="268" fontSize="10.5" fill={PLATE.copper}>
        s +0.02, N 1000: u 3.92% · 96.08% lost
      </text>
      <text x="305" y="268" textAnchor="end" fontSize="10.5" fill={PLATE.ink}>
        {`τ ${state.tau.toFixed(2)}`}
      </text>
    </Plate>
  )
}
