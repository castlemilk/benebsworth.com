import React from 'react'
import { diffractionState } from '../../../../lib/lab/spatial/models/bragg-laue-diffraction'
import { PLATE, Plate, plotPoints, type PlateProps } from './plate'

const fixed = (value: number) => value.toFixed(2)

/** Build an open chevron arrowhead at the tip of segment (x0, y0) -> (x1, y1). */
function arrowHead(x0: number, y0: number, x1: number, y1: number, size = 4.2): [number, number][] | null {
  const dx = x1 - x0
  const dy = y1 - y0
  const len = Math.hypot(dx, dy)
  if (len < 3) return null
  const ux = dx / len
  const uy = dy / len
  const px = -uy
  const py = ux
  return [
    [x1 - ux * size + px * size * 0.55, y1 - uy * size + py * size * 0.55],
    [x1, y1],
    [x1 - ux * size - px * size * 0.55, y1 - uy * size - py * size * 0.55],
  ]
}

/**
 * Linked 320x278 plate for Bragg law and 3D structure factor.
 * Top: Argand complex-plane phasor sum of the conventional cell basis atoms, paired with the exact
 * active reflection metrics and 3x3x3 finite-crystal amplitude.
 * Bottom: Powder diffraction stick spectrum |S|^2 * multiplicity against 2*theta (0 to 180 deg)
 * marking systematic absences and the live scan angle 2*alpha.
 */
