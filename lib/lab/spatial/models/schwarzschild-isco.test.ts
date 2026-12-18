import { describe, expect, it } from 'vitest'
import {
  BOUND_TURNS_BUDGET, E_ISCO, GM_SUN, HYDROGEN_FUSION_FRACTION, ISCO_BINDING_FRACTION, L_ISCO, L_MARGINALLY_BOUND,
  MAX_TURNS, MERCURY, MERCURY_ADVANCE_ARCSEC, PHOTON_CRITICAL_IMPACT, R_HORIZON, R_ISCO, R_MARGINALLY_BOUND, R_PHOTON,
  SHEET_RADIUS, SOLAR_MASS_METRES, SOLAR_MASS_SECONDS, SPEED_OF_LIGHT, TAU,
  azimuthPerRadialPeriod, circularAngularMomentum, circularCoordinatePeriod, circularEnergy, circularOrbitSpeed,
  circularProperPeriod, circularRadii, classifyOrbit, darwinConstants, effectivePotentialSq, ellipticK, exactAdvance,
  flammHeight, geodesicInvariants, instabilityRate, integrateChristoffel, integrateOrbit, iscoFrequencyHz, iscoState,
  kerrIscoRadius,
  nearCircularAdvance, newtonianCircularAngularMomentum, newtonianOrbit, newtonianPotential, newtonianRadius,
  orbitalFrequency, perihelionAdvanceArcsecPerCentury, photonPotential, potentialCurvature, potentialSlope,
  properDistanceFromHorizon, radialEpicyclicFrequency, relativisticPotential, sweepInsideRadius, weakFieldAdvance,
} from './schwarzschild-isco'

const DEG = 180 / Math.PI
const DAYS_PER_CENTURY = 36525

/** Bisection root of f on [a, b], for independent checks. */
function bisect(f: (x: number) => number, a: number, b: number) {
  let fa = f(a)
  for (let i = 0; i < 200; i++) {
    const mid = (a + b) / 2
    const fm = f(mid)
    if ((fa < 0) === (fm < 0)) { a = mid; fa = fm } else b = mid
  }
  return (a + b) / 2
}

/**
 * Azimuth swept in one radial period by direct quadrature, independent of the elliptic-integral
 * formula. With turning points u1 < u2 < u3 (in u = 1/r), (du/dφ)² = 2(u − u1)(u2 − u)(u3 − u);
 * the substitution u = (u1 + u2)/2 − (u2 − u1)/2 · cos θ removes both endpoint singularities.
 */
function sweepByQuadrature(rPeri: number, rApo: number) {
  const u1 = 1 / rApo
  const u2 = 1 / rPeri
  const u3 = 0.5 - u1 - u2
  const n = 4000
  let sum = 0
  for (let i = 0; i < n; i++) {
    const theta = (Math.PI * (i + 0.5)) / n
    const u = (u1 + u2) / 2 - ((u2 - u1) / 2) * Math.cos(theta)
    sum += 1 / Math.sqrt(2 * (u3 - u))
  }
  return (2 * sum * Math.PI) / n
}

