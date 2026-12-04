import { describe, expect, it } from 'vitest'
import type { Vec3 } from '../types'
import {
  CIRCLE_EXPANSION, DNA, FRAME_SAMPLES, MAX_NODES, RING_BASE_PAIRS, bendingEnergy, bestAspect, bucklingThreshold, closedRibbon, elasticEnergy,
  energyUnitKT, frameAt, landscape, loopPoints, maxCurvature, polygonLinking, polygonWrithe, relaxedLinking, ribbonEdges, ribbonHalfWidth, ribbonLinking,
  ribbonState, ringRadiusNm, sampleLoop, segmentPairAngle, shapeBending, shapeWrithe, superhelicalDensity, timelineNodes, writhe,
} from './supercoiling'

const TAU = 2 * Math.PI
const bend = (nodes: number, aspect: number) => bendingEnergy(sampleLoop(nodes, aspect, 512))

describe('DNA numbers', () => {
  it('gives the relaxed linking number, superhelical density and energy scale of real rings', () => {
    // pBR322 is 4,361 bp (Watson 1988, Gene 70:399); 10.5 bp per turn; σ ≈ −0.06 (Postow et al. 2001, PNAS 98:8219).
    expect(relaxedLinking(4361)).toBeCloseTo(415.3, 1)
    expect(-0.06 * relaxedLinking(4361)).toBeCloseTo(-24.9, 1)
    expect(relaxedLinking(RING_BASE_PAIRS)).toBe(100)
    expect(superhelicalDensity(-6, RING_BASE_PAIRS)).toBeCloseTo(-0.06, 12)
    // If all of ΔLk = −6 stayed as twist, the helical repeat would loosen from 10.5 to 1050/94 bp per turn.
    expect(RING_BASE_PAIRS / (relaxedLinking(RING_BASE_PAIRS) - 6)).toBeCloseTo(11.17, 2)
    // E₀ = 2π²A/L with A = 50 nm and L = 357 nm; R₀ = L/2π.
    expect(RING_BASE_PAIRS * DNA.risePerBasePair).toBeCloseTo(357, 9)
    expect(energyUnitKT(RING_BASE_PAIRS)).toBeCloseTo(2.765, 3)
    expect(ringRadiusNm(RING_BASE_PAIRS)).toBeCloseTo(56.8, 1)
    // Bryant et al. (2003): C = 410 pN nm²; divided by kT = 4.1 pN nm at room temperature that is 100 nm.
    expect(410 / 4.1).toBeCloseTo(DNA.twistPersistence, 9)
    expect(DNA.twistPersistence / DNA.bendPersistence).toBe(2)
  })
})

describe('the loop family', () => {
  it('has contour length 2π, the circle at a = 1 and analytic derivatives that match finite differences', () => {
    for (const [n, a] of [[0, 1], [1, 1.3], [3, 4], [5.12, 18], [-4, 9], [8, 25]]) {
      const s = sampleLoop(n, a, 2048)
      let length = 0
      for (let i = 0; i < s.count; i++) length += s.speed[i] * s.step
      expect(length).toBeCloseTo(TAU, 10)
      // Chord sums approach the same length from below.
      const p = loopPoints(s)
      const chords = p.reduce((sum, q, i) => sum + Math.hypot(...q.map((v, k) => v - p[(i + 1) % p.length][k])), 0)
      expect(chords).toBeLessThan(TAU)
      expect(chords).toBeGreaterThan(TAU * 0.9999)
      // Velocity and acceleration against central differences of position and velocity.
      for (const i of [3, 77, 800, 1601]) for (let k = 0; k < 3; k++) {
        const fd = (arr: Float64Array) => (arr[3 * (i + 1) + k] - arr[3 * (i - 1) + k]) / (2 * s.step)
        expect(Math.abs(fd(s.position) - s.velocity[3 * i + k])).toBeLessThan(2e-3 * (1 + Math.abs(s.velocity[3 * i + k])))
        expect(Math.abs(fd(s.velocity) - s.acceleration[3 * i + k])).toBeLessThan(5e-3 * (1 + Math.abs(s.acceleration[3 * i + k])))
      }
    }
    const circle = sampleLoop(0, 1, 64)
    for (const q of loopPoints(circle)) { expect(Math.hypot(q[0], q[1])).toBeCloseTo(1, 12); expect(Math.abs(q[2])).toBe(0) }
    expect(bendingEnergy(circle)).toBeCloseTo(1, 12)
    expect(circle.halfWidth).toBeCloseTo(1, 12)
  })

  it('never meets itself on any frame the controls can reach, and the ribbon fits between the limbs', () => {
    for (const lk of [-6, -3, -1, 0, 4]) for (const g of [0.5, 2, 2.5]) for (const cap of [2, 4, 30]) for (const f of [0.25, 0.5, 0.75, 1]) {
      const s = frameAt(lk, g, cap, f).state.sample, p = loopPoints(s)
      const arc = [0]
      for (let i = 0; i < s.count; i++) arc.push(arc[i] + 0.5 * (s.speed[i] + s.speed[(i + 1) % s.count]) * s.step)
      let closest = Infinity
      for (let i = 0; i < p.length; i++) for (let j = i + 1; j < p.length; j++) {
        const along = Math.min(arc[j] - arc[i], TAU - (arc[j] - arc[i]))
        if (along < Math.PI * s.halfWidth) continue
        closest = Math.min(closest, Math.hypot(p[i][0] - p[j][0], p[i][1] - p[j][1], p[i][2] - p[j][2]))
      }
      // Points more than half a cap apart along the curve stay at least 0.9 half-widths apart.
      expect(closest).toBeGreaterThan(0.9 * s.halfWidth)
      expect(2 * ribbonHalfWidth(s)).toBeLessThan(closest)
    }
  }, 30_000)
})

