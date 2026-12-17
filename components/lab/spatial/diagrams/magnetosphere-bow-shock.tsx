import React from 'react'
import {
  B0_EQUATOR, IMAGE_COMPRESSION, MU_0, R_GEO, formatLocalTime, magnetopauseStandoff,
  magnetosphereState,
} from '../../../../lib/lab/spatial/models/magnetosphere-bow-shock'
import { PLATE, Plate, plotPoints, type PlateProps } from './plate'

const signedRe = (value: number) => `${value < 0 ? '−' : '+'}${Math.abs(value).toFixed(2)}`

/**
 * Two-panel paper plate linked to the Chapman-Ferraro magnetopause Lab:
 * - Top: log-log pressure balance P_B(r) ∝ r⁻⁶ intersecting solar-wind P_dyn at r_mp / R_E,
 *   with a vertical dashed geosynchronous line at 6.61 R_E and bow-shock standoff tick.
 * - Bottom: standoff r_mp against solar-wind speed v_sw at the active proton density,
 *   compared against quiet (5 cm⁻³) and severe CME (40 cm⁻³) references and the GEO breach zone.
 */
export function MagnetosphereBowShockDiagram({ params, fraction }: PlateProps) {
  const state = magnetosphereState({ v_sw: params.v_sw, n_p: params.n_p, bz: params.bz }, fraction)
  const subsolarMargin = state.rMp - R_GEO
  const insideGeo = subsolarMargin < 0
  const activeColor = insideGeo ? PLATE.copper : PLATE.teal

  // Top panel: log10(r / R_E) from 3 to 20 across x ∈ [50, 304]; log10(P / nPa) from 0.1 to 1000 across y ∈ [124, 49].
  const rMinLog = Math.log10(3)
  const rMaxLog = Math.log10(20)
  const lx = (r: number) => 50 + (254 * (Math.log10(Math.min(20, Math.max(3, r))) - rMinLog)) / (rMaxLog - rMinLog)
  const ly = (pNpa: number) => 124 - (75 * (Math.log10(Math.min(1000, Math.max(0.1, pNpa))) + 1)) / 4

  // Exact endpoints of P_B(r) = (2 B_0)² / (2 μ_0 r⁶) inside [0.1, 1000] nPa.
  const pB0Npa = (((IMAGE_COMPRESSION * B0_EQUATOR) ** 2) / (2 * MU_0)) * 1e9
  const rAtTop = (pB0Npa / 1000) ** (1 / 6)
  const rAtBottom = (pB0Npa / 0.1) ** (1 / 6)
  const pY = ly(state.pDynNpa)
  const rX = lx(state.rMp)
  const geoX = lx(R_GEO)
  const bsX = lx(state.bowShock.rBs)
  const geoLabelY = pY > 82 ? 60 : 113

  // Bottom panel: v_sw ∈ [300, 1400] km/s across x ∈ [50, 304]; r_mp ∈ [4, 14] R_E across y ∈ [222, 161].
  const vx = (v: number) => 50 + (254 * (Math.min(1400, Math.max(300, v)) - 300)) / 1100
  const ry = (r: number) => 222 - (61 * (Math.min(14, Math.max(4, r)) - 4)) / 10
  const speedCurve = (nCm3: number): [number, number][] =>
    Array.from({ length: 45 }, (_, i) => {
      const v = 300 + (1100 * i) / 44
      return [vx(v), ry(magnetopauseStandoff(nCm3, v))]
    })

  const geoY = ry(R_GEO)
  const vGeo = state.geoCrossingSpeedKms
  const vGeoVisible = vGeo >= 300 && vGeo <= 1400
  const localTimeText = formatLocalTime(state.satellite.localTimeHours)
  const satStatus = !Number.isFinite(state.satellite.clearanceRe)
    ? 'deep inside the nightside tail'
    : state.satellite.insideMagnetosphere
      ? `shielded by ${state.satellite.clearanceRe.toFixed(2)} R_E`
      : `exposed ${Math.abs(state.satellite.clearanceRe).toFixed(2)} R_E outside the magnetopause`

  const title = `Solar wind at ${state.controls.v_sw.toFixed(0)} km/s and ${state.controls.n_p.toFixed(0)} cm⁻³ exerts ${state.pDynNpa.toFixed(2)} nPa, balancing Earth's dipole at r_mp = ${state.rMp.toFixed(2)} R_E with bow shock at ${state.bowShock.rBs.toFixed(2)} R_E and Shue flaring α = ${state.alpha.toFixed(3)}. At ${localTimeText}, the geosynchronous spacecraft at 6.61 R_E is ${satStatus}.`

  return <Plate title={title} heading="Sixth-root pressure balance">
    <text x="15" y="42" fontSize="11">
      Log-log balance · <tspan fill={PLATE.blue} fontWeight="600">P_B (r⁻⁶)</tspan> vs <tspan fill={PLATE.rose} fontWeight="600">P_dyn</tspan> (nPa)
    </text>
    <rect x="50" y="49" width="254" height="75" fill="none" stroke={PLATE.guide} />
    {[1000, 10, 0.1].map(p => <g key={p}>
      <path d={`M50 ${ly(p).toFixed(2)}H304`} stroke={PLATE.guide} strokeOpacity="0.45" />
      <text x="45" y={(ly(p) + 3.5).toFixed(2)} textAnchor="end" fontSize="10.5">{p === 1000 ? '10³' : String(p)}</text>
    </g>)}
    {[3, 5, 10, 20].map(r => <text key={r} x={lx(r).toFixed(2)} y="136" textAnchor={r === 20 ? 'end' : 'middle'} fontSize="10.5">
      {r === 20 ? '20 R_E' : String(r)}
    </text>)}
    <path d={`M${geoX.toFixed(2)} 49V124`} stroke={PLATE.copper} strokeDasharray="3 3" strokeWidth="1.2" />
    <text x={(geoX + 4).toFixed(2)} y={geoLabelY} fontSize="10.5" fill={PLATE.copper} fontWeight="600">GEO 6.61</text>
    <line x1={lx(rAtTop).toFixed(2)} y1="49" x2={lx(rAtBottom).toFixed(2)} y2="124" stroke={PLATE.blue} strokeWidth="1.8" />
    <line x1="50" y1={pY.toFixed(2)} x2="304" y2={pY.toFixed(2)} stroke={PLATE.rose} strokeWidth="1.5" />
    <path d={`M${rX.toFixed(2)} ${pY.toFixed(2)}V124`} stroke={activeColor} strokeDasharray="2 2" strokeWidth="1.1" />
    <circle cx={rX.toFixed(2)} cy={pY.toFixed(2)} r="4.5" fill={activeColor} stroke={PLATE.paper} strokeWidth="1.5" />
    {state.bowShock.rBs <= 20 && <polygon
      points={`${bsX.toFixed(2)},118 ${(bsX - 3.5).toFixed(2)},124 ${(bsX + 3.5).toFixed(2)},124`}
      fill={PLATE.violet}
    />}

    <text x="15" y="154" fontSize="11">
      Standoff r_mp (R_E) vs v_sw (km/s) · n_p = {state.controls.n_p.toFixed(0)} cm⁻³
    </text>
    <rect x="50" y="161" width="254" height="61" fill="none" stroke={PLATE.guide} />
    <rect x="50" y={geoY.toFixed(2)} width="254" height={(222 - geoY).toFixed(2)} fill={PLATE.copper} fillOpacity="0.10" />
    <path d={`M50 ${geoY.toFixed(2)}H304`} stroke={PLATE.copper} strokeDasharray="3 3" strokeWidth="1.2" />
    {[14, 10, 6.61, 4].map(r => <text
      key={r}
      x="45"
      y={(ry(r) + 3.5).toFixed(2)}
      textAnchor="end"
      fontSize="10.5"
      fill={r === 6.61 ? PLATE.copper : PLATE.ink}
    >
      {r === 6.61 ? '6.6' : String(r)}
    </text>)}
    {[300, 650, 1000, 1400].map(v => <text key={v} x={vx(v).toFixed(2)} y="235" textAnchor={v === 1400 ? 'end' : 'middle'} fontSize="10.5">
      {String(v)}
    </text>)}
    <polyline points={plotPoints(speedCurve(5))} fill="none" stroke={PLATE.guide} strokeDasharray="3 2" strokeWidth="1.1" />
    <polyline points={plotPoints(speedCurve(40))} fill="none" stroke={PLATE.guide} strokeDasharray="3 2" strokeWidth="1.1" />
    <polyline points={plotPoints(speedCurve(state.controls.n_p))} fill="none" stroke={PLATE.blue} strokeWidth="1.8" />
    {/* Quiet (5 cm⁻³, 400 km/s) and moderate-storm (15 cm⁻³, 750 km/s) benchmark rings */}
    <circle cx={vx(400).toFixed(2)} cy={ry(magnetopauseStandoff(5, 400)).toFixed(2)} r="2.8" fill={PLATE.paper} stroke={PLATE.muted} strokeWidth="1.2" />
    <circle cx={vx(750).toFixed(2)} cy={ry(magnetopauseStandoff(15, 750)).toFixed(2)} r="2.8" fill={PLATE.paper} stroke={PLATE.violet} strokeWidth="1.2" />
    {vGeoVisible && <polygon
      points={`${vx(vGeo).toFixed(2)},${(geoY - 4).toFixed(2)} ${(vx(vGeo) + 4).toFixed(2)},${geoY.toFixed(2)} ${vx(vGeo).toFixed(2)},${(geoY + 4).toFixed(2)} ${(vx(vGeo) - 4).toFixed(2)},${geoY.toFixed(2)}`}
      fill={PLATE.copper}
    />}
    <circle cx={vx(state.controls.v_sw).toFixed(2)} cy={ry(state.rMp).toFixed(2)} r="4.5" fill={activeColor} stroke={PLATE.paper} strokeWidth="1.5" />

    <text x="15" y="252" fontSize="11" fill={activeColor} fontWeight="600">
      P_dyn {state.pDynNpa.toFixed(2)} nPa · r_mp {state.rMp.toFixed(2)} R_E · r_bs {state.bowShock.rBs.toFixed(2)} R_E
    </text>
    <text x="15" y="269" fontSize="11" fill={PLATE.blue}>
      α {state.alpha.toFixed(3)} · B_mp {state.bMpNt.toFixed(0)} nT
    </text>
    <text x="305" y="269" textAnchor="end" fontSize="11" fill={insideGeo ? PLATE.copper : PLATE.muted}>
      GEO {signedRe(subsolarMargin)} R_E ({insideGeo ? 'inside' : 'shielded'})
    </text>
  </Plate>
}
