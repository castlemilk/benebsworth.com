import { describe, expect, it } from 'vitest'
import {
  BOUNCE_INTEGRAL_AT_0, BOUNCE_INTEGRAL_AT_90, DEFAULT_BOUNCES, EARTH_RADIUS_M, EQUATORIAL_SURFACE_FIELD_2020_T, EQUATORIAL_SURFACE_FIELD_T,
  REFERENCE_PARTICLES, SPEED_OF_LIGHT, adiabaticity, beltOrbit, beltState, bounceIntegrals, bouncesPerDrift, canonicalMomentum,
  dimensionlessPeriods, dipoleField, dipoleStrength, driftSpeedEast, fateText, fieldRatio, footLatitude, formatPeriod, guidingCentreAt,
  gyrationsPerBounce, hamlinBounce, hamlinDriftRatio, integrateOrbit, kinematics, latitudeText, lossConeAngle, mirrorLatitude, periods,
  pitchForMirrorLatitude, sampleIndex, stormerEpsilon, type Orbit,
} from './radiation-belt'

const DEG = Math.PI / 180
const rad = (degrees: number) => degrees * DEG
const deg = (radians: number) => radians / DEG
const { proton, electron } = REFERENCE_PARTICLES

/** Times of the guiding centre's northward equator crossings, by linear interpolation. */
function northwardCrossings(orbit: Orbit) {
  const times: number[] = []
  for (let i = 1; i <= orbit.steps; i++) {
    if (orbit.latitude[i - 1] < 0 && orbit.latitude[i] >= 0) {
      const weight = -orbit.latitude[i - 1] / (orbit.latitude[i] - orbit.latitude[i - 1])
      times.push(orbit.time[i - 1] + weight * (orbit.time[i] - orbit.time[i - 1]))
    }
  }
  return times
}

/** Midpoint-rule versions of the T, D and G integrals with the same λ = λ_m sin θ substitution, written out independently. */
function bruteIntegrals(pitch: number, count = 20_000) {
  const mirror = mirrorLatitude(pitch), ratioAtMirror = fieldRatio(mirror)
  let bounce = 0, drift = 0, gyration = 0
  for (let i = 0; i < count; i++) {
    const theta = (i + 0.5) * Math.PI / (2 * count)
    const latitude = mirror * Math.sin(theta)
    const s2 = Math.sin(latitude) ** 2, c = Math.cos(latitude)
    const ratio = fieldRatio(latitude) / ratioAtMirror
    const weight = Math.PI / (2 * count) * mirror * Math.cos(theta) / Math.sqrt(1 - ratio)
    bounce += weight * c * Math.sqrt(1 + 3 * s2)
    drift += weight * c ** 3 * (1 + s2) * (1 - ratio / 2) / (1 + 3 * s2) ** 1.5
    gyration += weight * c * Math.sqrt(1 + 3 * s2) * fieldRatio(latitude)
  }
  return { bounce, drift, gyration }
}