describe('writhe', () => {
  it('vanishes for planar loops and for loops on a sphere (Fuller 1971, section 2)', () => {
    for (const a of [1, 1.5, 4, 20]) expect(Math.abs(writhe(0, a))).toBeLessThan(1e-12)
    // At a = 1 the wrung circle stays on a sphere, whatever n is (its radius shrinks to keep the length).
    for (const n of [0.5, 1, 2.5, 4]) {
      const s = sampleLoop(n, 1, 512)
      for (const q of loopPoints(s)) expect(Math.hypot(...q)).toBeCloseTo(s.halfWidth, 12)
      expect(Math.abs(writhe(n, 1, 512))).toBeLessThan(1e-6)
    }
  })

  it('is odd in n, continuous, and negative for the right-handed interwinding', () => {
    for (const [n, a] of [[0.5, 1.4], [2, 5], [5, 17]]) {
      expect(writhe(-n, a)).toBeCloseTo(-writhe(n, a), 10)
      expect(bend(-n, a)).toBeCloseTo(bend(n, a), 10)
      expect(writhe(n, a)).toBeLessThan(0)
      expect(Math.abs(writhe(n + 1e-3, a) - writhe(n, a))).toBeLessThan(2e-3)
      expect(Math.abs(writhe(n, a * 1.001) - writhe(n, a))).toBeLessThan(2e-3)
    }
  })

  it('agrees between the Gauss double integral and the exact polygon formula of Klenin and Langowski (2000)', () => {
    for (const [n, a] of [[1, 1.3], [3, 4], [5.12, 18], [-4, 9]]) {
      const quadrature = writhe(n, a, 512)
      const coarse = polygonWrithe(loopPoints(sampleLoop(n, a, 300))), fine = polygonWrithe(loopPoints(sampleLoop(n, a, 600)))
      // An inscribed polygon misses the smooth curve by O(1/N²); extrapolate the two polygons.
      expect((4 * fine - coarse) / 3).toBeCloseTo(quadrature, 4)
      expect(Math.abs(fine - quadrature)).toBeLessThan(2e-3)
      expect(writhe(n, a, 256)).toBeCloseTo(quadrature, 4)
    }
  })

  it('matches a brute-force count of signed crossings averaged over viewing directions', () => {
    // Writhe is the mean over projection directions of the signed crossing number.
    const p = loopPoints(sampleLoop(3, 4, 96))
    let total = 0
    const directions = 400
    for (let d = 0; d < directions; d++) {
      // Fibonacci sphere.
      const z = 1 - 2 * (d + 0.5) / directions, r = Math.sqrt(1 - z * z), t = d * Math.PI * (3 - Math.sqrt(5))
      const w: Vec3 = [r * Math.cos(t), r * Math.sin(t), z]
      const e1: Vec3 = Math.abs(w[2]) < 0.9 ? [-w[1], w[0], 0] : [0, -w[2], w[1]]
      const n1 = Math.hypot(...e1), u: Vec3 = [e1[0] / n1, e1[1] / n1, e1[2] / n1]
      const v: Vec3 = [w[1] * u[2] - w[2] * u[1], w[2] * u[0] - w[0] * u[2], w[0] * u[1] - w[1] * u[0]]
      const q = p.map(x => [x[0] * u[0] + x[1] * u[1] + x[2] * u[2], x[0] * v[0] + x[1] * v[1] + x[2] * v[2], x[0] * w[0] + x[1] * w[1] + x[2] * w[2]])
      for (let i = 0; i < q.length; i++) for (let j = i + 2; j < q.length; j++) {
        if (i === 0 && j === q.length - 1) continue
        const a = q[i], b = q[(i + 1) % q.length], c = q[j], e = q[(j + 1) % q.length]
        const dax = b[0] - a[0], day = b[1] - a[1], dcx = e[0] - c[0], dcy = e[1] - c[1]
        const det = dax * dcy - day * dcx
        if (Math.abs(det) < 1e-14) continue
        const s = ((c[0] - a[0]) * dcy - (c[1] - a[1]) * dcx) / det, tt = ((c[0] - a[0]) * day - (c[1] - a[1]) * dax) / det
        if (s <= 0 || s >= 1 || tt <= 0 || tt >= 1) continue
        const over = a[2] + s * (b[2] - a[2]) > c[2] + tt * (e[2] - c[2])
        // Right-handed crossing: the upper strand turns counter-clockwise onto the lower one.
        total += (over ? 1 : -1) * Math.sign(det)
      }
    }
    expect(total / directions).toBeCloseTo(polygonWrithe(p), 1)
    expect(Math.abs(total / directions - polygonWrithe(p))).toBeLessThan(0.06)
  })
})

