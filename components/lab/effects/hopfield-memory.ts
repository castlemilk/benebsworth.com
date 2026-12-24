import type { ControlSpec, EffectModule, Params } from '@/lib/lab/types'

/**
 * Hopfield Associative Memory — 10×10 (N=100) recurrent binary network.
 *
 * Stores P clean geometric glyphs ξ^μ ∈ {−1, +1}^N via the Hebbian outer-product
 * rule with zero diagonal:
 *   W_ij = (1/N) Σ_{μ=1}^P ξ^μ_i ξ^μ_j   (i ≠ j),   W_ii = 0
 *
 * Each cycle picks a stored glyph, corrupts noisePct% of its pixels, and runs
 * asynchronous Glauber/Hopfield updates:
 *   s_i ← sgn(Σ_j W_ij s_j)
 * Every asynchronous flip strictly lowers (or leaves unchanged) the Lyapunov
 * energy E = −½ sᵀ W s, pulling the noisy state into the nearest memory basin
 * — or into a spurious mixed attractor once P approaches the ~0.14 N limit.
 */

export const controls: ControlSpec[] = [
  { key: 'patterns', label: 'Stored patterns P', type: 'range', min: 1, max: 10, step: 1 },
  { key: 'noisePct', label: 'Corruption %', type: 'range', min: 5, max: 45, step: 5, unit: '%' },
  { key: 'speed', label: 'Updates / frame', type: 'range', min: 2, max: 30, step: 2 },
  { key: 'showWeights', label: 'Pattern gallery', type: 'toggle' },
]

export const defaults: Params = {
  patterns: 4,
  noisePct: 25,
  speed: 10,
  showWeights: true,
}

const SIDE = 10
const N = SIDE * SIDE

type GlyphDef = {
  name: string
  rows: readonly string[]
}

// 10 crisp 10×10 geometric glyphs with balanced ±1 occupancy and distinct silhouettes.
const GLYPH_DEFS: readonly GlyphDef[] = [
  {
    name: 'anchor',
    rows: [
      '....##....',
      '...#..#...',
      '....##....',
      '..######..',
      '....##....',
      '....##....',
      '.#..##..#.',
      '.##.##.##.',
      '..######..',
      '...####...',
    ],
  },
  {
    name: 'wave',
    rows: [
      '..........',
      '.###......',
      '##.##.....',
      '#...##..##',
      '....##.##.',
      '.##..###..',
      '##.##.....',
      '#...##..##',
      '.....####.',
      '..........',
    ],
  },
  {
    name: 'spiral',
    rows: [
      '.########.',
      '.#......#.',
      '.#.####.#.',
      '.#.#..#.#.',
      '.#.#.##.#.',
      '.#.#....#.',
      '.#.#####..',
      '.#........',
      '.########.',
      '..........',
    ],
  },
  {
    name: 'star',
    rows: [
      '....##....',
      '....##....',
      '.########.',
      '..######..',
      '...####...',
      '...####...',
      '..##..##..',
      '.##....##.',
      '##......##',
      '..........',
    ],
  },
  {
    name: 'ring',
    rows: [
      '...####...',
      '.########.',
      '.##....##.',
      '##......##',
      '##......##',
      '##......##',
      '##......##',
      '.##....##.',
      '.########.',
      '...####...',
    ],
  },
  {
    name: 'diamond',
    rows: [
      '....##....',
      '...####...',
      '..##..##..',
      '.##....##.',
      '##......##',
      '##......##',
      '.##....##.',
      '..##..##..',
      '...####...',
      '....##....',
    ],
  },
  {
    name: 'plus',
    rows: [
      '...####...',
      '...####...',
      '...####...',
      '##########',
      '##########',
      '##########',
      '##########',
      '...####...',
      '...####...',
      '...####...',
    ],
  },
  {
    name: 'triangle',
    rows: [
      '....##....',
      '...####...',
      '...####...',
      '..##..##..',
      '..##..##..',
      '.##....##.',
      '.##....##.',
      '##......##',
      '##########',
      '##########',
    ],
  },
  {
    name: 'arrow',
    rows: [
      '....##....',
      '....###...',
      '....####..',
      '#########.',
      '##########',
      '##########',
      '#########.',
      '....####..',
      '....###...',
      '....##....',
    ],
  },
  {
    name: 'bolt',
    rows: [
      '....#####.',
      '...#####..',
      '..#####...',
      '.#####....',
      '#########.',
      '.########.',
      '....#####.',
      '...#####..',
      '..#####...',
      '.#####....',
    ],
  },
]

