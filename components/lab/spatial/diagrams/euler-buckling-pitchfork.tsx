import React from 'react'
import {
  bucklingState, fixed, potential, solveEquilibria,
} from '../../../../lib/lab/spatial/models/euler-buckling-pitchfork'
import { PLATE, Plate, plotPoints, type PlateProps } from './plate'

/** Top panel: bifurcation diagram a(λ) for λ ∈ [0.2, 2.2], a ∈ [−1.15, +1.15]. */
const BIF = { left: 42, right: 304, top: 48, bottom: 132, lamMin: 0.2, lamMax: 2.2, aMax: 1.15 }
/** Bottom panel: potential energy U(a) for a ∈ [−1.20, +1.20]. */
const POT = { left: 42, right: 304, top: 158, bottom: 222, aMax: 1.2 }

const HALO = { paintOrder: 'stroke', stroke: PLATE.paper, strokeWidth: 3, strokeLinejoin: 'round' } as const

/**
 * Linked plate for Euler buckling and pitchfork bifurcation.
 * Top panel: equilibrium modal amplitude a(λ) across load ratio λ ∈ [0.20, 2.20], contrasting the
 * sharp ideal supercritical pitchfork (ε = 0) against the smooth broken pitchfork (ε > 0).
 * Bottom panel: fourth-order Landau–Koiter potential U(a; λ, ε) for the current load ratio with
 * the rolling state ball at (a(t), U(a(t))).
 */
