import React from 'react'
import {
  ACTIVE_STATES, SCHEME, SCHEME_NAMES, clarke, fixed, frameAt, legDuties, linearLimit, stateLabel, toScheme,
  type Triple,
} from '../../../../lib/lab/spatial/models/space-vector'
import { PLATE, Plate, plotPoints, type PlateProps } from './plate'

const TAU = 2 * Math.PI
const WAVE = { left: 34, right: 306, zero: 116, unit: 62, top: 38, bottom: 128 }
const HEX = { cx: 80, cy: 211, scale: 78 }
const STEPS = 180

const waveX = (theta: number) => WAVE.left + (WAVE.right - WAVE.left) * theta / TAU
const waveY = (duty: number) => WAVE.zero - WAVE.unit * duty
const hexPoint = (alpha: number, beta: number): [number, number] => [HEX.cx + HEX.scale * alpha, HEX.cy - HEX.scale * beta]
const stateXY = (state: Triple) => { const { alpha, beta } = clarke(state); return hexPoint(alpha, beta) }

/**
 * Upper panel: the three leg duties over one cycle against the rails. The coloured bar on the
 * cursor splits one switching period at this instant: the gaps between the sorted duties are the
 * dwell fractions. Lower panel: the same instant as a vector sum inside the hexagon of states.
 */