const GLYPHS: Int8Array[] = GLYPH_DEFS.map(def => {
  const arr = new Int8Array(N)
  for (let y = 0; y < SIDE; y++) {
    for (let x = 0; x < SIDE; x++) {
      arr[y * SIDE + x] = def.rows[y][x] === '#' ? 1 : -1
    }
  }
  return arr
})

/**
 * Compute the N×N Hebbian outer-product weight matrix with zero diagonal:
 *   W_{ij} = (1/N) Σ_{μ} ξ^μ_i ξ^μ_j   for i ≠ j,  W_{ii} = 0.
 */
export function hebbianWeights(patterns: ReadonlyArray<ArrayLike<number>>): Float64Array {
  if (patterns.length === 0) return new Float64Array(0)
  const n = patterns[0].length
  const w = new Float64Array(n * n)
  const invN = 1 / n
  for (let p = 0; p < patterns.length; p++) {
    const pat = patterns[p]
    for (let i = 0; i < n; i++) {
      const pi = pat[i] * invN
      const row = i * n
      for (let j = 0; j < n; j++) {
        if (i !== j) w[row + j] += pi * pat[j]
      }
    }
  }
  return w
}

/**
 * Compute the Hopfield Lyapunov energy:
 *   E(s) = −½ Σ_{i,j} s_i W_{ij} s_j
 */
export function hopfieldEnergy(state: ArrayLike<number>, weights: ArrayLike<number>): number {
  const n = state.length
  let sum = 0
  for (let i = 0; i < n; i++) {
    const si = state[i]
    const row = i * n
    let dot = 0
    for (let j = 0; j < n; j++) {
      dot += weights[row + j] * state[j]
    }
    sum += si * dot
  }
  return -0.5 * sum
}

function overlap(state: ArrayLike<number>, target: ArrayLike<number>): number {
  let dot = 0
  for (let i = 0; i < state.length; i++) dot += state[i] * target[i]
  return dot / state.length
}

function isLightBg(hex: string): boolean {
  const clean = hex.replace('#', '')
  const full = clean.length === 3 ? clean.split('').map(c => c + c).join('') : clean
  const r = parseInt(full.slice(0, 2), 16) || 0
  const g = parseInt(full.slice(2, 4), 16) || 0
  const b = parseInt(full.slice(4, 6), 16) || 0
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 128
}

const TRACE_CAP = 140
const INTRO_HOLD_MS = 450
const DONE_HOLD_MS = 1650

