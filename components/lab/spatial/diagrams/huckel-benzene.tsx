import React from 'react'
import { TAU, huckelState } from '../../../../lib/lab/spatial/models/huckel-benzene'
import { PLATE, Plate, plotPoints, type PlateProps } from './plate'

const signed = (value: number, digits: number) => {
  const clean = Math.abs(value) < 0.5 * Math.pow(10, -digits) ? 0 : value
  return `${clean < 0 ? '−' : '+'}${Math.abs(clean).toFixed(digits)}`
}

const signedOrZero = (value: number, digits: number) => {
  const clean = Math.abs(value) < 0.5 * Math.pow(10, -digits) ? 0 : value
  if (clean === 0) return (0).toFixed(digits)
  return `${clean < 0 ? '−' : '+'}${Math.abs(clean).toFixed(digits)}`
}

const energyExpr = (x: number, digits: number) => {
  const clean = Math.abs(x) < 0.5 * Math.pow(10, -digits) ? 0 : x
  if (clean === 0) return 'α'
  return `α ${clean < 0 ? '−' : '+'} ${Math.abs(clean).toFixed(digits)}β`
}

const chargeLabel = (q: number) => (q > 0 ? '+1' : q < 0 ? '−1' : '0')

function SpinArrows({ x, y, spins }: { x: number; y: number; spins: 'updown' | 'up' | 'empty' }) {
  if (spins === 'empty') return null
  if (spins === 'up') {
    return <path
      d={`M${x.toFixed(1)} ${(y + 5.5).toFixed(1)}V${(y - 5.5).toFixed(1)}L${(x + 2.8).toFixed(1)} ${(y - 2.3).toFixed(1)}`}
      fill="none" stroke={PLATE.copper} strokeWidth="1.45" strokeLinecap="round" strokeLinejoin="round"
    />
  }
  const xl = x - 3.2
  const xr = x + 3.2
  return <g fill="none" stroke={PLATE.teal} strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round">
    <path d={`M${xl.toFixed(1)} ${(y + 5.5).toFixed(1)}V${(y - 5.5).toFixed(1)}L${(xl - 2.4).toFixed(1)} ${(y - 2.4).toFixed(1)}`} />
    <path d={`M${xr.toFixed(1)} ${(y - 5.5).toFixed(1)}V${(y + 5.5).toFixed(1)}L${(xr + 2.4).toFixed(1)} ${(y + 2.4).toFixed(1)}`} />
  </g>
}

/**
 * Linked Frost-circle and cyclic stability plate: inscribed n-gon on its bottom vertex with
 * spin-filled Hückel levels alongside ring-closure stabilisation ΔE vs linear polyenes (n = 3..8).
 */
