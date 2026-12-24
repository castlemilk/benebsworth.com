import type { Mark, Point, Study } from './definition'
import { clampPoint, closedSpline, dotMark, polyFill, strokeLine } from './engraving'

const { PI, cos, sin, max, sqrt } = Math
const tau = 2 * PI

const iso = (x: number, y: number, z: number, cx = 160, cy = 190): Point => clampPoint([cx + (x - y) * 0.866, cy + (x + y) * 0.42 - z])

function archStudy(
  id: string,
  title: string,
  tags: string[],
  aliases: string[],
  description: string,
  basis: string,
  [label, minV, initial, maxV]: [string, number, number, number],
  draw: (n: number) => Mark[],
  provenance: Study['provenance'] = 'illustrative',
): Study {
  return {
    id,
    title,
    category: 'Illustration',
    provenance,
    description,
    basis,
    tags: ['scifi', 'futuristic', 'architecture', ...tags],
    aliases,
    parameters: [{ key: 'detail', label, min: minV, max: maxV, step: 1, initial }],
    model: ({ detail }) => ({ marks: draw(detail) }),
  }
}

// 1. Cybernetic Brutalist Torii Portal
function cyberToriiPortal(waves: number): Mark[] {
  const marks: Mark[] = []
  // Swept monolithic top lintel + twin inclined concrete pylons
  const kasagi: Point[] = [[36, 42], [284, 42], [268, 62], [52, 62]]
  const nuki: Point[] = [[58, 82], [262, 82], [262, 96], [58, 96]]
  const leftP: Point[] = [[86, 62], [108, 62], [100, 214], [74, 214]]
  const rightP: Point[] = [[212, 62], [234, 62], [246, 214], [220, 214]]
  marks.push(
    polyFill(leftP, 'ink', 'shade'),
    polyFill(rightP, 'ink', 'shade'),
    polyFill(nuki, 'ink', 'wash'),
    polyFill(kasagi, 'ink', 'deep'),
    strokeLine(leftP, 'ink', { closed: true }),
    strokeLine(rightP, 'ink', { closed: true }),
    strokeLine(nuki, 'ink', { closed: true }),
    strokeLine(kasagi, 'ink', { closed: true }),
  )
  // Shimmering holographic energy portal field inside the gate
  for (let i = 1; i <= waves; i++) {
    const r = (i * 48) / waves
    marks.push({ kind: 'circle', center: [160, 152], radius: r, role: 'accent', stroke: i === 1 ? 'fine' : 'hairline', dash: i % 2 === 0 ? 'dashed' : undefined })
  }
  return marks
}

// 2. Orbital Spaceport Launch Gantry Tower
function spaceportGantry(levels: number): Mark[] {
  const marks: Mark[] = []
  // Lattice launch tower on left + umbilical swing arms + poised starship on right
  marks.push(strokeLine([[64, 214], [64, 26]], 'ink'), strokeLine([[106, 214], [106, 26]], 'ink'))
  for (let i = 0; i < levels; i++) {
    const y0 = 214 - (188 * i) / levels
    const y1 = 214 - (188 * (i + 1)) / levels
    marks.push(
      strokeLine([[64, y0], [106, y0]], 'ink', { stroke: 'hairline' }),
      strokeLine([[64, y0], [106, y1]], 'ink', { stroke: 'hairline' }),
      strokeLine([[106, y0], [64, y1]], 'ink', { stroke: 'hairline' }),
    )
    if (i > 1 && i % 2 === 0) marks.push(strokeLine([[106, y1], [186, y1]], 'accent', { stroke: 'fine' }))
  }
  // Slender stainless launch vehicle on pad
  const rocket: Point[] = [[204, 34], [220, 74], [220, 206], [188, 206], [188, 74]]
  marks.push(polyFill(rocket, 'ink', 'wash'), strokeLine(rocket, 'ink', { closed: true }))
  marks.push(strokeLine([[42, 214], [278, 214]], 'ink'))
  return marks
}

// 3. Solarpunk Terraced Geodesic Biosphere Dome
function solarpunkDome(rings: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const base = 196
  const R = 98
  const dome = Array.from({ length: 48 }, (_, i): Point => [cx + R * cos(PI + (PI * i) / 47), base + R * sin(PI + (PI * i) / 47)])
  marks.push(polyFill([...dome, [cx + R, base], [cx - R, base]], 'ink', 'mist'), strokeLine(dome, 'ink'))
  // Geodesic rib meridians + internal green terrace decks
  for (let i = 1; i < rings; i++) {
    const f = -1 + (2 * i) / rings
    const rib = Array.from({ length: 24 }, (_, j): Point => {
      const a = PI + (PI * j) / 23
      return [cx + R * f * cos(a), base + R * sin(a)]
    })
    marks.push(strokeLine(rib, 'guide', { stroke: 'hairline' }))
  }
  for (let t = 1; t <= 4; t++) {
    const y = base - t * 20
    const hw = sqrt(max(0, R * R - (base - y) * (base - y))) - 4
    marks.push(strokeLine([[cx - hw, y], [cx + hw, y]], t % 2 === 0 ? 'accent' : 'ink', { stroke: 'fine' }))
  }
  // Central wind-turbine spire rising above dome apex
  marks.push(strokeLine([[cx, base - R], [cx, 38]], 'accent', { stroke: 'fine' }))
  for (let b = 0; b < 3; b++) {
    const a = -PI / 2 + (tau * b) / 3 + 0.3
    marks.push(strokeLine([[cx, 44], [cx + 22 * cos(a), 44 + 22 * sin(a)]], 'accent', { stroke: 'fine' }))
  }
  return marks
}

