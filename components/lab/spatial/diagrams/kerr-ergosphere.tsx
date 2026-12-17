import React from 'react'
import {
  iscoRadius, kerrState, penroseEfficiency, staticLimitRadius,
  type OrbitSense,
} from '../../../../lib/lab/spatial/models/kerr-ergosphere'
import { PLATE, Plate, plotPoints, type PlateProps } from './plate'

const signed = (value: number, digits: number) => `${value < 0 ? '−' : value > 0 ? '+' : ''}${Math.abs(value).toFixed(digits)}`

/** Spin sample grid dense near a → 1 so steep square-root edges stay crisp. */
const SPIN_GRID: number[] = Array.from({ length: 65 }, (_, i) => {
  const u = i / 64
  return 1 - (1 - u) * (1 - u)
})

const PROGRADE_CURVE_SAMPLES = SPIN_GRID.map(a => ({ a, r: iscoRadius(a, 1) }))
const RETROGRADE_CURVE_SAMPLES = SPIN_GRID.map(a => ({ a, r: iscoRadius(a, -1) }))
const PENROSE_CURVE_SAMPLES = SPIN_GRID.map(a => ({ a, pct: penroseEfficiency(a) * 100 }))

/**
 * Two-panel ink-on-paper plate linked to the Kerr ergosphere Lab:
 * - Top: Boyer-Lindquist meridian cross-section showing the oblate event horizon r_+,
 *   the pumpkin-shaped ergosphere r_erg(θ) touching at the poles and bulging to 2M at the equator,
 *   the prograde ISCO radius, and the active equatorial probe.
 * - Bottom: prograde and retrograde ISCO radii (left axis, M) and reversible Penrose maximum
 *   extractable energy fraction η_Penrose (right axis, %) against dimensionless spin a/M.
 */
