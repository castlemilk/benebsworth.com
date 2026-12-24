import type { Mark, Point, Study } from './definition'
import { clampPoint, closedSpline, cubicSpline, dotMark, polyFill, strokeLine, variableRibbon } from './engraving'

const { PI, cos, sin, abs, min, max } = Math
const tau = 2 * PI

function cyberStudy(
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
    tags: ['scifi', 'futuristic', 'cybernetics', ...tags],
    aliases,
    parameters: [{ key: 'detail', label, min: minV, max: maxV, step: 1, initial }],
    model: ({ detail }) => ({ marks: draw(detail) }),
  }
}

// 1. Cybernetic Synthetic Ocular Implant
function cyberneticOpticLens(actuators: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  for (const [r, role, tone] of [
    [92, 'ink', 'mist'],
    [72, 'ink', 'wash'],
    [42, 'accent', 'wash'],
    [18, 'ink', 'deep'],
  ] as const) {
    marks.push({ kind: 'circle', center: [cx, cy], radius: r, role, paint: 'fill', tone })
    marks.push({ kind: 'circle', center: [cx, cy], radius: r, role: r === 42 ? 'accent' : 'ink', stroke: r === 92 ? undefined : 'fine' })
  }
  for (let i = 0; i < actuators; i++) {
    const a = (tau * i) / actuators
    marks.push(
      strokeLine([[cx + 42 * cos(a), cy + 42 * sin(a)], [cx + 72 * cos(a), cy + 72 * sin(a)]], i % 3 === 0 ? 'accent' : 'ink', { stroke: 'hairline' }),
      dotMark([cx + 82 * cos(a), cy + 82 * sin(a)], 2, i % 2 === 0 ? 'accent' : 'ink', 'deep'),
    )
  }
  // Specular optical glint
  marks.push(dotMark([cx - 8, cy - 8], 3.5, 'accent', 'wash'))
  return marks
}

// 2. Bionic Robotic Hand Cable Tendons
function bionicHandTendons(pulleyRings: number): Mark[] {
  const marks: Mark[] = []
  // Robotic carpal chassis housing
  const palm: Point[] = [[116, 152], [204, 152], [198, 212], [122, 212]]
  marks.push(polyFill(palm, 'ink', 'wash'), strokeLine(palm, 'ink', { closed: true }))
  // 5 articulated cybernetic finger struts + routed cable tendons
  const fingers: Point[][] = [
    [[116, 168], [84, 144], [66, 114], [58, 92]],
    [[128, 152], [122, 102], [118, 66], [116, 36]],
    [[150, 150], [150, 96], [150, 56], [150, 24]],
    [[172, 150], [178, 100], [182, 62], [184, 34]],
    [[194, 154], [210, 112], [220, 80], [226, 56]],
  ]
  for (let f = 0; f < fingers.length; f++) {
    const pts = fingers[f]
    marks.push(strokeLine(pts, 'ink', { stroke: undefined }))
    for (let j = 1; j < pts.length; j++) {
      marks.push(dotMark(pts[j], j === pts.length - 1 ? 2.5 : 3.4, 'accent', 'deep'))
    }
    // Internal myoelectric tension cable into palm actuator bus
    marks.push(strokeLine([pts[pts.length - 2], [134 + f * 13, 198]], 'accent', { stroke: 'hairline', dash: 'dashed' }))
  }
  for (let p = 0; p < pulleyRings; p++) {
    const x = 132 + (56 * p) / max(1, pulleyRings - 1)
    marks.push({ kind: 'circle', center: [x, 196], radius: 5, role: 'accent', stroke: 'fine' })
  }
  return marks
}

// 3. Cochlear Bionic Neural Electrode Array
function cochlearBionicArray(electrodes: number): Mark[] {
  const marks: Mark[] = []
  const cx = 166
  const cy = 122
  const spiralPts = Array.from({ length: 84 }, (_, i): Point => {
    const t = i / 83
    const a = t * tau * 2.35
    const r = 82 * (1 - 0.84 * t)
    return clampPoint([cx + r * cos(a), cy + r * sin(a)])
  })
  // Outer bionic catheter sleeve
  marks.push(strokeLine(spiralPts, 'ink', { stroke: undefined }))
  // Lead-in pulse generator wire from lower left
  marks.push(cubicSpline([[30, 194], [74, 186], [114, 160], spiralPts[0]], 'accent', { stroke: 'fine' }))
  for (let i = 0; i < electrodes; i++) {
    const idx = Math.floor((i * (spiralPts.length - 1)) / max(1, electrodes - 1))
    const p = spiralPts[idx]
    marks.push(dotMark(p, 2.8, 'accent', 'deep'))
    // Radial auditory nerve stimulation arcs
    const a = Math.atan2(p[1] - cy, p[0] - cx)
    marks.push(strokeLine([p, clampPoint([p[0] - 10 * cos(a), p[1] - 10 * sin(a)])], 'accent', { stroke: 'hairline' }))
  }
  return marks
}

// 4. Cybernetic Wrap-Around HUD Visor
function cyberCranialVisor(scanlines: number): Mark[] {
  const marks: Mark[] = []
  // Sleek wrap-around curved waveguide visor shield
  const visor: Point[] = [
    [32, 92], [96, 66], [224, 66], [288, 92], [274, 152], [204, 172], [160, 156], [116, 172], [46, 152],
  ]
  marks.push(closedSpline(visor, 'ink', { paint: 'fill', tone: 'wash' }), closedSpline(visor, 'ink', { paint: 'stroke' }))
  // Holographic internal scanlines & twin optical prism reticles
  for (let i = 0; i < scanlines; i++) {
    const y = 84 + (66 * i) / max(1, scanlines - 1)
    marks.push(strokeLine([[58, y], [262, y]], 'guide', { stroke: 'hairline', dash: 'dotted' }))
  }
  for (const cx of [108, 212]) {
    marks.push(
      { kind: 'circle', center: [cx, 118], radius: 22, role: 'accent', stroke: 'fine', dash: 'dashed' },
      { kind: 'circle', center: [cx, 118], radius: 9, role: 'accent', paint: 'fill', tone: 'wash' },
      dotMark([cx, 118], 2.5, 'accent', 'deep'),
    )
  }
  return marks
}

