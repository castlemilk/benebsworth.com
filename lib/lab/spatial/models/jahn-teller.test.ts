import { describe, expect, it } from 'vitest'
import {
  TAU, adiabaticEnergies, carriedState, conicalIntersections, couplingTerms, diagonalise, enclosedIntersections, fitLoop,
  loopPoint, loopProfile, lowerState, mixingAngle, openedConePhase, reducedCoupling, sheetEnergy, stationaryPoints,
  trimerDisplacements, trimerShape, vibronicMatrix, wilsonLoop,
  type Coupling, type Loop, type Vec2,
} from './jahn-teller'

/** Deterministic pseudo-random numbers in [0, 1). */
function lcg(seed: number) {
  let state = seed
  return () => (state = (state * 1664525 + 1013904223) % 4294967296) / 4294967296
}

/** Independent eigen-solver: one Jacobi rotation, ordered by Rayleigh quotient. Shares no code with the model. */
function jacobi(h11: number, h12: number, h22: number) {
  const t = 0.5 * Math.atan2(2 * h12, h11 - h22)
  const u: Vec2 = [Math.cos(t), Math.sin(t)], v: Vec2 = [-Math.sin(t), Math.cos(t)]
  const rayleigh = ([x, y]: Vec2) => h11 * x * x + 2 * h12 * x * y + h22 * y * y
  return rayleigh(u) <= rayleigh(v) ? { lower: rayleigh(u), upper: rayleigh(v), vector: u } : { lower: rayleigh(v), upper: rayleigh(u), vector: v }
}

/** Brute-force winding number of a + ib around a loop: unwrap atan2 over many uniform steps. */
function bruteWinding(coupling: Coupling, loop: Loop, steps = 200_000) {
  const angleAt = (theta: number) => {
    const [a, b] = couplingTerms(...loopPoint(loop, theta), coupling)
    return Math.atan2(b, a)
  }
  let total = 0
  let previous = angleAt(0)
  for (let j = 1; j <= steps; j++) {
    const angle = angleAt(TAU * j / steps)
    let step = angle - previous
    if (step > Math.PI) step -= TAU
    if (step < -Math.PI) step += TAU
    total += step
    previous = angle
  }
  return total / TAU
}

/** Brute-force Wilson loop with the Jacobi solver, uniform steps and a random sign on every eigenvector. */
function bruteWilson(coupling: Coupling, loop: Loop, steps = 40_000, seed = 7) {
  const random = lcg(seed)
  const vectors: Vec2[] = []
  for (let j = 0; j < steps; j++) {
    const { h11, h12, h22 } = vibronicMatrix(...loopPoint(loop, TAU * j / steps), coupling)
    const { vector } = jacobi(h11, h12, h22)
    const sign = random() < 0.5 ? -1 : 1
    vectors.push([sign * vector[0], sign * vector[1]])
  }
  let sign = 1
  for (let j = 0; j < steps; j++) {
    const a = vectors[j], b = vectors[(j + 1) % steps]
    if (a[0] * b[0] + a[1] * b[1] < 0) sign = -sign
  }
  return sign
}

const COUPLINGS: Coupling[] = [
  reducedCoupling(0), reducedCoupling(0.1), reducedCoupling(0.3),
  { K: 0.8, F: 1.3, G: 0.11 }, { K: 2.5, F: -0.7, G: 0.4 }, { K: 1.4, F: 0.9, G: -0.25 },
]

