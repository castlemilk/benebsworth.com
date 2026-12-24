import type { Mark, Point, Study } from './definition'
import { clampPoint, closedSpline, cubicSpline, dotMark, polyFill, strokeLine, variableRibbon } from './engraving'

const { PI, cos, sin, exp, sqrt, max } = Math
const tau = 2 * PI

function xenoStudy(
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
    tags: ['scifi', 'futuristic', 'xenobiology', 'fauna', ...tags],
    aliases,
    parameters: [{ key: 'detail', label, min: minV, max: maxV, step: 1, initial }],
    model: ({ detail }) => ({ marks: draw(detail) }),
  }
}

// 1. Ernst Haeckel Radiolarian Silica Skeleton (paired with 3D model!)
function radiolarianTest(spines: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  const R = 52
  marks.push(
    { kind: 'circle', center: [cx, cy], radius: R, role: 'ink', paint: 'fill', tone: 'wash' },
    { kind: 'circle', center: [cx, cy], radius: R, role: 'ink' },
    { kind: 'circle', center: [cx, cy], radius: 30, role: 'accent', stroke: 'fine' },
  )
  // Perforated silica test pores arranged in concentric rings
  for (let i = 0; i < 12; i++) {
    const a = (tau * i) / 12
    marks.push({ kind: 'circle', center: [cx + 40 * cos(a), cy + 40 * sin(a)], radius: 5.5, role: 'ink', stroke: 'hairline' })
  }
  for (let i = 0; i < 6; i++) {
    const a = (tau * i) / 6 + 0.25
    marks.push({ kind: 'circle', center: [cx + 17 * cos(a), cy + 17 * sin(a)], radius: 5, role: 'accent', stroke: 'hairline' })
  }
  // Long radiating opaline silica needle spines
  for (let i = 0; i < spines; i++) {
    const a = (tau * i) / spines
    const baseL: Point = [cx + R * cos(a - 0.06), cy + R * sin(a - 0.06)]
    const baseR: Point = [cx + R * cos(a + 0.06), cy + R * sin(a + 0.06)]
    const tip: Point = clampPoint([cx + (98 + (i % 2) * 8) * cos(a), cy + (98 + (i % 2) * 8) * sin(a)])
    marks.push(polyFill([baseL, tip, baseR], i % 2 === 0 ? 'accent' : 'ink', 'shade'), strokeLine([baseL, tip, baseR], 'ink', { closed: true, stroke: 'hairline' }))
  }
  return marks
}

// 2. Deep-Sea Bioluminescent Siphonophore Chain
function siphonophoreChain(zooids: number): Mark[] {
  const marks: Mark[] = []
  const spine = (t: number): Point => [36 + 248 * t, 96 + 34 * sin(t * PI * 2.2)]
  const pts = Array.from({ length: 48 }, (_, i) => spine(i / 47))
  marks.push(strokeLine(pts, 'accent', { stroke: 'fine' }))
  for (let i = 0; i < zooids; i++) {
    const t = (i + 0.5) / zooids
    const p = spine(t)
    const r = 13 - i * 0.4
    // Swimming nectophore bell + dangling glowing dactylozooid filaments
    marks.push(
      { kind: 'circle', center: [p[0], p[1] - 10], radius: max(5, r), role: 'ink', paint: 'fill', tone: 'wash' },
      { kind: 'circle', center: [p[0], p[1] - 10], radius: max(5, r), role: 'ink', stroke: 'fine' },
      cubicSpline([p, [p[0] - 8, p[1] + 28], [p[0] + 6, p[1] + 64]], 'accent', { stroke: 'hairline' }),
      dotMark(p, 2.4, 'accent', 'deep'),
    )
  }
  return marks
}

// 3. Ctenophore Iridescent Comb Jelly
function ctenophoreCombJelly(combs: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 104
  const body = Array.from({ length: 48 }, (_, i): Point => {
    const a = (tau * i) / 48
    return [cx + 58 * cos(a), cy + 72 * sin(a)]
  })
  marks.push(polyFill(body, 'ink', 'mist'), strokeLine(body, 'ink', { closed: true }))
  // 8 meridional iridescent ciliary comb rows
  for (let i = 0; i < combs; i++) {
    const f = -0.82 + (1.64 * i) / max(1, combs - 1)
    const pts = Array.from({ length: 24 }, (_, j): Point => {
      const t = -1 + (2 * j) / 23
      return [cx + 56 * f * sqrt(max(0, 1 - t * t)), cy + 70 * t]
    })
    marks.push(strokeLine(pts, i % 2 === 0 ? 'accent' : 'ink', { stroke: 'fine', dash: 'dotted' }))
  }
  // Twin trailing colloblast tentacles
  for (const s of [-1, 1] as const) {
    marks.push(cubicSpline([[cx + s * 18, cy + 68], [cx + s * 42, 194], [cx + s * 22, 224]], 'accent', { stroke: 'hairline' }))
  }
  return marks
}

