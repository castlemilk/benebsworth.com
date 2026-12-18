import { describe, expect, it } from 'vitest'
import {
  DIRECTIVITY,
  DIRECTIVITY_DBI,
  HALF_POWER_BEAMWIDTH_DEG,
  HALF_POWER_BELT_FRACTION,
  PSI_PINCH,
  RADIATION_RESISTANCE_COEFFICIENT,
  RHO_CORE,
  RHO_PINCH,
  SHORT_DIPOLE_RESISTANCE_COEFFICIENT,
  TAU,
  TAU_PINCH,
  VIEW_RADIUS,
  Z0,
  contourLevels,
  criticalFlux,
  criticalPhase,
  criticalSpeed,
  detachment,
  dipoleSummary,
  equatorialFlux,
  equatorialSlope,
  fieldAt,
  halfCycle,
  loopCentres,
  loopCollapse,
  nullRing,
  powerPattern,
  radiatedPower,
  radiationResistance,
  reactiveRatio,
  separatrix,
  shellPhase,
  shellSpeed,
  streamFunction,
  termMagnitudes,
  traceField,
  waveImpedance,
  zeroShells,
} from './hertzian-dipole-detachment'

const DEG = 180 / Math.PI
type V3 = [number, number, number]

/** Deterministic pseudo-random numbers in [0, 1) so the sample points never change. */
function lcg(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 4294967296
  }
}

/** Cartesian e and h at a Cartesian point (dipole along +z), built from the spherical components. */
function cartesianFields([x, y, z]: V3, tau: number): { e: V3; h: V3 } {
  const rho = Math.hypot(x, y, z)
  const theta = Math.acos(z / rho)
  const phi = Math.atan2(y, x)
  const { er, etheta, hphi } = fieldAt(rho, theta, tau)
  const st = Math.sin(theta)
  const ct = Math.cos(theta)
  const cp = Math.cos(phi)
  const sp = Math.sin(phi)
  return {
    e: [er * st * cp + etheta * ct * cp, er * st * sp + etheta * ct * sp, er * ct - etheta * st],
    h: [-hphi * sp, hphi * cp, 0],
  }
}

function curl(field: (p: V3) => V3, p: V3, d = 1e-4): V3 {
  const diff = (axis: 0 | 1 | 2, component: 0 | 1 | 2) => {
    const plus = [...p] as V3
    const minus = [...p] as V3
    plus[axis] += d
    minus[axis] -= d
    return (field(plus)[component] - field(minus)[component]) / (2 * d)
  }
  return [diff(1, 2) - diff(2, 1), diff(2, 0) - diff(0, 2), diff(0, 1) - diff(1, 0)]
}

function bisect(fn: (x: number) => number, lo: number, hi: number) {
  let a = lo
  let b = hi
  const fa = fn(a)
  for (let i = 0; i < 80; i++) {
    const mid = 0.5 * (a + b)
    if (fn(mid) < 0 === fa < 0) a = mid
    else b = mid
  }
  return 0.5 * (a + b)
}

/** Composite Simpson rule with an even number of panels. */
function simpson(fn: (x: number) => number, a: number, b: number, panels = 400) {
  const h = (b - a) / panels
  let sum = fn(a) + fn(b)
  for (let i = 1; i < panels; i++) sum += fn(a + i * h) * (i % 2 ? 4 : 2)
  return (sum * h) / 3
}

/** Count sign changes of ∂g/∂ρ on the equator, using central differences of g only. */
function equatorCriticalCount(tau: number, lo: number, hi: number, steps = 4000) {
  const slope = (rho: number) => (equatorialFlux(rho + 1e-5, tau) - equatorialFlux(rho - 1e-5, tau)) / 2e-5
  let count = 0
  let previous = slope(lo)
  for (let i = 1; i <= steps; i++) {
    const next = slope(lo + ((hi - lo) * i) / steps)
    if (previous < 0 !== next < 0) count++
    previous = next
  }
  return count
}

