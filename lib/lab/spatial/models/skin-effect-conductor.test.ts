import { describe, expect, it, vi } from 'vitest'
import {
  EPSILON0,
  MATERIALS,
  MU0,
  SERIES_LIMIT,
  TAU,
  besselAsymptoticScaled,
  besselJ,
  besselJScaled,
  besselPhase,
  besselSeries,
  COPPER_ALPHA_20,
  conductivityAt,
  phaseSpeed,
  cabs,
  cdiv,
  centreLog10,
  cmul,
  csqrt,
  densityRatio,
  displacementRatio,
  enclosedCurrent,
  formatFrequency,
  formatLag,
  formatLength,
  formatMagnitude,
  formatRadius,
  formatRatio,
  formatResistance,
  formatResistanceRatio,
  formatSigned,
  highFrequencyResistance,
  impedanceRatio,
  instantaneous,
  kelvin,
  lowFrequencyResistance,
  paramsToPhysical,
  radialGrid,
  radiusOfLag,
  ratioForResistance,
  skinDepth,
  skinState,
  tubeRuleResistance,
  type Complex,
  type SkinParams,
} from './skin-effect-conductor'

const DEG = 180 / Math.PI
const LOG50 = Math.log10(50)
const BAR: SkinParams = { logFreq: LOG50, radius: 30, material: 0 }
const HOUSE: SkinParams = { logFreq: LOG50, radius: 0.89, material: 0 }
const HOUSE_RF: SkinParams = { logFreq: 6, radius: 0.89, material: 0 }
const STEEL: SkinParams = { logFreq: LOG50, radius: 10, material: 2 }

const relClose = (actual: Complex, expected: Complex, tolerance: number) => {
  const error = Math.hypot(actual[0] - expected[0], actual[1] - expected[1]) / Math.hypot(expected[0], expected[1])
  expect(error).toBeLessThan(tolerance)
}

/** Composite Simpson rule on [a, b] with an even number of panels, for complex integrands. */
function simpson(fn: (t: number) => Complex, a: number, b: number, panels: number): Complex {
  const h = (b - a) / panels
  let re = 0
  let im = 0
  for (let i = 0; i <= panels; i++) {
    const weight = i === 0 || i === panels ? 1 : i % 2 === 1 ? 4 : 2
    const [vr, vi] = fn(a + i * h)
    re += weight * vr
    im += weight * vi
  }
  return [(re * h) / 3, (im * h) / 3]
}

// These cases sweep every control corner. They take well under a second alone, but the suite
// shares the machine with renders and other suites, so the default 5 s limit is too tight.
vi.setConfig({ testTimeout: 30_000 })

