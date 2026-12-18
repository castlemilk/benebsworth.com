import React from 'react'
import {
  STAGE_RADIUS, circumcircle, edgesOf, inCircleDet, liftState, orient2d,
  type Vec2,
} from '../../../../lib/lab/spatial/models/delaunay-paraboloid-lift'
import { PLATE, Plate, plotPoints, type PlateProps } from './plate'

const signed = (value: number, digits: number) => {
  const rounded = Number(value.toFixed(digits))
  if (rounded === 0) return (0).toFixed(digits)
  return `${rounded < 0 ? '−' : '+'}${Math.abs(rounded).toFixed(digits)}`
}

const PLAN = { cx: 81, cy: 118, scale: 56 }
const CHART = { left: 196, right: 305, top: 56, bottom: 170 }

/**
 * Linked plate for the paraboloid lift.
 * Left: the triangulation in force, seen in plan, with every circumcircle. A circle that holds a point
 * is drawn in rose; the watched circle is copper.
 * Right: every triangulation of the point set as one dot, minimum angle against the volume under its
 * lifted surface, with the Lawson flip path from the highest tent to the lower hull.
 */
export function DelaunayParaboloidLiftDiagram({ params, fraction }: PlateProps) {
  const state = liftState({ qx: params.qx, qy: params.qy, pointSet: params.pointSet }, fraction)
  const { analysis, fold, watched, probe } = state
  const { points, all } = analysis
  const { flip } = fold

  const px = (p: Vec2): [number, number] => [PLAN.cx + PLAN.scale * p[0], PLAN.cy - PLAN.scale * p[1]]
  const stageR = PLAN.scale * STAGE_RADIUS
  const clipId = `delaunay-paraboloid-lift-plan-${analysis.index}`

  const circles = state.triangles.map(triangle => {
    const [a, b, c] = [points[triangle[0]], points[triangle[1]], points[triangle[2]]]
    const circle = circumcircle(a, b, c)
    const occupied = points.some((p, i) => !triangle.includes(i) && inCircleDet(a, b, c, p) * orient2d(a, b, c) > 1e-12)
    return { circle, occupied }
  })

  // Scatter axes: volume under the lifted surface (x) against minimum angle (y).
  const volumes = all.map(item => item.volume)
  const vMin = Math.min(...volumes)
  const vMax = Math.max(...volumes)
  const angleTop = Math.ceil((analysis.delaunayRecord.minAngle + 2) / 5) * 5
  const sx = (volume: number) => CHART.left + 6 + (CHART.right - CHART.left - 12) * (volume - vMin) / (vMax - vMin)
  const sy = (angle: number) => CHART.bottom - (CHART.bottom - CHART.top) * angle / angleTop
  const cloud = all.map(item => `M${sx(item.volume).toFixed(1)} ${sy(item.minAngle).toFixed(1)}h0.01`).join('')
  const pathPoints: [number, number][] = analysis.stageVolumes.map((volume, i) => [sx(volume), sy(analysis.stageMinAngles[i])])
  const from = pathPoints[state.flipIndex]
  const to = pathPoints[state.flipIndex + 1]
  const marker: [number, number] = [from[0] + state.blend * (to[0] - from[0]), from[1] + state.blend * (to[1] - from[1])]

  const hullVolume = analysis.delaunayRecord.volume
  const bestAngle = analysis.delaunayRecord.minAngle
  const side = probe.inside ? 'inside' : 'outside'
  const folded = `${(100 * state.blend).toFixed(0)}% folded`
  const title = `With ${points.length} points, ${analysis.hull.length} on the hull, every triangulation has ${analysis.triangleCount} triangles and ${analysis.edgeCount} edges, and this set has ${all.length} triangulations. Flip ${state.flipIndex + 1} of ${state.flipCount} is ${folded}: the lifted surface holds volume ${state.volume.toFixed(4)} against ${hullVolume.toFixed(4)} for the lower hull, and the triangulation in force has minimum angle ${state.minAngle.toFixed(2)}° against ${bestAngle.toFixed(2)}° for Delaunay. That flip has InCircle ${signed(flip.determinant, 4)} and moves the quadrilateral's smallest angle from ${flip.quadMinBefore.toFixed(2)}° to ${flip.quadMinAfter.toFixed(2)}°; the vertex across the watched triangle's edge has height ${signed(watched.oppositePower, 4)}. The query point is ${side} the watched circle with height ${signed(probe.power, 4)} and InCircle ${signed(probe.determinant, 4)}.`

  const [wa, wb, wc] = watched.triangle.map(i => px(points[i]))
  const [qx, qy] = px(probe.q)
  const [ox, oy] = px(points[watched.opposite])
  const below = watched.oppositePower < 0

  return <Plate title={title} heading="Lowest tent wins">
    <text x="15" y="43" fontSize="11">Plan · circumcircles</text>
    <text x={CHART.right} y="43" textAnchor="end" fontSize="11">All {all.length} triangulations</text>

    {/* Plan view of the triangulation in force. */}
    <defs><clipPath id={clipId}><circle cx={PLAN.cx} cy={PLAN.cy} r={stageR} /></clipPath></defs>
    <circle cx={PLAN.cx} cy={PLAN.cy} r={stageR} fill="none" stroke={PLATE.guide} />
    <g clipPath={`url(#${clipId})`} fill="none">
      {circles.map(({ circle, occupied }, i) => {
        const [cx, cy] = px(circle.centre)
        return <circle key={i} cx={cx.toFixed(2)} cy={cy.toFixed(2)} r={(PLAN.scale * circle.radius).toFixed(2)}
          stroke={occupied ? PLATE.rose : PLATE.guide} strokeWidth={occupied ? 0.9 : 0.7} strokeOpacity={occupied ? 0.75 : 0.9} />
      })}
      <circle cx={px(watched.circle.centre)[0].toFixed(2)} cy={px(watched.circle.centre)[1].toFixed(2)}
        r={(PLAN.scale * watched.circle.radius).toFixed(2)} stroke={PLATE.copper} strokeWidth="1.6" />
    </g>
    <polygon points={plotPoints([wa, wb, wc])} fill={PLATE.copper} fillOpacity="0.16" />
    {edgesOf(state.triangles).map(([i, j]) => {
      const active = (i === flip.a && j === flip.b) || (i === flip.b && j === flip.a)
      const next = (i === flip.c && j === flip.d) || (i === flip.d && j === flip.c)
      if (active || next) return null
      return <polyline key={`${i}-${j}`} points={plotPoints([px(points[i]), px(points[j])])} fill="none" stroke={PLATE.blue} strokeWidth="1.1" />
    })}
    {state.blend < 0.5
      ? <>
        <polyline points={plotPoints([px(points[flip.c]), px(points[flip.d])])} fill="none" stroke={PLATE.teal} strokeWidth="1.3" strokeDasharray="3 2.5" />
        <polyline points={plotPoints([px(points[flip.a]), px(points[flip.b])])} fill="none" stroke={PLATE.rose} strokeWidth="2" />
      </>
      : <>
        <polyline points={plotPoints([px(points[flip.a]), px(points[flip.b])])} fill="none" stroke={PLATE.rose} strokeWidth="1.1" strokeDasharray="3 2.5" strokeOpacity="0.7" />
        <polyline points={plotPoints([px(points[flip.c]), px(points[flip.d])])} fill="none" stroke={PLATE.teal} strokeWidth="2" />
      </>}
    {points.map((p, i) => {
      const [x, y] = px(p)
      return <circle key={i} cx={x.toFixed(2)} cy={y.toFixed(2)} r="2.3" fill={PLATE.ink} />
    })}
    <circle cx={ox.toFixed(2)} cy={oy.toFixed(2)} r="4.6" fill="none" stroke={below ? PLATE.rose : PLATE.teal} strokeWidth="1.6" />
    <circle cx={qx.toFixed(2)} cy={qy.toFixed(2)} r="3.6" fill={PLATE.olive} stroke={PLATE.paper} strokeWidth="1.1" />
    <text x={(qx + 6).toFixed(2)} y={(qy + 4).toFixed(2)} fontSize="10.5" fontWeight="600" fill={PLATE.olive}>q</text>

    {/* Every triangulation: minimum angle against lifted volume. */}
    <rect x={CHART.left} y={CHART.top} width={CHART.right - CHART.left} height={CHART.bottom - CHART.top} fill="none" stroke={PLATE.guide} />
    <path d={`M${CHART.left} ${sy(bestAngle).toFixed(2)}H${CHART.right}`} stroke={PLATE.guide} strokeDasharray="2 3" />
    <text x={CHART.left - 4} y={(sy(bestAngle) + 3.5).toFixed(2)} textAnchor="end" fontSize="10">{bestAngle.toFixed(1)}°</text>
    <text x={CHART.left - 4} y={CHART.bottom + 3.5} textAnchor="end" fontSize="10">0°</text>
    <text x={CHART.right - 5} y={CHART.top + 12} textAnchor="end" fontSize="10" fill={PLATE.muted}>minimum angle ↑</text>
    <text x={sx(vMin).toFixed(2)} y={CHART.bottom + 12} textAnchor="middle" fontSize="10">{vMin.toFixed(2)}</text>
    <text x={sx(vMax).toFixed(2)} y={CHART.bottom + 12} textAnchor="middle" fontSize="10">{vMax.toFixed(2)}</text>
    <text x={(CHART.left + CHART.right) / 2} y={CHART.bottom + 12} textAnchor="middle" fontSize="10" fill={PLATE.muted}>volume V</text>
    <path d={cloud} fill="none" stroke={PLATE.muted} strokeWidth="2.2" strokeLinecap="round" strokeOpacity="0.5" />
    <polyline points={plotPoints(pathPoints)} fill="none" stroke={PLATE.blue} strokeWidth="1.2" />
    {pathPoints.map(([x, y], i) => <circle key={i} cx={x.toFixed(2)} cy={y.toFixed(2)} r="2" fill={PLATE.blue} />)}
    <circle cx={pathPoints[pathPoints.length - 1][0].toFixed(2)} cy={pathPoints[pathPoints.length - 1][1].toFixed(2)} r="3.4" fill={PLATE.teal} stroke={PLATE.paper} strokeWidth="1" />
    <circle cx={marker[0].toFixed(2)} cy={marker[1].toFixed(2)} r="5" fill="none" stroke={PLATE.copper} strokeWidth="1.7" />

    {/* Footer: the counts, the active flip and the query point. */}
    <text x="15" y="198" fontSize="10.6" fontWeight="600" fill={PLATE.blue}>
      n {points.length} · hull {analysis.hull.length} · {analysis.triangleCount} triangles · {analysis.edgeCount} edges
    </text>
    <text x="15" y="212" fontSize="10.6">
      flip {state.flipIndex + 1} of {state.flipCount}, {folded} · V {state.volume.toFixed(4)} · hull {hullVolume.toFixed(4)}
    </text>
    <text x="15" y="226" fontSize="10.6">
      min angle {state.minAngle.toFixed(2)}° · Delaunay {bestAngle.toFixed(2)}°
    </text>
    <text x="15" y="240" fontSize="10.6" fill={PLATE.rose}>
      flip InCircle {signed(flip.determinant, 4)} · <tspan fill={below ? PLATE.rose : PLATE.teal}>far vertex h {signed(watched.oppositePower, 4)}</tspan>
    </text>
    <text x="15" y="254" fontSize="10.6" fill={PLATE.teal}>
      quad min angle {flip.quadMinBefore.toFixed(2)}° → {flip.quadMinAfter.toFixed(2)}°
    </text>
    <text x="15" y="268" fontSize="10.6" fontWeight="600" fill={PLATE.olive}>
      q {side}: h {signed(probe.power, 4)} · InCircle {signed(probe.determinant, 4)}
    </text>
  </Plate>
}
