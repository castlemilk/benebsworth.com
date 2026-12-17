import { describe, expect, it } from 'vitest'
import {
  ABF_BASE,
  ANIM_SHIFT_SPAN,
  BAND_INDICES,
  ENTRY_FRACTION,
  HEAD_DIM,
  NUM_PAIRS,
  SLOWEST_BAND,
  STANDARD_BASE,
  TAU,
  abelDecayEnvelope,
  additiveAlignedDot,
  additiveSinusoidalPE,
  alignedUnitVector,
  applyRope,
  bandWavelength,
  continuumKernelIntegral,
  dotProduct,
  inverseFrequencies,
  inverseFrequency,
  kernelLogAsymptote,
  ntkStretchFactor,
  relativeKernel,
  relativeRopeInnerProduct,
  ropeBase,
  ropeInnerProduct,
  ropeState,
  rotatePair,
  translationInvarianceError,
  wrapSignedAngle,
} from './rope-rotary-embeddings'

/** Deterministic Lehmer PRNG so every random-vector test is bit-identical across runs. */
function prng(seed: number) {
  let s = seed
  return () => {
    s = (s * 16807) % 2147483647
    return s / 2147483647
  }
}

function randomVector(next: () => number, dim = HEAD_DIM): number[] {
  return Array.from({ length: dim }, () => 2 * next() - 1)
}

describe('RoPE geometric frequencies, wavelengths and NTK-aware base scaling', () => {
  it('generates exact Su et al. (2021) geometric inverse frequencies and wavelengths', () => {
    const thetas = inverseFrequencies(STANDARD_BASE, HEAD_DIM)
    expect(thetas).toHaveLength(NUM_PAIRS)
    expect(thetas[0]).toBeCloseTo(1, 15)
    expect(thetas[24]).toBeCloseTo(1e-3, 15)
    const ratio = STANDARD_BASE ** (-2 / HEAD_DIM)
    for (let i = 0; i < NUM_PAIRS - 1; i++) {
      expect(thetas[i + 1] / thetas[i]).toBeCloseTo(ratio, 13)
    }
    // Fastest wavelength is always 2π regardless of base.
    for (const base of [316.227766, STANDARD_BASE, ABF_BASE, 1_000_000]) {
      expect(bandWavelength(0, base)).toBeCloseTo(TAU, 13)
    }
    // Quoted standard b = 10,000 wavelengths (tokens).
    expect(bandWavelength(0, STANDARD_BASE)).toBeCloseTo(6.2832, 4)
    expect(bandWavelength(10, STANDARD_BASE)).toBeCloseTo(111.73, 2)
    expect(bandWavelength(24, STANDARD_BASE)).toBeCloseTo(6283.19, 2)
    expect(bandWavelength(SLOWEST_BAND, STANDARD_BASE)).toBeCloseTo(47117.24, 2)
    // Quoted ABF b = 500,000 wavelengths (tokens) and NTK stretch.
    expect(bandWavelength(10, ABF_BASE)).toBeCloseTo(379.41, 2)
    expect(bandWavelength(24, ABF_BASE)).toBeCloseTo(118142.83, 2)
    expect(bandWavelength(SLOWEST_BAND, ABF_BASE)).toBeCloseTo(2084764.77, 2)
    expect(ntkStretchFactor(ABF_BASE, STANDARD_BASE, HEAD_DIM)).toBeCloseTo(
      bandWavelength(SLOWEST_BAND, ABF_BASE) / bandWavelength(SLOWEST_BAND, STANDARD_BASE),
      12,
    )
    expect(ntkStretchFactor(ABF_BASE, STANDARD_BASE, HEAD_DIM)).toBeCloseTo(44.2463, 4)
  })

  it('keeps small-base slowest wavelength short (aliasing regime at b = 10^2.5)', () => {
    const smallBase = ropeBase(2.5)
    expect(smallBase).toBeCloseTo(316.2278, 4)
    expect(bandWavelength(10, smallBase)).toBeCloseTo(37.97, 2)
    expect(bandWavelength(24, smallBase)).toBeCloseTo(471.17, 2)
    expect(bandWavelength(SLOWEST_BAND, smallBase)).toBeCloseTo(1659.8, 2)
  })
})