// 4. Deep-Sea Vampire Squid Webbed Cloak
function vampireSquid(photophores: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  // Bell mantle + twin rounded ear fins
  const mantle: Point[] = [[cx, 24], [cx + 34, 48], [cx + 38, 96], [cx + 88, 178], [cx + 52, 198], [cx, 184], [cx - 52, 198], [cx - 88, 178], [cx - 38, 96], [cx - 34, 48]]
  marks.push(closedSpline(mantle, 'ink', { paint: 'fill', tone: 'wash' }), closedSpline(mantle, 'ink', { paint: 'stroke' }))
  // Glowing deep-sea eyes + radiating arm ribs + bioluminescent arm-tip photophores
  for (const s of [-1, 1] as const) {
    marks.push({ kind: 'circle', center: [cx + s * 18, 92], radius: 7, role: 'accent', paint: 'fill', tone: 'deep' })
  }
  for (let i = 0; i < photophores; i++) {
    const f = -1 + (2 * i) / max(1, photophores - 1)
    const tip: Point = [cx + f * 82, 186 + 14 * cos(f * PI)]
    marks.push(cubicSpline([[cx + f * 22, 108], [cx + f * 52, 148], tip], 'ink', { stroke: 'hairline' }), dotMark(tip, 3.2, 'accent', 'deep'))
  }
  return marks
}

// 5. Abyssal Anglerfish Bioluminescent Lure & Fangs
function anglerfishLure(fangs: number): Mark[] {
  const marks: Mark[] = []
  // Globular abyssal silhouette facing right
  const body: Point[] = [[64, 134], [94, 88], [156, 78], [216, 114], [212, 178], [148, 196], [84, 178]]
  marks.push(closedSpline(body, 'ink', { paint: 'fill', tone: 'shade' }), closedSpline(body, 'ink', { paint: 'stroke' }))
  // Arched dorsal illicium fishing rod + glowing esca bioluminescent lantern!
  const esca: Point = [258, 86]
  marks.push(
    cubicSpline([[148, 82], [186, 36], [238, 46], esca], 'ink', { stroke: 'fine' }),
    { kind: 'circle', center: esca, radius: 18, role: 'accent', paint: 'fill', tone: 'mist' },
    { kind: 'circle', center: esca, radius: 9, role: 'accent', paint: 'fill', tone: 'wash' },
    dotMark(esca, 4, 'accent', 'deep'),
  )
  // Translucent needle-like recurved abyssal fangs
  for (let i = 0; i < fangs; i++) {
    const x = 166 + (54 * i) / max(1, fangs - 1)
    marks.push(strokeLine([[x, 168], [x - 5, 138]], 'accent', { stroke: 'fine' }))
    marks.push(strokeLine([[x - 4, 120], [x - 8, 144]], 'ink', { stroke: 'hairline' }))
  }
  marks.push(dotMark([168, 106], 3.5, 'accent', 'deep'))
  return marks
}

// 6. Cyber-Augmented Logarithmic Nautilus Shell
function nautilusCyberShell(conduits: number): Mark[] {
  const marks: Mark[] = []
  const cx = 162
  const cy = 124
  const pt = (th: number): Point => {
    const r = 7 * exp(0.175 * th)
    return clampPoint([cx + r * cos(th), cy + r * sin(th)])
  }
  const outer = Array.from({ length: 120 }, (_, i) => pt((2.5 * tau * i) / 119))
  marks.push(strokeLine(outer, 'ink'))
  // Mechanical pressure bulkhead septa + glowing internal siphuncle conduit
  const siph = Array.from({ length: 80 }, (_, i) => {
    const th = (2.2 * tau * i) / 79
    const r = 4.6 * exp(0.175 * th)
    return clampPoint([cx + r * cos(th), cy + r * sin(th)])
  })
  marks.push(strokeLine(siph, 'accent', { stroke: 'fine', dash: 'dashed' }))
  for (let i = 0; i < conduits; i++) {
    const th = 0.6 * tau + (1.85 * tau * i) / conduits
    marks.push(strokeLine([pt(th - tau), pt(th)], i % 3 === 0 ? 'accent' : 'ink', { stroke: 'hairline' }), dotMark(pt(th), 1.8, 'accent', 'deep'))
  }
  return marks
}

// 7. Tardigrade (Water Bear) Microscopic Cuticle
function tardigradeBear(segments: number): Mark[] {
  const marks: Mark[] = []
  const body: Point[] = [[54, 118], [84, 78], [156, 70], [228, 78], [268, 114], [254, 152], [192, 166], [108, 164], [62, 144]]
  marks.push(closedSpline(body, 'ink', { paint: 'fill', tone: 'wash' }), closedSpline(body, 'ink', { paint: 'stroke' }))
  // Tubular stylet feeding mouth + segmented dorsal cuticle plates + 4 clawed lobopods
  marks.push({ kind: 'circle', center: [54, 128], radius: 8, role: 'accent', stroke: 'fine' })
  for (let i = 1; i <= segments; i++) {
    const x = 92 + (142 * i) / (segments + 1)
    marks.push(cubicSpline([[x, 74], [x + 8, 118], [x, 164]], 'ink', { stroke: 'hairline' }))
  }
  for (const lx of [98, 146, 194, 242]) {
    marks.push(
      ...variableRibbon((t) => [lx + t * 4, 158 + 38 * t], (t) => 14 * (1 - 0.55 * t), 'ink', { steps: 6, tone: 'shade', outline: 'fine' }),
      strokeLine([[lx - 4, 194], [lx - 8, 206]], 'accent', { stroke: 'hairline' }),
      strokeLine([[lx + 4, 194], [lx + 4, 208]], 'accent', { stroke: 'hairline' }),
      strokeLine([[lx + 9, 194], [lx + 14, 206]], 'accent', { stroke: 'hairline' }),
    )
  }
  return marks
}

