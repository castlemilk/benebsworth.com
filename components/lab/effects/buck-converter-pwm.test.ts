import { describe, expect, it } from 'vitest'
import {
  BuckConverterPwm,
  OUTPUT_CAP_UF,
  SWITCH_FREQ_KHZ,
  controls,
  defaults,
  solveBuckSteadyState,
} from './buck-converter-pwm'

function makeMockCtx() {
  const state: Record<string, unknown> = { globalAlpha: 1 }
  return new Proxy(state, {
    get(target, key: string) {
      if (key === 'measureText') return (text: string) => ({ width: text.length * 6 })
      return key in target ? target[key] : () => {}
    },
  }) as unknown as CanvasRenderingContext2D
}

describe('buck-converter-pwm', () => {
  it('matches every default key to an in-range control', () => {
    const byKey = new Map(controls.map((c) => [c.key, c]))
    for (const [key, val] of Object.entries(defaults)) {
      const ctrl = byKey.get(key)
      expect(ctrl, `missing control for default "${key}"`).toBeDefined()
      if (ctrl?.type === 'range') {
        expect(typeof val).toBe('number')
        expect(val as number).toBeGreaterThanOrEqual(ctrl.min)
        expect(val as number).toBeLessThanOrEqual(ctrl.max)
      }
    }
  })

  it('solves Continuous Conduction Mode (CCM) exactly', () => {
    const st = solveBuckSteadyState(24, 0.44, 8, 100, SWITCH_FREQ_KHZ, OUTPUT_CAP_UF)
    expect(st.mode).toBe('CCM')
    expect(st.vOut).toBeCloseTo(24 * 0.44, 6)
    expect(st.iAvg).toBeCloseTo((24 * 0.44) / 8, 6)
    const expectedDeltaI = ((24 - 10.56) * 0.44) / (100e-6 * 50e3)
    expect(st.deltaIL).toBeCloseTo(expectedDeltaI, 6)
    expect(st.iMin).toBeGreaterThan(0)
    expect(st.iPeak - st.iMin).toBeCloseTo(st.deltaIL, 6)
    expect(st.d2).toBeCloseTo(0.56, 6)
    expect(st.d3).toBe(0)
    const expectedDeltaV = expectedDeltaI / (8 * 50e3 * 47e-6)
    expect(st.deltaVOut).toBeCloseTo(expectedDeltaV, 6)
  })

  it('solves Discontinuous Conduction Mode (DCM) with Vo > D*Vin and exact charge balance', () => {
    const st = solveBuckSteadyState(24, 0.44, 36, 40, SWITCH_FREQ_KHZ, OUTPUT_CAP_UF)
    expect(st.mode).toBe('DCM')
    expect(st.vOut).toBeGreaterThan(24 * 0.44)
    expect(st.vOut).toBeLessThan(24)
    expect(st.iMin).toBe(0)
    expect(st.d3).toBeGreaterThan(0)
    expect(0.44 + st.d2 + st.d3).toBeCloseTo(1.0, 6)

    // Average of triangular current pulse must equal load current Vo / R
    const iPulseAvg = 0.5 * st.iPeak * (0.44 + st.d2)
    expect(iPulseAvg).toBeCloseTo(st.vOut / 36, 5)
    expect(st.deltaVOut).toBeGreaterThan(0)
  })

  it('is continuous across the CCM/DCM boundary (K = 1 - D)', () => {
    // Choose R so K = 2 L f_s / R = 1 - D exactly:
    // D = 0.5 => K_crit = 0.5; L = 100uH, f_s = 50kHz => 2 L f_s = 10 => R_crit = 20 Ω
    const ccmEdge = solveBuckSteadyState(24, 0.5, 19.999, 100, 50, 47)
    const dcmEdge = solveBuckSteadyState(24, 0.5, 20.001, 100, 50, 47)
    expect(ccmEdge.mode).toBe('CCM')
    expect(dcmEdge.mode).toBe('DCM')
    expect(ccmEdge.vOut).toBeCloseTo(dcmEdge.vOut, 3)
    expect(ccmEdge.iAvg).toBeCloseTo(dcmEdge.iAvg, 3)
    expect(ccmEdge.iPeak).toBeCloseTo(dcmEdge.iPeak, 3)
    expect(ccmEdge.deltaVOut).toBeCloseTo(dcmEdge.deltaVOut, 4)
  })

  it.each([
    [360, 360, defaults],
    [640, 360, { ...defaults, loadR: 38, inductance: 40 }],
    [0, 0, defaults],
  ] as const)('renders cleanly at %d×%d', (w, h, params) => {
    const ctx = makeMockCtx()
    const renderer = BuckConverterPwm.createRenderer(ctx, { w, h, dpr: 1 }, { bg: '#fafafa', fg: '#111111' })
    for (let f = 0; f < 10; f++) {
      expect(() => renderer.step(f * 33, params)).not.toThrow()
    }
  })
})