describe('linking number', () => {
  it('gives +1 for a right-handed Hopf link and flips with one orientation', () => {
    const ring = (centre: Vec3, e1: Vec3, e2: Vec3) => Array.from({ length: 40 }, (_, i) => {
      const t = TAU * i / 40
      return [0, 1, 2].map(k => centre[k] + Math.cos(t) * e1[k] + Math.sin(t) * e2[k]) as Vec3
    })
    // Circle A counter-clockwise in the xy-plane; circle B passes up through A's disc at the origin.
    const a = ring([0, 0, 0], [1, 0, 0], [0, 1, 0]), b = ring([1, 0, 0], [-1, 0, 0], [0, 0, 1])
    expect(polygonLinking(a, b)).toBeCloseTo(1, 10)
    expect(polygonLinking(a, [...b].reverse())).toBeCloseTo(-1, 10)
    expect(polygonLinking(a, ring([5, 0, 0], [1, 0, 0], [0, 0, 1]))).toBeCloseTo(0, 10)
    expect(segmentPairAngle([0, 0, 0], [1, 0, 0], [2, 0, 0], [3, 0, 0])).toBe(0)
  })

  it('is the requested integer for the two ribbon edges, by the exact polygon sum and by quadrature', () => {
    for (const [n, a, lk] of [[0, 1, -6], [0, 1, 3], [1, 1.3, -1], [3, 4, -3], [5.12, 18, -6], [7.6, 24, -6], [4, 12, 4], [2.5, 3, 0]]) {
      const state = ribbonState(n, a, lk, 2, FRAME_SAMPLES)
      const half = ribbonHalfWidth(state.sample)
      const [plus, minus] = ribbonEdges(state.sample, state.ribbon, half, 3)
      const exact = polygonLinking(plus, minus)
      expect(Math.abs(exact - lk)).toBeLessThan(1e-9)
      expect(Math.abs(ribbonLinking(state.sample, state.ribbon, half) - lk)).toBeLessThan(5e-4)
    }
  })
})

