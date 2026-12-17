import React from 'react'
import {
  DECOUPLING_FRACTION,
  EQUALITY_FRACTION,
  PROFILE_MAX_R_MPC,
  baoState,
  formatComovingDistance,
  formatCosmicAge,
} from '../../../../lib/lab/spatial/models/baryon-acoustic-oscillations'
import { PLATE, Plate, plotPoints, type PlateProps } from './plate'

const LEFT = 36
const RIGHT = 306
const TOP1 = 50
const BOT1 = 122
const TOP2 = 160
const BOT2 = 222
const P_MAX = 0.125
const RS_MAX = 200

const xR = (r: number) => LEFT + (Math.min(PROFILE_MAX_R_MPC, Math.max(0, r)) / PROFILE_MAX_R_MPC) * (RIGHT - LEFT)
const yP = (val: number) => BOT1 - (Math.min(P_MAX, Math.max(0, val)) / P_MAX) * (BOT1 - TOP1)
const xF = (f: number) => LEFT + Math.min(1, Math.max(0, f)) * (RIGHT - LEFT)
const yS = (mpc: number) => BOT2 - (Math.min(RS_MAX, Math.max(0, mpc)) / RS_MAX) * (BOT2 - TOP2)

function formatZ(z: number): string {
  if (z >= 10000) return `${Math.round(z)}`
  if (z >= 10) return `${Math.round(z)}`
  if (z >= 0.05) return z.toFixed(1)
  return '0'
}

/**
 * Linked 320 × 278 paper plate:
 * Top shows radial overdensity mass profiles r²δ(r) for dark matter, baryons and photons at the active epoch.
 * Bottom plots the comoving sound horizon r_s(z) settling onto the frozen BAO ruler at z_drag = 1060,
 * contrasted against the naive baryon-free c/√3 integral.
 */
