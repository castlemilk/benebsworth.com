import { describe, expect, it } from 'vitest'
import {
  APEX_HZ, BASE_HZ, COIL_APEX_RADIUS_MM, COIL_BASE_RADIUS_MM, COIL_RISE_MM, COIL_TURNS, CORNER_HZ, DAMPING_RATIO,
  DUCT_HEIGHT_M, FLUID_DENSITY, GREENWOOD_A_HZ, GREENWOOD_K, GREENWOOD_SLOPE, GRID_INTERVALS, GRID_STEP_MM,
  MEMBRANE_LENGTH_MM, OCTAVE_TICK_SEMITONES, SURFACE_MASS, WAVE_K0,
  coilArcLengthMm, coilPoint, crestFraction, displacementAt, distanceFromApexMm, distanceFromBaseMm,
  frequencyAtDistanceMm, frequencyAtInsertionDepth, frequencyOfSemitone, hertzPerMm, longWaveSpeedAt,
  membraneWidthMm, mmPerOctaveAt, mmPerOctaveLimit, noteName, octaveSpanMm, placeFrequency, placeOfFrequency,
  resonanceHz, separationMm, snapshotAt, solveTravellingWave, stiffnessAt, travellingWave, waveNumber,
  waveNumberSquared,
} from './cochlear-tonotopy'

const TAU = 2 * Math.PI
type Complex = [number, number]
const mul = (a: Complex, b: Complex): Complex => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]]

/** Invert the map by bisection, without the closed-form logarithm. */
function placeByBisection(f: number): number {
  let lo = 0
  let hi = 1
  for (let i = 0; i < 80; i++) {
    const mid = 0.5 * (lo + hi)
    if (placeFrequency(mid) < f) lo = mid
    else hi = mid
  }
  return 0.5 * (lo + hi)
}

