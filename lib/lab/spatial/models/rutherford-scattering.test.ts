import { describe, expect, it } from 'vitest'
import {
  ALPHA_Z,
  COULOMB_MEV_FM,
  DEG,
  DETECTOR_RADIUS_FM,
  FM2_PER_BARN,
  GOLD_Z,
  anomalyAtRadius,
  closestHeadOnFm,
  crossSectionBarns,
  crossSectionFm2,
  deflectionAngle,
  eccentricityFromRatio,
  impactRatioFromAngle,
  integrateCoulombRK4,
  integratedCrossSectionFm2,
  numericalCrossSectionFm2,
  orbitGeometry,
  orbitPointAtH,
  revolveXY,
  sampleOrbitXY,
  scatteringState,
  solveHyperbolicKepler,
} from './rutherford-scattering'

describe('Rutherford scattering physical constants and worked numbers', () => {
  it('computes the exact closest head-on approach d₀ for 5.5 MeV alpha on gold (Z = 79)', () => {
    const d0 = closestHeadOnFm(5.5)
    // z Z e² / (4π ε₀ E) = 2 * 79 * 1.439964547842567 / 5.5 = 41.366254... fm.
    expect(d0).toBeCloseTo((ALPHA_Z * GOLD_Z * COULOMB_MEV_FM) / 5.5, 12)
    expect(d0).toBeCloseTo(41.3663, 4)
    expect(d0.toFixed(2)).toBe('41.37')
    // Energy scaling d₀ ∝ 1/E: 3 MeV and 12 MeV differ by exactly 4×.
    expect(closestHeadOnFm(3) / closestHeadOnFm(12)).toBeCloseTo(4, 12)
    expect(closestHeadOnFm(3).toFixed(2)).toBe('75.84')
    expect(closestHeadOnFm(12).toFixed(2)).toBe('18.96')
  })

  it('matches every worked number quoted for the default backscatter state (b/d₀ = 0.45, E = 5.5 MeV)', () => {
    const orbit = orbitGeometry(0.45, 5.5)
    expect(orbit.isBackscatter).toBe(true)
    expect(orbit.d0.toFixed(2)).toBe('41.37')
    expect(orbit.b.toFixed(2)).toBe('18.61')
    expect(orbit.thetaDeg).toBeCloseTo(96.0256, 4)
    expect(orbit.thetaDeg.toFixed(1)).toBe('96.0')
    expect(orbit.eccentricity).toBeCloseTo(Math.sqrt(1.81), 12)
    expect(orbit.eccentricity.toFixed(3)).toBe('1.345')
    expect(orbit.rMin).toBeCloseTo((orbit.d0 / 2) * (1 + Math.sqrt(1.81)), 12)
    expect(orbit.rMin.toFixed(2)).toBe('48.51')
    expect(orbit.dSigmaDOmegaFm2).toBeCloseTo(350.372, 3)
    expect(orbit.dSigmaDOmegaBarns).toBeCloseTo(3.5037, 4)
    expect(orbit.dSigmaDOmegaBarns.toFixed(2)).toBe('3.50')
    expect(orbit.backscatterSigmaFm2).toBeCloseTo(Math.PI * (orbit.d0 / 2) ** 2, 10)
    expect(orbit.backscatterSigmaBarns).toBeCloseTo(13.4395, 4)
    expect(orbit.backscatterSigmaBarns.toFixed(2)).toBe('13.44')
    expect(orbit.minSpeedFraction).toBeCloseTo(0.3837, 4)
    expect(orbit.minSpeedFraction.toFixed(3)).toBe('0.384')
  })

  it('matches worked numbers for the 90° boundary, near head-on, shallow forward, and 12 MeV cases', () => {
    // 90° backscatter boundary: b = d₀/2.
    const boundary = orbitGeometry(0.5, 5.5)
    expect(boundary.thetaDeg).toBeCloseTo(90, 12)
    expect(boundary.eccentricity).toBeCloseTo(Math.SQRT2, 12)
    expect(boundary.rMin.toFixed(2)).toBe('49.93')
    expect(boundary.dSigmaDOmegaBarns.toFixed(2)).toBe('4.28')
    expect(boundary.isBackscatter).toBe(false)

    // Near head-on rebound: b/d₀ = 0.1.
    const headOn = orbitGeometry(0.1, 5.5)
    expect(headOn.thetaDeg.toFixed(1)).toBe('157.4')
    expect(headOn.eccentricity.toFixed(3)).toBe('1.020')
    expect(headOn.rMin.toFixed(2)).toBe('41.78')
    expect(headOn.dSigmaDOmegaBarns.toFixed(2)).toBe('1.16')
    expect(headOn.minSpeedFraction.toFixed(3)).toBe('0.099')

    // Shallow forward angle (End of first slider): b/d₀ = 2.5 at 5.5 MeV.
    const forward = orbitGeometry(2.5, 5.5)
    expect(forward.thetaDeg.toFixed(1)).toBe('22.6')
    expect(forward.eccentricity).toBeCloseTo(Math.sqrt(26), 12)
    expect(forward.eccentricity.toFixed(3)).toBe('5.099')
    expect(forward.rMin.toFixed(2)).toBe('126.15')
    expect(forward.dSigmaDOmegaBarns).toBeCloseTo(722.97, 2)
    expect(forward.dSigmaDOmegaBarns / orbitGeometry(0.45, 5.5).dSigmaDOmegaBarns).toBeCloseTo((26 / 1.81) ** 2, 10)

    // High-energy 12 MeV fast forward preset: b/d₀ = 2.5, E = 12 MeV.
    const fast = orbitGeometry(2.5, 12)
    expect(fast.thetaDeg.toFixed(1)).toBe('22.6')
    expect(fast.d0.toFixed(2)).toBe('18.96')
    expect(fast.rMin.toFixed(2)).toBe('57.82')
    expect(fast.dSigmaDOmegaBarns).toBeCloseTo(151.87, 2)
    expect(fast.backscatterSigmaBarns.toFixed(2)).toBe('2.82')
  })

  it('spans more than four decades in dσ/dΩ from 10° to 180°', () => {
    const d0 = closestHeadOnFm(5.5)
    const at10 = crossSectionBarns(10 * DEG, d0)
    const at90 = crossSectionBarns(90 * DEG, d0)
    const at180 = crossSectionBarns(180 * DEG, d0)
    expect(at10).toBeCloseTo(18534.8, 0)
    expect(at90).toBeCloseTo(4.2779, 4)
    expect(at180).toBeCloseTo(1.0695, 4)
    const ratio = at10 / at180
    expect(ratio).toBeCloseTo(1 / Math.sin(5 * DEG) ** 4, 8)
    expect(ratio).toBeCloseTo(17330.69, 1)
    expect(Math.log10(ratio)).toBeGreaterThan(4.2)
    // Backscatter hemisphere covers only 4× variation from 90° to 180°.
    expect(at90 / at180).toBeCloseTo(4, 12)
  })
})

