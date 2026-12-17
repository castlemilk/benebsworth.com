import React from 'react'
import {
  MAX_TAU,
  exactInversion,
  lorentzianPeak,
  rabiState,
} from '../../../../lib/lab/spatial/models/larmor-rabi-resonance'
import { PLATE, Plate, plotPoints, type PlateProps } from './plate'

const signed = (value: number, digits: number) =>
  Math.abs(value) < 0.5 * 10 ** -digits
    ? (0).toFixed(digits)
    : `${value < 0 ? '−' : '+'}${Math.abs(value).toFixed(digits)}`

const formatSci = (value: number) => {
  if (value === 0) return '0'
  const exp = Math.floor(Math.log10(Math.abs(value)))
  const mantissa = value / 10 ** exp
  const sign = exp < 0 ? '−' : '+'
  return `${mantissa.toFixed(1)}e${sign}${Math.abs(exp)}`
}

/**
 * Linked ink-on-paper plate for the Larmor-Rabi resonance study:
 * top panel plots inversion probability P↓(t) over two resonant Rabi cycles with RK4 checkpoints;
 * bottom panel plots the Lorentzian resonance envelope P_max(Δ) = 1 / (1 + (Δ/Ω₁)²) marking FWHM = 2Ω₁.
 */
export function LarmorRabiResonanceDiagram({ params, fraction }: PlateProps) {
  const detuning = params.detuning ?? 0
  const drive = params.drive ?? 0.08
  const state = rabiState({ detuning, drive }, fraction)
  const { effective } = state

  // Top panel: τ = Ω₁ t ∈ [0, 4π] (two resonant Rabi cycles) vs P↓ ∈ [0, 1].
  const left = 44
  const right = 304
  const width = right - left
  const topY0 = 52
  const topY1 = 116
  const tx = (tau: number) => left + (width * tau) / MAX_TAU
  const ty = (prob: number) => topY1 - (topY1 - topY0) * Math.min(1, Math.max(0, prob))

  const samples = 128
  const activeCurve: [number, number][] = Array.from({ length: samples + 1 }, (_, i) => {
    const tau = (MAX_TAU * i) / samples
    return [tx(tau), ty(exactInversion(detuning, tau))]
  })
  const resonantRef: [number, number][] = Array.from({ length: samples + 1 }, (_, i) => {
    const tau = (MAX_TAU * i) / samples
    return [tx(tau), ty(exactInversion(0, tau))]
  })

  // Bottom panel: Δ/Ω₁ ∈ [−3, +3] vs Lorentzian P_max ∈ [0, 1].
  const botY0 = 157
  const botY1 = 221
  const lx = (d: number) => left + (width * (d + 3)) / 6
  const ly = (prob: number) => botY1 - (botY1 - botY0) * Math.min(1, Math.max(0, prob))

  const lorentzCurve: [number, number][] = Array.from({ length: 121 }, (_, i) => {
    const d = -3 + (6 * i) / 120
    return [lx(d), ly(lorentzianPeak(d))]
  })

  const activeTx = tx(state.tau)
  const activeTy = ty(state.inversion)
  const activeLx = lx(Math.min(3, Math.max(-3, detuning)))
  const activeLy = ly(effective.peakInversion)
  const offResonance = Math.abs(detuning) > 1e-6

  const title = `At detuning Δ/Ω₁ = ${signed(detuning, 2)} and drive Ω₁/Ω₀ = ${drive.toFixed(2)}, generalised Rabi frequency is ${effective.omegaR.toFixed(3)} Ω₁ with effective-field tilt ${effective.tiltDeg.toFixed(1)}°. Current inversion at Ω₁t = ${state.tau.toFixed(2)} is ${(state.inversion * 100).toFixed(1)}%, Lorentzian peak inversion is ${(effective.peakInversion * 100).toFixed(1)}% with FWHM = 2Ω₁, and lab-frame RK4 matches exact RWA to ${formatSci(state.maxRk4Error)}.`

  return (
    <Plate title={title} heading="Rabi flip and Lorentzian">
      {/* Top panel: P↓(t) over 2 resonant Rabi cycles */}
      <text x="15" y="43" fontSize="11.5">Inversion P↓(t) against Ω₁t (2 resonant cycles)</text>
      <rect x={left} y={topY0} width={width} height={topY1 - topY0} fill="none" stroke={PLATE.guide} />
      {[0, 0.5, 1].map(level => (
        <g key={`ty-${level}`}>
          {level === 0.5 && (
            <path d={`M${left} ${ty(level)}H${right}`} stroke={PLATE.guide} strokeDasharray="2 3" />
          )}
          <text x={left - 5} y={ty(level) + 4} textAnchor="end" fontSize="10.5">
            {level === 0 ? '0' : level.toFixed(1)}
          </text>
        </g>
      ))}
      {[
        { label: '0', tau: 0, anchor: 'start' as const },
        { label: 'π', tau: Math.PI, anchor: 'middle' as const },
        { label: '2π', tau: 2 * Math.PI, anchor: 'middle' as const },
        { label: '3π', tau: 3 * Math.PI, anchor: 'middle' as const },
        { label: '4π', tau: 4 * Math.PI, anchor: 'end' as const },
      ].map(tick => (
        <text key={tick.label} x={tx(tick.tau)} y={topY1 + 13} textAnchor={tick.anchor} fontSize="10.5">
          {tick.label}
        </text>
      ))}
      {offResonance && (
        <polyline
          points={plotPoints(resonantRef)}
          fill="none"
          stroke={PLATE.guide}
          strokeWidth="1.2"
          strokeDasharray="3 3"
        />
      )}
      {effective.peakInversion < 0.995 && (
        <path
          d={`M${left} ${ty(effective.peakInversion).toFixed(2)}H${right}`}
          stroke={PLATE.violet}
          strokeOpacity="0.65"
          strokeDasharray="4 3"
        />
      )}
      <polyline points={plotPoints(activeCurve)} fill="none" stroke={PLATE.teal} strokeWidth="1.8" />
      {state.rk4Samples.map((sample, idx) => (
        <circle
          key={`rk4-${idx}`}
          cx={tx(sample.tau).toFixed(2)}
          cy={ty(sample.inversion).toFixed(2)}
          r="2"
          fill={PLATE.paper}
          stroke={PLATE.copper}
          strokeWidth="1.1"
        />
      ))}
      <path d={`M${activeTx.toFixed(2)} ${topY0}V${topY1}`} stroke={PLATE.copper} strokeOpacity="0.45" />
      <circle
        cx={activeTx.toFixed(2)}
        cy={activeTy.toFixed(2)}
        r="4.2"
        fill={PLATE.copper}
        stroke={PLATE.paper}
        strokeWidth="1.5"
      />

      {/* Bottom panel: Lorentzian envelope P_max(Δ) with FWHM = 2Ω₁ */}
      <text x="15" y="148" fontSize="11.5">Peak inversion Pmax(Δ) · Lorentzian FWHM = 2Ω₁</text>
      <rect x={left} y={botY0} width={width} height={botY1 - botY0} fill="none" stroke={PLATE.guide} />
      {[0, 0.5, 1].map(level => (
        <g key={`ly-${level}`}>
          {level === 0.5 && (
            <path d={`M${left} ${ly(level)}H${right}`} stroke={PLATE.guide} strokeDasharray="2 3" />
          )}
          <text x={left - 5} y={ly(level) + 4} textAnchor="end" fontSize="10.5">
            {level === 0 ? '0' : level.toFixed(1)}
          </text>
        </g>
      ))}
      {[
        { d: -3, label: '−3', anchor: 'start' as const },
        { d: -1, label: '−1', anchor: 'middle' as const },
        { d: 0, label: '0', anchor: 'middle' as const },
        { d: 1, label: '+1', anchor: 'middle' as const },
        { d: 3, label: '+3', anchor: 'end' as const },
      ].map(tick => (
        <text key={tick.label} x={lx(tick.d).toFixed(2)} y={botY1 + 13} textAnchor={tick.anchor} fontSize="10.5">
          {tick.label}
        </text>
      ))}
      <polyline points={plotPoints(lorentzCurve)} fill="none" stroke={PLATE.violet} strokeWidth="1.8" />

      {/* FWHM = 2Ω₁ span bar across Δ/Ω₁ = −1 to +1 at P_max = 0.5 */}
      <path
        d={`M${lx(-1).toFixed(2)} ${ly(0.5).toFixed(2)}H${lx(1).toFixed(2)}M${lx(-1).toFixed(2)} ${(ly(0.5) - 4).toFixed(2)}V${(ly(0.5) + 4).toFixed(2)}M${lx(1).toFixed(2)} ${(ly(0.5) - 4).toFixed(2)}V${(ly(0.5) + 4).toFixed(2)}`}
        stroke={PLATE.blue}
        strokeWidth="1.6"
      />
      {/* Active detuning drop line & marker */}
      <path
        d={`M${activeLx.toFixed(2)} ${activeLy.toFixed(2)}V${botY1}`}
        stroke={PLATE.copper}
        strokeOpacity="0.4"
        strokeDasharray="2 2"
      />
      <text
        x={lx(0).toFixed(2)}
        y="207"
        textAnchor="middle"
        fontSize="10.5"
        fill={PLATE.blue}
        fontWeight="600"
        stroke={PLATE.paper}
        strokeWidth="3"
        paintOrder="stroke"
      >
        FWHM = 2Ω₁
      </text>
      <circle
        cx={activeLx.toFixed(2)}
        cy={activeLy.toFixed(2)}
        r="4.5"
        fill={PLATE.copper}
        stroke={PLATE.paper}
        strokeWidth="1.5"
      />

      {/* Footer quantitative summary */}
      <text x="15" y="253" fontSize="11" fill={PLATE.teal} fontWeight="600">
        P↓ {(state.inversion * 100).toFixed(1)}% · Pmax {(effective.peakInversion * 100).toFixed(1)}%
      </text>
      <text x="305" y="253" textAnchor="end" fontSize="11" fill={PLATE.violet} fontWeight="600">
        ΩR {effective.omegaR.toFixed(3)} Ω₁ · α {effective.tiltDeg.toFixed(1)}°
      </text>
      <text x="15" y="270" fontSize="11" fill={PLATE.copper}>
        Δ/Ω₁ {signed(detuning, 2)} · Ω₁/Ω₀ {drive.toFixed(2)}
      </text>
      <text x="305" y="270" textAnchor="end" fontSize="11" fill={PLATE.muted}>
        RK4 err {formatSci(state.maxRk4Error)}
      </text>
    </Plate>
  )
}
