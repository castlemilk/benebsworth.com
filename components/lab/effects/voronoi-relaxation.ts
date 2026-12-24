import type { ControlSpec, EffectModule, Params } from '@/lib/lab/types'

/**
 * Voronoi Relaxation — Lloyd's algorithm converging to a Centroidal Voronoi
 * Tessellation (CVT).
 *
 * Each site's exact Voronoi polygon is computed via Sutherland–Hodgman
 * half-plane clipping against the bounding box and every perpendicular bisector
 * with other sites. Because exact cell polygons are available at every step,
 * centroids, quantisation energy E = Σ ∫_{V_i} ‖x − s_i‖² dA, interior
 * hexagonality, and dual Delaunay edges are all computed analytically with
 * crisp vector rendering at any DPI.
 */

export type Point = { x: number; y: number }
export type Bounds = { minX: number; minY: number; maxX: number; maxY: number }

export const controls: ControlSpec[] = [
  { key: 'sites', label: 'Sites N', type: 'range', min: 12, max: 60, step: 4 },
  { key: 'relaxSpeed', label: 'Relax step α', type: 'range', min: 0.05, max: 0.5, step: 0.05 },
  {
    key: 'distribution',
    label: 'Initial layout',
    type: 'select',
    options: [
      { label: 'Clustered', value: 'clustered' },
      { label: 'Uniform', value: 'uniform' },
      { label: 'Ring', value: 'ring' },
    ],
  },
  { key: 'showDelaunay', label: 'Delaunay dual', type: 'toggle' },
]

export const defaults: Params = {
  sites: 32,
  relaxSpeed: 0.18,
  distribution: 'clustered',
  showDelaunay: true,
}

const MAX_VERTS = 96
const EPS = 1e-9
const SEED_COLOR = '#ff7a59'
const DUAL_COLOR = '#00b4d8'
const HEX_COLOR = '#f59e0b'
const NONHEX_COLOR = '#6366f1'

/**
 * Clips a convex polygon against the half-plane
 *   (p - mid) · normal <= 0
 * using Sutherland–Hodgman clipping.
 */
function clipPolygonHalfPlane(
  poly: readonly Point[],
  mx: number,
  my: number,
  nx: number,
  ny: number,
): Point[] {
  const n = poly.length
  if (n === 0) return []
  const out: Point[] = []
  let prev = poly[n - 1]
  let prevD = (prev.x - mx) * nx + (prev.y - my) * ny
  let prevIn = prevD <= EPS

  for (let i = 0; i < n; i++) {
    const curr = poly[i]
    const currD = (curr.x - mx) * nx + (curr.y - my) * ny
    const currIn = currD <= EPS

    if (currIn !== prevIn) {
      const denom = prevD - currD
      const t = Math.abs(denom) > 1e-12 ? prevD / denom : 0.5
      out.push({
        x: prev.x + (curr.x - prev.x) * t,
        y: prev.y + (curr.y - prev.y) * t,
      })
    }
    if (currIn) out.push(curr)

    prev = curr
    prevD = currD
    prevIn = currIn
  }
  return out
}

/**
 * Computes the exact clipped Voronoi cell polygon (CCW order) for `sites[siteIdx]`
 * bounded by `bounds`.
 */
export function clipVoronoiCell(
  siteIdx: number,
  sites: readonly Point[],
  bounds: Bounds,
): Point[] {
  if (siteIdx < 0 || siteIdx >= sites.length) return []
  const si = sites[siteIdx]
  let poly: Point[] = [
    { x: bounds.minX, y: bounds.minY },
    { x: bounds.maxX, y: bounds.minY },
    { x: bounds.maxX, y: bounds.maxY },
    { x: bounds.minX, y: bounds.maxY },
  ]

  for (let j = 0; j < sites.length; j++) {
    if (j === siteIdx) continue
    const sj = sites[j]
    const dx = sj.x - si.x
    const dy = sj.y - si.y
    if (dx * dx + dy * dy < 1e-12) continue
    const mx = 0.5 * (si.x + sj.x)
    const my = 0.5 * (si.y + sj.y)
    poly = clipPolygonHalfPlane(poly, mx, my, dx, dy)
    if (poly.length < 3) return []
  }

  return poly
}

