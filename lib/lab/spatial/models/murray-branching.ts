/**
 * Murray's law for a branching blood vessel.
 *
 * One vessel of radius r and length L carries a steady volume flow Q of a Newtonian fluid of
 * viscosity μ. Two running costs compete, both in watts:
 *
 *   pumping power   P_v = Q ΔP = 8 μ L Q² / (π r⁴)      (Hagen-Poiseuille, laminar, fully developed)
 *   blood upkeep    P_m = b π r² L                      (b in W/m³, the metabolic price of blood volume)
 *
 * Setting d(P_v + P_m)/dr = 0 gives r*⁶ = 16 μ Q² / (π² b), so Q = (π/4) √(b/μ) r*³, and at that radius
 * P_v = P_m / 2 exactly. The wall shear stress τ = 4 μ Q / (π r³) is then √(b μ) in every vessel.
 *
 * Everything dimensionless below is measured against the parent vessel at its own optimum: radii
 * in parent radii, flows as a share of the parent flow, and cost per unit length in units of the
 * parent's minimum cost per unit length C₀ = (3/2) b π r₀².
 *
 * Sign and angle conventions: flow runs from the inlet to the two outlets. Daughter 1 is the one
 * that takes the flow share `split`; branch angles θ₁ and θ₂ are unsigned and measured from the
 * forward direction of the parent's axis to each daughter's axis, so a daughter that continues
 * straight on has θ = 0 and the angle between the daughters is θ₁ + θ₂.
 */

export type Point = [number, number]

/** The exponent n in r₀ⁿ = r₁ⁿ + r₂ⁿ that Murray's cost minimum selects. */
export const MURRAY_EXPONENT = 3
/** Daughter radius over parent radius at an even Murray fork: 2^(−1/3). */
export const EVEN_RADIUS_RATIO = 2 ** (-1 / 3)

// ---------------------------------------------------------------------------------------------
// One vessel, SI units
// ---------------------------------------------------------------------------------------------

/** Radius (m) that minimises pumping plus upkeep for flow Q (m³/s), viscosity μ (Pa·s), b (W/m³). */
export function optimalRadius(flow: number, viscosity: number, metabolic: number): number {
  return ((16 * viscosity * flow * flow) / (Math.PI * Math.PI * metabolic)) ** (1 / 6)
}

/** Flow (m³/s) for which a vessel of radius r (m) is the cheapest: Q = (π/4) √(b/μ) r³. */
export function murrayFlow(radius: number, viscosity: number, metabolic: number): number {
  return (Math.PI / 4) * Math.sqrt(metabolic / viscosity) * radius ** 3
}

/** The two running costs per metre of vessel (W/m). */
export function powerPerLength(flow: number, radius: number, viscosity: number, metabolic: number) {
  const pumping = (8 * viscosity * flow * flow) / (Math.PI * radius ** 4)
  const volume = metabolic * Math.PI * radius * radius
  return { pumping, volume, total: pumping + volume }
}

/** Poiseuille wall shear stress (Pa): τ = 4 μ Q / (π r³). */
export function wallShearStress(flow: number, radius: number, viscosity: number): number {
  return (4 * viscosity * flow) / (Math.PI * radius ** 3)
}

/** Upkeep constant b (W/m³) implied by a uniform wall shear stress τ (Pa): b = τ² / μ. */
export function metabolicConstant(shear: number, viscosity: number): number {
  return (shear * shear) / viscosity
}

/** Poiseuille axial speed (m/s) at distance `radial` from the axis: 2U(1 − ρ²/r²), U = Q / (π r²). */
export function poiseuilleSpeed(radial: number, radius: number, flow: number): number {
  const mean = flow / (Math.PI * radius * radius)
  return 2 * mean * (1 - (radial * radial) / (radius * radius))
}

/** Representative values for the worked example. They are inputs, not predictions. */
export const BLOOD_VISCOSITY = 3.5e-3 // Pa·s, whole blood at high shear rate
export const BLOOD_DENSITY = 1060 // kg/m³
export const ARTERIAL_SHEAR = 1.5 // Pa, i.e. 15 dyn/cm²

