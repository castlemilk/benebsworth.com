import type { Mark, Study } from './definition'
import type { Vec3 } from './engraving'
import { parametricSurface3D, renderScene3D, sweptTube3D } from './realism'

const { PI, cos, sin, sinh, cosh, sqrt, exp, abs } = Math
const tau = 2 * PI

function math3dStudy(
  id: string,
  title: string,
  tags: string[],
  aliases: string[],
  description: string,
  basis: string,
  [label, minV, initial, maxV]: [string, number, number, number],
  draw: (n: number) => Mark[],
): Study {
  return {
    id,
    title,
    category: 'Mathematics',
    provenance: 'math-derived',
    description,
    basis,
    tags: ['scifi', 'differential-geometry', 'surfaces', 'realistic', ...tags],
    aliases,
    parameters: [{ key: 'detail', label, min: minV, max: maxV, step: 1, initial }],
    model: ({ detail }) => ({ marks: draw(detail) }),
  }
}

// 1. Shaded Figure-8 Klein Bottle Immersion (paired with 3D model!)
function kleinBottleFigure8(segs: number): Mark[] {
  const r = 2.4
  const faces = parametricSurface3D(
    (u, v) => {
      const a = u * tau
      const b = v * tau
      const c = r + cos(a / 2) * sin(b) - sin(a / 2) * sin(2 * b)
      return [c * cos(a), c * sin(a), sin(a / 2) * sin(b) + cos(a / 2) * sin(2 * b)]
    },
    segs * 2,
    segs,
    { accentFn: (u) => u > 0.45 && u < 0.6, edge: 'hairline' },
  )
  return renderScene3D({ faces }, { yaw: 0.62, pitch: 0.48 })
}

// 2. Shaded Möbius Strip with Half-Twist Ruled Surface
function shadedMobiusStrip(segs: number): Mark[] {
  const faces = parametricSurface3D(
    (u, v) => {
      const a = u * tau
      const s = (v - 0.5) * 1.15
      const r = 2 + s * cos(a / 2)
      return [r * cos(a), s * sin(a / 2), r * sin(a)]
    },
    segs * 2,
    5,
    { accentFn: (_, v) => v < 0.22 || v > 0.78, edge: 'fine' },
  )
  return renderScene3D({ faces }, { yaw: 0.5, pitch: 0.48 })
}

// 3. Catenoid–Helicoid Isometric Minimal Deformation
function catenoidHelicoidMorph(step: number): Mark[] {
  const theta = (step / 6) * (PI / 2)
  const ct = cos(theta), st = sin(theta)
  const faces = parametricSurface3D(
    (u, v) => {
      const uu = (u - 0.5) * 2.2
      const vv = (v - 0.5) * tau
      const x = ct * sinh(uu) * sin(vv) + st * cosh(uu) * cos(vv)
      const y = -ct * sinh(uu) * cos(vv) + st * cosh(uu) * sin(vv)
      const z = uu * st + vv * ct
      return [x, z, y]
    },
    10,
    20,
    { accentFn: (u) => abs(u - 0.5) < 0.14, edge: 'hairline' },
  )
  return renderScene3D({ faces }, { yaw: 0.52, pitch: 0.36 })
}

// 4. Shaded 3D Tubular Trefoil (2,3) Torus Knot (paired with 3D model!)
function trefoilTubularKnot(segs: number): Mark[] {
  const curve = (t: number): Vec3 => {
    const a = t * tau
    return [sin(a) + 2 * sin(2 * a), cos(a) - 2 * cos(2 * a), -sin(3 * a)]
  }
  const faces = sweptTube3D(curve, () => 0.46, segs * 6, 7, { closed: true, role: 'ink', accentEvery: 6 })
  return renderScene3D({ faces }, { yaw: 0.44, pitch: 0.38, contrast: 'high' })
}

// 5. Shaded 3D Figure-Eight (4_1) Hyperbolic Knot
function figureEightKnot3d(segs: number): Mark[] {
  const curve = (t: number): Vec3 => {
    const a = t * tau
    const r = 2 + cos(2 * a)
    return [r * cos(3 * a), r * sin(3 * a), sin(4 * a)]
  }
  const faces = sweptTube3D(curve, () => 0.38, segs * 6, 7, { closed: true, role: 'ink', accentEvery: 5 })
  return renderScene3D({ faces }, { yaw: 0.48, pitch: 0.46 })
}

