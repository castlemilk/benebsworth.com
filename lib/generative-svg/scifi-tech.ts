import type { Mark, Point, Study } from './definition'
import {
  clampPoint,
  cubicSpline,
  dotMark,
  hatchPolygon,
  polyFill,
  stipplePolygon,
  strokeLine,
  variableRibbon,
} from './engraving'

const { PI, cos, sin, hypot, abs, atan2, min, max, sqrt } = Math
const tau = 2 * PI

const rot3 = ([x, y, z]: [number, number, number], yaw: number, pitch: number): [number, number, number] => {
  const cy = cos(yaw)
  const sy = sin(yaw)
  const cp = cos(pitch)
  const sp = sin(pitch)
  const x1 = x * cy + z * sy
  const z1 = -x * sy + z * cy
  const y2 = y * cp - z1 * sp
  const z2 = y * sp + z1 * cp
  return [x1, y2, z2]
}
const proj2 = ([x, y]: [number, number, number], [cx, cy]: Point, scale = 1): Point => [cx + x * scale, cy - y * scale]

function techStudy(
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
    tags: ['scifi', 'futuristic', ...tags],
    aliases,
    parameters: [{ key: 'detail', label, min: minV, max: maxV, step: 1, initial }],
    model: ({ detail }) => ({ marks: draw(detail) }),
  }
}

// 1. Orbital Ring Station (paired with 3D model!)
function orbitalRingStation(spokes: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 122
  const proj = (x: number, y: number, z: number): Point =>
    proj2(rot3([x, y, z], 0.42, 0.92), [cx, cy], 1.0)

  // Outer & inner torus habitat ellipses
  for (const [r, z, role, stroke] of [
    [104, 8, 'ink', undefined],
    [104, -8, 'ink', 'fine'],
    [82, 8, 'ink', 'fine'],
    [82, -8, 'ink', 'hairline'],
    [93, 12, 'accent', 'hairline'],
  ] as const) {
    const pts = Array.from({ length: 72 }, (_, i) => {
      const a = (tau * i) / 72
      return clampPoint(proj(r * cos(a), r * sin(a), z))
    })
    marks.push(strokeLine(pts, role, { closed: true, stroke }))
  }
  // Structural truss bays along the ring
  const bays = spokes * 4
  for (let i = 0; i < bays; i++) {
    const a0 = (tau * i) / bays
    const a1 = (tau * (i + 1)) / bays
    const p0 = clampPoint(proj(104 * cos(a0), 104 * sin(a0), 8))
    const p1 = clampPoint(proj(104 * cos(a0), 104 * sin(a0), -8))
    const p2 = clampPoint(proj(82 * cos(a0), 82 * sin(a0), 8))
    const p3 = clampPoint(proj(93 * cos(a1), 93 * sin(a1), -8))
    marks.push(strokeLine([p0, p1], 'ink', { stroke: 'hairline' }))
    marks.push(strokeLine([p0, p2], 'ink', { stroke: 'hairline' }))
    if (i % 2 === 0) marks.push(strokeLine([p2, p3], 'accent', { stroke: 'hairline' }))
  }
  // Zero-G docking hub & axial radiator mast
  marks.push(strokeLine([clampPoint(proj(0, 0, -68)), clampPoint(proj(0, 0, 74))], 'ink', { stroke: 'fine' }))
  for (const z of [-44, -18, 18, 44]) {
    const r = abs(z) < 25 ? 20 : 12
    const pts = Array.from({ length: 32 }, (_, i) => {
      const a = (tau * i) / 32
      return clampPoint(proj(r * cos(a), r * sin(a), z))
    })
    marks.push(polyFill(pts, 'ink', abs(z) < 25 ? 'wash' : 'mist'))
    marks.push(strokeLine(pts, 'ink', { closed: true, stroke: 'fine' }))
  }
  // Radial pressurized elevator spokes
  for (let i = 0; i < spokes; i++) {
    const a = (tau * i) / spokes + 0.25
    const inner = clampPoint(proj(18 * cos(a), 18 * sin(a), 0))
    const outer = clampPoint(proj(82 * cos(a), 82 * sin(a), 0))
    marks.push(strokeLine([inner, outer], i % 2 === 0 ? 'accent' : 'ink', { stroke: 'fine' }))
    marks.push(dotMark(outer, 2.3, 'accent', 'deep'))
  }
  // Solar radiator wings on the mast
  for (const side of [-1, 1] as const) {
    const wing = [
      clampPoint(proj(side * 12, 0, -52)),
      clampPoint(proj(side * 46, 0, -52)),
      clampPoint(proj(side * 46, 0, -34)),
      clampPoint(proj(side * 12, 0, -34)),
    ]
    marks.push(polyFill(wing, 'accent', 'mist'), strokeLine(wing, 'accent', { closed: true, stroke: 'hairline' }))
  }
  return marks
}

// 2. Deep-Space Reconnaissance Probe
function deepSpaceProbe(panels: number): Mark[] {
  const marks: Mark[] = []
  // High-gain parabolic dish tilted toward upper left
  const dishPts = Array.from({ length: 48 }, (_, i): Point => {
    const a = (tau * i) / 48
    return clampPoint([112 + 44 * cos(a) * 0.72 - 24 * sin(a) * 0.45, 92 + 44 * cos(a) * 0.45 + 34 * sin(a) * 0.85])
  })
  marks.push(polyFill(dishPts, 'ink', 'wash'), strokeLine(dishPts, 'ink', { closed: true }))
  // Concentric dish ribs + feed horn tripod
  for (let r = 0.35; r <= 0.85; r += 0.25) {
    const ring = dishPts.map(([x, y]): Point => [112 + (x - 112) * r, 92 + (y - 92) * r])
    marks.push(strokeLine(ring, 'ink', { closed: true, stroke: 'hairline' }))
  }
  const horn: Point = [72, 66]
  for (const idx of [4, 20, 36]) marks.push(strokeLine([dishPts[idx], horn], 'accent', { stroke: 'fine' }))
  marks.push(dotMark(horn, 3, 'accent', 'deep'))
  // Octagonal instrument bus behind dish
  const bus: Point[] = [[138, 90], [176, 86], [192, 108], [186, 140], [156, 148], [134, 128]]
  marks.push(polyFill(bus, 'ink', 'shade'), strokeLine(bus, 'ink', { closed: true }))
  marks.push(...hatchPolygon(bus, { angle: 0.7, spacing: 7, role: 'ink', stroke: 'hairline' }))
  // RTG nuclear finned power boom
  const rtg: Point[] = [[186, 134], [254, 174], [248, 184], [180, 144]]
  marks.push(polyFill(rtg, 'accent', 'wash'), strokeLine(rtg, 'ink', { closed: true, stroke: 'fine' }))
  for (let i = 1; i <= 6; i++) {
    const t = i / 7
    const bx = 183 + t * 68
    const by = 139 + t * 40
    marks.push(strokeLine([[bx - 6, by + 9], [bx + 6, by - 9]], 'accent', { stroke: 'hairline' }))
  }
  // Magnetometer lattice boom extending upper right
  marks.push(strokeLine([[176, 86], [286, 44]], 'ink', { stroke: 'fine' }))
  marks.push(strokeLine([[182, 92], [290, 50]], 'ink', { stroke: 'hairline' }))
  for (let i = 0; i < panels * 2; i++) {
    const t0 = i / (panels * 2)
    const t1 = (i + 1) / (panels * 2)
    marks.push(
      strokeLine(
        [
          [176 + t0 * 110, 86 - t0 * 42],
          [182 + t1 * 108, 92 - t1 * 42],
        ],
        'ink',
        { stroke: 'hairline' },
      ),
    )
  }
  marks.push(dotMark([288, 47], 3.2, 'accent', 'deep'))
  // Plasma wave whip antennas
  marks.push(strokeLine([[156, 148], [122, 214]], 'accent', { stroke: 'hairline', dash: 'dashed' }))
  marks.push(strokeLine([[156, 148], [194, 218]], 'accent', { stroke: 'hairline', dash: 'dashed' }))
  return marks
}

