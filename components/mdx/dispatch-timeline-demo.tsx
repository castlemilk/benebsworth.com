'use client'

/**
 * DispatchTimelineDemo — the silicon waits on Python.
 *
 * The dispatch overhead law made tangible: every operation costs the host
 * a fixed launch overhead (10 us Python dispatch + 5 us driver = 15 us),
 * and every operation costs the device its kernel time. The step is
 * host-bound when R = host/device exceeds 1, and the overhead share
 * R/(1+R) is the fraction of the sequence the feeding consumes.
 *
 * Three presets spanning the law's regime space:
 *   - elementwise chain: 24 small kernels (the LayerNorm+dropout+activation
 *     class) — adjustable kernel time 0.5-100 us, sweeping the overhead
 *     share from ~97% down toward ~13% (the large-kernel regime where
 *     dispatch rounds to noise)
 *   - GPT-2 XL decode step: 576 launches, 900 us device time — eager host
 *     time 8,640 us, the essay's 10x hook
 *   - training step: 60 GEMM-class kernels at 100 us — the other end,
 *     where capture buys almost nothing because the device was already fed
 *
 * Mode toggle eager/captured: capture launches the sequence as a unit
 * (one 15 us graph launch, device executes contiguously). Arithmetic
 * verified against the chapter: 5x1us eager = 75 us host / ~93% idle;
 * fused total ~20 us; decode idle ~90%; large-kernel share ~13%.
 *
 * Pure calculation on input events — no animation loop. React + SVG.
 */

import { useMemo, useState } from 'react'

const HOST_PER_OP = 15 // us: 10 Python dispatch + 5 driver

type Preset = {
  key: string
  name: string
  ops: number
  kernelUs: number | 'slider'
  note: string
}

const PRESETS: Preset[] = [
  { key: 'chain', name: 'elementwise chain', ops: 24, kernelUs: 'slider', note: '24 small kernels — norm, dropout, activation class' },
  { key: 'decode', name: 'GPT-2 XL decode step', ops: 576, kernelUs: 900 / 576, note: '576 launches · 900 us of device work' },
  { key: 'training', name: 'training step (GEMM-heavy)', ops: 60, kernelUs: 100, note: '60 large kernels at 100 us each' },
]

type Price = {
  hostUs: number
  deviceUs: number
  stepUs: number
  idleShare: number
  overheadShare: number
  R: number
}

function price(ops: number, kernelUs: number, captured: boolean): Price {
  if (captured) {
    const hostUs = HOST_PER_OP
    const deviceUs = ops * kernelUs
    const stepUs = hostUs + deviceUs
    return {
      hostUs,
      deviceUs,
      stepUs,
      idleShare: 0,
      overheadShare: hostUs / stepUs,
      R: hostUs / deviceUs,
    }
  }
  const hostUs = ops * HOST_PER_OP
  const deviceUs = ops * kernelUs
  // host issues serially; device runs each kernel when it lands.
  // step length is the host stream plus the final kernel tail.
  const stepUs = Math.max(hostUs, deviceUs) + kernelUs
  const busyInStep = deviceUs
  return {
    hostUs,
    deviceUs,
    stepUs,
    idleShare: 1 - busyInStep / stepUs,
    overheadShare: hostUs / (hostUs + deviceUs),
    R: hostUs / deviceUs,
  }
}

const fmtUs = (us: number) =>
  us >= 1000 ? `${+(us / 1000).toPrecision(2)} ms` : `${+us.toPrecision(2)} µs`
const fmtPct = (f: number) => `${+(f * 100).toPrecision(2)}%`

