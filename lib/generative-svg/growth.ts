import type { FillTone, InkRole, Mark, Point } from './definition'
import { clampPoint, cubicSpline, dotMark, pointInPolygon, strokeLine, variableRibbon } from './engraving'

const { PI, cos, sin, hypot, max, min, pow } = Math

// ---------------------------------------------------------------------------
// 1. Space Colonization Algorithm (Runions et al.) + Murray's Law Tapering
// ---------------------------------------------------------------------------

export interface ColonizationNode {
  id: number
  parent: number
  pt: Point
  children: number[]
  /** Computed vessel radius via Murray's Law: r_parent^k = sum(r_child^k). */
  radius: number
  depth: number
}

export interface ColonizationOptions {
  /** Closed boundary polygon or predicate defining the organ/leaf/coral domain. */
  contains: ((p: Point) => boolean) | readonly Point[]
  bounds: readonly [number, number, number, number] // [minX, minY, maxX, maxY]
  roots: readonly Point[]
  /** Number of deterministic R2 auxin attractor points scattered inside the domain. */
  attractors?: number
  influenceRadius?: number
  killRadius?: number
  stepSize?: number
  maxIterations?: number
  maxNodes?: number
  /** Murray's law exponent (3.0 = physiological vascular optimum, 2.4 = botanical veins). */
  murrayExponent?: number
  tipRadius?: number
  maxRadius?: number
  /** Slight deterministic directional bias (e.g., phototropism upward or apex attraction). */
  tropism?: Point
  seed?: number
}

/**
 * Deterministic Space Colonization algorithm with Murray's-Law vessel tapering.
 * Generates lifelike branching leaf veins, coronary arteries, bronchial trees and gorgonian sea fans.
 */
export function spaceColonization(options: ColonizationOptions): ColonizationNode[] {
  const [minX, minY, maxX, maxY] = options.bounds
  const inside = Array.isArray(options.contains)
    ? (p: Point) => pointInPolygon(p, options.contains as readonly Point[])
    : (options.contains as (p: Point) => boolean)

  const attractorTarget = options.attractors ?? 180
  const influenceR = options.influenceRadius ?? 34
  const killR = options.killRadius ?? 7.5
  const step = options.stepSize ?? 4.6
  const maxIter = options.maxIterations ?? 85
  const maxNodes = options.maxNodes ?? 260
  const murrayK = options.murrayExponent ?? 2.7
  const tipR = options.tipRadius ?? 0.55
  const maxR = options.maxRadius ?? 4.4
  const tropism = options.tropism ?? [0, 0]
  const seed = options.seed ?? 0.37

  // 1. Scatter deterministic R2 quasi-random auxin attractors strictly inside the domain
  const g = 1.324717957244746
  const a1 = 1 / g
  const a2 = 1 / (g * g)
  const attractors: { pt: Point; alive: boolean }[] = []
  const w = maxX - minX
  const h = maxY - minY
  for (let i = 1; i <= attractorTarget * 4 && attractors.length < attractorTarget; i++) {
    const pt: Point = [minX + ((seed + i * a1) % 1) * w, minY + ((seed + i * a2) % 1) * h]
    if (inside(pt)) attractors.push({ pt, alive: true })
  }

  // 2. Initialize root nodes
  const nodes: ColonizationNode[] = options.roots.map((pt, i) => ({
    id: i,
    parent: -1,
    pt,
    children: [],
    radius: tipR,
    depth: 0,
  }))

  // 3. Iterative growth toward active attractors
  const influenceR2 = influenceR * influenceR
  const killR2 = killR * killR

  for (let iter = 0; iter < maxIter && nodes.length < maxNodes; iter++) {
    const pullX = new Float64Array(nodes.length)
    const pullY = new Float64Array(nodes.length)
    const pullCount = new Int32Array(nodes.length)
    let aliveCount = 0

    for (const att of attractors) {
      if (!att.alive) continue
      aliveCount++
      let bestIdx = -1
      let bestD2 = influenceR2
      for (let i = 0; i < nodes.length; i++) {
        const dx = att.pt[0] - nodes[i].pt[0]
        const dy = att.pt[1] - nodes[i].pt[1]
        const d2 = dx * dx + dy * dy
        if (d2 < killR2) {
          att.alive = false
          bestIdx = -1
          break
        }
        if (d2 < bestD2) {
          bestD2 = d2
          bestIdx = i
        }
      }
      if (bestIdx >= 0 && att.alive) {
        const d = Math.sqrt(bestD2) || 1
        pullX[bestIdx] += (att.pt[0] - nodes[bestIdx].pt[0]) / d
        pullY[bestIdx] += (att.pt[1] - nodes[bestIdx].pt[1]) / d
        pullCount[bestIdx]++
      }
    }

    if (aliveCount === 0) break

    let grew = false
    const currentLen = nodes.length
    for (let i = 0; i < currentLen && nodes.length < maxNodes; i++) {
      if (pullCount[i] === 0) continue
      const vx = pullX[i] / pullCount[i] + tropism[0]
      const vy = pullY[i] / pullCount[i] + tropism[1]
      const len = hypot(vx, vy)
      if (len < 1e-4) continue
      const nextPt: Point = clampPoint([nodes[i].pt[0] + (vx / len) * step, nodes[i].pt[1] + (vy / len) * step])
      // Prevent exact duplicate stall nodes
      if (nodes[i].children.some((cid) => hypot(nodes[cid].pt[0] - nextPt[0], nodes[cid].pt[1] - nextPt[1]) < step * 0.45)) {
        continue
      }
      const childId = nodes.length
      nodes[i].children.push(childId)
      nodes.push({
        id: childId,
        parent: i,
        pt: nextPt,
        children: [],
        radius: tipR,
        depth: nodes[i].depth + 1,
      })
      grew = true
    }
    if (!grew) break
  }

  // 4. Bottom-up Murray's Law radius accumulation (r_parent^k = sum(r_child^k))
  for (let i = nodes.length - 1; i >= 0; i--) {
    const node = nodes[i]
    if (node.children.length === 0) {
      node.radius = tipR
    } else {
      let sum = 0
      for (const cid of node.children) sum += pow(nodes[cid].radius, murrayK)
      node.radius = min(maxR, pow(sum, 1 / murrayK))
    }
  }

  return nodes
}

