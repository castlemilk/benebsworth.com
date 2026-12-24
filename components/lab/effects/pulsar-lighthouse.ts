import type { ControlSpec, EffectModule, Params } from '@/lib/lab/types'

/**
 * Pulsar Lighthouse — rotating magnetised neutron star & radio dispersion.
 *
 * Left (~56%): 3D-projected neutron star spinning at frequency f (period P = 1/f)
 * with magnetic obliquity α, optional dipolar field lines r = R_max sin²θ,
 * glowing polar caps, and twin synchrotron radio cones sweeping across space.
 * Whenever a beam crosses Earth's line of sight, the receiver flashes gold.
 *
 * Right (~44%): two stacked radio-telescope plots:
 *   (top)    folded pulse intensity profile I(φ) showing single pulse vs
 *            opposite-pole interpulse when α approaches 90°;
 *   (bottom) live frequency–time dynamic spectrum showing cold-plasma
 *            interstellar dispersion delay Δt(ν) = K_DM · DM · (ν⁻² − ν_ref⁻²).
 */

export const controls: ControlSpec[] = [
  { key: 'spinHz', label: 'Spin rate', type: 'range', min: 0.4, max: 3.5, step: 0.1, unit: 'Hz' },
  { key: 'obliquity', label: 'Magnetic tilt α', type: 'range', min: 10, max: 85, step: 5, unit: '°' },
  { key: 'dm', label: 'Dispersion DM', type: 'range', min: 0, max: 120, step: 5, unit: 'pc/cm³' },
  { key: 'showField', label: 'Dipole field', type: 'toggle' },
]

export const defaults: Params = {
  spinHz: 1.2,
  obliquity: 45,
  dm: 45,
  showField: true,
}

// Astrophysical cold-plasma dispersion constant in MHz² · pc⁻¹ · cm³ · ms.
const K_DM_MS = 4.148808e6
const BEAM_WIDTH_RAD = (16 * Math.PI) / 180
const FREQ_LO_MHZ = 600
const FREQ_HI_MHZ = 1400

/**
 * Interstellar cold-plasma arrival delay in milliseconds at `freqMhz` relative
 * to a reference frequency `refFreqMhz` for dispersion measure `dm` (pc/cm³):
 *   Δt = 4.148808 × 10⁶ · DM · (ν⁻² − ν_ref⁻²)  [ms]
 */
export function dispersionDelayMs(dm: number, freqMhz: number, refFreqMhz: number): number {
  if (dm <= 0 || freqMhz <= 0 || refFreqMhz <= 0) return 0
  return K_DM_MS * dm * (1 / (freqMhz * freqMhz) - 1 / (refFreqMhz * refFreqMhz))
}

/**
 * Instantaneous observed radio intensity I(φ) ∈ [0, 1] for a dipolar pulsar
 * with magnetic inclination `obliquityDeg` (α) viewed from Earth at angle
 * `viewDeg` (ζ) from the spin axis, at rotational phase `phase` ∈ [0, 1).
 */
export function pulsarBeamIntensity(
  phase: number,
  obliquityDeg: number,
  viewDeg: number,
): number {
  const phi = phase * Math.PI * 2
  const alpha = (obliquityDeg * Math.PI) / 180
  const zeta = (viewDeg * Math.PI) / 180
  const cosNorth = Math.max(
    -1,
    Math.min(1, Math.sin(alpha) * Math.sin(zeta) * Math.cos(phi) + Math.cos(alpha) * Math.cos(zeta)),
  )
  const thetaNorth = Math.acos(cosNorth)
  const thetaSouth = Math.PI - thetaNorth
  const inv2Sigma2 = 1 / (2 * BEAM_WIDTH_RAD * BEAM_WIDTH_RAD)
  const mainPulse = Math.exp(-thetaNorth * thetaNorth * inv2Sigma2)
  const interPulse = 0.82 * Math.exp(-thetaSouth * thetaSouth * inv2Sigma2)
  return Math.min(1, mainPulse + interPulse)
}

function isLightBg(hex: string): boolean {
  const clean = hex.replace('#', '')
  const full = clean.length === 3 ? clean.split('').map(c => c + c).join('') : clean
  const r = parseInt(full.slice(0, 2), 16) || 0
  const g = parseInt(full.slice(2, 4), 16) || 0
  const b = parseInt(full.slice(4, 6), 16) || 0
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 128
}

