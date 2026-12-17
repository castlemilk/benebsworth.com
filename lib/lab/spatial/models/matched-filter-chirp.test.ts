import { describe, expect, it } from 'vitest'
import {
  ASYMPTOTIC_RECT_PSL_DB,
  HAMMING_WINDOW,
  PLATE_TAU_MAX,
  RECT_WINDOW,
  REFERENCE_INPUT_SNR_DB,
  ambiguityComplex,
  ambiguityMagnitude,
  ambiguityVolumeQuadrature,
  ampToDb,
  chirpState,
  cwAmbiguityMagnitude,
  discreteAmbiguity,
  mainlobeWidth3dB,
  noisyMatchedFilterTrial,
  peakSidelobe,
  processingGainDb,
  rayleighWidth,
  ridgeDelay,
  sampleChirp,
  sampleReference,
  scanDelayFromFraction,
  sinc,
  slicePeak,
  synthesizeNoisyEcho,
} from './matched-filter-chirp'

describe('Woodward ambiguity function closed form and symmetries', () => {
  it('computes normalised sinc accurately near zero and at integer nulls', () => {
    expect(sinc(0)).toBe(1)
    expect(sinc(1e-9)).toBeCloseTo(1, 14)
    for (const n of [1, 2, 3, -1, -4]) {
      expect(Math.abs(sinc(n))).toBeLessThan(1e-14)
    }
    expect(sinc(0.5)).toBeCloseTo(2 / Math.PI, 12)
  })

  it('has exact origin peaks, compact delay support |tau| <= T, and inversion symmetry', () => {
    for (const bt of [4, 16, 32, 64]) {
      expect(ambiguityMagnitude(0, 0, bt, 0)).toBeCloseTo(1, 12)
      expect(ambiguityMagnitude(0, 0, bt, 1)).toBeCloseTo(HAMMING_WINDOW.a0 / HAMMING_WINDOW.norm, 12)
      expect(ambiguityMagnitude(1, 0, bt, 0)).toBe(0)
      expect(ambiguityMagnitude(-1.05, 2, bt, 0)).toBe(0)
      expect(ambiguityMagnitude(1.2, -1, bt, 1)).toBe(0)

      // Zero-delay slice |chi(0, f_d)| = |sinc(f_d T)| for Rectangular is independent of BT.
      for (const f of [-3.3, -1.25, 0.5, 2.7]) {
        expect(ambiguityMagnitude(0, f, bt, 0)).toBeCloseTo(Math.abs(sinc(f)), 12)
      }

      // Even chirp + even window => exact complex inversion symmetry chi(-tau, -f_d) = chi(tau, f_d).
      for (const window of [0, 1]) {
        for (const [tau, f] of [[0.07, 1.8], [-0.19, 2.4], [0.31, -3.1]]) {
          const a = ambiguityComplex(tau, f, bt, window)
          const b = ambiguityComplex(-tau, -f, bt, window)
          expect(a.re).toBeCloseTo(b.re, 12)
          expect(a.im).toBeCloseTo(b.im, 12)
        }
      }
    }
  })

  it('reduces to the unmodulated CW pulse ambiguity function as B -> 0', () => {
    for (const [tau, f] of [[0, 0], [0.25, 0], [-0.4, 0], [0.15, 1.3], [-0.3, -2.2]]) {
      expect(ambiguityMagnitude(tau, f, 0, 0)).toBeCloseTo(cwAmbiguityMagnitude(tau, f), 12)
    }
    // Along zero Doppler, an unmodulated pulse produces a triangle 1 - |tau|/T.
    for (const tau of [-0.75, -0.25, 0, 0.25, 0.6]) {
      expect(cwAmbiguityMagnitude(tau, 0)).toBeCloseTo(1 - Math.abs(tau), 12)
    }
  })

  it('matches finite-difference slopes along both delay and Doppler slices', () => {
    const h = 1e-6
    const tau = 0.018
    const bt = 32
    const f = 1.4
    // Check central difference of Re and Im against small-step difference (smoothness & consistency).
    const cPlus = ambiguityComplex(tau + h, f, bt, 0)
    const cMinus = ambiguityComplex(tau - h, f, bt, 0)
    const numRe = (cPlus.re - cMinus.re) / (2 * h)
    const numIm = (cPlus.im - cMinus.im) / (2 * h)
    const c2Plus = ambiguityComplex(tau + 2 * h, f, bt, 0)
    const c2Minus = ambiguityComplex(tau - 2 * h, f, bt, 0)
    const num2Re = (c2Plus.re - c2Minus.re) / (4 * h)
    const num2Im = (c2Plus.im - c2Minus.im) / (4 * h)
    expect(Math.abs(numRe - num2Re)).toBeLessThan(1e-5)
    expect(Math.abs(numIm - num2Im)).toBeLessThan(1e-5)
    // Along the ridge tau = -f/BT for Rect, |chi| = 1 - |tau|, so d|chi|/dtau along ridge direction is -sgn(tau).
    const eps = 1e-5
    const ridgeA = ambiguityMagnitude(-0.1, 3.2, 32, 0)
    const ridgeB = ambiguityMagnitude(-0.1 - eps, 3.2 + 32 * eps, 32, 0)
    expect((ridgeB - ridgeA) / eps).toBeCloseTo(-1, 6)
  })
})