// 8. Bacteriophage T4 Viral Nanomachine (paired with 3D model!)
function bacteriophageT4(coils: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  // Elongated icosahedral protein capsid head
  const head: Point[] = [[cx, 22], [cx + 36, 46], [cx + 36, 94], [cx, 116], [cx - 36, 94], [cx - 36, 46]]
  marks.push(
    polyFill(head, 'accent', 'wash'),
    strokeLine(head, 'ink', { closed: true }),
    strokeLine([[cx, 22], [cx, 116]], 'ink', { stroke: 'hairline' }),
    strokeLine([[cx - 36, 46], [cx + 36, 94]], 'ink', { stroke: 'hairline' }),
    strokeLine([[cx + 36, 46], [cx - 36, 94]], 'ink', { stroke: 'hairline' }),
  )
  // Helical contractile tail sheath & hexagonal baseplate
  for (let i = 0; i < coils; i++) {
    const y = 118 + (56 * i) / max(1, coils - 1)
    marks.push(strokeLine([[cx - 10, y], [cx + 10, y + 3]], i % 2 === 0 ? 'accent' : 'ink', { stroke: 'fine' }))
  }
  marks.push(polyFill([[cx - 18, 174], [cx + 18, 174], [cx + 14, 184], [cx - 14, 184]], 'ink', 'deep'))
  // 6 articulated spider-like tail fibers gripping host membrane
  for (const s of [-1, 1] as const) {
    for (const [kx, ky, fx] of [[42, 154, 72], [58, 168, 96], [28, 188, 48]] as const) {
      marks.push(strokeLine([[cx + s * 14, 178], [cx + s * kx, ky], [cx + s * fx, 218]], 'ink', { stroke: 'fine' }), dotMark([cx + s * kx, ky], 2.2, 'accent', 'deep'))
    }
  }
  return marks
}

// 9. Centric Diatom Geometric Silica Frustule
function diatomCentric(spokes: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  for (const r of [92, 74, 48, 22]) {
    marks.push({ kind: 'circle', center: [cx, cy], radius: r, role: r === 48 ? 'accent' : 'ink', stroke: r === 92 ? undefined : 'hairline' })
  }
  for (let i = 0; i < spokes; i++) {
    const a = (tau * i) / spokes
    marks.push(strokeLine([[cx + 22 * cos(a), cy + 22 * sin(a)], [cx + 92 * cos(a), cy + 92 * sin(a)]], 'ink', { stroke: 'hairline' }))
    marks.push(dotMark([cx + 60 * cos(a + 0.08), cy + 60 * sin(a + 0.08)], 2.2, i % 2 === 0 ? 'accent' : 'ink', 'shade'))
    marks.push(dotMark([cx + 83 * cos(a), cy + 83 * sin(a)], 1.8, 'ink', 'deep'))
  }
  return marks
}

// 10. Coccolithophore Calcitic Shield Microalgae
function coccolithophoreArmor(plates: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  marks.push({ kind: 'circle', center: [cx, cy], radius: 74, role: 'ink', paint: 'fill', tone: 'mist' })
  // Overlapping radial coccolith calcite shields covering the sphere
  for (let i = 0; i < plates; i++) {
    const r = i === 0 ? 0 : 18 + 54 * sqrt(i / plates)
    const a = i * 2.3999632
    const px = cx + r * cos(a)
    const py = cy + r * sin(a)
    const pr = 19 - r * 0.07
    marks.push(
      { kind: 'circle', center: [px, py], radius: pr, role: i % 3 === 0 ? 'accent' : 'ink', paint: 'fill', tone: 'wash' },
      { kind: 'circle', center: [px, py], radius: pr, role: i % 3 === 0 ? 'accent' : 'ink', stroke: 'fine' },
      { kind: 'circle', center: [px, py], radius: pr * 0.45, role: 'ink', stroke: 'hairline' },
    )
  }
  return marks
}

// 11. Foraminifera Planktonic Spiral Chambered Test
function foraminiferaTest(chambers: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 122
  for (let i = 0; i < chambers; i++) {
    const t = i / max(1, chambers - 1)
    const a = t * tau * 1.45
    const dist = 12 + 54 * t
    const r = 9 + 24 * t * t
    const p: Point = clampPoint([cx + dist * cos(a), cy + dist * sin(a)])
    marks.push(
      { kind: 'circle', center: p, radius: r, role: i === chambers - 1 ? 'accent' : 'ink', paint: 'fill', tone: i % 2 === 0 ? 'wash' : 'shade' },
      { kind: 'circle', center: p, radius: r, role: 'ink', stroke: 'fine' },
    )
  }
  return marks
}

// 12. Articulated Crinoid Feather-Star Sea Lily
function crinoidSeaLily(arms: number): Mark[] {
  const marks: Mark[] = []
  // Articulated columnal stalk rising from seafloor
  const stalk = (t: number): Point => [160 + 10 * sin(t * PI), 218 - 88 * t]
  marks.push(...variableRibbon(stalk, () => 6.5, 'ink', { steps: 14, tone: 'shade', outline: 'fine' }))
  const calyx: Point = [160, 130]
  // Radiating pinnate feathery feeding arms
  for (let i = 0; i < arms; i++) {
    const f = -1 + (2 * i) / max(1, arms - 1)
    const a = -PI / 2 + f * 1.08
    const tip = clampPoint([calyx[0] + 104 * cos(a), calyx[1] + 104 * sin(a)])
    const ctrl = clampPoint([calyx[0] + 54 * cos(a - f * 0.25), calyx[1] + 54 * sin(a - f * 0.25)])
    marks.push(cubicSpline([calyx, ctrl, tip], i % 2 === 0 ? 'accent' : 'ink', { stroke: 'fine' }))
    for (let p = 1; p <= 6; p++) {
      const u = p / 7
      const bx = (1 - u) * (1 - u) * calyx[0] + 2 * (1 - u) * u * ctrl[0] + u * u * tip[0]
      const by = (1 - u) * (1 - u) * calyx[1] + 2 * (1 - u) * u * ctrl[1] + u * u * tip[1]
      marks.push(strokeLine([[bx, by], clampPoint([bx + 8 * cos(a + 0.9), by + 8 * sin(a + 0.9)])], 'ink', { stroke: 'hairline' }))
      marks.push(strokeLine([[bx, by], clampPoint([bx + 8 * cos(a - 0.9), by + 8 * sin(a - 0.9)])], 'ink', { stroke: 'hairline' }))
    }
  }
  return marks
}

