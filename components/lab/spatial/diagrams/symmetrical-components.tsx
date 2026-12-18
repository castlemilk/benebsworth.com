import React from 'react'
import {
  add,
  fixedText,
  magnitude,
  percentText,
  phasorText,
  rotate,
  signedText,
  symState,
  type Complex,
  type SymState,
  type Triple,
} from '../../../../lib/lab/spatial/models/symmetrical-components'
import { PLATE, Plate, type PlateProps } from './plate'

// Phase colours are the ink-on-paper counterparts of the scene's amber, cyan and violet wires.
const PHASE_INK = [PLATE.copper, PLATE.teal, PLATE.violet] as const
// Set colours are the counterparts of the scene's emerald, crimson and slate lanes.
const SET_INK = { positive: PLATE.olive, negative: PLATE.rose, zero: PLATE.muted } as const
type SetName = keyof typeof SET_INK

/** One stroke style per set, shared by the key on the left and the chains on the right. */
const STROKE: Record<SetName, { width: number; opacity: number; dash?: string }> = {
  positive: { width: 4.4, opacity: 0.42 },
  negative: { width: 1.9, opacity: 1 },
  zero: { width: 1.2, opacity: 1, dash: '2.4 1.7' },
}

const FAULT_SHORT = ['a–g fault', 'b–c fault', 'b–c–g fault', 'three-phase fault'] as const
const FAULT_LONG = ['Line-to-ground (a–g)', 'Line-to-line (b–c)', 'Double line-to-ground (b–c–g)', 'Three-phase'] as const

// Tip-to-tail panel: a square whose centre is the origin of the complex plane.
const PANEL = { x: 148, y: 48, size: 154 }
const CX = PANEL.x + PANEL.size / 2
const CY = PANEL.y + PANEL.size / 2
const REACH = 62

// Key column: three stars, one per set.
const KEY_X = 35
const KEY_Y = [74, 126, 178] as const
const KEY_REACH = 18

type Pixel = [number, number]

const fixed = (value: number) => value.toFixed(2)

function Segment({ from, to, color, set, head = true }: { from: Pixel; to: Pixel; color: string; set: SetName; head?: boolean }) {
  const dx = to[0] - from[0]
  const dy = to[1] - from[1]
  const length = Math.hypot(dx, dy)
  if (length < 0.35) return null
  const style = STROKE[set]
  const ux = dx / length
  const uy = dy / length
  const size = Math.min(5.2, length * 0.45)
  const half = size * 0.48
  const base: Pixel = [to[0] - ux * size, to[1] - uy * size]
  const showHead = head && length > 5
  const end = showHead ? base : to
  return (
    <g>
      <path
        d={`M${fixed(from[0])} ${fixed(from[1])}L${fixed(end[0])} ${fixed(end[1])}`}
        stroke={color}
        strokeWidth={style.width}
        strokeOpacity={style.opacity}
        strokeDasharray={style.dash}
        fill="none"
      />
      {showHead && (
        <polygon
          points={`${fixed(to[0])},${fixed(to[1])} ${fixed(base[0] - uy * half)},${fixed(base[1] + ux * half)} ${fixed(base[0] + uy * half)},${fixed(base[1] - ux * half)}`}
          fill={color}
          fillOpacity={set === 'positive' ? 0.62 : 1}
        />
      )}
    </g>
  )
}

function KeyStar({ set, triple, theta, perUnit, index, label, order, value }: {
  set: SetName
  triple: Triple
  theta: number
  perUnit: number
  index: number
  label: string
  order: string
  value: string
}) {
  const cy = KEY_Y[index]
  const tips = triple.map(phasor => rotate(phasor, theta))
  const present = magnitude(triple[0]) * perUnit > 0.6
  return (
    <g>
      <circle cx={KEY_X} cy={cy} r="1.4" fill={PLATE.ink} />
      {present && tips.map((tip, k) => {
        // The zero set's three phasors coincide, so they are fanned 3.2 px apart to stay countable.
        const length = Math.hypot(tip[0], tip[1]) || 1
        const fan = set === 'zero' ? (k - 1) * 3.2 : 0
        const ox = (-tip[1] / length) * fan
        const oy = (tip[0] / length) * fan
        return (
          <Segment
            key={k}
            set={set}
            color={PHASE_INK[k]}
            from={[KEY_X + ox, cy - oy]}
            to={[KEY_X + ox + tip[0] * perUnit, cy - oy - tip[1] * perUnit]}
          />
        )
      })}
      <text x="60" y={cy - 9} fontSize="10.5" fontWeight="600" fill={SET_INK[set]}>{label}</text>
      <text x="60" y={cy + 3.5} fontSize="10.5" fill={PLATE.ink}>{value}</text>
      <text x="60" y={cy + 16} fontSize="10.5" fill={PLATE.muted}>{present ? order : 'absent'}</text>
    </g>
  )
}

