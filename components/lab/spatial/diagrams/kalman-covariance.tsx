import React from 'react'
import {
  BLACKOUT_END, BLACKOUT_START, STEPS, dareSweep, frameState,
} from '../../../../lib/lab/spatial/models/kalman-covariance'
import { PLATE, Plate, plotPoints, type PlateProps } from './plate'

const TOP = { left: 42, right: 306, top: 50, bottom: 124 }
const BOT = { left: 42, right: 272, top: 168, bottom: 222 }
const LOG_MIN = -3
const LOG_MAX = 2.5
const SIGMA_AXIS_MAX = 2.5

const clamp = (value: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, value))

/** Choose a tidy symmetric Y-axis bound (in metres) that encloses the ±2σ envelope cleanly. */
function niceLimit(peak: number): number {
  const candidates = [0.5, 1, 2, 3, 4, 6, 8, 12, 16, 20, 30, 40, 60]
  for (const bound of candidates) if (peak * 1.06 <= bound) return bound
  return Math.ceil(peak / 10) * 10
}

const fmtAxis = (value: number) => value >= 10 || Number.isInteger(value) ? value.toFixed(0) : value.toFixed(1)

/**
 * Upper panel: Kalman position error against its ±2σ_p uncertainty envelope over 24 steps, showing
 * predicted sawtooth peaks and 5-step blackout ballooning when enabled.
 * Lower panel: Exact DARE steady-state position gain K_{p,∞} (left) and posterior uncertainty
 * σ_{p,∞} (right) against the dimensionless noise ratio q Δt³ / R on a log axis.
 */
