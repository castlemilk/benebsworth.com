import React from 'react'
import { SNR_MAX_DB, SNR_MIN_DB, mimoState } from '../../../../lib/lab/spatial/models/mimo-spatial-multiplexing'
import { PLATE, Plate, plotPoints, type PlateProps } from './plate'

const NICE_LEVELS = [1, 2, 4, 6, 8, 10, 12, 16, 20, 30, 40, 60, 80, 120, 160, 240, 360, 440]

function niceCeiling(target: number): number {
  for (const level of NICE_LEVELS) {
    if (level >= target) return level
  }
  return Math.ceil(target / 100) * 100
}

function formatLevel(value: number): string {
  if (value >= 1000) return `${(value / 1000).toFixed(1)}k`
  if (value >= 100) return value.toFixed(0)
  if (value >= 10) return value.toFixed(1)
  return value.toFixed(2)
}

function formatTick(value: number): string {
  if (value >= 10) return value.toFixed(0)
  return Number.isInteger(value) ? value.toFixed(0) : value.toFixed(1)
}

function formatDb(value: number): string {
  return `${value < 0 ? '−' : ''}${Math.abs(value).toFixed(1)}`
}

/**
 * Two-panel ink-on-paper plate for 3×3 MIMO SVD eigenchannels:
 * top panel shows the water-filling vessel (channel noise floors 1/σᵢ², optimal water level μ/N₀,
 * and poured power Pᵢ/N₀); bottom panel plots capacity (bits/s/Hz) vs SNR comparing water-filling,
 * equal-power MIMO, and single-antenna SISO.
 */
