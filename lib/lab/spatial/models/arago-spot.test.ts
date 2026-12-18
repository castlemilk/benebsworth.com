import { describe, expect, it } from 'vitest'
import {
  APERTURE,
  DISC,
  J0_FIRST_ZERO,
  PROBE_SPAN,
  SPOT_COEFFICIENT,
  apertureField,
  apertureOnAxis,
  aperturePowerWithin,
  aragoState,
  besselJ0,
  besselJSequence,
  discField,
  edgeIntensity,
  firstRing,
  formatScreenLength,
  fresnelNumber,
  integrateComplex,
  intensity,
  lambdaBMm2,
  lommelApertureField,
  nearAxisDiscIntensity,
  onAxisApertureQuadrature,
  onAxisScalar,
  radialProfile,
  rimPhasor,
  sampleProfile,
  spotRadiusEstimateMm,
  zoneRadiusExactMm,
  zoneRadiusMm,
} from './arago-spot'

/** J₀ from its integral representation (1/π) ∫₀^π cos(x sin θ) dθ, by the midpoint rule. */
function besselJ0Integral(x: number, n = 4096): number {
  let sum = 0
  for (let i = 0; i < n; i++) sum += Math.cos(x * Math.sin((Math.PI * (i + 0.5)) / n))
  return sum / n
}

/**
 * The disc's paraxial field by a route that shares nothing with the model: polar coordinates
 * centred on the detector, where the radial Fresnel integral is elementary. Inside the geometric
 * shadow D(u) = (1/2π) ∮ e^{iπN R(θ)²} dθ with R(θ) the distance from the detector to the rim in
 * direction θ (the boundary-wave form); outside it the hole's field is −(1/2π) ∫ [e^{iπN R₂²} −
 * e^{iπN R₁²}] dθ over the directions that cross the hole. No Bessel functions, no Gauss nodes.
 */
function boundaryWaveDiscField(N: number, u: number): [number, number] {
  if (u < 1) {
    const M = 4000
    let re = 0
    let im = 0
    for (let j = 0; j < M; j++) {
      const theta = (2 * Math.PI * (j + 0.5)) / M
      const R = -u * Math.cos(theta) + Math.sqrt(1 - (u * Math.sin(theta)) ** 2)
      re += Math.cos(Math.PI * N * R * R)
      im += Math.sin(Math.PI * N * R * R)
    }
    return [re / M, im / M]
  }
  // sin θ = sin ψ / u removes the square-root end points of the range |sin θ| ≤ 1/u.
  const M = 20000
  const h = Math.PI / M
  let re = 0
  let im = 0
  for (let j = 0; j < M; j++) {
    const psi = -Math.PI / 2 + (j + 0.5) * h
    const sinTheta = Math.sin(psi) / u
    const cosTheta = Math.sqrt(1 - sinTheta * sinTheta)
    const near = u * cosTheta - Math.cos(psi)
    const far = u * cosTheta + Math.cos(psi)
    const weight = (Math.cos(psi) / (u * cosTheta)) * h
    re += weight * (Math.cos(Math.PI * N * far * far) - Math.cos(Math.PI * N * near * near))
    im += weight * (Math.sin(Math.PI * N * far * far) - Math.sin(Math.PI * N * near * near))
  }
  return [1 + re / (2 * Math.PI), im / (2 * Math.PI)]
}

const ENTRY = { radius: 1, distance: 0.79, wavelength: 633, obstacle: DISC }
const N_GRID = [0.119, 0.5, 1, 2, 3.16, 7.109, 12, 18.75]
const U_GRID = [0, 0.01, 0.05, 0.2, 0.5, 0.9, 0.999, 1, 1.001, 1.3, 1.5, 2, 3.5]

