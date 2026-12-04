import { describe, expect, it } from 'vitest'
import { chainMode, kelvinMode, sites } from './shear-and-chain'

describe('viscous Kelvin harmonic', () => {
  it('reproduces the swing and symmetric inviscid gain at equal and opposite tilt', () => {
    expect(kelvinMode(3, 100, 3).gain).toBeCloseTo(10 * Math.exp(-0.24), 12)
    expect(kelvinMode(3, 10, 3).gain).toBeCloseTo(10 * Math.exp(-2.4), 12)
    expect(kelvinMode(3, 100, 6).gain).toBeCloseTo(Math.exp(-0.48), 12)
    expect(kelvinMode(3, 100, 0).gain).toBe(1)
  })
  it('agrees with independent midpoint integration of the viscous decay rate', () => {
    for (const a of [1, 3, 5]) for (const t of [0.25, a, 2 * a]) {
      const dt = t / 4000
      let cost = 0
      for (let j = 0; j < 4000; j++) cost += dt * (1 + (a - (j + 0.5) * dt) ** 2)
      expect(kelvinMode(a, 45, t).amplitude).toBeCloseTo(Math.exp(-cost / 45), 7)
    }
  })
})

describe('finite Hatano–Nelson chain', () => {
  it('satisfies the complex eigenvector equation including the two end sites', () => {
    for (const g of [-0.7, 0, 0.35, 0.7]) for (const open of [false, true]) for (const m of [1, 9, 16, 32]) {
      const { re, im, profile } = chainMode(g, open, m)
      const site = (i: number) => open ? profile[i] ?? { re: 0, im: 0 } : profile[(i + sites) % sites]
      profile.forEach((v, i) => {
        const l = site(i - 1), r = site(i + 1)
        expect(Math.exp(g) * l.re + Math.exp(-g) * r.re).toBeCloseTo(re * v.re - im * v.im, 10)
        expect(Math.exp(g) * l.im + Math.exp(-g) * r.im).toBeCloseTo(re * v.im + im * v.re, 10)
      })
      for (const key of ['right', 'bulk'] as const) expect(profile.reduce((s, v) => s + v[key], 0)).toBeCloseTo(1, 12)
    }
  })
  it('reflects the right mode while preserving the open eigenvalue and biorthogonal density', () => {
    const left = chainMode(-0.35, true, 9), right = chainMode(0.35, true, 9)
    expect(left.re).toBe(right.re)
    expect(right.re).toBeCloseTo(1.309721468, 8)
    expect(right.centre).toBeCloseTo(31.13893282, 7)
    expect(left.centre + right.centre).toBeCloseTo(33, 12)
    right.profile.forEach((v, i) => {
      expect(v.bulk).toBe(left.profile[i].bulk)
      expect(v.right).toBeCloseTo(left.profile[sites - 1 - i].right, 12)
    })
    expect(chainMode(0.35, false, 9).centre).toBeCloseTo(16.5)
  })
})