describe('adiabatic sheets', () => {
  it('match numerical diagonalisation of the 2 × 2 matrix at random geometries', () => {
    const random = lcg(11)
    for (const coupling of COUPLINGS) for (let n = 0; n < 400; n++) {
      const qx = 8 * random() - 4, qy = 8 * random() - 4
      const { h11, h12, h22 } = vibronicMatrix(qx, qy, coupling)
      const closed = adiabaticEnergies(qx, qy, coupling)
      const numeric = jacobi(h11, h12, h22)
      expect(closed.lower).toBeCloseTo(numeric.lower, 9)
      expect(closed.upper).toBeCloseTo(numeric.upper, 9)
      const model = diagonalise(h11, h12, h22)
      expect(model.lower).toBeCloseTo(numeric.lower, 9)
      expect(model.upper).toBeCloseTo(numeric.upper, 9)
    }
  })

  it('returns a normalised lower eigenvector that satisfies H v = E v and equals (cos α/2, sin α/2) up to sign', () => {
    const random = lcg(3)
    for (const coupling of COUPLINGS) for (let n = 0; n < 400; n++) {
      const qx = 8 * random() - 4, qy = 8 * random() - 4
      const { h11, h12, h22 } = vibronicMatrix(qx, qy, coupling)
      const [x, y] = lowerState(qx, qy, coupling)
      const energy = adiabaticEnergies(qx, qy, coupling).lower
      expect(Math.hypot(x, y)).toBeCloseTo(1, 12)
      expect(h11 * x + h12 * y - energy * x).toBeCloseTo(0, 9)
      expect(h12 * x + h22 * y - energy * y).toBeCloseTo(0, 9)
      const alpha = mixingAngle(qx, qy, coupling)
      expect(Math.abs(x * Math.cos(alpha / 2) + y * Math.sin(alpha / 2))).toBeCloseTo(1, 9)
    }
  })

  it('is the matrix of essay equation 1 written out in polar form, with the standard k, g convention G = g/2', () => {
    // Independent of every model function except the one under test. H = ½Kρ²·1 − (a σz + b σx) with
    // a + ib = Fρ e^{iφ} + Gρ² e^{−2iφ}. In the complex electronic basis the off-diagonal element is
    // kρ e^{iχ} + ½gρ² e^{−2iχ} (H. Köppel, Heidelberg lecture notes, section B.5), so F = k and G = g/2,
    // and the radicand k²ρ² + ¼g²ρ⁴ + gkρ³ cos 3χ vanishes at ρ = 2k/g = F/G, the radius quoted in the
    // abstract of Zwanziger & Grant, J. Chem. Phys. 87, 2954 (1987).
    const random = lcg(29)
    for (const coupling of COUPLINGS) for (let n = 0; n < 200; n++) {
      const rho = 4 * random(), phi = TAU * random()
      const { K, F, G } = coupling
      const a = F * rho * Math.cos(phi) + G * rho * rho * Math.cos(2 * phi)
      const b = F * rho * Math.sin(phi) - G * rho * rho * Math.sin(2 * phi)
      const { h11, h12, h22 } = vibronicMatrix(rho * Math.cos(phi), rho * Math.sin(phi), coupling)
      expect(h11).toBeCloseTo(0.5 * K * rho * rho - a, 10)
      expect(h22).toBeCloseTo(0.5 * K * rho * rho + a, 10)
      expect(h12).toBeCloseTo(-b, 10)
      const k = F, g = 2 * G
      const radicand = k * k * rho * rho + 0.25 * g * g * rho ** 4 + g * k * rho ** 3 * Math.cos(3 * phi)
      expect(jacobi(h11, h12, h22).upper - jacobi(h11, h12, h22).lower).toBeCloseTo(2 * Math.sqrt(radicand), 9)
      // The lower state of that literal matrix is (cos α/2, sin α/2) with α = arg(a + ib).
      const alpha = Math.atan2(b, a), vector = jacobi(h11, h12, h22).vector
      expect(Math.abs(vector[0] * Math.cos(alpha / 2) + vector[1] * Math.sin(alpha / 2))).toBeCloseTo(1, 9)
    }
    const zg = { k: 1.3, g: 0.22 }
    expect(conicalIntersections({ K: 0.8, F: zg.k, G: zg.g / 2 })[1].rho).toBeCloseTo(2 * zg.k / zg.g, 12)
  })

  it('reduces to the Mexican hat ½Kρ² ± Fρ when G = 0: trough at F/K, depth F²/2K', () => {
    // Bersuker, The Jahn–Teller Effect (2006), section 3.2: ρ₀ = |F_E|/K_E and E_JT = F_E²/2K_E.
    const coupling = { K: 0.8, F: 1.3, G: 0 }
    const { troughRadius, stabilisation, barrier, wells, saddles } = stationaryPoints(coupling)
    expect(troughRadius).toBeCloseTo(1.625, 12)
    expect(stabilisation).toBeCloseTo(1.05625, 12)
    expect(barrier).toBe(0)
    expect(wells.rho).toBe(saddles.rho)
    for (const phi of [0, 0.4, 2.2, 5.1]) {
      expect(sheetEnergy(troughRadius, phi, coupling, -1)).toBeCloseTo(-stabilisation, 12)
      expect(sheetEnergy(2 * troughRadius, phi, coupling, -1)).toBeCloseTo(0, 12)
      for (const d of [-1e-3, 1e-3]) expect(sheetEnergy(troughRadius + d, phi, coupling, -1)).toBeGreaterThan(-stabilisation)
    }
    // In the Lab's reduction the trough is 1 ρ₀ out and 1 E_JT deep, and the brim returns to zero at 2 ρ₀.
    const reduced = stationaryPoints(reducedCoupling(0))
    expect(reduced.troughRadius).toBe(1)
    expect(sheetEnergy(1, 1.7, reducedCoupling(0), -1) / reduced.stabilisation).toBeCloseTo(-1, 12)
    expect(sheetEnergy(2, 1.7, reducedCoupling(0), -1)).toBeCloseTo(0, 12)
  })

  it('is invariant under the three-fold axis and the mirror Qy → −Qy', () => {
    const random = lcg(5)
    for (const coupling of COUPLINGS) for (let n = 0; n < 100; n++) {
      const rho = 4 * random(), phi = TAU * random()
      for (const sheet of [-1, 1] as const) {
        const here = sheetEnergy(rho, phi, coupling, sheet)
        expect(sheetEnergy(rho, phi + TAU / 3, coupling, sheet)).toBeCloseTo(here, 10)
        expect(sheetEnergy(rho, -phi, coupling, sheet)).toBeCloseTo(here, 10)
      }
    }
  })

  it('scales with K and F: lengths in F/K and energies in F²/K with g = G/K', () => {
    const coupling = { K: 0.8, F: 1.3, G: 0.11 }
    const length = coupling.F / coupling.K, energy = coupling.F ** 2 / coupling.K
    const reduced = reducedCoupling(coupling.G / coupling.K)
    for (const [x, phi] of [[0.3, 0.2], [1, 1.9], [2.7, 4.4]]) for (const sheet of [-1, 1] as const) {
      expect(sheetEnergy(x * length, phi, coupling, sheet) / energy).toBeCloseTo(sheetEnergy(x, phi, reduced, sheet), 12)
    }
  })
})

