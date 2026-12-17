import React from 'react'
import {
  R_MAX,
  R_MIN,
  eyringRate,
  reactionState,
  type Vec2,
} from '../../../../lib/lab/spatial/models/arrhenius-saddle-pes'
import { PLATE, Plate, plotPoints, type PlateProps } from './plate'

function formatSci(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '0'
  const exp = Math.floor(Math.log10(value))
  if (exp === 0) return value.toFixed(1)
  if (exp === 1 || exp === 2) return value.toFixed(0)
  const mant = value / 10 ** exp
  return `${mant.toFixed(1)}×10^${exp}`
}

/** Clip polyline vertices cleanly into [R_MIN, R_MAX]^2 for the contour box. */
function clampBox([r1, r2]: Vec2): Vec2 {
  return [
    Math.min(R_MAX, Math.max(R_MIN, r1)),
    Math.min(R_MAX, Math.max(R_MIN, r2)),
  ]
}

// Left square: 2D iso-energy contour map (r_AB horizontal, r_BC vertical), 0.5..3.0 A.
const MAP_L = 32
const MAP_R = 148
const MAP_T = 62
const MAP_B = 178

// Upper-right panel: reaction-coordinate profile V(s) vs full bond break D_e.
const PROF_L = 186
const PROF_R = 308
const PROF_T = 62
const PROF_B = 114

// Lower-right panel: Eyring rate log10 k(T) vs 1000/T (2000 K .. 300 K).
const ARR_L = 186
const ARR_R = 308
const ARR_T = 144
const ARR_B = 196

/**
 * Linked ink-on-paper plate for the Potential Energy Surface and Saddle Point Lab.
 * Left: 2D LEPS iso-energy contours in (r_AB, r_BC) with MEP, saddle, and classical trajectory.
 * Upper right: reaction-coordinate energy profile V(s) contrasting pass E_a against bond break D_e.
 * Lower right: Eyring rate constant log10 k(T) against 1000/T for the pass versus direct dissociation.
 */
