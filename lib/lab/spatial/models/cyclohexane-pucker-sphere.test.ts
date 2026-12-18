import { describe, expect, it, vi } from 'vitest'
import type { Vec3 } from '../types'
import {
  ACTIVATION_ENTROPY,
  BOAT_KJ_MID,
  BOAT_KJ_RANGE,
  BOLTZMANN,
  BOND_LENGTH,
  DEG,
  ENVELOPE_COLATITUDE,
  GAS_CONSTANT,
  HALF_CHAIR_COLATITUDE,
  HALF_CHAIR_KJ,
  LANDMARKS,
  LITERATURE,
  PLANCK,
  TAU,
  TETRAHEDRAL,
  TWIST_BOAT_KJ,
  activationFreeEnergy,
  axialAtNorthIsTop,
  boatAmplitude,
  boltzmannFactor,
  chairAmplitude,
  chairEscapeRate,
  chairTorsion,
  coplanarityDefect,
  displacements,
  eyringRate,
  flipGuideCurve,
  greatCircle,
  literatureEnergy,
  meanPlane,
  nearestLandmark,
  puckerAmplitudes,
  puckerFromCoordinates,
  puckerState,
  ringAngles,
  ringGeometry,
  ringTorsions,
  substituents,
  twistBoatAmplitude,
} from './cyclohexane-pucker-sphere'

// The ring solver is cheap, but these sweeps share the machine with other suites.
vi.setConfig({ testTimeout: 30000 })

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const length = (a: Vec3) => Math.hypot(...a)
const bondLengths = (points: Vec3[]) => points.map((point, j) => length(sub(points[(j + 1) % points.length], point)))

/** Deterministic pseudo-random numbers in [0, 1). */
function lcg(seed: number) {
  let state = seed >>> 0
  return () => { state = (Math.imul(state, 1664525) + 1013904223) >>> 0; return state / 4294967296 }
}

/** Rotate about an arbitrary axis (Rodrigues) and translate: the inverse transform must not care. */
function rigid(points: Vec3[], axis: Vec3, angle: number, shift: Vec3): Vec3[] {
  const n = length(axis)
  const k: Vec3 = [axis[0] / n, axis[1] / n, axis[2] / n]
  return points.map(p => {
    const kxp: Vec3 = [k[1] * p[2] - k[2] * p[1], k[2] * p[0] - k[0] * p[2], k[0] * p[1] - k[1] * p[0]]
    const kp = dot(k, p)
    return [0, 1, 2].map(i => p[i] * Math.cos(angle) + kxp[i] * Math.sin(angle) + k[i] * kp * (1 - Math.cos(angle)) + shift[i]) as Vec3
  })
}

/** Cremer and Pople (1975), Table I: sucrose after the neutron diffraction study of Brown and Levy. */
const PYRANOID: Vec3[] = [
  [0, 1.3839, 0.1976], [1.1997, 0.7624, -0.2106], [1.2356, -0.704, 0.2393],
  [0.011, -1.4564, -0.255], [-1.23, -0.7208, 0.242], [-1.2164, 0.735, -0.2133],
]
const FURANOID: Vec3[] = [
  [0, 1.2111, -0.0189], [1.1622, 0.4349, 0.1461], [0.7425, -1.0012, -0.2174], [-0.7221, -1.0309, 0.2057], [-1.1826, 0.3861, -0.1154],
]