// 5. Six-Legged Hexapod Walker Kinematics
function hexapodWalker(detail: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  const body: Point[] = Array.from({ length: 6 }, (_, i) => {
    const a = (tau * i) / 6
    return [cx + 42 * cos(a), cy + 32 * sin(a)]
  })
  marks.push(polyFill(body, 'ink', 'shade'), strokeLine(body, 'ink', { closed: true }))
  for (let i = 0; i < 6; i++) {
    const a = (tau * i) / 6
    const coxa = body[i]
    const knee: Point = [cx + 76 * cos(a + 0.12), cy + 58 * sin(a + 0.12)]
    const foot: Point = [cx + 108 * cos(a - 0.08), cy + 84 * sin(a - 0.08)]
    const tripodA = i % 2 === 0
    marks.push(
      strokeLine([coxa, knee, foot], tripodA ? 'accent' : 'ink', { stroke: tripodA ? undefined : 'fine' }),
      dotMark(coxa, 3, 'ink', 'deep'),
      dotMark(knee, 3.2, tripodA ? 'accent' : 'ink', 'deep'),
      { kind: 'circle', center: foot, radius: 5 + detail * 0.6, role: tripodA ? 'accent' : 'guide', stroke: 'hairline', dash: 'dashed' },
    )
  }
  return marks
}

// 6. Soft-Robotics PneuNet Bending Elastomer Actuator
function softRoboticsPneunet(chambers: number): Mark[] {
  const marks: Mark[] = []
  // Curved pneumatic finger bending downward under internal pressure
  const spine = (t: number): Point => {
    const a = -PI * 0.72 + t * PI * 0.92
    return [160 + 82 * cos(a), 146 + 72 * sin(a)]
  }
  const basePts = Array.from({ length: 40 }, (_, i) => spine(i / 39))
  marks.push(strokeLine(basePts, 'ink'))
  for (let i = 0; i < chambers; i++) {
    const t = (i + 0.5) / chambers
    const a = -PI * 0.72 + t * PI * 0.92
    const p0 = spine(t)
    const p1: Point = [p0[0] + 24 * cos(a), p0[1] + 24 * sin(a)]
    const nx = -sin(a) * 6.5
    const ny = cos(a) * 6.5
    const cell: Point[] = [
      clampPoint([p0[0] - nx, p0[1] - ny]),
      clampPoint([p1[0] - nx * 1.25, p1[1] - ny * 1.25]),
      clampPoint([p1[0] + nx * 1.25, p1[1] + ny * 1.25]),
      clampPoint([p0[0] + nx, p0[1] + ny]),
    ]
    marks.push(polyFill(cell, 'accent', 'wash'), strokeLine(cell, 'ink', { closed: true, stroke: 'fine' }))
  }
  return marks
}

// 7. Active Magnetic Levitation Homopolar Bearing
function maglevBearing(poles: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  marks.push(
    { kind: 'circle', center: [cx, cy], radius: 92, role: 'ink', stroke: 'fine' },
    { kind: 'circle', center: [cx, cy], radius: 38, role: 'ink', paint: 'fill', tone: 'shade' },
    { kind: 'circle', center: [cx, cy], radius: 38, role: 'ink' },
    { kind: 'circle', center: [cx, cy], radius: 46, role: 'accent', stroke: 'hairline', dash: 'dotted' },
  )
  for (let i = 0; i < poles; i++) {
    const a = (tau * i) / poles
    const da = 0.14
    const shoe: Point[] = [
      [cx + 88 * cos(a - da), cy + 88 * sin(a - da)],
      [cx + 50 * cos(a - da * 1.3), cy + 50 * sin(a - da * 1.3)],
      [cx + 50 * cos(a + da * 1.3), cy + 50 * sin(a + da * 1.3)],
      [cx + 88 * cos(a + da), cy + 88 * sin(a + da)],
    ]
    marks.push(polyFill(shoe, i % 2 === 0 ? 'accent' : 'ink', 'wash'), strokeLine(shoe, 'ink', { closed: true, stroke: 'fine' }))
  }
  return marks
}

// 8. Harmonic-Drive Strain-Wave Gear
function harmonicDriveGear(teeth: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  // Circular outer spline
  marks.push({ kind: 'circle', center: [cx, cy], radius: 88, role: 'ink' })
  // Elliptical inner wave generator & flexible cup spline meshing at major axis
  const flex = Array.from({ length: teeth * 2 }, (_, i): Point => {
    const a = (tau * i) / (teeth * 2)
    const r = (i % 2 === 0 ? 84 : 78) * (1 - 0.14 * sin(a) * sin(a))
    return [cx + r * cos(a), cy + r * sin(a)]
  })
  marks.push(polyFill(flex, 'accent', 'wash'), strokeLine(flex, 'accent', { closed: true, stroke: 'fine' }))
  const cam = Array.from({ length: 48 }, (_, i): Point => {
    const a = (tau * i) / 48
    return [cx + 62 * cos(a), cy + 48 * sin(a)]
  })
  marks.push(polyFill(cam, 'ink', 'shade'), strokeLine(cam, 'ink', { closed: true }))
  // Ball bearings between cam and flexspline
  for (let i = 0; i < 16; i++) {
    const a = (tau * i) / 16
    marks.push({ kind: 'circle', center: [cx + 68 * cos(a), cy + 54 * sin(a)], radius: 3.5, role: 'ink', stroke: 'hairline' })
  }
  return marks
}