describe('Greenwood place-frequency map', () => {
  it('uses the 1990 human constants and spans 19.85 Hz at the apex to 20.68 kHz at the base', () => {
    expect(GREENWOOD_A_HZ).toBe(165.4)
    expect(GREENWOOD_SLOPE).toBe(2.1)
    expect(GREENWOOD_K).toBe(0.88)
    expect(MEMBRANE_LENGTH_MM).toBe(35)
    // f(0) = A (1 − k) exactly.
    expect(APEX_HZ).toBeCloseTo(165.4 * 0.12, 12)
    expect(APEX_HZ).toBeCloseTo(19.848, 3)
    // f(1) = A (10^2.1 − k).
    expect(BASE_HZ).toBeCloseTo(165.4 * (125.892541179 - 0.88), 6)
    expect(BASE_HZ).toBeCloseTo(20677.07, 2)
    expect(BASE_HZ / APEX_HZ).toBeCloseTo(1041.77, 2)
    expect(Math.log2(BASE_HZ / APEX_HZ)).toBeCloseTo(10.02, 2)
    expect(CORNER_HZ).toBeCloseTo(145.552, 3)
  })

  it('inverts exactly, and the closed-form inverse agrees with bisection', () => {
    for (const x of [0, 0.05, 0.2614, 0.4, 0.5, 0.9, 1]) expect(placeOfFrequency(placeFrequency(x))).toBeCloseTo(x, 12)
    for (const f of [20, 27.5, 110, 440, 1000, 4186, 16000, 20000]) {
      expect(placeFrequency(placeOfFrequency(f))).toBeCloseTo(f, 8)
      expect(placeByBisection(f)).toBeCloseTo(placeOfFrequency(f), 12)
      expect(distanceFromBaseMm(f) + distanceFromApexMm(f)).toBeCloseTo(35, 12)
      expect(frequencyAtDistanceMm(distanceFromBaseMm(f))).toBeCloseTo(f, 8)
    }
    // The map is monotonic: higher frequencies sit nearer the base.
    for (let n = -48; n < 63; n++) {
      expect(distanceFromBaseMm(frequencyOfSemitone(n + 1))).toBeLessThan(distanceFromBaseMm(frequencyOfSemitone(n)))
    }
  })

  it('pins the places the essay quotes', () => {
    // 440 Hz: x = log10(440/165.4 + 0.88) / 2.1.
    expect(placeOfFrequency(440)).toBeCloseTo(0.26144, 5)
    expect(placeByBisection(440)).toBeCloseTo(0.26144, 5)
    expect(distanceFromApexMm(440)).toBeCloseTo(9.15, 2)
    expect(distanceFromBaseMm(440)).toBeCloseTo(25.85, 2)
    // 1 kHz.
    expect(placeOfFrequency(1000)).toBeCloseTo(0.40023, 5)
    expect(placeByBisection(1000)).toBeCloseTo(0.40023, 5)
    expect(distanceFromApexMm(1000)).toBeCloseTo(14.01, 2)
    expect(distanceFromBaseMm(1000)).toBeCloseTo(20.99, 2)
    // The octave above concert A, and the gap between the two.
    expect(distanceFromBaseMm(880)).toBeCloseTo(21.79, 2)
    expect(separationMm(440, 880)).toBeCloseTo(4.06, 2)
    expect(separationMm(440, 880)).toBeCloseTo(distanceFromBaseMm(440) - distanceFromBaseMm(880), 12)
    // The middle of the membrane.
    expect(placeFrequency(0.5)).toBeCloseTo(1710.3, 1)
    // The 88 piano keys, A0 (27.5 Hz) to C8 (4186 Hz).
    const c8 = frequencyOfSemitone(39)
    expect(distanceFromBaseMm(27.5)).toBeCloseTo(34.67, 2)
    expect(distanceFromApexMm(27.5)).toBeCloseTo(0.33, 2)
    expect(distanceFromBaseMm(c8)).toBeCloseTo(11.36, 2)
    expect(separationMm(27.5, c8)).toBeCloseTo(23.31, 2)
    expect(separationMm(27.5, c8) / MEMBRANE_LENGTH_MM).toBeCloseTo(0.666, 3)
  })

  it('gives 5.02 mm per octave where the map is exponential, and less toward the apex', () => {
    expect(mmPerOctaveLimit()).toBeCloseTo((35 * Math.log10(2)) / 2.1, 14)
    expect(mmPerOctaveLimit()).toBeCloseTo(5.0172, 4)
    // The local scale is the derivative L·dx/d(log2 f): check it by central differences.
    for (const f of [27.5, 110, 440, 1000, 4186, 12000]) {
      const eps = 1e-5
      const numeric = (distanceFromApexMm(f * 2 ** eps) - distanceFromApexMm(f * 2 ** -eps)) / (2 * eps)
      expect(mmPerOctaveAt(f)).toBeCloseTo(numeric, 6)
      expect(mmPerOctaveAt(f)).toBeLessThan(mmPerOctaveLimit())
    }
    // Exactly half the limit at the corner frequency A·k = 145.55 Hz.
    expect(mmPerOctaveAt(CORNER_HZ)).toBeCloseTo(mmPerOctaveLimit() / 2, 12)
    expect(mmPerOctaveAt(CORNER_HZ)).toBeCloseTo(2.51, 2)
    expect(mmPerOctaveAt(27.5)).toBeCloseTo(0.8, 2)
    expect(mmPerOctaveAt(440)).toBeCloseTo(3.77, 2)
    expect(mmPerOctaveAt(1000)).toBeCloseTo(4.38, 2)
    expect(mmPerOctaveAt(4186.009)).toBeCloseTo(4.85, 2)

    // A whole octave is the integral of the local scale over one unit of log2 f (Simpson's rule).
    for (const f of [20, 27.5, 440, 10000]) {
      const n = 200
      let sum = 0
      for (let i = 0; i <= n; i++) {
        const weight = i === 0 || i === n ? 1 : i % 2 ? 4 : 2
        sum += weight * mmPerOctaveAt(f * 2 ** (i / n))
      }
      expect(octaveSpanMm(f)).toBeCloseTo(sum / (3 * n), 9)
    }
    expect(octaveSpanMm(20)).toBeCloseTo(0.83, 2)
    expect(octaveSpanMm(27.5)).toBeCloseTo(1.07, 2)
    expect(octaveSpanMm(440)).toBeCloseTo(4.06, 2)
    expect(octaveSpanMm(10000)).toBeCloseTo(4.97, 2)
    expect(octaveSpanMm(10000) / octaveSpanMm(20)).toBeCloseTo(6.01, 2)
    // The piano's top octave, C7 to C8, and the octave ticks nearest the base and the apex.
    expect(octaveSpanMm(frequencyOfSemitone(27))).toBeCloseTo(4.78, 2)
    expect(octaveSpanMm(frequencyOfSemitone(48))).toBeCloseTo(4.94, 2)
    expect(octaveSpanMm(frequencyOfSemitone(-48))).toBeCloseTo(1.07, 2)
    // Octave spans grow monotonically toward the limit and never reach it.
    let previous = 0
    for (let f = 20; f <= 10000; f *= 2) {
      expect(octaveSpanMm(f)).toBeGreaterThan(previous)
      expect(octaveSpanMm(f)).toBeLessThan(mmPerOctaveLimit())
      previous = octaveSpanMm(f)
    }
    expect(octaveSpanMm(1e12)).toBeCloseTo(mmPerOctaveLimit(), 8)
    // One semitone at high frequency is a twelfth of the limit.
    expect(mmPerOctaveLimit() / 12).toBeCloseTo(0.418, 3)
  })

  it('spans (f + A·k) a ln10 / L hertz per millimetre', () => {
    for (const f of [27.5, 440, 1000, 8000]) {
      const d = distanceFromBaseMm(f)
      const eps = 1e-5
      const numeric = (frequencyAtDistanceMm(d - eps) - frequencyAtDistanceMm(d + eps)) / (2 * eps)
      expect(hertzPerMm(f)).toBeCloseTo(numeric, 4)
    }
    expect((GREENWOOD_SLOPE * Math.LN10) / MEMBRANE_LENGTH_MM).toBeCloseTo(0.138155, 6)
    expect(hertzPerMm(440)).toBeCloseTo(80.9, 1)
    expect(hertzPerMm(1000)).toBeCloseTo(158.3, 1)
    // A 3 Hz step at 1 kHz moves the place by 18.9 µm.
    expect(separationMm(1000, 1003) * 1000).toBeCloseTo(18.9, 1)
    // 35 mm shared among roughly 3,500 inner hair cells is 10 µm each.
    expect((MEMBRANE_LENGTH_MM * 1000) / 3500).toBeCloseTo(10, 12)
  })

  it('places a contact 20 mm from the base at 1,168 Hz, and lower on a shorter duct', () => {
    // x = 15/35 from the apex, so f = A (10^0.9 − k).
    expect(frequencyAtInsertionDepth(20)).toBeCloseTo(165.4 * (10 ** 0.9 - 0.88), 9)
    expect(frequencyAtInsertionDepth(20)).toBeCloseTo(1168.3, 1)
    expect(distanceFromBaseMm(frequencyAtInsertionDepth(20))).toBeCloseTo(20, 10)
    // The same depth on a 31.5 mm membrane, if the map scales with length.
    expect(frequencyAtInsertionDepth(20, 31.5)).toBeCloseTo(820.9, 1)
    // D6 is the nearest equal-tempered note: 1174.7 Hz, 19.96 mm from the base.
    expect(frequencyOfSemitone(17)).toBeCloseTo(1174.66, 2)
    expect(distanceFromBaseMm(frequencyOfSemitone(17))).toBeCloseTo(19.965, 3)
    expect(separationMm(frequencyOfSemitone(17), frequencyOfSemitone(18))).toBeCloseTo(0.373, 3)
  })
})