describe('Cremer-Pople transform and its inverse', () => {
  it('satisfies the three mean-plane conditions and Σ z² = Q² for any (Q, θ, φ)', () => {
    const random = lcg(11)
    for (let trial = 0; trial < 200; trial++) {
      const Q = 0.2 + random()
      const theta = random() * Math.PI
      const phi = random() * TAU
      const z = displacements(Q, theta, phi)
      expect(z.reduce((sum, value) => sum + value, 0)).toBeCloseTo(0, 13)
      expect(z.reduce((sum, value, j) => sum + value * Math.cos((TAU * j) / 6), 0)).toBeCloseTo(0, 13)
      expect(z.reduce((sum, value, j) => sum + value * Math.sin((TAU * j) / 6), 0)).toBeCloseTo(0, 13)
      expect(Math.hypot(...z)).toBeCloseTo(Q, 13)
    }
  })

  it('recovers (Q, θ, φ) from Cartesian coordinates after any rigid motion, for three different in-plane projections', () => {
    const random = lcg(2026)
    for (let trial = 0; trial < 120; trial++) {
      const Q = 0.3 + 0.6 * random()
      const theta = 0.02 + (Math.PI - 0.04) * random()
      const phi = random() * TAU
      const z = displacements(Q, theta, phi)
      const leastStrain = ringGeometry(Q, theta, phi).positions
      // A regular hexagonal projection of radius 1.44 Å, numbered clockwise seen from +z.
      const regular = z.map((value, j) => [1.44 * Math.sin((TAU * j) / 6), 1.44 * Math.cos((TAU * j) / 6), value] as Vec3)
      // An irregular but centred projection: each atom pushed along its own radius by a different amount.
      const stretch = [1.3, 1.6, 1.3, 1.6, 1.3, 1.6]
      const lumpy = z.map((value, j) => [stretch[j] * Math.sin((TAU * j) / 6), stretch[j] * Math.cos((TAU * j) / 6), value] as Vec3)
      for (const shape of [leastStrain, regular, lumpy]) {
        const moved = rigid(shape, [random() - 0.5, random() - 0.5, random() - 0.5], random() * TAU, [3 * random(), -2 * random(), random()])
        const back = puckerFromCoordinates(moved)
        expect(back.Q).toBeCloseTo(Q, 11)
        expect(back.theta).toBeCloseTo(theta, 10)
        expect(Math.cos(back.phi - phi)).toBeCloseTo(1, 12)
        expect(back.q2).toBeCloseTo(Q * Math.sin(theta), 11)
        expect(back.q3).toBeCloseTo(Q * Math.cos(theta), 11)
        back.z.forEach((value, j) => expect(value).toBeCloseTo(z[j], 11))
      }
    }
  })

  it('reproduces the published puckering parameters of the sucrose rings', () => {
    const pyranoid = puckerFromCoordinates(PYRANOID)
    // Published: q₂ = 0.050, φ₂ = 183.7°, q₃ = 0.554, Q = 0.556, θ = 5.2°, from coordinates rounded to 10⁻⁴ Å.
    expect(Math.abs(pyranoid.q2 - 0.05)).toBeLessThan(0.0006)
    expect(Math.abs(pyranoid.q3 - 0.554)).toBeLessThan(0.0006)
    expect(Math.abs(pyranoid.Q - 0.556)).toBeLessThan(0.0011)
    expect(Math.abs(pyranoid.theta / DEG - 5.2)).toBeLessThan(0.1)
    expect(Math.abs(pyranoid.phi / DEG - 183.7)).toBeLessThan(1)
    // The tabulated frame already has z along n.
    expect(pyranoid.normal[2]).toBeCloseTo(1, 9)
    pyranoid.z.forEach((value, j) => expect(value).toBeCloseTo(PYRANOID[j][2], 9))

    const furanoid = puckerAmplitudes(FURANOID)
    // Published: q₂ = 0.353, φ₂ = 265.1°.
    expect(furanoid.pairs).toHaveLength(1)
    expect(furanoid.crown).toBeUndefined()
    expect(Math.abs(furanoid.pairs[0].q - 0.353)).toBeLessThan(0.0005)
    expect(Math.abs(furanoid.pairs[0].phi / DEG - 265.1)).toBeLessThan(0.05)
  })

  it('puts the top of the ring on the side from which the numbering runs clockwise', () => {
    const clockwise = Array.from({ length: 6 }, (_, j) => [Math.sin((TAU * j) / 6), Math.cos((TAU * j) / 6), 0.1 * (j % 2 ? -1 : 1)] as Vec3)
    expect(meanPlane(clockwise).normal[2]).toBeCloseTo(1, 12)
    expect(puckerFromCoordinates(clockwise).theta).toBeCloseTo(0, 12)
    // Numbering the same atoms the other way round turns the ring over: the chair becomes the inverted chair.
    const anticlockwise = [clockwise[0], ...clockwise.slice(1).reverse()]
    expect(meanPlane(anticlockwise).normal[2]).toBeCloseTo(-1, 12)
  })
})

