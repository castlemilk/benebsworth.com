import { describe, expect, it } from 'vitest'
import {
  DEG, E_FOLD_FRACTION, MAX_DEPTH_RATIO, OMEGA, REVERSAL_FRACTION, RHO_WATER, WIND_STRESS,
  coriolisParameter, cumulativeTransport, depthAtFraction, ekmanScales, ekmanState,
  ekmanTransport, ekmanVelocity, energyBudget, numericalTransport, sampleColumn,
  type EkmanControls,
} from './ekman-spiral'

const MID_NORTH: EkmanControls = { latitude: 45, viscosity: 0.02, hemisphere: 1 }
const STORM_MIX: EkmanControls = { latitude: 45, viscosity: 0.10, hemisphere: 1 }
const SUBPOLAR: EkmanControls = { latitude: 70, viscosity: 0.02, hemisphere: 1 }
const PERU_SOUTH: EkmanControls = { latitude: 15, viscosity: 0.02, hemisphere: -1 }

describe('Ekman (1905) governing ODE and boundary conditions', () => {
  it('satisfies i*f*w = A_z * d^2w/dz^2 identically across depths, latitudes, viscosities and both hemispheres', () => {
    const cases: EkmanControls[] = [MID_NORTH, STORM_MIX, SUBPOLAR, PERU_SOUTH, { latitude: 10, viscosity: 0.005, hemisphere: -1 }]
    for (const c of cases) {
      const { f, dE, viscosity } = ekmanScales(c)
      const h = 1e-4 * dE
      for (const xi of [-0.05, -0.5, -1, -Math.PI / 2, -Math.PI, -3.5]) {
        const z = xi * dE
        const center = ekmanVelocity(c, z)
        const up = ekmanVelocity(c, z + h)
        const down = ekmanVelocity(c, z - h)
        const d2u = (up.u - 2 * center.u + down.u) / (h * h)
        const d2v = (up.v - 2 * center.v + down.v) / (h * h)
        // Real part: -f * v = A_z * d^2u/dz^2; Imaginary part: +f * u = A_z * d^2v/dz^2.
        const scale = Math.max(Math.abs(f * center.speed), 1e-12)
        expect(Math.abs(viscosity * d2u + f * center.v) / scale).toBeLessThan(1e-6)
        expect(Math.abs(viscosity * d2v - f * center.u) / scale).toBeLessThan(1e-6)
      }
    }
  })

  it('satisfies the surface wind-stress boundary condition rho_0 * A_z * dw/dz = (0, tau_y) at z = 0', () => {
    for (const c of [MID_NORTH, STORM_MIX, SUBPOLAR, PERU_SOUTH]) {
      const { dE, viscosity } = ekmanScales(c)
      const h = 1e-5 * dE
      // One-sided second-order accurate derivative at z = 0 into z <= 0:
      // f'(0) = (3 f(0) - 4 f(-h) + f(-2h)) / (2h)
      const p0 = ekmanVelocity(c, 0)
      const p1 = ekmanVelocity(c, -h)
      const p2 = ekmanVelocity(c, -2 * h)
      const dudz0 = (3 * p0.u - 4 * p1.u + p2.u) / (2 * h)
      const dvdz0 = (3 * p0.v - 4 * p1.v + p2.v) / (2 * h)
      expect(RHO_WATER * viscosity * dudz0).toBeCloseTo(0, 8)
      expect(RHO_WATER * viscosity * dvdz0).toBeCloseTo(WIND_STRESS, 8)
      expect(p0.tauX).toBeCloseTo(0, 12)
      expect(p0.tauY).toBeCloseTo(WIND_STRESS, 12)
    }
  })

  it('deflects surface currents 45 deg right (NE) in NH and 45 deg left (NW) in SH, turning opposite at z = -D_E', () => {
    for (const c of [MID_NORTH, STORM_MIX, SUBPOLAR, PERU_SOUTH]) {
      const { sign, DE, surfaceSpeed } = ekmanScales(c)
      const surf = ekmanVelocity(c, 0)
      expect(surf.u).toBeCloseTo(sign * surfaceSpeed * Math.SQRT1_2, 12)
      expect(surf.v).toBeCloseTo(surfaceSpeed * Math.SQRT1_2, 12)
      expect(surf.deflectionDeg).toBeCloseTo(sign * 45, 12)
      expect(Math.atan2(surf.u, surf.v) / DEG).toBeCloseTo(sign * 45, 12)

      const rev = ekmanVelocity(c, -DE)
      const expNegPi = Math.exp(-Math.PI)
      expect(expNegPi).toBeCloseTo(0.0432139, 6)
      expect(rev.speedRatio).toBeCloseTo(expNegPi, 12)
      expect(rev.u).toBeCloseTo(-surf.u * expNegPi, 12)
      expect(rev.v).toBeCloseTo(-surf.v * expNegPi, 12)
      expect(rev.deflectionDeg).toBeCloseTo(sign * 225, 12)

      // Quarter-turn depth z = -pi/4 * d_E points strictly zonal (east in NH, west in SH).
      const zonal = ekmanVelocity(c, -(Math.PI / 4) * ekmanScales(c).dE)
      expect(zonal.v).toBeCloseTo(0, 12)
      expect(zonal.u * sign).toBeGreaterThan(0)
      expect(zonal.deflectionDeg).toBeCloseTo(sign * 90, 12)
    }
  })

  it('maintains a constant 45-degree angle between turbulent shear stress and local velocity at every depth', () => {
    for (const c of [MID_NORTH, PERU_SOUTH]) {
      const { sign, dE } = ekmanScales(c)
      for (const xi of [0, -0.4, -1.2, -2.5, -3.5]) {
        const s = ekmanVelocity(c, xi * dE)
        const tauMag = Math.hypot(s.tauX, s.tauY)
        const dot = s.tauX * s.u + s.tauY * s.v
        const crossZ = s.u * s.tauY - s.v * s.tauX // positive when stress is anticlockwise from velocity
        expect(dot / (tauMag * s.speed)).toBeCloseTo(Math.SQRT1_2, 12)
        expect(crossZ / (tauMag * s.speed)).toBeCloseTo(sign * Math.SQRT1_2, 12)
      }
    }
  })
})

