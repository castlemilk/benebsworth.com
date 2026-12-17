import { describe, expect, it } from 'vitest'
import {
  CORIOLIS_F0, DAY_SECONDS, DEG, EARTH_OMEGA, EARTH_RADIUS, FUNDAMENTAL_K0, LATITUDE_CIRCLE_RADIUS,
  LATITUDE_CIRCUMFERENCE, MEANDER_AMPLITUDE_M, PLANETARY_SPEED_SCALE, REFERENCE_LATITUDE, ROSSBY_BETA,
  VORTICITY_AMPLITUDE, groupSpeed, meridionalGroupSpeed, peakEastwardGroupMode, phaseSpeed, rossbyFrequency,
  rossbyState, simulateBarotropicChannel, stationaryWavenumber, stationaryWindSpeed, streamlineAt, zonalWavenumber,
} from './coriolis-rossby-waves'

const TAU = 2 * Math.PI

describe('mid-latitude beta-plane constants at 45° N', () => {
  it('matches Earth parameters and exact geometric identities', () => {
    expect(CORIOLIS_F0).toBeCloseTo(1.03126e-4, 9)
    expect(ROSSBY_BETA).toBeCloseTo(1.61868e-11, 16)
    expect(LATITUDE_CIRCUMFERENCE / 1000).toBeCloseTo(28305.6, 1)
    expect(FUNDAMENTAL_K0).toBeCloseTo(2.21977e-7, 12)
    expect(PLANETARY_SPEED_SCALE).toBeCloseTo(2 * EARTH_OMEGA * EARTH_RADIUS * Math.cos(REFERENCE_LATITUDE) ** 3, 9)
    expect(PLANETARY_SPEED_SCALE).toBeCloseTo(328.507, 3)
    // At 45° N, cos²(45°) = 1/2 so β / k₀ = 2Ω cos²(45°) = Ω exactly.
    expect(ROSSBY_BETA / FUNDAMENTAL_K0).toBeCloseTo(EARTH_OMEGA, 14)
    expect(MEANDER_AMPLITUDE_M / 1000).toBeCloseTo(889.56, 2)
    expect(VORTICITY_AMPLITUDE * 1e5).toBeCloseTo(1.44, 2)
    expect(VORTICITY_AMPLITUDE / CORIOLIS_F0).toBeCloseTo(0.140, 3)
  })
})