/** A Murray vessel of radius `radius` (m) at the representative viscosity and wall shear stress. */
export function workedVessel(radius: number, shear = ARTERIAL_SHEAR, viscosity = BLOOD_VISCOSITY) {
  const metabolic = metabolicConstant(shear, viscosity)
  const flow = murrayFlow(radius, viscosity, metabolic)
  const meanSpeed = flow / (Math.PI * radius * radius)
  const power = powerPerLength(flow, radius, viscosity, metabolic)
  return {
    radius,
    metabolic, // W/m³
    flow, // m³/s
    meanSpeed, // m/s, equal to τ r / (4 μ)
    reynolds: (BLOOD_DENSITY * meanSpeed * 2 * radius) / viscosity,
    /** Laminar entrance length in diameters, from the usual estimate 0.06 Re. */
    entranceDiameters: (0.06 * BLOOD_DENSITY * meanSpeed * 2 * radius) / viscosity,
    pressureGradient: (2 * shear) / radius, // Pa/m, from the force balance on a plug of fluid
    pumpingPerLength: power.pumping, // W/m
    volumePerLength: power.volume, // W/m
  }
}

/** Round textbook figures for a resting adult, used only for order-of-magnitude checks. */
export const CARDIAC_OUTPUT = 5e-3 / 60 // m³/s, 5 L/min
export const MEAN_ARTERIAL_PRESSURE = 100 * 133.322 // Pa, 100 mmHg
export const BLOOD_VOLUME = 5e-3 // m³, 5 L
export const AORTA_RADIUS = 12.5e-3 // m
export const CAPILLARY_RADIUS = 4e-6 // m

/** What uniform arterial wall shear would imply for the whole circulation, beside what the heart does. */
export function restingCirculation(shear = ARTERIAL_SHEAR, viscosity = BLOOD_VISCOSITY) {
  const aortaMeanSpeed = CARDIAC_OUTPUT / (Math.PI * AORTA_RADIUS * AORTA_RADIUS)
  const murrayAortaSpeed = workedVessel(AORTA_RADIUS, shear, viscosity).meanSpeed
  return {
    hydraulicPower: CARDIAC_OUTPUT * MEAN_ARTERIAL_PRESSURE, // W
    /** Upkeep the 1 : 2 split would pair with that pumping power, if every vessel were a Murray vessel. */
    upkeepFromPumping: 2 * CARDIAC_OUTPUT * MEAN_ARTERIAL_PRESSURE, // W
    upkeepPerLitre: metabolicConstant(shear, viscosity) * 1e-3, // W per litre of blood
    upkeep: metabolicConstant(shear, viscosity) * BLOOD_VOLUME, // W
    aortaMeanSpeed, // m/s
    murrayAortaSpeed, // m/s
    aortaSpeedShortfall: murrayAortaSpeed / aortaMeanSpeed,
    aortaPoiseuilleShear: (4 * viscosity * aortaMeanSpeed) / AORTA_RADIUS, // Pa, if the aorta were Poiseuille
    capillaryMeanSpeed: workedVessel(CAPILLARY_RADIUS, shear, viscosity).meanSpeed, // m/s
  }
}

// ---------------------------------------------------------------------------------------------
// One vessel, measured against its own optimum
// ---------------------------------------------------------------------------------------------

/**
 * Cost per unit length of a vessel whose radius is x times its optimum, in units of its minimum
 * cost: pumping x⁻⁴/3 plus upkeep 2x²/3. The total is 1 at x = 1, where pumping is half of upkeep.
 */
export function costAtRadiusRatio(x: number) {
  const pumping = x ** -4 / 3
  const volume = (2 * x * x) / 3
  return { pumping, volume, total: pumping + volume }
}

/**
 * Cost per unit length of a daughter carrying `share` of the parent flow at `radius` parent radii,
 * in units of the parent's minimum cost per unit length. At the Murray radius share^(1/3) this is
 * share^(2/3) = radius².
 */
export function relativeCost(share: number, radius: number) {
  const pumping = (share * share * radius ** -4) / 3
  const volume = (2 * radius * radius) / 3
  return { pumping, volume, total: pumping + volume }
}

/**
 * Generation g of an even tree sized by r₀ⁿ = 2 rⁿ at every fork, against the generation-0 vessel.
 * `costRatio` is the cost per unit length of one vessel over the minimum for the flow it carries.
 */
export function evenTreeGeneration(generation: number, exponent: number) {
  const share = 2 ** -generation
  const radius = share ** (1 / exponent)
  const count = 2 ** generation
  return {
    count,
    radius,
    totalArea: count * radius * radius,
    meanSpeed: share / (radius * radius),
    shear: share / radius ** 3,
    pressureGradient: share / radius ** 4,
    radiusOverOptimum: radius / Math.cbrt(share),
    costRatio: costAtRadiusRatio(radius / Math.cbrt(share)).total,
  }
}

/**
 * Radius exponent that minimises cost when the pressure gradient scales as Q^a / r^m:
 * minimising A Q^(a+1) r^(−m) + b π r² gives Q ∝ r^((m+2)/(a+1)). Laminar Poiseuille flow (a = 1,
 * m = 4) gives 3; fully rough turbulent flow (a = 2, m = 5) gives 7/3.
 */
