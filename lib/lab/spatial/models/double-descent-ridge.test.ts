import { describe, expect, it } from 'vitest'
import {
  GAMMA_MAX,
  GAMMA_MIN,
  START_FRACTION,
  frameState,
  mpQuadratureMoments,
  mpSupport,
  optimalRidgeRisk,
  overparameterisedValleyMin,
  ridgeRisk,
  ridgelessRisk,
  scanGamma,
  stieltjesTransform,
} from './double-descent-ridge'

/** Deterministic seeded PRNG (Mulberry32) for reproducible Monte Carlo ridge regression tests. */
function makeRng(seed: number) {
  let state = seed >>> 0
  const uniform = () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  let spare: number | null = null
  const gaussian = () => {
    if (spare !== null) {
      const value = spare
      spare = null
      return value
    }
    let u = 0
    let v = 0
    while (u <= 1e-12) u = uniform()
    v = uniform()
    const mag = Math.sqrt(-2 * Math.log(u))
    const angle = 2 * Math.PI * v
    spare = mag * Math.sin(angle)
    return mag * Math.cos(angle)
  }
  return { uniform, gaussian }
}

/** In-place lower-triangular Cholesky factorisation A = L Lᵀ for symmetric positive-definite m × m matrix. */
function choleskyFactor(a: Float64Array, m: number): Float64Array {
  const l = new Float64Array(m * m)
  for (let i = 0; i < m; i++) {
    for (let j = 0; j <= i; j++) {
      let sum = a[i * m + j]
      for (let k = 0; k < j; k++) sum -= l[i * m + k] * l[j * m + k]
      l[i * m + j] = i === j ? Math.sqrt(Math.max(sum, 1e-15)) : sum / l[j * m + j]
    }
  }
  return l
}

/** Solve (L Lᵀ) x = b given Cholesky factor L. */
function choleskySolve(l: Float64Array, b: Float64Array, m: number): Float64Array {
  const y = new Float64Array(m)
  for (let i = 0; i < m; i++) {
    let sum = b[i]
    for (let k = 0; k < i; k++) sum -= l[i * m + k] * y[k]
    y[i] = sum / l[i * m + i]
  }
  const x = new Float64Array(m)
  for (let i = m - 1; i >= 0; i--) {
    let sum = y[i]
    for (let k = i + 1; k < m; k++) sum -= l[k * m + i] * x[k]
    x[i] = sum / l[i * m + i]
  }
  return x
}

/**
 * Finite-sample Monte Carlo ridge regression on isotropic Gaussian design X ∈ ℝ^{n × p}
 * with ‖β‖₂² = 1 and noise variance σ² = nsr. Uses primal solve when p ≤ n and exact Woodbury dual
 * β̂ = Xᵀ(X Xᵀ + n λ I_n)⁻¹ y when p > n, separating exact conditional bias² and empirical excess risk.
 */
