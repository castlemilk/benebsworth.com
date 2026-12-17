import React from 'react'
import {
  BOYLE_TEMPERATURE, FCC_EQUILIBRIUM_R, FULL_FCC_SUMS, PAIR_MIN_R, cohesiveEnergy, pairPotential, phaseState,
  secondVirialCurve,
} from '../../../../lib/lab/spatial/models/lennard-jones-phase'
import { PLATE, Plate, plotPoints, type PlateProps } from './plate'

const signed = (value: number, digits: number) => `${value < 0 ? '−' : '+'}${Math.abs(value).toFixed(digits)}`
const minus = (value: number, digits: number) => `${value < 0 ? '−' : ''}${Math.abs(value).toFixed(digits)}`

const R_MIN = 0.95
const R_MAX = 1.6
const U_MIN = -9.5
const U_MAX = 3.0
const T_MIN = 0.5
const T_MAX = 5.0
const B2_MIN = -10.0
const B2_MAX = 2.0

const ux = (r: number) => 42 + (262 * (r - R_MIN)) / (R_MAX - R_MIN)
const uy = (u: number) => 49 + (81 * (U_MAX - u)) / (U_MAX - U_MIN)
const tx = (t: number) => 42 + (262 * (t - T_MIN)) / (T_MAX - T_MIN)
const by = (b2: number) => 166 + (63 * (B2_MAX - b2)) / (B2_MAX - B2_MIN)

function sampleClippedCurve(
  xs: number[],
  fn: (x: number) => number,
  yMin: number,
  yMax: number,
  mapX: (x: number) => number,
  mapY: (y: number) => number,
): [number, number][] {
  const pts: [number, number][] = []
  let prevX: number | undefined
  let prevY: number | undefined
  for (const x of xs) {
    const y = fn(x)
    const inside = y >= yMin && y <= yMax
    if (prevX !== undefined && prevY !== undefined) {
      const prevInside = prevY >= yMin && prevY <= yMax
      if (inside !== prevInside) {
        const bound = (inside ? prevY : y) > yMax ? yMax : yMin
        const frac = (bound - prevY) / (y - prevY)
        const crossX = prevX + frac * (x - prevX)
        pts.push([mapX(crossX), mapY(bound)])
      }
    }
    if (inside) pts.push([mapX(x), mapY(y)])
    prevX = x
    prevY = y
  }
  return pts
}

const R_GRID = Array.from({ length: 96 }, (_, i) => R_MIN + ((R_MAX - R_MIN) * i) / 95)
const PAIR_CURVE = plotPoints(sampleClippedCurve(R_GRID, pairPotential, U_MIN, U_MAX, ux, uy))
const FIRST_CURVE = plotPoints(sampleClippedCurve(R_GRID, r => cohesiveEnergy(r, 12, 12), U_MIN, U_MAX, ux, uy))
const FCC_CURVE = plotPoints(
  sampleClippedCurve(R_GRID, r => cohesiveEnergy(r, FULL_FCC_SUMS.a12, FULL_FCC_SUMS.a6), U_MIN, U_MAX, ux, uy),
)

const VIRIAL_POINTS = secondVirialCurve()
const VIRIAL_ATT_CURVE = plotPoints([
  ...sampleClippedCurve(
    VIRIAL_POINTS.filter(p => p.t <= BOYLE_TEMPERATURE).map(p => p.t),
    t => VIRIAL_POINTS.find(p => p.t === t)?.b2 ?? 0,
    B2_MIN,
    B2_MAX,
    tx,
    by,
  ),
  [tx(BOYLE_TEMPERATURE), by(0)],
])
const VIRIAL_REP_CURVE = plotPoints([
  [tx(BOYLE_TEMPERATURE), by(0)],
  ...VIRIAL_POINTS.filter(p => p.t >= BOYLE_TEMPERATURE).map(p => [tx(p.t), by(p.b2)] as [number, number]),
])