export function HuckelBenzeneDiagram({ params, fraction }: PlateProps) {
  const state = huckelState({ n: params.n, orbital: params.orbital, charge: params.charge }, fraction)

  // Left panel: Frost circle centred at (cx, cy) with radius R.
  // Energy E = α + xβ increases upward; since β < 0, bottom is x = +2 (α + 2β), top is x = −2 (α − 2β).
  const cx = 97
  const cy = 132
  const R = 44
  const fy = (x: number) => cy + (R * x) / 2

  // Inscribed regular n-gon standing on its bottom vertex (r = 0 at (cx, cy + R)).
  const polygonPts: [number, number][] = Array.from({ length: state.n }, (_, r) => {
    const angle = (TAU * r) / state.n
    return [cx + R * Math.sin(angle), cy + R * Math.cos(angle)]
  })
  const polygonClosed = [...polygonPts, polygonPts[0]]

  // Orbital bar positions on the Frost circle: cos partner left, sin partner right, non-degenerate centred.
  const orbitalSlot = (orb: typeof state.orbitals[number]): { x: number; y: number } => {
    const y = fy(orb.x)
    if (!orb.degenerate) return { x: cx, y }
    const dx = R * Math.sin((TAU * orb.m) / state.n)
    return { x: orb.parity === 'cos' ? cx - dx : cx + dx, y }
  }

  // Right panel: ΔE_lin = (E_cyc − E_lin)/β across n = 3..8 at current charge q.
  const bx = (nVal: number) => 204 + (nVal - 3) * 19
  const yMaxVal = 1.62
  const yMinVal = -1.0
  const yTop = 74
  const yBot = 188
  const by = (val: number) => yTop + ((yMaxVal - val) / (yMaxVal - yMinVal)) * (yBot - yTop)
  const yZero = by(0)

  const classLabel =
    state.classification === 'aromatic'
      ? 'aromatic (4k+2)'
      : state.classification === 'antiaromatic'
        ? 'antiaromatic (4k)'
        : 'open-shell radical'
  const classColor =
    state.classification === 'aromatic'
      ? PLATE.teal
      : state.classification === 'antiaromatic'
        ? PLATE.copper
        : PLATE.violet

  const clampNote = state.clampedOrbital ? ` (clamped from ${state.requestedOrbital})` : ''
  const gapPhrase = state.closedShell
    ? `closed shell with HOMO–LUMO gap ${state.homoLumoGap.toFixed(3)}|β|`
    : `open shell with ${state.unpaired} unpaired electron${state.unpaired === 1 ? '' : 's'} and zero HOMO–LUMO gap`

  const title = `${state.speciesName} (${state.formula}, n = ${state.n}, ${state.electrons} π electrons) is ${classLabel}: ${gapPhrase}. Total π energy is ${state.electrons}α + ${state.bCyclic.toFixed(3)}β, giving delocalisation energy ${signedOrZero(state.deLocalised, 3)}β over isolated ethylenes and ${signed(state.deLinear, 3)}β relative to the open linear polyene. Active orbital k = ${state.k}${clampNote} (m = ${state.active.m} nodal plane${state.active.m === 1 ? '' : 's'}) has energy (E − α)/β = ${signedOrZero(state.active.x, 3)}.`

  return <Plate title={title} heading="Frost circle and stability">
    <text x="15" y="42" fontSize="11.5" fill={classColor} fontWeight="600">
      {state.formula} · {state.electrons} π e⁻ · {classLabel}
    </text>
    <text x="305" y="42" textAnchor="end" fontSize="10.5" fill={PLATE.muted}>
      π bond order {state.piBondOrder.toFixed(3)}
    </text>

    {/* Panel headers */}
    <text x="15" y="61" fontSize="11" fill={PLATE.ink}>Frost circle (β &lt; 0)</text>
    <text x="305" y="61" textAnchor="end" fontSize="11" fill={PLATE.ink}>ΔE vs linear chain (β)</text>

    {/* Left panel: Frost circle, inscribed polygon, nonbonding line, energy ticks, spin-filled levels */}
    <circle cx={cx} cy={cy} r={R} fill="none" stroke={PLATE.guide} strokeWidth="1" />
    <path d={`M${cx - R - 5} ${cy}H${cx + R + 5}`} stroke={PLATE.guide} strokeDasharray="2 3" />
    <polyline points={plotPoints(polygonClosed)} fill="none" stroke={PLATE.ink} strokeOpacity="0.45" strokeWidth="1.2" />

    {/* Vertical energy ticks — clear of the far-left Frost vertex highlight halo at n = 4, 8 */}
    <text x={cx - R - 13} y={fy(-2) + 3.5} textAnchor="end" fontSize="10.5" fill={PLATE.muted}>α−2β</text>
    <text x={cx - R - 13} y={cy + 3.5} textAnchor="end" fontSize="10.5" fill={PLATE.ink}>α</text>
    <text x={cx - R - 13} y={fy(2) + 3.5} textAnchor="end" fontSize="10.5" fill={PLATE.muted}>α+2β</text>

    {/* Horizontal energy bars + spin arrows at every Frost vertex */}
    {state.orbitals.map(orb => {
      const slot = orbitalSlot(orb)
      const isActive = orb.k === state.k
      const barHalf = orb.degenerate ? 9.5 : 11
      const barColor = isActive
        ? PLATE.rose
        : orb.occupation === 2
          ? PLATE.teal
          : orb.occupation === 1
            ? PLATE.copper
            : PLATE.muted
      return <g key={orb.k}>
        <line
          x1={slot.x - barHalf} y1={slot.y} x2={slot.x + barHalf} y2={slot.y}
          stroke={barColor} strokeWidth={isActive ? 2.4 : 1.5} strokeLinecap="round"
        />
        {isActive && <circle cx={slot.x} cy={slot.y} r="10.5" fill="none" stroke={PLATE.rose} strokeWidth="1.3" strokeDasharray="2.5 2" />}
        <SpinArrows x={slot.x} y={slot.y} spins={orb.spins} />
      </g>
    })}

    <text x="15" y="216" fontSize="10.5" fill={PLATE.rose} fontWeight="600">
      k={state.k} (m={state.active.m}): {energyExpr(state.active.x, 2)}{state.clampedOrbital ? ' (clamped)' : ''}
    </text>

    {/* Right panel: ring-closure stabilisation ΔE_lin vs ring size n = 3..8 */}
    <rect x="190" y={yTop} width="118" height={yBot - yTop} fill="none" stroke={PLATE.guide} strokeWidth="0.9" />
    {[1, 0, -1].map(tick => <g key={tick}>
      <path
        d={`M190 ${by(tick).toFixed(2)}H308`}
        stroke={PLATE.guide}
        strokeDasharray={tick === 0 ? '2 2' : undefined}
        strokeOpacity={tick === 0 ? 1 : 0.45}
      />
      <text x="186" y={by(tick) + 3.5} textAnchor="end" fontSize="10.5" fill={tick === 0 ? PLATE.ink : PLATE.muted}>
        {tick > 0 ? '+1' : tick < 0 ? '−1' : '0'}
      </text>
    </g>)}

    <polyline
      points={plotPoints(state.ringSeries.map(pt => [bx(pt.n), by(pt.deLinear)]))}
      fill="none" stroke={PLATE.ink} strokeOpacity="0.32" strokeWidth="1.1"
    />

    {state.ringSeries.map(pt => {
      const x = bx(pt.n)
      const y = by(pt.deLinear)
      const isCurrent = pt.n === state.n
      const col = pt.classification === 'aromatic' ? PLATE.teal : pt.classification === 'antiaromatic' ? PLATE.copper : PLATE.muted
      return <g key={pt.n}>
        <line x1={x} y1={yZero} x2={x} y2={y} stroke={col} strokeWidth={isCurrent ? 2.8 : 1.9} />
        <circle
          cx={x} cy={y} r={isCurrent ? 4.1 : 3.1}
          fill={pt.classification === 'antiaromatic' ? PLATE.paper : col}
          stroke={col} strokeWidth="1.5"
        />
        {isCurrent && <circle cx={x} cy={y} r="6.8" fill="none" stroke={PLATE.rose} strokeWidth="1.4" />}
        {pt.classification === 'aromatic' && (
          <text x={x} y={y - 7.5} textAnchor="middle" fontSize="10.5" fill={PLATE.teal} fontWeight="600">4k+2</text>
        )}
        <text
          x={x} y="201" textAnchor="middle" fontSize="10.5"
          fill={isCurrent ? PLATE.rose : PLATE.ink}
          fontWeight={isCurrent ? '700' : '400'}
        >
          {pt.n}
        </text>
      </g>
    })}

    <text x="305" y="216" textAnchor="end" fontSize="10.5" fill={PLATE.muted}>
      n = 3..8 · q = {chargeLabel(state.charge)}
    </text>

    {/* Bottom quantitative strip */}
    <path d="M15 227H305" stroke={PLATE.guide} strokeWidth="0.9" />
    <text x="15" y="246" fontSize="11.5" fill={classColor} fontWeight="600">
      E<tspan dy="2.5" fontSize="9.5">π</tspan><tspan dy="-2.5" dx="2">= {state.electrons}α + {state.bCyclic.toFixed(3)}β</tspan>
    </text>
    <text x="305" y="246" textAnchor="end" fontSize="11" fill={PLATE.ink}>
      {state.closedShell ? `gap ${state.homoLumoGap.toFixed(3)}|β|` : `${state.unpaired} unpaired · gap 0`}
    </text>
    <text x="15" y="264" fontSize="11" fill={PLATE.ink}>
      vs ethylenes {signedOrZero(state.deLocalised, 3)}β
    </text>
    <text x="305" y="264" textAnchor="end" fontSize="11" fill={state.deLinear >= 0 ? PLATE.teal : PLATE.copper} fontWeight="600">
      vs linear {signed(state.deLinear, 3)}β
    </text>
  </Plate>
}