describe('SO(d) rotation group laws and exact translation invariance', () => {
  it('preserves Euclidean norms, composes as R_m R_n = R_{m+n}, and matches the Lie generator', () => {
    const next = prng(17)
    for (let trial = 0; trial < 30; trial++) {
      const v = randomVector(next)
      const normV = Math.sqrt(dotProduct(v, v))
      const m = 100 * (next() - 0.5)
      const n = 100 * (next() - 0.5)
      const rm = applyRope(v, m, STANDARD_BASE)
      expect(Math.sqrt(dotProduct(rm, rm))).toBeCloseTo(normV, 12)

      const composed = applyRope(applyRope(v, n, STANDARD_BASE), m, STANDARD_BASE)
      const direct = applyRope(v, m + n, STANDARD_BASE)
      for (let idx = 0; idx < HEAD_DIM; idx++) {
        expect(Math.abs(composed[idx] - direct[idx])).toBeLessThan(1e-12)
      }

      // Inverse R_{-m} R_m = I.
      const back = applyRope(rm, -m, STANDARD_BASE)
      for (let idx = 0; idx < HEAD_DIM; idx++) {
        expect(Math.abs(back[idx] - v[idx])).toBeLessThan(1e-12)
      }
    }

    // Finite-difference derivative check: d/dm (R_m v)_{2i, 2i+1} = θ_i (-y, x).
    const v = randomVector(prng(42))
    const m = 13.7
    const h = 1e-6
    const plus = applyRope(v, m + h, STANDARD_BASE)
    const minus = applyRope(v, m - h, STANDARD_BASE)
    const atM = applyRope(v, m, STANDARD_BASE)
    for (let i = 0; i < NUM_PAIRS; i++) {
      const th = inverseFrequency(i, STANDARD_BASE, HEAD_DIM)
      const d0 = (plus[2 * i] - minus[2 * i]) / (2 * h)
      const d1 = (plus[2 * i + 1] - minus[2 * i + 1]) / (2 * h)
      expect(Math.abs(d0 - -th * atM[2 * i + 1])).toBeLessThan(1e-8)
      expect(Math.abs(d1 - th * atM[2 * i])).toBeLessThan(1e-8)
    }
  })

  it('proves exact translation invariance ⟨R_{m+s} q, R_{n+s} k⟩ = ⟨q, R_{n−m} k⟩ to 1e-13 for arbitrary shifts', () => {
    const next = prng(2026)
    let worst = 0
    for (let trial = 0; trial < 100; trial++) {
      const q = randomVector(next)
      const k = randomVector(next)
      const m = Math.floor(next() * 500)
      const n = Math.floor(next() * 500)
      const shift = (next() - 0.5) * 4000
      const base = trial % 2 === 0 ? STANDARD_BASE : ABF_BASE
      const err = translationInvarianceError(q, k, m, n, shift, base)
      worst = Math.max(worst, err)
      expect(err).toBeLessThan(1e-12)
    }
    // Normalised per-pair residual stays well below 1e-13 across all trials.
    expect(worst / NUM_PAIRS).toBeLessThan(1e-13)
  })

  it('contrasts RoPE with Vaswani additive sinusoidal PE, whose cross terms break shift invariance', () => {
    const u = alignedUnitVector(HEAD_DIM)
    // Pure PE dot product ⟨p_{m+s}, p_{n+s}⟩ IS shift-invariant.
    const p0 = additiveSinusoidalPE(0, STANDARD_BASE)
    const p16 = additiveSinusoidalPE(16, STANDARD_BASE)
    const p64 = additiveSinusoidalPE(64, STANDARD_BASE)
    const p80 = additiveSinusoidalPE(80, STANDARD_BASE)
    expect(dotProduct(p64, p80)).toBeCloseTo(dotProduct(p0, p16), 12)

    // Full additive inner product ⟨u + p_m, u + p_n⟩ is NOT shift-invariant!
    const add0_0 = additiveAlignedDot(0, 0, STANDARD_BASE)
    const add16_16 = additiveAlignedDot(16, 16, STANDARD_BASE)
    expect(add0_0).toBeCloseTo(2.0, 12)
    expect(add16_16).toBeCloseTo(2.3091, 4)
    expect(Math.abs(add16_16 - add0_0)).toBeGreaterThan(0.3)

    const add0_16 = additiveAlignedDot(0, 16, STANDARD_BASE)
    const add16_32 = additiveAlignedDot(16, 32, STANDARD_BASE)
    const add64_80 = additiveAlignedDot(64, 80, STANDARD_BASE)
    expect(add0_16).toBeCloseTo(1.7599, 4)
    expect(add16_32).toBeCloseTo(1.912, 4)
    expect(add64_80).toBeCloseTo(2.0155, 4)
    // Verify via explicit vector addition too.
    const explicit = dotProduct(
      u.map((v, idx) => v + p64[idx]),
      u.map((v, idx) => v + p80[idx]),
    ) / NUM_PAIRS
    expect(explicit).toBeCloseTo(add64_80, 12)
  })
})

