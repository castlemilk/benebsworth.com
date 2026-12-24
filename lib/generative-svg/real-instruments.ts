import type { Mark, Point, Study } from './definition'
import { clampPoint, dotMark, polyFill, strokeLine, type Vec3 } from './engraving'
import {
  box3D,
  cylinder3D,
  extrudedPrism3D,
  hatchPolygon2D,
  renderScene3D,
  revolvedSolid3D,
  sphere3D,
  sweptTube3D,
  type Dot3D,
  type Face3D,
  type Wire3D,
} from './realism'

const { PI, cos, sin, max } = Math
const tau = 2 * PI

function instrStudy(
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
    tags: ['instruments', 'precision', 'realistic', ...tags],
    aliases,
    parameters: [{ key: 'detail', label, min: minV, max: maxV, step: 1, initial }],
    model: ({ detail }) => ({ marks: draw(detail) }),
  }
}

// 1. 3D Shaded Horological Tourbillon Cage Escapement (paired with 3D model!)
function tourbillonEscapement(spokes: number): Mark[] {
  const faces: Face3D[] = [
    ...sweptTube3D((t) => [48 * cos(t * tau), 14, 48 * sin(t * tau)], () => 3.6, 22, 6, { closed: true, role: 'ink' }),
    ...sweptTube3D((t) => [48 * cos(t * tau), -14, 48 * sin(t * tau)], () => 3.6, 22, 6, { closed: true, role: 'ink' }),
    ...cylinder3D([0, -24, 0], [0, 24, 0], 7, 7, 10, { role: 'accent', capRole: 'accent' }),
  ]
  const wires: Wire3D[] = []
  for (let i = 0; i < spokes; i++) {
    const a = (tau * i) / spokes
    faces.push(...cylinder3D([48 * cos(a), -14, 48 * sin(a)], [48 * cos(a), 14, 48 * sin(a)], 2.8, 2.8, 6, { role: 'accent' }))
    wires.push({ pts: [[0, 14, 0], [48 * cos(a), 14, 48 * sin(a)]], role: 'ink', stroke: 'fine' })
  }
  // Spiral hairspring inside cage
  wires.push({
    pts: Array.from({ length: 40 }, (_, i): Vec3 => {
      const t = i / 39
      const a = t * tau * 3.5
      const r = 8 + 26 * t
      return [r * cos(a), 0, r * sin(a)]
    }),
    role: 'accent',
    stroke: 'fine',
  })
  return renderScene3D({ faces, wires }, { yaw: 0.48, pitch: 0.48 })
}

// 2. Brass Maritime Sextant Arc & Vernier Index Arm
function maritimeSextantArc(ticks: number): Mark[] {
  const marks: Mark[] = []
  const px = 160
  const py = 36
  const R = 166
  // 60° arc sector
  const arcOut = Array.from({ length: 24 }, (_, i): Point => {
    const a = PI * 0.32 + (PI * 0.36 * i) / 23
    return [px + R * cos(a), py + R * sin(a)]
  })
  const arcIn = Array.from({ length: 24 }, (_, i): Point => {
    const a = PI * 0.68 - (PI * 0.36 * i) / 23
    return [px + (R - 18) * cos(a), py + (R - 18) * sin(a)]
  })
  marks.push(
    polyFill([...arcOut, ...arcIn], 'ink', 'wash'),
    strokeLine([...arcOut, ...arcIn], 'ink', { closed: true }),
    strokeLine([[px, py], arcOut[0]], 'ink'),
    strokeLine([[px, py], arcOut[arcOut.length - 1]], 'ink'),
    // Movable vernier index arm & horizon mirror
    strokeLine([[px, py], [px + (R + 6) * cos(PI * 0.46), py + (R + 6) * sin(PI * 0.46)]], 'accent', { emphasis: true }),
    dotMark([px, py], 8, 'accent', 'shade'),
    strokeLine([[86, 108], [176, 108]], 'ink', { stroke: 'fine' }),
  )
  for (let i = 0; i <= ticks; i++) {
    const a = PI * 0.33 + (PI * 0.34 * i) / ticks
    marks.push(strokeLine([[px + (R - 16) * cos(a), py + (R - 16) * sin(a)], [px + R * cos(a), py + R * sin(a)]], i % 5 === 0 ? 'accent' : 'ink', { stroke: 'hairline' }))
  }
  return marks
}

// 3. Three-Axis Mechanical Gyroscope Gimbal Assembly
function mechanicalGyroGimbal(rings: number): Mark[] {
  const faces: Face3D[] = [
    ...cylinder3D([0, -28, 0], [0, 28, 0], 4, 4, 8, { role: 'accent' }),
    ...cylinder3D([0, -6, 0], [0, 6, 0], 26, 26, 16, { role: 'accent', capRole: 'accent' }),
  ]
  for (let i = 0; i < rings; i++) {
    const r = 36 + i * 11
    faces.push(
      ...sweptTube3D(
        (t) => {
          const a = t * tau
          if (i % 3 === 0) return [r * cos(a), r * sin(a), 0]
          if (i % 3 === 1) return [r * cos(a), 0, r * sin(a)]
          return [0, r * cos(a), r * sin(a)]
        },
        () => 2.6,
        24,
        5,
        { closed: true, role: i === rings - 1 ? 'ink' : 'accent' },
      ),
    )
  }
  return renderScene3D({ faces }, { yaw: 0.56, pitch: 0.36 })
}

