import type { ControlSpec, EffectModule, Params } from '@/lib/lab/types'

/**
 * DC–DC Buck Converter — Animated Circuit Schematic + Live Dual-Trace Oscilloscope.
 *
 * Models an ideal step-down synchronous/diode buck converter operating at
 * switching frequency f_s = 50 kHz with output capacitance C = 47 µF.
 * Exact steady-state solutions cover both Continuous Conduction Mode (CCM,
 * V_o = D V_in) and Discontinuous Conduction Mode (DCM, V_o > D V_in when i_L
 * drops to zero before the end of the switching period).
 */

export const SWITCH_FREQ_KHZ = 50
export const OUTPUT_CAP_UF = 47

export const controls: ControlSpec[] = [
  { key: 'duty', label: 'Duty cycle D', type: 'range', min: 0.1, max: 0.9, step: 0.02 },
  { key: 'loadR', label: 'Load R', type: 'range', min: 2, max: 40, step: 1, unit: 'Ω' },
  { key: 'inductance', label: 'Inductance L', type: 'range', min: 20, max: 250, step: 10, unit: 'µH' },
  { key: 'vin', label: 'Input Vin', type: 'range', min: 5, max: 48, step: 1, unit: 'V' },
]

export const defaults: Params = {
  duty: 0.44,
  loadR: 8,
  inductance: 100,
  vin: 24,
}

export type BuckSteadyState = {
  mode: 'CCM' | 'DCM'
  vOut: number
  iAvg: number
  iMin: number
  iPeak: number
  deltaIL: number
  deltaVOut: number
  /** Freewheeling diode conduction fraction of the period (D2). */
  d2: number
  /** Discontinuous dead-time fraction of the period (D3 = 1 - D - D2). */
  d3: number
  /** Dimensionless conduction parameter K = 2 L f_s / R. */
  k: number
  /** Critical conduction parameter K_crit = 1 - D. */
  kCrit: number
}

/**
 * Solve exact steady-state DC–DC buck converter operating point across both
 * Continuous Conduction Mode (CCM) and Discontinuous Conduction Mode (DCM).
 */
export function solveBuckSteadyState(
  vin: number,
  duty: number,
  loadR: number,
  inductanceUh: number,
  freqKhz: number,
  capUf: number,
): BuckSteadyState {
  const V = Math.max(0.1, vin)
  const D = Math.max(0.01, Math.min(0.99, duty))
  const R = Math.max(0.1, loadR)
  const L = Math.max(1e-9, inductanceUh * 1e-6)
  const fs = Math.max(1, freqKhz * 1e3)
  const Ts = 1 / fs
  const C = Math.max(1e-9, capUf * 1e-6)

  const k = (2 * L * fs) / R
  const kCrit = 1 - D

  if (k >= kCrit) {
    const vOut = D * V
    const iAvg = vOut / R
    const deltaIL = ((V - vOut) * D * Ts) / L
    const iMin = Math.max(0, iAvg - deltaIL * 0.5)
    const iPeak = iAvg + deltaIL * 0.5
    const deltaVOut = deltaIL / (8 * fs * C)
    return {
      mode: 'CCM',
      vOut,
      iAvg,
      iMin,
      iPeak,
      deltaIL,
      deltaVOut,
      d2: 1 - D,
      d3: 0,
      k,
      kCrit,
    }
  }

  // Discontinuous Conduction Mode:
  // K M^2 + D^2 M - D^2 = 0  =>  M = 2 / (1 + sqrt(1 + 4 K / D^2))
  const M = 2 / (1 + Math.sqrt(1 + (4 * k) / (D * D)))
  const vOut = M * V
  const iAvg = vOut / R
  const iPeak = ((V - vOut) * D * Ts) / L
  const d2 = Math.min(1 - D, D * ((1 - M) / Math.max(1e-9, M)))
  const d3 = Math.max(0, 1 - D - d2)
  // Exact capacitor charge above I_avg during the triangular current pulse:
  const activeTime = (D + d2) * Ts
  const deltaQ = iPeak > iAvg
    ? 0.5 * activeTime * ((iPeak - iAvg) * (iPeak - iAvg)) / iPeak
    : 0
  const deltaVOut = deltaQ / C

  return {
    mode: 'DCM',
    vOut,
    iAvg,
    iMin: 0,
    iPeak,
    deltaIL: iPeak,
    deltaVOut,
    d2,
    d3,
    k,
    kCrit,
  }
}

