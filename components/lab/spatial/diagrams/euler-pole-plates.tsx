import React from 'react'
import {
  NUVEL_1A,
  formatPosition,
  plateState,
  quadrantBearing,
  speedCurve,
  surfaceSpeed,
  type ClosureLeg,
  type PlateId,
} from '../../../../lib/lab/spatial/models/euler-pole-plates'
import { PLATE, Plate, plotPoints, type PlateProps } from './plate'

const LEG_COLOURS = [PLATE.blue, PLATE.violet, PLATE.olive] as const
const shortName = (id: PlateId) => NUVEL_1A[id].name.replace('North America', 'N America').replace('South America', 'S America')
const fullName = (id: PlateId) => NUVEL_1A[id].name
/** A GPS plate-motion estimate is not a measurement on the fault itself, so it is tagged as GPS. */
const observedTag = (kind: string) => (kind === 'GPS plate motion' ? 'GPS' : 'measured')

/** Top of the speed axis: the smallest of 4 or fewer round steps that clears the fastest speed drawn. */
function axisFor(maximum: number): { top: number; step: number } {
  for (const step of [5, 10, 20, 25, 50, 100]) {
    if (maximum / step <= 4) return { top: Math.ceil(maximum / step) * step, step }
  }
  return { top: Math.ceil(maximum / 100) * 100, step: 100 }
}

/**
 * Linked 320 × 278 paper plate. Upper panel: surface speed against angular distance from the
 * Euler pole, v = ωR sin δ, with the probe (ink ring), the three real sites of the plate pair
 * (rose dots) and the published measurements at those sites (copper bars). Lower panel: the velocity triangle of the pair's
 * three-plate circuit at its triple junction, which closes only at the published rate.
 */
