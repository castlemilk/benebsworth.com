import type { ControlSpec, EffectModule, Params } from '@/lib/lab/types'

/**
 * Buffon's Needle — Monte Carlo estimation of π.
 *
 * LEFT (~64%): ruled plank lines spaced by t, with tossed needles of length
 * ℓ = ratio · t (ℓ ≤ t). Needles that cross a plank line glow coral-orange;
 * needles that miss sit in cool indigo. A fixed ring buffer keeps the latest
 * 240 needles drawn while exact total counts N and hits H accumulate up to
 * 50,000 before a clean cycle reset.
 *
 * RIGHT (~36%): live convergence trace of π̂ = 2ℓN / (tH) approaching the
 * dashed π reference line, with an optional ±1σ theoretical error envelope
 * and a compact HUD showing N, H, π̂ and |π̂ − π|.
 */

export const controls: ControlSpec[] = [
  { key: 'ratio', label: 'Length / spacing ℓ/t', type: 'range', min: 0.25, max: 1.0, step: 0.05 },
  { key: 'lines', label: 'Plank lines', type: 'range', min: 4, max: 10, step: 1 },
  { key: 'dropRate', label: 'Needles / frame', type: 'range', min: 1, max: 25, step: 1 },
  { key: 'showError', label: 'Show error band', type: 'toggle' },
]

export const defaults: Params = {
  ratio: 0.8,
  lines: 6,
  dropRate: 6,
  showError: true,
}

const MAX_DRAWN = 240
const MAX_TOTAL = 50_000
const TRACE_CAP = 180
const HIT_COLOR = '#ff7a59'
const MISS_COLOR = '#6366f1'
const REF_COLOR = '#00b4d8'

/**
 * Returns true if a needle centred at `yCenter` with angle `angleRad`
 * (measured from the horizontal plank lines) and half-length `halfLen`
 * intersects or touches any parallel line at integer multiples of `spacing`.
 */
export function needleCrosses(
  yCenter: number,
  angleRad: number,
  halfLen: number,
  spacing: number,
): boolean {
  if (!(spacing > 0) || halfLen < 0) return false
  const rem = ((yCenter % spacing) + spacing) % spacing
  const distToLine = rem < spacing - rem ? rem : spacing - rem
  const reach = halfLen * Math.abs(Math.sin(angleRad))
  return reach >= distToLine
}

/**
 * Computes Buffon's Monte Carlo estimator π̂ = 2 · (ℓ/t) · N / H.
 * Returns NaN when hits, total, or ratio are non-positive.
 */
export function estimatePi(ratio: number, total: number, hits: number): number {
  if (!(ratio > 0) || !(total > 0) || !(hits > 0)) return Number.NaN
  return (2 * ratio * total) / hits
}

