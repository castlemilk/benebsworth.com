import React from 'react'
import {
  Z_BOND,
  Z_MAX,
  fmoState,
  overlapCurve,
  type FragmentLadder,
} from '../../../../lib/lab/spatial/models/diels-alder-fmo'
import { PLATE, Plate, plotPoints, type PlateProps } from './plate'

const AXIS_X = 38
const LEFT_BAR_X1 = 80
const LEFT_BAR_X2 = 122
const RIGHT_BAR_X1 = 198
const RIGHT_BAR_X2 = 240

const LADDER_TOP = 61
const LADDER_BOTTOM = 130

const PLOT_LEFT = 46
const PLOT_RIGHT = 304
const PLOT_TOP = 171
const PLOT_BOTTOM = 229
const OVERLAP_MIN = -0.24
const OVERLAP_MAX = 0.42

/** Fixed-point text with a true minus sign and unsigned zero for exact cancellations. */
export function signedFixed(value: number, digits: number, showPlus = true): string {
  const abs = Math.abs(value)
  if (abs < 0.5 * 10 ** -digits) return `0.${'0'.repeat(digits)}`
  const sign = value < 0 ? '−' : showPlus ? '+' : ''
  return `${sign}${abs.toFixed(digits)}`
}

const energyY = (reducedE: number) => {
  const t = (reducedE + 1.8) / 3.6
  return LADDER_BOTTOM - t * (LADDER_BOTTOM - LADDER_TOP)
}

const plotX = (z: number) => PLOT_LEFT + ((z - Z_BOND) / (Z_MAX - Z_BOND)) * (PLOT_RIGHT - PLOT_LEFT)

const plotY = (s: number) => {
  const clamped = Math.min(OVERLAP_MAX, Math.max(OVERLAP_MIN, s))
  return PLOT_BOTTOM - ((clamped - OVERLAP_MIN) / (OVERLAP_MAX - OVERLAP_MIN)) * (PLOT_BOTTOM - PLOT_TOP)
}

/** Miniature spin-up or spin-down electron half-arrow centred on an MO energy level bar. */
function SpinArrow({ cx, cy, up, color }: { cx: number; cy: number; up: boolean; color: string }) {
  const yTop = cy - 6.5
  const yBot = cy + 6.5
  const barb = up ? `M${cx} ${yTop}L${cx - 2.6} ${yTop + 3.6}` : `M${cx} ${yBot}L${cx + 2.6} ${yBot - 3.6}`
  return (
    <g stroke={color} strokeWidth="1.4" strokeLinecap="round" fill="none">
      <path d={`M${cx} ${yTop}V${yBot}`} />
      <path d={barb} />
    </g>
  )
}

function renderLadder(
  ladder: FragmentLadder,
  x1: number,
  x2: number,
  side: 'left' | 'right',
  allowed: boolean,
) {
  const activeColor = allowed ? PLATE.teal : PLATE.rose
  return ladder.orbitals.map((orb, idx) => {
    const y = energyY(orb.energy)
    const occ = ladder.occupancies[idx]
    const active = idx === ladder.activeIndex
    const barColor = active ? activeColor : PLATE.ink
    const labelX = side === 'left' ? x1 - 4 : x2 + 5
    const anchor = side === 'left' ? 'end' : 'start'
    const labelText = `${orb.symbol} ${orb.parity}`
    const midX = 0.5 * (x1 + x2)
    // In UV excited ethylene A*, offset the single electrons rightward to leave room for the hν arrow.
    const singleX = ladder.excited ? x2 - 10 : midX

    return (
      <g key={`${side}-${orb.m}`}>
        <path
          d={`M${x1} ${y.toFixed(2)}H${x2}`}
          stroke={barColor}
          strokeWidth={active ? 2.4 : 1.3}
          strokeLinecap="round"
        />
        {occ === 2 && (
          <>
            <SpinArrow cx={midX - 4.5} cy={y} up={true} color={active ? activeColor : PLATE.ink} />
            <SpinArrow cx={midX + 4.5} cy={y} up={false} color={active ? activeColor : PLATE.ink} />
          </>
        )}
        {occ === 1 && <SpinArrow cx={singleX} cy={y} up={true} color={active ? activeColor : PLATE.copper} />}
        <text
          x={labelX}
          y={(y + 3.5).toFixed(2)}
          textAnchor={anchor}
          fontSize="10.5"
          fontWeight={active ? '600' : '400'}
          fill={active ? activeColor : PLATE.muted}
        >
          {labelText}
        </text>
      </g>
    )
  })
}

