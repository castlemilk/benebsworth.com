import React from 'react'
import {
  PRESENT_JUNE_65N,
  milankovitchSeries,
  orbitalState,
  presentReferenceAnnual,
} from '../../../../lib/lab/spatial/models/milankovitch-insolation'
import { PLATE, Plate, plotPoints, type PlateProps } from './plate'

const LEFT = 42
const RIGHT = 304
const TOP1 = 50
const BOT1 = 128
const TOP2 = 168
const BOT2 = 234
const Q_MAX_ANNUAL = 600
const Q_MIN_200K = 410
const Q_MAX_200K = 590

const xLam = (lambdaDeg: number) => LEFT + (lambdaDeg / 360) * (RIGHT - LEFT)
const yAnnual = (q: number) => BOT1 - (Math.min(Q_MAX_ANNUAL, Math.max(0, q)) / Q_MAX_ANNUAL) * (BOT1 - TOP1)
const xKyr = (tKyr: number) => LEFT + ((tKyr + 200) / 200) * (RIGHT - LEFT)
const y200k = (q: number) => BOT2 - ((Math.min(Q_MAX_200K, Math.max(Q_MIN_200K, q)) - Q_MIN_200K) / (Q_MAX_200K - Q_MIN_200K)) * (BOT2 - TOP2)

const signed = (value: number, digits: number) => `${value < 0 ? '−' : '+'}${Math.abs(value).toFixed(digits)}`

/**
 * Linked paper plate: top compares active 65°N daily insolation across the year against the
 * present-day reference; bottom plots a 200 kyr synthetic Berger-style 65°N June solstice cycle
 * alongside the 41 kyr circular-orbit (e = 0) obliquity wave and the active June solstice level.
 */
