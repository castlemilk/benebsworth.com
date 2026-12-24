import type { Mark, Point, Study } from './definition'
import {
  clampPoint,
  closedSpline,
  compoundFill,
  cubicSpline,
  dotMark,
  polyFill,
  smoothstep,
  stipplePolygon,
  strokeLine,
  variableRibbon,
} from './engraving'

const { PI, cos, sin, exp, abs, min, max } = Math
const tau = 2 * PI

const sym = (pts: Point[], cx = 160): Point[] => [
  ...pts,
  ...pts
    .slice(1, -1)
    .reverse()
    .map(([x, y]): Point => [2 * cx - x, y]),
]

const mirror = ([x, y]: Point, side: -1 | 1, cx = 160): Point => [cx + side * (x - cx), y]

function faunaStudy(
  id: string,
  title: string,
  category: Study['category'],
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
    provenance: 'illustrative',
    description,
    basis: `${basis} Illustrative natural-history engraving, not to scale.`,
    tags: ['fauna', ...tags],
    aliases,
    parameters: [{ key: 'detail', label, min: minV, max: maxV, step: 1, initial }],
    model: ({ detail }) => ({ marks: draw(detail) }),
  }
}

// 1. Giant Manta Ray (Biology -> paired with 3D counterpart!)
function mantaRay(n: number): Mark[] {
  const marks: Mark[] = []
  const body = sym([
    [160, 42], [148, 30], [143, 44], [146, 58], [130, 68], [86, 86], [30, 108], [38, 122],
    [82, 134], [128, 146], [142, 162], [154, 158], [160, 168],
  ])
  marks.push(closedSpline(body, 'ink', { paint: 'fill', tone: 'wash' }))
  // Dorsal shoulder chevrons
  for (const s of [-1, 1] as const) {
    const patch = [[160 + s * 10, 62], [160 + s * 42, 74], [160 + s * 64, 96], [160 + s * 26, 94]] as Point[]
    marks.push(closedSpline(patch, 'accent', { paint: 'fill', tone: 'shade' }))
    // Pectoral wing fin-ray contour lines
    for (let i = 0; i < n; i++) {
      const f = (i + 1) / (n + 1)
      marks.push(
        cubicSpline(
          [
            [160 + s * (16 + 10 * f), 70 + 70 * f],
            [160 + s * (64 + 28 * sin(f * PI)), 88 + 46 * f],
            [160 + s * (118 - 44 * abs(f - 0.35)), 108 + 26 * f],
          ],
          'ink',
          { stroke: 'hairline' },
        ),
      )
    }
    // Ventral gill slit indicators & cephalic eye
    for (let g = 0; g < 5; g++) {
      marks.push(strokeLine([[160 + s * 14, 82 + g * 8], [160 + s * 25, 84 + g * 8]], 'accent', { stroke: 'fine' }))
    }
    marks.push(dotMark([160 + s * 19, 54], 2.2, 'ink', 'deep'))
  }
  // Long whip tail
  marks.push(
    ...variableRibbon((t) => [160 + 8 * sin(t * PI * 1.4), 162 + 64 * t], (t) => 5.5 * (1 - 0.85 * t), 'ink', { steps: 18 }),
  )
  marks.push(closedSpline(body, 'ink', { paint: 'stroke' }))
  return marks
}

// 2. Scalloped Hammerhead Shark
function hammerhead(n: number): Mark[] {
  const marks: Mark[] = []
  const spine = (t: number): Point => [160 + 22 * sin(t * PI * 1.35) * t, 34 + 186 * t]
  // Cephalofoil hammer head
  const head = sym([
    [160, 26], [140, 29], [116, 26], [96, 34], [94, 46], [114, 52], [140, 50], [150, 58], [160, 60],
  ])
  marks.push(closedSpline(head, 'ink', { paint: 'fill', tone: 'shade' }))
  // Swept pectoral & pelvic fins
  const pectL: Point[] = [[148, 86], [96, 114], [90, 128], [134, 118], [146, 112]]
  const pectR: Point[] = [[172, 86], [224, 112], [230, 126], [186, 116], [174, 110]]
  const pelvL: Point[] = [[156, 146], [134, 162], [152, 162]]
  const pelvR: Point[] = [[174, 144], [194, 158], [174, 160]]
  for (const fin of [pectL, pectR, pelvL, pelvR]) {
    marks.push(closedSpline(fin, 'accent', { paint: 'fill', tone: 'wash' }), closedSpline(fin, 'ink', { paint: 'stroke', stroke: 'fine' }))
  }
  // Hydrodynamic fusiform shark trunk
  marks.push(
    ...variableRibbon(spine, (t) => 28 * sin(PI * (0.14 + 0.86 * t)) ** 0.85 * (1 - 0.65 * t) + 3, 'ink', {
      steps: 30,
      tone: 'wash',
      outline: 'standard',
    }),
  )
  // Asymmetric heterocercal caudal fin
  const tailTip = spine(1)
  const caudal: Point[] = [tailTip, [tailTip[0] - 28, tailTip[1] - 22], [tailTip[0] - 44, tailTip[1] + 6], [tailTip[0] - 12, tailTip[1] - 4], [tailTip[0] + 18, tailTip[1] + 8]]
  marks.push(closedSpline(caudal, 'ink', { paint: 'fill', tone: 'shade' }), closedSpline(caudal, 'ink', { paint: 'stroke', stroke: 'fine' }))
  // Dorsal fin keel & myomere muscle chevrons
  marks.push(cubicSpline([[160, 88], [168, 108], [162, 126]], 'accent', { stroke: 'fine' }))
  for (let i = 0; i < n; i++) {
    const t = 0.22 + (0.62 * i) / max(1, n - 1)
    const p = spine(t)
    const w = 12 * (1 - 0.6 * t)
    marks.push(strokeLine([[p[0] - w, p[1] + 4], p, [p[0] + w, p[1] + 4]], 'ink', { stroke: 'hairline' }))
  }
  // Eyes at lateral tips of cephalofoil + 5 gill slits
  marks.push(dotMark([96, 39], 2.5, 'accent', 'deep'), dotMark([224, 39], 2.5, 'accent', 'deep'))
  for (let g = 0; g < 5; g++) {
    marks.push(
      strokeLine([[143, 66 + g * 4.5], [148, 67 + g * 4.5]], 'accent', { stroke: 'hairline' }),
      strokeLine([[177, 66 + g * 4.5], [172, 67 + g * 4.5]], 'accent', { stroke: 'hairline' }),
    )
  }
  marks.push(closedSpline(head, 'ink', { paint: 'stroke' }))
  return marks
}

