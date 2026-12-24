import React from 'react'
import {
  VA_ML, VB_MAX_ML, fixed, formatBeta, titrationPoint, titrationState, titrationVolumeGrid,
} from '../../../../lib/lab/spatial/models/titration-buffer-surface'
import { PLATE, Plate, plotPoints, type PlateProps } from './plate'

/** Top panel: titration curve pH(V_b), phenolphthalein band, buffer zone, and ±ΔV drop cliff. */
const TOP = { left: 38, right: 302, top: 48, bottom: 146 }
/** Bottom panel: Bjerrum speciation fractions α_HA, α_A⁻ and normalised Van Slyke buffer capacity β. */
const BOT = { left: 38, right: 302, top: 170, bottom: 230 }

const VOLUME_SAMPLES = titrationVolumeGrid(92)

/**
 * Linked plate for the Acid–base titration and buffer cliff Lab.
 * Top panel: exact charge-balance titration curve pH(V_b), phenolphthalein indicator band (8.2–10.0),
 * buffer zone (pK_a ± 1), and the exact ±ΔV drop jump straddling equivalence at 25.00 mL.
 * Bottom panel: Bjerrum speciation curves α_HA and α_A⁻ crossing at 0.50 at half-equivalence,
 * overlaid with the normalised Van Slyke buffer capacity β peaking at 12.5 mL and collapsing at 25 mL.
 */
