import React from 'react'
import {
  angleSweep, costAtRadiusRatio, dyeTime, dyeTipAdvance, forkState,
} from '../../../../lib/lab/spatial/models/murray-branching'
import { PLATE, Plate, plotPoints, type PlateProps } from './plate'

const degrees = (radians: number) => (radians * 180) / Math.PI
const signedPercent = (fraction: number, digits = 2) => {
  const value = 100 * fraction
  const text = Math.abs(value).toFixed(digits)
  return `${value < 0 && Number(text) !== 0 ? '−' : '+'}${text} %`
}
/** Same bands as the scene: olive for the parent's shear, copper for too narrow, teal for too wide. */
const bandColor = (shear: number) => shear > 1.005 ? PLATE.copper : shear < 0.995 ? PLATE.teal : PLATE.olive

/**
 * Three graphs the scene cannot draw. Left: the two running costs of one vessel against its radius,
 * with their sum and its minimum, and each daughter marked where the radius rule puts it. Right:
 * the three dye fronts with every length divided by that vessel's own radius, which coincide only
 * when the wall shear is uniform. Below: the cost of the whole fork against the angle between the
 * daughters as the junction slides along the parent's axis.
 */
export function MurrayBranchingDiagram({ params, fraction }: PlateProps) {
  const split = params.split / 100
  const fork = forkState({ split, exponent: params.exponent, offset: params.offset })
  const time = dyeTime(fraction)
  const share = Math.round(params.split)

  // Panel A: cost per unit length against radius over optimum.
  const a = { left: 30, right: 190, top: 62, bottom: 140, x0: 0.65, x1: 1.45, y1: 2 }
  const ax = (x: number) => a.left + ((a.right - a.left) * (x - a.x0)) / (a.x1 - a.x0)
  const ay = (y: number) => a.bottom - ((a.bottom - a.top) * Math.min(a.y1, Math.max(0, y))) / a.y1
  const xs = Array.from({ length: 81 }, (_, i) => a.x0 + ((a.x1 - a.x0) * i) / 80)
  const curve = (pick: (cost: ReturnType<typeof costAtRadiusRatio>) => number) =>
    plotPoints(xs.filter(x => pick(costAtRadiusRatio(x)) <= a.y1).map(x => [ax(x), ay(pick(costAtRadiusRatio(x)))]))
  const marks = [0, 1].map(i => {
    const x = fork.radiusOverOptimum[i]
    return { x, y: costAtRadiusRatio(x).total, color: bandColor(fork.shear[i]), excess: fork.lengthExcess[i] }
  })
  const offOptimum = marks.some(mark => Math.abs(mark.x - 1) > 0.005)

  // Panel B: dye fronts in own radii. A front's tip is 2 t × (shear over the parent's) radii ahead.
  const b = { left: 214, right: 306, top: 62, bottom: 124, span: 3.4 }
  const bx = (advance: number) => b.left + ((b.right - b.left) * Math.min(b.span, advance)) / b.span
  const by = (q: number) => (b.top + b.bottom) / 2 - ((b.bottom - b.top - 10) / 2) * q
  const tips = [1, fork.shear[0], fork.shear[1]].map(shear => dyeTipAdvance(shear, time))
  const front = (tip: number) => plotPoints(Array.from({ length: 41 }, (_, i) => {
    const q = -1 + i / 20
    return [bx(tip * (1 - q * q)), by(q)] as [number, number]
  }))
  const similar = Math.abs(fork.shear[0] - 1) <= 0.005 && Math.abs(fork.shear[1] - 1) <= 0.005
  const worstShear = Math.abs(fork.shear[0] - 1) >= Math.abs(fork.shear[1] - 1) ? fork.shear[0] : fork.shear[1]

  // Panel C: cost of the whole fork against the angle between the daughters.
  const c = { left: 30, right: 306, top: 176, bottom: 226, x0: 45, x1: 125 }
  const sweep = angleSweep(split, params.exponent, c.x0, c.x1, 1)
  const own = degrees(fork.ownAngles[0] + fork.ownAngles[1])
  const now = degrees(fork.angles[0] + fork.angles[1])
  const peak = Math.max(fork.excessTotal, ...sweep.map(sample => sample.excess))
  const ceiling = peak <= 0.04 ? 4 : peak <= 0.08 ? 8 : 16
  const cx = (angle: number) => c.left + ((c.right - c.left) * (Math.min(c.x1, Math.max(c.x0, angle)) - c.x0)) / (c.x1 - c.x0)
  const cy = (excess: number) => c.bottom - ((c.bottom - c.top) * Math.min(ceiling, Math.max(0, 100 * excess))) / ceiling
  const sweepLine = plotPoints(sweep.map(sample => [cx(sample.angle), cy(sample.excess)]))

  const title = `With a ${share} : ${100 - share} flow split and radius exponent ${params.exponent.toFixed(2)}, the daughters have radii ${fork.radius[0].toFixed(3)} and ${fork.radius[1].toFixed(3)} of the parent, wall shear ×${fork.shear[0].toFixed(3)} and ×${fork.shear[1].toFixed(3)}, mean speed ×${fork.speed[0].toFixed(3)} and ×${fork.speed[1].toFixed(3)}, and a total cross-section ×${fork.areaRatio.toFixed(3)}; per unit length they cost ${signedPercent(fork.lengthExcess[0])} and ${signedPercent(fork.lengthExcess[1])} against the minimum for their flow. The daughters leave at ${degrees(fork.angles[0]).toFixed(1)}° and ${degrees(fork.angles[1]).toFixed(1)}°, ${now.toFixed(1)}° apart, where ${own.toFixed(1)}° is cheapest for these radii, and the fork costs ${signedPercent(fork.excessTotal)} against the best fork for the same endpoints. At t = ${time.toFixed(2)} r₀/U₀ the dye tips of parent and daughters are ${tips[0].toFixed(2)}, ${tips[1].toFixed(2)} and ${tips[2].toFixed(2)} of their own radii ahead of the wall.`

  return <Plate title={title} heading="Two shallow minima">
    <text x="15" y="41" fontSize="11" fill={PLATE.muted}>
      split {share} : {100 - share} · n = {params.exponent.toFixed(2)} · dye at t = {time.toFixed(2)} r₀/U₀
    </text>

    {/* Panel A: pumping, upkeep and their sum for one vessel */}
    <text x={a.left} y="57" fontSize="10.5" fill={PLATE.muted}>cost per length ÷ its minimum</text>
    <rect x={a.left} y={a.top} width={a.right - a.left} height={a.bottom - a.top} fill="none" stroke={PLATE.guide} strokeWidth="0.7" />
    {[0, 1, 2].map(y => <g key={y}>
      <path d={`M${a.left} ${ay(y).toFixed(2)}H${a.right}`} stroke={PLATE.guide} strokeWidth={y === 1 ? 0.7 : 0.45} strokeDasharray={y === 1 ? '2 2' : undefined} />
      <text x={a.left - 5} y={ay(y) + 3.5} textAnchor="end" fontSize="10.5">{y}</text>
    </g>)}
    {[0.7, 1, 1.3].map(x => <g key={x}>
      <path d={`M${ax(x).toFixed(2)} ${a.bottom}v3`} stroke={PLATE.ink} strokeWidth="0.7" />
      <text x={ax(x)} y={a.bottom + 13} textAnchor="middle" fontSize="10.5">{x === 1 ? 'r*' : `${x.toFixed(1)} r*`}</text>
    </g>)}
    <path d={`M${ax(1).toFixed(2)} ${ay(1).toFixed(2)}V${a.bottom}`} stroke={PLATE.olive} strokeWidth="0.8" strokeDasharray="3 2" />
    <polyline points={curve(cost => cost.volume)} fill="none" stroke={PLATE.blue} strokeWidth="1.5" />
    <polyline points={curve(cost => cost.pumping)} fill="none" stroke={PLATE.rose} strokeWidth="1.5" />
    <polyline points={curve(cost => cost.total)} fill="none" stroke={PLATE.ink} strokeWidth="1.9" />
    <text x={ax(0.86)} y={ay(1.4)} fontSize="10.5" fontWeight="600">total</text>
    <text x={a.right - 3} y={ay(0.66)} textAnchor="end" fontSize="10.5" fill={PLATE.blue}>upkeep, r²</text>
    <text x={a.right - 3} y={ay(0.3)} textAnchor="end" fontSize="10.5" fill={PLATE.rose}>pumping, r⁻⁴</text>
    <circle cx={ax(1)} cy={ay(2 / 3)} r="2.2" fill={PLATE.blue} />
    <circle cx={ax(1)} cy={ay(1 / 3)} r="2.2" fill={PLATE.rose} />
    <text x={ax(0.975)} y={ay(0.72)} textAnchor="end" fontSize="10.5" fill={PLATE.blue}>2/3</text>
    <text x={ax(0.975)} y={ay(0.1)} textAnchor="end" fontSize="10.5" fill={PLATE.rose}>1/3</text>
    <circle cx={ax(1)} cy={ay(1)} r="2.6" fill={PLATE.paper} stroke={PLATE.olive} strokeWidth="1.3" />
    {marks.map((mark, i) => (
      <circle key={i} cx={ax(mark.x)} cy={ay(mark.y)} r={i === 0 ? 3.6 : 2.4} fill={mark.color} stroke={PLATE.paper} strokeWidth="1" />
    ))}
    <text x={a.right - 3} y={ay(1.74)} textAnchor="end" fontSize="10.5" fill={offOptimum ? PLATE.ink : PLATE.olive} fontWeight="600">
      {offOptimum
        ? `${signedPercent(marks[0].excess, 1)}, ${signedPercent(marks[1].excess, 1)}`
        : 'daughters at r*'}
    </text>

    {/* Panel B: the three dye fronts, each scaled by its own radius */}
    <text x={b.left} y="57" fontSize="10.5" fill={PLATE.muted}>dye ÷ own radius</text>
    <rect x={b.left} y={b.top} width={b.right - b.left} height={b.bottom - b.top} fill="none" stroke={PLATE.guide} strokeWidth="0.7" />
    <path d={`M${b.left} ${by(1).toFixed(2)}H${b.right} M${b.left} ${by(-1).toFixed(2)}H${b.right}`} stroke={PLATE.ink} strokeWidth="1.1" />
    <path d={`M${bx(0).toFixed(2)} ${by(1).toFixed(2)}V${by(-1).toFixed(2)}`} stroke={PLATE.guide} strokeWidth="0.8" strokeDasharray="2 2" />
    <polyline points={front(tips[0])} fill="none" stroke={PLATE.olive} strokeWidth="3.4" opacity="0.5" />
    <polyline points={front(tips[1])} fill="none" stroke={bandColor(fork.shear[0])} strokeWidth="1.6" />
    <polyline points={front(tips[2])} fill="none" stroke={bandColor(fork.shear[1])} strokeWidth="1.6" strokeDasharray="4 2" />
    {[0, 1, 2, 3].map(tick => <g key={tick}>
      <path d={`M${bx(tick).toFixed(2)} ${b.bottom}v3`} stroke={PLATE.ink} strokeWidth="0.7" />
      <text x={bx(tick)} y={b.bottom + 13} textAnchor="middle" fontSize="10.5">{tick}</text>
    </g>)}
    <text x={(b.left + b.right) / 2} y={b.bottom + 28} textAnchor="middle" fontSize="10.5" fill={similar ? PLATE.olive : PLATE.copper} fontWeight="600">
      {similar ? 'one shape' : 'shapes differ'}
    </text>

    {/* Panel C: fork cost against the angle between the daughters */}
    <text x={c.left} y="170" fontSize="10.5" fill={PLATE.muted}>fork cost over best (%)</text>
    <text x={c.right} y="170" textAnchor="end" fontSize="10.5">
      <tspan fill={PLATE.olive} fontWeight="600">min {own.toFixed(1)}°</tspan>
      <tspan dx="4">· now {now.toFixed(1)}°</tspan>
    </text>
    <rect x={c.left} y={c.top} width={c.right - c.left} height={c.bottom - c.top} fill="none" stroke={PLATE.guide} strokeWidth="0.7" />
    {[0, ceiling / 2, ceiling].map(y => <g key={y}>
      <path d={`M${c.left} ${cy(y / 100).toFixed(2)}H${c.right}`} stroke={PLATE.guide} strokeWidth="0.45" />
      <text x={c.left - 5} y={cy(y / 100) + 3.5} textAnchor="end" fontSize="10.5">{y}</text>
    </g>)}
    {/* No 105° label: it would run into the "125° apart" end label at the plate's real size. */}
    {[45, 65, 85, 125].map(angle => (
      <text key={angle} x={cx(angle)} y={c.bottom + 12} textAnchor={angle === 125 ? 'end' : angle === 45 ? 'start' : 'middle'} fontSize="10.5">{angle === 125 ? '125° apart' : `${angle}°`}</text>
    ))}
    <polyline points={sweepLine} fill="none" stroke={PLATE.ink} strokeWidth="1.8" />
    <path d={`M${cx(now).toFixed(2)} ${c.top}V${c.bottom}`} stroke={PLATE.ink} strokeWidth="0.85" strokeDasharray="3 2" />
    <circle cx={cx(own)} cy={cy(fork.excessRadii)} r="3.4" fill={PLATE.paper} stroke={PLATE.olive} strokeWidth="1.4" />
    <circle cx={cx(now)} cy={cy(fork.excessTotal)} r="3.2" fill={PLATE.ink} stroke={PLATE.paper} strokeWidth="1.1" />

    {/* Summary lines */}
    <text x="15" y="254" fontSize="11" fontWeight="600">
      radii {fork.radius[0].toFixed(3)}, {fork.radius[1].toFixed(3)} r₀
    </text>
    <text x="306" y="254" textAnchor="end" fontSize="10.5" fill={bandColor(worstShear)}>
      shear ×{fork.shear[0].toFixed(3)}, ×{fork.shear[1].toFixed(3)}
    </text>
    <text x="15" y="270" fontSize="10.5">
      angles {degrees(fork.angles[0]).toFixed(2)}° + {degrees(fork.angles[1]).toFixed(2)}°
    </text>
    <text x="306" y="270" textAnchor="end" fontSize="10.5" fill={PLATE.violet} fontWeight="600">
      cost {signedPercent(fork.excessTotal)} over best
    </text>
  </Plate>
}
