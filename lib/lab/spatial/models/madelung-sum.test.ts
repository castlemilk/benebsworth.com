import { describe, expect, it } from 'vitest'
import {
  COULOMB_KJ_ANGSTROM,
  MAX_SIZE,
  METHOD_KEYS,
  NACL_BORN_EXPONENT,
  NACL_BORN_HABER,
  PLATE_SIZE,
  STRUCTURES,
  bornHaberLatticeEnthalpy,
  bornLande,
  coulombEnergy,
  cubeIons,
  cubeStep,
  erfc,
  evjenTerminationShift,
  latticeShells,
  madelungBenson,
  madelungEwald,
  madelungLimit,
  madelungState,
  methodSeries,
  siteCharge,
  sphereIons,
  sphereSteps,
  stepIndexAt,
} from './madelung-sum'

/** Madelung constants to 12 figures, as tabulated in the lattice-sum literature. */
const M_NACL = 1.747564594633
const M_CSCL = 1.762674773071
const M_ZNS = 1.638055053389

describe('complementary error function', () => {
  it('matches reference values from an independent implementation to 1e-15', () => {
    const reference: [number, number][] = [
      [0.1, 0.8875370839817152],
      [0.5, 0.4795001221869535],
      [1, 0.15729920705028516],
      [1.5, 0.033894853524689274],
      [2, 0.0046777349810472645],
      [2.4999, 0.00040716990033345127],
      [2.5, 0.000406952017444959],
      [3, 2.2090496998585438e-5],
      [4, 1.541725790028002e-8],
      [5, 1.537459794428035e-12],
      [6, 2.1519736712498913e-17],
    ]
    for (const [x, value] of reference) expect(Math.abs(erfc(x) - value)).toBeLessThan(1e-15)
    expect(erfc(0)).toBe(1)
    expect(erfc(-0.7) + erfc(0.7)).toBeCloseTo(2, 15)
  })
})

describe('Madelung constants by convergent methods', () => {
  it('gives the same NaCl constant from Ewald at three splitting parameters and from Benson’s series', () => {
    for (const alphaCell of [2.6, 3.4, 4.4]) expect(madelungEwald('nacl', alphaCell)).toBeCloseTo(M_NACL, 11)
    expect(madelungBenson()).toBeCloseTo(M_NACL, 11)
    // Agreement to 12 decimal places between the two methods and between the three widths.
    expect(Math.abs(madelungBenson() - madelungEwald('nacl'))).toBeLessThan(5e-13)
    expect(Math.abs(madelungEwald('nacl', 2.6) - madelungEwald('nacl', 4.4))).toBeLessThan(5e-13)
    expect(madelungEwald('nacl').toFixed(12)).toBe('1.747564594633')
    expect(madelungBenson().toFixed(12)).toBe('1.747564594633')
    expect(madelungLimit('nacl')).toBe(madelungEwald('nacl'))
    expect(madelungLimit('nacl').toFixed(6)).toBe('1.747565')
  })

  it('gives CsCl 1.762675 and zincblende 1.638055 independently of the splitting parameter', () => {
    for (const alphaCell of [2.6, 3.4, 4.4]) {
      expect(madelungEwald('cscl', alphaCell)).toBeCloseTo(M_CSCL, 11)
      expect(madelungEwald('zincblende', alphaCell)).toBeCloseTo(M_ZNS, 11)
    }
    expect(madelungLimit('cscl').toFixed(6)).toBe('1.762675')
    expect(madelungLimit('cscl').toFixed(5)).toBe('1.76267')
    expect(madelungEwald('zincblende').toFixed(5)).toBe('1.63806')
  })
})

