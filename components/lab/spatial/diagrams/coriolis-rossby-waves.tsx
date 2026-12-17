import React from 'react'
import {
  WAVENUMBER_MAX, WAVENUMBER_MIN, rossbyState,
} from '../../../../lib/lab/spatial/models/coriolis-rossby-waves'
import { PLATE, Plate, plotPoints, type PlateProps } from './plate'

const signed = (value: number, digits: number) => `${value < 0 ? '−' : '+'}${Math.abs(value).toFixed(digits)}`
const signedZero = (value: number, digits: number) =>
  Math.abs(value) < 0.5 * 10 ** -digits ? `0.${'0'.repeat(digits)}` : signed(value, digits)

/**
 * Linked dispersion and potential-vorticity balance plate for barotropic Rossby waves at 45° N:
 * top panel plots zonal phase speed c_x(m) and group speed c_gx(m) across m = 2 to 8 with the
 * stationary crossing m_s and mean wind U; bottom panel compares planetary Δf and relative ζ
 * across a ridge (+8°) and trough (−8°), illustrating ζ + Δf = 0.
 */
export function CoriolisRossbyWavesDiagram({ params, fraction }: PlateProps) {
  const state = rossbyState(
    { wind: params.wind, wavenumber: params.wavenumber, meridional: params.meridional },
    fraction,
  )

  // Top panel: dispersion curves c_x(m) and c_gx(m) over m ∈ [2, 8].
  const x0 = 46
  const x1 = 304
  const y0 = 52
  const y1 = 146

  let rawMin = Math.min(0, state.wind)
  let rawMax = Math.max(0, state.wind)
  for (const [, v] of state.phaseCurve) {
    rawMin = Math.min(rawMin, v)
    rawMax = Math.max(rawMax, v)
  }
  for (const [, v] of state.groupCurve) {
    rawMin = Math.min(rawMin, v)
    rawMax = Math.max(rawMax, v)
  }
  const yMin = Math.min(-40, Math.floor(rawMin / 20) * 20)
  const yMax = Math.max(60, Math.ceil(rawMax / 20) * 20)
  const spanY = Math.max(20, yMax - yMin)

  const mx = (m: number) => x0 + ((m - WAVENUMBER_MIN) / (WAVENUMBER_MAX - WAVENUMBER_MIN)) * (x1 - x0)
  const my = (speed: number) => y1 - ((speed - yMin) / spanY) * (y1 - y0)

  const yZero = my(0)
  const yWind = my(state.wind)
  const activeX = mx(state.wavenumber)
  const activePhaseY = my(state.phaseSpeed)
  const activeGroupY = my(state.groupSpeed)

  const ms = state.stationaryWavenumber
  const msInRange = ms !== null && ms >= WAVENUMBER_MIN && ms <= WAVENUMBER_MAX
  const msX = msInRange ? mx(ms) : 0
  // Place the m_s annotation below-right of the zero crossing (where c_x > 0), flipping left near m = 8.
  const msAnchor = msX > 232 ? 'end' : 'start'
  const msTextX = msAnchor === 'end' ? msX - 6 : msX + 6
  const msTextY = yZero + 13 <= y1 - 3 ? yZero + 13 : yZero - 6

  // Bottom panel: potential-vorticity balance bars at ±8° meander (×10⁻⁵ s⁻¹).
  const pvVal = (state.vorticityAmplitude * 1e5).toFixed(2)
  const zeroBarX = 198
  const barHalf = 44
  const ridgeY = 188
  const troughY = 205
  const barH = 11

  const msSummary = ms === null
    ? (state.wind <= 0 ? 'none (all modes propagate west)' : 'none (all modes propagate east)')
    : ms.toFixed(2)
  const msFooter = ms === null
    ? (state.wind <= 0 ? 'm_s none (all west)' : 'm_s none (all east)')
    : `m_s = ${ms.toFixed(2)} (U = ${state.wind.toFixed(0)} m/s)`

  const title = `Barotropic Rossby wave at 45° N with mean eastward jet U = ${state.wind.toFixed(0)} m/s, zonal wavenumber m = ${state.wavenumber} (wavelength ${state.wavelengthKm.toFixed(0)} km), and meridional ratio l/k_0 = ${state.meridional.toFixed(1)}: phase speed c_x is ${signed(state.phaseSpeed, 2)} m/s, group speed c_gx is ${signed(state.groupSpeed, 2)} m/s, stationary wavenumber m_s is ${msSummary}, and at Day ${state.timeDays.toFixed(2)} crests have shifted by ${signedZero(state.phaseShiftDeg, 1)}°. Potential vorticity balances identically at ±${pvVal}×10⁻⁵ s⁻¹ between planetary Δf and relative vorticity ζ.`

  return <Plate title={title} heading="Phase, group and spin">
    {/* Top panel header and compact inline key */}
    <text x="15" y="43" fontSize="11">Speed vs m (m/s)</text>
    <line x1="154" y1="39.5" x2="166" y2="39.5" stroke={PLATE.blue} strokeWidth="2" />
    <text x="169" y="43" fontSize="10.5" fill={PLATE.blue} fontWeight="600">c_x</text>
    <line x1="196" y1="39.5" x2="208" y2="39.5" stroke={PLATE.teal} strokeWidth="2" />
    <text x="211" y="43" fontSize="10.5" fill={PLATE.teal} fontWeight="600">c_gx</text>
    <line x1="248" y1="39.5" x2="262" y2="39.5" stroke={PLATE.copper} strokeWidth="1.5" strokeDasharray="3 2" />
    <text x="265" y="43" fontSize="10.5" fill={PLATE.copper}>wind U</text>

    {/* Top panel frame, zero axis and wind line */}
    <rect x={x0} y={y0} width={x1 - x0} height={y1 - y0} fill="none" stroke={PLATE.guide} />
    <path d={`M${x0} ${yZero.toFixed(2)}H${x1}`} stroke={PLATE.ink} strokeOpacity="0.45" strokeWidth="1" />
    <path d={`M${x0} ${yWind.toFixed(2)}H${x1}`} stroke={PLATE.copper} strokeOpacity="0.85" strokeWidth="1.2" strokeDasharray="3 3" />

    {/* Y-axis ticks */}
    <text x={x0 - 5} y={y0 + 4} textAnchor="end" fontSize="10.5">{signed(yMax, 0)}</text>
    <text x={x0 - 5} y={yZero + 3.5} textAnchor="end" fontSize="10.5" fontWeight="600">0</text>
    <text x={x0 - 5} y={y1 + 3} textAnchor="end" fontSize="10.5">{signed(yMin, 0)}</text>

    {/* X-axis ticks m = 2..8 */}
    {[2, 3, 4, 5, 6, 7, 8].map(m => <g key={m}>
      <line x1={mx(m)} y1={y1} x2={mx(m)} y2={y1 + 3} stroke={PLATE.guide} />
      <text x={mx(m)} y={y1 + 13} textAnchor="middle" fontSize="10.5" fontWeight={m === state.wavenumber ? '600' : '400'}>{m}</text>
    </g>)}

    {/* Active wavenumber guide */}
    <line x1={activeX} y1={y0} x2={activeX} y2={y1} stroke={PLATE.guide} strokeDasharray="2 2" />

    {/* Phase and group speed curves */}
    <polyline points={plotPoints(state.phaseCurve.map(([m, v]) => [mx(m), my(v)]))} fill="none" stroke={PLATE.blue} strokeWidth="2" />
    <polyline points={plotPoints(state.groupCurve.map(([m, v]) => [mx(m), my(v)]))} fill="none" stroke={PLATE.teal} strokeWidth="2" />

    {/* Stationary blocking wavenumber marker c_x(m_s) = 0 */}
    {msInRange && <g>
      <line x1={msX} y1={yZero} x2={msX} y2={y1} stroke={PLATE.rose} strokeOpacity="0.6" strokeDasharray="2 2" />
      <circle cx={msX} cy={yZero} r="3.6" fill={PLATE.paper} stroke={PLATE.rose} strokeWidth="1.8" />
      <text x={msTextX} y={msTextY} textAnchor={msAnchor} fontSize="10.5" fill={PLATE.rose} fontWeight="600">
        m_s={ms.toFixed(2)}
      </text>
    </g>}

    {/* Active mode dots */}
    <circle cx={activeX} cy={activePhaseY} r="4.2" fill={PLATE.blue} stroke={PLATE.paper} strokeWidth="1.4" />
    <circle cx={activeX} cy={activeGroupY} r="4.2" fill={PLATE.teal} stroke={PLATE.paper} strokeWidth="1.4" />

    {/* Bottom panel: potential vorticity balance bars */}
    <text x="15" y="177" fontSize="11">PV balance · ζ + Δf = 0 (×10⁻⁵ s⁻¹)</text>
    <line x1={zeroBarX} y1={ridgeY - 3} x2={zeroBarX} y2={troughY + barH + 3} stroke={PLATE.ink} strokeOpacity="0.55" />

    {/* Ridge row: negative relative vorticity ζ balances positive planetary Δf */}
    <text x="15" y={ridgeY + 9} fontSize="10.5">Ridge (+8°)</text>
    <rect x={zeroBarX - barHalf} y={ridgeY} width={barHalf} height={barH} fill={PLATE.rose} />
    <rect x={zeroBarX} y={ridgeY} width={barHalf} height={barH} fill={PLATE.violet} />
    <text x={zeroBarX - barHalf - 5} y={ridgeY + 9} textAnchor="end" fontSize="10.5" fill={PLATE.rose} fontWeight="600">ζ −{pvVal}</text>
    <text x={zeroBarX + barHalf + 5} y={ridgeY + 9} fontSize="10.5" fill={PLATE.violet} fontWeight="600">Δf +{pvVal}</text>

    {/* Trough row: negative planetary Δf balances positive relative vorticity ζ */}
    <text x="15" y={troughY + 9} fontSize="10.5">Trough (−8°)</text>
    <rect x={zeroBarX - barHalf} y={troughY} width={barHalf} height={barH} fill={PLATE.violet} />
    <rect x={zeroBarX} y={troughY} width={barHalf} height={barH} fill={PLATE.teal} />
    <text x={zeroBarX - barHalf - 5} y={troughY + 9} textAnchor="end" fontSize="10.5" fill={PLATE.violet} fontWeight="600">Δf −{pvVal}</text>
    <text x={zeroBarX + barHalf + 5} y={troughY + 9} fontSize="10.5" fill={PLATE.teal} fontWeight="600">ζ +{pvVal}</text>
    <text x={zeroBarX} y={troughY + barH + 12} textAnchor="middle" fontSize="10.5" fill={PLATE.muted}>0</text>

    {/* Quantitative footer */}
    <text x="15" y="248" fontSize="11" fill={PLATE.blue} fontWeight="600">c_x = {signed(state.phaseSpeed, 2)} m/s</text>
    <text x="305" y="248" textAnchor="end" fontSize="11" fill={PLATE.teal} fontWeight="600">c_gx = {signed(state.groupSpeed, 2)} m/s</text>
    <text x="15" y="267" fontSize="11" fill={PLATE.rose}>{msFooter}</text>
    <text x="305" y="267" textAnchor="end" fontSize="11">Day {state.timeDays.toFixed(2)} · Δϕ {signedZero(state.phaseShiftDeg, 1)}°</text>
  </Plate>
}
