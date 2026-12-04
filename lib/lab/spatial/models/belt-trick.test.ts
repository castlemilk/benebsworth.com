import { describe, expect, it } from 'vitest'
import {
  GAUGE_RATE, NEUTRON_GYROMAGNETIC_RATIO, SPINOR_PERIOD_MEASURED, apply, baseFrame, beltFrame, beltLift, beltTangent, bisector,
  boundaryCrossings, boundaryStations, bucklePosition, buckleTurn, centreline, column, determinant, endFrameError, fieldIntegralFor,
  interferometerIntensity, liftEndpoint, liftFarPoint, liftRadius, multiply, quatProduct, quatToMatrix, quaternion, ribbonSelfIntersections,
  rotationAngle, rotationAxis, rotationMatrix, rotationVector, sectionAxis, sectionPoint, tiltedAxis, totalTwist, twistDensity,
  type Mat3, type Quat,
} from './belt-trick'

const PI = Math.PI
const IDENTITY: Mat3 = [[1, 0, 0], [0, 1, 0], [0, 0, 1]]
const GRID = [0, 0.1, 0.25, 0.37, 0.5, 0.63, 0.75, 0.9, 1]
const deg = (radians: number) => radians * 180 / PI
const expectMatrix = (a: Mat3, b: Mat3, digits = 12) => a.flat().forEach((value, i) => expect(value).toBeCloseTo(b.flat()[i], digits))
const transpose = (m: Mat3): Mat3 => [column(m, 0), column(m, 1), column(m, 2)]

describe('the homotopy of loops in SO(3)', () => {
  it('stays in SO(3): orthogonal with determinant 1 at every s and t', () => {
    for (const turns of [1, 2, 3, 4]) for (const s of GRID) for (const t of GRID) for (const frame of [baseFrame(s, t, turns), beltFrame(s, t, turns)]) {
      expectMatrix(multiply(frame, transpose(frame)), IDENTITY)
      expect(determinant(frame)).toBeCloseTo(1, 12)
    }
  })
  it('holds both end frames at the identity for an even number of turns', () => {
    for (const turns of [2, 4]) for (let i = 0; i <= 100; i++) {
      expectMatrix(beltFrame(i / 100, 0, turns), IDENTITY)
      expectMatrix(beltFrame(i / 100, 1, turns), IDENTITY)
      expectMatrix(baseFrame(i / 100, 1, turns), IDENTITY)
    }
  })
  it('starts as N full twists about the belt and ends flat', () => {
    for (const t of GRID) {
      expectMatrix(beltFrame(0, t, 2), rotationMatrix([0, 0, 1], 4 * PI * t))
      expectMatrix(beltFrame(0, t, 1), rotationMatrix([0, 0, 1], 2 * PI * t))
      expectMatrix(beltFrame(1, t, 2), IDENTITY)
      expectMatrix(beltFrame(1, t, 1), IDENTITY)
    }
  })
  it('is the bare family seen from a frame turned by 3πs/2 about the normal', () => {
    expect(GAUGE_RATE).toBe(1.5)
    for (const s of GRID) for (const t of GRID) {
      const turn = rotationMatrix([0, 1, 0], 1.5 * PI * s)
      expectMatrix(beltFrame(s, t, 2), multiply(multiply(transpose(turn), baseFrame(s, t, 2)), turn))
      expectMatrix(beltFrame(s, t, 2, 0), baseFrame(s, t, 2))
    }
  })
  it('tilts the second axis from +z through +x to −z', () => {
    expect(tiltedAxis(0)).toEqual([0, 0, 1])
    expect(tiltedAxis(0.5)[0]).toBeCloseTo(1, 12)
    expect(tiltedAxis(1)[2]).toBeCloseTo(-1, 12)
  })
})