describe('Ekman transport invariance and energy conservation', () => {
  it('matches exact vertical integral M_E = tau_y / f against independent numerical quadrature, 90 deg off wind', () => {
    for (const c of [MID_NORTH, STORM_MIX, SUBPOLAR, PERU_SOUTH]) {
      const exact = ekmanTransport(c)
      const numeric = numericalTransport(c, 22, 2000)
      expect(exact.mx).toBeCloseTo(WIND_STRESS / coriolisParameter(c.latitude, c.hemisphere), 12)
      expect(exact.my).toBe(0)
      expect(numeric.mx).toBeCloseTo(exact.mx, 5)
      expect(Math.abs(numeric.my)).toBeLessThan(1e-5)
      expect(exact.angleDeg).toBe(c.hemisphere >= 0 ? 90 : -90)
    }
  })

  it('keeps net Ekman transport strictly independent of eddy viscosity A_z across a 20x range', () => {
    const baseline = ekmanTransport({ latitude: 45, viscosity: 0.02, hemisphere: 1 })
    for (const viscosity of [0.005, 0.01, 0.02, 0.05, 0.10]) {
      const t = ekmanTransport({ latitude: 45, viscosity, hemisphere: 1 })
      expect(t.mx).toBeCloseTo(baseline.mx, 12)
      expect(t.my).toBe(0)
      expect(t.ux).toBeCloseTo(baseline.ux, 12)
      const num = numericalTransport({ latitude: 45, viscosity, hemisphere: 1 }, 22, 2000)
      expect(num.mx).toBeCloseTo(baseline.mx, 5)
      expect(Math.abs(num.my)).toBeLessThan(1e-5)
    }
  })

  it('agrees between closed-form cumulative transport and direct quadrature, with zero along-wind net at z = -D_E', () => {
    const { dE, DE } = ekmanScales(MID_NORTH)
    const atReversal = cumulativeTransport(MID_NORTH, -DE)
    const full = ekmanTransport(MID_NORTH)
    // At z = -pi d_E, M_y returns to 0 while M_x overshoots by exp(-pi) = +4.321%.
    expect(atReversal.my).toBeCloseTo(0, 10)
    expect(atReversal.mx / full.mx).toBeCloseTo(1 + Math.exp(-Math.PI), 12)

    const partial = cumulativeTransport(MID_NORTH, -dE)
    const numPartial = numericalTransport(MID_NORTH, 1, 2000)
    expect(partial.mx).toBeCloseTo(numPartial.mx, 3)
    expect(partial.my).toBeCloseTo(numPartial.my, 3)
  })

  it('balances surface wind power input exactly against depth-integrated turbulent viscous dissipation', () => {
    for (const c of [MID_NORTH, STORM_MIX, SUBPOLAR, PERU_SOUTH]) {
      const { windPowerIn, viscousDissipation } = energyBudget(c, 12, 3000)
      expect(windPowerIn).toBeGreaterThan(0)
      expect(Math.abs(viscousDissipation - windPowerIn) / windPowerIn).toBeLessThan(1e-5)
    }
  })
})

