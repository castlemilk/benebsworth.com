import { describe, expect, it } from 'vitest'
import type { Vec3 } from '../types'
import {
  ALPHA_SWEEP, DEG, RAD, brioschiGaussianCurvature, catenoidPoint, exactGaussianCurvature, exactGeodesicIntegralLength,
  exactMeridianLength, exactMetricFactor, exactPrincipalCurvature, exactWaistLength, geodesicCurvaturesInSpace,
  geodesicNodeAt, helicoidPoint, integrateGeodesic, measureGeodesicAtAlpha, osculatingArc, saddleState,
  surfaceDifferential, surfacePoint,
} from './gauss-bonnet-saddle'

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const norm = (a: Vec3) => Math.hypot(a[0], a[1], a[2])

function lehmer(seed: number) {
  let state = seed
  return () => {
    state = (state * 16807) % 2147483647
    return state / 2147483647
  }
}

describe('Bonnet isometric family: fundamental forms and minimality', () => {
  it('interpolates exact catenoid (α = 0) and right-handed helicoid (α = 90°) with analytic derivatives', () => {
    const next = lehmer(17)
    for (let i = 0; i < 40; i++) {
      const u = (2 * next() - 1) * Math.PI
      const v = (2 * next() - 1) * 1.4
      expect(norm(sub(surfacePoint(u, v, 0), catenoidPoint(u, v)))).toBeLessThan(1e-14)
      expect(norm(sub(surfacePoint(u, v, Math.PI / 2), helicoidPoint(u, v)))).toBeLessThan(1e-14)

      const alpha = next() * (Math.PI / 2)
      const diff = surfaceDifferential(u, v, alpha)
      const h = 1e-5
      const h2 = 1e-4
      const ruNum = sub(surfacePoint(u + h, v, alpha), surfacePoint(u - h, v, alpha)).map(x => x / (2 * h)) as Vec3
      const rvNum = sub(surfacePoint(u, v + h, alpha), surfacePoint(u, v - h, alpha)).map(x => x / (2 * h)) as Vec3
      const ruuNum = surfacePoint(u + h2, v, alpha).map((x, k) => (x - 2 * diff.point[k] + surfacePoint(u - h2, v, alpha)[k]) / (h2 * h2)) as Vec3
      const rvvNum = surfacePoint(u, v + h2, alpha).map((x, k) => (x - 2 * diff.point[k] + surfacePoint(u, v - h2, alpha)[k]) / (h2 * h2)) as Vec3
      const ruvNum = surfacePoint(u + h2, v + h2, alpha).map((x, k) =>
        (x - surfacePoint(u + h2, v - h2, alpha)[k] - surfacePoint(u - h2, v + h2, alpha)[k] + surfacePoint(u - h2, v - h2, alpha)[k]) / (4 * h2 * h2),
      ) as Vec3

      expect(norm(sub(ruNum, diff.ru))).toBeLessThan(1e-8)
      expect(norm(sub(rvNum, diff.rv))).toBeLessThan(1e-8)
      expect(norm(sub(ruuNum, diff.ruu))).toBeLessThan(1e-6)
      expect(norm(sub(rvvNum, diff.rvv))).toBeLessThan(1e-6)
      expect(norm(sub(ruvNum, diff.ruv))).toBeLessThan(1e-6)
    }
  })

  it('keeps the first fundamental form E = G = cosh²(v), F = 0 and the Gauss map independent of α', () => {
    const next = lehmer(29)
    for (let i = 0; i < 60; i++) {
      const u = (2 * next() - 1) * Math.PI
      const v = (2 * next() - 1) * 1.4
      const alpha = next() * (Math.PI / 2)
      const diff = surfaceDifferential(u, v, alpha)
      const expectedMetric = exactMetricFactor(v)
      expect(diff.E).toBeCloseTo(expectedMetric, 12)
      expect(diff.G).toBeCloseTo(expectedMetric, 12)
      expect(Math.abs(diff.F)).toBeLessThan(1e-13)

      const sech = 1 / Math.cosh(v)
      const expectedNormal: Vec3 = [sech * Math.cos(u), sech * Math.sin(u), -Math.tanh(v)]
      expect(norm(sub(diff.normal, expectedNormal))).toBeLessThan(1e-13)
      // Harmonicity r_uu + r_vv = 0 guarantees every Bonnet member is a minimal surface (H = 0).
      expect(norm([diff.ruu[0] + diff.rvv[0], diff.ruu[1] + diff.rvv[1], diff.ruu[2] + diff.rvv[2]])).toBeLessThan(1e-13)
      expect(Math.abs(diff.meanCurvature)).toBeLessThan(1e-13)
    }
  })

  it('conserves K = −sech⁴(v) and κ = ±sech²(v) while turning principal directions by α/2', () => {
    const next = lehmer(41)
    for (let i = 0; i < 50; i++) {
      const u = (2 * next() - 1) * Math.PI
      const v = (2 * next() - 1) * 1.4
      const alpha = next() * (Math.PI / 2)
      const diff = surfaceDifferential(u, v, alpha)

      expect(diff.e).toBeCloseTo(-Math.cos(alpha), 12)
      expect(diff.f).toBeCloseTo(Math.sin(alpha), 12)
      expect(diff.g).toBeCloseTo(Math.cos(alpha), 12)
      expect(diff.gaussianCurvature).toBeCloseTo(exactGaussianCurvature(v), 12)
      expect(diff.kappaPlus).toBeCloseTo(exactPrincipalCurvature(v), 12)
      expect(diff.kappaMinus).toBeCloseTo(-exactPrincipalCurvature(v), 12)
      // K = k_u k_v − τ_g² holds pointwise across the entire bending family.
      expect(diff.ku * diff.kv - diff.twist * diff.twist).toBeCloseTo(diff.gaussianCurvature, 12)

      // Orthonormal principal frame rotated by α/2 from (eu, ev).
      expect(norm(diff.principalPlus)).toBeCloseTo(1, 12)
      expect(norm(diff.principalMinus)).toBeCloseTo(1, 12)
      expect(Math.abs(dot(diff.principalPlus, diff.principalMinus))).toBeLessThan(1e-13)
      expect(Math.abs(dot(diff.principalPlus, diff.normal))).toBeLessThan(1e-13)
      expect(Math.acos(Math.min(1, Math.max(-1, dot(diff.principalPlus, diff.ev))))).toBeCloseTo(alpha / 2, 12)
      expect(Math.acos(Math.min(1, Math.max(-1, dot(diff.principalMinus, diff.eu))))).toBeCloseTo(alpha / 2, 12)

      // Independent Weingarten verification: dN(w) = −κ w via central finite differences of N.
      const h = 1e-6
      const invScale = 1 / Math.cosh(v)
      const dPlusU = Math.sin(alpha / 2) * invScale
      const dPlusV = Math.cos(alpha / 2) * invScale
      const dNPlus = sub(
        surfaceDifferential(u + h * dPlusU, v + h * dPlusV, alpha).normal,
        surfaceDifferential(u - h * dPlusU, v - h * dPlusV, alpha).normal,
      ).map(x => x / (2 * h)) as Vec3
      const expectedDNPlus = diff.principalPlus.map(x => -diff.kappaPlus * x) as Vec3
      expect(norm(sub(dNPlus, expectedDNPlus))).toBeLessThan(1e-8)

      const dMinusU = Math.cos(alpha / 2) * invScale
      const dMinusV = -Math.sin(alpha / 2) * invScale
      const dNMinus = sub(
        surfaceDifferential(u + h * dMinusU, v + h * dMinusV, alpha).normal,
        surfaceDifferential(u - h * dMinusU, v - h * dMinusV, alpha).normal,
      ).map(x => x / (2 * h)) as Vec3
      const expectedDNMinus = diff.principalMinus.map(x => -diff.kappaMinus * x) as Vec3
      expect(norm(sub(dNMinus, expectedDNMinus))).toBeLessThan(1e-8)
    }
  })

  it('verifies Theorema Egregium via Brioschi determinant reading only finite-difference E, F, G', () => {
    for (const alphaDeg of [0, 22.5, 45, 67.5, 90]) {
      for (const v of [-1.1, -0.5, 0, 0.7, 1.2]) {
        const kIntrinsic = brioschiGaussianCurvature(0.4, v, alphaDeg * DEG)
        expect(kIntrinsic).toBeCloseTo(exactGaussianCurvature(v), 7)
      }
    }
  })

  it('straightens both coordinate curves at the helicoid waist while keeping K = −1', () => {
    const helicoidWaist = surfaceDifferential(0, 0, 90 * DEG)
    expect(Math.abs(helicoidWaist.ku)).toBeLessThan(1e-14)
    expect(Math.abs(helicoidWaist.kv)).toBeLessThan(1e-14)
    expect(helicoidWaist.twist).toBeCloseTo(1, 14)
    expect(helicoidWaist.gaussianCurvature).toBeCloseTo(-1, 14)
    expect(helicoidWaist.kappaPlus).toBeCloseTo(1, 14)
    expect(helicoidWaist.kappaMinus).toBeCloseTo(-1, 14)
    expect(helicoidWaist.principalTurn * RAD).toBeCloseTo(45, 12)
    // Waist u-curve is the straight Z axis (0, 0, u), and meridian v-curve is the straight Y line (0, −sinh v, 0).
    for (const u of [-2, -1, 0.5, 2.5]) {
      const p = helicoidPoint(u, 0)
      expect(Math.abs(p[0])).toBeLessThan(1e-15)
      expect(Math.abs(p[1])).toBeLessThan(1e-15)
      expect(p[2]).toBe(u)
    }
    for (const v of [-1.2, -0.4, 0.8, 1.2]) {
      const p = helicoidPoint(0, v)
      expect(Math.abs(p[0])).toBeLessThan(1e-15)
      expect(Math.abs(p[2])).toBeLessThan(1e-15)
    }
  })
})

