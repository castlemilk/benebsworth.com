import { describe, expect, it } from 'vitest'
import {
  C_M, DT_MS, E_K, E_NA, PULSE_START_MS, SECOND_PULSE_DELAY_MS, TOTAL_MS, VIEW_MS,
  alphaM, alphaN, derivatives, hInf, integrateHH, mInf, nInf, pulseThreshold, removablePhi,
  restingState, sampleAtTime, secondPulseThreshold, simulateHH, steadyIonicCurrent,
  stimulusCurrent, subthresholdGhost, sustainedThresholds, tauH, tauM, tauN, timeOfFraction,
  vNullclineFold, vNullclineH,
} from './hodgkin-huxley-spike'

describe('Hodgkin-Huxley rate functions and removable singularities', () => {
  it('evaluates φ(x) = x / (1 − e^{−x}) smoothly through x = 0 with exact Taylor derivatives', () => {
    expect(removablePhi(0)).toBe(1)
    expect(alphaM(-40)).toBe(1)
    expect(alphaN(-55)).toBeCloseTo(0.1, 14)

    // Continuity across the |x| = 1e−4 branch switch.
    const left = removablePhi(1e-4 - 1e-10)
    const right = removablePhi(1e-4 + 1e-10)
    expect(Math.abs(left - right)).toBeLessThan(1e-9)
    const leftNeg = removablePhi(-1e-4 + 1e-10)
    const rightNeg = removablePhi(-1e-4 - 1e-10)
    expect(Math.abs(leftNeg - rightNeg)).toBeLessThan(1e-9)

    // First and second derivatives at x = 0 match φ'(0) = 1/2 and φ''(0) = 1/6.
    const eps = 1e-5
    const d1 = (removablePhi(eps) - removablePhi(-eps)) / (2 * eps)
    const d2 = (removablePhi(eps) - 2 * removablePhi(0) + removablePhi(-eps)) / (eps * eps)
    expect(d1).toBeCloseTo(0.5, 9)
    expect(d2).toBeCloseTo(1 / 6, 5)

    // Agreement with direct formula away from zero.
    for (const x of [-4, -1, -0.01, 0.01, 1, 5]) {
      expect(removablePhi(x)).toBeCloseTo(x / (1 - Math.exp(-x)), 12)
    }
  })

  it('keeps steady-state gates monotonic in (0, 1) and separates fast m from slow h and n', () => {
    for (let V = -90; V < 50; V += 5) {
      expect(mInf(V)).toBeGreaterThan(0)
      expect(mInf(V)).toBeLessThan(1)
      expect(hInf(V)).toBeGreaterThan(0)
      expect(hInf(V)).toBeLessThan(1)
      expect(nInf(V)).toBeGreaterThan(0)
      expect(nInf(V)).toBeLessThan(1)
      expect(mInf(V + 5)).toBeGreaterThan(mInf(V))
      expect(nInf(V + 5)).toBeGreaterThan(nInf(V))
      expect(hInf(V + 5)).toBeLessThan(hInf(V))
    }
    // Time-scale separation at rest (−65 mV): τ_m ≈ 0.237 ms vs τ_n ≈ 5.46 ms and τ_h ≈ 8.52 ms.
    expect(tauM(-65)).toBeCloseTo(0.237, 3)
    expect(tauN(-65)).toBeCloseTo(5.459, 3)
    expect(tauH(-65)).toBeCloseTo(8.516, 3)
    expect(tauN(-65) / tauM(-65)).toBeGreaterThan(20)
    expect(tauH(-65) / tauM(-65)).toBeGreaterThan(30)
  })
})

