import React from 'react'
import {
  LUNG_PO2,
  MAX_PO2,
  MUSCLE_PO2,
  hillLogit,
  mwcFrameState,
} from '../../../../lib/lab/spatial/models/enzyme-allostery-mwc'
import { PLATE, Plate, plotPoints, type PlateProps } from './plate'

const LOG_P_MIN = 0
const LOG_P_MAX = 2.2
const LOGIT_MIN = -2
const LOGIT_MAX = 2

const formatL = (L: number) => (L >= 1000 ? Math.round(L).toLocaleString('en-US') : L >= 10 ? L.toFixed(0) : L.toFixed(1))

/**
 * Clip a polyline in data coordinates (x, y) to the horizontal strip y ∈ [yMin, yMax],
 * inserting exact linear boundary crossings so Hill curves never bleed outside the panel.
 */
function clipPolylineToY(
  pts: [number, number][],
  yMin: number,
  yMax: number,
): [number, number][][] {
  const segments: [number, number][][] = []
  let current: [number, number][] = []

  const clampY = (a: [number, number], b: [number, number]): [[number, number], [number, number]] | null => {
    let t0 = 0
    let t1 = 1
    const dy = b[1] - a[1]
    if (Math.abs(dy) < 1e-12) {
      if (a[1] < yMin || a[1] > yMax) return null
      return [a, b]
    }
    const ta = (yMin - a[1]) / dy
    const tb = (yMax - a[1]) / dy
    const enter = Math.min(ta, tb)
    const exit = Math.max(ta, tb)
    t0 = Math.max(t0, enter)
    t1 = Math.min(t1, exit)
    if (t0 > t1) return null
    const lerp = (t: number): [number, number] => [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]
    return [lerp(t0), lerp(t1)]
  }

  for (let i = 0; i < pts.length - 1; i++) {
    const clipped = clampY(pts[i], pts[i + 1])
    if (!clipped) {
      if (current.length >= 2) segments.push(current)
      current = []
      continue
    }
    const [p0, p1] = clipped
    if (!current.length) {
      current.push(p0, p1)
    } else {
      const last = current[current.length - 1]
      if (Math.hypot(last[0] - p0[0], last[1] - p0[1]) < 1e-6) {
        current.push(p1)
      } else {
        if (current.length >= 2) segments.push(current)
        current = [p0, p1]
      }
    }
  }
  if (current.length >= 2) segments.push(current)
  return segments
}

/**
 * Linked 320 × 278 ink-on-paper plate for the Monod–Wyman–Changeux allosteric model:
 * top panel plots Y(pO₂) and R̄(pO₂) against hyperbolic myoglobin with the 100 → 20 mmHg delivery gap;
 * bottom panel plots the Hill transform log₁₀[Y/(1 − Y)] vs log₁₀(pO₂) with exact slope n_H at P₅₀.
 */