describe('Călugăreanu–White–Fuller: Lk = Tw + Wr', () => {
  it('holds to 1e-3 across the family with twist taken from the frame and writhe from the Gauss integral', () => {
    for (const lk of [-6, -3, -1, 0, 2, 5]) for (const [n, a] of [[0, 1], [0.31, 1.6], [1.36, 4.5], [3.25, 11], [5.12, 18], [7.6, 24]]) {
      const state = ribbonState(n, a, lk, 2, FRAME_SAMPLES)
      expect(Math.abs(state.twist + state.writhe - lk)).toBeLessThan(2e-4)
      // The frame's holonomy alone already fixes the fractional part of the writhe.
      const fraction = (x: number) => x - Math.round(x)
      expect(Math.abs(fraction(state.ribbon.holonomy / TAU - state.writhe))).toBeLessThan(2e-4)
    }
  })

  it('reproduces the twist by direct quadrature of (u × u′)·T on the ribbon itself', () => {
    for (const [n, a, lk] of [[0, 1, -6], [1.36, 4.5, -2], [5.12, 18, -6], [3.25, 11, 4]]) {
      const s = sampleLoop(lk > 0 ? -n : n, a, 2048)
      const ribbon = closedRibbon(s, lk, writhe(lk > 0 ? -n : n, a, 512))
      let sum = 0
      for (let i = 0; i < s.count; i++) {
        const prev = 3 * ((i + s.count - 1) % s.count), next = 3 * ((i + 1) % s.count), k = 3 * i
        const u = [ribbon.normal[k], ribbon.normal[k + 1], ribbon.normal[k + 2]]
        const du = [0, 1, 2].map(c => (ribbon.normal[next + c] - ribbon.normal[prev + c]) / (2 * s.step))
        const cross = [u[1] * du[2] - u[2] * du[1], u[2] * du[0] - u[0] * du[2], u[0] * du[1] - u[1] * du[0]]
        // ds = speed dv and T = velocity/speed, so (u × u′)·T ds = (u × du/dv)·velocity/speed dv.
        sum += (cross[0] * s.velocity[k] + cross[1] * s.velocity[k + 1] + cross[2] * s.velocity[k + 2]) / s.speed[i] * s.step
        expect(Math.abs(u[0] * s.velocity[k] + u[1] * s.velocity[k + 1] + u[2] * s.velocity[k + 2])).toBeLessThan(1e-9)
        expect(Math.hypot(u[0], u[1], u[2])).toBeCloseTo(1, 10)
      }
      // Second-order differences of u at 2,048 nodes.
      expect(Math.abs(sum / TAU - ribbon.twist)).toBeLessThan(1e-3)
    }
  })

  it('puts all of ΔLk into twist on the flat ring and trades it one for one as the loop writhes', () => {
    const flat = ribbonState(0, 1, -6, 2)
    expect(flat.writhe).toBeCloseTo(0, 12)
    expect(flat.twist).toBeCloseTo(-6, 9)
    expect(flat.energy).toBeCloseTo(73, 9)
    const a = ribbonState(2, 6, -6, 2), b = ribbonState(4, 14, -6, 2)
    expect((b.twist - a.twist) + (b.writhe - a.writhe)).toBeCloseTo(0, 3)
    // Mirror image: over-winding reverses writhe and handedness and leaves the energy alone.
    const mirror = ribbonState(4, 14, 6, 2)
    expect(mirror.writhe).toBeCloseTo(-b.writhe, 9)
    expect(mirror.energy).toBeCloseTo(b.energy, 9)
  })
})