describe('wells, saddles and the barrier', () => {
  /** Valley floor e(φ) = min over ρ of E₋(ρ, φ), by a dense scan and golden-section refinement. */
  function valleyFloor(coupling: Coupling, phi: number) {
    let best = 0, bestEnergy = Infinity
    const top = 6 * Math.abs(coupling.F) / (coupling.K - 2 * Math.abs(coupling.G))
    for (let i = 0; i <= 600; i++) {
      const rho = top * i / 600, energy = sheetEnergy(rho, phi, coupling, -1)
      if (energy < bestEnergy) { best = rho; bestEnergy = energy }
    }
    let lo = Math.max(0, best - top / 600), hi = best + top / 600
    const ratio = (Math.sqrt(5) - 1) / 2
    for (let k = 0; k < 80; k++) {
      const a = hi - ratio * (hi - lo), b = lo + ratio * (hi - lo)
      if (sheetEnergy(a, phi, coupling, -1) < sheetEnergy(b, phi, coupling, -1)) hi = b
      else lo = a
    }
    const rho = 0.5 * (lo + hi)
    return { rho, energy: sheetEnergy(rho, phi, coupling, -1) }
  }

  it('agree with a brute-force valley-floor search: ρ = F/(K ∓ 2G), E = −F²/2(K ∓ 2G)', () => {
    // Bersuker (2006), section 3.2: three minima and three saddles alternate around the warped trough.
    for (const coupling of COUPLINGS.filter(c => c.G !== 0)) {
      const closed = stationaryPoints(coupling)
      const floor = Array.from({ length: 720 }, (_, i) => ({ phi: TAU * i / 720, ...valleyFloor(coupling, TAU * i / 720) }))
      const lowest = floor.reduce((a, b) => b.energy < a.energy ? b : a)
      const highest = floor.reduce((a, b) => b.energy > a.energy ? b : a)
      expect(lowest.energy).toBeCloseTo(closed.wells.energy, 9)
      expect(lowest.rho).toBeCloseTo(closed.wells.rho, 5)
      expect(highest.energy).toBeCloseTo(closed.saddles.energy, 9)
      expect(highest.rho).toBeCloseTo(closed.saddles.rho, 5)
      expect(highest.energy - lowest.energy).toBeCloseTo(closed.barrier, 9)
      const offAxis = (phi: number, angles: number[]) => Math.min(...angles.map(a => Math.abs(Math.atan2(Math.sin(phi - a), Math.cos(phi - a)))))
      expect(offAxis(lowest.phi, closed.wells.angles)).toBeLessThan(1e-9)
      expect(offAxis(highest.phi, closed.saddles.angles)).toBeLessThan(1e-9)
      // Three wells and three saddles: the floor has exactly three local minima and three local maxima.
      let minima = 0, maxima = 0
      for (let i = 0; i < 720; i++) {
        const before = floor[(i + 719) % 720].energy, here = floor[i].energy, after = floor[(i + 1) % 720].energy
        if (here < before && here <= after) minima += 1
        if (here > before && here >= after) maxima += 1
      }
      expect(minima).toBe(3)
      expect(maxima).toBe(3)
    }
  })

  it('are stationary points with the right Hessian signature, by finite differences on the matrix eigenvalue', () => {
    const lower = (qx: number, qy: number, coupling: Coupling) => {
      const { h11, h12, h22 } = vibronicMatrix(qx, qy, coupling)
      return jacobi(h11, h12, h22).lower
    }
    for (const coupling of COUPLINGS.filter(c => c.G !== 0)) {
      const closed = stationaryPoints(coupling)
      const check = (rho: number, phi: number, signature: [number, number]) => {
        const qx = rho * Math.cos(phi), qy = rho * Math.sin(phi), h = 1e-4
        const e = (dx: number, dy: number) => lower(qx + dx, qy + dy, coupling)
        expect((e(h, 0) - e(-h, 0)) / (2 * h)).toBeCloseTo(0, 6)
        expect((e(0, h) - e(0, -h)) / (2 * h)).toBeCloseTo(0, 6)
        const xx = (e(h, 0) - 2 * e(0, 0) + e(-h, 0)) / h ** 2, yy = (e(0, h) - 2 * e(0, 0) + e(0, -h)) / h ** 2
        const xy = (e(h, h) - e(h, -h) - e(-h, h) + e(-h, -h)) / (4 * h ** 2)
        const mean = 0.5 * (xx + yy), spread = Math.hypot(0.5 * (xx - yy), xy)
        expect(Math.sign(mean - spread)).toBe(signature[0])
        expect(Math.sign(mean + spread)).toBe(signature[1])
      }
      for (const phi of closed.wells.angles) check(closed.wells.rho, phi, [1, 1])
      for (const phi of closed.saddles.angles) check(closed.saddles.rho, phi, [-1, 1])
    }
  })

  it('reproduces the numbers quoted for the Lab presets, in units of ρ₀ and E_JT', () => {
    const inUnits = (g: number) => {
      const s = stationaryPoints(reducedCoupling(g))
      return { wellRho: s.wells.rho, well: s.wells.energy / s.stabilisation, saddleRho: s.saddles.rho, saddle: s.saddles.energy / s.stabilisation, barrier: s.barrier / s.stabilisation }
    }
    const gentle = inUnits(0.1)
    expect(gentle.wellRho).toBeCloseTo(1.25, 12)
    expect(gentle.well).toBeCloseTo(-1.25, 12)
    expect(gentle.saddleRho).toBeCloseTo(0.8333, 4)
    expect(gentle.saddle).toBeCloseTo(-0.8333, 4)
    expect(gentle.barrier).toBeCloseTo(0.4167, 4)
    const strong = inUnits(0.3)
    expect(strong.wellRho).toBeCloseTo(2.5, 12)
    expect(strong.well).toBeCloseTo(-2.5, 12)
    expect(strong.saddleRho).toBeCloseTo(0.625, 12)
    expect(strong.saddle).toBeCloseTo(-0.625, 12)
    expect(strong.barrier).toBeCloseTo(1.875, 12)
  })

  it('obeys Bersuker’s barrier formula δ = 4E|G|/(K + 2|G|) and vanishes linearly as G → 0', () => {
    for (const coupling of COUPLINGS.filter(c => c.G !== 0)) {
      const { barrier, wells } = stationaryPoints(coupling)
      expect(barrier).toBeCloseTo(4 * -wells.energy * Math.abs(coupling.G) / (coupling.K + 2 * Math.abs(coupling.G)), 12)
      expect(barrier).toBeCloseTo(2 * coupling.F ** 2 * Math.abs(coupling.G) / (coupling.K ** 2 - 4 * coupling.G ** 2), 12)
    }
    // Limiting case: free pseudorotation. For small g the barrier is 4g E_JT and the wells fall back onto the trough.
    for (const g of [1e-3, 1e-4, 1e-5]) {
      const s = stationaryPoints(reducedCoupling(g))
      expect(s.barrier / s.stabilisation / (4 * g)).toBeCloseTo(1, 4)
      expect(s.wells.rho - 1).toBeCloseTo(2 * g, 4)
      expect(1 - s.saddles.rho).toBeCloseTo(2 * g, 4)
    }
  })
})

