import type { Mark, Point, Study } from './definition'
import { clampPoint, dotMark, polyFill, strokeLine, type Vec3 } from './engraving'
import {
  box3D,
  cylinder3D,
  extrudedPrism3D,
  geodesicSphere3D,
  marchingSquaresContours,
  parametricSurface3D,
  renderScene3D,
  revolvedSolid3D,
  type Dot3D,
  type Face3D,
  type Wire3D,
} from './realism'

const { PI, cos, sin, exp, hypot, abs, max } = Math
const tau = 2 * PI

function matStudy(
  id: string,
  title: string,
  category: Study['category'],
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
    category,
    provenance,
    description,
    basis,
    tags: ['scifi', 'materials', 'realistic', ...tags],
    aliases,
    parameters: [{ key: 'detail', label, min: minV, max: maxV, step: 1, initial }],
    model: ({ detail }) => ({ marks: draw(detail) }),
  }
}

// 1. Chiral Carbon Nanotube Single-Wall Cylinder
function carbonNanotubeCylinder(rings: number): Mark[] {
  const faces: Face3D[] = []
  const wires: Wire3D[] = []
  const dots: Dot3D[] = []
  const cols = 10
  const R = 32
  for (let r = 0; r < rings; r++) {
    const y0 = -56 + (112 * r) / rings
    const y1 = -56 + (112 * (r + 1)) / rings
    const yM = (y0 + y1) * 0.5
    for (let c = 0; c < cols; c++) {
      const a0 = (tau * (c + (r % 2) * 0.5)) / cols
      const a1 = a0 + tau / (cols * 2)
      const a2 = a0 + tau / cols
      const p0: Vec3 = [R * cos(a0), y0, R * sin(a0)]
      const p1: Vec3 = [R * cos(a1), yM, R * sin(a1)]
      const p2: Vec3 = [R * cos(a2), y0, R * sin(a2)]
      const p3: Vec3 = [R * cos(a1), y1, R * sin(a1)]
      wires.push(
        { pts: [p0, p1, p2], role: (r + c) % 3 === 0 ? 'accent' : 'ink', stroke: 'fine' },
        { pts: [p1, p3], role: 'ink', stroke: 'fine' },
      )
      dots.push({ pt: p1, radius: 2.2, role: (r + c) % 3 === 0 ? 'accent' : 'ink' })
    }
  }
  return renderScene3D({ faces, wires, dots }, { yaw: 0.45, pitch: 0.34 })
}

// 2. Fullerene C60 Truncated-Icosahedron Buckyball (paired with 3D model!)
function fullereneBuckyball(subdiv: number): Mark[] {
  const s = subdiv <= 1 ? 0 : subdiv === 2 ? 1 : 2
  const faces = geodesicSphere3D([0, 0, 0], 54, s, { role: 'ink', accentEvery: 6, edge: 'fine' })
  return renderScene3D({ faces }, { yaw: 0.54, pitch: 0.36, contrast: 'high' })
}

// 3. Twisted Bilayer Graphene Magic-Angle Moiré Superlattice
function grapheneMoireBilayer(angleStep: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  const pitch = 15
  const drawSheet = (theta: number, role: 'ink' | 'accent') => {
    const ct = cos(theta), st = sin(theta)
    for (let q = -5; q <= 5; q++) {
      for (let r = -5; r <= 5; r++) {
        const lx = pitch * (q + r * 0.5)
        const ly = pitch * (r * 0.866)
        const x = cx + lx * ct - ly * st
        const y = cy + lx * st + ly * ct
        if (hypot(x - cx, y - cy) > 88) continue
        const hex = Array.from({ length: 6 }, (_, i): Point => {
          const a = theta + (tau * i) / 6 + PI / 6
          return clampPoint([x + 8.6 * cos(a), y + 8.6 * sin(a)])
        })
        marks.push(strokeLine(hex, role, { closed: true, stroke: 'hairline' }))
      }
    }
  }
  drawSheet(0, 'ink')
  drawSheet(0.06 + angleStep * 0.045, 'accent')
  return marks
}

// 4. Diamond Tetrahedral sp³ Covalent Crystal Cell
function diamondCrystalCell(cells: number): Mark[] {
  const wires: Wire3D[] = []
  const dots: Dot3D[] = []
  const faces: Face3D[] = []
  const corners: Vec3[] = [
    [-40, -40, -40], [40, -40, -40], [40, 40, -40], [-40, 40, -40],
    [-40, -40, 40], [40, -40, 40], [40, 40, 40], [-40, 40, 40],
  ]
  const edges = [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]]
  for (const [a, b] of edges) wires.push({ pts: [corners[a], corners[b]], role: 'guide', stroke: 'hairline', dash: 'dotted' })
  const allTetCenters: Vec3[] = [[-20, -20, -20], [20, 20, -20], [20, -20, 20], [-20, 20, 20]]
  const tetCenters = allTetCenters.slice(0, cells)
  for (const c of tetCenters) {
    const s = 18
    const nbrs: Vec3[] = [
      [c[0] - s, c[1] - s, c[2] - s],
      [c[0] + s, c[1] + s, c[2] - s],
      [c[0] + s, c[1] - s, c[2] + s],
      [c[0] - s, c[1] + s, c[2] + s],
    ]
    dots.push({ pt: c, radius: 4.5, role: 'accent' })
    for (const nb of nbrs) {
      wires.push({ pts: [c, nb], role: 'ink', stroke: 'fine' })
      dots.push({ pt: nb, radius: 3, role: 'ink' })
    }
  }
  return renderScene3D({ faces, wires, dots }, { yaw: 0.56, pitch: 0.34 })
}

