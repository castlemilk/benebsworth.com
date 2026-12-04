import type { SpatialFrame, SpatialLine, SpatialPoint, Vec3 } from '@/lib/lab/spatial/types'

// A four-slot page with the chapter's three physical IDs and one illustrative free page.
export const pageIds = [6, 2, 9, 4] as const
const blockSize = 4

export function pageWrite(position: number) {
  const logical = Math.floor(position / blockSize)
  const used = position % blockSize + 1
  return {
    logical, physical: pageIds[logical], slot: used - 1,
    allocated: logical + 1, freeSlots: blockSize - used,
    pages: pageIds.slice(0, logical + 1).map((physical, index) => ({
      logical: index, physical, tokens: Array.from({ length: blockSize }, (_, slot) => {
        const token = index * blockSize + slot
        return token <= position ? token : null
      }),
    })),
  }
}

export type RingView = 'ring' | 'layer' | 'volume'

// Fix y and z to get one x-ring. Partition at x = side/2: exactly two
// undirected links leave the first half, including the periodic end link.
export function torusCut(side: number, view: RingView) {
  const rows = view === 'volume' ? side : 1
  const layers = view === 'ring' ? 1 : side
  const rings = rows * layers
  return { rows, layers, rings, crossing: 2 * rings }
}

export function torusFrame(view: RingView): SpatialFrame {
  const side = 4
  const { rows, layers } = torusCut(side, view)
  const lines: SpatialLine[] = []
  const points: SpatialPoint[] = []
  const blue = '#75dcdf', amber = '#ffb478'
  for (let y = 0; y < rows; y++) {
    for (let z = 0; z < layers; z++) {
      const height = (y - (rows - 1) / 2) * 0.94
      const depth = (z - (layers - 1) / 2) * 0.94
      const nodes: Vec3[] = Array.from({ length: side }, (_, x) => [(x - 1.5) * 1.12, height, depth])
      nodes.forEach((position, x) => {
        points.push({ position, color: '#e3eef8', size: 0.055 })
        if (x > 0) lines.push({ points: [nodes[x - 1], position], color: x === side / 2 ? blue : '#849ab0' })
      })
      // Route the periodic link above and behind its row so both crossings can be traced.
      const last = nodes[side - 1][0]
      const wrap = Array.from({ length: 25 }, (_, step): Vec3 => {
        const t = step / 24
        const bend = Math.sin(t * Math.PI)
        return [last * Math.cos(t * Math.PI), height + 0.68 * bend, depth - 0.25 * bend]
      })
      lines.push({ points: wrap, color: amber })
    }
  }
  const plane: Vec3[] = [[0,-1.85,-1.85],[0,2.35,-1.85],[0,2.35,1.85],[0,-1.85,1.85]]
  return { lines, points, surfaces: [{ vertices: plane, indices: [0,1,2,0,2,3], color: '#aad1df', opacity: 0.09 }] }
}
