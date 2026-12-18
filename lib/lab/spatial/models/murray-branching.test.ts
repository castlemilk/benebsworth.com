import { describe, expect, it } from 'vitest'
import {
  AORTA_RADIUS, ARTERIAL_SHEAR, BLOOD_VISCOSITY, CAPILLARY_RADIUS, DYE_TIME_MAX, EVEN_RADIUS_RATIO, INLET, MURRAY_EXPONENT,
  OUTLETS, SEGMENT_LENGTH,
  angleSweep, cheapestAngles, costAtRadiusRatio, dyeTime, dyeTipAdvance, evenTreeGeneration, forkState,
  metabolicConstant, murrayFlow, optimalExponent, optimalRadius, poiseuilleSpeed, powerPerLength, relativeCost,
  restingCirculation, wallShearStress, weightedFermatPoint, weightedLength, workedVessel,
  type Point,
} from './murray-branching'

const degrees = (radians: number) => (radians * 180) / Math.PI

/** Golden-section search for the minimum of a unimodal function: no derivative, no closed form. */
function goldenMinimum(f: (x: number) => number, lo: number, hi: number): number {
  const ratio = (Math.sqrt(5) - 1) / 2
  let a = lo
  let b = hi
  for (let i = 0; i < 200; i++) {
    const c = b - ratio * (b - a)
    const d = a + ratio * (b - a)
    if (f(c) < f(d)) b = d
    else a = c
  }
  return (a + b) / 2
}

/** Composite Simpson rule on [a, b] with an even number of panels. */
function simpson(f: (x: number) => number, a: number, b: number, panels = 400): number {
  const h = (b - a) / panels
  let sum = f(a) + f(b)
  for (let i = 1; i < panels; i++) sum += f(a + i * h) * (i % 2 === 0 ? 2 : 4)
  return (sum * h) / 3
}