// 5. Perovskite ABX3 Corner-Sharing Octahedral Cage
function perovskiteOctahedra(grid: number): Mark[] {
  const faces: Face3D[] = []
  const dots: Dot3D[] = []
  const step = 42
  const half = ((grid - 1) * step) / 2
  for (let ix = 0; ix < grid; ix++) {
    for (let iz = 0; iz < grid; iz++) {
      const cx = ix * step - half
      const cz = iz * step - half
      const r = 18
      const top: Vec3 = [cx, r, cz]
      const bot: Vec3 = [cx, -r, cz]
      const eq: Vec3[] = [[cx + r, 0, cz], [cx, 0, cz + r], [cx - r, 0, cz], [cx, 0, cz - r]]
      for (let k = 0; k < 4; k++) {
        const kn = (k + 1) % 4
        faces.push(
          { verts: [top, eq[k], eq[kn]], role: (ix + iz) % 2 === 0 ? 'accent' : 'ink', edge: 'fine' },
          { verts: [bot, eq[kn], eq[k]], role: (ix + iz) % 2 === 0 ? 'accent' : 'ink', edge: 'fine' },
        )
      }
      if (ix + 1 < grid && iz + 1 < grid) {
        dots.push({ pt: [cx + step * 0.5, 0, cz + step * 0.5], radius: 4.5, role: 'accent' })
      }
    }
  }
  return renderScene3D({ faces, dots }, { yaw: 0.52, pitch: 0.42 })
}

// 6. Zeolite Nanoporous Molecular Sieve Channels
function zeoliteNanoporeCage(rings: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  for (let i = 0; i < rings; i++) {
    const a = (tau * i) / rings
    const x = cx + 56 * cos(a)
    const y = cy + 56 * sin(a)
    const hex = Array.from({ length: 6 }, (_, k): Point => [x + 22 * cos((tau * k) / 6), y + 22 * sin((tau * k) / 6)])
    marks.push(polyFill(hex, 'ink', 'wash'), strokeLine(hex, 'ink', { closed: true, stroke: 'fine' }))
  }
  // Central nanoporous supercage channel
  const pore = Array.from({ length: 12 }, (_, k): Point => [cx + 34 * cos((tau * k) / 12), cy + 34 * sin((tau * k) / 12)])
  marks.push(polyFill(pore, 'accent', 'mist'), strokeLine(pore, 'accent', { closed: true, emphasis: true }))
  return marks
}

// 7. Metal-Organic Framework (MOF-5) Cubic Reticular Cell
function mofReticularCube(sub: number): Mark[] {
  const faces: Face3D[] = []
  const step = 64 / sub
  const half = 32
  for (let ix = 0; ix <= sub; ix++) {
    for (let iy = 0; iy <= sub; iy++) {
      for (let iz = 0; iz <= sub; iz++) {
        const p: Vec3 = [ix * step - half, iy * step - half, iz * step - half]
        faces.push(...box3D(p, [9, 9, 9], { role: 'accent' }))
        if (ix < sub) faces.push(...cylinder3D(p, [p[0] + step, p[1], p[2]], 2.2, 2.2, 5, { role: 'ink' }))
        if (iy < sub) faces.push(...cylinder3D(p, [p[0], p[1] + step, p[2]], 2.2, 2.2, 5, { role: 'ink' }))
        if (iz < sub) faces.push(...cylinder3D(p, [p[0], p[1], p[2] + step], 2.2, 2.2, 5, { role: 'ink' }))
      }
    }
  }
  return renderScene3D({ faces }, { yaw: 0.56, pitch: 0.34 })
}

// 8. Auxetic Negative-Poisson-Ratio Re-Entrant Honeycomb
function auxeticHoneycomb(cols: number): Mark[] {
  const marks: Mark[] = []
  const rows = 4
  const dx = 248 / cols
  const dy = 180 / rows
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = 36 + c * dx + (r % 2) * (dx * 0.5)
      const y = 32 + r * dy
      if (x + dx * 0.5 > 304) continue
      const bow: Point[] = [
        [x - dx * 0.42, y - dy * 0.42],
        [x + dx * 0.42, y - dy * 0.42],
        [x + dx * 0.22, y],
        [x + dx * 0.42, y + dy * 0.42],
        [x - dx * 0.42, y + dy * 0.42],
        [x - dx * 0.22, y],
      ]
      const accent = (r + c) % 3 === 0
      marks.push(polyFill(bow, accent ? 'accent' : 'ink', accent ? 'wash' : 'mist'), strokeLine(bow, accent ? 'accent' : 'ink', { closed: true, stroke: 'fine' }))
    }
  }
  return marks
}

