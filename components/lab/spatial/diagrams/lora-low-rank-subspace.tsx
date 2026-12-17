import React from 'react'
import {
  LLM_DIM,
  LLM_MAX_RANK,
  loraState,
} from '../../../../lib/lab/spatial/models/lora-low-rank-subspace'
import { PLATE, Plate, plotPoints, type PlateProps } from './plate'

const LOG_TICKS = [1, 2, 4, 8, 16, 32, 64] as const

export function formatParamPct(fraction: number): string {
  return `${(fraction * 100).toFixed(3)}%`
}

export function formatReduction(ratio: number): string {
  const rounded = Math.round(ratio)
  if (Math.abs(ratio - rounded) < 1e-6) return `${rounded.toLocaleString('en-US')}×`
  return `${ratio.toFixed(1)}×`
}

/**
 * Linked 320 × 278 paper plate: singular-value scree σ_k = k^(−α) on a log-log panel above
 * cumulative Frobenius energy E(r) (%) for a d = 4096 layer, marking active rank r_llm,
 * the 95% energy rank r_95, and exact BA parameter savings against 16,777,216 full weights.
 */
export function LoraLowRankSubspaceDiagram({ params, fraction }: PlateProps) {
  const state = loraState(
    { alpha: params.alpha, rank3d: params.rank3d, rankLlm: params.rankLlm },
    fraction,
  )
  const { alpha, rank3d, rankLlm, spectrum, llm } = state

  // Shared log2 rank axis k, r in [1, 64].
  const x0 = 46
  const x1 = 304
  const px = (k: number) => x0 + ((x1 - x0) * Math.log2(Math.max(1, k))) / Math.log2(LLM_MAX_RANK)

  // Top panel: scree σ_k on log10 scale from 1 (top) down to 10^-4 (bottom).
  const sy0 = 50
  const sy1 = 112
  const sTop = 54
  const sBot = 108
  const sy = (sigma: number) => {
    const logVal = Math.max(-4, Math.min(0, Math.log10(Math.max(sigma, 1e-12))))
    return sTop + ((sBot - sTop) * (-logVal)) / 4
  }

  // Bottom panel: cumulative Frobenius energy E(r) from 0% to 100%.
  const ey0 = 132
  const ey1 = 204
  const eTop = 136
  const eBot = 204
  const ey = (energy: number) => {
    const clamped = Math.max(0, Math.min(1, energy))
    return eBot - (eBot - eTop) * clamped
  }

  const keptScreePts: [number, number][] = []
  const tailScreePts: [number, number][] = []
  for (let k = 1; k <= LLM_MAX_RANK; k++) {
    const pt: [number, number] = [px(k), sy(spectrum.scree[k - 1])]
    if (k <= rankLlm) keptScreePts.push(pt)
    if (k >= rankLlm) tailScreePts.push(pt)
  }

  const energyPts: [number, number][] = spectrum.cumulativeEnergy.map((val, i) => [px(i + 1), ey(val)])
  const cursorX = px(rankLlm)
  const y95 = ey(0.95)
  const activeScreeY = sy(spectrum.scree[rankLlm - 1])
  const activeEnergyY = ey(llm.energyCaptured)

  const energyPct = (llm.energyCaptured * 100).toFixed(2)
  const energy3dPct = (state.energy3d * 100).toFixed(1)
  const paramPct = formatParamPct(llm.paramFraction)
  const reduction = formatReduction(llm.compressionRatio)

  const title = `For spectral decay alpha = ${alpha.toFixed(1)} on a ${LLM_DIM} by ${LLM_DIM} layer, LoRA rank ${rankLlm} uses ${llm.trainableParams.toLocaleString('en-US')} trainable weights (${paramPct}, ${reduction} fewer than 16,777,216) and captures ${energyPct}% of Frobenius energy; reaching 95% energy requires rank ${llm.rank95.toLocaleString('en-US')}. In 3D at rank ${rank3d}, the Eckart-Young spectral error is ${state.spectralError3d.toFixed(3)}, Frobenius error is ${state.frobeniusError3d.toFixed(3)}, and captured energy is ${energy3dPct}%.`

  return <Plate title={title} heading="Spectral energy vs rank">
    <text x="15" y="41" fontSize="11" fill={PLATE.muted}>
      4096×4096 layer · σₖ = k⁻ᵅ (α = {alpha.toFixed(1)}) · log₂ rank axis
    </text>

    {/* Top panel: singular-value scree σ_k */}
    <rect x={x0} y={sy0} width={x1 - x0} height={sy1 - sy0} fill="none" stroke={PLATE.guide} />
    {[0, -2, -4].map(exp => {
      const y = sy(10 ** exp)
      const label = exp === 0 ? '1' : exp === -2 ? '10⁻²' : '10⁻⁴'
      return <g key={exp}>
        <path d={`M${x0} ${y.toFixed(2)}H${x1}`} stroke={PLATE.guide} strokeOpacity="0.5" />
        <text x={x0 - 5} y={y + 3.5} textAnchor="end" fontSize="10.5">{label}</text>
      </g>
    })}
    {LOG_TICKS.slice(1, -1).map(k => (
      <path key={k} d={`M${px(k).toFixed(2)} ${sy0}V${sy1}`} stroke={PLATE.guide} strokeOpacity="0.35" />
    ))}

    {tailScreePts.length >= 2 && (
      <polyline points={plotPoints(tailScreePts)} fill="none" stroke={PLATE.rose} strokeWidth="1.7" />
    )}
    {keptScreePts.length >= 2 && (
      <polyline points={plotPoints(keptScreePts)} fill="none" stroke={PLATE.violet} strokeWidth="2.2" />
    )}
    <path d={`M${cursorX.toFixed(2)} ${sy0}V${sy1}`} stroke={PLATE.ink} strokeOpacity="0.45" strokeDasharray="2 2" />
    <circle cx={cursorX} cy={activeScreeY} r="3.8" fill={PLATE.violet} stroke={PLATE.paper} strokeWidth="1.2" />
    <text x={x0 + 5} y={sy1 - 9} fontSize="10.5" fill={PLATE.muted}>Scree σₖ · kept vs tail</text>

    {/* Bottom panel: cumulative Frobenius energy E(r) */}
    <text x={x0} y="126" fontSize="10.5" fill={PLATE.ink}>Cumulative Frobenius energy E(r)</text>
    <text x={x1} y="126" textAnchor="end" fontSize="10.5" fill={PLATE.teal}>95% target</text>

    <rect x={x0} y={ey0} width={x1 - x0} height={ey1 - ey0} fill="none" stroke={PLATE.guide} />
    {[0, 0.5, 1].map(frac => {
      const y = ey(frac)
      return <g key={frac}>
        <path d={`M${x0} ${y.toFixed(2)}H${x1}`} stroke={PLATE.guide} strokeOpacity="0.5" />
        <text x={x0 - 5} y={y + 3.5} textAnchor="end" fontSize="10.5">{`${Math.round(frac * 100)}%`}</text>
      </g>
    })}
    {LOG_TICKS.slice(1, -1).map(k => (
      <path key={k} d={`M${px(k).toFixed(2)} ${ey0}V${ey1}`} stroke={PLATE.guide} strokeOpacity="0.35" />
    ))}

    {/* 95% threshold reference line */}
    <path d={`M${x0} ${y95.toFixed(2)}H${x1}`} stroke={PLATE.teal} strokeDasharray="3 2" strokeWidth="1.1" />

    {/* Cumulative energy curve */}
    <polyline points={plotPoints(energyPts)} fill="none" stroke={PLATE.violet} strokeWidth="2.1" />

    {/* Active rank cursor */}
    <path d={`M${cursorX.toFixed(2)} ${ey0}V${ey1}`} stroke={PLATE.ink} strokeOpacity="0.45" strokeDasharray="2 2" />

    {/* 95% threshold crossing marker if within 1..64, else explicit off-scale notice */}
    {llm.rank95 <= LLM_MAX_RANK ? (
      <g>
        <path d={`M${px(llm.rank95).toFixed(2)} ${y95.toFixed(2)}V${ey1}`} stroke={PLATE.teal} strokeOpacity="0.55" strokeDasharray="2 2" />
        <circle cx={px(llm.rank95)} cy={y95} r="3.4" fill={PLATE.teal} stroke={PLATE.paper} strokeWidth="1.1" />
      </g>
    ) : (
      <text x={x1 - 5} y={ey0 + 23} textAnchor="end" fontSize="10.5" fontWeight="600" fill={PLATE.rose}>
        95% needs r = {llm.rank95.toLocaleString('en-US')} (&gt; 64)
      </text>
    )}

    <circle cx={cursorX} cy={activeEnergyY} r="4.1" fill={PLATE.violet} stroke={PLATE.paper} strokeWidth="1.2" />

    {/* Shared log2 x-axis ticks */}
    <text x={x0 - 8} y="218" textAnchor="end" fontSize="10.5" fill={PLATE.muted}>r</text>
    {LOG_TICKS.map(k => (
      <text key={k} x={px(k)} y="218" textAnchor="middle" fontSize="10.5">{k}</text>
    ))}

    {/* Three-row quantitative footer */}
    <text x="15" y="237" fontSize="11" fontWeight="600" fill={PLATE.violet}>
      E({rankLlm}) = {energyPct}%
    </text>
    <text x="305" y="237" textAnchor="end" fontSize="11" fontWeight="600" fill={llm.rank95 <= LLM_MAX_RANK ? PLATE.teal : PLATE.rose}>
      95% rank r₉₅ = {llm.rank95.toLocaleString('en-US')}
    </text>

    <text x="15" y="254" fontSize="11" fill={PLATE.ink}>
      BA: {llm.trainableParams.toLocaleString('en-US')} / 16.78M
    </text>
    <text x="305" y="254" textAnchor="end" fontSize="11" fontWeight="600" fill={PLATE.copper}>
      {paramPct} ({reduction} fewer)
    </text>

    <text x="15" y="271" fontSize="11" fill={PLATE.rose}>
      3D rank {rank3d}: ‖·‖₂ {state.spectralError3d.toFixed(3)} · F {state.frobeniusError3d.toFixed(3)}
    </text>
    <text x="305" y="271" textAnchor="end" fontSize="11" fill={PLATE.muted}>
      E₃ = {energy3dPct}%
    </text>
  </Plate>
}
