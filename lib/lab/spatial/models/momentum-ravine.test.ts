import { describe, expect, it } from 'vitest'
import {
  ENTRY_FRACTION,
  ITERATIONS,
  START,
  TOLERANCE,
  complexBand,
  conditionNumber,
  curvatures,
  gdOptimalRate,
  gdOptimalStep,
  gdRate,
  gdStabilityLimit,
  gdStepsToTolerance,
  heavyBallModeRoots,
  heavyBallOptimalFactors,
  heavyBallOptimalRate,
  heavyBallOptimum,
  heavyBallRate,
  heavyBallStabilityLimit,
  heavyBallStepsToTolerance,
  lessardGradient,
  lessardHeavyBallTail,
  loss,
  measuredRate,
  momentumFromOffset,
  momentumRavineState,
  rateOnlySteps,
  runGradientDescent,
  runHeavyBall,
  steepTransient,
  type Vec2,
} from './momentum-ravine'

/** Deterministic Lehmer PRNG so every random test is bit-identical across runs. */
function prng(seed: number) {
  let s = seed
  return () => {
    s = (s * 16807) % 2147483647
    return s / 2147483647
  }
}

const norm = (w: readonly [number, number]) => Math.hypot(w[0], w[1])
const [L1, L2] = curvatures(100)
const OPT = heavyBallOptimum(L1, L2)
const GD_STEP = gdOptimalStep(L1, L2)

describe('gradient descent on the quadratic ravine', () => {
  it('has the closed-form best step, rate and stability limit at κ = 100', () => {
    expect(conditionNumber(2)).toBe(100)
    expect([L1, L2]).toEqual([0.01, 1])
    expect(GD_STEP).toBeCloseTo(200 / 101, 14)
    expect(GD_STEP).toBeCloseTo(1.9802, 4)
    expect(gdOptimalRate(100)).toBeCloseTo(99 / 101, 15)
    expect(gdOptimalRate(100)).toBeCloseTo(0.9802, 4)
    expect(gdRate(GD_STEP, L1, L2)).toBeCloseTo(99 / 101, 14)
    expect(gdStabilityLimit(L2)).toBe(2)
  })

  it('shrinks the distance by exactly ρ every step from any start, and the loss by ρ²', () => {
    const next = prng(11)
    const rho = gdOptimalRate(100)
    for (let trial = 0; trial < 20; trial++) {
      const start: Vec2 = [2 * next() - 1, 2 * next() - 1]
      const path = runGradientDescent(start, GD_STEP, L1, L2, 60)
      for (let k = 0; k < 60; k++) {
        expect(norm(path[k + 1]) / norm(path[k])).toBeCloseTo(rho, 12)
        expect(loss(path[k + 1], L1, L2) / loss(path[k], L1, L2)).toBeCloseTo(rho * rho, 12)
        // The steep coordinate flips sign each step; the shallow one keeps it.
        expect(Math.sign(path[k + 1][1])).toBe(-Math.sign(path[k][1]))
        expect(Math.sign(path[k + 1][0])).toBe(Math.sign(path[k][0]))
      }
    }
  })

  it('no other constant step beats (κ − 1)/(κ + 1), checked by a scan', () => {
    let best = Infinity
    let bestStep = 0
    for (let i = 1; i < 20000; i++) {
      const alpha = (2 * i) / 20000
      const rate = gdRate(alpha, L1, L2)
      if (rate < best) {
        best = rate
        bestStep = alpha
      }
    }
    expect(best).toBeGreaterThanOrEqual(99 / 101 - 1e-12)
    expect(best).toBeLessThan(99 / 101 + 1e-4)
    expect(bestStep).toBeCloseTo(GD_STEP, 3)
  })

  it('converges just below the limit 2/λ₂ and diverges just above it', () => {
    const below = runGradientDescent(START, 1.999, L1, L2, 20000)
    const above = runGradientDescent(START, 2.001, L1, L2, 20000)
    expect(norm(below[20000])).toBeLessThan(1e-6)
    expect(norm(above[20000])).toBeGreaterThan(1e6)
    expect(gdRate(1.999, L1, L2)).toBeLessThan(1)
    expect(gdRate(2.001, L1, L2)).toBeGreaterThan(1)
  })

  it('needs 691 iterations to cut the distance 10⁶-fold at κ = 100', () => {
    const rho = 99 / 101
    expect(Math.log(TOLERANCE) / Math.log(rho)).toBeCloseTo(690.75, 2)
    expect(rho ** 690).toBeGreaterThan(1e-6)
    expect(rho ** 691).toBeLessThanOrEqual(1e-6)
    expect(rateOnlySteps(rho)).toBe(691)
    for (const start of [START, [1, 0], [0, 1], [0.3, -0.7]] as Vec2[]) {
      expect(gdStepsToTolerance(start, GD_STEP, L1, L2)).toEqual({ steps: 691, capped: false })
    }
    // The loss contracts with ρ², so it gets there in half the count.
    expect(Math.ceil(Math.log(1e-6) / Math.log(rho * rho))).toBe(346)
  })
})

