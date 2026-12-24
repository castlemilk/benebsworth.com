import type { Mark, Point, Study } from './definition'
import { clampPoint, cubicSpline, dotMark, polyFill, strokeLine } from './engraving'

const { PI, cos, sin, exp, sqrt, abs, min, max } = Math
const tau = 2 * PI

const rot3 = ([x, y, z]: [number, number, number], yaw: number, pitch: number): [number, number, number] => {
  const cy = cos(yaw)
  const sy = sin(yaw)
  const cp = cos(pitch)
  const sp = sin(pitch)
  const x1 = x * cy + z * sy
  const z1 = -x * sy + z * cy
  return [x1, y * cp - z1 * sp, y * sp + z1 * cp]
}

function quantumStudy(
  id: string,
  title: string,
  category: Study['category'],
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
    category,
    provenance,
    description,
    basis,
    tags: ['scifi', 'futuristic', 'quantum', ...tags],
    aliases,
    parameters: [{ key: 'detail', label, min: minV, max: maxV, step: 1, initial }],
    model: ({ detail }) => ({ marks: draw(detail) }),
  }
}

// 1. Topological Surface Code Stabilizer Lattice
function surfaceCodeLattice(d: number): Mark[] {
  const marks: Mark[] = []
  const ox = 74
  const oy = 34
  const size = 172
  const step = size / d
  // Checkerboard X (accent) & Z (ink) stabilizer plaquettes
  for (let r = 0; r < d; r++) {
    for (let c = 0; c < d; c++) {
      const x0 = ox + c * step
      const y0 = oy + r * step
      const sq: Point[] = [[x0, y0], [x0 + step, y0], [x0 + step, y0 + step], [x0, y0 + step]]
      const isX = (r + c) % 2 === 0
      marks.push(polyFill(sq, isX ? 'accent' : 'ink', isX ? 'wash' : 'mist'))
      marks.push(strokeLine(sq, 'ink', { closed: true, stroke: 'hairline' }))
      // Ancilla measure qubit in center of plaquette
      marks.push(dotMark([x0 + step / 2, y0 + step / 2], 2.2, isX ? 'accent' : 'ink', 'shade'))
    }
  }
  // Data qubits on every lattice vertex + highlighted logical error chain
  for (let r = 0; r <= d; r++) {
    for (let c = 0; c <= d; c++) {
      marks.push(dotMark([ox + c * step, oy + r * step], 3.1, 'ink', 'deep'))
    }
  }
  const midRow = Math.floor(d / 2)
  marks.push(strokeLine([[ox, oy + midRow * step], [ox + size, oy + midRow * step]], 'accent', { emphasis: true }))
  return marks
}

// 2. Linear Paul RF Quadrupole Ion Trap
function ionTrapPaul(ions: number): Mark[] {
  const marks: Mark[] = []
  const cy = 120
  // 4 hyperbolic RF rod electrodes in isometric cutaway
  for (const [dy, tone] of [[-54, 'wash'], [-34, 'shade'], [34, 'shade'], [54, 'wash']] as const) {
    const rod: Point[] = [[44, cy + dy - 6], [276, cy + dy - 6], [276, cy + dy + 6], [44, cy + dy + 6]]
    marks.push(polyFill(rod, 'ink', tone), strokeLine(rod, 'ink', { closed: true, stroke: 'fine' }))
  }
  // Quadrupole RF saddle equipotential curves
  for (let k = -2; k <= 2; k++) {
    const pts = Array.from({ length: 32 }, (_, i): Point => {
      const t = i / 31
      return [56 + 208 * t, cy + k * 14 * cos((t - 0.5) * PI)]
    })
    marks.push(strokeLine(pts, 'guide', { stroke: 'hairline', dash: 'dotted' }))
  }
  // Suspended Coulomb crystal chain of trapped ions + addressing laser beams
  for (let i = 0; i < ions; i++) {
    const f = ions === 1 ? 0 : (i / (ions - 1)) * 2 - 1
    // Non-uniform Coulomb spacing (tighter at center)
    const x = 160 + 82 * Math.sign(f) * Math.pow(abs(f), 1.15)
    marks.push(
      { kind: 'circle', center: [x, cy], radius: 7, role: 'accent', paint: 'fill', tone: 'wash' },
      dotMark([x, cy], 3.2, 'accent', 'deep'),
    )
    if (i === Math.floor(ions / 2)) {
      marks.push(strokeLine([[x - 24, 24], [x + 24, 216]], 'accent', { stroke: 'fine', dash: 'dashed' }))
    }
  }
  return marks
}

// 3. Superconducting Transmon Xmon Qubit Layout
function superconductingTransmon(resonators: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  // Cross-shaped superconducting aluminum shunt capacitor (Xmon)
  const cross: Point[] = [
    [cx - 16, 42], [cx + 16, 42], [cx + 16, cy - 16], [cx + 78, cy - 16],
    [cx + 78, cy + 16], [cx + 16, cy + 16], [cx + 16, 198], [cx - 16, 198],
    [cx - 16, cy + 16], [cx - 78, cy + 16], [cx - 78, cy - 16], [cx - 16, cy - 16],
  ]
  marks.push(polyFill(cross, 'ink', 'wash'), strokeLine(cross, 'ink', { closed: true }))
  // SQUID / Josephson junction X-symbol at lower ground bridge
  marks.push(
    strokeLine([[cx - 8, 204], [cx + 8, 218]], 'accent', { emphasis: true }),
    strokeLine([[cx + 8, 204], [cx - 8, 218]], 'accent', { emphasis: true }),
  )
  // Meandering quarter-wave coplanar readout resonators flanking the Xmon
  for (const s of [-1, 1] as const) {
    const pts: Point[] = []
    for (let i = 0; i < resonators; i++) {
      const y = 52 + (136 * i) / max(1, resonators - 1)
      const xA = cx + s * 90
      const xB = cx + s * 128
      pts.push(i % 2 === 0 ? [xA, y] : [xB, y], i % 2 === 0 ? [xB, y] : [xA, y])
    }
    marks.push(strokeLine(pts, 'accent', { stroke: 'fine' }))
  }
  return marks
}