// 3. Chondrichthyan Shark Jaw
function sharkJaw(rows: number): Mark[] {
  const marks: Mark[] = []
  const arch = (t: number, r: number, yOff: number): Point => {
    const a = -PI * 0.88 + t * PI * 0.76
    return [160 + r * 1.15 * cos(a), yOff + r * sin(a)]
  }
  // Upper & lower cartilaginous jaw arches
  const upperOuter = Array.from({ length: 32 }, (_, i) => arch(i / 31, 92, 134))
  const upperInner = Array.from({ length: 32 }, (_, i) => arch(1 - i / 31, 70, 134))
  marks.push(polyFill([...upperOuter, ...upperInner], 'ink', 'wash'), strokeLine([...upperOuter, ...upperInner], 'ink', { closed: true, stroke: 'fine' }))

  const lowerOuter = Array.from({ length: 32 }, (_, i): Point => {
    const a = PI * 0.14 + (i / 31) * PI * 0.72
    return [160 + 96 * cos(a), 116 + 90 * sin(a)]
  })
  const lowerInner = Array.from({ length: 32 }, (_, i): Point => {
    const a = PI * 0.86 - (i / 31) * PI * 0.72
    return [160 + 74 * cos(a), 116 + 70 * sin(a)]
  })
  marks.push(polyFill([...lowerOuter, ...lowerInner], 'ink', 'wash'), strokeLine([...lowerOuter, ...lowerInner], 'ink', { closed: true, stroke: 'fine' }))

  // Concentric replacement rows of serrated triangular teeth!
  const teethPerRow = 15
  for (let row = 0; row < rows; row++) {
    const tone = row === 0 ? 'mist' : row === 1 ? 'wash' : 'shade'
    for (let i = 0; i < teethPerRow; i++) {
      const f = (i + 0.5) / teethPerRow
      const scale = 1 - 0.45 * abs(f - 0.5) * 2
      // Upper tooth pointing downward/inward
      const aU = -PI * 0.84 + f * PI * 0.68
      const rU = 72 + row * 7
      const baseU: Point = [160 + rU * 1.12 * cos(aU), 134 + rU * sin(aU)]
      const tipU: Point = [160 + (rU - 14 * scale) * 1.12 * cos(aU), 134 + (rU - 14 * scale) * sin(aU)]
      const txU = -sin(aU) * 5.2 * scale
      const tyU = cos(aU) * 5.2 * scale
      const toothU: Point[] = [[baseU[0] - txU, baseU[1] - tyU], tipU, [baseU[0] + txU, baseU[1] + tyU]]
      marks.push(polyFill(toothU, row === 0 ? 'accent' : 'ink', tone), strokeLine(toothU, 'ink', { closed: true, stroke: row === 0 ? 'fine' : 'hairline' }))

      // Lower tooth pointing upward/inward
      const aL = PI * 0.16 + f * PI * 0.68
      const rL = 75 + row * 7
      const baseL: Point = [160 + rL * cos(aL), 116 + rL * 0.94 * sin(aL)]
      const tipL: Point = [160 + (rL - 12 * scale) * cos(aL), 116 + (rL - 12 * scale) * 0.94 * sin(aL)]
      const txL = -sin(aL) * 4.4 * scale
      const tyL = cos(aL) * 4.4 * scale
      const toothL: Point[] = [[baseL[0] - txL, baseL[1] - tyL], tipL, [baseL[0] + txL, baseL[1] + tyL]]
      marks.push(polyFill(toothL, 'ink', tone), strokeLine(toothL, 'ink', { closed: true, stroke: row === 0 ? 'fine' : 'hairline' }))
    }
  }
  return marks
}

// 4. Pacific Octopus (Biology -> paired with 3D counterpart!)
function octopus(suckers: number): Mark[] {
  const marks: Mark[] = []
  // Bulbous muscular mantle tilted gracefully upward
  const mantle: Point[] = [[160, 22], [188, 28], [202, 54], [192, 82], [174, 98], [146, 98], [130, 82], [126, 52], [138, 28]]
  marks.push(closedSpline(mantle, 'accent', { paint: 'fill', tone: 'wash' }))
  marks.push(
    ...stipplePolygon(mantle, {
      samples: 180, maxDots: 64, minRadius: 0.4, maxRadius: 0.95, role: 'ink', tone: 'deep',
      density: ([x, y]) => smoothstep(140, 200, x) * 0.65 + smoothstep(55, 96, y) * 0.4,
    }),
  )
  // 8 sweeping curvilinear tentacles with graduated suckers
  const armSpecs = [
    { dir: -1, spread: 108, curl: 1.8, drop: 78, phase: 0.2 },
    { dir: -1, spread: 86, curl: 2.2, drop: 104, phase: 0.9 },
    { dir: -1, spread: 54, curl: 2.5, drop: 118, phase: 1.5 },
    { dir: -1, spread: 20, curl: 2.1, drop: 116, phase: 2.1 },
    { dir: 1, spread: 22, curl: 2.0, drop: 118, phase: 0.4 },
    { dir: 1, spread: 58, curl: 2.4, drop: 116, phase: 1.2 },
    { dir: 1, spread: 88, curl: 2.1, drop: 102, phase: 1.9 },
    { dir: 1, spread: 110, curl: 1.7, drop: 76, phase: 2.6 },
  ]
  for (const arm of armSpecs) {
    const curve = (t: number): Point => clampPoint([
      160 + arm.dir * (10 + arm.spread * t ** 0.85 + 14 * sin(t * PI * arm.curl + arm.phase) * t),
      98 + arm.drop * t - 18 * sin(t * PI * 1.4) * t * t,
    ])
    marks.push(
      ...variableRibbon(curve, (t) => 11.5 * (1 - t) ** 0.78 + 1.1, 'ink', {
        steps: 22,
        tone: 'shade',
        outline: 'fine',
      }),
    )
    for (let k = 1; k <= suckers; k++) {
      const t = 0.16 + (0.72 * k) / suckers
      const p = curve(t)
      marks.push(dotMark(p, 1.8 * (1 - 0.65 * t), 'accent', 'deep'))
    }
  }
  // Head bridge & horizontal slit cephalopod eyes
  marks.push(closedSpline(mantle, 'ink', { paint: 'stroke' }))
  for (const s of [-1, 1] as const) {
    marks.push(
      dotMark([160 + s * 16, 96], 5.5, 'ink', 'wash'),
      { kind: 'circle', center: [160 + s * 16, 96], radius: 5.5, role: 'ink', stroke: 'fine' },
      strokeLine([[160 + s * 13, 96], [160 + s * 19, 96]], 'accent', { emphasis: true }),
    )
  }
  return marks
}

// 5. Horseshoe Crab (Limulus)
function horseshoeCrab(n: number): Mark[] {
  const marks: Mark[] = []
  const prosoma = sym([[160, 24], [122, 28], [88, 50], [74, 86], [84, 122], [104, 114], [122, 102], [160, 98]])
  const opistho = sym([[160, 98], [122, 102], [114, 128], [124, 152], [142, 162], [160, 158]])
  marks.push(closedSpline(prosoma, 'ink', { paint: 'fill', tone: 'wash' }))
  marks.push(closedSpline(opistho, 'accent', { paint: 'fill', tone: 'shade' }))
  // Ophthalmic & cardiac ridges
  for (const s of [-1, 1] as const) {
    marks.push(cubicSpline([[160 + s * 32, 46], [160 + s * 42, 74], [160 + s * 34, 102]], 'ink', { stroke: 'fine' }))
    marks.push(dotMark([160 + s * 40, 72], 2.5, 'accent', 'deep'))
    // 6 movable marginal opisthosomal spines
    for (let k = 0; k < n; k++) {
      const y = 112 + k * 7.5
      const x = 160 + s * (42 - k * 3.5)
      marks.push(strokeLine([[x, y], [x + s * 11, y + 4]], 'ink', { stroke: 'fine' }))
    }
  }
  // Long stylized dorsal telson spike
  marks.push(...variableRibbon((t) => [160, 158 + 66 * t], (t) => 7 * (1 - 0.85 * t), 'ink', { steps: 14, tone: 'deep' }))
  marks.push(strokeLine([[160, 38], [160, 156]], 'ink', { stroke: 'fine' }))
  marks.push(closedSpline(prosoma, 'ink', { paint: 'stroke' }), closedSpline(opistho, 'ink', { paint: 'stroke', stroke: 'fine' }))
  return marks
}

// 6. Stag Beetle (Lucanus cervus)
function stagBeetle(n: number): Mark[] {
  const marks: Mark[] = []
  // Iconic branched antler mandibles!
  for (const s of [-1, 1] as const) {
    const jaw = (t: number): Point => [160 + s * (16 + 22 * sin(t * PI * 0.92) - 10 * t * t), 72 - 52 * t]
    marks.push(...variableRibbon(jaw, (t) => 6.2 * (1 - 0.55 * t), 'accent', { steps: 16, tone: 'deep', outline: 'fine' }))
    // Inner antler tines
    for (let k = 0; k < n; k++) {
      const p = jaw(0.32 + (0.55 * k) / max(1, n - 1))
      marks.push(polyFill([p, [p[0] - s * (7 + k), p[1] - 3], [p[0], p[1] - 4.5]], 'accent', 'deep'))
    }
    // Elbowed antennae & legs
    marks.push(cubicSpline([[160 + s * 16, 74], [160 + s * 38, 66], [160 + s * 46, 52]], 'ink', { stroke: 'hairline' }))
    for (const [y0, y1, xOut] of [[96, 78, 92], [134, 146, 72], [164, 206, 82]] as [number, number, number][]) {
      marks.push(cubicSpline([[160 + s * 32, y0], [160 + s * (160 - xOut), (y0 + y1) * 0.5], [160 + s * (160 - xOut + 14), y1]], 'ink', { stroke: 'fine' }))
    }
  }
  const head = sym([[160, 66], [136, 68], [132, 84], [142, 92], [160, 92]])
  const pronotum = sym([[160, 90], [126, 94], [122, 114], [132, 126], [160, 124]])
  const elytra = sym([[160, 124], [126, 128], [120, 162], [130, 198], [148, 214], [160, 218]])
  marks.push(
    closedSpline(head, 'ink', { paint: 'fill', tone: 'shade' }),
    closedSpline(pronotum, 'ink', { paint: 'fill', tone: 'wash' }),
    closedSpline(elytra, 'accent', { paint: 'fill', tone: 'wash' }),
    closedSpline(head, 'ink', { paint: 'stroke', stroke: 'fine' }),
    closedSpline(pronotum, 'ink', { paint: 'stroke' }),
    closedSpline(elytra, 'ink', { paint: 'stroke' }),
    strokeLine([[160, 124], [160, 218]], 'ink', { stroke: 'fine' }),
  )
  return marks
}

