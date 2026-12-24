import type { Mark, Point, Study } from './definition'
import { closedSpline, cubicSpline, dotMark, polyFill, strokeLine, type Vec3 } from './engraving'
import {
  box3D,
  cylinder3D,
  extrudedPrism3D,
  geodesicSphere3D,
  renderScene3D,
  revolvedSolid3D,
  sphere3D,
  sweptTube3D,
  type Face3D,
  type Wire3D,
} from './realism'

const { PI, cos, sin, max } = Math
const tau = 2 * PI
const STUDIO = { creaseMode: 'crease' as const, shadow: true, specularRim: true, contrast: 'high' as const }

function objStudy(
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
    basis,
    tags: ['realistic', 'studio-3d', 'instruments', ...tags],
    aliases,
    parameters: [{ key: 'detail', label, min: minV, max: maxV, step: 1, initial }],
    model: ({ detail }) => ({ marks: draw(detail) }),
  }
}

// 1. Rangefinder 35mm Camera Cutaway & Optical Barrel
function rangefinderCamera(elements: number): Mark[] {
  const faces: Face3D[] = [
    ...box3D([0, 0, 0], [84, 44, 24], { role: 'ink', topRole: 'ink' }),
    ...box3D([-24, 26, 0], [18, 8, 16], { role: 'accent' }),
    ...cylinder3D([24, 22, 0], [24, 30, 0], 9, 9, 10, { role: 'accent', capRole: 'accent' }),
    ...revolvedSolid3D([[18, 12], [20, 34], [16, 42], [14, 42]], 14, { axis: 'z', sweep: tau * 0.72, startAngle: 0.4, cutRole: 'accent' }),
  ]
  for (let i = 0; i < elements; i++) {
    const z = 18 + (20 * i) / max(1, elements - 1)
    faces.push(...cylinder3D([0, 0, z - 1.2], [0, 0, z + 1.2], 14 - i * 0.6, 14 - i * 0.6, 12, { role: 'accent' }))
  }
  return renderScene3D({ faces }, { ...STUDIO, yaw: -0.52, pitch: 0.26 })
}

// 2. Anamorphic Cinema Prime Lens Cutaway Barrel
function anamorphicCinemaLens(groups: number): Mark[] {
  const faces: Face3D[] = [
    ...revolvedSolid3D([[22, -52], [24, -18], [32, 16], [34, 52]], 16, { axis: 'x', sweep: tau * 0.68, startAngle: 0.48, cutRole: 'accent' }),
  ]
  for (let i = 0; i < groups; i++) {
    const x = -38 + (76 * i) / max(1, groups - 1)
    const r = 18 + (x + 40) * 0.12
    faces.push(...cylinder3D([x - 2, 0, 0], [x + 2, 0, 0], r, r, 12, { role: i % 2 === 0 ? 'accent' : 'ink' }))
  }
  return renderScene3D({ faces }, { ...STUDIO, yaw: 0.56, pitch: 0.28 })
}

// 3. Porro-Prism Folded Optical Binoculars
function porroPrismBinoculars(rays: number): Mark[] {
  const faces: Face3D[] = []
  const wires: Wire3D[] = []
  for (const sx of [-28, 28]) {
    faces.push(
      ...cylinder3D([sx, 0, -48], [sx, 0, -16], 18, 16, 12, { role: 'ink' }),
      ...box3D([sx * 0.72, 0, 2], [26, 22, 34], { role: 'ink', topRole: 'accent' }),
      ...cylinder3D([sx * 0.55, 0, 18], [sx * 0.55, 0, 44], 10, 11, 10, { role: 'accent' }),
    )
    for (let i = 0; i < rays; i++) {
      const y = -6 + (12 * i) / max(1, rays - 1)
      wires.push({ pts: [[sx, y, -54], [sx, y, 10], [sx * 0.55, y, -4], [sx * 0.55, y, 48]], role: 'accent', stroke: 'hairline' })
    }
  }
  faces.push(...cylinder3D([-14, 0, 4], [14, 0, 4], 5, 5, 8, { role: 'accent' }))
  return renderScene3D({ faces, wires }, { ...STUDIO, yaw: 0.54, pitch: 0.34 })
}

// 4. SLR Pentaprism Reflex Viewfinder Optical Cutaway
function slrPentaprismViewfinder(rays: number): Mark[] {
  const marks: Mark[] = []
  // Camera mirror box + 45° reflex mirror + roof pentaprism + eyepiece
  const prism: Point[] = [[132, 92], [198, 92], [220, 62], [174, 30], [116, 56]]
  marks.push(
    polyFill(prism, 'accent', 'wash'),
    strokeLine(prism, 'ink', { closed: true }),
    // Lens front barrel on left
    polyFill([[28, 110], [88, 110], [88, 194], [28, 194]], 'ink', 'mist'),
    strokeLine([[28, 110], [88, 110], [88, 194], [28, 194]], 'ink', { closed: true }),
    // 45° reflex mirror & rear focal-plane sensor
    strokeLine([[132, 186], [198, 120]], 'accent', { emphasis: true }),
    strokeLine([[222, 112], [222, 194]], 'ink', { emphasis: true }),
    // Eyepiece cup on right
    polyFill([[228, 56], [286, 56], [286, 94], [228, 94]], 'ink', 'shade'),
    strokeLine([[228, 56], [286, 56], [286, 94], [228, 94]], 'ink', { closed: true }),
  )
  for (let i = 0; i < rays; i++) {
    const dy = (i - (rays - 1) / 2) * 14
    marks.push(
      strokeLine([[24, 152 + dy], [164 - dy, 152 + dy], [164 - dy, 46], [196, 75], [292, 75 + dy * 0.25]], i === Math.floor(rays / 2) ? 'accent' : 'ink', { stroke: 'hairline' }),
    )
  }
  return marks
}

