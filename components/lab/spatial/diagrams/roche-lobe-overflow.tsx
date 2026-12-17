import React from 'react'
import {
  Q_MAX,
  Q_MIN,
  radiusVsMassRatioCurve,
  rocheState,
  type StreamViewMode,
} from '../../../../lib/lab/spatial/models/roche-lobe-overflow'
import { PLATE, Plate, plotPoints, type PlateProps } from './plate'

const LOG_MIN = Math.log10(Q_MIN)
const LOG_SPAN = Math.log10(Q_MAX) - LOG_MIN
const signed = (value: number, digits: number) => `${value < 0 ? '−' : '+'}${Math.abs(value).toFixed(digits)}`

/**
 * Linked 320 × 278 paper plate:
 * - Upper panel: equal-aspect equatorial Roche contour map showing the critical figure-eight,
 *   outer L₂ common-envelope shell, L₁/L₂/L₃ saddles, donor fill surface, Coriolis-deflected
 *   RK4 ballistic stream, and circularisation accretion ring.
 * - Lower panel: Eggleton Roche-lobe radius R_L/a, Lubow-Shu circularisation radius R_circ/a,
 *   and RK4 closest approach r_min/a against log₁₀(q).
 */
export function RocheLobeOverflowDiagram({ params, fraction }: PlateProps) {
  const streamView: StreamViewMode = params.streamView >= 0.5 ? 1 : 0
  const state = rocheState({ q: params.q, fill: params.fill, streamView }, fraction)
  const { core, donorFill, donorStarXY, parcel, controls } = state
  const { geometry, lagrange, stream } = core
  const curve = radiusVsMassRatioCurve()

  // Upper panel: equal-aspect equatorial map (z = 0).
  const mapX0 = 18
  const mapX1 = 304
  const mapY0 = 47
  const mapY1 = 149
  const cx = 0.5 * (mapX0 + mapX1)
  const cy = 0.5 * (mapY0 + mapY1)
  const scale = 80
  const mx = (x: number) => cx + x * scale
  const my = (y: number) => cy - y * scale

  // Downsample the ballistic stream polyline cleanly for byte-compact SVG.
  const streamPts: [number, number][] = []
  const step = Math.max(1, Math.floor(stream.samples.length / 90))
  for (let i = 0; i < stream.samples.length; i += step) {
    streamPts.push([mx(stream.samples[i].x), my(stream.samples[i].y)])
  }
  const lastSample = stream.samples[stream.samples.length - 1]
  streamPts.push([mx(lastSample.x), my(lastSample.y)])

  // Lower panel: Eggleton R_L/a, R_circ/a, and r_min/a vs log₁₀(q).
  const px0 = 42
  const px1 = 304
  const py0 = 174
  const py1 = 236
  const yMax = 0.54
  const sx = (q: number) => px0 + ((px1 - px0) * (Math.log10(Math.max(Q_MIN, Math.min(Q_MAX, q))) - LOG_MIN)) / LOG_SPAN
  const sy = (r: number) => py1 - ((py1 - py0) * Math.max(0, Math.min(yMax, r))) / yMax

  const xActive = sx(controls.q)
  const xUnity = sx(1)
  const qTicks = [0.2, 0.5, 1, 2, 3]
  const rTicks = [0, 0.25, 0.5]

  const flowSentence = donorFill.overflowing
    ? `The donor fills its lobe at f = ${controls.fill.toFixed(2)}, launching a ballistic stream at ${lagrange.unstableMode.launchAngleDeg.toFixed(1)}° with closest approach r_min = ${stream.rMin.toFixed(4)}a and circularisation radius R_circ = ${core.rCirc.toFixed(4)}a (tracked parcel at r₁ = ${parcel.r1.toFixed(3)}a, speed ${parcel.speed.toFixed(2)} aΩ).`
    : `The donor is detached at f = ${controls.fill.toFixed(2)} behind a potential barrier ΔΦ = +${donorFill.potentialGap.toFixed(3)}, shutting off L₁ overflow (reference stream r_min = ${stream.rMin.toFixed(4)}a, R_circ = ${core.rCirc.toFixed(4)}a).`

  const title = `Binary mass ratio q = ${controls.q.toFixed(2)} puts the inner Lagrange saddle at x_L1 = ${signed(lagrange.l1.x, 4)}a with donor Eggleton Roche radius R_L = ${core.rDonorEggleton.toFixed(4)}a and saddle curvatures λ_x = ${signed(lagrange.hessianL1.lambdaX, 1)}, λ_y = ${signed(lagrange.hessianL1.lambdaY, 1)}, λ_z = ${signed(lagrange.hessianL1.lambdaZ, 1)}. ${flowSentence}`

  // Non-overlapping label anchors for L₂ and L₃ based on which side each outer saddle sits on.
  const l2IsRight = lagrange.l2.x > 0
  const leftOuter = l2IsRight ? { label: 'L₃', pt: lagrange.l3 } : { label: 'L₂', pt: lagrange.l2 }
  const rightOuter = l2IsRight ? { label: 'L₂', pt: lagrange.l2 } : { label: 'L₃', pt: lagrange.l3 }

  return (
    <Plate title={title} heading="Roche lobes and stream">
      <defs>
        <clipPath id="roche-map-clip">
          <rect x={mapX0} y={mapY0} width={mapX1 - mapX0} height={mapY1 - mapY0} />
        </clipPath>
      </defs>

      <text x="15" y="42" fontSize="11">Equatorial map (z = 0) · lobes, L₁ L₂ L₃, stream</text>
      <rect x={mapX0} y={mapY0} width={mapX1 - mapX0} height={mapY1 - mapY0} fill="none" stroke={PLATE.guide} />

      <g clipPath="url(#roche-map-clip)">
        {/* Line of centres and centre-of-mass tick */}
        <line x1={mapX0} y1={cy} x2={mapX1} y2={cy} stroke={PLATE.guide} strokeDasharray="2 3" />
        <line x1={cx} y1={cy - 4} x2={cx} y2={cy + 4} stroke={PLATE.guide} />

        {/* Outer common-envelope / L₂ contours */}
        {core.commonEnvelopeXY.map((chain, i) => (
          <polyline
            key={`env-${i}`}
            points={plotPoints(chain.map(([x, y]) => [mx(x), my(y)]))}
            fill="none"
            stroke={PLATE.guide}
            strokeWidth="0.9"
          />
        ))}
        {core.outerL2ContoursXY.map((chain, i) => (
          <polyline
            key={`l2-${i}`}
            points={plotPoints(chain.map(([x, y]) => [mx(x), my(y)]))}
            fill="none"
            stroke={PLATE.muted}
            strokeWidth="0.8"
            strokeDasharray="3 2"
            strokeOpacity="0.65"
          />
        ))}

        {/* Critical figure-eight Roche lobes */}
        <polygon
          points={plotPoints(core.accretorCriticalXY.map(([x, y]) => [mx(x), my(y)]))}
          fill={PLATE.violet}
          fillOpacity="0.06"
          stroke={PLATE.violet}
          strokeWidth="1.4"
        />
        <polygon
          points={plotPoints(core.donorCriticalXY.map(([x, y]) => [mx(x), my(y)]))}
          fill={PLATE.violet}
          fillOpacity="0.06"
          stroke={PLATE.violet}
          strokeWidth="1.4"
        />

        {/* Donor photosphere at active fill factor f */}
        <polygon
          points={plotPoints(donorStarXY.map(([x, y]) => [mx(x), my(y)]))}
          fill={PLATE.rose}
          fillOpacity="0.24"
          stroke={PLATE.rose}
          strokeWidth="1.25"
        />

        {/* Circularisation accretion ring around M₁ */}
        <circle
          cx={mx(geometry.x1)}
          cy={cy}
          r={core.rCirc * scale}
          fill={PLATE.teal}
          fillOpacity={donorFill.overflowing ? '0.10' : '0.03'}
          stroke={PLATE.teal}
          strokeWidth={donorFill.overflowing ? '1.5' : '1'}
          strokeDasharray={donorFill.overflowing ? undefined : '3 2'}
        />

        {/* RK4 Coriolis-deflected ballistic gas stream */}
        <polyline
          points={plotPoints(streamPts)}
          fill="none"
          stroke={PLATE.copper}
          strokeWidth={donorFill.overflowing ? '1.8' : '1'}
          strokeDasharray={donorFill.overflowing ? undefined : '2 2'}
          strokeOpacity={donorFill.overflowing ? '1' : '0.45'}
        />

        {/* Star cores M₁ and M₂ */}
        <circle cx={mx(geometry.x1)} cy={cy} r="2.8" fill={PLATE.ink} />
        <circle cx={mx(geometry.x2)} cy={cy} r="2.8" fill={PLATE.rose} stroke={PLATE.paper} strokeWidth="0.9" />

        {/* Collinear Lagrange saddles L₁, L₂, L₃ */}
        <circle cx={mx(lagrange.l1.x)} cy={cy} r="2.6" fill={PLATE.paper} stroke={PLATE.ink} strokeWidth="1.4" />
        <circle cx={mx(leftOuter.pt.x)} cy={cy} r="2.2" fill={PLATE.muted} />
        <circle cx={mx(rightOuter.pt.x)} cy={cy} r="2.2" fill={PLATE.muted} />

        {/* Active tracked fluid parcel on the stream */}
        {donorFill.overflowing && (
          <circle
            cx={mx(parcel.x)}
            cy={my(parcel.y)}
            r="3.2"
            fill={PLATE.copper}
            stroke={PLATE.paper}
            strokeWidth="1.1"
          />
        )}
      </g>

      {/* Non-overlapping map labels */}
      <text x={mapX0 + 5} y={mapY0 + 12} fontSize="10.5" fill={PLATE.ink} fontWeight="600">M₁ accretor</text>
      <text x={mapX1 - 5} y={mapY0 + 12} textAnchor="end" fontSize="10.5" fill={PLATE.rose} fontWeight="600">M₂ donor</text>
      <text x={mx(leftOuter.pt.x) - 5} y={cy - 7} textAnchor="end" fontSize="10.5" fill={PLATE.muted}>{leftOuter.label}</text>
      <text x={mx(rightOuter.pt.x) + 5} y={cy - 7} fontSize="10.5" fill={PLATE.muted}>{rightOuter.label}</text>
      <text x={mx(lagrange.l1.x)} y={mapY1 - 5} textAnchor="middle" fontSize="10.5" fill={PLATE.ink} fontWeight="600">L₁</text>
      <line
        x1={mx(lagrange.l1.x)}
        y1={cy + 4}
        x2={mx(lagrange.l1.x)}
        y2={mapY1 - 15}
        stroke={PLATE.ink}
        strokeWidth="0.7"
        strokeOpacity="0.45"
      />
      {/* Keep the fill status badge on whichever bottom corner L₁ is not occupying. */}
      {lagrange.l1.x > 0.15 ? (
        <text x={mapX0 + 5} y={mapY1 - 5} textAnchor="start" fontSize="10.5" fill={donorFill.overflowing ? PLATE.copper : PLATE.muted}>
          {donorFill.overflowing ? `f = ${controls.fill.toFixed(2)} · overflow` : `f = ${controls.fill.toFixed(2)} · detached`}
        </text>
      ) : (
        <text x={mapX1 - 5} y={mapY1 - 5} textAnchor="end" fontSize="10.5" fill={donorFill.overflowing ? PLATE.copper : PLATE.muted}>
          {donorFill.overflowing ? `f = ${controls.fill.toFixed(2)} · overflow` : `f = ${controls.fill.toFixed(2)} · detached`}
        </text>
      )}

      {/* Lower panel header and inline legend */}
      <text x="15" y="167" fontSize="11">Radii / a vs log₁₀ q</text>
      <line x1="126" y1="163.5" x2="137" y2="163.5" stroke={PLATE.violet} strokeWidth="2" />
      <text x="140" y="167" fontSize="10.5" fill={PLATE.violet} fontWeight="600">
        R<tspan dy="2" fontSize="8.5">L</tspan>
      </text>
      <line x1="166" y1="163.5" x2="177" y2="163.5" stroke={PLATE.teal} strokeWidth="2" />
      <text x="180" y="167" fontSize="10.5" fill={PLATE.teal} fontWeight="600">
        R<tspan dy="2" fontSize="8.5">circ</tspan>
      </text>
      <line x1="218" y1="163.5" x2="229" y2="163.5" stroke={PLATE.copper} strokeWidth="2" strokeDasharray="4 2" />
      <text x="232" y="167" fontSize="10.5" fill={PLATE.copper} fontWeight="600">
        r<tspan dy="2" fontSize="8.5">min</tspan>
      </text>

      {/* Lower plot frame, q = 1 stability divider, and grid */}
      <rect x={xUnity} y={py0} width={px1 - xUnity} height={py1 - py0} fill={PLATE.rose} fillOpacity="0.06" />
      <rect x={px0} y={py0} width={px1 - px0} height={py1 - py0} fill="none" stroke={PLATE.guide} />
      {rTicks.map(r => (
        <g key={r}>
          {r > 0 && <line x1={px0} y1={sy(r)} x2={px1} y2={sy(r)} stroke={PLATE.guide} strokeOpacity="0.55" />}
          <text x={px0 - 5} y={sy(r) + 3.5} textAnchor="end" fontSize="10.5">{r === 0 ? '0' : r.toFixed(2)}</text>
        </g>
      ))}
      <line x1={xUnity} y1={py0} x2={xUnity} y2={py1} stroke={PLATE.muted} strokeDasharray="2 2" strokeWidth="0.9" />
      {qTicks.map(qTick => (
        <g key={qTick}>
          <line x1={sx(qTick)} y1={py1} x2={sx(qTick)} y2={py1 + 3} stroke={PLATE.muted} />
          <text x={sx(qTick)} y="248" textAnchor="middle" fontSize="10.5">{qTick < 1 ? qTick.toFixed(1) : String(qTick)}</text>
        </g>
      ))}
      <text x={px0 - 5} y="248" textAnchor="end" fontSize="10.5" fill={PLATE.muted}>q =</text>

      {/* Scaling curves across log₁₀(q) */}
      <polyline
        points={plotPoints(curve.map(s => [sx(s.q), sy(s.rDonor)]))}
        fill="none"
        stroke={PLATE.violet}
        strokeWidth="1.7"
      />
      <polyline
        points={plotPoints(curve.map(s => [sx(s.q), sy(s.rCirc)]))}
        fill="none"
        stroke={PLATE.teal}
        strokeWidth="1.6"
      />
      <polyline
        points={plotPoints(curve.map(s => [sx(s.q), sy(s.rMin)]))}
        fill="none"
        stroke={PLATE.copper}
        strokeWidth="1.5"
        strokeDasharray="4 2"
      />

      {/* Active mass ratio cursor and sample markers */}
      <line x1={xActive} y1={py0} x2={xActive} y2={py1} stroke={PLATE.ink} strokeWidth="1" strokeOpacity="0.55" />
      <circle cx={xActive} cy={sy(core.rDonorEggleton)} r="3.2" fill={PLATE.violet} stroke={PLATE.paper} strokeWidth="1" />
      <circle cx={xActive} cy={sy(core.rCirc)} r="3.2" fill={PLATE.teal} stroke={PLATE.paper} strokeWidth="1" />
      <circle cx={xActive} cy={sy(stream.rMin)} r="3" fill={PLATE.copper} stroke={PLATE.paper} strokeWidth="1" />

      {/* Bottom quantitative summary strip */}
      <text x="15" y="268" fontSize="11" fill={PLATE.violet} fontWeight="600">
        R<tspan dy="2" fontSize="8.5">L</tspan><tspan dy="-2" dx="3">{core.rDonorEggleton.toFixed(3)}a · L</tspan><tspan dy="2" fontSize="8.5">1</tspan><tspan dy="-2" dx="3">{signed(lagrange.l1.x, 3)}a</tspan>
      </text>
      <text x="305" y="268" textAnchor="end" fontSize="11" fill={PLATE.teal} fontWeight="600">
        R<tspan dy="2" fontSize="8.5">circ</tspan><tspan dy="-2" dx="3">{core.rCirc.toFixed(3)}a · r</tspan><tspan dy="2" fontSize="8.5">min</tspan><tspan dy="-2" dx="3">{stream.rMin.toFixed(3)}a</tspan>
      </text>
    </Plate>
  )
}