describe('strain-free shapes in closed form', () => {
  it('gives the tetrahedral chair z₁ = L/6 and Q = L/√6: 0.625 Å at 1.53 Å and 0.63 Å at 1.54 Å', () => {
    expect(chairAmplitude(1, TETRAHEDRAL)).toBeCloseTo(1 / Math.sqrt(6), 14)
    expect(chairAmplitude(BOND_LENGTH, TETRAHEDRAL)).toBeCloseTo(0.62462, 5)
    expect(chairAmplitude(BOND_LENGTH, TETRAHEDRAL).toFixed(3)).toBe('0.625')
    expect(chairAmplitude(1.54, TETRAHEDRAL).toFixed(2)).toBe('0.63')
    expect(displacements(chairAmplitude(BOND_LENGTH, TETRAHEDRAL), 0, 0)[0]).toBeCloseTo(BOND_LENGTH / 6, 14)
    expect(chairAmplitude(1, 120 * DEG)).toBeCloseTo(0, 7)
    expect(chairTorsion(TETRAHEDRAL) / DEG).toBeCloseTo(60, 10)
  })

  it('agrees with a chair built directly from its bond length and angle', () => {
    for (const alphaDeg of [104, 109.4712206, 111.05, 114, 118]) {
      const alpha = alphaDeg * DEG
      const L = 1.53
      const rho = L * Math.sqrt((2 * (1 - Math.cos(alpha))) / 3)
      const h = Math.sqrt(L * L - rho * rho) / 2
      const chair = Array.from({ length: 6 }, (_, j) => [rho * Math.sin((TAU * j) / 6), rho * Math.cos((TAU * j) / 6), j % 2 ? -h : h] as Vec3)
      bondLengths(chair).forEach(bond => expect(bond).toBeCloseTo(L, 12))
      ringAngles(chair).forEach(angle => expect(angle).toBeCloseTo(alpha, 12))
      ringTorsions(chair).forEach(torsion => expect(Math.abs(torsion)).toBeCloseTo(chairTorsion(alpha), 11))
      const back = puckerFromCoordinates(chair)
      expect(back.Q).toBeCloseTo(chairAmplitude(L, alpha), 12)
      expect(back.theta).toBeCloseTo(0, 10)
    }
  })

  it('flattens to Q = 0.573 Å and a 55.9° torsion at the electron-diffraction geometry', () => {
    const { bond, angleDeg, torsionDeg } = LITERATURE.electronDiffraction
    expect(chairAmplitude(bond, angleDeg * DEG)).toBeCloseTo(0.5734, 4)
    expect(chairAmplitude(bond, angleDeg * DEG).toFixed(3)).toBe('0.573')
    // The measured torsion is an independent check on the relation between angle and torsion.
    expect((chairTorsion(angleDeg * DEG) / DEG).toFixed(1)).toBe(torsionDeg.toFixed(1))
  })

  it('agrees with a C2v boat and a D2 twist-boat built directly with every angle tetrahedral', () => {
    const L = BOND_LENGTH
    const alpha = TETRAHEDRAL
    // Boat: rectangle 2, 3, 5, 6 in the plane z = 0, atoms 1 and 4 raised. Numbered clockwise seen from +z.
    const d = 2 * L * Math.sin(alpha / 2)
    const h = L * Math.sqrt(Math.sin(alpha) ** 2 - Math.sin(alpha / 2) ** 2)
    const x = L / 2 - L * Math.cos(alpha)
    const boat: Vec3[] = [[x, 0, h], [L / 2, -d / 2, 0], [-L / 2, -d / 2, 0], [-x, 0, h], [-L / 2, d / 2, 0], [L / 2, d / 2, 0]]
    bondLengths(boat).forEach(bond => expect(bond).toBeCloseTo(L, 12))
    ringAngles(boat).forEach(angle => expect(angle).toBeCloseTo(alpha, 12))
    const boatBack = puckerFromCoordinates(boat)
    expect(boatBack.theta / DEG).toBeCloseTo(90, 10)
    expect(Math.cos(boatBack.phi)).toBeCloseTo(1, 12)
    expect(boatBack.Q).toBeCloseTo(boatAmplitude(L, alpha), 12)
    expect(boatAmplitude(L, alpha)).toBeCloseTo(0.83283, 5)
    // The tetrahedral boat is exactly 4/3 as puckered as the tetrahedral chair.
    expect(boatAmplitude(1, alpha) / chairAmplitude(1, alpha)).toBeCloseTo(4 / 3, 13)

    // Twist-boat: atoms 1 and 4 on the x axis, three mutually perpendicular twofold axes.
    const A = L * Math.sqrt((1 + Math.cos(alpha)) / 2)
    const b = (-A + Math.sqrt(A * A + 2 * L * L * (0.5 - Math.cos(alpha)))) / 2
    const e = Math.sqrt((L * L) / 4 - b * b)
    const c = Math.sqrt((L * L * (1 - Math.cos(alpha))) / 2 - e * e)
    const a = A + b
    // Clockwise seen from +z.
    const twist: Vec3[] = [[a, 0, 0], [b, -c, -e], [-b, -c, e], [-a, 0, 0], [-b, c, -e], [b, c, e]]
    bondLengths(twist).forEach(bond => expect(bond).toBeCloseTo(L, 12))
    ringAngles(twist).forEach(angle => expect(angle).toBeCloseTo(alpha, 12))
    const twistBack = puckerFromCoordinates(twist)
    expect(twistBack.theta / DEG).toBeCloseTo(90, 10)
    expect(twistBack.phi / DEG).toBeCloseTo(90, 9)
    expect(twistBack.Q).toBeCloseTo(twistBoatAmplitude(L, alpha), 12)
    expect(twistBoatAmplitude(L, alpha)).toBeCloseTo(0.83754, 5)
    const torsions = ringTorsions(twist).map(value => Math.abs(value) / DEG).sort((p, q) => p - q)
    expect(torsions[0]).toBeCloseTo(33.16, 2)
    expect(torsions[5]).toBeCloseTo(70.64, 2)
  })
})