describe('effective potential and circular orbits', () => {
  it('differs from the Newtonian potential by exactly −L²/r³, and its slope and curvature match finite differences', () => {
    const h = 1e-4
    for (const L of [2.8, 3.45, L_ISCO, 3.65, 4, 4.6]) {
      for (const r of [2.5, 3, 4.56, 6, 9, 15.65, 20, 200]) {
        expect(relativisticPotential(r, L)).toBeCloseTo((effectivePotentialSq(r, L) - 1) / 2, 14)
        expect(relativisticPotential(r, L) - newtonianPotential(r, L)).toBeCloseTo(-(L * L) / r ** 3, 14)
        const slope = (effectivePotentialSq(r + h, L) - effectivePotentialSq(r - h, L)) / (2 * h)
        expect(potentialSlope(r, L)).toBeCloseTo(slope, 7)
        const curvature = (potentialSlope(r + h, L) - potentialSlope(r - h, L)) / (2 * h)
        expect(potentialCurvature(r, L)).toBeCloseTo(curvature, 7)
      }
    }
    // Far away the extra term is negligible: at r = 200 M it is 2M/r = 1% of the centrifugal term.
    for (const L of [3, 4, 9]) {
      const extra = newtonianPotential(200, L) - relativisticPotential(200, L)
      expect(extra / ((L * L) / (2 * 200 * 200))).toBeCloseTo(0.01, 12)
      // At the horizon U = −1/2 whatever the angular momentum.
      expect(relativisticPotential(2, L)).toBeCloseTo(-0.5, 14)
    }
  })

  it('places a stable and an unstable circular orbit at the roots of r² − L²r + 3L² = 0', () => {
    for (const L of [3.465, 3.5, 3.65, 4, 4.4, 4.6, 8]) {
      const radii = circularRadii(L)!
      expect(radii.unstable).toBeGreaterThan(R_PHOTON)
      expect(radii.unstable).toBeLessThan(R_ISCO)
      expect(radii.stable).toBeGreaterThan(R_ISCO)
      for (const r of [radii.stable, radii.unstable]) {
        expect(r * r - L * L * r + 3 * L * L).toBeCloseTo(0, 9)
        expect(potentialSlope(r, L)).toBeCloseTo(0, 12)
        expect(circularAngularMomentum(r)).toBeCloseTo(L, 9)
        expect(circularEnergy(r)).toBeCloseTo(Math.sqrt(effectivePotentialSq(r, L)), 12)
      }
      expect(potentialCurvature(radii.stable, L)).toBeGreaterThan(0)
      expect(potentialCurvature(radii.unstable, L)).toBeLessThan(0)
      // Independent root search on the slope itself.
      expect(bisect(r => potentialSlope(r, L), 3.01, 6)).toBeCloseTo(radii.unstable, 9)
      expect(bisect(r => -potentialSlope(r, L), 6, 400)).toBeCloseTo(radii.stable, 8)
      // Vieta: the two radii sum to L² and multiply to 3L².
      expect(radii.stable + radii.unstable).toBeCloseTo(L * L, 10)
      expect(radii.stable * radii.unstable).toBeCloseTo(3 * L * L, 9)
    }
    // As L grows the unstable orbit sinks to the photon sphere and the stable one tends to Newton's L².
    expect(circularRadii(400)!.unstable).toBeCloseTo(3, 3)
    expect(circularRadii(400)!.stable / 160000).toBeCloseTo(1, 4)
  })

  it('merges both orbits at the ISCO: L = √12 M, r = 6 M, E = √(8/9), and nothing below', () => {
    expect(L_ISCO).toBeCloseTo(3.4641016151, 10)
    const merged = circularRadii(L_ISCO)!
    expect(merged.stable).toBeCloseTo(6, 6)
    expect(merged.unstable).toBeCloseTo(6, 6)
    expect(circularRadii(3.4641)).toBeNull()
    expect(circularRadii(3.46)).toBeNull()
    expect(circularRadii(2.8)).toBeNull()
    // Below √12 the potential rises monotonically from the horizon outward: no turning point exists.
    for (const L of [2.8, 3.2, 3.45, 3.46]) {
      for (let r = 2.05; r < 400; r *= 1.03) expect(potentialSlope(r, L)).toBeGreaterThan(0)
    }
    // At the ISCO the slope and the curvature vanish together (an inflection of V²).
    expect(potentialSlope(R_ISCO, L_ISCO)).toBeCloseTo(0, 15)
    expect(potentialCurvature(R_ISCO, L_ISCO)).toBeCloseTo(0, 15)
    expect(circularAngularMomentum(R_ISCO)).toBeCloseTo(L_ISCO, 14)
    expect(circularEnergy(R_ISCO)).toBeCloseTo(Math.sqrt(8 / 9), 14)
    expect(E_ISCO).toBeCloseTo(0.9428090416, 10)
    expect(effectivePotentialSq(R_ISCO, L_ISCO)).toBeCloseTo(8 / 9, 14)
  })

  it('finds the ISCO a second way, as the minimum of L(r) and of E(r) along the circular family', () => {
    const golden = (f: (r: number) => number, a: number, b: number) => {
      const g = (Math.sqrt(5) - 1) / 2
      for (let i = 0; i < 200; i++) {
        const c = b - g * (b - a)
        const d = a + g * (b - a)
        if (f(c) < f(d)) b = d
        else a = c
      }
      return (a + b) / 2
    }
    expect(golden(circularAngularMomentum, 3.5, 30)).toBeCloseTo(6, 6)
    expect(golden(circularEnergy, 3.5, 30)).toBeCloseTo(6, 6)
    // dE = Ω dL along the family, so both minima coincide.
    const h = 1e-5
    for (const r of [4.5, 6.5, 9, 14]) {
      const dE = circularEnergy(r + h) - circularEnergy(r - h)
      const dL = circularAngularMomentum(r + h) - circularAngularMomentum(r - h)
      expect(dE / dL).toBeCloseTo(orbitalFrequency(r), 8)
    }
    // Newton's circular orbits need L = √r, which falls all the way to zero: no minimum, no ISCO.
    expect(newtonianCircularAngularMomentum(6)).toBeCloseTo(Math.sqrt(6), 14)
    expect(circularAngularMomentum(1e6) / newtonianCircularAngularMomentum(1e6)).toBeCloseTo(1, 5)
  })

  it('pins the binding energy at the ISCO and the comparison with hydrogen fusion', () => {
    expect(ISCO_BINDING_FRACTION).toBeCloseTo(1 - Math.sqrt(8 / 9), 15)
    expect((ISCO_BINDING_FRACTION * 100).toFixed(2)).toBe('5.72')
    expect((HYDROGEN_FUSION_FRACTION * 100).toFixed(2)).toBe('0.71')
    expect((ISCO_BINDING_FRACTION / HYDROGEN_FUSION_FRACTION).toFixed(1)).toBe('8.0')
    // The stable circle the Lab reaches at L = 4 M, r0 = 12 M has given up 3.77%.
    expect(((1 - circularEnergy(12)) * 100).toFixed(2)).toBe('3.77')
  })

  it('locates the marginally bound orbit at 4 M and the photon sphere at 3 M', () => {
    expect(circularEnergy(R_MARGINALLY_BOUND)).toBe(1)
    expect(circularAngularMomentum(R_MARGINALLY_BOUND)).toBe(L_MARGINALLY_BOUND)
    expect(bisect(r => circularEnergy(r) - 1, 3.2, 5.9)).toBeCloseTo(4, 9)
    expect(circularRadii(4)).toEqual({ stable: 12, unstable: 4 })
    // Unstable circular orbits between 3 M and 4 M have E > 1; those between 4 M and 6 M are bound.
    expect(circularEnergy(3.5)).toBeGreaterThan(1)
    expect(circularEnergy(5)).toBeLessThan(1)
    // E and L diverge as the orbit approaches the photon sphere.
    expect(circularEnergy(3 + 1e-8)).toBeGreaterThan(1000)
    expect(circularAngularMomentum(3 + 1e-8)).toBeGreaterThan(1000)
    // The null potential (1 − 2/r)/r² peaks at r = 3 M with value 1/27, so b_crit = √27 M.
    let best = 2.5
    for (let r = 2.5; r < 4; r += 1e-5) if (photonPotential(r) > photonPotential(best)) best = r
    expect(best).toBeCloseTo(3, 4)
    expect(photonPotential(R_PHOTON)).toBeCloseTo(1 / 27, 15)
    expect(PHOTON_CRITICAL_IMPACT).toBeCloseTo(1 / Math.sqrt(photonPotential(R_PHOTON)), 12)
    expect(PHOTON_CRITICAL_IMPACT.toFixed(3)).toBe('5.196')
  })

  it('gives the circular speed, periods and instability rate the essay quotes', () => {
    // Speed measured by a static observer: γ = E/√(1 − 2/r), v = √(1 − 1/γ²) = 1/√(r − 2).
    for (const r of [3.2, 4, 6, 10, 50]) {
      const gamma = circularEnergy(r) / Math.sqrt(1 - 2 / r)
      expect(circularOrbitSpeed(r)).toBeCloseTo(Math.sqrt(1 - 1 / (gamma * gamma)), 12)
      // dτ/dt on a circular orbit is √(1 − 3/r).
      expect(circularProperPeriod(r) / circularCoordinatePeriod(r)).toBeCloseTo(Math.sqrt(1 - 3 / r), 12)
      expect(circularCoordinatePeriod(r)).toBeCloseTo(TAU / orbitalFrequency(r), 10)
    }
    expect(circularOrbitSpeed(R_ISCO)).toBeCloseTo(0.5, 15)
    expect(circularOrbitSpeed(R_PHOTON)).toBeCloseTo(1, 15)
    expect(circularProperPeriod(R_ISCO).toFixed(1)).toBe('65.3')
    expect(circularCoordinatePeriod(R_ISCO).toFixed(1)).toBe('92.3')
    expect(circularProperPeriod(4).toFixed(1)).toBe('25.1')
    // On a circular orbit the curvature of U is M(r − 6M)/(r³(r − 3M)).
    for (const r of [3.5, 4, 5, 6, 8, 20]) {
      expect(potentialCurvature(r, circularAngularMomentum(r)) / 2).toBeCloseTo((r - 6) / (r ** 3 * (r - 3)), 13)
    }
    expect(instabilityRate(4)).toBeCloseTo(Math.sqrt(1 / 32), 14)
    // A perturbation of the 4 M orbit grows about 85-fold in one lap.
    expect(Math.exp(circularProperPeriod(4) * instabilityRate(4)).toFixed(0)).toBe('85')
    expect((1 / instabilityRate(4)).toFixed(2)).toBe('5.66')
    expect(instabilityRate(8)).toBe(0)
  })
})

