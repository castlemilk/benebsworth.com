import { describe, expect, it } from 'vitest'
import type { Vec3 } from '../types'
import {
  ARCSEC_PER_RAD,
  CMB_TEMPERATURE_K,
  C_KM_S,
  DEG,
  EARTH_ORBITAL_SPEED_KM_S,
  PATCH_RADIUS_DEG,
  SOLAR_CMB_SPEED_KM_S,
  STANDARD_GRAVITY_M_S2,
  STAR_COUNT,
  SUN_EFFECTIVE_TEMPERATURE_K,
  VISIBLE_BAND_NM,
  abeamShiftArcsec,
  aberrateDirection,
  aberrationState,
  apparentAngle,
  apparentAngleSigned,
  boostAlongX,
  capSkyFraction,
  coneHalfAngle,
  conePowerShare,
  dipoleAmplitudeMicroK,
  directionAt,
  dopplerClass,
  dopplerContourApparentAngle,
  dopplerFromApparent,
  dopplerFromRest,
  energyDensityGain,
  headOnDoppler,
  lorentzFactor,
  noShiftApparentAngle,
  noShiftRestAngle,
  observerSkyAverage,
  patchImage,
  properTimeYears,
  rapidity,
  restAngle,
  shiftedTemperature,
  solidAngleRatio,
  speedAtFraction,
  starCensus,
  starField,
  wienPeakNm,
} from './relativistic-aberration'

const BETAS = [0, 0.001, 0.3, 0.6, 0.9, 0.99]
const ANGLES_DEG = [0, 1, 15, 45, 60, 89, 90, 91, 120, 150, 179, 180]
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]

describe('relativistic aberration: the brief numbers at β = 0.9', () => {
  it('gives γ, rapidity and the head-on Doppler factor in closed form', () => {
    expect(lorentzFactor(0.9)).toBeCloseTo(1 / Math.sqrt(0.19), 13)
    expect(lorentzFactor(0.9).toFixed(3)).toBe('2.294')
    expect(rapidity(0.9).toFixed(3)).toBe('1.472')
    // √((1 + β)/(1 − β)) = √19 = e^η = γ (1 + β).
    expect(headOnDoppler(0.9)).toBeCloseTo(Math.sqrt(19), 12)
    expect(headOnDoppler(0.9)).toBeCloseTo(Math.exp(rapidity(0.9)), 12)
    expect(headOnDoppler(0.9)).toBeCloseTo(lorentzFactor(0.9) * 1.9, 12)
    expect(headOnDoppler(0.9).toFixed(3)).toBe('4.359')
    expect((1 / headOnDoppler(0.9)).toFixed(3)).toBe('0.229')
  })

  it('squeezes the rest-frame forward hemisphere into a 25.84° cone that is 5% of the sky', () => {
    const cone = coneHalfAngle(0.9)
    expect(cone).toBeCloseTo(apparentAngle(Math.PI / 2, 0.9), 13)
    expect((cone / DEG).toFixed(2)).toBe('25.84')
    expect(capSkyFraction(cone)).toBeCloseTo(0.05, 14)
    for (const beta of BETAS) expect(capSkyFraction(coneHalfAngle(beta))).toBeCloseTo((1 - beta) / 2, 14)
  })

  it('finds the no-shift circle at θ′ = 51.19°, the supplement of its rest-frame angle 128.81°', () => {
    const apparent = noShiftApparentAngle(0.9)
    const rest = noShiftRestAngle(0.9)
    expect((apparent / DEG).toFixed(2)).toBe('51.19')
    expect((rest / DEG).toFixed(2)).toBe('128.81')
    for (const beta of BETAS.slice(1)) {
      const gamma = lorentzFactor(beta)
      // Three forms of the same cosine: (γ − 1)/(γβ), β/(1 + 1/γ), tanh(η/2).
      expect(Math.cos(noShiftApparentAngle(beta))).toBeCloseTo((gamma - 1) / (gamma * beta), 10)
      expect(Math.cos(noShiftApparentAngle(beta))).toBeCloseTo(Math.tanh(rapidity(beta) / 2), 12)
      expect(dopplerFromApparent(noShiftApparentAngle(beta), beta)).toBeCloseTo(1, 12)
      expect(dopplerFromRest(noShiftRestAngle(beta), beta)).toBeCloseTo(1, 12)
      expect(apparentAngle(noShiftRestAngle(beta), beta)).toBeCloseTo(noShiftApparentAngle(beta), 12)
      expect(dopplerContourApparentAngle(1, beta)).toBeCloseTo(noShiftApparentAngle(beta), 9)
    }
    expect(noShiftApparentAngle(0)).toBeCloseTo(Math.PI / 2, 14)
    // The no-shift circle at β is the cone edge at half the rapidity.
    expect(noShiftApparentAngle(0.9)).toBeCloseTo(coneHalfAngle(Math.tanh(rapidity(0.9) / 2)), 12)
    // Shares of the sky and of the stars on the blue side of it.
    expect((100 * capSkyFraction(apparent)).toFixed(2)).toBe('18.66')
    expect((100 * capSkyFraction(rest)).toFixed(2)).toBe('81.34')
  })
})