// 4. Cutaway Subterranean Bunker Vault Silo
function subterraneanVault(decks: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  // Ground surface strata line + blast hatch cap
  marks.push(strokeLine([[24, 34], [296, 34]], 'ink'))
  marks.push(polyFill([[cx - 54, 24], [cx + 54, 24], [cx + 62, 34], [cx - 62, 34]], 'accent', 'shade'), strokeLine([[cx - 54, 24], [cx + 54, 24], [cx + 62, 34], [cx - 62, 34]], 'ink', { closed: true }))
  // Cylindrical deep-earth shaft walls
  const shaft: Point[] = [[cx - 56, 34], [cx + 56, 34], [cx + 56, 214], [cx - 56, 214]]
  marks.push(polyFill(shaft, 'ink', 'mist'), strokeLine(shaft, 'ink', { closed: true }))
  // Central elevator core + radial subterranean habitat decks
  marks.push(strokeLine([[cx - 10, 34], [cx - 10, 214]], 'accent', { stroke: 'fine' }), strokeLine([[cx + 10, 34], [cx + 10, 214]], 'accent', { stroke: 'fine' }))
  for (let i = 1; i <= decks; i++) {
    const y = 34 + (176 * i) / (decks + 1)
    marks.push(strokeLine([[cx - 56, y], [cx + 56, y]], 'ink', { stroke: 'fine' }))
    // Surrounding bedrock geological contour ticks
    marks.push(strokeLine([[28, y], [cx - 64, y]], 'guide', { stroke: 'hairline', dash: 'dotted' }), strokeLine([[cx + 64, y], [292, y]], 'guide', { stroke: 'hairline', dash: 'dotted' }))
  }
  return marks
}

// 5. Floating Tensegrity Needle Spire
function tensegritySpire(tiers: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const hTier = 180 / tiers
  for (let i = 0; i < tiers; i++) {
    const y0 = 212 - i * hTier
    const y1 = y0 - hTier * 1.18
    const w = 52 - i * (28 / tiers)
    const dir = i % 2 === 0 ? 1 : -1
    // Floating heavy diagonal compression struts
    marks.push(
      strokeLine([[cx - dir * w, y0], [cx + dir * w * 0.72, y1]], 'ink', { emphasis: true }),
      strokeLine([[cx + dir * w, y0], [cx - dir * w * 0.72, y1]], 'ink', { emphasis: true }),
      // Hairline tensile steel suspension cables
      strokeLine([[cx - w, y0], [cx - w * 0.72, y1]], 'accent', { stroke: 'hairline' }),
      strokeLine([[cx + w, y0], [cx + w * 0.72, y1]], 'accent', { stroke: 'hairline' }),
      strokeLine([[cx - w * 0.72, y1], [cx + w * 0.72, y1]], 'accent', { stroke: 'hairline' }),
    )
  }
  return marks
}

// 6. Ruled Doubly-Curved Hyperboloid Lattice Shell
function hyperboloidShell(rulings: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const rTop = 58
  const rBot = 78
  const yTop = 30
  const yBot = 210
  for (let i = 0; i < rulings; i++) {
    const a0 = (tau * i) / rulings
    const a1 = a0 + 1.18
    const a2 = a0 - 1.18
    const pTop: Point = [cx + rTop * cos(a0), yTop + 14 * sin(a0)]
    const pBot1: Point = [cx + rBot * cos(a1), yBot + 18 * sin(a1)]
    const pBot2: Point = [cx + rBot * cos(a2), yBot + 18 * sin(a2)]
    marks.push(strokeLine([pTop, pBot1], i % 4 === 0 ? 'accent' : 'ink', { stroke: 'hairline' }))
    marks.push(strokeLine([pTop, pBot2], 'ink', { stroke: 'hairline' }))
  }
  return marks
}

// 7. Twisted Möbius Architectural Skybridge
function mobiusBridge(ribs: number): Mark[] {
  const marks: Mark[] = []
  const cy = 120
  const top: Point[] = []
  const bot: Point[] = []
  for (let i = 0; i <= ribs; i++) {
    const t = i / ribs
    const x = 28 + 264 * t
    const arch = -52 * sin(t * PI)
    const twist = t * PI
    const hw = 26 * cos(twist)
    const hh = 18 * sin(twist)
    const pA = clampPoint([x, cy + arch - hw])
    const pB = clampPoint([x + hh * 0.4, cy + arch + hw])
    top.push(pA)
    bot.push(pB)
    marks.push(strokeLine([pA, pB], i % 4 === 0 ? 'accent' : 'ink', { stroke: 'hairline' }))
  }
  marks.push(strokeLine(top, 'ink'), strokeLine(bot, 'accent', { stroke: 'fine' }))
  return marks
}

// 8. Organic Diagrid Skyscraper Exoskeleton
function diagridTower(bays: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  // Tapered aerodynamic supertall silhouette
  const left = Array.from({ length: bays + 1 }, (_, i): Point => {
    const t = i / bays
    return [cx - (54 * (1 - 0.58 * t * t) + 12 * sin(t * PI)), 214 - 188 * t]
  })
  const right = left.map(([x, y]): Point => [2 * cx - x, y])
  marks.push(polyFill([...left, ...right.slice().reverse()], 'ink', 'mist'))
  marks.push(strokeLine(left, 'ink'), strokeLine(right, 'ink'))
  for (let i = 0; i < bays; i++) {
    marks.push(
      strokeLine([left[i], right[i + 1]], i % 3 === 0 ? 'accent' : 'ink', { stroke: 'hairline' }),
      strokeLine([right[i], left[i + 1]], i % 3 === 0 ? 'accent' : 'ink', { stroke: 'hairline' }),
    )
  }
  return marks
}