describe('landmarks of the sphere', () => {
  it('finds the half-chair at tan θ = √(3/2) and the envelope at tan θ = √2 by bisection on coplanarity', () => {
    const root = (atoms: number[], phi: number) => {
      // The signed out-of-plane distance of the last listed atom from the plane of the first three changes sign at the root.
      const defect = (theta: number) => {
        const z = displacements(1, theta, phi)
        const [p, q, r, s] = atoms.map(i => [Math.sin((TAU * i) / 6), Math.cos((TAU * i) / 6), z[i]] as Vec3)
        const u = sub(q, p)
        const v = sub(r, p)
        const normal: Vec3 = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
        return dot(normal, sub(s, p))
      }
      let lo = 0.3
      let hi = 1.4
      expect(defect(lo) * defect(hi)).toBeLessThan(0)
      for (let i = 0; i < 80; i++) { const mid = (lo + hi) / 2; if (defect(lo) * defect(mid) <= 0) hi = mid; else lo = mid }
      return (lo + hi) / 2
    }
    // Half-chair at φ = 90°: atoms 4, 5, 6, 1 coplanar (indices 3, 4, 5, 0), as Cremer and Pople state.
    expect(root([3, 4, 5, 0], 90 * DEG)).toBeCloseTo(HALF_CHAIR_COLATITUDE, 12)
    expect(Math.tan(HALF_CHAIR_COLATITUDE)).toBeCloseTo(Math.sqrt(1.5), 14)
    expect(HALF_CHAIR_COLATITUDE / DEG).toBeCloseTo(50.7685, 4)
    expect(coplanarityDefect(displacements(1, HALF_CHAIR_COLATITUDE, 90 * DEG), [3, 4, 5, 0])).toBeLessThan(1e-14)
    // Envelope at φ = 0°: atoms 2, 3, 4, 5, 6 coplanar. Any four of them fix the same root.
    expect(root([1, 2, 3, 4], 0)).toBeCloseTo(ENVELOPE_COLATITUDE, 12)
    expect(root([2, 3, 4, 5], 0)).toBeCloseTo(ENVELOPE_COLATITUDE, 12)
    expect(Math.tan(ENVELOPE_COLATITUDE)).toBeCloseTo(Math.SQRT2, 14)
    expect(ENVELOPE_COLATITUDE / DEG).toBeCloseTo(54.7356, 4)
    expect(coplanarityDefect(displacements(1, ENVELOPE_COLATITUDE, 0), [1, 2, 3, 4, 5])).toBeLessThan(1e-14)
    // The pass is 28.2% of the way from pole to pole.
    expect((HALF_CHAIR_COLATITUDE / Math.PI) * 100).toBeCloseTo(28.2, 1)
  })

  it('lists 38 landmarks: 2 chairs, 12 half-chairs, 12 envelopes, 6 twist-boats, 6 boats', () => {
    const count = (kind: string) => LANDMARKS.filter(item => item.kind === kind).length
    expect(LANDMARKS).toHaveLength(38)
    expect(count('chair')).toBe(2)
    expect(count('half-chair')).toBe(12)
    expect(count('envelope')).toBe(12)
    expect(count('twist-boat')).toBe(6)
    expect(count('boat')).toBe(6)
    // Boats and twist-boats alternate every 30° round the equator.
    const equator = LANDMARKS.filter(item => Math.abs(item.thetaDeg - 90) < 1e-9).sort((p, q) => p.phiDeg - q.phiDeg)
    expect(equator.map(item => item.phiDeg)).toEqual([0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330])
    equator.forEach((item, i) => expect(item.kind).toBe(i % 2 ? 'twist-boat' : 'boat'))
    // Every landmark of a kind has the same pattern of displacement magnitudes, on different atoms.
    for (const kind of ['half-chair', 'envelope', 'twist-boat', 'boat'] as const) {
      const patterns = LANDMARKS.filter(item => item.kind === kind)
        .map(item => displacements(1, item.thetaDeg * DEG, item.phiDeg * DEG).map(Math.abs).sort((p, q) => p - q))
      for (const pattern of patterns) pattern.forEach((value, i) => expect(value).toBeCloseTo(patterns[0][i], 12))
    }
    expect(LANDMARKS.find(item => item.kind === 'boat' && item.phiDeg === 0)?.name).toBe('boat, C1 and C4 up')
    expect(LANDMARKS.find(item => item.kind === 'twist-boat' && item.phiDeg === 90)?.name).toBe('twist-boat, axis through C1 and C4')
    expect(LANDMARKS.find(item => item.kind === 'half-chair' && item.phiDeg === 90 && item.thetaDeg < 90)?.name).toBe('half-chair, C2 down and C3 up')
    expect(LANDMARKS.find(item => item.kind === 'envelope' && item.phiDeg === 0 && item.thetaDeg < 90)?.name).toBe('envelope, flap C1 up')
  })

  it('names the nearest landmark and measures the arc to it', () => {
    expect(greatCircle(0, 1, Math.PI, 2)).toBeCloseTo(Math.PI, 12)
    expect(greatCircle(Math.PI / 2, 0, Math.PI / 2, Math.PI / 6)).toBeCloseTo(Math.PI / 6, 12)
    const onPass = nearestLandmark(HALF_CHAIR_COLATITUDE, 90 * DEG)
    expect(onPass.landmark.kind).toBe('half-chair')
    expect(onPass.distance).toBeLessThan(1e-7)
    expect(nearestLandmark(90 * DEG, 44 * DEG).landmark.kind).toBe('twist-boat')
    expect(nearestLandmark(90 * DEG, 46 * DEG).landmark.kind).toBe('boat')
    expect(nearestLandmark(3 * DEG, 200 * DEG).landmark.name).toBe('chair, odd carbons up')
    expect(nearestLandmark(178 * DEG, 20 * DEG).landmark.name).toBe('inverted chair, odd carbons down')
    // A half-chair and its neighbouring envelope are 24.1° of arc apart.
    expect(greatCircle(HALF_CHAIR_COLATITUDE, 30 * DEG, ENVELOPE_COLATITUDE, 0) / DEG).toBeCloseTo(24.1, 1)
  })
})