// 3. Starship Aerospike / Bell Propulsion Nozzle & Mach Diamonds
function propulsionNozzle(diamonds: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  // Combustion chamber & regenerative cooling manifold
  const chamber: Point[] = [[124, 22], [196, 22], [192, 54], [176, 70], [144, 70], [128, 54]]
  marks.push(polyFill(chamber, 'ink', 'shade'), strokeLine(chamber, 'ink', { closed: true }))
  // De Laval parabolic bell nozzle
  const leftBell: Point[] = Array.from({ length: 20 }, (_, i) => {
    const t = i / 19
    return [cx - 16 - 50 * sqrt(t), 70 + 78 * t] as Point
  })
  const rightBell: Point[] = Array.from({ length: 20 }, (_, i) => {
    const t = 1 - i / 19
    return [cx + 16 + 50 * sqrt(t), 70 + 78 * t] as Point
  })
  const bellPoly = [...leftBell, ...rightBell]
  marks.push(polyFill(bellPoly, 'ink', 'wash'), strokeLine(bellPoly, 'ink', { closed: true }))
  // Regenerative cooling channels along the bell
  for (let i = -5; i <= 5; i++) {
    const f = i / 5.5
    const pts = Array.from({ length: 16 }, (_, j): Point => {
      const t = j / 15
      return [cx + f * (16 + 50 * sqrt(t)), 70 + 78 * t]
    })
    marks.push(strokeLine(pts, 'ink', { stroke: 'hairline' }))
  }
  // External circumferential stiffener bands
  for (const y of [88, 108, 128, 146]) {
    const t = (y - 70) / 78
    const w = 16 + 50 * sqrt(t)
    marks.push(strokeLine([[cx - w - 3, y], [cx + w + 3, y]], 'ink', { stroke: 'fine' }))
  }
  // Supersonic exhaust plume & shock Mach diamonds
  const plume: Point[] = [[cx - 60, 148], [cx - 42, 224], [cx + 42, 224], [cx + 60, 148]]
  marks.push(polyFill(plume, 'accent', 'mist'))
  for (let i = 0; i < diamonds; i++) {
    const y0 = 152 + (i * 70) / diamonds
    const y1 = 152 + ((i + 1) * 70) / diamonds
    const ym = (y0 + y1) / 2
    const w = 36 * (1 - 0.12 * i)
    const diamond: Point[] = [[cx, y0], [cx + w, ym], [cx, y1], [cx - w, ym]]
    marks.push(polyFill(diamond, 'accent', i === 0 ? 'shade' : 'wash'))
    marks.push(strokeLine(diamond, 'accent', { closed: true, stroke: 'fine' }))
  }
  marks.push(strokeLine([[cx - 56, 148], [cx - 38, 224]], 'accent', { stroke: 'hairline', dash: 'dashed' }))
  marks.push(strokeLine([[cx + 56, 148], [cx + 38, 224]], 'accent', { stroke: 'hairline', dash: 'dashed' }))
  return marks
}

// 4. Mecha Exo-Actuator Hydraulic Limb
function mechaExoActuator(segments: number): Mark[] {
  const marks: Mark[] = []
  // Articulated upper & lower structural linkage around knee/elbow servo joint
  const hub: Point = [148, 122]
  marks.push(
    { kind: 'circle', center: hub, radius: 26, role: 'ink', paint: 'fill', tone: 'wash' },
    { kind: 'circle', center: hub, radius: 26, role: 'ink' },
    { kind: 'circle', center: hub, radius: 17, role: 'accent', stroke: 'fine' },
    { kind: 'circle', center: hub, radius: 8, role: 'ink', paint: 'fill', tone: 'deep' },
  )
  // Upper femur/humerus armored truss going to top-left
  const upper: Point[] = [[54, 42], [96, 26], [164, 98], [134, 126]]
  marks.push(polyFill(upper, 'ink', 'wash'), strokeLine(upper, 'ink', { closed: true }))
  // Lower tibia/forearm going to bottom-right
  const lower: Point[] = [[164, 114], [272, 178], [248, 210], [138, 144]]
  marks.push(polyFill(lower, 'ink', 'wash'), strokeLine(lower, 'ink', { closed: true }))
  // Twin hydraulic pistons bridging the joint
  for (const [a, b] of [
    [[86, 56], [198, 134]] as [Point, Point],
    [[64, 72], [182, 162]] as [Point, Point],
  ]) {
    const mid: Point = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
    marks.push(strokeLine([a, mid], 'ink', { stroke: undefined }))
    marks.push(strokeLine([mid, b], 'accent', { stroke: 'fine' }))
    marks.push(dotMark(a, 3, 'ink', 'deep'), dotMark(b, 3, 'accent', 'deep'))
  }
  // Actuator rib ticks & armor plates
  for (let i = 1; i <= segments; i++) {
    const t = i / (segments + 1)
    const p1: Point = [76 + t * 72, 40 + t * 68]
    const p2: Point = [60 + t * 76, 56 + t * 66]
    marks.push(strokeLine([p1, p2], 'ink', { stroke: 'hairline' }))
    const q1: Point = [164 + t * 92, 122 + t * 60]
    const q2: Point = [150 + t * 92, 142 + t * 60]
    marks.push(strokeLine([q1, q2], 'accent', { stroke: 'hairline' }))
  }
  // Angular range protractor arc around servo
  const arc = Array.from({ length: 28 }, (_, i): Point => {
    const a = -0.9 + (1.8 * i) / 27
    return [hub[0] + 38 * cos(a), hub[1] + 38 * sin(a)]
  })
  marks.push(strokeLine(arc, 'guide', { stroke: 'hairline', dash: 'dotted' }))
  return marks
}

// 5. Neural Lace Cortical Mesh Implant
function neuralLaceImplant(nodes: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  // Hexagonal flexible electrode lattice warped over a cortical dome
  const pts: Point[][] = []
  const rows = nodes
  const cols = nodes + 2
  for (let r = 0; r < rows; r++) {
    const row: Point[] = []
    for (let c = 0; c < cols; c++) {
      const u = (c + (r % 2) * 0.5) / (cols - 0.5) * 2 - 1
      const v = (r / (rows - 1)) * 2 - 1
      const d = hypot(u * 0.9, v * 0.85)
      const dome = d < 1.15 ? 1 - 0.22 * d * d : 0.7
      row.push(clampPoint([cx + u * 114 * dome, cy + v * 82 * dome - 16 * (1 - min(1, d * d))]))
    }
    pts.push(row)
  }
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const p = pts[r][c]
      if (c + 1 < cols) marks.push(strokeLine([p, pts[r][c + 1]], 'ink', { stroke: 'hairline' }))
      if (r + 1 < rows) {
        marks.push(strokeLine([p, pts[r + 1][c]], 'ink', { stroke: 'hairline' }))
        const nc = r % 2 === 0 ? c - 1 : c + 1
        if (nc >= 0 && nc < cols) marks.push(strokeLine([p, pts[r + 1][nc]], 'ink', { stroke: 'hairline' }))
      }
      const isActive = (r + c) % 3 === 0
      marks.push(dotMark(p, isActive ? 2.8 : 1.7, isActive ? 'accent' : 'ink', isActive ? 'deep' : 'shade'))
    }
  }
  // Micro-transceiver ribbon tail
  marks.push(
    ...variableRibbon((t) => [cx + 22 * sin(t * 2.4), 192 + 34 * t], (t) => 8 * (1 - 0.5 * t), 'accent', {
      steps: 12,
      tone: 'wash',
    }),
  )
  return marks
}

// 6. Quantum Dilution Refrigerator Chandelier
function quantumCryostat(stages: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const yTop = 26
  const yBot = 196
  const plateWidths = Array.from({ length: stages }, (_, i) => 94 - i * (48 / max(1, stages - 1)))
  // Vertical suspension rods
  for (const frac of [-0.78, -0.35, 0.35, 0.78]) {
    marks.push(strokeLine([[cx + frac * 76, yTop], [cx + frac * 48, yBot]], 'ink', { stroke: 'hairline' }))
  }
  // Coaxial microwave cryo-lines descending between thermal plates
  for (let c = -3; c <= 3; c++) {
    const pts: Point[] = []
    for (let i = 0; i < stages; i++) {
      const y = yTop + ((yBot - yTop) * i) / (stages - 1)
      const x = cx + c * (14 - i * 1.1) + (i % 2 === 0 ? 4 : -4)
      pts.push(clampPoint([x, y]))
    }
    marks.push(cubicSpline(pts, abs(c) <= 1 ? 'accent' : 'ink', { stroke: 'fine' }))
  }
  // Gold-plated OFHC copper thermal flange plates (50K -> 4K -> Still -> 100mK -> 15mK Mixing Chamber)
  for (let i = 0; i < stages; i++) {
    const y = yTop + ((yBot - yTop) * i) / (stages - 1)
    const w = plateWidths[i]
    const h = 11 - i * 0.8
    const rim = Array.from({ length: 40 }, (_, j): Point => {
      const a = (tau * j) / 40
      return [cx + w * cos(a), y + h * sin(a)]
    })
    marks.push(polyFill(rim, i === stages - 1 ? 'accent' : 'ink', i === stages - 1 ? 'shade' : 'wash'))
    marks.push(strokeLine(rim, 'ink', { closed: true, stroke: 'fine' }))
  }
  // QPU quantum processor chip suspended beneath mixing chamber
  const qpu: Point[] = [[cx - 22, yBot + 6], [cx + 22, yBot + 6], [cx + 16, yBot + 26], [cx - 16, yBot + 26]]
  marks.push(polyFill(qpu, 'accent', 'deep'), strokeLine(qpu, 'ink', { closed: true }))
  return marks
}

