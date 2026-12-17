import React from 'react'
import { ekmanState } from '../../../../lib/lab/spatial/models/ekman-spiral'
import { PLATE, Plate, plotPoints, type PlateProps } from './plate'

const signed = (value: number, digits: number) => `${value < 0 ? '−' : '+'}${Math.abs(value).toFixed(digits)}`
const depthLabel = (z: number) => Math.abs(z) < 0.05 ? '0.0 m' : `−${Math.abs(z).toFixed(1)} m`

/**
 * Top-down Ekman hodograph (u, v) showing the 45° surface deflection, logarithmic spiral and
 * perpendicular 90° net transport vector, paired with the exponential speed profile exp(z / d_E).
 */
export function EkmanSpiralDiagram({ params, fraction }: PlateProps) {
  const state = ekmanState({ latitude: params.latitude, viscosity: params.viscosity, hemisphere: params.hemisphere }, fraction)
  const { scales, active, surface, reversal, transport, spiral } = state
  const s = scales.sign
  const V0 = Math.max(scales.surfaceSpeed, 1e-12)

  // Left panel: equal-aspect top-down hodograph (u east, v north), centred at (ox, oy).
  const ox = 83, oy = 152, hScale = 64
  const hx = (u: number) => ox + (u / V0) * hScale
  const hy = (v: number) => oy - (v / V0) * hScale

  const windTipY = oy - 68
  const surfX = hx(surface.u), surfY = hy(surface.v)
  const actX = hx(active.u), actY = hy(active.v)
  const revX = hx(reversal.u), revY = hy(reversal.v)
  const transTipX = ox + s * 49

  // Small arrowhead helper in SVG screen coordinates.
  const head = (x1: number, y1: number, x2: number, y2: number, len = 6.5, half = 3.2) => {
    const dx = x2 - x1, dy = y2 - y1, d = Math.hypot(dx, dy)
    if (d < 1e-6) return ''
    const ux = dx / d, uy = dy / d, px = -uy, py = ux
    const bx = x2 - ux * len, by = y2 - uy * len
    return `${(bx + px * half).toFixed(2)},${(by + py * half).toFixed(2)} ${x2.toFixed(2)},${y2.toFixed(2)} ${(bx - px * half).toFixed(2)},${(by - py * half).toFixed(2)}`
  }

  // 45° arc from north wind toward the surface current vector.
  const arcR = 24
  const arcPath = `M${ox} ${(oy - arcR).toFixed(2)} A${arcR} ${arcR} 0 0 ${s > 0 ? 1 : 0} ${(ox + s * arcR * Math.SQRT1_2).toFixed(2)} ${(oy - arcR * Math.SQRT1_2).toFixed(2)}`

  // Right panel: speed decay exp(z / d_E) against depth z (m) running downward.
  const px0 = 200, px1 = 304, py0 = 74, py1 = 192
  const sx = (ratio: number) => px0 + (px1 - px0) * ratio
  const sy = (depthMag: number) => py0 + (py1 - py0) * (depthMag / scales.maxDepth)
  const yEFold = sy(scales.dE)
  const yRev = sy(scales.DE)
  const yAct = sy(-active.z)

  const dirWord = s > 0 ? 'east' : 'west'
  const sideWord = s > 0 ? 'right' : 'left'
  const title = `Ekman spiral at ${scales.latitudeDeg.toFixed(0)}°${s > 0 ? 'N' : 'S'} with eddy viscosity ${scales.viscosity.toFixed(3)} m²/s: surface current ${(scales.surfaceSpeed * 100).toFixed(2)} cm/s turns 45° ${sideWord} of the northward wind, e-folding depth d_E is ${scales.dE.toFixed(1)} m, reversal depth D_E is ${scales.DE.toFixed(1)} m, active depth z = ${depthLabel(active.z)} flows at ${(active.speed * 100).toFixed(2)} cm/s (${(active.speedRatio * 100).toFixed(1)}%), and net Ekman transport is ${signed(transport.mx, 0)} kg/(m·s) (${signed(transport.ux, 3)} m²/s) strictly 90° ${sideWord} (${dirWord}).`

  return <Plate title={title} heading="Hodograph and decay">
    <text x="15" y="43" fontSize="11.5">Hodograph (u, v)</text>
    <text x="198" y="43" fontSize="11.5">Speed vs depth z</text>

    {/* Left panel: top-down hodograph */}
    <rect x="16" y="58" width="134" height="134" fill="none" stroke={PLATE.guide} />
    <path d={`M30 ${oy}H136 M${ox} 84V186`} stroke={PLATE.guide} strokeDasharray="2 3" />
    <text x="19" y={oy + 3.5} fontSize="10.5" fill={PLATE.muted}>W</text>
    <text x="147" y={oy + 3.5} textAnchor="end" fontSize="10.5" fill={PLATE.muted}>E</text>

    {/* Surface wind stress vector pointing due north */}
    <line x1={ox} y1={oy} x2={ox} y2={windTipY} stroke={PLATE.copper} strokeWidth="1.6" />
    <polyline points={head(ox, oy, ox, windTipY)} fill="none" stroke={PLATE.copper} strokeWidth="1.5" />
    <text x={ox} y="73" textAnchor="middle" fontSize="10.5" fill={PLATE.copper} fontWeight="600">Wind (N)</text>

    {/* 90° right-angle symbol and perpendicular net Ekman transport vector */}
    <path d={`M${ox} ${oy - 8}H${ox + s * 8}V${oy}`} fill="none" stroke={PLATE.teal} strokeWidth="1.1" />
    <line x1={ox} y1={oy} x2={transTipX} y2={oy} stroke={PLATE.teal} strokeWidth="2.1" />
    <polyline points={head(ox, oy, transTipX, oy, 7, 3.6)} fill="none" stroke={PLATE.teal} strokeWidth="1.8" />
    <text x={ox + s * 27} y="182" textAnchor="middle" fontSize="10.5" fill={PLATE.teal} fontWeight="600">Mₑ (90°)</text>

    {/* 45° arc, surface current vector and full logarithmic Ekman spiral */}
    <path d={arcPath} fill="none" stroke={PLATE.blue} strokeWidth="1.2" />
    <text x={ox + s * 17} y="114" textAnchor="middle" fontSize="10.5" fill={PLATE.blue}>45°</text>
    <line x1={ox} y1={oy} x2={surfX} y2={surfY} stroke={PLATE.blue} strokeWidth="1.5" />
    <polyline points={head(ox, oy, surfX, surfY, 6, 3)} fill="none" stroke={PLATE.blue} strokeWidth="1.4" />
    <polyline points={plotPoints(spiral.map(p => [hx(p.u), hy(p.v)]))} fill="none" stroke={PLATE.blue} strokeWidth="1.8" />
    <circle cx={revX} cy={revY} r="2.8" fill={PLATE.rose} />

    {/* Active depth velocity vector and tip marker on hodograph */}
    <line x1={ox} y1={oy} x2={actX} y2={actY} stroke={PLATE.copper} strokeWidth="1.4" strokeDasharray="3 2" />
    <circle cx={actX} cy={actY} r="4.2" fill={PLATE.copper} stroke={PLATE.paper} strokeWidth="1.3" />

    {/* Right panel: exponential speed decay exp(z / d_E) vs depth z (m) */}
    <rect x={px0} y={py0} width={px1 - px0} height={py1 - py0} fill="none" stroke={PLATE.guide} />
    <text x={px0} y="68" fontSize="10.5" fill={PLATE.muted}>0</text>
    <text x={(px0 + px1) / 2} y="68" textAnchor="middle" fontSize="10.5" fill={PLATE.muted}>50%</text>
    <text x={px1} y="68" textAnchor="end" fontSize="10.5" fill={PLATE.muted}>V₀</text>

    {/* Depth ticks on left of profile */}
    <text x={px0 - 4} y={py0 + 4} textAnchor="end" fontSize="10.5">0 m</text>
    <path d={`M${px0} ${yEFold.toFixed(2)}H${px1}`} stroke={PLATE.guide} strokeDasharray="2 3" />
    <text x={px0 - 4} y={yEFold + 3.5} textAnchor="end" fontSize="10.5" fill={PLATE.muted}>−{Math.round(scales.dE)} m</text>
    <text x={px1 - 3} y={yEFold - 3.5} textAnchor="end" fontSize="10.5" fill={PLATE.muted}>37%</text>

    <path d={`M${px0} ${yRev.toFixed(2)}H${px1}`} stroke={PLATE.rose} strokeOpacity="0.7" strokeDasharray="2 3" />
    <text x={px0 - 4} y={yRev + 3.5} textAnchor="end" fontSize="10.5" fill={PLATE.rose}>−{Math.round(scales.DE)} m</text>
    <text x={px1 - 3} y={yRev - 3.5} textAnchor="end" fontSize="10.5" fill={PLATE.rose}>4.3%</text>

    {/* Decay curve and active depth marker */}
    <polyline points={plotPoints(spiral.map(p => [sx(p.speedRatio), sy(-p.z)]))} fill="none" stroke={PLATE.blue} strokeWidth="1.8" />
    <circle cx={sx(reversal.speedRatio)} cy={yRev} r="2.8" fill={PLATE.rose} />
    <line x1={px0} y1={yAct} x2={sx(active.speedRatio)} y2={yAct} stroke={PLATE.copper} strokeWidth="1.3" strokeDasharray="3 2" />
    <circle cx={sx(active.speedRatio)} cy={yAct} r="4.2" fill={PLATE.copper} stroke={PLATE.paper} strokeWidth="1.3" />

    {/* Quantitative footer */}
    <text x="15" y="220" fontSize="11" fill={PLATE.copper} fontWeight="600">
      Active z = {depthLabel(active.z)} · speed {(active.speed * 100).toFixed(2)} cm/s ({(active.speedRatio * 100).toFixed(1)}%)
    </text>
    <text x="15" y="241" fontSize="11" fill={PLATE.blue}>
      Surface V₀ = {(scales.surfaceSpeed * 100).toFixed(2)} cm/s · dₑ = {scales.dE.toFixed(1)} m · Dₑ = {scales.DE.toFixed(1)} m
    </text>
    <text x="15" y="262" fontSize="11" fill={PLATE.teal} fontWeight="600">
      Net Mₑ = {signed(transport.mx, 0)} kg/(m·s) {dirWord} (90° {sideWord})
    </text>
  </Plate>
}
