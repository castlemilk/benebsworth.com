import React from 'react'
import {
  LANDMARKS,
  SIDEREAL_DAY_HOURS,
  earthMetrics,
  foucaultSample,
  foucaultState,
} from '../../../../lib/lab/spatial/models/foucault-pendulum'
import { PLATE, Plate, plotPoints, type PlateProps } from './plate'

const MAX_RATE = 360 / SIDEREAL_DAY_HOURS
const MAX_PERIOD_PLOT = 96

const formatLatitude = (lat: number) => {
  if (Math.abs(lat) < 0.005) return '0.00°'
  return `${Math.abs(lat).toFixed(2)}°${lat > 0 ? 'N' : 'S'}`
}

const formatSigned = (value: number, digits: number) =>
  `${value < -1e-9 ? '−' : value > 1e-9 ? '+' : ''}${Math.abs(value).toFixed(digits)}`

/**
 * Linked 320 × 278 ink-on-paper plate:
 * Top panel plots clockwise precession rate (15.04 sin λ °/h) and Foucault period T_p (dashed)
 * against latitude λ ∈ [−90°, +90°], marking Sydney, Equator, Paris and North Pole.
 * Bottom panel contrasts the magnified floor rosette for Rest at rim (cusps) vs Impulse at centre
 * (loops) alongside the active state's exact numbers.
 */
