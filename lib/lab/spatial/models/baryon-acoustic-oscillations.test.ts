import { describe, expect, it } from 'vitest'
import {
  A_DRAG,
  C_OVER_H100_MPC,
  DECOUPLING_FRACTION,
  DEFAULT_OMEGA_B,
  DEFAULT_OMEGA_M,
  EQUALITY_FRACTION,
  MPC_TO_MLY,
  OMEGA_GAMMA_H2,
  OMEGA_RAD_H2,
  PLANCK_H,
  PLANCK_OMEGA_B,
  PLANCK_OMEGA_M,
  SIGMA_CORE_MPC,
  Z_DRAG,
  Z_EQ_DEFAULT,
  Z_MAX,
  baoBackground,
  baoState,
  baryonLoading,
  conformalTimeMpc,
  cosmicTimeYr,
  equalityRedshift,
  equalityScaleFactor,
  formatComovingDistance,
  formatCosmicAge,
  fractionOfRedshift,
  hubbleRate,
  linearGrowthFactor,
  naiveSoundHorizonMpc,
  omegaLambdaH2,
  redshiftOfFraction,
  silkDampingScaleMpc,
  soundHorizonAnalyticMpc,
  soundHorizonMpc,
  soundSpeedOverC,
  sphericalShellProfile,
} from './baryon-acoustic-oscillations'

/** Independent composite Simpson rule on a ∈ [0, aMax] for cross-checking Gauss-Legendre quadrature. */
function simpson(fn: (x: number) => number, a: number, b: number, n: number): number {
  const h = (b - a) / n
  let sum = fn(a) + fn(b)
  for (let i = 1; i < n; i++) sum += (i % 2 === 0 ? 2 : 4) * fn(a + i * h)
  return (sum * h) / 3
}

