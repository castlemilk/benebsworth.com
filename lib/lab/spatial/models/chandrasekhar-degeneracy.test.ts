import { describe, expect, it } from 'vitest'
import {
  ATOMIC_MASS_UNIT,
  DENSITY_SCALE_B1,
  EARTH_RADIUS_KM,
  GRAVITATIONAL_G,
  HBAR,
  LANE_EMDEN_N15,
  LANE_EMDEN_N3,
  MU_E_CO,
  MU_E_FE,
  PRESSURE_SCALE_A,
  SOLAR_MASS,
  SPEED_OF_LIGHT,
  chandrasekharMassSolar,
  densityScaleB,
  effectiveGamma,
  fermiDensity,
  fermiF,
  fermiFPrime,
  fermiPressure,
  integrateChandrasekhar,
  lengthScaleAlpha0,
  massRadiusCurve,
  nonRelativisticAtXc,
  nonRelativisticRadiusKm,
  sampleProfile,
  whiteDwarfState,
} from './chandrasekhar-degeneracy'

/** Independent RK4 integration directly in physical SI coordinates (r, x, m). */
function integratePhysicalSI(xc: number, muE: number, drMeters = 600): { massSolar: number; radiusKm: number } {
  const b = densityScaleB(muE)
  let r = drMeters * 0.01
  const k = (Math.PI * GRAVITATIONAL_G * b * b * xc * xc * Math.sqrt(1 + xc * xc)) / (6 * PRESSURE_SCALE_A)
  let x = xc - 0.5 * k * r * r
  let m = ((4 * Math.PI) / 3) * b * xc ** 3 * r ** 3

  const deriv = (rv: number, xv: number, mv: number): [number, number] => {
    if (xv <= 0) return [0, 0]
    const rho = b * xv * xv * xv
    const dPdr = -(GRAVITATIONAL_G * mv * rho) / (rv * rv)
    const dxdr = dPdr / (PRESSURE_SCALE_A * fermiFPrime(xv))
    const dmdr = 4 * Math.PI * rv * rv * rho
    return [dxdr, dmdr]
  }

  for (let i = 0; i < 200_000 && x > 1e-7; i++) {
    const [k1x, k1m] = deriv(r, x, m)
    const [k2x, k2m] = deriv(r + drMeters / 2, x + (drMeters * k1x) / 2, m + (drMeters * k1m) / 2)
    const [k3x, k3m] = deriv(r + drMeters / 2, x + (drMeters * k2x) / 2, m + (drMeters * k2m) / 2)
    const [k4x, k4m] = deriv(r + drMeters, x + drMeters * k3x, m + drMeters * k3m)
    const nextX = x + (drMeters * (k1x + 2 * k2x + 2 * k3x + k4x)) / 6
    const nextM = m + (drMeters * (k1m + 2 * k2m + 2 * k3m + k4m)) / 6
    if (nextX <= 0) {
      const frac = x / (x - nextX)
      return { radiusKm: (r + frac * drMeters) / 1e3, massSolar: (m + frac * (nextM - m)) / SOLAR_MASS }
    }
    x = nextX
    m = nextM
    r += drMeters
  }
  return { radiusKm: r / 1e3, massSolar: m / SOLAR_MASS }
}