describe('discrete cross-correlation verification', () => {
  it('normalises discrete chirp and reference signals to unit energy', () => {
    for (const bt of [4, 32, 64]) {
      const tx = sampleChirp(bt, 256)
      const txEnergy = tx.values.reduce((sum, z) => sum + z.re * z.re + z.im * z.im, 0)
      expect(txEnergy).toBeCloseTo(1, 12)
      for (const window of [0, 1]) {
        const ref = sampleReference(bt, window, 256)
        const refEnergy = ref.values.reduce((sum, z) => sum + z.re * z.re + z.im * z.im, 0)
        expect(refEnergy).toBeCloseTo(1, 12)
      }
    }
  })

  it('matches the exact closed-form complex ambiguity function across delays, Dopplers, BT, and windows', () => {
    const samples = 512
    const cases: [number, number, number, number][] = [
      [0, 0, 32, 0],
      [8, 2, 32, 0],
      [-16, 2, 32, 0],
      [24, -3.25, 32, 0],
      [0, 0, 32, 1],
      [12, -1.5, 32, 1],
      [-20, 2.5, 32, 1],
      [-16, 4, 64, 0],
      [10, -2.5, 64, 1],
      [40, 1.0, 4, 0],
      [-32, -1.5, 4, 1],
    ]
    for (const [k, doppler, bt, window] of cases) {
      const exact = ambiguityComplex(k / samples, doppler, bt, window)
      const disc = discreteAmbiguity(k, doppler, bt, window, samples)
      const err = Math.hypot(exact.re - disc.re, exact.im - disc.im)
      expect(err).toBeLessThan(2e-4)
    }
  })

  it('converges quadratically (midpoint rule O(1/M^2)) as sample count doubles', () => {
    // Evaluate at fixed tau = 1/32, doppler = 2, bt = 32 across M = 128, 256, 512.
    const exact = ambiguityComplex(1 / 32, 2, 32, 0)
    const err128 = (() => {
      const d = discreteAmbiguity(4, 2, 32, 0, 128)
      return Math.hypot(exact.re - d.re, exact.im - d.im)
    })()
    const err256 = (() => {
      const d = discreteAmbiguity(8, 2, 32, 0, 256)
      return Math.hypot(exact.re - d.re, exact.im - d.im)
    })()
    const err512 = (() => {
      const d = discreteAmbiguity(16, 2, 32, 0, 512)
      return Math.hypot(exact.re - d.re, exact.im - d.im)
    })()
    expect(err128 / err256).toBeGreaterThan(3.8)
    expect(err256 / err512).toBeGreaterThan(3.8)
    expect(err512).toBeLessThan(2e-5)
  })
})

