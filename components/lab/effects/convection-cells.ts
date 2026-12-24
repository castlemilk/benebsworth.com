import type { ControlSpec, EffectModule, Params } from '@/lib/lab/types'

/**
 * 2D Rayleigh–Bénard Thermal Convection on a 72×36 fluid tank (aspect ratio 2:1).
 *
 * Heated from below (T = 1) and cooled from above (T = 0) with free-slip walls
 * and insulating sides, governed by the Boussinesq vorticity–streamfunction
 * equations:
 *   ∂ω/∂t + u·∇ω = Pr ∇²ω + Pr Ra ∂T/∂x
 *   ∇²ψ = −ω   (u = ∂ψ/∂z, w = −∂ψ/∂x)
 *   ∂T/∂t + u·∇T = ∇²T
 *
 * Semi-Lagrangian advection paired with implicit backward-Euler Gauss–Seidel
 * diffusion and warm-started SOR Poisson solves keeps every slider combination
 * strictly bounded and smooth without explicit CFL blow-up.
 */

export const NX = 72
export const NY = 36

export const controls: ControlSpec[] = [
  { key: 'rayleigh', label: 'Rayleigh Ra (×10³)', type: 'range', min: 1, max: 30, step: 1 },
  { key: 'prandtl', label: 'Prandtl Pr', type: 'range', min: 0.5, max: 5.0, step: 0.25 },
  { key: 'showVectors', label: 'Velocity arrows', type: 'toggle' },
  { key: 'speed', label: 'Speed', type: 'range', min: 0.5, max: 2.5, step: 0.25 },
]

export const defaults: Params = {
  rayleigh: 12,
  prandtl: 1.5,
  showVectors: true,
  speed: 1.0,
}

/**
 * Analytical critical Rayleigh number for free-slip isothermal plates
 * (Lord Rayleigh, 1916): Ra_c = (27/4) π^4 ≈ 657.511.
 */
export function criticalRayleighFreeSlip(): number {
  return (27 / 4) * Math.pow(Math.PI, 4)
}

/**
 * Compute the instantaneous plate-averaged Nusselt number Nu (ratio of total
 * heat flux to pure conduction) from a temperature field `temp` stored in
 * row-major order where row 0 is the cold top plate (T = 0) and row ny-1 is
 * the hot bottom plate (T = 1).
 *
 * For pure linear conduction T(j) = j / (ny - 1), returns exactly 1.0.
 */
export function nusseltNumber(temp: ArrayLike<number>, nx: number, ny: number): number {
  if (nx < 1 || ny < 2) return 1
  const h = 1 / (ny - 1)
  let topFlux = 0
  let botFlux = 0

  if (ny >= 3) {
    // Second-order one-sided finite differences at both conducting plates.
    const row1 = nx
    const row2 = 2 * nx
    const rowN1 = (ny - 1) * nx
    const rowN2 = (ny - 2) * nx
    const rowN3 = (ny - 3) * nx
    for (let i = 0; i < nx; i++) {
      topFlux += (-3 * temp[i] + 4 * temp[row1 + i] - temp[row2 + i]) / (2 * h)
      botFlux += (3 * temp[rowN1 + i] - 4 * temp[rowN2 + i] + temp[rowN3 + i]) / (2 * h)
    }
  } else {
    for (let i = 0; i < nx; i++) {
      const g = (temp[nx + i] - temp[i]) / h
      topFlux += g
      botFlux += g
    }
  }

  const nu = 0.5 * (topFlux + botFlux) / nx
  return Number.isFinite(nu) ? Math.max(0.5, nu) : 1
}

// Glowing Prussian-blue -> ocean cyan -> warm gold -> vermilion LUT (256 entries)
const COLOR_LUT = new Uint8Array(256 * 3)
{
  const stops: readonly [number, number, number, number][] = [
    [0.0, 10, 29, 61],     // deep Prussian blue (#0a1d3d)
    [0.28, 22, 92, 134],   // cobalt / steel teal (#165c86)
    [0.52, 82, 160, 168],  // mid-depth seafoam (#52a0a8)
    [0.74, 242, 188, 98],  // warm ochre gold (#f2bc62)
    [1.0, 232, 58, 36],    // glowing vermilion (#e83a24)
  ]
  for (let k = 0; k < 256; k++) {
    const t = k / 255
    let s = 0
    while (s < stops.length - 2 && t > stops[s + 1][0]) s++
    const a = stops[s]
    const b = stops[s + 1]
    const u = Math.max(0, Math.min(1, (t - a[0]) / Math.max(1e-6, b[0] - a[0])))
    COLOR_LUT[k * 3] = Math.round(a[1] + (b[1] - a[1]) * u)
    COLOR_LUT[k * 3 + 1] = Math.round(a[2] + (b[2] - a[2]) * u)
    COLOR_LUT[k * 3 + 2] = Math.round(a[3] + (b[3] - a[3]) * u)
  }
}

