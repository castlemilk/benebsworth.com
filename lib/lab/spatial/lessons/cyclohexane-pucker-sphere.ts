import { CyclohexanePuckerSphereDiagram } from '../../../../components/lab/spatial/diagrams/cyclohexane-pucker-sphere'
import { TAU } from '../geometry'
import type { SpatialStill } from '../graduate-studies'
import {
  DEG,
  HALF_CHAIR_COLATITUDE,
  LANDMARKS,
  axialAtNorthIsTop,
  literatureEnergy,
  puckerState,
} from '../models/cyclohexane-pucker-sphere'
import type { SpatialLesson, SpatialLine, SpatialPoint, SpatialSurface, Vec3 } from '../types'

const ROSE = '#f472b6'
const SILVER = '#dce6f5'
const AMBER = '#ffc46b'
const TEAL = '#4ce0c6'
const SKY = '#7dd3fc'
const VIOLET = '#c4b5fd'

const START = 1

/**
 * World frame: right-handed, +Y up.
 *
 * The puckering sphere sits on the left with its polar axis along +Y, so the θ = 0 chair is the
 * top pole and the inverted chair the bottom one. Its radius is drawn as 1.65 world units per
 * ångström of Q. Seen from above the pole, φ increases counter-clockwise; the meridian φ = 90°
 * is turned towards the default camera.
 *
 * The ring sits on the right at 0.6 world units per ångström with its Cremer-Pople mean plane
 * horizontal and its axis n along +Y. Seen from above, the carbons are numbered clockwise, as the
 * definition of n requires. Both maps are proper rotations followed by a shift. The sphere is set
 * 0.55 towards the default camera and the ring 0.55 away, so the two sit level in the 3D view.
 */
export const SPHERE_CENTRE: Vec3 = [-1.5, 0, 0.55]
export const SPHERE_SCALE = 1.65
export const RING_CENTRE: Vec3 = [1.5, 0, -0.55]
export const RING_SCALE = 0.6
/** World azimuth (from +X towards +Z) of the φ = 0 meridian. */
const PHI_ZERO_AZIMUTH = 122 * DEG
/** In-plane turn of the ring about its axis. */
const RING_TURN = -40 * DEG
/** Drawn length of a substituent bond, Å (a C-H bond is 1.1 Å). */
const BOND_DRAWN = 1.1

/** Unit direction of the sphere point (θ, φ), both in degrees. */
export function sphereDirection(thetaDeg: number, phiDeg: number): Vec3 {
  const theta = thetaDeg * DEG
  const azimuth = PHI_ZERO_AZIMUTH - phiDeg * DEG
  return [Math.sin(theta) * Math.cos(azimuth), Math.cos(theta), Math.sin(theta) * Math.sin(azimuth)]
}

const onSphere = (thetaDeg: number, phiDeg: number, radius: number): Vec3 => {
  const d = sphereDirection(thetaDeg, phiDeg)
  return [SPHERE_CENTRE[0] + radius * d[0], SPHERE_CENTRE[1] + radius * d[1], SPHERE_CENTRE[2] + radius * d[2]]
}

/** Model frame of the ring (z along n, atom 1 on +y) to the world. */
export function ringToWorld([x, y, z]: Vec3): Vec3 {
  const rx = Math.cos(RING_TURN) * x - Math.sin(RING_TURN) * y
  const ry = Math.sin(RING_TURN) * x + Math.cos(RING_TURN) * y
  return [RING_CENTRE[0] + RING_SCALE * rx, RING_CENTRE[1] + RING_SCALE * z, RING_CENTRE[2] - RING_SCALE * ry]
}

const signed = (value: number, digits: number) => {
  const clean = Math.abs(value) < 0.5 * Math.pow(10, -digits) ? 0 : value
  return `${clean < 0 ? '−' : '+'}${Math.abs(clean).toFixed(digits)}`
}

const degrees = (value: number) => `${Number(value.toFixed(1))}°`