describe('conical intersections', () => {
  const gap = (qx: number, qy: number, coupling: Coupling) => {
    const { h11, h12, h22 } = vibronicMatrix(qx, qy, coupling)
    const { lower, upper } = jacobi(h11, h12, h22)
    return upper - lower
  }

  it('finds exactly four degeneracies within 4.2 ρ₀ at g = 0.3, and one at g = 0, by scanning the gap', () => {
    for (const g of [0, 0.3]) {
      const coupling = reducedCoupling(g)
      const predicted = conicalIntersections(coupling).filter(point => point.rho <= 4.2)
      expect(predicted.length).toBe(g ? 4 : 1)
      const hits = predicted.map(() => 0)
      for (let i = -210; i <= 210; i++) for (let j = -210; j <= 210; j++) {
        const qx = i * 0.02, qy = j * 0.02
        if (Math.hypot(qx, qy) > 4.2 || gap(qx, qy, coupling) > 0.05) continue
        const nearest = predicted.findIndex(point => Math.hypot(point.qx - qx, point.qy - qy) < 0.05)
        expect(nearest).toBeGreaterThanOrEqual(0)
        hits[nearest] += 1
      }
      for (const count of hits) expect(count).toBeGreaterThan(0)
      for (const point of predicted) {
        expect(gap(point.qx, point.qy, coupling)).toBeCloseTo(0, 9)
        const energies = adiabaticEnergies(point.qx, point.qy, coupling)
        expect(energies.lower).toBeCloseTo(point.energy, 9)
        expect(energies.upper).toBeCloseTo(point.energy, 9)
      }
    }
  })

  it('places the outer three at ρ = F/G on the saddle rays, at energy ½K(F/G)² = E_JT/g²', () => {
    // Zwanziger & Grant, J. Chem. Phys. 87, 2954 (1987): three further intersections of the E ⊗ e
    // surfaces appear once quadratic coupling is included.
    const coupling = reducedCoupling(0.3)
    const [centre, ...outer] = conicalIntersections(coupling)
    expect(centre).toMatchObject({ qx: 0, qy: 0, energy: 0, charge: 1 })
    expect(outer.length).toBe(3)
    const { saddles, stabilisation } = stationaryPoints(coupling)
    outer.forEach((point, k) => {
      expect(point.rho).toBeCloseTo(3.3333, 4)
      expect(point.phi).toBeCloseTo(saddles.angles[k], 12)
      expect(point.energy / stabilisation).toBeCloseTo(11.111, 3)
      expect(point.charge).toBe(-1)
    })
    const gentle = conicalIntersections(reducedCoupling(0.1))[1]
    expect(gentle.rho).toBeCloseTo(10, 12)
    expect(gentle.energy / stationaryPoints(reducedCoupling(0.1)).stabilisation).toBeCloseTo(100, 9)
    // Negative FG swaps wells and saddles, and the outer cones follow the saddles.
    const flipped = { K: 1.4, F: 0.9, G: -0.25 }
    conicalIntersections(flipped).slice(1).forEach((point, k) => {
      expect(point.phi).toBeCloseTo(stationaryPoints(flipped).saddles.angles[k], 12)
      expect(gap(point.qx, point.qy, flipped)).toBeCloseTo(0, 9)
    })
  })

  it('are cones: the gap grows linearly with distance, three times faster across an outer cone than along its ray', () => {
    const coupling = reducedCoupling(0.3)
    for (const d of [1e-2, 1e-3]) {
      expect(gap(d, 0, coupling) / d).toBeCloseTo(2, 1)
      expect(gap(0, d, coupling) / d).toBeCloseTo(2, 1)
      const outer = conicalIntersections(coupling)[2]
      expect(outer.phi).toBeCloseTo(Math.PI, 12)
      expect(gap(outer.qx - d, 0, coupling) / d).toBeCloseTo(2, 1)
      expect(gap(outer.qx, d, coupling) / d).toBeCloseTo(6, 1)
    }
  })
})

