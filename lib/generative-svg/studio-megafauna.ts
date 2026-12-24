import type { Mark, Point, Study } from './definition'
import { clampPoint, closedSpline, cubicSpline, dotMark, polyFill, strokeLine } from './engraving'
import {
  hatchPolygon2D,
  loftedHull3D,
  renderScene3D,
  shadedSilhouette2D,
  sweptTube3D,
  type Face3D,
} from './realism'

const { PI, cos, sin, max } = Math
const tau = 2 * PI
const STUDIO = { creaseMode: 'crease' as const, shadow: true, specularRim: true, contrast: 'high' as const }

function megaStudy(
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
    tags: ['fauna', 'wildlife', 'realistic', 'studio-3d', ...tags],
    aliases,
    parameters: [{ key: 'detail', label, min: minV, max: maxV, step: 1, initial }],
    model: ({ detail }) => ({ marks: draw(detail) }),
  }
}

// 1. Tyrannosaurus Rex Cranial & Jaw Study (paired with 3D model!)
function tRexCranialJaw(teeth: number): Mark[] {
  const marks: Mark[] = []
  const cranium: Point[] = [[28, 84], [108, 48], [218, 42], [278, 72], [272, 134], [224, 132], [186, 114], [106, 116], [34, 114]]
  const jaw: Point[] = [[44, 148], [164, 146], [236, 132], [268, 152], [226, 186], [134, 182], [48, 174]]
  marks.push(
    closedSpline(cranium, 'ink', { paint: 'fill', tone: 'shade' }),
    ...hatchPolygon2D(cranium, PI / 4, 9, 'ink', 'hairline'),
    closedSpline(cranium, 'ink', { paint: 'stroke' }),
    closedSpline(jaw, 'ink', { paint: 'fill', tone: 'wash' }),
    closedSpline(jaw, 'ink', { paint: 'stroke' }),
    // Antorbital & orbital skull fenestrae
    closedSpline([[116, 72], [156, 66], [162, 98], [118, 98]], 'accent', { paint: 'fill', tone: 'mist' }),
    closedSpline([[178, 62], [210, 62], [208, 98], [176, 94]], 'accent', { paint: 'fill', tone: 'mist' }),
    closedSpline([[226, 66], [254, 74], [250, 114], [224, 108]], 'accent', { paint: 'fill', tone: 'mist' }),
  )
  for (let i = 0; i < teeth; i++) {
    const x = 44 + (132 * i) / max(1, teeth - 1)
    const len = 14 + 7 * sin((i / max(1, teeth - 1)) * PI)
    marks.push(
      polyFill([[x - 3, 114], [x + 3, 114], [x, 114 + len]], 'accent', 'deep'),
      polyFill([[x + 3, 148], [x + 8, 148], [x + 5.5, 148 - len * 0.72]], 'ink', 'shade'),
    )
  }
  return marks
}

// 2. Triceratops Fenestrated Frill & Three-Horn Crest
function triceratopsFrill(epoccipitals: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const frill = Array.from({ length: epoccipitals * 2 + 1 }, (_, i): Point => {
    const a = -PI * 0.88 + (PI * 1.76 * i) / (epoccipitals * 2)
    const r = i % 2 === 0 ? 94 : 84
    return clampPoint([cx + r * cos(a - PI / 2), 124 + r * 0.88 * sin(a - PI / 2)])
  })
  marks.push(
    polyFill(frill, 'ink', 'wash'),
    strokeLine(frill, 'ink', { closed: true }),
    // Central snout & nasal horn + paired long brow horns
    closedSpline([[cx - 24, 96], [cx + 24, 96], [cx + 18, 184], [cx, 208], [cx - 18, 184]], 'ink', { paint: 'fill', tone: 'shade' }),
    closedSpline([[cx - 24, 96], [cx + 24, 96], [cx + 18, 184], [cx, 208], [cx - 18, 184]], 'ink', { paint: 'stroke' }),
    cubicSpline([[cx - 22, 104], [cx - 64, 128], [cx - 86, 178]], 'accent', { emphasis: true }),
    cubicSpline([[cx + 22, 104], [cx + 64, 128], [cx + 86, 178]], 'accent', { emphasis: true }),
    polyFill([[cx - 6, 168], [cx + 6, 168], [cx, 142]], 'accent', 'deep'),
    dotMark([cx - 22, 124], 4, 'accent', 'deep'),
    dotMark([cx + 22, 124], 4, 'accent', 'deep'),
  )
  return marks
}

// 3. Stegosaurus Alternating Dorsal Plates & Thagomizer
function stegosaurusPlates(plates: number): Mark[] {
  const upper: Point[] = [[36, 164], [78, 126], [148, 96], [218, 122], [288, 146]]
  const lower: Point[] = [[36, 172], [86, 172], [150, 174], [212, 164], [288, 152]]
  const marks = shadedSilhouette2D(upper, lower, { dorsalBand: true })
  for (let i = 0; i < plates; i++) {
    const t = (i + 0.5) / plates
    const x = 66 + 172 * t
    const yBase = 152 - 54 * sin(t * PI)
    const h = 24 + 34 * sin(t * PI)
    const plate: Point[] = [[x - 10, yBase], [x - 14, yBase - h * 0.55], [x, yBase - h], [x + 14, yBase - h * 0.55], [x + 10, yBase]]
    marks.push(polyFill(plate, i % 2 === 0 ? 'accent' : 'ink', 'shade'), strokeLine(plate, 'ink', { closed: true, stroke: 'fine' }))
  }
  // Four tail thagomizer spikes & columnar legs
  marks.push(
    strokeLine([[266, 142], [282, 118]], 'accent', { emphasis: true }),
    strokeLine([[278, 144], [296, 124]], 'accent', { emphasis: true }),
    strokeLine([[106, 172], [102, 214]], 'ink', { emphasis: true }),
    strokeLine([[192, 168], [198, 214]], 'ink', { emphasis: true }),
  )
  return marks
}