// 4. Planispheric Brass Astrolabe Rete & Tympanum
function brassAstrolabeRete(arcs: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 126
  const R = 88
  marks.push(
    { kind: 'circle', center: [cx, cy], radius: R, role: 'ink', paint: 'fill', tone: 'mist' },
    { kind: 'circle', center: [cx, cy], radius: R, role: 'ink' },
    { kind: 'circle', center: [cx, cy], radius: R - 10, role: 'ink', stroke: 'fine' },
    // Suspension throne ring at top
    { kind: 'circle', center: [cx, 24], radius: 10, role: 'accent', stroke: 'fine' },
    // Eccentric ecliptic zodiac ring on rete
    { kind: 'circle', center: [cx, cy - 16], radius: 46, role: 'accent', stroke: 'fine' },
    // Rotating alidade rule
    strokeLine([[cx - 72, cy + 44], [cx + 72, cy - 44]], 'accent', { emphasis: true }),
    dotMark([cx, cy], 4.5, 'accent', 'deep'),
  )
  for (let i = 1; i <= arcs; i++) {
    const r = 18 + (i * 54) / arcs
    const yOff = 24 - i * 4
    if (cy - yOff - r >= 16 && cy - yOff + r <= 224) {
      marks.push({ kind: 'circle', center: [cx, cy - yOff], radius: r, role: 'ink', stroke: 'hairline', dash: 'dotted' })
    }
  }
  return marks
}

// 5. Geared Heliocentric Mechanical Clockwork Orrery
function clockworkOrrery(planets: number): Mark[] {
  const faces: Face3D[] = [
    ...cylinder3D([0, -44, 0], [0, -28, 0], 46, 42, 16, { role: 'ink', capRole: 'ink' }),
    ...cylinder3D([0, -28, 0], [0, 22, 0], 5, 5, 8, { role: 'accent' }),
    ...sphere3D([0, 28, 0], 14, 14, 14, 10, 6, { role: 'accent' }),
  ]
  for (let i = 0; i < planets; i++) {
    const a = (tau * i) / planets + 0.4
    const r = 24 + i * 11
    const y = -22 + i * 6
    faces.push(
      ...cylinder3D([0, y, 0], [r * cos(a), y, r * sin(a)], 2, 2, 5, { role: 'ink' }),
      ...cylinder3D([r * cos(a), y, r * sin(a)], [r * cos(a), 24, r * sin(a)], 1.8, 1.8, 5, { role: 'ink' }),
      ...sphere3D([r * cos(a), 28, r * sin(a)], 4 + (i % 3) * 1.8, 4 + (i % 3) * 1.8, 4 + (i % 3) * 1.8, 8, 5, { role: i % 2 === 0 ? 'ink' : 'accent' }),
    )
  }
  return renderScene3D({ faces }, { yaw: 0.48, pitch: 0.34 })
}

// 6. Precision Vernier Caliper Sliding Jaws
function vernierCaliperJaws(opening: number): Mark[] {
  const marks: Mark[] = []
  const jawX = 74 + opening * 18
  // Fixed beam & fixed jaw
  const beam: Point[] = [[30, 86], [296, 86], [296, 114], [58, 114], [58, 186], [30, 152]]
  const slider: Point[] = [[jawX, 82], [jawX + 52, 82], [jawX + 52, 118], [jawX + 20, 118], [jawX + 20, 152], [jawX, 186]]
  marks.push(
    polyFill(beam, 'ink', 'wash'), strokeLine(beam, 'ink', { closed: true }),
    polyFill(slider, 'accent', 'wash'), strokeLine(slider, 'accent', { closed: true }),
    // Measured cylinder nestled between jaws
    { kind: 'circle', center: [(58 + jawX) * 0.5, 146], radius: Math.max(6, (jawX - 58) * 0.48), role: 'accent', paint: 'fill', tone: 'mist' },
  )
  for (let i = 0; i < 24; i++) {
    const x = 66 + i * 9.5
    marks.push(strokeLine([[x, 86], [x, i % 5 === 0 ? 102 : 95]], 'ink', { stroke: 'hairline' }))
  }
  return marks
}

// 7. Precision Outside Micrometer Screw Gauge
function micrometerScrewGauge(gap: number): Mark[] {
  const marks: Mark[] = []
  const cFrame: Point[] = [[44, 108], [44, 156], [96, 208], [156, 208], [186, 166], [186, 108], [164, 108], [164, 156], [136, 184], [104, 184], [68, 148], [68, 108]]
  const spindleX = 114 + gap * 7
  marks.push(
    polyFill(cFrame, 'ink', 'wash'), strokeLine(cFrame, 'ink', { closed: true }),
    polyFill([[68, 110], [92, 110], [92, 128], [68, 128]], 'ink', 'deep'),
    polyFill([[spindleX, 112], [224, 112], [224, 126], [spindleX, 126]], 'accent', 'shade'),
    polyFill([[224, 102], [286, 102], [286, 136], [224, 136]], 'ink', 'shade'),
    ...hatchPolygon2D([[258, 102], [286, 102], [286, 136], [258, 136]], PI / 4, 5, 'accent', 'hairline'),
    strokeLine([[224, 102], [286, 102], [286, 136], [224, 136]], 'ink', { closed: true }),
  )
  return marks
}

// 8. Rotating-Drum Mechanical Seismograph Recorder
function mechanicalSeismograph(waves: number): Mark[] {
  const faces: Face3D[] = [
    ...cylinder3D([-52, -14, 0], [42, -14, 0], 24, 24, 16, { role: 'ink', capRole: 'accent' }),
    ...box3D([62, 12, 0], [16, 62, 16], { role: 'ink' }),
    ...cylinder3D([54, 34, 0], [0, 12, 0], 2.5, 2, 6, { role: 'accent' }),
    ...sphere3D([18, 20, 0], 10, 10, 10, 8, 5, { role: 'accent' }),
  ]
  const wires: Wire3D[] = [
    {
      pts: Array.from({ length: 48 }, (_, i): Vec3 => {
        const t = i / 47
        const x = -48 + 86 * t
        const amp = Math.exp(-(((t - 0.5) / 0.22) ** 2)) * 9 * sin(t * PI * waves * 3)
        return [x, 11, amp]
      }),
      role: 'accent',
      stroke: 'fine',
      emphasis: true,
    },
  ]
  return renderScene3D({ faces, wires }, { yaw: 0.48, pitch: 0.36 })
}

