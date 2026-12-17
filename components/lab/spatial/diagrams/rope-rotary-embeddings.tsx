import React from 'react'
import { MAX_DELTA, ropeState } from '../../../../lib/lab/spatial/models/rope-rotary-embeddings'
import { PLATE, Plate, plotPoints, type PlateProps } from './plate'

const DIAL_COLOURS = [PLATE.copper, PLATE.teal, PLATE.violet] as const
const DIAL_CENTRES = [64, 160, 256] as const
const DIAL_Y = 184
const DIAL_R = 22

const signed = (value: number, digits: number) => `${value < 0 ? '−' : '+'}${Math.abs(value).toFixed(digits)}`

function formatCommaInt(value: number): string {
  return Math.round(value)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ',')
}

function formatCompact(value: number): string {
  if (value >= 1e6) return `${(value / 1e6).toFixed(2)}M`
  if (value >= 1e5) return `${(value / 1e3).toFixed(0)}k`
  if (value >= 1e3) return `${(value / 1e3).toFixed(1)}k`
  return value.toFixed(0)
}

function formatPos(value: number): string {
  return Math.abs(value - Math.round(value)) < 1e-6 ? `${Math.round(value)}` : value.toFixed(1)
}

function formatRad(angle: number): string {
  if (angle >= 100) return `${angle.toFixed(0)} rad`
  if (angle >= 10) return `${angle.toFixed(1)} rad`
  if (angle >= 0.1 || angle === 0) return `${angle.toFixed(2)} rad`
  return `${angle.toFixed(3)} rad`
}

function wedgePoints(cx: number, cy: number, r: number, startAngle: number, sweepAngle: number): [number, number][] {
  const steps = Math.max(4, Math.ceil((Math.abs(sweepAngle) / Math.PI) * 18))
  const pts: [number, number][] = [[cx, cy]]
  for (let i = 0; i <= steps; i++) {
    const a = startAngle + (sweepAngle * i) / steps
    pts.push([cx + r * Math.cos(a), cy - r * Math.sin(a)])
  }
  return pts
}

/**
 * Linked plate for the RoPE study.
 * Top: exact relative attention kernel K(Δ) and Abel-summation decay envelope for the active base
 * compared with the standard b = 10,000 reference across Δ ∈ [0, 128] tokens.
 * Middle: three concentric-band phase-clock dials (fast i = 0, mid i = 10, slow i = 24) whose query
 * and key hands spin together under global shift s while their shaded relative wedge Δθᵢ stays locked.
 */
