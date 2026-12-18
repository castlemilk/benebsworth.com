import { describe, expect, it, vi } from 'vitest'
import type { Vec3 } from '../types'
import {
  CURVE_STEPS, DEG, HALF_PI, SEED_COUNT, SEED_RINGS, TAU, besselI0, besselI1, circulationExact, curl, curlLineCrossings,
  curlLinePoint, curlLines, discAngleAtFluxFraction, discAngularFluxFraction, discFluxSeeds, discRadialFluxFraction,
  discRadiusAtFluxFraction, field, fluxDensity, fluxDensityParam, gaussLegendre, integrate, loopFrame, meshCurlFlux,
  parametricCurlFlux, poleFluxDensityExact, ringCirculationExact, ringCirculationQuadrature, ringFluxDensity,
  stokesState, surfaceAreaVector, surfaceFlux, surfaceMesh, surfacePoint, surfaceUnitNormal,
} from './stokes-surface-independence'

const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const norm = (a: Vec3) => Math.hypot(a[0], a[1], a[2])

function lehmer(seed: number) {
  let state = seed
  return () => {
    state = (state * 16807) % 2147483647
    return state / 2147483647
  }
}

const DEPTHS = [-1, -0.7, -0.3, -0.1, 0, 0.1, 0.4, 0.6, 1, 1.3, 1.7, 2]
const DECAYS = [0, 0.3, 0.7, 1, 1.5]
const TILTS = [0, 10, 20, 30, 45]

// These tests take about a second on an idle machine. Twenty authors share this one, and under
// that load single tests have taken three seconds, so the timeout is raised from the default 5 s.
vi.setConfig({ testTimeout: 60_000 })

describe('The field, its curl and the special functions', () => {
  it('has the hand-derived curl, checked against central differences of F at random points', () => {
    const next = lehmer(11)
    for (let i = 0; i < 60; i++) {
      const p: Vec3 = [4 * next() - 2, 4 * next() - 2, 4 * next() - 2]
      const k = 1.5 * next()
      const h = 1e-5
      const d = (axis: number, component: number) => {
        const plus: Vec3 = [...p], minus: Vec3 = [...p]
        plus[axis] += h
        minus[axis] -= h
        return (field(plus, k)[component] - field(minus, k)[component]) / (2 * h)
      }
      const numeric: Vec3 = [d(1, 2) - d(2, 1), d(2, 0) - d(0, 2), d(0, 1) - d(1, 0)]
      const exact = curl(p, k)
      for (let c = 0; c < 3; c++) expect(numeric[c]).toBeCloseTo(exact[c], 8)
    }
  })

  it('has a divergence-free curl, and a uniform unit curl along z when k = 0', () => {
    const next = lehmer(23)
    for (let i = 0; i < 60; i++) {
      const p: Vec3 = [4 * next() - 2, 4 * next() - 2, 4 * next() - 2]
      const k = 1.5 * next()
      const h = 1e-5
      let divergence = 0
      for (let axis = 0; axis < 3; axis++) {
        const plus: Vec3 = [...p], minus: Vec3 = [...p]
        plus[axis] += h
        minus[axis] -= h
        divergence += (curl(plus, k)[axis] - curl(minus, k)[axis]) / (2 * h)
      }
      expect(Math.abs(divergence)).toBeLessThan(1e-8)
      // Analytically: e^(−kz) (k/2 + k/2 − k) = 0.
      expect(curl(p, 0).map(Math.abs)).toEqual([0, 0, 1])
    }
  })

  it('evaluates I₀ and I₁ to machine precision against their integral representations', () => {
    expect(besselI0(0)).toBe(1)
    expect(besselI1(0)).toBe(0)
    expect(besselI0(0.5)).toBeCloseTo(1.0634833707413236, 14)
    expect(besselI0(1)).toBeCloseTo(1.2660658777520084, 14)
    expect(besselI1(1)).toBeCloseTo(0.5651591039924851, 14)
    for (const x of [0.1, 0.4, 0.75, 1.0607, 1.5, 2.5]) {
      // I₀(x) = (1/π) ∫₀^π e^(x cos t) dt and I₁(x) = (1/π) ∫₀^π e^(x cos t) cos t dt.
      expect(besselI0(x)).toBeCloseTo(integrate(t => Math.exp(x * Math.cos(t)), 0, Math.PI, 40) / Math.PI, 13)
      expect(besselI1(x)).toBeCloseTo(integrate(t => Math.exp(x * Math.cos(t)) * Math.cos(t), 0, Math.PI, 40) / Math.PI, 13)
      // I₀′ = I₁.
      expect((besselI0(x + 1e-5) - besselI0(x - 1e-5)) / 2e-5).toBeCloseTo(besselI1(x), 9)
    }
  })

  it('builds Gauss-Legendre rules that integrate polynomials of degree 2n − 1 exactly', () => {
    for (const order of [4, 16, 32]) {
      const { nodes, weights } = gaussLegendre(order)
      expect(weights.reduce((sum, weight) => sum + weight, 0)).toBeCloseTo(2, 13)
      const degree = 2 * order - 2
      const moment = nodes.reduce((sum, node, i) => sum + weights[i] * node ** degree, 0)
      expect(moment).toBeCloseTo(2 / (degree + 1), 13)
      expect(nodes.reduce((sum, node, i) => sum + weights[i] * node ** (degree + 1), 0)).toBeCloseTo(0, 13)
    }
  })
})