describe('heavy-ball eigenvalues and stability', () => {
  it('solves z² − (1 + β − αλ) z + β = 0: product β, sum the trace, modulus √β when complex', () => {
    const next = prng(23)
    for (let trial = 0; trial < 400; trial++) {
      const alpha = 4.5 * next()
      const beta = 0.999 * next()
      const lambda = 0.001 + next()
      const mode = heavyBallModeRoots(alpha, beta, lambda)
      const [[ar, ai], [br, bi]] = mode.roots
      expect(ar + br).toBeCloseTo(mode.trace, 12)
      expect(ai + bi).toBeCloseTo(0, 12)
      expect(ar * br - ai * bi).toBeCloseTo(beta, 12)
      // Each root satisfies the characteristic polynomial.
      for (const [re, im] of mode.roots) {
        expect(re * re - im * im - mode.trace * re + beta).toBeCloseTo(0, 11)
        expect(2 * re * im - mode.trace * im).toBeCloseTo(0, 11)
      }
      const [low, high] = complexBand(beta)
      const inside = alpha * lambda > low && alpha * lambda < high
      expect(mode.complex).toBe(inside)
      if (mode.complex) expect(mode.radius).toBeCloseTo(Math.sqrt(beta), 12)
      else expect(mode.radius).toBeGreaterThanOrEqual(Math.sqrt(beta) - 1e-12)
    }
  })

  it('agrees with the growth measured from a simulated coordinate', () => {
    const next = prng(31)
    let checked = 0
    for (let trial = 0; trial < 60; trial++) {
      const alpha = 0.05 + 3.9 * next()
      const beta = 0.05 + 0.9 * next()
      const lambda = 0.02 + 0.98 * next()
      const radius = heavyBallModeRoots(alpha, beta, lambda).radius
      // One coordinate on its own: put it in y with the other curvature unused.
      const path = runHeavyBall([0, 1], alpha, beta, lambda, lambda, 2400)
      // Renormalised two-step state norm, so complex pairs cannot hide in a zero crossing.
      const size = (k: number) => Math.hypot(path[k][1], path[k - 1][1])
      // Measure over the longest window that stays clear of floating-point underflow and overflow.
      let end = 2400
      while (end > 100 && !(size(end) > 1e-200 && size(end) < 1e200)) end--
      if (end < 400) continue
      checked++
      expect((size(end) / size(100)) ** (1 / (end - 100))).toBeCloseTo(radius, 2)
    }
    expect(checked).toBeGreaterThan(40)
  })

  it('is stable exactly when 0 < αλ < 2(1 + β)', () => {
    expect(heavyBallStabilityLimit(0, 1)).toBe(2)
    expect(heavyBallStabilityLimit(0.5, 1)).toBe(3)
    const next = prng(47)
    for (let trial = 0; trial < 400; trial++) {
      const beta = 0.98 * next()
      const a = 4.4 * next()
      const limit = heavyBallStabilityLimit(beta, 1)
      if (Math.abs(a - limit) < 1e-3) continue
      expect(heavyBallModeRoots(a, beta, 1).radius < 1).toBe(a < limit)
    }
    // Simulated either side of the limit at β = 0.5.
    expect(Math.abs(runHeavyBall([0, 1], 2.99, 0.5, 1, 1, 20000)[20000][1])).toBeLessThan(1e-6)
    expect(Math.abs(runHeavyBall([0, 1], 3.01, 0.5, 1, 1, 20000)[20000][1])).toBeGreaterThan(1e6)
  })
})