describe('one vessel: pumping power against the upkeep of blood', () => {
  const mu = BLOOD_VISCOSITY
  const b = metabolicConstant(ARTERIAL_SHEAR, mu)

  it('finds the closed-form optimum radius by a derivative-free search', () => {
    for (const flow of [1e-9, 2.7e-6, 4e-5]) {
      const closed = optimalRadius(flow, mu, b)
      const searched = goldenMinimum(r => powerPerLength(flow, r, mu, b).total, closed / 5, closed * 5)
      expect(searched / closed).toBeCloseTo(1, 6)
      // The slope of the total cost vanishes there, and nowhere nearby.
      const h = closed * 1e-4
      const slope = (powerPerLength(flow, closed + h, mu, b).total - powerPerLength(flow, closed - h, mu, b).total) / (2 * h)
      const scale = powerPerLength(flow, closed, mu, b).total / closed
      expect(Math.abs(slope) / scale).toBeLessThan(1e-6)
    }
  })

  it('puts exactly one third of the minimum cost into pumping and two thirds into upkeep', () => {
    for (const flow of [1e-9, 2.7e-6, 4e-5]) {
      const cost = powerPerLength(flow, optimalRadius(flow, mu, b), mu, b)
      expect(cost.pumping / cost.volume).toBeCloseTo(0.5, 12)
      expect(cost.pumping / cost.total).toBeCloseTo(1 / 3, 12)
    }
    const unit = costAtRadiusRatio(1)
    expect(unit.pumping).toBeCloseTo(1 / 3, 15)
    expect(unit.volume).toBeCloseTo(2 / 3, 15)
    expect(unit.total).toBeCloseTo(1, 15)
  })

  it('carries a flow proportional to radius cubed at a wall shear stress √(bμ), whatever the size', () => {
    expect(Math.sqrt(b * mu)).toBeCloseTo(ARTERIAL_SHEAR, 12)
    for (const radius of [CAPILLARY_RADIUS, 1e-4, 2e-3, AORTA_RADIUS]) {
      const flow = murrayFlow(radius, mu, b)
      expect(optimalRadius(flow, mu, b) / radius).toBeCloseTo(1, 12)
      expect(wallShearStress(flow, radius, mu)).toBeCloseTo(ARTERIAL_SHEAR, 10)
      expect(murrayFlow(2 * radius, mu, b) / flow).toBeCloseTo(8, 12)
    }
  })

  it('agrees with quadrature of the Poiseuille profile: flow, wall shear and viscous dissipation', () => {
    const radius = 2e-3
    const flow = murrayFlow(radius, mu, b)
    // Volume flow is the integral of the speed over the cross-section.
    const integrated = simpson(rho => poiseuilleSpeed(rho, radius, flow) * 2 * Math.PI * rho, 0, radius)
    expect(integrated / flow).toBeCloseTo(1, 10)
    // Wall shear stress is μ times the slope of the profile at the wall.
    const h = radius * 1e-6
    const slope = (poiseuilleSpeed(radius, radius, flow) - poiseuilleSpeed(radius - h, radius, flow)) / h
    expect((-mu * slope) / wallShearStress(flow, radius, mu)).toBeCloseTo(1, 5)
    // Pumping power per metre is the viscous dissipation ∫ μ (dv/dρ)² dA, with no reference to pressure.
    const gradient = (rho: number) => (poiseuilleSpeed(rho + h, radius, flow) - poiseuilleSpeed(rho - h, radius, flow)) / (2 * h)
    const dissipation = simpson(rho => mu * gradient(rho) ** 2 * 2 * Math.PI * rho, 0, radius)
    expect(dissipation / powerPerLength(flow, radius, mu, b).pumping).toBeCloseTo(1, 6)
    // The same power is flow times pressure gradient, and the gradient is 2τ/r by force balance.
    expect((flow * (2 * ARTERIAL_SHEAR)) / radius / powerPerLength(flow, radius, mu, b).pumping).toBeCloseTo(1, 12)
  })

  it('pins the worked 2 mm artery and the two ends of the circulation', () => {
    const artery = workedVessel(2e-3)
    expect(artery.metabolic).toBeCloseTo(642.86, 2)
    expect(artery.flow * 1e6).toBeCloseTo(2.693, 3) // mL/s
    expect(artery.flow * 6e7).toBeCloseTo(161.6, 1) // mL/min
    expect(artery.meanSpeed).toBeCloseTo(0.2143, 4)
    expect(artery.meanSpeed).toBeCloseTo((ARTERIAL_SHEAR * 2e-3) / (4 * mu), 12)
    expect(artery.reynolds).toBeCloseTo(259.6, 1)
    expect(artery.entranceDiameters).toBeCloseTo(15.6, 1)
    expect(EVEN_RADIUS_RATIO * 2).toBeCloseTo(1.587, 3) // mm, each even daughter of a 2 mm parent
    expect(2 * (EVEN_RADIUS_RATIO * 2) ** 3).toBeCloseTo(2 ** 3, 12)
    expect(artery.pressureGradient).toBeCloseTo(1500, 9)
    expect(artery.pumpingPerLength * 1e3).toBeCloseTo(4.039, 3) // mW/m
    expect(artery.volumePerLength * 1e3).toBeCloseTo(8.078, 3)

    const rest = restingCirculation()
    expect(rest.hydraulicPower).toBeCloseTo(1.111, 3)
    expect(rest.upkeepFromPumping).toBeCloseTo(2.22, 2)
    expect(rest.upkeepPerLitre).toBeCloseTo(0.643, 3)
    expect(rest.upkeep).toBeCloseTo(3.214, 3)
    expect(rest.aortaMeanSpeed).toBeCloseTo(0.1698, 4)
    expect(rest.murrayAortaSpeed).toBeCloseTo(1.339, 3)
    expect(rest.aortaSpeedShortfall).toBeCloseTo(7.89, 2)
    expect(rest.aortaPoiseuilleShear).toBeCloseTo(0.190, 3)
    expect(rest.capillaryMeanSpeed * 1e3).toBeCloseTo(0.429, 3) // mm/s
    expect(workedVessel(AORTA_RADIUS).reynolds).toBeGreaterThan(10000)
  })

  it('has a flat minimum: ten per cent off in radius costs under five per cent', () => {
    expect(costAtRadiusRatio(0.9).total).toBeCloseTo(1.0481, 4)
    expect(costAtRadiusRatio(1.1).total).toBeCloseTo(1.0343, 4)
    expect(costAtRadiusRatio(0.8).total).toBeCloseTo(1.2405, 4)
    expect(costAtRadiusRatio(1.2).total).toBeCloseTo(1.1208, 4)
    // Curvature 8 at the minimum: the cost rises as 1 + 4ε² for a fractional radius error ε.
    const eps = 1e-3
    const curvature = (costAtRadiusRatio(1 + eps).total - 2 + costAtRadiusRatio(1 - eps).total) / (eps * eps)
    expect(curvature).toBeCloseTo(8, 3)
    for (let x = 0.5; x <= 2; x += 0.05) expect(costAtRadiusRatio(x).total).toBeGreaterThanOrEqual(1)
  })

  it('derives the radius exponent from the friction law: 3 for laminar flow, 7/3 for rough turbulent flow', () => {
    expect(optimalExponent(1, 4)).toBe(MURRAY_EXPONENT)
    expect(optimalExponent(2, 5)).toBeCloseTo(7 / 3, 15)
    // Check the laminar case against a search: the cheapest radius for 8× the flow is 2× as large.
    const r1 = goldenMinimum(r => powerPerLength(1e-6, r, mu, b).total, 1e-4, 1e-2)
    const r8 = goldenMinimum(r => powerPerLength(8e-6, r, mu, b).total, 1e-4, 1e-2)
    expect(r8 / r1).toBeCloseTo(2, 6)
    // And the turbulent case: cost A Q³ r⁻⁵ + b π r², so 2^(7/3) times the flow doubles the radius.
    const turbulent = (flow: number) => goldenMinimum(r => flow ** 3 * r ** -5 + r * r, 1e-3, 1e3)
    expect(turbulent(2 ** (7 / 3)) / turbulent(1)).toBeCloseTo(2, 6)
  })
})

