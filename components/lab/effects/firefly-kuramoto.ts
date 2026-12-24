import type { ControlSpec, EffectModule, Params } from '@/lib/lab/types'

/**
 * Kuramoto Coupled Oscillators — Synchronising Fireflies.
 *
 * LEFT (~68%): N fireflies drifting gently across a twilight meadow, each
 * flashing a luminous warm-amber halo as its phase θ_i mod 2π crosses 0.
 *
 * RIGHT (~32%): live phase-circle polar plot showing every unit phasor e^{iθ_i}
 * around the rim and the bold central order-parameter vector r·e^{iψ}, with a
 * live r(t) strip chart below.
 *
 * Natural frequencies ω_i follow a centred Lorentzian distribution of half-width
 * γ = spread, so raising coupling K past the critical threshold K_c = 2γ snaps
 * the coherence r from near 0 toward ~0.95.
 */

const TWO_PI = Math.PI * 2
const MAX_N = 140
const HIST = 160
const BASE_OMEGA = 2.6 // rad/s (~0.41 Hz calm meadow flash rhythm)

export const controls: ControlSpec[] = [
  { key: 'coupling', label: 'Coupling K', type: 'range', min: 0, max: 4.0, step: 0.1 },
  { key: 'spread', label: 'Freq. spread Δω', type: 'range', min: 0.1, max: 1.5, step: 0.05 },
  { key: 'count', label: 'Fireflies N', type: 'range', min: 30, max: 140, step: 10 },
  { key: 'speed', label: 'Speed', type: 'range', min: 0.3, max: 2.5, step: 0.1 },
]

export const defaults: Params = {
  coupling: 1.8,
  spread: 0.6,
  count: 80,
  speed: 1.0,
}

/**
 * Compute the complex Kuramoto order parameter:
 *   r * exp(i * psi) = (1 / N) * sum_j exp(i * theta_j)
 */
export function kuramotoOrderParameter(phases: ArrayLike<number>): { r: number; psi: number } {
  const n = phases.length
  if (n === 0) return { r: 0, psi: 0 }
  let cx = 0
  let cy = 0
  for (let i = 0; i < n; i++) {
    const th = phases[i]
    cx += Math.cos(th)
    cy += Math.sin(th)
  }
  cx /= n
  cy /= n
  return { r: Math.hypot(cx, cy), psi: Math.atan2(cy, cx) }
}

/**
 * Analytical Kuramoto critical coupling K_c = 2 * gamma for a Lorentzian
 * natural-frequency distribution g(ω) = (γ / π) / ((ω − ω₀)² + γ²).
 */
export function kuramotoCriticalK(gamma: number): number {
  if (!Number.isFinite(gamma) || gamma <= 0) return 0
  return 2 * gamma
}