// 4. Pteranodon Crest & High-Aspect Soaring Membrane
function pteranodonSoar(ribs: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  // Long toothless beak & backward cranial crest
  marks.push(
    polyFill([[cx, 24], [cx + 8, 86], [cx, 126], [cx - 8, 86]], 'accent', 'shade'),
    strokeLine([[cx, 24], [cx + 8, 86], [cx, 126], [cx - 8, 86]], 'ink', { closed: true }),
  )
  for (const s of [-1, 1] as const) {
    const wing: Point[] = [[cx + s * 8, 84], [cx + s * 72, 62], [cx + s * 136, 94], [cx + s * 82, 128], [cx + s * 14, 146]]
    marks.push(polyFill(wing, 'ink', 'wash'), strokeLine(wing, 'ink', { closed: true }))
    for (let r = 1; r <= ribs; r++) {
      const t = r / (ribs + 1)
      marks.push(strokeLine([[cx + s * (16 + 96 * t), 76 + 14 * t], [cx + s * (16 + 74 * t), 140 - 16 * t]], 'accent', { stroke: 'hairline' }))
    }
  }
  return marks
}

// 5. Plesiosaur Four-Flipper Underwater Hydrofoil
function plesiosaurHydrofoil(vertebrae: number): Mark[] {
  const faces: Face3D[] = [
    ...loftedHull3D([
      { x: -34, rx: 14, ry: 10 },
      { x: 0, rx: 22, ry: 14 },
      { x: 38, rx: 12, ry: 8 },
      { x: 74, rx: 2, ry: 2 },
    ], 10, { role: 'ink' }),
    ...sweptTube3D((t) => [-34 - 58 * t, 4 + 22 * sin(t * PI * 0.8), 6 * sin(t * PI)], (t) => 7 - 3.5 * t, 14, 6, { role: 'accent' }),
  ]
  // Four symmetrical underwater flight flippers
  for (const x of [-14, 22]) {
    for (const s of [-1, 1] as const) {
      faces.push({
        verts: [[x - 8, 0, s * 14], [x + 8, 0, s * 14], [x + 18, -6, s * 56], [x + 4, -4, s * 60]],
        role: x < 0 ? 'accent' : 'ink',
        edge: 'fine',
      })
    }
  }
  void vertebrae
  return renderScene3D({ faces }, { ...STUDIO, yaw: 0.56, pitch: 0.44 })
}

// 6. Woolly Mammoth Curved Ivory Tusks (paired with 3D model!)
function woollyMammothTusks(ribs: number): Mark[] {
  const upper: Point[] = [[84, 88], [108, 48], [156, 62], [214, 82], [254, 114], [268, 152]]
  const lower: Point[] = [[84, 134], [116, 158], [164, 162], [214, 158], [248, 154], [268, 152]]
  const marks = shadedSilhouette2D(upper, lower, { ribs })
  // Sweeping twin curved ivory tusks + trunk + columnar legs
  marks.push(
    cubicSpline([[94, 128], [62, 162], [32, 148], [24, 102]], 'accent', { emphasis: true }),
    cubicSpline([[102, 132], [72, 174], [42, 160], [34, 112]], 'accent', { stroke: 'fine' }),
    cubicSpline([[86, 112], [68, 154], [74, 198], [58, 206]], 'ink', { emphasis: true }),
    strokeLine([[124, 158], [118, 214]], 'ink', { emphasis: true }),
    strokeLine([[142, 160], [140, 214]], 'ink'),
    strokeLine([[212, 158], [216, 214]], 'ink', { emphasis: true }),
    strokeLine([[232, 156], [238, 214]], 'ink'),
  )
  return marks
}

// 7. Saber-Tooth Smilodon Skull & Serrated Canines
function smilodonSkullCanines(serrations: number): Mark[] {
  const marks: Mark[] = []
  const skull: Point[] = [[44, 92], [118, 52], [216, 48], [268, 86], [252, 136], [194, 126], [122, 126], [52, 122]]
  const jaw: Point[] = [[66, 158], [176, 154], [234, 136], [256, 156], [212, 184], [134, 182], [72, 174]]
  marks.push(
    closedSpline(skull, 'ink', { paint: 'fill', tone: 'shade' }),
    closedSpline(skull, 'ink', { paint: 'stroke' }),
    closedSpline(jaw, 'ink', { paint: 'fill', tone: 'wash' }),
    closedSpline(jaw, 'ink', { paint: 'stroke' }),
    // Oversized curved maxillary saber canines
    polyFill([[74, 120], [94, 120], [82, 208]], 'accent', 'deep'),
    strokeLine([[74, 120], [94, 120], [82, 208]], 'ink', { closed: true }),
    { kind: 'circle', center: [164, 86], radius: 18, role: 'accent', paint: 'fill', tone: 'mist' },
  )
  for (let i = 1; i <= serrations; i++) {
    const y = 126 + (74 * i) / (serrations + 1)
    marks.push(strokeLine([[88, y], [94, y + 2]], 'accent', { stroke: 'hairline' }))
  }
  return marks
}