describe('exact dipole field and its stream function', () => {
  it('derives e_r and e_θ from Ψ = sin²θ [cos(ρ − τ)/ρ + sin(ρ − τ)]', () => {
    const random = lcg(11)
    for (let i = 0; i < 60; i++) {
      const rho = 0.3 + 9 * random()
      const theta = 0.15 + (Math.PI - 0.3) * random()
      const tau = TAU * random()
      const d = 1e-5
      const dTheta = (streamFunction(rho, theta + d, tau) - streamFunction(rho, theta - d, tau)) / (2 * d)
      const dRho = (streamFunction(rho + d, theta, tau) - streamFunction(rho - d, theta, tau)) / (2 * d)
      const { er, etheta } = fieldAt(rho, theta, tau)
      expect(dTheta / (rho * rho * Math.sin(theta))).toBeCloseTo(er, 6)
      expect(-dRho / (rho * Math.sin(theta))).toBeCloseTo(etheta, 6)
    }
    expect(streamFunction(2, Math.PI / 2, 0.7)).toBe(equatorialFlux(2, 0.7))
    expect(equatorialSlope(1.3, 0.4)).toBeCloseTo(-fieldAt(1.3, Math.PI / 2, 0.4).etheta * 1.3, 12)
  })

  it('satisfies both curl equations and ∇·e = 0 away from the origin (Cartesian finite differences)', () => {
    const random = lcg(29)
    for (let i = 0; i < 40; i++) {
      const p: V3 = [0.4 + 4 * random(), -2 + 4 * random(), -3 + 6 * random()]
      const tau = TAU * random()
      const dt = 1e-4
      const curlE = curl(q => cartesianFields(q, tau).e, p)
      const curlH = curl(q => cartesianFields(q, tau).h, p)
      const later = cartesianFields(p, tau + dt)
      const earlier = cartesianFields(p, tau - dt)
      for (const k of [0, 1, 2] as const) {
        // ∇ × e = −∂h/∂τ and ∇ × h = +∂e/∂τ in units where a plane wave has |e| = |h|.
        expect(curlE[k]).toBeCloseTo(-(later.h[k] - earlier.h[k]) / (2 * dt), 5)
        expect(curlH[k]).toBeCloseTo((later.e[k] - earlier.e[k]) / (2 * dt), 5)
      }
      const d = 1e-4
      let divergence = 0
      for (const k of [0, 1, 2] as const) {
        const plus = [...p] as V3
        const minus = [...p] as V3
        plus[k] += d
        minus[k] -= d
        divergence += (cartesianFields(plus, tau).e[k] - cartesianFields(minus, tau).e[k]) / (2 * d)
      }
      expect(divergence).toBeCloseTo(0, 5)
    }
  })

  it('reduces to the static dipole close in and to a transverse wave far out', () => {
    // ρ → 0: e → cos τ (2 cos θ, sin θ)/ρ³, the field of a static dipole of moment p₀ cos ωt.
    const near = fieldAt(1e-3, 1.1, 0.6)
    expect(near.er / ((2 * Math.cos(1.1) * Math.cos(0.6)) / 1e-9)).toBeCloseTo(1, 5)
    expect(near.etheta / ((Math.sin(1.1) * Math.cos(0.6)) / 1e-9)).toBeCloseTo(1, 5)
    // ρ → ∞: e_θ = h_φ = −sin θ cos(ρ − τ)/ρ and e_r falls as 1/ρ².
    const far = fieldAt(4000, 1.1, 0.6)
    const wave = (-Math.sin(1.1) * Math.cos(4000 - 0.6)) / 4000
    expect(far.etheta / wave).toBeCloseTo(1, 3)
    expect(far.hphi / wave).toBeCloseTo(1, 3)
    expect(Math.abs(far.er / far.etheta)).toBeLessThan(2e-3)
  })

  it('flips sign every half period', () => {
    for (const [rho, tau] of [[0.4, 0.3], [2.2, 1.9], [7.5, 4.4]]) {
      expect(equatorialFlux(rho, tau + Math.PI)).toBeCloseTo(-equatorialFlux(rho, tau), 12)
    }
    expect(halfCycle(0.3)).toEqual({ tauH: 0.3, sign: 1 })
    expect(halfCycle(TAU + 0.3).tauH).toBeCloseTo(0.3, 12)
    expect(halfCycle(-0.3)).toEqual(halfCycle(TAU - 0.3))
    expect(halfCycle(Math.PI + 0.3).sign).toBe(-1)
    expect(halfCycle(Math.PI + 0.3).tauH).toBeCloseTo(0.3, 12)
    expect(halfCycle(TAU).tauH).toBeCloseTo(0, 12)
  })
})

describe('the three field terms', () => {
  it('are equal at kr = 1, which is r = λ/2π = 0.159 λ', () => {
    expect(termMagnitudes(1)).toEqual({ static: 1, induction: 1, radiation: 1 })
    expect(1 / TAU).toBeCloseTo(0.15915, 5)
    const deep = termMagnitudes(0.3)
    expect(deep.static / deep.radiation).toBeCloseTo(11.11, 2)
    expect(deep.induction / deep.radiation).toBeCloseTo(3.333, 3)
    const far = termMagnitudes(12.5)
    expect(far.static / far.radiation).toBeCloseTo(0.0064, 6)
    expect(far.induction / far.radiation).toBeCloseTo(0.08, 6)
  })

  it('match the amplitude of e_θ on the equator term by term', () => {
    // Fourier projection of e_θ(τ) over one period gives the phasor (1/ρ³ − 1/ρ) + i(1/ρ²) for e^{−iψ}.
    for (const rho of [0.3, 1, 2.5, 12.5]) {
      const inPhase = simpson(tau => fieldAt(rho, Math.PI / 2, tau).etheta * Math.cos(rho - tau), 0, TAU) / Math.PI
      const quadrature = simpson(tau => fieldAt(rho, Math.PI / 2, tau).etheta * Math.sin(rho - tau), 0, TAU) / Math.PI
      const terms = termMagnitudes(rho)
      expect(inPhase).toBeCloseTo(terms.static - terms.radiation, 9)
      expect(quadrature).toBeCloseTo(terms.induction, 9)
    }
  })
})