// 5. Compound Binocular Laboratory Microscope
function laboratoryMicroscope(objectives: number): Mark[] {
  const faces: Face3D[] = [
    ...box3D([0, -54, 0], [58, 10, 44], { role: 'ink', topRole: 'ink' }),
    ...sweptTube3D((t) => [-20 - 16 * sin(t * PI), -48 + 94 * t, 0], () => 5.5, 14, 6, { role: 'ink' }),
    ...box3D([8, -16, 0], [38, 4, 34], { role: 'accent' }),
    ...cylinder3D([8, 18, 0], [8, 48, 0], 10, 10, 10, { role: 'ink' }),
    ...cylinder3D([8, 46, -6], [26, 68, -6], 5, 5, 8, { role: 'accent' }),
    ...cylinder3D([8, 46, 6], [26, 68, 6], 5, 5, 8, { role: 'accent' }),
  ]
  for (let i = 0; i < objectives; i++) {
    const a = (tau * i) / objectives
    faces.push(...cylinder3D([8 + 8 * cos(a), 18, 8 * sin(a)], [8 + 10 * cos(a), 2, 10 * sin(a)], 3.2, 2.4, 6, { role: i === 0 ? 'accent' : 'ink' }))
  }
  return renderScene3D({ faces }, { ...STUDIO, yaw: 0.48, pitch: 0.22 })
}

// 6. Truss-Tube Dobsonian Astronomical Reflector
function dobsonianTrussTelescope(struts: number): Mark[] {
  const faces: Face3D[] = [
    ...box3D([0, -52, 0], [44, 16, 44], { role: 'ink' }),
    ...cylinder3D([0, -44, 0], [0, -18, 0], 22, 22, 14, { role: 'accent' }),
    ...revolvedSolid3D([[22, 34], [24, 52], [20, 52], [18, 34]], 14, { role: 'accent' }),
  ]
  const wires: Wire3D[] = []
  for (let i = 0; i < struts; i++) {
    const a0 = (tau * i) / struts
    const a1 = (tau * (i + 0.5)) / struts
    wires.push(
      { pts: [[21 * cos(a0), -18, 21 * sin(a0)], [21 * cos(a1), 34, 21 * sin(a1)]], role: 'ink', stroke: 'fine' },
      { pts: [[21 * cos(a0 + tau / struts), -18, 21 * sin(a0 + tau / struts)], [21 * cos(a1), 34, 21 * sin(a1)]], role: 'accent', stroke: 'hairline' },
    )
  }
  return renderScene3D({ faces, wires }, { ...STUDIO, yaw: 0.48, pitch: 0.28 })
}

// 7. First-Order Catadioptric Lighthouse Fresnel Lens
function lighthouseFresnelLens(prisms: number): Mark[] {
  const faces: Face3D[] = [
    ...sphere3D([0, 0, 0], 11, 11, 11, 10, 6, { role: 'accent', cull: true }),
  ]
  for (let i = -prisms; i <= prisms; i++) {
    const y = (i * 48) / prisms
    const r = 42 - Math.abs(i) * (14 / prisms)
    faces.push(...revolvedSolid3D([[r - 3, y - 3], [r + 4, y], [r - 3, y + 3]], 16, { sweep: tau * 0.72, startAngle: 0.42, role: i === 0 ? 'accent' : 'ink', cutRole: 'accent' }))
  }
  return renderScene3D({ faces }, { ...STUDIO, yaw: 0.48, pitch: 0.24 })
}

// 8. Laboratory Three-Arm Optical Prism Spectroscope
function opticalPrismSpectroscope(arms: number): Mark[] {
  const faces: Face3D[] = [
    ...cylinder3D([0, -48, 0], [0, -14, 0], 18, 8, 12, { role: 'ink' }),
    ...cylinder3D([0, -14, 0], [0, -8, 0], 30, 30, 16, { role: 'ink', capRole: 'ink' }),
    ...extrudedPrism3D([[0, 14], [14, -10], [-14, -10]], -8, 14, { axis: 'y', role: 'accent', capRole: 'accent' }),
  ]
  for (let i = 0; i < arms; i++) {
    const a = (tau * i) / arms + 0.25
    faces.push(...cylinder3D([24 * cos(a), 3, 24 * sin(a)], [64 * cos(a), 3, 64 * sin(a)], 6, 5, 8, { role: i === 0 ? 'accent' : 'ink' }))
  }
  return renderScene3D({ faces }, { ...STUDIO, yaw: 0.45, pitch: 0.36 })
}

