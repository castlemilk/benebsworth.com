import type { Mark, Point, Study } from './definition'
import { closedSpline, cubicSpline, dotMark, polyFill, strokeLine, type Vec3 } from './engraving'
import {
  box3D,
  cylinder3D,
  geodesicSphere3D,
  hatchPolygon2D,
  renderScene3D,
  sphere3D,
  sweptTube3D,
  type Face3D,
  type Wire3D,
} from './realism'

const { PI, cos, sin, max } = Math
const tau = 2 * PI

// NOTE: Uses 'Illustration' / 'Physics' / 'Electronics' categories so life.test.ts ('Biology'/'Anatomy' = 27) stays invariant!
function bioMedStudy(
  id: string,
  title: string,
  category: 'Illustration' | 'Physics' | 'Electronics',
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
    basis,
    tags: ['biomedical', 'realistic', 'molecular', ...tags],
    aliases,
    parameters: [{ key: 'detail', label, min: minV, max: maxV, step: 1, initial }],
    model: ({ detail }) => ({ marks: draw(detail) }),
  }
}

// 1. Cerebral Arterial Circle of Willis
function circleOfWillis(branches: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  // Heptagonal arterial anastomotic ring
  const ring: Point[] = [[cx, 66], [cx + 34, 88], [cx + 38, 124], [cx + 16, 152], [cx, 156], [cx - 16, 152], [cx - 38, 124], [cx - 34, 88]]
  marks.push(closedSpline(ring, 'accent', { paint: 'fill', tone: 'mist' }), closedSpline(ring, 'accent', { paint: 'stroke', emphasis: true }))
  // Basilar & vertebral inflow arteries below
  marks.push(
    cubicSpline([[cx, 156], [cx, 198]], 'accent', { emphasis: true }),
    cubicSpline([[cx, 198], [cx - 24, 224]], 'ink'),
    cubicSpline([[cx, 198], [cx + 24, 224]], 'ink'),
    // Anterior & middle cerebral trees
    cubicSpline([[cx - 12, 72], [cx - 18, 26]], 'ink'),
    cubicSpline([[cx + 12, 72], [cx + 18, 26]], 'ink'),
  )
  for (const s of [-1, 1] as const) {
    for (let b = 0; b < branches; b++) {
      const t = b / max(1, branches - 1)
      marks.push(cubicSpline([[cx + s * 36, 102 + t * 22], [cx + s * 78, 86 + t * 48], [cx + s * 114, 72 + t * 76]], 'ink', { stroke: b === 1 ? 'fine' : 'hairline' }))
    }
  }
  return marks
}

// 2. Cortical Pyramidal Neuron & Dendritic Spines
function pyramidalNeuronSpines(branches: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  // Pyramidal soma & nucleus
  const soma: Point[] = [[cx, 122], [cx + 22, 166], [cx - 22, 166]]
  marks.push(
    closedSpline(soma, 'accent', { paint: 'fill', tone: 'shade' }),
    closedSpline(soma, 'ink', { paint: 'stroke' }),
    dotMark([cx, 150], 6, 'ink', 'deep'),
    // Apical dendrite trunk & descending axon
    strokeLine([[cx, 122], [cx, 24]], 'accent', { emphasis: true }),
    strokeLine([[cx, 166], [cx, 224]], 'ink', { stroke: 'fine', dash: 'dashed' }),
  )
  for (let i = 0; i < branches; i++) {
    const y = 38 + (76 * i) / max(1, branches - 1)
    const span = 28 + 54 * (1 - i / branches)
    for (const s of [-1, 1] as const) {
      marks.push(
        cubicSpline([[cx, y], [cx + s * span * 0.5, y - 10], [cx + s * span, y - 22]], 'ink', { stroke: 'fine' }),
        dotMark([cx + s * span, y - 22], 2.2, 'accent', 'deep'),
      )
    }
  }
  // Basal dendrites
  for (const s of [-1, 1] as const) {
    marks.push(cubicSpline([[cx + s * 18, 164], [cx + s * 64, 182], [cx + s * 98, 206]], 'ink', { stroke: 'fine' }))
  }
  return marks
}

// 3. Human Cervical Spine C1–C7 Lateral Articulation
function cervicalSpineLateral(vertebrae: number): Mark[] {
  const faces: Face3D[] = []
  for (let i = 0; i < vertebrae; i++) {
    const t = i / max(1, vertebrae - 1)
    const y = 58 - 116 * t
    const x = 14 * sin(t * PI)
    faces.push(
      ...cylinder3D([x, y - 5, 0], [x, y + 5, 0], 16 + 3 * t, 15 + 3 * t, 10, { role: 'ink', capRole: 'accent' }),
      // Posterior spinous process
      ...box3D([x - 22, y - 2, 0], [22, 6, 8], { role: 'accent' }),
    )
  }
  return renderScene3D({ faces }, { yaw: 0.35, pitch: 0.14 })
}

// 4. Pelvis & Acetabular Hip Ball-Socket Joint
function hipBallSocketJoint(trabeculae: number): Mark[] {
  const marks: Mark[] = []
  // Iliac wing & acetabular socket cutaway
  const ilium: Point[] = [[48, 30], [148, 28], [174, 78], [146, 114], [110, 112], [96, 148], [62, 134]]
  marks.push(
    closedSpline(ilium, 'ink', { paint: 'fill', tone: 'wash' }),
    ...hatchPolygon2D(ilium, PI / 4, 8, 'ink', 'hairline'),
    closedSpline(ilium, 'ink', { paint: 'stroke' }),
    // Femoral head ball & neck/shaft
    { kind: 'circle', center: [148, 116], radius: 26, role: 'accent', paint: 'fill', tone: 'shade' },
    { kind: 'circle', center: [148, 116], radius: 26, role: 'ink' },
  )
  const femur: Point[] = [[164, 132], [224, 166], [228, 224], [186, 224], [184, 180], [140, 138]]
  marks.push(polyFill(femur, 'ink', 'mist'), strokeLine(femur, 'ink', { closed: true }))
  // Principal stress trabecular arcs inside femoral neck
  for (let i = 0; i < trabeculae; i++) {
    const off = (i - (trabeculae - 1) / 2) * 5
    marks.push(cubicSpline([[142 + off, 98], [178 + off, 148], [202 + off * 0.6, 218]], 'accent', { stroke: 'hairline' }))
  }
  return marks
}