describe('lattice geometry', () => {
  it('assigns alternating charges in rock salt and body-centred charges in caesium chloride', () => {
    expect(siteCharge('nacl', 0, 0, 0)).toBe(1)
    expect(siteCharge('nacl', 1, 0, 0)).toBe(-1)
    expect(siteCharge('nacl', -1, -1, 0)).toBe(1)
    expect(siteCharge('nacl', -1, -1, -1)).toBe(-1)
    expect(siteCharge('cscl', 0, 0, 0)).toBe(1)
    expect(siteCharge('cscl', 1, 1, -1)).toBe(-1)
    expect(siteCharge('cscl', -2, 0, 2)).toBe(1)
    expect(siteCharge('cscl', 1, 0, 0)).toBe(0)
    expect(siteCharge('cscl', 1, 1, 2)).toBe(0)
  })

  it('counts the rock-salt shells as the sums of three squares: 6, 12, 8, 6, 24, 24, none, 12, 30', () => {
    const shells = latticeShells('nacl', 3)
    expect(shells.map(shell => shell.n2)).toEqual([1, 2, 3, 4, 5, 6, 8, 9])
    expect(shells.map(shell => shell.count)).toEqual([6, 12, 8, 6, 24, 24, 12, 30])
    // Every ion of a shell has the charge (−1)^n, so a shell is entirely one species.
    for (const shell of shells) expect(shell.charge).toBe(shell.n2 % 2 === 0 ? shell.count : -shell.count)
    expect(sphereIons('nacl', 3)).toHaveLength(122)
    expect(sphereIons('nacl', 4)).toHaveLength(256)
  })

  it('counts the caesium chloride shells: 8 Cl at r₀, 6 Cs at 2/√3 r₀, 12 Cs, 24 Cl, 8 Cs', () => {
    const shells = latticeShells('cscl', 2)
    expect(shells.map(shell => shell.n2)).toEqual([3, 4, 8, 11, 12])
    expect(shells.map(shell => shell.count)).toEqual([8, 6, 12, 24, 8])
    expect(shells.map(shell => shell.charge)).toEqual([-8, 6, 12, -24, 8])
    expect(shells[0].distance).toBeCloseTo(1, 14)
    expect(shells[1].distance).toBeCloseTo(2 / Math.sqrt(3), 14)
    expect(shells[4].distance).toBeCloseTo(2, 14)
    expect(STRUCTURES.cscl.coordination).toBe(8)
    expect(STRUCTURES.nacl.coordination).toBe(6)
  })

  it('approaches the continuum density: 4πR³/3 ions per sphere in rock salt', () => {
    const ions = sphereIons('nacl', 8).length
    expect(ions).toBe(2108)
    expect(Math.abs(ions / ((4 * Math.PI * 512) / 3) - 1)).toBeLessThan(0.02)
  })
})

