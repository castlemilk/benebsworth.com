import React from 'react'
import { bestAspect, elasticEnergy, frameAt, shapeBending, shapeWrithe } from '../../../../lib/lab/spatial/models/supercoiling'
import { PLATE, Plate, plotPoints, type PlateProps } from './plate'

const signed = (value: number, digits = 3) => `${value < 0 ? '−' : value > 0 ? '+' : ''}${Math.abs(value).toFixed(digits)}`

type CurveSample = { nodes: number; bending: number; twisting: number; total: number }
let lastCurves: { key: string; samples: CurveSample[] } | undefined

/** The three energy curves depend on the controls alone, so they are computed once per setting, not once per frame. */
function curves(deltaLk: number, stiffness: number, aspectCap: number, endNodes: number): CurveSample[] {
  const key = `${deltaLk}|${stiffness}|${aspectCap}|${endNodes}`
  if (lastCurves?.key === key) return lastCurves.samples
  const samples = Array.from({ length: 61 }, (_, i) => {
    const nodes = endNodes * i / 60
    const aspect = bestAspect(nodes, deltaLk, stiffness, aspectCap)
    const bending = shapeBending(nodes, aspect), writhe = shapeWrithe(nodes, aspect)
    return { nodes, bending, twisting: stiffness * (Math.abs(deltaLk) + writhe) ** 2, total: elasticEnergy(bending, writhe, -Math.abs(deltaLk), stiffness) }
  })
  lastCurves = { key, samples }
  return samples
}

/**
 * Which shape does the elastic energy pick? Bending, twisting and total energy against the number of
 * nodes at fixed ΔLk, with the minimum and the current frame marked, above a waterfall that splits ΔLk
 * into writhe and excess twist at the cursor.
 */
