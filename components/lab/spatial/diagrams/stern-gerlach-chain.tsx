import React from 'react'
import { chainState, transmissionCurve } from '../../../../lib/lab/spatial/models/stern-gerlach-chain'
import { PLATE, Plate, plotPoints, type PlateProps } from './plate'

const LEFT = 42
const RIGHT = 306
const TOP = 50
const BOTTOM = 128

const BAR_TOP = 195
const BAR_BOTTOM = 235
const BAR_HEIGHT = BAR_BOTTOM - BAR_TOP
const BAR_WIDTH = 22

const thetaX = (deg: number) => LEFT + (RIGHT - LEFT) * (deg / 180)
const probY = (p: number) => BOTTOM - (BOTTOM - TOP) * Math.min(1, Math.max(0, p))
const barTopY = (p: number) => BAR_BOTTOM - BAR_HEIGHT * Math.min(1, Math.max(0, p))

function pct(p: number, digits = 1): string {
  const val = Math.abs(p * 100) < 1e-9 ? 0 : p * 100
  return `${val.toFixed(digits)}%`
}

function pctCompact(p: number): string {
  const val = Math.abs(p * 100) < 1e-9 ? 0 : p * 100
  return Math.abs(val - Math.round(val)) < 0.05 ? `${Math.round(val)}%` : `${val.toFixed(1)}%`
}

function signed(v: number, digits: number): string {
  if (Math.abs(v) < 0.5 * 10 ** -digits) return `0.${'0'.repeat(digits)}`
  return `${v < 0 ? '−' : '+'}${Math.abs(v).toFixed(digits)}`
}

/**
 * Linked ink-on-paper plate for the three-stage Stern-Gerlach chain.
 * Top: P₂(θ) = cos²(θ/2), blocked P₃(θ) = cos²(θ/2) cos²((θ₃ − θ)/2), and coherently
 * recombined P₃(θ₃) = cos²(θ₃/2) across θ ∈ [0°, 180°].
 * Bottom: stage-by-stage oven-beam intensity waterfall comparing Blocked vs Recombined.
 */