// 9. Concert Grand Piano Cast-Iron Harp & Rim (paired with 3D model!)
function grandPianoHarp(strings: number): Mark[] {
  const rim: Array<[number, number]> = [
    [-48, -32], [44, -32], [44, -6], [20, 6], [6, 36], [-18, 56], [-42, 48], [-48, 12],
  ]
  const faces: Face3D[] = [
    ...extrudedPrism3D(rim, -8, 12, { axis: 'y', role: 'ink', capRole: 'ink' }),
    // Raised angled lid prop
    ...extrudedPrism3D(rim, 14, 16, { axis: 'y', role: 'accent' }),
    // Three tapered legs
    ...cylinder3D([-42, -46, -24], [-42, -8, -24], 3, 4.5, 6, { role: 'ink' }),
    ...cylinder3D([36, -46, -24], [36, -8, -24], 3, 4.5, 6, { role: 'ink' }),
    ...cylinder3D([-24, -46, 40], [-24, -8, 40], 3, 4.5, 6, { role: 'ink' }),
  ]
  const wires: Wire3D[] = []
  for (let i = 0; i < strings; i++) {
    const t = i / max(1, strings - 1)
    const x = -40 + 72 * t
    const zEnd = 46 - 46 * t
    wires.push({ pts: [[x, 13, -24], [x * 0.7 - 8, 13, zEnd]], role: i % 3 === 0 ? 'accent' : 'ink', stroke: 'hairline' })
  }
  return renderScene3D({ faces, wires }, { ...STUDIO, yaw: 0.66, pitch: 0.42 })
}

// 10. Cremonese Violin Arched Spruce Top & f-Holes
function violinSpruceTop(purfling: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const body: Point[] = [
    [cx, 38], [cx + 34, 48], [cx + 42, 82], [cx + 24, 114], [cx + 48, 146], [cx + 46, 198], [cx, 214],
    [cx - 46, 198], [cx - 48, 146], [cx - 24, 114], [cx - 42, 82], [cx - 34, 48],
  ]
  marks.push(
    closedSpline(body, 'ink', { paint: 'fill', tone: 'wash' }),
    closedSpline(body, 'ink', { paint: 'stroke' }),
    // Fingerboard, bridge & tailpiece
    polyFill([[cx - 6, 14], [cx + 6, 14], [cx + 10, 112], [cx - 10, 112]], 'ink', 'deep'),
    strokeLine([[cx - 14, 138], [cx + 14, 138]], 'accent', { emphasis: true }),
    polyFill([[cx - 9, 154], [cx + 9, 154], [cx + 5, 204], [cx - 5, 204]], 'ink', 'deep'),
  )
  for (const s of [-1, 1] as const) {
    // Classic f-hole curves
    marks.push(cubicSpline([[cx + s * 18, 118], [cx + s * 24, 138], [cx + s * 30, 158]], 'accent', { emphasis: true }))
  }
  for (let i = 0; i < purfling; i++) {
    const x = cx - 4.5 + (9 * i) / max(1, purfling - 1)
    marks.push(strokeLine([[x, 14], [x, 156]], 'accent', { stroke: 'hairline' }))
  }
  return marks
}

// 11. Coiled Brass French Horn & Flared Bell
function brassFrenchHorn(coils: number): Mark[] {
  const faces: Face3D[] = [
    ...sweptTube3D(
      (t) => {
        const a = t * tau * (1.2 + coils * 0.25)
        const r = 34 + 6 * sin(t * PI)
        return [r * cos(a), r * sin(a), -10 + 18 * t]
      },
      (t) => 3.5 + 14 * Math.pow(t, 3.6),
      44,
      8,
      { role: 'accent' },
    ),
  ]
  return renderScene3D({ faces }, { ...STUDIO, yaw: 0.45, pitch: 0.3 })
}

// 12. Tenor Saxophone Conical Keywork Curve
function saxophoneConicalBody(keys: number): Mark[] {
  const curve = (t: number): Vec3 => {
    if (t < 0.65) return [-16, 56 - 140 * t, 0]
    const u = (t - 0.65) / 0.35
    const a = -PI + u * PI
    return [12 + 28 * cos(a), -35 + 32 * sin(a) + 46 * u, 0]
  }
  const faces: Face3D[] = [
    ...sweptTube3D(curve, (t) => 3 + 13 * t * t, 32, 8, { role: 'accent' }),
  ]
  for (let i = 0; i < keys; i++) {
    const y = 32 - (62 * i) / max(1, keys - 1)
    faces.push(...sphere3D([-16, y, 10], 4, 4, 2, 6, 4, { role: 'ink' }))
  }
  return renderScene3D({ faces }, { ...STUDIO, yaw: 0.44, pitch: 0.2 })
}

// 13. Concert Harp Pillar & Harmonic Soundbox Curve
function concertHarpCurve(strings: number): Mark[] {
  const marks: Mark[] = []
  // Straight column left, arched neck top, diagonal soundbox right
  const neck = Array.from({ length: 24 }, (_, i): Point => {
    const t = i / 23
    return [72 + 178 * t, 34 + 34 * sin(t * PI * 1.15) + 44 * t]
  })
  marks.push(
    strokeLine([[72, 34], [72, 212]], 'ink', { emphasis: true }),
    cubicSpline(neck, 'accent', { emphasis: true }),
    polyFill([[72, 212], [250, 112], [262, 126], [96, 218]], 'ink', 'shade'),
    strokeLine([[72, 212], [250, 112], [262, 126], [96, 218]], 'ink', { closed: true }),
  )
  for (let i = 1; i <= strings; i++) {
    const t = i / (strings + 1)
    const top = neck[Math.min(23, Math.round(t * 23))]
    const botX = 82 + 168 * t
    const botY = 208 - 94 * t
    marks.push(strokeLine([top, [botX, botY]], i % 7 === 0 ? 'accent' : 'ink', { stroke: 'hairline' }))
  }
  return marks
}

