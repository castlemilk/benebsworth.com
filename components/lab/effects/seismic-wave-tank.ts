import type { ControlSpec, EffectModule, Params } from '@/lib/lab/types'

/**
 * 2D Seismic Wave Tank — Acoustic Finite-Difference Wave Equation Solver.
 *
 * Solves ∂²u/∂t² = c(x,y)² ∇²u on a 140×90 grid divided into an upper crust
 * (c₁ = 1.0) and a deeper mantle (c₂ = velocityRatio · c₁) across a tuneable
 * horizontal or dipping Moho interface. A periodic Ricker wavelet source in the
 * upper crust launches circular wavefronts that refract at Snell's angle,
 * reflect back toward the surface, and generate critical head waves along the
 * Moho when c₂ > c₁.
 *
 * Renders a diverging Prussian-blue / warm-amber wavefield with crisp Moho
 * line, pulsing epicentre star, surface seismometer marker, and live surface
 * seismogram strip along the top edge.
 */

const NX = 140
const NY = 90
const CELLS = NX * NY
const DT = 0.27 // CFL-stable for all c2 <= 2.2: 2.2 * 0.27 = 0.594 < 1/√2 ≈ 0.707
const PULSE_PERIOD_STEPS = 340
const RICKER_F0 = 0.165
const RICKER_T0 = 8.5
const SEISMO_LEN = 180
const LUT_HALF = 256
const LUT_LEN = LUT_HALF * 2 + 1

export const controls: ControlSpec[] = [
  { key: 'velocityRatio', label: 'Velocity c₂/c₁', type: 'range', min: 0.5, max: 2.2, step: 0.05 },
  { key: 'interfaceDepth', label: 'Moho depth', type: 'range', min: 0.3, max: 0.75, step: 0.05 },
  { key: 'dipAngle', label: 'Dip angle', type: 'range', min: -20, max: 20, step: 2, unit: '°' },
  { key: 'damping', label: 'Damping', type: 'range', min: 0.001, max: 0.02, step: 0.001 },
]

export const defaults: Params = {
  velocityRatio: 1.65,
  interfaceDepth: 0.5,
  dipAngle: 0,
  damping: 0.004,
}

/**
 * Snell's law critical incidence angle (degrees) for a wave travelling from a
 * slower upper layer c1 into a faster lower layer c2:
 *   sin(θ_c) = c1 / c2.
 * Returns null if c1 <= 0, c2 <= 0, or c2 <= c1 (no critical refraction).
 */
export function snellCriticalAngleDeg(c1: number, c2: number): number | null {
  if (!Number.isFinite(c1) || !Number.isFinite(c2) || c1 <= 0 || c2 <= 0 || c2 <= c1) {
    return null
  }
  return (Math.asin(c1 / c2) * 180) / Math.PI
}

/**
 * Zero-phase Ricker (Mexican-hat) seismic wavelet:
 *   w(t) = (1 - 2 π² f₀² t²) · exp(-π² f₀² t²)
 */
export function rickerWavelet(t: number, f0: number): number {
  if (!Number.isFinite(t) || !Number.isFinite(f0)) return 0
  const a = Math.PI * f0 * t
  const a2 = a * a
  return (1 - 2 * a2) * Math.exp(-a2)
}

