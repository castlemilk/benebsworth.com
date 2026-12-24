import type { Mark, Point, Study } from './definition'
import { clampPoint, closedSpline, cubicSpline, dotMark, polyFill, strokeLine, variableRibbon } from './engraving'
import { hatchPolygon2D, shadedSilhouette2D } from './realism'

const { PI, cos, sin, exp, max } = Math
const tau = 2 * PI

function wildlifeStudy(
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
    tags: ['fauna', 'wildlife', 'realistic', ...tags],
    aliases,
    parameters: [{ key: 'detail', label, min: minV, max: maxV, step: 1, initial }],
    model: ({ detail }) => ({ marks: draw(detail) }),
  }
}

// 1. Great White Shark Lateral Profile & Gill Slits (paired with 3D model!)
function greatWhiteShark(gills: number): Mark[] {
  const upper: Point[] = [[28, 122], [58, 102], [108, 88], [132, 86], [148, 42], [162, 86], [218, 98], [256, 108], [286, 56], [274, 118]]
  const lower: Point[] = [[28, 122], [56, 134], [98, 146], [134, 150], [156, 148], [198, 136], [234, 128], [258, 124], [282, 174], [274, 118]]
  const marks = shadedSilhouette2D(upper, lower, { ribs: 0 })
  // Swept pectoral fin
  const pec: Point[] = [[102, 136], [126, 192], [154, 184], [142, 142]]
  marks.push(polyFill(pec, 'ink', 'shade'), strokeLine(pec, 'ink', { closed: true }))
  // Counter-shaded lateral line + gill slits + dark eye
  marks.push(
    cubicSpline([[46, 124], [120, 126], [204, 120], [268, 118]], 'accent', { stroke: 'hairline', dash: 'dashed' }),
    dotMark([54, 114], 3.2, 'accent', 'deep'),
  )
  for (let i = 0; i < gills; i++) {
    const x = 86 + i * 5.5
    marks.push(strokeLine([[x, 114], [x - 2, 132]], 'ink', { stroke: 'fine' }))
  }
  return marks
}

// 2. Scalloped Hammerhead Shark Dorsal Cephalofoil
function hammerheadDorsal(flex: number): Mark[] {
  const marks: Mark[] = []
  const s = (flex - 3) * 6
  const spine = (t: number): Point => [160 + s * sin(t * PI * 1.4), 38 + 168 * t]
  const wFn = (t: number) => (t < 0.08 ? 64 * (1 - t * 6) : 22 * sin(t * PI * 0.92) + 4)
  marks.push(...variableRibbon(spine, wFn, 'ink', { steps: 44, tone: 'wash', outline: 'standard' }))
  // Swept pectoral wings
  const leftPec: Point[] = [[142, 82], [62, 118], [74, 134], [146, 116]]
  const rightPec: Point[] = [[178, 82], [258, 118], [246, 134], [174, 116]]
  marks.push(
    polyFill(leftPec, 'ink', 'shade'), strokeLine(leftPec, 'ink', { closed: true }),
    polyFill(rightPec, 'ink', 'shade'), strokeLine(rightPec, 'ink', { closed: true }),
    // Cephalofoil eye stalks at hammer tips
    dotMark([98, 42], 3.4, 'accent', 'deep'),
    dotMark([222, 42], 3.4, 'accent', 'deep'),
    strokeLine([[98, 42], [160, 34], [222, 42]], 'accent', { stroke: 'fine' }),
  )
  return marks
}

// 3. Orca Killer Whale Hydrofoil Silhouette & Eye Patch
function orcaHydrofoil(fins: number): Mark[] {
  const upper: Point[] = [[30, 134], [62, 102], [114, 86], [146, 84], [164, 24], [178, 86], [234, 104], [286, 122]]
  const lower: Point[] = [[30, 134], [66, 152], [122, 158], [166, 152], [198, 140], [236, 130], [262, 126], [286, 122]]
  const marks = shadedSilhouette2D(upper, lower, { dorsalBand: true })
  // Saddle patch, white eye oval, paddle flipper & broad flukes
  const patch: Point[] = [[64, 116], [84, 110], [92, 120], [72, 124]]
  const flipper: Point[] = [[94, 144], [116, 196], [144, 184], [132, 146]]
  const fluke: Point[] = [[272, 118], [296, 86], [294, 122], [296, 158]]
  marks.push(
    polyFill(patch, 'accent', 'mist'), strokeLine(patch, 'accent', { closed: true, stroke: 'fine' }),
    polyFill(flipper, 'ink', 'deep'), strokeLine(flipper, 'ink', { closed: true }),
    polyFill(fluke, 'ink', 'shade'), strokeLine(fluke, 'ink', { closed: true }),
  )
  for (let i = 0; i < fins; i++) {
    marks.push(cubicSpline([[166 + i * 8, 92], [194 + i * 7, 106], [218 + i * 6, 116]], 'accent', { stroke: 'hairline' }))
  }
  return marks
}

// 4. Sperm Whale Abyssal Dive Silhouette
function spermWhaleDive(echoes: number): Mark[] {
  const upper: Point[] = [[26, 82], [92, 74], [156, 84], [212, 98], [254, 114], [286, 94]]
  const lower: Point[] = [[26, 134], [88, 142], [116, 154], [168, 150], [224, 134], [286, 146]]
  const marks = shadedSilhouette2D(upper, lower, { ribs: 5 })
  marks.push(dotMark([88, 124], 3, 'accent', 'deep'))
  for (let i = 1; i <= echoes; i++) {
    const r = 14 + i * 11
    const arc = Array.from({ length: 14 }, (_, j): Point => clampPoint([24 - r * 0.12 * cos(j), 108 + r * sin(-0.7 + (1.4 * j) / 13)]))
    marks.push(strokeLine(arc, 'accent', { stroke: 'hairline', dash: 'dotted' }))
  }
  return marks
}

