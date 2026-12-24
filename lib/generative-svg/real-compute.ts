import type { Mark, Point, Study } from './definition'
import { cubicSpline, dotMark, polyFill, strokeLine, type Vec3 } from './engraving'
import { box3D, cylinder3D, renderScene3D, sweptTube3D, type Face3D, type Wire3D } from './realism'

const { PI, cos, sin, max } = Math
const tau = 2 * PI

function realComputeStudy(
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
    tags: ['scifi', 'computing', 'realistic', ...tags],
    aliases,
    parameters: [{ key: 'detail', label, min: minV, max: maxV, step: 1, initial }],
    model: ({ detail }) => ({ marks: draw(detail) }),
  }
}

// 1. 3D Stacked HBM4 Memory Die & Through-Silicon Vias (TSV)
function hbm4TsvStack(dies: number): Mark[] {
  const faces: Face3D[] = []
  for (let d = 0; d < dies; d++) {
    const y = -40 + (80 * d) / max(1, dies - 1)
    faces.push(...box3D([0, y, 0], [64, 5, 52], { role: d === 0 ? 'accent' : 'ink', topRole: d === 0 ? 'accent' : 'ink' }))
  }
  const wires: Wire3D[] = []
  for (let ix = -1; ix <= 1; ix++) {
    for (let iz = -1; iz <= 1; iz++) {
      wires.push({ pts: [[ix * 20, -44, iz * 16], [ix * 20, 44, iz * 16]], role: 'accent', stroke: 'fine' })
    }
  }
  return renderScene3D({ faces, wires }, { yaw: 0.6, pitch: 0.34 })
}

// 2. Gate-All-Around (GAAFET) Nanosheet Transistor
function gaafetNanosheet(sheets: number): Mark[] {
  const faces: Face3D[] = [
    // Source & Drain epitaxial pillars
    ...box3D([-44, 0, 0], [22, 46, 34], { role: 'ink', topRole: 'ink' }),
    ...box3D([44, 0, 0], [22, 46, 34], { role: 'ink', topRole: 'ink' }),
    // Wrap-around high-k metal gate sleeve
    ...box3D([0, 0, 0], [24, 56, 44], { role: 'accent', topRole: 'accent' }),
  ]
  for (let i = 0; i < sheets; i++) {
    const y = -16 + (32 * i) / max(1, sheets - 1)
    faces.push(...box3D([0, y, 0], [72, 4.5, 22], { role: 'ink' }))
  }
  return renderScene3D({ faces }, { yaw: 0.56, pitch: 0.32 })
}

// 3. FinFET Tri-Gate Silicon Channel Array
function finfetTriGate(fins: number): Mark[] {
  const faces: Face3D[] = [
    ...box3D([0, -24, 0], [96, 10, 74], { role: 'ink' }),
    ...box3D([0, 4, 0], [24, 42, 74], { role: 'accent', topRole: 'accent' }),
  ]
  for (let i = 0; i < fins; i++) {
    const z = -26 + (52 * i) / max(1, fins - 1)
    faces.push(...box3D([0, -4, z], [86, 28, 5.5], { role: 'ink', topRole: 'ink' }))
  }
  return renderScene3D({ faces }, { yaw: 0.58, pitch: 0.36 })
}

// 4. Silicon-Photonics Mach–Zehnder Optical Modulator
function machZehnderModulator(phases: number): Mark[] {
  const marks: Mark[] = []
  // Input Y-splitter -> upper & lower phase-shifter arms -> output Y-combiner
  marks.push(
    cubicSpline([[24, 120], [64, 120], [96, 76], [224, 76], [256, 120], [296, 120]], 'accent', { emphasis: true }),
    cubicSpline([[64, 120], [96, 164], [224, 164], [256, 120]], 'ink', { emphasis: true }),
  )
  // Segmented traveling-wave RF electrodes flanking the optical arms
  const dx = 112 / phases
  for (let i = 0; i < phases; i++) {
    const x = 104 + i * dx
    const pad: Point[] = [[x, 42], [x + dx - 5, 42], [x + dx - 5, 62], [x, 62]]
    const padB: Point[] = [[x, 178], [x + dx - 5, 178], [x + dx - 5, 198], [x, 198]]
    marks.push(
      polyFill(pad, 'accent', 'wash'), strokeLine(pad, 'accent', { closed: true, stroke: 'hairline' }),
      polyFill(padB, 'ink', 'wash'), strokeLine(padB, 'ink', { closed: true, stroke: 'hairline' }),
    )
  }
  return marks
}

// 5. Silicon Microring WDM Optical Multiplexer Bank
function microringWdmMux(rings: number): Mark[] {
  const marks: Mark[] = []
  marks.push(
    strokeLine([[22, 72], [298, 72]], 'ink', { emphasis: true }),
    strokeLine([[22, 168], [298, 168]], 'accent', { emphasis: true }),
  )
  for (let i = 0; i < rings; i++) {
    const x = 58 + (204 * i) / max(1, rings - 1)
    const r = 18 + (i % 3) * 2.5
    marks.push(
      { kind: 'circle', center: [x, 120], radius: r, role: 'accent', paint: 'fill', tone: 'mist' },
      { kind: 'circle', center: [x, 120], radius: r, role: i % 2 === 0 ? 'accent' : 'ink', stroke: 'fine' },
      dotMark([x, 120], 3.5, 'accent', 'deep'),
    )
  }
  return marks
}