describe('periapsis advance', () => {
  it('derives 2π(1/√(1 − 6/r) − 1) from the ratio of the orbital and radial frequencies', () => {
    for (const r of [6.5, 8, 10, 20, 100, 1e4]) {
      const L = circularAngularMomentum(r)
      // Radial oscillation in proper time: ω² = ½ d²V²/dr². Azimuthal rate in proper time: L/r².
      const radialProper = Math.sqrt(potentialCurvature(r, L) / 2)
      const azimuthalProper = L / (r * r)
      expect(azimuthalProper / radialProper).toBeCloseTo(1 / Math.sqrt(1 - 6 / r), 9)
      expect(orbitalFrequency(r) / radialEpicyclicFrequency(r)).toBeCloseTo(1 / Math.sqrt(1 - 6 / r), 12)
      expect(nearCircularAdvance(r)).toBeCloseTo(TAU * (azimuthalProper / radialProper - 1), 8)
      // The exact formula reduces to it as e → 0.
      expect(exactAdvance(r, 1e-7)).toBeCloseTo(nearCircularAdvance(r), 6)
    }
    expect(radialEpicyclicFrequency(R_ISCO)).toBe(0)
    expect(nearCircularAdvance(6 + 1e-9)).toBeGreaterThan(1e4)
    expect((nearCircularAdvance(10) * DEG).toFixed(1)).toBe('209.2')
    expect((nearCircularAdvance(12) * DEG).toFixed(1)).toBe('149.1')
    expect((nearCircularAdvance(20) * DEG).toFixed(1)).toBe('70.3')
    expect((weakFieldAdvance(20) * DEG).toFixed(1)).toBe('54.0')
    expect((nearCircularAdvance(100) * DEG).toFixed(2)).toBe('11.31')
    expect((weakFieldAdvance(100) * DEG).toFixed(2)).toBe('10.80')
  })

  it('agrees with direct quadrature and with the integrated geodesic for eccentric orbits', () => {
    expect(ellipticK(0)).toBeCloseTo(Math.PI / 2, 15)
    expect(ellipticK(0.5)).toBeCloseTo(1.8540746773013719, 13)
    for (const [L, r0] of [[4.4, 20], [3.65, 16.2], [4.2, 20], [4.6, 20], [3.9, 14], [3.7, 20]] as const) {
      const orbit = classifyOrbit(L, r0)
      expect(orbit.kind).toBe('bound')
      const sweep = azimuthPerRadialPeriod(orbit.p!, orbit.e!)
      expect(orbit.advance).toBeCloseTo(sweep - TAU, 12)
      // Independent method 1: quadrature of dφ/du between the turning points.
      expect(sweepByQuadrature(orbit.rMin, orbit.rMax)).toBeCloseTo(sweep, 8)
      // Independent method 2: the Runge-Kutta geodesic, measured apoapsis to apoapsis.
      const path = integrateOrbit(L, r0)
      expect(path.measuredSweep).not.toBeNull()
      expect(path.measuredSweep!).toBeCloseTo(sweep, 5)
      // Both turning points sit on the energy level, and Darwin's (p, e) reproduces E and L.
      expect(effectivePotentialSq(orbit.rMin, L)).toBeCloseTo(orbit.energy ** 2, 12)
      expect(effectivePotentialSq(orbit.rMax, L)).toBeCloseTo(orbit.energy ** 2, 12)
      const darwin = darwinConstants(orbit.p!, orbit.e!)
      expect(darwin.energy).toBeCloseTo(orbit.energy, 11)
      expect(darwin.angularMomentum).toBeCloseTo(L, 11)
      expect(orbit.p!).toBeGreaterThan(6 + 2 * orbit.e!)
    }
  })

  it('tends to 6πM/p in the weak field and gives Mercury 42.98 arcseconds per century', () => {
    for (const [p, e] of [[1e3, 0.2], [1e5, 0.6], [1e7, 0.2]] as const) {
      const ratio = exactAdvance(p, e) / weakFieldAdvance(p)
      expect(ratio).toBeGreaterThan(1)
      expect(ratio - 1).toBeLessThan(20 / p)
    }
    // Mercury from its elements: a = 5.790905e10 m, e = 0.20563, P = 87.9691 d.
    const pMercury = (MERCURY.semiMajorAxisM * (1 - MERCURY.eccentricity ** 2)) / SOLAR_MASS_METRES
    expect(pMercury / 1e7).toBeCloseTo(3.756, 3)
    expect(SOLAR_MASS_METRES).toBeCloseTo(GM_SUN / SPEED_OF_LIGHT ** 2, 6)
    expect(SOLAR_MASS_METRES.toFixed(1)).toBe('1476.6')
    expect((SOLAR_MASS_METRES / 1000).toFixed(3)).toBe('1.477')
    expect((weakFieldAdvance(pMercury) * DEG * 3600).toFixed(4)).toBe('0.1035')
    expect(MERCURY_ADVANCE_ARCSEC.toFixed(2)).toBe('42.98')
    expect(perihelionAdvanceArcsecPerCentury(MERCURY.semiMajorAxisM, MERCURY.eccentricity, MERCURY.periodDays)).toBe(MERCURY_ADVANCE_ARCSEC)
    // Independent route: Einstein's 1915 form 24π³a²/(T²c²(1 − e²)) uses the orbital period in place of GM.
    const T = MERCURY.periodDays * 86400
    const einstein = (24 * Math.PI ** 3 * MERCURY.semiMajorAxisM ** 2) / (T * T * SPEED_OF_LIGHT ** 2 * (1 - MERCURY.eccentricity ** 2))
    expect((einstein * DEG * 3600 * DAYS_PER_CENTURY / MERCURY.periodDays).toFixed(2)).toBe('42.98')
    // The exact Schwarzschild advance for the same (p, e) differs by one part in ten million.
    expect(Math.abs(exactAdvance(pMercury, MERCURY.eccentricity) / weakFieldAdvance(pMercury) - 1)).toBeLessThan(2e-7)
    // In the Lab's strong field the first-order formula is far short.
    const rosette = classifyOrbit(4.4, 20)
    expect((rosette.advance! * DEG).toFixed(1)).toBe('99.4')
    expect((rosette.weakAdvance! * DEG).toFixed(1)).toBe('69.4')
    expect(rosette.rMin.toFixed(2)).toBe('12.74')
    expect(rosette.p!.toFixed(2)).toBe('15.57')
    expect(rosette.e!.toFixed(3)).toBe('0.222')
    expect((100 * (1 - rosette.weakAdvance! / rosette.advance!)).toFixed(0)).toBe('30')
  })
})