// 7. Silicon Photonic Waveguide Chip (Mach–Zehnder Interferometer Array)
function photonicChip(lanes: number): Mark[] {
  const marks: Mark[] = []
  const die: Point[] = [[36, 36], [284, 36], [284, 204], [36, 204]]
  marks.push(polyFill(die, 'ink', 'mist'), strokeLine(die, 'ink', { closed: true, stroke: 'fine' }))
  // Optical waveguide channels with directional couplers & phase-shifter heaters
  for (let i = 0; i < lanes; i++) {
    const y = 56 + ((128) * i) / max(1, lanes - 1)
    const pts: Point[] = []
    for (let j = 0; j <= 48; j++) {
      const x = 44 + (232 * j) / 48
      // Smooth S-bend coupling pinch toward neighboring channel
      const pinch =
        i % 2 === 0 && i + 1 < lanes
          ? 7 * Math.exp(-(((x - 120) / 24) ** 2)) + 7 * Math.exp(-(((x - 204) / 24) ** 2))
          : i % 2 === 1
            ? -7 * Math.exp(-(((x - 120) / 24) ** 2)) - 7 * Math.exp(-(((x - 204) / 24) ** 2))
            : 0
      pts.push(clampPoint([x, y + pinch]))
    }
    marks.push(strokeLine(pts, i % 2 === 0 ? 'accent' : 'ink', { stroke: 'fine' }))
    // Grating fiber input/output couplers at die edges
    marks.push(strokeLine([[24, y], [44, y]], 'ink', { stroke: 'hairline' }))
    marks.push(strokeLine([[276, y], [296, y]], 'ink', { stroke: 'hairline' }))
    // Thermal phase-shifter pads between couplers
    if (i % 2 === 0) {
      const pad: Point[] = [[148, y - 4], [176, y - 4], [176, y + 4], [148, y + 4]]
      marks.push(polyFill(pad, 'accent', 'shade'), strokeLine(pad, 'accent', { closed: true, stroke: 'hairline' }))
    }
  }
  // Micro-ring optical resonators
  for (const [rx, ry] of [[92, 120], [162, 74], [162, 166], [232, 120]] as Point[]) {
    marks.push({ kind: 'circle', center: [rx, ry], radius: 11, role: 'accent', stroke: 'fine' })
  }
  return marks
}

// 8. Holographic Targeting Reticle HUD
function holographicReticle(ticks: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  // Concentric calibration rings with segmented arcs
  for (const [r, role, dash] of [
    [94, 'guide', 'dotted'],
    [76, 'ink', undefined],
    [54, 'accent', 'dashed'],
    [24, 'ink', undefined],
  ] as const) {
    marks.push({ kind: 'circle', center: [cx, cy], radius: r, role, stroke: r === 76 ? 'fine' : 'hairline', dash })
  }
  // Azimuth tick marks around perimeter
  for (let i = 0; i < ticks; i++) {
    const a = (tau * i) / ticks
    const r0 = i % 4 === 0 ? 70 : 76
    const r1 = i % 4 === 0 ? 88 : 82
    marks.push(
      strokeLine(
        [
          [cx + r0 * cos(a), cy + r0 * sin(a)],
          [cx + r1 * cos(a), cy + r1 * sin(a)],
        ],
        i % 4 === 0 ? 'accent' : 'ink',
        { stroke: i % 4 === 0 ? 'fine' : 'hairline' },
      ),
    )
  }
  // Corner framing brackets & stadiametric rangefinder bars
  for (const sx of [-1, 1] as const) {
    for (const sy of [-1, 1] as const) {
      marks.push(
        strokeLine(
          [
            [cx + sx * 108, cy + sy * 62],
            [cx + sx * 124, cy + sy * 62],
            [cx + sx * 124, cy + sy * 82],
          ],
          'ink',
          { stroke: 'fine' },
        ),
      )
    }
    marks.push(strokeLine([[cx + sx * 30, cy], [cx + sx * 104, cy]], 'accent', { stroke: 'hairline' }))
    for (let k = 1; k <= 4; k++) {
      marks.push(strokeLine([[cx + sx * (36 + k * 14), cy - 4], [cx + sx * (36 + k * 14), cy + 4]], 'ink', { stroke: 'hairline' }))
    }
  }
  marks.push(dotMark([cx, cy], 3, 'accent', 'deep'))
  return marks
}

// 9. Cybernetic Mechanical Iris Aperture
function cyberneticIris(blades: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  const rOuter = 94
  const rInner = 34
  marks.push(
    { kind: 'circle', center: [cx, cy], radius: rOuter, role: 'ink', paint: 'fill', tone: 'mist' },
    { kind: 'circle', center: [cx, cy], radius: rOuter, role: 'ink' },
    { kind: 'circle', center: [cx, cy], radius: rOuter - 8, role: 'guide', stroke: 'hairline', dash: 'dashed' },
  )
  for (let i = 0; i < blades; i++) {
    const a0 = (tau * i) / blades
    const a1 = (tau * (i + 1.55)) / blades
    const a2 = (tau * (i + 0.55)) / blades
    const blade: Point[] = [
      [cx + rOuter * 0.91 * cos(a0), cy + rOuter * 0.91 * sin(a0)],
      [cx + rInner * cos(a1), cy + rInner * sin(a1)],
      [cx + rInner * 1.15 * cos(a2), cy + rInner * 1.15 * sin(a2)],
      [cx + rOuter * 0.88 * cos(a2 - 0.12), cy + rOuter * 0.88 * sin(a2 - 0.12)],
    ]
    marks.push(polyFill(blade, i % 2 === 0 ? 'ink' : 'accent', i % 2 === 0 ? 'wash' : 'mist'))
    marks.push(strokeLine(blade, 'ink', { closed: true, stroke: 'fine' }))
    marks.push(dotMark([cx + rOuter * 0.82 * cos(a0 + 0.12), cy + rOuter * 0.82 * sin(a0 + 0.12)], 2, 'accent', 'deep'))
  }
  marks.push({ kind: 'circle', center: [cx, cy], radius: rInner, role: 'accent', stroke: 'fine' })
  return marks
}

// 10. Phased-Array Radar Beamforming Pattern
function phasedArrayRadar(elements: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const baseY = 198
  const steer = 0.28 // radians off boresight
  // Antenna emitter elements along baseline
  const spacing = 190 / (elements - 1)
  for (let i = 0; i < elements; i++) {
    const x = 65 + i * spacing
    marks.push(strokeLine([[x, baseY], [x, baseY + 12]], 'ink', { stroke: 'fine' }))
    marks.push(dotMark([x, baseY], 2.8, 'accent', 'deep'))
  }
  marks.push(strokeLine([[52, baseY + 12], [268, baseY + 12]], 'ink'))
  // Array factor polar radiation pattern |sin(Nψ/2) / (N sin(ψ/2))|
  const lobePts: Point[] = []
  for (let i = 0; i <= 180; i++) {
    const theta = -PI / 2 + (PI * i) / 180
    const psi = PI * (sin(theta) - sin(steer))
    const af = abs(sin(psi / 2)) < 1e-5 ? 1 : abs(sin((elements * psi) / 2) / (elements * sin(psi / 2)))
    const r = 168 * Math.pow(af, 0.72)
    lobePts.push(clampPoint([cx + r * sin(theta), baseY - r * cos(theta)]))
  }
  marks.push(polyFill([[cx, baseY], ...lobePts], 'accent', 'wash'))
  marks.push(strokeLine(lobePts, 'accent', { stroke: 'fine' }))
  // Steered main-beam wavefront arcs
  for (let w = 1; w <= 5; w++) {
    const r = 28 + w * 26
    const arc = Array.from({ length: 24 }, (_, j): Point => {
      const a = steer - 0.32 + (0.64 * j) / 23
      return clampPoint([cx + r * sin(a), baseY - r * cos(a)])
    })
    marks.push(strokeLine(arc, 'ink', { stroke: 'hairline', dash: w % 2 === 0 ? 'dashed' : undefined }))
  }
  return marks
}

