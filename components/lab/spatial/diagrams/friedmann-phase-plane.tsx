import React from 'react'
import {
  PLANCK_PARAMS,
  bounceBoundaryOmegaLambda,
  crunchBoundaryOmegaLambda,
  phaseSpaceState,
  type CosmicFate,
} from '../../../../lib/lab/spatial/models/friedmann-phase-plane'
import { PLATE, Plate, plotPoints, type PlateProps } from './plate'

const signed = (value: number, digits: number): string => {
  const abs = Math.abs(value).toFixed(digits)
  if (Number(abs) === 0) return abs
  return value < 0 ? `−${abs}` : `+${abs}`
}

const minus = (value: number, digits: number): string => {
  const abs = Math.abs(value).toFixed(digits)
  return value < 0 && Number(abs) !== 0 ? `−${abs}` : abs
}

function fateColor(fate: CosmicFate): string {
  if (fate === 'bounce') return PLATE.rose
  if (fate === 'crunch') return PLATE.copper
  if (fate === 'loitering') return PLATE.violet
  if (fate === 'coasting') return PLATE.blue
  return PLATE.teal
}

// Left panel: (Omega_m, Omega_Lambda) cosmic destiny phase map.
const MAP_L = 34
const MAP_R = 172
const MAP_T = 65
const MAP_B = 197
const OM_MIN = 0
const OM_MAX = 2.6
const OL_MIN = -0.7
const OL_MAX = 2.65

const mx = (om: number): number => MAP_L + ((om - OM_MIN) / (OM_MAX - OM_MIN)) * (MAP_R - MAP_L)
const my = (ol: number): number => MAP_B - ((ol - OL_MIN) / (OL_MAX - OL_MIN)) * (MAP_B - MAP_T)

// Right panel: scale factor a(tau) against dimensionless time tau = H_0 (t - t_0).
const TRAJ_L = 204
const TRAJ_R = 308
const TRAJ_T = 65
const TRAJ_B = 197
const TAU_MIN = -1.4
const TAU_MAX = 2.8
const A_MIN = 0
const A_MAX = 2.6

const tx = (tau: number): number => TRAJ_L + ((tau - TAU_MIN) / (TAU_MAX - TAU_MIN)) * (TRAJ_R - TRAJ_L)
const ty = (a: number): number => TRAJ_B - ((a - A_MIN) / (A_MAX - A_MIN)) * (TRAJ_B - TRAJ_T)

/**
 * Liang-Barsky clip of a polyline against [xMin, xMax] x [yMin, yMax], returning contiguous
 * visible segments in mapped SVG pixel coordinates so no clipPath IDs are needed.
 */
function clipPolyline(
  pts: [number, number][],
  xMin: number,
  xMax: number,
  yMin: number,
  yMax: number,
  mapX: (x: number) => number,
  mapY: (y: number) => number,
): [number, number][][] {
  const segments: [number, number][][] = []
  let current: [number, number][] = []

  const clipSegment = (
    x0: number,
    y0: number,
    x1: number,
    y1: number,
  ): [[number, number], [number, number]] | null => {
    let t0 = 0
    let t1 = 1
    const dx = x1 - x0
    const dy = y1 - y0
    const checks: [number, number][] = [
      [-dx, x0 - xMin],
      [dx, xMax - x0],
      [-dy, y0 - yMin],
      [dy, yMax - y0],
    ]
    for (const [p, q] of checks) {
      if (Math.abs(p) < 1e-12) {
        if (q < 0) return null
      } else {
        const r = q / p
        if (p < 0) {
          if (r > t1) return null
          if (r > t0) t0 = r
        } else {
          if (r < t0) return null
          if (r < t1) t1 = r
        }
      }
    }
    return [
      [x0 + t0 * dx, y0 + t0 * dy],
      [x0 + t1 * dx, y0 + t1 * dy],
    ]
  }

  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1]
    const [x1, y1] = pts[i]
    const clipped = clipSegment(x0, y0, x1, y1)
    if (!clipped) {
      if (current.length >= 2) segments.push(current)
      current = []
      continue
    }
    const [a, b] = clipped
    const mappedA: [number, number] = [mapX(a[0]), mapY(a[1])]
    const mappedB: [number, number] = [mapX(b[0]), mapY(b[1])]
    const continued =
      current.length > 0 &&
      Math.hypot(current[current.length - 1][0] - mappedA[0], current[current.length - 1][1] - mappedA[1]) < 0.4
    if (!continued) {
      if (current.length >= 2) segments.push(current)
      current = [mappedA, mappedB]
    } else {
      current.push(mappedB)
    }
  }
  if (current.length >= 2) segments.push(current)
  return segments
}

