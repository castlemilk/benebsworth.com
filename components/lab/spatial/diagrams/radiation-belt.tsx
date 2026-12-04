import React from 'react'
import { beltState, drawnOrbitDisagrees, fateText, fieldRatio, formatPeriod, latitudeText, type BeltParams } from '../../../../lib/lab/spatial/models/radiation-belt'
import { Plate, PLATE, plotPoints, type PlateProps } from './plate'

const DEG = Math.PI / 180
// Bottle plot: magnetic latitude −75° to 75° against B/B_eq from 1 to 1000 on a log scale.
const LEFT = 42, RIGHT = 306, TOP = 58, BOTTOM = 158, SPAN = 75, DECADES = 3
const latitudeX = (degrees: number) => LEFT + (degrees + SPAN) / (2 * SPAN) * (RIGHT - LEFT)
const ratioY = (ratio: number) => BOTTOM - Math.log10(ratio) / DECADES * (BOTTOM - TOP)
// Clock strip: 10 µs to 10⁴ s on a log scale.
const CLOCK_LEFT = 24, CLOCK_RIGHT = 300, CLOCK_Y = 233
const clockX = (seconds: number) => CLOCK_LEFT + (Math.log10(seconds) + 5) / 9 * (CLOCK_RIGHT - CLOCK_LEFT)
const CLOCK_TICKS: { label: string; seconds: number; anchor: 'start' | 'middle' }[] = [
  { label: '10 µs', seconds: 1e-5, anchor: 'start' }, { label: '1 ms', seconds: 1e-3, anchor: 'middle' },
  { label: '1 s', seconds: 1, anchor: 'middle' }, { label: '1 min', seconds: 60, anchor: 'middle' }, { label: '1 h', seconds: 3600, anchor: 'middle' },
]

/**
 * The magnetic bottle. The teal curve is B/B_eq along the chosen field line; the copper level is the mirror ratio
 * 1/sin²α_eq, and the guiding centre turns where the level meets the curve. If that happens in the shaded region
 * the particle is inside the loss cone. Below, the periods of the real particle sit on one logarithmic clock.
 */
