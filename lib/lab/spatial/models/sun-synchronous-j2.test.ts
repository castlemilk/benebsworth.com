import { describe, expect, it } from 'vitest'
import {
  BULGE_KM,
  CRITICAL_INCLINATION,
  DEG,
  DISPLAY_FLATTENING,
  FLATTENING,
  J2,
  MU_EARTH,
  R_EARTH,
  R_POLAR,
  START_ARG_PERIGEE,
  START_LOCAL_TIME_HOURS,
  SUN_RATE_DEG_PER_DAY,
  SUN_RATE_SIDEREAL_DEG_PER_DAY,
  TAU,
  TROPICAL_YEAR_DAYS,
  averagedJ2Potential,
  degPerDayToRadPerSec,
  elementsToState,
  frozenEccentricity,
  integrateSecularRates,
  j2Acceleration,
  j2Energy,
  j2FromFlattening,
  j2Strength,
  localTimeDriftMinPerDay,
  maxSunSynchronousRadius,
  nodeDirection,
  nodeRate,
  orbitNormal,
  orbitPosition,
  orbitShape,
  perigeeRate,
  precessionState,
  radPerSecToDegPerDay,
  rateCurve,
  specificAngularMomentum,
  stateToElements,
  sunPosition,
  sunSynchronousInclination,
  wrapPositive,
  wrapSigned,
  type Vec3,
} from './sun-synchronous-j2'

const degPerDay = radPerSecToDegPerDay
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const sunSyncDeg = (altitude: number, rate?: number) => {
  const inclination = sunSynchronousInclination(R_EARTH + altitude, 0, rate)
  if (inclination === null) throw new Error(`no sun-synchronous inclination at ${altitude} km`)
  return inclination / DEG
}

describe('constants and the shape of the Earth', () => {
  it('derives the polar radius, the bulge and the display exaggeration from WGS 84', () => {
    expect(R_POLAR).toBeCloseTo(6356.7523, 4)
    expect(BULGE_KM).toBeCloseTo(21.3847, 4)
    expect(FLATTENING).toBeCloseTo(0.0033528107, 10)
    expect(DISPLAY_FLATTENING).toBeCloseTo(40 * FLATTENING, 14)
    expect(DISPLAY_FLATTENING).toBeCloseTo(0.1341, 4)
  })

  it('turns one year into the rate the node has to match', () => {
    expect(SUN_RATE_DEG_PER_DAY).toBeCloseTo(0.98564733, 8)
    expect(SUN_RATE_DEG_PER_DAY * TROPICAL_YEAR_DAYS).toBeCloseTo(360, 10)
    expect(SUN_RATE_SIDEREAL_DEG_PER_DAY).toBeCloseTo(0.98560912, 8)
    expect(degPerDayToRadPerSec(SUN_RATE_DEG_PER_DAY)).toBeCloseTo(1.99106380e-7, 15)
    expect(degPerDay(degPerDayToRadPerSec(1.25))).toBeCloseTo(1.25, 12)
  })

  it('reproduces J₂ from the flattening and spin to first order', () => {
    const { m, j2 } = j2FromFlattening()
    expect(m).toBeCloseTo(0.00346139, 8)
    expect(j2).toBeCloseTo(1.08141e-3, 8)
    // The first-order hydrostatic relation lands within 0.12% of the measured harmonic.
    expect(Math.abs(j2 / J2 - 1)).toBeLessThan(0.0012)
    expect((1 - j2 / J2) * 100).toBeCloseTo(0.11, 2)
  })

  it('wraps angles into the stated intervals', () => {
    expect(wrapSigned(3 * Math.PI)).toBeCloseTo(Math.PI, 12)
    expect(wrapSigned(-Math.PI)).toBeCloseTo(Math.PI, 12)
    expect(wrapSigned(0.3 - 4 * TAU)).toBeCloseTo(0.3, 12)
    expect(wrapPositive(-0.25)).toBeCloseTo(TAU - 0.25, 12)
    expect(wrapPositive(TAU + 1)).toBeCloseTo(1, 12)
  })
})