export function EnzymeAllosteryMwcDiagram({ params, fraction }: PlateProps) {
  const state = mwcFrameState({ logL: params.logL, c: params.c, kr: params.kr }, fraction)
  const { current, lung, muscle, p50, hillAtP50, hbDelivery, mbDelivery, deliveryRatio } = state

  // Top panel: saturation Y(pO₂) for pO₂ ∈ [0, 120] mmHg, Y ∈ [0, 1].
  const sx = (p: number) => 44 + (254 * Math.min(MAX_PO2, Math.max(0, p))) / MAX_PO2
  const sy = (y: number) => 126 - 76 * Math.min(1, Math.max(0, y))

  const hbSatPts: [number, number][] = state.saturationCurve.map(s => [sx(s.pO2), sy(s.yHb)])
  const mbSatPts: [number, number][] = state.saturationCurve.map(s => [sx(s.pO2), sy(s.yMb)])
  const rBarPts: [number, number][] = state.saturationCurve.map(s => [sx(s.pO2), sy(s.rBar)])

  const yLungHb = sy(lung.saturation)
  const yMuscleHb = sy(muscle.saturation)
  const yLungMb = sy(lung.myoglobin)
  const yMuscleMb = sy(muscle.myoglobin)
  const deliveryHeight = Math.abs(yMuscleHb - yLungHb)

  // Bottom panel: Hill plot log₁₀[Y/(1−Y)] ∈ [−2, +2] vs log₁₀(pO₂) ∈ [0, 2.2].
  const hx = (log10P: number) => 44 + (254 * (log10P - LOG_P_MIN)) / (LOG_P_MAX - LOG_P_MIN)
  const hy = (logit: number) => 195 - (29 * logit) / 2

  const hbHillRaw: [number, number][] = state.hillCurve.map(s => [s.log10P, s.logitHb])
  const mbHillRaw: [number, number][] = state.hillCurve.map(s => [s.log10P, s.logitMb])
  const hbHillSegments = clipPolylineToY(hbHillRaw, LOGIT_MIN, LOGIT_MAX)
  const mbHillSegments = clipPolylineToY(mbHillRaw, LOGIT_MIN, LOGIT_MAX)

  // Hill tangent segment at P₅₀ with exact slope n_H(P₅₀), clipped cleanly to the panel box.
  const logP50 = Math.log10(Math.max(1e-6, p50))
  const slope = Math.max(0.1, hillAtP50)
  const halfSpanX = Math.min(0.45, 1.55 / slope)
  const tanX0 = Math.max(LOG_P_MIN, logP50 - halfSpanX)
  const tanX1 = Math.min(LOG_P_MAX, logP50 + halfSpanX)
  const tanRaw: [number, number][] = [
    [tanX0, slope * (tanX0 - logP50)],
    [tanX1, slope * (tanX1 - logP50)],
  ]
  const tanSegments = clipPolylineToY(tanRaw, LOGIT_MIN + 0.08, LOGIT_MAX - 0.08)
  const p50InHill = logP50 >= LOG_P_MIN && logP50 <= LOG_P_MAX

  // Active pressure marker on Hill panel (when inside plotted range).
  const activeLogP = state.pO2 > 0 ? Math.log10(state.pO2) : null
  const activeLogit = hillLogit(current.saturation)
  const activeInHill =
    activeLogP !== null &&
    activeLogit !== null &&
    activeLogP >= LOG_P_MIN &&
    activeLogP <= LOG_P_MAX &&
    activeLogit >= LOGIT_MIN &&
    activeLogit <= LOGIT_MAX

  const title = `At pO₂ ${state.pO2.toFixed(1)} mmHg with L = ${formatL(state.L)}, c = ${params.c.toFixed(3)} and K_R = ${params.kr.toFixed(1)} mmHg, MWC haemoglobin saturation is ${(current.saturation * 100).toFixed(1)}% with relaxed fraction R̄ = ${(current.rFraction * 100).toFixed(1)}%, compared with ${(current.myoglobin * 100).toFixed(1)}% for myoglobin. Half-saturation is P₅₀ = ${p50.toFixed(1)} mmHg with Hill slope n_H = ${hillAtP50.toFixed(2)}, delivering ${(hbDelivery * 100).toFixed(1)}% between 100 and 20 mmHg versus ${(mbDelivery * 100).toFixed(1)}% for myoglobin (${deliveryRatio.toFixed(1)}×).`

  return (
    <Plate title={title} heading="Sigmoid switch & Hill plot">
      {/* Top panel header and inline key */}
      <text x="15" y="41" fontSize="11">Saturation Y (mmHg)</text>
      <path d="M134 37.5H144" stroke={PLATE.teal} strokeWidth="2" />
      <text x="147" y="41" fontSize="10.5" fill={PLATE.teal} fontWeight="600">Hb</text>
      <path d="M168 37.5H178" stroke={PLATE.copper} strokeWidth="1.6" strokeDasharray="3 2" />
      <text x="181" y="41" fontSize="10.5" fill={PLATE.copper} fontWeight="600">Mb</text>
      <path d="M204 37.5H214" stroke={PLATE.violet} strokeWidth="1.4" strokeDasharray="1.5 2" />
      <text x="217" y="41" fontSize="10.5" fill={PLATE.violet} fontWeight="600">R-state</text>
      <text x="305" y="41" textAnchor="end" fontSize="10.5" fill={PLATE.blue} fontWeight="600">
        P₅₀ {p50.toFixed(1)}
      </text>

      {/* Top plot frame & guides */}
      <rect x={sx(0)} y={sy(1)} width={sx(MAX_PO2) - sx(0)} height={sy(0) - sy(1)} fill="none" stroke={PLATE.guide} />
      <path d={`M${sx(0)} ${sy(0.5)}H${sx(MAX_PO2)}`} stroke={PLATE.guide} strokeDasharray="2 3" />
      <path d={`M${sx(MUSCLE_PO2)} ${sy(1)}V${sy(0)}`} stroke={PLATE.guide} strokeDasharray="2 3" />
      <path d={`M${sx(LUNG_PO2)} ${sy(1)}V${sy(0)}`} stroke={PLATE.guide} strokeDasharray="2 3" />

      {/* Shaded MWC oxygen delivery gap ΔY between lung (100 mmHg) and working muscle (20 mmHg) */}
      <rect
        x={sx(MUSCLE_PO2)}
        y={Math.min(yLungHb, yMuscleHb)}
        width={sx(LUNG_PO2) - sx(MUSCLE_PO2)}
        height={deliveryHeight}
        fill={PLATE.teal}
        fillOpacity="0.12"
      />
      {/* Delivery comparison bars right of 100 mmHg */}
      <path
        d={`M${(sx(LUNG_PO2) + 5).toFixed(1)} ${yLungHb.toFixed(1)}V${yMuscleHb.toFixed(1)} M${(sx(LUNG_PO2) + 2.5).toFixed(1)} ${yLungHb.toFixed(1)}H${(sx(LUNG_PO2) + 7.5).toFixed(1)} M${(sx(LUNG_PO2) + 2.5).toFixed(1)} ${yMuscleHb.toFixed(1)}H${(sx(LUNG_PO2) + 7.5).toFixed(1)}`}
        stroke={PLATE.teal}
        strokeWidth="1.6"
        fill="none"
      />
      <path
        d={`M${(sx(LUNG_PO2) + 12).toFixed(1)} ${yLungMb.toFixed(1)}V${yMuscleMb.toFixed(1)} M${(sx(LUNG_PO2) + 10).toFixed(1)} ${yLungMb.toFixed(1)}H${(sx(LUNG_PO2) + 14).toFixed(1)} M${(sx(LUNG_PO2) + 10).toFixed(1)} ${yMuscleMb.toFixed(1)}H${(sx(LUNG_PO2) + 14).toFixed(1)}`}
        stroke={PLATE.copper}
        strokeWidth="1.5"
        fill="none"
      />
      {deliveryHeight >= 18 && (
        <text
          x={sx(LUNG_PO2) + 18}
          y={0.5 * (yLungHb + yMuscleHb) + 4}
          fontSize="10.5"
          fill={PLATE.teal}
          fontWeight="600"
        >
          ΔY
        </text>
      )}

      {/* Saturation curves */}
      <polyline points={plotPoints(mbSatPts)} fill="none" stroke={PLATE.copper} strokeWidth="1.5" strokeDasharray="4 3" />
      <polyline points={plotPoints(rBarPts)} fill="none" stroke={PLATE.violet} strokeWidth="1.3" strokeDasharray="1.5 2.5" />
      <polyline points={plotPoints(hbSatPts)} fill="none" stroke={PLATE.teal} strokeWidth="2" />

      {/* Physiological landmarks on MWC curve */}
      <circle cx={sx(MUSCLE_PO2)} cy={yMuscleHb} r="2.6" fill={PLATE.teal} />
      <circle cx={sx(LUNG_PO2)} cy={yLungHb} r="2.6" fill={PLATE.teal} />

      {/* Live active pO₂ cursor */}
      <path d={`M${sx(state.pO2).toFixed(2)} ${sy(1)}V${sy(0)}`} stroke={PLATE.blue} strokeOpacity="0.45" />
      <circle cx={sx(state.pO2)} cy={sy(current.myoglobin)} r="3" fill={PLATE.copper} stroke={PLATE.paper} strokeWidth="1" />
      <circle cx={sx(state.pO2)} cy={sy(current.saturation)} r="4" fill={PLATE.teal} stroke={PLATE.paper} strokeWidth="1.4" />

      {/* Top panel axis ticks */}
      {[1, 0.5, 0].map(val => (
        <text key={val} x={sx(0) - 5} y={sy(val) + 3.5} textAnchor="end" fontSize="10.5">
          {val === 0 ? '0' : val.toFixed(1)}
        </text>
      ))}
      <text x={sx(0)} y="138" textAnchor="middle" fontSize="10.5">0</text>
      <text x={sx(MUSCLE_PO2)} y="138" textAnchor="middle" fontSize="10.5" fill={PLATE.ink}>20 muscle</text>
      <text x={sx(60)} y="138" textAnchor="middle" fontSize="10.5">60</text>
      <text x={sx(LUNG_PO2)} y="138" textAnchor="middle" fontSize="10.5" fill={PLATE.ink}>100 lung</text>

      {/* Bottom panel: Hill plot */}
      <text x="15" y="157" fontSize="11">Hill plot · log₁₀[Y/(1−Y)] vs pO₂ (mmHg)</text>
      <rect x={hx(LOG_P_MIN)} y={hy(LOGIT_MAX)} width={hx(LOG_P_MAX) - hx(LOG_P_MIN)} height={hy(LOGIT_MIN) - hy(LOGIT_MAX)} fill="none" stroke={PLATE.guide} />
      <path d={`M${hx(LOG_P_MIN)} ${hy(0)}H${hx(LOG_P_MAX)}`} stroke={PLATE.guide} strokeDasharray="2 3" />

      {/* Clipped Hill polylines */}
      {mbHillSegments.map((seg, idx) => (
        <polyline
          key={`mb-${idx}`}
          points={plotPoints(seg.map(([lx, ly]) => [hx(lx), hy(ly)]))}
          fill="none"
          stroke={PLATE.copper}
          strokeWidth="1.4"
          strokeDasharray="4 3"
        />
      ))}
      {hbHillSegments.map((seg, idx) => (
        <polyline
          key={`hb-${idx}`}
          points={plotPoints(seg.map(([lx, ly]) => [hx(lx), hy(ly)]))}
          fill="none"
          stroke={PLATE.teal}
          strokeWidth="2"
        />
      ))}
      {tanSegments.map((seg, idx) => (
        <polyline
          key={`tan-${idx}`}
          points={plotPoints(seg.map(([lx, ly]) => [hx(lx), hy(ly)]))}
          fill="none"
          stroke={PLATE.blue}
          strokeWidth="1.6"
        />
      ))}
      {p50InHill && (
        <circle cx={hx(logP50)} cy={hy(0)} r="3.2" fill={PLATE.blue} stroke={PLATE.paper} strokeWidth="1" />
      )}
      {activeInHill && activeLogP !== null && activeLogit !== null && (
        <circle cx={hx(activeLogP)} cy={hy(activeLogit)} r="3.8" fill={PLATE.teal} stroke={PLATE.paper} strokeWidth="1.3" />
      )}

      {/* Slope callout tucked cleanly into the upper-left corner of the Hill frame */}
      <text x={hx(LOG_P_MIN) + 6} y={hy(LOGIT_MAX) + 14} fontSize="11" fill={PLATE.blue} fontWeight="600">
        n<tspan dy="2.5" fontSize="8.5">H</tspan><tspan dy="-2.5" dx="2.5">= {hillAtP50.toFixed(2)}</tspan>
      </text>

      {/* Bottom panel axis ticks */}
      {[2, 0, -2].map(val => (
        <text key={val} x={hx(LOG_P_MIN) - 5} y={hy(val) + 3.5} textAnchor="end" fontSize="10.5">
          {val > 0 ? `+${val}` : val < 0 ? `−${Math.abs(val)}` : '0'}
        </text>
      ))}
      {[0, 1, 2].map(decade => (
        <text key={decade} x={hx(decade)} y="236" textAnchor="middle" fontSize="10.5">
          {10 ** decade}
        </text>
      ))}

      {/* Quantitative summary footer */}
      <text x="15" y="254" fontSize="11" fill={PLATE.teal} fontWeight="600">
        ΔY (100→20): Hb {(hbDelivery * 100).toFixed(1)}% vs Mb {(mbDelivery * 100).toFixed(1)}% ({deliveryRatio.toFixed(1)}×)
      </text>
      <text x="15" y="270" fontSize="11" fill={PLATE.ink}>
        pO₂ {state.pO2.toFixed(0)}: Y {(current.saturation * 100).toFixed(1)}% · R {(current.rFraction * 100).toFixed(1)}%
      </text>
      <text x="305" y="270" textAnchor="end" fontSize="11" fill={PLATE.copper}>
        L = {formatL(state.L)} · c = {params.c.toFixed(3)}
      </text>
    </Plate>
  )
}