// 9. Aneroid Barometer Corrugated Vacuum Capsule
function aneroidBarometerCapsule(corrugations: number): Mark[] {
  const profile: Array<[number, number]> = [[0, 18]]
  for (let i = 1; i <= corrugations; i++) {
    const r = (46 * i) / corrugations
    profile.push([r - 2, 18 + (i % 2 === 0 ? 4 : -4)])
  }
  profile.push([48, 0], [46, -16], [0, -18])
  const faces: Face3D[] = [
    ...revolvedSolid3D(profile, 18, { sweep: tau * 0.72, startAngle: 0.45, cutRole: 'accent' }),
    ...cylinder3D([0, 18, 0], [0, 44, 0], 3, 3, 6, { role: 'accent' }),
    ...box3D([22, 42, 0], [48, 3, 5], { role: 'accent' }),
  ]
  return renderScene3D({ faces }, { yaw: 0.46, pitch: 0.34 })
}

// 10. Automotive Mechanical Differential Bevel Spider
function bevelDifferentialSpider(teeth: number): Mark[] {
  const faces: Face3D[] = [
    // Left & right axle shafts + side bevel gears
    ...cylinder3D([-72, 0, 0], [-20, 0, 0], 6, 6, 8, { role: 'ink' }),
    ...cylinder3D([20, 0, 0], [72, 0, 0], 6, 6, 8, { role: 'ink' }),
    ...revolvedSolid3D([[24, -26], [16, -14], [12, -14], [12, -26]], teeth, { axis: 'x', role: 'accent' }),
    ...revolvedSolid3D([[12, 14], [16, 14], [24, 26], [12, 26]], teeth, { axis: 'x', role: 'accent' }),
    // Top & bottom spider pinions
    ...revolvedSolid3D([[18, 22], [11, 12], [7, 12], [7, 22]], teeth, { axis: 'y', role: 'ink' }),
    ...revolvedSolid3D([[7, -12], [11, -12], [18, -22], [7, -22]], teeth, { axis: 'y', role: 'ink' }),
    ...cylinder3D([0, -28, 0], [0, 28, 0], 4, 4, 8, { role: 'accent' }),
  ]
  return renderScene3D({ faces }, { yaw: 0.54, pitch: 0.34 })
}

// 11. Planetary Epicyclic Sun–Planet–Ring Gear Train
function epicyclicGearTrain(planets: number): Mark[] {
  const gearPoly = (cx: number, cy: number, r: number, nTeeth: number): Point[] =>
    Array.from({ length: nTeeth * 2 }, (_, i): Point => {
      const a = (tau * i) / (nTeeth * 2)
      const rad = i % 2 === 0 ? r + 4 : r - 2.5
      return [cx + rad * cos(a), cy + rad * sin(a)]
    })
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  marks.push(
    { kind: 'circle', center: [cx, cy], radius: 92, role: 'ink', stroke: 'fine' },
    { kind: 'circle', center: [cx, cy], radius: 80, role: 'ink', stroke: 'hairline', dash: 'dotted' },
  )
  const sun = gearPoly(cx, cy, 24, 12)
  marks.push(polyFill(sun, 'accent', 'shade'), strokeLine(sun, 'accent', { closed: true, stroke: 'fine' }))
  for (let i = 0; i < planets; i++) {
    const a = (tau * i) / planets
    const px = cx + 52 * cos(a)
    const py = cy + 52 * sin(a)
    const pg = gearPoly(px, py, 21, 10)
    marks.push(polyFill(pg, 'ink', 'wash'), strokeLine(pg, 'ink', { closed: true, stroke: 'fine' }), dotMark([px, py], 4, 'accent', 'deep'))
  }
  return marks
}

// 12. Geneva Intermittent Maltese-Cross Indexing Drive
function genevaMalteseDrive(slots: number): Mark[] {
  const marks: Mark[] = []
  const cx = 124
  const cy = 120
  const dx = 224
  const R = 64
  const wheel: Point[] = []
  for (let i = 0; i < slots; i++) {
    const a0 = (tau * i) / slots
    const aSlot = a0 + PI / slots
    wheel.push(
      [cx + R * cos(a0 - 0.18), cy + R * sin(a0 - 0.18)],
      [cx + R * cos(a0 + 0.18), cy + R * sin(a0 + 0.18)],
      [cx + 28 * cos(aSlot - 0.09), cy + 28 * sin(aSlot - 0.09)],
      [cx + 28 * cos(aSlot + 0.09), cy + 28 * sin(aSlot + 0.09)],
    )
  }
  marks.push(
    polyFill(wheel, 'ink', 'wash'),
    strokeLine(wheel, 'ink', { closed: true }),
    dotMark([cx, cy], 7, 'ink', 'deep'),
    // Driving crank disc & engaging pin
    { kind: 'circle', center: [dx, cy], radius: 44, role: 'accent', paint: 'fill', tone: 'mist' },
    { kind: 'circle', center: [dx, cy], radius: 44, role: 'accent', stroke: 'fine' },
    dotMark([dx, cy], 5, 'ink', 'deep'),
    dotMark([dx - 38, cy - 16], 5.5, 'accent', 'deep'),
    strokeLine([[dx, cy], [dx - 38, cy - 16]], 'accent', { emphasis: true }),
  )
  return marks
}