export function DispatchTimelineDemo() {
  const [presetKey, setPresetKey] = useState('chain')
  const [captured, setCaptured] = useState(false)
  const [chainKernelUs, setChainKernelUs] = useState(1)

  const preset = PRESETS.find((p) => p.key === presetKey) ?? PRESETS[0]
  const kernelUs = preset.kernelUs === 'slider' ? chainKernelUs : preset.kernelUs

  const p = useMemo(() => price(preset.ops, kernelUs, captured), [preset.ops, kernelUs, captured])
  const eager = useMemo(() => price(preset.ops, kernelUs, false), [preset.ops, kernelUs])
  const capt = useMemo(() => price(preset.ops, kernelUs, true), [preset.ops, kernelUs])
  const speedup = eager.stepUs / capt.stepUs

  // timeline geometry — proportional lane rendering
  const W = 640
  const H = 120
  const laneY = { host: 30, device: 76 }
  const laneH = 24
  const scale = (W - 40) / p.stepUs
  const tx = (us: number) => 38 + us * scale

  // build lane blocks: host launches, device executions
  const blocks = useMemo(() => {
    const hostBlocks: { x: number; w: number }[] = []
    const deviceBlocks: { x: number; w: number }[] = []
    if (captured) {
      hostBlocks.push({ x: 0, w: HOST_PER_OP })
      deviceBlocks.push({ x: HOST_PER_OP, w: p.deviceUs })
    } else {
      let hostT = 0
      for (let i = 0; i < preset.ops; i++) {
        hostBlocks.push({ x: hostT, w: HOST_PER_OP })
        const start = hostT + HOST_PER_OP
        deviceBlocks.push({ x: start, w: kernelUs })
        hostT += HOST_PER_OP
      }
    }
    return { hostBlocks, deviceBlocks }
  }, [captured, preset.ops, kernelUs, p.deviceUs])

  const maxDeviceBlocks = 400 // cap rendered rects; widths are proportional regardless

  return (
    <figure className="my-6 rounded-xl border border-border bg-card/40 p-4 sm:p-5">
      <figcaption className="mb-3 text-sm text-muted-foreground">
        The dispatch law, live: host time feeding the accelerator against device time executing. Toggle capture to launch the sequence as a unit.
      </figcaption>

      {/* controls */}
      <div className="mb-4 flex flex-wrap items-center gap-x-5 gap-y-3">
        <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="workload preset">
          {PRESETS.map((pr) => (
            <button
              key={pr.key}
              role="radio"
              aria-checked={presetKey === pr.key}
              onClick={() => setPresetKey(pr.key)}
              className={`rounded-full border px-3 py-1 text-xs transition-colors ${
                presetKey === pr.key
                  ? 'border-foreground bg-foreground text-background'
                  : 'border-border text-muted-foreground hover:border-foreground/50'
              }`}
            >
              {pr.name}
            </button>
          ))}
        </div>
        <button
          role="switch"
          aria-checked={captured}
          onClick={() => setCaptured(!captured)}
          className={`rounded-full border px-3 py-1 text-xs transition-colors ${
            captured
              ? 'border-emerald-600 bg-emerald-600/15 text-emerald-700 dark:text-emerald-400'
              : 'border-border text-muted-foreground hover:border-foreground/50'
          }`}
        >
          {captured ? 'captured — launched as a unit' : 'eager — one launch per op'}
        </button>
      </div>
      {preset.kernelUs === 'slider' && (
        <label className="mb-4 flex items-center gap-3 text-xs text-muted-foreground">
          <span className="whitespace-nowrap">kernel time</span>
          <input
            type="range"
            min={0.5}
            max={100}
            step={0.5}
            value={chainKernelUs}
            onChange={(e) => setChainKernelUs(Number(e.target.value))}
            className="w-44 accent-foreground"
            aria-label="kernel device time in microseconds"
          />
          <span className="font-mono text-foreground">{fmtUs(chainKernelUs)}</span>
          <span className="hidden sm:inline">— drag toward 100 µs to watch the overhead share dissolve</span>
        </label>
      )}

      {/* timeline */}
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" className="block" role="img"
        aria-label={`timeline: host issues ${preset.ops} operations, device idle ${fmtPct(p.idleShare)}`}>
        {/* lane labels */}
        <text x={3} y={laneY.host + laneH / 2 + 4} fontSize={10} fill="var(--foreground)" opacity={0.55} fontFamily="var(--font-mono), monospace">host</text>
        <text x={3} y={laneY.device + laneH / 2 + 4} fontSize={10} fill="var(--foreground)" opacity={0.55} fontFamily="var(--font-mono), monospace">dev</text>
        {/* lane backgrounds — the full step length, so idle is visible as empty lane */}
        <rect x={tx(0)} y={laneY.host} width={Math.max(1, tx(p.stepUs) - tx(0))} height={laneH} fill="var(--foreground)" opacity={0.04} rx={2} />
        <rect x={tx(0)} y={laneY.device} width={Math.max(1, tx(p.stepUs) - tx(0))} height={laneH} fill="var(--foreground)" opacity={0.04} rx={2} />
        {/* host launch blocks */}
        {blocks.hostBlocks.slice(0, maxDeviceBlocks).map((b, i) => (
          <rect key={`h${i}`} x={tx(b.x)} y={laneY.host} width={Math.max(0.5, b.w * scale - 0.4)} height={laneH}
            fill="var(--chart-4)" opacity={0.85} rx={1} />
        ))}
        {/* device execution blocks */}
        {blocks.deviceBlocks.slice(0, maxDeviceBlocks).map((b, i) => (
          <rect key={`d${i}`} x={tx(b.x)} y={laneY.device} width={Math.max(0.5, b.w * scale - 0.3)} height={laneH}
            fill="var(--chart-1)" opacity={0.9} rx={1} />
        ))}
        {/* step end marker */}
        <line x1={tx(p.stepUs)} y1={laneY.host - 6} x2={tx(p.stepUs)} y2={laneY.device + laneH + 6}
          stroke="var(--foreground)" strokeWidth={1} strokeDasharray="3 3" opacity={0.5} />
        <text x={tx(p.stepUs)} y={laneY.device + laneH + 18} fontSize={10} fill="var(--foreground)" opacity={0.7}
          fontFamily="var(--font-mono), monospace" textAnchor="end">
          step = {fmtUs(p.stepUs)}
        </text>
      </svg>

      {/* step composition — where the step actually goes */}
      <div className="mt-3">
        <div className="flex h-4 w-full overflow-hidden rounded-sm" role="img"
          aria-label={`step composition: ${fmtPct(1 - p.idleShare)} executing, ${fmtPct(p.idleShare)} waiting`}>
          <div style={{ width: `${(1 - p.idleShare) * 100}%` }} className="bg-indigo-500/80" />
          <div style={{ width: `${p.idleShare * 100}%` }} className="bg-foreground/10" />
        </div>
        <div className="mt-1 flex justify-between text-[10px] font-mono text-muted-foreground">
          <span>device executing {fmtPct(1 - p.idleShare)}</span>
          <span>device waiting {fmtPct(p.idleShare)}</span>
        </div>
      </div>

      {/* readouts */}
      <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 font-mono text-xs sm:grid-cols-2">
        <div>
          <span className="text-muted-foreground">host busy </span>
          <span className="text-foreground whitespace-nowrap">{fmtUs(p.hostUs)}</span>
        </div>
        <div>
          <span className="text-muted-foreground">device busy </span>
          <span className="text-foreground whitespace-nowrap">{fmtUs(p.deviceUs)}</span>
        </div>
        <div>
          <span className="text-muted-foreground">device idle </span>
          <span className={p.idleShare > 0.5 ? 'font-semibold text-red-600 dark:text-red-400' : 'text-foreground'}>
            {fmtPct(p.idleShare)}
          </span>
        </div>
        <div>
          <span className="text-muted-foreground">capture speedup </span>
          <span className={speedup > 1.5 ? 'font-semibold text-emerald-700 dark:text-emerald-400' : 'text-foreground'}>
            {speedup > 1.05 ? `${+speedup.toPrecision(2)}×` : '≈ none'}
          </span>
        </div>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        {preset.note}. R = host/device = {p.R >= 10 ? Math.round(p.R) : +p.R.toPrecision(2)}
        {p.R > 1 ? ' — above 1, the accelerator waits on the host' : ' — below 1, the device is the bottleneck as it should be'}.
      </p>
    </figure>
  )
}

export default DispatchTimelineDemo
