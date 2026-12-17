import React from 'react'
import {
  DEG,
  closestHeadOnFm,
  crossSectionBarns,
  impactRatioFromAngle,
  scatteringState,
} from '../../../../lib/lab/spatial/models/rutherford-scattering'
import { PLATE, Plate, plotPoints, type PlateProps } from './plate'

function formatBarns(value: number): string {
  if (value >= 100) return value.toFixed(0)
  if (value >= 10) return value.toFixed(1)
  return value.toFixed(2)
}

/**
 * Linked ink-on-paper plate for Rutherford Coulomb scattering:
 * - Top panel: log10 differential cross-section dσ/dΩ (b/sr) vs deflection angle θ (10° to 180°).
 * - Bottom panel: impact parameter b/d₀ = ½ cot(θ/2) vs θ, marking the 90° backscatter boundary at b = d₀/2.
 */
export function RutherfordScatteringDiagram({ params, fraction }: PlateProps) {
  const state = scatteringState({ impact: params.impact, energy: params.energy }, fraction)
  const { orbit, energyMeV } = state
  const d0Ref = closestHeadOnFm(5.5)
  const showRef = Math.abs(energyMeV - 5.5) > 0.05

  // Shared horizontal axis: scattering angle θ from 10° to 180°.
  const xLeft = 48, xRight = 304
  const tx = (thetaDeg: number) => xLeft + ((xRight - xLeft) * (thetaDeg - 10)) / 170

  // Top panel: log10(dσ/dΩ in b/sr) from -1 (0.1 b/sr) to +5 (10⁵ b/sr).
  const topY0 = 52, topY1 = 124
  const sy = (barns: number) => {
    const logVal = Math.log10(Math.max(barns, 1e-3))
    const clamped = Math.min(5, Math.max(-1, logVal))
    return topY1 - ((topY1 - topY0) * (clamped + 1)) / 6
  }

  // Bottom panel: dimensionless impact parameter b/d₀ from 0 to 3.0.
  const botY0 = 157, botY1 = 225
  const by = (ratio: number) => botY1 - ((botY1 - botY0) * Math.min(3, Math.max(0, ratio))) / 3

  // Sample exact Rutherford cross-section from 10° to 180°.
  const sigmaPts: [number, number][] = []
  const refPts: [number, number][] = []
  const samples = 85
  for (let i = 0; i <= samples; i++) {
    const deg = 10 + (170 * i) / samples
    const rad = deg * DEG
    sigmaPts.push([tx(deg), sy(crossSectionBarns(rad, orbit.d0))])
    if (showRef) refPts.push([tx(deg), sy(crossSectionBarns(rad, d0Ref))])
  }

  // Sample b/d₀ = ½ cot(θ/2) starting where b/d₀ = 3.0 (θ ≈ 18.925°) down to 180°.
  const thetaAtTopDeg = (2 * Math.atan(1 / 6)) / DEG
  const impactPts: [number, number][] = []
  for (let i = 0; i <= 80; i++) {
    const deg = thetaAtTopDeg + ((180 - thetaAtTopDeg) * i) / 80
    impactPts.push([tx(deg), by(impactRatioFromAngle(deg * DEG))])
  }

  const x90 = tx(90)
  const yHalf = by(0.5)
  const activeX = tx(Math.min(180, Math.max(10, orbit.thetaDeg)))
  const activeSigmaY = sy(orbit.dSigmaDOmegaBarns)
  const activeImpactY = by(orbit.impactRatio)
  const regime = orbit.thetaDeg > 90.05 ? 'backscattered beyond 90°' : orbit.thetaDeg < 89.95 ? 'forward-scattered below 90°' : 'right on the 90° backscatter boundary'

  const title = `At impact parameter b/d₀ = ${orbit.impactRatio.toFixed(2)} (b = ${orbit.b.toFixed(2)} fm) and alpha energy ${energyMeV.toFixed(1)} MeV on gold (d₀ = ${orbit.d0.toFixed(2)} fm), the particle is ${regime} to θ = ${orbit.thetaDeg.toFixed(1)}° with eccentricity e = ${orbit.eccentricity.toFixed(3)}, closest approach r_min = ${orbit.rMin.toFixed(2)} fm, and cross-section dσ/dΩ = ${formatBarns(orbit.dSigmaDOmegaBarns)} b/sr.`

  return (
    <Plate title={title} heading="Four decades from 10° to 180°">
      {/* Top panel: log-scale dσ/dΩ */}
      <text x="15" y="43" fontSize="11.5">Cross-section dσ/dΩ (b/sr) · log scale</text>
      <text x="305" y="43" textAnchor="end" fontSize="11" fill={PLATE.muted}>E = {energyMeV.toFixed(1)} MeV</text>
      <rect x={x90} y={topY0} width={xRight - x90} height={topY1 - topY0} fill={PLATE.rose} fillOpacity="0.07" />
      <rect x={xLeft} y={topY0} width={xRight - xLeft} height={topY1 - topY0} fill="none" stroke={PLATE.guide} />
      {[5, 3, 1, -1].map(exp => {
        const y = sy(10 ** exp)
        const label = exp === -1 ? '10⁻¹' : exp === 1 ? '10¹' : exp === 3 ? '10³' : '10⁵'
        return (
          <g key={exp}>
            <path d={`M${xLeft} ${y.toFixed(2)}H${xRight}`} stroke={PLATE.guide} strokeOpacity="0.55" />
            <text x={xLeft - 5} y={y + 3.5} textAnchor="end" fontSize="10.5">{label}</text>
          </g>
        )
      })}
      <path d={`M${x90.toFixed(2)} ${topY0}V${topY1}`} stroke={PLATE.rose} strokeDasharray="2 3" />
      <path d={`M${activeX.toFixed(2)} ${topY0}V${topY1}`} stroke={PLATE.copper} strokeOpacity="0.35" strokeDasharray="1.5 2.5" />
      {showRef && <polyline points={plotPoints(refPts)} fill="none" stroke={PLATE.guide} strokeWidth="1.2" strokeDasharray="3 3" />}
      <polyline points={plotPoints(sigmaPts)} fill="none" stroke={PLATE.violet} strokeWidth="1.8" />
      <circle cx={activeX} cy={activeSigmaY} r="4.5" fill={PLATE.copper} stroke={PLATE.paper} strokeWidth="1.5" />
      <text x="300" y="65" textAnchor="end" fontSize="10.5" fill={PLATE.rose}>backscatter &gt; 90°</text>

      {/* Bottom panel: impact parameter b/d₀ vs θ */}
      <text x="15" y="148" fontSize="11.5">Impact parameter b/d₀ = ½ cot(θ/2)</text>
      <rect x={x90} y={botY0} width={xRight - x90} height={botY1 - botY0} fill={PLATE.rose} fillOpacity="0.07" />
      <rect x={xLeft} y={botY0} width={xRight - xLeft} height={botY1 - botY0} fill="none" stroke={PLATE.guide} />
      {[0, 1, 2, 3].map(tick => {
        const y = by(tick)
        return (
          <g key={tick}>
            <path d={`M${xLeft} ${y.toFixed(2)}H${xRight}`} stroke={PLATE.guide} strokeOpacity="0.55" />
            <text x={xLeft - 5} y={y + 3.5} textAnchor="end" fontSize="10.5">{tick}</text>
          </g>
        )
      })}
      <path d={`M${x90.toFixed(2)} ${botY0}V${botY1}`} stroke={PLATE.rose} strokeDasharray="2 3" />
      <path d={`M${xLeft} ${yHalf.toFixed(2)}H${x90.toFixed(2)}`} stroke={PLATE.rose} strokeDasharray="2 3" />
      <path d={`M${activeX.toFixed(2)} ${botY0}V${botY1}`} stroke={PLATE.copper} strokeOpacity="0.35" strokeDasharray="1.5 2.5" />
      <polyline points={plotPoints(impactPts)} fill="none" stroke={PLATE.teal} strokeWidth="1.8" />
      <circle cx={x90} cy={yHalf} r="3" fill={PLATE.paper} stroke={PLATE.rose} strokeWidth="1.4" />
      <circle cx={activeX} cy={activeImpactY} r="4.5" fill={PLATE.copper} stroke={PLATE.paper} strokeWidth="1.5" />
      <text x="300" y="173" textAnchor="end" fontSize="10.5" fill={PLATE.rose}>b = d₀/2 at 90°</text>

      {/* Shared θ axis tick labels */}
      {[10, 45, 90, 135, 180].map(deg => (
        <text
          key={deg}
          x={tx(deg)}
          y="238"
          textAnchor="middle"
          fontSize="10.5"
          fill={deg === 90 ? PLATE.rose : PLATE.ink}
          fontWeight={deg === 90 ? '600' : undefined}
        >
          {deg}°
        </text>
      ))}

      {/* Footer quantitative summary */}
      <text x="15" y="256" fontSize="11" fill={PLATE.copper} fontWeight="600">
        θ = {orbit.thetaDeg.toFixed(1)}° · e = {orbit.eccentricity.toFixed(3)} · dσ/dΩ = {formatBarns(orbit.dSigmaDOmegaBarns)} b/sr
      </text>
      <text x="15" y="271" fontSize="11" fill={PLATE.teal}>
        d₀ = {orbit.d0.toFixed(2)} fm · r_min = {orbit.rMin.toFixed(2)} fm
      </text>
      <text x="305" y="271" textAnchor="end" fontSize="11" fill={PLATE.muted}>
        b = {orbit.b.toFixed(2)} fm
      </text>
    </Plate>
  )
}