describe('pitch helpers', () => {
  it('counts equal-tempered semitones from A4 = 440 Hz and names them', () => {
    expect(frequencyOfSemitone(0)).toBe(440)
    expect(frequencyOfSemitone(12)).toBeCloseTo(880, 10)
    expect(frequencyOfSemitone(-48)).toBeCloseTo(27.5, 10)
    expect(frequencyOfSemitone(39)).toBeCloseTo(4186.009, 3)
    expect(frequencyOfSemitone(63)).toBeCloseTo(16744.036, 3)
    expect(noteName(0)).toBe('A4')
    expect(noteName(-48)).toBe('A0')
    expect(noteName(-9)).toBe('C4')
    expect(noteName(3)).toBe('C5')
    expect(noteName(17)).toBe('D6')
    // The Queen of the Night's top F, below the 1,710 Hz midpoint of the membrane.
    expect(noteName(20)).toBe('F6')
    expect(frequencyOfSemitone(20)).toBeCloseTo(1396.9, 1)
    expect(frequencyOfSemitone(20)).toBeLessThan(placeFrequency(0.5))
    expect(noteName(18)).toBe('D♯6')
    expect(noteName(39)).toBe('C8')
    expect(noteName(63)).toBe('C10')
    expect(OCTAVE_TICK_SEMITONES.map(noteName)).toEqual(['A0', 'A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7', 'A8', 'A9'])
    // Every tick, and every tone the controls can reach, lies on the map.
    for (const n of [...OCTAVE_TICK_SEMITONES, -48, 63]) {
      expect(frequencyOfSemitone(n)).toBeGreaterThan(APEX_HZ)
      expect(frequencyOfSemitone(n)).toBeLessThan(BASE_HZ)
    }
  })
})