describe('Conservation laws, asymptotes, and exact hyperbolic geometry', () => {
  it('conserves mechanical energy, angular momentum, and the Laplace-Runge-Lenz vector along the orbit', () => {
    for (const ratio of [0, 0.1, 0.45, 0.5, 1.2, 2.5]) {
      const orbit = orbitGeometry(ratio, 5.5)
      for (const H of [-3, -1.5, -0.4, 0, 0.4, 1.5, 3]) {
        const p = orbitPointAtH(orbit, H)
        // Energy conservation: (v/v_∞)² + d₀/r = 1.
        const energyDim = p.speedFraction * p.speedFraction + orbit.d0 / p.r
        expect(energyDim).toBeCloseTo(1, 12)

        // Radial consistency: |xy| = r.
        expect(Math.hypot(p.xy[0], p.xy[1])).toBeCloseTo(p.r, 11)

        // Angular momentum conservation: L_z / (m v_∞) = x vy − y vx = −b.
        const lz = p.xy[0] * p.vDir[1] - p.xy[1] * p.vDir[0]
        expect(lz).toBeCloseTo(-orbit.b, 10)

        // Repulsive Laplace-Runge-Lenz eccentricity vector: e_LRL = (v × L)/(a v_∞²) + r̂ = e ŝ.
        // In 2D with L = (0, 0, lz): v × L = (vy lz, −vx lz).
        const lrlX = (p.vDir[1] * lz) / orbit.a + p.xy[0] / p.r
        const lrlY = (-p.vDir[0] * lz) / orbit.a + p.xy[1] / p.r
        expect(lrlX).toBeCloseTo(orbit.eccentricity * orbit.symmetryAxis[0], 11)
        expect(lrlY).toBeCloseTo(orbit.eccentricity * orbit.symmetryAxis[1], 11)
      }
    }
  })

  it('inverts the repulsive hyperbolic Kepler equation M = e sinh H + H to machine precision', () => {
    for (const e of [1, 1.02, 1.345, Math.SQRT2, 5.1]) {
      for (const M of [-80, -10, -1.2, -0.05, 0, 0.05, 1.2, 10, 80]) {
        const H = solveHyperbolicKepler(M, e)
        expect(e * Math.sinh(H) + H).toBeCloseTo(M, 11)
      }
    }
  })

  it('approaches exact asymptotes intersecting at (−d₀/2, b) at distance b from the nucleus', () => {
    for (const ratio of [0.1, 0.45, 0.5, 1.3, 2.5]) {
      const orbit = orbitGeometry(ratio, 5.5)
      // Incoming asymptote y = b, outgoing asymptote from C = (−a, b) along (cos θ, sin θ).
      const [cx, cy] = orbit.centre
      expect(cx).toBeCloseTo(-orbit.a, 12)
      expect(cy).toBeCloseTo(orbit.b, 12)
      // Perpendicular distance from origin to outgoing asymptote equals b.
      const [ox, oy] = orbit.outgoingDir
      const distOut = Math.abs(-cx * oy + cy * ox)
      expect(distOut).toBeCloseTo(orbit.b, 11)
      // At large negative and positive H, the trajectory hugs the incoming and outgoing asymptotes.
      const incoming = orbitPointAtH(orbit, -10)
      expect(incoming.xy[1]).toBeCloseTo(orbit.b, 2)
      expect(incoming.vDir[0]).toBeCloseTo(1, 3)
      expect(Math.abs(incoming.vDir[1])).toBeLessThan(1e-3)

      const outgoing = orbitPointAtH(orbit, 10)
      const [ux, uy] = outgoing.vDir
      expect(ux).toBeCloseTo(ox, 3)
      expect(uy).toBeCloseTo(oy, 3)
      const perpError = Math.abs((outgoing.xy[0] - cx) * (-oy) + (outgoing.xy[1] - cy) * ox)
      expect(perpError).toBeLessThan(1e-2)
    }
  })

  it('handles the head-on limit b = 0 smoothly without singularity', () => {
    const orbit = orbitGeometry(0, 5.5)
    expect(orbit.theta).toBeCloseTo(Math.PI, 12)
    expect(orbit.eccentricity).toBeCloseTo(1, 12)
    expect(orbit.rMin).toBeCloseTo(orbit.d0, 12)
    const apex = orbitPointAtH(orbit, 0)
    expect(apex.xy[0]).toBeCloseTo(-orbit.d0, 12)
    expect(apex.xy[1]).toBeCloseTo(0, 12)
    expect(apex.speedFraction).toBeCloseTo(0, 12)
  })
})

