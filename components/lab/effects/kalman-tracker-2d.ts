import type { ControlSpec, EffectModule, Params } from '@/lib/lab/types'

/**
 * 2D Constant-Velocity Kalman Filter Tracker.
 *
 * Tracks a smoothly manoeuvring target along a curved figure-eight trajectory
 * from noisy 2D radar position measurements z_k = H x_k + v_k. Propagates the
 * exact 4×4 Riccati error covariance matrix P_{k|k} using the Joseph-form
 * update so P stays symmetric positive-definite, and renders the live rotating
 * 2σ position uncertainty ellipse. Optional periodic radar blackout lets the
 * viewer watch the covariance ellipse inflate during prediction-only coasting
 * and snap tight the instant radar lock returns.
 */

export const controls: ControlSpec[] = [
  { key: 'measNoise', label: 'Radar noise σr', type: 'range', min: 4, max: 45, step: 1, unit: 'px' },
  { key: 'procNoise', label: 'Process noise σq', type: 'range', min: 0.2, max: 6.0, step: 0.2 },
  { key: 'dropout', label: 'Radar blackout', type: 'toggle' },
  { key: 'speed', label: 'Target speed', type: 'range', min: 0.4, max: 2.2, step: 0.1 },
]

export const defaults: Params = {
  measNoise: 20,
  procNoise: 1.4,
  dropout: false,
  speed: 1.0,
}

export type State4 = [number, number, number, number]

export type KalmanPredictResult = {
  x: State4
  P: number[]
}

export type KalmanUpdateResult = {
  x: State4
  P: number[]
  /** 4×2 Kalman gain matrix in row-major order. */
  K: number[]
  innovation: [number, number]
  /** Trace of the 2×2 position gain sub-block (K_00 + K_11). */
  gainTrace: number
}

export type EllipseAxes = {
  major: number
  minor: number
  angle: number
}

/**
 * Exact 4×4 constant-velocity Kalman prediction step:
 *   x_{k|k-1} = F x_{k-1|k-1}
 *   P_{k|k-1} = F P_{k-1|k-1} F^T + Q(dt, procNoise)
 *
 * State ordering: [px, py, vx, vy]. `P` is a flat 16-element row-major 4×4 matrix.
 * Uses continuous white-noise acceleration process covariance Q.
 */
export function kalmanPredict2d(
  x: readonly [number, number, number, number],
  P: ArrayLike<number>,
  dt: number,
  procNoise: number,
): KalmanPredictResult {
  const xPred: State4 = [
    x[0] + x[2] * dt,
    x[1] + x[3] * dt,
    x[2],
    x[3],
  ]

  // Compute FP for F = [[1,0,dt,0],[0,1,0,dt],[0,0,1,0],[0,0,0,1]]
  const fp = new Array<number>(16)
  for (let c = 0; c < 4; c++) {
    fp[0 * 4 + c] = P[0 * 4 + c] + dt * P[2 * 4 + c]
    fp[1 * 4 + c] = P[1 * 4 + c] + dt * P[3 * 4 + c]
    fp[2 * 4 + c] = P[2 * 4 + c]
    fp[3 * 4 + c] = P[3 * 4 + c]
  }

  // Compute (FP) F^T
  const pPred = new Array<number>(16)
  for (let r = 0; r < 4; r++) {
    const row = r * 4
    pPred[row + 0] = fp[row + 0] + dt * fp[row + 2]
    pPred[row + 1] = fp[row + 1] + dt * fp[row + 3]
    pPred[row + 2] = fp[row + 2]
    pPred[row + 3] = fp[row + 3]
  }

  // Add continuous white-noise acceleration covariance Q
  const q = procNoise * procNoise
  const dt2 = dt * dt
  const dt3 = dt2 * dt
  const qPP = (q * dt3) / 3
  const qPV = (q * dt2) / 2
  const qVV = q * dt

  pPred[0] += qPP
  pPred[2] += qPV
  pPred[5] += qPP
  pPred[7] += qPV
  pPred[8] += qPV
  pPred[10] += qVV
  pPred[13] += qPV
  pPred[15] += qVV

  // Enforce exact symmetry
  for (let r = 0; r < 4; r++) {
    for (let c = r + 1; c < 4; c++) {
      const avg = 0.5 * (pPred[r * 4 + c] + pPred[c * 4 + r])
      pPred[r * 4 + c] = avg
      pPred[c * 4 + r] = avg
    }
  }

  return { x: xPred, P: pPred }
}