describe('passive long-wave model: dispersion', () => {
  it('has K0 = √(2ρ/hm) = 2000 rad/m and a resonance set by the Greenwood map', () => {
    expect(WAVE_K0).toBeCloseTo(Math.sqrt((2 * FLUID_DENSITY) / (DUCT_HEIGHT_M * SURFACE_MASS)), 12)
    expect(WAVE_K0).toBeCloseTo(2000, 9)
    expect(DAMPING_RATIO).toBe(0.2)
    for (const d of [0, 10, 25.85, 35]) expect(resonanceHz(d)).toBeCloseTo(frequencyAtDistanceMm(d), 12)
    expect(resonanceHz(distanceFromBaseMm(440))).toBeCloseTo(440, 9)
    // Constant mass makes stiffness scale as resonance squared: a factor of 1.09 million end to end.
    expect(stiffnessAt(0) / stiffnessAt(35)).toBeCloseTo((BASE_HZ / APEX_HZ) ** 2, 4)
    expect(stiffnessAt(0) / stiffnessAt(35) / 1e6).toBeCloseTo(1.085, 3)
    expect(stiffnessAt(0) / 1e9).toBeCloseTo(8.44, 2) // N/m³
    expect(stiffnessAt(35)).toBeCloseTo(7776, 0)
  })

  it('reduces to a slow non-dispersive wave far below resonance and stops propagating beyond it', () => {
    // ω ≪ ω_r: k → K0 ω/ω_r, so the phase speed is ω_r/K0 whatever the frequency.
    for (const d of [2, 10, 20]) {
      const f = resonanceHz(d) / 200
      const [kr, ki] = waveNumber(f, d)
      // The first correction is of relative size (ω/ω_r)²/2 = 1.25e-5.
      expect((TAU * f) / kr / longWaveSpeedAt(d)).toBeCloseTo(1, 4)
      expect(Math.abs(ki) / kr).toBeLessThan(1e-3)
    }
    expect(longWaveSpeedAt(0)).toBeCloseTo(64.96, 2)
    expect(longWaveSpeedAt(35)).toBeCloseTo(0.0624, 4)
    expect(longWaveSpeedAt(distanceFromBaseMm(440))).toBeCloseTo(1.382, 3)
    // Im k² ≤ 0 everywhere, so the forward wave only ever loses energy.
    for (const f of [27.5, 440, 4186]) {
      for (let d = 0; d <= 35; d += 0.5) {
        const [, im] = waveNumberSquared(f, d)
        expect(im).toBeLessThanOrEqual(0)
        const [kr, ki] = waveNumber(f, d)
        expect(kr).toBeGreaterThanOrEqual(0)
        expect(ki).toBeLessThanOrEqual(0)
        const squared = mul([kr, ki], [kr, ki])
        expect(squared[0]).toBeCloseTo(waveNumberSquared(f, d)[0], 4)
        expect(squared[1]).toBeCloseTo(im, 4)
      }
    }
    // At the resonant place k² is purely imaginary, K0²/(iδ): |k| = K0/√δ.
    const atPlace = waveNumberSquared(440, distanceFromBaseMm(440))
    expect(Math.abs(atPlace[0])).toBeLessThan(1e-3)
    expect(atPlace[1]).toBeCloseTo(-(WAVE_K0 ** 2) / DAMPING_RATIO, 3)
    // Past it the real part is negative: the wave is evanescent.
    expect(waveNumberSquared(440, distanceFromBaseMm(440) + 2)[0]).toBeLessThan(0)
    const beyond = waveNumber(440, distanceFromBaseMm(440) + 4)
    expect(Math.abs(beyond[1])).toBeGreaterThan(5 * beyond[0])
  })
})

/** Independent solve: integrate P'' = −k² P backwards from the apex with RK4, then scale to P(0) = 1. */
function shootFromApex(f: number, intervals: number): Complex[] {
  const stepMm = MEMBRANE_LENGTH_MM / intervals
  const h = -stepMm * 1e-3
  const force = (d: number, y: Complex): Complex => {
    const product = mul(waveNumberSquared(f, d), y)
    return [-product[0], -product[1]]
  }
  const add = (a: Complex, b: Complex, s: number): Complex => [a[0] + s * b[0], a[1] + s * b[1]]
  let y: Complex = [0, 0]
  let v: Complex = [1, 0]
  const values: Complex[] = new Array(intervals + 1)
  values[intervals] = [0, 0]
  for (let i = intervals; i > 0; i--) {
    const d = i * stepMm
    const k1v = force(d, y)
    const y2 = add(y, v, h / 2)
    const v2 = add(v, k1v, h / 2)
    const k2v = force(d - stepMm / 2, y2)
    const y3 = add(y, v2, h / 2)
    const v3 = add(v, k2v, h / 2)
    const k3v = force(d - stepMm / 2, y3)
    const y4 = add(y, v3, h)
    const v4 = add(v, k3v, h)
    const k4v = force(d - stepMm, y4)
    y = [y[0] + (h / 6) * (v[0] + 2 * v2[0] + 2 * v3[0] + v4[0]), y[1] + (h / 6) * (v[1] + 2 * v2[1] + 2 * v3[1] + v4[1])]
    v = [v[0] + (h / 6) * (k1v[0] + 2 * k2v[0] + 2 * k3v[0] + k4v[0]), v[1] + (h / 6) * (k1v[1] + 2 * k2v[1] + 2 * k3v[1] + k4v[1])]
    values[i - 1] = y
  }
  const [a, b] = values[0]
  const norm = a * a + b * b
  return values.map(([re, im]): Complex => [(re * a + im * b) / norm, (im * a - re * b) / norm])
}

