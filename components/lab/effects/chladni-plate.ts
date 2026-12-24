import type { ControlSpec, EffectModule, Params } from '@/lib/lab/types'

/**
 * Chladni Plate — standing-wave nodal figures on a vibrating square plate
 * [0, 1]² driven in mode (m, n):
 *   Z(x, y) = cos(mπx)cos(nπy) + s·cos(nπx)cos(mπy),   s ∈ {+1, −1}
 *
 * A subtle dark-to-warm nodal contour field sits beneath ~1,800 fine cream and
 * amber sand grains. Each grain jitters with amplitude proportional to |Z(x,y)|
 * and drifts rapidly off antinodes onto the quiet nodal curves where Z(x,y) = 0.
 * Changing m, n, or symmetry kicks the sand gently so it dances into the new figure.
 */

export const controls: ControlSpec[] = [
  { key: 'm', label: 'Mode m', type: 'range', min: 1, max: 7, step: 1 },
  { key: 'n', label: 'Mode n', type: 'range', min: 1, max: 7, step: 1 },
  {
    key: 'symmetry',
    label: 'Symmetry',
    type: 'select',
    options: [
      { label: 'Symmetric (+)', value: 'symmetric' },
      { label: 'Antisymmetric (−)', value: 'antisymmetric' },
    ],
  },
  { key: 'excitation', label: 'Excitation', type: 'range', min: 0.2, max: 2.0, step: 0.1 },
]

export const defaults: Params = {
  m: 3,
  n: 5,
  symmetry: 'symmetric',
  excitation: 1.0,
}

const N_GRAINS = 1800
const FIELD_RES = 128
const PI = Math.PI

/**
 * Exact square Chladni plate standing-wave amplitude Z(x, y) on [0, 1]².
 *   Z(x, y) = cos(mπx)cos(nπy) + sign · cos(nπx)cos(mπy)
 */
export function chladniAmplitude(
  x: number,
  y: number,
  m: number,
  n: number,
  sign: 1 | -1,
): number {
  return (
    Math.cos(m * PI * x) * Math.cos(n * PI * y) +
    sign * Math.cos(n * PI * x) * Math.cos(m * PI * y)
  )
}

function parseHexRgb(hex: string): [number, number, number] {
  let s = hex.trim().replace('#', '')
  if (s.length === 3) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2]
  if (s.length !== 6) return [10, 10, 12]
  const n = parseInt(s, 16)
  if (!Number.isFinite(n)) return [10, 10, 12]
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

function reflect01(v: number): number {
  let x = v
  if (x < 0.004) x = 0.004 + (0.004 - x) * 0.5
  else if (x > 0.996) x = 0.996 - (x - 0.996) * 0.5
  return x < 0.004 ? 0.004 : x > 0.996 ? 0.996 : x
}