describe('the quaternion lift', () => {
  it('agrees with the product of two axis-angle quaternions and with the matrix product', () => {
    for (const turns of [1, 2, 3]) for (const s of GRID) for (const t of GRID) {
      const angle = turns * PI * t
      const product = quatProduct(quaternion([0, 0, 1], angle), quaternion(tiltedAxis(s), angle))
      beltLift(s, t, turns, 0).forEach((value, i) => expect(value).toBeCloseTo(product[i], 12))
      expectMatrix(quatToMatrix(beltLift(s, t, turns)), beltFrame(s, t, turns))
      expect(Math.hypot(...beltLift(s, t, turns))).toBeCloseTo(1, 12)
    }
  })
  it('is continuous in t with no sign flips: neighbouring samples stay close', () => {
    for (const turns of [1, 2]) for (const s of GRID) {
      let previous = beltLift(s, 0, turns)
      previous.forEach((v, k) => expect(v).toBeCloseTo([1, 0, 0, 0][k], 15))
      for (let i = 1; i <= 400; i++) {
        const next = beltLift(s, i / 400, turns)
        expect(Math.hypot(...next.map((v, k) => v - previous[k]))).toBeLessThan(0.02)
        previous = next
      }
    }
  })
  it('closes at +1 for two turns and ends at −1 for one held turn', () => {
    for (const s of GRID) expect(liftEndpoint(s, 2)[0]).toBeCloseTo(1, 12)
    expect(liftEndpoint(0, 1)[0]).toBeCloseTo(-1, 12)
    expect(liftEndpoint(0, 3)[0]).toBeCloseTo(-1, 12)
    expect(liftEndpoint(0.5, 4)[0]).toBeCloseTo(1, 12)
  })
  it('traces a circle of radius cos(πs/2) through +1 whose far point has w = −cos πs', () => {
    expect(liftRadius(0)).toBe(1)
    expect(liftRadius(0.5)).toBeCloseTo(0.7071, 4)
    expect(liftRadius(0.25)).toBeCloseTo(0.9239, 4)
    expect(liftRadius(1)).toBeCloseTo(0, 12)
    for (const s of GRID) {
      // Independent of the closed form: the circumcentre is the mean of equally spaced samples.
      const samples = Array.from({ length: 360 }, (_, i) => beltLift(s, i / 360, 2))
      const centre = [0, 1, 2, 3].map(k => samples.reduce((sum, q) => sum + q[k], 0) / 360)
      for (const q of samples) expect(Math.hypot(...q.map((v, k) => v - centre[k]))).toBeCloseTo(liftRadius(s), 10)
      expect(Math.min(...samples.map(q => q[0]))).toBeCloseTo(liftFarPoint(s), 10)
      expect(beltLift(s, 0.5, 2)[0]).toBeCloseTo(-Math.cos(PI * s), 12)
    }
  })
})

