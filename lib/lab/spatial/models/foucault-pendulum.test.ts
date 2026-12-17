import { describe, expect, it } from 'vitest'
import type { Vec3 } from '../types'
import {
  DEG,
  EARTH_OMEGA,
  LANDMARKS,
  PANTHEON_AMPLITUDE,
  PANTHEON_LENGTH,
  PEG_COUNT,
  SIDEREAL_DAY_HOURS,
  TAU,
  discreteParallelTransport,
  earthMetrics,
  foucaultSample,
  foucaultState,
  inertialAngularMomentum,
  integrateFoucaultRK4,
  mechanicalEnergy,
  sphereFrame,
  sweptPegs,
  transportedTangent,
} from './foucault-pendulum'

const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]
const norm = (a: Vec3) => Math.hypot(a[0], a[1], a[2])
const wrapPi = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle))

describe('Earth precession periods, rates and solid angles', () => {
  it('reproduces every worked landmark number quoted in the essay and plate', () => {
    expect(SIDEREAL_DAY_HOURS).toBeCloseTo(23.93447, 5)
    expect(EARTH_OMEGA).toBeCloseTo(7.292116e-5, 10)
    expect(LANDMARKS.map(item => item.id)).toEqual(['sydney', 'equator', 'paris', 'pole'])

    // Paris (48.85°N): clockwise, 31.786 h (rounds to 31.79 h), 11.326°/h, 271.08°/day, cap 1.5520 sr (88.92°).
    const paris = earthMetrics(48.85)
    expect(paris.sinLat).toBeCloseTo(0.752989, 6)
    expect(paris.periodHours).toBeCloseTo(31.7859, 4)
    expect(paris.periodHours.toFixed(2)).toBe('31.79')
    expect(paris.signedPeriodHours).toBeCloseTo(31.7859, 4)
    expect(paris.clockwiseRateDegPerHour).toBeCloseTo(11.3258, 4)
    expect(paris.azimuthRateDegPerHour).toBeCloseTo(-11.3258, 4)
    expect(paris.dailyTurnDeg).toBeCloseTo(-271.076, 3)
    expect(paris.northCapSolidAngle).toBeCloseTo(1.5520, 4)
    expect(paris.northCapDegrees).toBeCloseTo(88.924, 3)
    expect(paris.pantheonPeriodSec).toBeCloseTo(16.4232, 4)
    expect(paris.pantheonCuspMissMm).toBeCloseTo(0.431, 3)

    // Sydney (−33.87°): anticlockwise, −42.946 h (rounds to 42.95 h), −8.383°/h, +200.63°/day.
    const sydney = earthMetrics(-33.87)
    expect(sydney.sinLat).toBeCloseTo(-0.557310, 6)
    expect(sydney.periodHours).toBeCloseTo(42.9464, 4)
    expect(sydney.signedPeriodHours).toBeCloseTo(-42.9464, 4)
    expect(sydney.signedPeriodHours.toFixed(2)).toBe('-42.95')
    expect(sydney.clockwiseRateDegPerHour).toBeCloseTo(-8.3825, 4)
    expect(sydney.dailyTurnDeg).toBeCloseTo(200.632, 3)
    expect(sydney.northCapSolidAngle).toBeCloseTo(9.7849, 4)
    expect(sydney.southCapSolidAngle).toBeCloseTo(2.7815, 4)
    expect(sydney.northCapSolidAngle + sydney.southCapSolidAngle).toBeCloseTo(4 * Math.PI, 12)

    // North Pole (90°N): 23.9345 h (23.93 h), 15.041°/h, −360°/day, zero cap solid angle.
    const pole = earthMetrics(90)
    expect(pole.periodHours).toBeCloseTo(SIDEREAL_DAY_HOURS, 12)
    expect(pole.periodHours.toFixed(2)).toBe('23.93')
    expect(pole.clockwiseRateDegPerHour).toBeCloseTo(15.0411, 4)
    expect(pole.dailyTurnDeg).toBeCloseTo(-360, 12)
    expect(pole.northCapSolidAngle).toBeCloseTo(0, 12)

    // Equator (0°): unbounded period, 0°/h, hemisphere solid angle 2π sr.
    const equator = earthMetrics(0)
    expect(equator.periodHours).toBe(Infinity)
    expect(equator.clockwiseRateDegPerHour).toBe(0)
    expect(equator.dailyTurnDeg).toBeCloseTo(0, 12)
    expect(equator.northCapSolidAngle).toBeCloseTo(TAU, 12)

    // 30°N: exact half-sine limit, period = 2 sidereal days = 47.87 h, −180°/day, cap = π sr.
    const lat30 = earthMetrics(30)
    expect(lat30.periodHours).toBeCloseTo(2 * SIDEREAL_DAY_HOURS, 12)
    expect(lat30.dailyTurnDeg).toBeCloseTo(-180, 12)
    expect(lat30.northCapSolidAngle).toBeCloseTo(Math.PI, 12)
    expect(PANTHEON_LENGTH).toBe(67)
    expect(PANTHEON_AMPLITUDE).toBe(3)
  })
})

