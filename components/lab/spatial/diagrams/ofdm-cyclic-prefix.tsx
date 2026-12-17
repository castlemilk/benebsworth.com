import React from 'react'
import { MAX_CP, ofdmState, subcarrierSpectrum } from '../../../../lib/lab/spatial/models/ofdm-cyclic-prefix'
import { PLATE, Plate, plotPoints, type PlateProps } from './plate'

const SUBCARRIER_COLOURS = [PLATE.teal, PLATE.blue, PLATE.violet, PLATE.copper] as const

/**
 * Linked plate for the OFDM cyclic-prefix study.
 * Top: exact discrete-time Dirichlet spectra |W_k(f)| of subcarriers k = 1..4, whose peaks sit
 * directly over every neighbour's zero crossings.
 * Bottom: RMS EVM (%) across cyclic prefix length L_cp = 0..6 showing the vertical cliff to 0%
 * at L_cp = L_ch − 1, contrasted with a silent (zero-padded) guard interval of the same length.
 */
export function OfdmCyclicPrefixDiagram({ params, fraction }: PlateProps) {
  const state = ofdmState({ cp: params.cp, taps: params.taps, echo: params.echo }, fraction)

  // Top panel: frequency f / Δf ∈ [0, 5] across x ∈ [34, 304], magnitude [0, 1] across y ∈ [111, 49].
  const sx = (f: number) => 34 + (270 * f) / 5
  const sy = (mag: number) => 111 - 62 * Math.max(0, Math.min(1, mag))
  const samples = 125
  const spectra = [1, 2, 3, 4].map((k, idx) => ({
    k,
    color: SUBCARRIER_COLOURS[idx],
    points: Array.from({ length: samples + 1 }, (_, i): [number, number] => {
      const f = (5 * i) / samples
      return [sx(f), sy(subcarrierSpectrum(k, f))]
    }),
  }))

  // Bottom panel: L_cp ∈ [0, 6] across x ∈ [44, 300], RMS EVM (%) across y ∈ [214, 152].
  const peakEvm = Math.max(...state.evmCurve, ...state.zeroPadCurve, 1)
  const yMax = Math.max(40, Math.ceil(peakEvm / 10) * 10)
  const ex = (len: number) => 44 + (256 * len) / MAX_CP
  const ey = (pct: number) => 214 - (62 * Math.min(yMax, Math.max(0, pct))) / yMax

  const cpPoints = state.evmCurve.map((pct, len): [number, number] => [ex(len), ey(pct)])
  const zpPoints = state.zeroPadCurve.map((pct, len): [number, number] => [ex(len), ey(pct)])
  const thresholdX = ex(state.delaySpread)
  const thresholdLabelRight = state.delaySpread <= 4
  const evmLabel = state.evmPct < 1e-11 ? '0.000% (exact)' : `${state.evmPct.toFixed(2)}%`
  const title =
    `16-subcarrier QPSK OFDM over a ${state.taps}-tap multipath channel (excess delay ${state.delaySpread} samples, echo ${state.echo.toFixed(2)}) with cyclic prefix L_cp = ${state.cp} samples. ` +
    `RMS EVM is ${state.evmPct < 1e-11 ? '0.000%' : `${state.evmPct.toFixed(2)}%`} (ISI ${state.isiPct.toFixed(1)}%, ICI ${state.iciPct.toFixed(1)}%), ` +
    `versus ${state.zeroPadEvmPct.toFixed(2)}% for a silent zero-padded guard of the same length; payload efficiency is ${state.efficiencyPct.toFixed(1)}%.`

  return <Plate title={title} heading="Orthogonal bins & CP cliff">
    <text x="15" y="41" fontSize="11">Subcarrier spectra |Wₖ(f)| vs f / Δf · peaks at zeros</text>
    <rect x={sx(0)} y={sy(1)} width={sx(5) - sx(0)} height={sy(0) - sy(1)} fill="none" stroke={PLATE.guide} />
    <path d={`M${sx(0)} ${sy(0.5)}H${sx(5)}`} stroke={PLATE.guide} strokeDasharray="2 3" />
    {[1, 2, 3, 4].map(k => (
      <path key={`grid-${k}`} d={`M${sx(k)} ${sy(1)}V${sy(0)}`} stroke={PLATE.guide} strokeDasharray="2 3" />
    ))}
    <text x="29" y={sy(1) + 4} textAnchor="end" fontSize="10.5">1</text>
    <text x="29" y={sy(0) + 4} textAnchor="end" fontSize="10.5">0</text>
    {spectra.map(curve => (
      <polyline key={curve.k} points={plotPoints(curve.points)} fill="none" stroke={curve.color} strokeWidth="1.4" />
    ))}
    {spectra.map(curve => (
      <g key={`marks-${curve.k}`}>
        <circle cx={sx(curve.k)} cy={sy(1)} r="2.7" fill={curve.color} />
        <circle cx={sx(curve.k)} cy={sy(0)} r="2.1" fill={PLATE.paper} stroke={PLATE.ink} strokeWidth="1" />
      </g>
    ))}
    {[0, 1, 2, 3, 4, 5].map(f => (
      <text key={`tick-${f}`} x={sx(f)} y="124" textAnchor="middle" fontSize="10.5">{f}</text>
    ))}

    <text x="15" y="142" fontSize="11">RMS EVM (%) vs prefix L_cp · dashed: silent guard</text>
    {[0, yMax / 2, yMax].map(val => (
      <g key={`ey-${val}`}>
        <path d={`M${ex(0)} ${ey(val)}H${ex(MAX_CP)}`} stroke={PLATE.guide} />
        <text x="39" y={ey(val) + 4} textAnchor="end" fontSize="10.5">{val === yMax ? `${val}%` : `${val}`}</text>
      </g>
    ))}
    <path d={`M${thresholdX} ${ey(yMax)}V${ey(0)}`} stroke={PLATE.olive} strokeWidth="1.2" strokeDasharray="3 2" />
    <text
      x={thresholdLabelRight ? thresholdX + 5 : thresholdX - 5}
      y="164"
      textAnchor={thresholdLabelRight ? 'start' : 'end'}
      fontSize="10.5"
      fill={PLATE.olive}
      fontWeight="600"
    >
      L_ch−1={state.delaySpread}
    </text>
    <polyline
      points={plotPoints(zpPoints)}
      fill="none"
      stroke={PLATE.copper}
      strokeWidth="1.35"
      strokeDasharray="4 3"
      strokeOpacity="0.85"
    />
    <polyline points={plotPoints(cpPoints)} fill="none" stroke={PLATE.teal} strokeWidth="1.9" />
    {state.evmCurve.map((pct, len) => (
      <g key={`cp-${len}`}>
        <circle cx={ex(len)} cy={ey(pct)} r="2.6" fill={PLATE.teal} />
        <text x={ex(len)} y="227" textAnchor="middle" fontSize="10.5">{len}</text>
      </g>
    ))}
    <circle
      cx={ex(state.cp)}
      cy={ey(state.evmPct)}
      r="4.5"
      fill={state.isProtected ? PLATE.teal : PLATE.copper}
      stroke={PLATE.paper}
      strokeWidth="1.5"
    />

    <text x="15" y="248" fontSize="11" fontWeight="600" fill={state.isProtected ? PLATE.teal : PLATE.copper}>
      CP EVM: {evmLabel} · ISI {state.isiPct.toFixed(1)}% · ICI {state.iciPct.toFixed(1)}%
    </text>
    <text x="15" y="266" fontSize="11" fill={PLATE.copper}>Silent guard: {state.zeroPadEvmPct.toFixed(1)}%</text>
    <text x="305" y="266" textAnchor="end" fontSize="11">L_cp {state.cp} vs {state.delaySpread} · η {state.efficiencyPct.toFixed(1)}%</text>
  </Plate>
}