// 4. Topological Non-Abelian Anyon Braiding Worldlines
function topologicalAnyonBraid(crossings: number): Mark[] {
  const marks: Mark[] = []
  const strands = 4
  for (let s = 0; s < strands; s++) {
    const pts = Array.from({ length: 72 }, (_, i): Point => {
      const t = i / 71
      const phase = t * PI * crossings + (s * PI) / 2
      const x = 160 + 84 * sin(phase) * (s % 2 === 0 ? 1 : -0.78) + (s - 1.5) * 16 * cos(t * PI)
      const y = 24 + 192 * t
      return clampPoint([x, y])
    })
    marks.push(strokeLine(pts, s % 2 === 0 ? 'accent' : 'ink', { stroke: s < 2 ? undefined : 'fine' }))
    marks.push(dotMark(pts[0], 3.2, s % 2 === 0 ? 'accent' : 'ink', 'deep'))
    marks.push(dotMark(pts[pts.length - 1], 3.2, s % 2 === 0 ? 'accent' : 'ink', 'deep'))
  }
  return marks
}

// 5. Quantum Annealing Chimera K4,4 Coupler Graph
function chimeraGraph(cells: number): Mark[] {
  const marks: Mark[] = []
  const dx = 220 / cells
  const dy = 176 / cells
  const ox = 50
  const oy = 32
  for (let r = 0; r < cells; r++) {
    for (let c = 0; c < cells; c++) {
      const x0 = ox + c * dx + 10
      const y0 = oy + r * dy + 10
      const w = dx - 20
      const h = dy - 20
      const left: Point[] = Array.from({ length: 4 }, (_, i) => [x0, y0 + (h * i) / 3])
      const right: Point[] = Array.from({ length: 4 }, (_, i) => [x0 + w, y0 + (h * i) / 3])
      // K4,4 internal bipartite couplers
      for (const a of left) for (const b of right) marks.push(strokeLine([a, b], 'ink', { stroke: 'hairline' }))
      // Inter-cell horizontal & vertical bridges
      if (c + 1 < cells) {
        for (let i = 0; i < 4; i++) marks.push(strokeLine([right[i], [right[i][0] + 20, right[i][1]]], 'accent', { stroke: 'fine' }))
      }
      if (r + 1 < cells) {
        for (let i = 0; i < 4; i++) marks.push(strokeLine([left[i], [left[i][0], left[i][1] + 20]], 'accent', { stroke: 'hairline' }))
      }
      for (const p of [...left, ...right]) marks.push(dotMark(p, 2.2, 'ink', 'deep'))
    }
  }
  return marks
}

// 6. Quantum Fourier Transform Gate Ladder Circuit
function quantumFourierCircuit(qubits: number): Mark[] {
  const marks: Mark[] = []
  const ys = Array.from({ length: qubits }, (_, i) => 40 + (160 * i) / max(1, qubits - 1))
  for (const y of ys) marks.push(strokeLine([[28, y], [292, y]], 'ink', { stroke: 'fine' }))
  let col = 0
  const totalCols = (qubits * (qubits + 1)) / 2
  for (let q = 0; q < qubits; q++) {
    const xH = 48 + (224 * col++) / max(1, totalCols)
    const box: Point[] = [[xH - 8, ys[q] - 8], [xH + 8, ys[q] - 8], [xH + 8, ys[q] + 8], [xH - 8, ys[q] + 8]]
    marks.push(polyFill(box, 'accent', 'wash'), strokeLine(box, 'accent', { closed: true, stroke: 'fine' }))
    for (let k = q + 1; k < qubits; k++) {
      const xR = 48 + (224 * col++) / max(1, totalCols)
      marks.push(
        strokeLine([[xR, ys[q]], [xR, ys[k]]], 'accent', { stroke: 'hairline' }),
        dotMark([xR, ys[k]], 3.2, 'accent', 'deep'),
        { kind: 'circle', center: [xR, ys[q]], radius: 5.5, role: 'ink', paint: 'fill', tone: 'wash' },
        { kind: 'circle', center: [xR, ys[q]], radius: 5.5, role: 'ink', stroke: 'fine' },
      )
    }
  }
  return marks
}

// 7. Stern-Gerlach Spin-Quantization Magnet Splitter
function sternGerlach(rays: number): Mark[] {
  const marks: Mark[] = []
  // Oven beam source on left
  marks.push(polyFill([[24, 108], [52, 108], [52, 132], [24, 132]], 'ink', 'shade'), strokeLine([[24, 108], [52, 108], [52, 132], [24, 132]], 'ink', { closed: true }))
  // Inhomogeneous knife-edge North & slotted South magnet poles
  const north: Point[] = [[102, 34], [174, 34], [174, 72], [138, 102], [102, 72]]
  const south: Point[] = [[102, 206], [174, 206], [174, 152], [138, 138], [102, 152]]
  marks.push(polyFill(north, 'ink', 'wash'), strokeLine(north, 'ink', { closed: true }), polyFill(south, 'ink', 'wash'), strokeLine(south, 'ink', { closed: true }))
  // Quantized spin-up and spin-down splitting streams onto detector screen
  marks.push(strokeLine([[52, 120], [118, 120]], 'ink'))
  for (let i = 0; i < rays; i++) {
    const spread = (i - (rays - 1) / 2) * 3.2
    marks.push(
      cubicSpline([[118, 120], [178, 114 + spread * 0.5], [272, 66 + spread]], 'accent', { stroke: i === Math.floor(rays / 2) ? 'fine' : 'hairline' }),
      cubicSpline([[118, 120], [178, 126 + spread * 0.5], [272, 174 + spread]], 'ink', { stroke: i === Math.floor(rays / 2) ? 'fine' : 'hairline' }),
    )
  }
  // Detector plate + twin quantized impact bands
  marks.push(
    strokeLine([[276, 36], [276, 204]], 'ink'),
    dotMark([276, 66], 5.5, 'accent', 'deep'),
    dotMark([276, 174], 5.5, 'ink', 'deep'),
  )
  return marks
}