// 5. Horseshoe Crab Armored Prosoma & Telson
function horseshoeCrab(spines: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  // Horseshoe prosoma dome
  const dome = Array.from({ length: 28 }, (_, i): Point => {
    const a = PI + (PI * i) / 27
    return [cx + 76 * cos(a), 112 + 78 * sin(a)]
  })
  const shield: Point[] = [...dome, [218, 138], [194, 170], [126, 170], [102, 138]]
  marks.push(
    polyFill(shield, 'ink', 'wash'),
    ...hatchPolygon2D(shield, PI / 2, 10, 'ink', 'hairline'),
    strokeLine(shield, 'ink', { closed: true }),
    // Central dorsal keel + compound eyes + long telson tail spine
    strokeLine([[cx, 38], [cx, 224]], 'accent', { stroke: 'fine' }),
    dotMark([cx - 38, 86], 3.4, 'accent', 'deep'),
    dotMark([cx + 38, 86], 3.4, 'accent', 'deep'),
  )
  for (let i = 0; i < spines; i++) {
    const y = 128 + (38 * i) / max(1, spines - 1)
    const x = 222 - i * 4.5
    marks.push(
      strokeLine([[x, y], [x + 12, y + 6]], 'accent', { stroke: 'fine' }),
      strokeLine([[320 - x, y], [320 - x - 12, y + 6]], 'accent', { stroke: 'fine' }),
    )
  }
  return marks
}

// 6. King Cobra Flared Hood & Spectacle Markings
function kingCobraHood(chevrons: number): Mark[] {
  const marks: Mark[] = []
  const hood: Point[] = [[160, 26], [192, 42], [218, 88], [202, 142], [176, 178], [174, 218], [146, 218], [144, 178], [118, 142], [102, 88], [128, 42]]
  marks.push(closedSpline(hood, 'ink', { paint: 'fill', tone: 'wash' }), closedSpline(hood, 'ink', { paint: 'stroke' }))
  for (let i = 0; i < chevrons; i++) {
    const y = 64 + (136 * i) / max(1, chevrons - 1)
    const w = 48 * sin(((y - 34) / 184) * PI) + 12
    marks.push(cubicSpline([[160 - w, y + 6], [160, y - 6], [160 + w, y + 6]], i % 2 === 0 ? 'accent' : 'ink', { stroke: 'fine' }))
  }
  marks.push(dotMark([148, 44], 3.2, 'accent', 'deep'), dotMark([172, 44], 3.2, 'accent', 'deep'))
  return marks
}

// 7. Peregrine Falcon High-Speed Stoop Dive
function peregrineFalconStoop(primaries: number): Mark[] {
  const marks: Mark[] = []
  const body: Point[] = [[160, 24], [174, 54], [182, 114], [172, 182], [160, 214], [148, 182], [138, 114], [146, 54]]
  marks.push(closedSpline(body, 'ink', { paint: 'fill', tone: 'shade' }), closedSpline(body, 'ink', { paint: 'stroke' }))
  for (const s of [-1, 1] as const) {
    const wing: Point[] = [[160 + s * 14, 58], [160 + s * 86, 98], [160 + s * 108, 178], [160 + s * 46, 148], [160 + s * 16, 126]]
    marks.push(polyFill(wing, 'ink', 'wash'), strokeLine(wing, 'ink', { closed: true }))
    for (let p = 0; p < primaries; p++) {
      const t = (p + 1) / (primaries + 1)
      marks.push(strokeLine([[160 + s * (22 + 56 * t), 74 + 34 * t], [160 + s * (48 + 56 * t), 148 + 28 * t]], p % 2 === 0 ? 'accent' : 'ink', { stroke: 'hairline' }))
    }
  }
  marks.push(dotMark([154, 40], 2.5, 'accent', 'deep'), dotMark([166, 40], 2.5, 'accent', 'deep'))
  return marks
}

// 8. Barn Owl Heart-Shaped Acoustic Facial Disc
function barnOwlFacialDisc(rings: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 118
  for (let r = 0; r < rings; r++) {
    const sc = 1 - r * 0.14
    const pts = Array.from({ length: 48 }, (_, i): Point => {
      const a = (tau * i) / 48
      const x = 86 * sc * sin(a) * (1 + 0.18 * cos(a))
      const y = -74 * sc * cos(a) + 22 * sc * cos(2 * a)
      return clampPoint([cx + x, cy + y])
    })
    marks.push(
      ...(r === 0 ? [polyFill(pts, 'ink', 'mist')] : []),
      strokeLine(pts, r === 0 ? 'ink' : 'accent', { closed: true, stroke: r === 0 ? undefined : 'hairline' }),
    )
  }
  // Recessed eyes & curved hooked beak
  marks.push(
    dotMark([cx - 32, cy - 8], 8, 'ink', 'deep'),
    dotMark([cx + 32, cy - 8], 8, 'ink', 'deep'),
    dotMark([cx - 30, cy - 10], 2.2, 'accent', 'mist'),
    dotMark([cx + 34, cy - 10], 2.2, 'accent', 'mist'),
    polyFill([[cx - 9, cy + 10], [cx + 9, cy + 10], [cx, cy + 36]], 'accent', 'shade'),
    strokeLine([[cx - 9, cy + 10], [cx + 9, cy + 10], [cx, cy + 36]], 'ink', { closed: true }),
  )
  return marks
}

