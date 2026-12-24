import type { ControlSpec, EffectModule, Params } from '@/lib/lab/types'

/**
 * Belousov–Zhabotinsky (BZ) Chemical Clock — 2D Barkley Excitable Medium.
 *
 * Models a fast activator u (bromous acid HBrO₂) and a slow recovery inhibitor
 * v (oxidised catalyst) on a periodic 112×112 grid:
 *   ∂_t u = (1/ε) · u(1 − u)(u − (v + b)/a) + D_u ∇²u
 *   ∂_t v = u − v
 *
 * Seeding a broken wavefront backed by a refractory zone winds immediately
 * into clean twin counter-rotating spiral waves: luminous rust-amber oxidised
 * wavefronts sweeping across Prussian-indigo reduced reagent and fading
 * through warm cream refractory tails. Includes a live (u, v) phase-plane
 * inset showing the nullclines and probe trajectory.
 */

export const controls: ControlSpec[] = [
  { key: 'a', label: 'Excitability a', type: 'range', min: 0.55, max: 0.95, step: 0.02 },
  { key: 'b', label: 'Threshold b', type: 'range', min: 0.01, max: 0.09, step: 0.005 },
  { key: 'epsilon', label: 'Time-scale ε', type: 'range', min: 0.015, max: 0.05, step: 0.005 },
  { key: 'speed', label: 'Speed', type: 'range', min: 0.5, max: 2.5, step: 0.25 },
]

export const defaults: Params = {
  a: 0.75,
  b: 0.04,
  epsilon: 0.02,
  speed: 1.25,
}

const L = 112
const H_GRID = 0.5
const INV_6H2 = 1 / (6 * H_GRID * H_GRID) // 9-point isotropic Laplacian scale (D_u = 1)
const DT = 0.004
const PROBE_TRAIL = 84

// Palette anchors: Prussian-indigo reduced rest -> luminous rust-amber oxidised front -> cream refractory tail
const REST_RGB: readonly [number, number, number] = [18, 39, 68] // Prussian indigo
const TAIL_RGB: readonly [number, number, number] = [232, 218, 191] // warm cream refractory
const FRONT_RGB: readonly [number, number, number] = [238, 108, 56] // rust-amber oxidised
const CREST_RGB: readonly [number, number, number] = [255, 174, 92] // hot gold crest

/**
 * Advances a single Barkley excitable cell by explicit Euler step `dt`,
 * given activator `u`, inhibitor `v`, diffusion term `lapU` (= D_u ∇²u),
 * and model parameters `a`, `b`, `eps`. Clamps outputs to [0, 1].
 */
export function barkleyStepCell(
  u: number,
  v: number,
  lapU: number,
  a: number,
  b: number,
  eps: number,
  dt: number,
): { u: number; v: number } {
  const safeA = a > 1e-6 ? a : 1e-6
  const safeEps = eps > 1e-6 ? eps : 1e-6
  const uth = (v + b) / safeA
  const du = (u * (1 - u) * (u - uth)) / safeEps + lapU
  const dv = u - v
  const uNext = u + dt * du
  const vNext = v + dt * dv
  return {
    u: uNext < 0 ? 0 : uNext > 1 ? 1 : uNext,
    v: vNext < 0 ? 0 : vNext > 1 ? 1 : vNext,
  }
}

