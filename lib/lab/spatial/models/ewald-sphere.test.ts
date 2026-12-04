import { describe, expect, it } from 'vitest'
import {
  CENTRINGS, CU_K_ALPHA_1, HORN_TORUS_FRACTION, MO_K_ALPHA_1, RADIATIONS, TRACKING_LIMIT, braggAngle, countReflections, countUpTo,
  crossingAngles, dSpacing, diffractedWavevector, electronWavelength, enumerateReflections, estimateReflections, excitationError,
  excitedIntervals, expectedExcited, experimentFrom, formatIndices, inHornTorus, isAllowed, isSumOfThreeSquares, reciprocalVector,
  rotationRecord, scatteringAngle, sphereState, twoThetaDegrees,
} from './ewald-sphere'

const TAU = 2 * Math.PI
const degrees = (radians: number) => radians * 360 / TAU
// Room-temperature lattice parameters in Å, as tabulated by WebElements from Straumanis & Yu,
// Acta Cryst. A25, 676 (1969) for Cu (361.49 pm), Kohlhaas, Donner & Schmitz-Pranghe, Z. Angew.
// Phys. 23, 245 (1967) for α-Fe (286.65 pm) and Witt, Z. Naturforsch. 22a, 92 (1967) for Al
// (404.95 pm). NBS Circular 539 gives 3.6150, 2.8664 and 4.0494 at 25 °C, 0.0001 Å away.
const COPPER = 3.6149, IRON = 2.8665, ALUMINIUM = 4.0495
const ELECTRONS = electronWavelength(200e3)