// 6. Wafer-Scale Stitched Reticle Super-Die Fabric
function waferScaleReticleFabric(grid: number): Mark[] {
  const faces: Face3D[] = []
  const step = 92 / grid
  const half = (grid - 1) * step * 0.5
  for (let r = 0; r < grid; r++) {
    for (let c = 0; c < grid; c++) {
      const x = c * step - half
      const z = r * step - half
      faces.push(...box3D([x, 0, z], [step * 0.8, 7, step * 0.8], { role: (r + c) % 2 === 0 ? 'ink' : 'accent', topRole: (r + c) % 2 === 0 ? 'ink' : 'accent' }))
    }
  }
  return renderScene3D({ faces }, { yaw: 0.54, pitch: 0.48 })
}

// 7. Transformer Causal Multi-Head Self-Attention Matrix
function causalAttentionMatrix(tokens: number): Mark[] {
  const marks: Mark[] = []
  const ox = 56
  const oy = 24
  const cell = 192 / tokens
  for (let r = 0; r < tokens; r++) {
    for (let c = 0; c <= r; c++) {
      const x = ox + c * cell
      const y = oy + r * cell
      const w = r === c || c === 0 ? 'deep' : (r + c) % 3 === 0 ? 'shade' : 'wash'
      const box: Point[] = [[x + 1, y + 1], [x + cell - 1, y + 1], [x + cell - 1, y + cell - 1], [x + 1, y + cell - 1]]
      marks.push(polyFill(box, r === c ? 'accent' : 'ink', w), strokeLine(box, 'ink', { closed: true, stroke: 'hairline' }))
    }
  }
  return marks
}

// 8. FlashAttention Tiled SRAM–HBM Streaming Pipeline
function flashAttentionTiles(tiles: number): Mark[] {
  const marks: Mark[] = []
  // HBM slow strip left -> tiled SRAM fast compute block center -> output O right
  marks.push(
    polyFill([[26, 36], [76, 36], [76, 204], [26, 204]], 'ink', 'wash'),
    strokeLine([[26, 36], [76, 36], [76, 204], [26, 204]], 'ink', { closed: true }),
    polyFill([[122, 62], [198, 62], [198, 178], [122, 178]], 'accent', 'wash'),
    strokeLine([[122, 62], [198, 62], [198, 178], [122, 178]], 'accent', { closed: true, emphasis: true }),
    polyFill([[244, 36], [294, 36], [294, 204], [244, 204]], 'ink', 'mist'),
    strokeLine([[244, 36], [294, 36], [294, 204], [244, 204]], 'ink', { closed: true }),
  )
  for (let i = 0; i < tiles; i++) {
    const y = 48 + (144 * i) / max(1, tiles - 1)
    marks.push(
      strokeLine([[34, y], [68, y]], 'ink', { stroke: 'fine' }),
      cubicSpline([[76, y], [100, (y + 120) * 0.5], [122, 78 + (84 * i) / max(1, tiles - 1)]], i === 1 ? 'accent' : 'ink', { stroke: 'hairline' }),
      cubicSpline([[198, 78 + (84 * i) / max(1, tiles - 1)], [222, (y + 120) * 0.5], [244, y]], i === 1 ? 'accent' : 'ink', { stroke: 'hairline' }),
    )
  }
  return marks
}

// 9. Speculative Decoding Draft-and-Verify Token Tree
function speculativeDecodeTree(depth: number): Mark[] {
  const marks: Mark[] = []
  const drawNode = (x: number, y: number, d: number, span: number, accepted: boolean) => {
    marks.push(
      { kind: 'circle', center: [x, y], radius: 7, role: accepted ? 'accent' : 'ink', paint: 'fill', tone: accepted ? 'shade' : 'mist' },
      { kind: 'circle', center: [x, y], radius: 7, role: accepted ? 'accent' : 'ink', stroke: 'fine' },
    )
    if (d >= depth) return
    const nx = x + 230 / depth
    const topAcc = accepted && d % 2 === 0
    const botAcc = accepted && d % 2 === 1
    marks.push(
      strokeLine([[x + 7, y], [nx - 7, y - span]], topAcc ? 'accent' : 'ink', { stroke: topAcc ? 'fine' : 'hairline' }),
      strokeLine([[x + 7, y], [nx - 7, y + span]], botAcc ? 'accent' : 'ink', { stroke: botAcc ? 'fine' : 'hairline' }),
    )
    drawNode(nx, y - span, d + 1, span * 0.52, topAcc)
    drawNode(nx, y + span, d + 1, span * 0.52, botAcc)
  }
  drawNode(38, 120, 0, 52, true)
  return marks
}