// 9. Gyroid Triply Periodic Minimal Surface (TPMS) Metamaterial (paired with 3D model!)
function gyroidTpmsLattice(freq: number): Mark[] {
  const field = (x: number, y: number) => {
    const k = PI * (1 + freq * 0.4)
    return sin(k * x) * cos(k * y) + sin(k * y) * cos(k * 0.4) + sin(k * 0.4) * cos(k * x)
  }
  return marchingSquaresContours(field, [-0.6, -0.2, 0.2, 0.6], {
    cols: 46,
    rows: 36,
    accentIndices: [1, 2],
    dashIndices: [0, 3],
  })
}

// 10. Schwarz-P Triply Periodic Cubic Minimal Surface
function schwarzPTpms(cells: number): Mark[] {
  const field = (x: number, y: number) => cos(x * PI * cells) + cos(y * PI * cells) + 0.25
  return marchingSquaresContours(field, [-0.8, -0.25, 0.25, 0.8], {
    cols: 46,
    rows: 36,
    accentIndices: [1, 2],
    dashIndices: [0],
  })
}

// 11. Ultralight Octet-Truss Aerospace Microlattice
function octetTrussMicrolattice(layers: number): Mark[] {
  const wires: Wire3D[] = []
  const dots: Dot3D[] = []
  const faces: Face3D[] = []
  const step = 36
  for (let iy = 0; iy < layers; iy++) {
    const y = (iy - (layers - 1) / 2) * step
    for (let ix = -1; ix <= 1; ix++) {
      for (let iz = -1; iz <= 1; iz++) {
        const p: Vec3 = [ix * step, y, iz * step]
        dots.push({ pt: p, radius: 2.5, role: (ix + iy + iz) % 2 === 0 ? 'accent' : 'ink' })
        if (ix < 1) wires.push({ pts: [p, [(ix + 1) * step, y, iz * step]], role: 'ink', stroke: 'fine' })
        if (iz < 1) wires.push({ pts: [p, [ix * step, y, (iz + 1) * step]], role: 'ink', stroke: 'fine' })
        if (iy + 1 < layers && ix < 1 && iz < 1) {
          const top: Vec3 = [(ix + 0.5) * step, y + step, (iz + 0.5) * step]
          wires.push(
            { pts: [p, top], role: 'accent', stroke: 'hairline' },
            { pts: [[(ix + 1) * step, y, iz * step], top], role: 'accent', stroke: 'hairline' },
            { pts: [[ix * step, y, (iz + 1) * step], top], role: 'accent', stroke: 'hairline' },
            { pts: [[(ix + 1) * step, y, (iz + 1) * step], top], role: 'accent', stroke: 'hairline' },
          )
        }
      }
    }
  }
  return renderScene3D({ faces, wires, dots }, { yaw: 0.54, pitch: 0.36 })
}

// 12. Deployable Miura-Ori Space-Origami Fold Pattern
function miuraOriOrigami(cols: number): Mark[] {
  const rows = 4
  const faces = parametricSurface3D(
    (u, v) => {
      const ci = Math.round(u * cols)
      const ri = Math.round(v * rows)
      const zigX = (ri % 2) * 14
      const zigZ = (ci % 2) * 18
      return [(u - 0.5) * 150 + zigX, (v - 0.5) * 110, zigZ + (ri % 2) * 8]
    },
    cols,
    rows,
    { accentFn: (u) => Math.floor(u * cols) % 2 === 0, edge: 'fine' },
  )
  return renderScene3D({ faces }, { yaw: 0.52, pitch: 0.42 })
}

// 13. Yoshimura Cylindrical Origami Buckling Shell
function yoshimuraBucklingShell(rings: number): Mark[] {
  const segs = 10
  const faces: Face3D[] = []
  for (let r = 0; r < rings; r++) {
    const y0 = -54 + (108 * r) / rings
    const y1 = -54 + (108 * (r + 1)) / rings
    for (let s = 0; s < segs; s++) {
      const a0 = (tau * (s + (r % 2) * 0.5)) / segs
      const a1 = (tau * (s + 1 + (r % 2) * 0.5)) / segs
      const am = (a0 + a1) * 0.5
      const R = 36
      const p0: Vec3 = [R * cos(a0), y0, R * sin(a0)]
      const p1: Vec3 = [R * cos(a1), y0, R * sin(a1)]
      const p2: Vec3 = [R * cos(am), y1, R * sin(am)]
      const p3: Vec3 = [R * cos(am - tau / segs), y1, R * sin(am - tau / segs)]
      faces.push(
        { verts: [p0, p1, p2], role: (r + s) % 2 === 0 ? 'ink' : 'accent', edge: 'fine' },
        { verts: [p0, p2, p3], role: 'ink', edge: 'fine' },
      )
    }
  }
  return renderScene3D({ faces }, { yaw: 0.46, pitch: 0.3 })
}

