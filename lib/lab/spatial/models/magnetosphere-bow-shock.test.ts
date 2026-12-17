import { describe, expect, it } from 'vitest'
import {
  B0_EQUATOR, GAMMA_PLASMA, IMAGE_COMPRESSION, MEAD_BEARD_COMPRESSION, MU_0, NEWTONIAN_K, R_GEO,
  bowShockRadius, bowShockStandoff, chapmanFerraroCurrentMAm, dipoleCuspLatitudeDeg, dipoleField,
  dynamicPressurePa, fastMagnetosonicMach, formatLocalTime, geoCrossingSpeedKms, geoExposureArc,
  geoSatelliteState, geoThresholdPressurePa, magneticPressurePa, magnetopauseStandoff,
  magnetosphereField, magnetosphereState, sampleStreamline, shueEmpiricalStandoff1998,
  shueFlaringAlpha, shueNoseCurvature, shueRadius, solarWindStreamline, solveStandoffBisection,
  subsolarFieldNT, surfaceCompressionNT, traceFieldLine,
} from './magnetosphere-bow-shock'

describe('Chapman-Ferraro pressure balance and scaling laws', () => {
  it('places geosynchronous orbit at 6.61 R_E and matches independent bisection to 1e-11', () => {
    expect(R_GEO).toBeCloseTo(6.6107, 4)
    expect(R_GEO.toFixed(2)).toBe('6.61')
    for (const [n, v] of [[2, 300], [5, 400], [6, 450], [15, 750], [40, 1200], [60, 1400]]) {
      const analytic = magnetopauseStandoff(n, v)
      const numeric = solveStandoffBisection(n, v)
      expect(Math.abs(analytic - numeric)).toBeLessThan(1e-11)
      expect(magneticPressurePa(analytic)).toBeCloseTo(dynamicPressurePa(n, v), 18)
    }
  })

  it('obeys the exact sixth-root power law in dynamic pressure and cube-root law in speed', () => {
    const n0 = 6
    const v0 = 450
    const eps = 1e-4
    // ∂(ln r_mp) / ∂(ln v_sw) = −1/3
    const dLnR_dLnV =
      (Math.log(magnetopauseStandoff(n0, v0 * (1 + eps))) - Math.log(magnetopauseStandoff(n0, v0 * (1 - eps)))) /
      (Math.log(1 + eps) - Math.log(1 - eps))
    expect(dLnR_dLnV).toBeCloseTo(-1 / 3, 7)
    // ∂(ln r_mp) / ∂(ln n_p) = −1/6
    const dLnR_dLnN =
      (Math.log(magnetopauseStandoff(n0 * (1 + eps), v0)) - Math.log(magnetopauseStandoff(n0 * (1 - eps), v0))) /
      (Math.log(1 + eps) - Math.log(1 - eps))
    expect(dLnR_dLnN).toBeCloseTo(-1 / 6, 7)
    // Multiplying P_dyn by 64 halves r_mp exactly.
    expect(magnetopauseStandoff(n0 * 64, v0)).toBeCloseTo(magnetopauseStandoff(n0, v0) / 2, 12)
  })

  it('reproduces every worked number quoted in the companion essay', () => {
    // Textbook quiet solar wind: n = 5 cm⁻³, v = 400 km/s
    const quiet = magnetosphereState({ v_sw: 400, n_p: 5, bz: 0 }, 0.5)
    expect(quiet.pDynNpa).toBeCloseTo(1.338, 3)
    const pB0 = ((IMAGE_COMPRESSION * B0_EQUATOR) ** 2) / (2 * MU_0)
    expect(pB0 / quiet.pDynPa).toBeCloseTo(1.158e6, -3)
    expect(quiet.rMp).toBeCloseTo(10.25, 2)
    expect(quiet.bMpNt).toBeCloseTo(58.0, 1)
    expect(quiet.kCfMAm).toBeCloseTo(46.1, 1)
    expect(quiet.bowShock.rBs).toBeCloseTo(13.53, 2)

    // Default Lab quiet sun: n = 6 cm⁻³, v = 450 km/s, Bz = 0
    const entry = magnetosphereState({ v_sw: 450, n_p: 6, bz: 0 }, 0.5)
    expect(entry.pDynNpa).toBeCloseTo(2.03, 2)
    expect(entry.rMp).toBeCloseTo(9.56, 2)
    expect(entry.bowShock.rBs).toBeCloseTo(12.53, 2)
    expect(entry.bMpNt).toBeCloseTo(71.5, 1)
    expect(entry.alpha).toBeCloseTo(0.590, 3)
    expect(entry.rTerminator).toBeCloseTo(14.39, 2)
    expect(entry.satellite.clearanceRe).toBeCloseTo(2.95, 2)

    // Geosynchronous orbit crossing thresholds
    expect(geoThresholdPressurePa() * 1e9).toBeCloseTo(18.56, 2)
    expect(geoCrossingSpeedKms(6)).toBeCloseTo(1360.0, 0)
    expect(geoCrossingSpeedKms(5)).toBeCloseTo(1489.8, 0)
    expect(geoCrossingSpeedKms(40)).toBeCloseTo(526.7, 0)

    // Fast quiet wind at slider max (v = 1400 km/s, n = 6 cm⁻³) crosses inside GEO
    const fast = magnetosphereState({ v_sw: 1400, n_p: 6, bz: 0 }, 0.5)
    expect(fast.pDynNpa).toBeCloseTo(19.67, 2)
    expect(fast.rMp).toBeCloseTo(6.55, 2)
    expect(fast.rMp).toBeLessThan(R_GEO)
    expect(fast.geoExposure.exposureHours).toBeCloseTo(1.9, 1)

    // Moderate storm: n = 15 cm⁻³, v = 750 km/s, Bz = −15 nT
    const mod = magnetosphereState({ v_sw: 750, n_p: 15, bz: -15 }, 0.5)
    expect(mod.pDynNpa).toBeCloseTo(14.11, 2)
    expect(mod.rMp).toBeCloseTo(6.92, 2)
    expect(mod.alpha).toBeCloseTo(0.729, 3)
    expect(mod.bowShock.rBs).toBeCloseTo(9.25, 2)

    // Severe CME storm: n = 40 cm⁻³, v = 1200 km/s, Bz = −15 nT
    const cme = magnetosphereState({ v_sw: 1200, n_p: 40, bz: -15 }, 0.5)
    expect(cme.pDynNpa).toBeCloseTo(96.34, 2)
    expect(cme.rMp).toBeCloseTo(5.02, 2)
    expect(cme.bowShock.rBs).toBeCloseTo(6.67, 2)
    expect(cme.bMpNt).toBeCloseTo(492.1, 1)
    expect(cme.kCfMAm).toBeCloseTo(391.6, 1)
    expect(cme.alpha).toBeCloseTo(0.760, 3)
    expect(cme.rTerminator).toBeCloseTo(8.51, 2)
    expect(cme.geoExposure.exposureHours).toBeCloseTo(8.9, 1)
    expect(cme.satellite.insideMagnetosphere).toBe(false)
    expect(cme.satellite.clearanceRe).toBeCloseTo(-1.59, 2)

    // Rarefied slow wind limiting case: n = 2 cm⁻³, v = 300 km/s, Bz = 0
    const slow = magnetosphereState({ v_sw: 300, n_p: 2, bz: 0 }, 0.5)
    expect(slow.pDynNpa).toBeCloseTo(0.301, 3)
    expect(slow.rMp).toBeCloseTo(13.14, 2)
    expect(slow.bowShock.rBs).toBeCloseTo(18.36, 2)

    // Mead-Beard (2.44) + Newtonian (K = 0.88) shifts r_mp by only ~9.1% thanks to the sixth root.
    const ratio = magnetopauseStandoff(5, 400, MEAD_BEARD_COMPRESSION, NEWTONIAN_K) / magnetopauseStandoff(5, 400)
    expect(ratio).toBeCloseTo(1.0915, 4)

    // Shue (1998) empirical erosion agrees closely at quiet sun and sits ~1 R_E further inward at Bz = -15 nT.
    expect(shueEmpiricalStandoff1998(quiet.pDynNpa, 0)).toBeCloseTo(10.89, 1)
    expect(shueEmpiricalStandoff1998(cme.pDynNpa, -15)).toBeLessThan(cme.rMp)
  })

  it('satisfies Ampère surface current and image-dipole surface field identities', () => {
    for (const rMp of [5.02, 6.61, 9.56, 10.25]) {
      const bMpT = subsolarFieldNT(rMp) * 1e-9
      expect(chapmanFerraroCurrentMAm(rMp)).toBeCloseTo((bMpT / MU_0) * 1e3, 10)
      expect(surfaceCompressionNT(rMp)).toBeCloseTo(subsolarFieldNT(rMp) / 16, 10)
      expect(dipoleCuspLatitudeDeg(rMp)).toBeGreaterThan(60)
      expect(dipoleCuspLatitudeDeg(rMp)).toBeLessThan(80)
    }
  })
})