describe('whole-ion spheres: adding shells in order of distance', () => {
  const steps = sphereSteps('nacl', PLATE_SIZE)

  it('reproduces the closed-form first partial sums 6, 6 − 12/√2, …', () => {
    const closed = [
      6,
      6 - 12 / Math.SQRT2,
      6 - 12 / Math.SQRT2 + 8 / Math.sqrt(3),
      6 - 12 / Math.SQRT2 + 8 / Math.sqrt(3) - 6 / 2,
      6 - 12 / Math.SQRT2 + 8 / Math.sqrt(3) - 6 / 2 + 24 / Math.sqrt(5),
    ]
    closed.forEach((value, index) => expect(steps[index].sum).toBeCloseTo(value, 12))
    expect(steps.slice(0, 8).map(step => step.sum.toFixed(3))).toEqual(['6.000', '-2.485', '2.134', '-0.866', '9.867', '0.069', '-4.174', '5.826'])
    expect(steps.slice(0, 5).map(step => step.term.toFixed(3))).toEqual(['6.000', '-8.485', '4.619', '-3.000', '10.733'])
    expect(steps.slice(0, 8).map(step => step.netCharge)).toEqual([-5, 7, -1, 5, -19, 5, 17, -13])
  })

  it('has terms that do not shrink: their mean size over n ≤ 64 is 2π to within 2%', () => {
    const total = steps.reduce((sum, step) => sum + Math.abs(step.term), 0)
    expect(steps[steps.length - 1].n2).toBe(64)
    expect(Math.abs(total / 64 / (2 * Math.PI) - 1)).toBeLessThan(0.02)
    // The largest term in the last quarter of the range is larger than the first term.
    const late = steps.filter(step => step.n2 > 48).map(step => Math.abs(step.term))
    expect(Math.max(...late)).toBeGreaterThan(6)
    // Terms alternate in sign with the parity of n.
    for (const step of steps) expect(Math.sign(step.term)).toBe(step.n2 % 2 === 0 ? -1 : 1)
  })

  it('swings between −8.87 and +13.04 out to 8 r₀ and ends each whole radius far from the limit', () => {
    const sums = steps.map(step => step.sum)
    expect(Math.min(...sums).toFixed(2)).toBe('-8.87')
    expect(Math.max(...sums).toFixed(2)).toBe('13.04')
    const atRadius = (radius: number) => steps.filter(step => step.distance <= radius + 1e-9).at(-1)!
    expect([1, 2, 3, 4].map(radius => atRadius(radius).sum.toFixed(4))).toEqual(['6.0000', '-0.8665', '5.8260', '-4.5087'])
    expect([1, 2, 3, 4].map(radius => atRadius(radius).netCharge)).toEqual([-5, 5, -13, 25])
    // The swing does not die away: the second half of the range swings wider than the first.
    const early = steps.filter(step => step.distance <= 4).map(step => step.sum)
    const late = steps.filter(step => step.distance > 4).map(step => step.sum)
    expect(Math.max(...late) - Math.min(...late)).toBeGreaterThan(Math.max(...early) - Math.min(...early))
  })

  it('is the limit minus the net charge over the radius, to within the neutralised sphere’s wobble', () => {
    for (const step of steps) expect(step.neutralised).toBeCloseTo(step.sum + step.netCharge / step.distance, 12)
    const limit = madelungLimit('nacl')
    const deviation = (from: number) => Math.max(...steps.filter(step => step.distance >= from).map(step => Math.abs(step.neutralised - limit)))
    expect(deviation(2)).toBeLessThan(0.38)
    expect(deviation(4)).toBeLessThan(0.2)
    const atRadius = (radius: number) => steps.filter(step => step.distance <= radius + 1e-9).at(-1)!
    expect([1, 2, 3, 4].map(radius => atRadius(radius).neutralised.toFixed(4))).toEqual(['1.0000', '1.6335', '1.4927', '1.7413'])
    // Worked example of the essay: shell 5 at √5 r₀.
    expect(steps[4].netCharge).toBe(-19)
    expect((steps[4].netCharge / steps[4].distance).toFixed(2)).toBe('-8.50')
    expect(steps[4].neutralised.toFixed(2)).toBe('1.37')
  })
})