describe('dipole field geometry', () => {
  it('has unit strength at the equatorial surface, points north there and doubles at the poles', () => {
    expect(dipoleField(1, 0, 0)).toEqual([-0, 1, -0])
    expect(dipoleStrength(1, 0, 0)).toBe(1)
    expect(dipoleStrength(0, 1, 0)).toBe(2)
    expect(dipoleField(0, 1, 0)[1]).toBe(-2)
    expect(dipoleField(0, -1, 0)[1]).toBe(-2)
  })
  it('is divergence-free and curl-free by central differences', () => {
    const h = 1e-4
    for (const [x, y, z] of [[2, 0.3, -0.5], [1.1, 0.9, 0.2], [-3, -1.4, 2.2], [0.4, 0.1, 1.7]]) {
      const d = (axis: number, component: number) => {
        const plus = [x, y, z], minus = [x, y, z]
        plus[axis] += h; minus[axis] -= h
        return (dipoleField(plus[0], plus[1], plus[2])[component] - dipoleField(minus[0], minus[1], minus[2])[component]) / (2 * h)
      }
      const scale = dipoleStrength(x, y, z)
      expect(Math.abs(d(0, 0) + d(1, 1) + d(2, 2)) / scale).toBeLessThan(1e-6)
      expect(Math.abs(d(1, 2) - d(2, 1)) / scale).toBeLessThan(1e-6)
      expect(Math.abs(d(2, 0) - d(0, 2)) / scale).toBeLessThan(1e-6)
      expect(Math.abs(d(0, 1) - d(1, 0)) / scale).toBeLessThan(1e-6)
    }
  })
  it('follows r = L cos²λ: the field is tangent to that curve and its strength is B_eq √(1 + 3 sin²λ)/cos⁶λ', () => {
    for (const shell of [1.5, 2, 4, 6]) for (const degrees of [-60, -33, 0, 12, 45, 70]) {
      const latitude = rad(degrees), radius = shell * Math.cos(latitude) ** 2
      const x = radius * Math.cos(latitude), y = radius * Math.sin(latitude)
      expect(dipoleStrength(x, y, 0) * shell ** 3).toBeCloseTo(fieldRatio(latitude), 9)
      // Tangent of the curve by differentiating r = L cos²λ in the meridian plane.
      const tangent = [-3 * shell * Math.cos(latitude) ** 2 * Math.sin(latitude), shell * Math.cos(latitude) * (1 - 3 * Math.sin(latitude) ** 2)]
      const [bx, by] = dipoleField(x, y, 0)
      expect(Math.abs(bx * tangent[1] - by * tangent[0]) / Math.hypot(bx, by) / Math.hypot(...tangent)).toBeLessThan(1e-12)
    }
    expect(fieldRatio(0)).toBe(1)
    expect(deg(footLatitude(2))).toBeCloseTo(45, 10)
    expect(deg(footLatitude(4))).toBeCloseTo(60, 10)
    expect(fieldRatio(footLatitude(2))).toBeCloseTo(Math.sqrt(160), 9) // 12.65
    expect(fieldRatio(footLatitude(4))).toBeCloseTo(115.38, 2)
  })
  it('uses the textbook surface field, 4% above the IGRF-13 dipole of 2020', () => {
    expect(EQUATORIAL_SURFACE_FIELD_T).toBe(3.11e-5)
    expect(EQUATORIAL_SURFACE_FIELD_2020_T * 1e5).toBeCloseTo(2.98, 2)
    expect(EQUATORIAL_SURFACE_FIELD_T / EQUATORIAL_SURFACE_FIELD_2020_T - 1).toBeCloseTo(0.043, 3)
    // IGRF-13 coefficients for 1960 (−30421, −2169, 5791 nT) give the textbook number.
    expect(Math.hypot(30421, 2169, 5791) * 1e-4).toBeCloseTo(3.104, 3)
    expect(EARTH_RADIUS_M).toBe(6.3712e6)
    // Equatorial field of the two reference shells, nT.
    expect(EQUATORIAL_SURFACE_FIELD_T / 2 ** 3 * 1e9).toBeCloseTo(3887.5, 1)
    expect(EQUATORIAL_SURFACE_FIELD_T / 4 ** 3 * 1e9).toBeCloseTo(485.9, 1)
  })
})

describe('first invariant: mirror latitude and loss cone', () => {
  it('solves sin²α = cos⁶λ/√(1 + 3 sin²λ) to round-off across the slider', () => {
    for (let degrees = 5; degrees <= 90; degrees += 1) {
      const mirror = mirrorLatitude(rad(degrees))
      expect(Math.abs(1 / fieldRatio(mirror) - Math.sin(rad(degrees)) ** 2)).toBeLessThan(1e-13)
      expect(deg(pitchForMirrorLatitude(mirror))).toBeCloseTo(degrees, 9)
    }
    expect(mirrorLatitude(rad(90))).toBe(0)
    expect(mirrorLatitude(0)).toBe(Math.PI / 2)
  })
  it('gives the mirror latitudes quoted in the essay', () => {
    expect(deg(mirrorLatitude(rad(45)))).toBeCloseTo(23.13, 2)
    expect(fieldRatio(mirrorLatitude(rad(45)))).toBeCloseTo(2, 12)
    expect(deg(mirrorLatitude(rad(30)))).toBeCloseTo(33.15, 2)
    expect(fieldRatio(mirrorLatitude(rad(30)))).toBeCloseTo(4, 12)
    expect(deg(mirrorLatitude(rad(60)))).toBeCloseTo(14.69, 2)
    expect(deg(mirrorLatitude(rad(12)))).toBeCloseTo(49.87, 2)
    expect(1 / Math.sin(rad(12)) ** 2).toBeCloseTo(23.13, 2)
    // Mirror latitude does not depend on L, energy or species: the function takes only the pitch angle.
    expect(mirrorLatitude.length).toBe(1)
  })
  it('has the closed-form surface loss cone sin²α = 1/√(4L⁶ − 3L⁵), which is where the mirror point reaches the foot', () => {
    for (let shell = 1.5; shell <= 6.01; shell += 0.25) {
      const cone = lossConeAngle(shell)
      expect(Math.sin(cone) ** 2).toBeCloseTo(1 / Math.sqrt(4 * shell ** 6 - 3 * shell ** 5), 13)
      expect(mirrorLatitude(cone)).toBeCloseTo(footLatitude(shell), 9)
      expect(Math.sin(cone) ** 2).toBeCloseTo(1 / fieldRatio(footLatitude(shell)), 12)
    }
  })
  it('gives a few degrees in the outer belt and widens steeply inward', () => {
    expect(deg(lossConeAngle(1.5))).toBeCloseTo(27.24, 2)
    expect(deg(lossConeAngle(2))).toBeCloseTo(16.33, 2)
    expect(deg(lossConeAngle(3))).toBeCloseTo(8.41, 2)
    expect(deg(lossConeAngle(4))).toBeCloseTo(5.34, 2)
    expect(deg(lossConeAngle(6))).toBeCloseTo(2.85, 2)
    expect(deg(lossConeAngle(6.6))).toBeCloseTo(2.46, 2)
    // Raising the absorbing level to 100 km altitude widens the cone slightly.
    const top = 1 + 100e3 / EARTH_RADIUS_M
    expect(deg(lossConeAngle(2, top))).toBeCloseTo(16.77, 2)
    expect(deg(lossConeAngle(4, top))).toBeCloseTo(5.47, 2)
    // Large-L limit: sin α → (4L⁶)^(−1/4).
    expect(Math.sin(lossConeAngle(40)) * Math.sqrt(2) * 40 ** 1.5).toBeCloseTo(1, 2)
  })
})