// 13. Venus' Flower Basket Glass Sponge Silica Lattice
function glassSpongeLattice(strands: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const env = (t: number) => 38 + 18 * sin(t * PI) - 10 * t
  for (let s = 0; s < strands; s++) {
    for (const dir of [-1, 1] as const) {
      const pts = Array.from({ length: 36 }, (_, i): Point => {
        const t = i / 35
        const phase = t * PI * 3.2 + (tau * s) / strands
        return clampPoint([cx + dir * env(t) * sin(phase), 24 + 192 * t])
      })
      marks.push(strokeLine(pts, s % 3 === 0 ? 'accent' : 'ink', { stroke: 'hairline' }))
    }
  }
  // Horizontal reinforcement silica rings
  for (let r = 0; r < 8; r++) {
    const t = r / 7
    const w = env(t)
    marks.push(strokeLine([[cx - w, 24 + 192 * t], [cx + w, 24 + 192 * t]], 'ink', { stroke: 'hairline' }))
  }
  return marks
}

// 14. Mantis Shrimp Spring-Loaded Dactyl Club & Trinocular Eye
function mantisShrimpClub(lamellae: number): Mark[] {
  const marks: Mark[] = []
  // Hyperbolic saddle spring merus + bulbous impact dactyl club
  const merus: Point[] = [[44, 152], [116, 94], [218, 92], [234, 146], [136, 168]]
  const club: Point[] = [[206, 128], [268, 122], [278, 158], [224, 184], [156, 176]]
  marks.push(
    closedSpline(merus, 'ink', { paint: 'fill', tone: 'wash' }),
    closedSpline(club, 'accent', { paint: 'fill', tone: 'shade' }),
    closedSpline(merus, 'ink', { paint: 'stroke' }),
    closedSpline(club, 'accent', { paint: 'stroke' }),
  )
  // Bouligand helicoidal impact-resistant lamellae bands inside club
  for (let i = 1; i <= lamellae; i++) {
    const x = 174 + (88 * i) / (lamellae + 1)
    marks.push(cubicSpline([[x, 134], [x + 8, 156], [x, 178]], 'ink', { stroke: 'hairline' }))
  }
  // Stalked trinocular compound eye with triple midband
  marks.push(
    { kind: 'circle', center: [92, 62], radius: 22, role: 'accent', paint: 'fill', tone: 'wash' },
    { kind: 'circle', center: [92, 62], radius: 22, role: 'ink', stroke: 'fine' },
    strokeLine([[72, 62], [112, 62]], 'accent', { emphasis: true }),
    strokeLine([[92, 84], [108, 114]], 'ink', { stroke: 'fine' }),
  )
  return marks
}

// 15. Morpho Butterfly Photonic Tree Nanostructure
function morphoPhotonic(lamellae: number): Mark[] {
  const marks: Mark[] = []
  // Periodic Christmas-tree ridge cross-sections producing structural blue diffraction
  for (let tree = 0; tree < 4; tree++) {
    const cx = 64 + tree * 64
    marks.push(strokeLine([[cx, 206], [cx, 48]], 'ink', { emphasis: true }))
    for (let i = 0; i < lamellae; i++) {
      const y = 60 + (136 * i) / max(1, lamellae - 1)
      const w = 10 + (i / lamellae) * 14
      marks.push(strokeLine([[cx - w, y], [cx + w, y]], i % 2 === 0 ? 'accent' : 'ink', { stroke: 'fine' }))
    }
  }
  // Constructively interfering blue light reflections escaping upward
  for (let r = 0; r < 5; r++) {
    marks.push(strokeLine([[46 + r * 56, 76], [76 + r * 56, 22]], 'accent', { stroke: 'hairline', dash: 'dashed' }))
  }
  marks.push(strokeLine([[28, 206], [292, 206]], 'ink'))
  return marks
}

// 16. Gecko Hierarchical Setae & Spatulae Adhesion Array
function geckoSetae(branches: number): Mark[] {
  const marks: Mark[] = []
  const drawBranch = (x: number, y: number, len: number, a: number, depth: number) => {
    const nx = clampPoint([x + len * cos(a), y + len * sin(a)])
    marks.push(strokeLine([[x, y], nx], depth === 1 ? 'accent' : 'ink', { stroke: depth === 3 ? undefined : depth === 2 ? 'fine' : 'hairline' }))
    if (depth <= 1) {
      marks.push(dotMark(nx, 2.2, 'accent', 'deep'))
      return
    }
    const fan = depth === 3 ? branches : 3
    for (let i = 0; i < fan; i++) {
      const spread = -0.58 + (1.16 * i) / max(1, fan - 1)
      drawBranch(nx[0], nx[1], len * 0.62, a + spread, depth - 1)
    }
  }
  marks.push(strokeLine([[28, 214], [292, 214]], 'ink'))
  for (const sx of [96, 160, 224]) drawBranch(sx, 214, 58, -PI / 2, 3)
  return marks
}