function monteCarloRidge(n: number, p: number, lambda: number, nsr: number, trials: number, seed: number) {
  const rng = makeRng(seed)
  const sigma = Math.sqrt(nsr)
  const beta = new Float64Array(p)
  let betaNorm2 = 0
  for (let j = 0; j < p; j++) {
    beta[j] = rng.gaussian()
    betaNorm2 += beta[j] * beta[j]
  }
  const invNorm = 1 / Math.sqrt(betaNorm2)
  for (let j = 0; j < p; j++) beta[j] *= invNorm

  let sumTotal = 0
  let sumBias2 = 0
  let sumVar = 0

  for (let t = 0; t < trials; t++) {
    const x = new Float64Array(n * p)
    const signal = new Float64Array(n)
    const eps = new Float64Array(n)
    for (let i = 0; i < n; i++) {
      let xb = 0
      const row = i * p
      for (let j = 0; j < p; j++) {
        const val = rng.gaussian()
        x[row + j] = val
        xb += val * beta[j]
      }
      signal[i] = xb
      eps[i] = sigma * rng.gaussian()
    }

    const betaHatSignal = new Float64Array(p)
    const betaHatNoise = new Float64Array(p)

    if (p <= n) {
      const gram = new Float64Array(p * p)
      const rhsSignal = new Float64Array(p)
      const rhsNoise = new Float64Array(p)
      for (let i = 0; i < n; i++) {
        const row = i * p
        const sVal = signal[i]
        const eVal = eps[i]
        for (let a = 0; a < p; a++) {
          const xa = x[row + a]
          rhsSignal[a] += xa * sVal
          rhsNoise[a] += xa * eVal
          for (let b = 0; b <= a; b++) {
            gram[a * p + b] += xa * x[row + b]
          }
        }
      }
      for (let a = 0; a < p; a++) {
        rhsSignal[a] /= n
        rhsNoise[a] /= n
        for (let b = 0; b <= a; b++) {
          const v = gram[a * p + b] / n + (a === b ? lambda : 0)
          gram[a * p + b] = v
          gram[b * p + a] = v
        }
      }
      const chol = choleskyFactor(gram, p)
      betaHatSignal.set(choleskySolve(chol, rhsSignal, p))
      betaHatNoise.set(choleskySolve(chol, rhsNoise, p))
    } else {
      const dual = new Float64Array(n * n)
      for (let i = 0; i < n; i++) {
        const rowI = i * p
        for (let j = 0; j <= i; j++) {
          const rowJ = j * p
          let dot = 0
          for (let k = 0; k < p; k++) dot += x[rowI + k] * x[rowJ + k]
          const v = dot + (i === j ? n * lambda : 0)
          dual[i * n + j] = v
          dual[j * n + i] = v
        }
      }
      const chol = choleskyFactor(dual, n)
      const alphaSignal = choleskySolve(chol, signal, n)
      const alphaNoise = choleskySolve(chol, eps, n)
      for (let i = 0; i < n; i++) {
        const row = i * p
        const as = alphaSignal[i]
        const an = alphaNoise[i]
        for (let j = 0; j < p; j++) {
          const xij = x[row + j]
          betaHatSignal[j] += xij * as
          betaHatNoise[j] += xij * an
        }
      }
    }

    let b2 = 0
    let v2 = 0
    let tot2 = 0
    for (let j = 0; j < p; j++) {
      const db = betaHatSignal[j] - beta[j]
      const dn = betaHatNoise[j]
      const dt = db + dn
      b2 += db * db
      v2 += dn * dn
      tot2 += dt * dt
    }
    sumBias2 += b2
    sumVar += v2
    sumTotal += tot2
  }

  return {
    bias2: sumBias2 / trials,
    variance: sumVar / trials,
    total: sumTotal / trials,
  }
}

