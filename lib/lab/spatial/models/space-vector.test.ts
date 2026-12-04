import { describe, expect, it } from 'vitest'
import {
  ACTIVE_STATES, ACTIVE_VECTOR_LENGTH, RECTIFIER_GAIN, SCHEME, SCHEME_NAMES, SECTION_INRADIUS, SHADOW_INRADIUS, SIX_STEP_LINE,
  SIX_STEP_PHASE, SPACE_VECTOR_LIMIT, SWITCH_STATES, clarke, clipDuties, cubeEdges, cubeSection, decomposeDuties, dutiesFromDwell,
  dutyArcs, dutyRange, dwellTimes, harmonicAmplitude, insideCube, inverseClarke, legDuties, lineFundamental, linearLimit,
  phaseToNeutral, references, sectorOf, sixStepState, stateLabel, toScheme, zeroSequence,
  type Scheme, type Triple,
} from './space-vector'

const deg = (value: number) => value * Math.PI / 180
const SCHEMES: Scheme[] = [SCHEME.sine, SCHEME.thirdHarmonic, SCHEME.minMax, SCHEME.discontinuous]
const INJECTED: Scheme[] = [SCHEME.thirdHarmonic, SCHEME.minMax, SCHEME.discontinuous]
const ANGLES = Array.from({ length: 720 }, (_, i) => deg(i / 2 + 0.123))
const MODULATIONS = [0.05, 0.3, 0.7, 1, 1.1, 2 / Math.sqrt(3)]

describe('switch states and the Clarke transform', () => {
  it('sends the six active corners to vectors of length 2/3 V_dc at 60° spacing and both zero corners to the origin', () => {
    // van der Broeck, Skudelny & Stanke (1988), IEEE Trans. Ind. Appl. 24(1):142: |V_k| = (2/3) V_dc, k = 1..6.
    ACTIVE_STATES.forEach((state, k) => {
      const { alpha, beta } = clarke(state)
      expect(Math.hypot(alpha, beta)).toBeCloseTo(2 / 3, 12)
      expect(Math.hypot(alpha, beta)).toBeCloseTo(ACTIVE_VECTOR_LENGTH, 12)
      expect(alpha).toBeCloseTo(2 / 3 * Math.cos(k * Math.PI / 3), 12)
      expect(beta).toBeCloseTo(2 / 3 * Math.sin(k * Math.PI / 3), 12)
    })
    for (const zero of [SWITCH_STATES[0], SWITCH_STATES[7]]) {
      const { alpha, beta } = clarke(zero)
      expect(Math.hypot(alpha, beta)).toBe(0)
    }
    expect(SWITCH_STATES.map(stateLabel)).toEqual(['000', '100', '110', '010', '011', '001', '101', '111'])
  })

  it('is amplitude invariant, separates the zero sequence and round-trips through its inverse', () => {
    for (const theta of [0, 0.4, 2.2, 5.1]) {
      const { alpha, beta, zero } = clarke(references(0.8, theta))
      expect(Math.hypot(alpha, beta)).toBeCloseTo(0.8, 12)
      expect(Math.atan2(beta, alpha)).toBeCloseTo(Math.atan2(Math.sin(theta), Math.cos(theta)), 12)
      expect(zero).toBeCloseTo(0, 12)
    }
    const point: Triple = [0.9125, 0.0875, 0.0875]
    const { alpha, beta, zero } = clarke(point)
    inverseClarke(alpha, beta, zero).forEach((value, i) => expect(value).toBeCloseTo(point[i], 12))
    // The (1, 1, 1) direction is invisible in the α–β plane.
    const shifted = clarke(point.map(value => value + 0.37) as Triple)
    expect(shifted.alpha).toBeCloseTo(alpha, 12)
    expect(shifted.beta).toBeCloseTo(beta, 12)
    expect(shifted.zero).toBeCloseTo(zero + 0.37, 12)
  })

  it('joins only states that differ in one leg: twelve edges, three per corner', () => {
    const edges = cubeEdges()
    expect(edges.length).toBe(12)
    for (const [p, q] of edges) expect(p.reduce((n, value, i) => n + Math.abs(value - q[i]), 0)).toBe(1)
    for (const state of SWITCH_STATES) expect(edges.filter(edge => edge.includes(state)).length).toBe(3)
  })
})