// 11. Autonomous Quad-Rotor Recon Drone Frame
function autonomousDrone(rotors: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  const arms = rotors
  // Central carbon fuselage
  const chassis: Point[] = [[cx, cy - 34], [cx + 22, cy - 12], [cx + 18, cy + 28], [cx, cy + 38], [cx - 18, cy + 28], [cx - 22, cy - 12]]
  marks.push(polyFill(chassis, 'ink', 'shade'), strokeLine(chassis, 'ink', { closed: true }))
  // Optical LIDAR turret dome in center
  marks.push({ kind: 'circle', center: [cx, cy - 4], radius: 10, role: 'accent', paint: 'fill', tone: 'deep' })
  // Radial propulsion arms & shrouded ducted rotors
  for (let i = 0; i < arms; i++) {
    const a = (tau * i) / arms + PI / arms
    const rx = cx + 82 * cos(a)
    const ry = cy + 62 * sin(a)
    const p0: Point = [cx + 16 * cos(a), cy + 16 * sin(a)]
    const p1: Point = [rx, ry]
    marks.push(strokeLine([p0, p1], 'ink'))
    marks.push(
      { kind: 'circle', center: p1, radius: 26, role: 'ink', paint: 'fill', tone: 'mist' },
      { kind: 'circle', center: p1, radius: 26, role: 'ink', stroke: 'fine' },
      { kind: 'circle', center: p1, radius: 22, role: 'accent', stroke: 'hairline', dash: 'dashed' },
      dotMark(p1, 3.2, 'accent', 'deep'),
    )
    // Spinning propeller blades
    for (let b = 0; b < 3; b++) {
      const ba = a + (tau * b) / 3 + 0.4
      marks.push(strokeLine([p1, [rx + 19 * cos(ba), ry + 19 * sin(ba)]], 'ink', { stroke: 'hairline' }))
    }
  }
  return marks
}

// 12. LIDAR Point-Cloud Terrain Scan
function lidarPointCloud(rings: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 136
  // Elevated wireframe terrain heightfield + radial laser sweep cones
  const elev = (x: number, y: number) =>
    22 * Math.exp(-(((x - 0.35) ** 2 + (y + 0.2) ** 2) / 0.16)) +
    15 * Math.exp(-(((x + 0.45) ** 2 + (y - 0.15) ** 2) / 0.2)) -
    10 * Math.exp(-(((x) ** 2 + (y - 0.5) ** 2) / 0.15))

  for (let i = 1; i <= rings; i++) {
    const r = (i / rings) * 0.95
    const pts: Point[] = []
    for (let j = 0; j <= 44; j++) {
      const a = (tau * j) / 44
      const ux = r * cos(a)
      const uy = r * sin(a)
      const z = elev(ux, uy)
      const p = clampPoint([cx + ux * 124, cy + uy * 64 - z])
      pts.push(p)
      if (j % 3 === 0) marks.push(dotMark(p, z > 10 ? 1.8 : 1.1, z > 10 ? 'accent' : 'ink', z > 10 ? 'deep' : 'shade'))
    }
    marks.push(strokeLine(pts, 'ink', { closed: true, stroke: 'hairline' }))
  }
  // Sensor origin overhead + scanning fan beams
  const sensor: Point = [160, 26]
  marks.push(dotMark(sensor, 3.5, 'accent', 'deep'))
  for (let k = -3; k <= 3; k++) {
    marks.push(strokeLine([sensor, [160 + k * 34, 152 - abs(k) * 6]], 'accent', { stroke: 'hairline', dash: 'dotted' }))
  }
  return marks
}

// 13. Orbital Hohmann Transfer Trajectory
function hohmannTransfer(ticks: number): Mark[] {
  const marks: Mark[] = []
  const cx = 148
  const cy = 122
  const r1 = 36
  const r2 = 96
  // Central gravitating body
  marks.push({ kind: 'circle', center: [cx, cy], radius: 14, role: 'ink', paint: 'fill', tone: 'deep' })
  // Inner parking orbit & outer target orbit
  marks.push(
    { kind: 'circle', center: [cx, cy], radius: r1, role: 'ink', stroke: 'fine' },
    { kind: 'circle', center: [cx, cy], radius: r2, role: 'ink', stroke: 'fine' },
  )
  // Elliptical Hohmann transfer semi-orbit: a = (r1 + r2) / 2, c = (r2 - r1) / 2
  const a = (r1 + r2) / 2
  const c = (r2 - r1) / 2
  const b = sqrt(a * a - c * c)
  const transferPts = Array.from({ length: 48 }, (_, i): Point => {
    const t = PI - (PI * i) / 47
    return clampPoint([cx + c + a * cos(t), cy - b * sin(t)])
  })
  marks.push(strokeLine(transferPts, 'accent'))
  // Return half ghosted
  const returnPts = Array.from({ length: 36 }, (_, i): Point => {
    const t = (PI * i) / 35
    return clampPoint([cx + c + a * cos(t), cy + b * sin(t)])
  })
  marks.push(strokeLine(returnPts, 'guide', { stroke: 'hairline', dash: 'dashed' }))
  // Burn delta-v impulse vectors & spacecraft markers along transfer
  const burn1: Point = [cx - r1, cy]
  const burn2: Point = [cx + r2, cy]
  marks.push(dotMark(burn1, 3.8, 'accent', 'deep'), dotMark(burn2, 3.8, 'accent', 'deep'))
  marks.push(strokeLine([burn1, [burn1[0], burn1[1] - 32]], 'accent', { stroke: 'fine' }))
  marks.push(strokeLine([burn2, [burn2[0], burn2[1] + 32]], 'accent', { stroke: 'fine' }))
  for (let i = 1; i <= ticks; i++) {
    const idx = Math.floor((i * (transferPts.length - 1)) / (ticks + 1))
    marks.push(dotMark(transferPts[idx], 2, 'ink', 'shade'))
  }
  return marks
}

// 14. Walker-Delta Satellite Constellation Shell
function satelliteConstellation(planes: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  const rPlanet = 42
  const rOrbit = 94
  marks.push(
    { kind: 'circle', center: [cx, cy], radius: rPlanet, role: 'ink', paint: 'fill', tone: 'wash' },
    { kind: 'circle', center: [cx, cy], radius: rPlanet, role: 'ink', stroke: 'fine' },
  )
  // Latitude/longitude lines on planet
  for (const ry of [12, 26]) {
    const lat = Array.from({ length: 32 }, (_, i): Point => [cx + rPlanet * cos((tau * i) / 32), cy + ry * sin((tau * i) / 32)])
    marks.push(strokeLine(lat, 'guide', { stroke: 'hairline' }))
  }
  const sats: Point[] = []
  for (let p = 0; p < planes; p++) {
    const raan = (PI * p) / planes
    const pts = Array.from({ length: 64 }, (_, i): Point => {
      const nu = (tau * i) / 64
      const x = rOrbit * cos(nu)
      const y = rOrbit * sin(nu) * cos(0.95)
      const z = rOrbit * sin(nu) * sin(0.95)
      const rx = x * cos(raan) - y * sin(raan)
      const ry = x * sin(raan) + y * cos(raan)
      return clampPoint([cx + rx, cy + ry * 0.45 - z * 0.72])
    })
    marks.push(strokeLine(pts, 'ink', { closed: true, stroke: 'hairline' }))
    for (let s = 0; s < 4; s++) {
      const pt = pts[(s * 16 + p * 5) % 64]
      sats.push(pt)
      marks.push(dotMark(pt, 2.6, 'accent', 'deep'))
    }
  }
  // Inter-satellite optical laser links between nearest neighbors
  for (let i = 0; i < sats.length; i++) {
    for (let j = i + 1; j < sats.length; j++) {
      if (hypot(sats[i][0] - sats[j][0], sats[i][1] - sats[j][1]) < 56) {
        marks.push(strokeLine([sats[i], sats[j]], 'accent', { stroke: 'hairline', dash: 'dotted' }))
      }
    }
  }
  return marks
}