// 8. Blue Whale Ventral Baleen Pleats & Hydrodynamic Dive
function blueWhalePleats(pleats: number): Mark[] {
  const upper: Point[] = [[22, 118], [76, 98], [148, 92], [218, 102], [264, 112], [292, 86]]
  const lower: Point[] = [[22, 126], [82, 152], [148, 154], [212, 138], [262, 124], [292, 144]]
  const marks = shadedSilhouette2D(upper, lower, { dorsalBand: true })
  for (let i = 0; i < pleats; i++) {
    const t = (i + 1) / (pleats + 1)
    marks.push(cubicSpline([[30, 126 + 10 * t], [96, 136 + 18 * t], [164, 134 + 14 * t]], 'accent', { stroke: 'hairline' }))
  }
  return marks
}

// 9. Arctic Narwhal Helical Sensory Tusk
function narwhalHelicalTusk(twists: number): Mark[] {
  const upper: Point[] = [[118, 114], [156, 86], [214, 92], [266, 112], [292, 92]]
  const lower: Point[] = [[118, 128], [158, 148], [214, 144], [264, 128], [292, 146]]
  const marks = shadedSilhouette2D(upper, lower, { dorsalBand: true })
  // Long straight left-handed helical ivory tusk
  marks.push(
    polyFill([[120, 116], [120, 124], [20, 120]], 'accent', 'wash'),
    strokeLine([[120, 116], [20, 120], [120, 124]], 'accent', { closed: true, stroke: 'fine' }),
  )
  for (let i = 1; i <= twists; i++) {
    const x = 28 + (86 * i) / (twists + 1)
    marks.push(strokeLine([[x - 3, 117], [x + 3, 123]], 'ink', { stroke: 'hairline' }))
  }
  return marks
}

// 10. African Elephant Cranial Tusks & Thermoregulatory Pinnae
function africanElephantHead(veins: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  for (const s of [-1, 1] as const) {
    const ear: Point[] = [[cx + s * 28, 62], [cx + s * 116, 44], [cx + s * 124, 116], [cx + s * 86, 166], [cx + s * 32, 134]]
    marks.push(closedSpline(ear, 'ink', { paint: 'fill', tone: 'wash' }), closedSpline(ear, 'ink', { paint: 'stroke' }))
    for (let v = 1; v <= veins; v++) {
      const t = v / (veins + 1)
      marks.push(cubicSpline([[cx + s * 36, 98], [cx + s * 76, 62 + 86 * t], [cx + s * 112, 54 + 98 * t]], 'accent', { stroke: 'hairline' }))
    }
    // Sweeping ivory tusks
    marks.push(cubicSpline([[cx + s * 18, 134], [cx + s * 46, 174], [cx + s * 68, 198]], 'accent', { emphasis: true }))
  }
  const head: Point[] = [[cx, 38], [cx + 38, 66], [cx + 28, 134], [cx + 12, 218], [cx - 12, 218], [cx - 28, 134], [cx - 38, 66]]
  marks.push(closedSpline(head, 'ink', { paint: 'fill', tone: 'shade' }), closedSpline(head, 'ink', { paint: 'stroke' }))
  return marks
}

// 11. Reticulated Giraffe Cervical Stride Geometry
function giraffeCervicalStride(spots: number): Mark[] {
  const marks: Mark[] = []
  const body: Point[] = [
    [74, 24], [92, 18], [104, 22], [112, 34], [148, 86], [218, 114], [228, 134], [220, 148],
    [146, 138], [134, 134], [98, 42], [74, 32],
  ]
  marks.push(
    polyFill(body, 'ink', 'wash'),
    strokeLine(body, 'ink', { closed: true }),
    strokeLine([[94, 18], [92, 11]], 'accent', { stroke: 'fine' }),
    strokeLine([[100, 19], [102, 12]], 'accent', { stroke: 'fine' }),
    strokeLine([[110, 32], [146, 84]], 'accent', { stroke: 'hairline', dash: 'dotted' }),
    polyFill([[138, 134], [148, 136], [132, 178], [122, 218], [116, 218], [126, 176]], 'ink', 'shade'),
    polyFill([[152, 136], [160, 138], [164, 178], [160, 218], [154, 218], [156, 178]], 'ink', 'wash'),
    polyFill([[198, 142], [208, 144], [198, 180], [190, 218], [184, 218], [192, 178]], 'ink', 'wash'),
    polyFill([[210, 144], [222, 146], [224, 180], [236, 218], [230, 218], [216, 180]], 'ink', 'shade'),
    strokeLine([[226, 132], [244, 166]], 'ink', { stroke: 'fine' }),
    dotMark([86, 24], 2.2, 'accent', 'deep'),
  )
  for (let i = 0; i < spots; i++) {
    const t = (i + 0.5) / spots
    const x = 108 + 106 * t
    const y = 44 + 84 * t + (i % 2 === 0 ? -4 : 6)
    marks.push(polyFill([[x - 5, y - 4], [x + 5, y - 3], [x + 4, y + 4], [x - 4, y + 4]], 'accent', 'shade'))
  }
  return marks
}

// 12. Cheetah Full-Extension Rotary Gallop Spine
function cheetahSprintSpine(strides: number): Mark[] {
  const marks: Mark[] = []
  const upper: Point[] = [[44, 92], [68, 84], [108, 92], [156, 86], [204, 96], [242, 108]]
  const lower: Point[] = [[44, 104], [74, 114], [112, 120], [156, 112], [202, 118], [242, 116]]
  marks.push(
    ...shadedSilhouette2D(upper, lower, { dorsalBand: true }),
    cubicSpline([[242, 110], [268, 102], [288, 86], [298, 78]], 'ink', { emphasis: true }),
    cubicSpline([[68, 94], [116, 98], [158, 90], [206, 104]], 'accent', { emphasis: true }),
    polyFill([[86, 114], [98, 116], [56, 166], [34, 174], [48, 158]], 'ink', 'shade'),
    polyFill([[100, 116], [110, 118], [76, 174], [60, 182], [70, 166]], 'ink', 'wash'),
    polyFill([[196, 114], [210, 114], [254, 166], [274, 174], [246, 172]], 'ink', 'shade'),
    polyFill([[186, 116], [198, 116], [230, 174], [246, 184], [224, 178]], 'ink', 'wash'),
    dotMark([52, 94], 2.2, 'accent', 'deep'),
  )
  for (let i = 0; i < strides; i++) {
    const x = 28 + (234 * i) / max(1, strides - 1)
    marks.push(strokeLine([[x, 198], [x + 26, 198]], 'accent', { stroke: 'hairline', dash: 'dashed' }))
  }
  return marks
}