// 13. James Watt Centrifugal Flyball Steam Governor
function wattFlyballGovernor(rpm: number): Mark[] {
  const spread = 0.35 + rpm * 0.12
  const r = 48 * sin(spread)
  const yBall = 42 - 48 * cos(spread)
  const faces: Face3D[] = [
    ...cylinder3D([0, -54, 0], [0, 56, 0], 5, 5, 10, { role: 'ink', capRole: 'accent' }),
    ...cylinder3D([0, yBall - 32, 0], [0, yBall - 18, 0], 11, 11, 10, { role: 'accent' }),
    ...sphere3D([r, yBall, 0], 12, 12, 12, 10, 6, { role: 'accent' }),
    ...sphere3D([-r, yBall, 0], 12, 12, 12, 10, 6, { role: 'accent' }),
    ...cylinder3D([0, 44, 0], [r, yBall, 0], 2.5, 2.5, 6, { role: 'ink' }),
    ...cylinder3D([0, 44, 0], [-r, yBall, 0], 2.5, 2.5, 6, { role: 'ink' }),
    ...cylinder3D([r, yBall, 0], [0, yBall - 25, 0], 2.2, 2.2, 6, { role: 'ink' }),
    ...cylinder3D([-r, yBall, 0], [0, yBall - 25, 0], 2.2, 2.2, 6, { role: 'ink' }),
  ]
  return renderScene3D({ faces }, { yaw: 0.42, pitch: 0.2 })
}

// 14. Stirling Alpha-Type Dual-Piston Thermal Engine
function stirlingAlphaEngine(fins: number): Mark[] {
  const faces: Face3D[] = [
    ...cylinder3D([-42, -8, 0], [-42, 42, 0], 16, 16, 12, { role: 'accent', capRole: 'accent' }),
    ...cylinder3D([42, -8, 0], [42, 42, 0], 16, 16, 12, { role: 'ink', capRole: 'ink' }),
    ...cylinder3D([-42, 34, 0], [42, 34, 0], 5, 5, 8, { role: 'accent' }),
    // Flywheel & crank connecting rods
    ...cylinder3D([0, -34, -8], [0, -34, 8], 28, 28, 16, { role: 'ink', capRole: 'accent' }),
    ...cylinder3D([-42, -4, 0], [-14, -34, 8], 3, 3, 6, { role: 'accent' }),
    ...cylinder3D([42, -4, 0], [14, -34, 8], 3, 3, 6, { role: 'ink' }),
  ]
  for (let i = 0; i < fins; i++) {
    const y = 2 + (32 * i) / max(1, fins - 1)
    faces.push(...cylinder3D([42, y - 1, 0], [42, y + 1, 0], 23, 23, 12, { role: 'ink' }))
  }
  return renderScene3D({ faces }, { yaw: 0.46, pitch: 0.24 })
}

// 15. High-Bypass Turbofan Jet Engine Cutaway (paired with 3D model!)
function turbofanBypassCutaway(blades: number): Mark[] {
  const nacelle: Array<[number, number]> = [[40, -56], [46, -24], [44, 24], [32, 58]]
  const core: Array<[number, number]> = [[0, -64], [14, -46], [22, -16], [18, 24], [10, 62], [0, 74]]
  const faces: Face3D[] = [
    ...revolvedSolid3D(nacelle, 16, { axis: 'x', sweep: tau * 0.65, startAngle: 0.5, cutRole: 'accent' }),
    ...revolvedSolid3D(core, 14, { axis: 'x', role: 'ink', accentBand: (i) => i === 2 }),
  ]
  for (let i = 0; i < blades; i++) {
    const a = (tau * i) / blades
    const a2 = a + 0.22
    faces.push({
      verts: [
        [-44, 14 * cos(a), 14 * sin(a)],
        [-40, 38 * cos(a), 38 * sin(a)],
        [-34, 38 * cos(a2), 38 * sin(a2)],
        [-38, 14 * cos(a2), 14 * sin(a2)],
      ],
      role: i % 2 === 0 ? 'accent' : 'ink',
      edge: 'fine',
    })
  }
  return renderScene3D({ faces }, { yaw: 0.58, pitch: 0.28, contrast: 'high' })
}

// 16. Pelton Impulse Hydro-Turbine Bucket Wheel
function peltonImpulseWheel(buckets: number): Mark[] {
  const faces: Face3D[] = [
    ...cylinder3D([0, 0, -8], [0, 0, 8], 38, 38, 18, { role: 'ink', capRole: 'ink' }),
    ...cylinder3D([0, 0, -18], [0, 0, 18], 10, 10, 10, { role: 'accent' }),
    ...revolvedSolid3D([[10, -82], [4, -48]], 10, { axis: 'x', offset: [0, -48, 0], role: 'accent' }),
  ]
  for (let i = 0; i < buckets; i++) {
    const a = (tau * i) / buckets
    faces.push(...sphere3D([48 * cos(a), 48 * sin(a), 0], 7.5, 7.5, 10, 8, 5, { role: i % 2 === 0 ? 'accent' : 'ink' }))
  }
  return renderScene3D({ faces }, { yaw: 0.44, pitch: 0.24 })
}

// 17. Cassegrain Dual-Mirror Reflecting Telescope Cutaway
function cassegrainTelescopeCutaway(rays: number): Mark[] {
  const faces: Face3D[] = [
    ...revolvedSolid3D([[36, -58], [38, 56]], 16, { axis: 'x', sweep: tau * 0.65, startAngle: 0.5, cutRole: 'accent' }),
    // Primary parabolic mirror + secondary hyperbolic mirror
    ...revolvedSolid3D([[10, -52], [34, -46], [34, -54], [10, -58]], 14, { axis: 'x', role: 'accent' }),
    ...cylinder3D([42, 0, 0], [48, 0, 0], 12, 10, 10, { role: 'accent' }),
  ]
  const wires: Wire3D[] = []
  for (let i = 0; i < rays; i++) {
    const a = (tau * i) / rays
    const y = 26 * cos(a)
    const z = 26 * sin(a)
    wires.push({ pts: [[76, y, z], [-48, y, z], [44, y * 0.32, z * 0.32], [-72, 0, 0]], role: i % 2 === 0 ? 'accent' : 'ink', stroke: 'hairline' })
  }
  return renderScene3D({ faces, wires }, { yaw: 0.54, pitch: 0.28 })
}

