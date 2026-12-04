'use client'

/**
 * TrainingMemoryDemo — memory is a feasibility gate, not a speed factor.
 *
 * The chapter's lighthouse walkthrough made manipulable: GPT-2 XL, one
 * 80 GB H100, and the four-term training budget against capacity. The
 * reader sets batch size and micro-batching, and toggles the book's
 * techniques in any order — mixed precision, FlashAttention, activation
 * checkpointing — and discovers what the walkthrough teaches: nothing
 * runs until the step fits, and the order of operations is forced by
 * whatever blocks next.
 *
 * Arithmetic model, verified against the chapter (per resident sequence,
 * S=1024, GPT-2 XL):
 *   non-score activations  5.375 GB FP32 / 2.6875 GB FP16
 *   score matrices        12.5625 GB FP32 / 6.28125 GB FP16 (Flash removes)
 *   checkpointing          activations x 0.134, +33% step compute
 *   static                 24 GB always (16 B/param mixed-precision Adam:
 *                          FP16 weights 3 + grads 3 + FP32 master 6 + moments 12)
 *
 * Anchor checks: FP32 baseline batch 32 = 574+24 = 598 GB; +MP = 311;
 * +Flash ~110; micro-batch 16 = 43+24 ~ 66.8; checkpointed all-32 =
 * 11.5+24 = 35.5 GB exactly. Checkpointed run: 35 -> ~47 days.
 *
 * Pure calculation on input events — no animation loop. React + SVG.
 */

import { useMemo, useState } from 'react'

const PARAMS = 1.5e9
const CAPACITY = 80 // GB, one H100
const STATIC = { weights: 9, grads: 3, optimizer: 12 } // GB, mixed-precision Adam
const STATIC_TOTAL = 24
const NONSCORE_FP32 = 5.375 // per resident sequence
const SCORE_FP32 = 12.5625
const CKPT_FACTOR = 0.134
const CKPT_COMPUTE = 1.33
const BASE_DAYS = 35 // fitted run at batch 32, 50% MFU
const KWH_PER_DAY = 16.8 // 700 W x 24 h

type Budget = {
  actPerSeq: number
  resident: number
  actTotal: number
  total: number
  fits: boolean
  scoreShare: number
  days: number
  kwh: number
  maxResident: number
}

function budget(batch: number, micro: number, mp: boolean, flash: boolean, ckpt: boolean): Budget {
  const scale = mp ? 0.5 : 1
  let perSeq = NONSCORE_FP32 * scale
  if (!flash) perSeq += SCORE_FP32 * scale
  if (ckpt) perSeq *= CKPT_FACTOR
  const resident = Math.max(1, Math.ceil(batch / micro))
  const actTotal = perSeq * resident
  const total = actTotal + STATIC_TOTAL
  const fits = total <= CAPACITY
  const score = SCORE_FP32 * scale * resident
  const days = BASE_DAYS * (ckpt ? CKPT_COMPUTE : 1)
  return {
    actPerSeq: perSeq,
    resident,
    actTotal,
    total,
    fits,
    scoreShare: actTotal > 0 ? score / actTotal : 0,
    days,
    kwh: days * KWH_PER_DAY,
    maxResident: Math.floor((CAPACITY - STATIC_TOTAL) / perSeq),
  }
}

const fmt = (gb: number) => (gb >= 100 ? `${Math.round(gb)}` : gb >= 10 ? gb.toFixed(1) : gb.toFixed(2))