describe('the radius rule at a fork', () => {
  it('shares the cube of the radius, widens the bed and slows the blood at an even Murray fork', () => {
    const fork = forkState({ split: 0.5, exponent: 3, offset: 0 })
    expect(EVEN_RADIUS_RATIO).toBeCloseTo(0.7937, 4)
    expect(fork.radius[0]).toBeCloseTo(EVEN_RADIUS_RATIO, 14)
    expect(fork.radius[1]).toBeCloseTo(EVEN_RADIUS_RATIO, 14)
    expect(fork.cubeSum).toBeCloseTo(1, 14)
    expect(fork.areaRatio).toBeCloseTo(2 ** (1 / 3), 14)
    expect(fork.areaRatio).toBeCloseTo(1.26, 3)
    expect(fork.speed[0]).toBeCloseTo(2 ** (-1 / 3), 14)
    expect(fork.shear[0]).toBeCloseTo(1, 14)
    expect(fork.pressureGradient[0]).toBeCloseTo(2 ** (1 / 3), 14)
    expect(fork.lengthExcess[0]).toBeCloseTo(0, 14)
  })

  it('keeps speed, wall shear or pressure gradient uniform for exponents 2, 3 and 4 respectively', () => {
    for (const split of [0.5, 0.63, 0.8, 0.9]) {
      const area = forkState({ split, exponent: 2, offset: 0 })
      const murray = forkState({ split, exponent: 3, offset: 0 })
      const conductance = forkState({ split, exponent: 4, offset: 0 })
      for (const i of [0, 1]) {
        expect(area.speed[i]).toBeCloseTo(1, 12)
        expect(murray.shear[i]).toBeCloseTo(1, 12)
        expect(conductance.pressureGradient[i]).toBeCloseTo(1, 12)
      }
      expect(area.areaRatio).toBeCloseTo(1, 12)
      expect(murray.cubeSum).toBeCloseTo(1, 12)
      // Flow is conserved whatever the rule: speed × area summed over the daughters is the parent's.
      for (const fork of [area, murray, conductance]) {
        expect(fork.speed[0] * fork.radius[0] ** 2 + fork.speed[1] * fork.radius[1] ** 2).toBeCloseTo(1, 12)
        expect(fork.share[0] + fork.share[1]).toBeCloseTo(1, 15)
      }
    }
  })

  it('prices each daughter against the minimum for its own flow', () => {
    for (const split of [0.5, 0.7, 0.9]) {
      for (const exponent of [2, 2.5, 3, 3.5, 4]) {
        const fork = forkState({ split, exponent, offset: 0 })
        for (const i of [0, 1]) {
          const direct = relativeCost(fork.share[i], fork.radius[i]).total / fork.share[i] ** (2 / 3)
          expect(direct).toBeCloseTo(costAtRadiusRatio(fork.radiusOverOptimum[i]).total, 12)
          expect(fork.lengthExcess[i]).toBeCloseTo(direct - 1, 12)
          expect(fork.lengthExcess[i]).toBeGreaterThanOrEqual(-1e-14)
        }
        // At the Murray radius a daughter costs share^(2/3) = radius² per unit length.
        expect(relativeCost(split, Math.cbrt(split)).total).toBeCloseTo(Math.cbrt(split) ** 2, 14)
      }
    }
  })

  it('pins the area-preserving and equal-gradient forks', () => {
    const area = forkState({ split: 0.5, exponent: 2, offset: 0 })
    expect(area.radius[0]).toBeCloseTo(Math.SQRT1_2, 14)
    expect(area.radiusOverOptimum[0]).toBeCloseTo(2 ** (-1 / 6), 14)
    expect(area.shear[0]).toBeCloseTo(Math.SQRT2, 13)
    expect(area.cubeSum).toBeCloseTo(Math.SQRT1_2, 13)
    // Each daughter costs 2^(5/3)/3 of its minimum, because there pumping has caught up with upkeep.
    expect(area.lengthExcess[0]).toBeCloseTo(2 ** (5 / 3) / 3 - 1, 13)
    expect(100 * area.lengthExcess[0]).toBeCloseTo(5.83, 2)
    const narrow = costAtRadiusRatio(2 ** (-1 / 6))
    expect(narrow.pumping).toBeCloseTo(narrow.volume, 14)
    expect(100 * area.excessRadii).toBeCloseTo(3.11, 2)
    // Most of the drop from +5.83 % per daughter to +3.11 % for the fork is the parent, which is
    // still the right size: left at the Murray junction (the origin, three equal segments) the fork
    // costs (1 + 2·2/3) / (1 + 2·2^(−2/3)) − 1 = +3.25 %; re-siting the junction saves only 0.14 points.
    const stayed = weightedLength([0, 0], [INLET, OUTLETS[0], OUTLETS[1]], area.cost) / area.bestCost - 1
    expect(stayed).toBeCloseTo((1 + 4 / 3) / (1 + 2 * 2 ** (-2 / 3)) - 1, 12)
    expect(100 * stayed).toBeCloseTo(3.25, 2)
    expect(stayed).toBeGreaterThan(area.excessRadii)
    expect(degrees(area.ownAngles[0])).toBeCloseTo(degrees(Math.acos(0.75)), 6)
    expect(degrees(area.ownAngles[0])).toBeCloseTo(41.41, 2)

    const gradient = forkState({ split: 0.5, exponent: 4, offset: 0 })
    expect(gradient.radius[0]).toBeCloseTo(2 ** -0.25, 14)
    expect(gradient.shear[0]).toBeCloseTo(2 ** -0.25, 13)
    expect(100 * gradient.lengthExcess[0]).toBeCloseTo(1.29, 2)
    expect(100 * (gradient.radiusOverOptimum[0] - 1)).toBeCloseTo(5.95, 2)
    expect(100 * (1 - area.radiusOverOptimum[0])).toBeCloseTo(10.91, 2)
    expect(evenTreeGeneration(10, 2).shear).toBeCloseTo(32, 9)
    expect(100 * gradient.excessRadii).toBeCloseTo(0.71, 2)

    const lopsided = forkState({ split: 0.9, exponent: 2, offset: 0 })
    expect(lopsided.radius[1]).toBeCloseTo(0.3162, 4)
    expect(lopsided.shear[1]).toBeCloseTo(3.162, 3)
    expect(100 * lopsided.lengthExcess[1]).toBeCloseTo(85.66, 2)
    expect(100 * lopsided.excessRadii).toBeCloseTo(9.34, 2)
  })

  it('compounds down an even tree: area-preserving vessels fall ever further from their optimum', () => {
    const expected: [number, number][] = [[1, 1.0583], [2, 1.2599], [3, 1.6667], [6, 5.5], [10, 33.93]]
    for (const [generation, ratio] of expected) {
      const vessel = evenTreeGeneration(generation, 2)
      expect(vessel.costRatio).toBeCloseTo(ratio, generation === 10 ? 2 : 4)
      expect(vessel.totalArea).toBeCloseTo(1, 12)
      expect(vessel.shear).toBeCloseTo(2 ** (generation / 2), 9)
    }
    for (const generation of [1, 5, 10, 30]) {
      const vessel = evenTreeGeneration(generation, 3)
      expect(vessel.costRatio).toBeCloseTo(1, 12)
      expect(vessel.shear).toBeCloseTo(1, 12)
      // In a Murray tree the total cross-section grows as fast as the radius shrinks.
      expect(vessel.totalArea * vessel.radius).toBeCloseTo(1, 10)
      expect(vessel.meanSpeed).toBeCloseTo(vessel.radius, 12)
    }
    expect(evenTreeGeneration(30, 3).totalArea).toBeCloseTo(1024, 6)
    expect(3 * Math.log2(AORTA_RADIUS / CAPILLARY_RADIUS)).toBeCloseTo(34.8, 1)
    expect(AORTA_RADIUS / CAPILLARY_RADIUS).toBeCloseTo(3125, 8)
  })
})