describe('relativistic aberration: three routes to the same map', () => {
  it('agrees between the atan2 form, the cosine form, the half-angle form and a four-vector boost', () => {
    for (const beta of BETAS) {
      for (const deg of ANGLES_DEG) {
        const theta = deg * DEG
        const thetaPrime = apparentAngle(theta, beta)
        const cosine = (Math.cos(theta) + beta) / (1 + beta * Math.cos(theta))
        expect(Math.cos(thetaPrime)).toBeCloseTo(cosine, 13)
        expect(apparentAngleSigned(theta, beta)).toBeCloseTo(thetaPrime, 12)
        expect(restAngle(thetaPrime, beta)).toBeCloseTo(theta, 10)
        for (const azimuth of [0, 1.1, 4]) {
          const boosted = aberrateDirection(directionAt(theta, azimuth), beta)
          const expected = directionAt(thetaPrime, azimuth)
          for (let axis = 0; axis < 3; axis++) expect(boosted.direction[axis]).toBeCloseTo(expected[axis], 12)
          expect(Math.hypot(...boosted.direction)).toBeCloseTo(1, 13)
          expect(boosted.doppler).toBeCloseTo(dopplerFromRest(theta, beta), 12)
          expect(boosted.doppler).toBeCloseTo(dopplerFromApparent(thetaPrime, beta), 10)
        }
      }
    }
  })

  it('agrees with two routes that never touch a wavevector: ray velocity addition and crest counting', () => {
    for (const beta of BETAS) {
      const gamma = 1 / Math.sqrt(1 - beta * beta)
      for (const deg of ANGLES_DEG) {
        const theta = deg * DEG
        // The ray from the star travels at u = −(cos θ, sin θ) in the star frame. Einstein's velocity
        // addition gives its velocity for the observer, and the star appears back along it.
        const ux = -Math.cos(theta)
        const uy = -Math.sin(theta)
        const seenX = (ux - beta) / (1 - beta * ux)
        const seenY = uy / (gamma * (1 - beta * ux))
        expect(Math.hypot(seenX, seenY)).toBeCloseTo(1, 13)
        expect(apparentAngle(theta, beta)).toBeCloseTo(Math.atan2(-seenY, -seenX), 12)
        // Crest counting: the wave phase is ω (t + n̂·x). Along the worldline x = β t it advances by
        // (1 + β cos θ) per unit of star-frame time, and the observer's clock shows only 1/γ of it.
        const phasePerStarSecond = 1 + beta * Math.cos(theta)
        expect(dopplerFromRest(theta, beta)).toBeCloseTo(phasePerStarSecond / (1 / gamma), 12)
      }
    }
    // Sign check against the physical statement: stars move toward the bow, and the bow is blue.
    expect(apparentAngle(60 * DEG, 0.5)).toBeLessThan(60 * DEG)
    expect(dopplerFromRest(0, 0.5)).toBeGreaterThan(1)
    expect(dopplerFromRest(Math.PI, 0.5)).toBeLessThan(1)
  })

  it('keeps a boosted photon null and leaves the transverse wavevector alone', () => {
    const photon = boostAlongX([1, -0.36, 0.48, -0.8], 0.9)
    expect(photon[0] ** 2 - photon[1] ** 2 - photon[2] ** 2 - photon[3] ** 2).toBeCloseTo(0, 12)
    expect(photon[2]).toBe(0.48)
    expect(photon[3]).toBe(-0.8)
  })

  it('is a zoom in the stereographic chart, so boosts compose by adding rapidity', () => {
    for (const beta of BETAS.slice(1)) {
      for (const deg of [10, 70, 130, 170]) {
        const ratio = Math.tan(apparentAngle(deg * DEG, beta) / 2) / Math.tan((deg * DEG) / 2)
        expect(ratio).toBeCloseTo(Math.exp(-rapidity(beta)), 12)
      }
    }
    const combined = (0.5 + 0.7) / (1 + 0.5 * 0.7)
    for (const deg of ANGLES_DEG) {
      const twice = apparentAngle(apparentAngle(deg * DEG, 0.5), 0.7)
      expect(twice).toBeCloseTo(apparentAngle(deg * DEG, combined), 12)
      const doppler = dopplerFromRest(deg * DEG, 0.5) * dopplerFromRest(apparentAngle(deg * DEG, 0.5), 0.7)
      expect(doppler).toBeCloseTo(dopplerFromRest(deg * DEG, combined), 12)
    }
  })

  it('reduces to θ′ = θ at rest and to the classical tilt β sin θ at small β', () => {
    for (const deg of ANGLES_DEG) {
      expect(apparentAngle(deg * DEG, 0)).toBeCloseTo(deg * DEG, 14)
      expect(dopplerFromRest(deg * DEG, 0)).toBe(1)
      const beta = 1e-4
      expect((deg * DEG - apparentAngle(deg * DEG, beta)) / beta).toBeCloseTo(Math.sin(deg * DEG), 3)
    }
    // Bradley's annual aberration: a star abeam of the Earth's orbital motion tilts by arcsin β.
    expect(EARTH_ORBITAL_SPEED_KM_S / C_KM_S).toBeCloseTo(9.9335e-5, 8)
    expect(abeamShiftArcsec(EARTH_ORBITAL_SPEED_KM_S)).toBeCloseTo((Math.PI / 2 - apparentAngle(Math.PI / 2, EARTH_ORBITAL_SPEED_KM_S / C_KM_S)) * ARCSEC_PER_RAD, 6)
    expect(abeamShiftArcsec(EARTH_ORBITAL_SPEED_KM_S).toFixed(2)).toBe('20.49')
  })
})

