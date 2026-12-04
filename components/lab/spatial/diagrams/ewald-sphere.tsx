import React from 'react'
import {
  countUpTo, experimentFrom, formatIndices, isSumOfThreeSquares, sphereState, twoThetaDegrees,
} from '../../../../lib/lab/spatial/models/ewald-sphere'
import { PLATE, Plate, type PlateProps } from './plate'

const TAU = 2 * Math.PI
const LEFT = 30, RIGHT = 306, BASE = 150, RISE = 66
const TRACK_TOP = 188, TRACK_HEIGHT = 11
const fixed = (value: number) => value.toFixed(2)

/** Pick a tick step that puts three to six labels on the 2θ axis, whatever its span. */
function tickStep(span: number) {
  for (const step of [45, 30, 20, 10, 5, 2, 1, 0.5, 0.2, 0.1]) if (span / step >= 3.5) return step
  return 0.05
}

/**
 * The rotation record. The 3D scene shows one instant; this plate shows what the turn has
 * accumulated: for every Bragg angle, how many of its reflections have crossed the sphere so far
 * out of how many exist, and on the strip below, the parts of the turn during which anything
 * diffracts at all.
 */
export function EwaldSphereDiagram({ params, fraction }: PlateProps) {
  const { a, lambda, centring, tolerance, gMax, record } = experimentFrom(params)
  const phi = Math.min(1, Math.max(0, fraction)) * TAU
  const degrees = phi * 360 / TAU
  const state = sphereState(record.reflections, a, lambda, tolerance, phi)
  const lit = new Set(state.excited.map(index => record.reflections[index].n2))
  const recorded = countUpTo(record.sortedFirst, phi), total = record.reflections.length
  const span = 2 * Math.asin(Math.min(1, lambda * gMax / 2)) * 360 / TAU
  const x = (twoTheta: number) => LEFT + (RIGHT - LEFT) * twoTheta / span
  const angleOf = (n2: number) => Math.min(span, twoThetaDegrees(a, lambda, n2))
  const tallest = Math.max(1, ...record.families.map(family => family.multiplicity))
  const width = record.families.length > 60 ? 2 : 4
  const bar = (n2: number, count: number) => {
    const height = RISE * count / tallest
    return `M${fixed(x(angleOf(n2)) - width / 2)} ${BASE}v${fixed(-height)}h${width}v${fixed(height)}z`
  }
  let outlines = '', filled = '', active = ''
  const labels: { n2: number; text: string; lit: boolean }[] = []
  let lastLabel = -Infinity
  for (const family of record.families) {
    const done = countUpTo(family.firstAngles, phi)
    outlines += bar(family.n2, family.multiplicity)
    if (done) { if (lit.has(family.n2)) active += bar(family.n2, done); else filled += bar(family.n2, done) }
    const at = x(angleOf(family.n2))
    if (lit.has(family.n2) || at - lastLabel >= 11) {
      labels.push({ n2: family.n2, text: family.forms, lit: lit.has(family.n2) })
      lastLabel = at
    }
  }
  // Sites a primitive lattice would fill but this centring forbids.
  const allowed = new Set(record.families.map(family => family.n2))
  const absent: number[] = []
  for (let n2 = 1; n2 <= (a * gMax) ** 2; n2++) if (isSumOfThreeSquares(n2) && !allowed.has(n2)) absent.push(n2)
  const step = tickStep(span)
  const ticks = Array.from({ length: Math.floor(span / step + 1e-9) + 1 }, (_, i) => i * step)
  const trackX = (angle: number) => LEFT + (RIGHT - LEFT) * angle / TAU
  const events = record.litIntervals.map(([start, end]) =>
    `M${fixed(trackX(start))} ${TRACK_TOP}h${fixed(Math.max(0.7, trackX(end) - trackX(start)))}v${TRACK_HEIGHT}h${fixed(-Math.max(0.7, trackX(end) - trackX(start)))}z`).join('')
  const first = state.excited.length ? record.reflections[state.excited[0]] : undefined
  const names = state.excited.slice(0, 2).map(index => formatIndices(record.reflections[index])).join(' and ')
    + (state.excited.length > 2 ? ` and ${state.excited.length - 2} more` : '')
  const onSphere = first
    ? `${state.excited.length} reflection${state.excited.length === 1 ? ' lies' : 's lie'} on the Ewald sphere (${names}, lowest at 2θ ${fixed(angleOf(first.n2))}°)`
    : 'no reflection lies on the Ewald sphere'
  const percent = 100 * record.litFraction
  const title = `At rotation ${fixed(degrees)}°, ${onSphere} and ${recorded} of ${total} have been recorded this turn. Something diffracts for ${percent.toFixed(1)}% of a full turn.`

  return <Plate title={title} heading="Rotation record">
    <text x="15" y="43">Reflections at each scattering angle 2θ</text>
    <text x="15" y="58" fontSize="11" fill={PLATE.muted}>Outline: all. Fill: recorded this turn.{absent.length > 0 ? ` ○ absent in ${centring}.` : ''}</text>
    <path d={`M${LEFT} ${BASE}H${RIGHT}`} stroke={PLATE.ink} />
    <path d={outlines} fill="none" stroke={PLATE.guide} />
    <path d={filled} fill={PLATE.teal} />
    <path d={active} fill={PLATE.copper} />
    {labels.map(label => {
      const family = record.families.find(item => item.n2 === label.n2)!
      const at = x(angleOf(label.n2)), top = BASE - RISE * family.multiplicity / tallest - 4
      return <text key={label.n2} x={at} y={top} fontSize="11" transform={`rotate(-90 ${fixed(at)} ${fixed(top)})`}
        dominantBaseline="central" fill={label.lit ? PLATE.copper : PLATE.ink} fontWeight={label.lit ? 700 : 400}>{label.text}</text>
    })}
    {absent.map(n2 => <circle key={n2} cx={fixed(x(angleOf(n2)))} cy={BASE + 6} r="2" fill="none" stroke={PLATE.muted} />)}
    {ticks.map(tick => <text key={tick} x={x(tick)} y={BASE + 23} fontSize="11" textAnchor={tick === 0 ? 'start' : x(tick) > RIGHT - 8 ? 'end' : 'middle'}>{tick}°</text>)}

    <rect x={LEFT} y={TRACK_TOP} width={trackX(phi) - LEFT} height={TRACK_HEIGHT} fill={PLATE.teal} opacity="0.2" />
    <path d={events} fill={PLATE.copper} />
    <rect x={LEFT} y={TRACK_TOP} width={RIGHT - LEFT} height={TRACK_HEIGHT} fill="none" stroke={PLATE.guide} />
    <path d={`M${fixed(trackX(phi))} ${TRACK_TOP - 5}v${TRACK_HEIGHT + 10}`} stroke={PLATE.ink} strokeWidth="1.6" />
    <text x={LEFT} y={TRACK_TOP + 25} fontSize="11">0°</text>
    <text x={(LEFT + RIGHT) / 2} y={TRACK_TOP + 25} fontSize="11" textAnchor="middle" fill={PLATE.muted}>rotation · marks: something diffracts</text>
    <text x={RIGHT} y={TRACK_TOP + 25} fontSize="11" textAnchor="end">360°</text>

    <text x="15" y="236" fill={PLATE.teal} fontWeight="600">Recorded {recorded} of {total} by {fixed(degrees)}°</text>
    <text x="15" y="253" fill={first ? PLATE.copper : PLATE.ink} fontWeight={first ? 600 : 400}>
      {first ? `On the sphere now: ${names} · 2θ ${fixed(angleOf(first.n2))}°` : 'Nothing on the sphere at this angle'}
    </text>
    <text x="15" y="270">Something diffracts for {percent.toFixed(1)}% of the turn</text>
  </Plate>
}
