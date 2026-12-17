import { describe, expect, it } from 'vitest'
import {
  BETA_MAX, BETA_MIN, INIT_RADIUS, RK4_STEPS, SIGMA_0, TRAJECTORY_COUNT,
  alphaBar, beta, componentVariance, evaluateScore, frameState, integratePoint,
  integratedBeta, logSnr, modeCentres, originHessianEigenvalue, probabilityFlowDrift,
  solveRun, speciationTime, timeForAlphaBar, timeOfFraction, tweedieDenoiser, type Vec2,
} from './diffusion-score-flow'

function lehmer(seed: number) {
  let state = seed
  return () => { state = (state * 16807) % 2147483647; return state / 2147483647 }
}

describe('VP Ornstein-Uhlenbeck noise schedule and exact marginal density', () => {
  it('integrates the linear beta schedule exactly and matches midpoint quadrature', () => {
    expect(beta(0)).toBeCloseTo(BETA_MIN, 12)
    expect(beta(1)).toBeCloseTo(BETA_MAX, 12)
    expect(alphaBar(0)).toBe(1)
    expect(alphaBar(1)).toBeCloseTo(Math.exp(-5.05), 12)
    expect(alphaBar(1)).toBeCloseTo(0.006409, 6)
    expect(logSnr(0)).toBe(Infinity)
    expect(logSnr(1)).toBeCloseTo(-5.044, 3)
    expect(logSnr(0.3)).toBeCloseTo(0.496, 3)

    const tHalf = timeForAlphaBar(0.5)
    expect(tHalf).toBeCloseTo(0.364, 3)
    expect(alphaBar(tHalf)).toBeCloseTo(0.5, 12)
    expect(logSnr(tHalf)).toBeCloseTo(0, 12)

    // Independent midpoint quadrature of ∫₀ᵗ β(s) ds.
    for (const t of [0.15, 0.37, 0.72, 1.0]) {
      const n = 2000
      let sum = 0
      for (let i = 0; i < n; i++) sum += beta(t * (i + 0.5) / n) * (t / n)
      expect(integratedBeta(t)).toBeCloseTo(sum, 9)
    }
  })

  it('normalises the marginal density p_t(x) to 1 over ℝ² for both 3-mode and 4-mode mixtures', () => {
    for (const [modes, t] of [[3, 0], [3, 0.3], [3, 1], [4, 0.3]] as const) {
      const half = 6.0
      const n = 140
      const h = (2 * half) / n
      let mass = 0
      for (let i = 0; i < n; i++) {
        const x = -half + (i + 0.5) * h
        for (let j = 0; j < n; j++) {
          const y = -half + (j + 0.5) * h
          mass += evaluateScore([x, y], t, 1.5, modes).density * h * h
        }
      }
      expect(mass).toBeCloseTo(1, 4)
    }
  })

  it('approaches the standard isotropic Gaussian N(0, I₂) at t = 1', () => {
    const pts: Vec2[] = [[0, 0], [1, 0], [0.6, -1.1], [-1.3, 0.8]]
    for (const [x, y] of pts) {
      const ev = evaluateScore([x, y], 1, 1.5, 3)
      const gauss = Math.exp(-0.5 * (x * x + y * y)) / (2 * Math.PI)
      expect(Math.abs(ev.density - gauss)).toBeLessThan(0.003)
      expect(Math.hypot(ev.score[0] + x, ev.score[1] + y)).toBeLessThan(0.02)
    }
  })
})