describe('barotropic Rossby dispersion, group velocity and stationary blocking', () => {
  it('keeps zonal phase speed strictly westward of the background wind everywhere', () => {
    for (const wind of [0, 5, 20, 50]) {
      for (const m of [2, 3, 4, 5, 6, 8]) {
        for (const meridional of [0, 0.5, 1, 2, 4]) {
          expect(phaseSpeed(wind, m, meridional)).toBeLessThan(wind)
          expect(rossbyFrequency(wind, m, meridional) / zonalWavenumber(m)).toBeCloseTo(phaseSpeed(wind, m, meridional), 12)
        }
      }
    }
  })

  it('matches central-difference derivatives ∂ω/∂k and ∂ω/∂l to 1e-8', () => {
    const h = 1e-5
    for (const wind of [0, 12, 20, 50]) {
      for (const m of [2, 3.5, 5, 7.5]) {
        for (const meridional of [0.5, 1, 2.5, 4]) {
          const dk = h * FUNDAMENTAL_K0
          const numericCgx = (rossbyFrequency(wind, m + h, meridional) - rossbyFrequency(wind, m - h, meridional)) / (2 * dk)
          const numericCgy = (rossbyFrequency(wind, m, meridional + h) - rossbyFrequency(wind, m, meridional - h)) / (2 * dk)
          expect(Math.abs(numericCgx - groupSpeed(wind, m, meridional))).toBeLessThan(1e-8)
          expect(Math.abs(numericCgy - meridionalGroupSpeed(m, meridional))).toBeLessThan(1e-8)
        }
      }
    }
  })

  it('reverses intrinsic energy propagation across k = l and peaks eastward at m = √3 (l / k₀)', () => {
    for (const meridional of [1, 2, 3, 4]) {
      const wind = 20
      // Long waves (k < l): intrinsic group velocity is westward.
      expect(groupSpeed(wind, 0.5 * meridional, meridional)).toBeLessThan(wind)
      // Isotropic wave (k = l): energy moves exactly with the background wind.
      expect(groupSpeed(wind, meridional, meridional)).toBeCloseTo(wind, 12)
      // Short waves (k > l): intrinsic group velocity is eastward.
      expect(groupSpeed(wind, 1.5 * meridional, meridional)).toBeGreaterThan(wind)
      // Peak eastward intrinsic group speed occurs at m = √3 γ with value β / (8 l²).
      const peak = peakEastwardGroupMode(meridional)
      expect(peak.m).toBeCloseTo(Math.sqrt(3) * meridional, 12)
      expect(groupSpeed(wind, peak.m, meridional) - wind).toBeCloseTo(peak.intrinsicGroupSpeed, 12)
      expect(groupSpeed(wind, peak.m - 0.05, meridional)).toBeLessThan(groupSpeed(wind, peak.m, meridional))
      expect(groupSpeed(wind, peak.m + 0.05, meridional)).toBeLessThan(groupSpeed(wind, peak.m, meridional))
    }
    // Unconfined limit l = 0: intrinsic group speed equals −(intrinsic phase speed) = +β/k².
    for (const m of [2, 3, 5, 8]) {
      const cx = phaseSpeed(20, m, 0)
      const cgx = groupSpeed(20, m, 0)
      expect(cgx - 20).toBeCloseTo(20 - cx, 12)
    }
    // Short-wave limit m → ∞: both speeds converge to the mean wind U.
    expect(phaseSpeed(20, 500, 1)).toBeCloseTo(20, 2)
    expect(groupSpeed(20, 500, 1)).toBeCloseTo(20, 2)
  })

  it('solves the exact stationary blocking wavenumber m_s and stall wind U_s', () => {
    for (const wind of [5, 12, 20, 25, 50]) {
      for (const meridional of [0, 1, 2, 3]) {
        const ms = stationaryWavenumber(wind, meridional)
        if (ms !== null) {
          expect(phaseSpeed(wind, ms, meridional)).toBeCloseTo(0, 12)
          expect(stationaryWindSpeed(ms, meridional)).toBeCloseTo(wind, 12)
        } else {
          expect(phaseSpeed(wind, 0.01, meridional)).toBeGreaterThan(0)
        }
      }
    }
    expect(stationaryWavenumber(0, 1)).toBeNull()
    expect(stationaryWavenumber(50, 4)).toBeNull()
  })

  it('reproduces every worked number quoted in the companion essay and presets', () => {
    // Default retrograde wave: U = 20 m/s, m = 3, l/k₀ = 1 at Day 1.50.
    const def = rossbyState({ wind: 20, wavenumber: 3, meridional: 1 }, 0.5)
    expect(def.wavelengthKm).toBeCloseTo(9435.2, 1)
    expect(def.phaseSpeed).toBeCloseTo(-12.85, 2)
    expect(def.groupSpeed).toBeCloseTo(46.28, 2)
    expect(def.stationaryWavenumber).toBeCloseTo(3.93, 2)
    expect(def.stationaryWind).toBeCloseTo(32.85, 2)
    expect(def.periodDays).toBeCloseTo(8.5, 1)
    expect(def.phaseShiftDeg).toBeCloseTo(-21.2, 1)
    expect(def.windShiftDeg).toBeCloseTo(33.0, 1)
    expect(def.groupShiftDeg).toBeCloseTo(76.3, 1)
    expect(def.meridionalWindMax).toBeCloseTo(19.46, 2)

    // End of first slider: U = 50 m/s turns westward wave into brisk eastward drift.
    const fast = rossbyState({ wind: 50, wavenumber: 3, meridional: 1 }, 0.5)
    expect(fast.phaseSpeed).toBeCloseTo(17.15, 2)
    expect(fast.groupSpeed).toBeCloseTo(76.28, 2)
    expect(fast.stationaryWavenumber).toBeCloseTo(2.36, 2)
    expect(fast.phaseShiftDeg).toBeCloseTo(28.3, 1)

    // Stationary blocking preset: U = 20 m/s, m = 4, l/k₀ = 1.
    const block = rossbyState({ wind: 20, wavenumber: 4, meridional: 1 }, 0.5)
    expect(block.wavelengthKm).toBeCloseTo(7076.4, 1)
    expect(block.phaseSpeed).toBeCloseTo(0.68, 2)
    expect(block.groupSpeed).toBeCloseTo(37.05, 2)
    expect(block.periodDays).toBeCloseTo(121.2, 1)
    expect(block.phaseShiftDeg).toBeCloseTo(1.1, 1)

    // Weaker jet wavenumber-5 blocking mentioned in essay: U = 12 m/s, m = 5, l/k₀ = 1.
    const block5 = rossbyState({ wind: 12, wavenumber: 5, meridional: 1 }, 0.5)
    expect(block5.stationaryWavenumber).toBeCloseTo(5.14, 2)
    expect(block5.phaseSpeed).toBeCloseTo(-0.63, 2)

    // Westward energy preset (k < l): U = 5 m/s, m = 2, l/k₀ = 3.
    const westEnergy = rossbyState({ wind: 5, wavenumber: 2, meridional: 3 }, 0.5)
    expect(westEnergy.phaseSpeed).toBeCloseTo(-20.27, 2)
    expect(westEnergy.groupSpeed).toBeCloseTo(-4.72, 2)
    expect(westEnergy.intrinsicGroupSpeed).toBeCloseTo(-9.72, 2)
    expect(westEnergy.stationaryWavenumber).toBeCloseTo(7.53, 2)
    expect(westEnergy.phaseShiftDeg).toBeCloseTo(-33.4, 1)
    expect(westEnergy.groupShiftDeg).toBeCloseTo(-7.8, 1)

    // Zero-wind limiting preset: U = 0 m/s, m = 3, l/k₀ = 1.
    const zeroWind = rossbyState({ wind: 0, wavenumber: 3, meridional: 1 }, 0.5)
    expect(zeroWind.phaseSpeed).toBeCloseTo(-32.85, 2)
    expect(zeroWind.groupSpeed).toBeCloseTo(26.28, 2)
    expect(zeroWind.stationaryWavenumber).toBeNull()
    expect(zeroWind.periodDays).toBeCloseTo(3.3, 1)
    expect(zeroWind.phaseShiftDeg).toBeCloseTo(-54.1, 1)
    expect(zeroWind.groupShiftDeg).toBeCloseTo(43.3, 1)
  })
})