describe('resting equilibrium, RK4 accuracy and charge conservation', () => {
  it('solves the exact resting equilibrium and stays stationary with zero input', () => {
    for (const gNaScale of [0.2, 0.5, 1.0, 1.2]) {
      const rest = restingState(gNaScale)
      expect(Math.abs(steadyIonicCurrent(rest.V, gNaScale))).toBeLessThan(1e-11)
      const rhs = derivatives(rest, 0, gNaScale)
      expect(Math.abs(rhs.V)).toBeLessThan(1e-11)
      expect(Math.abs(rhs.m)).toBeLessThan(1e-12)
      expect(Math.abs(rhs.h)).toBeLessThan(1e-12)
      expect(Math.abs(rhs.n)).toBeLessThan(1e-12)
    }
    const normal = restingState(1.0)
    expect(normal.V).toBeCloseTo(-64.996, 3)
    expect(normal.m).toBeCloseTo(0.0530, 4)
    expect(normal.h).toBeCloseTo(0.5960, 4)
    expect(normal.n).toBeCloseTo(0.3177, 4)

    // Blocking Na⁺ channels slightly hyperpolarises the resting potential (−65.72 mV at 0.2×).
    const blocked = restingState(0.2)
    expect(blocked.V).toBeCloseTo(-65.716, 3)
    expect(blocked.V).toBeLessThan(normal.V)

    // Zero stimulus produces zero drift over 25 ms.
    const quiet = integrateHH(() => 0, 1.0, TOTAL_MS, DT_MS)
    for (const p of quiet) expect(Math.abs(p.V - normal.V)).toBeLessThan(1e-10)
  })

  it('converges at 4th order in dt and obeys Kirchhoff charge conservation and Nernst bounds', () => {
    const coarse = integrateHH(t => stimulusCurrent(t, 10, 0), 1.0, 6.0, 0.02)
    const medium = integrateHH(t => stimulusCurrent(t, 10, 0), 1.0, 6.0, 0.01)
    const fine = integrateHH(t => stimulusCurrent(t, 10, 0), 1.0, 6.0, 0.005)
    // Compare at t = 3.52 ms (spike summit): indices 176, 352, 704.
    const errCoarse = Math.abs(coarse[176].V - fine[704].V)
    const errMedium = Math.abs(medium[352].V - fine[704].V)
    expect(errCoarse).toBeLessThan(2e-3)
    expect(errCoarse / errMedium).toBeGreaterThan(12)

    // Kirchhoff charge balance: C_m ΔV = ∫ (I_ext − I_Na − I_K − I_L) dt.
    const sim = simulateHH({ iStim: 10, gNaScale: 1.0, mode: 0 })
    let integral = 0
    for (let i = 0; i < sim.samples.length - 1; i++) {
      const a = sim.samples[i]
      const b = sim.samples[i + 1]
      const netA = a.iExt - a.iNa - a.iK - a.iL
      const netB = b.iExt - b.iNa - b.iK - b.iL
      integral += 0.5 * (netA + netB) * DT_MS
    }
    const deltaV = sim.samples[sim.samples.length - 1].V - sim.samples[0].V
    expect(Math.abs(C_M * deltaV - integral)).toBeLessThan(0.05)

    // Every sample respects Nernst reversal bounds (E_K < V < E_Na) and unit probability bounds.
    for (const p of sim.samples) {
      expect(p.V).toBeGreaterThan(E_K)
      expect(p.V).toBeLessThan(E_NA)
      for (const gate of [p.m, p.h, p.n]) {
        expect(gate).toBeGreaterThan(0)
        expect(gate).toBeLessThan(1)
      }
    }
  })
})

