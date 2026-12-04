'use client'

/**
 * CheckpointIntervalDemo — the checkpoint is the workload.
 *
 * The save-interval decision made explicit. A resumable checkpoint is
 * 14 bytes per parameter (FP16 weights + FP32 master + two FP32 Adam
 * moments): 2,450 GB per save at 175B. The two-phase design pauses only
 * for the local NVMe write — 0.34 s for each node's 9.6 GB shard across
 * a 28 GB/s RAID-0 stripe — while the durable copy overlaps training.
 *
 * Cost model per unit wall-clock:
 *   pause cost  = T_pause / interval
 *   loss cost   = (interval / 2) / MTBF_fleet    (fleet: 50,000 h / 2,048 GPUs)
 *   optimum     = sqrt(2 · T_pause · MTBF)  — about 4 minutes at 175B
 *
 * Anchors: 10-min interval at 175B → 4,320 saves ≈ 10.6 PB per 30 days,
 * ~1,770x the epoch's 6 TB read volume. The corpus is the small end.
 *
 * Pure calculation on input events — no animation loop. React + SVG.
 */

import { useMemo, useState } from 'react'

const NODES = 256
const STRIPE_BW = 28e9 // RAID-0 x4 NVMe per node
const GPUS = 2048
const MTTF_DEVICE_H = 50000
const MTBF_S = (MTTF_DEVICE_H / GPUS) * 3600
const EPOCH_READS_TB = 6

