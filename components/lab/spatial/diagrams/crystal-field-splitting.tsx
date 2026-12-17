import React from 'react'
import {
  ORBITAL_META,
  crystalFieldState,
  totalEnergyOverP,
  type OrbitalId,
} from '../../../../lib/lab/spatial/models/crystal-field-splitting'
import { PLATE, Plate, plotPoints, type PlateProps } from './plate'

const PLOT = { left: 44, right: 304, top: 163, bottom: 236 }
const X_MAX = 2.5
const Y_MIN = -4.0
const Y_MAX = 2.2

const SUPERSCRIPTS = ['⁰', '¹', '²', '³', '⁴', '⁵', '⁶', '⁷', '⁸', '⁹']
const sup = (n: number) => SUPERSCRIPTS[Math.min(9, Math.max(0, Math.round(n)))] ?? String(n)
const signed = (value: number, digits: number) =>
  Math.abs(value) < 5e-7 ? (0).toFixed(digits) : `${value < 0 ? '−' : '+'}${Math.abs(value).toFixed(digits)}`
const commaInt = (value: number) => {
  const rounded = Math.round(value)
  const abs = Math.abs(rounded).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  return rounded === 0 ? '0' : `${rounded < 0 ? '−' : ''}${abs}`
}
const signedCommaInt = (value: number) => {
  const rounded = Math.round(value)
  const abs = Math.abs(rounded).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  return rounded === 0 ? '0' : `${rounded < 0 ? '−' : '+'}${abs}`
}
const clamp = (value: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, value))

/** Draw one half-barbed electron spin arrow centred horizontally at x, standing on shelf y. */
function SpinArrow({ x, y, up, barbLeft, color }: { x: number; y: number; up: boolean; barbLeft: boolean; color: string }) {
  const top = y - 13
  const bot = y - 2
  const dx = barbLeft ? -2.8 : 2.8
  const d = up
    ? `M${x} ${bot}V${top}L${x + dx} ${top + 3.8}`
    : `M${x} ${top}V${bot}L${x + dx} ${bot - 3.8}`
  return <path d={d} fill="none" stroke={color} strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" />
}

/** Draw one orbital shelf bar with 0, 1, or 2 spin arrows and an active-orbital indicator if selected. */
function OrbitalSlot({
  cx, y, count, selected,
}: { cx: number; y: number; count: number; selected: boolean }) {
  const half = 13
  return <g>
    <line
      x1={cx - half}
      y1={y}
      x2={cx + half}
      y2={y}
      stroke={selected ? PLATE.rose : PLATE.ink}
      strokeWidth={selected ? 2.6 : 1.7}
      strokeLinecap="round"
    />
    {selected && <circle cx={cx} cy={y + 4.5} r="2.2" fill={PLATE.rose} />}
    {count === 1 && <SpinArrow x={cx} y={y} up barbLeft={false} color={PLATE.copper} />}
    {count === 2 && <>
      <SpinArrow x={cx - 4.5} y={y} up barbLeft color={PLATE.teal} />
      <SpinArrow x={cx + 4.5} y={y} up={false} barbLeft={false} color={PLATE.teal} />
    </>}
  </g>
}

/**
 * Linked ink-on-paper plate for crystal field theory.
 * Top panel: exact d-orbital splitting about the E = 0 barycentre with Hund-rule / low-spin electron arrows.
 * Bottom panel: high-spin vs low-spin total stabilisation energy E / P against Delta_o / P with crossover marker.
 */