describe('Bessel functions used by the diffraction integrals', () => {
  it('matches the integral representation of J₀ from 0 to 400 on both branches', () => {
    let worst = 0
    for (let x = 0; x <= 400; x += 0.371) worst = Math.max(worst, Math.abs(besselJ0(x) - besselJ0Integral(x)))
    expect(worst).toBeLessThan(1e-10)
    expect(besselJ0(0)).toBe(1)
    expect(besselJ0(-3.7)).toBeCloseTo(besselJ0(3.7), 15)
    // Either side of the series / asymptotic switch at x = 12.
    expect(besselJ0(11.999999)).toBeCloseTo(besselJ0(12.000001), 6)
  })

  it('puts the first zero of J₀ at 2.404826 and the spot coefficient at 0.3827', () => {
    expect(Math.abs(besselJ0(J0_FIRST_ZERO))).toBeLessThan(1e-14)
    expect(besselJ0(2.4048)).toBeGreaterThan(0)
    expect(besselJ0(2.4049)).toBeLessThan(0)
    expect(SPOT_COEFFICIENT).toBeCloseTo(J0_FIRST_ZERO / (2 * Math.PI), 15)
    expect(SPOT_COEFFICIENT.toFixed(4)).toBe('0.3827')
    expect(SPOT_COEFFICIENT.toFixed(3)).toBe('0.383')
  })

  it('agrees with the independent downward recurrence and its sum rules', () => {
    for (const x of [0.3, 2.4, 7.5, 11.9, 12.1, 31, 118, 240]) {
      const J = besselJSequence(Math.ceil(x) + 60, x)
      expect(J[0]).toBeCloseTo(besselJ0(x), 9)
      expect(J[0]).toBeCloseTo(besselJ0Integral(x), 12)
      // J₀² + 2 Σ J_n² = 1 and the three-term recurrence J_{n−1} + J_{n+1} = (2n/x) J_n.
      expect(J[0] ** 2 + 2 * J.slice(1).reduce((sum, value) => sum + value * value, 0)).toBeCloseTo(1, 12)
      expect(J[0] + J[2]).toBeCloseTo((2 / x) * J[1], 11)
    }
    expect(besselJSequence(3, 0)).toEqual([1, 0, 0, 0])
  })
})

describe('Fresnel number and zones', () => {
  it('computes N = a²/(λb) and the worked numbers of the entry state', () => {
    expect(lambdaBMm2(633, 0.79)).toBeCloseTo(0.50007, 12)
    const N = fresnelNumber(1, 0.79, 633)
    expect(N).toBeCloseTo((1e-3) ** 2 / (633e-9 * 0.79), 12)
    expect(N).toBeCloseTo(1.99972, 5)
    expect(N.toFixed(3)).toBe('2.000')
    expect(zoneRadiusMm(1, 0.79, 633).toFixed(3)).toBe('0.707')
    expect(zoneRadiusMm(2, 0.79, 633).toFixed(3)).toBe('1.000')
    // The disc covers exactly N zones: ρ_N = a.
    expect(zoneRadiusMm(N, 0.79, 633)).toBeCloseTo(1, 12)
    // Equal zone areas π λ b, independent of n.
    for (const n of [1, 2, 5, 17]) {
      expect(zoneRadiusMm(n, 0.79, 633) ** 2 - zoneRadiusMm(n - 1, 0.79, 633) ** 2).toBeCloseTo(0.50007, 12)
    }
  })

  it('pins the Fresnel numbers of the presets and of the control corners', () => {
    expect(fresnelNumber(1, 1.58, 633).toFixed(3)).toBe('1.000')
    expect(fresnelNumber(1.5, 0.5, 633).toFixed(3)).toBe('7.109')
    expect(fresnelNumber(1.5, 0.79, 633).toFixed(3)).toBe('4.499')
    expect(fresnelNumber(0.5, 3, 700).toFixed(3)).toBe('0.119')
    expect(fresnelNumber(1.5, 0.3, 400)).toBeCloseTo(18.75, 12)
  })

  it('shows the paraxial zone radius is the exact one to a few parts in ten million', () => {
    const paraxial = zoneRadiusMm(2, 0.79, 633)
    const exact = zoneRadiusExactMm(2, 0.79, 633)
    // ρ_n² = nλb + (nλ/2)², so the relative shift is nλ/(8b).
    expect(exact / paraxial - 1).toBeCloseTo((2 * 633e-9) / (8 * 0.79), 12)
    expect(exact / paraxial - 1).toBeLessThan(3e-7)
  })
})