// 6. Shaded 3D Cinquefoil (2,5) Solomon's Seal Torus Knot
function cinquefoilKnot3d(segs: number): Mark[] {
  const curve = (t: number): Vec3 => {
    const a = t * tau
    const r = 2.2 + 0.9 * cos(5 * a)
    return [r * cos(2 * a), 0.95 * sin(5 * a), r * sin(2 * a)]
  }
  const faces = sweptTube3D(curve, () => 0.32, segs * 8, 6, { closed: true, role: 'ink', accentEvery: 7 })
  return renderScene3D({ faces }, { yaw: 0.44, pitch: 0.52 })
}

// 7. Shaded Dupin Cyclide Horned Ring Surface
function dupinCyclideSurface(segs: number): Mark[] {
  const a = 3, b = 2.6, c = sqrt(a * a - b * b), d = 1.4
  const faces = parametricSurface3D(
    (u, v) => {
      const uu = u * tau
      const vv = v * tau
      const den = a - c * cos(uu) * cos(vv)
      const x = (d * (c - a * cos(uu) * cos(vv)) + b * b * cos(uu)) / den
      const y = (b * sin(uu) * (a - d * cos(vv))) / den
      const z = (b * sin(vv) * (c * cos(uu) - d)) / den
      return [x, z, y]
    },
    segs * 2,
    segs,
    { accentFn: (_, v) => abs(v - 0.5) < 0.12, edge: 'hairline' },
  )
  return renderScene3D({ faces }, { yaw: 0.54, pitch: 0.44 })
}

// 8. Shaded Steiner Roman Cross-Cap Immersion
function steinerRomanSurface(segs: number): Mark[] {
  const faces = parametricSurface3D(
    (u, v) => {
      const a = u * PI
      const b = v * PI
      return [sin(2 * a) * sin(b) * sin(b), sin(a) * sin(2 * b), cos(a) * sin(2 * b)]
    },
    segs,
    segs,
    { accentFn: (u) => abs(u - 0.5) < 0.12, edge: 'hairline' },
  )
  return renderScene3D({ faces }, { yaw: 0.56, pitch: 0.42 })
}

// 9. Shaded Doubly-Ruled Hyperboloid of One Sheet
function hyperboloidOneSheet(segs: number): Mark[] {
  const faces = parametricSurface3D(
    (u, v) => {
      const a = u * tau
      const h = (v - 0.5) * 2.4
      const r = sqrt(1 + h * h)
      return [r * cos(a), h, r * sin(a)]
    },
    segs * 2,
    segs,
    { accentFn: (_, v) => abs(v - 0.5) < 0.12, edge: 'hairline' },
  )
  return renderScene3D({ faces }, { yaw: 0.45, pitch: 0.34 })
}

// 10. Shaded Hyperbolic Paraboloid Saddle Sheet
function hyperbolicParaboloid3d(segs: number): Mark[] {
  const faces = parametricSurface3D(
    (u, v) => {
      const x = (u - 0.5) * 2.4
      const z = (v - 0.5) * 2.4
      return [x, (x * x - z * z) * 0.55, z]
    },
    segs,
    segs,
    { accentFn: (u, v) => abs(u - 0.5) < 0.08 || abs(v - 0.5) < 0.08, edge: 'fine' },
  )
  return renderScene3D({ faces }, { yaw: 0.62, pitch: 0.42 })
}

// 11. Shaded Gabriel's Horn Torricelli Trumpet
function gabrielsHornTrumpet(segs: number): Mark[] {
  const faces = parametricSurface3D(
    (u, v) => {
      const a = u * tau
      const x = 0.8 + v * 5.2
      const r = 1.4 / x
      return [x - 3.4, r * cos(a), r * sin(a)]
    },
    segs * 2,
    segs,
    { accentFn: (_, v) => v < 0.12, edge: 'hairline' },
  )
  return renderScene3D({ faces }, { yaw: 0.48, pitch: 0.34 })
}

