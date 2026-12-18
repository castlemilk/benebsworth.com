import React from 'react'
import {
  formatFrequency,
  formatLag,
  formatLength,
  formatMagnitude,
  formatRadius,
  formatRatio,
  formatResistanceRatio,
  formatSigned,
  highFrequencyResistance,
  impedanceRatio,
  lowFrequencyResistance,
  radiusOfLag,
  skinState,
} from '../../../../lib/lab/spatial/models/skin-effect-conductor'
import { PLATE, Plate, plotPoints, type PlateProps } from './plate'

const DEG = 180 / Math.PI

// Left column: two profiles against r/a (axis at the left edge, surface at the right edge).
const LX0 = 40
const LX1 = 140
const MAG_TOP = 58
const MAG_BOTTOM = 118
const LAG_TOP = 134
const LAG_BOTTOM = 196
const sx = (s: number) => LX0 + (LX1 - LX0) * s
const magY = (m: number) => MAG_BOTTOM - (MAG_BOTTOM - MAG_TOP) * Math.min(1, Math.max(0, m))

// Right column: R_ac/R_dc against a/δ on logarithmic axes.
const RX0 = 198
const RX1 = 304
const R_TOP = 58
const R_BOTTOM = 196
const X_LOG_MIN = -1
const X_LOG_MAX = 4
const Y_LOG_MAX = Math.log10(5000)
const lawX = (x: number) => RX0 + ((Math.min(X_LOG_MAX, Math.max(X_LOG_MIN, Math.log10(x))) - X_LOG_MIN) / (X_LOG_MAX - X_LOG_MIN)) * (RX1 - RX0)
const lawY = (ratio: number) => R_BOTTOM - (Math.min(Y_LOG_MAX, Math.max(0, Math.log10(ratio))) / Y_LOG_MAX) * (R_BOTTOM - R_TOP)

/** The exact resistance law, sampled once: it does not depend on the controls. */
const LAW_CURVE: [number, number][] = Array.from({ length: 121 }, (_, i) => {
  const x = 10 ** (X_LOG_MIN + ((X_LOG_MAX - X_LOG_MIN) * i) / 120)
  return [lawX(x), lawY(impedanceRatio(x)[0])]
})
const SHELL_CURVE: [number, number][] = Array.from({ length: 40 }, (_, i) => {
  const x = 10 ** (0.2 + ((X_LOG_MAX - 0.2) * i) / 39)
  return [lawX(x), lawY(highFrequencyResistance(x, 2))]
})
const THIN_CURVE: [number, number][] = Array.from({ length: 24 }, (_, i) => {
  const x = 10 ** (X_LOG_MIN + ((0.62 - X_LOG_MIN) * i) / 23)
  return [lawX(x), lawY(lowFrequencyResistance(x))]
})

const Sub = ({ children }: { children: React.ReactNode }) => <tspan dy="2.5" fontSize="8.5">{children}</tspan>
/** Back on the baseline after a subscript; `dx` sets the gap explicitly so no renderer has to keep a leading space. */
const Base = ({ dx = 0, children }: { dx?: number; children: React.ReactNode }) => <tspan dy="-2.5" dx={dx}>{children}</tspan>

/**
 * Left: |J(r)|/|J_s| and the phase lag behind the surface against r/a, each beside the plane-slab
 * rule e^{−d/δ} and d/δ. Right: the exact R_ac/R_dc against a/δ with both asymptotes and the live
 * operating point. Copper dots ride the lag curve at the radii where the current is zero now,
 * the surface included when ωt is 90° or 270°.
 */