// 7. Giant Atlas Moth (with true even-odd transparent fenestrae!)
function atlasMoth(n: number): Mark[] {
  const marks: Mark[] = []
  for (const s of [-1, 1] as const) {
    const fw: Point[] = [[160 + s * 8, 92], [160 + s * 68, 42], [160 + s * 134, 34], [160 + s * 124, 72], [160 + s * 100, 116], [160 + s * 10, 124]]
    const hw: Point[] = [[160 + s * 9, 124], [160 + s * 94, 126], [160 + s * 78, 178], [160 + s * 36, 198], [160 + s * 9, 168]]
    // Translucent triangular window cutout (fenestra) in each wing!
    const winF: Point[] = [[160 + s * 56, 78], [160 + s * 74, 72], [160 + s * 66, 94]]
    const winH: Point[] = [[160 + s * 42, 142], [160 + s * 56, 146], [160 + s * 46, 160]]
    marks.push(compoundFill([fw, winF], 'accent', { tone: 'wash', smooth: true }), compoundFill([hw, winH], 'ink', { tone: 'wash', smooth: true }))
    marks.push(closedSpline(fw, 'ink', { paint: 'stroke' }), closedSpline(hw, 'ink', { paint: 'stroke', stroke: 'fine' }))
    marks.push(strokeLine(winF, 'accent', { closed: true, stroke: 'fine' }), strokeLine(winH, 'accent', { closed: true, stroke: 'fine' }))
    // Wing veins & feathery pectinate antennae
    for (let i = 0; i < n; i++) {
      const t = (i + 1) / (n + 1)
      marks.push(cubicSpline([[160 + s * 12, 100 + 18 * t], [160 + s * 64, 62 + 52 * t], [160 + s * (116 - 18 * t), 48 + 64 * t]], 'ink', { stroke: 'hairline' }))
    }
    marks.push(cubicSpline([[160 + s * 5, 82], [160 + s * 16, 60], [160 + s * 30, 50]], 'ink', { stroke: 'fine' }))
  }
  const body = sym([[160, 74], [150, 88], [148, 122], [152, 168], [160, 184]])
  marks.push(closedSpline(body, 'ink', { paint: 'fill', tone: 'deep' }))
  return marks
}

// 8. Dragonfly Venation
function dragonfly(cells: number): Mark[] {
  const marks: Mark[] = []
  for (const s of [-1, 1] as const) {
    // Forewing & hindwing
    const fw: Point[] = [[160 + s * 8, 86], [160 + s * 84, 66], [160 + s * 138, 68], [160 + s * 132, 86], [160 + s * 68, 98], [160 + s * 8, 96]]
    const hw: Point[] = [[160 + s * 8, 98], [160 + s * 126, 96], [160 + s * 116, 118], [160 + s * 58, 126], [160 + s * 8, 112]]
    marks.push(closedSpline(fw, 'accent', { paint: 'fill', tone: 'mist' }), closedSpline(hw, 'accent', { paint: 'fill', tone: 'mist' }))
    // Reticulated cross-veins & pterostigma spot
    for (let i = 1; i <= cells; i++) {
      const t = i / (cells + 1)
      marks.push(
        strokeLine([[160 + s * (12 + 120 * t), 84 - 16 * sin(t * PI)], [160 + s * (12 + 116 * t), 96 - 6 * t]], 'ink', { stroke: 'hairline' }),
        strokeLine([[160 + s * (12 + 106 * t), 98 + 4 * t], [160 + s * (12 + 98 * t), 116 + 6 * sin(t * PI)]], 'ink', { stroke: 'hairline' }),
      )
    }
    marks.push(polyFill([[160 + s * 112, 68], [160 + s * 128, 69], [160 + s * 126, 74], [160 + s * 111, 73]], 'accent', 'deep'))
    marks.push(closedSpline(fw, 'ink', { paint: 'stroke', stroke: 'fine' }), closedSpline(hw, 'ink', { paint: 'stroke', stroke: 'fine' }))
  }
  // Compound eyes, thorax, and 10-segment slender abdomen
  marks.push(dotMark([154, 62], 6.5, 'accent', 'shade'), dotMark([166, 62], 6.5, 'accent', 'shade'))
  marks.push(closedSpline(sym([[160, 70], [148, 84], [150, 110], [160, 116]]), 'ink', { paint: 'fill', tone: 'shade' }))
  for (let seg = 0; seg < 10; seg++) {
    const y0 = 116 + seg * 10.2
    const w = 4.2 - seg * 0.14
    marks.push(polyFill([[160 - w, y0], [160 + w, y0], [160 + w * 0.9, y0 + 9.2], [160 - w * 0.9, y0 + 9.2]], 'ink', seg % 2 ? 'shade' : 'wash'))
    marks.push(strokeLine([[160 - w, y0], [160 + w, y0], [160 + w * 0.9, y0 + 9.2], [160 - w * 0.9, y0 + 9.2]], 'ink', { closed: true, stroke: 'hairline' }))
  }
  return marks
}

// 9. Praying Mantis Raptorial Plate
function prayingMantis(spines: number): Mark[] {
  const marks: Mark[] = []
  // Triangular head & large compound eyes
  const head = sym([[160, 32], [140, 34], [146, 48], [160, 56]])
  marks.push(closedSpline(head, 'accent', { paint: 'fill', tone: 'shade' }), closedSpline(head, 'ink', { paint: 'stroke', stroke: 'fine' }))
  marks.push(dotMark([141, 38], 4.2, 'accent', 'deep'), dotMark([179, 38], 4.2, 'accent', 'deep'))
  // Elongated prothorax & folded wings
  marks.push(...variableRibbon((t) => [160, 54 + 62 * t], (t) => 7 + 7 * exp(-((t - 0.25) ** 2) / 0.04), 'ink', { steps: 16, tone: 'wash', outline: 'fine' }))
  const wings = sym([[160, 112], [144, 126], [138, 174], [148, 212], [160, 220]])
  marks.push(closedSpline(wings, 'accent', { paint: 'fill', tone: 'wash' }), closedSpline(wings, 'ink', { paint: 'stroke', stroke: 'fine' }))
  // Spiked raptorial forelegs + walking legs
  for (const s of [-1, 1] as const) {
    marks.push(cubicSpline([[160 + s * 6, 32], [160 + s * 22, 16], [160 + s * 44, 14]], 'ink', { stroke: 'hairline' }))
    const femur: Point[] = [[160 + s * 7, 68], [160 + s * 46, 54], [160 + s * 62, 86]]
    const tibia: Point[] = [[160 + s * 62, 86], [160 + s * 36, 98]]
    marks.push(cubicSpline(femur, 'ink'), strokeLine(tibia, 'accent', { stroke: 'fine' }))
    for (let k = 0; k < spines; k++) {
      const f = (k + 1) / (spines + 1)
      const x = 160 + s * (46 + 16 * f)
      const y = 54 + 32 * f
      marks.push(strokeLine([[x, y], [x - s * 6, y + 4]], 'accent', { stroke: 'hairline' }))
    }
    marks.push(
      cubicSpline([[160 + s * 10, 118], [160 + s * 64, 128], [160 + s * 98, 162]], 'ink', { stroke: 'fine' }),
      cubicSpline([[160 + s * 12, 132], [160 + s * 66, 164], [160 + s * 88, 212]], 'ink', { stroke: 'fine' }),
    )
  }
  return marks
}

