import { describe, expect, it } from 'vitest'
import {
  DEG,
  associatedLegendre,
  degeneracy,
  eigenvalue,
  gaussLegendreRule,
  harmonicState,
  legendreFunction,
  negLaplaceBeltramiFD,
  nodalCounts,
  nodalLatitudeCosines,
  nodalMeridianAngles,
  orthonormalPolar,
  polarInnerProduct,
  realSphericalHarmonic,
  schmidtLegendre,
  spherePoint,
  sphericalInnerProduct,
  standingRadius,
} from './spherical-harmonics-spectrum'

describe('associated Legendre polynomials, Schmidt normalisation and real harmonics', () => {
  it('reproduces textbook closed forms with Condon-Shortley phase up to l = 3', () => {
    const xs = [-0.9, -0.4, 0, 0.35, 0.85]
    for (const x of xs) {
      const s = Math.sqrt(1 - x * x)
      expect(associatedLegendre(0, 0, x)).toBeCloseTo(1, 14)
      expect(associatedLegendre(1, 0, x)).toBeCloseTo(x, 14)
      expect(associatedLegendre(1, 1, x)).toBeCloseTo(-s, 14)
      expect(associatedLegendre(2, 0, x)).toBeCloseTo(0.5 * (3 * x * x - 1), 14)
      expect(associatedLegendre(2, 1, x)).toBeCloseTo(-3 * x * s, 14)
      expect(associatedLegendre(2, 2, x)).toBeCloseTo(3 * (1 - x * x), 14)
      expect(associatedLegendre(3, 0, x)).toBeCloseTo(0.5 * (5 * x ** 3 - 3 * x), 14)
      expect(associatedLegendre(3, 1, x)).toBeCloseTo(-1.5 * (5 * x * x - 1) * s, 14)
      expect(associatedLegendre(3, 2, x)).toBeCloseTo(15 * x * (1 - x * x), 14)
      expect(associatedLegendre(3, 3, x)).toBeCloseTo(-15 * s ** 3, 14)
      // Out-of-range m > l vanishes identically.
      expect(associatedLegendre(2, 3, x)).toBe(0)
      expect(associatedLegendre(3, 5, x)).toBe(0)
    }
  })

  it('satisfies parity P_l^m(-x) = (-1)^(l-m) P_l^m(x) and Schmidt semi-normalisation integrals', () => {
    const { nodes, weights } = gaussLegendreRule(8)
    for (let l = 0; l <= 6; l++) {
      for (let m = 0; m <= l; m++) {
        const sign = (l - m) % 2 === 0 ? 1 : -1
        for (const x of [0.17, 0.63, 0.91]) {
          expect(associatedLegendre(l, m, -x)).toBeCloseTo(sign * associatedLegendre(l, m, x), 11)
        }
        // Schmidt convention: ∫_{-1}^1 [S_l^m(x)]² dx = 2(2 − δ_{m0}) / (2l + 1), positive near x → 1⁻.
        let integral = 0
        for (let i = 0; i < nodes.length; i++) {
          const sVal = schmidtLegendre(l, m, nodes[i])
          integral += weights[i] * sVal * sVal
        }
        expect(integral).toBeCloseTo((2 * (m === 0 ? 1 : 2)) / (2 * l + 1), 13)
        expect(schmidtLegendre(l, m, 0.9999)).toBeGreaterThan(0)
      }
    }
  })

  it('satisfies exact closed-form real spherical harmonics Y_l^m', () => {
    const theta = 1.13
    const phi = 0.79
    const c = Math.cos(theta)
    const s = Math.sin(theta)
    expect(realSphericalHarmonic(3, 0, theta, phi)).toBeCloseTo(Math.sqrt(7 / (16 * Math.PI)) * (5 * c ** 3 - 3 * c), 13)
    expect(realSphericalHarmonic(3, 1, theta, phi)).toBeCloseTo(-Math.sqrt(21 / (32 * Math.PI)) * s * (5 * c * c - 1) * Math.cos(phi), 13)
    expect(realSphericalHarmonic(3, -1, theta, phi)).toBeCloseTo(-Math.sqrt(21 / (32 * Math.PI)) * s * (5 * c * c - 1) * Math.sin(phi), 13)
    expect(realSphericalHarmonic(3, 2, theta, phi)).toBeCloseTo(Math.sqrt(105 / (16 * Math.PI)) * s * s * c * Math.cos(2 * phi), 13)
    expect(realSphericalHarmonic(3, 3, theta, phi)).toBeCloseTo(-Math.sqrt(35 / (32 * Math.PI)) * s ** 3 * Math.cos(3 * phi), 13)
  })
})