// 8. Aharonov-Bohm Solenoid Phase Interferometer
function aharonovBohm(fringes: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  // Shielded magnetic flux solenoid cylinder at center
  marks.push(
    { kind: 'circle', center: [cx, cy], radius: 22, role: 'accent', paint: 'fill', tone: 'shade' },
    { kind: 'circle', center: [cx, cy], radius: 22, role: 'accent' },
    { kind: 'circle', center: [cx, cy], radius: 13, role: 'ink', stroke: 'hairline', dash: 'dashed' },
  )
  // Upper & lower electron wavefunction paths enclosing magnetic flux Φ
  marks.push(
    cubicSpline([[38, cy], [98, 42], [222, 42], [276, cy]], 'ink'),
    cubicSpline([[38, cy], [98, 198], [222, 198], [276, cy]], 'accent'),
    dotMark([38, cy], 3.5, 'ink', 'deep'),
    dotMark([276, cy], 3.5, 'accent', 'deep'),
  )
  // Vector-potential A circulation arrows around solenoid
  for (let i = 1; i <= fringes; i++) {
    const r = 28 + i * 10
    marks.push({ kind: 'circle', center: [cx, cy], radius: r, role: 'guide', stroke: 'hairline', dash: 'dotted' })
  }
  return marks
}

// 9. Bell-EPR Entangled Photon Polarizer Wheel
function bellEprCorrelator(angles: number): Mark[] {
  const marks: Mark[] = []
  const cy = 120
  // Central nonlinear crystal EPR pair source
  const crys: Point[] = [[152, cy - 12], [168, cy - 12], [168, cy + 12], [152, cy + 12]]
  marks.push(polyFill(crys, 'accent', 'deep'), strokeLine(crys, 'ink', { closed: true }))
  // Twin entangled wave packets flying to Alice (left) and Bob (right)
  for (const s of [-1, 1] as const) {
    const wave = Array.from({ length: 36 }, (_, i): Point => {
      const t = i / 35
      return [160 + s * (12 + 78 * t), cy + 8 * sin(t * PI * 6)]
    })
    marks.push(strokeLine(wave, s < 0 ? 'accent' : 'ink', { stroke: 'fine' }))
    const ax = 160 + s * 104
    marks.push({ kind: 'circle', center: [ax, cy], radius: 34, role: 'ink', paint: 'fill', tone: 'mist' }, { kind: 'circle', center: [ax, cy], radius: 34, role: 'ink' })
    for (let k = 0; k < angles; k++) {
      const a = (PI * k) / angles + (s > 0 ? 0.39 : 0)
      marks.push(strokeLine([[ax - 28 * cos(a), cy - 28 * sin(a)], [ax + 28 * cos(a), cy + 28 * sin(a)]], k === 0 ? 'accent' : 'guide', { stroke: k === 0 ? 'fine' : 'hairline' }))
    }
  }
  return marks
}

// 10. Superconducting SQUID Flux Quantization Loop
function josephsonSquid(quanta: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  // Ring with twin weak-link Josephson junctions at left & right + bias leads
  marks.push(
    { kind: 'circle', center: [cx, cy], radius: 66, role: 'ink' },
    { kind: 'circle', center: [cx, cy], radius: 52, role: 'ink', stroke: 'fine' },
    strokeLine([[cx, 20], [cx, 54]], 'ink'),
    strokeLine([[cx, 186], [cx, 220]], 'ink'),
  )
  for (const s of [-1, 1] as const) {
    const jx = cx + s * 59
    marks.push(
      strokeLine([[jx - 7, cy - 7], [jx + 7, cy + 7]], 'accent', { emphasis: true }),
      strokeLine([[jx + 7, cy - 7], [jx - 7, cy + 7]], 'accent', { emphasis: true }),
    )
  }
  // Quantized magnetic flux vortices threading interior loop
  for (let i = 0; i < quanta; i++) {
    const a = (tau * i) / quanta
    const r = quanta === 1 ? 0 : 24
    const p: Point = [cx + r * cos(a), cy + r * sin(a)]
    marks.push({ kind: 'circle', center: p, radius: 9, role: 'accent', paint: 'fill', tone: 'wash' }, dotMark(p, 2.8, 'accent', 'deep'))
  }
  return marks
}

// 11. Bose-Einstein Condensate Momentum Peak
function boseEinsteinCondensate(slices: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  for (let j = 0; j < slices; j++) {
    const v = -1 + (2 * j) / max(1, slices - 1)
    const y0 = 150 + v * 36
    const pts = Array.from({ length: 64 }, (_, i): Point => {
      const u = -1 + (2 * i) / 63
      const thermal = 26 * exp(-(u * u + v * v) * 2.2)
      const bec = 92 * exp(-(u * u + v * v) * 44)
      return clampPoint([cx + u * 114, y0 - thermal - bec])
    })
    const isCenter = abs(v) < 0.25
    marks.push(strokeLine(pts, isCenter ? 'accent' : 'ink', { stroke: isCenter ? 'fine' : 'hairline' }))
  }
  return marks
}

// 12. Graphene Honeycomb Dirac Cone Dispersion
function diracConeGraphene(rings: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  // Upper conduction & lower valence linear Dirac cones kissing at K-point
  for (const dir of [-1, 1] as const) {
    for (let i = 1; i <= rings; i++) {
      const h = (i * 86) / rings
      const r = h * 0.72
      const pts = Array.from({ length: 44 }, (_, j): Point => {
        const a = (tau * j) / 44
        return clampPoint([cx + r * cos(a), cy + dir * h + r * 0.3 * sin(a)])
      })
      marks.push(strokeLine(pts, dir < 0 ? 'accent' : 'ink', { closed: true, stroke: i === rings ? 'fine' : 'hairline' }))
    }
    // Conical generator ribs
    for (let k = 0; k < 8; k++) {
      const a = (tau * k) / 8
      marks.push(strokeLine([[cx, cy], [cx + 62 * cos(a), cy + dir * 86 + 18.6 * sin(a)]], 'guide', { stroke: 'hairline' }))
    }
  }
  marks.push(dotMark([cx, cy], 3.5, 'accent', 'deep'))
  return marks
}

// 13. Topological Insulator Chiral Edge States
function topologicalInsulatorEdge(waves: number): Mark[] {
  const marks: Mark[] = []
  const slab: Point[] = [[58, 44], [262, 44], [262, 196], [58, 196]]
  marks.push(polyFill(slab, 'ink', 'mist'), strokeLine(slab, 'ink', { closed: true, stroke: 'fine' }))
  // Localized insulating cyclotron loops inside bulk
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 4; c++) {
      marks.push({ kind: 'circle', center: [94 + c * 44, 78 + r * 42], radius: 11, role: 'guide', stroke: 'hairline', dash: 'dotted' })
    }
  }
  // Undamped counter-propagating spin-locked helical edge waves skirting perimeter
  const topEdge = Array.from({ length: 56 }, (_, i): Point => {
    const t = i / 55
    return [58 + 204 * t, 44 - 7 * sin(t * PI * waves)]
  })
  const botEdge = Array.from({ length: 56 }, (_, i): Point => {
    const t = i / 55
    return [58 + 204 * t, 196 + 7 * sin(t * PI * waves)]
  })
  marks.push(strokeLine(topEdge, 'accent', { stroke: 'fine' }), strokeLine(botEdge, 'accent', { stroke: 'fine' }))
  return marks
}

