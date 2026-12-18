import React from 'react'
import {
  APERTURE,
  PROBE_SPAN,
  apertureOnAxis,
  aragoState,
  formatScreenLength,
  nearAxisDiscIntensity,
  radialProfile,
} from '../../../../lib/lab/spatial/models/arago-spot'
import { PLATE, Plate, plotPoints, type PlateProps } from './plate'

/**
 * Linked ink-on-paper plate for the Arago spot.
 * - Top panel: the radial intensity profile I/I₀ against r/a from the axis to 1.5 radii, with the
 *   geometric edge at r = a, the unobstructed level and, behind the disc, the J₀² estimate.
 * - Bottom panel: on-axis intensity against Fresnel number N for the disc (flat at 1) and the
 *   hole (4 sin²(πN/2)), with the current N marked on both.
 */
export function AragoSpotDiagram({ params, fraction }: PlateProps) {
  const state = aragoState({ radius: params.radius, distance: params.distance, wavelength: params.wavelength, obstacle: params.obstacle }, fraction)
  const hole = state.obstacle === APERTURE
  const profile = radialProfile(state.N, state.obstacle, PROBE_SPAN)

  const xLeft = 42, xRight = 304

  // Top panel: I/I₀ against u = r/a.
  const topY0 = 50, topY1 = 118
  const yMax = hole ? (profile.peak > 2 ? 4 : 2) : 1.5
  const topTicks = yMax === 4 ? [0, 1, 2, 3, 4] : yMax === 2 ? [0, 1, 2] : [0, 0.5, 1, 1.5]
  const ux = (u: number) => xLeft + ((xRight - xLeft) * Math.min(PROBE_SPAN, Math.max(0, u))) / PROBE_SPAN
  const iy = (value: number) => topY1 - ((topY1 - topY0) * Math.min(yMax, Math.max(0, value))) / yMax
  const profilePts: [number, number][] = profile.u.map((u, i) => [ux(u), iy(profile.intensity[i])])
  const estimatePts: [number, number][] = []
  if (!hole) {
    const reach = Math.min(1, (3 * state.spotEstimateUm) / (state.radiusMm * 1000))
    for (let i = 0; i <= 90; i++) {
      const u = (reach * i) / 90
      estimatePts.push([ux(u), iy(nearAxisDiscIntensity(state.N, u))])
    }
  }
  const shadowFrom = hole ? ux(1) : xLeft
  const shadowTo = hole ? xRight : ux(1)
  const probeX = ux(state.probeU)
  const probeY = iy(state.probeIntensity)

  // Bottom panel: on-axis intensity against Fresnel number, in a six-wide window around N.
  const botY0 = 154, botY1 = 222
  const nLo = Math.max(0, 2 * Math.floor(state.N / 2) - 2)
  const nHi = nLo + 6
  const nx = (n: number) => xLeft + ((xRight - xLeft) * (Math.min(nHi, Math.max(nLo, n)) - nLo)) / (nHi - nLo)
  const ay = (value: number) => botY1 - ((botY1 - botY0) * Math.min(4, Math.max(0, value))) / 4
  const holePts: [number, number][] = []
  for (let i = 0; i <= 180; i++) {
    const n = nLo + ((nHi - nLo) * i) / 180
    holePts.push([nx(n), ay(apertureOnAxis(n))])
  }
  const activeX = nx(state.N)
  const selected = PLATE.olive
  const other = PLATE.blue

  const centre = hole
    ? `the on-axis intensity is ${state.apertureAxis.toFixed(3)} I₀ behind the hole and ${state.discAxis.toFixed(3)} I₀ behind the matching disc`
    : `the on-axis intensity is ${state.discAxis.toFixed(3)} I₀ behind the disc and ${state.apertureAxis.toFixed(3)} I₀ behind the matching hole`
  const ringText = hole
    ? `the first ${state.ring.kind} ring sits at ${formatScreenLength(state.ringRadiusUm)} with ${state.ring.intensity.toFixed(3)} I₀`
    : `the first dark ring sits at ${formatScreenLength(state.ringRadiusUm)} (J₀ estimate ${formatScreenLength(state.spotEstimateUm)})`
  const title = `With ${hole ? 'a hole' : 'an opaque disc'} of radius ${state.radiusMm.toFixed(2)} mm, a screen ${state.distanceM.toFixed(2)} m behind it and light of ${state.wavelengthNm.toFixed(0)} nm, the Fresnel number is N = ${state.N.toFixed(3)}: ${centre}, ${ringText}, and the detector at r = ${formatScreenLength(state.probeRadiusUm)} reads ${state.probeIntensity.toFixed(3)} I₀.`

  return (
    <Plate title={title} heading={hole ? 'A hole swings from 0 to 4' : 'A lit centre in the shadow'}>
      {/* Top panel: radial profile */}
      <text x="15" y="43" fontSize="11.5">Intensity I/I₀ across the screen</text>
      <text x="305" y="43" textAnchor="end" fontSize="11" fill={PLATE.muted}>N = {state.N.toFixed(3)}</text>
      <rect x={shadowFrom} y={topY0} width={shadowTo - shadowFrom} height={topY1 - topY0} fill={PLATE.violet} fillOpacity="0.1" />
      <rect x={xLeft} y={topY0} width={xRight - xLeft} height={topY1 - topY0} fill="none" stroke={PLATE.guide} />
      {topTicks.map(tick => {
        const y = iy(tick)
        return (
          <g key={tick}>
            <path d={`M${xLeft} ${y.toFixed(2)}H${xRight}`} stroke={tick === 1 ? PLATE.muted : PLATE.guide} strokeOpacity={tick === 1 ? 0.9 : 0.55} strokeDasharray={tick === 1 ? '4 3' : undefined} />
            <text x={xLeft - 5} y={y + 3.5} textAnchor="end" fontSize="10.5">{tick}</text>
          </g>
        )
      })}
      <path d={`M${ux(1).toFixed(2)} ${topY0}V${topY1}`} stroke={PLATE.violet} strokeDasharray="2 3" />
      <text x={ux(1) + (hole ? 4 : -4)} y={topY0 + 11} textAnchor={hole ? 'start' : 'end'} fontSize="10" fill={PLATE.violet}>geometric shadow</text>
      {/* Behind a disc the lit side overshoots I₀ at the right-hand end, so the label sits by the edge. */}
      <text x={hole ? xRight - 3 : ux(1) + 5} y={iy(1) - 4} textAnchor={hole ? 'end' : 'start'} fontSize="10" fill={PLATE.muted}>I₀</text>
      {estimatePts.length > 0 && <polyline points={plotPoints(estimatePts)} fill="none" stroke={other} strokeWidth="1.2" strokeDasharray="3 2.5" />}
      <polyline points={plotPoints(profilePts)} fill="none" stroke={selected} strokeWidth="1.7" />
      <path d={`M${probeX.toFixed(2)} ${topY0}V${topY1}`} stroke={PLATE.copper} strokeOpacity="0.4" strokeDasharray="1.5 2.5" />
      <circle cx={probeX} cy={probeY} r="4.2" fill={PLATE.copper} stroke={PLATE.paper} strokeWidth="1.5" />
      {[0, 0.5, 1, 1.5].map(tick => (
        <text key={tick} x={ux(tick)} y="130" textAnchor="middle" fontSize="10.5" fill={tick === 1 ? PLATE.violet : PLATE.ink} fontWeight={tick === 1 ? '600' : undefined}>
          {tick === 0 ? 'axis' : tick === 1 ? 'r = a' : `${tick}a`}
        </text>
      ))}

      {/* Bottom panel: on-axis intensity against Fresnel number */}
      <text x="15" y="147" fontSize="11.5">On-axis I/I₀ against Fresnel number N</text>
      <rect x={xLeft} y={botY0} width={xRight - xLeft} height={botY1 - botY0} fill="none" stroke={PLATE.guide} />
      {[0, 2, 4].map(tick => {
        const y = ay(tick)
        return (
          <g key={tick}>
            <path d={`M${xLeft} ${y.toFixed(2)}H${xRight}`} stroke={PLATE.guide} strokeOpacity="0.55" />
            <text x={xLeft - 5} y={y + 3.5} textAnchor="end" fontSize="10.5">{tick}</text>
          </g>
        )
      })}
      <text x={xLeft - 5} y={ay(1) + 3.5} textAnchor="end" fontSize="10.5">1</text>
      <path d={`M${activeX.toFixed(2)} ${botY0}V${botY1}`} stroke={PLATE.copper} strokeOpacity="0.4" strokeDasharray="1.5 2.5" />
      <polyline points={plotPoints(holePts)} fill="none" stroke={hole ? selected : other} strokeWidth={hole ? 1.7 : 1.2} strokeDasharray={hole ? undefined : '3 2.5'} />
      <path d={`M${xLeft} ${ay(1).toFixed(2)}H${xRight}`} stroke={hole ? other : selected} strokeWidth={hole ? 1.2 : 1.7} strokeDasharray={hole ? '3 2.5' : undefined} />
      <text x={xRight - 3} y={ay(1) - 4} textAnchor="end" fontSize="10" fill={hole ? other : selected}>disc</text>
      <text x={nx(nLo + 5.5)} y={ay(3.3)} fontSize="10" fill={hole ? selected : other}>hole</text>
      <circle cx={activeX} cy={ay(hole ? state.discAxis : state.apertureAxis)} r="3.2" fill={PLATE.paper} stroke={PLATE.copper} strokeWidth="1.4" />
      <circle cx={activeX} cy={ay(state.axis)} r="4.2" fill={PLATE.copper} stroke={PLATE.paper} strokeWidth="1.5" />
      {Array.from({ length: 7 }, (_, i) => nLo + i).map(n => (
        <text key={n} x={nx(n)} y="234" textAnchor="middle" fontSize="10.5">{n}</text>
      ))}

      {/* Footer */}
      <text x="15" y="253" fontSize="11" fill={PLATE.copper} fontWeight="600">
        N = {state.N.toFixed(3)} · on axis: disc {state.discAxis.toFixed(3)}, hole {state.apertureAxis.toFixed(3)}
      </text>
      <text x="15" y="269" fontSize="11" fill={PLATE.teal}>
        {hole
          ? `${state.ring.kind} ring ${formatScreenLength(state.ringRadiusUm)} · ${state.ring.intensity.toFixed(3)} I₀`
          : `dark ring ${formatScreenLength(state.ringRadiusUm)} · J₀² gives ${formatScreenLength(state.spotEstimateUm)}`}
      </text>
      <text x="305" y="269" textAnchor="end" fontSize="11" fill={PLATE.muted}>
        detector {state.probeU.toFixed(2)} a
      </text>
    </Plate>
  )
}