// 18. Michelson Optical Interferometer Table
function michelsonInterferometerTable(fringes: number): Mark[] {
  const faces: Face3D[] = [
    ...box3D([0, -14, 0], [120, 6, 120], { role: 'ink' }),
    // 45° beam-splitter plate at center + M1 & M2 end mirrors + laser & detector
    ...extrudedPrism3D([[-14, -14], [14, 14], [12, 16], [-16, -12]], -10, 14, { axis: 'y', role: 'accent' }),
    ...box3D([0, 2, -48], [28, 22, 5], { role: 'ink', topRole: 'accent' }),
    ...box3D([48, 2, 0], [5, 22, 28], { role: 'ink', topRole: 'accent' }),
    ...cylinder3D([-54, 2, 0], [-36, 2, 0], 6, 6, 8, { role: 'accent' }),
    ...box3D([0, 2, 48], [26, 22, 6], { role: 'accent' }),
  ]
  const wires: Wire3D[] = [
    { pts: [[-36, 2, 0], [46, 2, 0]], role: 'accent', stroke: 'fine', emphasis: true },
    { pts: [[0, 2, -46], [0, 2, 46]], role: 'accent', stroke: 'fine', emphasis: true },
  ]
  for (let i = 1; i <= fringes; i++) {
    const r = i * 3.2
    wires.push({ pts: Array.from({ length: 13 }, (_, k): Vec3 => [r * cos((tau * k) / 12), 2 + r * sin((tau * k) / 12), 44]), role: 'ink', stroke: 'hairline' })
  }
  return renderScene3D({ faces, wires }, { yaw: 0.56, pitch: 0.44 })
}

// 19. Magnetic-Sector Mass Spectrometer Ion Separation Arc
function massSpectrometerArc(isotopes: number): Mark[] {
  const marks: Mark[] = []
  // 90° magnetic sector pole piece
  const mag = Array.from({ length: 16 }, (_, i): Point => {
    const a = -PI / 2 + (PI / 2) * (i / 15)
    return [96 + 116 * cos(a), 186 + 116 * sin(a)]
  })
  const magIn = Array.from({ length: 16 }, (_, i): Point => {
    const a = -(PI / 2) * (i / 15)
    return [96 + 44 * cos(a), 186 + 44 * sin(a)]
  })
  marks.push(
    polyFill([...mag, ...magIn], 'ink', 'mist'),
    strokeLine([...mag, ...magIn], 'ink', { closed: true, stroke: 'fine' }),
    polyFill([[26, 94], [64, 94], [64, 118], [26, 118]], 'ink', 'shade'),
    strokeLine([[142, 206], [262, 206]], 'ink', { emphasis: true }),
  )
  for (let i = 0; i < isotopes; i++) {
    const R = 64 + (44 * i) / max(1, isotopes - 1)
    const arc = Array.from({ length: 24 }, (_, k): Point => {
      const a = -PI / 2 + (PI / 2) * (k / 23)
      return clampPoint([96 + R * cos(a), 186 + R * sin(a)])
    })
    const hot = i === Math.floor(isotopes / 2)
    marks.push(
      strokeLine([[64, 186 - R], arc[0]], hot ? 'accent' : 'ink', { stroke: hot ? 'fine' : 'hairline' }),
      strokeLine(arc, hot ? 'accent' : 'ink', { stroke: hot ? 'fine' : 'hairline' }),
      strokeLine([arc[arc.length - 1], [96 + R, 206]], hot ? 'accent' : 'ink', { stroke: hot ? 'fine' : 'hairline' }),
      dotMark([96 + R, 206], 3.2, hot ? 'accent' : 'ink', 'deep'),
    )
  }
  return marks
}

// 20. Geiger–Müller Coaxial Ionizing Radiation Tube
function geigerMullerTube(avalanches: number): Mark[] {
  const faces: Face3D[] = [
    ...revolvedSolid3D([[24, -64], [26, 56], [20, 62]], 16, { axis: 'x', sweep: tau * 0.68, startAngle: 0.45, cutRole: 'accent' }),
    ...cylinder3D([-56, 0, 0], [52, 0, 0], 2.5, 2.5, 8, { role: 'accent' }),
  ]
  const wires: Wire3D[] = []
  const dots: Dot3D[] = []
  for (let i = 0; i < avalanches; i++) {
    const x = -40 + (80 * i) / max(1, avalanches - 1)
    const a = i * 1.4
    wires.push({ pts: [[x, 18 * cos(a), 18 * sin(a)], [x, 0, 0]], role: 'accent', stroke: 'hairline', dash: 'dotted' })
    dots.push({ pt: [x, 14 * cos(a), 14 * sin(a)], radius: 2.2, role: 'accent' })
  }
  return renderScene3D({ faces, wires, dots }, { yaw: 0.48, pitch: 0.28 })
}

// 21. Vacuum Triode Thermionic Glass Tube Cutaway
function vacuumTriodeTube(turns: number): Mark[] {
  const bulb: Array<[number, number]> = [[28, -42], [28, 32], [22, 52], [0, 60]]
  const faces: Face3D[] = [
    ...revolvedSolid3D(bulb, 16, { sweep: tau * 0.65, startAngle: 0.5, cutRole: 'accent' }),
    ...cylinder3D([0, -56, 0], [0, -40, 0], 28, 28, 14, { role: 'ink' }),
    ...cylinder3D([0, -34, 0], [0, 26, 0], 4, 4, 8, { role: 'accent' }),
  ]
  const wires: Wire3D[] = [
    {
      pts: Array.from({ length: turns * 12 }, (_, i): Vec3 => {
        const t = i / (turns * 12 - 1)
        const a = t * tau * turns
        return [12 * cos(a), -28 + 52 * t, 12 * sin(a)]
      }),
      role: 'accent',
      stroke: 'fine',
    },
  ]
  return renderScene3D({ faces, wires }, { yaw: 0.48, pitch: 0.26 })
}