export function optimalExponent(flowPower: number, radiusPower: number): number {
  return (radiusPower + 2) / (flowPower + 1)
}

// ---------------------------------------------------------------------------------------------
// The junction: a weighted Fermat point
// ---------------------------------------------------------------------------------------------

const clampUnit = (value: number) => Math.max(-1, Math.min(1, value))

/**
 * Branch angles (radians) that minimise c₀L₀ + c₁L₁ + c₂L₂ over the junction position, where c is
 * each vessel's cost per unit length. The gradient vanishes when the three pulls c e balance:
 * c₀ = c₁ cos θ₁ + c₂ cos θ₂ and c₁ sin θ₁ = c₂ sin θ₂, which is the cosine rule on a triangle with
 * sides c₀, c₁, c₂. With Murray radii c ∝ r², so cos θ₁ = (r₀⁴ + r₁⁴ − r₂⁴) / (2 r₀² r₁²).
 */
export function cheapestAngles(c0: number, c1: number, c2: number): [number, number] {
  return [
    Math.acos(clampUnit((c0 * c0 + c1 * c1 - c2 * c2) / (2 * c0 * c1))),
    Math.acos(clampUnit((c0 * c0 + c2 * c2 - c1 * c1) / (2 * c0 * c2))),
  ]
}

const distance = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1])

/** Σ wᵢ |p − pᵢ|: the running cost of joining `point` to every terminal. */
export function weightedLength(point: Point, terminals: readonly Point[], weights: readonly number[]): number {
  let sum = 0
  for (let i = 0; i < terminals.length; i++) sum += weights[i] * distance(point, terminals[i])
  return sum
}

/**
 * The point minimising Σ wᵢ |p − pᵢ| for three terminals, found numerically (damped Newton on a
 * strictly convex function) without using the angle formula, so the two can be checked against
 * each other. If one weight outpulls the other two at its own terminal, the minimum is that terminal.
 */
export function weightedFermatPoint(terminals: readonly Point[], weights: readonly number[]): Point {
  for (let i = 0; i < terminals.length; i++) {
    let rx = 0
    let ry = 0
    for (let j = 0; j < terminals.length; j++) {
      if (j === i) continue
      const d = distance(terminals[j], terminals[i])
      rx += (weights[j] * (terminals[j][0] - terminals[i][0])) / d
      ry += (weights[j] * (terminals[j][1] - terminals[i][1])) / d
    }
    if (Math.hypot(rx, ry) <= weights[i]) return [terminals[i][0], terminals[i][1]]
  }
  const total = weights.reduce((sum, w) => sum + w, 0)
  let x = terminals.reduce((sum, p, i) => sum + weights[i] * p[0], 0) / total
  let y = terminals.reduce((sum, p, i) => sum + weights[i] * p[1], 0) / total
  for (let iteration = 0; iteration < 60; iteration++) {
    let gx = 0
    let gy = 0
    let hxx = 0
    let hxy = 0
    let hyy = 0
    for (let i = 0; i < terminals.length; i++) {
      const dx = x - terminals[i][0]
      const dy = y - terminals[i][1]
      const d = Math.hypot(dx, dy)
      const w = weights[i]
      gx += (w * dx) / d
      gy += (w * dy) / d
      hxx += (w * dy * dy) / d ** 3
      hyy += (w * dx * dx) / d ** 3
      hxy -= (w * dx * dy) / d ** 3
    }
    if (Math.hypot(gx, gy) < 1e-14) break
    const det = hxx * hyy - hxy * hxy
    const sx = -(hyy * gx - hxy * gy) / det
    const sy = -(hxx * gy - hxy * gx) / det
    const here = weightedLength([x, y], terminals, weights)
    let step = 1
    while (step > 1e-12 && weightedLength([x + step * sx, y + step * sy], terminals, weights) > here) step /= 2
    x += step * sx
    y += step * sy
  }
  return [x, y]
}

// ---------------------------------------------------------------------------------------------
// The fork of the Lab
// ---------------------------------------------------------------------------------------------

/**
 * Fixed terminals in scene units, in the plane of the fork: x along the inlet's flow direction, y
 * across it toward daughter 1's outlet. They are placed so that the even Murray fork has its
 * junction at the origin and three segments of length 2.4.
 */