describe('orbit classes from the release point', () => {
  it('sorts every release into plunge, bound, circular, escape or off-sheet', () => {
    expect(classifyOrbit(3.45, 9).kind).toBe('plunge')
    expect(classifyOrbit(2.8, 20).kind).toBe('plunge')
    expect(classifyOrbit(4.6, 3).kind).toBe('plunge')
    expect(classifyOrbit(4.4, 20).kind).toBe('bound')
    expect(classifyOrbit(3.65, 16.2).kind).toBe('bound')
    expect(classifyOrbit(L_ISCO, 6).kind).toBe('circular-isco')
    expect(classifyOrbit(4, 12).kind).toBe('circular-stable')
    expect(classifyOrbit(4, 4).kind).toBe('circular-unstable')
    expect(classifyOrbit(4.4, 5).kind).toBe('escape')
    expect(classifyOrbit(4.4, 10).kind).toBe('leaves-sheet')
    // Released above the barrier's energy from outside: over the top and in.
    const over = classifyOrbit(3.65, 16.25)
    expect(over.kind).toBe('plunge')
    expect(over.energy).toBeGreaterThan(over.barrierEnergy!)
    // Released just inside the unstable orbit: in. Just outside: out to an apoapsis.
    expect(classifyOrbit(3.65, 4.55).kind).toBe('plunge')
    const outward = classifyOrbit(3.65, 4.6)
    expect(outward.kind).toBe('bound')
    expect(outward.rMin).toBe(4.6)
    expect(outward.rMax).toBeGreaterThan(8.76)
  })

  it('agrees with the sign of E² − V² everywhere between the turning points', () => {
    for (let L = 2.8; L <= 4.6001; L += 0.15) {
      for (let r0 = 3; r0 <= 20.0001; r0 += 0.85) {
        const orbit = classifyOrbit(L, r0)
        const e2 = orbit.energy ** 2
        expect(e2).toBeCloseTo(effectivePotentialSq(r0, L), 14)
        const inner = orbit.kind === 'plunge' ? R_HORIZON : orbit.rMin
        const outer = Number.isFinite(orbit.rMax) ? orbit.rMax : 5000
        for (let i = 1; i < 60; i++) {
          const r = inner + ((outer - inner) * i) / 60
          expect(e2 - effectivePotentialSq(r, L)).toBeGreaterThan(-1e-12)
        }
        if (orbit.kind === 'bound' || orbit.kind === 'leaves-sheet') {
          expect(effectivePotentialSq(orbit.rMin, L)).toBeCloseTo(e2, 11)
          expect(effectivePotentialSq(orbit.rMax, L)).toBeCloseTo(e2, 11)
          expect(e2).toBeLessThan(1)
        }
        if (orbit.kind === 'escape') expect(e2).toBeGreaterThanOrEqual(1)
      }
    }
  })

  it('pins the four presets and the neighbours of the ISCO on the slider grid', () => {
    const entry = classifyOrbit(3.45, 9)
    expect(entry.energy.toFixed(4)).toBe('0.9445')
    expect(entry.circular).toBeNull()
    expect(((1 - 3.45 / L_ISCO) * 100).toFixed(1)).toBe('0.4')

    const whirl = classifyOrbit(3.65, 16.2)
    expect(whirl.circular).toEqual({ stable: 8.76, unstable: 4.5625 })
    expect(whirl.rMin.toFixed(2)).toBe('4.64')
    expect((whirl.advance! * DEG).toFixed(1)).toBe('833.6')
    expect(((whirl.advance! + TAU) / TAU).toFixed(2)).toBe('3.32')
    expect((whirl.weakAdvance! * DEG).toFixed(1)).toBe('149.7')
    expect(whirl.energy.toFixed(4)).toBe('0.9597')
    // The energy sits 2.8e-5 below the barrier top in U = (V² − 1)/2, and the well is 0.0077 deep.
    const top = relativisticPotential(4.5625, 3.65)
    expect(top - (whirl.energy ** 2 - 1) / 2).toBeCloseTo(2.79e-5, 7)
    expect(top - relativisticPotential(8.76, 3.65)).toBeCloseTo(0.0077, 4)

    // One slider step either side of √12 at r0 = 6 M.
    expect(classifyOrbit(3.46, 6).kind).toBe('plunge')
    const above = classifyOrbit(3.465, 6)
    expect(above.kind).toBe('bound')
    expect(above.rMax.toFixed(2)).toBe('6.25')
    expect(above.circular!.unstable.toFixed(2)).toBe('5.87')
    expect(above.circular!.stable.toFixed(2)).toBe('6.14')
  })
})

