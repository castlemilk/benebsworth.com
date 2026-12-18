import React from 'react'
import {
  DIRECTIVITY,
  DIRECTIVITY_DBI,
  HALF_POWER_BEAMWIDTH_DEG,
  RADIATION_RESISTANCE_COEFFICIENT,
  RHO_PINCH,
  criticalFlux,
  dipoleSummary,
  equatorialFlux,
} from '../../../../lib/lab/spatial/models/hertzian-dipole-detachment'
import { PLATE, Plate, plotPoints, type PlateProps } from './plate'

const fixed = (value: number) => (value >= 100 ? value.toFixed(0) : value >= 10 ? value.toFixed(1) : value >= 1 ? value.toFixed(2) : value >= 0.1 ? value.toFixed(3) : value.toPrecision(2))
const signed = (value: number, digits: number) => `${value < 0 ? '−' : '+'}${Math.abs(value).toFixed(digits)}`

// Panel A: Ψ on the equator against kr.
const AX0 = 34
const AX1 = 306
const AY0 = 50
const AY1 = 126
const PSI_MAX = 1.6
// Panel B: the three field terms on log-log axes, and the power pattern.
const BX0 = 34
const BX1 = 178
const BY0 = 150
const BY1 = 212
const LOG_X0 = -1
const LOG_X1 = 1.2
const LOG_Y = 3.3
const PCX = 252
const PCY = 181
const PR = 30

/**
 * Linked plate. Top: the stream function on the equator, Ψ(kr, 90°, ωt), with the drawn contour
 * levels as horizontal rules. A level that meets the curve three times has a free loop. Bottom: the
 * 1/r³, 1/r² and 1/r terms of E_θ crossing at kr = 1, and the mean power pattern sin²θ.
 */