// 14. Large-Diaphragm Studio Condenser Microphone
function studioCondenserMic(rings: number): Mark[] {
  const faces: Face3D[] = [
    ...cylinder3D([0, -56, 0], [0, 8, 0], 15, 16, 14, { role: 'ink', capRole: 'accent' }),
    ...revolvedSolid3D([[16, 8], [18, 38], [12, 54], [0, 58]], 14, { role: 'accent' }),
  ]
  const wires: Wire3D[] = []
  for (let i = 0; i < rings; i++) {
    const y = 14 + (38 * i) / max(1, rings - 1)
    const r = 19 - Math.max(0, y - 34) * 0.25
    wires.push({ pts: Array.from({ length: 17 }, (_, k): Vec3 => [r * cos((tau * k) / 16), y, r * sin((tau * k) / 16)]), role: 'ink', stroke: 'hairline', closed: true })
  }
  return renderScene3D({ faces, wires }, { ...STUDIO, yaw: 0.42, pitch: 0.24 })
}

// 15. Planar Magnetic Open-Back Headphone Driver
function planarHeadphoneDriver(traces: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  marks.push(
    { kind: 'circle', center: [cx, cy], radius: 88, role: 'ink', paint: 'fill', tone: 'mist' },
    { kind: 'circle', center: [cx, cy], radius: 88, role: 'ink' },
    { kind: 'circle', center: [cx, cy], radius: 74, role: 'ink', stroke: 'fine' },
  )
  // Serpentine etched voice-coil diaphragm trace inside magnetic bar slots
  const dx = 112 / traces
  const tracePts: Point[] = []
  for (let i = 0; i < traces; i++) {
    const x = cx - 56 + (i + 0.5) * dx
    const h = Math.sqrt(Math.max(100, 68 * 68 - (x - cx) * (x - cx)))
    if (i % 2 === 0) tracePts.push([x, cy - h], [x, cy + h])
    else tracePts.push([x, cy + h], [x, cy - h])
    marks.push(strokeLine([[x + dx * 0.5, cy - h], [x + dx * 0.5, cy + h]], 'ink', { stroke: 'hairline', dash: 'dashed' }))
  }
  marks.push(strokeLine(tracePts, 'accent', { stroke: 'fine' }))
  return marks
}

// 16. Audiophile Direct-Drive Turntable & Gimbaled Tonearm
function audiophileTurntable(grooves: number): Mark[] {
  const faces: Face3D[] = [
    ...box3D([0, -14, 0], [116, 14, 88], { role: 'ink', topRole: 'ink' }),
    ...cylinder3D([-14, -7, 0], [-14, 4, 0], 36, 36, 20, { role: 'ink', capRole: 'accent' }),
    ...cylinder3D([40, -7, -26], [40, 12, -26], 8, 8, 10, { role: 'accent' }),
    ...sweptTube3D((t) => [40 - 30 * t - 8 * sin(t * PI), 10, -26 + 52 * t], () => 2, 14, 5, { role: 'accent' }),
  ]
  const wires: Wire3D[] = []
  for (let i = 1; i <= grooves; i++) {
    const r = 10 + (24 * i) / grooves
    wires.push({ pts: Array.from({ length: 19 }, (_, k): Vec3 => [-14 + r * cos((tau * k) / 18), 5, r * sin((tau * k) / 18)]), role: 'ink', stroke: 'hairline', closed: true })
  }
  return renderScene3D({ faces, wires }, { ...STUDIO, yaw: 0.48, pitch: 0.46 })
}

// 17. Studio Reel-to-Reel Magnetic Tape Deck
function reelToReelTapeDeck(spokes: number): Mark[] {
  const marks: Mark[] = []
  const deck: Point[] = [[36, 24], [284, 24], [284, 218], [36, 218]]
  marks.push(polyFill(deck, 'ink', 'mist'), strokeLine(deck, 'ink', { closed: true }))
  for (const cx of [104, 216]) {
    marks.push(
      { kind: 'circle', center: [cx, 92], radius: 48, role: 'ink', paint: 'fill', tone: 'wash' },
      { kind: 'circle', center: [cx, 92], radius: 48, role: 'ink' },
      { kind: 'circle', center: [cx, 92], radius: 14, role: 'accent', paint: 'fill', tone: 'shade' },
    )
    for (let i = 0; i < spokes; i++) {
      const a = (tau * i) / spokes
      marks.push(strokeLine([[cx + 14 * cos(a), 92 + 14 * sin(a)], [cx + 46 * cos(a), 92 + 46 * sin(a)]], 'ink', { stroke: 'fine' }))
    }
  }
  // Tape path over tension rollers & magnetic head block
  marks.push(
    strokeLine([[62, 114], [74, 178], [160, 190], [246, 178], [258, 114]], 'accent', { emphasis: true }),
    polyFill([[144, 174], [176, 174], [176, 198], [144, 198]], 'accent', 'shade'),
    dotMark([74, 178], 5, 'ink', 'deep'),
    dotMark([246, 178], 5, 'ink', 'deep'),
  )
  return marks
}