describe('cubes in rock salt', () => {
  const limit = madelungLimit('nacl')

  it('gives the Evjen cubes 1.4560, 1.7518, 1.7470, 1.7477 with the closed form 3 − 3/√2 + 1/√3 first', () => {
    expect(cubeStep('nacl', 1, 'evjen').sum).toBeCloseTo(3 - 3 / Math.SQRT2 + 1 / Math.sqrt(3), 13)
    expect([1, 2, 3, 4, 5].map(n => cubeStep('nacl', n, 'evjen').sum.toFixed(4))).toEqual(['1.4560', '1.7518', '1.7470', '1.7477', '1.7475'])
    expect((cubeStep('nacl', 2, 'evjen').sum - limit).toFixed(4)).toBe('0.0042')
    expect((cubeStep('nacl', 3, 'evjen').sum - limit).toFixed(4)).toBe('-0.0005')
    expect((100 * (cubeStep('nacl', 2, 'evjen').sum - limit) / limit).toFixed(2)).toBe('0.24')
    expect((100 * (cubeStep('nacl', 3, 'evjen').sum - limit) / limit).toFixed(2)).toBe('-0.03')
    expect(Math.abs(cubeStep('nacl', 8, 'evjen').sum - limit)).toBeLessThan(1e-5)
    expect(cubeStep('nacl', 8, 'evjen').sum.toFixed(6)).toBe('1.747574')
  })

  it('keeps every Evjen cube neutral with no second moment, and counts its fractions', () => {
    for (let n = 1; n <= 6; n++) {
      const cube = cubeStep('nacl', n, 'evjen')
      expect(Math.abs(cube.netCharge)).toBeLessThan(1e-12)
      expect(Math.abs(cube.secondMoment)).toBeLessThan(1e-9)
      expect(evjenTerminationShift('nacl', n)).toBeCloseTo(0, 12)
      expect(cube.ions).toBe(Math.pow(2 * n + 1, 3) - 1)
      // 6 faces, 12 edges and 8 corners of a cube of (2n + 1)³ sites.
      expect(cube.weights).toEqual({
        full: Math.pow(2 * n - 1, 3) - 1,
        half: 6 * Math.pow(2 * n - 1, 2),
        quarter: 12 * (2 * n - 1),
        eighth: 8,
      })
    }
    expect(cubeStep('nacl', 2, 'evjen').weights).toEqual({ full: 26, half: 54, quarter: 36, eighth: 8 })
    const weighted = cubeIons('nacl', 2, 'evjen').reduce((sum, ion) => sum + ion.weight, 0)
    // 4³ = 64 cells of volume d³ each hold one ion's worth of charge, less the reference ion.
    expect(weighted).toBeCloseTo(63, 12)
  })

  it('converges about as the inverse fourth power of the half-width for Evjen cubes', () => {
    for (const n of [2, 3, 4]) {
      const ratio = Math.abs(cubeStep('nacl', n, 'evjen').sum - limit) / Math.abs(cubeStep('nacl', 2 * n, 'evjen').sum - limit)
      expect(ratio).toBeGreaterThan(12)
      expect(ratio).toBeLessThan(140)
    }
    const ratio = Math.abs(cubeStep('nacl', 4, 'evjen').sum - limit) / Math.abs(cubeStep('nacl', 8, 'evjen').sum - limit)
    expect(ratio).toBeGreaterThan(15)
    expect(ratio).toBeLessThan(17)
    // Errors alternate in sign from cube to cube.
    for (let n = 1; n <= 7; n++) {
      expect(Math.sign(cubeStep('nacl', n, 'evjen').sum - limit)).toBe(-Math.sign(cubeStep('nacl', n + 1, 'evjen').sum - limit))
    }
  })

  it('leaves a whole-ion cube with charge ∓e and an error that falls only as 1/N', () => {
    expect([1, 2, 3, 4].map(n => cubeStep('nacl', n, 'whole').sum.toFixed(4))).toEqual(['2.1335', '1.5166', '1.9125', '1.6193'])
    for (let n = 1; n <= PLATE_SIZE; n++) {
      const cube = cubeStep('nacl', n, 'whole')
      expect(cube.netCharge).toBe(n % 2 === 0 ? 1 : -1)
      expect(cube.weights.full).toBe(cube.ions)
      const scaled = n * Math.abs(cube.sum - limit)
      expect(scaled).toBeGreaterThan(0.38)
      expect(scaled).toBeLessThan(0.56)
      if (n > 1) expect(Math.abs(cube.sum - limit)).toBeLessThan(Math.abs(cubeStep('nacl', n - 1, 'whole').sum - limit))
    }
    // The 3 × 3 × 3 cube is exactly the first three shells.
    expect(cubeStep('nacl', 1, 'whole').sum).toBeCloseTo(sphereSteps('nacl', 2)[2].sum, 12)
  })
})

