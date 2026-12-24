import type { Mark, Point, Study } from './definition'
import { clampPoint, closedSpline, cubicSpline, dotMark, polyFill, strokeLine, type Vec3 } from './engraving'
import {
  cylinder3D,
  renderScene3D,
  revolvedSolid3D,
  sphere3D,
  sweptTube3D,
  type Face3D,
  type Wire3D,
} from './realism'

const { PI, cos, sin, sqrt, max } = Math
const tau = 2 * PI
const STUDIO = { creaseMode: 'crease' as const, shadow: true, specularRim: true, contrast: 'high' as const }

// NOTE: category is always 'Illustration' so life.test.ts ('Biology'/'Anatomy' = 27) remains invariant!
function botanyStudy(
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
    tags: ['botanical', 'realistic', 'studio-3d', ...tags],
    aliases,
    parameters: [{ key: 'detail', label, min: minV, max: maxV, step: 1, initial }],
    model: ({ detail }) => ({ marks: draw(detail) }),
  }
}

// 1. Fibonacci Golden-Angle Pinecone Scales
function fibonacciPinecone(scales: number): Mark[] {
  const faces: Face3D[] = []
  const ga = PI * (3 - sqrt(5))
  for (let i = 0; i < scales; i++) {
    const t = i / max(1, scales - 1)
    const y = 52 - 104 * t
    const r = 34 * sin(t * PI * 0.92) + 5
    const a = i * ga
    const base: Vec3 = [r * cos(a), y, r * sin(a)]
    const tip: Vec3 = [(r + 12) * cos(a), y - 6, (r + 12) * sin(a)]
    const side1: Vec3 = [(r + 4) * cos(a - 0.25), y + 4, (r + 4) * sin(a - 0.25)]
    const side2: Vec3 = [(r + 4) * cos(a + 0.25), y + 4, (r + 4) * sin(a + 0.25)]
    faces.push({ verts: [base, side1, tip, side2], role: i % 5 === 0 ? 'accent' : 'ink', edge: 'fine' })
  }
  return renderScene3D({ faces }, { ...STUDIO, yaw: 0.45, pitch: 0.28 })
}

// 2. Lotus Perforated Seed-Pod Receptacle Cone
function lotusSeedPod(seeds: number): Mark[] {
  const faces: Face3D[] = [
    ...revolvedSolid3D([[5, -56], [10, -24], [44, 24], [46, 28], [0, 28]], 16, { role: 'ink', accentBand: (i) => i === 2 }),
  ]
  const ga = PI * (3 - sqrt(5))
  for (let i = 0; i < seeds; i++) {
    const r = 34 * sqrt((i + 0.5) / seeds)
    const a = i * ga
    faces.push(...sphere3D([r * cos(a), 29, r * sin(a)], 4.8, 3.2, 4.8, 6, 4, { role: 'accent', cull: true }))
  }
  return renderScene3D({ faces }, { ...STUDIO, yaw: 0.42, pitch: 0.58 })
}

// 3. Monstera Deliciosa Fenestrated Leaf Architecture
function monsteraFenestratedLeaf(fenestrations: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const leaf: Point[] = [[cx, 24], [cx + 68, 48], [cx + 96, 114], [cx + 76, 184], [cx, 218], [cx - 76, 184], [cx - 96, 114], [cx - 68, 48]]
  marks.push(
    closedSpline(leaf, 'ink', { paint: 'fill', tone: 'wash' }),
    closedSpline(leaf, 'ink', { paint: 'stroke' }),
    strokeLine([[cx, 32], [cx, 224]], 'accent', { emphasis: true }),
  )
  for (let i = 0; i < fenestrations; i++) {
    const y = 62 + (122 * i) / max(1, fenestrations - 1)
    const w = 68 * sin(((y - 34) / 184) * PI)
    for (const s of [-1, 1] as const) {
      marks.push(
        strokeLine([[cx, y + 6], [cx + s * w, y - 8]], 'ink', { stroke: 'fine' }),
        closedSpline([[cx + s * (w * 0.42), y - 2], [cx + s * (w * 0.78), y - 8], [cx + s * (w * 0.72), y + 5], [cx + s * (w * 0.4), y + 8]], 'accent', { paint: 'fill', tone: 'mist' }),
      )
    }
  }
  return marks
}

// 4. Nepenthes Carnivorous Pitcher-Plant Cutaway
function nepenthesPitcherCutaway(ribs: number): Mark[] {
  const profile: Array<[number, number]> = [[0, -56], [24, -44], [28, -12], [20, 22], [26, 44], [32, 48]]
  const faces: Face3D[] = [
    ...revolvedSolid3D(profile, 16, { sweep: tau * 0.7, startAngle: 0.45, cutRole: 'accent', accentBand: (i) => i === 4 }),
    // Overhanging operculum lid
    ...sphere3D([12, 64, 0], 24, 5, 18, 10, 5, { role: 'accent', cull: true }),
  ]
  const wires: Wire3D[] = []
  for (let i = 0; i < ribs; i++) {
    const a = (tau * i) / ribs
    wires.push({ pts: [[26 * cos(a), 44, 26 * sin(a)], [32 * cos(a), 48, 32 * sin(a)]], role: 'ink', stroke: 'fine' })
  }
  return renderScene3D({ faces, wires }, { ...STUDIO, yaw: 0.48, pitch: 0.24 })
}

