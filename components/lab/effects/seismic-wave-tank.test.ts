import { describe, expect, it } from 'vitest'
import {
  SeismicWaveTank,
  controls,
  defaults,
  rickerWavelet,
  snellCriticalAngleDeg,
} from './seismic-wave-tank'
import type { EffectTheme } from '@/lib/lab/types'

function createMockCtx() {
  const state: Record<string, unknown> = { globalAlpha: 1 }
  let putImageCalls = 0
  const texts: string[] = []
  const ctx = new Proxy(state, {
    get(target, key: string) {
      if (key === 'createImageData') {
        return (w: number, h: number) => ({
          width: w,
          height: h,
          data: new Uint8ClampedArray(w * h * 4),
        })
      }
      if (key === 'putImageData') {
        return () => {
          putImageCalls++
        }
      }
      if (key === 'measureText') {
        return (text: string) => ({ width: text.length * 6 })
      }
      if (key === 'fillText') {
        return (text: string, x: number, y: number) => {
          if (!Number.isFinite(x) || !Number.isFinite(y)) throw new Error('Non-finite text coord')
          texts.push(text)
        }
      }
      if (key === 'arc') {
        return (x: number, y: number, r: number) => {
          if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(r) || r < 0) {
            throw new Error('Invalid arc args')
          }
        }
      }
      if (key === 'moveTo' || key === 'lineTo') {
        return (x: number, y: number) => {
          if (!Number.isFinite(x) || !Number.isFinite(y)) throw new Error('Non-finite path point')
        }
      }
      return key in target ? target[key] : () => {}
    },
  }) as unknown as CanvasRenderingContext2D
  return {
    ctx,
    texts,
    get putImageCalls() {
      return putImageCalls
    },
  }
}

describe('seismic-wave-tank helpers', () => {
  it('computes Snell critical angle when lower layer is faster', () => {
    expect(snellCriticalAngleDeg(1.0, 2.0)).toBeCloseTo(30, 6)
    expect(snellCriticalAngleDeg(1.0, Math.SQRT2)).toBeCloseTo(45, 5)
    expect(snellCriticalAngleDeg(1.0, 1.65)).toBeCloseTo(
      (Math.asin(1 / 1.65) * 180) / Math.PI,
      6,
    )
  })

  it('returns null when no critical angle exists', () => {
    expect(snellCriticalAngleDeg(1.0, 1.0)).toBeNull()
    expect(snellCriticalAngleDeg(1.0, 0.7)).toBeNull()
    expect(snellCriticalAngleDeg(0, 1.5)).toBeNull()
    expect(snellCriticalAngleDeg(-1, 1.5)).toBeNull()
  })

  it('evaluates zero-phase Ricker wavelet properties accurately', () => {
    expect(rickerWavelet(0, 0.2)).toBeCloseTo(1, 6)
    // Symmetric even function
    expect(rickerWavelet(1.3, 0.2)).toBeCloseTo(rickerWavelet(-1.3, 0.2), 6)
    // Negative side-lobes around t = sqrt(3/2) / (pi * f0)
    const f0 = 0.2
    const tMin = Math.sqrt(1.5) / (Math.PI * f0)
    expect(rickerWavelet(tMin, f0)).toBeCloseTo(-2 * Math.exp(-1.5), 6)
    // Decays to zero far from origin
    expect(Math.abs(rickerWavelet(25, f0))).toBeLessThan(1e-6)
  })
})

describe('SeismicWaveTank contract & CFL stability', () => {
  it('matches every default key to an in-range control', () => {
    const byKey = new Map(controls.map((c) => [c.key, c]))
    for (const [key, val] of Object.entries(defaults)) {
      const ctrl = byKey.get(key)
      expect(ctrl).toBeDefined()
      if (ctrl && ctrl.type === 'range') {
        expect(typeof val).toBe('number')
        expect(val as number).toBeGreaterThanOrEqual(ctrl.min)
        expect(val as number).toBeLessThanOrEqual(ctrl.max)
      }
    }
  })

  it('remains CFL-stable at maximum velocityRatio, dipping Moho, and minimum damping', () => {
    const mock = createMockCtx()
    const renderer = SeismicWaveTank.createRenderer(mock.ctx, { w: 280, h: 180, dpr: 1 })
    const extremeParams = {
      velocityRatio: 2.2,
      interfaceDepth: 0.35,
      dipAngle: 20,
      damping: 0.001,
    }
    for (let f = 0; f < 180; f++) {
      renderer.step(f * 16, extremeParams)
    }
    expect(mock.putImageCalls).toBe(180)
  }, 15_000)

  it.each<[number, number, EffectTheme]>([
    [640, 360, { bg: '#0a0a0c', fg: '#ececf0' }],
    [360, 360, { bg: '#f6f4ef', fg: '#18181b' }],
    [136, 102, { bg: '#0a0a0c', fg: '#ececf0' }],
    [4, 4, { bg: '#0a0a0c', fg: '#ececf0' }],
  ])('renders cleanly at %d×%d without throwing', (w, h, theme) => {
    const mock = createMockCtx()
    const renderer = SeismicWaveTank.createRenderer(mock.ctx, { w, h, dpr: 1 }, theme)
    for (let f = 0; f < 20; f++) {
      renderer.step(f * 16, defaults)
    }
    if (w >= 8 && h >= 8) {
      expect(mock.putImageCalls).toBe(20)
    }
    if (w >= 360) {
      expect(mock.texts.some((t) => t.includes('θc='))).toBe(true)
    }
  })
})