describe('Shue magnetopause and Farris-Russell bow shock geometry', () => {
  it('matches finite-difference subsolar nose curvature R_c = r_mp / (1 − α/2) and limiting shapes', () => {
    const h = 1e-4
    for (const alpha of [0, 0.5, 0.59, 0.76, 1.0]) {
      const rMp = 10
      const r0 = shueRadius(rMp, alpha, 0)
      const rPlus = shueRadius(rMp, alpha, h)
      const rMinus = shueRadius(rMp, alpha, -h)
      const rSecond = (rPlus - 2 * r0 + rMinus) / (h * h)
      // Polar curvature at a symmetry point (r' = 0): κ = (r² − r r'') / r³ = (1 − r'' / r) / r.
      const rcNumeric = r0 / (1 - rSecond / r0)
      expect(rcNumeric).toBeCloseTo(shueNoseCurvature(rMp, alpha), 5)
    }
    // Limiting cases: α = 0 is a sphere; α = 0.5 approaches a cylinder of radius 2 r_mp; α = 1 is a parabola.
    expect(shueRadius(10, 0, Math.PI / 2)).toBeCloseTo(10, 12)
    expect(shueRadius(10, 0.5, Math.PI - 1e-4) * Math.sin(Math.PI - 1e-4)).toBeCloseTo(20, 6)
    expect(shueNoseCurvature(10, 1)).toBeCloseTo(20, 12)
    expect(shueFlaringAlpha(2.03, -15)).toBeGreaterThan(shueFlaringAlpha(2.03, 0))
  })

  it('recovers the strong-shock Rankine-Hugoniot limit and keeps the bow shock strictly outside the magnetopause', () => {
    const strong = fastMagnetosonicMach(40, 1e5, 0)
    expect(strong.densityRatio).toBeCloseTo((GAMMA_PLASMA - 1) / (GAMMA_PLASMA + 1), 6)
    const strongShock = bowShockStandoff(10, 0.6, strong)
    expect(strongShock.delta).toBeCloseTo(0.8 * strong.densityRatio * shueNoseCurvature(10, 0.6), 12)
    expect(strongShock.rBs).toBeCloseTo(10 + strongShock.delta, 12)

    for (const [v, n, bz] of [[300, 2, 0], [450, 6, 0], [750, 15, -15], [1200, 40, -15], [1400, 60, -15]]) {
      const s = magnetosphereState({ v_sw: v, n_p: n, bz }, 0.5)
      expect(s.bowShock.rBs).toBeGreaterThan(s.rMp)
      for (const deg of [0, 20, 45, 70, 90, 115, 135]) {
        const theta = (deg * Math.PI) / 180
        const rMpHere = shueRadius(s.rMp, s.alpha, theta)
        const rBsHere = bowShockRadius(s.bowShock.rBs, s.bowShock.eccentricity, theta)
        expect(rBsHere).toBeGreaterThan(rMpHere)
      }
    }
  })

  it('finds exact geosynchronous crossing local times on the Shue surface', () => {
    const cme = magnetosphereState({ v_sw: 1200, n_p: 40, bz: -15 }, 0.5)
    expect(cme.geoExposure.exposed).toBe(true)
    expect(geoExposureArc(9.56, 0.59).exposed).toBe(false)
    expect(geoExposureArc(9.56, 0.59).exposureHours).toBe(0)
    const entrySat = geoSatelliteState(cme.rMp, cme.alpha, cme.geoExposure.entryLocalTimeH / 24)
    const exitSat = geoSatelliteState(cme.rMp, cme.alpha, cme.geoExposure.exitLocalTimeH / 24)
    expect(Math.abs(entrySat.clearanceRe)).toBeLessThan(1e-10)
    expect(Math.abs(exitSat.clearanceRe)).toBeLessThan(1e-10)
    // Dawn and midnight are safely inside the magnetosphere even during the severe CME.
    expect(geoSatelliteState(cme.rMp, cme.alpha, 0.25).insideMagnetosphere).toBe(true)
    expect(geoSatelliteState(cme.rMp, cme.alpha, 0).insideMagnetosphere).toBe(true)
    expect(formatLocalTime(12)).toBe('12:00 LT')
    expect(formatLocalTime(6)).toBe('06:00 LT')
  })
})