export function ArrheniusSaddlePesDiagram({ params, fraction }: PlateProps) {
  const state = reactionState(
    {
      energy: params.energy ?? 0.55,
      regime: params.regime ?? 0,
      vibration: params.vibration ?? 0,
      phase: params.phase ?? 0,
    },
    fraction,
  )
  const { regimeData, trajectory, current, travelledIndex } = state
  const { regime, saddle, mep, contours, saddleContour, arrhenius } = regimeData

  // Coordinate mappers for the 2D contour panel.
  const mx = (r1: number) => MAP_L + ((r1 - R_MIN) / (R_MAX - R_MIN)) * (MAP_R - MAP_L)
  const my = (r2: number) => MAP_B - ((r2 - R_MIN) / (R_MAX - R_MIN)) * (MAP_B - MAP_T)
  const mapPoint = ([r1, r2]: Vec2): [number, number] => [mx(r1), my(r2)]

  // Coordinate mappers for V(s) vs D_e panel: energy range [-0.8, 5.1] eV.
  const sMin = mep[0].s
  const sMax = mep[mep.length - 1].s
  const vLow = -0.8
  const vHigh = 5.1
  const px = (s: number) => PROF_L + ((s - sMin) / Math.max(1e-6, sMax - sMin)) * (PROF_R - PROF_L)
  const py = (v: number) => PROF_B - ((Math.min(vHigh, Math.max(vLow, v)) - vLow) / (vHigh - vLow)) * (PROF_B - PROF_T)

  // Coordinate mappers for Eyring Arrhenius panel: 1000/T in [0.5, 3.333], log10 k in [-72, 16].
  const invMin = 0.5
  const invMax = 1000 / 300
  const logMin = -72
  const logMax = 16
  const ax = (invT: number) => ARR_L + ((invT - invMin) / (invMax - invMin)) * (ARR_R - ARR_L)
  const ay = (logk: number) => ARR_B - ((Math.min(logMax, Math.max(logMin, logk)) - logMin) / (logMax - logMin)) * (ARR_B - ARR_T)

  const mepSvg = plotPoints(mep.map(pt => mapPoint(clampBox([pt.r1, pt.r2]))))
  const fullTrajSvg = plotPoints(trajectory.samples.map(pt => mapPoint(clampBox([pt.r1, pt.r2]))))
  const travelledPts = [
    ...trajectory.samples.slice(0, travelledIndex + 1).map(pt => mapPoint(clampBox([pt.r1, pt.r2]))),
    mapPoint(clampBox([current.r1, current.r2])),
  ]
  const travelledSvg = plotPoints(travelledPts)
  const [sadX, sadY] = mapPoint([saddle.r1, saddle.r2])
  const [curX, curY] = mapPoint(clampBox([current.r1, current.r2]))

  const profileSvg = plotPoints(mep.map(pt => [px(pt.s), py(pt.V)]))
  const passArrSvg = plotPoints(arrhenius.map(pt => [ax(pt.invT1000), ay(pt.log10Pass)]))
  const dissocArrSvg = plotPoints(arrhenius.map(pt => [ax(pt.invT1000), ay(pt.log10Dissoc)]))

  const pctDe = (saddle.barrierFractionOfDe * 100).toFixed(1)
  const k300 = eyringRate(saddle.barrierEv, 300)
  const outcomeWord = trajectory.reacted ? 'reactive crossing' : 'non-reactive bounce'
  const banner = trajectory.reacted
    ? `E_tot ${trajectory.totalEnergyEv.toFixed(2)} eV > E_a ${saddle.barrierEv.toFixed(3)} eV · reactive`
    : `E_tot ${trajectory.totalEnergyEv.toFixed(2)} eV · ${outcomeWord}`

  const title = `${regime.label}: saddle at r_AB = ${saddle.r1.toFixed(3)} Å, r_BC = ${saddle.r2.toFixed(3)} Å with barrier E_a = ${saddle.barrierEv.toFixed(3)} eV (${pctDe}% of bond dissociation D_e = ${regime.D[1].toFixed(2)} eV) and imaginary frequency ${saddle.nuImagCm1.toFixed(0)}i cm⁻¹. Trajectory at E_col = ${params.energy.toFixed(2)} eV, E_vib = ${params.vibration.toFixed(2)} eV gives ${outcomeWord}; at t = ${current.t.toFixed(1)} fs, r_AB = ${current.r1.toFixed(2)} Å, r_BC = ${current.r2.toFixed(2)} Å. At 300 K, Eyring rate k = ${formatSci(k300)} s⁻¹, 10^${regimeData.log10PassGain300.toFixed(1)} times faster than breaking the bond first.`

  return (
    <Plate title={title} heading="Mountain pass, not cliff">
      <text x="15" y="41" fontSize="11" fontWeight="600" fill={trajectory.reacted ? PLATE.teal : PLATE.copper}>
        {banner}
      </text>

      {/* Left panel: 2D LEPS iso-energy contour map */}
      <text x={MAP_L} y="56" fontSize="10.5" fill={PLATE.ink}>Contours (r_AB, r_BC), Å</text>
      <rect x={MAP_L} y={MAP_T} width={MAP_R - MAP_L} height={MAP_B - MAP_T} fill="none" stroke={PLATE.guide} />
      {contours.map((level, li) =>
        level.polylines.map((chain, ci) => (
          <polyline
            key={`c-${li}-${ci}`}
            points={plotPoints(chain.map(mapPoint))}
            fill="none"
            stroke={PLATE.guide}
            strokeWidth="0.9"
          />
        )),
      )}
      {saddleContour.polylines.map((chain, ci) => (
        <polyline
          key={`sc-${ci}`}
          points={plotPoints(chain.map(mapPoint))}
          fill="none"
          stroke={PLATE.violet}
          strokeWidth="1.05"
          strokeDasharray="3 2"
        />
      ))}
      <polyline points={mepSvg} fill="none" stroke={PLATE.copper} strokeWidth="1.4" strokeDasharray="4 2" />
      <polyline points={fullTrajSvg} fill="none" stroke={PLATE.teal} strokeOpacity="0.32" strokeWidth="1.2" />
      <polyline points={travelledSvg} fill="none" stroke={PLATE.teal} strokeWidth="2" strokeLinejoin="round" />

      {/* Saddle point marker and active reaction bead */}
      <path d={`M${(sadX - 3.5).toFixed(2)} ${(sadY - 3.5).toFixed(2)}L${(sadX + 3.5).toFixed(2)} ${(sadY + 3.5).toFixed(2)}M${(sadX - 3.5).toFixed(2)} ${(sadY + 3.5).toFixed(2)}L${(sadX + 3.5).toFixed(2)} ${(sadY - 3.5).toFixed(2)}`} stroke={PLATE.rose} strokeWidth="1.8" />
      <circle cx={curX} cy={curY} r="3.8" fill={PLATE.teal} stroke={PLATE.paper} strokeWidth="1.2" />

      {/* Valley and dissociation plateau labels in open regions of the contour map */}
      <text x={MAP_R - 5} y={my(1.12)} textAnchor="end" fontSize="10.5" fontWeight="600" fill={PLATE.muted}>R</text>
      <text x={mx(1.16)} y={MAP_T + 13} textAnchor="start" fontSize="10.5" fontWeight="600" fill={PLATE.muted}>P</text>
      <text x={mx(2.26)} y={my(2.28)} textAnchor="middle" fontSize="10.5" fill={PLATE.muted}>A + B + C</text>
      <text x={mx(2.26)} y={my(2.28) + 12} textAnchor="middle" fontSize="10.5" fill={PLATE.muted}>4.75 eV</text>

      {/* Contour axis ticks */}
      {[1, 2, 3].map(tick => (
        <g key={`t-${tick}`}>
          <text x={MAP_L - 4} y={my(tick) + 3.5} textAnchor="end" fontSize="10.5">{tick}</text>
          <text x={mx(tick)} y={MAP_B + 12} textAnchor="middle" fontSize="10.5">{tick}</text>
        </g>
      ))}
      <text x={(MAP_L + MAP_R) / 2} y={MAP_B + 24} textAnchor="middle" fontSize="10.5" fill={PLATE.muted}>r_AB (Å)</text>
      <text x="15" y={MAP_B + 38} fontSize="10.5" fill={PLATE.copper}>-- MEP</text>
      <text x="58" y={MAP_B + 38} fontSize="10.5" fill={PLATE.rose}>× saddle</text>
      <text x="108" y={MAP_B + 38} fontSize="10.5" fill={PLATE.teal}>— RK4</text>

      {/* Upper-right panel: Reaction-coordinate energy V(s) vs bond dissociation D_e */}
      <text x={PROF_L} y="56" fontSize="10.5" fill={PLATE.blue}>V(s) vs bond break D_e</text>
      <rect x={PROF_L} y={PROF_T} width={PROF_R - PROF_L} height={PROF_B - PROF_T} fill="none" stroke={PLATE.guide} />
      <path d={`M${PROF_L} ${py(0).toFixed(2)}H${PROF_R}`} stroke={PLATE.guide} strokeWidth="0.8" />
      <path d={`M${PROF_L} ${py(regime.D[1]).toFixed(2)}H${PROF_R}`} stroke={PLATE.copper} strokeWidth="1.2" strokeDasharray="3 2" />
      <text x={PROF_R - 3} y={py(regime.D[1]) + 11} textAnchor="end" fontSize="10.5" fill={PLATE.copper}>D_e {regime.D[1].toFixed(2)}</text>
      <path d={`M${PROF_L} ${py(trajectory.totalEnergyEv).toFixed(2)}H${PROF_R}`} stroke={PLATE.teal} strokeWidth="1.1" strokeDasharray="2 2" />
      <polyline points={profileSvg} fill="none" stroke={PLATE.blue} strokeWidth="1.9" strokeLinejoin="round" />
      <circle cx={px(0)} cy={py(saddle.barrierEv)} r="3.2" fill={PLATE.rose} stroke={PLATE.paper} strokeWidth="1" />
      <text x={PROF_L - 4} y={PROF_T + 8} textAnchor="end" fontSize="10.5">5</text>
      <text x={PROF_L - 4} y={py(0) + 3.5} textAnchor="end" fontSize="10.5">0</text>
      <text x={(PROF_L + PROF_R) / 2} y={PROF_B + 12} textAnchor="middle" fontSize="10.5" fill={PLATE.muted}>s (R → ‡ → P), eV</text>

      {/* Lower-right panel: Eyring rate log10 k(T) vs 1000/T */}
      <text x={ARR_L} y="139" fontSize="10.5" fill={PLATE.rose}>log₁₀ k(T) vs 1000/T</text>
      <rect x={ARR_L} y={ARR_T} width={ARR_R - ARR_L} height={ARR_B - ARR_T} fill="none" stroke={PLATE.guide} />
      <path d={`M${ARR_L} ${ay(0).toFixed(2)}H${ARR_R}`} stroke={PLATE.guide} strokeWidth="0.8" strokeDasharray="2 3" />
      <polyline points={dissocArrSvg} fill="none" stroke={PLATE.copper} strokeWidth="1.4" strokeDasharray="3 2" />
      <polyline points={passArrSvg} fill="none" stroke={PLATE.rose} strokeWidth="2" />
      {/* Rate-gain vertical indicator at 300 K */}
      <path
        d={`M${(ARR_R - 3).toFixed(2)} ${ay(regimeData.log10Rate300Pass).toFixed(2)}V${ay(regimeData.log10Rate300Dissoc).toFixed(2)}`}
        stroke={PLATE.violet}
        strokeWidth="1.3"
      />
      <text x={ARR_R - 7} y={ay(0.5 * (regimeData.log10Rate300Pass + regimeData.log10Rate300Dissoc)) + 3} textAnchor="end" fontSize="10.5" fontWeight="600" fill={PLATE.violet}>
        ×10^{Math.round(regimeData.log10PassGain300)}
      </text>
      <text x={ARR_L - 4} y={ARR_T + 9} textAnchor="end" fontSize="10.5">10</text>
      <text x={ARR_L - 4} y={ARR_B - 1} textAnchor="end" fontSize="10.5">−70</text>
      {[1, 2, 3].map(tick => (
        <text key={`inv-${tick}`} x={ax(tick)} y={ARR_B + 11} textAnchor="middle" fontSize="10.5">{tick}</text>
      ))}
      <text x={(ARR_L + ARR_R) / 2} y={ARR_B + 23} textAnchor="middle" fontSize="10.5" fill={PLATE.muted}>1000/T (K⁻¹)</text>

      {/* Bottom quantitative summary strip */}
      <path d="M15 228H305" stroke={PLATE.guide} strokeWidth="0.8" />
      <text x="15" y="246" fontSize="11" fill={PLATE.rose} fontWeight="600">
        E_a = {saddle.barrierEv.toFixed(3)} eV ({pctDe}% of D_e) · r‡ = ({saddle.r1.toFixed(3)}, {saddle.r2.toFixed(3)}) Å
      </text>
      <text x="15" y="264" fontSize="11" fill={PLATE.ink}>
        ν‡ = {saddle.nuImagCm1.toFixed(0)}i cm⁻¹ · k(300 K) = {formatSci(k300)} s⁻¹
      </text>
    </Plate>
  )
}