// 14. Bio-Inspired Nacre Brick-and-Mortar Toughened Ceramic
function nacreBrickMortar(rows: number): Mark[] {
  const marks: Mark[] = []
  const dy = 184 / rows
  for (let r = 0; r < rows; r++) {
    const y = 28 + r * dy
    const off = (r % 2) * 26
    for (let c = -1; c < 6; c++) {
      const x0 = max(22, 26 + c * 52 + off)
      const x1 = Math.min(298, 26 + (c + 1) * 52 + off - 4)
      if (x1 - x0 < 8) continue
      const brick: Point[] = [[x0, y + 2], [x1, y + 2], [x1, y + dy - 2], [x0, y + dy - 2]]
      marks.push(polyFill(brick, 'ink', r % 2 === 0 ? 'wash' : 'mist'), strokeLine(brick, 'ink', { closed: true, stroke: 'hairline' }))
    }
  }
  // Deflected zigzag crack arresting through organic mortar interfaces
  const crack: Point[] = []
  let cx = 148
  for (let r = 0; r <= rows; r++) {
    const y = 28 + r * dy
    crack.push([cx, y])
    cx += r % 2 === 0 ? 22 : -18
    crack.push([cx, y])
  }
  marks.push(strokeLine(crack, 'accent', { emphasis: true }))
  return marks
}

// 15. Martian Valles Marineris Rift Canyon Elevation Map
function vallesMarinerisMap(levels: number): Mark[] {
  const field = (x: number, y: number) => {
    const canyon = -0.85 * exp(-(((y - 0.12 * sin(x * 3.4)) / (0.14 + 0.08 * cos(x * 2))) ** 2))
    const ridge = 0.25 * sin(x * 4.2 + y * 2.5) + 0.14 * cos(x * 7 - y * 4)
    return canyon + ridge
  }
  const lvls = Array.from({ length: levels }, (_, i) => -0.72 + (1.05 * i) / max(1, levels - 1))
  return marchingSquaresContours(field, lvls, { cols: 48, rows: 34, accentIndices: [0, 1] })
}

// 16. Olympus Mons Shield-Volcano Nested Caldera Contours
function olympusMonsCaldera(levels: number): Mark[] {
  const field = (x: number, y: number) => {
    const r = hypot(x, y)
    const shield = exp(-r * r * 2.2)
    const pit1 = -0.45 * exp(-(((x + 0.08) ** 2 + (y - 0.04) ** 2) / 0.032))
    const pit2 = -0.32 * exp(-(((x - 0.12) ** 2 + (y + 0.08) ** 2) / 0.02))
    return shield + pit1 + pit2
  }
  const lvls = Array.from({ length: levels }, (_, i) => 0.12 + (0.68 * i) / max(1, levels - 1))
  return marchingSquaresContours(field, lvls, { cols: 46, rows: 36, accentIndices: [levels - 1, levels - 2] })
}

// 17. Enceladus South-Polar Tiger-Stripe Cryovolcano Plume
function enceladusCryoPlume(jets: number): Mark[] {
  const faces: Face3D[] = [
    ...geodesicSphere3D([0, -48, 0], 62, 1, { role: 'ink', hemisphere: true }),
  ]
  const wires: Wire3D[] = []
  for (let i = 0; i < jets; i++) {
    const x = -28 + (56 * i) / max(1, jets - 1)
    for (let k = -1; k <= 1; k++) {
      wires.push({
        pts: [[x, 12, 0], [x + k * 14, 72, k * 8]],
        role: k === 0 ? 'accent' : 'ink',
        stroke: k === 0 ? 'fine' : 'hairline',
        dash: k === 0 ? undefined : 'dotted',
      })
    }
  }
  return renderScene3D({ faces, wires }, { yaw: 0.36, pitch: 0.22 })
}

// 18. Io Tidal-Heated Planetary Mantle Cutaway
function ioPlanetaryCutaway(shells: number): Mark[] {
  const faces: Face3D[] = []
  for (let s = shells; s >= 1; s--) {
    const r = (54 * s) / shells
    const profile = Array.from({ length: 11 }, (_, i): [number, number] => {
      const b = -PI / 2 + (PI * i) / 10
      return [r * cos(b), r * sin(b)]
    })
    faces.push(
      ...revolvedSolid3D(profile, 16, {
        sweep: s === 1 ? tau : tau * 0.72,
        startAngle: 0.45,
        role: s === 1 || s === 2 ? 'accent' : 'ink',
        cutRole: s % 2 === 0 ? 'accent' : 'ink',
      }),
    )
  }
  return renderScene3D({ faces }, { yaw: 0.56, pitch: 0.34 })
}