describe('On the axis', () => {
  it('gives the hole 1 − e^{iπN}, so the intensity is 4 sin²(πN/2)', () => {
    for (const N of N_GRID) {
      const [re, im] = apertureField(N, 0)
      expect(re).toBeCloseTo(1 - Math.cos(Math.PI * N), 11)
      expect(im).toBeCloseTo(-Math.sin(Math.PI * N), 11)
      expect(intensity(N, 0, APERTURE)).toBeCloseTo(apertureOnAxis(N), 10)
    }
    expect(apertureOnAxis(1)).toBeCloseTo(4, 14)
    expect(apertureOnAxis(2)).toBeCloseTo(0, 14)
    expect(apertureOnAxis(3)).toBeCloseTo(4, 12)
    expect(apertureOnAxis(0.5)).toBeCloseTo(2, 14)
  })

  it('gives the disc e^{iπN}: full unobstructed intensity for every Fresnel number', () => {
    for (const N of N_GRID) {
      const [re, im] = discField(N, 0)
      expect(re).toBeCloseTo(Math.cos(Math.PI * N), 11)
      expect(im).toBeCloseTo(Math.sin(Math.PI * N), 11)
      expect(intensity(N, 0, DISC)).toBeCloseTo(1, 10)
    }
  })

  it('pins the on-axis values the presets quote', () => {
    expect(apertureOnAxis(fresnelNumber(1, 0.79, 633)).toFixed(3)).toBe('0.000')
    expect(apertureOnAxis(fresnelNumber(1, 0.79, 633))).toBeLessThan(1e-6)
    expect(apertureOnAxis(fresnelNumber(1, 1.58, 633)).toFixed(3)).toBe('4.000')
    expect(apertureOnAxis(fresnelNumber(1.5, 0.5, 633)).toFixed(3)).toBe('3.884')
    expect(apertureOnAxis(fresnelNumber(1.5, 0.79, 633)).toFixed(3)).toBe('1.996')
  })

  it('keeps the obliquity factor in closed form and matches non-paraxial quadrature', () => {
    for (const [a, b, lambda] of [[1, 0.79, 633], [1.5, 0.3, 400], [0.5, 3, 700], [1, 1.58, 633]] as const) {
      const scalar = onAxisScalar(a, b, lambda)
      const q1 = onAxisApertureQuadrature(a, b, lambda, 1)
      const q2 = onAxisApertureQuadrature(a, b, lambda, 2)
      // Disc = unobstructed wave − hole, for each boundary condition.
      const disc1 = (1 - q1[0]) ** 2 + q1[1] ** 2
      const disc2 = (1 - q2[0]) ** 2 + q2[1] ** 2
      const discK = (1 - (q1[0] + q2[0]) / 2) ** 2 + ((q1[1] + q2[1]) / 2) ** 2
      expect(disc1).toBeCloseTo(scalar.discRS1, 12)
      expect(disc2).toBeCloseTo(1, 12)
      expect(discK).toBeCloseTo(scalar.discKirchhoff, 12)
      expect(q1[0] ** 2 + q1[1] ** 2).toBeCloseTo(scalar.apertureRS1, 10)
      // RS-I is b²/(a²+b²); Kirchhoff is ((1 + cos χ)/2)²; RS-II is exactly 1.
      const ratio = ((a * 1e-3) / b) ** 2
      expect(scalar.discRS1).toBeCloseTo(1 / (1 + ratio), 14)
      expect(scalar.discKirchhoff).toBeCloseTo(((1 + 1 / Math.sqrt(1 + ratio)) / 2) ** 2, 14)
      expect(scalar.discRS2).toBe(1)
      expect(scalar.discRS1).toBeLessThan(scalar.discKirchhoff)
      expect(scalar.discKirchhoff).toBeLessThan(1)
    }
  })

  it('pins the size of the obliquity correction at the entry state', () => {
    const scalar = onAxisScalar(1, 0.79, 633)
    expect((1 - scalar.discRS1).toExponential(2)).toBe('1.60e-6')
    expect((1 - scalar.discKirchhoff).toExponential(2)).toBe('8.01e-7')
    // The rim path excess is πN less the dropped Fresnel term (π/4) N (a/b)².
    const state = aragoState(ENTRY, 0)
    expect(Math.PI * state.N - scalar.rimPhase).toBeCloseTo(state.fresnelPhaseError, 11)
    expect(state.fresnelPhaseError.toExponential(1)).toBe('2.5e-6')
    // Largest dropped phase over the control ranges: a = 1.5 mm, b = 0.3 m, λ = 400 nm.
    expect(aragoState({ radius: 1.5, distance: 0.3, wavelength: 400, obstacle: DISC }, 0).fresnelPhaseError).toBeLessThan(4e-4)
  })
})

