import React from 'react'
import {
  MEAN_TEMP,
  TAU,
  boundaryTemperature,
  fixed,
  harmonicValue,
  laplaceState,
} from '../../../../lib/lab/spatial/models/laplace-harmonic-membrane'
import { PLATE, Plate, plotPoints, type PlateProps } from './plate'

/** Top panel: radial decay curves r^k for k = 1, 2, 4, 8 and current mode n. */
const DECAY = { left: 42, right: 300, top: 50, bottom: 118 }
/** Bottom panel: unwrapped rim temperature f(θ) vs probe-circle trace u(r₀, θ). */
const TRACE = { left: 42, right: 300, top: 152, bottom: 230 }

const REFERENCE_MODES = [1, 2, 4, 8] as const

/**
 * Linked plate for the Laplace harmonic membrane Lab.
 * Top panel: radial decay curves (r / R)^k for modes k = 1, 2, 4, 8 (and the active mode n),
 * marking r = 0.5 and the live probe radius r₀.
 * Bottom panel: unwrapped boundary temperature f(θ) against the interior probe trace u(r₀, θ)
 * and the flat mean line a₀ = 1.0000, illustrating both the mean-value property and the maximum
 * principle.
 */
export function LaplaceHarmonicMembraneDiagram({ params, fraction }: PlateProps) {
  const input = { n: params.n, an: params.an, a1: params.a1 }
  const state = laplaceState(input, fraction)
  const { probeRadius, modeDecay, rimExtrema, probeExtrema } = state

  // Top panel coordinates: r ∈ [0, 1], amplitude survival ∈ [0, 1].
  const rx = (r: number) => DECAY.left + (DECAY.right - DECAY.left) * r
  const dy = (val: number) => DECAY.bottom - (DECAY.bottom - DECAY.top) * val

  const decayCurve = (mode: number): [number, number][] =>
    Array.from({ length: 61 }, (_, i) => {
      const r = i / 60
      return [rx(r), dy(Math.pow(r, mode))]
    })

  // Bottom panel coordinates: θ ∈ [0, 2π], u ∈ [uMin, uMax].
  const spanHalf = Math.max(0.6, Math.abs(rimExtrema.max - MEAN_TEMP), Math.abs(rimExtrema.min - MEAN_TEMP)) * 1.12
  const uMin = MEAN_TEMP - spanHalf
  const uMax = MEAN_TEMP + spanHalf
  const tx = (theta: number) => TRACE.left + (TRACE.right - TRACE.left) * (theta / TAU)
  const uy = (u: number) => TRACE.bottom - (TRACE.bottom - TRACE.top) * ((u - uMin) / (uMax - uMin))

  const rimPoints: [number, number][] = Array.from({ length: 121 }, (_, i) => {
    const theta = (TAU * i) / 120
    return [tx(theta), uy(boundaryTemperature(input, theta))]
  })
  const probePoints: [number, number][] = Array.from({ length: 121 }, (_, i) => {
    const theta = (TAU * i) / 120
    return [tx(theta), uy(harmonicValue(input, probeRadius, theta))]
  })

  const decayPct = modeDecay * 100
  const showExtraMode = !REFERENCE_MODES.includes(input.n as 1 | 2 | 4 | 8)
  const modeColors: Record<number, string> = {
    1: PLATE.violet,
    2: PLATE.blue,
    4: PLATE.copper,
    8: PLATE.rose,
  }
  const activeColor = modeColors[input.n] ?? PLATE.copper

  const title = `On the unit disc with harmonic mode n = ${input.n}, ripple amplitude aₙ = ${fixed(input.an, 2)}, dipole tilt a₁ = ${fixed(input.a1, 2)} and mean a₀ = ${fixed(MEAN_TEMP, 2)}, the centre value is ${fixed(state.centreValue, 4)} and matches the probe circle mean at r₀ = ${fixed(probeRadius, 2)}. Mode n = ${input.n} decays to ${fixed(decayPct, 2)}% at r₀ = ${fixed(probeRadius, 2)} (amplitude ${fixed(state.probeRippleAmplitude, 4)}). The probe range [${fixed(probeExtrema.min, 4)}, ${fixed(probeExtrema.max, 4)}] stays strictly inside the boundary rim range [${fixed(rimExtrema.min, 4)}, ${fixed(rimExtrema.max, 4)}].`

  const halo = { paintOrder: 'stroke', stroke: PLATE.paper, strokeWidth: 2.5, strokeLinejoin: 'round' } as const

  return <Plate title={title} heading="Radial smoothing">
    {/* Top panel: radial decay (r/R)^n */}
    <text x="15" y="42" fontSize="11">Radial decay (r/R)ⁿ · at r₀ = {fixed(probeRadius, 2)}, mode {input.n} keeps {fixed(decayPct, 2)}%</text>
    <rect x={DECAY.left} y={DECAY.top} width={DECAY.right - DECAY.left} height={DECAY.bottom - DECAY.top} fill="none" stroke={PLATE.guide} />

    {/* Reference dashed line at r = 0.5 */}
    <path d={`M${rx(0.5).toFixed(2)} ${DECAY.top}V${DECAY.bottom}`} stroke={PLATE.muted} strokeOpacity="0.55" strokeDasharray="3 2" />
    <text x={DECAY.left - 5} y={DECAY.top + 4} textAnchor="end" fontSize="9.8">1.0</text>
    <text x={DECAY.left - 5} y={(dy(0.5) + 3).toFixed(2)} textAnchor="end" fontSize="9.8" fill={PLATE.muted}>0.5</text>
    <text x={DECAY.left - 5} y={DECAY.bottom} textAnchor="end" fontSize="9.8">0</text>
    {[0, 0.25, 0.5, 0.75, 1].map(r => (
      <text key={r} x={rx(r).toFixed(2)} y={DECAY.bottom + 12} textAnchor="middle" fontSize="9.5" fill={r === 0.5 ? PLATE.ink : PLATE.muted}>
        {r === 0 || r === 1 ? r.toFixed(0) : r.toFixed(2)}
      </text>
    ))}

    {REFERENCE_MODES.map(mode => {
      const isActive = mode === input.n
      return <polyline
        key={mode}
        points={plotPoints(decayCurve(mode))}
        fill="none"
        stroke={modeColors[mode]}
        strokeWidth={isActive ? '2.2' : '1.2'}
        strokeOpacity={isActive ? '1' : '0.62'}
      />
    })}
    {showExtraMode && (
      <polyline points={plotPoints(decayCurve(input.n))} fill="none" stroke={PLATE.copper} strokeWidth="2.2" />
    )}

    {/* Direct curve labels placed where curves separate cleanly */}
    <text x={(rx(0.32)).toFixed(1)} y={(dy(0.32) - 4).toFixed(1)} fontSize="9.2" fill={PLATE.violet} {...halo}>n=1</text>
    <text x={(rx(0.58)).toFixed(1)} y={(dy(0.58 * 0.58) - 4).toFixed(1)} fontSize="9.2" fill={PLATE.blue} {...halo}>n=2</text>
    <text x={(rx(0.73)).toFixed(1)} y={(dy(Math.pow(0.73, 4)) - 4).toFixed(1)} fontSize="9.2" fill={PLATE.copper} {...halo}>n=4</text>
    <text x={(rx(0.87)).toFixed(1)} y={(dy(Math.pow(0.87, 8)) + 11).toFixed(1)} fontSize="9.2" fill={PLATE.rose} {...halo}>n=8</text>

    {/* Live probe radius r₀ vertical line and marker */}
    <path d={`M${rx(probeRadius).toFixed(2)} ${DECAY.top}V${DECAY.bottom}`} stroke={PLATE.teal} strokeWidth="1.4" />
    <circle cx={rx(probeRadius).toFixed(2)} cy={dy(modeDecay).toFixed(2)} r="3.6" fill={activeColor} stroke={PLATE.paper} strokeWidth="1.2" />

    {/* Bottom panel: unwrapped rim f(θ) vs probe trace u(r₀, θ) */}
    <text x="15" y="144" fontSize="11">Unwrapped angle θ · rim f(θ) vs probe u(r₀, θ) &amp; mean a₀</text>
    <rect x={TRACE.left} y={TRACE.top} width={TRACE.right - TRACE.left} height={TRACE.bottom - TRACE.top} fill="none" stroke={PLATE.guide} />

    {/* Flat mean line a₀ = 1.0 */}
    <path d={`M${TRACE.left} ${uy(MEAN_TEMP).toFixed(2)}H${TRACE.right}`} stroke={PLATE.muted} strokeDasharray="3 2.5" strokeWidth="1.1" />
    <text x={TRACE.left - 5} y={(uy(MEAN_TEMP) + 3.5).toFixed(2)} textAnchor="end" fontSize="9.5" fill={PLATE.muted}>a₀</text>
    <text x={TRACE.left - 5} y={(TRACE.top + 6).toFixed(2)} textAnchor="end" fontSize="9.2" fill={PLATE.muted}>{fixed(uMax, 1)}</text>
    <text x={TRACE.left - 5} y={TRACE.bottom} textAnchor="end" fontSize="9.2" fill={PLATE.muted}>{fixed(uMin, 1)}</text>

    {(['0', 'π/2', 'π', '3π/2', '2π'] as const).map((label, idx) => (
      <text key={label} x={tx((TAU * idx) / 4).toFixed(2)} y={TRACE.bottom + 12} textAnchor="middle" fontSize="9.5" fill={PLATE.muted}>
        {label}
      </text>
    ))}

    {/* Boundary rim curve and interior probe curve */}
    <polyline points={plotPoints(rimPoints)} fill="none" stroke={PLATE.copper} strokeWidth="1.6" strokeOpacity="0.88" />
    <polyline points={plotPoints(probePoints)} fill="none" stroke={PLATE.teal} strokeWidth="2.0" />

    {/* Peak markers at θ = 0 showing maximum principle */}
    <circle cx={tx(0).toFixed(2)} cy={uy(rimExtrema.max).toFixed(2)} r="3.1" fill={PLATE.copper} stroke={PLATE.paper} strokeWidth="1" />
    <circle cx={tx(0).toFixed(2)} cy={uy(probeExtrema.max).toFixed(2)} r="3.1" fill={PLATE.teal} stroke={PLATE.paper} strokeWidth="1" />

    {/* Footer */}
    <text x="15" y="255" fontSize="10.4" fontWeight="600" fill={PLATE.teal}>
      Probe [{fixed(probeExtrema.min, 3)}, {fixed(probeExtrema.max, 3)}]
    </text>
    <text x="305" y="255" textAnchor="end" fontSize="10.4" fill={PLATE.copper}>
      Rim [{fixed(rimExtrema.min, 3)}, {fixed(rimExtrema.max, 3)}]
    </text>
    <text x="15" y="270" fontSize="10.4" fontWeight="600" fill={PLATE.violet}>
      Centre u(0,0) = mean = {fixed(state.centreValue, 4)}
    </text>
    <text x="305" y="270" textAnchor="end" fontSize="10.4" fill={PLATE.rose}>
      r₀ⁿ = {fixed(decayPct, 2)}%
    </text>
  </Plate>
}
