import { ShearDiagram } from '../../../../components/lab/spatial/spectral-diagrams'
import { SPATIAL_CATALOG } from '../catalog'
import { TAU, linspace } from '../geometry'
import { kelvinMode } from '../shear-and-chain'
import type { SpatialLesson, SpatialLine, Vec3 } from '../types'

const teal = '#7edecf', pale = '#bcb0ed'
export const lesson: SpatialLesson = {
  ...SPATIAL_CATALOG.find(entry => entry.slug === 'kelvin-shear')!,
  description: 'A single Fourier disturbance in two-dimensional unbounded shear.',
  accent: teal, diagram: ShearDiagram, inspectionStart: 0.5, cameraDistance: 7.8,
  defaults: { reynolds: 100, tilt: 3 },
  controls: [
    { key: 'reynolds', label: 'Shear Reynolds number', min: 10, max: 500, step: 5 },
    { key: 'tilt', label: 'Initial wavevector ratio a', min: 1, max: 5, step: 0.25 },
  ],
  presets: [{ label: 'Weak diffusion', params: { reynolds: 100, tilt: 3 } }, { label: 'Strong diffusion', params: { reynolds: 10, tilt: 3 } }],
  stops: [{ label: 'Leading wave', fraction: 0 }, { label: 'Wavevector alignment', fraction: 0.5 }, { label: 'Trailing wave', fraction: 1 }],
  legend: [{ color: teal, label: 'Vorticity height along x' }, { color: pale, label: 'Transverse mesh' }],
  explanation: 'Height is signed vorticity on a patch of the x–y plane. Watch the crests rotate and flatten. The energy curve accounts for the changing wavelength as well as viscous attenuation.',
  limitation: 'One incompressible two-dimensional Kelvin harmonic in uniform unbounded shear. The time span is twice the alignment time. A finite channel would require wall boundary conditions.',
  readouts({ tilt, reynolds }, fraction = 0.5) {
    const time = fraction * 2 * tilt, m = kelvinMode(tilt, reynolds, time)
    return [{ label: 'Shear time St', value: time.toFixed(2) }, { label: 'Transverse wavenumber / kₓ', value: m.ky.toFixed(2) }, { label: 'Kinetic energy / initial', value: m.gain.toFixed(3) }]
  },
  build({ tilt, reynolds }, phase) {
    const m = kelvinMode(tilt, reynolds, 2 * tilt * phase / TAU)
    const surface = (x: number, y: number): Vec3 => [0.69 * x, 0.93 * m.amplitude * Math.cos(x + m.ky * y), 0.69 * y]
    const lines: SpatialLine[] = []
    for (let i = 0; i <= 24; i++) {
      const y = (i / 24 - 0.5) * Math.PI * 1.6
      lines.push({ points: linspace(67, u => surface((2 * u - 1) * Math.PI, y)), color: teal, opacity: 0.84 })
    }
    for (let i = 0; i <= 20; i++) {
      const x = (2 * i / 20 - 1) * Math.PI
      lines.push({ points: linspace(85, u => surface(x, (u - 0.5) * Math.PI * 1.6)), color: pale, opacity: 0.58 })
    }
    return { lines }
  },
}