// 12. Shaded Pseudospherical Breather Soliton Surface
function breatherSolitonSurface(segs: number): Mark[] {
  const aa = 0.4
  const r = sqrt(1 - aa * aa)
  const faces = parametricSurface3D(
    (u, v) => {
      const uu = (u - 0.5) * 8.5
      const vv = (v - 0.5) * 14
      const denom = aa * ((r * cosh(aa * uu)) ** 2 + (aa * sin(r * vv)) ** 2)
      const x = -uu + (2 * r * r * cosh(aa * uu) * sinh(aa * uu)) / denom
      const y = (2 * r * cosh(aa * uu) * (-(r * cos(vv) * cos(r * vv)) - sin(vv) * sin(r * vv))) / denom
      const z = (2 * r * cosh(aa * uu) * (-(r * sin(vv) * cos(r * vv)) + cos(vv) * sin(r * vv))) / denom
      return [x, y, z]
    },
    segs,
    segs * 2,
    { accentFn: (u) => abs(u - 0.5) < 0.14, edge: 'hairline' },
  )
  return renderScene3D({ faces }, { yaw: 0.52, pitch: 0.32 })
}

// 13. Shaded Kuen Constant-Negative-Curvature Surface
function kuenConstantCurvature(segs: number): Mark[] {
  const faces = parametricSurface3D(
    (u, v) => {
      const uu = (u - 0.5) * 7.5
      const vv = 0.25 + v * (PI - 0.5)
      const den = 1 + uu * uu * sin(vv) * sin(vv)
      const x = (2 * (cos(uu) + uu * sin(uu)) * sin(vv)) / den
      const y = (2 * (sin(uu) - uu * cos(uu)) * sin(vv)) / den
      const z = Math.log(Math.tan(vv / 2)) + (2 * cos(vv)) / den
      return [x, z, y]
    },
    segs * 2,
    segs,
    { accentFn: (_, v) => abs(v - 0.5) < 0.1, edge: 'hairline' },
  )
  return renderScene3D({ faces }, { yaw: 0.54, pitch: 0.34 })
}

// 14. Shaded Bour's Three-Fold Minimal Surface
function bourMinimalSurface(segs: number): Mark[] {
  const faces = parametricSurface3D(
    (u, v) => {
      const r = 0.1 + u * 0.95
      const a = v * tau
      const x = r * cos(a) - 0.5 * r * r * cos(2 * a)
      const y = -r * sin(a) - 0.5 * r * r * sin(2 * a)
      const z = (4 / 3) * Math.pow(r, 1.5) * cos(1.5 * a)
      return [x, z, y]
    },
    segs,
    segs * 2,
    { accentFn: (u) => u > 0.82, edge: 'hairline' },
  )
  return renderScene3D({ faces }, { yaw: 0.56, pitch: 0.44 })
}

// 15. Shaded Catalan Periodic Cycloid Minimal Surface
function catalanMinimalSurface(segs: number): Mark[] {
  const faces = parametricSurface3D(
    (u, v) => {
      const uu = (u - 0.5) * tau * 1.4
      const vv = (v - 0.5) * 2.2
      const x = uu - sin(uu) * cosh(vv)
      const y = 1 - cos(uu) * cosh(vv)
      const z = 4 * sin(uu / 2) * sinh(vv / 2)
      return [x, z * 0.65, y]
    },
    segs * 2,
    segs,
    { accentFn: (_, v) => abs(v - 0.5) < 0.12, edge: 'hairline' },
  )
  return renderScene3D({ faces }, { yaw: 0.52, pitch: 0.38 })
}

// 16. Shaded Bohemian Dome Quartic Surface
function bohemianDomeSurface(segs: number): Mark[] {
  const faces = parametricSurface3D(
    (u, v) => {
      const a = u * tau
      const b = v * tau
      return [1.2 * cos(a), 1.2 * sin(a) + 1.2 * cos(b), 1.4 * sin(b)]
    },
    segs,
    segs,
    { accentFn: (u) => abs(u - 0.5) < 0.12, edge: 'hairline' },
  )
  return renderScene3D({ faces }, { yaw: 0.54, pitch: 0.4 })
}

// 17. Shaded Oloid Developable Convex Hull
function oloidDevelopableHull(segs: number): Mark[] {
  const faces = parametricSurface3D(
    (u, v) => {
      const t = u * tau
      const a: Vec3 = [cos(t), sin(t), 0]
      const ct = cos(t)
      const s = -ct / (1 + ct)
      const safeS = Math.max(-0.98, Math.min(0.98, s))
      const b: Vec3 = [1 + safeS, 0, (t < PI ? 1 : -1) * sqrt(Math.max(0, 1 - safeS * safeS))]
      return [a[0] * (1 - v) + b[0] * v, a[1] * (1 - v) + b[1] * v, a[2] * (1 - v) + b[2] * v]
    },
    segs * 2,
    4,
    { accentFn: (_, v) => v < 0.15 || v > 0.85, edge: 'hairline' },
  )
  return renderScene3D({ faces }, { yaw: 0.55, pitch: 0.38 })
}