/**
 * Exact 2D position observation Kalman update step with Joseph-form covariance
 * stabilisation:
 *   S = H P H^T + R
 *   K = P H^T S^{-1}
 *   x_{k|k} = x_{k|k-1} + K (z - H x_{k|k-1})
 *   P_{k|k} = (I - K H) P (I - K H)^T + K R K^T
 */
export function kalmanUpdate2d(
  x: readonly [number, number, number, number],
  P: ArrayLike<number>,
  z: readonly [number, number],
  measNoise: number,
): KalmanUpdateResult {
  const rVar = Math.max(1e-6, measNoise * measNoise)

  // Innovation y = z - H x
  const y0 = z[0] - x[0]
  const y1 = z[1] - x[1]

  // Innovation covariance S = P_pos + R (2×2 symmetric)
  const s00 = P[0] + rVar
  const s01 = P[1]
  const s10 = P[4]
  const s11 = P[5] + rVar
  const det = Math.max(1e-12, s00 * s11 - s01 * s10)
  const inv00 = s11 / det
  const inv01 = -s01 / det
  const inv10 = -s10 / det
  const inv11 = s00 / det

  // Kalman gain K = P[:, 0:2] * S^{-1} (4×2)
  const K = new Array<number>(8)
  for (let r = 0; r < 4; r++) {
    const p0 = P[r * 4 + 0]
    const p1 = P[r * 4 + 1]
    K[r * 2 + 0] = p0 * inv00 + p1 * inv10
    K[r * 2 + 1] = p0 * inv01 + p1 * inv11
  }

  const xPost: State4 = [
    x[0] + K[0] * y0 + K[1] * y1,
    x[1] + K[2] * y0 + K[3] * y1,
    x[2] + K[4] * y0 + K[5] * y1,
    x[3] + K[6] * y0 + K[7] * y1,
  ]

  // Joseph form: A = I - K H
  const A = [
    1 - K[0], -K[1], 0, 0,
    -K[2], 1 - K[3], 0, 0,
    -K[4], -K[5], 1, 0,
    -K[6], -K[7], 0, 1,
  ]

  // AP = A * P
  const AP = new Array<number>(16).fill(0)
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      let sum = 0
      for (let k = 0; k < 4; k++) sum += A[r * 4 + k] * P[k * 4 + c]
      AP[r * 4 + c] = sum
    }
  }

  // P_post = AP * A^T + K * R * K^T
  const pPost = new Array<number>(16).fill(0)
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      let sum = 0
      for (let k = 0; k < 4; k++) sum += AP[r * 4 + k] * A[c * 4 + k]
      const krkt = rVar * (K[r * 2 + 0] * K[c * 2 + 0] + K[r * 2 + 1] * K[c * 2 + 1])
      pPost[r * 4 + c] = sum + krkt
    }
  }

  // Enforce exact symmetry
  for (let r = 0; r < 4; r++) {
    for (let c = r + 1; c < 4; c++) {
      const avg = 0.5 * (pPost[r * 4 + c] + pPost[c * 4 + r])
      pPost[r * 4 + c] = avg
      pPost[c * 4 + r] = avg
    }
  }

  return {
    x: xPost,
    P: pPost,
    K,
    innovation: [y0, y1],
    gainTrace: K[0] + K[3],
  }
}

/**
 * Compute principal semi-axes and orientation angle (radians) of the scaled
 * covariance ellipse (default 2σ) for a symmetric 2×2 matrix [[p00, p01], [p01, p11]].
 */
