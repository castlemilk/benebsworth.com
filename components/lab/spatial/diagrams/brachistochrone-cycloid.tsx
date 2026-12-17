import React from 'react'
import {
  cycloidPoint,
  raceFrame,
  sampleTrackAt,
  sampleTrackProfile,
  type TrackKey,
} from '../../../../lib/lab/spatial/models/brachistochrone-cycloid'
import { PLATE, Plate, plotPoints, type PlateProps } from './plate'

const TRACK_META: { key: TrackKey; label: string; color: string }[] = [
  { key: 'cycloid', label: 'Cycloid', color: PLATE.blue },
  { key: 'circle', label: 'Circle', color: PLATE.violet },
  { key: 'parabola', label: 'Parabola', color: PLATE.teal },
  { key: 'ramp', label: 'Ramp', color: PLATE.copper },
]

/**
 * Linked ink-on-paper plate for the brachistochrone and tautochrone:
 * top panel plots the four y(x) profiles and below-finish dip, bottom-left compares travel times,
 * and bottom-right checks Snell's law invariant v / sin φ = √(2g · 2R).
 */
export function BrachistochroneCycloidDiagram({ params, fraction }: PlateProps) {
  const ratio = params.ratio ?? 2.4
  const release = params.release ?? 0.45
  const showAll = (params.tracks ?? 0) < 0.5
  const frame = raceFrame({ ratio, release }, fraction)
  const { geometry: geom, beads, tautochrone } = frame
  const { cycloid } = geom
  const span = cycloid.span

  // Top panel: profile y(x) with y increasing downward.
  const px0 = 42, px1 = 304, py0 = 49, py1 = 131
  const deepestTrack = Math.max(
    1,
    cycloid.dipsBelowFinish ? 2 * cycloid.radius : 1,
    showAll ? 1 + geom.circleDip : 1,
  )
  const yAxisMax = Math.max(1.32, deepestTrack * 1.12)
  const px = (x: number) => px0 + (px1 - px0) * (x / span)
  const py = (y: number) => py0 + (py1 - py0) * (y / yAxisMax)
  const yFinish = py(1)

  const profileOf = (track: TrackKey) =>
    plotPoints(sampleTrackProfile(geom, track, 56).map(p => [px(p.x), py(p.y)]))

  // Below-finish shaded dip polygon under the cycloid where y(θ) > Y.
  let dipPolygon = ''
  if (cycloid.dipsBelowFinish) {
    const thetaStart = Math.acos(1 - 1 / cycloid.radius)
    const pts: [number, number][] = []
    const steps = 28
    for (let i = 0; i <= steps; i++) {
      const th = thetaStart + ((cycloid.thetaEnd - thetaStart) * i) / steps
      const p = cycloidPoint(cycloid.radius, th)
      pts.push([px(p.x), py(p.y)])
    }
    dipPolygon = plotPoints(pts)
  }

  // Bottom-right panel: Snell invariant v / sin φ across x / X ∈ [0, 1].
  const sx0 = 198, sx1 = 304, sy0 = 170, sy1 = 224
  const sMax = Math.ceil(cycloid.snellInvariant * 1.65)
  const sx = (u: number) => sx0 + (sx1 - sx0) * u
  const sy = (val: number) => sy1 - (sy1 - sy0) * Math.min(1, Math.max(0, val / sMax))

  const snellLineOf = (track: TrackKey): string => {
    const pts: [number, number][] = []
    const samples = 48
    for (let i = 1; i <= samples; i++) {
      const k = sampleTrackAt(geom, track, i / samples)
      if (!Number.isFinite(k.snell) || k.snell > sMax) continue
      pts.push([sx(k.x / span), sy(k.snell)])
    }
    return plotPoints(pts)
  }

  const ySnell = sy(cycloid.snellInvariant)
  const maxTime = geom.times.ramp
  const dipSentence = cycloid.dipsBelowFinish
    ? `dips ${cycloid.dip.toFixed(3)} m below the finish at θ_end = ${cycloid.thetaEndDeg.toFixed(1)}°`
    : `does not dip below the finish at θ_end = ${cycloid.thetaEndDeg.toFixed(1)}°`
  const title = `For horizontal span ratio X/Y = ${ratio.toFixed(2)} and drop 1 m, the cycloid ${dipSentence}, finishing in ${geom.times.cycloid.toFixed(3)} s against ${geom.times.circle.toFixed(3)} s (circle), ${geom.times.parabola.toFixed(3)} s (parabola) and ${geom.times.ramp.toFixed(3)} s (ramp). Snell's invariant v/sin φ = ${cycloid.snellInvariant.toFixed(3)} m/s and the tautochrone reaches the bottom in ${cycloid.tautochroneTime.toFixed(3)} s.`

  return (
    <Plate title={title} heading="Fastest slide and Snell’s law">
      <text x="15" y="42" fontSize="11">
        Profile y(x) · Y = 1 m, X/Y = {ratio.toFixed(2)} (dips above 1.57)
      </text>

      {/* Top profile frame */}
      <rect x={px0} y={py0} width={px1 - px0} height={py1 - py0} fill="none" stroke={PLATE.guide} />
      <path d={`M${px0} ${yFinish.toFixed(2)}H${px1}`} stroke={PLATE.guide} strokeDasharray="3 3" />
      <text x={px0 - 5} y={py0 + 4} textAnchor="end" fontSize="10.5">0</text>
      <text x={px0 - 5} y={yFinish + 4} textAnchor="end" fontSize="10.5">1 m</text>
      <text x={px0} y={py1 + 12} textAnchor="start" fontSize="10.5">0</text>
      <text x={px1} y={py1 + 12} textAnchor="end" fontSize="10.5">X = {span.toFixed(2)} m</text>

      {/* Below-finish dip shading and vertical callout */}
      {dipPolygon && (
        <polygon points={dipPolygon} fill={PLATE.rose} fillOpacity="0.16" />
      )}
      {cycloid.dipsBelowFinish && (
        <g>
          <path
            d={`M${px(cycloid.lowestPoint.x).toFixed(2)} ${yFinish.toFixed(2)}V${py(cycloid.lowestPoint.y).toFixed(2)}`}
            stroke={PLATE.rose}
            strokeWidth="1.5"
          />
          <circle
            cx={px(cycloid.lowestPoint.x)}
            cy={py(cycloid.lowestPoint.y)}
            r="2.5"
            fill={PLATE.rose}
          />
          <text x={px1 - 4} y={py0 + 13} textAnchor="end" fontSize="10.5" fill={PLATE.rose} fontWeight="600">
            dip {cycloid.dip.toFixed(3)} m below Y
          </text>
        </g>
      )}
      {!cycloid.dipsBelowFinish && (
        <text x={px1 - 4} y={py0 + 13} textAnchor="end" fontSize="10.5" fill={PLATE.muted}>
          no dip (θ_end &lt; 180°)
        </text>
      )}

      {/* Track profile curves */}
      <polyline points={profileOf('ramp')} fill="none" stroke={PLATE.copper} strokeWidth="1.2" strokeDasharray="3 2" />
      {showAll && <polyline points={profileOf('parabola')} fill="none" stroke={PLATE.teal} strokeWidth="1.3" />}
      {showAll && <polyline points={profileOf('circle')} fill="none" stroke={PLATE.violet} strokeWidth="1.3" />}
      <polyline points={profileOf('cycloid')} fill="none" stroke={PLATE.blue} strokeWidth="2.1" />

      {/* Active racing beads and tautochrone bead */}
      <circle cx={px(beads.ramp.x)} cy={py(beads.ramp.y)} r="3.2" fill={PLATE.copper} stroke={PLATE.paper} strokeWidth="1" />
      {showAll && <circle cx={px(beads.parabola.x)} cy={py(beads.parabola.y)} r="3.2" fill={PLATE.teal} stroke={PLATE.paper} strokeWidth="1" />}
      {showAll && <circle cx={px(beads.circle.x)} cy={py(beads.circle.y)} r="3.2" fill={PLATE.violet} stroke={PLATE.paper} strokeWidth="1" />}
      <circle cx={px(beads.cycloid.x)} cy={py(beads.cycloid.y)} r="4" fill={PLATE.blue} stroke={PLATE.paper} strokeWidth="1.2" />
      {tautochrone.point.x <= span + 1e-6 && (
        <circle cx={px(tautochrone.point.x)} cy={py(tautochrone.point.y)} r="3.4" fill={PLATE.rose} stroke={PLATE.paper} strokeWidth="1.1" />
      )}

      {/* Bottom-left: travel time comparison bars */}
      <text x="15" y="162" fontSize="11" fontWeight="600">Travel times</text>
      {TRACK_META.map((item, idx) => {
        const y = 179 + idx * 16
        const t = geom.times[item.key]
        const barW = Math.max(4, 50 * (t / maxTime))
        const dimmed = !showAll && (item.key === 'circle' || item.key === 'parabola')
        return (
          <g key={item.key} opacity={dimmed ? 0.35 : 1}>
            <text x="15" y={y} fontSize="10.5" fill={item.color} fontWeight={item.key === 'cycloid' ? '600' : '400'}>
              {item.label}
            </text>
            <rect x="64" y={y - 7.5} width={barW.toFixed(2)} height="7.5" rx="1.5" fill={item.color} />
            <text x="118" y={y} fontSize="10.5" fill={PLATE.ink}>
              {t.toFixed(3)} s
            </text>
          </g>
        )
      })}

      {/* Bottom-right: Snell's law invariant v / sin φ */}
      <text x="176" y="162" fontSize="11" fontWeight="600">Snell v/sin φ (m/s)</text>
      <rect x={sx0} y={sy0} width={sx1 - sx0} height={sy1 - sy0} fill="none" stroke={PLATE.guide} />
      <text x={sx0 - 4} y={sy1 + 3} textAnchor="end" fontSize="10.5">0</text>
      <text x={sx0 - 4} y={ySnell + 3.5} textAnchor="end" fontSize="10.5" fill={PLATE.blue} fontWeight="600">
        {cycloid.snellInvariant.toFixed(1)}
      </text>
      <text x={sx0} y={sy1 + 12} textAnchor="start" fontSize="10.5">0</text>
      <text x={sx1} y={sy1 + 12} textAnchor="end" fontSize="10.5">x/X = 1</text>

      <polyline points={snellLineOf('ramp')} fill="none" stroke={PLATE.copper} strokeWidth="1.2" strokeDasharray="3 2" />
      {showAll && <polyline points={snellLineOf('parabola')} fill="none" stroke={PLATE.teal} strokeWidth="1.2" />}
      {showAll && <polyline points={snellLineOf('circle')} fill="none" stroke={PLATE.violet} strokeWidth="1.2" />}
      <path d={`M${sx0} ${ySnell.toFixed(2)}H${sx1}`} stroke={PLATE.blue} strokeWidth="2" />
      <circle cx={sx(beads.cycloid.x / span)} cy={ySnell} r="3.2" fill={PLATE.blue} stroke={PLATE.paper} strokeWidth="1" />

      {/* Bottom quantitative summary lines */}
      <text x="15" y="254" fontSize="11" fill={PLATE.blue} fontWeight="600">
        v/sin φ = √(4gR) = {cycloid.snellInvariant.toFixed(3)} m/s · θ_end = {cycloid.thetaEndDeg.toFixed(1)}°
      </text>
      <text x="15" y="270" fontSize="11" fill={PLATE.rose}>
        Tautochrone π√(R/g) = {cycloid.tautochroneTime.toFixed(3)} s
      </text>
      <text x="305" y="270" textAnchor="end" fontSize="11">
        Dip {cycloid.dip.toFixed(3)} m
      </text>
    </Plate>
  )
}