describe("Polyak's tuning", () => {
  it('has the closed-form step, momentum and rate at κ = 100', () => {
    expect(OPT.alpha).toBeCloseTo(400 / 121, 13)
    expect(OPT.alpha).toBeCloseTo(3.3058, 4)
    expect(OPT.beta).toBeCloseTo(81 / 121, 14)
    expect(OPT.beta).toBeCloseTo(0.6694, 4)
    expect(OPT.rate).toBeCloseTo(9 / 11, 14)
    expect(OPT.rate).toBeCloseTo(0.8182, 4)
    expect(heavyBallRate(OPT.alpha, OPT.beta, L1, L2)).toBeCloseTo(9 / 11, 12)
  })

  it('puts a double eigenvalue +r on the shallow coordinate and −r on the steep one', () => {
    for (const kappa of [3, 10, 100, 1000]) {
      const [l1, l2] = curvatures(kappa)
      const { alpha, beta, rate } = heavyBallOptimum(l1, l2)
      const [low, high] = complexBand(beta)
      expect(alpha * l1).toBeCloseTo(low, 13)
      expect(alpha * l2).toBeCloseTo(high, 13)
      const shallow = heavyBallModeRoots(alpha, beta, l1)
      const steep = heavyBallModeRoots(alpha, beta, l2)
      expect(shallow.discriminant).toBe(0)
      expect(steep.discriminant).toBe(0)
      expect(shallow.roots[0][0]).toBeCloseTo(rate, 12)
      expect(steep.roots[0][0]).toBeCloseTo(-rate, 12)
    }
  })

  it('makes every curvature between λ₁ and λ₂ contract at the same modulus r', () => {
    for (let i = 1; i < 200; i++) {
      const lambda = L1 + ((L2 - L1) * i) / 200
      const mode = heavyBallModeRoots(OPT.alpha, OPT.beta, lambda)
      expect(mode.complex).toBe(true)
      expect(mode.radius).toBeCloseTo(9 / 11, 13)
    }
  })

  it('is the best (α, β) pair, checked by a grid search over the stable region', () => {
    let best = Infinity
    let at: Vec2 = [0, 0]
    for (let i = 1; i <= 420; i++) {
      for (let j = 0; j < 400; j++) {
        const alpha = i / 100
        const beta = j / 400
        const rate = heavyBallRate(alpha, beta, L1, L2)
        if (rate < best) {
          best = rate
          at = [alpha, beta]
        }
      }
    }
    expect(best).toBeGreaterThanOrEqual(9 / 11 - 1e-12)
    expect(best).toBeLessThan(9 / 11 + 0.02)
    expect(at[0]).toBeCloseTo(OPT.alpha, 1)
    expect(at[1]).toBeCloseTo(OPT.beta, 1)
  })

  it('obeys the identities the essay quotes', () => {
    for (const kappa of [3, 10, 100, 1000]) {
      const [l1, l2] = curvatures(kappa)
      const { alpha, beta, rate } = heavyBallOptimum(l1, l2)
      // The heavy-ball step is (1 + β*) times the best gradient-descent step.
      expect(alpha / gdOptimalStep(l1, l2)).toBeCloseTo(1 + beta, 12)
      // Both tuned methods sit the same factor (κ + 1)/κ below their stability limits.
      expect(gdStabilityLimit(l2) / gdOptimalStep(l1, l2)).toBeCloseTo((kappa + 1) / kappa, 12)
      expect(heavyBallStabilityLimit(beta, l2) / alpha).toBeCloseTo((kappa + 1) / kappa, 12)
      // Heavy ball at κ has the rate of gradient descent at √κ.
      expect(rate).toBeCloseTo(gdOptimalRate(Math.sqrt(kappa)), 13)
    }
    expect(gdOptimalRate(10)).toBeCloseTo(heavyBallOptimalRate(100), 14)
    expect(OPT.alpha / GD_STEP).toBeCloseTo(1.6694, 4)
    // A constant gradient accumulates to 1/(1 − β*) = 121/40 plain steps.
    expect(1 / (1 - OPT.beta)).toBeCloseTo(3.025, 10)
    expect(OPT.alpha / gdStabilityLimit(L2)).toBeCloseTo(1.6529, 4)
    expect(heavyBallStabilityLimit(OPT.beta, L2)).toBeCloseTo(3.3388, 4)
    // The heavy-ball step passes the gradient-descent limit once κ > 3 + 2√2.
    const crossover = 3 + 2 * Math.SQRT2
    expect(crossover).toBeCloseTo(5.83, 2)
    for (const [kappa, beyond] of [[5.7, false], [5.9, true]] as const) {
      const [l1, l2] = curvatures(kappa)
      expect(heavyBallOptimum(l1, l2).alpha > gdStabilityLimit(l2)).toBe(beyond)
    }
  })
})

