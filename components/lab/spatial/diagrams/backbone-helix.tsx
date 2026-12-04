import React from 'react'
import {
  BACKBONE, CONFORMATIONS, helix, residuesPerTurnContours, ringLines, riseContours, twofoldLine, windingTorsions,
} from '../../../../lib/lab/spatial/models/backbone-helix'
import { Plate, PLATE, plotPoints, type PlateProps } from './plate'

const LEFT = 46, TOP = 34, SIZE = 180
const px = (phi: number) => LEFT + (phi + 180) / 360 * SIZE
const py = (psi: number) => TOP + SIZE - (psi + 180) / 360 * SIZE
const at = ([phi, psi]: [number, number]): [number, number] => [px(phi), py(psi)]
const path = (points: [number, number][]) => plotPoints(points.map(at))

const TURN_LEVELS = [3, 3.6, 4.4]
const RISE_LEVELS = [1.5, 2.5, 3.5]
const MINUS = '−'
const signed = (value: number, digits = 0) => `${value < 0 ? MINUS : ''}${Math.abs(value).toFixed(digits)}`

type Backdrop = {
  rightHanded: string[]
  leftHanded: string[]
  twofold: string[]
  turns: { level: number; lines: string[]; labelAt?: number }[]
  rises: { level: number; lines: string[]; labelAt?: number }[]
}
const backdrops = new Map<number, Backdrop>()

const near = (point: [number, number], phi: number, psi: number) => Math.hypot(point[0] - phi, point[1] - psi) < 8
/** Order a polyline so that it starts near the given corner or edge point. */
const startingAt = (line: [number, number][], phi: number, psi: number) => near(line[0], phi, psi) ? line : [...line].reverse()

/**
 * Everything on the map that depends only on the backbone angle τ: the two handedness bands, the
 * lines of constant residues per turn and the arcs of constant rise. Built once per τ.
 */
function backdrop(tau: number): Backdrop {
  const cached = backdrops.get(tau)
  if (cached) return cached
  const twofold = twofoldLine(tau)
  const rings = ringLines(tau)
  const diagonal = twofold.find(line => line.length > 20)
  const lowerRing = rings.find(line => near(line[0], -180, 0) || near(line[0], 0, -180))
  const upperRing = rings.find(line => near(line[0], 180, 0) || near(line[0], 0, 180))
  const rightHanded: string[] = [], leftHanded: string[] = []
  if (diagonal && lowerRing && upperRing) {
    const down = startingAt(diagonal, -180, 180)
    // Right-handed: between the n = 2 diagonal and the lower ring curve, plus the far corner beyond the upper one.
    rightHanded.push(path([...down, ...startingAt(lowerRing, 0, -180)]), path([...upperRing, [180, 180]]))
    leftHanded.push(path([...down, ...startingAt(upperRing, 180, 0)]), path([...lowerRing, [-180, -180]]))
  }
  const onEdge = (lines: [number, number][][], edge: number) => lines.flatMap(line => [line[0], line[line.length - 1]]).find(point => Math.abs(point[0] - edge) < 0.01)?.[1]
  const built: Backdrop = {
    rightHanded, leftHanded,
    twofold: twofold.map(path),
    turns: TURN_LEVELS.map(level => {
      const contours = residuesPerTurnContours(level, tau)
      // Label each line where its right-handed copy meets the left edge of the map.
      return { level, lines: contours.map(contour => path(contour.points)), labelAt: onEdge(contours.filter(contour => contour.hand > 0 && contour.points.length > 60).map(contour => contour.points), -180) }
    }),
    rises: RISE_LEVELS.map(level => {
      const arcs = riseContours(level, tau)
      // Label each arc where a left-handed copy meets the right edge.
      return { level, lines: arcs.map(path), labelAt: onEdge(arcs.filter(arc => [arc[0], arc[arc.length - 1]].some(point => point[0] > 179.99 && point[1] < 0)), 180) }
    }),
  }
  if (backdrops.size >= 6) backdrops.delete(backdrops.keys().next().value as number)
  backdrops.set(tau, built)
  return built
}

