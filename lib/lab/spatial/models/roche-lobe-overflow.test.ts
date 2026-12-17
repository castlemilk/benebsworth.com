import { describe, expect, it } from 'vitest'
import {
  binaryGeometry,
  circularisationRadius,
  donorFillEquipotential,
  eggletonRadius,
  equatorialLobeContour,
  integrateBallisticStream,
  jacobiConstant,
  plavecKratochvilB1,
  radiusVsMassRatioCurve,
  rocheGradient,
  rocheHessianCollinear,
  rochePotential,
  rocheState,
  rocheVolumeRadius,
  sampleStreamAtFraction,
  solveLagrangePoints,
} from './roche-lobe-overflow'

describe('Roche potential and binary mass-transfer model', () => {
  it('places stars with unit separation and centre of mass at the origin', () => {
    for (const q of [0.15, 0.25, 0.5, 1.0, 2.0, 3.0]) {
      const g = binaryGeometry(q)
      expect(g.x2 - g.x1).toBeCloseTo(1, 12)
      expect(g.m1 + g.m2).toBeCloseTo(1, 12)
      expect(g.m1 * g.x1 + g.m2 * g.x2).toBeCloseTo(0, 12)
      expect(g.m2 / g.m1).toBeCloseTo(q, 12)
    }
  })

  it('matches finite-difference gradient and Hessian of Φ across 3D space and at L₁', () => {
    const h = 1e-6
    const q = 0.5
    for (const [x, y, z] of [[0.1, 0.35, 0.2], [-0.55, -0.25, 0.15], [0.42, 0.12, -0.3]]) {
      const [gx, gy, gz] = rocheGradient(x, y, z, q)
      const fdx = (rochePotential(x + h, y, z, q) - rochePotential(x - h, y, z, q)) / (2 * h)
      const fdy = (rochePotential(x, y + h, z, q) - rochePotential(x, y - h, z, q)) / (2 * h)
      const fdz = (rochePotential(x, y, z + h, q) - rochePotential(x, y, z - h, q)) / (2 * h)
      expect(gx).toBeCloseTo(fdx, 7)
      expect(gy).toBeCloseTo(fdy, 7)
      expect(gz).toBeCloseTo(fdz, 7)
    }

    // Second-order central differences for the Hessian at L₁.
    const hh = 1e-5
    const { l1, hessianL1 } = solveLagrangePoints(q)
    const p0 = rochePotential(l1.x, 0, 0, q)
    const dxx = (rochePotential(l1.x + hh, 0, 0, q) - 2 * p0 + rochePotential(l1.x - hh, 0, 0, q)) / (hh * hh)
    const dyy = (rochePotential(l1.x, hh, 0, q) - 2 * p0 + rochePotential(l1.x, -hh, 0, q)) / (hh * hh)
    const dzz = (rochePotential(l1.x, 0, hh, q) - 2 * p0 + rochePotential(l1.x, 0, -hh, q)) / (hh * hh)
    const dxy = (
      rochePotential(l1.x + hh, hh, 0, q)
      - rochePotential(l1.x + hh, -hh, 0, q)
      - rochePotential(l1.x - hh, hh, 0, q)
      + rochePotential(l1.x - hh, -hh, 0, q)
    ) / (4 * hh * hh)
    expect(hessianL1.lambdaX).toBeCloseTo(dxx, 5)
    expect(hessianL1.lambdaY).toBeCloseTo(dyy, 5)
    expect(hessianL1.lambdaZ).toBeCloseTo(dzz, 5)
    expect(Math.abs(dxy)).toBeLessThan(1e-5)
  })

  it('reproduces the exact analytical q = 1 equal-mass saddle and integer Hessian eigenvalues', () => {
    const sys = solveLagrangePoints(1.0)
    expect(sys.l1.x).toBeCloseTo(0, 12)
    expect(sys.l1.phi).toBeCloseTo(-2, 12)
    expect(sys.b1).toBeCloseTo(0.5, 12)
    expect(sys.b2).toBeCloseTo(0.5, 12)
    expect(sys.hessianL1.A).toBeCloseTo(8, 12)
    expect(sys.hessianL1.lambdaX).toBeCloseTo(-17, 12)
    expect(sys.hessianL1.lambdaY).toBeCloseTo(7, 12)
    expect(sys.hessianL1.lambdaZ).toBeCloseTo(8, 12)
    expect(Math.tan(sys.hessianL1.coneHalfAngleXY)).toBeCloseTo(Math.sqrt(17 / 7), 12)
    expect(Math.tan(sys.hessianL1.coneHalfAngleXZ)).toBeCloseTo(Math.sqrt(17 / 8), 12)
    expect(sys.l2.phi).toBeCloseTo(sys.l3.phi, 12)
    expect(sys.l2.x).toBeCloseTo(-sys.l3.x, 12)
  })

  it('solves all five Lagrange points with zero gradient, proper potential ordering, and (1 unstable, 2 confining) L₁ signature', () => {
    for (const q of [0.15, 0.25, 0.5, 1.0, 2.0, 3.0]) {
      const sys = solveLagrangePoints(q)
      const g = binaryGeometry(q)
      expect(sys.l1.x).toBeGreaterThan(g.x1)
      expect(sys.l1.x).toBeLessThan(g.x2)
      for (const pt of [sys.l1, sys.l2, sys.l3, sys.l4, sys.l5]) {
        const [gx, gy, gz] = rocheGradient(pt.x, pt.y, 0, q)
        expect(Math.hypot(gx, gy, gz)).toBeLessThan(1e-11)
      }
      expect(sys.l1.phi).toBeLessThan(sys.l2.phi)
      expect(sys.l2.phi).toBeLessThanOrEqual(sys.l3.phi + 1e-12)
      expect(sys.l3.phi).toBeLessThan(sys.l4.phi)
      expect(sys.l4.phi).toBeCloseTo(sys.l5.phi, 12)

      // Exactly 1 unstable radial eigenvalue and 2 confining transverse eigenvalues at L₁.
      expect(sys.hessianL1.lambdaX).toBeLessThan(0)
      expect(sys.hessianL1.lambdaY).toBeGreaterThan(0)
      expect(sys.hessianL1.lambdaZ).toBeGreaterThan(0)
      expect(sys.hessianL1.lambdaZ - sys.hessianL1.lambdaY).toBeCloseTo(1, 12)
    }
  })

  it('obeys exact mass-swap duality under q ↔ 1/q', () => {
    for (const q of [0.2, 0.5, 2.5]) {
      const a = solveLagrangePoints(q)
      const b = solveLagrangePoints(1 / q)
      expect(a.l1.x).toBeCloseTo(-b.l1.x, 11)
      expect(a.l1.phi).toBeCloseTo(b.l1.phi, 11)
      expect(a.b1).toBeCloseTo(b.b2, 11)
      expect(a.hessianL1.lambdaX).toBeCloseTo(b.hessianL1.lambdaX, 11)
      expect(a.hessianL1.lambdaY).toBeCloseTo(b.hessianL1.lambdaY, 11)
      expect(eggletonRadius(q)).toBeCloseTo(rocheVolumeRadius(1 / q, 'accretor', b.l1.phi, 40, 14), 2)
    }
  })

  it('verifies Eggleton (1983) effective Roche-lobe radius against direct 3D volume quadrature to < 1%', () => {
    for (const q of [0.15, 0.25, 0.5, 1.0, 2.0, 3.0]) {
      const sys = solveLagrangePoints(q)
      const rEggDonor = eggletonRadius(q)
      const rVolDonor = rocheVolumeRadius(q, 'donor', sys.l1.phi, 48, 16)
      const relErrDonor = Math.abs(rEggDonor - rVolDonor) / rVolDonor
      expect(relErrDonor).toBeLessThan(0.01)

      const rEggAcc = eggletonRadius(1 / q)
      const rVolAcc = rocheVolumeRadius(q, 'accretor', sys.l1.phi, 48, 16)
      const relErrAcc = Math.abs(rEggAcc - rVolAcc) / rVolAcc
      expect(relErrAcc).toBeLessThan(0.01)

      // Critical contour points all lie on Φ = Φ_{L1}.
      const contour = equatorialLobeContour(q, 'donor', sys.l1.phi, 32)
      for (const [cx, cy] of contour) {
        expect(Math.abs(rochePotential(cx, cy, 0, q) - sys.l1.phi)).toBeLessThan(1e-7)
      }
    }
  })

  it('matches donor hydrostatic fill equipotentials and closes the barrier smoothly at f = 1', () => {
    const q = 0.5
    const f60 = donorFillEquipotential(q, 0.6)
    const f70 = donorFillEquipotential(q, 0.7)
    const f85 = donorFillEquipotential(q, 0.85)
    const f100 = donorFillEquipotential(q, 1.0)
    expect(f60.overflowing).toBe(false)
    expect(f70.overflowing).toBe(false)
    expect(f100.overflowing).toBe(true)
    expect(f60.potentialGap).toBeGreaterThan(f70.potentialGap)
    expect(f70.potentialGap).toBeGreaterThan(f85.potentialGap)
    expect(f85.potentialGap).toBeGreaterThan(0)
    expect(f100.potentialGap).toBe(0)
    expect(f100.noseGap).toBe(0)
    // Volume-equivalent radius matches f * R_L to within 0.2%.
    expect(f70.starVolumeRadius / f100.starVolumeRadius).toBeCloseTo(0.7, 2)
    expect(f60.starVolumeRadius / f100.starVolumeRadius).toBeCloseTo(0.6, 2)
  })

  it('conserves the Jacobi integral along the RK4 stream, deflects prograde, and confines vertical motion in 3D', () => {
    for (const q of [0.15, 0.5, 1.0, 3.0]) {
      const stream = integrateBallisticStream(q)
      const sys = solveLagrangePoints(q)
      expect(stream.maxJacobiError).toBeLessThan(1e-7)
      expect(stream.jacobi0).toBeCloseTo(-2 * sys.l1.phi, 4)

      // Coriolis deflects the inward (−x) stream into +y (prograde around M₁).
      expect(stream.samples[10].y).toBeGreaterThan(0)
      expect(stream.launchAngleDeg).toBeGreaterThan(19)
      expect(stream.launchAngleDeg).toBeLessThan(22)

      // Closest approach strictly misses M₁ and stays smaller than the Lubow-Shu circularisation ring,
      // which itself stays inside the accretor Roche lobe.
      const rCirc = circularisationRadius(q)
      const rAcc = eggletonRadius(1 / q)
      expect(stream.rMin).toBeGreaterThan(0.02)
      expect(stream.rMin).toBeLessThan(stream.rCircDynamical)
      expect(stream.rCircDynamical).toBeLessThan(rCirc)
      expect(rCirc).toBeLessThan(rAcc)

      // Plavec-Kratochvil b₁ matches exact Newton-Raphson b₁ within 1%.
      expect(Math.abs(plavecKratochvilB1(q) - sys.b1) / sys.b1).toBeLessThan(0.01)
      expect(Math.abs(rCirc - stream.rCircExactB1) / stream.rCircExactB1).toBeLessThan(0.03)
    }

    // Launch-offset invariance: changing ε from 2e-3 to 5e-4 preserves r_min and r_cross to 4 decimals.
    const coarse = integrateBallisticStream(0.5, 2e-3)
    const fine = integrateBallisticStream(0.5, 5e-4)
    expect(coarse.rMin).toBeCloseTo(fine.rMin, 4)
    expect(coarse.rCross).toBeCloseTo(fine.rCross, 4)

    // 3D vertical confinement: small z₀ = 0.02 oscillates across z = 0 without diverging.
    const stream3d = integrateBallisticStream(0.5, 2e-3, 0.02)
    expect(stream3d.maxJacobiError).toBeLessThan(1e-7)
    const zs = stream3d.samples.map(s => s.z)
    expect(Math.min(...zs)).toBeLessThan(0)
    expect(Math.max(...zs)).toBeLessThanOrEqual(0.0205)
    expect(Math.abs(Math.min(...zs))).toBeLessThan(0.025)
    // Verify jacobiConstant directly on an arbitrary sample.
    const mid = stream3d.samples[Math.floor(stream3d.samples.length / 2)]
    expect(jacobiConstant(mid.x, mid.y, mid.z, mid.vx, mid.vy, mid.vz, 0.5)).toBeCloseTo(stream3d.jacobi0, 6)
  })

  it('reproduces every worked number quoted in the companion essay and readouts', () => {
    // Worked default case: q = 0.50, f = 1.00.
    const s05 = rocheState({ q: 0.5, fill: 1.0, streamView: 0 }, 0.5)
    expect(s05.core.lagrange.l1.x).toBeCloseTo(0.2374, 4)
    expect(s05.core.lagrange.b1).toBeCloseTo(0.5708, 4)
    expect(s05.core.lagrange.l1.phi).toBeCloseTo(-1.9728, 4)
    expect(s05.core.lagrange.hessianL1.lambdaX).toBeCloseTo(-16.6, 2)
    expect(s05.core.lagrange.hessianL1.lambdaY).toBeCloseTo(6.8, 2)
    expect(s05.core.lagrange.hessianL1.lambdaZ).toBeCloseTo(7.8, 2)
    expect(s05.core.lagrange.unstableMode.launchAngleDeg).toBeCloseTo(19.81, 2)
    expect(s05.core.rDonorEggleton).toBeCloseTo(0.3208, 4)
    expect(s05.core.rDonorVolume).toBeCloseTo(0.3207, 3)
    expect(s05.core.rAccretorEggleton).toBeCloseTo(0.44, 4)
    expect(s05.core.stream.rMin).toBeCloseTo(0.0656, 4)
    expect(s05.core.stream.rCross).toBeCloseTo(0.1059, 4)
    expect(s05.core.rCirc).toBeCloseTo(0.1565, 4)
    expect(s05.core.stream.rCircExactB1).toBeCloseTo(0.1592, 4)
    expect(s05.core.stream.rCircDynamical).toBeCloseTo(0.1143, 4)
    expect(s05.parcel.r1).toBeCloseTo(0.0656, 4)
    expect(s05.parcel.speed).toBeCloseTo(4.144, 2)
    expect(s05.core.orbitalExponent).toBeCloseTo(-1, 12)

    // Equal-mass limiting case: q = 1.00.
    const s10 = rocheState({ q: 1.0, fill: 1.0, streamView: 0 }, 0.5)
    expect(s10.core.lagrange.l1.x).toBeCloseTo(0, 4)
    expect(s10.core.rDonorEggleton).toBeCloseTo(0.3789, 4)
    expect(s10.core.stream.rMin).toBeCloseTo(0.0488, 4)
    expect(s10.core.rCirc).toBeCloseTo(0.125, 4)
    expect(s10.core.lagrange.unstableMode.launchAngleDeg).toBeCloseTo(19.55, 2)

    // Heavy-donor contrasting case: q = 3.00.
    const s30 = rocheState({ q: 3.0, fill: 1.0, streamView: 0 }, 0.5)
    expect(s30.core.lagrange.l1.x).toBeCloseTo(-0.3607, 4)
    expect(s30.core.rDonorEggleton).toBeCloseTo(0.4761, 4)
    expect(s30.core.rDonorVolume).toBeCloseTo(0.4785, 3)
    expect(s30.core.rAccretorEggleton).toBeCloseTo(0.289, 4)
    expect(s30.core.stream.rMin).toBeCloseTo(0.0339, 4)
    expect(s30.core.rCirc).toBeCloseTo(0.0942, 4)
    expect(s30.core.orbitalExponent).toBeCloseTo(4, 12)

    // Detached threshold case: q = 0.50, f = 0.70.
    const sDet = rocheState({ q: 0.5, fill: 0.7, streamView: 0 }, 0.5)
    expect(sDet.donorFill.overflowing).toBe(false)
    expect(sDet.donorFill.potentialGap).toBeCloseTo(0.419, 2)
    expect(sDet.donorFill.noseGap).toBeCloseTo(0.196, 2)

    // Timeline parcel interpolation endpoints.
    const pStart = sampleStreamAtFraction(s05.core.stream, 0)
    const pMid = sampleStreamAtFraction(s05.core.stream, 0.5)
    const pEnd = sampleStreamAtFraction(s05.core.stream, 1)
    expect(pStart.r1).toBeGreaterThan(0.55)
    expect(pMid.r1).toBeCloseTo(s05.core.stream.rMin, 4)
    expect(pEnd.r1).toBeCloseTo(s05.core.stream.rCross, 4)

    // Plate curve sampling stays monotonic in donor radius and circularisation radius.
    const curve = radiusVsMassRatioCurve()
    expect(curve.length).toBe(45)
    for (let i = 1; i < curve.length; i++) {
      expect(curve[i].rDonor).toBeGreaterThan(curve[i - 1].rDonor)
      expect(curve[i].rCirc).toBeLessThan(curve[i - 1].rCirc)
    }

    // Hessian helper sanity check at q = 0.15.
    const h015 = rocheHessianCollinear(solveLagrangePoints(0.15).l1.x, 0.15)
    expect(h015.lambdaX).toBeCloseTo(-14.697, 2)
    expect(h015.lambdaY).toBeCloseTo(5.849, 2)
  })
})