describe('elastic energy and the buckling of the ring', () => {
  it('recovers the second-order expansion at the circle by finite differences', () => {
    const h = 0.01
    const baa = (bend(0, 1 + h) - 2 + bend(0, 1 - h)) / (h * h)
    const bnn = (bend(h, 1) - 2 + bend(-h, 1)) / (h * h)
    const wan = (writhe(h, 1 + h, 512) - writhe(h, 1 - h, 512) - writhe(-h, 1 + h, 512) + writhe(-h, 1 - h, 512)) / (4 * h * h)
    expect(baa / 2).toBeCloseTo(CIRCLE_EXPANSION.ellipticity, 3)
    expect(bnn / 2).toBeCloseTo(CIRCLE_EXPANSION.nodes, 3)
    expect(wan).toBeCloseTo(CIRCLE_EXPANSION.coupling, 3)
    // Michell (1889), Zajac (1962): the twisted ring is unstable above ΔLk = √3·A/C. The Hessian of
    // b + γ(ΔLk − Wr)² in (a, n) is [[baa, −2γΔLk·wan], [·, bnn]], singular at γ|ΔLk| = √(baa·bnn)/(2|wan|).
    expect(Math.sqrt(baa * bnn) / (2 * Math.abs(wan))).toBeCloseTo(Math.sqrt(3), 3)
    expect(bucklingThreshold(2)).toBeCloseTo(0.866, 3)
    expect(bucklingThreshold(1.5)).toBeCloseTo(1.155, 3)
    // Michell's own example, L/M = 1.25 for a metal wire of circular section: "2π × 2.16".
    expect(bucklingThreshold(1 / 1.25)).toBeCloseTo(2.165, 3)
  })

  it('keeps the circle below the threshold and leaves it continuously above', () => {
    for (const g of [0.5, 1, 1.5, 1.7, 1.73]) expect(landscape(-1, g).nodes).toBe(0)
    const above = [1.74, 1.8, 2, 2.5].map(g => landscape(-1, g).nodes)
    above.forEach((n, i) => { expect(n).toBeGreaterThan(0); if (i) expect(n).toBeGreaterThan(above[i - 1]) })
    expect(above[0]).toBeLessThan(0.1)
    expect(landscape(-1, 2).nodes).toBeCloseTo(0.31, 2)
    // Exact evaluation confirms the buckled ring at ΔLk = −1, C/A = 2 beats the flat one, 2.96 against 3 E₀.
    const best = landscape(-1, 2)
    const exact = ribbonState(best.nodes, best.aspect, -1, 2)
    expect(exact.energy).toBeLessThan(3)
    expect(exact.energy).toBeCloseTo(2.96, 2)
    expect(landscape(0, 2).nodes).toBe(0)
    expect(landscape(0, 2).energy).toBe(1)
  })

  it('interpolates the two shape functions to the accuracy the minimisation needs', () => {
    for (const [n, a] of [[0.2, 1.3], [0.75, 2.2], [1.4, 4.7], [3.3, 10.5], [5.1, 18.2], [6.7, 22], [8.4, 31]]) {
      expect(Math.abs(shapeWrithe(n, a) - writhe(n, a, 512))).toBeLessThan(4e-3)
      expect(Math.abs(shapeBending(n, a) - bend(n, a)) / bend(n, a)).toBeLessThan(2e-3)
    }
  })

  it('finds a minimum that no nearby exact evaluation beats', () => {
    for (const [lk, g] of [[-2, 2], [-4, 2], [-6, 2], [-6, 1.5], [-3, 1]]) {
      const best = landscape(lk, g)
      const exact = (n: number, a: number) => elasticEnergy(bend(n, a), writhe(n, a, 256), lk, g)
      const here = exact(best.nodes, best.aspect)
      expect(Math.abs(here - best.energy)).toBeLessThan(0.01)
      expect(here).toBeLessThan(best.flatEnergy)
      for (const dn of [-0.25, 0, 0.25]) for (const da of [0.85, 1, 1.18]) {
        if (dn || da !== 1) expect(exact(best.nodes + dn, best.aspect * da)).toBeGreaterThan(here - 2e-3)
      }
      expect(bestAspect(best.nodes, lk, g)).toBeCloseTo(best.aspect, 6)
    }
  })

  it('stores about three quarters of ΔLk = −6 as writhe at DNA stiffness, near the measured 2.6 : 1', () => {
    // Boles, White and Cozzarelli (1990): ΔWr : ΔTw = 2.6 : 1, that is Wr/ΔLk = 2.6/3.6 = 0.72.
    expect(2.6 / 3.6).toBeCloseTo(0.72, 2)
    const dna = landscape(-6, 2)
    expect(dna.nodes).toBeCloseTo(5.12, 2)
    expect(dna.aspect).toBeCloseTo(18.0, 1)
    expect(dna.writhe).toBeCloseTo(-4.53, 2)
    expect(dna.writhe / -6).toBeCloseTo(0.75, 2)
    // Node count as a share of the deficit, beside the 89% of Boles et al.
    expect(dna.nodes / 6).toBeCloseTo(0.85, 2)
    expect(dna.energy).toBeCloseTo(26.36, 2)
    expect(dna.flatEnergy).toBe(73)
    expect(dna.energy / dna.flatEnergy).toBeCloseTo(0.36, 2)
    const softer = landscape(-6, 1.5)
    expect(softer.writhe / -6).toBeCloseTo(0.68, 2)
    // Writhe share rises with C/A and with |ΔLk|.
    const shares = [1, 1.5, 2, 2.5].map(g => landscape(-6, g).writhe / -6)
    shares.forEach((s, i) => { if (i) expect(s).toBeGreaterThan(shares[i - 1]) })
    const byLk = [2, 3, 4, 5, 6].map(lk => landscape(-lk, 2).writhe / -lk)
    byLk.forEach((s, i) => { if (i) expect(s).toBeGreaterThan(byLk[i - 1]) })
    // A fat loop cannot hold the writhe: capped at aspect 4 the share falls to a quarter.
    const fat = landscape(-6, 2, 4)
    expect(fat.aspect).toBeCloseTo(4, 3)
    expect(fat.writhe / -6).toBeCloseTo(0.24, 2)
    expect(fat.energy).toBeGreaterThan(dna.energy)
  })
})

