import React from 'react'
import {
  LOG_SNR_T_MIN, SIGMA_0, evaluateScore, frameState,
} from '../../../../lib/lab/spatial/models/diffusion-score-flow'
import { PLATE, Plate, plotPoints, type PlateProps } from './plate'

const TOP = { left: 40, right: 278, top: 48, bottom: 108 }
const BOX = { left: 16, top: 144, size: 104 }
const SNR_MIN = -6
const SNR_MAX = 6
const TAU = 2 * Math.PI

const clamp = (value: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, value))

function niceScoreBound(peak: number): number {
  const candidates = [2, 3, 4, 6, 8, 10, 16, 24, 32, 40]
  for (const bound of candidates) if (peak * 1.08 <= bound) return bound
  return Math.ceil(peak / 10) * 10
}

function niceSliceHalf(radius: number, maxTrajRadius: number): number {
  const needed = Math.max(2.4, radius + 0.85, maxTrajRadius + 0.25)
  const candidates = [2.6, 3.0, 3.6, 4.2, 4.8]
  for (const bound of candidates) if (needed <= bound) return bound
  return Math.ceil(needed)
}

const signed = (value: number, digits = 2) => `${value < 0 ? '−' : '+'}${Math.abs(value).toFixed(digits)}`

/**
 * Upper panel: VP schedule log-SNR ln(ᾱ / (1 − ᾱ)) (left axis, nats) and ensemble mean score
 * norm ‖s_t‖ (right axis) over diffusion time t ∈ [0, 1], with the symmetry-breaking threshold t*
 * and active timeline cursor.
 * Lower-left panel: 2D horizontal cross-section (x₁, x₂) at active t showing component 1σ(t)
 * density rings, target modes, exact Stein score vectors s_t(x), Voronoi rays and active beads.
 * Lower-right panel: quantitative readouts for the active slice and terminal convergence.
 */