describe('the optimally tuned run from rest', () => {
  const path = runHeavyBall(START, OPT.alpha, OPT.beta, L1, L2, 400)

  it('matches the Jordan-block closed form (1 + (1 ∓ r) k)(±r)ᵏ', () => {
    for (let k = 0; k <= 200; k++) {
      const { shallow, steep } = heavyBallOptimalFactors(k, 100)
      expect(path[k][0] / (START[0] * shallow)).toBeCloseTo(1, 8)
      expect(path[k][1] / (START[1] * steep)).toBeCloseTo(1, 8)
    }
    expect(heavyBallOptimalFactors(1, 100).steep).toBeCloseTo(1 - OPT.alpha, 12)
    expect(heavyBallOptimalFactors(1, 100).steep).toBeCloseTo(-2.3058, 4)
    // The first step from rest is a plain gradient step on both coordinates.
    expect(path[1][0] / START[0]).toBeCloseTo(1 - OPT.alpha * L1, 13)
    expect(heavyBallOptimalFactors(1, 100).shallow).toBeCloseTo(1 - OPT.alpha * L1, 13)
  })

  it('contracts at r only asymptotically: the measured rate creeps down to 9/11', () => {
    const long = runHeavyBall(START, OPT.alpha, OPT.beta, L1, L2, 3000)
    expect(measuredRate(long, 10, 40)).toBeGreaterThan(9 / 11 + 0.02)
    expect(measuredRate(long, 1000, 3000)).toBeCloseTo(9 / 11, 3)
    expect(measuredRate(long, 1000, 3000)).toBeGreaterThan(9 / 11)
    // Dividing out the linear factor recovers r to rounding.
    for (const k of [50, 200, 1000]) {
      const ratio = (long[k + 1][0] / (1 + (1 - 9 / 11) * (k + 1))) / (long[k][0] / (1 + (1 - 9 / 11) * k))
      expect(ratio).toBeCloseTo(9 / 11, 9)
    }
  })

  it('swings the steep coordinate out to 3.71 times its start, about √κ / e', () => {
    expect(steepTransient(100).at).toBe(4)
    expect(steepTransient(100).peak).toBeCloseTo(3.7072, 4)
    expect(Math.max(...path.map(w => Math.abs(w[1]))) / START[1]).toBeCloseTo(3.7072, 4)
    expect(Math.sqrt(100) / Math.E).toBeCloseTo(3.68, 2)
    expect(steepTransient(1000).at).toBe(15)
    expect(steepTransient(1000).peak).toBeCloseTo(11.645, 3)
    expect(Math.sqrt(1000) / Math.E).toBeCloseTo(11.63, 2)
    expect(steepTransient(10).peak).toBeCloseTo(1.3089, 4)
  })

  it('lets the loss climb 9.70-fold by iteration 4 and trails gradient descent for 18 iterations', () => {
    const gd = runGradientDescent(START, GD_STEP, L1, L2, 400)
    const f0 = loss(START, L1, L2)
    const hbLoss = path.map(w => loss(w, L1, L2) / f0)
    const gdLoss = gd.map(w => loss(w, L1, L2) / f0)
    const peak = Math.max(...hbLoss)
    expect(hbLoss.indexOf(peak)).toBe(4)
    expect(peak).toBeCloseTo(9.699, 3)
    for (let k = 1; k <= 18; k++) expect(hbLoss[k]).toBeGreaterThan(gdLoss[k])
    for (let k = 19; k <= 400; k++) expect(hbLoss[k]).toBeLessThan(gdLoss[k])
    // The distance overshoots by only 1.6% (iteration 1) and is ahead of gradient descent from iteration 5.
    const hbDist = path.map(w => norm(w) / norm(START))
    expect(Math.max(...hbDist)).toBeCloseTo(1.0156, 4)
    expect(hbDist.indexOf(Math.max(...hbDist))).toBe(1)
    for (let k = 5; k <= 400; k++) expect(hbDist[k]).toBeLessThan(norm(gd[k]) / norm(START))
    expect(hbDist[4]).toBeGreaterThan(norm(gd[4]) / norm(START))
  })

  it('takes 86 iterations to 10⁻⁶ from the Lab start, not the 69 the rate alone suggests', () => {
    expect(Math.log(TOLERANCE) / Math.log(9 / 11)).toBeCloseTo(68.85, 2)
    expect(rateOnlySteps(9 / 11)).toBe(69)
    expect(heavyBallStepsToTolerance(START, OPT.alpha, OPT.beta, L1, L2)).toEqual({ steps: 86, capped: false })
    // Independent check from the closed form.
    const closed = (k: number) => {
      const { shallow, steep } = heavyBallOptimalFactors(k, 100)
      return Math.hypot(START[0] * shallow, START[1] * steep) / norm(START)
    }
    expect(closed(85)).toBeGreaterThan(1e-6)
    expect(closed(86)).toBeLessThanOrEqual(1e-6)
    expect(closed(86)).toBeCloseTo(9.14e-7, 9)
    // The count depends on the start: 83 along the valley, 95 across it.
    expect(heavyBallStepsToTolerance([1, 0], OPT.alpha, OPT.beta, L1, L2).steps).toBe(83)
    expect(heavyBallStepsToTolerance([0, 1], OPT.alpha, OPT.beta, L1, L2).steps).toBe(95)
    const next = prng(5)
    for (let trial = 0; trial < 50; trial++) {
      const angle = 2 * Math.PI * next()
      const { steps } = heavyBallStepsToTolerance([Math.cos(angle), Math.sin(angle)], OPT.alpha, OPT.beta, L1, L2)
      expect(steps).toBeGreaterThanOrEqual(83)
      expect(steps).toBeLessThanOrEqual(95)
    }
  })
})

