import React from 'react'
import {
  dandelinState, eccentricity, fixed, sectionArcs, type DandelinGeometry, type DandelinState,
} from '../../../../lib/lab/spatial/models/dandelin-spheres'
import { PLATE, Plate, plotPoints, type PlateProps } from './plate'

/** True-shape panel in plate pixels. */
const PANEL = { left: 15, right: 305, top: 50, bottom: 158 }
/** Eccentricity-law panel in plate pixels: β from 0° to 90° across, e from 0 to 1.4 up. */
const LAW = { left: 44, right: 300, top: 180, bottom: 226, eMax: 1.4 }

type Frame = { scale: number; uMid: number; directrix1: boolean; directrix2: boolean; focus2: boolean }

/**
 * Choose the in-plane window. Extents are measured from the near focus F₁ in units of the semi-latus
 * rectum ℓ = d tan α, which does not change as the plane tilts.
 */
function frameFor(g: DandelinGeometry): Frame {
  const l = g.semiLatus
  const e = g.eccentricity
  const twoC = g.linearEccentricity === null ? 0 : 2 * g.linearEccentricity
  let left = l / (1 + e)
  let right = 2.2 * l
  let half = 2.2 * l
  let directrix1 = e > 0
  let directrix2 = false
  let focus2 = false
  if (g.kind === 'circle') {
    left = l; right = l; half = l; directrix1 = false; focus2 = true
  } else if (g.kind === 'ellipse') {
    directrix1 = l / e <= 2.6 * l
    if (directrix1) left = l / e
    const farVertex = l / (1 - e)
    const farDirectrix = twoC + l / e
    directrix2 = directrix1 && farDirectrix <= 7 * l
    right = Math.min(7 * l, directrix2 ? farDirectrix : farVertex)
    focus2 = twoC <= right
    half = Math.min(g.semiMinor ?? l, 2.2 * l)
  } else if (g.kind === 'parabola') {
    left = l; right = 4 * l
  } else {
    left = l / e
    focus2 = twoC + 0.9 * l <= 9 * l
    if (focus2) left = twoC + 0.9 * l
    directrix2 = focus2
  }
  const width = left + right + 0.6 * l
  const height = 2 * (half + 0.25 * l)
  return {
    scale: Math.min((PANEL.right - PANEL.left) / width, (PANEL.bottom - PANEL.top) / height),
    uMid: g.sphere1.focusU + (right - left) / 2,
    directrix1,
    directrix2,
    focus2,
  }
}

const KIND_PHRASE = { circle: 'a circle', ellipse: 'an ellipse', parabola: 'a parabola', hyperbola: 'a hyperbola' } as const

/**
 * The invariant first, then its two parts, each rounded on its own. A chain such as "a + b = c" is
 * never printed: at the near vertex 0.3660 + 1.3660 would contradict the rounded total 1.7321.
 */
function relationText({ point, focal }: DandelinState, named = false) {
  if (!point || !focal) return 'P is at infinity on this generator'
  if (focal.mode === 'single') return `PF₁ = ${fixed(point.pf1, 4)}, with no second focus`
  const [one, two] = named ? ['PF₁ ', 'PF₂ '] : ['', '']
  const parts = `(${one}${fixed(point.pf1, 4)}, ${two}${fixed(point.pf2 ?? 0, 4)})`
  return focal.mode === 'sum'
    ? `PF₁ + PF₂ = ${fixed(focal.value, 4)} ${parts}`
    : `|PF₁ − PF₂| = ${fixed(focal.value, 4)} ${parts}`
}

/**
 * Linked plate for the Dandelin spheres Lab.
 * Top panel: the section in its own plane, seen square-on from the apex side, with both foci, both
 * directrices, the semi-latus rectum and the moving point P with PF₁, PF₂ and PD₁.
 * Bottom panel: the law e = cos β / cos α across every plane angle for the current cone, with the
 * crossing e = 1 at β = α that separates hyperbolas from ellipses.
 */
