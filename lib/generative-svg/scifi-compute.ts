import type { Mark, Point, Study } from './definition'
import { clampPoint, cubicSpline, dotMark, polyFill, strokeLine } from './engraving'

const { PI, cos, sin, abs, min, max, sqrt } = Math
const tau = 2 * PI

function computeStudy(
  id: string,
  title: string,
  category: Study['category'],
  tags: string[],
  aliases: string[],
  description: string,
  basis: string,
  [label, minV, initial, maxV]: [string, number, number, number],
  draw: (n: number) => Mark[],
  provenance: Study['provenance'] = 'topology',
): Study {
  return {
    id,
    title,
    category,
    provenance,
    description,
    basis,
    tags: ['scifi', 'futuristic', 'computing', ...tags],
    aliases,
    parameters: [{ key: 'detail', label, min: minV, max: maxV, step: 1, initial }],
    model: ({ detail }) => ({ marks: draw(detail) }),
  }
}

// 1. 2D TPU Systolic Matrix Multiply Array
function systolicArray(n: number): Mark[] {
  const marks: Mark[] = []
  const ox = 76
  const oy = 36
  const size = 168
  const step = size / n
  for (let r = 0; r < n; r++) {
    const cy = oy + (r + 0.5) * step
    marks.push(strokeLine([[34, cy], [ox, cy]], 'accent', { stroke: 'fine' }))
    for (let c = 0; c < n; c++) {
      const cx = ox + (c + 0.5) * step
      if (r === 0) marks.push(strokeLine([[cx, 16], [cx, oy]], 'ink', { stroke: 'fine' }))
      const pad = 4
      const cell: Point[] = [[ox + c * step + pad, oy + r * step + pad], [ox + (c + 1) * step - pad, oy + r * step + pad], [ox + (c + 1) * step - pad, oy + (r + 1) * step - pad], [ox + c * step + pad, oy + (r + 1) * step - pad]]
      const diag = r + c === n - 1
      marks.push(polyFill(cell, diag ? 'accent' : 'ink', diag ? 'shade' : 'wash'), strokeLine(cell, diag ? 'accent' : 'ink', { closed: true, stroke: 'hairline' }))
    }
  }
  return marks
}

// 2. Sparse Mixture-of-Experts Token Router
function moeRouter(experts: number): Mark[] {
  const marks: Mark[] = []
  const tokens: Point[] = Array.from({ length: 4 }, (_, i) => [44, 52 + i * 44])
  const gate: Point = [132, 120]
  const expPts: Point[] = Array.from({ length: experts }, (_, i) => [246, 36 + (168 * i) / max(1, experts - 1)])
  // Router diamond
  const dia: Point[] = [[gate[0], gate[1] - 24], [gate[0] + 24, gate[1]], [gate[0], gate[1] + 24], [gate[0] - 24, gate[1]]]
  marks.push(polyFill(dia, 'accent', 'wash'), strokeLine(dia, 'accent', { closed: true }))
  for (let t = 0; t < tokens.length; t++) {
    marks.push(cubicSpline([tokens[t], [88, tokens[t][1]], [gate[0] - 24, gate[1]]], 'ink', { stroke: 'fine' }), dotMark(tokens[t], 4, 'ink', 'deep'))
  }
  for (let e = 0; e < expPts.length; e++) {
    const active = e === 1 || e === expPts.length - 2
    marks.push(cubicSpline([[gate[0] + 24, gate[1]], [192, expPts[e][1]], [expPts[e][0] - 22, expPts[e][1]]], active ? 'accent' : 'guide', { stroke: active ? 'fine' : 'hairline', dash: active ? undefined : 'dotted' }))
    const bx = expPts[e][0]
    const by = expPts[e][1]
    const box: Point[] = [[bx - 22, by - 10], [bx + 26, by - 10], [bx + 26, by + 10], [bx - 22, by + 10]]
    marks.push(polyFill(box, active ? 'accent' : 'ink', active ? 'shade' : 'mist'), strokeLine(box, active ? 'accent' : 'ink', { closed: true, stroke: 'fine' }))
  }
  return marks
}

// 3. Diffusion Score-Matching Velocity Flow Field
function diffusionFlow(streams: number): Mark[] {
  const marks: Mark[] = []
  const modes: Point[] = [[254, 72], [254, 168]]
  for (const m of modes) {
    marks.push({ kind: 'circle', center: m, radius: 22, role: 'accent', paint: 'fill', tone: 'wash' }, dotMark(m, 4.5, 'accent', 'deep'))
  }
  // Denoising ODE trajectories flowing from noisy Gaussian cloud (left) to clean bimodal manifold (right)
  for (let i = 0; i < streams; i++) {
    const y0 = 26 + (188 * i) / max(1, streams - 1)
    const target = y0 < 120 ? modes[0] : modes[1]
    const pts = Array.from({ length: 28 }, (_, j): Point => {
      const t = j / 27
      const noise = (1 - t) * 7 * sin(t * 9 + i * 1.7)
      const ease = t * t * (3 - 2 * t)
      return clampPoint([36 + (target[0] - 36) * t, y0 + (target[1] - y0) * ease + noise])
    })
    marks.push(strokeLine(pts, i % 3 === 0 ? 'accent' : 'ink', { stroke: 'hairline' }), dotMark(pts[0], 1.8, 'ink', 'shade'))
  }
  return marks
}