describe('the cube, its mid-plane section and its shadow', () => {
  it('cuts the mid-plane through six edge midpoints that form a regular hexagon', () => {
    const section = cubeSection(0.5)
    expect(section).toEqual([[1, 0.5, 0], [0.5, 1, 0], [0, 1, 0.5], [0, 0.5, 1], [0.5, 0, 1], [1, 0, 0.5]])
    section.forEach((vertex, k) => {
      const next = section[(k + 1) % 6]
      expect(Math.hypot(vertex[0] - next[0], vertex[1] - next[1], vertex[2] - next[2])).toBeCloseTo(Math.SQRT1_2, 12)
      expect(Math.hypot(vertex[0] - 0.5, vertex[1] - 0.5, vertex[2] - 0.5)).toBeCloseTo(Math.SQRT1_2, 12)
      const { alpha, beta, zero } = clarke(vertex)
      expect(zero).toBeCloseTo(0.5, 12)
      // In volts the section's corners sit at V_dc/√3, halfway between the active vectors.
      expect(Math.hypot(alpha, beta)).toBeCloseTo(1 / Math.sqrt(3), 12)
      expect(Math.atan2(beta, alpha)).toBeCloseTo(Math.atan2(Math.sin(deg(30 + 60 * k)), Math.cos(deg(30 + 60 * k))), 12)
    })
  })

  it('shrinks the section to a triangle through three active corners and to a point at each zero corner', () => {
    expect(cubeSection(1 / 3)).toEqual([[1, 0, 0], [0, 1, 0], [0, 0, 1]])
    expect(cubeSection(2 / 3)).toEqual([[1, 1, 0], [0, 1, 1], [1, 0, 1]])
    expect(cubeSection(0)).toEqual([[0, 0, 0]])
    expect(cubeSection(1)).toEqual([[1, 1, 1]])
    expect(cubeSection(0.4).length).toBe(6)
  })

  it('measures both inscribed radii by bisection on cube membership, without using the closed forms', () => {
    // Largest radius reachable in direction φ: inside one plane of constant zero sequence, or anywhere along the diagonal.
    const reach = (phi: number, inside: (radius: number) => boolean) => {
      let low = 0, high = 1
      for (let i = 0; i < 60; i++) { const mid = (low + high) / 2; if (inside(mid)) low = mid; else high = mid }
      return low
    }
    const inSection = (phi: number) => (radius: number) => insideCube(inverseClarke(radius * Math.cos(phi), radius * Math.sin(phi), 0.5), 0)
    const inShadow = (phi: number) => (radius: number) => {
      for (let i = 0; i <= 600; i++) if (insideCube(inverseClarke(radius * Math.cos(phi), radius * Math.sin(phi), i / 600), 1e-12)) return true
      return false
    }
    const directions = Array.from({ length: 360 }, (_, i) => deg(i))
    const section = directions.map(phi => reach(phi, inSection(phi)))
    const shadow = directions.map(phi => reach(phi, inShadow(phi)))
    expect(Math.min(...section)).toBeCloseTo(0.5, 9)
    expect(Math.max(...section)).toBeCloseTo(1 / Math.sqrt(3), 9)
    expect(Math.min(...shadow)).toBeCloseTo(1 / Math.sqrt(3), 4)
    expect(Math.max(...shadow)).toBeCloseTo(2 / 3, 4)
    expect(SECTION_INRADIUS).toBe(0.5)
    expect(SHADOW_INRADIUS).toBeCloseTo(0.57735, 5)
    // The shadow is the section scaled by 2/√3 and turned 30°: 15.47% wider, one third more area.
    expect(SHADOW_INRADIUS / SECTION_INRADIUS).toBeCloseTo(1.1547, 4)
    expect(Math.min(...shadow) / Math.min(...section)).toBeCloseTo(2 / Math.sqrt(3), 4)
    expect((SHADOW_INRADIUS / SECTION_INRADIUS) ** 2).toBeCloseTo(4 / 3, 12)
    expect(100 * (SPACE_VECTOR_LIMIT - 1)).toBeCloseTo(15.47, 2)
  })
})