describe('complex Bessel functions J₀ and J₁', () => {
  it('reproduces tabulated real-argument values on both the series and the asymptotic path', () => {
    // Reference values to 15 digits (Abramowitz & Stegun Table 9.1; recomputed at 40 digits).
    const table: [number, number, number][] = [
      [1, 0.765197686557967, 0.440050585744934],
      [5, -0.177596771314338, -0.327579137591465],
      [10, -0.245935764451348, 0.0434727461688614],
      [11.9, 0.0250494416995896, -0.228983249661924],
      [12.1, 0.0696667736068074, -0.215748973376925],
      [20, 0.167024664340583, 0.06683312417585],
      [50, 0.0558123276692518, -0.0975118281251751],
    ]
    for (const [x, j0, j1] of table) {
      expect(besselJ(0, [x, 0])[0]).toBeCloseTo(j0, 10)
      expect(besselJ(1, [x, 0])[0]).toBeCloseTo(j1, 10)
      expect(Math.abs(besselJ(0, [x, 0])[1])).toBeLessThan(1e-12)
    }
    // First zero of J₀ and the value of J₁ there.
    expect(Math.abs(besselJ(0, [2.40482555769577, 0])[0])).toBeLessThan(1e-13)
    expect(besselJ(1, [2.40482555769577, 0])[0]).toBeCloseTo(0.519147497289467, 12)
  })

  it('matches 40-digit references at general complex arguments in every quadrant', () => {
    const cases: [Complex, Complex, Complex][] = [
      [[3, 4], [-8.81214379369791, -4.59843789974304], [3.65411028141426, -8.40310425658309]],
      [[2, -7], [-46.3265829275776, 158.394303003943], [146.630846302686, 46.4019634964166]],
      [[-5, 9], [28.1042575743845, -1018.14990793415], [973.603759864159, 52.060472196357]],
      [[0, 6], [67.234406976478, 0], [0, 61.3419367776402]],
      [[15, -15], [-127711.894557877, 254040.282817859], [247643.712494847, 129891.580516247]],
      [[9, 20], [-33359676.6959298, -24767676.9777694], [23929411.1083564, -32897100.5585576]],
    ]
    for (const [z, j0, j1] of cases) {
      relClose(besselJ(0, z), j0, 1e-10)
      relClose(besselJ(1, z), j1, 1e-10)
    }
  })

  it('gives Kelvin function values ber and bei from J₀(x e^{3πj/4})', () => {
    // Abramowitz & Stegun section 9.9; recomputed at 40 digits.
    const table: [number, number, number][] = [
      [1, 0.984381781213087, 0.24956604003666],
      [5, -6.23008247866636, 0.1160343815502],
      [8, 20.9739556107303, -35.0167251648815],
      [10, 138.840465941633, 56.3704585539066],
      [20, 47489.3702650618, 114775.197360066],
    ]
    for (const [x, ber, bei] of table) {
      const k = kelvin(x)
      expect(Math.abs(k.ber - ber) / Math.hypot(ber, bei)).toBeLessThan(1e-10)
      expect(Math.abs(k.bei - bei) / Math.hypot(ber, bei)).toBeLessThan(1e-10)
    }
    // Independent series: ber(x) = Σ (−1)^k (x/2)^{4k}/((2k)!)², bei(x) = Σ (−1)^k (x/2)^{4k+2}/((2k+1)!)².
    for (const x of [0.5, 2, 4, 7]) {
      let ber = 0
      let bei = 0
      let fact = 1
      for (let k = 0; k < 40; k++) {
        if (k > 0) fact *= (2 * k - 1) * (2 * k)
        const sign = k % 2 === 0 ? 1 : -1
        ber += (sign * (x / 2) ** (4 * k)) / (fact * fact)
        const next = fact * (2 * k + 1)
        bei += (sign * (x / 2) ** (4 * k + 2)) / (next * next)
      }
      expect(kelvin(x).ber).toBeCloseTo(ber, 9)
      expect(kelvin(x).bei).toBeCloseTo(bei, 9)
    }
  })

  it('joins the series and the asymptotic expansion smoothly where they hand over', () => {
    for (const angle of [0, -Math.PI / 4, -Math.PI / 2, Math.PI / 3]) {
      const z: Complex = [SERIES_LIMIT * Math.cos(angle), SERIES_LIMIT * Math.sin(angle)]
      const scale = Math.exp(-Math.abs(z[1]))
      for (const nu of [0, 1] as const) {
        const series = besselSeries(nu, z)
        relClose(besselAsymptoticScaled(nu, z), [series[0] * scale, series[1] * scale], 2e-9)
      }
    }
  })

  it('stays finite and accurate thousands of skin depths deep through the scaled form', () => {
    // J_ν((1 − j)x)·e^{−x} at 40 digits.
    const table: [number, Complex, Complex][] = [
      [50, [0.0375422618837941, -0.0291033120672205], [-0.0287691437696967, -0.0375008116733148]],
      [300, [-0.00781084800525931, -0.0177279098843253], [-0.0177196511199585, 0.007789553384539]],
      [1000, [0.00886963383801916, 0.00582092805462547], [0.0058216907858828, -0.0088659608338337]],
      [2920, [-0.0029932338907641, -0.00543903842338254], [-0.00543882904426106, 0.00299251190976915]],
    ]
    for (const [x, j0, j1] of table) {
      relClose(besselJScaled(0, [x, -x]), j0, 1e-11)
      relClose(besselJScaled(1, [x, -x]), j1, 1e-11)
    }
    expect(besselJ(0, [1000, -1000]).every(Number.isFinite)).toBe(false)
    expect(besselJScaled(0, [1000, -1000]).every(Number.isFinite)).toBe(true)
  })

  it('satisfies the derivative identity J₁(z) = −J₀′(z) and Bessel’s equation numerically', () => {
    const h = 1e-4
    for (const z of [[1.5, -1.5], [4, -4], [9, -9], [14, -14]] as Complex[]) {
      // Central differences along the ray direction d = (1 − j)/√2.
      const d: Complex = [Math.SQRT1_2, -Math.SQRT1_2]
      const at = (t: number): Complex => besselJScaled(0, [z[0] + d[0] * t, z[1] + d[1] * t])
      // Undo the e^{−|Im z|} scaling relative to the centre point so derivatives are of J₀ itself.
      const unscaled = (t: number): Complex => {
        const v = at(t)
        const f = Math.exp(-(z[1] + d[1] * t) - -z[1])
        return [v[0] * f, v[1] * f]
      }
      const plus = unscaled(h)
      const minus = unscaled(-h)
      const mid = unscaled(0)
      const first: Complex = cdiv([(plus[0] - minus[0]) / (2 * h), (plus[1] - minus[1]) / (2 * h)], d)
      const second: Complex = cdiv(
        [(plus[0] - 2 * mid[0] + minus[0]) / (h * h), (plus[1] - 2 * mid[1] + minus[1]) / (h * h)],
        cmul(d, d),
      )
      const j1 = besselJScaled(1, z)
      relClose([-first[0], -first[1]], j1, 1e-6)
      // J₀″ + J₀′/z + J₀ = 0.
      const residual: Complex = [
        second[0] + cdiv(first, z)[0] + mid[0],
        second[1] + cdiv(first, z)[1] + mid[1],
      ]
      expect(cabs(residual) / cabs(mid)).toBeLessThan(1e-5)
    }
  })

  it('takes the principal square root on both sides of the branch cut', () => {
    expect(csqrt([0, 2])).toEqual([1, 1])
    expect(csqrt([-4, 0])).toEqual([0, 2])
    const root = csqrt([-3, -4])
    expect(root[0]).toBeCloseTo(1, 12)
    expect(root[1]).toBeCloseTo(-2, 12)
  })
})