describe('the least-angle-strain ring', () => {
  it('keeps all six bonds at 1.53 Å, closes exactly and sits at a constrained stationary point everywhere', () => {
    // Worst case over 2,394 states; asserting once keeps the sweep quick on a busy machine.
    const worst = { bond: 0, closure: 0, stationarity: 0, iterations: 0, centre: 0, gauge: 0, tilt: 0 }
    let minRadius = Infinity
    let minClockwise = Infinity
    let count = 0
    for (let Q = 0.3; Q <= 0.9001; Q += 0.1) {
      for (let thetaDeg = 0; thetaDeg <= 180; thetaDeg += 10) {
        for (let phiDeg = 0; phiDeg < 360; phiDeg += 20) {
          const ring = ringGeometry(Q, thetaDeg * DEG, phiDeg * DEG)
          count++
          for (const bond of bondLengths(ring.positions)) worst.bond = Math.max(worst.bond, Math.abs(bond - BOND_LENGTH))
          worst.closure = Math.max(worst.closure, ring.closure)
          worst.stationarity = Math.max(worst.stationarity, ring.stationarity)
          worst.iterations = Math.max(worst.iterations, ring.iterations)
          // Centred, atom 1 on +y, numbered clockwise seen from +z.
          worst.centre = Math.max(
            worst.centre,
            Math.abs(ring.positions.reduce((sum, point) => sum + point[0], 0)),
            Math.abs(ring.positions.reduce((sum, point) => sum + point[1], 0)),
          )
          worst.gauge = Math.max(worst.gauge, Math.abs(ring.positions[0][0]))
          worst.tilt = Math.max(worst.tilt, Math.abs(meanPlane(ring.positions).normal[2] - 1))
          minRadius = Math.min(minRadius, ring.positions[0][1])
          minClockwise = Math.min(minClockwise, ring.positions[1][0])
        }
      }
    }
    expect(count).toBe(2394)
    expect(worst.bond).toBeLessThan(1e-11)
    expect(worst.closure).toBeLessThan(1e-12)
    expect(worst.stationarity).toBeLessThan(1e-9)
    expect(worst.iterations).toBeLessThan(80)
    expect(worst.centre).toBeLessThan(1e-11)
    expect(worst.gauge).toBeLessThan(1e-11)
    expect(worst.tilt).toBeLessThan(1e-11)
    expect(minRadius).toBeGreaterThan(1)
    expect(minClockwise).toBeGreaterThan(0)
  }, 30000)

  it('is a minimum: no bond-length-preserving shuffle of the projection lowers the angle strain', () => {
    const random = lcg(77)
    const strain = (points: Vec3[]) => ringAngles(points).reduce((sum, angle) => sum + (angle - TETRAHEDRAL) ** 2, 0)
    for (const [Q, thetaDeg, phiDeg] of [[0.625, 50.8, 90], [0.625, 90, 90], [0.7, 30, 200], [0.45, 120, 15], [0.85, 75, 310], [0.625, 54.7, 0]]) {
      const ring = ringGeometry(Q, thetaDeg * DEG, phiDeg * DEG)
      const best = strain(ring.positions)
      for (let trial = 0; trial < 40; trial++) {
        // Jiggle the projection, then pull every bond back to 1.53 Å without touching the heights.
        const shaken = ring.positions.map(point => [point[0] + 0.08 * (random() - 0.5), point[1] + 0.08 * (random() - 0.5), point[2]] as Vec3)
        for (let sweep = 0; sweep < 400; sweep++) {
          for (let j = 0; j < 6; j++) {
            const k = (j + 1) % 6
            const dx = shaken[k][0] - shaken[j][0]
            const dy = shaken[k][1] - shaken[j][1]
            const want = Math.sqrt(BOND_LENGTH ** 2 - (shaken[k][2] - shaken[j][2]) ** 2)
            const scale = (want / Math.hypot(dx, dy) - 1) / 2
            shaken[j][0] -= dx * scale; shaken[j][1] -= dy * scale
            shaken[k][0] += dx * scale; shaken[k][1] += dy * scale
          }
        }
        bondLengths(shaken).forEach(bond => expect(bond).toBeCloseTo(BOND_LENGTH, 9))
        expect(strain(shaken)).toBeGreaterThanOrEqual(best - 1e-11)
      }
    }
  }, 30000)

  it('reaches tetrahedral angles exactly at the chair, the boat and the twist-boat of the right amplitude', () => {
    const chair = ringGeometry(chairAmplitude(BOND_LENGTH, TETRAHEDRAL), 0, 0)
    const boat = ringGeometry(boatAmplitude(BOND_LENGTH, TETRAHEDRAL), Math.PI / 2, 0)
    const twist = ringGeometry(twistBoatAmplitude(BOND_LENGTH, TETRAHEDRAL), Math.PI / 2, Math.PI / 2)
    for (const ring of [chair, boat, twist]) {
      expect(ring.angleStrain / DEG).toBeLessThan(1e-6)
      ring.angles.forEach(angle => expect(angle / DEG).toBeCloseTo(109.4712, 4))
    }
    chair.torsions.forEach((torsion, j) => expect(torsion / DEG).toBeCloseTo(j % 2 ? 60 : -60, 6))
    expect(boat.torsions.map(torsion => Math.round(torsion / DEG) + 0)).toEqual([-60, 0, 60, -60, 0, 60])
    expect(twist.torsions.map(torsion => Number((torsion / DEG).toFixed(1)))).toEqual([-33.2, 70.6, -33.2, -33.2, 70.6, -33.2])
    // Away from those amplitudes the angles cannot all be tetrahedral.
    expect(ringGeometry(0.625, Math.PI / 2, Math.PI / 2).angleStrain / DEG).toBeCloseTo(4.82, 2)
    expect(ringGeometry(0.625, HALF_CHAIR_COLATITUDE, Math.PI / 2).angleStrain / DEG).toBeCloseTo(5.92, 2)
  })

  it('respects the symmetries of the sphere', () => {
    const sorted = (values: number[]) => [...values].sort((p, q) => p - q)
    const random = lcg(5)
    for (let trial = 0; trial < 25; trial++) {
      const Q = 0.4 + 0.4 * random()
      const theta = Math.PI * random()
      const phi = TAU * random()
      const here = ringGeometry(Q, theta, phi)
      // The antipode is the mirror image in the mean plane.
      const antipode = ringGeometry(Q, Math.PI - theta, phi + Math.PI)
      antipode.positions.forEach((point, j) => {
        expect(point[0]).toBeCloseTo(here.positions[j][0], 8)
        expect(point[1]).toBeCloseTo(here.positions[j][1], 8)
        expect(point[2]).toBeCloseTo(-here.positions[j][2], 12)
      })
      antipode.torsions.forEach((torsion, j) => expect(torsion).toBeCloseTo(-here.torsions[j], 8))
      // Advancing φ by 240° moves the same shape two atoms round the ring.
      const stepped = displacements(Q, theta, phi + (240 * DEG))
      const base = displacements(Q, theta, phi)
      stepped.forEach((value, j) => expect(value).toBeCloseTo(base[(j + 2) % 6], 12))
      const turned = ringGeometry(Q, theta, phi + 240 * DEG)
      sorted(turned.angles).forEach((angle, i) => expect(angle).toBeCloseTo(sorted(here.angles)[i], 8))
    }
  })

  it('moves continuously along the meridian and round the equator', () => {
    let largestStep = 0
    let previous = ringGeometry(0.625, 0, 90 * DEG).positions
    for (let thetaDeg = 0.5; thetaDeg <= 180; thetaDeg += 0.5) {
      const next = ringGeometry(0.625, thetaDeg * DEG, 90 * DEG).positions
      next.forEach((point, j) => { largestStep = Math.max(largestStep, length(sub(point, previous[j]))) })
      previous = next
    }
    previous = ringGeometry(0.838, Math.PI / 2, 0).positions
    for (let phiDeg = 0.5; phiDeg <= 360; phiDeg += 0.5) {
      const next = ringGeometry(0.838, Math.PI / 2, phiDeg * DEG).positions
      next.forEach((point, j) => { largestStep = Math.max(largestStep, length(sub(point, previous[j]))) })
      previous = next
    }
    // Half a degree on the sphere never moves a carbon more than 0.02 Å.
    expect(largestStep).toBeLessThan(0.02)
    expect(largestStep).toBeGreaterThan(0.001)
  }, 30000)
})

