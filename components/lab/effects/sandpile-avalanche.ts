import type { ControlSpec, EffectModule, Params } from '@/lib/lab/types'

/**
 * Bak–Tang–Wiesenfeld Abelian Sandpile on a 75×75 grid with open absorbing boundaries.
 *
 * Each dropped grain increments a site; any site reaching height >= 4 topples,
 * losing 4 grains and handing 1 to each orthogonal neighbour (grains leaving
 * the boundary are absorbed). Without any external tuning parameter, the pile
 * drives itself to a critical slope where avalanches occur on every scale with
 * a power-law size distribution P(s) ~ s^(-τ) (τ ≈ 1.1–1.2), the canonical
 * model of self-organised criticality and a toy analogue of the
 * Gutenberg–Richter earthquake law.
 */

export const GRID_SIZE = 75
const MAX_HIST_SIZE = 4096

export const controls: ControlSpec[] = [
  {
    key: 'dropMode',
    label: 'Drop site',
    type: 'select',
    options: [
      { label: 'Random site', value: 'random' },
      { label: 'Centre column', value: 'centre' },
    ],
  },
  { key: 'dropsPerFrame', label: 'Drops / frame', type: 'range', min: 1, max: 12, step: 1 },
  { key: 'toppleBudget', label: 'Topple budget', type: 'range', min: 40, max: 400, step: 20 },
  { key: 'showPowerLaw', label: 'Power-law plot', type: 'toggle' },
]

export const defaults: Params = {
  dropMode: 'random',
  dropsPerFrame: 3,
  toppleBudget: 180,
  showPowerLaw: true,
}

// Crisp heights 0/1/2/3 in deep slate -> teal -> ochre -> coral,
// plus bright cream-gold flash for actively toppling cells.
const PALETTE: readonly (readonly [number, number, number])[] = [
  [18, 26, 38],   // 0: deep slate (#121a26)
  [27, 108, 114], // 1: teal (#1b6c72)
  [214, 154, 58], // 2: ochre (#d69a3a)
  [232, 93, 74],  // 3: coral (#e85d4a)
]
const FLASH: readonly [number, number, number] = [255, 242, 196] // cream-gold (#fff2c4)

/**
 * Perform one synchronous toppling wave on a `size × size` Abelian sandpile
 * with open absorbing boundaries. Every cell with height >= 4 loses 4 grains
 * and gives 1 grain to each orthogonal in-bounds neighbour.
 *
 * Returns the number of cells that toppled in this wave.
 */
export function toppleStep(
  grid: Int32Array,
  size: number,
  scratch?: Int32Array,
  toppledMask?: Uint8Array,
): number {
  const n = size * size
  const delta = scratch && scratch.length >= n ? scratch : new Int32Array(n)
  delta.fill(0, 0, n)

  let count = 0
  for (let y = 0; y < size; y++) {
    const row = y * size
    for (let x = 0; x < size; x++) {
      const idx = row + x
      if (grid[idx] >= 4) {
        count++
        delta[idx] -= 4
        if (x > 0) delta[idx - 1] += 1
        if (x + 1 < size) delta[idx + 1] += 1
        if (y > 0) delta[idx - size] += 1
        if (y + 1 < size) delta[idx + size] += 1
        if (toppledMask) toppledMask[idx] = 255
      }
    }
  }

  if (count > 0) {
    for (let i = 0; i < n; i++) {
      grid[i] += delta[i]
    }
  }
  return count
}

export type LogLogBin = {
  s: number
  p: number
  logS: number
  logP: number
}

export type LogLogFitResult = {
  slope: number
  intercept: number
  points: LogLogBin[]
}

/**
 * Compute log-binned avalanche size density P(s) vs s and fit a straight line
 * log10(P) = intercept + slope * log10(s).
 *
 * `counts[s]` holds the number of observed avalanches of size `s` (for s >= 1).
 * Logarithmic binning avoids sparse-tail bias in empirical power laws while
 * recovering the exact exponent on synthetic distributions.
 */
