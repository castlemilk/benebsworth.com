import { describe, expect, it } from 'vitest'
import {
  CYCLE_TIME_M, DEG, EXTREMAL_PENROSE_EFFICIENCY, ISCO_ERGOSPHERE_CROSSING_SPIN,
  boyerLindquistPoint, circularOrbit, frameDraggingOmega, horizonOmega, innerHorizon,
  irreducibleMass, iscoPolynomial, iscoRadius, kerrDelta, kerrMetric, kerrState, outerHorizon,
  penroseEfficiency, photonSphereRadius, probeKinematics, staticLimitRadius,
} from './kerr-ergosphere'

describe('Kerr horizons, ergosphere and static limit', () => {
  it('solves Δ(r) = 0 exactly with r_+ + r_- = 2 and r_+ r_- = a² across all spins', () => {
    for (const a of [0, 0.25, 0.5, 0.7, 0.9, 0.95, 0.995, 0.9999, 1]) {
      const rp = outerHorizon(a)
      const rm = innerHorizon(a)
      expect(kerrDelta(rp, a)).toBeCloseTo(0, 12)
      expect(kerrDelta(rm, a)).toBeCloseTo(0, 12)
      expect(rp + rm).toBeCloseTo(2, 12)
      expect(rp * rm).toBeCloseTo(a * a, 12)
      expect(rp).toBeGreaterThanOrEqual(rm)
    }
    expect(outerHorizon(0)).toBe(2)
    expect(innerHorizon(0)).toBe(0)
    expect(outerHorizon(1)).toBe(1)
    expect(innerHorizon(1)).toBe(1)
  })

  it('reverses the sign of g_tt directly across the static limit r_erg(θ) at every latitude', () => {
    const eps = 1e-4
    for (const a of [0.3, 0.7, 0.9, 0.995]) {
      const rp = outerHorizon(a)
      // Always 2M at the equator, touching r_+ at both poles.
      expect(staticLimitRadius(Math.PI / 2, a)).toBeCloseTo(2, 12)
      expect(staticLimitRadius(0, a)).toBeCloseTo(rp, 12)
      expect(staticLimitRadius(Math.PI, a)).toBeCloseTo(rp, 12)

      for (const deg of [15, 30, 45, 60, 75, 90, 120, 150]) {
        const theta = deg * DEG
        const rErg = staticLimitRadius(theta, a)
        expect(rErg).toBeGreaterThan(rp)
        // Exact zero on the static limit surface.
        expect(kerrMetric(rErg, theta, a).gtt).toBeCloseTo(0, 12)
        // Negative (timelike ∂_t) just outside, positive (spacelike ∂_t) just inside.
        expect(kerrMetric(rErg + eps, theta, a).gtt).toBeLessThan(0)
        expect(kerrMetric(rErg - eps, theta, a).gtt).toBeGreaterThan(0)
      }
    }
  })

  it('exhibits the Boyer-Lindquist polar dimple in the ergosphere at high spin', () => {
    const a = 0.995
    const rp = outerHorizon(a)
    const pole = boyerLindquistPoint(staticLimitRadius(0, a), 0, 0, a)
    const mid = boyerLindquistPoint(staticLimitRadius(30 * DEG, a), 30 * DEG, 0, a)
    const eq = boyerLindquistPoint(staticLimitRadius(Math.PI / 2, a), Math.PI / 2, 0, a)
    expect(pole[2]).toBeCloseTo(rp, 12)
    // Z rises above the polar contact height at θ = 30°, forming the pumpkin-shaped dimple.
    expect(mid[2]).toBeGreaterThan(pole[2] + 0.2)
    expect(eq[0]).toBeCloseTo(Math.sqrt(4 + a * a), 12)
    expect(eq[2]).toBeCloseTo(0, 12)
  })

  it('satisfies the exact (t, φ) metric determinant identity g_tφ² − g_tt g_φφ = Δ sin²θ', () => {
    for (const a of [0, 0.5, 0.9, 0.995]) {
      for (const r of [1.2, 1.75, 2.0, 3.5, 8.0]) {
        for (const deg of [20, 50, 90, 140]) {
          const theta = deg * DEG
          const m = kerrMetric(r, theta, a)
          const detNeg = m.gtphi * m.gtphi - m.gtt * m.gphiphi
          expect(detNeg).toBeCloseTo(m.delta * Math.sin(theta) ** 2, 10)
        }
      }
    }
  })
})