// Precompute exact static phase-space boundary polylines once.
const BOUNCE_CURVE = (() => {
  const raw: [number, number][] = [[0, 1]]
  for (let i = 1; i <= 80; i++) {
    const om = (1.15 * i) / 80
    raw.push([om, bounceBoundaryOmegaLambda(om)])
  }
  return clipPolyline(raw, OM_MIN, OM_MAX, OL_MIN, OL_MAX, mx, my)
})()

const CRUNCH_CURVE = (() => {
  const raw: [number, number][] = [
    [0, 0],
    [1, 0],
  ]
  for (let i = 1; i <= 60; i++) {
    const om = 1 + ((OM_MAX - 1) * i) / 60
    raw.push([om, crunchBoundaryOmegaLambda(om)])
  }
  return clipPolyline(raw, OM_MIN, OM_MAX, OL_MIN, OL_MAX, mx, my)
})()

const FLAT_LINE = clipPolyline(
  [
    [0, 1],
    [1 - OL_MIN, OL_MIN],
  ],
  OM_MIN,
  OM_MAX,
  OL_MIN,
  OL_MAX,
  mx,
  my,
)

const ACCEL_LINE = clipPolyline(
  [
    [0, 0],
    [OM_MAX, 0.5 * OM_MAX],
  ],
  OM_MIN,
  OM_MAX,
  OL_MIN,
  OL_MAX,
  mx,
  my,
)

/**
 * Linked ink-on-paper plate for the Friedmann cosmological phase space Lab.
 * Left: classic (Omega_m, Omega_Lambda) cosmic destiny phase map with flatness, acceleration,
 * Big Crunch, and No-Big-Bang bounce boundaries marking Planck 2018 and the active model.
 * Right: exact RK4 scale factor trajectory a(tau) contrasted with the chosen reference model.
 */