describe('Chandrasekhar relativistic white dwarf model', () => {
  it('matches Chandrasekhar physical constants A and B and verifies Fermi-Dirac EOS identities', () => {
    expect(PRESSURE_SCALE_A).toBeCloseTo(6.002332e21, -16)
    expect(DENSITY_SCALE_B1).toBeCloseTo(9.739322e8, -3)
    expect(densityScaleB(MU_E_CO)).toBeCloseTo(1.947864e9, -4)

    // Verify f'(x) = 8 x^4 / sqrt(1 + x^2) against central finite differences across five decades.
    for (const x of [0.005, 0.03, 0.1, 0.5, 1.5, 5.0, 20.0]) {
      const h = x * 1e-5
      const fd = (fermiF(x + h) - fermiF(x - h)) / (2 * h)
      const exact = fermiFPrime(x)
      expect(Math.abs(fd - exact) / exact).toBeLessThan(1e-7)
    }

    // Verify smooth continuity across the x = 0.05 Taylor switch and freedom from cancellation at tiny x.
    const xSwitch = 0.05
    const closedForm =
      xSwitch * (2 * xSwitch * xSwitch - 3) * Math.sqrt(1 + xSwitch * xSwitch) + 3 * Math.asinh(xSwitch)
    const seriesBelow = fermiF(xSwitch - 1e-12)
    expect(Math.abs(closedForm - seriesBelow) / closedForm).toBeLessThan(1e-10)
    expect(fermiF(1e-4) / ((8 / 5) * 1e-20)).toBeCloseTo(1, 7)

    // Verify enthalpy identity (1/rho) dP/dx = (8A / B) d/dx sqrt(1 + x^2).
    const ratio = (8 * PRESSURE_SCALE_A) / densityScaleB(MU_E_CO)
    for (const x of [0.2, 1.0, 4.0]) {
      const lhs = (PRESSURE_SCALE_A * fermiFPrime(x)) / fermiDensity(x, MU_E_CO)
      const rhs = ratio * (x / Math.sqrt(1 + x * x))
      expect(lhs / rhs).toBeCloseTo(1, 12)
    }
  })

  it('computes effective adiabatic index Gamma_eff(x) accurately from 5/3 down to 4/3', () => {
    expect(effectiveGamma(0)).toBeCloseTo(5 / 3, 12)
    expect(effectiveGamma(1e-4)).toBeCloseTo(5 / 3, 7)
    expect(effectiveGamma(1e3)).toBeCloseTo(4 / 3, 5)

    // Compare against numerical d ln P / d ln rho and verify strict decrease.
    let prev = 5 / 3
    for (const x of [0.1, 0.35, 1.0, 1.5, 3.0, 10.0, 50.0]) {
      const g = effectiveGamma(x)
      expect(g).toBeLessThan(prev)
      expect(g).toBeGreaterThan(4 / 3)
      const h = x * 1e-5
      const dLnP = Math.log(fermiPressure(x + h)) - Math.log(fermiPressure(x - h))
      const dLnRho = Math.log(fermiDensity(x + h, MU_E_CO)) - Math.log(fermiDensity(x - h, MU_E_CO))
      expect(Math.abs(g - dLnP / dLnRho)).toBeLessThan(1e-7)
      prev = g
    }
  })

  it('recovers exact Lane-Emden invariants and the electron-mass-free Chandrasekhar mass formula', () => {
    // Classic textbook values (Chandrasekhar 1939): n=3/2 -> xi_1 = 3.65375, omega = 2.71406;
    // n=3 -> xi_1 = 6.89685, omega = 2.01824.
    expect(LANE_EMDEN_N15.xi1).toBeCloseTo(3.653754, 5)
    expect(LANE_EMDEN_N15.omega).toBeCloseTo(2.714055, 5)
    expect(LANE_EMDEN_N3.xi1).toBeCloseTo(6.896849, 5)
    expect(LANE_EMDEN_N3.omega).toBeCloseTo(2.018236, 5)

    // Closed-form Chandrasekhar limit M_Ch = (omega_3 * sqrt(3 pi) / 2) * (hbar c / G)^(3/2) / (mu_e m_u)^2.
    const mPlanckCubed = Math.pow((HBAR * SPEED_OF_LIGHT) / GRAVITATIONAL_G, 1.5)
    for (const muE of [MU_E_CO, MU_E_FE]) {
      const analyticKg =
        ((LANE_EMDEN_N3.omega * Math.sqrt(3 * Math.PI)) / 2) * (mPlanckCubed / (muE * ATOMIC_MASS_UNIT) ** 2)
      expect(chandrasekharMassSolar(muE)).toBeCloseTo(analyticKg / SOLAR_MASS, 10)
    }

    expect(chandrasekharMassSolar(MU_E_CO)).toBeCloseTo(1.4563, 4)
    expect(chandrasekharMassSolar(MU_E_FE)).toBeCloseTo(1.2555, 4)
    expect(chandrasekharMassSolar(MU_E_CO) * MU_E_CO ** 2).toBeCloseTo(5.8252, 3)
  })

  it('matches independent physical SI hydrostatic integration and satisfies the Newtonian virial theorem', () => {
    for (const xc of [0.5, 1.5, 5.0, 10.0]) {
      const dimless = integrateChandrasekhar(xc, MU_E_CO)
      const phys = integratePhysicalSI(xc, MU_E_CO, xc >= 5 ? 250 : 600)
      expect(Math.abs(dimless.massSolar - phys.massSolar) / dimless.massSolar).toBeLessThan(2e-4)
      expect(Math.abs(dimless.radiusKm - phys.radiusKm) / dimless.radiusKm).toBeLessThan(2e-4)

      // Newtonian virial theorem: 3 integral(P dV) + W = 0 to < 1e-5 relative accuracy.
      expect(dimless.virialResidual).toBeLessThan(1e-5)
      expect(dimless.pressureIntegral3PdV).toBeGreaterThan(0)
      expect(dimless.gravitationalEnergyW).toBeLessThan(0)

      // Interior hydrostatic balance dP/dr = -rho g checked by central difference on a fine radial grid.
      const fine = integrateChandrasekhar(xc, MU_E_CO, 256)
      for (const idx of [48, 96, 144, 192]) {
        const prev = fine.profile[idx - 1]
        const cur = fine.profile[idx]
        const next = fine.profile[idx + 1]
        const dPdr = (next.pressure - prev.pressure) / ((next.rKm - prev.rKm) * 1e3)
        expect(Math.abs(dPdr + cur.forceDensitySI) / cur.forceDensitySI).toBeLessThan(1e-3)
      }
    }
  })

  it('reproduces both analytical polytrope limits (x_c -> 0 and x_c -> infinity)', () => {
    // Non-relativistic limit: x_c -> 0 approaches exact n = 3/2 polytrope (R proportional to M^(-1/3)).
    const low = integrateChandrasekhar(0.05, MU_E_CO)
    const nrLow = nonRelativisticAtXc(0.05, MU_E_CO)
    expect(Math.abs(low.massSolar - nrLow.massSolar) / nrLow.massSolar).toBeLessThan(1e-2)
    expect(Math.abs(low.radiusKm - low.nrRadiusKm) / low.nrRadiusKm).toBeLessThan(1e-3)
    expect(low.centralGamma).toBeCloseTo(5 / 3 - (5 / 21) * 0.05 * 0.05, 5)
    expect(low.centralGamma).toBeCloseTo(5 / 3, 2)

    // Ultra-relativistic limit: x_c -> infinity converges to M_Ch while R ~ alpha_0 * xi_{1,3} / x_c -> 0.
    const high = integrateChandrasekhar(100, MU_E_CO)
    const mCh = chandrasekharMassSolar(MU_E_CO)
    expect(high.massSolar / mCh).toBeGreaterThan(0.999)
    expect(high.massSolar).toBeLessThan(mCh)
    const asympRadiusKm = (lengthScaleAlpha0(MU_E_CO) * LANE_EMDEN_N3.xi1) / (100 * 1e3)
    expect(Math.abs(high.radiusKm - asympRadiusKm) / asympRadiusKm).toBeLessThan(0.04)
    expect(high.centralGamma).toBeCloseTo(4 / 3, 3)
  })

  it('obeys exact composition mu_e scaling laws and strict dR/dM < 0 monotonicity', () => {
    const co = integrateChandrasekhar(5.0, MU_E_CO)
    const fe = integrateChandrasekhar(5.0, MU_E_FE)
    const ratio = MU_E_FE / MU_E_CO
    expect(fe.massSolar / co.massSolar).toBeCloseTo(1 / (ratio * ratio), 9)
    expect(fe.radiusKm / co.radiusKm).toBeCloseTo(1 / ratio, 9)
    expect(fe.centralDensity / co.centralDensity).toBeCloseTo(ratio, 9)
    expect(fe.centralPressure / co.centralPressure).toBeCloseTo(1, 12)
    expect(fe.centralGamma).toBeCloseTo(co.centralGamma, 12)

    const curve = massRadiusCurve(MU_E_CO)
    for (let i = 1; i < curve.length; i++) {
      expect(curve[i].massSolar).toBeGreaterThan(curve[i - 1].massSolar)
      expect(curve[i].radiusKm).toBeLessThan(curve[i - 1].radiusKm)
      expect(curve[i].centralGamma).toBeLessThan(curve[i - 1].centralGamma)
    }
  })

  it('verifies every worked number quoted in the companion essay and presets', () => {
    // Low-mass n = 3/2 preset: x_c = 0.35.
    const low = integrateChandrasekhar(0.35, MU_E_CO)
    expect(low.massSolar).toBeCloseTo(0.1367, 4)
    expect(Math.round(low.radiusKm)).toBe(16878)
    expect(Math.round(low.nrRadiusKm)).toBe(17235)
    expect(low.centralGamma).toBeCloseTo(1.6401, 4)

    // Typical 0.60 M_sun white dwarf: x_c = 1.18 -> R ~= 8,844 km (1.388 R_Earth).
    const typical = integrateChandrasekhar(1.18, MU_E_CO)
    expect(typical.massSolar).toBeCloseTo(0.5996, 4)
    expect(Math.round(typical.radiusKm)).toBe(8844)
    expect(typical.radiusEarth).toBeCloseTo(1.388, 3)

    // Default worked entry state: x_c = 1.50, r/R = 0.35.
    const mid = integrateChandrasekhar(1.5, MU_E_CO)
    expect(mid.massSolar).toBeCloseTo(0.7356, 4)
    expect(mid.massRatioToLimit).toBeCloseTo(0.5051, 3)
    expect(Math.round(mid.radiusKm)).toBe(7700)
    expect(mid.radiusEarth).toBeCloseTo(1.209, 3)
    expect(Math.round(mid.nrRadiusKm)).toBe(9835)
    expect(mid.centralGamma).toBeCloseTo(1.4701, 4)
    expect(mid.meanGamma).toBeCloseTo(1.5189, 4)
    expect(mid.relativisticCoreFrac).toBeCloseTo(0.497, 2)
    const p35 = sampleProfile(mid, 0.35)
    expect(p35.x).toBeCloseTo(1.219, 3)
    expect(p35.massFrac).toBeCloseTo(0.256, 3)
    expect(p35.gamma).toBeCloseTo(1.5023, 4)

    // Earth-radius crossing around x_c = 2.05 (M = 0.910 M_sun, R = 6,377 km ~= R_Earth).
    const earthCross = integrateChandrasekhar(2.05, MU_E_CO)
    expect(earthCross.massSolar).toBeCloseTo(0.9102, 4)
    expect(Math.abs(earthCross.radiusKm - EARTH_RADIUS_KM)).toBeLessThan(15)

    // Sirius B scale (x_c = 2.50): M = 1.012 M_sun, R = 5,628 km (0.883 R_Earth).
    const siriusB = integrateChandrasekhar(2.5, MU_E_CO)
    expect(siriusB.massSolar).toBeCloseTo(1.012, 3)
    expect(Math.round(siriusB.radiusKm)).toBe(5628)
    expect(siriusB.radiusEarth).toBeCloseTo(0.883, 3)

    // Near Chandrasekhar wall preset (x_c = 10.0).
    const nearWall = integrateChandrasekhar(10.0, MU_E_CO)
    expect(nearWall.massSolar).toBeCloseTo(1.3947, 4)
    expect(nearWall.massRatioToLimit).toBeCloseTo(0.9577, 3)
    expect(Math.round(nearWall.radiusKm)).toBe(2073)
    expect(nearWall.radiusEarth).toBeCloseTo(0.325, 3)
    expect(Math.round(nearWall.nrRadiusKm)).toBe(7947)
    expect(nearWall.centralGamma).toBeCloseTo(1.3396, 4)
    expect(nearWall.relativisticCoreFrac).toBeCloseTo(0.897, 2)

    // Iron-56 core preset (x_c = 5.0, mu_e = 2.154).
    const iron = integrateChandrasekhar(5.0, MU_E_FE)
    expect(iron.mChSolar).toBeCloseTo(1.2555, 4)
    expect(iron.massSolar).toBeCloseTo(1.0973, 4)
    expect(Math.round(iron.radiusKm)).toBe(3262)
    expect(iron.radiusEarth).toBeCloseTo(0.512, 3)

    // Frame cache returns identical reference for identical inputs.
    const s1 = whiteDwarfState({ xc: 1.5, muE: MU_E_CO, compareNr: 1 }, 0.35)
    const s2 = whiteDwarfState({ xc: 1.5, muE: MU_E_CO, compareNr: 1 }, 0.35)
    expect(s1).toBe(s2)
    expect(nonRelativisticRadiusKm(0.6, MU_E_CO)).toBeCloseTo(10527, 0)
  })
})