describe('skin depth', () => {
  it('equals √(2/(ωμσ)) and gives 9.35 mm, 8.53 mm and 66.1 µm for copper', () => {
    const sigma = MATERIALS[0].sigma
    expect(sigma).toBe(5.8e7)
    expect(MU0).toBeCloseTo(1.25663706143592e-6, 20)
    expect(skinDepth(50, sigma)).toBeCloseTo(Math.sqrt(2 / (2 * Math.PI * 50 * MU0 * sigma)), 15)
    expect(skinDepth(50, sigma) * 1e3).toBeCloseTo(9.3459, 4)
    expect(skinDepth(60, sigma) * 1e3).toBeCloseTo(8.5316, 4)
    expect(skinDepth(1e6, sigma) * 1e6).toBeCloseTo(66.0855, 3)
    // δ ∝ 1/√f: a factor 20 000 in frequency shrinks it by √20000 = 141.4.
    expect(skinDepth(50, sigma) / skinDepth(1e6, sigma)).toBeCloseTo(Math.sqrt(20000), 9)
  })

  it('scales with conductivity and permeability for aluminium and the illustrative steel', () => {
    expect(MATERIALS[1].sigma).toBeCloseTo(3.538e7, -3)
    expect(skinDepth(50, MATERIALS[1].sigma) * 1e3).toBeCloseTo(11.9662, 4)
    expect(skinDepth(50, MATERIALS[2].sigma, MATERIALS[2].mur) * 1e3).toBeCloseTo(2.9058, 4)
    expect(skinDepth(50, MATERIALS[1].sigma) / skinDepth(50, MATERIALS[0].sigma)).toBeCloseTo(1 / Math.sqrt(0.61), 12)
  })

  it('satisfies k² = −jωμσ with k = (1 − j)/δ', () => {
    const f = 50
    const sigma = 5.8e7
    const delta = skinDepth(f, sigma)
    const k: Complex = [1 / delta, -1 / delta]
    const k2 = cmul(k, k)
    expect(k2[0] / (TAU * f * MU0 * sigma)).toBeCloseTo(0, 12)
    expect(k2[1]).toBeCloseTo(-TAU * f * MU0 * sigma, 6)
  })

  it('gives the inward phase speed ωδ and wavelength 2πδ of the damped wave', () => {
    const delta = skinDepth(50, 5.8e7)
    // 2π·50 Hz × 9.3459 mm = 2.936 m/s (10.6 km/h, a jogging pace). One wavelength is 58.7 mm.
    expect(phaseSpeed(50, delta)).toBeCloseTo(2.9361, 4)
    expect(TAU * delta * 1e3).toBeCloseTo(58.72, 2)
    // At 1 MHz the skin is 141 times thinner but the wave is 141 times faster: 415 m/s.
    expect(phaseSpeed(1e6, skinDepth(1e6, 5.8e7))).toBeCloseTo(415.2, 1)
  })

  it('sizes the 20 °C assumption: a copper bar at 75 °C', () => {
    expect(COPPER_ALPHA_20).toBe(0.00393)
    const hot = conductivityAt(5.8e7, 75)
    // Resistivity up 21.6%, skin depth up √1.216 = 10.3%.
    expect(5.8e7 / hot).toBeCloseTo(1.21615, 5)
    const delta = skinDepth(50, hot)
    expect(delta * 1e3).toBeCloseTo(10.307, 3)
    const x = 0.03 / delta
    expect(x).toBeCloseTo(2.9108, 4)
    // Independent value: Joule-heat quadrature over Kelvin functions at 20 digits gives 1.7212819.
    expect(impedanceRatio(x)[0]).toBeCloseTo(1.7212819, 6)
    expect(impedanceRatio(x)[0].toFixed(3)).toBe('1.721')
    // R_ac itself: 6.09789 µΩ/m × 1.21615 × 1.72128 = 12.7649 µΩ/m against 11.4468 µΩ/m at 20 °C.
    // It prints as 12.76, not 12.77: the product of the rounded factors overshoots the last digit.
    const racHot = impedanceRatio(x)[0] / (Math.PI * 0.03 * 0.03 * hot)
    expect(racHot * 1e6).toBeCloseTo(12.76494, 4)
    expect(formatResistance(racHot)).toBe('12.76 µΩ/m')
    expect(formatResistance(impedanceRatio(0.03 / skinDepth(50, 5.8e7))[0] / (Math.PI * 0.03 * 0.03 * 5.8e7))).toBe('11.45 µΩ/m')
    expect(conductivityAt(5.8e7, 20)).toBe(5.8e7)
  })

  it('bounds the neglected displacement current at 10⁻¹² of the conduction current', () => {
    expect(EPSILON0).toBe(8.8541878128e-12)
    expect(displacementRatio(1e6, 5.8e7)).toBeCloseTo(9.5918e-13, 16)
    expect(displacementRatio(1e6, 6e6)).toBeLessThan(1e-11)
  })
})