describe('all-or-nothing threshold, worked spike numbers and TTX block', () => {
  it('computes the exact 1 ms brief-pulse threshold and sustained step thresholds', () => {
    expect(pulseThreshold(1.0)).toBeCloseTo(6.919, 3)
    const sustained = sustainedThresholds(1.0)
    expect(sustained.single).toBeCloseTo(2.240, 3)
    expect(sustained.repetitive).toBeCloseTo(6.213, 3)
    expect(sustained.single).toBeLessThan(sustained.repetitive)
  })

  it('exhibits the sharp all-or-nothing cliff at 6.92 µA/cm² and amplitude saturation above it', () => {
    const below = simulateHH({ iStim: 6.9, gNaScale: 1.0, mode: 0 })
    const above = simulateHH({ iStim: 7.0, gNaScale: 1.0, mode: 0 })
    expect(below.fired).toBe(false)
    expect(below.vPeak).toBeCloseTo(-56.73, 2)
    expect(above.fired).toBe(true)
    expect(above.vPeak).toBeCloseTo(34.86, 2)
    expect(above.tPeak).toBeCloseTo(6.28, 2)
    // A 0.1 µA/cm² nudge crosses a >91 mV voltage cliff.
    expect(above.vPeak - below.vPeak).toBeGreaterThan(91)

    // Worked default (I = 10 µA/cm²) and strong stimulus (I = 20 µA/cm²).
    const def = simulateHH({ iStim: 10, gNaScale: 1.0, mode: 0 })
    const strong = simulateHH({ iStim: 20, gNaScale: 1.0, mode: 0 })
    expect(def.fired).toBe(true)
    expect(def.vPeak).toBeCloseTo(39.06, 2)
    expect(def.tPeak).toBeCloseTo(3.52, 2)
    expect(def.vTrough).toBeCloseTo(-76.17, 2)
    expect(def.tTrough).toBeCloseTo(6.34, 2)
    expect(def.gNaPeak).toBeCloseTo(31.44, 2)
    expect(def.tGNaPeak).toBeCloseTo(3.62, 2)
    expect(def.gKPeak).toBeCloseTo(12.53, 2)
    expect(def.tGKPeak).toBeCloseTo(5.06, 2)
    expect(def.tGNaPeak).toBeLessThan(def.tGKPeak)

    // Doubling I_stim from 10 to 20 adds < 1.5 mV to peak while shortening latency by ~1.0 ms.
    expect(strong.vPeak).toBeCloseTo(40.49, 2)
    expect(strong.tPeak).toBeCloseTo(2.54, 2)
    expect(strong.vPeak - def.vPeak).toBeLessThan(1.5)
    expect(def.tPeak - strong.tPeak).toBeCloseTo(0.98, 2)
    expect(strong.gNaPeak).toBeCloseTo(33.46, 2)
    expect(strong.gKPeak).toBeCloseTo(12.69, 2)
  })

  it('raises threshold monotonically under TTX sodium block and silences the spike at 0.2× gNa', () => {
    const th12 = pulseThreshold(1.2) as number
    const th10 = pulseThreshold(1.0) as number
    const th05 = pulseThreshold(0.5) as number
    const th02 = pulseThreshold(0.2) as number
    expect(th12).toBeCloseTo(5.303, 2)
    expect(th10).toBeCloseTo(6.919, 2)
    expect(th05).toBeCloseTo(13.366, 2)
    expect(th02).toBeCloseTo(33.290, 2)
    expect(th12).toBeLessThan(th10)
    expect(th10).toBeLessThan(th05)
    expect(th05).toBeLessThan(th02)

    const ttx10 = simulateHH({ iStim: 10, gNaScale: 0.2, mode: 0 })
    const ttx20 = simulateHH({ iStim: 20, gNaScale: 0.2, mode: 0 })
    expect(ttx10.fired).toBe(false)
    expect(ttx10.vPeak).toBeCloseTo(-58.21, 2)
    expect(ttx20.fired).toBe(false)
    expect(ttx20.vPeak).toBeCloseTo(-50.28, 2)
  })
})