function chainPoints(state: SymState, phase: 0 | 1 | 2, theta: number): Complex[] {
  const origin: Complex = [0, 0]
  const first = rotate(state.sets.positive[phase], theta)
  const second = add(first, rotate(state.sets.negative[phase], theta))
  const third = add(second, rotate(state.sets.zero[phase], theta))
  return [origin, first, second, third]
}

/**
 * The phasor picture behind the 3D lanes: the three balanced sets as stars on the left, and on the
 * right the same nine phasors added tip to tail, positive then negative then zero, for each phase.
 * Everything is turned by ωt, so the horizontal shadow of a phasor is its value at the cursor.
 */
export function SymmetricalComponentsDiagram({ params, fraction }: PlateProps) {
  const state = symState({ ratio: params.ratio, fault: params.fault, rf: params.rf, quantity: params.quantity }, fraction)
  const letter = state.quantity === 0 ? 'I' : 'V'
  const noun = state.quantity === 0 ? 'currents' : 'voltages'
  const digits = state.quantity === 0 ? 2 : 3
  const [x0, x1, x2] = state.seq

  const chains = ([0, 1, 2] as const).map(phase => chainPoints(state, phase, state.theta))
  const radius = Math.max(1, ...chains.flat().map(magnitude))
  const perUnit = REACH / radius
  const toPixel = (value: Complex): Pixel => [CX + value[0] * perUnit, CY - value[1] * perUnit]
  const keyPerUnit = state.peakSet > 1e-9 ? KEY_REACH / state.peakSet : 0

  const totals = chains.map(chain => chain[3])
  const vanished = ([0, 1, 2] as const).filter(phase => magnitude(totals[phase]) * perUnit < 1.2)
  const mags = state.phase.map(phasor => fixedText(magnitude(phasor), digits))

  // Where each resultant's letter sits: 9 px beyond its dot, along the phasor.
  const letterSpots = totals.map((total, phase): Pixel | null => {
    if (vanished.includes(phase as 0 | 1 | 2)) return null
    const [x, y] = toPixel(total)
    const length = Math.hypot(x - CX, y - CY)
    return [x + ((x - CX) / length) * 9, y + ((y - CY) / length) * 9 + 3.6]
  })
  // The note naming the phases that sum to zero goes in the first panel corner no letter occupies.
  // The diagram turns with the timeline, so a fixed corner is hit by a letter once per cycle.
  const vanishNote = vanished.length > 0 ? `${vanished.map(phase => 'abc'[phase]).join(' = ')} = 0` : ''
  const noteWidth = vanishNote.length * 6.2
  const corners: { x: number; y: number; anchor: 'start' | 'end' }[] = [
    { x: PANEL.x + 4, y: PANEL.y + 12, anchor: 'start' },
    { x: PANEL.x + PANEL.size - 4, y: PANEL.y + 12, anchor: 'end' },
    { x: PANEL.x + 4, y: PANEL.y + PANEL.size - 5, anchor: 'start' },
    { x: PANEL.x + PANEL.size - 4, y: PANEL.y + PANEL.size - 5, anchor: 'end' },
  ]
  const noteCorner = corners.find(corner => {
    const left = corner.anchor === 'start' ? corner.x : corner.x - noteWidth
    return letterSpots.every(spot => spot === null
      || spot[0] < left - 8 || spot[0] > left + noteWidth + 8 || spot[1] < corner.y - 16 || spot[1] > corner.y + 12)
  }) ?? corners[0]

  const currentLine = state.kind === 0
    ? `|I_a| = ${fixedText(state.phaseCurrents[0])} pu · ${fixedText(state.faultCurrent / state.threePhaseCurrent)} × three-phase`
    : state.kind === 1
      ? `|I_b| = |I_c| = ${fixedText(state.phaseCurrents[1])} pu · ${fixedText(state.faultCurrent / state.threePhaseCurrent)} × three-phase`
      : state.kind === 2
        ? `|I_b| ${fixedText(state.phaseCurrents[1])} · |I_c| ${fixedText(state.phaseCurrents[2])} · earth ${fixedText(state.earthCurrent)} pu`
        : `|I_a| = |I_b| = |I_c| = ${fixedText(state.phaseCurrents[0])} pu`
  const factorLine = `|${letter}₂|/|${letter}₁| = ${percentText(state.negativeFactor)} · |${letter}₀|/|${letter}₁| = ${percentText(state.zeroFactor)}`
  const shadowLine = `drawn at ωt = ${fixedText(state.thetaDeg, 0)}° · a ${signedText(state.instants.total[0], digits)} · b ${signedText(state.instants.total[1], digits)} · c ${signedText(state.instants.total[2], digits)} pu`

  const title = `${FAULT_LONG[state.kind]} fault with X₀/X₁ = ${fixedText(state.ratio)} and R_f = ${fixedText(state.rf)} pu: the ${noun} ${state.quantity === 0 ? 'into the fault' : 'at the fault point'} split into a positive-sequence set of ${phasorText(x1, digits, ' at ')} pu, a negative-sequence set of ${phasorText(x2, digits, ' at ')} pu and a zero-sequence set of ${phasorText(x0, digits, ' at ')} pu, which add tip to tail to phase magnitudes of ${mags[0]}, ${mags[1]} and ${mags[2]} pu. The fault current is ${fixedText(state.faultCurrent)} pu against ${fixedText(state.threePhaseCurrent)} pu for a bolted three-phase fault, the negative-sequence unbalance factor is ${percentText(state.negativeFactor)} and the zero-sequence factor is ${percentText(state.zeroFactor)}. Drawn at ωt = ${fixedText(state.thetaDeg, 0)}°.`

  return (
    <Plate title={title} heading="Three sets, tip to tail">
      <text x="15" y="40" fontSize="10.5" fill={PLATE.muted}>
        {`${FAULT_SHORT[state.kind]} · ${noun} · X₀/X₁ ${fixedText(state.ratio)} · R_f ${fixedText(state.rf)} pu`}
      </text>

      {/* Key: the three balanced sets, each in the stroke it keeps in the sum. */}
      <KeyStar set="positive" index={0} triple={state.sets.positive} theta={state.theta} perUnit={keyPerUnit}
        label="positive" order="order a-b-c" value={phasorText(x1, digits, ' at ')} />
      <KeyStar set="negative" index={1} triple={state.sets.negative} theta={state.theta} perUnit={keyPerUnit}
        label="negative" order="order a-c-b" value={phasorText(x2, digits, ' at ')} />
      <KeyStar set="zero" index={2} triple={state.sets.zero} theta={state.theta} perUnit={keyPerUnit}
        label="zero" order="in step" value={phasorText(x0, digits, ' at ')} />

      {/* Tip-to-tail sum in the complex plane. */}
      <rect x={PANEL.x} y={PANEL.y} width={PANEL.size} height={PANEL.size} fill="none" stroke={PLATE.guide} />
      <path d={`M${PANEL.x} ${CY}H${PANEL.x + PANEL.size}M${CX} ${PANEL.y}V${PANEL.y + PANEL.size}`} stroke={PLATE.guide} strokeWidth="0.8" />
      <circle cx={CX} cy={CY} r={perUnit} fill="none" stroke={PLATE.guide} strokeDasharray="3 2" strokeWidth="1" />
      {/* Both captions sit under the panel, so no rotating letter can land on them. */}
      <text x={PANEL.x} y={PANEL.y + PANEL.size + 12} fontSize="10.5" fill={PLATE.muted}>Re →  Im ↑</text>
      <text x={PANEL.x + PANEL.size} y={PANEL.y + PANEL.size + 12} textAnchor="end" fontSize="10.5" fill={PLATE.muted}>circle: 1 pu</text>

      {chains.map((chain, phase) => {
        const pixels = chain.map(toPixel)
        return (
          <g key={`chain-${phase}`}>
            <Segment set="positive" color={PHASE_INK[phase]} from={pixels[0]} to={pixels[1]} />
            <Segment set="negative" color={PHASE_INK[phase]} from={pixels[1]} to={pixels[2]} />
            <Segment set="zero" color={PHASE_INK[phase]} from={pixels[2]} to={pixels[3]} />
          </g>
        )
      })}

      {/* Resultants: a hairline from the origin and a dot where each chain ends. */}
      {totals.map((total, phase) => {
        const spot = letterSpots[phase]
        if (spot === null) return null
        const [x, y] = toPixel(total)
        const [lx, ly] = spot
        return (
          <g key={`total-${phase}`}>
            <path d={`M${CX} ${CY}L${fixed(x)} ${fixed(y)}`} stroke={PLATE.ink} strokeWidth="0.8" />
            <circle cx={fixed(x)} cy={fixed(y)} r="3.1" fill={PHASE_INK[phase]} stroke={PLATE.paper} strokeWidth="1" />
            <text x={fixed(lx)} y={fixed(ly)} textAnchor="middle" fontSize="10.5" fontWeight="600" fill={PHASE_INK[phase]}>{'abc'[phase]}</text>
          </g>
        )
      })}
      <circle cx={CX} cy={CY} r={vanished.length ? 3.1 : 1.6} fill={PLATE.ink} stroke={PLATE.paper} strokeWidth={vanished.length ? 1 : 0} />
      {vanished.length > 0 && (
        <text x={noteCorner.x} y={noteCorner.y} textAnchor={noteCorner.anchor} fontSize="10.5" fontWeight="600" fill={PLATE.ink}>
          {vanishNote}
        </text>
      )}

      {/* Three-line quantitative footer. */}
      <text x="15" y="234" fontSize="10.8" fontWeight="600" fill={PLATE.copper}>{currentLine}</text>
      <text x="15" y="251" fontSize="10.5" fill={PLATE.rose}>{factorLine}</text>
      <text x="15" y="268" fontSize="10.5" fill={PLATE.ink}>{shadowLine}</text>
    </Plate>
  )
}