function buildWaveLut(baseRgb: readonly [number, number, number]): Uint8Array {
  // Diverging Prussian-blue (negative) <-> base geological tint <-> warm-amber (positive)
  const lut = new Uint8Array(LUT_LEN * 3)
  const negDeep: readonly [number, number, number] = [14, 77, 118] // Prussian blue
  const negPeak: readonly [number, number, number] = [96, 198, 248] // icy cyan highlight
  const posWarm: readonly [number, number, number] = [217, 119, 6] // burnt amber
  const posPeak: readonly [number, number, number] = [254, 226, 128] // luminous amber peak

  for (let i = 0; i < LUT_LEN; i++) {
    const v = (i - LUT_HALF) / LUT_HALF // -1 .. +1
    const mag = Math.abs(v)
    let r: number
    let g: number
    let b: number
    if (v < 0) {
      if (mag < 0.6) {
        const u = mag / 0.6
        r = baseRgb[0] + (negDeep[0] - baseRgb[0]) * u
        g = baseRgb[1] + (negDeep[1] - baseRgb[1]) * u
        b = baseRgb[2] + (negDeep[2] - baseRgb[2]) * u
      } else {
        const u = (mag - 0.6) / 0.4
        r = negDeep[0] + (negPeak[0] - negDeep[0]) * u
        g = negDeep[1] + (negPeak[1] - negDeep[1]) * u
        b = negDeep[2] + (negPeak[2] - negDeep[2]) * u
      }
    } else {
      if (mag < 0.6) {
        const u = mag / 0.6
        r = baseRgb[0] + (posWarm[0] - baseRgb[0]) * u
        g = baseRgb[1] + (posWarm[1] - baseRgb[1]) * u
        b = baseRgb[2] + (posWarm[2] - baseRgb[2]) * u
      } else {
        const u = (mag - 0.6) / 0.4
        r = posWarm[0] + (posPeak[0] - posWarm[0]) * u
        g = posWarm[1] + (posPeak[1] - posWarm[1]) * u
        b = posWarm[2] + (posPeak[2] - posWarm[2]) * u
      }
    }
    lut[i * 3] = Math.round(r)
    lut[i * 3 + 1] = Math.round(g)
    lut[i * 3 + 2] = Math.round(b)
  }
  return lut
}

const CRUST_LUT = buildWaveLut([20, 27, 36])
const MANTLE_LUT = buildWaveLut([13, 18, 25])

function isLightHex(hex: string): boolean {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim())
  if (!m) return false
  const n = parseInt(m[1], 16)
  const r = (n >> 16) & 255
  const g = (n >> 8) & 255
  const b = n & 255
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 140
}

function drawStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  points = 5,
) {
  ctx.beginPath()
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR
    const ang = (i * Math.PI) / points - Math.PI * 0.5
    const x = cx + Math.cos(ang) * r
    const y = cy + Math.sin(ang) * r
    if (i === 0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  }
  ctx.closePath()
}