// 5. Venus Flytrap Interlocking Cilia Lobes
function venusFlytrapLobes(cilia: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const lobeL: Point[] = [[cx, 198], [cx - 56, 174], [cx - 76, 114], [cx - 48, 52], [cx - 6, 44], [cx, 198]]
  const lobeR: Point[] = [[cx, 198], [cx + 56, 174], [cx + 76, 114], [cx + 48, 52], [cx + 6, 44], [cx, 198]]
  marks.push(
    closedSpline(lobeL, 'ink', { paint: 'fill', tone: 'wash' }), closedSpline(lobeL, 'ink', { paint: 'stroke' }),
    closedSpline(lobeR, 'ink', { paint: 'fill', tone: 'wash' }), closedSpline(lobeR, 'ink', { paint: 'stroke' }),
    dotMark([cx - 32, 114], 3, 'accent', 'deep'),
    dotMark([cx - 24, 136], 3, 'accent', 'deep'),
    dotMark([cx + 32, 114], 3, 'accent', 'deep'),
    dotMark([cx + 24, 136], 3, 'accent', 'deep'),
  )
  for (let i = 0; i < cilia; i++) {
    const t = (i + 0.5) / cilia
    const a = -PI * 0.45 + PI * 0.9 * t
    const lx = cx - 44 - 30 * cos(a)
    const ly = 114 + 62 * sin(a)
    const rx = cx + 44 + 30 * cos(a)
    marks.push(
      strokeLine([[lx, ly], clampPoint([lx - 24 * cos(a), ly + 10 * sin(a)])], 'accent', { stroke: 'fine' }),
      strokeLine([[rx, ly], clampPoint([rx + 24 * cos(a), ly + 10 * sin(a)])], 'accent', { stroke: 'fine' }),
    )
  }
  return marks
}

// 6. Bird-of-Paradise Strelitzia Spathe & Crest
function strelitziaBirdFlower(sepals: number): Mark[] {
  const marks: Mark[] = []
  // Boat-shaped bract spathe & vertical soaring sepals
  const spathe: Point[] = [[48, 152], [134, 136], [268, 148], [186, 172], [116, 168]]
  marks.push(
    closedSpline(spathe, 'ink', { paint: 'fill', tone: 'shade' }),
    closedSpline(spathe, 'ink', { paint: 'stroke' }),
    strokeLine([[118, 164], [118, 224]], 'ink', { emphasis: true }),
  )
  for (let i = 0; i < sepals; i++) {
    const a = -1.75 + (0.95 * i) / max(1, sepals - 1)
    const bx = 136 + i * 16
    const tip: Point = clampPoint([bx + 106 * cos(a), 144 + 106 * sin(a)])
    const petal: Point[] = [[bx - 8, 144], [bx + 54 * cos(a) - 10, 144 + 54 * sin(a)], tip, [bx + 54 * cos(a) + 10, 144 + 54 * sin(a)], [bx + 8, 144]]
    marks.push(polyFill(petal, i % 2 === 0 ? 'accent' : 'ink', i % 2 === 0 ? 'shade' : 'wash'), strokeLine(petal, 'ink', { closed: true, stroke: 'fine' }))
  }
  return marks
}

// 7. Bilateral Orchid Labellum & Column Symmetry
function orchidBilateralSymmetry(veins: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 122
  const angles = [-PI / 2, -PI / 6, PI / 6, (5 * PI) / 6, (7 * PI) / 6]
  for (const a of angles) {
    const tip: Point = clampPoint([cx + 84 * cos(a), cy + 84 * sin(a)])
    const nx = -sin(a) * 24, ny = cos(a) * 24
    const p: Point[] = [[cx, cy], [cx + 42 * cos(a) + nx, cy + 42 * sin(a) + ny], tip, [cx + 42 * cos(a) - nx, cy + 42 * sin(a) - ny]]
    marks.push(closedSpline(p, 'ink', { paint: 'fill', tone: 'wash' }), closedSpline(p, 'ink', { paint: 'stroke' }))
  }
  // Ornate central labellum lip
  const lip: Point[] = [[cx, cy], [cx + 28, cy + 28], [cx + 20, cy + 72], [cx, cy + 82], [cx - 20, cy + 72], [cx - 28, cy + 28]]
  marks.push(closedSpline(lip, 'accent', { paint: 'fill', tone: 'shade' }), closedSpline(lip, 'accent', { paint: 'stroke' }))
  for (let i = 0; i < veins; i++) {
    const ang = PI * 0.25 + (PI * 0.5 * i) / max(1, veins - 1)
    marks.push(strokeLine([[cx, cy + 6], [cx + 58 * cos(ang), cy + 58 * sin(ang)]], 'ink', { stroke: 'hairline' }))
  }
  return marks
}