function inductorCurrentAtPhase(phi: number, duty: number, st: BuckSteadyState): number {
  const f = ((phi % 1) + 1) % 1
  if (f < duty) {
    return st.iMin + (st.iPeak - st.iMin) * (f / duty)
  }
  if (f < duty + st.d2) {
    const u = (f - duty) / Math.max(1e-6, st.d2)
    return st.iPeak - (st.iPeak - st.iMin) * u
  }
  return 0
}

/**
 * Exact normalised AC output ripple waveform in [-0.5, +0.5] (scaled by deltaVOut),
 * derived from integrating (i_L(φ) - I_avg) over the switching period.
 */
function rippleWaveAtPhase(phi: number, duty: number, st: BuckSteadyState): number {
  const f = ((phi % 1) + 1) % 1
  if (st.mode === 'CCM') {
    // Piece-wise parabolic waveform with peak at φ = (1 + D)/2 and trough at φ = D/2.
    if (f < duty) {
      // i_L - I_avg = Δi * (f/D - 0.5)
      const q = (f * f) / (2 * duty) - 0.5 * f
      // Peak-to-peak of q is 1/8; centre around 0
      return 8 * q + 0.5 * duty
    }
    const u = f - duty
    const dOff = 1 - duty
    // At f = duty, q = 0; during OFF: i_L - I_avg = Δi * (0.5 - u/dOff)
    const q = 0.5 * u - (u * u) / (2 * dOff)
    return 8 * q + 0.5 * duty - 0.5
  }

  // DCM: numerically integrate piecewise linear (i_L - I_avg) analytically
  const d1 = duty
  const d2 = st.d2
  const ip = Math.max(1e-6, st.iPeak)
  const ia = st.iAvg

  const integral = (x: number): number => {
    if (x <= d1) {
      return 0.5 * ip * (x * x) / d1 - ia * x
    }
    const i1 = 0.5 * ip * d1 - ia * d1
    if (x <= d1 + d2) {
      const u = x - d1
      return i1 + (ip * u - 0.5 * ip * (u * u) / Math.max(1e-6, d2)) - ia * u
    }
    const i2 = i1 + 0.5 * ip * d2 - ia * d2
    return i2 - ia * (x - d1 - d2)
  }

  // Extremes occur where i_L = I_avg: xMin on rising edge, xMax on falling edge
  const xMin = d1 * (ia / ip)
  const xMax = d1 + d2 * (1 - ia / ip)
  const vMin = integral(xMin)
  const vMax = integral(xMax)
  const span = Math.max(1e-9, vMax - vMin)
  return (integral(f) - 0.5 * (vMin + vMax)) / span
}

const AMBER = '#f59e0b'
const TEAL = '#14b8a6'
const SKY = '#38bdf8'
const CORAL = '#f26457'