// 9. Six-DOF Gough-Stewart Parallel Hexapod Platform
function stewartPlatform(tilt: number): Mark[] {
  const marks: Mark[] = []
  const shift = (tilt - 3) * 7
  const basePts: Point[] = Array.from({ length: 6 }, (_, i) => {
    const a = (tau * i) / 6 + (i % 2 ? -0.18 : 0.18)
    return [160 + 92 * cos(a), 184 + 28 * sin(a)]
  })
  const topPts: Point[] = Array.from({ length: 6 }, (_, i) => {
    const a = (tau * i) / 6 + (i % 2 ? 0.18 : -0.18)
    return [160 + shift + 62 * cos(a), 64 + 18 * sin(a) + shift * 0.25 * cos(a)]
  })
  marks.push(polyFill(basePts, 'ink', 'wash'), strokeLine(basePts, 'ink', { closed: true }))
  for (let i = 0; i < 6; i++) {
    marks.push(strokeLine([basePts[i], topPts[i]], i % 2 === 0 ? 'accent' : 'ink', { stroke: 'fine' }))
    marks.push(dotMark(basePts[i], 3, 'ink', 'deep'), dotMark(topPts[i], 3, 'accent', 'deep'))
  }
  marks.push(polyFill(topPts, 'accent', 'wash'), strokeLine(topPts, 'ink', { closed: true }))
  return marks
}

// 10. Solid-State MEMS Scanning LIDAR Mirror
function memsLidarMirror(rays: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 148
  // Silicon frame + gimbal torsion springs + tilted micro-mirror
  const frame: Point[] = [[82, 108], [238, 108], [254, 188], [66, 188]]
  const mirror: Point[] = [[124, 126], [196, 126], [204, 170], [116, 170]]
  marks.push(polyFill(frame, 'ink', 'mist'), strokeLine(frame, 'ink', { closed: true }))
  marks.push(polyFill(mirror, 'accent', 'shade'), strokeLine(mirror, 'ink', { closed: true, stroke: 'fine' }))
  // Torsion flexure hinges
  marks.push(strokeLine([[74, 148], [120, 148]], 'ink'), strokeLine([[200, 148], [246, 148]], 'ink'))
  // Sweeping laser scan fan reflecting off mirror
  for (let i = 0; i < rays; i++) {
    const f = -1 + (2 * i) / max(1, rays - 1)
    marks.push(strokeLine([[cx, cy], [cx + f * 114, 24]], 'accent', { stroke: i === Math.floor(rays / 2) ? 'fine' : 'hairline' }))
    marks.push(dotMark([cx + f * 114, 24], 2, 'accent', 'deep'))
  }
  return marks
}

// 11. Neuromorphic Memristive Crossbar Array
function neuromorphicCrossbar(n: number): Mark[] {
  const marks: Mark[] = []
  const ox = 56
  const oy = 36
  const w = 208
  const h = 168
  for (let i = 0; i < n; i++) {
    const y = oy + (h * i) / max(1, n - 1)
    const x = ox + (w * i) / max(1, n - 1)
    marks.push(strokeLine([[ox - 16, y], [ox + w + 16, y]], 'ink', { stroke: 'hairline' }))
    marks.push(strokeLine([[x, oy - 12], [x, oy + h + 12]], 'ink', { stroke: 'hairline' }))
    // Integrate-and-fire neuron nodes at output bottom
    marks.push({ kind: 'circle', center: [x, oy + h + 18], radius: 5, role: 'accent', paint: 'fill', tone: 'wash' })
  }
  // Memristor conductance weights at every crosspoint
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const x = ox + (w * c) / max(1, n - 1)
      const y = oy + (h * r) / max(1, n - 1)
      const weight = 0.25 + 0.75 * abs(sin((r + 1) * 1.3 + (c + 1) * 0.9))
      marks.push(dotMark([x, y], 1.5 + weight * 3.8, weight > 0.7 ? 'accent' : 'ink', weight > 0.7 ? 'deep' : 'shade'))
    }
  }
  return marks
}

// 12. Spiking Neural Network Temporal Raster
function spikingNeuralRaster(neurons: number): Mark[] {
  const marks: Mark[] = []
  for (let r = 0; r < neurons; r++) {
    const y = 32 + (176 * r) / max(1, neurons - 1)
    marks.push(strokeLine([[28, y], [292, y]], 'guide', { stroke: 'hairline' }))
    // Synchronized phase-locked bursts + background Poisson spikes
    for (let s = 0; s < 14; s++) {
      const x = 36 + ((r * 37 + s * 61) % 246)
      const inBurst = abs(x - 110) < 16 || abs(x - 224) < 18
      marks.push(strokeLine([[x, y - 4], [x, y + 4]], inBurst ? 'accent' : 'ink', { stroke: inBurst ? 'fine' : 'hairline' }))
    }
  }
  return marks
}