// 18. Shaded Parametric Seashell Turritella Helix
function shadedSeashellHelix(turns: number): Mark[] {
  const faces = parametricSurface3D(
    (u, v) => {
      const a = u * tau * turns
      const b = v * tau
      const R = 0.25 + 1.4 * u
      const r = 0.12 + 0.52 * u
      return [(R + r * cos(b)) * cos(a), -2.4 + 4.4 * u + r * sin(b), (R + r * cos(b)) * sin(a)]
    },
    turns * 10,
    10,
    { accentFn: (_, v) => v < 0.18, edge: 'hairline' },
  )
  return renderScene3D({ faces }, { yaw: 0.45, pitch: 0.32 })
}

// 19. Shaded Single-Cell Gyroid Saddle Patch
function gyroidPatch3d(segs: number): Mark[] {
  const faces = parametricSurface3D(
    (u, v) => {
      const x = (u - 0.5) * PI
      const z = (v - 0.5) * PI
      const y = sin(x) * cos(z) + 0.45 * sin(2 * x) * sin(2 * z)
      return [x, y, z]
    },
    segs,
    segs,
    { accentFn: (u, v) => abs(u - 0.5) < 0.1 || abs(v - 0.5) < 0.1, edge: 'fine' },
  )
  return renderScene3D({ faces }, { yaw: 0.58, pitch: 0.44 })
}

// 20. Shaded Schwarz-D Diamond Saddle Monkey Sheet
function monkeySaddleSurface(segs: number): Mark[] {
  const faces = parametricSurface3D(
    (u, v) => {
      const r = u * 1.35
      const a = v * tau
      const x = r * cos(a)
      const z = r * sin(a)
      return [x, 0.45 * (x * x * x - 3 * x * z * z), z]
    },
    segs,
    segs * 2,
    { accentFn: (u) => u > 0.85, edge: 'hairline' },
  )
  return renderScene3D({ faces }, { yaw: 0.52, pitch: 0.42 })
}

// 21. Shaded Hopfield Associative-Memory Energy Landscape
function hopfieldEnergyLandscape(wells: number): Mark[] {
  const faces = parametricSurface3D(
    (u, v) => {
      const x = (u - 0.5) * 4
      const z = (v - 0.5) * 4
      let y = 0.08 * (x * x + z * z)
      for (let i = 0; i < wells; i++) {
        const a = (tau * i) / wells
        const wx = 1.15 * cos(a)
        const wz = 1.15 * sin(a)
        y -= 0.95 * exp(-((x - wx) ** 2 + (z - wz) ** 2) * 1.4)
      }
      return [x, y, z]
    },
    18,
    18,
    { accentFn: (u, v) => {
      const x = (u - 0.5) * 4
      const z = (v - 0.5) * 4
      return x * x + z * z < 2.2
    }, edge: 'hairline' },
  )
  return renderScene3D({ faces }, { yaw: 0.56, pitch: 0.48 })
}

// 22. Shaded Sombrero Bessel J0 Standing-Wave Surface
function besselDrumheadSurface(rings: number): Mark[] {
  const faces = parametricSurface3D(
    (u, v) => {
      const r = u * PI * rings
      const a = v * tau
      const y = (r < 1e-4 ? 1 : sin(r) / r) * 2.2
      return [u * 3 * cos(a), y, u * 3 * sin(a)]
    },
    16,
    24,
    { accentFn: (u) => u < 0.28, edge: 'hairline' },
  )
  return renderScene3D({ faces }, { yaw: 0.48, pitch: 0.46 })
}

// 23. Shaded Riemann Analytic Multi-Sheet Branch Surface
function riemannBranchSurface(sheets: number): Mark[] {
  const faces = parametricSurface3D(
    (u, v) => {
      const r = 0.25 + u * 2.2
      const a = v * tau * sheets
      return [r * cos(a), 0.7 * sqrt(r) * sin(a / sheets) + 0.35 * a, r * sin(a)]
    },
    8,
    sheets * 14,
    { accentFn: (u) => u > 0.8, edge: 'hairline' },
  )
  return renderScene3D({ faces }, { yaw: 0.54, pitch: 0.38 })
}

