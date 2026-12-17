import { describe, expect, it } from 'vitest'
import {
  CIRCULAR_GLOBAL_MEAN,
  DEG,
  PRESENT_JUNE_65N,
  PRESENT_ORBIT,
  SOLAR_CONSTANT,
  TARGET_LATITUDE_DEG,
  TAU,
  TROPICAL_YEAR_DAYS,
  annualMeanByTimeQuadrature,
  annualMeanInsolation,
  bergerSyntheticOrbit,
  dailyInsolation,
  daylightHours,
  globalAnnualMean,
  integratedSummerEnergy,
  lambdaFromMeanAnomaly,
  meanAnomalyFromLambda,
  milankovitchSeries,
  nhSummerLengthDays,
  orbitalRadius,
  orbitalState,
  presentReferenceAnnual,
  solarDeclination,
  solveKepler,
  sunsetHourAngle,
  type OrbitalParams,
} from './milankovitch-insolation'

describe('exact Milankovitch daily-mean insolation equation', () => {
  it('matches direct hour-angle integration of instantaneous solar flux across latitudes and seasons', () => {
    const orbit: OrbitalParams = { obliquity: 23.44, eccentricity: 0.04, perihelion: 140 }
    const n = 4096
    for (const phiDeg of [-75, -30, 0, 45, 65, 82]) {
      const phi = phiDeg * DEG
      for (const lamDeg of [0, 45, 90, 210, 270]) {
        const lam = lamDeg * DEG
        const delta = solarDeclination(orbit.obliquity * DEG, lam)
        const r = orbitalRadius(orbit.eccentricity, lam, orbit.perihelion * DEG)
        let fluxSum = 0
        for (let i = 0; i < n; i++) {
          const hourAngle = -Math.PI + TAU * (i + 0.5) / n
          const cosZ = Math.sin(phi) * Math.sin(delta) + Math.cos(phi) * Math.cos(delta) * Math.cos(hourAngle)
          if (cosZ > 0) fluxSum += cosZ
        }
        const numeric = SOLAR_CONSTANT * (1 / (r * r)) * (fluxSum / n)
        expect(dailyInsolation(phiDeg, lamDeg, orbit)).toBeCloseTo(numeric, 4)
      }
    }
  })

  it('conserves instantaneous global-mean top-of-atmosphere flux (S₀ / 4)(a / r)² across the sphere', () => {
    const orbit: OrbitalParams = { obliquity: 24.5, eccentricity: 0.05, perihelion: 90 }
    const nLat = 2000
    for (const lamDeg of [0, 50, 90, 180, 270, 315]) {
      const r = orbitalRadius(orbit.eccentricity, lamDeg * DEG, orbit.perihelion * DEG)
      let areaIntegral = 0
      for (let i = 0; i < nLat; i++) {
        const phi = -Math.PI / 2 + Math.PI * (i + 0.5) / nLat
        areaIntegral += dailyInsolation(phi / DEG, lamDeg, orbit) * Math.cos(phi) * (Math.PI / nLat)
      }
      const globalMeanInstant = areaIntegral / 2
      expect(globalMeanInstant).toBeCloseTo((SOLAR_CONSTANT / 4) / (r * r), 4)
    }
  })

  it('reproduces equinox, polar day, polar night, and hemispheric reflection limits exactly', () => {
    // Equinox: δ = 0, 12 h daylight, Q(φ) = (S₀/π)(a/r)² cos φ.
    for (const phiDeg of [-65, 0, 30, 65]) {
      const r = orbitalRadius(PRESENT_ORBIT.eccentricity, 0, PRESENT_ORBIT.perihelion * DEG)
      expect(daylightHours(phiDeg, 0, PRESENT_ORBIT.obliquity)).toBeCloseTo(12, 12)
      expect(dailyInsolation(phiDeg, 0, PRESENT_ORBIT)).toBeCloseTo((SOLAR_CONSTANT / Math.PI) * Math.cos(phiDeg * DEG) / (r * r), 10)
    }
    // North Pole at June solstice: polar day (24 h), Q = S₀ (a/r)² sin ε.
    const rJun = orbitalRadius(PRESENT_ORBIT.eccentricity, Math.PI / 2, PRESENT_ORBIT.perihelion * DEG)
    expect(sunsetHourAngle(Math.PI / 2, PRESENT_ORBIT.obliquity * DEG)).toBeCloseTo(Math.PI, 12)
    expect(daylightHours(90, 90, PRESENT_ORBIT.obliquity)).toBeCloseTo(24, 12)
    expect(dailyInsolation(90, 90, PRESENT_ORBIT)).toBeCloseTo(SOLAR_CONSTANT * Math.sin(PRESENT_ORBIT.obliquity * DEG) / (rJun * rJun), 10)
    // Polar night at 70° N during December solstice (δ = -23.44°, φ - δ > 90°).
    expect(daylightHours(70, 270, PRESENT_ORBIT.obliquity)).toBe(0)
    expect(dailyInsolation(70, 270, PRESENT_ORBIT)).toBe(0)
    // Exact north-south reflection symmetry when shifting both λ_s and ϖ by 180°.
    const shifted: OrbitalParams = { obliquity: 23.44, eccentricity: 0.05, perihelion: 270 }
    const original: OrbitalParams = { obliquity: 23.44, eccentricity: 0.05, perihelion: 90 }
    expect(dailyInsolation(-65, 270, shifted)).toBeCloseTo(dailyInsolation(65, 90, original), 10)
  })
})

