'use client'

/**
 * AlphaBetaDemo — the elephants move in lockstep.
 *
 * The alpha-beta model made tangible: T(n) = alpha + n/beta for NDR
 * (alpha 1.5 us, beta 50 GB/s) and RoCEv2 (5 us, 12.5 GB/s). A message
 * size slider sweeps the operating point across the regimes:
 *   4 KB control message: 1.58 us vs 5.32 us — a 3.4x gap almost all alpha
 *   350 MB gradient shard: 7.0 ms vs 28.0 ms — a 4x gap almost all beta
 * Crossover n* = alpha*beta = 75 KB on NDR: below it the transfer term
 * is a rounding error and doubling link rate cannot fix the wrong half.
 *
 * Pure calculation on input events — no animation loop. React + SVG.
 */

import { useMemo, useState } from 'react'

const TRANSPORTS = {
  NDR: { alpha: 1.5e-6, beta: 50e9, color: '#7c86ff', label: 'NDR — α 1.5 µs · 50 GB/s' },
  RoCE: { alpha: 5e-6, beta: 12.5e9, color: '#d4a24e', label: 'RoCEv2 — α 5 µs · 12.5 GB/s' },
}
const xfer = (t: typeof TRANSPORTS.NDR, bytes: number) => t.alpha + bytes / t.beta
const fmtT = (s: number) => (s < 1e-3 ? `${(s * 1e6).toFixed(2)} µs` : `${(s * 1e3).toFixed(2)} ms`)
const fmtB = (b: number) => (b < 1e6 ? `${(b / 1e3).toFixed(0)} KB` : b < 1e9 ? `${(b / 1e6).toFixed(1)} MB` : `${(b / 1e9).toFixed(2)} GB`)