describe('bounce integrals', () => {
  it('matches an independent 20,000-point midpoint quadrature', () => {
    for (const degrees of [5, 12, 30, 45, 60, 75, 89]) {
      const fast = bounceIntegrals(rad(degrees)), brute = bruteIntegrals(rad(degrees))
      expect(fast.bounce / brute.bounce).toBeCloseTo(1, 7)
      expect(fast.drift / brute.drift).toBeCloseTo(1, 7)
      expect(fast.gyration / brute.gyration).toBeCloseTo(1, 7)
    }
  })
  it('reaches the exact limits T(90°) = π√2/6, T(0) = 1 + ln(2 + √3)/(2√3), D/T = 1/2 and 1/3', () => {
    expect(BOUNCE_INTEGRAL_AT_90).toBeCloseTo(0.74048, 5)
    expect(BOUNCE_INTEGRAL_AT_0).toBeCloseTo(1.38017, 5)
    expect(bounceIntegrals(rad(90)).bounce).toBe(BOUNCE_INTEGRAL_AT_90)
    expect(bounceIntegrals(rad(89.9)).bounce).toBeCloseTo(BOUNCE_INTEGRAL_AT_90, 5)
    // T approaches its α → 0 limit only as √(sin α), so 0.01° is still 0.002 short.
    expect(bounceIntegrals(rad(0.01)).bounce).toBeCloseTo(BOUNCE_INTEGRAL_AT_0, 2)
    expect(bounceIntegrals(rad(0.01)).bounce).toBeLessThan(BOUNCE_INTEGRAL_AT_0)
    expect(bounceIntegrals(rad(90)).drift / bounceIntegrals(rad(90)).bounce).toBe(0.5)
    expect(bounceIntegrals(rad(89.9)).drift / bounceIntegrals(rad(89.9)).bounce).toBeCloseTo(0.5, 5)
    expect(bounceIntegrals(rad(0.01)).drift / bounceIntegrals(rad(0.01)).bounce).toBeCloseTo(1 / 3, 2)
    // Arc length of a dipole field line from equator to pole, in units of L, by direct quadrature.
    let arc = 0
    const count = 200_000
    for (let i = 0; i < count; i++) {
      const latitude = (i + 0.5) * Math.PI / (2 * count)
      arc += Math.PI / (2 * count) * Math.cos(latitude) * Math.sqrt(1 + 3 * Math.sin(latitude) ** 2)
    }
    expect(arc).toBeCloseTo(BOUNCE_INTEGRAL_AT_0, 9)
  })
  it('gives the values used in the worked example', () => {
    expect(bounceIntegrals(rad(45)).bounce).toBeCloseTo(0.8869, 4)
    expect(bounceIntegrals(rad(45)).drift / bounceIntegrals(rad(45)).bounce).toBeCloseTo(0.4548, 4)
    expect(bounceIntegrals(rad(30)).bounce).toBeCloseTo(0.9997, 4)
    expect(bounceIntegrals(rad(30)).drift / bounceIntegrals(rad(30)).bounce).toBeCloseTo(0.4253, 4)
  })
  it('falls monotonically with pitch angle while D/T rises', () => {
    let previous = bounceIntegrals(rad(5))
    for (let degrees = 6; degrees <= 90; degrees += 1) {
      const next = bounceIntegrals(rad(degrees))
      expect(next.bounce).toBeLessThan(previous.bounce)
      expect(next.drift / next.bounce).toBeGreaterThan(previous.drift / previous.bounce)
      previous = next
    }
  })
  it('agrees with the fits of Hamlin, Karplus, Vik & Watson (1961, J. Geophys. Res. 66, 1) within their stated accuracy', () => {
    // T ≈ 1.30 − 0.56 sin α and D/T ≈ 0.35 + 0.15 sin α.
    let worstBounce = 0, worstDrift = 0
    for (let degrees = 5; degrees <= 90; degrees += 1) {
      const exact = bounceIntegrals(rad(degrees))
      worstBounce = Math.max(worstBounce, Math.abs(hamlinBounce(rad(degrees)) / exact.bounce - 1))
      worstDrift = Math.max(worstDrift, Math.abs(hamlinDriftRatio(rad(degrees)) / (exact.drift / exact.bounce) - 1))
    }
    expect(worstBounce).toBeLessThan(0.025)
    expect(worstDrift).toBeLessThan(0.01)
    expect(hamlinBounce(rad(45)) / bounceIntegrals(rad(45)).bounce - 1).toBeCloseTo(0.019, 3)
    expect(hamlinBounce(rad(90))).toBeCloseTo(0.74, 10)
  })
  it('matches Walt (1994), Appendix B: τ_b = 6.37 × 10⁶ L g/v with g = 4T running from about 3.0 at 90° to about 5.5 at 0°', () => {
    expect(4 * BOUNCE_INTEGRAL_AT_90).toBeCloseTo(2.96, 2)
    expect(4 * BOUNCE_INTEGRAL_AT_0).toBeCloseTo(5.52, 2)
    expect(4 * bounceIntegrals(rad(30)).bounce).toBeCloseTo(4.0, 2)
  })
})