// 19. Oceanic Subduction Tectonic Slab Tomography
function subductionSlabTomography(isotherms: number): Mark[] {
  const marks: Mark[] = []
  // Continental overriding plate & subducting oceanic slab
  const cont: Point[] = [[142, 46], [296, 46], [296, 98], [174, 98]]
  const slab: Point[] = [[24, 58], [136, 58], [216, 134], [254, 212], [220, 216], [186, 146], [122, 86], [24, 86]]
  marks.push(
    polyFill(cont, 'ink', 'wash'), strokeLine(cont, 'ink', { closed: true }),
    polyFill(slab, 'accent', 'shade'), strokeLine(slab, 'ink', { closed: true }),
  )
  // Volcanic arc conduit & magma chambers
  marks.push(
    polyFill([[214, 46], [232, 24], [250, 46]], 'accent', 'deep'),
    strokeLine([[232, 34], [232, 136]], 'accent', { stroke: 'fine', dash: 'dashed' }),
  )
  for (let i = 0; i < isotherms; i++) {
    const y = 114 + (96 * i) / max(1, isotherms - 1)
    marks.push(strokeLine([[24, y], [160 + i * 10, y + 12], [296, y]], 'ink', { stroke: 'hairline', dash: 'dotted' }))
  }
  return marks
}

// 20. Basalt Hexagonal Columnar Jointing Terraces
function basaltHexColumns(cols: number): Mark[] {
  const faces: Face3D[] = []
  const r = 13
  for (let q = -cols; q <= cols; q++) {
    for (let s = -cols; s <= cols; s++) {
      if (abs(q + s) > cols) continue
      const cx = 22 * (q + s * 0.5)
      const cz = 22 * (s * 0.866)
      const h = 14 + 34 * exp(-((q * q + s * s) / (cols * cols * 0.9 + 1))) + ((q * 7 + s * 13) & 7) * 3
      const hex: Array<[number, number]> = Array.from({ length: 6 }, (_, i) => [cx + r * cos((tau * i) / 6), cz + r * sin((tau * i) / 6)])
      faces.push(...extrudedPrism3D(hex, -28, -28 + h, { axis: 'y', role: (q + s) % 3 === 0 ? 'accent' : 'ink', capRole: 'accent' }))
    }
  }
  return renderScene3D({ faces }, { yaw: 0.54, pitch: 0.44 })
}

// 21. Folded Anticline & Syncline Stratigraphic Layers
function stratigraphicFolds(strata: number): Mark[] {
  const marks: Mark[] = []
  for (let s = 0; s < strata; s++) {
    const y0 = 36 + (164 * s) / max(1, strata - 1)
    const pts = Array.from({ length: 56 }, (_, i): Point => {
      const t = i / 55
      const x = 22 + 276 * t
      const fold = 26 * sin(t * PI * 2.4 + 0.4) * (0.7 + 0.3 * cos(s * 0.6))
      return clampPoint([x, y0 + fold])
    })
    marks.push(strokeLine(pts, s % 3 === 0 ? 'accent' : 'ink', { stroke: s % 3 === 0 ? 'fine' : 'hairline' }))
  }
  // Thrust fault plane cutting diagonally across beds
  marks.push(strokeLine([[96, 214], [218, 26]], 'accent', { emphasis: true, dash: 'dashed' }))
  return marks
}

// 22. Planetary Impact Crater Central-Peak Ejecta Basin
function impactCraterBasin(rays: number): Mark[] {
  const profile: Array<[number, number]> = [[0, 12], [10, 4], [18, -14], [38, -12], [52, 16], [64, 4], [82, 0]]
  const faces: Face3D[] = [
    ...revolvedSolid3D(profile, 20, { role: 'ink', accentBand: (i) => i === 0 || i === 4 }),
  ]
  const wires: Wire3D[] = []
  for (let i = 0; i < rays; i++) {
    const a = (tau * i) / rays
    wires.push({ pts: [[52 * cos(a), 16, 52 * sin(a)], [92 * cos(a), 0, 92 * sin(a)]], role: 'accent', stroke: 'hairline', dash: 'dotted' })
  }
  return renderScene3D({ faces, wires }, { yaw: 0.45, pitch: 0.5 })
}

// 23. Abyssal Hydrothermal Black-Smoker Chimney Stack
function hydrothermalBlackSmoker(plumes: number): Mark[] {
  const profile: Array<[number, number]> = [[34, -56], [24, -18], [18, 12], [12, 34], [8, 42]]
  const faces: Face3D[] = [
    ...revolvedSolid3D(profile, 14, { role: 'ink', accentBand: (i) => i === 3 }),
  ]
  const wires: Wire3D[] = []
  for (let i = 0; i < plumes; i++) {
    const ph = (tau * i) / plumes
    wires.push({
      pts: Array.from({ length: 16 }, (_, k): Vec3 => {
        const t = k / 15
        const r = 4 + 28 * t
        return [r * cos(ph + t * 2.5), 42 + 48 * t, r * sin(ph + t * 2.5)]
      }),
      role: i % 2 === 0 ? 'accent' : 'ink',
      stroke: 'hairline',
    })
  }
  return renderScene3D({ faces, wires }, { yaw: 0.45, pitch: 0.24 })
}