// 10. State-Space Model (Mamba) Parallel Selective Scan
function mambaSelectiveScan(steps: number): Mark[] {
  const marks: Mark[] = []
  const xs = Array.from({ length: steps }, (_, i) => 36 + (248 * i) / max(1, steps - 1))
  // Bottom input tokens -> middle recurrent hidden states -> top outputs + tree prefix scan arcs
  for (let i = 0; i < steps; i++) {
    const x = xs[i]
    marks.push(
      strokeLine([[x, 198], [x, 124]], 'ink', { stroke: 'hairline' }),
      strokeLine([[x, 116], [x, 42]], 'ink', { stroke: 'hairline' }),
      dotMark([x, 198], 3.4, 'ink', 'deep'),
      dotMark([x, 120], 4.4, 'accent', 'deep'),
      dotMark([x, 42], 3.4, 'ink', 'shade'),
    )
    if (i + 1 < steps) marks.push(strokeLine([[x + 5, 120], [xs[i + 1] - 5, 120]], 'accent', { stroke: 'fine' }))
  }
  for (let stride = 1; stride < steps; stride *= 2) {
    for (let i = 0; i + stride < steps; i += stride * 2) {
      const a = xs[i]
      const b = xs[i + stride]
      marks.push(cubicSpline([[a, 114], [(a + b) * 0.5, max(22, 114 - 14 - stride * 9)], [b, 114]], 'accent', { stroke: 'hairline', dash: 'dashed' }))
    }
  }
  return marks
}

// 11. PagedAttention Non-Contiguous KV-Cache Block Table
function pagedKvCacheTable(pages: number): Mark[] {
  const marks: Mark[] = []
  // Logical sequence blocks on left mapping non-contiguously to physical GPU VRAM blocks on right
  const perm = [3, 0, 5, 2, 7, 1, 6, 4]
  const dy = 180 / pages
  for (let i = 0; i < pages; i++) {
    const yL = 30 + i * dy
    const target = perm[i % perm.length] % pages
    const yR = 30 + target * dy
    const lBox: Point[] = [[30, yL + 2], [96, yL + 2], [96, yL + dy - 2], [30, yL + dy - 2]]
    const rBox: Point[] = [[224, yR + 2], [290, yR + 2], [290, yR + dy - 2], [224, yR + dy - 2]]
    const accent = i === 0 || i === 2
    marks.push(
      polyFill(lBox, accent ? 'accent' : 'ink', accent ? 'shade' : 'wash'), strokeLine(lBox, 'ink', { closed: true, stroke: 'hairline' }),
      polyFill(rBox, accent ? 'accent' : 'ink', accent ? 'wash' : 'mist'), strokeLine(rBox, 'ink', { closed: true, stroke: 'hairline' }),
      cubicSpline([[96, yL + dy * 0.5], [160, yL + dy * 0.5], [160, yR + dy * 0.5], [224, yR + dy * 0.5]], accent ? 'accent' : 'ink', { stroke: accent ? 'fine' : 'hairline' }),
    )
  }
  return marks
}

// 12. All-to-All Distributed MoE GPU Dispatch Fabric
function allToAllMoeFabric(ranks: number): Mark[] {
  const marks: Mark[] = []
  const left = Array.from({ length: ranks }, (_, i): Point => [52, 32 + (176 * i) / max(1, ranks - 1)])
  const right = Array.from({ length: ranks }, (_, i): Point => [268, 32 + (176 * i) / max(1, ranks - 1)])
  for (let i = 0; i < ranks; i++) {
    for (let j = 0; j < ranks; j++) {
      const accent = i === 1 || j === 2
      marks.push(cubicSpline([left[i], [120, left[i][1]], [200, right[j][1]], right[j]], accent ? 'accent' : 'ink', { stroke: 'hairline' }))
    }
    marks.push(dotMark(left[i], 4.5, 'ink', 'deep'), dotMark(right[i], 4.5, 'accent', 'deep'))
  }
  return marks
}

// 13. Zero-Knowledge R1CS Arithmetic Constraint Circuit
function zkR1csCircuit(gates: number): Mark[] {
  const marks: Mark[] = []
  const cols = [44, 122, 200, 276]
  const layers = [gates, max(2, gates - 1), max(2, gates - 2), 1]
  const pts: Point[][] = layers.map((n, li) =>
    Array.from({ length: n }, (_, i): Point => [cols[li], 120 + (i - (n - 1) / 2) * (168 / max(1, n))]),
  )
  for (let l = 0; l < pts.length - 1; l++) {
    for (let i = 0; i < pts[l].length; i++) {
      const target = pts[l + 1][i % pts[l + 1].length]
      const target2 = pts[l + 1][(i + 1) % pts[l + 1].length]
      marks.push(strokeLine([pts[l][i], target], 'ink', { stroke: 'hairline' }))
      if (target2 !== target) marks.push(strokeLine([pts[l][i], target2], 'accent', { stroke: 'hairline', dash: 'dotted' }))
    }
  }
  for (let l = 0; l < pts.length; l++) {
    for (const p of pts[l]) {
      marks.push(
        { kind: 'circle', center: p, radius: 9, role: l === 3 ? 'accent' : 'ink', paint: 'fill', tone: l === 3 ? 'shade' : 'wash' },
        { kind: 'circle', center: p, radius: 9, role: l === 3 ? 'accent' : 'ink', stroke: 'fine' },
      )
    }
  }
  return marks
}