describe('detuning', () => {
  it('rings at √β with too much momentum', () => {
    const beta = momentumFromOffset(0.85, OPT.beta)
    expect(beta).toBeCloseTo(0.9504, 4)
    expect(heavyBallModeRoots(OPT.alpha, beta, L1).complex).toBe(true)
    expect(heavyBallModeRoots(OPT.alpha, beta, L2).complex).toBe(true)
    expect(heavyBallRate(OPT.alpha, beta, L1, L2)).toBeCloseTo(Math.sqrt(beta), 13)
    expect(heavyBallRate(OPT.alpha, beta, L1, L2)).toBeCloseTo(0.9749, 4)
    expect(heavyBallStepsToTolerance(START, OPT.alpha, beta, L1, L2).steps).toBe(537)
    const path = runHeavyBall(START, OPT.alpha, beta, L1, L2, 4000)
    expect(measuredRate(path, 500, 4000)).toBeCloseTo(0.9749, 3)
    // The shallow coordinate overshoots the minimum and comes back.
    expect(Math.max(...path.map(w => w[0]))).toBeCloseTo(0.6475, 4)
  })

  it('falls off a cliff with too little momentum at the same step', () => {
    expect(heavyBallRate(OPT.alpha, 0.67, L1, L2)).toBeCloseTo(0.8185, 4)
    expect(heavyBallRate(OPT.alpha, 0.66, L1, L2)).toBeCloseTo(0.9539, 4)
    expect(heavyBallRate(OPT.alpha, 0.65, L1, L2)).toBeCloseTo(1.0161, 4)
    // The step equals the limit 2(1 + β) at β = α/2 − 1.
    expect(OPT.alpha / 2 - 1).toBeCloseTo(0.6529, 4)
    expect(heavyBallRate(OPT.alpha, OPT.alpha / 2 - 1, L1, L2)).toBeCloseTo(1, 9)
    // No momentum at all: plain gradient descent at 1.65 times its limit.
    expect(heavyBallRate(OPT.alpha, 0, L1, L2)).toBeCloseTo(OPT.alpha - 1, 12)
    expect(heavyBallRate(OPT.alpha, 0, L1, L2)).toBeCloseTo(2.3058, 4)
    const off = runHeavyBall(START, OPT.alpha, 0, L1, L2, 30)
    const plain = runGradientDescent(START, OPT.alpha, L1, L2, 30)
    for (let k = 0; k <= 30; k++) expect(off[k]).toEqual(plain[k])
  })

  it('reaches 10⁻⁶ sooner with slightly more momentum than the asymptotic optimum', () => {
    const beta = momentumFromOffset(0.05, OPT.beta)
    expect(beta).toBeCloseTo(0.686, 3)
    expect(heavyBallRate(OPT.alpha, beta, L1, L2)).toBeCloseTo(0.8282, 4)
    expect(heavyBallStepsToTolerance(START, OPT.alpha, beta, L1, L2).steps).toBe(78)
  })

  it('forgives a short step: 10% under α* at β* still converges, at 0.8719 per step', () => {
    // Shallow coordinate leaves the band (real roots), steep one stays inside it at √β*.
    const alpha = 0.9 * OPT.alpha
    expect(heavyBallModeRoots(alpha, OPT.beta, L1).complex).toBe(false)
    expect(heavyBallModeRoots(alpha, OPT.beta, L2).complex).toBe(true)
    // Larger root of z² − (1 + β − αλ₁) z + β = 0, written out independently of the model.
    const t = 1 + OPT.beta - alpha * L1
    expect((t + Math.sqrt(t * t - 4 * OPT.beta)) / 2).toBeCloseTo(0.8719, 4)
    expect(heavyBallRate(alpha, OPT.beta, L1, L2)).toBeCloseTo(0.8719, 4)
    const path = runHeavyBall(START, alpha, OPT.beta, L1, L2, 2000)
    expect(measuredRate(path, 1000, 2000)).toBeCloseTo(0.8719, 3)
  })

  it('leaves gradient descent 18% of its distance from the minimum when the heavy ball finishes', () => {
    const gd = runGradientDescent(START, GD_STEP, L1, L2, 86)
    expect(norm(gd[86]) / norm(START)).toBeCloseTo((99 / 101) ** 86, 12)
    expect(norm(gd[86]) / norm(START)).toBeCloseTo(0.179, 3)
  })

  it('diverges 5% past the limit, the heavy ball faster than gradient descent', () => {
    expect(gdRate(1.05 * GD_STEP, L1, L2)).toBeCloseTo(1.0792, 4)
    expect(heavyBallRate(1.05 * OPT.alpha, OPT.beta, L1, L2)).toBeCloseTo(1.2777, 4)
    const gd = runGradientDescent(START, 1.05 * GD_STEP, L1, L2, 400)
    const hb = runHeavyBall(START, 1.05 * OPT.alpha, OPT.beta, L1, L2, 400)
    expect(measuredRate(gd, 200, 400)).toBeCloseTo(1.0792, 3)
    expect(measuredRate(hb, 200, 400)).toBeCloseTo(1.2777, 3)
    expect(gdStepsToTolerance(START, 1.05 * GD_STEP, L1, L2).steps).toBe(Infinity)
  })

  it('maps the momentum offset onto β with β* at zero', () => {
    expect(momentumFromOffset(-1, 0.6)).toBe(0)
    expect(momentumFromOffset(0, 0.6)).toBe(0.6)
    expect(momentumFromOffset(-0.5, 0.6)).toBeCloseTo(0.3, 14)
    expect(momentumFromOffset(0.5, 0.6)).toBeCloseTo(0.8, 14)
    expect(momentumFromOffset(0.95, 0.6)).toBeLessThan(1)
    expect(momentumFromOffset(5, 0.6)).toBeLessThan(1)
  })
})

