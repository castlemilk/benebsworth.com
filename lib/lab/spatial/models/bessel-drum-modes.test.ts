import { describe, expect, it } from 'vitest'
import {
  BESSEL_X_MAX,
  DRUMHEAD,
  MIX_MAX,
  M_MAX,
  N_MAX,
  PERIODS_ON_TIMELINE,
  REPORTED_KETTLEDRUM,
  besselJ,
  besselJPrime,
  besselJSeries,
  besselPeak,
  besselZero,
  cents,
  drumState,
  frequencyRatio,
  mcMahonZero,
  membraneDisplacement,
  modeFrequencyHz,
  modeShape,
  modesBelow,
  nearestHarmonic,
  nodalDiameterAngles,
  nodalRadii,
  radialProfile,
  shootBesselZero,
  stringDisplacement,
  waveSpeed,
} from './bessel-drum-modes'

const TAU = 2 * Math.PI

/** Composite Simpson rule on [a, b] with an even number of panels. */
function simpson(fn: (x: number) => number, a: number, b: number, panels = 400): number {
  const h = (b - a) / panels
  let sum = fn(a) + fn(b)
  for (let i = 1; i < panels; i++) sum += (i % 2 === 1 ? 4 : 2) * fn(a + i * h)
  return (sum * h) / 3
}

describe('Bessel functions of the first kind', () => {
  it('reproduces standard tabulated values', () => {
    // Abramowitz & Stegun, Table 9.1.
    expect(besselJ(0, 1)).toBeCloseTo(0.7651976865579666, 14)
    expect(besselJ(1, 1)).toBeCloseTo(0.4400505857449335, 14)
    expect(besselJ(0, 5)).toBeCloseTo(-0.1775967713143383, 14)
    expect(besselJ(1, 5)).toBeCloseTo(-0.3275791375914652, 14)
    expect(besselJ(0, 0)).toBe(1)
    for (let m = 1; m <= 6; m++) expect(besselJ(m, 0)).toBe(0)
  })

  it("agrees with the ascending power series, which shares no code with Bessel's integral", () => {
    for (let m = 0; m <= 8; m++) {
      for (let x = 0.1; x <= 10; x += 0.37) {
        expect(Math.abs(besselJ(m, x) - besselJSeries(m, x))).toBeLessThan(1e-12)
      }
      // The series cancels catastrophically as x grows; it still pins nine digits at x = 20.
      for (let x = 10.2; x <= 20; x += 0.61) {
        expect(Math.abs(besselJ(m, x) - besselJSeries(m, x))).toBeLessThan(2e-9)
      }
    }
  })

  it('satisfies the three-term recurrence, the derivative rule and the parity J_m(−x) = (−1)^m J_m(x)', () => {
    for (let m = 1; m <= 8; m++) {
      for (let x = 0.3; x <= 30; x += 0.83) {
        expect(besselJ(m - 1, x) + besselJ(m + 1, x)).toBeCloseTo(((2 * m) / x) * besselJ(m, x), 13)
        const h = 1e-4
        const numeric = (besselJ(m, x + h) - besselJ(m, x - h)) / (2 * h)
        expect(besselJPrime(m, x)).toBeCloseTo(numeric, 7)
        expect(besselJ(m, -x)).toBeCloseTo((m % 2 === 0 ? 1 : -1) * besselJ(m, x), 13)
      }
    }
    expect(besselJPrime(0, 2.2)).toBeCloseTo(-besselJ(1, 2.2), 15)
  })

  it("solves Bessel's differential equation to finite-difference accuracy", () => {
    const h = 1e-3
    for (let m = 0; m <= 4; m++) {
      for (const x of [0.7, 2.4, 5.5, 9.1, 14.4]) {
        const y = besselJ(m, x)
        const d1 = (besselJ(m, x + h) - besselJ(m, x - h)) / (2 * h)
        const d2 = (besselJ(m, x + h) - 2 * y + besselJ(m, x - h)) / (h * h)
        expect(Math.abs(x * x * d2 + x * d1 + (x * x - m * m) * y)).toBeLessThan(2e-5)
      }
    }
  })

  it('refuses arguments outside the validated range and non-integer orders', () => {
    expect(() => besselJ(0, BESSEL_X_MAX + 1)).toThrow(RangeError)
    expect(() => besselJ(0.5, 1)).toThrow(RangeError)
    expect(() => besselJ(-1, 1)).toThrow(RangeError)
    expect(() => besselZero(0, 0)).toThrow(RangeError)
  })
})