export const SEGMENT_LENGTH = 2.4
const EVEN_ANGLE = Math.acos(EVEN_RADIUS_RATIO)
export const INLET: Point = [-SEGMENT_LENGTH, 0]
export const OUTLETS: [Point, Point] = [
  [SEGMENT_LENGTH * Math.cos(EVEN_ANGLE), SEGMENT_LENGTH * Math.sin(EVEN_ANGLE)],
  [SEGMENT_LENGTH * Math.cos(EVEN_ANGLE), -SEGMENT_LENGTH * Math.sin(EVEN_ANGLE)],
]
const TERMINALS: Point[] = [INLET, OUTLETS[0], OUTLETS[1]]
/** The junction never slides closer to the inlet than this. */
const MIN_PARENT_LENGTH = 0.4
/** Dye fronts are followed for one unit of r₀/U₀: the time mean parent flow takes to cross one parent radius. */
export const DYE_TIME_MAX = 1

export type ForkInput = {
  /** Share of the parent flow taken by daughter 1, between 0 and 1. */
  split: number
  /** n in r₀ⁿ = r₁ⁿ + r₂ⁿ, with each daughter's rⁿ in proportion to its flow. */
  exponent: number
  /** Degrees added to the angle between the daughters by sliding the junction along the parent's axis. */
  offset: number
}

export type ForkState = {
  share: [number, number]
  /** Daughter radii in parent radii. */
  radius: [number, number]
  murrayRadius: [number, number]
  /** Radius over the Murray radius for the same flow. */
  radiusOverOptimum: [number, number]
  /** Wall shear stress, mean speed and pressure gradient, each over the parent's. */
  shear: [number, number]
  speed: [number, number]
  pressureGradient: [number, number]
  /** Σ rᵢ³ and Σ rᵢ² in parent units: flow capacity at Murray shear, and total cross-section. */
  cubeSum: number
  areaRatio: number
  /** Cost per unit length of parent, daughter 1, daughter 2, in parent units. */
  cost: [number, number, number]
  /** Each daughter's cost per unit length over the minimum for its flow, minus one. */
  lengthExcess: [number, number]
  /** Cheapest junction for the current radii, the angles there, and the cost of that fork. */
  ownJunction: Point
  ownAngles: [number, number]
  ownCost: number
  /** Cheapest fork of all for these terminals and flows: Murray radii at their own junction. */
  bestJunction: Point
  bestAngles: [number, number]
  bestCost: number
  /** The junction as drawn, after the angle offset, with the angles and segment lengths there. */
  junction: Point
  /** Unit vector along the parent's axis, inlet to junction. */
  axis: Point
  angles: [number, number]
  /** Degrees actually added to θ₁ + θ₂ (the request, unless the inlet is in the way). */
  offset: number
  lengths: [number, number, number]
  totalCost: number
  /** Fractional excess of the running cost: wrong radii at their best junction, the slide, and both. */
  excessRadii: number
  excessAngle: number
  excessTotal: number
}

function anglesAt(junction: Point, axis: Point): [number, number] {
  const out: number[] = []
  for (const outlet of OUTLETS) {
    const dx = outlet[0] - junction[0]
    const dy = outlet[1] - junction[1]
    out.push(Math.acos(clampUnit((dx * axis[0] + dy * axis[1]) / Math.hypot(dx, dy))))
  }
  return [out[0], out[1]]
}

function daughterSizing(split: number, exponent: number) {
  const share: [number, number] = [split, 1 - split]
  const radius = share.map(s => s ** (1 / exponent)) as [number, number]
  const murrayRadius = share.map(s => Math.cbrt(s)) as [number, number]
  const cost: [number, number, number] = [1, relativeCost(share[0], radius[0]).total, relativeCost(share[1], radius[1]).total]
  return { share, radius, murrayRadius, cost }
}

let lastKey = ''
let lastState: ForkState | undefined