describe('other condition numbers', () => {
  it('pins κ = 10 and κ = 1000', () => {
    const ten = momentumRavineState({ logKappa: 1, stepFactor: 1, momentumOffset: 0 })
    expect(ten.gd.rate).toBeCloseTo(0.8182, 4)
    expect(ten.hb.rate).toBeCloseTo(0.5195, 4)
    expect(ten.gd.tolerance.steps).toBe(69)
    expect(ten.hb.tolerance.steps).toBe(26)
    const thousand = momentumRavineState({ logKappa: 3, stepFactor: 1, momentumOffset: 0 })
    expect(thousand.gd.rate).toBeCloseTo(0.998, 4)
    expect(thousand.hb.rate).toBeCloseTo(0.9387, 4)
    expect(thousand.betaStar).toBeCloseTo(0.8811, 4)
    expect(thousand.gd.tolerance.steps).toBe(6908)
    expect(thousand.hb.tolerance.steps).toBe(289)
    expect(thousand.hb.rateOnly).toBe(219)
    // Still inside its transient at iteration 30: farther from the minimum than it started.
    expect(thousand.hb.distanceNow).toBeCloseTo(1.381, 3)
  })
})

describe('beyond quadratics', () => {
  it('reproduces the Lessard, Recht and Packard limit cycle', () => {
    expect(heavyBallOptimum(1, 25).alpha).toBeCloseTo(1 / 9, 14)
    expect(heavyBallOptimum(1, 25).beta).toBeCloseTo(4 / 9, 14)
    // The gradient is continuous and its slope stays between 1 and 25.
    expect(lessardGradient(1 - 1e-12)).toBeCloseTo(lessardGradient(1), 9)
    expect(lessardGradient(2 - 1e-12)).toBeCloseTo(lessardGradient(2), 9)
    for (const x0 of [3.07, 3.3, 3.46]) {
      const tail = lessardHeavyBallTail(x0, 3000, 6)
      expect(tail[0]).toBeCloseTo(-1.8024, 4)
      expect(tail[1]).toBeCloseTo(2.1159, 4)
      expect(tail[2]).toBeCloseTo(0.6465, 4)
      expect(tail[3]).toBeCloseTo(tail[0], 9)
    }
    // From other starts the same tuning does converge.
    expect(Math.abs(lessardHeavyBallTail(5)[2])).toBeLessThan(1e-12)
    expect(Math.abs(lessardHeavyBallTail(0.5)[2])).toBeLessThan(1e-12)
  })
})