describe('potential vorticity balance and vorticity-driven westward propagation', () => {
  it('conserves ζ + Δf = 0 identically and gives anticyclonic ridges, cyclonic troughs and northward flow west of each ridge', () => {
    const controls = { wind: 20, wavenumber: 3, meridional: 1 }
    const ridge = streamlineAt(controls, 0, 0)
    expect(ridge.eta).toBeCloseTo(MEANDER_AMPLITUDE_M, 6)
    expect(ridge.deltaF).toBeCloseTo(VORTICITY_AMPLITUDE, 14)
    expect(ridge.zeta).toBeCloseTo(-VORTICITY_AMPLITUDE, 14)
    expect(Math.abs(ridge.pvAnomaly)).toBeLessThan(1e-20)

    const trough = streamlineAt(controls, 0, Math.PI / controls.wavenumber)
    expect(trough.eta).toBeCloseTo(-MEANDER_AMPLITUDE_M, 6)
    expect(trough.deltaF).toBeCloseTo(-VORTICITY_AMPLITUDE, 14)
    expect(trough.zeta).toBeCloseTo(VORTICITY_AMPLITUDE, 14)
    expect(Math.abs(trough.pvAnomaly)).toBeLessThan(1e-20)

    // West of the ridge (θ = −π/2): cyclonic trough to the west and anticyclonic ridge to the east both push air north (v > 0).
    const westFlank = streamlineAt(controls, 0, -Math.PI / (2 * controls.wavenumber))
    expect(westFlank.meridionalVelocity).toBeGreaterThan(19)
    // East of the ridge (θ = +π/2): both push air south (v < 0).
    const eastFlank = streamlineAt(controls, 0, Math.PI / (2 * controls.wavenumber))
    expect(eastFlank.meridionalVelocity).toBeCloseTo(-westFlank.meridionalVelocity, 12)

    // Spherical curvature correction at 45° ± 8° is about 7% of the linear beta-plane estimate.
    expect(Math.abs(ridge.sphericalDeltaF - ridge.deltaF) / ridge.deltaF).toBeCloseTo(0.073, 2)
    expect(Math.abs(trough.sphericalDeltaF - trough.deltaF) / Math.abs(trough.deltaF)).toBeCloseTo(0.067, 2)
  })
})