describe('Laplace-Beltrami eigenvalue equation and spherical addition theorem', () => {
  it('satisfies -Δ_{S²} Y_l^m = l(l + 1) Y_l^m via spherical finite differences across all l ≤ 6', () => {
    const probes: [number, number][] = [[0.73, 0.41], [1.29, 1.87], [2.14, 4.23]]
    for (let l = 1; l <= 6; l++) {
      const lam = eigenvalue(l)
      for (let m = -l; m <= l; m++) {
        let checked = 0
        for (const [theta, phi] of probes) {
          const val = realSphericalHarmonic(l, m, theta, phi)
          if (Math.abs(val) < 0.05) continue
          const ratio = negLaplaceBeltramiFD(l, m, theta, phi, 1e-4) / val
          expect(ratio).toBeCloseTo(lam, 5)
          checked++
        }
        expect(checked).toBeGreaterThan(0)
      }
    }
  })

  it('extends to 3D harmonic homogeneous polynomials ∇²(r^l Y_l^m) = 0, including at the north pole', () => {
    const h = 1e-4
    const harmonicPoly = (l: number, m: number, x: number, y: number, z: number) => {
      const r = Math.hypot(x, y, z)
      const theta = Math.acos(Math.max(-1, Math.min(1, z / r)))
      const phi = Math.atan2(y, x)
      return Math.pow(r, l) * realSphericalHarmonic(l, m, theta, phi)
    }
    const points: [number, number, number][] = [[0, 0, 1], [0.6, -0.5, 0.7], [-0.4, 0.8, -0.3]]
    for (let l = 1; l <= 6; l++) {
      for (const m of [0, Math.min(1, l), l]) {
        for (const [x, y, z] of points) {
          const f0 = harmonicPoly(l, m, x, y, z)
          const lap = (
            harmonicPoly(l, m, x + h, y, z) + harmonicPoly(l, m, x - h, y, z) +
            harmonicPoly(l, m, x, y + h, z) + harmonicPoly(l, m, x, y - h, z) +
            harmonicPoly(l, m, x, y, z + h) + harmonicPoly(l, m, x, y, z - h) -
            6 * f0
          ) / (h * h)
          expect(Math.abs(lap)).toBeLessThan(1e-4)
        }
      }
    }
  })

  it('obeys the spherical harmonic addition theorem (4π/(2l+1)) Σ_m Y_l^m(u) Y_l^m(v) = P_l(u·v)', () => {
    const u = { theta: 0.82, phi: 0.55 }
    const v = { theta: 1.94, phi: 2.31 }
    const uv = spherePoint(1, u.theta, u.phi)
    const vv = spherePoint(1, v.theta, v.phi)
    const cosGamma = uv[0] * vv[0] + uv[1] * vv[1] + uv[2] * vv[2]
    for (let l = 0; l <= 6; l++) {
      let selfSum = 0
      let pairSum = 0
      for (let m = -l; m <= l; m++) {
        const yu = realSphericalHarmonic(l, m, u.theta, u.phi)
        const yv = realSphericalHarmonic(l, m, v.theta, v.phi)
        selfSum += yu * yu
        pairSum += yu * yv
      }
      expect(selfSum).toBeCloseTo(degeneracy(l) / (4 * Math.PI), 13)
      expect((4 * Math.PI / degeneracy(l)) * pairSum).toBeCloseTo(associatedLegendre(l, 0, cosGamma), 13)
    }
  })
})

