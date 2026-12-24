import type { ControlSpec, EffectModule, Params } from '@/lib/lab/types'

/**
 * Spatial Stochastic Lotka–Volterra Lattice.
 *
 * LEFT (~64%): 84×84 periodic lattice where empty soil (0), prey/rabbits (1,
 * emerald #34d399), and predators/foxes (2, vermilion #ff7a59) interact via
 * local random-sequential updates. Prey colonise adjacent empty cells at rate
 * preyBirth; predators eat adjacent prey and reproduce at rate predGain;
 * predators starve at rate predDeath. Spatial locality sustains chasing waves
 * and spiral fronts.
 *
 * RIGHT (~36%): live time-series population curves on top and a live
 * phase-space orbit (N_prey, N_pred) below.
 */

const L = 84
const CELLS = L * L
const HIST = 160

const EMPTY = 0
const PREY = 1
const PRED = 2

const PREY_RGB: readonly [number, number, number] = [52, 211, 153] // #34d399
const PRED_RGB: readonly [number, number, number] = [255, 122, 89] // #ff7a59
const SOIL_DARK: readonly [number, number, number] = [17, 21, 24]
const SOIL_LIGHT: readonly [number, number, number] = [31, 36, 40]

export const controls: ControlSpec[] = [
  { key: 'preyBirth', label: 'Prey birth', type: 'range', min: 0.08, max: 0.45, step: 0.01 },
  { key: 'predGain', label: 'Predation gain', type: 'range', min: 0.1, max: 0.6, step: 0.02 },
  { key: 'predDeath', label: 'Predator death', type: 'range', min: 0.04, max: 0.25, step: 0.01 },
  { key: 'speed', label: 'Speed', type: 'range', min: 1, max: 4, step: 1 },
]

export const defaults: Params = {
  preyBirth: 0.24,
  predGain: 0.34,
  predDeath: 0.11,
  speed: 2,
}

/**
 * Non-trivial coexistence equilibrium of the mean-field Lotka–Volterra system:
 *   dx/dt = alpha * x - beta * x * y
 *   dy/dt = delta * x * y - gamma * y
 * Returns { prey: gamma / delta, pred: alpha / beta } for positive rates.
 */
export function lotkaFixedPoint(
  alpha: number,
  beta: number,
  gamma: number,
  delta: number,
): { prey: number; pred: number } {
  if (
    !Number.isFinite(alpha) ||
    !Number.isFinite(beta) ||
    !Number.isFinite(gamma) ||
    !Number.isFinite(delta) ||
    alpha <= 0 ||
    beta <= 0 ||
    gamma <= 0 ||
    delta <= 0
  ) {
    return { prey: 0, pred: 0 }
  }
  return { prey: gamma / delta, pred: alpha / beta }
}

/** Count empty (0), prey (1), and predator (2) cells on a lattice. */
export function latticeCounts(grid: ArrayLike<number>): { empty: number; prey: number; pred: number } {
  let empty = 0
  let prey = 0
  let pred = 0
  for (let i = 0; i < grid.length; i++) {
    const v = grid[i]
    if (v === PREY) prey++
    else if (v === PRED) pred++
    else empty++
  }
  return { empty, prey, pred }
}

function isLightHex(hex: string): boolean {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim())
  if (!m) return false
  const n = parseInt(m[1], 16)
  const r = (n >> 16) & 255
  const g = (n >> 8) & 255
  const b = n & 255
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 140
}