export function CheckpointIntervalDemo() {
  const [intervalMin, setIntervalMin] = useState(10)
  const [logP, setLogP] = useState(Math.log10(175)) // billions of params
  const paramsB = Math.pow(10, logP)

  const m = useMemo(() => {
    const saveBytes = 14 * paramsB * 1e9
    const shardBytes = saveBytes / NODES
    const tPause = shardBytes / STRIPE_BW
    const intervalS = intervalMin * 60
    const pauseCost = tPause / intervalS
    const lossCost = intervalS / 2 / MTBF_S
    const total = pauseCost + lossCost
    const optimumS = Math.sqrt(2 * tPause * MTBF_S)
    const saves = (30 * 24 * 60) / intervalMin
    const trafficPB = (saves * saveBytes) / 1e15
    const ratio = trafficPB * 1e15 / (EPOCH_READS_TB * 1e12)
    return { saveBytes, tPause, pauseCost, lossCost, total, optimumS, saves, trafficPB, ratio }
  }, [intervalMin, paramsB])

  // cost curves vs interval
  const W = 640
  const H = 180
  const padL = 46
  const padB = 26
  const iMin = 1
  const iMax = 60
  const lx = (min: number) => padL + ((Math.log10(min) - Math.log10(iMin)) / (Math.log10(iMax) - Math.log10(iMin))) * (W - padL - 16)
  const costs = (min: number) => {
    const intervalS = min * 60
    const p = m.tPause / intervalS
    const l = intervalS / 2 / MTBF_S
    return { p, l, t: p + l }
  }
  const yMaxPct = 2.4
  const ly = (frac: number) => H - padB - (Math.min(frac * 100, yMaxPct) / yMaxPct) * (H - padB - 12)
  const curve = (f: (c: { p: number; l: number; t: number }) => number) => {
    const pts: string[] = []
    for (let i = 0; i <= 120; i++) {
      const min = Math.pow(10, Math.log10(iMin) + (i / 120) * (Math.log10(iMax) - Math.log10(iMin)))
      pts.push(`${i === 0 ? 'M' : 'L'}${lx(min).toFixed(1)},${ly(f(costs(min))).toFixed(1)}`)
    }
    return pts.join(' ')
  }

  return (
    <figure className="my-6 rounded-xl border border-border bg-card/40 p-4 sm:p-5">
      <figcaption className="mb-3 text-sm text-muted-foreground">
        The save interval is an optimization, not a default: pause cost falls with longer intervals while expected lost work rises, and the fleet failure rate — not convenience — sets the optimum. Meanwhile the traffic readout explains the petabytes.
      </figcaption>

      <div className="mb-3 flex flex-wrap gap-x-5 gap-y-2">
        <label className="flex items-center gap-2 text-xs text-muted-foreground">
          checkpoint interval
          <input type="range" min={1} max={60} step={1} value={intervalMin}
            onChange={(e) => setIntervalMin(Number(e.target.value))}
            className="w-28 accent-foreground" aria-label="checkpoint interval in minutes" />
          <span className="font-mono text-foreground whitespace-nowrap">{intervalMin} min</span>
        </label>
        <label className="flex items-center gap-2 text-xs text-muted-foreground">
          model size
          <input type="range" min={Math.log10(7)} max={3} step={0.01} value={logP}
            onChange={(e) => setLogP(Number(e.target.value))}
            className="w-28 accent-foreground" aria-label="model size in billions of parameters, log scale" />
          <span className="font-mono text-foreground whitespace-nowrap">{paramsB >= 100 ? `${paramsB.toFixed(0)}B` : `${paramsB.toFixed(1)}B`} params</span>
        </label>
      </div>

      <svg viewBox={`0 0 ${W} ${H}`} width="100%" className="block" role="img"
        aria-label={`at ${intervalMin} minutes: total overhead ${(m.total * 100).toFixed(2)} percent, optimum ${(m.optimumS / 60).toFixed(1)} minutes`}>
        <line x1={padL} y1={H - padB} x2={W - 16} y2={H - padB} stroke="var(--foreground)" strokeWidth={1} opacity={0.3} />
        <line x1={padL} y1={8} x2={padL} y2={H - padB} stroke="var(--foreground)" strokeWidth={1} opacity={0.3} />
        {[1, 5, 10, 30, 60].map((min) => (
          <text key={min} x={lx(min)} y={H - padB + 13} fontSize={8.5} textAnchor="middle" fill="var(--foreground)" opacity={0.55} fontFamily="var(--font-mono), monospace">
            {min}m
          </text>
        ))}
        {[0.5, 1.0, 2.0].map((pct) => (
          <text key={pct} x={padL - 5} y={ly(pct / 100) + 3} fontSize={8.5} textAnchor="end" fill="var(--foreground)" opacity={0.55} fontFamily="var(--font-mono), monospace">
            {pct}%
          </text>
        ))}
        {/* optimum marker */}
        <line x1={lx(m.optimumS / 60)} y1={8} x2={lx(m.optimumS / 60)} y2={H - padB} stroke="#dc2626" strokeWidth={0.8} strokeDasharray="3 3" opacity={0.6} />
        <text x={lx(m.optimumS / 60)} y={16} fontSize={8.5} textAnchor="middle" fill="#dc2626" fontFamily="var(--font-mono), monospace">
          optimum {(m.optimumS / 60).toFixed(1)}m
        </text>
        {/* curves */}
        <path d={curve((c) => c.p)} fill="none" stroke="#d4a24e" strokeWidth={1.8} opacity={0.85} />
        <path d={curve((c) => c.l)} fill="none" stroke="#7c86ff" strokeWidth={1.8} opacity={0.85} />
        <path d={curve((c) => c.t)} fill="none" stroke="var(--foreground)" strokeWidth={2.8} />
        {/* operating point */}
        <circle cx={lx(intervalMin)} cy={ly(m.total)} r={5.5} fill="var(--foreground)" stroke="var(--background)" strokeWidth={1.5} />
      </svg>
      <div className="mt-1 flex flex-wrap gap-x-4 font-mono text-[10px]">
        <span className="flex items-center gap-1.5"><span className="inline-block h-0.5 w-4" style={{ background: 'var(--foreground)' }} />total overhead</span>
        <span className="flex items-center gap-1.5"><span className="inline-block h-0.5 w-4" style={{ background: '#d4a24e' }} />pause cost</span>
        <span className="flex items-center gap-1.5"><span className="inline-block h-0.5 w-4" style={{ background: '#7c86ff' }} />expected lost work</span>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 font-mono text-xs">
        <div>
          <span className="text-muted-foreground">save size </span>
          <span className="text-foreground whitespace-nowrap">{(m.saveBytes / 1e12).toFixed(2)} TB</span>
        </div>
        <div>
          <span className="text-muted-foreground">pause per checkpoint </span>
          <span className="text-foreground whitespace-nowrap">{m.tPause.toFixed(2)} s</span>
        </div>
        <div>
          <span className="text-muted-foreground">write traffic / 30 days </span>
          <span className="text-foreground whitespace-nowrap">{m.trafficPB >= 1 ? `${m.trafficPB.toFixed(1)} PB` : `${(m.trafficPB * 1000).toFixed(0)} TB`}</span>
        </div>
        <div>
          <span className="text-muted-foreground">writes vs epoch reads </span>
          <span className="text-foreground whitespace-nowrap">{m.ratio >= 100 ? `${(m.ratio / 1000).toFixed(1)}k×` : `${m.ratio.toFixed(0)}×`}</span>
        </div>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        {Math.abs(intervalMin - 10) < 1 && Math.abs(paramsB - 175) < 20
          ? 'The book’s configuration: 2,450 GB a save, 10.6 PB a month — 1.8 thousand times the epoch’s reads. The corpus is the small end of the story. And note the interval: ten minutes sits right of the 4-minute optimum, a deliberate conservative choice — checkpoints also serve rollback and evaluation, not just crash recovery.'
          : intervalMin < m.optimumS / 60
            ? 'Left of the optimum: pauses dominate. The write traffic grows with every minute you shave off — reliability theater at petabyte prices.'
            : intervalMin > m.optimumS / 60 + 2
              ? 'Right of the optimum: expected lost work dominates. At a fleet failure every day or so, each crash now costs hours of fleet-time — and 2,048 GPUs make every hour expensive.'
              : 'Near the optimum the two costs balance. The deeper lesson: the fleet failure rate sets the save cadence — reliability physics deciding a storage decision.'}
      </p>
    </figure>
  )
}

export default CheckpointIntervalDemo