// 14. Fully Homomorphic Encryption (FHE) Bootstrapping Ring
function fheBootstrappingRing(slots: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  marks.push(
    { kind: 'circle', center: [cx, cy], radius: 84, role: 'ink', stroke: 'fine' },
    { kind: 'circle', center: [cx, cy], radius: 52, role: 'accent', stroke: 'fine', dash: 'dashed' },
  )
  for (let i = 0; i < slots; i++) {
    const a = (tau * i) / slots
    const pOut: Point = [cx + 84 * cos(a), cy + 84 * sin(a)]
    const pIn: Point = [cx + 52 * cos(a + 0.3), cy + 52 * sin(a + 0.3)]
    marks.push(
      cubicSpline([pOut, [cx + 68 * cos(a + 0.15), cy + 68 * sin(a + 0.15)], pIn], i % 2 === 0 ? 'accent' : 'ink', { stroke: 'hairline' }),
      dotMark(pOut, 3.2, 'ink', 'deep'),
      dotMark(pIn, 2.8, 'accent', 'deep'),
    )
  }
  marks.push({ kind: 'circle', center: [cx, cy], radius: 18, role: 'accent', paint: 'fill', tone: 'wash' }, dotMark([cx, cy], 5, 'accent', 'deep'))
  return marks
}

// 15. HotStuff Three-Phase Byzantine Consensus Pipeline
function hotstuffBftPipeline(replicas: number): Mark[] {
  const marks: Mark[] = []
  const leaderY = 48
  const phases = [54, 126, 198, 266]
  for (let p = 0; p < phases.length; p++) {
    marks.push(dotMark([phases[p], leaderY], 5.5, 'accent', 'deep'))
    if (p + 1 < phases.length) marks.push(strokeLine([[phases[p] + 6, leaderY], [phases[p + 1] - 6, leaderY]], 'accent', { emphasis: true }))
  }
  for (let r = 0; r < replicas; r++) {
    const y = 92 + (116 * r) / max(1, replicas - 1)
    marks.push(strokeLine([[34, y], [286, y]], 'guide', { stroke: 'hairline' }))
    for (let p = 0; p < 3; p++) {
      const x0 = phases[p]
      const x1 = phases[p + 1]
      marks.push(
        strokeLine([[x0, leaderY + 5], [(x0 + x1) * 0.5, y]], 'ink', { stroke: 'hairline' }),
        strokeLine([[(x0 + x1) * 0.5, y], [x1, leaderY + 5]], 'accent', { stroke: 'hairline' }),
        dotMark([(x0 + x1) * 0.5, y], 2.5, 'ink', 'deep'),
      )
    }
  }
  return marks
}

// 16. NVMe PCIe Non-Blocking Crossbar Switch Fabric
function nvmeCrossbarFabric(ports: number): Mark[] {
  const marks: Mark[] = []
  const ox = 56
  const oy = 32
  const w = 208
  const h = 176
  for (let i = 0; i < ports; i++) {
    const x = ox + (w * i) / max(1, ports - 1)
    const y = oy + (h * i) / max(1, ports - 1)
    marks.push(strokeLine([[x, oy], [x, oy + h]], 'ink', { stroke: 'hairline' }), strokeLine([[ox, y], [ox + w, y]], 'ink', { stroke: 'hairline' }))
    const crossX = ox + (w * ((i * 2 + 1) % ports)) / max(1, ports - 1)
    marks.push({ kind: 'circle', center: [crossX, y], radius: 5.5, role: 'accent', paint: 'fill', tone: 'shade' }, dotMark([crossX, y], 2.5, 'accent', 'deep'))
  }
  return marks
}

// 17. Coherent CXL Disaggregated Memory Pool Topology
function cxlMemoryPool(hosts: number): Mark[] {
  const faces: Face3D[] = [
    ...box3D([0, 0, 0], [34, 16, 34], { role: 'accent', topRole: 'accent' }),
  ]
  const wires: Wire3D[] = []
  for (let i = 0; i < hosts; i++) {
    const a = (tau * i) / hosts
    const pos: Vec3 = [62 * cos(a), i % 2 === 0 ? 18 : -18, 62 * sin(a)]
    faces.push(...box3D(pos, [18, 12, 18], { role: i % 2 === 0 ? 'ink' : 'accent' }))
    wires.push({ pts: [[0, 0, 0], pos], role: i % 2 === 0 ? 'accent' : 'ink', stroke: 'fine' })
  }
  return renderScene3D({ faces, wires }, { yaw: 0.5, pitch: 0.4 })
}

// 18. Cryo-CMOS 4K Qubit Control Multiplexer Tree
function cryoCmosMuxTree(channels: number): Mark[] {
  const marks: Mark[] = []
  // 300K room temp -> 4K cryo-CMOS ASIC -> 10mK qubit plane
  marks.push(
    strokeLine([[24, 62], [296, 62]], 'guide', { stroke: 'hairline', dash: 'dashed' }),
    strokeLine([[24, 146], [296, 146]], 'guide', { stroke: 'hairline', dash: 'dashed' }),
    polyFill([[122, 86], [198, 86], [198, 124], [122, 124]], 'accent', 'wash'),
    strokeLine([[122, 86], [198, 86], [198, 124], [122, 124]], 'accent', { closed: true }),
    strokeLine([[160, 22], [160, 86]], 'ink', { emphasis: true }),
  )
  for (let i = 0; i < channels; i++) {
    const x = 34 + (252 * i) / max(1, channels - 1)
    const mx = 128 + (64 * i) / max(1, channels - 1)
    marks.push(
      cubicSpline([[mx, 124], [mx, 152], [x, 168], [x, 204]], i % 2 === 0 ? 'accent' : 'ink', { stroke: 'fine' }),
      dotMark([x, 208], 3.8, 'accent', 'deep'),
    )
  }
  return marks
}