export const PredatorPreyLattice: EffectModule = {
  controls,
  defaults,
  createRenderer(ctx, dims, theme = { bg: '#0a0a0c', fg: '#ececf0' }) {
    const { w, h, dpr } = dims
    const light = isLightHex(theme.bg)
    const soilRgb = light ? SOIL_LIGHT : SOIL_DARK
    const preyCurveColor = light ? '#059669' : '#34d399'
    const predCurveColor = light ? '#dc4c2e' : '#ff7a59'

    // Persistent 84×84 lattice + periodic neighbour wrap lookup
    const grid = new Uint8Array(CELLS)
    const wm = new Int32Array(L)
    const wp = new Int32Array(L)
    for (let i = 0; i < L; i++) {
      wm[i] = (i - 1 + L) % L
      wp[i] = (i + 1) % L
    }

    // Ring buffer for time-series and phase-space history
    const preyHist = new Float32Array(HIST)
    const predHist = new Float32Array(HIST)
    let histHead = 0
    let histCount = 0

    // Layout geometry (adapts cleanly down to narrow 360px and mini thumbnails)
    const compact = w < 220 || h < 130
    const pad = compact ? 6 : Math.max(8, Math.min(14, Math.round(w * 0.025)))
    const gap = compact ? 0 : Math.max(10, Math.min(16, Math.round(w * 0.028)))
    const availW = Math.max(1, w - pad * 2)
    const availH = Math.max(1, h - pad * 2)

    const leftMaxW = compact ? availW : Math.max(40, Math.floor((availW - gap) * 0.64))
    const latticeBox = {
      x: pad,
      y: pad,
      w: leftMaxW,
      h: availH,
    }

    const rightX = latticeBox.x + latticeBox.w + gap
    const rightW = Math.max(0, w - pad - rightX)
    const topPlotH = Math.max(1, Math.floor((availH - 12) * 0.48))
    const tsRect = {
      x: rightX,
      y: pad + 14,
      w: Math.max(1, rightW),
      h: Math.max(1, topPlotH - 16),
    }
    const phaseTop = pad + topPlotH + 12
    const phaseRect = {
      x: rightX,
      y: phaseTop + 14,
      w: Math.max(1, rightW),
      h: Math.max(1, pad + availH - (phaseTop + 14) - 10),
    }

    // Device-pixel ImageData for the lattice panel (zero per-frame allocations)
    const imgX = Math.round(latticeBox.x * dpr)
    const imgY = Math.round(latticeBox.y * dpr)
    const imgW = Math.max(1, Math.round(latticeBox.w * dpr))
    const imgH = Math.max(1, Math.round(latticeBox.h * dpr))
    const hasImageData =
      typeof ctx.createImageData === 'function' && typeof ctx.putImageData === 'function'
    const img = hasImageData ? ctx.createImageData(imgW, imgH) : null
    const imgData = img ? img.data : null
    if (imgData) {
      for (let i = 3; i < imgData.length; i += 4) imgData[i] = 255
    }

    const colOf = new Int32Array(imgW)
    for (let px = 0; px < imgW; px++) colOf[px] = Math.min(L - 1, ((px * L) / imgW) | 0)
    const rowOf = new Int32Array(imgH)
    for (let py = 0; py < imgH; py++) rowOf[py] = Math.min(L - 1, ((py * L) / imgH) | 0)

    let extinctSince = -1
    let seeded = false

    function seedLattice() {
      grid.fill(EMPTY)
      // Organic patches of prey and adjacent predator fronts seed chasing waves immediately
      for (let i = 0; i < CELLS; i++) {
        const r = Math.random()
        if (r < 0.36) grid[i] = PREY
        else if (r < 0.50) grid[i] = PRED
      }
      // Stamp 5 paired prey/predator nuclei to nucleate travelling fronts quickly
      for (let k = 0; k < 5; k++) {
        const cx = (Math.random() * L) | 0
        const cy = (Math.random() * L) | 0
        for (let dy = -6; dy <= 6; dy++) {
          for (let dx = -6; dx <= 6; dx++) {
            const d2 = dx * dx + dy * dy
            if (d2 > 36) continue
            const nx = (cx + dx + L) % L
            const ny = (cy + dy + L) % L
            if (dx > 0) grid[ny * L + nx] = PREY
            else if (d2 <= 18) grid[ny * L + nx] = PRED
          }
        }
      }
      histHead = 0
      histCount = 0
      extinctSince = -1
      seeded = true
    }

    function runSweep(preyBirth: number, predGain: number, predDeath: number) {
      for (let step = 0; step < CELLS; step++) {
        const x = (Math.random() * L) | 0
        const y = (Math.random() * L) | 0
        const idx = y * L + x
        const state = grid[idx]
        if (state === EMPTY) continue

        // Pick one of 4 periodic von Neumann neighbours
        const dir = (Math.random() * 4) | 0
        let nIdx: number
        if (dir === 0) nIdx = y * L + wm[x]
        else if (dir === 1) nIdx = y * L + wp[x]
        else if (dir === 2) nIdx = wm[y] * L + x
        else nIdx = wp[y] * L + x

        if (state === PREY) {
          if (grid[nIdx] === EMPTY && Math.random() < preyBirth) {
            grid[nIdx] = PREY
          }
        } else {
          // Predator: eat adjacent prey & reproduce, or diffuse gently, and face starvation
          if (grid[nIdx] === PREY) {
            if (Math.random() < predGain) {
              grid[nIdx] = PRED
            }
          } else if (grid[nIdx] === EMPTY && Math.random() < 0.14) {
            grid[nIdx] = PRED
            grid[idx] = EMPTY
            if (Math.random() < predDeath) grid[nIdx] = EMPTY
            continue
          }
          if (Math.random() < predDeath) {
            grid[idx] = EMPTY
          }
        }
      }
    }

    return {
      step(t, p) {
        if (w < 8 || h < 8) return
        if (!seeded) seedLattice()

        const preyBirth = Number(p.preyBirth ?? defaults.preyBirth)
        const predGain = Number(p.predGain ?? defaults.predGain)
        const predDeath = Number(p.predDeath ?? defaults.predDeath)
        const speed = Math.max(1, Math.min(4, Math.round(Number(p.speed ?? defaults.speed))))

        for (let s = 0; s < speed; s++) {
          runSweep(preyBirth, predGain, predDeath)
        }

        const counts = latticeCounts(grid)
        const preyFrac = counts.prey / CELLS
        const predFrac = counts.pred / CELLS

        // Auto-reseed smoothly if either species goes extinct
        if (counts.prey === 0 || counts.pred === 0) {
          if (extinctSince < 0) extinctSince = t
          else if (t - extinctSince > 450) {
            seedLattice()
          }
        } else {
          extinctSince = -1
        }

        preyHist[histHead] = preyFrac
        predHist[histHead] = predFrac
        histHead = (histHead + 1) % HIST
        if (histCount < HIST) histCount++

        // ---- Background ----
        ctx.fillStyle = theme.bg
        ctx.fillRect(0, 0, w, h)

        // ---- Left: Spatial lattice ----
        if (img && imgData) {
          let di = 0
          for (let py = 0; py < imgH; py++) {
            const rowBase = rowOf[py] * L
            for (let px = 0; px < imgW; px++) {
              const s = grid[rowBase + colOf[px]]
              const rgb = s === PREY ? PREY_RGB : s === PRED ? PRED_RGB : soilRgb
              imgData[di] = rgb[0]
              imgData[di + 1] = rgb[1]
              imgData[di + 2] = rgb[2]
              di += 4
            }
          }
          ctx.putImageData(img, imgX, imgY)
        } else {
          ctx.fillStyle = `rgb(${soilRgb[0]},${soilRgb[1]},${soilRgb[2]})`
          ctx.fillRect(latticeBox.x, latticeBox.y, latticeBox.w, latticeBox.h)
        }

        // Subtle border around lattice
        ctx.strokeStyle = theme.fg
        ctx.globalAlpha = 0.2
        ctx.lineWidth = 1
        ctx.strokeRect(latticeBox.x + 0.5, latticeBox.y + 0.5, latticeBox.w - 1, latticeBox.h - 1)
        ctx.globalAlpha = 1

        if (compact || rightW < 64) return

        const narrow = w < 440
        const fontSize = narrow ? 9 : 10

        // ---- Right Top: Live population time-series ----
        ctx.font = `${fontSize}px monospace`
        ctx.textAlign = 'left'
        ctx.textBaseline = 'top'
        ctx.fillStyle = theme.fg
        ctx.globalAlpha = 0.78
        ctx.fillText(narrow ? 'Populations' : 'Population N(t)', tsRect.x, pad)

        // Compact colour legend on the right of the header
        const legY = pad + 1
        ctx.textAlign = 'right'
        ctx.fillStyle = predCurveColor
        ctx.globalAlpha = 0.95
        ctx.fillText(`${Math.round(predFrac * 100)}%`, tsRect.x + tsRect.w, legY)
        const predLabelW = narrow ? 24 : 28
        ctx.fillStyle = preyCurveColor
        ctx.fillText(`${Math.round(preyFrac * 100)}%`, tsRect.x + tsRect.w - predLabelW, legY)
        ctx.textAlign = 'left'

        // Axes + faint guide lines
        ctx.strokeStyle = theme.fg
        ctx.globalAlpha = 0.14
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.moveTo(tsRect.x, tsRect.y + tsRect.h * 0.5)
        ctx.lineTo(tsRect.x + tsRect.w, tsRect.y + tsRect.h * 0.5)
        ctx.stroke()

        ctx.globalAlpha = 0.28
        ctx.beginPath()
        ctx.moveTo(tsRect.x, tsRect.y)
        ctx.lineTo(tsRect.x, tsRect.y + tsRect.h)
        ctx.lineTo(tsRect.x + tsRect.w, tsRect.y + tsRect.h)
        ctx.stroke()

        // Scale y-axis cleanly to 0..0.85 density
        const yMax = 0.85
        if (histCount > 1) {
          const oldest = histCount < HIST ? 0 : histHead

          // Prey curve
          ctx.strokeStyle = preyCurveColor
          ctx.globalAlpha = 0.95
          ctx.lineWidth = 1.6
          ctx.beginPath()
          for (let i = 0; i < histCount; i++) {
            const idx = (oldest + i) % HIST
            const xx = tsRect.x + (i / (HIST - 1)) * tsRect.w
            const yy = tsRect.y + tsRect.h * (1 - Math.min(1, preyHist[idx] / yMax))
            if (i === 0) ctx.moveTo(xx, yy)
            else ctx.lineTo(xx, yy)
          }
          ctx.stroke()

          // Predator curve
          ctx.strokeStyle = predCurveColor
          ctx.lineWidth = 1.6
          ctx.beginPath()
          for (let i = 0; i < histCount; i++) {
            const idx = (oldest + i) % HIST
            const xx = tsRect.x + (i / (HIST - 1)) * tsRect.w
            const yy = tsRect.y + tsRect.h * (1 - Math.min(1, predHist[idx] / yMax))
            if (i === 0) ctx.moveTo(xx, yy)
            else ctx.lineTo(xx, yy)
          }
          ctx.stroke()
        }

        // ---- Right Bottom: Live phase-space orbit (N_prey, N_pred) ----
        ctx.fillStyle = theme.fg
        ctx.globalAlpha = 0.78
        ctx.textAlign = 'left'
        ctx.textBaseline = 'top'
        ctx.fillText(narrow ? 'Phase orbit' : 'Phase orbit (prey, pred)', phaseRect.x, phaseTop)

        // Axes
        ctx.strokeStyle = theme.fg
        ctx.globalAlpha = 0.28
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.moveTo(phaseRect.x, phaseRect.y)
        ctx.lineTo(phaseRect.x, phaseRect.y + phaseRect.h)
        ctx.lineTo(phaseRect.x + phaseRect.w, phaseRect.y + phaseRect.h)
        ctx.stroke()

        const pMax = 0.75
        // Mean-field coexistence crosshair (adjusted for finite lattice capacity)
        const eq = lotkaFixedPoint(preyBirth, predGain, predDeath, predGain)
        const eqPrey = Math.min(1, eq.prey)
        const eqPred = Math.max(0, (preyBirth * (1 - eqPrey)) / (preyBirth + predGain))
        const eqX = phaseRect.x + Math.min(1, eqPrey / pMax) * phaseRect.w
        const eqY = phaseRect.y + phaseRect.h * (1 - Math.min(1, eqPred / pMax))
        ctx.strokeStyle = theme.fg
        ctx.globalAlpha = 0.2
        ctx.beginPath()
        ctx.moveTo(eqX - 4, eqY)
        ctx.lineTo(eqX + 4, eqY)
        ctx.moveTo(eqX, eqY - 4)
        ctx.lineTo(eqX, eqY + 4)
        ctx.stroke()

        if (histCount > 1) {
          const oldest = histCount < HIST ? 0 : histHead
          ctx.strokeStyle = theme.fg
          ctx.lineWidth = 1.4
          // Draw orbit in 4 fading segments for a clean comet tail without per-segment stroke spam
          const segs = 4
          for (let seg = 0; seg < segs; seg++) {
            const start = Math.floor((seg / segs) * (histCount - 1))
            const end = Math.floor(((seg + 1) / segs) * (histCount - 1))
            if (end <= start) continue
            ctx.globalAlpha = 0.18 + 0.65 * ((seg + 1) / segs)
            ctx.beginPath()
            for (let i = start; i <= end; i++) {
              const idx = (oldest + i) % HIST
              const xx = phaseRect.x + Math.min(1, preyHist[idx] / pMax) * phaseRect.w
              const yy = phaseRect.y + phaseRect.h * (1 - Math.min(1, predHist[idx] / pMax))
              if (i === start) ctx.moveTo(xx, yy)
              else ctx.lineTo(xx, yy)
            }
            ctx.stroke()
          }

          // Current orbit head dot
          const curX = phaseRect.x + Math.min(1, preyFrac / pMax) * phaseRect.w
          const curY = phaseRect.y + phaseRect.h * (1 - Math.min(1, predFrac / pMax))
          ctx.globalAlpha = 1
          ctx.fillStyle = predCurveColor
          ctx.beginPath()
          ctx.arc(curX, curY, 3, 0, Math.PI * 2)
          ctx.fill()
        }

        // Compact phase-space axis labels
        ctx.font = `${Math.max(8, fontSize - 1)}px monospace`
        ctx.globalAlpha = 0.6
        ctx.fillStyle = preyCurveColor
        ctx.textAlign = 'right'
        ctx.textBaseline = 'top'
        ctx.fillText('prey →', phaseRect.x + phaseRect.w, phaseRect.y + phaseRect.h + 2)
        ctx.fillStyle = predCurveColor
        ctx.textAlign = 'left'
        ctx.fillText('↑ pred', phaseRect.x + 3, phaseRect.y + 2)

        // Subtle lattice caption pill
        ctx.font = `${fontSize}px monospace`
        ctx.textAlign = 'left'
        ctx.textBaseline = 'top'
        const hud = narrow ? `${L}×${L} · P:${counts.prey} F:${counts.pred}` : `${L}×${L} lattice · prey ${counts.prey} · pred ${counts.pred}`
        const hudW = Math.min(latticeBox.w - 12, ctx.measureText(hud).width + 10)
        ctx.globalAlpha = 0.72
        ctx.fillStyle = '#0c0f12'
        ctx.fillRect(latticeBox.x + 6, latticeBox.y + 6, hudW, fontSize + 8)
        ctx.globalAlpha = 0.92
        ctx.fillStyle = '#ececf0'
        ctx.fillText(hud, latticeBox.x + 11, latticeBox.y + 10)
        ctx.globalAlpha = 1
      },
    }
  },
}
