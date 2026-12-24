import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { PcaVarianceEllipsoidDiagram } from '../../../../components/lab/spatial/diagrams/pca-variance-ellipsoid'
import {
  BASE_TILT_DEG,
  DEG,
  POINT_COUNT,
  WHITENED_CLOUD,
  analyticEigenvalues,
  cross,
  dot,
  empiricalCovariance,
  fixed,
  matVec,
  pcaState,
} from '../models/pca-variance-ellipsoid'
import type { SpatialFrame, SpatialParams, Vec3 } from '../types'
import { STAGE_LIMIT, START, WORLD_SCALE, lesson, stills, toWorld } from './pca-variance-ellipsoid'

const TAU = 2 * Math.PI

const presets = lesson.presets.map(preset => ({ ...lesson.defaults, ...preset.params }))
const states: SpatialParams[] = [lesson.defaults, ...presets]
for (const control of lesson.controls) {
  for (const value of [control.min, control.max]) states.push({ ...lesson.defaults, [control.key]: value })
}
states.push(
  { rho: 0.96, sigma3: 0.05, tilt: -60 },
  { rho: 0.96, sigma3: 1.0, tilt: 60 },
  { rho: 0, sigma3: 0.05, tilt: 30 },
  { rho: 0.5, sigma3: 0.5, tilt: -44 },
)

const fractions = [0, 0.25, START, 0.75, 1]
const text = (params: SpatialParams, fraction: number) =>
  lesson.readouts(params, fraction).map(item => `${item.label}: ${item.value}`).join('\n')
const stateOf = (params: SpatialParams, fraction: number) =>
  pcaState({ rho: params.rho, sigma3: params.sigma3, tiltDeg: params.tilt }, fraction)
const vertices = (frame: SpatialFrame): Vec3[] => [
  ...frame.lines.flatMap(line => line.points),
  ...(frame.points ?? []).map(point => point.position),
  ...(frame.surfaces ?? []).flatMap(surface => surface.vertices),
]