// 10. Barn Owl Facial Disc
function barnOwl(rings: number): Mark[] {
  const marks: Mark[] = []
  const disc = sym([[160, 44], [124, 34], [86, 56], [76, 102], [92, 152], [126, 188], [160, 206]])
  marks.push(closedSpline(disc, 'ink', { paint: 'fill', tone: 'mist' }))
  // Concentric acoustic feather ruff
  for (let r = 1; r <= rings; r++) {
    const k = 1 - r * 0.08
    const scaled = disc.map(([x, y]): Point => [160 + (x - 160) * k, 118 + (y - 118) * k])
    marks.push(closedSpline(scaled, 'ink', { paint: 'stroke', stroke: 'hairline' }))
  }
  // Radial facial feather barbs
  for (let i = 0; i < 32; i++) {
    const a = (tau * i) / 32
    marks.push(strokeLine([[160 + 28 * cos(a), 112 + 24 * sin(a)], [160 + 62 * cos(a), 112 + 64 * sin(a)]], 'ink', { stroke: 'hairline' }))
  }
  // Piercing dark orbital eyes + hooked beak
  for (const s of [-1, 1] as const) {
    marks.push(
      dotMark([160 + s * 32, 102], 12, 'ink', 'deep'),
      dotMark([160 + s * 32, 102], 5, 'accent'),
      { kind: 'circle', center: [160 + s * 32, 102], radius: 14, role: 'ink', stroke: 'fine' },
    )
  }
  const beak: Point[] = [[160, 114], [152, 134], [160, 156], [168, 134]]
  marks.push(closedSpline(beak, 'accent', { paint: 'fill', tone: 'shade' }), closedSpline(beak, 'ink', { paint: 'stroke', stroke: 'fine' }))
  marks.push(closedSpline(disc, 'ink', { paint: 'stroke' }))
  return marks
}

// 11. Corvid (Raven) Lateral Skull
function ravenSkull(n: number): Mark[] {
  const marks: Mark[] = []
  const cranium: Point[] = [
    [62, 106], [88, 62], [134, 58], [164, 78], [218, 92], [286, 128], [250, 130], [186, 128],
    [152, 136], [128, 154], [90, 152], [68, 134],
  ]
  const orbit: Point[] = [[116, 86], [142, 82], [152, 104], [136, 124], [112, 118], [108, 98]]
  const naris: Point[] = [[176, 98], [214, 104], [212, 116], [174, 114]]
  marks.push(compoundFill([cranium, orbit, naris], 'ink', { tone: 'wash', smooth: true }))
  // Lower mandible
  const mandible: Point[] = [[124, 152], [168, 144], [268, 136], [248, 146], [166, 156], [124, 164]]
  marks.push(closedSpline(mandible, 'ink', { paint: 'fill', tone: 'shade' }), closedSpline(mandible, 'ink', { paint: 'stroke', stroke: 'fine' }))
  // Sclerotic eye ring plates inside orbit
  for (let i = 0; i < n; i++) {
    const a = (tau * i) / n
    marks.push(strokeLine([[130 + 10 * cos(a), 103 + 10 * sin(a)], [130 + 16 * cos(a), 103 + 16 * sin(a)]], 'accent', { stroke: 'hairline' }))
  }
  marks.push(
    closedSpline(cranium, 'ink', { paint: 'stroke' }),
    closedSpline(orbit, 'ink', { paint: 'stroke', stroke: 'fine' }),
    closedSpline(naris, 'ink', { paint: 'stroke', stroke: 'fine' }),
  )
  return marks
}

// 12. King Cobra Hood & Scales
function cobraHood(rows: number): Mark[] {
  const marks: Mark[] = []
  const hood = sym([[160, 26], [140, 32], [134, 48], [112, 72], [94, 114], [106, 156], [134, 184], [144, 218], [160, 222]])
  marks.push(closedSpline(hood, 'ink', { paint: 'fill', tone: 'wash' }))
  // Iconic dorsal Naja binocellate spectacle hood marking (twin ringed ocelli + angular V-bridge)
  for (const s of [-1, 1] as const) {
    const oc: Point = [160 + s * 24, 102]
    marks.push(
      { kind: 'circle', center: oc, radius: 13, role: 'accent', paint: 'fill', tone: 'wash' },
      { kind: 'circle', center: oc, radius: 13, role: 'accent', stroke: 'fine' },
      { kind: 'circle', center: oc, radius: 6.5, role: 'ink', paint: 'fill', tone: 'deep' },
    )
  }
  marks.push(
    cubicSpline([[136, 114], [148, 128], [160, 118], [172, 128], [184, 114]], 'accent', { stroke: 'fine' }),
    cubicSpline([[122, 86], [160, 72], [198, 86]], 'accent', { stroke: 'hairline' }),
  )
  // Imbricated diamond dorsal scales
  for (let r = 0; r < rows; r++) {
    const y = 62 + (142 * r) / rows
    const span = 18 + 38 * sin(((y - 40) / 160) * PI)
    for (let x = 160 - span; x <= 160 + span; x += 12) {
      const xo = x + (r % 2 ? 6 : 0)
      if (abs(xo - 160) < span) {
        marks.push(strokeLine([[xo - 5, y], [xo, y + 6], [xo + 5, y]], 'ink', { stroke: 'hairline' }))
      }
    }
  }
  // Forked tongue & head shields
  marks.push(strokeLine([[160, 26], [160, 14]], 'accent', { stroke: 'fine' }), strokeLine([[155, 10], [160, 15], [165, 10]], 'accent', { stroke: 'hairline' }))
  marks.push(closedSpline(hood, 'ink', { paint: 'stroke' }))
  return marks
}

// 13. Hippocampus Seahorse Armor
function seahorse(rings: number): Mark[] {
  const marks: Mark[] = []
  // Iconic S-curve dorsal spine into logarithmic prehensile tail spiral
  const spine = (t: number): Point => {
    if (t < 0.65) {
      const u = t / 0.65
      return [154 - 24 * sin(u * PI * 1.15) + 18 * u, 36 + 126 * u]
    }
    const u = (t - 0.65) / 0.35
    const a = u * 1.35 * tau
    const r = 28 * (1 - 0.72 * u)
    return [144 + r * cos(a), 184 + r * sin(a)]
  }
  // Head & tubular snout
  const snout: Point[] = [[154, 36], [176, 30], [186, 44], [218, 52], [216, 60], [182, 58], [166, 68], [148, 58]]
  marks.push(closedSpline(snout, 'ink', { paint: 'fill', tone: 'shade' }), closedSpline(snout, 'ink', { paint: 'stroke', stroke: 'fine' }))
  marks.push(dotMark([176, 48], 3.4, 'accent', 'deep'))
  // Trunk & coiled armored tail
  marks.push(
    ...variableRibbon(spine, (t) => (t < 0.58 ? 28 * sin((t / 0.58) * PI) + 9 : 11 * (1 - (t - 0.58) / 0.42) + 2), 'ink', {
      steps: 44,
      tone: 'wash',
      outline: 'standard',
    }),
  )
  // Bony dermal armor rings
  for (let i = 1; i <= rings; i++) {
    const t = 0.08 + (0.86 * i) / (rings + 1)
    const p = spine(t)
    const w = t < 0.58 ? 13 * sin((t / 0.58) * PI) + 4 : 5 * (1 - (t - 0.58) / 0.42)
    marks.push(strokeLine([[p[0] - w, p[1]], [p[0] + w, p[1]]], 'accent', { stroke: 'hairline' }))
  }
  // Delicate dorsal fin fan
  marks.push(
    polyFill([[134, 102], [112, 98], [110, 124], [134, 122]], 'accent', 'wash'),
    strokeLine([[134, 102], [112, 98], [110, 124], [134, 122]], 'ink', { closed: true, stroke: 'hairline' }),
  )
  return marks
}