/** Everything the Lab shows for one setting of the three controls. */
export function forkState(input: ForkInput): ForkState {
  const key = `${input.split}|${input.exponent}|${input.offset}`
  if (lastState && key === lastKey) return lastState
  const { share, radius, murrayRadius, cost } = daughterSizing(input.split, input.exponent)
  const murrayCost: [number, number, number] = [1, murrayRadius[0] ** 2, murrayRadius[1] ** 2]

  const bestJunction = weightedFermatPoint(TERMINALS, murrayCost)
  const bestCost = weightedLength(bestJunction, TERMINALS, murrayCost)
  const bestLength = distance(bestJunction, INLET)
  const bestAxis: Point = [(bestJunction[0] - INLET[0]) / bestLength, (bestJunction[1] - INLET[1]) / bestLength]

  const ownJunction = weightedFermatPoint(TERMINALS, cost)
  const ownCost = weightedLength(ownJunction, TERMINALS, cost)
  const ownLength = distance(ownJunction, INLET)
  const axis: Point = [(ownJunction[0] - INLET[0]) / ownLength, (ownJunction[1] - INLET[1]) / ownLength]
  const ownAngles = anglesAt(ownJunction, axis)

  // Slide the junction along the parent's axis until θ₁ + θ₂ has changed by the requested offset.
  // Each angle grows monotonically with the slide, so bisection finds the unique position.
  const at = (slide: number): Point => [ownJunction[0] + slide * axis[0], ownJunction[1] + slide * axis[1]]
  const sum = (slide: number) => { const [a, b] = anglesAt(at(slide), axis); return a + b }
  const target = ownAngles[0] + ownAngles[1] + (input.offset * Math.PI) / 180
  let lo = -(ownLength - MIN_PARENT_LENGTH)
  let hi = 3 * SEGMENT_LENGTH
  let slide = 0
  if (input.offset !== 0) {
    if (sum(lo) >= target) slide = lo
    else {
      for (let i = 0; i < 70; i++) {
        const mid = 0.5 * (lo + hi)
        if (sum(mid) < target) lo = mid
        else hi = mid
      }
      slide = 0.5 * (lo + hi)
    }
  }
  const junction = at(slide)
  const angles = anglesAt(junction, axis)
  const lengths: [number, number, number] = [distance(junction, INLET), distance(junction, OUTLETS[0]), distance(junction, OUTLETS[1])]
  const totalCost = cost[0] * lengths[0] + cost[1] * lengths[1] + cost[2] * lengths[2]

  const state: ForkState = {
    share,
    radius,
    murrayRadius,
    radiusOverOptimum: [radius[0] / murrayRadius[0], radius[1] / murrayRadius[1]],
    shear: [share[0] / radius[0] ** 3, share[1] / radius[1] ** 3],
    speed: [share[0] / radius[0] ** 2, share[1] / radius[1] ** 2],
    pressureGradient: [share[0] / radius[0] ** 4, share[1] / radius[1] ** 4],
    cubeSum: radius[0] ** 3 + radius[1] ** 3,
    areaRatio: radius[0] ** 2 + radius[1] ** 2,
    cost,
    lengthExcess: [cost[1] / murrayCost[1] - 1, cost[2] / murrayCost[2] - 1],
    ownJunction,
    ownAngles,
    ownCost,
    bestJunction,
    bestAngles: anglesAt(bestJunction, bestAxis),
    bestCost,
    junction,
    axis,
    angles,
    offset: ((angles[0] + angles[1] - ownAngles[0] - ownAngles[1]) * 180) / Math.PI,
    lengths,
    totalCost,
    excessRadii: ownCost / bestCost - 1,
    excessAngle: totalCost / ownCost - 1,
    excessTotal: totalCost / bestCost - 1,
  }
  lastKey = key
  lastState = state
  return state
}

let lastSweepKey = ''
let lastSweep: { angle: number; excess: number }[] | undefined

/**
 * The running cost of the fork against the best fork, as the junction slides along the parent's
 * axis: one sample per `stepDegrees` of the angle between the daughters, from `fromDegrees` to
 * `toDegrees`. Samples the inlet would block are left out.
 */
export function angleSweep(split: number, exponent: number, fromDegrees: number, toDegrees: number, stepDegrees = 1) {
  const key = `${split}|${exponent}|${fromDegrees}|${toDegrees}|${stepDegrees}`
  if (lastSweep && key === lastSweepKey) return lastSweep
  const base = forkState({ split, exponent, offset: 0 })
  const own = ((base.ownAngles[0] + base.ownAngles[1]) * 180) / Math.PI
  const samples: { angle: number; excess: number }[] = []
  for (let angle = fromDegrees; angle <= toDegrees + 1e-9; angle += stepDegrees) {
    const requested = angle - own
    const state = forkState({ split, exponent, offset: requested })
    if (Math.abs(state.offset - requested) > 1e-6) continue
    samples.push({ angle, excess: state.excessTotal })
  }
  lastSweepKey = key
  lastSweep = samples
  return samples
}

/** Time since the dye fronts were released, in units of r₀/U₀, at a timeline fraction. */
export const dyeTime = (fraction: number) => DYE_TIME_MAX * Math.max(0, Math.min(1, fraction))

/**
 * Distance the tip of an initially flat dye front has moved, in parent radii, after `time` r₀/U₀
 * in a vessel whose mean speed is `speed` times the parent's: the axis moves at twice the mean.
 */
export const dyeTipAdvance = (speed: number, time: number) => 2 * speed * time
