import type { Mark, Point, Study } from './definition'
import {
  clampPoint,
  closedSpline,
  contourHatch,
  cubicSpline,
  dotMark,
  polyFill,
  strokeLine,
  variableRibbon,
} from './engraving'
import { marchingSquares } from './sdf'

const { PI, cos, sin, exp, sqrt, hypot, abs, atan2, max } = Math
const tau = 2 * PI

function physicsStudy(
  id: string,
  title: string,
  tags: string[],
  aliases: string[],
  description: string,
  basis: string,
  [label, minV, initial, maxV]: [string, number, number, number],
  draw: (n: number) => Mark[],
  provenance: Study['provenance'] = 'math-derived',
): Study {
  return {
    id,
    title,
    category: 'Physics',
    provenance,
    description,
    basis,
    tags: ['scifi', 'futuristic', ...tags],
    aliases,
    parameters: [{ key: 'detail', label, min: minV, max: maxV, step: 1, initial }],
    model: ({ detail }) => ({ marks: draw(detail) }),
  }
}

// 1. Kerr Black Hole Accretion Disk & Photon Ring
function kerrBlackHole(rings: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  // Relativistic polar jets
  marks.push(
    ...variableRibbon((t) => [cx, cy - 28 - 82 * t], (t) => 3 + 12 * t * t, 'accent', { steps: 14, tone: 'wash' }),
    ...variableRibbon((t) => [cx, cy + 28 + 82 * t], (t) => 3 + 12 * t * t, 'accent', { steps: 14, tone: 'wash' }),
  )
  // Gravitationally lensed upper & lower warped photon halo arches
  for (let i = 0; i < rings; i++) {
    const r = 34 + i * 7.5
    const upper = Array.from({ length: 48 }, (_, j): Point => {
      const a = PI + (PI * j) / 47
      return clampPoint([cx + r * 1.06 * cos(a), cy + r * 0.96 * sin(a)])
    })
    const lower = Array.from({ length: 48 }, (_, j): Point => {
      const a = (PI * j) / 47
      return clampPoint([cx + r * 0.94 * cos(a), cy + r * 0.72 * sin(a)])
    })
    marks.push(strokeLine(upper, i < 2 ? 'accent' : 'ink', { stroke: i === 0 ? 'fine' : 'hairline' }))
    marks.push(strokeLine(lower, 'ink', { stroke: 'hairline' }))
  }
  // Event horizon shadow silhouette + critical photon ring
  marks.push(dotMark([cx, cy], 27, 'ink'), { kind: 'circle', center: [cx, cy], radius: 30, role: 'accent', stroke: 'fine' })
  // Equatorial Doppler-asymmetric accretion disk (brighter approaching left side!)
  for (let i = 0; i < rings + 3; i++) {
    const rx = 44 + i * 11
    const ry = 8 + i * 2.1
    const pts = Array.from({ length: 64 }, (_, j): Point => {
      const a = (tau * j) / 63
      return clampPoint([cx + rx * cos(a), cy + ry * sin(a)])
    })
    marks.push(strokeLine(pts, i < 3 ? 'accent' : 'ink', { stroke: i < 2 ? 'fine' : 'hairline' }))
  }
  return marks
}

// 2. Alcubierre Warp Bubble Metric
function warpBubble(lines: number): Mark[] {
  const marks: Mark[] = []
  const warpZ = (x: number, y: number) => {
    const rx = (x - 160) / 52
    const ry = (y - 120) / 44
    const r = hypot(rx, ry)
    // Contracting anterior trough (+x) and expanding posterior crest (-x)
    return 24 * rx * exp(-r * r * 1.35)
  }
  const cols = lines + 8
  const rows = lines + 4
  for (let j = 0; j < rows; j++) {
    const y0 = 36 + (168 * j) / (rows - 1)
    const pts = Array.from({ length: 64 }, (_, i): Point => {
      const x = 24 + (272 * i) / 63
      return clampPoint([x, y0 - warpZ(x, y0)])
    })
    marks.push(strokeLine(pts, j === Math.floor(rows / 2) ? 'accent' : 'ink', { stroke: 'hairline' }))
  }
  for (let i = 0; i < cols; i++) {
    const x0 = 24 + (272 * i) / (cols - 1)
    const pts = Array.from({ length: 48 }, (_, j): Point => {
      const y = 36 + (168 * j) / 47
      return clampPoint([x0, y - warpZ(x0, y)])
    })
    marks.push(strokeLine(pts, 'ink', { stroke: 'hairline' }))
  }
  // Central flat-metric starship vessel inside the bubble
  const craft: Point[] = [[142, 120], [168, 113], [176, 120], [168, 127]]
  marks.push(polyFill(craft, 'accent', 'deep'), strokeLine(craft, 'accent', { closed: true, stroke: 'fine' }))
  return marks
}

// 3. Dyson Swarm Orbital Megastructure
function dysonSwarm(rings: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  // Central star with stippled corona
  marks.push(dotMark([cx, cy], 26, 'accent', 'wash'), dotMark([cx, cy], 18, 'accent', 'shade'), { kind: 'circle', center: [cx, cy], radius: 26, role: 'accent', stroke: 'fine' })
  for (let k = 0; k < rings; k++) {
    const tilt = -0.75 + (1.5 * k) / max(1, rings - 1)
    const rx = 56 + k * 11
    const ry = 20 + k * 4.5
    const pts = Array.from({ length: 64 }, (_, i): Point => {
      const a = (tau * i) / 63
      const x = rx * cos(a)
      const y = ry * sin(a)
      return clampPoint([cx + x * cos(tilt) - y * sin(tilt), cy + x * sin(tilt) + y * cos(tilt)])
    })
    marks.push(strokeLine(pts, 'ink', { stroke: 'hairline', dash: k % 2 ? 'dashed' : undefined }))
    // Orbiting hexagonal collector sail panels along each ring
    const nodes = 8 + k * 2
    for (let j = 0; j < nodes; j++) {
      const a = (tau * j) / nodes + k * 0.4
      const x = rx * cos(a)
      const y = ry * sin(a)
      const px = cx + x * cos(tilt) - y * sin(tilt)
      const py = cy + x * sin(tilt) + y * cos(tilt)
      marks.push(dotMark([px, py], 2.1, j % 3 === 0 ? 'accent' : 'ink', 'deep'))
    }
  }
  return marks
}