describe('Keplerian orbital mechanics and conservation theorems', () => {
  it('solves Kepler’s equation E − e sin E = M to machine precision and round-trips λ_s ↔ M', () => {
    for (const e of [0, 0.0167, 0.05, 0.06]) {
      for (let i = 0; i < 36; i++) {
        const m = TAU * i / 36
        const ecc = solveKepler(m, e)
        expect(Math.abs(ecc - e * Math.sin(ecc) - m)).toBeLessThan(1e-13)
        const lam = lambdaFromMeanAnomaly(m, e, 102.9 * DEG)
        const mBack = meanAnomalyFromLambda(lam, e, 102.9 * DEG)
        const diff = Math.min(Math.abs(mBack - m), TAU - Math.abs(mBack - m))
        expect(diff).toBeLessThan(1e-12)
      }
    }
  })

  it('proves global annual-mean insolation equals (S₀ / 4)(1 − e²)^(−1/2): +0.125% at e = 0.05', () => {
    expect(CIRCULAR_GLOBAL_MEAN).toBeCloseTo(340.25, 10)
    for (const e of [0, 0.0167, 0.05, 0.058]) {
      // Independent direct time-average of (S₀ / 4)(a / r(t))² via Kepler's equation.
      const n = 720
      let sum = 0
      for (let i = 0; i < n; i++) {
        const m = TAU * (i + 0.5) / n
        const lam = lambdaFromMeanAnomaly(m, e, 102.9 * DEG)
        const r = orbitalRadius(e, lam, 102.9 * DEG)
        sum += (SOLAR_CONSTANT / 4) / (r * r)
      }
      expect(sum / n).toBeCloseTo(globalAnnualMean(e), 10)
    }
    const at005 = globalAnnualMean(0.05)
    expect(at005).toBeCloseTo(340.6761, 4)
    expect(100 * (at005 / CIRCULAR_GLOBAL_MEAN - 1)).toBeCloseTo(0.1252, 4)
    expect(100 * (globalAnnualMean(0.058) / CIRCULAR_GLOBAL_MEAN - 1)).toBeCloseTo(0.1686, 4)
  })

  it('proves Kepler’s second law eliminates perihelion longitude ϖ from annual-mean and half-year insolation', () => {
    const aphelionSummer: OrbitalParams = { obliquity: 22.1, eccentricity: 0.05, perihelion: 90 }
    const perihelionSummer: OrbitalParams = { obliquity: 22.1, eccentricity: 0.05, perihelion: 270 }
    // Annual mean at 65° N is identical for opposite precessional phases and matches the λ_s formula.
    const meanAph = annualMeanByTimeQuadrature(TARGET_LATITUDE_DEG, aphelionSummer, 720)
    const meanPer = annualMeanByTimeQuadrature(TARGET_LATITUDE_DEG, perihelionSummer, 720)
    const meanAnalytic = annualMeanInsolation(TARGET_LATITUDE_DEG, aphelionSummer, 720)
    expect(meanAph).toBeCloseTo(meanPer, 10)
    expect(meanAph).toBeCloseTo(meanAnalytic, 10)
    // Astronomical summer half-year (λ_s ∈ [0°, 180°]) differs by 23.24 days, yet delivers the exact same total joules.
    const daysAph = nhSummerLengthDays(0.05, 90)
    const daysPer = nhSummerLengthDays(0.05, 270)
    expect(daysAph).toBeCloseTo(194.24, 2)
    expect(daysPer).toBeCloseTo(171.00, 2)
    expect(daysAph - daysPer).toBeCloseTo(23.24, 2)
    const halfYearJoules = (orbit: OrbitalParams) => {
      const n = 2000
      const dt = (TROPICAL_YEAR_DAYS * 86400) / n
      let total = 0
      for (let i = 0; i < n; i++) {
        const m = TAU * (i + 0.5) / n
        const lamDeg = lambdaFromMeanAnomaly(m, orbit.eccentricity, orbit.perihelion * DEG) / DEG
        if (lamDeg >= 0 && lamDeg < 180) total += dailyInsolation(TARGET_LATITUDE_DEG, lamDeg, orbit) * dt
      }
      return total / 1e9
    }
    expect(halfYearJoules(aphelionSummer)).toBeCloseTo(halfYearJoules(perihelionSummer), 2)
  })

  it('computes exact northern summer duration for circular, present-day, and eccentric orbits', () => {
    expect(nhSummerLengthDays(0, 102.9)).toBeCloseTo(TROPICAL_YEAR_DAYS / 2, 10)
    expect(nhSummerLengthDays(PRESENT_ORBIT.eccentricity, PRESENT_ORBIT.perihelion)).toBeCloseTo(186.41, 2)
    expect(nhSummerLengthDays(0.058, 90)).toBeCloseTo(196.10, 2)
    expect(nhSummerLengthDays(0.058, 270)).toBeCloseTo(169.14, 2)
  })
})