describe('Zeros of J_m', () => {
  // Abramowitz & Stegun, Table 9.5 (ten significant figures).
  const TABLE: [number, number, number][] = [
    [0, 1, 2.4048255577], [0, 2, 5.5200781103], [0, 3, 8.6537279129], [0, 4, 11.791534439],
    [1, 1, 3.8317059702], [1, 2, 7.0155866698], [1, 3, 10.1734681351],
    [2, 1, 5.1356223018], [2, 2, 8.4172441404], [2, 3, 11.6198411721],
    [3, 1, 6.3801618959], [3, 2, 9.76102313], [3, 3, 13.0152007217],
    [4, 1, 7.5883424345], [4, 2, 11.0647094885], [4, 3, 14.3725366716],
    [5, 1, 8.771483816],
  ]

  it('matches the published table and makes J_m vanish to rounding error', () => {
    for (const [m, n, value] of TABLE) {
      expect(besselZero(m, n)).toBeCloseTo(value, 9)
      expect(Math.abs(besselJ(m, besselZero(m, n)))).toBeLessThan(1e-14)
    }
  })

  it("agrees with Runge-Kutta shooting on Bessel's equation, a second independent method", () => {
    for (let m = 0; m <= M_MAX + 1; m++) {
      for (let n = 1; n <= N_MAX + 1; n++) {
        expect(Math.abs(shootBesselZero(m, n) - besselZero(m, n))).toBeLessThan(1e-8)
      }
    }
  })

  it("sums to Rayleigh's closed forms Σ j⁻⁴ = 1/(16 (m+1)² (m+2))", () => {
    for (let m = 0; m <= 3; m++) {
      const exactZeros = 8
      let sum = 0
      for (let n = 1; n <= exactZeros; n++) sum += besselZero(m, n) ** -4
      // The tail uses McMahon's expansion, accurate to better than 1e-7 from the ninth zero on.
      for (let n = exactZeros + 1; n <= 200000; n++) sum += mcMahonZero(m, n) ** -4
      expect(sum).toBeCloseTo(1 / (16 * (m + 1) ** 2 * (m + 2)), 10)
    }
  })

  it('interlaces between neighbouring orders and approaches the McMahon expansion', () => {
    for (let m = 0; m <= 5; m++) {
      for (let n = 1; n <= 4; n++) {
        expect(besselZero(m, n)).toBeLessThan(besselZero(m + 1, n))
        expect(besselZero(m + 1, n)).toBeLessThan(besselZero(m, n + 1))
      }
      expect(besselZero(m, 1)).toBeGreaterThan(m)
      expect(Math.abs(mcMahonZero(m, 8) - besselZero(m, 8))).toBeLessThan(3e-4)
    }
    // Spacing tends to π from below for m = 0 and from above for m ≥ 1; it is never the spacing of a sine.
    expect(besselZero(0, 2) - besselZero(0, 1)).toBeCloseTo(3.11525, 5)
    expect(besselZero(0, 4) - besselZero(0, 3)).toBeLessThan(Math.PI)
    expect(besselZero(2, 2) - besselZero(2, 1)).toBeGreaterThan(Math.PI)
    // Leading-order zeros of the axisymmetric modes are (n − 1/4)π, giving ratios (4n − 1)/3.
    expect(mcMahonZero(0, 1, 1)).toBeCloseTo(0.75 * Math.PI, 14)
    expect(mcMahonZero(0, 1, 1).toFixed(3)).toBe('2.356')
    expect(mcMahonZero(0, 1, 2).toFixed(3)).toBe('2.409')
    expect([2, 3, 4].map(n => ((4 * n - 1) / 3).toFixed(3))).toEqual(['2.333', '3.667', '5.000'])
    expect([2, 3, 4].map(n => frequencyRatio(0, n).toFixed(3))).toEqual(['2.295', '3.598', '4.903'])
  })

  it('finds the first maximum of each J_m, which bounds the whole function', () => {
    expect(besselPeak(0)).toEqual({ at: 0, value: 1 })
    // Abramowitz & Stegun, Table 9.5, zeros of J_m′.
    const peaks: [number, number, number][] = [[1, 1.84118, 0.58187], [2, 3.05424, 0.4865], [3, 4.20119, 0.43439], [4, 5.31755, 0.39965]]
    for (const [m, at, value] of peaks) {
      const peak = besselPeak(m)
      expect(peak.at).toBeCloseTo(at, 5)
      expect(peak.value).toBeCloseTo(value, 5)
      expect(Math.abs(besselJPrime(m, peak.at))).toBeLessThan(1e-13)
      for (let x = 0; x <= 30; x += 0.05) expect(Math.abs(besselJ(m, x))).toBeLessThanOrEqual(peak.value + 1e-12)
    }
  })
})

