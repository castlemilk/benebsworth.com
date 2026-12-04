import React from 'react'
import {
  boundaryCrossings, boundaryStations, buckleTurn, liftEndpoint, liftFarPoint, liftRadius, sectionPoint,
} from '../../../../lib/lab/spatial/models/belt-trick'
import { PLATE, Plate, plotPoints, type PlateProps } from './plate'

const CX = 104, CY = 152, RADIUS = 84
const IX = 258, IY = 116, INSET = 36
const SAMPLES = 160
const clamp01 = (value: number) => Math.min(1, Math.max(0, value))
const signed = (value: number, digits = 3) => Math.abs(value) < 0.5 * 10 ** -digits ? (0).toFixed(digits) : `${value < 0 ? '−' : '+'}${Math.abs(value).toFixed(digits)}`
const toPlate = ([p, r]: [number, number]): [number, number] => [CX + p / Math.PI * RADIUS, CY - r / Math.PI * RADIUS]

/** The path in the section, cut wherever it jumps between antipodal boundary points. */
function sectionPieces(s: number, turns: number): [number, number][][] {
  const cuts = boundaryStations(s, turns)
  const edges = [0, ...cuts, 1]
  return edges.slice(0, -1).map((from, i) => {
    const to = edges[i + 1], inset = 1e-6
    return Array.from({ length: SAMPLES + 1 }, (_, j) => {
      const t = from + (to - from) * j / SAMPLES
      return toPlate(sectionPoint(s, Math.min(to - (i < cuts.length ? inset : 0), Math.max(from + (i > 0 ? inset : 0), t)), turns))
    })
  })
}

