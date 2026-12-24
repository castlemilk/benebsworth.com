import type { Hike } from '@/lib/gen/content'
import type { Point } from '@/content/hiking-places'

export const round = (n: number) => (Math.round(n * 10) / 10).toString()

/** Smooth curve that never rises above or falls below its points (Fritsch-Carlson), so no height is invented. */
export function monotone(points: Point[]) {
  const last = points.length - 1
  const slope = points.slice(1).map(([x, y], i) => (y - points[i][1]) / (x - points[i][0]))
  const tangent = points.map((_, i) => {
    if (i === 0) return slope[0]
    if (i === last) return slope[last - 1]
    const [a, b] = [slope[i - 1], slope[i]]
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b)
  })
  return points.slice(1).reduce((path, [x, y], i) => {
    const [x0, y0] = points[i]
    const h = (x - x0) / 3
    return `${path}C${[x0 + h, y0 + tangent[i] * h, x - h, y - tangent[i + 1] * h, x, y].map(round).join(' ')}`
  }, `M${round(points[0][0])} ${round(points[0][1])}`)
}

const WIDTH = 620
const BASE = 120
/** Drawing units per metre: the same for every walk, so their climbs can be compared. */
const SCALE = 0.043

/** Heights at a walk's stops, spaced evenly, with the first, last and highest named. */
export function HeightProfile({ hike, className }: { hike: Hike; className?: string }) {
  const heights = hike.waypoints.map((stop) => stop.elev)
  const low = Math.min(...heights)
  const high = Math.max(...heights)
  const last = heights.length - 1
  const top = heights.indexOf(high)
  const points = heights.map((height, i): Point => [6 + (i / last) * (WIDTH - 12), BASE - (height - low) * SCALE])
  const labels = [...new Set([0, top, last])].map((i) => {
    const [x, y] = points[i]
    const anchor = i === 0 ? 'start' : i === last ? 'end' : x < 130 ? 'start' : x > WIDTH - 130 ? 'end' : 'middle'
    return {
      stop: hike.waypoints[i], y, anchor,
      x: anchor === 'start' ? x - 6 : anchor === 'end' ? x + 6 : x,
      above: i === top || (i === last && y < points[i - 1][1] - 3),
    } as const
  })
  const metres = (n: number) => `${n.toLocaleString('en-AU')} m`
  const climb = (high - low) * SCALE

  return <figure className={className}>
    <svg
      viewBox={`0 ${round(BASE - climb - 50)} ${WIDTH} ${round(climb + 94)}`} role="img"
      aria-label={`Height profile: ${labels.map(({ stop }) => `${stop.name} ${metres(stop.elev)}`).join(', ')}`}
    >
      <path d={monotone(points)} />
      {points.map(([x, y], i) => <circle key={i} cx={round(x)} cy={round(y)} r="2.6" />)}
      {labels.map(({ stop, x, y, anchor, above }) => <text key={stop.name} x={round(x)} y={round(y)} textAnchor={anchor}>
        <tspan dy={above ? '-1.95em' : '1.5em'}>{stop.name}</tspan>
        <tspan data-height="" x={round(x)} dy="1.15em">{metres(stop.elev)}</tspan>
      </text>)}
    </svg>
  </figure>
}
