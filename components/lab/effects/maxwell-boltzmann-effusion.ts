import type { ControlSpec, EffectModule, Params } from '@/lib/lab/types'

/**
 * Maxwell–Boltzmann Effusion — Graham's Law in a Two-Chamber Gas Box.
 *
 * LEFT (~64%): two chambers divided by a central vertical barrier with a
 * tuneable pinhole aperture. The left chamber starts loaded with an equal
 * 50/50 mixture of light gas (He, m₁ = 4 u, cyan) and heavy gas (m₂ = 16..84 u,
 * warm coral-amber) at the same kinetic temperature:
 *   ½ m₁ ⟨v₁²⟩ = ½ m₂ ⟨v₂²⟩   ⇒   v₁ / v₂ = √(m₂ / m₁).
 * Because faster light molecules strike the pinhole more often, the initial
 * effusion into the vacuum chamber on the right is enriched by √(m₂ / m₁).
 *
 * RIGHT (~36%): live strip chart tracking the enrichment ratio
 * (N_light / N_heavy)_right against Graham's theoretical initial ratio
 * √(m₂ / m₁) and the 1.0 equilibrium baseline. Once the chambers equilibrate,
 * the right chamber re-evacuates cleanly so the separation replays.
 */

export const controls: ControlSpec[] = [
  { key: 'heavyMass', label: 'Heavy mass m₂ (u)', type: 'range', min: 16, max: 84, step: 4 },
  { key: 'aperture', label: 'Pinhole size (px)', type: 'range', min: 12, max: 60, step: 4 },
  { key: 'temperature', label: 'Temperature', type: 'range', min: 0.5, max: 2.5, step: 0.1 },
  { key: 'count', label: 'Molecules / species', type: 'range', min: 30, max: 90, step: 10 },
]

export const defaults: Params = {
  heavyMass: 40,
  aperture: 28,
  temperature: 1.2,
  count: 60,
}

const LIGHT_MASS = 4 // Helium (4 u)
const LIGHT_COLOR = '#00b4d8'
const HEAVY_COLOR = '#ff7a59'
const TRACE_CAP = 180
const MAX_PARTICLES = 180 // 90 per species * 2
const R_LIGHT = 2.6
const R_HEAVY = 4.0
const WALL_HALF = 2.5
const BASE_V_HE = 118 // px/s RMS speed scale for He at T = 1.0

/**
 * Graham's law theoretical effusion rate ratio R_light / R_heavy = √(mHeavy / mLight).
 */
export function grahamRateRatio(mLight: number, mHeavy: number): number {
  if (!(mLight > 0) || !(mHeavy > 0)) return Number.NaN
  return Math.sqrt(mHeavy / mLight)
}

/**
 * Ratio of RMS speeds at equal kinetic temperature:
 * v_rms,1 / v_rms,2 = √(mHeavy / mLight).
 */
export function rmsSpeedRatio(mLight: number, mHeavy: number): number {
  if (!(mLight > 0) || !(mHeavy > 0)) return Number.NaN
  return Math.sqrt(mHeavy / mLight)
}

function gasFormula(mass: number): string {
  if (mass === 16) return 'CH₄'
  if (mass === 20) return 'Ne'
  if (mass === 28) return 'N₂'
  if (mass === 32) return 'O₂'
  if (mass === 40) return 'Ar'
  if (mass === 44) return 'CO₂'
  if (mass === 64) return 'SO₂'
  if (mass === 84) return 'Kr'
  return `${mass}u`
}