export function AlphaBetaDemo() {
  // log10 bytes: 3 (1 KB) → 8.7 (~500 MB)
  const [logB, setLogB] = useState(3.6) // ~4 KB default
  const bytes = Math.pow(10, logB)

  const m = useMemo(() => {
    const ndr = xfer(TRANSPORTS.NDR, bytes)
    const roce = xfer(TRANSPORTS.RoCE, bytes)
    const gap = roce / ndr
    const alphaShareNdr = (TRANSPORTS.NDR.alpha / ndr) * 100
    const nstar = TRANSPORTS.NDR.alpha * TRANSPORTS.NDR.beta
    return { ndr, roce, gap, alphaShareNdr, nstar }
  }, [bytes])

  const W = 640
  const H = 200
  const padL = 48
  const padB = 26
  const xMin = 3
  const xMax = 8.7
  const lx = (lb: number) => padL + ((lb - xMin) / (xMax - xMin)) * (W - padL - 16)
  const tMin = 1e-6
  const tMax = 1e-1
  const ly = (s: number) => H - padB - ((Math.log10(s) - Math.log10(tMin)) / (Math.log10(tMax) - Math.log10(tMin))) * (H - padB - 12)
  const curve = (t: typeof TRANSPORTS.NDR) => {
    const pts: string[] = []
    for (let i = 0; i <= 140; i++) {
      const lb = xMin + (i / 140) * (xMax - xMin)
      pts.push(`${i === 0 ? 'M' : 'L'}${lx(lb).toFixed(1)},${ly(xfer(t, Math.pow(10, lb))).toFixed(1)}`)
    }
    return pts.join(' ')
  }

  return (
    <figure className="my-6 rounded-xl border border-border bg-card/40 p-4 sm:p-5">
      <figcaption className="mb-3 text-sm text-muted-foreground">
        One line of physics — time is startup plus size over rate — sweeping the two regimes. Small messages buy latency, not bandwidth; large ones the reverse. Doubling the link rate cannot fix the wrong half.
      </figcaption>

      <label className="mb-3 flex items-center gap-2 text-xs text-muted-foreground">
        message size
        <input type="range" min={3} max={8.7} step={0.02} value={logB}
          onChange={(e) => setLogB(Number(e.target.value))}
          className="w-36 accent-foreground" aria-label="message size, log scale" />
        <span className="font-mono text-foreground">{fmtB(bytes)}</span>
      </label>

      <svg viewBox={`0 0 ${W} ${H}`} width="100%" className="block" role="img"
        aria-label={`at ${fmtB(bytes)}: NDR ${fmtT(m.ndr)}, RoCE ${fmtT(m.roce)}`}>
        <line x1={padL} y1={H - padB} x2={W - 16} y2={H - padB} stroke="var(--foreground)" strokeWidth={1} opacity={0.3} />
        <line x1={padL} y1={8} x2={padL} y2={H - padB} stroke="var(--foreground)" strokeWidth={1} opacity={0.3} />
        {[3, 4, 5, 6, 7, 8].map((lb) => (
          <text key={lb} x={lx(lb)} y={H - padB + 13} fontSize={8.5} textAnchor="middle" fill="var(--foreground)" opacity={0.55} fontFamily="var(--font-mono), monospace">
            {lb <= 5 ? `${Math.pow(10, lb - 3)}KB` : `${Math.pow(10, lb - 6)}MB`}
          </text>
        ))}
        {[1e-6, 1e-4, 1e-2].map((t) => (
          <text key={t} x={padL - 5} y={ly(t) + 3} fontSize={8.5} textAnchor="end" fill="var(--foreground)" opacity={0.55} fontFamily="var(--font-mono), monospace">
            {t < 1e-3 ? `${t * 1e6}µs` : `${t * 1e3}ms`}
          </text>
        ))}
        {/* n* crossover */}
        <line x1={lx(Math.log10(m.nstar))} y1={8} x2={lx(Math.log10(m.nstar))} y2={H - padB} stroke="var(--foreground)" strokeWidth={0.8} strokeDasharray="2 3" opacity={0.4} />
        <text x={lx(Math.log10(m.nstar))} y={16} fontSize={8} textAnchor="middle" fill="var(--foreground)" opacity={0.6} fontFamily="var(--font-mono), monospace">
          n* 75 KB
        </text>
        {/* measured floor honesty line */}
        <line x1={padL} y1={ly(17e-6)} x2={lx(6.3)} y2={ly(17e-6)} stroke="#dc2626" strokeWidth={0.8} strokeDasharray="3 3" opacity={0.55} />
        <text x={lx(6.3)} y={ly(17e-6) - 4} fontSize={8} textAnchor="end" fill="#dc2626" opacity={0.8} fontFamily="var(--font-mono), monospace">
          measured NCCL floor ~17 µs — the model ranks, it does not predict the floor
        </text>
        {/* curves */}
        <path d={curve(TRANSPORTS.NDR)} fill="none" stroke={TRANSPORTS.NDR.color} strokeWidth={2.5} />
        <path d={curve(TRANSPORTS.RoCE)} fill="none" stroke={TRANSPORTS.RoCE.color} strokeWidth={2.5} />
        {/* operating points */}
        <circle cx={lx(logB)} cy={ly(m.ndr)} r={5.5} fill={TRANSPORTS.NDR.color} stroke="var(--background)" strokeWidth={1.5} />
        <circle cx={lx(logB)} cy={ly(m.roce)} r={5.5} fill={TRANSPORTS.RoCE.color} stroke="var(--background)" strokeWidth={1.5} />
      </svg>
      <div className="mt-1 flex flex-wrap gap-x-4 font-mono text-[10px]">
        <span className="flex items-center gap-1.5"><span className="inline-block h-0.5 w-4" style={{ background: TRANSPORTS.NDR.color }} />{TRANSPORTS.NDR.label}</span>
        <span className="flex items-center gap-1.5"><span className="inline-block h-0.5 w-4" style={{ background: TRANSPORTS.RoCE.color }} />{TRANSPORTS.RoCE.label}</span>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 font-mono text-xs">
        <div>
          <span className="text-muted-foreground">NDR time </span>
          <span className="text-foreground whitespace-nowrap">{fmtT(m.ndr)}</span>
        </div>
        <div>
          <span className="text-muted-foreground">RoCE time </span>
          <span className="text-foreground whitespace-nowrap">{fmtT(m.roce)}</span>
        </div>
        <div>
          <span className="text-muted-foreground">gap </span>
          <span className="text-foreground whitespace-nowrap">{m.gap.toFixed(2)}×</span>
        </div>
        <div>
          <span className="text-muted-foreground">alpha share of NDR time </span>
          <span className="whitespace-nowrap" style={{ color: m.alphaShareNdr > 50 ? '#d4a24e' : '#7c86ff' }}>
            {m.alphaShareNdr.toFixed(0)}%
          </span>
        </div>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        {m.alphaShareNdr > 60
          ? `Alpha-dominated: ${m.alphaShareNdr.toFixed(0)}% of the time is startup. This is the control-message regime — the 4 KB gap of 3.4× is almost all latency, and doubling the link rate would move nothing. Measured reality is worse still: the red line is the real NCCL floor, 10× above the model.`
          : bytes > m.nstar * 100
            ? 'Beta-dominated: the 350 MB gradient shard lives here — a 4× transport gap that is almost all sustained rate. Latency protocols buy nothing; only bandwidth moves the number.'
            : 'Near the crossover the two terms split the bill. The crossover itself — alpha times beta, 75 KB on NDR — is the size where the transfer term stops being a rounding error.'}
      </p>
    </figure>
  )
}

export default AlphaBetaDemo
