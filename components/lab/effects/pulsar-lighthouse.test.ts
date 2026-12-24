import { describe, expect, it } from 'vitest'
import {
  PulsarLighthouse,
  controls,
  defaults,
  dispersionDelayMs,
  pulsarBeamIntensity,
} from './pulsar-lighthouse'
import type { ControlSpec, EffectTheme } from '@/lib/lab/types'

function mockCtx() {
  const state: Record<string, unknown> = { globalAlpha: 1 }
  const stack: Record<string, unknown>[] = []
  let textCount = 0
  const grad = { addColorStop: () => {} }
  const ctx = new Proxy(state, {
    get(target, key: string) {
      if (key === 'arc') {
        return (_x: number, _y: number, r: number) => {
          if (!Number.isFinite(r) || r < 0) throw new Error(`Invalid arc radius: ${r}`)
        }
      }
      if (key === 'createLinearGradient' || key === 'createRadialGradient') return () => grad
      if (key === 'fillText') {
        return () => {
          textCount++
        }
      }
      if (key === 'measureText') return (t: string) => ({ width: t.length * 6 })
      if (key === 'save') return () => stack.push({ ...target })
      if (key === 'restore') return () => Object.assign(target, stack.pop() ?? {})
      return key in target ? target[key] : () => {}
    },
  }) as unknown as CanvasRenderingContext2D
  return { ctx, getTextCount: () => textCount }
}

function assertControlMatches(control: ControlSpec, val: unknown) {
  if (control.type === 'range') {
    expect(typeof val).toBe('number')
    expect(val as number).toBeGreaterThanOrEqual(control.min)
    expect(val as number).toBeLessThanOrEqual(control.max)
  } else if (control.type === 'select') {
    expect(control.options.some(o => o.value === val)).toBe(true)
  } else if (control.type === 'toggle') {
    expect(typeof val).toBe('boolean')
  }
}

describe('pulsar-lighthouse', () => {
  it('computes exact cold-plasma dispersion delay Δt ∝ DM · (ν⁻² − ν_ref⁻²)', () => {
    // Zero delay at reference frequency or DM = 0
    expect(dispersionDelayMs(45, 1400, 1400)).toBe(0)
    expect(dispersionDelayMs(0, 600, 1400)).toBe(0)

    // Linear in DM
    const d1 = dispersionDelayMs(30, 600, 1400)
    const d2 = dispersionDelayMs(60, 600, 1400)
    expect(d1).toBeGreaterThan(0)
    expect(d2).toBeCloseTo(2 * d1, 8)

    // Lower frequency trails behind higher frequency (inverse-square scaling)
    const dLow = dispersionDelayMs(45, 600, 1400)
    const dMid = dispersionDelayMs(45, 1000, 1400)
    expect(dLow).toBeGreaterThan(dMid)
    expect(dLow).toBeCloseTo(423.348, 2)
  })

  it('produces a single pulse at moderate obliquity and an interpulse near orthogonal tilt', () => {
    // Exact alignment at phase = 0 when α = ζ
    expect(pulsarBeamIntensity(0, 45, 45)).toBeCloseTo(1, 3)
    // Opposite phase at α = 45°, ζ = 45° has negligible interpulse (poles 90° apart)
    expect(pulsarBeamIntensity(0.5, 45, 45)).toBeLessThan(0.01)

    // Near orthogonal rotator (α = 85°, ζ = 85°): bright main pulse AND strong interpulse at φ = 0.5
    const main = pulsarBeamIntensity(0, 85, 85)
    const inter = pulsarBeamIntensity(0.5, 85, 85)
    const offPulse = pulsarBeamIntensity(0.25, 85, 85)
    expect(main).toBeGreaterThan(0.95)
    expect(inter).toBeGreaterThan(0.5)
    expect(offPulse).toBeLessThan(0.02)
  })

  it('matches every default key with an in-range control', () => {
    for (const [key, val] of Object.entries(defaults)) {
      const ctrl = controls.find(c => c.key === key)
      expect(ctrl).toBeDefined()
      assertControlMatches(ctrl!, val)
    }
  })

  it('renders cleanly across themes, obliquities, narrow 360px layout, and tiny sizes', () => {
    const themes: EffectTheme[] = [
      { bg: '#0a0a0c', fg: '#ececf0' },
      { bg: '#faf9f5', fg: '#16161a' },
    ]
    for (const theme of themes) {
      const { ctx, getTextCount } = mockCtx()
      const r = PulsarLighthouse.createRenderer(ctx, { w: 360, h: 360, dpr: 1 }, theme)
      for (let f = 0; f < 30; f++) {
        r.step(f * 33, { ...defaults, obliquity: f < 15 ? 45 : 85, showField: f % 2 === 0 })
      }
      expect(getTextCount()).toBeGreaterThan(0)
    }

    const { ctx, getTextCount } = mockCtx()
    PulsarLighthouse.createRenderer(ctx, { w: 20, h: 20, dpr: 1 }).step(16, defaults)
    expect(getTextCount()).toBe(0)
  })
})