export function logLogFit(counts: ArrayLike<number>): LogLogFitResult {
  const len = counts.length
  let total = 0
  for (let s = 1; s < len; s++) {
    const c = counts[s]
    if (c > 0) total += c
  }
  if (total <= 0) return { slope: NaN, intercept: NaN, points: [] }

  const points: LogLogBin[] = []
  let lo = 1
  const growth = 1.32

  while (lo < len) {
    const hi = lo <= 4 ? lo : Math.min(len - 1, Math.max(lo, Math.floor(lo * growth)))
    let sum = 0
    for (let s = lo; s <= hi; s++) {
      const c = counts[s]
      if (c > 0) sum += c
    }
    if (sum > 0) {
      const width = hi - lo + 1
      const p = sum / (total * width)
      const sMid = Math.sqrt(lo * hi)
      points.push({
        s: sMid,
        p,
        logS: Math.log10(sMid),
        logP: Math.log10(p),
      })
    }
    lo = hi + 1
  }

  if (points.length < 2) return { slope: NaN, intercept: NaN, points }

  // Exclude the extreme finite-size cutoff (last bin if we have plenty of bins)
  const fitCount = points.length >= 6 ? points.length - 1 : points.length
  let sx = 0
  let sy = 0
  for (let i = 0; i < fitCount; i++) {
    sx += points[i].logS
    sy += points[i].logP
  }
  const mx = sx / fitCount
  const my = sy / fitCount
  let num = 0
  let den = 0
  for (let i = 0; i < fitCount; i++) {
    const dx = points[i].logS - mx
    num += dx * (points[i].logP - my)
    den += dx * dx
  }
  if (den <= 1e-12) return { slope: NaN, intercept: NaN, points }

  const slope = num / den
  const intercept = my - slope * mx
  return { slope, intercept, points }
}

/**
 * Pure helper returning the fitted log-log power-law slope (-τ) from an
 * avalanche size frequency array `counts[s]` (indexed by avalanche size s >= 1).
 */
export function logLogSlope(counts: ArrayLike<number>): number {
  return logLogFit(counts).slope
}