// 4. Tokamak Fusion Torus (Magnetic Confinement)
function tokamakTorus(coils: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  // Helical confined plasma field lines winding around the torus
  const plasma = (t: number, phase: number): Point => {
    const phi = t * tau
    const theta = t * tau * 7 + phase
    const r = 74 + 24 * cos(theta)
    return clampPoint([cx + r * cos(phi), cy + r * 0.46 * sin(phi) + 24 * sin(theta)])
  }
  for (let p = 0; p < 3; p++) {
    marks.push(strokeLine(Array.from({ length: 180 }, (_, i) => plasma(i / 179, (p * tau) / 3)), p === 0 ? 'accent' : 'ink', { stroke: p === 0 ? 'fine' : 'hairline' }))
  }
  // D-shaped toroidal field superconducting coils
  for (let c = 0; c < coils; c++) {
    const phi = (tau * c) / coils
    const pts = Array.from({ length: 24 }, (_, i): Point => {
      const th = (tau * i) / 23
      const r = 74 + 34 * cos(th) - 6 * sin(th) ** 2
      return clampPoint([cx + r * cos(phi), cy + r * 0.46 * sin(phi) + 38 * sin(th)])
    })
    marks.push(strokeLine(pts, 'ink', { closed: true, stroke: 'fine' }))
  }
  // Central ohmic solenoid column
  marks.push(polyFill([[148, 72], [172, 72], [172, 168], [148, 168]], 'ink', 'shade'), strokeLine([[148, 72], [172, 72], [172, 168], [148, 168]], 'ink', { closed: true, stroke: 'fine' }))
  return marks
}

// 5. Einstein-Rosen Wormhole Throat
function wormholeThroat(rings: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  const pt = (u: number, v: number): Point => {
    const s = (v - 0.5) * 2 // [-1, 1]
    const r = 24 + 92 * s * s
    const a = u * tau
    return clampPoint([cx + r * cos(a), cy + 78 * s + r * 0.24 * sin(a)])
  }
  marks.push(...contourHatch(pt, { lines: rings + 4, steps: 48, axis: 'v', role: 'ink', stroke: 'hairline', uMin: 0, uMax: 1, vMin: 0.04, vMax: 0.96 }))
  marks.push(...contourHatch(pt, { lines: rings + 8, steps: 24, axis: 'u', role: 'ink', stroke: 'hairline', uMin: 0, uMax: 1, vMin: 0.04, vMax: 0.96 }))
  // Geodesic transit trajectory diving through the throat
  marks.push(strokeLine(Array.from({ length: 48 }, (_, i) => pt(0.18 + 0.32 * (i / 47), 0.04 + 0.92 * (i / 47))), 'accent', { emphasis: true }))
  return marks
}

// 6. Binary Inspiral Gravitational Wave Chirp
function gravitationalChirp(arms: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  for (let a = 0; a < 2; a++) {
    for (let k = 0; k < arms; k++) {
      const phase = a * PI + k * 0.14
      const pts = Array.from({ length: 120 }, (_, i): Point => {
        const t = i / 119
        const th = t * 3.4 * tau + phase
        const r = 10 + 96 * t ** 0.92
        return clampPoint([cx + r * cos(th), cy + r * 0.82 * sin(th)])
      })
      marks.push(strokeLine(pts, k === 0 ? 'accent' : 'ink', { stroke: k === 0 ? 'fine' : 'hairline' }))
    }
  }
  marks.push(dotMark([cx - 10, cy], 5, 'ink'), dotMark([cx + 10, cy], 4, 'accent'))
  return marks
}

// 7. Millisecond Pulsar Magnetosphere
function pulsarMagnetosphere(shells: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  const tilt = 0.42
  // Relativistic lighthouse gamma-ray beams
  for (const s of [-1, 1] as const) {
    const beam: Point[] = [
      [cx, cy],
      clampPoint([cx + s * (110 * sin(tilt) - 18 * cos(tilt)), cy - s * (110 * cos(tilt) + 18 * sin(tilt))]),
      clampPoint([cx + s * (110 * sin(tilt) + 18 * cos(tilt)), cy - s * (110 * cos(tilt) - 18 * sin(tilt))]),
    ]
    marks.push(polyFill(beam, 'accent', 'wash'), strokeLine(beam, 'accent', { closed: true, stroke: 'hairline' }))
  }
  // Tilted dipolar magnetosphere loops r = R sin²(θ)
  for (let k = 1; k <= shells; k++) {
    const R = 36 + k * 24
    for (const s of [-1, 1] as const) {
      const pts = Array.from({ length: 48 }, (_, i): Point => {
        const th = 0.14 + (PI - 0.28) * (i / 47)
        const r = R * sin(th) ** 2
        const lx = s * r * sin(th)
        const ly = -r * cos(th)
        return clampPoint([cx + lx * cos(tilt) - ly * sin(tilt), cy + lx * sin(tilt) + ly * cos(tilt)])
      })
      marks.push(strokeLine(pts, 'ink', { stroke: 'hairline' }))
    }
  }
  // Rotation axis & light-cylinder boundaries
  marks.push(
    strokeLine([[cx, 16], [cx, 224]], 'guide', { stroke: 'hairline', dash: 'dashed' }),
    strokeLine([[48, 22], [48, 218]], 'guide', { stroke: 'hairline', dash: 'dotted' }),
    strokeLine([[272, 22], [272, 218]], 'guide', { stroke: 'hairline', dash: 'dotted' }),
    dotMark([cx, cy], 7, 'ink'),
    { kind: 'circle', center: [cx, cy], radius: 11, role: 'accent', stroke: 'fine' },
  )
  return marks
}