export function EulerPolePlatesDiagram({ params, fraction }: PlateProps) {
  const state = plateState({ probe: params.probe, rateScale: params.rateScale, pair: params.pair }, fraction)
  const { pair, pole, closure } = state
  const scaled = Math.abs(state.rateScale - 1) > 5e-7
  const publishedEquator = surfaceSpeed(pole.rate, 90)
  const { top, step } = axisFor(Math.max(state.equatorSpeed, publishedEquator) * 1.04)

  const x0 = 38
  const x1 = 305
  const y0 = 48
  const y1 = 128
  const sx = (delta: number) => x0 + ((x1 - x0) * delta) / 180
  const sy = (speed: number) => y1 - ((y1 - y0) * Math.min(top, Math.max(0, speed))) / top

  const current = plotPoints(speedCurve(state.rate).map(s => [sx(s.delta), sy(s.speed)]))
  const published = plotPoints(speedCurve(pole.rate).map(s => [sx(s.delta), sy(s.speed)]))
  const px = sx(state.delta)
  const py = sy(state.speed)

  // Number labels above the site dots, spread so that neighbours on one small circle stay legible.
  const labelX = state.sites.map(site => sx(site.delta))
  for (let i = 1; i < labelX.length; i++) labelX[i] = Math.max(labelX[i], labelX[i - 1] + 9)
  const spread = labelX[labelX.length - 1] - sx(state.sites[state.sites.length - 1].delta)
  const labels = labelX.map(x => x - spread / 2)

  // Velocity triangle: legs laid head to tail, east to the right and north up.
  const tx0 = 226
  const tx1 = 303
  const ty0 = 214
  const ty1 = 262
  const corners: [number, number][] = [[0, 0]]
  for (const leg of closure.legs) {
    const [e, n] = corners[corners.length - 1]
    corners.push([e + leg.east, n + leg.north])
  }
  const es = corners.map(c => c[0])
  const ns = corners.map(c => c[1])
  const width = Math.max(1e-9, Math.max(...es) - Math.min(...es))
  const height = Math.max(1e-9, Math.max(...ns) - Math.min(...ns))
  const k = Math.min((tx1 - tx0) / width, (ty1 - ty0) / height)
  const cx = (tx0 + tx1) / 2 - (k * (Math.max(...es) + Math.min(...es))) / 2
  const cy = (ty0 + ty1) / 2 + (k * (Math.max(...ns) + Math.min(...ns))) / 2
  const tri = corners.map(([e, n]) => [cx + k * e, cy - k * n] as [number, number])
  const open = closure.gap >= 0.05

  const head = (from: [number, number], to: [number, number]) => {
    const dx = to[0] - from[0]
    const dy = to[1] - from[1]
    const length = Math.hypot(dx, dy)
    if (length < 6) return ''
    const ux = dx / length
    const uy = dy / length
    const bx = to[0] - ux * 6
    const by = to[1] - uy * 6
    return `${to[0].toFixed(2)},${to[1].toFixed(2)} ${(bx - uy * 2.6).toFixed(2)},${(by + ux * 2.6).toFixed(2)} ${(bx + uy * 2.6).toFixed(2)},${(by - ux * 2.6).toFixed(2)}`
  }

  const legText = (leg: ClosureLeg) => `${shortName(leg.moving)} / ${shortName(leg.fixed)} ${leg.speed.toFixed(1)} ${quadrantBearing(leg.azimuth)}`
  const rateText = scaled
    ? `${pole.rate.toFixed(4)} × ${state.rateScale.toFixed(3)} = ${state.rate.toFixed(4)}°/Myr`
    : `${state.rate.toFixed(4)}°/Myr`
  const siteSentence = state.sites
    .map(site => `${site.name}, ${site.delta.toFixed(1)}° from the pole, ${site.speed.toFixed(1)} mm/yr${site.observed ? ` against ${site.observed.kind === 'GPS plate motion' ? 'a GPS plate-motion estimate of' : 'a measured'} ${site.observed.value} ± ${site.observed.sigma} mm/yr` : ''}`)
    .join('; ')
  const legSentence = closure.legs
    .map(leg => `${fullName(leg.moving)} relative to ${fullName(leg.fixed)} ${leg.speed.toFixed(1)} mm/yr towards ${quadrantBearing(leg.azimuth)}`)
    .join(', ')
  const title = `${fullName(pair.moving)} relative to ${fullName(pair.fixed)}, NUVEL-1A pole ${formatPosition(pole.lat, pole.lon)} at ${rateText}. A probe ${state.delta.toFixed(1)}° from the pole moves at ${state.speed.toFixed(1)} mm/yr with a lever arm of ${state.leverArm.toFixed(0)} km; 90° from the pole the speed is ${state.equatorSpeed.toFixed(1)} mm/yr. NUVEL-1A predictions at the sites: ${siteSentence}. At the ${closure.junction.name} triple junction: ${legSentence}. The three sum to ${closure.gap.toFixed(1)} mm/yr, so the circuit ${open ? 'is open' : 'closes'}.`

  return (
    <Plate title={title} heading="Sine law and circuit closure">
      <text x="15" y="42" fontSize="10.5" fill={PLATE.muted}>mm/yr</text>
      <text x="305" y="42" textAnchor="end" fontSize="11" fontWeight="600">
        probe δ = {state.delta.toFixed(1)}° · {state.speed.toFixed(1)} mm/yr
      </text>

      <rect x={x0} y={y0} width={x1 - x0} height={y1 - y0} fill="none" stroke={PLATE.guide} />
      {Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step).map(tick => (
        <g key={tick}>
          {tick > 0 && tick < top && <path d={`M${x0} ${sy(tick).toFixed(2)}H${x1}`} stroke={PLATE.guide} strokeDasharray="2 3" strokeOpacity="0.7" />}
          <text x={x0 - 5} y={sy(tick) + 3.5} textAnchor="end" fontSize="10.5">{tick}</text>
        </g>
      ))}
      {[0, 45, 90, 135, 180].map(tick => (
        <g key={tick}>
          <line x1={sx(tick)} y1={y1} x2={sx(tick)} y2={y1 + 3.5} stroke={PLATE.guide} />
          <text x={sx(tick)} y={y1 + 13} textAnchor={tick === 0 ? 'start' : tick === 180 ? 'end' : 'middle'} fontSize="10.5">{tick}°</text>
        </g>
      ))}
      <text x={(x0 + x1) / 2} y={y1 + 25} textAnchor="middle" fontSize="10.5" fill={PLATE.muted}>
        angular distance from the Euler pole, δ
      </text>

      {/* The governing law: published NUVEL-1A rate (dashed when the rate is rescaled) and the Lab's rate. */}
      {scaled && <polyline points={published} fill="none" stroke={PLATE.muted} strokeWidth="1.2" strokeDasharray="3 2.5" />}
      <polyline points={current} fill="none" stroke={PLATE.blue} strokeWidth="1.9" />
      <line x1={px} y1={y0} x2={px} y2={y1} stroke={PLATE.ink} strokeWidth="1" strokeOpacity="0.4" strokeDasharray="2 2" />

      {/* Real sites on the NUVEL-1A curve; a copper bar marks a published measurement where the source gives one. */}
      {state.sites.map((site, i) => (
        <g key={site.name}>
          <circle cx={sx(site.delta)} cy={sy(site.speed)} r="3" fill={PLATE.rose} />
          {site.observed && (
            <line
              x1={(sx(site.delta) - 7).toFixed(2)}
              y1={sy(site.observed.value).toFixed(2)}
              x2={(sx(site.delta) + 7).toFixed(2)}
              y2={sy(site.observed.value).toFixed(2)}
              stroke={PLATE.copper}
              strokeWidth="2"
            />
          )}
          <text x={labels[i]} y={sy(site.speed) + 15} textAnchor="middle" fontSize="10.5" fontWeight="600" fill={PLATE.rose}>{i + 1}</text>
        </g>
      ))}
      <circle cx={px} cy={py} r="5.6" fill="none" stroke={PLATE.ink} strokeWidth="1.7" />

      {/* Key to the numbered sites. */}
      {state.sites.map((site, i) => (
        <text key={site.name} x="15" y={168 + i * 12} fontSize="10">
          <tspan fontWeight="600" fill={PLATE.rose}>{i + 1}</tspan>
          <tspan dx="4">{site.short} · δ {site.delta.toFixed(1)}° · {site.speed.toFixed(1)} mm/yr</tspan>
          {site.observed && <tspan dx="3" fill={PLATE.copper}>· {observedTag(site.observed.kind)} {site.observed.value} ± {site.observed.sigma}</tspan>}
        </text>
      ))}

      {/* Circuit closure at the triple junction. */}
      <text x="15" y="210" fontSize="10.5" fontWeight="600">{closure.junction.name} triple junction, mm/yr</text>
      {closure.legs.map((leg, i) => (
        <g key={`${leg.moving}-${leg.fixed}`}>
          <rect x="15" y={215.5 + i * 12} width="7" height="7" fill={LEG_COLOURS[i]} />
          <text x="26" y={222.5 + i * 12} fontSize="10">{legText(leg)}</text>
        </g>
      ))}
      <text x="15" y="262" fontSize="10.5" fontWeight="600" fill={open ? PLATE.teal : PLATE.ink}>
        Sum of the three: {closure.gap.toFixed(1)} mm/yr, {open ? 'circuit open' : 'circuit closes'}
      </text>
      {open && (
        <line x1={tri[3][0].toFixed(2)} y1={tri[3][1].toFixed(2)} x2={tri[0][0].toFixed(2)} y2={tri[0][1].toFixed(2)} stroke={PLATE.teal} strokeWidth="5" strokeOpacity="0.55" strokeLinecap="round" />
      )}
      {closure.legs.map((leg, i) => (
        <g key={`triangle-${leg.moving}-${leg.fixed}`}>
          <line x1={tri[i][0].toFixed(2)} y1={tri[i][1].toFixed(2)} x2={tri[i + 1][0].toFixed(2)} y2={tri[i + 1][1].toFixed(2)} stroke={LEG_COLOURS[i]} strokeWidth="1.8" />
          <polygon points={head(tri[i], tri[i + 1])} fill={LEG_COLOURS[i]} />
        </g>
      ))}
      <text x="305" y="210" textAnchor="end" fontSize="10" fill={PLATE.muted}>north up</text>
    </Plate>
  )
}