// 14. Majorana Zero-Mode Kitaev Nanowire Chain
function majoranaZeroModes(sites: number): Mark[] {
  const marks: Mark[] = []
  const cy = 120
  const x0 = 44
  const x1 = 276
  // Superconducting nanowire backbone
  marks.push(polyFill([[x0 - 10, cy - 14], [x1 + 10, cy - 14], [x1 + 10, cy + 14], [x0 - 10, cy + 14]], 'ink', 'mist'))
  marks.push(strokeLine([[x0 - 10, cy - 14], [x1 + 10, cy - 14], [x1 + 10, cy + 14], [x0 - 10, cy + 14]], 'ink', { closed: true, stroke: 'hairline' }))
  // Paired bulk Majorana dimers + unpaired topological end-mode halos
  for (let i = 0; i < sites; i++) {
    const x = x0 + ((x1 - x0) * i) / (sites - 1)
    const isEnd = i === 0 || i === sites - 1
    if (isEnd) {
      marks.push(
        { kind: 'circle', center: [x, cy], radius: 24, role: 'accent', paint: 'fill', tone: 'wash' },
        { kind: 'circle', center: [x, cy], radius: 16, role: 'accent', stroke: 'fine', dash: 'dashed' },
      )
    }
    marks.push(dotMark([x, cy], isEnd ? 4.5 : 3.0, isEnd ? 'accent' : 'ink', 'deep'))
    if (i > 0 && i < sites - 1 && i % 2 === 1) {
      const nx = x0 + ((x1 - x0) * (i + 1)) / (sites - 1)
      marks.push(cubicSpline([[x, cy], [(x + nx) / 2, cy - 26], [nx, cy]], 'ink', { stroke: 'fine' }))
    }
  }
  return marks
}

// 15. Quantum Dot Artificial Atom Shell Confinement
function quantumDotAtom(shells: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  // Source & drain tunneling leads
  marks.push(
    polyFill([[22, cy - 14], [74, cy - 14], [74, cy + 14], [22, cy + 14]], 'ink', 'shade'),
    polyFill([[246, cy - 14], [298, cy - 14], [298, cy + 14], [246, cy + 14]], 'ink', 'shade'),
    strokeLine([[74, cy], [96, cy]], 'accent', { dash: 'dotted' }),
    strokeLine([[224, cy], [246, cy]], 'accent', { dash: 'dotted' }),
  )
  // Concentric quantized energy shells inside confining dot
  for (let i = 1; i <= shells; i++) {
    const r = 14 + (i * 54) / shells
    marks.push({ kind: 'circle', center: [cx, cy], radius: r, role: i === shells ? 'ink' : 'accent', stroke: i === shells ? undefined : 'hairline' })
    const electrons = i * 2
    for (let e = 0; e < electrons; e++) {
      const a = (tau * e) / electrons + i * 0.4
      marks.push(dotMark([cx + r * cos(a), cy + r * sin(a)], 2.4, 'accent', 'deep'))
    }
  }
  return marks
}

// 16. Laser Optical Tweezers Gradient Trap
function opticalTweezers(rays: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  // Hyperbolic tightly focused Gaussian laser beam waist
  for (let i = -rays; i <= rays; i++) {
    const f = i / rays
    const pts = Array.from({ length: 36 }, (_, j): Point => {
      const y = 20 + (200 * j) / 35
      const w = 14 * sqrt(1 + ((y - cy) / 28) ** 2)
      return clampPoint([cx + f * w, y])
    })
    marks.push(strokeLine(pts, abs(i) === rays ? 'accent' : 'ink', { stroke: abs(i) === rays ? 'fine' : 'hairline' }))
  }
  // Trapped dielectric microsphere suspended at focal waist + restoring force arrows
  marks.push(
    { kind: 'circle', center: [cx, cy], radius: 24, role: 'accent', paint: 'fill', tone: 'wash' },
    { kind: 'circle', center: [cx, cy], radius: 24, role: 'ink' },
    strokeLine([[cx - 46, cy], [cx - 26, cy]], 'accent', { emphasis: true }),
    strokeLine([[cx + 46, cy], [cx + 26, cy]], 'accent', { emphasis: true }),
  )
  return marks
}

// 17. Synchrotron Storage Ring & Tangential Undulator Beamlines
function synchrotronRing(sectors: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  const R = 64
  // Polygonal storage ring with bending dipole magnets & tangential X-ray beamlines
  const corners: Point[] = Array.from({ length: sectors }, (_, i) => {
    const a = (tau * i) / sectors
    return [cx + R * cos(a), cy + R * sin(a)]
  })
  marks.push(strokeLine(corners, 'ink', { closed: true }))
  for (let i = 0; i < sectors; i++) {
    const p0 = corners[i]
    const p1 = corners[(i + 1) % sectors]
    const dx = p1[0] - p0[0]
    const dy = p1[1] - p0[1]
    const len = Math.hypot(dx, dy) || 1
    // Tangential synchrotron light beamline extending to experimental hutch
    const end = clampPoint([p1[0] + (dx / len) * 44, p1[1] + (dy / len) * 44])
    marks.push(strokeLine([p1, end], 'accent', { stroke: 'fine' }), dotMark(end, 2.5, 'accent', 'deep'))
    marks.push(dotMark(p0, 3.8, 'ink', 'deep'))
  }
  // Inner booster synchrotron ring
  marks.push({ kind: 'circle', center: [cx, cy], radius: 32, role: 'guide', stroke: 'hairline', dash: 'dashed' })
  return marks
}