describe('caesium chloride: neutral cubes that settle on the wrong numbers', () => {
  const limit = madelungLimit('cscl')
  const shift = (Math.PI * Math.sqrt(3)) / 4

  it('gives the Evjen cubes 1.0000, 3.0648, 0.4397, 3.1024 and whole cubes that run away', () => {
    expect(cubeStep('cscl', 1, 'evjen').sum).toBeCloseTo(1, 13)
    expect([1, 2, 3, 4].map(n => cubeStep('cscl', n, 'evjen').sum.toFixed(4))).toEqual(['1.0000', '3.0648', '0.4397', '3.1024'])
    for (let n = 1; n <= PLATE_SIZE; n++) expect(Math.abs(cubeStep('cscl', n, 'evjen').netCharge)).toBeLessThan(1e-12)
    expect([1, 2, 3, 4].map(n => cubeStep('cscl', n, 'whole').netCharge)).toEqual([-7, 19, -37, 61])
    expect([1, 2, 3, 4].map(n => cubeStep('cscl', n, 'whole').sum.toFixed(2))).toEqual(['8.00', '-8.54', '16.19', '-16.79'])
    for (let n = 2; n <= PLATE_SIZE; n++) {
      expect(Math.abs(cubeStep('cscl', n, 'whole').sum - limit)).toBeGreaterThan(Math.abs(cubeStep('cscl', n - 1, 'whole').sum - limit))
    }
  })

  it('has a second moment of ±3/8 e d² per unit volume, which shifts the limit by ±π√3/4 = ±1.3603', () => {
    expect(shift.toFixed(4)).toBe('1.3603')
    for (let n = 1; n <= 10; n++) {
      const cube = cubeStep('cscl', n, 'evjen')
      const sign = n % 2 === 0 ? 1 : -1
      expect(cube.secondMoment / Math.pow(2 * n, 3)).toBeCloseTo((sign * 3) / 8, 12)
      expect(evjenTerminationShift('cscl', n)).toBeCloseTo(sign * shift, 12)
    }
    expect((limit + shift).toFixed(4)).toBe('3.1230')
    expect((limit - shift).toFixed(4)).toBe('0.4023')
  })

  it('approaches M ± π√3/4 as 1/N², so the mean of successive cubes approaches M', () => {
    for (const n of [12, 13, 16, 17]) {
      const sign = n % 2 === 0 ? 1 : -1
      const residual = cubeStep('cscl', n, 'evjen').sum - (limit + sign * shift)
      expect(Math.abs(residual)).toBeLessThan(0.0025)
      // The block overshoots towards M: sign × residual × N² is steady, near −1/3.
      expect(sign * residual * n * n).toBeGreaterThan(-0.36)
      expect(sign * residual * n * n).toBeLessThan(-0.3)
    }
    const mean = (n: number) => (cubeStep('cscl', n, 'evjen').sum + cubeStep('cscl', n - 1, 'evjen').sum) / 2
    expect(mean(3).toFixed(4)).toBe('1.7522')
    expect(Math.abs(mean(4) - limit)).toBeLessThan(0.01)
    expect(Math.abs(mean(16) - limit)).toBeLessThan(1e-4)
  })

  it('never makes a neutral sphere: inversion pairs the neighbours, so the net charge is odd', () => {
    for (const structure of ['nacl', 'cscl'] as const) {
      for (const step of sphereSteps(structure, PLATE_SIZE)) {
        expect(step.count % 2).toBe(0)
        expect(Math.abs(step.netCharge) % 2).toBe(1)
      }
    }
    expect(sphereSteps('nacl', 3).slice(0, 5).map(step => step.netCharge)).toEqual([-5, 7, -1, 5, -19])
    expect(sphereSteps('nacl', 3)[4].ions).toBe(56)
  })

  it('swings on whole-ion spheres and wobbles near the limit on neutralised ones', () => {
    const steps = sphereSteps('cscl', PLATE_SIZE)
    expect(steps.slice(0, 5).map(step => step.sum.toFixed(3))).toEqual(['8.000', '2.804', '-4.545', '7.989', '3.989'])
    const sums = steps.map(step => step.sum)
    expect(Math.min(...sums).toFixed(1)).toBe('-11.7')
    expect(Math.max(...sums).toFixed(1)).toBe('15.1')
    const deviation = Math.max(...steps.filter(step => step.distance >= 2).map(step => Math.abs(step.neutralised - limit)))
    expect(deviation).toBeLessThan(0.29)
  })
})