// 13. Grey Wolf Trotting Silhouette & Pack Acoustics
function greyWolfTrot(waves: number): Mark[] {
  const upper: Point[] = [[44, 82], [68, 62], [116, 84], [176, 86], [226, 98], [274, 134]]
  const lower: Point[] = [[44, 92], [72, 104], [118, 132], [176, 126], [222, 118], [274, 144]]
  const marks = shadedSilhouette2D(upper, lower, { dorsalBand: true })
  marks.push(
    strokeLine([[114, 128], [94, 206]], 'ink', { emphasis: true }),
    strokeLine([[128, 130], [134, 206]], 'ink'),
    strokeLine([[196, 124], [184, 206]], 'ink'),
    strokeLine([[212, 122], [232, 206]], 'ink', { emphasis: true }),
    dotMark([64, 78], 2.8, 'accent', 'deep'),
  )
  for (let i = 1; i <= waves; i++) {
    const r = 10 + i * 11
    marks.push(strokeLine(Array.from({ length: 12 }, (_, k): Point => clampPoint([40 - r * cos(-0.6 + (1.2 * k) / 11), 82 + r * sin(-0.6 + (1.2 * k) / 11)])), 'accent', { stroke: 'hairline' }))
  }
  return marks
}

// 14. Grizzly Bear Muscled Shoulder-Hump Stride
function grizzlyBearStride(claws: number): Mark[] {
  const upper: Point[] = [[36, 108], [68, 86], [118, 64], [176, 78], [238, 88], [268, 124]]
  const lower: Point[] = [[36, 126], [76, 144], [122, 156], [178, 156], [234, 152], [268, 138]]
  const marks = shadedSilhouette2D(upper, lower, { ribs: 5 })
  marks.push(
    polyFill([[96, 150], [122, 152], [112, 206], [88, 206]], 'ink', 'shade'),
    polyFill([[202, 150], [232, 150], [238, 206], [210, 206]], 'ink', 'shade'),
  )
  for (let i = 0; i < claws; i++) {
    marks.push(strokeLine([[88 + i * 5, 206], [84 + i * 5, 216]], 'accent', { stroke: 'fine' }))
  }
  return marks
}

// 15. Bald Eagle Thermal-Soaring Slotted Primary Wings
function baldEagleSoar(slots: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const tail: Point[] = [[cx - 18, 142], [cx + 18, 142], [cx + 34, 204], [cx, 214], [cx - 34, 204]]
  marks.push(
    polyFill(tail, 'accent', 'mist'), strokeLine(tail, 'accent', { closed: true, stroke: 'fine' }),
    closedSpline([[cx, 38], [cx + 14, 72], [cx + 16, 142], [cx - 16, 142], [cx - 14, 72]], 'ink', { paint: 'fill', tone: 'shade' }),
  )
  for (const s of [-1, 1] as const) {
    const wing: Point[] = [[cx + s * 14, 72], [cx + s * 114, 66], [cx + s * 116, 122], [cx + s * 16, 132]]
    marks.push(polyFill(wing, 'ink', 'wash'), strokeLine(wing, 'ink', { closed: true }))
    for (let i = 0; i < slots; i++) {
      const y = 70 + (48 * i) / max(1, slots - 1)
      marks.push(strokeLine([[cx + s * 112, y], [cx + s * 142, y - 4 + i * 3]], 'accent', { stroke: 'fine' }))
    }
  }
  return marks
}

// 16. Wandering Albatross Dynamic-Soaring Glider
function albatrossGlider(camber: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const wingTop = Array.from({ length: 36 }, (_, i): Point => {
    const t = -1 + (2 * i) / 35
    return [cx + 138 * t, 108 - 18 * cos(t * PI * 0.5) - camber * 2 * Math.abs(t)]
  })
  const wingBot = Array.from({ length: 36 }, (_, i): Point => {
    const t = 1 - (2 * i) / 35
    return [cx + 138 * t, 126 - 14 * cos(t * PI * 0.5)]
  })
  marks.push(
    polyFill([...wingTop, ...wingBot], 'ink', 'wash'),
    strokeLine([...wingTop, ...wingBot], 'ink', { closed: true }),
    closedSpline([[cx, 72], [cx + 10, 108], [cx + 8, 162], [cx, 174], [cx - 8, 162], [cx - 10, 108]], 'accent', { paint: 'fill', tone: 'shade' }),
  )
  return marks
}

// 17. Hummingbird Figure-8 Hovering Vortex Wake
function hummingbirdHoverWake(loops: number): Mark[] {
  const marks: Mark[] = []
  // Hovering body & needle beak
  marks.push(
    closedSpline([[124, 92], [154, 86], [198, 134], [182, 168], [146, 148]], 'ink', { paint: 'fill', tone: 'shade' }),
    strokeLine([[124, 92], [68, 76]], 'accent', { emphasis: true }),
    dotMark([136, 94], 2.8, 'accent', 'deep'),
  )
  for (let i = 0; i < loops; i++) {
    const sc = 0.65 + (i * 0.45) / max(1, loops - 1)
    const pts = Array.from({ length: 48 }, (_, k): Point => {
      const a = (tau * k) / 47
      return clampPoint([182 + 64 * sc * sin(a), 94 + 34 * sc * sin(2 * a)])
    })
    marks.push(strokeLine(pts, i === loops - 1 ? 'accent' : 'ink', { stroke: i === loops - 1 ? 'fine' : 'hairline' }))
  }
  return marks
}

