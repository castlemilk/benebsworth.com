import { describe, expect, it } from 'vitest'
import {
  DAVIS_LINEWEAVER_2004, HUBBLE_TIME_GYR_UNIT, PLANCK_2018, REDSHIFT_TICKS, START_FRACTION, TIME_WINDOW_GYR,
  clipRuns, comovingDistance, conformalTime, cosmicTime, cosmicTimeQuadrature, decelerationParameter, expansionRate,
  futureConformalTime, galaxyAt, gaussLegendre, horizonSamples, horizonState, horizonSummary,
  hubbleTimeGyr, integrate, omegaLambda, profileOf, radiationDensity, radiusAt, redshiftTicks,
  scaleFactorAt, scaleFactorRate, sliceAt, sliceTimeGyr, specialRelativisticSpeed, velocityCurve,
  type Cosmology,
} from './cosmic-horizons-light-cone'

const EDS: Cosmology = { omegaM: 1, h0: 67.4 }
const LOW: Cosmology = { omegaM: 0.15, h0: 60 }
const MODELS: Cosmology[] = [PLANCK_2018, DAVIS_LINEWEAVER_2004, LOW, { omegaM: 0.6, h0: 73 }, EDS]

/** Independent method 1: composite Simpson in w = ln(1 + z) of dz / E(z). */
function simpsonDistance(z: number, c: Cosmology, steps = 4000) {
  const top = Math.log(1 + z)
  const h = top / steps
  const f = (w: number) => Math.exp(w) / expansionRate(Math.exp(-w), c)
  let sum = f(0) + f(top)
  for (let i = 1; i < steps; i++) sum += (i % 2 ? 4 : 2) * f(i * h)
  return (sum * h) / 3
}

/**
 * Independent method 2: term-by-term integration of the binomial series of
 * 1/√(Ω_m a + Ω_Λ a⁴), valid for (Ω_Λ/Ω_m) a³ < 1:
 * H₀ η(a) = (2√a/√Ω_m) Σ C(−1/2, n) (k a³)ⁿ / (6n + 1), k = Ω_Λ/Ω_m.
 */
function seriesConformalTime(a: number, c: Cosmology, terms = 400) {
  const x = (omegaLambda(c) / c.omegaM) * a ** 3
  let coefficient = 1
  let sum = 0
  for (let n = 0; n < terms; n++) {
    sum += (coefficient * x ** n) / (6 * n + 1)
    coefficient *= (-0.5 - n) / (n + 1)
  }
  return ((2 * Math.sqrt(a)) / Math.sqrt(c.omegaM)) * sum
}

describe('units and quadrature', () => {
  it('converts H₀ in km/s/Mpc to a Hubble time in Gyr and a Hubble radius in Gly', () => {
    expect(HUBBLE_TIME_GYR_UNIT).toBeCloseTo(977.7922216807891, 9)
    expect(hubbleTimeGyr(67.4)).toBeCloseTo(14.5073, 4)
    expect(hubbleTimeGyr(70)).toBeCloseTo(13.9685, 4)
    expect(horizonSummary(PLANCK_2018).hubbleRadiusGly).toBe(horizonSummary(PLANCK_2018).hubbleTimeGyr)
  })

  it('builds an 8-point Gauss-Legendre rule that is exact to degree 15', () => {
    const { nodes, weights } = gaussLegendre(8)
    expect(weights.reduce((sum, w) => sum + w, 0)).toBeCloseTo(2, 14)
    for (let i = 0; i < 8; i++) expect(nodes[i]).toBeCloseTo(-nodes[7 - i], 14)
    const moment = (power: number) => nodes.reduce((sum, x, i) => sum + weights[i] * x ** power, 0)
    for (const power of [2, 6, 10, 14]) expect(moment(power)).toBeCloseTo(2 / (power + 1), 13)
    expect(moment(15)).toBeCloseTo(0, 14)
    expect(integrate(Math.exp, 0, 1, 4)).toBeCloseTo(Math.E - 1, 14)
  })
})