// 4. Graph Neural Network Multi-Hop Message Passing
function gnnMessagePassing(hops: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  const ringPts: Point[][] = [[[cx, cy]]]
  for (let h = 1; h <= hops; h++) {
    const count = h * 6
    const r = h * (84 / hops)
    marks.push({ kind: 'circle', center: [cx, cy], radius: r, role: 'guide', stroke: 'hairline', dash: 'dotted' })
    const pts = Array.from({ length: count }, (_, i): Point => [cx + r * cos((tau * i) / count), cy + r * sin((tau * i) / count)])
    ringPts.push(pts)
    const prev = ringPts[h - 1]
    for (let i = 0; i < pts.length; i++) {
      const parent = prev[Math.floor((i * prev.length) / pts.length)]
      marks.push(strokeLine([pts[i], parent], h === 1 ? 'accent' : 'ink', { stroke: h === 1 ? 'fine' : 'hairline' }))
      marks.push(dotMark(pts[i], max(1.8, 4 - h * 0.6), h === 1 ? 'accent' : 'ink', 'deep'))
    }
  }
  marks.push({ kind: 'circle', center: [cx, cy], radius: 9, role: 'accent', paint: 'fill', tone: 'deep' })
  return marks
}

// 5. HNSW Multi-Layer Skip Vector Index
function hnswVectorLayers(layers: number): Mark[] {
  const marks: Mark[] = []
  const layerPts: Point[][] = []
  for (let l = 0; l < layers; l++) {
    const y = 42 + (156 * l) / max(1, layers - 1)
    const plane: Point[] = [[44, y - 12], [292, y - 12], [276, y + 14], [28, y + 14]]
    marks.push(polyFill(plane, 'ink', 'mist'), strokeLine(plane, 'ink', { closed: true, stroke: 'hairline' }))
    const count = 3 + l * 3
    const pts: Point[] = Array.from({ length: count }, (_, i) => [56 + (208 * i) / max(1, count - 1), y + (i % 2 ? -4 : 4)])
    layerPts.push(pts)
    for (let i = 0; i + 1 < pts.length; i++) marks.push(strokeLine([pts[i], pts[i + 1]], 'ink', { stroke: 'hairline' }))
    for (const p of pts) marks.push(dotMark(p, 2.5, 'ink', 'deep'))
  }
  // Greedy descent search path cascading from top sparse layer to bottom dense neighbor
  const pathPts: Point[] = layerPts.map((pts, l) => pts[min(pts.length - 1, l + 1)])
  marks.push(strokeLine(pathPts, 'accent', { emphasis: true }))
  for (const p of pathPts) marks.push(dotMark(p, 4, 'accent', 'deep'))
  return marks
}

// 6. Cryptographic Merkle Inclusion Proof Tree
function merkleTree(depth: number): Mark[] {
  const marks: Mark[] = []
  const levels: Point[][] = []
  for (let d = 0; d < depth; d++) {
    const count = 1 << d
    const y = 32 + (176 * d) / max(1, depth - 1)
    const row: Point[] = Array.from({ length: count }, (_, i) => [28 + (264 * (i + 0.5)) / count, y])
    levels.push(row)
  }
  let targetIdx = 1
  for (let d = depth - 1; d > 0; d--) {
    for (let i = 0; i < levels[d].length; i++) {
      const parent = levels[d - 1][Math.floor(i / 2)]
      const onProof = i === targetIdx || i === (targetIdx ^ 1)
      marks.push(strokeLine([levels[d][i], parent], onProof ? 'accent' : 'ink', { stroke: onProof ? 'fine' : 'hairline' }))
    }
    targetIdx = Math.floor(targetIdx / 2)
  }
  for (let d = 0; d < depth; d++) {
    for (let i = 0; i < levels[d].length; i++) {
      marks.push(dotMark(levels[d][i], d === 0 ? 5 : 3.2, d === 0 ? 'accent' : 'ink', 'deep'))
    }
  }
  return marks
}

// 7. Post-Quantum Lattice Cryptography LWE Basis Grid
function latticeCryptoGrid(span: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  const b1: Point = [36, -10]
  const b2: Point = [16, 32]
  for (let i = -span; i <= span; i++) {
    for (let j = -span; j <= span; j++) {
      const x = cx + i * b1[0] + j * b2[0]
      const y = cy + i * b1[1] + j * b2[1]
      if (x < 18 || x > 302 || y < 18 || y > 222) continue
      marks.push(dotMark([x, y], i === 0 && j === 0 ? 4 : 2.1, i === 0 && j === 0 ? 'accent' : 'ink', 'deep'))
      const nx = x + b1[0]
      const ny = y + b1[1]
      if (nx >= 18 && nx <= 302 && ny >= 18 && ny <= 222) marks.push(strokeLine([[x, y], [nx, ny]], 'guide', { stroke: 'hairline' }))
      const mx = x + b2[0]
      const my = y + b2[1]
      if (mx >= 18 && mx <= 302 && my >= 18 && my <= 222) marks.push(strokeLine([[x, y], [mx, my]], 'guide', { stroke: 'hairline' }))
    }
  }
  // Short orthogonal-ish basis vs long bad basis + noisy target vector
  marks.push(
    strokeLine([[cx, cy], [cx + b1[0], cy + b1[1]]], 'accent', { emphasis: true }),
    strokeLine([[cx, cy], [cx + b2[0], cy + b2[1]]], 'accent', { emphasis: true }),
    { kind: 'circle', center: [cx + 46, cy + 12], radius: 14, role: 'accent', stroke: 'hairline', dash: 'dashed' },
    dotMark([cx + 46, cy + 12], 3, 'accent', 'deep'),
  )
  return marks
}

