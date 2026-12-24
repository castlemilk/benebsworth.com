import type { ControlSpec, EffectModule, Params } from '@/lib/lab/types'

/**
 * Doppler Effect & Mach Cone — a wave source travelling horizontally at speed
 * v = M · c while emitting circular wavefront rings expanding at speed c.
 *
 * - Subsonic (M < 1): compressed blue-shifted rings ahead, stretched
 *   red-shifted rings behind, with f_front / f₀ = 1 / (1 − M) and
 *   f_back / f₀ = 1 / (1 + M).
 * - Sonic (M = 1): all forward crests pile up into a vertical caustic wall.
 * - Supersonic (M > 1): the source outruns its own wavefronts, forming a
 *   tangent Mach cone of half-angle μ = arcsin(1 / M).
 */

export const controls: ControlSpec[] = [
  { key: 'mach', label: 'Mach number M', type: 'range', min: 0, max: 2.2, step: 0.05 },
  { key: 'emitRate', label: 'Emit rate', type: 'range', min: 1, max: 6, step: 0.5, unit: 'Hz' },
  { key: 'showCone', label: 'Mach cone', type: 'toggle' },
  { key: 'speed', label: 'Speed', type: 'range', min: 0.3, max: 2.5, step: 0.1 },
]

export const defaults: Params = {
  mach: 1.35,
  emitRate: 3,
  showCone: true,
  speed: 1,
}

const MAX_RINGS = 110
const TWO_PI = Math.PI * 2
const HALF_PI = Math.PI * 0.5

/**
 * Mach cone half-angle μ = arcsin(1 / M) in degrees.
 * Returns null for subsonic speeds (M < 1) where no Mach cone forms.
 */
export function machAngleDeg(mach: number): number | null {
  if (!Number.isFinite(mach) || mach < 1) return null
  const invM = Math.min(1, 1 / mach)
  return (Math.asin(invM) * 180) / Math.PI
}

/**
 * Classical Doppler frequency ratios for a stationary observer directly ahead
 * of and directly behind a source moving at Mach number M = v / c.
 *   ahead  = 1 / (1 − M) for M < 1, else null (shock / supersonic)
 *   behind = 1 / (1 + M) for all M ≥ 0
 */
export function dopplerRatios(mach: number): { ahead: number | null; behind: number } {
  const m = Number.isFinite(mach) && mach > 0 ? mach : 0
  const behind = 1 / (1 + m)
  const ahead = m < 1 ? 1 / (1 - m) : null
  return { ahead, behind }
}

function parseHexRgb(hex: string): [number, number, number] {
  let s = hex.trim().replace('#', '')
  if (s.length === 3) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2]
  if (s.length !== 6) return [10, 10, 12]
  const n = parseInt(s, 16)
  if (!Number.isFinite(n)) return [10, 10, 12]
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