describe('expansion history', () => {
  it('matches the closed-form age to its own quadrature and inverts it', () => {
    for (const c of MODELS) {
      for (const a of [0.05, 0.3, 0.7, 1, 1.6]) {
        expect(cosmicTimeQuadrature(a, c)).toBeCloseTo(cosmicTime(a, c), 11)
        expect(scaleFactorAt(cosmicTime(a, c), c)).toBeCloseTo(a, 11)
      }
      expect(expansionRate(1, c)).toBeCloseTo(1, 14)
      expect(scaleFactorRate(1, c)).toBeCloseTo(1, 14)
    }
    expect(cosmicTime(1, EDS)).toBeCloseTo(2 / 3, 14)
    expect(scaleFactorAt(0, PLANCK_2018)).toBe(0)
    expect(scaleFactorRate(0, PLANCK_2018)).toBe(Infinity)
  })

  it('integrates conformal time the same way by Gauss-Legendre, Simpson and a power series', () => {
    for (const c of MODELS) {
      for (const z of [0.2, 1, 1.5, 3, 10, 1100]) {
        expect(comovingDistance(z, c)).toBeCloseTo(simpsonDistance(z, c), 8)
      }
    }
    for (const c of [PLANCK_2018, DAVIS_LINEWEAVER_2004, { omegaM: 0.6, h0: 73 }]) {
      for (const a of [0.01, 0.1, 0.3, 0.5, 0.7]) {
        expect(conformalTime(a, c)).toBeCloseTo(seriesConformalTime(a, c), 11)
      }
    }
    // Einstein-de Sitter: η = 2√a/H₀ exactly, so D_C = (2c/H₀)(1 − 1/√(1+z)).
    for (const a of [0.01, 0.25, 1, 1.69]) expect(conformalTime(a, EDS)).toBeCloseTo(2 * Math.sqrt(a), 12)
    expect(comovingDistance(3, EDS)).toBeCloseTo(1, 12)
    // A lower limit splits the integral additively.
    expect(conformalTime(0.4, PLANCK_2018) + conformalTime(1, PLANCK_2018, 0.4)).toBeCloseTo(conformalTime(1, PLANCK_2018), 13)
  })

  it('finds a finite conformal future only with a cosmological constant', () => {
    expect(futureConformalTime(EDS)).toBe(Infinity)
    // Almost pure de Sitter: the event horizon tends to the Hubble radius c/H.
    expect(futureConformalTime({ omegaM: 1e-9, h0: 70 })).toBeCloseTo(1, 4)
    for (const c of [PLANCK_2018, DAVIS_LINEWEAVER_2004, LOW]) {
      // Same quantity by integrating a to 60 and closing the tail in u = 1/a.
      const l = omegaLambda(c)
      const tail = integrate(u => 1 / Math.sqrt(c.omegaM * u ** 3 + l), 0, 1 / 60, 8)
      expect(conformalTime(1, c) + futureConformalTime(c)).toBeCloseTo(conformalTime(60, c) + tail, 9)
    }
  })
})

describe('Einstein-de Sitter closed forms', () => {
  const s = horizonSummary(EDS)
  const dh = s.hubbleRadiusGly

  it('has a particle horizon of 2c/H₀ and no event horizon', () => {
    expect(s.ageGyr).toBeCloseTo((2 / 3) * dh, 10)
    expect(s.particleHorizonGly).toBeCloseTo(2 * dh, 9)
    expect(s.eventHorizonGly).toBeNull()
    expect(s.finalParticleHorizonGly).toBeNull()
    expect(s.zEventHorizonNow).toBeNull()
    expect(s.acceleration).toBeNull()
    expect(s.zAlwaysSuperluminal).toBeNull()
  })

  it('puts the widest ring at z = 5/4 with radius 8c/(27H₀), and v = c today at z = 3', () => {
    expect(s.turn.z).toBeCloseTo(1.25, 9)
    expect(s.turn.properGly).toBeCloseTo((8 / 27) * dh, 9)
    expect(s.turn.tGyr).toBeCloseTo((8 / 27) * s.ageGyr, 9)
    expect(s.zLuminalNow).toBeCloseTo(3, 9)
    const galaxy = galaxyAt(3, EDS)
    expect(galaxy.vNow).toBeCloseTo(1, 12)
    // v_emit = 2(√(1+z) − 1) in Einstein-de Sitter.
    expect(galaxy.vEmit).toBeCloseTo(2, 12)
    expect(galaxyAt(8, EDS).vEmit).toBeCloseTo(4, 12)
    expect(galaxy.beyondEventHorizon).toBe(false)
  })
})