describe('axial and equatorial bonds', () => {
  it('stands the axial bonds on the ring axis and leans the equatorial ones 70.53° off it in the tetrahedral chair', () => {
    const chair = ringGeometry(chairAmplitude(BOND_LENGTH, TETRAHEDRAL), 0, 0)
    const bonds = substituents(chair.positions)
    for (let j = 0; j < 6; j++) {
      expect(length(bonds.top[j])).toBeCloseTo(1, 13)
      expect(length(bonds.bottom[j])).toBeCloseTo(1, 13)
      expect(Math.acos(dot(bonds.top[j], bonds.bottom[j]))).toBeCloseTo(TETRAHEDRAL, 12)
      const axial = axialAtNorthIsTop(j) ? bonds.topTilt[j] : bonds.bottomTilt[j]
      const equatorial = axialAtNorthIsTop(j) ? bonds.bottomTilt[j] : bonds.topTilt[j]
      expect(axial / DEG).toBeCloseTo(0, 5)
      expect(equatorial / DEG).toBeCloseTo(180 - 109.4712206, 5)
      // Axial bonds alternate up and down; every exocyclic bond makes the tetrahedral angle with both ring bonds.
      expect(bonds.top[j][2]).toBeCloseTo(j % 2 ? 1 / 3 : 1, 6)
      expect(bonds.bottom[j][2]).toBeCloseTo(j % 2 ? -1 : -1 / 3, 6)
      const toNext = sub(chair.positions[(j + 1) % 6], chair.positions[j])
      expect(Math.acos(dot(bonds.top[j], toNext) / BOND_LENGTH)).toBeCloseTo(TETRAHEDRAL, 6)
    }
  })

  it('swaps axial and equatorial across the flip while every bond stays on its own face', () => {
    const Q = chairAmplitude(BOND_LENGTH, TETRAHEDRAL)
    const north = substituents(ringGeometry(Q, 0, Math.PI / 2).positions)
    const south = substituents(ringGeometry(Q, Math.PI, Math.PI / 2).positions)
    for (let j = 0; j < 6; j++) {
      expect(north.topTilt[j]).toBeCloseTo(south.bottomTilt[j], 6)
      expect(north.bottomTilt[j]).toBeCloseTo(south.topTilt[j], 6)
      expect(Math.abs(north.topTilt[j] - south.topTilt[j]) / DEG).toBeCloseTo(70.5288, 3)
    }
    for (let thetaDeg = 0; thetaDeg <= 180; thetaDeg += 3) {
      const bonds = substituents(ringGeometry(0.625, thetaDeg * DEG, Math.PI / 2).positions)
      for (let j = 0; j < 6; j++) expect(bonds.top[j][2]).toBeGreaterThan(bonds.bottom[j][2])
    }
    // On the twofold axis of the twist-boat the two bonds of C1 are equivalent (isoclinal).
    const twist = substituents(ringGeometry(0.838, Math.PI / 2, Math.PI / 2).positions)
    expect(twist.topTilt[0]).toBeCloseTo(twist.bottomTilt[0], 9)
    expect(twist.topTilt[0] / DEG).toBeCloseTo(39.7, 1)
  })
})