function makePrng(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export const SandpileAvalanche: EffectModule = {
  controls,
  defaults,
  createRenderer(ctx, dims, theme = { bg: '#0a0a0c', fg: '#ececf0' }) {
    const { w, h, dpr } = dims
    const N = GRID_SIZE
    const N2 = N * N
    const centreIdx = ((N >> 1) * N) + (N >> 1)

    const grid = new Int32Array(N2)
    const scratch = new Int32Array(N2)
    const flash = new Uint8Array(N2)
    const hist = new Uint32Array(MAX_HIST_SIZE)

    let rng = makePrng(0x5a4d91c3)
    let activeAvalancheSize = 0
    let lastAvalancheSize = 0
    let peakAvalancheSize = 0
    let totalGrains = 0
    let totalAvalanches = 0
    let unstable = false
    let lastMode = ''

    // Reusable ImageData for crisp nearest-neighbour grid painting (cached per grid box size).
    const canImageData = typeof ctx.createImageData === 'function' && typeof ctx.putImageData === 'function'
    let img: ImageData | null = null
    let imgW = 0
    let imgH = 0
    let colOf = new Int32Array(0)
    let rowOf = new Int32Array(0)

    function ensureImage(gw: number, gh: number) {
      if (!canImageData) return
      const dw = Math.max(1, Math.round(gw * dpr))
      const dh = Math.max(1, Math.round(gh * dpr))
      if (img && imgW === dw && imgH === dh) return
      imgW = dw
      imgH = dh
      img = ctx.createImageData(dw, dh)
      const data = img.data
      for (let i = 3; i < data.length; i += 4) data[i] = 255
      colOf = new Int32Array(dw)
      rowOf = new Int32Array(dh)
      for (let px = 0; px < dw; px++) colOf[px] = Math.min(N - 1, ((px * N) / dw) | 0)
      for (let py = 0; py < dh; py++) rowOf[py] = Math.min(N - 1, ((py * N) / dh) | 0)
    }

    function recordAvalanche(size: number) {
      if (size <= 0) return
      const bucket = size < MAX_HIST_SIZE ? size : MAX_HIST_SIZE - 1
      hist[bucket] += 1
      totalAvalanches += 1
      lastAvalancheSize = size
      if (size > peakAvalancheSize) peakAvalancheSize = size
    }

    function seedPile(mode: string) {
      rng = makePrng(mode === 'centre' ? 0x2468ace1 : 0x5a4d91c3)
      hist.fill(0)
      flash.fill(0)
      activeAvalancheSize = 0
      lastAvalancheSize = 0
      peakAvalancheSize = 0
      totalGrains = 0
      totalAvalanches = 0
      unstable = false

      if (mode === 'centre') {
        // Pre-seed a symmetric near-critical pile so centre drops form immediate
        // fractal diamonds rather than waiting 10,000 empty drops.
        const mid = (N - 1) * 0.5
        for (let y = 0; y < N; y++) {
          for (let x = 0; x < N; x++) {
            const dx = (x - mid) / mid
            const dy = (y - mid) / mid
            const r = Math.hypot(dx, dy)
            grid[y * N + x] = r < 0.72 ? 3 : r < 0.96 ? 2 : 1
          }
        }
        // Pre-relax with a few centre drops so the first frame already shows fractal symmetry.
        let budget = 2600
        for (let d = 0; d < 45 && budget > 0; d++) {
          grid[centreIdx] += 1
          totalGrains += 1
          let avSize = 0
          while (budget > 0) {
            const toppled = toppleStep(grid, N, scratch)
            if (toppled === 0) break
            avSize += toppled
            budget -= toppled
          }
          if (avSize > 0) recordAvalanche(avSize)
        }
      } else {
        // Pre-seed a near-critical random configuration (mean height ~2.12)
        // and pre-warm with a short burst of drops so the power law is live immediately.
        for (let i = 0; i < N2; i++) {
          const u = rng()
          grid[i] = u < 0.14 ? 0 : u < 0.36 ? 1 : u < 0.66 ? 2 : 3
        }
        let budget = 3200
        for (let d = 0; d < 140 && budget > 0; d++) {
          const idx = (rng() * N2) | 0
          grid[idx] += 1
          totalGrains += 1
          let avSize = 0
          while (budget > 0) {
            const toppled = toppleStep(grid, N, scratch)
            if (toppled === 0) break
            avSize += toppled
            budget -= toppled
          }
          if (avSize > 0) recordAvalanche(avSize)
        }
      }
      // Leave any leftover unstable cells cleanly marked
      for (let i = 0; i < N2; i++) {
        if (grid[i] >= 4) {
          unstable = true
          break
        }
      }
    }

    function dropOne(mode: string) {
      const idx = mode === 'centre' ? centreIdx : ((rng() * N2) | 0)
      grid[idx] += 1
      totalGrains += 1
      if (grid[idx] >= 4) {
        unstable = true
        activeAvalancheSize = 0
      }
    }

    return {
      step(_timeMs, params) {
        if (w <= 4 || h <= 4) return

        const dropMode = typeof params.dropMode === 'string' ? params.dropMode : 'random'
        const dropsPerFrame = Math.max(1, Math.min(12, Math.round(Number(params.dropsPerFrame) || 3)))
        const toppleBudget = Math.max(40, Math.min(400, Math.round(Number(params.toppleBudget) || 180)))
        const showPowerLaw = Boolean(params.showPowerLaw)

        if (dropMode !== lastMode) {
          seedPile(dropMode)
          lastMode = dropMode
        }

        // Decay previous topple glow smoothly
        for (let i = 0; i < N2; i++) {
          if (flash[i] > 0) {
            flash[i] = flash[i] > 72 ? flash[i] - 72 : 0
          }
        }

        // Advance simulation: process active avalanche waves within toppleBudget,
        // dropping new grains whenever the pile stabilises.
        let spent = 0
        let dropsDone = 0
        let guard = 0
        while (spent < toppleBudget && guard < 64) {
          guard++
          if (!unstable) {
            if (dropsDone >= dropsPerFrame) break
            dropOne(dropMode)
            dropsDone++
            if (!unstable) continue
          }
          const toppled = toppleStep(grid, N, scratch, flash)
          if (toppled > 0) {
            activeAvalancheSize += toppled
            spent += toppled
          } else {
            unstable = false
            if (activeAvalancheSize > 0) {
              recordAvalanche(activeAvalancheSize)
              activeAvalancheSize = 0
            }
          }
        }

        // ── Layout ───────────────────────────────────────────────────────
        const compact = w < 420
        const pad = compact ? 8 : 12
        const showPlot = showPowerLaw && w >= 250 && h >= 140
        const gap = compact ? 8 : 14
        const hudTop = compact ? 22 : 24
        const legendH = h >= 180 ? 18 : 0

        const availH = Math.max(24, h - pad * 2 - hudTop - legendH)
        let plotW = 0
        if (showPlot) {
          plotW = Math.max(106, Math.round((w - pad * 2 - gap) * 0.34))
        }
        const leftAvailW = Math.max(24, w - pad * 2 - (showPlot ? plotW + gap : 0))
        const gridSide = Math.max(16, Math.floor(Math.min(leftAvailW, availH)))
        const gridX = Math.floor(pad + (leftAvailW - gridSide) * 0.5)
        const gridY = Math.floor(pad + hudTop + (availH - gridSide) * 0.5)

        // ── Background ───────────────────────────────────────────────────
        ctx.fillStyle = theme.bg
        ctx.fillRect(0, 0, w, h)

        // ── Render sandpile grid ─────────────────────────────────────────
        if (canImageData) {
          ensureImage(gridSide, gridSide)
          if (img) {
            const data = img.data
            let di = 0
            for (let py = 0; py < imgH; py++) {
              const rBase = rowOf[py] * N
              for (let px = 0; px < imgW; px++) {
                const idx = rBase + colOf[px]
                const val = grid[idx]
                const base = PALETTE[val < 0 ? 0 : val > 3 ? 3 : val]
                const f = flash[idx]
                if (f > 0) {
                  const a = f / 255
                  const inv = 1 - a
                  data[di] = (base[0] * inv + FLASH[0] * a) | 0
                  data[di + 1] = (base[1] * inv + FLASH[1] * a) | 0
                  data[di + 2] = (base[2] * inv + FLASH[2] * a) | 0
                } else {
                  data[di] = base[0]
                  data[di + 1] = base[1]
                  data[di + 2] = base[2]
                }
                di += 4
              }
            }
            ctx.putImageData(img, Math.round(gridX * dpr), Math.round(gridY * dpr))
          }
        } else {
          // Fallback for minimal headless test canvases without ImageData
          const cell = gridSide / N
          ctx.fillStyle = '#1b6c72'
          ctx.fillRect(gridX, gridY, gridSide, gridSide)
          for (let y = 0; y < N; y += 5) {
            for (let x = 0; x < N; x += 5) {
              const v = Math.max(0, Math.min(3, grid[y * N + x]))
              const c = PALETTE[v]
              ctx.fillStyle = `rgb(${c[0]},${c[1]},${c[2]})`
              ctx.fillRect(gridX + x * cell, gridY + y * cell, cell * 5, cell * 5)
            }
          }
        }

        // Crisp subtle frame around the lattice
        ctx.strokeStyle = theme.fg
        ctx.globalAlpha = 0.22
        ctx.lineWidth = 1
        ctx.strokeRect(gridX + 0.5, gridY + 0.5, gridSide - 1, gridSide - 1)
        ctx.globalAlpha = 1

        // ── Top HUD bar ──────────────────────────────────────────────────
        const fit = logLogFit(hist)
        const tauStr = Number.isFinite(fit.slope) ? `τ=${(-fit.slope).toFixed(2)}` : 'τ=—'
        const avShown = activeAvalancheSize > 0 ? activeAvalancheSize : lastAvalancheSize
        ctx.font = compact ? '9.5px monospace' : '10.5px monospace'
        ctx.textAlign = 'left'
        ctx.textBaseline = 'top'
        ctx.fillStyle = theme.fg
        ctx.globalAlpha = 0.88
        const hudText = compact
          ? `BTW ${N}×${N} · s=${avShown} · ${tauStr}`
          : `BTW Sandpile ${N}×${N} · grains=${totalGrains} · last s=${avShown} · ${tauStr}`
        ctx.fillText(hudText, pad, pad)
        ctx.globalAlpha = 1

        // ── Height legend below grid ─────────────────────────────────────
        if (legendH > 0) {
          const ly = gridY + gridSide + 6
          const sw = 8
          let lx = gridX
          ctx.font = '9px monospace'
          ctx.textBaseline = 'middle'
          const items: { rgb: readonly [number, number, number]; label: string }[] = [
            { rgb: PALETTE[0], label: '0' },
            { rgb: PALETTE[1], label: '1' },
            { rgb: PALETTE[2], label: '2' },
            { rgb: PALETTE[3], label: '3' },
            { rgb: FLASH, label: '≥4' },
          ]
          for (const item of items) {
            if (lx + 26 > gridX + gridSide + 14) break
            ctx.fillStyle = `rgb(${item.rgb[0]},${item.rgb[1]},${item.rgb[2]})`
            ctx.fillRect(lx, ly, sw, sw)
            ctx.strokeStyle = theme.fg
            ctx.globalAlpha = 0.25
            ctx.strokeRect(lx + 0.5, ly + 0.5, sw - 1, sw - 1)
            ctx.globalAlpha = 0.72
            ctx.fillStyle = theme.fg
            ctx.fillText(item.label, lx + sw + 3, ly + sw * 0.5 + 0.5)
            lx += item.label.length > 1 ? 30 : 22
          }
          ctx.globalAlpha = 1
        }

        // ── Right panel: Live log-log P(s) vs s power-law plot ───────────
        if (showPlot) {
          const px0 = w - pad - plotW
          const py0 = pad + hudTop
          const ph = Math.max(40, h - py0 - pad - (legendH > 0 ? legendH : 0))

          // Subtle plot frame
          ctx.strokeStyle = theme.fg
          ctx.globalAlpha = 0.14
          ctx.strokeRect(px0 + 0.5, py0 + 0.5, plotW - 1, ph - 1)
          ctx.globalAlpha = 1

          const mL = compact ? 22 : 28
          const mR = 8
          const mT = 22
          const mB = 22
          const iw = Math.max(20, plotW - mL - mR)
          const ih = Math.max(20, ph - mT - mB)
          const ox = px0 + mL
          const oy = py0 + mT

          // Panel title
          ctx.font = compact ? '9px monospace' : '10px monospace'
          ctx.textAlign = 'left'
          ctx.textBaseline = 'top'
          ctx.fillStyle = theme.fg
          ctx.globalAlpha = 0.85
          ctx.fillText('log P(s) vs log s', px0 + 6, py0 + 5)

          // Fixed clean decades so the curve doesn't jump wildly
          const minLogS = 0
          const maxLogS = Math.max(2.6, fit.points.length ? Math.ceil((fit.points[fit.points.length - 1].logS + 0.2) * 2) / 2 : 3)
          const minLogP = -4.2
          const maxLogP = 0

          const mapX = (ls: number) => ox + Math.max(0, Math.min(1, (ls - minLogS) / (maxLogS - minLogS))) * iw
          const mapY = (lp: number) => oy + ih - Math.max(0, Math.min(1, (lp - minLogP) / (maxLogP - minLogP))) * ih

          // Subtle decade grid lines
          ctx.strokeStyle = theme.fg
          ctx.globalAlpha = 0.1
          ctx.lineWidth = 1
          ctx.beginPath()
          for (let d = 1; d <= Math.floor(maxLogS); d++) {
            const gx = mapX(d)
            ctx.moveTo(gx, oy)
            ctx.lineTo(gx, oy + ih)
          }
          for (let d = -4; d <= -1; d++) {
            const gy = mapY(d)
            ctx.moveTo(ox, gy)
            ctx.lineTo(ox + iw, gy)
          }
          ctx.stroke()

          // Axes
          ctx.globalAlpha = 0.35
          ctx.beginPath()
          ctx.moveTo(ox, oy)
          ctx.lineTo(ox, oy + ih)
          ctx.lineTo(ox + iw, oy + ih)
          ctx.stroke()

          // Tick labels
          ctx.font = '8px monospace'
          ctx.fillStyle = theme.fg
          ctx.globalAlpha = 0.55
          ctx.textAlign = 'center'
          ctx.textBaseline = 'top'
          for (let d = 0; d <= Math.floor(maxLogS); d++) {
            ctx.fillText(`10^${d}`, mapX(d), oy + ih + 3)
          }
          ctx.textAlign = 'right'
          ctx.textBaseline = 'middle'
          ctx.fillText('1', ox - 3, mapY(0))
          ctx.fillText('-2', ox - 3, mapY(-2))
          ctx.fillText('-4', ox - 3, mapY(-4))

          // Fitted power-law line
          if (Number.isFinite(fit.slope) && Number.isFinite(fit.intercept)) {
            const x1 = minLogS
            const x2 = Math.min(maxLogS, fit.points[fit.points.length - 1]?.logS ?? maxLogS)
            const y1 = fit.intercept + fit.slope * x1
            const y2 = fit.intercept + fit.slope * x2
            ctx.strokeStyle = '#e85d4a'
            ctx.globalAlpha = 0.9
            ctx.lineWidth = 1.6
            ctx.beginPath()
            ctx.moveTo(mapX(x1), mapY(y1))
            ctx.lineTo(mapX(x2), mapY(y2))
            ctx.stroke()
          }

          // Empirical log-binned dots
          ctx.fillStyle = '#fff2c4'
          ctx.strokeStyle = '#d69a3a'
          ctx.lineWidth = 1
          ctx.globalAlpha = 0.95
          for (let i = 0; i < fit.points.length; i++) {
            const pt = fit.points[i]
            const cx = mapX(pt.logS)
            const cy = mapY(pt.logP)
            ctx.beginPath()
            ctx.arc(cx, cy, compact ? 2 : 2.4, 0, Math.PI * 2)
            ctx.fill()
            ctx.stroke()
          }

          // Slope annotation badge inside plot
          ctx.font = compact ? '8.5px monospace' : '9.5px monospace'
          ctx.textAlign = 'right'
          ctx.textBaseline = 'top'
          ctx.fillStyle = '#e85d4a'
          ctx.globalAlpha = 0.95
          ctx.fillText(
            Number.isFinite(fit.slope) ? `slope −τ = ${fit.slope.toFixed(2)}` : 'sampling…',
            ox + iw - 2,
            oy + 2,
          )
          ctx.fillStyle = theme.fg
          ctx.globalAlpha = 0.55
          ctx.fillText(`n=${totalAvalanches} max=${peakAvalancheSize}`, ox + iw - 2, oy + 14)
          ctx.globalAlpha = 1
        }
      },
    }
  },
}