// 18. Cherenkov Superluminal Photonic Shock Cone
function cherenkovCone(wavefronts: number): Mark[] {
  const marks: Mark[] = []
  const cy = 120
  const headX = 266
  // Overlapping Huygens spherical wavefronts emitted faster than c/n
  for (let i = 1; i <= wavefronts; i++) {
    const t = i / wavefronts
    const ox = headX - 210 * t
    const r = 104 * t
    if (ox - r >= 8 && ox + r <= 312 && cy - r >= 8 && cy + r <= 232) {
      marks.push({ kind: 'circle', center: [ox, cy], radius: r, role: 'ink', stroke: 'hairline' })
    }
  }
  // Constructive Mach-Cherenkov shock cone tangent lines
  marks.push(
    strokeLine([[headX, cy], [48, cy - 104]], 'accent', { emphasis: true }),
    strokeLine([[headX, cy], [48, cy + 104]], 'accent', { emphasis: true }),
    strokeLine([[24, cy], [headX, cy]], 'ink', { stroke: 'fine', dash: 'dashed' }),
    dotMark([headX, cy], 4, 'accent', 'deep'),
  )
  return marks
}

// 19. Three-Flavor Neutrino Oscillation Envelopes
function neutrinoOscillation(cycles: number): Mark[] {
  const marks: Mark[] = []
  const cy = 120
  marks.push(strokeLine([[24, cy], [296, cy]], 'guide', { stroke: 'hairline' }))
  for (const [phase, freq, role] of [
    [0, cycles, 'accent'],
    [2.09, cycles * 1.35, 'ink'],
    [4.18, cycles * 0.72, 'guide'],
  ] as const) {
    const pts = Array.from({ length: 84 }, (_, i): Point => {
      const t = i / 83
      const env = 0.5 + 0.5 * cos(t * PI * 2.5 + phase)
      const val = env * sin(t * tau * freq + phase) * 82
      return [24 + 272 * t, cy - val]
    })
    marks.push(strokeLine(pts, role, { stroke: role === 'accent' ? 'fine' : 'hairline' }))
  }
  return marks
}

// 20. Higgs Mexican-Hat Spontaneous Symmetry Breaking Potential
function higgsMexicanHat(rings: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 136
  // V(r) = -a r^2 + b r^4 rotated into 3D perspective wireframe
  for (let i = 1; i <= rings; i++) {
    const r = (i / rings) * 1.28
    const z = -1.6 * r * r + r * r * r * r
    const pts = Array.from({ length: 48 }, (_, j): Point => {
      const a = (tau * j) / 48
      const p3 = rot3([r * cos(a), z, r * sin(a)], 0.4, 0.52)
      return clampPoint([cx + p3[0] * 86, cy - p3[1] * 84])
    })
    const isValley = abs(r - 0.89) < 0.14
    marks.push(strokeLine(pts, isValley ? 'accent' : 'ink', { closed: true, stroke: isValley ? 'fine' : 'hairline' }))
  }
  // Radial meridian cuts + vacuum expectation ball settled in Goldstone trough
  for (let k = 0; k < 12; k++) {
    const a = (tau * k) / 12
    const pts = Array.from({ length: 24 }, (_, j): Point => {
      const r = (j / 23) * 1.28
      const z = -1.6 * r * r + r * r * r * r
      const p3 = rot3([r * cos(a), z, r * sin(a)], 0.4, 0.52)
      return clampPoint([cx + p3[0] * 86, cy - p3[1] * 84])
    })
    marks.push(strokeLine(pts, 'guide', { stroke: 'hairline' }))
  }
  const ball3 = rot3([0.89 * cos(0.7), -0.64, 0.89 * sin(0.7)], 0.4, 0.52)
  marks.push(dotMark(clampPoint([cx + ball3[0] * 86, cy - ball3[1] * 84]), 4.5, 'accent', 'deep'))
  return marks
}

// 21. Calabi-Yau Quintic 6D Manifold Cross-Section (paired with 3D model!)
function calabiYauQuintic(nFold: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  // Classic Hanson cross-sectional projection of z1^n + z2^n = 1 across n-fold complex sheets
  const evalPt = (k1: number, k2: number, x: number, y: number): [number, number] => {
    const a1 = (tau * k1) / nFold
    const a2 = (tau * k2) / nFold
    const cx1 = Math.cosh(x) * cos(y)
    const cy1 = Math.sinh(x) * sin(y)
    const r1 = Math.pow(Math.hypot(cx1, cy1) || 1e-4, 2 / nFold)
    const t1 = (Math.atan2(cy1, cx1) * 2) / nFold + a1
    const sx2 = Math.sinh(x) * cos(y)
    const sy2 = Math.cosh(x) * sin(y)
    const r2 = Math.pow(Math.hypot(sx2, sy2) || 1e-4, 2 / nFold)
    const t2 = (Math.atan2(sy2, sx2) * 2) / nFold + a2
    const X = r1 * cos(t1)
    const Y = r2 * cos(t2)
    const Z = r1 * sin(t1) * 0.7 + r2 * sin(t2) * 0.7
    const p3 = rot3([X, Y, Z], 0.62, 0.54)
    return [p3[0], -p3[1]]
  }
  const curves: Array<{ pts: Array<[number, number]>; accent: boolean }> = []
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity
  const track = (p: [number, number]) => {
    if (p[0] < minX) minX = p[0]
    if (p[0] > maxX) maxX = p[0]
    if (p[1] < minY) minY = p[1]
    if (p[1] > maxY) maxY = p[1]
  }
  for (let k1 = 0; k1 < nFold; k1++) {
    const k2 = (k1 * 2) % nFold
    const accent = k1 % 2 === 0
    for (let vIdx = 0; vIdx <= 4; vIdx++) {
      const y = (PI / 2) * (vIdx / 4)
      const pts: Array<[number, number]> = []
      for (let uIdx = 0; uIdx <= 18; uIdx++) {
        const x = -0.95 + (1.9 * uIdx) / 18
        const p = evalPt(k1, k2, x, y)
        track(p)
        pts.push(p)
      }
      curves.push({ pts, accent })
    }
    for (let uIdx = 0; uIdx <= 4; uIdx++) {
      const x = -0.95 + (1.9 * uIdx) / 4
      const pts: Array<[number, number]> = []
      for (let vIdx = 0; vIdx <= 14; vIdx++) {
        const y = (PI / 2) * (vIdx / 14)
        const p = evalPt(k1, k2, x, y)
        track(p)
        pts.push(p)
      }
      curves.push({ pts, accent: !accent })
    }
  }
  const scale = Math.min(212 / (maxX - minX || 1), 178 / (maxY - minY || 1))
  const ox = cx - ((minX + maxX) / 2) * scale
  const oy = cy - ((minY + maxY) / 2) * scale
  marks.push({ kind: 'circle', center: [cx, cy], radius: 52, role: 'accent', paint: 'fill', tone: 'mist' })
  for (let i = 0; i < curves.length; i++) {
    const c = curves[i]
    const mapped = c.pts.map(([px, py]): Point => clampPoint([ox + px * scale, oy + py * scale]))
    marks.push(strokeLine(mapped, c.accent ? 'accent' : 'ink', { stroke: i % 5 === 2 ? 'fine' : 'hairline' }))
  }
  return marks
}