export const ChemicalClockBz: EffectModule = {
  controls,
  defaults,
  createRenderer(ctx, dims, theme = { bg: '#0a0a0c', fg: '#ececf0' }) {
    const { w, h, dpr } = dims

    // Persistent double-buffered PDE fields (zero per-frame allocations)
    let u = new Float32Array(L * L)
    let v = new Float32Array(L * L)
    let uNext = new Float32Array(L * L)
    let vNext = new Float32Array(L * L)

    // Periodic wrap tables
    const wm = new Int32Array(L)
    const wp = new Int32Array(L)
    for (let i = 0; i < L; i++) {
      wm[i] = (i - 1 + L) % L
      wp[i] = (i + 1) % L
    }

    // Backing-store ImageData with precomputed bilinear interpolation tables
    const dw = Math.max(1, Math.round(w * dpr))
    const dh = Math.max(1, Math.round(h * dpr))
    const img = ctx.createImageData(dw, dh)
    const data = img.data
    for (let i = 3; i < data.length; i += 4) data[i] = 255

    const col0 = new Int32Array(dw)
    const col1 = new Int32Array(dw)
    const colF = new Float32Array(dw)
    for (let px = 0; px < dw; px++) {
      const gx = (px / dw) * L
      const c0 = Math.floor(gx) % L
      col0[px] = c0
      col1[px] = (c0 + 1) % L
      colF[px] = gx - Math.floor(gx)
    }

    const row0 = new Int32Array(dh)
    const row1 = new Int32Array(dh)
    const rowF = new Float32Array(dh)
    for (let py = 0; py < dh; py++) {
      const gy = (py / dh) * L
      const r0 = Math.floor(gy) % L
      row0[py] = r0 * L
      row1[py] = ((r0 + 1) % L) * L
      rowF[py] = gy - Math.floor(gy)
    }

    // Probe phase-plane ring buffer
    const probeX = Math.floor(L * 0.34)
    const probeY = Math.floor(L * 0.38)
    const probeIdx = probeY * L + probeX
    const trailU = new Float32Array(PROBE_TRAIL)
    const trailV = new Float32Array(PROBE_TRAIL)
    let trailHead = 0
    let trailCount = 0

    let seeded = false
    let quietSinceMs = -1

    function advanceOneSubstep(a: number, b: number, eps: number) {
      const invA = 1 / a
      const invEps = 1 / eps

      for (let y = 0; y < L; y++) {
        const rC = y * L
        const rN = wm[y] * L
        const rS = wp[y] * L
        for (let x = 0; x < L; x++) {
          const xW = wm[x]
          const xE = wp[x]
          const idx = rC + x
          const uc = u[idx]
          const vc = v[idx]

          // 9-point isotropic Laplacian keeps spiral tips circular, not square
          const lapU =
            (4 * (u[rC + xW] + u[rC + xE] + u[rN + x] + u[rS + x]) +
              (u[rN + xW] + u[rN + xE] + u[rS + xW] + u[rS + xE]) -
              20 * uc) *
            INV_6H2

          const uth = (vc + b) * invA
          let un = uc + DT * (uc * (1 - uc) * (uc - uth) * invEps + lapU)
          let vn = vc + DT * (uc - vc)
          if (un < 0) un = 0
          else if (un > 1) un = 1
          if (vn < 0) vn = 0
          else if (vn > 1) vn = 1
          uNext[idx] = un
          vNext[idx] = vn
        }
      }

      const tu = u; u = uNext; uNext = tu
      const tv = v; v = vNext; vNext = tv
    }

    function seedTwinSpirals(a: number, b: number, eps: number) {
      u.fill(0)
      v.fill(0)
      const xStart = Math.floor(L * 0.24)
      const xEnd = Math.floor(L * 0.76)
      const yFrontTop = Math.floor(L * 0.45)
      const yFrontBot = Math.floor(L * 0.52)
      const yRefBot = Math.floor(L * 0.61)

      for (let y = yFrontTop; y < yFrontBot; y++) {
        const row = y * L
        for (let x = xStart; x < xEnd; x++) u[row + x] = 0.96
      }
      for (let y = yFrontBot; y < yRefBot; y++) {
        const row = y * L
        for (let x = xStart; x < xEnd; x++) v[row + x] = 0.56
      }

      // Warm up briefly so frame 0 opens with curling spiral tips already alive
      for (let k = 0; k < 42; k++) advanceOneSubstep(a, b, eps)

      trailHead = 0
      trailCount = 0
      quietSinceMs = -1
    }

    return {
      step(t, p) {
        const a = Math.max(0.55, Math.min(0.95, (p.a as number) || 0.75))
        const b = Math.max(0.01, Math.min(0.09, (p.b as number) || 0.04))
        const eps = Math.max(0.015, Math.min(0.05, (p.epsilon as number) || 0.02))
        const speed = Math.max(0.5, Math.min(2.5, (p.speed as number) || 1.25))

        if (!seeded) {
          seedTwinSpirals(a, b, eps)
          seeded = true
        }

        const substeps = Math.max(1, Math.round(speed * 7))
        for (let s = 0; s < substeps; s++) {
          advanceOneSubstep(a, b, eps)
        }

        // Measure excited fraction + auto-reseed if extreme params extinguished waves
        let excitedCount = 0
        let maxU = 0
        for (let i = 0; i < L * L; i++) {
          const ui = u[i]
          if (ui > maxU) maxU = ui
          if (ui > 0.45) excitedCount++
        }
        if (maxU < 0.08) {
          if (quietSinceMs < 0) quietSinceMs = t
          else if (t - quietSinceMs > 1600) seedTwinSpirals(a, b, eps)
        } else {
          quietSinceMs = -1
        }

        // Record probe point into (u, v) phase-plane ring buffer
        trailU[trailHead] = u[probeIdx]
        trailV[trailHead] = v[probeIdx]
        trailHead = (trailHead + 1) % PROBE_TRAIL
        if (trailCount < PROBE_TRAIL) trailCount++

        // ── Render field into ImageData (smooth bilinear upscale) ─────────
        let di = 0
        for (let py = 0; py < dh; py++) {
          const r0 = row0[py]
          const r1 = row1[py]
          const fy = rowF[py]
          const iy = 1 - fy
          for (let px = 0; px < dw; px++) {
            const c0 = col0[px]
            const c1 = col1[px]
            const fx = colF[px]
            const ix = 1 - fx

            const i00 = r0 + c0
            const i10 = r0 + c1
            const i01 = r1 + c0
            const i11 = r1 + c1

            const w00 = ix * iy
            const w10 = fx * iy
            const w01 = ix * fy
            const w11 = fx * fy

            const uu = u[i00] * w00 + u[i10] * w10 + u[i01] * w01 + u[i11] * w11
            const vv = v[i00] * w00 + v[i10] * w10 + v[i01] * w01 + v[i11] * w11

            // Base: Prussian-indigo reduced reagent blended toward warm cream refractory tail with v
            const tailMix = vv > 0.65 ? 1 : vv / 0.65
            const tSmooth = tailMix * tailMix * (3 - 2 * tailMix) * 0.82
            let r = REST_RGB[0] + (TAIL_RGB[0] - REST_RGB[0]) * tSmooth
            let g = REST_RGB[1] + (TAIL_RGB[1] - REST_RGB[1]) * tSmooth
            let bl = REST_RGB[2] + (TAIL_RGB[2] - REST_RGB[2]) * tSmooth

            // Oxidised rust-amber wavefront on top, brightening to gold at crest
            if (uu > 0.02) {
              const uMix = uu > 1 ? 1 : uu
              const crest = uMix > 0.72 ? (uMix - 0.72) / 0.28 : 0
              const fr = FRONT_RGB[0] + (CREST_RGB[0] - FRONT_RGB[0]) * crest
              const fg = FRONT_RGB[1] + (CREST_RGB[1] - FRONT_RGB[1]) * crest
              const fb = FRONT_RGB[2] + (CREST_RGB[2] - FRONT_RGB[2]) * crest
              const blend = Math.pow(uMix, 0.75)
              r += (fr - r) * blend
              g += (fg - g) * blend
              bl += (fb - bl) * blend
            }

            data[di] = r | 0
            data[di + 1] = g | 0
            data[di + 2] = bl | 0
            di += 4
          }
        }
        ctx.putImageData(img, 0, 0)

        if (w < 120 || h < 80) return

        // Subtle crosshair marking the phase-plane probe location on the dish
        const probeScreenX = (probeX / L) * w
        const probeScreenY = (probeY / L) * h
        ctx.strokeStyle = '#ffffff'
        ctx.globalAlpha = 0.65
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.arc(probeScreenX, probeScreenY, 3.5, 0, Math.PI * 2)
        ctx.stroke()

        // ── Top-left HUD badge ────────────────────────────────────────────
        const compact = w < 420
        const excPct = (excitedCount / (L * L)) * 100
        ctx.font = compact ? '9px monospace' : '10px monospace'
        ctx.textAlign = 'left'
        ctx.textBaseline = 'top'
        const line1 = `BZ · Barkley ${L}×${L}   exc ${excPct.toFixed(1)}%`
        const line2 = `a=${a.toFixed(2)}  b=${b.toFixed(3)}  ε=${eps.toFixed(3)}`
        const tw = Math.min(w - 20, Math.max(ctx.measureText(line1).width, ctx.measureText(line2).width))
        ctx.globalAlpha = 0.76
        ctx.fillStyle = theme.bg
        ctx.fillRect(6, 6, tw + 12, compact ? 28 : 30)
        ctx.globalAlpha = 0.92
        ctx.fillStyle = theme.fg
        ctx.fillText(line1, 11, 10)
        ctx.fillText(line2, 11, compact ? 21 : 22)

        // ── Bottom-right (u, v) excitable phase-plane inset ───────────────
        const insetSize = Math.max(66, Math.min(104, Math.floor(Math.min(w, h) * 0.28)))
        const ix = w - insetSize - 10
        const iy = h - insetSize - 10
        const ip = 12
        const inner = insetSize - ip * 2

        ctx.globalAlpha = 0.8
        ctx.fillStyle = theme.bg
        ctx.fillRect(ix, iy, insetSize, insetSize)
        ctx.strokeStyle = theme.fg
        ctx.globalAlpha = 0.3
        ctx.lineWidth = 1
        ctx.strokeRect(ix, iy, insetSize, insetSize)

        const toUX = (uVal: number) => ix + ip + Math.max(0, Math.min(1, uVal)) * inner
        const toVY = (vVal: number) => iy + ip + (1 - Math.max(0, Math.min(1, vVal))) * inner

        // v-nullcline (v = u)
        ctx.save()
        ctx.strokeStyle = theme.fg
        ctx.globalAlpha = 0.32
        ctx.setLineDash([2, 2])
        ctx.beginPath()
        ctx.moveTo(toUX(0), toVY(0))
        ctx.lineTo(toUX(1), toVY(1))
        ctx.stroke()
        ctx.restore()

        // u-nullcline middle branch: v = a·u − b (clipped to [0, 1]²)
        const u0 = Math.max(0, b / a)
        const u1 = Math.min(1, (1 + b) / a)
        const v0 = Math.max(0, a * u0 - b)
        const v1 = Math.min(1, a * u1 - b)
        ctx.strokeStyle = '#00b4d8'
        ctx.globalAlpha = 0.65
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.moveTo(toUX(u0), toVY(v0))
        ctx.lineTo(toUX(u1), toVY(v1))
        ctx.stroke()

        // Probe trajectory trail
        if (trailCount >= 2) {
          const oldest = trailCount < PROBE_TRAIL ? 0 : trailHead
          ctx.strokeStyle = '#ff7a59'
          ctx.globalAlpha = 0.9
          ctx.lineWidth = 1.35
          ctx.beginPath()
          for (let k = 0; k < trailCount; k++) {
            const idx = (oldest + k) % PROBE_TRAIL
            const pxPos = toUX(trailU[idx])
            const pyPos = toVY(trailV[idx])
            if (k === 0) ctx.moveTo(pxPos, pyPos)
            else ctx.lineTo(pxPos, pyPos)
          }
          ctx.stroke()

          // Current probe dot
          const latest = (trailHead - 1 + PROBE_TRAIL) % PROBE_TRAIL
          ctx.fillStyle = '#ffae5c'
          ctx.globalAlpha = 1
          ctx.beginPath()
          ctx.arc(toUX(trailU[latest]), toVY(trailV[latest]), 2.4, 0, Math.PI * 2)
          ctx.fill()
        }

        // Inset axis labels
        ctx.font = '8px monospace'
        ctx.fillStyle = theme.fg
        ctx.globalAlpha = 0.65
        ctx.textAlign = 'left'
        ctx.textBaseline = 'top'
        ctx.fillText('v', ix + 3, iy + 3)
        ctx.textAlign = 'right'
        ctx.textBaseline = 'bottom'
        ctx.fillText('u', ix + insetSize - 3, iy + insetSize - 2)

        ctx.textAlign = 'left'
        ctx.textBaseline = 'alphabetic'
        ctx.globalAlpha = 1
      },
    }
  },
}