describe('numerical geodesic', () => {
  it('conserves E along the Binet integration for every class of orbit', () => {
    for (const [L, r0] of [[3.45, 9], [4.4, 20], [3.65, 16.2], [4.4, 10], [4.4, 5], [2.8, 3], [4.6, 20], [3.46, 6]] as const) {
      const path = integrateOrbit(L, r0)
      expect(path.energyDrift).toBeLessThan(1e-9)
      expect(path.phi.length).toBe(path.r.length)
      expect(path.tau.length).toBe(path.r.length)
      for (let i = 1; i < path.tau.length; i++) {
        expect(path.tau[i]).toBeGreaterThan(path.tau[i - 1])
        expect(path.phi[i]).toBeGreaterThan(path.phi[i - 1])
        expect(path.r[i]).toBeGreaterThanOrEqual(R_HORIZON - 1e-9)
        expect(path.r[i]).toBeLessThanOrEqual(SHEET_RADIUS * (1 + 1e-5))
      }
      expect(path.phi[path.phi.length - 1]).toBeLessThanOrEqual(MAX_TURNS * TAU + 1e-9)
    }
  })

  it('matches an independent integration of the full geodesic equation, which conserves E, L and u·u', () => {
    for (const [L, r0, span] of [[4.4, 20, 1400], [3.65, 16.2, 700], [3.45, 9, 97], [4.4, 5, 50]] as const) {
      const energy = Math.sqrt(effectivePotentialSq(r0, L))
      const states = integrateChristoffel(L, r0, span, 40000)
      for (let i = 0; i < states.length; i += 500) {
        const invariants = geodesicInvariants(states[i])
        expect(invariants.energy).toBeCloseTo(energy, 8)
        expect(invariants.angularMomentum).toBeCloseTo(L, 8)
        expect(invariants.norm).toBeCloseTo(-1, 8)
      }
      // Same worldline as the Binet path: compare r and φ at matching proper times.
      for (const fraction of [0.2, 0.45, 0.7, 0.93]) {
        const lab = iscoState({ L, r0 }, fraction)
        if (lab.tau > span) continue
        const index = Math.round((lab.tau / span) * 40000)
        const exactTau = (index * span) / 40000
        const here = iscoState({ L, r0 }, exactTau / lab.tauTotal)
        expect(here.tau).toBeCloseTo(exactTau, 9)
        expect(states[index].r).toBeCloseTo(here.r, 5)
        expect(states[index].phi).toBeCloseTo(here.phi, 5)
      }
    }
  })

  it('reaches the horizon in the proper time and azimuth given by quadrature of dr/√(E² − V²)', () => {
    for (const [L, r0] of [[3.45, 9], [2.8, 20], [3.3, 12], [3.46, 6]] as const) {
      const path = integrateOrbit(L, r0)
      expect(path.end).toBe('horizon')
      const last = path.tau.length - 1
      expect(path.r[last]).toBeCloseTo(2, 12)
      // r = r0 − s² removes the inverse-square-root singularity at release.
      const e2 = effectivePotentialSq(r0, L)
      const n = 200000
      const sMax = Math.sqrt(r0 - 2)
      let tau = 0
      let phi = 0
      for (let i = 0; i < n; i++) {
        const s = (sMax * (i + 0.5)) / n
        const r = r0 - s * s
        const weight = (2 * s) / Math.sqrt(e2 - effectivePotentialSq(r, L))
        tau += weight
        phi += (weight * L) / (r * r)
      }
      tau *= sMax / n
      phi *= sMax / n
      expect(path.tau[last] / tau).toBeCloseTo(1, 4)
      expect(path.phi[last] / phi).toBeCloseTo(1, 4)
    }
    const entry = integrateOrbit(3.45, 9)
    const last = entry.tau.length - 1
    expect(entry.tau[last].toFixed(1)).toBe('99.4')
    expect((entry.phi[last] / TAU).toFixed(2)).toBe('1.51')
    // For a 10 solar-mass hole, 99.4 M of proper time is 4.9 milliseconds.
    expect((entry.tau[last] * 10 * SOLAR_MASS_SECONDS * 1e3).toFixed(1)).toBe('4.9')
  })

  it('draws whole radial periods for bound orbits and holds circular orbits exactly', () => {
    const rosette = integrateOrbit(4.4, 20)
    expect(rosette.end).toBe('periods')
    expect(rosette.radialPeriods).toBe(3)
    expect(rosette.r[rosette.r.length - 1]).toBeCloseTo(20, 6)
    expect((rosette.phi[rosette.phi.length - 1] / TAU).toFixed(2)).toBe('3.83')

    const whirl = integrateOrbit(3.65, 16.2)
    expect(whirl.radialPeriods).toBe(2)
    expect((whirl.phi[whirl.phi.length - 1] / TAU).toFixed(2)).toBe('6.63')
    expect(whirl.phi[whirl.phi.length - 1]).toBeLessThanOrEqual(BOUND_TURNS_BUDGET * TAU)
    expect(Math.min(...whirl.r).toFixed(2)).toBe('4.64')

    for (const [L, r0] of [[L_ISCO, 6], [4, 4], [4, 12]] as const) {
      const circle = integrateOrbit(L, r0)
      expect(circle.r.every(r => r === r0)).toBe(true)
      expect(circle.phi[circle.phi.length - 1]).toBeCloseTo(3 * TAU, 12)
      expect(circle.tau[circle.tau.length - 1]).toBeCloseTo(3 * circularProperPeriod(r0), 9)
    }
    expect(integrateOrbit(4.4, 10).end).toBe('sheet-edge')
    expect(integrateOrbit(4.4, 5).end).toBe('sheet-edge')
  })

  it('measures the near-circular advance on a geodesic nudged off a stable circle', () => {
    for (const r of [8, 10, 14]) {
      const path = integrateOrbit(circularAngularMomentum(r), r + 0.002)
      expect(path.measuredSweep! - TAU).toBeCloseTo(nearCircularAdvance(r), 3)
    }
  })

  it('interpolates the Lab state along the timeline', () => {
    const start = iscoState({ L: 3.45, r0: 9 }, 0)
    expect(start.r).toBe(9)
    expect(start.phi).toBe(0)
    const late = iscoState({ L: 3.45, r0: 9 }, 0.95)
    expect(late.tau.toFixed(1)).toBe('94.4')
    expect(late.r.toFixed(2)).toBe('3.75')
    expect(late.turns.toFixed(2)).toBe('1.21')
    const end = iscoState({ L: 3.45, r0: 9 }, 1)
    expect(end.r).toBeCloseTo(2, 12)
    expect(end.turnsTotal).toBe(end.turns)
    // The plunging particle crosses the ISCO 69.3 M after release.
    const path = start.path
    const i = path.r.findIndex(r => r <= 6)
    const s = (path.r[i - 1] - 6) / (path.r[i - 1] - path.r[i])
    expect((path.tau[i - 1] + s * (path.tau[i] - path.tau[i - 1])).toFixed(1)).toBe('69.3')
    // Of the zoom-whirl's 3.32 turns per radial period, 2.01 are swept inside the ISCO.
    expect((sweepInsideRadius(3.65, 16.2, 6) / TAU).toFixed(2)).toBe('2.01')
    expect(sweepInsideRadius(3.45, 9, 6)).toBe(0)
    // The zoom-whirl is at its periapsis a quarter of the way through two radial periods.
    const whirl = iscoState({ L: 3.65, r0: 16.2 }, 0.25)
    expect(whirl.r.toFixed(2)).toBe('4.64')
    expect(whirl.turns.toFixed(2)).toBe('1.66')
    // Out-of-range fractions clamp.
    expect(iscoState({ L: 3.45, r0: 9 }, -1).tau).toBe(0)
    expect(iscoState({ L: 3.45, r0: 9 }, 2).tau).toBe(end.tau)
  })
})