describe('exact Stein score, divergence, Tweedie identity and Fokker-Planck equation', () => {
  it('matches central finite-difference gradients of log p_t(x) to < 1e-8 across states', () => {
    const rand = lehmer(41)
    const h = 1e-6
    for (const modes of [3, 4]) {
      for (const radius of [0.5, 1.5, 2.2]) {
        for (const t of [0, 0.15, 0.3, 0.55, 1]) {
          for (let i = 0; i < 8; i++) {
            const x = (rand() - 0.5) * 4.5
            const y = (rand() - 0.5) * 4.5
            const ev = evaluateScore([x, y], t, radius, modes)
            const gx = (evaluateScore([x + h, y], t, radius, modes).logDensity
              - evaluateScore([x - h, y], t, radius, modes).logDensity) / (2 * h)
            const gy = (evaluateScore([x, y + h], t, radius, modes).logDensity
              - evaluateScore([x, y - h], t, radius, modes).logDensity) / (2 * h)
            const scale = Math.max(1, Math.hypot(ev.score[0], ev.score[1]))
            expect(Math.abs(ev.score[0] - gx) / scale).toBeLessThan(1e-8)
            expect(Math.abs(ev.score[1] - gy) / scale).toBeLessThan(1e-8)
          }
        }
      }
    }
  })

  it('matches central finite-difference divergence ∇·s_t(x) to < 1e-7', () => {
    const rand = lehmer(73)
    const h = 1e-5
    for (const modes of [3, 4]) {
      for (const t of [0.05, 0.3, 0.7]) {
        for (let i = 0; i < 12; i++) {
          const x = (rand() - 0.5) * 4
          const y = (rand() - 0.5) * 4
          const ev = evaluateScore([x, y], t, 1.5, modes)
          const dsx = (evaluateScore([x + h, y], t, 1.5, modes).score[0]
            - evaluateScore([x - h, y], t, 1.5, modes).score[0]) / (2 * h)
          const dsy = (evaluateScore([x, y + h], t, 1.5, modes).score[1]
            - evaluateScore([x, y - h], t, 1.5, modes).score[1]) / (2 * h)
          const scale = Math.max(1, Math.abs(ev.divergence))
          expect(Math.abs(ev.divergence - (dsx + dsy)) / scale).toBeLessThan(1e-7)
        }
      }
    }
  })

  it('satisfies Tweedie’s formula E[x₀ | x_t = x] = (x + (1 − ᾱ) s_t(x)) / √ᾱ identically', () => {
    const rand = lehmer(19)
    for (const modes of [3, 4]) {
      const mus0 = modeCentres(1.5, modes, 0)
      for (const t of [0.1, 0.3, 0.6, 0.9]) {
        const ab = alphaBar(t)
        const sab = Math.sqrt(ab)
        const vt = componentVariance(t)
        for (let i = 0; i < 10; i++) {
          const pt: Vec2 = [(rand() - 0.5) * 3.5, (rand() - 0.5) * 3.5]
          const { weights } = evaluateScore(pt, t, 1.5, modes)
          // Direct Bayesian posterior mean per Gaussian component:
          let ex = 0
          let ey = 0
          for (let k = 0; k < modes; k++) {
            const condX = ((1 - ab) * mus0[k][0] + sab * SIGMA_0 * SIGMA_0 * pt[0]) / vt
            const condY = ((1 - ab) * mus0[k][1] + sab * SIGMA_0 * SIGMA_0 * pt[1]) / vt
            ex += weights[k] * condX
            ey += weights[k] * condY
          }
          const tweedie = tweedieDenoiser(pt, t, 1.5, modes)
          expect(Math.hypot(tweedie[0] - ex, tweedie[1] - ey)).toBeLessThan(1e-12)
        }
      }
    }
  })

  it('satisfies the Fokker-Planck continuity equation ∂_t p_t + ∇·(f_PF p_t) = 0 at w = 1 and breaks it for w ≠ 1', () => {
    const ht = 1e-6
    const hx = 1e-5
    const pts: Vec2[] = [[0.8, 0.5], [-0.9, 1.1], [1.4, -0.3]]
    for (const modes of [3, 4]) {
      for (const t of [0.2, 0.37, 0.65]) {
        for (const [x, y] of pts) {
          const dpdt = (evaluateScore([x, y], t + ht, 1.5, modes).density
            - evaluateScore([x, y], t - ht, 1.5, modes).density) / (2 * ht)

          const fluxDiv = (guidance: number) => {
            const controls = { radius: 1.5, guidance, modes }
            const fxPlus = probabilityFlowDrift([x + hx, y], t, controls)[0] * evaluateScore([x + hx, y], t, 1.5, modes).density
            const fxMinus = probabilityFlowDrift([x - hx, y], t, controls)[0] * evaluateScore([x - hx, y], t, 1.5, modes).density
            const fyPlus = probabilityFlowDrift([x, y + hx], t, controls)[1] * evaluateScore([x, y + hx], t, 1.5, modes).density
            const fyMinus = probabilityFlowDrift([x, y - hx], t, controls)[1] * evaluateScore([x, y - hx], t, 1.5, modes).density
            return (fxPlus - fxMinus + fyPlus - fyMinus) / (2 * hx)
          }

          const ev = evaluateScore([x, y], t, 1.5, modes)
          expect(Math.abs(dpdt + fluxDiv(1))).toBeLessThan(1e-6)
          // At w = 2 (naive reverse SDE without noise), continuity fails by exactly −½ β(t) Δp_t.
          const expectedMismatch = -0.5 * beta(t) * ev.density * (ev.score[0] ** 2 + ev.score[1] ** 2 + ev.divergence)
          expect(dpdt + fluxDiv(2)).toBeCloseTo(expectedMismatch, 5)
          expect(Math.abs(dpdt + fluxDiv(2)) / ev.density).toBeGreaterThan(0.05)
        }
      }
    }
  })
})

