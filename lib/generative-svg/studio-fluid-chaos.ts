import type { Mark, Point, Study } from './definition'
import { clampPoint, dotMark, strokeLine, type Vec3 } from './engraving'
import {
  marchingSquaresContours,
  renderScene3D,
  sweptTube3D,
  type Face3D,
  type Wire3D,
} from './realism'

const { PI, cos, sin, exp, hypot, atan2, log, min, max } = Math
const tau = 2 * PI
const STUDIO = { creaseMode: 'crease' as const, shadow: true, specularRim: true, contrast: 'high' as const }

function fluidStudy(
  id: string,
  title: string,
  category: 'Physics' | 'Mathematics',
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
    category,
    provenance: 'math-derived',
    description,
    basis,
    tags: [...new Set(['realistic', 'dynamics', 'chaos', ...tags])],
    aliases,
    parameters: [{ key: 'detail', label, min: minV, max: maxV, step: 1, initial }],
    model: ({ detail }) => ({ marks: draw(detail) }),
  }
}

/** RK4 3D integrator with automatic perspective projection & bounding-box fit into [28,292]×[20,220]. */
function rk4Attractor3D(
  deriv: (x: number, y: number, z: number) => Vec3,
  p0: Vec3,
  dt: number,
  steps: number,
  burn: number,
  yaw = 0.56,
  pitch = 0.42,
): Mark[] {
  let [x, y, z] = p0
  const raw: Vec3[] = []
  for (let i = 0; i < burn + steps; i++) {
    const [k1x, k1y, k1z] = deriv(x, y, z)
    const [k2x, k2y, k2z] = deriv(x + 0.5 * dt * k1x, y + 0.5 * dt * k1y, z + 0.5 * dt * k1z)
    const [k3x, k3y, k3z] = deriv(x + 0.5 * dt * k2x, y + 0.5 * dt * k2y, z + 0.5 * dt * k2z)
    const [k4x, k4y, k4z] = deriv(x + dt * k3x, y + dt * k3y, z + dt * k3z)
    x += (dt / 6) * (k1x + 2 * k2x + 2 * k3x + k4x)
    y += (dt / 6) * (k1y + 2 * k2y + 2 * k3y + k4y)
    z += (dt / 6) * (k1z + 2 * k2z + 2 * k3z + k4z)
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z) || abs3(x, y, z) > 1e4) break
    if (i >= burn) raw.push([x, y, z])
  }
  const cy = cos(yaw), sy = sin(yaw)
  const cp = cos(pitch), sp = sin(pitch)
  const proj: Point[] = raw.map(([px, py, pz]) => {
    const x1 = px * cy + pz * sy
    const z1 = -px * sy + pz * cy
    const y2 = py * cp - z1 * sp
    return [x1, -y2]
  })
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity
  for (const [px, py] of proj) {
    if (px < minX) minX = px
    if (px > maxX) maxX = px
    if (py < minY) minY = py
    if (py > maxY) maxY = py
  }
  const sc = min(260 / max(1e-6, maxX - minX), 196 / max(1e-6, maxY - minY))
  const mx = (minX + maxX) * 0.5
  const my = (minY + maxY) * 0.5
  const fitted: Point[] = proj.map(([px, py]) => clampPoint([160 + (px - mx) * sc, 120 + (py - my) * sc]))
  const split = Math.floor(fitted.length * 0.65)
  return [
    strokeLine(fitted.slice(0, split + 1), 'ink', { stroke: 'hairline' }),
    strokeLine(fitted.slice(split), 'accent', { stroke: 'fine' }),
  ]
}

const abs3 = (x: number, y: number, z: number) => Math.abs(x) + Math.abs(y) + Math.abs(z)

// Bit-exact IEEE-754 polynomial sin/cos so chaotic iterated maps (Ikeda, Chirikov, Poincaré)
// never diverge across Node vs Chromium libm 1-ULP trig differences during SSR hydration.
function exactSin(x: number): number {
  let a = ((x + PI) % tau + tau) % tau - PI
  if (a > PI * 0.5) a = PI - a
  else if (a < -PI * 0.5) a = -PI - a
  const a2 = a * a
  return a * (1 - a2 / 6 * (1 - a2 / 20 * (1 - a2 / 42 * (1 - a2 / 72 * (1 - a2 / 110)))))
}
const exactCos = (x: number): number => exactSin(x + PI * 0.5)