export function FriedmannPhasePlaneDiagram({ params, fraction }: PlateProps) {
  const state = phaseSpaceState(
    {
      omegaLambda: params.omegaLambda ?? PLANCK_PARAMS.omegaLambda,
      omegaM: params.omegaM ?? PLANCK_PARAMS.omegaM,
      reference: params.reference ?? 1,
    },
    fraction,
  )
  const { active, reference, referenceLabel, current } = state
  const activeColor = fateColor(active.fate)

  const refSegments = clipPolyline(
    reference.trajectory.map(pt => [pt.tau, pt.a] as [number, number]),
    TAU_MIN,
    TAU_MAX,
    A_MIN,
    A_MAX,
    tx,
    ty,
  )
  const activeSegments = clipPolyline(
    active.trajectory.map(pt => [pt.tau, pt.a] as [number, number]),
    TAU_MIN,
    TAU_MAX,
    A_MIN,
    A_MAX,
    tx,
    ty,
  )

  const clampedTau = Math.max(TAU_MIN, Math.min(TAU_MAX, current.tau))
  const clampedA = Math.max(A_MIN, Math.min(A_MAX, current.a))
  const ballX = tx(clampedTau)
  const ballY = ty(clampedA)

  const activeMapX = mx(Math.max(OM_MIN, Math.min(OM_MAX, active.omegaM)))
  const activeMapY = my(Math.max(OL_MIN, Math.min(OL_MAX, active.omegaLambda)))
  const planckX = mx(PLANCK_PARAMS.omegaM)
  const planckY = my(PLANCK_PARAMS.omegaLambda)
  const nearPlanck = Math.hypot(activeMapX - planckX, activeMapY - planckY) < 9

  const detailLine1 = active.fate === 'bounce' && active.aMin !== null
    ? `Ω_k ${signed(active.omegaK, 3)} · q₀ ${signed(active.q0, 3)} · a_min ${active.aMin.toFixed(3)}`
    : active.recollapses && active.aMax !== null
    ? `Ω_k ${signed(active.omegaK, 3)} · q₀ ${signed(active.q0, 3)} · a_max ${active.aMax.toFixed(3)}`
    : active.reachesTransition && active.zAcc !== null
    ? `Ω_k ${signed(active.omegaK, 3)} · q₀ ${signed(active.q0, 3)} · z_acc ${minus(active.zAcc, 3)}`
    : `Ω_k ${signed(active.omegaK, 3)} · q₀ ${signed(active.q0, 3)} · Λ = 0`

  const aDisplay = current.atSingularity ? '0.000' : current.a.toFixed(3)
  const detailLine2 = active.hasBigBang
    ? `Age ${active.pastDurationGyr.toFixed(2)} Gyr (H₀t₀ ${active.pastDurationH0.toFixed(3)}) · a = ${aDisplay}`
    : `Bounce ${active.pastDurationGyr.toFixed(2)} Gyr ago · z_max ${(active.maxRedshift ?? 0).toFixed(2)} · a = ${aDisplay}`

  const ageSentence = active.hasBigBang
    ? `Cosmic age is ${active.pastDurationGyr.toFixed(2)} Gyr (H_0 t_0 = ${active.pastDurationH0.toFixed(3)}).`
    : `No Big Bang: minimum scale factor is a_min = ${(active.aMin ?? 0).toFixed(3)} (z_max = ${(active.maxRedshift ?? 0).toFixed(2)}), ${(active.pastDurationGyr).toFixed(2)} Gyr ago.`

  const transitionSentence = active.reachesTransition && active.zAcc !== null
    ? ` Acceleration transition redshift z_acc = ${minus(active.zAcc, 3)}.`
    : active.recollapses && active.aMax !== null
    ? ` Maximum scale factor a_max = ${active.aMax.toFixed(3)}, total lifetime ${(active.crunchLifetimeGyr ?? 0).toFixed(1)} Gyr.`
    : ''

  const title = `FLRW cosmology at Omega_m = ${active.omegaM.toFixed(3)}, Omega_Lambda = ${minus(active.omegaLambda, 3)}: ${active.curvatureLabel} with Omega_k = ${signed(active.omegaK, 3)}, deceleration q_0 = ${signed(active.q0, 3)}, fate ${active.fateLabel}. ${ageSentence}${transitionSentence} At tau = ${signed(current.tau, 2)}, scale factor a = ${aDisplay}, compared against ${referenceLabel}.`

  return (
    <Plate title={title} heading="Curvature is not destiny">
      <text x="15" y="42" fontSize="11" fontWeight="600" fill={activeColor}>
        {active.curvatureLabel} · {active.fateLabel}
      </text>

      {/* Left panel: (Omega_m, Omega_Lambda) cosmic destiny phase map */}
      <text x={MAP_L} y="59" fontSize="10.5" fill={PLATE.ink}>Phase map (Ω_m, Ω_Λ)</text>
      <rect x={MAP_L} y={MAP_T} width={MAP_R - MAP_L} height={MAP_B - MAP_T} fill="none" stroke={PLATE.guide} />

      {/* Phase boundaries */}
      {FLAT_LINE.map((seg, i) => (
        <polyline key={`flat-${i}`} points={plotPoints(seg)} fill="none" stroke={PLATE.violet} strokeWidth="1.35" strokeDasharray="4 2" />
      ))}
      {ACCEL_LINE.map((seg, i) => (
        <polyline key={`acc-${i}`} points={plotPoints(seg)} fill="none" stroke={PLATE.olive} strokeWidth="1.2" strokeDasharray="2 2" />
      ))}
      {CRUNCH_CURVE.map((seg, i) => (
        <polyline key={`cr-${i}`} points={plotPoints(seg)} fill="none" stroke={PLATE.copper} strokeWidth="1.65" />
      ))}
      {BOUNCE_CURVE.map((seg, i) => (
        <polyline key={`bn-${i}`} points={plotPoints(seg)} fill="none" stroke={PLATE.rose} strokeWidth="1.65" />
      ))}

      {/* Clean non-overlapping region labels */}
      <text x={mx(0.06)} y={my(2.34)} textAnchor="start" fontSize="10.5" fill={PLATE.rose}>Bounce</text>
      <text x={mx(1.88)} y={my(1.82)} textAnchor="middle" fontSize="10.5" fill={PLATE.teal}>Accel.</text>
      <text x={mx(2.08)} y={my(0.42)} textAnchor="middle" fontSize="10.5" fill={PLATE.muted}>Decel.</text>
      <text x={mx(2.05)} y={my(-0.44)} textAnchor="middle" fontSize="10.5" fill={PLATE.copper}>Crunch</text>
      <text x={mx(1.08)} y={my(-0.48)} textAnchor="end" fontSize="10.5" fill={PLATE.violet}>k=0</text>

      {/* Planck 2018 marker and active model dot */}
      <circle cx={planckX} cy={planckY} r="3.3" fill={PLATE.paper} stroke={PLATE.blue} strokeWidth="1.5" />
      {!nearPlanck && (
        <text x={planckX + 6} y={planckY + 3.5} fontSize="10.5" fontWeight="600" fill={PLATE.blue}>P</text>
      )}
      <circle cx={activeMapX} cy={activeMapY} r="4.2" fill={activeColor} stroke={PLATE.paper} strokeWidth="1.4" />

      {/* Left panel ticks and axis label */}
      {[2, 1, 0].map(val => (
        <g key={`oly-${val}`}>
          <path d={`M${MAP_L - 3} ${my(val).toFixed(2)}H${MAP_L}`} stroke={PLATE.guide} />
          <text x={MAP_L - 5} y={my(val) + 3.5} textAnchor="end" fontSize="10.5">{val}</text>
        </g>
      ))}
      <path d={`M${MAP_L - 3} ${my(-0.5).toFixed(2)}H${MAP_L}`} stroke={PLATE.guide} />
      <text x={MAP_L - 5} y={my(-0.5) + 3.5} textAnchor="end" fontSize="10.5">−.5</text>

      {[0, 1, 2].map(val => (
        <g key={`omx-${val}`}>
          <path d={`M${mx(val).toFixed(2)} ${MAP_B}V${MAP_B + 3}`} stroke={PLATE.guide} />
          <text x={mx(val)} y={MAP_B + 13} textAnchor="middle" fontSize="10.5">{val}</text>
        </g>
      ))}
      <text x={(MAP_L + MAP_R) / 2} y={MAP_B + 25} textAnchor="middle" fontSize="10.5" fill={PLATE.muted}>Ω_m</text>

      {/* Right panel: scale factor a(tau) trajectory */}
      <text x={TRAJ_L} y="59" fontSize="10.5" fill={PLATE.ink}>Scale factor a(τ)</text>
      <rect x={TRAJ_L} y={TRAJ_T} width={TRAJ_R - TRAJ_L} height={TRAJ_B - TRAJ_T} fill="none" stroke={PLATE.guide} />
      <path d={`M${tx(0).toFixed(2)} ${TRAJ_T}V${TRAJ_B}`} stroke={PLATE.guide} strokeDasharray="2 3" />
      <path d={`M${TRAJ_L} ${ty(1).toFixed(2)}H${TRAJ_R}`} stroke={PLATE.guide} strokeDasharray="2 3" />
      {active.aPeak !== null && active.aPeak > A_MIN && active.aPeak < A_MAX && (
        <path d={`M${TRAJ_L} ${ty(active.aPeak).toFixed(2)}H${TRAJ_R}`} stroke={PLATE.olive} strokeOpacity="0.55" strokeDasharray="2 2" />
      )}

      {/* Reference dashed curve and active solid curve */}
      {refSegments.map((seg, i) => (
        <polyline key={`ref-${i}`} points={plotPoints(seg)} fill="none" stroke={PLATE.blue} strokeWidth="1.25" strokeDasharray="3 2" />
      ))}
      {activeSegments.map((seg, i) => (
        <polyline key={`act-${i}`} points={plotPoints(seg)} fill="none" stroke={activeColor} strokeWidth="2" strokeLinejoin="round" />
      ))}

      {/* Today anchor (0, 1) and active rolling ball */}
      <circle cx={tx(0)} cy={ty(1)} r="2.6" fill={PLATE.paper} stroke={PLATE.ink} strokeWidth="1.2" />
      <circle cx={ballX} cy={ballY} r="4" fill={activeColor} stroke={PLATE.paper} strokeWidth="1.3" />

      {/* Right panel ticks and axis label */}
      {[0, 1, 2].map(val => (
        <g key={`ay-${val}`}>
          <path d={`M${TRAJ_L - 3} ${ty(val).toFixed(2)}H${TRAJ_L}`} stroke={PLATE.guide} />
          <text x={TRAJ_L - 5} y={ty(val) + 3.5} textAnchor="end" fontSize="10.5">{val}</text>
        </g>
      ))}
      {[-1, 0, 1, 2].map(val => (
        <g key={`tx-${val}`}>
          <path d={`M${tx(val).toFixed(2)} ${TRAJ_B}V${TRAJ_B + 3}`} stroke={PLATE.guide} />
          <text x={tx(val)} y={TRAJ_B + 13} textAnchor="middle" fontSize="10.5">{val < 0 ? `−${Math.abs(val)}` : val}</text>
        </g>
      ))}
      <text x={(TRAJ_L + TRAJ_R) / 2} y={TRAJ_B + 25} textAnchor="middle" fontSize="10.5" fill={PLATE.muted}>τ = H₀(t − t₀)</text>

      {/* Bottom quantitative summary strip */}
      <path d="M15 234H305" stroke={PLATE.guide} strokeWidth="0.8" />
      <text x="15" y="250" fontSize="10.5" fontWeight="600" fill={activeColor}>{detailLine1}</text>
      <text x="15" y="267" fontSize="10.5" fill={PLATE.ink}>{detailLine2}</text>
    </Plate>
  )
}