// 9. Cantilevered Brutalist Cliffside Observatory
function cliffObservatory(struts: number): Mark[] {
  const marks: Mark[] = []
  // Stepped geological cliff profile on left
  const cliff: Point[] = [[24, 26], [122, 26], [122, 118], [94, 154], [64, 214], [24, 214]]
  marks.push(polyFill(cliff, 'ink', 'shade'), strokeLine(cliff, 'ink', { closed: true }))
  // Dramatic cantilevered concrete deck jutting over the abyss
  const wing: Point[] = [[84, 62], [286, 62], [264, 112], [116, 112]]
  marks.push(polyFill(wing, 'ink', 'wash'), strokeLine(wing, 'ink', { closed: true }))
  // Panoramic observation window band + diagonal structural support struts
  marks.push(polyFill([[144, 72], [276, 72], [268, 92], [144, 92]], 'accent', 'wash'), strokeLine([[144, 72], [276, 72], [268, 92], [144, 92]], 'accent', { closed: true, stroke: 'fine' }))
  for (let i = 1; i <= struts; i++) {
    const x = 136 + (116 * i) / (struts + 1)
    marks.push(strokeLine([[x, 112], [108, 134 + i * 14]], 'ink', { stroke: 'fine' }))
  }
  return marks
}

// 10. Slotted Cooling-Fin Data Citadel Pyramid
function pyramidDataCitadel(fins: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const outer: Point[] = [[cx, 28], [282, 206], [38, 206]]
  marks.push(polyFill(outer, 'ink', 'wash'), strokeLine(outer, 'ink', { closed: true }))
  for (let i = 1; i <= fins; i++) {
    const f = i / (fins + 1)
    const y = 28 + 178 * f
    const hw = 122 * f
    marks.push(strokeLine([[cx - hw, y], [cx + hw, y]], i % 2 === 0 ? 'accent' : 'ink', { stroke: 'fine' }))
  }
  // Vertical core data laser beam
  marks.push(strokeLine([[cx, 206], [cx, 12]], 'accent', { emphasis: true }))
  return marks
}

// 11. Clustered Hexagonal Hive Arcology
function hexHiveArcology(cells: number): Mark[] {
  const marks: Mark[] = []
  const r = 20
  const allCenters: Point[] = [
    [160, 74], [124, 94], [196, 94], [160, 114], [88, 114], [232, 114],
    [124, 134], [196, 134], [160, 154], [88, 154], [232, 154], [124, 174], [196, 174],
  ]
  const centers = allCenters.slice(0, cells)
  for (let k = 0; k < centers.length; k++) {
    const [cx, cy] = centers[k]
    const hex: Point[] = Array.from({ length: 6 }, (_, i) => [cx + r * cos((tau * i) / 6), cy + r * sin((tau * i) / 6)])
    const accent = k === 0 || k === 3
    marks.push(polyFill(hex, accent ? 'accent' : 'ink', accent ? 'shade' : k % 2 ? 'wash' : 'mist'), strokeLine(hex, 'ink', { closed: true, stroke: 'fine' }))
  }
  return marks
}

// 12. Receding Perspective Avenue of Tilted Monoliths
function monolithObeliskArray(count: number): Mark[] {
  const marks: Mark[] = []
  const vx = 160
  const vy = 94
  marks.push(strokeLine([[24, vy], [296, vy]], 'guide', { stroke: 'hairline', dash: 'dotted' }))
  for (let i = count; i >= 1; i--) {
    const f = i / count
    const s = f * f
    for (const side of [-1, 1] as const) {
      const x = vx + side * (22 + 114 * s)
      const h = 14 + 120 * s
      const w = 6 + 24 * s
      const base = vy + 18 + 94 * s
      const slab: Point[] = [
        clampPoint([x - w / 2, base]),
        clampPoint([x + w / 2, base]),
        clampPoint([x + w / 2 - side * 4 * s, base - h]),
        clampPoint([x - w / 2 - side * 4 * s, base - h]),
      ]
      marks.push(polyFill(slab, i === count ? 'accent' : 'ink', i % 2 === 0 ? 'shade' : 'wash'), strokeLine(slab, 'ink', { closed: true, stroke: 'fine' }))
    }
  }
  return marks
}

// 13. Banded Agate Amethyst Geode Cavity
function crystalGeode(prisms: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  // Concentric banded chalcedony rind
  for (const [rx, ry, tone] of [[106, 86, 'wash'], [94, 76, 'mist'], [82, 66, 'wash']] as const) {
    const ring = Array.from({ length: 48 }, (_, i): Point => {
      const a = (tau * i) / 48
      const wob = 1 + 0.06 * sin(3 * a) + 0.04 * cos(5 * a)
      return clampPoint([cx + rx * wob * cos(a), cy + ry * wob * sin(a)])
    })
    marks.push(polyFill(ring, 'ink', tone), closedSpline(ring, 'ink', { paint: 'stroke', stroke: 'fine' }))
  }
  // Inward-pointing terminated crystal prisms lining hollow cavity
  for (let i = 0; i < prisms; i++) {
    const a = (tau * i) / prisms
    const da = (tau / prisms) * 0.42
    const rOut = 74
    const rTip = 34 + (i % 3) * 8
    const crys: Point[] = [
      [cx + rOut * cos(a - da), cy + rOut * 0.8 * sin(a - da)],
      [cx + rTip * cos(a), cy + rTip * 0.8 * sin(a)],
      [cx + rOut * cos(a + da), cy + rOut * 0.8 * sin(a + da)],
    ]
    marks.push(polyFill(crys, 'accent', i % 2 === 0 ? 'shade' : 'wash'), strokeLine(crys, 'accent', { closed: true, stroke: 'hairline' }))
  }
  return marks
}