describe('the rotation-vector ball', () => {
  it('keeps the whole loop in the plane of the section axis and the normal', () => {
    for (const turns of [1, 2]) for (const s of GRID) for (let i = 0; i <= 80; i++) {
      const v = rotationVector(beltLift(s, i / 80, turns)), m = sectionAxis(s)
      const out = v[0] * m[2] - v[2] * m[0]
      expect(Math.abs(out)).toBeLessThan(1e-9)
      const [p, r] = sectionPoint(s, i / 80, turns)
      expect(Math.hypot(p, r)).toBeLessThanOrEqual(PI + 1e-9)
      expect(Math.hypot(p, r)).toBeCloseTo(rotationAngle(beltLift(s, i / 80, turns)), 6)
    }
    expect(sectionAxis(0.5, 0)).toEqual(bisector(0.5))
  })
  it('counts boundary crossings by brute force: 2 then 0 for two turns, 1 then 0 for one', () => {
    for (const turns of [1, 2, 3, 4]) for (const s of [0, 0.1, 0.25, 0.4, 0.49, 0.51, 0.6, 0.75, 0.9, 1]) {
      let flips = 0, previous = 1
      for (let i = 1; i <= 20000; i++) {
        const w = beltLift(s, i / 20000, turns)[0]
        if (Math.abs(w) > 1e-9 && Math.sign(w) !== previous) { flips++; previous = Math.sign(w) }
      }
      expect(boundaryCrossings(s, turns).count).toBe(flips)
      expect(flips).toBe(s < 0.5 ? turns : 0)
      for (const t of boundaryStations(s, turns)) expect(Math.abs(beltLift(s, t, turns)[0])).toBeLessThan(1e-12)
    }
  })
  it('keeps the parity of a closed loop: even for two turns at every s, odd for one held turn', () => {
    for (let i = 0; i <= 200; i++) {
      const two = boundaryCrossings(i / 200, 2)
      expect(two.closed).toBe(true)
      expect(two.count % 2).toBe(0)
    }
    expect(boundaryCrossings(0, 1)).toEqual({ count: 1, grazing: false, closed: true })
    expect(boundaryCrossings(0.5, 2)).toEqual({ count: 0, grazing: true, closed: true })
    expect(boundaryCrossings(0.25, 1).closed).toBe(false)
    expect(boundaryStations(0, 2)).toEqual([0.25, 0.75])
  })
  it('reads the worked rungs at s = ½: a half turn about the normal and a third of a turn', () => {
    const middle = beltLift(0.5, 0.5, 2)
    expect(deg(rotationAngle(middle))).toBeCloseTo(180, 9)
    rotationAxis(middle)!.forEach((v, i) => expect(v).toBeCloseTo([0, 1, 0][i], 9))
    expectMatrix(beltFrame(0.5, 0.5, 2), rotationMatrix([0, 1, 0], PI))
    // Ungauged, a quarter of the way along is R_z(90°)R_x(90°): the cyclic permutation x → y → z.
    expectMatrix(baseFrame(0.5, 0.25, 2), [[0, 0, 1], [1, 0, 0], [0, 1, 0]])
    expect(deg(rotationAngle(beltLift(0.5, 0.25, 2)))).toBeCloseTo(120, 9)
    rotationAxis(beltLift(0.5, 0.25, 2, 0))!.forEach(v => expect(v).toBeCloseTo(1 / Math.sqrt(3), 9))
    rotationAxis(beltLift(0.5, 0.25, 2))!.forEach((v, i) => expect(v).toBeCloseTo([-0.8165, 0.5774, 0][i], 4))
    expect(rotationAxis([1, 0, 0, 0])).toBeNull()
    expect(rotationVector([1, 0, 0, 0])).toEqual([0, 0, 0])
  })
})

describe('one turn cannot be undone with the buckle held', () => {
  it('forces the end frame R_y(−2πs): zero error only at s = 0 and s = 1', () => {
    for (let i = 0; i <= 100; i++) {
      const s = i / 100
      expectMatrix(beltFrame(s, 1, 1), rotationMatrix([0, 1, 0], -2 * PI * s), 11)
      expect(endFrameError(s, 1)).toBeCloseTo(2 * PI * Math.min(s, 1 - s), 9)
      expect(endFrameError(s, 2)).toBeCloseTo(0, 6)
      if (i > 0 && i < 100) expect(endFrameError(s, 1)).toBeGreaterThan(0.06)
      expect(liftEndpoint(s, 1)[0]).toBeCloseTo(-Math.cos(PI * s), 12)
    }
    expect(deg(endFrameError(0.5, 1))).toBeCloseTo(180, 9)
    expect(deg(buckleTurn(0.25, 1))).toBeCloseTo(90, 12)
    expect(deg(buckleTurn(1, 1))).toBeCloseTo(360, 12)
    expect(buckleTurn(0.7, 2)).toBe(0)
  })
})