// 17. Dragonfly Wing Structural Venation Lattice
function dragonflyWingVoronoi(cells: number): Mark[] {
  const marks: Mark[] = []
  const wing: Point[] = [[24, 118], [96, 76], [218, 72], [294, 96], [278, 138], [198, 166], [96, 164], [24, 132]]
  marks.push(closedSpline(wing, 'ink', { paint: 'fill', tone: 'mist' }), closedSpline(wing, 'ink', { paint: 'stroke' }))
  // Longitudinal primary wing spars + pterostigma weight cell
  marks.push(cubicSpline([[24, 122], [128, 98], [286, 98]], 'ink', { stroke: 'fine' }), cubicSpline([[24, 126], [136, 128], [274, 124]], 'ink', { stroke: 'hairline' }))
  marks.push(polyFill([[228, 76], [262, 82], [258, 96], [224, 90]], 'accent', 'deep'))
  for (let i = 1; i <= cells; i++) {
    const x = 44 + (232 * i) / (cells + 1)
    const yTop = 78 + 18 * ((x - 160) / 140) ** 2
    const yBot = 160 - 24 * ((x - 160) / 140) ** 2
    marks.push(strokeLine([[x, yTop], [x + (i % 2 ? 6 : -6), (yTop + yBot) / 2], [x, yBot]], i % 4 === 0 ? 'accent' : 'ink', { stroke: 'hairline' }))
  }
  return marks
}

// 18. Volcanic Calcite Barnacle & Feathery Cirri
function barnacleCone(cirri: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  // Overlapping calcareous volcano wall plates
  const wall: Point[] = [[64, 212], [108, 112], [212, 112], [256, 212]]
  marks.push(polyFill(wall, 'ink', 'wash'), strokeLine(wall, 'ink', { closed: true }))
  for (const xTop of [128, 160, 192]) {
    marks.push(strokeLine([[xTop, 112], [cx + (xTop - cx) * 1.9, 212]], 'ink', { stroke: 'fine' }))
  }
  // Sweeping arched filter-feeding cirri plumes emerging from operculum
  for (let i = 0; i < cirri; i++) {
    const f = i / max(1, cirri - 1)
    const tip = clampPoint([184 + 92 * f, 26 + 52 * f])
    marks.push(cubicSpline([[148 + f * 18, 112], [148 + f * 36, 56 + f * 12], tip], i % 2 === 0 ? 'accent' : 'ink', { stroke: 'fine' }))
  }
  return marks
}

// 19. Pentaradial Sea Urchin Test Star
function seaUrchinStar(rows: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  marks.push({ kind: 'circle', center: [cx, cy], radius: 92, role: 'ink', paint: 'fill', tone: 'mist' }, { kind: 'circle', center: [cx, cy], radius: 92, role: 'ink' })
  // Five-fold ambulacral petals with paired tube-foot tubercle rows
  for (let p = 0; p < 5; p++) {
    const a = -PI / 2 + (tau * p) / 5
    for (let r = 1; r <= rows; r++) {
      const f = r / (rows + 0.5)
      const dist = 16 + 70 * f
      const spread = 14 * sin(f * PI)
      for (const s of [-1, 1] as const) {
        const px = cx + dist * cos(a) - s * spread * sin(a)
        const py = cy + dist * sin(a) + s * spread * cos(a)
        marks.push(dotMark([px, py], 1.6 + 1.8 * sin(f * PI), p % 2 === 0 ? 'accent' : 'ink', 'deep'))
      }
    }
  }
  marks.push({ kind: 'circle', center: [cx, cy], radius: 13, role: 'accent', stroke: 'fine' })
  return marks
}

// 20. Bioluminescent Cyber-Medusa Jellyfish
function cyberMedusa(canals: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const bell = Array.from({ length: 40 }, (_, i): Point => {
    const a = PI + (PI * i) / 39
    return [cx + 76 * cos(a), 112 + 78 * sin(a)]
  })
  marks.push(polyFill([...bell, [cx + 76, 112], [cx - 76, 112]], 'ink', 'wash'), strokeLine(bell, 'ink'))
  for (let i = 0; i < canals; i++) {
    const f = -0.82 + (1.64 * i) / max(1, canals - 1)
    const xEnd = cx + 74 * f
    marks.push(
      cubicSpline([[cx, 36], [cx + 42 * f, 72], [xEnd, 112]], i % 2 === 0 ? 'accent' : 'ink', { stroke: 'hairline' }),
      cubicSpline([[xEnd, 112], [xEnd + 14 * sin(i * 1.4), 166], [xEnd - 10 * sin(i * 1.7), 220]], i % 2 === 0 ? 'accent' : 'ink', { stroke: 'hairline' }),
    )
  }
  return marks
}

// 21. Biomechanical Ribbed Dorsal Carapace
function xenomorphBiomechRib(ribs: number): Mark[] {
  const marks: Mark[] = []
  const spine = (t: number): Point => [38 + 244 * t, 126 - 38 * sin(t * PI * 1.1)]
  marks.push(...variableRibbon(spine, (t) => 16 * sin(t * PI) + 5, 'ink', { steps: 20, tone: 'shade', outline: 'fine' }))
  for (let i = 1; i <= ribs; i++) {
    const t = i / (ribs + 1)
    const p = spine(t)
    const h = 44 * sin(t * PI) + 12
    marks.push(
      cubicSpline([[p[0], p[1] - 4], [p[0] + 10, p[1] - h * 0.6], [p[0] - 8, p[1] - h]], 'accent', { stroke: 'fine' }),
      cubicSpline([[p[0], p[1] + 4], [p[0] - 12, p[1] + h * 0.5], [p[0] + 4, p[1] + h * 0.9]], 'ink', { stroke: 'fine' }),
    )
  }
  return marks
}