// 13. BCI 10-20 Scalp EEG Montage & Coherence Arcs
function bciEegMontage(links: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 122
  const R = 84
  // Head outline + nasion triangle + ear markers
  marks.push(
    { kind: 'circle', center: [cx, cy], radius: R, role: 'ink', paint: 'fill', tone: 'mist' },
    { kind: 'circle', center: [cx, cy], radius: R, role: 'ink' },
    strokeLine([[cx - 10, cy - R], [cx, cy - R - 12], [cx + 10, cy - R]], 'ink', { stroke: 'fine' }),
  )
  const electrodes: Point[] = [
    [cx, cy], [cx, cy - 42], [cx, cy + 42], [cx - 42, cy], [cx + 42, cy],
    [cx - 32, cy - 56], [cx + 32, cy - 56], [cx - 32, cy + 56], [cx + 32, cy + 56],
    [cx - 64, cy - 28], [cx + 64, cy - 28], [cx - 64, cy + 28], [cx + 64, cy + 28],
  ]
  for (let i = 0; i < min(links, electrodes.length - 1); i++) {
    const a = electrodes[i]
    const b = electrodes[(i * 3 + 2) % electrodes.length]
    marks.push(cubicSpline([a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 10], b], 'accent', { stroke: 'hairline' }))
  }
  for (const e of electrodes) {
    marks.push({ kind: 'circle', center: e, radius: 5.5, role: 'ink', paint: 'fill', tone: 'wash' }, dotMark(e, 2.2, 'accent', 'deep'))
  }
  return marks
}

// 14. Exoskeleton Dual-Hip Pelvic Torque Drive
function exoskeletonPelvicDrive(ribs: number): Mark[] {
  const marks: Mark[] = []
  // Lumbar load harness bridge
  const bridge: Point[] = [[96, 62], [224, 62], [234, 96], [86, 96]]
  marks.push(polyFill(bridge, 'ink', 'wash'), strokeLine(bridge, 'ink', { closed: true }))
  for (const s of [-1, 1] as const) {
    const hx = 160 + s * 78
    const hy = 112
    marks.push(
      { kind: 'circle', center: [hx, hy], radius: 22, role: 'accent', paint: 'fill', tone: 'wash' },
      { kind: 'circle', center: [hx, hy], radius: 22, role: 'ink' },
      { kind: 'circle', center: [hx, hy], radius: 11, role: 'accent', stroke: 'fine' },
    )
    // Femoral load-transfer struts
    const leg: Point[] = [[hx - 8, hy + 18], [hx + 8, hy + 18], [hx + s * 16 + 7, 216], [hx + s * 16 - 7, 216]]
    marks.push(polyFill(leg, 'ink', 'shade'), strokeLine(leg, 'ink', { closed: true, stroke: 'fine' }))
  }
  for (let i = 0; i < ribs; i++) {
    const x = 110 + (100 * i) / max(1, ribs - 1)
    marks.push(strokeLine([[x, 66], [x, 92]], 'accent', { stroke: 'hairline' }))
  }
  return marks
}

// 15. Mecha Armored Reconnaissance Sensor Head
function mechaSensorPod(fins: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const helmet: Point[] = [[cx, 30], [226, 56], [244, 126], [214, 194], [cx, 212], [106, 194], [76, 126], [94, 56]]
  marks.push(polyFill(helmet, 'ink', 'wash'), strokeLine(helmet, 'ink', { closed: true }))
  // Angular V-visor optic slit + triple sensor lenses
  const visor: Point[] = [[88, 108], [160, 128], [232, 108], [222, 134], [160, 150], [98, 134]]
  marks.push(polyFill(visor, 'accent', 'deep'), strokeLine(visor, 'ink', { closed: true, stroke: 'fine' }))
  // Swept V-fin telemetry antennas
  for (const s of [-1, 1] as const) {
    for (let i = 0; i < fins; i++) {
      marks.push(strokeLine([[cx + s * 12, 54 + i * 8], [cx + s * (94 - i * 10), 22 + i * 14]], i === 0 ? 'accent' : 'ink', { stroke: 'fine' }))
    }
  }
  return marks
}

// 16. Mecha Ventral Plasma-Core Chest Grille
function mechaReactorChest(louvers: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  const plate: Point[] = [[64, 42], [256, 42], [282, 92], [242, 198], [78, 198], [38, 92]]
  marks.push(polyFill(plate, 'ink', 'wash'), strokeLine(plate, 'ink', { closed: true }))
  // Central hexagonal plasma core window
  const core: Point[] = Array.from({ length: 6 }, (_, i) => [cx + 34 * cos((tau * i) / 6), cy + 34 * sin((tau * i) / 6)])
  marks.push(polyFill(core, 'accent', 'shade'), strokeLine(core, 'accent', { closed: true }))
  marks.push({ kind: 'circle', center: [cx, cy], radius: 16, role: 'accent', paint: 'fill', tone: 'deep' })
  // Flanking armored thermal intake louvers
  for (const s of [-1, 1] as const) {
    for (let i = 0; i < louvers; i++) {
      const y = 74 + (92 * i) / max(1, louvers - 1)
      marks.push(strokeLine([[cx + s * 46, y], [cx + s * 98, y - 6]], 'ink', { stroke: 'fine' }))
    }
  }
  return marks
}

