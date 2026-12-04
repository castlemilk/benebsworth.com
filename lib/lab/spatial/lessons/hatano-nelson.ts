import { ChainDiagram } from '../../../../components/lab/spatial/spectral-diagrams'
import { SPATIAL_CATALOG } from '../catalog'
import { TAU } from '../geometry'
import { chainMode, modeAt, sites } from '../shear-and-chain'
import type { SpatialLesson, Vec3 } from '../types'

const teal = '#7edecf', copper = '#ffbd79'
const start = 8 / (sites - 1)
export const lesson: SpatialLesson = {
  ...SPATIAL_CATALOG.find(entry => entry.slug === 'hatano-nelson')!,
  description: 'Complex spectrum and eigenvectors of a clean finite asymmetric hopping chain.',
  accent: teal, diagram: ChainDiagram, inspectionStart: start, cameraDistance: 7.8,
  timelineLabel: 'Animation timeline · eigenmode scan',
  defaults: { bias: 0.35, boundary: 1 },
  controls: [
    { key: 'bias', label: 'Log hopping bias g', min: -0.7, max: 0.7, step: 0.05 },
    { key: 'boundary', label: 'End bond', min: 0, max: 1, step: 1, choices: [{ label: 'Periodic ring', value: 0 }, { label: 'Open chain', value: 1 }] },
  ],
  presets: [
    { label: 'Right skin', params: { bias: 0.35, boundary: 1 } },
    { label: 'Left skin', params: { bias: -0.35, boundary: 1 } },
    { label: 'Reciprocal chain', params: { bias: 0, boundary: 1 } },
  ],
  stops: [{ label: 'Mode 1', fraction: 0 }, { label: 'Mode 9', fraction: start }, { label: 'Mode 32', fraction: 1 }],
  legend: [{ color: teal, label: 'Complex right amplitude' }, { color: copper, label: 'Site phasors' }],
  explanation: 'Each stem joins a site to its complex right amplitude. Height gives the real part and depth the imaginary part. Play scans eigenmode labels. The dashed ellipse is the continuous periodic dispersion.',
  limitation: '32 clean sites with real asymmetric nearest-neighbour hopping. The scan enumerates stationary eigenstates. Ring and open labels refer to their own quantisation conditions.',
  readouts({ bias, boundary }, fraction = start) {
    const m = chainMode(bias, Boolean(boundary), modeAt(fraction))
    const fmt = (v: number) => (Math.abs(v) < 0.0005 ? 0 : v).toFixed(3)
    return [{ label: 'Eigenvalue E/J', value: `${fmt(m.re)} ${m.im < -0.0005 ? '−' : '+'} ${fmt(Math.abs(m.im))}i` },
      { label: 'Right-density centre (site)', value: m.centre.toFixed(2) },
      { label: 'Periodic winding about zero', value: bias === 0 ? 'Point gap closed' : String(-Math.sign(bias)) }]
  },
  build({ bias, boundary }, phase) {
    const { profile } = chainMode(bias, Boolean(boundary), modeAt(phase / TAU))
    const x = (i: number) => 4.8 * (i / (sites - 1) - 0.5)
    const tips: Vec3[] = profile.map((v, i) => [x(i), 2.5 * v.re, 2.5 * v.im])
    return {
      lines: [
        { points: [[x(0), 0, 0], [x(sites - 1), 0, 0]], color: '#9199ae' },
        { points: tips, color: teal },
        ...tips.map((tip, i) => ({ points: [[x(i), 0, 0] as Vec3, tip], color: copper })),
      ],
      points: tips.map(position => ({ position, color: teal, size: 0.033 })),
    }
  },
}