// 8. Sunflower Phyllotaxis Golden-Spiral Seed Head
function sunflowerPhyllotaxis(seeds: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  const ga = PI * (3 - sqrt(5))
  const total = seeds * 18
  for (let i = 0; i < total; i++) {
    const r = 84 * sqrt((i + 0.5) / total)
    const a = i * ga
    const x = cx + r * cos(a)
    const y = cy + r * sin(a)
    const accent = i % 13 === 0 || i % 21 === 0
    marks.push(dotMark([x, y], 1.8 + 1.8 * (r / 84), accent ? 'accent' : 'ink', accent ? 'deep' : 'shade'))
  }
  marks.push({ kind: 'circle', center: [cx, cy], radius: 90, role: 'ink', stroke: 'fine' })
  return marks
}

// 9. Dandelion Pappus Aerodynamic Parachute Seed
function dandelionPappusSeed(filaments: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  // Achene seed body + slender beak + radiating pappus vortex crown
  marks.push(
    closedSpline([[cx, 178], [cx + 9, 198], [cx, 222], [cx - 9, 198]], 'ink', { paint: 'fill', tone: 'shade' }),
    strokeLine([[cx, 92], [cx, 182]], 'ink', { emphasis: true }),
    dotMark([cx, 92], 3.5, 'accent', 'deep'),
  )
  for (let i = 0; i < filaments; i++) {
    const a = -PI * 0.88 + (PI * 0.76 * i) / max(1, filaments - 1)
    const tip: Point = clampPoint([cx + 92 * cos(a), 92 + 78 * sin(a)])
    marks.push(cubicSpline([[cx, 92], [cx + 46 * cos(a), 92 + 32 * sin(a) - 8], tip], i % 3 === 0 ? 'accent' : 'ink', { stroke: 'hairline' }))
  }
  return marks
}

// 10. Maple Samara Autorotating Seed Wing
function mapleSamaraWing(veins: number): Mark[] {
  const marks: Mark[] = []
  const wing: Point[] = [[48, 138], [84, 114], [176, 86], [268, 72], [286, 106], [244, 146], [148, 152], [86, 166], [46, 158]]
  marks.push(
    closedSpline(wing, 'ink', { paint: 'fill', tone: 'wash' }),
    closedSpline(wing, 'ink', { paint: 'stroke' }),
    { kind: 'circle', center: [74, 144], radius: 18, role: 'accent', paint: 'fill', tone: 'shade' },
    { kind: 'circle', center: [74, 144], radius: 18, role: 'ink' },
  )
  for (let i = 0; i < veins; i++) {
    const t = i / max(1, veins - 1)
    marks.push(cubicSpline([[90, 138], [174, 102 + 36 * t], [274 - 28 * t, 84 + 54 * t]], i === 0 ? 'accent' : 'ink', { stroke: i === 0 ? 'fine' : 'hairline' }))
  }
  return marks
}

// 11. Giant Redwood Fluted Buttress Trunk Section
function redwoodFlutedTrunk(flutes: number): Mark[] {
  const faces: Face3D[] = []
  const rings = 7
  const segs = flutes * 2
  const grid: Vec3[][] = []
  for (let r = 0; r <= rings; r++) {
    const t = r / rings
    const y = -58 + 116 * t
    const baseR = 46 * Math.exp(-t * 1.1) + 14
    const row: Vec3[] = []
    for (let s = 0; s <= segs; s++) {
      const a = (tau * s) / segs
      const flute = 1 + (0.28 * (1 - t)) * cos(flutes * a)
      row.push([baseR * flute * cos(a), y, baseR * flute * sin(a)])
    }
    grid.push(row)
  }
  for (let r = 0; r < rings; r++) {
    for (let s = 0; s < segs; s++) {
      faces.push({ verts: [grid[r][s], grid[r][s + 1], grid[r + 1][s + 1], grid[r + 1][s]], role: s % 4 === 0 ? 'accent' : 'ink', edge: 'auto' })
    }
  }
  return renderScene3D({ faces }, { ...STUDIO, yaw: 0.46, pitch: 0.24 })
}

// 12. Baobab Bottle-Trunk & Upside-Down Canopy
function baobabBottleTrunk(branches: number): Mark[] {
  const faces: Face3D[] = [
    ...revolvedSolid3D([[34, -56], [28, -20], [30, 12], [20, 34]], 14, { role: 'ink', accentBand: (i) => i === 2 }),
  ]
  for (let i = 0; i < branches; i++) {
    const a = (tau * i) / branches
    const p0: Vec3 = [16 * cos(a), 32, 16 * sin(a)]
    const p1: Vec3 = [44 * cos(a), 54 + (i % 3) * 8, 44 * sin(a)]
    const p2: Vec3 = [62 * cos(a + 0.2), 68, 62 * sin(a + 0.2)]
    faces.push(
      ...cylinder3D(p0, p1, 4.5, 2.5, 6, { role: 'ink' }),
      ...cylinder3D(p1, p2, 2.5, 1, 5, { role: 'accent' }),
    )
  }
  return renderScene3D({ faces }, { ...STUDIO, yaw: 0.45, pitch: 0.22 })
}