export function TitrationBufferSurfaceDiagram({ params, fraction }: PlateProps) {
  const s = titrationState({ pka: params.pka, conc: params.conc, dropMl: params.dropMl }, fraction)
  const { pka, conc, dropMl } = s.input

  const vx = (vb: number) => TOP.left + ((TOP.right - TOP.left) * vb) / VB_MAX_ML
  const py = (ph: number) => TOP.bottom - ((TOP.bottom - TOP.top) * Math.min(14, Math.max(0, ph))) / 14
  const by = (u: number) => BOT.bottom - ((BOT.bottom - BOT.top) * Math.min(1.15, Math.max(0, u))) / 1.15

  const points = VOLUME_SAMPLES.map(vb => titrationPoint(pka, conc, vb))
  const phCurve: [number, number][] = points.map(p => [vx(p.vbMl), py(p.ph)])
  const alphaHaCurve: [number, number][] = points.map(p => [vx(p.vbMl), by(p.alphaHA)])
  const alphaACurve: [number, number][] = points.map(p => [vx(p.vbMl), by(p.alphaA)])

  // Scale β relative to a reference peak near half-equivalence so the collapse at equivalence is legible.
  const betaScale = Math.max(s.halfEq.beta, 0.35 * conc)
  const betaCurve: [number, number][] = points.map(p => [vx(p.vbMl), by(Math.min(1.15, p.beta / betaScale))])
  const betaArea: [number, number][] = [[vx(0), BOT.bottom], ...betaCurve, [vx(VB_MAX_ML), BOT.bottom]]

  const bufLow = Math.max(0, pka - 1)
  const bufHigh = Math.min(14, pka + 1)
  const halo = { paintOrder: 'stroke', stroke: PLATE.paper, strokeWidth: 3, strokeLinejoin: 'round' } as const

  const title = `Titrating 25.00 mL of ${fixed(conc, 2)} M monoprotic acid (pKₐ ${fixed(pka, 2)}) with ${fixed(conc, 2)} M NaOH. At Vb = ${fixed(s.current.vbMl, 2)} mL, pH = ${fixed(s.current.ph, 2)} and buffer capacity β = ${formatBeta(s.current.beta)} (α_HA = ${fixed(s.current.alphaHA, 3)}, α_A⁻ = ${fixed(s.current.alphaA, 3)}). Half-equivalence is at 12.50 mL with pH = ${fixed(s.halfEq.ph, 2)} and β = ${formatBeta(s.halfEq.beta)}. Equivalence is at 25.00 mL with pH = ${fixed(s.equivalence.ph, 2)} and β = ${formatBeta(s.equivalence.beta)}. Across ±${fixed(dropMl, 2)} mL (from ${fixed(VA_ML - dropMl, 2)} to ${fixed(VA_ML + dropMl, 2)} mL), pH jumps from ${fixed(s.preDrop.ph, 2)} to ${fixed(s.postDrop.ph, 2)} (ΔpH = ${fixed(s.cliffJumpPh, 2)}).`

  return <Plate title={title} heading="Buffer plateau & drop cliff">
    <text x="15" y="42" fontSize="11">pKₐ = {fixed(pka, 2)}, C = {fixed(conc, 2)} M · ±{fixed(dropMl, 2)} mL jump ΔpH = {fixed(s.cliffJumpPh, 2)}</text>

    <defs>
      <clipPath id="titration-top-panel">
        <rect x={TOP.left} y={TOP.top} width={TOP.right - TOP.left} height={TOP.bottom - TOP.top} />
      </clipPath>
      <clipPath id="titration-bot-panel">
        <rect x={BOT.left} y={BOT.top} width={BOT.right - BOT.left} height={BOT.bottom - BOT.top} />
      </clipPath>
    </defs>

    {/* Top panel frame */}
    <rect x={TOP.left} y={TOP.top} width={TOP.right - TOP.left} height={TOP.bottom - TOP.top} fill="none" stroke={PLATE.guide} />
    <g clipPath="url(#titration-top-panel)">
      {/* Phenolphthalein indicator band (pH 8.2–10.0) */}
      <rect x={TOP.left} y={py(10)} width={TOP.right - TOP.left} height={py(8.2) - py(10)} fill={PLATE.rose} fillOpacity="0.14" />
      {/* Buffer plateau band (pK_a ± 1) */}
      <rect x={TOP.left} y={py(bufHigh)} width={TOP.right - TOP.left} height={py(bufLow) - py(bufHigh)} fill={PLATE.teal} fillOpacity="0.12" />

      {/* Neutral pH = 7 line and equivalence V_b = 25 mL line */}
      <path d={`M${TOP.left} ${py(7).toFixed(2)}H${TOP.right}`} stroke={PLATE.guide} strokeDasharray="3 2" />
      <path d={`M${vx(VA_ML).toFixed(2)} ${TOP.top}V${TOP.bottom}`} stroke={PLATE.guide} strokeDasharray="3 2" />
      <path d={`M${vx(VA_ML / 2).toFixed(2)} ${TOP.top}V${TOP.bottom}`} stroke={PLATE.guide} strokeDasharray="2 3" />

      {/* Titration curve */}
      <polyline points={plotPoints(phCurve)} fill="none" stroke={PLATE.copper} strokeWidth="2.0" />

      {/* ±ΔV cliff jump bracket at equivalence */}
      <path
        d={`M${(vx(VA_ML) + 5).toFixed(2)} ${py(s.preDrop.ph).toFixed(2)}V${py(s.postDrop.ph).toFixed(2)}`}
        stroke={PLATE.rose}
        strokeWidth="2.2"
      />
      <circle cx={vx(VA_ML - dropMl).toFixed(2)} cy={py(s.preDrop.ph).toFixed(2)} r="2.4" fill={PLATE.rose} />
      <circle cx={vx(VA_ML + dropMl).toFixed(2)} cy={py(s.postDrop.ph).toFixed(2)} r="2.4" fill={PLATE.rose} />

      {/* Half-equivalence and equivalence markers */}
      <circle cx={vx(VA_ML / 2).toFixed(2)} cy={py(s.halfEq.ph).toFixed(2)} r="2.8" fill={PLATE.teal} stroke={PLATE.paper} strokeWidth="1" />
      <circle cx={vx(VA_ML).toFixed(2)} cy={py(s.equivalence.ph).toFixed(2)} r="3.0" fill={PLATE.rose} stroke={PLATE.paper} strokeWidth="1" />

      {/* Moving burette marker */}
      <path d={`M${vx(s.current.vbMl).toFixed(2)} ${TOP.top}V${TOP.bottom}`} stroke={PLATE.olive} strokeOpacity="0.45" strokeDasharray="2 2" />
      <circle cx={vx(s.current.vbMl).toFixed(2)} cy={py(s.current.ph).toFixed(2)} r="3.9" fill={PLATE.olive} stroke={PLATE.paper} strokeWidth="1.2" />
    </g>

    {/* Top panel ticks and direct annotations */}
    {[0, 7, 14].map(ph => (
      <text key={ph} x={TOP.left - 5} y={(py(ph) + 3.5).toFixed(2)} textAnchor="end" fontSize="9.5">{ph}</text>
    ))}
    <text x={TOP.left - 22} y={(py(7) + 3.5).toFixed(2)} textAnchor="end" fontSize="9.5" fill={PLATE.muted}>pH</text>
    <text x={TOP.left + 4} y={(py(9.1) + 3).toFixed(2)} fontSize="8.8" fill={PLATE.rose} {...halo}>phenolphthalein</text>
    <text x={TOP.left + 4} y={(py(Math.max(1.2, Math.min(12.8, pka))) + 3).toFixed(2)} fontSize="9" fill={PLATE.teal} {...halo}>buffer pKₐ±1</text>
    <text x={(vx(VA_ML) + 9).toFixed(2)} y={(py(0.5 * (s.preDrop.ph + s.postDrop.ph)) + 3).toFixed(2)} fontSize="9.5" fontWeight="600" fill={PLATE.rose} {...halo}>
      ΔpH {fixed(s.cliffJumpPh, 2)}
    </text>

    {/* Bottom panel: speciation α_HA, α_A⁻ and buffer capacity β */}
    <text x="15" y="163" fontSize="11">Speciation α_HA, α_A⁻ and buffer capacity β (collapses at 25 mL)</text>
    <rect x={BOT.left} y={BOT.top} width={BOT.right - BOT.left} height={BOT.bottom - BOT.top} fill="none" stroke={PLATE.guide} />
    <g clipPath="url(#titration-bot-panel)">
      <path d={`M${vx(VA_ML).toFixed(2)} ${BOT.top}V${BOT.bottom}`} stroke={PLATE.guide} strokeDasharray="3 2" />
      <path d={`M${vx(VA_ML / 2).toFixed(2)} ${BOT.top}V${BOT.bottom}`} stroke={PLATE.guide} strokeDasharray="2 3" />
      <path d={`M${BOT.left} ${by(0.5).toFixed(2)}H${BOT.right}`} stroke={PLATE.guide} strokeDasharray="2 3" />

      {/* Buffer capacity β shaded silhouette */}
      <polygon points={plotPoints(betaArea)} fill={PLATE.teal} fillOpacity="0.18" />
      <polyline points={plotPoints(betaCurve)} fill="none" stroke={PLATE.teal} strokeWidth="1.6" />

      {/* Bjerrum fractions */}
      <polyline points={plotPoints(alphaHaCurve)} fill="none" stroke={PLATE.blue} strokeWidth="1.6" />
      <polyline points={plotPoints(alphaACurve)} fill="none" stroke={PLATE.copper} strokeWidth="1.6" />

      {/* Current V_b vertical marker */}
      <path d={`M${vx(s.current.vbMl).toFixed(2)} ${BOT.top}V${BOT.bottom}`} stroke={PLATE.olive} strokeOpacity="0.65" />
      <circle cx={vx(s.current.vbMl).toFixed(2)} cy={by(s.current.alphaA).toFixed(2)} r="2.8" fill={PLATE.copper} stroke={PLATE.paper} strokeWidth="0.9" />
      <circle cx={vx(s.current.vbMl).toFixed(2)} cy={by(Math.min(1.15, s.current.beta / betaScale)).toFixed(2)} r="2.8" fill={PLATE.teal} stroke={PLATE.paper} strokeWidth="0.9" />
    </g>

    {/* Bottom panel axis labels */}
    <text x={BOT.left - 5} y={(by(1) + 3).toFixed(2)} textAnchor="end" fontSize="9.5">1</text>
    <text x={BOT.left - 5} y={(by(0.5) + 3).toFixed(2)} textAnchor="end" fontSize="9.5">0.5</text>
    <text x={BOT.left - 5} y={(BOT.bottom + 1).toFixed(2)} textAnchor="end" fontSize="9.5">0</text>
    {[0, 12.5, 25, 37.5, 50].map(v => (
      <text key={v} x={vx(v).toFixed(2)} y="241" textAnchor="middle" fontSize="9.5">{v}</text>
    ))}
    <text x={BOT.right} y="241" textAnchor="end" fontSize="9" fill={PLATE.muted}>mL</text>

    {/* Compact curve tags */}
    <text x={vx(4.5).toFixed(2)} y={(by(0.92)).toFixed(2)} fontSize="9.2" fontWeight="600" fill={PLATE.blue} {...halo}>α_HA</text>
    <text x={vx(33).toFixed(2)} y={(by(0.92)).toFixed(2)} fontSize="9.2" fontWeight="600" fill={PLATE.copper} {...halo}>α_A⁻</text>
    <text x={vx(12.5).toFixed(2)} y={(by(0.32)).toFixed(2)} textAnchor="middle" fontSize="9.2" fontWeight="600" fill={PLATE.teal} {...halo}>β</text>

    {/* Footer */}
    <text x="15" y="256" fontSize="10.6" fontWeight="600" fill={PLATE.olive}>
      Vb = {fixed(s.current.vbMl, 2)} mL · pH {fixed(s.current.ph, 2)}
    </text>
    <text x="305" y="256" textAnchor="end" fontSize="10.6" fontWeight="600" fill={PLATE.teal}>
      β = {formatBeta(s.current.beta)}
    </text>
    <text x="15" y="271" fontSize="10.2" fill={PLATE.rose}>
      pH_eq {fixed(s.equivalence.ph, 2)} ({fixed(s.preDrop.ph, 2)} → {fixed(s.postDrop.ph, 2)})
    </text>
    <text x="305" y="271" textAnchor="end" fontSize="10.2" fill={PLATE.muted}>
      α_HA {fixed(s.current.alphaHA, 2)} · α_A⁻ {fixed(s.current.alphaA, 2)}
    </text>
  </Plate>
}