export const BuffonNeedle: EffectModule = {
  controls,
  defaults,
  createRenderer(ctx, dims, theme = { bg: '#0a0a0c', fg: '#ececf0' }) {
    const { w, h } = dims

    // Layout: ~64% plank board on the left, ~36% convergence trace on the right.
    const compact = w < 440
    const pad = compact ? 10 : 14
    const gap = compact ? 10 : 16
    const boardW = Math.max(40, Math.floor((w - pad * 2 - gap) * 0.64))
    const rightX = pad + boardW + gap
    const rightW = Math.max(40, w - rightX - pad)

    const hudH = compact ? 42 : 46
    const board = { x: pad, y: pad, w: boardW, h: Math.max(40, h - pad * 2) }
    const plotTop = pad + hudH + 14
    const plotBot = h - pad - 18
    const plot = {
      x: rightX,
      y: plotTop,
      w: rightW,
      h: Math.max(36, plotBot - plotTop),
    }

    // Ring buffer of drawn needles (zero per-frame allocations)
    const nx1 = new Float32Array(MAX_DRAWN)
    const ny1 = new Float32Array(MAX_DRAWN)
    const nx2 = new Float32Array(MAX_DRAWN)
    const ny2 = new Float32Array(MAX_DRAWN)
    const nhit = new Uint8Array(MAX_DRAWN)
    let ringHead = 0
    let ringCount = 0

    // Convergence trace buffer (decimated cleanly when full so the entire run stays visible)
    const traceN = new Float32Array(TRACE_CAP)
    const tracePi = new Float32Array(TRACE_CAP)
    let traceLen = 0
    let sampleStride = 1
    let nextSampleN = 1

    let total = 0
    let hits = 0
    let lastKey = ''

    function reset() {
      ringHead = 0
      ringCount = 0
      traceLen = 0
      sampleStride = 1
      nextSampleN = 1
      total = 0
      hits = 0
    }

    function pushTrace(nVal: number, piVal: number) {
      if (traceLen >= TRACE_CAP) {
        // Compress in-place by keeping every second point so the full history stays plotted.
        let write = 0
        for (let i = 0; i < traceLen; i += 2) {
          traceN[write] = traceN[i]
          tracePi[write] = tracePi[i]
          write++
        }
        traceLen = write
        sampleStride *= 2
      }
      traceN[traceLen] = nVal
      tracePi[traceLen] = piVal
      traceLen++
    }

    return {
      step(_t, p) {
        const ratio = Math.max(0.25, Math.min(1.0, (p.ratio as number) || 0.8))
        const lines = Math.max(4, Math.min(10, Math.round((p.lines as number) || 6)))
        const dropRate = Math.max(1, Math.min(25, Math.round((p.dropRate as number) || 6)))
        const showError = Boolean(p.showError)

        const key = `${ratio.toFixed(2)}|${lines}|${w}|${h}`
        if (key !== lastKey) {
          reset()
          lastKey = key
        }

        if (w < 120 || h < 80) {
          ctx.fillStyle = theme.bg
          ctx.fillRect(0, 0, w, h)
          return
        }

        // Graceful cycle reset once exact accumulation reaches 50,000 needles.
        if (total >= MAX_TOTAL) reset()

        const spacing = board.h / lines
        const len = ratio * spacing
        const halfLen = len * 0.5
        const marginX = Math.min(halfLen + 4, board.w * 0.18)
        const spanX = Math.max(1, board.w - marginX * 2)

        // Drop `dropRate` needles with uniform (y, θ) so π̂ is strictly unbiased.
        for (let k = 0; k < dropRate; k++) {
          if (total >= MAX_TOTAL) break
          const yLocal = Math.random() * board.h
          const xCenter = board.x + marginX + Math.random() * spanX
          const yCenter = board.y + yLocal
          const angle = Math.random() * Math.PI
          const hit = needleCrosses(yLocal, angle, halfLen, spacing)

          const dx = Math.cos(angle) * halfLen
          const dy = Math.sin(angle) * halfLen
          nx1[ringHead] = xCenter - dx
          ny1[ringHead] = yCenter - dy
          nx2[ringHead] = xCenter + dx
          ny2[ringHead] = yCenter + dy
          nhit[ringHead] = hit ? 1 : 0
          ringHead = (ringHead + 1) % MAX_DRAWN
          if (ringCount < MAX_DRAWN) ringCount++

          total++
          if (hit) hits++

          if (hits > 0 && total >= nextSampleN) {
            pushTrace(total, estimatePi(ratio, total, hits))
            nextSampleN = total + sampleStride
          }
        }

        // ── Background ────────────────────────────────────────────────────
        ctx.fillStyle = theme.bg
        ctx.fillRect(0, 0, w, h)

        // ── Left panel: ruled wooden plank board ──────────────────────────
        ctx.save()
        ctx.beginPath()
        ctx.rect(board.x, board.y, board.w, board.h)
        ctx.clip()

        // Alternating subtle plank bands
        for (let i = 0; i < lines; i++) {
          if (i % 2 === 1) {
            ctx.fillStyle = theme.fg
            ctx.globalAlpha = 0.035
            ctx.fillRect(board.x, board.y + i * spacing, board.w, spacing)
          }
        }

        // Ruled plank seams at y = k · spacing
        ctx.strokeStyle = theme.fg
        ctx.globalAlpha = 0.24
        ctx.lineWidth = 1
        ctx.beginPath()
        for (let i = 1; i < lines; i++) {
          const ly = board.y + i * spacing
          ctx.moveTo(board.x, ly)
          ctx.lineTo(board.x + board.w, ly)
        }
        ctx.stroke()

        // Draw needles from oldest to newest so recent tosses stay crisp
        const oldest = ringCount < MAX_DRAWN ? 0 : ringHead
        ctx.lineCap = 'round'
        for (let age = 0; age < ringCount; age++) {
          const idx = (oldest + age) % MAX_DRAWN
          const frac = (age + 1) / ringCount // 0 -> oldest, 1 -> newest
          const isHit = nhit[idx] === 1
          ctx.strokeStyle = isHit ? HIT_COLOR : MISS_COLOR
          ctx.globalAlpha = 0.24 + 0.72 * frac
          ctx.lineWidth = isHit ? (frac > 0.9 ? 2.1 : 1.5) : 1.25
          ctx.beginPath()
          ctx.moveTo(nx1[idx], ny1[idx])
          ctx.lineTo(nx2[idx], ny2[idx])
          ctx.stroke()
        }
        ctx.restore()

        // Plank board frame
        ctx.strokeStyle = theme.fg
        ctx.globalAlpha = 0.22
        ctx.lineWidth = 1
        ctx.strokeRect(board.x, board.y, board.w, board.h)

        // Small length/spacing scale legend in bottom-left of plank board
        ctx.globalAlpha = 0.75
        ctx.fillStyle = theme.bg
        const legText = `ℓ/t=${ratio.toFixed(2)}`
        ctx.font = '10px monospace'
        const legW = Math.min(board.w - 12, ctx.measureText(legText).width + 30)
        ctx.fillRect(board.x + 6, board.y + board.h - 20, legW, 15)
        ctx.globalAlpha = 0.9
        ctx.strokeStyle = HIT_COLOR
        ctx.lineWidth = 1.6
        ctx.beginPath()
        ctx.moveTo(board.x + 11, board.y + board.h - 12.5)
        ctx.lineTo(board.x + 25, board.y + board.h - 12.5)
        ctx.stroke()
        ctx.fillStyle = theme.fg
        ctx.textAlign = 'left'
        ctx.textBaseline = 'middle'
        ctx.fillText(legText, board.x + 29, board.y + board.h - 12)

        // ── Right panel: HUD readout + live π̂ convergence trace ──────────
        const piEst = estimatePi(ratio, total, hits)
        const hasPi = Number.isFinite(piEst)
        const err = hasPi ? Math.abs(piEst - Math.PI) : Number.NaN

        ctx.globalAlpha = 1
        ctx.textAlign = 'left'
        ctx.textBaseline = 'top'
        ctx.font = compact ? '10px monospace' : '11px monospace'
        ctx.fillStyle = theme.fg
        ctx.globalAlpha = 0.95
        ctx.fillText(hasPi ? `π̂ = ${piEst.toFixed(4)}` : 'π̂ = —', rightX, pad)

        ctx.font = compact ? '9px monospace' : '10px monospace'
        ctx.globalAlpha = 0.72
        ctx.fillText(`N=${total}  H=${hits}`, rightX, pad + 15)
        ctx.fillStyle = hasPi && err < 0.05 ? REF_COLOR : HIT_COLOR
        ctx.globalAlpha = 0.9
        ctx.fillText(
          hasPi ? `|π̂−π| = ${err.toFixed(4)}` : '|π̂−π| = —',
          rightX,
          pad + 29,
        )

        // Plot bounds for y ∈ [2.2, 4.2] (centred nicely around π ≈ 3.1416)
        const yMin = 2.2
        const yMax = 4.2
        const toY = (val: number) => {
          const clamped = val < yMin ? yMin : val > yMax ? yMax : val
          return plot.y + plot.h - ((clamped - yMin) / (yMax - yMin)) * plot.h
        }

        // Plot backdrop + axes
        ctx.fillStyle = theme.fg
        ctx.globalAlpha = 0.03
        ctx.fillRect(plot.x, plot.y, plot.w, plot.h)

        ctx.strokeStyle = theme.fg
        ctx.globalAlpha = 0.25
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.moveTo(plot.x, plot.y)
        ctx.lineTo(plot.x, plot.y + plot.h)
        ctx.lineTo(plot.x + plot.w, plot.y + plot.h)
        ctx.stroke()

        // Optional ±1σ asymptotic error envelope around π:
        // σ(π̂) ≈ π · sqrt((π / (2r) - 1) / N)
        const maxN = Math.max(10, total)
        if (showError && traceLen >= 2) {
          const sigmaFactor = Math.PI * Math.sqrt(Math.max(0.01, Math.PI / (2 * ratio) - 1))
          ctx.fillStyle = REF_COLOR
          ctx.globalAlpha = 0.14
          ctx.beginPath()
          for (let i = 0; i < traceLen; i++) {
            const xx = plot.x + (traceN[i] / maxN) * plot.w
            const sig = sigmaFactor / Math.sqrt(Math.max(1, traceN[i]))
            const yy = toY(Math.PI + sig)
            if (i === 0) ctx.moveTo(xx, yy)
            else ctx.lineTo(xx, yy)
          }
          for (let i = traceLen - 1; i >= 0; i--) {
            const xx = plot.x + (traceN[i] / maxN) * plot.w
            const sig = sigmaFactor / Math.sqrt(Math.max(1, traceN[i]))
            ctx.lineTo(xx, toY(Math.PI - sig))
          }
          ctx.closePath()
          ctx.fill()
        }

        // Dashed π = 3.14159… reference line
        const piY = toY(Math.PI)
        ctx.save()
        ctx.strokeStyle = REF_COLOR
        ctx.globalAlpha = 0.85
        ctx.lineWidth = 1
        ctx.setLineDash([4, 3])
        ctx.beginPath()
        ctx.moveTo(plot.x, piY)
        ctx.lineTo(plot.x + plot.w, piY)
        ctx.stroke()
        ctx.restore()

        // Trace line of π̂(N)
        if (traceLen >= 2) {
          ctx.strokeStyle = HIT_COLOR
          ctx.globalAlpha = 0.95
          ctx.lineWidth = 1.6
          ctx.beginPath()
          for (let i = 0; i < traceLen; i++) {
            const xx = plot.x + (traceN[i] / maxN) * plot.w
            const yy = toY(tracePi[i])
            if (i === 0) ctx.moveTo(xx, yy)
            else ctx.lineTo(xx, yy)
          }
          ctx.stroke()

          // Highlight latest point
          const lastX = plot.x + (traceN[traceLen - 1] / maxN) * plot.w
          const lastY = toY(tracePi[traceLen - 1])
          ctx.fillStyle = HIT_COLOR
          ctx.beginPath()
          ctx.arc(lastX, lastY, 2.5, 0, Math.PI * 2)
          ctx.fill()
        }

        // Axis labels
        ctx.font = '9px monospace'
        ctx.textAlign = 'left'
        ctx.textBaseline = 'bottom'
        ctx.fillStyle = REF_COLOR
        ctx.globalAlpha = 0.9
        ctx.fillText('π', plot.x + 3, piY - 2)

        ctx.textBaseline = 'top'
        ctx.fillStyle = theme.fg
        ctx.globalAlpha = 0.55
        ctx.fillText(showError ? 'π̂(N) ±1σ' : 'π̂(N)', plot.x, plot.y + plot.h + 4)

        ctx.textAlign = 'right'
        ctx.fillText(`${yMax.toFixed(1)}`, plot.x + plot.w, plot.y + 2)
        ctx.textBaseline = 'bottom'
        ctx.fillText(`${yMin.toFixed(1)}`, plot.x + plot.w, plot.y + plot.h - 2)

        ctx.textAlign = 'left'
        ctx.textBaseline = 'alphabetic'
        ctx.globalAlpha = 1
      },
    }
  },
}