/** Deterministic uniform numbers in [0, 1) for the Monte Carlo checks. */
function mulberry32(seed: number) {
  let state = seed
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

describe('wavelengths and Bragg angles', () => {
  it('gives the relativistic electron wavelength', () => {
    // 2.508 pm at 200 kV is the standard tabulated value; 100 and 300 kV are 3.701 and 1.969 pm.
    expect(ELECTRONS).toBeCloseTo(0.02508, 5)
    expect(electronWavelength(100e3)).toBeCloseTo(0.03701, 5)
    expect(electronWavelength(300e3)).toBeCloseTo(0.01969, 5)
    expect(1 / ELECTRONS).toBeCloseTo(39.87, 2)
    expect(COPPER / ELECTRONS).toBeCloseTo(144.1, 1)
    // Low-voltage limit: λ = h/√(2meV) = 12.2643/√V Å.
    expect(electronWavelength(1)).toBeCloseTo(12.2643, 3)
    expect(RADIATIONS.map(source => source.lambda)).toEqual([CU_K_ALPHA_1, MO_K_ALPHA_1, ELECTRONS])
  })
  it('places low-index powder lines where the literature does', () => {
    // NIST X-ray Transition Energies Database: Cu Kα1 1.54059290 Å, Mo Kα1 0.70931715 Å.
    expect(CU_K_ALPHA_1).toBeCloseTo(1.5405929, 4)
    expect(MO_K_ALPHA_1).toBeCloseTo(0.70931715, 4)
    expect(dSpacing(COPPER, 3)).toBeCloseTo(2.0871, 4)
    expect(twoThetaDegrees(COPPER, CU_K_ALPHA_1, 3)).toBeCloseTo(43.32, 2)
    expect(twoThetaDegrees(COPPER, CU_K_ALPHA_1, 4)).toBeCloseTo(50.45, 2)
    // 43.30° is what the rounded d = 2.088 Å of NBS Circular 539 (card 04-0836) gives.
    expect(degrees(2 * braggAngle(CU_K_ALPHA_1, 2.088))).toBeCloseTo(43.30, 2)
    expect(twoThetaDegrees(IRON, CU_K_ALPHA_1, 2)).toBeCloseTo(44.67, 2)
    expect(twoThetaDegrees(ALUMINIUM, CU_K_ALPHA_1, 3)).toBeCloseTo(38.47, 2)
    // NIST SRM 640f silicon: a = 5.431144 Å, 111 at 28.441° for Cu Kα1.
    expect(twoThetaDegrees(5.431144, 1.5405929, 3)).toBeCloseTo(28.441, 3)
    expect(twoThetaDegrees(COPPER, ELECTRONS, 4)).toBeCloseTo(0.795, 3)
  })
  it('has no Bragg angle once λ exceeds 2d', () => {
    expect(braggAngle(4.2, dSpacing(COPPER, 3))).toBeNaN()
    expect(2 * dSpacing(COPPER, 3)).toBeCloseTo(4.174, 3)
    expect(countReflections(COPPER, 2 / 4.2, 'F')).toBe(0)
    expect(countReflections(COPPER, 2 / 4.1, 'F')).toBe(8)
  })
})

describe('centring rules', () => {
  it('agrees with the structure factor of the centring translations', () => {
    const translations = { P: [[0, 0, 0]], I: [[0, 0, 0], [0.5, 0.5, 0.5]], F: [[0, 0, 0], [0.5, 0.5, 0], [0.5, 0, 0.5], [0, 0.5, 0.5]] }
    for (const centring of CENTRINGS) for (let h = -4; h <= 4; h++) for (let k = -4; k <= 4; k++) for (let l = -4; l <= 4; l++) {
      let re = 0, im = 0
      for (const [x, y, z] of translations[centring]) { re += Math.cos(TAU * (h * x + k * y + l * z)); im += Math.sin(TAU * (h * x + k * y + l * z)) }
      expect(isAllowed(h, k, l, centring)).toBe(Math.hypot(re, im) > 1e-9)
    }
  })
  it('reproduces the first lines of the three cubic lattices', () => {
    const lines = (centring: 'P' | 'I' | 'F') => rotationRecord(4, 1, centring, 0, 1.2).families.slice(0, 8)
    expect(lines('P').map(f => f.n2)).toEqual([1, 2, 3, 4, 5, 6, 8, 9])
    expect(lines('I').map(f => f.n2)).toEqual([2, 4, 6, 8, 10, 12, 14, 16])
    expect(lines('F').map(f => f.n2)).toEqual([3, 4, 8, 11, 12, 16, 19, 20])
    expect(lines('I').slice(0, 3).map(f => f.forms)).toEqual(['110', '200', '211'])
    expect(lines('F').slice(0, 3).map(f => f.forms)).toEqual(['111', '200', '220'])
    expect(lines('P')[7].forms).toBe('300/221')
    expect(lines('F').map(f => f.multiplicity)).toEqual([8, 6, 12, 24, 8, 6, 24, 24])
  })
  it('knows which sums of squares exist at all', () => {
    for (let n = 1; n < 200; n++) {
      let found = false
      for (let h = 0; h * h <= n && !found; h++) for (let k = 0; h * h + k * k <= n && !found; k++) {
        const l = Math.round(Math.sqrt(n - h * h - k * k))
        found = h * h + k * k + l * l === n
      }
      expect(isSumOfThreeSquares(n)).toBe(found)
    }
  })
  it('formats indices', () => {
    expect(formatIndices({ h: 1, k: 1, l: -1 })).toBe('11−1')
    expect(formatIndices({ h: 10, k: 0, l: -2 })).toBe('10 0 −2')
  })
})

describe('counting inside the limiting sphere', () => {
  it('counts 112 copper, 86 iron and 168 aluminium reflections for Cu Kα1', () => {
    expect(countReflections(COPPER, 2 / CU_K_ALPHA_1, 'F')).toBe(112)
    expect(countReflections(IRON, 2 / CU_K_ALPHA_1, 'I')).toBe(86)
    expect(countReflections(ALUMINIUM, 2 / CU_K_ALPHA_1, 'F')).toBe(168)
    expect(countReflections(COPPER, 2 / MO_K_ALPHA_1, 'F')).toBe(1066)
    expect(countReflections(COPPER, 2 / ELECTRONS, 'F')).toBe(25087076)
    expect(estimateReflections(COPPER, 2 / CU_K_ALPHA_1, 'F')).toBeCloseTo(108.2, 1)
    expect(estimateReflections(COPPER, 2 / ELECTRONS, 'F') / 25087076).toBeCloseTo(1, 4)
    expect(CU_K_ALPHA_1 / 2).toBeCloseTo(0.770, 3)
  })
  it('matches a brute-force triple loop and converges on the volume estimate', () => {
    for (const centring of CENTRINGS) for (const [a, gMax] of [[COPPER, 1.298], [2.5, 2.82], [6, 2.82], [4.05, 3]]) {
      expect(countReflections(a, gMax, centring)).toBe(enumerateReflections(a, gMax, centring).length)
    }
    for (const centring of CENTRINGS) {
      expect(Math.abs(countReflections(31.7, 2, centring) / estimateReflections(31.7, 2, centring) - 1)).toBeLessThan(0.002)
    }
  })
})

describe('Ewald construction', () => {
  const reflections = enumerateReflections(COPPER, 2 / CU_K_ALPHA_1, 'F')
  it('is Bragg’s law at every crossing, with an elastic diffracted beam', () => {
    let crossings = 0
    for (const { h, k, l, n2 } of reflections) for (const phi of crossingAngles(COPPER, CU_K_ALPHA_1, h, k, l)) {
      crossings++
      expect(Math.abs(excitationError(COPPER, CU_K_ALPHA_1, h, k, l, phi))).toBeLessThan(1e-12)
      expect(Math.hypot(...diffractedWavevector(COPPER, CU_K_ALPHA_1, h, k, l, phi))).toBeCloseTo(1 / CU_K_ALPHA_1, 12)
      // 2θ measured between k_in and k_out equals 2 asin(λ|G|/2), which never enters the construction.
      expect(scatteringAngle(COPPER, CU_K_ALPHA_1, h, k, l, phi)).toBeCloseTo(2 * Math.asin(CU_K_ALPHA_1 * Math.sqrt(n2) / (2 * COPPER)), 10)
    }
    expect(crossings).toBe(136)
  })
  it('keeps |G| and the axial component fixed as the crystal turns', () => {
    for (const phi of [0, 0.7, 2.9, 5.1]) {
      const g = reciprocalVector(COPPER, 3, -1, 1, phi)
      expect(Math.hypot(...g)).toBeCloseTo(Math.sqrt(11) / COPPER, 12)
      expect(g[1]).toBeCloseTo(1 / COPPER, 12)
    }
    expect(reciprocalVector(COPPER, 1, 0, 0, 0)[0]).toBeCloseTo(1 / COPPER, 12)
    expect(reciprocalVector(COPPER, 0, 1, 0, 0)[2]).toBeCloseTo(-1 / COPPER, 12)
    // Positive φ is a right-handed turn about +y: a* swings from +x toward −z.
    expect(reciprocalVector(1, 1, 0, 0, Math.PI / 2)[2]).toBeCloseTo(-1, 12)
  })
  it('finds the same crossings by scanning the turn and bisecting sign changes', () => {
    let found = 0
    for (const { h, k, l } of reflections) {
      const s = (phi: number) => excitationError(COPPER, CU_K_ALPHA_1, h, k, l, phi)
      const roots: number[] = []
      const steps = 7200
      for (let i = 0; i < steps; i++) {
        let low = TAU * i / steps, high = TAU * (i + 1) / steps
        if (s(low) === 0 || s(low) * s(high) >= 0) continue
        for (let n = 0; n < 60; n++) { const mid = (low + high) / 2; if (s(low) * s(mid) <= 0) high = mid; else low = mid }
        roots.push((low + high) / 2)
      }
      const exact = crossingAngles(COPPER, CU_K_ALPHA_1, h, k, l)
      expect(roots.length).toBe(exact.length)
      roots.forEach((root, i) => expect(root).toBeCloseTo(exact[i], 9))
      expect(exact.length > 0).toBe(inHornTorus(COPPER, CU_K_ALPHA_1, h, k, l))
      found += roots.length
    }
    expect(found).toBe(136)
  })
  it('puts copper 111 on the sphere at 71.87° and 198.13°, with its mirror and Friedel mates', () => {
    const angles = crossingAngles(COPPER, CU_K_ALPHA_1, 1, 1, 1)
    expect(degrees(angles[0])).toBeCloseTo(71.87, 2)
    expect(degrees(angles[1])).toBeCloseTo(198.13, 2)
    expect(crossingAngles(COPPER, CU_K_ALPHA_1, 1, 1, -1)).toEqual(angles)
    const mate = crossingAngles(COPPER, CU_K_ALPHA_1, -1, -1, -1)
    expect(degrees(mate[0])).toBeCloseTo(18.13, 2)
    expect(mate[1] - angles[0]).toBeCloseTo(Math.PI, 12)
    expect(crossingAngles(COPPER, CU_K_ALPHA_1, 0, 0, 2)).toEqual([])
    // The worked numbers of the essay: sin θ, the cosine in the crossing condition, the sphere radius.
    expect(Math.sin(braggAngle(CU_K_ALPHA_1, dSpacing(COPPER, 3)))).toBeCloseTo(0.36908, 5)
    expect(-CU_K_ALPHA_1 * 3 / (2 * COPPER * Math.SQRT2)).toBeCloseTo(-0.4520, 4)
    expect(Math.cos(angles[0] + Math.PI / 4)).toBeCloseTo(-0.4520, 4)
    expect(1 / CU_K_ALPHA_1).toBeCloseTo(0.649, 3)
    expect(rotationRecord(COPPER, CU_K_ALPHA_1, 'F', 0.002, 2 / CU_K_ALPHA_1).families).toHaveLength(8)
  })
})

describe('a crystal held still', () => {
  it('excites nothing in a perfect crystal and τΣd reflections on average in a real one', () => {
    const perfect = rotationRecord(COPPER, CU_K_ALPHA_1, 'F', 1e-9, 2 / CU_K_ALPHA_1)
    for (let i = 0; i < 1000; i++) expect(sphereState(perfect.reflections, COPPER, CU_K_ALPHA_1, 1e-9, 0.001 + i * 0.00628).excited).toEqual([])
    const sum = perfect.reflections.reduce((total, { n2 }) => total + dSpacing(COPPER, n2), 0)
    expect(sum).toBeCloseTo(122.1, 1)
    expect(expectedExcited(COPPER, CU_K_ALPHA_1, 'F', 0.002)).toBeCloseTo(0.002 * sum, 12)
    expect(expectedExcited(COPPER, CU_K_ALPHA_1, 'F', 0.002)).toBeCloseTo(0.244, 3)
    expect(expectedExcited(COPPER, CU_K_ALPHA_1, 'F', 0.0002)).toBeCloseTo(0.0244, 4)
  })
  it('agrees with a Monte Carlo over random beam directions', () => {
    // Independent of the rotation code: only the direction of the beam in the crystal frame matters.
    const random = mulberry32(20261202), k0 = 1 / CU_K_ALPHA_1
    const reflections = enumerateReflections(COPPER, 2 * k0, 'F')
    const trials = 120000
    let excited = 0, any = 0
    for (let t = 0; t < trials; t++) {
      const z = 2 * random() - 1, azimuth = TAU * random(), r = Math.sqrt(1 - z * z)
      const beam = [k0 * r * Math.cos(azimuth), k0 * r * Math.sin(azimuth), k0 * z]
      let count = 0
      for (const { h, k, l } of reflections) {
        if (Math.abs(Math.hypot(beam[0] + h / COPPER, beam[1] + k / COPPER, beam[2] + l / COPPER) - k0) <= 0.002) count++
      }
      excited += count
      if (count) any++
    }
    expect(Math.abs(excited / trials - 0.2442)).toBeLessThan(0.006)
    // About one random orientation in five has anything lit at τ = 0.002 Å⁻¹.
    expect(any / trials).toBeGreaterThan(0.19)
    expect(any / trials).toBeLessThan(0.23)
  })
})

describe('the rotation method', () => {
  const record = rotationRecord(COPPER, CU_K_ALPHA_1, 'F', 0.002, 2 / CU_K_ALPHA_1)
  it('records 68 of copper’s 112 reflections in a full turn about [001]', () => {
    expect(record.reflections).toHaveLength(112)
    expect(record.sortedFirst).toHaveLength(68)
    expect(record.reflections.filter(({ h, k, l }) => inHornTorus(COPPER, CU_K_ALPHA_1, h, k, l))).toHaveLength(68)
    expect(record.families.map(f => `${f.forms} ${f.firstAngles.length}/${f.multiplicity}`)).toEqual(
      ['111 8/8', '200 4/6', '220 12/12', '311 16/24', '222 8/8', '400 4/6', '331 8/24', '420 8/24'])
    expect(countUpTo(record.sortedFirst, 0)).toBe(0)
    expect(countUpTo(record.sortedFirst, crossingAngles(COPPER, CU_K_ALPHA_1, 1, 1, 1)[0])).toBe(27)
    expect(countUpTo(record.sortedFirst, TAU)).toBe(68)
    const iron = rotationRecord(IRON, CU_K_ALPHA_1, 'I', 0.002, 2 / CU_K_ALPHA_1)
    expect([iron.sortedFirst.length, iron.reflections.length]).toEqual([52, 86])
    expect(iron.families[5]).toMatchObject({ forms: '222', multiplicity: 8, firstAngles: [] })
    const moly = rotationRecord(COPPER, MO_K_ALPHA_1, 'F', 0.002, 2 / MO_K_ALPHA_1)
    expect([moly.sortedFirst.length, moly.reflections.length]).toEqual([664, 1066])
  })
  it('is lit for 12.5% of the turn, as a brute-force scan of angles confirms', () => {
    expect(100 * record.litFraction).toBeCloseTo(12.48, 2)
    expect(record.litIntervals).toHaveLength(80)
    expect(record.meanExcited).toBeCloseTo(0.2129, 4)
    const samples = 200000
    let lit = 0, sum = 0
    for (let i = 0; i < samples; i++) {
      const count = sphereState(record.reflections, COPPER, CU_K_ALPHA_1, 0.002, TAU * (i + 0.5) / samples).excited.length
      sum += count
      if (count) lit++
    }
    expect(lit / samples).toBeCloseTo(record.litFraction, 3)
    expect(sum / samples).toBeCloseTo(record.meanExcited, 3)
    const fine = rotationRecord(COPPER, CU_K_ALPHA_1, 'F', 0.0002, 2 / CU_K_ALPHA_1)
    expect(100 * fine.litFraction).toBeCloseTo(1.25, 2)
  })
  it('agrees interval by interval with the excitation error', () => {
    for (const [h, k, l] of [[1, 1, 1], [2, 0, 0], [4, 2, 0], [0, 0, 2], [-3, 1, 1]]) {
      const intervals = excitedIntervals(COPPER, CU_K_ALPHA_1, h, k, l, 0.002)
      for (let i = 0; i < 3600; i++) {
        const phi = TAU * (i + 0.5) / 3600
        const inside = intervals.some(([from, to]) => phi >= from && phi <= to)
        expect(inside).toBe(Math.abs(excitationError(COPPER, CU_K_ALPHA_1, h, k, l, phi)) <= 0.002)
      }
    }
  })
  it('sweeps a horn torus holding 3π/16 of the limiting sphere', () => {
    expect(HORN_TORUS_FRACTION).toBeCloseTo(0.5890, 4)
    // Midpoint quadrature of the torus volume in cylindrical coordinates, in units of 1/λ.
    const n = 1500
    let volume = 0
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const xi = 2 * (i + 0.5) / n, zeta = -1 + 2 * (j + 0.5) / n
      if ((xi - 1) ** 2 + zeta ** 2 <= 1) volume += TAU * xi * (2 / n) * (2 / n)
    }
    expect(volume / (2 * Math.PI ** 2)).toBeCloseTo(1, 3)
    expect(volume / (4 / 3 * Math.PI * 8)).toBeCloseTo(HORN_TORUS_FRACTION, 3)
    const dense = enumerateReflections(31.7, 2, 'P')
    expect(dense.filter(({ h, k, l }) => inHornTorus(31.7, 1, h, k, l)).length / dense.length).toBeCloseTo(HORN_TORUS_FRACTION, 3)
    expect(68 / 112).toBeCloseTo(0.607, 3)
  })
})