export function RadiationBeltDiagram({ params, fraction }: PlateProps) {
  const belt = params as BeltParams
  const state = beltState(belt, fraction)
  const mirrorDeg = state.mirror / DEG, footDeg = state.foot / DEG, nowDeg = state.latitude / DEG
  const curve: [number, number][] = []
  for (let degrees = -SPAN; degrees <= SPAN + 1e-9; degrees += 1.5) curve.push([latitudeX(degrees), ratioY(fieldRatio(degrees * DEG))])
  const levelY = ratioY(state.mirrorRatio)
  const reach = Math.min(mirrorDeg, SPAN)
  const nowRatio = fieldRatio(state.latitude)
  const fate = fateText(state)
  const trapped = !state.insideLossCone
  // The exaggerated gyroradius can make the drawn orbit disagree with the invariant near the loss cone.
  const disagrees = drawnOrbitDisagrees(state)
  const lostLatitude = latitudeText(state.latitude)
  const nowSentence = !fate ? `The guiding centre is now at ${lostLatitude}${disagrees && !trapped ? '; the drawn orbit, with its exaggerated gyroradius, still mirrors' : ''}`
    : disagrees ? `The drawn orbit, with its exaggerated gyroradius, was absorbed at ${lostLatitude}, although the real particle mirrors above the surface`
    : `The guiding centre is ${fate}`
  const nowLabel = !fate ? `now ${lostLatitude}` : disagrees ? `drawn orbit lost, ${lostLatitude}` : fate.split(' after ')[0]
  const clocks = [
    { name: 'gyro', seconds: state.periods.gyro, above: true },
    ...(trapped ? [{ name: 'bounce', seconds: state.periods.bounce, above: false }, { name: 'drift', seconds: state.periods.drift, above: true }] : []),
  ]
  const anchorFor = (name: string, x: number) => name === 'bounce' ? 'middle' : name === 'gyro' ? (x < 96 ? 'start' : 'end') : (x > 226 ? 'end' : 'start')
  const offsetFor = (anchor: string) => anchor === 'start' ? -4 : anchor === 'end' ? 4 : 0
  const shellText = Number(belt.shell.toFixed(2))
  const periodsText = trapped
    ? `gyrates in ${formatPeriod(state.periods.gyro)}, bounces in ${formatPeriod(state.periods.bounce)} and drifts round Earth in ${formatPeriod(state.periods.drift)}`
    : `gyrates in ${formatPeriod(state.periods.gyro)} and has no bounce or drift period`
  const title = `At L = ${shellText}, a ${belt.pitch}° equatorial pitch angle mirrors at ${mirrorDeg.toFixed(2)}° magnetic latitude, where B is ${state.mirrorRatio.toFixed(2)} times its equatorial value`
    + (trapped ? '' : `: beyond the ${footDeg.toFixed(2)}° where the field line enters Earth, so the particle is inside the loss cone`)
    + `. ${nowSentence}. A real ${state.species.name} ${periodsText}.`

  return <Plate title={title} heading="The magnetic bottle">
    <text x="15" y="44" fontSize="11.5" fill={PLATE.muted}>Field along the L = {shellText} line ÷ its equatorial value</text>
    {[1, 10, 100, 1000].map(value => <g key={value}>
      <path d={`M${LEFT} ${ratioY(value)}H${RIGHT}`} stroke={PLATE.guide} strokeWidth="0.8" />
      <text x={LEFT - 5} y={ratioY(value) + 4} textAnchor="end" fontSize="11">{value}</text>
    </g>)}
    {[-1, 1].map(side => <g key={side}>
      <rect x={(side > 0 ? latitudeX(footDeg) : LEFT).toFixed(2)} y={TOP} width={(latitudeX(SPAN) - latitudeX(footDeg)).toFixed(2)} height={BOTTOM - TOP} fill={PLATE.guide} opacity="0.45" />
      <path d={`M${latitudeX(side * footDeg).toFixed(2)} ${TOP}V${BOTTOM}`} stroke={PLATE.muted} strokeWidth="1" strokeDasharray="3 3" />
    </g>)}
    {RIGHT - latitudeX(footDeg) >= 38
      ? <text x={RIGHT - 4} y={BOTTOM - 6} textAnchor="end" fontSize="11" fill={PLATE.muted}>Earth</text>
      : <text transform={`translate(${(latitudeX(footDeg) + 12).toFixed(2)} ${BOTTOM - 5}) rotate(-90)`} fontSize="11" fill={PLATE.muted}>Earth</text>}
    <svg x={LEFT} y={TOP} width={RIGHT - LEFT} height={BOTTOM - TOP} viewBox={`${LEFT} ${TOP} ${RIGHT - LEFT} ${BOTTOM - TOP}`} overflow="hidden">
      <polyline points={plotPoints(curve)} fill="none" stroke={PLATE.teal} strokeWidth="2.4" strokeLinejoin="round" />
      <path d={`M${latitudeX(-reach).toFixed(2)} ${levelY.toFixed(2)}H${latitudeX(reach).toFixed(2)}`} stroke={PLATE.copper} strokeWidth="1.8" strokeDasharray={trapped ? undefined : '5 3'} />
      {mirrorDeg > 0.05 && [-1, 1].map(side => <circle key={side} cx={latitudeX(side * mirrorDeg).toFixed(2)} cy={levelY.toFixed(2)} r="3.4" fill={PLATE.paper} stroke={PLATE.copper} strokeWidth="1.8" />)}
      <path d={`M${latitudeX(nowDeg).toFixed(2)} ${levelY.toFixed(2)}V${ratioY(nowRatio).toFixed(2)}`} stroke={PLATE.copper} strokeWidth="1" />
    </svg>
    <circle cx={latitudeX(nowDeg).toFixed(2)} cy={ratioY(nowRatio).toFixed(2)} r="4.6" fill={PLATE.copper} stroke={PLATE.paper} strokeWidth="1.5" />
    <text x={latitudeX(0)} y={TOP + 15} textAnchor="middle" fontSize="11.5" fill={PLATE.copper}>
      B at mirror = {state.mirrorRatio.toFixed(2)} × equator
    </text>
    {[-60, -30, 0, 30, 60].map(degrees => <g key={degrees}>
      <path d={`M${latitudeX(degrees)} ${BOTTOM}v4`} stroke={PLATE.ink} strokeWidth="0.8" />
      <text x={latitudeX(degrees)} y={BOTTOM + 15} textAnchor="middle" fontSize="11">{degrees === 0 ? '0°' : `${Math.abs(degrees)}°${degrees > 0 ? 'N' : 'S'}`}</text>
    </g>)}
    <text x="15" y="192" fill={PLATE.copper}>
      {trapped ? `Mirrors at ±${mirrorDeg.toFixed(2)}°` : 'No mirror above ground'}{' · '}{nowLabel}
    </text>
    <text x="15" y="209" fontSize="11.5" fill={PLATE.muted}>
      {trapped ? `Periods of a real ${state.species.name} · log clock` : `A real ${state.species.name}: no bounce or drift period`}
    </text>
    <path d={`M${CLOCK_LEFT} ${CLOCK_Y}H${CLOCK_RIGHT}`} stroke={PLATE.ink} strokeWidth="1" />
    {Array.from({ length: 10 }, (_, i) => <path key={i} d={`M${(CLOCK_LEFT + i * (CLOCK_RIGHT - CLOCK_LEFT) / 9).toFixed(2)} ${CLOCK_Y - 2.5}v5`} stroke={PLATE.ink} strokeWidth="0.8" />)}
    {CLOCK_TICKS.map(tick => <g key={tick.label}>
      <path d={`M${clockX(tick.seconds).toFixed(2)} ${CLOCK_Y}v6`} stroke={PLATE.ink} strokeWidth="0.8" />
      <text x={clockX(tick.seconds).toFixed(2)} y="267" textAnchor={tick.anchor} fontSize="11" fill={PLATE.muted}>{tick.label}</text>
    </g>)}
    {clocks.map(clock => {
      const x = clockX(clock.seconds), anchor = anchorFor(clock.name, x)
      return <g key={clock.name}>
        <circle cx={x.toFixed(2)} cy={CLOCK_Y} r="4.2" fill={PLATE.violet} stroke={PLATE.paper} strokeWidth="1.2" />
        <text x={(x + offsetFor(anchor)).toFixed(2)} y={clock.above ? CLOCK_Y - 9 : CLOCK_Y + 18} textAnchor={anchor} fontSize="11.5" fill={PLATE.violet}>
          {clock.name} {formatPeriod(clock.seconds)}
        </text>
      </g>
    })}
  </Plate>
}