describe('PCA and the covariance ellipsoid lesson', () => {
  it('defines valid lesson metadata, controls, presets, stops, timelineLabel and camera', () => {
    expect(lesson.slug).toBe('pca-variance-ellipsoid')
    expect(lesson.blogSlug).toBe('why-rotating-your-axes-drops-half-your-dimensions-for-free')
    expect(lesson.category).toBe('ai')
    expect(lesson.accent).toBe('#f472b6')
    expect(lesson.diagram).toBe(PcaVarianceEllipsoidDiagram)
    expect(lesson.controls).toHaveLength(3)
    expect(lesson.presets).toHaveLength(4)
    expect(lesson.stops?.length).toBe(4)
    expect(lesson.inspectionStart).toBe(START)
    expect(lesson.stops?.some(stop => stop.fraction === START)).toBe(true)
    expect(lesson.timelineLabel?.startsWith('Animation timeline')).toBe(true)
    expect(lesson.cameraDistance).toBeGreaterThanOrEqual(5)
    expect(lesson.cameraDistance).toBeLessThanOrEqual(12)
    expect(lesson.legend.length).toBeGreaterThanOrEqual(5)
    expect(lesson.explanation.length).toBeGreaterThan(200)
    expect(lesson.limitation.length).toBeGreaterThan(200)
  })

  it('keeps defaults and presets inside control bounds on whole steps, and first slider at max changes build(params, 2π)', () => {
    for (const control of lesson.controls) {
      expect(control.max).toBeGreaterThan(control.min)
      for (const params of [lesson.defaults, ...presets]) {
        expect(params[control.key]).toBeGreaterThanOrEqual(control.min)
        expect(params[control.key]).toBeLessThanOrEqual(control.max)
        const steps = (params[control.key] - control.min) / control.step
        expect(Math.abs(steps - Math.round(steps))).toBeLessThan(1e-9)
      }
    }
    expect(Object.keys(lesson.defaults).sort()).toEqual(lesson.controls.map(c => c.key).sort())
    expect(presets[0]).toEqual(lesson.defaults)

    const first = lesson.controls[0]
    expect(lesson.defaults[first.key]).toBeLessThan(first.max)
    const atMax = { ...lesson.defaults, [first.key]: first.max }
    expect(text(atMax, START)).not.toBe(text(lesson.defaults, START))
    expect(JSON.stringify(lesson.build(atMax, TAU))).not.toBe(JSON.stringify(lesson.build(lesson.defaults, TAU)))
  })

  it('builds a zero-mean Cholesky-whitened base cloud with exact identity covariance', () => {
    expect(WHITENED_CLOUD).toHaveLength(POINT_COUNT)
    const mean: Vec3 = [0, 0, 0]
    for (const p of WHITENED_CLOUD) {
      mean[0] += p[0]
      mean[1] += p[1]
      mean[2] += p[2]
    }
    expect(mean[0] / POINT_COUNT).toBeCloseTo(0, 13)
    expect(mean[1] / POINT_COUNT).toBeCloseTo(0, 13)
    expect(mean[2] / POINT_COUNT).toBeCloseTo(0, 13)

    const cov = empiricalCovariance(WHITENED_CLOUD)
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) {
        expect(cov[i][j]).toBeCloseTo(i === j ? 1 : 0, 13)
      }
    }
  })

  it('verifies Jacobi eigendecomposition, Pythagorean variance conservation, and 2D PCA vs OLS formulas independently', () => {
    for (const params of states) {
      const state = stateOf(params, START)
      const { sigma, eigen } = state
      const expected = analyticEigenvalues(params.rho, params.sigma3)

      // 1. Exact agreement with analytic eigenvalues {1+ρ, 1−ρ, σ₃²}.
      for (let k = 0; k < 3; k++) {
        expect(eigen.values[k]).toBeCloseTo(expected[k], 11)
      }

      // 2. Eigenvector equation Σ v_k = λ_k v_k and right-handed orthonormality.
      for (let k = 0; k < 3; k++) {
        const vk = eigen.vectors[k]
        const sv = matVec(sigma, vk)
        for (let axis = 0; axis < 3; axis++) {
          expect(sv[axis]).toBeCloseTo(eigen.values[k] * vk[axis], 11)
        }
        for (let j = 0; j < 3; j++) {
          expect(dot(vk, eigen.vectors[j])).toBeCloseTo(k === j ? 1 : 0, 12)
        }
      }
      const det = dot(eigen.vectors[0], cross(eigen.vectors[1], eigen.vectors[2]))
      expect(det).toBeCloseTo(1, 12)

      // 3. Pythagorean variance conservation: projected variance + orthogonal MSE = tr(Σ) = λ₁ + λ₂ + λ₃.
      expect(state.totalVariance).toBeCloseTo(2 + params.sigma3 * params.sigma3, 12)
      expect(state.projectedVariance + state.orthogonalMse).toBeCloseTo(state.totalVariance, 12)
      expect(state.orthogonalMse).toBeGreaterThanOrEqual(state.optimalMse - 1e-12)

      // 4. Closed-form tilt MSE = λ₁ sin²(Δθ) + λ₃ cos²(Δθ).
      const rad = params.tilt * DEG
      const closedMse = eigen.values[0] * Math.sin(rad) ** 2 + eigen.values[2] * Math.cos(rad) ** 2
      expect(state.orthogonalMse).toBeCloseTo(closedMse, 11)

      // 5. 2D slice exact PCA orthogonal vs OLS vertical identities.
      expect(state.slice.pcaOrthogonalMse).toBeCloseTo(1 - params.rho, 12)
      expect(state.slice.pcaVerticalMse).toBeCloseTo(2 * (1 - params.rho), 12)
      expect(state.slice.olsSlope).toBeCloseTo(params.rho, 12)
      expect(state.slice.olsVerticalMse).toBeCloseTo(1 - params.rho * params.rho, 12)
      expect(state.slice.olsOrthogonalMse).toBeCloseTo(
        (1 - params.rho * params.rho) / (1 + params.rho * params.rho),
        12,
      )
      expect(state.slice.pcaOrthogonalMse).toBeLessThanOrEqual(state.slice.olsOrthogonalMse + 1e-12)
      expect(state.slice.olsVerticalMse).toBeLessThanOrEqual(state.slice.pcaVerticalMse + 1e-12)
    }
  })

  it('matches all worked headline numbers for entry and every preset', () => {
    // Entry / Aligned PCA plane (optimal): ρ = 0.85, σ₃ = 0.25, Δθ = 0°
    const entry = stateOf(lesson.defaults, START)
    expect(entry.eigen.values.map(v => fixed(v, 4))).toEqual(['1.8500', '0.1500', '0.0625'])
    expect(fixed(entry.totalVariance, 4)).toBe('2.0625')
    expect(fixed(entry.capturedRatio * 100, 2)).toBe('96.97')
    expect(fixed(entry.pc1Ratio * 100, 2)).toBe('89.70')
    expect(fixed(entry.orthogonalMse, 4)).toBe('0.0625')
    const expectedRawZ = 1.85 * Math.sin(BASE_TILT_DEG * DEG) ** 2 + 0.0625 * Math.cos(BASE_TILT_DEG * DEG) ** 2
    expect(entry.rawZDropMse).toBeCloseTo(expectedRawZ, 12)
    expect(fixed(entry.rawZDropMse, 4)).toBe('0.3818')
    expect(fixed(entry.rawZDropMse / entry.optimalMse, 2)).toBe('6.11')
    expect(fixed(entry.slice.pcaOrthogonalMse, 4)).toBe('0.1500')
    expect(fixed(entry.slice.olsVerticalMse, 4)).toBe('0.2775')
    expect(fixed(entry.slice.olsOrthogonalMse, 4)).toBe('0.1611')
    expect(fixed(entry.slice.pcaVerticalMse, 4)).toBe('0.3000')

    const entryText = text(lesson.defaults, START)
    expect(entryText).toContain('1.8500, 0.1500, 0.0625 (tr 2.0625)')
    expect(entryText).toContain('96.97% (2.0000 of 2.0625; optimal 96.97%)')
    expect(entryText).toContain('0.0625 (3.03% lost; raw x₃-drop 0.3818)')
    expect(entryText).toContain('PCA 0.1500 vs OLS 0.2775 (slope 0.85)')

    // Tilted 40° (lost variance)
    const tilted = stateOf(presets[1], START)
    expect(fixed(tilted.capturedRatio * 100, 2)).toBe('61.16')
    expect(fixed(tilted.projectedVariance, 4)).toBe('1.2614')
    expect(fixed(tilted.orthogonalMse, 4)).toBe('0.8011')
    expect(text(presets[1], START)).toContain('61.16% (1.2614 of 2.0625; optimal 96.97%)')
    expect(text(presets[1], START)).toContain('0.8011 (38.84% lost; raw x₃-drop 0.3818)')

    // Nearly flat pancake (σ3 = 0.10)
    const pancake = stateOf(presets[2], START)
    expect(fixed(pancake.totalVariance, 4)).toBe('2.0100')
    expect(fixed(pancake.capturedRatio * 100, 2)).toBe('99.50')
    expect(fixed(pancake.orthogonalMse, 4)).toBe('0.0100')
    expect(text(presets[2], START)).toContain('1.8500, 0.1500, 0.0100 (tr 2.0100)')
    expect(text(presets[2], START)).toContain('99.50% (2.0000 of 2.0100; optimal 99.50%)')

    // Isotropic cloud (ρ = 0, σ3 = 1)
    const iso = stateOf(presets[3], START)
    expect(fixed(iso.totalVariance, 4)).toBe('3.0000')
    expect(fixed(iso.capturedRatio * 100, 2)).toBe('66.67')
    expect(fixed(iso.orthogonalMse, 4)).toBe('1.0000')
    expect(text(presets[3], START)).toContain('1.0000, 1.0000, 1.0000 (tr 3.0000)')
    expect(text(presets[3], START)).toContain('66.67% (2.0000 of 3.0000; optimal 66.67%)')
  })

  it('keeps all drawn geometry finite, inside ±3 world units, within budgets, and using only legend colours', () => {
    const legendColors = new Set(lesson.legend.map(entry => entry.color))
    expect(legendColors.size).toBe(lesson.legend.length)

    for (const params of states) {
      for (const fraction of fractions) {
        const frame = lesson.build(params, fraction * TAU)
        const all = vertices(frame)
        expect(all.length).toBeGreaterThan(200)
        let maxCoord = 0
        for (const v of all) {
          if (!v.every(Number.isFinite)) maxCoord = Infinity
          maxCoord = Math.max(maxCoord, Math.abs(v[0]), Math.abs(v[1]), Math.abs(v[2]))
        }
        expect(maxCoord).toBeLessThanOrEqual(STAGE_LIMIT + 1e-6)
        expect(frame.lines.every(line => line.points.length >= 2)).toBe(true)
        const triangles = (frame.surfaces ?? []).reduce((sum, s) => sum + s.indices.length / 3, 0)
        expect(triangles).toBeLessThanOrEqual(1200)
        const allInLegend = [
          ...frame.lines.map(l => l.color),
          ...(frame.points ?? []).map(p => p.color),
          ...(frame.surfaces ?? []).map(s => s.color),
        ].every(color => legendColors.has(color))
        expect(allInLegend).toBe(true)
      }
    }

    // Entry frame displays every legend colour and properly orients the coordinate mapping.
    const entryFrame = lesson.build(lesson.defaults, START * TAU)
    const used = new Set([
      ...entryFrame.lines.map(l => l.color),
      ...(entryFrame.points ?? []).map(p => p.color),
      ...(entryFrame.surfaces ?? []).map(s => s.color),
    ])
    for (const item of lesson.legend) expect(used.has(item.color)).toBe(true)

    const ex = toWorld([1, 0, 0])
    const ey = toWorld([0, 1, 0])
    const ez = toWorld([0, 0, 1])
    expect(dot(ex, cross(ey, ez))).toBeCloseTo(WORLD_SCALE ** 3, 12)
  })

  it('is deterministic, fast (< 8 ms/tick), and renders an accessible plate and three stills', () => {
    expect(JSON.stringify(lesson.build(lesson.defaults, START * TAU))).toBe(
      JSON.stringify(lesson.build(lesson.defaults, START * TAU)),
    )
    expect(JSON.stringify(lesson.build(lesson.defaults, 0))).not.toBe(
      JSON.stringify(lesson.build(lesson.defaults, TAU)),
    )

    lesson.build(lesson.defaults, START * TAU)
    const t0 = performance.now()
    for (let i = 0; i < 25; i++) {
      const f = i / 25
      lesson.build(lesson.defaults, f * TAU)
      lesson.readouts(lesson.defaults, f)
    }
    expect((performance.now() - t0) / 25).toBeLessThan(8)

    expect(stills).toHaveLength(3)
    expect(stills.filter(s => s.kind === 'scene')).toHaveLength(2)
    expect(stills.filter(s => s.kind === 'plate')).toHaveLength(1)
    expect(new Set(stills.map(s => s.name)).size).toBe(3)

    const svg = renderToStaticMarkup(createElement(PcaVarianceEllipsoidDiagram, { params: lesson.defaults, fraction: START }))
    expect(svg).not.toMatch(/NaN|Infinity|undefined/)
    expect(svg).toContain('role="img"')
    expect(svg).toContain('<title>')
    expect(svg).toContain('96.97%')
    expect(svg).toContain('0.0625')
    expect(svg).toContain('0.1500')
    expect(svg).toContain('0.2775')
  })
})