// 9. Emperor Scorpion Chelae & Segmented Telson
function emperorScorpion(segments: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  // Segmented mesosoma body
  for (let i = 0; i < segments; i++) {
    const y = 78 + (84 * i) / max(1, segments - 1)
    const w = 26 * sin(((i + 0.6) / (segments + 0.4)) * PI) + 8
    const seg: Point[] = [[cx - w, y - 5], [cx + w, y - 5], [cx + w * 0.9, y + 6], [cx - w * 0.9, y + 6]]
    marks.push(polyFill(seg, 'ink', i % 2 === 0 ? 'shade' : 'wash'), strokeLine(seg, 'ink', { closed: true, stroke: 'fine' }))
  }
  // Pincers (pedipalp chelae) & 4 pairs of walking legs
  for (const s of [-1, 1] as const) {
    marks.push(
      cubicSpline([[cx + s * 18, 86], [cx + s * 68, 66], [cx + s * 78, 36]], 'ink'),
      closedSpline([[cx + s * 78, 36], [cx + s * 96, 26], [cx + s * 92, 54], [cx + s * 66, 56]], 'accent', { paint: 'fill', tone: 'shade' }),
      closedSpline([[cx + s * 78, 36], [cx + s * 96, 26], [cx + s * 92, 54], [cx + s * 66, 56]], 'ink', { paint: 'stroke', stroke: 'fine' }),
    )
    for (let l = 0; l < 4; l++) {
      const y = 94 + l * 18
      marks.push(strokeLine([[cx + s * 22, y], [cx + s * (58 + l * 6), y + 10], [cx + s * (72 + l * 5), y + 28]], 'ink', { stroke: 'fine' }))
    }
  }
  // Curved metasoma tail & venomous aculeus stinger
  const tail: Point[] = [[cx, 166], [cx + 6, 198], [cx + 28, 214], [cx + 46, 196], [cx + 34, 178]]
  marks.push(cubicSpline(tail, 'accent', { emphasis: true }), dotMark([cx + 34, 178], 3.4, 'accent', 'deep'))
  return marks
}

// 10. Giant Stag Beetle Antler Mandibles
function stagBeetleMandibles(serrations: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const thorax: Point[] = [[cx - 38, 108], [cx + 38, 108], [cx + 46, 138], [cx - 46, 138]]
  const elytra: Point[] = [[cx - 44, 138], [cx + 44, 138], [cx + 40, 198], [cx, 218], [cx - 40, 198]]
  marks.push(
    polyFill(thorax, 'ink', 'shade'), strokeLine(thorax, 'ink', { closed: true }),
    closedSpline(elytra, 'ink', { paint: 'fill', tone: 'wash' }), closedSpline(elytra, 'ink', { paint: 'stroke' }),
    strokeLine([[cx, 138], [cx, 216]], 'ink', { stroke: 'fine' }),
  )
  for (const s of [-1, 1] as const) {
    const antler = Array.from({ length: 18 }, (_, i): Point => {
      const t = i / 17
      return clampPoint([cx + s * (16 + 44 * sin(t * PI * 0.85)), 108 - 84 * t])
    })
    marks.push(cubicSpline(antler, 'accent', { emphasis: true }))
    for (let k = 1; k <= serrations; k++) {
      const p = antler[Math.min(16, Math.round((k / (serrations + 1)) * 16))]
      marks.push(strokeLine([p, [p[0] - s * 10, p[1] - 2]], 'accent', { stroke: 'fine' }))
    }
    for (let l = 0; l < 3; l++) {
      const y = 122 + l * 28
      marks.push(strokeLine([[cx + s * 42, y], [cx + s * 78, y - 6 + l * 10], [cx + s * 96, y + 12 + l * 10]], 'ink', { stroke: 'fine' }))
    }
  }
  return marks
}

// 11. Hercules Rhinoceros Beetle Lateral Horn Profile
function herculesBeetleLateral(ridges: number): Mark[] {
  const upper: Point[] = [[116, 108], [156, 86], [214, 92], [268, 118], [284, 154]]
  const lower: Point[] = [[116, 152], [164, 166], [220, 166], [268, 158], [284, 154]]
  const marks = shadedSilhouette2D(upper, lower, { ribs: ridges })
  // Upper thoracic horn & lower cephalic horn pincer
  marks.push(
    cubicSpline([[148, 92], [86, 62], [28, 72]], 'accent', { emphasis: true }),
    cubicSpline([[118, 132], [68, 118], [38, 104]], 'ink'),
    strokeLine([[142, 162], [116, 206]], 'ink', { stroke: 'fine' }),
    strokeLine([[194, 166], [186, 212]], 'ink', { stroke: 'fine' }),
    strokeLine([[244, 160], [262, 206]], 'ink', { stroke: 'fine' }),
  )
  return marks
}

// 12. Praying Mantis Raptorial Foreleg Posture
function prayingMantisPosture(spines: number): Mark[] {
  const marks: Mark[] = []
  // Triangular head, elongated prothorax, folded raptorial arms, winged abdomen
  const abdomen: Point[] = [[142, 126], [202, 106], [274, 128], [234, 154], [152, 144]]
  marks.push(
    polyFill(abdomen, 'ink', 'wash'), strokeLine(abdomen, 'ink', { closed: true }),
    strokeLine([[146, 134], [92, 66]], 'ink', { emphasis: true }),
    polyFill([[78, 52], [104, 52], [90, 74]], 'accent', 'shade'),
    strokeLine([[78, 52], [104, 52], [90, 74]], 'ink', { closed: true }),
    dotMark([80, 54], 3.2, 'accent', 'deep'),
    dotMark([102, 54], 3.2, 'accent', 'deep'),
    // Raptorial femur & tibia
    strokeLine([[106, 86], [76, 128], [46, 98]], 'accent', { emphasis: true }),
    strokeLine([[152, 142], [124, 212]], 'ink', { stroke: 'fine' }),
    strokeLine([[188, 148], [198, 214]], 'ink', { stroke: 'fine' }),
  )
  for (let i = 0; i < spines; i++) {
    const t = (i + 1) / (spines + 1)
    const x = 76 - 30 * t
    const y = 128 - 30 * t
    marks.push(strokeLine([[x, y], [x + 6, y + 8]], 'accent', { stroke: 'hairline' }))
  }
  return marks
}