/**
 * Linked 320 × 278 ink-on-paper plate for Woodward–Hoffmann frontier orbital symmetry.
 * Top panel: Hückel π MO energy ladder with ground vs UV occupancy and mirror-plane parity (S/A).
 * Bottom panel: Slater terminal overlaps S_left(z), S_right(z), and net S_total(z) over 1.54–4.00 Å.
 */
export function DielsAlderFmoDiagram({ params, fraction }: PlateProps) {
  const state = fmoState(
    { separation: params.separation, pathway: params.pathway, pair: params.pair },
    fraction,
  )
  const curve = overlapCurve(state.pathway, state.pair, 65)
  const { upper, lower, upperOrbital, lowerOrbital, allowed } = state

  const statusColor = allowed ? PLATE.teal : PLATE.rose
  const statusWord = allowed ? 'ALLOWED' : 'FORBIDDEN'

  const uY = energyY(upperOrbital.energy)
  const lY = energyY(lowerOrbital.energy)
  const midBridgeX = 0.5 * (LEFT_BAR_X2 + RIGHT_BAR_X1)
  const midBridgeY = 0.5 * (uY + lY)
  const badgeY = Math.abs(uY - lY) < 4 ? (uY < energyY(0) ? uY - 10 : uY + 12) : midBridgeY

  const sLeftPts = plotPoints(curve.map(pt => [plotX(pt.z), plotY(pt.sLeft)]))
  const sRightPts = plotPoints(curve.map(pt => [plotX(pt.z), plotY(pt.sRight)]))
  const sTotalPts = plotPoints(curve.map(pt => [plotX(pt.z), plotY(pt.sTotal)]))
  const curX = plotX(state.z)
  const zeroY = plotY(0)

  const title =
    `${state.pathwayLabel} (${state.pairLabel}) at separation ${state.z.toFixed(2)} Å is symmetry ${allowed ? 'allowed' : 'forbidden'}: `
    + `left terminal overlap S_left is ${signedFixed(state.sLeft, 4)}, right terminal overlap S_right is ${signedFixed(state.sRight, 4)}, `
    + `and net overlap S_total is ${signedFixed(state.sTotal, 4)} with frontier gap ${state.energyGap.toFixed(3)} |β| and FMO stabilisation ${signedFixed(state.deltaEExact, 3, false)} |β|.`

  const deltaEString =
    Math.abs(state.deltaEExact) < 5e-4 ? '0.000 |β|' : `${signedFixed(state.deltaEExact, 3, false)} |β|`

  return (
    <Plate title={title} heading="Frontier MOs & overlap">
      <text x="15" y="42" fontSize="11" fontWeight="600" fill={statusColor}>
        {`${state.pathwayShort} · ${statusWord} · S_tot = ${signedFixed(state.sTotal, 4)}`}
      </text>

      {/* Top panel: Frontier MO energy ladder in reduced Hückel units (E − α) / |β|. */}
      <text x="15" y="53" fontSize="10.5" fill={PLATE.muted}>
        E−α (|β|)
      </text>
      <path d={`M${AXIS_X} ${LADDER_TOP}V${LADDER_BOTTOM}`} stroke={PLATE.guide} strokeWidth="0.9" />
      <path
        d={`M${AXIS_X} ${energyY(0).toFixed(2)}H${RIGHT_BAR_X2 + 40}`}
        stroke={PLATE.guide}
        strokeWidth="0.8"
        strokeDasharray="2 3"
      />
      {[
        { e: 1.618, label: '+1.6' },
        { e: 0, label: 'α' },
        { e: -1.618, label: '−1.6' },
      ].map(tick => (
        <text
          key={tick.label}
          x={AXIS_X - 4}
          y={(energyY(tick.e) + 3.5).toFixed(2)}
          textAnchor="end"
          fontSize="10.5"
          fill={PLATE.muted}
        >
          {tick.label}
        </text>
      ))}

      {renderLadder(upper, LEFT_BAR_X1, LEFT_BAR_X2, 'left', allowed)}
      {renderLadder(lower, RIGHT_BAR_X1, RIGHT_BAR_X2, 'right', allowed)}

      {/* UV photoexcitation arrow on Molecule A in photochemical [2+2]*. */}
      {upper.excited && (
        <g>
          <path
            d={`M${LEFT_BAR_X1 + 10} ${(energyY(-1) - 4).toFixed(2)}V${(energyY(1) + 5).toFixed(2)}`}
            stroke={PLATE.copper}
            strokeWidth="1.5"
            fill="none"
          />
          <path
            d={`M${LEFT_BAR_X1 + 7} ${(energyY(1) + 9).toFixed(2)}L${LEFT_BAR_X1 + 10} ${(energyY(1) + 4).toFixed(2)}L${LEFT_BAR_X1 + 13} ${(energyY(1) + 9).toFixed(2)}`}
            stroke={PLATE.copper}
            strokeWidth="1.4"
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <text
            x={LEFT_BAR_X1 + 15}
            y={(energyY(0) + 3).toFixed(2)}
            fontSize="10.5"
            fontWeight="600"
            fill={PLATE.copper}
          >
            hν
          </text>
        </g>
      )}

      {/* Active frontier interaction connector across the centre gap. */}
      <path
        d={`M${LEFT_BAR_X2 + 2} ${uY.toFixed(2)}L${RIGHT_BAR_X1 - 2} ${lY.toFixed(2)}`}
        stroke={statusColor}
        strokeWidth="1.7"
        strokeDasharray={allowed ? undefined : '4 3'}
        fill="none"
      />
      <rect
        x={(midBridgeX - 24).toFixed(2)}
        y={(badgeY - 7.5).toFixed(2)}
        width="48"
        height="14"
        rx="2"
        fill={PLATE.paper}
      />
      <text
        x={midBridgeX}
        y={(badgeY + 3).toFixed(2)}
        textAnchor="middle"
        fontSize="10.5"
        fontWeight="600"
        fill={statusColor}
      >
        {allowed ? `${upperOrbital.parity} + ${lowerOrbital.parity}` : `${upperOrbital.parity} × ${lowerOrbital.parity}`}
      </text>

      <text x={0.5 * (LEFT_BAR_X1 + LEFT_BAR_X2)} y="148" textAnchor="middle" fontSize="10.5" fill={PLATE.muted}>
        {upper.shortName}
      </text>
      <text x={0.5 * (RIGHT_BAR_X1 + RIGHT_BAR_X2)} y="148" textAnchor="middle" fontSize="10.5" fill={PLATE.muted}>
        {lower.shortName}
      </text>

      {/* Bottom panel: Terminal overlap integrals vs approach separation z (Å). */}
      <text x={PLOT_LEFT} y="164" fontSize="10.5" fill={PLATE.muted}>
        Terminal overlap S(z) vs separation z (Å)
      </text>
      <rect
        x={PLOT_LEFT}
        y={PLOT_TOP}
        width={PLOT_RIGHT - PLOT_LEFT}
        height={PLOT_BOTTOM - PLOT_TOP}
        fill="none"
        stroke={PLATE.guide}
        strokeWidth="0.8"
      />
      {[0.4, 0.2, 0, -0.2].map(level => (
        <g key={level}>
          <path
            d={`M${PLOT_LEFT} ${plotY(level).toFixed(2)}H${PLOT_RIGHT}`}
            stroke={PLATE.guide}
            strokeWidth={level === 0 ? 1 : 0.6}
            strokeDasharray={level === 0 ? '3 2' : '2 3'}
          />
          {level !== 0.2 && (
            <text
              x={PLOT_LEFT - 5}
              y={(plotY(level) + 3.5).toFixed(2)}
              textAnchor="end"
              fontSize="10.5"
              fill={PLATE.muted}
            >
              {level === 0 ? '0' : signedFixed(level, 1)}
            </text>
          )}
        </g>
      ))}

      {/* Curves: S_left (blue), S_right (rose; dashed when identical to S_left), and net S_total (bold). */}
      <polyline points={sLeftPts} fill="none" stroke={PLATE.blue} strokeWidth="1.6" strokeLinejoin="round" />
      <polyline
        points={sRightPts}
        fill="none"
        stroke={PLATE.rose}
        strokeWidth="1.6"
        strokeDasharray={allowed ? '4 3' : undefined}
        strokeLinejoin="round"
      />
      <polyline
        points={sTotalPts}
        fill="none"
        stroke={allowed ? PLATE.teal : PLATE.rose}
        strokeWidth="2.3"
        strokeLinejoin="round"
      />

      {/* Active separation vertical cursor and markers. */}
      <path d={`M${curX.toFixed(2)} ${PLOT_TOP}V${PLOT_BOTTOM}`} stroke={PLATE.ink} strokeWidth="1" />
      <circle
        cx={curX.toFixed(2)}
        cy={plotY(state.sLeft).toFixed(2)}
        r={allowed ? 4.2 : 3.2}
        fill={PLATE.blue}
        stroke={PLATE.paper}
        strokeWidth="1"
      />
      <circle
        cx={curX.toFixed(2)}
        cy={plotY(state.sRight).toFixed(2)}
        r={allowed ? 2.3 : 3.2}
        fill={PLATE.rose}
        stroke={allowed ? 'none' : PLATE.paper}
        strokeWidth="1"
      />
      <circle
        cx={curX.toFixed(2)}
        cy={(allowed ? plotY(state.sTotal) : zeroY).toFixed(2)}
        r="4.2"
        fill={statusColor}
        stroke={PLATE.paper}
        strokeWidth="1.3"
      />

      {[1.6, 2.2, 3.0, 4.0].map(zTick => (
        <text
          key={zTick}
          x={plotX(zTick).toFixed(2)}
          y="241"
          textAnchor={zTick === 1.6 ? 'start' : zTick === 4.0 ? 'end' : 'middle'}
          fontSize="10.5"
        >
          {zTick === 4.0 ? '4.0 Å' : zTick.toFixed(1)}
        </text>
      ))}

      {/* Footer quantitative summary. */}
      <text x="15" y="256" fontSize="10.5" fill={PLATE.blue}>
        {`S_L ${signedFixed(state.sLeft, 4)}`}
      </text>
      <text x="112" y="256" fontSize="10.5" fill={PLATE.rose}>
        {`S_R ${signedFixed(state.sRight, 4)}`}
      </text>
      <text x="305" y="256" textAnchor="end" fontSize="10.5" fontWeight="600" fill={statusColor}>
        {`S_tot ${signedFixed(state.sTotal, 4)}`}
      </text>
      <text x="15" y="271" fontSize="10.5" fill={PLATE.ink}>
        {`z = ${state.z.toFixed(2)} Å · ΔE_gap ${state.energyGap.toFixed(2)} |β|`}
      </text>
      <text x="305" y="271" textAnchor="end" fontSize="10.5" fontWeight="600" fill={PLATE.copper}>
        {`ΔE ${deltaEString}`}
      </text>
    </Plate>
  )
}