export function HertzianDipoleDetachmentDiagram({ params, fraction }: PlateProps) {
  const state = dipoleSummary({ radius: params.radius, levels: params.levels, view: params.view }, fraction)
  const rhoMax = state.viewRadius
  const ax = (rho: number) => AX0 + (rho / rhoMax) * (AX1 - AX0)
  const ay = (psi: number) => AY0 + ((PSI_MAX - psi) / (2 * PSI_MAX)) * (AY1 - AY0)
  const clampPsi = (psi: number) => Math.max(-2.2, Math.min(2.2, psi))

  const curve: [number, number][] = Array.from({ length: 321 }, (_, i) => {
    const rho = 0.02 + ((rhoMax - 0.02) * i) / 320
    return [ax(rho), ay(clampPsi(equatorialFlux(rho, state.tau)))]
  })
  const locus = (sign: number): [number, number][] =>
    Array.from({ length: 161 }, (_, i) => {
      const rho = 0.02 + ((rhoMax - 0.02) * i) / 160
      return [ax(rho), ay(sign * criticalFlux(rho))]
    })

  const bx = (rho: number) => BX0 + ((Math.log10(rho) - LOG_X0) / (LOG_X1 - LOG_X0)) * (BX1 - BX0)
  const by = (value: number) => BY0 + ((LOG_Y - Math.log10(value)) / (2 * LOG_Y)) * (BY1 - BY0)
  const term = (power: number): [number, number][] => [
    [bx(10 ** LOG_X0), by(10 ** (-power * LOG_X0))],
    [bx(10 ** LOG_X1), by(10 ** (-power * LOG_X1))],
  ]
  const obs = state.observation
  const obsVisible = obs.rho <= rhoMax

  const lobe = (side: number): [number, number][] =>
    Array.from({ length: 41 }, (_, i) => {
      const th = (Math.PI * i) / 40
      const r = PR * Math.sin(th) ** 2
      return [PCX + side * r * Math.sin(th), PCY - r * Math.cos(th)]
    })

  const ring = state.nullRing
  const ringText = ring
    ? `Null ring at kr = ${ring.rho.toFixed(3)} · |Ψ| = ${Math.abs(ring.psi).toFixed(3)}`
    : `No null ring · next forms at ${state.nextPinchDeg.toFixed(1)}°`
  const termsText = `1/r³ : 1/r² : 1/r = ${fixed(obs.ratios[0])} : ${fixed(obs.ratios[1])} : 1 at kr = ${obs.rho.toFixed(2)}`
  const title = `Hertzian dipole at ωt = ${state.phaseDeg.toFixed(1)}° with p/p₀ = ${signed(state.moment, 3)}. ${
    ring
      ? `The electric field is zero on a ring at kr = ${ring.rho.toFixed(3)} (r = ${ring.wavelengths.toFixed(3)} λ) where |Ψ| = ${Math.abs(ring.psi).toFixed(3)}, and ${state.freedLevels} of ${state.levels.length} drawn levels have a free loop beside it.`
      : `No null ring exists; the next one forms at ${state.nextPinchDeg.toFixed(1)}° at kr = 1.414.`
  } At the observation radius kr = ${obs.rho.toFixed(2)} (r = ${obs.wavelengths.toFixed(3)} λ) the 1/r³, 1/r² and 1/r terms stand at ${fixed(obs.ratios[0])} : ${fixed(obs.ratios[1])} : 1, the wave impedance is ${obs.impedance.toFixed(1)} Ω and reactive over radiated power is ${fixed(obs.reactive)}. Radiation resistance is ${RADIATION_RESISTANCE_COEFFICIENT.toFixed(1)} (dl/λ)² Ω, directivity ${DIRECTIVITY.toFixed(2)} (${DIRECTIVITY_DBI.toFixed(2)} dBi) and half-power beamwidth ${HALF_POWER_BEAMWIDTH_DEG.toFixed(1)}°.`

  const xTicks = rhoMax < 6 ? [1, 2, 3, 4] : [4, 6, 8, 10, 12]

  return (
    <Plate title={title} heading="Flux on the equator">
      <text x="15" y="41" fontSize="10.5" fill={PLATE.muted}>
        Ψ(kr, θ = 90°) at ωt = {state.phaseDeg.toFixed(1)}° · p/p₀ = {signed(state.moment, 3)}
      </text>

      <defs>
        <clipPath id="hertz-flux-clip">
          <rect x={AX0} y={AY0} width={AX1 - AX0} height={AY1 - AY0} />
        </clipPath>
      </defs>

      <g clipPath="url(#hertz-flux-clip)">
        <path d={`M${AX0} ${ay(0)}H${AX1}`} stroke={PLATE.guide} strokeWidth="0.9" />
        {/* Contour levels drawn in the scene: a rule that meets the curve three times has a free loop. */}
        {state.levels.filter(level => level < PSI_MAX).map(level => (
          <g key={`level-${level}`}>
            <path d={`M${AX0} ${ay(level).toFixed(2)}H${AX1}`} stroke={PLATE.copper} strokeWidth="0.7" strokeOpacity="0.55" />
            <path d={`M${AX0} ${ay(-level).toFixed(2)}H${AX1}`} stroke={PLATE.teal} strokeWidth="0.7" strokeOpacity="0.55" />
          </g>
        ))}
        {/* Locus of critical points ±kr²/√(kr⁴ − kr² + 1): null rings left of √2, loop centres right of it. */}
        <polyline points={plotPoints(locus(1))} fill="none" stroke={PLATE.muted} strokeWidth="0.9" strokeDasharray="2 2" />
        <polyline points={plotPoints(locus(-1))} fill="none" stroke={PLATE.muted} strokeWidth="0.9" strokeDasharray="2 2" />
        <path d={`M${ax(RHO_PINCH).toFixed(2)} ${AY0}V${AY1}`} stroke={PLATE.ink} strokeWidth="0.9" strokeDasharray="3 2" />
        {obsVisible && <path d={`M${ax(obs.rho).toFixed(2)} ${AY1}v-9`} stroke={PLATE.olive} strokeWidth="2.2" />}
        <polyline points={plotPoints(curve)} fill="none" stroke={PLATE.ink} strokeWidth="1.7" />
        {state.centres.map(centre => (
          <circle key={`centre-${centre.rho.toFixed(3)}`} cx={ax(centre.rho)} cy={ay(centre.psi)} r="3" fill={centre.psi > 0 ? PLATE.copper : PLATE.teal} stroke={PLATE.paper} strokeWidth="1" />
        ))}
        {ring && (
          <g stroke={PLATE.ink} strokeWidth="1.6">
            <circle cx={ax(ring.rho)} cy={ay(ring.psi)} r="4.6" fill={PLATE.paper} />
            <path d={`M${(ax(ring.rho) - 2.6).toFixed(2)} ${(ay(ring.psi) - 2.6).toFixed(2)}l5.2 5.2m0 -5.2l-5.2 5.2`} />
          </g>
        )}
      </g>
      <rect x={AX0} y={AY0} width={AX1 - AX0} height={AY1 - AY0} fill="none" stroke={PLATE.guide} />
      <text x={ax(RHO_PINCH)} y={AY1 + 11} textAnchor="middle" fontSize="10.5" fontWeight="600">√2</text>
      {[1, 0, -1].map(value => (
        <text key={`ay-${value}`} x={AX0 - 5} y={ay(value) + 3.5} textAnchor="end" fontSize="10.5">
          {value > 0 ? '+1' : value < 0 ? '−1' : '0'}
        </text>
      ))}
      {xTicks.map(value => (
        <text key={`ax-${value}`} x={ax(value)} y={AY1 + 11} textAnchor="middle" fontSize="10.5">{value}</text>
      ))}
      <text x={AX1} y={AY1 + 11} textAnchor="end" fontSize="10.5" fill={PLATE.muted}>kr</text>

      {/* Panel B, left: the three terms of E_θ, equal at kr = 1. */}
      <defs>
        <clipPath id="hertz-terms-clip">
          <rect x={BX0} y={BY0} width={BX1 - BX0} height={BY1 - BY0} />
        </clipPath>
      </defs>
      <g clipPath="url(#hertz-terms-clip)">
        <path d={`M${bx(1).toFixed(2)} ${BY0}V${BY1}`} stroke={PLATE.guide} strokeWidth="0.9" strokeDasharray="3 2" />
        <path d={`M${BX0} ${by(1).toFixed(2)}H${BX1}`} stroke={PLATE.guide} strokeWidth="0.9" strokeDasharray="3 2" />
        <polyline points={plotPoints(term(3))} fill="none" stroke={PLATE.rose} strokeWidth="1.5" />
        <polyline points={plotPoints(term(2))} fill="none" stroke={PLATE.violet} strokeWidth="1.5" />
        <polyline points={plotPoints(term(1))} fill="none" stroke={PLATE.olive} strokeWidth="1.8" />
        <path d={`M${bx(obs.rho).toFixed(2)} ${BY0}V${BY1}`} stroke={PLATE.olive} strokeWidth="1" strokeOpacity="0.8" />
        <circle cx={bx(obs.rho)} cy={by(1 / obs.rho ** 3)} r="2.6" fill={PLATE.rose} />
        <circle cx={bx(obs.rho)} cy={by(1 / obs.rho ** 2)} r="2.6" fill={PLATE.violet} />
        <circle cx={bx(obs.rho)} cy={by(1 / obs.rho)} r="2.6" fill={PLATE.olive} />
      </g>
      <rect x={BX0} y={BY0} width={BX1 - BX0} height={BY1 - BY0} fill="none" stroke={PLATE.guide} />
      <text x={BX0 + 3} y={BY1 - 5} fontSize="10.5" fill={PLATE.rose}>1/r³</text>
      <text x={BX0 + 25} y={BY1 - 5} fontSize="10.5" fill={PLATE.violet}>1/r²</text>
      <text x={BX0 + 47} y={BY1 - 5} fontSize="10.5" fill={PLATE.olive}>1/r</text>
      {[0.1, 1, 10].map(value => (
        <text key={`bx-${value}`} x={bx(value)} y={BY1 + 11} textAnchor={value === 0.1 ? 'start' : 'middle'} fontSize="10.5">
          {value === 1 ? 'kr = 1' : value}
        </text>
      ))}
      {[100, 1, 0.01].map(value => (
        <text key={`by-${value}`} x={BX0 - 5} y={by(value) + 3.5} textAnchor="end" fontSize="10.5">
          {value === 100 ? '10²' : value === 1 ? '1' : '10⁻²'}
        </text>
      ))}

      {/* Panel B, right: mean power per solid angle, sin²θ, with the 90° half-power wedge. */}
      <circle cx={PCX} cy={PCY} r={PR} fill="none" stroke={PLATE.guide} strokeWidth="0.9" strokeDasharray="3 2" />
      <path d={`M${PCX} ${PCY - PR - 4}V${PCY + PR + 4}`} stroke={PLATE.rose} strokeWidth="1.2" />
      {[1, -1].map(side => (
        <g key={`lobe-${side}`}>
          <polyline points={plotPoints(lobe(side))} fill={PLATE.olive} fillOpacity="0.16" stroke={PLATE.olive} strokeWidth="1.6" />
          <path d={`M${PCX} ${PCY}l${(side * PR * Math.SQRT1_2).toFixed(2)} ${(-PR * Math.SQRT1_2).toFixed(2)}M${PCX} ${PCY}l${(side * PR * Math.SQRT1_2).toFixed(2)} ${(PR * Math.SQRT1_2).toFixed(2)}`} stroke={PLATE.muted} strokeWidth="0.9" />
          <circle cx={PCX + (side * PR * Math.SQRT1_2) / 2} cy={PCY - (PR * Math.SQRT1_2) / 2} r="2" fill={PLATE.olive} />
          <circle cx={PCX + (side * PR * Math.SQRT1_2) / 2} cy={PCY + (PR * Math.SQRT1_2) / 2} r="2" fill={PLATE.olive} />
        </g>
      ))}
      <text x={PCX + PR + 6} y={PCY + 3.5} fontSize="10.5" fill={PLATE.muted}>90°</text>
      <text x={PCX} y={BY1 + 11} textAnchor="middle" fontSize="10.5" fill={PLATE.olive}>sin²θ · D = {DIRECTIVITY.toFixed(2)}</text>

      <text x="15" y="241" fontSize="10.8" fontWeight="600" fill={PLATE.ink}>{ringText}</text>
      <text x="15" y="255" fontSize="10.5" fill={PLATE.violet}>{termsText}</text>
      <text x="15" y="269" fontSize="10.5" fill={PLATE.olive}>
        R_r = {RADIATION_RESISTANCE_COEFFICIENT.toFixed(1)} (dl/λ)² Ω · {DIRECTIVITY_DBI.toFixed(2)} dBi · HPBW {HALF_POWER_BEAMWIDTH_DEG.toFixed(0)}°
      </text>
    </Plate>
  )
}