describe('carrier schemes', () => {
  it('reproduces the worked frame at M = 1.1 and θ = 0', () => {
    const at = (scheme: Scheme) => legDuties(scheme, 1.1, 0)
    at(SCHEME.sine).forEach((value, i) => expect(value).toBeCloseTo([1.05, 0.225, 0.225][i], 12))
    at(SCHEME.minMax).forEach((value, i) => expect(value).toBeCloseTo([0.9125, 0.0875, 0.0875][i], 12))
    at(SCHEME.thirdHarmonic).forEach((value, i) => expect(value).toBeCloseTo([0.95833, 0.13333, 0.13333][i], 5))
    at(SCHEME.discontinuous).forEach((value, i) => expect(value).toBeCloseTo([1, 0.175, 0.175][i], 12))
    references(1.1, 0).forEach((value, i) => expect(value).toBeCloseTo([1.1, -0.55, -0.55][i], 12))
    // Sine PWM never leaves the mid-plane: its three duties always sum to 3/2.
    for (const theta of ANGLES) expect(legDuties(SCHEME.sine, 1.1, theta).reduce((sum, value) => sum + value, 0)).toBeCloseTo(1.5, 12)
    expect(clarke(at(SCHEME.minMax)).zero).toBeCloseTo(0.3625, 12)
    // The load sees differences between legs, and the slide leaves them alone: 0.825 V_dc from a to b either way.
    for (const scheme of SCHEMES) expect(at(scheme)[0] - at(scheme)[1]).toBeCloseTo(0.825, 12)
    // Min-max slides the sine point down the diagonal by M/8 in duty.
    expect(clarke(at(SCHEME.sine)).zero - clarke(at(SCHEME.minMax)).zero).toBeCloseTo(1.1 / 8, 12)
    expect(1.1 / 8).toBeCloseTo(0.1375, 12)
    expect(zeroSequence(SCHEME.minMax, 1.1, 0)).toBeCloseTo(-0.275, 12)
  })

  it('moves the duty point only along the diagonal: every scheme has the same α–β vector', () => {
    for (const scheme of SCHEMES) for (const m of MODULATIONS) for (const theta of ANGLES.filter((_, i) => i % 9 === 0)) {
      const { alpha, beta } = clarke(legDuties(scheme, m, theta))
      expect(alpha).toBeCloseTo(m / 2 * Math.cos(theta), 12)
      expect(beta).toBeCloseTo(m / 2 * Math.sin(theta), 12)
    }
  })

  it('leaves the cube exactly when M passes the scheme limit, found by scanning θ', () => {
    expect(linearLimit(SCHEME.sine)).toBe(1)
    for (const scheme of INJECTED) expect(linearLimit(scheme)).toBeCloseTo(1.1547, 4)
    for (const scheme of SCHEMES) {
      const limit = linearLimit(scheme)
      const escapes = (m: number) => ANGLES.some(theta => !insideCube(legDuties(scheme, m, theta), 0))
      expect(escapes(limit - 1e-6)).toBe(false)
      expect(escapes(limit + 1e-3)).toBe(true)
      expect(escapes(0.2)).toBe(false)
    }
    // Bisect the scan for the limit itself, with no reference to the closed form.
    for (const scheme of SCHEMES) {
      let low = 0.5, high = 1.5
      const samples = Array.from({ length: 1440 }, (_, i) => deg(i / 4))
      for (let i = 0; i < 40; i++) {
        const mid = (low + high) / 2
        if (samples.every(theta => insideCube(legDuties(scheme, mid, theta + 1e-7), 0))) low = mid; else high = mid
      }
      expect(low).toBeCloseTo(linearLimit(scheme), 6)
    }
  })

  it('has the peak duties the closed forms give: ½ + M/2 for sine, ½ + √3M/4 once the zero sequence is free', () => {
    for (const m of [0.4, 1, 1.1, 1.25]) {
      expect(dutyRange(SCHEME.sine, m).max).toBeCloseTo(0.5 + m / 2, 6)
      expect(dutyRange(SCHEME.sine, m).min).toBeCloseTo(0.5 - m / 2, 6)
      for (const scheme of [SCHEME.thirdHarmonic, SCHEME.minMax]) {
        expect(dutyRange(scheme, m).max).toBeCloseTo(0.5 + Math.sqrt(3) * m / 4, 5)
        expect(dutyRange(scheme, m).min).toBeCloseTo(0.5 - Math.sqrt(3) * m / 4, 5)
      }
    }
    expect(dutyRange(SCHEME.sine, 1.1).max).toBeCloseTo(1.05, 6)
    expect(dutyRange(SCHEME.minMax, 1.1).max).toBeCloseTo(0.9763, 4)
    expect(dutyRange(SCHEME.thirdHarmonic, 1.1).max).toBeCloseTo(0.9763, 4)
    expect(dutyRange(SCHEME.discontinuous, 1.1)).toEqual({ min: 0, max: 1 })
  })

  it('swings the zero sequence by M/8 in duty for min-max and M/12 for the one-sixth third harmonic', () => {
    for (const m of [0.6, 1.1]) {
      const scan = [...ANGLES, ...[0, 60, 120, 180, 240, 300].map(deg)]
      const swing = (scheme: Scheme) => Math.max(...scan.map(theta => Math.abs(clarke(legDuties(scheme, m, theta)).zero - 0.5)))
      expect(swing(SCHEME.sine)).toBeCloseTo(0, 12)
      expect(swing(SCHEME.minMax)).toBeCloseTo(m / 8, 12)
      expect(swing(SCHEME.thirdHarmonic)).toBeCloseTo(m / 12, 12)
    }
    // Min-max returns to the mid-plane at mid-sector, where the middle reference crosses zero.
    for (let k = 0; k < 6; k++) expect(clarke(legDuties(SCHEME.minMax, 1.1, deg(30 + 60 * k))).zero).toBeCloseTo(0.5, 12)
  })

  it('finds a third harmonic of 3√3/(8π) M ≈ 0.2067 M in the min-max zero sequence, by Fourier integral', () => {
    const content = harmonicAmplitude(theta => zeroSequence(SCHEME.minMax, 1, theta), 3, 20000)
    expect(content).toBeCloseTo(3 * Math.sqrt(3) / (8 * Math.PI), 7)
    expect(content).toBeCloseTo(0.2067, 4)
    expect(harmonicAmplitude(theta => zeroSequence(SCHEME.thirdHarmonic, 1, theta), 3)).toBeCloseTo(1 / 6, 12)
    // Only triplen harmonics: nothing at the fundamental, fifth or seventh.
    for (const n of [1, 2, 5, 7]) expect(harmonicAmplitude(theta => zeroSequence(SCHEME.minMax, 1, theta), n, 20000)).toBeLessThan(1e-7)
  })

  it('parks each DPWM1 leg on a rail for one third of the cycle, 60° around each of its peaks', () => {
    for (const m of [0.5, 1.1]) {
      let held = 0
      for (const theta of ANGLES) {
        const duty = legDuties(SCHEME.discontinuous, m, theta)
        expect(duty.filter(value => value === 0 || value === 1).length).toBeGreaterThanOrEqual(1)
        if (duty[0] === 0 || duty[0] === 1) held++
      }
      expect(held / ANGLES.length).toBeCloseTo(1 / 3, 2)
    }
    expect(legDuties(SCHEME.discontinuous, 0.9, deg(20))[0]).toBe(1)
    expect(legDuties(SCHEME.discontinuous, 0.9, deg(200))[0]).toBe(0)
    expect(legDuties(SCHEME.discontinuous, 0.9, deg(45))[2]).toBe(0)
  })

  it('clips to the rails and names the four schemes', () => {
    expect(clipDuties([1.05, 0.225, -0.05])).toEqual([1, 0.225, 0])
    expect(SCHEME_NAMES.length).toBe(4)
    expect(toScheme(2.2)).toBe(SCHEME.minMax)
    expect(toScheme(-3)).toBe(SCHEME.sine)
    expect(toScheme(9)).toBe(SCHEME.discontinuous)
  })
})