describe('relativistic aberration: the Doppler factor around the sky', () => {
  it('pins the transverse cases: D = γ for a star abeam in the star frame, 1/γ abeam in the observer frame', () => {
    for (const beta of BETAS) {
      const gamma = lorentzFactor(beta)
      expect(dopplerFromRest(Math.PI / 2, beta)).toBeCloseTo(gamma, 13)
      expect(dopplerFromApparent(Math.PI / 2, beta)).toBeCloseTo(1 / gamma, 13)
      expect(dopplerFromRest(0, beta)).toBeCloseTo(headOnDoppler(beta), 12)
      expect(dopplerFromRest(Math.PI, beta)).toBeCloseTo(1 / headOnDoppler(beta), 12)
    }
  })

  it('traces an ellipse with semi-axes γ and 1 and the observer at a focus', () => {
    for (const beta of BETAS) {
      const gamma = lorentzFactor(beta)
      for (let i = 0; i <= 72; i++) {
        const thetaPrime = (Math.PI * i) / 72
        const doppler = dopplerFromApparent(thetaPrime, beta)
        const x = doppler * Math.cos(thetaPrime)
        const y = doppler * Math.sin(thetaPrime)
        expect(((x - gamma * beta) / gamma) ** 2 + y ** 2).toBeCloseTo(1, 10)
      }
    }
  })

  it('is the unit photon circle stretched by γ: the rest angle is the eccentric anomaly', () => {
    for (const beta of BETAS) {
      const gamma = lorentzFactor(beta)
      for (const deg of ANGLES_DEG) {
        const theta = deg * DEG
        const thetaPrime = apparentAngle(theta, beta)
        const doppler = dopplerFromApparent(thetaPrime, beta)
        // Polar point (D, θ′) about the focus equals (γ (cos θ + β), sin θ).
        expect(doppler * Math.cos(thetaPrime)).toBeCloseTo(gamma * (Math.cos(theta) + beta), 9)
        expect(doppler * Math.sin(thetaPrime)).toBeCloseTo(Math.sin(theta), 9)
      }
      // The top of the ellipse is the image of θ = 90°: direction arccos β, distance γ.
      expect(dopplerFromApparent(coneHalfAngle(beta), beta)).toBeCloseTo(gamma, 11)
    }
  })

  it('locates the octave contours and classifies by octave', () => {
    // D₀ = 2 exactly at β = 0.6, so no direction is an octave up below that speed.
    expect(headOnDoppler(0.6)).toBeCloseTo(2, 14)
    expect(dopplerContourApparentAngle(2, 0.5)).toBeUndefined()
    expect(dopplerContourApparentAngle(0.5, 0.5)).toBeUndefined()
    expect(dopplerContourApparentAngle(2, 0)).toBeUndefined()
    const up = dopplerContourApparentAngle(2, 0.9)!
    const down = dopplerContourApparentAngle(0.5, 0.9)!
    expect(dopplerFromApparent(up, 0.9)).toBeCloseTo(2, 12)
    expect(dopplerFromApparent(down, 0.9)).toBeCloseTo(0.5, 12)
    expect((up / DEG).toFixed(2)).toBe('29.66')
    expect((down / DEG).toFixed(2)).toBe('81.81')
    expect((restAngle(up, 0.9) / DEG).toFixed(2)).toBe('98.19')
    expect((restAngle(down, 0.9) / DEG).toFixed(2)).toBe('150.34')
    expect([4, 2, 1.999, 1, 0.999, 0.5, 0.499, 0.1].map(dopplerClass)).toEqual([3, 3, 2, 2, 1, 1, 0, 0])
  })
})

