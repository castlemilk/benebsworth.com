import type { ControlSpec, EffectModule, Params } from '@/lib/lab/types'

/**
 * Double-Slit Interference — 2D monochromatic wave tank (left ~72%) passing
 * through two finite-width slits onto a live vertical detector screen and
 * analytical intensity curve (right ~28%):
 *   I(θ) = cos²(π d sinθ / λ) · sinc²(π a sinθ / λ)
 * where sinc(u) = sin(u) / u (with sinc(0) = 1).
 *
 * The wave tank uses a reduced-resolution offscreen canvas for smooth 60fps
 * Huygens superposition across both finite-width apertures, aligned with the
 * detector screen so constructive beams meet the bright intensity peaks.
 */

export const controls: ControlSpec[] = [
  { key: 'wavelength', label: 'Wavelength λ', type: 'range', min: 14, max: 42, step: 1, unit: 'px' },
  { key: 'separation', label: 'Slit spacing d', type: 'range', min: 30, max: 140, step: 2, unit: 'px' },
  { key: 'slitWidth', label: 'Slit width a', type: 'range', min: 6, max: 36, step: 2, unit: 'px' },
  { key: 'showEnvelope', label: 'Diffraction envelope', type: 'toggle' },
]

export const defaults: Params = {
  wavelength: 24,
  separation: 72,
  slitWidth: 14,
  showEnvelope: true,
}

const TWO_PI = Math.PI * 2
const WAVELETS_PER_SLIT = 5
const TOTAL_WAVELETS = WAVELETS_PER_SLIT * 2
const OMEGA = 0.0062 // angular phase speed (rad/ms)

/**
 * Normalised double-slit intensity I(θ) / I₀ in [0, 1].
 *   I(θ) = cos²(π d sinθ / λ) · sinc²(π a sinθ / λ)
 */
export function doubleSlitIntensity(
  sinTheta: number,
  d: number,
  a: number,
  lambda: number,
): number {
  if (!(lambda > 0) || !Number.isFinite(sinTheta) || !Number.isFinite(d) || !Number.isFinite(a)) {
    return 0
  }
  const alpha = (Math.PI * d * sinTheta) / lambda
  const beta = (Math.PI * a * sinTheta) / lambda
  const cosA = Math.cos(alpha)
  const sincB = Math.abs(beta) < 1e-8 ? 1 : Math.sin(beta) / beta
  const intensity = cosA * cosA * sincB * sincB
  return intensity < 0 ? 0 : intensity > 1 ? 1 : intensity
}

function singleSlitEnvelope(sinTheta: number, a: number, lambda: number): number {
  if (!(lambda > 0)) return 0
  const beta = (Math.PI * a * sinTheta) / lambda
  const sincB = Math.abs(beta) < 1e-8 ? 1 : Math.sin(beta) / beta
  const v = sincB * sincB
  return v < 0 ? 0 : v > 1 ? 1 : v
}

function parseHexRgb(hex: string): [number, number, number] {
  let s = hex.trim().replace('#', '')
  if (s.length === 3) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2]
  if (s.length !== 6) return [10, 10, 12]
  const n = parseInt(s, 16)
  if (!Number.isFinite(n)) return [10, 10, 12]
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v
}