describe('Newtonian comparison orbit', () => {
  it('is the Kepler conic with the same L through the same release point', () => {
    for (const [L, r0] of [[3.45, 9], [4.4, 20], [3.65, 16.2], [4, 12], [2.8, 20]] as const) {
      const orbit = newtonianOrbit(L, r0)
      expect(orbit.bound).toBe(true)
      expect(newtonianRadius(L, r0, 0)).toBeCloseTo(r0, 12)
      const other = newtonianRadius(L, r0, Math.PI)
      expect(Math.min(r0, other)).toBeCloseTo(orbit.rMin, 10)
      expect(Math.max(r0, other)).toBeCloseTo(orbit.rMax, 10)
      // Both apsides have dr/dt = 0 at the same Newtonian energy.
      expect(newtonianPotential(orbit.rMin, L)).toBeCloseTo(newtonianPotential(orbit.rMax, L), 12)
      expect((orbit.rMax - orbit.rMin) / (orbit.rMax + orbit.rMin)).toBeCloseTo(orbit.eccentricity, 10)
      // The conic closes after one turn.
      expect(newtonianRadius(L, r0, TAU)).toBeCloseTo(r0, 10)
    }
    const entry = newtonianOrbit(3.45, 9)
    expect(entry.rMin.toFixed(2)).toBe('9.00')
    expect(entry.rMax.toFixed(2)).toBe('17.57')
    expect(entry.eccentricity).toBeCloseTo(0.3225, 12)
    const rosette = newtonianOrbit(4.4, 20)
    expect(rosette.rMin.toFixed(2)).toBe('18.76')
    const whirl = newtonianOrbit(3.65, 16.2)
    expect(whirl.rMin.toFixed(2)).toBe('11.31')
    // With L = √12 M at 6 M a Newtonian particle has exactly escape energy: a parabola.
    expect(newtonianPotential(6, L_ISCO)).toBeCloseTo(0, 15)
    expect(newtonianOrbit(L_ISCO, 6).bound).toBe(false)
    expect(newtonianOrbit(4.4, 5).bound).toBe(false)
  })
})