// 8. Elliptic Curve Cryptography Point Addition (y² = x³ - 2x + 1)
function ellipticCurveLaw(shift: number): Mark[] {
  const marks: Mark[] = []
  const ox = 152
  const oy = 120
  const sx = 46
  const sy = 30
  marks.push(strokeLine([[24, oy], [296, oy]], 'guide', { stroke: 'hairline' }), strokeLine([[ox, 18], [ox, 222]], 'guide', { stroke: 'hairline' }))
  // Upper & lower branches of y = ±sqrt(x^3 - 2x + 1.15)
  const upper: Point[] = []
  const lower: Point[] = []
  for (let i = 0; i <= 80; i++) {
    const x = -1.55 + (4.1 * i) / 80
    const rhs = x * x * x - 2 * x + 1.15
    if (rhs >= 0) {
      const y = sqrt(rhs)
      if (oy - y * sy >= 14 && oy + y * sy <= 226) {
        upper.push([ox + x * sx, oy - y * sy])
        lower.push([ox + x * sx, oy + y * sy])
      }
    }
  }
  marks.push(strokeLine(upper, 'ink'), strokeLine(lower, 'ink'))
  // Secant chord P -> Q -> -R reflected to R = P + Q
  const xP = -1.1 + shift * 0.12
  const yP = sqrt(max(0.01, xP * xP * xP - 2 * xP + 1.15))
  const xQ = 0.25 + shift * 0.08
  const yQ = sqrt(max(0.01, xQ * xQ * xQ - 2 * xQ + 1.15))
  const m = (yQ - yP) / (xQ - xP)
  const xR = m * m - xP - xQ
  const yR = m * (xR - xP) + yP
  const pP = clampPoint([ox + xP * sx, oy - yP * sy])
  const pQ = clampPoint([ox + xQ * sx, oy - yQ * sy])
  const pNegR = clampPoint([ox + xR * sx, oy - yR * sy])
  const pR = clampPoint([ox + xR * sx, oy + yR * sy])
  marks.push(
    strokeLine([pP, pQ, pNegR], 'accent', { stroke: 'fine' }),
    strokeLine([pNegR, pR], 'accent', { stroke: 'hairline', dash: 'dashed' }),
    dotMark(pP, 3.5, 'accent', 'deep'),
    dotMark(pQ, 3.5, 'accent', 'deep'),
    dotMark(pR, 4, 'accent', 'deep'),
  )
  return marks
}

// 9. Raft Replicated Consensus Log Slots
function raftLogReplication(slots: number): Mark[] {
  const marks: Mark[] = []
  const replicas = 5
  const ox = 56
  const dx = 224 / slots
  for (let r = 0; r < replicas; r++) {
    const y = 38 + r * 38
    const len = r === 0 ? slots : r < 3 ? slots - 1 : slots - 2
    marks.push(dotMark([34, y + 11], r === 0 ? 5 : 3.5, r === 0 ? 'accent' : 'ink', 'deep'))
    for (let s = 0; s < len; s++) {
      const committed = s < slots - 2
      const box: Point[] = [[ox + s * dx + 2, y], [ox + (s + 1) * dx - 2, y], [ox + (s + 1) * dx - 2, y + 22], [ox + s * dx + 2, y + 22]]
      marks.push(polyFill(box, committed ? 'accent' : 'ink', committed ? 'wash' : 'mist'), strokeLine(box, committed ? 'accent' : 'ink', { closed: true, stroke: 'hairline' }))
    }
  }
  // Commit index frontier vertical dashed line
  const cx = ox + (slots - 2) * dx
  marks.push(strokeLine([[cx, 24], [cx, 218]], 'accent', { dash: 'dashed' }))
  return marks
}

// 10. Gossip Protocol Epidemic Propagation Wave
function gossipEpidemicWave(wave: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  const pts: Point[] = Array.from({ length: 28 }, (_, i) => {
    const r = i === 0 ? 0 : 18 + 80 * sqrt(i / 28)
    const a = i * 2.3999632
    return [cx + r * 1.25 * cos(a), cy + r * 0.9 * sin(a)]
  })
  const radius = 24 + wave * 24
  marks.push({ kind: 'circle', center: [cx, cy], radius: min(104, radius), role: 'accent', stroke: 'fine', dash: 'dashed' })
  for (let i = 0; i < pts.length; i++) {
    const infected = Math.hypot(pts[i][0] - cx, pts[i][1] - cy) <= radius
    for (let j = i + 1; j < pts.length; j++) {
      if (Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]) < 48) {
        const jInf = Math.hypot(pts[j][0] - cx, pts[j][1] - cy) <= radius
        marks.push(strokeLine([pts[i], pts[j]], infected && jInf ? 'accent' : 'guide', { stroke: 'hairline' }))
      }
    }
    marks.push(dotMark(pts[i], infected ? 3.5 : 2.2, infected ? 'accent' : 'ink', infected ? 'deep' : 'shade'))
  }
  return marks
}

// 11. Consistent Hashing Virtual-Node Ring
function consistentHashVnodes(vnodes: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  const R = 86
  marks.push({ kind: 'circle', center: [cx, cy], radius: R, role: 'ink' })
  // Clockwise replication arc for one highlighted key
  const arc = Array.from({ length: 24 }, (_, i): Point => {
    const a = -0.8 + (1.35 * i) / 23
    return [cx + (R - 12) * cos(a), cy + (R - 12) * sin(a)]
  })
  marks.push(strokeLine(arc, 'accent', { emphasis: true }))
  for (let i = 0; i < vnodes; i++) {
    const a = (tau * i) / vnodes + ((i * 19) % 7) * 0.04
    const p: Point = [cx + R * cos(a), cy + R * sin(a)]
    const isRep = i % 4 === 0
    marks.push(
      { kind: 'circle', center: p, radius: isRep ? 6 : 4, role: isRep ? 'accent' : 'ink', paint: 'fill', tone: isRep ? 'deep' : 'wash' },
      { kind: 'circle', center: p, radius: isRep ? 6 : 4, role: 'ink', stroke: 'hairline' },
    )
  }
  return marks
}