describe('null ring, loop centres and zero shells', () => {
  it('pins the first pinch-off: kr = √2, ωt = 45.764°, |Ψ| = 2/√3', () => {
    expect(RHO_PINCH).toBeCloseTo(1.414214, 6)
    expect(RHO_PINCH / TAU).toBeCloseTo(0.225079, 6)
    expect(TAU_PINCH).toBeCloseTo(0.798734, 6)
    expect(TAU_PINCH * DEG).toBeCloseTo(45.7641, 4)
    expect(TAU_PINCH / TAU).toBeCloseTo(0.127122, 6)
    expect(PSI_PINCH).toBeCloseTo(1.154701, 6)
    expect(criticalPhase(RHO_PINCH)).toBeCloseTo(TAU_PINCH, 12)
    expect(criticalFlux(RHO_PINCH)).toBeCloseTo(PSI_PINCH, 12)
    expect(equatorialFlux(RHO_PINCH, TAU_PINCH)).toBeCloseTo(PSI_PINCH, 12)
    expect(equatorialSlope(RHO_PINCH, TAU_PINCH)).toBeCloseTo(0, 12)
  })

  it('finds the same pinch-off numerically from the stream function alone', () => {
    // Before τ* the equator inside the first zero shell has no critical point; after it has two.
    const countInside = (tau: number) => equatorCriticalCount(tau, 0.05, zeroShells(tau, 20)[0] - 1e-3)
    expect(countInside(0.2)).toBe(0)
    expect(countInside(0.7)).toBe(0)
    expect(countInside(0.9)).toBe(2)
    expect(countInside(1.5)).toBe(2)
    const onset = bisect(tau => (countInside(tau) === 0 ? -1 : 1), 0.7, 0.9)
    expect(onset).toBeCloseTo(TAU_PINCH, 5)
    // Just after onset the two critical points straddle √2.
    const tau = TAU_PINCH + 1e-4
    const slope = (rho: number) => equatorialSlope(rho, tau)
    const inner = bisect(slope, 1.2, RHO_PINCH)
    const outer = bisect(slope, RHO_PINCH, 1.6)
    expect(inner).toBeLessThan(RHO_PINCH)
    expect(outer).toBeGreaterThan(RHO_PINCH)
    expect(0.5 * (inner + outer)).toBeCloseTo(RHO_PINCH, 3)
    expect(equatorialFlux(inner, tau)).toBeCloseTo(PSI_PINCH, 3)
  })

  it('places the null ring where both field components vanish, as a saddle of Ψ', () => {
    expect(nullRing(0.3)).toBeNull()
    expect(nullRing(Math.PI / 2)).toBeNull()
    expect(nullRing(2)).toBeNull()
    expect(nullRing(TAU_PINCH)?.rho).toBe(RHO_PINCH)
    for (const tau of [0.85, 1.0, 1.162389, 1.4, Math.PI + 1.2]) {
      const ring = nullRing(tau)!
      expect(ring.rho).toBeGreaterThan(0)
      expect(ring.rho).toBeLessThan(RHO_PINCH)
      const field = fieldAt(ring.rho, Math.PI / 2, tau)
      expect(field.er).toBeCloseTo(0, 12)
      expect(field.etheta).toBeCloseTo(0, 9)
      expect(ring.psi).toBeCloseTo(equatorialFlux(ring.rho, tau), 9)
      // Saddle: Ψ_θθ = −2g and Ψ_ρρ = g″ have opposite signs, so g g″ > 0.
      const d = 1e-4
      const curvature = (equatorialFlux(ring.rho + d, tau) - 2 * ring.psi + equatorialFlux(ring.rho - d, tau)) / (d * d)
      expect(ring.psi * curvature).toBeGreaterThan(0)
    }
    // ωt = 1 rad: the null ring sits exactly at kr = 1 with |Ψ| = 1 and moves inward at c.
    expect(nullRing(1)?.rho).toBeCloseTo(1, 9)
    expect(nullRing(1)?.psi).toBeCloseTo(1, 9)
    expect(criticalSpeed(1)).toBeCloseTo(-1, 12)
    // Second half cycle: same radius, opposite sign.
    expect(nullRing(Math.PI + 1)?.psi).toBeCloseTo(-1, 9)
  })

  it('places loop centres at extrema of Ψ that alternate in sign and decay toward |Ψ| = 1', () => {
    for (const tau of [0, 0.5, 1.0, 1.4, 2.4, 4.0, 5.9]) {
      const centres = loopCentres(tau, 30)
      expect(centres.length).toBeGreaterThanOrEqual(8)
      centres.forEach((centre, i) => {
        expect(equatorialSlope(centre.rho, tau)).toBeCloseTo(0, 9)
        expect(centre.psi).toBeCloseTo(equatorialFlux(centre.rho, tau), 9)
        expect(Math.abs(centre.psi)).toBeGreaterThan(1)
        expect(Math.abs(centre.psi)).toBeLessThanOrEqual(PSI_PINCH + 1e-12)
        const d = 1e-4
        const curvature = (equatorialFlux(centre.rho + d, tau) - 2 * centre.psi + equatorialFlux(centre.rho - d, tau)) / (d * d)
        expect(centre.psi * curvature).toBeLessThan(0)
        if (i > 0) {
          expect(Math.sign(centre.psi)).toBe(-Math.sign(centres[i - 1].psi))
          expect(Math.abs(centre.psi)).toBeLessThan(Math.abs(centres[i - 1].psi))
          // Neighbouring centres approach half a wavelength apart.
          expect(centre.rho - centres[i - 1].rho).toBeGreaterThan(Math.PI)
          expect(centre.rho - centres[i - 1].rho).toBeLessThan(Math.PI + 0.75)
        }
      })
      // The model finds every equatorial critical point: brute force agrees on the count.
      const ring = nullRing(tau)
      expect(equatorCriticalCount(tau, 0.05, 30, 20000)).toBe(centres.length + (ring ? 1 : 0))
    }
    expect(loopCentres(0, 14.2).map(centre => centre.rho.toFixed(3))).toEqual(['4.482', '7.723', '10.903', '14.066'])
  })

  it('places the Ψ = 0 spheres and gives pattern speeds above c near the dipole', () => {
    for (const tau of [0, 0.5, 1.2, 1.8, 3.0, 4.6]) {
      const shells = zeroShells(tau, 30)
      for (const rho of shells) expect(equatorialFlux(rho, tau)).toBeCloseTo(0, 9)
      expect(shells.length).toBeGreaterThanOrEqual(8)
    }
    // At the charge peak the first zero sphere is at kr = 2.798 (r = 0.445 λ).
    expect(zeroShells(0, 5)[0]).toBeCloseTo(2.798386, 5)
    expect(zeroShells(0, 5)[0] / TAU).toBeCloseTo(0.4454, 4)
    // A new zero sphere is born at the origin when the moment passes through zero.
    expect(zeroShells(Math.PI / 2 + 0.01, 1)[0]).toBeLessThan(0.35)
    // Speeds from finite differences of the phase functions, in units of c.
    for (const rho of [0.5, 1, 2, 6]) {
      const d = 1e-6
      expect(1 / ((shellPhase(rho + d) - shellPhase(rho - d)) / (2 * d))).toBeCloseTo(shellSpeed(rho), 5)
    }
    for (const rho of [0.6, 1, 2, TAU]) {
      const d = 1e-6
      expect(1 / ((criticalPhase(rho + d) - criticalPhase(rho - d)) / (2 * d))).toBeCloseTo(criticalSpeed(rho), 5)
    }
    expect(shellSpeed(1)).toBe(2)
    expect(criticalSpeed(TAU)).toBeCloseTo(1.02736, 5)
    expect(criticalSpeed(2)).toBeCloseTo(1.625, 12)
    expect(criticalSpeed(200)).toBeCloseTo(1, 4)
    // The limitation text: loop centres (kr > √2) always outrun c; the null ring (kr < √2) does too
    // except between kr = 1/√2 and 1, where |v| = (ρ⁴ − ρ² + 1)/(2ρ² − ρ⁴) dips below 1 (0.87 c at kr = 0.82).
    for (const rho of [1.5, 2, 3, 6, 20]) expect(criticalSpeed(rho)).toBeGreaterThan(1)
    for (const rho of [0.2, 0.5, 0.7, 1.05, 1.3]) expect(Math.abs(criticalSpeed(rho))).toBeGreaterThan(1)
    for (const rho of [0.72, 0.82, 0.95]) expect(Math.abs(criticalSpeed(rho))).toBeLessThan(1)
    expect(criticalSpeed(Math.SQRT1_2)).toBeCloseTo(-1, 12)
    expect(criticalSpeed(0.82)).toBeCloseTo(-0.873, 3)
    // Independent check: track the null ring by root-finding e_θ on the equator a small time apart.
    const ringRadius = (tau: number) => bisect(rho => fieldAt(rho, Math.PI / 2, tau).etheta, 0.6, 0.95)
    const tauAt = criticalPhase(0.82)
    expect((ringRadius(tauAt + 1e-5) - ringRadius(tauAt - 1e-5)) / 2e-5).toBeCloseTo(criticalSpeed(0.82), 3)
  })
})