export function SkinEffectConductorDiagram({ params, fraction }: PlateProps) {
  const state = skinState({ logFreq: params.logFreq, radius: params.radius, material: params.material }, fraction)
  const x = state.ratio
  const profile = state.profile
  const lagMax = Math.max(90, Math.ceil((state.centreLagDeg - 1e-9) / 90) * 90)
  // Past 9990° the lag axis is labelled in whole cycles, as the readout is.
  const inCycles = lagMax > 9990
  const lagY = (deg: number) => LAG_BOTTOM - (LAG_BOTTOM - LAG_TOP) * Math.min(1, Math.max(0, deg / lagMax))

  const magnitudeCurve: [number, number][] = profile.map(sample => [sx(sample.s), magY(sample.magnitude)])
  const lagCurve: [number, number][] = profile.map(sample => [sx(sample.s), lagY(sample.lag * DEG)])
  const slabMagnitude: [number, number][] = profile.map(sample => [sx(sample.s), magY(Math.exp(-x * (1 - sample.s)))])
  const slabLag: [number, number][] = profile.map(sample => [sx(sample.s), lagY(x * (1 - sample.s) * DEG)])

  // Radii where the lag lies between 90° and 270° (mod 360°): the current there opposes the surface peak.
  const opposed: [number, number][] = []
  for (let n = 0; n < 6; n++) {
    const outer = radiusOfLag(x, Math.PI / 2 + n * 2 * Math.PI)
    if (outer === null) break
    const inner = radiusOfLag(x, (3 * Math.PI) / 2 + n * 2 * Math.PI) ?? 0
    opposed.push([inner, outer])
  }

  // Zero crossings of the instantaneous current: cos(ωt − lag) = 0. A lag of zero is the surface
  // itself, which is a node at ωt = 90° and 270°.
  const nodes: { s: number; lagDeg: number }[] = []
  for (let n = -1; n < 40 && nodes.length < 10; n++) {
    const raw = state.omegaT - Math.PI / 2 + n * Math.PI
    if (raw < -1e-9) continue
    const lag = Math.max(0, raw)
    const s = radiusOfLag(x, lag)
    if (s === null) break
    nodes.push({ s, lagDeg: lag * DEG })
  }

  const skinEdge = x > 1 ? 1 - 1 / x : null
  const pointX = lawX(x)
  const pointY = lawY(state.resistanceRatio)
  const offScale = x < 10 ** X_LOG_MIN
  const centreText = formatMagnitude(state.centreLog10)
  const lagText = formatLag(state.centreLagDeg)
  const slabText = formatMagnitude(state.slabCentreLog10)
  const axisLine = `Axis ${centreText} of surface, lag ${lagText}`
  const title = `${state.material.name} conductor of radius ${formatRadius(state.radius)} at ${formatFrequency(state.frequency)}: skin depth ${formatLength(state.delta)}, radius ${formatRatio(x)} skin depths, AC resistance ${formatResistanceRatio(state.resistanceRatio)} times the DC value. The current density on the axis is ${centreText} of the surface value and lags it by ${lagText}; a plane slab of the same depth would give ${slabText}. At ωt = ${state.omegaTDeg.toFixed(0)}° the surface density is ${formatSigned(state.surfaceNow, 3)} and the axis density ${formatSigned(state.centreNow, 3)} of the surface amplitude.`

  return (
    <Plate title={title} heading="Profile and AC resistance">
      <text x="15" y="40" fontSize="10.5" fill={PLATE.muted}>
        {state.material.name} · {formatFrequency(state.frequency)} · a = {formatRadius(state.radius)} · δ = {formatLength(state.delta)}
      </text>

      <defs>
        <clipPath id="skin-mag-clip"><rect x={LX0} y={MAG_TOP} width={LX1 - LX0} height={MAG_BOTTOM - MAG_TOP} /></clipPath>
        <clipPath id="skin-lag-clip"><rect x={LX0} y={LAG_TOP} width={LX1 - LX0} height={LAG_BOTTOM - LAG_TOP} /></clipPath>
        <clipPath id="skin-law-clip"><rect x={RX0} y={R_TOP} width={RX1 - RX0} height={R_BOTTOM - R_TOP} /></clipPath>
      </defs>

      {/* Bands where the current opposes the surface peak, across both profiles */}
      {opposed.flatMap(([inner, outer], idx) => [[MAG_TOP, MAG_BOTTOM], [LAG_TOP, LAG_BOTTOM]].map(([top, bottom]) => (
        <rect
          key={`opposed-${idx}-${top}`}
          x={sx(inner).toFixed(2)}
          y={top}
          width={Math.max(0, sx(outer) - sx(inner)).toFixed(2)}
          height={bottom - top}
          fill={PLATE.violet}
          fillOpacity="0.14"
        />
      )))}

      {/* Magnitude profile */}
      <rect x={LX0} y={MAG_TOP} width={LX1 - LX0} height={MAG_BOTTOM - MAG_TOP} fill="none" stroke={PLATE.guide} />
      <path d={`M${LX0} ${magY(0.5)}H${LX1}`} stroke={PLATE.guide} strokeWidth="0.6" strokeDasharray="2 2" />
      <g clipPath="url(#skin-mag-clip)">
        <polyline points={plotPoints(slabMagnitude)} fill="none" stroke={PLATE.muted} strokeWidth="1" strokeDasharray="3 2" />
        <polyline points={plotPoints(magnitudeCurve)} fill="none" stroke={PLATE.teal} strokeWidth="1.9" />
      </g>
      {skinEdge !== null && (
        <>
          <path d={`M${sx(skinEdge).toFixed(2)} ${MAG_TOP}V${LAG_BOTTOM}`} stroke={PLATE.olive} strokeWidth="0.9" strokeDasharray="2 2" />
          <path d={`M${sx(skinEdge).toFixed(2)} ${MAG_TOP - 3}H${LX1}`} stroke={PLATE.olive} strokeWidth="1.6" />
          <text x={Math.max(LX0 + 4, (sx(skinEdge) + LX1) / 2)} y={MAG_TOP - 5} textAnchor="middle" fontSize="10.5" fill={PLATE.olive}>δ</text>
        </>
      )}
      <circle cx={LX0} cy={magY(state.centreMagnitude)} r="2.6" fill={PLATE.teal} stroke={PLATE.paper} strokeWidth="0.9" />
      <text x={LX0 - 4} y={MAG_TOP + 4} textAnchor="end" fontSize="10.5">1</text>
      <text x={LX0 - 4} y={MAG_BOTTOM + 3} textAnchor="end" fontSize="10.5">0</text>
      <text transform={`translate(22 ${(MAG_TOP + MAG_BOTTOM) / 2}) rotate(-90)`} textAnchor="middle" fontSize="10.5" fill={PLATE.teal}>
        |J| / |J<Sub>s</Sub><Base>|</Base>
      </text>

      {/* Phase lag profile */}
      <rect x={LX0} y={LAG_TOP} width={LX1 - LX0} height={LAG_BOTTOM - LAG_TOP} fill="none" stroke={PLATE.guide} />
      {lagMax <= 360 && [90, 180, 270].filter(mark => mark < lagMax).map(mark => (
        <path key={`lag-${mark}`} d={`M${LX0} ${lagY(mark).toFixed(2)}H${LX1}`} stroke={PLATE.guide} strokeWidth="0.6" strokeDasharray="2 2" />
      ))}
      <g clipPath="url(#skin-lag-clip)">
        <polyline points={plotPoints(slabLag)} fill="none" stroke={PLATE.muted} strokeWidth="1" strokeDasharray="3 2" />
        <polyline points={plotPoints(lagCurve)} fill="none" stroke={PLATE.violet} strokeWidth="1.9" />
      </g>
      {nodes.map((node, idx) => (
        <circle
          key={`node-${idx}`}
          cx={sx(node.s).toFixed(2)}
          cy={lagY(node.lagDeg).toFixed(2)}
          r="2.7"
          fill={PLATE.copper}
          stroke={PLATE.paper}
          strokeWidth="0.9"
        />
      ))}
      <text x={LX0 - 4} y={LAG_TOP + 4} textAnchor="end" fontSize="10.5">{inCycles ? Math.round(lagMax / 360) : `${lagMax}°`}</text>
      <text x={LX0 - 4} y={LAG_BOTTOM + 3} textAnchor="end" fontSize="10.5">{inCycles ? '0' : '0°'}</text>
      <text transform={`translate(22 ${(LAG_TOP + LAG_BOTTOM) / 2 + (inCycles ? 5 : 0)}) rotate(-90)`} textAnchor="middle" fontSize="10.5" fill={PLATE.violet}>
        {inCycles ? 'lag, cycles' : 'lag'}
      </text>

      {[0, 0.5, 1].map(tick => (
        <text key={`s-${tick}`} x={sx(tick)} y={LAG_BOTTOM + 12} textAnchor="middle" fontSize="10.5">{tick}</text>
      ))}
      <text x={(LX0 + LX1) / 2} y={LAG_BOTTOM + 24} textAnchor="middle" fontSize="10.5" fill={PLATE.muted}>axis · r / a · surface</text>

      {/* Resistance law */}
      <rect x={RX0} y={R_TOP} width={RX1 - RX0} height={R_BOTTOM - R_TOP} fill="none" stroke={PLATE.guide} />
      {[10, 100, 1000].map(mark => (
        <path key={`r-${mark}`} d={`M${RX0} ${lawY(mark).toFixed(2)}H${RX1}`} stroke={PLATE.guide} strokeWidth="0.6" strokeDasharray="2 2" />
      ))}
      <g clipPath="url(#skin-law-clip)">
        <polyline points={plotPoints(THIN_CURVE)} fill="none" stroke={PLATE.blue} strokeWidth="1" strokeDasharray="1.5 2" />
        <polyline points={plotPoints(LAW_CURVE)} fill="none" stroke={PLATE.teal} strokeWidth="1.9" />
        {/* The thick-wire asymptote runs on top of the exact law: drawn underneath, it vanished beyond a/δ ≈ 3. */}
        <polyline points={plotPoints(SHELL_CURVE)} fill="none" stroke={PLATE.muted} strokeWidth="1.1" strokeDasharray="3 3" />
        <path d={`M${pointX.toFixed(2)} ${R_BOTTOM}V${pointY.toFixed(2)}H${RX0}`} fill="none" stroke={PLATE.copper} strokeWidth="0.9" strokeDasharray="2 2" />
        {/* Paper behind the key, so a high operating point's crosshair does not run through its text. */}
        <rect x={RX0 + 2} y={R_TOP + 2} width="76" height="42" fill={PLATE.paper} fillOpacity="0.92" />
      </g>
      <circle cx={pointX.toFixed(2)} cy={pointY.toFixed(2)} r="3.8" fill={PLATE.copper} stroke={PLATE.paper} strokeWidth="1.2" />
      {offScale && (
        <>
          <rect x={RX0 + 6} y={R_BOTTOM - 26} width="52" height="13" fill={PLATE.paper} fillOpacity="0.9" />
          <text x={RX0 + 8} y={R_BOTTOM - 16} fontSize="10.5" fill={PLATE.copper}>← {formatRatio(x)}</text>
        </>
      )}
      <text x={RX0 + 5} y={R_TOP + 13} fontSize="10.5" fill={PLATE.teal}>
        R<Sub>ac</Sub><Base dx={2.5}>/ R</Base><Sub>dc</Sub>
      </text>
      <text x={RX0 + 5} y={R_TOP + 27} fontSize="10.5" fill={PLATE.muted}>– – a/2δ + ¼</text>
      <text x={RX0 + 5} y={R_TOP + 40} fontSize="10.5" fill={PLATE.blue}>··· 1 + (a/δ)⁴/48</text>
      {[[1, '1'], [10, '10'], [100, '100'], [1000, '10³']].map(([value, label]) => (
        <text key={`ry-${label}`} x={RX0 - 4} y={lawY(value as number) + 3.5} textAnchor="end" fontSize="10.5">{label}</text>
      ))}
      {[[0.1, '0.1'], [1, '1'], [10, '10'], [100, '10²'], [1000, '10³'], [10000, '10⁴']].map(([value, label]) => (
        <text key={`rx-${label}`} x={lawX(value as number)} y={R_BOTTOM + 12} textAnchor="middle" fontSize="10.5">{label}</text>
      ))}
      <text x={(RX0 + RX1) / 2} y={R_BOTTOM + 24} textAnchor="middle" fontSize="10.5" fill={PLATE.muted}>radius in skin depths, a / δ</text>

      {/* Three-line quantitative footer */}
      <text x="15" y="238" fontSize="10.8" fontWeight="600" fill={PLATE.teal}>
        R<Sub>ac</Sub><Base dx={2.5}>/ R</Base><Sub>dc</Sub><Base dx={3}>= {formatResistanceRatio(state.resistanceRatio)}</Base>
      </text>
      <text x="305" y="238" textAnchor="end" fontSize="10.8" fill={PLATE.ink}>a / δ = {formatRatio(x)}</text>
      <text x="15" y="254" fontSize="10.5" fill={PLATE.violet}>{axisLine}</text>
      {axisLine.length <= 41 && <text x="305" y="254" textAnchor="end" fontSize="10.5" fill={PLATE.muted}>slab {slabText}</text>}
      <text x="15" y="270" fontSize="10.5" fill={PLATE.copper}>
        ωt = {state.omegaTDeg.toFixed(0)}° · surface {formatSigned(state.surfaceNow, 3)} · axis {formatSigned(state.centreNow, 3)}
      </text>
      <text x="305" y="270" textAnchor="end" fontSize="10.5" fill={PLATE.rose}>mean {formatSigned(state.meanNow, 3)}</text>
    </Plate>
  )
}