describe('double-descent-ridge analytical model', () => {
  it('satisfies the Marchenko-Pastur Stieltjes quadratic equation and finite-difference derivative across regimes', () => {
    const gammas = [0.2, 0.5, 0.95, 1.0, 1.05, 2.0, 3.5]
    const lambdas = [1e-8, 1e-4, 1e-3, 0.05, 0.25, 1.0, 10.0]

    for (const gamma of gammas) {
      for (const lambda of lambdas) {
        const { m, mPrime, w } = stieltjesTransform(gamma, lambda)
        expect(Number.isFinite(m) && m > 0).toBe(true)
        expect(Number.isFinite(mPrime) && mPrime > 0).toBe(true)
        expect(w).toBeCloseTo(lambda * m, 12)

        // Exact quadratic identity: λ γ m² + (λ + 1 − γ) m − 1 = 0
        const residual = lambda * gamma * m * m + (lambda + 1 - gamma) * m - 1
        const termScale = Math.max(1, Math.abs(lambda * gamma * m * m), Math.abs((lambda + 1 - gamma) * m))
        expect(Math.abs(residual) / termScale).toBeLessThan(1e-13)

        // Central finite-difference check of m'(−λ) = −∂m(−λ)/∂λ using the natural local scale.
        if (lambda >= 1e-5) {
          const scale = gamma < 1 ? Math.max(lambda, (1 - Math.sqrt(gamma)) ** 2) : lambda
          const eps = Math.min(lambda * 0.1, scale * 1e-5)
          const mPlus = stieltjesTransform(gamma, lambda + eps).m
          const mMinus = stieltjesTransform(gamma, lambda - eps).m
          const fd = -(mPlus - mMinus) / (2 * eps)
          expect(Math.abs(mPrime - fd) / mPrime).toBeLessThan(1e-7)
        }
      }
    }
  })

  it('matches direct Marchenko-Pastur spectral density quadrature to 11+ digits', () => {
    const cases: [number, number, number][] = [
      [0.5, 0.1, 0.25],
      [0.8, 0.01, 0.5],
      [1.0, 0.25, 0.25],
      [1.05, 0.05, 0.25],
      [2.0, 0.02, 0.25],
      [3.5, 0.15, 0.6],
    ]
    for (const [gamma, lambda, nsr] of cases) {
      const closed = ridgeRisk(gamma, lambda, nsr)
      const quad = mpQuadratureMoments(gamma, lambda, 512)
      expect(Math.abs(closed.m - quad.m) / closed.m).toBeLessThan(1e-11)
      expect(Math.abs(closed.mPrime - quad.mPrime) / closed.mPrime).toBeLessThan(1e-11)
      expect(Math.abs(closed.bias2 - quad.bias2Unit) / Math.max(1e-12, closed.bias2)).toBeLessThan(1e-11)
      expect(Math.abs(closed.variance - nsr * quad.varianceUnit) / closed.variance).toBeLessThan(1e-11)
    }
  })

  it('recovers exact ridgeless Hastie et al. (2022) Theorem 1 asymptotics and divergence scaling at γ = 1', () => {
    const nsr = 0.25

    // Underparameterised γ < 1: Bias² → 0, Variance → σ² γ / (1 − γ)
    for (const gamma of [0.2, 0.5, 0.8, 0.95]) {
      const lim = ridgelessRisk(gamma, nsr)
      const near = ridgeRisk(gamma, 1e-9, nsr)
      expect(lim.bias2).toBe(0)
      expect(lim.variance).toBeCloseTo((nsr * gamma) / (1 - gamma), 12)
      expect(near.bias2).toBeLessThan(1e-8)
      expect(Math.abs(near.variance - lim.variance) / lim.variance).toBeLessThan(1e-6)
    }

    // Overparameterised γ > 1: Bias² → r²(1 − 1/γ), Variance → σ² / (γ − 1)
    for (const gamma of [1.05, 1.5, 2.0, 3.5]) {
      const lim = ridgelessRisk(gamma, nsr)
      const near = ridgeRisk(gamma, 1e-9, nsr)
      expect(lim.bias2).toBeCloseTo(1 - 1 / gamma, 12)
      expect(lim.variance).toBeCloseTo(nsr / (gamma - 1), 12)
      expect(Math.abs(near.bias2 - lim.bias2) / lim.bias2).toBeLessThan(1e-6)
      expect(Math.abs(near.variance - lim.variance) / lim.variance).toBeLessThan(1e-6)
    }

    // Threshold γ = 1: V(1, λ) ~ σ² / (2 √λ) and Bias²(1, λ) ~ r² √λ / 2 as λ → 0⁺
    const tiny = 1e-10
    const atOne = ridgeRisk(1.0, tiny, nsr)
    expect(atOne.variance / (nsr / (2 * Math.sqrt(tiny)))).toBeCloseTo(1, 4)
    expect(atOne.bias2 / (0.5 * Math.sqrt(tiny))).toBeCloseTo(1, 4)

    // Null limit λ → ∞: Bias² → r² = 1, Variance → 0
    const nullLim = ridgeRisk(1.5, 1e8, nsr)
    expect(nullLim.bias2).toBeCloseTo(1, 6)
    expect(nullLim.variance).toBeLessThan(1e-12)
  })

  it('proves optimal ridge λ* = γ σ² / r² is the unique minimum and eliminates the double-descent peak monotonically', () => {
    for (const nsr of [0.05, 0.25, 0.6, 1.0]) {
      let prevOpt = 0
      for (const gamma of [0.2, 0.5, 0.8, 0.95, 1.0, 1.05, 1.5, 2.0, 3.5]) {
        const opt = optimalRidgeRisk(gamma, nsr)
        expect(opt.lambdaStar).toBeCloseTo(gamma * nsr, 12)
        // Strict monotonicity in γ: no double-descent peak anywhere
        expect(opt.total).toBeGreaterThan(prevOpt)
        expect(opt.total).toBeLessThan(1)
        prevOpt = opt.total

        // Stationary point and global minimality over λ
        for (const mult of [0.01, 0.2, 0.5, 0.9, 1.1, 2.0, 5.0, 50.0]) {
          const alt = ridgeRisk(gamma, opt.lambdaStar * mult, nsr)
          expect(alt.total).toBeGreaterThan(opt.total)
        }
      }
    }
  })

  it('identifies the exact overparameterised valley minimum γ_min = 1/(1 − √NSR) when SNR > 1 and its disappearance at SNR ≤ 1', () => {
    const valley = overparameterisedValleyMin(0.25)
    expect(valley).not.toBeNull()
    expect(valley!.gammaMin).toBeCloseTo(2.0, 12)
    expect(valley!.bias2).toBeCloseTo(0.5, 12)
    expect(valley!.variance).toBeCloseTo(0.25, 12)
    expect(valley!.total).toBeCloseTo(0.75, 12)

    // Perturbing γ around γ_min strictly increases ridgeless risk
    for (const delta of [-0.3, -0.05, 0.05, 0.5, 1.5]) {
      expect(ridgelessRisk(valley!.gammaMin + delta, 0.25).total).toBeGreaterThan(valley!.total)
    }

    // At high noise (NSR = 1, SNR = 1), no interior overparameterised minimum beats null risk r² = 1
    expect(overparameterisedValleyMin(1.0)).toBeNull()
    for (const gamma of [1.2, 2.0, 3.5, 10.0]) {
      expect(ridgelessRisk(gamma, 1.0).total).toBeGreaterThan(1)
    }
  })

  it('verifies closed-form asymptotic risk directly against finite-sample Monte Carlo ridge regression', () => {
    // Compare finite-sample isotropic Gaussian ridge regression (n = 80, 40 trials) against exact Stieltjes formulas.
    const checks: { name: string; n: number; p: number; lambda: number; nsr: number; tolRel: number }[] = [
      { name: 'underparameterised γ = 0.5', n: 80, p: 40, lambda: 1e-3, nsr: 0.25, tolRel: 0.16 },
      { name: 'optimal ridge at threshold γ = 1.0', n: 80, p: 80, lambda: 0.25, nsr: 0.25, tolRel: 0.12 },
      { name: 'overparameterised valley γ = 2.0', n: 80, p: 160, lambda: 1e-3, nsr: 0.25, tolRel: 0.12 },
      { name: 'deep overparameterised γ = 3.0', n: 80, p: 240, lambda: 1e-3, nsr: 0.25, tolRel: 0.12 },
      { name: 'high-noise overparameterised γ = 2.0', n: 80, p: 160, lambda: 1e-3, nsr: 1.0, tolRel: 0.15 },
    ]

    for (let idx = 0; idx < checks.length; idx++) {
      const c = checks[idx]
      const gamma = c.p / c.n
      const theory = ridgeRisk(gamma, c.lambda, c.nsr)
      const mc = monteCarloRidge(c.n, c.p, c.lambda, c.nsr, 40, 20261217 + idx * 97)
      expect(Math.abs(mc.total - theory.total) / theory.total).toBeLessThan(c.tolRel)
      expect(Math.abs(mc.variance - theory.variance) / Math.max(0.05, theory.variance)).toBeLessThan(c.tolRel + 0.06)
      if (theory.bias2 > 0.1) {
        expect(Math.abs(mc.bias2 - theory.bias2) / theory.bias2).toBeLessThan(c.tolRel)
      }
    }

    // Directly observe finite-sample double descent: peak at p = n dwarfs both p = n/2 and p = 2n.
    const mcUnder = monteCarloRidge(80, 40, 1e-3, 0.25, 24, 7001)
    const mcPeak = monteCarloRidge(80, 80, 1e-3, 0.25, 24, 7002)
    const mcOver = monteCarloRidge(80, 160, 1e-3, 0.25, 24, 7003)
    expect(mcPeak.total).toBeGreaterThan(mcUnder.total * 6)
    expect(mcPeak.total).toBeGreaterThan(mcOver.total * 3)
  })

  it('verifies Marchenko-Pastur singular-value support bounds and every worked number quoted in the essay', () => {
    // Support bounds: σ_min = |1 − √γ| vanishes at γ = 1 and reopens for γ > 1.
    const supAtOne = mpSupport(1.0)
    expect(supAtOne.sigmaMin).toBe(0)
    expect(supAtOne.sigmaMax).toBe(2)
    expect(supAtOne.conditionNumber).toBe(Infinity)
    expect(supAtOne.zeroMass).toBe(0)

    const supEntry = mpSupport(1.05)
    expect(supEntry.sigmaMin).toBeCloseTo(0.024695, 5)
    expect(supEntry.sigmaMax).toBeCloseTo(2.024695, 5)
    expect(supEntry.conditionNumber).toBeCloseTo(81.988, 2)
    expect(supEntry.zeroMass).toBeCloseTo(1 - 1 / 1.05, 10)

    const supValley = mpSupport(2.0)
    expect(supValley.sigmaMin).toBeCloseTo(Math.SQRT2 - 1, 12)
    expect(supValley.sigmaMax).toBeCloseTo(Math.SQRT2 + 1, 12)
    expect(supValley.zeroMass).toBeCloseTo(0.5, 12)

    // Worked entry state: γ = 1.05, λ = 10⁻³, σ²/r² = 0.25
    const entry = ridgeRisk(1.05, 1e-3, 0.25)
    expect(entry.bias2).toBeCloseTo(0.0505, 4)
    expect(entry.variance).toBeCloseTo(3.0305, 4)
    expect(entry.total).toBeCloseTo(3.0810, 4)
    expect(entry.optimalLambda).toBeCloseTo(0.2625, 4)
    expect(entry.optimalRisk).toBeCloseTo(0.4089, 4)

    // Threshold peak: γ = 1.00, λ = 10⁻³, σ²/r² = 0.25
    const peak = ridgeRisk(1.0, 1e-3, 0.25)
    expect(peak.bias2).toBeCloseTo(0.0158, 4)
    expect(peak.variance).toBeCloseTo(3.8293, 4)
    expect(peak.total).toBeCloseTo(3.8451, 4)
    expect(peak.optimalRisk).toBeCloseTo(0.3904, 4)

    // Classical underparameterised: γ = 0.50, λ = 10⁻³, σ²/r² = 0.25
    const classical = ridgeRisk(0.5, 1e-3, 0.25)
    expect(classical.bias2).toBeLessThan(1e-4)
    expect(classical.variance).toBeCloseTo(0.2480, 4)
    expect(classical.total).toBeCloseTo(0.2480, 4)
    expect(classical.optimalRisk).toBeCloseTo(0.1754, 4)

    // Overparameterised valley minimum: γ = 2.00, λ = 10⁻³, σ²/r² = 0.25
    const valley = ridgeRisk(2.0, 1e-3, 0.25)
    expect(valley.bias2).toBeCloseTo(0.5000, 4)
    expect(valley.variance).toBeCloseTo(0.2490, 4)
    expect(valley.total).toBeCloseTo(0.7490, 4)
    expect(valley.optimalRisk).toBeCloseTo(0.6404, 4)

    // Slider max end: γ = 3.50, λ = 10⁻³, σ²/r² = 0.25
    const end = ridgeRisk(3.5, 1e-3, 0.25)
    expect(end.bias2).toBeCloseTo(0.7143, 4)
    expect(end.variance).toBeCloseTo(0.0999, 4)
    expect(end.total).toBeCloseTo(0.8142, 4)
    expect(end.optimalRisk).toBeCloseTo(0.7834, 4)

    // High-noise contrast: γ = 2.00, λ = 10⁻³, σ²/r² = 1.00
    const highNoise = ridgeRisk(2.0, 1e-3, 1.0)
    expect(highNoise.bias2).toBeCloseTo(0.5000, 4)
    expect(highNoise.variance).toBeCloseTo(0.9960, 4)
    expect(highNoise.total).toBeCloseTo(1.4960, 4)
    expect(highNoise.optimalRisk).toBeCloseTo(0.7808, 4)

    // Timeline scan knots and caching
    expect(scanGamma(0)).toBeCloseTo(GAMMA_MIN, 12)
    expect(scanGamma(0.15)).toBeCloseTo(0.5, 12)
    expect(scanGamma(0.35)).toBeCloseTo(1.0, 12)
    expect(scanGamma(START_FRACTION)).toBeCloseTo(1.05, 12)
    expect(scanGamma(0.7)).toBeCloseTo(2.0, 12)
    expect(scanGamma(1)).toBeCloseTo(GAMMA_MAX, 12)

    const s1 = frameState({ gamma: 1.05, logLambda: -3.0, nsr: 0.25 }, START_FRACTION)
    const s2 = frameState({ gamma: 1.05, logLambda: -3.0, nsr: 0.25 }, START_FRACTION)
    expect(s1).toBe(s2)
  })
})