// 22. Analog Moving-Coil d'Arsonval VU Galvanometer
function analogVuMeter(deflection: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 192
  const R = 134
  // Meter scale bezel frame
  const bezel: Point[] = [[28, 32], [292, 32], [292, 206], [28, 206]]
  marks.push(polyFill(bezel, 'ink', 'mist'), strokeLine(bezel, 'ink', { closed: true }))
  const scale = Array.from({ length: 32 }, (_, i): Point => {
    const a = -PI * 0.78 + (PI * 0.56 * i) / 31
    return [cx + R * cos(a), cy + R * sin(a)]
  })
  marks.push(strokeLine(scale.slice(0, 22), 'ink', { stroke: 'fine' }), strokeLine(scale.slice(21), 'accent', { emphasis: true }))
  for (let i = 0; i <= 12; i++) {
    const a = -PI * 0.78 + (PI * 0.56 * i) / 12
    const r0 = i % 3 === 0 ? R - 14 : R - 8
    marks.push(strokeLine([[cx + r0 * cos(a), cy + r0 * sin(a)], [cx + R * cos(a), cy + R * sin(a)]], i >= 9 ? 'accent' : 'ink', { stroke: 'hairline' }))
  }
  const needleA = -PI * 0.74 + (PI * 0.48 * deflection) / 8
  marks.push(
    strokeLine([[cx, cy], [cx + (R - 4) * cos(needleA), cy + (R - 4) * sin(needleA)]], 'accent', { emphasis: true }),
    { kind: 'circle', center: [cx, cy], radius: 12, role: 'ink', paint: 'fill', tone: 'shade' },
    dotMark([cx, cy], 5, 'accent', 'deep'),
  )
  return marks
}

// 23. Wired Electromechanical Cipher Rotor Drum
function cipherRotorDrum(wiresCount: number): Mark[] {
  const faces: Face3D[] = [
    ...cylinder3D([-24, 0, 0], [24, 0, 0], 46, 46, 18, { role: 'ink', capRole: 'ink' }),
    ...cylinder3D([-44, 0, 0], [44, 0, 0], 8, 8, 10, { role: 'accent' }),
  ]
  const wires: Wire3D[] = []
  for (let i = 0; i < wiresCount; i++) {
    const a0 = (tau * i) / wiresCount
    const a1 = (tau * ((i * 5 + 3) % wiresCount)) / wiresCount
    wires.push({
      pts: [[-26, 34 * cos(a0), 34 * sin(a0)], [0, 22 * cos((a0 + a1) * 0.5), 22 * sin((a0 + a1) * 0.5)], [26, 34 * cos(a1), 34 * sin(a1)]],
      role: i % 3 === 0 ? 'accent' : 'ink',
      stroke: 'fine',
    })
  }
  return renderScene3D({ faces, wires }, { yaw: 0.58, pitch: 0.3 })
}

// 24. Double-Achromatic Refracting Telescope Tube Cutaway
function refractingTelescopeCutaway(baffles: number): Mark[] {
  const faces: Face3D[] = [
    ...revolvedSolid3D([[24, -74], [22, 42], [12, 54], [10, 74]], 14, { axis: 'x', sweep: tau * 0.65, startAngle: 0.5, cutRole: 'accent' }),
    ...cylinder3D([-72, 0, 0], [-66, 0, 0], 22, 22, 14, { role: 'accent', capRole: 'accent' }),
  ]
  for (let i = 0; i < baffles; i++) {
    const x = -48 + (82 * i) / max(1, baffles - 1)
    const rIn = 18 - i * 1.4
    faces.push(...revolvedSolid3D([[rIn, x - 1], [21, x - 1], [21, x + 1], [rIn, x + 1]], 12, { axis: 'x', role: 'ink' }))
  }
  const wires: Wire3D[] = [
    { pts: [[-92, 18, 0], [-70, 18, 0], [76, 0, 0]], role: 'accent', stroke: 'fine' },
    { pts: [[-92, -18, 0], [-70, -18, 0], [76, 0, 0]], role: 'accent', stroke: 'fine' },
  ]
  return renderScene3D({ faces, wires }, { yaw: 0.46, pitch: 0.24 })
}

// 25. Precision Precision Harmonic Pendulum Torsion Clock
function torsionPendulumClock(weights: number): Mark[] {
  const faces: Face3D[] = [
    ...cylinder3D([0, 48, 0], [0, 56, 0], 34, 34, 14, { role: 'ink', capRole: 'accent' }),
    ...cylinder3D([0, -56, 0], [0, -48, 0], 42, 42, 14, { role: 'ink' }),
    ...cylinder3D([0, -24, 0], [0, 48, 0], 2, 2, 6, { role: 'accent' }),
    ...cylinder3D([0, -26, 0], [0, -18, 0], 14, 14, 12, { role: 'ink', capRole: 'accent' }),
  ]
  for (let i = 0; i < weights; i++) {
    const a = (tau * i) / weights
    faces.push(
      ...cylinder3D([12 * cos(a), -22, 12 * sin(a)], [34 * cos(a), -22, 34 * sin(a)], 2, 2, 5, { role: 'ink' }),
      ...sphere3D([36 * cos(a), -22, 36 * sin(a)], 8, 8, 8, 8, 5, { role: i % 2 === 0 ? 'accent' : 'ink' }),
    )
  }
  return renderScene3D({ faces }, { yaw: 0.46, pitch: 0.28 })
}