// 13. Coastal Mangrove Interlaced Stilt-Root Arch
function mangroveStiltRoots(roots: number): Mark[] {
  const faces: Face3D[] = [
    ...cylinder3D([0, 4, 0], [0, 56, 0], 11, 9, 10, { role: 'ink', capRole: 'accent' }),
  ]
  for (let i = 0; i < roots; i++) {
    const a = (tau * i) / roots
    const h = 4 + (i % 3) * 14
    const rOut = 42 + (i % 2) * 18
    faces.push(
      ...sweptTube3D(
        (t) => [rOut * sin(t * PI * 0.5) * cos(a), h * (1 - t * t) - 52 * t, rOut * sin(t * PI * 0.5) * sin(a)],
        (t) => 3.6 - 1.4 * t,
        12,
        5,
        { role: i % 2 === 0 ? 'accent' : 'ink' },
      ),
    )
  }
  return renderScene3D({ faces }, { ...STUDIO, yaw: 0.48, pitch: 0.24 })
}

// 14. Bamboo Hollow Culm & Nodal Diaphragm Cutaway
function bambooCulmCutaway(nodes: number): Mark[] {
  const faces: Face3D[] = [
    ...revolvedSolid3D([[20, -64], [22, -64], [22, 64], [20, 64]], 16, { sweep: tau * 0.65, startAngle: 0.5, cutRole: 'accent' }),
  ]
  for (let i = 0; i < nodes; i++) {
    const y = -44 + (88 * i) / max(1, nodes - 1)
    faces.push(
      ...cylinder3D([0, y - 2, 0], [0, y + 2, 0], 21, 21, 14, { role: 'accent', capRole: 'accent' }),
      ...revolvedSolid3D([[22, y - 2], [25, y], [22, y + 2]], 14, { role: 'ink' }),
    )
  }
  return renderScene3D({ faces }, { ...STUDIO, yaw: 0.45, pitch: 0.24 })
}

// 15. Ribbed Cacao Pod Longitudinal Section
function cacaoRibbedPod(flutes: number): Mark[] {
  const faces: Face3D[] = []
  const rings = 10
  const segs = flutes * 2
  const grid: Vec3[][] = []
  for (let r = 0; r <= rings; r++) {
    const t = r / rings
    const y = -62 + 124 * t
    const env = 36 * sin(t * PI)
    const row: Vec3[] = []
    for (let s = 0; s <= segs; s++) {
      const a = (tau * s) / segs
      const rad = env * (1 + 0.16 * cos(flutes * a))
      row.push([rad * cos(a), y, rad * sin(a)])
    }
    grid.push(row)
  }
  for (let r = 0; r < rings; r++) {
    for (let s = 0; s < segs; s++) {
      faces.push({ verts: [grid[r][s], grid[r][s + 1], grid[r + 1][s + 1], grid[r + 1][s]], role: s % 2 === 0 ? 'ink' : 'accent', edge: 'auto' })
    }
  }
  return renderScene3D({ faces }, { ...STUDIO, yaw: 0.5, pitch: 0.28 })
}

// 16. Pomegranate Chambered Aril Radial Cross-Section
function pomegranateCrossSection(chambers: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  marks.push(
    { kind: 'circle', center: [cx, cy], radius: 90, role: 'ink', paint: 'fill', tone: 'wash' },
    { kind: 'circle', center: [cx, cy], radius: 90, role: 'ink' },
    { kind: 'circle', center: [cx, cy], radius: 78, role: 'ink', stroke: 'fine' },
  )
  for (let i = 0; i < chambers; i++) {
    const a0 = (tau * i) / chambers
    const aMid = a0 + PI / chambers
    marks.push(strokeLine([[cx, cy], [cx + 78 * cos(a0), cy + 78 * sin(a0)]], 'ink', { stroke: 'fine' }))
    for (let r = 1; r <= 3; r++) {
      const rad = 22 + r * 16
      for (let k = -1; k <= 1; k++) {
        const a = aMid + k * (0.18 / r)
        marks.push(dotMark([cx + rad * cos(a), cy + rad * sin(a)], 5.5 - r * 0.6, 'accent', r === 2 ? 'deep' : 'shade'))
      }
    }
  }
  return marks
}

// 17. Star Anise Eight-Carpel Woody Follicle Star
function starAniseFollicle(carpels: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  for (let i = 0; i < carpels; i++) {
    const a = (tau * i) / carpels
    const nx = -sin(a) * 16, ny = cos(a) * 16
    const tip: Point = [cx + 88 * cos(a), cy + 88 * sin(a)]
    const pod: Point[] = [[cx, cy], [cx + 38 * cos(a) + nx, cy + 38 * sin(a) + ny], tip, [cx + 38 * cos(a) - nx, cy + 38 * sin(a) - ny]]
    marks.push(
      closedSpline(pod, 'ink', { paint: 'fill', tone: 'wash' }),
      closedSpline(pod, 'ink', { paint: 'stroke' }),
      dotMark([cx + 46 * cos(a), cy + 46 * sin(a)], 6.5, 'accent', 'deep'),
    )
  }
  return marks
}