describe('ZAMO frame dragging and tipped local light cones', () => {
  it('matches ω = −g_tφ / g_φφ, rigidly approaches Ω_H at r_+, and obeys 2a/r³ at large r', () => {
    for (const a of [0.2, 0.7, 0.9, 0.995]) {
      const rp = outerHorizon(a)
      const omH = horizonOmega(a)
      for (const deg of [15, 45, 90, 135]) {
        const theta = deg * DEG
        const m = kerrMetric(2.5, theta, a)
        expect(frameDraggingOmega(2.5, theta, a)).toBeCloseTo(-m.gtphi / m.gphiphi, 12)
        // Rigid horizon rotation: ω(r_+, θ) = a / (2 r_+) independent of θ.
        expect(frameDraggingOmega(rp, theta, a)).toBeCloseTo(omH, 12)
      }
      // Lense-Thirring asymptotic 2a / r³ at r = 1000 M.
      const rFar = 1000
      const ratio = frameDraggingOmega(rFar, Math.PI / 2, a) / ((2 * a) / rFar ** 3)
      expect(ratio).toBeCloseTo(1, 5)
    }
  })

  it('roots the null azimuthal quadratic ds² = 0 at Ω_min and Ω_max and flips Ω_min sign at r = 2M', () => {
    for (const a of [0.5, 0.9, 0.995]) {
      for (const r of [1.5, 1.75, 2.0, 2.5, 5.0]) {
        if (r <= outerHorizon(a)) continue
        const p = probeKinematics(r, a, 0)
        const { gtt, gtphi, gphiphi } = p.metric
        for (const om of [p.omegaMin, p.omegaMax]) {
          expect(gtt + 2 * gtphi * om + gphiphi * om * om).toBeCloseTo(0, 11)
        }
        expect(p.omegaMin * p.omegaMax).toBeCloseTo(gtt / gphiphi, 11)
        expect(0.5 * (p.omegaMin + p.omegaMax)).toBeCloseTo(p.omega, 12)
      }
    }

    // At a = 0.90: inside ergosphere (r = 1.75), on static limit (r = 2.00), outside (r = 3.50).
    const inside = probeKinematics(1.75, 0.9, 0)
    expect(inside.zone).toBe('ergosphere')
    expect(inside.metric.gtt).toBeCloseTo(1 / 7, 12)
    expect(inside.omegaMin).toBeGreaterThan(0)
    expect(inside.staticSpeedZamo).toBeGreaterThan(1)

    const limit = probeKinematics(2.0, 0.9, 0)
    expect(limit.zone).toBe('static-limit')
    expect(limit.metric.gtt).toBeCloseTo(0, 12)
    expect(limit.omegaMin).toBeCloseTo(0, 12)
    expect(limit.staticSpeedZamo).toBeCloseTo(1, 12)

    const outside = probeKinematics(3.5, 0.9, 0)
    expect(outside.zone).toBe('exterior')
    expect(outside.metric.gtt).toBeCloseTo(-3 / 7, 12)
    expect(outside.omegaMin).toBeLessThan(0)
    expect(outside.omegaMax).toBeGreaterThan(0)
    expect(outside.staticSpeedZamo).toBeLessThan(1)
  })
})

