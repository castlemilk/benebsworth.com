'use client'

/**
 * SelectionInequalityDemo — the one law data selection lives under.
 *
 * T_select + T_train(subset) < T_train(full), at matched quality and
 * coverage. The reader sets the retained fraction, the pipeline's
 * one-time cost (scoring, hashing, extraction — in epoch-equivalents),
 * and reads the cumulative-cost curves over a campaign of runs that
 * share the pipeline. The crossover is the amortization rule made
 * visible: the bill is fixed, the savings are per-run.
 *
 * Arithmetic verified against the chapter:
 *   worked example — scorer pass ~1/3 epoch once vs savings repeating
 *   every epoch of a 100-epoch run: inequality clears immediately.
 *   dedup pipeline — one-time cost 5.5x the per-run saving reproduces
 *   the book's anchors exactly: ROI(1 run) = -82%, ROI(50) = +809%,
 *   break-even between runs 5 and 6. Demo defaults sit on that ratio:
 *   f = 50%, cost 275 epoch-units -> n* = 275/(100 x 0.5) = 5.5.
 *
 * Pure calculation on input events — no animation loop. React + SVG.
 */

import { useMemo, useState } from 'react'

const EPOCHS = 100
const RUNS = 50

function roiAt(f: number, cost: number, n: number) {
  const saved = n * (1 - f) * EPOCHS
  return (saved - cost) / cost
}