describe('symmetry-breaking speciation bifurcation', () => {
  it('switches the origin from a density maximum to a minimum at the exact universal threshold t*', () => {
    // At R₀ = 1.5: ᾱ* = 2 / (2.25 + 1.875) = 16/33 ≈ 0.484848, t* = 0.3724...
    expect(speciationTime(1.5)).toBeCloseTo(0.372, 3)
    expect(speciationTime(2.2)).toBeCloseTo(0.485, 3)
    expect(speciationTime(0.5)).toBeCloseTo(0.101, 3)

    for (const radius of [0.5, 1.5, 2.2]) {
      const tStar = speciationTime(radius)
      expect(Math.abs(originHessianEigenvalue(radius, tStar))).toBeLessThan(1e-12)
      expect(originHessianEigenvalue(radius, tStar + 0.04)).toBeLessThan(0)
      expect(originHessianEigenvalue(radius, Math.max(0, tStar - 0.04))).toBeGreaterThan(0)

      const eps = 0.02
      for (const modes of [3, 4]) {
        // Above t*: origin is a local maximum (unimodal cloud).
        const p0Above = evaluateScore([0, 0], tStar + 0.04, radius, modes).density
        const pEpsAbove = evaluateScore([eps, 0], tStar + 0.04, radius, modes).density
        expect(pEpsAbove).toBeLessThan(p0Above)
        // Below t*: origin is a local minimum (multimodal split).
        const tBelow = Math.max(0.01, tStar - 0.04)
        const p0Below = evaluateScore([0, 0], tBelow, radius, modes).density
        const pEpsBelow = evaluateScore([eps, 0], tBelow, radius, modes).density
        expect(pEpsBelow).toBeGreaterThan(p0Below)
      }
    }
  })
})