describe('geometric phase', () => {
  const hat = reducedCoupling(0), warped = reducedCoupling(0.3)
  const cases: { name: string; coupling: Coupling; loop: Loop; count: number; winding: number }[] = [
    { name: 'small loop about the central cone', coupling: hat, loop: { radius: 0.2, offset: 0 }, count: 1, winding: 1 },
    { name: 'trough loop', coupling: hat, loop: { radius: 1, offset: 0 }, count: 1, winding: 1 },
    { name: 'loop that misses the cone', coupling: hat, loop: { radius: 0.8, offset: 1.6 }, count: 0, winding: 0 },
    { name: 'trough loop on the warped surface', coupling: reducedCoupling(0.1), loop: { radius: 1, offset: 0 }, count: 1, winding: 1 },
    { name: 'wide loop around four cones', coupling: warped, loop: { radius: 3.7, offset: 0 }, count: 4, winding: -2 },
    { name: 'loop around one outer cone', coupling: warped, loop: { radius: 1.6, offset: 2 }, count: 1, winding: -1 },
    { name: 'loop around the central and one outer cone', coupling: warped, loop: { radius: 2.2, offset: 1.7 }, count: 2, winding: 0 },
    { name: 'loop just inside the outer cones', coupling: warped, loop: { radius: 3.3, offset: 0 }, count: 1, winding: 1 },
    { name: 'loop just outside the outer cones', coupling: warped, loop: { radius: 3.35, offset: 0 }, count: 4, winding: -2 },
  ]

  it('is π for an odd number of enclosed cones and 0 for an even number', () => {
    // Herzberg & Longuet-Higgins, Discuss. Faraday Soc. 35, 77 (1963): a real electronic wavefunction
    // changes sign when carried once around a conical intersection.
    for (const { name, coupling, loop, count, winding } of cases) {
      const wilson = wilsonLoop(coupling, loop)
      expect(wilson.phase, name).toBe(count % 2 ? Math.PI : 0)
      expect(wilson.signReversed, name).toBe(count % 2 === 1)
      expect(Math.abs(wilson.product), name).toBeGreaterThan(0.01)
      const enclosed = enclosedIntersections(coupling, loop)
      expect(enclosed.count, name).toBe(count)
      expect(enclosed.charge, name).toBe(winding)
    }
  })

  it('agrees with a brute-force Wilson loop that uses another eigen-solver and random eigenvector signs', () => {
    for (const { name, coupling, loop, count } of cases) for (const seed of [7, 8]) {
      expect(bruteWilson(coupling, loop, 40_000, seed), name).toBe(count % 2 ? -1 : 1)
    }
  })

  it('equals π times the winding number of the mixing angle, found by brute-force unwrapping', () => {
    for (const { name, coupling, loop, winding } of cases) {
      const brute = bruteWinding(coupling, loop)
      expect(brute, name).toBeCloseTo(winding, 6)
      const profile = loopProfile(coupling, loop)
      expect(profile.winding, name).toBe(winding)
      expect(profile.netTurn, name).toBeCloseTo(Math.PI * winding, 9)
      expect(profile.phase, name).toBe(Math.abs(winding) % 2 ? Math.PI : 0)
      expect(Math.sign(profile.product), name).toBe(Math.abs(winding) % 2 ? -1 : 1)
    }
  })

  it('turns the trough eigenvector at half the rate of the nuclei: overlap cos(φ/2)', () => {
    // Longuet-Higgins, Öpik, Pryce & Sack, Proc. R. Soc. A 244, 1 (1958): the electronic factor is
    // double-valued in φ, which forces half-odd-integer pseudorotation quantum numbers.
    for (const radius of [0.2, 1, 2.6]) {
      const profile = loopProfile(hat, { radius, offset: 0 }, 360)
      profile.overlaps.forEach((overlap, j) => {
        expect(overlap).toBeCloseTo(Math.cos(profile.thetas[j] / 2), 10)
        expect(overlap).toBeCloseTo(Math.cos(profile.turns[j]), 12)
        expect(profile.turns[j]).toBeCloseTo(profile.thetas[j] / 2, 10)
      })
      for (const theta of [0.1234, 1, Math.PI / 3, 2.5, 5.9]) expect(carriedState(profile, theta).overlap).toBeCloseTo(Math.cos(theta / 2), 10)
      expect(carriedState(profile, TAU / 3).overlap).toBeCloseTo(0.5, 10)
      expect(carriedState(profile, Math.PI).overlap).toBeCloseTo(0, 10)
      expect(carriedState(profile, TAU).overlap).toBeCloseTo(-1, 10)
      expect(carriedState(profile, TAU).turn * 360 / TAU).toBeCloseTo(180, 9)
    }
  })

  it('keeps overlap = cos(turn) and a half-way overlap of zero on the warped trough', () => {
    for (const g of [0.05, 0.1, 0.2, 0.3]) {
      const profile = loopProfile(reducedCoupling(g), { radius: 1, offset: 0 })
      profile.overlaps.forEach((overlap, j) => expect(overlap).toBeCloseTo(Math.cos(profile.turns[j]), 12))
      expect(carriedState(profile, Math.PI).overlap).toBeCloseTo(0, 10)
      expect(carriedState(profile, TAU).overlap).toBeCloseTo(-1, 10)
    }
  })

  it('swings 15° and returns when the loop misses the cone, and makes one full turn around four cones', () => {
    const missed = loopProfile(hat, { radius: 0.8, offset: 1.6 })
    expect(Math.min(...missed.overlaps)).toBeCloseTo(Math.cos(TAU / 24), 4)
    expect(Math.min(...missed.overlaps)).toBeCloseTo(0.9659, 4)
    expect(Math.max(...missed.turns.map(Math.abs)) * 360 / TAU).toBeCloseTo(15, 2)
    expect(missed.overlaps[missed.steps]).toBeCloseTo(1, 12)
    expect(missed.netTurn).toBeCloseTo(0, 9)
    const wide = loopProfile(warped, { radius: 3.7, offset: 0 })
    expect(wide.netTurn * 360 / TAU).toBeCloseTo(-360, 6)
    expect(Math.min(...wide.overlaps)).toBeCloseTo(-1, 3)
    expect(wide.overlaps[wide.steps]).toBeCloseTo(1, 9)
    expect(carriedState(wide, Math.PI).overlap).toBeCloseTo(-1, 9)
    const outer = loopProfile(warped, { radius: 1.6, offset: 2 })
    expect(outer.netTurn * 360 / TAU).toBeCloseTo(-180, 6)
    expect(outer.overlaps[outer.steps]).toBeCloseTo(-1, 9)
  })

  it('samples the loop on the closed-form sheets and stays continuous between nodes', () => {
    for (const { coupling, loop } of cases) {
      const profile = loopProfile(coupling, loop, 360)
      expect(profile.thetas.length).toBe(361)
      profile.points.forEach(([qx, qy], j) => {
        const { h11, h12, h22 } = vibronicMatrix(qx, qy, coupling)
        expect(profile.lower[j]).toBeCloseTo(jacobi(h11, h12, h22).lower, 9)
        expect(profile.upper[j]).toBeCloseTo(jacobi(h11, h12, h22).upper, 9)
      })
      for (let j = 1; j <= 360; j++) {
        const a = profile.states[j - 1], b = profile.states[j]
        expect(a[0] * b[0] + a[1] * b[1]).toBeGreaterThan(0)
      }
      expect(loopProfile(coupling, loop, 360)).toBe(profile)
      for (const theta of [0, 0.5, 2, 4.4, TAU]) {
        const carried = carriedState(profile, theta)
        expect(carried.overlap).toBeCloseTo(Math.cos(carried.turn), 12)
        expect(Math.hypot(...carried.state)).toBeCloseTo(1, 12)
      }
    }
  })

  it('follows Berry’s half-solid-angle rule when a time-odd term opens the cone', () => {
    // Berry, Proc. R. Soc. A 392, 45 (1984): for a two-level system the phase is half the solid angle
    // the loop subtends at the degeneracy. Check with a complex Wilson loop on H = −(aσz + bσx) + mσy.
    const complexPhase = (strength: number, m: number, steps = 20_000) => {
      let re = 1, im = 0
      const vector = (theta: number) => {
        const a = strength * Math.cos(theta), b = strength * Math.sin(theta), n = Math.hypot(a, b, m)
        const scale = Math.hypot(b, m, n - a)
        return { x: [b / scale, m / scale], y: (n - a) / scale }
      }
      let previous = vector(0)
      for (let j = 1; j <= steps; j++) {
        const next = vector(TAU * (j % steps) / steps)
        // ⟨previous|next⟩ with a complex first component and a real second component.
        const dotRe = previous.x[0] * next.x[0] + previous.x[1] * next.x[1] + previous.y * next.y
        const dotIm = previous.x[0] * next.x[1] - previous.x[1] * next.x[0]
        ;[re, im] = [re * dotRe - im * dotIm, re * dotIm + im * dotRe]
        previous = next
      }
      return Math.abs(Math.atan2(im, re))
    }
    for (const [strength, m] of [[1, 1], [1, 0.25], [2, 0.5], [0.7, 3]]) {
      expect(complexPhase(strength, m)).toBeCloseTo(openedConePhase(strength, m), 5)
    }
    expect(openedConePhase(1, 1) * 360 / TAU).toBeCloseTo(52.72, 2)
    expect(openedConePhase(1, 0)).toBe(Math.PI)
    expect(complexPhase(1, 1e-6)).toBeCloseTo(Math.PI, 5)
    expect(openedConePhase(1, 1e9)).toBeCloseTo(0, 8)
  })

  it('keeps Lab loops on the stage by shrinking the radius only', () => {
    expect(fitLoop(1, 0)).toEqual({ radius: 1, offset: 0 })
    expect(fitLoop(3.8, 0.2)).toEqual({ radius: 3.8, offset: 0.2 })
    expect(fitLoop(3.8, 2.4).radius).toBeCloseTo(1.6, 12)
    expect(fitLoop(3.8, 2.4).offset).toBe(2.4)
  })
})