describe('Geodesic RK4 integration and isometric arc-length conservation', () => {
  it('conserves Clairaut invariant and unit speed to < 1e-11 and matches exact limiting lengths', () => {
    // ψ₀ = 0°: waist curve v = 0, exact length 2π.
    const waist = integrateGeodesic(0, 1.2)
    expect(waist.length).toBeCloseTo(exactWaistLength(), 10)
    expect(waist.maxClairautError).toBeLessThan(1e-12)
    expect(waist.maxSpeedError).toBeLessThan(1e-12)
    for (const node of waist.nodes) expect(Math.abs(node.v)).toBeLessThan(1e-14)

    // ψ₀ = 90°: meridian u = 0, exact length 2 sinh(vMax).
    const meridian = integrateGeodesic(90, 1.2)
    expect(meridian.length).toBeCloseTo(exactMeridianLength(1.2), 10)
    expect(meridian.maxClairautError).toBeLessThan(1e-12)
    expect(meridian.maxSpeedError).toBeLessThan(1e-11)
    for (const node of meridian.nodes) expect(Math.abs(node.u)).toBeLessThan(1e-14)

    // Oblique geodesics: cross-check RK4 against independent Simpson quadrature of the Clairaut integral.
    for (const psi of [20, 30, 45, 60, 75]) {
      const geo = integrateGeodesic(psi, 1.2)
      expect(geo.maxClairautError).toBeLessThan(1e-11)
      expect(geo.maxSpeedError).toBeLessThan(1e-11)
      const vEnd = Math.abs(geo.nodes[geo.nodes.length - 1].v)
      expect(geo.length).toBeCloseTo(exactGeodesicIntegralLength(psi, vEnd, 600), 8)
    }
  })

  it('has zero geodesic curvature κ_g = 0 and exact normal curvature −sech²(v) cos(α + 2ψ) across all α', () => {
    const geo = integrateGeodesic(45, 1.2)
    for (const alphaDeg of [0, 30, 45, 60, 90]) {
      const alpha = alphaDeg * DEG
      for (const fraction of [0.1, 0.35, 0.5, 0.72, 0.95]) {
        const node = geodesicNodeAt(geo, fraction)
        const { kappaNormal, kappaGeodesic } = geodesicCurvaturesInSpace(node, alpha)
        expect(Math.abs(kappaGeodesic)).toBeLessThan(1e-11)
        const psiLocal = Math.atan2(node.dv, node.du)
        const expectedNormal = -exactPrincipalCurvature(node.v) * Math.cos(alpha + 2 * psiLocal)
        expect(kappaNormal).toBeCloseTo(expectedNormal, 11)
      }
    }
  })

  it('conserves 3D Simpson geodesic arc length to < 1e-12 across α = 0°..90° while chords converge at O(N⁻²)', () => {
    const geo = integrateGeodesic(45, 1.2)
    const ref = measureGeodesicAtAlpha(geo, 0).simpsonLength
    for (const alphaDeg of ALPHA_SWEEP) {
      const m = measureGeodesicAtAlpha(geo, alphaDeg, ref)
      expect(m.integralError).toBeLessThan(1e-11)
      expect(m.driftFromCatenoid).toBeLessThan(1e-12)
      // 256 chords are 8× finer than 32 chords, so O(h²) error drops by ~64×.
      if (m.chord32Error > 1e-6) {
        const ratio = m.chord32Error / m.chord256Error
        expect(ratio).toBeGreaterThan(60)
        expect(ratio).toBeLessThan(68)
      }
    }
    // Straightened waist and meridian on the helicoid (α = 90°) have zero chord error even at 32 chords.
    expect(measureGeodesicAtAlpha(integrateGeodesic(0, 1.2), 90).chord32Error).toBeLessThan(1e-12)
    expect(measureGeodesicAtAlpha(integrateGeodesic(90, 1.2), 90).chord32Error).toBeLessThan(1e-12)
  })

  it('generates osculating circle arcs of exact radius 1/|κ| and caches Lab state cleanly', () => {
    const arc = osculatingArc([0, 0, 0], [1, 0, 0], [0, 0, 1], 1, 0.5, 20)
    expect(arc).toHaveLength(21)
    for (const p of arc) expect(Math.hypot(p[0], p[1], p[2] - 1)).toBeCloseTo(1, 12)

    const s1 = saddleState({ alpha: 45, vMax: 1.2, geodesicAngle: 45 }, 0.5)
    const s2 = saddleState({ alpha: 45, vMax: 1.2, geodesicAngle: 45 }, 0.5)
    expect(s1).toBe(s2)

    // Worked reference numbers cited in the essay and readouts.
    expect(s1.probeNode.v).toBeCloseTo(0, 12)
    expect(s1.probe.gaussianCurvature).toBeCloseTo(-1, 12)
    expect(s1.probe.kappaPlus).toBeCloseTo(1, 12)
    expect(s1.probe.ku).toBeCloseTo(-Math.SQRT1_2, 12)
    expect(s1.probe.kv).toBeCloseTo(Math.SQRT1_2, 12)
    expect(s1.probe.twist).toBeCloseTo(Math.SQRT1_2, 12)
    expect(s1.probe.principalTurn * RAD).toBeCloseTo(22.5, 12)
    expect(s1.probeGeodesicNormalCurvature).toBeCloseTo(Math.SQRT1_2, 12)
    expect(s1.waistLength).toBeCloseTo(6.2832, 4)
    expect(s1.meridianLength).toBeCloseTo(3.0189, 4)
    expect(s1.geodesic.length).toBeCloseTo(3.7205, 4)

    // Rim values at v = 1.2 (fraction = 1) and arsinh(1) ≈ 0.8814.
    const rim = saddleState({ alpha: 45, vMax: 1.2, geodesicAngle: 45 }, 1)
    expect(rim.probeNode.v).toBeCloseTo(1.2, 10)
    expect(rim.probe.gaussianCurvature).toBeCloseTo(-0.0930, 4)
    expect(rim.probe.kappaPlus).toBeCloseTo(0.3050, 4)
    expect(exactGaussianCurvature(Math.asinh(1))).toBeCloseTo(-0.25, 12)
    expect(exactPrincipalCurvature(Math.asinh(1))).toBeCloseTo(0.5, 12)
    expect(exactGaussianCurvature(1)).toBeCloseTo(-0.1764, 4)
    expect(exactPrincipalCurvature(1)).toBeCloseTo(0.4200, 4)
  })
})