describe('the belt in space', () => {
  it('matches midpoint quadrature of the tangent taken from the rotation matrices', () => {
    for (const turns of [1, 2]) for (const rate of [0, GAUGE_RATE]) for (const s of [0, 0.13, 0.3, 0.5, 0.77, 1]) for (const t of [0.2, 0.5, 0.83, 1]) {
      const n = 4000, sum = [0, 0, 0]
      for (let i = 0; i < n; i++) beltTangent(s, (i + 0.5) * t / n, turns, rate).forEach((v, k) => { sum[k] += v * t / n })
      centreline(s, t, turns, rate).forEach((v, k) => expect(v).toBeCloseTo(sum[k], 7))
    }
  })
  it('keeps unit speed, so the belt has unit length at every s', () => {
    for (const s of GRID) for (const t of GRID) expect(Math.hypot(...beltTangent(s, t, 2))).toBeCloseTo(1, 12)
    expect(apply(beltFrame(0.3, 0.6, 2), [0, 0, 1])).toEqual(beltTangent(0.3, 0.6, 2))
  })
  it('carries the buckle from the far end, behind the clamp, and back', () => {
    bucklePosition(0, 2).forEach((v, i) => expect(v).toBeCloseTo([0, 0, 1][i], 12))
    bucklePosition(1, 2).forEach((v, i) => expect(v).toBeCloseTo([0, 0, 1][i], 12))
    bucklePosition(0.5, 2).forEach((v, i) => expect(v).toBeCloseTo([0.25, 0, -0.25][i], 12))
    expect(Math.hypot(...bucklePosition(0.5, 2))).toBeCloseTo(0.3536, 4)
    bucklePosition(0.5, 2, 0).forEach((v, i) => expect(v).toBeCloseTo([0.5, 0, 0][i], 12))
  })
  it('integrates the twist density to N cos³(πs/2), from N turns to none', () => {
    for (const turns of [1, 2]) for (const rate of [0, 1, GAUGE_RATE]) for (const s of GRID) {
      // Independent: finite-difference twist rate (d × d′) · T of the ribbon's width vector.
      const n = 4000
      let twist = 0, density = 0
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n, h = 1e-5
        const a = column(beltFrame(s, t - h, turns, rate), 0), b = column(beltFrame(s, t + h, turns, rate), 0)
        const d = column(beltFrame(s, t, turns, rate), 0), T = beltTangent(s, t, turns, rate)
        const rate3 = [0, 1, 2].map(k => (b[k] - a[k]) / (2 * h))
        const crossed = [d[1] * rate3[2] - d[2] * rate3[1], d[2] * rate3[0] - d[0] * rate3[2], d[0] * rate3[1] - d[1] * rate3[0]]
        twist += (crossed[0] * T[0] + crossed[1] * T[1] + crossed[2] * T[2]) / (2 * PI * n)
        density += twistDensity(s, t, turns, rate) / n
      }
      expect(totalTwist(s, turns, rate)).toBeCloseTo(twist, 6)
      expect(density).toBeCloseTo(twist, 6)
    }
    for (const s of GRID) expect(totalTwist(s, 2)).toBeCloseTo(2 * Math.cos(PI * s / 2) ** 3, 12)
    expect(totalTwist(0, 2)).toBe(2)
    expect(totalTwist(0.25, 2)).toBeCloseTo(1.577, 3)
    expect(totalTwist(0.5, 2)).toBeCloseTo(0.707, 3)
    expect(totalTwist(1, 2)).toBeCloseTo(0, 12)
    expect(totalTwist(0.5, 1)).toBeCloseTo(0.354, 3)
    expect(totalTwist(2 / 3, 2, 0)).toBeCloseTo(-0.25, 12)
  })
  it('passes through a whole turn of twist on the way down: twist is not quantised', () => {
    // Review: 2 cos³(πs/2) = 1 at s = (2/π) acos(2^(−1/3)) = 0.416, with both end frames still held.
    const s = 2 / PI * Math.acos(2 ** (-1 / 3))
    expect(s).toBeCloseTo(0.416, 3)
    expect(totalTwist(s, 2)).toBeCloseTo(1, 12)
    expectMatrix(beltFrame(s, 1, 2), IDENTITY)
    for (let i = 1; i <= 100; i++) expect(totalTwist(i / 100, 2)).toBeLessThan(totalTwist((i - 1) / 100, 2))
  })
  it('keeps far-apart parts of the drawn strip more than a strip width apart', () => {
    // Review: a second embeddedness criterion that shares no code with ribbonSelfIntersections. Any two centreline
    // points at least 0.15 belt lengths apart along the belt stay farther apart in space than the strip is wide (0.10).
    for (const turns of [1, 2]) {
      let closest = Infinity
      for (let i = 0; i <= 100; i++) {
        const points = Array.from({ length: 101 }, (_, j) => centreline(i / 100, j / 100, turns))
        for (let a = 0; a <= 100; a++) for (let b = a + 15; b <= 100; b++) closest = Math.min(closest, Math.hypot(...points[a].map((v, k) => v - points[b][k])))
      }
      expect(closest).toBeGreaterThan(0.13)
    }
    // The ungauged family fails the same criterion where the mesh test reports a crossing.
    const bare = Array.from({ length: 101 }, (_, j) => centreline(0.32, j / 100, 2, 0))
    let closest = Infinity
    for (let a = 0; a <= 100; a++) for (let b = a + 15; b <= 100; b++) closest = Math.min(closest, Math.hypot(...bare[a].map((v, k) => v - bare[b][k])))
    expect(closest).toBeLessThan(0.1)
  })
  it('is embedded in the drawn gauge and passes through itself without it', () => {
    for (const turns of [1, 2]) for (let i = 0; i <= 200; i++) expect(ribbonSelfIntersections(i / 200, turns, 0.05)).toBe(0)
    const crossing: number[] = []
    for (let i = 0; i <= 200; i++) if (ribbonSelfIntersections(i / 200, 2, 0.05, 0) > 0) crossing.push(i / 200)
    expect(crossing[0]).toBeCloseTo(0.28, 2)
    expect(crossing[crossing.length - 1]).toBeCloseTo(0.37, 2)
    expect(crossing).toContain(0.3)
  })
})

