import React from 'react'
import {
  configLabel, fixed, fullBridgeFormula, halfBridgeFormula, quarterBridgeFormula, wheatstoneState,
  type BridgeConfig,
} from '../../../../lib/lab/spatial/models/wheatstone-bridge-sensitivity'
import { PLATE, Plate, plotPoints, type PlateProps } from './plate'

/** Bottom panel: V_th / V_s against fractional change δ ∈ [−40%, +40%]. */
const PLOT = { left: 42, right: 300, top: 176, bottom: 226, yMax: 0.42 }

/**
 * Linked plate for the Wheatstone bridge Lab.
 * Top panel: Wheatstone diamond schematic with active arms highlighted, live node voltages
 * V_A and V_B, and Thévenin / loaded detector readouts.
 * Bottom panel: normalised open-circuit bridge voltage V_th / V_s against fractional resistance
 * change δ, contrasting quarter-bridge sag with the linear tangent and push-pull bridges.
 */
export function WheatstoneBridgeDiagram({ params, fraction }: PlateProps) {
  const config = (params.config === 2 || params.config === 4 ? params.config : 1) as BridgeConfig
  const state = wheatstoneState(
    {
      deltaPct: params.deltaPct,
      config,
      supplyDriftPct: params.supplyDriftPct,
      loadRatio: params.loadRatio,
    },
    fraction,
  )
  const { live, delta, vSupplyLive, rLoad, input } = state

  // Schematic diamond centres inside x ∈ [16, 178], y ∈ [48, 158].
  const cx = 96
  const cy = 104
  const rx = 50
  const ry = 42
  const top: [number, number] = [cx, cy - ry]
  const bottom: [number, number] = [cx, cy + ry]
  const left: [number, number] = [cx - rx, cy]
  const right: [number, number] = [cx + rx, cy]

  const activeR1 = config === 2 || config === 4
  const activeR2 = true
  const activeR3 = config === 4
  const activeR4 = config === 4

  const dx = (d: number) => PLOT.left + (PLOT.right - PLOT.left) * ((d + 0.4) / 0.8)
  const vy = (ratio: number) => {
    const mid = (PLOT.top + PLOT.bottom) / 2
    const half = (PLOT.bottom - PLOT.top) / 2
    return mid - (Math.max(-PLOT.yMax, Math.min(PLOT.yMax, ratio)) / PLOT.yMax) * half
  }

  const samples = Array.from({ length: 81 }, (_, i) => -0.4 + 0.8 * (i / 80))
  const quarterCurve: [number, number][] = samples.map(d => [dx(d), vy(quarterBridgeFormula(1, d))])
  const quarterTangent: [number, number][] = samples.map(d => [dx(d), vy(d / 4)])
  const halfCurve: [number, number][] = samples.map(d => [dx(d), vy(halfBridgeFormula(1, d))])
  const fullCurve: [number, number][] = samples.map(d => [dx(d), vy(fullBridgeFormula(1, d))])

  const activeNorm = vSupplyLive > 1e-12 ? live.vTh / vSupplyLive : 0
  const halo = { paintOrder: 'stroke', stroke: PLATE.paper, strokeWidth: 3, strokeLinejoin: 'round' } as const

  const title = `In ${configLabel(config)} mode with δ = ${fixed(input.deltaPct, 0)}%, live supply ${fixed(vSupplyLive, 2)} V and detector load Rg / R₀ = ${input.loadRatio}, node voltages are V_A = ${fixed(live.vA, 4)} V and V_B = ${fixed(live.vB, 4)} V, open-circuit V_th = ${fixed(live.vTh, 4)} V, loaded V_out = ${fixed(live.vOut, 4)} V, R_th = ${fixed(live.rTh, 2)} Ω, nonlinearity ${fixed(live.nonlinearityPct, 2)}%, and small-signal sensitivity ${fixed(live.microvoltsPerPpm, 3)} µV per ppm.`

  return <Plate title={title} heading="Wheatstone bridge">
    <text x="15" y="42" fontSize="11.2">
      {configLabel(config)} · δ = {input.deltaPct > 0 ? '+' : ''}{fixed(input.deltaPct, 0)}%, V_s = {fixed(vSupplyLive, 2)} V
    </text>

    {/* Diamond schematic */}
    <line x1={top[0]} y1={top[1]} x2={left[0]} y2={left[1]} stroke={activeR1 ? PLATE.copper : PLATE.blue} strokeWidth={activeR1 ? 2.2 : 1.6} />
    <line x1={left[0]} y1={left[1]} x2={bottom[0]} y2={bottom[1]} stroke={activeR2 ? PLATE.copper : PLATE.blue} strokeWidth={activeR2 ? 2.2 : 1.6} />
    <line x1={top[0]} y1={top[1]} x2={right[0]} y2={right[1]} stroke={activeR3 ? PLATE.copper : PLATE.blue} strokeWidth={activeR3 ? 2.2 : 1.6} />
    <line x1={right[0]} y1={right[1]} x2={bottom[0]} y2={bottom[1]} stroke={activeR4 ? PLATE.copper : PLATE.blue} strokeWidth={activeR4 ? 2.2 : 1.6} />

    {/* Central detector bridge A—B */}
    <line x1={left[0]} y1={left[1]} x2={right[0]} y2={right[1]} stroke={PLATE.teal} strokeWidth="1.8" strokeDasharray="4 2" />
    <rect x={cx - 17} y={cy - 9} width="34" height="18" rx="3" fill={PLATE.paper} stroke={PLATE.teal} strokeWidth="1.2" />
    <text x={cx} y={cy + 3.5} textAnchor="middle" fontSize="9.8" fontWeight="600" fill={PLATE.teal}>R_g</text>

    {/* Diamond nodes */}
    <circle cx={top[0]} cy={top[1]} r="3" fill={PLATE.ink} />
    <circle cx={bottom[0]} cy={bottom[1]} r="3" fill={PLATE.ink} />
    <circle cx={left[0]} cy={left[1]} r="3.4" fill={PLATE.olive} stroke={PLATE.paper} strokeWidth="1" />
    <circle cx={right[0]} cy={right[1]} r="3.4" fill={PLATE.teal} stroke={PLATE.paper} strokeWidth="1" />

    {/* Arm and node labels */}
    <text x={cx} y={top[1] - 5} textAnchor="middle" fontSize="9.8" fontWeight="600">{fixed(vSupplyLive, 2)} V</text>
    <text x={cx} y={bottom[1] + 11} textAnchor="middle" fontSize="9.5" fill={PLATE.muted}>0 V</text>
    <text x={left[0] - 5} y={left[1] - 3} textAnchor="end" fontSize="9.8" fontWeight="600" fill={PLATE.olive}>A</text>
    <text x={left[0] - 5} y={left[1] + 9} textAnchor="end" fontSize="9.2" fill={PLATE.ink}>{fixed(live.vA, 3)} V</text>
    <text x={right[0] + 5} y={right[1] - 3} fontSize="9.8" fontWeight="600" fill={PLATE.teal}>B</text>
    <text x={right[0] + 5} y={right[1] + 9} fontSize="9.2" fill={PLATE.ink}>{fixed(live.vB, 3)} V</text>

    <text x={cx - rx * 0.56} y={cy - ry * 0.55} textAnchor="end" fontSize="9.5" fill={activeR1 ? PLATE.copper : PLATE.blue} {...halo}>R₁</text>
    <text x={cx - rx * 0.56} y={cy + ry * 0.64} textAnchor="end" fontSize="9.5" fill={activeR2 ? PLATE.copper : PLATE.blue} {...halo}>R₂</text>
    <text x={cx + rx * 0.56} y={cy - ry * 0.55} fontSize="9.5" fill={activeR3 ? PLATE.copper : PLATE.blue} {...halo}>R₃</text>
    <text x={cx + rx * 0.56} y={cy + ry * 0.64} fontSize="9.5" fill={activeR4 ? PLATE.copper : PLATE.blue} {...halo}>R₄</text>

    {/* Right-hand Thévenin readout card */}
    <rect x="190" y="52" width="115" height="100" fill="none" stroke={PLATE.guide} />
    <text x="196" y="66" fontSize="9.8" fontWeight="600" fill={PLATE.muted}>Thévenin equivalent</text>
    <text x="196" y="81" fontSize="10.2" fill={PLATE.copper}>V_th  {fixed(live.vTh, 4)} V</text>
    <text x="196" y="95" fontSize="10.2" fill={PLATE.teal}>V_out {fixed(live.vOut, 4)} V</text>
    <text x="196" y="109" fontSize="10.0" fill={PLATE.ink}>R_th  {fixed(live.rTh, 1)} Ω</text>
    <text x="196" y="123" fontSize="10.0" fill={PLATE.muted}>R_g   {rLoad >= 1000 ? `${fixed(rLoad / 1000, 1)} kΩ` : `${fixed(rLoad, 0)} Ω`}</text>
    <text x="196" y="137" fontSize="10.0" fill={PLATE.violet}>err   {fixed(live.nonlinearityPct, 2)}%</text>
    <text x="196" y="149" fontSize="9.4" fill={PLATE.muted}>load  {fixed(live.loadingDropPct, 2)}%</text>

    {/* Bottom panel: normalised bridge response V_th / V_s vs δ */}
    <text x="15" y="169" fontSize="11.0">
      V_th / V_s vs δ: <tspan fill={PLATE.copper}>quarter</tspan>, <tspan fill={PLATE.rose}>half</tspan>, <tspan fill={PLATE.violet}>full</tspan>
    </text>
    <rect x={PLOT.left} y={PLOT.top} width={PLOT.right - PLOT.left} height={PLOT.bottom - PLOT.top} fill="none" stroke={PLATE.guide} />
    <line x1={PLOT.left} y1={vy(0).toFixed(2)} x2={PLOT.right} y2={vy(0).toFixed(2)} stroke={PLATE.guide} />
    <line x1={dx(0).toFixed(2)} y1={PLOT.top} x2={dx(0).toFixed(2)} y2={PLOT.bottom} stroke={PLATE.teal} strokeDasharray="3 2" />

    <text x={PLOT.left - 5} y={PLOT.top + 4} textAnchor="end" fontSize="9.8">+0.4</text>
    <text x={PLOT.left - 5} y={vy(0) + 3} textAnchor="end" fontSize="9.8">0</text>
    <text x={PLOT.left - 5} y={PLOT.bottom} textAnchor="end" fontSize="9.8">−0.4</text>
    {[-40, -20, 0, 20, 40].map(pct => (
      <text key={pct} x={dx(pct / 100).toFixed(2)} y="238" textAnchor="middle" fontSize="9.8">{pct === 0 ? '0%' : `${pct > 0 ? '+' : '−'}${Math.abs(pct)}%`}</text>
    ))}

    <polyline points={plotPoints(fullCurve)} fill="none" stroke={PLATE.violet} strokeWidth="1.3" strokeOpacity="0.8" />
    <polyline points={plotPoints(halfCurve)} fill="none" stroke={PLATE.rose} strokeWidth="1.5" />
    <polyline points={plotPoints(quarterTangent)} fill="none" stroke={PLATE.muted} strokeWidth="1.2" strokeDasharray="3 2" />
    <polyline points={plotPoints(quarterCurve)} fill="none" stroke={PLATE.copper} strokeWidth="1.9" />

    <line x1={dx(delta).toFixed(2)} y1={PLOT.top} x2={dx(delta).toFixed(2)} y2={PLOT.bottom} stroke={PLATE.ink} strokeOpacity="0.4" />
    <circle cx={dx(delta).toFixed(2)} cy={vy(activeNorm).toFixed(2)} r="3.6" fill={PLATE.olive} stroke={PLATE.paper} strokeWidth="1.2" />

    {/* Footer readouts */}
    <text x="15" y="254" fontSize="10.5" fontWeight="600" fill={PLATE.teal}>
      V_out = {fixed(live.vOut, 4)} V (V_th {fixed(live.vTh, 4)} V)
    </text>
    <text x="305" y="254" textAnchor="end" fontSize="10.5" fill={PLATE.copper}>
      {fixed(live.microvoltsPerPpm, 3)} µV/ppm
    </text>
    <text x="15" y="270" fontSize="10.5" fontWeight="600" fill={PLATE.violet}>
      Nonlinearity {fixed(live.nonlinearityPct, 2)}% · R_th {fixed(live.rTh, 2)} Ω
    </text>
    <text x="305" y="270" textAnchor="end" fontSize="10.5" fill={PLATE.muted}>
      I_g {fixed(live.currentMa, 3)} mA
    </text>
  </Plate>
}