describe('orbit size and the secular rate formulas', () => {
  it('builds a, p, n and the Kepler period from perigee altitude and eccentricity', () => {
    const leo = orbitShape(800, 0)
    expect(leo.a).toBeCloseTo(7178.137, 9)
    expect(leo.p).toBeCloseTo(leo.a, 9)
    expect(leo.meanMotion).toBeCloseTo(1.03812888e-3, 11)
    expect(leo.periodS / 60).toBeCloseTo(100.874, 3)
    expect(leo.meanMotion * leo.meanMotion * leo.a ** 3).toBeCloseTo(MU_EARTH, 6)

    const molniya = orbitShape(500, 0.741)
    expect(molniya.a).toBeCloseTo(26556.51, 2)
    expect(molniya.p).toBeCloseTo(11974.84, 2)
    expect(molniya.apogeeAltitude).toBeCloseTo(39856.75, 2)
    expect(molniya.periodS / 3600).toBeCloseTo(11.9637, 4)
    expect(molniya.perigeeRadius).toBeCloseTo(molniya.a * (1 - 0.741), 8)
    expect(molniya.apogeeRadius).toBeCloseTo(molniya.a * (1 + 0.741), 8)
  })

  it('gives dΩ/dt = −k cos i with the right sign, symmetry and scaling', () => {
    const { a } = orbitShape(800, 0)
    const k = j2Strength(a, 0)
    expect(k).toBeCloseTo(1.5 * J2 * (R_EARTH / a) ** 2 * Math.sqrt(MU_EARTH / a ** 3), 20)
    expect(degPerDay(k)).toBeCloseTo(6.58906, 5)
    // Prograde orbits regress westward, retrograde orbits advance eastward, polar orbits hold still.
    expect(nodeRate(a, 0, 30 * DEG)).toBeLessThan(0)
    expect(nodeRate(a, 0, 150 * DEG)).toBeGreaterThan(0)
    expect(Math.abs(nodeRate(a, 0, 90 * DEG))).toBeLessThan(1e-20)
    expect(nodeRate(a, 0, 0)).toBeCloseTo(-k, 20)
    expect(nodeRate(a, 0, 40 * DEG)).toBeCloseTo(-nodeRate(a, 0, 140 * DEG), 18)
    // k ∝ a^(−7/2) on circles and ∝ (1 − e²)^(−2) at fixed a; linear in J₂.
    expect(j2Strength(2 * a, 0) / k).toBeCloseTo(2 ** -3.5, 12)
    expect(j2Strength(a, 0.3) / k).toBeCloseTo((1 - 0.09) ** -2, 12)
    expect(j2Strength(a, 0, J2 / 10) / k).toBeCloseTo(0.1, 12)
  })

  it('gives dω/dt = (k/2)(5 cos²i − 1), zero at sin²i = 4/5', () => {
    const { a } = orbitShape(1000, 0.2)
    const k = j2Strength(a, 0.2)
    expect(perigeeRate(a, 0.2, 0)).toBeCloseTo(2 * k, 18)
    expect(perigeeRate(a, 0.2, 90 * DEG)).toBeCloseTo(-k / 2, 18)
    expect(CRITICAL_INCLINATION / DEG).toBeCloseTo(63.4349, 4)
    expect(180 - CRITICAL_INCLINATION / DEG).toBeCloseTo(116.5651, 4)
    expect(Math.sin(CRITICAL_INCLINATION) ** 2).toBeCloseTo(0.8, 14)
    expect(Math.abs(perigeeRate(a, 0.2, CRITICAL_INCLINATION)) / k).toBeLessThan(1e-14)
    expect(Math.abs(perigeeRate(a, 0.2, Math.PI - CRITICAL_INCLINATION)) / k).toBeLessThan(1e-14)
    expect(perigeeRate(a, 0.2, 60 * DEG)).toBeGreaterThan(0)
    expect(perigeeRate(a, 0.2, 70 * DEG)).toBeLessThan(0)
  })

  it('samples both rates across inclination for the plate', () => {
    const { a } = orbitShape(800, 0)
    const curve = rateCurve(a, 0, 91)
    const k = degPerDay(j2Strength(a, 0))
    expect(curve).toHaveLength(91)
    expect(curve[0]).toMatchObject({ inclinationDeg: 0 })
    expect(curve[0].nodeDegPerDay).toBeCloseTo(-k, 12)
    expect(curve[90].nodeDegPerDay).toBeCloseTo(k, 12)
    expect(curve[45].inclinationDeg).toBe(90)
    expect(curve[45].nodeDegPerDay).toBeCloseTo(0, 12)
    expect(curve[45].perigeeDegPerDay).toBeCloseTo(-k / 2, 12)
    for (const sample of curve) {
      expect(sample.nodeDegPerDay).toBeCloseTo(degPerDay(nodeRate(a, 0, sample.inclinationDeg * DEG)), 12)
      expect(sample.perigeeDegPerDay).toBeCloseTo(degPerDay(perigeeRate(a, 0, sample.inclinationDeg * DEG)), 12)
    }
  })
})

