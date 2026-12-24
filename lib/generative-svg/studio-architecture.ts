import type { Mark, Study } from './definition'
import type { Vec3 } from './engraving'
import {
  box3D,
  cylinder3D,
  extrudedPrism3D,
  geodesicSphere3D,
  parametricSurface3D,
  renderScene3D,
  revolvedSolid3D,
  sweptTube3D,
  type Face3D,
  type Wire3D,
} from './realism'

const { PI, cos, sin, abs, max } = Math
const tau = 2 * PI
const STUDIO = { creaseMode: 'crease' as const, shadow: true, specularRim: true, contrast: 'high' as const }

function archStudy(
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
    category: 'Illustration',
    provenance: 'illustrative',
    description,
    basis,
    tags: ['realistic', 'studio-3d', 'architecture', 'engineering', ...tags],
    aliases,
    parameters: [{ key: 'detail', label, min: minV, max: maxV, step: 1, initial }],
    model: ({ detail }) => ({ marks: draw(detail) }),
  }
}

export const STUDIO_ARCHITECTURE_STUDIES: readonly Study[] = [
  archStudy(
    'gothic-flying-buttress',
    'Gothic flying buttress bay',
    ['gothic', 'masonry', 'vault'],
    ['flying buttress', 'cathedral', 'pointed arch'],
    'Cathedral masonry bay channeling lateral rib-vault thrust outward through twin stacked stone flyers into weighted pinnacled piers.',
    '3D structural masonry assembly of nave wall, dual flyer arches, outer buttress piers, and steep spire pinnacles.',
    ['Flyer tiers', 1, 2, 3],
    (n) => {
      const faces: Face3D[] = []
      // Central nave wall + clerestory piers
      faces.push(...box3D([0, 0, 0], [34, 96, 48], { role: 'ink' }))
      // Steep gable roof
      const gable: Array<[number, number]> = [[-20, 48], [20, 48], [0, 82]]
      faces.push(...extrudedPrism3D(gable, -24, 24, { axis: 'z', role: 'accent' }))
      // Left and right outer piers with weighted pinnacles + flying arches
      for (const s of [-1, 1]) {
        faces.push(...box3D([s * 68, -10, 0], [18, 76, 22], { role: 'ink' }))
        // Pinnacle pyramid on top of pier
        faces.push(...cylinder3D([s * 68, 28, 0], [s * 68, 60, 0], 9.5, 0.8, 4, { role: 'accent' }))
        for (let t = 0; t < n; t++) {
          const yBot = -4 + t * 22
          const yTop = 18 + t * 22
          faces.push(
            ...sweptTube3D(
              (u) => [s * (18 + u * 48), yTop - (yTop - yBot) * u * u, 0],
              () => 4.2,
              12,
              6,
              { role: t === n - 1 ? 'accent' : 'ink', cull: true },
            ),
          )
        }
      }
      return renderScene3D({ faces }, { ...STUDIO, yaw: 0.56, pitch: 0.28 })
    },
  ),

  archStudy(
    'pantheon-coffered-dome',
    'Pantheon coffered oculus dome',
    ['roman', 'dome', 'oculus'],
    ['pantheon', 'coffered dome', 'rotunda'],
    'Cutaway Roman unreinforced concrete rotunda with stepped exterior compression rings and open sky oculus.',
    'Three-quarter revolved cutaway drum and hemispherical dome exposing sunken interior coffer ribs.',
    ['Coffer rings', 4, 5, 6],
    (n) => {
      const faces: Face3D[] = []
      const profile: Array<[number, number]> = [
        [64, -44], [64, 0], [60, 4], [60, 12], [54, 16], [52, 22],
      ]
      for (let i = 0; i <= 8; i++) {
        const a = (i / 8) * (PI * 0.41)
        const r = 52 * cos(a)
        const y = 22 + 44 * sin(a)
        profile.push([max(12, r), y])
      }
      faces.push(
        ...revolvedSolid3D(profile, 22, {
          sweep: tau * 0.72,
          startAngle: 0.45,
          role: 'ink',
          cutRole: 'accent',
          accentBand: (i) => i % 2 === 1 && i > 4 && i < 4 + n,
        }),
      )
      // Pediment portico at front
      faces.push(...box3D([0, -20, 68], [52, 48, 20], { role: 'ink' }))
      for (let c = -2; c <= 2; c++) {
        faces.push(...cylinder3D([c * 11, -44, 78], [c * 11, 2, 78], 3.2, 2.8, 8, { role: 'accent' }))
      }
      return renderScene3D({ faces }, { ...STUDIO, yaw: 0.52, pitch: 0.34 })
    },
  ),

  archStudy(
    'byzantine-pendentive-dome',
    'Byzantine pendentive dome',
    ['byzantine', 'dome', 'vault'],
    ['hagia sophia', 'pendentive', 'spherical triangle'],
    'Circular masonry dome transitioned onto four square corner piers by curved triangular spherical pendentives.',
    'Square plan arched nave surmounted by drum ring, radial window ribs, and shallow central dome.',
    ['Dome ribs', 8, 12, 16],
    (n) => {
      const faces: Face3D[] = []
      // Four corner square piers
      for (const sx of [-42, 42]) {
        for (const sz of [-42, 42]) {
          faces.push(...box3D([sx, -24, sz], [18, 56, 18], { role: 'ink' }))
        }
      }
      // Four spanning semicircular arches
      for (let side = 0; side < 4; side++) {
        const ang = (side * PI) / 2
        faces.push(
          ...sweptTube3D(
            (t) => {
              const a = t * PI
              const u = 42 * cos(a)
              const y = 4 + 34 * sin(a)
              return side % 2 === 0 ? [u, y, side === 0 ? 42 : -42] : [side === 1 ? 42 : -42, y, u]
            },
            () => 5.2,
            14,
            6,
            { role: 'ink', cull: true },
          ),
        )
        void ang
      }
      // Central drum and ribbed dome
      const domeProf: Array<[number, number]> = [[44, 34], [44, 46]]
      for (let i = 1; i <= 6; i++) {
        const a = (i / 6) * (PI * 0.5)
        domeProf.push([44 * cos(a), 46 + 34 * sin(a)])
      }
      faces.push(
        ...revolvedSolid3D(domeProf, n, { role: 'ink', accentBand: (i) => i === 0, cull: true }),
      )
      return renderScene3D({ faces }, { ...STUDIO, yaw: 0.62, pitch: 0.34 })
    },
  ),

  archStudy(
    'japanese-dougong-bracket',
    'Dougong interlocking timber bracket',
    ['timber', 'joinery', 'east-asian'],
    ['dougong', 'tokyō', 'bracket complex'],
    'Nail-free tiered cantilever timber bracket spreading heavy tiled roof eaves outward from a single column.',
    'Stepped corbelled arms (gong) and bearing blocks (dou) stacked orthogonally in rising inverted-pyramid tiers.',
    ['Bracket tiers', 3, 4, 5],
    (n) => {
      const faces: Face3D[] = []
      faces.push(...cylinder3D([0, -56, 0], [0, -18, 0], 13, 12, 12, { role: 'ink' }))
      faces.push(...box3D([0, -14, 0], [32, 10, 32], { role: 'accent' }))
      for (let t = 0; t < n; t++) {
        const y = -4 + t * 14
        const span = 46 + t * 24
        const role = t % 2 === 0 ? 'ink' : 'accent'
        faces.push(...box3D([0, y, 0], [span, 7.5, 11], { role }))
        faces.push(...box3D([0, y + 4, 0], [11, 7.5, span], { role }))
        for (const s of [-1, 1]) {
          faces.push(...box3D([s * (span * 0.44), y + 6, 0], [10, 6.5, 10], { role: 'ink' }))
          faces.push(...box3D([0, y + 10, s * (span * 0.44)], [10, 6.5, 10], { role: 'ink' }))
        }
      }
      return renderScene3D({ faces }, { ...STUDIO, yaw: 0.64, pitch: 0.36 })
    },
  ),

  archStudy(
    'islamic-muqarnas-vault',
    'Muqarnas stalactite tier vault',
    ['islamic', 'geometry', 'vault'],
    ['muqarnas', 'honeycomb vault', 'stalactite'],
    'Stepped geometric niche vault transitioning from an octagonal base upward into an 8-pointed star apex.',
    'Concentric rotated prismatic corbel rings stepping inward to carve prismatic light-catching facets.',
    ['Corbel tiers', 3, 4, 5],
    (n) => {
      const faces: Face3D[] = []
      for (let t = 0; t < n; t++) {
        const r = 64 - t * 12
        const y0 = -36 + t * 18
        const y1 = y0 + 18
        const segs = 8
        const phase = (t % 2) * (PI / segs)
        for (let i = 0; i < segs; i++) {
          const a = phase + (tau * i) / segs
          const cx = r * cos(a)
          const cz = r * sin(a)
          faces.push(...box3D([cx, (y0 + y1) * 0.5, cz], [16 - t * 1.4, 17, 16 - t * 1.4], { role: t === n - 1 ? 'accent' : 'ink' }))
        }
      }
      // Star keystone cupola
      faces.push(...cylinder3D([0, -36 + n * 18, 0], [0, -16 + n * 18, 0], 20, 2, 8, { role: 'accent' }))
      return renderScene3D({ faces }, { ...STUDIO, yaw: 0.54, pitch: 0.46 })
    },
  ),

  archStudy(
    'geodesic-biosphere-dome',
    'Geodesic biosphere dome',
    ['geodesic', 'fuller', 'dome'],
    ['biosphere', 'buckminster fuller', 'dome'],
    'Frequency-2 triangulated icosahedral dome distributing shell stresses uniformly across lightweight struts.',
    'Hemispherical geodesic spaceframe resting on an anchored concrete ring plinth with glazed entry airlock.',
    ['Subdivision', 1, 2, 2],
    (n) => {
      const faces: Face3D[] = [
        ...geodesicSphere3D([0, -12, 0], 66, n === 1 ? 1 : 2, { hemisphere: true, role: 'ink', accentEvery: 7 }),
        ...cylinder3D([0, -22, 0], [0, -12, 0], 68, 66, 20, { role: 'ink' }),
        ...box3D([0, -4, 66], [24, 18, 22], { role: 'accent' }),
      ]
      return renderScene3D({ faces }, { ...STUDIO, yaw: 0.56, pitch: 0.34 })
    },
  ),

  archStudy(
    'diagrid-conical-spire',
    'Diagrid conical supertall spire',
    ['skyscraper', 'diagrid', 'futuristic'],
    ['diagrid', 'gherkin', 'supertall'],
    'Aerodynamic tapering tower whose diagonal steel exoskeleton carries both gravity and lateral wind loads.',
    'Revolved bullet-envelope tower wrapped in counter-rotating left and right helical structural diagrid ribs.',
    ['Helix ribs', 6, 8, 12],
    (n) => {
      const faces: Face3D[] = []
      const prof: Array<[number, number]> = []
      for (let i = 0; i <= 12; i++) {
        const t = i / 12
        const y = -68 + t * 136
        const r = 34 * (1 - 0.18 * (t - 0.32) ** 2) * (1 - 0.72 * Math.pow(t, 2.2))
        prof.push([max(3, r), y])
      }
      faces.push(...revolvedSolid3D(prof, 16, { role: 'ink', accentBand: (i) => i === 11, cull: true }))
      const wires: Wire3D[] = []
      for (let h = 0; h < n; h++) {
        for (const dir of [-1, 1]) {
          const pts: Vec3[] = []
          for (let i = 0; i <= 16; i++) {
            const t = i / 16
            const y = -68 + t * 136
            const r = 35 * (1 - 0.18 * (t - 0.32) ** 2) * (1 - 0.72 * Math.pow(t, 2.2))
            const a = (tau * h) / n + dir * t * 1.9
            pts.push([r * cos(a), y, r * sin(a)])
          }
          wires.push({ pts, role: dir === 1 ? 'accent' : 'ink', stroke: 'fine' })
        }
      }
      return renderScene3D({ faces, wires }, { ...STUDIO, yaw: 0.45, pitch: 0.24 })
    },
  ),

  archStudy(
    'folded-plate-cantilever',
    'Folded-plate origami roof',
    ['origami', 'concrete', 'cantilever'],
    ['folded plate', 'zig-zag roof', 'shell'],
    'Thin corrugated concrete roof achieving long cantilever stiffness through geometric fold depth.',
    'Accordion-creased prismatic shell supported on setback V-shaped structural piers.',
    ['Fold pleats', 4, 6, 8],
    (n) => {
      const faces: Face3D[] = []
      const w = 136
      const d = 84
      for (let i = 0; i < n; i++) {
        const x0 = -w / 2 + (w * i) / n
        const xM = -w / 2 + (w * (i + 0.5)) / n
        const x1 = -w / 2 + (w * (i + 1)) / n
        const peakY = 26
        const valY = 6
        const tipLift = 12
        faces.push(
          { verts: [[x0, valY, -d / 2], [xM, peakY, -d / 2], [xM, peakY + tipLift, d / 2], [x0, valY + 4, d / 2]], role: 'ink' },
          { verts: [[xM, peakY, -d / 2], [x1, valY, -d / 2], [x1, valY + 4, d / 2], [xM, peakY + tipLift, d / 2]], role: i % 2 === 0 ? 'accent' : 'ink' },
        )
      }
      // Supporting columns
      for (const sx of [-42, 42]) {
        faces.push(...cylinder3D([sx, -42, -16], [sx, 14, -22], 5.5, 4.2, 8, { role: 'ink' }))
        faces.push(...cylinder3D([sx, -42, -16], [sx, 14, 6], 5.5, 4.2, 8, { role: 'accent' }))
      }
      return renderScene3D({ faces }, { ...STUDIO, yaw: 0.58, pitch: 0.34 })
    },
  ),

  archStudy(
    'leonardo-reciprocal-bridge',
    'Leonardo reciprocal timber bridge',
    ['timber', 'reciprocal', 'bridge'],
    ['da vinci bridge', 'reciprocal frame', 'self-supporting'],
    'Self-supporting arched bridge woven purely from notched timber poles with zero fasteners or lashings.',
    'Mutually interlocking longitudinal stringers and transverse cross-beams forming a compressive parabolic arch.',
    ['Arch bays', 4, 6, 8],
    (n) => {
      const faces: Face3D[] = []
      for (let i = 0; i < n; i++) {
        const t0 = i / n
        const t1 = (i + 1) / n
        const x0 = -84 + t0 * 168
        const x1 = -84 + t1 * 168
        const y0 = 36 * sin(t0 * PI) - 18
        const y1 = 36 * sin(t1 * PI) - 18
        for (const sz of [-24, 24]) {
          faces.push(...cylinder3D([x0, y0, sz], [x1, y1, sz], 3.8, 3.8, 7, { role: 'ink' }))
        }
        faces.push(...cylinder3D([x0, y0 + 4, -34], [x0, y0 + 4, 34], 3.8, 3.8, 7, { role: i % 2 === 0 ? 'accent' : 'ink' }))
      }
      faces.push(...cylinder3D([84, -14, -34], [84, -14, 34], 3.8, 3.8, 7, { role: 'accent' }))
      return renderScene3D({ faces }, { ...STUDIO, yaw: 0.54, pitch: 0.38 })
    },
  ),

  archStudy(
    'snelson-tensegrity-needle',
    'Snelson tensegrity needle tower',
    ['tensegrity', 'sculpture', 'tension'],
    ['needle tower', 'tensegrity', 'snelson'],
    'Floating compression struts suspended inside a continuous triangulated network of prestressed tension cables.',
    'Stacked 3-strut simplex tensegrity stages twisting alternately upward with no strut-to-strut contact.',
    ['Simplex stages', 2, 3, 4],
    (n) => {
      const faces: Face3D[] = []
      const wires: Wire3D[] = []
      for (let s = 0; s < n; s++) {
        const y0 = -64 + s * 36
        const y1 = y0 + 46
        const r0 = 34 - s * 4.5
        const r1 = 30 - s * 4.5
        const twist = s * 0.55
        const bot: Vec3[] = []
        const top: Vec3[] = []
        for (let k = 0; k < 3; k++) {
          const a0 = twist + (tau * k) / 3
          const a1 = a0 + 2.15
          const p0: Vec3 = [r0 * cos(a0), y0, r0 * sin(a0)]
          const p1: Vec3 = [r1 * cos(a1), y1, r1 * sin(a1)]
          bot.push(p0)
          top.push(p1)
          faces.push(...cylinder3D(p0, p1, 3.2, 2.8, 7, { role: k === 0 ? 'accent' : 'ink' }))
        }
        for (let k = 0; k < 3; k++) {
          wires.push(
            { pts: [bot[k], bot[(k + 1) % 3]], role: 'ink', stroke: 'hairline' },
            { pts: [top[k], top[(k + 1) % 3]], role: 'ink', stroke: 'hairline' },
            { pts: [bot[k], top[(k + 2) % 3]], role: 'accent', stroke: 'hairline', dash: 'dashed' },
          )
        }
      }
      return renderScene3D({ faces, wires }, { ...STUDIO, yaw: 0.44, pitch: 0.24 })
    },
  ),

  archStudy(
    'candela-hypar-shell',
    'Candela hyperbolic paraboloid shell',
    ['concrete', 'shell', 'hypar'],
    ['felix candela', 'hypar', 'saddle shell'],
    'Doubly curved thin-shell concrete saddle constructed entirely from straight-line ruled timber formwork.',
    'Hyperbolic paraboloid z = k(x^2 - y^2) elevated on two opposing low touchdown buttresses.',
    ['Ruled ribs', 10, 14, 18],
    (n) => {
      const faces = parametricSurface3D(
        (u, v) => {
          const x = (u - 0.5) * 124
          const z = (v - 0.5) * 124
          const y = 0.0082 * (x * x - z * z)
          return [x, y, z]
        },
        n,
        n,
        { role: 'ink', accentFn: (u) => Math.round(u * n) % 5 === 0 },
      )
      // Two low abutment pedestals
      faces.push(...box3D([0, -40, -60], [18, 22, 16], { role: 'accent' }))
      faces.push(...box3D([0, -40, 60], [18, 22, 16], { role: 'accent' }))
      return renderScene3D({ faces }, { ...STUDIO, yaw: 0.68, pitch: 0.42 })
    },
  ),

  archStudy(
    'chambord-double-helix-stair',
    'Chambord double-helix staircase',
    ['renaissance', 'staircase', 'helix'],
    ['chambord', 'double helix stair', 'spiral stair'],
    'Intertwined twin stone spiral flights climbing a central lantern core so two people ascend without crossing paths.',
    'Two 180-degree phase-shifted helical treads wrapping a perforated vertical masonry drum.',
    ['Steps per flight', 14, 18, 24],
    (n) => {
      const faces: Face3D[] = []
      faces.push(...cylinder3D([0, -66, 0], [0, 66, 0], 14, 14, 12, { role: 'ink' }))
      for (let h = 0; h < 2; h++) {
        const phase = h * PI
        for (let i = 0; i < n; i++) {
          const t = i / (n - 1)
          const a = phase + t * tau * 1.4
          const y = -58 + t * 116
          const p0: Vec3 = [15 * cos(a), y, 15 * sin(a)]
          const p1: Vec3 = [46 * cos(a), y, 46 * sin(a)]
          faces.push(...cylinder3D(p0, p1, 3.2, 4.2, 6, { role: h === 0 ? 'ink' : 'accent' }))
        }
      }
      return renderScene3D({ faces }, { ...STUDIO, yaw: 0.52, pitch: 0.34 })
    },
  ),

  archStudy(
    'helical-cantilever-stair',
    'Monolithic helical cantilever stair',
    ['modernist', 'staircase', 'sculpture'],
    ['spiral stair', 'cantilever stair', 'helicoid'],
    'Self-supporting sculptural concrete ribbon spiraling upward without any central column or side wall.',
    'Thick helicoidal spine slab carrying radial stepped treads and an extruded outer balustrade ribbon.',
    ['Total turns', 1, 2, 3],
    (n) => {
      const turns = 0.75 + n * 0.35
      const faces = parametricSurface3D(
        (u, v) => {
          const a = u * tau * turns
          const r = 18 + v * 36
          const y = (u - 0.5) * 116
          return [r * cos(a), y, r * sin(a)]
        },
        28,
        5,
        { role: 'ink', accentFn: (u) => Math.round(u * 28) % 6 === 0 },
      )
      faces.push(
        ...sweptTube3D(
          (t) => {
            const a = t * tau * turns
            return [54 * cos(a), (t - 0.5) * 116 + 14, 54 * sin(a)]
          },
          () => 2.6,
          28,
          6,
          { role: 'accent', cull: true },
        ),
      )
      return renderScene3D({ faces }, { ...STUDIO, yaw: 0.5, pitch: 0.34 })
    },
  ),

  archStudy(
    'brise-soleil-fin-facade',
    'Parametric brise-soleil fin facade',
    ['facade', 'parametric', 'solar'],
    ['brise soleil', 'louvers', 'kinetic facade'],
    'Wave-twisted vertical architectural louvers calibrated to block high summer glare while admitting winter light.',
    'Array of rotated shading blades swept across a multi-story glazed curtain-wall frame.',
    ['Louver fins', 10, 14, 18],
    (n) => {
      const faces: Face3D[] = []
      // Backing slab floors
      for (let f = -1; f <= 1; f++) {
        faces.push(...box3D([0, f * 34, -12], [132, 6, 30], { role: 'ink' }))
      }
      for (let i = 0; i < n; i++) {
        const t = i / (n - 1)
        const x = -60 + t * 120
        const ang = 0.35 + 0.75 * sin(t * PI)
        const dx = 12 * sin(ang)
        const dz = 12 * cos(ang)
        const poly: Array<[number, number]> = [
          [x - dx * 0.15, 2], [x + dx, 2 + dz], [x + dx + 2, 2 + dz - 1], [x - dx * 0.15 + 2, 1],
        ]
        faces.push(...extrudedPrism3D(poly, -48, 48, { axis: 'y', role: i % 4 === 0 ? 'accent' : 'ink' }))
      }
      return renderScene3D({ faces }, { ...STUDIO, yaw: 0.56, pitch: 0.28 })
    },
  ),

  archStudy(
    'mero-octahedral-spaceframe',
    'Mero octahedral space-frame deck',
    ['spaceframe', 'truss', 'roof'],
    ['space frame', 'octahedral truss', 'mero'],
    'Two-layer spherical-node steel truss spanning vast column-free exhibition halls in rigid 3D triangulation.',
    'Offset top and bottom square chords laced by diagonal octahedral web struts and cast steel nodes.',
    ['Grid bays', 3, 4, 5],
    (n) => {
      const faces: Face3D[] = []
      const wires: Wire3D[] = []
      const step = 30
      const top: Vec3[][] = []
      const bot: Vec3[][] = []
      for (let r = 0; r <= n; r++) {
        top.push([])
        for (let c = 0; c <= n; c++) {
          top[r].push([(c - n / 2) * step, 14, (r - n / 2) * step])
        }
      }
      for (let r = 0; r < n; r++) {
        bot.push([])
        for (let c = 0; c < n; c++) {
          bot[r].push([(c - (n - 1) / 2) * step, -14, (r - (n - 1) / 2) * step])
        }
      }
      // Top and bottom chords
      for (let r = 0; r <= n; r++) {
        for (let c = 0; c < n; c++) {
          wires.push({ pts: [top[r][c], top[r][c + 1]], role: 'ink', stroke: 'fine' })
          wires.push({ pts: [top[c][r], top[c + 1][r]], role: 'ink', stroke: 'fine' })
        }
      }
      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
          const b = bot[r][c]
          faces.push(...cylinder3D(b, top[r][c], 2.2, 2.2, 5, { role: 'accent' }))
          faces.push(...cylinder3D(b, top[r][c + 1], 2.2, 2.2, 5, { role: 'ink' }))
          faces.push(...cylinder3D(b, top[r + 1][c], 2.2, 2.2, 5, { role: 'ink' }))
          faces.push(...cylinder3D(b, top[r + 1][c + 1], 2.2, 2.2, 5, { role: 'accent' }))
          if (c + 1 < n) wires.push({ pts: [b, bot[r][c + 1]], role: 'accent', stroke: 'fine' })
          if (r + 1 < n) wires.push({ pts: [b, bot[r + 1][c]], role: 'accent', stroke: 'fine' })
        }
      }
      return renderScene3D({ faces, wires }, { ...STUDIO, yaw: 0.62, pitch: 0.44 })
    },
  ),

  archStudy(
    'glulam-gridshell-vault',
    'Timber glulam gridshell vault',
    ['timber', 'gridshell', 'vault'],
    ['gridshell', 'glulam', 'frei otto'],
    'Doubly curved undulating wooden lattice shell formed by bending laminated timber laths into an inverted catenary.',
    'Bi-directional curved timber rib mesh arching gracefully across a sculpted multi-lobe pavilion.',
    ['Rib density', 8, 12, 16],
    (n) => {
      const pt = (u: number, v: number): Vec3 => {
        const x = (u - 0.5) * 140
        const z = (v - 0.5) * 100
        const arch = (1 - (2 * u - 1) ** 2) * (1 - (2 * v - 1) ** 2)
        const wave = 1 + 0.35 * sin(u * PI * 3)
        return [x, -26 + 76 * arch * wave, z]
      }
      const faces = parametricSurface3D(pt, n, n, { role: 'ink', accentFn: (u) => Math.round(u * n) % 6 === 0 })
      return renderScene3D({ faces }, { ...STUDIO, yaw: 0.54, pitch: 0.38 })
    },
  ),

  archStudy(
    'suspension-catenary-tower',
    'Suspension bridge catenary pylon',
    ['bridge', 'suspension', 'infrastructure'],
    ['suspension bridge', 'golden gate', 'catenary'],
    'Twin-legged steel bridge tower suspending dual parabolic main cables and vertical suspender hangers above a deck.',
    'H-frame portal pylon, hyperbolic deck box, catenary suspension cables, and vertical suspender rods.',
    ['Suspenders', 6, 8, 12],
    (n) => {
      const faces: Face3D[] = []
      const wires: Wire3D[] = []
      // Twin portal legs + cross-bracing
      for (const sz of [-24, 24]) {
        faces.push(...box3D([0, 4, sz], [11, 108, 11], { role: 'ink' }))
      }
      for (const y of [-24, 20, 48]) {
        faces.push(...box3D([0, y, 0], [9, 8, 52], { role: 'accent' }))
      }
      // Deck box girder
      faces.push(...box3D([0, -16, 0], [176, 6, 36], { role: 'ink' }))
      // Dual catenary cables + vertical suspenders
      for (const sz of [-22, 22]) {
        const pts: Vec3[] = []
        for (let i = 0; i <= 20; i++) {
          const u = (i / 20) * 2 - 1
          const x = u * 88
          const y = 56 - 58 * (1 - (1 - abs(u)) ** 2)
          pts.push([x, y, sz])
        }
        wires.push({ pts, role: 'accent', stroke: 'fine', emphasis: true })
        for (let k = 1; k < n; k++) {
          const u = (k / n) * 2 - 1
          if (abs(u) < 0.08) continue
          const x = u * 88
          const y = 56 - 58 * (1 - (1 - abs(u)) ** 2)
          wires.push({ pts: [[x, -13, sz], [x, y, sz]], role: 'ink', stroke: 'hairline' })
        }
      }
      return renderScene3D({ faces, wires }, { ...STUDIO, yaw: 0.56, pitch: 0.28 })
    },
  ),

  archStudy(
    'bascule-drawbridge-leaf',
    'Rolling-lift bascule drawbridge',
    ['bridge', 'mechanical', 'infrastructure'],
    ['bascule bridge', 'drawbridge', 'counterweight'],
    'Counterweighted Scherzer steel truss leaf pivoting upward on curved rockers to clear a maritime channel.',
    'Articulated Warren steel truss deck tilted at adjustable clearance angle with rear concrete counterweight.',
    ['Lift angle', 1, 3, 6],
    (n) => {
      const ang = 0.2 + n * 0.14
      const ca = cos(ang), sa = sin(ang)
      const rot = (x: number, y: number, z: number): Vec3 => [-34 + x * ca - y * sa, -12 + x * sa + y * ca, z]
      const faces: Face3D[] = []
      // Fixed masonry abutment pier
      faces.push(...box3D([-52, -32, 0], [42, 42, 44], { role: 'ink' }))
      // Tilted road deck + counterweight block
      const deckPoly: Array<[number, number]> = [[-22, 0], [92, 0], [92, 5], [-22, 5]]
      const deckRot: Array<[number, number]> = deckPoly.map(([x, y]) => [-34 + x * ca - y * sa, -12 + x * sa + y * ca])
      faces.push(...extrudedPrism3D(deckRot, -18, 18, { axis: 'z', role: 'ink' }))
      const cwPoly: Array<[number, number]> = [[-32, -8], [-12, -8], [-12, 16], [-32, 16]]
      const cwRot: Array<[number, number]> = cwPoly.map(([x, y]) => [-34 + x * ca - y * sa, -12 + x * sa + y * ca])
      faces.push(...extrudedPrism3D(cwRot, -16, 16, { axis: 'z', role: 'accent' }))
      // Side truss chords
      for (const sz of [-18, 18]) {
        faces.push(...cylinder3D(rot(0, 24, sz), rot(84, 14, sz), 2.8, 2.4, 6, { role: 'accent' }))
        for (let b = 0; b < 4; b++) {
          const x0 = b * 21
          const x1 = (b + 1) * 21
          faces.push(...cylinder3D(rot(x0, 4, sz), rot(x0 + 10, 22 - b * 2, sz), 2.4, 2.4, 6, { role: 'ink' }))
          faces.push(...cylinder3D(rot(x0 + 10, 22 - b * 2, sz), rot(x1, 4, sz), 2.4, 2.4, 6, { role: 'ink' }))
        }
      }
      return renderScene3D({ faces }, { ...STUDIO, yaw: 0.44, pitch: 0.28 })
    },
  ),

  archStudy(
    'steel-arch-truss-bridge',
    'Through-arch steel river bridge',
    ['bridge', 'truss', 'arch'],
    ['arch bridge', 'sydney harbour bridge', 'steel arch'],
    'Twin parabolic steel truss arches springing from granite abutments to suspend a broad through-deck roadway.',
    'Dual concentric upper/lower arch ribs cross-braced by K-struts with suspended deck hangers.',
    ['Hanger bays', 6, 8, 12],
    (n) => {
      const faces: Face3D[] = []
      const wires: Wire3D[] = []
      faces.push(...box3D([0, -6, 0], [164, 6, 34], { role: 'ink' }))
      for (const sx of [-78, 78]) {
        faces.push(...box3D([sx, -16, 0], [18, 42, 42], { role: 'ink' }))
      }
      for (const sz of [-18, 18]) {
        faces.push(
          ...sweptTube3D((t) => [-74 + t * 148, -28 + 72 * sin(t * PI), sz], () => 3.6, 18, 6, { role: 'ink', cull: true }),
          ...sweptTube3D((t) => [-74 + t * 148, -12 + 78 * sin(t * PI), sz], () => 3.2, 18, 6, { role: 'accent', cull: true }),
        )
        for (let i = 1; i < n; i++) {
          const t = i / n
          const x = -74 + t * 148
          const yLow = -28 + 72 * sin(t * PI)
          const yHi = -12 + 78 * sin(t * PI)
          wires.push({ pts: [[x, yLow, sz], [x, yHi, sz]], role: 'ink', stroke: 'fine' })
          if (yLow > -6) wires.push({ pts: [[x, -6, sz], [x, yLow, sz]], role: 'accent', stroke: 'hairline' })
        }
      }
      return renderScene3D({ faces, wires }, { ...STUDIO, yaw: 0.48, pitch: 0.28 })
    },
  ),

  archStudy(
    'folded-auditorium-shell',
    'Sail-vault acoustic auditorium',
    ['civic', 'shell', 'modernist'],
    ['opera house', 'sail vault', 'concert hall'],
    'Clustered overlapping spherical-section concrete roof sails crowning a terraced harbor podium.',
    'Three nested pointed concrete shell ribs rising sequentially above a broad stepped architectural base.',
    ['Shell ribs', 2, 3, 4],
    (n) => {
      const faces: Face3D[] = []
      faces.push(...box3D([0, -34, 0], [154, 14, 72], { role: 'ink' }))
      for (let s = 0; s < n; s++) {
        const cx = -42 + s * 32
        const h = 44 + (s === 1 ? 26 : s * 10)
        const w = 36 + (s === 1 ? 10 : 0)
        faces.push(
          ...parametricSurface3D(
            (u, v) => {
              const a = (u - 0.5) * 1.4
              const lift = sin(v * PI * 0.85)
              const x = cx + v * w * 0.9 - 14
              const y = -26 + lift * h * cos(a * 0.7)
              const z = 24 * sin(a) * (1 - v * 0.55)
              return [x, y, z]
            },
            10,
            10,
            { role: s === 1 ? 'accent' : 'ink' },
          ),
        )
      }
      return renderScene3D({ faces }, { ...STUDIO, yaw: 0.52, pitch: 0.26 })
    },
  ),

  archStudy(
    'brutalist-waffle-slab',
    'Brutalist coffered waffle slab',
    ['brutalist', 'concrete', 'structural'],
    ['waffle slab', 'coffered ceiling', 'two-way slab'],
    'Two-way reinforced concrete grid slab carving deep square coffers to minimize dead weight across wide spans.',
    'Cutaway isometric structural bay showing deep intersecting rib beams resting on flared mushroom capitals.',
    ['Grid coffers', 3, 4, 5],
    (n) => {
      const faces: Face3D[] = []
      const w = 116
      const step = w / n
      // Top thin deck
      faces.push(...box3D([0, 26, 0], [w, 6, w], { role: 'ink' }))
      // Orthogonal rib beams beneath deck
      for (let i = 0; i <= n; i++) {
        const p = -w / 2 + i * step
        faces.push(...box3D([p, 16, 0], [5.5, 16, w], { role: i === 0 || i === n ? 'accent' : 'ink' }))
        faces.push(...box3D([0, 16, p], [w, 16, 5.5], { role: i === 0 || i === n ? 'accent' : 'ink' }))
      }
      // Four corner support columns with flared capitals
      for (const sx of [-44, 44]) {
        for (const sz of [-44, 44]) {
          faces.push(...cylinder3D([sx, -42, sz], [sx, 2, sz], 7.5, 7.5, 10, { role: 'ink' }))
          faces.push(...cylinder3D([sx, 2, sz], [sx, 12, sz], 7.5, 16, 10, { role: 'accent' }))
        }
      }
      return renderScene3D({ faces }, { ...STUDIO, yaw: 0.64, pitch: 0.34 })
    },
  ),

  archStudy(
    'cyclopean-stepped-ziggurat',
    'Stepped monolithic ziggurat',
    ['ancient', 'monument', 'stepped'],
    ['ziggurat', 'step pyramid', 'temple'],
    'Terraced Mesopotamian mudbrick sanctuary climbing in five battered tiers bisected by triple axial processional stairs.',
    'Stacked tapered square frusta crowned by a summit shrine and symmetrical front monumental stair ramps.',
    ['Terrace tiers', 4, 5, 6],
    (n) => {
      const faces: Face3D[] = []
      for (let t = 0; t < n; t++) {
        const s = 128 - t * 19
        const y = -44 + t * 16
        const poly: Array<[number, number]> = [[-s / 2, -s / 2], [s / 2, -s / 2], [s / 2, s / 2], [-s / 2, s / 2]]
        faces.push(...extrudedPrism3D(poly, y, y + 15, { axis: 'y', taper: 0.9, role: t === n - 1 ? 'accent' : 'ink' }))
      }
      // Central grand stair ramp
      const ramp: Array<[number, number]> = [[-12, 74], [12, 74], [12, 16], [-12, 16]]
      faces.push(...extrudedPrism3D(ramp, -44, -44 + (n - 1) * 14, { axis: 'y', taper: 0.4, role: 'accent' }))
      return renderScene3D({ faces }, { ...STUDIO, yaw: 0.64, pitch: 0.42 })
    },
  ),

  archStudy(
    'ionic-fluted-capital',
    'Ionic fluted column & volutes',
    ['classical', 'column', 'sculpture'],
    ['ionic column', 'volute', 'classical order'],
    'Classical Greek fluted shaft topped by twin spiral volute scrolls, carved echinus molding, and square abacus.',
    'Revolved multi-flute stone shaft carrying coiled parametric 3D spiral scrolls on either flank.',
    ['Shaft flutes', 12, 16, 20],
    (n) => {
      const faces: Face3D[] = []
      // Fluted column shaft
      const shaft = parametricSurface3D(
        (u, v) => {
          const a = u * tau
          const flute = 1 - 0.08 * abs(sin(a * (n / 2)))
          const r = (24 - v * 3) * flute
          return [r * cos(a), -58 + v * 84, r * sin(a)]
        },
        n * 2,
        8,
        { role: 'ink', cull: true },
      )
      faces.push(...shaft)
      // Echinus collar & square abacus slab
      faces.push(...revolvedSolid3D([[21, 24], [28, 30], [26, 36]], 16, { role: 'accent', cull: true }))
      faces.push(...box3D([0, 42, 0], [66, 10, 56], { role: 'ink' }))
      // Twin spiral volute scrolls on left and right
      for (const sx of [-32, 32]) {
        for (const sz of [-18, 18]) {
          faces.push(
            ...sweptTube3D(
              (t) => {
                const a = t * tau * 1.8
                const r = 13 * (1 - t * 0.72)
                return [sx + Math.sign(sx) * r * cos(a) * 0.8, 28 + r * sin(a), sz]
              },
              (t) => 3.2 - t * 1.4,
              20,
              6,
              { role: 'accent', cull: true },
            ),
          )
        }
      }
      return renderScene3D({ faces }, { ...STUDIO, yaw: 0.44, pitch: 0.24 })
    },
  ),

  archStudy(
    'masonry-lighthouse-cutaway',
    'Smeaton dovetailed lighthouse',
    ['maritime', 'tower', 'cutaway'],
    ['eddystone lighthouse', 'lighthouse', 'cutaway'],
    'Wave-deflecting hyperbolic oak-trunk masonry tower sectioned open to expose interior spiral stairs and Fresnel lantern.',
    'Three-quarter revolved flared granite tower with internal floor decks, gallery rail, and cupola beacon.',
    ['Interior decks', 3, 4, 5],
    (n) => {
      const faces: Face3D[] = []
      const prof: Array<[number, number]> = []
      for (let i = 0; i <= 10; i++) {
        const t = i / 10
        const y = -68 + t * 112
        const r = 16 + 24 * Math.pow(1 - t, 2.2)
        prof.push([r, y])
      }
      faces.push(...revolvedSolid3D(prof, 18, { sweep: tau * 0.74, startAngle: 0.5, role: 'ink', cutRole: 'accent' }))
      // Interior decks
      for (let d = 0; d < n; d++) {
        const t = (d + 1) / (n + 1)
        const y = -68 + t * 108
        const r = 14 + 20 * Math.pow(1 - t, 2.2)
        faces.push(...cylinder3D([0, y, 0], [0, y + 3, 0], r, r, 12, { role: 'ink' }))
      }
      // Gallery deck, glazed lantern, and dome cupola
      faces.push(...cylinder3D([0, 44, 0], [0, 49, 0], 23, 23, 14, { role: 'ink' }))
      faces.push(...cylinder3D([0, 49, 0], [0, 68, 0], 14, 14, 12, { role: 'accent' }))
      faces.push(...revolvedSolid3D([[16, 68], [13, 76], [6, 82], [0.5, 86]], 12, { role: 'ink', cull: true }))
      return renderScene3D({ faces }, { ...STUDIO, yaw: 0.48, pitch: 0.24 })
    },
  ),

  archStudy(
    'offshore-wind-jacket-truss',
    'Offshore wind turbine & jacket',
    ['energy', 'offshore', 'truss'],
    ['wind turbine', 'jacket foundation', 'renewable'],
    'Multi-megawatt marine wind turbine perched on a four-legged X-braced subsea steel jacket foundation.',
    'Battered 4-leg tubular offshore jacket, transition piece, tapered tower, nacelle, and three pitched rotor blades.',
    ['Rotor pitch', 0, 2, 6],
    (n) => {
      const faces: Face3D[] = []
      const rotPhase = n * 0.35
      // 4 battered jacket legs + X-bracing
      const legs: Array<[Vec3, Vec3]> = [
        [[-26, -68, -26], [-14, -10, -14]],
        [[26, -68, -26], [14, -10, -14]],
        [[26, -68, 26], [14, -10, 14]],
        [[-26, -68, 26], [-14, -10, 14]],
      ]
      for (const [a, b] of legs) faces.push(...cylinder3D(a, b, 3.0, 2.8, 7, { role: 'ink' }))
      for (let i = 0; i < 4; i++) {
        const [a0, b0] = legs[i]
        const [a1, b1] = legs[(i + 1) % 4]
        faces.push(...cylinder3D(a0, b1, 1.8, 1.8, 5, { role: 'accent' }))
        faces.push(...cylinder3D(a1, b0, 1.8, 1.8, 5, { role: 'accent' }))
      }
      // Transition collar, tapered tower, nacelle
      faces.push(...cylinder3D([0, -12, 0], [0, -2, 0], 14, 11, 10, { role: 'accent' }))
      faces.push(...cylinder3D([0, -2, 0], [0, 56, 0], 8.5, 5.2, 10, { role: 'ink' }))
      faces.push(...box3D([0, 60, -4], [12, 11, 24], { role: 'ink' }))
      // Three slender aerodynamic blades
      for (let b = 0; b < 3; b++) {
        const a = rotPhase + (tau * b) / 3
        const tip: Vec3 = [56 * cos(a), 60 + 56 * sin(a), 10]
        faces.push(...cylinder3D([0, 60, 10], tip, 3.8, 0.8, 6, { role: b === 0 ? 'accent' : 'ink' }))
      }
      return renderScene3D({ faces }, { ...STUDIO, yaw: 0.56, pitch: 0.24 })
    },
  ),
]