// 19. Coherent Optical Ising Machine Pulse-Train Ring
function opticalIsingMachine(spins: number): Mark[] {
  const faces: Face3D[] = [
    ...sweptTube3D((t) => [54 * cos(t * tau), 0, 54 * sin(t * tau)], () => 4.2, 28, 6, { closed: true, role: 'ink' }),
  ]
  const wires: Wire3D[] = []
  for (let i = 0; i < spins; i++) {
    const a = (tau * i) / spins
    const up = (i * 5 + 1) % 3 !== 0 ? 1 : -1
    wires.push({ pts: [[54 * cos(a), 0, 54 * sin(a)], [54 * cos(a), up * 26, 54 * sin(a)]], role: up > 0 ? 'accent' : 'ink', stroke: 'fine', emphasis: up > 0 })
  }
  return renderScene3D({ faces, wires }, { yaw: 0.48, pitch: 0.48 })
}

// 20. Analog Memristor Crossbar Dot-Product Tile
function analogMemristorTile(size: number): Mark[] {
  const faces: Face3D[] = []
  const step = 88 / size
  const half = (size - 1) * step * 0.5
  for (let i = 0; i < size; i++) {
    const p = i * step - half
    faces.push(
      ...box3D([p, 12, 0], [4, 3, 94], { role: 'ink' }),
      ...box3D([0, -12, p], [94, 3, 4], { role: 'ink' }),
    )
    for (let j = 0; j < size; j++) {
      const q = j * step - half
      faces.push(...cylinder3D([p, -10, q], [p, 10, q], 2.5, 2.5, 6, { role: (i + j) % 2 === 0 ? 'accent' : 'ink' }))
    }
  }
  return renderScene3D({ faces }, { yaw: 0.56, pitch: 0.4 })
}

// 21. Spike-Timing-Dependent Plasticity (STDP) Hebbian Window
function stdpLearningWindow(points: number): Mark[] {
  const marks: Mark[] = []
  marks.push(
    strokeLine([[24, 120], [296, 120]], 'guide', { stroke: 'hairline' }),
    strokeLine([[160, 22], [160, 218]], 'guide', { stroke: 'hairline' }),
  )
  const ltp = Array.from({ length: 32 }, (_, i): Point => {
    const t = i / 31
    return [162 + 128 * t, 120 - 88 * Math.exp(-t * 3.8)]
  })
  const ltd = Array.from({ length: 32 }, (_, i): Point => {
    const t = i / 31
    return [158 - 128 * t, 120 + 76 * Math.exp(-t * 3.5)]
  })
  marks.push(
    polyFill([[162, 120], ...ltp, [290, 120]], 'accent', 'wash'),
    polyFill([[158, 120], ...ltd, [30, 120]], 'ink', 'wash'),
    strokeLine(ltp, 'accent', { emphasis: true }),
    strokeLine(ltd, 'ink', { emphasis: true }),
  )
  for (let i = 0; i < points; i++) {
    const t = (i + 0.5) / points
    marks.push(dotMark([162 + 112 * t, 120 - 82 * Math.exp(-t * 3.8)], 2.6, 'accent', 'deep'))
  }
  return marks
}

// 22. Compiler Register-Allocation Interference Graph
function registerInterferenceGraph(regs: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  const pts: Point[] = Array.from({ length: regs }, (_, i) => [cx + 82 * cos((tau * i) / regs - PI / 2), cy + 82 * sin((tau * i) / regs - PI / 2)])
  for (let i = 0; i < regs; i++) {
    for (let j = i + 1; j < regs; j++) {
      if ((i + j) % 3 === 0 || (j - i) === 1 || (i === 0 && j === regs - 1)) {
        marks.push(strokeLine([pts[i], pts[j]], (i + j) % 4 === 0 ? 'accent' : 'ink', { stroke: 'hairline' }))
      }
    }
  }
  for (let i = 0; i < regs; i++) {
    const tone = i % 3 === 0 ? 'deep' : i % 3 === 1 ? 'shade' : 'wash'
    marks.push(
      { kind: 'circle', center: pts[i], radius: 9, role: i % 2 === 0 ? 'accent' : 'ink', paint: 'fill', tone },
      { kind: 'circle', center: pts[i], radius: 9, role: 'ink', stroke: 'fine' },
    )
  }
  return marks
}