// 14. Intergrown Cleaved Fluorite Octahedra
function fluoriteOctahedron(zones: number): Mark[] {
  const marks: Mark[] = []
  const drawOct = (cx: number, cy: number, s: number, accent: boolean) => {
    const top: Point = [cx, cy - s]
    const bot: Point = [cx, cy + s]
    const l: Point = [cx - s * 0.86, cy]
    const r: Point = [cx + s * 0.86, cy]
    const f: Point = [cx + s * 0.14, cy + s * 0.24]
    marks.push(
      polyFill([top, l, f], accent ? 'accent' : 'ink', 'wash'),
      polyFill([top, f, r], accent ? 'accent' : 'ink', 'mist'),
      polyFill([bot, l, f], 'ink', 'shade'),
      polyFill([bot, f, r], 'ink', 'wash'),
      strokeLine([top, l, bot, r], 'ink', { closed: true }),
      strokeLine([top, f, bot], 'ink', { stroke: 'fine' }),
      strokeLine([l, f, r], 'ink', { stroke: 'fine' }),
    )
    for (let z = 1; z <= zones; z++) {
      const k = z / (zones + 1)
      marks.push(strokeLine([[cx - s * 0.86 * k, cy], [cx + s * 0.14 * k, cy + s * 0.24 * k], [cx + s * 0.86 * k, cy]], 'accent', { stroke: 'hairline' }))
    }
  }
  drawOct(136, 126, 72, false)
  drawOct(212, 104, 48, true)
  return marks
}

// 15. Striated Trigonal Tourmaline Crystal Column
function tourmalinePrism(striations: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  // Elongated 3-face crystal column with rhombohedral cap
  const leftF: Point[] = [[116, 62], [148, 72], [148, 206], [116, 198]]
  const midF: Point[] = [[148, 72], [186, 70], [186, 206], [148, 206]]
  const rightF: Point[] = [[186, 70], [206, 58], [206, 194], [186, 206]]
  const capL: Point[] = [[cx, 28], [116, 62], [148, 72]]
  const capM: Point[] = [[cx, 28], [148, 72], [186, 70]]
  const capR: Point[] = [[cx, 28], [186, 70], [206, 58]]
  marks.push(
    polyFill(leftF, 'ink', 'wash'),
    polyFill(midF, 'accent', 'wash'),
    polyFill(rightF, 'ink', 'shade'),
    polyFill(capL, 'ink', 'mist'),
    polyFill(capM, 'accent', 'shade'),
    polyFill(capR, 'ink', 'wash'),
    strokeLine(leftF, 'ink', { closed: true }),
    strokeLine(midF, 'ink', { closed: true }),
    strokeLine(rightF, 'ink', { closed: true }),
    strokeLine(capL, 'ink', { closed: true }),
    strokeLine(capM, 'ink', { closed: true }),
    strokeLine(capR, 'ink', { closed: true }),
  )
  for (let i = 1; i <= striations; i++) {
    const x = 148 + (38 * i) / (striations + 1)
    marks.push(strokeLine([[x, 72], [x, 204]], 'accent', { stroke: 'hairline' }))
  }
  return marks
}

// 16. Six-Fold Hexagonal Stellar Snow Dendrite
function snowDendrite(branches: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  const core: Point[] = Array.from({ length: 6 }, (_, i) => [cx + 16 * cos((tau * i) / 6), cy + 16 * sin((tau * i) / 6)])
  marks.push(polyFill(core, 'accent', 'wash'), strokeLine(core, 'accent', { closed: true, stroke: 'fine' }))
  for (let arm = 0; arm < 6; arm++) {
    const a = (tau * arm) / 6 - PI / 2
    marks.push(strokeLine([[cx + 16 * cos(a), cy + 16 * sin(a)], [cx + 94 * cos(a), cy + 94 * sin(a)]], 'ink', { stroke: 'fine' }))
    for (let b = 1; b <= branches; b++) {
      const f = b / (branches + 0.6)
      const r = 22 + 68 * f
      const len = 34 * (1 - 0.65 * f)
      const ox = cx + r * cos(a)
      const oy = cy + r * sin(a)
      for (const s of [-1, 1] as const) {
        marks.push(strokeLine([[ox, oy], clampPoint([ox + len * cos(a + s * (PI / 3)), oy + len * sin(a + s * (PI / 3))])], b === 1 ? 'accent' : 'ink', { stroke: 'hairline' }))
      }
    }
  }
  return marks
}

// 17. Golden Rhombic Triacontahedron Quasicrystal
function rhombicTriacontahedron(rings: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  const phi = (1 + sqrt(5)) / 2
  const rOut = 92
  const rMid = rOut / phi
  const rIn = rMid / phi
  const outer = Array.from({ length: 10 }, (_, i): Point => [cx + rOut * cos((tau * i) / 10), cy + rOut * sin((tau * i) / 10)])
  const mid = Array.from({ length: 10 }, (_, i): Point => [cx + rMid * cos((tau * i) / 10 + PI / 10), cy + rMid * sin((tau * i) / 10 + PI / 10)])
  const inner = Array.from({ length: 10 }, (_, i): Point => [cx + rIn * cos((tau * i) / 10), cy + rIn * sin((tau * i) / 10)])
  marks.push(polyFill(outer, 'ink', 'mist'), strokeLine(outer, 'ink', { closed: true }))
  for (let i = 0; i < 10; i++) {
    marks.push(
      strokeLine([outer[i], mid[i], outer[(i + 1) % 10]], 'ink', { stroke: 'fine' }),
      strokeLine([mid[i], inner[i], mid[(i + 9) % 10]], 'accent', { stroke: 'hairline' }),
    )
    if (rings >= 2) marks.push(strokeLine([inner[i], [cx, cy]], 'guide', { stroke: 'hairline' }))
  }
  marks.push(polyFill(inner, 'accent', 'wash'))
  return marks
}