// 8. Feynman QED / QCD Loop Scattering
function feynmanScattering(wiggles: number): Mark[] {
  const marks: Mark[] = []
  // Incoming & outgoing fermion lines
  const lines: [Point, Point][] = [[[36, 48], [104, 120]], [[36, 192], [104, 120]], [[216, 120], [284, 48]], [[216, 120], [284, 192]]]
  for (const [a, b] of lines) {
    marks.push(strokeLine([a, b], 'ink'))
    const mx = (a[0] + b[0]) * 0.5
    const my = (a[1] + b[1]) * 0.5
    const ang = atan2(b[1] - a[1], b[0] - a[0])
    marks.push(strokeLine([[mx - 6 * cos(ang - 0.5), my - 6 * sin(ang - 0.5)], [mx, my], [mx - 6 * cos(ang + 0.5), my - 6 * sin(ang + 0.5)]], 'ink', { stroke: 'fine' }))
  }
  // Vacuum polarization fermion loop in center
  marks.push({ kind: 'circle', center: [160, 120], radius: 28, role: 'ink' })
  // Wiggly photon propagators connecting vertices to loop
  const photon = (x0: number, x1: number) =>
    strokeLine(
      Array.from({ length: 40 }, (_, i): Point => {
        const t = i / 39
        return [x0 + (x1 - x0) * t, 120 + 6 * sin(t * wiggles * PI)]
      }),
      'accent',
      { stroke: 'fine' },
    )
  marks.push(photon(104, 132), photon(188, 216))
  // Coiled internal gluon exchange arc across the loop
  const gluon = Array.from({ length: 64 }, (_, i): Point => {
    const t = i / 63
    const a = -PI * 0.72 + t * PI * 1.44
    return clampPoint([160 + 28 * cos(a) + 3.5 * cos(t * 28), 120 + 28 * sin(a) + 3.5 * sin(t * 28)])
  })
  marks.push(strokeLine(gluon, 'accent', { stroke: 'hairline' }))
  for (const p of [[104, 120], [132, 120], [188, 120], [216, 120]] as Point[]) marks.push(dotMark(p, 3.2, 'accent'))
  return marks
}

// 9. Particle Collider Detector Tracks
function colliderTracks(tracks: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  // Concentric silicon tracker & calorimeter rings
  for (const [r, dash] of [[24, 'dotted'], [48, 'dashed'], [76, undefined], [98, undefined]] as [number, 'dashed' | 'dotted' | undefined][]) {
    marks.push({ kind: 'circle', center: [cx, cy], radius: r, role: 'guide', stroke: 'hairline', ...(dash ? { dash } : {}) })
  }
  // Calorimeter energy tower bars on outer ring
  for (let i = 0; i < 24; i++) {
    const a = (tau * i) / 24
    const h = 4 + 14 * (sin(i * 3.7) ** 4)
    marks.push(strokeLine([[cx + 98 * cos(a), cy + 98 * sin(a)], clampPoint([cx + (98 + h) * cos(a), cy + (98 + h) * sin(a)])], h > 11 ? 'accent' : 'ink', { stroke: 'fine' }))
  }
  // Curved Lorentz-deflected charged particle tracks & spirals
  for (let i = 0; i < tracks; i++) {
    const a0 = (tau * i) / tracks + 0.25 * sin(i * 2.1)
    const curv = (i % 2 ? 1 : -1) * (0.012 + (i % 4) * 0.014)
    const pts = Array.from({ length: 36 }, (_, j): Point => {
      const s = (j / 35) * 96
      const a = a0 + curv * s
      return clampPoint([cx + s * cos(a), cy + s * sin(a)])
    })
    marks.push(strokeLine(pts, i % 4 === 0 ? 'accent' : 'ink', { stroke: i % 4 === 0 ? 'fine' : 'hairline' }))
  }
  marks.push(dotMark([cx, cy], 3.2, 'accent'))
  return marks
}

// 10. Quantum 3d/4f Orbital Lobes
function hydrogenOrbital(m: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  // Polar harmonic lobes |cos(m*theta)|^1.5 with internal concentric probability contours
  for (let s = 1; s <= 3; s++) {
    const scale = 32 + s * 22
    const pts = Array.from({ length: 120 }, (_, i): Point => {
      const a = (tau * i) / 120
      const r = scale * abs(cos(m * a)) ** 1.35
      return clampPoint([cx + r * cos(a), cy + r * sin(a)])
    })
    marks.push(polyFill(pts, s === 1 ? 'accent' : 'ink', s === 1 ? 'shade' : 'mist'))
    marks.push(strokeLine(pts, s === 3 ? 'ink' : 'accent', { closed: true, stroke: s === 3 ? 'fine' : 'hairline' }))
  }
  // Nodal planes
  for (let k = 0; k < m; k++) {
    const a = ((k + 0.5) * PI) / m
    marks.push(strokeLine([[cx - 98 * cos(a), cy - 98 * sin(a)], [cx + 98 * cos(a), cy + 98 * sin(a)]], 'guide', { stroke: 'hairline', dash: 'dashed' }))
  }
  marks.push(dotMark([cx, cy], 3, 'accent'))
  return marks
}

// 11. Laser Interferometer (LIGO Fabry-Perot)
function laserInterferometer(fringes: number): Mark[] {
  const marks: Mark[] = []
  const bs: Point = [110, 152]
  // Beam splitter at 45°
  marks.push(strokeLine([[bs[0] - 14, bs[1] - 14], [bs[0] + 14, bs[1] + 14]], 'ink', { emphasis: true }))
  // Input laser source & photodiode detector
  marks.push(polyFill([[26, 144], [54, 144], [54, 160], [26, 160]], 'ink', 'shade'), strokeLine([[26, 144], [54, 144], [54, 160], [26, 160]], 'ink', { closed: true, stroke: 'fine' }))
  marks.push(dotMark([110, 210], 9, 'accent', 'wash'), { kind: 'circle', center: [110, 210], radius: 9, role: 'ink', stroke: 'fine' })
  // Orthogonal Fabry-Perot mirrors
  marks.push(
    polyFill([[92, 24], [128, 24], [128, 32], [92, 32]], 'ink', 'deep'),
    polyFill([[278, 134], [286, 134], [286, 170], [278, 170]], 'ink', 'deep'),
  )
  // Standing wave arms
  const armX = Array.from({ length: 64 }, (_, i): Point => [110 + (168 * i) / 63, 152 + 6 * sin((i / 63) * fringes * tau)])
  const armY = Array.from({ length: 64 }, (_, i): Point => [110 + 6 * sin((i / 63) * fringes * tau), 152 - (120 * i) / 63])
  marks.push(strokeLine([[54, 152], bs, [110, 201]], 'accent'), strokeLine(armX, 'accent', { stroke: 'hairline' }), strokeLine(armY, 'accent', { stroke: 'hairline' }))
  marks.push(strokeLine([bs, [278, 152]], 'ink', { stroke: 'fine' }), strokeLine([bs, [110, 32]], 'ink', { stroke: 'fine' }))
  return marks
}