describe('early-universe baryon-photon fluid and sound horizon', () => {
  it('reproduces Planck 2018 r_s(z_drag) within 0.1% of 147.09 Mpc and matches cosmic age', () => {
    const rsPlanck = soundHorizonMpc(PLANCK_OMEGA_B, PLANCK_OMEGA_M, Z_DRAG, PLANCK_H)
    expect(Math.abs(rsPlanck - 147.09) / 147.09).toBeLessThan(0.001)
    expect(rsPlanck).toBeCloseTo(147.15, 2)

    const rsDefault = soundHorizonMpc(DEFAULT_OMEGA_B, DEFAULT_OMEGA_M, Z_DRAG, PLANCK_H)
    expect(rsDefault).toBeCloseTo(147.12, 2)
    expect(rsDefault * MPC_TO_MLY).toBeCloseTo(479.8, 1)

    expect(equalityRedshift(PLANCK_OMEGA_M)).toBeCloseTo(3408.4, 1)
    expect(equalityRedshift(DEFAULT_OMEGA_M)).toBeCloseTo(3409.1, 1)
    expect(baryonLoading(DEFAULT_OMEGA_B, A_DRAG)).toBeCloseTo(0.641, 3)
    expect(soundSpeedOverC(DEFAULT_OMEGA_B, A_DRAG)).toBeCloseTo(0.4506, 4)

    expect(cosmicTimeYr(DEFAULT_OMEGA_M, 0) / 1e9).toBeCloseTo(13.81, 2)
    expect(cosmicTimeYr(DEFAULT_OMEGA_M, Z_DRAG) / 1e3).toBeCloseTo(389.7, 1)
    expect(cosmicTimeYr(DEFAULT_OMEGA_M, Z_EQ_DEFAULT) / 1e3).toBeCloseTo(50.8, 1)
  })

  it('agrees with the Eisenstein-Hu (1998) exact analytic sound horizon and independent Simpson quadrature', () => {
    for (const omegaB of [0.010, 0.0224, 0.035, 0.050]) {
      for (const omegaM of [0.08, 0.1424, 0.24]) {
        const numeric = soundHorizonMpc(omegaB, omegaM, Z_DRAG)
        const analytic = soundHorizonAnalyticMpc(omegaB, omegaM, Z_DRAG)
        // Difference at z_drag is solely the tiny Ω_Λ a⁴ ~ 10⁻⁹ term.
        expect(Math.abs(numeric - analytic)).toBeLessThan(1e-6)

        // Independent fine Simpson integration of ∫ c_s(a) / (a² H(a)) da.
        const aMax = 1 / (1 + Z_DRAG)
        const ol = omegaLambdaH2(omegaM)
        const independent = simpson(
          a => C_OVER_H100_MPC * soundSpeedOverC(omegaB, a) / Math.sqrt(OMEGA_RAD_H2 + omegaM * a + ol * a ** 4),
          0,
          aMax,
          2000,
        )
        expect(Math.abs(numeric - independent)).toBeLessThan(1e-9)
      }
    }

    // Check conformal time η(z) down to z = 0 against independent Simpson integration in u = √a.
    const eta0 = conformalTimeMpc(DEFAULT_OMEGA_M, 0)
    const ol = omegaLambdaH2(DEFAULT_OMEGA_M)
    const eta0Simpson = simpson(
      u => (2 * u * C_OVER_H100_MPC) / Math.sqrt(OMEGA_RAD_H2 + DEFAULT_OMEGA_M * u * u + ol * u ** 8),
      0,
      1,
      4000,
    )
    expect(Math.abs(eta0 - eta0Simpson)).toBeLessThan(1e-6)
    expect(eta0).toBeCloseTo(14173.6, 1)
  })

  it('obeys the relativistic high-z limit (c_s → c/√3) and quantifies the 18.3 Mpc naive overestimate', () => {
    const zHigh = 1e6
    const rsHigh = soundHorizonMpc(DEFAULT_OMEGA_B, DEFAULT_OMEGA_M, zHigh)
    const etaHigh = conformalTimeMpc(DEFAULT_OMEGA_M, zHigh)
    expect(rsHigh / (etaHigh / Math.sqrt(3))).toBeCloseTo(1, 3)
    expect(soundSpeedOverC(DEFAULT_OMEGA_B, 1 / (1 + zHigh))).toBeCloseTo(1 / Math.sqrt(3), 3)

    // Baryon-free limit: R_b = 0 overestimates r_s(z_drag) by 18.28 Mpc (12.4%).
    const rsNaive = naiveSoundHorizonMpc(DEFAULT_OMEGA_M, Z_DRAG)
    const rsZeroB = soundHorizonMpc(0, DEFAULT_OMEGA_M, Z_DRAG)
    expect(Math.abs(rsZeroB - rsNaive)).toBeLessThan(1e-9)
    expect(rsNaive).toBeCloseTo(165.40, 2)
    expect(rsNaive - soundHorizonMpc(DEFAULT_OMEGA_B, DEFAULT_OMEGA_M, Z_DRAG)).toBeCloseTo(18.28, 2)
  })

  it('shrinks r_s and slows c_s monotonically with higher baryon loading ω_b and higher matter ω_m', () => {
    const rsLowB = soundHorizonMpc(0.010, DEFAULT_OMEGA_M, Z_DRAG)
    const rsDefault = soundHorizonMpc(DEFAULT_OMEGA_B, DEFAULT_OMEGA_M, Z_DRAG)
    const rsHighB = soundHorizonMpc(0.050, DEFAULT_OMEGA_M, Z_DRAG)
    expect(rsLowB).toBeCloseTo(156.14, 2)
    expect(rsDefault).toBeCloseTo(147.12, 2)
    expect(rsHighB).toBeCloseTo(132.65, 2)
    expect(rsLowB).toBeGreaterThan(rsDefault)
    expect(rsDefault).toBeGreaterThan(rsHighB)

    // Verify ∂r_s/∂ω_b against direct differentiation under the integral sign.
    const hStep = 1e-5
    const fd = (soundHorizonMpc(DEFAULT_OMEGA_B + hStep, DEFAULT_OMEGA_M, Z_DRAG)
      - soundHorizonMpc(DEFAULT_OMEGA_B - hStep, DEFAULT_OMEGA_M, Z_DRAG)) / (2 * hStep)
    const r1Factor = 3 / (4 * OMEGA_GAMMA_H2)
    const ol = omegaLambdaH2(DEFAULT_OMEGA_M)
    const analyticDeriv = simpson(
      a => {
        const rb = r1Factor * DEFAULT_OMEGA_B * a
        const dCsDOb = -0.5 * r1Factor * a / (Math.sqrt(3) * Math.pow(1 + rb, 1.5))
        return (C_OVER_H100_MPC * dCsDOb) / Math.sqrt(OMEGA_RAD_H2 + DEFAULT_OMEGA_M * a + ol * a ** 4)
      },
      0,
      A_DRAG,
      2000,
    )
    expect(fd).toBeLessThan(0)
    expect(Math.abs(fd - analyticDeriv) / Math.abs(analyticDeriv)).toBeLessThan(1e-6)

    // Low-matter and high-matter worked values.
    expect(soundHorizonMpc(DEFAULT_OMEGA_B, 0.08, Z_DRAG)).toBeCloseTo(167.24, 2)
    expect(soundHorizonMpc(DEFAULT_OMEGA_B, 0.24, Z_DRAG)).toBeCloseTo(127.61, 2)

    // Higher baryon density shortens photon mean free path, shrinking Silk damping length.
    expect(silkDampingScaleMpc(DEFAULT_OMEGA_B, DEFAULT_OMEGA_M)).toBeCloseTo(11.07, 2)
    expect(silkDampingScaleMpc(0.050, DEFAULT_OMEGA_M)).toBeCloseTo(7.29, 2)
    expect(silkDampingScaleMpc(0.010, DEFAULT_OMEGA_M)).toBeCloseTo(16.84, 2)
    expect(silkDampingScaleMpc(DEFAULT_OMEGA_B, 0.08)).toBeCloseTo(13.00, 2)
  })

  it('computes H(a) consistently with flat ΛCDM density closure at z = 0', () => {
    expect(hubbleRate(DEFAULT_OMEGA_M, 1, PLANCK_H)).toBeCloseTo(100 * PLANCK_H, 8)
    expect(OMEGA_RAD_H2 / (DEFAULT_OMEGA_M * equalityScaleFactor(DEFAULT_OMEGA_M))).toBeCloseTo(1, 12)
  })
})