describe('Geometry of the loop and the spanning surfaces', () => {
  it('uses a right-handed orthonormal loop frame tilted about the y axis', () => {
    for (const tiltDeg of TILTS) {
      const { e1, e2, n } = loopFrame(tiltDeg * DEG)
      expect(norm(e1)).toBeCloseTo(1, 14)
      expect(norm(e2)).toBeCloseTo(1, 14)
      expect(dot(e1, e2)).toBeCloseTo(0, 14)
      const normal = cross(e1, e2)
      for (let c = 0; c < 3; c++) expect(normal[c]).toBeCloseTo(n[c], 14)
      expect(n[2]).toBeCloseTo(Math.cos(tiltDeg * DEG), 14)
      expect(n[0]).toBeCloseTo(Math.sin(tiltDeg * DEG), 14)
    }
  })

  it('shares one rim across the whole family and matches the analytic area vector', () => {
    const next = lehmer(31)
    for (let i = 0; i < 60; i++) {
      const depth = 3 * next() - 1
      const frame = loopFrame(45 * DEG * next())
      const theta = 0.05 + (HALF_PI - 0.1) * next()
      const phi = TAU * next()
      // Every surface meets the loop at θ = π/2, whatever its depth.
      const rim = surfacePoint(depth, frame, HALF_PI, phi)
      const loop = surfacePoint(0, frame, HALF_PI, phi)
      for (let c = 0; c < 3; c++) expect(rim[c]).toBeCloseTo(loop[c], 14)
      expect(norm(loop)).toBeCloseTo(1, 14)

      const h = 1e-5
      const rTheta = surfacePoint(depth, frame, theta + h, phi).map((x, c) => (x - surfacePoint(depth, frame, theta - h, phi)[c]) / (2 * h)) as Vec3
      const rPhi = surfacePoint(depth, frame, theta, phi + h).map((x, c) => (x - surfacePoint(depth, frame, theta, phi - h)[c]) / (2 * h)) as Vec3
      const numeric = cross(rTheta, rPhi)
      const exact = surfaceAreaVector(depth, frame, theta, phi)
      for (let c = 0; c < 3; c++) expect(numeric[c]).toBeCloseTo(exact[c], 8)
      const unit = surfaceUnitNormal(depth, frame, theta, phi)
      expect(norm(unit)).toBeCloseTo(1, 13)
      expect(norm(cross(unit, exact))).toBeLessThan(1e-13)
      expect(dot(unit, exact)).toBeGreaterThan(0)
    }
    // The orientation at the pole is +n for every depth, including bowls hung below the loop.
    const frame = loopFrame(30 * DEG)
    for (const depth of [-1, 0, 2]) expect(surfaceUnitNormal(depth, frame, 1e-9, 0.3)[2]).toBeCloseTo(frame.n[2], 6)
  })
})

describe('Circulation around the loop', () => {
  it('equals π cos τ I₀(k sin τ), by a 64-point line sum, for every tilt and decay rate', () => {
    for (const k of DECAYS) {
      for (const tiltDeg of TILTS) {
        const exact = circulationExact(k, tiltDeg * DEG)
        expect(ringCirculationQuadrature(0, k, tiltDeg * DEG, HALF_PI)).toBeCloseTo(exact, 13)
        // A second route: a 4,000-chord polygon with the field sampled at chord midpoints.
        const frame = loopFrame(tiltDeg * DEG)
        let sum = 0
        const chords = 4000
        for (let j = 0; j < chords; j++) {
          const a = surfacePoint(0, frame, HALF_PI, TAU * j / chords)
          const b = surfacePoint(0, frame, HALF_PI, TAU * (j + 1) / chords)
          const mid: Vec3 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]
          sum += dot(field(mid, k), [b[0] - a[0], b[1] - a[1], b[2] - a[2]])
        }
        expect(sum).toBeCloseTo(exact, 5)
      }
    }
  })

  it('is exactly π on a level loop for every k, and pins the tilted worked examples', () => {
    for (const k of DECAYS) expect(circulationExact(k, 0)).toBe(Math.PI)
    expect(circulationExact(1, 30 * DEG)).toBeCloseTo(2.893418192586414, 13)
    expect(circulationExact(1, 30 * DEG)).toBeCloseTo(Math.PI * Math.cos(Math.PI / 6) * 1.0634833707413236, 13)
    expect(circulationExact(1.5, 45 * DEG)).toBeCloseTo(2.891548968595622, 13)
    // With k = 0 the curl is uniform and Γ is the projected area π cos τ.
    for (const tiltDeg of TILTS) expect(circulationExact(0, tiltDeg * DEG)).toBeCloseTo(Math.PI * Math.cos(tiltDeg * DEG), 14)
  })
})