// 12. Penrose-Carter Conformal Spacetime Diagram
function penroseDiagram(gridN: number): Mark[] {
  const marks: Mark[] = []
  // Causal diamond boundary (scri+, scri-, i0, i+, i-)
  const diamond: Point[] = [[160, 28], [264, 120], [160, 212], [56, 120]]
  marks.push(polyFill(diamond, 'ink', 'mist'), strokeLine(diamond, 'ink', { closed: true }))
  // Constant r and constant t conformal hyperbolae
  for (let i = 1; i < gridN; i++) {
    const f = (i / gridN) * 2 - 1
    const curveR = Array.from({ length: 32 }, (_, j): Point => {
      const s = (j / 31) * 2 - 1
      const u = f * (1 - abs(s) * 0.65)
      return [160 + u * 96, 120 + s * (92 - abs(u) * 84)]
    })
    const curveT = Array.from({ length: 32 }, (_, j): Point => {
      const s = (j / 31) * 2 - 1
      const v = f * (1 - abs(s) * 0.65)
      return [160 + s * (104 - abs(v) * 96), 120 + v * 84]
    })
    marks.push(strokeLine(curveR, 'ink', { stroke: 'hairline' }), strokeLine(curveT, 'guide', { stroke: 'hairline' }))
  }
  // Event horizon 45° null rays & wavy singularity cap
  marks.push(strokeLine([[108, 74], [212, 166]], 'accent', { stroke: 'fine' }), strokeLine([[212, 74], [108, 166]], 'accent', { stroke: 'fine' }))
  const sing = Array.from({ length: 32 }, (_, i): Point => [108 + (104 * i) / 31, 74 + 3.5 * sin(i * 2.2)])
  marks.push(strokeLine(sing, 'accent', { emphasis: true }))
  return marks
}

// 13. Plasma Magnetic Reconnection X-Point
function magneticReconnection(lines: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  // Hyperbolic flux contours x² - 1.4 y² = c
  for (let k = 1; k <= lines; k++) {
    const c = k * 14
    for (const s of [-1, 1] as const) {
      const horiz = Array.from({ length: 32 }, (_, i): Point => {
        const y = -76 + (152 * i) / 31
        const x = s * sqrt(c * c + 1.4 * y * y)
        return clampPoint([cx + x, cy + y])
      })
      const vert = Array.from({ length: 32 }, (_, i): Point => {
        const x = -110 + (220 * i) / 31
        const y = s * sqrt((c * c + x * x) / 1.4)
        return clampPoint([cx + x, cy + y])
      })
      marks.push(strokeLine(horiz, k === 1 ? 'accent' : 'ink', { stroke: 'hairline' }), strokeLine(vert, 'ink', { stroke: 'hairline' }))
    }
  }
  // Separatrix X-lines & central current sheet plasmoid
  marks.push(
    strokeLine([[44, 34], [276, 206]], 'accent', { stroke: 'fine', dash: 'dashed' }),
    strokeLine([[44, 206], [276, 34]], 'accent', { stroke: 'fine', dash: 'dashed' }),
    closedSpline([[136, 120], [160, 111], [184, 120], [160, 129]], 'accent', { paint: 'fill', tone: 'shade' }),
  )
  return marks
}

// 14. Roche Lobe Binary Equipotential
function rocheLobe(levels: number): Mark[] {
  const marks: Mark[] = []
  const m1 = 0.65
  const m2 = 0.35
  const pot = (x: number, y: number) => {
    const nx = (x - 160) / 72
    const ny = (y - 120) / 72
    const r1 = max(0.12, hypot(nx + 0.35, ny))
    const r2 = max(0.12, hypot(nx - 0.65, ny))
    return -(m1 / r1 + m2 / r2 + 0.5 * (nx * nx + ny * ny))
  }
  for (let i = 0; i < levels; i++) {
    const iso = -1.62 - i * 0.28
    const loops = marchingSquares(pot, { bounds: [24, 24, 296, 216], cols: 64, rows: 48, iso })
    for (const l of loops) {
      marks.push(strokeLine(l.points, i === 1 ? 'accent' : 'ink', { closed: l.closed, stroke: i === 1 ? 'fine' : 'hairline' }))
    }
  }
  marks.push(dotMark([160 - 0.35 * 72, 120], 7, 'ink'), dotMark([160 + 0.65 * 72, 120], 5, 'accent'))
  return marks
}

// 15. Casimir Quantum Vacuum Cavity
function casimirCavity(modes: number): Mark[] {
  const marks: Mark[] = []
  // Parallel conducting mirror plates
  marks.push(
    polyFill([[108, 32], [116, 32], [116, 208], [108, 208]], 'ink', 'deep'),
    polyFill([[204, 32], [212, 32], [212, 208], [204, 208]], 'ink', 'deep'),
  )
  // Discrete standing modes allowed inside cavity
  for (let m = 1; m <= modes; m++) {
    const y0 = 56 + (128 * (m - 1)) / max(1, modes - 1)
    const pts = Array.from({ length: 40 }, (_, i): Point => [116 + (88 * i) / 39, y0 + 12 * sin((m * PI * i) / 39)])
    marks.push(strokeLine(pts, m === 1 ? 'accent' : 'ink', { stroke: 'fine' }))
  }
  // Longer-wavelength continuum modes pressing inward from exterior vacuum
  for (let k = 0; k < 4; k++) {
    const y0 = 52 + k * 44
    marks.push(
      strokeLine(Array.from({ length: 28 }, (_, i): Point => [24 + (82 * i) / 27, y0 + 14 * sin((i / 27) * PI * (1.3 + k * 0.4))]), 'guide', { stroke: 'hairline' }),
      strokeLine(Array.from({ length: 28 }, (_, i): Point => [214 + (82 * i) / 27, y0 + 14 * sin((i / 27) * PI * (1.3 + k * 0.4))]), 'guide', { stroke: 'hairline' }),
    )
  }
  return marks
}