describe('AC resistance from the exact Bessel solution', () => {
  it('pins R_ac/R_dc at a/δ = 1, 2 and 5 and the internal reactance beside it', () => {
    // 40-digit references for ζ = (ka/2) J₀(ka)/J₁(ka).
    const table: [number, number, number][] = [
      [0.1, 1.00000208332986, 0.00249999739583804],
      [0.5, 1.00130072855579, 0.0624593557604108],
      [1, 1.02049238885562, 0.247441998281503],
      [2, 1.26464290627321, 0.870482595604191],
      [3, 1.76813165250974, 1.46404562068812],
      [5, 2.76810760073429, 2.47672478807085],
      [10, 5.2593018575108, 4.98962752489386],
      [20, 10.2546791146604, 9.99507047612892],
      [100, 50.2509374374103, 49.9990530634885],
      [1000, 500.250093749938, 499.999906156188],
    ]
    for (const [x, r, l] of table) {
      const [re, im] = impedanceRatio(x)
      expect(Math.abs(re - r) / r).toBeLessThan(1e-10)
      expect(Math.abs(im - l) / l).toBeLessThan(1e-9)
    }
    expect(impedanceRatio(1)[0]).toBeCloseTo(1.0205, 4)
    expect(impedanceRatio(2)[0]).toBeCloseTo(1.2646, 4)
    expect(impedanceRatio(5)[0]).toBeCloseTo(2.7681, 4)
  })

  it('approaches 1 + x⁴/48 for thin wires and x/2 + 1/4 + 3/(32x) for thick ones', () => {
    for (const x of [0.05, 0.1, 0.3]) {
      // ζ = 1 − q/2 − q²/12 − q³/48 − … with q = −jx²/2, so the neglected terms are O(x⁸) and O(x⁶).
      expect(Math.abs(impedanceRatio(x)[0] - lowFrequencyResistance(x))).toBeLessThan(x ** 8)
      expect(impedanceRatio(x)[1]).toBeCloseTo((x * x) / 4 - x ** 6 / 384, 9)
    }
    for (const x of [10, 30, 100, 1000]) {
      expect(Math.abs(impedanceRatio(x)[0] - highFrequencyResistance(x))).toBeLessThan(0.1 / (x * x))
      expect(Math.abs(impedanceRatio(x)[0] - highFrequencyResistance(x, 2))).toBeLessThan(0.1 / x)
      expect(Math.abs(impedanceRatio(x)[1] - (x / 2 - 3 / (32 * x)))).toBeLessThan(0.1 / (x * x))
    }
    expect(highFrequencyResistance(5, 2)).toBe(2.75)
    expect(highFrequencyResistance(5)).toBeCloseTo(2.76875, 12)
    // The tube rule x²/(2x − 1) shares the first two terms of the large-x expansion.
    expect(tubeRuleResistance(5)).toBeCloseTo(25 / 9, 12)
    expect(Math.abs(tubeRuleResistance(5) / impedanceRatio(5)[0] - 1)).toBeLessThan(0.004)
    expect(Math.abs(tubeRuleResistance(2) / impedanceRatio(2)[0] - 1)).toBeCloseTo(0.0543, 3)
    for (const x of [20, 200]) {
      // x²/(2x − 1) = x/2 + 1/4 + 1/(8x) + 1/(16x²) + …
      expect(Math.abs(tubeRuleResistance(x) - (x / 2 + 0.25 + 1 / (8 * x)))).toBeLessThan(1 / (8 * x * x))
    }
  })

  it('agrees with Joule heating and stored magnetic energy integrated over the cross-section', () => {
    for (const x of [0.6, 2, 3.20996370614019, 7, 13.4674034835816]) {
      // Simpson's rule: at a/δ = 13.5 the integrand varies over 1/13.5 of the radius, so 1,200
      // panels leave a relative error near (13.5/1200)⁴/180 ≈ 10⁻¹⁰.
      const panels = 1200
      const density = (s: number) => densityRatio(x, s).ratio
      // i = ∫₀¹ J s ds, so I = 2πa² J_s i.
      const current = simpson(s => { const j = density(s); return [j[0] * s, j[1] * s] }, 0, 1, panels)
      const joule = simpson(s => { const j = density(s); return [(j[0] * j[0] + j[1] * j[1]) * s, 0] }, 0, 1, panels)[0]
      const i2 = current[0] * current[0] + current[1] * current[1]
      // Poynting: ½ R_ac |I|² = ∫ |J|²/(2σ) dA  ⇒  R_ac/R_dc = ∫|J|² s ds / (2 |i|²).
      expect(joule / (2 * i2)).toBeCloseTo(impedanceRatio(x)[0], 7)
      // The closed form for the enclosed current is the same integral.
      relClose(enclosedCurrent(x, 1), [2 * current[0], 2 * current[1]], 1e-8)
      relClose(enclosedCurrent(x, 1), cdiv([1, 0], impedanceRatio(x)), 1e-10)
      // Ampère: H(s) ∝ (1/s)∫₀ˢ J t dt = enclosed/(2s). ¼ L_i |I|² = ¼ μ ∫|H|² dA
      // ⇒ ωL_i/R_dc = x² ∫|h|² s ds / |i|² with h = enclosed/(2s) in the same units as i.
      const magnetic = simpson(s => {
        if (s === 0) return [0, 0]
        const e = enclosedCurrent(x, s)
        const h2 = (e[0] * e[0] + e[1] * e[1]) / (4 * s * s)
        return [h2 * s, 0]
      }, 0, 1, panels)[0]
      expect((x * x * magnetic) / i2).toBeCloseTo(impedanceRatio(x)[1], 6)
    }
  }, 60_000)

  it('recovers μ/8π for the low-frequency internal inductance', () => {
    const state = skinState({ logFreq: 1, radius: 0.5, material: 0 })
    expect(state.internalInductance).toBeCloseTo(5e-8, 14)
    expect(skinState({ logFreq: 1, radius: 0.5, material: 2 }).internalInductance / 5e-8).toBeCloseTo(100, 1)
  })

  it('inverts R_ac/R_dc for the thresholds quoted in the essay', () => {
    expect(ratioForResistance(1.01)).toBeCloseTo(0.834, 3)
    expect(ratioForResistance(1.1)).toBeCloseTo(1.511, 3)
    expect(ratioForResistance(2)).toBeCloseTo(3.4508, 4)
    // 1% extra resistance in copper at 50 Hz: diameter 2 × 0.834 × 9.3459 mm = 15.6 mm.
    expect(2 * ratioForResistance(1.01) * skinDepth(50, 5.8e7) * 1e3).toBeCloseTo(15.59, 2)
    // 10% extra at 28.2 mm diameter, and the resistance doubles at 64.5 mm.
    expect(2 * ratioForResistance(1.1) * skinDepth(50, 5.8e7) * 1e3).toBeCloseTo(28.24, 2)
    expect(2 * ratioForResistance(2) * skinDepth(50, 5.8e7) * 1e3).toBeCloseTo(64.5, 1)
  })
})

