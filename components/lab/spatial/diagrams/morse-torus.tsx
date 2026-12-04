import React from 'react'
import { radians, reebCrossings, reebGraph, sublevelTopology, waterLevel, type ReebNode } from '../../../../lib/lab/spatial/models/morse-torus'
import { PLATE, Plate, plotPoints, type PlateProps } from './plate'

/** Height axis: ±1.8 R drawn to one fixed scale, so a change of tilt visibly stretches the graph. */
const MID = 150, SCALE = 47, SPAN = 1.8
const AXIS = 30, GRAPH = 80, LABELS = 114, PANEL = 214
const Y = (h: number) => MID - SCALE * h
const signed = (value: number, digits = 2) => {
  const rounded = Number(value.toFixed(digits))
  return `${rounded > 0 ? '+' : rounded < 0 ? '−' : ''}${Math.abs(rounded).toFixed(digits)}`
}
const NODE_LABEL: Record<ReebNode['kind'], string> = {
  minimum: 'min', saddle: 'saddle', maximum: 'max', 'two saddles': '2 saddles', 'minimum circle': 'min circle', 'maximum circle': 'max circle',
}
const SHORT_STAGE = { nothing: 'nothing yet', disc: 'disc', cylinder: 'cylinder', 'torus minus a disc': 'torus − disc', torus: 'whole torus' } as const
const REGIME_NOTE = {
  steep: 'Between the saddles: one loop round each leg',
  shallow: 'Between the saddles: an outer and an inner shore',
  tie: 'Saddles level at 0: the loop has closed up',
  flat: 'Degenerate: two critical circles and no tails',
} as const

/** Keep neighbouring labels at least `gap` apart by pushing close pairs away from their midpoint. */
function spread(positions: number[], gap: number) {
  const out = [...positions]
  for (let pass = 0; pass < 12; pass++) for (let i = 0; i + 1 < out.length; i++) {
    const overlap = gap - (out[i + 1] - out[i])
    if (overlap > 0) { out[i] -= overlap / 2; out[i + 1] += overlap / 2 }
  }
  return out
}

