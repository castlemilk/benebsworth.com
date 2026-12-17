import React from 'react'
import {
  GAMMA_MAX,
  GAMMA_MIN,
  RISK_CEILING,
  frameState,
  type SliceSample,
} from '../../../../lib/lab/spatial/models/double-descent-ridge'
import { PLATE, Plate, plotPoints, type PlateProps } from './plate'

const fmtRisk = (value: number) => (value >= 10 ? value.toFixed(2) : value.toFixed(3))
const fmtLambda = (value: number) => (value < 0.01 ? value.toExponential(1) : value.toFixed(3))

/**
 * Split a (gamma, value) series into contiguous segments lying within [0, ceiling],
 * inserting exact linear boundary intersections where the curve crosses the ceiling.
 */
function clippedRuns(
  slice: SliceSample[],
  pick: (sample: SliceSample) => number,
  gx: (gamma: number) => number,
  ry: (value: number) => number,
): [number, number][][] {
  const runs: [number, number][][] = []
  let current: [number, number][] = []

  const pushPt = (gamma: number, value: number) => {
    current.push([gx(gamma), ry(value)])
  }

  for (let i = 0; i < slice.length; i++) {
    const g = slice[i].gamma
    const v = pick(slice[i])
    const inside = v <= RISK_CEILING
    if (i > 0) {
      const gPrev = slice[i - 1].gamma
      const vPrev = pick(slice[i - 1])
      const prevInside = vPrev <= RISK_CEILING
      if (prevInside !== inside) {
        const denom = v - vPrev
        const t = Math.abs(denom) < 1e-12 ? 0.5 : (RISK_CEILING - vPrev) / denom
        const gCross = gPrev + t * (g - gPrev)
        if (prevInside) {
          pushPt(gCross, RISK_CEILING)
          if (current.length >= 2) runs.push(current)
          current = []
        } else {
          current = [[gx(gCross), ry(RISK_CEILING)]]
        }
      }
    }
    if (inside) {
      pushPt(g, v)
    }
  }
  if (current.length >= 2) runs.push(current)
  return runs
}

/**
 * Linked 320 × 278 ink-on-paper plate showing:
 * 1. Exact Bias², Variance, and Total Excess Test Risk vs γ = p/n against the dashed optimal ridge R(γ, λ*).
 * 2. Marchenko–Pastur nonzero singular-value support [|1 − √γ|, 1 + √γ], pinching to σ_min = 0 at γ = 1.
 */