export const REAL_INSTRUMENTS_STUDIES: readonly Study[] = [
  instrStudy('tourbillon-cage-escapement', 'Tourbillon cage escapement', 'Illustration', ['horology', 'mechanics'], ['tourbillon', 'balance wheel', 'watch escapement'], 'Shaded 3D rotating horological tourbillon cage suspending a concentric spiral hairspring to average out gravity rate errors.', 'Paired circular carriage rings joined by N pillar posts around a coaxial spiral balance spring.', ['Carriage pillars', 3, 4, 6], tourbillonEscapement),
  instrStudy('maritime-sextant-arc', 'Maritime sextant vernier arc', 'Illustration', ['navigation', 'optics'], ['sextant', 'celestial navigation', 'vernier arc'], 'Doubly reflecting celestial navigation sextant measuring horizon-to-star elevation angles across a graduated 60-degree brass arc.', 'Graduated 60° arc sector with N scale ticks, pivoted index arm and horizon mirror bar.', ['Scale ticks', 12, 20, 30], maritimeSextantArc),
  instrStudy('mechanical-gyro-gimbal', 'Three-axis gyroscope gimbal', 'Physics', ['mechanics', 'navigation'], ['gyroscope', 'Cardan gimbal', 'angular momentum'], 'Nested orthogonal Cardan gimbal rings isolating a high-inertia spinning flywheel rotor from external frame rotations.', 'Central spinning flywheel rotor enclosed inside N nested orthogonal swept gimbal rings.', ['Gimbal rings', 2, 3, 4], mechanicalGyroGimbal),
  instrStudy('brass-astrolabe-rete', 'Planispheric brass astrolabe', 'Illustration', ['astronomy', 'navigation'], ['astrolabe', 'stereographic sky', 'alidade'], 'Stereographic celestial analog computer overlaying an eccentric ecliptic rete ring and sighting alidade onto altitude almucantar arcs.', 'Mater ring, suspension throne, eccentric zodiac circle, alidade rule and N altitude arcs.', ['Almucantar arcs', 4, 6, 9], brassAstrolabeRete),
  instrStudy('clockwork-orrery', 'Geared heliocentric orrery', 'Illustration', ['astronomy', 'horology'], ['orrery', 'planetarium clockwork', 'planetary gears'], 'Mechanical solar-system clockwork driving concentric stepped brass arms around a luminous central solar sphere.', 'Geared drum base elevating N stepped radial planetary spheres around a central sun.', ['Orbital arms', 3, 5, 7], clockworkOrrery),
  instrStudy('vernier-caliper-jaws', 'Vernier caliper sliding jaws', 'Illustration', ['metrology', 'mechanics'], ['vernier caliper', 'sliding gauge', 'precision measurement'], 'Machined stainless-steel caliper jaws gripping a cylindrical workpiece along a finely engraved millimeter beam.', 'Graduated beam and sliding vernier jaw clamping a scaled cylinder across N opening steps.', ['Jaw opening', 1, 4, 7], vernierCaliperJaws),
  instrStudy('micrometer-screw-gauge', 'Outside micrometer screw gauge', 'Illustration', ['metrology', 'mechanics'], ['micrometer', 'ratchet thimble', 'screw gauge'], 'C-frame metrology micrometer advancing a precision-threaded spindle toward a hardened anvil via a cross-hatched knurled thimble.', 'Cast C-frame, anvil, advancing spindle and hatched knurled thimble drum.', ['Spindle gap', 1, 4, 7], micrometerScrewGauge),
  instrStudy('mechanical-seismograph', 'Rotating-drum seismograph', 'Physics', ['geology', 'waves'], ['seismograph', 'inertial pendulum', 'earthquake drum'], 'Heavy inertial pendulum mass holding a stylus steady while a rotating paper drum moves beneath it to trace seismic P/S waves.', 'Shaded cylindrical recording drum, inertial pivot mass and modulated seismic trace.', ['Wave bursts', 2, 4, 6], mechanicalSeismograph),
  instrStudy('aneroid-barometer-capsule', 'Aneroid barometer capsule', 'Physics', ['metrology', 'thermodynamics'], ['aneroid cell', 'vacuum capsule', 'barometer'], 'Cutaway corrugated beryllium-copper vacuum bellows flexing microscopically under atmospheric pressure changes to drive a pointer lever.', 'Cutaway revolved corrugated vacuum drum with N concentric pleats driving an upper lever.', ['Diaphragm pleats', 3, 5, 7], aneroidBarometerCapsule),
  instrStudy('bevel-differential-spider', 'Mechanical bevel differential', 'Electronics', ['mechanics', 'gears'], ['differential gear', 'spider gears', 'axle split'], 'Four-bevel-gear planetary spider splitting input torque smoothly between left and right axles turning at different speeds.', 'Paired coaxial axle bevel gears meshing orthogonally with twin spider pinion bevels.', ['Gear teeth', 8, 12, 16], bevelDifferentialSpider),
  instrStudy('epicyclic-gear-train', 'Epicyclic planetary gear train', 'Illustration', ['mechanics', 'gears'], ['planetary gears', 'sun and planets', 'epicyclic'], 'Central sun gear meshing simultaneously with N orbiting planet gears trapped inside an outer internal ring gear.', 'Toothed central sun gear surrounded by N meshing planetary gears inside an annular ring.', ['Planet gears', 3, 4, 6], epicyclicGearTrain),
  instrStudy('geneva-maltese-drive', 'Geneva Maltese-cross drive', 'Illustration', ['mechanics', 'horology'], ['Geneva drive', 'Maltese cross', 'intermittent motion'], 'Intermittent-motion kinematics mechanism converting continuous rotary crank input into locked discrete indexing steps.', 'N-slot Maltese driven wheel engaged by an eccentric circular crank pin.', ['Index slots', 4, 6, 8], genevaMalteseDrive),
  instrStudy('watt-flyball-governor', 'Watt centrifugal flyball governor', 'Physics', ['mechanics', 'control'], ['flyball governor', 'centrifugal feedback', 'Watt steam'], 'Classic mechanical negative-feedback controller whose spinning brass spheres fly outward at higher RPM to throttle the steam valve.', 'Rotating spindle suspending paired spherical weights linked to a sliding collar across RPM states.', ['Spin speed', 1, 4, 7], wattFlyballGovernor),
  instrStudy('stirling-alpha-engine', 'Stirling alpha dual-piston', 'Physics', ['thermodynamics', 'mechanics'], ['Stirling engine', 'closed-cycle heat', 'alpha piston'], 'Closed-cycle external-combustion engine shuttling working gas between a heated expansion cylinder and a finned cold compression cylinder.', 'Hot/cold cylinders linked by a regenerator pipe driving a shared flywheel crank.', ['Cooling fins', 3, 5, 8], stirlingAlphaEngine),
  instrStudy('turbofan-bypass-cutaway', 'High-bypass turbofan cutaway', 'Physics', ['aerospace', 'propulsion'], ['turbofan engine', 'jet cutaway', 'bypass fan'], 'Sectioned high-bypass commercial/aerospace turbofan revealing pitched wide-chord fan blades enveloping a tapered compressor core.', 'Cutaway outer bypass nacelle exposing N pitched 3D fan blades and central gas-generator core.', ['Fan blades', 8, 12, 16], turbofanBypassCutaway),
  instrStudy('pelton-impulse-wheel', 'Pelton impulse hydro-turbine', 'Physics', ['energy', 'fluid-dynamics'], ['Pelton wheel', 'hydro turbine', 'impulse buckets'], 'High-head hydroelectric impulse runner capturing a supersonic water jet with twin-cupped perimeter Pelton buckets.', 'Shaded rotor disc encircled by N split-cup buckets aligned with a tangential nozzle jet.', ['Runner buckets', 8, 12, 16], peltonImpulseWheel),
  instrStudy('cassegrain-telescope-cutaway', 'Cassegrain reflector cutaway', 'Physics', ['optics', 'astronomy'], ['Cassegrain', 'reflecting telescope', 'parabolic mirror'], 'Sectioned folded-path astronomical reflector bouncing collimated starlight from a primary parabola off a secondary mirror through the central baffle.', 'Cutaway optical tube with primary/secondary mirrors and N folded converging starlight rays.', ['Starlight rays', 4, 8, 12], cassegrainTelescopeCutaway),
  instrStudy('michelson-interferometer-table', 'Michelson interferometer table', 'Physics', ['optics', 'waves'], ['Michelson Morley', 'beam splitter', 'optical fringes'], 'Optical bench splitting a coherent laser beam across two orthogonal mirror arms to recombine into concentric interference fringes.', 'Shaded 3D optical table with 45° beam-splitter, dual mirrors, laser and N circular detector fringes.', ['Fringe rings', 2, 4, 6], michelsonInterferometerTable),
  instrStudy('mass-spectrometer-arc', 'Magnetic-sector mass analyzer', 'Physics', ['electromagnetism', 'chemistry'], ['mass spectrometer', 'isotope separation', 'Lorentz arc'], 'Uniform magnetic sector deflecting accelerated ions into mass-dependent circular arcs to resolve isotopic abundances.', '90° sector magnet bending N distinct mass-to-charge ion beams onto a linear collector plate.', ['Isotope beams', 3, 5, 8], massSpectrometerArc),
  instrStudy('geiger-muller-tube', 'Geiger–Müller coaxial detector', 'Physics', ['nuclear', 'sensors'], ['Geiger counter', 'Townsend avalanche', 'radiation tube'], 'Cutaway gas-filled cylindrical cathode surrounding a fine high-voltage anode wire triggering radial Townsend electron avalanches.', 'Cutaway coaxial cylinder with central wire and N radial ionizing-avalanche tracks.', ['Ion avalanches', 4, 7, 10], geigerMullerTube),
  instrStudy('vacuum-triode-tube', 'Thermionic vacuum triode', 'Electronics', ['vacuum', 'amplifiers'], ['triode valve', 'De Forest', 'thermionic grid'], 'Cutaway glass vacuum envelope revealing the heated central cathode encircled by a helical control-grid coil inside the anode plate.', 'Cutaway glass dome over an insulated socket enclosing a central cathode and N-turn helical grid.', ['Grid turns', 4, 7, 10], vacuumTriodeTube),
  instrStudy('analog-vu-meter', 'Moving-coil VU galvanometer', 'Electronics', ['metrology', 'audio'], ['VU meter', 'dArsonval', 'analog needle'], 'Precision analog volume-unit panel meter with graduated decibel arc, red overload zone and pivoted pointer needle.', 'Graduated circular scale bezel with highlighted overload zone and adjustable needle deflection.', ['Needle level', 1, 5, 8], analogVuMeter),
  instrStudy('cipher-rotor-drum', 'Wired electromechanical cipher rotor', 'Algorithms', ['cryptography', 'mechanics'], ['Enigma rotor', 'substitution drum', 'wired cipher'], 'Rotating cylindrical substitution wheel permuting N input contact pins into scrambled output contacts via internal cross-wiring.', 'Shaded axle-mounted drum bridged internally by N permuted point-to-point substitution wires.', ['Cipher wires', 6, 10, 14], cipherRotorDrum),
  instrStudy('refracting-telescope-cutaway', 'Achromatic refractor cutaway', 'Physics', ['optics', 'astronomy'], ['refracting telescope', 'optical baffles', 'objective lens'], 'Cutaway refracting telescope tube housing a front objective doublet and N knife-edge stray-light baffles converging onto an eyepiece focus.', 'Cutaway tapered optical tube with front lens, N internal baffle rings and converging rays.', ['Light baffles', 3, 5, 7], refractingTelescopeCutaway),
  instrStudy('torsion-pendulum-clock', '400-day torsion pendulum clock', 'Illustration', ['horology', 'mechanics'], ['anniversary clock', 'torsion wire', 'rotary pendulum'], 'Ultra-low-friction horological escapement twisting a vertical ribbon wire slowly back and forth with a radial brass weight carousel.', 'Base and canopy framing an axial torsion wire suspending N radial spherical balance weights.', ['Balance spheres', 3, 4, 6], torsionPendulumClock),
]