describe('linear growth factor and spherical Green’s-function acoustic pulse', () => {
  it('matches the exact Meszaros analytical solution D(a) = 1 + (3/2)(a/a_eq) when Ω_Λ = 0', () => {
    const aEq = equalityScaleFactor(DEFAULT_OMEGA_M)
    for (const a of [aEq * 0.1, aEq, A_DRAG, 0.05, 0.5, 1]) {
      const numeric = linearGrowthFactor(DEFAULT_OMEGA_M, a, PLANCK_H, 0)
      const meszaros = 1 + 1.5 * (a / aEq)
      expect(Math.abs(numeric - meszaros) / meszaros).toBeLessThan(2e-6)
    }
    const growthFromDrag = linearGrowthFactor(DEFAULT_OMEGA_M, 1) / linearGrowthFactor(DEFAULT_OMEGA_M, A_DRAG)
    expect(growthFromDrag).toBeCloseTo(691.9, 1)
  })

  it('conserves 3D spherical shell mass ∫₀^∞ P(r; r₀, σ) dr = 1 across all radii and widths', () => {
    for (const r0 of [0, 0.1, 2.65, 62.3, 147.12]) {
      for (const sigma of [SIGMA_CORE_MPC, 12.0]) {
        const integral = simpson(r => sphericalShellProfile(r, r0, sigma), 0, r0 + 10 * sigma, 1200)
        expect(integral).toBeCloseTo(1, 5)
      }
    }
    // Check smooth continuity across the x = r r₀ / σ² = 0.05 Taylor switch.
    const r0 = 1.0
    const sigma = 4.5
    const rSwitch = (0.05 * sigma * sigma) / r0
    const below = sphericalShellProfile(rSwitch * (1 - 1e-6), r0, sigma)
    const above = sphericalShellProfile(rSwitch * (1 + 1e-6), r0, sigma)
    expect(Math.abs(below - above) / above).toBeLessThan(1e-5)
  })

  it('conserves total two-fluid matter f_c P_DM + f_b P_b after decoupling and seeds a secondary DM ring', () => {
    const atFreeze = baoState({ omegaB: DEFAULT_OMEGA_B, omegaM: DEFAULT_OMEGA_M, silkDamping: 1 }, DECOUPLING_FRACTION)
    const midPost = baoState({ omegaB: DEFAULT_OMEGA_B, omegaM: DEFAULT_OMEGA_M, silkDamping: 1 }, 0.85)
    const today = baoState({ omegaB: DEFAULT_OMEGA_B, omegaM: DEFAULT_OMEGA_M, silkDamping: 1 }, 1)

    const fb = atFreeze.baryonFraction
    const fc = 1 - fb
    expect(fb).toBeCloseTo(0.1573, 4)
    expect(atFreeze.secondaryDmWeight).toBe(0)
    expect(today.secondaryDmWeight).toBeCloseTo(fb * (1 - today.mixingAlpha), 8)
    expect(today.secondaryDmWeight).toBeCloseTo(0.1571, 4)

    // Total matter profile is strictly invariant at every radius r for all z ≤ z_drag.
    for (let i = 0; i < atFreeze.profiles.length; i++) {
      const mFreeze = fc * atFreeze.profiles[i].dm + fb * atFreeze.profiles[i].baryon
      const mMid = fc * midPost.profiles[i].dm + fb * midPost.profiles[i].baryon
      const mToday = fc * today.profiles[i].dm + fb * today.profiles[i].baryon
      expect(Math.abs(mMid - mFreeze)).toBeLessThan(1e-12)
      expect(Math.abs(mToday - mFreeze)).toBeLessThan(1e-12)
      // By z = 0 dark matter and baryons have relaxed onto the same combined profile.
      expect(Math.abs(today.profiles[i].dm - today.profiles[i].baryon)).toBeLessThan(2e-4)
    }

    // Photons decouple at z_drag and free-stream past the frozen baryon shell.
    expect(atFreeze.photonRadiusMpc).toBeCloseTo(atFreeze.baryonRadiusMpc, 8)
    expect(midPost.photonRadiusMpc).toBeGreaterThan(midPost.baryonRadiusMpc + 200)
    expect(today.photonRadiusMpc).toBeCloseTo(14034.2, 1)
  })

  it('sharpens the acoustic shell when Silk photon diffusion is toggled off', () => {
    const damped = baoState({ omegaB: DEFAULT_OMEGA_B, omegaM: DEFAULT_OMEGA_M, silkDamping: 1 }, DECOUPLING_FRACTION)
    const ideal = baoState({ omegaB: DEFAULT_OMEGA_B, omegaM: DEFAULT_OMEGA_M, silkDamping: 0 }, DECOUPLING_FRACTION)
    expect(damped.silkWidthMpc).toBeCloseTo(11.07, 2)
    expect(damped.shellSigmaMpc).toBeCloseTo(Math.hypot(SIGMA_CORE_MPC, 11.07), 2)
    expect(ideal.silkWidthMpc).toBe(0)
    expect(ideal.shellSigmaMpc).toBe(SIGMA_CORE_MPC)
    const peakDamped = Math.max(...damped.profiles.map(p => p.baryon))
    const peakIdeal = Math.max(...ideal.profiles.map(p => p.baryon))
    expect(peakIdeal).toBeGreaterThan(peakDamped * 2)
  })
})