// 18. Emperor Penguin Hydrodynamic Torpedo Dive
function emperorPenguinDive(bubbles: number): Mark[] {
  const upper: Point[] = [[36, 122], [72, 92], [148, 84], [228, 96], [282, 114]]
  const lower: Point[] = [[36, 122], [78, 144], [148, 152], [228, 142], [282, 124]]
  const marks = shadedSilhouette2D(upper, lower, { dorsalBand: true })
  marks.push(polyFill([[114, 126], [156, 178], [174, 168], [142, 124]], 'ink', 'deep'))
  for (let i = 0; i < bubbles; i++) {
    const x = 152 + (136 * i) / max(1, bubbles - 1)
    const y = 78 + 18 * sin(i * 1.9)
    marks.push({ kind: 'circle', center: [x, y], radius: 2.5 + (i % 3) * 1.6, role: 'accent', stroke: 'hairline' })
  }
  return marks
}

// 19. Komodo Dragon Sprawling Monitor Gait
function komodoDragonGait(flex: number): Mark[] {
  const s = (flex - 3) * 6
  const spine = Array.from({ length: 24 }, (_, i): Point => {
    const t = i / 23
    return [30 + 256 * t, 120 + (16 + s) * sin(t * tau * 1.1)]
  })
  const halfW = (t: number) => {
    if (t < 0.14) return 4 + (t / 0.14) * 9
    if (t < 0.56) return 11 + 8 * sin(((t - 0.14) / 0.42) * PI)
    return 11 * (1 - (t - 0.56) / 0.44) + 1.5
  }
  const upper: Point[] = spine.map(([x, y], i) => clampPoint([x, y - halfW(i / 23)]))
  const lower: Point[] = spine.map(([x, y], i) => clampPoint([x, y + halfW(i / 23)]))
  const marks = shadedSilhouette2D(upper, lower, { ribs: 8 })
  marks.push(
    cubicSpline(spine, 'accent', { stroke: 'fine' }),
    polyFill([[82, 134], [96, 134], [80, 176], [62, 186], [70, 170]], 'ink', 'shade'),
    polyFill([[88, 108], [102, 108], [118, 66], [134, 56], [112, 74]], 'ink', 'shade'),
    polyFill([[168, 126], [182, 126], [198, 174], [216, 184], [192, 178]], 'ink', 'shade'),
    polyFill([[162, 106], [176, 106], [156, 62], [140, 54], [150, 72]], 'ink', 'shade'),
    strokeLine([[30, 120], [18, 118], [12, 112]], 'accent', { stroke: 'hairline' }),
    strokeLine([[18, 118], [12, 124]], 'accent', { stroke: 'hairline' }),
  )
  return marks
}

// 20. Leatherback Sea Turtle Domed Carapace & Flippers
function seaTurtleCarapace(keels: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const shell: Point[] = [[cx, 54], [cx + 44, 78], [cx + 48, 138], [cx + 28, 192], [cx, 214], [cx - 28, 192], [cx - 48, 138], [cx - 44, 78]]
  marks.push(
    closedSpline(shell, 'ink', { paint: 'fill', tone: 'shade' }),
    closedSpline(shell, 'ink', { paint: 'stroke' }),
    closedSpline([[cx - 12, 56], [cx + 12, 56], [cx + 10, 26], [cx, 20], [cx - 10, 26]], 'ink', { paint: 'fill', tone: 'wash' }),
  )
  for (const s of [-1, 1] as const) {
    const fore: Point[] = [[cx + s * 42, 78], [cx + s * 124, 58], [cx + s * 112, 92], [cx + s * 44, 108]]
    const hind: Point[] = [[cx + s * 32, 176], [cx + s * 64, 212], [cx + s * 42, 218], [cx + s * 22, 192]]
    marks.push(
      closedSpline(fore, 'ink', { paint: 'fill', tone: 'wash' }), closedSpline(fore, 'ink', { paint: 'stroke' }),
      closedSpline(hind, 'ink', { paint: 'fill', tone: 'wash' }), closedSpline(hind, 'ink', { paint: 'stroke' }),
    )
  }
  for (let i = 0; i < keels; i++) {
    const off = (i - (keels - 1) / 2) * 18
    marks.push(cubicSpline([[cx + off * 0.5, 62], [cx + off, 132], [cx + off * 0.3, 204]], 'accent', { stroke: 'fine' }))
  }
  return marks
}

// 21. King Crab Armored Decapod Radial Stance
function kingCrabDecapod(legs: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 122
  const carapace: Point[] = [[cx, cy - 38], [cx + 36, cy - 16], [cx + 34, cy + 28], [cx, cy + 40], [cx - 34, cy + 28], [cx - 36, cy - 16]]
  marks.push(closedSpline(carapace, 'ink', { paint: 'fill', tone: 'shade' }), closedSpline(carapace, 'ink', { paint: 'stroke' }))
  for (const s of [-1, 1] as const) {
    for (let i = 0; i < legs; i++) {
      const a = -0.65 + (1.45 * i) / max(1, legs - 1)
      const p0: Point = [cx + s * 32 * cos(a), cy + 28 * sin(a)]
      const p1: Point = clampPoint([cx + s * (78 + i * 6) * cos(a), cy - 22 + 56 * sin(a)])
      const p2: Point = clampPoint([cx + s * (116 + i * 4) * cos(a), cy + 28 + 56 * sin(a)])
      marks.push(strokeLine([p0, p1, p2], i === 0 ? 'accent' : 'ink', { stroke: i === 0 ? undefined : 'fine' }), dotMark(p1, 2.8, 'accent', 'deep'))
    }
  }
  return marks
}