describe('third-harmonic coefficient (review)', () => {
  // Independent of zeroSequence(): scan the coefficient k of u = cos θ − k cos 3θ and find the
  // largest M that keeps |M u| ≤ 1. One sixth is the unique maximiser (2/√3); one quarter, the
  // minimum-distortion choice, reaches only about 1.1223, so it must not be credited with 2/√3.
  const limitFor = (k: number) => {
    let peak = 0
    for (let i = 0; i < 7200; i++) { const t = 2 * Math.PI * i / 7200; peak = Math.max(peak, Math.abs(Math.cos(t) - k * Math.cos(3 * t))) }
    return 1 / peak
  }
  it('is maximised at one sixth, where it equals 2/√3, and falls to 1.122 at one quarter', () => {
    expect(limitFor(1 / 6)).toBeCloseTo(SPACE_VECTOR_LIMIT, 6)
    expect(limitFor(1 / 4)).toBeCloseTo(1.1223, 3)
    for (const k of [0, 0.05, 0.1, 0.15, 0.16, 0.175, 0.2, 0.25, 0.3]) expect(limitFor(k)).toBeLessThan(SPACE_VECTOR_LIMIT - 1e-5)
    expect(limitFor(0)).toBeCloseTo(1, 9)
  })
  it('steps the common-mode voltage by V_dc/3 between neighbouring switch states', () => {
    for (const [p, q] of cubeEdges()) expect(Math.abs(clarke(p).zero - clarke(q).zero)).toBeCloseTo(1 / 3, 12)
  })
})

