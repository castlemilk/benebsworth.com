import React from 'react'
import { TAU } from '../../../lib/lab/spatial/geometry'
import { airTime, cubicWeights, pulseDistance, transitTime } from '../../../lib/lab/spatial/curve-measurements'

const paper = '#f4efdf'
const ink = '#253632'
const teal = '#006b61'
const rust = '#9d4524'
const rule = '#b2b5a3'

function Thread({ rise, fraction }: { rise: number; fraction: number }) {
  // One drawing unit has the same length on both axes.
  const scale = 37
  const left = 23, right = left + TAU * scale, base = 133, top = base - rise * scale
  return <>
    <text x="16" y="29" fontSize="18" fontFamily="Georgia, serif">One turn, unrolled</text>
    <path d={`M${left},${base} V${top} H${right} V${base} Z`} fill="#e5e6d5" stroke={rule} />
    <path d={`M${left},${base} L${right},${top}`} stroke={teal} strokeWidth="2.5" />
    <circle cx={left + TAU * scale * fraction} cy={base - rise * scale * fraction} r="5" fill={rust} stroke={paper} strokeWidth="1.5" />
    <text x={left} y="153">Circumference 6.28 m</text>
    <text x={right + 6} y={(top + base) / 2} fill={teal}>{rise.toFixed(2)} m</text>
    <text x="16" y="182">Thread length <tspan fontWeight="bold">{Math.hypot(TAU, rise).toFixed(2)} m</tspan></text>
  </>
}

function Pulse({ fraction }: { fraction: number }) {
  const left = 42, base = 140, sx = 48, sy = 22
  const time = fraction * transitTime, distance = pulseDistance(fraction)
  const x = (t: number) => left + sx * t, y = (s: number) => base - sy * s
  return <>
    <text x="16" y="29" fontSize="18" fontFamily="Georgia, serif">Distance along the ray</text>
    <rect x={x(airTime)} y="43" width={3 * sx} height={base - 43} fill="#dfe9dd" />
    <path d={`M${left},44 V${base} H${x(5)} M${left},${y(2)} H${x(2)} V${base}`} fill="none" stroke={rule} />
    <path d={`M${left},${base} L${x(2)},${y(2)} L${x(5)},${y(4)}`} stroke={teal} strokeWidth="2.5" fill="none" />
    <circle cx={x(time)} cy={y(distance)} r="5" fill={rust} stroke={paper} strokeWidth="1.5" />
    <text x="20" y={y(2) + 4}>2</text><text x="20" y={y(4) + 4}>4</text>
    {[0, 2, 5].map(t => <text key={t} x={x(t)} y="155" textAnchor="middle">{t}</text>)}
    <text x="60" y="64">Air</text><text x="151" y="64">Glass</text>
    <text x="16" y="182">Elapsed time <tspan fontWeight="bold">{time.toFixed(2)} / 5</tspan> model units</text>
  </>
}

function Handle({ fraction, height }: { fraction: number; height: number }) {
  const weights = cubicWeights(fraction)
  return <>
    <text x="16" y="29" fontSize="18" fontFamily="Georgia, serif">How much each point contributes</text>
    <path d="M22,124 H299" stroke={rule} />
    {weights.map((weight, i) => {
      const x = 52 + 70 * i, y = 124 - 66 * weight
      return <g key={i} fill={i === 1 ? rust : ink}>
        <rect x={x - 13} y={y} width="26" height={66 * weight} fill={i === 1 ? rust : '#75988a'} />
        <text x={x} y={y - 6} textAnchor="middle">{Number((100 * weight).toFixed(1))}%</text>
        <text x={x} y="144" textAnchor="middle">{['Anchor 1', 'Handle 1', 'Handle 2', 'Anchor 2'][i]}</text>
      </g>
    })}
    <text x="16" y="170">Height at t = {fraction.toFixed(2)}</text>
    <text x="16" y="189" fontWeight="bold">{(weights[1] * height - weights[2]).toFixed(3)} units</text>
  </>
}

export const curveDiagramStills = {
  'helical-pitch': { fraction: 1, setting: 2.4 },
  'refracted-ray': { fraction: airTime / transitTime, setting: 30 },
  'bezier-handles': { fraction: 0.5, setting: 1.6 },
}
type Props = { slug: string; setting: number; fraction: number }
export function CurveDiagram({ slug, setting, fraction }: Props) {
  let content: React.ReactNode
  let title: string
  if (slug === 'helical-pitch') {
    title = `Unrolled thread. Rise ${setting.toFixed(2)} m, length ${Math.hypot(TAU, setting).toFixed(2)} m.`
    content = <Thread rise={setting} fraction={fraction} />
  } else if (slug === 'refracted-ray') {
    title = `Pulse distance ${pulseDistance(fraction).toFixed(2)} at time ${(fraction * transitTime).toFixed(2)}, in model units.`
    content = <Pulse fraction={fraction} />
  } else if (slug === 'bezier-handles') {
    title = `First handle weight ${(100 * cubicWeights(fraction)[1]).toFixed(1)} percent at t = ${fraction.toFixed(2)}.`
    content = <Handle fraction={fraction} height={setting} />
  } else return null

  return <svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label={title} data-curve-diagram={slug}
    viewBox="0 0 320 200" width="320" height="200" style={{ display: 'block', width: '100%', height: 'auto' }}
    fontFamily="system-ui, sans-serif" fontSize="12" fill={ink}>
    <title>{title}</title>
    <rect width="320" height="200" fill={paper} />
    {content}
  </svg>
}
