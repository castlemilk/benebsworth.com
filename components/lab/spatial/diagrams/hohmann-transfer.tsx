import React from 'react'
import {
  BI_PARABOLIC_CROSSOVER,
  DEG,
  TAU,
  deltaVCurveSamples,
  hohmannTransfer,
  transferFrame,
  type TransferMode,
} from '../../../../lib/lab/spatial/models/hohmann-transfer'
import { PLATE, Plate, plotPoints, type PlateProps } from './plate'

const RHO_MIN = 1.2
const RHO_MAX = 30
const LOG_MIN = Math.log(RHO_MIN)
const LOG_SPAN = Math.log(RHO_MAX / RHO_MIN)
const DV_MAX = 0.84
const BAR_MAX = 0.62

const formatRatio = (rho: number) => (rho < 2 ? rho.toFixed(3) : rho < 10 ? rho.toFixed(2) : rho.toFixed(1))
const formatTime = (t: number) => (t >= 100 ? t.toFixed(0) : t.toFixed(2))
const formatAngle = (rad: number) => {
  const deg = rad / DEG
  return `${deg < -0.05 ? '−' : ''}${Math.abs(deg).toFixed(1)}°`
}

/**
 * Linked 320 × 278 paper plate: log-scale total impulse Δv / v₁ against target radius ratio r₂ / r₁
 * comparing Hohmann, bi-elliptic and bi-parabolic transfers with the r₂/r₁ = 11.94 crossover marker,
 * plus stacked impulse breakdown bars (Δv₁, Δv₂, Δv₃).
 */