describe('Flamm paraboloid and the worked astronomical numbers', () => {
  it('embeds the equatorial slice isometrically: 1 + (dz/dr)² = 1/(1 − 2/r)', () => {
    const h = 1e-5
    for (const r of [2.2, 3, 4, 6, 10, 20]) {
      const slope = (flammHeight(r + h) - flammHeight(r - h)) / (2 * h)
      expect(1 + slope * slope).toBeCloseTo(1 / (1 - 2 / r), 7)
    }
    expect(flammHeight(2)).toBe(0)
    expect(flammHeight(20)).toBe(12)
    expect(flammHeight(6)).toBeCloseTo(Math.sqrt(32), 14)
    // Arc length of the profile by quadrature in z (r = 2 + z²/8), against the closed form.
    for (const r of [3, 6, 20]) {
      const zEnd = flammHeight(r)
      const n = 20000
      let arc = 0
      for (let i = 0; i < n; i++) {
        const z = (zEnd * (i + 0.5)) / n
        arc += Math.sqrt(1 + (z / 4) ** 2)
      }
      arc *= zEnd / n
      expect(properDistanceFromHorizon(r)).toBeCloseTo(arc, 7)
    }
    expect(properDistanceFromHorizon(2)).toBe(0)
    expect(properDistanceFromHorizon(6).toFixed(2)).toBe('7.19')
    expect(properDistanceFromHorizon(20).toFixed(2)).toBe('22.61')
  })

  it('moves the Kerr ISCO from 6 M to M (prograde) and 9 M (retrograde) as the spin tends to 1', () => {
    expect(kerrIscoRadius(0, true)).toBeCloseTo(6, 12)
    expect(kerrIscoRadius(0, false)).toBeCloseTo(6, 12)
    // Independent check: the ISCO solves r² − 6r ± 8a√r − 3a² = 0 (upper sign prograde).
    for (const a of [0.1, 0.5, 0.9, 0.998]) {
      const pro = kerrIscoRadius(a, true)
      const retro = kerrIscoRadius(a, false)
      expect(pro * pro - 6 * pro + 8 * a * Math.sqrt(pro) - 3 * a * a).toBeCloseTo(0, 9)
      expect(retro * retro - 6 * retro - 8 * a * Math.sqrt(retro) - 3 * a * a).toBeCloseTo(0, 9)
      expect(pro).toBeLessThan(6)
      expect(retro).toBeGreaterThan(6)
    }
    expect(kerrIscoRadius(1 - 1e-12, true)).toBeCloseTo(1, 2)
    expect(kerrIscoRadius(1 - 1e-12, false)).toBeCloseTo(9, 6)
  })

  it('puts the ISCO orbital frequency of a 10 solar-mass hole at 219.9 Hz', () => {
    expect((SOLAR_MASS_SECONDS * 1e6).toFixed(3)).toBe('4.925')
    expect(orbitalFrequency(R_ISCO)).toBeCloseTo(1 / (6 * Math.sqrt(6)), 15)
    // f = c³ / (2π · 6^(3/2) · G M).
    const direct = SPEED_OF_LIGHT ** 3 / (TAU * 6 ** 1.5 * GM_SUN * 10)
    expect(iscoFrequencyHz(10)).toBeCloseTo(direct, 9)
    expect(iscoFrequencyHz(10).toFixed(1)).toBe('219.9')
    expect((1e3 / iscoFrequencyHz(10)).toFixed(2)).toBe('4.55')
    expect(iscoFrequencyHz(1).toFixed(0)).toBe('2199')
    // The same frequency from the coordinate period, 92.3 M of time at infinity.
    expect(1 / (circularCoordinatePeriod(R_ISCO) * 10 * SOLAR_MASS_SECONDS)).toBeCloseTo(iscoFrequencyHz(10), 9)
  })
})