describe('Woodward ambiguity volume invariance (Moyal identity)', () => {
  it('conserves total ambiguity volume equal to 1 across CW, LFM chirp, and Hamming window', () => {
    const volCw = ambiguityVolumeQuadrature(0, 0, 80, 960, 120)
    const volChirp = ambiguityVolumeQuadrature(8, 0, 80, 960, 120)
    const volHamming = ambiguityVolumeQuadrature(8, 1, 80, 960, 120)
    expect(volCw).toBeCloseTo(1, 2)
    expect(volChirp).toBeCloseTo(1, 2)
    expect(volHamming).toBeCloseTo(1, 2)
    // Volume stays within 0.3% of 1 across all three waveforms.
    expect(Math.abs(volCw - 1)).toBeLessThan(0.003)
    expect(Math.abs(volChirp - 1)).toBeLessThan(0.003)
    expect(Math.abs(volHamming - 1)).toBeLessThan(0.003)
  })
})

describe('worked essay numbers, sidelobes, ridge tilt, and Monte Carlo SNR gain', () => {
  it('reproduces all quoted SNR gains, compressed widths, and sidelobes', () => {
    // SNR processing gains: 10 log10(BT).
    expect(processingGainDb(4, 0)).toBeCloseTo(6.0206, 3)
    expect(processingGainDb(32, 0)).toBeCloseTo(15.0515, 3)
    expect(processingGainDb(40, 0)).toBeCloseTo(16.0206, 3)
    expect(processingGainDb(64, 0)).toBeCloseTo(18.0618, 3)

    // -6 dB buried echo pulled to +10.02 dB at BT = 40, +9.05 dB at BT = 32, +12.06 dB at BT = 64.
    expect(REFERENCE_INPUT_SNR_DB + processingGainDb(40, 0)).toBeCloseTo(10.02, 2)
    expect(REFERENCE_INPUT_SNR_DB + processingGainDb(32, 0)).toBeCloseTo(9.05, 2)
    expect(REFERENCE_INPUT_SNR_DB + processingGainDb(64, 0)).toBeCloseTo(12.06, 2)

    // Rayleigh widths delta_tau / T = 1 / BT.
    expect(rayleighWidth(32)).toBeCloseTo(0.03125, 6)
    expect(rayleighWidth(40)).toBeCloseTo(0.025, 6)
    expect(rayleighWidth(64)).toBeCloseTo(0.015625, 6)

    // Asymptotic rectangular first sidelobe at -13.26 dB and large-BT convergence.
    expect(ASYMPTOTIC_RECT_PSL_DB).toBeCloseTo(-13.2615, 3)
    expect(peakSidelobe(1024, 0).levelDb).toBeCloseTo(-13.26, 1)
    expect(peakSidelobe(32, 0).levelDb).toBeCloseTo(-13.68, 2)
    expect(peakSidelobe(64, 0).levelDb).toBeCloseTo(-13.46, 2)

    // Hamming mismatch loss (-1.34 dB), mainlobe broadening (~1.48x), and sidelobe suppression.
    expect(RECT_WINDOW.mismatchLossDb).toBe(0)
    expect(HAMMING_WINDOW.mismatchLossDb).toBeCloseTo(-1.3444, 3)
    expect(processingGainDb(32, 1)).toBeCloseTo(13.71, 2)
    expect(processingGainDb(64, 1)).toBeCloseTo(16.72, 2)
    expect(mainlobeWidth3dB(32, 0)).toBeCloseTo(0.0275, 4)
    expect(mainlobeWidth3dB(32, 1)).toBeCloseTo(0.0408, 4)
    expect(mainlobeWidth3dB(32, 1) / mainlobeWidth3dB(32, 0)).toBeCloseTo(1.48, 2)
    expect(peakSidelobe(32, 1).levelDb).toBeCloseTo(-32.69, 2)
    expect(peakSidelobe(64, 1).levelDb).toBeCloseTo(-38.62, 2)
    expect(peakSidelobe(1024, 1).levelDb).toBeCloseTo(-42.66, 1)
  })

  it('tracks the range-Doppler ridge tilt tau_peak = -(T/B) f_d and overlap loss', () => {
    expect(ridgeDelay(0, 32)).toBeCloseTo(0, 12)
    expect(ridgeDelay(2.5, 32)).toBeCloseTo(-0.078125, 6)
    expect(ridgeDelay(4, 32)).toBeCloseTo(-0.125, 6)
    expect(ridgeDelay(-4, 64)).toBeCloseTo(0.0625, 6)

    const p25 = slicePeak(32, 2.5, 0)
    expect(p25.tau).toBeCloseTo(-0.0777, 3)
    expect(p25.magnitude).toBeCloseTo(0.9221, 3)
    expect(ampToDb(p25.magnitude)).toBeCloseTo(-0.70, 2)

    const p4 = slicePeak(32, 4, 0)
    expect(p4.tau).toBeCloseTo(-0.1246, 3)
    expect(p4.magnitude).toBeCloseTo(0.8752, 3)
    expect(ampToDb(p4.magnitude)).toBeCloseTo(-1.16, 2)
  })

  it('verifies Monte Carlo discrete matched-filter SNR gain on a -6 dB buried chirp', () => {
    const trials = 400
    const avgSnrDb = (bt: number, window: number) => {
      let sigSum = 0
      let noiseSum = 0
      for (let i = 0; i < trials; i++) {
        const res = noisyMatchedFilterTrial(bt, REFERENCE_INPUT_SNR_DB, window, 128, 100 + i * 7919)
        sigSum += res.peakPower
        noiseSum += res.noisePower
      }
      return 10 * Math.log10(sigSum / noiseSum)
    }
    // BT = 40 pulls -6 dB buried pulse up to +10.02 dB.
    expect(avgSnrDb(40, 0)).toBeCloseTo(10.02, 0)
    expect(Math.abs(avgSnrDb(40, 0) - 10.02)).toBeLessThan(0.45)
    // BT = 32 Rectangular (+9.05 dB) vs Hamming (+7.71 dB).
    expect(Math.abs(avgSnrDb(32, 0) - 9.05)).toBeLessThan(0.45)
    expect(Math.abs(avgSnrDb(32, 1) - 7.71)).toBeLessThan(0.45)
  })

  it('synthesises a deterministic buried echo and caches chirpState cleanly', () => {
    const echoA = synthesizeNoisyEcho(32, -6)
    const echoB = synthesizeNoisyEcho(32, -6)
    expect(echoA).toEqual(echoB)
    expect(echoA.times).toHaveLength(181)
    // Real-part noise RMS at -6 dB complex SNR is ~sqrt(0.5 * 3.981) = 1.41 (larger than unit chirp amplitude).
    expect(echoA.noiseRms).toBeGreaterThan(1.0)
    expect(echoA.noiseRms).toBeLessThan(2.2)

    expect(scanDelayFromFraction(0)).toBeCloseTo(-PLATE_TAU_MAX, 12)
    expect(scanDelayFromFraction(0.5)).toBeCloseTo(0, 12)
    expect(scanDelayFromFraction(1)).toBeCloseTo(PLATE_TAU_MAX, 12)

    const s1 = chirpState({ bt: 32, doppler: 0, window: 0 }, 0.5)
    const s2 = chirpState({ bt: 32, doppler: 0, window: 0 }, 0.5)
    expect(s1).toBe(s2)
    expect(s1.gainDb).toBeCloseTo(15.05, 2)
    expect(s1.outputSnrDb).toBeCloseTo(9.05, 2)
    expect(s1.scanMagnitude).toBeCloseTo(1, 12)
    expect(s1.scanDb).toBeCloseTo(0, 12)
  })
})