export function TrainingMemoryDemo() {
  const [batch, setBatch] = useState(32)
  const [micro, setMicro] = useState(1)
  const [mp, setMp] = useState(false)
  const [flash, setFlash] = useState(false)
  const [ckpt, setCkpt] = useState(false)

  const b = useMemo(() => budget(batch, micro, mp, flash, ckpt), [batch, micro, mp, flash, ckpt])

  // stacked-bar geometry
  const W = 640
  const scale = (W - 40) / Math.max(CAPACITY * 1.15, b.total * 1.05)
  const x = (gb: number) => 20 + gb * scale
  const capX = x(CAPACITY)
  const segs = [
    { label: 'weights', gb: STATIC.weights, fill: 'var(--chart-2)' },
    { label: 'gradients', gb: STATIC.grads, fill: 'var(--chart-3)' },
    { label: 'optimizer', gb: STATIC.optimizer, fill: 'var(--chart-4)' },
    { label: 'activations', gb: b.actTotal, fill: b.fits ? 'var(--chart-1)' : '#dc2626' },
  ]

  const toggleCls = (on: boolean) =>
    `rounded-full border px-3 py-1 text-xs transition-colors ${
      on
        ? 'border-emerald-600 bg-emerald-600/15 text-emerald-700 dark:text-emerald-400'
        : 'border-border text-muted-foreground hover:border-foreground/50'
    }`

  return (
    <figure className="my-6 rounded-xl border border-border bg-card/40 p-4 sm:p-5">
      <figcaption className="mb-3 text-sm text-muted-foreground">
        The four-term budget against one H100. Nothing runs until the bar fits inside the line — reproduce the book's sequence: mixed precision, then FlashAttention, then micro-batching.
      </figcaption>

      {/* controls */}
      <div className="mb-4 flex flex-wrap items-center gap-x-5 gap-y-3">
        <label className="flex items-center gap-2 text-xs text-muted-foreground">
          batch
          <input type="range" min={4} max={64} step={4} value={batch}
            onChange={(e) => setBatch(Number(e.target.value))}
            className="w-28 accent-foreground" aria-label="batch size" />
          <span className="font-mono text-foreground">{batch}</span>
        </label>
        <label className="flex items-center gap-2 text-xs text-muted-foreground">
          micro-batches
          <input type="range" min={1} max={8} step={1} value={micro}
            onChange={(e) => setMicro(Number(e.target.value))}
            className="w-20 accent-foreground" aria-label="micro-batch count" />
          <span className="font-mono text-foreground">{micro}</span>
        </label>
        <div className="flex flex-wrap gap-1.5">
          <button role="switch" aria-checked={mp} onClick={() => setMp(!mp)} className={toggleCls(mp)}>mixed precision</button>
          <button role="switch" aria-checked={flash} onClick={() => setFlash(!flash)} className={toggleCls(flash)}>FlashAttention</button>
          <button role="switch" aria-checked={ckpt} onClick={() => setCkpt(!ckpt)} className={toggleCls(ckpt)}>checkpointing</button>
        </div>
      </div>

      {/* budget bar */}
      <svg viewBox={`0 0 ${W} 96`} width="100%" className="block" role="img"
        aria-label={`memory budget ${fmt(b.total)} GB against ${CAPACITY} GB capacity: ${b.fits ? 'fits' : 'does not fit'}`}>
        {/* capacity zone */}
        <rect x={x(0)} y={18} width={capX - x(0)} height={34} fill="var(--foreground)" opacity={0.04} />
        {/* stacked terms */}
        {(() => {
          let acc = 0
          return segs.map((s2) => {
            const sx = x(acc)
            acc += s2.gb
            const w = Math.max(0.5, s2.gb * scale)
            return (
              <g key={s2.label}>
                <rect x={sx} y={18} width={w} height={34} fill={s2.fill} opacity={s2.label === 'activations' ? 0.9 : 0.75} />
                {s2.gb * scale > 46 && (
                  <text x={sx + w / 2} y={39} fontSize={9.5} textAnchor="middle" fill="var(--background)"
                    fontFamily="var(--font-mono), monospace" fontWeight={600}>
                    {s2.label}
                  </text>
                )}
              </g>
            )
          })
        })()}
        {/* capacity line */}
        <line x1={capX} y1={10} x2={capX} y2={58} stroke="#dc2626" strokeWidth={1.5} strokeDasharray="4 3" />
        <text x={capX - 5} y={8} fontSize={9.5} textAnchor="end" fill="#dc2626" fontFamily="var(--font-mono), monospace">
          H100 · 80 GB
        </text>
        {/* total label */}
        <text x={Math.min(x(b.total) + 6, W - 90)} y={39} fontSize={10.5} fill="var(--foreground)"
          fontFamily="var(--font-mono), monospace" fontWeight={600}>
          {fmt(b.total)} GB
        </text>
        {/* verdict */}
        <text x={x(0)} y={76} fontSize={11} fontFamily="var(--font-mono), monospace"
          fill={b.fits ? '#059669' : '#dc2626'} fontWeight={600}>
          {b.fits
            ? `fits — the step exists, now make it fast (max resident batch ~${b.maxResident})`
            : `does not fit — this step runs at no speed. fit first, profile later`}
        </text>
      </svg>

      {/* readouts */}
      <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 font-mono text-xs sm:grid-cols-2">
        <div>
          <span className="text-muted-foreground">resident batch </span>
          <span className="text-foreground whitespace-nowrap">{b.resident}{micro > 1 ? ` of ${batch}` : ''}</span>
        </div>
        <div>
          <span className="text-muted-foreground">activations/seq </span>
          <span className="text-foreground whitespace-nowrap">{fmt(b.actPerSeq)} GB</span>
        </div>
        <div>
          <span className="text-muted-foreground">run time </span>
          <span className="text-foreground whitespace-nowrap">~{Math.round(b.days)} days{ckpt ? ' (+33% compute)' : ''}</span>
        </div>
        <div>
          <span className="text-muted-foreground">energy </span>
          <span className="text-foreground whitespace-nowrap">~{Math.round(b.kwh)} kWh</span>
        </div>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        {!flash && mp && b.scoreShare > 0.5
          ? `Note: ${fmtPctText(b.scoreShare)} of the activation bar is attention score matrices — FlashAttention removes that term entirely.`
          : ckpt
            ? 'Checkpointing buys memory with arithmetic: the run stretches toward ~47 days on the same silicon.'
            : micro > 1
              ? 'Only the resident micro-batch needs to fit — accumulation restructures the budget without touching the gradient.'
              : 'Static state alone is 24 GB: weights, their FP32 master, gradients, and Adam moments, before one activation exists.'}
      </p>
    </figure>
  )
}

function fmtPctText(f: number) {
  return `${+(f * 100).toPrecision(2)}%`
}

export default TrainingMemoryDemo