// 12. CRDT Conflict-Free Causal Merge DAG
function crdtCausalDag(branches: number): Mark[] {
  const marks: Mark[] = []
  const start: Point = [38, 120]
  const end: Point = [282, 120]
  for (let b = 0; b < branches; b++) {
    const y = 44 + (152 * b) / max(1, branches - 1)
    const p1: Point = [104, y]
    const p2: Point = [166, y + (b % 2 ? -10 : 10)]
    const p3: Point = [224, y]
    marks.push(
      cubicSpline([start, [68, y], p1], 'ink', { stroke: 'fine' }),
      strokeLine([p1, p2, p3], b === 0 ? 'accent' : 'ink', { stroke: 'fine' }),
      cubicSpline([p3, [252, y], end], b === 0 ? 'accent' : 'ink', { stroke: 'fine' }),
      dotMark(p1, 3.6, 'ink', 'deep'),
      dotMark(p2, 3.6, b === 0 ? 'accent' : 'ink', 'deep'),
      dotMark(p3, 3.6, 'ink', 'deep'),
    )
    if (b + 1 < branches) {
      const ny = 44 + (152 * (b + 1)) / max(1, branches - 1)
      marks.push(strokeLine([p1, [166, ny + ((b + 1) % 2 ? -10 : 10)]], 'accent', { stroke: 'hairline', dash: 'dotted' }))
    }
  }
  marks.push(dotMark(start, 5, 'ink', 'deep'), dotMark(end, 5.5, 'accent', 'deep'))
  return marks
}

// 13. Chord DHT Logarithmic 2^k Finger Table
function chordDhtFingers(nodes: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  const R = 90
  marks.push({ kind: 'circle', center: [cx, cy], radius: R, role: 'ink' })
  const pts: Point[] = Array.from({ length: nodes }, (_, i) => {
    const a = -PI / 2 + (tau * i) / nodes
    return [cx + R * cos(a), cy + R * sin(a)]
  })
  // Exponential 2^k finger chords from node 0
  for (let k = 0; (1 << k) < nodes; k++) {
    const target = pts[1 << k]
    marks.push(cubicSpline([pts[0], [cx, cy], target], 'accent', { stroke: 'fine' }))
  }
  for (let i = 0; i < nodes; i++) {
    marks.push(dotMark(pts[i], i === 0 ? 5 : 2.8, i === 0 ? 'accent' : 'ink', 'deep'))
  }
  return marks
}

// 14. 3D Torus Supercomputer Interconnect Mesh
function torusInterconnect(n: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  const iso = (x: number, y: number, z: number): Point => clampPoint([cx + (x - y) * 34, cy + (x + y) * 16 - z * 34])
  const half = (n - 1) / 2
  for (let x = 0; x < n; x++) {
    for (let y = 0; y < n; y++) {
      for (let z = 0; z < n; z++) {
        const p = iso(x - half, y - half, z - half)
        if (x + 1 < n) marks.push(strokeLine([p, iso(x + 1 - half, y - half, z - half)], 'ink', { stroke: 'hairline' }))
        if (y + 1 < n) marks.push(strokeLine([p, iso(x - half, y + 1 - half, z - half)], 'ink', { stroke: 'hairline' }))
        if (z + 1 < n) marks.push(strokeLine([p, iso(x - half, y - half, z + 1 - half)], z === 0 ? 'accent' : 'ink', { stroke: 'hairline' }))
        marks.push(dotMark(p, 2.8, x === 0 && y === 0 ? 'accent' : 'ink', 'deep'))
      }
    }
  }
  return marks
}

// 15. Dragonfly Exascale Optical Interconnect Topology
function dragonflyTopology(groups: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  const gCenters: Point[] = Array.from({ length: groups }, (_, g) => {
    const a = -PI / 2 + (tau * g) / groups
    return [cx + 76 * cos(a), cy + 72 * sin(a)]
  })
  // Global all-to-all optical channels between router groups
  for (let i = 0; i < groups; i++) {
    for (let j = i + 1; j < groups; j++) {
      marks.push(strokeLine([gCenters[i], gCenters[j]], i === 0 ? 'accent' : 'guide', { stroke: 'hairline' }))
    }
  }
  // Local dense router clusters inside each group
  for (let g = 0; g < groups; g++) {
    const [gx, gy] = gCenters[g]
    marks.push({ kind: 'circle', center: [gx, gy], radius: 22, role: 'ink', paint: 'fill', tone: 'wash' }, { kind: 'circle', center: [gx, gy], radius: 22, role: g === 0 ? 'accent' : 'ink', stroke: 'fine' })
    for (let r = 0; r < 4; r++) {
      const a = (tau * r) / 4 + 0.4
      marks.push(dotMark([gx + 11 * cos(a), gy + 11 * sin(a)], 2.2, g === 0 ? 'accent' : 'ink', 'deep'))
    }
  }
  return marks
}

// 16. 2.5D Silicon Interposer Chiplet & HBM Package
function chipletInterposer(hbmStacks: number): Mark[] {
  const marks: Mark[] = []
  // Organic package substrate + silicon interposer
  const sub: Point[] = [[26, 26], [294, 26], [294, 214], [26, 214]]
  const inter: Point[] = [[44, 42], [276, 42], [276, 198], [44, 198]]
  marks.push(polyFill(sub, 'ink', 'mist'), strokeLine(sub, 'ink', { closed: true, stroke: 'hairline' }))
  marks.push(polyFill(inter, 'ink', 'wash'), strokeLine(inter, 'ink', { closed: true, stroke: 'fine' }))
  // Twin central compute chiplets bridged by high-density interconnect
  for (const x0 of [104, 166]) {
    const die: Point[] = [[x0, 64], [x0 + 50, 64], [x0 + 50, 176], [x0, 176]]
    marks.push(polyFill(die, 'accent', 'shade'), strokeLine(die, 'ink', { closed: true }))
  }
  marks.push(strokeLine([[154, 84], [166, 84]], 'accent'), strokeLine([[154, 120], [166, 120]], 'accent'), strokeLine([[154, 156], [166, 156]], 'accent'))
  // Flanking HBM memory stacks on left and right edges
  for (const x0 of [56, 230]) {
    for (let i = 0; i < hbmStacks; i++) {
      const h = 112 / hbmStacks - 4
      const y0 = 64 + (i * 112) / hbmStacks
      const stack: Point[] = [[x0, y0], [x0 + 34, y0], [x0 + 34, y0 + h], [x0, y0 + h]]
      marks.push(polyFill(stack, 'ink', 'wash'), strokeLine(stack, 'ink', { closed: true, stroke: 'fine' }))
    }
  }
  return marks
}