/** The Reeb graph of the height function, to scale, with the water level drawn across it. */
export function MorseTorusDiagram({ params: { tilt, ratio }, fraction }: PlateProps) {
  const alpha = radians(tilt)
  const level = waterLevel(fraction, alpha, ratio)
  const graph = reebGraph(alpha, ratio)
  const stage = sublevelTopology(level, alpha, ratio)
  const loops = reebCrossings(graph, level)
  const yLevel = Y(level)

  // The doubled edge is the loop. Draw its two branches as mirror-image bulges.
  const doubled = graph.edges.find(([a, b], n) => graph.edges.findIndex(([c, d]) => c === a && d === b) !== n)
  const low = doubled ? graph.nodes[doubled[0]].value : 0, high = doubled ? graph.nodes[doubled[1]].value : 0
  const width = Math.min(26, 0.5 * SCALE * (high - low))
  const bulge = (h: number) => width * Math.sin(Math.PI * (h - low) / (high - low))
  const branch = (side: 1 | -1) => plotPoints(Array.from({ length: 33 }, (_, n): [number, number] => {
    const h = low + (high - low) * n / 32
    return [GRAPH + side * bulge(h), Y(h)]
  }))
  const tails = graph.edges.filter(([a, b]) => !doubled || a !== doubled[0] || b !== doubled[1])
  const edges = (stroke: string, strokeWidth: number) => <g fill="none" stroke={stroke} strokeWidth={strokeWidth} strokeLinecap="round">
    {tails.map(([a, b]) => <path key={`${a}-${b}`} d={`M${GRAPH} ${Y(graph.nodes[a].value).toFixed(2)}V${Y(graph.nodes[b].value).toFixed(2)}`} />)}
    {doubled && <polyline points={branch(-1)} />}
    {doubled && <polyline points={branch(1)} />}
  </g>
  const crossings = loops === 2 ? [GRAPH - bulge(level), GRAPH + bulge(level)] : loops === 1 ? [GRAPH] : []

  const order = graph.nodes.map((node, n) => ({ node, n })).sort((a, b) => b.node.value - a.node.value)
  const labelY = spread(order.map(({ node }) => Y(node.value)), 13)
  const [b0, b1, b2] = stage.betti
  const title = `${graph.regime === 'flat' ? 'Flat torus, degenerate: at' : `At tilt ${tilt}° and`} water level ${signed(level)} R the flooded part is ${stage.name === 'nothing' ? 'empty' : `a ${stage.name}`} with Betti numbers (${b0}, ${b1}, ${b2}) and Euler characteristic ${signed(stage.euler, 0)}, bounded by ${loops} shoreline ${loops === 1 ? 'loop' : 'loops'}.`

  return <Plate title={title} heading="Reeb graph of the height">
    <text x="15" y="43" fill={PLATE.muted}>Each point is one shoreline loop at that height</text>

    <path d={`M${AXIS} ${Y(SPAN)}V${Y(-SPAN)}`} stroke={PLATE.guide} />
    <text x={AXIS} y={Y(SPAN) - 7} textAnchor="middle" fontSize="11" fill={PLATE.muted}>h / R</text>
    {[-1, 0, 1].map(h => <g key={h}>
      <path d={`M${AXIS - 4} ${Y(h)}h4`} stroke={PLATE.muted} />
      <text x={AXIS - 7} y={Y(h) + 4} textAnchor="end" fontSize="11" fill={PLATE.muted}>{h === 0 ? '0' : signed(h, 0)}</text>
    </g>)}

    {edges(PLATE.ink, 1.5)}
    <svg x="0" y={yLevel.toFixed(2)} width="320" height={(278 - yLevel).toFixed(2)} viewBox={`0 ${yLevel.toFixed(2)} 320 ${(278 - yLevel).toFixed(2)}`} overflow="hidden">
      {edges(PLATE.blue, 4)}
    </svg>

    {order.map(({ node, n }, k) => {
      const y = Y(node.value), circle = node.kind.endsWith('circle'), saddle = node.kind.includes('saddle')
      const colour = saddle ? PLATE.copper : PLATE.ink
      return <g key={n}>
        <path d={`M${GRAPH + 7} ${y.toFixed(2)}L${LABELS - 4} ${(labelY[k] - 4).toFixed(2)}`} stroke={PLATE.guide} />
        {circle ? <circle cx={GRAPH} cy={y} r="4.5" fill={PLATE.paper} stroke={PLATE.ink} strokeWidth="2" /> : <circle cx={GRAPH} cy={y} r={saddle ? 4.5 : 4} fill={colour} />}
        <text x={LABELS} y={labelY[k].toFixed(2)} fontSize="11.5" fill={colour}>{NODE_LABEL[node.kind]} {signed(node.value)}</text>
      </g>
    })}

    <path d={`M${AXIS} ${yLevel.toFixed(2)}H${LABELS - 6}`} stroke={PLATE.blue} strokeWidth="1.5" />
    <path d={`M${AXIS - 7} ${(yLevel - 4.5).toFixed(2)}l7 4.5l-7 4.5z`} fill={PLATE.blue} />
    {crossings.map((x, n) => <circle key={n} cx={x.toFixed(2)} cy={yLevel.toFixed(2)} r="4.2" fill={PLATE.blue} stroke={PLATE.paper} strokeWidth="1.5" />)}

    {['Water level', 'Flooded part', 'Betti (b₀, b₁, b₂)', 'Euler number χ', 'Shoreline loops'].map((label, n) =>
      <text key={label} x={PANEL} y={68 + 35 * n} fontSize="11" fill={PLATE.muted}>{label}</text>)}
    {[`c = ${signed(level)} R`, SHORT_STAGE[stage.name], `(${b0}, ${b1}, ${b2})`, signed(stage.euler, 0), String(loops)].map((value, n) =>
      <text key={n} x={PANEL} y={84 + 35 * n} fontSize="13.5" fontWeight="600" fill={n === 0 ? PLATE.blue : PLATE.ink}>{value}</text>)}

    <text x="15" y="256">{REGIME_NOTE[graph.regime]}</text>
    <text x="15" y="272" fill={PLATE.muted}>{graph.regime === 'flat' ? 'Each circle has χ = 0, so the count is still 0' : 'Index count 1 − 2 + 1 = 0, the χ of a torus'}</text>
  </Plate>
}