describe('worked numbers quoted in the essay and Lab', () => {
  it('matches present-day 65° N June solstice, December solstice, and obliquity sensitivity', () => {
    expect(PRESENT_JUNE_65N).toBeCloseTo(477.95, 2)
    expect(daylightHours(65, 90, PRESENT_ORBIT.obliquity)).toBeCloseTo(21.12, 2)
    expect(orbitalRadius(PRESENT_ORBIT.eccentricity, 90 * DEG, PRESENT_ORBIT.perihelion * DEG)).toBeCloseTo(1.0163, 4)
    expect(annualMeanInsolation(65, PRESENT_ORBIT)).toBeCloseTo(213.68, 2)
    // Present-day December solstice at 65° N (near perihelion, grazing 1.56° noon sun).
    expect(dailyInsolation(65, 270, PRESENT_ORBIT)).toBeCloseTo(3.06, 2)
    expect(daylightHours(65, 270, PRESENT_ORBIT.obliquity)).toBeCloseTo(2.88, 2)
    // Max obliquity slider (24.5°) boosts present-day June 65° N insolation by +17.85 W/m².
    const maxTilt = dailyInsolation(65, 90, { ...PRESENT_ORBIT, obliquity: 24.5 })
    expect(maxTilt).toBeCloseTo(495.80, 2)
    expect(maxTilt - PRESENT_JUNE_65N).toBeCloseTo(17.85, 2)
    expect(daylightHours(65, 90, 24.5)).toBeCloseTo(22.37, 2)
  })

  it('shows why a circular orbit (e = 0) still produces strong 41 kyr obliquity forcing at 65° N', () => {
    const circularLow: OrbitalParams = { obliquity: 22.1, eccentricity: 0, perihelion: 90 }
    const circularHigh: OrbitalParams = { obliquity: 24.5, eccentricity: 0, perihelion: 90 }
    const qLow = dailyInsolation(65, 90, circularLow)
    const qHigh = dailyInsolation(65, 90, circularHigh)
    expect(qLow).toBeCloseTo(471.54, 2)
    expect(qHigh).toBeCloseTo(512.06, 2)
    expect(qHigh - qLow).toBeCloseTo(40.51, 2)
    // Circular low-tilt June insolation is 6.4 W/m² colder than present day despite Earth being closer in June.
    expect(qLow - PRESENT_JUNE_65N).toBeCloseTo(-6.41, 2)
    // Annual mean at 65° N swings by +7.16 W/m² across obliquity at e = 0 (over 25× eccentricity's annual effect).
    const annLow = annualMeanInsolation(65, circularLow)
    const annHigh = annualMeanInsolation(65, circularHigh)
    expect(annLow).toBeCloseTo(209.83, 2)
    expect(annHigh).toBeCloseTo(216.99, 2)
    expect(annHigh - annLow).toBeCloseTo(7.16, 2)
    // Huybers integrated summer energy (> 275 W/m²) climbs decisively with obliquity even at e = 0:
    // +0.43 GJ/m² (4.76 to 5.19 GJ/m²), more than double full e = 0.05 precession at fixed tilt (4.93 to 5.11 GJ/m²).
    const isiLow = integratedSummerEnergy(65, circularLow)
    const isiHigh = integratedSummerEnergy(65, circularHigh)
    expect(isiLow).toBeCloseTo(4.76, 2)
    expect(isiHigh).toBeCloseTo(5.19, 2)
    expect(isiHigh - isiLow).toBeCloseTo(0.43, 2)
    const precAph = integratedSummerEnergy(65, { obliquity: 23.44, eccentricity: 0.05, perihelion: 90 })
    const precPer = integratedSummerEnergy(65, { obliquity: 23.44, eccentricity: 0.05, perihelion: 270 })
    expect(precAph).toBeCloseTo(4.93, 2)
    expect(precPer).toBeCloseTo(5.11, 2)
    expect(isiHigh - isiLow).toBeGreaterThan(2 * (precPer - precAph))
    expect(dailyInsolation(65, 90, { obliquity: 23.44, eccentricity: 0.05, perihelion: 90 })).toBeCloseTo(447.73, 2)
    expect(dailyInsolation(65, 90, { obliquity: 23.44, eccentricity: 0.05, perihelion: 270 })).toBeCloseTo(546.95, 2)
    // Precession longitude has zero effect when e = 0.
    expect(dailyInsolation(65, 90, { ...circularLow, perihelion: 270 })).toBeCloseTo(qLow, 12)
  })

  it('reproduces the > 125 W/m² 65° N June solstice swing across glacial and interglacial extremes', () => {
    const glacial005: OrbitalParams = { obliquity: 22.1, eccentricity: 0.05, perihelion: 90 }
    const interglacial005: OrbitalParams = { obliquity: 24.5, eccentricity: 0.05, perihelion: 270 }
    expect(dailyInsolation(65, 90, glacial005)).toBeCloseTo(427.70, 2)
    expect(dailyInsolation(65, 90, interglacial005)).toBeCloseTo(567.37, 2)
    expect(dailyInsolation(65, 90, interglacial005) - dailyInsolation(65, 90, glacial005)).toBeCloseTo(139.67, 2)
    // Quaternary maximum eccentricity e = 0.058 stretches the swing to 155.8 W/m².
    const glacial058 = dailyInsolation(65, 90, { obliquity: 22.1, eccentricity: 0.058, perihelion: 90 })
    const interglacial058 = dailyInsolation(65, 90, { obliquity: 24.5, eccentricity: 0.058, perihelion: 270 })
    expect(glacial058).toBeCloseTo(421.26, 2)
    expect(interglacial058).toBeCloseTo(577.05, 2)
    expect(interglacial058 - glacial058).toBeCloseTo(155.79, 2)
  })

  it('agrees with finite-difference partial derivatives of Q₆₅N(90°) with respect to ε and e', () => {
    // At λ_s = 90°, ϖ = 90° (aphelion), r/a = 1 + e, so ∂ln Q / ∂e = -2 / (1 + e).
    const base: OrbitalParams = { obliquity: 23.44, eccentricity: 0.03, perihelion: 90 }
    const h = 1e-6
    const qBase = dailyInsolation(65, 90, base)
    const dQde = (dailyInsolation(65, 90, { ...base, eccentricity: base.eccentricity + h })
      - dailyInsolation(65, 90, { ...base, eccentricity: base.eccentricity - h })) / (2 * h)
    expect(dQde / qBase).toBeCloseTo(-2 / (1 + base.eccentricity), 6)
    // Positive sensitivity to obliquity at 65° N June solstice (~16.8 W/m² per degree near present day).
    const hDeg = 1e-4
    const dQdEps = (dailyInsolation(65, 90, { ...PRESENT_ORBIT, obliquity: PRESENT_ORBIT.obliquity + hDeg })
      - dailyInsolation(65, 90, { ...PRESENT_ORBIT, obliquity: PRESENT_ORBIT.obliquity - hDeg })) / (2 * hDeg)
    expect(dQdEps).toBeGreaterThan(16)
    expect(dQdEps).toBeLessThan(18)
  })
})