describe('Independent ODE (RK4) and Jacobian / quadrature cross-checks', () => {
  it('agrees with direct RK4 integration of Newton’s Coulomb force law from entry to exit', () => {
    for (const ratio of [0.2, 0.45, 0.5, 1.5, 2.5]) {
      const orbit = orbitGeometry(ratio, 5.5)
      const hMax = anomalyAtRadius(orbit, DETECTOR_RADIUS_FM)
      const mMax = orbit.eccentricity * Math.sinh(hMax) + hMax
      const start = orbitPointAtH(orbit, -hMax)
      const end = orbitPointAtH(orbit, hMax)
      const r0: [number, number] = [start.xy[0] / orbit.a, start.xy[1] / orbit.a]
      const integrated = integrateCoulombRK4(r0, start.vDir, 2 * mMax, 4000)
      // Position and velocity at exit match analytical hyperbolic Kepler solution to < 1e-7.
      expect(integrated.r[0] * orbit.a).toBeCloseTo(end.xy[0], 5)
      expect(integrated.r[1] * orbit.a).toBeCloseTo(end.xy[1], 5)
      expect(integrated.v[0]).toBeCloseTo(end.vDir[0], 7)
      expect(integrated.v[1]).toBeCloseTo(end.vDir[1], 7)
      // Midpoint of RK4 flight hits the analytical periapsis vertex.
      const mid = integrateCoulombRK4(r0, start.vDir, mMax, 2000)
      expect(Math.hypot(mid.r[0], mid.r[1]) * orbit.a).toBeCloseTo(orbit.rMin, 5)
    }
  })

  it('matches finite-difference Jacobian (b / sin θ)|db/dθ| and integrates to π b(θ₀)²', () => {
    const energy = 5.5
    const d0 = closestHeadOnFm(energy)
    for (const ratio of [0.1, 0.3, 0.45, 0.5, 1.0, 2.5]) {
      const orbit = orbitGeometry(ratio, energy)
      const numeric = numericalCrossSectionFm2(ratio, energy)
      expect(numeric).toBeCloseTo(orbit.dSigmaDOmegaFm2, 5)
      expect(impactRatioFromAngle(orbit.theta)).toBeCloseTo(ratio, 12)
      expect(eccentricityFromRatio(ratio)).toBeCloseTo(1 / Math.sin(orbit.theta / 2), 12)
    }
    // Midpoint quadrature of ∫_{θ₀}^π (dσ/dΩ) 2π sin θ dθ equals π b(θ₀)².
    for (const thetaMinDeg of [20, 45, 90, 120]) {
      const thetaMin = thetaMinDeg * DEG
      const n = 4000
      const dTheta = (Math.PI - thetaMin) / n
      let sigma = 0
      for (let i = 0; i < n; i++) {
        const th = thetaMin + (i + 0.5) * dTheta
        sigma += crossSectionFm2(th, d0) * 2 * Math.PI * Math.sin(th) * dTheta
      }
      const exact = integratedCrossSectionFm2(thetaMin, d0)
      expect(Math.abs(sigma - exact) / exact).toBeLessThan(1e-5)
    }
    // Small-angle impulse limit: θ ≈ d₀/b and dσ/dΩ ≈ d₀² / θ⁴.
    const bigRatio = 50
    const thetaSmall = deflectionAngle(bigRatio)
    expect(thetaSmall / (1 / bigRatio)).toBeCloseTo(1, 3)
    expect(crossSectionFm2(thetaSmall, d0) / (d0 * d0 / thetaSmall ** 4)).toBeCloseTo(1, 3)
  })
})