function wrapSignedPi(angle: number): number {
  let a = angle % TWO_PI
  if (a > Math.PI) a -= TWO_PI
  else if (a < -Math.PI) a += TWO_PI
  return a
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

export const FireflyKuramoto: EffectModule = {
  controls,
  defaults,
  createRenderer(ctx, dims, theme = { bg: '#0a0a0c', fg: '#ececf0' }) {
    const { w, h } = dims
    const light = isLightHex(theme.bg)
    const accentAmber = light ? '#d97706' : '#fbbf24'
    const vectorColor = light ? '#ea580c' : '#ff7a59'

    // Pre-allocated oscillator state (zero per-frame allocations)
    const theta = new Float64Array(MAX_N)
    const zFreq = new Float64Array(MAX_N) // unit-scale centred Lorentzian quantiles
    const fx = new Float32Array(MAX_N) // normalised meadow position 0..1
    const fy = new Float32Array(MAX_N)
    const vx = new Float32Array(MAX_N)
    const vy = new Float32Array(MAX_N)

    const rHist = new Float32Array(HIST)
    let histHead = 0
    let histCount = 0
    let activeN = 0
    let lastT = 0

    // Layout geometry
    const compact = w < 220 || h < 130
    const pad = compact ? 6 : Math.max(8, Math.min(14, Math.round(w * 0.025)))
    const gap = compact ? 0 : Math.max(10, Math.min(16, Math.round(w * 0.028)))
    const availW = Math.max(1, w - pad * 2)
    const availH = Math.max(1, h - pad * 2)

    const meadowW = compact ? availW : Math.max(40, Math.floor((availW - gap) * 0.68))
    const meadow = { x: pad, y: pad, w: meadowW, h: availH }

    const rightX = meadow.x + meadow.w + gap
    const rightW = Math.max(0, w - pad - rightX)
    const circleAreaH = Math.max(1, Math.floor(availH * 0.58))
    const stripTop = pad + circleAreaH + 8
    const strip = {
      x: rightX,
      y: stripTop + 13,
      w: Math.max(1, rightW),
      h: Math.max(1, pad + availH - (stripTop + 13) - 2),
    }

    function initFireflies(n: number) {
      activeN = Math.max(1, Math.min(MAX_N, n))

      // Deterministic pseudo-random shuffle of stratified Lorentzian quantiles
      // so the empirical distribution closely matches Cauchy(gamma) at any N
      for (let i = 0; i < activeN; i++) {
        // Map (i + 0.5) / N into [0.035, 0.965] to match Cauchy core without extreme outliers
        const u = 0.035 + 0.93 * ((i + 0.5) / activeN)
        zFreq[i] = Math.tan(Math.PI * (u - 0.5))
      }
      // Fisher-Yates shuffle so spatial position and frequency are uncorrelated
      for (let i = activeN - 1; i > 0; i--) {
        const j = (Math.random() * (i + 1)) | 0
        const tmp = zFreq[i]
        zFreq[i] = zFreq[j]
        zFreq[j] = tmp
      }

      for (let i = 0; i < activeN; i++) {
        theta[i] = Math.random() * TWO_PI
        fx[i] = 0.06 + Math.random() * 0.88
        fy[i] = 0.08 + Math.random() * 0.80
        const ang = Math.random() * TWO_PI
        const spd = 0.015 + Math.random() * 0.022
        vx[i] = Math.cos(ang) * spd
        vy[i] = Math.sin(ang) * spd
      }
      rHist.fill(0)
      histHead = 0
      histCount = 0
    }

    function computeOrder(): { r: number; psi: number } {
      let cx = 0
      let cy = 0
      for (let i = 0; i < activeN; i++) {
        cx += Math.cos(theta[i])
        cy += Math.sin(theta[i])
      }
      cx /= activeN
      cy /= activeN
      return { r: Math.hypot(cx, cy), psi: Math.atan2(cy, cx) }
    }

    return {
      step(t, p) {
        if (w < 8 || h < 8) return
        const K = Math.max(0, Number(p.coupling ?? defaults.coupling))
        const spread = Math.max(0.05, Number(p.spread ?? defaults.spread))
        const count = Math.max(30, Math.min(MAX_N, Math.round(Number(p.count ?? defaults.count))))
        const speed = Math.max(0.1, Number(p.speed ?? defaults.speed))

        if (count !== activeN) {
          initFireflies(count)
          lastT = t
        }

        let dtMs = t - lastT
        lastT = t
        if (!(dtMs > 0) || dtMs > 50) dtMs = 16
        const dt = dtMs * 0.001 * speed

        // 2-substep mean-field Kuramoto integration:
        // dθ_i/dt = ω_i + K * r * sin(ψ - θ_i)
        const sub = 2
        const sdt = dt / sub
        let order = computeOrder()
        for (let s = 0; s < sub; s++) {
          order = computeOrder()
          const kr = K * order.r
          const psi = order.psi
          for (let i = 0; i < activeN; i++) {
            const omega = BASE_OMEGA + spread * zFreq[i]
            theta[i] += (omega + kr * Math.sin(psi - theta[i])) * sdt
            if (theta[i] > TWO_PI) theta[i] -= TWO_PI
            else if (theta[i] < 0) theta[i] += TWO_PI
          }
        }
        order = computeOrder()

        // Gentle twilight drift across the meadow
        const moveDt = dtMs * 0.001 * Math.min(1.5, speed)
        for (let i = 0; i < activeN; i++) {
          fx[i] += vx[i] * moveDt
          fy[i] += vy[i] * moveDt
          if (fx[i] < 0.05) {
            fx[i] = 0.05
            vx[i] = Math.abs(vx[i])
          } else if (fx[i] > 0.95) {
            fx[i] = 0.95
            vx[i] = -Math.abs(vx[i])
          }
          if (fy[i] < 0.07) {
            fy[i] = 0.07
            vy[i] = Math.abs(vy[i])
          } else if (fy[i] > 0.89) {
            fy[i] = 0.89
            vy[i] = -Math.abs(vy[i])
          }
        }

        // Push order parameter r(t) to strip chart ring buffer
        rHist[histHead] = order.r
        histHead = (histHead + 1) % HIST
        if (histCount < HIST) histCount++

        // ---- Draw background ----
        ctx.fillStyle = theme.bg
        ctx.fillRect(0, 0, w, h)

        // ---- Left: Twilight firefly meadow ----
        ctx.fillStyle = light ? '#131c2b' : '#090e17'
        ctx.fillRect(meadow.x, meadow.y, meadow.w, meadow.h)

        // Subtle dark-green twilight horizon band at the bottom of the meadow
        const grassH = Math.max(8, Math.round(meadow.h * 0.14))
        ctx.fillStyle = '#0e1b18'
        ctx.globalAlpha = 0.85
        ctx.fillRect(meadow.x, meadow.y + meadow.h - grassH, meadow.w, grassH)
        ctx.globalAlpha = 1

        // Draw each firefly: luminous warm-amber halo when θ_i mod 2π crosses 0
        const baseR = compact ? 1.8 : 2.3
        for (let i = 0; i < activeN; i++) {
          const d = wrapSignedPi(theta[i])
          // Asymmetric warm flash peaking right at θ = 0
          const sigma = d >= 0 ? 0.52 : 0.34
          const flash = Math.exp(-0.5 * (d / sigma) * (d / sigma))

          const px = meadow.x + fx[i] * meadow.w
          const py = meadow.y + fy[i] * meadow.h

          if (flash > 0.08) {
            // Outer warm amber halo
            ctx.fillStyle = '#f59e0b'
            ctx.globalAlpha = flash * 0.16
            ctx.beginPath()
            ctx.arc(px, py, baseR + flash * (compact ? 6 : 11), 0, TWO_PI)
            ctx.fill()

            // Inner golden bloom
            ctx.fillStyle = '#fbbf24'
            ctx.globalAlpha = flash * 0.42
            ctx.beginPath()
            ctx.arc(px, py, baseR + flash * (compact ? 3 : 5.2), 0, TWO_PI)
            ctx.fill()
          }

          // Firefly core dot (dim olive-amber between flashes, incandescent pale gold at flash peak)
          ctx.fillStyle = flash > 0.55 ? '#fef3c7' : '#fcd34d'
          ctx.globalAlpha = 0.18 + flash * 0.82
          ctx.beginPath()
          ctx.arc(px, py, baseR * (0.7 + 0.55 * flash), 0, TWO_PI)
          ctx.fill()
        }
        ctx.globalAlpha = 1

        // Meadow border
        ctx.strokeStyle = theme.fg
        ctx.globalAlpha = 0.2
        ctx.lineWidth = 1
        ctx.strokeRect(meadow.x + 0.5, meadow.y + 0.5, meadow.w - 1, meadow.h - 1)

        if (compact || rightW < 64) {
          ctx.globalAlpha = 1
          return
        }

        const narrow = w < 440
        const fontSize = narrow ? 9 : 10
        const kc = kuramotoCriticalK(spread)

        // Meadow HUD pill
        ctx.font = `${fontSize}px monospace`
        ctx.textAlign = 'left'
        ctx.textBaseline = 'top'
        const stateTag = K >= kc ? 'sync' : 'drift'
        const hud = narrow
          ? `K=${K.toFixed(1)} Kc=${kc.toFixed(1)} · ${stateTag}`
          : `Kuramoto · N=${activeN}   K=${K.toFixed(1)}   Kc=${kc.toFixed(2)}   ${stateTag}`
        const hudW = Math.min(meadow.w - 12, ctx.measureText(hud).width + 10)
        ctx.globalAlpha = 0.7
        ctx.fillStyle = '#090d14'
        ctx.fillRect(meadow.x + 6, meadow.y + 6, hudW, fontSize + 8)
        ctx.globalAlpha = 0.92
        ctx.fillStyle = '#ececf0'
        ctx.fillText(hud, meadow.x + 11, meadow.y + 10)
        ctx.globalAlpha = 1

        // ---- Right Top: Live phase-circle polar plot ----
        ctx.font = `${fontSize}px monospace`
        ctx.fillStyle = theme.fg
        ctx.globalAlpha = 0.78
        ctx.textAlign = 'left'
        ctx.textBaseline = 'top'
        ctx.fillText(narrow ? 'Phase circle' : 'Phase circle e^{iθ}', rightX, pad)

        const circleTop = pad + 14
        const availCircleH = Math.max(24, circleAreaH - 16)
        const radius = Math.max(14, Math.min(rightW * 0.44, availCircleH * 0.44))
        const ccx = rightX + rightW * 0.5
        const ccy = circleTop + availCircleH * 0.5

        // Unit circle and crosshairs
        ctx.strokeStyle = theme.fg
        ctx.globalAlpha = 0.14
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.moveTo(ccx - radius - 4, ccy)
        ctx.lineTo(ccx + radius + 4, ccy)
        ctx.moveTo(ccx, ccy - radius - 4)
        ctx.lineTo(ccx, ccy + radius + 4)
        ctx.stroke()

        ctx.globalAlpha = 0.3
        ctx.beginPath()
        ctx.arc(ccx, ccy, radius, 0, TWO_PI)
        ctx.stroke()

        // Flash threshold tick at θ = 0 (rightmost point on rim)
        ctx.strokeStyle = accentAmber
        ctx.globalAlpha = 0.85
        ctx.lineWidth = 1.5
        ctx.beginPath()
        ctx.moveTo(ccx + radius - 3, ccy)
        ctx.lineTo(ccx + radius + 4, ccy)
        ctx.stroke()

        // Every oscillator's unit phasor e^{iθ_i} on the rim
        for (let i = 0; i < activeN; i++) {
          const th = theta[i]
          const ox = ccx + Math.cos(th) * radius
          const oy = ccy - Math.sin(th) * radius
          const d = wrapSignedPi(th)
          const flash = Math.exp(-0.5 * (d / 0.45) * (d / 0.45))
          ctx.fillStyle = flash > 0.35 ? accentAmber : theme.fg
          ctx.globalAlpha = 0.35 + 0.65 * flash
          ctx.beginPath()
          ctx.arc(ox, oy, flash > 0.45 ? 2.4 : 1.7, 0, TWO_PI)
          ctx.fill()
        }

        // Bold central order-parameter vector r·e^{iψ}
        const vxEnd = ccx + order.r * Math.cos(order.psi) * radius
        const vyEnd = ccy - order.r * Math.sin(order.psi) * radius
        ctx.strokeStyle = vectorColor
        ctx.globalAlpha = 0.96
        ctx.lineWidth = 2.4
        ctx.beginPath()
        ctx.moveTo(ccx, ccy)
        ctx.lineTo(vxEnd, vyEnd)
        ctx.stroke()

        ctx.fillStyle = vectorColor
        ctx.beginPath()
        ctx.arc(vxEnd, vyEnd, 3.2, 0, TWO_PI)
        ctx.fill()

        // Centre dot
        ctx.fillStyle = theme.fg
        ctx.globalAlpha = 0.5
        ctx.beginPath()
        ctx.arc(ccx, ccy, 1.8, 0, TWO_PI)
        ctx.fill()

        // ---- Right Bottom: Live r(t) strip chart ----
        ctx.font = `${fontSize}px monospace`
        ctx.fillStyle = theme.fg
        ctx.globalAlpha = 0.78
        ctx.textAlign = 'left'
        ctx.textBaseline = 'top'
        ctx.fillText(`r(t) = ${order.r.toFixed(2)}`, strip.x, stripTop)

        ctx.strokeStyle = theme.fg
        ctx.globalAlpha = 0.14
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.moveTo(strip.x, strip.y + strip.h * 0.5)
        ctx.lineTo(strip.x + strip.w, strip.y + strip.h * 0.5)
        ctx.stroke()

        ctx.globalAlpha = 0.28
        ctx.beginPath()
        ctx.moveTo(strip.x, strip.y)
        ctx.lineTo(strip.x, strip.y + strip.h)
        ctx.lineTo(strip.x + strip.w, strip.y + strip.h)
        ctx.stroke()

        if (histCount > 1) {
          const oldest = histCount < HIST ? 0 : histHead
          ctx.strokeStyle = accentAmber
          ctx.globalAlpha = 0.95
          ctx.lineWidth = 1.8
          ctx.beginPath()
          for (let i = 0; i < histCount; i++) {
            const idx = (oldest + i) % HIST
            const xx = strip.x + (i / (HIST - 1)) * strip.w
            const yy = strip.y + strip.h * (1 - Math.max(0, Math.min(1, rHist[idx])))
            if (i === 0) ctx.moveTo(xx, yy)
            else ctx.lineTo(xx, yy)
          }
          ctx.stroke()
        }
        ctx.globalAlpha = 1
      },
    }
  },
}