// 14. Devonian Trilobite Fossil
function trilobite(segments: number): Mark[] {
  const marks: Mark[] = []
  // Cephalon (head shield with genal spines)
  const cephalon = sym([[160, 26], [122, 34], [96, 62], [90, 96], [100, 124], [108, 94], [132, 86], [160, 84]])
  marks.push(closedSpline(cephalon, 'ink', { paint: 'fill', tone: 'shade' }), closedSpline(cephalon, 'ink', { paint: 'stroke' }))
  // Glabella & crescent schizochroal compound eyes
  marks.push(closedSpline(sym([[160, 34], [144, 42], [148, 82], [160, 84]]), 'accent', { paint: 'fill', tone: 'wash' }))
  for (const s of [-1, 1] as const) {
    marks.push(cubicSpline([[160 + s * 22, 54], [160 + s * 30, 66], [160 + s * 24, 78]], 'accent', { emphasis: true }))
  }
  // Articulated trilobed thoracic segments (axial + paired pleural lobes)
  for (let i = 0; i < segments; i++) {
    const y = 88 + (94 * i) / segments
    const w = 58 * (1 - 0.36 * (i / segments) ** 1.3)
    const seg = sym([[160, y], [160 - 16, y + 1], [160 - w, y + 4], [160 - w - 8, y + 12], [160 - w + 4, y + 8], [160 - 16, y + 7], [160, y + 7]])
    marks.push(polyFill(seg, 'ink', i % 2 ? 'wash' : 'mist'), strokeLine(seg, 'ink', { closed: true, stroke: 'fine' }))
  }
  // Pygidium tail shield
  const pyg = sym([[160, 182], [126, 186], [132, 208], [146, 218], [160, 220]])
  marks.push(closedSpline(pyg, 'ink', { paint: 'fill', tone: 'shade' }), closedSpline(pyg, 'ink', { paint: 'stroke', stroke: 'fine' }))
  return marks
}

// 15. Ammonite Complex Suture Fossil
function ammonite(ribs: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 122
  const spiral = (th: number): Point => {
    const r = 6.5 * exp(0.165 * th)
    return clampPoint([cx + r * cos(th), cy + r * sin(th)])
  }
  const outer = Array.from({ length: 140 }, (_, i) => spiral((2.6 * tau * i) / 139))
  const rimRing = Array.from({ length: 64 }, (_, i) => spiral(1.6 * tau + (tau * i) / 64))
  marks.push(closedSpline(rimRing, 'ink', { paint: 'fill', tone: 'wash' }))
  // Fluted ammonitic ribs & crenulated suture lines
  for (let i = 0; i < ribs; i++) {
    const th = 0.8 * tau + (1.8 * tau * i) / ribs
    const p0 = spiral(th - tau)
    const p1 = spiral(th)
    const mid: Point = [(p0[0] + p1[0]) * 0.5 + 4 * cos(th + 1.4), (p0[1] + p1[1]) * 0.5 + 4 * sin(th + 1.4)]
    marks.push(cubicSpline([p0, clampPoint(mid), p1], i % 4 === 0 ? 'accent' : 'ink', { stroke: i % 4 === 0 ? 'fine' : 'hairline' }))
  }
  marks.push(strokeLine(outer, 'ink'))
  return marks
}

// 16. Chiroptera Bat Wing Osteology (Biology -> paired with 3D counterpart!)
function batWing(detail: number): Mark[] {
  const marks: Mark[] = []
  const shoulder: Point = [46, 134]
  const elbow: Point = [84, 152]
  const wrist: Point = [132, 68]
  const foot: Point = [64, 206]
  // Elongated metacarpals & phalanges (Digits II–V)
  const tips: Point[] = [
    [264, 48], // Digit II
    [296, 86], // Digit III (longest)
    [254, 156], // Digit IV
    [164, 194], // Digit V
  ]
  const joints: Point[] = [
    [214, 52],
    [226, 76],
    [206, 118],
    [154, 136],
  ]
  // Scalloped patagium wing membrane
  const membrane: Point[] = [
    shoulder, wrist, tips[0], tips[1],
    [266, 120], tips[2],
    [204, 166], tips[3],
    [114, 186], foot, [54, 168],
  ]
  marks.push(closedSpline(membrane, 'accent', { paint: 'fill', tone: 'wash' }))
  // Elastic membrane tension creases
  for (let i = 0; i < detail; i++) {
    const f = (i + 1) / (detail + 1)
    marks.push(
      strokeLine([[wrist[0] + (tips[3][0] - wrist[0]) * f, wrist[1] + (tips[3][1] - wrist[1]) * f], [foot[0] + (tips[3][0] - foot[0]) * f, foot[1] - 12 * f]], 'ink', { stroke: 'hairline' }),
    )
  }
  // Humerus, radius & thumb claw
  marks.push(
    ...variableRibbon((t) => [shoulder[0] + (elbow[0] - shoulder[0]) * t, shoulder[1] + (elbow[1] - shoulder[1]) * t], () => 6.2, 'ink', { steps: 8, tone: 'deep' }),
    ...variableRibbon((t) => [elbow[0] + (wrist[0] - elbow[0]) * t, elbow[1] + (wrist[1] - elbow[1]) * t], () => 4.8, 'ink', { steps: 10, tone: 'deep' }),
    strokeLine([wrist, [126, 46], [134, 40]], 'accent', { stroke: 'fine' }), // Thumb claw
  )
  // Articulated finger rays with knuckle condyles
  for (let i = 0; i < 4; i++) {
    marks.push(
      strokeLine([wrist, joints[i], tips[i]], 'ink', { stroke: i === 1 ? undefined : 'fine' }),
      dotMark(joints[i], 2.2, 'accent', 'deep'),
    )
  }
  marks.push(dotMark(shoulder, 4, 'ink', 'deep'), dotMark(elbow, 3.2, 'ink', 'deep'), dotMark(wrist, 3.6, 'accent', 'deep'))
  marks.push(closedSpline(membrane, 'ink', { paint: 'stroke', stroke: 'fine' }))
  return marks
}

// 17. Human Hand Osteology (27 Bones!)
function handOsteology(shading: number): Mark[] {
  const marks: Mark[] = []
  // Distal radius & ulna + 8 carpal bones
  marks.push(
    polyFill([[134, 224], [156, 224], [154, 192], [130, 194]], 'ink', 'wash'),
    polyFill([[162, 224], [180, 224], [178, 194], [162, 194]], 'ink', 'wash'),
    strokeLine([[134, 224], [156, 224], [154, 192], [130, 194]], 'ink', { closed: true, stroke: 'fine' }),
    strokeLine([[162, 224], [180, 224], [178, 194], [162, 194]], 'ink', { closed: true, stroke: 'fine' }),
  )
  for (const [cx, cy, r] of [
    [136, 184, 6], [148, 182, 6], [162, 182, 6], [174, 185, 5.5],
    [134, 171, 5.5], [147, 169, 6], [161, 169, 6.5], [175, 172, 6],
  ] as [number, number, number][]) {
    marks.push(dotMark([cx, cy], r, 'accent', 'wash'), { kind: 'circle', center: [cx, cy], radius: r, role: 'ink', stroke: 'hairline' })
  }
  // 5 articulated rays: Metacarpal -> Proximal -> Middle -> Distal phalanx
  const rays: Point[][] = [
    [[128, 174], [104, 146], [88, 118], [78, 96]], // Thumb (3 bones)
    [[140, 166], [132, 116], [128, 80], [126, 54], [124, 34]], // Index
    [[154, 164], [154, 110], [154, 70], [154, 42], [154, 22]], // Middle
    [[168, 166], [176, 114], [180, 76], [183, 50], [185, 32]], // Ring
    [[180, 170], [196, 126], [206, 94], [212, 72], [216, 56]], // Pinky
  ]
  for (const ray of rays) {
    for (let j = 0; j + 1 < ray.length; j++) {
      const a = ray[j]
      const b = ray[j + 1]
      const w = 7.4 - j * 1.35
      // Concave bone shaft with flared epiphyseal condyles at each end!
      marks.push(
        ...variableRibbon(
          (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t],
          (t) => w * (0.62 + 0.52 * (2 * t - 1) ** 2),
          'ink',
          { steps: 8, tone: j === 0 ? 'wash' : 'mist', outline: 'fine' },
        ),
      )
      if (shading >= 5 && j < 2) {
        marks.push(strokeLine([[a[0] + (b[0] - a[0]) * 0.2, a[1] + (b[1] - a[1]) * 0.2], [a[0] + (b[0] - a[0]) * 0.8, a[1] + (b[1] - a[1]) * 0.8]], 'accent', { stroke: 'hairline' }))
      }
    }
  }
  return marks
}