export function CrystalFieldSplittingDiagram({ params, fraction }: PlateProps) {
  const state = crystalFieldState({
    fieldRatio: params.fieldRatio,
    electrons: params.electrons,
    orbitalIndex: params.orbital,
    geometryIndex: params.geometry,
  }, fraction)

  const isOh = state.geometry === 'oh'
  const deltaSym = isOh ? 'Δ_o' : 'Δ_t'
  const geomLabel = isOh ? 'Octahedral O_h' : 'Tetrahedral T_d'
  const regimeWord = state.regime === 'low' ? 'low-spin' : state.regime === 'high' ? 'high-spin' : 'unique spin'
  const orbitalMeta = ORBITAL_META[state.orbital]
  const orbitalSym = isOh ? orbitalMeta.ohSym : orbitalMeta.tdSym

  // Top panel: barycentre at y = 93, split shelves scale smoothly with effective Delta / P.
  const yMid = 93
  const deltaPx = 22 + 24 * clamp(state.deltaEffOverP / 2.2, 0, 1)
  const yUpper = yMid - (isOh ? 0.6 : 0.4) * deltaPx
  const yLower = yMid + (isOh ? 0.4 : 0.6) * deltaPx

  const twoXs = [140, 180]
  const threeXs = [121, 160, 199]
  const upperXs = isOh ? twoXs : threeXs
  const lowerXs = isOh ? threeXs : twoXs
  const upperIds: OrbitalId[] = isOh ? ['dx2y2', 'dz2'] : ['dxy', 'dxz', 'dyz']
  const lowerIds: OrbitalId[] = isOh ? ['dxy', 'dxz', 'dyz'] : ['dx2y2', 'dz2']

  const cfseCoeffStr = Math.abs(state.active.cfseCoeffDelta) < 1e-9
    ? '0.0'
    : `${state.active.cfseCoeffDelta < 0 ? '−' : '+'}${Math.abs(state.active.cfseCoeffDelta).toFixed(1)}`
  const cfseFormula = state.active.extraPairs > 0
    ? `${cfseCoeffStr} ${deltaSym} + ${state.active.extraPairs === 1 ? 'P' : `${state.active.extraPairs}P`}`
    : `${cfseCoeffStr} ${deltaSym}`

  // Bottom panel coordinate transforms: Delta_o / P in [0, 2.5], E / P in [-4.0, +2.2].
  const px = (r: number) => PLOT.left + (PLOT.right - PLOT.left) * clamp(r / X_MAX, 0, 1)
  const py = (e: number) => PLOT.top + (PLOT.bottom - PLOT.top) * clamp((Y_MAX - e) / (Y_MAX - Y_MIN), 0, 1)

  const rCross = state.crossoverRatio
  const eCross = rCross !== null ? totalEnergyOverP(state.highSpin, rCross) : 0
  const opX = px(state.deltaOEffOverP)
  const opY = py(state.groundEnergyOverP)
  const opColor = state.regime === 'low' ? PLATE.teal : state.regime === 'high' ? PLATE.copper : PLATE.blue

  // Equilibrium target marker when ligands are still approaching (fraction < 1).
  const eqState = crystalFieldState({
    fieldRatio: params.fieldRatio,
    electrons: params.electrons,
    orbitalIndex: params.orbital,
    geometryIndex: params.geometry,
  }, 1)
  const showTarget = fraction < 0.995
  const eqX = px(eqState.deltaOEffOverP)
  const eqY = py(eqState.groundEnergyOverP)

  const title = `${geomLabel} d${state.electrons} complex (${regimeWord}, ${state.active.notation}) viewing ${orbitalMeta.label} (${orbitalSym}) at R = ${state.approachRadius.toFixed(2)} a: effective ${deltaSym} = ${state.deltaEffOverP.toFixed(2)} P (${commaInt(state.deltaEffCm1)} cm⁻¹), ${state.active.unpaired} unpaired electrons, spin-only magnetic moment ${state.active.muSpin.toFixed(2)} BM, CFSE = ${cfseFormula} = ${signed(state.groundEnergyOverP, 2)} P (${signedCommaInt(state.groundEnergyCm1)} cm⁻¹).`

  return <Plate title={title} heading="Splitting and spin crossover">
    {/* Top panel: d-orbital splitting about the E = 0 barycentre */}
    <text x="15" y="42" fontSize="11">
      {isOh ? 'O_h' : 'T_d'} · d{sup(state.electrons)} {regimeWord} · {deltaSym} = {state.deltaEffOverP.toFixed(2)} P ({commaInt(state.deltaEffCm1)} cm⁻¹)
    </text>

    {/* Barycentre dashed line and free-ion reference */}
    <path d={`M15 ${yMid}H304`} stroke={PLATE.guide} strokeDasharray="3 3" />
    <line x1="15" y1={yMid} x2="64" y2={yMid} stroke={PLATE.muted} strokeWidth="1.8" strokeLinecap="round" />
    <text x="15" y={yMid - 5} fontSize="10.5" fill={PLATE.muted}>E = 0</text>
    <text x="15" y={yMid + 13} fontSize="10.5" fill={PLATE.muted}>barycentre</text>

    {/* Correlation lines from barycentre to manifold labels */}
    <path
      d={`M65 ${yMid}L77 ${yUpper.toFixed(2)}M65 ${yMid}L77 ${yLower.toFixed(2)}`}
      stroke={PLATE.guide}
      strokeDasharray="2 2"
    />

    {/* Upper manifold labels and orbital slots */}
    <text x="103" y={yUpper + 4} textAnchor="end" fontSize="11" fontWeight="600" fill={PLATE.copper}>
      {isOh ? 'e_g' : 't_2'}
    </text>
    {upperXs.map((cx, i) => (
      <OrbitalSlot
        key={`u-${upperIds[i]}`}
        cx={cx}
        y={yUpper}
        count={state.active.upperOrbitals[i]}
        selected={state.orbital === upperIds[i]}
      />
    ))}
    <text x="236" y={yUpper + 4} fontSize="10.5" fill={PLATE.copper}>
      {isOh ? '+0.6 Δ_o' : '+0.4 Δ_t'}
    </text>

    {/* Lower manifold labels and orbital slots */}
    <text x="103" y={yLower + 4} textAnchor="end" fontSize="11" fontWeight="600" fill={PLATE.teal}>
      {isOh ? 't_2g' : 'e'}
    </text>
    {lowerXs.map((cx, i) => (
      <OrbitalSlot
        key={`l-${lowerIds[i]}`}
        cx={cx}
        y={yLower}
        count={state.active.lowerOrbitals[i]}
        selected={state.orbital === lowerIds[i]}
      />
    ))}
    <text x="236" y={yLower + 4} fontSize="10.5" fill={PLATE.teal}>
      {isOh ? '−0.4 Δ_o' : '−0.6 Δ_t'}
    </text>

    {/* Splitting gap bracket */}
    <path
      d={`M223 ${yUpper.toFixed(2)}H229V${yLower.toFixed(2)}H223`}
      fill="none"
      stroke={PLATE.ink}
      strokeWidth="1"
    />

    {/* Mid summary strip: configuration, magnetic moment, CFSE formula */}
    <text x="15" y="138" fontSize="10.5" fontWeight="600">
      u = {state.active.unpaired} · μ_s = {state.active.muSpin.toFixed(2)} BM
    </text>
    <text x="305" y="138" textAnchor="end" fontSize="10.5" fontWeight="600" fill={opColor}>
      CFSE = {cfseFormula}
    </text>

    {/* Bottom panel: High-spin vs Low-spin total energy E / P vs Delta_o / P */}
    <text x="15" y="155" fontSize="11">
      {state.hasCrossover
        ? isOh
          ? 'Total energy E / P vs Δ_o / P · crossover at 1.0'
          : 'E / P vs Δ_o / P · Δ_t = 4/9 Δ_o (flip at 2.25)'
        : 'Total energy E / P vs Δ_o / P · unique spin state'}
    </text>

    {/* Axes and grid */}
    <rect
      x={PLOT.left}
      y={PLOT.top}
      width={PLOT.right - PLOT.left}
      height={PLOT.bottom - PLOT.top}
      fill="none"
      stroke={PLATE.guide}
    />
    {[2, 0, -2, -4].map(val => (
      <g key={val}>
        <path
          d={`M${PLOT.left} ${py(val).toFixed(2)}H${PLOT.right}`}
          stroke={PLATE.guide}
          strokeDasharray={val === 0 ? '3 3' : undefined}
          strokeOpacity={val === 0 ? 0.9 : 0.4}
        />
        <text x={PLOT.left - 5} y={py(val) + 3.5} textAnchor="end" fontSize="10.5">
          {val > 0 ? `+${val}` : val < 0 ? `−${Math.abs(val)}` : '0'}
        </text>
      </g>
    ))}
    {[0, 0.5, 1.0, 1.5, 2.0].map(r => (
      <g key={r}>
        <path d={`M${px(r).toFixed(2)} ${PLOT.bottom}V${PLOT.bottom + 3}`} stroke={PLATE.guide} />
        <text x={px(r)} y={PLOT.bottom + 13} textAnchor="middle" fontSize="10.5">
          {r === 0 ? '0' : r.toFixed(1)}
        </text>
      </g>
    ))}
    <text x={PLOT.right} y={PLOT.bottom + 13} textAnchor="end" fontSize="10.5" fill={PLATE.muted}>
      Δ_o / P
    </text>

    {/* Crossover line and HS / LS energy lines */}
    {state.hasCrossover && rCross !== null ? <>
      <path
        d={`M${px(rCross).toFixed(2)} ${PLOT.top}V${PLOT.bottom}`}
        stroke={PLATE.violet}
        strokeDasharray="3 2"
        strokeWidth="1.2"
      />
      {/* High-spin: solid for r <= rCross, dashed for r > rCross */}
      <polyline
        points={plotPoints([[px(0), py(totalEnergyOverP(state.highSpin, 0))], [px(rCross), py(eCross)]])}
        fill="none"
        stroke={PLATE.copper}
        strokeWidth="2"
      />
      <polyline
        points={plotPoints([[px(rCross), py(eCross)], [px(X_MAX), py(totalEnergyOverP(state.highSpin, X_MAX))]])}
        fill="none"
        stroke={PLATE.copper}
        strokeWidth="1.3"
        strokeDasharray="4 3"
        strokeOpacity="0.65"
      />
      {/* Low-spin: dashed for r <= rCross, solid for r > rCross */}
      <polyline
        points={plotPoints([[px(0), py(totalEnergyOverP(state.lowSpin, 0))], [px(rCross), py(eCross)]])}
        fill="none"
        stroke={PLATE.teal}
        strokeWidth="1.3"
        strokeDasharray="4 3"
        strokeOpacity="0.65"
      />
      <polyline
        points={plotPoints([[px(rCross), py(eCross)], [px(X_MAX), py(totalEnergyOverP(state.lowSpin, X_MAX))]])}
        fill="none"
        stroke={PLATE.teal}
        strokeWidth="2"
      />
      {/* Exact crossover diamond */}
      <circle cx={px(rCross)} cy={py(eCross)} r="3" fill={PLATE.violet} stroke={PLATE.paper} strokeWidth="1" />
    </> : (
      <polyline
        points={plotPoints([[px(0), py(totalEnergyOverP(state.active, 0))], [px(X_MAX), py(totalEnergyOverP(state.active, X_MAX))]])}
        fill="none"
        stroke={PLATE.blue}
        strokeWidth="2"
      />
    )}

    {/* Active operating point (plus equilibrium target ring during ligand approach) */}
    <path
      d={`M${opX.toFixed(2)} ${PLOT.bottom}V${opY.toFixed(2)}`}
      stroke={opColor}
      strokeDasharray="2 2"
      strokeOpacity="0.55"
    />
    {showTarget && (
      <circle cx={eqX} cy={eqY} r="3.8" fill={PLATE.paper} stroke={PLATE.ink} strokeWidth="1.3" />
    )}
    <circle cx={opX} cy={opY} r="4.5" fill={opColor} stroke={PLATE.paper} strokeWidth="1.5" />

    {/* Bottom footer with direct colour key and exact numeric readout */}
    <text x="15" y="266" fontSize="10.5">
      {state.hasCrossover ? <>
        <tspan fill={PLATE.copper} fontWeight="600">HS</tspan>
        {' / '}
        <tspan fill={PLATE.teal} fontWeight="600">LS</tspan>
      </> : <tspan fill={PLATE.blue} fontWeight="600">Unique</tspan>}
      {' · E = '}
      {signed(state.groundEnergyOverP, 2)} P
    </text>
    <text x="305" y="266" textAnchor="end" fontSize="10.5">
      {signedCommaInt(state.groundEnergyCm1)} cm⁻¹ · R = {state.approachRadius.toFixed(2)} a
    </text>
  </Plate>
}