// Color ramp for radio dynamic spectrum intensity u ∈ [0, 1]
function spectrumColor(u: number, light: boolean): string {
  const c = Math.max(0, Math.min(1, u))
  if (light) {
    // Crisp paper-to-cobalt-to-gold ramp for light editorial themes
    if (c < 0.5) {
      const k = c * 2
      return `rgb(${Math.round(238 - 196 * k)},${Math.round(241 - 156 * k)},${Math.round(246 - 78 * k)})`
    }
    const k = (c - 0.5) * 2
    return `rgb(${Math.round(42 + 203 * k)},${Math.round(85 + 88 * k)},${Math.round(168 - 142 * k)})`
  }
  // Deep cosmic navy → teal → luminous gold for dark themes
  if (c < 0.45) {
    const k = c / 0.45
    return `rgb(${Math.round(11 + 8 * k)},${Math.round(18 + 86 * k)},${Math.round(34 + 98 * k)})`
  }
  const k = (c - 0.45) / 0.55
  return `rgb(${Math.round(19 + 236 * k)},${Math.round(104 + 116 * k)},${Math.round(132 - 80 * k)})`
}

const N_CH = 22
const N_COLS = 84
const PROFILE_SAMPLES = 96

export const PulsarLighthouse: EffectModule = {
  controls,
  defaults,
  createRenderer(ctx, dims, theme = { bg: '#0a0a0c', fg: '#ececf0' }) {
    const { w, h } = dims
    const light = isLightBg(theme.bg)

    // Pre-allocated buffers (zero per-frame allocations)
    const waterfall = new Float32Array(N_CH * N_COLS)
    const chFreqs = new Float64Array(N_CH)
    const profileBuf = new Float32Array(PROFILE_SAMPLES)
    for (let c = 0; c < N_CH; c++) {
      // Channel 0 = top (FREQ_HI_MHZ), Channel N_CH-1 = bottom (FREQ_LO_MHZ)
      chFreqs[c] = FREQ_HI_MHZ - (c / (N_CH - 1)) * (FREQ_HI_MHZ - FREQ_LO_MHZ)
    }

    let phase = 0
    let lastT = -1
    let colHead = 0
    let sampleAccum = 0
    let flashLevel = 0

    // Slight viewer tilt for nice 3D perspective on the dipole field
    const tiltSin = Math.sin(0.28)
    const tiltCos = Math.cos(0.28)

    function project(x: number, y: number, z: number, cx: number, cy: number, scale: number) {
      // Spin axis is +y (up on screen), Earth line of sight lies to the right (+x)
      const py = y * tiltCos - z * tiltSin
      const pz = y * tiltSin + z * tiltCos
      const persp = 1 / (1 - pz * 0.16)
      return {
        sx: cx + x * scale * persp,
        sy: cy - py * scale * persp,
        depth: pz,
      }
    }

    return {
      step(t, p) {
        if (w < 60 || h < 60) return

        const spinHz = Math.max(0.2, Number(p.spinHz ?? defaults.spinHz))
        const obliquity = Number(p.obliquity ?? defaults.obliquity)
        const dm = Math.max(0, Number(p.dm ?? defaults.dm))
        const showField = Boolean(p.showField ?? defaults.showField)

        const dtSec = lastT < 0 ? 1 / 60 : Math.min(0.08, Math.max(0, (t - lastT) / 1000))
        lastT = t
        phase = (phase + spinHz * dtSec) % 1

        // Keep Earth line-of-sight impact parameter realistic so the main beam
        // crosses Earth across all obliquity angles while an interpulse naturally
        // enters the beam near orthogonal obliquity (α → 85°).
        const viewDeg = Math.min(82, obliquity + 6)
        const nowIntensity = pulsarBeamIntensity(phase, obliquity, viewDeg)
        flashLevel = Math.max(nowIntensity, flashLevel * 0.86)

        // Advance scrolling dynamic spectrum at ~30 columns/sec
        sampleAccum += dtSec
        const colDtSec = 1 / 30
        const maxSteps = 4
        let stepped = 0
        while (sampleAccum >= colDtSec && stepped < maxSteps) {
          sampleAccum -= colDtSec
          stepped++
          const col = colHead
          colHead = (colHead + 1) % N_COLS
          for (let c = 0; c < N_CH; c++) {
            const delaySec = dispersionDelayMs(dm, chFreqs[c], FREQ_HI_MHZ) / 1000
            const delayedPhase = ((phase - delaySec * spinHz) % 1 + 1) % 1
            const sig = pulsarBeamIntensity(delayedPhase, obliquity, viewDeg)
            // Subtle deterministic-ish radiometer floor
            const noise = 0.04 + 0.06 * Math.abs(Math.sin((col * 17.3 + c * 31.7 + t * 0.01)))
            waterfall[c * N_COLS + col] = Math.min(1, sig * 0.94 + noise)
          }
        }

        // ── Background & Layout ──────────────────────────────────────────
        ctx.fillStyle = theme.bg
        ctx.fillRect(0, 0, w, h)

        const narrow = w < 440
        const pad = narrow ? 8 : 14
        const leftW = Math.round((w - pad * 2) * (narrow ? 0.53 : 0.56))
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

        // ── Left (~56%): 3D Magnetised Neutron Star ──────────────────────
        const cx = pad + leftW * 0.46
        const cy = h * 0.52
        const scale = Math.min(leftW * 0.34, h * 0.33)
        const starR = Math.max(8, scale * 0.16)

        const alphaRad = (obliquity * Math.PI) / 180
        const phi = phase * Math.PI * 2
        const sinA = Math.sin(alphaRad)
        const cosA = Math.cos(alphaRad)
        const cosP = Math.cos(phi)
        const sinP = Math.sin(phi)

        // Magnetic dipole unit axis m = (sin α cos φ, cos α, sin α sin φ)
        // Spin axis is +y (vertical), Earth sits toward +x.
        const mx = sinA * cosP
        const my = cosA
        const mz = sinA * sinP

        // Build orthonormal basis (u, v, m) around magnetic axis m
        const uLen = Math.hypot(mx, mz)
        let ux = 1
        let uy = 0
        let uz = 0
        if (uLen > 1e-4) {
          ux = -mz / uLen
          uy = 0
          uz = mx / uLen
        }
        const vx = my * uz - mz * uy
        const vy = mz * ux - mx * uz
        const vz = mx * uy - my * ux

        // Spin axis dashed guide line
        ctx.save()
        ctx.setLineDash([3, 4])
        ctx.strokeStyle = theme.fg
        ctx.globalAlpha = 0.25
        ctx.lineWidth = 1
        const topAx = project(0, 1.35, 0, cx, cy, scale)
        const botAx = project(0, -1.35, 0, cx, cy, scale)
        ctx.beginPath()
        ctx.moveTo(topAx.sx, topAx.sy)
        ctx.lineTo(botAx.sx, botAx.sy)
        ctx.stroke()
        ctx.setLineDash([])
        ctx.fillStyle = theme.fg
        ctx.globalAlpha = 0.65
        ctx.font = narrow ? '9px monospace' : '10px monospace'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'bottom'
        ctx.fillText('Ω', topAx.sx, topAx.sy - 2)
        ctx.restore()

        // Earth line of sight reticle on the right side of the pulsar scene
        const losRad = (viewDeg * Math.PI) / 180
        const earthDirX = Math.sin(losRad)
        const earthDirY = Math.cos(losRad)
        const earthPt = project(earthDirX * 1.48, earthDirY * 1.15, 0, cx, cy, scale)
        const earthX = Math.min(dividerX - 14, Math.max(cx + scale * 0.85, earthPt.sx))
        const earthY = Math.max(pad + 22, Math.min(h - pad - 22, earthPt.sy))

        ctx.save()
        ctx.setLineDash([2, 4])
        ctx.strokeStyle = flashLevel > 0.35 ? '#f59e0b' : theme.fg
        ctx.globalAlpha = 0.2 + flashLevel * 0.55
        ctx.lineWidth = 1 + flashLevel * 1.2
        ctx.beginPath()
        ctx.moveTo(cx, cy)
        ctx.lineTo(earthX, earthY)
        ctx.stroke()
        ctx.setLineDash([])

        // Flash halo at Earth receiver
        if (flashLevel > 0.08) {
          ctx.beginPath()
          ctx.arc(earthX, earthY, 6 + flashLevel * 14, 0, Math.PI * 2)
          ctx.fillStyle = '#fbbf24'
          ctx.globalAlpha = flashLevel * 0.35
          ctx.fill()
        }
        ctx.beginPath()
        ctx.arc(earthX, earthY, 4.2, 0, Math.PI * 2)
        ctx.fillStyle = flashLevel > 0.3 ? '#fbbf24' : '#38bdf8'
        ctx.globalAlpha = 1
        ctx.fill()
        ctx.fillStyle = theme.fg
        ctx.globalAlpha = 0.78
        ctx.font = '8px monospace'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'top'
        ctx.fillText('EARTH', earthX, earthY + 7)
        ctx.restore()

        // Optional 3D dipolar field lines: r(θ) = R_max sin²θ
        if (showField) {
          const nPlanes = 6
          const rMax = 1.05
          ctx.save()
          ctx.lineWidth = 1
          for (let pl = 0; pl < nPlanes; pl++) {
            const az = (pl / nPlanes) * Math.PI * 2
            const caz = Math.cos(az)
            const saz = Math.sin(az)
            const pxDir = ux * caz + vx * saz
            const pyDir = uy * caz + vy * saz
            const pzDir = uz * caz + vz * saz

            // Depth cue from plane midpoint
            const midDepth = pzDir
            ctx.strokeStyle = light ? '#0284c7' : '#38bdf8'
            ctx.globalAlpha = midDepth >= 0 ? 0.34 : 0.14
            ctx.beginPath()
            const segs = 28
            for (let s = 0; s <= segs; s++) {
              const theta = 0.18 + (s / segs) * (Math.PI - 0.36)
              const st = Math.sin(theta)
              const ct = Math.cos(theta)
              const rad = rMax * st * st
              const x3 = rad * (ct * mx + st * pxDir)
              const y3 = rad * (ct * my + st * pyDir)
              const z3 = rad * (ct * mz + st * pzDir)
              const pt = project(x3, y3, z3, cx, cy, scale)
              if (s === 0) ctx.moveTo(pt.sx, pt.sy)
              else ctx.lineTo(pt.sx, pt.sy)
            }
            ctx.stroke()
          }
          ctx.restore()
        }

        // Helper to draw one synchrotron radio beam cone (+1 north, -1 south)
        const drawBeamCone = (sign: number) => {
          const coneLen = 1.48
          const coneSpread = 0.3
          const bx = sign * mx
          const by = sign * my
          const bz = sign * mz

          const basePt = project(bx * 0.16, by * 0.16, bz * 0.16, cx, cy, scale)
          const tipPt = project(bx * coneLen, by * coneLen, bz * coneLen, cx, cy, scale)

          // Perpendicular screen vector for cone flare
          const dx = tipPt.sx - basePt.sx
          const dy = tipPt.sy - basePt.sy
          const len = Math.max(1, Math.hypot(dx, dy))
          const nx = -dy / len
          const ny = dx / len
          const halfW = scale * coneSpread

          const grad = ctx.createLinearGradient(basePt.sx, basePt.sy, tipPt.sx, tipPt.sy)
          const bright = flashLevel > 0.35 && ((sign > 0 && bx > 0) || (sign < 0 && bx > 0))
          const beamHex = bright ? '251, 191, 36' : sign > 0 ? '245, 158, 11' : '251, 146, 60'
          const baseAlpha = (bz > -0.2 ? 0.56 : 0.28) + (bright ? 0.24 : 0)
          grad.addColorStop(0, `rgba(${beamHex}, ${Math.min(0.88, baseAlpha)})`)
          grad.addColorStop(0.55, `rgba(${beamHex}, ${(baseAlpha * 0.36).toFixed(3)})`)
          grad.addColorStop(1, `rgba(${beamHex}, 0)`)

          ctx.save()
          ctx.fillStyle = grad
          ctx.beginPath()
          ctx.moveTo(basePt.sx, basePt.sy)
          ctx.lineTo(tipPt.sx + nx * halfW, tipPt.sy + ny * halfW)
          ctx.lineTo(tipPt.sx - nx * halfW, tipPt.sy - ny * halfW)
          ctx.closePath()
          ctx.fill()

          // Core bright ray
          ctx.strokeStyle = `rgba(254, 243, 199, ${Math.min(0.85, baseAlpha * 0.75)})`
          ctx.lineWidth = 1.4
          ctx.beginPath()
          ctx.moveTo(basePt.sx, basePt.sy)
          ctx.lineTo(tipPt.sx, tipPt.sy)
          ctx.stroke()
          ctx.restore()
        }

        // Painter's order: draw back beam, star body, front beam
        if (mz < 0) {
          drawBeamCone(1)
        } else {
          drawBeamCone(-1)
        }

        // Neutron star sphere + polar cap glow
        ctx.save()
        const starGrad = ctx.createRadialGradient(
          cx - starR * 0.28,
          cy - starR * 0.28,
          starR * 0.15,
          cx,
          cy,
          starR,
        )
        starGrad.addColorStop(0, '#f8fafc')
        starGrad.addColorStop(0.55, '#38bdf8')
        starGrad.addColorStop(1, '#1e3a8a')
        ctx.beginPath()
        ctx.arc(cx, cy, starR, 0, Math.PI * 2)
        ctx.fillStyle = starGrad
        ctx.fill()

        // Glowing polar caps on star surface
        for (const sign of [1, -1]) {
          const cap = project(sign * mx * 0.15, sign * my * 0.15, sign * mz * 0.15, cx, cy, scale)
          if (cap.depth >= -0.05) {
            ctx.beginPath()
            ctx.arc(cap.sx, cap.sy, Math.max(2.2, starR * 0.34), 0, Math.PI * 2)
            ctx.fillStyle = '#fef08a'
            ctx.globalAlpha = 0.92
            ctx.fill()
          }
        }
        ctx.restore()

        if (mz < 0) {
          drawBeamCone(-1)
        } else {
          drawBeamCone(1)
        }

        // Left HUD
        const periodS = 1 / spinHz
        const sweepMs = dispersionDelayMs(dm, FREQ_LO_MHZ, FREQ_HI_MHZ)
        ctx.save()
        ctx.fillStyle = theme.fg
        ctx.textAlign = 'left'
        ctx.textBaseline = 'top'
        ctx.font = narrow ? 'bold 10px monospace' : 'bold 11px monospace'
        ctx.fillText('PULSAR LIGHTHOUSE', pad, pad)
        ctx.globalAlpha = 0.7
        ctx.font = narrow ? '9px monospace' : '10px monospace'
        ctx.fillText(`P=${periodS.toFixed(2)}s  α=${obliquity}°`, pad, pad + 14)

        ctx.textBaseline = 'bottom'
        ctx.fillText(`DM=${dm} pc/cm³  Δt=${sweepMs.toFixed(0)}ms`, pad, h - pad)
        ctx.restore()

        // ── Right (~44%): Folded Profile I(φ) + Dynamic Spectrum ─────────
        const rx = dividerX + Math.round(pad * 0.6)
        const rw = Math.max(40, w - rx - pad)
        const plotGap = narrow ? 18 : 22
        const topPlotH = Math.max(46, Math.round((h - pad * 2 - plotGap) * 0.42))
        const botPlotY = pad + topPlotH + plotGap
        const botPlotH = Math.max(54, h - pad - botPlotY - 12)

        // 1) Top Plot: Folded Pulse Profile I(φ) (center main pulse at φ_plot = 0.25)
        ctx.save()
        ctx.fillStyle = theme.fg
        ctx.globalAlpha = 0.78
        ctx.font = narrow ? '9px monospace' : '10px monospace'
        ctx.textAlign = 'left'
        ctx.textBaseline = 'top'
        ctx.fillText('FOLDED PULSE I(φ)', rx, pad)

        const pBoxY = pad + 14
        const pBoxH = Math.max(24, topPlotH - 14)
        ctx.fillStyle = light ? 'rgba(15,23,42,0.04)' : 'rgba(255,255,255,0.035)'
        ctx.globalAlpha = 1
        ctx.fillRect(rx, pBoxY, rw, pBoxH)
        ctx.strokeStyle = theme.fg
        ctx.globalAlpha = 0.16
        ctx.lineWidth = 1
        ctx.strokeRect(rx + 0.5, pBoxY + 0.5, rw - 1, pBoxH - 1)

        // Precompute folded profile (shifted so phase=0 sits at x=0.25, interpulse at x=0.75)
        for (let i = 0; i < PROFILE_SAMPLES; i++) {
          const plotFrac = i / (PROFILE_SAMPLES - 1)
          const evalPhase = ((plotFrac - 0.25) % 1 + 1) % 1
          profileBuf[i] = pulsarBeamIntensity(evalPhase, obliquity, viewDeg)
        }

        // Filled curve
        ctx.beginPath()
        for (let i = 0; i < PROFILE_SAMPLES; i++) {
          const px = rx + 2 + (i / (PROFILE_SAMPLES - 1)) * (rw - 4)
          const py = pBoxY + pBoxH - 2 - profileBuf[i] * (pBoxH - 6)
          if (i === 0) ctx.moveTo(px, py)
          else ctx.lineTo(px, py)
        }
        ctx.strokeStyle = '#f59e0b'
        ctx.globalAlpha = 1
        ctx.lineWidth = 1.8
        ctx.stroke()

        // Fill subtle glow under profile
        ctx.lineTo(rx + rw - 2, pBoxY + pBoxH - 2)
        ctx.lineTo(rx + 2, pBoxY + pBoxH - 2)
        ctx.closePath()
        ctx.fillStyle = '#f59e0b'
        ctx.globalAlpha = 0.16
        ctx.fill()

        // Live phase cursor
        const cursorFrac = (phase + 0.25) % 1
        const curX = rx + 2 + cursorFrac * (rw - 4)
        const curY = pBoxY + pBoxH - 2 - nowIntensity * (pBoxH - 6)
        ctx.strokeStyle = theme.fg
        ctx.globalAlpha = 0.35
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.moveTo(curX, pBoxY + 1)
        ctx.lineTo(curX, pBoxY + pBoxH - 1)
        ctx.stroke()

        ctx.beginPath()
        ctx.arc(curX, curY, 3, 0, Math.PI * 2)
        ctx.fillStyle = '#fde047'
        ctx.globalAlpha = 1
        ctx.fill()
        ctx.restore()

        // 2) Bottom Plot: Live Frequency–Time Dynamic Spectrum (Dispersion Sweep)
        ctx.save()
        ctx.fillStyle = theme.fg
        ctx.globalAlpha = 0.78
        ctx.font = narrow ? '9px monospace' : '10px monospace'
        ctx.textAlign = 'left'
        ctx.textBaseline = 'top'
        ctx.fillText('DYNAMIC SPECTRUM ν(t)', rx, botPlotY)

        const sBoxY = botPlotY + 14
        const sBoxH = Math.max(30, botPlotH - 14)
        const cellW = rw / N_COLS
        const cellH = sBoxH / N_CH

        for (let c = 0; c < N_CH; c++) {
          const rowOff = c * N_COLS
          const ry = sBoxY + c * cellH
          for (let col = 0; col < N_COLS; col++) {
            const ringCol = (colHead + col) % N_COLS
            const val = waterfall[rowOff + ringCol]
            ctx.fillStyle = spectrumColor(val, light)
            ctx.fillRect(rx + col * cellW, ry, cellW + 0.6, cellH + 0.6)
          }
        }

        ctx.strokeStyle = theme.fg
        ctx.globalAlpha = 0.2
        ctx.lineWidth = 1
        ctx.strokeRect(rx + 0.5, sBoxY + 0.5, rw - 1, sBoxH - 1)

        // Frequency axis labels
        ctx.fillStyle = light ? '#0f172a' : '#f8fafc'
        ctx.globalAlpha = 0.85
        ctx.font = '8px monospace'
        ctx.textAlign = 'left'
        ctx.textBaseline = 'top'
        ctx.fillText(`${FREQ_HI_MHZ} MHz`, rx + 3, sBoxY + 2)
        ctx.textBaseline = 'bottom'
        ctx.fillText(`${FREQ_LO_MHZ} MHz`, rx + 3, sBoxY + sBoxH - 2)

        ctx.fillStyle = theme.fg
        ctx.globalAlpha = 0.58
        ctx.textAlign = 'right'
        ctx.textBaseline = 'top'
        ctx.fillText('Δt ∝ DM·ν⁻²', rx + rw, sBoxY + sBoxH + 3)
        ctx.restore()
      },
    }
  },
}