// 17. Extreme-UV (EUV) Multi-Mirror Lithography Optics
function euvLithography(mirrors: number): Mark[] {
  const marks: Mark[] = []
  // Reflective Mo/Si multilayer mirror bounce path from tin plasma source -> reticle -> wafer
  const bouncePts: Point[] = [[42, 184], [94, 52], [176, 158], [218, 42], [268, 196]]
  const used = bouncePts.slice(0, min(bouncePts.length, mirrors + 1))
  for (let i = 0; i + 1 < used.length; i++) {
    marks.push(strokeLine([used[i], used[i + 1]], 'accent', { stroke: i === used.length - 2 ? undefined : 'fine' }))
    // Curved Bragg mirror surface at each bounce vertex
    if (i > 0) {
      const p = used[i]
      marks.push(
        strokeLine([[p[0] - 18, p[1] - 4], [p[0] + 18, p[1] + 4]], 'ink', { emphasis: true }),
        dotMark(p, 3, 'accent', 'deep'),
      )
    }
  }
  // Tin droplet plasma EUV source (left) & silicon wafer stage (bottom right)
  marks.push(
    { kind: 'circle', center: bouncePts[0], radius: 10, role: 'accent', paint: 'fill', tone: 'wash' },
    dotMark(bouncePts[0], 4, 'accent', 'deep'),
    polyFill([[232, 196], [296, 196], [296, 210], [232, 210]], 'ink', 'shade'),
    strokeLine([[232, 196], [296, 196], [296, 210], [232, 210]], 'ink', { closed: true }),
  )
  return marks
}

// 18. 300mm Silicon Wafer Reticle Die Map
function waferReticleMap(grid: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  const R = 94
  marks.push({ kind: 'circle', center: [cx, cy], radius: R, role: 'ink', paint: 'fill', tone: 'mist' }, { kind: 'circle', center: [cx, cy], radius: R, role: 'ink' })
  const step = (R * 1.85) / grid
  for (let r = -grid; r <= grid; r++) {
    for (let c = -grid; c <= grid; c++) {
      const x0 = cx + c * step
      const y0 = cy + r * step
      const x1 = x0 + step - 2
      const y1 = y0 + step - 2
      if (Math.hypot(x0 - cx, y0 - cy) < R - 4 && Math.hypot(x1 - cx, y1 - cy) < R - 4 && Math.hypot(x0 - cx, y1 - cy) < R - 4 && Math.hypot(x1 - cx, y0 - cy) < R - 4) {
        const defect = ((r * 7 + c * 11 + 100) % 13) === 0
        const die: Point[] = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]
        marks.push(polyFill(die, defect ? 'accent' : 'ink', defect ? 'deep' : 'wash'), strokeLine(die, 'ink', { closed: true, stroke: 'hairline' }))
      }
    }
  }
  return marks
}

// 19. All-Optical Diffractive Neural Phase-Mask Stack
function opticalDiffractiveNet(layers: number): Mark[] {
  const marks: Mark[] = []
  for (let l = 0; l < layers; l++) {
    const x = 58 + (204 * l) / max(1, layers - 1)
    const slab: Point[] = [[x - 8, 36], [x + 8, 48], [x + 8, 204], [x - 8, 192]]
    marks.push(polyFill(slab, l === 0 || l === layers - 1 ? 'accent' : 'ink', 'wash'), strokeLine(slab, 'ink', { closed: true, stroke: 'fine' }))
    if (l + 1 < layers) {
      const nx = 58 + (204 * (l + 1)) / max(1, layers - 1)
      for (let k = 0; k < 5; k++) {
        const y0 = 64 + k * 28
        const y1 = 64 + ((k * 2 + 1) % 5) * 28
        marks.push(strokeLine([[x + 8, y0], [nx - 8, y1]], k === 2 ? 'accent' : 'guide', { stroke: 'hairline' }))
      }
    }
  }
  return marks
}

// 20. Reed-Solomon Erasure Parity Stripe Matrix
function reedSolomonParity(stripes: number): Mark[] {
  const marks: Mark[] = []
  const ox = 42
  const oy = 38
  const dx = 236 / stripes
  const dy = 164 / 5
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < stripes; c++) {
      const isParity = c >= stripes - 2
      const lost = r === 2 && c === 1
      const box: Point[] = [[ox + c * dx + 3, oy + r * dy + 3], [ox + (c + 1) * dx - 3, oy + r * dy + 3], [ox + (c + 1) * dx - 3, oy + (r + 1) * dy - 3], [ox + c * dx + 3, oy + (r + 1) * dy - 3]]
      marks.push(
        polyFill(box, isParity ? 'accent' : 'ink', lost ? 'mist' : isParity ? 'shade' : 'wash'),
        strokeLine(box, lost || isParity ? 'accent' : 'ink', { closed: true, stroke: 'fine', dash: lost ? 'dashed' : undefined }),
      )
    }
  }
  return marks
}

// 21. Bloom Filter Multi-Hash Bit Array
function bloomFilterArray(bits: number): Mark[] {
  const marks: Mark[] = []
  const keys: Point[] = [[84, 48], [160, 48], [236, 48]]
  const ox = 28
  const w = 264 / bits
  const setBits = new Set<number>()
  for (let k = 0; k < keys.length; k++) {
    marks.push(dotMark(keys[k], 5, k === 1 ? 'accent' : 'ink', 'deep'))
    for (const h of [(k * 3 + 1) % bits, (k * 5 + 4) % bits, (k * 7 + 2) % bits]) {
      setBits.add(h)
      const bx = ox + (h + 0.5) * w
      marks.push(cubicSpline([keys[k], [(keys[k][0] + bx) / 2, 118], [bx, 168]], k === 1 ? 'accent' : 'ink', { stroke: 'hairline' }))
    }
  }
  for (let b = 0; b < bits; b++) {
    const active = setBits.has(b)
    const box: Point[] = [[ox + b * w + 1.5, 168], [ox + (b + 1) * w - 1.5, 168], [ox + (b + 1) * w - 1.5, 204], [ox + b * w + 1.5, 204]]
    marks.push(polyFill(box, active ? 'accent' : 'ink', active ? 'shade' : 'mist'), strokeLine(box, 'ink', { closed: true, stroke: 'hairline' }))
  }
  return marks
}

