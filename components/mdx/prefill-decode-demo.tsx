'use client'

/**
 * PrefillDecodeDemo — the same model is two machines.
 *
 * One knob, context length, moves a transformer through its cost regimes.
 * The reader picks a model class (GPT-2 small, GPT-2 XL, 70B-class), drags
 * context from 512 to 65,536 tokens, and sets concurrency, and the demo
 * prices everything live in FP16:
 *
 *   - the three memory regimes: weights flat, KV cache linear in context
 *     and concurrency, materialized attention scores quadratic — plotted
 *     against an 80 GB accelerator, so the reader watches the KV cache
 *     cross the weight memory (~10K tokens for XL) and one layer's scores
 *     approach device capacity (~40K tokens, the FlashAttention argument).
 *   - attention's share of block arithmetic: 2S²d against 12Sd², crossing
 *     50% exactly at S = 6d (9,600 for XL) — the quadratic is a
 *     long-context phenomenon, not a per-token tax.
 *   - decode economics: bytes streamed per generated token (all weights
 *     plus the whole KV cache, every token) and the bandwidth-ceiling
 *     token rate at the book's 3.2 TB/s reference accelerator.
 *
 * Arithmetic verified against the chapter: KV/token for XL = 307 KB;
 * KV crosses weights at P/(2Ld) ≈ 9,766 for XL; score fill at 25 heads
 * FP16 ≈ 40K tokens for 80 GB; decode intensity ~1.0 FLOP/byte.
 * Models use full multi-head attention (no shared K/V) — the chapter's
 * accounting, and the upper bound serving optimizations reduce.
 *
 * Pure calculation on input events — no animation loop. React + SVG.
 */

import { useMemo, useState } from 'react'

/* ------------------------------------------------------------------ *
 * Model — everything priced in FP16 bytes
 * ------------------------------------------------------------------ */

type ModelSpec = {
  name: string
  params: number // count
  layers: number
  d: number // hidden width
  heads: number
  note: string
}

const MODELS: ModelSpec[] = [
  { name: 'GPT-2 small', params: 117e6, layers: 12, d: 768, heads: 12, note: '12 layers · width 768' },
  { name: 'GPT-2 XL', params: 1.5e9, layers: 48, d: 1600, heads: 25, note: '48 layers · width 1,600' },
  { name: '70B-class', params: 70e9, layers: 80, d: 8192, heads: 64, note: '80 layers · width 8,192' },
]

const ACC_BYTES = 80e9 // one accelerator's memory
const ACC_BW = 3.2e12 // the book's reference bandwidth

type Price = {
  weightBytes: number
  kvPerToken: number // per request
  kvTotal: number // all concurrent requests at full context
  scoreBytes: number // one layer, all heads, materialized
  attnShare: number // of block arithmetic at S
  crossover: number // S* = 6d
  kvCross: number // S where KV (concurrency 1) crosses weights
  bytesPerToken: number // decode, batch 1 at this S
  tokPerSec: number // bandwidth ceiling
  dominant: 'weights' | 'kv cache' | 'scores'
}

function price(m: ModelSpec, S: number, conc: number): Price {
  const weightBytes = m.params * 2
  const kvPerToken = m.layers * 2 * m.d * 2 // bytes, per request
  const kvTotal = kvPerToken * S * conc
  const scoreBytes = m.heads * S * S * 2
  const linMacs = 12 * S * m.d * m.d
  const attnMacs = 2 * S * S * m.d
  const attnShare = attnMacs / (linMacs + attnMacs)
  const bytesPerToken = weightBytes + kvPerToken * S
  const kv = kvTotal
  const dominant =
    scoreBytes >= kv && scoreBytes >= weightBytes ? 'scores' : kv >= weightBytes ? 'kv cache' : 'weights'
  return {
    weightBytes,
    kvPerToken,
    kvTotal,
    scoreBytes,
    attnShare,
    crossover: 6 * m.d,
    kvCross: m.params / (2 * m.layers * m.d),
    bytesPerToken,
    tokPerSec: ACC_BW / bytesPerToken,
    dominant,
  }
}