// 17. Rocker-Bogie Six-Wheel Mars Rover Suspension
function roverRockerBogie(cleats: number): Mark[] {
  const marks: Mark[] = []
  // Undulating rocky terrain contour
  const ground = Array.from({ length: 48 }, (_, i): Point => {
    const x = 22 + (276 * i) / 47
    return [x, 196 - 14 * sin((x - 40) * 0.025) - 6 * cos(x * 0.06)]
  })
  marks.push(strokeLine(ground, 'guide', { stroke: 'fine' }))
  // Main instrument deck + camera mast
  const body: Point[] = [[88, 76], [230, 76], [236, 114], [82, 114]]
  marks.push(polyFill(body, 'ink', 'wash'), strokeLine(body, 'ink', { closed: true }))
  marks.push(strokeLine([[196, 76], [204, 34]], 'ink'), polyFill([[192, 24], [224, 24], [224, 40], [192, 40]], 'accent', 'wash'), strokeLine([[192, 24], [224, 24], [224, 40], [192, 40]], 'ink', { closed: true, stroke: 'fine' }))
  // Articulated rocker-bogie linkage & 3 side wheels
  const wheels: Point[] = [[66, 174], [156, 168], [248, 182]]
  marks.push(
    strokeLine([wheels[0], [110, 126], [174, 114], wheels[2]], 'accent', { emphasis: true }),
    strokeLine([[110, 126], wheels[1]], 'accent', { stroke: 'fine' }),
  )
  for (const w of wheels) {
    marks.push({ kind: 'circle', center: w, radius: 22, role: 'ink', paint: 'fill', tone: 'shade' }, { kind: 'circle', center: w, radius: 22, role: 'ink' })
    for (let c = 0; c < cleats; c++) {
      const a = (tau * c) / cleats
      marks.push(strokeLine([[w[0] + 15 * cos(a), w[1] + 15 * sin(a)], [w[0] + 22 * cos(a), w[1] + 22 * sin(a)]], 'accent', { stroke: 'hairline' }))
    }
  }
  return marks
}

// 18. Seven-DOF Orbital Servicing Robotic Arm
function orbitalServicingArm(joints: number): Mark[] {
  const marks: Mark[] = []
  const pts: Point[] = [[42, 198], [76, 148], [136, 94], [208, 72], [254, 108], [278, 126]]
  for (let i = 0; i + 1 < min(pts.length, joints + 1); i++) {
    const a = pts[i]
    const b = pts[i + 1]
    marks.push(...variableRibbon((t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], () => 11 - i * 1.4, 'ink', { steps: 6, tone: 'wash', outline: 'fine' }))
    marks.push(dotMark(a, 5, 'accent', 'deep'))
  }
  // End-effector grapple snare
  const tip = pts[min(pts.length - 1, joints)]
  marks.push({ kind: 'circle', center: tip, radius: 11, role: 'accent', stroke: 'fine', dash: 'dashed' }, dotMark(tip, 3, 'accent', 'deep'))
  return marks
}

// 19. Acoustic Medical Nanobot Micro-Swimmer
function nanobotAssembler(flagella: number): Mark[] {
  const marks: Mark[] = []
  // Faceted molecular capsule head
  const head: Point[] = [[166, 86], [234, 96], [262, 120], [234, 144], [166, 154], [148, 120]]
  marks.push(polyFill(head, 'ink', 'wash'), strokeLine(head, 'ink', { closed: true }))
  marks.push({ kind: 'circle', center: [204, 120], radius: 16, role: 'accent', paint: 'fill', tone: 'shade' })
  // Trailing helical propulsive nano-flagella
  for (let i = 0; i < flagella; i++) {
    const dy = (i - (flagella - 1) / 2) * 14
    const tail = Array.from({ length: 36 }, (_, j): Point => {
      const t = j / 35
      return clampPoint([148 - 116 * t, 120 + dy + 11 * sin(t * PI * 4 + i)])
    })
    marks.push(strokeLine(tail, i % 2 === 0 ? 'accent' : 'ink', { stroke: 'fine' }))
  }
  return marks
}

// 20. DNA Origami Octahedral Nanocage
function dnaOrigamiNanocage(struts: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const verts: Point[] = [[cx, 26], [254, 114], [cx + 22, 152], [66, 126], [cx - 22, 88], [cx, 214]]
  const edges = [[0, 1], [0, 2], [0, 3], [0, 4], [5, 1], [5, 2], [5, 3], [5, 4], [1, 2], [2, 3], [3, 4], [4, 1]]
  for (let e = 0; e < edges.length; e++) {
    const [ia, ib] = edges[e]
    const a = verts[ia]
    const b = verts[ib]
    // Double-helix braided DNA origami edge bundles
    const strand = Array.from({ length: struts * 4 }, (_, j): Point => {
      const t = j / (struts * 4 - 1)
      const dx = b[0] - a[0]
      const dy = b[1] - a[1]
      const l = Math.hypot(dx, dy) || 1
      const off = 3 * sin(t * PI * struts)
      return clampPoint([a[0] + dx * t - (dy / l) * off, a[1] + dy * t + (dx / l) * off])
    })
    marks.push(strokeLine([a, b], 'ink', { stroke: 'hairline' }), strokeLine(strand, e < 4 ? 'accent' : 'ink', { stroke: 'hairline' }))
  }
  for (const v of verts) marks.push(dotMark(v, 3.6, 'accent', 'deep'))
  return marks
}

// 21. McKibben Braided Synthetic Muscle Bundle
function syntheticMuscleBraid(strands: number): Mark[] {
  const marks: Mark[] = []
  const cy = 120
  // Tapered pneumatic elastomer bladder outline
  const env = (t: number) => 16 + 44 * sin(t * PI)
  for (let s = 0; s < strands; s++) {
    for (const dir of [-1, 1] as const) {
      const pts = Array.from({ length: 44 }, (_, i): Point => {
        const t = i / 43
        const phase = t * PI * 3.5 + (tau * s) / strands
        return clampPoint([34 + 252 * t, cy + dir * env(t) * sin(phase)])
      })
      marks.push(strokeLine(pts, dir > 0 ? 'accent' : 'ink', { stroke: 'hairline' }))
    }
  }
  // End-crimp titanium tendon cuffs
  for (const x of [24, 282]) {
    marks.push(polyFill([[x, cy - 18], [x + 14, cy - 18], [x + 14, cy + 18], [x, cy + 18]], 'ink', 'shade'), strokeLine([[x, cy - 18], [x + 14, cy - 18], [x + 14, cy + 18], [x, cy + 18]], 'ink', { closed: true }))
  }
  return marks
}