describe('the junction as a weighted Fermat point', () => {
  const terminals: Point[] = [INLET, OUTLETS[0], OUTLETS[1]]

  it('reproduces Murray\'s 37.5° either side, and the daughters\' walls meet the parent\'s', () => {
    const [theta1, theta2] = cheapestAngles(1, EVEN_RADIUS_RATIO ** 2, EVEN_RADIUS_RATIO ** 2)
    expect(degrees(theta1)).toBeCloseTo(37.467, 3)
    expect(theta2).toBeCloseTo(theta1, 14)
    expect(degrees(theta1 + theta2)).toBeCloseTo(74.935, 3)
    // cos θ = 2^(−1/3) = r₁/r₀, so a daughter of radius r₁ leaving at θ is exactly r₀ wide across the parent.
    expect(Math.cos(theta1)).toBeCloseTo(EVEN_RADIUS_RATIO, 14)
    const fork = forkState({ split: 0.5, exponent: 3, offset: 0 })
    expect(fork.junction[0]).toBeCloseTo(0, 9)
    expect(fork.junction[1]).toBeCloseTo(0, 9)
    for (const length of fork.lengths) expect(length).toBeCloseTo(SEGMENT_LENGTH, 9)
    expect(degrees(fork.angles[0])).toBeCloseTo(37.467, 3)
    expect(fork.excessTotal).toBeCloseTo(0, 12)
  })

  it('finds the same angles numerically as the cosine rule on the costs, for every sizing rule', () => {
    for (const split of [0.5, 0.6, 0.75, 0.9]) {
      for (const exponent of [2, 2.4, 3, 3.6, 4]) {
        const fork = forkState({ split, exponent, offset: 0 })
        const [theta1, theta2] = cheapestAngles(fork.cost[0], fork.cost[1], fork.cost[2])
        expect(fork.ownAngles[0]).toBeCloseTo(theta1, 9)
        expect(fork.ownAngles[1]).toBeCloseTo(theta2, 9)
        // Force balance at the junction: the three pulls c e sum to zero.
        let fx = 0
        let fy = 0
        terminals.forEach((terminal, i) => {
          const d = Math.hypot(terminal[0] - fork.ownJunction[0], terminal[1] - fork.ownJunction[1])
          fx += (fork.cost[i] * (terminal[0] - fork.ownJunction[0])) / d
          fy += (fork.cost[i] * (terminal[1] - fork.ownJunction[1])) / d
        })
        expect(Math.hypot(fx, fy)).toBeLessThan(1e-10)
        // With Murray radii the costs are r², which is the formula in Murray's second 1926 paper.
        if (exponent === 3) {
          const [r1, r2] = fork.radius
          expect(Math.cos(fork.ownAngles[0])).toBeCloseTo((1 + r1 ** 4 - r2 ** 4) / (2 * r1 * r1), 10)
          expect(Math.cos(fork.ownAngles[1])).toBeCloseTo((1 + r2 ** 4 - r1 ** 4) / (2 * r2 * r2), 10)
          expect(Math.cos(fork.ownAngles[0] + fork.ownAngles[1])).toBeCloseTo((1 - r1 ** 4 - r2 ** 4) / (2 * r1 * r1 * r2 * r2), 10)
        }
      }
    }
  })

  it('is a true minimum: no nearby junction, in or out of the plane, is cheaper', () => {
    for (const [split, exponent] of [[0.5, 3], [0.9, 3], [0.7, 2], [0.8, 4]]) {
      const fork = forkState({ split, exponent, offset: 0 })
      const here = weightedLength(fork.ownJunction, terminals, fork.cost)
      expect(here).toBeCloseTo(fork.ownCost, 12)
      for (let k = 0; k < 24; k++) {
        const angle = (2 * Math.PI * k) / 24
        for (const step of [1e-3, 0.05, 0.4]) {
          const moved: Point = [fork.ownJunction[0] + step * Math.cos(angle), fork.ownJunction[1] + step * Math.sin(angle)]
          expect(weightedLength(moved, terminals, fork.cost)).toBeGreaterThan(here)
        }
      }
      // Lifting the junction a distance h out of the plane lengthens every vessel.
      for (const h of [0.01, 0.2]) {
        const lifted = terminals.reduce((sum, terminal, i) =>
          sum + fork.cost[i] * Math.hypot(terminal[0] - fork.ownJunction[0], terminal[1] - fork.ownJunction[1], h), 0)
        expect(lifted).toBeGreaterThan(here)
      }
      // A coarse grid search over the whole triangle lands on the same point.
      let best = Infinity
      let bestPoint: Point = [0, 0]
      for (let x = -2.4; x <= 2; x += 0.02) {
        for (let y = -1.5; y <= 1.5; y += 0.02) {
          const value = weightedLength([x, y], terminals, fork.cost)
          if (value < best) { best = value; bestPoint = [x, y] }
        }
      }
      expect(Math.hypot(bestPoint[0] - fork.ownJunction[0], bestPoint[1] - fork.ownJunction[1])).toBeLessThan(0.03)
      expect(best).toBeGreaterThanOrEqual(here)
    }
  })

  it('returns a terminal when one vessel outpulls the other two there', () => {
    const point = weightedFermatPoint(terminals, [5, 1, 1])
    expect(point[0]).toBe(INLET[0])
    expect(point[1]).toBe(INLET[1])
  })

  it('sends a small side branch off steeply while the trunk barely turns', () => {
    const side = forkState({ split: 0.9, exponent: 3, offset: 0 })
    expect(side.radius[0]).toBeCloseTo(0.9655, 4)
    expect(side.radius[1]).toBeCloseTo(0.4642, 4)
    expect(side.areaRatio).toBeCloseTo(1.1476, 4)
    expect(degrees(side.ownAngles[0])).toBeCloseTo(12.158, 3)
    expect(degrees(side.ownAngles[1])).toBeCloseTo(65.677, 3)
    expect(degrees(side.ownAngles[0] + side.ownAngles[1])).toBeCloseTo(77.835, 3)
    expect(side.excessTotal).toBeCloseTo(0, 12)

    const pairs: [number, number, number][] = [[0.6, 31.64, 43.42], [0.7, 25.71, 49.73], [0.8, 19.4, 56.82], [0.99, 2.64, 80.41]]
    for (const [split, trunk, branch] of pairs) {
      const [theta1, theta2] = cheapestAngles(1, split ** (2 / 3), (1 - split) ** (2 / 3))
      expect(degrees(theta1)).toBeCloseTo(trunk, 2)
      expect(degrees(theta2)).toBeCloseTo(branch, 2)
    }
    // As the branch radius ε r₀ shrinks, cos θ₂ → (2/3) ε + ε²/2: the branch tends to a right angle.
    for (const epsilon of [0.1, 0.03, 0.01]) {
      const share = epsilon ** 3
      const [theta1, theta2] = cheapestAngles(1, (1 - share) ** (2 / 3), share ** (2 / 3))
      expect(Math.cos(theta2)).toBeCloseTo((2 * epsilon) / 3 + (epsilon * epsilon) / 2, 4)
      expect(degrees(theta1)).toBeLessThan(1)
      expect(degrees(theta2)).toBeGreaterThan(85)
    }
  })

  it('prices a forced angle: sliding the fork along the parent is cheap', () => {
    const pins: [number, number][] = [[-25, 1.9045], [-20, 1.117], [-10, 0.2404], [10, 0.1911], [20, 0.6992], [30, 1.4572]]
    for (const [offset, percent] of pins) {
      const fork = forkState({ split: 0.5, exponent: 3, offset })
      expect(100 * fork.excessAngle).toBeCloseTo(percent, 3)
      expect(fork.offset).toBeCloseTo(offset, 8)
      expect(degrees(fork.angles[0] + fork.angles[1])).toBeCloseTo(74.9346 + offset, 3)
      expect(fork.excessRadii).toBeCloseTo(0, 12)
      // The parent's axis is unchanged, so the slide is along x for the even fork.
      expect(fork.junction[1]).toBeCloseTo(0, 9)
    }
    const wide = forkState({ split: 0.5, exponent: 3, offset: 30 })
    expect(wide.junction[0]).toBeCloseTo(0.7833, 4)
    expect(degrees(wide.angles[0])).toBeCloseTo(52.467, 3)
    // Geometry check from the fixed outlet: tan θ = y / (x − slide).
    expect(Math.tan(wide.angles[0])).toBeCloseTo(OUTLETS[0][1] / (OUTLETS[0][0] - wide.junction[0]), 9)
  })

  it('reaches every offset the controls allow and splits the excess into radii and junction exactly', () => {
    for (let split = 0.5; split <= 0.9001; split += 0.05) {
      for (let exponent = 2; exponent <= 4.001; exponent += 0.25) {
        const base = forkState({ split, exponent, offset: 0 })
        expect(base.excessAngle).toBeCloseTo(0, 12)
        expect(base.excessRadii).toBeGreaterThanOrEqual(-1e-12)
        if (Math.abs(exponent - 3) > 0.01) expect(base.excessRadii).toBeGreaterThan(1e-4)
        for (const offset of [-25, -12, 7, 30]) {
          const fork = forkState({ split, exponent, offset })
          expect(fork.offset).toBeCloseTo(offset, 7)
          expect(fork.excessAngle).toBeGreaterThan(0)
          expect((1 + fork.excessRadii) * (1 + fork.excessAngle)).toBeCloseTo(1 + fork.excessTotal, 12)
          expect(fork.excessRadii).toBeCloseTo(base.excessRadii, 12)
          for (const length of fork.lengths) expect(length).toBeGreaterThan(0.9)
          expect(fork.totalCost).toBeCloseTo(fork.cost[0] * fork.lengths[0] + fork.cost[1] * fork.lengths[1] + fork.cost[2] * fork.lengths[2], 12)
        }
      }
    }
  })

  it('sweeps the angle between the daughters through a single minimum at the cheapest angle', () => {
    const sweep = angleSweep(0.5, 3, 45, 125, 1)
    expect(sweep.length).toBe(81)
    expect(100 * sweep[0].excess).toBeCloseTo(3.007, 3)
    expect(100 * sweep[80].excess).toBeCloseTo(3.591, 3)
    const lowest = sweep.reduce((best, sample) => sample.excess < best.excess ? sample : best)
    expect(lowest.angle).toBe(75)
    for (let i = 1; i < sweep.length; i++) {
      if (sweep[i].angle <= 75) expect(sweep[i].excess).toBeLessThan(sweep[i - 1].excess)
      else expect(sweep[i].excess).toBeGreaterThan(sweep[i - 1].excess)
    }
    // With the wrong radii the floor of the sweep is the radius penalty, at the angle those radii prefer.
    const area = angleSweep(0.5, 2, 45, 125, 1)
    const floor = area.reduce((best, sample) => sample.excess < best.excess ? sample : best)
    expect(floor.angle).toBe(83)
    expect(100 * floor.excess).toBeCloseTo(3.11, 2)
    expect(angleSweep(0.5, 2, 45, 125, 1)).toBe(area)
  })
})