describe('X₃ distortion', () => {
  const zs: Vec2[] = [0, TAU / 3, 2 * TAU / 3].map(angle => [Math.cos(angle), Math.sin(angle)])

  it('carries no translation, rotation or breathing and is normalised to ρ²', () => {
    const random = lcg(19)
    for (let n = 0; n < 200; n++) {
      const qx = 4 * random() - 2, qy = 4 * random() - 2
      const moves = trimerDisplacements(qx, qy)
      expect(moves.reduce((sum, d) => sum + d[0], 0)).toBeCloseTo(0, 12)
      expect(moves.reduce((sum, d) => sum + d[1], 0)).toBeCloseTo(0, 12)
      expect(moves.reduce((sum, d, k) => sum + zs[k][0] * d[1] - zs[k][1] * d[0], 0)).toBeCloseTo(0, 12)
      expect(moves.reduce((sum, d, k) => sum + zs[k][0] * d[0] + zs[k][1] * d[1], 0)).toBeCloseTo(0, 12)
      expect(moves.reduce((sum, d) => sum + d[0] ** 2 + d[1] ** 2, 0)).toBeCloseTo(qx * qx + qy * qy, 12)
    }
  })

  it('moves each atom once around its own site, on a circle of radius ρ/√3, per circuit of the trough', () => {
    const rho = 0.8, steps = 360
    for (const k of [0, 1, 2]) {
      let swept = 0
      let previous = trimerDisplacements(rho, 0)[k]
      for (let i = 1; i <= steps; i++) {
        const phi = TAU * i / steps
        const d = trimerDisplacements(rho * Math.cos(phi), rho * Math.sin(phi))[k]
        expect(Math.hypot(d[0], d[1])).toBeCloseTo(rho / Math.sqrt(3), 12)
        swept += Math.atan2(previous[0] * d[1] - previous[1] * d[0], previous[0] * d[0] + previous[1] * d[1])
        previous = d
      }
      // One turn, in the sense opposite to Q.
      expect(swept / TAU).toBeCloseTo(-1, 9)
    }
  })

  it('transforms like (Qx, Qy): turning Q by 120° turns the whole distorted molecule by 120°', () => {
    const rotate = ([x, y]: Vec2, angle: number): Vec2 => [x * Math.cos(angle) - y * Math.sin(angle), x * Math.sin(angle) + y * Math.cos(angle)]
    for (const [qx, qy] of [[0.7, 0.2], [-0.3, 0.9], [0.1, -1.4]]) {
      const before = trimerDisplacements(qx, qy)
      const after = trimerDisplacements(...rotate([qx, qy], TAU / 3))
      after.forEach((d, k) => {
        const expected = rotate(before[(k + 2) % 3], TAU / 3)
        expect(d[0]).toBeCloseTo(expected[0], 12)
        expect(d[1]).toBeCloseTo(expected[1], 12)
      })
      const mirrored = trimerDisplacements(qx, -qy)
      expect(mirrored[0][0]).toBeCloseTo(before[0][0], 12)
      expect(mirrored[0][1]).toBeCloseTo(-before[0][1], 12)
      expect(mirrored[1][0]).toBeCloseTo(before[2][0], 12)
      expect(mirrored[1][1]).toBeCloseTo(-before[2][1], 12)
    }
  })

  it('changes the sides by −Q, +Q/2, +Q/2 to first order along Qx', () => {
    const q = 1e-4
    const { sides } = trimerShape(q, 0, 1)
    expect((sides[0] - Math.sqrt(3)) / q).toBeCloseTo(-1, 3)
    expect((sides[1] - Math.sqrt(3)) / q).toBeCloseTo(0.5, 3)
    expect((sides[2] - Math.sqrt(3)) / q).toBeCloseTo(0.5, 3)
  })

  it('goes acute, obtuse, acute… three times per circuit of the trough', () => {
    let previous = 0, changes = 0
    for (let i = 0; i < 720; i++) {
      const phi = TAU * (i + 0.5) / 720
      const { angles } = trimerShape(Math.cos(phi), Math.sin(phi), 0.3)
      expect(angles[0] + angles[1] + angles[2]).toBeCloseTo(180, 9)
      // The odd angle out is the one furthest from 60°: smaller for an acute, larger for an obtuse triangle.
      const odd = angles.reduce((a, b) => Math.abs(b - 60) > Math.abs(a - 60) ? b : a)
      const kind = Math.sign(odd - 60)
      if (previous && kind !== previous) changes += 1
      previous = kind
    }
    expect(changes).toBe(6)
    for (const k of [0, 1, 2]) {
      const acute = trimerShape(Math.cos(k * TAU / 3), Math.sin(k * TAU / 3), 0.3)
      expect(acute.angles[k]).toBeLessThan(60)
      expect(acute.angles[(k + 1) % 3]).toBeCloseTo(acute.angles[(k + 2) % 3], 10)
      const obtuse = trimerShape(Math.cos(Math.PI + k * TAU / 3), Math.sin(Math.PI + k * TAU / 3), 0.3)
      expect(obtuse.angles[k]).toBeGreaterThan(60)
      expect(obtuse.angles[(k + 1) % 3]).toBeCloseTo(obtuse.angles[(k + 2) % 3], 10)
    }
    expect(trimerShape(0, 0, 0.3).angles.every(angle => Math.abs(angle - 60) < 1e-9)).toBe(true)
  })
})