describe('when each field line lets go', () => {
  it('gives the pinch radius and phase of a level in closed form', () => {
    const cases: [number, number, number][] = [
      [0.125, 0.34395, 88.396],
      [0.375, 0.57523, 82.273],
      [0.625, 0.73614, 74.072],
      [0.875, 0.89596, 63.751],
      [1, 1, 57.296],
      [1.125, 1.19497, 48.763],
    ]
    for (const [level, rho, degrees] of cases) {
      const cut = detachment(level)!
      expect(cut.rho).toBeCloseTo(rho, 5)
      expect(cut.tau * DEG).toBeCloseTo(degrees, 3)
      expect(equatorialFlux(cut.rho, cut.tau)).toBeCloseTo(level, 9)
      expect(equatorialSlope(cut.rho, cut.tau)).toBeCloseTo(0, 9)
      expect(detachment(-level)).toEqual(cut)
    }
    expect(detachment(PSI_PINCH)!.rho).toBeCloseTo(RHO_PINCH, 6)
    expect(detachment(PSI_PINCH)!.tau).toBeCloseTo(TAU_PINCH, 6)
    expect(detachment(1.375)).toBeNull()
    expect(detachment(0)).toBeNull()
  })

  it('agrees with counting equator crossings of the level before and after the cut', () => {
    const crossings = (level: number, tau: number) => {
      const end = zeroShells(tau, 20).find(rho => rho > 0.5)!
      let count = 0
      let previous = equatorialFlux(0.02, tau) - level
      for (let i = 1; i <= 6000; i++) {
        const next = equatorialFlux(0.02 + ((end - 0.02) * i) / 6000, tau) - level
        if (previous < 0 !== next < 0) count++
        previous = next
      }
      return count
    }
    for (const level of [0.375, 0.625, 0.875, 1]) {
      const cut = detachment(level)!
      // One crossing: a single line from the dipole. Three: a stub plus a free loop.
      expect(crossings(level, cut.tau - 0.01)).toBe(1)
      expect(crossings(level, cut.tau + 0.01)).toBe(3)
    }
    // A line above 2/√3 is never cut.
    for (const tau of [0.1, 0.5, 0.9, 1.2, 1.5]) expect(crossings(1.375, tau)).toBe(1)
  })

  it('lets loops between |Ψ| = 1 and 2/√3 collapse onto their centre', () => {
    const fate = loopCollapse(1.125)!
    expect(fate.rho).toBeCloseTo(1.82668, 5)
    expect(fate.tau * DEG).toBeCloseTo(52.676, 3)
    expect(equatorialFlux(fate.rho, fate.tau)).toBeCloseTo(1.125, 9)
    expect(equatorialSlope(fate.rho, fate.tau)).toBeCloseTo(0, 9)
    expect((fate.tau - detachment(1.125)!.tau) * DEG).toBeCloseTo(3.913, 3)
    expect(loopCollapse(1)).toBeNull()
    expect(loopCollapse(0.875)).toBeNull()
    expect(loopCollapse(1.375)).toBeNull()
  })
})