// 24. Glacial Ice-Core Stratigraphic Paleoclimate Cylinder
function glacialIceCore(bands: number): Mark[] {
  const faces: Face3D[] = [
    ...cylinder3D([0, -56, 0], [0, 56, 0], 26, 26, 16, { role: 'ink', capRole: 'accent' }),
  ]
  const wires: Wire3D[] = []
  const dots: Dot3D[] = []
  for (let i = 0; i < bands; i++) {
    const y = -46 + (92 * i) / max(1, bands - 1)
    wires.push({
      pts: Array.from({ length: 17 }, (_, j): Vec3 => [27 * cos((tau * j) / 16), y + 2 * sin((tau * j) / 8), 27 * sin((tau * j) / 16)]),
      role: i % 3 === 0 ? 'accent' : 'ink',
      stroke: 'hairline',
    })
    dots.push({ pt: [14 * cos(i * 2.3), y, 14 * sin(i * 2.3)], radius: 2, role: 'accent' })
  }
  return renderScene3D({ faces, wires, dots }, { yaw: 0.42, pitch: 0.28 })
}

// 25. Silica Aerogel Ultralight Fractal Nanopore Web
function silicaAerogelNetwork(clusters: number): Mark[] {
  const marks: Mark[] = []
  let seed = 77
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0
    return seed / 4294967296
  }
  const nodes: Point[] = Array.from({ length: clusters * 5 }, () => [32 + rand() * 256, 24 + rand() * 192])
  for (let i = 0; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) {
      const d = hypot(nodes[i][0] - nodes[j][0], nodes[i][1] - nodes[j][1])
      if (d < 46) {
        marks.push(strokeLine([nodes[i], nodes[j]], d < 24 ? 'accent' : 'ink', { stroke: 'hairline' }))
      }
    }
    marks.push(dotMark(nodes[i], i % 4 === 0 ? 3.2 : 1.8, i % 4 === 0 ? 'accent' : 'ink', 'shade'))
  }
  return marks
}