export function FoucaultPendulumDiagram({ params, fraction }: PlateProps) {
  const state = foucaultState(
    { latitude: params.latitude, release: params.release, spin: params.spin },
    fraction,
  )
  const { metrics } = state

  // Top panel coordinates: λ ∈ [−90°, +90°] mapped across x ∈ [46, 304], y ∈ [48, 124].
  const lx = (lat: number) => 46 + (258 * (lat + 90)) / 180
  const lyRate = (rate: number) => 86 - (32 * rate) / MAX_RATE
  const lyPeriod = (hours: number) => 120 - (66 * (Math.min(MAX_PERIOD_PLOT, hours) - 24)) / (MAX_PERIOD_PLOT - 24)

  const rateCurve: [number, number][] = Array.from({ length: 91 }, (_, i) => {
    const lat = -90 + 2 * i
    return [lx(lat), lyRate(earthMetrics(lat).clockwiseRateDegPerHour)]
  })
  const periodBranch = (fromLat: number, toLat: number): [number, number][] =>
    Array.from({ length: 40 }, (_, i) => {
      const lat = fromLat + ((toLat - fromLat) * i) / 39
      return [lx(lat), lyPeriod(earthMetrics(lat).periodHours)]
    })
  // |sin(14.44°)| ≈ 0.2493 -> T_p ≈ 96.0 h, clipping cleanly at the top border y = 54.
  const southPeriod = periodBranch(-90, -14.5)
  const northPeriod = periodBranch(14.5, 90)

  // Bottom-left magnified floor rosette centred at (82, 214), radius 41, showing a clean half-day window.
  const cx = 82, cy = 214, R = 41
  const winEnd = Math.max(0.5, state.fraction)
  const winStart = winEnd - 0.5
  const sampleWindow = (mode: 0 | 1): [number, number][] =>
    Array.from({ length: 141 }, (_, i) => {
      const u = winStart + (0.5 * i) / 140
      const p = foucaultSample(u * state.tauDay, state.visualOmegaZ, 1, mode, 1).position
      return [cx + p[0] * R, cy - p[1] * R]
    })
  const cuspPts = sampleWindow(0)
  const loopPts = sampleWindow(1)
  const bobX = cx + state.current.position[0] * R
  const bobY = cy - state.current.position[1] * R
  const missRadius = R * (Math.abs(state.visualOmegaZ) / state.visualOmega)

  const isEquator = !Number.isFinite(metrics.periodHours)
  const senseShort = isEquator ? 'no drift' : metrics.sinLat > 0 ? 'CW' : 'CCW'
  const senseWord = isEquator ? 'no precession' : metrics.sinLat > 0 ? 'clockwise' : 'anticlockwise'
  const periodLabel = isEquator ? '∞ (no drift)' : `${metrics.periodHours.toFixed(2)} h ${senseShort}`
  const modeTitle = state.release === 0 ? 'Rest at rim (cusps)' : 'Impulse at centre'
  const gapDeg = metrics.sinLat >= 0 ? metrics.northCapDegrees : 360 - Math.abs(metrics.dailyTurnDeg)

  const title = isEquator
    ? `At the equator (${formatLatitude(metrics.latitudeDeg)}), the vertical spin vanishes so the Foucault pendulum does not precess (unbounded period, 0.00°/h, northern cap solid angle ${metrics.northCapSolidAngle.toFixed(3)} sr). Under ${state.release === 0 ? 'Rest at rim' : 'Impulse at centre'} release (visual spin ratio ${state.spin.toFixed(2)}), the rosette stays a straight East-West line.`
    : `At latitude ${formatLatitude(metrics.latitudeDeg)}, the Foucault pendulum precesses ${senseWord} at ${Math.abs(metrics.clockwiseRateDegPerHour).toFixed(2)}°/h with period ${metrics.periodHours.toFixed(2)} h, turning ${Math.abs(metrics.dailyTurnDeg).toFixed(1)}° per sidereal day (${metrics.northCapSolidAngle.toFixed(3)} sr northern cap solid angle). Under ${state.release === 0 ? 'Rest at rim' : 'Impulse at centre'} release (visual spin ratio ${state.spin.toFixed(2)}), centre miss is ${state.centreMissFraction.toFixed(3)} A and rim speed is ${state.rimSpeedFraction.toFixed(3)} v0.`

  const activeX = lx(metrics.latitudeDeg)
  const activeY = lyRate(metrics.clockwiseRateDegPerHour)

  const landmarkMeta: Record<string, { dx: number; dy: number; anchor: 'start' | 'middle' | 'end'; tag: string }> = {
    sydney: { dx: 7, dy: 14, anchor: 'start', tag: 'Syd 42.9h' },
    equator: { dx: 0, dy: -22, anchor: 'middle', tag: 'Eq ∞' },
    paris: { dx: 4, dy: 34, anchor: 'middle', tag: 'Paris 31.8h' },
    pole: { dx: -3, dy: 19, anchor: 'end', tag: 'Pole 23.9h' },
  }

  return (
    <Plate title={title} heading="Sine of latitude sets the drift">
      <text x="15" y="41" fontSize="11">Precession rate (°/h, CW+) and period T_p vs latitude λ</text>
      <rect x="46" y="48" width="258" height="76" fill="none" stroke={PLATE.guide} />
      <path d="M46 86H304" stroke={PLATE.guide} strokeDasharray="2 3" />
      <path d="M175 48V124" stroke={PLATE.guide} strokeDasharray="2 3" />

      <text x="41" y="58" textAnchor="end" fontSize="10.5">+15</text>
      <text x="41" y="90" textAnchor="end" fontSize="10.5">0</text>
      <text x="41" y="122" textAnchor="end" fontSize="10.5">−15</text>
      <text x="46" y="136" textAnchor="start" fontSize="10.5">−90°</text>
      <text x="175" y="136" textAnchor="middle" fontSize="10.5">0°</text>
      <text x="304" y="136" textAnchor="end" fontSize="10.5">+90°</text>

      <text x="51" y="61" fontSize="10.5" fill={PLATE.teal}>rate (°/h)</text>
      <text x="51" y="74" fontSize="10.5" fill={PLATE.blue}>T_p (dashed)</text>

      <polyline points={plotPoints(southPeriod)} fill="none" stroke={PLATE.blue} strokeWidth="1.15" strokeDasharray="3 2" strokeOpacity="0.75" />
      <polyline points={plotPoints(northPeriod)} fill="none" stroke={PLATE.blue} strokeWidth="1.15" strokeDasharray="3 2" strokeOpacity="0.75" />
      <polyline points={plotPoints(rateCurve)} fill="none" stroke={PLATE.teal} strokeWidth="1.75" />

      {LANDMARKS.map(mark => {
        const m = earthMetrics(mark.latitudeDeg)
        const mx = lx(mark.latitudeDeg)
        const my = lyRate(m.clockwiseRateDegPerHour)
        const info = landmarkMeta[mark.id]
        return (
          <g key={mark.id}>
            <circle cx={mx} cy={my} r="2.8" fill={PLATE.ink} stroke={PLATE.paper} strokeWidth="1" />
            <text
              x={mx + info.dx}
              y={my + info.dy}
              textAnchor={info.anchor}
              fontSize="10.5"
              fill={PLATE.muted}
              stroke={PLATE.paper}
              strokeWidth="2.4"
              paintOrder="stroke"
            >
              {info.tag}
            </text>
          </g>
        )
      })}

      <path d={`M${activeX.toFixed(2)} 48V124`} stroke={PLATE.copper} strokeOpacity="0.45" />
      <circle cx={activeX} cy={activeY} r="4.5" fill={PLATE.copper} stroke={PLATE.paper} strokeWidth="1.5" />

      <text x="15" y="155" fontSize="11">Floor rosette (12 h)</text>
      <circle cx={cx} cy={cy} r={R} fill="none" stroke={PLATE.guide} />
      <path d={`M${cx - R} ${cy}H${cx + R} M${cx} ${cy - R}V${cy + R}`} stroke={PLATE.guide} strokeOpacity="0.7" />
      <text x={cx + R + 4} y={cy + 3.5} fontSize="10.5" fill={PLATE.muted}>E</text>
      <text x={cx} y={cy - R - 4} textAnchor="middle" fontSize="10.5" fill={PLATE.muted}>N</text>

      {missRadius >= 1.5 && (
        <circle cx={cx} cy={cy} r={missRadius} fill="none" stroke={PLATE.copper} strokeDasharray="2 2" strokeOpacity="0.75" />
      )}
      <polyline
        points={plotPoints(cuspPts)}
        fill="none"
        stroke={PLATE.copper}
        strokeWidth={state.release === 0 ? 1.55 : 0.85}
        strokeOpacity={state.release === 0 ? 1 : 0.35}
      />
      <polyline
        points={plotPoints(loopPts)}
        fill="none"
        stroke={PLATE.teal}
        strokeWidth={state.release === 1 ? 1.55 : 0.85}
        strokeOpacity={state.release === 1 ? 1 : 0.35}
      />
      <circle cx={bobX} cy={bobY} r="3.4" fill={PLATE.violet} stroke={PLATE.paper} strokeWidth="1" />

      <path d="M22 267H34" stroke={PLATE.copper} strokeWidth="1.8" />
      <text x="38" y="271" fontSize="10.5" fill={PLATE.copper}>Cusps</text>
      <path d="M84 267H96" stroke={PLATE.teal} strokeWidth="1.8" />
      <text x="100" y="271" fontSize="10.5" fill={PLATE.teal}>Loops</text>

      <text x="158" y="155" fontSize="11" fontWeight="600">Active · λ = {formatLatitude(metrics.latitudeDeg)}</text>
      <text x="158" y="174" fontSize="11">Period: {periodLabel}</text>
      <text x="158" y="191" fontSize="11">Rate: {formatSigned(metrics.clockwiseRateDegPerHour, 2)}°/h</text>
      <text x="158" y="208" fontSize="11">Day turn: {formatSigned(metrics.clockwiseDailyTurnDeg, 1)}°</text>
      <text x="158" y="225" fontSize="11">Cap Ω: {metrics.northCapSolidAngle.toFixed(3)} sr ({gapDeg.toFixed(1)}°)</text>
      <text x="158" y="244" fontSize="11" fontWeight="600" fill={state.release === 0 ? PLATE.copper : PLATE.teal}>
        {modeTitle}
      </text>
      <text x="158" y="261" fontSize="11" fill={PLATE.muted}>
        {state.release === 0
          ? `Miss ${state.centreMissFraction.toFixed(3)} A · rim 0.000`
          : `Miss 0.000 A · rim ${state.rimSpeedFraction.toFixed(3)} v₀`}
      </text>
    </Plate>
  )
}