describe('traced field lines', () => {
  it('uses equal steps of flux', () => {
    expect(contourLevels(6)).toEqual([0.125, 0.375, 0.625, 0.875, 1.125, 1.375])
    expect(contourLevels(3)).toEqual([0.25, 0.75, 1.25])
    expect(contourLevels(9)[8]).toBeCloseTo(1.416667, 6)
  })

  it('keeps every vertex on its contour, inside the window, across a whole period', () => {
    for (const view of [0, 1] as const) {
      const rhoMax = VIEW_RADIUS[view]
      let worstInterior = 0
      let worstEnd = 0
      let worstRadius = 0
      let lowestZ = 0
      let finite = true
      let total = 0
      for (let step = 0; step <= 40; step++) {
        const tau = (TAU * step) / 40
        const loops = traceField(contourLevels(7), tau, rhoMax)
        total += loops.length
        for (const loop of loops) {
          expect(loop.upper.length).toBeGreaterThanOrEqual(10)
          loop.upper.forEach(([s, z], i) => {
            finite &&= Number.isFinite(s) && Number.isFinite(z)
            const rho = Math.hypot(s, z)
            worstRadius = Math.max(worstRadius, rho)
            lowestZ = Math.min(lowestZ, z)
            if (rho < RHO_CORE * 0.999) return // the origin vertex of an attached line
            const error = Math.abs(streamFunction(rho, Math.atan2(s, z), tau) - loop.level)
            // The two equator ends are bisection roots, so they carry the bisection tolerance.
            const atEnd = i === loop.upper.length - 1 || i === (loop.attached ? 1 : 0)
            if (atEnd) worstEnd = Math.max(worstEnd, error)
            else worstInterior = Math.max(worstInterior, error)
          })
          const last = loop.upper[loop.upper.length - 1]
          if (loop.closed) expect(last[1]).toBeLessThan(2e-3)
          expect(Math.hypot(last[0], last[1])).toBeCloseTo(loop.outer, 6)
          if (loop.attached) expect(loop.upper[0]).toEqual([0, 0])
          else expect(loop.upper[0][1]).toBeLessThan(2e-3)
        }
      }
      expect(total).toBeGreaterThan(200)
      expect(finite).toBe(true)
      expect(worstInterior).toBeLessThan(1e-9)
      expect(worstEnd).toBeLessThan(1e-5)
      expect(worstRadius).toBeLessThanOrEqual(rhoMax + 1e-9)
      expect(lowestZ).toBeGreaterThanOrEqual(0)
    }
  })

  it('shows the cut at the entry frame: one free loop, one stub, and the rest still whole', () => {
    const tau = 0.185 * TAU
    const loops = traceField(contourLevels(6), tau, VIEW_RADIUS[0])
    const ofLevel = (level: number) => loops.filter(loop => loop.level === level)
    // Ψ = 0.875 was cut at 63.75°: a stub on the dipole and a loop around the centre at kr = 2.218.
    const cut = ofLevel(0.875)
    expect(cut.map(loop => loop.attached)).toEqual([true, false])
    expect(cut[0].outer).toBeLessThan(nullRing(tau)!.rho)
    expect(cut[1].inner).toBeGreaterThan(nullRing(tau)!.rho)
    expect(cut[1].inner).toBeLessThan(2.218)
    expect(cut[1].outer).toBeGreaterThan(2.218)
    expect(cut[1].closed).toBe(true)
    // Lower levels are still single lines from the dipole; they neck but have not been cut.
    for (const level of [0.125, 0.375, 0.625]) expect(ofLevel(level).map(loop => loop.attached)).toEqual([true])
    // Higher levels are short stubs that never leave.
    for (const level of [1.125, 1.375]) {
      expect(ofLevel(level).map(loop => loop.attached)).toEqual([true])
      expect(ofLevel(level)[0].outer).toBeLessThan(0.6)
    }
  })

  it('counts one more radiated shell every half wavelength in the far window', () => {
    const loops = traceField(contourLevels(6), Math.PI / 2, VIEW_RADIUS[1])
    // At ωt = 90° nothing is attached: the moment is zero.
    expect(loops.some(loop => loop.attached)).toBe(false)
    const free = loops.filter(loop => loop.closed && Math.abs(loop.level) === 0.125)
    expect(free.map(loop => Math.sign(loop.level))).toEqual([1, 1, -1, -1])
    const ordered = [...free].sort((a, b) => a.inner - b.inner)
    expect(ordered.map(loop => Math.sign(loop.level))).toEqual([1, -1, 1, -1])
    // Outer edges sit just inside successive Ψ = 0 spheres, which close in on λ/2 = π apart.
    for (let i = 1; i < ordered.length; i++) {
      expect(ordered[i].outer - ordered[i - 1].outer).toBeGreaterThan(Math.PI)
      expect(ordered[i].outer - ordered[i - 1].outer).toBeLessThan(3.3)
    }
  })

  it('draws the figure-of-eight through the null ring on the contour Ψ = Ψ_null', () => {
    expect(separatrix(0.3, VIEW_RADIUS[0])).toBeNull()
    expect(separatrix(1.6, VIEW_RADIUS[0])).toBeNull()
    for (const tau of [TAU_PINCH, 0.9, 0.185 * TAU, 1.5, Math.PI + 1.1]) {
      const eight = separatrix(tau, VIEW_RADIUS[0])!
      const ring = nullRing(tau)!
      expect(eight.level).toBe(ring.psi)
      expect(eight.nullRho).toBe(ring.rho)
      expect(eight.outerRho).toBeGreaterThanOrEqual(ring.rho)
      expect(eight.outerRho).toBeLessThan(VIEW_RADIUS[0])
      expect(equatorialFlux(eight.outerRho, tau)).toBeCloseTo(ring.psi, 8)
      const lastInner = eight.innerLobe[eight.innerLobe.length - 1]
      expect(lastInner[0]).toBeCloseTo(ring.rho, 9)
      expect(lastInner[1]).toBeCloseTo(0, 6)
      expect(eight.outerLobe[0][0]).toBeCloseTo(ring.rho, 9)
      for (const [s, z] of [...eight.innerLobe.slice(2, -1), ...eight.outerLobe.slice(1, -1)]) {
        const rho = Math.hypot(s, z)
        if (rho < RHO_CORE) continue
        expect(streamFunction(rho, Math.atan2(s, z), tau)).toBeCloseTo(ring.psi, 8)
      }
    }
    const entry = separatrix(0.185 * TAU, VIEW_RADIUS[0])!
    expect(entry.nullRho).toBeCloseTo(0.8527, 4)
    expect(entry.level).toBeCloseTo(0.8122, 4)
    expect(entry.outerRho).toBeCloseTo(3.1089, 3)
  })
})