describe('dwell times', () => {
  it('matches the published sector-1 expressions and the worked numbers', () => {
    // van der Broeck et al. (1988): T1/Ts = (√3 V̂/V_dc) sin(60° − θ), T2/Ts = (√3 V̂/V_dc) sin θ, with V̂ = M V_dc/2.
    for (const m of [0.4, 1.1]) for (const angle of [0, 12, 30, 47, 59]) {
      const dwell = dwellTimes(m, deg(angle))
      expect(dwell.sector).toBe(1)
      expect(dwell.t1).toBeCloseTo(Math.sqrt(3) * (m / 2) * Math.sin(deg(60 - angle)), 12)
      expect(dwell.t2).toBeCloseTo(Math.sqrt(3) * (m / 2) * Math.sin(deg(angle)), 12)
      expect(dwell.t0).toBeCloseTo(1 - dwell.t1 - dwell.t2, 12)
    }
    const peak = dwellTimes(1.1, 0)
    expect([peak.t1, peak.t2, peak.t0].map(value => Number(value.toFixed(4)))).toEqual([0.825, 0, 0.175])
    const middle = dwellTimes(1.1, deg(30))
    expect(middle.t1).toBeCloseTo(0.4763, 4)
    expect(middle.t2).toBeCloseTo(0.4763, 4)
    expect(middle.t0).toBeCloseTo(0.0474, 4)
    expect(stateLabel(middle.first)).toBe('100')
    expect(stateLabel(middle.second)).toBe('110')
  })

  it('numbers the sectors anticlockwise and opens each one with the right state', () => {
    expect([0, 59.9, 60, 119, 120, 180, 240, 300, 359.9, 360, -1].map(angle => sectorOf(deg(angle)))).toEqual([1, 1, 2, 2, 3, 4, 5, 6, 6, 1, 6])
    expect([1 / 6, 2 / 6, 3 / 6, 4 / 6, 5 / 6].map(fraction => sectorOf(fraction * 2 * Math.PI))).toEqual([2, 3, 4, 5, 6])
    for (let k = 0; k < 6; k++) {
      const dwell = dwellTimes(1, deg(60 * k + 20))
      expect(dwell.sector).toBe(k + 1)
      expect(dwell.first).toEqual(ACTIVE_STATES[k])
      expect(dwell.second).toEqual(ACTIVE_STATES[(k + 1) % 6])
    }
  })

  it('rebuilds the reference vector from T1·V1 + T2·V2 in every sector', () => {
    for (const m of MODULATIONS) for (const theta of ANGLES.filter((_, i) => i % 7 === 0)) {
      const { t1, t2, first, second } = dwellTimes(m, theta)
      const v1 = clarke(first), v2 = clarke(second)
      expect(t1 * v1.alpha + t2 * v2.alpha).toBeCloseTo(m / 2 * Math.cos(theta), 12)
      expect(t1 * v1.beta + t2 * v2.beta).toBeCloseTo(m / 2 * Math.sin(theta), 12)
    }
  })

  it('is the carrier min-max scheme: dwell fractions with an equal zero split rebuild the same leg duties', () => {
    for (const m of [...MODULATIONS, 1.25]) for (const theta of ANGLES) {
      const rebuilt = dutiesFromDwell(dwellTimes(m, theta))
      legDuties(SCHEME.minMax, m, theta).forEach((value, i) => expect(rebuilt[i]).toBeCloseTo(value, 12))
    }
  })

  it('agrees with the sort-only decomposition for every scheme, which differ only in the zero split', () => {
    for (const scheme of SCHEMES) for (const m of MODULATIONS) for (const theta of ANGLES.filter((_, i) => i % 5 === 0)) {
      const dwell = dwellTimes(m, theta), sorted = decomposeDuties(legDuties(scheme, m, theta))
      const odd = dwell.sector % 2 === 1
      expect(odd ? sorted.tOne : sorted.tTwo).toBeCloseTo(dwell.t1, 12)
      expect(odd ? sorted.tTwo : sorted.tOne).toBeCloseTo(dwell.t2, 12)
      expect(sorted.t000 + sorted.t111).toBeCloseTo(dwell.t0, 12)
      expect(sorted.t000 + sorted.tOne + sorted.tTwo + sorted.t111).toBeCloseTo(1, 12)
      expect(odd ? sorted.oneHigh : sorted.twoHigh).toEqual(dwell.first)
      expect(odd ? sorted.twoHigh : sorted.oneHigh).toEqual(dwell.second)
      if (scheme === SCHEME.minMax) expect(sorted.t000).toBeCloseTo(sorted.t111, 12)
      if (scheme === SCHEME.discontinuous) expect(Math.min(sorted.t000, sorted.t111)).toBe(0)
    }
    const sine = decomposeDuties(legDuties(SCHEME.sine, 1.1, 0))
    expect([sine.t000, sine.tOne, sine.tTwo, sine.t111].map(value => Number(value.toFixed(4)))).toEqual([-0.05, 0.825, 0, 0.225])
  })

  it('tiles the cube with six sector tetrahedra of volume 1/6 that share the diagonal', () => {
    const volumes = ACTIVE_STATES.map((first, k) => {
      const second = ACTIVE_STATES[(k + 1) % 6], top = SWITCH_STATES[7]
      // Triple product of the three edges from 000.
      const det = first[0] * (second[1] * top[2] - second[2] * top[1]) - first[1] * (second[0] * top[2] - second[2] * top[0]) + first[2] * (second[0] * top[1] - second[1] * top[0])
      return Math.abs(det) / 6
    })
    for (const volume of volumes) expect(volume).toBeCloseTo(1 / 6, 12)
    expect(volumes.reduce((sum, volume) => sum + volume, 0)).toBeCloseTo(1, 12)
    // A three-level leg has three positions, so its states are a 3 × 3 × 3 lattice of 27 points.
    expect(3 ** SWITCH_STATES[0].length).toBe(27)
    // An overdriven sine at M = 1.1 delivers 96.8% of what was asked: 3.2% short.
    expect(100 * (1 - lineFundamental(SCHEME.sine, 1.1) / lineFundamental(SCHEME.sine, 1.1, false))).toBeCloseTo(3.2, 1)
    // Every interior point belongs to the tetrahedron its sector names: all four weights are non-negative.
    for (const theta of ANGLES.filter((_, i) => i % 11 === 0)) for (const scheme of INJECTED) {
      const { t000, tOne, tTwo, t111 } = decomposeDuties(legDuties(scheme, 0.9, theta))
      for (const weight of [t000, tOne, tTwo, t111]) expect(weight).toBeGreaterThanOrEqual(0)
    }
  })

  it('runs out of zero time at mid-sector exactly at M = 2/√3, on a cube edge midpoint', () => {
    for (let k = 0; k < 6; k++) {
      const theta = deg(30 + 60 * k)
      expect(dwellTimes(SPACE_VECTOR_LIMIT, theta).t0).toBeCloseTo(0, 12)
      const duty = legDuties(SCHEME.minMax, SPACE_VECTOR_LIMIT, theta)
      duty.forEach((value, i) => expect(value).toBeCloseTo(cubeSection(0.5)[k][i], 12))
    }
    expect(legDuties(SCHEME.minMax, SPACE_VECTOR_LIMIT, 0).map(value => Number(value.toFixed(3)))).toEqual([0.933, 0.067, 0.067])
    // T1 + T2 = (√3 M/2) cos(γ − 30°), so the zero time is smallest in the middle of a sector.
    for (const m of [0.5, 1.1]) for (const gamma of [0, 10, 30, 55]) {
      const { t1, t2 } = dwellTimes(m, deg(gamma))
      expect(t1 + t2).toBeCloseTo(Math.sqrt(3) * m / 2 * Math.cos(deg(gamma - 30)), 12)
    }
    expect(dwellTimes(1.2, deg(30)).t0).toBeLessThan(0)
  })

  it('collapses to the cube centre with the whole period on the zero states as M → 0', () => {
    for (const scheme of [SCHEME.sine, SCHEME.thirdHarmonic, SCHEME.minMax]) {
      expect(legDuties(scheme, 0, 1.3)).toEqual([0.5, 0.5, 0.5])
    }
    expect(dwellTimes(0, 1.3).t0).toBe(1)
    expect(legDuties(SCHEME.discontinuous, 0, 1.3)).toEqual([1, 1, 1])
  })
})