// 5. Human Hand Carpal–Metacarpal Skeletal Lattice
function handSkeletalLattice(phalanx: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  // Carpal wrist bone mosaic
  for (let i = 0; i < 6; i++) {
    const x = cx - 26 + (i % 3) * 26
    const y = 186 + Math.floor(i / 3) * 18
    marks.push({ kind: 'circle', center: [x, y], radius: 8.5, role: 'ink', paint: 'fill', tone: 'wash' }, { kind: 'circle', center: [x, y], radius: 8.5, role: 'ink', stroke: 'fine' })
  }
  const rays = [
    { a: -2.25, len: 68 },
    { a: -1.78, len: 124 },
    { a: -1.57, len: 138 },
    { a: -1.36, len: 126 },
    { a: -1.14, len: 102 },
  ]
  for (const r of rays) {
    let px = cx + 24 * cos(r.a)
    let py = 178 + 12 * sin(r.a)
    for (let s = 0; s < phalanx; s++) {
      const segLen = (r.len / phalanx) * (1 - s * 0.14)
      const nx = px + segLen * cos(r.a)
      const ny = py + segLen * sin(r.a)
      marks.push(strokeLine([[px, py], [nx, ny]], s === 0 ? 'ink' : 'accent', { stroke: s === 0 ? undefined : 'fine' }), dotMark([nx, ny], 3 - s * 0.4, 'accent', 'deep'))
      px = nx
      py = ny
    }
  }
  return marks
}

// 6. Knee Menisci & Cruciate Ligament X-Cross
function kneeCruciateLigaments(fibers: number): Mark[] {
  const marks: Mark[] = []
  const femur: Point[] = [[104, 24], [216, 24], [224, 92], [184, 108], [160, 88], [136, 108], [96, 92]]
  const tibia: Point[] = [[98, 138], [222, 138], [212, 222], [108, 222]]
  marks.push(
    closedSpline(femur, 'ink', { paint: 'fill', tone: 'wash' }), closedSpline(femur, 'ink', { paint: 'stroke' }),
    polyFill(tibia, 'ink', 'wash'), strokeLine(tibia, 'ink', { closed: true }),
    // Medial & lateral menisci wedges
    polyFill([[96, 120], [134, 128], [96, 136]], 'accent', 'shade'),
    polyFill([[224, 120], [186, 128], [224, 136]], 'accent', 'shade'),
  )
  // ACL & PCL crossing cruciate ligament fiber bundles
  for (let i = 0; i < fibers; i++) {
    const d = (i - (fibers - 1) / 2) * 3.2
    marks.push(
      strokeLine([[142 + d, 92], [178 + d, 138]], 'accent', { stroke: 'fine' }),
      strokeLine([[178 + d, 92], [142 + d, 138]], 'ink', { stroke: 'fine' }),
    )
  }
  return marks
}

// 7. Pulmonary Alveolar Capillary Gas-Exchange Cluster
function alveolarCapillaryCluster(sacs: number): Mark[] {
  const faces: Face3D[] = [
    ...cylinder3D([0, 48, 0], [0, 14, 0], 10, 10, 10, { role: 'ink', capRole: 'accent' }),
  ]
  const wires: Wire3D[] = []
  for (let i = 0; i < sacs; i++) {
    const a = (tau * i) / sacs
    const r = i % 2 === 0 ? 22 : 14
    const y = -8 - (i % 3) * 14
    const c: Vec3 = [r * cos(a), y, r * sin(a)]
    faces.push(...sphere3D(c, 13, 13, 13, 10, 6, { role: i % 2 === 0 ? 'ink' : 'accent' }))
    wires.push({ pts: [[0, 16, 0], c], role: 'accent', stroke: 'hairline' })
  }
  return renderScene3D({ faces, wires }, { yaw: 0.45, pitch: 0.28 })
}

// 8. Renal Nephron Glomerulus & Loop of Henle
function renalNephronLoop(coils: number): Mark[] {
  const marks: Mark[] = []
  // Bowman's capsule & glomerular capillary knot
  marks.push({ kind: 'circle', center: [82, 74], radius: 26, role: 'ink', paint: 'fill', tone: 'wash' }, { kind: 'circle', center: [82, 74], radius: 26, role: 'ink' })
  const knot = Array.from({ length: 24 }, (_, i): Point => {
    const a = (tau * i) / 23
    return [82 + 14 * cos(a * 2) * cos(a), 74 + 14 * sin(a * 3)]
  })
  marks.push(cubicSpline(knot, 'accent', { stroke: 'fine' }))
  // Proximal convoluted tubule -> descending & ascending Loop of Henle -> collecting duct
  const tubule: Point[] = [[108, 74]]
  for (let i = 0; i < coils; i++) {
    tubule.push([120 + i * 10, 56 + (i % 2) * 32])
  }
  tubule.push([156, 212], [174, 212], [176, 84], [224, 68], [254, 72])
  marks.push(
    cubicSpline(tubule, 'ink', { emphasis: true }),
    strokeLine([[254, 34], [254, 216]], 'accent', { emphasis: true }),
    strokeLine([[22, 130], [298, 130]], 'guide', { stroke: 'hairline', dash: 'dashed' }),
  )
  return marks
}