describe('the formulas follow from the averaged potential (independent derivations)', () => {
  /** Time average of the J₂ potential over one Kepler orbit, by quadrature in mean anomaly. */
  const averagedByQuadrature = (a: number, e: number, inclination: number, argPerigee: number, steps = 4096) => {
    let sum = 0
    for (let k = 0; k < steps; k++) {
      const M = (TAU * (k + 0.5)) / steps
      let E = M
      for (let iteration = 0; iteration < 40; iteration++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E))
      const nu = 2 * Math.atan2(Math.sqrt(1 + e) * Math.sin(E / 2), Math.sqrt(1 - e) * Math.cos(E / 2))
      const [x, y, z] = orbitPosition(a, e, inclination, 0.7, argPerigee, nu)
      const r = Math.hypot(x, y, z)
      sum += (MU_EARTH * J2 * R_EARTH * R_EARTH * (3 * (z / r) ** 2 - 1)) / (2 * r ** 3)
    }
    return sum / steps
  }

  it('matches the closed-form orbit average of the J₂ potential, for any perigee direction', () => {
    for (const [a, e, iDeg] of [[7178.137, 0, 98.6], [9222.67, 0.2, 50], [26556.51, 0.741, 63.4]]) {
      const closed = averagedJ2Potential(a, e, iDeg * DEG)
      for (const argPerigee of [0, 0.9, 2.4, 4.7]) {
        expect(averagedByQuadrature(a, e, iDeg * DEG, argPerigee) / closed).toBeCloseTo(1, 9)
      }
    }
  })

  it('recovers the node rate as a gyroscope: torque −∂⟨U⟩/∂i on angular momentum h sin i', () => {
    for (const [a, e, iDeg] of [[7178.137, 0, 98.6], [6798.137, 0, 51.6], [26556.51, 0.741, 63.4], [9222.67, 0.2, 130]]) {
      const inclination = iDeg * DEG
      const step = 1e-5
      const slope = (averagedJ2Potential(a, e, inclination + step) - averagedJ2Potential(a, e, inclination - step)) / (2 * step)
      const gyroscope = -slope / (specificAngularMomentum(a, e) * Math.sin(inclination))
      expect(gyroscope / nodeRate(a, e, inclination)).toBeCloseTo(1, 8)
    }
    // The torque on the default orbit is 1.9 × 10⁻⁴ of h n: a small, steady sideways push.
    const { a, meanMotion } = orbitShape(800, 0)
    const inclination = 98.6 * DEG
    const torque = 1.5 * (MU_EARTH * J2 * R_EARTH ** 2 / a ** 3) * Math.sin(inclination) * Math.cos(inclination)
    expect(Math.abs(torque) / (specificAngularMomentum(a, 0) * meanMotion)).toBeCloseTo(1.896e-4, 7)
  })

  it('recovers the perigee rate from Lagrange’s planetary equation with R = −⟨U⟩', () => {
    // ⟨U⟩ at fixed mean motion: differentiate with respect to e and i only.
    const disturbing = (a: number, e: number, inclination: number) => -averagedJ2Potential(a, e, inclination)
    for (const [a, e, iDeg] of [[9222.67, 0.2, 30], [9222.67, 0.2, 90], [26556.51, 0.741, 51.6], [8000, 0.05, 98.6]]) {
      const inclination = iDeg * DEG
      const n = Math.sqrt(MU_EARTH / a ** 3)
      const root = Math.sqrt(1 - e * e)
      const de = 1e-6
      const di = 1e-6
      const dRde = (disturbing(a, e + de, inclination) - disturbing(a, e - de, inclination)) / (2 * de)
      const dRdi = (disturbing(a, e, inclination + di) - disturbing(a, e, inclination - di)) / (2 * di)
      const lagrange = (root / (n * a * a * e)) * dRde - (Math.cos(inclination) / Math.sin(inclination) / (n * a * a * root)) * dRdi
      expect(lagrange / perigeeRate(a, e, inclination)).toBeCloseTo(1, 7)
    }
  })
})

