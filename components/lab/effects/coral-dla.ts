import type { ControlSpec, EffectModule, Params } from '@/lib/lab/types'

/**
 * Diffusion-Limited Aggregation (DLA) — Coral, Lichen & Mineral Branching.
 *
 * Particles spawn on a launch circle (or horizontal ceiling in 'line' mode)
 * outside the active cluster radius R_max and execute fast random walks on a
 * 180×180 grid until they contact an occupied cell, sticking with probability
 * `stickiness`. Each stuck cell is coloured by arrival order from a deep teal
 * core through warm sage to luminous amber branching tips. Live mass-radius
 * fractal dimension D = ln(N) / ln(R_g) is shown in a compact HUD. Once the
 * cluster reaches the outer margin, it holds for 2 seconds before regrowing.
 */

const G = 180
const CELLS = G * G
const CX = G >> 1
const CY = G >> 1
const TWO_PI = Math.PI * 2
const HOLD_MS = 2000
const LUT_SIZE = 256

export const controls: ControlSpec[] = [
  { key: 'stickiness', label: 'Stickiness', type: 'range', min: 0.1, max: 1.0, step: 0.05 },
  {
    key: 'seedMode',
    label: 'Seed geometry',
    type: 'select',
    options: [
      { label: 'Point', value: 'point' },
      { label: 'Line', value: 'line' },
      { label: 'Ring', value: 'ring' },
    ],
  },
  { key: 'radialBias', label: 'Radial drift', type: 'range', min: 0, max: 0.3, step: 0.02 },
  { key: 'speed', label: 'Particles / frame', type: 'range', min: 5, max: 40, step: 5 },
]

export const defaults: Params = {
  stickiness: 1.0,
  seedMode: 'point',
  radialBias: 0.04,
  speed: 18,
}

/**
 * Estimate mass-radius fractal dimension D = ln(N) / ln(R_g).
 * Returns 0 when count <= 1 or radiusGyration <= 1 (or non-finite).
 */
export function fractalDimensionEstimate(count: number, radiusGyration: number): number {
  if (
    !Number.isFinite(count) ||
    !Number.isFinite(radiusGyration) ||
    count <= 1 ||
    radiusGyration <= 1
  ) {
    return 0
  }
  return Math.log(count) / Math.log(radiusGyration)
}