export const DoubleSlitInterference: EffectModule = {
  controls,
  defaults,
  createRenderer(ctx, dims, theme = { bg: '#0a0a0c', fg: '#ececf0' }) {
    const { w, h } = dims
    const bgRgb = parseHexRgb(theme.bg)
    const isDark = bgRgb[0] * 0.299 + bgRgb[1] * 0.587 + bgRgb[2] * 0.114 < 128

    // Wave colour endpoints (crest = bright cyan, trough = deep indigo/blue)
    const crestRgb: [number, number, number] = isDark ? [56, 189, 248] : [2, 132, 199]
    const troughRgb: [number, number, number] = isDark ? [30, 58, 138] : [147, 197, 253]

    // Layout: left ~72% wave tank, vertical heatmap strip, right ~28% intensity plot
    const tankW = Math.max(36, Math.round(w * 0.72))
    const barrierX = Math.max(10, Math.round(tankW * 0.22))
    const stripW = Math.max(5, Math.min(12, Math.round(w * 0.025)))
    const stripX = tankW
    const plotX = stripX + stripW + 6
    const plotW = Math.max(16, w - plotX - 10)
    const cy = h * 0.5

    // Scale spatial coordinates proportionally on short canvases so slits stay in view
    // while keeping d/λ and a/λ invariant.
    const geomScale = Math.min(1, h / 280)

    // Reduced-resolution offscreen buffer for smooth 60fps wave field rendering.
    const rw = Math.max(24, Math.min(190, Math.round(tankW * 0.52)))
    const rh = Math.max(20, Math.min(140, Math.round(h * 0.52)))
    const sxToTank = tankW / rw
    const syToTank = h / rh

    let off: HTMLCanvasElement | null = null
    let octx: CanvasRenderingContext2D | null = null
    let img: ImageData | null = null
    let data: Uint8ClampedArray | null = null

    if (typeof document !== 'undefined') {
      off = document.createElement('canvas')
      off.width = rw
      off.height = rh
      octx = off.getContext('2d')
      if (octx) {
        img = octx.createImageData(rw, rh)
        data = img.data
        for (let i = 3; i < data.length; i += 4) data[i] = 255
      }
    }

    // Pre-allocated wavelet y-coordinates in tank pixel space (zero per-frame alloc)
    const srcY = new Float32Array(TOTAL_WAVELETS)
    const invWavelets = 1 / TOTAL_WAVELETS

    return {
      step(t, p) {
        const lambda = (p.wavelength as number) || 24
        const d = (p.separation as number) || 72
        const a = (p.slitWidth as number) || 14
        const showEnvelope = Boolean(p.showEnvelope)

        // Scaled tank dimensions preserve exact physical ratios d/λ and a/λ
        const lambdaPx = Math.max(4, lambda * geomScale)
        const dPx = Math.min(h * 0.72, d * geomScale)
        const aPx = Math.min(dPx * 0.75, Math.max(2, a * geomScale))
        // Effective physical d & a used in analytical screen curve match the clamped tank slits
        const dEff = dPx / geomScale
        const aEff = aPx / geomScale

        const k = TWO_PI / lambdaPx
        const phase = t * OMEGA

        // Populate Huygens point sources evenly across both slits
        const y1 = cy - dPx * 0.5
        const y2 = cy + dPx * 0.5
        for (let i = 0; i < WAVELETS_PER_SLIT; i++) {
          const frac = WAVELETS_PER_SLIT > 1 ? i / (WAVELETS_PER_SLIT - 1) - 0.5 : 0
          const offset = frac * aPx
          srcY[i] = y1 + offset
          srcY[WAVELETS_PER_SLIT + i] = y2 + offset
        }

        // Fill background
        ctx.fillStyle = theme.bg
        ctx.fillRect(0, 0, w, h)

        // ── 1. Wave tank pixel field ──────────────────────────────────────────
        if (off && octx && img && data) {
          const barrierCol = Math.max(1, Math.min(rw - 2, Math.round(barrierX / sxToTank)))
          const attenScale = Math.max(20, (tankW - barrierX) * 0.35)
          const bgR = bgRgb[0]
          const bgG = bgRgb[1]
          const bgB = bgRgb[2]

          let di = 0
          for (let py = 0; py < rh; py++) {
            const wy = (py + 0.5) * syToTank
            for (let px = 0; px < rw; px++) {
              const wx = (px + 0.5) * sxToTank
              let psi = 0

              if (px < barrierCol) {
                // Incident monochromatic plane wave travelling right
                psi = 0.78 * Math.cos(k * (wx - barrierX) - phase)
              } else {
                // Superposition of Huygens cylindrical wavelets from both slits
                const dx = wx - barrierX
                const dx2 = dx * dx
                let sum = 0
                for (let s = 0; s < TOTAL_WAVELETS; s++) {
                  const dy = wy - srcY[s]
                  const r = Math.sqrt(dx2 + dy * dy)
                  const amp = 1 / Math.sqrt(1 + r / attenScale)
                  sum += Math.cos(k * r - phase) * amp
                }
                psi = sum * invWavelets * 1.45
              }

              // Soft clamp psi to [-1, 1]
              if (psi > 1) psi = 1
              else if (psi < -1) psi = -1

              if (psi >= 0) {
                const u = psi
                data[di] = Math.round(bgR + (crestRgb[0] - bgR) * u)
                data[di + 1] = Math.round(bgG + (crestRgb[1] - bgG) * u)
                data[di + 2] = Math.round(bgB + (crestRgb[2] - bgB) * u)
              } else {
                const u = -psi * (isDark ? 0.85 : 0.55)
                data[di] = Math.round(bgR + (troughRgb[0] - bgR) * u)
                data[di + 1] = Math.round(bgG + (troughRgb[1] - bgG) * u)
                data[di + 2] = Math.round(bgB + (troughRgb[2] - bgB) * u)
              }
              di += 4
            }
          }

          octx.putImageData(img, 0, 0)
          ctx.save()
          ctx.imageSmoothingEnabled = true
          ctx.drawImage(off, 0, 0, tankW, h)
          ctx.restore()
        }

        // Subtle centreline optical axis inside tank
        ctx.save()
        ctx.strokeStyle = theme.fg
        ctx.globalAlpha = 0.14
        ctx.lineWidth = 1
        ctx.setLineDash([3, 4])
        ctx.beginPath()
        ctx.moveTo(barrierX, cy)
        ctx.lineTo(w - 10, cy)
        ctx.stroke()
        ctx.setLineDash([])
        ctx.restore()

        // ── 2. Slit barrier with glowing apertures ────────────────────────────
        const wallW = Math.max(4, Math.min(7, Math.round(w * 0.011)))
        const wallX = barrierX - wallW * 0.5
        const s1Top = y1 - aPx * 0.5
        const s1Bot = y1 + aPx * 0.5
        const s2Top = y2 - aPx * 0.5
        const s2Bot = y2 + aPx * 0.5

        ctx.fillStyle = isDark ? '#1e222b' : '#334155'
        ctx.fillRect(wallX, 0, wallW, Math.max(0, s1Top))
        ctx.fillRect(wallX, s1Bot, wallW, Math.max(0, s2Top - s1Bot))
        ctx.fillRect(wallX, s2Bot, wallW, Math.max(0, h - s2Bot))

        // Crisp border edges on barrier segments
        ctx.strokeStyle = theme.fg
        ctx.globalAlpha = 0.35
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.moveTo(wallX + wallW, 0)
        ctx.lineTo(wallX + wallW, Math.max(0, s1Top))
        ctx.moveTo(wallX + wallW, s1Bot)
        ctx.lineTo(wallX + wallW, Math.max(s1Bot, s2Top))
        ctx.moveTo(wallX + wallW, s2Bot)
        ctx.lineTo(wallX + wallW, h)
        ctx.stroke()

        // Glowing slit apertures
        ctx.globalAlpha = 0.9
        ctx.fillStyle = '#38bdf8'
        ctx.fillRect(wallX + wallW * 0.25, s1Top, wallW * 0.5, Math.max(1.5, aPx))
        ctx.fillRect(wallX + wallW * 0.25, s2Top, wallW * 0.5, Math.max(1.5, aPx))
        ctx.globalAlpha = 1

        // ── 3. Vertical detector heatmap strip + analytical intensity curve ──
        const screenDist = Math.max(20, tankW - barrierX)
        const stepY = h > 180 ? 2 : 1

        // Detector heatmap strip (warm amber/orange glow proportional to I(θ))
        for (let y = 0; y < h; y += stepY) {
          const dy = y + stepY * 0.5 - cy
          const sinTheta = dy / Math.sqrt(screenDist * screenDist + dy * dy)
          const I = doubleSlitIntensity(sinTheta, dEff, aEff, lambda)
          const boost = Math.pow(I, 0.72) // gentle perceptual gamma lift
          if (isDark) {
            const r = Math.round(bgRgb[0] + (255 - bgRgb[0]) * boost)
            const g = Math.round(bgRgb[1] + (142 - bgRgb[1]) * boost + 95 * I * I)
            const b = Math.round(bgRgb[2] + (89 - bgRgb[2]) * boost + 110 * I * I * I)
            ctx.fillStyle = `rgb(${Math.min(255, r)},${Math.min(255, g)},${Math.min(255, b)})`
          } else {
            const r = Math.round(bgRgb[0] + (234 - bgRgb[0]) * boost)
            const g = Math.round(bgRgb[1] + (88 - bgRgb[1]) * boost)
            const b = Math.round(bgRgb[2] + (12 - bgRgb[2]) * boost)
            ctx.fillStyle = `rgb(${r},${g},${b})`
          }
          ctx.fillRect(stripX, y, stripW, stepY + 0.5)
        }

        // Detector screen border
        ctx.strokeStyle = theme.fg
        ctx.globalAlpha = 0.28
        ctx.lineWidth = 1
        ctx.strokeRect(stripX, 0.5, stripW, h - 1)
        ctx.globalAlpha = 1

        // Analytical intensity curve baseline at plotX
        ctx.strokeStyle = theme.fg
        ctx.globalAlpha = 0.2
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.moveTo(plotX, 0)
        ctx.lineTo(plotX, h)
        ctx.stroke()

        // Filled translucent area under I(θ)
        const curveSamples = Math.max(48, Math.min(240, Math.round(h)))
        ctx.beginPath()
        ctx.moveTo(plotX, 0)
        for (let i = 0; i <= curveSamples; i++) {
          const y = (i / curveSamples) * h
          const dy = y - cy
          const sinTheta = dy / Math.sqrt(screenDist * screenDist + dy * dy)
          const I = doubleSlitIntensity(sinTheta, dEff, aEff, lambda)
          ctx.lineTo(plotX + clamp01(I) * plotW, y)
        }
        ctx.lineTo(plotX, h)
        ctx.closePath()
        ctx.fillStyle = '#ff7a59'
        ctx.globalAlpha = isDark ? 0.2 : 0.16
        ctx.fill()

        // Dashed single-slit diffraction envelope sinc²(π a sinθ / λ)
        if (showEnvelope) {
          ctx.save()
          ctx.strokeStyle = isDark ? '#7dd3fc' : '#0284c7'
          ctx.globalAlpha = 0.72
          ctx.lineWidth = 1.25
          ctx.setLineDash([4, 4])
          ctx.beginPath()
          for (let i = 0; i <= curveSamples; i++) {
            const y = (i / curveSamples) * h
            const dy = y - cy
            const sinTheta = dy / Math.sqrt(screenDist * screenDist + dy * dy)
            const env = singleSlitEnvelope(sinTheta, aEff, lambda)
            const xx = plotX + clamp01(env) * plotW
            if (i === 0) ctx.moveTo(xx, y)
            else ctx.lineTo(xx, y)
          }
          ctx.stroke()
          ctx.setLineDash([])
          ctx.restore()
        }

        // Crisp double-slit intensity curve stroke
        ctx.strokeStyle = '#ff7a59'
        ctx.globalAlpha = 0.96
        ctx.lineWidth = 1.8
        ctx.beginPath()
        for (let i = 0; i <= curveSamples; i++) {
          const y = (i / curveSamples) * h
          const dy = y - cy
          const sinTheta = dy / Math.sqrt(screenDist * screenDist + dy * dy)
          const I = doubleSlitIntensity(sinTheta, dEff, aEff, lambda)
          const xx = plotX + clamp01(I) * plotW
          if (i === 0) ctx.moveTo(xx, y)
          else ctx.lineTo(xx, y)
        }
        ctx.stroke()
        ctx.globalAlpha = 1

        // ── 4. Compact responsive HUD ─────────────────────────────────────────
        if (w >= 200 && h >= 120) {
          const compact = w < 420
          ctx.font = compact ? '9px monospace' : '10px monospace'
          ctx.textAlign = 'left'
          ctx.textBaseline = 'top'

          const line1 = `λ=${lambda}  d=${d}  a=${a}`
          const line2 = `d/λ=${(dEff / lambda).toFixed(2)}  d/a=${(dEff / aEff).toFixed(1)}`
          const tw = Math.max(ctx.measureText(line1).width, ctx.measureText(line2).width)
          const pad = 6
          const boxW = Math.min(tankW - 12, tw + 12)
          const boxH = compact ? 27 : 30

          ctx.globalAlpha = 0.78
          ctx.fillStyle = theme.bg
          ctx.fillRect(pad, pad, boxW, boxH)
          ctx.globalAlpha = 0.92
          ctx.fillStyle = theme.fg
          ctx.fillText(line1, pad + 5, pad + 4)
          ctx.globalAlpha = 0.72
          ctx.fillText(line2, pad + 5, pad + (compact ? 15 : 16))

          // Plot header label (right panel)
          if (plotW >= 44) {
            ctx.textAlign = 'right'
            ctx.fillStyle = '#ff7a59'
            ctx.globalAlpha = 0.92
            ctx.fillText('I(θ)', w - 8, pad + 4)
            if (showEnvelope && plotW >= 68) {
              ctx.fillStyle = isDark ? '#7dd3fc' : '#0284c7'
              ctx.globalAlpha = 0.8
              ctx.fillText('sinc²', w - 8, pad + (compact ? 15 : 16))
            }
          }
          ctx.textAlign = 'left'
          ctx.globalAlpha = 1
        }
      },
    }
  },
}