describe('timeline', () => {
  it('passes through the flat ring, the minimum and the overshoot', () => {
    expect(timelineNodes(0, 5.12)).toBe(0)
    expect(timelineNodes(0.5, 5.12)).toBeCloseTo(5.12, 12)
    expect(timelineNodes(1, 5.12)).toBeCloseTo(7.62, 12)
    expect(timelineNodes(1, 8)).toBe(MAX_NODES)
    expect(timelineNodes(0.75, 0)).toBeCloseTo(1.25, 12)
  })

  it('measures the default frame: Wr −4.526, ΔTw −1.474, 26.35 E₀, limbs 9.0 nm apart', () => {
    const { state, linking, landscape: best } = frameAt(-6, 2, 30, 0.5)
    expect(state.nodes).toBeCloseTo(best.nodes, 12)
    expect(state.writhe).toBeCloseTo(-4.526, 3)
    expect(state.twist).toBeCloseTo(-1.474, 3)
    expect(state.writhe + state.twist).toBeCloseTo(-6, 3)
    expect(linking).toBeCloseTo(-6, 3)
    expect(state.energy).toBeCloseTo(26.35, 2)
    expect(state.bending).toBeCloseTo(22.01, 2)
    expect(2 * state.twist ** 2).toBeCloseTo(4.35, 2)
    expect(state.energy * energyUnitKT(RING_BASE_PAIRS)).toBeCloseTo(72.9, 1)
    expect(73 * energyUnitKT(RING_BASE_PAIRS)).toBeCloseTo(201.8, 1)
    expect(2 * state.sample.halfWidth * ringRadiusNm(RING_BASE_PAIRS)).toBeCloseTo(9.0, 1)
    expect(state.sample.halfLength).toBeCloseTo(1.42, 2)
    // Over-writhed end of the run: writhe overshoots ΔLk and the twist changes hand.
    const over = frameAt(-6, 2, 30, 1).state
    expect(over.writhe).toBeCloseTo(-6.597, 3)
    expect(over.twist).toBeCloseTo(0.597, 3)
    expect(over.energy).toBeCloseTo(37.63, 2)
    // Wringing a relaxed ring: writhe −0.786 must be paid for by twist +0.786.
    const relaxed = frameAt(0, 2, 30, 1).state
    expect(relaxed.writhe).toBeCloseTo(-0.786, 3)
    expect(relaxed.twist).toBeCloseTo(0.786, 3)
    expect(relaxed.energy).toBeCloseTo(12.93, 2)
  })
})