// 22. K-D Tree Spatial Hyperplane Partition
function kdTreePartition(depth: number): Mark[] {
  const marks: Mark[] = []
  marks.push(strokeLine([[32, 24], [288, 24], [288, 216], [32, 216]], 'ink', { closed: true }))
  const split = (x0: number, y0: number, x1: number, y1: number, d: number, seed: number) => {
    if (d <= 0) return
    const f = 0.36 + ((seed * 37) % 29) * 0.01
    if (d % 2 === 0) {
      const mx = x0 + (x1 - x0) * f
      marks.push(strokeLine([[mx, y0], [mx, y1]], d === depth ? 'accent' : 'ink', { stroke: d >= depth - 1 ? 'fine' : 'hairline' }), dotMark([mx, (y0 + y1) / 2], 2.5, 'ink', 'deep'))
      split(x0, y0, mx, y1, d - 1, seed * 3 + 1)
      split(mx, y0, x1, y1, d - 1, seed * 5 + 2)
    } else {
      const my = y0 + (y1 - y0) * f
      marks.push(strokeLine([[x0, my], [x1, my]], d === depth ? 'accent' : 'ink', { stroke: d >= depth - 1 ? 'fine' : 'hairline' }), dotMark([(x0 + x1) / 2, my], 2.5, 'ink', 'deep'))
      split(x0, y0, x1, my, d - 1, seed * 7 + 3)
      split(x0, my, x1, y1, d - 1, seed * 11 + 5)
    }
  }
  split(32, 24, 288, 216, depth, 1)
  // Nearest-neighbor query hypersphere
  marks.push({ kind: 'circle', center: [192, 108], radius: 36, role: 'accent', stroke: 'fine', dash: 'dashed' }, dotMark([192, 108], 3.5, 'accent', 'deep'))
  return marks
}

// 23. Adaptive Quadtree Spatial Mesh around Curve
function quadtreeMesh(maxDepth: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  const targetR = 64
  const subdivide = (x: number, y: number, w: number, h: number, d: number) => {
    const mx = x + w / 2
    const my = y + h / 2
    const dist = abs(Math.hypot(mx - cx, my - cy) - targetR)
    if (d < maxDepth && dist < Math.hypot(w, h) * 0.62) {
      subdivide(x, y, w / 2, h / 2, d + 1)
      subdivide(mx, y, w / 2, h / 2, d + 1)
      subdivide(x, my, w / 2, h / 2, d + 1)
      subdivide(mx, my, w / 2, h / 2, d + 1)
    } else {
      const box: Point[] = [[x, y], [x + w, y], [x + w, y + h], [x, y + h]]
      if (d === maxDepth) marks.push(polyFill(box, 'accent', 'wash'))
      marks.push(strokeLine(box, d === maxDepth ? 'accent' : 'ink', { closed: true, stroke: 'hairline' }))
    }
  }
  subdivide(64, 24, 192, 192, 0)
  return marks
}

// 24. Max-Flow Min-Cut Residual Network
function maxFlowMinCut(layers: number): Mark[] {
  const marks: Mark[] = []
  const s: Point = [36, 120]
  const t: Point = [284, 120]
  const cols: Point[][] = [[s]]
  for (let c = 0; c < layers; c++) {
    const x = 96 + (128 * c) / max(1, layers - 1)
    cols.push([[x, 54], [x, 120], [x, 186]])
  }
  cols.push([t])
  for (let c = 0; c + 1 < cols.length; c++) {
    for (const a of cols[c]) {
      for (const b of cols[c + 1]) {
        if (abs(a[1] - b[1]) <= 72) marks.push(strokeLine([a, b], c === 1 ? 'accent' : 'ink', { stroke: c === 1 ? 'fine' : 'hairline' }))
      }
    }
  }
  for (const col of cols) for (const p of col) marks.push(dotMark(p, p === s || p === t ? 5.5 : 3.8, p === s || p === t ? 'accent' : 'ink', 'deep'))
  // Highlighted min-cut separator spline
  marks.push(cubicSpline([[162, 22], [148, 92], [172, 152], [156, 218]], 'accent', { dash: 'dashed' }))
  return marks
}

// 25. Turing-Complete Rule 110 Cellular Automaton Evolution
function rule110Automaton(rows: number): Mark[] {
  const marks: Mark[] = []
  const cols = rows + 6
  let state = Array.from({ length: cols }, (_, i) => (i === cols - 2 || i === Math.floor(cols / 2) ? 1 : 0))
  const rule = 110
  const ox = 36
  const oy = 24
  const dx = 248 / cols
  const dy = 192 / rows
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (state[c]) {
        const box: Point[] = [[ox + c * dx + 0.6, oy + r * dy + 0.6], [ox + (c + 1) * dx - 0.6, oy + r * dy + 0.6], [ox + (c + 1) * dx - 0.6, oy + (r + 1) * dy - 0.6], [ox + c * dx + 0.6, oy + (r + 1) * dy - 0.6]]
        marks.push(polyFill(box, c % 5 === 0 ? 'accent' : 'ink', c % 5 === 0 ? 'deep' : 'shade'))
      }
    }
    state = state.map((_, c): 0 | 1 => {
      const pat = ((state[(c - 1 + cols) % cols] << 2) | (state[c] << 1) | state[(c + 1) % cols])
      return ((rule >> pat) & 1) as 0 | 1
    })
  }
  return marks
}