// 16. Supernova Remnant Blast Shockwave
function supernovaShock(filaments: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  const shockRing = (r0: number, amp: number, phase: number) =>
    Array.from({ length: 80 }, (_, i): Point => {
      const a = (tau * i) / 80
      const r = r0 + amp * (sin(a * 7 + phase) + 0.6 * cos(a * 13 - phase * 1.4))
      return clampPoint([cx + r * cos(a), cy + r * 0.92 * sin(a)])
    })
  const outer = shockRing(84, 7.5, 0.3)
  const inner = shockRing(58, 5.5, 1.8)
  marks.push(closedSpline(outer, 'accent', { paint: 'fill', tone: 'mist' }), closedSpline(outer, 'ink', { paint: 'stroke', stroke: 'fine' }))
  marks.push(closedSpline(inner, 'accent', { paint: 'stroke', stroke: 'hairline' }))
  for (let i = 0; i < filaments; i++) {
    const a = (tau * i) / filaments + 0.15 * sin(i * 2.3)
    marks.push(strokeLine([[cx + 12 * cos(a), cy + 12 * sin(a)], [cx + (68 + 16 * sin(i * 3)) * cos(a), cy + (64 + 14 * sin(i * 3)) * sin(a)]], i % 4 === 0 ? 'accent' : 'ink', { stroke: 'hairline' }))
  }
  marks.push(dotMark([cx, cy], 4, 'accent'))
  return marks
}

// 17. Chladni Acoustic Nodal Plate (exact eigenmode Marching Squares!)
function chladniPlate(mode: number): Mark[] {
  const marks: Mark[] = []
  const m = mode
  const n = mode + 2
  const field = (x: number, y: number) => {
    const u = (x - 160) / 92
    const v = (y - 120) / 92
    return cos(n * PI * u) * cos(m * PI * v) - cos(m * PI * u) * cos(n * PI * v)
  }
  marks.push(polyFill([[68, 28], [252, 28], [252, 212], [68, 212]], 'ink', 'mist'))
  const loops = marchingSquares(field, { bounds: [68, 28, 252, 212], cols: 56, rows: 56, iso: 0 })
  for (const l of loops) marks.push(strokeLine(l.points, 'accent', { closed: l.closed, stroke: 'fine' }))
  marks.push(strokeLine([[68, 28], [252, 28], [252, 212], [68, 212]], 'ink', { closed: true }))
  return marks
}

// 18. Quantum Bloch Sphere Qubit
function blochSphere(thetaStep: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  const R = 82
  marks.push({ kind: 'circle', center: [cx, cy], radius: R, role: 'ink' })
  // Equatorial & meridian ellipses
  const eq = Array.from({ length: 64 }, (_, i): Point => [cx + R * cos((tau * i) / 63), cy + R * 0.3 * sin((tau * i) / 63)])
  const mer = Array.from({ length: 64 }, (_, i): Point => [cx + R * 0.34 * cos((tau * i) / 63), cy + R * sin((tau * i) / 63)])
  marks.push(strokeLine(eq, 'guide', { stroke: 'fine', dash: 'dashed' }), strokeLine(mer, 'guide', { stroke: 'hairline' }))
  marks.push(strokeLine([[cx, cy - R - 14], [cx, cy + R + 14]], 'guide', { stroke: 'hairline' }))
  // Qubit state vector |ψ> & Larmor precession cone
  const th = (thetaStep * PI) / 10
  const phi = 0.65
  const vx = cx + R * sin(th) * cos(phi)
  const vy = cy - R * cos(th) + R * 0.25 * sin(th) * sin(phi)
  const coneR = R * sin(th)
  const coneY = cy - R * cos(th)
  marks.push(strokeLine(Array.from({ length: 48 }, (_, i): Point => [cx + coneR * cos((tau * i) / 47), coneY + coneR * 0.28 * sin((tau * i) / 47)]), 'accent', { stroke: 'hairline', dash: 'dotted' }))
  marks.push(strokeLine([[cx, cy], [vx, vy]], 'accent', { emphasis: true }), dotMark([vx, vy], 4.2, 'accent'))
  return marks
}

// 19. Solar Coronal Magnetic Arcade
function coronalLoops(arches: number): Mark[] {
  const marks: Mark[] = []
  // Curved solar chromosphere limb at bottom
  const limb = Array.from({ length: 48 }, (_, i): Point => {
    const x = 22 + (276 * i) / 47
    return [x, 186 + 0.0014 * (x - 160) ** 2]
  })
  marks.push(polyFill([...limb, [298, 224], [22, 224]], 'accent', 'wash'), strokeLine(limb, 'ink'))
  for (let i = 0; i < arches; i++) {
    const f = i / max(1, arches - 1)
    const x0 = 62 + f * 64
    const x1 = 258 - f * 64
    const h = 44 + (1 - f) * 114
    marks.push(
      cubicSpline([[x0, 192], [x0 + 18, 192 - h], [x1 - 18, 192 - h], [x1, 192]], i % 2 === 0 ? 'accent' : 'ink', {
        stroke: i === 0 ? 'fine' : 'hairline',
      }),
    )
  }
  return marks
}