describe('200 kV electrons', () => {
  const setup = experimentFrom({ radiation: 2, centring: 2, a: COPPER, tolerance: 20 })
  it('lights 20 reflections of the zero-order zone at once along [100]', () => {
    expect(setup.gMax).toBe(TRACKING_LIMIT)
    expect(setup.complete).toBe(false)
    expect(setup.record.reflections).toHaveLength(1362)
    const { excited } = sphereState(setup.record.reflections, COPPER, setup.lambda, setup.tolerance, 0)
    expect(excited).toHaveLength(20)
    expect(excited.every(index => setup.record.reflections[index].h === 0)).toBe(true)
    const byFamily = new Map<number, number>()
    for (const index of excited) byFamily.set(setup.record.reflections[index].n2, (byFamily.get(setup.record.reflections[index].n2) ?? 0) + 1)
    expect([...byFamily]).toEqual([[4, 4], [8, 4], [16, 4], [20, 8]])
    expect(setup.record.litFraction).toBeCloseTo(1, 12)
    expect(sphereState(setup.record.reflections, COPPER, setup.lambda, setup.tolerance, Math.PI / 4).excited).toHaveLength(22)
    // With X-rays the same orientation and a 10 times tighter tolerance lights nothing.
    const xray = experimentFrom({ radiation: 0, centring: 2, a: COPPER, tolerance: 2 })
    expect(xray.complete).toBe(true)
    const still = sphereState(xray.record.reflections, COPPER, xray.lambda, xray.tolerance, 0)
    expect(still.excited).toEqual([])
    expect(Math.abs(still.error)).toBeCloseTo(0.0688, 4)
  })
  it('has excitation error λG²/2 in the zero-order zone, vanishing as λ → 0', () => {
    expect(excitationError(COPPER, ELECTRONS, 0, 0, 2, 0)).toBeCloseTo(0.00384, 5)
    expect(excitationError(COPPER, ELECTRONS, 0, 0, 2, 0)).toBeCloseTo(ELECTRONS * 4 / COPPER ** 2 / 2, 6)
    expect(excitationError(COPPER, ELECTRONS, 0, 2, 4, 0)).toBeCloseTo(0.0192, 4)
    expect(excitationError(COPPER, ELECTRONS, 0, 4, 4, 0)).toBeGreaterThan(0.02)
    expect(Math.sqrt(2 * 0.02 / ELECTRONS)).toBeCloseTo(1.263, 3)
    expect(excitationError(COPPER, 1e-6, 0, 2, 4, 0)).toBeLessThan(1e-6)
    // The row along the rotation axis never leaves the tolerance band: 002 is lit at every angle.
    expect(excitedIntervals(COPPER, ELECTRONS, 0, 0, 2, 0.02)).toEqual([[0, TAU]])
  })
  it('separates reflections that cross the sphere from those merely inside the tolerance', () => {
    // Within 3 Å⁻¹ only the ten axial points 00l (l = ±2 … ±10) never cross: 1,362 − 10 = 1,352.
    const { reflections, sortedFirst, firstAngle } = setup.record
    const crossing = reflections.filter(({ h, k, l }) => inHornTorus(COPPER, ELECTRONS, h, k, l))
    expect(crossing).toHaveLength(1352)
    expect(reflections.filter(({ h, k }) => h === 0 && k === 0)).toHaveLength(10)
    // The Lab's whole-turn readout counts 'excited', which adds 00±2 and 00±4: they sit within
    // 0.02 Å⁻¹ of the sphere at every angle (λG²/2 = 0.0038 and 0.0153 Å⁻¹) without crossing it.
    expect(sortedFirst).toHaveLength(1356)
    const extra = reflections.filter(({ h, k, l }, i) => Number.isFinite(firstAngle[i]) && !inHornTorus(COPPER, ELECTRONS, h, k, l))
    expect(extra.map(({ h, k, l }) => `${h},${k},${l}`).sort()).toEqual(['0,0,-2', '0,0,-4', '0,0,2', '0,0,4'])
    // With X-rays at the Lab's tolerances the two counts agree: 68 of copper's 112.
    for (const tolerance of [0.5, 2, 10, 30]) expect(experimentFrom({ radiation: 0, centring: 2, a: COPPER, tolerance }).record.sortedFirst).toHaveLength(68)
  })
  it('counts hkl and its opposite as two reflections that are never on the sphere together', () => {
    const copper = enumerateReflections(COPPER, 2 / CU_K_ALPHA_1, 'F')
    expect(copper).toHaveLength(112)
    expect(copper.some(({ n2 }) => n2 === 0)).toBe(false)
    const keys = new Set(copper.map(({ h, k, l }) => `${h},${k},${l}`))
    for (const { h, k, l } of copper) expect(keys.has(`${-h},${-k},${-l}`)).toBe(true)
    // When hkl is exactly on the sphere its opposite is outside it by √(1/λ² + 2G²) − 1/λ, at least
    // 0.289 Å⁻¹ here (the 111 value), so a Friedel pair is never recorded at the same instant.
    let checked = 0
    for (const { h, k, l, n2 } of copper) for (const phi of crossingAngles(COPPER, CU_K_ALPHA_1, h, k, l)) {
      const opposite = excitationError(COPPER, CU_K_ALPHA_1, -h, -k, -l, phi)
      expect(opposite).toBeCloseTo(Math.hypot(1 / CU_K_ALPHA_1, Math.sqrt(2 * n2) / COPPER) - 1 / CU_K_ALPHA_1, 9)
      expect(opposite).toBeGreaterThan(0.289)
      checked++
    }
    expect(checked).toBe(136)
  })
})