// 18. Thoracic Vertebra (Superior Plate)
function thoracicVertebra(n: number): Mark[] {
  const marks: Mark[] = []
  const outer = sym([
    [160, 44], [130, 48], [116, 68], [120, 96], [128, 112], [74, 116], [62, 132], [76, 144],
    [126, 138], [148, 156], [154, 214], [160, 222],
  ])
  // True even-odd vertebral foramen (spinal canal)!
  const canal = sym([[160, 102], [142, 108], [140, 128], [150, 142], [160, 146]])
  marks.push(compoundFill([outer, canal], 'ink', { tone: 'wash', smooth: true }))
  // Concentric cancellous trabeculae on the vertebral body
  for (let i = 1; i <= n; i++) {
    const k = i / (n + 1)
    marks.push(closedSpline(sym([[160, 50 + 20 * k], [134 + 14 * k, 56 + 16 * k], [126 + 18 * k, 78], [136 + 12 * k, 96 - 8 * k], [160, 98 - 10 * k]]), 'accent', { paint: 'stroke', stroke: 'hairline' }))
  }
  marks.push(closedSpline(outer, 'ink', { paint: 'stroke' }), closedSpline(canal, 'ink', { paint: 'stroke', stroke: 'fine' }))
  return marks
}

// 19. Anterior Thoracic Cage (Ribcage & Sternum)
function thoracicCage(pairs: number): Mark[] {
  const marks: Mark[] = []
  // Manubrium, gladiolus & xiphoid process of sternum
  const sternum = sym([[160, 44], [144, 42], [140, 58], [149, 68], [148, 142], [155, 154], [160, 164]])
  marks.push(closedSpline(sternum, 'accent', { paint: 'fill', tone: 'shade' }), closedSpline(sternum, 'ink', { paint: 'stroke', stroke: 'fine' }))
  // Clavicles & paired curved costal arches
  for (const s of [-1, 1] as const) {
    marks.push(cubicSpline([[160 + s * 14, 44], [160 + s * 46, 32], [160 + s * 90, 44]], 'ink'))
    for (let i = 0; i < pairs; i++) {
      const f = i / (pairs - 1)
      const yBack = 46 + f * 150
      const w = 52 + 44 * sin(f * PI * 0.85)
      const yFront = 52 + f * 124
      const floating = i >= pairs - 2
      const rib = (t: number): Point => {
        if (floating) return [160 + s * (16 + w * 0.72 * t), yBack + 14 * sin(t * PI * 0.7)]
        const a = -PI * 0.5 + t * PI
        return [160 + s * (14 + w * cos(a) ** 0.7), yBack + (yFront - yBack) * t + 10 * sin(t * PI)]
      }
      marks.push(
        ...variableRibbon(rib, () => 4.2 - 0.8 * f, 'ink', {
          steps: 14,
          tone: i % 2 ? 'wash' : 'mist',
          outline: 'fine',
        }),
      )
    }
  }
  return marks
}

// 20. Human Cerebral Cortex Lateral Plate (Anatomy -> paired with 3D counterpart!)
function humanBrain(detail: number): Mark[] {
  const marks: Mark[] = []
  // Anatomically proportioned lateral cerebral hemisphere (frontal left -> occipital right)
  const cortex: Point[] = [
    [52, 126], [56, 86], [84, 48], [134, 30], [192, 32], [242, 54], [268, 92], [264, 134],
    [232, 152], [186, 154], [148, 162], [110, 160], [74, 148],
  ]
  const cerebellum: Point[] = [[178, 152], [224, 150], [250, 166], [242, 194], [204, 200], [174, 184]]
  const brainstem: Point[] = [[142, 154], [176, 156], [184, 184], [172, 222], [150, 222], [148, 188], [138, 174]]

  marks.push(
    closedSpline(brainstem, 'ink', { paint: 'fill', tone: 'shade' }),
    closedSpline(cerebellum, 'accent', { paint: 'fill', tone: 'shade' }),
    closedSpline(cortex, 'accent', { paint: 'fill', tone: 'wash' }),
  )
  // Cerebellar horizontal folia (characteristic fine parallel ridges!)
  for (let i = 0; i < 8; i++) {
    const y = 158 + i * 5
    marks.push(cubicSpline([[180 + i * 2, y], [212, y - 2], [244 - i * 2, y + 2]], 'ink', { stroke: 'hairline' }))
  }
  // Major anatomical fissures: Lateral (Sylvian) sulcus + Central (Rolando) sulcus + Parieto-occipital sulcus
  marks.push(
    cubicSpline([[90, 146], [130, 126], [174, 112], [208, 100]], 'accent', { stroke: undefined }), // Sylvian fissure
    cubicSpline([[164, 32], [156, 62], [148, 92], [142, 118]], 'accent', { stroke: undefined }), // Central sulcus
    cubicSpline([[226, 48], [216, 74], [228, 96]], 'accent', { stroke: 'fine' }), // Parieto-occipital
  )
  // Dense, realistic meandering cortical gyri & sulci across all 4 lobes
  const sulci: Point[][] = [
    [[64, 102], [86, 84], [114, 90], [104, 112], [128, 108]], // Middle frontal gyrus
    [[82, 66], [110, 52], [136, 62], [124, 78], [144, 80]], // Superior frontal gyrus
    [[60, 124], [84, 116], [104, 128], [86, 140]], // Inferior frontal (Broca)
    [[146, 36], [138, 66], [132, 96], [126, 116]], // Precentral gyrus border
    [[182, 36], [172, 66], [164, 96], [158, 112]], // Postcentral gyrus border
    [[188, 50], [214, 58], [196, 80], [218, 88], [198, 102]], // Superior parietal lobule
    [[232, 66], [254, 82], [238, 104], [256, 120], [236, 136]], // Occipital visual cortex
    [[116, 148], [152, 134], [188, 130], [224, 118]], // Superior temporal sulcus
    [[132, 156], [168, 144], [206, 142], [238, 134]], // Inferior temporal sulcus
    [[172, 88], [190, 94], [182, 108], [202, 114]], // Supramarginal gyrus
    [[96, 72], [116, 74], [110, 96]], // Frontal operculum fold
    [[204, 68], [224, 76], [212, 98]], // Angular gyrus fold
  ]
  for (let i = 0; i < min(sulci.length, detail + 5); i++) {
    marks.push(cubicSpline(sulci[i], 'ink', { stroke: i < 6 ? 'fine' : 'hairline' }))
  }
  marks.push(
    ...stipplePolygon(cortex, {
      samples: 180, maxDots: 68, minRadius: 0.36, maxRadius: 0.8, role: 'ink', tone: 'deep',
      density: ([x, y]) => smoothstep(160, 266, x) * 0.55 + smoothstep(110, 160, y) * 0.45,
    }),
  )
  marks.push(
    closedSpline(brainstem, 'ink', { paint: 'stroke', stroke: 'fine' }),
    closedSpline(cerebellum, 'ink', { paint: 'stroke', stroke: 'fine' }),
    closedSpline(cortex, 'ink', { paint: 'stroke' }),
  )
  return marks
}

// 21. Vestibular Labyrinth & Cochlea
function vestibularLabyrinth(turns: number): Mark[] {
  const marks: Mark[] = []
  // Three orthogonal semicircular canals (superior, posterior, lateral)
  const canal = (cx: number, cy: number, rx: number, ry: number, ang: number) => {
    const pts = Array.from({ length: 32 }, (_, i): Point => {
      const a = (tau * i) / 32
      const x = rx * cos(a)
      const y = ry * sin(a)
      return clampPoint([cx + x * cos(ang) - y * sin(ang), cy + x * sin(ang) + y * cos(ang)])
    })
    marks.push(closedSpline(pts, 'ink', { paint: 'stroke' }), closedSpline(pts.map(([x, y]) => [cx + (x - cx) * 0.78, cy + (y - cy) * 0.78]), 'ink', { paint: 'stroke', stroke: 'hairline' }))
  }
  canal(118, 66, 32, 42, -0.25) // Superior canal
  canal(84, 116, 36, 34, 0.45) // Posterior canal
  canal(104, 134, 34, 14, -0.18) // Lateral canal
  // Vestibule utricle/saccule
  marks.push(dotMark([134, 122], 22, 'accent', 'wash'), { kind: 'circle', center: [134, 122], radius: 22, role: 'ink', stroke: 'fine' })
  // 2.5-turn cochlear spiral
  const cochlea = (t: number): Point => {
    const a = t * turns * PI + 0.4
    const r = 6 + 44 * (1 - t)
    return [212 + r * cos(a), 124 + r * 0.9 * sin(a)]
  }
  marks.push(...variableRibbon(cochlea, (t) => 15 * (1 - 0.65 * t) + 3, 'accent', { steps: 54, tone: 'wash', outline: 'fine' }))
  return marks
}