describe('Curl flux through every spanning surface', () => {
  it('equals the circulation to 1e−12 across the whole control grid, and the closed pair nets zero', () => {
    let worst = 0
    for (const depth of DEPTHS) {
      for (const k of DECAYS) {
        for (const tiltDeg of TILTS) {
          const tilt = tiltDeg * DEG
          const exact = circulationExact(k, tilt)
          const active = surfaceFlux(depth, k, tilt)
          const disc = surfaceFlux(0, k, tilt)
          worst = Math.max(worst, Math.abs(active - exact), Math.abs(disc - exact), Math.abs(active - disc))
          // The two halves of a full spheroid also close a volume: what enters one half leaves the other.
          expect(Math.abs(surfaceFlux(depth, k, tilt) - surfaceFlux(-depth, k, tilt))).toBeLessThan(1e-12)
        }
      }
    }
    expect(worst).toBeLessThan(1e-12)
  })

  it('holds to 1e−12 at every one of the 4,960 settings the three sliders can reach', () => {
    // The essay and the readouts claim this for every depth, decay rate and tilt the controls allow, so
    // sweep the control steps themselves: h = −1 … 2 by 0.1, k = 0 … 1.5 by 0.1, τ = 0° … 45° by 5°.
    let worst = 0
    let visited = 0
    for (let tiltStep = 0; tiltStep <= 9; tiltStep++) {
      const tilt = 5 * tiltStep * DEG
      for (let decayStep = 0; decayStep <= 15; decayStep++) {
        const k = decayStep / 10
        const exact = circulationExact(k, tilt)
        worst = Math.max(
          worst, Math.abs(surfaceFlux(0, k, tilt) - exact), Math.abs(ringCirculationQuadrature(0, k, tilt, HALF_PI) - exact),
        )
        for (let depthStep = 0; depthStep <= 30; depthStep++) {
          worst = Math.max(worst, Math.abs(surfaceFlux((depthStep - 10) / 10, k, tilt) - exact))
          visited++
        }
      }
    }
    expect(visited).toBe(4960)
    expect(worst).toBeLessThan(1e-12)
  })

  it('has converged: halving the quadrature orders changes no flux by more than 1e−12', () => {
    for (const [depth, k, tiltDeg] of [[2, 1.5, 45], [-1, 1.5, 45], [1, 1, 0], [2, 1, 20]]) {
      const fine = surfaceFlux(depth, k, tiltDeg * DEG, HALF_PI, 32, 64)
      const coarse = surfaceFlux(depth, k, tiltDeg * DEG, HALF_PI, 16, 32)
      expect(Math.abs(fine - coarse)).toBeLessThan(1e-12)
    }
  })

  it('sums the same integrand whether the ring is taken in components or through the general helpers', () => {
    const next = lehmer(43)
    for (let i = 0; i < 40; i++) {
      const depth = 3 * next() - 1, k = 1.5 * next()
      const frame = loopFrame(45 * DEG * next())
      const theta = HALF_PI * next()
      let general = 0
      for (let j = 0; j < 64; j++) general += fluxDensityParam(depth, k, frame, theta, TAU * j / 64)
      expect(ringFluxDensity(depth, k, frame, theta)).toBeCloseTo(general * TAU / 64, 12)
    }
  })

  it('reproduces the level-loop closed forms the essay derives', () => {
    const frame = loopFrame(0)
    for (const depth of DEPTHS) {
      for (const k of DECAYS) {
        const c = k * depth
        // ∫₀¹ e^(−cu) [½c(1 − u²) + u] du = ½ for every c, because the integrand is d/du[−½(1 − u²)e^(−cu)].
        expect(integrate(u => Math.exp(-c * u) * (0.5 * c * (1 - u * u) + u), 0, 1)).toBeCloseTo(0.5, 13)
        for (const thetaDeg of [10, 35, 45, 72, 90]) {
          const theta = thetaDeg * DEG
          const st = Math.sin(theta), ct = Math.cos(theta)
          // q(θ) = 2π sin θ e^(−kh cos θ) (cos θ + ½kh sin²θ) and Q(θ) = π sin²θ e^(−kh cos θ).
          expect(ringFluxDensity(depth, k, frame, theta)).toBeCloseTo(TAU * st * Math.exp(-c * ct) * (ct + 0.5 * c * st * st), 12)
          expect(surfaceFlux(depth, k, 0, theta)).toBeCloseTo(Math.PI * st * st * Math.exp(-c * ct), 12)
        }
      }
    }
  })

  it('satisfies Stokes on every sub-patch: patch flux equals ring circulation, by line sum and in closed form', () => {
    const next = lehmer(57)
    for (let i = 0; i < 60; i++) {
      const depth = 3 * next() - 1, k = 1.5 * next(), tilt = 45 * DEG * next()
      const theta = HALF_PI * next()
      const flux = surfaceFlux(depth, k, tilt, theta)
      expect(ringCirculationQuadrature(depth, k, tilt, theta)).toBeCloseTo(flux, 12)
      expect(ringCirculationExact(depth, k, tilt, theta)).toBeCloseTo(flux, 12)
    }
    // At the rim the ring is the loop, so the closed form loses its dependence on depth.
    for (const depth of DEPTHS) expect(ringCirculationExact(depth, 1, 30 * DEG, HALF_PI)).toBeCloseTo(circulationExact(1, 30 * DEG), 13)
  })

  it('holds for a lumpy surface outside the spheroid family, by finite-difference area vectors', () => {
    for (const [k, tiltDeg] of [[1, 0], [1, 30], [1.5, 45]]) {
      const frame = loopFrame(tiltDeg * DEG)
      const lumpy = (theta: number, phi: number): Vec3 => {
        const st = Math.sin(theta), ct = Math.cos(theta)
        // A three-lobed bump along n and a sideways shear, both vanishing at the pole and on the rim.
        const lift = 1.2 * ct + 0.5 * st * st * ct * Math.cos(3 * phi)
        const slide = 0.4 * st * ct * Math.sin(2 * phi)
        return [
          (st * Math.cos(phi) + slide) * frame.e1[0] + st * Math.sin(phi) * frame.e2[0] + lift * frame.n[0],
          (st * Math.cos(phi) + slide) * frame.e1[1] + st * Math.sin(phi) * frame.e2[1] + lift * frame.n[1],
          (st * Math.cos(phi) + slide) * frame.e1[2] + st * Math.sin(phi) * frame.e2[2] + lift * frame.n[2],
        ]
      }
      const flux = parametricCurlFlux(lumpy, k, [0, HALF_PI], [0, TAU])
      expect(flux).toBeCloseTo(circulationExact(k, tiltDeg * DEG), 8)
      // The same helper recovers the spheroid values from finite differences alone.
      const spheroid = parametricCurlFlux((theta, phi) => surfacePoint(2, frame, theta, phi), k, [0, HALF_PI], [0, TAU])
      expect(spheroid).toBeCloseTo(circulationExact(k, tiltDeg * DEG), 8)
    }
  })

  it('converges at second order on the drawn triangle mesh, which is 1.19% low at 12 × 24 facets', () => {
    const frame = loopFrame(0)
    const errors = [[6, 12], [12, 24], [24, 48], [48, 96]].map(([thetaSteps, phiSteps]) => {
      const mesh = surfaceMesh(1, frame, thetaSteps, phiSteps)
      return meshCurlFlux(mesh.vertices, mesh.indices, 1) - Math.PI
    })
    expect(errors[1]).toBeCloseTo(-0.03724, 5)
    expect((Math.PI + errors[1]).toFixed(4)).toBe('3.1044')
    expect(100 * errors[1] / Math.PI).toBeCloseTo(-1.19, 2)
    expect(100 * errors[2] / Math.PI).toBeCloseTo(-0.30, 2)
    for (let i = 1; i < errors.length; i++) {
      expect(errors[i]).toBeLessThan(0)
      expect(errors[i - 1] / errors[i]).toBeGreaterThan(3.9)
      expect(errors[i - 1] / errors[i]).toBeLessThan(4.1)
    }
    // Tilted and bowl-shaped meshes converge to the same circulation.
    const tilted = surfaceMesh(-1, loopFrame(30 * DEG), 96, 192)
    expect(meshCurlFlux(tilted.vertices, tilted.indices, 1)).toBeCloseTo(circulationExact(1, 30 * DEG), 2)
  })
})

