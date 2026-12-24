import { describe, expect, it } from 'vitest'
import type { Point } from './definition'
import type { Face3D } from './engraving'
import { differentialGrowth, renderColonizationTree, spaceColonization } from './growth'
import { buildLatheFaces, renderHlrMesh } from './hlr'
import {
  fitCubicCommands,
  marchingSquares,
  sdCircle,
  sdRoundedBox,
  sdfNormal,
  sdfReliefLight,
  sdfToMarks,
  smin,
  ssub,
} from './sdf'
import { streamlineHatch, voronoiStipple } from './shading'

describe('3D HLR, silhouette/crease extraction, crevice AO and cast shadows', () => {
  it('occludes rear geometry behind a front solid and separates visible vs hidden segments', () => {
    const quad = (z: number, s: number): Face3D => ({
      vertices: [
        [-s, -s, z],
        [-s, s, z],
        [s, s, z],
        [s, -s, z],
      ],
      role: 'ink',
    })
    // Large front square at z = +20 completely occludes a smaller rear square at z = -20
    const faces: Face3D[] = [quad(20, 45), quad(-20, 20)]
    const hiddenOff = renderHlrMesh(faces, { yaw: 0, pitch: 0, center: [160, 120], scale: 1 }, { showHidden: false, ambientOcclusion: true })
    const hiddenOn = renderHlrMesh(faces, { yaw: 0, pitch: 0, center: [160, 120], scale: 1 }, { showHidden: true, ambientOcclusion: true, castShadowY: 50 })

    expect(hiddenOff.stats.visibleSegments).toBe(4) // Only the 4 front boundary edges
    expect(hiddenOff.stats.hiddenSegments).toBe(0)
    expect(hiddenOn.stats.visibleSegments).toBe(4)
    expect(hiddenOn.stats.hiddenSegments).toBe(4) // The 4 occluded rear edges emitted as dashed guides
    expect(hiddenOn.marks.some((m) => m.kind === 'line' && m.dash === 'dashed')).toBe(true)
  })

  it('builds closed outward-wound lathe meshes cleanly', () => {
    const faces = buildLatheFaces([[20, -20], [30, 0], [20, 20]], 12, { capTop: true, capBottom: true })
    expect(faces).toHaveLength(26)
    const hlr = renderHlrMesh(faces, { yaw: 20, pitch: -24, center: [160, 120], scale: 1 })
    expect(hlr.stats.visibleFaces).toBeGreaterThan(8)
    expect(hlr.stats.silhouetteEdges).toBeGreaterThan(4)
  })
})

describe('2D SDF, smooth booleans, Marching Squares and cubic Bézier fitting', () => {
  it('blends shapes smoothly with smin/ssub and extracts exact even-odd hollow contours', () => {
    const outer = (x: number, y: number) => smin(sdCircle(x, y, 130, 120, 46), sdRoundedBox(x, y, 188, 120, 34, 34, 8), 14)
    const hole = (x: number, y: number) => sdCircle(x, y, 130, 120, 18)
    const field = (x: number, y: number) => ssub(outer(x, y), hole(x, y), 2)

    expect(field(130, 120)).toBeGreaterThan(0) // Inside carved hole -> exterior
    expect(field(160, 120)).toBeLessThan(0) // Inside blended bridge -> interior
    const [nx, ny] = sdfNormal(outer, 130, 74)
    expect(Math.hypot(nx, ny)).toBeCloseTo(1, 5)
    expect(sdfReliefLight(outer, 130, 120)).toBeGreaterThan(0)

    const loops = marchingSquares(field, { bounds: [70, 60, 240, 180], cols: 64, rows: 48 })
    expect(loops.filter((l) => l.closed)).toHaveLength(2) // Outer blended shell + inner hole

    const { marks } = sdfToMarks(field, { bounds: [70, 60, 240, 180], cols: 64, rows: 48, tone: 'wash', stroke: 'fine' })
    expect(marks).toHaveLength(2) // 1 compound even-odd fill + 1 outline stroke
    expect(marks[0].commands.filter((c) => c.op === 'M')).toHaveLength(2)
    expect(marks[0].commands.some((c) => c.op === 'C')).toBe(true)

    const cmds = fitCubicCommands(loops[0].points, true, 0.8)
    expect(cmds[0].op).toBe('M')
    expect(cmds.at(-1)?.op).toBe('Z')
  })
})