describe('Planck 2018 headline numbers', () => {
  const s = horizonSummary(PLANCK_2018)

  it('pins every number the essay, the guide and the readouts quote', () => {
    expect(s.omegaL).toBeCloseTo(0.685, 12)
    expect(s.ageGyr.toFixed(2)).toBe('13.80')
    expect(s.ageGyr).toBeCloseTo(13.7962, 4)
    expect(s.hubbleRadiusGly.toFixed(2)).toBe('14.51')
    expect(s.particleHorizonGly.toFixed(2)).toBe('47.01')
    expect(s.eventHorizonGly!.toFixed(2)).toBe('16.68')
    expect(s.finalParticleHorizonGly!.toFixed(2)).toBe('63.68')
    expect(s.finalHubbleRadiusGly!.toFixed(2)).toBe('17.53')
    expect(s.zLuminalNow.toFixed(2)).toBe('1.48')
    expect(s.turn.z.toFixed(2)).toBe('1.59')
    expect(s.turn.properGly.toFixed(2)).toBe('5.85')
    expect(s.turn.comovingGly.toFixed(2)).toBe('15.15')
    expect(s.turn.tGyr.toFixed(2)).toBe('4.06')
    expect(s.zEventHorizonNow!.toFixed(2)).toBe('1.87')
    expect(s.acceleration!.z.toFixed(2)).toBe('0.63')
    expect(s.acceleration!.tGyr.toFixed(2)).toBe('7.69')
    expect(s.maxComovingHubbleGly!.toFixed(2)).toBe('16.52')
    expect(s.zAlwaysSuperluminal!.toFixed(2)).toBe('1.84')
    expect((s.ageGyr - s.turn.tGyr).toFixed(2)).toBe('9.74')
    expect((s.eventHorizonGly! / s.particleHorizonGly * 100).toFixed(0)).toBe('35')
    expect(((s.eventHorizonGly! / s.particleHorizonGly) ** 3 * 100).toFixed(1)).toBe('4.5')
  })

  it('agrees with an independent Simpson integration of the same definitions', () => {
    const dh = s.hubbleRadiusGly
    expect(s.particleHorizonGly).toBeCloseTo(dh * simpsonDistance(1e7, PLANCK_2018, 40000), 1)
    expect(dh * simpsonDistance(s.zLuminalNow, PLANCK_2018)).toBeCloseTo(dh, 7)
    expect(dh * simpsonDistance(s.zEventHorizonNow!, PLANCK_2018)).toBeCloseTo(s.eventHorizonGly!, 7)
    expect((dh * simpsonDistance(s.turn.z, PLANCK_2018)) / (1 + s.turn.z)).toBeCloseTo(s.turn.properGly, 7)
  })

  it('pins the worked galaxies', () => {
    const three = galaxyAt(3, PLANCK_2018)
    expect(three.emitGly.toFixed(2)).toBe('5.30')
    expect(three.vEmit.toFixed(2)).toBe('1.67')
    expect(three.comovingGly.toFixed(2)).toBe('21.22')
    expect(three.vNow.toFixed(2)).toBe('1.46')
    expect(three.tEmitGyr.toFixed(2)).toBe('2.14')
    expect(three.lookbackGyr.toFixed(2)).toBe('11.65')
    expect(three.hubbleAtEmitGly.toFixed(2)).toBe('3.18')
    expect(three.lightMaxGly.toFixed(2)).toBe('5.85')
    expect((three.lightMaxGly - three.emitGly).toFixed(2)).toBe('0.55')
    expect((horizonSummary(PLANCK_2018).turn.tGyr - three.tEmitGyr).toFixed(1)).toBe('1.9')
    expect(three.lightReceded).toBe(true)
    expect(three.beyondEventHorizon).toBe(true)

    const between = galaxyAt(1.5, PLANCK_2018)
    expect(between.emitGly.toFixed(2)).toBe('5.85')
    expect(between.vEmit.toFixed(2)).toBe('0.95')
    expect(between.comovingGly.toFixed(2)).toBe('14.62')
    expect(between.vNow.toFixed(2)).toBe('1.01')
    expect(between.tEmitGyr.toFixed(2)).toBe('4.26')
    expect(between.lightReceded).toBe(false)
    expect(between.lightMaxGly).toBe(between.emitGly)
    expect(between.beyondEventHorizon).toBe(false)

    const near = galaxyAt(1, PLANCK_2018)
    expect(near.emitGly.toFixed(2)).toBe('5.55')
    expect(near.comovingGly.toFixed(2)).toBe('11.09')
    expect(near.vEmit.toFixed(2)).toBe('0.68')
    expect(near.vNow.toFixed(2)).toBe('0.76')

    const far = galaxyAt(10, PLANCK_2018)
    expect(far.emitGly.toFixed(2)).toBe('2.86')
    expect(far.comovingGly.toFixed(2)).toBe('31.42')
    expect(far.vEmit.toFixed(1)).toBe('4.0')
    expect(far.vNow.toFixed(2)).toBe('2.17')
    expect(far.tEmitGyr.toFixed(2)).toBe('0.47')
  })

  it('states what leaving radiation out changes', () => {
    const omegaR = radiationDensity(PLANCK_2018.h0)
    expect(omegaR * 1e5).toBeCloseTo(9.21, 2)
    const withRadiation = horizonSummary({ ...PLANCK_2018, omegaR })
    expect(withRadiation.particleHorizonGly.toFixed(2)).toBe('46.13')
    expect(withRadiation.ageGyr.toFixed(2)).toBe('13.79')
    const change = (a: number, b: number) => Math.abs(a / b - 1)
    expect(change(withRadiation.particleHorizonGly, s.particleHorizonGly) * 100).toBeCloseTo(1.86, 2)
    expect(change(withRadiation.ageGyr, s.ageGyr)).toBeLessThan(1e-3)
    expect(change(withRadiation.eventHorizonGly!, s.eventHorizonGly!)).toBeLessThan(1e-3)
    expect(change(withRadiation.turn.properGly, s.turn.properGly)).toBeLessThan(1e-3)
    expect(change(1 + withRadiation.turn.z, 1 + s.turn.z)).toBeLessThan(1e-3)
    expect(change(1 + withRadiation.zLuminalNow, 1 + s.zLuminalNow)).toBeLessThan(1e-3)
    // Galaxy emission times move more than the summary numbers: 0.4% earlier at z = 10.
    const tenA = 1 / 11
    expect(((1 - cosmicTime(tenA, { ...PLANCK_2018, omegaR }) / cosmicTime(tenA, PLANCK_2018)) * 100).toFixed(1)).toBe('0.4')
    // At last scattering radiation is a third of the matter density and lifts H by 15%.
    const early = 1 / 1101
    expect(((expansionRate(early, { ...PLANCK_2018, omegaR }) / expansionRate(early, PLANCK_2018) - 1) * 100).toFixed(0)).toBe('15')
    expect(galaxyAt(1100, PLANCK_2018).vEmit.toFixed(0)).toBe('58')
    // A higher Hubble constant rescales every length and time and moves no redshift.
    const fast = horizonSummary({ omegaM: 0.315, h0: 73 })
    expect(((1 - fast.hubbleRadiusGly / s.hubbleRadiusGly) * 100).toFixed(1)).toBe('7.7')
    expect(fast.hubbleRadiusGly.toFixed(2)).toBe('13.39')
    expect(fast.ageGyr.toFixed(2)).toBe('12.74')
    expect(fast.turn.z).toBeCloseTo(s.turn.z, 10)
    expect(fast.zLuminalNow).toBeCloseTo(s.zLuminalNow, 10)
    // The particle horizon with radiation, by Simpson in z, as a second route to 46.13 Gly.
    const c = { ...PLANCK_2018, omegaR }
    expect(s.hubbleRadiusGly * simpsonDistance(1e9, c, 200000)).toBeCloseTo(withRadiation.particleHorizonGly, 2)
  })

  it('reproduces the figures Davis and Lineweaver quote for (Ω_m, Ω_Λ) = (0.3, 0.7)', () => {
    const dl = horizonSummary(DAVIS_LINEWEAVER_2004)
    expect(dl.zLuminalNow.toFixed(2)).toBe('1.46')
    const lastScattering = galaxyAt(1100, DAVIS_LINEWEAVER_2004)
    expect(lastScattering.vNow.toFixed(1)).toBe('3.2')
    expect(lastScattering.vEmit.toFixed(1)).toBe('58.1')
  })
})