// 18. Deep-Sea Mark V Brass Diving Helmet
function markVDivingHelmet(bolts: number): Mark[] {
  const faces: Face3D[] = [
    ...sphere3D([0, 12, 0], 34, 36, 34, 14, 8, { role: 'ink', cull: true }),
    // Breastplate corselet collar + grilled front & side viewports
    ...revolvedSolid3D([[36, -22], [52, -36], [52, -42], [28, -28]], 16, { role: 'accent' }),
    ...cylinder3D([0, 12, 28], [0, 12, 42], 14, 12, 12, { role: 'accent', capRole: 'accent' }),
    ...cylinder3D([28, 12, 0], [40, 12, 0], 11, 10, 10, { role: 'ink' }),
    ...cylinder3D([-28, 12, 0], [-40, 12, 0], 11, 10, 10, { role: 'ink' }),
  ]
  const wires: Wire3D[] = []
  for (let i = 0; i < bolts; i++) {
    const a = (tau * i) / bolts
    wires.push({ pts: [[44 * cos(a), -30, 44 * sin(a)], [44 * cos(a), -24, 44 * sin(a)]], role: 'ink', stroke: 'fine' })
  }
  return renderScene3D({ faces, wires }, { ...STUDIO, yaw: -0.45, pitch: 0.24 })
}

// 19. Nautical Brass Binnacle Compass & Kelvin Spheres
function nauticalBinnacleCompass(ticks: number): Mark[] {
  const faces: Face3D[] = [
    ...cylinder3D([0, -54, 0], [0, 12, 0], 18, 14, 14, { role: 'ink' }),
    ...sphere3D([0, 26, 0], 20, 18, 20, 12, 8, { role: 'accent', cull: true }),
    // Paired iron quadrantal compensator Kelvin spheres
    ...cylinder3D([-38, 18, 0], [38, 18, 0], 3, 3, 6, { role: 'ink' }),
    ...sphere3D([-42, 18, 0], 11, 11, 11, 10, 6, { role: 'ink', cull: true }),
    ...sphere3D([42, 18, 0], 11, 11, 11, 10, 6, { role: 'ink', cull: true }),
  ]
  const wires: Wire3D[] = []
  for (let i = 0; i < ticks; i++) {
    const a = (tau * i) / ticks
    wires.push({ pts: [[14 * cos(a), 14, 14 * sin(a)], [19 * cos(a), 14, 19 * sin(a)]], role: 'accent', stroke: 'hairline' })
  }
  return renderScene3D({ faces, wires }, { ...STUDIO, yaw: 0.45, pitch: 0.26 })
}

// 20. Precision Analytical Knife-Edge Balance Scale
function analyticalBalanceScale(tilt: number): Mark[] {
  const ang = (tilt - 3) * 0.08
  const lx = -58 * cos(ang), ly = 26 - 58 * sin(ang)
  const rx = 58 * cos(ang), ry = 26 + 58 * sin(ang)
  const faces: Face3D[] = [
    ...box3D([0, -52, 0], [92, 10, 38], { role: 'ink' }),
    ...cylinder3D([0, -47, 0], [0, 30, 0], 6, 4, 10, { role: 'ink', capRole: 'accent' }),
    ...cylinder3D([lx, ly, 0], [rx, ry, 0], 3.2, 3.2, 8, { role: 'accent' }),
    ...cylinder3D([lx, ly - 44, 0], [lx, ly - 40, 0], 18, 18, 12, { role: 'accent' }),
    ...cylinder3D([rx, ry - 44, 0], [rx, ry - 40, 0], 18, 18, 12, { role: 'accent' }),
  ]
  const wires: Wire3D[] = [
    { pts: [[lx, ly, 0], [lx - 14, ly - 40, 0]], role: 'ink', stroke: 'hairline' },
    { pts: [[lx, ly, 0], [lx + 14, ly - 40, 0]], role: 'ink', stroke: 'hairline' },
    { pts: [[rx, ry, 0], [rx - 14, ry - 40, 0]], role: 'ink', stroke: 'hairline' },
    { pts: [[rx, ry, 0], [rx + 14, ry - 40, 0]], role: 'ink', stroke: 'hairline' },
  ]
  return renderScene3D({ faces, wires }, { ...STUDIO, yaw: 0.36, pitch: 0.18 })
}

// 21. Antique Brass Celestial Armillary Sphere (paired with 3D model!)
function brassArmillarySphere(rings: number): Mark[] {
  const faces: Face3D[] = [
    ...cylinder3D([0, -68, 0], [0, -54, 0], 28, 16, 14, { role: 'ink' }),
    ...sphere3D([0, 0, 0], 10, 10, 10, 10, 6, { role: 'accent', cull: true }),
    ...cylinder3D([-42, -32, 0], [42, 32, 0], 2, 2, 6, { role: 'accent' }),
  ]
  for (let i = 0; i < rings; i++) {
    const a0 = (PI * i) / rings
    const r = 46 - (i % 2) * 5
    faces.push(
      ...sweptTube3D(
        (t) => {
          const b = t * tau
          return [r * cos(b) * cos(a0), r * sin(b), r * cos(b) * sin(a0)]
        },
        () => 2.2,
        24,
        5,
        { closed: true, role: i === 0 ? 'accent' : 'ink' },
      ),
    )
  }
  return renderScene3D({ faces }, { ...STUDIO, yaw: 0.52, pitch: 0.32 })
}