// 18. Sectioned Cyber-Katana Vibro-Blade Blueprint
function cyberKatana(vents: number): Mark[] {
  const marks: Mark[] = []
  // Swept curved blade spine & beveled plasma edge
  const spine = Array.from({ length: 32 }, (_, i): Point => [36 + (252 * i) / 31, 134 - 22 * (i / 31) ** 1.8])
  const edge = Array.from({ length: 32 }, (_, i): Point => [36 + (252 * i) / 31, 152 - 26 * (i / 31) ** 1.8]).reverse()
  const blade = [...spine, ...edge]
  marks.push(polyFill(blade, 'ink', 'wash'), strokeLine(blade, 'ink', { closed: true }))
  // Energy fuller channel along blade
  marks.push(strokeLine(spine.slice(8, 28).map(([x, y]): Point => [x, y + 7]), 'accent', { emphasis: true }))
  // Guard tsuba + sectioned ergonomic hilt
  marks.push(polyFill([[82, 118], [92, 118], [92, 166], [82, 166]], 'accent', 'deep'), strokeLine([[82, 118], [92, 118], [92, 166], [82, 166]], 'ink', { closed: true }))
  for (let i = 0; i < vents; i++) {
    const x = 104 + (146 * i) / max(1, vents - 1)
    const y = 138 - 18 * ((x - 36) / 252) ** 1.8
    marks.push(strokeLine([[x, y], [x + 6, y + 10]], 'ink', { stroke: 'hairline' }))
  }
  return marks
}

// 19. Concentric Plasma-Coil Relic Artifact
function plasmaCoilArtifact(rings: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  // Central suspended octahedron prism relic
  const prism: Point[] = [[cx, cy - 28], [cx + 22, cy], [cx, cy + 28], [cx - 22, cy]]
  marks.push(polyFill(prism, 'accent', 'shade'), strokeLine(prism, 'accent', { closed: true }))
  for (let i = 1; i <= rings; i++) {
    const r = 34 + (i * 58) / rings
    const ry = r * (0.42 + 0.54 * (i / rings))
    const pts = Array.from({ length: 48 }, (_, j): Point => {
      const a = (tau * j) / 48
      return clampPoint([cx + r * cos(a), cy + ry * sin(a)])
    })
    marks.push(strokeLine(pts, i % 2 === 0 ? 'accent' : 'ink', { closed: true, stroke: i === rings ? undefined : 'fine' }))
  }
  return marks
}

// 20. Stargate 9-Chevron Portal Ring (paired with 3D model!)
function stargateChevronRing(chevrons: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  // Outer carved naquadah ring + event horizon puddle ripple
  marks.push(
    { kind: 'circle', center: [cx, cy], radius: 92, role: 'ink', paint: 'fill', tone: 'wash' },
    { kind: 'circle', center: [cx, cy], radius: 92, role: 'ink' },
    { kind: 'circle', center: [cx, cy], radius: 74, role: 'ink', stroke: 'fine' },
    { kind: 'circle', center: [cx, cy], radius: 68, role: 'accent', paint: 'fill', tone: 'mist' },
  )
  // Ripple horizon rings inside aperture
  for (const r of [24, 44, 60]) {
    marks.push({ kind: 'circle', center: [cx, cy], radius: r, role: 'accent', stroke: 'hairline', dash: 'dotted' })
  }
  // N locking chevrons biting around perimeter
  for (let i = 0; i < chevrons; i++) {
    const a = -PI / 2 + (tau * i) / chevrons
    const cTip: Point = [cx + 68 * cos(a), cy + 68 * sin(a)]
    const cL: Point = [cx + 96 * cos(a - 0.11), cy + 96 * sin(a - 0.11)]
    const cR: Point = [cx + 96 * cos(a + 0.11), cy + 96 * sin(a + 0.11)]
    marks.push(polyFill([cTip, cL, cR], i < 7 ? 'accent' : 'ink', i < 7 ? 'deep' : 'shade'), strokeLine([cTip, cL, cR], 'ink', { closed: true, stroke: 'hairline' }))
  }
  return marks
}

// 21. Nested Glowing Holocron Relic Cube
function holocronCube(layers: number): Mark[] {
  const marks: Mark[] = []
  const drawBox = (s: number, role: 'ink' | 'accent', fill: boolean) => {
    const top: Point[] = [iso(-s, -s, s, 160, 120), iso(s, -s, s, 160, 120), iso(s, s, s, 160, 120), iso(-s, s, s, 160, 120)]
    const left: Point[] = [iso(-s, s, -s, 160, 120), iso(s, s, -s, 160, 120), iso(s, s, s, 160, 120), iso(-s, s, s, 160, 120)]
    const right: Point[] = [iso(s, -s, -s, 160, 120), iso(s, s, -s, 160, 120), iso(s, s, s, 160, 120), iso(s, -s, s, 160, 120)]
    if (fill) marks.push(polyFill(left, role, 'wash'), polyFill(right, role, 'shade'), polyFill(top, role, 'mist'))
    marks.push(strokeLine(top, role, { closed: true, stroke: 'fine' }), strokeLine(left, role, { closed: true, stroke: 'fine' }), strokeLine(right, role, { closed: true, stroke: 'fine' }))
  }
  for (let i = 0; i < layers; i++) {
    const s = 68 - (i * 44) / max(1, layers - 1)
    drawBox(s, i === layers - 1 ? 'accent' : 'ink', i === 0 || i === layers - 1)
  }
  return marks
}