export function BraggLaueDiffractionDiagram({ params, fraction }: PlateProps) {
  const state = diffractionState(
    { lambdaRatio: params.lambdaRatio, lattice: params.lattice, family: params.family },
    fraction,
  )

  // Top-left Argand panel geometry: origin at (CX, CY), 12.5 px per unit phasor so Re in [-2, 4]
  // and Im in [-3, 3] all stay well inside the panel without colliding with labels.
  const CX = 58
  const CY = 92
  const UNIT = 12.5
  const ax = (re: number) => CX + re * UNIT
  const ay = (im: number) => CY - im * UNIT

  const phasors = state.liveStructure.phasors
  const allReal = phasors.every(p => Math.abs(p.im) < 1e-6)
  const hasBackward = allReal && phasors.some(p => p.re < -1e-6)

  type PhasorSegment = {
    x0: number; y0: number; x1: number; y1: number
    color: string; isCorner: boolean
  }
  const segments: PhasorSegment[] = []
  let turnaroundX: number | null = null
  let curRe = 0
  let curIm = 0
  for (const p of phasors) {
    const nextRe = curRe + p.re
    const nextIm = curIm + p.im
    let yShift = 0
    if (hasBackward) {
      yShift = p.re >= 0 ? -4 : 4
      if (p.re < 0 && turnaroundX === null) turnaroundX = ax(curRe)
    }
    segments.push({
      x0: ax(curRe),
      y0: ay(curIm) + yShift,
      x1: ax(nextRe),
      y1: ay(nextIm) + yShift,
      color: p.isCorner ? PLATE.copper : PLATE.teal,
      isCorner: p.isCorner,
    })
    curRe = nextRe
    curIm = nextIm
  }
  const endX = ax(state.liveStructure.re)
  const endY = ay(state.liveStructure.im)
  const liveZero = state.liveStructure.magnitude < 0.08

  // Status tag for the active family.
  const statusTag = !state.bragg.accessible
    ? 'cut off'
    : state.allowed
      ? 'allowed'
      : 'extinct'
  const statusColor = !state.bragg.accessible || !state.allowed ? PLATE.rose : PLATE.violet

  // Bottom powder diffraction stick pattern (0 to 180 deg).
  const LEFT = 24
  const RIGHT = 304
  const BASE = 228
  const RISE = 54
  const px = (deg: number) => LEFT + ((RIGHT - LEFT) * Math.min(180, Math.max(0, deg))) / 180

  const allowedLines = state.powder.lines.filter(line => line.allowed)
  const absentLines = state.powder.lines.filter(line => !line.allowed)

  // Choose non-overlapping stick labels: prioritise selected line, then tallest / lowest-angle lines.
  const labelCandidates = [...allowedLines].sort((a, b) => {
    const aSel = a.n2 === state.bragg.n2 ? 1 : 0
    const bSel = b.n2 === state.bragg.n2 ? 1 : 0
    if (aSel !== bSel) return bSel - aSel
    return b.weight - a.weight || a.n2 - b.n2
  })
  const placedLabels: { n2: number; x: number; y: number; text: string; selected: boolean }[] = []
  for (const line of labelCandidates) {
    const rawX = px(line.twoThetaDeg)
    const clampedX = Math.min(RIGHT - 13, Math.max(LEFT + 12, rawX))
    if (placedLabels.some(item => Math.abs(item.x - clampedX) < 28)) continue
    const h = Math.max(5, (RISE * line.weight) / state.powder.maxWeight)
    const shortLabel = line.label.includes('+') ? line.label.split('+')[0] : line.label
    placedLabels.push({
      n2: line.n2,
      x: clampedX,
      y: BASE - h - 4,
      text: shortLabel,
      selected: line.n2 === state.bragg.n2,
    })
    if (placedLabels.length >= 6) break
  }

  const selectedAbsent = absentLines.find(line => line.n2 === state.bragg.n2)
  const scanX = px(state.twoAlphaDeg)
  const showScanCursor = state.bragg.twoThetaDeg === null || Math.abs(state.twoAlphaDeg - state.bragg.twoThetaDeg) > 0.25

  const anglePhrase = state.bragg.twoThetaDeg !== null
    ? `Bragg angle 2θ = ${state.bragg.twoThetaDeg.toFixed(2)}°`
    : `is cut off beyond 180° (λ/2d = ${state.bragg.sinTheta.toFixed(3)})`
  const title = `${state.lattice} ${state.familyLabel} at λ/a = ${state.lambdaRatio.toFixed(2)} has d/a = ${state.dRatio.toFixed(4)}, ${anglePhrase}, basis structure factor |S| = ${state.braggStructure.magnitude.toFixed(2)} (${state.allowed ? 'allowed' : 'extinct'}, |S|² = ${state.braggStructure.intensity.toFixed(0)}), and 3×3×3 crystal sum |A| = ${state.finiteSum.magnitude.toFixed(1)} at path order ${state.effectiveOrder.toFixed(2)}λ. Powder pattern shows ${state.powder.allowedCount} allowed and ${state.powder.absentCount} absent lines up to 180°.`

  return (
    <Plate title={title} heading="Basis phase & powder lines">
      {/* Top-left: Argand complex-plane phase sum */}
      <text x="15" y="42" fontSize="11">Argand sum S · basis phasors</text>
      <circle cx={CX} cy={CY} r={UNIT} fill="none" stroke={PLATE.guide} strokeDasharray="2 2" />
      <path d={`M24 ${CY}H128`} stroke={PLATE.guide} />
      <path d={`M${CX} 52V131`} stroke={PLATE.guide} />
      {[2, 4].map(val => (
        <g key={val}>
          <path d={`M${fixed(ax(val))} ${CY - 2.5}v5`} stroke={PLATE.guide} />
          <text x={ax(val)} y={state.liveStructure.im < -0.15 ? CY - 8 : CY + 14}
            fontSize="10.5" textAnchor="middle" fill={PLATE.muted}>{val}</text>
        </g>
      ))}
      <text x="131" y={CY + 3.5} fontSize="10.5" fill={PLATE.muted}>Re</text>
      <text x={CX + 4} y="59" fontSize="10.5" fill={PLATE.muted}>Im</text>

      {turnaroundX !== null && (
        <path d={`M${fixed(turnaroundX)} ${CY - 4}V${CY + 4}`} stroke={PLATE.guide} strokeDasharray="1.5 1.5" />
      )}
      {segments.map((seg, i) => {
        const head = arrowHead(seg.x0, seg.y0, seg.x1, seg.y1)
        return (
          <g key={i}>
            <line x1={fixed(seg.x0)} y1={fixed(seg.y0)} x2={fixed(seg.x1)} y2={fixed(seg.y1)}
              stroke={seg.color} strokeWidth={seg.isCorner ? 2.1 : 1.8} />
            {head && <polyline points={plotPoints(head)} fill="none" stroke={seg.color} strokeWidth="1.5" />}
          </g>
        )
      })}
      {!allReal && !liveZero && (
        <line x1={CX} y1={CY} x2={fixed(endX)} y2={fixed(endY)}
          stroke={PLATE.violet} strokeWidth="1.5" strokeDasharray="3 2" />
      )}
      {liveZero ? (
        <circle cx={CX} cy={CY} r="4.8" fill={PLATE.paper} stroke={PLATE.rose} strokeWidth="2" />
      ) : (
        <circle cx={fixed(endX)} cy={fixed(endY)} r="3.6" fill={PLATE.violet} stroke={PLATE.paper} strokeWidth="1" />
      )}

      {/* Top-right: Quantitative readout panel */}
      <text x="155" y="57" fontSize="11.5" fontWeight="600" fill={statusColor}>
        {state.lattice} {state.familyLabel} · {statusTag}
      </text>
      <text x="155" y="74" fontSize="11">
        |S{state.familyLabel}| = {state.braggStructure.magnitude.toFixed(0)} · |S|² = {state.braggStructure.intensity.toFixed(0)}
      </text>
      <text x="155" y="91" fontSize="11">
        d/a = {state.dRatio.toFixed(4)} · λ/a = {state.lambdaRatio.toFixed(2)}
      </text>
      <text x="155" y="108" fontSize="11">
        {state.bragg.twoThetaDeg !== null
          ? `2θ = ${state.bragg.twoThetaDeg.toFixed(2)}° (θ = ${state.bragg.thetaDeg!.toFixed(1)}°)`
          : `cut off · λ/2d = ${state.bragg.sinTheta.toFixed(2)}`}
      </text>
      <text x="155" y="125" fontSize="11" fill={PLATE.teal} fontWeight="600">
        3³ cell |A| = {state.finiteSum.magnitude.toFixed(1)} / {state.finiteSum.atomCount}
      </text>

      {/* Bottom panel: Powder diffraction stick pattern |S|^2 * m vs 2*theta */}
      <text x="15" y="149" fontSize="11">Powder sticks |S|²·m against 2θ · ○ absent</text>
      {[45, 90, 135].map(deg => (
        <path key={deg} d={`M${fixed(px(deg))} 166V${BASE}`} stroke={PLATE.guide} strokeOpacity="0.45" strokeDasharray="2 3" />
      ))}
      <path d={`M${LEFT} ${BASE}H${RIGHT}`} stroke={PLATE.ink} />

      {showScanCursor && (
        <g>
          <path d={`M${fixed(scanX)} 166V${BASE}`} stroke={PLATE.copper} strokeOpacity="0.55" strokeDasharray="2 2" />
          <polygon points={plotPoints([[scanX - 3.2, 162], [scanX + 3.2, 162], [scanX, 167]])} fill={PLATE.copper} />
        </g>
      )}

      {allowedLines.map(line => {
        const x = px(line.twoThetaDeg)
        const h = Math.max(5, (RISE * line.weight) / state.powder.maxWeight)
        const selected = line.n2 === state.bragg.n2
        return (
          <line key={line.n2} x1={fixed(x)} y1={BASE} x2={fixed(x)} y2={fixed(BASE - h)}
            stroke={selected ? PLATE.violet : PLATE.blue} strokeWidth={selected ? 2.8 : 1.7} />
        )
      })}

      {placedLabels.map(item => (
        <text key={item.n2} x={fixed(item.x)} y={fixed(item.y)} fontSize="10.5" textAnchor="middle"
          fill={item.selected ? PLATE.violet : PLATE.ink} fontWeight={item.selected ? 700 : 400}>
          {item.text}
        </text>
      ))}

      {absentLines.map(line => {
        const selected = line.n2 === state.bragg.n2
        return (
          <circle key={line.n2} cx={fixed(px(line.twoThetaDeg))} cy={BASE + 6.5} r="2.3"
            fill={PLATE.paper} stroke={selected ? PLATE.rose : PLATE.muted} strokeWidth={selected ? 1.5 : 1} />
        )
      })}

      {selectedAbsent && (
        <g>
          <line x1={fixed(px(selectedAbsent.twoThetaDeg))} y1={BASE} x2={fixed(px(selectedAbsent.twoThetaDeg))} y2={BASE - 32}
            stroke={PLATE.rose} strokeWidth="1.4" strokeDasharray="3 2" />
          <text x={fixed(Math.min(RIGHT - 28, Math.max(LEFT + 28, px(selectedAbsent.twoThetaDeg))))} y={BASE - 36}
            fontSize="10.5" textAnchor="middle" fill={PLATE.rose} fontWeight="600">
            {selectedAbsent.label} (S=0)
          </text>
        </g>
      )}

      {allowedLines.length === 0 && (
        <text x="164" y="200" fontSize="11" textAnchor="middle" fill={PLATE.rose} fontWeight="600">
          No allowed lines ≤ 180° (λ &gt; 2d₁₁₁)
        </text>
      )}

      {[0, 45, 90, 135, 180].map(deg => (
        <text key={deg} x={fixed(px(deg))} y="249" fontSize="10.5"
          textAnchor={deg === 0 ? 'start' : deg === 180 ? 'end' : 'middle'}>
          {deg}°
        </text>
      ))}

      <text x="15" y="268" fontSize="10.5" fill={PLATE.muted}>
        {state.powder.allowedCount} allowed · {state.powder.absentCount} absent ≤ 180°
      </text>
      <text x="305" y="268" fontSize="10.5" textAnchor="end" fill={PLATE.copper}>
        path {state.effectiveOrder.toFixed(2)}λ · 2α {state.twoAlphaDeg.toFixed(1)}°
      </text>
    </Plate>
  )
}