export function SupercoilingDiagram({ params: { deltaLk, stiffness, aspectCap }, fraction }: PlateProps) {
  const { state, landscape, endNodes } = frameAt(deltaLk, stiffness, aspectCap, fraction)
  const sign = deltaLk > 0 ? -1 : 1
  const samples = curves(deltaLk, stiffness, aspectCap, endNodes)
  const left = 44, right = 306, top = 58, bottom = 150
  const peak = Math.max(...samples.map(s => s.total), 2)
  const ceiling = peak <= 5 ? Math.ceil(peak) : peak <= 20 ? 5 * Math.ceil(peak / 5) : 20 * Math.ceil(peak / 20)
  const x = (nodes: number) => left + (right - left) * nodes / endNodes
  const y = (energy: number) => bottom - (bottom - top) * Math.min(energy, ceiling) / ceiling
  const curve = (key: 'bending' | 'twisting' | 'total') => plotPoints(samples.map(s => [x(s.nodes), y(s[key])]))
  const twisting = stiffness * state.twist ** 2
  const ticks = [0, 0.25, 0.5, 0.75, 1].map(u => u * endNodes)

  // Waterfall: writhe from 0, then excess twist from there, landing on ΔLk.
  const reach = Math.max(1, Math.abs(deltaLk), Math.abs(state.writhe)) * 1.08
  const zero = deltaLk === 0 ? 175 : deltaLk < 0 ? 292 : 58
  const span = deltaLk === 0 ? 117 : 234
  const bar = (value: number) => zero + span * value / reach
  const rect = (from: number, to: number, yy: number, fill: string) =>
    <rect x={Math.min(bar(from), bar(to))} y={yy} width={Math.max(1.5, Math.abs(bar(to) - bar(from)))} height="9" fill={fill} />
  const flat = landscape.nodes === 0
  const title = `With ΔLk = ${signed(deltaLk, 0)} and C/A = ${stiffness.toFixed(2)}, the frame at ${state.nodes.toFixed(2)} nodes has writhe ${signed(state.writhe)} and excess twist ${signed(state.twist)}, sum ${signed(state.writhe + state.twist)}; elastic energy ${state.energy.toFixed(2)} E₀ against ${landscape.flatEnergy.toFixed(2)} E₀ for the flat ring. ${flat ? 'The flat ring is the energy minimum.' : `The energy minimum is at ${landscape.nodes.toFixed(2)} nodes.`}`

  return <Plate title={title} heading="Which shape wins?">
    <text x="15" y="43" fill={PLATE.muted}>Energy in E₀ = 2π²A/L · ΔLk = {signed(deltaLk, 0)} · C/A = {stiffness.toFixed(2)}</text>
    {[0, ceiling / 2, ceiling].map(v => <g key={v}><path d={`M${left} ${y(v)}H${right}`} stroke={PLATE.guide} strokeWidth={v === 0 ? 1 : 0.5} /><text x={left - 5} y={y(v) + 4} textAnchor="end" fontSize="11">{v}</text></g>)}
    {ticks.map(v => <text key={v} x={x(v)} y={bottom + 13} textAnchor="middle" fontSize="11">{Number(v.toFixed(1))}</text>)}
    <text x={right} y={bottom + 26} textAnchor="end" fontSize="11" fill={PLATE.muted}>nodes n (half-turns of the limbs)</text>
    <svg x={left} y={top - 4} width={right - left + 2} height={bottom - top + 8} viewBox={`${left} ${top - 4} ${right - left + 2} ${bottom - top + 8}`} overflow="hidden">
      <polyline points={curve('twisting')} fill="none" stroke={PLATE.copper} strokeWidth="1.8" />
      <polyline points={curve('bending')} fill="none" stroke={PLATE.teal} strokeWidth="1.8" />
      <polyline points={curve('total')} fill="none" stroke={PLATE.ink} strokeWidth="2.6" />
    </svg>
    <path d={`M${x(landscape.nodes)} ${y(landscape.energy) - 9}v18`} stroke={PLATE.violet} strokeWidth="2" />
    <path d={`M${x(state.nodes)} ${top}V${bottom}`} stroke={PLATE.ink} strokeWidth="0.8" strokeDasharray="3 3" />
    <circle cx={x(state.nodes)} cy={y(state.energy)} r="4.5" fill={PLATE.ink} stroke={PLATE.paper} strokeWidth="1.5" />
    <text x="15" y={bottom + 26} fontSize="11" fill={PLATE.violet}>{flat ? 'min: flat ring' : `min at n = ${landscape.nodes.toFixed(2)}`}</text>
    <text x="15" y="194" fontSize="11.5"><tspan fontWeight="600">total {state.energy.toFixed(2)}</tspan><tspan dx="4" fill={PLATE.teal}>= bend {state.bending.toFixed(2)}</tspan><tspan dx="4" fill={PLATE.copper}>+ twist {twisting.toFixed(2)}</tspan></text>
    <path d={`M${bar(0)} 203v36 M${bar(sign * -Math.abs(deltaLk))} 203v36`} stroke={PLATE.ink} strokeWidth="0.8" />
    {rect(0, state.writhe, 208, PLATE.teal)}
    {rect(state.writhe, state.writhe + state.twist, 223, PLATE.copper)}
    <text x={bar(0)} y="250" textAnchor={deltaLk > 0 ? 'start' : deltaLk < 0 ? 'end' : 'middle'} fontSize="11">0</text>
    {deltaLk !== 0 && <text x={bar(deltaLk)} y="250" textAnchor={deltaLk > 0 ? 'end' : 'start'} fontSize="11">ΔLk = {signed(deltaLk, 0)}</text>}
    <text x="15" y="268" fontSize="11.5"><tspan fill={PLATE.teal}>Wr {signed(state.writhe)}</tspan><tspan dx="4" fill={PLATE.copper}>+ ΔTw {signed(state.twist)}</tspan><tspan dx="4" fontWeight="600">= {signed(state.writhe + state.twist)}</tspan></text>
  </Plate>
}