// 22. Human Pelvic Girdle & Sacrum
function pelvicGirdle(n: number): Mark[] {
  const marks: Mark[] = []
  const pelvis = sym([
    [160, 56], [134, 46], [90, 44], [54, 72], [58, 112], [78, 144], [88, 186],
    [116, 204], [148, 186], [160, 182],
  ])
  const pelvicInlet = sym([[160, 108], [132, 112], [122, 138], [136, 162], [160, 168]])
  const obtL: Point[] = [[102, 152], [122, 150], [128, 174], [112, 186], [96, 174]]
  const obtR: Point[] = obtL.map(([x, y]) => [320 - x, y])
  marks.push(compoundFill([pelvis, pelvicInlet, obtL, obtR], 'ink', { tone: 'wash', smooth: true }))
  // Triangular sacrum & paired sacral foramina
  const sacrum = sym([[160, 58], [134, 62], [138, 100], [150, 126], [160, 134]])
  marks.push(closedSpline(sacrum, 'accent', { paint: 'fill', tone: 'shade' }), closedSpline(sacrum, 'ink', { paint: 'stroke', stroke: 'fine' }))
  for (let i = 0; i < n; i++) {
    const y = 72 + i * 11
    marks.push(dotMark([150, y], 2.2, 'ink', 'deep'), dotMark([170, y], 2.2, 'ink', 'deep'))
  }
  marks.push(
    closedSpline(pelvis, 'ink', { paint: 'stroke' }),
    closedSpline(pelvicInlet, 'ink', { paint: 'stroke', stroke: 'fine' }),
    closedSpline(obtL, 'ink', { paint: 'stroke', stroke: 'fine' }),
    closedSpline(obtR, 'ink', { paint: 'stroke', stroke: 'fine' }),
  )
  return marks
}

// 23. Canid (Wolf) Lateral Skull
function wolfSkull(n: number): Mark[] {
  const marks: Mark[] = []
  const cranium: Point[] = [
    [40, 84], [74, 58], [122, 64], [162, 86], [238, 94], [278, 108], [272, 130],
    [194, 138], [148, 134], [108, 148], [62, 140], [46, 114],
  ]
  const orbit: Point[] = [[134, 86], [162, 86], [168, 110], [146, 120], [128, 108]]
  const mandible: Point[] = [[96, 146], [120, 178], [218, 174], [268, 152], [262, 142], [198, 156], [126, 156], [116, 122]]
  marks.push(compoundFill([cranium, orbit], 'ink', { tone: 'wash', smooth: true }))
  marks.push(closedSpline(mandible, 'ink', { paint: 'fill', tone: 'shade' }), closedSpline(mandible, 'ink', { paint: 'stroke', stroke: 'fine' }))
  // Prominent canines & carnassial shear teeth
  marks.push(
    polyFill([[254, 128], [264, 128], [258, 152]], 'accent', 'deep'),
    polyFill([[242, 156], [252, 154], [248, 134]], 'accent', 'shade'),
  )
  for (let i = 0; i < n; i++) {
    const x = 188 + i * 10
    marks.push(polyFill([[x, 136], [x + 8, 135], [x + 4, 146]], 'ink', 'mist'), strokeLine([[x, 136], [x + 8, 135], [x + 4, 146]], 'ink', { closed: true, stroke: 'hairline' }))
  }
  marks.push(closedSpline(cranium, 'ink', { paint: 'stroke' }), closedSpline(orbit, 'ink', { paint: 'stroke', stroke: 'fine' }))
  return marks
}

// 24. Humpback Whale & Fluke Plate
function whalePlate(pleats: number): Mark[] {
  const marks: Mark[] = []
  const body: Point[] = [
    [28, 112], [68, 86], [140, 74], [212, 88], [264, 110], [292, 92], [282, 122], [296, 146],
    [262, 126], [202, 140], [124, 152], [62, 142], [32, 124],
  ]
  const flipper: Point[] = [[104, 136], [134, 142], [174, 198], [156, 206], [112, 158]]
  marks.push(closedSpline(body, 'ink', { paint: 'fill', tone: 'wash' }), closedSpline(flipper, 'accent', { paint: 'fill', tone: 'shade' }))
  // Ventral throat pleats (rorqual grooves)
  for (let i = 0; i < pleats; i++) {
    const y = 122 + i * 3.8
    marks.push(cubicSpline([[38, y], [82, y + 8], [132, y + 6]], 'ink', { stroke: 'hairline' }))
  }
  marks.push(dotMark([82, 114], 2.4, 'accent', 'deep'))
  marks.push(closedSpline(body, 'ink', { paint: 'stroke' }), closedSpline(flipper, 'ink', { paint: 'stroke', stroke: 'fine' }))
  return marks
}

// 25. Emperor Scorpion Plate
function scorpionPlate(segs: number): Mark[] {
  const marks: Mark[] = []
  // Paired chelate pedipalps (pincers)
  for (const s of [-1, 1] as const) {
    marks.push(cubicSpline([[160 + s * 14, 96], [160 + s * 54, 78], [160 + s * 64, 48]], 'ink'))
    const claw: Point[] = [[160 + s * 64, 48], [160 + s * 84, 34], [160 + s * 70, 20], [160 + s * 52, 34], [160 + s * 46, 20], [160 + s * 44, 44]]
    marks.push(closedSpline(claw, 'accent', { paint: 'fill', tone: 'shade' }), closedSpline(claw, 'ink', { paint: 'stroke', stroke: 'fine' }))
    for (let l = 0; l < 4; l++) {
      const y = 104 + l * 14
      marks.push(cubicSpline([[160 + s * 18, y], [160 + s * (58 + l * 4), y + 8], [160 + s * (78 + l * 3), y + 24]], 'ink', { stroke: 'fine' }))
    }
  }
  // Segmented mesosoma body
  for (let i = 0; i < segs; i++) {
    const y = 88 + i * 11
    const w = 18 + 6 * sin((i / segs) * PI)
    const p: Point[] = [[160 - w, y], [160 + w, y], [160 + w * 0.94, y + 10], [160 - w * 0.94, y + 10]]
    marks.push(polyFill(p, 'ink', i % 2 ? 'shade' : 'wash'), strokeLine(p, 'ink', { closed: true, stroke: 'fine' }))
  }
  // Arched metasoma tail curving into venomous telson stinger
  const tail = (t: number): Point => [160 + 28 * sin(t * PI * 1.15), 160 + 52 * t - 26 * t * t]
  marks.push(...variableRibbon(tail, (t) => 11 * (1 - 0.55 * t), 'ink', { steps: 18, tone: 'shade', outline: 'fine' }))
  const tip = tail(1)
  marks.push(dotMark(tip, 5, 'accent', 'deep'), cubicSpline([tip, [tip[0] - 8, tip[1] - 6], [tip[0] - 14, tip[1] + 2]], 'accent', { emphasis: true }))
  return marks
}

void mirror