// 15. Carbon-Nanotube Space Elevator Tether
function spaceElevator(climbers: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  // Curved planetary horizon at bottom
  const horizon = Array.from({ length: 56 }, (_, i): Point => {
    const a = -PI / 2 - 0.52 + (1.04 * i) / 55
    return clampPoint([cx + 260 * cos(a), 446 + 260 * sin(a)])
  })
  const planetPoly: Point[] = [...horizon, [292, 224], [28, 224]]
  marks.push(polyFill(planetPoly, 'ink', 'wash'), strokeLine(horizon, 'ink'))
  // Equatorial anchor platform
  const anchor: Point[] = [[cx - 20, 184], [cx + 20, 184], [cx + 14, 194], [cx - 14, 194]]
  marks.push(polyFill(anchor, 'ink', 'deep'), strokeLine(anchor, 'ink', { closed: true }))
  // Tapered tension-balanced nanotube ribbon rising to geostationary counterweight
  marks.push(
    ...variableRibbon((t) => [cx, 184 - 156 * t], (t) => 1.6 + 5.4 * sin(t * PI), 'ink', { steps: 24, tone: 'wash' }),
  )
  // Geostationary station ring + asteroid counterweight
  const geoY = 92
  marks.push(
    strokeLine([[cx - 46, geoY], [cx + 46, geoY]], 'accent', { stroke: 'fine' }),
    strokeLine([[cx - 32, geoY - 6], [cx + 32, geoY - 6]], 'ink', { stroke: 'hairline' }),
    strokeLine([[cx - 32, geoY + 6], [cx + 32, geoY + 6]], 'ink', { stroke: 'hairline' }),
  )
  const counterweight: Point[] = [[cx - 18, 24], [cx + 16, 20], [cx + 24, 34], [cx + 8, 44], [cx - 16, 40]]
  marks.push(polyFill(counterweight, 'ink', 'shade'), strokeLine(counterweight, 'ink', { closed: true }))
  // Electromagnetic laser-powered climber carriages
  for (let i = 0; i < climbers; i++) {
    const y = 166 - (i * 110) / max(1, climbers - 1)
    if (abs(y - geoY) < 10) continue
    const car: Point[] = [[cx - 9, y - 5], [cx + 9, y - 5], [cx + 7, y + 5], [cx - 7, y + 5]]
    marks.push(polyFill(car, 'accent', 'deep'), strokeLine(car, 'ink', { closed: true, stroke: 'hairline' }))
  }
  return marks
}

// 16. Cybernetic Articulated Spine Exoskeleton
function cyberSpineExo(vertebrae: number): Mark[] {
  const marks: Mark[] = []
  for (let i = 0; i < vertebrae; i++) {
    const t = i / (vertebrae - 1)
    const y = 26 + 188 * t
    const x = 152 + 24 * sin(t * PI * 1.45 - 0.3)
    const w = 18 + 14 * sin(t * PI * 0.85)
    // Armored vertebral dorsal plate
    const plate: Point[] = [[x - w, y - 5], [x + w * 0.65, y - 7], [x + w, y], [x + w * 0.65, y + 7], [x - w, y + 5]]
    marks.push(polyFill(plate, 'ink', i % 2 === 0 ? 'wash' : 'shade'))
    marks.push(strokeLine(plate, 'ink', { closed: true, stroke: 'fine' }))
    // Spinous neural-bus dorsal fin
    marks.push(strokeLine([[x + w * 0.7, y], [x + w + 16, y + 4]], 'accent', { stroke: 'fine' }))
    marks.push(dotMark([x + w + 16, y + 4], 2, 'accent', 'deep'))
    // Bilateral myoelectric cables
    if (i > 0) {
      const pt = (i - 1) / (vertebrae - 1)
      const py = 26 + 188 * pt
      const px = 152 + 24 * sin(pt * PI * 1.45 - 0.3)
      marks.push(strokeLine([[px - 10, py], [x - 10, y]], 'accent', { stroke: 'hairline' }))
      marks.push(strokeLine([[px + 10, py], [x + 10, y]], 'ink', { stroke: 'hairline' }))
    }
  }
  return marks
}

// 17. Inertial Confinement Fusion Target Chamber
function fusionReactorCore(beams: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  // Spherical hohlraum target chamber shell
  marks.push(
    { kind: 'circle', center: [cx, cy], radius: 88, role: 'ink', paint: 'fill', tone: 'mist' },
    { kind: 'circle', center: [cx, cy], radius: 88, role: 'ink' },
    { kind: 'circle', center: [cx, cy], radius: 74, role: 'ink', stroke: 'hairline' },
  )
  // Converging petawatt laser beams onto central D-T fuel pellet
  for (let i = 0; i < beams; i++) {
    const a = (tau * i) / beams
    const pOut: Point = [cx + 104 * cos(a), cy + 104 * sin(a)]
    const pPort: Point = [cx + 80 * cos(a), cy + 80 * sin(a)]
    const pCore: Point = [cx + 14 * cos(a), cy + 14 * sin(a)]
    marks.push(strokeLine([pOut, pPort], 'ink', { stroke: undefined }))
    marks.push(strokeLine([pPort, pCore], 'accent', { stroke: 'fine' }))
    marks.push(dotMark(pPort, 2.4, 'ink', 'deep'))
  }
  // Ignition core plasma shock shells
  for (const [r, tone] of [[26, 'wash'], [16, 'shade'], [8, 'deep']] as const) {
    marks.push({ kind: 'circle', center: [cx, cy], radius: r, role: 'accent', paint: 'fill', tone })
  }
  marks.push({ kind: 'circle', center: [cx, cy], radius: 26, role: 'accent', stroke: 'hairline', dash: 'dashed' })
  return marks
}

// 18. Microfluidic Lab-on-a-Chip Bio-Array
function microfluidicBiochip(channels: number): Mark[] {
  const marks: Mark[] = []
  const chip: Point[] = [[30, 32], [290, 32], [290, 208], [30, 208]]
  marks.push(polyFill(chip, 'ink', 'mist'), strokeLine(chip, 'ink', { closed: true, stroke: 'fine' }))
  // Serpentine gradient mixer on left feeding parallel reaction wells
  for (let c = 0; c < channels; c++) {
    const y = 52 + (136 * c) / max(1, channels - 1)
    const snake: Point[] = [[44, y]]
    for (let s = 0; s < 6; s++) {
      const sx = 64 + s * 14
      const dy = s % 2 === 0 ? -7 : 7
      snake.push([sx, y + dy], [sx + 7, y + dy])
    }
    snake.push([160, y], [274, y])
    marks.push(strokeLine(snake, c % 2 === 0 ? 'accent' : 'ink', { stroke: 'fine' }))
    // Inlet reservoir port
    marks.push({ kind: 'circle', center: [44, y], radius: 5, role: 'ink', paint: 'fill', tone: 'shade' })
    // Assay reaction chambers along right bus
    for (let w = 0; w < 4; w++) {
      const wx = 180 + w * 26
      marks.push({ kind: 'circle', center: [wx, y], radius: 6, role: (w + c) % 3 === 0 ? 'accent' : 'ink', stroke: 'hairline' })
      if ((w + c) % 3 === 0) marks.push(dotMark([wx, y], 2.4, 'accent', 'deep'))
    }
  }
  return marks
}

// 19. FPGA Manhattan Routing Fabric
function fpgaRoutingFabric(grid: number): Mark[] {
  const marks: Mark[] = []
  const marginX = 48
  const marginY = 30
  const spanX = 224
  const spanY = 180
  const dx = spanX / grid
  const dy = spanY / grid
  // Switchbox routing tracks
  for (let i = 0; i <= grid; i++) {
    const x = marginX + i * dx
    const y = marginY + i * dy
    marks.push(strokeLine([[x, marginY], [x, marginY + spanY]], 'guide', { stroke: 'hairline' }))
    marks.push(strokeLine([[marginX, y], [marginX + spanX, y]], 'guide', { stroke: 'hairline' }))
  }
  // Configurable Logic Blocks (CLBs)
  for (let r = 0; r < grid; r++) {
    for (let c = 0; c < grid; c++) {
      const x0 = marginX + c * dx + 5
      const y0 = marginY + r * dy + 5
      const x1 = marginX + (c + 1) * dx - 5
      const y1 = marginY + (r + 1) * dy - 5
      const clb: Point[] = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]
      const active = (r * 3 + c * 5) % 4 === 0
      marks.push(polyFill(clb, active ? 'accent' : 'ink', active ? 'wash' : 'mist'))
      marks.push(strokeLine(clb, active ? 'accent' : 'ink', { closed: true, stroke: 'hairline' }))
    }
  }
  // Highlighted critical-path Manhattan net
  const net: Point[] = [
    [marginX, marginY + dy],
    [marginX + dx * 2, marginY + dy],
    [marginX + dx * 2, marginY + dy * 3],
    [marginX + dx * max(3, grid - 1), marginY + dy * 3],
    [marginX + dx * max(3, grid - 1), marginY + dy * max(2, grid - 2)],
    [marginX + spanX, marginY + dy * max(2, grid - 2)],
  ]
  marks.push(strokeLine(net, 'accent'))
  for (const pt of net) marks.push(dotMark(pt, 2.5, 'accent', 'deep'))
  return marks
}