describe('Off the axis', () => {
  it('agrees with Lommel series to 1e-10 across the whole grid', () => {
    let worst = 0
    for (const N of N_GRID) {
      for (const u of U_GRID) {
        const a = apertureField(N, u)
        const b = lommelApertureField(N, u)
        worst = Math.max(worst, Math.hypot(a[0] - b[0], a[1] - b[1]))
      }
    }
    expect(worst).toBeLessThan(1e-10)
  })

  it('agrees with the boundary-wave integral about the detector, which uses no Bessel functions', () => {
    let worst = 0
    for (const N of [0.119, 1, 1.99972, 4.499, 7.109, 18.75]) {
      for (const u of [0, 0.05, 0.18908, 0.5, 0.9, 1.1, 1.5, 2.5]) {
        const model = discField(N, u)
        const independent = boundaryWaveDiscField(N, u)
        worst = Math.max(worst, Math.hypot(model[0] - independent[0], model[1] - independent[1]))
      }
    }
    expect(worst).toBeLessThan(1e-7)
    // The worked readings of the entry state, from the independent route alone.
    const N = fresnelNumber(1, 0.79, 633)
    const reading = (u: number) => { const [re, im] = boundaryWaveDiscField(N, u); return re * re + im * im }
    expect(reading(0)).toBeCloseTo(1, 12)
    expect(reading(0.5).toFixed(3)).toBe('0.105')
    expect(reading(1.5).toFixed(3)).toBe('1.236')
    expect(reading(0.18908).toFixed(4)).toBe('0.0096')
    expect(reading(0.18908)).toBeLessThan(reading(0.185))
    expect(reading(0.18908)).toBeLessThan(reading(0.193))
  })

  it('has converged: doubling the quadrature density moves nothing, and the profile density is within 1e-7', () => {
    let fine = 0
    let coarse = 0
    for (const N of N_GRID) {
      for (let u = 0; u <= PROBE_SPAN; u += 0.0731) {
        const reference = apertureField(N, u, 3)
        const standard = apertureField(N, u)
        const profile = apertureField(N, u, 0.6)
        fine = Math.max(fine, Math.hypot(standard[0] - reference[0], standard[1] - reference[1]))
        coarse = Math.max(coarse, Math.hypot(profile[0] - reference[0], profile[1] - reference[1]))
      }
    }
    expect(fine).toBeLessThan(1e-10)
    expect(coarse).toBeLessThan(1e-7)
  })

  it('obeys Babinet: disc field + hole field = the unobstructed wave everywhere', () => {
    for (const N of [0.5, 2, 7.109]) {
      for (const u of U_GRID) {
        const hole = apertureField(N, u)
        const disc = discField(N, u)
        expect(hole[0] + disc[0]).toBeCloseTo(1, 14)
        expect(hole[1] + disc[1]).toBeCloseTo(0, 14)
        expect(intensity(N, u, DISC)).toBeGreaterThanOrEqual(0)
        expect(intensity(N, u, APERTURE)).toBeGreaterThanOrEqual(0)
        expect(intensity(N, -u, DISC)).toBeCloseTo(intensity(N, u, DISC), 14)
      }
    }
  })

  it('follows J₀²(2πNu) near the axis, better as N grows', () => {
    const error = (N: number, fractionOfSpot: number) => {
      const u = (fractionOfSpot * SPOT_COEFFICIENT) / N
      return Math.abs(intensity(N, u, DISC) - nearAxisDiscIntensity(N, u))
    }
    // Half-way to the first dark ring.
    expect(error(2, 0.5)).toBeLessThan(4e-4)
    expect(error(7.109, 0.5)).toBeLessThan(3e-5)
    expect(error(18.75, 0.5)).toBeLessThan(5e-6)
    // At the J₀ zero itself the true intensity is small but not zero.
    expect(error(2, 1)).toBeCloseTo(0.0098, 4)
    expect(error(7.109, 1)).toBeLessThan(1e-3)
    // Far from the axis the estimate fails: on the geometric edge it is out by more than 0.3.
    expect(Math.abs(intensity(2, 1, DISC) - nearAxisDiscIntensity(2, 1))).toBeGreaterThan(0.3)
  })

  it('locates the first dark ring behind the disc and compares it with 0.383 λb/a', () => {
    const entry = firstRing(fresnelNumber(1, 0.79, 633), DISC)
    expect(entry.kind).toBe('dark')
    expect(entry.u).toBeCloseTo(0.18908, 4)
    expect((entry.u * 1000).toFixed(0)).toBe('189')
    expect(entry.intensity).toBeCloseTo(0.0096, 4)
    expect((spotRadiusEstimateMm(1, 0.79, 633) * 1000).toFixed(0)).toBe('191')
    expect(spotRadiusEstimateMm(1, 0.79, 633)).toBeCloseTo(0.3827399 * 0.50007, 6)
    // It is a true local minimum.
    const N = fresnelNumber(1, 0.79, 633)
    expect(intensity(N, entry.u - 0.004, DISC)).toBeGreaterThan(entry.intensity)
    expect(intensity(N, entry.u + 0.004, DISC)).toBeGreaterThan(entry.intensity)
    // The J₀ estimate overshoots by 1.2% at N = 2 and by under 0.2% from N = 7 up.
    const ratio = (n: number) => firstRing(n, DISC).u / (SPOT_COEFFICIENT / n)
    expect(ratio(N)).toBeCloseTo(0.988, 3)
    expect(Math.abs(ratio(7.109) - 1)).toBeLessThan(2e-3)
    expect(Math.abs(ratio(18.75) - 1)).toBeLessThan(5e-4)
    // Bearing preset: 81 µm either way.
    const bearing = firstRing(fresnelNumber(1.5, 0.5, 633), DISC)
    expect((bearing.u * 1500).toFixed(0)).toBe('81')
    expect((spotRadiusEstimateMm(1.5, 0.5, 633) * 1000).toFixed(0)).toBe('81')
  })

  it('locates the first ring behind the hole for a dark and a bright centre', () => {
    const dark = firstRing(fresnelNumber(1, 0.79, 633), APERTURE)
    expect(dark.kind).toBe('bright')
    expect((dark.u * 1000).toFixed(0)).toBe('305')
    expect(dark.intensity.toFixed(3)).toBe('1.936')
    const bright = firstRing(fresnelNumber(1, 1.58, 633), APERTURE)
    expect(bright.kind).toBe('dark')
    expect((bright.u * 1000).toFixed(0)).toBe('573')
    expect(bright.intensity.toFixed(3)).toBe('0.710')
  })

  it('matches the closed form ¼[1 ± 2 cos(2πN) J₀(2πN) + J₀²(2πN)] on the geometric edge', () => {
    for (const N of [0.119, 0.5, 1, 1.99972, 2, 4.499, 7.109, 10.0625, 10.3125, 18.75, 60]) {
      const j = besselJ0Integral(2 * Math.PI * N, 20000)
      const c = Math.cos(2 * Math.PI * N)
      // Quadrature at u = 1 against the closed form built on the integral representation of J₀.
      expect(intensity(N, 1, DISC)).toBeCloseTo(0.25 * (1 + 2 * c * j + j * j), 9)
      expect(intensity(N, 1, APERTURE)).toBeCloseTo(0.25 * (1 - 2 * c * j + j * j), 9)
      expect(edgeIntensity(N, DISC)).toBeCloseTo(intensity(N, 1, DISC), 9)
      expect(edgeIntensity(N, APERTURE)).toBeCloseTo(intensity(N, 1, APERTURE), 9)
    }
    // No obstacle left (N → 0): the disc value tends to 1 and the hole value to 0.
    expect(edgeIntensity(1e-6, DISC)).toBeCloseTo(1, 9)
    expect(edgeIntensity(1e-6, APERTURE)).toBeCloseTo(0, 9)
    expect(edgeIntensity(fresnelNumber(1, 0.79, 633), DISC).toFixed(3)).toBe('0.335')
  })

  it('sits mostly above the straight-edge value 1/4 on the geometric edge, by at most 0.15/√N', () => {
    expect(intensity(2, 1, DISC)).toBeCloseTo(0.335, 2)
    expect(intensity(fresnelNumber(1, 0.79, 633), 1, DISC).toFixed(3)).toBe('0.335')
    // The excess over a quarter is lopsided: (I − ¼)√N runs from −0.023 to +0.136 at large N
    // ((±1 + cos π/4)/4π), and to +0.150 near N = 2.07 where the J₀² term still counts.
    let highest = -Infinity
    let lowest = Infinity
    for (let N = 2; N <= 80; N += 0.0037) {
      const excess = (edgeIntensity(N, DISC) - 0.25) * Math.sqrt(N)
      highest = Math.max(highest, excess)
      lowest = Math.min(lowest, excess)
    }
    expect(highest).toBeGreaterThan(0.149)
    expect(highest).toBeLessThan(0.151)
    expect(lowest).toBeGreaterThan(-0.0235)
    expect(lowest).toBeLessThan(-0.022)
    expect((1 + Math.SQRT1_2) / (4 * Math.PI)).toBeCloseTo(0.1358, 4)
    expect((Math.SQRT1_2 - 1) / (4 * Math.PI)).toBeCloseTo(-0.0233, 4)
    // Largest and smallest excess in one period at large N: N = m/2 + 1/16 and m/2 + 5/16.
    expect((intensity(60.0625, 1, DISC) - 0.25) * Math.sqrt(60.0625)).toBeCloseTo(0.136, 2)
    expect((intensity(60.3125, 1, DISC) - 0.25) * Math.sqrt(60.3125)).toBeCloseTo(-0.023, 2)
    expect(Math.abs(intensity(150, 1, DISC) - 0.25)).toBeLessThan(0.012)
    // The far side of the rim adds a wavelet whose phase turns as 4πN, so the edge value has
    // period 1/2 in N: above a quarter at whole N, back on it three-eighths of a zone later.
    expect(intensity(10, 1, DISC)).toBeCloseTo(0.2868, 4)
    expect(intensity(10.5, 1, DISC)).toBeCloseTo(0.2859, 4)
    expect(intensity(10.375, 1, DISC)).toBeCloseTo(0.25, 3)
    expect(intensity(60.375, 1, DISC)).toBeCloseTo(0.25, 3)
    expect(intensity(fresnelNumber(1.5, 0.5, 633), 1, DISC).toFixed(3)).toBe('0.300')
    // The J₀ estimate of the dark ring closes on the computed one: 1.2% out at N = 2, 0.1% at N = 7.
    expect((1 - firstRing(2, DISC).u / (SPOT_COEFFICIENT / 2)) * 100).toBeCloseTo(1.2, 1)
    expect((1 - firstRing(7, DISC).u / (SPOT_COEFFICIENT / 7)) * 100).toBeCloseTo(0.1, 1)
  })

  it('tends to the Airy pattern (πN)² [2J₁(v)/v]² in the far field', () => {
    const N = 0.02
    for (const u of [0, 5, 10, 20]) {
      const v = 2 * Math.PI * N * u
      const airy = (Math.PI * N) ** 2 * (v === 0 ? 1 : ((2 * besselJSequence(2, v)[1]) / v) ** 2)
      expect(intensity(N, u, APERTURE) / airy).toBeCloseTo(1, 2)
    }
  })

  it('conserves energy: the hole passes exactly its own area of the incident beam', () => {
    // The power outside radius R falls as 1/(π² N R), the cycle-averaged edge-wave tail.
    for (const [N, R, panels] of [[2, 8, 160], [0.5, 8, 100]] as const) {
      const inside = aperturePowerWithin(N, R, panels)
      expect(inside).toBeLessThan(1)
      expect(inside).toBeGreaterThan(0.97)
      expect(inside + 1 / (Math.PI ** 2 * N * R)).toBeCloseTo(1, 3)
    }
  }, 60_000)

  it('sums rim wavelets to J₀(2πNu)', () => {
    const N = fresnelNumber(1, 0.79, 633)
    for (const u of [0, 0.05, 0.1, 0.18908, 0.3]) {
      const { mean, phases } = rimPhasor(N, u, 24)
      expect(phases).toHaveLength(24)
      expect(mean[0]).toBeCloseTo(besselJ0(2 * Math.PI * N * u), 12)
      expect(mean[1]).toBeCloseTo(0, 12)
    }
    // On the axis every wavelet is in step.
    expect(rimPhasor(N, 0, 24).phases.every(phase => phase === 0)).toBe(true)
    // At the first dark ring they split evenly between the two half-cycles.
    const split = rimPhasor(N, 0.18908, 24).phases.filter(phase => Math.cos(phase) >= 0).length
    expect(split).toBe(12)
  })
})