// 13. Luna Moth Swallowtail Wing Venation & Eyespots
function lunaMothWings(veins: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  for (const s of [-1, 1] as const) {
    const fore: Point[] = [[cx + s * 6, 84], [cx + s * 124, 46], [cx + s * 116, 108], [cx + s * 10, 124]]
    const hind: Point[] = [[cx + s * 8, 118], [cx + s * 88, 128], [cx + s * 54, 178], [cx + s * 42, 220], [cx + s * 28, 184], [cx + s * 8, 152]]
    marks.push(
      closedSpline(fore, 'ink', { paint: 'fill', tone: 'wash' }), closedSpline(fore, 'ink', { paint: 'stroke' }),
      closedSpline(hind, 'ink', { paint: 'fill', tone: 'mist' }), closedSpline(hind, 'ink', { paint: 'stroke' }),
      { kind: 'circle', center: [cx + s * 62, 86], radius: 11, role: 'accent', paint: 'fill', tone: 'wash' },
      { kind: 'circle', center: [cx + s * 62, 86], radius: 11, role: 'accent', stroke: 'fine' },
      { kind: 'circle', center: [cx + s * 44, 144], radius: 8, role: 'accent', stroke: 'fine' },
    )
    for (let v = 0; v < veins; v++) {
      const t = (v + 1) / (veins + 1)
      marks.push(strokeLine([[cx + s * 10, 96], [cx + s * (116 - 10 * t), 54 + 54 * t]], 'ink', { stroke: 'hairline' }))
    }
  }
  marks.push(polyFill([[cx - 7, 74], [cx + 7, 74], [cx + 5, 148], [cx - 5, 148]], 'ink', 'deep'))
  return marks
}

// 14. Giant Squid Architeuthis Mantle & Feeding Tentacles
function giantSquidArchiteuthis(arms: number): Mark[] {
  const marks: Mark[] = []
  const mantle: Point[] = [[24, 120], [56, 86], [128, 96], [136, 120], [128, 144], [56, 154]]
  marks.push(
    closedSpline(mantle, 'ink', { paint: 'fill', tone: 'shade' }), closedSpline(mantle, 'ink', { paint: 'stroke' }),
    dotMark([144, 112], 5.5, 'accent', 'deep'),
  )
  for (let i = 0; i < arms; i++) {
    const spread = (i - (arms - 1) / 2) / max(1, arms - 1)
    const long = i === 0 || i === arms - 1
    const len = long ? 152 : 102
    const pts = Array.from({ length: 18 }, (_, k): Point => {
      const t = k / 17
      return clampPoint([144 + len * t, 120 + spread * (16 + 78 * t) + 10 * sin(t * PI * 2.5 + i)])
    })
    marks.push(cubicSpline(pts, long ? 'accent' : 'ink', { stroke: long ? 'fine' : 'hairline' }))
  }
  return marks
}

// 15. Fossil Ammonite Ammonitic Suture Spiral
function ammoniteSutureSpiral(sutures: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 122
  const outer = Array.from({ length: 96 }, (_, i): Point => {
    const t = i / 95
    const a = t * tau * 2.75
    const r = 6 * exp(0.16 * a)
    return clampPoint([cx + r * cos(a), cy + r * sin(a)])
  })
  marks.push(strokeLine(outer, 'ink'))
  for (let i = 4; i < sutures + 4; i++) {
    const a = ((i / (sutures + 4)) * tau * 2.65)
    const rOut = 6 * exp(0.16 * a)
    const rIn = 6 * exp(0.16 * max(0, a - tau))
    const pts = Array.from({ length: 9 }, (_, k): Point => {
      const u = k / 8
      const r = rIn + (rOut - rIn) * u
      const wiggle = 0.09 * sin(u * PI * 4)
      return clampPoint([cx + r * cos(a + wiggle), cy + r * sin(a + wiggle)])
    })
    marks.push(strokeLine(pts, i % 3 === 0 ? 'accent' : 'ink', { stroke: 'hairline' }))
  }
  return marks
}

// 16. Leafy Sea Dragon Camouflage Fronds
function leafySeaDragon(fronds: number): Mark[] {
  const marks: Mark[] = []
  const spine = (t: number): Point => [38 + 244 * t, 124 - 28 * sin(t * PI * 1.8) + 12 * cos(t * PI)]
  marks.push(...variableRibbon(spine, (t) => 12 * sin(t * PI * 0.9) + 3, 'ink', { steps: 44, tone: 'shade', outline: 'standard' }))
  for (let i = 0; i < fronds; i++) {
    const t = 0.14 + (0.72 * i) / max(1, fronds - 1)
    const base = spine(t)
    const dir = i % 2 === 0 ? -1 : 1
    const tip: Point = clampPoint([base[0] + dir * 14, base[1] + dir * (34 + (i % 3) * 14)])
    const leaf: Point[] = [base, [base[0] - 8, (base[1] + tip[1]) * 0.5], tip, [base[0] + 10, (base[1] + tip[1]) * 0.5]]
    marks.push(polyFill(leaf, 'accent', 'wash'), strokeLine(leaf, 'accent', { closed: true, stroke: 'hairline' }))
  }
  marks.push(dotMark([52, 114], 3, 'accent', 'deep'))
  return marks
}

