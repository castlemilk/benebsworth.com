'use client'

/**
 * FairnessCriteriaDemo — the criteria measure different errors, and they conflict.
 *
 * The book's credit example live: Group A approves 55% with a 10% false-
 * negative rate; Group B approves 40% with a 40% FNR. Three criteria
 * evaluated side by side — parity ratio against the four-fifths line,
 * equal-opportunity TPR gap, calibration — showing a system that passes
 * calibration while failing odds: the criteria are different commitments,
 * not stronger and weaker versions of one fairness.
 *
 * The slider scales Group B approvals: the parity ratio rises through the
 * 0.8 four-fifths line while the error-rate violation NEVER moves —
 * parity and odds are independent axes, and buying parity with approvals
 * does nothing for who bears the misses.
 *
 * Arithmetic verified against the chapter: 40/55 = 0.727 ≈ 0.73 < 0.8.
 * Pure calculation on input events — no animation loop. React + SVG.
 */

import { useMemo, useState } from 'react'

const A_SEL = 55 // group A selection rate (fixed, book)
const A_TPR = 90 // group A true positive rate (fixed, book)
const B_TPR = 60 // group B true positive rate (fixed, book — FNR 40%)

export function FairnessCriteriaDemo() {
  const [bSel, setBSel] = useState(40) // group B selection rate; book default 40

  const m = useMemo(() => {
    const ratio = bSel / A_SEL
    const parityPass = ratio >= 0.8
    const tprGap = A_TPR - B_TPR // pp
    const oddsPass = tprGap <= 5
    const calibPass = true // the canonical COMPAS-like case: calibrated while violating odds
    return { ratio, parityPass, tprGap, oddsPass, calibPass }
  }, [bSel])

  const W = 640
  const H = 120
  const padL = 90
  const barW = W - padL - 120
  const bx = (v: number) => padL + (v / 100) * barW

  const verdict = (pass: boolean) => (pass ? '#059669' : '#dc2626')

  return (
    <figure className="my-6 rounded-xl border border-border bg-card/40 p-4 sm:p-5">
      <figcaption className="mb-3 text-sm text-muted-foreground">
        The criteria conflict, live: the book's credit example with Group B's selection rate under your control. Push approvals up until parity passes — and watch the error-rate violation refuse to move.
      </figcaption>

      <label className="mb-4 flex items-center gap-2 text-xs text-muted-foreground">
        Group B selection rate
        <input type="range" min={20} max={70} step={1} value={bSel}
          onChange={(e) => setBSel(Number(e.target.value))}
          className="w-32 accent-foreground" aria-label="group B selection rate" />
        <span className="font-mono text-foreground">{bSel}%</span>
      </label>

      <svg viewBox={`0 0 ${W} ${H}`} width="100%" className="block" role="img"
        aria-label={`selection rates: group A ${A_SEL} percent, group B ${bSel} percent, parity ratio ${m.ratio.toFixed(2)}`}>
        {/* four-fifths threshold marker: 0.8 × A's rate */}
        <line x1={bx(A_SEL * 0.8)} y1={44} x2={bx(A_SEL * 0.8)} y2={72} stroke="#dc2626" strokeWidth={1.5} strokeDasharray="3 2" />
        <text x={bx(A_SEL * 0.8)} y={84} fontSize={8.5} textAnchor="middle" fill="#dc2626" fontFamily="var(--font-mono), monospace">
          four-fifths line ({A_SEL * 0.8}%)
        </text>

        {/* selection rate bars */}
        <text x={padL - 8} y={30} fontSize={10} textAnchor="end" fill="var(--foreground)" fontFamily="var(--font-mono), monospace">Group A</text>
        <rect x={padL} y={18} width={bx(A_SEL) - padL} height={16} rx={2} fill="var(--foreground)" opacity={0.75} />
        <text x={padL + 6} y={30} fontSize={10} fill="var(--background)" fontWeight={600} fontFamily="var(--font-mono), monospace">{A_SEL}%</text>

        <text x={padL - 8} y={62} fontSize={10} textAnchor="end" fill="var(--foreground)" fontFamily="var(--font-mono), monospace">Group B</text>
        <rect x={padL} y={50} width={bx(bSel) - padL} height={16} rx={2} fill="#d4a24e" />
        <text x={padL + 6} y={62} fontSize={10} fill="#1a1a1a" fontWeight={600} fontFamily="var(--font-mono), monospace">{bSel}%</text>

        {/* parity ratio readout */}
        <text x={W - 10} y={30} fontSize={10.5} textAnchor="end" fill={verdict(m.parityPass)} fontWeight={700} fontFamily="var(--font-mono), monospace">
          ratio {m.ratio.toFixed(2)} {m.parityPass ? 'passes' : '< 0.8 fails'}
        </text>
        <text x={W - 10} y={62} fontSize={9} textAnchor="end" fill="var(--foreground)" opacity={0.6} fontFamily="var(--font-mono), monospace">
          approvals alone cannot move error rates
        </text>
      </svg>

      {/* the three criteria evaluated */}
      <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
        <div className="rounded-lg border border-border p-2.5">
          <div className="text-[10px] uppercase tracking-wide text-muted-foreground">demographic parity</div>
          <div className="mt-1 font-mono text-xs">
            ratio <span style={{ color: verdict(m.parityPass) }} className="font-bold">{m.ratio.toFixed(2)}</span>
            {' '}<span style={{ color: verdict(m.parityPass) }}>{m.parityPass ? 'PASS' : 'FAIL'}</span>
          </div>
          <div className="mt-1 text-[11px] text-muted-foreground">who gets approved — selection rates compared</div>
        </div>
        <div className="rounded-lg border border-border p-2.5">
          <div className="text-[10px] uppercase tracking-wide text-muted-foreground">equal opportunity</div>
          <div className="mt-1 font-mono text-xs">
            TPR gap <span className="font-bold" style={{ color: verdict(m.oddsPass) }}>{m.tprGap}pp</span>
            {' '}<span style={{ color: verdict(m.oddsPass) }}>{m.oddsPass ? 'PASS' : 'FAIL'}</span>
          </div>
          <div className="mt-1 text-[11px] text-muted-foreground">who bears the misses — 90% vs 60% of the qualified approved, whatever approvals do</div>
        </div>
        <div className="rounded-lg border border-border p-2.5">
          <div className="text-[10px] uppercase tracking-wide text-muted-foreground">calibration</div>
          <div className="mt-1 font-mono text-xs">
            0.8 means 0.8 <span className="font-bold" style={{ color: verdict(true) }}>PASS</span>
          </div>
          <div className="mt-1 text-[11px] text-muted-foreground">what scores mean — the COMPAS shape: calibrated while violating odds</div>
        </div>
      </div>

      <p className="mt-3 text-xs text-muted-foreground">
        {bSel === 40
          ? 'The book’s case: ratio 0.73 — below the four-fifths line — and a 30-point opportunity gap, while calibration passes throughout. Three criteria, three different verdicts, one model. Choosing among them is a policy decision engineering must surface.'
          : m.parityPass
            ? 'Parity passes now — and the 30-point opportunity gap is exactly where you left it. Selection rates and error rates are independent axes: you can buy one criterion and change nothing about who bears the misses. That independence is the lesson.'
            : 'Still failing parity — and even when you push it past the line, watch the opportunity gap: it does not move. The criteria measure different errors.'}
      </p>
    </figure>
  )
}

export default FairnessCriteriaDemo