describe('worked examples quoted in the essay and the Lab', () => {
  it('solves the sun-synchronous inclination at 800, 500 and 705 km', () => {
    const { a } = orbitShape(800, 0)
    const cosI = -degPerDayToRadPerSec(SUN_RATE_DEG_PER_DAY) / j2Strength(a, 0)
    expect((R_EARTH / a) ** 2).toBeCloseTo(0.789522, 6)
    expect(cosI).toBeCloseTo(-0.149589, 6)
    expect(sunSyncDeg(800)).toBeCloseTo(98.6031, 4)
    expect(sunSyncDeg(500)).toBeCloseTo(97.4018, 4)
    // Landsat 8 flies at 705 km and a published 98.2°.
    expect(sunSyncDeg(705)).toBeCloseTo(98.2084, 4)
    expect(sunSyncDeg(400)).toBeCloseTo(97.03, 2)
    // Plugging the solution back in returns the Sun's rate exactly.
    expect(degPerDay(nodeRate(a, 0, sunSyncDeg(800) * DEG))).toBeCloseTo(SUN_RATE_DEG_PER_DAY, 12)
    // Tropical or sidereal year: the answer moves by 0.0003°, well inside the model's accuracy.
    expect(sunSyncDeg(800, SUN_RATE_SIDEREAL_DEG_PER_DAY)).toBeCloseTo(98.6027, 4)
    expect(sunSyncDeg(800) - sunSyncDeg(800, SUN_RATE_SIDEREAL_DEG_PER_DAY)).toBeCloseTo(0.00034, 5)
  })

  it('finds the ceiling where the cosine runs out: 5,974 km', () => {
    const limit = maxSunSynchronousRadius()
    expect(limit).toBeCloseTo(12352.506, 3)
    expect(limit - R_EARTH).toBeCloseTo(5974.37, 2)
    expect((TAU / Math.sqrt(MU_EARTH / limit ** 3)) / 60).toBeCloseTo(227.7, 1)
    expect(degPerDay(j2Strength(limit, 0))).toBeCloseTo(SUN_RATE_DEG_PER_DAY, 10)
    expect(sunSynchronousInclination(limit - 0.01, 0)! / DEG).toBeGreaterThan(179.8)
    expect(sunSynchronousInclination(limit + 0.01, 0)).toBeNull()
    // Second method: bisect k(a) = Ω̇☉ instead of using the closed form.
    let lo = 7000
    let hi = 20000
    for (let k = 0; k < 80; k++) {
      const mid = 0.5 * (lo + hi)
      if (degPerDay(j2Strength(mid, 0)) > SUN_RATE_DEG_PER_DAY) lo = mid
      else hi = mid
    }
    expect(0.5 * (lo + hi)).toBeCloseTo(limit, 6)
    // The altitude slider tops out just past it.
    expect(sunSynchronousInclination(R_EARTH + 5970, 0)! / DEG).toBeCloseTo(177.15, 2)
    expect(sunSynchronousInclination(R_EARTH + 5975, 0)).toBeNull()
  })

  it('pins the default orbit at the slider value 98.6°', () => {
    const state = precessionState({ perigeeAltitude: 800, inclinationDeg: 98.6, eccentricity: 0 }, 0.125)
    expect(state.strengthDegPerDay).toBeCloseTo(6.5891, 4)
    expect(state.nodeRateDegPerDay).toBeCloseTo(0.98530, 5)
    expect(state.perigeeRateDegPerDay).toBeCloseTo(-2.9262, 4)
    expect(state.sunSynchronousInclinationDeg).toBeCloseTo(98.6031, 4)
    expect(state.localTimeDriftMinPerDay).toBeCloseTo(-0.0014, 4)
    expect(state.localTimeDriftMinPerYear).toBeCloseTo(-0.512, 3)
    expect(state.orbitsPerYear).toBeCloseTo(5213.94, 2)
    expect(state.day).toBeCloseTo(45.655, 3)
    expect(state.localTimeHours).toBeCloseTo(13.4989, 4)
  })

  it('pins the space-station, Molniya and polar presets', () => {
    const station = precessionState({ perigeeAltitude: 420, inclinationDeg: 51.6, eccentricity: 0 }, 0.125)
    expect(station.nodeRateDegPerDay).toBeCloseTo(-4.9510, 4)
    expect(station.relativeRateDegPerDay).toBeCloseTo(-5.9367, 4)
    expect(station.localTimeDriftMinPerDay).toBeCloseTo(-23.747, 3)
    expect(station.sunCycleDays).toBeCloseTo(60.64, 2)
    expect(station.shape.periodS / 60).toBeCloseTo(92.97, 2)
    expect(station.perigeeRateDegPerDay).toBeCloseTo(3.7029, 4)
    // The takeaway's coupling at 420 km, and the 18-hour slip of the crossing by day 46.
    expect(station.strengthDegPerDay).toBeCloseTo(7.9708, 4)
    expect(station.strengthDegPerDay * Math.cos(51.6 * DEG)).toBeCloseTo(-station.nodeRateDegPerDay, 12)
    expect((station.localTimeDriftMinPerDay * station.day) / 60).toBeCloseTo(-18.07, 2)
    // The brief's 400 km figure: five degrees a day.
    expect(degPerDay(nodeRate(R_EARTH + 400, 0, 51.6 * DEG))).toBeCloseTo(-5.0023, 4)

    const molniya = precessionState({ perigeeAltitude: 500, inclinationDeg: 63.4, eccentricity: 0.741 }, 0.25)
    expect(molniya.strengthDegPerDay).toBeCloseTo(0.3327, 4)
    expect(molniya.nodeRateDegPerDay).toBeCloseTo(-0.1490, 4)
    expect(molniya.nodeRateDegPerDay * TROPICAL_YEAR_DAYS).toBeCloseTo(-54.41, 2)
    expect(molniya.perigeeRateDegPerDay).toBeCloseTo(0.0004, 4)
    expect(molniya.perigeeRateDegPerDay * TROPICAL_YEAR_DAYS).toBeCloseTo(0.148, 3)
    expect(molniya.sunSynchronousInclinationDeg).toBeNull()
    expect(molniya.localTimeDriftMinPerDay).toBeCloseTo(-4.54, 2)
    // The same ellipse at the station's inclination loses its apogee latitude within a year.
    const tilted = degPerDay(perigeeRate(molniya.shape.a, 0.741, 51.6 * DEG))
    expect(tilted).toBeCloseTo(0.1546, 4)
    expect(tilted * TROPICAL_YEAR_DAYS).toBeCloseTo(56.45, 2)

    const polar = precessionState({ perigeeAltitude: 800, inclinationDeg: 90, eccentricity: 0 }, 0.25)
    expect(Math.abs(polar.nodeRateDegPerDay)).toBeLessThan(1e-12)
    expect(polar.localTimeDriftMinPerDay).toBeCloseTo(-3.9426, 4)
    expect(polar.sunCycleDays).toBeCloseTo(TROPICAL_YEAR_DAYS, 8)
    // Six hours of local time, 90° of Sun travel, takes a quarter of a year.
    expect(360 / Math.abs(polar.localTimeDriftMinPerDay)).toBeCloseTo(91.31, 2)
    expect(localTimeDriftMinPerDay(SUN_RATE_DEG_PER_DAY)).toBeCloseTo(0, 12)
  })

  it('sizes the sensitivities the essay quotes', () => {
    const yearlyDrift = (altitude: number, inclinationDeg: number) =>
      localTimeDriftMinPerDay(degPerDay(nodeRate(R_EARTH + altitude, 0, inclinationDeg * DEG))) * TROPICAL_YEAR_DAYS
    // Each orbit the plane turns 0.069°.
    const leo = orbitShape(800, 0)
    expect((degPerDay(nodeRate(leo.a, 0, 98.6 * DEG)) * leo.periodS) / 86400).toBeCloseTo(0.0690, 4)
    // One slider step of 0.1° in inclination is worth 16.6 minutes of node time a year.
    expect(yearlyDrift(800, 98.7) - yearlyDrift(800, 98.6)).toBeCloseTo(16.6, 1)
    expect(degPerDay(j2Strength(leo.a, 0)) * Math.sin(98.6 * DEG) * DEG).toBeCloseTo(0.1137, 4)
    // One kilometre of decay is worth 0.70 minutes a year.
    const exact = sunSyncDeg(800)
    expect(Math.abs(yearlyDrift(800, exact))).toBeLessThan(1e-6)
    expect(yearlyDrift(799, exact)).toBeCloseTo(0.70, 2)
    // Molniya at a quarter year: the node has regressed 13.6° while the perigee has moved 0.04°.
    const molniya = precessionState({ perigeeAltitude: 500, inclinationDeg: 63.4, eccentricity: 0.741 }, 0.25)
    expect(molniya.nodeTravel / DEG).toBeCloseTo(-13.60, 2)
    expect(molniya.perigeeTravel / DEG).toBeCloseTo(0.037, 3)
    expect(molniya.localTimeHours).toBeCloseTo(6.593, 3)
    // Entry frame: Sun and node have both turned 45° and stand 22.5° apart.
    const entry = precessionState({ perigeeAltitude: 800, inclinationDeg: 98.6, eccentricity: 0 }, 0.125)
    expect(entry.meanSun / DEG).toBeCloseTo(45, 10)
    expect(entry.nodeTravel / DEG).toBeCloseTo(44.98, 2)
    expect(entry.nodeFromSun / DEG).toBeCloseTo(22.48, 2)
    // Landsat 8's altitude gives a Kepler period just under 99 minutes.
    expect(orbitShape(705, 0).periodS / 60).toBeCloseTo(98.88, 2)
    // The polar radius is 0.335% shorter than the equatorial one.
    expect((BULGE_KM / R_EARTH) * 100).toBeCloseTo(0.335, 3)
  })

  it('sizes what the model leaves out', () => {
    // Frozen eccentricity set by J₃ for the default orbit.
    expect(frozenEccentricity(7178.137, 98.6 * DEG)).toBeCloseTo(0.00103, 5)
    // Relative size of the J₂ term at 800 km.
    expect(J2 * (R_EARTH / 7178.137) ** 2).toBeCloseTo(8.548e-4, 7)
  })
})