describe('Relative kernel K(Δ), continuum integral and Abel-summation decay bound', () => {
  it('matches worked kernel values, symmetry, and direct rotated dot products', () => {
    const u = alignedUnitVector(HEAD_DIM)
    expect(relativeKernel(0, STANDARD_BASE)).toBe(1)
    expect(relativeKernel(0, ABF_BASE)).toBe(1)
    expect(relativeKernel(-16, STANDARD_BASE)).toBeCloseTo(relativeKernel(16, STANDARD_BASE), 15)

    // Standard b = 10,000 worked values.
    expect(relativeKernel(16, STANDARD_BASE)).toBeCloseTo(0.6054, 4)
    expect(relativeKernel(64, STANDARD_BASE)).toBeCloseTo(0.4346, 4)
    expect(relativeKernel(128, STANDARD_BASE)).toBeCloseTo(0.2839, 4)

    // ABF b = 500,000 worked values.
    expect(relativeKernel(16, ABF_BASE)).toBeCloseTo(0.6998, 4)
    expect(relativeKernel(128, ABF_BASE)).toBeCloseTo(0.5934, 4)
    // Slider step log10(b) = 5.699 agrees with exact 500,000 to 4 decimal places.
    expect(relativeKernel(128, ropeBase(5.699))).toBeCloseTo(0.5934, 4)

    // Small-base aliasing b = 10^2.5.
    expect(relativeKernel(128, ropeBase(2.5))).toBeCloseTo(0.1728, 4)

    // Direct ⟨R_m u, R_{m+Δ} u⟩ / M matches K(Δ) to 1e-13.
    for (const shift of [0, 16, 48, 1024]) {
      const direct = ropeInnerProduct(u, u, shift, shift + 16, STANDARD_BASE) / NUM_PAIRS
      expect(Math.abs(direct - relativeKernel(16, STANDARD_BASE))).toBeLessThan(1e-13)
    }
  })

  it('converges to the continuum cosine-integral (Ci(Δ) − Ci(Δ/b)) / ln(b) as head dimension d grows', () => {
    for (const [delta, base] of [
      [16, STANDARD_BASE],
      [128, STANDARD_BASE],
      [128, ABF_BASE],
      [512, ABF_BASE],
    ] as const) {
      const continuum = continuumKernelIntegral(delta, base)
      const dense = relativeKernel(delta, base, 8192)
      expect(Math.abs(dense - continuum)).toBeLessThan(5e-4)
      // Asymptote 1 − (ln Δ + γ)/ln b holds closely for 1 ≪ Δ ≪ b.
      expect(Math.abs(continuum - kernelLogAsymptote(delta, base))).toBeLessThan(2e-2)
    }
    expect(kernelLogAsymptote(128, STANDARD_BASE)).toBeCloseTo(0.4105, 4)
    expect(kernelLogAsymptote(128, ABF_BASE)).toBeCloseTo(0.5863, 4)
  })

  it('verifies the exact Abel summation-by-parts identity and upper bound on random complex vectors', () => {
    // Limiting values at Δ = 0.
    const atZero = abelDecayEnvelope(0, STANDARD_BASE, HEAD_DIM)
    expect(atZero.raw).toBeCloseTo((NUM_PAIRS + 1) / 2, 12)
    expect(atZero.normalized).toBeCloseTo(1, 12)
    expect(atZero.complexModulus).toBeCloseTo(1, 12)

    // Worked envelope values.
    expect(abelDecayEnvelope(16, STANDARD_BASE).normalized).toBeCloseTo(0.4636, 4)
    expect(abelDecayEnvelope(128, STANDARD_BASE).normalized).toBeCloseTo(0.2878, 4)
    expect(abelDecayEnvelope(128, ABF_BASE).normalized).toBeCloseTo(0.4013, 4)
    expect(abelDecayEnvelope(128, ropeBase(2.5)).normalized).toBeCloseTo(0.2184, 4)

    // Independent verification of Su et al. (2021) Eq. (17)-(18) on 80 random (q, k) pairs.
    const next = prng(99)
    for (let trial = 0; trial < 80; trial++) {
      const q = randomVector(next)
      const k = randomVector(next)
      const delta = 1 + Math.floor(next() * 256)
      const base = trial % 2 === 0 ? STANDARD_BASE : ABF_BASE
      const exactDot = relativeRopeInnerProduct(q, k, delta, base)

      // Complex pair products h_i = q_i^* k_i = (q_{2i} k_{2i} + q_{2i+1} k_{2i+1}) + i (q_{2i} k_{2i+1} - q_{2i+1} k_{2i}).
      const hRe = new Array<number>(NUM_PAIRS + 1).fill(0)
      const hIm = new Array<number>(NUM_PAIRS + 1).fill(0)
      for (let i = 0; i < NUM_PAIRS; i++) {
        const q0 = q[2 * i]
        const q1 = q[2 * i + 1]
        const k0 = k[2 * i]
        const k1 = k[2 * i + 1]
        hRe[i] = q0 * k0 + q1 * k1
        hIm[i] = q0 * k1 - q1 * k0
      }

      // Abel partial sums S_j = ∑_{i=0}^j exp(i Δ θ_i) and exact identity ∑ h_i e^{i Δ θ_i} = ∑ (h_j - h_{j+1}) S_j.
      let sRe = 0
      let sIm = 0
      let abelRe = 0
      let maxDiff = 0
      for (let j = 0; j < NUM_PAIRS; j++) {
        const a = delta * inverseFrequency(j, base, HEAD_DIM)
        sRe += Math.cos(a)
        sIm += Math.sin(a)
        const dRe = hRe[j] - hRe[j + 1]
        const dIm = hIm[j] - hIm[j + 1]
        abelRe += dRe * sRe - dIm * sIm
        maxDiff = Math.max(maxDiff, Math.hypot(dRe, dIm))
      }
      expect(abelRe).toBeCloseTo(exactDot, 11)
      const env = abelDecayEnvelope(delta, base, HEAD_DIM)
      expect(Math.abs(exactDot)).toBeLessThanOrEqual(maxDiff * NUM_PAIRS * env.raw + 1e-11)
    }
  })

  it('wraps signed angles into (−π, π] and rotates individual 2D pairs cleanly', () => {
    expect(wrapSignedAngle(0)).toBe(0)
    expect(wrapSignedAngle(Math.PI)).toBeCloseTo(Math.PI, 14)
    expect(wrapSignedAngle(-Math.PI)).toBeCloseTo(Math.PI, 14)
    expect(wrapSignedAngle(3 * Math.PI / 2)).toBeCloseTo(-Math.PI / 2, 14)
    const [x, y] = rotatePair(1, 0, Math.PI / 2)
    expect(x).toBeCloseTo(0, 14)
    expect(y).toBeCloseTo(1, 14)
  })
})

