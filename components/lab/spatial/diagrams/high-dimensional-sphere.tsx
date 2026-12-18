import React from 'react'
import {
  ANGLE_BINS,
  ANGLE_BIN_DEG,
  DIMENSIONS,
  SHELL_DEPTH,
  densityShape,
  gaussianShape,
  sphereState,
} from '../../../../lib/lab/spatial/models/high-dimensional-sphere'
import { PLATE, Plate, plotPoints, type PlateProps } from './plate'

// Top panel: height above the equator, x ∈ [−1, 1] across [38, 304]; shape ∈ [0, 1] across [117, 51].
const X0 = 38
const X1 = 304
const TOP = 51
const BASE = 117
const px = (x: number) => X0 + ((X1 - X0) * (x + 1)) / 2
const py = (v: number) => BASE - (BASE - TOP) * Math.min(1, Math.max(0, v))

// Bottom panel: pairwise angle 0° to 180° across [38, 304]; relative frequency across [213, 155].
const HIST_TOP = 155
const HIST_BASE = 213
const ax = (deg: number) => X0 + ((X1 - X0) * deg) / 180

/** Faint family curves wide enough to label, and where each falls to half its peak. */
const FAMILY_LABELS = [5, 10, 30] as const
const halfHeightAt = (d: number) => Math.sqrt(1 - 0.5 ** (2 / (d - 3)))

const percent = (value: number, digits = 1) => `${(value * 100).toFixed(digits)}%`
const withCommas = (value: number) => Math.round(value).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',')

/** A bell sampled on a grid matched to its own width, so a narrow curve stays smooth and small. */
function bell(shape: (x: number) => number, d: number, from = -1, to = 1, samples = 64): [number, number][] {
  const reach = Math.min(1, 4.6 / Math.sqrt(d))
  const lo = Math.max(from, -reach)
  const hi = Math.min(to, reach)
  const points: [number, number][] = []
  if (lo > from) points.push([px(from), py(shape(from))])
  for (let i = 0; i <= samples; i++) {
    const x = lo + ((hi - lo) * i) / samples
    points.push([px(x), py(shape(x))])
  }
  if (hi < to) points.push([px(to), py(shape(to))])
  return points
}

/**
 * Linked plate for the high-dimensional sphere study.
 * Top: the exact shape (1 − x²)^((d − 3)/2) of the density of one coordinate for every dimension the
 * Lab offers, the active dimension in violet against its Gaussian limit exp(−d x²/2), the band that
 * holds the chosen share shaded, and a rug of the sample's heights above the equator of the current pole.
 * Bottom: histogram of every pairwise angle in the seeded sample against the exact law c_d sin^(d − 2) θ.
 */