// 23. Concurrent Lock-Free B+ Tree Leaf-Chain Split
function bPlusTreeSplit(leaves: number): Mark[] {
  const marks: Mark[] = []
  // Root -> Internal nodes -> Linked Leaf page chain
  const drawPage = (cx: number, cy: number, w: number, accent: boolean) => {
    const box: Point[] = [[cx - w / 2, cy - 11], [cx + w / 2, cy - 11], [cx + w / 2, cy + 11], [cx - w / 2, cy + 11]]
    marks.push(polyFill(box, accent ? 'accent' : 'ink', accent ? 'wash' : 'mist'), strokeLine(box, accent ? 'accent' : 'ink', { closed: true, stroke: 'fine' }))
  }
  drawPage(160, 38, 64, true)
  const mids = [88, 232]
  for (const mx of mids) {
    drawPage(mx, 108, 56, false)
    marks.push(strokeLine([[160, 49], [mx, 97]], 'ink', { stroke: 'fine' }))
  }
  const dx = 256 / leaves
  for (let i = 0; i < leaves; i++) {
    const lx = 32 + (i + 0.5) * dx
    drawPage(lx, 186, dx * 0.78, i === Math.floor(leaves / 2))
    marks.push(strokeLine([[i < leaves / 2 ? mids[0] : mids[1], 119], [lx, 175]], 'ink', { stroke: 'hairline' }))
    if (i + 1 < leaves) marks.push(strokeLine([[lx + dx * 0.39, 186], [lx + dx * 0.61, 186]], 'accent', { stroke: 'fine' }))
  }
  return marks
}

// 24. Distributed Vector IVF–PQ Voronoi Centroid Shards
function ivfPqVectorShards(shards: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  const centers: Point[] = Array.from({ length: shards }, (_, i) => [
    cx + (46 + (i % 2) * 32) * cos((tau * i) / shards + 0.2),
    cy + (40 + (i % 2) * 26) * sin((tau * i) / shards + 0.2),
  ])
  for (let i = 0; i < shards; i++) {
    const c = centers[i]
    const hot = i === 0 || i === 2
    marks.push(
      { kind: 'circle', center: c, radius: 28, role: hot ? 'accent' : 'ink', paint: 'fill', tone: 'mist' },
      { kind: 'circle', center: c, radius: 28, role: hot ? 'accent' : 'ink', stroke: 'hairline', dash: hot ? undefined : 'dotted' },
      dotMark(c, 3.8, hot ? 'accent' : 'ink', 'deep'),
    )
    for (let k = 0; k < 5; k++) {
      const a = (tau * k) / 5 + i
      marks.push(dotMark([c[0] + 15 * cos(a), c[1] + 15 * sin(a)], 1.6, hot ? 'accent' : 'ink', 'shade'))
    }
  }
  marks.push(dotMark([cx, cy], 4.5, 'accent', 'deep'), strokeLine([[cx, cy], centers[0]], 'accent', { emphasis: true }))
  return marks
}

// 25. Erasure-Coded Geo-Distributed Storage Stripe Matrix
function geoErasureMatrix(zones: number): Mark[] {
  const faces: Face3D[] = []
  const dx = 116 / zones
  for (let z = 0; z < zones; z++) {
    const x = -58 + (z + 0.5) * dx
    for (let s = 0; s < 4; s++) {
      const y = -30 + s * 20
      const parity = z >= zones - 2
      faces.push(...box3D([x, y, 0], [dx * 0.72, 12, 22], { role: parity ? 'accent' : 'ink', topRole: parity ? 'accent' : 'ink' }))
    }
  }
  return renderScene3D({ faces }, { yaw: 0.48, pitch: 0.28 })
}