export const HopfieldMemory: EffectModule = {
  controls,
  defaults,
  createRenderer(ctx, dims, theme = { bg: '#0a0a0c', fg: '#ececf0' }) {
    const { w, h } = dims
    const light = isLightBg(theme.bg)

    // Pre-allocated state & trace buffers (zero per-frame allocations)
    const state = new Int8Array(N)
    const flipFlash = new Float32Array(N)
    const order = new Uint8Array(N)
    const flipPool = new Uint8Array(N)
    for (let i = 0; i < N; i++) {
      order[i] = i
      flipPool[i] = i
    }

    const energyTrace = new Float32Array(TRACE_CAP)
    const overlapTrace = new Float32Array(TRACE_CAP)
    const patternOverlaps = new Float32Array(GLYPHS.length)
    let traceLen = 0

    let weights: Float64Array = new Float64Array(N * N)
    let activeP = 0
    let targetIdx = 0
    let sweepPos = 0
    let stableCount = 0
    let totalUpdates = 0
    let phase: 'intro' | 'relax' | 'hold' = 'intro'
    let phaseUntil = 0
    let lastP = -1
    let lastNoise = -1
    let currentEnergy = 0
    let currentOverlap = 0
    let targetEnergy = -1

    function shuffleOrder() {
      for (let i = N - 1; i > 0; i--) {
        const j = (Math.random() * (i + 1)) | 0
        const tmp = order[i]
        order[i] = order[j]
        order[j] = tmp
      }
      sweepPos = 0
    }

    function recordMetrics() {
      currentEnergy = hopfieldEnergy(state, weights)
      currentOverlap = overlap(state, GLYPHS[targetIdx])
      for (let p = 0; p < activeP; p++) {
        patternOverlaps[p] = overlap(state, GLYPHS[p])
      }
      if (traceLen < TRACE_CAP) {
        energyTrace[traceLen] = currentEnergy
        overlapTrace[traceLen] = currentOverlap
        traceLen++
      } else {
        energyTrace.copyWithin(0, 1)
        overlapTrace.copyWithin(0, 1)
        energyTrace[TRACE_CAP - 1] = currentEnergy
        overlapTrace[TRACE_CAP - 1] = currentOverlap
      }
    }

    function startCycle(pCount: number, noisePct: number, tMs: number, advance: boolean) {
      if (advance) targetIdx = (targetIdx + 1) % pCount
      else targetIdx = targetIdx % pCount

      const target = GLYPHS[targetIdx]
      state.set(target)
      flipFlash.fill(0)

      // Flip an exact noisePct% subset of neurons
      const flips = Math.max(1, Math.min(N - 1, Math.round((noisePct / 100) * N)))
      for (let i = 0; i < flips; i++) {
        const j = i + ((Math.random() * (N - i)) | 0)
        const tmp = flipPool[i]
        flipPool[i] = flipPool[j]
        flipPool[j] = tmp
        state[flipPool[i]] = -state[flipPool[i]]
      }

      targetEnergy = hopfieldEnergy(target, weights)
      shuffleOrder()
      stableCount = 0
      totalUpdates = 0
      traceLen = 0
      recordMetrics()
      phase = 'intro'
      phaseUntil = tMs + INTRO_HOLD_MS
    }

    function rebuildWeights(pCount: number, noisePct: number, tMs: number) {
      activeP = Math.max(1, Math.min(GLYPHS.length, Math.round(pCount)))
      weights = hebbianWeights(GLYPHS.slice(0, activeP))
      targetIdx = 0
      startCycle(activeP, noisePct, tMs, false)
    }

    return {
      step(t, p) {
        if (w < 60 || h < 60) return

        const pCount = Math.max(1, Math.min(10, Math.round(Number(p.patterns ?? defaults.patterns))))
        const noisePct = Number(p.noisePct ?? defaults.noisePct)
        const speed = Math.max(1, Math.round(Number(p.speed ?? defaults.speed)))
        const showWeights = Boolean(p.showWeights ?? defaults.showWeights)

        if (pCount !== lastP) {
          rebuildWeights(pCount, noisePct, t)
          lastP = pCount
          lastNoise = noisePct
        } else if (noisePct !== lastNoise) {
          startCycle(activeP, noisePct, t, false)
          lastNoise = noisePct
        }

        // Decay flip flash glow
        for (let i = 0; i < N; i++) {
          if (flipFlash[i] > 0) flipFlash[i] = Math.max(0, flipFlash[i] - 0.1)
        }

        if (phase === 'intro') {
          if (t >= phaseUntil) phase = 'relax'
        } else if (phase === 'relax') {
          let flippedAny = false
          for (let u = 0; u < speed; u++) {
            if (sweepPos >= N) shuffleOrder()
            const idx = order[sweepPos++]
            let field = 0
            const row = idx * N
            for (let j = 0; j < N; j++) field += weights[row + j] * state[j]
            const nextSpin = field >= 0 ? 1 : -1
            if (nextSpin !== state[idx]) {
              state[idx] = nextSpin
              flipFlash[idx] = 1
              stableCount = 0
              flippedAny = true
            } else {
              stableCount++
            }
            totalUpdates++
            if (stableCount >= N || totalUpdates >= 900) {
              phase = 'hold'
              phaseUntil = t + DONE_HOLD_MS
              break
            }
          }
          if (flippedAny || phase === 'hold' || totalUpdates % 10 === 0) {
            recordMetrics()
          }
        } else if (t >= phaseUntil) {
          startCycle(activeP, noisePct, t, true)
        }

        // ── Render ───────────────────────────────────────────────────────
        ctx.fillStyle = theme.bg
        ctx.fillRect(0, 0, w, h)

        const narrow = w < 440
        const pad = narrow ? 8 : 14
        const leftFrac = narrow ? 0.51 : 0.52
        const leftW = Math.round((w - pad * 2) * leftFrac)
        const dividerX = pad + leftW + Math.round(pad * 0.45)

        ctx.save()
        ctx.strokeStyle = theme.fg
        ctx.globalAlpha = 0.14
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.moveTo(dividerX, pad)
        ctx.lineTo(dividerX, h - pad)
        ctx.stroke()
        ctx.restore()

        // ── Left: 10×10 Active Neuron Lattice ────────────────────────────
        const headerH = narrow ? 20 : 24
        const footerH = narrow ? 18 : 22
        const gridAvailW = Math.max(20, leftW - 6)
        const gridAvailH = Math.max(20, h - pad * 2 - headerH - footerH)
        const gridSide = Math.floor(Math.min(gridAvailW, gridAvailH))
        const cellSize = gridSide / SIDE
        const gx0 = Math.round(pad + (leftW - gridSide) * 0.5)
        const gy0 = Math.round(pad + headerH + (gridAvailH - gridSide) * 0.5)

        const absOverlap = Math.abs(currentOverlap)
        const isRecalled = phase === 'hold' && absOverlap >= 0.96
        const isSpurious = phase === 'hold' && absOverlap < 0.96
        const stateText =
          phase === 'intro'
            ? `CORRUPTED ${Math.round(noisePct)}%`
            : phase === 'relax'
              ? 'RELAXING'
              : isRecalled
                ? 'RECALLED'
                : 'SPURIOUS MIX'
        const stateColor = isSpurious ? '#ef4444' : isRecalled ? '#14b8a6' : '#f59e0b'

        ctx.save()
        ctx.textAlign = 'left'
        ctx.textBaseline = 'top'
        ctx.fillStyle = theme.fg
        ctx.font = narrow ? 'bold 10px monospace' : 'bold 11px monospace'
        ctx.fillText(`TARGET · ${GLYPH_DEFS[targetIdx].name.toUpperCase()}`, gx0, pad)
        ctx.textAlign = 'right'
        ctx.fillStyle = stateColor
        ctx.font = narrow ? 'bold 9px monospace' : 'bold 10px monospace'
        ctx.fillText(stateText, gx0 + gridSide, pad + 1)
        ctx.restore()

        // Cells
        const gap = cellSize >= 14 ? 2 : 1
        for (let y = 0; y < SIDE; y++) {
          for (let x = 0; x < SIDE; x++) {
            const i = y * SIDE + x
            const s = state[i]
            const cx = gx0 + x * cellSize
            const cy = gy0 + y * cellSize
            const sz = Math.max(2, cellSize - gap)

            if (s > 0) {
              ctx.fillStyle = isSpurious ? '#f97316' : '#ff7a59'
            } else {
              ctx.fillStyle = light ? '#e2e8f0' : '#182032'
            }
            ctx.fillRect(cx, cy, sz, sz)

            // Subtle target-mismatch indicator during intro/relax
            if (state[i] !== GLYPHS[targetIdx][i] && phase !== 'hold') {
              ctx.save()
              ctx.strokeStyle = light ? 'rgba(15,23,42,0.28)' : 'rgba(255,255,255,0.26)'
              ctx.lineWidth = 1
              ctx.strokeRect(cx + 0.5, cy + 0.5, sz - 1, sz - 1)
              ctx.restore()
            }

            // Luminous pulse on freshly flipped spins
            const flash = flipFlash[i]
            if (flash > 0.02) {
              ctx.save()
              ctx.strokeStyle = '#2dd4bf'
              ctx.globalAlpha = flash * 0.95
              ctx.lineWidth = Math.max(1.5, sz * 0.14)
              ctx.strokeRect(cx + 0.5, cy + 0.5, sz - 1, sz - 1)
              ctx.restore()
            }
          }
        }

        // Capacity footer under grid
        const loadRatio = activeP / N
        const nearLimit = activeP >= 7
        ctx.save()
        ctx.fillStyle = nearLimit ? '#ef4444' : theme.fg
        ctx.globalAlpha = nearLimit ? 0.92 : 0.65
        ctx.font = narrow ? '9px monospace' : '10px monospace'
        ctx.textAlign = 'left'
        ctx.textBaseline = 'bottom'
        ctx.fillText(
          `P=${activeP}/${N}  load=${loadRatio.toFixed(2)} ${nearLimit ? '(near limit)' : '(cap≈0.14)'}`,
          gx0,
          h - pad,
        )
        ctx.restore()

        // ── Right: Lyapunov Energy E(t), Overlap m(t), and Pattern Gallery ──
        const rx = dividerX + Math.round(pad * 0.6)
        const rw = Math.max(40, w - rx - pad)
        const usableH = h - pad * 2
        const galleryH = showWeights ? Math.max(58, Math.round(usableH * 0.34)) : 0
        const chartsH = usableH - galleryH - (showWeights ? 10 : 0)
        const plotGap = narrow ? 18 : 22
        const plotH = Math.max(28, Math.floor((chartsH - plotGap - 14) / 2))

        const drawMiniChart = (
          yTop: number,
          title: string,
          valueStr: string,
          data: Float32Array,
          minV: number,
          maxV: number,
          color: string,
          refV?: number,
        ) => {
          ctx.save()
          ctx.font = narrow ? '9px monospace' : '10px monospace'
          ctx.textBaseline = 'top'
          ctx.textAlign = 'left'
          ctx.fillStyle = theme.fg
          ctx.globalAlpha = 0.72
          ctx.fillText(title, rx, yTop)
          ctx.textAlign = 'right'
          ctx.fillStyle = color
          ctx.globalAlpha = 1
          ctx.fillText(valueStr, rx + rw, yTop)

          const boxY = yTop + 13
          const boxH = Math.max(18, plotH - 13)
          ctx.fillStyle = light ? 'rgba(15,23,42,0.04)' : 'rgba(255,255,255,0.035)'
          ctx.fillRect(rx, boxY, rw, boxH)
          ctx.strokeStyle = theme.fg
          ctx.globalAlpha = 0.16
          ctx.lineWidth = 1
          ctx.strokeRect(rx + 0.5, boxY + 0.5, rw - 1, boxH - 1)

          const span = Math.max(1e-4, maxV - minV)
          const mapY = (v: number) => {
            const cl = Math.max(minV, Math.min(maxV, v))
            return boxY + boxH - ((cl - minV) / span) * boxH
          }

          if (refV !== undefined) {
            const ry = mapY(refV)
            ctx.setLineDash([3, 3])
            ctx.strokeStyle = theme.fg
            ctx.globalAlpha = 0.32
            ctx.beginPath()
            ctx.moveTo(rx + 2, ry)
            ctx.lineTo(rx + rw - 2, ry)
            ctx.stroke()
            ctx.setLineDash([])
          }

          if (traceLen > 1) {
            ctx.strokeStyle = color
            ctx.globalAlpha = 1
            ctx.lineWidth = 1.7
            ctx.beginPath()
            const denom = Math.max(1, traceLen - 1)
            for (let i = 0; i < traceLen; i++) {
              const px = rx + 2 + (i / denom) * (rw - 4)
              const py = mapY(data[i])
              if (i === 0) ctx.moveTo(px, py)
              else ctx.lineTo(px, py)
            }
            ctx.stroke()
          }
          ctx.restore()
        }

        // Dynamic scale for E(t)
        let eMin = Math.min(targetEnergy, currentEnergy)
        let eMax = Math.max(0, currentEnergy)
        for (let i = 0; i < traceLen; i++) {
          if (energyTrace[i] < eMin) eMin = energyTrace[i]
          if (energyTrace[i] > eMax) eMax = energyTrace[i]
        }
        const ePad = Math.max(2, (eMax - eMin) * 0.12)

        const ePlotY = pad
        drawMiniChart(
          ePlotY,
          'ENERGY E(s)',
          currentEnergy.toFixed(1),
          energyTrace,
          eMin - ePad,
          eMax + ePad,
          '#14b8a6',
          targetEnergy,
        )

        const mPlotY = ePlotY + plotH + plotGap
        drawMiniChart(
          mPlotY,
          'OVERLAP m',
          currentOverlap.toFixed(2),
          overlapTrace,
          -0.25,
          1.08,
          '#f59e0b',
          1.0,
        )

        // Optional mini target gallery + live overlap bars
        if (showWeights && galleryH > 40) {
          const galTop = mPlotY + plotH + (narrow ? 12 : 16)
          ctx.save()
          ctx.fillStyle = theme.fg
          ctx.globalAlpha = 0.72
          ctx.font = narrow ? '9px monospace' : '10px monospace'
          ctx.textAlign = 'left'
          ctx.textBaseline = 'top'
          ctx.fillText(`STORED MEMORIES (P=${activeP})`, rx, galTop)

          const itemsTop = galTop + 14
          const cols = Math.min(activeP, narrow ? 4 : 5)
          const rows = Math.ceil(activeP / cols)
          const itemGap = 4
          const availGalH = Math.max(24, h - pad - itemsTop)
          const slotW = Math.floor((rw - itemGap * (cols - 1)) / cols)
          const slotH = Math.floor((availGalH - itemGap * (rows - 1)) / rows)
          const thumbSz = Math.max(10, Math.min(slotW - 2, slotH - 8))

          for (let pIdx = 0; pIdx < activeP; pIdx++) {
            const c = pIdx % cols
            const r = Math.floor(pIdx / cols)
            const ix = rx + c * (slotW + itemGap) + Math.floor((slotW - thumbSz) * 0.5)
            const iy = itemsTop + r * (slotH + itemGap)
            const pat = GLYPHS[pIdx]
            const isTgt = pIdx === targetIdx
            const pxSz = thumbSz / SIDE

            // Thumbnail background
            ctx.fillStyle = light ? '#e2e8f0' : '#141926'
            ctx.fillRect(ix, iy, thumbSz, thumbSz)

            ctx.fillStyle = isTgt ? '#ff7a59' : light ? '#475569' : '#94a3b8'
            for (let py = 0; py < SIDE; py++) {
              for (let px = 0; px < SIDE; px++) {
                if (pat[py * SIDE + px] > 0) {
                  ctx.fillRect(ix + px * pxSz, iy + py * pxSz, Math.ceil(pxSz), Math.ceil(pxSz))
                }
              }
            }

            ctx.strokeStyle = isTgt ? '#f59e0b' : theme.fg
            ctx.globalAlpha = isTgt ? 0.95 : 0.22
            ctx.lineWidth = isTgt ? 1.5 : 1
            ctx.strokeRect(ix - 0.5, iy - 0.5, thumbSz + 1, thumbSz + 1)

            // Live overlap bar beneath thumbnail
            const ov = Math.abs(patternOverlaps[pIdx])
            const barY = iy + thumbSz + 2
            ctx.globalAlpha = 0.22
            ctx.fillStyle = theme.fg
            ctx.fillRect(ix, barY, thumbSz, 3)
            ctx.globalAlpha = 0.95
            ctx.fillStyle = isTgt ? '#f59e0b' : ov > 0.35 ? '#ef4444' : '#14b8a6'
            ctx.fillRect(ix, barY, Math.min(1, ov) * thumbSz, 3)
            ctx.globalAlpha = 1
          }
          ctx.restore()
        }
      },
    }
  },
}
