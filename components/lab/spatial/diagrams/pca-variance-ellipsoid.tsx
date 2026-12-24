import React from 'react'
import { fixed, pcaState } from '../../../../lib/lab/spatial/models/pca-variance-ellipsoid'
import { PLATE, Plate, plotPoints, type PlateProps } from './plate'

/** Top-left scree panel (eigenvalue bars) and top-right plane variance bar. */
const SCREE = { left: 32, right: 176, top: 54, bottom: 112 }
const PLANE = { left: 198, right: 304, top: 54, bottom: 112 }
/** Bottom-left 2D (u, v) slice scatter comparing PCA orthogonal vs OLS vertical residuals. */
const SLICE = { left: 32, right: 196, top: 148, bottom: 232, limit: 2.75 }

/**
 * Linked plate for the PCA and covariance ellipsoid Lab.
 * Top panel: scree bars for λ₁, λ₂, λ₃ beside a variance-budget bar comparing the optimal PC1+PC2
 * plane with the current tilted plane (showing projected variance + orthogonal MSE = tr Σ).
 * Bottom panel: 2D correlated cross-section (u, v) comparing PCA orthogonal projection residuals
 * against OLS vertical regression residuals.
 */
export function PcaVarianceEllipsoidDiagram({ params, fraction }: PlateProps) {
  const state = pcaState({ rho: params.rho, sigma3: params.sigma3, tiltDeg: params.tilt }, fraction)
  const { eigen, totalVariance, capturedRatio, optimalRatio, orthogonalMse, rawZDropMse, slice, points } = state
  const [l1, l2, l3] = eigen.values
  const [r1, r2, r3] = state.varianceRatios

  // Top-left: scree bars normalised to max(2.0, l1) so growth is immediately legible.
  const maxBar = Math.max(2.0, l1)
  const barW = 28
  const barGap = 16
  const barX = (idx: number) => SCREE.left + 12 + idx * (barW + barGap)
  const barH = (val: number) => ((SCREE.bottom - SCREE.top - 8) * val) / maxBar
  const barY = (val: number) => SCREE.bottom - barH(val)

  // Top-right: horizontal stacked variance bars (optimal vs current plane).
  const stackW = PLANE.right - PLANE.left
  const optFill = stackW * optimalRatio
  const curFill = stackW * capturedRatio

  // Bottom-left: 2D scatter in (u, v) slice.
  const sx = (u: number) => SLICE.left + ((u + SLICE.limit) / (2 * SLICE.limit)) * (SLICE.right - SLICE.left)
  const sy = (v: number) => SLICE.bottom - ((v + SLICE.limit) / (2 * SLICE.limit)) * (SLICE.bottom - SLICE.top)

  // Pick 8 well-spaced points to illustrate PCA orthogonal drop lines vs OLS vertical drop lines.
  const highlightIndices = [2, 9, 16, 23, 31, 38, 46, 54]
  const slope = slice.olsSlope
  const lineLim = 2.4
  const pcaLine: [number, number][] = [
    [sx(-lineLim), sy(-lineLim)],
    [sx(lineLim), sy(lineLim)],
  ]
  const olsLine: [number, number][] = [
    [sx(-lineLim), sy(-lineLim * slope)],
    [sx(lineLim), sy(lineLim * slope)],
  ]

  const title = `With correlation ${fixed(params.rho, 2)}, thickness σ₃ = ${fixed(params.sigma3, 2)} and plane tilt ${fixed(params.tilt, 0)}°, the covariance eigenvalues are ${fixed(l1, 4)}, ${fixed(l2, 4)} and ${fixed(l3, 4)} with total variance ${fixed(totalVariance, 4)}. The candidate 2D plane captures ${fixed(capturedRatio * 100, 2)}% of variance (optimal PC1+PC2 is ${fixed(optimalRatio * 100, 2)}%) with orthogonal MSE ${fixed(orthogonalMse, 4)} versus raw x₃-drop MSE ${fixed(rawZDropMse, 4)}. In the 2D correlated slice, PCA orthogonal MSE is ${fixed(slice.pcaOrthogonalMse, 4)} while OLS vertical MSE is ${fixed(slice.olsVerticalMse, 4)} at slope ${fixed(slope, 2)}.`

  const barColors = [PLATE.rose, PLATE.teal, PLATE.violet] as const
  const barLabels = ['λ₁', 'λ₂', 'λ₃'] as const
  const barValues = [l1, l2, l3] as const
  const barPcts = [r1, r2, r3] as const

  return <Plate title={title} heading="Scree and residuals">
    {/* Top-left: Scree bars */}
    <text x="15" y="43" fontSize="11">Scree spectrum · tr Σ = {fixed(totalVariance, 4)}</text>
    <path d={`M${SCREE.left} ${SCREE.top}V${SCREE.bottom}H${SCREE.right}`} fill="none" stroke={PLATE.guide} />
    <text x={SCREE.left - 4} y={SCREE.bottom} textAnchor="end" fontSize="9.5" fill={PLATE.muted}>0</text>
    <text x={SCREE.left - 4} y={SCREE.top + 8} textAnchor="end" fontSize="9.5" fill={PLATE.muted}>{fixed(maxBar, 1)}</text>

    {barValues.map((val, idx) => {
      const x = barX(idx)
      const y = barY(val)
      const h = Math.max(1.5, barH(val))
      return <g key={barLabels[idx]}>
        <rect x={x.toFixed(1)} y={y.toFixed(1)} width={barW} height={h.toFixed(1)} fill={barColors[idx]} fillOpacity="0.82" rx="1.5" />
        <text x={(x + barW / 2).toFixed(1)} y={(y - 3).toFixed(1)} textAnchor="middle" fontSize="9.2" fontWeight="600" fill={barColors[idx]}>
          {fixed(barPcts[idx] * 100, 1)}%
        </text>
        <text x={(x + barW / 2).toFixed(1)} y={SCREE.bottom + 12} textAnchor="middle" fontSize="10" fill={PLATE.ink}>
          {barLabels[idx]}
        </text>
      </g>
    })}

    {/* Top-right: Optimal PC1+PC2 vs tilted candidate plane variance conservation */}
    <text x={PLANE.left} y="43" fontSize="11">2D variance split</text>
    <text x={PLANE.left} y={PLANE.top + 9} fontSize="9.5" fill={PLATE.muted}>Optimal PC1+PC2 ({fixed(optimalRatio * 100, 1)}%)</text>
    <rect x={PLANE.left} y={PLANE.top + 13} width={stackW} height="12" fill={PLATE.guide} fillOpacity="0.35" rx="1.5" />
    <rect x={PLANE.left} y={PLANE.top + 13} width={optFill.toFixed(2)} height="12" fill={PLATE.teal} fillOpacity="0.85" rx="1.5" />

    <text x={PLANE.left} y={PLANE.top + 40} fontSize="9.5" fill={PLATE.muted}>Plane Δθ={fixed(params.tilt, 0)}° ({fixed(capturedRatio * 100, 1)}%)</text>
    <rect x={PLANE.left} y={PLANE.top + 44} width={stackW} height="12" fill={PLATE.copper} fillOpacity="0.72" rx="1.5" />
    <rect x={PLANE.left} y={PLANE.top + 44} width={curFill.toFixed(2)} height="12" fill={PLATE.teal} fillOpacity="0.85" rx="1.5" />
    <text x={PLANE.left} y={PLANE.bottom + 12} fontSize="9" fill={PLATE.teal}>captured</text>
    <text x={PLANE.right} y={PLANE.bottom + 12} textAnchor="end" fontSize="9" fill={PLATE.copper}>orth MSE</text>

    {/* Bottom panel: 2D cross-section PCA orthogonal vs OLS vertical residuals */}
    <text x="15" y="140" fontSize="11">2D slice (u, v) · PCA orthogonal vs OLS vertical residuals</text>
    <defs>
      <clipPath id="pca-slice-panel">
        <rect x={SLICE.left} y={SLICE.top} width={SLICE.right - SLICE.left} height={SLICE.bottom - SLICE.top} />
      </clipPath>
    </defs>
    <rect x={SLICE.left} y={SLICE.top} width={SLICE.right - SLICE.left} height={SLICE.bottom - SLICE.top} fill="none" stroke={PLATE.guide} />
    <g clipPath="url(#pca-slice-panel)">
      <path d={`M${SLICE.left} ${sy(0).toFixed(2)}H${SLICE.right}`} stroke={PLATE.guide} strokeDasharray="2 3" />
      <path d={`M${sx(0).toFixed(2)} ${SLICE.top}V${SLICE.bottom}`} stroke={PLATE.guide} strokeDasharray="2 3" />

      {/* PCA (45°, orthogonal) and OLS (slope ρ, vertical) lines */}
      <polyline points={plotPoints(pcaLine)} fill="none" stroke={PLATE.rose} strokeWidth="1.7" />
      <polyline points={plotPoints(olsLine)} fill="none" stroke={PLATE.blue} strokeWidth="1.5" strokeDasharray="4 2.5" />

      {/* Highlight residual segments for representative points */}
      {highlightIndices.map(idx => {
        const [u, v] = points[idx].slice
        const m = 0.5 * (u + v)
        return <g key={idx}>
          <line x1={sx(u).toFixed(2)} y1={sy(v).toFixed(2)} x2={sx(m).toFixed(2)} y2={sy(m).toFixed(2)} stroke={PLATE.rose} strokeWidth="1.1" strokeOpacity="0.85" />
          <line x1={sx(u).toFixed(2)} y1={sy(v).toFixed(2)} x2={sx(u).toFixed(2)} y2={sy(slope * u).toFixed(2)} stroke={PLATE.blue} strokeWidth="1.0" strokeOpacity="0.65" strokeDasharray="2 1.5" />
        </g>
      })}

      {/* All 60 slice points */}
      {points.map((pt, idx) => (
        <circle key={idx} cx={sx(pt.slice[0]).toFixed(2)} cy={sy(pt.slice[1]).toFixed(2)} r="1.7" fill={PLATE.ink} fillOpacity="0.68" />
      ))}
    </g>

    {/* Right-hand legend & residual comparison numbers for the 2D slice */}
    <text x="206" y="160" fontSize="10" fontWeight="600" fill={PLATE.rose}>PCA line (v = u)</text>
    <text x="206" y="173" fontSize="9.8" fill={PLATE.ink}>orth MSE {fixed(slice.pcaOrthogonalMse, 4)}</text>
    <text x="206" y="185" fontSize="9.3" fill={PLATE.muted}>vert MSE {fixed(slice.pcaVerticalMse, 4)}</text>

    <text x="206" y="204" fontSize="10" fontWeight="600" fill={PLATE.blue}>OLS (v = {fixed(slope, 2)}u)</text>
    <text x="206" y="217" fontSize="9.8" fill={PLATE.ink}>vert MSE {fixed(slice.olsVerticalMse, 4)}</text>
    <text x="206" y="229" fontSize="9.3" fill={PLATE.muted}>orth MSE {fixed(slice.olsOrthogonalMse, 4)}</text>

    {/* Footer */}
    <text x="15" y="254" fontSize="10.4" fontWeight="600" fill={PLATE.teal}>
      Plane {fixed(capturedRatio * 100, 2)}% · orth MSE {fixed(orthogonalMse, 4)}
    </text>
    <text x="305" y="254" textAnchor="end" fontSize="10.4" fill={PLATE.rose}>
      λ₁ {fixed(l1, 2)} · λ₂ {fixed(l2, 2)} · λ₃ {fixed(l3, 2)}
    </text>
    <text x="15" y="270" fontSize="10.4" fontWeight="600" fill={PLATE.violet}>
      Raw x₃-drop MSE {fixed(rawZDropMse, 4)}
    </text>
    <text x="305" y="270" textAnchor="end" fontSize="10.4" fill={PLATE.muted}>
      optimal MSE {fixed(state.optimalMse, 4)}
    </text>
  </Plate>
}