describe('output voltage', () => {
  it('gives a line-to-line fundamental of √3M/2 V_dc for every scheme, by numerical Fourier integral', () => {
    for (const scheme of SCHEMES) for (const m of [0.2, 0.7, 1]) {
      expect(lineFundamental(scheme, m)).toBeCloseTo(Math.sqrt(3) * m / 2, 10)
      expect(lineFundamental(scheme, m, false)).toBeCloseTo(Math.sqrt(3) * m / 2, 10)
    }
    for (const scheme of INJECTED) {
      expect(lineFundamental(scheme, 1.1)).toBeCloseTo(0.9526, 4)
      // The peak line-to-line voltage is the whole bus at the limit.
      expect(lineFundamental(scheme, SPACE_VECTOR_LIMIT)).toBeCloseTo(1, 9)
      // No fifth or seventh harmonic: the injected signal cancels between any two legs.
      for (const n of [5, 7]) {
        expect(harmonicAmplitude(theta => { const d = legDuties(scheme, 1.1, theta); return d[0] - d[1] }, n)).toBeLessThan(1e-10)
      }
    }
    expect(lineFundamental(SCHEME.sine, 1)).toBeCloseTo(0.8660, 4)
  })

  it('reproduces six-step operation and the two utilisation figures', () => {
    // Fundamental phase amplitude of six-step operation is (2/π) V_dc; sine PWM reaches 78.5% of it and
    // zero-sequence injection 90.7% (Hava, Kerkman & Lipo 1998, IEEE Trans. Ind. Appl. 34(5):1059, introduction).
    const phase = harmonicAmplitude(theta => phaseToNeutral(sixStepState(theta)), 1, 36000)
    expect(phase).toBeCloseTo(2 / Math.PI, 6)
    expect(SIX_STEP_PHASE).toBeCloseTo(0.6366, 4)
    const line = harmonicAmplitude(theta => { const s = sixStepState(theta); return s[0] - s[1] }, 1, 36000)
    expect(line).toBeCloseTo(SIX_STEP_LINE, 6)
    expect(SIX_STEP_LINE).toBeCloseTo(1.1027, 4)
    expect(100 * 0.5 / SIX_STEP_PHASE).toBeCloseTo(78.54, 2)
    expect(100 * SHADOW_INRADIUS / SIX_STEP_PHASE).toBeCloseTo(90.69, 2)
    expect(100 * lineFundamental(SCHEME.minMax, 1.1) / SIX_STEP_LINE).toBeCloseTo(86.39, 2)
    // Six-step visits each active corner for one sextant and never a zero corner.
    const visited = new Set(Array.from({ length: 360 }, (_, i) => stateLabel(sixStepState(deg(i + 0.5)))))
    expect([...visited].sort()).toEqual(ACTIVE_STATES.map(stateLabel).sort())
  })

  it('loses fundamental and gains a fifth harmonic when sine PWM is overdriven to M = 1.1', () => {
    const delivered = lineFundamental(SCHEME.sine, 1.1)
    // Closed form for a cosine of peak M clipped at 1: a1 = (4/π)[sin α + M(π/4 − α/2 − sin 2α/4)], cos α = 1/M.
    const alpha = Math.acos(1 / 1.1)
    const clipped = 4 / Math.PI * (Math.sin(alpha) + 1.1 * (Math.PI / 4 - alpha / 2 - Math.sin(2 * alpha) / 4))
    expect(delivered).toBeCloseTo(Math.sqrt(3) / 2 * clipped, 5)
    expect(delivered).toBeCloseTo(0.9217, 4)
    expect(lineFundamental(SCHEME.sine, 1.1, false)).toBeCloseTo(0.9526, 4)
    expect(100 * delivered / 0.9526).toBeCloseTo(96.8, 1)
    const fifth = harmonicAmplitude(theta => { const d = clipDuties(legDuties(SCHEME.sine, 1.1, theta)); return d[0] - d[1] }, 5)
    expect(fifth).toBeCloseTo(0.0192, 4)
    expect(100 * fifth / delivered).toBeCloseTo(2.1, 1)
  })

  it('turns the limits into volts for a 400 V supply', () => {
    // Ideal six-pulse rectifier: V_dc = (3√2/π) V_LL ≈ 1.35 V_LL.
    expect(RECTIFIER_GAIN).toBeCloseTo(1.3505, 4)
    expect(RECTIFIER_GAIN * 400).toBeCloseTo(540, 0)
    const lineRms = (m: number) => 540 * lineFundamental(SCHEME.minMax, m, false) / Math.SQRT2
    expect(lineRms(1)).toBeCloseTo(331, 0)
    expect(lineRms(SPACE_VECTOR_LIMIT)).toBeCloseTo(382, 0)
    expect(100 * lineRms(1) / 400).toBeCloseTo(83, 0)
    expect(100 * lineRms(SPACE_VECTOR_LIMIT) / 400).toBeCloseTo(95, 0)
  })
})

describe('trajectory sampling', () => {
  it('returns six arcs that join end to end for continuous schemes and jump along the diagonal for DPWM1', () => {
    for (const scheme of SCHEMES) {
      const arcs = dutyArcs(scheme, 0.8, 12)
      expect(arcs.length).toBe(6)
      arcs.forEach((arc, k) => {
        expect(arc.length).toBe(13)
        const end = arc[arc.length - 1].duty, start = arcs[(k + 1) % 6][0].duty
        const gap = start.map((value, i) => value - end[i])
        const { alpha, beta } = clarke(gap as Triple)
        expect(Math.hypot(alpha, beta)).toBeLessThan(1e-8)
        if (scheme === SCHEME.discontinuous) expect(Math.abs(gap[0])).toBeCloseTo(dwellTimes(0.8, arc[arc.length - 1].theta).t0, 6)
        else expect(Math.hypot(...gap)).toBeLessThan(1e-8)
      })
    }
  })
})
