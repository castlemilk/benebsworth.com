import { ribbonEdges, ribbonHalfWidth, ribbonState, timelineNodes } from '@/lib/lab/spatial/models/supercoiling'
import type { Vec3 } from '@/lib/lab/spatial/types'
import { spatialPreview } from './spatial'

// The default lesson's frameAt(-6, 2, 30, i / 16) sampled at equal intervals.
// Interpolate only its aspect ratio to avoid solving the full energy landscape
// on the homepage. The model still computes both ribbon edges for each frame.
const aspects = [1, 4.702, 7.085, 9.256, 11.246, 13.119, 14.856, 16.454, 17.958,
  18.678, 19.282, 19.881, 20.481, 21.063, 21.618, 22.13, 22.571]
const minimumNodes = 5.12234
const turn = 2 * Math.PI
const ring: Vec3[] = Array.from({ length: 97 }, (_, i) => [Math.cos(turn * i / 96), Math.sin(turn * i / 96), 0])

export function supercoilingPreview() {
  return spatialPreview({
    slug: 'supercoiling',
    defaults: { deltaLk: -6, stiffness: 2 },
    build({ deltaLk, stiffness }, phase) {
      const fraction = phase / turn
      const index = fraction * (aspects.length - 1)
      const i = Math.min(aspects.length - 2, Math.floor(index))
      const aspect = aspects[i] + (index - i) * (aspects[i + 1] - aspects[i])
      const nodes = timelineNodes(fraction, minimumNodes)
      const { sample, ribbon } = ribbonState(nodes, aspect, deltaLk, stiffness, 192)
      const [a, b] = ribbonEdges(sample, ribbon, ribbonHalfWidth(sample))
      const rungs = Array.from({ length: 48 }, (_, i) => ({
        points: [a[4 * i], b[4 * i]], color: '#ffc46b', opacity: .7,
      }))
      return { lines: [
        { points: ring, color: '#9199ae', opacity: .3 },
        ...rungs,
        { points: [...a, a[0]], color: '#bef264' },
        { points: [...b, b[0]], color: '#b59aff' },
      ] }
    },
  })
}