describe('the neutron experiment', () => {
  it('has period 4π in the precession angle and a dark fringe at one full turn', () => {
    expect(interferometerIntensity(0)).toBe(1)
    expect(interferometerIntensity(2 * PI)).toBeCloseTo(0, 12)
    expect(interferometerIntensity(4 * PI)).toBeCloseTo(1, 12)
    for (const alpha of [0.3, 1.7, 5]) expect(interferometerIntensity(alpha + 4 * PI)).toBeCloseTo(interferometerIntensity(alpha), 12)
    // Same sign from the SU(2) matrix exp(−iασ_z/2): its upper-left entry is cos(α/2) − i sin(α/2).
    const q: Quat = quaternion([0, 0, 1], 2 * PI)
    expect(q[0]).toBeCloseTo(-1, 12)
  })
  it('agrees with the measured period of Rauch et al. (1978) within one standard error', () => {
    // Z. Phys. B 29, 281 (1978): α = 716.8 ± 3.8 degrees, doi:10.1007/BF01321193.
    expect(SPINOR_PERIOD_MEASURED).toEqual({ valueDeg: 716.8, sigmaDeg: 3.8 })
    expect(Math.abs(720 - SPINOR_PERIOD_MEASURED.valueDeg)).toBeLessThan(SPINOR_PERIOD_MEASURED.sigmaDeg)
    expect(Math.abs(360 - SPINOR_PERIOD_MEASURED.valueDeg) / SPINOR_PERIOD_MEASURED.sigmaDeg).toBeGreaterThan(90)
  })
  it('needs 0.151 mT m of field integral for a 4π turn of a thermal neutron', () => {
    // CODATA 2022: γ_n = 1.832 471 74(43) × 10⁸ s⁻¹ T⁻¹.
    expect(NEUTRON_GYROMAGNETIC_RATIO).toBeCloseTo(1.83247174e8, -1)
    expect(fieldIntegralFor(4 * PI) * 1e3).toBeCloseTo(0.1509, 4)
    expect(fieldIntegralFor(2 * PI)).toBeCloseTo(fieldIntegralFor(4 * PI) / 2, 15)
  })
})