describe('timeline mapping, formatting and caching', () => {
  it('maps timeline fractions monotonically from z = 10⁵ through equality and z_drag to z = 0 and inverts cleanly', () => {
    expect(redshiftOfFraction(0)).toBe(Z_MAX)
    expect(redshiftOfFraction(EQUALITY_FRACTION)).toBeCloseTo(Z_EQ_DEFAULT, 6)
    expect(redshiftOfFraction(DECOUPLING_FRACTION)).toBeCloseTo(Z_DRAG, 6)
    expect(redshiftOfFraction(1)).toBe(0)

    let prev = Infinity
    for (let i = 0; i <= 100; i++) {
      const f = i / 100
      const z = redshiftOfFraction(f)
      expect(z).toBeLessThan(prev)
      expect(fractionOfRedshift(z)).toBeCloseTo(f, 8)
      prev = z
    }
  })

  it('caches background and frame state on identical inputs and formats units cleanly', () => {
    const bg = baoBackground(DEFAULT_OMEGA_B, DEFAULT_OMEGA_M)
    expect(baoBackground(DEFAULT_OMEGA_B, DEFAULT_OMEGA_M)).toBe(bg)
    const frame = baoState({ omegaB: DEFAULT_OMEGA_B, omegaM: DEFAULT_OMEGA_M, silkDamping: 1 }, DECOUPLING_FRACTION)
    expect(baoState({ omegaB: DEFAULT_OMEGA_B, omegaM: DEFAULT_OMEGA_M, silkDamping: 1 }, DECOUPLING_FRACTION)).toBe(frame)
    expect(formatCosmicAge(3.897e5)).toBe('389.7 kyr')
    expect(formatCosmicAge(1.64e7)).toBe('16.40 Myr')
    expect(formatCosmicAge(1.381e10)).toBe('13.81 Gyr')
    expect(formatComovingDistance(147.12)).toBe('147.1 Mpc')
    expect(formatComovingDistance(14034.2)).toBe('14.03 Gpc')
  })
})