function parseHexRgb(hex: string, fallback: [number, number, number]): [number, number, number] {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim())
  if (!m) return fallback
  const n = parseInt(m[1], 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

function buildColorLut(): Uint8Array {
  // Arrival-order ramp: deep teal core -> warm sage -> luminous amber tips
  const stops: readonly [number, number, number, number][] = [
    [0.0, 17, 94, 112], // deep teal
    [0.42, 46, 146, 134], // sea teal
    [0.74, 132, 184, 128], // warm sage
    [0.92, 238, 176, 82], // warm amber
    [1.0, 255, 218, 120], // luminous amber tips
  ]
  const lut = new Uint8Array(LUT_SIZE * 3)
  for (let i = 0; i < LUT_SIZE; i++) {
    const t = i / (LUT_SIZE - 1)
    let s = 0
    while (s < stops.length - 2 && t > stops[s + 1][0]) s++
    const a = stops[s]
    const b = stops[s + 1]
    const u = b[0] > a[0] ? (t - a[0]) / (b[0] - a[0]) : 0
    lut[i * 3] = Math.round(a[1] + (b[1] - a[1]) * u)
    lut[i * 3 + 1] = Math.round(a[2] + (b[2] - a[2]) * u)
    lut[i * 3 + 2] = Math.round(a[3] + (b[3] - a[3]) * u)
  }
  return lut
}

const COLOR_LUT = buildColorLut()

export const CoralDla: EffectModule = {
  controls,
  defaults,
  createRenderer(ctx, dims, theme = { bg: '#0a0a0c', fg: '#ececf0' }) {
    const { w, h, dpr } = dims
    const bgRgb = parseHexRgb(theme.bg, [10, 10, 12])
    const isLight = 0.2126 * bgRgb[0] + 0.7152 * bgRgb[1] + 0.0722 * bgRgb[2] > 140
    const tankBgRgb: [number, number, number] = isLight ? [18, 24, 29] : bgRgb

    // Square viewport for the 180×180 grid (centred with 1:1 aspect ratio)
    const sideCss = Math.max(1, Math.min(w, h))
    const boxX = Math.floor((w - sideCss) * 0.5)
    const boxY = Math.floor((h - sideCss) * 0.5)
    const imgX = Math.round(boxX * dpr)
    const imgY = Math.round(boxY * dpr)
    const imgSide = Math.max(1, Math.round(sideCss * dpr))

    const hasImageData =
      typeof ctx.createImageData === 'function' && typeof ctx.putImageData === 'function'
    const img = hasImageData ? ctx.createImageData(imgSide, imgSide) : null
    const imgData = img ? img.data : null
    if (imgData) {
      for (let i = 3; i < imgData.length; i += 4) imgData[i] = 255
    }

    const coordOf = new Int32Array(imgSide)
    for (let p = 0; p < imgSide; p++) coordOf[p] = Math.min(G - 1, ((p * G) / imgSide) | 0)

    // Persistent 180×180 cluster grid: 0 = empty, >0 = arrival order
    const grid = new Uint16Array(CELLS)
    let count = 0
    let seedCount = 0
    let sumX = 0
    let sumY = 0
    let sumX2 = 0
    let sumY2 = 0
    let rMax = 2
    let minY = G - 10
    let doneAt = -1
    let lastSeedMode = ''

    function occupy(x: number, y: number, isSeed: boolean) {
      const idx = y * G + x
      if (grid[idx] !== 0) return
      count++
      grid[idx] = isSeed ? 1 : count
      sumX += x
      sumY += y
      sumX2 += x * x
      sumY2 += y * y
      const r = Math.hypot(x - CX, y - CY)
      if (r > rMax) rMax = r
      if (y < minY) minY = y
    }

    function reset(mode: string) {
      grid.fill(0)
      count = 0
      sumX = 0
      sumY = 0
      sumX2 = 0
      sumY2 = 0
      rMax = 2
      minY = G - 10
      doneAt = -1

      if (mode === 'line') {
        const y0 = G - 8
        for (let x = 14; x < G - 14; x++) {
          occupy(x, y0, true)
        }
      } else if (mode === 'ring') {
        const rad = 16
        const steps = 96
        for (let k = 0; k < steps; k++) {
          const ang = (k / steps) * TWO_PI
          const x = Math.round(CX + Math.cos(ang) * rad)
          const y = Math.round(CY + Math.sin(ang) * rad)
          if (x > 2 && x < G - 3 && y > 2 && y < G - 3) {
            occupy(x, y, true)
          }
        }
      } else {
        occupy(CX, CY, true)
      }
      seedCount = count
    }

    function hasOccupiedNeighbour(x: number, y: number): boolean {
      const idx = y * G + x
      return (
        grid[idx - 1] !== 0 ||
        grid[idx + 1] !== 0 ||
        grid[idx - G] !== 0 ||
        grid[idx + G] !== 0
      )
    }

    function walkParticle(mode: string, stickiness: number, radialBias: number): boolean {
      let wx: number
      let wy: number

      if (mode === 'line') {
        const launchY = Math.max(3, minY - 9)
        wx = 4 + ((Math.random() * (G - 8)) | 0)
        wy = launchY
        for (let step = 0; step < 2600; step++) {
          if (wx <= 1 || wx >= G - 2 || wy <= 1 || wy >= G - 2) return false
          if (grid[wy * G + wx] === 0 && hasOccupiedNeighbour(wx, wy)) {
            if (stickiness >= 1 || Math.random() < stickiness) {
              occupy(wx, wy, false)
              return true
            }
          }
          // Random walk with downward drift bias in line mode
          const r = Math.random()
          if (radialBias > 0 && r < radialBias) {
            wy++
          } else {
            const d = (Math.random() * 4) | 0
            if (d === 0) wx--
            else if (d === 1) wx++
            else if (d === 2) wy--
            else wy++
          }
          if (wx < 2) wx = G - 3
          else if (wx > G - 3) wx = 2
          if (wy < 2 || wy >= G - 2) return false
        }
        return false
      }

      // Point or Ring mode: spawn on growing launch circle outside R_max
      const launchR = Math.min(G * 0.47, Math.max(rMax + 5, 10))
      const killR = Math.min(G * 0.495, launchR + 18)
      const ang = Math.random() * TWO_PI
      wx = Math.round(CX + Math.cos(ang) * launchR)
      wy = Math.round(CY + Math.sin(ang) * launchR)

      for (let step = 0; step < 2600; step++) {
        if (wx <= 1 || wx >= G - 2 || wy <= 1 || wy >= G - 2) return false

        const dx = wx - CX
        const dy = wy - CY
        const dist = Math.hypot(dx, dy)
        if (dist > killR) return false

        if (grid[wy * G + wx] === 0 && hasOccupiedNeighbour(wx, wy)) {
          if (stickiness >= 1 || Math.random() < stickiness) {
            occupy(wx, wy, false)
            return true
          }
        }

        // Fast jump when safely outside the active cluster envelope
        const gapToCluster = dist - rMax - 2
        if (gapToCluster > 3) {
          const jump = Math.min(6, (gapToCluster * 0.5) | 0)
          const d = (Math.random() * 4) | 0
          if (d === 0) wx -= jump
          else if (d === 1) wx += jump
          else if (d === 2) wy -= jump
          else wy += jump
        } else if (radialBias > 0 && Math.random() < radialBias) {
          // Drift toward centre
          if (Math.abs(dx) >= Math.abs(dy)) {
            wx += dx > 0 ? -1 : 1
          } else {
            wy += dy > 0 ? -1 : 1
          }
        } else {
          const d = (Math.random() * 4) | 0
          if (d === 0) wx--
          else if (d === 1) wx++
          else if (d === 2) wy--
          else wy++
        }
      }
      return false
    }

    return {
      step(t, p) {
        if (w < 8 || h < 8) return
        const stickiness = Math.max(0.1, Math.min(1, Number(p.stickiness ?? defaults.stickiness)))
        const seedMode = String(p.seedMode ?? defaults.seedMode)
        const radialBias = Math.max(0, Math.min(0.3, Number(p.radialBias ?? defaults.radialBias)))
        const speed = Math.max(5, Math.min(40, Math.round(Number(p.speed ?? defaults.speed))))

        if (seedMode !== lastSeedMode) {
          reset(seedMode)
          lastSeedMode = seedMode
        }

        const reachedMargin =
          seedMode === 'line'
            ? minY <= 14 || count >= 5200
            : rMax >= G * 0.44 || count >= 5200

        if (reachedMargin) {
          if (doneAt < 0) doneAt = t
          else if (t - doneAt >= HOLD_MS) {
            reset(seedMode)
          }
        } else {
          doneAt = -1
          let added = 0
          let attempts = 0
          const maxAttempts = speed * 4
          while (added < speed && attempts < maxAttempts) {
            attempts++
            if (walkParticle(seedMode, stickiness, radialBias)) added++
          }
        }

        // Compute radius of gyration R_g and mass-radius fractal dimension D
        let rg = 0
        if (count > 1) {
          const mx = sumX / count
          const my = sumY / count
          const varR2 = (sumX2 + sumY2) / count - (mx * mx + my * my)
          rg = Math.sqrt(Math.max(0, varR2))
        }
        const fracD = fractalDimensionEstimate(count, rg)

        // ---- Draw background ----
        ctx.fillStyle = theme.bg
        ctx.fillRect(0, 0, w, h)

        // ---- Blit 180×180 cluster grid ----
        const span = Math.max(1, count - seedCount)
        if (img && imgData) {
          let di = 0
          for (let py = 0; py < imgSide; py++) {
            const rowBase = coordOf[py] * G
            for (let px = 0; px < imgSide; px++) {
              const order = grid[rowBase + coordOf[px]]
              if (order === 0) {
                imgData[di] = tankBgRgb[0]
                imgData[di + 1] = tankBgRgb[1]
                imgData[di + 2] = tankBgRgb[2]
              } else {
                const norm =
                  order <= 1 ? 0 : Math.min(1, Math.max(0, (order - seedCount) / span))
                const li = ((norm * (LUT_SIZE - 1)) | 0) * 3
                imgData[di] = COLOR_LUT[li]
                imgData[di + 1] = COLOR_LUT[li + 1]
                imgData[di + 2] = COLOR_LUT[li + 2]
              }
              di += 4
            }
          }
          ctx.putImageData(img, imgX, imgY)
        } else {
          ctx.fillStyle = `rgb(${tankBgRgb[0]},${tankBgRgb[1]},${tankBgRgb[2]})`
          ctx.fillRect(boxX, boxY, sideCss, sideCss)
        }

        // Subtle launch envelope indicator
        const scale = sideCss / G
        ctx.strokeStyle = isLight ? '#ececf0' : theme.fg
        ctx.globalAlpha = 0.16
        ctx.lineWidth = 1
        if (seedMode === 'line') {
          const ly = boxY + Math.max(3, minY - 9) * scale
          ctx.beginPath()
          ctx.moveTo(boxX + 6, ly)
          ctx.lineTo(boxX + sideCss - 6, ly)
          ctx.stroke()
        } else {
          const launchR = Math.min(G * 0.47, Math.max(rMax + 5, 10)) * scale
          ctx.beginPath()
          ctx.arc(boxX + CX * scale, boxY + CY * scale, launchR, 0, TWO_PI)
          ctx.stroke()
        }

        // Square frame border
        ctx.strokeStyle = theme.fg
        ctx.globalAlpha = 0.2
        ctx.strokeRect(boxX + 0.5, boxY + 0.5, sideCss - 1, sideCss - 1)
        ctx.globalAlpha = 1

        if (w < 180 || h < 110) return

        // ---- Clean HUD readout ----
        const narrow = w < 420
        const fontSize = narrow ? 9 : 10
        ctx.font = `${fontSize}px monospace`
        ctx.textAlign = 'left'
        ctx.textBaseline = 'top'
        const dStr = fracD > 0 ? fracD.toFixed(2) : '—'
        const line1 = narrow
          ? `DLA · N=${count}  Rg=${rg.toFixed(1)}  D=${dStr}`
          : `DLA · ${G}×${G}   N=${count}   Rg=${rg.toFixed(1)}   D=${dStr}`
        const status = doneAt >= 0 ? 'holding · regrow' : `stick=${stickiness.toFixed(2)}  drift=${radialBias.toFixed(2)}`
        const hudW = Math.min(
          w - 16,
          Math.max(ctx.measureText(line1).width, ctx.measureText(status).width) + 12,
        )
        const hudX = Math.max(6, boxX + 6)
        const hudY = Math.max(6, boxY + 6)
        ctx.globalAlpha = 0.74
        ctx.fillStyle = '#0c1116'
        ctx.fillRect(hudX, hudY, hudW, fontSize * 2 + 12)
        ctx.globalAlpha = 0.94
        ctx.fillStyle = '#ececf0'
        ctx.fillText(line1, hudX + 6, hudY + 4)
        ctx.globalAlpha = 0.76
        ctx.fillStyle = '#fbbf24'
        ctx.fillText(status, hudX + 6, hudY + fontSize + 7)
        ctx.globalAlpha = 1
      },
    }
  },
}