describe('passive long-wave model: numerical solution', () => {
  it('satisfies the boundary conditions and the difference equation', () => {
    expect(GRID_INTERVALS).toBe(2800)
    expect(GRID_STEP_MM).toBe(0.0125)
    for (const f of [27.5, 440, 4186.009, 16744.036]) {
      const wave = solveTravellingWave(f)
      const n = GRID_INTERVALS
      expect(wave.pressureRe.length).toBe(n + 1)
      expect(wave.pressureRe[0]).toBe(1)
      expect(wave.pressureIm[0]).toBe(0)
      expect(wave.pressureRe[n]).toBe(0)
      expect(wave.pressureIm[n]).toBe(0)
      const dx = wave.stepMm * 1e-3
      let worst = 0
      for (let i = 1; i < n; i++) {
        const k2 = waveNumberSquared(f, i * wave.stepMm)
        const p: Complex = [wave.pressureRe[i], wave.pressureIm[i]]
        const term = mul([k2[0] * dx * dx - 2, k2[1] * dx * dx], p)
        const re = wave.pressureRe[i - 1] + wave.pressureRe[i + 1] + term[0]
        const im = wave.pressureIm[i - 1] + wave.pressureIm[i + 1] + term[1]
        worst = Math.max(worst, Math.hypot(re, im))
      }
      expect(worst).toBeLessThan(1e-10)
    }
  })

  it('conserves power: what enters at the base is what the damping absorbs', () => {
    for (const f of [27.5, 110, 440, 1000, 4186.009, 16744.036]) {
      const wave = travellingWave(f)
      expect(wave.powerIn).toBeGreaterThan(0)
      expect(wave.powerAbsorbed).toBeGreaterThan(0)
      expect(Math.abs(wave.powerIn / wave.powerAbsorbed - 1)).toBeLessThan(1e-9)
    }
    // Nearly all of it is gone before the wave reaches its resonant place.
    expect(travellingWave(440).absorbedBeforePlace).toBeCloseTo(0.996, 3)
    expect(travellingWave(4186.009).absorbedBeforePlace).toBeGreaterThan(0.99)
  })

  it('converges at second order, and agrees with RK4 shooting from the apex', () => {
    for (const f of [55, 440, 4186.009]) {
      const n = GRID_INTERVALS
      const coarse = solveTravellingWave(f, n)
      const fine = solveTravellingWave(f, 2 * n)
      const finer = solveTravellingWave(f, 4 * n)
      const shot = shootFromApex(f, n)
      let step1 = 0
      let step2 = 0
      let againstShot = 0
      for (let i = 0; i <= n; i++) {
        step1 = Math.max(step1, Math.hypot(coarse.pressureRe[i] - fine.pressureRe[2 * i], coarse.pressureIm[i] - fine.pressureIm[2 * i]))
        step2 = Math.max(step2, Math.hypot(fine.pressureRe[2 * i] - finer.pressureRe[4 * i], fine.pressureIm[2 * i] - finer.pressureIm[4 * i]))
        againstShot = Math.max(againstShot, Math.hypot(coarse.pressureRe[i] - shot[i][0], coarse.pressureIm[i] - shot[i][1]))
      }
      // Halving the step divides the error by four.
      expect(step1 / step2).toBeGreaterThan(3.9)
      expect(step1 / step2).toBeLessThan(4.1)
      // |P| ≤ 1, so these are absolute errors on a unit-sized field.
      expect(step1).toBeLessThan(5e-5)
      expect(againstShot).toBeLessThan(5e-5)
      // The quoted summary numbers are stable to the digits shown.
      expect(coarse.crestMm).toBeCloseTo(finer.crestMm, 3)
      expect(coarse.halfWidthMm).toBeCloseTo(finer.halfWidthMm, 3)
      expect(coarse.cutoffBeyondPlaceMm).toBeCloseTo(finer.cutoffBeyondPlaceMm, 3)
      expect(coarse.lagCycles).toBeCloseTo(finer.lagCycles, 3)
    }
  })

  it('follows the WKB amplitude law |P| ∝ |k|^(−1/2) exp(Im ∫k) along the propagating stretch', () => {
    for (const f of [440, 4186.009]) {
      const wave = travellingWave(f)
      const step = wave.stepMm * 1e-3
      const ratios: number[] = []
      let decay = 0
      let previous = waveNumber(f, 0)
      for (let i = 1; i <= GRID_INTERVALS; i++) {
        const k = waveNumber(f, i * wave.stepMm)
        decay += 0.5 * (k[1] + previous[1]) * step
        previous = k
        ratios[i] = Math.hypot(wave.pressureRe[i], wave.pressureIm[i]) / (Math.hypot(k[0], k[1]) ** -0.5 * Math.exp(decay))
      }
      const from = Math.round((wave.placeMm - 9) / wave.stepMm)
      const to = Math.round(wave.crestMm / wave.stepMm)
      let lo = Infinity
      let hi = 0
      for (let i = from; i <= to; i++) {
        lo = Math.min(lo, ratios[i])
        hi = Math.max(hi, ratios[i])
      }
      // The numerical field tracks the WKB envelope to within 3% over 8 mm up to the crest.
      expect(hi / lo).toBeLessThan(1.03)
    }
  })
})