export function HohmannTransferDiagram({ params, fraction }: PlateProps) {
  const mode: TransferMode = params.mode >= 0.5 ? 1 : 0
  const state = transferFrame(
    { radiusRatio: params.radiusRatio, mode, apogeeRatio: params.apogeeRatio },
    fraction,
  )
  const { hohmann, biElliptic, controls } = state
  const samples = deltaVCurveSamples(controls.apogeeRatio, 96, RHO_MIN, RHO_MAX)

  // Upper panel: log-x plot of total Δv / v₁ against r₂ / r₁ from 1.2 to 30.
  const x0 = 42
  const x1 = 305
  const y0 = 51
  const y1 = 147
  const sx = (rho: number) => x0 + ((x1 - x0) * (Math.log(Math.min(RHO_MAX, Math.max(RHO_MIN, rho))) - LOG_MIN)) / LOG_SPAN
  const sy = (dv: number) => y1 - ((y1 - y0) * Math.min(DV_MAX, Math.max(0, dv))) / DV_MAX

  const xCrossLimit = sx(BI_PARABOLIC_CROSSOVER)
  const yCrossLimit = sy(hohmannTransfer(BI_PARABOLIC_CROSSOVER).totalDv)
  const xCrossActive = sx(state.activeCrossoverRatio)
  const yCrossActive = sy(hohmannTransfer(state.activeCrossoverRatio).totalDv)
  const xActive = sx(controls.radiusRatio)
  const yHohmannActive = sy(hohmann.totalDv)
  const yBiActive = sy(biElliptic.totalDv)
  const isBi = state.activeMode === 'bi-elliptic'
  const yActive = isBi ? yBiActive : yHohmannActive

  const hohmannPath = plotPoints(samples.map(s => [sx(s.rho), sy(s.hohmannDv)]))
  const biEllipticPath = plotPoints(samples.map(s => [sx(s.rho), sy(s.biEllipticDv)]))
  const biParabolicPath = plotPoints(samples.map(s => [sx(s.rho), sy(s.biParabolicDv)]))

  // Lower panel: stacked horizontal impulse breakdown bars (Δv₁, Δv₂, Δv₃) on shared scale.
  const bx0 = 76
  const barWidth = 178
  const bw = (dv: number) => Math.max(0, Math.min(barWidth, (dv / BAR_MAX) * barWidth))

  const hW1 = bw(hohmann.dv1)
  const hW2 = bw(hohmann.dv2)
  const bW1 = bw(biElliptic.dv1)
  const bW2 = bw(biElliptic.dv2)
  const bW3 = bw(biElliptic.dv3)

  const activeDv1 = isBi ? biElliptic.dv1 : hohmann.dv1
  const activeDv2 = isBi ? biElliptic.dv2 : hohmann.dv2
  const activeDv3 = isBi ? biElliptic.dv3 : 0
  const savingPct = hohmann.totalDv > 0 ? (Math.abs(state.dvDifference) / hohmann.totalDv) * 100 : 0
  const periods = state.totalTime / TAU

  const comparisonClause = state.biEllipticWins
    ? `Bi-elliptic saves ${Math.abs(state.dvDifference).toFixed(4)} v₁ (${savingPct.toFixed(1)}%) past the 11.94 bi-parabolic threshold.`
    : `Hohmann saves ${Math.abs(state.dvDifference).toFixed(4)} v₁; bi-elliptic only beats Hohmann past r₂/r₁ = ${state.activeCrossoverRatio.toFixed(2)} (11.94 as r_b → ∞).`

  const title = `${isBi ? 'Bi-elliptic' : 'Hohmann'} transfer at radius ratio r₂/r₁ = ${formatRatio(controls.radiusRatio)} with r_b/r₂ = ${controls.apogeeRatio.toFixed(1)}: Hohmann total Δv/v₁ = ${hohmann.totalDv.toFixed(4)} (Δv₁ = ${hohmann.dv1.toFixed(4)}, Δv₂ = ${hohmann.dv2.toFixed(4)}), bi-elliptic total Δv/v₁ = ${biElliptic.totalDv.toFixed(4)} (Δv₁ = ${biElliptic.dv1.toFixed(4)}, Δv₂ = ${biElliptic.dv2.toFixed(4)}, Δv₃ = ${biElliptic.dv3.toFixed(4)}). Active transfer time is ${formatTime(state.totalTime)} canonical units (${formatTime(periods)} inner periods) with launch phase ${formatAngle(state.launchPhaseAngle)}. ${comparisonClause}`

  return (
    <Plate title={title} heading="Transfer cost and crossover">
      {/* Compact inline legend above the log-x plot */}
      <text x="15" y="42" fontSize="11">Δv / v₁</text>
      <line x1="62" y1="38.5" x2="73" y2="38.5" stroke={PLATE.blue} strokeWidth="2" />
      <text x="76" y="42" fontSize="10.5" fill={PLATE.blue} fontWeight="600">Hohmann</text>
      <line x1="133" y1="38.5" x2="144" y2="38.5" stroke={PLATE.copper} strokeWidth="2" />
      <text x="147" y="42" fontSize="10.5" fill={PLATE.copper} fontWeight="600">Bi-elliptic</text>
      <line x1="205" y1="38.5" x2="216" y2="38.5" stroke={PLATE.muted} strokeWidth="1.4" strokeDasharray="3 2" />
      <text x="219" y="42" fontSize="10.5" fill={PLATE.muted}>Bi-parabolic</text>

      {/* Plot frame and shaded bi-elliptic advantage region right of 11.94 */}
      <rect x={xCrossLimit} y={y0} width={x1 - xCrossLimit} height={y1 - y0} fill={PLATE.teal} fillOpacity="0.08" />
      <rect x={x0} y={y0} width={x1 - x0} height={y1 - y0} fill="none" stroke={PLATE.guide} />

      {/* Horizontal gridlines and y-axis ticks */}
      {[0, 0.2, 0.4, 0.6, 0.8].map(tick => (
        <g key={tick}>
          {tick > 0 && (
            <path d={`M${x0} ${sy(tick).toFixed(2)}H${x1}`} stroke={PLATE.guide} strokeDasharray="2 3" strokeOpacity="0.7" />
          )}
          <text x={x0 - 5} y={sy(tick) + 3.5} textAnchor="end" fontSize="10.5">
            {tick === 0 ? '0' : tick.toFixed(1)}
          </text>
        </g>
      ))}

      {/* X-axis ticks (log scale) */}
      {[
        { rho: 1.2, label: '1.2', highlight: false },
        { rho: 2, label: '2', highlight: false },
        { rho: 5, label: '5', highlight: false },
        { rho: BI_PARABOLIC_CROSSOVER, label: '11.94', highlight: true },
        { rho: 30, label: '30', highlight: false },
      ].map(({ rho, label, highlight }) => {
        const tx = sx(rho)
        return (
          <g key={label}>
            <line x1={tx} y1={y1} x2={tx} y2={y1 + 3.5} stroke={highlight ? PLATE.rose : PLATE.guide} />
            <text
              x={tx}
              y={y1 + 13}
              textAnchor={rho === 30 ? 'end' : rho === 1.2 ? 'start' : 'middle'}
              fontSize="10.5"
              fill={highlight ? PLATE.rose : PLATE.ink}
              fontWeight={highlight ? '600' : '400'}
            >
              {label}
            </text>
          </g>
        )
      })}

      {/* Exact 11.94 bi-parabolic crossover line and active cursor hairline */}
      <line x1={xCrossLimit} y1={y0} x2={xCrossLimit} y2={y1} stroke={PLATE.rose} strokeWidth="1.2" strokeDasharray="3 2.5" />
      <line x1={xActive} y1={y0} x2={xActive} y2={y1} stroke={PLATE.ink} strokeWidth="1" strokeOpacity="0.35" strokeDasharray="2 2" />

      {/* Regime labels tucked in guaranteed-empty space below all three curves */}
      <text x={xCrossLimit - 6} y={y1 - 8} textAnchor="end" fontSize="10.5" fill={PLATE.blue}>Hohmann cheaper</text>
      <text x={xCrossLimit + 5} y={y1 - 8} fontSize="10.5" fill={PLATE.teal} fontWeight="600">Bi-elliptic</text>

      {/* Three exact analytical curves */}
      <polyline points={biParabolicPath} fill="none" stroke={PLATE.muted} strokeWidth="1.2" strokeDasharray="3 2.5" />
      <polyline points={hohmannPath} fill="none" stroke={PLATE.blue} strokeWidth="1.9" />
      <polyline points={biEllipticPath} fill="none" stroke={PLATE.copper} strokeWidth="1.9" />

      {/* Crossover markers: 11.94 (bi-parabolic limit) and finite-r_b crossover */}
      <circle cx={xCrossLimit} cy={yCrossLimit} r="3" fill={PLATE.paper} stroke={PLATE.rose} strokeWidth="1.5" />
      <circle cx={xCrossActive} cy={yCrossActive} r="2.6" fill={PLATE.copper} />

      {/* Active radius ratio markers on both curves */}
      <circle
        cx={xActive}
        cy={isBi ? yHohmannActive : yBiActive}
        r="3.2"
        fill={PLATE.paper}
        stroke={isBi ? PLATE.blue : PLATE.copper}
        strokeWidth="1.5"
      />
      <circle
        cx={xActive}
        cy={yActive}
        r="4.5"
        fill={isBi ? PLATE.copper : PLATE.blue}
        stroke={PLATE.paper}
        strokeWidth="1.5"
      />

      {/* Lower panel: stacked impulse breakdown bars (Δv₁, Δv₂, Δv₃) */}
      <text x="15" y="175" fontSize="11">
        {isBi
          ? <>Impulse breakdown · Bi-elliptic (r<tspan fontSize="8" dy="2">b</tspan><tspan dy="-2">/r₂ = {controls.apogeeRatio.toFixed(1)})</tspan></>
          : 'Impulse breakdown · Hohmann (2 burns)'}
      </text>

      {/* Hohmann stacked bar */}
      <text x={bx0 - 6} y="195" textAnchor="end" fontSize="10.5" fontWeight={isBi ? '400' : '600'} fill={isBi ? PLATE.muted : PLATE.blue}>
        Hohmann
      </text>
      <rect x={bx0} y="184" width={barWidth} height="13" fill="none" stroke={PLATE.guide} strokeOpacity="0.65" />
      <rect x={bx0} y="184" width={hW1} height="13" fill={PLATE.teal} fillOpacity={isBi ? 0.45 : 0.92} />
      <rect x={bx0 + hW1} y="184" width={hW2} height="13" fill={PLATE.violet} fillOpacity={isBi ? 0.45 : 0.92} />
      <text x="305" y="195" textAnchor="end" fontSize="10.5" fontWeight={isBi ? '400' : '600'} fill={isBi ? PLATE.muted : PLATE.blue}>
        {hohmann.totalDv.toFixed(4)}
      </text>

      {/* Bi-elliptic stacked bar */}
      <text x={bx0 - 6} y="214" textAnchor="end" fontSize="10.5" fontWeight={isBi ? '600' : '400'} fill={isBi ? PLATE.copper : PLATE.muted}>
        Bi-elliptic
      </text>
      <rect x={bx0} y="203" width={barWidth} height="13" fill="none" stroke={PLATE.guide} strokeOpacity="0.65" />
      <rect x={bx0} y="203" width={bW1} height="13" fill={PLATE.teal} fillOpacity={isBi ? 0.92 : 0.45} />
      <rect x={bx0 + bW1} y="203" width={bW2} height="13" fill={PLATE.violet} fillOpacity={isBi ? 0.92 : 0.45} />
      <rect x={bx0 + bW1 + bW2} y="203" width={bW3} height="13" fill={PLATE.rose} fillOpacity={isBi ? 0.92 : 0.45} />
      <text x="305" y="214" textAnchor="end" fontSize="10.5" fontWeight={isBi ? '600' : '400'} fill={isBi ? PLATE.copper : PLATE.muted}>
        {biElliptic.totalDv.toFixed(4)}
      </text>

      {/* Active burn breakdown swatch row */}
      <rect x="15" y="224" width="8" height="8" fill={PLATE.teal} />
      <text x="27" y="232" fontSize="10.5">Δv₁ {activeDv1.toFixed(4)}</text>
      <rect x="111" y="224" width="8" height="8" fill={PLATE.violet} />
      <text x="123" y="232" fontSize="10.5">Δv₂ {activeDv2.toFixed(4)}</text>
      <rect x="207" y="224" width="8" height="8" fill={PLATE.rose} />
      <text x="219" y="232" fontSize="10.5">Δv₃ {activeDv3.toFixed(4)}</text>

      {/* Quantitative footer */}
      <text x="15" y="250" fontSize="11">
        r₂/r₁ = {formatRatio(controls.radiusRatio)} · t = {formatTime(state.totalTime)} ({formatTime(periods)} T₁) · φ₀ = {formatAngle(state.launchPhaseAngle)}
      </text>
      <text x="15" y="268" fontSize="10.5" fontWeight="600" fill={state.biEllipticWins ? PLATE.teal : PLATE.blue}>
        {state.biEllipticWins
          ? `Bi-elliptic saves ${Math.abs(state.dvDifference).toFixed(4)} v₁ (${savingPct.toFixed(1)}%) · cross ${state.activeCrossoverRatio.toFixed(2)}`
          : `Hohmann cheaper by ${Math.abs(state.dvDifference).toFixed(4)} v₁ · cross ${state.activeCrossoverRatio.toFixed(2)}`}
      </text>
    </Plate>
  )
}