export function EulerBucklingPitchforkDiagram({ params, fraction }: PlateProps) {
  const state = bucklingState(
    { loadRatio: params.loadRatio, imperfection: params.imperfection, kFactor: params.kFactor },
    fraction,
  )
  const { input, primary, secondary, unstable, liveAmplitude, liveEnergy, criticalLoad: pCr, appliedLoad, foldLoad } = state
  const { loadRatio: lam, imperfection: eps } = input

  // Top panel coordinates.
  const bx = (l: number) => BIF.left + ((l - BIF.lamMin) / (BIF.lamMax - BIF.lamMin)) * (BIF.right - BIF.left)
  const by = (a: number) => {
    const mid = 0.5 * (BIF.top + BIF.bottom)
    const half = 0.5 * (BIF.bottom - BIF.top) - 4
    return mid - (Math.max(-BIF.aMax, Math.min(BIF.aMax, a)) / BIF.aMax) * half
  }

  // Sample equilibrium branches over λ ∈ [0.2, 2.2].
  const primaryPts: [number, number][] = []
  const secondaryPts: [number, number][] = []
  const unstablePts: [number, number][] = []
  const idealUpperPts: [number, number][] = []
  const idealLowerPts: [number, number][] = []

  const samples = 100
  for (let i = 0; i <= samples; i++) {
    const l = BIF.lamMin + ((BIF.lamMax - BIF.lamMin) * i) / samples
    const eq = solveEquilibria(l, eps)
    primaryPts.push([bx(l), by(eq.primary.a)])
    if (eq.secondary) secondaryPts.push([bx(l), by(eq.secondary.a)])
    if (eq.unstable) unstablePts.push([bx(l), by(eq.unstable.a)])
    if (eps > 1e-9 && l >= 1) {
      const ideal = solveEquilibria(l, 0)
      idealUpperPts.push([bx(l), by(ideal.primary.a)])
      if (ideal.secondary) idealLowerPts.push([bx(l), by(ideal.secondary.a)])
    }
  }

  // Bottom panel: potential energy U(a) over a ∈ [−1.2, +1.2].
  const ux = (a: number) => POT.left + ((a + POT.aMax) / (2 * POT.aMax)) * (POT.right - POT.left)
  const potSamples: [number, number][] = []
  let uMin = Infinity
  let uMax = -Infinity
  for (let i = 0; i <= 120; i++) {
    const a = -POT.aMax + (2 * POT.aMax * i) / 120
    const u = potential(a, lam, eps)
    potSamples.push([a, u])
    if (u < uMin) uMin = u
    if (u > uMax) uMax = u
  }
  // Keep vertical range well-scaled so shallow wells remain readable and deep wells never clip.
  const uLow = Math.min(uMin, -0.02) - 0.04 * Math.max(0.15, uMax - uMin)
  const uHigh = Math.max(uMax, 0.12) + 0.06 * Math.max(0.15, uMax - uMin)
  const uy = (u: number) => POT.bottom - ((Math.max(uLow, Math.min(uHigh, u)) - uLow) / (uHigh - uLow)) * (POT.bottom - POT.top - 4) - 2
  const potPoly: [number, number][] = potSamples.map(([a, u]) => [ux(a), uy(u)])

  const branchSummary = secondary
    ? `Two stable buckled wells exist at a = ${fixed(primary.a, 4)} and a = ${fixed(secondary.a, 4)}, separated by an unstable barrier of ${fixed(state.barrierHeight, 4)} at a = ${fixed(unstable!.a, 4)}.`
    : eps > 0
      ? `One smooth equilibrium branch exists at a = ${fixed(primary.a, 4)}; the opposite branch detaches until λ_fold = ${fixed(foldLoad, 4)}.`
      : `The straight column at a = 0.0000 is the unique stable minimum with positive stiffness ${fixed(primary.curvature, 4)}.`

  const title = `Column with ${state.boundaryLabel} ends has critical load P_cr = ${fixed(pCr, 4)} N. At load ratio λ = ${fixed(lam, 2)} (P = ${fixed(appliedLoad, 4)} N) and imperfection ε = ${fixed(eps, 2)}, ${branchSummary} Live ball sits at a = ${fixed(liveAmplitude, 4)}.`

  return <Plate title={title} heading="Pitchfork and energy well">
    <text x="15" y="42" fontSize="11">Bifurcation diagram a(λ) · {eps > 0 ? `broken (ε = ${fixed(eps, 2)})` : 'ideal pitchfork (ε = 0)'}</text>

    {/* Top panel: bifurcation diagram */}
    <rect x={BIF.left} y={BIF.top} width={BIF.right - BIF.left} height={BIF.bottom - BIF.top} fill="none" stroke={PLATE.guide} />
    <path d={`M${BIF.left} ${by(0).toFixed(2)}H${BIF.right}`} stroke={PLATE.guide} strokeDasharray="2 3" />
    <path d={`M${bx(1).toFixed(2)} ${BIF.top}V${BIF.bottom}`} stroke={PLATE.muted} strokeOpacity="0.65" strokeDasharray="3 2" />

    {/* Ideal pitchfork ghost when ε > 0 */}
    {idealUpperPts.length >= 2 && (
      <polyline points={plotPoints(idealUpperPts)} fill="none" stroke={PLATE.guide} strokeWidth="1.2" strokeDasharray="3 2" />
    )}
    {idealLowerPts.length >= 2 && (
      <polyline points={plotPoints(idealLowerPts)} fill="none" stroke={PLATE.guide} strokeWidth="1.2" strokeDasharray="3 2" />
    )}

    {/* Actual branches */}
    {unstablePts.length >= 2 && (
      <polyline points={plotPoints(unstablePts)} fill="none" stroke={PLATE.rose} strokeWidth="1.5" strokeDasharray="4 2" />
    )}
    {secondaryPts.length >= 2 && (
      <polyline points={plotPoints(secondaryPts)} fill="none" stroke={PLATE.blue} strokeWidth="1.8" />
    )}
    <polyline points={plotPoints(primaryPts)} fill="none" stroke={PLATE.teal} strokeWidth="2.0" />

    {/* Current λ cursor and live ball */}
    <path d={`M${bx(lam).toFixed(2)} ${BIF.top}V${BIF.bottom}`} stroke={PLATE.ink} strokeOpacity="0.45" />
    <circle cx={bx(lam).toFixed(2)} cy={by(primary.a).toFixed(2)} r="3.0" fill={PLATE.teal} stroke={PLATE.paper} strokeWidth="1.0" />
    {secondary && <circle cx={bx(lam).toFixed(2)} cy={by(secondary.a).toFixed(2)} r="2.8" fill={PLATE.blue} stroke={PLATE.paper} strokeWidth="1.0" />}
    <circle cx={bx(lam).toFixed(2)} cy={by(liveAmplitude).toFixed(2)} r="3.8" fill={PLATE.olive} stroke={PLATE.paper} strokeWidth="1.2" />

    {/* Top panel axes labels */}
    <text x={BIF.left - 5} y={(by(1) + 3.5).toFixed(2)} textAnchor="end" fontSize="9.8">+1</text>
    <text x={BIF.left - 5} y={(by(0) + 3.5).toFixed(2)} textAnchor="end" fontSize="9.8">0</text>
    <text x={BIF.left - 5} y={(by(-1) + 3.5).toFixed(2)} textAnchor="end" fontSize="9.8">−1</text>
    <text x={BIF.left - 24} y={(by(0) + 3.5).toFixed(2)} textAnchor="end" fontSize="10" fill={PLATE.muted}>a</text>
    {[0.2, 1.0, 1.6, 2.2].map(v => (
      <text key={v} x={bx(v).toFixed(2)} y={BIF.bottom + 11} textAnchor="middle" fontSize="9.5" fill={PLATE.muted}>{v.toFixed(1)}</text>
    ))}
    <text x={bx(1).toFixed(2)} y={BIF.top + 11} textAnchor="middle" fontSize="9.2" fill={PLATE.muted} {...HALO}>λ = 1</text>

    {/* Bottom panel: potential energy U(a) */}
    <text x="15" y="152" fontSize="11">Potential energy U(a) at λ = {fixed(lam, 2)}</text>
    <rect x={POT.left} y={POT.top} width={POT.right - POT.left} height={POT.bottom - POT.top} fill="none" stroke={PLATE.guide} />
    <path d={`M${ux(0).toFixed(2)} ${POT.top}V${POT.bottom}`} stroke={PLATE.guide} strokeDasharray="2 3" />
    <path d={`M${POT.left} ${uy(0).toFixed(2)}H${POT.right}`} stroke={PLATE.guide} strokeDasharray="2 3" />

    <polyline points={plotPoints(potPoly)} fill="none" stroke={PLATE.violet} strokeWidth="1.9" />

    {/* Equilibria and rolling state ball on U(a) */}
    {unstable && <circle cx={ux(unstable.a).toFixed(2)} cy={uy(unstable.energy).toFixed(2)} r="2.8" fill={PLATE.rose} stroke={PLATE.paper} strokeWidth="1.0" />}
    {secondary && <circle cx={ux(secondary.a).toFixed(2)} cy={uy(secondary.energy).toFixed(2)} r="3.0" fill={PLATE.blue} stroke={PLATE.paper} strokeWidth="1.0" />}
    <circle cx={ux(primary.a).toFixed(2)} cy={uy(primary.energy).toFixed(2)} r="3.0" fill={PLATE.teal} stroke={PLATE.paper} strokeWidth="1.0" />
    <circle cx={ux(liveAmplitude).toFixed(2)} cy={uy(liveEnergy).toFixed(2)} r="4.0" fill={PLATE.olive} stroke={PLATE.paper} strokeWidth="1.2" />

    <text x={POT.left - 5} y={POT.top + 10} textAnchor="end" fontSize="9.5" fill={PLATE.muted}>U</text>
    {[-1, 0, 1].map(v => (
      <text key={v} x={ux(v).toFixed(2)} y={POT.bottom + 11} textAnchor="middle" fontSize="9.5" fill={PLATE.muted}>{v > 0 ? `+${v}` : v < 0 ? '−1' : '0'}</text>
    ))}

    {/* Footer: exact numbers */}
    <text x="15" y="250" fontSize="10.6" fontWeight="600" fill={PLATE.teal}>
      a_eq = {fixed(primary.a, 4)} · live a = {fixed(liveAmplitude, 4)}
    </text>
    <text x="305" y="250" textAnchor="end" fontSize="10.6" fill={PLATE.copper}>
      P_cr = {fixed(pCr, 2)} N
    </text>
    <text x="15" y="268" fontSize="10.4" fontWeight="600" fill={PLATE.violet}>
      {secondary
        ? `barrier ΔU = ${fixed(state.barrierHeight, 4)} · U″ = ${fixed(primary.curvature, 2)}`
        : eps > 0
          ? `fold at λ = ${fixed(foldLoad, 4)} · U″ = ${fixed(primary.curvature, 2)}`
          : `single well · stiffness U″ = ${fixed(primary.curvature, 2)}`}
    </text>
    <text x="305" y="268" textAnchor="end" fontSize="10.4" fill={PLATE.muted}>
      P = {fixed(appliedLoad, 2)} N
    </text>
  </Plate>
}