// 22. Epidermal Stretchable Serpentine Bio-Circuit
function cyberCircuitTattoo(loops: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  // Central bio-sensor diamond + radial horseshoe serpentine interconnects
  const core: Point[] = [[cx, cy - 22], [cx + 22, cy], [cx, cy + 22], [cx - 22, cy]]
  marks.push(polyFill(core, 'accent', 'shade'), strokeLine(core, 'ink', { closed: true }))
  for (let arm = 0; arm < 6; arm++) {
    const a = (tau * arm) / 6
    const pts = Array.from({ length: loops * 8 }, (_, i): Point => {
      const t = i / (loops * 8 - 1)
      const r = 26 + 76 * t
      const wiggle = 7 * sin(t * PI * loops * 2)
      return clampPoint([cx + r * cos(a) - wiggle * sin(a), cy + r * sin(a) + wiggle * cos(a)])
    })
    marks.push(strokeLine(pts, arm % 2 === 0 ? 'accent' : 'ink', { stroke: 'fine' }))
    marks.push({ kind: 'circle', center: pts[pts.length - 1], radius: 5.5, role: 'ink', paint: 'fill', tone: 'wash' }, dotMark(pts[pts.length - 1], 2.2, 'accent', 'deep'))
  }
  return marks
}

// 23. Phased Ultrasonic Mid-Air Haptic Array
function hapticUltrasonicArray(emitters: number): Mark[] {
  const marks: Mark[] = []
  const focus: Point = [160, 54]
  // Acoustic focal point + concentric pressure halo
  for (const [r, tone] of [[24, 'mist'], [14, 'wash'], [6, 'deep']] as const) {
    marks.push({ kind: 'circle', center: focus, radius: r, role: 'accent', paint: 'fill', tone })
  }
  // Base array of ultrasonic transducers emitting phase-delayed converging waves
  for (let i = 0; i < emitters; i++) {
    const x = 44 + (232 * i) / max(1, emitters - 1)
    marks.push(dotMark([x, 202], 3.5, 'ink', 'deep'))
    marks.push(strokeLine([[x, 202], focus], i % 2 === 0 ? 'accent' : 'guide', { stroke: 'hairline', dash: 'dotted' }))
  }
  marks.push(strokeLine([[34, 208], [286, 208]], 'ink'))
  return marks
}

// 24. Hypersonic Plasma-Stealth Diamond Airfoil
function plasmaStealthAirfoil(machLines: number): Mark[] {
  const marks: Mark[] = []
  const cy = 120
  // Faceted double-wedge hypersonic airfoil profile
  const foil: Point[] = [[44, cy], [164, cy - 22], [276, cy], [164, cy + 22]]
  marks.push(polyFill(foil, 'ink', 'shade'), strokeLine(foil, 'ink', { closed: true }))
  // Attached oblique bow shock & ionized plasma sheath streamlines
  for (let i = 1; i <= machLines; i++) {
    const f = i / machLines
    for (const s of [-1, 1] as const) {
      marks.push(cubicSpline([[32 + i * 4, cy], [144, cy + s * (24 + f * 48)], [296, cy + s * (38 + f * 62)]], i === 1 ? 'accent' : 'ink', { stroke: i === 1 ? 'fine' : 'hairline' }))
    }
  }
  return marks
}

// 25. Orbital Drop Reentry Capsule & Grid Fins
function orbitalDropCapsule(wakeLines: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  // Conical capsule body + curved ablative heatshield base
  const body: Point[] = [[cx - 24, 58], [cx + 24, 58], [cx + 62, 152], [cx, 174], [cx - 62, 152]]
  marks.push(polyFill(body, 'ink', 'wash'), strokeLine(body, 'ink', { closed: true }))
  // Deployed titanium lattice grid fins at top shoulder
  for (const s of [-1, 1] as const) {
    const fin: Point[] = [[cx + s * 28, 66], [cx + s * 64, 50], [cx + s * 68, 72], [cx + s * 32, 84]]
    marks.push(polyFill(fin, 'accent', 'wash'), strokeLine(fin, 'ink', { closed: true, stroke: 'fine' }))
  }
  // Glowing hypersonic plasma bow shock enveloping heatshield
  for (let i = 0; i < wakeLines; i++) {
    const off = 10 + i * 9
    const shock = Array.from({ length: 32 }, (_, j): Point => {
      const t = -1 + (2 * j) / 31
      return clampPoint([cx + (76 + i * 10) * t, 174 + off - 42 * t * t])
    })
    marks.push(strokeLine(shock, i < 2 ? 'accent' : 'ink', { stroke: i === 0 ? undefined : 'hairline' }))
  }
  return marks
}

