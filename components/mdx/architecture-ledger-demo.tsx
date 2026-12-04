'use client'

/**
 * ArchitectureLedgerDemo — the bill, computable in advance.
 *
 * The reader shapes a small fully connected network (uniform hidden width,
 * depth, batch size) and the demo prices it exactly, live: parameter count,
 * FLOPs per example, per-layer arithmetic share, memory in both phases of
 * the network's life, and arithmetic intensity placed on the book's
 * reference roofline.
 *
 * The lessons are the essay's: the first layer dominates because it meets
 * the widest operand; width enters the cost quadratically, depth linearly;
 * training memory is several times inference memory for identical weights;
 * and batch size is the systems knob that moves the operating point up the
 * bandwidth slope — the same network, the same accuracy, twenty-four times
 * the throughput, because reuse changed and nothing else did.
 *
 * Roofline constants are reverse-engineered from the book's reference
 * numbers: CPU ~50 GB/s with a ~1 TFLOP/s ceiling, accelerator ~3.2 TB/s
 * with a ~64 TFLOP/s ceiling, ridge intensity ~20 FLOP/byte for both.
 *
 * Pure calculation on input events — no animation loop. Self-contained
 * React + SVG, no deps.
 */

import { useMemo, useState } from 'react'

/* ------------------------------------------------------------------ *
 * Model — exact counts from the shapes
 * ------------------------------------------------------------------ */

const N_IN = 784
const N_OUT = 10

type Ledger = {
  widths: number[] // all layer widths incl. input and output
  params: number
  macs: number
  flops: number // forward, per example
  layerMacs: { label: string; macs: number; width: number }[]
  firstShare: number
  intensity: number
  cpuRate: number // FLOP/s
  accRate: number
  inferBytes: number
  trainBytes: number
  trainRatio: number
}

function price(width: number, depth: number, batch: number): Ledger {
  // layer widths: input, hidden × depth, output
  const widths = [N_IN, ...Array.from({ length: depth }, (_, i) => Math.max(4, Math.round(width / 2 ** i))), N_OUT]
  // params: (n_in + 1) * n_out per layer transition
  let params = 0
  let macs = 0
  const layerMacs: Ledger['layerMacs'] = []
  for (let l = 1; l < widths.length; l++) {
    const nin = widths[l - 1]
    const nout = widths[l]
    params += (nin + 1) * nout
    macs += nin * nout
    const label = l === widths.length - 1 ? 'output' : l === 1 ? 'layer 1' : `layer ${l}`
    layerMacs.push({ label, macs: nin * nout, width: nout })
  }
  const flops = 2 * macs
  const firstShare = layerMacs[0].macs / macs

  // arithmetic intensity: forward FLOPs over bytes moved.
  // bytes = activations read+written (all widths incl. input) at 4B each + weights at 4B.
  const actWidths = widths.reduce((a, b) => a + b, 0)
  const intensity = (2 * batch * macs) / (4 * batch * actWidths + 4 * params)

  // roofline (the book's reference machines): rate = min(peak, BW × I)
  const CPU_BW = 50e9
  const CPU_PEAK = 1e12
  const ACC_BW = 3.2e12
  const ACC_PEAK = 64e12
  const cpuRate = Math.min(CPU_PEAK, CPU_BW * intensity)
  const accRate = Math.min(ACC_PEAK, ACC_BW * intensity)

  // memory (FP32): inference keeps weights + a rolling pair of activation
  // buffers sized to the widest layer; training additionally keeps gradients,
  // two Adam moments per weight, and every layer's activations for the
  // backward pass.
  let maxPair = 0
  for (let l = 1; l < widths.length; l++) maxPair = Math.max(maxPair, widths[l - 1] + widths[l])
  const inferBytes = 4 * params + batch * maxPair * 4
  const trainBytes = 16 * params + 4 * batch * actWidths
  return {
    widths,
    params,
    macs,
    flops,
    layerMacs,
    firstShare,
    intensity,
    cpuRate,
    accRate,
    inferBytes,
    trainBytes,
    trainRatio: trainBytes / inferBytes,
  }
}

const fmtKB = (bytes: number) =>
  bytes >= 1e6 ? `${(bytes / 1e6).toFixed(2)} MB` : `${Math.round(bytes / 1e3)} KB`
const fmtRate = (r: number) =>
  r >= 1e12 ? `${(r / 1e12).toFixed(r < 1e13 ? 1 : 0)} TFLOP/s` : `${Math.round(r / 1e9)} GFLOP/s`
const fmtInt = (n: number) => n.toLocaleString('en-US')

const C_VIOLET = '#7c5cff'
const C_GREEN = '#34d399'
const C_AMBER = '#f59e0b'
const C_CPU = '#94a3b8'