export const SeismicWaveTank: EffectModule = {
  controls,
  defaults,
  createRenderer(ctx, dims, theme = { bg: '#0a0a0c', fg: '#ececf0' }) {
    const { w, h, dpr } = dims
    const light = isLightHex(theme.bg)
    const traceColor = light ? '#0369a1' : '#38bdf8'
    const accentAmber = light ? '#d97706' : '#fbbf24'

    // Layout: top seismogram strip + main wave tank below
    const compact = w < 220 || h < 130
    const pad = compact ? 4 : Math.max(8, Math.min(14, Math.round(w * 0.025)))
    const stripH = compact ? 0 : Math.max(44, Math.min(68, Math.round(h * 0.22)))
    const gap = compact ? 0 : 8

    const strip = {
      x: pad,
      y: pad,
      w: Math.max(1, w - pad * 2),
      h: stripH,
    }
    const tank = {
      x: pad,
      y: compact ? pad : pad + stripH + gap,
      w: Math.max(1, w - pad * 2),
      h: Math.max(1, h - pad * 2 - (compact ? 0 : stripH + gap)),
    }

    // Device-pixel ImageData for the wave tank (zero per-frame allocations)
    const imgX = Math.round(tank.x * dpr)
    const imgY = Math.round(tank.y * dpr)
    const imgW = Math.max(1, Math.round(tank.w * dpr))
    const imgH = Math.max(1, Math.round(tank.h * dpr))
    const hasImageData =
      typeof ctx.createImageData === 'function' && typeof ctx.putImageData === 'function'
    const img = hasImageData ? ctx.createImageData(imgW, imgH) : null
    const imgData = img ? img.data : null
    if (imgData) {
      for (let i = 3; i < imgData.length; i += 4) imgData[i] = 255
    }

    const colOf = new Int32Array(imgW)
    for (let px = 0; px < imgW; px++) colOf[px] = Math.min(NX - 1, ((px * NX) / imgW) | 0)
    const rowOf = new Int32Array(imgH)
    for (let py = 0; py < imgH; py++) rowOf[py] = Math.min(NY - 1, ((py * NY) / imgH) | 0)

    // Wavefield buffers + velocity model + absorbing sponge mask
    let uPrev = new Float32Array(CELLS)
    let uCurr = new Float32Array(CELLS)
    let uNext = new Float32Array(CELLS)
    const c2Dt2 = new Float32Array(CELLS)
    const isMantle = new Uint8Array(CELLS)
    const sponge = new Float32Array(CELLS)

    // Absorbing sponge on left, right, and bottom edges (top is a free surface)
    const padCells = 10
    for (let y = 0; y < NY; y++) {
      const db = NY - 1 - y < padCells ? (padCells - (NY - 1 - y)) / padCells : 0
      for (let x = 0; x < NX; x++) {
        const dl = x < padCells ? (padCells - x) / padCells : 0
        const dr = NX - 1 - x < padCells ? (padCells - (NX - 1 - x)) / padCells : 0
        const d = Math.max(dl, dr, db)
        sponge[y * NX + x] = 1 - 0.14 * d * d
      }
    }

    // Surface seismometer ring buffer
    const seismo = new Float32Array(SEISMO_LEN)
    let seismoHead = 0
    let seismoCount = 0

    let stepCount = 0
    let lastModelKey = ''
    let srcX = Math.round(NX * 0.34)
    let srcY = 14
    const recX = Math.round(NX * 0.74)
    const recY = 2

    function interfaceYAt(x: number, depthFrac: number, dipDeg: number): number {
      const slope = Math.tan((dipDeg * Math.PI) / 180)
      return depthFrac * NY + (x - NX * 0.5) * slope
    }

    function rebuildModel(velocityRatio: number, depthFrac: number, dipDeg: number) {
      const dt2 = DT * DT
      for (let x = 0; x < NX; x++) {
        const iy = interfaceYAt(x, depthFrac, dipDeg)
        for (let y = 0; y < NY; y++) {
          const idx = y * NX + x
          // Smooth 1.2-cell transition across tilted Moho prevents staircasing noise
          const blend = 0.5 + 0.5 * Math.tanh((y - iy) / 0.85)
          const c = 1.0 + (velocityRatio - 1.0) * blend
          c2Dt2[idx] = c * c * dt2
          isMantle[idx] = y >= iy ? 1 : 0
        }
      }
      srcX = Math.round(NX * 0.32)
      const mohoAtSrc = interfaceYAt(srcX, depthFrac, dipDeg)
      srcY = Math.max(6, Math.min(Math.round(mohoAtSrc) - 8, Math.round(NY * 0.2)))
    }

    function advanceSubstep(damping: number) {
      const damp = 1 - damping
      const cycleStep = stepCount % PULSE_PERIOD_STEPS
      const pulseT = cycleStep * DT - RICKER_T0
      const srcAmp = Math.abs(pulseT) < 12 ? rickerWavelet(pulseT, RICKER_F0) * 1.15 : 0

      // Interior 5-point acoustic finite difference
      for (let y = 1; y < NY - 1; y++) {
        const row = y * NX
        for (let x = 1; x < NX - 1; x++) {
          const idx = row + x
          const uc = uCurr[idx]
          const lap =
            uCurr[idx - 1] + uCurr[idx + 1] + uCurr[idx - NX] + uCurr[idx + NX] - 4 * uc
          const val = (2 * uc - uPrev[idx] * damp + c2Dt2[idx] * lap) * sponge[idx]
          uNext[idx] = val
        }
      }

      // Free surface along top edge (∂u/∂y = 0)
      for (let x = 1; x < NX - 1; x++) {
        uNext[x] = uNext[NX + x]
      }
      // Zero outer side and bottom rims
      for (let y = 0; y < NY; y++) {
        uNext[y * NX] = 0
        uNext[y * NX + NX - 1] = 0
      }
      for (let x = 0; x < NX; x++) {
        uNext[(NY - 1) * NX + x] = 0
      }

      // Inject smooth 3×3 Ricker wavelet source in the upper crust
      if (srcAmp !== 0) {
        const sIdx = srcY * NX + srcX
        uNext[sIdx] += srcAmp
        uNext[sIdx - 1] += srcAmp * 0.35
        uNext[sIdx + 1] += srcAmp * 0.35
        uNext[sIdx - NX] += srcAmp * 0.35
        uNext[sIdx + NX] += srcAmp * 0.35
      }

      // Rotate buffers without allocation
      const tmp = uPrev
      uPrev = uCurr
      uCurr = uNext
      uNext = tmp
      stepCount++
    }

    return {
      step(_t, p) {
        if (w < 8 || h < 8) return
        const velocityRatio = Math.max(0.5, Math.min(2.2, Number(p.velocityRatio ?? defaults.velocityRatio)))
        const interfaceDepth = Math.max(0.3, Math.min(0.75, Number(p.interfaceDepth ?? defaults.interfaceDepth)))
        const dipAngle = Math.max(-20, Math.min(20, Number(p.dipAngle ?? defaults.dipAngle)))
        const damping = Math.max(0.001, Math.min(0.02, Number(p.damping ?? defaults.damping)))

        const modelKey = `${velocityRatio.toFixed(2)}|${interfaceDepth.toFixed(2)}|${dipAngle.toFixed(0)}`
        if (modelKey !== lastModelKey) {
          rebuildModel(velocityRatio, interfaceDepth, dipAngle)
          lastModelKey = modelKey
        }

        // Advance 3 substeps per frame for fluid wave propagation
        for (let s = 0; s < 3; s++) {
          advanceSubstep(damping)
        }

        // Record surface seismometer amplitude
        seismo[seismoHead] = uCurr[recY * NX + recX]
        seismoHead = (seismoHead + 1) % SEISMO_LEN
        if (seismoCount < SEISMO_LEN) seismoCount++

        // ---- Background ----
        ctx.fillStyle = theme.bg
        ctx.fillRect(0, 0, w, h)

        // ---- Render diverging Prussian-blue / warm-amber wavefield ----
        const gain = 2.9
        if (img && imgData) {
          let di = 0
          for (let py = 0; py < imgH; py++) {
            const rowBase = rowOf[py] * NX
            for (let px = 0; px < imgW; px++) {
              const idx = rowBase + colOf[px]
              const v = Math.tanh(uCurr[idx] * gain)
              const li = (Math.round(v * LUT_HALF) + LUT_HALF) * 3
              const lut = isMantle[idx] ? MANTLE_LUT : CRUST_LUT
              imgData[di] = lut[li]
              imgData[di + 1] = lut[li + 1]
              imgData[di + 2] = lut[li + 2]
              di += 4
            }
          }
          ctx.putImageData(img, imgX, imgY)
        } else {
          ctx.fillStyle = '#141b24'
          ctx.fillRect(tank.x, tank.y, tank.w, tank.h)
        }

        const sxPx = tank.x + (srcX / (NX - 1)) * tank.w
        const syPx = tank.y + (srcY / (NY - 1)) * tank.h
        const rxPx = tank.x + (recX / (NX - 1)) * tank.w

        // ---- Crisp Moho interface line ----
        const yLeft = Math.max(0, Math.min(NY - 1, interfaceYAt(0, interfaceDepth, dipAngle)))
        const yRight = Math.max(0, Math.min(NY - 1, interfaceYAt(NX - 1, interfaceDepth, dipAngle)))
        ctx.strokeStyle = '#e2e8f0'
        ctx.globalAlpha = 0.65
        ctx.lineWidth = 1.4
        ctx.beginPath()
        ctx.moveTo(tank.x, tank.y + (yLeft / (NY - 1)) * tank.h)
        ctx.lineTo(tank.x + tank.w, tank.y + (yRight / (NY - 1)) * tank.h)
        ctx.stroke()

        // ---- Source epicentre star ----
        const cycleStep = stepCount % PULSE_PERIOD_STEPS
        const pulseT = cycleStep * DT - RICKER_T0
        const pulseGlow = Math.exp(-0.18 * pulseT * pulseT)
        if (pulseGlow > 0.05) {
          ctx.fillStyle = '#fbbf24'
          ctx.globalAlpha = 0.35 * pulseGlow
          ctx.beginPath()
          ctx.arc(sxPx, syPx, 8 + 7 * pulseGlow, 0, Math.PI * 2)
          ctx.fill()
        }
        ctx.fillStyle = '#fbbf24'
        ctx.globalAlpha = 0.96
        drawStar(ctx, sxPx, syPx, compact ? 4.5 : 6, compact ? 2 : 2.6, 5)
        ctx.fill()

        // ---- Surface seismometer marker ----
        ctx.fillStyle = '#38bdf8'
        ctx.globalAlpha = 0.95
        ctx.beginPath()
        ctx.moveTo(rxPx, tank.y + 7)
        ctx.lineTo(rxPx - 4.5, tank.y)
        ctx.lineTo(rxPx + 4.5, tank.y)
        ctx.closePath()
        ctx.fill()

        // Tank border
        ctx.strokeStyle = theme.fg
        ctx.globalAlpha = 0.22
        ctx.lineWidth = 1
        ctx.strokeRect(tank.x + 0.5, tank.y + 0.5, tank.w - 1, tank.h - 1)
        ctx.globalAlpha = 1

        if (compact) return

        const narrow = w < 440
        const fontSize = narrow ? 9 : 10

        // Layer labels inside tank (left margin, clear of Moho)
        ctx.font = `${fontSize}px monospace`
        ctx.textAlign = 'left'
        ctx.textBaseline = 'top'
        ctx.fillStyle = '#e2e8f0'
        ctx.globalAlpha = 0.72
        ctx.fillText('Crust c₁=1.00', tank.x + 7, tank.y + 6)
        ctx.textBaseline = 'bottom'
        ctx.fillText(`Mantle c₂=${velocityRatio.toFixed(2)}`, tank.x + 7, tank.y + tank.h - 6)

        // ---- Top Strip: Live Surface Seismogram ----
        ctx.strokeStyle = theme.fg
        ctx.globalAlpha = 0.2
        ctx.lineWidth = 1
        ctx.strokeRect(strip.x + 0.5, strip.y + 0.5, strip.w - 1, strip.h - 1)

        // Baseline
        const midY = strip.y + strip.h * 0.58
        ctx.globalAlpha = 0.14
        ctx.beginPath()
        ctx.moveTo(strip.x + 1, midY)
        ctx.lineTo(strip.x + strip.w - 1, midY)
        ctx.stroke()

        // Seismogram header + Snell critical angle readout
        const crit = snellCriticalAngleDeg(1.0, velocityRatio)
        const critLabel = crit !== null ? `θc=${crit.toFixed(1)}°` : 'no head wave'
        ctx.font = `${fontSize}px monospace`
        ctx.textAlign = 'left'
        ctx.textBaseline = 'top'
        ctx.fillStyle = theme.fg
        ctx.globalAlpha = 0.8
        ctx.fillText(narrow ? 'Seismogram' : 'Surface seismogram (▼)', strip.x + 6, strip.y + 4)

        ctx.textAlign = 'right'
        ctx.fillStyle = crit !== null ? accentAmber : theme.fg
        ctx.globalAlpha = 0.88
        ctx.fillText(critLabel, strip.x + strip.w - 6, strip.y + 4)

        // Trace curve
        if (seismoCount > 1) {
          const oldest = seismoCount < SEISMO_LEN ? 0 : seismoHead
          const traceAmp = (strip.h - 18) * 0.44
          ctx.strokeStyle = traceColor
          ctx.globalAlpha = 0.95
          ctx.lineWidth = 1.5
          ctx.beginPath()
          for (let i = 0; i < seismoCount; i++) {
            const idx = (oldest + i) % SEISMO_LEN
            const xx = strip.x + 4 + (i / (SEISMO_LEN - 1)) * Math.max(1, strip.w - 8)
            const clamped = Math.tanh(seismo[idx] * 3.2)
            const yy = midY - clamped * traceAmp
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