describe('the one-year timeline', () => {
  const controls = { perigeeAltitude: 800, inclinationDeg: 98.6, eccentricity: 0 }

  it('starts every orbit at 13:30 with apogee to the north and advances both angles linearly', () => {
    const start = precessionState(controls, 0)
    expect(start.day).toBe(0)
    expect(start.localTimeHours).toBeCloseTo(START_LOCAL_TIME_HOURS, 12)
    expect(start.node / DEG).toBeCloseTo(22.5, 10)
    expect(start.argPerigee).toBe(START_ARG_PERIGEE)
    expect(start.nodeFromSun0 / DEG).toBeCloseTo(22.5, 10)

    const later = precessionState(controls, 0.5)
    expect(later.day).toBeCloseTo(TROPICAL_YEAR_DAYS / 2, 10)
    expect(later.meanSun).toBeCloseTo(Math.PI, 12)
    expect(later.nodeTravel / DEG).toBeCloseTo(later.nodeRateDegPerDay * later.day, 10)
    expect(later.node).toBeCloseTo(later.node0 + later.nodeTravel, 12)
    expect(later.perigeeTravel / DEG).toBeCloseTo(later.perigeeRateDegPerDay * later.day, 10)
    expect(later.argPerigee).toBeCloseTo(START_ARG_PERIGEE + later.perigeeTravel, 12)
    // Mean Sun at α☉ = Ω puts the node at local noon; 15° east of it is one hour later.
    expect(later.localTimeHours).toBeCloseTo(12 + later.nodeFromSun / DEG / 15, 12)
    expect(precessionState(controls, 1).meanSun).toBeCloseTo(TAU, 12)
    expect(precessionState(controls, 1.4).fraction).toBe(1)
    expect(precessionState(controls, -0.2).fraction).toBe(0)
  })

  it('keeps the sun-synchronous node within a minute of 13:30 all year, and lets the others slide', () => {
    for (const fraction of [0, 0.125, 0.25, 0.5, 0.75, 1]) {
      const state = precessionState(controls, fraction)
      expect(Math.abs(state.localTimeHours - 13.5) * 60).toBeLessThan(0.52)
      expect(state.nodeFromSun / DEG).toBeCloseTo(22.5, 0)
    }
    const station = precessionState({ perigeeAltitude: 420, inclinationDeg: 51.6, eccentricity: 0 }, 0.125)
    expect(station.localTimeHours).toBeCloseTo(19.431, 3)
    const polar = precessionState({ perigeeAltitude: 800, inclinationDeg: 90, eccentricity: 0 }, 0.25)
    expect(polar.localTimeHours).toBeCloseTo(7.5, 10)
    expect(polar.node).toBeCloseTo(polar.node0, 12)
  })

  it('places the true Sun on the ecliptic and bounds the equation of time', () => {
    let max = -Infinity
    let min = Infinity
    let maxDeclination = 0
    let crossings = 0
    let previous = sunPosition(0).equationOfTimeMin
    for (let day = 0.25; day <= TROPICAL_YEAR_DAYS; day += 0.25) {
      const sun = sunPosition(day)
      max = Math.max(max, sun.equationOfTimeMin)
      min = Math.min(min, sun.equationOfTimeMin)
      maxDeclination = Math.max(maxDeclination, Math.abs(sun.declination / DEG))
      if (sun.equationOfTimeMin * previous < 0) crossings++
      previous = sun.equationOfTimeMin
      // Spherical triangle on the ecliptic: tan α = cos ε tan λ.
      expect(Math.tan(sun.rightAscension)).toBeCloseTo(Math.cos(23.4393 * DEG) * Math.tan(sun.trueLongitude), 6)
    }
    // Almanac extremes are about +16.4 min in early November and −14.2 min in mid February.
    expect(max).toBeCloseTo(16.42, 2)
    expect(min).toBeCloseTo(-14.25, 2)
    expect(crossings).toBe(4)
    expect(maxDeclination).toBeCloseTo(23.44, 2)
    expect(sunPosition(0).meanRightAscension).toBe(0)
    expect(sunPosition(TROPICAL_YEAR_DAYS / 4).meanRightAscension).toBeCloseTo(Math.PI / 2, 12)
  })
})