describe('RK4 Probability Flow ODE integration, reversibility and worked numbers', () => {
  it('reproduces the exact closed-form single-Gaussian transport map when R₀ → 0', () => {
    const start: Vec2 = [INIT_RADIUS * Math.cos(0.4), INIT_RADIUS * Math.sin(0.4)]
    const res = integratePoint(start, { radius: 0, guidance: 1, modes: 3 }, 1, 0, RK4_STEPS)
    const exactScale = Math.sqrt(componentVariance(0) / componentVariance(1))
    expect(res.point[0]).toBeCloseTo(start[0] * exactScale, 7)
    expect(res.point[1]).toBeCloseTo(start[1] * exactScale, 7)
    expect(Math.abs(res.logDensityOde - res.logDensityExact)).toBeLessThan(1e-7)
  })

  it('conserves exact log-density via instantaneous change-of-variables at w = 1 and lands on the modes', () => {
    for (const [radius, modes] of [[0.5, 3], [1.5, 3], [2.2, 3], [1.5, 4]] as const) {
      const run = solveRun({ radius, guidance: 1, modes })
      expect(run.trajectories).toHaveLength(TRAJECTORY_COUNT)
      expect(run.maxLogDensityError).toBeLessThan(1e-6)
      // Every terminal sample sits squarely inside the 2σ₀ core of a data mode.
      expect(run.meanTerminalDistance).toBeLessThan(SIGMA_0)
      expect(run.maxTerminalDistance).toBeLessThan(2 * SIGMA_0)
    }
    // Equal-basin partition for the 3-mode triangle: 6 of 18 trajectories per mode.
    const tri = solveRun({ radius: 1.5, guidance: 1, modes: 3 })
    const counts = [0, 0, 0]
    for (const traj of tri.trajectories) counts[traj.terminalMode]++
    expect(counts).toEqual([6, 6, 6])
  })

  it('is deterministically time-reversible: backward then forward recovers the initial noise ring', () => {
    const controls = { radius: 1.5, guidance: 1, modes: 3 }
    const run = solveRun(controls)
    for (const traj of run.trajectories) {
      const terminal = traj.points[RK4_STEPS]
      const recovered = integratePoint(terminal, controls, 0, 1, RK4_STEPS).point
      expect(Math.hypot(recovered[0] - traj.points[0][0], recovered[1] - traj.points[0][1])).toBeLessThan(1e-6)
    }
  })

  it('converges under step refinement (RK4_STEPS vs 4×RK4_STEPS) across all regimes', () => {
    const start: Vec2 = [INIT_RADIUS * Math.cos(0.9), INIT_RADIUS * Math.sin(0.9)]
    for (const guidance of [0.5, 1.0, 2.0]) {
      const coarse = integratePoint(start, { radius: 1.5, guidance, modes: 3 }, 1, 0, RK4_STEPS)
      const fine = integratePoint(start, { radius: 1.5, guidance, modes: 3 }, 1, 0, 4 * RK4_STEPS)
      expect(Math.hypot(coarse.point[0] - fine.point[0], coarse.point[1] - fine.point[1])).toBeLessThan(5e-6)
    }
  })

  it('matches every worked number quoted in the essay and caches frame state', () => {
    const entry = frameState({ radius: 1.5, guidance: 1.0, modes: 3 }, 0.7)
    expect(frameState({ radius: 1.5, guidance: 1.0, modes: 3 }, 0.7)).toBe(entry)
    expect(timeOfFraction(0.7)).toBeCloseTo(0.3, 12)
    expect(entry.run.splitTime).toBeCloseTo(0.372, 3)
    expect(entry.run.snrOneTime).toBeCloseTo(0.364, 3)
    expect(entry.slice.logSnr).toBeCloseTo(0.496, 3)
    expect(entry.slice.meanScoreNorm).toBeCloseTo(1.187, 3)
    expect(entry.slice.meanConfidence).toBeCloseTo(0.952, 3)
    expect(entry.slice.meanRadius).toBeCloseTo(1.360, 3)
    expect(entry.run.meanTerminalDistance).toBeCloseTo(0.216, 3)
    expect(entry.run.meanTerminalRadius).toBeCloseTo(1.530, 3)

    // Wide modes R₀ = 2.2 at t = 0.30: sharper decision boundaries and larger score norm.
    const wide = frameState({ radius: 2.2, guidance: 1.0, modes: 3 }, 0.7)
    expect(wide.run.splitTime).toBeCloseTo(0.485, 3)
    expect(wide.slice.meanScoreNorm).toBeCloseTo(1.329, 3)
    expect(wide.slice.meanScoreNorm).toBeGreaterThan(entry.slice.meanScoreNorm)
    expect(wide.slice.meanConfidence).toBeGreaterThan(0.998)
    expect(wide.run.meanTerminalDistance).toBeCloseTo(0.215, 3)

    // Tight modes R₀ = 0.5 at t = 0.30: still unimodal (t* = 0.101 < 0.30).
    const tight = frameState({ radius: 0.5, guidance: 1.0, modes: 3 }, 0.7)
    expect(tight.run.splitTime).toBeCloseTo(0.101, 3)
    expect(tight.slice.isMultimodal).toBe(false)
    expect(tight.slice.meanConfidence).toBeCloseTo(0.557, 3)

    // Naive reverse-SDE drift without noise (w = 2.0): collapses inward at t = 0.30 and breaks density.
    const naive = frameState({ radius: 1.5, guidance: 2.0, modes: 3 }, 0.7)
    expect(naive.slice.meanRadius).toBeCloseTo(0.264, 3)
    expect(naive.run.meanTerminalDistance).toBeCloseTo(0.161, 3)
    expect(naive.run.meanTerminalRadius).toBeCloseTo(1.341, 3)
    expect(naive.run.maxLogDensityError).toBeCloseTo(4.06, 2)

    // Under-scaled score (w = 0.5): outward drift wins, throwing samples off the modes.
    const weak = frameState({ radius: 1.5, guidance: 0.5, modes: 3 }, 0.7)
    expect(weak.slice.meanRadius).toBeCloseTo(3.492, 3)
    expect(weak.run.meanTerminalDistance).toBeCloseTo(1.779, 3)
    expect(weak.run.meanTerminalRadius).toBeCloseTo(3.044, 3)
    expect(weak.run.maxLogDensityError).toBeGreaterThan(20)

    // Four-mode ring shares the exact same t* = 0.372, with softer score norm and confidence at t = 0.30.
    const quad = frameState({ radius: 1.5, guidance: 1.0, modes: 4 }, 0.7)
    expect(quad.run.splitTime).toBeCloseTo(0.372, 3)
    expect(quad.slice.meanScoreNorm).toBeCloseTo(0.936, 3)
    expect(quad.slice.meanConfidence).toBeCloseTo(0.856, 3)
    expect(quad.run.meanTerminalDistance).toBeCloseTo(0.209, 3)
  })
})