describe('passive long-wave model: envelope', () => {
  it('normalises to its crest and reports the worked numbers for 440 Hz and 880 Hz', () => {
    const a4 = travellingWave(440)
    expect(Math.max(...a4.envelope)).toBeCloseTo(1, 12)
    expect(a4.placeMm).toBeCloseTo(25.85, 2)
    expect(a4.crestMm).toBeCloseTo(24.86, 2)
    expect(a4.shortfallMm).toBeCloseTo(0.99, 2)
    expect(a4.halfWidthMm).toBeCloseTo(4.15, 2)
    expect(a4.cutoffBeyondPlaceMm).toBeCloseTo(0.92, 2)
    expect(a4.envelopeAtPlace).toBeCloseTo(0.39, 2)
    expect(a4.lagCycles).toBeCloseTo(2.0, 2)
    expect((a4.lagCycles / 440) * 1000).toBeCloseTo(4.55, 2) // ms of phase delay at the crest
    expect(a4.placeMm - 20).toBeCloseTo(5.85, 2) // beyond a contact 20 mm from the base
    expect(a4.crestWavelengthMm).toBeCloseTo(2.27, 2)
    // The frequency whose Greenwood place is where the 440 Hz wave crests: a quarter octave up.
    expect(frequencyAtDistanceMm(a4.crestMm)).toBeCloseTo(525.4, 1)
    expect(Math.log2(frequencyAtDistanceMm(a4.crestMm) / 440)).toBeCloseTo(0.256, 3)
    // k h at the crest is of order one, so the long-wave assumption is strained there.
    expect((TAU / (a4.crestWavelengthMm * 1e-3)) * DUCT_HEIGHT_M).toBeCloseTo(2.77, 2)

    const a5 = travellingWave(880)
    expect(a5.placeMm).toBeCloseTo(21.79, 2)
    expect(a5.shortfallMm).toBeCloseTo(1.28, 2)
    expect(a5.halfWidthMm).toBeCloseTo(4.83, 2)
    expect(a5.lagCycles).toBeCloseTo(2.0, 1)
    // The two crests keep almost the spacing of the two places.
    expect(a4.crestMm - a5.crestMm).toBeCloseTo(4.35, 2)
  })

  it('pins the semitone preset: places 0.37 mm apart under envelopes 5.02 and 5.05 mm wide, against a ~1 mm critical band', () => {
    const d6 = travellingWave(frequencyOfSemitone(17))
    const dSharp6 = travellingWave(frequencyOfSemitone(18))
    expect(d6.halfWidthMm).toBeCloseTo(5.02, 2)
    expect(dSharp6.halfWidthMm).toBeCloseTo(5.05, 2)
    expect(d6.placeMm - dSharp6.placeMm).toBeCloseTo(0.37, 2)
    // One millimetre at D6 spans 182 Hz; the semitone is 70 Hz of it; the envelope is five such millimetres.
    expect(hertzPerMm(frequencyOfSemitone(17))).toBeCloseTo(182.4, 1)
    expect(frequencyOfSemitone(18) - frequencyOfSemitone(17)).toBeCloseTo(69.85, 2)
    expect(Math.round(d6.halfWidthMm)).toBe(5)
  })

  it('uses δ as a loss factor 1/Q: the local oscillator\'s half-power bandwidth is δ·ω_r, twice the damping ratio', () => {
    // Velocity response |iω / (ω_r² − ω² + iδωω_r)|² halves where |ω_r² − ω²| = δωω_r. Find both
    // half-power frequencies by bisection and compare the bandwidth with δ ω_r.
    const wr = 1
    const peak = 1 / DAMPING_RATIO ** 2
    const power = (w: number) => (w * w) / ((wr * wr - w * w) ** 2 + (DAMPING_RATIO * w * wr) ** 2)
    const halfPoint = (lo: number, hi: number, rising: boolean) => {
      for (let i = 0; i < 200; i++) {
        const mid = 0.5 * (lo + hi)
        if ((power(mid) < peak / 2) === rising) lo = mid
        else hi = mid
      }
      return 0.5 * (lo + hi)
    }
    expect(power(wr)).toBeCloseTo(peak, 12)
    const bandwidth = halfPoint(1, 3, false) - halfPoint(0.2, 1, true)
    expect(bandwidth).toBeCloseTo(DAMPING_RATIO * wr, 10)
    // So Q = 1/δ = 5 and the conventional damping ratio ζ = 1/(2Q) is 0.1.
    expect(1 / bandwidth).toBeCloseTo(5, 9)
    expect(bandwidth / 2).toBeCloseTo(0.1, 9)
  })

  it('crests short of the resonant place, rises gently from the base and collapses past the place', () => {
    for (let n = -48; n <= 63; n += 3) {
      const f = frequencyOfSemitone(n)
      const wave = travellingWave(f)
      expect(wave.placeMm).toBeCloseTo(distanceFromBaseMm(f), 12)
      expect(wave.shortfallMm).toBeGreaterThan(0)
      expect(wave.shortfallMm).toBeLessThan(1.7)
      expect(wave.envelopeAtPlace).toBeLessThan(1)
      // Under 1% of the crest within 1.2 mm of the place, and the apical side is the steep one.
      expect(wave.cutoffBeyondPlaceMm).toBeGreaterThan(0)
      expect(wave.cutoffBeyondPlaceMm).toBeLessThan(1.2)
      expect(wave.lagCycles).toBeGreaterThanOrEqual(0)
      expect(wave.lagCycles).toBeLessThan(2.1)
    }
    const wave = travellingWave(440)
    const apicalHalf = (() => {
      for (let d = wave.crestMm; d <= 35; d += 0.001) if (displacementAt(wave, d).envelope < 0.5) return d - wave.crestMm
      return NaN
    })()
    expect(apicalHalf).toBeLessThan(wave.halfWidthMm / 3)
    // 2.5 mm past the place nothing is left.
    expect(displacementAt(wave, wave.placeMm + 2.5).envelope).toBeLessThan(1e-4)
    // At the base the membrane barely moves for a tone placed 25.85 mm in.
    expect(displacementAt(wave, 0).envelope).toBeLessThan(0.01)
  })

  it('sharpens and moves toward the place as damping falls', () => {
    const light = solveTravellingWave(440, GRID_INTERVALS, 0.1)
    const base = solveTravellingWave(440, GRID_INTERVALS, 0.2)
    const heavy = solveTravellingWave(440, GRID_INTERVALS, 0.4)
    expect(light.shortfallMm).toBeLessThan(base.shortfallMm)
    expect(base.shortfallMm).toBeLessThan(heavy.shortfallMm)
    expect(light.halfWidthMm).toBeLessThan(base.halfWidthMm)
    expect(base.halfWidthMm).toBeLessThan(heavy.halfWidthMm)
    expect(light.shortfallMm).toBeCloseTo(0.36, 2)
    expect(light.halfWidthMm).toBeCloseTo(2.22, 2)
    expect(heavy.shortfallMm).toBeCloseTo(2.19, 2)
  })

  it('travels from base to apex and stands a crest on the envelope at the reported phase', () => {
    for (const f of [110, 440, 880, 4186.009]) {
      const wave = travellingWave(f)
      const fraction = crestFraction(wave)
      expect(fraction).toBeGreaterThanOrEqual(0)
      expect(fraction).toBeLessThan(1)
      const crest = displacementAt(wave, wave.crestMm)
      // Linear interpolation of the two components sags below the interpolated modulus by under 1e-3.
      expect(Math.hypot(crest.real, crest.imag)).toBeCloseTo(crest.envelope, 3)
      expect(snapshotAt(wave, wave.crestMm, fraction * TAU)).toBeCloseTo(Math.hypot(crest.real, crest.imag), 9)
      expect(snapshotAt(wave, wave.crestMm, fraction * TAU + Math.PI)).toBeCloseTo(-Math.hypot(crest.real, crest.imag), 9)
      // The snapshot never leaves the envelope.
      for (let d = 0; d <= 35; d += 0.25) {
        for (const phase of [0, 1, 2.5, 4]) {
          expect(Math.abs(snapshotAt(wave, d, phase))).toBeLessThanOrEqual(displacementAt(wave, d).envelope + 1e-12)
        }
      }
      // Phase falls steadily with distance over the last 6 mm before the crest: the wave runs apically.
      let previous = Math.atan2(displacementAt(wave, wave.crestMm - 6).imag, displacementAt(wave, wave.crestMm - 6).real)
      for (let d = wave.crestMm - 6 + 0.05; d <= wave.crestMm; d += 0.05) {
        const sample = displacementAt(wave, d)
        const current = Math.atan2(sample.imag, sample.real)
        let step = current - previous
        while (step > Math.PI) step -= TAU
        while (step < -Math.PI) step += TAU
        expect(step).toBeLessThan(0)
        previous = current
      }
    }
    // At the default tones the crest phase is within 1% of a cycle of zero: the entry frame.
    expect(Math.min(crestFraction(travellingWave(440)), 1 - crestFraction(travellingWave(440)))).toBeLessThan(0.01)
    expect(Math.min(crestFraction(travellingWave(880)), 1 - crestFraction(travellingWave(880)))).toBeLessThan(0.01)
    expect(snapshotAt(travellingWave(440), travellingWave(440).crestMm, 0)).toBeGreaterThan(0.999)
    expect(snapshotAt(travellingWave(880), travellingWave(880).crestMm, 0)).toBeGreaterThan(0.999)
  })

  it('caches production solves and interpolates between samples', () => {
    expect(travellingWave(440)).toBe(travellingWave(440))
    const wave = travellingWave(440)
    const i = 1000
    const mid = displacementAt(wave, (i + 0.5) * wave.stepMm)
    expect(mid.real).toBeCloseTo(0.5 * (wave.real[i] + wave.real[i + 1]), 12)
    expect(displacementAt(wave, -1).envelope).toBe(wave.envelope[0])
    expect(displacementAt(wave, 99).envelope).toBe(wave.envelope[GRID_INTERVALS])
  })
})