export const SCIFI_CYBER_STUDIES: readonly Study[] = [
  cyberStudy('cybernetic-optic-lens', 'Cybernetic ocular implant', 'Electronics', ['optics', 'bioelectronics'], ['bionic eye', 'synthetic retina', 'cyber optic'], 'A multi-ring synthetic ocular prosthesis with radially arranged micro-focus actuators and retinal sensor core.', 'Concentric optical housing rings, N radial actuator struts and inner pupil aperture.', ['Micro-actuators', 12, 18, 28], cyberneticOpticLens, 'math-derived'),
  cyberStudy('bionic-hand-tendons', 'Bionic hand tendon rig', 'Illustration', ['robotics', 'biomechatronics'], ['prosthetic hand', 'cable-driven fingers', 'robotic hand'], 'Articulated prosthetic digits driven by routed myoelectric tension cables anchored to palm pulley drums.', 'Five jointed kinematic finger chains with internal cable-routing traces and carpal pulleys.', ['Drive pulleys', 3, 5, 7], bionicHandTendons),
  cyberStudy('cochlear-bionic-array', 'Cochlear bionic electrode', 'Electronics', ['bioelectronics', 'neurotech'], ['cochlear implant', 'spiral neural array', 'auditory prosthesis'], 'A flexible multi-channel platinum electrode array threaded through the cochlear spiral to stimulate auditory nerve fibers.', 'Archimedean spiral catheter populated with discrete radial stimulation electrodes.', ['Electrode channels', 10, 16, 24], cochlearBionicArray, 'math-derived'),
  cyberStudy('cyber-cranial-visor', 'Neural waveguide HUD visor', 'Illustration', ['hud', 'optics'], ['AR visor', 'cyberpunk visor', 'waveguide eyewear'], 'A wrap-around cranial optical visor embedding dual holographic reticle projectors and scanline waveguides.', 'Curved visor contour with dual concentric reticle optics and horizontal waveguide grating.', ['Waveguide lines', 5, 8, 12], cyberCranialVisor),
  cyberStudy('hexapod-walker-kinematics', 'Hexapod tripod gait rig', 'Algorithms', ['robotics', 'kinematics'], ['six-legged robot', 'hexapod walker', 'tripod gait'], 'Top-down kinematic blueprint of a six-legged autonomous walker highlighting alternating tripod stance groups.', 'Hexagonal chassis with six three-link articulated legs grouped into two alternating tripods.', ['Foot clearance', 2, 5, 9], hexapodWalker, 'topology'),
  cyberStudy('soft-robotics-pneunet', 'Soft-robotics PneuNet finger', 'Illustration', ['robotics', 'biomechatronics'], ['pneumatic elastomer', 'soft gripper', 'PneuNet actuator'], 'A segmented inflatable elastomer actuator curling smoothly as pressurized chambers expand along its spine.', 'Curved spine supporting N trapezoidal pneumatic expansion chambers.', ['Air chambers', 6, 9, 13], softRoboticsPneunet),
  cyberStudy('magnetic-levitation-bearing', 'Active maglev radial bearing', 'Electronics', ['magnetism', 'mechanics'], ['magnetic bearing', 'contactless rotor', 'homopolar maglev'], 'A contactless spinning rotor suspended in mid-air by radially arranged active electromagnetic stator shoes.', 'Central rotor shaft surrounded by N symmetric electromagnetic stator poles and airgap ring.', ['Stator poles', 6, 8, 12], maglevBearing, 'math-derived'),
  cyberStudy('harmonic-drive-strain-wave', 'Harmonic strain-wave gear', 'Illustration', ['robotics', 'mechanics'], ['strain wave gear', 'harmonic drive', 'zero-backlash reducer'], 'An elliptical wave generator deforming a flexible toothed spline inside a circular ring for ultra-high gear reduction.', 'Elliptical bearing cam engaging a flexible toothed spline at two opposite contact zones.', ['Spline teeth', 18, 28, 40], harmonicDriveGear, 'math-derived'),
  cyberStudy('stewart-hexapod-platform', 'Stewart 6-DOF hexapod', 'Algorithms', ['robotics', 'kinematics'], ['Gough-Stewart platform', 'parallel manipulator', '6-DOF actuator'], 'A six-actuator parallel manipulator achieving precision pitch, roll, yaw and translation.', 'Paired hexagonal base and top platforms joined by six telescoping linear actuators.', ['Platform tilt', 1, 4, 6], stewartPlatform, 'math-derived'),
  cyberStudy('lidar-solid-state-mems', 'MEMS scanning LIDAR mirror', 'Electronics', ['optics', 'sensing'], ['solid-state LIDAR', 'MEMS micromirror', 'laser scanner'], 'A silicon torsion-hinged micromirror sweeping a solid-state laser fan across a wide field of view.', 'Isometric silicon gimbal frame, flexure hinges and diverging reflected laser rays.', ['Scan rays', 5, 9, 15], memsLidarMirror),
  cyberStudy('neuromorphic-crossbar-array', 'Memristive crossbar array', 'Electronics', ['machine-learning', 'silicon'], ['neuromorphic chip', 'memristor weights', 'analog crossbar'], 'An analog synaptic crossbar matrix encoding neural weights as variable memristor conductances at every intersection.', 'N×N orthogonal wire grid with variable-radius conductance dots and bottom integrate-fire neurons.', ['Crossbar size', 4, 6, 9], neuromorphicCrossbar, 'topology'),
  cyberStudy('spiking-neural-raster', 'Spiking neural raster plot', 'Algorithms', ['neurotech', 'machine-learning'], ['SNN spike train', 'neural raster', 'phase-locked bursts'], 'Temporal action-potential spike trains across a population of spiking neurons showing synchronized burst waves.', 'Multi-channel spike raster highlighting coherent population bursts in accent ink.', ['Neuron channels', 7, 11, 16], spikingNeuralRaster, 'math-derived'),
  cyberStudy('bci-eeg-montage', 'BCI 10–20 scalp montage', 'Electronics', ['neurotech', 'bioelectronics'], ['EEG electrode map', 'brain-computer interface', 'cortical coherence'], 'Standard 10–20 cranial EEG sensor sites linked by curved functional phase-coherence arcs.', 'Planar head outline with 13 cortical sites and arched functional connectivity links.', ['Coherence arcs', 5, 9, 12], bciEegMontage, 'topology'),
  cyberStudy('exoskeleton-pelvic-drive', 'Exoskeleton hip torque rig', 'Illustration', ['robotics', 'biomechatronics'], ['powered exo-hips', 'lumbar assist rig', 'gait exoskeleton'], 'A wearable lumbar frame coupling twin high-torque brushless hip motors to femoral load-bearing struts.', 'Symmetric lumbar harness, bilateral rotary actuator drums and femoral support arms.', ['Harness ribs', 4, 7, 11], exoskeletonPelvicDrive),
  cyberStudy('mecha-head-sensor-pod', 'Mecha recon sensor head', 'Illustration', ['robotics', 'hud'], ['mecha helmet', 'sensor mast', 'armored optics'], 'A faceted armored reconnaissance head unit featuring an angular optic visor and swept telemetry V-fins.', 'Polygonal armored carapace, V-shaped optical slit and twin multi-element antenna fins.', ['Telemetry fins', 1, 2, 4], mechaSensorPod),
  cyberStudy('mecha-reactor-chest', 'Armored plasma-core chest', 'Illustration', ['robotics', 'propulsion'], ['mecha chest', 'reactor louver', 'fusion core chassis'], 'Ventral chest armor framing a hexagonal plasma core window flanked by angled thermal exhaust louvers.', 'Symmetric faceted chest plate, central hexagonal containment window and side louvers.', ['Cooling louvers', 4, 6, 9], mechaReactorChest),
  cyberStudy('autonomous-rover-rocker', 'Rocker-bogie Mars rover', 'Illustration', ['robotics', 'aerospace'], ['Mars rover suspension', 'rocker bogie', 'planetary rover'], 'A six-wheel articulated rocker-bogie suspension maintaining wheel contact across uneven rocky planetary terrain.', 'Instrument deck, camera mast, rocker-bogie linkage and cleated wheels over sinusoidal terrain.', ['Wheel cleats', 6, 10, 14], roverRockerBogie),
  cyberStudy('orbital-servicing-arm', 'Orbital robotic servicing arm', 'Illustration', ['robotics', 'aerospace'], ['Canadarm', 'satellite servicing arm', '7-DOF manipulator'], 'A multi-jointed orbital manipulator arm reaching out with a snare grapple end-effector.', 'Variable-width articulated boom links connected by rotary servo joints.', ['Arm segments', 3, 5, 5], orbitalServicingArm),
  cyberStudy('nanobot-medical-assembler', 'Acoustic medical nanobot', 'Illustration', ['nanotechnology', 'bioelectronics'], ['micro-swimmer', 'flagellated nanobot', 'molecular courier'], 'A micron-scale faceted cargo capsule propelled through fluids by oscillating helical nano-flagella.', 'Hexagonal micro-capsule with trailing sinusoidal propulsive flagella.', ['Flagella strands', 2, 4, 6], nanobotAssembler),
  cyberStudy('dna-origami-nanocage', 'DNA origami nanocage', 'Illustration', ['nanotechnology', 'polyhedra'], ['DNA octahedron', 'molecular nanocage', 'folded DNA frame'], 'A self-assembled octahedral nanoscale payload cage whose edges are woven from braided DNA double helices.', 'Projected octahedron edges overlaid with sinusoidal braided helical strands.', ['Helical twists', 3, 5, 8], dnaOrigamiNanocage, 'math-derived'),
  cyberStudy('synthetic-muscle-braid', 'McKibben pneumatic muscle', 'Illustration', ['robotics', 'biomechatronics'], ['braided artificial muscle', 'pneumatic actuator', 'synthetic fiber bundle'], 'A counter-wound helical fiber sleeve that contracts forcefully when its internal elastomer bladder is pressurized.', 'Counter-helical sinusoidal braid constrained inside a tapered spindle envelope.', ['Braid strands', 4, 7, 10], syntheticMuscleBraid, 'math-derived'),
  cyberStudy('cyber-circuit-tattoo', 'Epidermal bio-circuit tattoo', 'Electronics', ['bioelectronics', 'circuits'], ['stretchable electronics', 'skin sensor', 'serpentine trace'], 'Ultra-thin skin-mounted stretchable electronics using serpentine horseshoe traces that flex without fracturing.', 'Central bio-sensor die radiating six sinusoidal strain-relieving serpentine leads.', ['Serpentine waves', 3, 5, 8], cyberCircuitTattoo, 'math-derived'),
  cyberStudy('haptic-ultrasonic-array', 'Mid-air ultrasonic haptics', 'Electronics', ['acoustics', 'hud'], ['ultrasonic touch', 'acoustic focal point', 'phased haptics'], 'A planar array of ultrasonic transducers steering phase-delayed acoustic beams into a tactile mid-air pressure node.', 'Linear emitter array converging phase rays onto an elevated acoustic pressure halo.', ['Transducers', 6, 10, 15], hapticUltrasonicArray, 'math-derived'),
  cyberStudy('plasma-stealth-airfoil', 'Hypersonic plasma airfoil', 'Physics', ['aerospace', 'plasma'], ['diamond airfoil', 'oblique bow shock', 'hypersonic stealth'], 'A double-wedge hypersonic wing slicing through an attached oblique shock and ionized plasma sheath.', 'Diamond airfoil cross-section enveloped by nested oblique bow-shock curves.', ['Shock layers', 3, 5, 8], plasmaStealthAirfoil),
  cyberStudy('orbital-drop-capsule', 'Orbital reentry drop pod', 'Illustration', ['aerospace', 'propulsion'], ['reentry capsule', 'ablative heatshield', 'grid-fin pod'], 'A blunt-body orbital drop capsule stabilized by titanium grid fins while plowing through a glowing hypersonic bow shock.', 'Conical capsule silhouette, shoulder lattice fins and nested parabolic bow-shock waves.', ['Shock waves', 3, 5, 8], orbitalDropCapsule),
]