describe('real particles: kinematics and the three periods', () => {
  it('computes relativistic β, γ and pc for the two reference particles', () => {
    const p = kinematics(proton.restMeV, proton.kineticMeV)
    expect(p.gamma).toBeCloseTo(1.01066, 5)
    expect(p.beta).toBeCloseTo(0.14484, 5)
    expect(p.momentumMeV).toBeCloseTo(137.35, 2)
    const e = kinematics(electron.restMeV, electron.kineticMeV)
    expect(e.gamma).toBeCloseTo(2.957, 3)
    expect(e.beta).toBeCloseTo(0.94108, 5)
    expect(e.momentumMeV).toBeCloseTo(1.4220, 4)
    // Walt's Appendix B example for a 1 MeV electron: β² = 0.886, total energy 1.511 MeV.
    expect(e.beta ** 2).toBeCloseTo(0.886, 3)
    expect(e.totalMeV).toBeCloseTo(1.511, 3)
  })
  it('gives the Størmer parameter and the adiabaticity η = ε L²', () => {
    expect(stormerEpsilon(proton) * 1e3).toBeCloseTo(2.312, 3)
    expect(stormerEpsilon(electron) * 1e5).toBeCloseTo(2.394, 3)
    expect(adiabaticity(proton, 2) * 1e3).toBeCloseTo(9.249, 3)
    expect(adiabaticity(electron, 4) * 1e4).toBeCloseTo(3.830, 3)
    // In kilometres: the full-momentum gyroradius in the equatorial field of the shell.
    expect(adiabaticity(proton, 2) * 2 * EARTH_RADIUS_M / 1e3).toBeCloseTo(117.9, 1)
    expect(adiabaticity(electron, 4) * 4 * EARTH_RADIUS_M / 1e3).toBeCloseTo(9.76, 2)
  })
  it('reproduces the gyroperiod from SI constants, T = 2π γ m / (q B)', () => {
    const charge = 1.602176634e-19, protonMass = 1.67262192369e-27, electronMass = 9.1093837015e-31
    const protonGyro = 2 * Math.PI * 1.0106579 * protonMass / (charge * EQUATORIAL_SURFACE_FIELD_T / 8)
    expect(periods(proton, 2, rad(45)).gyro / protonGyro).toBeCloseTo(1, 6)
    const electronGyro = 2 * Math.PI * 2.9569512 * electronMass / (charge * EQUATORIAL_SURFACE_FIELD_T / 64)
    expect(periods(electron, 4, rad(30)).gyro / electronGyro).toBeCloseTo(1, 6)
  })
  it('gives milliseconds, about a second and minutes for a 10 MeV proton at L = 2', () => {
    const at45 = periods(proton, 2, rad(45))
    expect(at45.gyro * 1e3).toBeCloseTo(17.05, 2)
    expect(at45.bounce).toBeCloseTo(1.041, 3)
    expect(at45.drift).toBeCloseTo(146.1, 1)
    expect(at45.drift / 60).toBeCloseTo(2.44, 2)
    expect(periods(proton, 2, rad(90)).bounce).toBeCloseTo(0.869, 3)
    expect(periods(proton, 2, rad(90)).drift).toBeCloseTo(132.9, 1)
    expect(periods(proton, 2, rad(30)).bounce).toBeCloseTo(1.173, 3)
    // Independent arithmetic for the bounce period: 4 L R_E T / v.
    expect(4 * 2 * 6.3712e6 * 0.88686 / (0.144844 * 299_792_458)).toBeCloseTo(at45.bounce, 4)
    expect(at45.bounce / at45.gyro).toBeCloseTo(61.0, 1)
    expect(at45.drift / at45.bounce).toBeCloseTo(140.4, 1)
  })
  it('gives a fraction of a millisecond, a third of a second and twenty minutes for a 1 MeV electron at L = 4', () => {
    const at30 = periods(electron, 4, rad(30))
    expect(at30.gyro * 1e3).toBeCloseTo(0.2174, 4)
    expect(at30.bounce).toBeCloseTo(0.361, 3)
    expect(at30.drift / 60).toBeCloseTo(19.4, 1)
    expect(periods(electron, 4, rad(90)).bounce).toBeCloseTo(0.268, 3)
    expect(periods(electron, 4, rad(90)).drift / 60).toBeCloseTo(16.5, 1)
    expect(at30.bounce / at30.gyro).toBeCloseTo(1662, 0)
    expect(at30.drift / at30.bounce).toBeCloseTo(3215, 0)
  })
  it('matches Walt’s worked drift period: 1 MeV electron, 90°, L = 2, 1.981 × 10³ s', () => {
    // Walt (1994), Appendix B: τ_d = 5300/[2 (1.511)(0.885)] = 1.981 × 10³ s. With B₀ = 3.11 × 10⁻⁵ T the constant is 5288.
    const drift = periods(electron, 2, rad(90)).drift
    expect(drift).toBeCloseTo(1976, 0)
    expect(Math.abs(drift / 1981 - 1)).toBeLessThan(0.005)
    const constant = 4 * Math.PI * EQUATORIAL_SURFACE_FIELD_T * EARTH_RADIUS_M ** 2 / 3 / 1e6
    expect(constant).toBeCloseTo(5288, 0)
    expect(SPEED_OF_LIGHT).toBe(299_792_458)
  })
  it('keeps the ratios of the clocks consistent with the dimensionless forms', () => {
    for (const [species, shell, degrees] of [[proton, 2, 45], [electron, 4, 30], [proton, 5, 80]] as const) {
      const real = periods(species, shell, rad(degrees)), eta = adiabaticity(species, shell)
      const scaled = dimensionlessPeriods(shell, rad(degrees), eta)
      expect(real.bounce / real.gyro / (scaled.bounce / scaled.gyro)).toBeCloseTo(1, 9)
      expect(real.drift / real.bounce / (scaled.drift / scaled.bounce)).toBeCloseTo(1, 9)
      expect(bouncesPerDrift(rad(degrees), eta) / (real.drift / real.bounce)).toBeCloseTo(1, 9)
      // T_b/T_g = 2T/(πη) in equatorial gyroperiods; the turn count uses G because the field is stronger off the equator.
      expect(real.bounce / real.gyro * Math.PI * eta / (2 * bounceIntegrals(rad(degrees)).bounce)).toBeCloseTo(1, 9)
      expect(gyrationsPerBounce(rad(degrees), eta)).toBeGreaterThanOrEqual(real.bounce / real.gyro - 1e-9)
    }
    // The numbers quoted in the lesson's limitation.
    expect(gyrationsPerBounce(rad(45), adiabaticity(proton, 2))).toBeCloseTo(89.0, 1)
    expect(bouncesPerDrift(rad(45), adiabaticity(proton, 2))).toBeCloseTo(140.4, 1)
    expect(gyrationsPerBounce(rad(45), 0.05)).toBeCloseTo(16.5, 1)
    expect(bouncesPerDrift(rad(45), 0.05)).toBeCloseTo(26.0, 1)
    expect(0.05 / adiabaticity(proton, 2)).toBeCloseTo(5.4, 1)
    expect(0.05 / adiabaticity(electron, 4)).toBeCloseTo(130.5, 1)
  })
  it('sends protons west and electrons east, with gradient and curvature drift sharing one direction', () => {
    expect(driftSpeedEast(2, 0, 0, 0, 1, 1)).toBeLessThan(0)
    expect(driftSpeedEast(2, 0, 0, 1, 0, 1)).toBeLessThan(0)
    expect(driftSpeedEast(2, 0, 0, 0.5, 0.5, -1)).toBeGreaterThan(0)
    // Equatorial gradient drift ½ v⊥² · 3 r² in these units.
    expect(driftSpeedEast(2, 0, 0, 0, 1, 1)).toBeCloseTo(-6, 12)
    expect(driftSpeedEast(2, 0, 0, 1, 0, 1)).toBeCloseTo(-12, 12)
  })
})