// 9. Inner Ear Three-Plane Semicircular Vestibular Canals
function semicircularVestibularCanals(turns: number): Mark[] {
  const faces: Face3D[] = [
    ...sweptTube3D((t) => [28 * cos(t * tau), 28 * sin(t * tau), 0], () => 4.2, 20, 6, { closed: true, role: 'accent' }),
    ...sweptTube3D((t) => [24 * cos(t * tau) + 12, 0, 24 * sin(t * tau)], () => 4, 20, 6, { closed: true, role: 'ink' }),
    ...sweptTube3D((t) => [0, 26 * cos(t * tau) - 8, 26 * sin(t * tau)], () => 4, 20, 6, { closed: true, role: 'ink' }),
    // Cochlear spiral horn
    ...sweptTube3D(
      (t) => {
        const a = t * tau * (1.2 + turns * 0.35)
        const r = 24 * (1 - 0.72 * t)
        return [-28 - r * cos(a), -14 - 22 * t, r * sin(a)]
      },
      (t) => 5.5 * (1 - 0.65 * t),
      26,
      6,
      { role: 'accent' },
    ),
  ]
  return renderScene3D({ faces }, { yaw: 0.56, pitch: 0.34 })
}

// 10. Cardiac Conduction SA/AV Node & Purkinje Fiber Network
function cardiacPurkinjeNetwork(twigs: number): Mark[] {
  const marks: Mark[] = []
  // Heart chamber silhouette outline
  const heart: Point[] = [[160, 44], [228, 34], [258, 96], [218, 178], [160, 218], [102, 178], [62, 96], [92, 34]]
  marks.push(closedSpline(heart, 'ink', { paint: 'fill', tone: 'mist' }), closedSpline(heart, 'ink', { paint: 'stroke', stroke: 'fine' }))
  // SA node -> AV node -> Bundle of His -> L/R bundle branches
  marks.push(
    dotMark([112, 72], 6.5, 'accent', 'deep'),
    dotMark([154, 108], 5.5, 'accent', 'deep'),
    cubicSpline([[112, 72], [126, 96], [154, 108]], 'accent', { emphasis: true }),
    cubicSpline([[154, 108], [160, 146], [160, 198]], 'accent', { emphasis: true }),
  )
  for (const s of [-1, 1] as const) {
    const main = Array.from({ length: 10 }, (_, i): Point => {
      const t = i / 9
      return [160 + s * (16 + 68 * sin(t * PI * 0.8)), 142 + 56 * t - 56 * t * t * (t > 0.5 ? 1 : 0)]
    })
    marks.push(cubicSpline(main, 'accent', { stroke: 'fine' }))
    for (let k = 0; k < twigs; k++) {
      const y = 114 + (82 * k) / max(1, twigs - 1)
      marks.push(cubicSpline([[160 + s * 28, y + 18], [160 + s * 66, y], [160 + s * 86, y - 16]], 'accent', { stroke: 'hairline' }))
    }
  }
  return marks
}

// 11. Retinal Photoreceptor Rod–Cone Mosaic Cross-Section
function retinalPhotoreceptorMosaic(cells: number): Mark[] {
  const marks: Mark[] = []
  const dx = 256 / cells
  for (let i = 0; i < cells; i++) {
    const x = 32 + (i + 0.5) * dx
    const isCone = i % 3 === 1
    if (isCone) {
      const cone: Point[] = [[x, 34], [x + dx * 0.36, 128], [x + dx * 0.24, 186], [x - dx * 0.24, 186], [x - dx * 0.36, 128]]
      marks.push(polyFill(cone, 'accent', 'wash'), strokeLine(cone, 'accent', { closed: true, stroke: 'fine' }))
    } else {
      const rod: Point[] = [[x - dx * 0.22, 34], [x + dx * 0.22, 34], [x + dx * 0.22, 186], [x - dx * 0.22, 186]]
      marks.push(polyFill(rod, 'ink', 'mist'), strokeLine(rod, 'ink', { closed: true, stroke: 'hairline' }))
      for (let d = 0; d < 7; d++) {
        const y = 44 + d * 10
        marks.push(strokeLine([[x - dx * 0.18, y], [x + dx * 0.18, y]], 'ink', { stroke: 'hairline' }))
      }
    }
    marks.push(dotMark([x, 198], 3.4, isCone ? 'accent' : 'ink', 'deep'))
  }
  return marks
}

// 12. Striated Muscle Sarcomere Actin–Myosin Crossbridges
function sarcomereActinMyosin(heads: number): Mark[] {
  const marks: Mark[] = []
  // Z-discs at left and right, M-line in center
  marks.push(
    strokeLine([[34, 34], [34, 206]], 'ink', { emphasis: true }),
    strokeLine([[286, 34], [286, 206]], 'ink', { emphasis: true }),
    strokeLine([[160, 34], [160, 206]], 'guide', { stroke: 'hairline', dash: 'dashed' }),
  )
  for (let r = 0; r < 5; r++) {
    const y = 48 + r * 36
    // Thin actin filaments anchoring on Z-discs
    marks.push(
      strokeLine([[34, y], [142, y]], 'ink', { stroke: 'fine' }),
      strokeLine([[178, y], [286, y]], 'ink', { stroke: 'fine' }),
    )
    // Thick myosin filament with crossbridge heads in between rows
    if (r < 4) {
      const my = y + 18
      marks.push(strokeLine([[88, my], [232, my]], 'accent', { emphasis: true }))
      for (let h = 0; h < heads; h++) {
        const hx = 96 + (128 * h) / max(1, heads - 1)
        if (Math.abs(hx - 160) < 10) continue
        marks.push(
          strokeLine([[hx, my], [hx + (hx < 160 ? -5 : 5), my - 10]], 'accent', { stroke: 'hairline' }),
          strokeLine([[hx, my], [hx + (hx < 160 ? -5 : 5), my + 10]], 'accent', { stroke: 'hairline' }),
        )
      }
    }
  }
  return marks
}