describe('Local flux density moves while the total stays', () => {
  it('pins the pole densities and the mean density of the worked surfaces', () => {
    const level = loopFrame(0)
    expect(fluxDensity(0, 1, level, 0, 0)).toBe(1)
    expect(fluxDensity(1, 1, level, 0, 0)).toBeCloseTo(Math.exp(-1), 14)
    expect(fluxDensity(1, 1, level, 0, 0)).toBeCloseTo(0.3679, 4)
    expect(fluxDensity(2, 1, level, 0, 0)).toBeCloseTo(0.1353, 4)
    expect(fluxDensity(-1, 1, level, 0, 0)).toBeCloseTo(Math.E, 13)
    // On the rim of a level surface the normal is horizontal and the density is ±k/2.
    expect(fluxDensity(1, 1, level, HALF_PI, 0.7)).toBeCloseTo(0.5, 14)
    expect(fluxDensity(2, 1, level, HALF_PI, 2.1)).toBeCloseTo(0.5, 14)
    expect(fluxDensity(-1, 1, level, HALF_PI, 4)).toBeCloseTo(-0.5, 14)
    // A hemisphere has twice the disc's area, so its mean density is half: π / 2π.
    expect(surfaceFlux(1, 1, 0) / TAU).toBeCloseTo(0.5, 13)
    for (const depth of DEPTHS) {
      for (const tiltDeg of TILTS) {
        const frame = loopFrame(tiltDeg * DEG)
        expect(fluxDensity(depth, 1.2, frame, 0, 0)).toBeCloseTo(poleFluxDensityExact(depth, 1.2, tiltDeg * DEG), 13)
      }
    }
    expect(poleFluxDensityExact(-1, 1, 30 * DEG)).toBeCloseTo(1.7617, 4)
    expect(poleFluxDensityExact(0, 1, 30 * DEG)).toBeCloseTo(0.8660, 4)
  })

  it('turns negative on the wall of a bowl, so its running flux overshoots Γ before coming back', () => {
    const state = stokesState({ depth: -1, decay: 1, tilt: 30 }, 0.8)
    const { curves } = state
    const rim = curves.densityActive[CURVE_STEPS]
    expect(rim).toBeCloseTo(-2.1007, 4)
    expect(Math.min(...curves.densityDisc)).toBeGreaterThanOrEqual(0)
    // The ring-integrated density changes sign between 72° and 73.5°.
    const index = curves.densityActive.findIndex((value, i) => i > 0 && value < 0)
    expect(curves.thetaDeg[index - 1]).toBe(72)
    expect(curves.densityActive[index - 1]).toBeGreaterThan(0)
    const peak = Math.max(...curves.runningActive)
    expect(peak).toBeCloseTo(3.2529, 4)
    expect(peak / state.circulation).toBeCloseTo(1.1242, 4)
    expect(curves.runningActive[CURVE_STEPS]).toBeCloseTo(state.circulation, 12)
    // The disc on the same loop never overshoots.
    expect(Math.max(...curves.runningDisc)).toBeCloseTo(state.circulation, 12)
  })

  it('has the closed-form flux per radian on the rim, q(90°) = πh [k cos²τ I₀(κ) − sin τ I₁(κ)]', () => {
    // On the rim the area vector is h (cos φ e₁ + sin φ e₂), so
    //   q = h ∫ e^(κ cos φ) [½k (cos²τ cos²φ + sin²φ) − sin τ cos φ] dφ,   κ = k sin τ,
    // and (1/2π) ∫ e^(κ cos φ) cos²φ dφ = I₀(κ) − I₁(κ)/κ reduces it to the form in the title.
    const rimExact = (depth: number, k: number, tilt: number) => {
      const kappa = k * Math.sin(tilt)
      return Math.PI * depth * (k * Math.cos(tilt) ** 2 * besselI0(kappa) - Math.sin(tilt) * besselI1(kappa))
    }
    for (const depth of DEPTHS) {
      for (const k of DECAYS) {
        for (const tiltDeg of TILTS) {
          const tilt = tiltDeg * DEG
          expect(ringFluxDensity(depth, k, loopFrame(tilt), HALF_PI)).toBeCloseTo(rimExact(depth, k, tilt), 12)
        }
      }
    }
    // The worked bowl: −π (0.75 I₀(0.5) − 0.5 I₁(0.5)) = −2.1007, and a level sock two radii deep reaches 2π.
    expect(rimExact(-1, 1, 30 * DEG)).toBeCloseTo(-2.1007, 4)
    expect(rimExact(-1, 1, 30 * DEG).toFixed(2)).toBe('-2.10')
    expect(rimExact(2, 1, 0)).toBeCloseTo(TAU, 14)
  })

  it('draws an upper plate curve that is the slope of the lower one, and locates the bowl’s turning point', () => {
    // q(θ) = dQ/dθ: the flux per radian is the derivative of the ring circulation, taken here by central
    // differences of the closed form, so the two panels of the plate cannot drift apart.
    const next = lehmer(83)
    for (let i = 0; i < 40; i++) {
      const depth = 3 * next() - 1, k = 1.5 * next(), tilt = 45 * DEG * next()
      const theta = 0.05 + (HALF_PI - 0.1) * next()
      const step = 1e-5
      const slope = (ringCirculationExact(depth, k, tilt, theta + step) - ringCirculationExact(depth, k, tilt, theta - step)) / (2 * step)
      expect(ringFluxDensity(depth, k, loopFrame(tilt), theta)).toBeCloseTo(slope, 8)
    }
    // Tilted bowl: q changes sign at 72.05°, where the running flux peaks at 112.42% of Γ.
    const frame = loopFrame(30 * DEG)
    let low = 60 * DEG, high = 85 * DEG
    for (let i = 0; i < 60; i++) {
      const mid = 0.5 * (low + high)
      if (ringFluxDensity(-1, 1, frame, mid) > 0) low = mid
      else high = mid
    }
    expect(low / DEG).toBeCloseTo(72.05, 2)
    const peak = ringCirculationQuadrature(-1, 1, 30 * DEG, low, 256)
    expect(peak).toBeCloseTo(3.2529, 4)
    expect(100 * peak / circulationExact(1, 30 * DEG)).toBeCloseTo(112.42, 2)
    // The stop at θ = 72° sits 0.05° short of the peak, so to four decimals the patch there is the peak.
    expect(surfaceFlux(-1, 1, 30 * DEG, 72 * DEG)).toBeCloseTo(peak, 4)
  })

  it('samples the plate curves consistently with the closed forms', () => {
    const state = stokesState({ depth: 2, decay: 1, tilt: 0 }, 0.5)
    const { curves } = state
    expect(curves.thetaDeg).toHaveLength(CURVE_STEPS + 1)
    expect(curves.thetaDeg[CURVE_STEPS]).toBe(90)
    for (let i = 0; i <= CURVE_STEPS; i++) {
      const theta = curves.thetaDeg[i] * DEG
      expect(curves.densityDisc[i]).toBeCloseTo(Math.PI * Math.sin(2 * theta), 12)
      expect(curves.runningDisc[i]).toBeCloseTo(Math.PI * Math.sin(theta) ** 2, 12)
      expect(curves.runningActive[i]).toBeCloseTo(ringCirculationExact(2, 1, 0, theta), 12)
    }
    // The sock's density peaks on the rim at 2π, twice the disc's peak of π at 45°.
    expect(Math.max(...curves.densityActive)).toBeCloseTo(TAU, 12)
    expect(Math.max(...curves.densityDisc)).toBeCloseTo(Math.PI, 12)
  })
})