describe('defining properties of each surface', () => {
  it('puts the widest ring of the cone exactly on the Hubble sphere, at the maximum of D_A', () => {
    for (const c of MODELS) {
      const s = horizonSummary(c)
      const dh = s.hubbleRadiusGly
      expect(s.turn.properGly).toBeCloseTo(dh / expansionRate(s.turn.a, c), 8)
      const angular = (z: number) => (dh * comovingDistance(z, c)) / (1 + z)
      expect(angular(s.turn.z)).toBeCloseTo(s.turn.properGly, 9)
      expect(angular(s.turn.z * 0.97)).toBeLessThan(s.turn.properGly)
      expect(angular(s.turn.z * 1.03)).toBeLessThan(s.turn.properGly)
      const galaxy = galaxyAt(s.turn.z, c)
      expect(galaxy.vEmit).toBeCloseTo(1, 8)
      expect(galaxy.emitGly).toBeCloseTo(galaxy.hubbleAtEmitGly, 8)
    }
  })

  it('moves the incoming light at dD/dt = H D − c along the cone', () => {
    for (const c of [PLANCK_2018, EDS, LOW]) {
      const s = horizonSummary(c)
      const proper = (t: number) => { const slice = sliceAt(t, c); return slice.a * slice.coneChi }
      for (const fraction of [0.08, 0.3, 0.5, 0.7, 0.95]) {
        const t = fraction * s.ageGyr
        const step = 1e-4
        const numerical = (proper(t + step) - proper(t - step)) / (2 * step)
        expect(numerical).toBeCloseTo(sliceAt(t, c).lightDrift, 6)
      }
      expect(sliceAt(s.turn.tGyr, c).lightDrift).toBeCloseTo(0, 9)
      expect(sliceAt(0.5 * s.turn.tGyr, c).lightDrift).toBeGreaterThan(0)
      expect(sliceAt(0.5 * (s.turn.tGyr + s.ageGyr), c).lightDrift).toBeLessThan(0)
      // At the apex the light arrives at exactly c.
      expect(sliceAt(s.ageGyr, c).lightDrift).toBe(-1)
    }
  })

  it('finds the same widest ring by marching the light backwards in cosmic time, with no conformal quadrature', () => {
    // Independent route: RK4 on dD/dt = H(t) D − c from D = 0 today, H from the closed-form a(t).
    for (const c of [PLANCK_2018, EDS, LOW]) {
      const s = horizonSummary(c)
      const dh = s.hubbleTimeGyr
      const hubble = (t: number) => expansionRate(scaleFactorAt(t / dh, c), c) / dh
      const drift = (t: number, d: number) => hubble(t) * d - 1
      let t = s.ageGyr
      let d = 0
      let widest = { d: 0, t: s.ageGyr }
      const dt = -2e-3
      while (t + dt > 0.05) {
        const k1 = drift(t, d)
        const k2 = drift(t + dt / 2, d + (dt / 2) * k1)
        const k3 = drift(t + dt / 2, d + (dt / 2) * k2)
        const k4 = drift(t + dt, d + dt * k3)
        d += (dt / 6) * (k1 + 2 * k2 + 2 * k3 + k4)
        t += dt
        if (d > widest.d) widest = { d, t }
      }
      // The light marched from today must reach the cone's radius at every epoch, and peak on the widest ring.
      expect(widest.d).toBeCloseTo(s.turn.properGly, 5)
      expect(Math.abs(widest.t - s.turn.tGyr)).toBeLessThan(5e-3)
      const z3 = galaxyAt(3, c)
      t = s.ageGyr
      d = 0
      const steps = Math.round((s.ageGyr - z3.tEmitGyr) / 1e-3)
      const h = -(s.ageGyr - z3.tEmitGyr) / steps
      for (let i = 0; i < steps; i++) {
        const k1 = drift(t, d)
        const k2 = drift(t + h / 2, d + (h / 2) * k1)
        const k3 = drift(t + h / 2, d + (h / 2) * k2)
        const k4 = drift(t + h, d + h * k3)
        d += (h / 6) * (k1 + 2 * k2 + 2 * k3 + k4)
        t += h
      }
      expect(d).toBeCloseTo(z3.emitGly, 6)
    }
  })

  it('grows the Hubble radius at c (1 + q), which is what lets it overtake receding light', () => {
    for (const c of [PLANCK_2018, EDS, LOW]) {
      const s = horizonSummary(c)
      const radius = (t: number) => { const slice = sliceAt(t, c); return slice.a * slice.hubbleChi }
      for (const fraction of [0.1, 0.4, 0.9, 1.2]) {
        const t = fraction * s.ageGyr
        const step = 1e-4
        const a = scaleFactorAt(t / s.hubbleTimeGyr, c)
        expect((radius(t + step) - radius(t - step)) / (2 * step)).toBeCloseTo(1 + decelerationParameter(a, c), 6)
      }
    }
    // Einstein-de Sitter decelerates at q = 1/2 for ever: the Hubble sphere expands at 1.5 c.
    expect(decelerationParameter(0.2, EDS)).toBeCloseTo(0.5, 14)
    const s = horizonSummary(PLANCK_2018)
    expect(decelerationParameter(1, PLANCK_2018)).toBeCloseTo(0.315 / 2 - 0.685, 14)
    expect((1 + decelerationParameter(1, PLANCK_2018)).toFixed(2)).toBe('0.47')
    expect((1 + decelerationParameter(s.turn.a, PLANCK_2018)).toFixed(2)).toBe('1.33')
    expect(decelerationParameter(s.acceleration!.a, PLANCK_2018)).toBeCloseTo(0, 12)
  })

  it('shows how far the special-relativistic Doppler formula misses', () => {
    expect(specialRelativisticSpeed(0)).toBe(0)
    expect(specialRelativisticSpeed(3).toFixed(2)).toBe('0.88')
    expect(specialRelativisticSpeed(1e6)).toBeLessThan(1)
    expect(galaxyAt(3, PLANCK_2018).vNow).toBeGreaterThan(1)
  })

  it('recedes at c today at z_c, and sits on the event horizon today at z_eh', () => {
    for (const c of [PLANCK_2018, DAVIS_LINEWEAVER_2004, LOW]) {
      const s = horizonSummary(c)
      const luminal = galaxyAt(s.zLuminalNow, c)
      expect(luminal.vNow).toBeCloseTo(1, 9)
      expect(luminal.comovingGly).toBeCloseTo(s.hubbleRadiusGly, 8)
      const edge = galaxyAt(s.zEventHorizonNow!, c)
      expect(edge.comovingGly).toBeCloseTo(s.eventHorizonGly!, 8)
      expect(galaxyAt(s.zEventHorizonNow! * 1.01, c).beyondEventHorizon).toBe(true)
      expect(galaxyAt(s.zEventHorizonNow! * 0.99, c).beyondEventHorizon).toBe(false)
      // The event horizon lies outside the Hubble sphere today, inside the particle horizon.
      expect(s.eventHorizonGly!).toBeGreaterThan(s.hubbleRadiusGly)
      expect(s.eventHorizonGly!).toBeLessThan(s.particleHorizonGly)
      expect(s.zLuminalNow).toBeLessThan(s.zEventHorizonNow!)
    }
  })

  it('finds the galaxy whose recession speed dips to exactly c at the onset of acceleration', () => {
    for (const c of [PLANCK_2018, DAVIS_LINEWEAVER_2004]) {
      const s = horizonSummary(c)
      const chi = galaxyAt(s.zAlwaysSuperluminal!, c).vNow
      let slowest = Infinity
      let slowestAt = 0
      for (let i = 1; i <= 4000; i++) {
        const a = (2.5 * i) / 4000
        const v = chi * scaleFactorRate(a, c)
        if (v < slowest) { slowest = v; slowestAt = a }
      }
      expect(slowest).toBeCloseTo(1, 6)
      expect(slowestAt).toBeCloseTo(s.acceleration!.a, 2)
      // ä = 0 there: Ω_m / (2a³) = Ω_Λ.
      expect(c.omegaM / (2 * s.acceleration!.a ** 3)).toBeCloseTo(omegaLambda(c), 12)
      expect(s.zLuminalNow).toBeLessThan(s.turn.z)
      expect(s.turn.z).toBeLessThan(s.zAlwaysSuperluminal!)
    }
  })
})