// 17. Coelacanth Lobed-Fin Living Fossil
function coelacanthFossilFish(scales: number): Mark[] {
  const upper: Point[] = [[28, 126], [68, 92], [134, 80], [202, 92], [254, 104], [286, 82], [294, 120]]
  const lower: Point[] = [[28, 126], [72, 152], [136, 160], [204, 148], [254, 134], [286, 158], [294, 120]]
  const marks = shadedSilhouette2D(upper, lower, { ribs: scales })
  // Paired lobed pectoral & pelvic fins
  for (const [fx, fy] of ([[106, 150], [166, 152], [186, 88]] as Point[])) {
    const fin: Point[] = [[fx, fy], [fx + 22, fy + (fy > 120 ? 32 : -30)], [fx + 38, fy + (fy > 120 ? 18 : -16)], [fx + 14, fy]]
    marks.push(polyFill(fin, 'accent', 'wash'), strokeLine(fin, 'accent', { closed: true, stroke: 'fine' }))
  }
  marks.push(dotMark([56, 112], 3.4, 'accent', 'deep'))
  return marks
}

// 18. Pangolin Overlapping Keratin Scale Armor
function pangolinScaleArmor(rows: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 124
  // Curled defensive armored spiral body
  for (let r = 0; r < rows; r++) {
    const rad = 30 + (62 * r) / max(1, rows - 1)
    const count = 8 + r * 3
    for (let i = 0; i < count; i++) {
      const a = (tau * i) / count + r * 0.25
      const p0: Point = clampPoint([cx + rad * cos(a), cy + rad * sin(a)])
      const p1: Point = clampPoint([cx + (rad + 14) * cos(a + 0.14), cy + (rad + 14) * sin(a + 0.14)])
      const p2: Point = clampPoint([cx + rad * cos(a + 0.28), cy + rad * sin(a + 0.28)])
      marks.push(polyFill([p0, p1, p2], r % 2 === 0 ? 'ink' : 'accent', r % 2 === 0 ? 'wash' : 'mist'), strokeLine([p0, p1, p2], 'ink', { closed: true, stroke: 'hairline' }))
    }
  }
  return marks
}

// 19. Armadillo Nine-Banded Articulated Carapace
function armadilloCarapace(bands: number): Mark[] {
  const upper: Point[] = [[36, 158], [62, 136], [104, 92], [160, 74], [216, 92], [254, 142], [292, 166]]
  const lower: Point[] = [[36, 158], [76, 164], [116, 166], [160, 166], [204, 166], [244, 164], [292, 166]]
  const marks = shadedSilhouette2D(upper, lower, { ribs: bands })
  marks.push(
    strokeLine([[106, 166], [96, 206]], 'ink'),
    strokeLine([[126, 166], [122, 206]], 'ink'),
    strokeLine([[200, 166], [198, 206]], 'ink'),
    strokeLine([[220, 166], [228, 206]], 'ink'),
    dotMark([56, 146], 2.8, 'accent', 'deep'),
  )
  return marks
}

// 20. Snow Leopard Leaping Counterbalance Silhouette
function snowLeopardLeap(rosettes: number): Mark[] {
  const upper: Point[] = [[38, 108], [64, 86], [108, 86], [168, 92], [222, 108], [282, 84]]
  const lower: Point[] = [[38, 118], [68, 126], [112, 134], [168, 132], [216, 124], [282, 92]]
  const marks = shadedSilhouette2D(upper, lower, { dorsalBand: true })
  // Extended forelimbs & powerful hind legs
  marks.push(
    strokeLine([[86, 128], [46, 166], [30, 162]], 'ink', { emphasis: true }),
    strokeLine([[102, 130], [72, 178]], 'ink'),
    strokeLine([[192, 128], [234, 176], [256, 198]], 'ink', { emphasis: true }),
    strokeLine([[180, 130], [204, 186]], 'ink'),
  )
  for (let i = 0; i < rosettes; i++) {
    const x = 86 + (116 * i) / max(1, rosettes - 1)
    const y = 104 + 12 * sin(i * 1.7)
    marks.push({ kind: 'circle', center: [x, y], radius: 4.2, role: 'accent', stroke: 'hairline' })
  }
  return marks
}

// 21. Veiled Chameleon Casque & Prehensile Spiral Tail
function chameleonSpiralTail(turns: number): Mark[] {
  const marks: Mark[] = []
  const body: Point[] = [[64, 86], [96, 54], [116, 86], [176, 82], [216, 112], [206, 148], [134, 152], [92, 136], [62, 112]]
  marks.push(
    closedSpline(body, 'ink', { paint: 'fill', tone: 'wash' }),
    closedSpline(body, 'ink', { paint: 'stroke' }),
    { kind: 'circle', center: [92, 100], radius: 8, role: 'accent', paint: 'fill', tone: 'wash' },
    dotMark([92, 100], 3, 'accent', 'deep'),
  )
  // Logarithmic spiral prehensile tail
  const spiral = Array.from({ length: 48 }, (_, i): Point => {
    const t = i / 47
    const a = t * tau * (1.2 + turns * 0.28)
    const r = 42 * (1 - 0.78 * t)
    return clampPoint([238 + r * cos(a + PI), 146 + r * sin(a + PI)])
  })
  marks.push(cubicSpline([[208, 128], ...spiral], 'accent', { emphasis: true }))
  return marks
}