export const DopplerMachCone: EffectModule = {
  controls,
  defaults,
  createRenderer(ctx, dims, theme = { bg: '#0a0a0c', fg: '#ececf0' }) {
    const { w, h } = dims
    const bgRgb = parseHexRgb(theme.bg)
    const isDark = bgRgb[0] * 0.299 + bgRgb[1] * 0.587 + bgRgb[2] * 0.114 < 128

    // Wave speed c scales gently with canvas width so patterns read clearly at any size
    const waveC = Math.max(46, Math.min(104, w * 0.16))
    const cy = h * 0.52
    const maxRadius = Math.hypot(w, h) * 0.72
    const wrapMargin = Math.max(20, Math.min(36, w * 0.06))

    // Fixed ring buffer of wavefront circles (zero per-frame allocations)
    const ringX = new Float32Array(MAX_RINGS)
    const ringY = new Float32Array(MAX_RINGS)
    const ringR = new Float32Array(MAX_RINGS)
    const ringActive = new Uint8Array(MAX_RINGS)
    let ringHead = 0

    let srcX = w * 0.35
    let emitAcc = 0
    let lastT = 0
    let initialised = false

    function emitRing(x: number, y: number) {
      ringX[ringHead] = x
      ringY[ringHead] = y
      ringR[ringHead] = 0
      ringActive[ringHead] = 1
      ringHead = (ringHead + 1) % MAX_RINGS
    }

    function advanceSim(dt: number, mach: number, emitRate: number) {
      const v = mach * waveC
      if (mach < 0.005) {
        // Gently centre stationary source so concentric ripples sit balanced
        srcX += (w * 0.5 - srcX) * Math.min(1, dt * 3.5)
      } else {
        srcX += v * dt
        if (srcX > w + wrapMargin) {
          srcX = -wrapMargin
        }
      }

      for (let i = 0; i < MAX_RINGS; i++) {
        if (!ringActive[i]) continue
        ringR[i] += waveC * dt
        if (ringR[i] > maxRadius) ringActive[i] = 0
      }

      const period = 1 / Math.max(0.5, emitRate)
      emitAcc += dt
      let guard = 0
      while (emitAcc >= period && guard < 6) {
        emitAcc -= period
        emitRing(srcX, cy)
        guard++
      }
    }

    function warmStart(mach: number, emitRate: number) {
      ringActive.fill(0)
      ringHead = 0
      emitAcc = 0
      // Start slightly left so after pre-warming the source sits right-of-centre
      // with a full trail of expanding rings behind it.
      const warmupSec = 2.6
      if (mach < 0.005) {
        srcX = w * 0.5
      } else {
        const travel = mach * waveC * warmupSec
        const span = w + 2 * wrapMargin
        const targetX = w * 0.68
        srcX = ((((targetX - travel + wrapMargin) % span) + span) % span) - wrapMargin
      }
      const steps = 52
      const stepDt = warmupSec / steps
      for (let s = 0; s < steps; s++) {
        advanceSim(stepDt, mach, emitRate)
      }
    }

    const blueShiftColor = isDark ? '#38bdf8' : '#0284c7'
    const redShiftColor = isDark ? '#ff7a59' : '#e11d48'
    const coneColor = '#ff7a59'
    const ringNeutral = isDark ? '#94a3b8' : '#475569'

    return {
      step(t, p) {
        const mach = Math.max(0, Number(p.mach ?? defaults.mach))
        const emitRate = Math.max(0.5, Number(p.emitRate ?? defaults.emitRate))
        const showCone = Boolean(p.showCone)
        const speed = Math.max(0.1, Number(p.speed ?? defaults.speed))

        if (!initialised) {
          warmStart(mach, emitRate)
          initialised = true
          lastT = t
        } else {
          let dtMs = t - lastT
          lastT = t
          if (!(dtMs > 0) || dtMs > 60) dtMs = 16
          advanceSim(dtMs * 0.001 * speed, mach, emitRate)
        }

        // ── Background & subtle flight axis ───────────────────────────────────
        ctx.fillStyle = theme.bg
        ctx.fillRect(0, 0, w, h)

        ctx.save()
        ctx.strokeStyle = theme.fg
        ctx.globalAlpha = 0.1
        ctx.lineWidth = 1
        ctx.setLineDash([4, 6])
        ctx.beginPath()
        ctx.moveTo(0, cy)
        ctx.lineTo(w, cy)
        ctx.stroke()
        ctx.setLineDash([])
        ctx.restore()

        const isSonic = Math.abs(mach - 1) < 0.03
        const isSupersonic = mach >= 1.03
        const isSubsonic = mach > 0.02 && mach <= 0.97

        // ── Translucent Mach cone fill (supersonic) ───────────────────────────
        const muDeg = machAngleDeg(mach)
        if (showCone && isSupersonic && muDeg !== null) {
          const muRad = (muDeg * Math.PI) / 180
          const rayLen = Math.hypot(w, h) * 1.1
          const dx = -Math.cos(muRad) * rayLen
          const dy = Math.sin(muRad) * rayLen

          ctx.save()
          ctx.beginPath()
          ctx.moveTo(srcX, cy)
          ctx.lineTo(srcX + dx, cy - dy)
          ctx.lineTo(srcX + dx, cy + dy)
          ctx.closePath()
          ctx.fillStyle = coneColor
          ctx.globalAlpha = isDark ? 0.075 : 0.09
          ctx.fill()
          ctx.restore()
        }

        // ── Expanding wavefront rings ─────────────────────────────────────────
        ctx.lineWidth = 1.35
        for (let i = 0; i < MAX_RINGS; i++) {
          if (!ringActive[i]) continue
          const rx = ringX[i]
          const ry = ringY[i]
          const r = ringR[i]
          const life = 1 - r / maxRadius
          if (life <= 0) continue
          const alpha = Math.pow(life, 1.15) * (isDark ? 0.72 : 0.65)

          if (isSubsonic) {
            // Front compressed semicircle (blue-shifted)
            ctx.strokeStyle = blueShiftColor
            ctx.globalAlpha = alpha
            ctx.beginPath()
            ctx.arc(rx, ry, r, -HALF_PI, HALF_PI)
            ctx.stroke()

            // Rear stretched semicircle (red-shifted)
            ctx.strokeStyle = redShiftColor
            ctx.globalAlpha = alpha * 0.85
            ctx.beginPath()
            ctx.arc(rx, ry, r, HALF_PI, Math.PI * 1.5)
            ctx.stroke()
          } else {
            ctx.strokeStyle = isSupersonic || isSonic ? blueShiftColor : ringNeutral
            ctx.globalAlpha = alpha * 0.78
            ctx.beginPath()
            ctx.arc(rx, ry, r, 0, TWO_PI)
            ctx.stroke()
          }
        }
        ctx.globalAlpha = 1

        // ── Sonic boom caustic wall (M ≈ 1) ───────────────────────────────────
        if (showCone && isSonic) {
          const wallHalf = Math.min(h * 0.44, 150)
          ctx.save()
          ctx.strokeStyle = coneColor
          ctx.globalAlpha = 0.28
          ctx.lineWidth = 8
          ctx.beginPath()
          ctx.moveTo(srcX, cy - wallHalf)
          ctx.lineTo(srcX, cy + wallHalf)
          ctx.stroke()

          ctx.globalAlpha = 0.95
          ctx.lineWidth = 2
          ctx.setLineDash([6, 4])
          ctx.beginPath()
          ctx.moveTo(srcX, cy - wallHalf)
          ctx.lineTo(srcX, cy + wallHalf)
          ctx.stroke()
          ctx.setLineDash([])
          ctx.restore()
        }

        // ── Supersonic Mach cone tangent rays + half-angle arc ────────────────
        if (showCone && isSupersonic && muDeg !== null) {
          const muRad = (muDeg * Math.PI) / 180
          const rayLen = Math.hypot(w, h) * 1.1
          const dx = -Math.cos(muRad) * rayLen
          const dy = Math.sin(muRad) * rayLen

          ctx.save()
          ctx.strokeStyle = coneColor
          ctx.globalAlpha = 0.92
          ctx.lineWidth = 1.8
          ctx.setLineDash([6, 4])
          ctx.beginPath()
          ctx.moveTo(srcX, cy)
          ctx.lineTo(srcX + dx, cy - dy)
          ctx.moveTo(srcX, cy)
          ctx.lineTo(srcX + dx, cy + dy)
          ctx.stroke()
          ctx.setLineDash([])

          // Angle arc showing μ between backward axis (π) and upper ray (π + muRad)
          const arcR = Math.max(18, Math.min(34, w * 0.08))
          if (srcX > arcR + 14 && srcX < w - 8) {
            ctx.strokeStyle = theme.fg
            ctx.globalAlpha = 0.55
            ctx.lineWidth = 1.2
            ctx.beginPath()
            ctx.arc(srcX, cy, arcR, Math.PI, Math.PI + muRad)
            ctx.stroke()

            if (w >= 240) {
              ctx.font = '10px monospace'
              ctx.fillStyle = coneColor
              ctx.globalAlpha = 0.95
              ctx.textAlign = 'right'
              ctx.textBaseline = 'middle'
              const midAng = Math.PI + muRad * 0.5
              ctx.fillText(
                `μ=${muDeg.toFixed(1)}°`,
                srcX + Math.cos(midAng) * (arcR + 8),
                cy + Math.sin(midAng) * (arcR + 8),
              )
            }
          }
          ctx.restore()
        }

        // ── Moving wave source marker ─────────────────────────────────────────
        if (srcX >= -14 && srcX <= w + 14) {
          ctx.save()
          // Soft outer halo
          ctx.fillStyle = coneColor
          ctx.globalAlpha = 0.25
          ctx.beginPath()
          ctx.arc(srcX, cy, 9, 0, TWO_PI)
          ctx.fill()

          // Core dart or dot
          ctx.globalAlpha = 1
          ctx.fillStyle = isDark ? '#fff7ed' : '#0f172a'
          if (mach > 0.05) {
            ctx.beginPath()
            ctx.moveTo(srcX + 7, cy)
            ctx.lineTo(srcX - 5, cy - 4.2)
            ctx.lineTo(srcX - 2.5, cy)
            ctx.lineTo(srcX - 5, cy + 4.2)
            ctx.closePath()
            ctx.fill()
          } else {
            ctx.beginPath()
            ctx.arc(srcX, cy, 4, 0, TWO_PI)
            ctx.fill()
          }
          ctx.restore()
        }

        // ── Compact responsive HUD & Mach scale bar ───────────────────────────
        if (w >= 200 && h >= 120) {
          const compact = w < 420
          const ratios = dopplerRatios(mach)
          const regime =
            mach < 0.02
              ? 'stationary'
              : isSonic
                ? 'sonic boom'
                : isSupersonic
                  ? 'supersonic'
                  : 'subsonic'

          const line1 = `M = ${mach.toFixed(2)}   ${regime}`
          const line2 =
            isSupersonic && muDeg !== null
              ? `μ = ${muDeg.toFixed(1)}°   f_back/f₀ = ${ratios.behind.toFixed(2)}`
              : isSonic
                ? `caustic wall   μ = 90.0°   f_back/f₀ = ${ratios.behind.toFixed(2)}`
                : `f_front/f₀ = ${ratios.ahead !== null ? ratios.ahead.toFixed(2) : '∞'}   f_back/f₀ = ${ratios.behind.toFixed(2)}`

          ctx.font = compact ? '9px monospace' : '10px monospace'
          ctx.textAlign = 'left'
          ctx.textBaseline = 'top'
          const tw = Math.max(ctx.measureText(line1).width, ctx.measureText(line2).width)
          const boxW = Math.min(w - 16, tw + 12)
          const boxH = compact ? 28 : 30

          ctx.globalAlpha = 0.78
          ctx.fillStyle = theme.bg
          ctx.fillRect(8, 8, boxW, boxH)
          ctx.globalAlpha = 0.95
          ctx.fillStyle = theme.fg
          ctx.fillText(line1, 13, 12)
          ctx.globalAlpha = 0.8
          ctx.fillStyle = isSupersonic || isSonic ? coneColor : blueShiftColor
          ctx.fillText(line2, 13, compact ? 23 : 24)

          // Mach axis bar with M=1 sonic tick
          const barX = 12
          const barW = Math.min(150, w - 24)
          const barY = h - 14
          const barH = 4
          const frac = Math.min(1, mach / 2.2)
          const m1Frac = 1 / 2.2

          ctx.globalAlpha = 0.22
          ctx.fillStyle = theme.fg
          ctx.fillRect(barX, barY, barW, barH)
          ctx.globalAlpha = 0.92
          ctx.fillStyle = mach >= 1 ? coneColor : blueShiftColor
          ctx.fillRect(barX, barY, frac * barW, barH)
          ctx.globalAlpha = 0.85
          ctx.fillStyle = theme.fg
          ctx.fillRect(barX + m1Frac * barW - 1, barY - 3, 2, barH + 6)
          ctx.font = '8px monospace'
          ctx.fillText('M=1', barX + m1Frac * barW - 8, barY - 13)
          ctx.globalAlpha = 1
        }
      },
    }
  },
}