describe('timeline slice', () => {
  it('runs Big Bang → widest ring → today, with the midpoint on the Hubble sphere', () => {
    for (const c of MODELS) {
      const s = horizonSummary(c)
      expect(sliceTimeGyr(0, s)).toBe(0)
      expect(sliceTimeGyr(START_FRACTION, s)).toBe(s.turn.tGyr)
      expect(sliceTimeGyr(1, s)).toBe(s.ageGyr)
      expect(sliceTimeGyr(-3, s)).toBe(0)
      expect(sliceTimeGyr(7, s)).toBe(s.ageGyr)
      let previous = -1
      for (let i = 0; i <= 40; i++) {
        const t = sliceTimeGyr(i / 40, s)
        expect(t).toBeGreaterThan(previous)
        previous = t
      }
      const mid = horizonState({ omegaM: c.omegaM, h0: c.h0, redshift: 3, frame: 0 }, START_FRACTION).slice
      expect(mid.coneChi).toBeCloseTo(mid.hubbleChi, 8)
      expect(mid.a * mid.coneChi).toBeCloseTo(s.turn.properGly, 8)
      expect(mid.z).toBeCloseTo(s.turn.z, 8)
    }
  })

  it('starts with every proper radius at zero and ends with the cone closed on us', () => {
    const start = horizonState({ ...PLANCK_2018, redshift: 3, frame: 0 }, 0).slice
    expect(start.a).toBe(0)
    expect(start.z).toBe(Infinity)
    expect(start.lightDrift).toBe(Infinity)
    expect(start.hubbleChi).toBe(0)
    expect(start.particleChi).toBe(0)
    expect(start.coneChi.toFixed(2)).toBe('47.01')
    expect(start.eventChi!.toFixed(2)).toBe('63.68')
    const end = horizonState({ ...PLANCK_2018, redshift: 3, frame: 0 }, 1).slice
    expect(end.a).toBe(1)
    expect(end.coneChi).toBe(0)
    expect(end.hubbleChi.toFixed(2)).toBe('14.51')
    expect(end.particleChi.toFixed(2)).toBe('47.01')
    expect(end.eventChi!.toFixed(2)).toBe('16.68')
  })
})