describe('Bardeen-Press-Teukolsky (1972) equatorial ISCO and photon orbits', () => {
  it('solves the exact radial geodesic stability polynomial and minimises circular-orbit energy E(r)', () => {
    const h = 1e-4
    for (const a of [0, 0.3, 0.6, 0.9, 0.95, 0.995]) {
      for (const sense of [1, -1] as const) {
        const rIsco = iscoRadius(a, sense)
        const rPh = photonSphereRadius(a, sense)
        expect(rIsco).toBeGreaterThan(rPh)
        // Exact root of r² − 6r + 8 s a √r − 3 a² = 0.
        expect(iscoPolynomial(rIsco, a, sense)).toBeCloseTo(0, 11)
        // Independent finite-difference check that dE/dr = 0, dL/dr = 0 and d²E/dr² > 0 at ISCO.
        const eMinus = circularOrbit(rIsco - h, a, sense)
        const eCenter = circularOrbit(rIsco, a, sense)
        const ePlus = circularOrbit(rIsco + h, a, sense)
        const dE = (ePlus.energy - eMinus.energy) / (2 * h)
        const dL = (ePlus.angularMomentum - eMinus.angularMomentum) / (2 * h)
        const d2E = (ePlus.energy - 2 * eCenter.energy + eMinus.energy) / (h * h)
        expect(Math.abs(dE)).toBeLessThan(1e-7)
        expect(Math.abs(dL)).toBeLessThan(1e-6)
        expect(d2E).toBeGreaterThan(0)
        // Circular orbit velocity lies strictly inside the local light cone.
        const p = probeKinematics(rIsco, a, 0)
        expect(eCenter.omega).toBeGreaterThan(p.omegaMin)
        expect(eCenter.omega).toBeLessThan(p.omegaMax)
      }
    }
  })

  it('reproduces Schwarzschild, extremal, and exact ergosphere-crossing ISCO benchmarks', () => {
    expect(iscoRadius(0, 1)).toBeCloseTo(6, 12)
    expect(iscoRadius(0, -1)).toBeCloseTo(6, 12)
    expect(photonSphereRadius(0, 1)).toBeCloseTo(3, 12)
    expect(photonSphereRadius(0, -1)).toBeCloseTo(3, 12)

    expect(iscoRadius(1, 1)).toBeCloseTo(1, 12)
    expect(iscoRadius(1, -1)).toBeCloseTo(9, 12)
    expect(photonSphereRadius(1, 1)).toBeCloseTo(1, 12)
    expect(photonSphereRadius(1, -1)).toBeCloseTo(4, 12)

    // Prograde ISCO crosses the equatorial static limit r = 2M at exact spin a = 2√2 / 3.
    expect(iscoRadius(ISCO_ERGOSPHERE_CROSSING_SPIN, 1)).toBeCloseTo(2, 12)
  })
})