describe('Overtone ratios of the ideal membrane', () => {
  it('pins the ratios f_mn / f₀₁ the essay quotes', () => {
    const quoted: [number, number, string][] = [
      [0, 1, '1.0000'], [1, 1, '1.5933'], [2, 1, '2.1355'], [0, 2, '2.2954'], [3, 1, '2.6531'], [1, 2, '2.9173'],
      [4, 1, '3.1555'], [2, 2, '3.5001'], [0, 3, '3.5985'], [4, 3, '5.9765'],
    ]
    for (const [m, n, text] of quoted) expect(frequencyRatio(m, n).toFixed(4)).toBe(text)
    expect(besselZero(0, 1).toFixed(4)).toBe('2.4048')
    expect(besselZero(1, 1).toFixed(4)).toBe('3.8317')
    expect(frequencyRatio(1, 1).toFixed(3)).toBe('1.593')
    expect(frequencyRatio(2, 1).toFixed(3)).toBe('2.136')
    expect(frequencyRatio(0, 2).toFixed(3)).toBe('2.295')
    expect(frequencyRatio(3, 1).toFixed(3)).toBe('2.653')
    expect(frequencyRatio(1, 2).toFixed(3)).toBe('2.917')
  })

  it('explains the widely copied 1.594, 2.296 and 2.918 as j₀₁ truncated to 2.404', () => {
    expect((3.832 / 2.404).toFixed(3)).toBe('1.594')
    expect((5.52 / 2.404).toFixed(3)).toBe('2.296')
    expect((7.016 / 2.404).toFixed(3)).toBe('2.918')
    // With the zeros to ten figures the third decimals are 3, 5 and 7.
    expect(frequencyRatio(1, 1)).toBeCloseTo(1.59334, 5)
    expect(frequencyRatio(0, 2)).toBeCloseTo(2.29542, 5)
    expect(frequencyRatio(1, 2)).toBeCloseTo(2.9173, 5)
  })

  it('measures each overtone against its nearest harmonic in cents', () => {
    const quoted: [number, number, number, string][] = [
      [1, 1, 2, '-393.5'], [2, 1, 2, '113.5'], [0, 2, 2, '238.5'], [3, 1, 3, '-212.8'], [1, 2, 3, '-48.4'],
      [2, 2, 4, '-231.1'], [4, 3, 6, '-6.8'],
    ]
    for (const [m, n, harmonic, text] of quoted) {
      const ratio = frequencyRatio(m, n)
      expect(nearestHarmonic(ratio)).toBe(harmonic)
      expect(cents(ratio / harmonic).toFixed(1)).toBe(text)
    }
    expect(nearestHarmonic(1)).toBe(1)
    expect(nearestHarmonic(0.7)).toBe(1)
    // 2.449… = √6 is the musical midpoint between the 2nd and 3rd harmonics.
    expect(nearestHarmonic(2.44)).toBe(2)
    expect(nearestHarmonic(2.46)).toBe(3)
    expect(cents(2)).toBeCloseTo(1200, 12)
    // The first overtone sits 806.5 cents up: 6.5 cents above an equal-tempered minor sixth.
    expect(cents(frequencyRatio(1, 1)).toFixed(1)).toBe('806.5')
    expect(cents(8 / 5).toFixed(1)).toBe('813.7')
  })

  it('lists every mode in rising frequency and tracks the Weyl count', () => {
    const six = modesBelow(3)
    expect(six.map(mode => `${mode.m},${mode.n}`)).toEqual(['0,1', '1,1', '2,1', '0,2', '3,1', '1,2'])
    expect(modesBelow(4).length).toBe(10)
    const all = modesBelow(6.2)
    expect(all.length).toBe(27)
    for (let i = 1; i < all.length; i++) expect(all[i].zero).toBeGreaterThan(all[i - 1].zero)
    // Counting cos and sin partners separately, Weyl's law for a unit disc gives k²/4 − k/2.
    const k = 6.2 * besselZero(0, 1)
    const counted = all.reduce((sum, mode) => sum + (mode.m === 0 ? 1 : 2), 0)
    expect(counted).toBe(50)
    expect(Math.abs(counted - (k * k / 4 - k / 2))).toBeLessThan(3)
  })
})

