import type { ControlSpec, EffectModule, Params } from '@/lib/lab/types'

/**
 * Galton Board (Quincunx) — staggered triangular grid of N peg rows (top 58%)
 * where falling beads deflect right with probability p and left with 1 − p,
 * accumulating into N + 1 histogram bins below (bottom 42%).
 *
 * Overlays both the exact discrete Binomial PMF B(N, p) dots and the smooth
 * De Moivre–Laplace Gaussian curve N(Np, Np(1 − p)), alongside live empirical
 * mean and standard deviation readouts.
 */

export const controls: ControlSpec[] = [
  { key: 'rows', label: 'Peg rows N', type: 'range', min: 6, max: 16, step: 1 },
  { key: 'bias', label: 'Right bias p', type: 'range', min: 0.15, max: 0.85, step: 0.05 },
  { key: 'dropRate', label: 'Drop rate', type: 'range', min: 1, max: 8, step: 1 },
  { key: 'showTheory', label: 'Theory overlay', type: 'toggle' },
]

export const defaults: Params = {
  rows: 12,
  bias: 0.5,
  dropRate: 4,
  showTheory: true,
}

const MAX_ROWS = 16
const MAX_BINS = MAX_ROWS + 1
const MAX_BEADS = 96
const MAX_LANDED = 1500
const REFRESH_HOLD_MS = 1600
const TWO_PI = Math.PI * 2
const SQRT_TWO_PI = Math.sqrt(TWO_PI)

/**
 * Exact Binomial probability mass function P(X = k) = C(n, k) p^k (1 − p)^(n − k).
 * Computed in log-space so it stays accurate and overflow-free for all n ≥ 0.
 */
export function binomialPmf(n: number, k: number, p: number): number {
  if (!Number.isInteger(n) || n < 0 || !Number.isInteger(k) || k < 0 || k > n) return 0
  if (!Number.isFinite(p) || p < 0 || p > 1) return 0
  if (p === 0) return k === 0 ? 1 : 0
  if (p === 1) return k === n ? 1 : 0

  const r = k < n - k ? k : n - k
  let logChoose = 0
  for (let i = 1; i <= r; i++) {
    logChoose += Math.log(n - r + i) - Math.log(i)
  }
  return Math.exp(logChoose + k * Math.log(p) + (n - k) * Math.log(1 - p))
}

/**
 * De Moivre–Laplace Gaussian approximation N(μ = np, σ² = np(1 − p)) evaluated at x.
 */
export function gaussianApprox(x: number, n: number, p: number): number {
  if (!Number.isFinite(x) || !Number.isFinite(n) || !Number.isFinite(p)) return 0
  const variance = n * p * (1 - p)
  if (!(variance > 0)) return 0
  const mu = n * p
  const sigma = Math.sqrt(variance)
  const z = (x - mu) / sigma
  return Math.exp(-0.5 * z * z) / (sigma * SQRT_TWO_PI)
}

function parseHexRgb(hex: string): [number, number, number] {
  let s = hex.trim().replace('#', '')
  if (s.length === 3) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2]
  if (s.length !== 6) return [10, 10, 12]
  const n = parseInt(s, 16)
  if (!Number.isFinite(n)) return [10, 10, 12]
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