describe('sampled curves', () => {
  it('samples from the Big Bang to the window edge through the widest ring and today', () => {
    for (const c of MODELS) {
      const s = horizonSummary(c)
      const samples = horizonSamples(c)
      expect(samples[0].tGyr).toBe(0)
      expect(samples[samples.length - 1].tGyr).toBe(TIME_WINDOW_GYR)
      for (let i = 1; i < samples.length; i++) expect(samples[i].tGyr).toBeGreaterThan(samples[i - 1].tGyr)
      const today = samples.find(sample => sample.tGyr === s.ageGyr)!
      expect(today.a).toBe(1)
      expect(today.coneChi).toBe(0)
      expect(today.particleChi).toBeCloseTo(s.particleHorizonGly, 10)
      const turn = samples.find(sample => sample.tGyr === s.turn.tGyr)!
      expect(turn.coneChi!).toBeCloseTo(turn.hubbleChi, 7)
      expect(turn.a * turn.coneChi!).toBeCloseTo(s.turn.properGly, 7)
      for (const sample of samples) expect(sample.coneChi === null).toBe(sample.tGyr > s.ageGyr)
    }
  })

  it('conserves conformal time: horizons trade comoving radius one for one', () => {
    for (const c of [PLANCK_2018, DAVIS_LINEWEAVER_2004, LOW]) {
      const s = horizonSummary(c)
      for (const sample of horizonSamples(c)) {
        // Particle plus event horizon is the whole conformal lifetime of the universe.
        expect(sample.particleChi + sample.eventChi!).toBeCloseTo(s.finalParticleHorizonGly!, 8)
        if (sample.coneChi !== null) {
          // Cone plus particle horizon is today's particle horizon, and the cone stays inside the event horizon.
          expect(sample.coneChi + sample.particleChi).toBeCloseTo(s.particleHorizonGly, 8)
          expect(sample.coneChi).toBeLessThan(sample.eventChi!)
        }
        // Cumulative quadrature agrees with one direct integral per sample.
        expect(sample.particleChi).toBeCloseTo(s.hubbleRadiusGly * conformalTime(sample.a, c), 8)
        if (sample.a > 0) expect(sample.hubbleChi).toBeCloseTo(s.hubbleRadiusGly / scaleFactorRate(sample.a, c), 10)
      }
    }
    expect(horizonSamples(EDS).every(sample => sample.eventChi === null)).toBe(true)
  })

  it('has a teardrop in proper distance and a trumpet in comoving distance', () => {
    const samples = horizonSamples(PLANCK_2018)
    const s = horizonSummary(PLANCK_2018)
    const proper = profileOf(samples, 'cone', 0)
    const comoving = profileOf(samples, 'cone', 1)
    expect(proper[0]).toEqual({ t: 0, r: 0 })
    expect(proper[proper.length - 1].r).toBe(0)
    expect(Math.max(...proper.map(point => point.r))).toBeCloseTo(s.turn.properGly, 9)
    expect(comoving[0].r).toBeCloseTo(s.particleHorizonGly, 9)
    for (let i = 1; i < comoving.length; i++) expect(comoving[i].r).toBeLessThan(comoving[i - 1].r)
    // The comoving Hubble sphere grows while the expansion decelerates and shrinks once it accelerates.
    const hubble = profileOf(samples, 'hubble', 1)
    const peak = hubble.reduce((best, point) => (point.r > best.r ? point : best))
    expect(peak.r).toBeCloseTo(s.maxComovingHubbleGly!, 1)
    expect(Math.abs(peak.t - s.acceleration!.tGyr)).toBeLessThan(0.4)
    expect(profileOf(horizonSamples(EDS), 'event', 0)).toEqual([])
  })

  it('clips a profile to the frame and interpolates along it', () => {
    const runs = clipRuns([{ t: 0, r: 0 }, { t: 1, r: 4 }, { t: 2, r: 12 }, { t: 3, r: 6 }, { t: 4, r: 2 }], 8)
    expect(runs).toEqual([
      [{ t: 0, r: 0 }, { t: 1, r: 4 }, { t: 1.5, r: 8 }],
      [{ t: 2 + 2 / 3, r: 8 }, { t: 3, r: 6 }, { t: 4, r: 2 }],
    ])
    expect(clipRuns([{ t: 0, r: 9 }, { t: 1, r: 10 }], 8)).toEqual([])
    const profile = [{ t: 0, r: 0 }, { t: 2, r: 4 }, { t: 4, r: 5 }]
    expect(radiusAt(profile, 1)).toBe(2)
    expect(radiusAt(profile, 3)).toBe(4.5)
    expect(radiusAt(profile, 4)).toBe(5)
    expect(radiusAt(profile, 4.1)).toBeNull()
    expect(radiusAt([], 1)).toBeNull()
  })

  it('places the redshift ticks on the cone and the speed curves through v = c at the quoted redshifts', () => {
    const s = horizonSummary(PLANCK_2018)
    const ticks = redshiftTicks(PLANCK_2018)
    expect(ticks.map(tick => tick.z)).toEqual([...REDSHIFT_TICKS])
    for (const tick of ticks) {
      const galaxy = galaxyAt(tick.z, PLANCK_2018)
      expect(tick.tGyr).toBeCloseTo(galaxy.tEmitGyr, 12)
      expect(tick.coneChi).toBeCloseTo(galaxy.comovingGly, 9)
    }
    const curve = velocityCurve(PLANCK_2018, 0.2, 10)
    expect(curve[0].z).toBeCloseTo(0.2, 12)
    expect(curve[curve.length - 1].z).toBeCloseTo(10, 12)
    for (let i = 1; i < curve.length; i++) {
      expect(curve[i].vNow).toBeGreaterThan(curve[i - 1].vNow)
      expect(curve[i].vEmit).toBeGreaterThan(curve[i - 1].vEmit)
      expect(curve[i].vNow > 1).toBe(curve[i].z > s.zLuminalNow)
      expect(curve[i].vEmit > 1).toBe(curve[i].z > s.turn.z)
    }
  })
})

describe('state assembly', () => {
  it('clamps unusable controls and treats any non-zero frame as comoving', () => {
    const state = horizonState({ omegaM: NaN, h0: 1e9, redshift: -4, frame: 1 }, NaN)
    expect(state.controls).toEqual({ omegaM: 0.315, h0: 100, redshift: 0.01, frame: 1 })
    expect(state.slice.fraction).toBe(START_FRACTION)
    expect(horizonState({ ...PLANCK_2018, redshift: 3, frame: 0 }, 0.5).galaxy.z).toBe(3)
  })
})