describe('Cached Lab state ropeState', () => {
  it('computes consistent entry state, caches repeated calls, and keeps zero NaN across grid', () => {
    const entry = ropeState({ delta: 16, logBase: 4.0, shift: 0 }, ENTRY_FRACTION)
    expect(ropeState({ delta: 16, logBase: 4.0, shift: 0 }, ENTRY_FRACTION)).toBe(entry)
    expect(entry.queryPos).toBeCloseTo(ENTRY_FRACTION * ANIM_SHIFT_SPAN, 12)
    expect(entry.keyPos).toBeCloseTo(32, 12)
    expect(entry.kernel).toBeCloseTo(0.6054, 4)
    expect(entry.invarianceError).toBeLessThan(1e-13)
    expect(entry.bands.map(b => b.index)).toEqual([...BAND_INDICES])
    expect(entry.bands[0].relAngle).toBeCloseTo(16, 12)
    expect(entry.bands[1].relAngle).toBeCloseTo(16 * inverseFrequency(10, STANDARD_BASE), 12)
    expect(entry.bands[2].relAngle).toBeCloseTo(0.016, 12)

    for (const delta of [0, 16, 64, 128]) {
      for (const logBase of [2.5, 4.0, 5.699, 6.0]) {
        for (const shift of [0, 32, 64]) {
          for (const fraction of [0, 0.25, 0.5, 1]) {
            const st = ropeState({ delta, logBase, shift }, fraction)
            expect(Number.isFinite(st.kernel)).toBe(true)
            expect(Number.isFinite(st.abel.normalized)).toBe(true)
            expect(st.invarianceError).toBeLessThan(1e-13)
            expect(st.kernelCurve).toHaveLength(129)
            expect(st.abelCurve).toHaveLength(65)
          }
        }
      }
    }
  })
})