describe('relativistic aberration: solid angle, flux and intensity', () => {
  it('matches dΩ′/dΩ = 1/D² against a finite difference of the boosted directions', () => {
    for (const beta of [0.3, 0.6, 0.9, 0.99]) {
      for (const deg of [20, 60, 90, 120, 160]) {
        const theta = deg * DEG
        const step = 1e-5
        const a = aberrateDirection(directionAt(theta - step), beta).direction[0]
        const b = aberrateDirection(directionAt(theta + step), beta).direction[0]
        const jacobian = (a - b) / (Math.cos(theta - step) - Math.cos(theta + step))
        expect(jacobian / solidAngleRatio(theta, beta)).toBeCloseTo(1, 7)
      }
    }
    expect(solidAngleRatio(Math.PI / 2, 0.9)).toBeCloseTo(0.19, 14)
    expect(solidAngleRatio(0, 0.9)).toBeCloseTo(1 / 19, 14)
    expect(solidAngleRatio(Math.PI, 0.9)).toBeCloseTo(19, 12)
  })

  it('conserves the star count and reproduces the stress-energy boost by quadrature', () => {
    for (const beta of [0, 0.3, 0.6, 0.9]) {
      const gamma = lorentzFactor(beta)
      const doppler = (thetaPrime: number) => dopplerFromApparent(thetaPrime, beta)
      // Stars per steradian rise by D², and the total over the sky is unchanged.
      expect(observerSkyAverage(t => doppler(t) ** 2)).toBeCloseTo(1, 7)
      // ⟨D⁴⟩ is T′⁰⁰/T⁰⁰ = γ²(1 + β²/3) and ⟨D⁴ cos θ′⟩ is the energy flux (4/3) γ² β.
      expect(observerSkyAverage(t => doppler(t) ** 4)).toBeCloseTo(energyDensityGain(beta), 6)
      expect(observerSkyAverage(t => doppler(t) ** 4 * Math.cos(t))).toBeCloseTo((4 / 3) * gamma * gamma * beta, 6)
      // Share of that power from inside the cone, integrating only over cos θ′ > β.
      const inside = observerSkyAverage(t => (Math.cos(t) > beta ? doppler(t) ** 4 : 0), 400000)
      expect(inside / energyDensityGain(beta)).toBeCloseTo(conePowerShare(beta), 4)
    }
    expect(energyDensityGain(0.9).toFixed(2)).toBe('6.68')
    expect((100 * conePowerShare(0.9)).toFixed(1)).toBe('85.4')
    expect(conePowerShare(0)).toBe(0.5)
    expect((headOnDoppler(0.9) ** 2).toFixed(2)).toBe('19.00')
    expect((headOnDoppler(0.9) ** 4).toFixed(0)).toBe('361')
    expect((headOnDoppler(0.9) ** 8).toFixed(0)).toBe('130321')
  })

  it('maps a 10° circle to an exact circle whose area follows the integral of 1/D²', () => {
    const rho = PATCH_RADIUS_DEG * DEG
    for (const beta of [0.6, 0.9, 0.99]) {
      for (const centreDeg of [0, 5, 60, 90, 150, 176, 180]) {
        const centre = centreDeg * DEG
        const patch = patchImage(centre, rho, beta)
        const imageCentre = directionAt(patch.centre)
        // Every boosted rim point sits at the same angular distance from the image centre.
        const axis = directionAt(centre)
        const u = directionAt(centre + Math.PI / 2)
        const v: Vec3 = [0, 0, 1]
        for (let i = 0; i < 24; i++) {
          const psi = (2 * Math.PI * i) / 24
          const rim = axis.map((value, k) =>
            Math.cos(rho) * value + Math.sin(rho) * (Math.cos(psi) * u[k] + Math.sin(psi) * v[k])) as Vec3
          const image = aberrateDirection(rim, beta).direction
          expect(dot(image, imageCentre)).toBeCloseTo(Math.cos(patch.radius), 12)
        }
        // Midpoint quadrature of dΩ/D² over the rest-frame cap.
        let sum = 0
        const steps = 160
        for (let i = 0; i < steps; i++) {
          const alpha = (rho * (i + 0.5)) / steps
          for (let j = 0; j < steps; j++) {
            const psi = (2 * Math.PI * (j + 0.5)) / steps
            const cosTheta = Math.cos(alpha) * axis[0] + Math.sin(alpha) * Math.cos(psi) * u[0]
            sum += Math.sin(alpha) / (lorentzFactor(beta) * (1 + beta * cosTheta)) ** 2
          }
        }
        const quadrature = (sum * (rho / steps) * ((2 * Math.PI) / steps)) / (2 * Math.PI * (1 - Math.cos(rho)))
        expect(patch.solidAngleRatio / quadrature).toBeCloseTo(1, 4)
      }
    }
    const patch = patchImage(Math.PI / 2, rho, 0.9)
    expect((patch.radius / DEG).toFixed(2)).toBe('4.40')
    expect(patch.solidAngleRatio.toFixed(3)).toBe('0.194')
    expect(solidAngleRatio(Math.PI / 2, 0.9).toFixed(3)).toBe('0.190')
    expect(patchImage(1, rho, 0).radius).toBeCloseTo(rho, 13)
  })

  it('keeps a blackbody Planckian with T′ = D T: the CMB dipole and a Sun-like star', () => {
    // First-order dipole β T₀ for the Solar System, against Planck 2018 (3362.08 ± 0.99 μK).
    const dipole = dipoleAmplitudeMicroK(SOLAR_CMB_SPEED_KM_S)
    expect(dipole.toFixed(1)).toBe('3362.1')
    expect(Math.abs(dipole - 3362.08)).toBeLessThan(0.99)
    const beta = SOLAR_CMB_SPEED_KM_S / C_KM_S
    expect(CMB_TEMPERATURE_K * (headOnDoppler(beta) - 1) * 1e6 - dipole).toBeCloseTo(0.5 * beta * dipole, 2)
    expect(shiftedTemperature(CMB_TEMPERATURE_K, headOnDoppler(0.9)).toFixed(2)).toBe('11.88')
    expect(shiftedTemperature(CMB_TEMPERATURE_K, 1 / headOnDoppler(0.9)).toFixed(3)).toBe('0.625')
    expect(shiftedTemperature(SUN_EFFECTIVE_TEMPERATURE_K, headOnDoppler(0.9)).toFixed(0)).toBe('25160')
    expect(shiftedTemperature(SUN_EFFECTIVE_TEMPERATURE_K, 1 / headOnDoppler(0.9)).toFixed(0)).toBe('1324')
    expect(wienPeakNm(SUN_EFFECTIVE_TEMPERATURE_K).toFixed(0)).toBe('502')
    expect(wienPeakNm(shiftedTemperature(SUN_EFFECTIVE_TEMPERATURE_K, headOnDoppler(0.9))).toFixed(0)).toBe('115')
    expect(wienPeakNm(shiftedTemperature(SUN_EFFECTIVE_TEMPERATURE_K, 1 / headOnDoppler(0.9))).toFixed(0)).toBe('2188')
  })
})