/**
 * Linked plate comparing the pair potential U(r) against FCC crystal cohesive energy u_FCC(r),
 * marking the inward lattice contraction from 1.122 σ to 1.090 σ, above the second virial
 * coefficient B₂*(T*) crossing zero at the Boyle temperature T_B* = 3.42.
 */
export function LennardJonesPhaseDiagram({ params, fraction }: PlateProps) {
  const state = phaseState(
    { spacing: params.spacing, temperature: params.temperature, shells: params.shells },
    fraction,
  )

  const activeColor = state.mode === 0 ? PLATE.copper : state.mode === 1 ? PLATE.violet : PLATE.teal
  const dotY = Math.max(51, Math.min(128, uy(state.energy)))
  const virialClampedY = Math.max(168, Math.min(227, by(state.virial.total)))
  const virialColor = state.virial.total >= 0 ? PLATE.rose : PLATE.teal
  const forceColor = state.pairForce1 > 0.01 ? PLATE.rose : PLATE.teal

  const modeSummary = state.mode === 0
    ? `pair potential U(r) = ${minus(state.energy, 3)} ε`
    : `${state.modeLabel} cohesive energy u(r) = ${minus(state.energy, 3)} ε per atom`
  const title = `At spacing r/σ = ${state.spacing.toFixed(3)}, ${modeSummary} (full FCC equilibrium is −8.610 ε at 1.090 σ, pulled inward from the pair minimum 1.122 σ); 1st-shell pair force is ${signed(state.pairForce1, 2)} ε/σ. At T* = ${state.temperature.toFixed(2)}, second virial B₂* = ${signed(state.virial.total, 3)} σ³ with Boyle zero at T_B* = ${BOYLE_TEMPERATURE.toFixed(2)}.`

  return <Plate title={title} heading="Contraction and Boyle gas">
    <text x="15" y="42" fontSize="11">Energy (ε) vs spacing r/σ · pair vs FCC</text>
    <rect x="42" y="49" width="262" height="81" fill="none" stroke={PLATE.guide} />
    <path d={`M42 ${uy(0).toFixed(2)}H304`} stroke={PLATE.guide} strokeDasharray="2 3" />
    {[0, -4, -8].map(u => (
      <g key={u}>
        <path d={`M39 ${uy(u).toFixed(2)}H42`} stroke={PLATE.guide} />
        <text x="37" y={uy(u) + 3.5} textAnchor="end" fontSize="10.5">{minus(u, 0)}</text>
      </g>
    ))}
    {[1.0, 1.2, 1.4, 1.6].map(r => (
      <g key={r}>
        <path d={`M${ux(r).toFixed(2)} 130V133`} stroke={PLATE.guide} />
        <text x={ux(r)} y="143" textAnchor="middle" fontSize="10.5">{r.toFixed(1)}</text>
      </g>
    ))}
    <path d={`M${ux(PAIR_MIN_R).toFixed(2)} 49V130`} stroke={PLATE.copper} strokeOpacity="0.45" strokeDasharray="2 2" />
    <path d={`M${ux(FCC_EQUILIBRIUM_R).toFixed(2)} 49V130`} stroke={PLATE.teal} strokeOpacity="0.55" strokeDasharray="2 2" />
    <path d={`M${ux(state.spacing).toFixed(2)} 49V130`} stroke={PLATE.muted} strokeOpacity="0.4" />

    <polyline points={FIRST_CURVE} fill="none" stroke={PLATE.violet} strokeWidth={state.mode === 1 ? 2 : 1.15} strokeDasharray="3 2" />
    <polyline points={PAIR_CURVE} fill="none" stroke={PLATE.copper} strokeWidth={state.mode === 0 ? 2 : 1.35} />
    <polyline points={FCC_CURVE} fill="none" stroke={PLATE.teal} strokeWidth={state.mode === 2 ? 2 : 1.35} />

    <circle cx={ux(PAIR_MIN_R)} cy={uy(-1)} r="2.6" fill={PLATE.copper} />
    <circle cx={ux(FCC_EQUILIBRIUM_R)} cy={uy(cohesiveEnergy(FCC_EQUILIBRIUM_R, FULL_FCC_SUMS.a12, FULL_FCC_SUMS.a6))} r="2.6" fill={PLATE.teal} />
    <circle cx={ux(state.spacing)} cy={dotY} r="4.2" fill={activeColor} stroke={PLATE.paper} strokeWidth="1.5" />

    <text x="299" y="61" textAnchor="end" fontSize="10.5" fill={PLATE.copper}>Pair r₀ 1.122 (−1.00 ε)</text>
    <text x="299" y="112" textAnchor="end" fontSize="10.5" fill={PLATE.violet}>1st shell 1.122 (−6.00 ε)</text>
    <text x="299" y="125" textAnchor="end" fontSize="10.5" fill={PLATE.teal}>FCC r_eq 1.090 (−8.61 ε)</text>

    <text x="15" y="159" fontSize="11">Second virial B₂*(T*) / σ³ · Boyle zero at T* = 3.42</text>
    <rect x="42" y="166" width="262" height="63" fill="none" stroke={PLATE.guide} />
    <path d={`M42 ${by(0).toFixed(2)}H304`} stroke={PLATE.guide} strokeDasharray="2 3" />
    {[0, -5, -10].map(val => (
      <g key={val}>
        <path d={`M39 ${by(val).toFixed(2)}H42`} stroke={PLATE.guide} />
        <text x="37" y={by(val) + 3.5} textAnchor="end" fontSize="10.5">{minus(val, 0)}</text>
      </g>
    ))}
    {[1, 2, 3, 4, 5].map(t => (
      <g key={t}>
        <path d={`M${tx(t).toFixed(2)} 229V232`} stroke={PLATE.guide} />
        <text x={tx(t)} y="242" textAnchor="middle" fontSize="10.5">{t}</text>
      </g>
    ))}
    <path d={`M${tx(BOYLE_TEMPERATURE).toFixed(2)} ${by(0).toFixed(2)}V229`} stroke={PLATE.ink} strokeOpacity="0.45" strokeDasharray="2 2" />
    <path d={`M${tx(state.temperature).toFixed(2)} 166V229`} stroke={PLATE.muted} strokeOpacity="0.35" />

    <polyline points={VIRIAL_ATT_CURVE} fill="none" stroke={PLATE.teal} strokeWidth="1.7" />
    <polyline points={VIRIAL_REP_CURVE} fill="none" stroke={PLATE.rose} strokeWidth="1.7" />
    <circle cx={tx(BOYLE_TEMPERATURE)} cy={by(0)} r="3.2" fill={PLATE.paper} stroke={PLATE.ink} strokeWidth="1.3" />
    <circle cx={tx(state.temperature)} cy={virialClampedY} r="4.2" fill={virialColor} stroke={PLATE.paper} strokeWidth="1.5" />

    <text x="206" y="222" textAnchor="end" fontSize="10.5" fill={PLATE.teal}>attractive B₂* &lt; 0</text>
    <text x="217" y="222" textAnchor="start" fontSize="10.5" fill={PLATE.rose}>T_B* = 3.42</text>

    <text x="15" y="257" fontSize="10.5" fill={activeColor} fontWeight="600">
      FCC {minus(state.fccEnergy, 3)} ε · 1st {minus(state.firstShellEnergy, 3)} · pair {minus(state.pairEnergy, 3)}
    </text>
    <text x="15" y="272" fontSize="10.5" fill={virialColor} fontWeight="600">
      B₂*({state.temperature.toFixed(2)}) = {signed(state.virial.total, 3)} σ³
    </text>
    <text x="305" y="272" textAnchor="end" fontSize="10.5" fill={forceColor}>
      r {state.spacing.toFixed(3)} σ · F₁ {signed(state.pairForce1, 2)}
    </text>
  </Plate>
}