export const ChladniPlate: EffectModule = {
  controls,
  defaults,
  createRenderer(ctx, dims, theme = { bg: '#0a0a0c', fg: '#ececf0' }) {
    const { w, h } = dims
    const bgRgb = parseHexRgb(theme.bg)
    const isDark = bgRgb[0] * 0.299 + bgRgb[1] * 0.587 + bgRgb[2] * 0.114 < 128

    // Square plate geometry centred cleanly beneath compact HUD space
    const showHud = w >= 200 && h >= 130
    const topReserve = showHud ? 38 : 6
    const botReserve = showHud ? 12 : 6
    const side = Math.max(24, Math.min(w - 20, h - topReserve - botReserve))
    const plateX = Math.round((w - side) * 0.5)
    const plateY = Math.round(topReserve + (h - topReserve - botReserve - side) * 0.5)

    // Pre-allocated grain buffers (zero per-frame allocations)
    const gx = new Float32Array(N_GRAINS)
    const gy = new Float32Array(N_GRAINS)
    const gWarm = new Uint8Array(N_GRAINS) // 0 = cream, 1 = amber, 2 = bright ivory

    for (let i = 0; i < N_GRAINS; i++) {
      gx[i] = 0.01 + Math.random() * 0.98
      gy[i] = 0.01 + Math.random() * 0.98
      const r = Math.random()
      gWarm[i] = r < 0.52 ? 0 : r < 0.84 ? 1 : 2
    }

    // Offscreen contour field cache (recomputed only when mode changes)
    let off: HTMLCanvasElement | null = null
    let octx: CanvasRenderingContext2D | null = null
    let img: ImageData | null = null
    let data: Uint8ClampedArray | null = null

    if (typeof document !== 'undefined') {
      off = document.createElement('canvas')
      off.width = FIELD_RES
      off.height = FIELD_RES
      octx = off.getContext('2d')
      if (octx) {
        img = octx.createImageData(FIELD_RES, FIELD_RES)
        data = img.data
        for (let i = 3; i < data.length; i += 4) data[i] = 255
      }
    }

    function renderContourField(m: number, n: number, sign: 1 | -1) {
      if (!octx || !img || !data) return
      // Dark plate: deep obsidian on nodal curves -> warm bronze/amber glow on antinodes
      // Light plate: crisp dark slate plate so cream/amber sand stays vividly legible
      const nodeR = isDark ? 14 : 24
      const nodeG = isDark ? 15 : 27
      const nodeB = isDark ? 20 : 34
      const antiR = isDark ? 92 : 98
      const antiG = isDark ? 48 : 54
      const antiB = isDark ? 34 : 38

      let di = 0
      for (let py = 0; py < FIELD_RES; py++) {
        const y = (py + 0.5) / FIELD_RES
        const cosMy = Math.cos(m * PI * y)
        const cosNy = Math.cos(n * PI * y)
        for (let px = 0; px < FIELD_RES; px++) {
          const x = (px + 0.5) / FIELD_RES
          const z = Math.cos(m * PI * x) * cosNy + sign * Math.cos(n * PI * x) * cosMy
          const az = Math.abs(z) * 0.5 // normalised to [0, 1]
          const u = Math.pow(az > 1 ? 1 : az, 0.78)
          // Delicate nodal highlight right along |Z| ≈ 0
          const nodal = Math.exp(-az * az * 420) * 0.14
          data[di] = Math.min(255, Math.round(nodeR + (antiR - nodeR) * u + 255 * nodal))
          data[di + 1] = Math.min(255, Math.round(nodeG + (antiG - nodeG) * u + 170 * nodal))
          data[di + 2] = Math.min(255, Math.round(nodeB + (antiB - nodeB) * u + 110 * nodal))
          di += 4
        }
      }
      octx.putImageData(img, 0, 0)
    }

    function stepGrains(m: number, n: number, sign: 1 | -1, excitation: number, dtScale: number) {
      const mPi = m * PI
      const nPi = n * PI
      const jitterGain = 0.0175 * excitation * dtScale
      const driftGain = 0.00145 * Math.min(1.6, 0.5 + excitation * 0.6) * dtScale
      const invNorm = 1 / Math.max(1, m + n)

      for (let i = 0; i < N_GRAINS; i++) {
        const x = gx[i]
        const y = gy[i]

        const cMx = Math.cos(mPi * x)
        const sMx = Math.sin(mPi * x)
        const cNy = Math.cos(nPi * y)
        const sNy = Math.sin(nPi * y)

        const cNx = Math.cos(nPi * x)
        const sNx = Math.sin(nPi * x)
        const cMy = Math.cos(mPi * y)
        const sMy = Math.sin(mPi * y)

        const z = cMx * cNy + sign * cNx * cMy
        const az = Math.abs(z)

        // Analytical gradient of Z(x, y)
        const zx = -mPi * sMx * cNy - sign * nPi * sNx * cMy
        const zy = -nPi * cMx * sNy - sign * mPi * cNx * sMy

        // Drift down ∇(Z²) toward Z = 0 + stochastic acoustic bounce proportional to |Z|
        const amp = az * jitterGain
        const nx = x - z * zx * driftGain * invNorm + (Math.random() - 0.5) * amp
        const ny = y - z * zy * driftGain * invNorm + (Math.random() - 0.5) * amp

        gx[i] = reflect01(nx)
        gy[i] = reflect01(ny)
      }
    }

    function kickGrains(strength: number) {
      for (let i = 0; i < N_GRAINS; i++) {
        const angle = Math.random() * PI * 2
        const dist = (0.25 + Math.random() * 0.75) * strength
        gx[i] = reflect01(gx[i] + Math.cos(angle) * dist)
        gy[i] = reflect01(gy[i] + Math.sin(angle) * dist)
      }
    }

    let lastModeKey = ''
    let initialised = false
    let lastT = 0

    const grainColors = ['#fef3c7', '#fbbf24', '#fffbeb'] // cream, warm amber, bright ivory

    return {
      step(t, p) {
        const m = Math.max(1, Math.min(7, Math.round(Number(p.m ?? defaults.m))))
        const n = Math.max(1, Math.min(7, Math.round(Number(p.n ?? defaults.n))))
        const sign: 1 | -1 = p.symmetry === 'antisymmetric' ? -1 : 1
        const excitation = Math.max(0.1, Number(p.excitation ?? defaults.excitation))

        const modeKey = `${m}|${n}|${sign}`
        if (modeKey !== lastModeKey) {
          renderContourField(m, n, sign)
          if (!initialised) {
            // Pre-warm settlement so frame 0 immediately displays the standing-wave pattern
            for (let s = 0; s < 26; s++) stepGrains(m, n, sign, excitation, 1)
            initialised = true
          } else {
            // Kick grains gently so they visibly dance into the new nodal curves
            kickGrains(0.085)
          }
          lastModeKey = modeKey
          lastT = t
        } else {
          let dtMs = t - lastT
          lastT = t
          if (!(dtMs > 0) || dtMs > 60) dtMs = 16
          const dtScale = dtMs / 16.67
          stepGrains(m, n, sign, excitation, dtScale)
        }

        // ── Paint canvas background ───────────────────────────────────────────
        ctx.fillStyle = theme.bg
        ctx.fillRect(0, 0, w, h)

        // ── Plate surface (nodal contour field) ───────────────────────────────
        if (off) {
          ctx.save()
          ctx.imageSmoothingEnabled = true
          ctx.drawImage(off, plateX, plateY, side, side)
          ctx.restore()
        } else {
          ctx.fillStyle = '#14161c'
          ctx.fillRect(plateX, plateY, side, side)
        }

        // Subtle centre driver pin
        const pinX = plateX + side * 0.5
        const pinY = plateY + side * 0.5
        ctx.strokeStyle = '#ff7a59'
        ctx.globalAlpha = 0.3
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.arc(pinX, pinY, Math.max(2.5, side * 0.015), 0, PI * 2)
        ctx.stroke()

        // ── Sand grains (batched by tone for crisp, fast drawing) ─────────────
        const grainSize = side >= 220 ? 1.55 : side >= 120 ? 1.25 : 1.0
        for (let tone = 0; tone < 3; tone++) {
          ctx.fillStyle = grainColors[tone]
          ctx.globalAlpha = tone === 2 ? 0.96 : tone === 0 ? 0.88 : 0.84
          for (let i = 0; i < N_GRAINS; i++) {
            if (gWarm[i] !== tone) continue
            const px = plateX + gx[i] * side
            const py = plateY + gy[i] * side
            ctx.fillRect(px - grainSize * 0.5, py - grainSize * 0.5, grainSize, grainSize)
          }
        }
        ctx.globalAlpha = 1

        // ── Brushed metallic plate border ─────────────────────────────────────
        ctx.strokeStyle = theme.fg
        ctx.globalAlpha = isDark ? 0.28 : 0.45
        ctx.lineWidth = 1.5
        ctx.strokeRect(plateX + 0.5, plateY + 0.5, side - 1, side - 1)
        ctx.globalAlpha = 1

        // ── Compact responsive HUD ────────────────────────────────────────────
        if (showHud) {
          const compact = w < 420
          const symChar = sign > 0 ? '+' : '−'
          const degenerate = m === n && sign === -1
          const line1 = degenerate
            ? `Mode (${m}, ${n})  ${symChar}   null mode (Z ≡ 0)`
            : `Mode (${m}, ${n})  ${symChar}   excitation ${excitation.toFixed(1)}`
          const line2 = compact
            ? `cos(${m}πx)cos(${n}πy) ${symChar} cos(${n}πx)cos(${m}πy)`
            : `Z(x,y) = cos(${m}πx)cos(${n}πy) ${symChar} cos(${n}πx)cos(${m}πy)`

          ctx.font = compact ? '9px monospace' : '10px monospace'
          ctx.textAlign = 'center'
          ctx.textBaseline = 'top'
          ctx.fillStyle = theme.fg
          ctx.globalAlpha = 0.92
          ctx.fillText(line1, w * 0.5, 8)
          ctx.globalAlpha = 0.62
          ctx.fillStyle = degenerate ? '#ff7a59' : theme.fg
          ctx.fillText(line2, w * 0.5, compact ? 20 : 21)
          ctx.textAlign = 'left'
          ctx.globalAlpha = 1
        }
      },
    }
  },
}