describe('Lab state', () => {
  const controls = { logKappa: 2, stepFactor: 1, momentumOffset: 0 }

  it('reports the entry frame: iteration 30 of 120', () => {
    const state = momentumRavineState(controls, ENTRY_FRACTION)
    expect(ITERATIONS).toBe(120)
    expect(state.k).toBe(30)
    expect(state.kappa).toBe(100)
    expect(state.gd.distanceNow).toBeCloseTo((99 / 101) ** 30, 12)
    expect(state.gd.distanceNow).toBeCloseTo(0.5488, 4)
    expect(state.gd.lossNow).toBeCloseTo(0.3012, 4)
    expect(state.hb.distanceNow).toBeCloseTo(0.02532, 5)
    expect(state.hb.lossNow).toBeCloseTo(0.01268, 5)
    expect(state.gd.tolerance.steps).toBe(691)
    expect(state.hb.tolerance.steps).toBe(86)
    expect(state.hb.rateOnly).toBe(69)
    expect(state.gd.stable && state.hb.stable).toBe(true)
    expect(state.gd.path).toHaveLength(ITERATIONS + 1)
    expect(state.hb.position).toEqual(state.hb.path[30])
  })

  it('maps the timeline onto whole iterations and interpolates between them', () => {
    expect(momentumRavineState(controls, 0).k).toBe(0)
    expect(momentumRavineState(controls, 1).k).toBe(120)
    expect(momentumRavineState(controls, 4 / 120).k).toBe(4)
    expect(momentumRavineState(controls, 69 / 120).k).toBe(69)
    const mid = momentumRavineState(controls, 30.5 / 120)
    expect(mid.k).toBe(30)
    expect(mid.gd.position[0]).toBeCloseTo((mid.gd.path[30][0] + mid.gd.path[31][0]) / 2, 12)
    expect(JSON.stringify(momentumRavineState(controls, 0.4))).toBe(JSON.stringify(momentumRavineState(controls, 0.4)))
  })

  it('flags divergence and the marginal step without inventing a count', () => {
    const past = momentumRavineState({ ...controls, stepFactor: 1.05 })
    expect(past.gd.stable || past.hb.stable).toBe(false)
    expect(past.gd.tolerance.steps).toBe(Infinity)
    expect(past.hb.rateOnly).toBe(Infinity)
    const marginal = momentumRavineState({ ...controls, stepFactor: 1.01 })
    expect(marginal.gd.rate).toBeCloseTo(1, 12)
    expect(marginal.hb.rate).toBeCloseTo(1, 12)
    expect(marginal.gd.stable || marginal.hb.stable).toBe(false)
    expect(marginal.hb.rateOnly).toBe(Infinity)
    const off = momentumRavineState({ ...controls, momentumOffset: -1 })
    expect(off.beta).toBe(0)
    expect(off.hb.rate).toBeCloseTo(2.3058, 4)
    expect(off.hb.limit).toBe(2)
    expect(off.gd.stable).toBe(true)
  })
})