// 20. Dark Matter Gravitational Einstein Cross
function einsteinCross(arcs: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  // Tangential astroid diamond caustic + critical Einstein ring
  const caustic = Array.from({ length: 64 }, (_, i): Point => {
    const a = (tau * i) / 64
    return [cx + 46 * cos(a) ** 3, cy + 46 * sin(a) ** 3]
  })
  marks.push(polyFill(caustic, 'accent', 'mist'), strokeLine(caustic, 'accent', { closed: true, stroke: 'fine', dash: 'dashed' }))
  marks.push(
    { kind: 'circle', center: [cx, cy], radius: 74, role: 'ink', stroke: 'fine', dash: 'dotted' },
    { kind: 'circle', center: [cx, cy], radius: 92, role: 'guide', stroke: 'hairline' },
  )
  for (let k = 0; k < arcs; k++) {
    const a0 = (tau * k) / arcs + 0.35
    const r = 72 + (k % 2) * 14
    const arcPts = Array.from({ length: 20 }, (_, j): Point => {
      const a = a0 - 0.34 + (0.68 * j) / 19
      return [cx + r * cos(a), cy + r * sin(a)]
    })
    marks.push(
      ...variableRibbon((t) => {
        const a = a0 - 0.32 + 0.64 * t
        return [cx + r * cos(a), cy + r * sin(a)]
      }, (t) => 1.2 + 5.2 * sin(t * PI), 'accent', { steps: 14, tone: 'shade' }),
      strokeLine(arcPts, 'accent', { stroke: 'fine' }),
      dotMark([cx + r * cos(a0), cy + r * sin(a0)], 3.8, 'accent', 'deep'),
    )
  }
  marks.push(dotMark([cx, cy], 10, 'ink', 'shade'), dotMark([cx, cy], 4, 'accent'))
  return marks
}

// 21. Hall-Effect Ion Plasma Thruster
function hallThruster(plumeRays: number): Mark[] {
  const marks: Mark[] = []
  // Cutaway annular ceramic discharge channel & magnetic coils
  for (const s of [-1, 1] as const) {
    const body: Point[] = [[44, 120 + s * 18], [136, 120 + s * 18], [136, 120 + s * 58], [44, 120 + s * 58]]
    const chan: Point[] = [[64, 120 + s * 28], [136, 120 + s * 28], [136, 120 + s * 46], [64, 120 + s * 46]]
    marks.push(polyFill(body, 'ink', 'wash'), strokeLine(body, 'ink', { closed: true, stroke: 'fine' }))
    marks.push(polyFill(chan, 'accent', 'wash'), strokeLine(chan, 'ink', { closed: true, stroke: 'hairline' }))
  }
  // Central pole & hollow cathode neutralizer
  marks.push(polyFill([[44, 102], [132, 102], [132, 138], [44, 138]], 'ink', 'shade'), strokeLine([[44, 102], [132, 102], [132, 138], [44, 138]], 'ink', { closed: true, stroke: 'fine' }))
  // Diverging collimated Xenon ion exhaust plume
  for (let i = 0; i < plumeRays; i++) {
    const f = (i / max(1, plumeRays - 1)) * 2 - 1
    marks.push(cubicSpline([[136, 120 + f * 42], [208, 120 + f * 52], [296, 120 + f * 78]], abs(f) < 0.45 ? 'accent' : 'ink', { stroke: abs(f) < 0.45 ? 'fine' : 'hairline' }))
  }
  return marks
}

// 22. Electromagnetic Railgun Field
function plasmaRailgun(loops: number): Mark[] {
  const marks: Mark[] = []
  // Parallel copper-tungsten rails & sliding plasma armature
  marks.push(
    polyFill([[30, 74], [286, 74], [286, 86], [30, 86]], 'ink', 'shade'),
    polyFill([[30, 154], [286, 154], [286, 166], [30, 166]], 'ink', 'shade'),
    strokeLine([[30, 74], [286, 74], [286, 86], [30, 86]], 'ink', { closed: true, stroke: 'fine' }),
    strokeLine([[30, 154], [286, 154], [286, 166], [30, 166]], 'ink', { closed: true, stroke: 'fine' }),
    polyFill([[184, 86], [224, 96], [238, 120], [224, 144], [184, 154]], 'accent', 'shade'),
    strokeLine([[184, 86], [224, 96], [238, 120], [224, 144], [184, 154]], 'accent', { closed: true }),
  )
  // Concentric B-field loops wrapping both rails behind the projectile
  for (let i = 0; i < loops; i++) {
    const x = 56 + (116 * i) / max(1, loops - 1)
    for (const cy of [80, 160]) {
      marks.push(strokeLine(Array.from({ length: 32 }, (_, j): Point => [x + 12 * cos((tau * j) / 31), cy + 28 * sin((tau * j) / 31)]), 'ink', { stroke: 'hairline' }))
    }
  }
  marks.push(strokeLine([[244, 120], [292, 120]], 'accent', { emphasis: true }))
  return marks
}

// 23. Optical Cusp Caustic Envelope
function opticalCaustic(rays: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  const R = 92
  marks.push({ kind: 'circle', center: [cx, cy], radius: R, role: 'guide', stroke: 'hairline' })
  // Nephroid caustic formed by parallel rays reflecting inside a circular mirror
  for (let i = 0; i < rays; i++) {
    const a = -PI * 0.48 + (PI * 0.96 * i) / max(1, rays - 1)
    const hit: Point = [cx + R * cos(a), cy + R * sin(a)]
    const reflA = 3 * a - PI
    const end: Point = [cx + R * cos(reflA), cy + R * sin(reflA)]
    marks.push(strokeLine([hit, end], abs(a) < 0.4 ? 'accent' : 'ink', { stroke: 'hairline' }))
  }
  return marks
}

// 24. Kaluza-Klein Compactified Fiber Bundle
function kaluzaKlein(grid: number): Mark[] {
  const marks: Mark[] = []
  for (let j = 0; j < grid; j++) {
    for (let i = 0; i < grid; i++) {
      const x = 64 + (192 * i) / (grid - 1) + (j - (grid - 1) / 2) * 14
      const y = 46 + (148 * j) / (grid - 1)
      if (i + 1 < grid) marks.push(strokeLine([[x, y], [x + 192 / (grid - 1), y]], 'guide', { stroke: 'hairline' }))
      if (j + 1 < grid) marks.push(strokeLine([[x, y], [x + 14, y + 148 / (grid - 1)]], 'guide', { stroke: 'hairline' }))
      // Curled Calabi-Yau quintic-inspired compact fiber loop at each spacetime vertex
      const fiber = Array.from({ length: 32 }, (_, k): Point => {
        const a = (tau * k) / 31
        const r = 11 + 4 * cos(3 * a)
        return clampPoint([x + r * cos(a), y + r * sin(a)])
      })
      marks.push(strokeLine(fiber, (i + j) % 2 === 0 ? 'accent' : 'ink', { closed: true, stroke: 'hairline' }))
    }
  }
  return marks
}

