import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { EulerBucklingPitchforkDiagram } from '../../../../components/lab/spatial/diagrams/euler-buckling-pitchfork'
import {
  EI, GAMMA, LENGTH, bucklingState, completeEllipticK, criticalLoad, elasticaProfile,
  exactElasticaEquilibrium, fixed, foldLoad, potential, potentialCurvature, potentialSlope,
  solveEquilibria,
} from '../models/euler-buckling-pitchfork'
import type { SpatialFrame, SpatialParams, Vec3 } from '../types'
import { STAGE_LIMIT, START, lesson, stills } from './euler-buckling-pitchfork'

const TAU = 2 * Math.PI
const presets = lesson.presets.map(preset => ({ ...lesson.defaults, ...preset.params }))
const states: SpatialParams[] = [lesson.defaults, ...presets]
for (const control of lesson.controls) {
  for (const value of [control.min, control.max]) states.push({ ...lesson.defaults, [control.key]: value })
}
// Corners and cantilever cases across the parameter cube.
states.push(
  { loadRatio: 0.2, imperfection: 0, kFactor: 2.0 },
  { loadRatio: 1.0, imperfection: 0, kFactor: 1.0 },
  { loadRatio: 1.25, imperfection: 0, kFactor: 2.0 },
  { loadRatio: 1.6, imperfection: 0.08, kFactor: 1.0 },
  { loadRatio: 2.2, imperfection: 0.15, kFactor: 2.0 },
  { loadRatio: 2.2, imperfection: 0.15, kFactor: 0.5 },
)

const fractions = [0, 0.25, 0.4, 0.75, START, 1]
const text = (params: SpatialParams, fraction: number) =>
  lesson.readouts(params, fraction).map(item => `${item.label}: ${item.value}`).join('\n')
const vertices = (frame: SpatialFrame): Vec3[] => [
  ...frame.lines.flatMap(line => line.points),
  ...(frame.points ?? []).map(point => point.position),
  ...(frame.surfaces ?? []).flatMap(surface => surface.vertices),
]