export function RopeRotaryEmbeddingsDiagram({ params, fraction }: PlateProps) {
  const state = ropeState({ delta: params.delta, logBase: params.logBase, shift: params.shift }, fraction)

  // Top panel: Δ ∈ [0, 128] across x ∈ [38, 304], value ∈ [−0.2, 1.0] across y ∈ [121, 49].
  const kx = (d: number) => 38 + (266 * d) / MAX_DELTA
  const ky = (v: number) => 49 + (72 * (1 - Math.max(-0.2, Math.min(1, v)))) / 1.2

  const activePts: [number, number][] = state.kernelCurve.map(([d, v]) => [kx(d), ky(v)])
  const refPts: [number, number][] = state.refKernelCurve.map(([d, v]) => [kx(d), ky(v)])
  const abelPts: [number, number][] = state.abelCurve.map(([d, v]) => [kx(d), ky(v)])
  const baseDiffers = Math.abs(state.logBase - 4.0) > 1e-3

  const baseTitle =
    Math.abs(state.base - 10_000) < 1
      ? '10,000'
      : Math.abs(state.base - 500_000) < 50
        ? '500,000'
        : formatCommaInt(state.base)

  const title =
    `RoPE head (d = 64, base b = ${baseTitle}) at relative distance Δ = ${state.delta} tokens ` +
    `(query m = ${formatPos(state.queryPos)}, key n = ${formatPos(state.keyPos)}). ` +
    `Relative kernel K(${state.delta}) is ${signed(state.kernel, 4)} versus ${signed(state.refKernel, 4)} at base 10,000, ` +
    `Abel decay envelope is ${state.abel.normalized.toFixed(4)}, and translation invariance error is below 1e-13. ` +
    `Relative band phases: fast i = 0 is ${state.bands[0].relAngle.toFixed(2)} rad, ` +
    `mid i = 10 is ${state.bands[1].relAngle.toFixed(2)} rad, slow i = 24 is ${state.bands[2].relAngle.toFixed(3)} rad.`

  return (
    <Plate title={title} heading="Kernel decay & phase clocks">
      <text x="15" y="41" fontSize="11">
        K(Δ) vs Δ (tok) · dashed: b = 10k · olive: Abel
      </text>
      <rect x={kx(0)} y={ky(1)} width={kx(MAX_DELTA) - kx(0)} height={ky(-0.2) - ky(1)} fill="none" stroke={PLATE.guide} />
      {[1, 0.5, 0].map(val => (
        <g key={`ky-${val}`}>
          <path
            d={`M${kx(0)} ${ky(val)}H${kx(MAX_DELTA)}`}
            stroke={val === 0 ? PLATE.muted : PLATE.guide}
            strokeOpacity={val === 0 ? '0.45' : '0.85'}
            strokeDasharray={val === 0 ? undefined : '2 3'}
          />
          <text x="33" y={ky(val) + 4} textAnchor="end" fontSize="10.5">
            {val === 0.5 ? '0.5' : `${val}`}
          </text>
        </g>
      ))}
      {[0, 32, 64, 96, 128].map(d => (
        <g key={`kd-${d}`}>
          {d > 0 && d < MAX_DELTA && (
            <path d={`M${kx(d)} ${ky(1)}V${ky(-0.2)}`} stroke={PLATE.guide} strokeOpacity="0.45" strokeDasharray="2 3" />
          )}
          <text x={kx(d)} y="133" textAnchor="middle" fontSize="10.5">
            {d}
          </text>
        </g>
      ))}

      <polyline
        points={plotPoints(refPts)}
        fill="none"
        stroke={PLATE.muted}
        strokeWidth="1.25"
        strokeDasharray="4 3"
      />
      <polyline
        points={plotPoints(abelPts)}
        fill="none"
        stroke={PLATE.olive}
        strokeWidth="1.25"
        strokeDasharray="2 2"
      />
      <polyline points={plotPoints(activePts)} fill="none" stroke={PLATE.violet} strokeWidth="1.85" />
      <path
        d={`M${kx(state.delta)} ${ky(1)}V${ky(-0.2)}`}
        stroke={PLATE.copper}
        strokeOpacity="0.55"
        strokeDasharray="2 2"
      />
      <circle cx={kx(state.delta)} cy={ky(state.abel.normalized)} r="2.5" fill={PLATE.olive} />
      {baseDiffers && (
        <circle
          cx={kx(state.delta)}
          cy={ky(state.refKernel)}
          r="2.8"
          fill={PLATE.muted}
          stroke={PLATE.paper}
          strokeWidth="1"
        />
      )}
      <circle
        cx={kx(state.delta)}
        cy={ky(state.kernel)}
        r="4.2"
        fill={PLATE.violet}
        stroke={PLATE.paper}
        strokeWidth="1.5"
      />

      <text x="15" y="150" fontSize="11">
        Phase clocks Δθᵢ · hands spin, wedges stay locked
      </text>
      {state.bands.map((band, idx) => {
        const cx = DIAL_CENTRES[idx]
        const color = DIAL_COLOURS[idx]
        const qx = cx + DIAL_R * 0.84 * Math.cos(band.queryAngle)
        const qy = DIAL_Y - DIAL_R * 0.84 * Math.sin(band.queryAngle)
        const kxTip = cx + DIAL_R * 0.92 * Math.cos(band.keyAngle)
        const kyTip = DIAL_Y - DIAL_R * 0.92 * Math.sin(band.keyAngle)
        const hasWedge = Math.abs(band.wrappedRelAngle) > 0.008
        return (
          <g key={`dial-${band.index}`}>
            <circle cx={cx} cy={DIAL_Y} r={DIAL_R} fill="none" stroke={PLATE.guide} strokeWidth="1.1" />
            <path
              d={`M${cx - DIAL_R} ${DIAL_Y}H${cx - DIAL_R + 3.5}M${cx + DIAL_R - 3.5} ${DIAL_Y}H${cx + DIAL_R}M${cx} ${DIAL_Y - DIAL_R}V${DIAL_Y - DIAL_R + 3.5}M${cx} ${DIAL_Y + DIAL_R - 3.5}V${DIAL_Y + DIAL_R}`}
              stroke={PLATE.guide}
            />
            {hasWedge && (
              <polygon
                points={plotPoints(wedgePoints(cx, DIAL_Y, DIAL_R - 1, band.queryAngle, band.wrappedRelAngle))}
                fill={color}
                fillOpacity="0.24"
              />
            )}
            <line x1={cx} y1={DIAL_Y} x2={qx.toFixed(2)} y2={qy.toFixed(2)} stroke={PLATE.ink} strokeWidth="1.35" />
            <circle cx={qx.toFixed(2)} cy={qy.toFixed(2)} r="2.2" fill={PLATE.paper} stroke={PLATE.ink} strokeWidth="1.15" />
            <line x1={cx} y1={DIAL_Y} x2={kxTip.toFixed(2)} y2={kyTip.toFixed(2)} stroke={color} strokeWidth="1.95" />
            <circle cx={kxTip.toFixed(2)} cy={kyTip.toFixed(2)} r="2.7" fill={color} />
            <circle cx={cx} cy={DIAL_Y} r="1.8" fill={PLATE.ink} />
            <text x={cx} y="221" textAnchor="middle" fontSize="10.5" fontWeight="600" fill={color}>
              i={band.index} · {formatRad(band.relAngle)}
            </text>
            <text x={cx} y="234" textAnchor="middle" fontSize="10.5" fill={PLATE.muted}>
              cos {signed(band.cosRel, 2)}
            </text>
          </g>
        )
      })}

      <text x="15" y="254" fontSize="11" fontWeight="600" fill={PLATE.violet}>
        K({state.delta}) = {signed(state.kernel, 4)} · Abel {state.abel.normalized.toFixed(3)} · err &lt;1e−13
      </text>
      <text x="15" y="270" fontSize="11" fill={PLATE.ink}>
        b = {formatCompact(state.base)} · m {formatPos(state.queryPos)} → n {formatPos(state.keyPos)}
      </text>
      <text x="305" y="270" textAnchor="end" fontSize="11" fill={PLATE.teal}>
        λ₀ {state.fastestWavelength.toFixed(1)} · λ₃₁ {formatCompact(state.slowestWavelength)}
      </text>
    </Plate>
  )
}