// 22. Brass Surveyor's Transit Theodolite
function surveyorTheodolite(legs: number): Mark[] {
  const faces: Face3D[] = [
    ...cylinder3D([0, -14, 0], [0, -6, 0], 26, 26, 14, { role: 'ink' }),
    ...box3D([-18, 12, 0], [5, 36, 10], { role: 'ink' }),
    ...box3D([18, 12, 0], [5, 36, 10], { role: 'ink' }),
    ...cylinder3D([0, 22, -32], [0, 22, 32], 7, 5.5, 12, { role: 'accent', capRole: 'accent' }),
  ]
  for (let i = 0; i < legs; i++) {
    const a = (tau * i) / legs + PI / 6
    faces.push(...cylinder3D([18 * cos(a), -14, 18 * sin(a)], [44 * cos(a), -64, 44 * sin(a)], 3.2, 2, 6, { role: 'ink' }))
  }
  return renderScene3D({ faces }, { ...STUDIO, yaw: 0.58, pitch: 0.24 })
}

// 23. Curta Handheld Cylindrical Mechanical Calculator
function curtaMechanicalCalculator(sliders: number): Mark[] {
  const faces: Face3D[] = [
    ...cylinder3D([0, -48, 0], [0, 26, 0], 24, 24, 16, { role: 'ink', capRole: 'accent' }),
    ...cylinder3D([0, 26, 0], [0, 38, 0], 26, 26, 16, { role: 'accent' }),
    ...cylinder3D([0, 38, 0], [0, 52, 0], 5, 5, 8, { role: 'ink' }),
    ...box3D([14, 52, 0], [28, 4, 6], { role: 'accent' }),
    ...cylinder3D([26, 52, 0], [26, 66, 0], 4, 3.5, 8, { role: 'accent' }),
  ]
  for (let i = 0; i < sliders; i++) {
    const a = -1.2 + (2.4 * i) / max(1, sliders - 1)
    const y = -28 + (i % 4) * 14
    faces.push(...box3D([25 * sin(a), y, 25 * cos(a)], [4, 6, 4], { role: 'accent' }))
  }
  return renderScene3D({ faces }, { ...STUDIO, yaw: -0.45, pitch: 0.26 })
}

// 24. Cutaway Spherical Astrophotography Schmidt Camera
function schmidtAstroCamera(rays: number): Mark[] {
  const faces: Face3D[] = [
    ...revolvedSolid3D([[30, -52], [32, 52]], 14, { axis: 'x', sweep: tau * 0.65, startAngle: 0.5, cutRole: 'accent' }),
    ...revolvedSolid3D([[0, -50], [28, -44], [28, -50], [0, -54]], 14, { axis: 'x', role: 'accent' }),
    ...box3D([0, 0, 0], [10, 14, 14], { role: 'accent' }),
  ]
  const wires: Wire3D[] = []
  for (let i = 0; i < rays; i++) {
    const a = (tau * i) / rays
    wires.push({ pts: [[68, 22 * cos(a), 22 * sin(a)], [-44, 22 * cos(a), 22 * sin(a)], [0, 0, 0]], role: i % 2 === 0 ? 'accent' : 'ink', stroke: 'hairline' })
  }
  return renderScene3D({ faces, wires }, { ...STUDIO, yaw: 0.56, pitch: 0.28 })
}

// 25. Precision Geodesic Planetarium Star-Ball Projector
function planetariumStarProjector(lenses: number): Mark[] {
  const faces: Face3D[] = [
    ...box3D([0, -58, 0], [56, 8, 38], { role: 'ink' }),
    ...cylinder3D([0, -54, 0], [0, -14, 0], 6, 4, 8, { role: 'ink' }),
    ...cylinder3D([-34, 16, 0], [34, 16, 0], 7, 7, 10, { role: 'accent' }),
    ...geodesicSphere3D([-42, 16, 0], 22, 1, { role: 'ink' }),
    ...geodesicSphere3D([42, 16, 0], 22, 1, { role: 'ink' }),
  ]
  const wires: Wire3D[] = []
  for (let i = 0; i < lenses; i++) {
    const a = (tau * i) / lenses
    wires.push({ pts: [[42 + 22 * cos(a), 16 + 22 * sin(a), 0], [42 + 46 * cos(a), 16 + 46 * sin(a), 16 * sin(a * 2)]], role: 'accent', stroke: 'hairline', dash: 'dotted' })
  }
  return renderScene3D({ faces, wires }, { ...STUDIO, yaw: 0.48, pitch: 0.24 })
}