describe('full orbit: Boris pusher in the dimensionless dipole', () => {
  const run = (eta: number, shell = 2, degrees = 45, sign: 1 | -1 = 1) => integrateOrbit({ shell, pitch: rad(degrees), sign, eta })

  it('conserves speed to round-off for every setting tried', () => {
    for (const eta of [0.02, 0.05, 0.12]) for (const [shell, degrees] of [[2, 45], [4, 30], [3, 90], [6, 5], [1.5, 60]]) {
      expect(run(eta, shell, degrees).speedDrift).toBeLessThan(1e-12)
    }
  })
  it('conserves the canonical angular momentum to 1 part in 10⁴, with second-order convergence in the step', () => {
    for (const eta of [0.02, 0.05, 0.12]) for (const [shell, degrees] of [[2, 45], [4, 30], [3, 90], [6, 60]]) {
      expect(run(eta, shell, degrees).canonicalDrift).toBeLessThan(1e-4)
    }
    expect(run(0.05).canonicalDrift).toBeLessThan(1e-5)
    const coarse = integrateOrbit({ shell: 2, pitch: rad(45), sign: 1, eta: 0.05, stepAngle: 0.1 }).canonicalDrift
    const fine = integrateOrbit({ shell: 2, pitch: rad(45), sign: 1, eta: 0.05, stepAngle: 0.05 }).canonicalDrift
    expect(coarse / fine).toBeGreaterThan(3.5)
    expect(coarse / fine).toBeLessThan(4.5)
    // p_φ at launch is dominated by the vector-potential term −s r²cos²λ/r³ = −1/L.
    expect(canonicalMomentum(2, 0, 0, 0, 0, 1)).toBe(-0.5)
  })
  it('holds μ to 0.07% at η = 0.02 and loses it as the gyroradius grows: the adiabatic breakdown', () => {
    const spread = [0.02, 0.04, 0.05, 0.06, 0.08, 0.1, 0.12].map(eta => run(eta).momentSpread)
    for (let i = 1; i < spread.length; i++) expect(spread[i]).toBeGreaterThan(spread[i - 1])
    expect(spread[0] * 100).toBeCloseTo(0.07, 2)
    expect(spread[1] * 100).toBeCloseTo(0.5, 1)
    expect(spread[2] * 100).toBeCloseTo(1.1, 1)
    expect(spread[4] * 100).toBeCloseTo(5.8, 1)
    expect(spread[6] * 100).toBeCloseTo(18.4, 0)
    expect(spread[0]).toBeLessThan(0.001)
    expect(spread[6]).toBeGreaterThan(0.15)
    // The spread at 0.12 is more than 250 times the spread at 0.02: much faster than any power of η near η².
    expect(spread[6] / spread[0]).toBeGreaterThan(250)
  })
  it('turns at the invariant’s mirror latitude within 0.03° at η ≤ 0.02', () => {
    for (const [shell, degrees] of [[2, 45], [4, 30], [3, 60]]) for (const eta of [0.01, 0.02]) {
      const orbit = run(eta, shell, degrees)
      expect(orbit.turningLatitudes.length).toBeGreaterThanOrEqual(7)
      for (const turning of orbit.turningLatitudes) expect(Math.abs(deg(turning) - deg(mirrorLatitude(rad(degrees))))).toBeLessThan(0.03)
    }
    // At the default drawn gyroradius the default run still turns within 0.05° of 23.13°.
    const turnings = run(0.05).turningLatitudes.map(deg)
    expect(Math.min(...turnings)).toBeCloseTo(23.15, 2)
    expect(Math.max(...turnings)).toBeCloseTo(23.17, 2)
  })
  it('bounces with the quadrature’s period: within 0.1% at η ≤ 0.02 and 2% at η = 0.12', () => {
    for (const [shell, degrees] of [[2, 45], [4, 30], [3, 60]]) {
      for (const [eta, tolerance] of [[0.01, 5e-4], [0.02, 1e-3], [0.05, 5e-3], [0.12, 2e-2]]) {
        const orbit = run(eta, shell, degrees), crossings = northwardCrossings(orbit)
        expect(crossings.length).toBeGreaterThanOrEqual(DEFAULT_BOUNCES - 1)
        const measured = (crossings[crossings.length - 1] - crossings[0]) / (crossings.length - 1)
        expect(Math.abs(measured / orbit.bouncePeriod - 1)).toBeLessThan(tolerance)
        expect(orbit.bouncePeriod).toBeCloseTo(dimensionlessPeriods(shell, rad(degrees), eta).bounce, 9)
      }
    }
  })
  it('drifts at the bounce-averaged rate: within 0.2% at η ≤ 0.02 and 5% at η = 0.12', () => {
    for (const [shell, degrees] of [[2, 45], [4, 30], [3, 60]]) {
      for (const [eta, tolerance] of [[0.01, 5e-4], [0.02, 2e-3], [0.05, 1e-2], [0.12, 5e-2]]) {
        const orbit = run(eta, shell, degrees)
        const predicted = -2 * Math.PI * orbit.duration / dimensionlessPeriods(shell, rad(degrees), eta).drift
        expect(Math.abs((orbit.longitude[orbit.steps] - orbit.longitude[0]) / predicted - 1)).toBeLessThan(tolerance)
      }
    }
    // Four bounces at η = 0.05, α = 45°: 4 × 360°/26.0 = 55.5° predicted, 55.1° from the orbit.
    const orbit = run(0.05)
    expect(deg(orbit.longitude[orbit.steps] - orbit.longitude[0])).toBeCloseTo(-55.1, 1)
    expect(4 * 360 / bouncesPerDrift(rad(45), 0.05)).toBeCloseTo(55.5, 1)
    // The real proton (η = 0.00925) drifts 4 × 360°/140.4 = 10.3° in the same four bounces.
    expect(4 * 360 / bouncesPerDrift(rad(45), adiabaticity(proton, 2))).toBeCloseTo(10.3, 1)
  })
  it('reverses the drift exactly when the charge changes sign', () => {
    const positive = run(0.05), negative = run(0.05, 2, 45, -1)
    const west = positive.longitude[positive.steps] - positive.longitude[0], east = negative.longitude[negative.steps] - negative.longitude[0]
    expect(west).toBeLessThan(0)
    expect(east).toBeGreaterThan(0)
    expect(east).toBeCloseTo(-west, 9)
    expect(negative.turningLatitudes).toEqual(positive.turningLatitudes)
  })
  it('keeps a 90° particle on the equator, circling at the gradient-drift rate', () => {
    const orbit = run(0.05, 3, 90)
    let highest = 0
    for (let i = 0; i <= orbit.steps; i++) highest = Math.max(highest, Math.abs(orbit.position[3 * i + 1]))
    expect(highest).toBeLessThan(1e-12)
    expect(orbit.turningLatitudes).toEqual([])
    expect(orbit.momentSpread).toBeLessThan(0.001)
  })
  it('absorbs a particle inside the loss cone within a quarter bounce and keeps one outside it', () => {
    for (const eta of [0.02, 0.05]) for (const degrees of [12, 14, 16]) {
      const orbit = run(eta, 2, degrees)
      expect(orbit.end).toBe('lost')
      expect(orbit.endTime / orbit.bouncePeriod).toBeLessThan(0.25)
      const last = 3 * orbit.steps
      expect(Math.hypot(orbit.position[last], orbit.position[last + 1], orbit.position[last + 2])).toBeCloseTo(1, 6)
    }
    expect(run(0.05, 2, 12).endTime / run(0.05, 2, 12).bouncePeriod).toBeCloseTo(0.198, 3)
    for (const eta of [0.02, 0.05]) expect(run(eta, 2, 18).end).toBe('runs')
    expect(run(0.02, 2, 17).end).toBe('runs')
    // Just outside the 16.33° cone a large drawn gyroradius still reaches the surface: a finite-orbit effect, not the invariant.
    const grazing = run(0.05, 2, 17)
    expect(grazing.end).toBe('lost')
    expect(deg(mirrorLatitude(rad(17)))).toBeCloseTo(44.31, 2)
    expect(mirrorLatitude(rad(17))).toBeLessThan(footLatitude(2))
    // It survives three full bounces first ("on its fourth bounce" in the essay), and the real gyroradius survives the run.
    expect(grazing.endTime / grazing.bouncePeriod).toBeCloseTo(3.26, 2)
    expect(run(adiabaticity(proton, 2), 2, 17).end).toBe('runs')
    // The converse also happens: inside the 10.58° cone of L = 2.6 a wide helix mirrors where the guiding centre could not.
    expect(deg(lossConeAngle(2.6))).toBeCloseTo(10.58, 2)
    expect(run(0.08, 2.6, 10).end).toBe('runs')
    expect(run(0.02, 2.6, 10).end).toBe('lost')
  })
  it('never leaves the shell anywhere on the sliders, and stays inside the step budget', () => {
    for (let shell = 1.5; shell <= 6.01; shell += 0.5) for (const degrees of [5, 20, 45, 70, 90]) for (const eta of [0.02, 0.07, 0.12]) {
      const orbit = run(eta, shell, degrees)
      expect(orbit.end).not.toBe('escaped')
      expect(orbit.steps).toBeLessThanOrEqual(40_000)
      for (let i = 0; i <= orbit.steps; i += 97) {
        expect(Number.isFinite(orbit.position[3 * i] + orbit.position[3 * i + 1] + orbit.position[3 * i + 2])).toBe(true)
        expect(Math.hypot(orbit.position[3 * i], orbit.position[3 * i + 1], orbit.position[3 * i + 2])).toBeLessThan(1.2 * shell)
      }
    }
  })
  it('is deterministic, and a shorter run is an exact prefix of a longer one', () => {
    const long = run(0.05), again = run(0.05)
    expect(Array.from(again.position.subarray(0, 300))).toEqual(Array.from(long.position.subarray(0, 300)))
    const short = integrateOrbit({ shell: 2, pitch: rad(45), sign: 1, eta: 0.05, bounces: 2 })
    expect(short.steps).toBeLessThan(long.steps)
    for (let i = 0; i < 3 * short.steps; i++) expect(short.position[i]).toBe(long.position[i])
  })
})