// 22. Loop Quantum Gravity Spin-Foam Simplex
function spinFoamSimplex(layers: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  // Pentachoron (4-simplex) dual spin-network projection with labeled spin edges
  const outer: Point[] = Array.from({ length: 5 }, (_, i) => {
    const a = -PI / 2 + (tau * i) / 5
    return [cx + 88 * cos(a), cy + 88 * sin(a)]
  })
  const inner: Point[] = Array.from({ length: 5 }, (_, i) => {
    const a = -PI / 2 + (tau * i) / 5 + PI / 5
    return [cx + (30 + layers * 4) * cos(a), cy + (30 + layers * 4) * sin(a)]
  })
  for (let i = 0; i < 5; i++) {
    for (let j = i + 1; j < 5; j++) {
      marks.push(strokeLine([outer[i], outer[j]], 'ink', { stroke: 'fine' }))
      marks.push(strokeLine([inner[i], inner[j]], 'accent', { stroke: 'hairline' }))
    }
    marks.push(strokeLine([outer[i], inner[i]], 'accent', { stroke: 'fine' }))
    marks.push(dotMark(outer[i], 4, 'ink', 'deep'), dotMark(inner[i], 3, 'accent', 'deep'))
  }
  return marks
}

// 23. Negative-Index Metamaterial Split-Ring Resonators
function metamaterialSplitRing(grid: number): Mark[] {
  const marks: Mark[] = []
  const ox = 56
  const oy = 32
  const dx = 208 / grid
  const dy = 176 / grid
  const s = Math.min(dx, dy) * 0.38
  for (let r = 0; r < grid; r++) {
    for (let c = 0; c < grid; c++) {
      const cx = ox + (c + 0.5) * dx
      const cy = oy + (r + 0.5) * dy
      // Outer split square ring (gap at top)
      const out: Point[] = [
        [cx - s * 0.25, cy - s], [cx - s, cy - s], [cx - s, cy + s], [cx + s, cy + s], [cx + s, cy - s], [cx + s * 0.25, cy - s],
      ]
      // Inner split square ring (gap at bottom)
      const s2 = s * 0.62
      const inn: Point[] = [
        [cx - s2 * 0.25, cy + s2], [cx - s2, cy + s2], [cx - s2, cy - s2], [cx + s2, cy - s2], [cx + s2, cy + s2], [cx + s2 * 0.25, cy + s2],
      ]
      marks.push(strokeLine(out, 'ink', { stroke: 'fine' }), strokeLine(inn, 'accent', { stroke: 'fine' }))
    }
  }
  return marks
}

// 24. Floquet Discrete Time-Crystal Subharmonic Lattice
function timeCrystalFloquet(periods: number): Mark[] {
  const marks: Mark[] = []
  const x0 = 32
  const x1 = 288
  // Drive pulse wave T (top) vs period-doubled 2T spin response (bottom)
  const drive = Array.from({ length: 84 }, (_, i): Point => {
    const t = i / 83
    return [x0 + (x1 - x0) * t, 64 - 22 * sin(t * tau * periods)]
  })
  const subharm = Array.from({ length: 84 }, (_, i): Point => {
    const t = i / 83
    return [x0 + (x1 - x0) * t, 162 - 36 * sin(t * PI * periods)]
  })
  marks.push(strokeLine(drive, 'ink', { stroke: 'fine' }), strokeLine(subharm, 'accent', { emphasis: true }))
  // Vertical Floquet strobe ticks & alternating spin-up/down lattice sites
  for (let k = 0; k <= periods; k++) {
    const x = x0 + ((x1 - x0) * k) / periods
    marks.push(strokeLine([[x, 34], [x, 206]], 'guide', { stroke: 'hairline', dash: 'dotted' }))
    const dir = k % 2 === 0 ? -1 : 1
    marks.push(strokeLine([[x, 114], [x, 114 + dir * 16]], 'accent', { stroke: 'fine' }), dotMark([x, 114 + dir * 16], 2.6, 'accent', 'deep'))
  }
  return marks
}

// 25. Quantum Teleportation Protocol Circuit
function quantumTeleportationBus(stages: number): Mark[] {
  const marks: Mark[] = []
  const ys = [56, 120, 184]
  for (const y of ys) marks.push(strokeLine([[28, y], [292, y]], 'ink', { stroke: 'fine' }))
  // Entangled Bell pair source between q1 & q2
  marks.push(
    strokeLine([[82, ys[1]], [82, ys[2]]], 'accent'),
    dotMark([82, ys[1]], 4, 'accent', 'deep'),
    { kind: 'circle', center: [82, ys[2]], radius: 7, role: 'accent', stroke: 'fine' },
  )
  // Alice Bell-basis CNOT + H + dual measurement meters
  marks.push(
    strokeLine([[138, ys[0]], [138, ys[1]]], 'ink'),
    dotMark([138, ys[0]], 3.8, 'ink', 'deep'),
    { kind: 'circle', center: [138, ys[1]], radius: 7, role: 'ink', stroke: 'fine' },
  )
  // Double classical feedforward channels into Bob's conditional X and Z gates
  for (let i = 0; i < min(2, stages); i++) {
    const x = 216 + i * 38
    marks.push(
      strokeLine([[x - 2, ys[i]], [x - 2, ys[2]]], 'accent', { stroke: 'hairline' }),
      strokeLine([[x + 2, ys[i]], [x + 2, ys[2]]], 'accent', { stroke: 'hairline' }),
      polyFill([[x - 10, ys[2] - 10], [x + 10, ys[2] - 10], [x + 10, ys[2] + 10], [x - 10, ys[2] + 10]], 'accent', 'wash'),
      strokeLine([[x - 10, ys[2] - 10], [x + 10, ys[2] - 10], [x + 10, ys[2] + 10], [x - 10, ys[2] + 10]], 'accent', { closed: true, stroke: 'fine' }),
    )
  }
  return marks
}