export const GaltonBoard: EffectModule = {
  controls,
  defaults,
  createRenderer(ctx, dims, theme = { bg: '#0a0a0c', fg: '#ececf0' }) {
    const { w, h } = dims
    const bgRgb = parseHexRgb(theme.bg)
    const isDark = bgRgb[0] * 0.299 + bgRgb[1] * 0.587 + bgRgb[2] * 0.114 < 128

    // Fixed layout zones: top 58% peg board, bottom 42% histogram bins
    const showHud = w >= 200 && h >= 130
    const pegTop = showHud ? (w < 420 ? 38 : 30) : 10
    const splitY = Math.round(h * 0.58)
    const histTop = splitY + 6
    const histBot = h - (showHud ? 16 : 6)
    const histH = Math.max(20, histBot - histTop)
    const cx = w * 0.5

    // Pre-allocated bead pool & histogram buffers (zero per-frame allocations)
    const bActive = new Uint8Array(MAX_BEADS)
    const bRow = new Int32Array(MAX_BEADS) // current peg row (0..N), N = dropping into bin
    const bCol = new Int32Array(MAX_BEADS) // rights accumulated so far
    const bNextCol = new Int32Array(MAX_BEADS)
    const bProg = new Float32Array(MAX_BEADS) // 0..1 progress along current hop
    const bJitter = new Float32Array(MAX_BEADS)

    const counts = new Int32Array(MAX_BINS)
    const pegFlash = new Float32Array(MAX_ROWS * MAX_BINS)
    const pmfCache = new Float32Array(MAX_BINS)

    let totalLanded = 0
    let sumK = 0
    let sumK2 = 0
    let spawnAcc = 0
    let fullSinceMs = -1
    let lastKey = ''
    let lastT = 0

    function resetBoard(rows: number, bias: number) {
      bActive.fill(0)
      counts.fill(0)
      pegFlash.fill(0)
      totalLanded = 0
      sumK = 0
      sumK2 = 0
      spawnAcc = 0
      fullSinceMs = -1
      for (let k = 0; k <= rows; k++) {
        pmfCache[k] = binomialPmf(rows, k, bias)
      }
    }

    function spawnBead(bias: number) {
      for (let i = 0; i < MAX_BEADS; i++) {
        if (bActive[i]) continue
        bActive[i] = 1
        bRow[i] = 0
        bCol[i] = 0
        bNextCol[i] = Math.random() < bias ? 1 : 0
        bProg[i] = 0
        bJitter[i] = (Math.random() - 0.5) * 0.14
        pegFlash[0] = 1
        return
      }
    }

    return {
      step(t, p) {
        const rows = Math.max(6, Math.min(MAX_ROWS, Math.round(Number(p.rows ?? defaults.rows))))
        const bias = Math.max(0.15, Math.min(0.85, Number(p.bias ?? defaults.bias)))
        const dropRate = Math.max(1, Math.min(8, Number(p.dropRate ?? defaults.dropRate)))
        const showTheory = Boolean(p.showTheory)

        const key = `${rows}|${bias.toFixed(2)}`
        if (key !== lastKey) {
          resetBoard(rows, bias)
          // Launch an initial bead immediately so frame 0 shows motion from the hopper
          spawnBead(bias)
          lastKey = key
          lastT = t
        }

        let dtMs = t - lastT
        lastT = t
        if (!(dtMs > 0) || dtMs > 60) dtMs = 16
        const dt = dtMs * 0.001

        // Graceful auto-refresh after 1,500 beads so the board stays alive
        if (totalLanded >= MAX_LANDED) {
          if (fullSinceMs < 0) fullSinceMs = t
          else if (t - fullSinceMs >= REFRESH_HOLD_MS) {
            resetBoard(rows, bias)
            spawnBead(bias)
          }
        } else {
          // Spawn new beads at dropRate (scaled for brisk visual flow)
          const beadsPerSec = dropRate * 5.5
          spawnAcc += dt * beadsPerSec
          let spawned = 0
          while (spawnAcc >= 1 && spawned < 4 && totalLanded < MAX_LANDED) {
            spawnAcc -= 1
            spawnBead(bias)
            spawned++
          }
        }

        // Decay peg impact glow
        const flashDecay = Math.max(0, 1 - dt * 6.5)
        for (let i = 0; i < rows * MAX_BINS; i++) {
          if (pegFlash[i] > 0.01) pegFlash[i] *= flashDecay
          else pegFlash[i] = 0
        }

        // Advance active beads through peg hops
        const hopsPerSec = 5.2 + dropRate * 0.65
        for (let i = 0; i < MAX_BEADS; i++) {
          if (!bActive[i]) continue
          bProg[i] += dt * hopsPerSec
          while (bProg[i] >= 1) {
            bProg[i] -= 1
            const nextRow = bRow[i] + 1
            const landedCol = bNextCol[i]
            if (nextRow >= rows) {
              // Landed in bin `landedCol`
              bActive[i] = 0
              if (landedCol >= 0 && landedCol <= rows) {
                counts[landedCol] += 1
                totalLanded += 1
                sumK += landedCol
                sumK2 += landedCol * landedCol
              }
              break
            } else {
              bRow[i] = nextRow
              bCol[i] = landedCol
              bNextCol[i] = landedCol + (Math.random() < bias ? 1 : 0)
              pegFlash[nextRow * MAX_BINS + landedCol] = 1
            }
          }
        }

        // ── Geometry derived from rows & canvas dims ──────────────────────────
        const bins = rows + 1
        const boardPadX = Math.max(10, Math.round(w * 0.05))
        const maxBoardW = Math.min(w - boardPadX * 2, h * 1.45)
        const pitchX = maxBoardW / bins
        const pegSpanY = Math.max(24, splitY - pegTop - 10)
        const pitchY = pegSpanY / rows

        function pegPosX(row: number, col: number): number {
          return cx + (col - row * 0.5) * pitchX
        }
        function pegPosY(row: number): number {
          return pegTop + 8 + row * pitchY
        }
        function binCenterX(k: number): number {
          return cx + (k - rows * 0.5) * pitchX
        }

        // ── Clear background ──────────────────────────────────────────────────
        ctx.fillStyle = theme.bg
        ctx.fillRect(0, 0, w, h)

        // Subtle entry hopper above top peg
        ctx.strokeStyle = theme.fg
        ctx.globalAlpha = 0.25
        ctx.lineWidth = 1.2
        ctx.beginPath()
        ctx.moveTo(cx - 10, pegTop - 5)
        ctx.lineTo(cx - 3.5, pegTop + 3)
        ctx.moveTo(cx + 10, pegTop - 5)
        ctx.lineTo(cx + 3.5, pegTop + 3)
        ctx.stroke()

        // ── Draw staggered peg triangle ───────────────────────────────────────
        const pegR = Math.max(1.5, Math.min(3.1, pitchX * 0.115))
        for (let r = 0; r < rows; r++) {
          const py = pegPosY(r)
          for (let c = 0; c <= r; c++) {
            const px = pegPosX(r, c)
            const flash = pegFlash[r * MAX_BINS + c]
            if (flash > 0.05) {
              ctx.fillStyle = '#ff7a59'
              ctx.globalAlpha = 0.25 + flash * 0.7
              ctx.beginPath()
              ctx.arc(px, py, pegR + flash * 1.8, 0, TWO_PI)
              ctx.fill()
            }
            ctx.fillStyle = theme.fg
            ctx.globalAlpha = isDark ? 0.55 : 0.65
            ctx.beginPath()
            ctx.arc(px, py, pegR, 0, TWO_PI)
            ctx.fill()
          }
        }
        ctx.globalAlpha = 1

        // ── Draw falling glowing beads ────────────────────────────────────────
        const beadR = Math.max(2.1, Math.min(4.2, pitchX * 0.165))
        for (let i = 0; i < MAX_BEADS; i++) {
          if (!bActive[i]) continue
          const r = bRow[i]
          const c0 = bCol[i]
          const c1 = bNextCol[i]
          const u = bProg[i]

          const x0 = pegPosX(r, c0)
          const y0 = pegPosY(r)
          const x1 = r + 1 < rows ? pegPosX(r + 1, c1) : binCenterX(c1)
          const y1 = r + 1 < rows ? pegPosY(r + 1) : histTop

          // Smooth parabolic bounce off peg into the next row
          const bx = x0 + (x1 - x0) * u + bJitter[i] * pitchX * Math.sin(u * Math.PI)
          const arcLift = Math.sin(u * Math.PI) * Math.min(5, pitchY * 0.34)
          const by = y0 + (y1 - y0) * (u * u * 0.55 + u * 0.45) - arcLift

          // Soft halo
          ctx.fillStyle = '#ff7a59'
          ctx.globalAlpha = 0.26
          ctx.beginPath()
          ctx.arc(bx, by, beadR * 1.85, 0, TWO_PI)
          ctx.fill()

          // Bright core
          ctx.fillStyle = isDark ? '#fed7aa' : '#ea580c'
          ctx.globalAlpha = 0.96
          ctx.beginPath()
          ctx.arc(bx, by, beadR, 0, TWO_PI)
          ctx.fill()
        }
        ctx.globalAlpha = 1

        // ── Histogram bins + Binomial PMF & Gaussian overlay ──────────────────
        const histLeft = binCenterX(0) - pitchX * 0.5
        const histRight = binCenterX(rows) + pitchX * 0.5

        // Compute vertical probability scale from theoretical peak & empirical frequencies
        let peakProb = gaussianApprox(rows * bias, rows, bias)
        for (let k = 0; k <= rows; k++) {
          if (pmfCache[k] > peakProb) peakProb = pmfCache[k]
        }
        let maxEmp = 0
        if (totalLanded > 0) {
          for (let k = 0; k <= rows; k++) {
            const freq = counts[k] / totalLanded
            if (freq > maxEmp) maxEmp = freq
          }
        }
        // Keep the theoretical scale steady during the first few beads so early spikes don't crush the curve
        const effEmp = totalLanded >= 20 ? maxEmp : Math.min(maxEmp, peakProb * 1.35)
        const yMaxProb = Math.max(0.05, Math.max(peakProb, effEmp) * 1.18)

        // Bin dividers & floor
        ctx.strokeStyle = theme.fg
        ctx.globalAlpha = 0.16
        ctx.lineWidth = 1
        ctx.beginPath()
        for (let k = 0; k <= bins; k++) {
          const x = histLeft + k * pitchX
          ctx.moveTo(x, histTop)
          ctx.lineTo(x, histBot)
        }
        ctx.moveTo(histLeft, histBot)
        ctx.lineTo(histRight, histBot)
        ctx.stroke()

        // Empirical bars
        if (totalLanded > 0) {
          const barPad = Math.max(1, pitchX * 0.11)
          const barW = Math.max(2, pitchX - barPad * 2)
          for (let k = 0; k <= rows; k++) {
            if (counts[k] === 0) continue
            const freq = counts[k] / totalLanded
            const normH = Math.min(1, freq / yMaxProb)
            const barH = normH * histH
            const x = histLeft + k * pitchX + barPad
            const y = histBot - barH

            ctx.fillStyle = isDark ? '#a78bfa' : '#6366f1'
            ctx.globalAlpha = isDark ? 0.58 : 0.48
            ctx.fillRect(x, y, barW, barH)

            // Crisp top cap highlight
            ctx.fillStyle = isDark ? '#c4b5fd' : '#4f46e5'
            ctx.globalAlpha = 0.85
            ctx.fillRect(x, y, barW, Math.min(2, barH))
          }
        }
        ctx.globalAlpha = 1

        // Theory overlay: smooth De Moivre–Laplace Gaussian + exact Binomial PMF dots
        if (showTheory) {
          // Gaussian curve N(Np, Np(1 − p))
          ctx.strokeStyle = '#ff7a59'
          ctx.globalAlpha = 0.94
          ctx.lineWidth = 2
          ctx.beginPath()
          const samples = 72
          for (let s = 0; s <= samples; s++) {
            const xBin = -0.5 + (s / samples) * (rows + 1)
            const gVal = gaussianApprox(xBin, rows, bias)
            const px = binCenterX(xBin)
            const py = histBot - Math.min(1, gVal / yMaxProb) * histH
            if (s === 0) ctx.moveTo(px, py)
            else ctx.lineTo(px, py)
          }
          ctx.stroke()

          // Exact Binomial PMF dots
          const dotR = Math.max(2.2, Math.min(3.6, pitchX * 0.14))
          const dotColor = isDark ? '#38bdf8' : '#0284c7'
          for (let k = 0; k <= rows; k++) {
            const px = binCenterX(k)
            const py = histBot - Math.min(1, pmfCache[k] / yMaxProb) * histH
            ctx.fillStyle = theme.bg
            ctx.beginPath()
            ctx.arc(px, py, dotR + 1, 0, TWO_PI)
            ctx.fill()

            ctx.fillStyle = dotColor
            ctx.beginPath()
            ctx.arc(px, py, dotR, 0, TWO_PI)
            ctx.fill()
          }
        }
        ctx.globalAlpha = 1

        // ── Compact responsive HUD ────────────────────────────────────────────
        if (showHud) {
          const compact = w < 420
          const theoMu = rows * bias
          const theoSigma = Math.sqrt(rows * bias * (1 - bias))
          const empMu = totalLanded > 0 ? sumK / totalLanded : 0
          const empVar =
            totalLanded > 1 ? Math.max(0, sumK2 / totalLanded - empMu * empMu) : 0
          const empSigma = Math.sqrt(empVar)

          ctx.font = compact ? '9px monospace' : '10px monospace'
          ctx.textBaseline = 'top'

          if (compact) {
            // Two ultra-clean compact lines top-left so nothing clips at 360px
            const l1 = `n=${totalLanded}  N=${rows}  p=${bias.toFixed(2)}`
            const l2 =
              totalLanded > 0
                ? `x̄=${empMu.toFixed(2)} (μ ${theoMu.toFixed(1)})  s=${empSigma.toFixed(2)} (σ ${theoSigma.toFixed(2)})`
                : `μ=${theoMu.toFixed(2)}  σ=${theoSigma.toFixed(2)}`
            ctx.textAlign = 'left'
            ctx.fillStyle = theme.fg
            ctx.globalAlpha = 0.9
            ctx.fillText(l1, 8, 7)
            ctx.globalAlpha = 0.72
            ctx.fillText(l2, 8, 19)
          } else {
            // Left: count & board params; Right: empirical vs theoretical moments
            ctx.textAlign = 'left'
            ctx.fillStyle = theme.fg
            ctx.globalAlpha = 0.9
            ctx.fillText(`n = ${totalLanded}   N = ${rows}   p = ${bias.toFixed(2)}`, 10, 8)

            ctx.textAlign = 'right'
            const statLine =
              totalLanded > 0
                ? `k̄ = ${empMu.toFixed(2)} (Np ${theoMu.toFixed(1)})   s = ${empSigma.toFixed(2)} (σ ${theoSigma.toFixed(2)})`
                : `Np = ${theoMu.toFixed(2)}   σ = ${theoSigma.toFixed(2)}`
            ctx.globalAlpha = 0.85
            ctx.fillText(statLine, w - 10, 8)
          }

          // Bottom compact legend
          ctx.font = '8.5px monospace'
          ctx.textBaseline = 'bottom'
          ctx.textAlign = 'left'
          ctx.fillStyle = theme.fg
          ctx.globalAlpha = 0.45
          ctx.fillText('0', histLeft + 2, h - 3)
          ctx.textAlign = 'right'
          ctx.fillText(`${rows}`, histRight - 2, h - 3)
          if (showTheory && w >= 280) {
            ctx.textAlign = 'center'
            ctx.fillStyle = '#ff7a59'
            ctx.globalAlpha = 0.85
            ctx.fillText('─ N(Np, Np(1−p))   • B(N, p)', cx, h - 3)
          }
          ctx.textAlign = 'left'
          ctx.textBaseline = 'top'
          ctx.globalAlpha = 1
        }
      },
    }
  },
}