// 22. Atlantic Sailfish High-Aspect Dorsal Sail & Rostrum
function atlanticSailfish(rays: number): Mark[] {
  const upper: Point[] = [[74, 126], [126, 114], [198, 120], [256, 126], [286, 86]]
  const lower: Point[] = [[74, 136], [126, 148], [198, 140], [256, 134], [286, 174]]
  const marks = shadedSilhouette2D(upper, lower, { dorsalBand: true })
  // Needle bill rostrum + dramatic billowing dorsal sail
  marks.push(strokeLine([[76, 130], [18, 128]], 'accent', { emphasis: true }))
  const sail: Point[] = [[104, 118], [116, 44], [164, 34], [218, 68], [232, 122]]
  marks.push(closedSpline(sail, 'accent', { paint: 'fill', tone: 'wash' }), closedSpline(sail, 'accent', { paint: 'stroke' }))
  for (let i = 0; i < rays; i++) {
    const t = (i + 1) / (rays + 1)
    const x = 110 + 114 * t
    marks.push(strokeLine([[x, 118], [x + 8, 42 + 44 * Math.abs(t - 0.45)]], 'ink', { stroke: 'hairline' }))
  }
  return marks
}

// 23. Red Lionfish Venomous Fanning Fin Rays
function redLionfishRays(spines: number): Mark[] {
  const marks: Mark[] = []
  const body: Point[] = [[76, 124], [116, 98], [186, 102], [228, 124], [186, 152], [116, 154]]
  marks.push(closedSpline(body, 'ink', { paint: 'fill', tone: 'shade' }), closedSpline(body, 'ink', { paint: 'stroke' }))
  for (let i = 0; i < spines; i++) {
    const a = -PI * 0.85 + (PI * 1.15 * i) / max(1, spines - 1)
    const bx = 136 + 26 * cos(a)
    const by = 114 + 14 * sin(a)
    const tx = clampPoint([bx + 88 * cos(a), by + 84 * sin(a)])
    marks.push(strokeLine([[bx, by], tx], i % 2 === 0 ? 'accent' : 'ink', { stroke: 'fine' }))
  }
  marks.push(dotMark([98, 116], 3.5, 'accent', 'deep'))
  return marks
}

// 24. Mexican Axolotl Feathery External Gill Rami
function axolotlExternalGills(filaments: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const head: Point[] = [[cx, 56], [cx + 46, 76], [cx + 48, 134], [cx + 28, 166], [cx, 174], [cx - 28, 166], [cx - 48, 134], [cx - 46, 76]]
  marks.push(
    closedSpline(head, 'ink', { paint: 'fill', tone: 'wash' }), closedSpline(head, 'ink', { paint: 'stroke' }),
    dotMark([cx - 24, 106], 4.5, 'ink', 'deep'),
    dotMark([cx + 24, 106], 4.5, 'ink', 'deep'),
    cubicSpline([[cx - 24, 144], [cx, 154], [cx + 24, 144]], 'ink', { stroke: 'fine' }),
  )
  for (const s of [-1, 1] as const) {
    for (let g = 0; g < 3; g++) {
      const a = -0.45 + g * 0.45
      const p0: Point = [cx + s * 44, 96 + g * 18]
      const p1: Point = clampPoint([p0[0] + s * 78 * cos(a), p0[1] + 58 * sin(a)])
      marks.push(strokeLine([p0, p1], 'accent', { emphasis: true }))
      for (let f = 1; f <= filaments; f++) {
        const t = f / (filaments + 1)
        const fx = p0[0] + (p1[0] - p0[0]) * t
        const fy = p0[1] + (p1[1] - p0[1]) * t
        marks.push(
          strokeLine([[fx, fy], clampPoint([fx + s * 4, fy - 12])], 'accent', { stroke: 'hairline' }),
          strokeLine([[fx, fy], clampPoint([fx + s * 4, fy + 12])], 'accent', { stroke: 'hairline' }),
        )
      }
    }
  }
  return marks
}

// 25. Chambered 3D Nautilus Volumetric Shell Study
function volumetricNautilus3d(chambers: number): Mark[] {
  const faces: Face3D[] = [
    ...sweptTube3D(
      (t) => {
        const a = t * tau * 2.1
        const r = 6 * Math.exp(0.21 * a)
        return [r * cos(a), r * sin(a), 0]
      },
      (t) => 3 + 22 * t * t,
      chambers * 2,
      8,
      { role: 'ink', accentEvery: 4 },
    ),
  ]
  return renderScene3D({ faces }, { ...STUDIO, yaw: 0.42, pitch: 0.28 })
}