describe('the drawn coil', () => {
  it('is 35 mm long over 2.5 turns, by closed form and by quadrature', () => {
    const total = COIL_TURNS * TAU
    expect(coilArcLengthMm(total, COIL_BASE_RADIUS_MM)).toBeCloseTo(35, 10)
    expect(coilArcLengthMm(0, COIL_BASE_RADIUS_MM)).toBe(0)
    expect(COIL_BASE_RADIUS_MM).toBeCloseTo(3.62, 2)
    expect(COIL_APEX_RADIUS_MM).toBe(0.8)
    expect(COIL_RISE_MM).toBe(3)

    // Simpson's rule on ds = √(r² + r'² + z'²) dθ.
    const b = (COIL_BASE_RADIUS_MM - COIL_APEX_RADIUS_MM) / total
    const rise = COIL_RISE_MM / total
    const speed = (theta: number) => Math.hypot(COIL_BASE_RADIUS_MM - b * theta, b, rise)
    for (const end of [total / 5, total / 2, total]) {
      const n = 2000
      let sum = 0
      for (let i = 0; i <= n; i++) sum += (i === 0 || i === n ? 1 : i % 2 ? 4 : 2) * speed((end * i) / n)
      expect(coilArcLengthMm(end, COIL_BASE_RADIUS_MM)).toBeCloseTo((sum * end) / (3 * n), 8)
    }
  })

  it('places equal fractions of length at equal arc lengths, base outermost and apex innermost', () => {
    const base = coilPoint(0)
    const apex = coilPoint(1)
    expect(base.radiusMm).toBeCloseTo(COIL_BASE_RADIUS_MM, 9)
    expect(base.angle).toBeCloseTo(0, 9)
    expect(base.riseMm).toBeCloseTo(0, 9)
    expect(apex.radiusMm).toBeCloseTo(0.8, 9)
    expect(apex.angle / TAU).toBeCloseTo(2.5, 9)
    expect(apex.riseMm).toBeCloseTo(3, 9)
    for (const u of [0.1, 0.3, 0.5, 0.7386, 0.9]) {
      expect(coilArcLengthMm(coilPoint(u).angle, COIL_BASE_RADIUS_MM)).toBeCloseTo(35 * u, 8)
    }
    // Chord lengths between closely spaced points add up to the arc length.
    let length = 0
    let previous = coilPoint(0)
    const n = 4000
    for (let i = 1; i <= n; i++) {
      const point = coilPoint(i / n)
      const dx = point.radiusMm * Math.cos(point.angle) - previous.radiusMm * Math.cos(previous.angle)
      const dz = point.radiusMm * Math.sin(point.angle) - previous.radiusMm * Math.sin(previous.angle)
      length += Math.hypot(dx, dz, point.riseMm - previous.riseMm)
      previous = point
    }
    expect(length).toBeCloseTo(35, 4)
    // The basal half of the length is less than the first turn: the outer turn is the long one.
    expect(coilPoint(0.5).angle / TAU).toBeCloseTo(0.89, 2)
  })

  it('tapers the drawn membrane from 0.1 mm at the base to 0.5 mm at the apex', () => {
    expect(membraneWidthMm(0)).toBeCloseTo(0.1, 12)
    expect(membraneWidthMm(1)).toBeCloseTo(0.5, 12)
    expect(membraneWidthMm(0.5)).toBeCloseTo(0.3, 12)
    expect(membraneWidthMm(-1)).toBeCloseTo(0.1, 12)
    expect(membraneWidthMm(2)).toBeCloseTo(0.5, 12)
  })
})