export function SelectionInequalityDemo() {
  const [retained, setRetained] = useState(50) // percent
  const [cost, setCost] = useState(275) // epoch-equivalents, one-time
  const f = retained / 100

  const m = useMemo(() => {
    const perRunSaving = (1 - f) * EPOCHS
    const breakEven = perRunSaving > 0 ? cost / perRunSaving : Infinity
    const roi1 = roiAt(f, cost, 1)
    const roi50 = roiAt(f, cost, RUNS)
    // curve points
    const pts: { full: number; sel: number }[] = []
    for (let n = 0; n <= RUNS; n++) {
      pts.push({ full: n * EPOCHS, sel: cost + n * f * EPOCHS })
    }
    return { perRunSaving, breakEven, roi1, roi50, pts }
  }, [f, cost])

  // chart geometry
  const W = 640
  const H = 220
  const padL = 46
  const padB = 26
  const maxY = Math.max(RUNS * EPOCHS, cost + RUNS * f * EPOCHS) * 1.06
  const px = (n: number) => padL + (n / RUNS) * (W - padL - 14)
  const py = (v: number) => H - padB - (v / maxY) * (H - padB - 12)
  const line = (key: 'full' | 'sel') =>
    m.pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${px(i).toFixed(1)},${py(p[key]).toFixed(1)}`).join(' ')

  const fmtPct = (x: number) => `${x >= 0 ? '+' : ''}${Math.round(x * 100)}%`

  return (
    <figure className="my-6 rounded-xl border border-border bg-card/40 p-4 sm:p-5">
      <figcaption className="mb-3 text-sm text-muted-foreground">
        The selection inequality across a campaign: the pipeline bill is paid once, the savings repeat every run. Defaults reproduce the book's dedup economics — ROI −82% on the first run, +809% by the fiftieth.
      </figcaption>

      <div className="mb-4 flex flex-wrap items-center gap-x-5 gap-y-3">
        <label className="flex items-center gap-2 text-xs text-muted-foreground">
          retained data
          <input type="range" min={10} max={100} step={5} value={retained}
            onChange={(e) => setRetained(Number(e.target.value))}
            className="w-28 accent-foreground" aria-label="retained fraction percent" />
          <span className="font-mono text-foreground">{retained}%</span>
        </label>
        <label className="flex items-center gap-2 text-xs text-muted-foreground">
          pipeline one-time cost
          <input type="range" min={5} max={500} step={5} value={cost}
            onChange={(e) => setCost(Number(e.target.value))}
            className="w-32 accent-foreground" aria-label="pipeline cost in epoch equivalents" />
          <span className="font-mono text-foreground">{cost} epochs</span>
        </label>
      </div>

      <svg viewBox={`0 0 ${W} ${H}`} width="100%" className="block" role="img"
        aria-label={`cumulative compute over ${RUNS} runs: break-even at run ${m.breakEven.toFixed(1)}`}>
        {/* axes */}
        <line x1={padL} y1={H - padB} x2={W - 14} y2={H - padB} stroke="var(--foreground)" strokeWidth={1} opacity={0.3} />
        <line x1={padL} y1={12} x2={padL} y2={H - padB} stroke="var(--foreground)" strokeWidth={1} opacity={0.3} />
        {[0, 25, 50].map((n) => (
          <text key={n} x={px(n)} y={H - padB + 14} fontSize={9} textAnchor={n === 50 ? 'end' : n === 0 ? 'start' : 'middle'} fill="var(--foreground)" opacity={0.55} fontFamily="var(--font-mono), monospace">
            {n === 0 ? 'run 0' : n === 50 ? 'run 50' : '25'}
          </text>
        ))}
        <text x={padL - 26} y={(H - padB + 12) / 2} fontSize={9} textAnchor="middle" fill="var(--foreground)" opacity={0.55}
          fontFamily="var(--font-mono), monospace" transform={`rotate(-90 ${padL - 26} ${(H - padB + 12) / 2})`}>
          compute (epochs)
        </text>
        {/* curves */}
        <path d={line('full')} fill="none" stroke="var(--foreground)" strokeWidth={1.6} opacity={0.75} />
        <path d={line('sel')} fill="none" stroke="#059669" strokeWidth={2} />
        {/* break-even marker */}
        {m.breakEven <= RUNS && (
          <g>
            <line x1={px(m.breakEven)} y1={12} x2={px(m.breakEven)} y2={H - padB} stroke="#dc2626" strokeWidth={1} strokeDasharray="4 3" />
            <text
              x={px(m.breakEven) + (px(m.breakEven) < 130 ? 6 : px(m.breakEven) > W - 120 ? -6 : 0)}
              y={10} fontSize={9.5}
              textAnchor={px(m.breakEven) < 130 ? 'start' : px(m.breakEven) > W - 120 ? 'end' : 'middle'}
              fill="#dc2626" fontFamily="var(--font-mono), monospace" fontWeight={600}>
              break-even run {m.breakEven.toFixed(1)}
            </text>
          </g>
        )}
        {/* end labels */}
        <text x={W - 12} y={py(m.pts[RUNS].full) - 6} fontSize={9.5} textAnchor="end" fill="var(--foreground)" opacity={0.8} fontFamily="var(--font-mono), monospace">
          train on everything
        </text>
        <text x={W - 12} y={py(m.pts[RUNS].sel) + 12} fontSize={9.5} textAnchor="end" fill="#059669" fontFamily="var(--font-mono), monospace" fontWeight={600}>
          select, then train
        </text>
      </svg>

      <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 font-mono text-xs sm:grid-cols-2">
        <div>
          <span className="text-muted-foreground">saving per run </span>
          <span className="text-foreground whitespace-nowrap">{m.perRunSaving.toFixed(0)} epochs</span>
        </div>
        <div>
          <span className="text-muted-foreground">break-even </span>
          <span className="text-foreground whitespace-nowrap">{m.breakEven <= RUNS ? `run ${m.breakEven.toFixed(1)}` : `beyond run ${RUNS}`}</span>
        </div>
        <div>
          <span className="text-muted-foreground">ROI first run </span>
          <span className={m.roi1 < 0 ? 'font-semibold text-red-600 dark:text-red-400' : 'text-foreground'}>{fmtPct(m.roi1)}</span>
        </div>
        <div>
          <span className="text-muted-foreground">ROI at run 50 </span>
          <span className={m.roi50 > 1 ? 'font-semibold text-emerald-700 dark:text-emerald-400' : 'text-foreground'}>{fmtPct(m.roi50)}</span>
        </div>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        {retained <= 20
          ? 'Aggressive pruning clears the inequality almost immediately — the worked 10% coreset scores once and saves every epoch of a hundred. The constraint that binds is coverage, not compute.'
          : cost / ((1 - f) * EPOCHS) > 20
            ? 'A pipeline this expensive rarely pays: the scorer, not the retained fraction, is what flipped the sign.'
            : 'The bill is fixed, the savings are per-run — the real question is how many runs will share this corpus, not whether the data is worth pruning.'}
      </p>
    </figure>
  )
}

export default SelectionInequalityDemo