describe('Christodoulou irreducible mass, horizon area, and Penrose energy extraction', () => {
  it('matches horizon area numerical quadrature ∬ √(g_θθ g_φφ) dθ dφ = 8π r_+ = 16π M_irr²', () => {
    const n = 4000
    for (const a of [0, 0.5, 0.9, 0.995]) {
      const rp = outerHorizon(a)
      let area = 0
      for (let i = 0; i < n; i++) {
        const theta = (Math.PI * (i + 0.5)) / n
        const m = kerrMetric(rp, theta, a)
        area += 2 * Math.PI * Math.sqrt(m.gthth * m.gphiphi) * (Math.PI / n)
      }
      const mIrr = irreducibleMass(a)
      expect(area).toBeCloseTo(8 * Math.PI * rp, 5)
      expect(area).toBeCloseTo(16 * Math.PI * mIrr * mIrr, 5)
      // Christodoulou-Ruffini mass identity: M² = M_irr² + J² / (4 M_irr²).
      expect(mIrr * mIrr + (a * a) / (4 * mIrr * mIrr)).toBeCloseTo(1, 12)
    }
  })

  it('satisfies the reversible first law (∂M / ∂J)_{M_irr} = Ω_H by central finite differences', () => {
    const h = 1e-6
    for (const a of [0.3, 0.7, 0.9, 0.98]) {
      const mIrr = irreducibleMass(a)
      // Reversible mass curve M(J) = √(M_irr² + J² / (4 M_irr²)) at fixed M_irr.
      const massOfJ = (j: number) => Math.sqrt(mIrr * mIrr + (j * j) / (4 * mIrr * mIrr))
      const dMdJ = (massOfJ(a + h) - massOfJ(a - h)) / (2 * h)
      expect(dMdJ).toBeCloseTo(horizonOmega(a), 9)
    }
  })

  it('verifies every worked benchmark number quoted in the Lab and companion essay', () => {
    // Entry case: a = 0.90, r = 1.75M, prograde.
    const entry = kerrState({ spin: 0.9, radius: 1.75, sense: 1 }, 0.25)
    expect(kerrState({ spin: 0.9, radius: 1.75, sense: 1 }, 0.25)).toBe(entry)
    expect(entry.rPlus).toBeCloseTo(1.4359, 4)
    expect(entry.rMinus).toBeCloseTo(0.5641, 4)
    expect(entry.rErgEquator).toBe(2)
    expect(entry.rIscoPro).toBeCloseTo(2.3209, 4)
    expect(entry.rIscoRetro).toBeCloseTo(8.7174, 4)
    expect(entry.omegaH).toBeCloseTo(0.3134, 4)
    expect(entry.mIrr).toBeCloseTo(0.8473, 4)
    expect(entry.etaPenrose * 100).toBeCloseTo(15.27, 2)
    expect(entry.probe.metric.gtt).toBeCloseTo(0.1429, 4)
    expect(entry.probe.omega).toBeCloseTo(0.2144, 4)
    expect(entry.probe.omegaMin).toBeCloseTo(0.0872, 4)
    expect(entry.probe.omegaMax).toBeCloseTo(0.3416, 4)
    expect(entry.probe.staticSpeedZamo).toBeCloseTo(1.6853, 4)
    expect(entry.timeM).toBeCloseTo(0.25 * CYCLE_TIME_M, 12)

    // Near-extremal case: a = 0.995, r = 1.75M.
    const fast = kerrState({ spin: 0.995, radius: 1.75, sense: 1 }, 0.25)
    expect(fast.rPlus).toBeCloseTo(1.0999, 4)
    expect(fast.rIscoPro).toBeCloseTo(1.3409, 4)
    expect(fast.rIscoRetro).toBeCloseTo(8.9859, 4)
    expect(fast.omegaH).toBeCloseTo(0.4523, 4)
    expect(fast.mIrr).toBeCloseTo(0.7416, 4)
    expect(fast.etaPenrose * 100).toBeCloseTo(25.84, 2)
    expect(fast.probe.omega).toBeCloseTo(0.2194, 4)
    expect(fast.probe.omegaMin).toBeCloseTo(0.0760, 4)

    // Extremal limit a → 1.
    expect(penroseEfficiency(1)).toBeCloseTo(EXTREMAL_PENROSE_EFFICIENCY, 12)
    expect(EXTREMAL_PENROSE_EFFICIENCY * 100).toBeCloseTo(29.29, 2)

    // Safe sub-horizon handling at Schwarzschild limit with r = 1.5M < r_+ = 2M.
    const subHorizon = kerrState({ spin: 0, radius: 1.5, sense: 1 }, 0.5)
    expect(subHorizon.probe.insideHorizon).toBe(true)
    expect(subHorizon.probe.zone).toBe('horizon')
    expect(Number.isFinite(subHorizon.probe.omega)).toBe(true)
    expect(Number.isFinite(subHorizon.probe.omegaMin)).toBe(true)
    expect(Number.isFinite(subHorizon.probe.deltaOmega)).toBe(true)
  })
})