describe('lattice energy of sodium chloride', () => {
  it('converts the Madelung constant to −861.0 kJ/mol and Born–Landé to −753.4 kJ/mol', () => {
    expect(COULOMB_KJ_ANGSTROM).toBeCloseTo(1389.3546, 3)
    const limit = madelungLimit('nacl')
    expect(coulombEnergy(limit, 2.82).toFixed(1)).toBe('-861.0')
    expect(bornLande(limit, 2.82, NACL_BORN_EXPONENT).toFixed(1)).toBe('-753.4')
    expect(bornLande(limit, 2.82, NACL_BORN_EXPONENT)).toBeCloseTo((7 / 8) * coulombEnergy(limit, 2.82), 10)
    // The brief's −756 kJ/mol needs r₀ = 2.81 Å, not 2.82 Å.
    expect(bornLande(limit, 2.81, NACL_BORN_EXPONENT).toFixed(0)).toBe('-756')
    expect(coulombEnergy(madelungLimit('cscl'), 3.57).toFixed(1)).toBe('-686.0')
  })

  it('closes the Born–Haber cycle at −787 kJ/mol, 4.3% below the Born–Landé estimate', () => {
    const cycle = bornHaberLatticeEnthalpy()
    expect(cycle).toBeCloseTo(-787.2, 9)
    expect(cycle.toFixed(0)).toBe('-787')
    expect(NACL_BORN_HABER.formation - NACL_BORN_HABER.sublimationNa - NACL_BORN_HABER.ionisationNa - NACL_BORN_HABER.atomisationCl + NACL_BORN_HABER.electronAffinityCl).toBe(cycle)
    const estimate = bornLande(madelungLimit('nacl'), 2.82, NACL_BORN_EXPONENT)
    expect((100 * (cycle - estimate) / cycle).toFixed(1)).toBe('4.3')
    expect((cycle - estimate).toFixed(0)).toBe('-34')
  })
})