describe('literature energies and the Eyring rate', () => {
  it('converts the literature values to kJ/mol', () => {
    expect(HALF_CHAIR_KJ).toBeCloseTo(45.1872, 10)
    expect(TWIST_BOAT_KJ).toBeCloseTo(23.012, 10)
    expect(BOAT_KJ_RANGE[0]).toBeCloseTo(27.196, 10)
    expect(BOAT_KJ_RANGE[1]).toBeCloseTo(31.38, 10)
    expect(BOAT_KJ_MID).toBeCloseTo(29.288, 10)
    expect(ACTIVATION_ENTROPY).toBeCloseTo(11.7152, 10)
    expect(literatureEnergy('half-chair')).toBe('45.2 kJ/mol above the chair (measured ΔH‡)')
    expect(literatureEnergy('twist-boat')).toBe('23.0 kJ/mol above the chair (measured)')
    expect(literatureEnergy('boat')).toBe('27 to 31 kJ/mol above the chair (textbook range)')
    expect(literatureEnergy('chair')).toBe('0 kJ/mol, the reference')
    expect(literatureEnergy('envelope')).toBe('no literature value used')
  })

  it('gives 3.1 × 10⁵ s⁻¹ out of the chair at 298.15 K and 0.010 to 7.1 × 10³ s⁻¹ over the measured range', () => {
    // Independent evaluation through logarithms with k_B/h = 2.083661912 × 10¹⁰ Hz/K.
    const viaLog = (T: number) => Math.exp(Math.log(2.083661912e10 * T) + ACTIVATION_ENTROPY / GAS_CONSTANT - (HALF_CHAIR_KJ * 1000) / (GAS_CONSTANT * T))
    expect(BOLTZMANN / PLANCK).toBeCloseTo(2.083661912e10, -2)
    for (const T of [156.15, 200, 249.15, 298.15, 300.15]) expect(chairEscapeRate(T) / viaLog(T)).toBeCloseTo(1, 9)
    expect(chairEscapeRate(298.15)).toBeCloseTo(3.0813e5, -2)
    expect((chairEscapeRate(298.15) / 1e5).toFixed(1)).toBe('3.1')
    expect((chairEscapeRate(298.15) / 2 / 1e5).toFixed(1)).toBe('1.5')
    expect(chairEscapeRate(200)).toBeCloseTo(26.94, 2)
    // Chair to chair at 27 °C, to set beside the textbook's 10⁴ to 10⁵ s⁻¹.
    expect((chairEscapeRate(300.15) / 2 / 1e5).toFixed(1)).toBe('1.8')
    // The measured range, −117 °C to −24 °C.
    expect(chairEscapeRate(156.15)).toBeCloseTo(0.0102, 4)
    expect((1 / chairEscapeRate(156.15)).toFixed(0)).toBe('98')
    expect((298.15 - 249.15).toFixed(0)).toBe('49')
    expect((chairEscapeRate(249.15) / 1e3).toFixed(1)).toBe('7.1')
    expect(activationFreeEnergy(HALF_CHAIR_KJ, ACTIVATION_ENTROPY, 298.15)).toBeCloseTo(41.69, 2)
    // Over the measured range ΔG‡ runs from 10.36 to 10.10 kcal/mol, bracketing the reported 10.3.
    expect(activationFreeEnergy(HALF_CHAIR_KJ, ACTIVATION_ENTROPY, 156.15) / 4.184).toBeCloseTo(10.36, 2)
    expect(activationFreeEnergy(HALF_CHAIR_KJ, ACTIVATION_ENTROPY, 249.15) / 4.184).toBeCloseTo(10.10, 2)
    // The three factors of the worked Eyring example.
    expect(((BOLTZMANN * 298.15) / PLANCK / 1e12).toFixed(2)).toBe('6.21')
    expect((Math.exp((-HALF_CHAIR_KJ * 1000) / (GAS_CONSTANT * 298.15)) * 1e8).toFixed(2)).toBe('1.21')
    // Ignoring the activation entropy costs a factor of exp(ΔS‡/R) = 4.09.
    expect((eyringRate(HALF_CHAIR_KJ, 0, 298.15) / 1e4).toFixed(1)).toBe('7.5')
    expect(chairEscapeRate(298.15) / eyringRate(HALF_CHAIR_KJ, 0, 298.15)).toBeCloseTo(Math.exp(ACTIVATION_ENTROPY / GAS_CONSTANT), 10)
    expect(Math.exp(ACTIVATION_ENTROPY / GAS_CONSTANT)).toBeCloseTo(4.09, 2)
    // Boltzmann weight of a 23.0 kJ/mol gap.
    expect((boltzmannFactor(TWIST_BOAT_KJ, 298.15) * 1e5).toFixed(1)).toBe('9.3')
  })

  it('draws a guide through the five literature anchors and nothing else', () => {
    const pass = HALF_CHAIR_COLATITUDE / DEG
    expect(flipGuideCurve(0)).toBe(0)
    expect(flipGuideCurve(pass)).toBeCloseTo(HALF_CHAIR_KJ, 10)
    expect(flipGuideCurve(90)).toBeCloseTo(TWIST_BOAT_KJ, 10)
    expect(flipGuideCurve(180 - pass)).toBeCloseTo(HALF_CHAIR_KJ, 10)
    expect(flipGuideCurve(180)).toBeCloseTo(0, 10)
    for (let t = 0; t <= 180; t += 1) {
      expect(flipGuideCurve(t)).toBeGreaterThanOrEqual(0)
      expect(flipGuideCurve(t)).toBeLessThanOrEqual(HALF_CHAIR_KJ + 1e-9)
      expect(flipGuideCurve(180 - t)).toBeCloseTo(flipGuideCurve(t), 9)
    }
    for (let t = 1; t <= pass; t += 1) expect(flipGuideCurve(t)).toBeGreaterThan(flipGuideCurve(t - 1))
    for (let t = Math.ceil(pass) + 1; t <= 90; t += 1) expect(flipGuideCurve(t)).toBeLessThan(flipGuideCurve(t - 1))
  })
})