describe('Worked drumhead', () => {
  it('computes the wave speed and modal frequencies quoted in the essay', () => {
    expect(DRUMHEAD).toEqual({ radius: 0.33, tension: 4000, arealDensity: 0.26 })
    const c = waveSpeed(DRUMHEAD.tension, DRUMHEAD.arealDensity)
    expect(c).toBeCloseTo(Math.sqrt(4000 / 0.26), 12)
    expect(c.toFixed(2)).toBe('124.03')
    // f₀₁ = j₀₁ c / (2π a) = 2.404826 × 124.0347 / (2π × 0.33).
    expect(modeFrequencyHz(0, 1)).toBeCloseTo((2.4048255577 * 124.03473459) / (TAU * 0.33), 6)
    const quoted: [number, number, string][] = [
      [0, 1, '143.86'], [1, 1, '229.21'], [2, 1, '307.22'], [0, 2, '330.21'], [3, 1, '381.66'], [1, 2, '419.68'],
    ]
    for (const [m, n, text] of quoted) expect(modeFrequencyHz(m, n).toFixed(2)).toBe(text)
    // One fundamental period lasts 6.95 ms.
    expect((1000 / modeFrequencyHz(0, 1)).toFixed(2)).toBe('6.95')
  })

  it('scales as √T, 1/√σ and 1/a while leaving every ratio untouched', () => {
    const base = modeFrequencyHz(1, 1)
    expect(modeFrequencyHz(1, 1, { ...DRUMHEAD, tension: 4 * DRUMHEAD.tension })).toBeCloseTo(2 * base, 10)
    expect(modeFrequencyHz(1, 1, { ...DRUMHEAD, arealDensity: 4 * DRUMHEAD.arealDensity })).toBeCloseTo(base / 2, 10)
    expect(modeFrequencyHz(1, 1, { ...DRUMHEAD, radius: 2 * DRUMHEAD.radius })).toBeCloseTo(base / 2, 10)
    const other = { radius: 0.18, tension: 2500, arealDensity: 0.31 }
    expect(modeFrequencyHz(2, 1, other) / modeFrequencyHz(0, 1, other)).toBeCloseTo(frequencyRatio(2, 1), 12)
  })

  it('sets the ideal formula beside the reported kettledrum measurements', () => {
    const { drum, measuredHz } = REPORTED_KETTLEDRUM
    const principal = measuredHz[0].hz
    expect(measuredHz.map(mode => (mode.hz / principal).toFixed(2))).toEqual(['1.00', '1.50', '1.98', '2.44'])
    // The same family on the ideal membrane, relative to (1, 1).
    expect([1, 2, 3, 4].map(m => (besselZero(m, 1) / besselZero(1, 1)).toFixed(2))).toEqual(['1.00', '1.34', '1.67', '1.98'])
    expect((besselZero(2, 1) / besselZero(1, 1)).toFixed(4)).toBe('1.3403')
    expect((besselZero(3, 1) / besselZero(1, 1)).toFixed(4)).toBe('1.6651')
    expect((besselZero(4, 1) / besselZero(1, 1)).toFixed(4)).toBe('1.9804')
    // In vacuum that head would put (1, 1) at 273 Hz; 172 Hz was measured, 37% lower.
    const ideal = modeFrequencyHz(1, 1, drum)
    expect(ideal.toFixed(0)).toBe('273')
    expect(((1 - principal / ideal) * 100).toFixed(0)).toBe('37')
  })
})