describe('Frame state caching and 3D sampling', () => {
  it('caches identical frame queries and keeps all control states inside the detector sphere', () => {
    const first = scatteringState({ impact: 0.45, energy: 5.5 }, 0.5)
    expect(scatteringState({ impact: 0.45, energy: 5.5 }, 0.5)).toBe(first)
    expect(first.particle.r).toBeCloseTo(first.orbit.rMin, 11)
    expect(first.particle.speedFraction).toBeCloseTo(first.orbit.minSpeedFraction, 11)
    expect(Math.hypot(...first.entryXY)).toBeCloseTo(DETECTOR_RADIUS_FM, 9)
    expect(Math.hypot(...first.exitXY)).toBeCloseTo(DETECTOR_RADIUS_FM, 9)

    // Widest control corner (b/d₀ = 2.5, E = 3 MeV) still enters the 240 fm detector sphere.
    const widest = scatteringState({ impact: 2.5, energy: 3 }, 0.5)
    expect(widest.orbit.rMin).toBeLessThan(DETECTOR_RADIUS_FM)
    expect(widest.hMax).toBeGreaterThan(0.1)
    expect(widest.orbit.dSigmaDOmegaBarns).toBeCloseTo(widest.orbit.dSigmaDOmegaFm2 / FM2_PER_BARN, 12)

    const pts = sampleOrbitXY(first.orbit, 33)
    expect(pts).toHaveLength(33)
    for (const [x, y] of pts) expect(Math.hypot(x, y)).toBeLessThanOrEqual(DETECTOR_RADIUS_FM + 1e-6)
    const revolved = revolveXY(pts[16], Math.PI / 2)
    expect(revolved[0]).toBeCloseTo(pts[16][0], 12)
    expect(Math.abs(revolved[1])).toBeLessThan(1e-12)
    expect(revolved[2]).toBeCloseTo(pts[16][1], 12)
  })
})