// 20. Transformer Attention & Paged KV-Cache Matrix
function transformerKvCache(tokens: number): Mark[] {
  const marks: Mark[] = []
  const ox = 66
  const oy = 32
  const size = 176
  const step = size / tokens
  // Lower-triangular causal attention weight heatmap + block KV pages
  for (let r = 0; r < tokens; r++) {
    for (let c = 0; c <= r; c++) {
      const x0 = ox + c * step + 1.5
      const y0 = oy + r * step + 1.5
      const x1 = ox + (c + 1) * step - 1.5
      const y1 = oy + (r + 1) * step - 1.5
      const cell: Point[] = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]
      // Attention sink on col 0 + strong local sliding-window diagonal
      const weight = c === 0 ? 0.85 : Math.exp(-((r - c) * 0.45))
      const tone = weight > 0.7 ? 'deep' : weight > 0.4 ? 'shade' : weight > 0.2 ? 'wash' : 'mist'
      marks.push(polyFill(cell, c === 0 || r === c ? 'accent' : 'ink', tone))
      marks.push(strokeLine(cell, 'ink', { closed: true, stroke: 'hairline' }))
    }
  }
  // Paged KV-cache memory blocks on the right margin
  for (let b = 0; b < 4; b++) {
    const bx = 258
    const by = 40 + b * 42
    const blk: Point[] = [[bx, by], [bx + 36, by], [bx + 36, by + 28], [bx, by + 28]]
    marks.push(polyFill(blk, b < 3 ? 'accent' : 'ink', b < 3 ? 'wash' : 'mist'))
    marks.push(strokeLine(blk, 'ink', { closed: true, stroke: 'fine' }))
    marks.push(strokeLine([[ox + size + 4, oy + (b + 0.5) * (size / 4)], [bx, by + 14]], 'accent', { stroke: 'hairline', dash: 'dotted' }))
  }
  return marks
}

// 21. Byzantine Fault-Tolerant Consensus Mesh
function consensusByzantineMesh(replicas: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  const r = 84
  const nodes: Point[] = Array.from({ length: replicas }, (_, i) => {
    const a = -PI / 2 + (tau * i) / replicas
    return [cx + r * cos(a), cy + r * sin(a)]
  })
  const faulty = Math.floor(replicas / 2)
  // All-to-all quorum message rounds
  for (let i = 0; i < replicas; i++) {
    for (let j = i + 1; j < replicas; j++) {
      const isFaulty = i === faulty || j === faulty
      marks.push(
        strokeLine([nodes[i], nodes[j]], isFaulty ? 'guide' : i === 0 || j === 0 ? 'accent' : 'ink', {
          stroke: 'hairline',
          dash: isFaulty ? 'dotted' : undefined,
        }),
      )
    }
  }
  // Honest vs Byzantine replica nodes
  for (let i = 0; i < replicas; i++) {
    const isLeader = i === 0
    const isFaulty = i === faulty
    marks.push({
      kind: 'circle',
      center: nodes[i],
      radius: isLeader ? 12 : 9,
      role: isLeader ? 'accent' : 'ink',
      paint: 'fill',
      tone: isFaulty ? 'mist' : isLeader ? 'deep' : 'wash',
    })
    marks.push({
      kind: 'circle',
      center: nodes[i],
      radius: isLeader ? 12 : 9,
      role: isLeader ? 'accent' : 'ink',
      stroke: 'fine',
      dash: isFaulty ? 'dashed' : undefined,
    })
  }
  return marks
}

// 22. Zero-Knowledge Arithmetic Circuit (R1CS / PLONK)
function zeroKnowledgeCircuit(layers: number): Mark[] {
  const marks: Mark[] = []
  const colPts: Point[][] = []
  for (let l = 0; l < layers; l++) {
    const count = max(1, layers - l + 1)
    const x = 44 + (232 * l) / (layers - 1)
    const pts: Point[] = Array.from({ length: count }, (_, i) => [x, 42 + (156 * (i + 0.5)) / count])
    colPts.push(pts)
  }
  // Wiring fan-in between arithmetic gates
  for (let l = 0; l < layers - 1; l++) {
    for (let i = 0; i < colPts[l].length; i++) {
      const target1 = min(colPts[l + 1].length - 1, Math.floor((i * colPts[l + 1].length) / colPts[l].length))
      const target2 = min(colPts[l + 1].length - 1, target1 + 1)
      marks.push(
        cubicSpline(
          [colPts[l][i], [(colPts[l][i][0] + colPts[l + 1][target1][0]) / 2, colPts[l][i][1]], colPts[l + 1][target1]],
          l === layers - 2 ? 'accent' : 'ink',
          { stroke: 'hairline' },
        ),
      )
      if (target2 !== target1 && i % 2 === 0) {
        marks.push(strokeLine([colPts[l][i], colPts[l + 1][target2]], 'guide', { stroke: 'hairline', dash: 'dotted' }))
      }
    }
  }
  // Multiplication / addition gate nodes
  for (let l = 0; l < layers; l++) {
    for (let i = 0; i < colPts[l].length; i++) {
      const p = colPts[l][i]
      const isFinal = l === layers - 1
      marks.push({
        kind: 'circle',
        center: p,
        radius: isFinal ? 11 : 7,
        role: isFinal || (l + i) % 2 === 0 ? 'accent' : 'ink',
        paint: 'fill',
        tone: isFinal ? 'deep' : 'wash',
      })
      marks.push({ kind: 'circle', center: p, radius: isFinal ? 11 : 7, role: 'ink', stroke: 'fine' })
    }
  }
  return marks
}

// 23. Poincaré Disk Hyperbolic Routing Tree
function hyperbolicRoutingTree(depth: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  const R = 96
  marks.push(
    { kind: 'circle', center: [cx, cy], radius: R, role: 'ink', paint: 'fill', tone: 'mist' },
    { kind: 'circle', center: [cx, cy], radius: R, role: 'ink' },
  )
  // Recursive branching embedded with tanh hyperbolic radial compression
  const recurse = (x: number, y: number, angle: number, level: number, spread: number) => {
    const r0 = Math.tanh(level * 0.48) * R
    const r1 = Math.tanh((level + 1) * 0.48) * R
    const branchCount = level === 0 ? 5 : 3
    for (let i = 0; i < branchCount; i++) {
      const a = level === 0 ? (tau * i) / branchCount : angle + ((i - 1) * spread)
      const nx = cx + r1 * cos(a)
      const ny = cy + r1 * sin(a)
      const mx = cx + ((r0 + r1) * 0.48) * cos((angle + a) / 2)
      const my = cy + ((r0 + r1) * 0.48) * sin((angle + a) / 2)
      marks.push(cubicSpline([[x, y], level === 0 ? [(x + nx) / 2, (y + ny) / 2] : [mx, my], [nx, ny]], level < 2 ? 'accent' : 'ink', { stroke: level < 2 ? 'fine' : 'hairline' }))
      marks.push(dotMark([nx, ny], max(1.2, 3.2 - level * 0.7), level < 2 ? 'accent' : 'ink', 'deep'))
      if (level + 1 < depth) recurse(nx, ny, a, level + 1, spread * 0.56)
    }
  }
  marks.push(dotMark([cx, cy], 4, 'accent', 'deep'))
  recurse(cx, cy, 0, 0, 0.82)
  return marks
}