export const BuckConverterPwm: EffectModule = {
  controls,
  defaults,
  createRenderer(ctx, dims, theme = { bg: '#0a0a0c', fg: '#ececf0' }) {
    const { w, h } = dims
    let dotOffset = 0
    let lastT = 0

    return {
      step(timeMs, params) {
        if (w <= 4 || h <= 4) return

        const duty = Math.max(0.1, Math.min(0.9, Number(params.duty) || 0.44))
        const loadR = Math.max(2, Math.min(40, Number(params.loadR) || 8))
        const inductance = Math.max(20, Math.min(250, Number(params.inductance) || 100))
        const vin = Math.max(5, Math.min(48, Number(params.vin) || 24))

        const st = solveBuckSteadyState(vin, duty, loadR, inductance, SWITCH_FREQ_KHZ, OUTPUT_CAP_UF)

        let dtMs = timeMs - lastT
        lastT = timeMs
        if (!(dtMs > 0) || dtMs > 50) dtMs = 16

        // Slow visual switching cycle (~0.85 Hz) so human eyes track ON/OFF conduction clearly
        const cyclesPerSec = 0.72
        const phaseTotal = (timeMs * 0.001 * cyclesPerSec) % 1000
        const phase = phaseTotal % 1
        const isOn = phase < duty
        const isFreewheel = !isOn && phase < duty + st.d2
        const iNow = inductorCurrentAtPhase(phase, duty, st)
        dotOffset = (dotOffset + (dtMs * 0.001) * (0.4 + Math.min(3.5, iNow * 0.9))) % 1

        // ── Layout ───────────────────────────────────────────────────────
        const compact = w < 420
        const pad = compact ? 8 : 12
        const hudH = compact ? 22 : 24
        const schemTop = pad + hudH
        const usableH = Math.max(40, h - schemTop - pad)
        const schemH = Math.max(54, Math.floor(usableH * 0.36))
        const scopeTop = schemTop + schemH + (compact ? 6 : 8)
        const scopeH = Math.max(40, h - scopeTop - pad)

        ctx.fillStyle = theme.bg
        ctx.fillRect(0, 0, w, h)

        // ── Top HUD Bar ──────────────────────────────────────────────────
        const modeColor = st.mode === 'CCM' ? TEAL : AMBER
        ctx.font = compact ? '9px monospace' : '10.5px monospace'
        ctx.textBaseline = 'middle'
        ctx.textAlign = 'left'

        const badgeW = compact ? 30 : 34
        const badgeH = 15
        const badgeY = pad + 1
        ctx.fillStyle = modeColor
        ctx.globalAlpha = 0.2
        ctx.fillRect(pad, badgeY, badgeW, badgeH)
        ctx.strokeStyle = modeColor
        ctx.globalAlpha = 0.9
        ctx.lineWidth = 1
        ctx.strokeRect(pad + 0.5, badgeY + 0.5, badgeW - 1, badgeH - 1)
        ctx.fillStyle = modeColor
        ctx.textAlign = 'center'
        ctx.fillText(st.mode, pad + badgeW * 0.5, badgeY + badgeH * 0.5 + 0.5)

        ctx.textAlign = 'left'
        ctx.fillStyle = theme.fg
        ctx.globalAlpha = 0.88
        const rippleMv = st.deltaVOut * 1000
        const hudStr = compact
          ? `Vo=${st.vOut.toFixed(1)}V I=${st.iAvg.toFixed(2)}A Δi=${st.deltaIL.toFixed(2)}A ΔV=${rippleMv.toFixed(0)}mV`
          : `Vo=${st.vOut.toFixed(2)}V  Iavg=${st.iAvg.toFixed(2)}A  ΔiL=${st.deltaIL.toFixed(2)}A  ΔVo=${rippleMv.toFixed(1)}mV`
        ctx.fillText(hudStr, pad + badgeW + 7, badgeY + badgeH * 0.5 + 0.5)
        ctx.globalAlpha = 1

        // ── Top ~36%: Animated Buck Converter Schematic ──────────────────
        const sx0 = pad + (compact ? 6 : 16)
        const sx1 = w - pad - (compact ? 6 : 16)
        const sw = Math.max(120, sx1 - sx0)
        const topY = schemTop + Math.max(12, schemH * 0.28)
        const botY = schemTop + schemH - Math.max(10, schemH * 0.16)
        const midY = (topY + botY) * 0.5

        // Key x-coordinates along the schematic
        const xSrc = sx0 + sw * 0.06
        const xSwL = sx0 + sw * 0.20
        const xSwR = sx0 + sw * 0.34
        const xNode = sx0 + sw * 0.41
        const xIndL = sx0 + sw * 0.48
        const xIndR = sx0 + sw * 0.67
        const xCap = sx0 + sw * 0.78
        const xLoad = sx0 + sw * 0.92

        // Subtle panel border around schematic
        ctx.strokeStyle = theme.fg
        ctx.globalAlpha = 0.12
        ctx.lineWidth = 1
        ctx.strokeRect(pad + 0.5, schemTop + 0.5, w - pad * 2 - 1, schemH - 1)
        ctx.globalAlpha = 1

        const activeColor = isOn ? AMBER : isFreewheel ? TEAL : theme.fg
        const onWireAlpha = isOn ? 0.98 : 0.25
        const fwWireAlpha = isFreewheel ? 0.98 : 0.25
        const indWireAlpha = isOn || isFreewheel ? 0.98 : 0.32

        // Ground rail (split: left of diode glows during ON, diode-to-load glows during ON & FW)
        ctx.lineCap = 'round'
        ctx.lineJoin = 'round'

        // Left branch: Vin -> Switch Q -> SW node
        ctx.strokeStyle = isOn ? AMBER : theme.fg
        ctx.globalAlpha = onWireAlpha
        ctx.lineWidth = isOn ? 2.2 : 1.3
        ctx.beginPath()
        ctx.moveTo(xSrc, botY)
        ctx.lineTo(xNode, botY)
        ctx.moveTo(xSrc, topY)
        ctx.lineTo(xSwL, topY)
        ctx.moveTo(xSwR, topY)
        ctx.lineTo(xNode, topY)
        ctx.stroke()

        // DC Source circle
        const srcR = Math.min(12, (botY - topY) * 0.26)
        ctx.beginPath()
        ctx.moveTo(xSrc, topY)
        ctx.lineTo(xSrc, midY - srcR)
        ctx.moveTo(xSrc, midY + srcR)
        ctx.lineTo(xSrc, botY)
        ctx.stroke()
        ctx.beginPath()
        ctx.arc(xSrc, midY, srcR, 0, Math.PI * 2)
        ctx.stroke()
        ctx.font = compact ? '8px monospace' : '9px monospace'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillStyle = isOn ? AMBER : theme.fg
        ctx.fillText(`${vin}V`, xSrc, midY)

        // MOSFET Switch Q (animated blade)
        ctx.strokeStyle = isOn ? AMBER : theme.fg
        ctx.globalAlpha = isOn ? 1 : 0.65
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.moveTo(xSwL, topY)
        ctx.lineTo(xSwR - 2, isOn ? topY : topY - 9)
        ctx.stroke()
        ctx.fillStyle = isOn ? AMBER : theme.fg
        ctx.beginPath()
        ctx.arc(xSwL, topY, 2.2, 0, Math.PI * 2)
        ctx.arc(xSwR, topY, 2.2, 0, Math.PI * 2)
        ctx.fill()
        ctx.globalAlpha = isOn ? 0.95 : 0.55
        ctx.fillText(isOn ? 'Q ON' : 'Q OFF', (xSwL + xSwR) * 0.5, topY - 12)

        // Freewheeling Diode D (vertical, cathode at top SW node, anode at ground)
        ctx.strokeStyle = isFreewheel ? TEAL : theme.fg
        ctx.globalAlpha = fwWireAlpha
        ctx.lineWidth = isFreewheel ? 2.2 : 1.3
        const dH = Math.min(10, (botY - topY) * 0.22)
        const dW = dH * 0.85
        ctx.beginPath()
        ctx.moveTo(xNode, botY)
        ctx.lineTo(xNode, midY + dH * 0.5)
        ctx.moveTo(xNode, midY - dH * 0.5)
        ctx.lineTo(xNode, topY)
        ctx.stroke()
        ctx.beginPath()
        ctx.moveTo(xNode - dW, midY + dH * 0.5)
        ctx.lineTo(xNode + dW, midY + dH * 0.5)
        ctx.lineTo(xNode, midY - dH * 0.5)
        ctx.closePath()
        ctx.fillStyle = isFreewheel ? TEAL : theme.fg
        ctx.fill()
        ctx.beginPath()
        ctx.moveTo(xNode - dW, midY - dH * 0.5)
        ctx.lineTo(xNode + dW, midY - dH * 0.5)
        ctx.stroke()

        // Inductor L + top output rail + right ground return
        ctx.strokeStyle = activeColor
        ctx.globalAlpha = indWireAlpha
        ctx.lineWidth = isOn || isFreewheel ? 2.2 : 1.3
        ctx.beginPath()
        ctx.moveTo(xNode, topY)
        ctx.lineTo(xIndL, topY)
        const coils = 4
        const coilW = (xIndR - xIndL) / coils
        const coilR = coilW * 0.5
        for (let c = 0; c < coils; c++) {
          ctx.arc(xIndL + (c + 0.5) * coilW, topY, coilR, Math.PI, 0, false)
        }
        ctx.lineTo(xLoad, topY)
        ctx.moveTo(xNode, botY)
        ctx.lineTo(xLoad, botY)
        ctx.stroke()

        // Animated current dots flowing through inductor L
        if (iNow > 0.02) {
          ctx.fillStyle = isOn ? AMBER : TEAL
          ctx.globalAlpha = 0.95
          const numDots = 4
          for (let d = 0; d < numDots; d++) {
            const u = (d / numDots + dotOffset) % 1
            const dxDot = xIndL + u * (xIndR - xIndL)
            const localCoil = (u * coils) % 1
            const dyDot = topY - Math.sin(localCoil * Math.PI) * coilR
            ctx.beginPath()
            ctx.arc(dxDot, dyDot, 2.3, 0, Math.PI * 2)
            ctx.fill()
          }
        }
        ctx.fillStyle = activeColor
        ctx.globalAlpha = 0.85
        ctx.fillText(`L ${inductance}µH`, (xIndL + xIndR) * 0.5, topY - coilR - 7)

        // Output Capacitor C
        ctx.strokeStyle = SKY
        ctx.globalAlpha = 0.85
        ctx.lineWidth = 1.5
        const capGap = 5
        ctx.beginPath()
        ctx.moveTo(xCap, topY)
        ctx.lineTo(xCap, midY - capGap * 0.5)
        ctx.moveTo(xCap - 7, midY - capGap * 0.5)
        ctx.lineTo(xCap + 7, midY - capGap * 0.5)
        ctx.moveTo(xCap - 7, midY + capGap * 0.5)
        ctx.lineTo(xCap + 7, midY + capGap * 0.5)
        ctx.moveTo(xCap, midY + capGap * 0.5)
        ctx.lineTo(xCap, botY)
        ctx.stroke()
        ctx.fillStyle = SKY
        ctx.fillText('C', xCap + 11, midY)

        // Load Resistor R (zigzag)
        ctx.strokeStyle = CORAL
        ctx.globalAlpha = 0.9
        ctx.lineWidth = 1.5
        const rzTop = topY + (botY - topY) * 0.24
        const rzBot = botY - (botY - topY) * 0.24
        const zigs = 5
        const zigStep = (rzBot - rzTop) / zigs
        ctx.beginPath()
        ctx.moveTo(xLoad, topY)
        ctx.lineTo(xLoad, rzTop)
        for (let z = 0; z < zigs; z++) {
          const zy = rzTop + (z + 0.5) * zigStep
          ctx.lineTo(xLoad + (z % 2 === 0 ? 4.5 : -4.5), zy)
        }
        ctx.lineTo(xLoad, rzBot)
        ctx.lineTo(xLoad, botY)
        ctx.stroke()
        ctx.fillStyle = CORAL
        ctx.textAlign = 'right'
        ctx.fillText(`${loadR}Ω`, xLoad - 7, midY)
        ctx.globalAlpha = 1

        // ── Bottom ~64%: Three-lane synchronized scrolling oscilloscope ──
        const laneGap = compact ? 5 : 7
        const laneLabelW = compact ? 38 : 50
        const traceX = pad + laneLabelW
        const traceW = Math.max(40, w - pad - traceX - 4)
        const totalLanesH = scopeH - laneGap * 2
        const h1 = Math.max(14, Math.floor(totalLanesH * 0.28)) // v_sw(t)
        const h2 = Math.max(18, Math.floor(totalLanesH * 0.42)) // i_L(t)
        const h3 = Math.max(14, totalLanesH - h1 - h2)          // v_o(t) ripple
        const y1 = scopeTop
        const y2 = y1 + h1 + laneGap
        const y3 = y2 + h2 + laneGap

        const cyclesVisible = 3
        const scrollLeftPhase = phaseTotal - cyclesVisible * 0.72
        const cursorX = traceX + traceW * 0.72
        const samples = Math.max(96, Math.min(240, Math.floor(traceW)))

        function drawLaneFrame(ly: number, lh: number, label: string, sub: string, color: string) {
          ctx.strokeStyle = theme.fg
          ctx.globalAlpha = 0.14
          ctx.lineWidth = 1
          ctx.strokeRect(traceX + 0.5, ly + 0.5, traceW - 1, lh - 1)
          // Faint graticule
          ctx.globalAlpha = 0.08
          ctx.beginPath()
          ctx.moveTo(traceX, ly + lh * 0.5)
          ctx.lineTo(traceX + traceW, ly + lh * 0.5)
          ctx.stroke()

          ctx.globalAlpha = 0.92
          ctx.fillStyle = color
          ctx.font = compact ? '8.5px monospace' : '9.5px monospace'
          ctx.textAlign = 'left'
          ctx.textBaseline = 'top'
          ctx.fillText(label, pad, ly + 2)
          ctx.fillStyle = theme.fg
          ctx.globalAlpha = 0.52
          ctx.font = '8px monospace'
          ctx.fillText(sub, pad, ly + 13)
          ctx.globalAlpha = 1
        }

        // Lane 1: Switching node PWM v_sw(t)
        drawLaneFrame(y1, h1, 'v_sw', `${vin}V`, AMBER)
        const vTop = y1 + 4
        const vBot = y1 + h1 - 4
        const vOutY = vBot - (st.vOut / vin) * (vBot - vTop)
        ctx.strokeStyle = AMBER
        ctx.lineWidth = 1.6
        ctx.beginPath()
        for (let s = 0; s <= samples; s++) {
          const u = s / samples
          const ph = ((scrollLeftPhase + u * cyclesVisible) % 1 + 1) % 1
          const yy = ph < duty ? vTop : ph < duty + st.d2 ? vBot : vOutY
          const xx = traceX + u * traceW
          if (s === 0) ctx.moveTo(xx, yy)
          else ctx.lineTo(xx, yy)
        }
        ctx.stroke()

        // Lane 2: Inductor current i_L(t) with colour-coded ON/OFF/DCM slopes + I_avg line
        drawLaneFrame(y2, h2, 'i_L(t)', `${st.iPeak.toFixed(1)}A`, TEAL)
        const iMaxScale = Math.max(0.5, st.iPeak * 1.18)
        const iBot = y2 + h2 - 5
        const iTop = y2 + 5
        const mapI = (val: number) => iBot - (val / iMaxScale) * (iBot - iTop)

        // Dashed I_avg reference line
        const avgY = mapI(st.iAvg)
        ctx.save()
        ctx.setLineDash([3, 3])
        ctx.strokeStyle = theme.fg
        ctx.globalAlpha = 0.35
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.moveTo(traceX, avgY)
        ctx.lineTo(traceX + traceW, avgY)
        ctx.stroke()
        ctx.restore()

        // Zero current line
        ctx.strokeStyle = theme.fg
        ctx.globalAlpha = 0.2
        ctx.beginPath()
        ctx.moveTo(traceX, iBot)
        ctx.lineTo(traceX + traceW, iBot)
        ctx.stroke()

        // Piecewise coloured i_L(t) trace
        let prevX = traceX
        let prevY = mapI(inductorCurrentAtPhase(scrollLeftPhase, duty, st))
        ctx.lineWidth = 1.9
        ctx.globalAlpha = 0.96
        for (let s = 1; s <= samples; s++) {
          const u = s / samples
          const ph = ((scrollLeftPhase + u * cyclesVisible) % 1 + 1) % 1
          const xx = traceX + u * traceW
          const yy = mapI(inductorCurrentAtPhase(ph, duty, st))
          ctx.strokeStyle = ph < duty ? AMBER : ph < duty + st.d2 ? TEAL : '#94a3b8'
          ctx.beginPath()
          ctx.moveTo(prevX, prevY)
          ctx.lineTo(xx, yy)
          ctx.stroke()
          prevX = xx
          prevY = yy
        }

        // Lane 3: Magnified AC output ripple v_o(t)
        drawLaneFrame(y3, h3, 'Δv_o', `${rippleMv.toFixed(0)}mV`, SKY)
        const rMid = y3 + h3 * 0.5
        const rAmp = Math.max(3, (h3 - 10) * 0.42)
        ctx.strokeStyle = SKY
        ctx.lineWidth = 1.6
        ctx.beginPath()
        for (let s = 0; s <= samples; s++) {
          const u = s / samples
          const ph = ((scrollLeftPhase + u * cyclesVisible) % 1 + 1) % 1
          const yy = rMid - rippleWaveAtPhase(ph, duty, st) * rAmp * 2
          const xx = traceX + u * traceW
          if (s === 0) ctx.moveTo(xx, yy)
          else ctx.lineTo(xx, yy)
        }
        ctx.stroke()

        // Synchronized playhead cursor linking scope phase to schematic conduction state
        ctx.strokeStyle = activeColor
        ctx.globalAlpha = 0.55
        ctx.lineWidth = 1.2
        ctx.beginPath()
        ctx.moveTo(cursorX, y1)
        ctx.lineTo(cursorX, y3 + h3)
        ctx.stroke()

        // Live dot on current trace at playhead
        ctx.fillStyle = activeColor
        ctx.globalAlpha = 1
        ctx.beginPath()
        ctx.arc(cursorX, mapI(iNow), 3, 0, Math.PI * 2)
        ctx.fill()
      },
    }
  },
}