const fmtBytes = (b: number) => {
  if (b >= 1e12) return `${(b / 1e12).toFixed(2)} TB`
  if (b >= 1e9) return `${(b / 1e9).toFixed(b < 1e10 ? 2 : 1)} GB`
  if (b >= 1e6) return `${(b / 1e6).toFixed(b < 1e7 ? 1 : 0)} MB`
  return `${Math.round(b / 1e3)} KB`
}
const fmtS = (s: number) => (s >= 1024 ? `${(s / 1024).toFixed(s % 1024 === 0 ? 0 : 1)}K` : `${s}`)

const C_VIOLET = '#7c5cff'
const C_AMBER = '#f59e0b'
const C_RED = '#f87171'
const C_GREEN = '#34d399'

export function PrefillDecodeDemo() {
  const [modelIdx, setModelIdx] = useState(1)
  const [logS, setLogS] = useState(11) // 2^11 = 2048
  const [conc, setConc] = useState(1)

  const model = MODELS[modelIdx]
  const S = 2 ** logS
  const p = useMemo(() => price(model, S, conc), [model, S, conc])

  /* ---------------- memory chart geometry (log-log) ---------------- */
  const RW = 640
  const RH = 240
  const padL = 58
  const padB = 34
  const padT = 30
  const padR = 14
  const xMin = 9 // log2 context: 512 .. 65536
  const xMax = 16
  const yMin = 6.5 // log10 bytes: ~3 MB .. 1 TB
  const yMax = 12
  const rx = (l2: number) => padL + ((l2 - xMin) / (xMax - xMin)) * (RW - padL - padR)
  const ry = (bytes: number) =>
    padT + (1 - (Math.log10(bytes) - yMin) / (yMax - yMin)) * (RH - padT - padB)

  const curve = (f: (l2: number) => number) => {
    const pts: string[] = []
    for (let l2 = xMin; l2 <= xMax + 0.001; l2 += 0.25) {
      pts.push(`${rx(l2)},${ry(f(l2))}`)
    }
    return pts.join(' ')
  }

  const wCurve = curve(() => p.weightBytes)
  const kvCurve = curve((l2) => p.kvPerToken * 2 ** l2 * conc)
  const scCurve = curve((l2) => model.heads * (2 ** l2) ** 2 * 2)

  const curX = rx(logS)

  return (
    <div
      style={{
        border: '1px solid var(--border)',
        borderRadius: 14,
        padding: '20px 20px 14px',
        background: 'var(--card, rgba(127,127,127,0.04))',
      }}
    >
      {/* model presets */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
        {MODELS.map((m, i) => (
          <button
            key={m.name}
            onClick={() => setModelIdx(i)}
            style={{
              flex: 1,
              minWidth: 130,
              padding: '8px 10px',
              borderRadius: 9,
              border: `1px solid ${i === modelIdx ? C_VIOLET : 'var(--border)'}`,
              background: i === modelIdx ? 'rgba(124,92,255,0.12)' : 'transparent',
              color: 'var(--foreground)',
              cursor: 'pointer',
              textAlign: 'left',
            }}
          >
            <div style={{ fontSize: 13, fontWeight: 700 }}>{m.name}</div>
            <div style={{ fontSize: 11, opacity: 0.6 }}>{m.note}</div>
          </button>
        ))}
      </div>

      {/* sliders */}
      <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap', marginBottom: 14 }}>
        <label style={{ flex: 2, minWidth: 200, fontSize: 12.5, opacity: 0.95 }}>
          <span style={{ opacity: 0.75 }}>
            context length · <strong>{fmtS(S)} tokens</strong>
          </span>
          <input
            type="range"
            min={xMin}
            max={xMax}
            step={1}
            value={logS}
            onChange={(e) => setLogS(Number(e.target.value))}
            style={{ width: '100%', accentColor: C_VIOLET }}
            aria-label="context length"
          />
        </label>
        <label style={{ flex: 1, minWidth: 150, fontSize: 12.5, opacity: 0.95 }}>
          <span style={{ opacity: 0.75 }}>
            concurrent requests · <strong>{conc}</strong>
          </span>
          <input
            type="range"
            min={1}
            max={64}
            step={1}
            value={conc}
            onChange={(e) => setConc(Number(e.target.value))}
            style={{ width: '100%', accentColor: C_AMBER }}
            aria-label="concurrent requests"
          />
        </label>
      </div>

      {/* memory regimes */}
      <div style={{ fontSize: 12.5, opacity: 0.7, marginBottom: 2 }}>
        three growth rates, one knob — resident bytes vs context, against an 80 GB accelerator
      </div>
      <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', fontSize: 11, marginBottom: 2, opacity: 0.9 }}>
        {[
          [C_VIOLET, 'weights · flat'],
          [C_AMBER, `KV cache · linear · ×${conc}`],
          [C_RED, 'scores · quadratic · refused'],
        ].map(([color, label]) => (
          <span key={label as string} style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <span style={{ width: 14, height: 3, background: color as string, borderRadius: 2, display: 'inline-block' }} />
            <span style={{ opacity: 0.8 }}>{label}</span>
          </span>
        ))}
      </div>
      <svg
        viewBox={`0 0 ${RW} ${RH}`}
        width="100%"
        role="img"
        aria-label="Memory regimes: flat weights, linear KV cache, quadratic attention scores"
      >
        {/* gridlines */}
        {[1e7, 1e8, 1e9, 1e10, 1e11, 1e12].map((b) => (
          <g key={b}>
            <line x1={padL} y1={ry(b)} x2={RW - padR} y2={ry(b)} stroke="var(--foreground)" opacity={0.08} />
            <text x={padL - 6} y={ry(b) + 3.5} fontSize={9.5} fill="var(--foreground)" opacity={0.55} textAnchor="end">
              {fmtBytes(b)}
            </text>
          </g>
        ))}
        {[9, 10, 11, 12, 13, 14, 15, 16].map((l2) => (
          <text key={l2} x={rx(l2)} y={RH - padB + 16} fontSize={9.5} fill="var(--foreground)" opacity={0.55} textAnchor="middle">
            {fmtS(2 ** l2)}
          </text>
        ))}
        <text x={(padL + RW - padR) / 2} y={RH - 4} fontSize={10} fill="var(--foreground)" opacity={0.6} textAnchor="middle">
          context length (log)
        </text>
        <text x={padL + 4} y={padT - 20} fontSize={10} fill="var(--foreground)" opacity={0.6}>
          bytes resident (log)
        </text>

        {/* device capacity line */}
        <line x1={padL} y1={ry(ACC_BYTES)} x2={RW - padR} y2={ry(ACC_BYTES)} stroke={C_RED} strokeWidth={1.2} strokeDasharray="5 4" opacity={0.6} />
        <text x={padL + 6} y={ry(ACC_BYTES) - 5} fontSize={10} fill={C_RED} fontWeight={700} textAnchor="start">
          80 GB accelerator
        </text>

        {/* curves */}
        <polyline points={scCurve} fill="none" stroke={C_RED} strokeWidth={1.8} opacity={0.75} strokeDasharray="1 0" />
        <polyline points={kvCurve} fill="none" stroke={C_AMBER} strokeWidth={2.2} opacity={0.9} />
        <polyline points={wCurve} fill="none" stroke={C_VIOLET} strokeWidth={2.2} opacity={0.9} />

        {/* weights label is the only inline one: the flat line is stable, curves move */}
        <text x={rx(9.15)} y={ry(p.weightBytes) - 7} fontSize={10.5} fill={C_VIOLET} fontWeight={700}>
          weights · flat · {fmtBytes(p.weightBytes)}
        </text>

        {/* current context marker */}
        <line x1={curX} y1={padT} x2={curX} y2={RH - padB} stroke="var(--foreground)" strokeWidth={0.9} strokeDasharray="3 4" opacity={0.35} />
        <circle cx={curX} cy={ry(Math.min(p.kvPerToken * S * conc, 1e12))} r={5.5} fill={C_AMBER} stroke="#fff" strokeWidth={1.3} />
        <circle cx={curX} cy={ry(p.weightBytes)} r={5.5} fill={C_VIOLET} stroke="#fff" strokeWidth={1.3} />
      </svg>

      {/* arithmetic share */}
      <div style={{ fontSize: 12.5, opacity: 0.7, margin: '12px 0 6px' }}>
        attention&rsquo;s share of block arithmetic — {(p.attnShare * 100).toFixed(1)}% at {fmtS(S)} tokens
        · crossover S = 6× width = <strong>{fmtS(p.crossover)}</strong>
      </div>
      <div style={{ display: 'flex', height: 30, borderRadius: 8, overflow: 'hidden', marginBottom: 4 }}>
        <div style={{ flex: Math.max(1 - p.attnShare, 0.02), background: C_GREEN, opacity: 0.75, display: 'flex', alignItems: 'center', padding: '0 10px', overflow: 'hidden' }}>
          {1 - p.attnShare > 0.15 && (
            <span style={{ fontSize: 11.5, fontWeight: 700, color: '#052e22', whiteSpace: 'nowrap' }}>
              {1 - p.attnShare > 0.32 ? `the boring GEMMs · ` : ''}{(100 - p.attnShare * 100).toFixed(1)}%
            </span>
          )}
        </div>
        <div style={{ flex: Math.max(p.attnShare, 0.02), background: C_RED, opacity: 0.8, display: 'flex', alignItems: 'center', justifyContent: 'flex-end', padding: '0 10px', overflow: 'hidden' }}>
          {p.attnShare > 0.15 && (
            <span style={{ fontSize: 11.5, fontWeight: 700, color: '#450a0a', whiteSpace: 'nowrap' }}>
              {p.attnShare > 0.32 ? `attention · ` : ''}{(p.attnShare * 100).toFixed(1)}%
            </span>
          )}
        </div>
      </div>
      <div style={{ fontSize: 12, opacity: 0.66, marginBottom: 12, fontStyle: 'italic' }}>
        {S < p.crossover
          ? `below the crossover the quadratic is a rounding error — attention arithmetic owns nothing yet`
          : S < p.crossover * 4
            ? `past the crossover the quadratic owns the block — doubling context quadruples the score work`
            : `deep in the quadratic regime — the linear layers are now the rounding error`}
      </div>

      {/* decode readouts */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
          gap: 10,
          marginBottom: 6,
        }}
      >
        {[
          ['KV cache per token', fmtBytes(p.kvPerToken), 'per request · before sharing tricks'],
          ['decode streams', fmtBytes(p.bytesPerToken), 'weights + KV, every single token'],
          ['bandwidth ceiling', `${p.tokPerSec >= 100 ? Math.round(p.tokPerSec) : p.tokPerSec.toFixed(1)} tok/s`, 'at 3.2 TB/s · batch 1 · an upper bound'],
          ['largest resident', p.dominant, `at ${fmtS(S)} tokens · ×${conc} requests`],
        ].map(([label, big, small]) => (
          <div key={label} style={{ border: '1px solid var(--border)', borderRadius: 10, padding: '9px 12px' }}>
            <div style={{ fontSize: 11, opacity: 0.65 }}>{label}</div>
            <div style={{ fontSize: 17, fontWeight: 800, fontVariantNumeric: 'tabular-nums' }}>{big}</div>
            <div style={{ fontSize: 11, opacity: 0.6, lineHeight: 1.35 }}>{small}</div>
          </div>
        ))}
      </div>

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
        <strong>One model, two machines, three memory regimes.</strong> Prefill runs the prompt as weight-reusing
        matrix products, compute-bound like training. Decode emits one token per step and rereads{' '}
        <em>everything</em> — all {fmtBytes(p.weightBytes)} of weights plus the whole cache — at about 1 FLOP per
        byte, so the serving bill is bandwidth, full stop. Now drag the context right. The violet weights never
        move. The amber cache climbs linearly and crosses them near {`${fmtS(Math.round(p.kvCross / 512) * 512)} tokens for one request`}{' '}— and the concurrency slider multiplies it directly, because every user&rsquo;s context is
        private memory. The red curve is why FlashAttention exists: materialize one layer&rsquo;s scores and you
        fill the accelerator around 40K tokens, so tiled kernels pay the quadratic arithmetic but refuse the
        quadratic storage. The knob the user controls — the prompt — decides which machine they are renting.
      </div>

      <p style={{ fontSize: 12.5, opacity: 0.62, margin: '12px 2px 2px', lineHeight: 1.5, textAlign: 'center' }}>
        FP16 throughout, full multi-head attention with no shared keys or values — the chapter&rsquo;s accounting,
        and the upper bound that serving optimizations (grouped-query attention, paged allocation) reduce. The
        70B-class shape is a stand-in for the Llama-70B generation. Token rate is the bandwidth ceiling at the
        book&rsquo;s reference accelerator; real serving stacks land well below it.
      </p>
    </div>
  )
}
