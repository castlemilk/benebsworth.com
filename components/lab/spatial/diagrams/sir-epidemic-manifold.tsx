import React from 'react'
import { finalSizeSweep, sirFrameState } from '../../../../lib/lab/spatial/models/sir-epidemic-manifold'
import { PLATE, Plate, plotPoints, type PlateProps } from './plate'

const pct1 = (v: number) => `${(v * 100).toFixed(1)}%`
const pct2 = (v: number) => `${(v * 100).toFixed(2)}%`

/**
 * Linked plate for the SIR epidemic manifold: time series S(τ), I(τ), R(τ) marking the exact peak
 * at S = 1/R₀, above final epidemic size R∞(R₀) against the dashed herd-immunity threshold
 * h = 1 − 1/R₀ with the shaded epidemic overshoot region.
 */
export function SirEpidemicManifoldDiagram({ params, fraction }: PlateProps) {
  const state = sirFrameState({ r0: params.r0, v0: params.v0 }, fraction)
  const { trajectory: traj } = state

  // Panel 1: time series S(τ), I(τ), R(τ) over [0, tWindow].
  const left = 44
  const right = 306
  const top1 = 50
  const bot1 = 126
  const tx = (t: number) => left + (right - left) * Math.min(1, Math.max(0, t / traj.tWindow))
  const ty = (v: number) => bot1 - (bot1 - top1) * Math.min(1, Math.max(0, v))

  const stride = Math.max(1, Math.floor(traj.samples.length / 88))
  const sampled = traj.samples.filter((_, idx) => idx % stride === 0 || idx === traj.samples.length - 1)
  const sLine = plotPoints(sampled.map(p => [tx(p.t), ty(p.s)]))
  const iLine = plotPoints(sampled.map(p => [tx(p.t), ty(p.i)]))
  const rLine = plotPoints(sampled.map(p => [tx(p.t), ty(p.r)]))
  const sStarY = ty(traj.sStar)
  const sStarLabelY = sStarY < top1 + 14 ? sStarY + 11 : sStarY - 3

  // Panel 2: final epidemic size R∞ vs R₀ ∈ [1, 6] alongside h = 1 − 1/R₀ with shaded overshoot.
  const top2 = 162
  const bot2 = 228
  const rx = (r0: number) => left + (right - left) * Math.min(1, Math.max(0, (r0 - 1) / 5))
  const ry = (v: number) => bot2 - (bot2 - top2) * Math.min(1, Math.max(0, v))

  const sweep = finalSizeSweep(traj.v0)
  const hLine = plotPoints(sweep.map(p => [rx(p.r0), ry(p.herdImmunity)]))
  const rInfLine = plotPoints(sweep.map(p => [rx(p.r0), ry(p.finalR)]))
  const overPoints = sweep.filter(p => p.supercritical && p.finalR > p.herdImmunity)
  const overshootPolygon = overPoints.length >= 2
    ? plotPoints([
        ...overPoints.map((p): [number, number] => [rx(p.r0), ry(p.finalR)]),
        ...overPoints.slice().reverse().map((p): [number, number] => [rx(p.r0), ry(p.herdImmunity)]),
      ])
    : ''

  const title = traj.supercritical
    ? `Kermack-McKendrick SIR outbreak at R₀ = ${traj.r0.toFixed(1)} and pre-existing immunity v₀ = ${pct1(traj.v0)}. At τ = ${state.time.toFixed(2)} infectious periods, S = ${pct1(state.s)}, I = ${pct1(state.i)} and R = ${pct1(state.r)} (R_eff = ${state.rEff.toFixed(2)}). Herd immunity is h = ${pct1(traj.herdImmunity)} (S* = ${pct1(traj.sStar)}), peak infection reaches I_max = ${pct1(traj.peakI)} at S = 1/R₀, and final epidemic size reaches R∞ = ${pct2(traj.finalR)}, an overshoot of ${(traj.overshoot * 100).toFixed(1)} percentage points past herd immunity.`
    : `Kermack-McKendrick SIR system at R₀ = ${traj.r0.toFixed(1)} and pre-existing immunity v₀ = ${pct1(traj.v0)} (S₀ = ${pct1(traj.s0)} below S* = ${pct1(traj.sStar)}, R_eff(0) = ${traj.rEff0.toFixed(2)}). At τ = ${state.time.toFixed(2)} infectious periods, S = ${pct1(state.s)}, I = ${pct1(state.i)} and R = ${pct1(state.r)}. With zero epidemic growth, peak I stays at ${pct1(traj.peakI)}, final R∞ is ${pct2(traj.finalR)}, and overshoot is 0.0 percentage points.`

  const midT = traj.tWindow / 2
  const midLabel = traj.tWindow < 10 ? midT.toFixed(1) : midT.toFixed(0)

  return <Plate title={title} heading="Peak, threshold and overshoot">
    {/* Panel 1 header */}
    <text x="15" y="41" fontSize="11">Time series · R₀ = {traj.r0.toFixed(1)}, v₀ = {(traj.v0 * 100).toFixed(0)}%</text>
    <text x={right} y="41" textAnchor="end" fontSize="11">
      <tspan fill={PLATE.blue} fontWeight="600">S</tspan>
      <tspan dx="3" fill={PLATE.muted}>·</tspan>
      <tspan dx="3" fill={PLATE.copper} fontWeight="600">I</tspan>
      <tspan dx="3" fill={PLATE.muted}>·</tspan>
      <tspan dx="3" fill={PLATE.teal} fontWeight="600">R</tspan>
    </text>

    {/* Panel 1 grid & axes */}
    {[0, 0.5, 1].map(v => <g key={`p1-${v}`}>
      <path d={`M${left} ${ty(v)}H${right}`} stroke={PLATE.guide} strokeWidth={v === 0 ? 1 : 0.6} />
      <text x={left - 5} y={ty(v) + 3.5} textAnchor="end" fontSize="10.5">{Math.round(v * 100)}%</text>
    </g>)}
    <path d={`M${left} ${top1}V${bot1}`} stroke={PLATE.guide} strokeWidth="0.8" />
    <path d={`M${left} ${sStarY.toFixed(2)}H${right}`} stroke={PLATE.rose} strokeWidth="1" strokeDasharray="3 2.5" />
    <text x={right - 2} y={sStarLabelY.toFixed(2)} textAnchor="end" fontSize="10.5" fill={PLATE.rose}>1/R₀</text>

    {/* Panel 1 curves */}
    <polyline points={sLine} fill="none" stroke={PLATE.blue} strokeWidth="1.7" />
    <polyline points={rLine} fill="none" stroke={PLATE.teal} strokeWidth="1.7" />
    <polyline points={iLine} fill="none" stroke={PLATE.copper} strokeWidth="2.1" />

    {/* Exact peak marker at S = 1/R₀ */}
    {traj.supercritical && <g>
      <path d={`M${tx(traj.peakTime).toFixed(2)} ${Math.min(ty(traj.peakI), sStarY).toFixed(2)}V${bot1}`} stroke={PLATE.rose} strokeWidth="0.9" strokeOpacity="0.65" />
      <circle cx={tx(traj.peakTime)} cy={sStarY} r="3" fill={PLATE.rose} />
      <circle cx={tx(traj.peakTime)} cy={ty(traj.peakI)} r="3.4" fill={PLATE.copper} stroke={PLATE.paper} strokeWidth="1.1" />
    </g>}

    {/* Live timeline cursor */}
    <path d={`M${tx(state.time).toFixed(2)} ${top1}V${bot1}`} stroke={PLATE.ink} strokeWidth="0.9" strokeDasharray="2.5 2" />
    <circle cx={tx(state.time)} cy={ty(state.i)} r="4" fill={PLATE.ink} stroke={PLATE.paper} strokeWidth="1.3" />

    {/* Panel 1 x-ticks */}
    <text x={left} y="138" textAnchor="start" fontSize="10.5">0</text>
    <text x={(left + right) / 2} y="138" textAnchor="middle" fontSize="10.5">{midLabel}</text>
    <text x={right} y="138" textAnchor="end" fontSize="10.5">t = {traj.tWindow.toFixed(0)}/γ</text>

    {/* Panel 2 header */}
    <text x="15" y="154" fontSize="11">Final size R∞ vs R₀</text>
    <text x={right} y="154" textAnchor="end" fontSize="10.5">
      <tspan fill={PLATE.rose}>dashed h</tspan>
      <tspan dx="3" fill={PLATE.muted}>·</tspan>
      <tspan dx="3" fill={PLATE.olive}>shaded overshoot</tspan>
    </text>

    {/* Panel 2 grid & axes */}
    {[0, 0.5, 1].map(v => <g key={`p2-${v}`}>
      <path d={`M${left} ${ry(v)}H${right}`} stroke={PLATE.guide} strokeWidth={v === 0 ? 1 : 0.6} />
      <text x={left - 5} y={ry(v) + 3.5} textAnchor="end" fontSize="10.5">{Math.round(v * 100)}%</text>
    </g>)}
    <path d={`M${left} ${top2}V${bot2}`} stroke={PLATE.guide} strokeWidth="0.8" />

    {/* Shaded overshoot region between h = 1 − 1/R₀ and R∞ */}
    {overshootPolygon && <polygon points={overshootPolygon} fill={PLATE.olive} fillOpacity="0.22" />}
    <polyline points={hLine} fill="none" stroke={PLATE.rose} strokeWidth="1.5" strokeDasharray="4 2.5" />
    <polyline points={rInfLine} fill="none" stroke={PLATE.teal} strokeWidth="2.0" />

    {/* Active R₀ slice and overshoot bracket */}
    <path d={`M${rx(traj.r0).toFixed(2)} ${top2}V${bot2}`} stroke={PLATE.ink} strokeWidth="0.8" strokeDasharray="2 2" strokeOpacity="0.55" />
    {traj.supercritical && (
      <path d={`M${rx(traj.r0).toFixed(2)} ${ry(traj.herdImmunity).toFixed(2)}V${ry(traj.finalR).toFixed(2)}`} stroke={PLATE.olive} strokeWidth="3.2" />
    )}
    <circle cx={rx(traj.r0)} cy={ry(traj.herdImmunity)} r="3.2" fill={PLATE.rose} />
    <circle cx={rx(traj.r0)} cy={ry(traj.finalR)} r="4" fill={PLATE.teal} stroke={PLATE.paper} strokeWidth="1.3" />

    {/* Panel 2 x-ticks */}
    {[1, 2, 3, 4, 5, 6].map(k => (
      <text key={k} x={rx(k)} y="240" textAnchor="middle" fontSize="10.5">{k}</text>
    ))}

    {/* Footer quantitative readouts */}
    <text x="15" y="257" fontSize="11">
      {traj.supercritical ? <>
        <tspan fill={PLATE.copper} fontWeight="600">Peak I {pct1(traj.peakI)}</tspan>
        <tspan dx="4" fill={PLATE.muted}>at S = {pct1(traj.sStar)}</tspan>
      </> : <>
        <tspan fill={PLATE.copper} fontWeight="600">Zero growth</tspan>
        <tspan dx="4" fill={PLATE.muted}>· R_eff(0) = {traj.rEff0.toFixed(2)}</tspan>
      </>}
    </text>
    <text x={right} y="257" textAnchor="end" fontSize="11" fill={PLATE.rose}>h = {pct1(traj.herdImmunity)}</text>
    <text x="15" y="272" fontSize="11" fill={PLATE.teal} fontWeight="600">Final size R∞ = {pct2(traj.finalR)}</text>
    <text x={right} y="272" textAnchor="end" fontSize="11" fill={PLATE.olive} fontWeight="600">
      Overshoot {traj.overshoot > 1e-6 ? `+${(traj.overshoot * 100).toFixed(1)}` : '0.0'} pp
    </text>
  </Plate>
}
