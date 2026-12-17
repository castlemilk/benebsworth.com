import { describe, expect, it } from 'vitest'
import {
  MAX_TAU,
  RAD_TO_DEG,
  STOP_FOUR_PI,
  STOP_PI,
  STOP_PI_HALF,
  STOP_TWO_PI,
  effectiveField,
  exactInversion,
  exactLabSpin,
  exactRotatingSpin,
  integrateBloch,
  labFieldRwa,
  lorentzianPeak,
  rabiState,
  staticFieldMaxInversion,
  tauOfFraction,
} from './larmor-rabi-resonance'

const dot = (a: [number, number, number], b: [number, number, number]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a: [number, number, number], b: [number, number, number]): [number, number, number] => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]
const norm = (a: [number, number, number]) => Math.hypot(a[0], a[1], a[2])

describe('Larmor-Rabi resonance numerical and analytical model', () => {
  it('conserves Bloch vector norm |S| = 1 and projection S′·n̂ = cos(α) in the rotating frame', () => {
    for (const detuning of [-3, -1, -0.5, 0, 0.5, 1, 2, 3]) {
      const eff = effectiveField(detuning)
      const cosAlpha = detuning / eff.omegaR
      expect(Math.cos(eff.tiltRad)).toBeCloseTo(cosAlpha, 12)
      expect(Math.sin(eff.tiltRad)).toBeCloseTo(1 / eff.omegaR, 12)
      for (const tau of [0, 0.4, Math.PI / 2, Math.PI, 2.3, 2 * Math.PI, 3.7 * Math.PI, MAX_TAU]) {
        const s = exactRotatingSpin(detuning, tau)
        expect(norm(s)).toBeCloseTo(1, 12)
        expect(dot(s, eff.axis)).toBeCloseTo(cosAlpha, 12)
        expect(exactInversion(detuning, tau)).toBeCloseTo(0.5 * (1 - s[2]), 12)
      }
    }
  })

  it('satisfies the rotating-frame and lab-frame Bloch ODEs dS/dτ = S × B by central finite difference', () => {
    const h = 1e-6
    for (const detuning of [-2.5, -1, 0, 1, 3]) {
      const eff = effectiveField(detuning)
      for (const tau of [0.3, 1.4, Math.PI, 5.1]) {
        // Rotating frame: dS'/dτ = S' × Ω_eff.
        const sPlus = exactRotatingSpin(detuning, tau + h)
        const sMinus = exactRotatingSpin(detuning, tau - h)
        const dsdt: [number, number, number] = [
          (sPlus[0] - sMinus[0]) / (2 * h),
          (sPlus[1] - sMinus[1]) / (2 * h),
          (sPlus[2] - sMinus[2]) / (2 * h),
        ]
        const rhs = cross(exactRotatingSpin(detuning, tau), eff.vector)
        for (let k = 0; k < 3; k++) expect(dsdt[k]).toBeCloseTo(rhs[k], 7)

        // Lab frame: dS/dτ = S × B_RWA(τ).
        const drive = 0.08
        const lPlus = exactLabSpin(detuning, drive, tau + h)
        const lMinus = exactLabSpin(detuning, drive, tau - h)
        const dldt: [number, number, number] = [
          (lPlus[0] - lMinus[0]) / (2 * h),
          (lPlus[1] - lMinus[1]) / (2 * h),
          (lPlus[2] - lMinus[2]) / (2 * h),
        ]
        const lrhs = cross(exactLabSpin(detuning, drive, tau), labFieldRwa(detuning, drive, tau))
        for (let k = 0; k < 3; k++) expect(dldt[k]).toBeCloseTo(lrhs[k], 6)
      }
    }
  })

  it('matches direct RK4 integration of the lab-frame Bloch equations to < 1e-5 over two full Rabi cycles', () => {
    for (const drive of [0.04, 0.08, 0.2]) {
      for (const detuning of [-3, -1, 0, 1, 3]) {
        const state = rabiState({ detuning, drive }, STOP_PI)
        expect(state.maxRk4Error).toBeLessThan(1e-5)
        expect(state.maxNormDrift).toBeLessThan(1e-6)
        expect(Math.hypot(
          state.spinLabRk4[0] - state.spinLabExact[0],
          state.spinLabRk4[1] - state.spinLabExact[1],
          state.spinLabRk4[2] - state.spinLabExact[2],
        )).toBeLessThan(1e-5)
      }
    }
    // Check 4th-order RK4 convergence when halving step size (error drops by ~16×).
    const coarse = integrateBloch(0, 0.08, MAX_TAU, 'rwa', 16)
    const fine = integrateBloch(0, 0.08, MAX_TAU, 'rwa', 32)
    const errOf = (samples: { tau: number; spin: [number, number, number] }[]) =>
      Math.max(...samples.map(s => {
        const ex = exactLabSpin(0, 0.08, s.tau)
        return Math.hypot(s.spin[0] - ex[0], s.spin[1] - ex[1], s.spin[2] - ex[2])
      }))
    const ratio = errOf(coarse.samples) / errOf(fine.samples)
    expect(ratio).toBeGreaterThan(14)
    expect(ratio).toBeLessThan(18)
  })

  it('verifies every worked number quoted in the essay and readouts', () => {
    // 1. Naive static field at B₁ / B₀ = 0.08.
    expect(staticFieldMaxInversion(0.08)).toBeCloseTo(0.0063593, 6) // 0.64%
    expect(Math.atan(0.08) * RAD_TO_DEG).toBeCloseTo(4.5739, 3) // 4.57°
    expect(staticFieldMaxInversion(0.04)).toBeCloseTo(0.0015974, 6) // 0.16%

    // 2. On resonance (Δ = 0, Ω₁/Ω₀ = 0.08): 100% flip at π-pulse after 6.25 Larmor turns.
    const onRes = rabiState({ detuning: 0, drive: 0.08 }, STOP_PI)
    expect(onRes.tau).toBeCloseTo(Math.PI, 12)
    expect(onRes.omega0).toBeCloseTo(12.5, 12)
    expect(onRes.larmorTurnsPerPi).toBeCloseTo(6.25, 12)
    expect(onRes.effective.omegaR).toBeCloseTo(1, 12)
    expect(onRes.effective.tiltDeg).toBeCloseTo(90, 12)
    expect(onRes.effective.peakInversion).toBeCloseTo(1, 12)
    expect(onRes.inversion).toBeCloseTo(1, 12)
    expect(onRes.spinRot[2]).toBeCloseTo(-1, 12)
    expect(onRes.spinLabExact[2]).toBeCloseTo(-1, 12)

    // π/2 pulse hits the equator (50.0% inversion); 2π and 4π return to |↑⟩ (0.0%).
    expect(rabiState({ detuning: 0, drive: 0.08 }, STOP_PI_HALF).inversion).toBeCloseTo(0.5, 12)
    expect(rabiState({ detuning: 0, drive: 0.08 }, STOP_TWO_PI).inversion).toBeCloseTo(0, 12)
    expect(rabiState({ detuning: 0, drive: 0.08 }, STOP_FOUR_PI).inversion).toBeCloseTo(0, 12)

    // 3. Half-maximum detuning Δ = Ω₁: peak inversion 50%, Ω_R = √2 Ω₁, α = 45°.
    const halfMax = rabiState({ detuning: 1, drive: 0.08 }, STOP_PI)
    expect(halfMax.effective.omegaR).toBeCloseTo(Math.SQRT2, 12)
    expect(halfMax.effective.tiltDeg).toBeCloseTo(45, 12)
    expect(halfMax.effective.peakInversion).toBeCloseTo(0.5, 12)
    // First peak at τ = π / √2 gives exact 50%.
    expect(exactInversion(1, Math.PI / Math.SQRT2)).toBeCloseTo(0.5, 12)
    // At τ = π the faster oscillation has already passed peak: 0.5 sin²(π / √2) ≈ 0.3166 (31.7%).
    expect(halfMax.inversion).toBeCloseTo(0.31656, 4)

    // Lorentzian FWHM = 2 Ω₁ (half-max at δ = ±1).
    expect(lorentzianPeak(-1)).toBeCloseTo(0.5, 12)
    expect(lorentzianPeak(1)).toBeCloseTo(0.5, 12)
    expect(lorentzianPeak(0)).toBeCloseTo(1, 12)

    // 4. Far detuned Δ = 3 Ω₁ (End of slider): peak 10.0%, Ω_R = √10 Ω₁ ≈ 3.162, α ≈ 18.4°.
    const far = rabiState({ detuning: 3, drive: 0.08 }, STOP_PI)
    expect(far.effective.omegaR).toBeCloseTo(Math.sqrt(10), 12)
    expect(far.effective.tiltDeg).toBeCloseTo(18.4349, 3)
    expect(far.effective.peakInversion).toBeCloseTo(0.1, 12)
    expect(far.inversion).toBeCloseTo(0.09367, 4)

    // 5. Negative detuning Δ = −Ω₁ tilts below the equator (α = 135°) with identical Lorentzian peak 50%.
    const neg = effectiveField(-1)
    expect(neg.tiltDeg).toBeCloseTo(135, 12)
    expect(neg.peakInversion).toBeCloseTo(0.5, 12)

    // 6. Very weak drive Ω₁/Ω₀ = 0.04: 12.5 Larmor turns per π-pulse, still 100% inversion.
    const weak = rabiState({ detuning: 0, drive: 0.04 }, STOP_PI)
    expect(weak.larmorTurnsPerPi).toBeCloseTo(12.5, 12)
    expect(weak.inversion).toBeCloseTo(1, 12)
  })

  it('reproduces the Bloch-Siegert resonance shift under a linearly polarised RF field beyond RWA', () => {
    // At weak drive r = 0.08, Bloch-Siegert shift is δω_BS = Ω₁²/(4 Ω₀) = 0.02 Ω₁,
    // so peak inversion at bare resonance (δ = 0) remains > 99.9%.
    const weakLin = integrateBloch(0, 0.08, Math.PI * 1.15, 'linear', 64)
    const weakPeak = Math.max(...weakLin.samples.map(s => s.inversion))
    expect(weakPeak).toBeGreaterThan(0.999)

    // Phase-averaged mean inversion over 5 Rabi cycles peaks at the Bloch-Siegert shifted
    // detuning δ_BS = −Ω₁/(4 Ω₀) = −r/4: at r = 0.40, δ_BS = −0.10 beats δ = −0.20, 0 and +0.10.
    const phaseAvgMean = (detuning: number, drive: number) => {
      const phases = [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2]
      let total = 0
      for (const phi0 of phases) {
        const { samples } = integrateBloch(detuning, drive, 10 * Math.PI, 'linear', 48, phi0)
        total += samples.reduce((sum, s) => sum + s.inversion, 0) / samples.length
      }
      return total / phases.length
    }
    const atShift = phaseAvgMean(-0.1, 0.4)
    expect(atShift).toBeGreaterThan(phaseAvgMean(-0.2, 0.4))
    expect(atShift).toBeGreaterThan(phaseAvgMean(0, 0.4))
    expect(phaseAvgMean(0, 0.4)).toBeGreaterThan(phaseAvgMean(0.1, 0.4))
  })

  it('clamps timeline fraction cleanly and caches repeated lookups', () => {
    expect(tauOfFraction(-0.5)).toBe(0)
    expect(tauOfFraction(1.5)).toBe(MAX_TAU)
    const a = rabiState({ detuning: 0, drive: 0.08 }, STOP_PI)
    const b = rabiState({ detuning: 0, drive: 0.08 }, STOP_PI)
    expect(a).toBe(b)
  })
})