describe('worked numbers quoted in the companion essay and readouts', () => {
  it('reproduces the default 45 deg N case (A_z = 0.02 m^2/s, tau_y = 0.10 N/m^2)', () => {
    const s = ekmanState(MID_NORTH, E_FOLD_FRACTION)
    expect(s.scales.f).toBeCloseTo(2 * OMEGA * Math.SQRT1_2, 12)
    expect(s.scales.f * 1e4).toBeCloseTo(1.0313, 4)
    expect(s.scales.dE).toBeCloseTo(19.69, 2)
    expect(s.scales.DE).toBeCloseTo(61.87, 2)
    expect(s.scales.surfaceSpeed * 100).toBeCloseTo(6.79, 2)
    expect(s.surface.u * 100).toBeCloseTo(4.80, 2)
    expect(s.surface.v * 100).toBeCloseTo(4.80, 2)
    expect(s.eFold.z).toBeCloseTo(-19.69, 2)
    expect(s.eFold.speed * 100).toBeCloseTo(2.50, 2)
    expect(s.eFold.speedRatio).toBeCloseTo(Math.exp(-1), 12)
    expect(s.eFold.deflectionDeg).toBeCloseTo(102.3, 1)
    expect(s.reversal.speed * 100).toBeCloseTo(0.294, 3)
    expect(s.reversal.speedRatio * 100).toBeCloseTo(4.32, 2)
    expect(s.transport.mx).toBeCloseTo(969.7, 1)
    expect(s.transport.ux).toBeCloseTo(0.946, 3)

    // Quarter-turn zonal depth, cumulative reversal overshoot, wind power input and inertial period.
    const zonal = ekmanVelocity(MID_NORTH, -(Math.PI / 4) * s.scales.dE)
    expect(zonal.z).toBeCloseTo(-15.47, 2)
    expect(zonal.speed * 100).toBeCloseTo(3.10, 2)
    expect(zonal.speedRatio * 100).toBeCloseTo(45.59, 2)
    expect(cumulativeTransport(MID_NORTH, -s.scales.DE).mx).toBeCloseTo(1011.6, 1)
    expect(energyBudget(MID_NORTH).windPowerIn * 1000).toBeCloseTo(4.80, 2)
    expect((2 * Math.PI) / s.scales.absF / 3600).toBeCloseTo(16.92, 2)
  })

  it('reproduces Storm mixing (5x viscosity), Subpolar shelf (70 deg N) and Peru upwelling (15 deg S)', () => {
    const storm = ekmanState(STORM_MIX, E_FOLD_FRACTION)
    expect(storm.scales.dE).toBeCloseTo(44.04, 2)
    expect(storm.scales.DE).toBeCloseTo(138.35, 2)
    expect(storm.scales.surfaceSpeed * 100).toBeCloseTo(3.04, 2)
    expect(storm.transport.mx).toBeCloseTo(969.7, 1)
    expect(energyBudget(STORM_MIX).windPowerIn * 1000).toBeCloseTo(2.15, 2)

    const polar = ekmanState(SUBPOLAR, E_FOLD_FRACTION)
    expect(polar.scales.dE).toBeCloseTo(17.08, 2)
    expect(polar.scales.DE).toBeCloseTo(53.67, 2)
    expect(polar.scales.surfaceSpeed * 100).toBeCloseTo(5.89, 2)
    expect(polar.transport.mx).toBeCloseTo(729.7, 1)
    expect(polar.transport.ux).toBeCloseTo(0.712, 3)

    const peru = ekmanState(PERU_SOUTH, E_FOLD_FRACTION)
    expect(peru.scales.f * 1e5).toBeCloseTo(-3.775, 3)
    expect(peru.scales.dE).toBeCloseTo(32.55, 2)
    expect(peru.scales.DE).toBeCloseTo(102.27, 2)
    expect(peru.scales.surfaceSpeed * 100).toBeCloseTo(11.23, 2)
    expect(peru.surface.deflectionDeg).toBeCloseTo(-45, 12)
    expect(peru.transport.mx).toBeCloseTo(-2649.2, 1)
    expect(peru.transport.ux).toBeCloseTo(-2.585, 3)
    expect(peru.transport.angleDeg).toBe(-90)
    // Offshore volume flux across a 25 km coastal strip gives ~1.03e-4 m/s (~8.9 m/day) upwelling.
    const upwellingSpeed = peru.transport.magnitudeVolume / 25000
    expect(upwellingSpeed * 1e4).toBeCloseTo(1.034, 3)
    expect(upwellingSpeed * 86400).toBeCloseTo(8.93, 2)
  })

  it('caches frame state and maps timeline fractions accurately to depth', () => {
    expect(depthAtFraction(MID_NORTH, 0)).toBeCloseTo(0, 12)
    expect(depthAtFraction(MID_NORTH, E_FOLD_FRACTION)).toBeCloseTo(-ekmanScales(MID_NORTH).dE, 12)
    expect(depthAtFraction(MID_NORTH, REVERSAL_FRACTION)).toBeCloseTo(-ekmanScales(MID_NORTH).DE, 12)
    expect(depthAtFraction(MID_NORTH, 1)).toBeCloseTo(-MAX_DEPTH_RATIO * ekmanScales(MID_NORTH).dE, 12)
    const a = ekmanState(MID_NORTH, E_FOLD_FRACTION)
    const b = ekmanState(MID_NORTH, E_FOLD_FRACTION)
    expect(a).toBe(b)
    expect(a.layers).toHaveLength(20)
    expect(sampleColumn(MID_NORTH, 20)[0].z).toBeCloseTo(0, 12)
    expect(sampleColumn(MID_NORTH, 20)[19].z).toBeCloseTo(-ekmanScales(MID_NORTH).maxDepth, 12)
  })
})
