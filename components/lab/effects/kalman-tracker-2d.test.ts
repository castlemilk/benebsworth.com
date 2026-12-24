import { describe, expect, it } from 'vitest'
import {
  KalmanTracker2d,
  controls,
  defaults,
  ellipseAxes2x2,
  kalmanPredict2d,
  kalmanUpdate2d,
} from './kalman-tracker-2d'

function makeMockCtx() {
  const state: Record<string, unknown> = { globalAlpha: 1 }
  return new Proxy(state, {
    get(target, key: string) {
      if (key === 'measureText') return (text: string) => ({ width: text.length * 6 })
      return key in target ? target[key] : () => {}
    },
  }) as unknown as CanvasRenderingContext2D
}

describe('kalman-tracker-2d', () => {
  it('matches every default key to an in-range control', () => {
    const byKey = new Map(controls.map((c) => [c.key, c]))
    for (const [key, val] of Object.entries(defaults)) {
      const ctrl = byKey.get(key)
      expect(ctrl, `missing control for default "${key}"`).toBeDefined()
      if (ctrl?.type === 'range') {
        expect(typeof val).toBe('number')
        expect(val as number).toBeGreaterThanOrEqual(ctrl.min)
        expect(val as number).toBeLessThanOrEqual(ctrl.max)
      } else if (ctrl?.type === 'toggle') {
        expect(typeof val).toBe('boolean')
      }
    }
  })

  it('propagates constant-velocity state and symmetric growing covariance in kalmanPredict2d', () => {
    const x0 = [10, 20, 5, -3] as const
    const P0 = [
      16, 0, 0, 0,
      0, 16, 0, 0,
      0, 0, 4, 0,
      0, 0, 0, 4,
    ]
    const dt = 0.5
    const pred = kalmanPredict2d(x0, P0, dt, 2.0)

    expect(pred.x).toEqual([12.5, 18.5, 5, -3])
    // P_xx' = P_xx + dt^2 P_vv + q*dt^3/3 = 16 + 0.25*4 + 4*0.125/3
    expect(pred.P[0]).toBeCloseTo(16 + 1 + 0.5 / 3, 6)
    expect(pred.P[5]).toBeCloseTo(16 + 1 + 0.5 / 3, 6)
    // Symmetry check across all off-diagonals
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        expect(pred.P[r * 4 + c]).toBeCloseTo(pred.P[c * 4 + r], 10)
      }
    }
  })

  it('shrinks covariance and matches exact scalar Kalman gain in kalmanUpdate2d', () => {
    const xPrior = [100, 50, 2, 0] as const
    const pVar = 100
    const rSigma = 10 // rVar = 100 => exact gain K = 100 / (100 + 100) = 0.5
    const P = [
      pVar, 0, 0, 0,
      0, pVar, 0, 0,
      0, 0, 25, 0,
      0, 0, 0, 25,
    ]
    const upd = kalmanUpdate2d(xPrior, P, [120, 30], rSigma)
    expect(upd.x[0]).toBeCloseTo(110, 6)
    expect(upd.x[1]).toBeCloseTo(40, 6)
    expect(upd.P[0]).toBeCloseTo(50, 6)
    expect(upd.P[5]).toBeCloseTo(50, 6)
    expect(upd.gainTrace).toBeCloseTo(1.0, 6)
  })

  it('computes exact 2σ ellipse semi-axes and orientation in ellipseAxes2x2', () => {
    const iso = ellipseAxes2x2(25, 0, 25)
    expect(iso.major).toBeCloseTo(10, 6)
    expect(iso.minor).toBeCloseTo(10, 6)

    const diag = ellipseAxes2x2(100, 0, 16)
    expect(diag.major).toBeCloseTo(20, 6)
    expect(diag.minor).toBeCloseTo(8, 6)
    expect(diag.angle).toBeCloseTo(0, 6)

    // [[10, 6], [6, 10]] has eigenvalues 16 and 4, rotated by +45° (π/4)
    const rot = ellipseAxes2x2(10, 6, 10)
    expect(rot.major).toBeCloseTo(8, 6)
    expect(rot.minor).toBeCloseTo(4, 6)
    expect(rot.angle).toBeCloseTo(Math.PI / 4, 6)
  })

  it('inflates the 2σ ellipse during prediction-only coasting and snaps tight on update', () => {
    let x: [number, number, number, number] = [0, 0, 40, 20]
    let P = [
      25, 0, 0, 0,
      0, 25, 0, 0,
      0, 0, 100, 0,
      0, 0, 0, 100,
    ]
    const initialMajor = ellipseAxes2x2(P[0], P[1], P[5]).major
    for (let k = 0; k < 12; k++) {
      const pred = kalmanPredict2d(x, P, 0.1, 40)
      x = pred.x
      P = pred.P
    }
    const coastMajor = ellipseAxes2x2(P[0], P[1], P[5]).major
    expect(coastMajor).toBeGreaterThan(initialMajor * 2)

    const upd = kalmanUpdate2d(x, P, [x[0] + 5, x[1] - 5], 15)
    const lockedMajor = ellipseAxes2x2(upd.P[0], upd.P[1], upd.P[5]).major
    expect(lockedMajor).toBeLessThan(coastMajor * 0.6)
  })

  it.each([
    [360, 360, false],
    [640, 360, true],
    [0, 0, false],
  ] as const)('renders cleanly at %d×%d (dropout=%s)', (w, h, dropout) => {
    const ctx = makeMockCtx()
    const renderer = KalmanTracker2d.createRenderer(ctx, { w, h, dpr: 1 }, { bg: '#0a0a0c', fg: '#ececf0' })
    const params = { ...defaults, dropout }
    for (let f = 0; f < 40; f++) {
      expect(() => renderer.step(f * 40, params)).not.toThrow()
    }
  })
})