export const FAUNA_STUDIES: readonly Study[] = [
  faunaStudy('manta-ray-plate', 'Giant manta ray', 'Biology', ['marine', 'fish', 'engraving'], ['manta', 'mobula', 'ray'], 'Sweeping pectoral wings, cephalic lobes, gill arches and whip tail.', 'Symmetric dorsal silhouette with radial fin-ray curves and gill slit markings.', ['Fin rays', 4, 7, 10], mantaRay),
  faunaStudy('hammerhead-shark', 'Scalloped hammerhead', 'Illustration', ['marine', 'shark', 'zoology'], ['sphyrna', 'hammerhead'], 'Dorsal chondrichthyan plate with cephalofoil, swept fins and heterocercal tail.', 'Fusiform spline trunk with myomere chevrons and lateral eye placement.', ['Myomeres', 5, 9, 13], hammerhead),
  faunaStudy('great-white-jaw', 'Chondrichthyan jaw', 'Illustration', ['marine', 'shark', 'osteology'], ['shark teeth', 'shark jaw'], 'Parabolic cartilaginous jaw lined with concentric replacement tooth rows.', 'Nested triangular serrated dentition along upper and lower jaw arches.', ['Tooth rows', 2, 3, 4], sharkJaw),
  faunaStudy('octopus-cephalopod', 'Pacific octopus', 'Biology', ['marine', 'cephalopod', 'engraving'], ['octopus', 'tentacles'], 'Bulbous mantle, slit cephalopod eyes and eight tapered arms with graduated suckers.', 'Eight variable-width sinuous arms with stippled mantle dome.', ['Suckers per arm', 5, 8, 12], octopus),
  faunaStudy('horseshoe-crab', 'Horseshoe crab', 'Illustration', ['marine', 'arthropod', 'fossil'], ['limulus', 'chelicerate'], 'Armored prosoma dome, ophthalmic ridges, marginal spines and elongated telson.', 'Dorsal carapace construction with articulated opisthosoma and spine array.', ['Marginal spines', 4, 6, 8], horseshoeCrab),
  faunaStudy('stag-beetle-mandibles', 'Stag beetle', 'Illustration', ['entomology', 'insect', 'zoology'], ['lucanus', 'beetle'], 'Branched antler mandibles, sculpted pronotum and smooth elytra.', 'Symmetric coleopteran plate with variable-width mandibles and inner tines.', ['Mandible tines', 2, 4, 6], stagBeetle),
  faunaStudy('atlas-moth-plate', 'Giant atlas moth', 'Illustration', ['entomology', 'moth', 'wings'], ['attacus', 'saturniid'], 'Falcate forewings with even-odd transparent fenestrae windows and pectinate antennae.', 'Four wing silhouettes with real even-odd transparent cutout windows.', ['Wing veins', 3, 5, 8], atlasMoth),
  faunaStudy('dragonfly-venation', 'Anisoptera dragonfly', 'Illustration', ['entomology', 'insect', 'wings'], ['dragonfly', 'odonata'], 'Reticulated four-wing venation, pterostigma tips and ten-segment abdomen.', 'Paired translucent wings with cross-vein grids and articulated abdominal segments.', ['Wing cells', 6, 10, 14], dragonfly),
  faunaStudy('mantis-raptorial', 'Praying mantis', 'Illustration', ['entomology', 'insect', 'zoology'], ['mantodea', 'mantis'], 'Triangular head, elongated prothorax and spiked raptorial forelegs.', 'Dorsal entomological silhouette with femoral raptorial spines.', ['Raptorial spines', 4, 6, 9], prayingMantis),
  faunaStudy('owl-cranial-feathers', 'Barn owl disc', 'Illustration', ['ornithology', 'bird', 'zoology'], ['tyto alba', 'owl'], 'Heart-shaped acoustic facial ruff, radial feather barbs and hooked beak.', 'Concentric acoustic feather rings framing orbital eye rings.', ['Feather rings', 2, 4, 6], barnOwl),
  faunaStudy('raven-skull-profile', 'Corvid skull profile', 'Illustration', ['ornithology', 'osteology', 'skull'], ['raven skull', 'crow skull'], 'Lateral avian skull with curved culmen beak, even-odd orbit and sclerotic ring.', 'Compound even-odd orbital and narial cutouts with sclerotic eye plates.', ['Sclerotic plates', 10, 14, 20], ravenSkull),
  faunaStudy('cobra-hood-scale', 'King cobra hood', 'Illustration', ['reptile', 'scales', 'zoology'], ['naja', 'cobra', 'serpent'], 'Flared cervical hood with dorsal spectacle markings and diamond scale rows.', 'Imbricated dorsal scales layered inside the flared hood silhouette.', ['Scale rows', 8, 12, 16], cobraHood),
  faunaStudy('sea-horse-armor', 'Seahorse armor', 'Illustration', ['marine', 'fish', 'spiral'], ['hippocampus', 'seahorse'], 'Segmented bony dermal rings sweeping into a logarithmic prehensile tail.', 'S-curve trunk merging into an equiangular tail coil with dermal plates.', ['Armor rings', 12, 18, 24], seahorse),
  faunaStudy('trilobite-fossil', 'Devonian trilobite', 'Illustration', ['paleontology', 'fossil', 'arthropod'], ['phacops', 'trilobite'], 'Cephalon with crescent eyes, trilobed thoracic segments and pygidium shield.', 'Articulated axial and pleural segments with genal spines.', ['Thoracic segments', 7, 10, 13], trilobite),
  faunaStudy('ammonite-suture', 'Ammonite suture', 'Illustration', ['paleontology', 'fossil', 'spiral'], ['ammonite', 'cephalopod'], 'Involute fossil spiral with curved ribs and periodic ammonitic sutures.', 'Logarithmic coil with alternating structural ribs and septal curves.', ['Shell ribs', 18, 28, 38], ammonite),
  faunaStudy('bat-wing-skeleton', 'Bat wing osteology', 'Biology', ['osteology', 'wings', 'mammal'], ['chiroptera', 'bat wing'], 'Elongated metacarpals and phalanges spanning a scalloped patagium membrane.', 'Articulated wing skeleton with knuckle condyles and tension creases.', ['Membrane creases', 3, 5, 8], batWing),
  faunaStudy('human-hand-osteology', 'Human hand skeleton', 'Illustration', ['osteology', 'skeleton', 'anatomy-plate'], ['hand bones', 'carpals', 'phalanges'], 'Anterior osteology of the 27 hand bones: carpals, metacarpals and phalanges.', 'Concave bone shafts with epiphyseal condyles across five articulated digits.', ['Bone detail', 3, 5, 7], handOsteology),
  faunaStudy('vertebral-thoracic', 'Thoracic vertebra', 'Illustration', ['osteology', 'skeleton', 'anatomy-plate'], ['vertebra', 'spine'], 'Superior view of a thoracic vertebra with even-odd spinal canal and spinous process.', 'Compound even-odd vertebral foramen with concentric trabecular lines.', ['Trabecular rings', 2, 4, 6], thoracicVertebra),
  faunaStudy('ribcage-sternum', 'Thoracic ribcage', 'Illustration', ['osteology', 'skeleton', 'anatomy-plate'], ['ribcage', 'sternum', 'ribs'], 'Anterior sternum, clavicles and paired curving costal arches including floating ribs.', 'Variable-width curved rib arches anchored to a sculpted sternum.', ['Rib pairs', 8, 10, 12], thoracicCage),
  faunaStudy('human-brain-lateral', 'Cerebral cortex plate', 'Anatomy', ['nervous-system', 'organ', 'engraving'], ['brain', 'cortex', 'cerebellum'], 'Lateral cerebral hemisphere with Sylvian and central sulci, gyri, cerebellum and brainstem.', 'Cortical lobe silhouette with folded gyral splines, cerebellar folia and stippling.', ['Cortical gyri', 4, 6, 8], humanBrain),
  faunaStudy('cochlea-semicircular', 'Vestibular labyrinth', 'Illustration', ['ear', 'anatomy-plate', 'spiral'], ['semicircular canals', 'inner ear'], 'Three orthogonal semicircular canals meeting the vestibule and cochlear spiral.', 'Elliptical canal loops joined to a tapered multi-turn cochlear helix.', ['Cochlear turns', 3, 5, 6], vestibularLabyrinth),
  faunaStudy('pelvis-sacrum', 'Pelvic girdle', 'Illustration', ['osteology', 'skeleton', 'anatomy-plate'], ['pelvis', 'sacrum', 'ilium'], 'Anterior pelvic girdle with iliac crests, sacrum and even-odd obturator foramina.', 'Compound even-odd pelvic inlet and obturator cutouts with sacral foramina.', ['Sacral pairs', 3, 4, 5], pelvicGirdle),
  faunaStudy('wolf-skull-profile', 'Canid skull profile', 'Illustration', ['osteology', 'mammal', 'skull'], ['wolf skull', 'canid'], 'Lateral carnivore skull with sagittal crest, zygomatic arch, canines and carnassials.', 'Compound cranium and mandible silhouettes with serrated carnassial arcade.', ['Premolars', 4, 5, 7], wolfSkull),
  faunaStudy('whale-baleen-fluke', 'Humpback whale', 'Illustration', ['marine', 'mammal', 'zoology'], ['megaptera', 'whale'], 'Hydrodynamic cetacean silhouette with elongated pectoral flipper and throat pleats.', 'Lateral cetacean contour with rorqual ventral grooves.', ['Throat pleats', 4, 6, 9], whalePlate),
  faunaStudy('scorpion-pedipalp', 'Emperor scorpion', 'Illustration', ['arthropod', 'arachnid', 'zoology'], ['pandinus', 'scorpion'], 'Chelate pincer pedipalps, segmented mesosoma and arched telson stinger.', 'Articulated dorsal arachnid anatomy with curved metasoma tail.', ['Body segments', 5, 7, 8], scorpionPlate),
]