// 18. Opium Poppy Poricidal Seed Capsule Dome
function poppySeedCapsule(rays: number): Mark[] {
  const faces: Face3D[] = [
    ...revolvedSolid3D([[5, -62], [6, -24], [34, 4], [38, 22], [22, 42], [44, 48], [0, 52]], 16, { role: 'ink', accentBand: (i) => i === 4 }),
  ]
  const wires: Wire3D[] = []
  for (let i = 0; i < rays; i++) {
    const a = (tau * i) / rays
    wires.push({ pts: [[0, 52, 0], [42 * cos(a), 48, 42 * sin(a)]], role: 'accent', stroke: 'fine' })
  }
  return renderScene3D({ faces, wires }, { ...STUDIO, yaw: 0.48, pitch: 0.34 })
}

// 19. Amanita Muscaria Lamellar Gills & Volva Cup
function amanitaMushroomGills(gills: number): Mark[] {
  const faces: Face3D[] = [
    ...revolvedSolid3D([[0, 56], [34, 46], [56, 22], [58, 16], [14, 16]], 16, { role: 'accent', accentBand: (i) => i <= 2 }),
    ...revolvedSolid3D([[12, 16], [11, -36], [22, -52], [14, -58], [0, -58]], 14, { role: 'ink' }),
  ]
  const wires: Wire3D[] = []
  for (let i = 0; i < gills; i++) {
    const a = (tau * i) / gills
    wires.push({ pts: [[14 * cos(a), 16, 14 * sin(a)], [56 * cos(a), 16, 56 * sin(a)]], role: 'ink', stroke: 'hairline' })
  }
  return renderScene3D({ faces, wires }, { ...STUDIO, yaw: 0.45, pitch: -0.22 })
}

// 20. Morchella Honeycomb-Pitted Morel Cap
function morelHoneycombCap(cells: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cap: Point[] = [[cx, 24], [cx + 42, 66], [cx + 48, 128], [cx + 28, 162], [cx - 28, 162], [cx - 48, 128], [cx - 42, 66]]
  const stipe: Point[] = [[cx - 20, 160], [cx + 20, 160], [cx + 26, 218], [cx - 26, 218]]
  marks.push(
    closedSpline(cap, 'ink', { paint: 'fill', tone: 'wash' }), closedSpline(cap, 'ink', { paint: 'stroke' }),
    polyFill(stipe, 'ink', 'mist'), strokeLine(stipe, 'ink', { closed: true }),
  )
  const ga = PI * (3 - sqrt(5))
  for (let i = 0; i < cells * 4; i++) {
    const t = (i + 0.5) / (cells * 4)
    const y = 38 + 114 * t
    const maxW = 38 * sin(t * PI)
    const x = cx + maxW * cos(i * ga * 2)
    marks.push(
      { kind: 'circle', center: [x, y], radius: 5.5, role: i % 3 === 0 ? 'accent' : 'ink', paint: 'fill', tone: 'shade' },
      { kind: 'circle', center: [x, y], radius: 5.5, role: 'ink', stroke: 'hairline' },
    )
  }
  return marks
}

// 21. Ramaria Coral-Fungus Dichotomous Branching Tips
function coralFungusBranching(depth: number): Mark[] {
  const marks: Mark[] = []
  const grow = (x: number, y: number, len: number, a: number, d: number) => {
    const nx = x + len * cos(a)
    const ny = y + len * sin(a)
    marks.push(strokeLine([[x, y], clampPoint([nx, ny])], d <= 1 ? 'accent' : 'ink', { stroke: d >= 3 ? undefined : 'fine' }))
    if (d <= 0) {
      marks.push(dotMark([nx, ny], 2.4, 'accent', 'deep'))
      return
    }
    grow(nx, ny, len * 0.72, a - 0.36, d - 1)
    grow(nx, ny, len * 0.72, a + 0.36, d - 1)
  }
  grow(160, 214, 58, -PI / 2, depth)
  return marks
}

// 22. Veiled Lady Stinkhorn (Phallus indusiatus) Lace Skirt
function veiledLadyLaceSkirt(rings: number): Mark[] {
  const faces: Face3D[] = [
    ...revolvedSolid3D([[8, -56], [10, 26], [24, 34], [14, 56], [0, 62]], 14, { role: 'ink', accentBand: (i) => i >= 2 }),
  ]
  const wires: Wire3D[] = []
  const segs = 14
  for (let r = 0; r < rings; r++) {
    const t0 = r / rings
    const t1 = (r + 1) / rings
    const y0 = 26 - 78 * t0
    const y1 = 26 - 78 * t1
    const rad0 = 18 + 38 * t0
    const rad1 = 18 + 38 * t1
    for (let s = 0; s < segs; s++) {
      const a0 = (tau * (s + (r % 2) * 0.5)) / segs
      const a1 = a0 + tau / (segs * 2)
      wires.push(
        { pts: [[rad0 * cos(a0), y0, rad0 * sin(a0)], [rad1 * cos(a1), y1, rad1 * sin(a1)]], role: 'accent', stroke: 'hairline' },
        { pts: [[rad0 * cos(a0), y0, rad0 * sin(a0)], [rad1 * cos(a0 - tau / (segs * 2)), y1, rad1 * sin(a0 - tau / (segs * 2))]], role: 'accent', stroke: 'hairline' },
      )
    }
  }
  return renderScene3D({ faces, wires }, { ...STUDIO, yaw: 0.45, pitch: 0.24 })
}

