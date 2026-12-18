import React from 'react'
import {
  TIME_WINDOW_GYR, clipRuns, horizonState, profileOf, velocityCurve,
  type HorizonFrame, type Profile,
} from '../../../../lib/lab/spatial/models/cosmic-horizons-light-cone'
import { PLATE, Plate, plotPoints, type PlateProps } from './plate'

/** Distance axis of the section, Gly, for proper and comoving coordinates. */
const SECTION_RANGE_GLY: Record<HorizonFrame, number> = { 0: 20, 1: 65 }
const SECTION_TICKS_GLY: Record<HorizonFrame, number[]> = { 0: [0, 5, 10, 15, 20], 1: [0, 20, 40, 60] }
/** Redshift axis of the velocity panel (logarithmic) and its speed range in units of c. */
const Z_MIN = 0.2
const Z_MAX = 10
const V_MAX = 5

const LEFT = 40
const RIGHT = 305
const TOP_A = 48
const BOTTOM_A = 166
const TOP_B = 197
const BOTTOM_B = 245

/**
 * Two-panel ink-on-paper plate linked to the cosmic horizons Lab.
 * - Top: the 3D diagram in section, radius from us against cosmic time, with the past light cone,
 *   the Hubble sphere, both horizons, redshift marks on the cone, the highlighted galaxy and the
 *   time slice. It follows the Lab's proper or comoving distance choice.
 * - Bottom: recession speed H D against redshift, today and when the light left, with the v = c
 *   crossings that the 3D scene can only show as intersections.
 */