// 22. Frilled-Neck Lizard Threat Display Collar
function frilledNeckLizard(pleats: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 114
  const collar = Array.from({ length: pleats * 2 + 1 }, (_, i): Point => {
    const a = -PI * 0.85 + (PI * 1.7 * i) / (pleats * 2)
    const r = i % 2 === 0 ? 86 : 74
    return clampPoint([cx + r * cos(a - PI / 2), cy + r * 0.86 * sin(a - PI / 2)])
  })
  marks.push(polyFill(collar, 'accent', 'wash'), strokeLine(collar, 'accent', { closed: true, stroke: 'fine' }))
  for (let i = 0; i <= pleats; i++) {
    const a = -PI * 0.85 + (PI * 1.7 * i) / pleats
    marks.push(strokeLine([[cx, cy], clampPoint([cx + 84 * cos(a - PI / 2), cy + 72 * sin(a - PI / 2)])], 'ink', { stroke: 'hairline' }))
  }
  // Lizard head in center of collar
  const head: Point[] = [[cx, cy - 30], [cx + 22, cy - 6], [cx + 14, cy + 28], [cx, cy + 40], [cx - 14, cy + 28], [cx - 22, cy - 6]]
  marks.push(
    polyFill(head, 'ink', 'shade'), strokeLine(head, 'ink', { closed: true }),
    dotMark([cx - 11, cy - 4], 3, 'accent', 'deep'),
    dotMark([cx + 11, cy - 4], 3, 'accent', 'deep'),
  )
  return marks
}

// 23. Cuttlefish Undulating Fin Ribbon & Chromatophores
function cuttlefishFinRibbon(waves: number): Mark[] {
  const marks: Mark[] = []
  const body: Point[] = [[58, 120], [116, 78], [194, 84], [244, 114], [244, 126], [194, 156], [116, 162]]
  marks.push(closedSpline(body, 'ink', { paint: 'fill', tone: 'wash' }), closedSpline(body, 'ink', { paint: 'stroke' }))
  for (const s of [-1, 1] as const) {
    const fin = Array.from({ length: 40 }, (_, i): Point => {
      const t = i / 39
      const x = 66 + 168 * t
      const yBase = 120 + s * (42 * sin(t * PI) + 12)
      return clampPoint([x, yBase + s * 10 * sin(t * tau * waves)])
    })
    marks.push(cubicSpline(fin, 'accent', { stroke: 'fine' }))
  }
  for (let i = 0; i < 6; i++) {
    const x = 92 + i * 22
    marks.push(cubicSpline([[x, 96], [x + 8, 120], [x, 144]], 'ink', { stroke: 'hairline' }))
  }
  marks.push(dotMark([226, 114], 4, 'accent', 'deep'))
  return marks
}

// 24. Arctic Sea-Angel (Clione) Translucent Pteropod
function seaAngelClione(ribs: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const body: Point[] = [[cx, 32], [cx + 22, 68], [cx + 28, 134], [cx + 14, 186], [cx, 218], [cx - 14, 186], [cx - 28, 134], [cx - 22, 68]]
  marks.push(
    closedSpline(body, 'ink', { paint: 'fill', tone: 'mist' }), closedSpline(body, 'ink', { paint: 'stroke' }),
    { kind: 'circle', center: [cx, 94], radius: 14, role: 'accent', paint: 'fill', tone: 'shade' },
  )
  for (const s of [-1, 1] as const) {
    const wing: Point[] = [[cx + s * 22, 86], [cx + s * 108, 62], [cx + s * 98, 124], [cx + s * 24, 116]]
    marks.push(closedSpline(wing, 'accent', { paint: 'fill', tone: 'wash' }), closedSpline(wing, 'accent', { paint: 'stroke', stroke: 'fine' }))
    for (let r = 1; r <= ribs; r++) {
      const t = r / (ribs + 1)
      marks.push(strokeLine([[cx + s * 22, 96], [cx + s * 96, 68 + 52 * t]], 'ink', { stroke: 'hairline' }))
    }
  }
  return marks
}

// 25. Giant Pacific Manta Ventral Gill-Arch Symmetry
function giantMantaVentral(gills: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const wing: Point[] = [[cx, 38], [cx + 38, 66], [296, 114], [cx + 42, 168], [cx, 178], [cx - 42, 168], [24, 114], [cx - 38, 66]]
  marks.push(
    polyFill(wing, 'ink', 'mist'),
    strokeLine(wing, 'ink', { closed: true }),
    strokeLine([[cx, 178], [cx, 226]], 'ink', { stroke: 'fine' }),
  )
  for (const s of [-1, 1] as const) {
    marks.push(cubicSpline([[cx + s * 14, 44], [cx + s * 22, 24], [cx + s * 10, 18]], 'accent', { stroke: 'fine' }))
    for (let g = 0; g < gills; g++) {
      const y = 78 + g * 12
      const len = 24 - g * 2
      marks.push(strokeLine([[cx + s * 10, y], [cx + s * (10 + len), y + 4]], 'accent', { stroke: 'fine' }))
    }
  }
  return marks
}