// 22. Isometric Mecha Hangar Gantry Bay
function mechHangarBay(ribs: number): Mark[] {
  const marks: Mark[] = []
  // Isometric floor deck + rear blast door + overhead gantry bridge
  const floor: Point[] = [iso(-92, -62, 0), iso(92, -62, 0), iso(92, 62, 0), iso(-92, 62, 0)]
  const backWall: Point[] = [iso(-92, -62, 0), iso(92, -62, 0), iso(92, -62, 112), iso(-92, -62, 112)]
  marks.push(polyFill(floor, 'ink', 'mist'), polyFill(backWall, 'ink', 'wash'), strokeLine(floor, 'ink', { closed: true }), strokeLine(backWall, 'ink', { closed: true }))
  // Recessed blast door portal on back wall
  const door: Point[] = [iso(-38, -62, 0), iso(38, -62, 0), iso(38, -62, 74), iso(-38, -62, 74)]
  marks.push(polyFill(door, 'accent', 'wash'), strokeLine(door, 'accent', { closed: true }))
  // Overhead gantry crane truss rails
  for (let i = 0; i < ribs; i++) {
    const y = -52 + (104 * i) / max(1, ribs - 1)
    marks.push(strokeLine([iso(-88, y, 108), iso(88, y, 108)], i === 1 ? 'accent' : 'ink', { stroke: 'hairline' }))
  }
  return marks
}

// 23. Cutaway Magnetic Hyperloop Vacuum Tube
function hyperloopTube(stators: number): Mark[] {
  const marks: Mark[] = []
  const cy = 120
  // Stator ring tunnel perspective
  for (let i = 0; i < stators; i++) {
    const x = 36 + (248 * i) / max(1, stators - 1)
    const pts = Array.from({ length: 32 }, (_, j): Point => [x + 14 * cos((tau * j) / 32), cy + 58 * sin((tau * j) / 32)])
    marks.push(strokeLine(pts, 'ink', { closed: true, stroke: 'hairline' }))
  }
  // Upper & lower vacuum tube envelope
  marks.push(strokeLine([[36, cy - 58], [284, cy - 58]], 'ink'), strokeLine([[36, cy + 58], [284, cy + 58]], 'ink'))
  // Sleek levitating hyperloop pod capsule inside tube
  const pod: Point[] = [[84, cy], [116, cy - 22], [218, cy - 22], [238, cy], [218, cy + 22], [116, cy + 22]]
  marks.push(polyFill(pod, 'accent', 'shade'), closedSpline(pod, 'accent', { paint: 'stroke' }))
  return marks
}

// 24. Double-Helix Hydroponic Vertical Farm Tower
function verticalFarmHelix(trays: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  // Central LED photobioreactor light core
  marks.push(strokeLine([[cx, 22], [cx, 218]], 'accent', { emphasis: true }))
  // Twin spiraling cantilevered grow-tray helices
  for (const phase of [0, PI]) {
    const pts = Array.from({ length: 48 }, (_, i): Point => {
      const t = i / 47
      return [cx + 62 * cos(t * tau * 2 + phase), 26 + 188 * t]
    })
    marks.push(strokeLine(pts, phase === 0 ? 'ink' : 'accent', { stroke: 'fine' }))
  }
  for (let i = 0; i < trays; i++) {
    const t = (i + 0.5) / trays
    const y = 26 + 188 * t
    const x = cx + 62 * cos(t * tau * 2)
    marks.push(strokeLine([[cx, y], [x, y]], 'ink', { stroke: 'hairline' }), dotMark([x, y], 3.2, 'accent', 'deep'))
  }
  return marks
}

// 25. Shrouded Counter-Rotating Tidal Energy Turbine
function tidalTurbine(blades: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  // Hydrodynamic Venturi shroud ring
  marks.push(
    { kind: 'circle', center: [cx, cy], radius: 92, role: 'ink', paint: 'fill', tone: 'mist' },
    { kind: 'circle', center: [cx, cy], radius: 92, role: 'ink' },
    { kind: 'circle', center: [cx, cy], radius: 78, role: 'ink', stroke: 'fine' },
  )
  // Swept hydrofoil rotor blades
  for (let i = 0; i < blades; i++) {
    const a = (tau * i) / blades
    const blade: Point[] = [
      [cx + 16 * cos(a), cy + 16 * sin(a)],
      [cx + 48 * cos(a + 0.25), cy + 48 * sin(a + 0.25)],
      [cx + 76 * cos(a + 0.1), cy + 76 * sin(a + 0.1)],
      [cx + 52 * cos(a - 0.14), cy + 52 * sin(a - 0.14)],
    ]
    marks.push(polyFill(blade, i % 2 === 0 ? 'accent' : 'ink', 'wash'), strokeLine(blade, 'ink', { closed: true, stroke: 'fine' }))
  }
  marks.push({ kind: 'circle', center: [cx, cy], radius: 16, role: 'accent', paint: 'fill', tone: 'deep' })
  return marks
}