// 22. Underground Mycelium Hyphal Nutrient Network
function myceliumWeb(hubs: number): Mark[] {
  const marks: Mark[] = []
  const pts: Point[] = Array.from({ length: hubs }, (_, i) => [44 + ((i * 89 + 23) % 232), 36 + ((i * 57 + 19) % 168)])
  for (let i = 0; i < pts.length; i++) {
    for (let j = i + 1; j < pts.length; j++) {
      const d = Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1])
      if (d < 105) {
        const mx = (pts[i][0] + pts[j][0]) / 2 + ((i - j) % 3) * 7
        const my = (pts[i][1] + pts[j][1]) / 2 + ((i + j) % 3) * 6
        marks.push(cubicSpline([pts[i], clampPoint([mx, my]), pts[j]], d < 62 ? 'accent' : 'ink', { stroke: d < 62 ? 'fine' : 'hairline' }))
      }
    }
    marks.push({ kind: 'circle', center: pts[i], radius: 7, role: 'accent', paint: 'fill', tone: 'wash' }, dotMark(pts[i], 3, 'accent', 'deep'))
  }
  return marks
}

// 23. Physarum Slime-Mold Efficient Transport Network
function physarumWeb(nodes: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  const hubs: Point[] = [
    [cx, cy],
    ...Array.from({ length: nodes }, (_, i): Point => [cx + (64 + (i % 3) * 18) * cos((tau * i) / nodes), cy + (54 + (i % 2) * 18) * sin((tau * i) / nodes)]),
  ]
  for (let i = 1; i < hubs.length; i++) {
    const a = hubs[0]
    const b = hubs[i]
    const c = hubs[(i % (hubs.length - 1)) + 1]
    marks.push(
      cubicSpline([a, [(a[0] + b[0]) / 2 + 8, (a[1] + b[1]) / 2 - 6], b], 'accent', { stroke: 'fine' }),
      cubicSpline([b, [(b[0] + c[0]) / 2, (b[1] + c[1]) / 2 + 6], c], 'ink', { stroke: 'hairline' }),
      dotMark(b, 3.6, 'accent', 'deep'),
    )
  }
  marks.push({ kind: 'circle', center: hubs[0], radius: 9, role: 'accent', paint: 'fill', tone: 'deep' })
  return marks
}

// 24. Radial Scleractinian Coral Polyp Calyx
function coralPolypCalyx(septa: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  marks.push(
    { kind: 'circle', center: [cx, cy], radius: 88, role: 'ink', paint: 'fill', tone: 'mist' },
    { kind: 'circle', center: [cx, cy], radius: 88, role: 'ink' },
    { kind: 'circle', center: [cx, cy], radius: 22, role: 'accent', paint: 'fill', tone: 'shade' },
  )
  for (let i = 0; i < septa; i++) {
    const a = (tau * i) / septa
    const primary = i % 2 === 0
    const r0 = primary ? 22 : 42
    marks.push(strokeLine([[cx + r0 * cos(a), cy + r0 * sin(a)], [cx + 86 * cos(a), cy + 86 * sin(a)]], primary ? 'accent' : 'ink', { stroke: primary ? 'fine' : 'hairline' }))
    if (primary) marks.push(dotMark([cx + 88 * cos(a), cy + 88 * sin(a)], 2.6, 'accent', 'deep'))
  }
  return marks
}

// 25. Minimal Engineered Synthetic Protocell Chassis
function syntheticCellChassis(modules: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  // Double lipid-bilayer vesicle shell
  marks.push(
    { kind: 'circle', center: [cx, cy], radius: 88, role: 'ink', paint: 'fill', tone: 'mist' },
    { kind: 'circle', center: [cx, cy], radius: 88, role: 'ink' },
    { kind: 'circle', center: [cx, cy], radius: 80, role: 'ink', stroke: 'hairline', dash: 'dotted' },
  )
  // Circular minimal engineered genome plasmid ring inside
  marks.push({ kind: 'circle', center: [cx, cy], radius: 44, role: 'accent', stroke: 'fine' })
  for (let i = 0; i < modules; i++) {
    const a = (tau * i) / modules
    const p: Point = [cx + 44 * cos(a), cy + 44 * sin(a)]
    marks.push({ kind: 'circle', center: p, radius: 6, role: 'accent', paint: 'fill', tone: 'deep' })
    // Transmembrane ion-channel protein pores
    const m0: Point = [cx + 76 * cos(a), cy + 76 * sin(a)]
    const m1: Point = [cx + 94 * cos(a), cy + 94 * sin(a)]
    marks.push(strokeLine([m0, m1], 'ink', { emphasis: true }))
  }
  return marks
}