describe('current density profile', () => {
  it('is 1 at the surface and 1/J₀(ka) on the axis, with the Kelvin-function form in between', () => {
    for (const x of [0.5, 2, 3.5, 9]) {
      const surface = densityRatio(x, 1)
      expect(surface.magnitude).toBeCloseTo(1, 12)
      expect(surface.lag).toBeCloseTo(0, 12)
      const axis = densityRatio(x, 0)
      const k = kelvin(Math.SQRT2 * x)
      expect(axis.magnitude).toBeCloseTo(1 / Math.hypot(k.ber, k.bei), 10)
      for (const s of [0.25, 0.6, 0.9]) {
        const top = kelvin(Math.SQRT2 * x * s)
        const expected = cdiv([top.ber, top.bei], [k.ber, k.bei])
        relClose(densityRatio(x, s).ratio, expected, 1e-9)
      }
    }
  })

  it('solves J″ + J′/r − 2j J/δ² = 0 when integrated outward from the axis by Runge-Kutta', () => {
    // Independent method: integrate the ODE in y = r/δ from a series start, no Bessel functions.
    const rhs = (y: number, j: Complex, dj: Complex): Complex => [-dj[0] / y - 2 * j[1], -dj[1] / y + 2 * j[0]]
    for (const x of [1, 3.20996370614019, 6]) {
      const y0 = 1e-3
      // J = 1 + j y²/2 − y⁴/16 near the axis.
      let j: Complex = [1 - y0 ** 4 / 16, (y0 * y0) / 2]
      let dj: Complex = [-(y0 ** 3) / 4, y0]
      const steps = 20000
      const h = (x - y0) / steps
      let y = y0
      for (let n = 0; n < steps; n++) {
        const k1j = dj
        const k1d = rhs(y, j, dj)
        const j2: Complex = [j[0] + (h / 2) * k1j[0], j[1] + (h / 2) * k1j[1]]
        const d2: Complex = [dj[0] + (h / 2) * k1d[0], dj[1] + (h / 2) * k1d[1]]
        const k2d = rhs(y + h / 2, j2, d2)
        const j3: Complex = [j[0] + (h / 2) * d2[0], j[1] + (h / 2) * d2[1]]
        const d3: Complex = [dj[0] + (h / 2) * k2d[0], dj[1] + (h / 2) * k2d[1]]
        const k3d = rhs(y + h / 2, j3, d3)
        const j4: Complex = [j[0] + h * d3[0], j[1] + h * d3[1]]
        const d4: Complex = [dj[0] + h * k3d[0], dj[1] + h * k3d[1]]
        const k4d = rhs(y + h, j4, d4)
        j = [j[0] + (h / 6) * (k1j[0] + 2 * d2[0] + 2 * d3[0] + d4[0]), j[1] + (h / 6) * (k1j[1] + 2 * d2[1] + 2 * d3[1] + d4[1])]
        dj = [dj[0] + (h / 6) * (k1d[0] + 2 * k2d[0] + 2 * k3d[0] + k4d[0]), dj[1] + (h / 6) * (k1d[1] + 2 * k2d[1] + 2 * k3d[1] + k4d[1])]
        y += h
      }
      // The integration returns J(a)/J(0), the reciprocal of the model's axis ratio.
      relClose(cdiv([1, 0], j), densityRatio(x, 0).ratio, 1e-8)
    }
  })

  it('has a monotonic, continuous unwrapped phase that tends to y − π/8', () => {
    let previous = 0
    for (let i = 1; i <= 6000; i++) {
      const y = i * 0.01
      const phase = besselPhase(y)
      expect(phase).toBeGreaterThan(previous)
      expect(phase - previous).toBeLessThan(0.0115)
      previous = phase
    }
    // Dense numerical unwrapping at 20 digits (degrees).
    expect(besselPhase(1) * DEG).toBeCloseTo(27.9043819178, 8)
    expect(besselPhase(3) * DEG).toBeCloseTo(148.100404717, 8)
    expect(besselPhase(5) * DEG).toBeCloseTo(263.182218343, 8)
    expect(besselPhase(13.4674034835816) * DEG).toBeCloseTo(748.84923066, 6)
    expect(besselPhase(40) * DEG).toBeCloseTo(2269.24052225, 6)
    expect(besselPhase(0.01)).toBeCloseTo(0.01 ** 2 / 2, 9)
    for (const y of [20, 200, 2000]) expect(Math.abs(besselPhase(y) - (y - Math.PI / 8))).toBeLessThan(0.1 / y)
  })

  it('puts the axis in exact antiphase at a/δ = 3.554 and in quadrature at 2.014', () => {
    // First zeros of bei and ber: 5.02622395 and 2.84891782 (argument √2·a/δ).
    expect(kelvin(5.02622395195315).bei).toBeCloseTo(0, 9)
    expect(kelvin(2.84891782079514).ber).toBeCloseTo(0, 10)
    const anti = 5.02622395195315 / Math.SQRT2
    expect(anti).toBeCloseTo(3.5541, 4)
    expect(besselPhase(anti) * DEG).toBeCloseTo(180, 7)
    expect(densityRatio(anti, 0).magnitude).toBeCloseTo(0.15796, 5)
    const quad = 2.84891782079514 / Math.SQRT2
    expect(quad).toBeCloseTo(2.0145, 4)
    expect(besselPhase(quad) * DEG).toBeCloseTo(90, 7)
    expect(densityRatio(quad, 0).magnitude).toBeCloseTo(0.55574, 5)
    // A plane slab would put antiphase at depth πδ = 3.1416 δ; the cylinder's axis needs 0.41 δ more.
    expect(anti - Math.PI).toBeCloseTo(0.4125, 4)
  })

  it('matches the plane-slab law e^{−d/δ}·e^{−jd/δ} just below the surface of a thick conductor', () => {
    const x = 400
    for (const d of [0.5, 1, Math.PI, 5]) {
      const s = 1 - d / x
      const sample = densityRatio(x, s)
      // A converging cylindrical wave gains √(a/r) on the plane-slab amplitude; the phase is unchanged.
      expect(sample.magnitude / (Math.exp(-d) / Math.sqrt(s))).toBeCloseTo(1, 4)
      expect(sample.lag).toBeCloseTo(d, 3)
    }
    // At depth πδ the current is in antiphase with the surface and down to e^{−π} = 4.3%.
    const atPi = densityRatio(x, 1 - Math.PI / x)
    expect(atPi.lag * DEG).toBeCloseTo(180, 0)
    expect(Math.exp(-Math.PI)).toBeCloseTo(0.0432, 4)
    expect(atPi.magnitude).toBeCloseTo(0.0432, 3)
  })

  it('keeps the centre value through its logarithm where the ratio underflows', () => {
    expect(centreLog10(13.4674034835816)).toBeCloseTo(-4.81184188454979, 9)
    expect(centreLog10(907.914841589773)).toBeCloseTo(-392.349065646059, 6)
    expect(densityRatio(907.914841589773, 0).magnitude).toBe(0)
    expect(10 ** centreLog10(3)).toBeCloseTo(densityRatio(3, 0).magnitude, 12)
  })

  it('finds the radius where the lag reaches a quarter cycle, or none in a thin wire', () => {
    expect(radiusOfLag(1, Math.PI / 2)).toBeNull()
    expect(radiusOfLag(2, Math.PI / 2)).toBeNull()
    const x = 3.20996370614019
    const s = radiusOfLag(x, Math.PI / 2)!
    expect(s).toBeCloseTo(0.528728431196, 9)
    expect(densityRatio(x, s).lag * DEG).toBeCloseTo(90, 7)
    expect(densityRatio(x, s).ratio[0]).toBeCloseTo(0, 9)
    // Deep in a thick conductor the quarter-cycle depth is (π/2)δ.
    expect(400 * (1 - radiusOfLag(400, Math.PI / 2)!)).toBeCloseTo(Math.PI / 2, 2)
  })

  it('samples the radius uniformly and adds a cluster inside the skin of a thick conductor', () => {
    const thin = radialGrid(2)
    expect(thin).toHaveLength(33)
    expect(thin[0]).toBe(0)
    expect(thin[thin.length - 1]).toBe(1)
    const thick = radialGrid(900)
    expect(thick.length).toBeGreaterThan(60)
    expect(thick.filter(s => s > 1 - 8.01 / 900 && s < 1).length).toBeGreaterThanOrEqual(40)
    for (let i = 1; i < thick.length; i++) expect(thick[i]).toBeGreaterThan(thick[i - 1])
  })
})