describe('Lab state', () => {
  it('resolves the entry frame: Evjen cube 2 of rock salt', () => {
    const state = madelungState({ structure: 0, method: 3, size: 2 }, 1)
    expect(state.structure.key).toBe('nacl')
    expect(state.method).toBe('evjen')
    expect(state.steps).toHaveLength(2)
    expect(state.stepIndex).toBe(1)
    expect(state.step.value.toFixed(4)).toBe('1.7518')
    expect(state.step.ions).toBe(124)
    expect(state.error.toFixed(4)).toBe('0.0042')
    expect(state.errorPercent.toFixed(2)).toBe('0.24')
    expect(state.energy.toFixed(1)).toBe('-863.1')
    expect(state.limitEnergy.toFixed(1)).toBe('-861.0')
    expect(state.pairMean).toBeCloseTo((1.4560299 + 1.7517691) / 2, 6)
    expect(state.blockLimit).toBeCloseTo(state.limit, 12)
    expect(state.faces).toBe('mixed')
  })

  it('walks the timeline from the first step to the chosen size', () => {
    expect(stepIndexAt(0, 8)).toBe(0)
    expect(stepIndexAt(0.5, 8)).toBe(3)
    expect(stepIndexAt(1, 8)).toBe(7)
    expect(stepIndexAt(0.5, 2)).toBe(0)
    expect(stepIndexAt(0.51, 2)).toBe(1)
    expect(stepIndexAt(0.5, 3)).toBe(1)
    expect(stepIndexAt(Number.NaN, 3)).toBe(2)
    const sphere = (fraction: number) => madelungState({ structure: 0, method: 0, size: 3 }, fraction)
    expect(sphere(0).steps).toHaveLength(8)
    expect(sphere(0).step.value).toBe(6)
    expect(sphere(0.5).step.value.toFixed(4)).toBe('-0.8665')
    expect(sphere(1).step.value.toFixed(4)).toBe('5.8260')
    expect(sphere(1).shell?.n2).toBe(9)
    expect(sphere(1).shell?.count).toBe(30)
    expect(sphere(1).cube).toBeUndefined()
    for (const fraction of [0, 0.2, 0.4, 0.6, 0.8, 1]) {
      const state = sphere(fraction)
      expect(state.shell?.sum).toBe(state.step.value)
      expect(state.shell?.ions).toBe(state.step.ions)
    }
  })

  it('names the faces of caesium chloride cubes and the limit each termination approaches', () => {
    const odd = madelungState({ structure: 1, method: 3, size: 3 }, 1)
    expect(odd.faces).toBe('anion')
    expect(odd.step.value.toFixed(4)).toBe('0.4397')
    expect(odd.blockLimit?.toFixed(4)).toBe('0.4023')
    expect(odd.pairMean?.toFixed(4)).toBe('1.7522')
    const even = madelungState({ structure: 1, method: 3, size: 2 }, 1)
    expect(even.faces).toBe('cation')
    expect(even.blockLimit?.toFixed(4)).toBe('3.1230')
    expect(even.pairMean?.toFixed(4)).toBe('2.0324')
    expect(madelungState({ structure: 1, method: 3, size: 3 }, 0).pairMean).toBeUndefined()
  })

  it('clamps and rounds controls, and tabulates every method out to the plate size', () => {
    const low = madelungState({ structure: -3, method: -1, size: 0 }, 1)
    expect(low.structure.key).toBe('nacl')
    expect(low.method).toBe('sphere')
    expect(low.size).toBe(1)
    const high = madelungState({ structure: 9, method: 9, size: 99 }, 1)
    expect(high.structure.key).toBe('cscl')
    expect(high.method).toBe('evjen')
    expect(high.size).toBe(MAX_SIZE)
    expect(madelungState({ structure: 0.4, method: 2.6, size: 2.4 }, 1).method).toBe('evjen')
    for (const structure of ['nacl', 'cscl'] as const) {
      const series = methodSeries(structure)
      for (const key of METHOD_KEYS) {
        expect(series[key].length).toBeGreaterThanOrEqual(PLATE_SIZE)
        expect(series[key].at(-1)!.size).toBeCloseTo(PLATE_SIZE, 9)
        for (const point of series[key]) expect(Number.isFinite(point.value)).toBe(true)
      }
      expect(series.cube.map(point => point.size)).toEqual([1, 2, 3, 4, 5, 6, 7, 8])
    }
    // Every step of every state agrees with a direct recomputation.
    for (let structure = 0; structure < 2; structure++) {
      for (let size = 1; size <= MAX_SIZE; size++) {
        const key = structure === 0 ? 'nacl' : 'cscl'
        expect(madelungState({ structure, method: 3, size }, 1).step.value).toBe(cubeStep(key, size, 'evjen').sum)
        expect(madelungState({ structure, method: 2, size }, 1).step.value).toBe(cubeStep(key, size, 'whole').sum)
        const sphere = madelungState({ structure, method: 0, size }, 1)
        const direct = sphereIons(key, size).reduce((sum, ion) => sum - (ion.q * STRUCTURES[key].r0OverD) / Math.hypot(ion.i, ion.j, ion.k), 0)
        expect(sphere.step.value).toBeCloseTo(direct, 10)
        expect(sphere.step.ions).toBe(sphereIons(key, size).length)
        const neutral = madelungState({ structure, method: 1, size }, 1)
        expect(neutral.step.value).toBeCloseTo(direct + sphere.step.netCharge / size, 10)
      }
    }
  })
})