describe('Gauss-Legendre quadrature and full L²(S²) orthonormality', () => {
  it('computes exact Gauss-Legendre rules whose weights sum to 2 and integrate x^{2k} exactly', () => {
    for (const n of [3, 4, 8, 12]) {
      const { nodes, weights } = gaussLegendreRule(n)
      expect(nodes).toHaveLength(n)
      expect(weights.reduce((s, w) => s + w, 0)).toBeCloseTo(2, 14)
      for (let p = 0; p <= 2 * n - 1; p++) {
        const approx = nodes.reduce((s, x, i) => s + weights[i] * Math.pow(x, p), 0)
        const exact = p % 2 === 1 ? 0 : 2 / (p + 1)
        expect(approx).toBeCloseTo(exact, 13)
      }
    }
  })

  it('produces the 49×49 identity Gram matrix across all real harmonics 0 ≤ l ≤ 6', () => {
    const modes: { l: number; m: number }[] = []
    for (let l = 0; l <= 6; l++) for (let m = -l; m <= l; m++) modes.push({ l, m })
    expect(modes).toHaveLength(49)
    for (let i = 0; i < modes.length; i++) {
      for (let j = i; j < modes.length; j++) {
        const inner = sphericalInnerProduct(modes[i], modes[j], 8, 16)
        expect(inner).toBeCloseTo(i === j ? 1 : 0, 13)
      }
    }
  })

  it('exposes the exact Gauss-Legendre degree threshold N = l + 1 for self-norm and l + 2 for l vs l+2', () => {
    // For l = 3, m = 1: integrand degree is 2l = 6, so N = 3 (exact up to deg 5) misses while N = 4 hits 1.
    expect(Math.abs(polarInnerProduct(3, 3, 1, 3) - 1)).toBeGreaterThan(0.05)
    expect(polarInnerProduct(3, 3, 1, 4)).toBeCloseTo(1, 14)
    expect(polarInnerProduct(3, 3, 1, 8)).toBeCloseTo(1, 14)
    // Cross-inner product ⟨P̄_3^1, P̄_5^1⟩ is even in x (same parity) with degree 8: misses at N = 4, exact 0 at N = 5 & 8.
    expect(Math.abs(polarInnerProduct(3, 5, 1, 4))).toBeGreaterThan(0.05)
    expect(polarInnerProduct(3, 5, 1, 5)).toBeCloseTo(0, 14)
    expect(polarInnerProduct(3, 5, 1, 8)).toBeCloseTo(0, 14)
    // At maximum l = 6, cross-inner product ⟨P̄_6^m, P̄_8^m⟩ has degree 14 ≤ 2(8)−1 = 15, exact at N = 8.
    for (let m = 0; m <= 6; m++) {
      expect(polarInnerProduct(6, 6, m, 8)).toBeCloseTo(1, 13)
      expect(polarInnerProduct(6, 8, m, 8)).toBeCloseTo(0, 13)
    }
  })
})