export function KerrErgosphereDiagram({ params, fraction }: PlateProps) {
  const sense: OrbitSense = (params.sense ?? 1) < 0 ? -1 : 1
  const state = kerrState({ spin: params.spin, radius: params.radius, sense }, fraction)
  const a = state.controls.spin
  const rProbe = state.controls.radius

  // Top panel: symmetric Boyer-Lindquist meridian cross-section (ρ, Z) in M, equal scale 17.5 px/M.
  const cx = 160
  const cy = 89
  const scale = 17.5
  const mx = (rho: number) => cx + rho * scale
  const my = (z: number) => cy - z * scale

  // Closed meridian outlines for the ergosphere and event horizon (right half θ: 0→π, left half π→0).
  const nMerid = 48
  const ergOutline: [number, number][] = []
  const horOutline: [number, number][] = []
  const rhoHorEq = Math.sqrt(state.rPlus * state.rPlus + a * a)
  for (let i = 0; i <= nMerid; i++) {
    const theta = (Math.PI * i) / nMerid
    const rErg = staticLimitRadius(theta, a)
    const rhoErg = Math.sqrt(rErg * rErg + a * a) * Math.sin(theta)
    ergOutline.push([mx(rhoErg), my(rErg * Math.cos(theta))])
    horOutline.push([mx(rhoHorEq * Math.sin(theta)), my(state.rPlus * Math.cos(theta))])
  }
  for (let i = nMerid - 1; i >= 0; i--) {
    const theta = (Math.PI * i) / nMerid
    const rErg = staticLimitRadius(theta, a)
    const rhoErg = Math.sqrt(rErg * rErg + a * a) * Math.sin(theta)
    ergOutline.push([mx(-rhoErg), my(rErg * Math.cos(theta))])
    horOutline.push([mx(-rhoHorEq * Math.sin(theta)), my(state.rPlus * Math.cos(theta))])
  }

  const probeRho = Math.sqrt(rProbe * rProbe + a * a)
  const probeX = mx(probeRho)
  const proIscoRho = Math.sqrt(state.rIscoPro * state.rIscoPro + a * a)
  const proIscoX = mx(proIscoRho)

  // Bottom panel: spin a/M ∈ [0, 1] across x ∈ [46, 270]; ISCO ∈ [0, 9] M and η ∈ [0, 30]% across y ∈ [226, 162].
  const sx = (spin: number) => 46 + 224 * Math.min(1, Math.max(0, spin))
  const ry = (r: number) => 226 - (64 * Math.min(9, Math.max(0, r))) / 9
  const ey = (pct: number) => 226 - (64 * Math.min(30, Math.max(0, pct))) / 30

  const ax = sx(a)
  const proY = ry(state.rIscoPro)
  const retroY = ry(state.rIscoRetro)
  const etaPct = state.etaPenrose * 100
  const etaY = ey(etaPct)
  const eqLimitY = ry(2)

  const zoneLabel = state.probe.zone === 'ergosphere'
    ? 'inside ergo'
    : state.probe.zone === 'static-limit'
      ? 'static limit'
      : state.probe.zone === 'horizon'
        ? 'inside r_+'
        : 'outside ergo'
  const zoneColor = state.probe.zone === 'exterior'
    ? PLATE.teal
    : state.probe.zone === 'horizon'
      ? PLATE.violet
      : PLATE.copper
  const activeSenseText = sense === 1 ? 'prograde' : 'retrograde'
  const activeIscoColor = sense === 1 ? PLATE.teal : PLATE.rose

  const probeSummary = state.probe.insideHorizon
    ? `At r = ${rProbe.toFixed(2)} M, the probe lies inside the horizon r_+ = ${state.rPlus.toFixed(3)} M with g_tt = ${signed(state.probe.metric.gtt, 3)}.`
    : `At r = ${rProbe.toFixed(2)} M (${zoneLabel}), g_tt = ${signed(state.probe.metric.gtt, 3)}, ZAMO frame dragging is ω = ${state.probe.omega.toFixed(3)} M⁻¹, and allowed angular speeds start at Ω_min = ${signed(state.probe.omegaMin, 3)} M⁻¹.`

  const title = `Kerr black hole with spin a/M = ${a.toFixed(3)} has outer horizon r_+ = ${state.rPlus.toFixed(3)} M, equatorial static limit 2.000 M, ${activeSenseText} ISCO ${state.activeIsco.radius.toFixed(2)} M (prograde ${state.rIscoPro.toFixed(2)} M, retrograde ${state.rIscoRetro.toFixed(2)} M), irreducible mass M_irr = ${state.mIrr.toFixed(3)} M, and Penrose max extraction ${etaPct.toFixed(2)}%. ${probeSummary}`

  return <Plate title={title} heading="Ergosphere & Penrose bound">
    <text x="15" y="42" fontSize="11">
      Meridian slice · <tspan fill={PLATE.violet} fontWeight="600">r_+</tspan> and <tspan fill={PLATE.copper} fontWeight="600">r_erg(θ)</tspan> (M)
    </text>
    <rect x="15" y="49" width="290" height="80" fill="none" stroke={PLATE.guide} />
    <path d={`M${cx} 49V129`} stroke={PLATE.guide} strokeDasharray="2 3" />
    <path d={`M15 ${cy}H305`} stroke={PLATE.guide} strokeDasharray="2 3" />

    <polygon points={plotPoints(ergOutline)} fill={PLATE.copper} fillOpacity="0.18" stroke={PLATE.copper} strokeWidth="1.6" />
    <polygon points={plotPoints(horOutline)} fill={PLATE.violet} fillOpacity="0.30" stroke={PLATE.violet} strokeWidth="1.6" />
    <circle cx={cx} cy={my(state.rPlus).toFixed(2)} r="2.3" fill={PLATE.violet} />
    <circle cx={cx} cy={my(-state.rPlus).toFixed(2)} r="2.3" fill={PLATE.violet} />

    {/* Prograde ISCO tick and equatorial probe marker on +ρ half-axis */}
    <path d={`M${proIscoX.toFixed(2)} ${(cy - 7).toFixed(2)}V${(cy + 7).toFixed(2)}`} stroke={PLATE.teal} strokeWidth="1.8" />
    <circle cx={probeX.toFixed(2)} cy={cy} r="4" fill={PLATE.ink} stroke={PLATE.paper} strokeWidth="1.5" />

    {/* Top-panel callouts placed in clear outer margins */}
    <text x="21" y="63" fontSize="10.5" fill={PLATE.violet} fontWeight="600">r_+ {state.rPlus.toFixed(3)} M</text>
    <text x="21" y="77" fontSize="10.5" fill={PLATE.copper} fontWeight="600">r_erg eq 2.00 M</text>
    <text x="21" y="121" fontSize="10.5" fill={PLATE.muted}>{a < 0.005 ? 'sphere (a = 0)' : 'touch at poles'}</text>

    <text x="299" y="63" textAnchor="end" fontSize="10.5" fill={PLATE.ink} fontWeight="600">probe {rProbe.toFixed(2)} M</text>
    <text x="299" y="77" textAnchor="end" fontSize="10.5" fill={zoneColor} fontWeight="600">{zoneLabel}</text>
    <text x="299" y="121" textAnchor="end" fontSize="10.5" fill={PLATE.teal}>pro ISCO {state.rIscoPro.toFixed(2)} M</text>

    {[0, 2, 4, 6].map(rho => <g key={rho}>
      <path d={`M${mx(rho).toFixed(2)} 126V129`} stroke={PLATE.ink} strokeOpacity="0.5" />
      <text x={mx(rho).toFixed(2)} y="140" textAnchor="middle" fontSize="10.5">{rho === 6 ? '6 M' : String(rho)}</text>
    </g>)}

    {/* Bottom panel: ISCO radii (left) and Penrose efficiency % (right) vs spin a/M */}
    <text x="15" y="153" fontSize="11">
      <tspan fill={PLATE.teal} fontWeight="600">r_ISCO pro</tspan> · <tspan fill={PLATE.rose} fontWeight="600">retro</tspan> (M) &amp; <tspan fill={PLATE.copper} fontWeight="600">η_Penrose</tspan> (%) vs a/M
    </text>
    <rect x="46" y="162" width="224" height="64" fill="none" stroke={PLATE.guide} />
    {[3, 6].map(r => <path key={r} d={`M46 ${ry(r).toFixed(2)}H270`} stroke={PLATE.guide} strokeOpacity="0.45" />)}
    <path d={`M46 ${eqLimitY.toFixed(2)}H270`} stroke={PLATE.copper} strokeDasharray="3 2" strokeOpacity="0.65" />

    {[0, 3, 6, 9].map(r => <text key={r} x="41" y={(ry(r) + 3.5).toFixed(2)} textAnchor="end" fontSize="10.5">{r}</text>)}
    {[0, 15, 30].map(pct => <text key={pct} x="275" y={(ey(pct) + 3.5).toFixed(2)} textAnchor="start" fontSize="10.5" fill={PLATE.copper}>{pct}%</text>)}
    {[0, 0.25, 0.5, 0.75, 1].map(spinTick => <text
      key={spinTick}
      x={sx(spinTick).toFixed(2)}
      y="238"
      textAnchor={spinTick === 1 ? 'end' : 'middle'}
      fontSize="10.5"
    >
      {spinTick === 0 || spinTick === 1 ? String(spinTick) : spinTick.toFixed(2)}
    </text>)}

    <polyline points={plotPoints(RETROGRADE_CURVE_SAMPLES.map(p => [sx(p.a), ry(p.r)]))} fill="none" stroke={PLATE.rose} strokeWidth="1.7" />
    <polyline points={plotPoints(PROGRADE_CURVE_SAMPLES.map(p => [sx(p.a), ry(p.r)]))} fill="none" stroke={PLATE.teal} strokeWidth="1.7" />
    <polyline points={plotPoints(PENROSE_CURVE_SAMPLES.map(p => [sx(p.a), ey(p.pct)]))} fill="none" stroke={PLATE.copper} strokeWidth="1.6" strokeDasharray="4 2" />

    <path d={`M${ax.toFixed(2)} 162V226`} stroke={PLATE.ink} strokeOpacity="0.45" strokeDasharray="2 2" />
    <circle cx={ax.toFixed(2)} cy={retroY.toFixed(2)} r={sense === -1 ? '4.2' : '3'} fill={sense === -1 ? PLATE.rose : PLATE.paper} stroke={sense === -1 ? PLATE.paper : PLATE.rose} strokeWidth="1.5" />
    <circle cx={ax.toFixed(2)} cy={proY.toFixed(2)} r={sense === 1 ? '4.2' : '3'} fill={sense === 1 ? PLATE.teal : PLATE.paper} stroke={sense === 1 ? PLATE.paper : PLATE.teal} strokeWidth="1.5" />
    <circle cx={ax.toFixed(2)} cy={etaY.toFixed(2)} r="3.8" fill={PLATE.copper} stroke={PLATE.paper} strokeWidth="1.4" />

    <text x="15" y="254" fontSize="11" fill={PLATE.copper} fontWeight="600">
      a/M {a.toFixed(3)} · r_+ {state.rPlus.toFixed(3)} M · η {etaPct.toFixed(2)}%
    </text>
    <text x="305" y="254" textAnchor="end" fontSize="11" fill={PLATE.violet}>
      M_irr {state.mIrr.toFixed(3)} M
    </text>
    <text x="15" y="271" fontSize="11" fill={activeIscoColor} fontWeight="600">
      ISCO pro {state.rIscoPro.toFixed(2)} · retro {state.rIscoRetro.toFixed(2)} M
    </text>
    <text x="305" y="271" textAnchor="end" fontSize="11" fill={PLATE.ink}>
      g_tt {signed(state.probe.metric.gtt, 3)} · ω {state.probe.omega.toFixed(3)}
    </text>
  </Plate>
}