export const REAL_COMPUTE_STUDIES: readonly Study[] = [
  realComputeStudy('hbm4-tsv-stack', '3D HBM4 TSV memory stack', 'Electronics', ['silicon', 'memory'], ['HBM4', 'through-silicon via', '3D DRAM'], 'Vertically stacked high-bandwidth DRAM dies stitched together by dense through-silicon vertical interconnects over a logic base die.', 'N shaded stacked silicon dies pierced by vertical copper TSV interconnect columns.', ['Memory dies', 4, 6, 9], hbm4TsvStack, 'illustrative'),
  realComputeStudy('gaafet-nanosheet', 'GAAFET nanosheet transistor', 'Electronics', ['silicon', 'semiconductor'], ['gate-all-around', 'GAAFET', '2nm transistor'], 'Sub-2nm gate-all-around transistor wrapping a metal gate completely around vertically stacked horizontal silicon nanosheet channels.', 'Source/drain pillars bridged by N horizontal silicon nanosheets enclosed inside a wrap-around gate.', ['Nanosheets', 2, 4, 6], gaafetNanosheet, 'illustrative'),
  realComputeStudy('finfet-tri-gate', 'FinFET tri-gate channel array', 'Electronics', ['silicon', 'semiconductor'], ['FinFET', 'tri-gate', 'silicon fins'], 'Three-dimensional FinFET transistor array where a transverse metal gate straddles N vertical silicon channel fins.', 'Shaded substrate carrying N vertical silicon fins straddled by an orthogonal metal gate bridge.', ['Silicon fins', 3, 5, 7], finfetTriGate, 'illustrative'),
  realComputeStudy('mach-zehnder-modulator', 'Silicon Mach–Zehnder modulator', 'Electronics', ['photonics', 'optics'], ['MZM', 'silicon photonics', 'optical modulator'], 'Integrated silicon-photonics interferometer encoding high-speed electrical phase shifts into optical intensity modulation.', 'Dual waveguide arms flanked by N segmented traveling-wave RF modulation electrodes.', ['RF segments', 3, 5, 8], machZehnderModulator),
  realComputeStudy('microring-wdm-mux', 'Microring WDM optical mux', 'Electronics', ['photonics', 'optics'], ['WDM', 'microring resonator', 'optical bus'], 'Bank of wavelength-tuned silicon microring resonators dropping individual optical channels between parallel bus waveguides.', 'Dual bus waveguides bridged by N coupled resonant circular optical microrings.', ['WDM channels', 3, 5, 7], microringWdmMux),
  realComputeStudy('wafer-scale-reticle-fabric', 'Wafer-scale reticle fabric', 'Electronics', ['silicon', 'hpc'], ['wafer-scale engine', 'reticle stitch', 'AI superchip'], 'Monolithic wafer-scale processor stitching an N×N array of adjacent lithography reticles into a single unbroken silicon mesh.', 'Shaded 3D planar grid of N×N stitched square silicon die tiles.', ['Grid width', 3, 4, 5], waferScaleReticleFabric, 'illustrative'),
  realComputeStudy('causal-attention-matrix', 'Causal self-attention matrix', 'Algorithms', ['machine-learning', 'transformers'], ['causal mask', 'self-attention', 'lower triangular'], 'Lower-triangular autoregressive transformer attention matrix showing causal token visibility and sink weights.', 'N×N lower-triangular shaded attention weight heatmap with highlighted diagonal self-focus.', ['Sequence length', 5, 8, 12], causalAttentionMatrix, 'math-derived'),
  realComputeStudy('flash-attention-tiles', 'FlashAttention SRAM tile stream', 'Algorithms', ['machine-learning', 'memory'], ['FlashAttention', 'IO-aware attention', 'SRAM tiling'], 'IO-aware GPU attention pipeline streaming Q/K/V blocks from HBM into on-chip SRAM to compute exact softmax without materializing N².', 'HBM source strip streaming N tiled blocks through an accented SRAM compute tile into output memory.', ['Stream tiles', 3, 5, 7], flashAttentionTiles),
  realComputeStudy('speculative-decode-tree', 'Speculative decoding tree', 'Algorithms', ['machine-learning', 'trees'], ['speculative decoding', 'draft verify tree', 'Medusa'], 'Parallel draft-token speculation tree verified in a single target-model forward pass along the accepted accent path.', 'Binary branching draft tree depth N highlighting the verified accepted token sequence.', ['Draft depth', 2, 3, 4], speculativeDecodeTree),
  realComputeStudy('mamba-selective-scan', 'Mamba selective state scan', 'Algorithms', ['machine-learning', 'parallel'], ['SSM', 'Mamba', 'parallel prefix scan'], 'Input-dependent linear state-space recurrence accelerated into O(log N) depth via a Blelloch-style associative prefix scan.', 'N recurrent hidden states linked by hierarchical power-of-two dashed prefix-scan arcs.', ['Sequence steps', 4, 8, 12], mambaSelectiveScan),
  realComputeStudy('paged-kv-cache-table', 'PagedAttention KV-cache table', 'Distributed systems', ['machine-learning', 'memory'], ['PagedAttention', 'vLLM', 'KV cache'], 'Virtual-memory page table mapping contiguous logical LLM token blocks onto fragmented physical GPU VRAM pages.', 'N logical blocks linked via crossing pointer splines to non-contiguous physical memory pages.', ['Cache pages', 4, 6, 8], pagedKvCacheTable),
  realComputeStudy('all-to-all-moe-fabric', 'All-to-all MoE dispatch fabric', 'Distributed systems', ['machine-learning', 'networking'], ['all-to-all', 'NVLink dispatch', 'expert parallel'], 'Dense bipartite token-shuffle fabric routing sparse expert batches concurrently across distributed GPU ranks.', 'Complete bipartite K_{N,N} spline interconnect highlighting active high-bandwidth dispatch paths.', ['GPU ranks', 4, 6, 8], allToAllMoeFabric),
  realComputeStudy('zk-r1cs-circuit', 'ZK R1CS constraint circuit', 'Algorithms', ['cryptography', 'graphs'], ['zero-knowledge', 'R1CS', 'SNARK circuit'], 'Layered arithmetic rank-1 constraint system wiring private witness inputs into a single succinct algebraic verification gate.', 'Four-layer directed arithmetic constraint graph converging onto a single verification node.', ['Witness inputs', 3, 5, 7], zkR1csCircuit),
  realComputeStudy('fhe-bootstrapping-ring', 'FHE noise bootstrapping ring', 'Algorithms', ['cryptography', 'lattices'], ['homomorphic encryption', 'FHE bootstrapping', 'ciphertext refresh'], 'Homomorphic ciphertext noise-refreshing ring evaluating decryption homomorphically across N packed cyclotomic polynomial slots.', 'Outer noisy ciphertext ring mapping inward to a refreshed inner ring across N polynomial slots.', ['Packed slots', 8, 12, 16], fheBootstrappingRing),
  realComputeStudy('hotstuff-bft-pipeline', 'HotStuff 3-phase BFT pipeline', 'Distributed systems', ['consensus', 'fault-tolerance'], ['HotStuff', 'BFT consensus', 'linear view change'], 'Linear-complexity Byzantine fault-tolerant consensus pipelining Prepare, Pre-Commit, and Commit votes through a rotating leader.', 'Leader timeline exchanging fan-out/fan-in quorum votes with N validator replicas across three phases.', ['Validator replicas', 3, 5, 7], hotstuffBftPipeline),
  realComputeStudy('nvme-crossbar-fabric', 'Non-blocking crossbar fabric', 'Electronics', ['networking', 'silicon'], ['crossbar switch', 'PCIe switch', 'non-blocking fabric'], 'Full N×N non-blocking switching matrix establishing simultaneous contention-free routes across orthogonal bus lines.', 'N×N orthogonal wire grid with active non-conflicting crosspoint switches highlighted.', ['Switch ports', 4, 6, 8], nvmeCrossbarFabric),
  realComputeStudy('cxl-memory-pool', 'Coherent CXL memory pool', 'Distributed systems', ['memory', 'networking'], ['CXL switch', 'disaggregated RAM', 'coherent fabric'], 'Central CXL fabric switch coherently pooling shared memory capacity across heterogeneous compute host nodes.', 'Shaded 3D central fabric switch wired radially to N surrounding host and memory blades.', ['Fabric nodes', 4, 6, 8], cxlMemoryPool),
  realComputeStudy('cryo-cmos-mux-tree', 'Cryo-CMOS 4K qubit mux', 'Electronics', ['quantum', 'cryogenics'], ['cryo-CMOS', 'qubit multiplexer', '4K ASIC'], 'Cryogenic 4-Kelvin CMOS control chip fanning out a single room-temperature coaxial trunk into N millikelvin qubit lines.', 'Three-temperature-stage wiring tree fanning out from a central 4K ASIC to N qubit endpoints.', ['Qubit channels', 4, 8, 12], cryoCmosMuxTree),
  realComputeStudy('optical-ising-machine', 'Coherent optical Ising ring', 'Physics', ['quantum', 'photonics'], ['CIM', 'optical Ising', 'photonic annealing'], 'Fiber-cavity degenerate optical parametric oscillator encoding binary Ising spins in phase-bistable circulating laser pulses.', 'Shaded 3D optical fiber loop carrying N upward/downward binary phase-encoded spin pulses.', ['Ising spins', 10, 16, 22], opticalIsingMachine),
  realComputeStudy('analog-memristor-tile', '3D analog memristor crossbar', 'Electronics', ['neuromorphic', 'silicon'], ['memristor crossbar', 'in-memory compute', 'analog AI'], 'Three-dimensional orthogonal nanowire crossbar sandwiching programmable resistive synaptic pillars at every intersection.', 'Shaded 3D N×N perpendicular nanowire layers joined by cylindrical resistive memory pillars.', ['Crossbar size', 3, 4, 5], analogMemristorTile, 'illustrative'),
  realComputeStudy('stdp-learning-window', 'STDP Hebbian learning curve', 'Algorithms', ['neuromorphic', 'neuroscience'], ['STDP', 'Hebbian plasticity', 'spiking learning'], 'Asymmetric exponential spike-timing-dependent plasticity curve strengthening pre-before-post synapses and depressing post-before-pre.', 'Biphasic exponential LTP/LTD weight-change curve plotted over relative pre-post spike latency.', ['Sampled spikes', 4, 7, 10], stdpLearningWindow, 'math-derived'),
  realComputeStudy('register-interference-graph', 'Register interference graph', 'Algorithms', ['compilers', 'graphs'], ['Chaitin coloring', 'register allocation', 'graph coloring'], 'Compiler live-range interference graph colored with minimal hardware registers so no simultaneously live variables collide.', 'N live-variable nodes linked by interference edges and shaded by assigned register color class.', ['Live variables', 6, 9, 12], registerInterferenceGraph),
  realComputeStudy('b-plus-tree-split', 'Lock-free B+ tree leaf chain', 'Algorithms', ['data-structures', 'trees'], ['B+ tree', 'database index', 'leaf page chain'], 'Balanced database B+ tree linking all sorted leaf pages horizontally for cache-friendly concurrent range scans.', 'Three-level index hierarchy terminating in N horizontally linked sorted leaf blocks.', ['Leaf pages', 4, 6, 8], bPlusTreeSplit),
  realComputeStudy('ivf-pq-vector-shards', 'IVF–PQ Voronoi vector shards', 'Algorithms', ['machine-learning', 'search'], ['IVF-PQ', 'vector database', 'ANN centroids'], 'Inverted-file approximate nearest-neighbor index partitioning embeddings into quantized Voronoi centroid cells around a query vector.', 'N clustered quantized centroid cells highlighting the nearest probed shards from a central query.', ['Centroid shards', 5, 7, 9], ivfPqVectorShards),
  realComputeStudy('geo-erasure-matrix', 'Geo-distributed erasure matrix', 'Distributed systems', ['fault-tolerance', 'storage'], ['erasure coding', 'availability zones', 'Reed-Solomon'], 'Shaded 3D fault-domain matrix striping data shards and accented parity blocks across independent availability zones.', 'N vertical availability-zone columns holding four stacked storage blocks with trailing parity zones.', ['Fault zones', 5, 6, 8], geoErasureMatrix),
]