// 24. Autonomous Swarm Boids Flocking Formation
function swarmBoidsFormation(count: number): Mark[] {
  const marks: Mark[] = []
  // Deterministic swirling Reynolds boids snapshot with velocity streamlines
  const boids: Array<{ x: number; y: number; a: number }> = []
  for (let i = 0; i < count; i++) {
    const u = i / count
    const theta = u * PI * 3.4
    const rad = 22 + 78 * sqrt(u)
    const x = 160 + rad * 1.25 * cos(theta)
    const y = 120 + rad * 0.76 * sin(theta)
    const a = atan2(0.76 * cos(theta) + 0.12 * sin(theta), -1.25 * sin(theta) + 0.12 * cos(theta))
    boids.push({ x, y, a })
  }
  // Local neighborhood sensing links
  for (let i = 0; i < boids.length; i++) {
    for (let j = i + 1; j < boids.length; j++) {
      if (hypot(boids[i].x - boids[j].x, boids[i].y - boids[j].y) < 34) {
        marks.push(strokeLine([[boids[i].x, boids[i].y], [boids[j].x, boids[j].y]], 'guide', { stroke: 'hairline', dash: 'dotted' }))
      }
    }
  }
  // Directional delta-wing boid chevrons + wakes
  for (let i = 0; i < boids.length; i++) {
    const { x, y, a } = boids[i]
    const head = clampPoint([x + 8 * cos(a), y + 8 * sin(a)])
    const left = clampPoint([x - 5 * cos(a) + 4 * sin(a), y - 5 * sin(a) - 4 * cos(a)])
    const right = clampPoint([x - 5 * cos(a) - 4 * sin(a), y - 5 * sin(a) + 4 * cos(a)])
    const isLead = i % 5 === 0
    marks.push(polyFill([head, left, right], isLead ? 'accent' : 'ink', isLead ? 'deep' : 'shade'))
    marks.push(strokeLine([[x - 18 * cos(a), y - 18 * sin(a)], [x - 5 * cos(a), y - 5 * sin(a)]], isLead ? 'accent' : 'ink', { stroke: 'hairline' }))
  }
  return marks
}

// 25. Planetary Terraforming Atmospheric Magnetosphere Shell
function terraformingShell(shells: number): Mark[] {
  const marks: Mark[] = []
  const cx = 172
  const cy = 120
  const rP = 42
  // Planetary core + lithosphere cutaway
  marks.push(
    { kind: 'circle', center: [cx, cy], radius: rP, role: 'ink', paint: 'fill', tone: 'wash' },
    { kind: 'circle', center: [cx, cy], radius: rP, role: 'ink' },
  )
  // Atmospheric engineering dome shells (troposphere, ozone, magnetosphere)
  for (let i = 1; i <= shells; i++) {
    const r = rP + i * 10
    marks.push({ kind: 'circle', center: [cx, cy], radius: r, role: i === shells ? 'accent' : 'ink', stroke: 'hairline', dash: i % 2 === 0 ? 'dashed' : undefined })
  }
  // L1 magnetic dipole shield station deflecting solar wind bow shock on left
  const shield: Point = [56, cy]
  marks.push(dotMark(shield, 4, 'accent', 'deep'))
  for (let k = -3; k <= 3; k++) {
    const spread = k * 24
    const shock = Array.from({ length: 32 }, (_, j): Point => {
      const t = j / 31
      const x = 44 + 210 * t
      const bow = (k >= 0 ? 1 : -1) * (12 + abs(k) * 14 + 46 * sqrt(t))
      return clampPoint([x, cy + bow * (k === 0 ? 0 : 1) + (k === 0 ? spread : 0)])
    })
    if (k !== 0) marks.push(strokeLine(shock, abs(k) === 1 ? 'accent' : 'ink', { stroke: 'hairline' }))
  }
  // Stippled cloud bands over planetary hemisphere
  const cloudPoly: Point[] = Array.from({ length: 24 }, (_, i) => [cx + (rP - 4) * cos((tau * i) / 24), cy + (rP - 4) * sin((tau * i) / 24)])
  marks.push(
    ...stipplePolygon(cloudPoly, {
      samples: 90,
      maxDots: 42,
      role: 'ink',
      seed: 0.404,
      minRadius: 0.7,
      maxRadius: 1.5,
      density: ([x, y]) => 0.45 + 0.45 * sin((y - cy) * 0.12 + (x - cx) * 0.04),
    }),
  )
  return marks
}