describe('fast-subsystem V-nullcline manifold and refractory period', () => {
  it('satisfies dV/dt = 0 on the closed-form V-nullcline and scales its fold inversely with gNaScale', () => {
    for (const gNaScale of [0.2, 0.6, 1.0]) {
      for (const n of [0.32, 0.5, 0.7]) {
        for (const V of [-45, -20, 0, 25]) {
          const h = vNullclineH(V, n, gNaScale)
          expect(Number.isFinite(h)).toBe(true)
          const dV = derivatives({ V, m: mInf(V), h, n }, 0, gNaScale).V
          expect(Math.abs(dV)).toBeLessThan(1e-10)
        }
        const fold = vNullclineFold(n, gNaScale)
        expect(fold.h).toBeLessThanOrEqual(vNullclineH(fold.V - 0.1, n, gNaScale))
        expect(fold.h).toBeLessThanOrEqual(vNullclineH(fold.V + 0.1, n, gNaScale))
      }
    }
    // Exact inverse scaling of h_fold with gNaScale: blocking 80% of Na⁺ channels multiplies h_fold by 5.
    const f1 = vNullclineFold(0.65, 1.0)
    const f02 = vNullclineFold(0.65, 0.2)
    expect(f02.V).toBeCloseTo(f1.V, 4)
    expect(f02.h).toBeCloseTo(5 * f1.h, 8)
  })

  it('blocks a paired pulse at +6 ms in the absolute refractory period and recovers monotonically', () => {
    const paired10 = simulateHH({ iStim: 10, gNaScale: 1.0, mode: 1 })
    expect(paired10.fired).toBe(true)
    expect(paired10.secondPulseFired).toBe(false)
    expect(paired10.secondPulseVPeak).toBeCloseTo(-73.03, 2)
    expect(paired10.secondPulseOnsetH).toBeCloseTo(0.213, 3)
    expect(paired10.secondPulseOnsetN).toBeCloseTo(0.629, 3)

    // Even doubling to 20 µA/cm² cannot break through at +6 ms delay.
    const paired20 = simulateHH({ iStim: 20, gNaScale: 1.0, mode: 1 })
    expect(paired20.fired).toBe(true)
    expect(paired20.secondPulseFired).toBe(false)
    expect(paired20.secondPulseVPeak).toBeCloseTo(-68.32, 2)

    // Absolute refractory at Δt₂ = 6 ms (even 150 µA/cm² fails), then relative recovery toward 6.92 µA/cm².
    expect(secondPulseThreshold(SECOND_PULSE_DELAY_MS, 10, 1.0)).toBeNull()
    const th7 = secondPulseThreshold(7, 10, 1.0) as number
    const th10 = secondPulseThreshold(10, 10, 1.0) as number
    const th12 = secondPulseThreshold(12, 10, 1.0) as number
    const th15 = secondPulseThreshold(15, 10, 1.0) as number
    expect(th7).toBeCloseTo(101.3, 0)
    expect(th10).toBeCloseTo(30.6, 0)
    expect(th12).toBeCloseTo(17.7, 0)
    expect(th15).toBeCloseTo(9.1, 0)
    expect(th7).toBeGreaterThan(th10)
    expect(th10).toBeGreaterThan(th12)
    expect(th12).toBeGreaterThan(th15)
    expect(th15).toBeGreaterThan(pulseThreshold(1.0) as number)
  })

  it('caches simulations, produces a subthreshold ghost loop and interpolates samples cleanly', () => {
    const a = simulateHH({ iStim: 10, gNaScale: 1.0, mode: 0 })
    const b = simulateHH({ iStim: 10, gNaScale: 1.0, mode: 0 })
    expect(b).toBe(a)

    const ghost = subthresholdGhost(1.0)
    expect(Math.max(...ghost.map(p => p.V))).toBeLessThan(0)
    expect(Math.max(...ghost.map(p => p.V))).toBeGreaterThan(-60)

    expect(timeOfFraction(0)).toBe(0)
    expect(timeOfFraction(0.5)).toBe(VIEW_MS / 2)
    expect(timeOfFraction(1)).toBe(VIEW_MS)
    const exact = sampleAtTime(a, PULSE_START_MS)
    expect(exact.V).toBeCloseTo(a.rest.V, 10)
    const mid = sampleAtTime(a, 3.51)
    expect(mid.V).toBeCloseTo(0.5 * (sampleAtTime(a, 3.50).V + sampleAtTime(a, 3.52).V), 12)
  })
})