describe('nodal circles, Courant nodal domains, and non-integer pole divergence', () => {
  it('finds exact nodal latitudes where P_l^m(x) = 0 and satisfies |m| + (l − |m|) = l and Courant bound', () => {
    for (let l = 1; l <= 6; l++) {
      for (let m = 0; m <= l; m++) {
        const roots = nodalLatitudeCosines(l, m)
        const meridians = nodalMeridianAngles(m)
        const counts = nodalCounts(l, m)
        expect(roots).toHaveLength(l - m)
        expect(meridians).toHaveLength(m)
        expect(counts.meridian).toBe(m)
        expect(counts.latitude).toBe(l - m)
        expect(counts.total).toBe(l)
        // Courant's nodal domain theorem: the (l²+1)-th eigenfunction has at most l² + 1 nodal domains.
        expect(counts.domains).toBeLessThanOrEqual(l * l + 1)
        for (let i = 0; i < roots.length; i++) {
          expect(roots[i]).toBeGreaterThan(-1)
          expect(roots[i]).toBeLessThan(1)
          expect(Math.abs(orthonormalPolar(l, m, roots[i]))).toBeLessThan(1e-13)
          if (i > 0) expect(roots[i]).toBeLessThan(roots[i - 1])
          // Symmetry about the equator: roots pair as (x, -x).
          expect(roots[i]).toBeCloseTo(-roots[roots.length - 1 - i], 13)
        }
        for (const phi of meridians) {
          expect(Math.abs(Math.cos(m * phi))).toBeLessThan(1e-14)
          expect(Math.abs(Math.cos(m * (phi + Math.PI)))).toBeLessThan(1e-14)
        }
      }
    }
  })

  it('matches exact analytical nodal latitudes for worked modes', () => {
    // l = 3, m = 1: roots of 5x² − 1 = 0 are ±1/√5 (latitudes ±26.565°).
    const r31 = nodalLatitudeCosines(3, 1)
    expect(r31[0]).toBeCloseTo(1 / Math.sqrt(5), 14)
    expect(r31[1]).toBeCloseTo(-1 / Math.sqrt(5), 14)
    expect(Math.asin(r31[0]) / DEG).toBeCloseTo(26.56505, 4)

    // l = 3, m = 2: single root at equator x = 0.
    expect(nodalLatitudeCosines(3, 2)[0]).toBeCloseTo(0, 14)

    // l = 3, m = 3: sectoral mode has 0 latitude nodes and 3 meridian great circles.
    expect(nodalLatitudeCosines(3, 3)).toEqual([])
    const m3 = nodalMeridianAngles(3).map(p => p / DEG)
    expect(m3[0]).toBeCloseTo(30, 12)
    expect(m3[1]).toBeCloseTo(90, 12)
    expect(m3[2]).toBeCloseTo(150, 12)

    // l = 4, m = 0: roots of P_4(x) are exact 4-point Gauss-Legendre nodes (±0.861136, ±0.339981).
    const r40 = nodalLatitudeCosines(4, 0)
    const gl4 = gaussLegendreRule(4).nodes.slice().reverse()
    for (let i = 0; i < 4; i++) expect(r40[i]).toBeCloseTo(gl4[i], 14)
    expect(Math.asin(r40[0]) / DEG).toBeCloseTo(59.444, 2)
    expect(Math.asin(r40[1]) / DEG).toBeCloseTo(19.876, 2)
  })

  it('terminates at the south pole only for integer degree and diverges logarithmically for non-integer ν', () => {
    for (let l = 0; l <= 6; l++) {
      expect(legendreFunction(l, -1)).toBeCloseTo(l % 2 === 0 ? 1 : -1, 13)
      expect(legendreFunction(l, 0.37)).toBeCloseTo(associatedLegendre(l, 0, 0.37), 13)
    }
    // For non-integer ν, P_ν(cos θ) stays smooth near the north pole but blows up like
    // (sin(πν)/π) ln((1 + x)/2) as x → −1⁺. Check exact logarithmic slope at ν = 0.5 (sin = +1)
    // and ν = 3.5 (λ = 15.75, halfway between 12 and 20; sin = −1).
    expect(legendreFunction(3.5, 1)).toBeCloseTo(1, 14)
    const half1 = legendreFunction(0.5, -0.999, 20000)
    const half2 = legendreFunction(0.5, -0.9999, 120000)
    expect(half1 - half2).toBeCloseTo(Math.LN10 / Math.PI, 2)
    const nearSouth1 = legendreFunction(3.5, -0.999, 20000)
    const nearSouth2 = legendreFunction(3.5, -0.9999, 120000)
    expect(nearSouth2 - nearSouth1).toBeCloseTo(Math.LN10 / Math.PI, 1)
    expect(nearSouth1).toBeCloseTo(1.153, 3)
    expect(nearSouth2).toBeCloseTo(1.899, 3)
  })
})