export function SpaceVectorDiagram({ params, fraction }: PlateProps) {
  const scheme = toScheme(params.scheme), m = params.modulation
  const theta = Math.min(1, Math.max(0, fraction)) * TAU
  const frame = frameAt(scheme, m, theta)
  const degrees = Math.round(theta * 360 / TAU * 10) / 10
  const limit = linearLimit(scheme)
  const odd = frame.sector % 2 === 1
  const sorted = [...frame.duty].sort((p, q) => q - p)
  // Sorted gaps from the top rail down: 000, one leg high, two legs high, 111.
  const bands = [
    { from: sorted[0], to: 1, color: PLATE.violet },
    { from: sorted[1], to: sorted[0], color: odd ? PLATE.teal : PLATE.olive },
    { from: sorted[2], to: sorted[1], color: odd ? PLATE.olive : PLATE.teal },
    { from: 0, to: sorted[2], color: PLATE.violet },
  ].filter(band => band.to > band.from)

  const samples = Array.from({ length: STEPS + 1 }, (_, i) => TAU * i / STEPS)
  // Sample both sides of every angle, so the rail-to-rail jumps of DPWM1 are drawn as vertical steps.
  const curve = (leg: number) => plotPoints(samples.flatMap(angle => [-1e-9, 1e-9].map((nudge): [number, number] =>
    [waveX(angle), waveY(legDuties(scheme, m, Math.min(TAU - 1e-9, Math.max(1e-9, angle + nudge)))[leg])])))
  const ghost = plotPoints(samples.map(angle => [waveX(angle), waveY(0.5 + m / 2 * Math.cos(angle))]))
  const legLabels = [{ name: 'a', at: 350 }, { name: 'b', at: 120 }, { name: 'c', at: 240 }].map(({ name, at }, leg) => {
    const angle = at * TAU / 360
    const duty = legDuties(scheme, m, angle + 1e-9)[leg]
    // Under the crest when it is near the rail, above it when there is room.
    return { name, x: waveX(angle), y: duty > 0.8 ? waveY(duty) + 14 : waveY(duty) - 6 }
  })

  const [firstX, firstY] = stateXY(frame.first), [secondX, secondY] = stateXY(frame.second)
  const v1 = clarke(frame.first)
  const [kneeX, kneeY] = hexPoint(frame.t1 * v1.alpha, frame.t1 * v1.beta)
  const [tipX, tipY] = hexPoint(m / 2 * Math.cos(theta), m / 2 * Math.sin(theta))
  const shadow = plotPoints(ACTIVE_STATES.map(stateXY))
  const section = plotPoints(ACTIVE_STATES.map((_, k) => hexPoint(Math.cos((k + 0.5) * TAU / 6) / Math.sqrt(3), Math.sin((k + 0.5) * TAU / 6) / Math.sqrt(3))))
  const title = `At ${degrees}° with M = ${m.toFixed(3)} and ${SCHEME_NAMES[scheme]}, sector ${frame.sector}: T1 = ${fixed(frame.t1)}, T2 = ${fixed(frame.t2)}, T0 = ${fixed(frame.t0)}. Leg duties ${frame.duty.map(value => fixed(value, 4)).join(', ')}.`

  return <Plate title={title} heading="Duties become dwell times">
    <text transform="rotate(-90 12 86)" x="12" y="86" textAnchor="middle" fontSize="11" fill={PLATE.muted}>leg duty</text>
    {[1, 0].map(rail => <g key={rail}>
      <path d={`M${WAVE.left} ${waveY(rail)}H${WAVE.right}`} stroke={PLATE.ink} strokeWidth="0.9" />
      <text x={WAVE.left - 5} y={waveY(rail) + 4} textAnchor="end">{rail}</text>
    </g>)}
    <svg x={WAVE.left} y={WAVE.top} width={WAVE.right - WAVE.left} height={WAVE.bottom - WAVE.top}
      viewBox={`${WAVE.left} ${WAVE.top} ${WAVE.right - WAVE.left} ${WAVE.bottom - WAVE.top}`} overflow="hidden">
      {[1, 2, 3, 4, 5].map(k => <path key={k} d={`M${waveX(k * TAU / 6)} ${WAVE.top}V${WAVE.bottom}`} stroke={PLATE.guide} strokeWidth="0.6" />)}
      {scheme !== SCHEME.sine && <polyline points={ghost} fill="none" stroke={PLATE.muted} strokeWidth="1" strokeDasharray="3 3" />}
      {[2, 1].map(leg => <polyline key={leg} points={curve(leg)} fill="none" stroke={PLATE.muted} strokeWidth="1.3" />)}
      <polyline points={curve(0)} fill="none" stroke={PLATE.ink} strokeWidth="2" />
    </svg>
    {bands.map((band, i) => <path key={i} d={`M${waveX(theta)} ${waveY(band.from)}V${waveY(band.to)}`} stroke={band.color} strokeWidth="5" />)}
    {frame.duty.map((value, leg) => <circle key={leg} cx={waveX(theta)} cy={waveY(value)} r="2.4" fill={PLATE.paper} stroke={PLATE.ink} strokeWidth="1.2" />)}
    {legLabels.map(label => <text key={label.name} x={label.x} y={label.y} textAnchor="middle" fontWeight="600">{label.name}</text>)}
    <text x={WAVE.left} y="142" fontSize="11">0°</text>
    <text x={waveX(TAU / 3)} y="142" fontSize="11" textAnchor="middle">120°</text>
    <text x={waveX(TAU / 2)} y="142" fontSize="11" textAnchor="middle" fill={PLATE.muted}>angle θ</text>
    <text x={waveX(2 * TAU / 3)} y="142" fontSize="11" textAnchor="middle">240°</text>
    <text x={WAVE.right} y="142" fontSize="11" textAnchor="end">360°</text>

    <polygon points={shadow} fill="none" stroke={PLATE.ink} strokeWidth="1.3" />
    <polygon points={section} fill={PLATE.guide} fillOpacity="0.28" stroke={PLATE.guide} strokeWidth="1" />
    {ACTIVE_STATES.map((state, k) => { const [x, y] = stateXY(state); return <path key={k} d={`M${HEX.cx} ${HEX.cy}L${x.toFixed(2)} ${y.toFixed(2)}`} stroke={PLATE.guide} strokeWidth="0.7" /> })}
    <circle cx={HEX.cx} cy={HEX.cy} r={HEX.scale * limit / 2} fill="none" stroke={PLATE.muted} strokeWidth="1" strokeDasharray="3 3" />
    <circle cx={HEX.cx} cy={HEX.cy} r={HEX.scale * m / 2} fill="none" stroke={PLATE.ink} strokeWidth="0.9" />
    <path d={`M${HEX.cx} ${HEX.cy}L${firstX.toFixed(2)} ${firstY.toFixed(2)}`} stroke={PLATE.teal} strokeWidth="1" />
    <path d={`M${HEX.cx} ${HEX.cy}L${secondX.toFixed(2)} ${secondY.toFixed(2)}`} stroke={PLATE.olive} strokeWidth="1" />
    <path d={`M${HEX.cx} ${HEX.cy}L${kneeX.toFixed(2)} ${kneeY.toFixed(2)}`} stroke={PLATE.teal} strokeWidth="3.4" strokeLinecap="round" />
    <path d={`M${kneeX.toFixed(2)} ${kneeY.toFixed(2)}L${tipX.toFixed(2)} ${tipY.toFixed(2)}`} stroke={PLATE.olive} strokeWidth="3.4" strokeLinecap="round" />
    <path d={`M${HEX.cx} ${HEX.cy}L${tipX.toFixed(2)} ${tipY.toFixed(2)}`} stroke={PLATE.ink} strokeWidth="1.4" />
    <circle cx={tipX} cy={tipY} r="3.2" fill={PLATE.ink} stroke={PLATE.paper} strokeWidth="1" />
    <circle cx={HEX.cx} cy={HEX.cy} r="3.4" fill={PLATE.violet} stroke={PLATE.paper} strokeWidth="1" />
    {ACTIVE_STATES.map((state, k) => {
      const angle = k * TAU / 6, reach = HEX.scale * 2 / 3 + 5
      const current = state === frame.first ? PLATE.teal : state === frame.second ? PLATE.olive : undefined
      return <text key={k} x={HEX.cx + reach * Math.cos(angle)} y={HEX.cy - reach * Math.sin(angle) + 4} fontSize="11"
        textAnchor={Math.cos(angle) > 0.3 ? 'start' : Math.cos(angle) < -0.3 ? 'end' : 'middle'}
        fill={current ?? PLATE.muted} fontWeight={current ? 700 : 400}>{stateLabel(state)}</text>
    })}

    <text x="164" y="162" fontWeight="600">θ = {Math.round(degrees)}° · sector {frame.sector}</text>
    <text x="164" y="178" fill={PLATE.teal}>T1 = {fixed(frame.t1)} at {stateLabel(frame.first)}</text>
    <text x="164" y="193" fill={PLATE.olive}>T2 = {fixed(frame.t2)} at {stateLabel(frame.second)}</text>
    <text x="164" y="208" fill={PLATE.violet}>T0 = {fixed(frame.t0)} zero time</text>
    <text x="164" y="222" fill={PLATE.violet} fontSize="11">000 {fixed(frame.t000, 4)} · 111 {fixed(frame.t111, 4)}</text>
    <text x="164" y="240">M = {m.toFixed(3)} · limit {limit.toFixed(3)}</text>
    <text x="164" y="255" fontSize="11" fill={PLATE.muted}>Dashed: linear limit</text>
    <text x="164" y="269" fontSize="11" fill={PLATE.muted}>Shaded: mid-plane cut</text>
  </Plate>
}