describe('Mode shapes', () => {
  it('vanishes on the rim, on the nodal circles and on the nodal diameters', () => {
    for (let m = 0; m <= M_MAX; m++) {
      for (let n = 1; n <= N_MAX; n++) {
        expect(Math.abs(modeShape(m, n, 1, 0.3))).toBeLessThan(1e-13)
        const radii = nodalRadii(m, n)
        expect(radii.length).toBe(n - 1)
        for (const rho of radii) {
          expect(rho).toBeGreaterThan(0)
          expect(rho).toBeLessThan(1)
          expect(Math.abs(modeShape(m, n, rho, 0.3))).toBeLessThan(1e-13)
        }
        const angles = nodalDiameterAngles(m)
        expect(angles.length).toBe(m)
        for (const theta of angles) {
          expect(Math.abs(modeShape(m, n, 0.5, theta))).toBeLessThan(1e-13)
          expect(Math.abs(modeShape(m, n, 0.5, theta + Math.PI))).toBeLessThan(1e-13)
        }
      }
    }
    expect(nodalRadii(0, 2).map(rho => rho.toFixed(4))).toEqual(['0.4357'])
    expect(nodalRadii(2, 2).map(rho => rho.toFixed(4))).toEqual(['0.6101'])
    expect(nodalRadii(0, 3).map(rho => rho.toFixed(4))).toEqual(['0.2779', '0.6379'])
    expect(nodalDiameterAngles(2).map(theta => (theta * 180 / Math.PI).toFixed(1))).toEqual(['45.0', '135.0'])
  })

  it('peaks at exactly one unit of displacement', () => {
    for (let m = 0; m <= M_MAX; m++) {
      for (let n = 1; n <= N_MAX; n++) {
        let largest = 0
        for (let i = 0; i <= 2000; i++) largest = Math.max(largest, Math.abs(radialProfile(m, n, i / 2000)))
        expect(largest).toBeLessThanOrEqual(1 + 1e-12)
        expect(largest).toBeGreaterThan(0.99999)
        const state = drumState({ m, n, mix: 0 }, 0)
        expect(Math.abs(radialProfile(m, n, state.antinodeRho))).toBeCloseTo(1, 12)
      }
    }
  })

  it('is orthogonal across radial orders with the textbook norm ½ J_{m+1}(j_mn)²', () => {
    for (let m = 0; m <= 3; m++) {
      const peak = besselPeak(m).value
      for (let n = 1; n <= 3; n++) {
        for (let k = 1; k <= 3; k++) {
          const overlap = simpson(rho => radialProfile(m, n, rho) * radialProfile(m, k, rho) * rho, 0, 1)
          const expected = n === k ? (0.5 * besselJ(m + 1, besselZero(m, n)) ** 2) / (peak * peak) : 0
          expect(overlap).toBeCloseTo(expected, 8)
        }
      }
    }
  })

  it('has Rayleigh quotient ∫(R′² + m²R²/ρ²)ρ dρ / ∫R²ρ dρ = j_mn², the eigenvalue itself', () => {
    for (let m = 0; m <= 4; m++) {
      for (let n = 1; n <= 3; n++) {
        const j = besselZero(m, n)
        const R = (rho: number) => besselJ(m, j * rho)
        const dR = (rho: number) => j * besselJPrime(m, j * rho)
        const potential = simpson(rho => (rho === 0 ? 0 : (dR(rho) ** 2 + (m * m * R(rho) ** 2) / (rho * rho)) * rho), 0, 1, 2000)
        const kinetic = simpson(rho => R(rho) ** 2 * rho, 0, 1, 2000)
        expect(potential / kinetic).toBeCloseTo(j * j, 5)
      }
    }
  })

  it('makes the mixed motion satisfy the wave equation by finite differences', () => {
    // In ρ = r/a and τ = t/T₀₁ the equation reads ∂²u/∂τ² = (2π/j₀₁)² ∇²u.
    const controls = { m: 2, n: 2, mix: 0.4 }
    const k2 = (TAU / besselZero(0, 1)) ** 2
    const h = 4e-4
    const u = (rho: number, theta: number, tau: number) => membraneDisplacement(controls, rho, theta, tau)
    for (const [rho, theta, tau] of [[0.3, 0.4, 0.21], [0.55, 2.1, 0.9], [0.8, 4.4, 1.63]] as const) {
      const centre = u(rho, theta, tau)
      const uTauTau = (u(rho, theta, tau + h) - 2 * centre + u(rho, theta, tau - h)) / (h * h)
      const uRhoRho = (u(rho + h, theta, tau) - 2 * centre + u(rho - h, theta, tau)) / (h * h)
      const uRho = (u(rho + h, theta, tau) - u(rho - h, theta, tau)) / (2 * h)
      const uThetaTheta = (u(rho, theta + h, tau) - 2 * centre + u(rho, theta - h, tau)) / (h * h)
      const laplacian = uRhoRho + uRho / rho + uThetaTheta / (rho * rho)
      expect(Math.abs(uTauTau - k2 * laplacian)).toBeLessThan(5e-4)
      expect(Math.abs(uTauTau)).toBeGreaterThan(0.05)
    }
  })
})