describe('Curl lines and equal-flux cells', () => {
  it('follows the curl: the tangent of every line is parallel to ∇ × F', () => {
    const next = lehmer(71)
    for (let i = 0; i < 40; i++) {
      const seed: Vec3 = [2 * next() - 1, 2 * next() - 1, next() - 0.5]
      const k = 1.5 * next()
      const z = 3 * next() - 1
      const h = 1e-6
      const ahead = curlLinePoint(seed, k, z + h), behind = curlLinePoint(seed, k, z - h)
      const tangent: Vec3 = [(ahead[0] - behind[0]) / (2 * h), (ahead[1] - behind[1]) / (2 * h), (ahead[2] - behind[2]) / (2 * h)]
      const c = curl(curlLinePoint(seed, k, z), k)
      expect(norm(cross(tangent, c)) / (norm(tangent) * norm(c))).toBeLessThan(1e-8)
      expect(dot(tangent, c)).toBeGreaterThan(0)
    }
  })

  it('cuts the disc into twenty cells that each carry 5% of its flux', () => {
    expect(SEED_RINGS).toEqual([3, 7, 10])
    expect(SEED_COUNT).toBe(20)
    for (const [k, tiltDeg] of [[1, 0], [1, 30], [1.5, 45]]) {
      const tilt = tiltDeg * DEG
      const frame = loopFrame(tilt)
      const total = circulationExact(k, tilt)
      const seeds = discFluxSeeds(k, tilt)
      expect(seeds).toHaveLength(20)
      for (const seed of seeds) {
        expect((seed.uHigh - seed.uLow) * (seed.vHigh - seed.vLow)).toBeCloseTo(0.05, 14)
        // The seed sits at the flux midpoint of its cell.
        expect(discRadialFluxFraction(seed.rho, k, tilt)).toBeCloseTo(0.5 * (seed.uLow + seed.uHigh), 12)
        expect(discAngularFluxFraction(seed.rho, seed.phi, k, tilt)).toBeCloseTo(0.5 * (seed.vLow + seed.vHigh), 12)
        // Integrate the curl flux over the cell itself, between its curved azimuthal edges.
        const rhoLow = discRadiusAtFluxFraction(seed.uLow, k, tilt)
        const rhoHigh = seed.uHigh >= 1 ? 1 : discRadiusAtFluxFraction(seed.uHigh, k, tilt)
        const cell = integrate(rho => {
          const from = discAngleAtFluxFraction(rho, seed.vLow, k, tilt)
          const to = discAngleAtFluxFraction(rho, seed.vHigh, k, tilt)
          return rho * integrate(phi => {
            const point: Vec3 = [
              rho * (Math.cos(phi) * frame.e1[0] + Math.sin(phi) * frame.e2[0]),
              rho * (Math.cos(phi) * frame.e1[1] + Math.sin(phi) * frame.e2[1]),
              rho * (Math.cos(phi) * frame.e1[2] + Math.sin(phi) * frame.e2[2]),
            ]
            return dot(curl(point, k), frame.n)
          }, from, to, 12)
        }, rhoLow, rhoHigh, 12)
        expect(cell / total).toBeCloseTo(0.05, 9)
      }
    }
    // On a level loop the flux is uniform, so the rings sit at √0.075, √0.325 and √0.75 with even spacing.
    const level = discFluxSeeds(1, 0)
    expect(level[0].rho).toBeCloseTo(Math.sqrt(0.075), 12)
    expect(level[3].rho).toBeCloseTo(Math.sqrt(0.325), 12)
    expect(level[10].rho).toBeCloseTo(Math.sqrt(0.75), 12)
    expect(level[11].phi - level[10].phi).toBeCloseTo(TAU / 10, 12)
  })

  it('threads every disc line through the active surface exactly once net, for every shape', () => {
    for (const depth of DEPTHS) {
      for (const [k, tiltDeg] of [[1, 0], [0, 20], [1, 30], [1.5, 45], [0.4, 45]]) {
        const lines = curlLines(depth, k, tiltDeg * DEG)
        const threads = lines.filter(line => line.kind === 'thread')
        expect(threads).toHaveLength(20)
        for (const line of threads) {
          expect(line.netDisc).toBe(1)
          expect(line.netActive).toBe(1)
          expect(line.path.length).toBeGreaterThan(2)
        }
        const frame = loopFrame(tiltDeg * DEG)
        for (const line of lines) {
          for (const crossing of line.crossings) {
            const a = dot(crossing.point, frame.e1), b = dot(crossing.point, frame.e2), w = dot(crossing.point, frame.n)
            if (crossing.surface === 'disc' || depth === 0) {
              expect(Math.abs(w)).toBeLessThan(1e-10)
              expect(a * a + b * b).toBeLessThanOrEqual(1)
            } else {
              expect(Math.abs(a * a + b * b + (w / depth) ** 2 - 1)).toBeLessThan(1e-9)
              expect(w / depth).toBeGreaterThanOrEqual(0)
            }
          }
        }
      }
    }
  })

  it('sends each line out through a dome or a sock and in through a bowl', () => {
    // Curl lines travel towards +z. Above the loop the closed volume is entered through the disc and left
    // through the surface; hung below, it is entered through the surface and left through the disc.
    for (const [depth, tiltDeg] of [[1, 0], [2, 0], [0.5, 30], [-1, 0], [-1, 30], [-0.5, 45]]) {
      for (const line of curlLines(depth, 1, tiltDeg * DEG).filter(item => item.kind === 'thread')) {
        const first = line.crossings[0], last = line.crossings[line.crossings.length - 1]
        expect(first.sign).toBe(1)
        expect(last.sign).toBe(1)
        expect(first.surface).toBe(depth > 0 ? 'disc' : 'active')
        expect(last.surface).toBe(depth > 0 ? 'active' : 'disc')
        expect(last.z).toBeGreaterThan(first.z)
      }
    }
  })

  it('draws return lines only where the surface has backward flux, and each nets zero', () => {
    expect(curlLines(1, 1, 0).filter(line => line.kind === 'return')).toHaveLength(0)
    expect(curlLines(2, 1, 0).filter(line => line.kind === 'return')).toHaveLength(0)
    expect(curlLines(0, 1, 30 * DEG).filter(line => line.kind === 'return')).toHaveLength(0)
    const bowl = curlLines(-1, 1, 30 * DEG).filter(line => line.kind === 'return')
    expect(bowl).toHaveLength(9)
    expect(curlLines(-1, 1, 0).filter(line => line.kind === 'return')).toHaveLength(12)
    for (const line of bowl) {
      expect(line.netDisc).toBe(0)
      expect(line.netActive).toBe(0)
      expect(line.crossings.some(crossing => crossing.sign === 1)).toBe(true)
      expect(line.crossings.some(crossing => crossing.sign === -1)).toBe(true)
      expect(line.crossings.every(crossing => crossing.surface === 'active')).toBe(true)
    }
  })

  it('carries each flux tube from the disc to the latitude with the same running share', () => {
    // Level loop: a line seeded where the disc has collected a share u leaves the surface on the ring where
    // the surface has collected the same share, because no curl flux crosses the tube it rides on.
    for (const depth of [0.5, 1, 2, -1]) {
      const frame = loopFrame(0)
      const seeds = discFluxSeeds(1, 0)
      for (const seed of seeds) {
        const crossings = curlLineCrossings(seed.point, depth, 1, frame).filter(crossing => crossing.surface === 'active')
        expect(crossings).toHaveLength(1)
        const theta = Math.acos(crossings[0].point[2] / depth)
        expect(surfaceFlux(depth, 1, 0, theta) / Math.PI).toBeCloseTo(seed.rho * seed.rho, 9)
      }
    }
    // Piercings inside the 45° ring: 10 of 20 on the disc, 3 of 20 on the hemisphere and on the sock.
    const insideRing = (depth: number) => curlLines(depth, 1, 0).filter(line => {
      const crossing = line.crossings.find(item => item.surface === 'active')!
      return Math.hypot(crossing.point[0], crossing.point[1]) < Math.SQRT1_2 && (depth === 0 || crossing.point[2] / depth > Math.SQRT1_2)
    }).length
    expect(insideRing(0)).toBe(10)
    expect(insideRing(1)).toBe(3)
    expect(insideRing(2)).toBe(3)
    // The worked example: on the hemisphere the three rings leave at 25.5°, 51.2° and 76.6°.
    const exits = [0, 3, 10].map(i => {
      const seed = discFluxSeeds(1, 0)[i]
      const crossing = curlLineCrossings(seed.point, 1, 1, loopFrame(0)).find(item => item.surface === 'active')!
      return Math.acos(crossing.point[2]) / DEG
    })
    expect(exits[0]).toBeCloseTo(25.47, 2)
    expect(exits[1]).toBeCloseTo(51.23, 2)
    expect(exits[2]).toBeCloseTo(76.57, 2)
  })
})