// 24. Shaded Stereographic Hopf Torus Cliffords Patch
function cliffordHopfTorus(lobes: number): Mark[] {
  const faces = parametricSurface3D(
    (u, v) => {
      const a = u * tau
      const b = v * tau
      const r = 2 + 0.85 * cos(b) + 0.25 * cos(lobes * a)
      return [r * cos(a), 0.85 * sin(b) + 0.25 * sin(lobes * a), r * sin(a)]
    },
    28,
    12,
    { accentFn: (u, v) => ((Math.floor(u * lobes * 2) + Math.floor(v * 4)) % 2 === 0 && v < 0.28), edge: 'hairline' },
  )
  return renderScene3D({ faces }, { yaw: 0.46, pitch: 0.48 })
}

// 25. Shaded Umbilic Bracelet Three-Fold Torus
function umbilicBraceletTorus(segs: number): Mark[] {
  const faces = parametricSurface3D(
    (u, v) => {
      const a = u * tau
      const b = v * tau
      const r = 3.2 + cos(a / 3 - 2 * b) + 2 * cos(a / 3 + b)
      return [r * cos(a), sin(a / 3 - 2 * b) + 2 * sin(a / 3 + b), r * sin(a)]
    },
    segs * 2,
    segs,
    { accentFn: (_, v) => abs(v - 0.5) < 0.14, edge: 'hairline' },
  )
  return renderScene3D({ faces }, { yaw: 0.48, pitch: 0.48 })
}

