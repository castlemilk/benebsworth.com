import React from 'react'
import {
  UNIT_ROUNDOFF_32, activeResult, methodLabel, methodOf, qrState, scalingSweep,
} from '../../../../lib/lab/spatial/models/gram-schmidt-qr'
import { PLATE, Plate, plotPoints, type PlateProps } from './plate'

const SUPERSCRIPTS: Record<string, string> = {
  '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴',
  '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '-': '⁻',
}
const toSup = (text: string) => text.replace(/[-0-9]/g, ch => SUPERSCRIPTS[ch] ?? ch)

export function formatSci(value: number) {
  if (!Number.isFinite(value) || value === 0) return '0'
  const exp = Math.floor(Math.log10(Math.abs(value)))
  const mantissa = value / 10 ** exp
  if (exp >= -1 && exp <= 1) return value.toFixed(3)
  return `${mantissa.toFixed(2)}e${exp < 0 ? '−' : '+'}${Math.abs(exp)}`
}

export function formatKappa(kappa: number) {
  if (kappa >= 1000) return Math.round(kappa).toLocaleString('en-US')
  if (kappa >= 100) return kappa.toFixed(1)
  return kappa.toFixed(2)
}

export function formatSpread(deg: number) {
  if (deg >= 1) return `${deg.toFixed(2)}°`
  if (deg >= 0.01) return `${deg.toFixed(3)}°`
  return `${deg.toFixed(4)}°`
}

/**
 * Log-log scaling of orthogonality loss ||Q^T Q - I||_F against condition number kappa_2(A)
 * in IEEE single precision (u = 2^-24), showing slope-2 CGS, slope-1 MGS, and flat Householder.
 */