export function MilankovitchInsolationDiagram({ params, fraction }: PlateProps) {
  const orbit = {
    obliquity: params.obliquity,
    eccentricity: params.eccentricity,
    perihelion: params.perihelion,
  }
  const state = orbitalState(orbit, fraction)
  const reference = presentReferenceAnnual()
  const series = milankovitchSeries()

  const refPoints: [number, number][] = reference.map(sample => [xLam(sample.lambdaDeg), yAnnual(sample.insolation65N)])
  const activePoints: [number, number][] = state.annualCurve.map(sample => [xLam(sample.lambdaDeg), yAnnual(sample.insolation65N)])
  const full200kPoints: [number, number][] = series.map(point => [xKyr(point.tKyr), y200k(point.june65N)])
  const circ200kPoints: [number, number][] = series.map(point => [xKyr(point.tKyr), y200k(point.circularJune65N)])

  const minFull = series.reduce((best, p) => Math.min(best, p.june65N), Infinity)
  const maxFull = series.reduce((best, p) => Math.max(best, p.june65N), -Infinity)
  const nowX = xLam(state.lambdaDeg)
  const nowY = yAnnual(state.insolation65N)
  const levelY = y200k(state.june65N)

  const title = `At obliquity ${orbit.obliquity.toFixed(2)}°, eccentricity ${orbit.eccentricity.toFixed(4)} and perihelion longitude ${orbit.perihelion.toFixed(1)}°, 65°N daily insolation at solar longitude ${state.lambdaDeg.toFixed(0)}° is ${state.insolation65N.toFixed(1)} W/m². June solstice 65°N insolation is ${state.june65N.toFixed(1)} W/m² (${signed(state.juneDeltaVsPresent, 1)} W/m² versus present-day ${PRESENT_JUNE_65N.toFixed(1)} W/m²), while global annual mean insolation is ${state.globalMean.toFixed(2)} W/m² (+${state.globalMeanPctVsCircular.toFixed(3)}% above circular). Across the 200 kyr Berger-style cycle, 65°N June solstice insolation swings from ${minFull.toFixed(1)} to ${maxFull.toFixed(1)} W/m².`

  return <Plate title={title} heading="65°N summer forcing">
    <text x="15" y="42" fontSize="11" fill={PLATE.muted}>
      65°N daily insolation (W/m²) · <tspan fill={PLATE.teal} fontWeight="600">active</tspan> vs present
    </text>
    {[0, 300, 600].map(val => <g key={val}>
      <path d={`M${LEFT} ${yAnnual(val).toFixed(2)}H${RIGHT}`} stroke={PLATE.guide} strokeWidth="0.8" />
      <text x={LEFT - 5} y={(yAnnual(val) + 3.5).toFixed(2)} textAnchor="end" fontSize="10.5">{val}</text>
    </g>)}
    <path d={`M${xLam(90).toFixed(2)} ${TOP1}V${BOT1}`} stroke={PLATE.guide} strokeDasharray="2 3" strokeWidth="0.9" />
    <polyline points={plotPoints(refPoints)} fill="none" stroke={PLATE.muted} strokeWidth="1.3" strokeDasharray="3 2.5" />
    <polyline points={plotPoints(activePoints)} fill="none" stroke={PLATE.teal} strokeWidth="2.1" strokeLinejoin="round" />
    <path d={`M${nowX.toFixed(2)} ${BOT1}V${nowY.toFixed(2)}`} stroke={PLATE.copper} strokeWidth="1.1" strokeDasharray="2 2" />
    <circle cx={nowX.toFixed(2)} cy={nowY.toFixed(2)} r="4.1" fill={PLATE.copper} stroke={PLATE.paper} strokeWidth="1.4" />
    <text x={RIGHT - 2} y={TOP1 + 11} textAnchor="end" fontSize="10.5" fill={PLATE.teal} fontWeight="600">
      June: {state.june65N.toFixed(1)} W/m²
    </text>
    <text x={RIGHT - 2} y={TOP1 + 24} textAnchor="end" fontSize="10.5" fill={PLATE.muted}>
      Present: {PRESENT_JUNE_65N.toFixed(1)} W/m²
    </text>
    <text x={RIGHT - 2} y={TOP1 + 37} textAnchor="end" fontSize="10.5" fill={PLATE.copper}>
      Now ({Math.round(state.lambdaDeg)}°): {state.insolation65N.toFixed(1)}
    </text>
    {[
      { deg: 0, label: 'Mar', anchor: 'start' as const },
      { deg: 90, label: 'Jun', anchor: 'middle' as const },
      { deg: 180, label: 'Sep', anchor: 'middle' as const },
      { deg: 270, label: 'Dec', anchor: 'middle' as const },
      { deg: 360, label: '360°', anchor: 'end' as const },
    ].map(tick => <g key={tick.deg}>
      <path d={`M${xLam(tick.deg).toFixed(2)} ${BOT1}v3.5`} stroke={PLATE.ink} strokeWidth="0.8" />
      <text x={xLam(tick.deg).toFixed(2)} y={BOT1 + 13} textAnchor={tick.anchor} fontSize="10.5">{tick.label}</text>
    </g>)}

    <text x="15" y="160" fontSize="11" fill={PLATE.muted}>
      200 kyr 65°N June · <tspan fill={PLATE.blue} fontWeight="600">full</tspan> vs <tspan fill={PLATE.olive} fontWeight="600">circular (e = 0)</tspan>
    </text>
    {[420, 500, 580].map(val => <g key={val}>
      <path d={`M${LEFT} ${y200k(val).toFixed(2)}H${RIGHT}`} stroke={PLATE.guide} strokeWidth="0.8" />
      <text x={LEFT - 5} y={(y200k(val) + 3.5).toFixed(2)} textAnchor="end" fontSize="10.5">{val}</text>
    </g>)}
    <polyline points={plotPoints(circ200kPoints)} fill="none" stroke={PLATE.olive} strokeWidth="1.25" strokeDasharray="3 2" />
    <polyline points={plotPoints(full200kPoints)} fill="none" stroke={PLATE.blue} strokeWidth="1.65" strokeLinejoin="round" />
    <path d={`M${LEFT} ${levelY.toFixed(2)}H${RIGHT}`} stroke={PLATE.copper} strokeWidth="1.25" strokeDasharray="4 2.5" />
    <circle cx={RIGHT} cy={levelY.toFixed(2)} r="3.4" fill={PLATE.copper} stroke={PLATE.paper} strokeWidth="1.2" />
    {[
      { kyr: -200, label: '−200', anchor: 'start' as const },
      { kyr: -150, label: '−150', anchor: 'middle' as const },
      { kyr: -100, label: '−100', anchor: 'middle' as const },
      { kyr: -50, label: '−50', anchor: 'middle' as const },
      { kyr: 0, label: '0 kyr', anchor: 'end' as const },
    ].map(tick => <g key={tick.kyr}>
      <path d={`M${xKyr(tick.kyr).toFixed(2)} ${BOT2}v3.5`} stroke={PLATE.ink} strokeWidth="0.8" />
      <text x={xKyr(tick.kyr).toFixed(2)} y={BOT2 + 13} textAnchor={tick.anchor} fontSize="10.5">{tick.label}</text>
    </g>)}

    <text x="15" y="266" fontSize="10.5" fill={PLATE.blue} fontWeight="600">
      200 kyr: {minFull.toFixed(0)} to {maxFull.toFixed(0)} W/m²
    </text>
    <text x={RIGHT} y="266" textAnchor="end" fontSize="10.5" fill={PLATE.olive}>
      Global: {state.globalMean.toFixed(2)} (+{state.globalMeanPctVsCircular.toFixed(3)}%)
    </text>
  </Plate>
}