export const MaxwellBoltzmannEffusion: EffectModule = {
  controls,
  defaults,
  createRenderer(ctx, dims, theme = { bg: '#0a0a0c', fg: '#ececf0' }) {
    const { w, h } = dims

    const compact = w < 440
    const pad = compact ? 10 : 14
    const gap = compact ? 10 : 16
    const boxW = Math.max(60, Math.floor((w - pad * 2 - gap) * 0.64))
    const rightX = pad + boxW + gap
    const rightW = Math.max(40, w - rightX - pad)

    const box = { x: pad, y: pad, w: boxW, h: Math.max(60, h - pad * 2) }
    const wallX = box.x + box.w * 0.5
    const hudH = compact ? 44 : 48
    const plotTop = pad + hudH + 14
    const plotBot = h - pad - 18
    const plot = {
      x: rightX,
      y: plotTop,
      w: rightW,
      h: Math.max(36, plotBot - plotTop),
    }

    // Pre-allocated particle arrays (zero per-frame allocations)
    const px = new Float32Array(MAX_PARTICLES)
    const py = new Float32Array(MAX_PARTICLES)
    const vx = new Float32Array(MAX_PARTICLES)
    const vy = new Float32Array(MAX_PARTICLES)
    const isLight = new Uint8Array(MAX_PARTICLES)
    const pr = new Float32Array(MAX_PARTICLES)

    // Strip chart history of live enrichment ratio
    const ratioHist = new Float32Array(TRACE_CAP)
    let histLen = 0
    let lastSampleMs = 0

    let totalN = 120
    let lastKey = ''
    let lastTemp = 1.2
    let lastT = 0
    let eqHoldStartMs = -1
    let evacFlashUntilMs = -1

    function sampleRayleighSpeed(sigma: number): number {
      const u = Math.max(1e-6, 1 - Math.random())
      return sigma * Math.sqrt(-2 * Math.log(u))
    }

    function resetChambers(perSpecies: number, heavyMass: number, temp: number, tNow: number) {
      const count = Math.max(10, Math.min(MAX_PARTICLES / 2, perSpecies))
      totalN = count * 2
      // 2D Rayleigh σ = v_rms / √2; v_rms ∝ √(T / m)
      const sigmaLight = BASE_V_HE * Math.sqrt(temp * 0.5)
      const sigmaHeavy = sigmaLight / grahamRateRatio(LIGHT_MASS, heavyMass)

      const leftMinX = box.x + R_HEAVY + 2
      const leftMaxX = wallX - WALL_HALF - R_HEAVY - 2
      const spanX = Math.max(4, leftMaxX - leftMinX)
      const minY = box.y + R_HEAVY + 2
      const spanY = Math.max(4, box.h - (R_HEAVY + 2) * 2)

      for (let i = 0; i < totalN; i++) {
        const light = i < count
        isLight[i] = light ? 1 : 0
        pr[i] = light ? R_LIGHT : R_HEAVY
        px[i] = leftMinX + Math.random() * spanX
        py[i] = minY + Math.random() * spanY
        const speed = sampleRayleighSpeed(light ? sigmaLight : sigmaHeavy)
        const ang = Math.random() * Math.PI * 2
        vx[i] = Math.cos(ang) * speed
        vy[i] = Math.sin(ang) * speed
      }

      histLen = 0
      lastSampleMs = tNow
      eqHoldStartMs = -1
      lastTemp = temp
    }

    return {
      step(t, p) {
        const heavyMass = Math.max(16, Math.min(84, Math.round((p.heavyMass as number) || 40)))
        const aperture = Math.max(12, Math.min(60, (p.aperture as number) || 28))
        const temp = Math.max(0.5, Math.min(2.5, (p.temperature as number) || 1.2))
        const perSpecies = Math.max(30, Math.min(90, Math.round((p.count as number) || 60)))

        const key = `${heavyMass}|${perSpecies}|${w}|${h}`
        if (key !== lastKey) {
          resetChambers(perSpecies, heavyMass, temp, t)
          lastKey = key
          lastT = t
        }

        if (w < 120 || h < 80) {
          ctx.fillStyle = theme.bg
          ctx.fillRect(0, 0, w, h)
          return
        }

        // Live temperature scaling preserves positions and exact kinetic ratio
        if (temp !== lastTemp && lastTemp > 0) {
          const factor = Math.sqrt(temp / lastTemp)
          for (let i = 0; i < totalN; i++) {
            vx[i] *= factor
            vy[i] *= factor
          }
          lastTemp = temp
        }

        let dtMs = t - lastT
        lastT = t
        if (!(dtMs > 0) || dtMs > 50) dtMs = 16
        const dt = dtMs * 0.001

        const clampedGap = Math.min(aperture, box.h - 20)
        const gapTop = box.y + (box.h - clampedGap) * 0.5
        const gapBot = gapTop + clampedGap
        const wallLeft = wallX - WALL_HALF
        const wallRight = wallX + WALL_HALF

        // Substeps prevent fast He molecules from tunnelling through the central wall
        const substeps = 4
        const sdt = dt / substeps
        const bMinX = box.x
        const bMaxX = box.x + box.w
        const bMinY = box.y
        const bMaxY = box.y + box.h

        for (let s = 0; s < substeps; s++) {
          for (let i = 0; i < totalN; i++) {
            const r = pr[i]
            const prevX = px[i]
            let nx = prevX + vx[i] * sdt
            let ny = py[i] + vy[i] * sdt

            // Outer chamber walls
            if (nx < bMinX + r) {
              nx = bMinX + r
              vx[i] = Math.abs(vx[i])
            } else if (nx > bMaxX - r) {
              nx = bMaxX - r
              vx[i] = -Math.abs(vx[i])
            }
            if (ny < bMinY + r) {
              ny = bMinY + r
              vy[i] = Math.abs(vy[i])
            } else if (ny > bMaxY - r) {
              ny = bMaxY - r
              vy[i] = -Math.abs(vy[i])
            }

            // Central barrier wall + pinhole aperture
            const inGapY = ny >= gapTop + r && ny <= gapBot - r
            const overlapsWallX = nx + r > wallLeft && nx - r < wallRight
            if (overlapsWallX) {
              if (!inGapY) {
                // Came from left side of wall
                if (prevX <= wallLeft) {
                  nx = wallLeft - r
                  vx[i] = -Math.abs(vx[i])
                } else if (prevX >= wallRight) {
                  nx = wallRight + r
                  vx[i] = Math.abs(vx[i])
                } else {
                  // Inside pinhole throat hitting top or bottom lip
                  if (ny < gapTop + r) {
                    ny = gapTop + r
                    vy[i] = Math.abs(vy[i])
                  } else if (ny > gapBot - r) {
                    ny = gapBot - r
                    vy[i] = -Math.abs(vy[i])
                  }
                }
              }
            }

            px[i] = nx
            py[i] = ny
          }
        }

        // Count molecules in the right (effusion) chamber
        let rightLight = 0
        let rightHeavy = 0
        for (let i = 0; i < totalN; i++) {
          if (px[i] > wallX) {
            if (isLight[i] === 1) rightLight++
            else rightHeavy++
          }
        }

        const grahamTarget = grahamRateRatio(LIGHT_MASS, heavyMass)
        // Smoothly defined live ratio once at least 1 heavy molecule has crossed
        // (or cap gently at 1.4 × theoretical while heavy = 0 and light >= 2)
        let liveRatio = Number.NaN
        if (rightHeavy > 0) {
          liveRatio = rightLight / rightHeavy
        } else if (rightLight >= 2) {
          liveRatio = Math.min(grahamTarget * 1.35, rightLight)
        }

        // Sample strip chart ~12 times/sec
        if (Number.isFinite(liveRatio) && (t - lastSampleMs >= 85 || histLen === 0)) {
          lastSampleMs = t
          if (histLen < TRACE_CAP) {
            ratioHist[histLen++] = liveRatio
          } else {
            // Shift left in-place
            for (let k = 1; k < TRACE_CAP; k++) ratioHist[k - 1] = ratioHist[k]
            ratioHist[TRACE_CAP - 1] = liveRatio
          }
        }

        // Clean re-evacuation once both chambers approach pressure equilibrium
        const rightFrac = (rightLight + rightHeavy) / Math.max(1, totalN)
        if (rightFrac >= 0.43 && rightHeavy >= perSpecies * 0.36) {
          if (eqHoldStartMs < 0) eqHoldStartMs = t
          else if (t - eqHoldStartMs > 2200) {
            resetChambers(perSpecies, heavyMass, temp, t)
            evacFlashUntilMs = t + 900
            rightLight = 0
            rightHeavy = 0
            liveRatio = Number.NaN
          }
        } else {
          eqHoldStartMs = -1
        }

        // ── Render ────────────────────────────────────────────────────────
        ctx.fillStyle = theme.bg
        ctx.fillRect(0, 0, w, h)

        // Subtle vacuum tint on the right half of the gas box
        ctx.fillStyle = LIGHT_COLOR
        ctx.globalAlpha = t < evacFlashUntilMs ? 0.1 : 0.035
        ctx.fillRect(wallRight, box.y, box.x + box.w - wallRight, box.h)

        // Outer chamber frame
        ctx.strokeStyle = theme.fg
        ctx.globalAlpha = 0.28
        ctx.lineWidth = 1.2
        ctx.strokeRect(box.x, box.y, box.w, box.h)

        // Central barrier wall (two segments leaving the central pinhole)
        ctx.fillStyle = theme.fg
        ctx.globalAlpha = 0.52
        ctx.fillRect(wallLeft, box.y, WALL_HALF * 2, Math.max(0, gapTop - box.y))
        ctx.fillRect(wallLeft, gapBot, WALL_HALF * 2, Math.max(0, box.y + box.h - gapBot))

        // Subtle pinhole highlight ticks
        ctx.strokeStyle = LIGHT_COLOR
        ctx.globalAlpha = 0.7
        ctx.lineWidth = 1.2
        ctx.beginPath()
        ctx.moveTo(wallLeft - 2, gapTop)
        ctx.lineTo(wallRight + 2, gapTop)
        ctx.moveTo(wallLeft - 2, gapBot)
        ctx.lineTo(wallRight + 2, gapBot)
        ctx.stroke()

        // Chamber labels
        ctx.font = '9px monospace'
        ctx.textAlign = 'left'
        ctx.textBaseline = 'top'
        ctx.fillStyle = theme.fg
        ctx.globalAlpha = 0.45
        ctx.fillText('50/50 mix', box.x + 6, box.y + 5)
        ctx.textAlign = 'right'
        ctx.fillText(
          t < evacFlashUntilMs ? 'evacuating…' : 'effusion',
          box.x + box.w - 6,
          box.y + 5,
        )

        // Molecules
        ctx.globalAlpha = 0.92
        for (let i = 0; i < totalN; i++) {
          ctx.fillStyle = isLight[i] === 1 ? LIGHT_COLOR : HEAVY_COLOR
          ctx.beginPath()
          ctx.arc(px[i], py[i], pr[i], 0, Math.PI * 2)
          ctx.fill()
        }

        // Bottom-of-box legend showing species masses and right-chamber counts
        ctx.font = compact ? '9px monospace' : '10px monospace'
        ctx.textBaseline = 'bottom'
        ctx.textAlign = 'left'
        ctx.fillStyle = LIGHT_COLOR
        ctx.globalAlpha = 0.92
        ctx.fillText(`He 4u`, box.x + 6, box.y + box.h - 5)
        ctx.fillStyle = HEAVY_COLOR
        ctx.fillText(`${gasFormula(heavyMass)} ${heavyMass}u`, box.x + (compact ? 44 : 52), box.y + box.h - 5)

        ctx.textAlign = 'right'
        ctx.fillStyle = theme.fg
        ctx.globalAlpha = 0.7
        ctx.fillText(`R: ${rightLight}/${rightHeavy}`, box.x + box.w - 6, box.y + box.h - 5)

        // ── Right panel: HUD + enrichment ratio strip chart ──────────────
        ctx.textAlign = 'left'
        ctx.textBaseline = 'top'
        ctx.font = compact ? '10px monospace' : '11px monospace'
        ctx.fillStyle = theme.fg
        ctx.globalAlpha = 0.95
        ctx.fillText(
          Number.isFinite(liveRatio) ? `N₁/N₂ = ${liveRatio.toFixed(2)}` : 'N₁/N₂ = —',
          rightX,
          pad,
        )

        ctx.font = compact ? '9px monospace' : '10px monospace'
        ctx.fillStyle = LIGHT_COLOR
        ctx.globalAlpha = 0.9
        ctx.fillText(`√(m₂/m₁) = ${grahamTarget.toFixed(2)}`, rightX, pad + 15)

        ctx.fillStyle = theme.fg
        ctx.globalAlpha = 0.65
        ctx.fillText(`He:${rightLight}  ${gasFormula(heavyMass)}:${rightHeavy}`, rightX, pad + 30)

        // Strip chart backdrop + axes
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

        const yMax = Math.max(2.6, grahamTarget * 1.38)
        const toY = (val: number) => {
          const c = val < 0 ? 0 : val > yMax ? yMax : val
          return plot.y + plot.h - (c / yMax) * plot.h
        }

        // 1.0 equilibrium baseline
        const eqY = toY(1.0)
        ctx.save()
        ctx.strokeStyle = theme.fg
        ctx.globalAlpha = 0.28
        ctx.setLineDash([2, 3])
        ctx.beginPath()
        ctx.moveTo(plot.x, eqY)
        ctx.lineTo(plot.x + plot.w, eqY)
        ctx.stroke()

        // Graham's theoretical initial ratio √(m₂/m₁) reference line
        const gY = toY(grahamTarget)
        ctx.strokeStyle = LIGHT_COLOR
        ctx.globalAlpha = 0.85
        ctx.lineWidth = 1.1
        ctx.setLineDash([4, 3])
        ctx.beginPath()
        ctx.moveTo(plot.x, gY)
        ctx.lineTo(plot.x + plot.w, gY)
        ctx.stroke()
        ctx.restore()

        // Live enrichment trace
        if (histLen >= 2) {
          ctx.strokeStyle = HEAVY_COLOR
          ctx.globalAlpha = 0.95
          ctx.lineWidth = 1.6
          ctx.beginPath()
          const denom = Math.max(1, histLen - 1)
          for (let i = 0; i < histLen; i++) {
            const xx = plot.x + (i / denom) * plot.w
            const yy = toY(ratioHist[i])
            if (i === 0) ctx.moveTo(xx, yy)
            else ctx.lineTo(xx, yy)
          }
          ctx.stroke()

          // Latest marker
          const lx = plot.x + plot.w
          const ly = toY(ratioHist[histLen - 1])
          ctx.fillStyle = HEAVY_COLOR
          ctx.beginPath()
          ctx.arc(lx, ly, 2.4, 0, Math.PI * 2)
          ctx.fill()
        }

        // Chart annotations
        ctx.font = '9px monospace'
        ctx.textAlign = 'left'
        ctx.textBaseline = 'bottom'
        ctx.fillStyle = LIGHT_COLOR
        ctx.globalAlpha = 0.9
        ctx.fillText('Graham', plot.x + 3, gY - 2)

        ctx.fillStyle = theme.fg
        ctx.globalAlpha = 0.5
        ctx.fillText('1.0', plot.x + 3, eqY - 1)

        ctx.textBaseline = 'top'
        ctx.globalAlpha = 0.55
        ctx.fillText('enrichment →', plot.x, plot.y + plot.h + 4)

        ctx.textBaseline = 'alphabetic'
        ctx.globalAlpha = 1
      },
    }
  },
}