export function MimoSpatialMultiplexingDiagram({ params }: PlateProps) {
  const state = mimoState({
    snrDb: params.snrDb,
    rho: params.rho,
    allocation: params.allocation,
  })

  const { svd, wf, eq, thresholds, curve } = state
  const isEqual = state.allocation === 1
  const modeColors = [PLATE.copper, PLATE.teal, PLATE.violet] as const

  // --- Top panel: water-filling vessel (linear level in units of N₀) ---
  const vx0 = 46
  const vx1 = 304
  const vy0 = 48
  const vy1 = 112
  const floors = wf.noiseFloors
  const eqStep = state.snrLin / 3

  let rawTop = wf.muNoise * 1.32
  if (isEqual) {
    for (let i = 0; i < 3; i++) {
      if (floors[i] <= Math.max(wf.muNoise, eqStep) * 2.2) {
        rawTop = Math.max(rawTop, (floors[i] + eqStep) * 1.12)
      }
    }
  } else {
    if (floors[2] <= wf.muNoise * 2.2) rawTop = Math.max(rawTop, floors[2] * 1.15)
    else if (floors[1] <= wf.muNoise * 2.2) rawTop = Math.max(rawTop, floors[1] * 1.2)
  }
  const yMaxVessel = niceCeiling(Math.max(1, rawTop))
  const vy = (level: number) => vy1 - ((vy1 - vy0) * Math.min(yMaxVessel, Math.max(0, level))) / yMaxVessel
  const waterLineY = vy(wf.muNoise)

  const chamberW = 74
  const chamberX = [52, 138, 224] as const

  // --- Bottom panel: capacity (bits/s/Hz) vs SNR (dB) ---
  const cx0 = 46
  const cx1 = 304
  const cy0 = 148
  const cy1 = 218
  const cMax = 24
  const px = (snrDb: number) => cx0 + ((cx1 - cx0) * (snrDb - SNR_MIN_DB)) / (SNR_MAX_DB - SNR_MIN_DB)
  const py = (cap: number) => cy1 - ((cy1 - cy0) * Math.min(cMax, Math.max(0, cap))) / cMax

  const wfLine = plotPoints(curve.map(pt => [px(pt.snrDb), py(pt.wf)]))
  const eqLine = plotPoints(curve.map(pt => [px(pt.snrDb), py(pt.eq)]))
  const sisoLine = plotPoints(curve.map(pt => [px(pt.snrDb), py(pt.siso)]))

  const activeX = px(state.snrDb)
  const activeWfY = py(wf.capacity)
  const activeEqY = py(eq.capacity)
  const activeSisoY = py(state.sisoCapacity)

  const pct = (value: number) => `${(value * 100).toFixed(0)}%`
  const pct1 = (value: number) => `${(value * 100).toFixed(1)}%`
  const ruleText = isEqual ? 'Equal power' : 'Water-filling'

  const title = `At SNR ${formatDb(state.snrDb)} dB and antenna correlation ρ = ${state.rho.toFixed(2)}, singular values are ${svd.sigma.map(s => s.toFixed(3)).join(', ')} (condition number ${svd.conditionNumber.toFixed(2)}). ${ruleText} allocates ${state.activePowers.map(pct1).join(', ')} across the three eigenchannels (${wf.activeModes} of 3 active under water-filling with water level μ/N₀ = ${formatLevel(wf.muNoise)} against noise floors ${floors.map(formatLevel).join(', ')}). Capacity is ${wf.capacity.toFixed(2)} bits/s/Hz for water-filling, ${eq.capacity.toFixed(2)} bits/s/Hz for equal-power MIMO, and ${state.sisoCapacity.toFixed(2)} bits/s/Hz for SISO.`

  return <Plate title={title} heading="Water-filling & capacity">
    {/* Top panel header */}
    <text x="15" y="41" fontSize="10.5" fill={PLATE.muted}>Vessel · noise floor 1/σᵢ² &amp; poured Pᵢ/N₀</text>
    <text x="305" y="41" textAnchor="end" fontSize="10.5" fontWeight="600" fill={PLATE.teal}>
      μ/N₀ = {formatLevel(wf.muNoise)}
    </text>

    {/* Vessel frame & y-ticks */}
    <rect x={vx0} y={vy0} width={vx1 - vx0} height={vy1 - vy0} fill="none" stroke={PLATE.guide} />
    {[0, yMaxVessel / 2, yMaxVessel].map((tick, idx) => {
      const y = vy(tick)
      return <g key={idx}>
        {idx > 0 && <path d={`M${vx0} ${y.toFixed(2)}H${vx1}`} stroke={PLATE.guide} strokeOpacity="0.45" />}
        <text x={vx0 - 5} y={y + 3.5} textAnchor="end" fontSize="10.5">{formatTick(tick)}</text>
      </g>
    })}

    {/* Three eigenchannel chambers */}
    {chamberX.map((x, i) => {
      const floor = floors[i]
      const clipped = floor > yMaxVessel
      const floorY = vy(floor)
      const poured = state.activePowers[i] * state.snrLin
      const topLevel = floor + poured
      const topY = vy(topLevel)
      const hasWater = poured > 1e-6 && !clipped
      const waterFill = isEqual ? PLATE.copper : PLATE.blue
      const waterEdge = isEqual ? PLATE.copper : PLATE.teal
      const modeActive = state.activePowers[i] > 1e-4

      return <g key={i}>
        {/* Poured power water column */}
        {hasWater && (
          <rect
            x={x}
            y={topY}
            width={chamberW}
            height={Math.max(0, floorY - topY)}
            fill={waterFill}
            fillOpacity="0.32"
          />
        )}
        {hasWater && (
          <path
            d={`M${x} ${topY.toFixed(2)}H${x + chamberW}`}
            stroke={waterEdge}
            strokeWidth="1.8"
          />
        )}
        {/* Solid noise-floor pedestal 1/σᵢ² */}
        <rect
          x={x}
          y={floorY}
          width={chamberW}
          height={Math.max(0, vy1 - floorY)}
          fill={PLATE.guide}
          fillOpacity="0.55"
          stroke={PLATE.ink}
          strokeOpacity="0.55"
          strokeWidth="0.9"
        />
        <path d={`M${x} ${floorY.toFixed(2)}H${x + chamberW}`} stroke={PLATE.ink} strokeWidth="1.2" />
        {/* Clipped-floor indicator when a collapsed mode shoots above the vessel rim */}
        {clipped && (
          <text x={x + chamberW / 2} y={vy0 + 13} textAnchor="middle" fontSize="10.5" fontWeight="600" fill={PLATE.ink}>
            {formatLevel(floor)}↑
          </text>
        )}
        {/* Mode label and share below vessel */}
        <text
          x={x + chamberW / 2}
          y="125"
          textAnchor="middle"
          fontSize="10.5"
          fontWeight={modeActive ? '600' : '400'}
          fill={modeActive ? modeColors[i] : PLATE.muted}
        >
          σ{i === 0 ? '₁' : i === 1 ? '₂' : '₃'} · {pct(state.activePowers[i])}
        </text>
      </g>
    })}

    {/* Optimal water-filling surface μ/N₀ across the whole vessel */}
    <path
      d={`M${vx0} ${waterLineY.toFixed(2)}H${vx1}`}
      stroke={PLATE.teal}
      strokeWidth="1.5"
      strokeDasharray="4 2.5"
    />

    {/* Bottom panel header */}
    <text x="15" y="141" fontSize="10.5" fill={PLATE.muted}>Capacity (bits/s/Hz) vs SNR</text>
    <text x="305" y="141" textAnchor="end" fontSize="10.5" fill={PLATE.violet}>
      ρ = {state.rho.toFixed(2)} · κ = {svd.conditionNumber >= 100 ? svd.conditionNumber.toFixed(0) : svd.conditionNumber.toFixed(2)}
    </text>

    {/* Capacity vs SNR plot frame and grid */}
    <rect x={cx0} y={cy0} width={cx1 - cx0} height={cy1 - cy0} fill="none" stroke={PLATE.guide} />
    {[0, 8, 16, 24].map(val => {
      const y = py(val)
      return <g key={val}>
        {val > 0 && <path d={`M${cx0} ${y.toFixed(2)}H${cx1}`} stroke={PLATE.guide} strokeOpacity="0.45" />}
        <text x={cx0 - 5} y={y + 3.5} textAnchor="end" fontSize="10.5">{val}</text>
      </g>
    })}
    {[-5, 5, 15, 25].map(db => {
      const x = px(db)
      return <g key={db}>
        {db > -5 && db < 25 && <path d={`M${x.toFixed(2)} ${cy0}V${cy1}`} stroke={PLATE.guide} strokeOpacity="0.35" />}
        <text
          x={db === 25 ? cx1 : x}
          y={cy1 + 13}
          textAnchor={db === 25 ? 'end' : 'middle'}
          fontSize="10.5"
        >
          {db === -5 ? '−5' : db === 25 ? '25 dB' : `${db}`}
        </text>
      </g>
    })}

    {/* Inline key in the permanently open upper-left region */}
    <g fontSize="10.5">
      <path d={`M${cx0 + 6} ${cy0 + 11}H${cx0 + 18}`} stroke={PLATE.teal} strokeWidth="2" />
      <text x={cx0 + 21} y={cy0 + 14.5} fill={PLATE.teal} fontWeight="600">WF</text>
      <path d={`M${cx0 + 44} ${cy0 + 11}H${cx0 + 56}`} stroke={PLATE.copper} strokeWidth="1.6" strokeDasharray="3.5 2" />
      <text x={cx0 + 59} y={cy0 + 14.5} fill={PLATE.copper} fontWeight="600">Eq</text>
      <path d={`M${cx0 + 80} ${cy0 + 11}H${cx0 + 92}`} stroke={PLATE.muted} strokeWidth="1.4" strokeDasharray="1.5 2" />
      <text x={cx0 + 95} y={cy0 + 14.5} fill={PLATE.muted}>SISO</text>
    </g>

    {/* Three capacity curves */}
    <polyline points={sisoLine} fill="none" stroke={PLATE.muted} strokeWidth="1.4" strokeDasharray="2 2.5" />
    <polyline
      points={eqLine}
      fill="none"
      stroke={PLATE.copper}
      strokeWidth={isEqual ? 2.1 : 1.5}
      strokeDasharray={isEqual ? undefined : '4 2.5'}
    />
    <polyline
      points={wfLine}
      fill="none"
      stroke={PLATE.teal}
      strokeWidth={isEqual ? 1.5 : 2.1}
    />

    {/* Active SNR cursor and dots */}
    <path d={`M${activeX.toFixed(2)} ${cy0}V${cy1}`} stroke={PLATE.ink} strokeOpacity="0.4" strokeDasharray="2 2" />
    <circle cx={activeX} cy={activeSisoY} r="3" fill={PLATE.muted} stroke={PLATE.paper} strokeWidth="1" />
    <circle cx={activeX} cy={activeEqY} r={isEqual ? 4.2 : 3.2} fill={PLATE.copper} stroke={PLATE.paper} strokeWidth="1.1" />
    <circle cx={activeX} cy={activeWfY} r={isEqual ? 3.2 : 4.2} fill={PLATE.teal} stroke={PLATE.paper} strokeWidth="1.1" />

    {/* Quantitative footer */}
    <text x="15" y="251" fontSize="10.5">
      <tspan fill={PLATE.teal} fontWeight="600">WF {wf.capacity.toFixed(2)}</tspan>
      <tspan dx="3" fill={PLATE.muted}>·</tspan>
      <tspan dx="3" fill={PLATE.copper} fontWeight="600">Eq {eq.capacity.toFixed(2)}</tspan>
      <tspan dx="3" fill={PLATE.muted}>·</tspan>
      <tspan dx="3" fill={PLATE.muted}>SISO {state.sisoCapacity.toFixed(2)} b/s/Hz</tspan>
    </text>
    <text x="305" y="251" textAnchor="end" fontSize="10.5" fontWeight="600" fill={isEqual ? PLATE.copper : PLATE.teal}>
      {isEqual ? 'equal 3/3' : `${wf.activeModes}/3 active`}
    </text>

    <text x="15" y="268" fontSize="10.5" fill={PLATE.ink}>
      σ = {svd.sigma[0].toFixed(2)}, {svd.sigma[1].toFixed(2)}, {svd.sigma[2].toFixed(2)}
    </text>
    <text x="305" y="268" textAnchor="end" fontSize="10.5" fill={PLATE.muted}>
      On: {formatDb(thresholds.snr2Db)}, {formatDb(thresholds.snr3Db)} dB
    </text>
  </Plate>
}