describe('Lab state and worked examples quoted in the essay', () => {
  it('pins the entry frame: hemisphere on a level loop, ring at 45°', () => {
    const state = stokesState({ depth: 1, decay: 1, tilt: 0 }, 0.5)
    expect(state.circulation).toBe(Math.PI)
    expect(state.fluxActive).toBeCloseTo(Math.PI, 12)
    expect(state.fluxDisc).toBeCloseTo(Math.PI, 12)
    expect(Math.abs(state.closedPairFlux)).toBeLessThan(1e-12)
    expect(state.maxResidual).toBeLessThan(1e-12)
    expect(state.poleDensityActive).toBeCloseTo(0.3679, 4)
    expect(state.poleDensityDisc).toBe(1)
    expect(state.thetaRingDeg).toBe(45)
    expect(state.patchActive).toBeCloseTo(0.7745, 4)
    expect(state.patchActive).toBeCloseTo(0.5 * Math.PI * Math.exp(-Math.SQRT1_2), 12)
    expect(state.patchDisc).toBeCloseTo(Math.PI / 2, 12)
    expect(100 * state.patchShareActive).toBeCloseTo(24.65, 2)
    expect(100 * state.patchShareDisc).toBeCloseTo(50, 10)
    expect(state.ringCirculationActive).toBeCloseTo(state.patchActive, 12)
    expect(state.ringCirculationDisc).toBeCloseTo(state.patchDisc, 12)
    expect(state.seeds).toHaveLength(20)
    expect(state.lines).toHaveLength(20)
  })

  it('pins every preset and stop the essay and the Lab guide quote', () => {
    const sock = stokesState({ depth: 2, decay: 1, tilt: 0 }, 0.5)
    expect(sock.fluxActive).toBeCloseTo(Math.PI, 12)
    expect(sock.poleDensityActive).toBeCloseTo(0.1353, 4)
    expect(sock.patchActive).toBeCloseTo(0.3819, 4)
    expect(100 * sock.patchShareActive).toBeCloseTo(12.16, 2)
    expect(stokesState({ depth: 2, decay: 1, tilt: 0 }, 0.8).patchActive).toBeCloseTo(1.5316, 4)
    expect(100 * stokesState({ depth: 2, decay: 1, tilt: 0 }, 0.8).patchShareActive).toBeCloseTo(48.75, 2)

    const flat = stokesState({ depth: 0, decay: 1, tilt: 0 }, 0.5)
    expect(flat.fluxActive).toBeCloseTo(flat.fluxDisc, 14)
    expect(flat.patchActive).toBeCloseTo(flat.patchDisc, 14)
    expect(flat.poleDensityActive).toBe(1)

    const hemisphereNearRim = stokesState({ depth: 1, decay: 1, tilt: 0 }, 0.8)
    expect(hemisphereNearRim.thetaRingDeg).toBeCloseTo(72, 12)
    expect(hemisphereNearRim.patchActive).toBeCloseTo(2.0862, 4)
    expect(hemisphereNearRim.patchDisc).toBeCloseTo(2.8416, 4)
    expect(100 * hemisphereNearRim.patchShareActive).toBeCloseTo(66.41, 2)
    expect(100 * hemisphereNearRim.patchShareDisc).toBeCloseTo(90.45, 2)

    const bowl = stokesState({ depth: -1, decay: 1, tilt: 30 }, 0.8)
    expect(bowl.circulation).toBeCloseTo(2.8934, 4)
    expect(bowl.fluxActive).toBeCloseTo(bowl.circulation, 12)
    expect(bowl.fluxDisc).toBeCloseTo(bowl.circulation, 12)
    expect(bowl.poleDensityActive).toBeCloseTo(1.7617, 4)
    expect(bowl.poleDensityDisc).toBeCloseTo(0.8660, 4)
    expect(bowl.patchActive).toBeCloseTo(3.2529, 4)
    expect(bowl.patchDisc).toBeCloseTo(2.6020, 4)
    expect(100 * bowl.patchShareActive).toBeCloseTo(112.42, 2)
    expect(100 * bowl.patchShareDisc).toBeCloseTo(89.93, 2)
    const bowlHalfway = stokesState({ depth: -1, decay: 1, tilt: 30 }, 0.5)
    expect(bowlHalfway.patchActive).toBeCloseTo(2.3285, 4)
    expect(bowlHalfway.patchDisc).toBeCloseTo(1.4032, 4)
  })

  it('maps the timeline onto the ring, clamps it, and closes on Γ at both ends', () => {
    for (const controls of [{ depth: 1, decay: 1, tilt: 0 }, { depth: -1, decay: 1.5, tilt: 45 }, { depth: 2, decay: 0.3, tilt: 15 }]) {
      const start = stokesState(controls, 0)
      expect(start.thetaRing).toBe(0)
      expect(start.patchActive).toBe(0)
      expect(start.patchDisc).toBe(0)
      const end = stokesState(controls, 1)
      expect(end.thetaRing).toBeCloseTo(HALF_PI, 14)
      expect(end.patchActive).toBeCloseTo(end.circulation, 12)
      expect(end.patchDisc).toBeCloseTo(end.circulation, 12)
      expect(end.patchShareActive).toBeCloseTo(1, 12)
      expect(stokesState(controls, -0.4).thetaRing).toBe(0)
      expect(stokesState(controls, 1.7).thetaRing).toBeCloseTo(HALF_PI, 14)
      for (const fraction of [0.1, 0.37, 0.62, 0.93]) {
        const state = stokesState(controls, fraction)
        expect(state.thetaRingDeg).toBeCloseTo(90 * fraction, 12)
        expect(state.ringCirculationActive).toBeCloseTo(state.patchActive, 12)
        expect(state.ringCirculationDisc).toBeCloseTo(state.patchDisc, 12)
        expect(state.maxResidual).toBeLessThan(1e-12)
        expect(Math.abs(state.closedPairFlux)).toBeLessThan(1e-12)
      }
    }
  })

  it('is deterministic and returns the cached geometry unchanged', () => {
    const first = stokesState({ depth: 1.3, decay: 0.7, tilt: 20 }, 0.42)
    const second = stokesState({ depth: 1.3, decay: 0.7, tilt: 20 }, 0.42)
    expect(JSON.stringify(first)).toBe(JSON.stringify(second))
    expect(second.curves).toBe(first.curves)
  })
})