export const SCIFI_TECH_STUDIES: readonly Study[] = [
  techStudy(
    'orbital-ring-station',
    'Orbital ring station',
    'Illustration',
    ['aerospace', 'architecture', 'spatial-projection'],
    ['Stanford torus', 'O’Neill ring', 'space habitat'],
    'A rotating torus space habitat with radial elevator spokes, structural truss bays and an axial zero-g docking mast.',
    'Orthographic 3D projection of a rotating centrifugal ring station with modular structural bays and radiator wings.',
    ['Spokes', 4, 6, 8],
    orbitalRingStation,
  ),
  techStudy(
    'deep-space-probe',
    'Deep-space probe',
    'Illustration',
    ['aerospace', 'telemetry', 'instrumentation'],
    ['Voyager probe', 'interstellar spacecraft', 'space probe'],
    'An outer-system reconnaissance spacecraft with a parabolic high-gain dish, RTG power boom and magnetometer truss.',
    'Illustrative engineering diagram of a three-axis stabilized deep-space craft.',
    ['Truss bays', 4, 6, 9],
    deepSpaceProbe,
  ),
  techStudy(
    'starship-propulsion-nozzle',
    'Rocket nozzle & Mach diamonds',
    'Illustration',
    ['aerospace', 'propulsion', 'thermodynamics'],
    ['de Laval nozzle', 'Mach diamonds', 'rocket engine'],
    'A regeneratively cooled de Laval bell nozzle firing a supersonic exhaust plume with standing shock diamonds.',
    'Parabolic bell expansion contour with longitudinal cooling manifolds and periodic shock-cell diamonds.',
    ['Shock diamonds', 2, 4, 6],
    propulsionNozzle,
  ),
  techStudy(
    'mecha-exo-actuator',
    'Exoskeleton hydraulic actuator',
    'Illustration',
    ['cybernetics', 'robotics', 'mechanics'],
    ['mecha joint', 'robotic actuator', 'exo-limb'],
    'An articulated robotic servo joint driven by dual opposing hydraulic pistons and angular-travel telemetry.',
    'Illustrative kinematic diagram of a high-torque exoskeleton limb linkage.',
    ['Armor ribs', 3, 5, 8],
    mechaExoActuator,
  ),
  techStudy(
    'neural-lace-implant',
    'Neural lace mesh',
    'Electronics',
    ['cybernetics', 'bioelectronics', 'mesh'],
    ['cortical mesh', 'brain-computer interface', 'BCI mesh'],
    'A flexible hexagonal micro-electrode mesh conformed to cortical curvature with an addressable transceiver ribbon.',
    'Dome-projected hexagonal electrode lattice with active recording sites.',
    ['Mesh density', 4, 6, 8],
    neuralLaceImplant,
  ),
  techStudy(
    'quantum-cryostat-chandelier',
    'Quantum dilution cryostat',
    'Electronics',
    ['quantum', 'cryogenics', 'hardware'],
    ['quantum computer chandelier', 'dilution refrigerator', 'cryostat'],
    'A multi-stage gold-plated copper dilution refrigerator stepping from 50 K down to a 15 mK quantum processor chip.',
    'Stacked elliptical thermal flanges bridged by coaxial microwave control lines.',
    ['Thermal stages', 4, 5, 7],
    quantumCryostat,
  ),
  techStudy(
    'photonic-waveguide-chip',
    'Photonic interferometer chip',
    'Electronics',
    ['photonics', 'optics', 'circuits'],
    ['silicon photonics', 'Mach-Zehnder array', 'optical chip'],
    'A silicon-on-insulator photonic integrated circuit routing light through S-bend directional couplers and ring resonators.',
    'Parallel waveguide lanes with evanescent coupling regions, thermal phase shifters and micro-ring resonators.',
    ['Waveguide lanes', 4, 6, 8],
    photonicChip,
  ),
  techStudy(
    'holographic-targeting-reticle',
    'Holographic HUD reticle',
    'Illustration',
    ['hud', 'optics', 'telemetry'],
    ['targeting HUD', 'sci-fi reticle', 'cockpit sight'],
    'A concentric holographic rangefinder sight with stadiametric ticks, azimuth graduations and corner brackets.',
    'Polar angular graduation scale with concentric dashed reference rings.',
    ['Azimuth ticks', 16, 24, 36],
    holographicReticle,
    'math-derived',
  ),
  techStudy(
    'cybernetic-iris-aperture',
    'Mechanical iris aperture',
    'Illustration',
    ['cybernetics', 'optics', 'mechanics'],
    ['camera shutter iris', 'cybernetic eye', 'aperture blades'],
    'Overlapping pivoted diaphragm blades forming a variable circular optical aperture.',
    'N-fold rotationally symmetric iris diaphragm geometry with outer actuator pins.',
    ['Iris blades', 6, 9, 14],
    cyberneticIris,
    'math-derived',
  ),
  techStudy(
    'radar-phased-array',
    'Phased-array beamforming',
    'Electronics',
    ['radio-frequency', 'signal-processing', 'aerospace'],
    ['AESA radar', 'beamforming array', 'phased array'],
    'Electronic beam steering from a uniform linear antenna array showing main lobe, grating sidelobes and steered wavefronts.',
    'Uniform linear array factor |sin(Nψ/2)/(N sin(ψ/2))| steered off boresight.',
    ['Emitter elements', 5, 8, 12],
    phasedArrayRadar,
    'math-derived',
  ),
  techStudy(
    'autonomous-drone-frame',
    'Ducted-rotor recon drone',
    'Illustration',
    ['robotics', 'aerospace', 'cybernetics'],
    ['quadcopter frame', 'hexacopter drone', 'autonomous UAV'],
    'Top-down blueprint of a multi-rotor autonomous reconnaissance platform with shrouded propellers and central LIDAR.',
    'Radially symmetric airframe chassis with N ducted propulsion nacelles.',
    ['Rotors', 4, 6, 8],
    autonomousDrone,
  ),
  techStudy(
    'lidar-point-cloud-scan',
    'LIDAR point-cloud scan',
    'Algorithms',
    ['robotics', 'sensing', 'spatial-projection'],
    ['laser terrain scan', 'point cloud', 'LIDAR sweep'],
    'Concentric laser-ranging scan rings draped across an undulating topographic surface from an overhead optical emitter.',
    'Polar heightfield samples projected isometrically with beam vectors from an elevated sensor.',
    ['Scan rings', 5, 8, 11],
    lidarPointCloud,
    'math-derived',
  ),
  techStudy(
    'orbital-transfer-hohmann',
    'Hohmann orbital transfer',
    'Algorithms',
    ['aerospace', 'orbital-mechanics', 'trajectories'],
    ['orbital transfer', 'delta-v burn', 'Hohmann ellipse'],
    'A two-impulse elliptical transfer orbit tangent to an inner parking circle and an outer target orbit.',
    'Keplerian transfer ellipse with semi-major axis a = (r₁ + r₂)/2 and tangential Δv burn vectors.',
    ['Epoch markers', 3, 5, 9],
    hohmannTransfer,
    'math-derived',
  ),
  techStudy(
    'satellite-constellation-shell',
    'Satellite constellation shell',
    'Distributed systems',
    ['aerospace', 'networking', 'mesh'],
    ['Walker constellation', 'LEO satellite mesh', 'laser inter-satellite links'],
    'Inclined orbital planes populated with low-earth satellites connected by optical cross-links.',
    'Projected circular orbital planes rotated in right ascension with proximity inter-satellite links.',
    ['Orbital planes', 3, 5, 7],
    satelliteConstellation,
    'math-derived',
  ),
  techStudy(
    'space-elevator-tether',
    'Space elevator tether',
    'Illustration',
    ['aerospace', 'megastructures', 'mechanics'],
    ['orbital tether', 'geostationary elevator', 'carbon nanotube tether'],
    'A tapered orbital tether anchored at the equator, thickening through geostationary altitude to a captured counterweight.',
    'Illustrative megastructure schematic with laser-powered climber carriages.',
    ['Climber carriages', 2, 4, 6],
    spaceElevator,
  ),
  techStudy(
    'cyber-spine-exoskeleton',
    'Cybernetic spine rig',
    'Illustration',
    ['cybernetics', 'biomechatronics', 'robotics'],
    ['exo-spine', 'neural dorsal rig', 'cybernetic vertebrae'],
    'Articulated dorsal armor plates linked by dual myoelectric actuator tendons along an S-curved spinal column.',
    'Illustrative biomechatronic schematic of segmented dorsal load-bearing vertebrae.',
    ['Vertebral links', 8, 12, 16],
    cyberSpineExo,
  ),
  techStudy(
    'fusion-reactor-core',
    'Inertial fusion chamber',
    'Electronics',
    ['fusion', 'plasma', 'optics'],
    ['ICF target chamber', 'laser fusion core', 'hohlraum ignition'],
    'Radial petawatt laser ports converging symmetrically onto an imploding deuterium-tritium fuel core.',
    'Spherical target chamber geometry with symmetric radial beam paths and nested ignition shock shells.',
    ['Laser ports', 8, 12, 18],
    fusionReactorCore,
  ),
  techStudy(
    'microfluidic-biochip',
    'Microfluidic lab-on-a-chip',
    'Electronics',
    ['bioelectronics', 'microfluidics', 'circuits'],
    ['lab on a chip', 'microfluidic array', 'bio-assay chip'],
    'Serpentine laminar gradient mixers feeding parallel micro-reaction chambers etched into a glass substrate.',
    'Planar microfluidic channel topology with inlet ports and downstream assay wells.',
    ['Micro-channels', 3, 5, 7],
    microfluidicBiochip,
    'topology',
  ),
  techStudy(
    'fpga-routing-fabric',
    'FPGA routing fabric',
    'Electronics',
    ['circuits', 'silicon', 'architecture'],
    ['field-programmable gate array', 'CLB routing', 'Manhattan interconnect'],
    'An array of configurable logic blocks embedded in a Manhattan switchbox grid with a highlighted critical path.',
    'Orthogonal logic-block lattice and switchbox tracks with one routed signal net.',
    ['Fabric grid', 4, 5, 7],
    fpgaRoutingFabric,
    'topology',
  ),
  techStudy(
    'transformer-kv-cache',
    'Causal attention & KV-cache',
    'Algorithms',
    ['machine-learning', 'tensors', 'systems'],
    ['transformer attention', 'paged KV cache', 'causal mask'],
    'A lower-triangular causal attention weight matrix showing attention sinks, local context and paged KV-cache memory blocks.',
    'Triangular attention matrix with exponential recency decay plus mapped memory pages.',
    ['Sequence tokens', 6, 9, 12],
    transformerKvCache,
    'math-derived',
  ),
  techStudy(
    'consensus-byzantine-mesh',
    'Byzantine consensus mesh',
    'Distributed systems',
    ['consensus', 'fault-tolerance', 'graphs'],
    ['PBFT mesh', 'Byzantine quorum', 'BFT replicas'],
    'All-to-all quorum message rounds across distributed replicas with a designated leader and an isolated faulty node.',
    'Complete graph Kₙ highlighting leader broadcast edges and dashed faulty-replica links.',
    ['Replicas', 5, 7, 10],
    consensusByzantineMesh,
    'topology',
  ),
  techStudy(
    'zero-knowledge-circuit',
    'Zero-knowledge proof circuit',
    'Algorithms',
    ['cryptography', 'circuits', 'graphs'],
    ['zk-SNARK circuit', 'arithmetic circuit', 'R1CS gates'],
    'A layered arithmetic constraint circuit compressing private witness inputs down to a single public verification output.',
    'Feed-forward layered DAG of arithmetic gates and polynomial constraint wires.',
    ['Circuit depth', 4, 5, 6],
    zeroKnowledgeCircuit,
    'topology',
  ),
  techStudy(
    'hyperbolic-routing-tree',
    'Poincaré hyperbolic tree',
    'Distributed systems',
    ['hyperbolic', 'networking', 'trees'],
    ['hyperbolic routing', 'Poincare disk tree', 'greedy hyperbolic mesh'],
    'An exponentially branching network embedded inside the Poincaré disk with geodesic curved links.',
    'Hyperbolic radial scaling r = R tanh(k·level) within the unit disk boundary.',
    ['Tree depth', 2, 3, 4],
    hyperbolicRoutingTree,
    'math-derived',
  ),
  techStudy(
    'swarm-boids-formation',
    'Autonomous swarm boids',
    'Algorithms',
    ['robotics', 'emergence', 'simulation'],
    ['Reynolds boids', 'drone swarm', 'flocking formation'],
    'A swirling flock of autonomous agents coupled by local cohesion and alignment neighborhoods.',
    'Spiral flock state with proximity neighbor edges and oriented delta-wing headings.',
    ['Swarm agents', 18, 28, 42],
    swarmBoidsFormation,
    'math-derived',
  ),
  techStudy(
    'terraforming-atmosphere-shell',
    'Magnetosphere shield shell',
    'Illustration',
    ['aerospace', 'megastructures', 'planetary'],
    ['terraforming shield', 'L1 magnetic dipole', 'planetary magnetosphere'],
    'An L1 magnetic dipole deflector creating a protective bow shock ahead of a planet’s engineered atmospheric shells.',
    'Illustrative planetary megastructure diagram with bow-shock streamlines and concentric atmospheric layers.',
    ['Atmospheric shells', 2, 4, 6],
    terraformingShell,
  ),
]