describe('exact complex Foucault ODE, RK4 agreement and conservation laws', () => {
  it('satisfies z″ + 2 i Ω_z z′ + ω₀² z = 0 by central finite differences', () => {
    const h = 1e-4
    for (const release of [0, 1] as const) {
      for (const [omegaZ, omega0] of [[0.14 * Math.sin(48.85 * DEG), 1], [-0.22 * Math.sin(33.87 * DEG), 1.3], [0.24, 1], [0, 1]]) {
        for (const t of [0.4, 2.3, 9.7, 21.5]) {
          const prev = foucaultSample(t - h, omegaZ, omega0, release, 1.5)
          const mid = foucaultSample(t, omegaZ, omega0, release, 1.5)
          const next = foucaultSample(t + h, omegaZ, omega0, release, 1.5)
          const numVx = (next.position[0] - prev.position[0]) / (2 * h)
          const numVy = (next.position[1] - prev.position[1]) / (2 * h)
          expect(Math.hypot(numVx - mid.velocity[0], numVy - mid.velocity[1])).toBeLessThan(1e-7)

          const ax = (next.position[0] - 2 * mid.position[0] + prev.position[0]) / (h * h)
          const ay = (next.position[1] - 2 * mid.position[1] + prev.position[1]) / (h * h)
          // Complex residual: (x'' − 2 Ω_z y' + ω₀² x) + i (y'' + 2 Ω_z x' + ω₀² y) = 0.
          const resX = ax - 2 * omegaZ * mid.velocity[1] + omega0 * omega0 * mid.position[0]
          const resY = ay + 2 * omegaZ * mid.velocity[0] + omega0 * omega0 * mid.position[1]
          expect(Math.hypot(resX, resY)).toBeLessThan(1e-5)
        }
      }
    }
  })

  it('matches an independent 4th-order Runge-Kutta integration to 1e-8 across both release modes', () => {
    for (const release of [0, 1] as const) {
      for (const latitude of [-90, -33.87, 0, 48.85, 90]) {
        const omegaZ = 0.14 * Math.sin(latitude * DEG)
        const tEnd = 25
        const analytical = foucaultSample(tEnd, omegaZ, 1, release, 1)
        const numerical = integrateFoucaultRK4(tEnd, 4000, omegaZ, 1, release, 1)
        expect(Math.hypot(analytical.position[0] - numerical.position[0], analytical.position[1] - numerical.position[1])).toBeLessThan(1e-8)
        expect(Math.hypot(analytical.velocity[0] - numerical.velocity[0], analytical.velocity[1] - numerical.velocity[1])).toBeLessThan(1e-8)
      }
    }
  })

  it('strictly conserves rotating-frame mechanical energy and inertial angular momentum', () => {
    const omega0 = 1.2, amplitude = 2.0
    for (const release of [0, 1] as const) {
      for (const omegaZ of [-0.21, 0, 0.105, 0.24]) {
        const initial = foucaultSample(0, omegaZ, omega0, release, amplitude)
        const e0 = mechanicalEnergy(initial.position, initial.velocity, omega0)
        const l0 = inertialAngularMomentum(initial.position, initial.velocity, omegaZ)
        const expectedL = release === 0 ? omegaZ * amplitude * amplitude : 0
        expect(l0).toBeCloseTo(expectedL, 12)

        for (let k = 1; k <= 40; k++) {
          const sample = foucaultSample(k * 1.13, omegaZ, omega0, release, amplitude)
          expect(mechanicalEnergy(sample.position, sample.velocity, omega0)).toBeCloseTo(e0, 12)
          expect(inertialAngularMomentum(sample.position, sample.velocity, omegaZ)).toBeCloseTo(expectedL, 12)
        }
      }
    }
  })

  it('distinguishes Rest-at-rim cusps (zero rim speed, nonzero centre miss) from Impulse-at-centre loops', () => {
    const omegaZ = 0.14 * Math.sin(48.85 * DEG)
    const omega = Math.hypot(1, omegaZ)
    const expectedRatio = Math.abs(omegaZ) / omega
    expect(expectedRatio).toBeCloseTo(0.104838, 6)

    // Mode 0 (Rest at rim): stops dead at |z| = 1 when ω τ = k π, misses centre by |Ω_z| / ω at (k + ½) π.
    for (const k of [0, 1, 2, 3]) {
      const cusp = foucaultSample((k * Math.PI) / omega, omegaZ, 1, 0, 1)
      expect(cusp.radius).toBeCloseTo(1, 12)
      expect(cusp.speed).toBeLessThan(1e-12)

      const pass = foucaultSample(((k + 0.5) * Math.PI) / omega, omegaZ, 1, 0, 1)
      expect(pass.radius).toBeCloseTo(expectedRatio, 12)
    }

    // Mode 1 (Impulse at centre): crosses exact origin at ω τ = k π, rounds outer rim with tangential speed |Ω_z| at (k + ½) π.
    for (const k of [0, 1, 2, 3]) {
      const origin = foucaultSample((k * Math.PI) / omega, omegaZ, 1, 1, 1)
      expect(origin.radius).toBeLessThan(1e-12)
      expect(origin.speed).toBeCloseTo(omega, 12)

      const tip = foucaultSample(((k + 0.5) * Math.PI) / omega, omegaZ, 1, 1, 1)
      expect(tip.radius).toBeCloseTo(1, 12)
      expect(tip.speed).toBeCloseTo(Math.abs(omegaZ), 12)
      // At the outer turning radius, velocity is purely tangential: r · v = 0.
      expect(Math.abs(tip.position[0] * tip.velocity[0] + tip.position[1] * tip.velocity[1])).toBeLessThan(1e-12)
    }
  })
})