describe('Euler buckling and pitchfork bifurcation lesson contract', () => {
  it('defines valid metadata, controls, presets, stops, timelineLabel and camera', () => {
    expect(lesson.slug).toBe('euler-buckling-pitchfork')
    expect(lesson.blogSlug).toBe('why-a-straight-ruler-snaps-sideways-at-one-exact-load')
    expect(lesson.category).toBe('physics')
    expect(lesson.accent).toBe('#b16cea')
    expect(lesson.diagram).toBe(EulerBucklingPitchforkDiagram)
    expect(lesson.timelineLabel?.startsWith('Animation timeline')).toBe(true)
    expect(lesson.controls).toHaveLength(3)
    expect(lesson.presets).toHaveLength(4)
    expect(lesson.stops).toHaveLength(4)
    expect(lesson.inspectionStart).toBe(START)
    expect(lesson.stops?.some(stop => stop.fraction === START)).toBe(true)
    for (const stop of lesson.stops ?? []) {
      expect(stop.fraction).toBeGreaterThanOrEqual(0)
      expect(stop.fraction).toBeLessThanOrEqual(1)
    }
    expect(lesson.cameraDistance).toBeGreaterThanOrEqual(5)
    expect(lesson.cameraDistance).toBeLessThanOrEqual(12)
    expect(lesson.legend.length).toBeGreaterThanOrEqual(5)
    expect(lesson.explanation.length).toBeGreaterThan(200)
    expect(lesson.limitation.length).toBeGreaterThan(200)
  })

  it('keeps defaults and presets inside control ranges on whole steps, and reacts to first slider at max', () => {
    for (const control of lesson.controls) {
      expect(control.max).toBeGreaterThan(control.min)
      for (const params of [lesson.defaults, ...presets]) {
        expect(params[control.key]).toBeGreaterThanOrEqual(control.min)
        expect(params[control.key]).toBeLessThanOrEqual(control.max)
        const steps = (params[control.key] - control.min) / control.step
        expect(Math.abs(steps - Math.round(steps))).toBeLessThan(1e-9)
        if (control.choices) expect(control.choices.some(c => c.value === params[control.key])).toBe(true)
      }
    }
    expect(Object.keys(lesson.defaults).sort()).toEqual(lesson.controls.map(c => c.key).sort())
    expect(presets[0]).toEqual(lesson.defaults)

    const first = lesson.controls[0]
    expect(first.choices).toBeUndefined()
    expect(lesson.defaults[first.key]).toBeLessThan(first.max)
    const atMax = { ...lesson.defaults, [first.key]: first.max }
    expect(text(atMax, START)).not.toBe(text(lesson.defaults, START))
    expect(JSON.stringify(lesson.build(atMax, TAU))).not.toBe(JSON.stringify(lesson.build(lesson.defaults, TAU)))
  })

  it('verifies Euler critical loads, pitchfork roots, fold threshold, and inextensible elastica independently', () => {
    // 1. Exact Euler critical loads for all three boundary conditions.
    const piSq = Math.PI * Math.PI * EI / (LENGTH * LENGTH)
    expect(criticalLoad(1.0)).toBeCloseTo(piSq, 12)
    expect(criticalLoad(2.0)).toBeCloseTo(0.25 * piSq, 12)
    expect(criticalLoad(0.5)).toBeCloseTo(4.0 * piSq, 12)

    // 2. Every equilibrium root satisfies U′(a) = 0 and has the right stability sign U″(a).
    for (const params of states) {
      const { primary, secondary, unstable } = solveEquilibria(params.loadRatio, params.imperfection)
      expect(Math.abs(potentialSlope(primary.a, params.loadRatio, params.imperfection))).toBeLessThan(1e-11)
      expect(primary.stable).toBe(true)
      expect(potentialCurvature(primary.a, params.loadRatio)).toBeGreaterThanOrEqual(-1e-12)
      if (secondary) {
        expect(Math.abs(potentialSlope(secondary.a, params.loadRatio, params.imperfection))).toBeLessThan(1e-11)
        expect(secondary.stable).toBe(true)
        expect(secondary.a).toBeLessThan(0)
      }
      if (unstable) {
        expect(Math.abs(potentialSlope(unstable.a, params.loadRatio, params.imperfection))).toBeLessThan(1e-11)
        expect(unstable.stable).toBe(false)
        expect(potentialCurvature(unstable.a, params.loadRatio)).toBeLessThan(0)
      }
    }

    // 3. Exact fold threshold λ_fold(ε) solves (λ − 1)³ = (27/4) γ λ² ε².
    const lamFold08 = foldLoad(0.08)
    expect(Math.pow(lamFold08 - 1, 3)).toBeCloseTo(6.75 * GAMMA * lamFold08 * lamFold08 * 0.08 * 0.08, 12)
    expect(solveEquilibria(lamFold08 - 0.01, 0.08).secondary).toBeNull()
    expect(solveEquilibria(lamFold08 + 0.01, 0.08).secondary).not.toBeNull()

    // 4. Exact elliptic integral K(0) = π/2 and elastica satisfies (2/π) K(k) = √λ.
    expect(completeEllipticK(0)).toBeCloseTo(Math.PI / 2, 13)
    const ex125 = exactElasticaEquilibrium(1.25)!
    expect((2 / Math.PI) * ex125.ellipticK).toBeCloseTo(Math.sqrt(1.25), 11)

    // 5. Inextensible 3D elastica preserves arc length L = 1 m and end constraints for all three K values.
    for (const kFactor of [0.5, 1.0, 2.0]) {
      const prof = elasticaProfile(0.45, kFactor, 96)
      expect(prof.arcLength).toBeCloseTo(1.0, 3)
      const end = prof.points[prof.points.length - 1]
      if (kFactor !== 2.0) {
        // Pinned–pinned and clamped–clamped keep the top end on the vertical load axis x = 0.
        expect(Math.abs(end[0])).toBeLessThan(1e-4)
      } else {
        // Cantilever free tip deflects sideways.
        expect(end[0]).toBeGreaterThan(0.5)
      }
    }
  })

  it('matches every headline number quoted in the Lab and companion essay', () => {
    const def = bucklingState({ loadRatio: 1.25, imperfection: 0, kFactor: 1.0 }, START)
    expect(fixed(def.criticalLoad, 4)).toBe('9.8696')
    expect(fixed(def.appliedLoad, 4)).toBe('12.3370')
    expect(fixed(def.primary.a, 4)).toBe('0.4502')
    expect(fixed(def.primary.curvature, 4)).toBe('0.5000')
    expect(fixed(def.barrierHeight, 4)).toBe('0.0127')
    expect(fixed(def.liveAmplitude, 4)).toBe('0.4416')
    expect(fixed(def.profile.maxDeflection, 4)).toBe('0.3335')
    expect(fixed(def.profile.shortening, 4)).toBe('0.3517')
    expect(fixed(def.exactElastica!.midDeflection, 4)).toBe('0.3456')
    expect(fixed(def.exactElastica!.endAngleDeg, 2)).toBe('74.74')

    // Closed-form cross-checks for default λ = 1.25, ε = 0: a_eq = √2/π, ΔU = 1/(8π²).
    expect(def.primary.a).toBeCloseTo(Math.SQRT2 / Math.PI, 12)
    expect(def.barrierHeight).toBeCloseTo(1 / (8 * Math.PI * Math.PI), 12)
    expect(potential(def.primary.a, 1.25, 0)).toBeCloseTo(-1 / (8 * Math.PI * Math.PI), 12)

    const entryText = text(lesson.defaults, START)
    expect(entryText).toContain('9.8696 N (pinned–pinned (K = 1.0)), applied P = 12.3370 N')
    expect(entryText).toContain('a_eq = 0.4502 (live 0.4416, double well (barrier ΔU = 0.0127))')
    expect(entryText).toContain('U″(a_eq) = 0.5000 (straight state −0.2500)')

    const subText = text(presets[1], START)
    expect(subText).toContain('applied P = 6.9087 N')
    expect(subText).toContain('a_eq = 0.0000 (live 0.0001, subcritical single well)')

    const impText = text(presets[2], START)
    expect(impText).toContain('a_eq = 0.5843 (live 0.5828, broken pitchfork (fold at λ = 1.4912))')

    const clampedText = text(presets[3], START)
    expect(clampedText).toContain('39.4784 N (clamped–clamped (K = 0.5)), applied P = 49.3480 N')
  })

  it('builds finite geometry inside ±2.95 world units, uses only legend colours, and stays fast', () => {
    const legendColors = new Set(lesson.legend.map(item => item.color))
    expect(legendColors.size).toBe(lesson.legend.length)

    for (const params of states) {
      for (const fraction of fractions) {
        const frame = lesson.build(params, fraction * TAU)
        const all = vertices(frame)
        expect(all.length).toBeGreaterThan(100)
        let maxAbs = 0
        for (const v of all) {
          if (!Number.isFinite(v[0]) || !Number.isFinite(v[1]) || !Number.isFinite(v[2])) maxAbs = Infinity
          const m = Math.max(Math.abs(v[0]), Math.abs(v[1]), Math.abs(v[2]))
          if (m > maxAbs) maxAbs = m
        }
        expect(maxAbs).toBeLessThanOrEqual(STAGE_LIMIT + 1e-6)
        expect(frame.lines.every(line => line.points.length >= 2)).toBe(true)
        for (const s of frame.surfaces ?? []) {
          expect(s.indices.length % 3).toBe(0)
          expect(s.indices.every(i => Number.isInteger(i) && i >= 0 && i < s.vertices.length)).toBe(true)
        }
        const allColors = [
          ...frame.lines.map(l => l.color),
          ...(frame.points ?? []).map(p => p.color),
          ...(frame.surfaces ?? []).map(s => s.color),
        ]
        expect(allColors.every(color => legendColors.has(color))).toBe(true)
      }
    }

    // Every legend colour appears in the entry frame.
    const entry = lesson.build(lesson.defaults, START * TAU)
    const used = new Set([
      ...entry.lines.map(l => l.color),
      ...(entry.points ?? []).map(p => p.color),
      ...(entry.surfaces ?? []).map(s => s.color),
    ])
    for (const item of lesson.legend) expect(used.has(item.color)).toBe(true)

    // Determinism and speed (< 8 ms/tick).
    expect(JSON.stringify(entry)).toBe(JSON.stringify(lesson.build(lesson.defaults, START * TAU)))
    expect(JSON.stringify(lesson.build(lesson.defaults, 0.25 * TAU))).not.toBe(JSON.stringify(lesson.build(lesson.defaults, 0.75 * TAU)))
    lesson.build(presets[2], 1)
    const started = performance.now()
    for (let i = 0; i < 25; i++) {
      const f = i / 25
      lesson.build(presets[2], f * TAU)
      lesson.readouts(presets[2], f)
    }
    expect((performance.now() - started) / 25).toBeLessThan(8)
  })

  it('renders an accessible plate for every state and exports 2 scene stills + 1 plate still', () => {
    expect(stills).toHaveLength(3)
    expect(stills.filter(s => s.kind === 'scene')).toHaveLength(2)
    expect(stills.filter(s => s.kind === 'plate')).toHaveLength(1)
    for (const still of stills) {
      expect(still.name).toMatch(/^[a-z0-9-]+$/)
      expect(still.fraction).toBeGreaterThanOrEqual(0)
      expect(still.fraction).toBeLessThanOrEqual(1)
    }
    for (const params of states) {
      for (const fraction of [0, START, 1]) {
        const svg = renderToStaticMarkup(createElement(EulerBucklingPitchforkDiagram, { params, fraction }))
        expect(svg).not.toMatch(/NaN|Infinity|undefined/)
        expect(svg).toContain('role="img"')
        expect(svg).toContain('<title>')
      }
    }
    const entrySvg = renderToStaticMarkup(createElement(EulerBucklingPitchforkDiagram, { params: lesson.defaults, fraction: START }))
    expect(entrySvg).toContain('P_cr = 9.8696 N')
    expect(entrySvg).toContain('a = 0.4502')
  })
})