// 23. Turkey-Tail Bracket Polypore Concentric Growth Fans
function bracketPolyporeFans(rings: number): Mark[] {
  const marks: Mark[] = []
  const drawFan = (cx: number, cy: number, maxR: number, dir: number) => {
    for (let r = rings; r >= 1; r--) {
      const rad = (maxR * r) / rings
      const arc = Array.from({ length: 24 }, (_, i): Point => {
        const a = -PI * 0.92 + (PI * 0.84 * i) / 23
        return clampPoint([cx + rad * cos(a), cy + dir * rad * 0.72 * sin(a)])
      })
      marks.push(
        polyFill([[cx, cy], ...arc], r % 2 === 0 ? 'accent' : 'ink', r % 3 === 0 ? 'shade' : 'wash'),
        strokeLine(arc, 'ink', { stroke: r === rings ? undefined : 'hairline' }),
      )
    }
  }
  drawFan(116, 154, 78, 1)
  drawFan(208, 178, 72, 1)
  drawFan(164, 118, 84, 1)
  return marks
}

// 24. Moss Sporophyte Hygroscopic Peristome Teeth Crown
function mossPeristomeTeeth(teeth: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  marks.push(
    { kind: 'circle', center: [cx, cy], radius: 88, role: 'ink', paint: 'fill', tone: 'mist' },
    { kind: 'circle', center: [cx, cy], radius: 88, role: 'ink' },
  )
  for (let i = 0; i < teeth; i++) {
    const a = (tau * i) / teeth
    const da = PI / teeth
    const p0: Point = [cx + 86 * cos(a - da * 0.8), cy + 86 * sin(a - da * 0.8)]
    const p1: Point = [cx + 86 * cos(a + da * 0.8), cy + 86 * sin(a + da * 0.8)]
    const tip: Point = [cx + 22 * cos(a), cy + 22 * sin(a)]
    marks.push(polyFill([p0, p1, tip], i % 2 === 0 ? 'accent' : 'ink', 'shade'), strokeLine([p0, tip, p1], 'ink', { stroke: 'fine' }))
  }
  return marks
}

// 25. Windswept Coastal Juniper Bonsai Silhouette
function juniperBonsaiCanopy(pads: number): Mark[] {
  const marks: Mark[] = []
  // Rectangular ceramic tokoname bonsai tray + sinuous shari trunk + cloud foliage pads
  marks.push(
    polyFill([[94, 194], [226, 194], [214, 218], [106, 218]], 'ink', 'shade'),
    strokeLine([[94, 194], [226, 194], [214, 218], [106, 218]], 'ink', { closed: true }),
    cubicSpline([[148, 194], [116, 154], [156, 118], [134, 84], [186, 56]], 'ink', { emphasis: true }),
  )
  for (let i = 0; i < pads; i++) {
    const t = i / max(1, pads - 1)
    const cx = 96 + 136 * t
    const cy = 132 - 72 * sin(t * PI * 0.85)
    const rx = 28 + (i % 2) * 10
    const ry = 12 + (i % 2) * 4
    const cloud = Array.from({ length: 16 }, (_, k): Point => clampPoint([cx + rx * cos((tau * k) / 16), cy + ry * sin((tau * k) / 16)]))
    marks.push(closedSpline(cloud, 'accent', { paint: 'fill', tone: i % 2 === 0 ? 'shade' : 'wash' }), closedSpline(cloud, 'ink', { paint: 'stroke', stroke: 'fine' }))
  }
  return marks
}