export function DiffusionScoreFlowDiagram({ params, fraction }: PlateProps) {
  const state = frameState({
    radius: params.radius,
    guidance: params.guidance,
    modes: params.modes,
  }, fraction)
  const { run, slice } = state
  const { controls, modeCount, profile, splitTime } = run

  // Upper panel coordinates: t = 0 (left, clean data) to t = 1 (right, noise prior).
  let peakScore = 2.0
  for (const sample of profile) if (sample.meanScoreNorm > peakScore) peakScore = sample.meanScoreNorm
  const scoreMax = niceScoreBound(peakScore)

  const tx = (t: number) => TOP.left + (TOP.right - TOP.left) * clamp(t, 0, 1)
  const tySnr = (snr: number) => TOP.bottom - (TOP.bottom - TOP.top) * clamp((snr - SNR_MIN) / (SNR_MAX - SNR_MIN), 0, 1)
  const tyScore = (norm: number) => TOP.bottom - (TOP.bottom - TOP.top) * clamp(norm / scoreMax, 0, 1)

  const snrPoints: [number, number][] = profile
    .filter(sample => sample.t >= LOG_SNR_T_MIN && Number.isFinite(sample.logSnr))
    .map(sample => [tx(sample.t), tySnr(sample.logSnr)])
  const scorePoints: [number, number][] = profile.map(sample => [tx(sample.t), tyScore(sample.meanScoreNorm)])

  const cursorX = tx(slice.t)
  const splitX = tx(splitTime)
  const activeSnrY = slice.logSnr === null ? TOP.top : tySnr(slice.logSnr)
  const activeScoreY = tyScore(slice.meanScoreNorm)
  const zeroSnrY = tySnr(0)

  // Lower-left 2D horizontal cross-section square.
  const sliceHalf = niceSliceHalf(controls.radius, run.maxTrajectoryRadius)
  const boxCenterX = BOX.left + BOX.size / 2
  const boxCenterY = BOX.top + BOX.size / 2
  const boxScale = (BOX.size / 2) / sliceHalf
  const sx = (x1: number) => boxCenterX + x1 * boxScale
  const sy = (x2: number) => boxCenterY - x2 * boxScale
  const sigmaPx = slice.sigma * boxScale

  // 5 × 5 grid of exact Stein score vectors inside the cross-section.
  const gridOffsets = [-0.72, -0.36, 0, 0.36, 0.72]
  const arrows: { key: string; x1: number; y1: number; x2: number; y2: number; head: string }[] = []
  for (let i = 0; i < gridOffsets.length; i++) {
    for (let j = 0; j < gridOffsets.length; j++) {
      const gx = gridOffsets[i] * sliceHalf
      const gy = gridOffsets[j] * sliceHalf
      const { score } = evaluateScore([gx, gy], slice.t, controls.radius, modeCount)
      const mag = Math.hypot(score[0], score[1])
      if (mag < 1e-4) continue
      const ux = score[0] / mag
      const uy = score[1] / mag
      const lenPx = 12.5 * Math.tanh(mag / 2.2)
      const x1 = sx(gx)
      const y1 = sy(gy)
      const x2 = x1 + ux * lenPx
      const y2 = y1 - uy * lenPx
      const hx = x2 - ux * 3.4
      const hy = y2 + uy * 3.4
      const px = -uy * 2.1
      const py = -ux * 2.1
      arrows.push({
        key: `${i}-${j}`,
        x1,
        y1,
        x2,
        y2,
        head: `${(hx + px).toFixed(2)},${(hy + py).toFixed(2)} ${x2.toFixed(2)},${y2.toFixed(2)} ${(hx - px).toFixed(2)},${(hy - py).toFixed(2)}`,
      })
    }
  }

  // Voronoi decision boundary rays at angles (2k + 1) π / K.
  const rays = Array.from({ length: modeCount }, (_, k) => {
    const ang = TAU * (k + 0.5) / modeCount
    return {
      key: `ray-${k}`,
      x2: sx(sliceHalf * 1.45 * Math.cos(ang)),
      y2: sy(sliceHalf * 1.45 * Math.sin(ang)),
    }
  })

  const snrText = slice.logSnr === null ? '+∞ (clean)' : `${signed(slice.logSnr, 2)} nats`
  const snrSentence = slice.logSnr === null ? 'infinite (clean data, ᾱ = 1.000)' : `${signed(slice.logSnr, 3)} nats`
  const exactFlow = Math.abs(controls.guidance - 1) < 1e-6
  const flowSummary = exactFlow
    ? `Exact flow (Δlog p ${run.maxLogDensityError.toFixed(3)})`
    : controls.guidance < 1
      ? `Weak score (Δlog p ${run.maxLogDensityError.toFixed(1)})`
      : `Over-guided (Δlog p ${run.maxLogDensityError.toFixed(2)})`

  const title = `Score-based VP diffusion for a ${modeCount}-mode Gaussian mixture at radius R₀ = ${controls.radius.toFixed(2)}, score scale w = ${controls.guidance.toFixed(2)} and active time t = ${slice.t.toFixed(2)}: log-SNR is ${snrSentence}, ensemble mean score norm ‖s_t‖ is ${slice.meanScoreNorm.toFixed(3)}, mode confidence is ${(slice.meanConfidence * 100).toFixed(1)}%, symmetry-breaking time t* = ${splitTime.toFixed(3)}, and terminal t = 0 mean distance to the nearest mode is ${run.meanTerminalDistance.toFixed(3)} (base σ₀ = ${SIGMA_0.toFixed(2)}).`

  return <Plate title={title} heading="Score field and reverse flow">
    {/* Upper panel: log-SNR and mean score norm vs diffusion time t */}
    <text x="15" y="41" fontSize="10.5" fill={PLATE.teal} fontWeight="600">log-SNR (nats)</text>
    <text x="159" y="41" textAnchor="middle" fontSize="10.5" fill={PLATE.muted}>vs time t</text>
    <text x="305" y="41" textAnchor="end" fontSize="10.5" fill={PLATE.copper} fontWeight="600">mean ‖s_t‖</text>

    <rect x={TOP.left} y={TOP.top} width={TOP.right - TOP.left} height={TOP.bottom - TOP.top} fill="none" stroke={PLATE.guide} />
    <path d={`M${TOP.left} ${zeroSnrY.toFixed(2)}H${TOP.right}`} stroke={PLATE.guide} strokeDasharray="2 3" />

    {[6, 0, -6].map(val => <text key={`snr-${val}`} x={TOP.left - 4} y={tySnr(val) + 3.5} textAnchor="end" fontSize="10.5" fill={PLATE.teal}>
      {val > 0 ? `+${val}` : val < 0 ? `−${Math.abs(val)}` : '0'}
    </text>)}
    {[scoreMax, scoreMax / 2, 0].map(val => <text key={`sc-${val}`} x={TOP.right + 4} y={tyScore(val) + 3.5} fontSize="10.5" fill={PLATE.copper}>
      {Number.isInteger(val) ? val.toFixed(0) : val.toFixed(1)}
    </text>)}

    <svg x={TOP.left} y={TOP.top} width={TOP.right - TOP.left} height={TOP.bottom - TOP.top}
      viewBox={`${TOP.left} ${TOP.top} ${TOP.right - TOP.left} ${TOP.bottom - TOP.top}`} overflow="hidden">
      <path d={`M${splitX.toFixed(2)} ${TOP.top}V${TOP.bottom}`} stroke={PLATE.rose} strokeWidth="1.1" strokeDasharray="3 2" />
      <polyline points={plotPoints(snrPoints)} fill="none" stroke={PLATE.teal} strokeWidth="1.7" />
      <polyline points={plotPoints(scorePoints)} fill="none" stroke={PLATE.copper} strokeWidth="1.7" />
      <path d={`M${cursorX.toFixed(2)} ${TOP.top}V${TOP.bottom}`} stroke={PLATE.violet} strokeWidth="1.2" strokeDasharray="2 2" />
      <circle cx={cursorX} cy={activeSnrY} r="3.2" fill={PLATE.teal} stroke={PLATE.paper} strokeWidth="1.2" />
      <circle cx={cursorX} cy={activeScoreY} r="3.2" fill={PLATE.copper} stroke={PLATE.paper} strokeWidth="1.2" />
    </svg>

    <text x={TOP.left} y="121" fontSize="10.5">t = 0</text>
    <text x={tx(0.5)} y="121" textAnchor="middle" fontSize="10.5">0.5</text>
    <text x={TOP.right} y="121" textAnchor="end" fontSize="10.5">1 (noise)</text>

    {/* Lower-left panel: 2D cross-section at active time t */}
    <text x={BOX.left} y="138" fontSize="10.5" fontWeight="600">Slice (x₁, x₂)</text>
    <rect x={BOX.left} y={BOX.top} width={BOX.size} height={BOX.size} fill="none" stroke={PLATE.guide} />

    <svg x={BOX.left} y={BOX.top} width={BOX.size} height={BOX.size}
      viewBox={`${BOX.left} ${BOX.top} ${BOX.size} ${BOX.size}`} overflow="hidden">
      <path d={`M${BOX.left} ${boxCenterY}H${BOX.left + BOX.size}M${boxCenterX} ${BOX.top}V${BOX.top + BOX.size}`}
        stroke={PLATE.guide} strokeOpacity="0.55" />
      {rays.map(ray => <line key={ray.key} x1={boxCenterX} y1={boxCenterY} x2={ray.x2} y2={ray.y2}
        stroke={PLATE.guide} strokeWidth="0.9" strokeDasharray="2 2" />)}

      {/* Active marginal component 1σ(t) rings around μ_k(t) */}
      {slice.modesT.map(([mx, my], k) => <circle key={`ring-${k}`} cx={sx(mx)} cy={sy(my)} r={sigmaPx}
        fill={PLATE.teal} fillOpacity="0.09" stroke={PLATE.teal} strokeWidth="1.05" strokeOpacity="0.7" />)}

      {/* Exact score vectors s_t(x) */}
      {arrows.map(arrow => <g key={arrow.key} stroke={PLATE.violet} strokeWidth="1.05" fill="none">
        <line x1={arrow.x1.toFixed(2)} y1={arrow.y1.toFixed(2)} x2={arrow.x2.toFixed(2)} y2={arrow.y2.toFixed(2)} />
        <polyline points={arrow.head} />
      </g>)}

      {/* Target t = 0 mode centres */}
      {run.modes0.map(([mx, my], k) => <circle key={`mode0-${k}`} cx={sx(mx)} cy={sy(my)} r="2.8"
        fill="none" stroke={PLATE.rose} strokeWidth="1.4" />)}

      {/* 18 active ODE trajectory beads */}
      {slice.positions.map(([px, py], i) => <circle key={`bead-${i}`} cx={sx(px)} cy={sy(py)} r="2.2"
        fill={i % 2 === 0 ? PLATE.copper : PLATE.blue} stroke={PLATE.paper} strokeWidth="0.6" />)}
    </svg>

    <text x={BOX.left} y="266" fontSize="10.5" fill={PLATE.muted}>
      Box ±{sliceHalf.toFixed(1)} · score s_t
    </text>

    {/* Lower-right quantitative readout column */}
    <text x="134" y="138" fontSize="11" fill={PLATE.violet} fontWeight="600">
      Active slice · t = {slice.t.toFixed(2)}
    </text>
    <text x="134" y="155" fontSize="10.5" fill={PLATE.teal}>
      log-SNR: {snrText}
    </text>
    <text x="134" y="171" fontSize="10.5" fill={PLATE.copper}>
      Mean ‖s_t‖: {slice.meanScoreNorm.toFixed(3)}
    </text>
    <text x="134" y="187" fontSize="10.5" fill={PLATE.rose}>
      Split t*: {splitTime.toFixed(3)} ({slice.isMultimodal ? 'split' : 'unimodal'})
    </text>
    <text x="134" y="203" fontSize="10.5" fill={PLATE.ink}>
      Mode conf.: {(slice.meanConfidence * 100).toFixed(1)}%
    </text>
    <text x="134" y="219" fontSize="10.5" fill={PLATE.ink}>
      t = 0 err: {run.meanTerminalDistance.toFixed(3)} (σ₀ {SIGMA_0.toFixed(2)})
    </text>
    <text x="134" y="235" fontSize="10.5" fill={PLATE.muted}>
      R₀ {controls.radius.toFixed(2)} · w {controls.guidance.toFixed(2)} · {modeCount} modes
    </text>
    <text x="134" y="251" fontSize="10.5" fill={exactFlow ? PLATE.teal : PLATE.copper} fontWeight="600">
      {flowSummary}
    </text>
    <circle cx="138" cy="264" r="3.6" fill={PLATE.teal} fillOpacity="0.14" stroke={PLATE.teal} strokeWidth="1.15" />
    <text x="145" y="268" fontSize="10.5" fill={PLATE.muted}>1σ(t) ring</text>
    <circle cx="212" cy="264" r="3.0" fill="none" stroke={PLATE.rose} strokeWidth="1.4" />
    <text x="219" y="268" fontSize="10.5" fill={PLATE.muted}>t = 0 modes</text>
  </Plate>
}