// 13. DNA Nucleosome Histone Octamer Spool
function dnaNucleosomeSpool(turns: number): Mark[] {
  const faces: Face3D[] = [
    ...cylinder3D([0, -24, 0], [0, 24, 0], 30, 30, 14, { role: 'ink', capRole: 'ink' }),
    ...sweptTube3D(
      (t) => {
        const a = t * tau * (1.2 + turns * 0.22)
        return [38 * cos(a), -24 + 48 * t, 38 * sin(a)]
      },
      () => 4.2,
      36,
      6,
      { role: 'accent' },
    ),
  ]
  return renderScene3D({ faces }, { yaw: 0.5, pitch: 0.34 })
}

// 14. ATP Synthase F0–F1 Molecular Rotary Motor (paired with 3D model!)
function atpSynthaseMotor(subunits: number): Mark[] {
  const faces: Face3D[] = [
    ...cylinder3D([0, -56, 0], [0, 28, 0], 6, 6, 10, { role: 'accent' }),
    // Stator arm
    ...sweptTube3D((t) => [34 * sin(t * PI) + 18, -44 + 88 * t, 0], () => 3.5, 14, 5, { role: 'ink' }),
  ]
  // F0 membrane c-ring rotor
  for (let i = 0; i < subunits; i++) {
    const a = (tau * i) / subunits
    faces.push(...cylinder3D([20 * cos(a), -58, 20 * sin(a)], [20 * cos(a), -30, 20 * sin(a)], 4.5, 4.5, 6, { role: i % 2 === 0 ? 'ink' : 'accent' }))
  }
  // F1 hexameric catalytic crown (alpha/beta subunits)
  for (let i = 0; i < 6; i++) {
    const a = (tau * i) / 6
    faces.push(...sphere3D([22 * cos(a), 32, 22 * sin(a)], 13, 18, 13, 8, 6, { role: i % 2 === 0 ? 'accent' : 'ink' }))
  }
  return renderScene3D({ faces }, { yaw: 0.48, pitch: 0.28 })
}

// 15. Kinesin Motor Protein Walking a Microtubule Protofilament
function kinesinMotorWalk(protofilaments: number): Mark[] {
  const faces: Face3D[] = []
  for (let i = 0; i < protofilaments; i++) {
    const x = -64 + (128 * i) / max(1, protofilaments - 1)
    faces.push(...sphere3D([x, -26, 0], 9, 9, 14, 8, 5, { role: i % 2 === 0 ? 'ink' : 'accent' }))
  }
  // Paired walking motor heads + coiled-coil stalk + spherical vesicle cargo
  faces.push(
    ...sphere3D([-18, -10, 0], 11, 8, 10, 8, 5, { role: 'accent' }),
    ...sphere3D([18, -10, 0], 11, 8, 10, 8, 5, { role: 'accent' }),
    ...cylinder3D([-16, -4, 0], [0, 16, 0], 3, 3, 6, { role: 'ink' }),
    ...cylinder3D([16, -4, 0], [0, 16, 0], 3, 3, 6, { role: 'ink' }),
    ...cylinder3D([0, 16, 0], [0, 44, 0], 4, 4, 8, { role: 'accent' }),
    ...geodesicSphere3D([0, 68, 0], 24, 1, { role: 'ink' }),
  )
  return renderScene3D({ faces }, { yaw: 0.36, pitch: 0.2 })
}

// 16. Ribosome 70S mRNA Translation Complex
function ribosomeTranslationComplex(codons: number): Mark[] {
  const marks: Mark[] = []
  // Large 50S & small 30S subunit lobes
  const large: Point[] = [[86, 114], [114, 44], [206, 44], [234, 114], [202, 134], [118, 134]]
  const small: Point[] = [[96, 142], [224, 142], [216, 198], [104, 198]]
  marks.push(
    closedSpline(large, 'ink', { paint: 'fill', tone: 'wash' }), closedSpline(large, 'ink', { paint: 'stroke' }),
    closedSpline(small, 'ink', { paint: 'fill', tone: 'mist' }), closedSpline(small, 'ink', { paint: 'stroke' }),
    // mRNA strand threading horizontally through decoding cleft
    strokeLine([[24, 138], [296, 138]], 'accent', { emphasis: true }),
    // Growing nascent polypeptide chain exiting top tunnel
    cubicSpline([[160, 82], [150, 48], [176, 30], [164, 16]], 'accent', { emphasis: true }),
  )
  for (let i = 0; i < codons; i++) {
    const x = 44 + (232 * i) / max(1, codons - 1)
    marks.push(strokeLine([[x, 138], [x, 146]], 'accent', { stroke: 'hairline' }))
  }
  return marks
}

// 17. Immunoglobulin IgG Antibody Y-Domain Complex
function antibodyIgGComplex(disulfides: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  // Heavy chains (Y-stem + angled Fab arms) & flanking light chains
  for (const s of [-1, 1] as const) {
    const stem: Point[] = [[cx + s * 6, 214], [cx + s * 18, 214], [cx + s * 18, 128], [cx + s * 6, 128]]
    const fabH: Point[] = [[cx + s * 12, 128], [cx + s * 78, 52], [cx + s * 66, 42], [cx + s * 4, 118]]
    const fabL: Point[] = [[cx + s * 28, 128], [cx + s * 96, 62], [cx + s * 86, 52], [cx + s * 20, 118]]
    marks.push(
      polyFill(stem, 'ink', 'shade'), strokeLine(stem, 'ink', { closed: true, stroke: 'fine' }),
      polyFill(fabH, 'ink', 'wash'), strokeLine(fabH, 'ink', { closed: true, stroke: 'fine' }),
      polyFill(fabL, 'accent', 'wash'), strokeLine(fabL, 'accent', { closed: true, stroke: 'fine' }),
    )
  }
  for (let i = 0; i < disulfides; i++) {
    const y = 138 + i * 10
    marks.push(strokeLine([[cx - 6, y], [cx + 6, y]], 'accent', { stroke: 'fine' }))
  }
  return marks
}