export const ConvectionCells: EffectModule = {
  controls,
  defaults,
  createRenderer(ctx, dims, theme = { bg: '#0a0a0c', fg: '#ececf0' }) {
    const { w, h, dpr } = dims
    const N = NX * NY
    const dx = 1 / (NY - 1) // square grid cells: H = 1, L = (NX-1)/(NY-1) ≈ 2.03
    const inv2Dx = 1 / (2 * dx)
    const dx2 = dx * dx

    const temp = new Float32Array(N)
    const tempTmp = new Float32Array(N)
    const omega = new Float32Array(N)
    const omegaTmp = new Float32Array(N)
    const psi = new Float32Array(N)
    const vx = new Float32Array(N)
    const vy = new Float32Array(N) // canvas-downward velocity (+j direction)

    const canImageData = typeof ctx.createImageData === 'function' && typeof ctx.putImageData === 'function'
    let img: ImageData | null = null
    let imgW = 0
    let imgH = 0
    let xIdx0 = new Int32Array(0)
    let xIdx1 = new Int32Array(0)
    let xFrac = new Float32Array(0)
    let yIdx0 = new Int32Array(0)
    let yIdx1 = new Int32Array(0)
    let yFrac = new Float32Array(0)

    let smoothNu = 1
    let lastT = 0
    let initialised = false

    function ensureImage(tw: number, th: number) {
      if (!canImageData) return
      const dw = Math.max(1, Math.round(tw * dpr))
      const dh = Math.max(1, Math.round(th * dpr))
      if (img && imgW === dw && imgH === dh) return
      imgW = dw
      imgH = dh
      img = ctx.createImageData(dw, dh)
      const data = img.data
      for (let i = 3; i < data.length; i += 4) data[i] = 255

      xIdx0 = new Int32Array(dw)
      xIdx1 = new Int32Array(dw)
      xFrac = new Float32Array(dw)
      for (let px = 0; px < dw; px++) {
        const fx = (px / Math.max(1, dw - 1)) * (NX - 1)
        const i0 = Math.min(NX - 2, Math.max(0, fx | 0))
        xIdx0[px] = i0
        xIdx1[px] = i0 + 1
        xFrac[px] = fx - i0
      }

      yIdx0 = new Int32Array(dh)
      yIdx1 = new Int32Array(dh)
      yFrac = new Float32Array(dh)
      for (let py = 0; py < dh; py++) {
        const fy = (py / Math.max(1, dh - 1)) * (NY - 1)
        const j0 = Math.min(NY - 2, Math.max(0, fy | 0))
        yIdx0[py] = j0
        yIdx1[py] = j0 + 1
        yFrac[py] = fy - j0
      }
    }

    function applyTempBC(f: Float32Array) {
      // Top plate cold (T = 0), bottom plate hot (T = 1)
      const bot = (NY - 1) * NX
      for (let i = 0; i < NX; i++) {
        f[i] = 0
        f[bot + i] = 1
      }
      // Insulating left & right side walls (∂T/∂x = 0)
      for (let j = 1; j < NY - 1; j++) {
        const row = j * NX
        f[row] = f[row + 1]
        f[row + NX - 1] = f[row + NX - 2]
      }
    }

    function applyZeroWallBC(f: Float32Array) {
      const bot = (NY - 1) * NX
      for (let i = 0; i < NX; i++) {
        f[i] = 0
        f[bot + i] = 0
      }
      for (let j = 1; j < NY - 1; j++) {
        const row = j * NX
        f[row] = 0
        f[row + NX - 1] = 0
      }
    }

    function bilinear(src: Float32Array, gx: number, gy: number): number {
      const cx = gx < 0 ? 0 : gx > NX - 1.001 ? NX - 1.001 : gx
      const cy = gy < 0 ? 0 : gy > NY - 1.001 ? NY - 1.001 : gy
      const i0 = cx | 0
      const j0 = cy | 0
      const fx = cx - i0
      const fy = cy - j0
      const r0 = j0 * NX + i0
      const r1 = r0 + NX
      const v0 = src[r0] + (src[r0 + 1] - src[r0]) * fx
      const v1 = src[r1] + (src[r1 + 1] - src[r1]) * fx
      return v0 + (v1 - v0) * fy
    }

    function advect(src: Float32Array, dst: Float32Array, dt: number) {
      const scale = dt / dx
      for (let j = 1; j < NY - 1; j++) {
        const row = j * NX
        for (let i = 1; i < NX - 1; i++) {
          const idx = row + i
          const bx = i - vx[idx] * scale
          const by = j - vy[idx] * scale
          dst[idx] = bilinear(src, bx, by)
        }
      }
    }

    function diffuseImplicit(
      field: Float32Array,
      rhs: Float32Array,
      nu: number,
      dt: number,
      iterations: number,
      isTemp: boolean,
    ) {
      const alpha = (nu * dt) / dx2
      const invDen = 1 / (1 + 4 * alpha)
      field.set(rhs)
      for (let iter = 0; iter < iterations; iter++) {
        for (let j = 1; j < NY - 1; j++) {
          const row = j * NX
          for (let i = 1; i < NX - 1; i++) {
            const idx = row + i
            field[idx] =
              (rhs[idx] +
                alpha *
                  (field[idx - 1] + field[idx + 1] + field[idx - NX] + field[idx + NX])) *
              invDen
          }
        }
        if (isTemp) applyTempBC(field)
        else applyZeroWallBC(field)
      }
    }

    function solveStreamfunction(iterations: number) {
      // Solve ∇²ψ = −ω via SOR (over-relaxation ω_sor = 1.68)
      const sor = 1.68
      for (let iter = 0; iter < iterations; iter++) {
        for (let j = 1; j < NY - 1; j++) {
          const row = j * NX
          for (let i = 1; i < NX - 1; i++) {
            const idx = row + i
            const target =
              0.25 * (psi[idx - 1] + psi[idx + 1] + psi[idx - NX] + psi[idx + NX] + dx2 * omega[idx])
            psi[idx] += sor * (target - psi[idx])
          }
        }
      }
      applyZeroWallBC(psi)
    }

    function computeVelocity() {
      vx.fill(0)
      vy.fill(0)
      for (let j = 1; j < NY - 1; j++) {
        const row = j * NX
        for (let i = 1; i < NX - 1; i++) {
          const idx = row + i
          // z points upward (−j), so u = ∂ψ/∂z = (ψ(j-1) - ψ(j+1)) / (2 dx)
          // and downward canvas velocity vy = -w = +∂ψ/∂x = (ψ(i+1) - ψ(i-1)) / (2 dx)
          vx[idx] = (psi[idx - NX] - psi[idx + NX]) * inv2Dx
          vy[idx] = (psi[idx + 1] - psi[idx - 1]) * inv2Dx
        }
      }
    }

    function stepPhysics(ra: number, pr: number, dt: number) {
      // 1. Advect vorticity and add Boussinesq buoyancy torque Pr * Ra * ∂T/∂x
      advect(omega, omegaTmp, dt)
      const buoyCoeff = dt * pr * ra * inv2Dx
      const OMEGA_CLAMP = 6000
      for (let j = 1; j < NY - 1; j++) {
        const row = j * NX
        for (let i = 1; i < NX - 1; i++) {
          const idx = row + i
          const dTdx = temp[idx + 1] - temp[idx - 1]
          let wVal = omegaTmp[idx] + buoyCoeff * dTdx
          if (wVal > OMEGA_CLAMP) wVal = OMEGA_CLAMP
          else if (wVal < -OMEGA_CLAMP) wVal = -OMEGA_CLAMP
          omegaTmp[idx] = wVal
        }
      }
      applyZeroWallBC(omegaTmp)

      // 2. Implicit viscous diffusion (unconditionally stable for any Pr)
      diffuseImplicit(omega, omegaTmp, pr, dt, 6, false)

      // 3. Solve Poisson equation ∇²ψ = −ω and extract velocity (vx, vy)
      solveStreamfunction(18)
      computeVelocity()

      // 4. Semi-Lagrangian thermal advection + implicit thermal diffusion
      advect(temp, tempTmp, dt)
      applyTempBC(tempTmp)
      diffuseImplicit(temp, tempTmp, 1.0, dt, 6, true)

      // Strictly clamp temperature to [0, 1] to prevent any numerical overshoot
      for (let i = 0; i < N; i++) {
        const v = temp[i]
        if (v < 0) temp[i] = 0
        else if (v > 1) temp[i] = 1
      }
      applyTempBC(temp)
    }

    function initTank() {
      omega.fill(0)
      psi.fill(0)
      vx.fill(0)
      vy.fill(0)
      for (let j = 0; j < NY; j++) {
        const yNorm = j / (NY - 1) // 0 top -> 1 bottom
        const sY = Math.sin(Math.PI * yNorm)
        const row = j * NX
        for (let i = 0; i < NX; i++) {
          const xNorm = i / (NX - 1)
          const pert =
            0.09 * sY * Math.cos(Math.PI * 2 * xNorm) +
            0.04 * sY * Math.sin(Math.PI * 3 * xNorm + 0.5)
          temp[row + i] = Math.max(0, Math.min(1, yNorm + pert))
        }
      }
      applyTempBC(temp)
      // Brief deterministic warm-up so frame 1 shows live rising plumes immediately.
      for (let k = 0; k < 22; k++) {
        stepPhysics(12000, 1.5, 0.0022)
      }
      smoothNu = nusseltNumber(temp, NX, NY)
      initialised = true
    }

    return {
      step(timeMs, params) {
        if (w <= 4 || h <= 4) return

        const raK = Math.max(1, Math.min(30, Number(params.rayleigh) || 12))
        const ra = raK * 1000
        const pr = Math.max(0.5, Math.min(5.0, Number(params.prandtl) || 1.5))
        const showVectors = Boolean(params.showVectors)
        const speed = Math.max(0.5, Math.min(2.5, Number(params.speed) || 1.0))

        if (!initialised) {
          initTank()
          lastT = timeMs
        }

        let dtMs = timeMs - lastT
        lastT = timeMs
        if (!(dtMs > 0) || dtMs > 50) dtMs = 16

        // Keep per-substep buoyancy increment strictly smooth even at max Ra & Pr.
        const totalSimDt = (dtMs / 1000) * 0.09 * speed
        const substeps = Math.max(2, Math.min(5, Math.ceil(totalSimDt / 0.0014)))
        const subDt = Math.min(0.0022, totalSimDt / substeps)
        for (let s = 0; s < substeps; s++) {
          stepPhysics(ra, pr, subDt)
        }

        const nuNow = nusseltNumber(temp, NX, NY)
        smoothNu += (nuNow - smoothNu) * 0.15

        // ── Layout (2:1 fluid tank centred nicely with room for plates & HUD) ──
        const compact = w < 420
        const pad = compact ? 8 : 12
        const hudH = compact ? 22 : 24
        const footH = h >= 180 ? 18 : 10
        const availW = Math.max(20, w - pad * 2)
        const availH = Math.max(16, h - pad * 2 - hudH - footH)

        const tankAspect = (NX - 1) / (NY - 1)
        let tankW = availW
        let tankH = tankW / tankAspect
        if (tankH > availH) {
          tankH = availH
          tankW = tankH * tankAspect
        }
        tankW = Math.max(16, Math.floor(tankW))
        tankH = Math.max(12, Math.floor(tankH))
        const tankX = Math.floor((w - tankW) * 0.5)
        const tankY = Math.floor(pad + hudH + (availH - tankH) * 0.5)

        // ── Background ───────────────────────────────────────────────────
        ctx.fillStyle = theme.bg
        ctx.fillRect(0, 0, w, h)

        // ── Temperature field (smooth bilinear ImageData) ────────────────
        if (canImageData) {
          ensureImage(tankW, tankH)
          if (img) {
            const data = img.data
            let di = 0
            for (let py = 0; py < imgH; py++) {
              const r0 = yIdx0[py] * NX
              const r1 = yIdx1[py] * NX
              const fy = yFrac[py]
              for (let px = 0; px < imgW; px++) {
                const i0 = xIdx0[px]
                const i1 = xIdx1[px]
                const fx = xFrac[px]
                const t0 = temp[r0 + i0] + (temp[r0 + i1] - temp[r0 + i0]) * fx
                const t1 = temp[r1 + i0] + (temp[r1 + i1] - temp[r1 + i0]) * fx
                const tVal = t0 + (t1 - t0) * fy
                const lutIdx = Math.max(0, Math.min(255, (tVal * 255) | 0)) * 3
                data[di] = COLOR_LUT[lutIdx]
                data[di + 1] = COLOR_LUT[lutIdx + 1]
                data[di + 2] = COLOR_LUT[lutIdx + 2]
                di += 4
              }
            }
            ctx.putImageData(img, Math.round(tankX * dpr), Math.round(tankY * dpr))
          }
        } else {
          ctx.fillStyle = '#165c86'
          ctx.fillRect(tankX, tankY, tankW, tankH)
        }

        // Cold top plate & hot bottom plate thermal bands
        ctx.fillStyle = '#60a5fa'
        ctx.fillRect(tankX, tankY - 3, tankW, 3)
        ctx.fillStyle = '#f97316'
        ctx.fillRect(tankX, tankY + tankH, tankW, 3)

        // Subtle tank outline
        ctx.strokeStyle = theme.fg
        ctx.globalAlpha = 0.28
        ctx.lineWidth = 1
        ctx.strokeRect(tankX + 0.5, tankY + 0.5, tankW - 1, tankH - 1)
        ctx.globalAlpha = 1

        // ── Optional velocity field arrows ───────────────────────────────
        if (showVectors && tankW >= 120 && tankH >= 60) {
          let maxSpeed = 1e-4
          for (let i = 0; i < N; i++) {
            const sp = Math.hypot(vx[i], vy[i])
            if (sp > maxSpeed) maxSpeed = sp
          }
          const cols = compact ? 12 : 16
          const rows = compact ? 6 : 8
          const maxLen = Math.min(tankW / cols, tankH / rows) * 0.72

          ctx.strokeStyle = '#ffffff'
          ctx.fillStyle = '#ffffff'
          ctx.lineWidth = 1.15
          for (let r = 0; r < rows; r++) {
            const gj = Math.round(((r + 0.5) / rows) * (NY - 1))
            const cy = tankY + (gj / (NY - 1)) * tankH
            for (let c = 0; c < cols; c++) {
              const gi = Math.round(((c + 0.5) / cols) * (NX - 1))
              const cx = tankX + (gi / (NX - 1)) * tankW
              const idx = gj * NX + gi
              const ux = vx[idx]
              const uy = vy[idx]
              const sp = Math.hypot(ux, uy)
              const rel = sp / maxSpeed
              if (rel < 0.08) continue

              const len = Math.max(3, maxLen * Math.sqrt(rel))
              const dxn = ux / sp
              const dyn = uy / sp
              const x0 = cx - dxn * len * 0.45
              const y0 = cy - dyn * len * 0.45
              const x1 = cx + dxn * len * 0.55
              const y1 = cy + dyn * len * 0.55

              ctx.globalAlpha = 0.22 + 0.52 * rel
              ctx.beginPath()
              ctx.moveTo(x0, y0)
              ctx.lineTo(x1, y1)
              const head = Math.min(4.2, len * 0.36)
              const px = -dyn
              const py = dxn
              ctx.moveTo(x1, y1)
              ctx.lineTo(x1 - dxn * head + px * head * 0.55, y1 - dyn * head + py * head * 0.55)
              ctx.moveTo(x1, y1)
              ctx.lineTo(x1 - dxn * head - px * head * 0.55, y1 - dyn * head - py * head * 0.55)
              ctx.stroke()
            }
          }
          ctx.globalAlpha = 1
        }

        // ── Top HUD & plate temperature annotations ──────────────────────
        const raCrit = criticalRayleighFreeSlip()
        const regime = ra < raCrit * 1.15 ? 'conduction' : ra < 14000 ? 'steady rolls' : 'thermal plumes'
        ctx.font = compact ? '9.5px monospace' : '10.5px monospace'
        ctx.textAlign = 'left'
        ctx.textBaseline = 'top'
        ctx.fillStyle = theme.fg
        ctx.globalAlpha = 0.88
        const hud = compact
          ? `Ra=${raK}k  Pr=${pr.toFixed(2)}  Nu=${smoothNu.toFixed(2)}`
          : `Rayleigh–Bénard · Ra=${raK}×10³  Pr=${pr.toFixed(2)}  Nu=${smoothNu.toFixed(2)}  (${regime})`
        ctx.fillText(hud, pad, pad)

        // Footer scale / plate labels
        if (footH >= 14) {
          const fy = tankY + tankH + 6
          ctx.font = compact ? '8.5px monospace' : '9.5px monospace'
          ctx.textBaseline = 'top'
          ctx.globalAlpha = 0.78
          ctx.fillStyle = '#60a5fa'
          ctx.textAlign = 'left'
          ctx.fillText('Top: T=0 (cold)', tankX, fy)
          ctx.fillStyle = '#f97316'
          ctx.textAlign = 'right'
          ctx.fillText('Bottom: T=1 (hot)', tankX + tankW, fy)
        }
        ctx.globalAlpha = 1
      },
    }
  },
}