describe('orbit geometry in the inertial frame', () => {
  it('puts the ascending node on the equator, the normal perpendicular to the orbit and north up', () => {
    const a = 9000
    const e = 0.3
    const inclination = 98.6 * DEG
    const node = 0.8
    const argPerigee = 1.9
    const normal = orbitNormal(inclination, node)
    const nodeUnit = nodeDirection(node)
    expect(Math.hypot(...normal)).toBeCloseTo(1, 14)
    expect(dot(normal, nodeUnit)).toBeCloseTo(0, 14)
    expect(normal[2]).toBeCloseTo(Math.cos(inclination), 14)
    const atNode = orbitPosition(a, e, inclination, node, argPerigee, -argPerigee)
    const radius = Math.hypot(...atNode)
    expect(atNode[2]).toBeCloseTo(0, 9)
    expect(dot(atNode, nodeUnit) / radius).toBeCloseTo(1, 12)
    for (let k = 0; k < 24; k++) {
      const nu = (TAU * k) / 24
      const position = orbitPosition(a, e, inclination, node, argPerigee, nu)
      expect(dot(position, normal)).toBeCloseTo(0, 8)
      expect(Math.hypot(...position)).toBeCloseTo((a * (1 - e * e)) / (1 + e * Math.cos(nu)), 8)
      expect(position[2]).toBeCloseTo(Math.hypot(...position) * Math.sin(argPerigee + nu) * Math.sin(inclination), 8)
    }
    // Just past the ascending node the satellite is north of the equator.
    expect(orbitPosition(a, e, inclination, node, argPerigee, -argPerigee + 0.01)[2]).toBeGreaterThan(0)
    // The tip of the normal moves along the line of nodes: dĥ/dΩ = sin i n̂.
    const step = 1e-6
    const ahead = orbitNormal(inclination, node + step)
    const behind = orbitNormal(inclination, node - step)
    for (let axis = 0; axis < 3; axis++) {
      expect((ahead[axis] - behind[axis]) / (2 * step)).toBeCloseTo(Math.sin(inclination) * nodeUnit[axis], 8)
    }
  })

  it('round-trips elements through a state vector', () => {
    const state = elementsToState(9000, 0.3, 70 * DEG, 0.8, 1.9, 2.2)
    const elements = stateToElements(state)
    expect(elements.a).toBeCloseTo(9000, 7)
    expect(elements.e).toBeCloseTo(0.3, 12)
    expect(elements.inclination / DEG).toBeCloseTo(70, 10)
    expect(elements.node).toBeCloseTo(0.8, 12)
    expect(elements.argPerigee).toBeCloseTo(1.9, 11)
    const position = orbitPosition(9000, 0.3, 70 * DEG, 0.8, 1.9, 2.2)
    for (let axis = 0; axis < 3; axis++) expect(state.r[axis]).toBeCloseTo(position[axis], 8)
  })
})