export const STUDIO_BOTANY_STUDIES: readonly Study[] = [
  botanyStudy('fibonacci-pinecone-scales', 'Fibonacci golden-angle pinecone', ['phyllotaxis', 'polyhedra'], ['pinecone', 'parastichy', 'golden angle'], 'Shaded 3D conifer cone packing woody bract scales at the 137.5° golden angle to reveal intersecting Fibonacci parastichy spirals.', 'N overlapping 3D diamond scales spiraled around an ovoid cone core with cast shadow.', ['Cone scales', 32, 48, 64], fibonacciPinecone),
  botanyStudy('lotus-seed-pod', 'Lotus perforated seed receptacle', ['phyllotaxis', 'seed'], ['Nelumbo', 'lotus pod', 'seed chambers'], 'Shaded 3D conical lotus receptacle dimpled with golden-angle cavities cradling ovoid dark seeds across its flat top.', 'Revolved conical receptacle housing N golden-angle spherical seeds in upper perspective.', ['Seed count', 10, 18, 26], lotusSeedPod),
  botanyStudy('monstera-fenestrated-leaf', 'Monstera fenestrated leaf veins', ['foliage', 'morphology'], ['Monstera deliciosa', 'leaf fenestration', 'Swiss cheese plant'], 'Bilateral botanical plate of a tropical Monstera leaf split by aerodynamic wind-relieving fenestrations between primary veins.', 'Heart-shaped closed spline lamina penetrated by N bilateral fenestration slots.', ['Fenestrations', 3, 5, 7], monsteraFenestratedLeaf),
  botanyStudy('nepenthes-pitcher-cutaway', 'Nepenthes pitcher-plant cutaway', ['carnivorous', 'cutaway'], ['pitcher plant', 'Nepenthes', 'peristome'], 'Shaded 3D cutaway of a tropical carnivorous pitcher exposing its ribbed slippery peristome collar and overhanging rain-shield lid.', '250° revolved pitcher vessel with ribbed rim collar and suspended operculum canopy.', ['Peristome ribs', 10, 16, 24], nepenthesPitcherCutaway),
  botanyStudy('venus-flytrap-lobes', 'Venus flytrap trigger-hair lobes', ['carnivorous', 'biomechanics'], ['Dionaea', 'Venus flytrap', 'snap buckling'], 'Snap-buckling bilobed carnivorous trap lined with interlocking marginal cilia and sensitive interior mechanoreceptor trigger hairs.', 'Paired hinged lobes fringed by N radial marginal teeth and central trigger-hair dots.', ['Marginal cilia', 6, 10, 14], venusFlytrapLobes),
  botanyStudy('strelitzia-bird-flower', 'Bird-of-paradise Strelitzia crest', ['floral', 'morphology'], ['Strelitzia', 'bird of paradise', 'spathe'], 'Architectural botanical profile of a crane-flower unfurling erect pointed sepals upward from a boat-shaped horizontal bract spathe.', 'Horizontal bract hull launching N radiating angular dorsal sepals.', ['Crest sepals', 3, 5, 7], strelitziaBirdFlower),
  botanyStudy('orchid-bilateral-symmetry', 'Bilateral orchid labellum plate', ['floral', 'symmetry'], ['orchidaceae', 'zygomorphic flower', 'labellum'], 'Zygomorphic botanical plate of an orchid bloom balancing five radiating tepals around an ornate veined central landing labellum.', 'Five closed-spline tepals framing a veined central labellum lip.', ['Labellum veins', 3, 5, 8], orchidBilateralSymmetry),
  botanyStudy('sunflower-phyllotaxis', 'Sunflower Vogel spiral head', ['phyllotaxis', 'mathematics'], ['Vogel model', 'sunflower seeds', 'Fibonacci spiral'], 'Vogel’s equal-area golden-angle floret packing r = c√n highlighting intersecting 13- and 21-spiral Fibonacci parastichies.', 'N×18 seeds placed at polar golden-angle coordinates with Fibonacci index highlights.', ['Seed density', 4, 8, 12], sunflowerPhyllotaxis),
  botanyStudy('dandelion-pappus-seed', 'Dandelion pappus vortex seed', ['seed', 'fluid-dynamics'], ['Taraxacum', 'dandelion parachute', 'separated vortex ring'], 'Aerodynamic seed parachute suspending an achene beneath porous radial pappus bristles that stabilize a separated vortex ring in flight.', 'Spindle achene, beak stalk and N arched radial pappus filaments.', ['Pappus hairs', 12, 20, 30], dandelionPappusSeed),
  botanyStudy('maple-samara-wing', 'Maple samara autorotating wing', ['seed', 'fluid-dynamics'], ['maple helicopter', 'samara', 'leading-edge vortex'], 'Single-bladed botanical rotor seed whose thick leading edge generates a stable leading-edge vortex during gentle autorotation.', 'Weighted nutlet anchor tapering into a curved samara wing veined by N structural ribs.', ['Wing veins', 4, 7, 11], mapleSamaraWing),
  botanyStudy('redwood-fluted-trunk', 'Giant redwood fluted buttress', ['trees', 'architecture'], ['Sequoia', 'fluted trunk', 'root buttress'], 'Shaded 3D basal flare of a coast redwood trunk deeply fluted into structural load-bearing root buttresses.', 'Parametric tapering 3D fluted trunk surface with N vertical buttress ridges.', ['Trunk flutes', 5, 8, 12], redwoodFlutedTrunk),
  botanyStudy('baobab-bottle-trunk', 'Baobab bottle-trunk & canopy', ['trees', 'morphology'], ['Adansonia', 'baobab', 'water storage trunk'], 'Shaded 3D succulent bottle-trunk African baobab radiating gnarled root-like crown branches against an arid skyline.', 'Revolved swollen trunk cylinder branching into N two-stage spreading canopy limbs.', ['Crown limbs', 5, 8, 12], baobabBottleTrunk),
  botanyStudy('mangrove-stilt-roots', 'Mangrove interlaced stilt roots', ['trees', 'marine'], ['Rhizophora', 'mangrove prop roots', 'tidal lattice'], 'Shaded 3D coastal mangrove trunk elevated above tidal surge on an arching cage of aerial prop roots.', 'Central trunk elevated by N Bishop-swept arching prop roots descending into the mud.', ['Prop roots', 5, 8, 12], mangroveStiltRoots),
  botanyStudy('bamboo-culm-cutaway', 'Bamboo culm nodal cutaway', ['trees', 'materials'], ['bamboo', 'hollow culm', 'nodal diaphragm'], 'Longitudinal 3D cutaway of a giant bamboo stalk exposing hollow tubular internodes stiffened by transverse nodal diaphragms.', '235° cutaway cylindrical culm subdivided internally by N solid nodal plates.', ['Nodal rings', 3, 4, 6], bambooCulmCutaway),
  botanyStudy('cacao-ribbed-pod', 'Ribbed cacao pod 3D surface', ['seed', 'morphology'], ['Theobroma cacao', 'cacao pod', 'fluted fruit'], 'Shaded 3D fluted ellipsoidal tropical cacao pod sculpted with alternating deep longitudinal ridges.', 'Parametric 3D sin-enveloped ellipsoid modulated by N harmonic longitudinal flutes.', ['Pod flutes', 5, 8, 10], cacaoRibbedPod),
  botanyStudy('pomegranate-cross-section', 'Pomegranate radial aril section', ['seed', 'symmetry'], ['Punica granatum', 'pomegranate', 'radial carpels'], 'Equatorial cross-section of a pomegranate revealing papery white septa dividing jewel-like aril seed chambers.', 'Concentric rind divided into N radial carpels packed with tiered seed dots.', ['Fruit carpels', 4, 6, 8], pomegranateCrossSection),
  botanyStudy('star-anise-follicle', 'Star anise eight-carpel star', ['seed', 'symmetry'], ['Illicium verum', 'star anise', 'woody follicle'], 'Top-down botanical study of a woody star-anise fruit radiating boat-shaped seed follicles in crisp rotational symmetry.', 'N symmetric closed-spline follicle pods each cradling a glossy central seed.', ['Seed carpels', 6, 8, 10], starAniseFollicle),
  botanyStudy('poppy-seed-capsule', 'Poppy poricidal capsule dome', ['seed', 'morphology'], ['Papaver', 'poppy head', 'stigmatic disc'], 'Shaded 3D urn-shaped poppy seed head crowned by a flat radially rayed stigmatic roof sheltering pepper-shaker pores.', 'Revolved urn capsule capped by a fluted stigmatic disc with N radial rays.', ['Disc rays', 8, 12, 16], poppySeedCapsule),
  botanyStudy('amanita-mushroom-gills', 'Amanita lamellar gills & volva', ['mycology', 'fungi'], ['Amanita muscaria', 'mushroom gills', 'basidiomycete'], 'Low-angle 3D study looking up beneath a domed Amanita cap to inspect its radiating spore-bearing lamellar gills and bulbous volva.', 'Revolved domed cap and bulbous stem exposing N radial underside gill plates.', ['Underside gills', 14, 22, 32], amanitaMushroomGills),
  botanyStudy('morel-honeycomb-cap', 'Morchella honeycomb morel cap', ['mycology', 'fungi'], ['morel mushroom', 'Morchella', 'honeycomb pits'], 'Conical fruiting body of a true morel mushroom sculpted with dense irregular honeycomb spore-bearing alveoli.', 'Ovoid cap populated with N×4 golden-angle pitted honeycomb rings atop a hollow stipe.', ['Pit density', 5, 9, 13], morelHoneycombCap),
  botanyStudy('coral-fungus-branching', 'Ramaria coral-fungus branches', ['mycology', 'fractals'], ['Ramaria', 'coral fungus', 'dichotomous branching'], 'Recursive dichotomous branching silhouette of a forest coral fungus dividing repeatedly into delicate glowing spore tips.', 'Recursive binary branching tree of depth N terminating in accented apical tips.', ['Branch depth', 3, 5, 6], coralFungusBranching),
  botanyStudy('veiled-lady-lace-skirt', 'Veiled-lady mushroom lace net', ['mycology', 'fungi'], ['Phallus indusiatus', 'bamboo fungus', 'indusium lace'], 'Shaded 3D tropical stinkhorn mushroom draping an intricate diamond-meshed conical lace indusium veil around its stalk.', 'Revolved stalk and gleba cap draped by an N-tier conical diamond lattice net.', ['Lace tiers', 4, 6, 9], veiledLadyLaceSkirt),
  botanyStudy('bracket-polypore-fans', 'Turkey-tail polypore growth fans', ['mycology', 'fungi'], ['Trametes versicolor', 'bracket fungus', 'growth zones'], 'Overlapping tiered semicircular shelf-fungus brackets banded by N alternating concentric seasonal growth zones.', 'Three staggered fan clusters each composed of N concentric banded growth arcs.', ['Growth zones', 4, 6, 9], bracketPolyporeFans),
  botanyStudy('moss-peristome-teeth', 'Moss hygroscopic peristome ring', ['mycology', 'symmetry'], ['bryophyte', 'peristome teeth', 'spore dispersal'], 'Microscopic top view of a moss spore-capsule mouth ringed by inward-pointing hygroscopic teeth that flex with humidity.', 'Circular capsule rim projecting N radially symmetric pointed hygroscopic teeth.', ['Peristome teeth', 8, 16, 24], mossPeristomeTeeth),
  botanyStudy('juniper-bonsai-canopy', 'Windswept juniper bonsai pads', ['trees', 'illustration'], ['bonsai', 'juniper', 'cloud canopy'], 'Minimalist windswept juniper bonsai rooted in a shallow ceramic tray beneath sculpted floating cloud foliage pads.', 'Rectangular bonsai pot, sinuous trunk spline and N layered cloud foliage pads.', ['Foliage pads', 3, 5, 7], juniperBonsaiCanopy),
]