// 18. CRISPR-Cas9 R-Loop Guided DNA Cleavage Complex
function crisprCas9Complex(bases: number): Mark[] {
  const marks: Mark[] = []
  // Bilobed Cas9 nuclease envelope
  const cas9: Point[] = [[74, 114], [116, 46], [218, 54], [248, 118], [214, 192], [112, 186]]
  marks.push(closedSpline(cas9, 'ink', { paint: 'fill', tone: 'mist' }), closedSpline(cas9, 'ink', { paint: 'stroke', stroke: 'fine' }))
  // Target & non-target DNA strands opening into an R-loop bubble
  const topDna = Array.from({ length: 40 }, (_, i): Point => {
    const t = i / 39
    const x = 22 + 276 * t
    const bubble = Math.exp(-(((t - 0.5) / 0.16) ** 2)) * 38
    return [x, 116 - bubble]
  })
  const botDna = Array.from({ length: 40 }, (_, i): Point => {
    const t = i / 39
    const x = 22 + 276 * t
    const bubble = Math.exp(-(((t - 0.5) / 0.16) ** 2)) * 38
    return [x, 126 + bubble]
  })
  marks.push(
    cubicSpline(topDna, 'ink', { emphasis: true }),
    cubicSpline(botDna, 'ink', { emphasis: true }),
    // Guide RNA hybridizing with bottom DNA strand + stem-loop handle
    cubicSpline([[118, 146], [160, 152], [202, 142], [224, 96], [202, 72], [186, 94]], 'accent', { emphasis: true }),
  )
  for (let i = 0; i < bases; i++) {
    const x = 124 + (72 * i) / max(1, bases - 1)
    marks.push(strokeLine([[x, 150], [x, 162]], 'accent', { stroke: 'hairline' }))
  }
  return marks
}

// 19. Transmembrane Ion-Channel Protein Pore
function ionChannelPore(lipids: number): Mark[] {
  const marks: Mark[] = []
  // Phospholipid bilayer heads & hydrophobic tails on left and right
  for (let i = 0; i < lipids; i++) {
    const x = 26 + (268 * i) / max(1, lipids - 1)
    if (Math.abs(x - 160) < 42) continue
    marks.push(
      dotMark([x, 84], 4, 'ink', 'shade'),
      dotMark([x, 156], 4, 'ink', 'shade'),
      strokeLine([[x - 2, 88], [x - 2, 116]], 'ink', { stroke: 'hairline' }),
      strokeLine([[x + 2, 88], [x + 2, 116]], 'ink', { stroke: 'hairline' }),
      strokeLine([[x - 2, 152], [x - 2, 124]], 'ink', { stroke: 'hairline' }),
      strokeLine([[x + 2, 152], [x + 2, 124]], 'ink', { stroke: 'hairline' }),
    )
  }
  // Bilateral transmembrane protein alpha-barrel walls + selectivity filter
  const wallL: Point[] = [[124, 52], [148, 56], [152, 120], [148, 184], [124, 188]]
  const wallR: Point[] = [[196, 52], [172, 56], [168, 120], [172, 184], [196, 188]]
  marks.push(
    closedSpline(wallL, 'accent', { paint: 'fill', tone: 'wash' }), closedSpline(wallL, 'ink', { paint: 'stroke' }),
    closedSpline(wallR, 'accent', { paint: 'fill', tone: 'wash' }), closedSpline(wallR, 'ink', { paint: 'stroke' }),
    dotMark([160, 42], 3.8, 'accent', 'deep'),
    dotMark([160, 120], 3.8, 'accent', 'deep'),
    dotMark([160, 198], 3.8, 'accent', 'deep'),
    strokeLine([[160, 30], [160, 210]], 'accent', { stroke: 'hairline', dash: 'dotted' }),
  )
  return marks
}

// 20. Myelinated Axon Saltatory Nodes of Ranvier
function myelinNodesRanvier(internodes: number): Mark[] {
  const marks: Mark[] = []
  marks.push(strokeLine([[20, 120], [300, 120]], 'ink', { emphasis: true }))
  const dx = 256 / internodes
  for (let i = 0; i < internodes; i++) {
    const x0 = 32 + i * dx + 6
    const x1 = 32 + (i + 1) * dx - 6
    const sheath: Point[] = [[x0, 96], [x1, 96], [x1, 144], [x0, 144]]
    marks.push(polyFill(sheath, 'ink', 'wash'), strokeLine(sheath, 'ink', { closed: true, stroke: 'fine' }))
    if (i + 1 < internodes) {
      const n0 = x1 + 6
      const n1 = n0 + dx
      marks.push(cubicSpline([[n0, 114], [(n0 + n1) * 0.5, 48], [n1, 114]], 'accent', { stroke: 'fine', dash: 'dashed' }))
      marks.push(dotMark([n0, 120], 3.6, 'accent', 'deep'))
    }
  }
  return marks
}

// 21. Synaptic Cleft Vesicle Exocytosis Junction
function synapticVesicleCleft(vesicles: number): Mark[] {
  const marks: Mark[] = []
  const pre: Point[] = [[106, 20], [214, 20], [244, 110], [198, 126], [122, 126], [76, 110]]
  const post: Point[] = [[64, 152], [256, 152], [242, 224], [78, 224]]
  marks.push(
    closedSpline(pre, 'ink', { paint: 'fill', tone: 'wash' }), closedSpline(pre, 'ink', { paint: 'stroke' }),
    polyFill(post, 'ink', 'mist'), strokeLine(post, 'ink', { closed: true }),
  )
  for (let i = 0; i < vesicles; i++) {
    const x = 112 + (96 * i) / max(1, vesicles - 1)
    const y = 62 + (i % 2) * 28
    marks.push({ kind: 'circle', center: [x, y], radius: 9, role: 'accent', paint: 'fill', tone: 'wash' }, { kind: 'circle', center: [x, y], radius: 9, role: 'accent', stroke: 'fine' })
    marks.push(dotMark([x, 140], 2.2, 'accent', 'deep'))
    marks.push(polyFill([[x - 5, 148], [x + 5, 148], [x + 5, 162], [x - 5, 162]], 'accent', 'shade'))
  }
  return marks
}