export const STUDIO_OPTICS_ART_STUDIES: readonly Study[] = [
  objStudy('rangefinder-camera-cutaway', '35mm rangefinder camera cutaway', 'Electronics', ['optics', 'photography'], ['Leica rangefinder', '35mm camera', 'lens cutaway'], 'Cutaway precision 35mm rangefinder camera exposing stacked spherical optical elements inside a machined metal barrel.', 'Machined body, top dials and cutaway barrel housing N internal glass lens elements.', ['Lens elements', 3, 5, 7], rangefinderCamera),
  objStudy('anamorphic-cinema-lens', 'Anamorphic cinema prime lens', 'Physics', ['optics', 'photography'], ['anamorphic lens', 'cinema prime', 'cylindrical elements'], 'Longitudinal cutaway of a cinema anamorphic prime barrel displaying staggered focusing and squeeze optical groups.', '245° cutaway stepped cinema barrel enclosing N concentric glass lens groups.', ['Optical groups', 4, 7, 10], anamorphicCinemaLens),
  objStudy('porro-prism-binoculars', 'Porro-prism folded binoculars', 'Physics', ['optics', 'astronomy'], ['Porro prism', 'binoculars', 'folded optical path'], 'Dual objective barrels folding collimated light four times through offset Porro prisms to erect the image at the eyepieces.', 'Paired objective tubes, prism housings, bridge axle and N folded optical ray paths.', ['Optical rays', 2, 3, 5], porroPrismBinoculars),
  objStudy('slr-pentaprism-viewfinder', 'SLR pentaprism reflex cutaway', 'Physics', ['optics', 'photography'], ['SLR camera', 'pentaprism', 'reflex mirror'], 'Cross-sectional single-lens-reflex optical path bouncing lens rays off a 45-degree mirror through a roof pentaprism to the eye.', 'Lens barrel, 45° mirror, pentagonal roof prism, sensor plane and N traced optical rays.', ['Traced rays', 2, 3, 5], slrPentaprismViewfinder),
  objStudy('laboratory-microscope', 'Binocular laboratory microscope', 'Physics', ['optics', 'biomedical'], ['compound microscope', 'turret objectives', 'binocular head'], 'Shaded 3D compound biological microscope with C-arm frame, mechanical specimen stage and rotating multi-objective nosepiece.', 'Shaded base, curved arm, dual eyepieces and a nosepiece carrying N objective barrels.', ['Objectives', 3, 4, 5], laboratoryMicroscope),
  objStudy('dobsonian-truss-telescope', 'Truss-tube Dobsonian reflector', 'Physics', ['optics', 'astronomy'], ['Dobsonian', 'truss reflector', 'Newtonian telescope'], 'Open Serrurier-truss astronomical reflector pairing a low-center-of-gravity mirror rocker box with a lightweight upper cage.', 'Rocker base, primary mirror drum, upper focuser ring and N triangulated truss pairs.', ['Truss pairs', 4, 6, 8], dobsonianTrussTelescope),
  objStudy('lighthouse-fresnel-lens', 'Lighthouse catadioptric Fresnel', 'Physics', ['optics', 'marine'], ['Fresnel beehive', 'catadioptric lens', 'lighthouse optics'], 'Cutaway first-order glass Fresnel lighthouse lens ringing a central lamp with concentric stepped refracting prisms.', 'Cutaway barrel of 2N+1 concentric triangular glass prism rings around a central lamp sphere.', ['Prism tiers', 3, 5, 7], lighthouseFresnelLens),
  objStudy('optical-prism-spectroscope', 'Three-arm prism spectroscope', 'Physics', ['optics', 'metrology'], ['spectroscope', 'goniometer', 'dispersing prism'], 'Precision laboratory goniometer centering a triangular dispersing glass prism between collimating and viewing telescope arms.', 'Circular vernier stage, central triangular glass prism and N radial optical tubes.', ['Optical arms', 2, 3, 4], opticalPrismSpectroscope),
  objStudy('grand-piano-harp', 'Concert grand piano & harp', 'Illustration', ['acoustics', 'music'], ['grand piano', 'cast-iron harp', 'piano strings'], 'Shaded 3D concert grand piano rim with raised lid exposing the fanned overstrung cast-iron harp and bridge.', 'Curved S-rim body, raised lid, three legs and N converging steel string courses.', ['String courses', 10, 16, 24], grandPianoHarp),
  objStudy('violin-spruce-top', 'Cremonese violin & f-holes', 'Illustration', ['acoustics', 'music'], ['Stradivarius', 'violin', 'f-holes'], 'Symmetric luthiery plate of an arched spruce violin soundboard highlighting its C-bouts, carved f-holes, bridge and strings.', 'Closed spline violin body with fingerboard, bridge, tailpiece, paired f-holes and N strings.', ['Strings', 4, 4, 6], violinSpruceTop),
  objStudy('brass-french-horn', 'Coiled brass French horn', 'Illustration', ['acoustics', 'music'], ['French horn', 'exponential bell', 'brass tubing'], 'Shaded 3D exponentially flaring brass horn coiling around a central bore via parallel-transported tubing.', 'Bishop-swept 3D coiled brass tubing flaring smoothly into an exponential acoustic bell.', ['Tube coils', 2, 4, 6], brassFrenchHorn),
  objStudy('saxophone-conical-body', 'Conical brass saxophone curve', 'Illustration', ['acoustics', 'music'], ['tenor sax', 'conical bore', 'keywork'], 'J-curved conical brass woodwind body studded with tone-hole pearl key cups leading into an upturned bell.', 'Bishop-swept conical brass bore fitted with N aligned tone-hole key cups.', ['Tone keys', 5, 8, 11], saxophoneConicalBody),
  objStudy('concert-harp-curve', 'Concert pedal harp harmonic curve', 'Illustration', ['acoustics', 'music'], ['concert harp', 'harmonic neck', 'string resonance'], 'Double-action concert harp uniting a straight fluted pillar, logarithmic harmonic neck curve and angled spruce soundbox.', 'Vertical column, harmonic neck spline, tapered soundbox and N graduated strings.', ['Harp strings', 12, 18, 26], concertHarpCurve),
  objStudy('studio-condenser-mic', 'Large-diaphragm condenser mic', 'Electronics', ['acoustics', 'audio'], ['condenser microphone', 'U47', 'studio mic'], 'Cylindrical studio condenser microphone crowned by a wire-mesh headbasket shielding its gold-sputtered transducer capsule.', 'Machined body cylinder topped by a revolved capsule dome and N horizontal grille rings.', ['Grille rings', 4, 7, 10], studioCondenserMic),
  objStudy('planar-headphone-driver', 'Planar magnetic audio driver', 'Electronics', ['acoustics', 'audio'], ['orthodynamic', 'planar headphone', 'isodynamic'], 'Ultra-thin diaphragm etched with a continuous serpentine conductor trace suspended between parallel neodymium bar magnets.', 'Circular acoustic housing enclosing N serpentine voice-coil traces and dashed magnet bars.', ['Conductor traces', 6, 10, 14], planarHeadphoneDriver),
  objStudy('audiophile-turntable', 'Direct-drive turntable & tonearm', 'Electronics', ['acoustics', 'mechanics'], ['vinyl turntable', 'S-tonearm', 'record player'], 'Heavy plinth direct-drive vinyl deck with machined platter, concentric record grooves and gimbaled S-curved tonearm.', 'Shaded plinth, platter disc, N vinyl groove rings and a Bishop-swept S-tonearm.', ['Vinyl grooves', 4, 7, 10], audiophileTurntable),
  objStudy('reel-to-reel-tape-deck', 'Studio reel-to-reel tape deck', 'Electronics', ['acoustics', 'audio'], ['analog tape', 'open reel', 'magnetic recorder'], 'Classic mastering open-reel magnetic tape transport threading quarter-inch oxide tape from twin precision hubs across a head block.', 'Twin spoked aluminum reels threading magnetic tape over tension rollers and a central head block.', ['Reel spokes', 3, 6, 9], reelToReelTapeDeck),
  objStudy('mark-v-diving-helmet', 'Mark V brass diving helmet', 'Illustration', ['marine', 'pressure'], ['diving helmet', 'Mark V', 'copper corselet'], 'Iconic deep-sea brass diving bonnet with flared breastplate corselet and protruding grilled optical viewports.', 'Shaded bonnet dome, revolved corselet collar, three optical ports and N perimeter brail bolts.', ['Corselet bolts', 8, 12, 16], markVDivingHelmet),
  objStudy('nautical-binnacle-compass', 'Nautical binnacle & Kelvin spheres', 'Illustration', ['marine', 'navigation'], ['ship binnacle', 'Kelvin spheres', 'magnetic compass'], 'Pedestal brass ship’s binnacle flanked by paired soft-iron Kelvin spheres compensating for steel-hull magnetic deviation.', 'Pedestal stand, compass dome, twin flanking iron spheres and N compass-card graduations.', ['Card ticks', 8, 16, 24], nauticalBinnacleCompass),
  objStudy('analytical-balance-scale', 'Knife-edge analytical balance', 'Physics', ['metrology', 'mechanics'], ['beam balance', 'lab scale', 'knife edge'], 'High-precision central-pillar laboratory beam balance suspending dual weighing pans across adjustable equilibrium tilt.', 'Pedestal pillar, tilting central beam and suspended dual circular pans.', ['Beam tilt', 1, 3, 5], analyticalBalanceScale),
  objStudy('brass-armillary-sphere', 'Brass celestial armillary sphere', 'Illustration', ['astronomy', 'horology'], ['armillary sphere', 'celestial rings', 'equatorial sphere'], 'Nested graduated celestial meridian and ecliptic brass rings mounted on an inclined polar axis around a central Earth globe.', 'Pedestal base carrying N tilted swept celestial rings around an axial central globe.', ['Celestial rings', 3, 5, 7], brassArmillarySphere),
  objStudy('surveyor-theodolite', 'Surveyor’s transit theodolite', 'Illustration', ['optics', 'metrology'], ['theodolite', 'transit level', 'geodesy'], 'Tripod-mounted precision optical transit measuring horizontal and vertical triangulation angles for geodetic surveying.', 'Horizontal vernier plate, dual yoke standards, pivoting telescope barrel and N tripod legs.', ['Tripod legs', 3, 3, 4], surveyorTheodolite),
  objStudy('curta-mechanical-calculator', 'Curta cylindrical calculator', 'Algorithms', ['horology', 'computing'], ['Curta', 'pepper grinder calculator', 'stepped drum'], 'Palm-sized hand-cranked stepped-drum mechanical calculator setting digits via vertical body sliders and top rotary crank.', 'Cylindrical stepped-drum housing, top carriage crank and N vertical digit-setting sliders.', ['Digit sliders', 6, 8, 11], curtaMechanicalCalculator),
  objStudy('schmidt-astro-camera', 'Schmidt wide-field astro camera', 'Physics', ['optics', 'astronomy'], ['Schmidt camera', 'corrector plate', 'wide-field mirror'], 'Cutaway fast-focal-ratio catadioptric astrograph focusing wide-field starlight off a spherical primary onto an internal focal plane.', 'Cutaway tube, primary spherical mirror, internal detector block and N converging starlight rays.', ['Starlight rays', 4, 8, 12], schmidtAstroCamera),
  objStudy('planetarium-star-projector', 'Zeiss dumbbell star projector', 'Physics', ['optics', 'astronomy'], ['planetarium projector', 'star ball', 'Zeiss dome'], 'Iconic twin-hemisphere geodesic dumbbell planetarium projector casting thousands of artificial star fields across a dark dome.', 'Pedestal yoke mounting twin geodesic projection star-balls emitting N dotted starlight beams.', ['Projection beams', 6, 10, 14], planetariumStarProjector),
]