describe('second-reader checks: an independent Gauss kernel, the buckling mode and the drawn ribbon', () => {
  // The Gauss integral over two straight segments is the signed solid angle of the parallelogram
  // {r₂ − r₁}; here by the Van Oosterom–Strackee triangle formula, which shares nothing with the arcsine sum.
  const minus = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
  const dot3 = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
  const cross3 = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
  const triangle = (a: Vec3, b: Vec3, c: Vec3) => {
    const la = Math.hypot(...a), lb = Math.hypot(...b), lc = Math.hypot(...c)
    return 2 * Math.atan2(dot3(a, cross3(b, c)), la * lb * lc + dot3(a, b) * lc + dot3(a, c) * lb + dot3(b, c) * la)
  }
  // Sign fixed against the defining integrand (r₁ − r₂)·(dr₁ × dr₂): see the positive-crossing case below.
  const pair = (p1: Vec3, p2: Vec3, p3: Vec3, p4: Vec3) => {
    const a = minus(p3, p1), b = minus(p4, p1), c = minus(p4, p2), d = minus(p3, p2)
    return -(triangle(a, b, c) + triangle(a, c, d))
  }
  const solidWrithe = (p: Vec3[]) => {
    let sum = 0
    for (let i = 0; i < p.length; i++) for (let j = i + 2; j < p.length; j++) {
      if (i === 0 && j === p.length - 1) continue
      sum += pair(p[i], p[(i + 1) % p.length], p[j], p[(j + 1) % p.length])
    }
    return sum / TAU
  }
  const solidLinking = (a: Vec3[], b: Vec3[]) => {
    let sum = 0
    for (let i = 0; i < a.length; i++) for (let j = 0; j < b.length; j++) sum += pair(a[i], a[(i + 1) % a.length], b[j], b[(j + 1) % b.length])
    return sum / (2 * TAU)
  }

  it('signs a right-handed crossing positive, straight from the Gauss integrand', () => {
    // Over-strand heading (1, 1, 0) at z = 1, under-strand heading (−1, 1, 0) at z = 0: the textbook positive crossing.
    const over: [Vec3, Vec3] = [[-1, -1, 1], [1, 1, 1]], under: [Vec3, Vec3] = [[1, -1, 0], [-1, 1, 0]]
    let sum = 0
    const steps = 60
    for (let i = 0; i < steps; i++) for (let j = 0; j < steps; j++) {
      const r1 = over[0].map((v, k) => v + (over[1][k] - v) * (i + 0.5) / steps) as Vec3
      const r2 = under[0].map((v, k) => v + (under[1][k] - v) * (j + 0.5) / steps) as Vec3
      const d1 = minus(over[1], over[0]).map(v => v / steps) as Vec3, d2 = minus(under[1], under[0]).map(v => v / steps) as Vec3
      const r = minus(r1, r2)
      sum += dot3(r, cross3(d1, d2)) / Math.hypot(...r) ** 3
    }
    expect(sum).toBeGreaterThan(0)
    expect(pair(over[0], over[1], under[0], under[1])).toBeCloseTo(sum, 2)
    expect(segmentPairAngle(over[0], over[1], under[0], under[1])).toBeCloseTo(sum, 2)
    // A right-handed double helix (both strands running up the axis, closed far away) links positively,
    // and the right-handed interwinding of antiparallel limbs writhes negatively.
    expect(writhe(3, 8)).toBeLessThan(0)
  })

  it('reproduces writhe and edge linking at the default frame with the solid-angle kernel', () => {
    const coarse = solidWrithe(loopPoints(sampleLoop(5.12, 18, 300))), fine = solidWrithe(loopPoints(sampleLoop(5.12, 18, 600)))
    expect((4 * fine - coarse) / 3).toBeCloseTo(writhe(5.12, 18, 512), 4)
    const { state } = frameAt(-6, 2, 30, 0.5)
    const [plus, minusEdge] = ribbonEdges(state.sample, state.ribbon, ribbonHalfWidth(state.sample), 2)
    expect(solidLinking(plus, minusEdge)).toBeCloseTo(-6, 9)
    const over = frameAt(4, 2, 30, 1).state
    const [p2, m2] = ribbonEdges(over.sample, over.ribbon, ribbonHalfWidth(over.sample), 2)
    expect(solidLinking(p2, m2)).toBeCloseTo(4, 9)
  })

  it('has the exact Michell threshold because its tangent plane at the circle is the pure mode-2 pair', () => {
    // A circle perturbed in its plane by ε cos mθ and out of it by ζ sin mθ, built without the family.
    const mode = (m: number, eps: number, zeta: number, count: number): Vec3[] => {
      const p = Array.from({ length: count }, (_, i) => {
        const t = TAU * i / count, r = 1 + eps * Math.cos(m * t)
        return [r * Math.cos(t), r * Math.sin(t), zeta * Math.sin(m * t)] as Vec3
      })
      const length = p.reduce((sum, q, i) => sum + Math.hypot(...minus(p[(i + 1) % count], q)), 0)
      return p.map(q => q.map(v => v * TAU / length) as Vec3)
    }
    const polygonBending = (p: Vec3[]) => p.reduce((sum, q, i) => {
      const before = minus(q, p[(i + p.length - 1) % p.length]), after = minus(p[(i + 1) % p.length], q)
      const angle = Math.atan2(Math.hypot(...cross3(before, after)), dot3(before, after))
      return sum + angle * angle / (0.5 * (Math.hypot(...before) + Math.hypot(...after)))
    }, 0) / TAU
    const h = 0.02
    const threshold = (m: number) => {
      const inPlane = (polygonBending(mode(m, h, 0, 4000)) - 1) / (h * h)
      const outOfPlane = (polygonBending(mode(m, 0, h, 4000)) - 1) / (h * h)
      const coupling = (4 * solidWrithe(mode(m, h, h, 480)) - solidWrithe(mode(m, h, h, 240))) / 3 / (h * h)
      return { inPlane, outOfPlane, coupling, critical: Math.sqrt(inPlane * outOfPlane) / Math.abs(coupling) }
    }
    // Mode 2: δb = (9/2)ε² + 6ζ², Wr = −3εζ, unstable above (C/A)|ΔLk| = √3. Mode 3 needs √8, so mode 2 goes first.
    const two = threshold(2), three = threshold(3)
    expect(two.inPlane).toBeCloseTo(4.5, 1)
    expect(two.outOfPlane).toBeCloseTo(6, 1)
    expect(two.coupling).toBeCloseTo(-3, 2)
    expect(two.critical).toBeCloseTo(Math.sqrt(3), 2)
    expect(three.critical).toBeCloseTo(Math.sqrt(8), 1)
    // The family at small e and n is that same pair with ε = e/2 and ζ = nπ/4, coefficient for coefficient.
    expect(CIRCLE_EXPANSION.ellipticity).toBeCloseTo(4.5 / 4, 12)
    expect(CIRCLE_EXPANSION.nodes).toBeCloseTo(6 * (Math.PI / 4) ** 2, 12)
    expect(CIRCLE_EXPANSION.coupling).toBeCloseTo(-3 * (1 / 2) * (Math.PI / 4), 12)
  })

  it('finds no member of the family below the flat ring just under the threshold: onset is continuous in this family', () => {
    // Exact evaluation, no table. (For the full rod the instability is reported subcritical; this is the family only.)
    for (const g of [1.5, 1.7]) for (const n of [0.25, 0.5, 1, 1.5, 2, 3]) for (const a of [1.15, 1.4, 2, 3, 5, 8]) {
      expect(elasticEnergy(bendingEnergy(sampleLoop(n, a, 256)), writhe(n, a, 128), -1, g)).toBeGreaterThan(1 + g)
    }
  })

  it('draws a ribbon narrower than the tightest bend and than half the gap between the limbs', () => {
    for (const lk of [-6, -3, -1, 0, 4]) for (const g of [0.5, 2, 2.5]) for (const cap of [2, 4, 30]) for (const f of [0, 0.5, 1]) {
      const s = frameAt(lk, g, cap, f).state.sample
      // An edge r ± w·u is a regular curve wherever w·κ < 1.
      expect(ribbonHalfWidth(s) * maxCurvature(s)).toBeLessThan(0.86)
      expect(ribbonHalfWidth(s)).toBeLessThanOrEqual(0.5 * s.halfWidth + 1e-12)
      expect(ribbonHalfWidth(s)).toBeLessThanOrEqual(0.09)
    }
    expect(maxCurvature(sampleLoop(0, 1, 64))).toBeCloseTo(1, 12)
    // At the entry frame the end caps set the width: 0.48 of the half-gap between the limbs.
    const entry = frameAt(-6, 2, 30, 0.5).state.sample
    expect(ribbonHalfWidth(entry) / entry.halfWidth).toBeCloseTo(0.48, 2)
  })
})