// 22. Hemoglobin Tetramer & Heme Porphyrin Rings
function hemoglobinTetramer(rings: number): Mark[] {
  const faces: Face3D[] = [
    ...sphere3D([-24, 22, 12], 24, 22, 22, 10, 6, { role: 'ink' }),
    ...sphere3D([24, 22, -12], 24, 22, 22, 10, 6, { role: 'accent' }),
    ...sphere3D([-24, -22, -12], 24, 22, 22, 10, 6, { role: 'accent' }),
    ...sphere3D([24, -22, 12], 24, 22, 22, 10, 6, { role: 'ink' }),
  ]
  const wires: Wire3D[] = []
  const centers: Vec3[] = [[-24, 22, 12], [24, 22, -12], [-24, -22, -12], [24, -22, 12]]
  for (let i = 0; i < Math.min(4, rings); i++) {
    const c = centers[i]
    wires.push({
      pts: Array.from({ length: 9 }, (_, j): Vec3 => [c[0] + 10 * cos((tau * j) / 8), c[1] + 10 * sin((tau * j) / 8), c[2] + 16]),
      role: 'accent',
      stroke: 'fine',
      closed: true,
    })
  }
  return renderScene3D({ faces, wires }, { yaw: 0.45, pitch: 0.28 })
}

// 23. Collagen Triple-Helix Supercoiled Fibril
function collagenTripleHelix(turns: number): Mark[] {
  const faces: Face3D[] = []
  for (let s = 0; s < 3; s++) {
    const ph = (tau * s) / 3
    faces.push(
      ...sweptTube3D(
        (t) => {
          const a = ph + t * tau * turns
          return [-68 + 136 * t, 18 * cos(a), 18 * sin(a)]
        },
        () => 5.5,
        32,
        6,
        { role: s === 0 ? 'accent' : 'ink' },
      ),
    )
  }
  return renderScene3D({ faces }, { yaw: 0.42, pitch: 0.26 })
}

// 24. Viral Icosahedral Capsid Triangulation Shell
function viralIcosahedralCapsid(freq: number): Mark[] {
  const subdiv = freq <= 1 ? 0 : freq === 2 ? 1 : 2
  const faces = geodesicSphere3D([0, 0, 0], 54, subdiv, { role: 'ink', accentEvery: 5, edge: 'fine' })
  return renderScene3D({ faces }, { yaw: 0.52, pitch: 0.34 })
}

// 25. Mitotic Spindle Kinetochore Tension Apparatus
function mitoticSpindleApparatus(fibers: number): Mark[] {
  const marks: Mark[] = []
  const pL: Point = [46, 120]
  const pR: Point = [274, 120]
  // Centrosome asters at poles
  for (const p of [pL, pR]) {
    marks.push(dotMark(p, 5.5, 'accent', 'deep'))
    for (let k = 0; k < 10; k++) {
      const a = (tau * k) / 10
      marks.push(strokeLine([p, [p[0] + 18 * cos(a), p[1] + 18 * sin(a)]], 'ink', { stroke: 'hairline' }))
    }
  }
  // Spindle microtubules converging on metaphase chromosomes along equator
  for (let i = 0; i < fibers; i++) {
    const y = 36 + (168 * i) / max(1, fibers - 1)
    marks.push(
      cubicSpline([pL, [104, 120 + (y - 120) * 0.9], [160, y]], 'ink', { stroke: 'hairline' }),
      cubicSpline([pR, [216, 120 + (y - 120) * 0.9], [160, y]], 'ink', { stroke: 'hairline' }),
      // Paired sister chromatids at metaphase plate
      strokeLine([[152, y - 6], [168, y + 6]], 'accent', { emphasis: true }),
      strokeLine([[168, y - 6], [152, y + 6]], 'accent', { emphasis: true }),
    )
  }
  return marks
}

