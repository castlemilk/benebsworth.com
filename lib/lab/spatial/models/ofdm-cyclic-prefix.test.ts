import { describe, expect, it } from 'vitest'
import {
  ENTRY_FRACTION,
  MAX_CP,
  MAX_TAPS,
  MIN_TAPS,
  NUM_MEASURED_SYMBOLS,
  NUM_SUBCARRIERS,
  WORKED_SYMBOLS,
  cabs,
  cadd,
  cexp,
  channelFrequencyResponse,
  channelTaps,
  circulantChannelMatrix,
  circularConvolve,
  cmul,
  csub,
  dft,
  idft,
  ofdmState,
  signalEnergy,
  simulateOfdmLink,
  subcarrierSpectrum,
  subcarrierWave,
  timelineToSample,
  type Complex,
} from './ofdm-cyclic-prefix'

describe('OFDM discrete-time and cyclic-prefix model', () => {
  it('enforces unitary DFT/IDFT invertibility and Parseval energy conservation', () => {
    for (let row = 0; row < WORKED_SYMBOLS.freq.length; row++) {
      const X = WORKED_SYMBOLS.freq[row]
      const x = idft(X)
      const Xround = dft(x)
      expect(signalEnergy(X)).toBeCloseTo(NUM_SUBCARRIERS, 12)
      expect(signalEnergy(x)).toBeCloseTo(NUM_SUBCARRIERS, 12)
      for (let k = 0; k < NUM_SUBCARRIERS; k++) {
        expect(cabs(csub(Xround[k], X[k]))).toBeLessThan(1e-13)
      }
    }
  })

  it('diagonalises the circulant channel matrix identically under the unitary DFT: F H_circ F^H = diag(H)', () => {
    const h = channelTaps(4, 0.8)
    const H = channelFrequencyResponse(h, NUM_SUBCARRIERS)
    const Hcirc = circulantChannelMatrix(h, NUM_SUBCARRIERS)
    const scale = 1 / Math.sqrt(NUM_SUBCARRIERS)
    const tau = 2 * Math.PI

    // Build unitary DFT matrix F[k][n] = (1/√N) exp(−j 2π k n / N) and compute D = F · H_circ · F^H.
    const F: Complex[][] = Array.from({ length: NUM_SUBCARRIERS }, (_, k) =>
      Array.from({ length: NUM_SUBCARRIERS }, (_, n) => {
        const e = cexp((-tau * k * n) / NUM_SUBCARRIERS)
        return [e[0] * scale, e[1] * scale] as Complex
      }),
    )

    // First compute M = H_circ · F^H
    const M: Complex[][] = Array.from({ length: NUM_SUBCARRIERS }, (_, r) =>
      Array.from({ length: NUM_SUBCARRIERS }, (_, c) => {
        let acc: Complex = [0, 0]
        for (let m = 0; m < NUM_SUBCARRIERS; m++) {
          const conjF: Complex = [F[c][m][0], -F[c][m][1]]
          acc = cadd(acc, cmul(Hcirc[r][m], conjF))
        }
        return acc
      }),
    )

    // Then D = F · M
    for (let r = 0; r < NUM_SUBCARRIERS; r++) {
      for (let c = 0; c < NUM_SUBCARRIERS; c++) {
        let acc: Complex = [0, 0]
        for (let m = 0; m < NUM_SUBCARRIERS; m++) acc = cadd(acc, cmul(F[r][m], M[m][c]))
        if (r === c) {
          expect(cabs(csub(acc, H[r]))).toBeLessThan(1e-13)
        } else {
          expect(cabs(acc)).toBeLessThan(1e-13)
        }
      }
    }

    // Verify circular convolution theorem directly on symbol 0.
    const circ = circularConvolve(WORKED_SYMBOLS.time[1], h)
    const Ycirc = dft(circ)
    for (let k = 0; k < NUM_SUBCARRIERS; k++) {
      const expected = cmul(H[k], WORKED_SYMBOLS.freq[1][k])
      expect(cabs(csub(Ycirc[k], expected))).toBeLessThan(1e-13)
    }
  })

  it('annihilates both ISI and ICI identically (error < 1e-14) whenever L_cp >= L_ch - 1 across all channels', () => {
    for (let taps = MIN_TAPS; taps <= MAX_TAPS; taps++) {
      for (const echo of [0.25, 0.5, 0.8, 1.0]) {
        for (let cp = taps - 1; cp <= MAX_CP; cp++) {
          const link = simulateOfdmLink({ cp, taps, echo })
          expect(link.isProtected).toBe(true)
          expect(link.maxError).toBeLessThan(1e-14)
          expect(link.evmPct).toBeLessThan(1e-12)
          expect(link.isiPct).toBeLessThan(1e-12)
          expect(link.iciPct).toBeLessThan(1e-12)
          expect(link.symbolErrors).toBe(0)
          expect(link.corruptedSamples).toBe(0)
          for (const err of link.symbol0TimeError) expect(err).toBeLessThan(1e-14)
        }
      }
    }
  })

  it('exhibits a sharp cliff when L_cp drops even 1 sample below L_ch - 1 and satisfies exact ISI + ICI decomposition', () => {
    for (let taps = MIN_TAPS; taps <= MAX_TAPS; taps++) {
      for (let cp = 0; cp < taps - 1; cp++) {
        const link = simulateOfdmLink({ cp, taps, echo: 0.8 })
        expect(link.isProtected).toBe(false)
        expect(link.evmPct).toBeGreaterThan(5)
        expect(link.isiPct).toBeGreaterThan(2)
        expect(link.iciPct).toBeGreaterThan(5)
        const expectedCorrupted = taps - 1 - cp
        expect(link.corruptedSamples).toBe(expectedCorrupted)
        // Only the first (L_ch - 1 - L_cp) time samples inside the FFT window deviate from circular convolution.
        for (let n = 0; n < expectedCorrupted; n++) {
          expect(link.symbol0TimeError[n]).toBeGreaterThan(1e-4)
        }
        for (let n = expectedCorrupted; n < NUM_SUBCARRIERS; n++) {
          expect(link.symbol0TimeError[n]).toBeLessThan(1e-14)
        }
        // Exact algebraic identity: received - ideal = ISI + ICI for every single one of the 64 subcarriers.
        expect(link.constellation).toHaveLength(NUM_MEASURED_SYMBOLS * NUM_SUBCARRIERS)
        for (const pt of link.constellation) {
          const sum = cadd(pt.isi, pt.ici)
          expect(cabs(csub(pt.error, sum))).toBeLessThan(1e-13)
        }
      }
    }
  })

  it('proves the silent-guard (zero-pad) ICI floor theorem: silent gaps never eliminate ICI', () => {
    for (let taps = MIN_TAPS; taps <= MAX_TAPS; taps++) {
      const noCp = simulateOfdmLink({ cp: 0, taps, echo: 0.8 })
      for (let cp = taps - 1; cp <= MAX_CP; cp++) {
        const link = simulateOfdmLink({ cp, taps, echo: 0.8 })
        // Once L_cp >= L_ch - 1, silent guard kills ISI completely yet leaves the full L_cp=0 ICI floor unchanged.
        expect(link.zeroPadEvmPct).toBeCloseTo(noCp.iciPct, 10)
        expect(link.zeroPadFloorPct).toBeCloseTo(noCp.iciPct, 10)
        expect(link.zeroPadEvmPct).toBeGreaterThan(9)
      }
    }
  })

  it('keeps channel gain well conditioned (min |H[k]| > 0.25) across the entire control space and obeys the echo-free limit', () => {
    let worstGain = Infinity
    for (let taps = MIN_TAPS; taps <= MAX_TAPS; taps++) {
      for (let step = 0; step <= 20; step++) {
        const echo = step / 20
        const link = simulateOfdmLink({ cp: 2, taps, echo })
        worstGain = Math.min(worstGain, link.minChannelGain)
      }
    }
    expect(worstGain).toBeGreaterThan(0.25)

    // Limiting case: echo = 0 means no multipath, so even L_cp = 0 achieves exact zero EVM and 100% efficiency.
    const echoFree = simulateOfdmLink({ cp: 0, taps: 4, echo: 0 })
    expect(echoFree.isProtected).toBe(true)
    expect(echoFree.evmPct).toBeLessThan(1e-12)
    expect(echoFree.zeroPadEvmPct).toBeLessThan(1e-12)
    expect(echoFree.efficiencyPct).toBeCloseTo(100, 12)
    expect(echoFree.minChannelGain).toBeCloseTo(1, 12)
    expect(echoFree.maxChannelGain).toBeCloseTo(1, 12)
  })

  it('verifies exact subcarrier orthogonality of the periodic Dirichlet spectrum and peak stationarity', () => {
    for (let k = 0; k < NUM_SUBCARRIERS; k++) {
      expect(subcarrierSpectrum(k, k)).toBeCloseTo(1, 12)
      for (let m = 0; m < NUM_SUBCARRIERS; m++) {
        if (m !== k) expect(subcarrierSpectrum(k, m)).toBeLessThan(1e-14)
      }
    }
    // Symmetric main lobe and vanishing centred difference at the peak f = 3.
    const h = 1e-4
    expect(subcarrierSpectrum(3, 3 + h)).toBeCloseTo(subcarrierSpectrum(3, 3 - h), 12)
    const slope = (subcarrierSpectrum(3, 3 + h) - subcarrierSpectrum(3, 3 - h)) / (2 * h)
    expect(Math.abs(slope)).toBeLessThan(1e-12)
    // First sidelobe of N=16 Dirichlet kernel near f = 3.5 is ~0.214.
    expect(subcarrierSpectrum(3, 4.5)).toBeGreaterThan(0.2)
    expect(subcarrierSpectrum(3, 4.5)).toBeLessThan(0.23)

    // Subcarrier wave periodicity: x̃[-L_cp] equals x[N - L_cp] identically.
    for (let k = 1; k <= 4; k++) {
      for (let offset = 1; offset <= MAX_CP; offset++) {
        const front = subcarrierWave(1, k, -offset)
        const tail = subcarrierWave(1, k, NUM_SUBCARRIERS - offset)
        expect(cabs(csub(front, tail))).toBeLessThan(1e-14)
      }
    }
  })

  it('matches every worked number quoted in the companion essay and maps timeline stops cleanly', () => {
    expect(timelineToSample(0, 2)).toBe(-2)
    expect(timelineToSample(ENTRY_FRACTION, 2)).toBe(0)
    expect(timelineToSample(0.6, 2)).toBeCloseTo(7, 12)
    expect(timelineToSample(1, 2)).toBe(15)

    // Default entry state: L_cp = 2, L_ch = 4, alpha = 0.8 (1 sample short of L_ch - 1 = 3).
    const def = ofdmState({ cp: 2, taps: 4, echo: 0.8 }, ENTRY_FRACTION)
    expect(def.evmPct).toBeCloseTo(18.199, 2)
    expect(def.isiPct).toBeCloseTo(7.275, 2)
    expect(def.iciPct).toBeCloseTo(14.414, 2)
    expect(def.zeroPadEvmPct).toBeCloseTo(27.736, 2)
    expect(def.zeroPadFloorPct).toBeCloseTo(25.547, 2)
    expect(def.efficiencyPct).toBeCloseTo(88.889, 2)
    expect(def.cursorSample).toBe(0)
    expect(def.cursorLeakage).toBeCloseTo(0.1649, 3)
    expect(def.leakingTapCount).toBe(1)
    expect(def.minChannelGain).toBeCloseTo(0.487, 2)
    expect(def.maxChannelGain).toBeCloseTo(2.535, 2)

    // Mid-symbol stop (n = 7): instantaneous time-domain leakage is zero, though FFT EVM remains 18.20%.
    const mid = ofdmState({ cp: 2, taps: 4, echo: 0.8 }, 0.6)
    expect(mid.cursorSample).toBe(7)
    expect(mid.cursorLeakage).toBeLessThan(1e-14)
    expect(mid.leakingTapCount).toBe(0)
    expect(mid.evmPct).toBeCloseTo(18.199, 2)

    // Exact guard cover: L_cp = 3 = L_ch - 1.
    const exact = ofdmState({ cp: 3, taps: 4, echo: 0.8 }, ENTRY_FRACTION)
    expect(exact.evmPct).toBeLessThan(1e-12)
    expect(exact.maxError).toBeLessThan(1e-14)
    expect(exact.zeroPadEvmPct).toBeCloseTo(25.547, 2)
    expect(exact.efficiencyPct).toBeCloseTo(84.211, 2)
    expect(exact.cursorLeakage).toBeLessThan(1e-14)

    // Max slider: L_cp = 6.
    const maxCp = ofdmState({ cp: 6, taps: 4, echo: 0.8 }, ENTRY_FRACTION)
    expect(maxCp.evmPct).toBeLessThan(1e-12)
    expect(maxCp.efficiencyPct).toBeCloseTo(72.727, 2)

    // Contrasting failure case: no cyclic prefix (L_cp = 0).
    const noCp = ofdmState({ cp: 0, taps: 4, echo: 0.8 }, ENTRY_FRACTION)
    expect(noCp.evmPct).toBeCloseTo(31.289, 2)
    expect(noCp.isiPct).toBeCloseTo(26.584, 2)
    expect(noCp.iciPct).toBeCloseTo(25.547, 2)
    expect(noCp.symbolErrors).toBe(1)
    expect(noCp.cursorLeakage).toBeCloseTo(0.7049, 3)
    expect(noCp.leakingTapCount).toBe(3)
  })
})