/**
 * Renders a Space Colonization Murray's-Law tree into clean tapered vector ribbons (for trunks/major branches)
 * and crisp hairline/fine cubic splines (for delicate terminal capillaries).
 */
export function renderColonizationTree(
  nodes: readonly ColonizationNode[],
  options: {
    role?: InkRole
    tipRole?: InkRole
    tone?: FillTone
    ribbonThreshold?: number
    tipNodes?: boolean
  } = {},
): Mark[] {
  const marks: Mark[] = []
  const role = options.role ?? 'ink'
  const tipRole = options.tipRole ?? role
  const ribbonThreshold = options.ribbonThreshold ?? 1.15

  // Extract maximal non-branching chains so EVERY edge (u -> v) belongs to exactly one smooth stroke/ribbon
  for (const node of nodes) {
    if (node.parent !== -1 && node.children.length <= 1) continue
    for (const firstChild of node.children) {
      const chain: ColonizationNode[] = [node, nodes[firstChild]]
      let curr = nodes[firstChild]
      while (curr.children.length === 1) {
        curr = nodes[curr.children[0]]
        chain.push(curr)
      }

      const maxRad = max(...chain.map((n) => n.radius))
      const pts = chain.map((n) => n.pt)
      if (maxRad >= ribbonThreshold) {
        // Tapered organic vessel/trunk silhouette
        const evalChain = (t: number): Point => {
          const s = t * (pts.length - 1)
          const idx = min(pts.length - 2, Math.floor(s))
          const f = s - idx
          return [pts[idx][0] + (pts[idx + 1][0] - pts[idx][0]) * f, pts[idx][1] + (pts[idx + 1][1] - pts[idx][1]) * f]
        }
        const evalWidth = (t: number): number => {
          const s = t * (chain.length - 1)
          const idx = min(chain.length - 2, Math.floor(s))
          const f = s - idx
          return 2 * (chain[idx].radius + (chain[idx + 1].radius - chain[idx].radius) * f)
        }
        marks.push(
          ...variableRibbon(evalChain, evalWidth, role, {
            steps: max(8, chain.length * 3),
            tone: options.tone,
          }),
        )
      } else {
        marks.push(
          cubicSpline(pts, maxRad > ribbonThreshold * 0.72 ? role : tipRole, {
            stroke: maxRad > ribbonThreshold * 0.75 ? 'fine' : 'hairline',
          }),
        )
      }
      if (options.tipNodes && curr.children.length === 0) {
        marks.push(dotMark(curr.pt, max(0.55, curr.radius * 0.9), tipRole, 'deep'))
      }
    }
  }
  return marks
}

// ---------------------------------------------------------------------------
// 2. 2D Differential Growth (Elastic Curve Buckling -> Coral, Lichen, Sulci)
// ---------------------------------------------------------------------------