export function DandelinSpheresDiagram({ params, fraction }: PlateProps) {
  const state = dandelinState({ alphaDeg: params.alpha, betaDeg: params.beta, offset: params.offset }, fraction)
  const { geometry: g, point } = state
  const { sphere1, sphere2 } = g
  const frame = frameFor(g)
  const midX = (PANEL.left + PANEL.right) / 2
  const midY = (PANEL.top + PANEL.bottom) / 2
  const px = (u: number) => midX + frame.scale * (u - frame.uMid)
  const py = (v: number) => midY - frame.scale * v
  const within = (x: number, y: number) => x >= PANEL.left + 4 && x <= PANEL.right - 4 && y >= PANEL.top + 4 && y <= PANEL.bottom - 4

  // Sample far enough along each nappe that every arc leaves the window before it stops.
  const arcs = sectionArcs(g, Math.abs(sphere1.slant) + 16 * g.semiLatus, 240)
    .map(arc => arc.points.map(p => [px(p.u), py(p.v)] as [number, number]))

  const f1x = px(sphere1.focusU)
  const f2x = sphere2 ? px(sphere2.focusU) : null
  const d1x = sphere1.directrixU !== null && frame.directrix1 ? px(sphere1.directrixU) : null
  const d2x = sphere2 && sphere2.directrixU !== null && frame.directrix2 ? px(sphere2.directrixU) : null
  const pxy = point ? [px(point.u), py(point.v)] as const : null
  const pVisible = pxy !== null && within(pxy[0], pxy[1])

  const bx = (betaDeg: number) => LAW.left + (LAW.right - LAW.left) * betaDeg / 90
  const ey = (e: number) => LAW.bottom - (LAW.bottom - LAW.top) * Math.min(e, LAW.eMax) / LAW.eMax
  const law: [number, number][] = Array.from({ length: 91 }, (_, i) => [bx(i), ey(eccentricity(g.alphaDeg, i))])

  // Focus labels sit above their dots, where the curve is always a semi-latus rectum away. When the
  // foci nearly coincide the two labels part sideways instead of overprinting.
  const crowded = f2x !== null && Math.abs(f2x - f1x) < 22
  const towardsF2 = f2x !== null && f2x < f1x ? -1 : 1
  const halo = { paintOrder: 'stroke', stroke: PLATE.paper, strokeWidth: 3, strokeLinejoin: 'round' } as const

  const relation = relationText(state)
  const ratio = !point
    ? 'P at infinity'
    : point.pd1 === null || state.focusDirectrixRatio === null
      ? 'no directrix: e = 0'
      : `PF₁ / PD₁ = ${fixed(state.focusDirectrixRatio, 4)} = e`
  const spheresText = sphere2
    ? `The spheres of radius ${fixed(sphere1.radius, 4)} and ${fixed(sphere2.radius, 4)} touch the plane at ${g.kind === 'circle' ? 'the same point, the centre' : `foci ${fixed(Math.abs(sphere2.focusU - sphere1.focusU), 4)} apart`}, and their tangent circles are ${fixed(g.slantGap ?? 0, 4)} apart along a generator${g.kind === 'hyperbola' ? ', measured through the apex' : ''}.`
    : `The one sphere, of radius ${fixed(sphere1.radius, 4)}, touches the plane at the focus, ${fixed(g.focusDirectrix ?? 0, 4)} from the directrix.`
  const ratioTitle = !point
    ? ''
    : point.pd1 === null || state.focusDirectrixRatio === null
      ? ' The directrices are at infinity.'
      : ` PF₁ / PD₁ = ${fixed(state.focusDirectrixRatio, 4)} (PF₁ ${fixed(point.pf1, 4)}, PD₁ ${fixed(point.pd1, 4)}).`
  const relationTitle = point ? `At P, ${relationText(state, true)}` : relation
  const title = `With cone half-angle ${g.alphaDeg.toFixed(0)}°, plane angle ${g.betaDeg.toFixed(0)}° and apex-to-plane distance ${g.offset.toFixed(2)}, the section is ${KIND_PHRASE[g.kind]} of eccentricity ${fixed(g.eccentricity, 4)} and semi-latus rectum ${fixed(g.semiLatus, 4)}. ${spheresText} ${relationTitle}.${ratioTitle}`

  return <Plate title={title} heading="The section, flat">
    <text x="15" y="43" fontSize="11.5">True shape in the cutting plane · {g.kind}, e = {fixed(g.eccentricity, 4)}</text>

    <defs>
      <clipPath id="dandelin-spheres-panel">
        <rect x={PANEL.left} y={PANEL.top} width={PANEL.right - PANEL.left} height={PANEL.bottom - PANEL.top} />
      </clipPath>
    </defs>
    <rect x={PANEL.left} y={PANEL.top} width={PANEL.right - PANEL.left} height={PANEL.bottom - PANEL.top} fill="none" stroke={PLATE.guide} />
    <g clipPath="url(#dandelin-spheres-panel)">
      {/* Focal axis and the two directrices */}
      <path d={`M${PANEL.left} ${midY}H${PANEL.right}`} stroke={PLATE.guide} strokeDasharray="2 3" />
      {d1x !== null && <path d={`M${d1x.toFixed(2)} ${PANEL.top}V${PANEL.bottom}`} stroke={PLATE.violet} strokeWidth="1.4" />}
      {d2x !== null && <path d={`M${d2x.toFixed(2)} ${PANEL.top}V${PANEL.bottom}`} stroke={PLATE.violet} strokeWidth="1.4" />}

      {/* Semi-latus rectum: the half-chord through F₁ square to the axis, of length d tan α */}
      <path d={`M${f1x.toFixed(2)} ${midY}V${py(-g.semiLatus).toFixed(2)}`} stroke={PLATE.copper} strokeOpacity="0.6" strokeDasharray="3 2" />

      {/* The section itself */}
      {arcs.map((arc, i) => <polyline key={i} points={plotPoints(arc)} fill="none" stroke={PLATE.copper} strokeWidth="1.9" />)}

      {/* Distances from P to the two foci and to directrix 1 */}
      {pxy && d1x !== null && <path d={`M${pxy[0].toFixed(2)} ${pxy[1].toFixed(2)}H${d1x.toFixed(2)}`} stroke={PLATE.violet} strokeWidth="1.2" strokeDasharray="4 2" />}
      {pxy && f2x !== null && <path d={`M${pxy[0].toFixed(2)} ${pxy[1].toFixed(2)}L${f2x.toFixed(2)} ${midY}`} stroke={PLATE.rose} strokeWidth="1.6" />}
      {pxy && <path d={`M${pxy[0].toFixed(2)} ${pxy[1].toFixed(2)}L${f1x.toFixed(2)} ${midY}`} stroke={PLATE.teal} strokeWidth="1.6" strokeDasharray={g.kind === 'circle' ? '5 4' : undefined} />}

      {f2x !== null && frame.focus2 && <circle cx={f2x.toFixed(2)} cy={midY} r="3.4" fill={PLATE.rose} stroke={PLATE.paper} strokeWidth="1.1" />}
      <circle cx={f1x.toFixed(2)} cy={midY} r="3.4" fill={PLATE.teal} stroke={PLATE.paper} strokeWidth="1.1" />
      {pVisible && pxy && <circle cx={pxy[0].toFixed(2)} cy={pxy[1].toFixed(2)} r="3.8" fill={PLATE.olive} stroke={PLATE.paper} strokeWidth="1.2" />}
    </g>

    {/* Direct labels */}
    {g.kind === 'circle'
      ? <text x={f1x.toFixed(2)} y={midY - 8} textAnchor="middle" fontSize="10.5" fontWeight="600" fill={PLATE.teal} {...halo}>F₁ <tspan fill={PLATE.rose}>= F₂</tspan></text>
      : <text x={(crowded ? f1x - towardsF2 * 3 : f1x).toFixed(2)} y={midY - 8} textAnchor={crowded ? (towardsF2 > 0 ? 'end' : 'start') : 'middle'} fontSize="10.5" fontWeight="600" fill={PLATE.teal} {...halo}>F₁</text>}
    {f2x !== null && frame.focus2 && g.kind !== 'circle' && <text x={(crowded ? f2x + towardsF2 * 3 : f2x).toFixed(2)} y={midY - 8} textAnchor={crowded ? (towardsF2 > 0 ? 'start' : 'end') : 'middle'} fontSize="10.5" fontWeight="600" fill={PLATE.rose} {...halo}>F₂</text>}
    <text x={(f1x + 5).toFixed(2)} y={(py(-g.semiLatus * 0.55) + 3).toFixed(2)} fontSize="10.5" fill={PLATE.copper} {...halo}>ℓ</text>
    {d1x !== null && <text x={(d1x + 4).toFixed(2)} y={PANEL.top + 12} fontSize="10.5" fontWeight="600" fill={PLATE.violet} {...halo}>D₁</text>}
    {d2x !== null && <text x={(d2x - 4).toFixed(2)} y={PANEL.top + 12} textAnchor="end" fontSize="10.5" fontWeight="600" fill={PLATE.violet} {...halo}>D₂</text>}
    {pVisible && pxy && <text x={(pxy[0] + 7).toFixed(2)} y={(pxy[1] + (pxy[1] > midY ? 12 : -6)).toFixed(2)} fontSize="10.5" fontWeight="600" fill={PLATE.olive} {...halo}>P</text>}
    {!pVisible && <text x={PANEL.right - 5} y={PANEL.bottom - 6} textAnchor="end" fontSize="10.5" fill={PLATE.muted} {...halo}>P is off this window</text>}

    {/* Bottom panel: eccentricity against plane angle for this cone */}
    <text x="15" y="172" fontSize="11.5">e = cos β / cos α for this cone, α = {g.alphaDeg.toFixed(0)}°</text>
    <rect x={LAW.left} y={LAW.top} width={LAW.right - LAW.left} height={LAW.bottom - LAW.top} fill="none" stroke={PLATE.guide} />
    <path d={`M${LAW.left} ${ey(1).toFixed(2)}H${LAW.right}`} stroke={PLATE.muted} strokeOpacity="0.7" strokeDasharray="3 2" />
    <path d={`M${bx(g.alphaDeg).toFixed(2)} ${LAW.top}V${LAW.bottom}`} stroke={PLATE.muted} strokeOpacity="0.7" strokeDasharray="3 2" />
    <text x={LAW.left - 5} y={(ey(1) + 4).toFixed(2)} textAnchor="end" fontSize="10.5">1</text>
    <text x={LAW.left - 5} y={LAW.bottom} textAnchor="end" fontSize="10.5">0</text>
    <text x={LAW.left - 22} y={(ey(0.5) + 4).toFixed(2)} textAnchor="end" fontSize="10.5" fill={PLATE.muted}>e</text>
    {[0, 30, 60, 90].map(deg => <text key={deg} x={bx(deg).toFixed(2)} y="239" textAnchor="middle" fontSize="10.5">{deg}°</text>)}
    <text x={bx(45).toFixed(2)} y="239" textAnchor="middle" fontSize="10.5" fill={PLATE.muted}>β</text>
    <polyline points={plotPoints(law)} fill="none" stroke={PLATE.copper} strokeWidth="1.7" />
    <text x={(bx(g.alphaDeg) - 4).toFixed(2)} y={LAW.bottom - 5} textAnchor="end" fontSize="10.5" fill={PLATE.muted}>hyperbola</text>
    <text x={(bx(g.alphaDeg) + 5).toFixed(2)} y={LAW.bottom - 5} fontSize="10.5" fill={PLATE.muted}>ellipse</text>
    {/* The crossing of the two dashed lines is the parabola. Its label takes whichever side the β marker is not on. */}
    {g.betaDeg >= 70
      ? <text x={(bx(g.alphaDeg) + 5).toFixed(2)} y={(ey(1) - 3).toFixed(2)} fontSize="10.5" fill={PLATE.muted}>parabola</text>
      : <text x={LAW.right - 4} y={(ey(1) - 3).toFixed(2)} textAnchor="end" fontSize="10.5" fill={PLATE.muted}>parabola</text>}
    <path d={`M${bx(g.betaDeg).toFixed(2)} ${LAW.top}V${LAW.bottom}`} stroke={PLATE.ink} strokeOpacity="0.55" />
    <circle cx={bx(g.betaDeg).toFixed(2)} cy={ey(g.eccentricity).toFixed(2)} r="3.6" fill={PLATE.copper} stroke={PLATE.paper} strokeWidth="1.2" />

    {/* Footer: the two invariants at P */}
    <text x="15" y="254" fontSize="10.8" fontWeight="600" fill={PLATE.teal}>{relation}</text>
    <text x="305" y="254" textAnchor="end" fontSize="10.8" fill={PLATE.copper}>ℓ {fixed(g.semiLatus, 4)}</text>
    <text x="15" y="270" fontSize="10.8" fontWeight="600" fill={PLATE.violet}>{ratio}</text>
    <text x="305" y="270" textAnchor="end" fontSize="10.8">
      <tspan fill={PLATE.teal}>r₁ {fixed(sphere1.radius, 4)}</tspan>{sphere2 ? <tspan dx="7" fill={PLATE.rose}>r₂ {fixed(sphere2.radius, 4)}</tspan> : <tspan dx="7" fill={PLATE.muted}>r₂ at infinity</tspan>}
    </text>
  </Plate>
}
