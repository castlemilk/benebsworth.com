import type { Mark, Point, Study } from './definition'
import { clampPoint, dotMark, polyFill, strokeLine, type Vec3 } from './engraving'
import {
  cylinder3D,
  marchingSquaresContours,
  parametricSurface3D,
  renderScene3D,
  revolvedSolid3D,
  sphere3D,
  sweptTube3D,
  type Face3D,
  type Wire3D,
} from './realism'

const { PI, cos, sin, exp, sqrt, hypot, log, max } = Math
const tau = 2 * PI
const STUDIO = { creaseMode: 'crease' as const, shadow: true, specularRim: true, contrast: 'high' as const }

function cosmosStudy(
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
    category: 'Physics',
    provenance: 'illustrative',
    description,
    basis,
    tags: [...new Set(['realistic', 'studio-3d', 'astrophysics', 'scifi', 'cosmos', ...tags])],
    aliases,
    parameters: [{ key: 'detail', label, min: minV, max: maxV, step: 1, initial }],
    model: ({ detail }) => ({ marks: draw(detail) }),
  }
}

export const STUDIO_COSMOS2_STUDIES: readonly Study[] = [
  cosmosStudy(
    'binary-bh-inspiral-chirp',
    'Binary black-hole inspiral metric',
    ['black-hole', 'gravitational-waves', 'relativity'],
    ['binary black hole', 'inspiral', 'ligo merger'],
    'Co-orbiting black-hole binary carving twin spacetime funnels while radiating quadrupole spiral gravitational waves.',
    '3D warped spatial metric sheet plus dual event horizons and outward-propagating spiral strain crests.',
    ['Wave phase', 0, 2, 6],
    (n) => {
      const ph = n * 0.5
      const faces = parametricSurface3D(
        (u, v) => {
          const x = (u - 0.5) * 144
          const z = (v - 0.5) * 144
          const r1 = hypot(x - 18, z) + 8
          const r2 = hypot(x + 18, z) + 8
          const r = hypot(x, z) + 12
          const a = Math.atan2(z, x)
          const wave = 4.5 * sin(0.14 * r - 2 * a + ph) * (1 - exp(-r * 0.03))
          const well = -260 / r1 - 260 / r2
          return [x, well + wave + 20, z]
        },
        20,
        20,
        { role: 'ink', accentFn: (u, v) => (Math.round(u * 20) + Math.round(v * 20)) % 12 === 0 },
      )
      faces.push(...sphere3D([-18, -8, 0], 11, 11, 11, 10, 6, { role: 'accent', cull: true }))
      faces.push(...sphere3D([18, -8, 0], 11, 11, 11, 10, 6, { role: 'accent', cull: true }))
      return renderScene3D({ faces }, { ...STUDIO, yaw: 0.52, pitch: 0.52 })
    },
  ),

  cosmosStudy(
    'shapiro-time-delay-well',
    'Shapiro relativistic time-delay well',
    ['relativity', 'spacetime', 'optics'],
    ['shapiro delay', 'gravitational lensing', 'light bending'],
    'Grazing radar wavefront deflected and delayed as it traverses the deep Schwarzschild gravitational potential of a star.',
    'Paraboloid Flamm gravity funnel with bent geodesic photon ray grazing the central solar sphere.',
    ['Impact offset', 1, 3, 5],
    (n) => {
      const b = 18 + n * 7
      const faces = parametricSurface3D(
        (u, v) => {
          const x = (u - 0.5) * 148
          const z = (v - 0.5) * 124
          const r = hypot(x, z) + 12
          return [x, -380 / r + 18, z]
        },
        18,
        16,
        { role: 'ink' },
      )
      faces.push(...sphere3D([0, 6, 0], 13, 13, 13, 10, 8, { role: 'accent', cull: true }))
      const ray: Vec3[] = []
      for (let i = 0; i <= 28; i++) {
        const x = -72 + (i / 28) * 144
        const bend = -12 * exp(-(x * x) / 1400)
        const z = b + bend
        const r = hypot(x, z) + 12
        ray.push([x, -380 / r + 20, z])
      }
      return renderScene3D({ faces, wires: [{ pts: ray, role: 'accent', stroke: 'fine', emphasis: true }] }, { ...STUDIO, yaw: 0.44, pitch: 0.48 })
    },
  ),

  cosmosStudy(
    'kerr-newman-ergosphere',
    'Kerr–Newman spinning ergosphere',
    ['black-hole', 'relativity', 'ergosphere'],
    ['kerr black hole', 'ergosphere', 'frame dragging'],
    'Oblate frame-dragging ergosphere bulging around a rapidly spinning event horizon where no observer can remain static.',
    'Cutaway outer oblate ergosurface enclosing the inner spherical horizon and spiralling Penrose trajectories.',
    ['Spin a/M', 2, 4, 6],
    (n) => {
      const oblate = 1.15 + n * 0.1
      const faces: Face3D[] = [
        ...sphere3D([0, 0, 0], 26, 26, 26, 12, 8, { role: 'accent', cull: true }),
        ...revolvedSolid3D(
          Array.from({ length: 13 }, (_, i) => {
            const a = -PI / 2 + (i / 12) * PI
            return [26 * (1 + (oblate - 1) * cos(a) ** 2) * cos(a) * 1.45, 36 * sin(a)]
          }),
          18,
          { sweep: tau * 0.68, startAngle: 0.4, role: 'ink', cutRole: 'accent' },
        ),
      ]
      const wires: Wire3D[] = []
      for (let k = 0; k < 3; k++) {
        const pts: Vec3[] = []
        for (let i = 0; i <= 24; i++) {
          const t = i / 24
          const a = k * 2.1 + t * tau
          const r = 64 - t * 22
          pts.push([r * cos(a), (k - 1) * 14, r * sin(a)])
        }
        wires.push({ pts, role: 'accent', stroke: 'fine', dash: 'dashed' })
      }
      return renderScene3D({ faces, wires }, { ...STUDIO, yaw: 0.5, pitch: 0.34 })
    },
  ),

  cosmosStudy(
    'neutron-star-crust-cutaway',
    'Neutron star superfluid cutaway',
    ['neutron-star', 'cutaway', 'dense-matter'],
    ['neutron star', 'nuclear pasta', 'pulsar interior'],
    'Quarter-sectioned degenerate star exposing iron crust, nuclear-pasta mantle, neutron superfluid core, and magnetic poles.',
    'Concentric cutaway shells of crust, outer core, and hyperon inner core pierced by dipolar field lines.',
    ['Magnetic loops', 4, 6, 8],
    (n) => {
      const faces: Face3D[] = []
      const shells: Array<[number, 'ink' | 'accent']> = [[54, 'ink'], [38, 'accent'], [20, 'ink']]
      for (const [rad, role] of shells) {
        const prof: Array<[number, number]> = []
        for (let i = 0; i <= 10; i++) {
          const a = -PI / 2 + (i / 10) * PI
          prof.push([rad * cos(a), rad * sin(a)])
        }
        faces.push(...revolvedSolid3D(prof, 16, { sweep: tau * 0.75, startAngle: 0.5, role, cutRole: 'accent' }))
      }
      const wires: Wire3D[] = []
      for (let i = 0; i < n; i++) {
        const phi = (tau * i) / n
        const pts: Vec3[] = []
        for (let k = 1; k < 18; k++) {
          const th = (PI * k) / 18
          const r = 74 * sin(th) ** 2
          pts.push([r * sin(th) * cos(phi), r * cos(th), r * sin(th) * sin(phi)])
        }
        wires.push({ pts, role: 'accent', stroke: 'hairline' })
      }
      return renderScene3D({ faces, wires }, { ...STUDIO, yaw: 0.54, pitch: 0.34 })
    },
  ),

  cosmosStudy(
    'crab-pulsar-wind-nebula',
    'Pulsar wind nebula torus & jets',
    ['pulsar', 'nebula', 'relativistic'],
    ['crab nebula', 'pulsar wind', 'synchrotron torus'],
    'Relativistic electron-positron wind sculpted by a rapidly spinning pulsar into nested equatorial shock rings and polar jets.',
    'Concentric glowing synchrotron shock tori bisected by oppositely directed collimated relativistic jets.',
    ['Shock rings', 2, 3, 4],
    (n) => {
      const faces: Face3D[] = [
        ...sphere3D([0, 0, 0], 10, 10, 10, 10, 6, { role: 'accent', cull: true }),
        ...cylinder3D([0, -78, 0], [0, 78, 0], 3.5, 9, 10, { role: 'accent' }),
      ]
      for (let i = 0; i < n; i++) {
        const r = 28 + i * 18
        faces.push(
          ...sweptTube3D((t) => [r * cos(t * tau), 0, r * sin(t * tau)], () => 4.2 + i * 0.8, 24, 7, {
            closed: true,
            role: i === 0 ? 'accent' : 'ink',
            cull: true,
          }),
        )
      }
      return renderScene3D({ faces }, { ...STUDIO, yaw: 0.44, pitch: 0.48 })
    },
  ),

  cosmosStudy(
    'type-ia-supernova-shell',
    'Type-Ia thermonuclear shock shell',
    ['supernova', 'explosion', 'remnant'],
    ['supernova remnant', 'type ia', 'blast wave'],
    'Expanding spherical carbon-oxygen detonation shell rippled by Rayleigh–Taylor ejecta fingers inside a forward bow shock.',
    'Modulated bumpy spherical ejecta front enclosed by a crisp concentric outer blast-wave shell.',
    ['Ejecta fingers', 4, 6, 8],
    (n) => {
      const faces = parametricSurface3D(
        (u, v) => {
          const a = u * tau
          const b = (v - 0.5) * PI
          const bump = 1 + 0.16 * sin(a * n) * cos(b * n)
          const r = 46 * bump
          return [r * cos(b) * cos(a), r * sin(b), r * cos(b) * sin(a)]
        },
        24,
        14,
        { role: 'ink', accentFn: (u, v) => (Math.round(u * 24) + Math.round(v * 14)) % 7 === 0, cull: true },
      )
      const wires: Wire3D[] = []
      for (let k = 0; k < 2; k++) {
        const pts: Vec3[] = []
        for (let i = 0; i <= 32; i++) {
          const a = (tau * i) / 32
          pts.push(k === 0 ? [64 * cos(a), 0, 64 * sin(a)] : [64 * cos(a), 64 * sin(a), 0])
        }
        wires.push({ pts, role: 'accent', stroke: 'fine', dash: 'dashed' })
      }
      return renderScene3D({ faces, wires }, { ...STUDIO, yaw: 0.52, pitch: 0.36 })
    },
  ),

  cosmosStudy(
    'core-collapse-neutrino-plumes',
    'Core-collapse neutrino convection',
    ['supernova', 'neutrino', 'astrophysics'],
    ['core collapse', 'neutrino heating', 'sasi'],
    'Standing accretion-shock instability (SASI) and rising neutrino-heated buoyant plumes driving a massive-star explosion.',
    'Marching-squares entropy plumes billowing asymmetrically between a proto-neutron core and sloshing shock front.',
    ['Plume modes', 3, 5, 7],
    (n) => {
      const marks = marchingSquaresContours(
        (x, y) => {
          const r = hypot(x, y)
          const a = Math.atan2(y, x)
          return r - 0.55 - 0.18 * sin(n * a + 0.4) * exp(-((r - 0.5) ** 2) * 5) - 0.12 * cos((n - 2) * a - 1)
        },
        [-0.36, -0.18, 0, 0.16, 0.34],
        { accentIndices: [2], cols: 46, rows: 36 },
      )
      marks.push(dotMark([160, 120], 7.5, 'accent'))
      return marks
    },
  ),

  cosmosStudy(
    'bipolar-planetary-nebula',
    'Bipolar hourglass planetary nebula',
    ['nebula', 'stellar-evolution', 'bipolar'],
    ['hourglass nebula', 'planetary nebula', 'butterfly nebula'],
    'Twin sculpted ionized gas lobes pinched at the waist by a dense equatorial dust torus around a dying white dwarf.',
    'Pinched 3D hourglass shell of revolution ringed by an accented equatorial dust waist.',
    ['Waist pinch', 2, 4, 6],
    (n) => {
      const pinch = 14 - n * 1.4
      const prof: Array<[number, number]> = []
      for (let i = 0; i <= 16; i++) {
        const t = (i / 16) * 2 - 1
        const y = t * 66
        const r = pinch + 42 * (1 - exp(-t * t * 4.5)) * sqrt(max(0.05, 1 - 0.65 * t * t))
        prof.push([r, y])
      }
      const faces: Face3D[] = [
        ...revolvedSolid3D(prof, 18, { role: 'ink', accentBand: (i) => i === 7 || i === 8 }),
        ...sphere3D([0, 0, 0], 6, 6, 6, 8, 6, { role: 'accent', cull: true }),
      ]
      return renderScene3D({ faces }, { ...STUDIO, yaw: 0.46, pitch: 0.34 })
    },
  ),

  cosmosStudy(
    'protoplanetary-disc-snowline',
    'Protoplanetary disc & planet gaps',
    ['exoplanets', 'accretion', 'disc'],
    ['protoplanetary disk', 'alma rings', 'snowline'],
    'Dusty circumstellar nursery disc carved into concentric resonant dark gaps by forming giant protoplanets.',
    '3D flared concentric dust rings separated by cleared orbital tracks around a central young T-Tauri star.',
    ['Dust rings', 3, 4, 6],
    (n) => {
      const faces: Face3D[] = [...sphere3D([0, 0, 0], 11, 11, 11, 10, 8, { role: 'accent', cull: true })]
      for (let i = 0; i < n; i++) {
        const r = 24 + i * 16
        faces.push(
          ...sweptTube3D((t) => [r * cos(t * tau), 0, r * sin(t * tau)], () => 3.5 + i * 0.4, 28, 6, {
            closed: true,
            role: i === 1 ? 'accent' : 'ink',
            cull: true,
          }),
        )
        const pa = i * 1.9 + 0.5
        faces.push(...sphere3D([(r + 8) * cos(pa), 0, (r + 8) * sin(pa)], 3.8, 3.8, 3.8, 8, 6, { role: 'accent', cull: true }))
      }
      return renderScene3D({ faces }, { ...STUDIO, yaw: 0.42, pitch: 0.56 })
    },
  ),

  cosmosStudy(
    'herbig-haro-bipolar-outflow',
    'Herbig–Haro protostellar jets',
    ['star-formation', 'jets', 'shock'],
    ['herbig-haro', 'protostar', 'bow shock'],
    'Supersonic collimated jets launched by an accreting protostar slamming into molecular clouds to form nested bow shocks.',
    'Central flared accretion disc firing twin opposing beams capped by sculpted parabolic bow-shock shells.',
    ['Shock knots', 2, 3, 4],
    (n) => {
      const faces: Face3D[] = [
        ...revolvedSolid3D([[8, 0], [36, 4], [36, -4], [8, 0]], 16, { role: 'ink', cull: true }),
        ...cylinder3D([0, -72, 0], [0, 72, 0], 3.2, 3.2, 8, { role: 'accent' }),
      ]
      for (let k = 1; k <= n; k++) {
        const y = 24 + k * (46 / n)
        for (const s of [-1, 1]) {
          faces.push(
            ...revolvedSolid3D(
              [[0.5, s * (y + 10)], [10 + k * 2, s * (y + 2)], [16 + k * 3, s * (y - 6)]],
              12,
              { role: k === n ? 'accent' : 'ink' },
            ),
          )
        }
      }
      return renderScene3D({ faces }, { ...STUDIO, yaw: 0.48, pitch: 0.28 })
    },
  ),

  cosmosStudy(
    'spiral-galaxy-density-waves',
    'Grand-design spiral density wave',
    ['galaxy', 'spiral', 'dynamics'],
    ['spiral galaxy', 'lin-shu', 'density wave'],
    'Two-arm logarithmic spiral galaxy sustained by standing gravitational density waves compressing star-forming gas.',
    'Logarithmic spiral arm tracks and star-cluster nodes orbiting a central triaxial galactic bulge.',
    ['Spiral pitch', 2, 4, 6],
    (n) => {
      const tight = 0.24 + n * 0.04
      const marks: Mark[] = []
      // Central luminous bulge
      for (let r = 24; r >= 8; r -= 8) {
        const ell: Point[] = []
        for (let k = 0; k < 24; k++) {
          const a = (tau * k) / 24
          ell.push([160 + r * 1.3 * cos(a), 120 + r * 0.8 * sin(a)])
        }
        marks.push(polyFill(ell, r === 8 ? 'accent' : 'ink', r === 24 ? 'wash' : 'shade'))
      }
      // Two primary + two secondary arms
      for (let arm = 0; arm < 4; arm++) {
        const phase = (arm * PI) / 2
        const primary = arm % 2 === 0
        const pts: Point[] = []
        for (let i = 0; i <= 48; i++) {
          const t = (i / 48) * 3.8
          const r = 14 * exp(tight * t)
          if (r > 134) break
          const a = phase + t
          const px = clampPoint([160 + r * cos(a), 120 + r * 0.68 * sin(a)])
          pts.push(px)
          if (primary && i % 5 === 0) marks.push(dotMark(px, 2.0, 'accent'))
        }
        marks.push(strokeLine(pts, primary ? 'ink' : 'ink', { stroke: primary ? 'fine' : 'hairline' }))
      }
      return marks
    },
  ),

  cosmosStudy(
    'barred-spiral-lindblad',
    'Barred spiral Lindblad resonance',
    ['galaxy', 'resonance', 'dynamics'],
    ['barred spiral', 'lindblad resonance', 'milky way'],
    'Central rotating stellar bar driving outer ring resonances and sweeping grand spiral arms from its tips.',
    'Aligned elliptical bar orbits transitioning into twin trailing S-shaped spiral streams and outer resonance ring.',
    ['Bar strength', 2, 4, 6],
    (n) => {
      const barLen = 34 + n * 4
      const marks: Mark[] = []
      // Nested elliptical bar orbits
      for (let k = 1; k <= 4; k++) {
        const pts: Point[] = []
        for (let i = 0; i <= 32; i++) {
          const a = (tau * i) / 32
          const x = barLen * (k / 4) * cos(a)
          const y = 14 * (k / 4) * sin(a)
          pts.push(clampPoint([160 + x * 0.9 - y * 0.4, 120 + x * 0.4 + y * 0.9]))
        }
        marks.push(strokeLine(pts, k === 4 ? 'accent' : 'ink', { closed: true, stroke: 'fine' }))
      }
      // Twin trailing arms launched from bar tips
      for (const s of [-1, 1]) {
        const pts: Point[] = []
        for (let i = 0; i <= 42; i++) {
          const t = (i / 42) * 3.1
          const r = barLen + t * 28
          const a = (s > 0 ? 0.42 : PI + 0.42) + t
          pts.push(clampPoint([160 + r * cos(a), 120 + r * 0.72 * sin(a)]))
        }
        marks.push(strokeLine(pts, 'ink', { stroke: 'fine' }))
      }
      // Outer Lindblad resonance ring
      const ring: Point[] = []
      for (let i = 0; i <= 48; i++) {
        const a = (tau * i) / 48
        ring.push(clampPoint([160 + 128 * cos(a), 120 + 92 * sin(a)]))
      }
      marks.push(strokeLine(ring, 'accent', { closed: true, stroke: 'hairline', dash: 'dashed' }))
      return marks
    },
  ),

  cosmosStudy(
    'elliptical-triaxial-galaxy',
    'Triaxial elliptical galaxy isophotes',
    ['galaxy', 'elliptical', 'photometry'],
    ['elliptical galaxy', 'de vaucouleurs', 'triaxial'],
    'Giant pressure-supported elliptical galaxy rendered via nested concentric 3D triaxial ellipsoidal isophote shells.',
    'Cutaway concentric surface-brightness shells showing boxy vs disky triaxial aspect ratios.',
    ['Ellipticity', 1, 3, 5],
    (n) => {
      const e = 0.55 + n * 0.06
      const faces: Face3D[] = []
      for (let s = 1; s <= 3; s++) {
        const r = s * 22
        faces.push(...sphere3D([0, 0, 0], r * 1.25, r * e, r * 0.9, 14, 8, { role: s === 1 ? 'accent' : 'ink', cull: true }))
      }
      return renderScene3D({ faces }, { ...STUDIO, yaw: 0.56, pitch: 0.34 })
    },
  ),

  cosmosStudy(
    'cartwheel-ring-galaxy',
    'Cartwheel collisional ring galaxy',
    ['galaxy', 'collision', 'ring'],
    ['cartwheel galaxy', 'ring galaxy', 'starburst'],
    'Expanding circular starburst wave triggered when a compact intruder galaxy plunges squarely through a disc center.',
    'Outer starburst torus connected by curved radial gas spokes to an inner nuclear ring.',
    ['Radial spokes', 5, 7, 10],
    (n) => {
      const faces: Face3D[] = [
        ...sweptTube3D((t) => [66 * cos(t * tau), 0, 66 * sin(t * tau)], () => 6.2, 32, 8, { closed: true, role: 'accent', cull: true }),
        ...sweptTube3D((t) => [18 * cos(t * tau), 0, 18 * sin(t * tau)], () => 4.2, 20, 6, { closed: true, role: 'ink', cull: true }),
        ...sphere3D([0, 0, 0], 7, 5, 7, 8, 6, { role: 'accent', cull: true }),
      ]
      const wires: Wire3D[] = []
      for (let i = 0; i < n; i++) {
        const a0 = (tau * i) / n
        const pts: Vec3[] = []
        for (let k = 0; k <= 12; k++) {
          const u = k / 12
          const r = 18 + u * 48
          const a = a0 + 0.45 * sin(u * PI)
          pts.push([r * cos(a), 0, r * sin(a)])
        }
        wires.push({ pts, role: 'ink', stroke: 'fine' })
      }
      return renderScene3D({ faces, wires }, { ...STUDIO, yaw: 0.44, pitch: 0.58 })
    },
  ),

  cosmosStudy(
    'antennae-tidal-galaxies',
    'Antennae colliding tidal galaxies',
    ['galaxy', 'merger', 'tidal'],
    ['antennae galaxies', 'ngc 4038', 'galaxy merger'],
    'Pair of interacting spiral discs tearing two sweeping gravitational tidal tails across hundreds of thousands of light-years.',
    'Twin overlapping galactic cores flinging long symmetrical logarithmic tidal streamers into intergalactic space.',
    ['Interaction phase', 1, 3, 5],
    (n) => {
      const sep = 14 + n * 3
      const marks: Mark[] = []
      for (const s of [-1, 1]) {
        const cx = 160 + s * sep
        const cy = 120 - s * 8
        marks.push(dotMark([cx, cy], 7, 'accent'))
        for (let ring = 1; ring <= 3; ring++) {
          const r = ring * 13
          const pts: Point[] = []
          for (let k = 0; k <= 24; k++) {
            const a = (tau * k) / 24
            pts.push(clampPoint([cx + r * cos(a), cy + r * 0.85 * sin(a)]))
          }
          marks.push(strokeLine(pts, 'ink', { closed: true, stroke: 'hairline' }))
        }
        // Long curved tidal tail
        const tail: Point[] = []
        for (let i = 0; i <= 36; i++) {
          const t = i / 36
          const a = (s > 0 ? 0.2 : PI + 0.2) + t * 2.5
          const r = 18 + t * 116
          tail.push(clampPoint([cx + r * cos(a), cy + r * 0.72 * sin(a)]))
        }
        marks.push(strokeLine(tail, 'accent', { stroke: 'fine' }))
      }
      return marks
    },
  ),

  cosmosStudy(
    'globular-cluster-king-core',
    'Globular cluster King profile',
    ['cluster', 'stars', 'gravity'],
    ['globular cluster', 'king profile', 'omega centauri'],
    'Spherically bound swarm of ancient stars obeying a dense isothermal King core tapering smoothly to a tidal radius.',
    'Golden-angle radial stellar distribution weighted by an exact King density curve plus radial profile plot.',
    ['Star density', 3, 5, 7],
    (n) => {
      const count = 90 + n * 35
      const marks: Mark[] = []
      const ga = PI * (3 - sqrt(5))
      for (let i = 1; i <= count; i++) {
        const u = i / count
        // King-like core concentration
        const r = 96 * Math.pow(u, 1.55)
        const a = i * ga
        const rad = u < 0.12 ? 2.4 : u < 0.45 ? 1.6 : 1.1
        marks.push(dotMark(clampPoint([160 + r * cos(a), 120 + r * sin(a)]), rad, u < 0.14 ? 'accent' : 'ink'))
      }
      // Tidal radius ring
      const tidal: Point[] = []
      for (let i = 0; i <= 40; i++) {
        const a = (tau * i) / 40
        tidal.push([160 + 100 * cos(a), 120 + 100 * sin(a)])
      }
      marks.push(strokeLine(tidal, 'ink', { closed: true, stroke: 'hairline', dash: 'dashed' }))
      return marks
    },
  ),

  cosmosStudy(
    'dark-matter-nfw-rotation',
    'Dark-matter NFW rotation curve',
    ['dark-matter', 'cosmology', 'galaxy'],
    ['rotation curve', 'vera rubin', 'nfw halo'],
    'Flat outer galactic orbital velocity curve demonstrating the dominance of a spherical dark-matter halo over baryonic Keplerian falloff.',
    'Observed flat curve compared against luminous disc Keplerian decline and NFW halo contribution.',
    ['Halo mass', 2, 4, 6],
    (n) => {
      const halo = 0.55 + n * 0.12
      const marks: Mark[] = [
        strokeLine([[34, 204], [294, 204]], 'ink', { stroke: 'fine' }),
        strokeLine([[34, 204], [34, 24]], 'ink', { stroke: 'fine' }),
      ]
      const bary: Point[] = []
      const dm: Point[] = []
      const tot: Point[] = []
      for (let i = 1; i <= 48; i++) {
        const r = (i / 48) * 10
        const vb = sqrt((r * r) / Math.pow(r * r + 1.4, 1.5)) * 1.15
        const vdm = halo * sqrt(log(1 + r) / r - 1 / (1 + r)) * 1.45
        const vt = hypot(vb, vdm)
        const x = 34 + (i / 48) * 256
        bary.push(clampPoint([x, 204 - vb * 110]))
        dm.push(clampPoint([x, 204 - vdm * 110]))
        tot.push(clampPoint([x, 204 - vt * 110]))
      }
      marks.push(
        strokeLine(bary, 'ink', { stroke: 'fine', dash: 'dashed' }),
        strokeLine(dm, 'ink', { stroke: 'fine', dash: 'dotted' }),
        strokeLine(tot, 'accent', { stroke: 'fine', emphasis: true }),
      )
      return marks
    },
  ),

  cosmosStudy(
    'bullet-cluster-lensing-offset',
    'Bullet Cluster dark-matter lensing',
    ['dark-matter', 'lensing', 'cluster'],
    ['bullet cluster', 'weak lensing', 'shock front'],
    'Post-collision galaxy clusters where collisionless dark-matter lensing peaks glide past shock-heated X-ray gas clouds.',
    'Dual gravitational-lensing contour peaks cleanly offset outside a Mach bow-shocked central baryonic gas plume.',
    ['Separation', 2, 4, 6],
    (n) => {
      const sep = 0.36 + n * 0.05
      const marks = marchingSquaresContours(
        (x, y) => exp(-((x - sep) ** 2 + y * y) * 9) + exp(-((x + sep) ** 2 + y * y) * 9),
        [0.2, 0.45, 0.72],
        { accentIndices: [1, 2], cols: 46, rows: 34 },
      )
      // Central X-ray shock-heated gas bow wedge
      const bow: Point[] = []
      for (let i = 0; i <= 20; i++) {
        const u = (i / 20) * 2 - 1
        bow.push(clampPoint([168 + 26 * (1 - u * u), 120 + u * 54]))
      }
      marks.push(strokeLine(bow, 'ink', { stroke: 'fine' }))
      return marks
    },
  ),

  cosmosStudy(
    'cmb-acoustic-multipole-spectrum',
    'CMB acoustic multipole power spectrum',
    ['cosmology', 'cmb', 'big-bang'],
    ['cosmic microwave background', 'planck spectrum', 'acoustic peaks'],
    'Angular temperature fluctuation spectrum of the early universe showing the fundamental acoustic peak and Silk damping tail.',
    'Multi-peak damped harmonic multipole spectrum across l = 2 to 2500 with confidence envelope ticks.',
    ['Baryon ratio', 1, 3, 5],
    (n) => {
      const oddBoost = 0.75 + n * 0.14
      const marks: Mark[] = [
        strokeLine([[30, 204], [296, 204]], 'ink', { stroke: 'fine' }),
        strokeLine([[30, 204], [30, 24]], 'ink', { stroke: 'fine' }),
      ]
      const pts: Point[] = []
      for (let i = 0; i <= 90; i++) {
        const u = i / 90
        const l = u * 10
        const p1 = 1.0 * oddBoost * exp(-((l - 2.2) ** 2) / 0.7)
        const p2 = 0.46 * exp(-((l - 4.3) ** 2) / 0.65)
        const p3 = 0.42 * oddBoost * exp(-((l - 6.1) ** 2) / 0.6)
        const p4 = 0.22 * exp(-((l - 7.8) ** 2) / 0.65)
        const sw = 0.18 * exp(-l * 0.4)
        const val = (p1 + p2 + p3 + p4 + sw) * exp(-u * 0.3)
        pts.push(clampPoint([30 + u * 262, 202 - val * 126]))
      }
      marks.push(strokeLine(pts, 'accent', { stroke: 'fine', emphasis: true }))
      for (let i = 6; i < pts.length; i += 8) {
        marks.push(dotMark(pts[i], 2.0, 'ink'))
      }
      return marks
    },
  ),

  cosmosStudy(
    'bao-cosmic-ruler-ring',
    'Baryon acoustic oscillation ruler',
    ['cosmology', 'bao', 'large-scale'],
    ['baryon acoustic oscillations', 'standard ruler', 'sound horizon'],
    'Frozen 150-megaparsec spherical sound-wave shell imprinted in galaxy clustering from the primordial photon-baryon plasma.',
    '3D cutaway spherical acoustic overdensity shell enclosing a central primordial seed perturbation.',
    ['Overdensity shells', 2, 3, 4],
    (n) => {
      const faces: Face3D[] = [
        ...sphere3D([0, 0, 0], 12, 12, 12, 10, 6, { role: 'accent', cull: true }),
      ]
      for (let s = 1; s <= n; s++) {
        const r = 24 + s * (42 / n)
        const prof: Array<[number, number]> = []
        for (let i = 0; i <= 10; i++) {
          const a = -PI / 2 + (i / 10) * PI
          prof.push([r * cos(a), r * sin(a)])
        }
        faces.push(...revolvedSolid3D(prof, 16, { sweep: tau * 0.64, startAngle: 0.5, role: s === n ? 'accent' : 'ink', cutRole: 'accent' }))
      }
      return renderScene3D({ faces }, { ...STUDIO, yaw: 0.52, pitch: 0.34 })
    },
  ),

  cosmosStudy(
    'reionization-bubble-network',
    'Cosmic reionization bubble percolation',
    ['cosmology', 'early-universe', 'percolation'],
    ['epoch of reionization', 'ionized bubbles', 'first stars'],
    'Expanding ultraviolet H-II ionization bubbles carved out of neutral primordial hydrogen by the first galaxies.',
    'Percolating marching-squares ionization fronts coalescing around early luminous star-forming nodes.',
    ['Ionization fraction', 2, 4, 6],
    (n) => {
      const thr = 0.72 - n * 0.08
      const seeds: Array<[number, number, number]> = [
        [-0.52, -0.34, 1.1], [0.46, -0.26, 1.0], [-0.14, 0.32, 1.2],
        [0.54, 0.44, 0.85], [-0.58, 0.42, 0.9], [0.06, -0.46, 0.85],
      ]
      const marks = marchingSquaresContours(
        (x, y) => {
          let sum = 0
          for (const [sx, sy, w] of seeds) sum += w * exp(-((x - sx) ** 2 + (y - sy) ** 2) * 8)
          return sum
        },
        [thr * 0.6, thr, thr * 1.35],
        { accentIndices: [1], cols: 48, rows: 36 },
      )
      for (const [sx, sy] of seeds) marks.push(dotMark([160 + sx * 138, 120 + sy * 102], 2.8, 'accent'))
      return marks
    },
  ),

  cosmosStudy(
    'friedmann-expansion-curves',
    'Friedmann cosmic expansion histories',
    ['cosmology', 'relativity', 'expansion'],
    ['friedmann equations', 'scale factor', 'dark energy'],
    'Scale-factor trajectories comparing closed Big-Crunch, flat matter-dominated, open coasting, and dark-energy accelerating universes.',
    'Four canonical FLRW cosmological scale-factor curves intersecting cleanly at the present epoch t0.',
    ['Lambda density', 1, 3, 5],
    (n) => {
      const lam = 0.25 + n * 0.14
      const marks: Mark[] = [
        strokeLine([[34, 206], [296, 206]], 'ink', { stroke: 'fine' }),
        strokeLine([[34, 206], [34, 22]], 'ink', { stroke: 'fine' }),
        strokeLine([[142, 206], [142, 26]], 'ink', { stroke: 'hairline', dash: 'dashed' }),
      ]
      const curves: Array<{ fn: (t: number) => number; acc?: boolean; dash?: 'dashed' | 'dotted' }> = [
        { fn: (t) => max(0, sin(t * 2.55) * 0.72), dash: 'dotted' },
        { fn: (t) => Math.pow(t, 2 / 3) * 0.92, dash: 'dashed' },
        { fn: (t) => t * 1.05 },
        { fn: (t) => Math.pow(t, 0.72) * exp(lam * max(0, t - 0.42) * 1.45), acc: true },
      ]
      for (const c of curves) {
        const pts: Point[] = []
        for (let i = 0; i <= 48; i++) {
          const t = i / 48
          const a = c.fn(t)
          const py = 206 - a * 124
          if (py >= 18 && py <= 208) pts.push(clampPoint([34 + t * 258, py]))
        }
        marks.push(strokeLine(pts, c.acc ? 'accent' : 'ink', { stroke: c.acc ? 'fine' : 'fine', ...(c.dash ? { dash: c.dash } : {}) }))
      }
      return marks
    },
  ),

  cosmosStudy(
    'inflation-slowroll-plateau',
    'Starobinsky inflation slow-roll potential',
    ['cosmology', 'inflation', 'quantum-field'],
    ['inflaton potential', 'slow roll', 'reheating'],
    'Flat Starobinsky inflaton plateau driving exponential primordial expansion before plunging into a damped reheating well.',
    '3D axisymmetric Mexican-hat / plateau scalar-field potential surface with rolling inflaton trajectory.',
    ['Plateau height', 2, 4, 6],
    (n) => {
      const h = 38 + n * 5
      const faces = parametricSurface3D(
        (u, v) => {
          const r = 6 + u * 64
          const a = v * tau * 0.78
          const y = h * Math.pow(1 - exp(-r * 0.045), 2) - 24
          return [r * cos(a), y, r * sin(a)]
        },
        16,
        18,
        { role: 'ink', accentFn: (u) => Math.round(u * 16) % 8 === 0 },
      )
      // Rolling inflaton path spiraling down into minimum
      const path: Vec3[] = []
      for (let i = 0; i <= 36; i++) {
        const t = i / 36
        const r = 64 * (1 - t) + 4
        const a = t * tau * 1.4
        const y = h * Math.pow(1 - exp(-r * 0.045), 2) - 21
        path.push([r * cos(a), y, r * sin(a)])
      }
      return renderScene3D({ faces, wires: [{ pts: path, role: 'accent', stroke: 'fine', emphasis: true }] }, { ...STUDIO, yaw: 0.56, pitch: 0.42 })
    },
  ),

  cosmosStudy(
    'morris-thorne-wormhole-throat',
    'Morris–Thorne traversable wormhole',
    ['wormhole', 'relativity', 'scifi'],
    ['wormhole', 'einstein-rosen bridge', 'catenoid throat'],
    'Flared Lorentzian catenoid spacetime bridge connecting two asymptotically flat universes via an exotic-matter throat.',
    'Symmetric hyperbolic catenoid embedding surface traversed by an accented geodesic photon beam.',
    ['Throat radius', 1, 3, 5],
    (n) => {
      const b0 = 14 + n * 3.5
      const prof: Array<[number, number]> = []
      for (let i = 0; i <= 16; i++) {
        const u = (i / 16) * 2 - 1
        const y = u * 54
        const r = b0 * Math.cosh(u * 1.72)
        prof.push([r, y])
      }
      const faces = revolvedSolid3D(prof, 22, { role: 'ink', accentBand: (i) => i === 7 || i === 8 })
      const ray: Vec3[] = []
      for (let i = 0; i <= 24; i++) {
        const u = (i / 24) * 2 - 1
        const r = b0 * Math.cosh(u * 1.72) + 2
        const a = u * 0.9 + 0.5
        ray.push([r * cos(a), u * 54, r * sin(a)])
      }
      return renderScene3D({ faces, wires: [{ pts: ray, role: 'accent', stroke: 'fine', emphasis: true }] }, { ...STUDIO, yaw: 0.44, pitch: 0.34 })
    },
  ),

  cosmosStudy(
    'cosmic-string-lensing-deficit',
    'Cosmic string conical deficit space',
    ['relativity', 'topology', 'lensing'],
    ['cosmic string', 'deficit angle', 'topological defect'],
    'Relativistic one-dimensional vacuum defect excising a conical angular wedge so background galaxies appear as twin sharp images.',
    'Conical deficit spatial sheet punctured by a glowing axial cosmic string and split twin geodesic rays.',
    ['Deficit wedge', 1, 3, 5],
    (n) => {
      const gap = 0.35 + n * 0.14
      const faces = parametricSurface3D(
        (u, v) => {
          const r = 8 + u * 62
          const a = gap * 0.5 + v * (tau - gap)
          return [r * cos(a), -18 + (r * 0.28), r * sin(a)]
        },
        12,
        20,
        { role: 'ink', accentFn: (u) => Math.round(u * 12) % 6 === 0 },
      )
      faces.push(...cylinder3D([0, -64, 0], [0, 64, 0], 2.6, 2.6, 8, { role: 'accent' }))
      return renderScene3D({ faces }, { ...STUDIO, yaw: 0.48, pitch: 0.48 })
    },
  ),

  cosmosStudy(
    'casimir-negative-energy-plates',
    'Casimir quantum vacuum cavity',
    ['quantum', 'vacuum', 'exotic'],
    ['casimir effect', 'zero-point energy', 'quantum plates'],
    'Parallel conducting plates excluding long-wavelength vacuum fluctuations to create measurable inward zero-point attraction.',
    'Twin metallic mirrors surrounded by ambient exterior modes while only discrete half-wavelengths survive inside.',
    ['Cavity modes', 2, 3, 5],
    (n) => {
      const faces: Face3D[] = [
        ...cylinder3D([-24, 0, 0], [-20, 0, 0], 48, 48, 18, { role: 'ink' }),
        ...cylinder3D([20, 0, 0], [24, 0, 0], 48, 48, 18, { role: 'ink' }),
      ]
      const wires: Wire3D[] = []
      // Discrete interior standing vacuum waves
      for (let m = 1; m <= n; m++) {
        const pts: Vec3[] = []
        const y0 = (m - (n + 1) * 0.5) * 18
        for (let i = 0; i <= 24; i++) {
          const u = i / 24
          pts.push([-20 + u * 40, y0 + 7 * sin(u * PI * m), 0])
        }
        wires.push({ pts, role: 'accent', stroke: 'fine' })
      }
      // Longer-wavelength exterior radiation modes pushing inward
      for (const side of [-1, 1]) {
        for (let w = 0; w < 3; w++) {
          const pts: Vec3[] = []
          const y0 = (w - 1) * 24
          for (let i = 0; i <= 20; i++) {
            const u = i / 20
            pts.push([side * (28 + u * 48), y0 + 10 * sin(u * tau * 1.2 + w), 0])
          }
          wires.push({ pts, role: 'ink', stroke: 'hairline' })
        }
      }
      return renderScene3D({ faces, wires }, { ...STUDIO, yaw: 0.54, pitch: 0.28 })
    },
  ),

  cosmosStudy(
    'tidal-disruption-debris-stream',
    'Black-hole tidal disruption stream',
    ['black-hole', 'tidal', 'accretion'],
    ['tde', 'spaghettification', 'tidal disruption'],
    'Unlucky star shredded past a supermassive black hole’s Roche limit into a luminous self-intersecting fallback stream.',
    'Eccentric relativistic rosette trajectory stretching a stellar sphere into a glowing accretion ribbon.',
    ['Orbit loops', 2, 3, 4],
    (n) => {
      const faces: Face3D[] = [
        ...sphere3D([-24, 0, 0], 14, 14, 14, 12, 8, { role: 'ink', cull: true }),
      ]
      faces.push(
        ...sweptTube3D(
          (t) => {
            const a = t * tau * (0.9 + n * 0.25)
            const r = 24 + 58 * (1 - t * 0.55) * (0.55 + 0.45 * cos(a * 0.88))
            return [-24 + r * cos(a), 10 * sin(a * 1.4) * (1 - t), r * sin(a)]
          },
          (t) => 1.8 + 4.8 * exp(-t * 2.5),
          64,
          6,
          { role: 'accent', cull: true },
        ),
      )
      return renderScene3D({ faces }, { ...STUDIO, yaw: 0.48, pitch: 0.52 })
    },
  ),

  cosmosStudy(
    'ultrahot-jupiter-superrotation',
    'Tidally locked hot-Jupiter winds',
    ['exoplanet', 'atmosphere', 'circulation'],
    ['hot jupiter', 'superrotation', 'tidal locking'],
    'Close-in gas giant whipped by supersonic equatorial chevron jets transporting heat eastward from its permanent dayside.',
    '3D planetary sphere wrapped in eastward-shifted equatorial Matsuno–Gill Rossby gyre streamlines.',
    ['Jet shear', 2, 4, 6],
    (n) => {
      const shift = 0.25 + n * 0.14
      const faces = sphere3D([0, 0, 0], 54, 52, 54, 16, 10, { role: 'ink', cull: true })
      const wires: Wire3D[] = []
      for (let lat = -3; lat <= 3; lat++) {
        const b = lat * 0.34
        const pts: Vec3[] = []
        for (let i = 0; i <= 36; i++) {
          const a = (tau * i) / 36
          const chev = shift * cos(b * 2) * cos(a)
          const r = 57
          pts.push([r * cos(b) * cos(a + chev), r * sin(b + 0.12 * sin(a * 2)), r * cos(b) * sin(a + chev)])
        }
        wires.push({ pts, role: lat === 0 ? 'accent' : 'ink', stroke: lat === 0 ? 'fine' : 'fine' })
      }
      return renderScene3D({ faces, wires }, { ...STUDIO, yaw: 0.48, pitch: 0.28 })
    },
  ),

  cosmosStudy(
    'hycean-subneptune-cutaway',
    'Hycean ocean-world interior cutaway',
    ['exoplanet', 'ocean-world', 'cutaway'],
    ['hycean planet', 'sub-neptune', 'ice vii'],
    'Sectioned water-rich exoplanet revealing a hydrogen atmosphere, global liquid ocean, high-pressure Ice-VII mantle, and silicate core.',
    'Four nested quarter-sectioned concentric planetary shells delineating distinct high-pressure phases.',
    ['Mantle depth', 2, 3, 5],
    (n) => {
      const shells: Array<[number, 'ink' | 'accent']> = [
        [62, 'ink'],
        [52, 'accent'],
        [40 - n * 1.5, 'ink'],
        [20, 'accent'],
      ]
      const faces: Face3D[] = []
      for (const [rad, role] of shells) {
        const prof: Array<[number, number]> = []
        for (let i = 0; i <= 10; i++) {
          const a = -PI / 2 + (i / 10) * PI
          prof.push([rad * cos(a), rad * sin(a)])
        }
        faces.push(...revolvedSolid3D(prof, 16, { sweep: tau * 0.74, startAngle: 0.46, role, cutRole: 'accent' }))
      }
      return renderScene3D({ faces }, { ...STUDIO, yaw: 0.56, pitch: 0.34 })
    },
  ),

  cosmosStudy(
    'rogue-planet-infrared-halo',
    'Free-floating rogue planet & moon',
    ['exoplanet', 'interstellar', 'scifi'],
    ['rogue planet', 'orphan planet', 'nomad world'],
    'Starless gas giant drifting through interstellar darkness with an internally heated exomoon and ringed dust halo.',
    'Tilted shadowed rogue world encircled by tenuous icy dust rings and a tidally heated orbiting exomoon.',
    ['Ring inclination', 1, 3, 5],
    (n) => {
      const faces: Face3D[] = [
        ...sphere3D([0, 0, 0], 34, 32, 34, 14, 10, { role: 'ink', cull: true }),
        ...sphere3D([56, 8, 22], 7.5, 7.5, 7.5, 10, 6, { role: 'accent', cull: true }),
      ]
      for (let r = 0; r < 3; r++) {
        const rad = 48 + r * 11
        faces.push(
          ...sweptTube3D((t) => [rad * cos(t * tau), 0, rad * sin(t * tau)], () => 2.2 - r * 0.3, 28, 6, {
            closed: true,
            role: r === 1 ? 'accent' : 'ink',
            cull: true,
          }),
        )
      }
      return renderScene3D({ faces }, { ...STUDIO, yaw: 0.44, pitch: 0.24 + n * 0.08 })
    },
  ),
]