export function ArchitectureLedgerDemo() {
  const [width, setWidth] = useState(128)
  const [depth, setDepth] = useState(2)
  const [batch, setBatch] = useState(1)

  const m = useMemo(() => price(width, depth, batch), [width, depth, batch])

  /* ---------------- roofline geometry ---------------- */
  const RW = 640
  const RH = 210
  const padL = 56
  const padB = 34
  const padT = 26
  const padR = 14
  const xMin = -1 // log10 intensity range 0.1 .. 100
  const xMax = 2
  const yMin = 8 // log10 rate range 1e8 .. 1e14
  const yMax = 14
  const rx = (i: number) => padL + ((Math.log10(i) - xMin) / (xMax - xMin)) * (RW - padL - padR)
  const ry = (r: number) => padT + (1 - (Math.log10(r) - yMin) / (yMax - yMin)) * (RH - padT - padB)

  const roofline = (bw: number, peak: number) => {
    // two segments: bandwidth slope up to the ridge, then the ceiling
    const ridge = peak / bw
    const pts: [number, number][] = [
      [0.1, bw * 0.1],
      [ridge, peak],
      [100, peak],
    ]
    return pts.map(([i, r]) => `${rx(i)},${ry(r)}`).join(' ')
  }

  const opX = rx(m.intensity)
  const opYcpu = ry(m.cpuRate)
  const opYacc = ry(m.accRate)

  return (
    <div
      style={{
        border: '1px solid var(--border)',
        borderRadius: 14,
        padding: '20px 20px 14px',
        background: 'var(--card, rgba(127,127,127,0.04))',
      }}
    >
      {/* controls */}
      <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap', marginBottom: 14 }}>
        {(
          [
            ['hidden width', width, setWidth, 32, 512, 1, `${width}`],
            ['hidden layers', depth, setDepth, 1, 4, 1, `${depth}`],
            ['batch size', batch, setBatch, 1, 64, 1, `${batch}`],
          ] as const
        ).map(([label, val, set, min, max, step, display]) => (
          <label key={label} style={{ flex: 1, minWidth: 150, fontSize: 12.5, opacity: 0.95 }}>
            <span style={{ opacity: 0.75 }}>
              {label} · <strong>{display}</strong>
            </span>
            <input
              type="range"
              min={min}
              max={max}
              step={step}
              value={val}
              onChange={(e) => (set as (n: number) => void)(Number(e.target.value))}
              style={{ width: '100%', accentColor: label === 'batch size' ? C_AMBER : C_VIOLET }}
              aria-label={label}
            />
          </label>
        ))}
      </div>

      {/* layer ledger */}
      <div style={{ fontSize: 12.5, opacity: 0.7, marginBottom: 6 }}>
        the ledger · per-layer share of arithmetic — {fmtInt(m.macs)} MACs per example
      </div>
      <div style={{ display: 'flex', gap: 6, marginBottom: 4 }}>
        {m.layerMacs.map((l) => {
          const share = l.macs / m.macs
          return (
            <div
              key={l.label}
              style={{
                flex: Math.max(share, 0.02),
                minWidth: 0,
                background: l.label === 'layer 1' ? C_VIOLET : C_CPU,
                opacity: l.label === 'layer 1' ? 0.9 : 0.55,
                borderRadius: 7,
                padding: '7px 8px',
                color: '#fff',
                overflow: 'hidden',
              }}
              title={`${l.label}: ${fmtInt(l.macs)} MACs (${(share * 100).toFixed(1)}%)`}
            >
              {share > 0.04 && (
                <div style={{ fontSize: 11, fontWeight: 700, whiteSpace: 'nowrap' }}>{l.label}</div>
              )}
              {share > 0.08 && (
                <div style={{ fontSize: 11.5, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
                  {(share * 100).toFixed(1)}%
                </div>
              )}
            </div>
          )
        })}
      </div>
      <div style={{ fontSize: 12, opacity: 0.66, marginBottom: 14, fontStyle: 'italic' }}>
        {m.widths.join(' → ')} — the first layer meets the widest operand and carries{' '}
        {(m.firstShare * 100).toFixed(1)}% of the arithmetic
      </div>

      {/* readouts */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
          gap: 10,
          marginBottom: 16,
        }}
      >
        {[
          ['parameters', fmtInt(m.params), `4 B each · ${fmtKB(4 * m.params)} in FP32`],
          ['forward cost', `${fmtInt(m.flops)} FLOPs`, 'per example · training step ≈ 3×'],
          ['memory: inference', fmtKB(m.inferBytes), 'weights + rolling activation pair'],
          ['memory: training', fmtKB(m.trainBytes), `${m.trainRatio.toFixed(1)}× inference · four states`],
        ].map(([label, big, small]) => (
          <div
            key={label}
            style={{ border: '1px solid var(--border)', borderRadius: 10, padding: '9px 12px' }}
          >
            <div style={{ fontSize: 11, opacity: 0.65 }}>{label}</div>
            <div style={{ fontSize: 17, fontWeight: 800, fontVariantNumeric: 'tabular-nums' }}>{big}</div>
            <div style={{ fontSize: 11, opacity: 0.6, lineHeight: 1.35 }}>{small}</div>
          </div>
        ))}
      </div>

      {/* roofline */}
      <div style={{ fontSize: 12.5, opacity: 0.7, marginBottom: 2 }}>
        the operating point · arithmetic intensity {m.intensity.toFixed(2)} FLOP/byte on the reference roofline
      </div>
      <svg viewBox={`0 0 ${RW} ${RH}`} width="100%" role="img" aria-label="Roofline plot with the network's operating point">
        {/* gridlines */}
        {[1e9, 1e10, 1e11, 1e12, 1e13, 1e14].map((r) => (
          <g key={r}>
            <line x1={padL} y1={ry(r)} x2={RW - padR} y2={ry(r)} stroke="var(--foreground)" opacity={0.08} />
            <text x={padL - 6} y={ry(r) + 3.5} fontSize={9.5} fill="var(--foreground)" opacity={0.55} textAnchor="end">
              {r >= 1e12 ? `${r / 1e12}T` : `${r / 1e9}G`}
            </text>
          </g>
        ))}
        {[0.5, 1, 4, 20, 100].map((i) => (
          <text key={i} x={rx(i)} y={RH - padB + 16} fontSize={9.5} fill="var(--foreground)" opacity={0.55} textAnchor="middle">
            {i}
          </text>
        ))}
        <text x={padL + 4} y={padT - 8} fontSize={10} fill="var(--foreground)" opacity={0.6}>
          FLOP/s (log)
        </text>
        <text x={(padL + RW - padR) / 2} y={RH - 4} fontSize={10} fill="var(--foreground)" opacity={0.6} textAnchor="middle">
          arithmetic intensity · FLOP/byte (log)
        </text>

        {/* machine rooflines */}
        <polyline points={roofline(50e9, 1e12)} fill="none" stroke={C_CPU} strokeWidth={2} opacity={0.85} />
        <polyline points={roofline(3.2e12, 64e12)} fill="none" stroke={C_GREEN} strokeWidth={2.2} opacity={0.9} />
        <text x={rx(0.12)} y={ry(1e12) - 8} fontSize={10.5} fill={C_CPU} fontWeight={700} textAnchor="start">
          CPU · 50 GB/s
        </text>
        <text x={rx(0.12)} y={ry(64e12) + 15} fontSize={10.5} fill={C_GREEN} fontWeight={700} textAnchor="start">
          accelerator · 3.2 TB/s
        </text>

        {/* ridge marker */}
        <line x1={rx(20)} y1={ry(1e8)} x2={rx(20)} y2={ry(1e14)} stroke="var(--foreground)" strokeWidth={0.8} strokeDasharray="2 4" opacity={0.25} />


        {/* operating points */}
        <circle cx={opX} cy={opYcpu} r={6} fill={C_CPU} stroke="#fff" strokeWidth={1.4} />
        <circle cx={opX} cy={opYacc} r={7} fill={C_GREEN} stroke="#fff" strokeWidth={1.4} />
        <text x={opX} y={opYacc - 12} fontSize={10.5} fontWeight={800} fill={C_GREEN} textAnchor="middle">
          {fmtRate(m.accRate)}
        </text>
        <text x={opX} y={opYcpu + 18} fontSize={10} fontWeight={700} fill={C_CPU} textAnchor="middle">
          {fmtRate(m.cpuRate)}
        </text>
      </svg>

      <div
        style={{
          border: '1px dashed var(--border)',
          borderRadius: 10,
          padding: '10px 14px',
          fontSize: 13.5,
          lineHeight: 1.55,
          opacity: 0.92,
          marginTop: 8,
        }}
      >
        <strong>Nothing here requires the network to exist yet.</strong> Every number on this panel is computed
        from the shape string alone, before a line of training code runs. Drag width from 64 to 128 and watch the
        hidden-layer cost quadruple while depth barely moves the total, because the first layer still carries{' '}
        {(m.firstShare * 100).toFixed(0)}% of everything. Then drag batch size from 1 toward 32 and watch the
        operating point climb the bandwidth slope: the same network, the same accuracy,{' '}
        {batch >= 2 ? `${(m.cpuRate / price(width, depth, 1).cpuRate).toFixed(0)}×` : `up to ~${(price(width, depth, 32).cpuRate / price(width, depth, 1).cpuRate).toFixed(0)}×`} the throughput,
        because reuse changed and nothing else did. Both machines start far left of the ridge at batch one — memory
        bandwidth, not multipliers, is what the money buys, until reuse or width finally pushes the operating point
        onto the ceiling.
      </div>

      <p style={{ fontSize: 12.5, opacity: 0.62, margin: '12px 2px 2px', lineHeight: 1.5, textAlign: 'center' }}>
        Hidden layers funnel: each is half the width of the one before, so the defaults reproduce the
        essay&rsquo;s 784 → 128 → 64 → 10 exactly. Memory accounting: inference keeps weights plus a rolling pair of
        activation buffers; training adds gradients, two Adam moments per weight, and every activation saved for
        the backward pass. Roofline constants follow the book&rsquo;s reference machine; the ratios are the argument.
      </p>
    </div>
  )
}