export const REAL_FAUNA_STUDIES: readonly Study[] = [
  wildlifeStudy('great-white-shark-profile', 'Great white shark profile', ['marine', 'sharks'], ['Carcharodon', 'white shark', 'pelagic predator'], 'Counter-shaded lateral study of a great white shark showing dorsal fin geometry, crescent caudal fluke and pharyngeal gill slits.', 'Dorsal-ventral counter-shaded hydrodynamic silhouette with swept pectoral foil and N gill slits.', ['Gill slits', 4, 5, 7], greatWhiteShark),
  wildlifeStudy('hammerhead-dorsal-foil', 'Hammerhead dorsal cephalofoil', ['marine', 'sharks'], ['Sphyrna', 'hammerhead shark', 'cephalofoil'], 'Top-down hydrodynamic study of a scalloped hammerhead highlighting its wide electro-sensory cephalofoil and lateral swimming flex.', 'Variable-width undulating spine ribbon paired with wide swept pectoral hydrofoils and tip-mounted eyes.', ['Swim flex', 1, 3, 5], hammerheadDorsal),
  wildlifeStudy('orca-hydrofoil-profile', 'Orca hydrofoil silhouette', ['marine', 'cetacean'], ['killer whale', 'Orcinus orca', 'dorsal fin'], 'High-contrast lateral study of a killer whale with towering dorsal fin, paddle flipper, white eye patch and saddle flow lines.', 'Counter-shaded cetacean silhouette with saddle markings and broad horizontal tail flukes.', ['Saddle contours', 2, 3, 5], orcaHydrofoil),
  wildlifeStudy('sperm-whale-dive', 'Sperm whale echolocation dive', ['marine', 'cetacean'], ['Physeter', 'sperm whale', 'biosonar'], 'Deep-diving sperm whale with massive spermaceti head projecting focused biosonar click wavefronts into the abyss.', 'Shaded profile with anatomical thoracic ribs and N forward sonar wavefront arcs.', ['Sonar arcs', 3, 5, 7], spermWhaleDive),
  wildlifeStudy('horseshoe-crab-carapace', 'Horseshoe crab prosoma', ['marine', 'arthropod'], ['Limulus', 'horseshoe crab', 'living fossil'], 'Dorsal armor study of a horseshoe crab showing its domed prosoma, compound eyes, marginal opisthosomal spines and telson.', 'Hatched domed prosoma shield bisected by an axial dorsal keel and N lateral spines.', ['Marginal spines', 4, 6, 8], horseshoeCrab),
  wildlifeStudy('king-cobra-hood', 'King cobra flared hood', ['reptile', 'serpent'], ['Ophiophagus', 'cobra hood', 'elapid'], 'Anterior defensive display of a king cobra spreading elongated cervical ribs into a banded warning hood.', 'Periodic closed spline hood contoured with N chevron scale bands.', ['Hood chevrons', 5, 8, 11], kingCobraHood),
  wildlifeStudy('peregrine-falcon-stoop', 'Peregrine falcon stoop dive', ['avian', 'raptor'], ['Falco peregrinus', 'falcon stoop', 'aerodynamic dive'], 'High-speed 300 km/h aerodynamic stoop silhouette of a peregrine falcon tucking its swept primary feathers into a teardrop dart.', 'Swept raptor planform with N aligned primary flight feather vanes.', ['Primary vanes', 4, 7, 10], peregrineFalconStoop),
  wildlifeStudy('barn-owl-facial-disc', 'Barn owl acoustic disc', ['avian', 'raptor'], ['Tyto alba', 'owl face', 'parabolic feathers'], 'Heart-shaped parabolic feather array framing a barn owl’s asymmetric ears to triangulate prey in complete darkness.', 'N nested cardioid feather rings framing deep-set eyes and a hooked central beak.', ['Acoustic rings', 3, 5, 7], barnOwlFacialDisc),
  wildlifeStudy('emperor-scorpion-chelae', 'Emperor scorpion chelae', ['arachnid', 'arthropod'], ['Pandinus', 'scorpion anatomy', 'telson'], 'Segmented dorsal-view emperor scorpion with heavy grasping chelae, four walking leg pairs and arched venomous telson.', 'N articulated mesosoma tergites flanked by curved pedipalps and an arched stinger tail.', ['Body tergites', 5, 7, 9], emperorScorpion),
  wildlifeStudy('giant-stag-beetle-plate', 'Giant stag beetle mandibles', ['insect', 'arthropod'], ['Lucanus', 'stag beetle plate', 'beetle antlers'], 'Symmetric dorsal plate of a giant stag beetle showcasing serrated antler-like mandibles and split chitinous elytra.', 'Armored thorax, split wing cases and paired sweeping mandibles with N inner teeth.', ['Mandible teeth', 3, 5, 7], stagBeetleMandibles),
  wildlifeStudy('hercules-beetle-lateral', 'Hercules beetle horn profile', ['insect', 'arthropod'], ['Dynastes hercules', 'rhinoceros beetle', 'thoracic horn'], 'Lateral biomechanical study of a Hercules beetle balancing its elongated thoracic and cephalic pincer horns.', 'Counter-shaded elytra carapace with N contour bands and opposed curved pincer horns.', ['Carapace bands', 3, 5, 7], herculesBeetleLateral),
  wildlifeStudy('praying-mantis-posture', 'Praying mantis raptorial stance', ['insect', 'arthropod'], ['Mantis religiosa', 'raptorial forelegs', 'mantis'], 'Alert lateral stance of a praying mantis displaying its triangular swiveling head and spiked raptorial ambush forelegs.', 'Elongated prothorax, folded wing abdomen and spined tibia-femur raptorial trap.', ['Tibial spines', 4, 7, 10], prayingMantisPosture),
  wildlifeStudy('luna-moth-wings', 'Luna moth swallowtail wings', ['insect', 'lepidoptera'], ['Actias luna', 'luna moth', 'wing eyespots'], 'Bilateral wing-venation plate of a giant silk luna moth featuring four translucent ocelli eyespots and twisted hindwing tails.', 'Paired forewings and tailed hindwings veined with N radiating structural spars.', ['Wing veins', 4, 6, 9], lunaMothWings),
  wildlifeStudy('giant-squid-architeuthis', 'Giant squid Architeuthis', ['marine', 'cephalopod'], ['Architeuthis', 'giant squid', 'abyssal squid'], 'Torpedo-mantled abyssal giant squid streaming eight muscular arms and two elongated clubbed feeding tentacles.', 'Streamlined mantle, large abyssal optic and N undulating arm and tentacle splines.', ['Arm count', 6, 8, 10], giantSquidArchiteuthis),
  wildlifeStudy('ammonite-suture-spiral', 'Ammonite ammonitic sutures', ['marine', 'paleontology'], ['ammonite fossil', 'logarithmic shell', 'suture septa'], 'Logarithmic fossil cephalopod shell subdivided by intricately crenellated ammonitic chamber septa.', 'Logarithmic spiral r = r₀e^(bθ) crossed by N folded sinusoidal septum sutures.', ['Chamber sutures', 14, 22, 30], ammoniteSutureSpiral),
  wildlifeStudy('leafy-sea-dragon', 'Leafy sea dragon fronds', ['marine', 'ichthyology'], ['Phycodurus', 'sea dragon', 'kelp camouflage'], 'Sinusoidal seahorse relative festooned with delicate leaf-like dermal appendages mimicking drifting kelp.', 'Sinuous variable-width body ribbon sprouting N alternating dermal leaf lobes.', ['Camouflage fronds', 6, 10, 14], leafySeaDragon),
  wildlifeStudy('coelacanth-fossil-fish', 'Coelacanth lobed-fin fish', ['marine', 'ichthyology'], ['Latimeria', 'coelacanth', 'lobe-finned fish'], 'Prehistoric lobe-finned coelacanth preserving fleshy muscular fin stalks and a distinctive three-lobed diphycercal tail.', 'Counter-shaded heavy-scaled body with muscular fin lobes and N cosmoid scale bands.', ['Scale bands', 4, 7, 10], coelacanthFossilFish),
  wildlifeStudy('pangolin-scale-armor', 'Pangolin defensive scale spiral', ['mammal', 'biomechanics'], ['pangolin', 'keratin scales', 'overlapping armor'], 'Defensive curled spiral of overlapping diamond-tipped keratin scales protecting a pangolin’s vulnerable underbelly.', 'N concentric rings of staggered pointed triangular keratin scale plates.', ['Scale tiers', 3, 5, 7], pangolinScaleArmor),
  wildlifeStudy('armadillo-carapace', 'Nine-banded armadillo armor', ['mammal', 'biomechanics'], ['Dasypus', 'armadillo shell', 'osteoderms'], 'Lateral profile of an armadillo’s articulated osteoderm carapace flexing across its central overlapping girdle bands.', 'Counter-shaded arched dermal shell subdivided by N flexible thoracic armor bands.', ['Armor bands', 5, 9, 12], armadilloCarapace),
  wildlifeStudy('snow-leopard-leap', 'Snow leopard alpine leap', ['mammal', 'feline'], ['Panthera uncia', 'snow leopard', 'rosette coat'], 'Mid-air alpine leap of a snow leopard using its thick elongated tail as an aerodynamic counterbalance rudder.', 'Extended feline leap profile patterned with N open dorsal coat rosettes.', ['Coat rosettes', 5, 9, 13], snowLeopardLeap),
  wildlifeStudy('chameleon-spiral-tail', 'Veiled chameleon spiral tail', ['reptile', 'biomechanics'], ['chameleon', 'prehensile tail', 'turret eye'], 'Lateral study of a veiled chameleon featuring a tall cranial casque, independent turret eye and coiled logarithmic tail.', 'Arched chameleon body terminating in a multi-turn logarithmic prehensile spiral.', ['Tail coil turns', 2, 4, 6], chameleonSpiralTail),
  wildlifeStudy('frilled-neck-lizard', 'Frilled-neck display collar', ['reptile', 'biomechanics'], ['Chlamydosaurus', 'frilled lizard', 'threat display'], 'Full anterior defensive display of an Australian frilled-neck lizard fanning out its pleated cartilaginous throat umbrella.', 'Pleated radial dermal collar with N structural rib rays framing a central head.', ['Collar pleats', 8, 12, 16], frilledNeckLizard),
  wildlifeStudy('cuttlefish-fin-ribbon', 'Cuttlefish undulating fin', ['marine', 'cephalopod'], ['Sepia', 'cuttlefish', 'undulating skirt'], 'Dorsal view of a cuttlefish gliding via synchronized traveling sinusoidal waves along its continuous lateral fin skirt.', 'Oval mantle framed by paired traveling-wave lateral fin ribbons and zebra dorsal stripes.', ['Fin wave crests', 2, 4, 6], cuttlefishFinRibbon),
  wildlifeStudy('sea-angel-clione', 'Arctic sea-angel pteropod', ['marine', 'mollusk'], ['Clione limacina', 'sea angel', 'pelagic pteropod'], 'Translucent gelatinous pelagic sea-angel flapping wing-like parapodia around a glowing visceral core.', 'Translucent tapered body shell paired with veined flapping wing lobes.', ['Wing veins', 3, 5, 7], seaAngelClione),
  wildlifeStudy('giant-manta-ventral', 'Giant manta ventral gill arches', ['marine', 'rays'], ['Mobula birostris', 'manta gills', 'cephalic fins'], 'Ventral anatomical plate of a giant oceanic manta displaying bilateral filter-feeding gill slits and curled cephalic lobes.', 'Symmetric diamond wingspan with paired curled cephalic fins and N bilateral gill arches.', ['Gill slit pairs', 4, 5, 6], giantMantaVentral),
]