export function CosmicHorizonsLightConeDiagram({ params, fraction }: PlateProps) {
  const frame: HorizonFrame = (params.frame ?? 0) >= 0.5 ? 1 : 0
  const state = horizonState({ omegaM: params.omegaM, h0: params.h0, redshift: params.redshift, frame }, fraction)
  const { summary, galaxy, slice, samples, ticks } = state
  const comoving = frame === 1
  const range = SECTION_RANGE_GLY[frame]

  const sx = (distance: number) => LEFT + ((RIGHT - LEFT) * distance) / range
  const sy = (tGyr: number) => BOTTOM_A - ((BOTTOM_A - TOP_A) * tGyr) / TIME_WINDOW_GYR
  const trace = (profile: Profile) => clipRuns(profile, range).map(run => plotPoints(run.map(point => [sx(point.r), sy(point.t)])))

  const cone = profileOf(samples, 'cone', frame)
  const worldline: Profile = samples.map(sample => ({ t: sample.tGyr, r: comoving ? galaxy.comovingGly : sample.a * galaxy.comovingGly }))
  const emitRadius = comoving ? galaxy.comovingGly : galaxy.emitGly
  const lightPath: Profile = [{ t: galaxy.tEmitGyr, r: emitRadius }, ...cone.filter(point => point.t > galaxy.tEmitGyr)]

  const sliceScale = comoving ? 1 : slice.a
  const sliceCone = sliceScale * slice.coneChi
  const sliceHubble = sliceScale * slice.hubbleChi
  const todayY = sy(summary.ageGyr)

  // Bottom panel: log redshift across, recession speed in units of c up.
  const zx = (z: number) => LEFT + ((RIGHT - LEFT) * Math.log(Math.min(Z_MAX, Math.max(Z_MIN, z)) / Z_MIN)) / Math.log(Z_MAX / Z_MIN)
  const vy = (v: number) => BOTTOM_B - ((BOTTOM_B - TOP_B) * Math.min(V_MAX, Math.max(0, v))) / V_MAX
  const curve = velocityCurve(state.cosmology, Z_MIN, Z_MAX)
  const galaxyX = zx(galaxy.z)

  const horizonText = summary.eventHorizonGly === null ? 'no event horizon' : `event horizon ${summary.eventHorizonGly.toFixed(2)} Gly`
  const sliceText = Number.isFinite(slice.lightDrift)
    ? `On the slice at t = ${slice.tGyr.toFixed(2)} Gyr the cone is ${sliceCone.toFixed(2)} Gly and the Hubble sphere ${sliceHubble.toFixed(2)} Gly in ${comoving ? 'comoving' : 'proper'} distance, and ${Math.abs(slice.lightDrift) < 0.005 ? 'the incoming light stands still' : `the incoming light changes its proper distance at ${slice.lightDrift < 0 ? '−' : '+'}${Math.abs(slice.lightDrift).toFixed(2)} c`}.`
    : 'The slice sits on the Big Bang, where every proper radius is zero.'
  const title = `Flat universe with Ω_m = ${state.controls.omegaM.toFixed(3)} and H₀ = ${state.controls.h0.toFixed(1)} km/s/Mpc is ${summary.ageGyr.toFixed(2)} Gyr old, with Hubble radius ${summary.hubbleRadiusGly.toFixed(2)} Gly, particle horizon ${summary.particleHorizonGly.toFixed(2)} Gly and ${horizonText}. The past light cone reaches its widest radius, ${summary.turn.properGly.toFixed(2)} Gly, at z = ${summary.turn.z.toFixed(2)} (t = ${summary.turn.tGyr.toFixed(2)} Gyr), where it crosses the Hubble sphere, and galaxies beyond z = ${summary.zLuminalNow.toFixed(2)} recede faster than light today. The galaxy at z = ${galaxy.z.toFixed(1)} sent its light from ${galaxy.emitGly.toFixed(2)} Gly while receding at ${galaxy.vEmit.toFixed(2)} c and is now ${galaxy.comovingGly.toFixed(2)} Gly away receding at ${galaxy.vNow.toFixed(2)} c. ${sliceText}`

  return <Plate title={title} heading="Horizons in section">
    <text x="15" y="42" fontSize="11">
      <tspan fill={PLATE.copper} fontWeight="600">Light cone</tspan> · <tspan fill={PLATE.teal} fontWeight="600">Hubble sphere</tspan> · <tspan fill={PLATE.violet} fontWeight="600">event</tspan> · <tspan fill={PLATE.rose} fontWeight="600">particle</tspan> horizon
    </text>
    <rect x={LEFT} y={TOP_A} width={RIGHT - LEFT} height={BOTTOM_A - TOP_A} fill="none" stroke={PLATE.guide} />
    {[10, 20].map(t => <path key={t} d={`M${LEFT} ${sy(t).toFixed(2)}H${RIGHT}`} stroke={PLATE.guide} strokeOpacity="0.4" />)}
    {[0, 10, 20].map(t => <text key={t} x={LEFT - 4} y={(sy(t) + 3.5).toFixed(2)} textAnchor="end" fontSize="10.5">{t === 20 ? '20 Gyr' : String(t)}</text>)}
    {SECTION_TICKS_GLY[frame].map((d, i, all) => <g key={d}>
      <path d={`M${sx(d).toFixed(2)} ${BOTTOM_A - 3}V${BOTTOM_A}`} stroke={PLATE.ink} strokeOpacity="0.5" />
      <text x={sx(d).toFixed(2)} y={BOTTOM_A + 11} textAnchor={i === all.length - 1 && d === range ? 'end' : 'middle'} fontSize="10.5">{i === all.length - 1 ? `${d} Gly` : String(d)}</text>
    </g>)}
    <text x={RIGHT} y="25" textAnchor="end" fontSize="10.5" fill={PLATE.muted}>{comoving ? 'comoving distance' : 'proper distance'}</text>

    <path d={`M${LEFT} ${todayY.toFixed(2)}H${RIGHT}`} stroke={PLATE.muted} strokeOpacity="0.7" strokeDasharray="3 3" />
    <text x={RIGHT - 4} y={(todayY - 3.5).toFixed(2)} textAnchor="end" fontSize="10.5" fill={PLATE.muted}>today</text>

    {trace(profileOf(samples, 'particle', frame)).map((points, i) => <polyline key={`p${i}`} points={points} fill="none" stroke={PLATE.rose} strokeWidth="1.6" />)}
    {trace(profileOf(samples, 'event', frame)).map((points, i) => <polyline key={`e${i}`} points={points} fill="none" stroke={PLATE.violet} strokeWidth="1.6" />)}
    {trace(profileOf(samples, 'hubble', frame)).map((points, i) => <polyline key={`h${i}`} points={points} fill="none" stroke={PLATE.teal} strokeWidth="1.6" />)}
    {trace(cone).map((points, i) => <polyline key={`c${i}`} points={points} fill="none" stroke={PLATE.copper} strokeWidth="2.6" strokeLinejoin="round" />)}
    {trace(worldline).map((points, i) => <polyline key={`w${i}`} points={points} fill="none" stroke={PLATE.ink} strokeWidth="1.2" strokeDasharray="4 2" />)}
    {trace(lightPath).map((points, i) => <polyline key={`l${i}`} points={points} fill="none" stroke={PLATE.ink} strokeWidth="1.1" />)}

    {/* The time slice and the highlighted galaxy's emission event */}
    <path d={`M${LEFT} ${sy(slice.tGyr).toFixed(2)}H${RIGHT}`} stroke={PLATE.ink} strokeOpacity="0.55" strokeDasharray="1.5 2.5" />
    {/* Redshift marks on the cone, labelled where they clear the crowded early epochs */}
    {ticks.map(tick => {
      const radius = comoving ? tick.coneChi : tick.a * tick.coneChi
      if (radius > range) return null
      const x = sx(radius)
      const y = sy(tick.tGyr)
      const labelled = BOTTOM_A - y >= 14
      const text = tick.z === 0.5 ? 'z 0.5' : String(tick.z)
      return <g key={tick.z}>
        <circle cx={x.toFixed(2)} cy={y.toFixed(2)} r="2.1" fill={PLATE.paper} stroke={PLATE.copper} strokeWidth="1.2" />
        {labelled && <text x={(comoving ? x + 6 : x - 6).toFixed(2)} y={(y + 3.5).toFixed(2)} textAnchor={comoving ? 'start' : 'end'} fontSize="10.5" fill={PLATE.copper} stroke={PLATE.paper} strokeWidth="3" paintOrder="stroke">{text}</text>}
      </g>
    })}

    {sliceHubble <= range && <circle cx={sx(sliceHubble).toFixed(2)} cy={sy(slice.tGyr).toFixed(2)} r="3.6" fill="none" stroke={PLATE.teal} strokeWidth="1.5" />}
    {sliceCone <= range && <circle cx={sx(sliceCone).toFixed(2)} cy={sy(slice.tGyr).toFixed(2)} r="1.9" fill={PLATE.ink} />}
    {emitRadius <= range && <circle cx={sx(emitRadius).toFixed(2)} cy={sy(galaxy.tEmitGyr).toFixed(2)} r="3.4" fill={PLATE.ink} stroke={PLATE.paper} strokeWidth="1.3" />}

    {/* Bottom panel: recession speed against redshift */}
    <text x="15" y="190" fontSize="11">
      Recession speed (c): <tspan fill={PLATE.blue} fontWeight="600">today</tspan> · <tspan fill={PLATE.olive} fontWeight="600">when the light left</tspan>
    </text>
    <rect x={LEFT} y={TOP_B} width={RIGHT - LEFT} height={BOTTOM_B - TOP_B} fill="none" stroke={PLATE.guide} />
    <path d={`M${LEFT} ${vy(1).toFixed(2)}H${RIGHT}`} stroke={PLATE.teal} strokeDasharray="4 2" strokeWidth="1.3" />
    <text x={LEFT + 4} y={(vy(1) - 3).toFixed(2)} fontSize="10.5" fill={PLATE.teal} fontWeight="600">v = c</text>
    {[0, 2, 4].map(v => <text key={v} x={LEFT - 4} y={(vy(v) + 3.5).toFixed(2)} textAnchor="end" fontSize="10.5">{v === 4 ? '4 c' : String(v)}</text>)}
    {[0.2, 0.5, 1, 2, 5, 10].map(z => <g key={z}>
      <path d={`M${zx(z).toFixed(2)} ${BOTTOM_B - 3}V${BOTTOM_B}`} stroke={PLATE.ink} strokeOpacity="0.5" />
      <text x={zx(z).toFixed(2)} y={BOTTOM_B + 11} textAnchor={z === 10 ? 'end' : 'middle'} fontSize="10.5">{z === 10 ? 'z = 10' : String(z)}</text>
    </g>)}
    <polyline points={plotPoints(curve.map(point => [zx(point.z), vy(point.vEmit)]))} fill="none" stroke={PLATE.olive} strokeWidth="1.7" />
    <polyline points={plotPoints(curve.map(point => [zx(point.z), vy(point.vNow)]))} fill="none" stroke={PLATE.blue} strokeWidth="1.7" />
    <path d={`M${galaxyX.toFixed(2)} ${TOP_B}V${BOTTOM_B}`} stroke={PLATE.ink} strokeOpacity="0.5" strokeDasharray="2 2" />
    <circle cx={zx(summary.turn.z).toFixed(2)} cy={vy(1).toFixed(2)} r="3.1" fill={PLATE.paper} stroke={PLATE.olive} strokeWidth="1.5" />
    <circle cx={zx(summary.zLuminalNow).toFixed(2)} cy={vy(1).toFixed(2)} r="3.1" fill={PLATE.paper} stroke={PLATE.blue} strokeWidth="1.5" />
    <circle cx={galaxyX.toFixed(2)} cy={vy(galaxy.vEmit).toFixed(2)} r="3.4" fill={PLATE.olive} stroke={PLATE.paper} strokeWidth="1.3" />
    <circle cx={galaxyX.toFixed(2)} cy={vy(galaxy.vNow).toFixed(2)} r="3.4" fill={PLATE.blue} stroke={PLATE.paper} strokeWidth="1.3" />

    <text x={LEFT + 5} y={TOP_B + 12} fontSize="10.5" fill={PLATE.ink} stroke={PLATE.paper} strokeWidth="3" paintOrder="stroke">
      z {galaxy.z.toFixed(1)}: <tspan fill={PLATE.olive} fontWeight="600">{galaxy.vEmit.toFixed(2)} c then</tspan> · <tspan fill={PLATE.blue} fontWeight="600">{galaxy.vNow.toFixed(2)} c now</tspan>
    </text>
    <text x="15" y="272" fontSize="11" fill={PLATE.copper} fontWeight="600">
      Widest {summary.turn.properGly.toFixed(2)} Gly at z {summary.turn.z.toFixed(2)}
    </text>
    <text x="305" y="272" textAnchor="end" fontSize="11" fill={PLATE.blue} fontWeight="600">
      v = c today at z {summary.zLuminalNow.toFixed(2)}
    </text>
  </Plate>
}