describe('synthetic 200 kyr Berger-style cycle and frame caching', () => {
  it('anchors exactly to present day at t = 0 and keeps parameters in Quaternary bounds over 200 kyr', () => {
    const now = bergerSyntheticOrbit(0)
    expect(now.obliquity).toBeCloseTo(PRESENT_ORBIT.obliquity, 12)
    expect(now.eccentricity).toBeCloseTo(PRESENT_ORBIT.eccentricity, 12)
    expect(now.perihelion).toBeCloseTo(PRESENT_ORBIT.perihelion, 12)

    const series = milankovitchSeries()
    expect(series).toHaveLength(201)
    expect(series[0].tKyr).toBe(-200)
    expect(series[series.length - 1].tKyr).toBe(0)
    expect(series[series.length - 1].june65N).toBeCloseTo(PRESENT_JUNE_65N, 10)

    let minQ = Infinity, maxQ = -Infinity, minCirc = Infinity, maxCirc = -Infinity
    for (const point of series) {
      expect(point.orbit.eccentricity).toBeGreaterThan(0.005)
      expect(point.orbit.eccentricity).toBeLessThan(0.055)
      expect(point.orbit.obliquity).toBeGreaterThanOrEqual(22.1)
      expect(point.orbit.obliquity).toBeLessThanOrEqual(24.5)
      minQ = Math.min(minQ, point.june65N)
      maxQ = Math.max(maxQ, point.june65N)
      minCirc = Math.min(minCirc, point.circularJune65N)
      maxCirc = Math.max(maxCirc, point.circularJune65N)
    }
    expect(maxQ - minQ).toBeGreaterThan(115)
    expect(maxCirc - minCirc).toBeGreaterThan(35)
    expect(milankovitchSeries()).toBe(series)
    expect(presentReferenceAnnual()).toHaveLength(145)
  })

  it('caches frame state on its inputs and tracks seasonal timeline cleanly', () => {
    const june = orbitalState(PRESENT_ORBIT, 0.25)
    expect(orbitalState(PRESENT_ORBIT, 0.25)).toBe(june)
    expect(june.lambdaDeg).toBeCloseTo(90, 10)
    expect(june.june65N).toBeCloseTo(PRESENT_JUNE_65N, 10)
    expect(june.insolation65N).toBeCloseTo(PRESENT_JUNE_65N, 10)
    expect(june.juneDeltaVsPresent).toBeCloseTo(0, 10)
    expect(june.annualCurve).toHaveLength(145)
    const dec = orbitalState(PRESENT_ORBIT, 0.75)
    expect(dec).not.toBe(june)
    expect(dec.insolation65N).toBeLessThan(5)
    expect(dec.annualCurve).toBe(june.annualCurve)
  })
})