export const SCIFI_COMPUTE_STUDIES: readonly Study[] = [
  computeStudy('systolic-matrix-array', 'TPU systolic matrix array', 'Electronics', ['machine-learning', 'silicon'], ['systolic array', 'TPU MAC grid', 'matrix wavefront'], 'A 2D systolic grid of multiply-accumulate processing elements streaming matrix activations and weights across diagonals.', 'N×N orthogonal MAC cells highlighting an active anti-diagonal compute wavefront.', ['Array size', 3, 5, 7], systolicArray),
  computeStudy('mixture-of-experts-router', 'Mixture-of-Experts router', 'Algorithms', ['machine-learning', 'routing'], ['MoE gating', 'sparse transformer experts', 'top-k router'], 'A sparse token-gating router dispatching input embeddings to only the top-k active expert subnetworks.', 'Input token layer feeding a central gating diamond connected sparsely to N expert blocks.', ['Expert blocks', 4, 6, 8], moeRouter),
  computeStudy('diffusion-denoise-flow', 'Diffusion denoising flow', 'Algorithms', ['machine-learning', 'fields'], ['flow matching', 'score ODE', 'diffusion trajectories'], 'Continuous-time ODE trajectories transporting Gaussian noise samples smoothly onto a sharp bimodal data manifold.', 'Eased multi-stream denoising curves converging from noise onto two target distribution modes.', ['Flow streams', 8, 14, 20], diffusionFlow, 'math-derived'),
  computeStudy('graph-neural-message-pass', 'GNN multi-hop message pass', 'Algorithms', ['machine-learning', 'graphs'], ['graph neural network', 'k-hop aggregation', 'message passing'], 'Concentric k-hop neighborhood rings aggregating relational messages inward onto a target graph node.', 'Concentric polar neighborhood rings connected inward to a central target vertex.', ['Aggregation hops', 2, 3, 4], gnnMessagePassing),
  computeStudy('hnsw-vector-layers', 'HNSW vector search layers', 'Algorithms', ['search', 'graphs'], ['hierarchical navigable small world', 'ANN vector index', 'skip graph'], 'Multi-layer navigable small-world planes descending greedily from sparse long-range skips to dense nearest neighbors.', 'Stacked perspective graph planes linked by a highlighted coarse-to-fine descent path.', ['Index layers', 3, 4, 5], hnswVectorLayers),
  computeStudy('merkle-patricia-trie', 'Merkle inclusion proof tree', 'Algorithms', ['cryptography', 'trees'], ['Merkle hash tree', 'cryptographic inclusion proof', 'binary hash root'], 'A binary cryptographic hash tree highlighting the logarithmic sibling path required to verify leaf membership.', 'Balanced binary tree of depth d with accented root and sibling proof edges.', ['Tree depth', 3, 4, 5], merkleTree),
  computeStudy('lattice-cryptography-grid', 'Post-quantum LWE lattice', 'Algorithms', ['cryptography', 'geometry'], ['lattice cryptography', 'learning with errors', 'closest vector problem'], 'A skewed integer lattice illustrating basis vectors and the noisy closest-vector decoding radius behind post-quantum security.', '2D lattice generated by integer combinations of basis vectors b₁, b₂ with a dashed error ball.', ['Lattice span', 2, 3, 4], latticeCryptoGrid, 'math-derived'),
  computeStudy('elliptic-curve-group-law', 'Elliptic-curve group addition', 'Algorithms', ['cryptography', 'curves'], ['ECC secp256k1', 'chord and tangent', 'elliptic curve'], 'Geometric chord-and-reflection group law P + Q = R on a Weierstrass cubic elliptic curve.', 'Exact curve y² = x³ − 2x + 1.15 with secant chord through P, Q and vertical reflection to R.', ['Point P shift', 0, 3, 6], ellipticCurveLaw, 'math-derived'),
  computeStudy('raft-log-replication', 'Raft consensus log replication', 'Distributed systems', ['consensus', 'fault-tolerance'], ['Raft log', 'commit index frontier', 'replicated state machine'], 'Leader and follower replicated log arrays advancing behind a quorum-verified commit index frontier.', 'Five horizontal replica log rows bisected by a vertical dashed commit-index boundary.', ['Log entries', 5, 7, 10], raftLogReplication),
  computeStudy('gossip-epidemic-wave', 'Gossip epidemic broadcast', 'Distributed systems', ['networking', 'graphs'], ['rumor mongering', 'epidemic protocol', 'gossip mesh'], 'Logarithmic peer-to-peer state convergence spreading outward from a seed node across a decentralized mesh.', 'Phyllotaxis peer mesh overlaid with an expanding circular rumor wavefront.', ['Gossip rounds', 1, 3, 4], gossipEpidemicWave),
  computeStudy('consistent-hash-vnodes', 'Consistent hash virtual ring', 'Distributed systems', ['networking', 'hashing'], ['Dynamo hash ring', 'virtual nodes', 'clockwise replication'], 'Keyspace ring distributing virtual nodes uniformly around a circle with clockwise preference-list replication.', 'Circular hash space with distributed virtual-node markers and a highlighted replication arc.', ['Virtual nodes', 8, 16, 24], consistentHashVnodes),
  computeStudy('crdt-causal-dag', 'CRDT causal merge DAG', 'Distributed systems', ['consensus', 'graphs'], ['conflict-free replicated data', 'causal history DAG', 'concurrent merge'], 'Concurrent divergent replica edits reconciling deterministically into a unified merge state without coordination locks.', 'Multi-branch directed acyclic graph joining concurrent replica chains with cross-causal sync edges.', ['Replica branches', 2, 3, 5], crdtCausalDag),
  computeStudy('chord-dht-fingers', 'Chord DHT finger chords', 'Distributed systems', ['networking', 'graphs'], ['distributed hash table', 'Chord ring', 'logarithmic routing'], 'Exponential 2ᵏ finger-table shortcuts enabling O(log N) key lookup across a peer-to-peer ring.', 'Circular N-node identifier ring with curved power-of-two finger shortcuts from node 0.', ['Ring nodes', 8, 16, 32], chordDhtFingers, 'math-derived'),
  computeStudy('torus-3d-interconnect', '3D torus HPC interconnect', 'Distributed systems', ['networking', 'spatial-projection'], ['supercomputer torus', '3D mesh fabric', 'HPC interconnect'], 'An isometric 3D supercomputer node lattice linking nearest neighbors across X, Y and Z fabric dimensions.', 'Isometric N×N×N cubic mesh projection representing a multidimensional HPC torus.', ['Grid edge N', 2, 3, 4], torusInterconnect),
  computeStudy('dragonfly-hpc-topology', 'Dragonfly optical topology', 'Distributed systems', ['networking', 'photonics'], ['exascale dragonfly', 'all-to-all optical groups', 'HPC fabric'], 'Dense local electrical router groups interconnected by all-to-all global optical channels for minimal diameter.', 'Circular arrangement of local router clusters linked by complete inter-group optical edges.', ['Router groups', 4, 6, 8], dragonflyTopology),
  computeStudy('chiplet-interposer-package', '2.5D chiplet & HBM package', 'Electronics', ['silicon', 'hardware'], ['CoWoS interposer', 'HBM memory stacks', 'multi-chiplet GPU'], 'Twin compute chiplets coupled across a silicon interposer to flanking high-bandwidth memory stacks.', 'Nested package substrate, silicon interposer, dual central compute dies and N flanking HBM stacks.', ['HBM stacks/side', 2, 3, 4], chipletInterposer, 'illustrative'),
  computeStudy('euv-lithography-optics', 'EUV lithography Bragg path', 'Electronics', ['silicon', 'optics'], ['extreme UV scanner', 'ASML mirrors', 'Bragg lithography'], 'Reflective multilayer Bragg mirrors bouncing 13.5 nm extreme-ultraviolet light from a tin plasma onto a silicon wafer.', 'Multi-bounce reflective optical ray path terminating on a wafer stage.', ['Mirror bounces', 2, 4, 4], euvLithography, 'illustrative'),
  computeStudy('wafer-scale-reticle-map', '300 mm silicon wafer map', 'Electronics', ['silicon', 'hardware'], ['wafer die grid', 'semiconductor yield map', 'reticle array'], 'Circular 300 mm silicon wafer tiled with reticle dies and flagged sparse yield defect sites.', 'Circle-clipped rectangular die grid with deterministic sparse defect markers.', ['Die density', 6, 10, 14], waferReticleMap, 'math-derived'),
  computeStudy('optical-neural-diffractive', 'Optical diffractive neural net', 'Electronics', ['photonics', 'machine-learning'], ['diffractive phase mask', 'all-optical inference', 'photonic neural network'], 'Stacked passive phase-modulating glass wafers performing neural inference at the speed of light via wave diffraction.', 'Parallel tilted phase-mask planes connected by crisscrossing optical diffraction rays.', ['Phase layers', 3, 4, 6], opticalDiffractiveNet),
  computeStudy('reed-solomon-parity-blocks', 'Reed–Solomon erasure stripes', 'Distributed systems', ['storage', 'fault-tolerance'], ['erasure coding', 'RAID parity blocks', 'Reed Solomon matrix'], 'Striped data and Reed–Solomon parity blocks capable of reconstructing missing shards from any surviving subset.', 'Grid of data shards, accented parity columns and a dashed recoverable missing shard.', ['Stripe width', 4, 6, 8], reedSolomonParity),
  computeStudy('bloom-filter-bit-array', 'Bloom filter hash array', 'Algorithms', ['data-structures', 'hashing'], ['probabilistic set', 'k-hash bitset', 'Bloom filter'], 'Multiple independent hash functions mapping keys into overlapping positions of a compact space-efficient bit array.', 'Input keys projecting k curved hash wires onto highlighted bits of an N-cell array.', ['Bit cells', 10, 14, 20], bloomFilterArray),
  computeStudy('kd-tree-spatial-partition', 'K-D tree spatial partition', 'Algorithms', ['data-structures', 'geometry'], ['k-dimensional tree', 'nearest neighbor search', 'hyperplane split'], 'Alternating vertical and horizontal hyperplane cuts indexing 2D points for fast nearest-neighbor radius queries.', 'Recursive axis-aligned space partitioning overlaid with a dashed query circle.', ['Split depth', 3, 4, 6], kdTreePartition, 'math-derived'),
  computeStudy('quadtree-adaptive-mesh', 'Adaptive quadtree mesh', 'Algorithms', ['data-structures', 'geometry'], ['quadtree refinement', 'adaptive spatial mesh', 'octree slice'], 'Hierarchical 2D quadtree subdividing cells finely along a circular interface while keeping distant regions coarse.', 'Recursive distance-driven 2×2 spatial subdivision concentrated on a circular boundary.', ['Refinement depth', 3, 4, 5], quadtreeMesh, 'math-derived'),
  computeStudy('min-cut-max-flow-network', 'Max-flow min-cut network', 'Algorithms', ['graphs', 'optimization'], ['Ford-Fulkerson', 'bottleneck cut', 'flow network'], 'A directed capacity network illustrating the duality between maximum source-to-sink flow and its minimum bottleneck cut.', 'Layered s–t flow graph bisected by a dashed minimum-cut curve.', ['Internal layers', 2, 3, 4], maxFlowMinCut),
  computeStudy('cellular-automaton-rule110', 'Rule 110 Turing automaton', 'Algorithms', ['emergence', 'simulation'], ['elementary cellular automaton', 'Rule 110 gliders', '1D Turing complete'], 'Space-time evolution of Wolfram’s Rule 110 elementary cellular automaton generating interacting triangular structures.', 'Exact binary 1D neighborhood rule 110 iterated row-by-row from top to bottom.', ['Time steps', 12, 18, 26], rule110Automaton, 'math-derived'),
]