describe('3D divergence-free magnetic field, RK4 tracing and streamlines', () => {
  it('satisfies ∇·B = 0 and reproduces exact image-dipole doubling and polar cusp nulls', () => {
    const eps = 1e-4
    for (const [rMp, bz] of [[9.56, 0], [5.02, -15]]) {
      for (const [x, y, z] of [[3.1, 1.2, 1.8], [-5.5, 2.0, 1.4], [0.6 * rMp, -0.8, 0.4 * rMp]]) {
        const dbx = (magnetosphereField([x + eps, y, z], rMp, bz)[0] - magnetosphereField([x - eps, y, z], rMp, bz)[0]) / (2 * eps)
        const dby = (magnetosphereField([x, y + eps, z], rMp, bz)[1] - magnetosphereField([x, y - eps, z], rMp, bz)[1]) / (2 * eps)
        const dbz = (magnetosphereField([x, y, z + eps], rMp, bz)[2] - magnetosphereField([x, y, z - eps], rMp, bz)[2]) / (2 * eps)
        const bMag = Math.hypot(...magnetosphereField([x, y, z], rMp, bz))
        expect(Math.abs(dbx + dby + dbz) / bMag).toBeLessThan(1e-8)
      }
      // Pure Earth + image dipole has B_x = 0 identically on X = r_mp, B_z = 2 / r_mp³ at the nose,
      // and exact polar cusp neutral points at (r_mp, 0, ±r_mp / √2).
      const nose = [
        dipoleField([rMp, 0, 0], 0, 1)[0] + dipoleField([rMp, 0, 0], 2 * rMp, 1)[0],
        dipoleField([rMp, 0, 0], 0, 1)[2] + dipoleField([rMp, 0, 0], 2 * rMp, 1)[2],
      ]
      expect(Math.abs(nose[0])).toBeLessThan(1e-15)
      expect(nose[1]).toBeCloseTo(2 / (rMp ** 3), 12)
      const zCusp = rMp / Math.SQRT2
      const cusp = [
        dipoleField([rMp, 0, zCusp], 0, 1)[0] + dipoleField([rMp, 0, zCusp], 2 * rMp, 1)[0],
        dipoleField([rMp, 0, zCusp], 0, 1)[2] + dipoleField([rMp, 0, zCusp], 2 * rMp, 1)[2],
      ]
      expect(Math.hypot(cusp[0], cusp[1])).toBeLessThan(1e-14)
    }
  })

  it('keeps RK4 dayside field lines strictly inside the Shue magnetopause', () => {
    const s = magnetosphereState({ v_sw: 450, n_p: 6, bz: 0 }, 0.5)
    for (const lat of [50, 62, 68, 72]) {
      const line = traceFieldLine(lat, 0, s.rMp, s.alpha, 0, 1)
      expect(line.length).toBeGreaterThan(8)
      for (const [x, y, z] of line) {
        const r = Math.hypot(x, y, z)
        const theta = Math.acos(Math.max(-1, Math.min(1, x / r)))
        expect(r).toBeLessThanOrEqual(shueRadius(s.rMp, s.alpha, theta) + 1e-6)
      }
    }
  })

  it('keeps deflected streamlines ordered, monotonic in travel time and between bow shock and magnetopause', () => {
    const s = magnetosphereState({ v_sw: 450, n_p: 6, bz: 0 }, 0.5)
    const inner = solarWindStreamline(2.5, 0, s.rMp, s.alpha, s.bowShock.rBs, s.bowShock.eccentricity, s.mach.densityRatio, 19, -17, 18)
    const outer = solarWindStreamline(7.5, 0, s.rMp, s.alpha, s.bowShock.rBs, s.bowShock.eccentricity, s.mach.densityRatio, 19, -17, 18)
    for (const stream of [inner, outer]) {
      expect(stream.points.length).toBeGreaterThan(8)
      expect(stream.travelTime[0]).toBe(0)
      expect(stream.travelTime[stream.travelTime.length - 1]).toBeCloseTo(1, 12)
      for (let i = 1; i < stream.travelTime.length; i++) {
        expect(stream.travelTime[i]).toBeGreaterThan(stream.travelTime[i - 1])
      }
      // Every downstream point stays outside the magnetopause.
      for (const [x, y, z] of stream.points) {
        const r = Math.hypot(x, y, z)
        const theta = Math.acos(Math.max(-1, Math.min(1, x / r)))
        expect(r).toBeGreaterThanOrEqual(shueRadius(s.rMp, s.alpha, theta) - 1e-6)
      }
      const pMid = sampleStreamline(stream, 0.5)
      expect(pMid.every(Number.isFinite)).toBe(true)
    }
    expect(inner.shockHitTheta).toBeLessThan(outer.shockHitTheta)
  })

  it('caches state on its inputs', () => {
    const a = magnetosphereState({ v_sw: 450, n_p: 6, bz: 0 }, 0.5)
    const b = magnetosphereState({ v_sw: 450, n_p: 6, bz: 0 }, 0.5)
    expect(a).toBe(b)
    const c = magnetosphereState({ v_sw: 1200, n_p: 40, bz: -15 }, 0.5)
    expect(c).not.toBe(a)
  })
})