const MARKS: { key: keyof typeof CONFORMATIONS; text: string; dx: number; dy: number; anchor: 'start' | 'end' }[] = [
  { key: 'alpha', text: 'α', dx: -6, dy: 4, anchor: 'end' },
  { key: 'three10', text: '3₁₀', dx: 5, dy: -2, anchor: 'start' },
  { key: 'pi', text: 'π', dx: 5, dy: 9, anchor: 'start' },
  { key: 'beta', text: 'β', dx: -2, dy: 15, anchor: 'end' },
  { key: 'ppII', text: 'PPII', dx: 5, dy: -4, anchor: 'start' },
]

/**
 * Which (φ, ψ) pairs wind which helix. Solid lines join conformations with the same number of
 * residues per turn, dotted arcs those with the same rise, and the two tinted bands are the two
 * hands. The marker is the conformation drawn in the 3D scene at the current frame.
 */
export function BackboneHelixDiagram({ params, fraction }: PlateProps) {
  const tau = params.tau ?? BACKBONE.nCaC
  const now = windingTorsions(params.phi, params.psi, fraction)
  const h = helix(now.phi, now.psi, { ...BACKBONE, nCaC: tau })
  const map = backdrop(tau)
  const turns = Math.abs(h.residuesPerTurn)
  const twofold = Math.abs(turns - 2) < 0.005
  const hand = twofold ? 'twofold' : h.hand > 0 ? 'right-handed' : h.hand < 0 ? 'left-handed' : 'closed ring'
  const sentence = twofold
    ? `At φ = ${signed(now.phi)}°, ψ = ${signed(now.psi)}° the chain is a flat twofold ribbon: 2.00 residues per turn, rising ${h.rise.toFixed(2)} Å per residue.`
    : `At φ = ${signed(now.phi)}°, ψ = ${signed(now.psi)}° the chain winds a ${hand} helix with ${turns.toFixed(2)} residues per turn, rising ${h.rise.toFixed(2)} Å per residue (pitch ${h.pitch.toFixed(2)} Å).`
  const marker = at([now.phi, now.psi])
  const halo = { stroke: PLATE.paper, strokeWidth: 3, paintOrder: 'stroke' as const }
  return <Plate title={sentence} heading="One helix per (φ, ψ)">
    <svg x={LEFT} y={TOP} width={SIZE} height={SIZE} viewBox={`${LEFT} ${TOP} ${SIZE} ${SIZE}`} overflow="hidden">
      <rect x={LEFT} y={TOP} width={SIZE} height={SIZE} fill={PLATE.paper} />
      {map.rightHanded.map((points, i) => <polygon key={`r${i}`} points={points} fill={PLATE.teal} opacity="0.13" />)}
      {map.leftHanded.map((points, i) => <polygon key={`l${i}`} points={points} fill={PLATE.copper} opacity="0.13" />)}
      {map.rises.flatMap(rise => rise.lines.map((points, i) => <polyline key={`d${rise.level}-${i}`} points={points} fill="none" stroke={PLATE.muted} strokeWidth="1" strokeDasharray="1.5 3" />))}
      {map.turns.flatMap(turn => turn.lines.map((points, i) => <polyline key={`n${turn.level}-${i}`} points={points} fill="none" stroke={PLATE.ink} strokeWidth="1" />))}
      {map.twofold.map((points, i) => <polyline key={`t${i}`} points={points} fill="none" stroke={PLATE.ink} strokeWidth="2.2" />)}
      <text transform={`translate(${px(28)} ${py(-118)}) rotate(45)`} textAnchor="middle" fontSize="11" fill={PLATE.teal} {...halo}>right-handed</text>
      <text transform={`translate(${px(118)} ${py(-28)}) rotate(45)`} textAnchor="middle" fontSize="11" fill={PLATE.copper} {...halo}>left-handed</text>
      <text transform={`translate(${px(131)} ${py(-131)}) rotate(45)`} textAnchor="middle" fontSize="11" dy="-5" {...halo}>n = 2</text>
    </svg>
    <rect x={LEFT} y={TOP} width={SIZE} height={SIZE} fill="none" stroke={PLATE.ink} />
    {[-180, 0, 180].map(tick => <g key={tick} fontSize="11" fill={PLATE.muted}>
      <text x={px(tick)} y={TOP + SIZE + 13} textAnchor={tick < 0 ? 'start' : tick > 0 ? 'end' : 'middle'}>{signed(tick)}</text>
      {!(tick === 0 && map.turns.some(turn => turn.labelAt !== undefined && Math.abs(turn.labelAt) < 24)) &&
        <text x={LEFT - 4} y={py(tick) + (tick > 0 ? 9 : tick < 0 ? 0 : 4)} textAnchor="end">{signed(tick)}</text>}
    </g>)}
    <text x={LEFT + SIZE / 2} y={TOP + SIZE + 27} textAnchor="middle">φ (°)</text>
    <text transform={`translate(11 ${py(-90)}) rotate(-90)`} textAnchor="middle">ψ (°)</text>
    {map.turns.map(turn => turn.labelAt !== undefined && <text key={turn.level} x={LEFT - 4} y={py(turn.labelAt) + 4} textAnchor="end" fontSize="11">n {turn.level}</text>)}
    {map.rises.map(rise => rise.labelAt !== undefined && <text key={rise.level} x={LEFT + SIZE + 4} y={py(rise.labelAt) + 4} fontSize="11" fill={PLATE.muted}>{rise.level} Å</text>)}
    {MARKS.map(mark => {
      const c = CONFORMATIONS[mark.key], [cx, cy] = at([c.phi, c.psi])
      return <g key={mark.key}>
        <circle cx={cx} cy={cy} r="2.2" fill={PLATE.ink} />
        <text x={cx + mark.dx} y={cy + mark.dy} textAnchor={mark.anchor} fontSize="11" {...halo}>{mark.text}</text>
      </g>
    })}
    <path d={`M${px(now.phi0)} ${py(now.psi0)}L${px(params.phi)} ${py(params.psi)}`} stroke={PLATE.violet} strokeWidth="1.4" strokeDasharray="4 3" fill="none" />
    <circle cx={px(now.phi0)} cy={py(now.psi0)} r="2.6" fill={PLATE.violet} />
    <circle cx={px(params.phi)} cy={py(params.psi)} r="5" fill="none" stroke={PLATE.violet} strokeWidth="1.2" />
    <circle cx={marker[0]} cy={marker[1]} r="5" fill={PLATE.violet} stroke={PLATE.paper} strokeWidth="1.6" />
    <g fontSize="12">
      <text x="233" y="47" fill={PLATE.violet} fontWeight="600">This frame</text>
      <text x="233" y="61">φ {signed(now.phi)}°</text>
      <text x="233" y="74">ψ {signed(now.psi)}°</text>
      <text x="233" y="89" fontWeight="600">n {turns.toFixed(2)}</text>
      <text x="233" y="102" fill={h.hand > 0 && !twofold ? PLATE.teal : h.hand < 0 && !twofold ? PLATE.copper : PLATE.ink}>{hand}</text>
      <text x="233" y="115">rise {h.rise.toFixed(2)} Å</text>
      <text x="233" y="128">pitch {h.pitch.toFixed(2)} Å</text>
    </g>
    <text x="15" y="256" fontSize="11">Solid lines · equal residues per turn n</text>
    <text x="15" y="270" fontSize="11" fill={PLATE.muted}>Dotted arcs · equal rise per residue</text>
  </Plate>
}