describe('independent pseudospectral RK4 barotropic PV solver', () => {
  it('agrees with the analytical travelling wave and conserves PV, enstrophy and kinetic energy', () => {
    const n = 48
    const duration = 1.5 * DAY_SECONDS
    for (const controls of [
      { wind: 20, wavenumber: 3, meridional: 1 },
      { wind: 20, wavenumber: 4, meridional: 1 },
      { wind: 50, wavenumber: 3, meridional: 1 },
      { wind: 5, wavenumber: 2, meridional: 3 },
    ]) {
      const initialZeta = Array.from({ length: n }, (_, j) => -VORTICITY_AMPLITUDE * Math.cos((TAU * controls.wavenumber * j) / n))
      const t0 = simulateBarotropicChannel({
        wind: controls.wind,
        meridional: controls.meridional,
        initialZeta,
        durationSeconds: 0,
        steps: 0,
      })
      const t1 = simulateBarotropicChannel({
        wind: controls.wind,
        meridional: controls.meridional,
        initialZeta,
        durationSeconds: duration,
        steps: 180,
      })
      const omega = rossbyFrequency(controls.wind, controls.wavenumber, controls.meridional)
      let maxZetaError = 0
      let maxEtaError = 0
      for (let j = 0; j < n; j++) {
        const theta = (TAU * controls.wavenumber * j) / n - omega * duration
        const exactZeta = -VORTICITY_AMPLITUDE * Math.cos(theta)
        const exactEta = MEANDER_AMPLITUDE_M * Math.cos(theta)
        maxZetaError = Math.max(maxZetaError, Math.abs(t1.zeta[j] - exactZeta))
        maxEtaError = Math.max(maxEtaError, Math.abs(t1.eta[j] - exactEta))
      }
      expect(maxZetaError / VORTICITY_AMPLITUDE).toBeLessThan(1e-8)
      expect(maxEtaError / MEANDER_AMPLITUDE_M).toBeLessThan(1e-8)
      expect(t1.maxPvResidual / VORTICITY_AMPLITUDE).toBeLessThan(1e-12)
      expect(Math.abs(t1.enstrophy - t0.enstrophy) / t0.enstrophy).toBeLessThan(1e-9)
      expect(Math.abs(t1.kineticEnergy - t0.kineticEnergy) / t0.kineticEnergy).toBeLessThan(1e-9)
    }
  })

  it('propagates a localized wavepacket energy centroid at the analytical group velocity c_gx (both east and west)', () => {
    const n = 64
    const duration = 0.4 * DAY_SECONDS
    const makePacket = (carrierM: number, widthDeg: number) =>
      Array.from({ length: n }, (_, j) => {
        const lon = (TAU * j) / n
        const wrapped = lon > Math.PI ? lon - TAU : lon
        const env = Math.exp(-0.5 * (wrapped / (widthDeg * DEG)) ** 2)
        return -VORTICITY_AMPLITUDE * env * Math.cos(carrierM * wrapped)
      })

    // Case 1 (k > l): narrow-band wavepacket around m = 6 moves EAST at analytical c_gx = +28.40 m/s.
    const eastPacket = simulateBarotropicChannel({
      wind: 20,
      meridional: 1,
      initialZeta: makePacket(6, 52),
      durationSeconds: duration,
      steps: 120,
    })
    const expectedEastRad = (groupSpeed(20, 6, 1) * duration) / LATITUDE_CIRCLE_RADIUS
    expect(eastPacket.energyCentroidRad).toBeGreaterThan(0)
    expect(Math.abs(eastPacket.energyCentroidRad - expectedEastRad) / Math.abs(expectedEastRad)).toBeLessThan(0.05)

    // Case 2 (k < l): weak eastward wind U = 4 m/s with tight waveguide l/k₀ = 5, energy centroid moves WEST (c_gx < 0)!
    const westPacket = simulateBarotropicChannel({
      wind: 4,
      meridional: 5,
      initialZeta: makePacket(2, 48),
      durationSeconds: duration,
      steps: 120,
    })
    const expectedWestRad = (groupSpeed(4, 2, 5) * duration) / LATITUDE_CIRCLE_RADIUS
    expect(expectedWestRad).toBeLessThan(0)
    expect(westPacket.energyCentroidRad).toBeLessThan(0)
    expect(Math.abs(westPacket.energyCentroidRad - expectedWestRad) / Math.abs(expectedWestRad)).toBeLessThan(0.2)

    // Case 3 (U = 0, k > l): zero wind, yet energy centroid moves EAST while crests march WEST!
    // Build a localized packet whose kinetic-energy spectrum E_m ∝ |ζ̂_m|²/(k_m² + l²) is symmetric
    // about carrier m = 5 (a raw Gaussian in ζ weights lower-m modes via 1/(k² + l²) and shifts the
    // energy mean below m = 5).
    const makeEnergyPacket = (carrierM: number, spectralWidth: number, meridional: number) => {
      const l2 = (meridional * FUNDAMENTAL_K0) ** 2
      const normFactor = Math.sqrt((carrierM * FUNDAMENTAL_K0) ** 2 + l2)
      return Array.from({ length: n }, (_, j) => {
        const phi = (TAU * j) / n
        let sum = 0
        for (let m = 1; m < n / 2; m++) {
          const weight = Math.exp(-0.5 * ((m - carrierM) / spectralWidth) ** 2)
          if (weight < 1e-6) continue
          const scale = Math.sqrt((m * FUNDAMENTAL_K0) ** 2 + l2) / normFactor
          sum += weight * scale * Math.cos(m * phi)
        }
        return -VORTICITY_AMPLITUDE * sum
      })
    }
    const zeroWindPacket = simulateBarotropicChannel({
      wind: 0,
      meridional: 1,
      initialZeta: makeEnergyPacket(5, 0.85, 1),
      durationSeconds: duration,
      steps: 120,
    })
    const expectedZeroRad = (groupSpeed(0, 5, 1) * duration) / LATITUDE_CIRCLE_RADIUS
    expect(phaseSpeed(0, 5, 1)).toBeLessThan(0)
    expect(zeroWindPacket.energyCentroidRad).toBeGreaterThan(0)
    expect(Math.abs(zeroWindPacket.energyCentroidRad - expectedZeroRad) / Math.abs(expectedZeroRad)).toBeLessThan(0.05)

    // Case 4: exact two-mode beat envelopes (both eastward k > l and westward k < l) match (ω_{m+1} − ω_m) / k₀ to 4 decimals.
    const makeBeat = (m1: number, m2: number) =>
      Array.from({ length: n }, (_, j) => {
        const phi = (TAU * j) / n
        return -VORTICITY_AMPLITUDE * (Math.cos(m1 * phi) + Math.cos(m2 * phi))
      })
    const eastBeat = simulateBarotropicChannel({
      wind: 20,
      meridional: 1,
      initialZeta: makeBeat(4, 5),
      durationSeconds: duration,
      steps: 120,
    })
    expect(eastBeat.energyCentroidRad).toBeCloseTo((rossbyFrequency(20, 5, 1) - rossbyFrequency(20, 4, 1)) * duration, 4)

    const westBeat = simulateBarotropicChannel({
      wind: 5,
      meridional: 3,
      initialZeta: makeBeat(1, 2),
      durationSeconds: duration,
      steps: 120,
    })
    const expectedWestBeat = (rossbyFrequency(5, 2, 3) - rossbyFrequency(5, 1, 3)) * duration
    expect(expectedWestBeat).toBeLessThan(0)
    expect(westBeat.energyCentroidRad).toBeCloseTo(expectedWestBeat, 4)
  })
})

describe('cached frame state', () => {
  it('caches identical queries and updates when any control or fraction changes', () => {
    const a = rossbyState({ wind: 20, wavenumber: 3, meridional: 1 }, 0.5)
    expect(rossbyState({ wind: 20, wavenumber: 3, meridional: 1 }, 0.5)).toBe(a)
    expect(rossbyState({ wind: 50, wavenumber: 3, meridional: 1 }, 0.5)).not.toBe(a)
    expect(a.phaseCurve).toHaveLength(61)
    expect(a.groupCurve).toHaveLength(61)
  })
})