describe('independent check by direct integration in the J₂ field', () => {
  it('uses an acceleration that is minus the gradient of the potential in the energy', () => {
    const r: Vec3 = [5200, -3100, 4300]
    const acceleration = j2Acceleration(r)
    const step = 1e-3
    const potential = (position: Vec3) => j2Energy({ r: position, v: [0, 0, 0] })
    for (let axis = 0; axis < 3; axis++) {
      const plus: Vec3 = [...r]
      const minus: Vec3 = [...r]
      plus[axis] += step
      minus[axis] -= step
      expect(-(potential(plus) - potential(minus)) / (2 * step)).toBeCloseTo(acceleration[axis], 9)
    }
    // With J₂ switched off it is Newton's inverse square.
    const kepler = j2Acceleration([7000, 0, 0], 0)
    expect(kepler[0]).toBeCloseTo(-MU_EARTH / 7000 ** 2, 12)
    // At equal radius the pull is stronger over the equator than over the pole.
    expect(Math.abs(j2Acceleration([7000, 0, 0])[0])).toBeGreaterThan(Math.abs(j2Acceleration([0, 0, 7000])[2]))
  })

  it('conserves energy and polar angular momentum and holds a Kepler orbit fixed without J₂', () => {
    const { a } = orbitShape(800, 0)
    const run = integrateSecularRates({ a, e: 0, inclination: 98.6031 * DEG }, { orbits: 8, stepsPerOrbit: 720 })
    expect(run.energyError).toBeLessThan(1e-9)
    expect(run.hzError).toBeLessThan(1e-9)
    const kepler = integrateSecularRates({ a: 9222.67, e: 0.2, inclination: 50 * DEG, argPerigee: 0.7 }, { orbits: 8, stepsPerOrbit: 720, j2: 0 })
    expect(Math.abs(degPerDay(kepler.nodeRate))).toBeLessThan(1e-7)
    expect(Math.abs(degPerDay(kepler.perigeeRate))).toBeLessThan(1e-5)
    expect(kepler.meanA).toBeCloseTo(9222.67, 5)
  })

  it('measures the sun-synchronous node rate: 0.08% from the formula in mean elements', () => {
    const { a } = orbitShape(800, 0)
    const inclination = sunSyncDeg(800) * DEG
    const run = integrateSecularRates({ a, e: 0, inclination }, { orbits: 16, stepsPerOrbit: 720 })
    const measured = degPerDay(run.nodeRate)
    // Fed the osculating starting elements, the formula is 0.43% low: the start is not the mean orbit.
    expect(measured).toBeCloseTo(0.98985, 4)
    expect((measured / SUN_RATE_DEG_PER_DAY - 1) * 100).toBeCloseTo(0.43, 2)
    // Fed the run's time-averaged elements, it agrees to 0.08%, about the size of J₂ itself.
    expect(run.meanA).toBeCloseTo(7169.15, 1)
    expect(a - run.meanA).toBeCloseTo(9.0, 1)
    // Independent check of that offset: first-order short-period theory for a circular orbit puts the
    // osculating a at the node above the mean a by (3/2) J₂ R² sin²i / a (Kozai 1959).
    const shortPeriod = (1.5 * J2 * R_EARTH ** 2 * Math.sin(inclination) ** 2) / a
    expect(shortPeriod).toBeCloseTo(8.997, 3)
    expect(Math.abs(a - run.meanA - shortPeriod)).toBeLessThan(0.1)
    // Restart the run with its mean a at the nominal 7,178 km: the measured rate is then the Sun's.
    const corrected = integrateSecularRates({ a: a + shortPeriod, e: 0, inclination }, { orbits: 16, stepsPerOrbit: 720 })
    expect(Math.abs(degPerDay(corrected.nodeRate) / SUN_RATE_DEG_PER_DAY - 1)).toBeLessThan(2e-4)
    const predicted = degPerDay(nodeRate(run.meanA, run.meanE, run.meanInclination))
    expect(Math.abs(measured / predicted - 1) * 100).toBeCloseTo(0.076, 2)
    // A finer step changes nothing at this precision: the residual is physics, not truncation.
    const fine = integrateSecularRates({ a, e: 0, inclination }, { orbits: 16, stepsPerOrbit: 1440 })
    expect(degPerDay(fine.nodeRate)).toBeCloseTo(measured, 6)
  })

  it('shows the formula is the exact first-order limit: a tenth of J₂ leaves a tenth of the mismatch', () => {
    for (const [altitude, iDeg] of [[800, 98.6031], [420, 51.6]]) {
      const { a } = orbitShape(altitude, 0)
      const mismatch = (scale: number) => {
        const run = integrateSecularRates({ a, e: 0, inclination: iDeg * DEG }, { orbits: 16, stepsPerOrbit: 720, j2: J2 * scale })
        return run.nodeRate / nodeRate(run.meanA, run.meanE, run.meanInclination, J2 * scale) - 1
      }
      const full = mismatch(1)
      const tenth = mismatch(0.1)
      expect(Math.abs(full)).toBeLessThan(1e-3)
      expect(tenth / full).toBeCloseTo(0.1, 2)
    }
  })

  it('measures the station regression, a still polar node and the perigee drift', () => {
    const station = orbitShape(420, 0)
    const stationRun = integrateSecularRates({ a: station.a, e: 0, inclination: 51.6 * DEG }, { orbits: 16, stepsPerOrbit: 720 })
    expect(degPerDay(stationRun.nodeRate)).toBeLessThan(-4.9)
    expect(Math.abs(stationRun.nodeRate / nodeRate(stationRun.meanA, stationRun.meanE, stationRun.meanInclination) - 1)).toBeLessThan(1e-3)
    expect(Number.isNaN(stationRun.perigeeRate)).toBe(true)

    const polar = integrateSecularRates({ a: 7178.137, e: 0, inclination: 90 * DEG }, { orbits: 16, stepsPerOrbit: 720 })
    expect(Math.abs(degPerDay(polar.nodeRate))).toBeLessThan(1e-9)

    const { a } = orbitShape(1000, 0.2)
    for (const iDeg of [30, 90]) {
      const run = integrateSecularRates({ a, e: 0.2, inclination: iDeg * DEG, argPerigee: 40 * DEG }, { orbits: 16, stepsPerOrbit: 720 })
      const predicted = perigeeRate(run.meanA, run.meanE, run.meanInclination)
      expect(Math.sign(run.perigeeRate)).toBe(iDeg === 30 ? 1 : -1)
      expect(Math.abs(run.perigeeRate / predicted - 1)).toBeLessThan(2.5e-3)
      expect(Math.abs(run.nodeRate / nodeRate(a, 0.2, iDeg * DEG) - 1) < 4e-3 || iDeg === 90).toBe(true)
    }
    // At the critical inclination the perigee all but stops: thousands of times slower than at 30°.
    const critical = integrateSecularRates({ a, e: 0.2, inclination: CRITICAL_INCLINATION, argPerigee: 40 * DEG }, { orbits: 16, stepsPerOrbit: 720 })
    const shallow = integrateSecularRates({ a, e: 0.2, inclination: 30 * DEG, argPerigee: 40 * DEG }, { orbits: 16, stepsPerOrbit: 720 })
    expect(degPerDay(shallow.perigeeRate)).toBeCloseTo(4.10, 2)
    expect(Math.abs(degPerDay(critical.perigeeRate))).toBeLessThan(0.002)
    expect(Math.abs(critical.perigeeRate / shallow.perigeeRate)).toBeLessThan(5e-4)
  })

  it('holds a Molniya perigee and regresses its node as predicted', () => {
    const { a } = orbitShape(500, 0.741)
    const run = integrateSecularRates(
      { a, e: 0.741, inclination: CRITICAL_INCLINATION, argPerigee: 270 * DEG },
      { orbits: 8, stepsPerOrbit: 6000 },
    )
    expect(run.energyError).toBeLessThan(1e-8)
    expect(degPerDay(run.nodeRate)).toBeCloseTo(-0.149, 3)
    expect(Math.abs(run.nodeRate / nodeRate(run.meanA, run.meanE, run.meanInclination) - 1)).toBeLessThan(1e-3)
    expect(Math.abs(degPerDay(run.perigeeRate))).toBeLessThan(0.0005)
  })
})