export const lesson: SpatialLesson = {
  slug: 'cyclohexane-pucker-sphere',
  blogSlug: 'a-six-membered-ring-flips-across-a-sphere-of-shapes',
  title: 'Cyclohexane on the puckering sphere',
  category: 'chemistry',
  description:
    'Steer a six-membered ring over the Cremer-Pople sphere: chairs at the poles, boats and twist-boats round the equator, and the half-chair pass 50.8° from the pole.',
  accent: ROSE,
  diagram: CyclohexanePuckerSphereDiagram,
  cameraDistance: 9.5,
  inspectionStart: START,
  timelineLabel: 'Animation timeline · down the meridian from the θ = 0° chair (0) to the shape set by the sliders (1)',
  defaults: { theta: 50.8, phi: 90, Q: 0.625 },
  controls: [
    { key: 'theta', label: 'Colatitude θ: 0° chair, 90° equator, 180° inverted chair', min: 0, max: 180, step: 0.1, unit: '°' },
    { key: 'phi', label: 'Phase φ: which atoms carry the pucker', min: 0, max: 360, step: 1, unit: '°' },
    { key: 'Q', label: 'Total puckering amplitude Q', min: 0.3, max: 0.9, step: 0.001, unit: 'Å' },
  ],
  presets: [
    { label: 'Chair at the pole', params: { theta: 0, phi: 90, Q: 0.625 } },
    { label: 'Half-chair, top of the barrier', params: { theta: 50.8, phi: 90, Q: 0.625 } },
    { label: 'Twist-boat at Q = 0.838 Å', params: { theta: 90, phi: 90, Q: 0.838 } },
    { label: 'Boat at Q = 0.833 Å', params: { theta: 90, phi: 0, Q: 0.833 } },
  ],
  stops: [
    { label: 'Chair at the pole', fraction: 0 },
    { label: 'Halfway down', fraction: 0.5 },
    { label: 'Shape set by the sliders', fraction: START },
  ],
  legend: [
    { color: ROSE, label: 'Shape on stage: its point on the sphere, the path from the θ = 0° chair, and carbon C1' },
    { color: SILVER, label: 'Carbon ring, mean plane and height of each carbon; sphere grid and the 12 envelopes' },
    { color: AMBER, label: 'Bonds that are axial in the θ = 0° chair' },
    { color: TEAL, label: 'Bonds that are equatorial in the θ = 0° chair' },
    { color: SKY, label: 'Energy minima: 2 chairs at the poles, 6 twist-boats on the equator' },
    { color: VIOLET, label: 'Transition states: 12 half-chairs at 50.8° and 129.2°, 6 boats on the equator' },
  ],
  explanation:
    'The six heights of the ring carbons above their mean plane have three free components, and Cremer and Pople write them as spherical coordinates: a radius Q, a colatitude θ and a phase φ. The sphere on the left is drawn with radius Q and carries all 38 named shapes. The ring on the right is the carbon skeleton at the rose point, with 1.53 Å bonds and C-C-C angles as close to tetrahedral as that pucker allows. Each carbon keeps one amber and one teal bond: amber stands on the ring axis in the θ = 0° chair and lies out to the side in the θ = 180° chair, and teal does the reverse.',
  limitation:
    'This is geometry, not an energy surface. The energies shown are literature values attached to the landmarks. A real ring changes Q along the way (the electron-diffraction chair works out at Q = 0.573 Å), stretches its bonds slightly, and relaxes torsions and hydrogen contacts that the least-angle-strain skeleton ignores. Half-chair and envelope latitudes follow the Cremer-Pople definition on a regular hexagonal projection.',
  readouts(params, fraction = START) {
    const state = puckerState({ theta: params.theta, phi: params.phi, Q: params.Q }, fraction)
    const landmark = state.nearest.landmark
    const where = state.onLandmark
      ? `${landmark.name} · ${literatureEnergy(landmark.kind)}`
      : `${state.nearest.distanceDeg.toFixed(1)}° of arc from the ${landmark.name} · no literature value between landmarks`
    return [
      {
        label: 'Shape on the sphere at this frame',
        value: `θ = ${degrees(state.thetaDeg)} · φ = ${degrees(state.phiDeg)} · Q = ${state.Q.toFixed(3)} Å (q₂ = ${state.q2.toFixed(3)} Å, q₃ = ${signed(state.q3, 3)} Å)`,
      },
      { label: 'Nearest landmark and its literature energy', value: where },
      {
        label: 'Heights z₁ to z₆ above the mean plane',
        value: `${state.z.map(value => signed(value, 3)).join(', ')} Å`,
      },
      {
        label: 'C–C–C angles · C1 bonds from the ring axis (axial 0°, equatorial 70.5°)',
        value: `${state.angleMinDeg.toFixed(1)}° to ${state.angleMaxDeg.toFixed(1)}° · amber ${(state.bonds.topTilt[0] / DEG).toFixed(1)}°, teal ${(state.bonds.bottomTilt[0] / DEG).toFixed(1)}°`,
      },
    ]
  },
  build(params, phase) {
    // The workbench passes phase = 2π at the entry frame; keep fraction = 1 exact there.
    const fraction = Math.abs(phase - TAU) < 1e-12 ? 1 : Math.min(1, Math.max(0, phase / TAU))
    const state = puckerState({ theta: params.theta, phi: params.phi, Q: params.Q }, fraction)
    const radius = SPHERE_SCALE * state.Q

    const lines: SpatialLine[] = []
    const points: SpatialPoint[] = []
    const surfaces: SpatialSurface[] = []

    // 1. The sphere: a faint body, six great circles through the poles, the equator and the two pass latitudes.
    const bands = 8
    const sectors = 16
    const body: Vec3[] = []
    const bodyIndices: number[] = []
    for (let i = 0; i <= bands; i++) for (let k = 0; k < sectors; k++) body.push(onSphere((180 * i) / bands, (360 * k) / sectors, radius))
    for (let i = 0; i < bands; i++) {
      for (let k = 0; k < sectors; k++) {
        const a = i * sectors + k
        const b = i * sectors + ((k + 1) % sectors)
        const c = (i + 1) * sectors + k
        const d = (i + 1) * sectors + ((k + 1) % sectors)
        bodyIndices.push(a, c, b, b, c, d)
      }
    }
    surfaces.push({ vertices: body, indices: bodyIndices, color: SILVER, opacity: 0.07 })

    for (let k = 0; k < 6; k++) {
      const circle: Vec3[] = []
      for (let i = 0; i <= 48; i++) {
        const angle = (360 * i) / 48
        circle.push(angle <= 180 ? onSphere(angle, 30 * k, radius) : onSphere(360 - angle, 30 * k + 180, radius))
      }
      lines.push({ points: circle, color: SILVER, opacity: 0.2 })
    }
    const pass = HALF_CHAIR_COLATITUDE / DEG
    for (const [latitude, opacity] of [[90, 0.62], [pass, 0.3], [180 - pass, 0.3]]) {
      const parallel: Vec3[] = []
      for (let i = 0; i <= 72; i++) parallel.push(onSphere(latitude, 5 * i, radius))
      lines.push({ points: parallel, color: SILVER, opacity })
    }
    lines.push({ points: [onSphere(0, 0, radius + 0.22), onSphere(180, 0, radius + 0.22)], color: SILVER, opacity: 0.35 })

    // 2. The 38 landmarks: minima in sky, transition states in violet, envelopes as small silver marks.
    for (const landmark of LANDMARKS) {
      const position = onSphere(landmark.thetaDeg, landmark.phiDeg, radius)
      if (landmark.role === 'minimum') points.push({ position, color: SKY, size: landmark.kind === 'chair' ? 0.085 : 0.062 })
      else if (landmark.role === 'transition state') points.push({ position, color: VIOLET, size: 0.062 })
      else points.push({ position, color: SILVER, size: 0.034 })
    }

    // 3. The path: travelled part of the meridian bright, the rest of the way to the target faint.
    const travelled: Vec3[] = []
    const steps = 40
    for (let i = 0; i <= steps; i++) travelled.push(onSphere((state.thetaDeg * i) / steps, state.phiDeg, radius * 1.004))
    lines.push({ points: travelled, color: ROSE, opacity: 1 })
    for (let i = 1; i < 5; i++) points.push({ position: onSphere((state.thetaDeg * i) / 5, state.phiDeg, radius * 1.004), color: ROSE, size: 0.032 })
    if (state.target.thetaDeg - state.thetaDeg > 0.05) {
      const ahead: Vec3[] = []
      for (let i = 0; i <= steps; i++) {
        ahead.push(onSphere(state.thetaDeg + ((state.target.thetaDeg - state.thetaDeg) * i) / steps, state.phiDeg, radius * 1.004))
      }
      lines.push({ points: ahead, color: ROSE, opacity: 0.32 })
    }
    const here = onSphere(state.thetaDeg, state.phiDeg, radius)
    lines.push({ points: [SPHERE_CENTRE, here], color: ROSE, opacity: 0.75 })
    points.push({ position: here, color: ROSE, size: 0.1 })

    // 4. The ring: mean plane, heights, carbon skeleton and the two bonds on every carbon.
    const carbons = state.ring.positions.map(ringToWorld)
    const planeRadius = 1.45
    const plane: Vec3[] = []
    for (let i = 0; i <= 48; i++) {
      const angle = (TAU * i) / 48
      plane.push(ringToWorld([planeRadius * Math.cos(angle), planeRadius * Math.sin(angle), 0]))
    }
    lines.push({ points: plane, color: SILVER, opacity: 0.24 })
    lines.push({ points: [ringToWorld([0, 0, -1.9]), ringToWorld([0, 0, 1.9])], color: SILVER, opacity: 0.3 })
    state.ring.positions.forEach((position, j) => {
      lines.push({ points: [ringToWorld([position[0], position[1], 0]), carbons[j]], color: SILVER, opacity: 0.5 })
    })
    lines.push({ points: [...carbons, carbons[0]], color: SILVER, opacity: 1 })
    const centre = ringToWorld([0, 0, 0])
    const sheet: number[] = []
    for (let j = 0; j < 6; j++) sheet.push(0, 1 + j, 1 + ((j + 1) % 6))
    surfaces.push({ vertices: [centre, ...carbons], indices: sheet, color: SILVER, opacity: 0.16 })

    state.ring.positions.forEach((position, j) => {
      const tip = (bond: Vec3) => ringToWorld([position[0] + BOND_DRAWN * bond[0], position[1] + BOND_DRAWN * bond[1], position[2] + BOND_DRAWN * bond[2]])
      const top = tip(state.bonds.top[j])
      const bottom = tip(state.bonds.bottom[j])
      const topColor = axialAtNorthIsTop(j) ? AMBER : TEAL
      const bottomColor = axialAtNorthIsTop(j) ? TEAL : AMBER
      lines.push({ points: [carbons[j], top], color: topColor, opacity: 0.96 })
      lines.push({ points: [carbons[j], bottom], color: bottomColor, opacity: 0.96 })
      points.push({ position: top, color: topColor, size: 0.05 })
      points.push({ position: bottom, color: bottomColor, size: 0.05 })
      points.push({ position: carbons[j], color: j === 0 ? ROSE : SILVER, size: j === 0 ? 0.095 : 0.075 })
    })

    return { lines, surfaces, points }
  },
}

export const stills: SpatialStill[] = [
  { name: 'half-chair-on-the-flip-path', kind: 'scene', fraction: START, view: 'perspective' },
  { name: 'twist-boat-on-the-equator', kind: 'scene', params: { theta: 90, phi: 90, Q: 0.838 }, fraction: START, view: 'perspective' },
  { name: 'flip-energies-and-heights', kind: 'plate', fraction: START },
]