describe('lesson state and formatting', () => {
  const defaults = { shell: 2, pitch: 45, species: 0, gyro: 0.05 }
  it('caches one run per parameter set and reads any time as a prefix of it', () => {
    expect(beltOrbit(defaults)).toBe(beltOrbit({ ...defaults }))
    const orbit = beltOrbit(defaults)
    expect(sampleIndex(orbit, 0)).toBe(0)
    expect(sampleIndex(orbit, orbit.duration * 2)).toBe(orbit.steps)
    expect(guidingCentreAt(orbit, 0).latitude).toBeCloseTo(0, 6)
    const quarter = beltState(defaults, 1.25 / 4)
    expect(quarter.bouncesElapsed).toBeCloseTo(1.25, 9)
    expect(deg(quarter.latitude)).toBeCloseTo(23.2, 1)
    expect(deg(quarter.drift)).toBeCloseTo(-17.3, 1)
    expect(quarter.insideLossCone).toBe(false)
    expect(quarter.mirrorRatio).toBeCloseTo(2, 12)
    expect(fateText(quarter)).toBeNull()
    // One full bounce later the first-order guiding centre is back at the equator to within 1°.
    expect(Math.abs(deg(beltState(defaults, 0.25).latitude))).toBeLessThan(1)
  })
  it('reports the fate of a particle inside the loss cone', () => {
    const lost = { shell: 2, pitch: 12, species: 0, gyro: 0.05 }
    expect(beltState(lost, 0.01).ended).toBe(false)
    const state = beltState(lost, 0.5)
    expect(state.insideLossCone).toBe(true)
    expect(state.ended).toBe(true)
    expect(fateText(state)).toMatch(/^absorbed at 4\d\.\d° N after 0\.20 bounce periods$/)
    expect(Math.abs(state.latitude)).toBeLessThanOrEqual(state.foot + 0.03)
  })
  it('formats periods and latitudes with sensible units', () => {
    expect(formatPeriod(2.174e-4)).toBe('217 µs')
    expect(formatPeriod(0.01705)).toBe('17.1 ms')
    expect(formatPeriod(1.041)).toBe('1.04 s')
    expect(formatPeriod(146.1)).toBe('2.44 min')
    expect(formatPeriod(1161.4)).toBe('19.4 min')
    expect(formatPeriod(7200)).toBe('2.00 h')
    expect(latitudeText(rad(23.16))).toBe('23.2° N')
    expect(latitudeText(rad(-12))).toBe('12.0° S')
    expect(latitudeText(0)).toBe('0.0°')
  })
})