describe('dye fronts', () => {
  it('advance at twice the mean speed and trace the Poiseuille profile', () => {
    expect(dyeTime(0)).toBe(0)
    expect(dyeTime(0.75)).toBeCloseTo(0.75, 15)
    expect(dyeTime(1)).toBe(DYE_TIME_MAX)
    expect(dyeTime(2)).toBe(DYE_TIME_MAX)
    expect(dyeTipAdvance(1, 0.75)).toBeCloseTo(1.5, 15)
    // In real units: after t = 0.75 r/U the axis of a tube has moved v(0) t = 1.5 r.
    const radius = 2e-3
    const artery = workedVessel(radius)
    const elapsed = (0.75 * radius) / artery.meanSpeed
    expect((poiseuilleSpeed(0, radius, artery.flow) * elapsed) / radius).toBeCloseTo(dyeTipAdvance(1, 0.75), 12)
    expect(poiseuilleSpeed(radius, radius, artery.flow)).toBe(0)
  })

  it('are the same shape in every vessel exactly when the wall shear is uniform', () => {
    const time = dyeTime(0.75)
    for (const split of [0.5, 0.9]) {
      const murray = forkState({ split, exponent: 3, offset: 0 })
      for (const i of [0, 1]) {
        // Tip advance in the daughter's own radii: 2 t × speed / radius = 2 t × shear.
        expect(dyeTipAdvance(murray.speed[i], time) / murray.radius[i]).toBeCloseTo(1.5, 12)
        expect(murray.speed[i] / murray.radius[i]).toBeCloseTo(murray.shear[i], 12)
      }
    }
    const area = forkState({ split: 0.5, exponent: 2, offset: 0 })
    expect(dyeTipAdvance(area.speed[0], time) / area.radius[0]).toBeCloseTo(1.5 * Math.SQRT2, 12)
    expect(dyeTipAdvance(area.speed[0], time) / area.radius[0]).toBeCloseTo(2.121, 3)
  })
})