/**
 * Computes the area and centroid (cx, cy) of a simple polygon.
 * Returns { cx: 0, cy: 0, area: 0 } for degenerate inputs (< 3 vertices or zero area).
 */
export function polygonCentroidArea(poly: readonly Point[]): {
  cx: number
  cy: number
  area: number
} {
  const n = poly.length
  if (n < 3) return { cx: 0, cy: 0, area: 0 }
  let crossSum = 0
  let cxSum = 0
  let cySum = 0
  for (let i = 0; i < n; i++) {
    const a = poly[i]
    const b = poly[(i + 1) % n]
    const cross = a.x * b.y - b.x * a.y
    crossSum += cross
    cxSum += (a.x + b.x) * cross
    cySum += (a.y + b.y) * cross
  }
  const signedArea = crossSum * 0.5
  const area = Math.abs(signedArea)
  if (area < 1e-12) {
    let sx = 0
    let sy = 0
    for (let i = 0; i < n; i++) {
      sx += poly[i].x
      sy += poly[i].y
    }
    return { cx: sx / n, cy: sy / n, area: 0 }
  }
  const factor = 1 / (6 * signedArea)
  return { cx: cxSum * factor, cy: cySum * factor, area }
}

/**
 * Exact second moment ∫_P ‖x − site‖² dA over a convex polygon decomposed into
 * triangles from `site`.
 */
function cellQuantisationEnergy(
  xs: Float64Array,
  ys: Float64Array,
  count: number,
  sx: number,
  sy: number,
): number {
  let energy = 0
  for (let i = 0; i < count; i++) {
    const j = i + 1 < count ? i + 1 : 0
    const ax = xs[i] - sx
    const ay = ys[i] - sy
    const bx = xs[j] - sx
    const by = ys[j] - sy
    const cross = Math.abs(ax * by - ay * bx)
    const dot = ax * bx + ay * by
    energy += (cross / 12) * (ax * ax + ay * ay + dot + bx * bx + by * by)
  }
  return energy
}