export function BaryonAcousticOscillationsDiagram({ params, fraction }: PlateProps) {
  const state = baoState(
    { omegaB: params.omegaB, omegaM: params.omegaM, silkDamping: params.silkDamping },
    fraction,
  )

  const dmPts: [number, number][] = state.profiles.map(s => [xR(s.r), yP(s.dm)])
  const bPts: [number, number][] = state.profiles.map(s => [xR(s.r), yP(s.baryon)])
  const showPhoton = state.photonRadiusMpc <= PROFILE_MAX_R_MPC + 4 * state.shellSigmaMpc
  const gPts: [number, number][] = showPhoton ? state.profiles.map(s => [xR(s.r), yP(s.photon)]) : []

  const loadedPts: [number, number][] = state.horizonCurve.map(s => [xF(s.fraction), yS(s.rsLoaded)])
  const naivePts: [number, number][] = state.horizonCurve.map(s => [xF(s.fraction), yS(s.rsNaive)])

  const freezeX = xF(DECOUPLING_FRACTION)
  const activeX = xF(state.fraction)
  const activeY = yS(state.baryonRadiusMpc)
  const rulerX = xR(state.rsDragMpc)

  const title = `At Ω_b h² = ${state.omegaB.toFixed(4)} and Ω_m h² = ${state.omegaM.toFixed(4)}, redshift z = ${formatZ(state.z)} (age ${formatCosmicAge(state.cosmicTimeYr)}), the baryon acoustic shell sits at ${state.baryonRadiusMpc.toFixed(1)} Mpc while the photon front is at ${formatComovingDistance(state.photonRadiusMpc)}. The comoving sound horizon freezes at r_s(z_drag) = ${state.rsDragMpc.toFixed(1)} Mpc versus ${state.rsNaiveDragMpc.toFixed(1)} Mpc for a naive c/√3 fluid, with sound speed ${state.csActiveOverC.toFixed(3)} c, baryon loading R_b = ${state.rbActive.toFixed(3)} and Silk damping scale ${state.silkEnabled ? `${state.silkWidthMpc.toFixed(1)} Mpc` : '0 Mpc (ideal fluid)'}.`

  return <Plate title={title} heading="Frozen acoustic ruler">
    <text x="15" y="42" fontSize="10.5" fill={PLATE.muted}>
      r²δ(r) vs r (Mpc) · <tspan fill={PLATE.violet} fontWeight="600">DM</tspan> · <tspan fill={PLATE.copper} fontWeight="600">baryon</tspan> · <tspan fill={PLATE.teal} fontWeight="600">photon</tspan>
    </text>
    {[0, 0.06, 0.12].map(val => <g key={val}>
      <path d={`M${LEFT} ${yP(val).toFixed(2)}H${RIGHT}`} stroke={PLATE.guide} strokeWidth="0.75" />
      <text x={LEFT - 4} y={(yP(val) + 3.5).toFixed(2)} textAnchor="end" fontSize="10.5">
        {val === 0 ? '0' : val.toFixed(2).replace(/^0/, '')}
      </text>
    </g>)}
    <path d={`M${rulerX.toFixed(2)} ${TOP1}V${BOT1}`} stroke={PLATE.copper} strokeOpacity="0.55" strokeWidth="1" strokeDasharray="2 2.5" />
    {showPhoton && <polyline points={plotPoints(gPts)} fill="none" stroke={PLATE.teal} strokeWidth="1.5" strokeDasharray="3.5 2" strokeLinejoin="round" />}
    <polyline points={plotPoints(dmPts)} fill="none" stroke={PLATE.violet} strokeWidth="1.75" strokeLinejoin="round" />
    <polyline points={plotPoints(bPts)} fill="none" stroke={PLATE.copper} strokeWidth="1.95" strokeLinejoin="round" />
    {[
      { r: 0, label: '0', anchor: 'start' as const },
      { r: 100, label: '100', anchor: 'middle' as const },
      { r: 150, label: '150', anchor: 'middle' as const },
      { r: 200, label: '200', anchor: 'middle' as const },
    ].map(tick => <g key={tick.r}>
      <path d={`M${xR(tick.r).toFixed(2)} ${BOT1}v3`} stroke={PLATE.ink} strokeWidth="0.8" />
      <text x={xR(tick.r).toFixed(2)} y={BOT1 + 13} textAnchor={tick.anchor} fontSize="10.5">{tick.label}</text>
    </g>)}

    <text x="15" y="152" fontSize="10.5" fill={PLATE.muted}>
      Sound horizon r_s(z) (Mpc) · <tspan fill={PLATE.blue} fontWeight="600">loaded</tspan> vs <tspan fill={PLATE.muted}>c/√3 naive</tspan>
    </text>
    {[0, 100, 200].map(val => <g key={val}>
      <path d={`M${LEFT} ${yS(val).toFixed(2)}H${RIGHT}`} stroke={PLATE.guide} strokeWidth="0.75" />
      <text x={LEFT - 4} y={(yS(val) + 3.5).toFixed(2)} textAnchor="end" fontSize="10.5">{val}</text>
    </g>)}
    <path d={`M${LEFT} ${yS(150).toFixed(2)}H${RIGHT}`} stroke={PLATE.guide} strokeWidth="0.7" strokeDasharray="2 3" />
    <path d={`M${xF(EQUALITY_FRACTION).toFixed(2)} ${TOP2}V${BOT2}`} stroke={PLATE.guide} strokeWidth="0.8" strokeDasharray="2 3" />
    <path d={`M${freezeX.toFixed(2)} ${TOP2}V${BOT2}`} stroke={PLATE.copper} strokeOpacity="0.55" strokeWidth="1" strokeDasharray="2 2.5" />
    <polyline points={plotPoints(naivePts)} fill="none" stroke={PLATE.muted} strokeWidth="1.25" strokeDasharray="3 2.5" strokeLinejoin="round" />
    <polyline points={plotPoints(loadedPts)} fill="none" stroke={PLATE.blue} strokeWidth="2" strokeLinejoin="round" />
    <circle cx={activeX.toFixed(2)} cy={activeY.toFixed(2)} r="4" fill={PLATE.copper} stroke={PLATE.paper} strokeWidth="1.4" />
    {[
      { f: 0, label: '10⁵', anchor: 'start' as const },
      { f: EQUALITY_FRACTION, label: '3409', anchor: 'middle' as const },
      { f: DECOUPLING_FRACTION, label: 'z=1060', anchor: 'middle' as const },
      { f: 1, label: 'z=0', anchor: 'end' as const },
    ].map(tick => <g key={tick.label}>
      <path d={`M${xF(tick.f).toFixed(2)} ${BOT2}v3`} stroke={PLATE.ink} strokeWidth="0.8" />
      <text x={xF(tick.f).toFixed(2)} y={BOT2 + 13} textAnchor={tick.anchor} fontSize="10.5">{tick.label}</text>
    </g>)}

    <text x="15" y="253" fontSize="11" fill={PLATE.blue} fontWeight="600">
      r_s(z_drag): {state.rsDragMpc.toFixed(1)} Mpc
    </text>
    <text x="306" y="253" textAnchor="end" fontSize="11" fill={PLATE.muted}>
      naive c/√3: {state.rsNaiveDragMpc.toFixed(1)} Mpc
    </text>
    <text x="15" y="270" fontSize="11" fill={PLATE.copper}>
      c_s = {state.csActiveOverC.toFixed(3)} c · R_b = {state.rbActive.toFixed(3)}
    </text>
    <text x="306" y="270" textAnchor="end" fontSize="11" fill={PLATE.violet}>
      {state.silkEnabled ? `σ_D = ${state.silkWidthMpc.toFixed(1)} Mpc` : 'ideal (σ_D = 0)'}
    </text>
  </Plate>
}