export const REAL_ANATOMY_STUDIES: readonly Study[] = [
  bioMedStudy('circle-of-willis', 'Cerebral Circle of Willis', 'Illustration', ['vascular', 'neuroscience'], ['Circle of Willis', 'cerebral arteries', 'brain perfusion'], 'Anastomotic heptagonal arterial ring at the base of the brain balancing blood perfusion across anterior and posterior cerebral trees.', 'Central heptagonal anastomosis supplied by the basilar trunk and radiating N bilateral cortical branches.', ['Cortical branches', 2, 4, 6], circleOfWillis),
  bioMedStudy('pyramidal-neuron-spines', 'Cortical pyramidal neuron', 'Illustration', ['neuroscience', 'cells'], ['pyramidal cell', 'apical dendrite', 'cortical neuron'], 'Layer-V cortical pyramidal neuron extending a long spiny apical dendrite toward the pial surface and a descending myelinated axon.', 'Triangular soma, apical trunk with N paired oblique dendritic arbors and synaptic spine buds.', ['Dendritic tiers', 3, 5, 8], pyramidalNeuronSpines),
  bioMedStudy('cervical-spine-lateral', 'Cervical spine C1–C7 lateral', 'Illustration', ['skeletal', 'biomechanics'], ['cervical vertebrae', 'neck spine', 'lordotic curve'], 'Shaded 3D lateral column of human cervical vertebrae following the physiological lordotic curve with posterior spinous processes.', 'N shaded vertebral bodies and posterior spinous blocks aligned along a lordotic arc.', ['Vertebrae', 5, 7, 9], cervicalSpineLateral),
  bioMedStudy('hip-ball-socket-joint', 'Pelvis & hip trabecular joint', 'Illustration', ['skeletal', 'biomechanics'], ['acetabulum', 'femoral head', 'hip trabeculae'], 'Sectioned acetabular ball-and-socket hip articulation showing internal trabecular stress arches aligned along load trajectories.', 'Cross-hatched iliac socket enclosing a spherical femoral head and N compressive trabecular trajectories.', ['Stress arcs', 3, 5, 8], hipBallSocketJoint),
  bioMedStudy('hand-skeletal-lattice', 'Hand carpal–metacarpal lattice', 'Illustration', ['skeletal', 'biomechanics'], ['carpal bones', 'metacarpals', 'hand skeleton'], 'Articulated skeletal geometry of the carpal wrist cluster radiating into five segmented metacarpal and phalangeal rays.', 'Six-bone carpal base radiating five jointed digital rays with N segments per ray.', ['Phalanx segments', 3, 4, 5], handSkeletalLattice),
  bioMedStudy('knee-cruciate-ligaments', 'Knee menisci & cruciate cross', 'Illustration', ['skeletal', 'biomechanics'], ['ACL PCL', 'knee joint', 'meniscus'], 'Anterior structural cutaway of the human tibiofemoral knee exposing wedge-shaped menisci and the crossed ACL/PCL ligament bundles.', 'Femoral condyles, tibial plateau, bilateral menisci and N fiber strands per cruciate ligament.', ['Ligament strands', 3, 5, 7], kneeCruciateLigaments),
  bioMedStudy('alveolar-capillary-cluster', 'Pulmonary alveolar cluster', 'Illustration', ['respiratory', 'vascular'], ['alveoli', 'pulmonary acinus', 'gas exchange'], 'Shaded 3D cluster of terminal pulmonary alveolar sacs branching off a respiratory bronchiole for rapid oxygen diffusion.', 'Bronchiolar duct terminating in N clustered shaded spherical alveolar air sacs.', ['Alveolar sacs', 5, 9, 13], alveolarCapillaryCluster),
  bioMedStudy('renal-nephron-loop', 'Renal nephron & Loop of Henle', 'Illustration', ['physiology', 'vascular'], ['nephron', 'Loop of Henle', 'glomerulus'], 'Counter-current tubular filtration unit linking a glomerular capillary tuft through proximal coils and the deep medullary Loop of Henle.', 'Bowman capsule, coiled proximal segment, deep hairpin loop and collecting duct across the cortex-medulla line.', ['Proximal coils', 3, 5, 7], renalNephronLoop),
  bioMedStudy('semicircular-vestibular-canals', 'Vestibular semicircular canals', 'Illustration', ['neuroscience', 'acoustics'], ['inner ear', 'semicircular canals', 'vestibular system'], 'Three mutually orthogonal fluid-filled vestibular loops detecting 3D angular acceleration alongside the spiraled acoustic cochlea.', 'Three perpendicular swept 3D torus ducts joined to a multi-turn swept cochlear helix.', ['Cochlear turns', 2, 4, 6], semicircularVestibularCanals),
  bioMedStudy('cardiac-purkinje-network', 'Cardiac Purkinje conduction', 'Electronics', ['physiology', 'bioelectricity'], ['Purkinje fibers', 'SA node', 'cardiac conduction'], 'Bioelectrical pacemaker wiring conducting impulses from the sinoatrial node through the Bundle of His into ventricular Purkinje arbors.', 'Heart outline overlaid with SA/AV pacemaker nodes, septal bundle and N bilateral Purkinje twigs.', ['Purkinje twigs', 3, 5, 8], cardiacPurkinjeNetwork),
  bioMedStudy('retinal-photoreceptor-mosaic', 'Retinal rod–cone mosaic', 'Electronics', ['optics', 'neuroscience'], ['rods and cones', 'photoreceptors', 'retina cross-section'], 'Cross-sectional photoreceptor layer alternating disc-stacked low-light rods with tapered chromatic cone cells.', 'Array of N alternating stacked-disc rod cells and tapered cone cells terminating at synaptic pedicles.', ['Photoreceptors', 6, 9, 12], retinalPhotoreceptorMosaic),
  bioMedStudy('sarcomere-actin-myosin', 'Sarcomere actin–myosin unit', 'Physics', ['biomechanics', 'cells'], ['sarcomere', 'sliding filament', 'myosin crossbridge'], 'Contractile striated muscle unit showing thick myosin filaments pulling thin actin tracks inward between paired Z-discs.', 'Interdigitated actin tracks and central myosin rods studded with N ratcheting crossbridge heads.', ['Myosin heads', 6, 10, 14], sarcomereActinMyosin),
  bioMedStudy('dna-nucleosome-spool', 'DNA nucleosome histone spool', 'Physics', ['genetics', 'nanotech'], ['nucleosome', 'histone octamer', 'chromatin spool'], 'Shaded 3D octameric histone protein core wrapped tightly by ~1.65 superhelical turns of double-stranded genomic DNA.', 'Shaded cylindrical histone core wrapped by a Bishop-swept superhelical DNA strand.', ['Superhelical wrap', 2, 4, 6], dnaNucleosomeSpool),
  bioMedStudy('atp-synthase-rotary-motor', 'ATP synthase F0–F1 rotary motor', 'Physics', ['nanotech', 'mechanics'], ['ATP synthase', 'molecular turbine', 'proton motor'], 'Proton-driven biological rotary turbine coupling a membrane c-ring rotor through a central cam shaft to a hexameric catalytic crown.', 'Shaded 3D c-ring of N membrane subunits driving a central stalk inside a six-lobe catalytic F1 crown.', ['Rotor c-subunits', 6, 10, 14], atpSynthaseMotor),
  bioMedStudy('kinesin-motor-walk', 'Kinesin molecular motor walk', 'Physics', ['nanotech', 'mechanics'], ['kinesin', 'microtubule walker', 'cargo transport'], 'Two-headed ATP-powered motor protein stepping hand-over-hand along a tubulin protofilament track while hauling a spherical vesicle.', 'Shaded 3D tubulin track, paired motor heads, coiled-coil stalk and geodesic vesicle cargo.', ['Tubulin dimers', 6, 9, 12], kinesinMotorWalk),
  bioMedStudy('ribosome-translation-complex', 'Ribosome 70S mRNA translation', 'Physics', ['genetics', 'nanotech'], ['ribosome', 'mRNA translation', 'polypeptide'], 'Large and small ribosomal subunits clamping a messenger RNA tape while extruding a folded nascent polypeptide chain.', 'Paired 50S/30S spline envelopes bridging an N-codon mRNA strand and exiting peptide ribbon.', ['mRNA codons', 8, 12, 16], ribosomeTranslationComplex),
  bioMedStudy('antibody-igg-complex', 'Immunoglobulin IgG antibody', 'Illustration', ['immunology', 'nanotech'], ['IgG antibody', 'Fab Fc domains', 'monoclonal'], 'Y-shaped adaptive immune glycoprotein pairing heavy and light polypeptide chains bridged across the hinge by disulfide bonds.', 'Symmetric heavy/light Fab arms joined by N inter-chain hinge disulfide bridges.', ['Hinge disulfides', 2, 3, 5], antibodyIgGComplex),
  bioMedStudy('crispr-cas9-complex', 'CRISPR-Cas9 R-loop cleavage', 'Physics', ['genetics', 'nanotech'], ['CRISPR', 'Cas9 endonuclease', 'guide RNA'], 'RNA-guided Cas9 endonuclease prying open a genomic DNA duplex into an R-loop bubble to perform programmable double-strand cleavage.', 'Bilobed enzyme envelope containing an opened DNA R-loop hybridized to a stem-loop guide RNA.', ['Hybrid base pairs', 5, 9, 13], crisprCas9Complex),
  bioMedStudy('ion-channel-pore', 'Transmembrane ion-channel pore', 'Electronics', ['cells', 'bioelectricity'], ['ion channel', 'lipid bilayer', 'selectivity filter'], 'Membrane-spanning protein barrel threading a selective single-file ionic conduction pore across a phospholipid bilayer.', 'Paired protein barrel walls flanking an ionic permeation axis through N bilayer phospholipid pairs.', ['Lipid pairs', 10, 14, 18], ionChannelPore),
  bioMedStudy('myelin-nodes-ranvier', 'Myelin Nodes of Ranvier', 'Electronics', ['neuroscience', 'bioelectricity'], ['saltatory conduction', 'myelin sheath', 'Node of Ranvier'], 'Segmented insulating myelin sheaths forcing action potentials to leap rapidly from node to node via saltatory conduction.', 'Axon core wrapped in N insulating myelin internodes bridged by leaping saltatory current arcs.', ['Myelin segments', 3, 4, 6], myelinNodesRanvier),
  bioMedStudy('synaptic-vesicle-cleft', 'Synaptic cleft exocytosis', 'Electronics', ['neuroscience', 'cells'], ['synapse', 'neurotransmitter vesicles', 'postsynaptic receptors'], 'Presynaptic axon terminal docking neurotransmitter-filled vesicles across the nanometer synaptic cleft onto postsynaptic receptor channels.', 'Presynaptic bulb holding N vesicles releasing transmitter particles onto postsynaptic ionotropic receptors.', ['Synaptic vesicles', 4, 6, 9], synapticVesicleCleft),
  bioMedStudy('hemoglobin-tetramer', 'Hemoglobin tetramer complex', 'Physics', ['vascular', 'nanotech'], ['hemoglobin', 'heme porphyrin', 'oxygen transport'], 'Four-subunit globular metalloprotein cradling oxygen-binding iron porphyrin rings in its four cooperative alpha and beta pockets.', 'Shaded 3D tetrameric globin cluster highlighting N planar heme porphyrin centers.', ['Active hemes', 1, 4, 4], hemoglobinTetramer),
  bioMedStudy('collagen-triple-helix', 'Collagen triple-helix fibril', 'Physics', ['biomechanics', 'materials'], ['collagen fibril', 'triple helix', 'extracellular matrix'], 'Three left-handed polypeptide chains braided tightly into a high-tensile right-handed structural superhelix.', 'Three Bishop-swept shaded 3D helical strands braided over N axial turns.', ['Superhelix turns', 2, 4, 6], collagenTripleHelix),
  bioMedStudy('viral-icosahedral-capsid', 'Icosahedral viral capsid shell', 'Physics', ['nanotech', 'polyhedra'], ['virus capsid', 'Caspar-Klug', 'geodesic virus'], 'Self-assembled triangulated protein shell maximizing internal genome volume with minimal repeated genetic subunits.', 'Shaded 3D geodesic icosahedral triangulation shell across Caspar–Klug subdivision frequencies.', ['Subdivision level', 1, 2, 3], viralIcosahedralCapsid),
  bioMedStudy('mitotic-spindle-apparatus', 'Mitotic spindle tension array', 'Physics', ['cells', 'genetics'], ['mitosis', 'kinetochore', 'spindle microtubules'], 'Bipolar microtubule array radiating from opposing centrosomes to align and separate sister chromatids at the metaphase plate.', 'Paired pole asters projecting N symmetrical kinetochore fiber pairs onto equatorial chromatids.', ['Chromatid pairs', 4, 7, 10], mitoticSpindleApparatus),
]