describe('worked examples quoted in the essay and the Lab', () => {
  it('pins the half-chair on the Q = 0.625 Å sphere', () => {
    const state = puckerState({ theta: 50.8, phi: 90, Q: 0.625 }, 1)
    expect(state.z.map(value => Number(value.toFixed(3)))).toEqual([0.161, -0.403, 0.403, -0.161, -0.081, 0.081])
    expect(state.q2.toFixed(3)).toBe('0.484')
    expect(state.q3.toFixed(3)).toBe('0.395')
    expect(state.nearest.landmark.name).toBe('half-chair, C2 down and C3 up')
    expect(state.nearest.distanceDeg).toBeLessThan(0.05)
    expect(state.onLandmark).toBe(true)
    expect(state.angleMinDeg.toFixed(1)).toBe('105.6')
    expect(state.angleMaxDeg.toFixed(1)).toBe('118.5')
    expect(state.ring.angles.map(angle => Number((angle / DEG).toFixed(1)))).toEqual([112.5, 105.6, 105.6, 112.5, 118.5, 118.5])
    expect(state.ring.torsions.map(torsion => Number((torsion / DEG).toFixed(1)))).toEqual([-57.5, 77.3, -57.5, 19.7, -0.3, 19.7])
    expect((state.bonds.topTilt[0] / DEG).toFixed(1)).toBe('16.6')
    expect((state.bonds.bottomTilt[0] / DEG).toFixed(1)).toBe('58.7')
    // The Lab guide says C4, C5, C6 and C1 lie in one plane. That is exact only for a regular
    // hexagonal projection; in the drawn skeleton C1 sits within 0.01 Å of the plane of C4, C5, C6.
    const [p4, p5, p6, p1] = [3, 4, 5, 0].map(i => state.ring.positions[i])
    const u = sub(p5, p4)
    const v = sub(p6, p4)
    const n: Vec3 = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
    expect(Math.abs(dot(n, sub(p1, p4))) / length(n)).toBeLessThan(0.01)
    // Carbons 2 and 3 are well off that plane: this is not a near-planar ring.
    expect(Math.abs(dot(n, sub(state.ring.positions[1], p4))) / length(n)).toBeGreaterThan(0.3)
  })

  it('pins the four presets and the inverted chair', () => {
    const chair = puckerState({ theta: 0, phi: 90, Q: 0.625 }, 1)
    expect(chair.z.map(value => Number(value.toFixed(3)))).toEqual([0.255, -0.255, 0.255, -0.255, 0.255, -0.255])
    expect(chair.angleMinDeg.toFixed(1)).toBe('109.5')
    expect(chair.angleMaxDeg.toFixed(1)).toBe('109.5')
    expect((chair.bonds.topTilt[0] / DEG).toFixed(1)).toBe('0.0')
    expect((chair.bonds.bottomTilt[0] / DEG).toFixed(1)).toBe('70.5')

    const twist = puckerState({ theta: 90, phi: 90, Q: 0.838 }, 1)
    expect(twist.z.map(value => Number(value.toFixed(3)) + 0)).toEqual([0, -0.419, 0.419, 0, -0.419, 0.419])
    expect(twist.nearest.landmark.name).toBe('twist-boat, axis through C1 and C4')
    expect(twist.angleMinDeg.toFixed(1)).toBe('109.5')
    expect(twist.angleMaxDeg.toFixed(1)).toBe('109.5')
    expect((twist.bonds.topTilt[0] / DEG).toFixed(1)).toBe('39.7')
    expect((twist.bonds.bottomTilt[0] / DEG).toFixed(1)).toBe('39.7')

    const boat = puckerState({ theta: 90, phi: 0, Q: 0.833 }, 1)
    expect(boat.z.map(value => Number(value.toFixed(3)))).toEqual([0.481, -0.24, -0.24, 0.481, -0.24, -0.24])
    expect(boat.nearest.landmark.name).toBe('boat, C1 and C4 up')
    expect(boat.angleMinDeg.toFixed(1)).toBe('109.5')
    expect(boat.angleMaxDeg.toFixed(1)).toBe('109.5')
    expect((boat.bonds.topTilt[0] / DEG).toFixed(1)).toBe('19.5')
    expect((boat.bonds.bottomTilt[0] / DEG).toFixed(1)).toBe('90.0')

    const inverted = puckerState({ theta: 180, phi: 90, Q: 0.625 }, 1)
    expect(inverted.z.map(value => Number(value.toFixed(3)))).toEqual([-0.255, 0.255, -0.255, 0.255, -0.255, 0.255])
    expect(inverted.nearest.landmark.name).toBe('inverted chair, odd carbons down')
    expect((inverted.bonds.topTilt[0] / DEG).toFixed(1)).toBe('70.5')
    expect((inverted.bonds.bottomTilt[0] / DEG).toFixed(1)).toBe('0.0')

    // The same twist-boat squeezed onto the chair's sphere has to open its angles.
    const squeezed = puckerState({ theta: 90, phi: 90, Q: 0.625 }, 1)
    expect(squeezed.angleMinDeg.toFixed(1)).toBe('113.7')
    expect(squeezed.angleMaxDeg.toFixed(1)).toBe('114.5')
  })

  it('runs the timeline from the θ = 0 chair to the target along the meridian', () => {
    const target = { theta: 180, phi: 90, Q: 0.625 }
    expect(puckerState(target, 0).thetaDeg).toBe(0)
    expect(puckerState(target, 0.5).thetaDeg).toBe(90)
    expect(puckerState(target, 0.5).nearest.landmark.kind).toBe('twist-boat')
    expect(puckerState(target, 1).thetaDeg).toBe(180)
    expect(puckerState(target, 0.25).phiDeg).toBe(90)
    expect(puckerState({ theta: 50.8, phi: 450, Q: 0.625 }, 1).phiDeg).toBe(90)
    expect(puckerState({ theta: 50.8, phi: 90, Q: 0.625 }, 0.5).thetaDeg).toBeCloseTo(25.4, 12)
    // The cache returns the identical solved state for the identical request.
    expect(puckerState(target, 0.25)).toBe(puckerState(target, 0.25))
  })
})