export const REAL_MATERIALS_STUDIES: readonly Study[] = [
  matStudy('carbon-nanotube-chiral', 'Chiral carbon nanotube cylinder', 'Physics', ['nanotech', 'crystal'], ['CNT', 'single-wall nanotube', 'graphene tube'], 'Rolled hexagonal carbon sp² lattice forming a seamless cylindrical single-wall nanotube.', '3D projected hexagonal bond lattice rolled onto a cylinder over N axial ring tiers.', ['Axial rings', 4, 7, 10], carbonNanotubeCylinder),
  matStudy('fullerene-c60-buckyball', 'Fullerene C60 buckyball cage', 'Physics', ['nanotech', 'polyhedra'], ['buckyball', 'C60', 'buckminsterfullerene'], 'Shaded 3D spherical carbon-60 polyhedral cage built from interlocking geodesic triangulations.', 'Shaded 3D icosahedral geodesic subdivision cage highlighting pentagonal defect facets.', ['Cage frequency', 1, 2, 3], fullereneBuckyball),
  matStudy('graphene-moire-bilayer', 'Twisted bilayer graphene moiré', 'Physics', ['quantum', 'nanotech'], ['magic angle graphene', 'moire superlattice', 'bilayer graphene'], 'Superimposed hexagonal graphene monolayers twisted by a small magic angle to produce long-wavelength moiré flat bands.', 'Two rotated hexagonal honeycomb lattices generating emergent periodic moiré interference.', ['Twist step', 1, 3, 6], grapheneMoireBilayer, 'math-derived'),
  matStudy('diamond-crystal-cell', 'Diamond tetrahedral sp³ cell', 'Physics', ['crystal', 'mineralogy'], ['diamond lattice', 'sp3 carbon', 'zincblende'], 'Cubic unit cell of diamond showing interpenetrating face-centered tetrahedral covalent bonds.', '3D cubic unit frame containing N interior tetrahedral carbon atoms bonded to four equidistant neighbors.', ['Tetrahedra', 2, 4, 4], diamondCrystalCell),
  matStudy('perovskite-octahedra', 'Perovskite ABX3 octahedral cage', 'Physics', ['crystal', 'energy'], ['perovskite solar', 'ABX3', 'octahedral crystal'], 'Corner-sharing metal-halide octahedra cradling central A-site cations inside a high-efficiency photovoltaic lattice.', 'Shaded 3D N×N grid of corner-sharing octahedra framing interstitial A-site spheres.', ['Lattice size', 2, 3, 4], perovskiteOctahedra),
  matStudy('zeolite-nanopore-cage', 'Zeolite nanoporous sieve cage', 'Physics', ['crystal', 'nanotech'], ['zeolite', 'molecular sieve', 'aluminosilicate'], 'Aluminosilicate framework forming a uniform sub-nanometer central catalytic supercage ringed by hexagonal windows.', 'Central 12-ring catalytic pore surrounded by N hexagonal sodalite channel units.', ['Ring windows', 5, 6, 8], zeoliteNanoporeCage),
  matStudy('mof-reticular-cube', 'MOF-5 reticular crystal cube', 'Physics', ['crystal', 'nanotech'], ['metal-organic framework', 'MOF-5', 'porous crystal'], 'Open reticular 3D cubic lattice linking metal-oxide corner clusters via rigid organic struts for ultra-high surface-area gas storage.', 'Shaded 3D N×N×N cubic truss of metal-cluster cubes joined by cylindrical linker rods.', ['Cell divisions', 1, 2, 3], mofReticularCube),
  matStudy('auxetic-honeycomb', 'Auxetic re-entrant honeycomb', 'Physics', ['metamaterials', 'mechanics'], ['auxetic', 'negative Poisson ratio', 're-entrant lattice'], 'Mechanical metamaterial whose inward-folding bow-tie cells expand laterally instead of thinning when stretched axially.', 'Tiled grid of concave bow-tie re-entrant structural cells.', ['Grid columns', 4, 6, 8], auxeticHoneycomb),
  matStudy('gyroid-tpms-lattice', 'Gyroid TPMS minimal metamaterial', 'Mathematics', ['metamaterials', 'surfaces'], ['gyroid', 'TPMS', 'minimal surface'], 'Cross-sectional iso-contours of the bicontinuous triply periodic Gyroid minimal surface prized for ultralight 3D-printed structures.', 'Marching-squares slice of sin(kx)cos(ky) + sin(ky)cos(kz) + sin(kz)cos(kx).', ['Unit frequency', 2, 3, 5], gyroidTpmsLattice, 'math-derived'),
  matStudy('schwarz-p-tpms', 'Schwarz-P cubic minimal lattice', 'Mathematics', ['metamaterials', 'surfaces'], ['Schwarz P', 'plumber nightmare', 'minimal lattice'], 'Periodic interconnected tunnel contours of Hermann Schwarz’s primitive cubic minimal surface.', 'Marching-squares level sets of cos(kx) + cos(ky) + const.', ['Periodic cells', 2, 3, 5], schwarzPTpms, 'math-derived'),
  matStudy('octet-truss-microlattice', 'Octet-truss microlattice', 'Physics', ['metamaterials', 'architecture'], ['octet truss', 'aerospace microlattice', 'stretch-dominated'], 'Stretch-dominated 3D octet-truss foam uniting face-centered cubic struts with octahedral diagonal cores.', 'N stacked 3D layers of cubic and diagonal octahedral truss struts.', ['Truss layers', 2, 3, 4], octetTrussMicrolattice),
  matStudy('miura-ori-origami', 'Miura-ori deployable origami', 'Mathematics', ['origami', 'spacecraft'], ['Miura fold', 'solar array origami', 'rigid foldable'], 'Single-degree-of-freedom rigid-foldable space origami sheet collapsing flat for rocket fairings and deploying smoothly in orbit.', 'Shaded 3D corrugated parallelogram mesh alternating mountain and valley zigzag creases.', ['Fold columns', 4, 6, 8], miuraOriOrigami, 'math-derived'),
  matStudy('yoshimura-buckling-shell', 'Yoshimura buckling cylinder', 'Mathematics', ['origami', 'mechanics'], ['Yoshimura pattern', 'cylindrical origami', 'diamond buckling'], 'Triangulated diamond-fold buckling mode of thin-walled axial aerospace cylinders.', 'Shaded 3D cylindrical shell faceted into N staggered rings of triangular Yoshimura diamonds.', ['Buckle rings', 3, 5, 7], yoshimuraBucklingShell),
  matStudy('nacre-brick-mortar', 'Nacre brick-and-mortar ceramic', 'Physics', ['biomechanics', 'metamaterials'], ['mother of pearl', 'nacre', 'crack deflection'], 'Staggered aragonite mineral platelets bonded by compliant biopolymer mortar that forces propagating cracks into tortuous zigzags.', 'N staggered platelet courses arresting a deflected accent crack path.', ['Platelet courses', 6, 9, 12], nacreBrickMortar),
  matStudy('valles-marineris-map', 'Valles Marineris rift elevation', 'Physics', ['geology', 'planetary'], ['Mars canyon', 'Valles Marineris', 'topographic contours'], 'Marching-squares topographic elevation map of a 4,000 km tectonic planetary rift canyon flanked by fractured plateau rims.', 'Stitched marching-squares elevation contours across a sinuous deep trough.', ['Contour levels', 5, 8, 12], vallesMarinerisMap, 'math-derived'),
  matStudy('olympus-mons-caldera', 'Olympus Mons caldera contours', 'Physics', ['geology', 'planetary'], ['shield volcano', 'Olympus Mons', 'nested caldera'], 'Topographic heightfield of a giant Martian shield volcano crowned by overlapping nested summit collapse calderas.', 'Marching-squares contours of a broad Gaussian shield indented by dual summit collapse pits.', ['Elevation rings', 5, 8, 11], olympusMonsCaldera, 'math-derived'),
  matStudy('enceladus-cryo-plume', 'Enceladus tiger-stripe plume', 'Physics', ['geology', 'astrophysics'], ['Enceladus geysers', 'cryovolcano', 'icy moon'], 'Subsurface ocean water-ice jets venting supersonically through warm tectonic tiger-stripe fissures at Enceladus’s south pole.', 'Shaded geodesic icy hemisphere venting N diverging supersonic cryovolcanic plumes.', ['Geyser fissures', 3, 5, 7], enceladusCryoPlume),
  matStudy('io-planetary-cutaway', 'Io tidal-mantle cutaway', 'Physics', ['geology', 'planetary'], ['planetary interior', 'Io core', 'mantle cutaway'], 'Nested 3D spherical cutaway exposing a metallic core, partially molten silicate magma ocean and sulfurous volcanic crust.', 'N concentric 260° revolved spherical shells revealing internal planetary differentiation.', ['Interior shells', 2, 4, 5], ioPlanetaryCutaway),
  matStudy('subduction-slab-tomography', 'Oceanic subduction tomography', 'Physics', ['geology', 'planetary'], ['plate tectonics', 'subduction zone', 'volcanic arc'], 'Cross-sectional geophysical tomography of dense oceanic lithosphere diving beneath a continental margin to trigger arc volcanism.', 'Overriding continental crust, dipping oceanic slab, magma conduit and N mantle isotherms.', ['Mantle isotherms', 3, 5, 7], subductionSlabTomography),
  matStudy('basalt-hex-columns', 'Basalt hexagonal columns', 'Illustration', ['geology', 'crystal'], ['Giant Causeway', 'columnar basalt', 'cooling fractures'], 'Stepped hexagonal volcanic basalt prisms formed by uniform thermal contraction cracking of cooling lava flows.', 'Shaded 3D cluster of extruded hexagonal prisms rising toward a central terraced crest.', ['Cluster radius', 2, 3, 4], basaltHexColumns),
  matStudy('stratigraphic-folds', 'Anticline stratigraphic folds', 'Physics', ['geology', 'planetary'], ['geological strata', 'anticline fold', 'thrust fault'], 'Compressional sedimentary strata buckled into wave-like anticlines and synclines sliced by a diagonal reverse thrust fault.', 'N sinusoidal folded sedimentary horizons offset along a dashed diagonal fault plane.', ['Sedimentary beds', 6, 10, 14], stratigraphicFolds),
  matStudy('impact-crater-basin', 'Central-peak impact crater', 'Physics', ['geology', 'planetary'], ['complex crater', 'central peak', 'ejecta rays'], 'Shaded 3D complex planetary impact basin with terraced rim walls, rebound central peak and radial ballistic ejecta rays.', 'Revolved crater-basin profile with central uplift peak and N radial ejecta streamers.', ['Ejecta rays', 8, 14, 20], impactCraterBasin),
  matStudy('hydrothermal-black-smoker', 'Hydrothermal black smoker', 'Physics', ['geology', 'marine'], ['deep-sea vent', 'black smoker', 'sulfide chimney'], 'Tapered mineral sulfide chimney on the abyssal ocean floor venting turbulent superheated hydrothermal plumes.', 'Revolved volcanic vent spire discharging N helical buoyant plume filaments.', ['Plume filaments', 4, 7, 10], hydrothermalBlackSmoker),
  matStudy('glacial-ice-core', 'Glacial paleoclimate ice core', 'Physics', ['geology', 'climate'], ['ice core', 'paleoclimate', 'trapped bubbles'], 'Extracted polar glacier cylinder preserving annual snowfall bands, volcanic ash horizons and ancient trapped air bubbles.', 'Shaded 3D core cylinder banded by N annual stratigraphic horizons and trapped gas pockets.', ['Annual bands', 6, 10, 14], glacialIceCore),
  matStudy('silica-aerogel-network', 'Silica aerogel fractal pores', 'Physics', ['nanotech', 'metamaterials'], ['aerogel', 'frozen smoke', 'nanoporous web'], '99%-air mesoporous silica gel formed by a sparse percolating network of cross-linked nanometer glass pearls.', 'Deterministic percolating cluster graph of N×5 silica nanoparticle nodes and cross-links.', ['Cluster density', 5, 9, 13], silicaAerogelNetwork),
]