describe('numbers quoted in the essay', () => {
  it('opens with a naive 0.36 s flight down 10,918 km of field line that ends instead at 4,405 km altitude', () => {
    // Arc length of the L = 2 line from the equator to its foot at 45°, by midpoint quadrature.
    let arc = 0
    const count = 100_000
    for (let i = 0; i < count; i++) {
      const latitude = (i + 0.5) * rad(45) / count
      arc += rad(45) / count * 2 * Math.cos(latitude) * Math.sqrt(1 + 3 * Math.sin(latitude) ** 2)
    }
    const kilometres = arc * EARTH_RADIUS_M / 1e3
    expect(kilometres).toBeCloseTo(10918, 0)
    const speed = kinematics(proton.restMeV, proton.kineticMeV).beta * SPEED_OF_LIGHT / 1e3
    expect(speed).toBeCloseTo(43423, 0)
    expect(speed * Math.SQRT1_2 / 100).toBeCloseTo(307, 0)
    expect(kilometres / (speed * Math.SQRT1_2)).toBeCloseTo(0.36, 2)
    const radius = 2 * Math.cos(mirrorLatitude(rad(45))) ** 2
    expect(radius).toBeCloseTo(1.691, 3)
    expect((radius - 1) * EARTH_RADIUS_M / 1e3).toBeCloseTo(4405, 0)
    expect(2 * EARTH_RADIUS_M / 1e3).toBeCloseTo(12742, 0)
  })
  it('approximates the far loss cone by 1/(√2 L^1.5): 2.39° against 2.46° at L = 6.6', () => {
    expect(deg(Math.asin(1 / (Math.SQRT2 * 6.6 ** 1.5)))).toBeCloseTo(2.39, 2)
  })
  it('gives the drift integral, the 90° preset’s clocks and the 2020-field variants', () => {
    expect(bounceIntegrals(rad(45)).drift).toBeCloseTo(0.4034, 4)
    expect(hamlinBounce(rad(45))).toBeCloseTo(0.904, 3)
    const equatorial = periods(proton, 3, rad(90))
    expect(formatPeriod(equatorial.bounce)).toBe('1.30 s')
    expect(formatPeriod(equatorial.drift)).toBe('1.48 min')
    const ratio = EQUATORIAL_SURFACE_FIELD_T / EQUATORIAL_SURFACE_FIELD_2020_T
    const at45 = periods(proton, 2, rad(45))
    expect(at45.gyro * ratio * 1e3).toBeCloseTo(17.8, 1)
    expect(at45.drift / ratio).toBeCloseTo(140, 0)
    expect(formatPeriod(periods(electron, 4, rad(30)).gyro)).toBe('217 µs')
  })
  it('scatters the turning latitudes over several degrees at η = 0.12 and counts seven mirror passes in four bounces', () => {
    const wide = integrateOrbit({ shell: 2, pitch: rad(45), sign: 1, eta: 0.12 }).turningLatitudes.map(deg)
    expect(Math.max(...wide.map(value => Math.abs(value - 23.13)))).toBeGreaterThan(3)
    expect(integrateOrbit({ shell: 2, pitch: rad(45), sign: 1, eta: 0.05 }).turningLatitudes.length).toBe(7)
    expect(integrateOrbit({ shell: 2, pitch: rad(45), sign: 1, eta: 0.05 }).canonicalDrift * 1e6).toBeCloseTo(5.0, 1)
  })
})