export function ellipseAxes2x2(
  p00: number,
  p01: number,
  p11: number,
  scale = 2,
): EllipseAxes {
  const trace = p00 + p11
  const diff = p00 - p11
  const disc = Math.sqrt(diff * diff + 4 * p01 * p01)
  const lam1 = Math.max(0, 0.5 * (trace + disc))
  const lam2 = Math.max(0, 0.5 * (trace - disc))
  const angle = 0.5 * Math.atan2(2 * p01, diff)
  return {
    major: scale * Math.sqrt(lam1),
    minor: scale * Math.sqrt(lam2),
    angle,
  }
}

function makeGaussianRng(seed: number) {
  let state = seed >>> 0
  const nextUniform = () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  return () => {
    const u1 = Math.max(1e-7, nextUniform())
    const u2 = nextUniform()
    return Math.sqrt(-2 * Math.log(u1)) * Math.cos(Math.PI * 2 * u2)
  }
}

const TRAIL_CAP = 220
const MEAS_CAP = 75
const RADAR_DT = 0.08 // 12.5 Hz radar sweep
const PROC_SCALE = 48 // converts slider procNoise (0.2..6.0) to px/s^2 acceleration scale

export const KalmanTracker2d: EffectModule = {
  controls,
  defaults,
  createRenderer(ctx, dims, theme = { bg: '#0a0a0c', fg: '#ececf0' }) {
    const { w, h } = dims
    const cx = w * 0.5
    const cy = h * 0.52
    const ax = Math.max(24, Math.min(w * 0.37, 260))
    const ay = Math.max(20, Math.min(h * 0.33, 130))

    // Fixed-capacity ring buffers (zero per-frame unbounded allocations)
    const trueX = new Float32Array(TRAIL_CAP)
    const trueY = new Float32Array(TRAIL_CAP)
    const estX = new Float32Array(TRAIL_CAP)
    const estY = new Float32Array(TRAIL_CAP)
    const estCoast = new Uint8Array(TRAIL_CAP)
    let trailHead = 0
    let trailCount = 0

    const measX = new Float32Array(MEAS_CAP)
    const measY = new Float32Array(MEAS_CAP)
    let measHead = 0
    let measCount = 0

    const randn = makeGaussianRng(0x9e3779b9)

    let simTime = 0
    let radarAccum = 0
    let lastTimeMs = 0
    let stateX: State4 = [cx, cy, 0, 0]
    let stateP: number[] = [
      400, 0, 0, 0,
      0, 400, 0, 0,
      0, 0, 200, 0,
      0, 0, 0, 200,
    ]
    let lastGainTrace = 0.5
    let lastMeasX = cx
    let lastMeasY = cy
    let hasLock = true
    let inBlackout = false
    let ewmaMeasErr2 = 400
    let ewmaKalErr2 = 120
    let initialised = false

    function targetAt(t: number): { x: number; y: number; vx: number; vy: number } {
      const om = 0.52
      const x = cx + ax * Math.sin(om * t)
      const y = cy + ay * Math.sin(2 * om * t)
      const vx = ax * om * Math.cos(om * t)
      const vy = ay * 2 * om * Math.cos(2 * om * t)
      return { x, y, vx, vy }
    }

    function pushTrail(tx: number, ty: number, ex: number, ey: number, coasting: boolean) {
      trueX[trailHead] = tx
      trueY[trailHead] = ty
      estX[trailHead] = ex
      estY[trailHead] = ey
      estCoast[trailHead] = coasting ? 1 : 0
      trailHead = (trailHead + 1) % TRAIL_CAP
      if (trailCount < TRAIL_CAP) trailCount++
    }

    function pushMeas(mx: number, my: number) {
      measX[measHead] = mx
      measY[measHead] = my
      measHead = (measHead + 1) % MEAS_CAP
      if (measCount < MEAS_CAP) measCount++
    }

    function stepRadarTick(measNoise: number, procNoise: number, dropout: boolean, speed: number) {
      simTime += RADAR_DT * speed
      const dtEff = RADAR_DT * speed
      const tgt = targetAt(simTime)

      // Periodic blackout window when dropout toggle is enabled (2.4s locked, 1.5s blackout)
      const cyclePos = simTime % 3.9
      inBlackout = dropout && cyclePos >= 2.4

      const pred = kalmanPredict2d(stateX, stateP, dtEff, procNoise * PROC_SCALE)
      stateX = pred.x
      stateP = pred.P

      if (!inBlackout) {
        const zx = tgt.x + randn() * measNoise
        const zy = tgt.y + randn() * measNoise
        const upd = kalmanUpdate2d(stateX, stateP, [zx, zy], measNoise)
        stateX = upd.x
        stateP = upd.P
        lastGainTrace = upd.gainTrace
        lastMeasX = zx
        lastMeasY = zy
        hasLock = true
        pushMeas(zx, zy)

        const mErr2 = (zx - tgt.x) * (zx - tgt.x) + (zy - tgt.y) * (zy - tgt.y)
        ewmaMeasErr2 += (mErr2 - ewmaMeasErr2) * 0.08
      } else {
        hasLock = false
      }

      const kErr2 = (stateX[0] - tgt.x) * (stateX[0] - tgt.x) + (stateX[1] - tgt.y) * (stateX[1] - tgt.y)
      ewmaKalErr2 += (kErr2 - ewmaKalErr2) * 0.08

      pushTrail(tgt.x, tgt.y, stateX[0], stateX[1], inBlackout)
    }

    function initTracker(measNoise: number, procNoise: number, speed: number) {
      simTime = 0
      const start = targetAt(0)
      stateX = [start.x, start.y, start.vx, start.vy]
      stateP = [
        measNoise * measNoise, 0, 0, 0,
        0, measNoise * measNoise, 0, 0,
        0, 0, 400, 0,
        0, 0, 0, 400,
      ]
      ewmaMeasErr2 = 2 * measNoise * measNoise
      ewmaKalErr2 = measNoise * measNoise * 0.4
      trailHead = 0
      trailCount = 0
      measHead = 0
      measCount = 0
      // Warm up 35 radar ticks so trails and RMS readouts are immediately populated
      for (let i = 0; i < 35; i++) {
        stepRadarTick(measNoise, procNoise, false, speed)
      }
      initialised = true
    }

    return {
      step(timeMs, params) {
        if (w <= 4 || h <= 4) return

        const measNoise = Math.max(4, Math.min(45, Number(params.measNoise) || 20))
        const procNoise = Math.max(0.2, Math.min(6.0, Number(params.procNoise) || 1.4))
        const dropout = Boolean(params.dropout)
        const speed = Math.max(0.4, Math.min(2.2, Number(params.speed) || 1.0))

        if (!initialised) {
          initTracker(measNoise, procNoise, speed)
          lastTimeMs = timeMs
        }

        let dtMs = timeMs - lastTimeMs
        lastTimeMs = timeMs
        if (!(dtMs > 0) || dtMs > 50) dtMs = 16

        radarAccum += dtMs * 0.001
        let steps = 0
        while (radarAccum >= RADAR_DT && steps < 3) {
          radarAccum -= RADAR_DT
          stepRadarTick(measNoise, procNoise, dropout, speed)
          steps++
        }

        const tgt = targetAt(simTime)
        const ellipse = ellipseAxes2x2(stateP[0], stateP[1], stateP[5], 2)

        // ── Background & subtle radar graticule ──────────────────────────
        ctx.fillStyle = theme.bg
        ctx.fillRect(0, 0, w, h)

        const maxR = Math.min(w, h) * 0.44
        ctx.strokeStyle = theme.fg
        ctx.globalAlpha = 0.09
        ctx.lineWidth = 1
        for (let r = 1; r <= 3; r++) {
          ctx.beginPath()
          ctx.arc(cx, cy, (maxR * r) / 3, 0, Math.PI * 2)
          ctx.stroke()
        }
        ctx.beginPath()
        ctx.moveTo(cx - maxR, cy)
        ctx.lineTo(cx + maxR, cy)
        ctx.moveTo(cx, cy - maxR)
        ctx.lineTo(cx, cy + maxR)
        ctx.stroke()
        ctx.globalAlpha = 1

        // ── Faint dashed true figure-eight reference track ───────────────
        ctx.save()
        ctx.setLineDash([4, 4])
        ctx.strokeStyle = theme.fg
        ctx.globalAlpha = 0.24
        ctx.lineWidth = 1.1
        ctx.beginPath()
        for (let i = 0; i <= 120; i++) {
          const tt = (i / 120) * ((Math.PI * 2) / 0.52)
          const p = targetAt(tt)
          if (i === 0) ctx.moveTo(p.x, p.y)
          else ctx.lineTo(p.x, p.y)
        }
        ctx.stroke()
        ctx.restore()

        // ── Noisy radar measurement dots (coral, fading with age) ────────
        for (let i = 0; i < measCount; i++) {
          const idx = (measHead - measCount + i + MEAS_CAP) % MEAS_CAP
          const age = (i + 1) / measCount
          ctx.fillStyle = '#f26457'
          ctx.globalAlpha = 0.12 + 0.72 * age * age
          ctx.beginPath()
          ctx.arc(measX[idx], measY[idx], 1.6 + age * 1.4, 0, Math.PI * 2)
          ctx.fill()
        }
        ctx.globalAlpha = 1

        // ── Kalman posterior trail (luminous cyan locked / amber coasting) ─
        if (trailCount > 1) {
          ctx.lineWidth = 2.0
          for (let i = 1; i < trailCount; i++) {
            const i0 = (trailHead - trailCount + i - 1 + TRAIL_CAP) % TRAIL_CAP
            const i1 = (trailHead - trailCount + i + TRAIL_CAP) % TRAIL_CAP
            const age = i / trailCount
            ctx.strokeStyle = estCoast[i1] ? '#f59e0b' : '#38bdf8'
            ctx.globalAlpha = 0.08 + 0.85 * age
            ctx.beginPath()
            ctx.moveTo(estX[i0], estY[i0])
            ctx.lineTo(estX[i1], estY[i1])
            ctx.stroke()
          }
        }
        ctx.globalAlpha = 1

        // ── Innovation line from latest measurement to posterior estimate ─
        if (hasLock) {
          ctx.strokeStyle = '#f26457'
          ctx.globalAlpha = 0.42
          ctx.lineWidth = 1
          ctx.beginPath()
          ctx.moveTo(lastMeasX, lastMeasY)
          ctx.lineTo(stateX[0], stateX[1])
          ctx.stroke()
          ctx.globalAlpha = 1
        }

        // ── Live 2σ position covariance ellipse from exact 4×4 Riccati P ─
        const ellColor = inBlackout ? '#f59e0b' : '#38bdf8'
        const majClamped = Math.min(Math.max(w, h) * 0.45, Math.max(2, ellipse.major))
        const minClamped = Math.min(Math.max(w, h) * 0.45, Math.max(2, ellipse.minor))

        ctx.save()
        ctx.translate(stateX[0], stateX[1])
        ctx.rotate(ellipse.angle)

        ctx.fillStyle = ellColor
        ctx.globalAlpha = inBlackout ? 0.16 : 0.13
        ctx.beginPath()
        if (typeof ctx.ellipse === 'function') {
          ctx.ellipse(0, 0, majClamped, minClamped, 0, 0, Math.PI * 2)
        } else {
          ctx.arc(0, 0, majClamped, 0, Math.PI * 2)
        }
        ctx.fill()

        ctx.strokeStyle = ellColor
        ctx.globalAlpha = 0.92
        ctx.lineWidth = 1.6
        ctx.stroke()

        // Principal axis ticks inside the 2σ ellipse
        ctx.globalAlpha = 0.45
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.moveTo(-majClamped, 0)
        ctx.lineTo(majClamped, 0)
        ctx.moveTo(0, -minClamped)
        ctx.lineTo(0, minClamped)
        ctx.stroke()
        ctx.restore()

        // ── True target chevron & Kalman estimate marker ─────────────────
        const heading = Math.atan2(tgt.vy, tgt.vx)
        ctx.save()
        ctx.translate(tgt.x, tgt.y)
        ctx.rotate(heading)
        ctx.fillStyle = theme.fg
        ctx.globalAlpha = 0.88
        ctx.beginPath()
        ctx.moveTo(7, 0)
        ctx.lineTo(-5, -4)
        ctx.lineTo(-2.5, 0)
        ctx.lineTo(-5, 4)
        ctx.closePath()
        ctx.fill()
        ctx.restore()

        ctx.fillStyle = ellColor
        ctx.globalAlpha = 1
        ctx.beginPath()
        ctx.arc(stateX[0], stateX[1], 3.5, 0, Math.PI * 2)
        ctx.fill()

        // ── Compact responsive HUD ───────────────────────────────────────
        const compact = w < 420
        const pad = compact ? 8 : 12
        const measRms = Math.sqrt(Math.max(0, ewmaMeasErr2))
        const kalRms = Math.sqrt(Math.max(0, ewmaKalErr2))

        ctx.font = compact ? '9px monospace' : '10px monospace'
        ctx.textAlign = 'left'
        ctx.textBaseline = 'top'
        const line1 = compact
          ? `Meas ${measRms.toFixed(1)}px · KF ${kalRms.toFixed(1)}px`
          : `Radar RMS: ${measRms.toFixed(1)} px   Kalman RMS: ${kalRms.toFixed(1)} px`
        const line2 = compact
          ? `tr(K)=${lastGainTrace.toFixed(2)} · 2σ=${ellipse.major.toFixed(1)}px`
          : `tr(K_pos)=${lastGainTrace.toFixed(2)}   2σ major=${ellipse.major.toFixed(1)} px   ${inBlackout ? 'COASTING' : 'LOCKED'}`

        const boxW = Math.min(w - pad * 2, Math.max(ctx.measureText(line1).width, ctx.measureText(line2).width) + 12)
        ctx.fillStyle = theme.bg
        ctx.globalAlpha = 0.78
        ctx.fillRect(pad - 2, pad - 2, boxW, 29)
        ctx.globalAlpha = 0.92
        ctx.fillStyle = theme.fg
        ctx.fillText(line1, pad + 3, pad + 1)
        ctx.fillStyle = ellColor
        ctx.fillText(line2, pad + 3, pad + 14)

        // Blackout status pill in top-right if active
        if (inBlackout && w >= 240) {
          const pill = compact ? 'COASTING' : 'RADAR BLACKOUT · COASTING'
          const pw = ctx.measureText(pill).width + 12
          ctx.fillStyle = '#f59e0b'
          ctx.globalAlpha = 0.2
          ctx.fillRect(w - pad - pw, pad, pw, 16)
          ctx.strokeStyle = '#f59e0b'
          ctx.globalAlpha = 0.9
          ctx.strokeRect(w - pad - pw + 0.5, pad + 0.5, pw - 1, 15)
          ctx.fillStyle = '#f59e0b'
          ctx.textAlign = 'right'
          ctx.fillText(pill, w - pad - 6, pad + 3)
        }

        // Bottom legend (compact, zero clipping at 360px)
        if (h >= 180) {
          const ly = h - pad - 10
          ctx.font = compact ? '8.5px monospace' : '9.5px monospace'
          ctx.textAlign = 'left'
          ctx.textBaseline = 'top'
          let lx = pad
          const legend: { color: string; label: string }[] = [
            { color: theme.fg, label: 'true' },
            { color: '#f26457', label: 'radar' },
            { color: '#38bdf8', label: 'kalman + 2σ' },
          ]
          for (const item of legend) {
            ctx.fillStyle = item.color
            ctx.globalAlpha = 0.9
            ctx.fillRect(lx, ly + 2, 7, 7)
            ctx.fillStyle = theme.fg
            ctx.globalAlpha = 0.72
            ctx.fillText(item.label, lx + 10, ly)
            lx += ctx.measureText(item.label).width + (compact ? 18 : 24)
          }
        }
        ctx.globalAlpha = 1
      },
    }
  },
}