export function GramSchmidtQRDiagram({ params }: PlateProps) {
  const state = qrState(params.logEps)
  const method = methodOf(params.method)
  const active = activeResult(state, method)
  const sweep = scalingSweep()

  // Plot rectangle in the 320 x 278 paper plate.
  const x0 = 48
  const x1 = 304
  const y0 = 54
  const y1 = 192
  const logKMin = 0.55
  const logKMax = 4.75
  const logEMin = -8.0
  const logEMax = 0.5

  const px = (kappa: number) => x0 + ((x1 - x0) * (Math.log10(Math.max(kappa, 1)) - logKMin)) / (logKMax - logKMin)
  const py = (loss: number) => {
    const logVal = Math.max(logEMin, Math.min(logEMax, Math.log10(Math.max(loss, 1e-16))))
    return y1 - ((y1 - y0) * (logVal - logEMin)) / (logEMax - logEMin)
  }

  const cgsLine = plotPoints(sweep.map(p => [px(p.kappa), py(p.cgs32)]))
  const mgsLine = plotPoints(sweep.map(p => [px(p.kappa), py(p.mgs32)]))
  const hhLine = plotPoints(sweep.map(p => [px(p.kappa), py(p.house32)]))

  // Theoretical slope guides: kappa^2 * u, kappa * u, and u = 2^-24.
  const kMin = 10 ** logKMin
  const kMax = 10 ** logKMax
  const kQuadTop = Math.min(kMax, Math.sqrt(10 ** (logEMax - 0.05) / UNIT_ROUNDOFF_32))
  const slope2Line = plotPoints([[px(kMin), py(kMin * kMin * UNIT_ROUNDOFF_32)], [px(kQuadTop), py(kQuadTop * kQuadTop * UNIT_ROUNDOFF_32)]])
  const slope1Line = plotPoints([[px(kMin), py(kMin * UNIT_ROUNDOFF_32)], [px(kMax), py(kMax * UNIT_ROUNDOFF_32)]])
  const uFloorY = py(UNIT_ROUNDOFF_32)

  const cx = px(state.kappa)
  const cyCgs = py(state.cgs32.orthoLoss)
  const cyMgs = py(state.mgs32.orthoLoss)
  const cyHh = py(state.house32.orthoLoss)

  const activeColor = method === 0 ? PLATE.rose : method === 1 ? PLATE.copper : PLATE.blue
  const title = `For log10(eps) = ${state.logEps.toFixed(1)} (condition number kappa = ${formatKappa(state.kappa)}, column spread ${formatSpread(state.columnSpreadDeg)}), float32 orthogonality loss ||Q^T Q - I||_F is ${formatSci(state.cgs32.orthoLoss)} for CGS (angle q2 to q3 ${state.cgs32.anglesDeg[2].toFixed(1)}°), ${formatSci(state.mgs32.orthoLoss)} for MGS, and ${formatSci(state.house32.orthoLoss)} for Householder; float64 CGS gives ${formatSci(state.cgs64.orthoLoss)}. Active comparison: ${methodLabel(method)}.`

  return <Plate title={title} heading="Loss of orthogonality">
    <text x="15" y="42" fontSize="11" fill={PLATE.muted}>Frobenius loss ‖QᵀQ − I‖ vs κ₂(A) · float32 (u = 2⁻²⁴)</text>

    {/* Plot frame and logarithmic grid */}
    <rect x={x0} y={y0} width={x1 - x0} height={y1 - y0} fill="none" stroke={PLATE.guide} />
    {[0, -2, -4, -6, -8].map(decade => {
      const y = py(10 ** decade)
      return <g key={decade}>
        <path d={`M${x0} ${y.toFixed(2)}H${x1}`} stroke={PLATE.guide} strokeOpacity="0.55" />
        <text x={x0 - 5} y={y + 3.5} textAnchor="end" fontSize="10.5">{decade === 0 ? '1' : `10${toSup(String(decade))}`}</text>
      </g>
    })}
    {[1, 2, 3, 4].map(decade => {
      const x = px(10 ** decade)
      return <g key={decade}>
        <path d={`M${x.toFixed(2)} ${y0}V${y1}`} stroke={PLATE.guide} strokeOpacity="0.4" />
        <text x={x} y={y1 + 14} textAnchor="middle" fontSize="10.5">{`10${toSup(String(decade))}`}</text>
      </g>
    })}
    <text x={x1} y={y1 + 14} textAnchor="end" fontSize="10.5" fill={PLATE.muted}>κ₂(A)</text>

    {/* Reference theoretical slopes (kappa^2 u, kappa u, and float32 roundoff u) */}
    <polyline points={slope2Line} fill="none" stroke={PLATE.guide} strokeDasharray="3 3" strokeWidth="1" />
    <polyline points={slope1Line} fill="none" stroke={PLATE.guide} strokeDasharray="3 3" strokeWidth="1" />
    <path d={`M${x0} ${uFloorY.toFixed(2)}H${x1}`} stroke={PLATE.guide} strokeDasharray="2 3" strokeWidth="1" />

    {/* Measured IEEE float32 curves */}
    <polyline points={cgsLine} fill="none" stroke={PLATE.rose} strokeWidth={method === 0 ? 2.1 : 1.4} />
    <polyline points={mgsLine} fill="none" stroke={PLATE.copper} strokeWidth={method === 1 ? 2.1 : 1.4} />
    <polyline points={hhLine} fill="none" stroke={PLATE.teal} strokeWidth="1.6" />

    {/* Direct inline labels positioned in clear open channels */}
    <text x={x0 + 6} y={y0 + 18} fontSize="10.5" fontWeight="600" fill={PLATE.rose}>CGS · κ²u</text>
    <text x={x1 - 5} y={y0 + 38} textAnchor="end" fontSize="10.5" fontWeight="600" fill={PLATE.copper}>MGS · κu</text>
    <text x={x1 - 5} y={y0 + 98} textAnchor="end" fontSize="10.5" fontWeight="600" fill={PLATE.teal}>Householder · u</text>

    {/* Active condition number cursor and dots */}
    <path d={`M${cx.toFixed(2)} ${y0}V${y1}`} stroke={PLATE.ink} strokeOpacity="0.4" strokeDasharray="2 2" />
    <circle cx={cx} cy={cyHh} r="3.6" fill={PLATE.teal} stroke={PLATE.paper} strokeWidth="1.2" />
    <circle cx={cx} cy={cyMgs} r={method === 1 ? 4.4 : 3.6} fill={PLATE.copper} stroke={PLATE.paper} strokeWidth="1.2" />
    <circle cx={cx} cy={cyCgs} r={method === 0 ? 4.4 : 3.6} fill={PLATE.rose} stroke={PLATE.paper} strokeWidth="1.2" />

    {/* Compact quantitative readout footer */}
    <text x="15" y="228" fontSize="11" fontWeight="600">κ₂ = {formatKappa(state.kappa)} · spread {formatSpread(state.columnSpreadDeg)}</text>
    <text x="305" y="228" textAnchor="end" fontSize="11" fontWeight="600" fill={activeColor}>Angle(q₂,q₃) {active.anglesDeg[2].toFixed(1)}°</text>

    <text x="15" y="247" fontSize="11" fill={PLATE.rose}>CGS f32: {formatSci(state.cgs32.orthoLoss)}</text>
    <text x="305" y="247" textAnchor="end" fontSize="11" fill={PLATE.copper}>MGS f32: {formatSci(state.mgs32.orthoLoss)}</text>

    <text x="15" y="266" fontSize="11" fill={PLATE.teal}>Householder: {formatSci(state.house32.orthoLoss)}</text>
    <text x="305" y="266" textAnchor="end" fontSize="11" fill={PLATE.blue}>CGS f64: {formatSci(state.cgs64.orthoLoss)}</text>
  </Plate>
}