// 25. Entangled EPR Light Cones
function entangledCones(rings: number): Mark[] {
  const marks: Mark[] = []
  for (const [cx, role] of [[106, 'ink'], [214, 'accent']] as [number, 'ink' | 'accent'][]) {
    marks.push(
      strokeLine([[cx - 64, 34], [cx + 64, 206]], role, { stroke: 'fine' }),
      strokeLine([[cx + 64, 34], [cx - 64, 206]], role, { stroke: 'fine' }),
    )
    for (let i = 1; i <= rings; i++) {
      const f = i / rings
      const rx = 64 * f
      const ry = 14 * f
      for (const s of [-1, 1]) {
        const cy = 120 + s * 86 * f
        marks.push(strokeLine(Array.from({ length: 32 }, (_, j): Point => [cx + rx * cos((tau * j) / 31), cy + ry * sin((tau * j) / 31)]), role, { stroke: 'hairline' }))
      }
    }
    marks.push(dotMark([cx, 120], 4, role))
  }
  // Spacelike Bell correlation bridge connecting the twin vertices
  marks.push(strokeLine([[106, 120], [214, 120]], 'accent', { stroke: 'fine', dash: 'dashed' }))
  return marks
}

export const SCIFI_PHYSICS_STUDIES: readonly Study[] = [
  physicsStudy('kerr-black-hole', 'Kerr black hole', ['astrophysics', 'relativity', 'black-hole'], ['accretion disk', 'photon ring', 'event horizon'], 'Gravitationally lensed accretion halo, critical photon ring and relativistic polar jets.', 'Nested lensed halo arches and equatorial elliptical accretion bands around a central horizon disc.', ['Disk bands', 4, 6, 9], kerrBlackHole, 'illustrative'),
  physicsStudy('alcubierre-warp-bubble', 'Alcubierre warp metric', ['relativity', 'spacetime', 'propulsion'], ['warp drive', 'warp bubble'], 'Spacetime grid contracting ahead and expanding behind a flat-metric vessel.', 'Analytical dipole metric perturbation z(x,y) = A x exp(−r²) plotted over a Cartesian grid.', ['Grid density', 4, 8, 12], warpBubble),
  physicsStudy('dyson-swarm-rings', 'Dyson swarm', ['astrophysics', 'megastructure', 'orbital'], ['dyson sphere', 'solar swarm'], 'Nested tilted collector orbits harvesting stellar radiance around a central star.', 'Multi-inclination elliptical orbits populated with evenly spaced collector nodes.', ['Orbital rings', 3, 5, 7], dysonSwarm, 'illustrative'),
  physicsStudy('tokamak-fusion-torus', 'Tokamak plasma torus', ['fusion', 'plasma', 'magnetic-field'], ['tokamak', 'iter', 'fusion reactor'], 'D-shaped toroidal field coils confining helical plasma flux lines around a central solenoid.', 'Parametric helical torus windings q = 7 surrounded by D-shaped coil contours.', ['Field coils', 6, 10, 14], tokamakTorus, 'illustrative'),
  physicsStudy('einstein-rosen-bridge', 'Wormhole throat', ['relativity', 'spacetime', 'topology'], ['einstein rosen', 'wormhole'], 'Embedded twin-sheet spacetime funnel traversed by a continuous geodesic curve.', 'Revolution surface r(s) = r₀ + k s² with orthogonal coordinate mesh and transit geodesic.', ['Mesh rings', 4, 7, 10], wormholeThroat),
  physicsStudy('gravitational-wave-chirp', 'Binary inspiral waves', ['relativity', 'astrophysics', 'waves'], ['gravitational waves', 'chirp', 'ligo'], 'Spiral quadrupole strain wavefronts radiating outward from a coalescing compact binary.', 'Twin-arm Archimedean phase spirals emanating from orbiting binary masses.', ['Wave harmonics', 2, 4, 6], gravitationalChirp),
  physicsStudy('pulsar-magnetosphere', 'Millisecond pulsar', ['astrophysics', 'magnetic-field', 'neutron-star'], ['pulsar', 'magnetar'], 'Tilted relativistic gamma-ray beams sweeping through dipolar magnetosphere shells.', 'Dipole shells r = R sin²θ tilted 24° from the rotation axis inside light-cylinder bounds.', ['Dipole shells', 3, 5, 7], pulsarMagnetosphere),
  physicsStudy('feynman-scattering', 'QED loop scattering', ['quantum', 'particle-physics', 'diagrams'], ['feynman diagram', 'qed', 'gluon'], 'Fermion scattering via wiggly photon propagators, vacuum loop and internal gluon arc.', 'Topological scattering diagram with sinusoidal photon waves and helical gluon exchange.', ['Photon oscillations', 5, 8, 12], feynmanScattering, 'illustrative'),
  physicsStudy('particle-collider-tracks', 'Collider event display', ['particle-physics', 'detector', 'magnetic-field'], ['cern', 'lhc', 'hadron collider'], 'Concentric silicon tracker, calorimeter towers and Lorentz-curved particle tracks.', 'Constant-curvature helical arcs inside concentric detector shells with tower histogram.', ['Particle tracks', 10, 18, 28], colliderTracks, 'illustrative'),
  physicsStudy('hydrogen-orbital-3d', 'Quantum orbital lobes', ['quantum', 'atomic', 'waves'], ['spherical harmonics', '3d orbital', '4f orbital'], 'Polar harmonic probability lobes separated by dashed quantum nodal planes.', 'Polar curve r(θ) = |cos(mθ)|^1.35 plotted across three nested probability contours.', ['Azimuthal order', 2, 3, 5], hydrogenOrbital),
  physicsStudy('laser-interferometer', 'Fabry–Pérot interferometer', ['optics', 'waves', 'relativity'], ['ligo', 'michelson', 'interferometer'], 'Orthogonal laser mirror cavities with standing-wave phase fringes and beam splitter.', '45° splitter feeding orthogonal sinusoidal standing waves into a readout photodiode.', ['Wave cycles', 4, 8, 12], laserInterferometer),
  physicsStudy('penrose-conformal-diagram', 'Penrose spacetime diagram', ['relativity', 'spacetime', 'causal'], ['penrose diagram', 'conformal diagram'], 'Conformal causal diamond with 45° event horizons, coordinate curves and singularity.', 'Compactified Minkowski-Kruskal causal diamond with constant-r and constant-t contours.', ['Coordinate lines', 4, 7, 10], penroseDiagram),
  physicsStudy('magnetic-reconnection', 'Plasma reconnection', ['plasma', 'magnetic-field', 'fields'], ['x-point', 'reconnection'], 'Hyperbolic magnetic flux lines pinching through a central current-sheet X-point.', 'Hyperbolic level sets x² − 1.4y² = c with dashed separatrix and plasmoid sheet.', ['Flux contours', 3, 5, 7], magneticReconnection),
  physicsStudy('roche-lobe-binary', 'Roche binary potential', ['astrophysics', 'gravity', 'fields'], ['roche lobe', 'lagrange points'], 'Equipotential contours of a co-rotating binary star system showing the inner figure-eight lobe.', 'Marching Squares isolines of the normalized rotating binary gravitational potential.', ['Potential levels', 3, 5, 7], rocheLobe),
  physicsStudy('casimir-vacuum-cavity', 'Casimir vacuum cavity', ['quantum', 'waves', 'optics'], ['casimir effect', 'quantum vacuum'], 'Parallel mirrors restricting interior standing modes while exterior wavelengths press inward.', 'Discrete interior half-wave harmonics n = 1…N contrasted with continuous exterior waves.', ['Cavity modes', 3, 5, 7], casimirCavity),
  physicsStudy('supernova-shockwave', 'Supernova blast wave', ['astrophysics', 'plasma', 'shockwave'], ['supernova', 'nebula'], 'Perturbed outer blast front, reverse shock shell and radial ejecta filaments.', 'Harmonic-perturbed shock contours with radial filament rays.', ['Ejecta filaments', 16, 28, 40], supernovaShock, 'illustrative'),
  physicsStudy('chladni-nodal-plate', 'Chladni eigenmodes', ['acoustics', 'waves', 'resonance'], ['chladni', 'cymatics', 'nodal lines'], 'Acoustic standing-wave nodal lines on a square vibrating plate extracted via Marching Squares.', 'Exact zero-contour of cos(nπu)cos(mπv) − cos(mπu)cos(nπv) = 0.', ['Harmonic mode', 1, 3, 5], chladniPlate),
  physicsStudy('zeeman-bloch-sphere', 'Quantum Bloch sphere', ['quantum', 'computing', 'sphere'], ['bloch sphere', 'qubit', 'spin'], 'Pure qubit state vector precessing around a Bloch sphere with polar cone and axes.', 'Spherical state projection with parametric precession circle at polar angle θ.', ['Polar angle step', 1, 3, 7], blochSphere),
  physicsStudy('stellar-coronal-loop', 'Solar coronal arcade', ['astrophysics', 'plasma', 'magnetic-field'], ['solar flare', 'coronal loop'], 'Erupting magnetic flux loops arching above a curved solar chromospheric limb.', 'Nested cubic magnetic arcades anchored along a curved limb horizon.', ['Magnetic arches', 4, 7, 11], coronalLoops, 'illustrative'),
  physicsStudy('dark-matter-lensing', 'Einstein lensing cross', ['astrophysics', 'relativity', 'optics'], ['einstein ring', 'gravitational lensing'], 'Sheared tangential lensed arcs and central astroid caustic around a foreground mass.', 'Astroid caustic x^(2/3)+y^(2/3)=a^(2/3) paired with variable-width lensed arcs.', ['Lensed arcs', 4, 6, 8], einsteinCross, 'illustrative'),
  physicsStudy('ion-hall-thruster', 'Hall-effect ion thruster', ['propulsion', 'plasma', 'aerospace'], ['ion drive', 'hall thruster'], 'Cutaway annular discharge channel firing a collimated xenon plasma plume.', 'Axisymmetric thruster housing cutaway with diverging cubic plume streamlines.', ['Plume streamlines', 5, 9, 13], hallThruster, 'illustrative'),
  physicsStudy('plasma-railgun-field', 'Lorentz railgun', ['electromagnetism', 'plasma', 'fields'], ['railgun', 'lorentz force'], 'Parallel conducting rails, accelerating armature and concentric magnetic flux loops.', 'Schematic rail pair with elliptical B-field loops and thrust vector.', ['Flux loops', 4, 7, 10], plasmaRailgun, 'illustrative'),
  physicsStudy('diffraction-caustic', 'Nephroid optical caustic', ['optics', 'caustics', 'geometry'], ['caustic', 'envelope', 'reflection'], 'Brilliant nephroid caustic envelope formed by parallel rays reflecting inside a circular mirror.', 'Exact chords from angle α to 3α − π inside a circular reflector.', ['Reflected rays', 24, 42, 64], opticalCaustic),
  physicsStudy('kaluza-klein-fiber', 'Compactified fiber bundle', ['spacetime', 'topology', 'quantum'], ['calabi yau', 'kaluza klein', 'string theory'], 'Base spacetime lattice carrying curled compactified extra-dimensional fibers at every vertex.', 'Oblique base lattice with 3-fold polar fibers attached to each node.', ['Lattice size', 3, 4, 5], kaluzaKlein, 'illustrative'),
  physicsStudy('entangled-bell-cone', 'Entangled light cones', ['quantum', 'relativity', 'spacetime'], ['bell inequality', 'epr', 'light cone'], 'Twin overlapping Minkowski light cones linked by a spacelike entanglement bridge.', 'Dual 45° causal cones with constant-time ellipses and spacelike correlation line.', ['Time slices', 3, 5, 7], entangledCones),
]
