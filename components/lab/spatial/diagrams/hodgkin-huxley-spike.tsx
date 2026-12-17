import React from 'react'
import {
  PULSE_DURATION_MS, PULSE_START_MS, SECOND_PULSE_DELAY_MS, VIEW_MS,
  sampleAtTime, simulateHH, subthresholdGhost, timeOfFraction,
} from '../../../../lib/lab/spatial/models/hodgkin-huxley-spike'
import { PLATE, Plate, plotPoints, type PlateProps } from './plate'

const minus = (value: number, digits: number) => value.toFixed(digits).replace('-', '−')
const signed = (value: number, digits: number) => `${value < 0 ? '−' : '+'}${Math.abs(value).toFixed(digits)}`

/**
 * Membrane voltage V(t) over 20 ms paired with sodium and potassium conductance traces g_Na(t) and
 * g_K(t), marking the approximate threshold, spike peak, and refractory hyperpolarisation trough.
 */
export function HodgkinHuxleySpikeDiagram({ params, fraction }: PlateProps) {
  const iStim = params.iStim
  const gNaScale = params.gNaScale
  const mode = params.mode
  const sim = simulateHH({ iStim, gNaScale, mode })
  const ghost = subthresholdGhost(gNaScale)
  const timeMs = timeOfFraction(fraction)
  const cur = sampleAtTime(sim, timeMs)

  const left = 42
  const right = 306
  const vTop = 50
  const vBot = 134
  const gTop = 156
  const gBot = 222

  const tx = (t: number) => left + ((right - left) * Math.max(0, Math.min(VIEW_MS, t))) / VIEW_MS
  const vy = (v: number) => vBot - ((vBot - vTop) * (Math.max(-80, Math.min(50, v)) + 80)) / 130

  const gPeakMax = Math.max(sim.gNaPeak, sim.gKPeak)
  const gCeil = gPeakMax <= 2 ? 2 : gPeakMax <= 20 ? 20 : gPeakMax <= 40 ? 40 : 50
  const gy = (g: number) => gBot - ((gBot - gTop) * Math.max(0, Math.min(gCeil, g))) / gCeil

  const viewSamples = sim.samples.filter((p, idx) => p.t <= VIEW_MS + 1e-9 && (idx % 4 === 0 || p.t >= VIEW_MS - 1e-9))
  const ghostSamples = ghost.filter((p, idx) => p.t <= VIEW_MS + 1e-9 && (idx % 5 === 0 || p.t >= VIEW_MS - 1e-9))

  const vTrace = plotPoints(viewSamples.map(p => [tx(p.t), vy(p.V)]))
  const ghostTrace = plotPoints(ghostSamples.map(p => [tx(p.t), vy(p.V)]))
  const gNaTrace = plotPoints(viewSamples.map(p => [tx(p.t), gy(p.gNa)]))
  const gKTrace = plotPoints(viewSamples.map(p => [tx(p.t), gy(p.gK)]))

  // Identify post-spike hyperpolarisation window (V below V_rest − 1 mV) for shading.
  let refStart = -1
  let refEnd = -1
  if (sim.fired) {
    for (const p of sim.samples) {
      if (p.t > sim.tPeak && p.t <= VIEW_MS && p.V < sim.rest.V - 1.0) {
        if (refStart < 0) refStart = p.t
        refEnd = p.t
      }
    }
  }

  const threshLabel = sim.threshold1ms === null ? 'none' : `${sim.threshold1ms.toFixed(2)}`
  const peakText = sim.fired
    ? `fired an action potential peaking at ${signed(sim.vPeak, 1)} mV (${sim.tPeak.toFixed(2)} ms) with refractory trough ${minus(sim.vTrough, 1)} mV`
    : `remained subthreshold peaking at ${minus(sim.vPeak, 1)} mV`
  const pairedText = mode >= 0.5
    ? ` The second pulse at ${(PULSE_START_MS + SECOND_PULSE_DELAY_MS).toFixed(0)} ms ${sim.secondPulseFired ? `fired a second spike (${signed(sim.secondPulseVPeak, 1)} mV)` : `was blocked during the refractory period (peak ${minus(sim.secondPulseVPeak, 1)} mV)`}.`
    : ''
  const title = `At stimulus ${iStim.toFixed(1)} µA/cm² and sodium scale ${gNaScale.toFixed(2)}× (1 ms threshold ${threshLabel} µA/cm²), the axon ${peakText}; peak conductances are gNa ${sim.gNaPeak.toFixed(2)} and gK ${sim.gKPeak.toFixed(2)} mS/cm². At t = ${cur.t.toFixed(2)} ms, V = ${signed(cur.V, 1)} mV, gNa = ${cur.gNa.toFixed(2)} mS/cm² and gK = ${cur.gK.toFixed(2)} mS/cm².${pairedText}`

  const t2 = PULSE_START_MS + SECOND_PULSE_DELAY_MS
  const cursorX = tx(cur.t)
  const peakLabelX = Math.min(226, tx(sim.tPeak) + 7)
  const peakLabelY = Math.max(vTop + 11, vy(sim.vPeak) + 4)

  return <Plate title={title} heading="All-or-nothing spike">
    <text x="15" y="41" fontSize="11" fill={PLATE.muted}>
      I_stim {iStim.toFixed(1)} µA/cm² · gNa {gNaScale.toFixed(2)}× · I_th {threshLabel}
    </text>

    {/* Voltage panel V(t) over 0 to 20 ms */}
    <rect x={left} y={vTop} width={right - left} height={vBot - vTop} fill="none" stroke={PLATE.guide} strokeWidth="0.7" />
    {refStart >= 0 && refEnd > refStart && (
      <rect x={tx(refStart)} y={vTop} width={tx(refEnd) - tx(refStart)} height={vBot - vTop} fill={PLATE.violet} opacity="0.10" />
    )}
    {[40, 0, -40, -80].map(v => <g key={v}>
      <path d={`M${left} ${vy(v).toFixed(2)}H${right}`} stroke={PLATE.guide} strokeWidth={v === 0 ? 0.8 : 0.45} />
      <text x={left - 5} y={vy(v) + 3.5} textAnchor="end" fontSize="10.5">{v > 0 ? `+${v}` : minus(v, 0)}</text>
    </g>)}
    <path d={`M${left} ${vy(-55).toFixed(2)}H${right}`} stroke={PLATE.rose} strokeWidth="0.9" strokeDasharray="3 2" />
    <text x={right - 2} y={vy(20) + 3.5} textAnchor="end" fontSize="10.5" fill={PLATE.muted}>V (mV)</text>
    <text x={right - 2} y={vy(-55) - 3} textAnchor="end" fontSize="10.5" fill={PLATE.rose}>thresh −55</text>

    {/* Stimulus current pulse window bars */}
    <rect x={tx(PULSE_START_MS)} y={vBot - 4} width={tx(PULSE_START_MS + PULSE_DURATION_MS) - tx(PULSE_START_MS)} height="4" fill={PLATE.olive} opacity="0.75" />
    {mode >= 0.5 && (
      <rect x={tx(t2)} y={vBot - 4} width={tx(t2 + PULSE_DURATION_MS) - tx(t2)} height="4" fill={PLATE.olive} opacity="0.75" />
    )}

    {/* Ghost subthreshold trace and active V(t) */}
    <polyline points={ghostTrace} fill="none" stroke={PLATE.guide} strokeWidth="1.1" strokeDasharray="2 2" />
    <polyline points={vTrace} fill="none" stroke={PLATE.ink} strokeWidth="1.9" />

    {/* Peak and refractory trough markers */}
    {sim.fired && (
      <g>
        <circle cx={tx(sim.tPeak)} cy={vy(sim.vPeak)} r="3" fill={PLATE.copper} />
        <text x={peakLabelX} y={peakLabelY} fontSize="10.5" fill={PLATE.copper} fontWeight="600">
          peak {signed(sim.vPeak, 1)} mV
        </text>
        <circle cx={tx(sim.tTrough)} cy={vy(sim.vTrough)} r="3" fill={PLATE.violet} />
      </g>
    )}

    {/* Conductance panel header */}
    <text x="15" y="148" fontSize="10.5">
      <tspan fill={PLATE.copper} fontWeight="600">gNa</tspan>
      <tspan dx="3" fill={PLATE.muted}>and</tspan>
      <tspan dx="3" fill={PLATE.teal} fontWeight="600">gK</tspan>
      <tspan dx="3" fill={PLATE.muted}>(mS/cm²)</tspan>
    </text>
    <text x={right} y="148" textAnchor="end" fontSize="10.5" fill={sim.fired ? PLATE.violet : PLATE.rose}>
      {sim.fired ? `refrac. trough ${minus(sim.vTrough, 1)} mV` : `subthreshold · ${minus(sim.vPeak, 1)} mV`}
    </text>

    {/* Conductance panel g_Na(t) and g_K(t) */}
    <rect x={left} y={gTop} width={right - left} height={gBot - gTop} fill="none" stroke={PLATE.guide} strokeWidth="0.7" />
    {[0, gCeil / 2, gCeil].map(g => <g key={g}>
      <path d={`M${left} ${gy(g).toFixed(2)}H${right}`} stroke={PLATE.guide} strokeWidth={g === 0 ? 0.8 : 0.45} />
      <text x={left - 5} y={gy(g) + 3.5} textAnchor="end" fontSize="10.5">{g}</text>
    </g>)}
    <polyline points={gKTrace} fill="none" stroke={PLATE.teal} strokeWidth="1.7" />
    <polyline points={gNaTrace} fill="none" stroke={PLATE.copper} strokeWidth="1.8" />

    {/* Shared time cursor across both panels */}
    <path d={`M${cursorX.toFixed(2)} ${vTop}V${vBot} M${cursorX.toFixed(2)} ${gTop}V${gBot}`} stroke={PLATE.ink} strokeWidth="0.85" strokeDasharray="3 2" />
    <circle cx={cursorX} cy={vy(cur.V)} r="3.8" fill={PLATE.ink} stroke={PLATE.paper} strokeWidth="1.3" />
    <circle cx={cursorX} cy={gy(cur.gNa)} r="3.2" fill={PLATE.copper} stroke={PLATE.paper} strokeWidth="1.1" />
    <circle cx={cursorX} cy={gy(cur.gK)} r="3.2" fill={PLATE.teal} stroke={PLATE.paper} strokeWidth="1.1" />

    {/* Shared time axis ticks */}
    {[0, 5, 10, 15, 20].map(t => (
      <text key={t} x={tx(t)} y={gBot + 13} textAnchor={t === 20 ? 'end' : 'middle'} fontSize="10.5">
        {t === 20 ? '20 ms' : t}
      </text>
    ))}

    {/* Summary readouts */}
    <text x="15" y="253" fontSize="11" fontWeight="600">
      t = {cur.t.toFixed(2)} ms · V = {signed(cur.V, 1)} mV
    </text>
    <text x={right} y="253" textAnchor="end" fontSize="10.5" fill={PLATE.copper}>
      peak gNa {sim.gNaPeak.toFixed(1)} · gK {sim.gKPeak.toFixed(1)}
    </text>
    <text x="15" y="270" fontSize="10.5" fill={PLATE.teal}>
      at t: gNa {cur.gNa.toFixed(2)} · gK {cur.gK.toFixed(2)}
    </text>
    <text x={right} y="270" textAnchor="end" fontSize="10.5" fill={PLATE.violet}>
      {mode >= 0.5
        ? `2nd pulse: ${sim.secondPulseFired ? `fired ${signed(sim.secondPulseVPeak, 1)}` : `blocked (${minus(sim.secondPulseVPeak, 1)} mV)`}`
        : `gates n ${cur.n.toFixed(2)} · h ${cur.h.toFixed(2)}`}
    </text>
  </Plate>
}