export const SCIFI_QUANTUM_STUDIES: readonly Study[] = [
  quantumStudy('surface-code-lattice', 'Topological surface code', 'Algorithms', ['error-correction', 'lattice'], ['surface code qubits', 'stabilizer plaquettes', 'fault-tolerant QEC'], 'Checkerboard X and Z stabilizer plaquettes protecting logical qubits against local decoherence.', 'Distance-d planar lattice of data vertices, ancilla checks and a highlighted logical operator chain.', ['Code distance', 3, 5, 7], surfaceCodeLattice, 'topology'),
  quantumStudy('ion-trap-paul-quad', 'Paul RF quadrupole ion trap', 'Physics', ['hardware', 'traps'], ['trapped ion qubit', 'Paul trap', 'Coulomb crystal'], 'An oscillating quadrupole electric field suspending a linear Coulomb crystal of laser-addressed atomic ions.', 'Cutaway quadrupole electrodes, saddle equipotentials and non-uniformly spaced trapped ion chain.', ['Trapped ions', 5, 9, 13], ionTrapPaul, 'illustrative'),
  quantumStudy('superconducting-transmon', 'Superconducting Xmon qubit', 'Electronics', ['hardware', 'circuits'], ['transmon qubit', 'Josephson junction', 'Xmon chip'], 'A cross-shaped superconducting aluminum capacitance pad coupled to meandering coplanar readout resonators.', 'Planar Xmon cross geometry, SQUID junction bridge and flanking quarter-wave resonators.', ['Resonator turns', 4, 7, 10], superconductingTransmon, 'illustrative'),
  quantumStudy('topological-braid-anyon', 'Non-Abelian anyon braid', 'Physics', ['topology', 'knots'], ['Fibonacci anyons', 'topological quantum gate', 'worldline braiding'], 'Space-time worldlines of exotic quasiparticles braiding around one another to execute noise-protected quantum gates.', 'Sinusoidal four-strand topological braid trajectories descending in time.', ['Braid crossings', 2, 4, 6], topologicalAnyonBraid),
  quantumStudy('quantum-annealing-chimera', 'Chimera K4,4 annealing graph', 'Algorithms', ['graphs', 'hardware'], ['D-Wave Chimera', 'quantum annealer', 'bipartite coupler mesh'], 'A grid of K4,4 bipartite superconducting unit cells bridged by inter-cell magnetic couplers.', 'Tiled complete bipartite K4,4 cells with orthogonal inter-cell coupling edges.', ['Grid cells', 2, 3, 4], chimeraGraph, 'topology'),
  quantumStudy('quantum-fourier-circuit', 'Quantum Fourier transform', 'Algorithms', ['circuits', 'fourier'], ['QFT circuit', 'controlled phase ladder', 'Shor subroutine'], 'A cascading ladder of Hadamard and controlled-phase rotation gates mapping amplitudes into frequency space.', 'N-qubit circuit wire topology with Hadamard boxes and controlled-Rₖ phase links.', ['Qubits', 3, 4, 6], quantumFourierCircuit, 'topology'),
  quantumStudy('stern-gerlach-splitter', 'Stern–Gerlach spin splitter', 'Physics', ['magnetism', 'spin'], ['spin quantization', 'Stern Gerlach magnet', 'silver atom beam'], 'An inhomogeneous knife-edge dipole magnet splitting an unpolarized beam into two discrete quantized spin states.', 'Knife-edge/slotted magnet poles, collimated input beam and bifurcated spin-up/down trajectories.', ['Beam rays', 3, 5, 7], sternGerlach, 'illustrative'),
  quantumStudy('aharonov-bohm-solenoid', 'Aharonov–Bohm flux phase', 'Physics', ['electromagnetism', 'interference'], ['magnetic vector potential', 'electron interferometer', 'flux phase shift'], 'Two electron paths enclosing a shielded magnetic solenoid acquire a measurable phase shift despite zero local B-field.', 'Central shielded solenoid, enclosing upper/lower electron paths and concentric vector-potential loops.', ['Potential rings', 3, 5, 7], aharonovBohm),
  quantumStudy('bell-epr-correlator', 'Bell–EPR entanglement test', 'Physics', ['entanglement', 'optics'], ['Bell inequality', 'CHSH correlator', 'EPR photon pair'], 'Entangled twin photons emitted from a nonlinear crystal toward rotatable polarization analyzers at Alice and Bob.', 'Central pair crystal, counter-propagating wavepackets and dual polarizer angle wheels.', ['Analyzer angles', 4, 6, 10], bellEprCorrelator),
  quantumStudy('josephson-squid-loop', 'SQUID flux quantization', 'Electronics', ['superconductivity', 'magnetism'], ['Josephson interferometer', 'SQUID magnetometer', 'fluxoid quanta'], 'A superconducting loop interrupted by twin Josephson junctions detecting single quanta of magnetic flux.', 'Annular superconducting ring, dual Josephson junctions and quantized interior flux vortices.', ['Flux quanta', 1, 5, 9], josephsonSquid),
  quantumStudy('bose-einstein-condensate', 'Bose–Einstein condensate peak', 'Physics', ['thermodynamics', 'waves'], ['BEC peak', 'ultracold matter wave', 'macroscopic ground state'], 'A broad thermal velocity cloud collapsing sharply into a coherent single-state Bose–Einstein condensate spike.', 'Stacked 1D velocity-distribution slices combining a wide Gaussian cloud with a narrow condensate peak.', ['Profile slices', 5, 9, 13], boseEinsteinCondensate),
  quantumStudy('dirac-cone-graphene', 'Graphene Dirac cone', 'Physics', ['condensed-matter', 'surfaces'], ['Dirac fermion cone', 'graphene band structure', 'linear dispersion'], 'Linearly dispersing conduction and valence bands touching at a massless relativistic Dirac point.', 'Double-cone energy-momentum dispersion E = ±ℏvF|k| projected in 3D.', ['Iso-energy rings', 4, 6, 9], diracConeGraphene),
  quantumStudy('topological-insulator-edge', 'Topological insulator edge', 'Physics', ['condensed-matter', 'topology'], ['chiral edge state', 'quantum spin Hall', 'protected boundary current'], 'An insulating bulk of localized cyclotron loops bounded by dissipationless spin-momentum-locked edge waves.', 'Bulk cyclotron circles framed by sinusoidal counter-propagating boundary waves.', ['Edge harmonics', 6, 10, 16], topologicalInsulatorEdge),
  quantumStudy('majorana-zero-modes', 'Majorana zero-mode nanowire', 'Physics', ['condensed-matter', 'topology'], ['Kitaev chain', 'Majorana fermions', 'topological superconductor'], 'A 1D superconducting nanowire pairing bulk Majorana modes while isolating two non-local zero-energy modes at its ends.', 'Kitaev dimerized chain linking interior sites with highlighted unpaired edge halos.', ['Chain sites', 6, 8, 12], majoranaZeroModes, 'topology'),
  quantumStudy('quantum-dot-artificial-atom', 'Quantum dot artificial atom', 'Electronics', ['nanotechnology', 'hardware'], ['artificial atom', 'Coulomb blockade dot', 'confined electron shells'], 'A nanoscale semiconductor island confining discrete electron shells between source and drain tunnel barriers.', 'Concentric energy shells populated with quantized electron dots between tunnel leads.', ['Energy shells', 2, 4, 6], quantumDotAtom),
  quantumStudy('laser-optical-tweezers', 'Laser optical tweezers', 'Physics', ['optics', 'photonics'], ['optical gradient trap', 'laser bead trap', 'Ashkin tweezers'], 'A tightly focused Gaussian beam waist trapping a dielectric microsphere via radiation-pressure gradient forces.', 'Hyperbolic Gaussian beam envelope w(z) = w₀√(1 + (z/zR)²) focusing on a trapped sphere.', ['Beam rays', 3, 5, 8], opticalTweezers),
  quantumStudy('synchrotron-storage-ring', 'Synchrotron storage ring', 'Physics', ['accelerators', 'optics'], ['particle storage ring', 'synchrotron beamlines', 'undulator light source'], 'Relativistic electrons circulating a polygonal storage ring and radiating tangential X-ray beams into experimental hutches.', 'N-sided polygonal magnet ring with tangential beamline rays and inner booster circle.', ['Magnet sectors', 6, 10, 14], synchrotronRing),
  quantumStudy('cherenkov-shock-cone', 'Cherenkov photonic shock cone', 'Physics', ['optics', 'relativity'], ['Cherenkov radiation', 'superluminal light cone', 'Mach photonic shock'], 'A charged particle outrunning light in a dielectric medium, constructively stacking Huygens spheres into a glowing shock cone.', 'Nested Huygens circles of radius r = (c/n)Δt trailing a particle moving at v > c/n.', ['Wavefronts', 5, 8, 12], cherenkovCone),
  quantumStudy('neutrino-oscillation-wave', 'Neutrino flavor oscillation', 'Physics', ['particles', 'waves'], ['PMNS mixing', 'three-flavor neutrino', 'long-baseline oscillation'], 'Three superimposed mass eigenstates beating over hundreds of kilometers as electron, muon and tau probabilities oscillate.', 'Modulated multi-frequency interference envelopes representing three neutrino flavors.', ['Oscillation cycles', 3, 5, 8], neutrinoOscillation),
  quantumStudy('higgs-mexican-hat', 'Higgs Mexican-hat potential', 'Physics', ['particles', 'surfaces'], ['spontaneous symmetry breaking', 'Goldstone trough', 'Higgs potential'], 'The quartic scalar field potential whose unstable central peak forces the vacuum into a degenerate ring valley.', '3D projection of V(r) = −1.6r² + r⁴ with radial meridians and vacuum expectation point.', ['Contour rings', 6, 9, 13], higgsMexicanHat),
  quantumStudy('calabi-yau-quintic', 'Calabi–Yau quintic manifold', 'Physics', ['string-theory', 'surfaces'], ['6D compact manifold', 'Calabi Yau projection', 'string compactification'], 'A 2D cross-sectional projection of a six-dimensional Ricci-flat Calabi–Yau quintic hypersurface.', 'Projected coordinate sheets of z₁ⁿ + z₂ⁿ = 1 across n-fold complex phase branches.', ['Manifold fold', 4, 5, 6], calabiYauQuintic),
  quantumStudy('spin-foam-simplex', 'Loop gravity spin-foam simplex', 'Physics', ['gravity', 'graphs'], ['loop quantum gravity', '4-simplex vertex', 'spin network'], 'A dual 4-simplex vertex of quantized spacetime geometry linking discrete area faces and volume nodes.', 'Dual nested pentachoron K₅ complete-graph projection representing spin-foam amplitudes.', ['Spin depth', 2, 4, 7], spinFoamSimplex, 'topology'),
  quantumStudy('metamaterial-split-ring', 'Split-ring metamaterial array', 'Electronics', ['metamaterials', 'electromagnetism'], ['negative index lens', 'split-ring resonator', 'Veselago medium'], 'Sub-wavelength nested split-ring resonators yielding simultaneous negative permittivity and negative permeability.', 'Periodic grid of counter-gapped concentric square metallic resonators.', ['Array grid', 3, 4, 6], metamaterialSplitRing, 'topology'),
  quantumStudy('time-crystal-floquet', 'Floquet discrete time crystal', 'Physics', ['condensed-matter', 'waves'], ['time crystal', 'subharmonic oscillation', 'period doubling'], 'A periodically driven many-body spin chain spontaneously breaking discrete time-translation symmetry at period 2T.', 'Drive waveform of period T compared against phase-locked period-2T subharmonic spin flips.', ['Drive periods', 4, 6, 10], timeCrystalFloquet),
  quantumStudy('quantum-teleportation-bus', 'Quantum teleportation circuit', 'Algorithms', ['entanglement', 'circuits'], ['state teleportation', 'Bell measurement feedforward', 'quantum bus'], 'Transferring an unknown quantum state across an entangled pair using two classical feedforward correction bits.', 'Three-qubit protocol with shared Bell pair, Bell-basis measurement and conditional X/Z gates.', ['Correction gates', 1, 2, 2], quantumTeleportationBus, 'topology'),
]