describe('spherical parallel transport and Gauss-Bonnet holonomy', () => {
  it('constructs a right-handed orthonormal East-North-Up triad on S²', () => {
    for (const lat of [-80, -33.87, 0, 48.85, 85]) {
      for (const lon of [-2, -0.5, 0, 1.3, 3.8]) {
        const { radial, east, north } = sphereFrame(lat * DEG, lon)
        expect(norm(radial)).toBeCloseTo(1, 12)
        expect(norm(east)).toBeCloseTo(1, 12)
        expect(norm(north)).toBeCloseTo(1, 12)
        expect(Math.abs(dot(east, north))).toBeLessThan(1e-12)
        expect(Math.abs(dot(east, radial))).toBeLessThan(1e-12)
        expect(Math.abs(dot(north, radial))).toBeLessThan(1e-12)
        const c = cross(east, north)
        expect(norm([c[0] - radial[0], c[1] - radial[1], c[2] - radial[2]])).toBeLessThan(1e-12)
      }
    }
  })

  it('keeps the transported vector inertially fixed at the poles and tangent to the equator', () => {
    for (const delta of [0, 0.7, Math.PI / 2, 2.6, 5.1, TAU]) {
      const northPole = transportedTangent(Math.PI / 2, 0, delta)
      expect(norm([northPole[0], northPole[1], northPole[2] + 1])).toBeLessThan(1e-12)
      const southPole = transportedTangent(-Math.PI / 2, 0, delta)
      expect(norm([southPole[0], southPole[1], southPole[2] + 1])).toBeLessThan(1e-12)
      const eq = transportedTangent(0, 0, delta)
      const frame = sphereFrame(0, delta)
      expect(norm([eq[0] - frame.east[0], eq[1] - frame.east[1], eq[2] - frame.east[2]])).toBeLessThan(1e-12)
    }
  })

  it('matches independent discrete Levi-Civita parallel transport around every latitude ring to −2π sin λ ≡ Ω_cap (mod 2π)', () => {
    for (const lat of [-75, -33.87, 0, 30, 48.85, 75]) {
      const latRad = lat * DEG
      const discrete = discreteParallelTransport(latRad, 4000)
      const expected = wrapPi(-TAU * Math.sin(latRad))
      const fromSolidAngle = wrapPi(earthMetrics(lat).northCapSolidAngle)
      expect(Math.abs(wrapPi(discrete - expected))).toBeLessThan(1e-6)
      expect(Math.abs(wrapPi(discrete - fromSolidAngle))).toBeLessThan(1e-6)
    }
  })
})