export function KalmanCovarianceDiagram({ params, fraction }: PlateProps) {
  const state = frameState({
    sigmaZ: params.sigmaZ,
    processQ: params.processQ,
    dropout: params.dropout,
  }, fraction)
  const { run, active } = state
  const { dare, steps, controls } = run

  // Upper panel geometry: position error vs ±2σ_p over k = 0..24.
  let peakTop = 0.4
  for (const step of steps) {
    peakTop = Math.max(peakTop, 2 * step.sigmaP, 2 * step.sigmaPPred, Math.abs(step.errorP))
  }
  const yMax = niceLimit(peakTop)
  const topMid = (TOP.top + TOP.bottom) / 2
  const topHalf = (TOP.bottom - TOP.top) / 2
  const tx = (k: number) => TOP.left + (TOP.right - TOP.left) * k / STEPS
  const ty = (val: number) => topMid - topHalf * clamp(val / yMax, -1.08, 1.08)

  // Posterior ±2σ envelope polygon (k = 0..24 forward on top, backward on bottom).
  const upperPost: [number, number][] = steps.map(step => [tx(step.k), ty(2 * step.sigmaP)])
  const lowerPost: [number, number][] = [...steps].reverse().map(step => [tx(step.k), ty(-2 * step.sigmaP)])
  const envPolygon = plotPoints([...upperPost, ...lowerPost])
  const upperPostLine = plotPoints(upperPost)
  const lowerPostLine = plotPoints(steps.map(step => [tx(step.k), ty(-2 * step.sigmaP)]))

  // Sawtooth predict-to-update upper and lower ±2σ envelopes showing shear expansion before each pinch.
  const sawUpperPts: [number, number][] = [[tx(0), ty(2 * steps[0].sigmaP)]]
  const sawLowerPts: [number, number][] = [[tx(0), ty(-2 * steps[0].sigmaP)]]
  for (let k = 1; k <= STEPS; k++) {
    const step = steps[k]
    const xk = tx(k)
    sawUpperPts.push([xk, ty(2 * step.sigmaPPred)], [xk, ty(2 * step.sigmaP)])
    sawLowerPts.push([xk, ty(-2 * step.sigmaPPred)], [xk, ty(-2 * step.sigmaP)])
  }
  const errorPts: [number, number][] = steps.map(step => [tx(step.k), ty(step.errorP)])
  const activeErr = active.mean[0] - active.truth[0]
  const cursorX = tx(active.s)

  // Lower panel geometry: DARE steady-state K_{p,∞} (left 0..1) and σ_{p,∞} (right 0..2.5 m) vs log10(q/R).
  const sweep = dareSweep(controls.sigmaZ, LOG_MIN, LOG_MAX, 72)
  const bx = (logRho: number) => BOT.left + (BOT.right - BOT.left) * clamp((logRho - LOG_MIN) / (LOG_MAX - LOG_MIN), 0, 1)
  const byKp = (kp: number) => BOT.bottom - (BOT.bottom - BOT.top) * clamp(kp, 0, 1)
  const bySig = (sig: number) => BOT.bottom - (BOT.bottom - BOT.top) * clamp(sig / SIGMA_AXIS_MAX, 0, 1)

  const kpCurve = plotPoints(sweep.map(pt => [bx(pt.logRho), byKp(pt.kp)]))
  const sigCurve = plotPoints(sweep.map(pt => [bx(pt.logRho), bySig(pt.sigmaP)]))
  const curLogRho = Math.log10(Math.max(1e-6, dare.rho))
  const opX = bx(curLogRho)
  const opKpY = byKp(dare.kp)
  const opSigY = bySig(dare.sigmaP)
  const sensorLineY = bySig(controls.sigmaZ)

  const modeNote = controls.dropout ? '5-step blackout (k = 11 to 15)' : 'every-step measurements'
  const stageDesc = active.stage === 'blackout'
    ? `blackout step k = ${active.k} with zero gain`
    : active.stage === 'initial'
      ? 'initial prior k = 0'
      : `step k = ${active.k} (${active.stage})`
  const title = `Constant-velocity Kalman filter at σ_z = ${controls.sigmaZ.toFixed(2)} m, q = ${controls.processQ.toFixed(2)} m²/s³ (${modeNote}), ${stageDesc}: active σ_p = ${active.sigmaP.toFixed(3)} m, σ_v = ${active.sigmaV.toFixed(3)} m/s, K_p = ${active.gain[0].toFixed(3)}, K_v = ${active.gain[1].toFixed(3)} s⁻¹. Exact DARE steady state at q/R = ${dare.rho.toFixed(3)}: K_{p,∞} = ${dare.kp.toFixed(3)}, σ_{p,∞} = ${dare.sigmaP.toFixed(3)} m, run RMS position error ${run.rmsPosError.toFixed(3)} m vs raw sensor ${run.rmsRawError.toFixed(3)} m.`

  return <Plate title={title} heading="Shear, pinch and Riccati gain">
    {/* Upper panel: position error vs ±2σ_p envelope */}
    <text x="15" y="42" fontSize="11">Position error (m) · ±2σ</text>
    <text x={TOP.right} y="42" textAnchor="end" fontSize="10.5" fill={controls.dropout ? PLATE.copper : PLATE.muted}>
      {controls.dropout ? 'blackout k = 11..15' : `${run.inside2SigmaCount}/24 in ±2σ`}
    </text>

    <rect x={TOP.left} y={TOP.top} width={TOP.right - TOP.left} height={TOP.bottom - TOP.top} fill="none" stroke={PLATE.guide} />
    <path d={`M${TOP.left} ${topMid}H${TOP.right}`} stroke={PLATE.guide} strokeDasharray="2 3" />
    {[yMax, 0, -yMax].map(val => <text key={val} x={TOP.left - 4} y={ty(val) + 3.5} textAnchor="end" fontSize="10.5">
      {val > 0 ? `+${fmtAxis(val)}` : val < 0 ? `−${fmtAxis(Math.abs(val))}` : '0'}
    </text>)}

    <svg x={TOP.left} y={TOP.top} width={TOP.right - TOP.left} height={TOP.bottom - TOP.top}
      viewBox={`${TOP.left} ${TOP.top} ${TOP.right - TOP.left} ${TOP.bottom - TOP.top}`} overflow="hidden">
      {controls.dropout && <rect
        x={tx(BLACKOUT_START - 0.5)} y={TOP.top}
        width={tx(BLACKOUT_END + 0.5) - tx(BLACKOUT_START - 0.5)} height={TOP.bottom - TOP.top}
        fill={PLATE.copper} fillOpacity="0.14" />}
      <polygon points={envPolygon} fill={PLATE.teal} fillOpacity="0.14" />
      <polyline points={plotPoints(sawUpperPts)} fill="none" stroke={PLATE.copper} strokeWidth="0.95" strokeOpacity="0.7" />
      <polyline points={plotPoints(sawLowerPts)} fill="none" stroke={PLATE.copper} strokeWidth="0.95" strokeOpacity="0.7" />
      <polyline points={upperPostLine} fill="none" stroke={PLATE.teal} strokeWidth="1.25" />
      <polyline points={lowerPostLine} fill="none" stroke={PLATE.teal} strokeWidth="1.25" />
      {steps.slice(1).filter(step => step.observed).map(step =>
        <circle key={step.k} cx={tx(step.k)} cy={ty(step.rawError)} r="1.8" fill={PLATE.rose} fillOpacity="0.7" />)}
      <polyline points={plotPoints(errorPts)} fill="none" stroke={PLATE.ink} strokeWidth="1.65" />
      <path d={`M${cursorX.toFixed(2)} ${TOP.top}V${TOP.bottom}`} stroke={PLATE.violet} strokeWidth="1.15" strokeDasharray="3 2" />
      <circle cx={cursorX} cy={ty(activeErr)} r="3.2" fill={PLATE.paper} stroke={PLATE.violet} strokeWidth="1.6" />
    </svg>

    {[0, 6, 12, 18, 24].map(k => <text key={k} x={tx(k)} y="138" textAnchor="middle" fontSize="10.5">{k}</text>)}
    <text x="15" y="138" fontSize="10.5" fill={PLATE.muted}>k:</text>

    {/* Lower panel: exact DARE steady state K_{p,∞} and σ_{p,∞} vs log10(q Δt³ / R) */}
    <text x="15" y="158" fontSize="11">DARE steady state vs q/R</text>
    <text x="220" y="158" textAnchor="end" fontSize="10.5" fill={PLATE.teal} fontWeight="600">K_p (left)</text>
    <text x="306" y="158" textAnchor="end" fontSize="10.5" fill={PLATE.copper} fontWeight="600">σ_∞ m (right)</text>

    <rect x={BOT.left} y={BOT.top} width={BOT.right - BOT.left} height={BOT.bottom - BOT.top} fill="none" stroke={PLATE.guide} />
    {[0, 0.5, 1].map(v => <g key={`kp-${v}`}>
      <path d={`M${BOT.left} ${byKp(v)}H${BOT.right}`} stroke={PLATE.guide} strokeOpacity="0.45" />
      <text x={BOT.left - 4} y={byKp(v) + 3.5} textAnchor="end" fontSize="10.5" fill={PLATE.teal}>{v === 0.5 ? '0.5' : v.toFixed(0)}</text>
    </g>)}
    {[0, 1.25, 2.5].map(v => <text key={`sig-${v}`} x={BOT.right + 4} y={bySig(v) + 3.5} fontSize="10.5" fill={PLATE.copper}>
      {v === 0 ? '0' : v === 2.5 ? '2.5' : '1.25'}
    </text>)}

    {/* Dashed sensor noise asymptote σ_z showing σ_{p,∞} stays strictly below raw sensor noise */}
    <path d={`M${BOT.left} ${sensorLineY.toFixed(2)}H${BOT.right}`} stroke={PLATE.rose} strokeWidth="0.9" strokeDasharray="2 2" />
    <polyline points={kpCurve} fill="none" stroke={PLATE.teal} strokeWidth="1.75" />
    <polyline points={sigCurve} fill="none" stroke={PLATE.copper} strokeWidth="1.75" />
    <path d={`M${opX.toFixed(2)} ${BOT.top}V${BOT.bottom}`} stroke={PLATE.violet} strokeWidth="1.1" strokeDasharray="3 2" />
    <circle cx={opX} cy={opKpY} r="3.4" fill={PLATE.teal} stroke={PLATE.paper} strokeWidth="1.2" />
    <circle cx={opX} cy={opSigY} r="3.4" fill={PLATE.copper} stroke={PLATE.paper} strokeWidth="1.2" />

    {[
      { exp: -3, label: '10⁻³', anchor: 'start' as const },
      { exp: -1, label: '0.1', anchor: 'middle' as const },
      { exp: 0, label: '1', anchor: 'middle' as const },
      { exp: 1, label: '10', anchor: 'middle' as const },
      { exp: 2, label: '100', anchor: 'middle' as const },
    ].map(tick => <text key={tick.exp} x={bx(tick.exp)} y="237" textAnchor={tick.anchor} fontSize="10.5">{tick.label}</text>)}

    {/* Footer quantitative readout */}
    <text x="15" y="255" fontSize="10.8" fill={PLATE.teal} fontWeight="600">
      k={active.k} · K_p {active.gain[0].toFixed(3)} · K_v {active.gain[1].toFixed(3)}
    </text>
    <text x="306" y="255" textAnchor="end" fontSize="10.8" fill={PLATE.copper} fontWeight="600">
      σ_p {active.sigmaP.toFixed(3)} m (∞ {dare.sigmaP.toFixed(3)})
    </text>
    <text x="15" y="271" fontSize="10.5" fill={PLATE.ink}>
      q/R {dare.rho.toFixed(3)} · σ_v {active.sigmaV.toFixed(3)} m/s
    </text>
    <text x="306" y="271" textAnchor="end" fontSize="10.5" fill={PLATE.muted}>
      RMS {run.rmsPosError.toFixed(3)} vs raw {run.rmsRawError.toFixed(3)} m
    </text>
  </Plate>
}