describe('worked examples quoted in the essay, the Lab guide and the readouts', () => {
  it('maps the controls to physical inputs', () => {
    const bar = paramsToPhysical(BAR)
    expect(bar.frequency).toBeCloseTo(50, 10)
    expect(bar.radius).toBeCloseTo(0.03, 15)
    expect(bar.material.name).toBe('Copper')
    expect(paramsToPhysical({ logFreq: 6, radius: 0.5, material: 2.2 }).material.name).toBe('Steel')
    expect(paramsToPhysical({ logFreq: 6, radius: 0.5, material: 9 }).material.name).toBe('Steel')
  })

  it('60 mm solid copper bar at 50 Hz (default): the axis runs against the surface', () => {
    const state = skinState(BAR, 0)
    expect(state.delta * 1e3).toBeCloseTo(9.3459, 4)
    expect(state.ratio).toBeCloseTo(3.2099637, 6)
    expect(state.resistanceRatio).toBeCloseTo(1.8771797, 6)
    expect(state.reactanceRatio).toBeCloseTo(1.5726303, 6)
    expect(state.crowding).toBeCloseTo(2.4488711, 6)
    expect(state.netLagDeg).toBeCloseTo(39.955004, 5)
    expect(state.rdc * 1e6).toBeCloseTo(6.0978905, 6)
    expect(state.rac * 1e6).toBeCloseTo(11.4468363, 6)
    expect(state.centreMagnitude).toBeCloseTo(0.2115116, 6)
    expect(state.centreLagDeg).toBeCloseTo(160.196969, 5)
    expect(state.surfaceNow).toBe(1)
    expect(state.centreNow).toBeCloseTo(-0.1990034, 6)
    expect(state.meanNow).toBeCloseTo(0.3130214, 6)
    // Plane-slab estimate e^{−3.21} = 0.0404; the cylinder's axis carries 5.24 times that.
    expect(10 ** state.slabCentreLog10).toBeCloseTo(0.04036, 4)
    expect(state.focusing).toBeCloseTo(5.2408730, 5)
    // Flow reverses inside r = 0.5287 a = 15.86 mm, 14.14 mm (1.513 δ) below the surface.
    expect(state.reversalRadius).toBeCloseTo(0.5287284, 6)
    expect(state.reversalRadius! * 30).toBeCloseTo(15.861853, 4)
    expect(state.reversalDepthInDelta).toBeCloseTo(1.5127646, 6)
    expect(state.reversalDepthInDelta! * state.delta * 1e3).toBeCloseTo(14.138147, 4)
    expect(state.reversalRadius! ** 2).toBeCloseTo(0.2796, 4)
    // That core carries −0.0321 J_s πa² against a net +0.3130: 10.3% of the net, backwards.
    const back = enclosedCurrent(state.ratio, state.reversalRadius!)[0]
    expect(back).toBeCloseTo(-0.0320872, 6)
    expect(back / state.meanNow).toBeCloseTo(-0.1025082, 6)
    // The tube rule is 1.3% high here.
    expect(tubeRuleResistance(state.ratio) / state.resistanceRatio - 1).toBeCloseTo(0.0128, 3)
  })

  it('follows the default bar through a cycle', () => {
    const quarter = skinState(BAR, 0.25)
    expect(quarter.omegaTDeg).toBe(90)
    expect(quarter.surfaceNow).toBeCloseTo(0, 12)
    // The axis lags by 160.197°: at ωt = 90° it is at 0.2115116·sin(160.197°) = +0.0716575.
    expect(quarter.centreNow).toBeCloseTo(0.0716575, 6)
    expect(quarter.centreNow).toBeCloseTo(Math.sqrt(0.2115116 ** 2 - 0.1990034 ** 2), 5)
    expect(quarter.meanNow).toBeCloseTo(Math.sin(quarter.netLag) / quarter.crowding, 12)
    expect(quarter.meanNow).toBeCloseTo(0.262238, 5)
    const half = skinState(BAR, 0.5)
    expect(half.surfaceNow).toBeCloseTo(-1, 12)
    expect(half.centreNow).toBeCloseTo(0.1990034, 6)
    // Net current is zero when ωt = 90° + arg ζ = 129.955°, yet the surface density is then −0.642.
    expect(90 + quarter.netLagDeg).toBeCloseTo(129.955, 3)
    // The axis lags by 160.197° of a 20 ms cycle: 8.90 ms.
    expect((quarter.centreLagDeg / 360) * (1000 / quarter.frequency)).toBeCloseTo(8.9, 2)
    const zeroFraction = (90 + quarter.netLagDeg) / 360
    const zero = skinState(BAR, zeroFraction)
    expect(zero.meanNow).toBeCloseTo(0, 12)
    expect(zero.surfaceNow).toBeCloseTo(-0.6422, 4)
    // Profile samples reproduce the instantaneous values at both ends.
    const first = half.profile[0]
    const last = half.profile[half.profile.length - 1]
    expect(first.s).toBe(0)
    expect(last.s).toBe(1)
    expect(instantaneous(first, half.omegaT)).toBeCloseTo(half.centreNow, 12)
    expect(instantaneous(last, half.omegaT)).toBeCloseTo(half.surfaceNow, 12)
  })

  it('2.5 mm² house wire at 50 Hz: 1.7 parts per million', () => {
    const state = skinState(HOUSE)
    expect(Math.PI * 0.89 * 0.89).toBeCloseTo(2.488, 3)
    expect(state.ratio).toBeCloseTo(0.0952289, 6)
    expect((state.resistanceRatio - 1) * 1e6).toBeCloseTo(1.7133, 3)
    expect(state.resistanceRatio).toBeCloseTo(lowFrequencyResistance(state.ratio), 10)
    expect(state.centreMagnitude).toBeCloseTo(0.9999949, 7)
    expect(state.centreLagDeg).toBeCloseTo(0.2598, 4)
    expect(state.rdc * 1e3).toBeCloseTo(6.92855, 5)
    expect(state.reversalRadius).toBeNull()
    expect(state.centreNow).toBeCloseTo(0.9999846, 7)
  })

  it('the same wire at 1 MHz: resistance up 6.99 times, axis 10⁻⁴·⁸ of the surface', () => {
    const state = skinState(HOUSE_RF)
    expect(state.delta * 1e6).toBeCloseTo(66.0855, 3)
    expect(state.ratio).toBeCloseTo(13.4674035, 6)
    expect(state.resistanceRatio).toBeCloseTo(6.9906343, 6)
    expect(state.rac * 1e3).toBeCloseTo(48.43493, 4)
    expect(state.centreMagnitude).toBeCloseTo(1.5422618e-5, 11)
    expect(state.centreLagDeg).toBeCloseTo(748.84923, 4)
    expect(state.netLagDeg).toBeCloseTo(43.895578, 5)
    expect(highFrequencyResistance(state.ratio, 2)).toBeCloseTo(6.9837, 4)
    expect(tubeRuleResistance(state.ratio)).toBeCloseTo(6.9933, 4)
    expect(state.reversalDepthInDelta).toBeCloseTo(Math.PI / 2, 1)
  })

  it('20 mm steel rod at 50 Hz: as many skin depths as the 60 mm copper bar', () => {
    const state = skinState(STEEL)
    expect(state.delta * 1e3).toBeCloseTo(2.9058, 4)
    expect(state.ratio).toBeCloseTo(3.4414423, 6)
    expect(state.resistanceRatio).toBeCloseTo(1.9952875, 6)
    expect(state.centreMagnitude).toBeCloseTo(0.1738855, 6)
    expect(state.centreLagDeg).toBeCloseTo(173.518849, 5)
    expect(state.rdc * 1e6).toBeCloseTo(530.51648, 4)
    expect(state.rac * 1e6).toBeCloseTo(1058.5329, 3)
  })

  it('stays finite at every corner of the control ranges', () => {
    for (const logFreq of [1, 6]) {
      for (const radius of [0.5, 60]) {
        for (const material of [0, 1, 2]) {
          for (const fraction of [0, 0.3, 1]) {
            const state = skinState({ logFreq, radius, material }, fraction)
            for (const value of [
              state.delta, state.ratio, state.resistanceRatio, state.reactanceRatio, state.crowding, state.netLag,
              state.rdc, state.rac, state.internalInductance, state.centreMagnitude, state.centreLog10, state.centreLag,
              state.focusing, state.surfaceNow, state.centreNow, state.meanNow,
            ]) expect(Number.isFinite(value)).toBe(true)
            expect(state.resistanceRatio).toBeGreaterThanOrEqual(1)
            for (const sample of state.profile) {
              expect(Number.isFinite(sample.magnitude)).toBe(true)
              expect(Number.isFinite(sample.lag)).toBe(true)
              expect(sample.magnitude).toBeLessThanOrEqual(1 + 1e-12)
            }
          }
        }
      }
    }
    // Extremes of a/δ across the controls.
    expect(skinState({ logFreq: 1, radius: 0.5, material: 1 }).ratio).toBeCloseTo(0.01869, 4)
    expect(skinState({ logFreq: 6, radius: 60, material: 2 }).ratio).toBeCloseTo(2920.16, 1)
    expect(skinState({ logFreq: 6, radius: 60, material: 2 }).resistanceRatio).toBeCloseTo(1460.33, 1)
  })
})