describe('radiated power, impedance and pattern', () => {
  /** Time-averaged outward power through the sphere of radius ρ, in units of E₀²/(Z₀k²). */
  const meanPower = (rho: number) =>
    simpson(
      theta => {
        const mean = simpson(tau => {
          const field = fieldAt(rho, theta, tau)
          return field.etheta * field.hphi
        }, 0, TAU, 64) / TAU
        return mean * rho * rho * TAU * Math.sin(theta)
      },
      0,
      Math.PI,
      200,
    )

  it('carries the same mean power 4π/3 through every sphere, near or far', () => {
    for (const rho of [0.3, 1, RHO_PINCH, 5, 40]) expect(meanPower(rho)).toBeCloseTo((4 * Math.PI) / 3, 6)
  })

  it('converts to P = (π/3) Z₀ I₀² (dl/λ)² and R_r = (2π/3) Z₀ (dl/λ)² = 789.0 (dl/λ)² Ω', () => {
    // E₀ = Z₀ I₀ dl k²/(4π), so P = (4π/3) E₀²/(Z₀ k²) = Z₀ I₀² (k dl)²/(12π).
    const current = 1.7
    const dlOverLambda = 0.03
    const kdl = TAU * dlOverLambda
    const viaFlux = (((4 * Math.PI) / 3) * (Z0 * current * kdl) ** 2) / (16 * Math.PI ** 2) / Z0
    expect(radiatedPower(current, dlOverLambda)).toBeCloseTo(viaFlux, 12)
    expect((2 * radiatedPower(current, dlOverLambda)) / current ** 2).toBeCloseTo(radiationResistance(dlOverLambda), 12)
    expect(Z0).toBeCloseTo(376.7303, 4)
    expect(RADIATION_RESISTANCE_COEFFICIENT).toBeCloseTo(789.022, 3)
    // The textbook 80π² = 789.57 comes from rounding Z₀ to 120π; it is 0.07% high.
    expect(80 * Math.PI ** 2).toBeCloseTo(789.568, 3)
    expect((80 * Math.PI ** 2) / RADIATION_RESISTANCE_COEFFICIENT - 1).toBeCloseTo(0.00069, 5)
    // A linear taper to zero at both ends halves the mean current, hence the moment, and quarters R_r.
    const taper = simpson(u => 1 - Math.abs(u), -1, 1) / 2
    expect(taper).toBeCloseTo(0.5, 12)
    expect(SHORT_DIPOLE_RESISTANCE_COEFFICIENT).toBeCloseTo(RADIATION_RESISTANCE_COEFFICIENT * taper ** 2, 9)
    expect(SHORT_DIPOLE_RESISTANCE_COEFFICIENT).toBeCloseTo(197.26, 2)
    // Worked example in the essay: dl = λ/50 and 1 A peak.
    expect(radiationResistance(0.02)).toBeCloseTo(0.3156, 4)
    expect(radiatedPower(1, 0.02)).toBeCloseTo(0.1578, 4)
  })

  it('gives wave impedance and reactive share from Fourier-projected phasors', () => {
    for (const rho of [0.2, 0.3, 1, 2, 6.3, 12.5]) {
      const project = (pick: 'etheta' | 'hphi') => {
        const re = simpson(tau => fieldAt(rho, Math.PI / 2, tau)[pick] * Math.cos(tau), 0, TAU) / Math.PI
        const im = simpson(tau => fieldAt(rho, Math.PI / 2, tau)[pick] * Math.sin(tau), 0, TAU) / Math.PI
        return [re, im] as const
      }
      const e = project('etheta')
      const h = project('hphi')
      expect((Z0 * Math.hypot(...e)) / Math.hypot(...h)).toBeCloseTo(waveImpedance(rho), 6)
      // Complex Poynting flux ½ e h*: real part radiates, imaginary part sloshes.
      const real = 0.5 * (e[0] * h[0] + e[1] * h[1])
      const imaginary = 0.5 * (e[1] * h[0] - e[0] * h[1])
      expect(real).toBeCloseTo(1 / (2 * rho * rho), 9)
      expect(Math.abs(imaginary) / real).toBeCloseTo(reactiveRatio(rho), 6)
    }
    expect(waveImpedance(1)).toBeCloseTo(266.39, 2)
    expect(waveImpedance(0.3)).toBeCloseTo(1152.5, 1)
    expect(waveImpedance(0.2)).toBeCloseTo(1811.3, 1)
    expect(waveImpedance(6.3)).toBeCloseTo(367.5, 1)
    expect(waveImpedance(12.5)).toBeCloseTo(374.3, 1)
    expect(waveImpedance(Math.SQRT1_2)).toBeCloseTo(Z0, 9)
    expect(waveImpedance(1e4) / Z0).toBeCloseTo(1, 7)
    // Minimum 0.681 Z₀ = 256.6 Ω at kr = √((1 + √3)/2) = 1.169.
    const lowest = Math.sqrt((1 + Math.sqrt(3)) / 2)
    expect(lowest).toBeCloseTo(1.1688, 4)
    expect(waveImpedance(lowest)).toBeCloseTo(256.65, 2)
    for (const rho of [0.9, 1.1, 1.25, 1.5]) expect(waveImpedance(rho)).toBeGreaterThan(waveImpedance(lowest))
    expect(reactiveRatio(1)).toBe(1)
    expect(reactiveRatio(0.3)).toBeCloseTo(37.04, 2)
    expect(reactiveRatio(0.2)).toBeCloseTo(125, 9)
    expect(reactiveRatio(6.3)).toBeCloseTo(0.004, 5)
    expect(reactiveRatio(12.5)).toBeCloseTo(0.000512, 9)
  })

  it('has directivity 1.5 (1.76 dBi), a 90° half-power beamwidth and 88.4% of the power in that belt', () => {
    const total = simpson(theta => powerPattern(theta) * TAU * Math.sin(theta), 0, Math.PI)
    expect((4 * Math.PI) / total).toBeCloseTo(DIRECTIVITY, 9)
    expect(DIRECTIVITY_DBI).toBeCloseTo(1.7609, 4)
    const lower = bisect(theta => powerPattern(theta) - 0.5, 0.1, Math.PI / 2)
    const upper = bisect(theta => powerPattern(theta) - 0.5, Math.PI / 2, Math.PI - 0.1)
    expect((upper - lower) * DEG).toBeCloseTo(HALF_POWER_BEAMWIDTH_DEG, 6)
    const belt = simpson(theta => powerPattern(theta) * TAU * Math.sin(theta), lower, upper)
    expect(belt / total).toBeCloseTo(HALF_POWER_BELT_FRACTION, 8)
    expect(HALF_POWER_BELT_FRACTION).toBeCloseTo(0.8839, 4)
    // The mean power pattern is sin²θ at every radius, not only far away.
    const mean = (rho: number, theta: number) =>
      simpson(tau => {
        const field = fieldAt(rho, theta, tau)
        return field.etheta * field.hphi
      }, 0, TAU, 64)
    for (const rho of [0.4, 1, 9]) expect(mean(rho, 0.7) / mean(rho, Math.PI / 2)).toBeCloseTo(powerPattern(0.7), 9)
  })
})