describe('Timeline state and the string comparison', () => {
  it('reports the entry frame: one fundamental period after release, mode (1, 1)', () => {
    const state = drumState({ m: 1, n: 1, mix: 0 }, 0.25)
    expect(PERIODS_ON_TIMELINE).toBe(4)
    expect(state.tau).toBe(1)
    expect(state.ratio.toFixed(4)).toBe('1.5933')
    expect(state.rank).toBe(2)
    expect(state.harmonic).toBe(2)
    expect(state.mistuningCents.toFixed(1)).toBe('-393.5')
    expect(state.drumCycles.toFixed(3)).toBe('1.593')
    expect(state.drumPhaseDeg.toFixed(1)).toBe('213.6')
    expect(state.cosSelected.toFixed(3)).toBe('-0.833')
    expect(state.stringCycles).toBe(2)
    expect(state.stringPhaseDeg).toBe(0)
    expect(state.cosStringPartial).toBeCloseTo(1, 12)
    expect(state.waveSpeed.toFixed(2)).toBe('124.03')
    expect(state.f01Hz.toFixed(2)).toBe('143.86')
    expect(state.fmnHz.toFixed(2)).toBe('229.21')
    expect(state.antinodeRho.toFixed(4)).toBe('0.4805')
    expect(state.nodalAngles).toEqual([Math.PI / 2])
  })

  it('never brings the (1, 1) overtone back to its start on a whole fundamental period', () => {
    const phases = [1, 2, 3, 4].map(periods => drumState({ m: 1, n: 1, mix: 0 }, periods / 4).drumPhaseDeg.toFixed(1))
    expect(phases).toEqual(['213.6', '67.2', '280.8', '134.4'])
    for (const periods of [1, 2, 3, 4]) expect(drumState({ m: 1, n: 1, mix: 0 }, periods / 4).stringPhaseDeg).toBe(0)
  })

  it('pins the other preset states one fundamental period after release', () => {
    const fundamental = drumState({ m: 0, n: 1, mix: 0 }, 0.25)
    expect(fundamental.isFundamental).toBe(true)
    expect(fundamental.harmonic).toBe(1)
    expect(fundamental.mistuningCents).toBe(0)
    expect(fundamental.drumPhaseDeg).toBe(0)
    expect(fundamental.weightSelected).toBe(1)
    expect(drumState({ m: 0, n: 1, mix: 0.6 }, 0.25).weightFundamental).toBe(0)

    const twoDiameters = drumState({ m: 2, n: 1, mix: 0 }, 0.25)
    expect(twoDiameters.rank).toBe(3)
    expect(twoDiameters.drumPhaseDeg.toFixed(1)).toBe('48.8')
    expect(twoDiameters.mistuningCents.toFixed(1)).toBe('113.5')
    expect(twoDiameters.fmnHz.toFixed(2)).toBe('307.22')

    const oneCircle = drumState({ m: 0, n: 2, mix: 0 }, 0.25)
    expect(oneCircle.rank).toBe(4)
    expect(oneCircle.drumPhaseDeg.toFixed(1)).toBe('106.4')
    expect(oneCircle.mistuningCents.toFixed(1)).toBe('238.5')
    expect(oneCircle.fmnHz.toFixed(2)).toBe('330.21')
    expect(oneCircle.nodalRadii.map(rho => rho.toFixed(4))).toEqual(['0.4357'])

    // (2, 2) lands at 3.5001: after one fundamental period it is almost exactly upside down.
    const upsideDown = drumState({ m: 2, n: 2, mix: 0 }, 0.25)
    expect(upsideDown.drumPhaseDeg.toFixed(1)).toBe('180.1')
    expect(upsideDown.cosSelected.toFixed(4)).toBe('-1.0000')
  })

  it('clamps controls and the timeline into their ranges', () => {
    const state = drumState({ m: 9.4, n: 0, mix: 3 }, 1.7)
    expect(state.m).toBe(M_MAX)
    expect(state.n).toBe(1)
    expect(state.weightFundamental).toBe(MIX_MAX)
    expect(state.weightSelected).toBeCloseTo(1 - MIX_MAX, 12)
    expect(state.fraction).toBe(1)
    expect(state.tau).toBe(PERIODS_ON_TIMELINE)
    expect(drumState({ m: 1.4, n: 2.6, mix: -1 }, -0.2).m).toBe(1)
    expect(drumState({ m: 1.4, n: 2.6, mix: -1 }, -0.2).n).toBe(3)
    expect(drumState({ m: 1.4, n: 2.6, mix: -1 }, -0.2).tau).toBe(0)
  })

  it('returns the string to its starting shape every fundamental period, and the membrane never', () => {
    const controls = { m: 1, n: 1, mix: 0.5 }
    for (const periods of [1, 2, 3, 4]) {
      let stringGap = 0
      let membraneGap = 0
      for (let i = 0; i <= 40; i++) {
        const s = i / 40
        stringGap = Math.max(stringGap, Math.abs(stringDisplacement(controls, s, periods) - stringDisplacement(controls, s, 0)))
        for (const theta of [0, Math.PI]) {
          membraneGap = Math.max(membraneGap, Math.abs(membraneDisplacement(controls, s, theta, periods) - membraneDisplacement(controls, s, theta, 0)))
        }
      }
      expect(stringGap).toBeLessThan(1e-12)
      expect(membraneGap).toBeGreaterThan(0.3)
    }
    // Both start from rest at full displacement: u(0) is the mode recipe and ∂u/∂τ(0) = 0.
    expect(membraneDisplacement(controls, 0, 0, 0)).toBeCloseTo(0.5, 12)
    const h = 1e-5
    expect((membraneDisplacement(controls, 0.4, 0, h) - membraneDisplacement(controls, 0.4, 0, -h)) / (2 * h)).toBeCloseTo(0, 6)
    // (2, 2) sits at 3.50015 f₀₁, so mixed with the fundamental it is back within 1e-5 of its release shape
    // after two periods: the "never back at a stop" claim in the Lab text is made for (1, 1) only.
    const nearMiss = { m: 2, n: 2, mix: 0.5 }
    let nearGap = 0
    for (let i = 0; i <= 40; i++) {
      for (const theta of [0, 1, 2]) {
        nearGap = Math.max(nearGap, Math.abs(membraneDisplacement(nearMiss, i / 40, theta, 2) - membraneDisplacement(nearMiss, i / 40, theta, 0)))
      }
    }
    expect(nearGap).toBeLessThan(1e-5)
    expect(nearGap).toBeGreaterThan(0)
    // A pure fundamental is the one membrane motion that does repeat on T₀₁.
    expect(membraneDisplacement({ m: 0, n: 1, mix: 0 }, 0.3, 1, 3)).toBeCloseTo(membraneDisplacement({ m: 0, n: 1, mix: 0 }, 0.3, 1, 0), 12)
  })
})