export const STUDIO_MEGAFAUNA_STUDIES: readonly Study[] = [
  megaStudy('t-rex-cranial-jaw', 'Tyrannosaurus rex skull & jaw', ['paleontology', 'dinosaurs'], ['T-Rex', 'theropod skull', 'tyrannosaur'], 'Cross-hatched lateral cranial study of Tyrannosaurus rex detailing antorbital fenestrae and serrated banana-shaped dentition.', 'Hatched cranium, articulated mandible, three cranial fenestrae and N paired upper/lower teeth.', ['Tooth count', 6, 10, 14], tRexCranialJaw),
  megaStudy('triceratops-frill', 'Triceratops frill & brow horns', ['paleontology', 'dinosaurs'], ['Triceratops', 'ceratopsian', 'three-horned'], 'Anterior cranial shield of a Triceratops crowned by scalloped epoccipital margin osteoderms and three formidable keratin horns.', 'Scalloped radial frill perimeter with N epoccipital lobes framing brow and nasal horns.', ['Frill lobes', 8, 12, 16], triceratopsFrill),
  megaStudy('stegosaurus-plates', 'Stegosaurus dorsal plates', ['paleontology', 'dinosaurs'], ['Stegosaurus', 'thagomizer', 'dermal plates'], 'Counter-shaded lateral silhouette of Stegosaurus carrying diamond-shaped dorsal thermoregulatory plates and tail thagomizer spikes.', 'Arched body profile studded with N staggered pentagonal dermal plates and tail spikes.', ['Dorsal plates', 6, 9, 12], stegosaurusPlates),
  megaStudy('pteranodon-soar', 'Pteranodon soaring wingspan', ['paleontology', 'avian'], ['Pteranodon', 'pterosaur', 'gliding wing'], 'High-aspect soaring planform of a giant Cretaceous pterosaur balancing its backward cranial crest against tensioned patagium spars.', 'Swept beak-crest fuselage flanked by veined patagium wing membranes with N stiffening fibers.', ['Wing spars', 4, 7, 10], pteranodonSoar),
  megaStudy('plesiosaur-hydrofoil', 'Plesiosaur four-flipper flight', ['paleontology', 'marine'], ['plesiosaur', 'aquatic reptile', 'four flippers'], 'Shaded 3D Mesozoic marine reptile propelling itself via synchronized underwater flight across four symmetrical wing-like flippers.', 'Lofted 3D hydrodynamic torso, Bishop-swept elongated neck and four hydrofoil flippers.', ['Neck detail', 4, 7, 10], plesiosaurHydrofoil),
  megaStudy('woolly-mammoth-tusks', 'Woolly mammoth curved tusks', ['paleontology', 'mammal'], ['Mammuthus', 'woolly mammoth', 'ice age tusks'], 'High-shouldered Ice Age woolly mammoth profile showcasing double-curved ivory tusks and shaggy dorsal coat contours.', 'Counter-shaded high-domed silhouette with N coat ribs and paired curved ivory tusks.', ['Coat contours', 4, 7, 10], woollyMammothTusks),
  megaStudy('smilodon-skull-canines', 'Smilodon saber-tooth skull', ['paleontology', 'feline'], ['saber-tooth tiger', 'Smilodon', 'machairodont'], 'Lateral osteological plate of Smilodon fatalis contrasting its wide-gape reduced mandible against elongated serrated maxillary sabers.', 'Articulated feline cranium and mandible displaying N fine posterior canine serrations.', ['Canine serrations', 4, 7, 11], smilodonSkullCanines),
  megaStudy('blue-whale-pleats', 'Blue whale ventral pleats', ['marine', 'cetacean'], ['Balaenoptera', 'blue whale', 'rorqual pleats'], 'Hydrodynamic profile of Earth’s largest animal highlighting expandable ventral throat pleats used in lunge filter-feeding.', 'Counter-shaded rorqual silhouette engraved with N longitudinal ventral throat grooves.', ['Throat pleats', 5, 8, 12], blueWhalePleats),
  megaStudy('narwhal-helical-tusk', 'Arctic narwhal helical tusk', ['marine', 'cetacean'], ['Monodon', 'narwhal', 'spiral tusk'], 'Sub-Arctic toothed whale extending its elongated left-handed spiraled sensory canine tusk straight forward.', 'Counter-shaded cetacean profile extending a tapered tusk engraved with N helical twist lines.', ['Helical twists', 6, 10, 15], narwhalHelicalTusk),
  megaStudy('african-elephant-head', 'African elephant cranial plate', ['mammal', 'biomechanics'], ['Loxodonta', 'elephant ears', 'ivory tusks'], 'Front-elevation study of an African bush elephant showing branching thermoregulatory ear vasculature and paired curving tusks.', 'Symmetric cranial shield flanked by veined pinnae carrying N vascular cooling arbors.', ['Ear vessels', 3, 5, 8], africanElephantHead),
  megaStudy('giraffe-cervical-stride', 'Giraffe cervical stride geometry', ['mammal', 'biomechanics'], ['Giraffa', 'giraffe gait', 'reticulated'], 'Elongated biomechanical silhouette of a reticulated giraffe balancing its seven giant cervical vertebrae over stilt-like limbs.', 'Sloped cervical-thoracic profile patterned with N polygonal reticulated coat patches.', ['Coat patches', 6, 10, 14], giraffeCervicalStride),
  megaStudy('cheetah-sprint-spine', 'Cheetah rotary-gallop spine', ['mammal', 'feline'], ['Acinonyx', 'cheetah sprint', 'flexible spine'], 'Biomechanical study of a sprinting cheetah storing elastic recoil energy in its deeply flexing and extending lumbar spine.', 'Flexed dorsal spine spline, fully extended limbs and N stride-length ground markers.', ['Stride markers', 4, 6, 9], cheetahSprintSpine),
  megaStudy('grey-wolf-trot', 'Grey wolf acoustic howl profile', ['mammal', 'canid'], ['Canis lupus', 'grey wolf', 'pack acoustics'], 'Endurance-trotting timber wolf broadcasting long-range harmonic pack vocalizations across open tundra.', 'Counter-shaded canid silhouette emitting N forward acoustic propagation arcs.', ['Vocal arcs', 3, 5, 8], greyWolfTrot),
  megaStudy('grizzly-bear-stride', 'Grizzly bear shoulder-hump gait', ['mammal', 'ursid'], ['Ursus arctos', 'grizzly bear', 'plantigrade'], 'Heavy plantigrade stride of a grizzly bear highlighting its prominent muscular digging hump and elongated foreclaws.', 'Counter-shaded silhouette with dorsal hump and N distinct elongated foreclaws.', ['Foreclaws', 3, 5, 5], grizzlyBearStride),
  megaStudy('bald-eagle-soar', 'Bald eagle slotted thermal soar', ['avian', 'raptor'], ['Haliaeetus', 'bald eagle', 'wingtip slots'], 'Soaring thermal-riding planform of a bald eagle spreading individual primary wingtip feathers as anti-vortex winglets.', 'Spread raptor wingspan terminating in N slotted primary wingtip feathers.', ['Wingtip slots', 4, 6, 8], baldEagleSoar),
  megaStudy('albatross-glider', 'Wandering albatross glider foil', ['avian', 'marine'], ['Diomedea', 'albatross', 'dynamic soaring'], 'Ultra-high-aspect 3.5-meter albatross wingspan locked at the shoulder for effortless dynamic soaring over Southern Ocean swells.', 'High-aspect arched glider airfoil across adjustable wingtip camber.', ['Wing camber', 1, 3, 6], albatrossGlider),
  megaStudy('hummingbird-hover-wake', 'Hummingbird figure-8 hover wake', ['avian', 'fluid-dynamics'], ['Trochilidae', 'hummingbird', 'vortex lift'], 'Hovering hummingbird generating continuous lift on both forward and backstrokes by tracing symmetric figure-8 aerodynamic wakes.', 'Hovering body profile overlaid with N nested figure-8 wingtip vortex trajectories.', ['Wake loops', 2, 4, 6], hummingbirdHoverWake),
  megaStudy('emperor-penguin-dive', 'Emperor penguin torpedo dive', ['avian', 'marine'], ['Aptenodytes', 'emperor penguin', 'bubble drag'], 'Submerged emperor penguin shooting forward like a fusiform torpedo while releasing drag-reducing microbubbles from its plumage.', 'Counter-shaded fusiform body streaming N trailing hydrodynamic microbubbles.', ['Drag bubbles', 6, 10, 16], emperorPenguinDive),
  megaStudy('komodo-dragon-gait', 'Komodo dragon sprawling gait', ['reptile', 'biomechanics'], ['Varanus komodoensis', 'Komodo dragon', 'lateral undulation'], 'Dorsal kinematic diagram of a Komodo dragon combining lateral spinal undulation with alternating sprawling limb strides.', 'Sinusoidal spinal undulation spline paired with four sprawling clawed limbs across stride flex.', ['Stride flex', 1, 3, 5], komodoDragonGait),
  megaStudy('sea-turtle-carapace', 'Leatherback turtle domed shell', ['reptile', 'marine'], ['Dermochelys', 'sea turtle', 'hydrodynamic keels'], 'Dorsal hydrodynamic study of a leatherback sea turtle featuring long wing-like fore-flippers and longitudinal laminar carapace ridges.', 'Teardrop carapace sculpted with N raised longitudinal hydrodynamic keel ridges.', ['Carapace keels', 3, 5, 7], seaTurtleCarapace),
  megaStudy('king-crab-decapod', 'Alaskan king crab decapod stance', ['marine', 'arthropod'], ['Paralithodes', 'king crab', 'decapod'], 'Sprawling armored benthic stance of an Alaskan red king crab radiating jointed walking legs from a pentagonal carapace.', 'Armored carapace radiating N jointed bilateral walking legs with highlighted knee pivots.', ['Leg pairs', 3, 4, 5], kingCrabDecapod),
  megaStudy('atlantic-sailfish', 'Atlantic sailfish dorsal sail', ['marine', 'ichthyology'], ['Istiophorus', 'sailfish', 'pelagic billfish'], 'High-speed pelagic billfish unfurling its towering fin-rayed dorsal sail to herd baitfish while stabilizing turns.', 'Counter-shaded billfish hull crowned by a sweeping dorsal sail with N radial fin rays.', ['Sail rays', 6, 10, 14], atlanticSailfish),
  megaStudy('red-lionfish-rays', 'Red lionfish venomous rays', ['marine', 'ichthyology'], ['Pterois', 'lionfish', 'pectoral spines'], 'Ornate reef predator radiating elongated striped venomous dorsal and pectoral fin spines in a defensive fan.', 'Striped fusiform body fanning out N radial venomous fin rays.', ['Venom spines', 8, 13, 18], redLionfishRays),
  megaStudy('axolotl-external-gills', 'Axolotl feathery external gills', ['amphibian', 'marine'], ['Ambystoma mexicanum', 'axolotl', 'gill rami'], 'Anterior portrait of a neotenic Mexican axolotl fanning six feathery external branchial rami lined with oxygen-absorbing filaments.', 'Rounded amphibian head flanked by three pairs of gill stalks bearing N feathery filaments each.', ['Gill filaments', 3, 5, 8], axolotlExternalGills),
  megaStudy('volumetric-nautilus-3d', 'Volumetric 3D nautilus shell', ['marine', 'cephalopod'], ['3D nautilus', 'logarithmic tube', 'volumetric shell'], 'Shaded 3D expanding Bishop-frame logarithmic spiral tube recreating the volumetric geometry of a chambered nautilus.', '3D swept logarithmic tube rendered with crease-extracted shading and cast ground shadow.', ['Growth segments', 12, 18, 24], volumetricNautilus3d),
]