describe('Profiles and the shared frame state', () => {
  it('samples a sorted profile that starts on the axis and resolves the central spot', () => {
    const N = fresnelNumber(1, 0.79, 633)
    const profile = radialProfile(N, DISC, PROBE_SPAN)
    expect(profile.u[0]).toBe(0)
    expect(profile.u[profile.u.length - 1]).toBeCloseTo(PROBE_SPAN, 12)
    expect(profile.intensity[0]).toBeCloseTo(1, 7)
    for (let i = 1; i < profile.u.length; i++) expect(profile.u[i]).toBeGreaterThan(profile.u[i - 1])
    expect(profile.u.filter(u => u < 0.18908).length).toBeGreaterThan(20)
    expect(sampleProfile(profile, 0.18908)).toBeCloseTo(0.0096, 2)
    expect(sampleProfile(profile, 1)).toBeCloseTo(intensity(N, 1, DISC), 3)
    expect(sampleProfile(profile, -1)).toBe(profile.intensity[0])
    expect(sampleProfile(profile, 9)).toBe(profile.intensity[profile.intensity.length - 1])
    // Cached: the same object comes back.
    expect(radialProfile(N, DISC, PROBE_SPAN)).toBe(profile)
    // The lit side overshoots I₀ but never by much: the largest value in range is 1.24 at 1.5 a.
    expect(profile.peak).toBeCloseTo(1.237, 2)
    const bright = radialProfile(fresnelNumber(1, 1.58, 633), APERTURE, PROBE_SPAN)
    expect(bright.peak).toBeCloseTo(4, 6)
  })

  it('builds the entry state every part of the unit quotes', () => {
    const state = aragoState(ENTRY, 0)
    expect(state.N.toFixed(3)).toBe('2.000')
    expect(state.zoneOneMm.toFixed(3)).toBe('0.707')
    expect(state.rimZoneWidthUm.toFixed(0)).toBe('250')
    // λb/(2a) is the local zone width at the rim; the zones either side of it straddle that value.
    expect(state.outerZoneWidthUm.toFixed(0)).toBe('225')
    expect(state.outerZoneWidthUm).toBeCloseTo((zoneRadiusMm(state.N + 1, 0.79, 633) - 1) * 1000, 9)
    expect(((1 - zoneRadiusMm(state.N - 1, 0.79, 633)) * 1000).toFixed(0)).toBe('293')
    expect(state.discAxis).toBe(1)
    expect(state.apertureAxis.toFixed(3)).toBe('0.000')
    expect(state.axis).toBe(1)
    expect(state.ring.kind).toBe('dark')
    expect(state.ringRadiusUm.toFixed(0)).toBe('189')
    expect(state.spotEstimateUm.toFixed(0)).toBe('191')
    // r₁ / b: the estimate in metres over the distance in metres, as an angle.
    expect(state.spotAngleMrad).toBeCloseTo((state.spotEstimateUm * 1e-6) / 0.79 * 1000, 12)
    expect(state.spotAngleMrad.toFixed(2)).toBe('0.24')
    expect(state.probeU).toBe(0)
    expect(state.probeIntensity).toBe(1)
    expect(aragoState(ENTRY, 0)).toBe(state)
  })

  it('moves the detector with the timeline and reports what it reads', () => {
    expect(aragoState(ENTRY, 1 / 3).probeU).toBeCloseTo(0.5, 12)
    expect(aragoState(ENTRY, 1 / 3).probeIntensity.toFixed(3)).toBe('0.105')
    expect(aragoState(ENTRY, 2 / 3).probeIntensity.toFixed(3)).toBe('0.335')
    expect(aragoState(ENTRY, 1).probeIntensity.toFixed(3)).toBe('1.236')
    expect(aragoState(ENTRY, 1).probeRadiusUm).toBeCloseTo(1500, 9)
    expect(aragoState(ENTRY, 7).fraction).toBe(1)
    expect(aragoState(ENTRY, -2).fraction).toBe(0)
    const hole = aragoState({ ...ENTRY, obstacle: APERTURE }, 1 / 3)
    expect(hole.obstacle).toBe(APERTURE)
    expect(hole.probeIntensity.toFixed(3)).toBe('1.303')
    expect(hole.axis).toBe(hole.apertureAxis)
  })

  it('formats screen lengths and integrates a known complex function', () => {
    expect(formatScreenLength(189.08)).toBe('189 µm')
    expect(formatScreenLength(0)).toBe('0 µm')
    expect(formatScreenLength(999.4)).toBe('999 µm')
    expect(formatScreenLength(1000)).toBe('1.00 mm')
    expect(formatScreenLength(2250)).toBe('2.25 mm')
    // ∫₀^π e^{ix} dx = 2i.
    const [re, im] = integrateComplex(x => [Math.cos(x), Math.sin(x)], 0, Math.PI, 3)
    expect(re).toBeCloseTo(0, 12)
    expect(im).toBeCloseTo(2, 12)
  })
})