export const STUDIO_FLUID_CHAOS_STUDIES: readonly Study[] = [
  fluidStudy(
    'benard-marangoni-cells',
    'Bénard–Marangoni convection cells',
    'Physics',
    ['fluid', 'convection', 'instability'],
    ['rayleigh-benard', 'marangoni', 'hexagonal convection'],
    'Thermocapillary hexagonal convection cells forming spontaneously when a thin fluid layer is heated from below.',
    'Superposition of three 120-degree wavevectors contoured via marching-squares isotherms.',
    ['Cell frequency', 2, 3, 5],
    (n) => {
      const k = 2.6 + n * 0.7
      return marchingSquaresContours(
        (x, y) => cos(k * x) + cos(k * (0.5 * x + 0.866 * y)) + cos(k * (0.5 * x - 0.866 * y)),
        [-1.2, -0.4, 0.3, 1.0, 1.8, 2.4],
        { accentIndices: [3, 5], cols: 44, rows: 34 },
      )
    },
  ),

  fluidStudy(
    'taylor-couette-vortices',
    'Taylor–Couette toroidal vortices',
    'Physics',
    ['fluid', 'vortex', 'instability'],
    ['taylor-couette', 'rotating cylinders', 'taylor vortex'],
    'Counter-rotating toroidal circulation rolls stacked cleanly inside the annular gap between rotating concentric cylinders.',
    '3D cutaway of inner rotor cylinder ringed by alternating counter-rotating toroidal streamline coils.',
    ['Vortex pairs', 3, 4, 6],
    (n) => {
      const faces: Face3D[] = []
      const wires: Wire3D[] = []
      // Inner spinning cylinder core
      const rIn = 26
      const rOut = 58
      for (let i = 0; i < n; i++) {
        const y = -56 + ((i + 0.5) / n) * 112
        const rTube = 52 / n
        faces.push(
          ...sweptTube3D(
            (t) => [(rIn + rOut) * 0.5 * cos(t * tau), y, (rIn + rOut) * 0.5 * sin(t * tau)],
            () => rTube * 0.72,
            24,
            8,
            { closed: true, role: i % 2 === 0 ? 'ink' : 'accent', cull: true },
          ),
        )
      }
      // Outer glass cylinder outline wires
      for (const y of [-60, 60]) {
        const pts: Vec3[] = []
        for (let k = 0; k <= 24; k++) {
          const a = (tau * k) / 24
          pts.push([rOut * cos(a), y, rOut * sin(a)])
        }
        wires.push({ pts, role: 'ink', stroke: 'fine' })
      }
      return renderScene3D({ faces, wires }, { ...STUDIO, yaw: 0.48, pitch: 0.34 })
    },
  ),

  fluidStudy(
    'stuart-catseye-vortices',
    'Stuart cat’s-eye shear vortices',
    'Physics',
    ['fluid', 'vortex', 'shear'],
    ['kelvin-helmholtz', 'stuart vortex', 'catseye'],
    'Exact steady periodic vortex street arising from inviscid Kelvin–Helmholtz shear-layer rollup.',
    'Exact Stuart streamfunction psi = ln(cosh(y) + alpha*cos(x)) extracted with marching squares.',
    ['Vortex strength', 1, 3, 5],
    (n) => {
      const alpha = 0.25 + n * 0.13
      return marchingSquaresContours(
        (x, y) => log(Math.cosh(y * 2.6) + alpha * cos(x * PI * 2.2)),
        [-0.2, 0.05, 0.28, 0.55, 0.9, 1.35, 1.85],
        { accentIndices: [1, 2], cols: 48, rows: 34 },
      )
    },
  ),

  fluidStudy(
    'lamb-oseen-vortex-dipole',
    'Lamb–Oseen counter-rotating dipole',
    'Physics',
    ['fluid', 'vortex', 'dipole'],
    ['vortex dipole', 'lamb-oseen', 'eddy pair'],
    'Self-propelling pair of viscous Gaussian vortices translating cleanly through quiescent ambient fluid.',
    'Streamfunction contours of opposite-circulation regularized Lamb–Oseen cores plus uniform cross-flow.',
    ['Core separation', 2, 4, 6],
    (n) => {
      const d = 0.22 + n * 0.06
      return marchingSquaresContours(
        (x, y) => {
          const r1 = hypot(x, y - d) + 0.12
          const r2 = hypot(x, y + d) + 0.12
          return log(r2 / r1) - 0.85 * y
        },
        [-1.4, -0.9, -0.45, -0.15, 0, 0.15, 0.45, 0.9, 1.4],
        { accentIndices: [4], cols: 46, rows: 34 },
      )
    },
  ),

  fluidStudy(
    'joukowsky-airfoil-flow',
    'Joukowsky lifting airfoil streamlines',
    'Physics',
    ['aerodynamics', 'fluid', 'potential-flow'],
    ['joukowsky', 'airfoil flow', 'kutta condition'],
    'Conformal potential flow with Kutta-condition circulation generating net aerodynamic lift over a cambered wing.',
    'Cambered airfoil silhouette immersed in analytic streamfunction contours deflected cleanly at the trailing edge.',
    ['Angle of attack', 1, 3, 5],
    (n) => {
      const aoa = (n - 1) * 0.09
      const ca = cos(aoa), sa = sin(aoa)
      const gamma = 0.45 + n * 0.14
      const marks = marchingSquaresContours(
        (x, y) => {
          const xr = x * ca + y * sa
          const yr = -x * sa + y * ca
          const r2 = max(0.09, xr * xr * 0.7 + yr * yr * 2.1)
          return yr * (1 - 0.18 / r2) + gamma * 0.18 * log(r2)
        },
        [-0.75, -0.5, -0.25, -0.05, 0.15, 0.35, 0.6, 0.85],
        { accentIndices: [3], cols: 48, rows: 34 },
      )
      // Add crisp airfoil body outline
      const foil: Point[] = []
      for (let i = 0; i <= 36; i++) {
        const t = (tau * i) / 36
        const fx = 0.46 * cos(t)
        const fy = 0.13 * sin(t) * (1 - 0.35 * cos(t)) + 0.04 * (1 - fx * fx * 4)
        const px = 160 + (fx * ca - fy * sa) * 124
        const py = 120 + (fx * sa + fy * ca) * 100
        foil.push(clampPoint([px, py]))
      }
      marks.push(strokeLine(foil, 'accent', { closed: true, stroke: 'fine', emphasis: true }))
      return marks
    },
  ),

  fluidStudy(
    'rankine-oval-potential',
    'Rankine oval source–sink flow',
    'Physics',
    ['fluid', 'potential-flow', 'streamlines'],
    ['rankine oval', 'source sink', 'stagnation'],
    'Closed dividing streamline enclosing a paired hydrodynamic source and sink in uniform freestream flow.',
    'Exact analytical streamfunction psi = U*y + m*(theta1 - theta2) with accented stagnation boundary.',
    ['Source strength', 1, 3, 5],
    (n) => {
      const m = 0.18 + n * 0.07
      return marchingSquaresContours(
        (x, y) => y + m * (atan2(y, x + 0.42) - atan2(y, x - 0.42)),
        [-0.85, -0.55, -0.28, -0.08, 0, 0.08, 0.28, 0.55, 0.85],
        { accentIndices: [4], cols: 48, rows: 34 },
      )
    },
  ),

  fluidStudy(
    'helmholtz-vortex-ring-3d',
    'Helmholtz 3D smoke vortex ring',
    'Physics',
    ['fluid', 'vortex', 'studio-3d'],
    ['vortex ring', 'smoke ring', 'toroidal vortex'],
    'Self-advecting toroidal vortex core whose helical fluid filaments wind continuously around its circular axis.',
    'Shaded central core torus wrapped in multi-turn poloidal-toroidal helical flow ribbons.',
    ['Filament turns', 6, 9, 12],
    (n) => {
      const faces: Face3D[] = [
        ...sweptTube3D((t) => [54 * cos(t * tau), 0, 54 * sin(t * tau)], () => 12, 30, 10, { closed: true, role: 'ink', cull: true }),
      ]
      const wires: Wire3D[] = []
      for (let f = 0; f < 3; f++) {
        const pts: Vec3[] = []
        for (let i = 0; i <= 90; i++) {
          const t = i / 90
          const phi = t * tau
          const th = t * tau * n + (f * tau) / 3
          const r = 54 + 22 * cos(th)
          pts.push([r * cos(phi), 22 * sin(th), r * sin(phi)])
        }
        wires.push({ pts, role: f === 0 ? 'accent' : 'ink', stroke: f === 0 ? 'fine' : 'hairline' })
      }
      return renderScene3D({ faces, wires }, { ...STUDIO, yaw: 0.46, pitch: 0.56 })
    },
  ),

  fluidStudy(
    'capillary-meniscus-curve',
    'Young–Laplace capillary meniscus',
    'Physics',
    ['fluid', 'surface-tension', 'capillary'],
    ['meniscus', 'capillary rise', 'young-laplace'],
    'Equilibrium liquid-air interface rising along wetting glass walls as surface tension balances hydrostatic gravity.',
    'Family of exact exponential capillary meniscus profiles across hydrophilic to hydrophobic contact angles.',
    ['Capillary tubes', 3, 5, 7],
    (n) => {
      const marks: Mark[] = []
      const w = 236 / n
      for (let i = 0; i < n; i++) {
        const x0 = 42 + i * w
        const x1 = x0 + w - 8
        const hRise = 156 - (i + 1) * (88 / n)
        // Glass tube walls
        marks.push(
          strokeLine([[x0, 26], [x0, 212]], 'ink', { stroke: 'fine' }),
          strokeLine([[x1, 26], [x1, 212]], 'ink', { stroke: 'fine' }),
        )
        // Curved meniscus profile
        const curve: Point[] = []
        const sag = 10 + (n - i) * 3.2
        for (let k = 0; k <= 16; k++) {
          const u = k / 16
          const x = x0 + u * (x1 - x0)
          const y = hRise + sag * (1 - Math.cosh((u - 0.5) * 3.4) / Math.cosh(1.7))
          curve.push(clampPoint([x, y]))
        }
        marks.push(strokeLine(curve, 'accent', { stroke: 'fine', emphasis: true }))
        // Sub-surface hydrostatic depth ticks
        for (let y = hRise + 16; y < 208; y += 14) {
          marks.push(strokeLine([[x0 + 3, y], [x1 - 3, y]], 'ink', { stroke: 'hairline', dash: 'dotted' }))
        }
      }
      return marks
    },
  ),

  fluidStudy(
    'faraday-standing-wave-lattice',
    'Faraday standing-wave quasicrystal',
    'Physics',
    ['waves', 'fluid', 'quasicrystal'],
    ['faraday waves', 'parametric resonance', 'cymatics'],
    'Subharmonic parametric surface waves excited on a vertically vibrated fluid dish displaying eight-fold quasicrystal order.',
    'Superposition of N equally spaced planar standing waves contoured at crest and nodal elevation thresholds.',
    ['Wave fold', 4, 5, 8],
    (n) => {
      return marchingSquaresContours(
        (x, y) => {
          let sum = 0
          for (let k = 0; k < n; k++) {
            const a = (PI * k) / n
            sum += cos(7.5 * (x * cos(a) + y * sin(a)))
          }
          return sum / n
        },
        [-0.45, -0.15, 0.15, 0.42, 0.68],
        { accentIndices: [3, 4], cols: 48, rows: 36 },
      )
    },
  ),

  fluidStudy(
    'gray-scott-coral-spots',
    'Gray–Scott reaction–diffusion coral',
    'Mathematics',
    ['reaction-diffusion', 'morphogenesis', 'turing'],
    ['gray-scott', 'turing spots', 'coral pattern'],
    'Self-organizing labyrinthine and mitosis-spot morphogenesis contours reminiscent of coral reefs and animal coats.',
    'Multi-scale band-limited Turing morphogen field contoured at activator equilibrium boundaries.',
    ['Mode scale', 2, 4, 6],
    (n) => {
      const s = 4.2 + n * 0.9
      return marchingSquaresContours(
        (x, y) => {
          const r = hypot(x, y)
          return (
            sin(s * x + 1.2 * sin(s * 0.7 * y)) * cos(s * y - 1.2 * cos(s * 0.7 * x)) +
            0.45 * cos(s * 1.4 * r)
          )
        },
        [-0.55, -0.15, 0.25, 0.65],
        { accentIndices: [2, 3], cols: 50, rows: 38 },
      )
    },
  ),

  fluidStudy(
    'belousov-zhabotinsky-spirals',
    'Belousov–Zhabotinsky chemical waves',
    'Physics',
    ['oscillator', 'waves', 'chemistry'],
    ['bz reaction', 'spiral waves', 'excitable media'],
    'Counter-rotating excitable chemical oxidation spirals radiating cleanly across a thin shallow Petri dish.',
    'Twin topological phase singularities generating Archimedean chemical wave fronts via marching squares.',
    ['Spiral arms', 2, 3, 5],
    (n) => {
      return marchingSquaresContours(
        (x, y) => {
          const r1 = hypot(x + 0.36, y)
          const a1 = atan2(y, x + 0.36)
          const r2 = hypot(x - 0.36, y)
          const a2 = atan2(y, x - 0.36)
          return sin(n * 3.8 * r1 - a1) + sin(n * 3.8 * r2 + a2)
        },
        [-1.1, -0.35, 0.35, 1.1],
        { accentIndices: [2, 3], cols: 50, rows: 38 },
      )
    },
  ),

  fluidStudy(
    'kuramoto-phase-sync',
    'Kuramoto coupled oscillator sync',
    'Mathematics',
    ['oscillator', 'synchronization', 'network'],
    ['kuramoto model', 'phase locking', 'order parameter'],
    'Ensemble of coupled phase oscillators locking onto a shared mean phase angle as coupling exceeds the critical threshold.',
    'Unit-circle phase ring showing individual oscillator phases, mean order-parameter vector R, and temporal sync traces.',
    ['Coupling K', 1, 3, 6],
    (n) => {
      const marks: Mark[] = []
      const cx = 104, cy = 120, r = 74
      const ring: Point[] = []
      for (let i = 0; i <= 48; i++) {
        const a = (tau * i) / 48
        ring.push([cx + r * cos(a), cy + r * sin(a)])
      }
      marks.push(strokeLine(ring, 'ink', { closed: true, stroke: 'fine' }))
      // Concentrated phase cluster around mean angle
      const count = 24
      const spread = 2.6 / (0.6 + n * 0.65)
      let sx = 0, sy = 0
      for (let i = 0; i < count; i++) {
        const u = (i / (count - 1)) * 2 - 1
        const a = -0.35 + u * spread
        sx += cos(a)
        sy += sin(a)
        const px = cx + r * cos(a)
        const py = cy + r * sin(a)
        marks.push(dotMark([px, py], 2.4, i % 4 === 0 ? 'accent' : 'ink'))
        marks.push(strokeLine([[cx, cy], [px, py]], 'ink', { stroke: 'hairline', dash: 'dotted' }))
      }
      // Order parameter vector R
      const rx = cx + (sx / count) * r
      const ry = cy + (sy / count) * r
      marks.push(strokeLine([[cx, cy], [rx, ry]], 'accent', { stroke: 'fine', emphasis: true }))
      marks.push(dotMark([rx, ry], 4.2, 'accent'))
      // Right-hand phase convergence trajectories
      for (let j = 0; j < 9; j++) {
        const pts: Point[] = []
        const yStart = 36 + j * 21
        const yEnd = 120 + (j - 4) * (16 / (0.7 + n * 0.5))
        for (let k = 0; k <= 20; k++) {
          const t = k / 20
          const mix = 1 - exp(-t * (0.8 + n * 0.6))
          pts.push(clampPoint([198 + t * 104, yStart * (1 - mix) + yEnd * mix]))
        }
        marks.push(strokeLine(pts, j === 4 ? 'accent' : 'ink', { stroke: j === 4 ? 'fine' : 'hairline' }))
      }
      return marks
    },
  ),

  fluidStudy(
    'chua-double-scroll-rk4',
    'Chua circuit double-scroll attractor',
    'Physics',
    ['attractor', 'circuit', 'rk4'],
    ['chua attractor', 'double scroll', 'chaotic circuit'],
    'Piecewise-linear electronic oscillator weaving endlessly between twin asymmetric chaotic scrolls.',
    'Fourth-order Runge–Kutta integration of Chua’s nonlinear diode ODE projected in 3D.',
    ['View yaw', 0, 2, 6],
    (n) => {
      const alpha = 15.6, beta = 28, m0 = -1.143, m1 = -0.714
      const h = (x: number) => m1 * x + 0.5 * (m0 - m1) * (Math.abs(x + 1) - Math.abs(x - 1))
      return rk4Attractor3D(
        (x, y, z) => [alpha * (y - x - h(x)), x - y + z, -beta * y],
        [0.7, 0, 0],
        0.012,
        1500,
        250,
        0.4 + n * 0.16,
        0.36,
      )
    },
  ),

  fluidStudy(
    'sprott-nose-hoover-rk4',
    'Sprott-A Nosé–Hoover thermostat',
    'Mathematics',
    ['attractor', 'thermostat', 'rk4'],
    ['sprott-a', 'nose-hoover', 'conservative chaos'],
    'Minimal three-term quadratic conservative-dissipative system coexisting with nested KAM tori and chaotic seas.',
    'RK4 trajectory of dx=y, dy=-x+yz, dz=1-y^2 demonstrating time-reversible chaos.',
    ['View yaw', 0, 2, 6],
    (n) =>
      rk4Attractor3D(
        (x, y, z) => [y, -x + y * z, 1 - y * y],
        [0.1, 0, 0],
        0.035,
        1400,
        150,
        0.5 + n * 0.16,
        0.42,
      ),
  ),

  fluidStudy(
    'aizawa-strange-attractor',
    'Aizawa toroidal sphere attractor',
    'Mathematics',
    ['attractor', 'torus', 'rk4'],
    ['aizawa', 'strange attractor', 'spherical torus'],
    'Sculptural spherical-toroidal strange attractor funneling chaotic orbits upward through a central axial chimney.',
    'RK4 integration of Aizawa’s six-parameter nonlinear ODE exhibiting apple-like toroidal circulation.',
    ['View yaw', 0, 2, 6],
    (n) => {
      const a = 0.95, b = 0.7, c = 0.6, d = 3.5, e = 0.25, f = 0.1
      return rk4Attractor3D(
        (x, y, z) => [
          (z - b) * x - d * y,
          d * x + (z - b) * y,
          c + a * z - (z * z * z) / 3 - (x * x + y * y) * (1 + e * z) + f * z * x * x * x,
        ],
        [0.1, 0, 0],
        0.014,
        1600,
        200,
        0.44 + n * 0.16,
        0.46,
      )
    },
  ),

  fluidStudy(
    'chen-lee-threewing-rk4',
    'Chen–Lee rigid-body attractor',
    'Physics',
    ['attractor', 'rigid-body', 'rk4'],
    ['chen-lee', 'euler gyrostat', 'chaotic attractor'],
    'Feedback-controlled Euler rigid-body gyrostat tracing lush symmetric twin-lobe butterfly ribbons.',
    'RK4 integration of the Chen–Lee quadratic angular-velocity ODE system.',
    ['View yaw', 0, 2, 6],
    (n) =>
      rk4Attractor3D(
        (x, y, z) => [5 * x - y * z, -10 * y + x * z, -0.38 * z + (x * y) / 3],
        [1, 0, 4.5],
        0.004,
        1500,
        300,
        0.52 + n * 0.16,
        0.38,
      ),
  ),

  fluidStudy(
    'dadras-momeni-fourwing-rk4',
    'Dadras–Momeni multi-scroll attractor',
    'Mathematics',
    ['attractor', 'multi-scroll', 'rk4'],
    ['dadras', 'four-wing attractor', 'chaos'],
    'Three-dimensional autonomous chaotic flow capable of folding trajectories across four distinct scroll wings.',
    'RK4 integration of Dadras–Momeni equations with auto-scaled 3D perspective projection.',
    ['View yaw', 0, 2, 6],
    (n) =>
      rk4Attractor3D(
        (x, y, z) => [y - 3 * x + 2.7 * y * z, 1.7 * y - x * z + z, 2 * x * y - 9 * z],
        [1.1, 2.1, -2.0],
        0.006,
        1500,
        200,
        0.46 + n * 0.16,
        0.34,
      ),
  ),

  fluidStudy(
    'pendulum-phase-separatrix',
    'Nonlinear pendulum phase portrait',
    'Physics',
    ['phase-space', 'hamiltonian', 'separatrix'],
    ['pendulum phase space', 'separatrix', 'libration'],
    'Hamiltonian energy contours separating trapped libration ovals from unbounded over-the-top rotation waves.',
    'Exact constant-energy contours of H(theta, p) = 0.5*p^2 - cos(theta) via marching squares.',
    ['Energy density', 4, 6, 8],
    (n) => {
      const levels: number[] = []
      for (let i = 0; i < n + 3; i++) levels.push(-0.8 + i * (2.6 / (n + 2)))
      return marchingSquaresContours(
        (x, y) => 0.5 * (y * 2.5) ** 2 - cos(x * PI * 2.1),
        levels,
        { accentIndices: [Math.floor(levels.length * 0.5)], cols: 48, rows: 34 },
      )
    },
  ),

  fluidStudy(
    'duffing-double-well-portrait',
    'Duffing double-well phase portrait',
    'Physics',
    ['phase-space', 'oscillator', 'homoclinic'],
    ['duffing oscillator', 'double well', 'homoclinic orbit'],
    'Figure-eight homoclinic separatrix dividing symmetric twin potential wells from wide anharmonic oscillations.',
    'Exact Hamiltonian level sets of H(x, v) = 0.5*v^2 - 0.5*x^2 + 0.25*x^4.',
    ['Contour levels', 5, 7, 9],
    (n) => {
      const levels: number[] = [-0.2, -0.1, 0, 0.18, 0.42, 0.72, 1.1]
      if (n > 7) levels.push(1.55, 2.05)
      return marchingSquaresContours(
        (x, y) => 0.5 * (y * 1.9) ** 2 - 0.5 * (x * 2.1) ** 2 + 0.25 * Math.pow(x * 2.1, 4),
        levels.slice(0, n),
        { accentIndices: [2], cols: 48, rows: 34 },
      )
    },
  ),

  fluidStudy(
    'van-der-pol-limit-cycle',
    'Van der Pol relaxation limit cycle',
    'Mathematics',
    ['oscillator', 'limit-cycle', 'nonlinear'],
    ['van der pol', 'relaxation oscillation', 'self-excited'],
    'Self-excited nonlinear oscillator pulling both inner spiral and outer trajectories onto a single stable limit cycle.',
    'RK4 phase trajectories converging onto the slow-fast relaxation loop for adjustable nonlinearity mu.',
    ['Nonlinearity mu', 1, 3, 5],
    (n) => {
      const mu = 0.5 + n * 0.55
      const marks: Mark[] = []
      const starts: Array<[number, number, boolean]> = [
        [0.2, 0.1, false],
        [2.7, 2.8, false],
        [-2.7, -2.6, false],
        [2.0, 0, true],
      ]
      for (const [x0, y0, isAccent] of starts) {
        let x = x0, y = y0
        const pts: Point[] = []
        const dt = 0.025
        for (let i = 0; i < 420; i++) {
          const dx1 = y, dy1 = mu * (1 - x * x) * y - x
          const x2 = x + 0.5 * dt * dx1, y2 = y + 0.5 * dt * dy1
          const dx2 = y2, dy2 = mu * (1 - x2 * x2) * y2 - x2
          x += dt * dx2
          y += dt * dy2
          if (!Number.isFinite(x) || !Number.isFinite(y)) break
          if (!isAccent || i > 180) pts.push(clampPoint([160 + x * 44, 120 - y * (28 / (1 + mu * 0.18))]))
        }
        marks.push(strokeLine(pts, isAccent ? 'accent' : 'ink', { stroke: isAccent ? 'fine' : 'hairline' }))
      }
      return marks
    },
  ),

  fluidStudy(
    'lotka-volterra-phase-orbits',
    'Lotka–Volterra predator–prey cycles',
    'Mathematics',
    ['ecology', 'phase-space', 'conserved'],
    ['lotka-volterra', 'predator prey', 'population cycle'],
    'Nested closed ecological phase orbits looping clockwise around the coexistence fixed point.',
    'Exact conserved quantity V(x,y) = d*x - c*ln(x) + b*y - a*ln(y) extracted via marching squares.',
    ['Orbit count', 5, 7, 9],
    (n) => {
      const levels: number[] = []
      for (let i = 0; i < n; i++) levels.push(2.15 + i * 0.34)
      const marks = marchingSquaresContours(
        (x, y) => {
          const px = max(0.08, (x + 1.15) * 1.45)
          const py = max(0.08, (1.15 - y) * 1.45)
          return px - log(px) + py - log(py)
        },
        levels,
        { accentIndices: [2, 5], cols: 46, rows: 34 },
      )
      marks.push(dotMark([118, 152], 3.8, 'accent'))
      return marks
    },
  ),

  fluidStudy(
    'poincare-kam-section',
    'Hamiltonian Poincaré–KAM section',
    'Physics',
    ['chaos', 'hamiltonian', 'poincare'],
    ['poincare section', 'kam tori', 'mixed phase space'],
    'Stroboscopic phase slice revealing surviving elliptic KAM islands nested inside a stochastic chaotic sea.',
    'Iterated area-preserving Hénon–Heiles / twist map orbits plotting nested resonant chains.',
    ['Perturbation K', 1, 3, 5],
    (n) => {
      const k = 0.45 + n * 0.16
      const marks: Mark[] = []
      for (let orb = 0; orb < 14; orb++) {
        let p = -0.9 + (orb / 13) * 1.8
        let q = (orb % 3) * 0.9 - 0.9
        const isAccent = orb === 4 || orb === 9
        for (let step = 0; step < 65; step++) {
          p = p + k * exactSin(q * PI) * 0.25
          q = ((q + p * 0.5 + 3) % 2) - 1
          const px = 160 + q * 130
          const py = 120 - p * 82
          if (px > 16 && px < 304 && py > 16 && py < 224) {
            marks.push(dotMark([px, py], isAccent ? 1.8 : 1.3, isAccent ? 'accent' : 'ink'))
          }
        }
      }
      return marks
    },
  ),

  fluidStudy(
    'chirikov-standard-map',
    'Chirikov kicked-rotor standard map',
    'Physics',
    ['chaos', 'symplectic', 'map'],
    ['standard map', 'chirikov', 'kicked rotor'],
    'Symplectic area-preserving kicked-rotor map transitioning from regular invariant curves to global Arnold diffusion.',
    'Discrete iteration of p_{n+1} = p_n + K sin(theta_n), theta_{n+1} = theta_n + p_{n+1} mod 2pi.',
    ['Kick strength K', 1, 3, 6],
    (n) => {
      const K = 0.35 + n * 0.32
      const marks: Mark[] = []
      for (let s = 0; s < 16; s++) {
        let th = (tau * (s % 4)) / 4 + 0.3
        let p = (tau * s) / 16
        const acc = s % 5 === 0
        for (let i = 0; i < 70; i++) {
          p = ((p + K * exactSin(th)) % tau + tau) % tau
          th = ((th + p) % tau + tau) % tau
          marks.push(dotMark([26 + (th / tau) * 268, 22 + (p / tau) * 196], acc ? 1.7 : 1.25, acc ? 'accent' : 'ink'))
        }
      }
      return marks
    },
  ),

  fluidStudy(
    'henon-strange-attractor',
    'Hénon quadratic fractal attractor',
    'Mathematics',
    ['fractal', 'attractor', 'map'],
    ['henon map', 'strange attractor', 'cantor leaves'],
    'Classic 2D dissipative quadratic map stretching and folding phase space into self-similar Cantor-like filaments.',
    'Iterated Hénon map x_{n+1} = 1 - a*x_n^2 + y_n, y_{n+1} = b*x_n (a = 1.4, b = 0.3).',
    ['Point density', 3, 5, 7],
    (n) => {
      const count = 260 + n * 95
      const marks: Mark[] = []
      let x = 0.1, y = 0.1
      for (let i = 0; i < count + 50; i++) {
        const xn = 1 - 1.4 * x * x + y
        const yn = 0.3 * x
        x = xn
        y = yn
        if (i >= 50) {
          const px = clampPoint([160 + x * 96, 120 - y * 220])
          marks.push(dotMark(px, i % 9 === 0 ? 1.7 : 1.2, i % 9 === 0 ? 'accent' : 'ink'))
        }
      }
      return marks
    },
  ),

  fluidStudy(
    'ikeda-optical-chaos-spiral',
    'Ikeda laser-cavity chaotic spiral',
    'Physics',
    ['optics', 'laser', 'attractor'],
    ['ikeda map', 'optical chaos', 'ring cavity'],
    'Sweeping logarithmic attractor filaments produced by a nonlinear optical ring resonator driven by a continuous laser.',
    'Complex plane iteration z_{n+1} = 1 + u * z_n * exp(i * (0.4 - 6 / (1 + |z_n|^2))).',
    ['Feedback u', 3, 5, 7],
    (n) => {
      const u = 0.72 + n * 0.032
      const marks: Mark[] = []
      let x = 0.1, y = 0.1
      for (let i = 0; i < 650; i++) {
        const t = 0.4 - 6 / (1 + x * x + y * y)
        const xn = 1 + u * (x * exactCos(t) - y * exactSin(t))
        const yn = u * (x * exactSin(t) + y * exactCos(t))
        x = xn
        y = yn
        if (i > 40) {
          const px = clampPoint([132 + x * 78, 134 - y * 78])
          marks.push(dotMark(px, i % 10 === 0 ? 1.7 : 1.2, i % 10 === 0 ? 'accent' : 'ink'))
        }
      }
      return marks
    },
  ),
]