export function BeltTrickDiagram({ params, fraction }: PlateProps) {
  const turns = params.turns === 1 ? 1 : 2
  const s = clamp01(fraction), station = clamp01(params.station ?? 0.5)
  const crossings = boundaryCrossings(s, turns)
  const end = liftEndpoint(s, turns)
  const pieces = sectionPieces(s, turns)
  const exits = boundaryStations(s, turns).map(t => [toPlate(sectionPoint(s, t - 1e-6, turns)), toPlate(sectionPoint(s, t + 1e-6, turns))])
  const marker = toPlate(sectionPoint(s, station, turns))
  const tail = toPlate(sectionPoint(s, 1, turns))
  const far: [number, number] = [IX + Math.sin(Math.PI * s) * INSET, IY - liftFarPoint(s) * INSET]
  const buckleDeg = buckleTurn(s, turns) * 180 / Math.PI
  const parity = crossings.closed ? (crossings.count % 2 ? 'odd' : 'even') : 'open'
  const title = turns === 2
    ? `At s = ${s.toFixed(2)} the two-turn loop of belt frames crosses the boundary of the rotation ball ${crossings.count} times (even) and its lift closes at +1 on a circle of radius ${liftRadius(s).toFixed(3)}.`
    : `At s = ${s.toFixed(2)} the one-turn path of belt frames crosses the boundary of the rotation ball ${crossings.count} time${crossings.count === 1 ? '' : 's'} (${parity}), its lift ends at w = ${signed(end[0])} and the buckle has turned ${buckleDeg.toFixed(1)} degrees.`
  return <Plate title={title} heading="Loop of belt frames">
    <text x="15" y="45">Rotation ball: radius π, antipodes glued</text>
    <path d={`M${CX - RADIUS} ${CY}h${2 * RADIUS} M${CX} ${CY - RADIUS}v${2 * RADIUS}`} stroke={PLATE.guide} />
    {turns === 2 && [0, 0.25, 0.75].filter(ghost => Math.abs(ghost - s) > 0.04).flatMap(ghost =>
      sectionPieces(ghost, turns).map((piece, i) => <polyline key={`${ghost}-${i}`} points={plotPoints(piece)} fill="none" stroke={PLATE.guide} strokeWidth="1.2" strokeDasharray="3 3" />))}
    <circle cx={CX} cy={CY} r={RADIUS} fill="none" stroke={PLATE.ink} strokeWidth="1.5" />
    {pieces.map((piece, i) => <polyline key={i} points={plotPoints(piece)} fill="none" stroke={PLATE.teal} strokeWidth="2.6" strokeLinejoin="round" />)}
    {exits.map(([out, back], i) => <g key={i}>
      <path d={`M${out[0].toFixed(2)} ${out[1].toFixed(2)}L${back[0].toFixed(2)} ${back[1].toFixed(2)}`} stroke={PLATE.copper} strokeDasharray="2 4" />
      <circle cx={out[0]} cy={out[1]} r="4.5" fill={PLATE.copper} />
      <circle cx={back[0]} cy={back[1]} r="4.5" fill={PLATE.paper} stroke={PLATE.copper} strokeWidth="2" />
    </g>)}
    {crossings.grazing && turns === 2 && <circle cx={CX} cy={CY - RADIUS} r="4.5" fill={PLATE.paper} stroke={PLATE.copper} strokeWidth="2" />}
    {!crossings.closed && <rect x={tail[0] - 4.5} y={tail[1] - 4.5} width="9" height="9" fill={PLATE.copper} />}
    <circle cx={CX} cy={CY} r="3.5" fill={PLATE.ink} />
    <circle cx={marker[0]} cy={marker[1]} r="5" fill={PLATE.violet} stroke={PLATE.paper} strokeWidth="1.5" />
    <text x={CX + 6} y={CY + 15} fontSize="11" stroke={PLATE.paper} strokeWidth="3" paintOrder="stroke">identity</text>
    <text x="15" y="250" fontSize="11" fill={PLATE.muted}>Across: axis in the belt plane · up: belt normal y</text>
    <text x={CX + 8} y={CY - RADIUS - 6} fontSize="11" fill={PLATE.muted}>180° about y</text>

    <text x={IX} y="66" textAnchor="middle" fontSize="11">Lift on the 3-sphere</text>
    <circle cx={IX} cy={IY} r={INSET} fill="none" stroke={PLATE.ink} />
    <path d={`M${IX - INSET - 5} ${IY}h${2 * INSET + 10}`} stroke={PLATE.copper} strokeDasharray="2 4" />
    <path d={`M${IX} ${IY - INSET}L${far[0].toFixed(2)} ${far[1].toFixed(2)}`} stroke={PLATE.teal} strokeWidth="2.6" strokeLinecap="round" />
    <circle cx={IX} cy={IY - INSET} r="3.5" fill={PLATE.ink} />
    <circle cx={IX} cy={IY + INSET} r="3" fill={PLATE.paper} stroke={PLATE.ink} />
    {turns === 1 && <rect x={far[0] - 4} y={far[1] - 4} width="8" height="8" fill={PLATE.copper} />}
    <text x={IX + 7} y={IY - INSET - 2} fontSize="11">+1</text>
    <text x={IX + 7} y={IY + INSET + 10} fontSize="11">−1</text>

    <text x="204" y="184" fontSize="11" fill={PLATE.copper}>{crossings.count} crossing{crossings.count === 1 ? '' : 's'} · {parity}</text>
    <text x="204" y="200" fontSize="11" fill={PLATE.teal}>{turns === 2 ? 'lift closes at +1' : `lift ends w = ${signed(end[0], 2)}`}</text>
    <text x="204" y="216" fontSize="11" fill={PLATE.teal}>{turns === 2 ? `radius ${liftRadius(s).toFixed(3)}` : `buckle ${buckleDeg.toFixed(1)}°`}</text>
    <text x="204" y="232" fontSize="11" fill={PLATE.violet}>● rung at {station.toFixed(2)}</text>
    <text x="15" y="268">{turns === 2 ? 'Two turns' : 'One turn'} · homotopy s = {s.toFixed(2)}{crossings.grazing && turns === 2 ? ' · grazing' : ''}</text>
  </Plate>
}