export function HighDimensionalSphereDiagram({ params, fraction }: PlateProps) {
  const state = sphereState({ dim: params.dim, share: params.share, count: params.count }, fraction)
  const d = state.dim
  const eps = state.halfWidth
  const { histogram, neighbours } = state

  const active = bell(x => densityShape(x, d), d)
  const gaussian = bell(x => gaussianShape(x, d), d)
  const underBand: [number, number][] = [[px(-eps), BASE], ...bell(x => densityShape(x, d), d, -eps, eps, 40), [px(eps), BASE]]

  const tallest = Math.max(...histogram.exact, ...histogram.counts.map(count => count / histogram.pairs))
  const barHeight = (mass: number) => (0.9 * (HIST_BASE - HIST_TOP) * mass) / tallest
  const binWidth = (X1 - X0) / ANGLE_BINS
  const exactLine: [number, number][] = histogram.exact
    .map((mass, bin): [number, number] => [ax((bin + 0.5) * ANGLE_BIN_DEG), HIST_BASE - barHeight(mass)])
    .filter(([, y], bin, all) => HIST_BASE - y > 0.05 || HIST_BASE - (all[bin - 1]?.[1] ?? HIST_BASE) > 0.05 || HIST_BASE - (all[bin + 1]?.[1] ?? HIST_BASE) > 0.05)

  const boundText = state.tailBound >= 1 ? `${percent(state.tailBound)}, which says nothing` : percent(state.tailBound)
  const title =
    `Unit sphere in d = ${d} dimensions. The band |x| ≤ ${eps.toFixed(4)} (${state.scaledHalfWidth.toFixed(3)}/√d) about any equator holds ${state.sharePercent}% of the area, ` +
    `and ${state.insideCount} of ${state.count} seeded points lie inside it at this pole. ` +
    `The exact area outside is ${percent(state.tail)} against the bound 2e^(−dε²/2) = ${boundText}. ` +
    `The angle between two random directions is 90° ± ${state.angleSdDeg.toFixed(2)}°, and the ${withCommas(histogram.pairs)} pairwise angles of the sample have standard deviation ${histogram.sdDeg.toFixed(2)}°. ` +
    `The nearest and farthest neighbours of point 1 sit at ${neighbours.nearestDeg.toFixed(1)}° and ${neighbours.farthestDeg.toFixed(1)}°, a distance contrast of ${neighbours.contrast.toFixed(3)}. ` +
    `The outer ${percent(SHELL_DEPTH, 0)} shell of the unit ball holds ${percent(state.shell, state.shell > 0.999 ? 3 : 1)} of its volume.`

  return (
    <Plate title={title} heading="One coordinate, one angle">
      <text x="15" y="41" fontSize="11">
        (1 − x²)^((d−3)/2), d = 3 to 1000 · dashed: Gaussian
      </text>
      <rect x={X0} y={TOP} width={X1 - X0} height={BASE - TOP} fill="none" stroke={PLATE.guide} />
      <text x="33" y={TOP + 4} textAnchor="end" fontSize="10.5">1</text>
      <text x="33" y={BASE + 3} textAnchor="end" fontSize="10.5">0</text>
      {[-1, -0.5, 0, 0.5, 1].map(x => (
        <g key={`x-${x}`}>
          {Math.abs(x) < 1 && <path d={`M${px(x)} ${TOP}V${BASE}`} stroke={PLATE.guide} strokeOpacity="0.45" strokeDasharray="2 3" />}
          <text x={px(x)} y="129" textAnchor="middle" fontSize="10.5">
            {x < 0 ? `−${Math.abs(x)}` : `${x}`}
          </text>
        </g>
      ))}
      {DIMENSIONS.filter(other => other !== d).map(other => (
        <polyline key={`family-${other}`} points={plotPoints(bell(x => densityShape(x, other), other, -1, 1, 48))} fill="none" stroke={PLATE.muted} strokeOpacity="0.5" strokeWidth="0.8" />
      ))}
      {FAMILY_LABELS.filter(other => other !== d).map(other => (
        <text key={`label-${other}`} x={(px(-halfHeightAt(other)) - 3).toFixed(2)} y={py(0.5) + 3.5} textAnchor="end" fontSize="9.5" fill={PLATE.muted}
          stroke={PLATE.paper} strokeWidth="2.4" paintOrder="stroke">
          {other}
        </text>
      ))}
      {d !== 3 && <text x={X0 + 4} y={TOP + 11} fontSize="9.5" fill={PLATE.muted}>d = 3</text>}
      <polygon points={plotPoints(underBand)} fill={PLATE.copper} fillOpacity="0.24" />
      <path d={`M${px(-eps).toFixed(2)} ${TOP}V${BASE}M${px(eps).toFixed(2)} ${TOP}V${BASE}`} stroke={PLATE.copper} strokeWidth="1.2" />
      <polyline points={plotPoints(active)} fill="none" stroke={PLATE.violet} strokeWidth="2.2" />
      <polyline points={plotPoints(gaussian)} fill="none" stroke={PLATE.ink} strokeWidth="0.9" strokeDasharray="3 3" />
      {state.heights.map((height, i) => (
        <path key={`rug-${i}`} d={`M${px(height).toFixed(2)} ${BASE}v-5`} stroke={state.inside[i] ? PLATE.teal : PLATE.rose} strokeWidth="0.8" strokeOpacity="0.75" />
      ))}

      <text x="15" y="146" fontSize="11">
        Sample pair angles (°) · line: exact · ▼ near, far
      </text>
      <rect x={X0} y={HIST_TOP} width={X1 - X0} height={HIST_BASE - HIST_TOP} fill="none" stroke={PLATE.guide} />
      {[0, 45, 90, 135, 180].map(deg => (
        <g key={`a-${deg}`}>
          {deg > 0 && deg < 180 && <path d={`M${ax(deg)} ${HIST_TOP}V${HIST_BASE}`} stroke={PLATE.guide} strokeOpacity="0.45" strokeDasharray="2 3" />}
          <text x={ax(deg)} y="225" textAnchor="middle" fontSize="10.5">
            {deg}
          </text>
        </g>
      ))}
      {histogram.counts.map((count, bin) => count > 0 && (
        <rect key={`bar-${bin}`} x={(ax(bin * ANGLE_BIN_DEG) + 0.3).toFixed(2)} y={(HIST_BASE - barHeight(count / histogram.pairs)).toFixed(2)}
          width={(binWidth - 0.6).toFixed(2)} height={barHeight(count / histogram.pairs).toFixed(2)} fill={PLATE.blue} fillOpacity="0.45" />
      ))}
      <polyline points={plotPoints(exactLine)} fill="none" stroke={PLATE.violet} strokeWidth="1.5" />
      {[neighbours.nearestDeg, neighbours.farthestDeg].map((deg, i) => (
        <path key={`neighbour-${i}`} d={`M${ax(deg).toFixed(2)} ${HIST_TOP + 5}l-3 -5h6z`} fill={PLATE.ink} />
      ))}

      <text x="15" y="242" fontSize="11" fontWeight="600" fill={PLATE.violet}>
        d = {d}: {state.sharePercent}% of the area within |x| ≤ {eps.toFixed(4)}
      </text>
      <text x="15" y="257" fontSize="11" fill={PLATE.copper}>
        outside {percent(state.tail)} ≤ bound {percent(state.tailBound)}
      </text>
      <text x="305" y="257" textAnchor="end" fontSize="11" fill={PLATE.teal}>
        {state.insideCount} of {state.count} inside
      </text>
      <text x="15" y="272" fontSize="11" fill={PLATE.ink}>
        angle 90° ± {state.angleSdDeg.toFixed(2)}° · ▼ {neighbours.nearestDeg.toFixed(1)}°, {neighbours.farthestDeg.toFixed(1)}°
      </text>
      <text x="305" y="272" textAnchor="end" fontSize="11" fill={PLATE.muted}>
        1% shell: {percent(state.shell, state.shell > 0.999 ? 3 : 1)}
      </text>
    </Plate>
  )
}