export const REAL_MATH3D_STUDIES: readonly Study[] = [
  math3dStudy('klein-bottle-figure8', 'Figure-8 Klein bottle shaded', ['topology', 'non-orientable'], ['Klein bottle', 'figure-8 immersion', 'non-orientable manifold'], 'Shaded 3D figure-8 immersion of the non-orientable one-sided Klein bottle with directional surface lighting.', 'Parametric figure-8 Klein surface rendered with Lambertian tone shading and painter-sorted facets.', ['Mesh resolution', 8, 12, 16], kleinBottleFigure8),
  math3dStudy('shaded-mobius-strip', 'Shaded Möbius ribbon band', ['topology', 'non-orientable'], ['Mobius band', 'half-twist ribbon', 'one-sided surface'], 'Directional-lit 3D parametric Möbius strip exhibiting a continuous half-twist and single accented boundary edge.', 'Ruled half-twist parametric ribbon shaded across N azimuthal subdivisions.', ['Ribbon segments', 10, 16, 22], shadedMobiusStrip),
  math3dStudy('bonnet-catenoid-helicoid', 'Catenoid–helicoid isometric morph', ['minimal-surfaces', 'topology'], ['catenoid helicoid', 'Bonnet deformation', 'isometric morph'], 'Bonnet continuous isometric bending transforming a minimal catenoid soap film seamlessly into a ruled helicoid.', 'Exact conjugate minimal-surface family parameterized by Bonnet angle θ ∈ [0, π/2].', ['Bonnet angle', 0, 3, 6], catenoidHelicoidMorph),
  math3dStudy('trefoil-tubular-knot', '3D tubular trefoil knot (2,3)', ['knots', 'topology'], ['trefoil knot', '3D knot tube', 'torus knot'], 'Shaded solid 3D Bishop-frame tube tied into the simplest nontrivial prime knot with three-fold rotational symmetry.', 'Parallel-transported variable-shaded tube swept along the (2,3) trefoil space curve.', ['Tube smoothness', 5, 8, 11], trefoilTubularKnot),
  math3dStudy('figure-eight-knot-3d', '3D figure-eight knot (4₁)', ['knots', 'topology'], ['figure-eight knot', 'Listing knot', 'hyperbolic knot'], 'Shaded 3D tubular realization of the amphichiral four-crossing hyperbolic figure-eight knot.', 'Bishop-frame shaded 3D tube swept around the trigonometric Lissajous figure-eight embedding.', ['Tube smoothness', 5, 8, 11], figureEightKnot3d),
  math3dStudy('cinquefoil-knot-3d', '3D cinquefoil torus knot (2,5)', ['knots', 'topology'], ['cinquefoil knot', 'Solomon seal knot', 'five-crossing knot'], 'Interlaced five-fold shaded 3D tubular torus knot weaving twice around the meridian and five times around the axis.', 'Bishop-frame shaded tube along the (2,5) torus knot curve.', ['Tube smoothness', 5, 7, 10], cinquefoilKnot3d),
  math3dStudy('dupin-cyclide-surface', 'Dupin cyclide ring surface', ['topology', 'conformal'], ['Dupin cyclide', 'Mobius torus', 'conformal ring'], 'Conformal Möbius inversion of a circular torus whose lines of curvature are all exact circles.', 'Exact rational trigonometric Dupin cyclide parameterization rendered with directional 3D shading.', ['Mesh resolution', 8, 11, 14], dupinCyclideSurface),
  math3dStudy('steiner-roman-surface', 'Steiner Roman cross-cap', ['topology', 'projective'], ['Roman surface', 'Steiner surface', 'RP2'], 'Self-intersecting three-fold symmetric immersion of the real projective plane with six pinch points.', 'Exact trigonometric Steiner Roman parameterization shaded with painter-sorted quads.', ['Mesh resolution', 8, 12, 16], steinerRomanSurface),
  math3dStudy('hyperboloid-one-sheet', 'Ruled hyperboloid of one sheet', ['quadrics', 'architecture'], ['one-sheet hyperboloid', 'doubly ruled', 'Shukhov surface'], 'Shaded 3D circular hyperboloid of revolution highlighting its contracted waist throat circle.', 'Parametric r = √(1+h²) surface rendered in perspective with Lambertian tonal shading.', ['Mesh resolution', 8, 11, 14], hyperboloidOneSheet),
  math3dStudy('hyperbolic-paraboloid-3d', 'Hyperbolic paraboloid saddle', ['quadrics', 'architecture'], ['saddle surface', 'hypar', 'negative curvature'], 'Classic doubly ruled negative-curvature saddle sheet z = x² − y² with accented principal parabola generators.', 'Shaded quad mesh of z = x² − y² with highlighted coordinate principal curves.', ['Grid divisions', 8, 12, 16], hyperbolicParaboloid3d),
  math3dStudy('gabriels-horn-trumpet', 'Gabriel’s horn finite-volume', ['calculus', 'revolution'], ['Torricelli trumpet', 'Gabriel horn', 'infinite area'], 'Shaded 3D trumpet of revolution y = 1/x famous for enclosing finite volume inside an infinite surface area.', 'Revolved reciprocal horn r = 1.4/x rendered with directional shading.', ['Mesh resolution', 8, 11, 14], gabrielsHornTrumpet),
  math3dStudy('breather-soliton-surface', 'Pseudospherical breather soliton', ['minimal-surfaces', 'waves'], ['breather surface', 'sine-Gordon', 'constant negative curvature'], 'Exact solution of the sine-Gordon soliton equation forming a periodic oscillating constant-negative-curvature pseudosphere.', 'Exact analytical breather parameterization rendered as a shaded 3D surface.', ['Mesh resolution', 8, 11, 14], breatherSolitonSurface),
  math3dStudy('kuen-constant-curvature', 'Kuen negative-curvature sheet', ['minimal-surfaces', 'curvature'], ['Kuen surface', 'Bianchi transform', 'negative curvature'], 'Sculptural self-intersecting constant-negative-curvature surface discovered by Theodor Kuen via Bianchi transformations.', 'Exact trigonometric-hyperbolic Kuen parameterization shaded in 3D perspective.', ['Mesh resolution', 8, 11, 14], kuenConstantCurvature),
  math3dStudy('bour-minimal-surface', 'Bour’s three-fold minimal sheet', ['minimal-surfaces', 'curvature'], ['Bour surface', 'Weierstrass minimal', 'three-fold saddle'], 'Self-intersecting algebraic minimal surface with three-fold dihedral symmetry arising from Weierstrass–Enneper integrals.', 'Exact polar polynomial minimal parameterization shaded across radial and angular steps.', ['Mesh resolution', 8, 11, 14], bourMinimalSurface),
  math3dStudy('catalan-minimal-surface', 'Catalan cycloid minimal wave', ['minimal-surfaces', 'curvature'], ['Catalan surface', 'cycloid minimal', 'periodic minimal'], 'Periodic zero-mean-curvature wave sheet containing an exact cycloid as its central geodesic spine.', 'Exact trigonometric-hyperbolic Catalan parameterization rendered with shaded quads.', ['Mesh resolution', 8, 11, 14], catalanMinimalSurface),
  math3dStudy('bohemian-dome-surface', 'Bohemian dome quartic shell', ['algebraic', 'curvature'], ['Bohemian dome', 'quartic surface', 'translation surface'], 'Translation surface swept by moving one circle parallel to itself around an orthogonal circle.', 'Exact parametric quartic translation dome rendered with painter-sorted Lambertian quads.', ['Mesh resolution', 8, 12, 16], bohemianDomeSurface),
  math3dStudy('oloid-developable-hull', 'Oloid developable rolling hull', ['convex-geometry', 'mechanics'], ['oloid', 'developable surface', 'wobble roller'], 'Convex hull of two perpendicular linked circles whose entire surface unrolls smoothly onto a flat plane as it tumbles.', 'Ruled developable convex-hull mesh interpolating tangent chords between orthogonal circles.', ['Ruled segments', 8, 12, 16], oloidDevelopableHull),
  math3dStudy('shaded-seashell-helix', 'Logarithmic Turritella seashell', ['helicoids', 'biomimetics'], ['Turritella shell', 'helicospiral', 'parametric shell'], 'Shaded 3D helicospiral gastropod shell expanding linearly along a coiled conical axis.', 'Parametric expanding helical tube rendered with directional 3D shading over N whorls.', ['Shell whorls', 2, 3, 4], shadedSeashellHelix),
  math3dStudy('gyroid-patch-3d', 'Shaded 3D Gyroid saddle patch', ['minimal-surfaces', 'metamaterials'], ['3D gyroid', 'saddle tile', 'periodic sheet'], 'Perspective-shaded 3D undulating saddle tile capturing the characteristic triply-periodic Gyroid curvature.', 'Shaded quad mesh of sin(x)cos(z) + 0.45 sin(2x)sin(2z) with principal axes highlighted.', ['Grid divisions', 8, 12, 16], gyroidPatch3d),
  math3dStudy('monkey-saddle-surface', 'Monkey saddle 3-valley sheet', ['algebraic', 'curvature'], ['monkey saddle', 'cubic saddle', 'three-fold dip'], 'Cubic saddle surface z = x³ − 3xy² offering three symmetric downward valleys around a single degenerate flat origin.', 'Shaded polar quad mesh of the harmonic cubic Re(z³).', ['Grid divisions', 8, 11, 14], monkeySaddleSurface),
  math3dStudy('hopfield-energy-landscape', 'Hopfield memory energy wells', ['optimization', 'machine-learning'], ['energy landscape', 'attractor basins', 'Hopfield network'], 'Multi-basin Lyapunov energy surface where local minima encode stable stored associative memory patterns.', 'Shaded 3D parabolic bowl indented by N Gaussian associative memory attractor wells.', ['Memory wells', 2, 4, 6], hopfieldEnergyLandscape),
  math3dStudy('bessel-drumhead-surface', 'Bessel sinc radial wave dome', ['waves', 'optics'], ['Airy dome', 'sinc wave', 'radial ripples'], 'Shaded 3D radially symmetric standing-wave surface sin(r)/r peaking sharply at the central constructive focus.', 'Polar quad mesh of the cardinal sine function across N concentric ripple periods.', ['Ripple rings', 2, 3, 5], besselDrumheadSurface),
  math3dStudy('riemann-branch-surface', 'Riemann multi-sheet branch cut', ['complex-analysis', 'topology'], ['Riemann surface', 'branch cut', 'analytic continuation'], 'Helically connected multi-sheeted Riemann covering surface making multi-valued complex roots single-valued.', 'Shaded N-sheeted helical analytic continuation surface climbing around the branch point.', ['Branch sheets', 2, 3, 4], riemannBranchSurface),
  math3dStudy('clifford-hopf-torus', 'Modulated Hopf fibration torus', ['topology', 'four-dimensional'], ['Hopf torus', 'Clifford torus', 'lobed torus'], 'Shaded 3D stereographically projected Hopf torus sculpted with N azimuthal harmonic fiber ripples.', 'Harmonic-modulated toroidal surface highlighted along fiber bands.', ['Harmonic lobes', 3, 5, 7], cliffordHopfTorus),
  math3dStudy('umbilic-bracelet-torus', 'Umbilic bracelet 3-fold torus', ['topology', 'knots'], ['umbilic torus', 'deltoid cross-section', 'one-edge torus'], 'Triangular deltoid cross-section twisting by one-third of a turn around a closed ring so all three edges merge into one.', 'Exact deltoid-section umbilic bracelet parameterization rendered with directional shading.', ['Mesh resolution', 8, 12, 16], umbilicBraceletTorus),
]