export const VoronoiRelaxation: EffectModule = {
  controls,
  defaults,
  createRenderer(ctx, dims, theme = { bg: '#0a0a0c', fg: '#ececf0' }) {
    const { w, h } = dims

    const pad = w < 420 ? 10 : 14
    const bounds: Bounds = {
      minX: pad,
      minY: pad,
      maxX: Math.max(pad + 20, w - pad),
      maxY: Math.max(pad + 20, h - pad),
    }
    const bw = bounds.maxX - bounds.minX
    const bh = bounds.maxY - bounds.minY

    // Pre-allocated state buffers (max sites = 60)
    const MAX_N = 64
    const sx = new Float64Array(MAX_N)
    const sy = new Float64Array(MAX_N)
    const cx = new Float64Array(MAX_N)
    const cy = new Float64Array(MAX_N)
    const cellArea = new Float64Array(MAX_N)

    // Pre-allocated polygon storage for all cells (so we clip once, then draw cells + dual + arrows)
    const cellVertsX = new Float64Array(MAX_N * MAX_VERTS)
    const cellVertsY = new Float64Array(MAX_N * MAX_VERTS)
    const cellEdgeNeigh = new Int32Array(MAX_N * MAX_VERTS)
    const cellLen = new Int32Array(MAX_N)
    const cellInterior = new Uint8Array(MAX_N)

    // Ping-pong scratch buffers for zero-allocation Sutherland–Hodgman clipping
    const bufAX = new Float64Array(MAX_VERTS)
    const bufAY = new Float64Array(MAX_VERTS)
    const bufAN = new Int32Array(MAX_VERTS) // neighbour id associated with edge (v[i] -> v[i+1])
    const bufBX = new Float64Array(MAX_VERTS)
    const bufBY = new Float64Array(MAX_VERTS)
    const bufBN = new Int32Array(MAX_VERTS)

    let nSites = 32
    let iteration = 0
    let initialEnergy = 0
    let convergedAtMs = -1
    let lastStepMs = 0
    let lastKey = ''

    function seedSites(n: number, dist: string) {
      nSites = Math.min(MAX_N, Math.max(4, n))
      const mx = bounds.minX + bw * 0.5
      const my = bounds.minY + bh * 0.5
      const rx = bw * 0.36
      const ry = bh * 0.36

      for (let i = 0; i < nSites; i++) {
        let px = mx
        let py = my
        if (dist === 'clustered') {
          // Two off-centre Gaussian-like clusters (Box-Muller) so relaxation drama is vivid
          const cluster = i % 2 === 0 ? -1 : 1
          const u1 = Math.max(1e-6, Math.random())
          const u2 = Math.random()
          const mag = Math.sqrt(-2 * Math.log(u1))
          const gx = mag * Math.cos(Math.PI * 2 * u2)
          const gy = mag * Math.sin(Math.PI * 2 * u2)
          px = mx + cluster * bw * 0.16 + gx * bw * 0.085
          py = my + cluster * bh * 0.08 + gy * bh * 0.095
        } else if (dist === 'ring') {
          const ang = (i / nSites) * Math.PI * 2 + (Math.random() - 0.5) * 0.12
          const jitter = 0.85 + Math.random() * 0.25
          px = mx + Math.cos(ang) * rx * jitter
          py = my + Math.sin(ang) * ry * jitter
        } else {
          px = bounds.minX + bw * (0.06 + Math.random() * 0.88)
          py = bounds.minY + bh * (0.06 + Math.random() * 0.88)
        }
        // Keep strictly inside bounds with tiny jitter to prevent exact coincidences
        sx[i] = Math.max(bounds.minX + 4, Math.min(bounds.maxX - 4, px)) + (Math.random() - 0.5) * 0.5
        sy[i] = Math.max(bounds.minY + 4, Math.min(bounds.maxY - 4, py)) + (Math.random() - 0.5) * 0.5
      }
      iteration = 0
      initialEnergy = 0
      convergedAtMs = -1
    }

    /**
     * Zero-allocation half-plane clipper for site `i`, also recording which
     * neighbour site `j` (or -1 for box boundary) owns each surviving polygon edge.
     */
    function clipCellInPlace(i: number) {
      let curX = bufAX
      let curY = bufAY
      let curN = bufAN
      let nxtX = bufBX
      let nxtY = bufBY
      let nxtN = bufBN

      // Initial bounding rectangle in CCW order; edges belong to boundary (-1).
      curX[0] = bounds.minX; curY[0] = bounds.minY; curN[0] = -1
      curX[1] = bounds.maxX; curY[1] = bounds.minY; curN[1] = -1
      curX[2] = bounds.maxX; curY[2] = bounds.maxY; curN[2] = -1
      curX[3] = bounds.minX; curY[3] = bounds.maxY; curN[3] = -1
      let len = 4

      const six = sx[i]
      const siy = sy[i]

      for (let j = 0; j < nSites; j++) {
        if (j === i) continue
        const dx = sx[j] - six
        const dy = sy[j] - siy
        if (dx * dx + dy * dy < 1e-12) continue
        const mx = 0.5 * (six + sx[j])
        const my = 0.5 * (siy + sy[j])

        let outLen = 0
        for (let k = 0; k < len; k++) {
          const kNext = k + 1 < len ? k + 1 : 0
          const ax = curX[k]
          const ay = curY[k]
          const bx = curX[kNext]
          const by = curY[kNext]
          const edgeOwner = curN[k]

          const da = (ax - mx) * dx + (ay - my) * dy
          const db = (bx - mx) * dx + (by - my) * dy
          const aIn = da <= EPS
          const bIn = db <= EPS

          if (aIn && bIn) {
            if (outLen < MAX_VERTS) {
              nxtX[outLen] = ax
              nxtY[outLen] = ay
              nxtN[outLen] = edgeOwner
              outLen++
            }
          } else if (aIn && !bIn) {
            // Edge leaves the half-plane: keep `a` with original edgeOwner,
            // then emit intersection vertex whose outgoing edge lies on bisector `j`.
            const denom = da - db
            const t = Math.abs(denom) > 1e-12 ? da / denom : 0.5
            if (outLen < MAX_VERTS) {
              nxtX[outLen] = ax
              nxtY[outLen] = ay
              nxtN[outLen] = edgeOwner
              outLen++
            }
            if (outLen < MAX_VERTS) {
              nxtX[outLen] = ax + (bx - ax) * t
              nxtY[outLen] = ay + (by - ay) * t
              nxtN[outLen] = j
              outLen++
            }
          } else if (!aIn && bIn) {
            // Edge enters the half-plane: emit intersection vertex keeping original edgeOwner.
            const denom = da - db
            const t = Math.abs(denom) > 1e-12 ? da / denom : 0.5
            if (outLen < MAX_VERTS) {
              nxtX[outLen] = ax + (bx - ax) * t
              nxtY[outLen] = ay + (by - ay) * t
              nxtN[outLen] = edgeOwner
              outLen++
            }
          }
        }

        // Swap ping-pong buffers
        const tx = curX; curX = nxtX; nxtX = tx
        const ty = curY; curY = nxtY; nxtY = ty
        const tn = curN; curN = nxtN; nxtN = tn
        len = outLen
        if (len < 3) break
      }

      // Copy into persistent cell slice, filtering degenerate near-zero edges
      const base = i * MAX_VERTS
      let clean = 0
      let touchesBoundary = false
      for (let k = 0; k < len; k++) {
        const kNext = k + 1 < len ? k + 1 : 0
        const ex = curX[kNext] - curX[k]
        const ey = curY[kNext] - curY[k]
        if (ex * ex + ey * ey < 1e-4) continue
        cellVertsX[base + clean] = curX[k]
        cellVertsY[base + clean] = curY[k]
        cellEdgeNeigh[base + clean] = curN[k]
        if (curN[k] < 0) touchesBoundary = true
        clean++
      }
      cellLen[i] = clean
      cellInterior[i] = touchesBoundary ? 0 : 1
    }

    function computeAllCells(): { totalEnergy: number; hexPct: number; maxShift: number } {
      let totalEnergy = 0
      let hexSum = 0
      let hexCount = 0
      let allHexSum = 0
      let maxShift = 0

      for (let i = 0; i < nSites; i++) {
        clipCellInPlace(i)
        const base = i * MAX_VERTS
        const len = cellLen[i]
        if (len < 3) {
          cx[i] = sx[i]
          cy[i] = sy[i]
          cellArea[i] = 0
          continue
        }

        // Compute centroid + area directly from slice
        let crossSum = 0
        let cxSum = 0
        let cySum = 0
        for (let k = 0; k < len; k++) {
          const kn = k + 1 < len ? k + 1 : 0
          const ax = cellVertsX[base + k]
          const ay = cellVertsY[base + k]
          const bx = cellVertsX[base + kn]
          const by = cellVertsY[base + kn]
          const cross = ax * by - bx * ay
          crossSum += cross
          cxSum += (ax + bx) * cross
          cySum += (ay + by) * cross
        }
        const signedArea = crossSum * 0.5
        const area = Math.abs(signedArea)
        cellArea[i] = area
        if (area > 1e-9) {
          const f = 1 / (6 * signedArea)
          cx[i] = cxSum * f
          cy[i] = cySum * f
        } else {
          cx[i] = sx[i]
          cy[i] = sy[i]
        }

        const shift = Math.hypot(cx[i] - sx[i], cy[i] - sy[i])
        if (shift > maxShift) maxShift = shift

        // Exact quantisation energy ∫_{V_i} ‖x − s_i‖² dA
        const viewX = cellVertsX.subarray(base, base + len)
        const viewY = cellVertsY.subarray(base, base + len)
        totalEnergy += cellQuantisationEnergy(viewX, viewY, len, sx[i], sy[i])

        const hexScore = Math.max(0, 1 - Math.abs(len - 6) / 4)
        allHexSum += hexScore
        if (cellInterior[i] === 1) {
          hexSum += hexScore
          hexCount++
        }
      }

      const hexPct = hexCount > 0 ? (hexSum / hexCount) * 100 : (allHexSum / Math.max(1, nSites)) * 100
      return { totalEnergy, hexPct, maxShift }
    }

    return {
      step(t, p) {
        const count = Math.max(12, Math.min(60, Math.round((p.sites as number) || 32)))
        const alpha = Math.max(0.05, Math.min(0.5, (p.relaxSpeed as number) || 0.18))
        const dist = String(p.distribution || 'clustered')
        const showDelaunay = Boolean(p.showDelaunay)

        const key = `${count}|${dist}|${w}|${h}`
        if (key !== lastKey) {
          seedSites(count, dist)
          lastKey = key
          lastStepMs = t
        }

        if (w < 80 || h < 80) {
          ctx.fillStyle = theme.bg
          ctx.fillRect(0, 0, w, h)
          return
        }

        // Compute current cells and metrics
        let metrics = computeAllCells()
        if (initialEnergy <= 0) initialEnergy = Math.max(1, metrics.totalEnergy)

        // Pace Lloyd iterations at ~24 steps/sec so relaxation reads calmly
        const elapsed = t - lastStepMs
        const shouldAdvance = elapsed >= 40 || elapsed < 0
        if (shouldAdvance) {
          lastStepMs = t
          if (metrics.maxShift > 0.28) {
            for (let i = 0; i < nSites; i++) {
              sx[i] += (cx[i] - sx[i]) * alpha
              sy[i] += (cy[i] - sy[i]) * alpha
            }
            iteration++
            convergedAtMs = -1
            metrics = computeAllCells()
          } else {
            // Smoothly hold at full convergence, then reseed to keep the canvas alive
            if (convergedAtMs < 0) convergedAtMs = t
            else if (t - convergedAtMs > 2600) {
              seedSites(count, dist)
              metrics = computeAllCells()
              initialEnergy = Math.max(1, metrics.totalEnergy)
            }
          }
        }

        // ── Render ────────────────────────────────────────────────────────
        ctx.fillStyle = theme.bg
        ctx.fillRect(0, 0, w, h)

        const meanArea = (bw * bh) / Math.max(1, nSites)

        // 1. Shaded Voronoi cells (subtle tint by hexagonality + area balance)
        for (let i = 0; i < nSites; i++) {
          const len = cellLen[i]
          if (len < 3) continue
          const base = i * MAX_VERTS
          const isHex = len === 6
          const areaRatio = Math.min(1.6, cellArea[i] / Math.max(1, meanArea))
          const shadeAlpha = isHex ? 0.1 + 0.08 * Math.min(1, areaRatio) : 0.06 + 0.05 * Math.min(1, areaRatio)

          ctx.fillStyle = isHex ? HEX_COLOR : NONHEX_COLOR
          ctx.globalAlpha = shadeAlpha
          ctx.beginPath()
          ctx.moveTo(cellVertsX[base], cellVertsY[base])
          for (let k = 1; k < len; k++) {
            ctx.lineTo(cellVertsX[base + k], cellVertsY[base + k])
          }
          ctx.closePath()
          ctx.fill()
        }

        // 2. Crisp Voronoi cell borders
        ctx.strokeStyle = theme.fg
        ctx.globalAlpha = 0.42
        ctx.lineWidth = 1.15
        ctx.beginPath()
        for (let i = 0; i < nSites; i++) {
          const len = cellLen[i]
          if (len < 3) continue
          const base = i * MAX_VERTS
          ctx.moveTo(cellVertsX[base], cellVertsY[base])
          for (let k = 1; k < len; k++) {
            ctx.lineTo(cellVertsX[base + k], cellVertsY[base + k])
          }
          ctx.closePath()
        }
        ctx.stroke()

        // 3. Optional dual Delaunay triangulation edges
        if (showDelaunay) {
          ctx.save()
          ctx.strokeStyle = DUAL_COLOR
          ctx.globalAlpha = 0.34
          ctx.lineWidth = 0.9
          ctx.setLineDash([3, 3])
          ctx.beginPath()
          for (let i = 0; i < nSites; i++) {
            const len = cellLen[i]
            const base = i * MAX_VERTS
            for (let k = 0; k < len; k++) {
              const j = cellEdgeNeigh[base + k]
              if (j > i && j < nSites) {
                ctx.moveTo(sx[i], sy[i])
                ctx.lineTo(sx[j], sy[j])
              }
            }
          }
          ctx.stroke()
          ctx.restore()
        }

        // 4. Seed-to-centroid motion arrows + centroids + sites
        ctx.lineWidth = 1.2
        for (let i = 0; i < nSites; i++) {
          const dx = cx[i] - sx[i]
          const dy = cy[i] - sy[i]
          const dist = Math.hypot(dx, dy)

          if (dist > 1.8) {
            ctx.strokeStyle = SEED_COLOR
            ctx.globalAlpha = 0.78
            ctx.beginPath()
            ctx.moveTo(sx[i], sy[i])
            ctx.lineTo(cx[i], cy[i])
            // Small arrowhead at centroid
            const ux = dx / dist
            const uy = dy / dist
            const ah = Math.min(5, dist * 0.45)
            ctx.moveTo(cx[i] - ux * ah - uy * ah * 0.55, cy[i] - uy * ah + ux * ah * 0.55)
            ctx.lineTo(cx[i], cy[i])
            ctx.lineTo(cx[i] - ux * ah + uy * ah * 0.55, cy[i] - uy * ah - ux * ah * 0.55)
            ctx.stroke()

            // Centroid ring
            ctx.strokeStyle = theme.fg
            ctx.globalAlpha = 0.65
            ctx.beginPath()
            ctx.arc(cx[i], cy[i], 2.1, 0, Math.PI * 2)
            ctx.stroke()
          }

          // Site dot
          ctx.fillStyle = SEED_COLOR
          ctx.globalAlpha = 0.95
          ctx.beginPath()
          ctx.arc(sx[i], sy[i], 2.7, 0, Math.PI * 2)
          ctx.fill()
        }

        // Bounding frame
        ctx.strokeStyle = theme.fg
        ctx.globalAlpha = 0.28
        ctx.lineWidth = 1
        ctx.strokeRect(bounds.minX, bounds.minY, bw, bh)

        // 5. Compact theme-aware HUD badge (fits comfortably at 360px)
        const energyDrop = Math.max(0, (1 - metrics.totalEnergy / Math.max(1, initialEnergy)) * 100)
        const compact = w < 440
        ctx.font = compact ? '9px monospace' : '10px monospace'
        ctx.textAlign = 'left'
        ctx.textBaseline = 'top'
        const line1 = `Lloyd CVT · N=${nSites}  iter=${iteration}`
        const line2 = `E −${energyDrop.toFixed(1)}%   hex ${metrics.hexPct.toFixed(0)}%${convergedAtMs >= 0 ? '  converged' : ''}`
        const tw = Math.min(bw - 12, Math.max(ctx.measureText(line1).width, ctx.measureText(line2).width))
        ctx.globalAlpha = 0.8
        ctx.fillStyle = theme.bg
        ctx.fillRect(bounds.minX + 6, bounds.minY + 6, tw + 12, compact ? 28 : 30)
        ctx.globalAlpha = 0.92
        ctx.fillStyle = theme.fg
        ctx.fillText(line1, bounds.minX + 11, bounds.minY + 10)
        ctx.fillText(line2, bounds.minX + 11, bounds.minY + (compact ? 21 : 22))
        ctx.textBaseline = 'alphabetic'
        ctx.globalAlpha = 1
      },
    }
  },
}