export function SternGerlachChainDiagram({ params, fraction }: PlateProps) {
  const state = chainState({ theta: params.theta, mode: params.mode, theta3: params.theta3 }, fraction)
  const curve = transmissionCurve(state.theta3Deg, 61)
  const { recombined, waterfall } = state

  const p2Points = plotPoints(curve.map(pt => [thetaX(pt.thetaDeg), probY(pt.p2)]))
  const p3BlockedPoints = plotPoints(curve.map(pt => [thetaX(pt.thetaDeg), probY(pt.p3Blocked)]))
  const p3RecY = probY(state.p3Recombined)
  const curX = thetaX(state.thetaDeg)

  const modePhrase = recombined ? 'coherent recombination' : 'blocking the |−θ⟩ branch'
  const title = `With Stage 2 at ${state.thetaDeg.toFixed(0)}° and Stage 3 pass axis at ${state.theta3Deg.toFixed(0)}° under ${modePhrase}, Stage 2 passes ${pct(state.p2Active)} of the |+z⟩ beam and Stage 3 transmits ${pct(state.p3Active)} (${pct(0.5 * state.p3Active)} of the oven beam). Blocked transmission is ${pct(state.p3Blocked)} against ${pct(state.p3Recombined)} when coherently recombined, with branch amplitudes A₊ = ${signed(state.ampPlus, 3)} and A₋ = ${signed(state.ampMinus, 3)}.`

  const bars: { x: number; value: number; fill: string; active: boolean }[] = [
    { x: 36, value: waterfall.oven, fill: PLATE.muted, active: true },
    { x: 86, value: waterfall.stage1, fill: PLATE.teal, active: true },
    { x: 148, value: waterfall.stage2Blocked, fill: PLATE.violet, active: !recombined },
    { x: 186, value: waterfall.stage2Recombined, fill: PLATE.copper, active: recombined },
    { x: 248, value: waterfall.stage3Blocked, fill: PLATE.violet, active: !recombined },
    { x: 286, value: waterfall.stage3Recombined, fill: PLATE.copper, active: recombined },
  ]

  return <Plate title={title} heading="Transmission vs tilt θ">
    <text x="15" y="41" fontSize="11" fill={PLATE.muted}>
      {state.theta3Deg === 180
        ? 'Fraction of |+z⟩ beam · crossed SG 3 (θ₃ = 180°)'
        : `Fraction of |+z⟩ beam · SG 3 axis θ₃ = ${state.theta3Deg.toFixed(0)}°`}
    </text>

    {[1, 0.5, 0].map(level => <g key={level}>
      <path d={`M${LEFT} ${probY(level).toFixed(2)}H${RIGHT}`} stroke={PLATE.guide} strokeWidth={level === 0 ? 1 : 0.7} />
      <text x={LEFT - 5} y={(probY(level) + 3.5).toFixed(2)} textAnchor="end" fontSize="10.5">{`${Math.round(level * 100)}%`}</text>
    </g>)}
    <path d={`M${LEFT} ${probY(0.25).toFixed(2)}H${RIGHT}`} stroke={PLATE.guide} strokeWidth="0.7" strokeDasharray="2 3" />

    {[45, 90, 135].map(deg => <path key={deg} d={`M${thetaX(deg).toFixed(2)} ${TOP}V${BOTTOM}`} stroke={PLATE.guide} strokeWidth="0.6" strokeDasharray="2 3" />)}
    {[0, 45, 90, 135, 180].map(deg => <text key={deg} x={thetaX(deg).toFixed(2)} y="141"
      textAnchor={deg === 0 ? 'start' : deg === 180 ? 'end' : 'middle'} fontSize="10.5">{deg}°</text>)}

    <polyline points={p2Points} fill="none" stroke={PLATE.teal} strokeWidth="1.6" strokeLinejoin="round" />
    <path d={`M${LEFT} ${p3RecY.toFixed(2)}H${RIGHT}`} fill="none" stroke={PLATE.copper}
      strokeWidth={recombined ? 2.2 : 1.5} strokeDasharray={recombined ? undefined : '4 3'} />
    <polyline points={p3BlockedPoints} fill="none" stroke={PLATE.violet}
      strokeWidth={recombined ? 1.6 : 2.4} strokeLinejoin="round" />

    <path d={`M${curX.toFixed(2)} ${TOP}V${BOTTOM}`} stroke={PLATE.ink} strokeWidth="1" />
    <circle cx={curX.toFixed(2)} cy={probY(state.p2Blocked).toFixed(2)} r="3.2" fill={PLATE.teal} stroke={PLATE.paper} strokeWidth="1" />
    <circle cx={curX.toFixed(2)} cy={probY(state.p3Blocked).toFixed(2)} r={recombined ? 3.2 : 4.4} fill={PLATE.violet} stroke={PLATE.paper} strokeWidth="1.3" />
    <circle cx={curX.toFixed(2)} cy={p3RecY.toFixed(2)} r={recombined ? 4.4 : 3.2} fill={PLATE.copper} stroke={PLATE.paper} strokeWidth="1.3" />

    <text y="156" fontSize="10.5" fontWeight="600">
      <tspan x="15" fill={PLATE.teal}>P₂ cos²(θ/2)</tspan>
      <tspan x="108" fill={PLATE.violet}>P₃ blocked</tspan>
      <tspan x="192" fill={PLATE.copper}>P₃ recombined</tspan>
    </text>

    <text x="15" y="174" fontSize="11" fill={PLATE.muted}>Oven beam waterfall · Blocked vs Recombined</text>
    {[1, 0.5, 0].map(level => <path key={level} d={`M18 ${barTopY(level).toFixed(2)}H306`} stroke={PLATE.guide} strokeWidth={level === 0 ? 1 : 0.6} />)}

    {bars.map((bar, index) => {
      const h = Math.max(1.5, BAR_HEIGHT * bar.value)
      const y = BAR_BOTTOM - h
      const labelY = Math.min(BAR_BOTTOM - 5, y - 4)
      return <g key={index}>
        <rect x={(bar.x - BAR_WIDTH / 2).toFixed(2)} y={y.toFixed(2)} width={BAR_WIDTH} height={h.toFixed(2)}
          fill={bar.fill} opacity={bar.active ? 0.92 : 0.36}
          stroke={bar.active && index >= 2 ? PLATE.ink : 'none'} strokeWidth="1" />
        <text x={bar.x} y={labelY.toFixed(2)} textAnchor="middle" fontSize="10.5"
          fontWeight={bar.active ? '600' : '400'} fill={bar.active ? PLATE.ink : PLATE.muted}>
          {pctCompact(bar.value)}
        </text>
      </g>
    })}

    <text x="36" y="249" textAnchor="middle" fontSize="10.5">Oven</text>
    <text x="86" y="249" textAnchor="middle" fontSize="10.5">SG 1</text>
    <text x="167" y="249" textAnchor="middle" fontSize="10.5">SG 2</text>
    <text x="267" y="249" textAnchor="middle" fontSize="10.5">SG 3</text>

    <text x="15" y="268" fontSize="11" fontWeight="600" fill={recombined ? PLATE.copper : PLATE.violet}>
      {recombined
        ? `θ = ${state.thetaDeg.toFixed(0)}° · Recombined · P₃ ${pct(state.p3Active)}`
        : `θ = ${state.thetaDeg.toFixed(0)}° · P₂ ${pct(state.p2Blocked)} · P₃ ${pct(state.p3Active)}`}
    </text>
    <text x="306" y="268" textAnchor="end" fontSize="10.5" fill={PLATE.ink}>
      A₊ {signed(state.ampPlus, 2)} · A₋ {signed(state.ampMinus, 2)}
    </text>
  </Plate>
}