export const SCIFI_ARCH_STUDIES: readonly Study[] = [
  archStudy('cyber-torii-portal', 'Brutalist energy torii gate', ['megastructures', 'portal'], ['cyber torii', 'holographic gateway', 'monolith arch'], 'An inclined monolithic concrete gateway framing a concentric holographic portal aperture.', 'Inclined pylon trapezoids, heavy lintels and concentric dashed energy rings.', ['Portal rings', 3, 5, 8], cyberToriiPortal),
  archStudy('orbital-spaceport-gantry', 'Spaceport launch gantry', ['aerospace', 'megastructures'], ['launch tower', 'umbilical gantry', 'starship pad'], 'A vertical lattice launch tower extending umbilical service arms toward a poised stainless orbital vehicle.', 'Cross-braced tower truss, cantilevered umbilical arms and slender launch vehicle silhouette.', ['Truss levels', 5, 8, 12], spaceportGantry),
  archStudy('solarpunk-biosphere-dome', 'Solarpunk biosphere dome', ['megastructures', 'botanical'], ['geodesic greenhouse', 'solarpunk dome', 'eco habitat'], 'A tiered botanical geodesic dome crowned by a three-blade vertical-axis wind turbine spire.', 'Hemispherical geodesic meridians, terraced interior decks and apex wind rotor.', ['Dome ribs', 5, 8, 12], solarpunkDome),
  archStudy('subterranean-vault-silo', 'Subterranean vault silo', ['megastructures', 'engineering'], ['underground bunker', 'deep earth silo', 'cutaway vault'], 'A deep-earth cylindrical habitat shaft capped by an armored blast hatch and served by a central elevator core.', 'Cross-sectional shaft walls, central vertical lift core and evenly spaced underground decks.', ['Underground decks', 4, 6, 9], subterraneanVault),
  archStudy('floating-tensegrity-spire', 'Floating tensegrity spire', ['mechanics', 'megastructures'], ['tensegrity tower', 'tension compression mast', 'needle tower'], 'A towering Needle-Tower-inspired mast whose compression struts float suspended inside a continuous tension-cable net.', 'Alternating diagonal compression members stabilized by perimeter tensile cables.', ['Tensegrity tiers', 3, 5, 7], tensegritySpire, 'math-derived'),
  archStudy('hyperbolic-cooling-shell', 'Hyperboloid lattice shell', ['surfaces', 'megastructures'], ['Shukhov tower', 'ruled hyperboloid', 'doubly curved shell'], 'A lightweight architectural shell woven exclusively from two counter-twisting families of straight structural struts.', 'Doubly ruled one-sheet hyperboloid generated by skewed straight-line chords.', ['Lattice struts', 12, 18, 28], hyperboloidShell, 'math-derived'),
  archStudy('mobius-bridge-pavilion', 'Möbius architectural bridge', ['topology', 'megastructures'], ['twisted skybridge', 'Mobius pavilion', 'ribbon bridge'], 'A single-sided architectural skybridge twisting smoothly 180 degrees across a parabolic arch span.', 'Ruled 180°-twisting cross-sections swept over a sinusoidal arch spine.', ['Deck ribs', 14, 22, 32], mobiusBridge, 'math-derived'),
  archStudy('voronoi-exoskeleton-tower', 'Diagrid supertall exoskeleton', ['megastructures', 'engineering'], ['aerodynamic tower', 'diagrid skyscraper', 'exo-frame building'], 'An aerodynamic tapered supertall tower wrapped in a load-bearing diamond diagrid structural skin.', 'Tapered curved facade walls braced by crisscrossing diagonal floor-to-floor trusses.', ['Diagrid bays', 6, 9, 13], diagridTower),
  archStudy('cantilever-cliff-observatory', 'Cantilever cliff observatory', ['megastructures', 'brutalist'], ['cliffside architecture', 'cantilevered concrete', 'coastal observatory'], 'A dramatic brutalist concrete observatory jutting far past a stepped rocky cliff face on diagonal struts.', 'Stepped cliff profile, overhanging concrete wing and raked diagonal support struts.', ['Support struts', 2, 4, 6], cliffObservatory),
  archStudy('pyramid-data-citadel', 'Data-citadel cooling pyramid', ['megastructures', 'computing'], ['monolith pyramid', 'thermal fin citadel', 'sci-fi ziggurat'], 'A monumental pyramidal data-center citadel ribbed with horizontal cooling fins around an axial optical core.', 'Triangular facade sliced by horizontal radiator louvres and a central vertical beam.', ['Cooling fins', 5, 8, 12], pyramidDataCitadel),
  archStudy('hex-hive-arcology', 'Hexagonal hive arcology', ['megastructures', 'isometric'], ['modular hex city', 'honeycomb arcology', 'clustered habitat'], 'Interlocking modular hexagonal habitat cells clustered into a dense vertical urban hive.', 'Tiled regular hexagonal modules accented around central atrium hubs.', ['Habitat cells', 7, 10, 13], hexHiveArcology),
  archStudy('monolith-obelisk-array', 'Receding monolith avenue', ['brutalist', 'perspective'], ['obelisk corridor', 'sci-fi monoliths', 'perspective slabs'], 'A dramatic one-point perspective avenue of colossal tilted stone-and-steel monoliths converging on the horizon.', 'Quadratic perspective depth scaling of paired tilted rectangular slabs.', ['Monolith pairs', 4, 6, 9], monolithObeliskArray, 'math-derived'),
  archStudy('crystal-geode-cavity', 'Amethyst crystal geode', ['mineralogy', 'crystals'], ['banded agate geode', 'quartz cavity', 'mineral section'], 'A sectioned banded chalcedony geode lined with sharp inward-pointing amethyst crystal terminations.', 'Concentric harmonic agate bands framing N radial inward-pointed crystal prisms.', ['Crystal prisms', 10, 16, 22], crystalGeode),
  archStudy('fluorite-octahedron-cluster', 'Fluorite twin octahedra', ['mineralogy', 'crystals', 'polyhedra'], ['cleaved fluorite', 'crystal phantom zoning', 'octahedral twin'], 'Intergrown cleaved fluorite octahedra displaying internal translucent phantom growth-zone chevrons.', 'Paired shaded 3D octahedra with concentric internal growth-zone traces.', ['Phantom zones', 2, 3, 5], fluoriteOctahedron),
  archStudy('tourmaline-trigonal-prism', 'Tourmaline trigonal crystal', ['mineralogy', 'crystals'], ['striated crystal column', 'elbaite prism', 'trigonal mineral'], 'A vertically striated trigonal tourmaline column capped by three beveled rhombohedral termination facets.', 'Three-face shaded column with pyramidal cap and vertical crystal striations.', ['Column striations', 4, 7, 12], tourmalinePrism),
  archStudy('snow-dendrite-stellar', 'Hexagonal stellar dendrite', ['crystals', 'symmetry'], ['snowflake crystal', 'ice dendrite', 'sixfold symmetry'], 'A six-fold symmetric ice crystal growing feathery secondary branches at exact sixty-degree crystallographic angles.', '6-fold rotational axis with scaled 60° lateral branches.', ['Side branches', 3, 5, 7], snowDendrite, 'math-derived'),
  archStudy('quasicrystal-rhombic-triaconta', 'Rhombic triacontahedron', ['crystals', 'polyhedra'], ['quasicrystal polyhedron', '30-face golden solid', 'triacontahedron'], 'Ten-fold symmetry projection of the 30-faced golden-ratio rhombic triacontahedron central to icosahedral quasicrystals.', 'Concentric 10-gons scaled by golden ratio φ = (1+√5)/2 and connected into rhombic facets.', ['Inner star depth', 1, 2, 2], rhombicTriacontahedron, 'math-derived'),
  archStudy('cyber-katana-blueprint', 'Cyber-katana vibro-blade', ['cybernetics', 'artifacts'], ['sci-fi blade blueprint', 'high-frequency katana', 'vibro-sword'], 'A technical orthographic blueprint of a curved high-frequency blade with an accented plasma fuller and vented spine.', 'Quadratic curved spine/edge contour with recessed fuller channel and hilt guard.', ['Cooling vents', 4, 7, 11], cyberKatana),
  archStudy('plasma-coil-artifact', 'Plasma-coil relic prism', ['artifacts', 'plasma'], ['ancient sci-fi relic', 'gyroscopic prism', 'containment artifact'], 'A suspended faceted crystal core levitating at the center of concentric tilted electromagnetic gyro rings.', 'Central diamond octahedron surrounded by nested elliptical gimbal coils.', ['Gyro rings', 3, 5, 8], plasmaCoilArtifact),
  archStudy('stargate-chevron-ring', 'Nine-chevron portal ring', ['artifacts', 'portal'], ['wormhole gate', 'chevron ring', 'stargate portal'], 'A carved circular interstellar portal ring locked by radial chevrons around a rippling event-horizon aperture.', 'Concentric carved aperture rings, dashed horizon ripples and N perimeter locking chevrons.', ['Portal chevrons', 7, 9, 12], stargateChevronRing),
  archStudy('holocron-polyhedron-cube', 'Nested holocron data cube', ['artifacts', 'isometric'], ['sci-fi data cube', 'holocron relic', 'nested isometric cube'], 'Concentric translucent isometric data-crystal cubes housing a luminous core archive.', 'Nested isometric cubes stepped down toward an accented luminous core.', ['Nested cubes', 2, 3, 5], holocronCube),
  archStudy('mech-hangar-bay-iso', 'Mecha hangar gantry bay', ['isometric', 'robotics'], ['sci-fi hangar', 'gantry bay', 'blast door deck'], 'An isometric heavy-robotics maintenance bay with recessed blast doors and overhead crane gantry rails.', 'Isometric floor deck, rear blast bulkhead and parallel overhead crane girders.', ['Gantry rails', 3, 5, 8], mechHangarBay),
  archStudy('magnetic-hyperloop-tube', 'Hyperloop maglev vacuum tube', ['aerospace', 'propulsion'], ['vacuum transit pod', 'maglev tunnel', 'hyperloop capsule'], 'A streamlined magnetic-levitation transit capsule gliding frictionlessly inside a ringed low-pressure stator tunnel.', 'Repeating elliptical stator rings enveloping a smooth aerodynamic transit pod.', ['Stator rings', 6, 9, 14], hyperloopTube),
  archStudy('vertical-farm-helix', 'Helical vertical farm tower', ['botanical', 'megastructures'], ['hydroponic helix', 'vertical agronomy', 'bio-tower'], 'A double-helix hydroponic tower spiraling sunlit grow trays around an axial photobioreactor column.', 'Double-helix sinusoidal perimeter enclosing radial grow-tray arms.', ['Grow trays', 8, 12, 18], verticalFarmHelix, 'math-derived'),
  archStudy('tidal-turbine-array', 'Shrouded tidal hydro-turbine', ['propulsion', 'marine'], ['underwater turbine', 'Venturi hydrofoil', 'clean energy rotor'], 'A deep-current shrouded Venturi nacelle housing swept counter-rotating hydrofoil energy blades.', 'Concentric Venturi shroud rings enclosing N curved hydrofoil blades.', ['Hydrofoil blades', 3, 5, 8], tidalTurbine, 'math-derived'),
]