describe('relativistic aberration: marker stars, timeline and worked states', () => {
  it('lays out 144 unit stars with one equal-area stratum each about the motion axis', () => {
    const stars = starField()
    expect(stars).toHaveLength(STAR_COUNT)
    expect(starField()).toBe(stars)
    stars.forEach((star, i) => {
      expect(Math.hypot(...star)).toBeCloseTo(1, 13)
      expect(star[0]).toBeCloseTo(1 - (2 * i + 1) / STAR_COUNT, 13)
    })
    // Any cap about the axis holds its area share to within one star.
    for (const deg of [20, 51.19, 90, 128.81, 160]) {
      const count = stars.filter(star => star[0] > Math.cos(deg * DEG)).length
      expect(Math.abs(count - STAR_COUNT * capSkyFraction(deg * DEG))).toBeLessThanOrEqual(1)
    }
    const centroid = [0, 1, 2].map(axis => stars.reduce((sum, star) => sum + star[axis] / STAR_COUNT, 0))
    expect(Math.hypot(...centroid)).toBeLessThan(0.02)
  })

  it('counts the stars by Doppler class at the worked speeds', () => {
    expect(starCensus(0)).toEqual({ byClass: [0, 0, 144, 0], blueshifted: 0, inCone: 72 })
    expect(starCensus(0.6)).toEqual({ byClass: [0, 48, 96, 0], blueshifted: 96, inCone: 72 })
    expect(starCensus(0.9)).toEqual({ byClass: [9, 18, 35, 82], blueshifted: 117, inCone: 72 })
    expect(starCensus(0.99)).toEqual({ byClass: [4, 6, 10, 124], blueshifted: 134, inCone: 72 })
    // The star census tracks the continuum shares to within one star.
    expect(Math.abs(117 - STAR_COUNT * capSkyFraction(noShiftRestAngle(0.9)))).toBeLessThan(1)
    expect(Math.abs(82 - STAR_COUNT * capSkyFraction(restAngle(dopplerContourApparentAngle(2, 0.9)!, 0.9)))).toBeLessThan(1)
    // Flux-weighted star light inside the cone approaches the continuum power share.
    const weights = starField().map(star => ({ ahead: star[0] > 0, flux: aberrateDirection(star, 0.9).doppler ** 2 }))
    const total = weights.reduce((sum, item) => sum + item.flux, 0)
    const ahead = weights.filter(item => item.ahead).reduce((sum, item) => sum + item.flux, 0)
    expect(ahead / total).toBeCloseTo(conePowerShare(0.9), 4)
    expect(total / STAR_COUNT).toBeCloseTo(energyDensityGain(0.9), 3)
  })

  it('ramps the rapidity linearly up and back, returning β exactly at the midpoint', () => {
    expect(speedAtFraction(0.9, 0)).toBe(0)
    expect(speedAtFraction(0.9, 0.5)).toBe(0.9)
    expect(speedAtFraction(0.9, 1)).toBe(0)
    expect(speedAtFraction(0.9, -3)).toBe(0)
    expect(speedAtFraction(0.9, 0.25)).toBeCloseTo(Math.tanh(rapidity(0.9) / 2), 14)
    expect(speedAtFraction(0.9, 0.25).toFixed(3)).toBe('0.627')
    for (const f of [0.05, 0.2, 0.4]) {
      expect(speedAtFraction(0.9, f)).toBeCloseTo(speedAtFraction(0.9, 1 - f), 14)
      expect(rapidity(speedAtFraction(0.9, f))).toBeCloseTo(2 * f * rapidity(0.9), 12)
    }
  })

  it('pins every number the essay and the Lab guide quote', () => {
    const entry = aberrationState({ beta: 0.9, source: 90 }, 0.5)
    expect(entry.beta).toBe(0.9)
    expect((entry.coneHalfAngle / DEG).toFixed(2)).toBe('25.84')
    expect((100 * entry.coneSkyFraction).toFixed(2)).toBe('5.00')
    expect((entry.sourceApparent / DEG).toFixed(2)).toBe('25.84')
    expect(entry.sourceDoppler.toFixed(3)).toBe('2.294')
    expect((entry.sourceDoppler ** 2).toFixed(3)).toBe('5.263')
    expect((entry.sourceDoppler ** 4).toFixed(2)).toBe('27.70')
    expect(entry.census.inCone).toBe(72)
    expect(aberrationState({ beta: 0.9, source: 90 }, 0.5)).toBe(entry)

    // Grid circles every 15° at β = 0.9.
    const circles = [15, 30, 45, 60, 75, 90, 105, 120, 135, 150, 165].map(deg => (apparentAngle(deg * DEG, 0.9) / DEG).toFixed(2))
    expect(circles).toEqual(['3.46', '7.04', '10.86', '15.09', '19.97', '25.84', '33.29', '43.34', '57.96', '81.14', '120.30'])
    expect(dopplerFromRest(60 * DEG, 0.9).toFixed(3)).toBe('3.327')
    expect(dopplerFromRest(120 * DEG, 0.9).toFixed(3)).toBe('1.262')
    expect(dopplerFromRest(150 * DEG, 0.9).toFixed(3)).toBe('0.506')

    const half = aberrationState({ beta: 0.9, source: 90 }, 0.25)
    expect(half.beta.toFixed(3)).toBe('0.627')
    expect(half.gamma.toFixed(3)).toBe('1.283')
    expect((half.coneHalfAngle / DEG).toFixed(2)).toBe('51.19')
    expect(half.dopplerAhead.toFixed(3)).toBe('2.088')

    const octave = aberrationState({ beta: 0.6, source: 90 }, 0.5)
    expect(octave.gamma).toBeCloseTo(1.25, 14)
    expect((octave.coneHalfAngle / DEG).toFixed(2)).toBe('53.13')
    expect((100 * octave.coneSkyFraction).toFixed(2)).toBe('20.00')
    expect(octave.dopplerAhead.toFixed(3)).toBe('2.000')
    expect((octave.noShiftApparent / DEG).toFixed(2)).toBe('70.53')
    expect((100 * octave.conePowerShare).toFixed(1)).toBe('76.8')

    const fast = aberrationState({ beta: 0.99, source: 150 }, 0.5)
    expect(fast.gamma.toFixed(3)).toBe('7.089')
    expect((fast.coneHalfAngle / DEG).toFixed(2)).toBe('8.11')
    expect((100 * fast.coneSkyFraction).toFixed(2)).toBe('0.50')
    expect(fast.dopplerAhead.toFixed(3)).toBe('14.107')
    expect(fast.dopplerAstern.toFixed(3)).toBe('0.071')
    expect((fast.noShiftApparent / DEG).toFixed(2)).toBe('29.82')
    expect((fast.sourceApparent / DEG).toFixed(2)).toBe('29.64')
    expect(fast.sourceDoppler.toFixed(3)).toBe('1.011')
    expect((100 * fast.conePowerShare).toFixed(1)).toBe('87.3')

    // The observer's rear hemisphere holds only the stars with cos θ < −β: (1 − β)/2 of them.
    expect((restAngle(Math.PI / 2, 0.9) / DEG).toFixed(2)).toBe('154.16')
    expect(capSkyFraction(Math.PI - restAngle(Math.PI / 2, 0.9))).toBeCloseTo(0.05, 14)
    expect(starField().filter(star => aberrateDirection(star, 0.9).direction[0] < 0)).toHaveLength(7)
    expect(dopplerFromApparent(Math.PI / 2, 0.9).toFixed(3)).toBe('0.436')
    // Constant proper acceleration: τ = η c / a, and c/g is 0.969 Julian years.
    expect(STANDARD_GRAVITY_M_S2.toFixed(3)).toBe('9.807')
    expect(properTimeYears(1).toFixed(3)).toBe('0.969')
    expect(properTimeYears(rapidity(0.9)).toFixed(2)).toBe('1.43')
    // Small-patch radius 10°/D beside the exact image radius 4.40°.
    expect((10 / entry.sourceDoppler).toFixed(2)).toBe('4.36')
    // The visible band spans just under one octave.
    expect((VISIBLE_BAND_NM[1] / VISIBLE_BAND_NM[0]).toFixed(2)).toBe('1.97')
    expect((SOLAR_CMB_SPEED_KM_S / C_KM_S).toExponential(4)).toBe('1.2336e-3')

    const rest = aberrationState({ beta: 0.9, source: 90 }, 0)
    expect(rest.beta).toBe(0)
    expect(rest.coneHalfAngle).toBeCloseTo(Math.PI / 2, 14)
    expect(rest.sourceDoppler).toBe(1)
    expect(rest.patch.solidAngleRatio).toBeCloseTo(1, 12)
  })
})