describe('Lab state, worked numbers, clamping and caching', () => {
  it('computes the exact worked numbers quoted in the essay and clamps m > l cleanly', () => {
    const def = harmonicState({ l: 3, m: 1, amplitude: 0.6 }, 0)
    expect(harmonicState({ l: 3, m: 1, amplitude: 0.6 }, 0)).toBe(def)
    expect(def.eigenvalue).toBe(12)
    expect(def.naiveSquare).toBe(9)
    expect(def.degeneracy).toBe(7)
    expect(def.meridianNodes).toBe(1)
    expect(def.latitudeNodes).toBe(2)
    expect(def.totalNodes).toBe(3)
    expect(def.nodalDomains).toBe(6)
    expect(def.harmonicMax).toBeCloseTo(Math.sqrt(56 / (45 * Math.PI)), 6)
    expect(def.peakExcursion).toBeCloseTo(0.6 * Math.sqrt(56 / (45 * Math.PI)), 6)
    expect(def.normQuad).toBeCloseTo(1, 13)
    expect(def.crossQuad).toBeCloseTo(0, 13)
    // Exact 3-point Gauss-Legendre integral of [P̄_3^1(x)]² is 7/4 = 1.75 (degree 6 > 2·3 − 1 = 5).
    expect(def.coarseQuad).toBeCloseTo(1.75, 13)

    // Sectoral mode at same degree l = 3 shares λ = 12 and totalNodes = 3.
    const sec = harmonicState({ l: 3, m: 3, amplitude: 0.6 }, 0)
    expect(sec.eigenvalue).toBe(12)
    expect(sec.meridianNodes).toBe(3)
    expect(sec.latitudeNodes).toBe(0)
    expect(sec.nodalDomains).toBe(6)
    expect(sec.harmonicMax).toBeCloseTo(Math.sqrt(35 / (32 * Math.PI)), 6)

    // Zonal mode l = 4, m = 0.
    const zon = harmonicState({ l: 4, m: 0, amplitude: 0.55 }, 0)
    expect(zon.eigenvalue).toBe(20)
    expect(zon.meridianNodes).toBe(0)
    expect(zon.latitudeNodes).toBe(4)
    expect(zon.nodalDomains).toBe(5)
    expect(zon.harmonicMax).toBeCloseTo(Math.sqrt(9 / (4 * Math.PI)), 6)

    // High-degree l = 6, m = 2 and End-slider l = 6, m = 1.
    const hi = harmonicState({ l: 6, m: 2, amplitude: 0.55 }, 0)
    expect(hi.eigenvalue).toBe(42)
    expect(hi.meridianNodes).toBe(2)
    expect(hi.latitudeNodes).toBe(4)
    expect(hi.nodalDomains).toBe(20)
    expect(hi.normQuad).toBeCloseTo(1, 13)
    expect(hi.crossQuad).toBeCloseTo(0, 13)

    // Clamping m > l.
    const clamped = harmonicState({ l: 2, m: 5, amplitude: 0.6 }, 0)
    expect(clamped.clamped).toBe(true)
    expect(clamped.mRequested).toBe(5)
    expect(clamped.m).toBe(2)
    expect(clamped.eigenvalue).toBe(6)
    expect(clamped.totalNodes).toBe(2)

    // Strictly positive standing radius across all valid modes and maximum control amplitude 0.75.
    for (let l = 1; l <= 6; l++) {
      for (let m = 0; m <= l; m++) {
        const st = harmonicState({ l, m, amplitude: 0.75 }, 0)
        expect(1 - st.peakExcursion).toBeGreaterThan(0.2)
        expect(standingRadius(l, m, 0.75, Math.PI, st.peakColatitude, 0)).toBeGreaterThan(0.2)
      }
    }
  })
})