export function DoubleDescentRidgeDiagram({ params, fraction }: PlateProps) {
  const state = frameState(
    {
      gamma: params.gamma ?? 1.05,
      logLambda: params.logLambda ?? -3.0,
      nsr: params.nsr ?? 0.25,
    },
    fraction,
  )
  const { controls, lambda, selected, selectedSupport, scanGamma, scan, slice } = state

  // Shared horizontal axis: γ ∈ [0.2, 3.5] across x ∈ [42, 306].
  const gx = (gamma: number) => Number((42 + (264 * (gamma - GAMMA_MIN)) / (GAMMA_MAX - GAMMA_MIN)).toFixed(2))
  // Top risk panel: R ∈ [0, 4.0] across y ∈ [50, 146].
  const ry = (risk: number) => Number((146 - (96 * Math.min(RISK_CEILING, Math.max(0, risk))) / RISK_CEILING).toFixed(2))
  // Bottom MP singular-value panel: σ ∈ [0, 3.0] across y ∈ [171, 223].
  const sy = (sigma: number) => Number((223 - (52 * Math.min(3.0, Math.max(0, sigma))) / 3.0).toFixed(2))

  const biasRuns = clippedRuns(slice, s => s.bias2, gx, ry)
  const varRuns = clippedRuns(slice, s => s.variance, gx, ry)
  const totalRuns = clippedRuns(slice, s => s.total, gx, ry)
  const optPts: [number, number][] = slice.map(s => [gx(s.gamma), ry(s.optimalRisk)])

  // Closed polygon for the Marchenko–Pastur nonzero singular-value band.
  const upperEdge: [number, number][] = slice.map(s => [gx(s.gamma), sy(s.sigmaMax)])
  const lowerEdge: [number, number][] = slice.map(s => [gx(s.gamma), sy(s.sigmaMin)])
  const bandPoly: [number, number][] = [...upperEdge, ...[...lowerEdge].reverse()]

  const activeX = gx(controls.gamma)
  const activeY = ry(selected.total)
  const optY = ry(selected.optimalRisk)
  const showScanRing = Math.abs(scanGamma - controls.gamma) > 0.025

  const title = `At aspect ratio γ = ${controls.gamma.toFixed(2)}, ridge penalty λ = ${fmtLambda(lambda)} and noise-to-signal σ²/r² = ${controls.nsr.toFixed(2)}, excess test risk is ${fmtRisk(selected.total)} r² (Bias² ${fmtRisk(selected.bias2)} + Variance ${fmtRisk(selected.variance)}), compared with ${fmtRisk(selected.optimalRisk)} r² at optimal ridge λ* = ${selected.optimalLambda.toFixed(3)}. Marchenko–Pastur nonzero singular values span [${selectedSupport.sigmaMin.toFixed(3)}, ${selectedSupport.sigmaMax.toFixed(3)}], pinching to 0 at γ = 1.`

  return (
    <Plate title={title} heading="Double descent & spectrum">
      {/* Top panel: exact Bias², Variance, Total Excess Risk vs Optimal Ridge */}
      <text x="15" y="43" fontSize="11">Excess risk R(γ) in r² · active λ vs optimal λ*</text>
      <rect x={gx(GAMMA_MIN)} y={50} width={gx(GAMMA_MAX) - gx(GAMMA_MIN)} height={96} fill="none" stroke={PLATE.guide} />
      {/* Null-risk reference line R = r² = 1 and interpolation threshold γ = 1 */}
      <path d={`M${gx(GAMMA_MIN)} ${ry(1)}H${gx(GAMMA_MAX)}`} stroke={PLATE.guide} strokeDasharray="2 3" />
      <path d={`M${gx(1)} 50V146`} stroke={PLATE.guide} strokeDasharray="2 3" />
      {[0, 1, 2, 4].map(tick => (
        <text key={tick} x={37} y={ry(tick) + 3.5} textAnchor="end" fontSize="10.5">{tick}</text>
      ))}

      {biasRuns.map((pts, i) => (
        <polyline key={`b-${i}`} points={plotPoints(pts)} fill="none" stroke={PLATE.blue} strokeWidth="1.35" />
      ))}
      {varRuns.map((pts, i) => (
        <polyline key={`v-${i}`} points={plotPoints(pts)} fill="none" stroke={PLATE.rose} strokeWidth="1.35" />
      ))}
      <polyline points={plotPoints(optPts)} fill="none" stroke={PLATE.teal} strokeWidth="1.4" strokeDasharray="4 3" />
      {totalRuns.map((pts, i) => (
        <polyline key={`t-${i}`} points={plotPoints(pts)} fill="none" stroke={PLATE.copper} strokeWidth="1.9" />
      ))}

      {/* Active γ vertical indicator and markers */}
      <path d={`M${activeX.toFixed(2)} 50V146`} stroke={PLATE.copper} strokeOpacity="0.4" />
      <circle cx={activeX} cy={optY} r="3" fill={PLATE.teal} stroke={PLATE.paper} strokeWidth="1" />
      <circle cx={activeX} cy={activeY} r="3.8" fill={PLATE.copper} stroke={PLATE.paper} strokeWidth="1.2" />
      {showScanRing && (
        <circle cx={gx(scanGamma)} cy={ry(scan.total)} r="3.2" fill={PLATE.paper} stroke={PLATE.ink} strokeWidth="1.3" />
      )}

      {/* Compact inline key in the guaranteed curve-free upper-right quadrant */}
      <line x1="186" y1="58.5" x2="196" y2="58.5" stroke={PLATE.copper} strokeWidth="2" />
      <text x="199" y="62" fontSize="10.5" fill={PLATE.copper}>Total</text>
      <line x1="246" y1="58.5" x2="256" y2="58.5" stroke={PLATE.blue} strokeWidth="1.5" />
      <text x="259" y="62" fontSize="10.5" fill={PLATE.blue}>Bias²</text>
      <line x1="186" y1="72.5" x2="196" y2="72.5" stroke={PLATE.rose} strokeWidth="1.5" />
      <text x="199" y="76" fontSize="10.5" fill={PLATE.rose}>Var</text>
      <line x1="246" y1="72.5" x2="256" y2="72.5" stroke={PLATE.teal} strokeWidth="1.5" strokeDasharray="3 2" />
      <text x="259" y="76" fontSize="10.5" fill={PLATE.teal}>Opt λ*</text>

      {/* Bottom panel: Marchenko–Pastur nonzero singular-value support [|1 − √γ|, 1 + √γ] */}
      <text x="15" y="164" fontSize="11">MP singular values · |1 − √γ| hits 0 at γ = 1</text>
      <rect x={gx(GAMMA_MIN)} y={171} width={gx(GAMMA_MAX) - gx(GAMMA_MIN)} height={52} fill="none" stroke={PLATE.guide} />
      <path d={`M${gx(1)} 171V223`} stroke={PLATE.guide} strokeDasharray="2 3" />
      {[0, 1.5, 3].map(tick => (
        <text key={tick} x={37} y={sy(tick) + 3.5} textAnchor="end" fontSize="10.5">{tick}</text>
      ))}
      <polygon points={plotPoints(bandPoly)} fill={PLATE.violet} fillOpacity="0.16" />
      <polyline points={plotPoints(upperEdge)} fill="none" stroke={PLATE.violet} strokeWidth="1.4" />
      <polyline points={plotPoints(lowerEdge)} fill="none" stroke={PLATE.rose} strokeWidth="1.6" />
      <circle cx={gx(1)} cy={sy(0)} r="3" fill={PLATE.rose} />

      {/* Active γ singular-value span bar */}
      <line
        x1={activeX}
        y1={sy(selectedSupport.sigmaMin)}
        x2={activeX}
        y2={sy(selectedSupport.sigmaMax)}
        stroke={PLATE.copper}
        strokeWidth="2.4"
      />
      <circle cx={activeX} cy={sy(selectedSupport.sigmaMin)} r="2.6" fill={PLATE.copper} />
      <circle cx={activeX} cy={sy(selectedSupport.sigmaMax)} r="2.6" fill={PLATE.copper} />

      {/* Shared horizontal axis ticks */}
      {[0.2, 1, 2, 3, 3.5].map(tick => (
        <text key={tick} x={gx(tick)} y={236} textAnchor="middle" fontSize="10.5">{tick}</text>
      ))}
      <text x={gx(1.5)} y={236} textAnchor="middle" fontSize="10.5" fill={PLATE.muted}>γ = p/n</text>

      {/* Two-line quantitative footer */}
      <text x="15" y="254" fontSize="11" fill={PLATE.copper} fontWeight="600">
        γ = {controls.gamma.toFixed(2)} · R {fmtRisk(selected.total)} (Bias² {fmtRisk(selected.bias2)} + Var {fmtRisk(selected.variance)})
      </text>
      <text x="15" y="271" fontSize="11" fill={PLATE.teal}>
        Opt λ* {selected.optimalLambda.toFixed(3)} → R* {fmtRisk(selected.optimalRisk)}
      </text>
      <text x="306" y="271" textAnchor="end" fontSize="11" fill={PLATE.violet}>
        σ: [{selectedSupport.sigmaMin.toFixed(3)}, {selectedSupport.sigmaMax.toFixed(3)}]
      </text>
    </Plate>
  )
}