describe('cached Lab state and peg sweep', () => {
  it('caches identical frame queries and sweeps pegs clockwise in Paris, anticlockwise in Sydney and not at the equator', () => {
    const parisHalf = foucaultState({ latitude: 48.85, release: 0, spin: 0.14 }, 0.5)
    expect(foucaultState({ latitude: 48.85, release: 0, spin: 0.14 }, 0.5)).toBe(parisHalf)
    expect(parisHalf.elapsedHours).toBeCloseTo(SIDEREAL_DAY_HOURS / 2, 10)
    expect(parisHalf.precessionDeg).toBeCloseTo(-135.538, 3)
    expect(parisHalf.centreMissFraction).toBeCloseTo(0.104838, 6)
    expect(parisHalf.rimSpeedFraction).toBe(0)
    expect(parisHalf.knockedPegs).toHaveLength(PEG_COUNT)
    // At −135.54° clockwise: 10 pegs per semicircle (20 total) are knocked, 4 remain upright.
    expect(parisHalf.knockedPegs.filter(Boolean)).toHaveLength(20)
    expect(parisHalf.knockedPegs[0]).toBe(true) // East
    expect(parisHalf.knockedPegs[1]).toBe(false) // 15° N of East, not yet reached clockwise
    expect(parisHalf.knockedPegs[23]).toBe(true) // 15° S of East, already knocked clockwise

    // Sydney at u = 0.5 turns +100.3° anticlockwise: knocks peg 1 (+15° N of East), leaves peg 23 (−15° S of East) standing.
    const sydneyHalf = foucaultState({ latitude: -33.87, release: 0, spin: 0.14 }, 0.5)
    expect(sydneyHalf.knockedPegs[1]).toBe(true)
    expect(sydneyHalf.knockedPegs[23]).toBe(false)
    expect(sydneyHalf.knockedPegs.filter(Boolean)).toHaveLength(14)

    // North Pole at u = 0.5 has swept −180°, knocking all 24 pegs.
    expect(sweptPegs(-Math.PI, 0.5).every(Boolean)).toBe(true)
    // Equator only knocks East (0) and West (12).
    const eqPegs = sweptPegs(0, 0.5)
    expect(eqPegs.filter(Boolean)).toHaveLength(2)
    expect(eqPegs[0]).toBe(true)
    expect(eqPegs[12]).toBe(true)
    // Release instant u = 0 knocks none.
    expect(sweptPegs(0, 0).some(Boolean)).toBe(false)
  })
})