export interface DifferentialGrowthOptions {
  center?: Point
  initialRadius?: number
  initialNodes?: number
  iterations?: number
  maxNodes?: number
  /** Target separation / repulsion distance between non-adjacent nodes. */
  repulsionRadius?: number
  /** Edge length threshold above which a midpoint node is inserted. */
  splitLength?: number
  /** Confinement radius keeping the meandroid growth inside a neat circular/oval specimen plate. */
  boundRadiusX?: number
  boundRadiusY?: number
  /** Deterministic sinusoidal seed harmonic count. */
  lobes?: number
  /** Clamp output points into the 320x240 2D canvas bounds (default true; set false for centered 3D use). */
  clamp?: boolean
}

/**
 * Deterministic 2D Differential Growth simulation.
 * Evolves a closed elastic contour through spring relaxation, spatial repulsion, and edge subdivision,
 * creating uncanny organic meandroid ridges (brain coral, lichen thalli, ruffled petals, sulci).
 */
export function differentialGrowth(options: DifferentialGrowthOptions = {}): Point[] {
  const [cx, cy] = options.center ?? [160, 120]
  const r0 = options.initialRadius ?? 28
  const initN = options.initialNodes ?? 28
  const iterations = options.iterations ?? 36
  const maxNodes = options.maxNodes ?? 210
  const repR = options.repulsionRadius ?? 13.5
  const splitLen = options.splitLength ?? 6.2
  const boundX = options.boundRadiusX ?? 94
  const boundY = options.boundRadiusY ?? 84
  const lobes = options.lobes ?? 5

  // Seed closed contour with subtle deterministic harmonic asymmetry
  let pts: [number, number][] = Array.from({ length: initN }, (_, i) => {
    const a = (2 * PI * i) / initN
    const r = r0 * (1 + 0.14 * sin(lobes * a) + 0.08 * cos((lobes - 2) * a + 0.7))
    return [cx + r * cos(a), cy + r * sin(a)]
  })

  const repR2 = repR * repR

  for (let iter = 0; iter < iterations; iter++) {
    const n = pts.length
    const fx = new Float64Array(n)
    const fy = new Float64Array(n)

    // 1. Pairwise soft repulsion between all nodes within repR
    for (let i = 0; i < n; i++) {
      const [xi, yi] = pts[i]
      for (let j = i + 1; j < n; j++) {
        const dx = xi - pts[j][0]
        const dy = yi - pts[j][1]
        const d2 = dx * dx + dy * dy
        if (d2 > repR2 || d2 < 1e-6) continue
        const d = Math.sqrt(d2)
        const f = ((repR - d) / repR) * 0.92
        const ux = (dx / d) * f
        const uy = (dy / d) * f
        fx[i] += ux
        fy[i] += uy
        fx[j] -= ux
        fy[j] -= uy
      }
    }

    // 2. Elastic spring attraction to immediate curve neighbors + gentle Laplacian smoothing
    for (let i = 0; i < n; i++) {
      const prev = pts[(i - 1 + n) % n]
      const curr = pts[i]
      const next = pts[(i + 1) % n]
      // Pull gently toward neighbor midpoint (maintains smooth curvature without collapsing folds)
      fx[i] += (0.5 * (prev[0] + next[0]) - curr[0]) * 0.28
      fy[i] += (0.5 * (prev[1] + next[1]) - curr[1]) * 0.28
    }

    // 3. Apply forces + soft elliptical specimen confinement
    for (let i = 0; i < n; i++) {
      let nx = pts[i][0] + max(-2.2, min(2.2, fx[i]))
      let ny = pts[i][1] + max(-2.2, min(2.2, fy[i]))
      const ex = (nx - cx) / boundX
      const ey = (ny - cy) / boundY
      const eDist = hypot(ex, ey)
      if (eDist > 1) {
        nx = cx + (ex / eDist) * boundX
        ny = cy + (ey / eDist) * boundY
      }
      pts[i] = [nx, ny]
    }

    // 4. Adaptive edge subdivision: insert new nodes where edges stretch past splitLen
    if (pts.length < maxNodes) {
      const nextPts: [number, number][] = []
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i]
        const b = pts[(i + 1) % pts.length]
        nextPts.push(a)
        if (nextPts.length < maxNodes && hypot(b[0] - a[0], b[1] - a[1]) > splitLen) {
          nextPts.push([(a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5])
        }
      }
      pts = nextPts
    }
  }

  return options.clamp === false ? pts.map(([x, y]): Point => [x, y]) : pts.map((p) => clampPoint(p))
}

/** Helper to stroke an open/closed point sequence with hairline engraving. */
export function outlinePoints(points: readonly Point[], role: InkRole = 'ink', closed = true): Mark {
  return strokeLine(points, role, { closed, stroke: 'fine' })
}