describe('summary used by the readouts and the plate', () => {
  it('reports the entry frame', () => {
    const state = dipoleSummary({ radius: 1, levels: 6, view: 0 }, 0.185)
    expect(state.phaseDeg).toBeCloseTo(66.6, 9)
    expect(state.moment).toBeCloseTo(0.3971, 4)
    expect(state.viewRadius).toBe(VIEW_RADIUS[0])
    expect(state.nullRing!.rho).toBeCloseTo(0.8527, 4)
    expect(state.nullRing!.wavelengths).toBeCloseTo(0.1357, 4)
    expect(state.nullRing!.psi).toBeCloseTo(0.8122, 4)
    expect(state.centres[0].rho).toBeCloseTo(2.2181, 3)
    expect(state.centres[0].psi).toBeCloseTo(1.0923, 3)
    expect(state.shells[0]).toBeCloseTo(4.0627, 3)
    expect(state.freedLevels).toBe(1)
    expect(state.observation.ratios).toEqual([1, 1, 1])
    expect(state.observation.wavelengths).toBeCloseTo(0.15915, 5)
  })

  it('tracks the half cycles and the next pinch', () => {
    const at = (fraction: number) => dipoleSummary({ radius: 1, levels: 6, view: 0 }, fraction)
    expect(at(0).nullRing).toBeNull()
    expect(at(0).nextPinchDeg).toBeCloseTo(45.764, 3)
    expect(at(0.25).nullRing).toBeNull()
    expect(at(0.25).nextPinchDeg).toBeCloseTo(225.764, 3)
    expect(at(0.7).nullRing!.psi).toBeLessThan(0)
    expect(at(0.9).nextPinchDeg).toBeCloseTo(45.764, 3)
    expect(at(TAU_PINCH / TAU).nullRing!.rho).toBeCloseTo(RHO_PINCH, 6)
    // No level is free at the charge peak inside the first shell; outside it every level below 1 is.
    expect(at(0).freedLevels).toBe(4)
    expect(at(0.13).freedLevels).toBe(0)
    expect(at(0.25).freedLevels).toBe(4)
    expect(dipoleSummary({ radius: 1, levels: 6, view: 1 }, 0).viewRadius).toBe(VIEW_RADIUS[1])
  })

  it('pins the 100 MHz worked example', () => {
    const c = 299792458
    const frequency = 100e6
    const wavelength = c / frequency
    expect(wavelength).toBeCloseTo(2.99792, 5)
    expect((RHO_PINCH / TAU) * wavelength).toBeCloseTo(0.6748, 4)
    expect(((TAU_PINCH / TAU) / frequency) * 1e9).toBeCloseTo(1.2712, 4)
    expect((0.25 / frequency) * 1e9).toBeCloseTo(2.5, 12)
    expect((1 / TAU) * wavelength).toBeCloseTo(0.4771, 4)
  })
})