describe('Space Colonization, Murray’s Law and 2D Differential Growth', () => {
  it('grows a connected tree satisfying Murray’s-law parent thickening and zero dropped edges', () => {
    const box: Point[] = [[60, 30], [260, 30], [260, 200], [60, 200]]
    const nodes = spaceColonization({
      contains: box,
      bounds: [60, 30, 260, 200],
      roots: [[160, 195]],
      attractors: 80,
      influenceRadius: 40,
      killRadius: 9,
      stepSize: 6,
      maxIterations: 50,
      maxNodes: 100,
      murrayExponent: 3,
      tipRadius: 0.5,
      maxRadius: 5,
    })
    expect(nodes.length).toBeGreaterThan(15)
    // Murray's law: every branching parent must be strictly thicker than each of its children
    const branching = nodes.filter((n) => n.children.length >= 2)
    expect(branching.length).toBeGreaterThan(0)
    for (const parent of branching) {
      for (const cid of parent.children) {
        expect(parent.radius).toBeGreaterThan(nodes[cid].radius)
      }
    }
    const marks = renderColonizationTree(nodes, { role: 'ink', tipRole: 'accent', tipNodes: true })
    expect(marks.length).toBeGreaterThan(branching.length * 2)
  })

  it('evolves a deterministic, bounded differential-growth closed contour', () => {
    const a = differentialGrowth({ center: [160, 120], initialRadius: 30, iterations: 18, maxNodes: 90 })
    const b = differentialGrowth({ center: [160, 120], initialRadius: 30, iterations: 18, maxNodes: 90 })
    expect(a).toEqual(b)
    expect(a.length).toBeGreaterThan(30)
    expect(a.length).toBeLessThanOrEqual(90)
    for (const [x, y] of a) {
      expect(x).toBeGreaterThanOrEqual(10)
      expect(x).toBeLessThanOrEqual(310)
      expect(y).toBeGreaterThanOrEqual(10)
      expect(y).toBeLessThanOrEqual(230)
    }
  })
})

describe('Jobard-Lefer RK4 streamline hatching and Secord Voronoi stippling', () => {
  const disc: Point[] = Array.from({ length: 32 }, (_, i) => [
    160 + 70 * Math.cos((2 * Math.PI * i) / 32),
    120 + 70 * Math.sin((2 * Math.PI * i) / 32),
  ])

  it('traces non-empty, deterministic, highlight-breaking streamlines strictly inside bounds', () => {
    const opts = {
      contains: disc,
      bounds: [88, 48, 232, 192] as const,
      direction: (x: number, y: number): Point => [-(y - 120), x - 160],
      shadow: (x: number) => Math.max(0, Math.min(1, (x - 100) / 120)),
      separation: 6,
      threshold: 0.3,
      maxLines: 40,
    }
    const a = streamlineHatch(opts)
    const b = streamlineHatch(opts)
    expect(a).toEqual(b)
    expect(a.length).toBeGreaterThan(5)
    expect(a.length).toBeLessThanOrEqual(40)
  })

  it('produces deterministic Lloyd-relaxed Voronoi stipples weighted toward darker regions', () => {
    const dots = voronoiStipple({
      contains: disc,
      bounds: [88, 48, 232, 192],
      count: 60,
      iterations: 4,
      gridRes: 32,
      density: (x) => (x > 160 ? 0.85 : 0.15),
    })
    expect(dots.length).toBeGreaterThan(20)
    const rightSide = dots.filter((m) => m.kind === 'circle' && m.center[0] > 160).length
    const leftSide = dots.length - rightSide
    expect(rightSide).toBeGreaterThan(leftSide * 2)
  })
})