describe('shared number formatting', () => {
  it('prints every quantity with its unit and a sensible number of digits', () => {
    expect(formatFrequency(10 ** Math.log10(50))).toBe('50 Hz')
    expect(formatFrequency(1500)).toBe('1.5 kHz')
    expect(formatFrequency(1e6)).toBe('1 MHz')
    expect(formatLength(9.3459e-3)).toBe('9.35 mm')
    expect(formatLength(66.0855e-6)).toBe('66.1 µm')
    expect(formatRadius(0.03)).toBe('30 mm')
    expect(formatRadius(0.89e-3)).toBe('0.89 mm')
    expect(formatRatio(0.0952289)).toBe('0.0952')
    expect(formatRatio(3.2099637)).toBe('3.21')
    expect(formatRatio(13.4674)).toBe('13.47')
    expect(formatRatio(907.9)).toBe('908')
    expect(formatResistanceRatio(1.0000017133)).toBe('1.0000017')
    expect(formatResistanceRatio(1.8771797)).toBe('1.877')
    expect(formatResistanceRatio(454.2075)).toBe('454.2')
    expect(formatResistance(11.4468e-6)).toBe('11.45 µΩ/m')
    expect(formatResistance(48.43493e-3)).toBe('48.43 mΩ/m')
    expect(formatResistance(2.5)).toBe('2.500 Ω/m')
    expect(formatMagnitude(Math.log10(0.2115116))).toBe('0.212')
    expect(formatMagnitude(-4.81184188454979)).toBe('1.54 × 10⁻⁵')
    expect(formatMagnitude(-392.349065646059)).toBe('4.48 × 10⁻³⁹³')
    expect(formatMagnitude(-5.0000001)).toBe('1.00 × 10⁻⁵')
    expect(formatLag(160.196969)).toBe('160.2°')
    expect(formatLag(51997.19)).toBe('144.4 cycles')
    expect(formatSigned(-0.1990034, 3)).toBe('−0.199')
    expect(formatSigned(0.3130214, 3)).toBe('+0.313')
    expect(formatSigned(-0.0000004, 3)).toBe('+0.000')
  })
})