export const SCIFI_BIO_STUDIES: readonly Study[] = [
  xenoStudy('radiolarian-silica-test', 'Radiolarian silica skeleton', ['marine', 'microbiology'], ['Haeckel radiolarian', 'opaline silica test', 'microscopic star'], 'An Ernst Haeckel-inspired planktonic radiolarian armored in a perforated silica sphere and needle spines.', 'Concentric perforated test pores radiating N tapered triangular silica spines.', ['Silica spines', 8, 12, 18], radiolarianTest),
  xenoStudy('siphonophore-colony-chain', 'Bioluminescent siphonophore', ['marine', 'bioluminescence'], ['deep-sea colony', 'siphonophore chain', 'nectophore bells'], 'A colonial deep-sea superorganism chaining translucent swimming bells along a glowing central stem.', 'Sinusoidal colonial stem suspending N swimming bells and trailing filaments.', ['Colony zooids', 5, 8, 12], siphonophoreChain),
  xenoStudy('ctenophore-comb-jelly', 'Ctenophore comb jelly', ['marine', 'bioluminescence'], ['comb jelly', 'iridescent cilia', 'ctenophore'], 'A translucent pelagic comb jelly shimmering along meridional rows of beating ciliary comb plates.', 'Elliptical gelatinous body traversed by dotted ciliary comb meridians and twin tentacles.', ['Comb rows', 5, 8, 11], ctenophoreCombJelly),
  xenoStudy('vampire-squid-cloak', 'Vampire squid photophores', ['marine', 'bioluminescence'], ['Vampyroteuthis', 'deep-sea cephalopod', 'webbed squid'], 'A deep-sea cirrate cephalopod spreading its webbed cloak lined with bioluminescent arm-tip photophores.', 'Webbed bell silhouette with radiating arm ribs and glowing terminal photophore dots.', ['Arm photophores', 5, 8, 10], vampireSquid),
  xenoStudy('anglerfish-biolum-lure', 'Abyssal anglerfish lantern', ['marine', 'bioluminescence'], ['deep-sea anglerfish', 'bioluminescent esca', 'abyssal predator'], 'An abyssal predator suspending a glowing bacterial esca lantern ahead of recurved translucent needle fangs.', 'Globular abyssal silhouette, arched dorsal illicium lure halo and recurved fangs.', ['Needle fangs', 5, 7, 10], anglerfishLure),
  xenoStudy('nautilus-cyber-shell', 'Bio-cybernetic nautilus shell', ['marine', 'cybernetics'], ['augmented nautilus', 'pressure chamber spiral', 'cyber cephalopod'], 'A logarithmic chambered shell integrated with dashed internal pressure-balancing conduits and bulkhead nodes.', 'Logarithmic spiral curve with radial chamber bulkheads and dashed siphuncle conduit.', ['Bulkhead chambers', 12, 18, 26], nautilusCyberShell, 'math-derived'),
  xenoStudy('tardigrade-water-bear', 'Tardigrade extremophile', ['microbiology', 'extremophile'], ['water bear', 'moss piglet', 'cryptobiotic tardigrade'], 'A microscopic radiation-hardened tardigrade bearing segmented cuticle plates and four pairs of clawed lobopods.', 'Segmented barrel cuticle, tubular mouth stylet and four clawed lobopod legs.', ['Cuticle plates', 3, 4, 6], tardigradeBear),
  xenoStudy('bacteriophage-t4-capsid', 'Bacteriophage T4 nanomachine', ['microbiology', 'nanotechnology'], ['T4 phage virus', 'icosahedral capsid', 'viral syringe'], 'A precision biological DNA-injection machine combining an icosahedral capsid, helical sheath and six landing fibers.', 'Faceted icosahedral head, contractile helical tail sheath and six articulated tail fibers.', ['Sheath coils', 6, 9, 13], bacteriophageT4),
  xenoStudy('diatom-centric-frustule', 'Centric diatom frustule', ['marine', 'microbiology'], ['silica microalgae', 'radial diatom', 'areolae shell'], 'A microscopic photosynthetic diatom enclosed in an intricate circular glass frustule with radial pore rows.', 'Concentric circular silica ribs divided into N radial areolae pore sectors.', ['Radial spokes', 12, 18, 28], diatomCentric, 'math-derived'),
  xenoStudy('coccolithophore-armor', 'Coccolithophore calcite armor', ['marine', 'microbiology'], ['calcite microalgae', 'coccolith shields', 'armored plankton'], 'A single-celled ocean microalga armored in overlapping wheel-shaped calcium carbonate shields.', 'Phyllotaxis-packed circular coccolith shields tiling a spherical cell.', ['Calcite plates', 10, 16, 24], coccolithophoreArmor, 'math-derived'),
  xenoStudy('foraminifera-spiral-test', 'Foraminifera chambered test', ['marine', 'microbiology'], ['planktonic foram', 'multilocular shell', 'calcite spiral'], 'Successively larger spherical calcite chambers spiraling outward in a microscopic marine foraminiferan.', 'Growing circular chambers arranged along an expanding spiral.', ['Shell chambers', 6, 10, 14], foraminiferaTest, 'math-derived'),
  xenoStudy('crinoid-sea-lily', 'Crinoid feather-star calyx', ['marine', 'fossils'], ['sea lily', 'pinnate crinoid', 'echinoderm stalk'], 'A stalked deep-sea echinoderm fanning feathered pinnate arms into ocean currents to capture plankton.', 'Articulated stalk supporting N arched arms lined with angled pinnule combs.', ['Feeding arms', 5, 7, 11], crinoidSeaLily),
  xenoStudy('glass-sponge-euplectella', 'Venus’ flower basket sponge', ['marine', 'architecture'], ['Euplectella', 'glass sponge lattice', 'biosilica cylinder'], 'A deep-sea hexactinellid sponge weaving ultra-strong diagonal biosilica trusses into a hollow lattice cylinder.', 'Counter-helical diagonal silica strands reinforced by horizontal collar rings.', ['Silica strands', 5, 8, 12], glassSpongeLattice, 'math-derived'),
  xenoStudy('mantis-shrimp-raptorial', 'Mantis shrimp dactyl club', ['marine', 'biomechatronics'], ['stomatopod strike', 'Bouligand club', 'trinocular eye'], 'The spring-loaded cavitation strike appendage and triple-midband trinocular eye of a peacock mantis shrimp.', 'Saddle-spring merus, lamellae-banded dactyl club and stalked compound eye.', ['Bouligand bands', 4, 6, 10], mantisShrimpClub),
  xenoStudy('morpho-wing-photonic', 'Morpho photonic wing scales', ['optics', 'nanotechnology'], ['structural coloration', 'photonic crystal wing', 'Morpho butterfly'], 'Microscopic Christmas-tree chitin nanostructures diffracting light into permanent pigment-free structural blue.', 'Periodic tiered ridge cross-sections with upward diffracted interference rays.', ['Chitin lamellae', 5, 8, 12], morphoPhotonic),
  xenoStudy('gecko-seta-spatulae', 'Gecko van der Waals setae', ['nanotechnology', 'biomechatronics'], ['gecko adhesion', 'hierarchical setae', 'dry adhesive'], 'Three-tier hierarchical keratin hairs splitting into thousands of nanoscale spatulae for reversible dry adhesion.', 'Recursive three-level branching trunks terminating in terminal spatula pads.', ['Primary splits', 2, 3, 4], geckoSetae, 'math-derived'),
  xenoStudy('dragonfly-wing-voronoi', 'Dragonfly wing spar lattice', ['biomechatronics', 'aerospace'], ['pterostigma wing', 'insect venation', 'corrugated airfoil'], 'Lightweight tensioned wing spars and pterostigma counterbalance enabling agile hovering flight.', 'Campered wing contour with primary spars, weighted pterostigma and staggered cross-veins.', ['Vein cells', 8, 12, 18], dragonflyWingVoronoi),
  xenoStudy('barnacle-calcite-cone', 'Volcanic barnacle & cirri', ['marine', 'fossils'], ['acorn barnacle', 'calcite plates', 'filter-feeding cirri'], 'An armored cone of overlapping calcite plates sweeping feathery jointed cirri nets through tidal water.', 'Trapezoidal calcitic wall plates crowned by arched filter-feeding plumes.', ['Cirri plumes', 4, 6, 9], barnacleCone),
  xenoStudy('sea-urchin-test-star', 'Sea urchin pentaradial test', ['marine', 'symmetry'], ['echinoid shell', 'fivefold ambulacra', 'urchin star'], 'Five-fold pentaradial ambulacral rows studded with ball-and-socket spine tubercles on an echinoid test.', 'Five symmetric radial petals populated with size-graded tubercle dots.', ['Tubercle pairs', 5, 7, 10], seaUrchinStar, 'math-derived'),
  xenoStudy('jellyfish-medusa-cyber', 'Bioluminescent medusa canals', ['marine', 'bioluminescence'], ['radial medusa', 'glowing jellyfish', 'translucent bell'], 'A translucent hydrozoan medusa illuminated by glowing radial gastrovascular canals and trailing tentacles.', 'Hemispherical bell traversed by curved radial canals extending into sinuous tentacles.', ['Radial canals', 5, 8, 12], cyberMedusa),
  xenoStudy('xenomorph-biomech-rib', 'Biomechanical dorsal carapace', ['cybernetics', 'biomechatronics'], ['ribbed exo-carapace', 'biomech spine', 'xenomorph ribs'], 'An articulated dorsal biomechanical spine sprouting sweeping recurved chitinous ribs.', 'Curved segmented spinal column bearing paired dorsal and ventral curved ribs.', ['Dorsal ribs', 6, 9, 13], xenomorphBiomechRib),
  xenoStudy('mycelium-neural-web', 'Mycelial hyphal nutrient web', ['botanical', 'networks'], ['wood-wide web', 'fungal mycelium', 'symbiotic network'], 'Subterranean fungal hyphae weaving resilient nutrient-exchange corridors between forest root hubs.', 'Proximity-linked curved hyphal filaments bridging distributed nutrient nodes.', ['Symbiotic hubs', 8, 12, 16], myceliumWeb, 'topology'),
  xenoStudy('slime-mold-physarum', 'Physarum transport network', ['emergence', 'networks'], ['slime mold graph', 'bio-optimized transit', 'Physarum polycephalum'], 'Adaptive protoplasmic tubules self-optimizing into fault-tolerant, near-minimal-length transport webs.', 'Hub-and-perimeter curved protoplasmic transport links connecting food nodes.', ['Food nodes', 6, 9, 13], physarumWeb, 'topology'),
  xenoStudy('coral-polyp-calyx', 'Scleractinian coral calyx', ['marine', 'symmetry'], ['coral polyp star', 'calcium septa', 'reef calyx'], 'Top-down skeletal symmetry of a stony coral polyp radiating alternating primary and secondary calcareous septa.', 'Circular corallite wall radiating alternating primary and secondary radial septa.', ['Calcareous septa', 12, 18, 24], coralPolypCalyx, 'math-derived'),
  xenoStudy('synthetic-cell-chassis', 'Synthetic protocell chassis', ['nanotechnology', 'bioelectronics'], ['minimal genome cell', 'engineered protocell', 'synthetic biology'], 'An engineered lipid-bilayer vesicle housing a modular circular minimal genome and transmembrane ion pores.', 'Double bilayer boundary, transmembrane channel struts and modular circular plasmid.', ['Gene modules', 5, 8, 12], syntheticCellChassis, 'topology'),
]
