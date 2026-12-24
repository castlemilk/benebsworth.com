import type { Mark, Study } from './definition'
import type { Vec3 } from './engraving'
import {
  box3D,
  cylinder3D,
  extrudedPrism3D,
  geodesicSphere3D,
  parametricSurface3D,
  renderScene3D,
  revolvedSolid3D,
  sphere3D,
  sweptTube3D,
  type Dot3D,
  type Face3D,
  type Wire3D,
} from './realism'

const { PI, cos, sin, max } = Math
const tau = 2 * PI
const STUDIO = { creaseMode: 'crease' as const, shadow: false, specularRim: true, contrast: 'high' as const }

function worldStudy(
  id: string,
  title: string,
  category: Study['category'],
  tags: string[],
  aliases: string[],
  description: string,
  basis: string,
  [label, minV, initial, maxV]: [string, number, number, number],
  draw: (n: number) => Mark[],
): Study {
  return {
    id,
    title,
    category,
    provenance: 'illustrative',
    description,
    basis,
    tags: ['scifi', 'futuristic', 'megastructure', 'realistic', 'studio-3d', ...tags],
    aliases,
    parameters: [{ key: 'detail', label, min: minV, max: maxV, step: 1, initial }],
    model: ({ detail }) => ({ marks: draw(detail) }),
  }
}

// 1. Bishop Ring Open-Air Spinning Orbital Habitat (paired with 3D model!)
function bishopRingHabitat(bridges: number): Mark[] {
  const faces: Face3D[] = [
    ...revolvedSolid3D([[58, -14], [64, -14], [64, 14], [58, 14]], 24, { role: 'ink', accentBand: (i) => i === 1 }),
  ]
  const wires: Wire3D[] = []
  for (let i = 0; i < bridges; i++) {
    const a = (tau * i) / bridges
    wires.push({ pts: [[58 * cos(a), -14, 58 * sin(a)], [58 * cos(a), 14, 58 * sin(a)]], role: 'accent', stroke: 'fine' })
  }
  return renderScene3D({ faces, wires }, { ...STUDIO, yaw: 0.48, pitch: 0.54 })
}

// 2. Bernal Sphere Rotating Orbital Habitat & Solar Mirrors (paired with 3D model!)
function bernalSphereHabitat(petals: number): Mark[] {
  const faces: Face3D[] = [
    ...geodesicSphere3D([0, 0, 0], 30, 1, { role: 'ink' }),
    ...cylinder3D([0, -56, 0], [0, 56, 0], 6, 6, 10, { role: 'accent' }),
    // Outer agricultural torus ring
    ...sweptTube3D((t) => [54 * cos(t * tau), 0, 54 * sin(t * tau)], () => 4.2, 24, 6, { closed: true, role: 'accent' }),
  ]
  for (let i = 0; i < petals; i++) {
    const a = (tau * i) / petals
    const a2 = a + (tau / petals) * 0.72
    faces.push({
      verts: [
        [24 * cos(a), 42, 24 * sin(a)],
        [56 * cos(a), 54, 56 * sin(a)],
        [56 * cos(a2), 54, 56 * sin(a2)],
        [24 * cos(a2), 42, 24 * sin(a2)],
      ],
      role: i % 2 === 0 ? 'accent' : 'ink',
      edge: 'fine',
    })
  }
  return renderScene3D({ faces }, { ...STUDIO, yaw: 0.5, pitch: 0.34 })
}

// 3. Kalpana One Stubby Low-Aspect Rotating Station
function kalpanaOneStation(ribs: number): Mark[] {
  const faces: Face3D[] = [
    ...revolvedSolid3D([[0, -24], [48, -24], [52, -16], [52, 16], [48, 24], [0, 24]], 18, { role: 'ink', accentBand: (i) => i === 2 }),
    ...cylinder3D([0, -44, 0], [0, 44, 0], 8, 8, 10, { role: 'accent' }),
  ]
  const wires: Wire3D[] = []
  for (let i = 0; i < ribs; i++) {
    const a = (tau * i) / ribs
    wires.push({ pts: [[53 * cos(a), -16, 53 * sin(a)], [53 * cos(a), 16, 53 * sin(a)]], role: 'accent', stroke: 'fine' })
  }
  return renderScene3D({ faces, wires }, { ...STUDIO, yaw: 0.52, pitch: 0.38 })
}

// 4. Lofstrom Orbital Launch Loop Magnetic Track
function lofstromLaunchLoop(anchors: number): Mark[] {
  const faces: Face3D[] = [
    ...geodesicSphere3D([0, -68, 0], 54, 1, { hemisphere: true, role: 'ink' }),
    ...sweptTube3D((t) => [-76 + 152 * t, -8 + 46 * sin(t * PI), 0], () => 3.6, 22, 6, { role: 'accent' }),
  ]
  const wires: Wire3D[] = []
  for (let i = 0; i < anchors; i++) {
    const t = 0.1 + (0.8 * i) / max(1, anchors - 1)
    const x = -76 + 152 * t
    const y = -8 + 46 * sin(t * PI)
    wires.push({ pts: [[x, y, 0], [x * 0.72, -32, 0]], role: 'ink', stroke: 'hairline', dash: 'dashed' })
  }
  return renderScene3D({ faces, wires }, { ...STUDIO, yaw: 0.38, pitch: 0.22 })
}

// 5. StarTram Maglev Mountain-Slope Orbital Launcher
function startramMaglevTube(pylons: number): Mark[] {
  const faces: Face3D[] = [
    ...sweptTube3D((t) => [-74 + 148 * t, -34 + 86 * t * t, 0], () => 5.5, 18, 6, { role: 'accent' }),
  ]
  for (let i = 0; i < pylons; i++) {
    const t = (i + 0.5) / pylons
    const x = -74 + 148 * t
    const y = -34 + 86 * t * t
    faces.push(...cylinder3D([x, -42, 0], [x, y - 4, 0], 4, 2.5, 6, { role: 'ink' }))
  }
  return renderScene3D({ faces }, { ...STUDIO, yaw: 0.44, pitch: 0.24, shadow: true })
}

// 6. Dyson–Harrop Solar-Wind Power Wire Satellite
function dysonHarropSatellite(receivers: number): Mark[] {
  const faces: Face3D[] = [
    ...sweptTube3D((t) => [42 * cos(t * tau), 0, 42 * sin(t * tau)], () => 2.5, 22, 5, { closed: true, role: 'accent' }),
    ...revolvedSolid3D([[4, 24], [34, 48], [34, 52], [4, 28]], 14, { role: 'ink' }),
    ...sphere3D([0, -48, 0], 14, 14, 14, 10, 6, { role: 'accent', cull: true }),
  ]
  const wires: Wire3D[] = []
  for (let i = 0; i < receivers; i++) {
    const a = (tau * i) / receivers
    wires.push({ pts: [[42 * cos(a), 0, 42 * sin(a)], [0, 36, 0]], role: 'accent', stroke: 'hairline' })
  }
  return renderScene3D({ faces, wires }, { ...STUDIO, yaw: 0.46, pitch: 0.32 })
}

// 7. Alderson Disk Stellar-Scale Planetary Platter
function aldersonDiskPlatter(rings: number): Mark[] {
  const faces: Face3D[] = [
    ...revolvedSolid3D([[24, -6], [76, -6], [76, 6], [24, 6]], 24, { role: 'ink', accentBand: (i) => i === 0 || i === 2 }),
    ...sphere3D([0, 12, 0], 12, 12, 12, 10, 6, { role: 'accent', cull: true }),
  ]
  const wires: Wire3D[] = []
  for (let i = 1; i <= rings; i++) {
    const r = 28 + (44 * i) / (rings + 1)
    wires.push({ pts: Array.from({ length: 25 }, (_, k): Vec3 => [r * cos((tau * k) / 24), 7, r * sin((tau * k) / 24)]), role: 'accent', stroke: 'hairline', closed: true })
  }
  return renderScene3D({ faces, wires }, { ...STUDIO, yaw: 0.42, pitch: 0.48 })
}

// 8. Topopolis Braided Cosmic Habitat Tube
function topopolisHabitatTube(windings: number): Mark[] {
  const faces: Face3D[] = [
    ...sphere3D([0, 0, 0], 14, 14, 14, 10, 6, { role: 'accent', cull: true }),
    ...sweptTube3D(
      (t) => {
        const a = t * tau * 2
        const b = t * tau * windings
        const R = 52 + 16 * cos(b)
        return [R * cos(a), 18 * sin(b), R * sin(a)]
      },
      () => 4.6,
      54,
      6,
      { closed: true, role: 'ink', accentEvery: 6 },
    ),
  ]
  return renderScene3D({ faces }, { ...STUDIO, yaw: 0.45, pitch: 0.46 })
}

// 9. Globus Cassus Inverted Hollow-Planet Megastructure
function globusCassusHollow(facesDiv: number): Mark[] {
  const sub = facesDiv <= 1 ? 0 : 1
  const faces: Face3D[] = [
    ...geodesicSphere3D([0, 0, 0], 54, sub, { role: 'ink', accentEvery: 4 }),
    ...cylinder3D([0, -72, 0], [0, 72, 0], 6, 6, 8, { role: 'accent' }),
  ]
  return renderScene3D({ faces }, { ...STUDIO, yaw: 0.52, pitch: 0.32 })
}

// 10. Banks Orbital Mega-Ring Equatorial Arc
function banksOrbitalArc(spokes: number): Mark[] {
  const faces = parametricSurface3D(
    (u, v) => {
      const a = -1.1 + 2.2 * u
      const r = 74
      return [r * cos(a), (v - 0.5) * 18, r * sin(a)]
    },
    18,
    4,
    { accentFn: (_, v) => v < 0.2 || v > 0.8, edge: 'fine' },
  )
  const wires: Wire3D[] = []
  for (let i = 0; i < spokes; i++) {
    const a = -0.95 + (1.9 * i) / max(1, spokes - 1)
    wires.push({ pts: [[74 * cos(a), -9, 74 * sin(a)], [74 * cos(a), 9, 74 * sin(a)]], role: 'accent', stroke: 'hairline' })
  }
  return renderScene3D({ faces, wires }, { ...STUDIO, yaw: 0.85, pitch: 0.36 })
}

// 11. Project Daedalus Interstellar Fusion Pellet Bell
function daedalusFusionShip(tanks: number): Mark[] {
  const faces: Face3D[] = [
    ...revolvedSolid3D([[36, -64], [18, -32], [8, -20], [10, 56], [28, 66]], 16, { role: 'ink', accentBand: (i) => i === 0 }),
  ]
  for (let i = 0; i < tanks; i++) {
    const a = (tau * i) / tanks
    faces.push(...sphere3D([22 * cos(a), 14, 22 * sin(a)], 11, 11, 11, 8, 5, { role: 'accent', cull: true }))
  }
  return renderScene3D({ faces }, { ...STUDIO, yaw: 0.52, pitch: 0.28 })
}

// 12. Project Orion Nuclear Pulse Pusher-Plate Ship
function projectOrionPusher(absorbers: number): Mark[] {
  const faces: Face3D[] = [
    ...revolvedSolid3D([[0, 68], [26, 46], [28, 0], [22, -16]], 14, { role: 'ink', accentBand: (i) => i === 0 }),
    ...cylinder3D([0, -56, 0], [0, -48, 0], 42, 42, 16, { role: 'accent', capRole: 'accent' }),
  ]
  for (let i = 0; i < absorbers; i++) {
    const a = (tau * i) / absorbers
    faces.push(...cylinder3D([18 * cos(a), -16, 18 * sin(a)], [26 * cos(a), -48, 26 * sin(a)], 4, 4, 6, { role: i % 2 === 0 ? 'accent' : 'ink' }))
  }
  return renderScene3D({ faces }, { ...STUDIO, yaw: 0.46, pitch: 0.26 })
}

// 13. Antimatter Pion-Beam Magnetic Nozzle Core
function antimatterPionCore(coils: number): Mark[] {
  const faces: Face3D[] = [
    ...cylinder3D([-66, 0, 0], [-14, 0, 0], 14, 14, 12, { role: 'ink', capRole: 'accent' }),
    ...sphere3D([12, 0, 0], 8, 8, 8, 8, 5, { role: 'accent', cull: true }),
  ]
  for (let i = 0; i < coils; i++) {
    const x = -4 + (62 * i) / max(1, coils - 1)
    const r = 20 + 24 * (i / max(1, coils - 1))
    faces.push(...sweptTube3D((t) => [x, r * cos(t * tau), r * sin(t * tau)], () => 3, 18, 5, { closed: true, role: i % 2 === 0 ? 'accent' : 'ink' }))
  }
  return renderScene3D({ faces }, { ...STUDIO, yaw: 0.56, pitch: 0.3 })
}

// 14. Interstellar Cryo-Vault Seedship Spindle
function interstellarSeedship(pods: number): Mark[] {
  const faces: Face3D[] = [
    ...cylinder3D([-74, 0, 0], [68, 0, 0], 5, 5, 8, { role: 'ink' }),
    ...revolvedSolid3D([[0, 82], [28, 66], [24, 62]], 14, { axis: 'x', role: 'accent' }),
    ...revolvedSolid3D([[8, -74], [22, -88]], 12, { axis: 'x', role: 'accent' }),
  ]
  for (let i = 0; i < pods; i++) {
    const x = -46 + (92 * Math.floor(i / 2)) / max(1, Math.floor(pods / 2))
    const a = (tau * i) / pods
    faces.push(...cylinder3D([x - 8, 18 * cos(a), 18 * sin(a)], [x + 8, 18 * cos(a), 18 * sin(a)], 7, 7, 8, { role: i % 2 === 0 ? 'ink' : 'accent' }))
  }
  return renderScene3D({ faces }, { ...STUDIO, yaw: 0.56, pitch: 0.32 })
}

// 15. Orbital Solar-Power Satellite (SPS) Microwave Rectenna
function orbitalSolarPowerSat(bays: number): Mark[] {
  const faces: Face3D[] = [
    ...cylinder3D([0, 0, -4], [0, 0, 4], 20, 20, 14, { role: 'accent' }),
  ]
  for (let i = 0; i < bays; i++) {
    const x = 32 + i * 20
    faces.push(
      ...box3D([x, 0, 0], [16, 38, 2.5], { role: i % 2 === 0 ? 'ink' : 'accent' }),
      ...box3D([-x, 0, 0], [16, 38, 2.5], { role: i % 2 === 0 ? 'ink' : 'accent' }),
    )
  }
  return renderScene3D({ faces }, { ...STUDIO, yaw: 0.56, pitch: 0.36 })
}

// 16. Venus Cloud-Envelope Floating Aerostat Gondola
function venusCloudGondola(straps: number): Mark[] {
  const faces: Face3D[] = [
    ...sphere3D([0, 22, 0], 48, 24, 24, 14, 8, { role: 'ink', cull: true }),
    ...box3D([0, -28, 0], [34, 14, 18], { role: 'accent' }),
  ]
  const wires: Wire3D[] = []
  for (let i = 0; i < straps; i++) {
    const x = -28 + (56 * i) / max(1, straps - 1)
    wires.push({ pts: [[x, 12, 16], [x * 0.5, -21, 9]], role: 'accent', stroke: 'hairline' })
    wires.push({ pts: [[x, 12, -16], [x * 0.5, -21, -9]], role: 'ink', stroke: 'hairline' })
  }
  return renderScene3D({ faces, wires }, { ...STUDIO, yaw: 0.52, pitch: 0.24 })
}

// 17. Titan Liquid-Methane Lake Exploration Submarine
function titanMethaneSub(fins: number): Mark[] {
  const faces: Face3D[] = [
    ...revolvedSolid3D([[0, -74], [14, -56], [18, 38], [10, 68], [0, 76]], 14, { axis: 'x', role: 'ink', accentBand: (i) => i === 0 || i === 3 }),
    ...box3D([-18, 22, 0], [28, 16, 6], { role: 'accent' }),
  ]
  for (let i = 0; i < fins; i++) {
    const a = (tau * i) / fins
    faces.push({
      verts: [[46, 12 * cos(a), 12 * sin(a)], [64, 28 * cos(a), 28 * sin(a)], [72, 22 * cos(a), 22 * sin(a)], [64, 8 * cos(a), 8 * sin(a)]],
      role: 'accent',
      edge: 'fine',
    })
  }
  return renderScene3D({ faces }, { ...STUDIO, yaw: 0.54, pitch: 0.28 })
}

// 18. Europa Nuclear Cryo-Melt Ice-Penetrating Probe
function europaMeltProbe(coils: number): Mark[] {
  const faces: Face3D[] = [
    ...revolvedSolid3D([[0, -68], [14, -44], [16, 48], [10, 62]], 14, { role: 'ink', accentBand: (i) => i === 0 }),
  ]
  const wires: Wire3D[] = [
    { pts: [[0, 62, 0], [0, 86, 0]], role: 'accent', stroke: 'fine', dash: 'dashed' },
  ]
  for (let i = 0; i < coils; i++) {
    const y = -36 + (74 * i) / max(1, coils - 1)
    wires.push({ pts: Array.from({ length: 15 }, (_, k): Vec3 => [18 * cos((tau * k) / 14), y, 18 * sin((tau * k) / 14)]), role: 'accent', stroke: 'hairline', closed: true })
  }
  return renderScene3D({ faces, wires }, { ...STUDIO, yaw: 0.44, pitch: 0.22 })
}

// 19. Lunar Far-Side Crater Radio-Telescope Dish
function lunarCraterRadioDish(cables: number): Mark[] {
  const faces: Face3D[] = [
    ...revolvedSolid3D([[0, -28], [26, -24], [52, -8], [66, 14], [74, 10], [74, 0]], 18, { role: 'ink', accentBand: (i) => i <= 2 }),
    ...box3D([0, 32, 0], [12, 10, 12], { role: 'accent' }),
  ]
  const wires: Wire3D[] = []
  for (let i = 0; i < cables; i++) {
    const a = (tau * i) / cables
    wires.push({ pts: [[66 * cos(a), 14, 66 * sin(a)], [0, 32, 0]], role: 'accent', stroke: 'fine' })
  }
  return renderScene3D({ faces, wires }, { ...STUDIO, yaw: 0.46, pitch: 0.46 })
}

// 20. Spun-Hollow Asteroid Interior Cylinder Colony
function asteroidCylinderColony(rings: number): Mark[] {
  const faces: Face3D[] = [
    ...revolvedSolid3D([[34, -56], [42, -22], [38, 18], [44, 48], [32, 62]], 14, { axis: 'x', sweep: tau * 0.65, startAngle: 0.5, cutRole: 'accent' }),
  ]
  for (let i = 0; i < rings; i++) {
    const x = -36 + (72 * i) / max(1, rings - 1)
    faces.push(...sweptTube3D((t) => [x, 22 * cos(t * tau), 22 * sin(t * tau)], () => 3, 16, 5, { closed: true, role: 'accent' }))
  }
  return renderScene3D({ faces }, { ...STUDIO, yaw: 0.56, pitch: 0.3 })
}

// 21. Lagrange L1 Planetary Sunshade Fresnel Swarm
function lagrangeSunshadeSwarm(tiles: number): Mark[] {
  const faces: Face3D[] = []
  const hex = (cx: number, cy: number, r: number): Array<[number, number]> =>
    Array.from({ length: 6 }, (_, i) => [cx + r * cos((tau * i) / 6), cy + r * sin((tau * i) / 6)])
  for (let q = -tiles; q <= tiles; q++) {
    for (let s = -tiles; s <= tiles; s++) {
      if (Math.abs(q + s) > tiles) continue
      const cx = 24 * (q + s * 0.5)
      const cy = 24 * (s * 0.866)
      faces.push(...extrudedPrism3D(hex(cx, cy, 11), -1.5, 1.5, { axis: 'z', role: (q + s) % 2 === 0 ? 'accent' : 'ink' }))
    }
  }
  return renderScene3D({ faces }, { ...STUDIO, yaw: 0.54, pitch: 0.34 })
}

// 22. Phobos Monolith Orbital Tether Depot
function phobosTetherDepot(arms: number): Mark[] {
  const faces: Face3D[] = [
    ...geodesicSphere3D([0, 0, 0], 34, 1, { role: 'ink' }),
    ...box3D([0, 42, 0], [10, 26, 10], { role: 'accent' }),
  ]
  const wires: Wire3D[] = []
  for (let i = 0; i < arms; i++) {
    const a = (tau * i) / arms
    wires.push({ pts: [[34 * cos(a), 0, 34 * sin(a)], [72 * cos(a), -24, 72 * sin(a)]], role: i % 2 === 0 ? 'accent' : 'ink', stroke: 'fine' })
  }
  return renderScene3D({ faces, wires }, { ...STUDIO, yaw: 0.48, pitch: 0.3 })
}

// 23. Interstellar Laser-Relay Beacon Buoy
function interstellarBeaconBuoy(antennas: number): Mark[] {
  const faces: Face3D[] = [
    ...revolvedSolid3D([[0, -54], [22, -24], [24, 24], [0, 54]], 10, { role: 'ink', accentBand: (i) => i === 1 }),
  ]
  const dots: Dot3D[] = [{ pt: [0, 58, 0], radius: 4, role: 'accent' }]
  const wires: Wire3D[] = []
  for (let i = 0; i < antennas; i++) {
    const a = (tau * i) / antennas
    wires.push({ pts: [[22 * cos(a), 0, 22 * sin(a)], [58 * cos(a), 18 * (i % 2 === 0 ? 1 : -1), 58 * sin(a)]], role: 'accent', stroke: 'fine' })
  }
  return renderScene3D({ faces, wires, dots }, { ...STUDIO, yaw: 0.5, pitch: 0.28 })
}

// 24. Black-Hole Halo-Drive Gravitational Slingshot Mirror
function blackHoleHaloDrive(rays: number): Mark[] {
  const faces: Face3D[] = [
    ...sphere3D([0, 0, 0], 20, 20, 20, 12, 8, { role: 'ink', cull: true }),
    ...sweptTube3D((t) => [44 * cos(t * tau), 0, 44 * sin(t * tau)], () => 2.5, 24, 5, { closed: true, role: 'accent' }),
  ]
  const wires: Wire3D[] = []
  for (let i = 0; i < rays; i++) {
    const z = -22 + (44 * i) / max(1, rays - 1)
    wires.push({
      pts: [[-66, 0, z], [-28, 0, z * 0.9], [0, 28, z * 0.5], [32, 18, z * 0.2], [-66, 12, -z]],
      role: i % 2 === 0 ? 'accent' : 'ink',
      stroke: 'hairline',
    })
  }
  return renderScene3D({ faces, wires }, { ...STUDIO, yaw: 0.52, pitch: 0.44 })
}

// 25. Bussard Magnetic Funnel Ramscoop Collector
function bussardFunnelCollector(rings: number): Mark[] {
  const faces: Face3D[] = [
    ...revolvedSolid3D([[6, 56], [14, 34], [8, 12]], 12, { axis: 'x', role: 'accent' }),
  ]
  const wires: Wire3D[] = []
  for (let i = 0; i < rings; i++) {
    const t = i / max(1, rings - 1)
    const x = 10 - 78 * t
    const r = 10 + 48 * t * t
    wires.push({ pts: Array.from({ length: 19 }, (_, k): Vec3 => [x, r * cos((tau * k) / 18), r * sin((tau * k) / 18)]), role: i === rings - 1 ? 'accent' : 'ink', stroke: 'fine', closed: true })
  }
  for (let s = 0; s < 6; s++) {
    const a = (tau * s) / 6
    wires.push({
      pts: Array.from({ length: 10 }, (_, k): Vec3 => {
        const t = k / 9
        const r = 10 + 48 * t * t
        return [10 - 78 * t, r * cos(a), r * sin(a)]
      }),
      role: 'accent',
      stroke: 'hairline',
    })
  }
  return renderScene3D({ faces, wires }, { ...STUDIO, yaw: 0.54, pitch: 0.3 })
}

export const STUDIO_SCIFI_WORLDS_STUDIES: readonly Study[] = [
  worldStudy('bishop-ring-habitat', 'Bishop Ring open-air habitat', 'Illustration', ['orbital', 'architecture'], ['Bishop Ring', 'open-air ring', 'centrifuge colony'], 'Open-air spinning orbital megastructure retaining a breathable atmosphere purely through centrifugal gravity and towering rim walls.', 'Revolved wide-band orbital ring reinforced by N transverse structural bridge arches.', ['Transverse arches', 6, 10, 16], bishopRingHabitat),
  worldStudy('bernal-sphere-habitat', 'Bernal Sphere & mirror petals', 'Illustration', ['orbital', 'spacecraft'], ['Bernal Sphere', 'Island One', 'mirror habitat'], 'Spherical rotating space colony encircled by an agricultural torus and crowned by angled solar-mirror collector petals.', 'Geodesic central sphere, axial docking spindle, outer ring and N solar mirror petals.', ['Mirror petals', 4, 6, 8], bernalSphereHabitat),
  worldStudy('kalpana-one-station', 'Kalpana One stubby cylinder', 'Illustration', ['orbital', 'spacecraft'], ['Kalpana One', 'wobble-free habitat', 'rotating cylinder'], 'Low-aspect-ratio rotating space habitat engineered to spin stably around its maximum moment of inertia without precession wobble.', 'Revolved stubby cylinder with axial hub and N perimeter structural radiation ribs.', ['Hull ribs', 8, 12, 18], kalpanaOneStation),
  worldStudy('lofstrom-launch-loop', 'Lofstrom orbital launch loop', 'Physics', ['orbital', 'electromagnetism'], ['launch loop', 'active structure', 'kinetic track'], 'Active-support maglev orbital launch highway arched 80 km into the upper atmosphere by an internal hypervelocity iron rotor ribbon.', 'Hemispheric planetary curve spanned by an arched launch ribbon and N guyed tension tethers.', ['Tension anchors', 4, 6, 9], lofstromLaunchLoop),
  worldStudy('startram-maglev-tube', 'StarTram mountain launch tube', 'Physics', ['orbital', 'electromagnetism'], ['StarTram', 'maglev launcher', 'vacuum launch'], 'Evacuated superconducting maglev launch tunnel ascending a mountain slope to accelerate cargo pods cleanly to orbital velocity.', 'Upward-curving swept vacuum launch tube elevated across N graduated support pylons.', ['Support pylons', 4, 6, 9], startramMaglevTube),
  worldStudy('dyson-harrop-satellite', 'Dyson–Harrop solar-wind loop', 'Physics', ['astrophysics', 'energy'], ['Dyson-Harrop', 'solar wind power', 'magnetic sail'], 'Long charged wire loop harvesting electrons straight from the solar wind and beaming gigawatts back to an orbital collector dish.', 'Swept charged collector ring wired to a parabolic focus mirror above a shadowed planet.', ['Collector stays', 4, 8, 12], dysonHarropSatellite),
  worldStudy('alderson-disk-platter', 'Alderson Disk stellar platter', 'Illustration', ['astrophysics', 'architecture'], ['Alderson Disk', 'planetary platter', 'stellar ring'], 'Vast solid planetary-scale platter encircling a bobbing central star with concentric climate zones stretching across astronomical units.', 'Revolved annular stellar platter ringed by N concentric orbital latitude bands.', ['Latitude bands', 3, 5, 7], aldersonDiskPlatter),
  worldStudy('topopolis-habitat-tube', 'Topopolis braided cosmic tube', 'Illustration', ['astrophysics', 'topology'], ['Topopolis', 'cosmic spaghetti', 'braided habitat'], 'Spinning O’Neill-style habitat tube stretched into a multi-loop braided torus-knot enveloping an entire star.', 'Central star encircled by a closed Bishop-swept braided torus-knot habitat tube.', ['Braid windings', 3, 5, 7], topopolisHabitatTube),
  worldStudy('globus-cassus-hollow', 'Globus Cassus hollow polyhedron', 'Illustration', ['planetary', 'polyhedra'], ['Globus Cassus', 'inverted planet', 'hollow world'], 'Inverted icosahedral planetary megastructure redistributing mass outward into a sunlit faceted interior biosphere.', 'Geodesic faceted polyhedral shell transfixed by a polar gravitational transfer spire.', ['Shell level', 1, 2, 2], globusCassusHollow),
  worldStudy('banks-orbital-arc', 'Banks Orbital mega-ring arc', 'Illustration', ['astrophysics', 'orbital'], ['Culture Orbital', 'Banks ring', 'mega-ring'], 'Curved planetary-scale ribbon segment spinning once per day to simulate Earth gravity along its inner ocean-and-continent floor.', 'Swept curved parametric ribbon arc lined by N transverse atmospheric containment ribs.', ['Containment ribs', 6, 10, 14], banksOrbitalArc),
  worldStudy('daedalus-fusion-ship', 'Project Daedalus fusion starship', 'Physics', ['propulsion', 'fusion'], ['Project Daedalus', 'pellet fusion', 'interstellar flyby'], 'Uncrewed two-stage relativistic interstellar probe carrying spherical helium-3 fuel tanks above a giant magnetic ICF reaction bell.', 'Bell-nozzle core encircled by N spherical cryogenic helium-3 propellant spheres.', ['Fuel spheres', 4, 6, 8], daedalusFusionShip),
  worldStudy('project-orion-pusher', 'Project Orion pulse pusher', 'Physics', ['propulsion', 'nuclear'], ['Project Orion', 'nuclear pulse', 'pusher plate'], 'Heavy deep-space vessel riding controlled thermonuclear pulse shocks absorbed through a massive steel pusher plate and shock pistons.', 'Conical crew hull linked to a flat circular pusher plate via N damping shock columns.', ['Shock columns', 4, 6, 8], projectOrionPusher),
  worldStudy('antimatter-pion-core', 'Antimatter pion-beam nozzle', 'Physics', ['propulsion', 'plasma'], ['pion rocket', 'antimatter drive', 'magnetic nozzle'], 'Relativistic matter-antimatter annihilation chamber channeling charged pions rearward through diverging superconducting nozzle rings.', 'Propellant bus, central annihilation core and N expanding coaxial magnetic nozzle coils.', ['Nozzle coils', 3, 5, 7], antimatterPionCore),
  worldStudy('interstellar-seedship', 'Interstellar cryo-vault seedship', 'Illustration', ['spacecraft', 'cryogenics'], ['seedship', 'sleeper ship', 'ice shield'], 'Multi-century starship shielding clustered cylindrical cryo-vault pods behind a thick conical forward interstellar dust-and-ice shield.', 'Axial truss carrying a forward conical Whipple shield and N clustered cryo-pods.', ['Cryo pods', 4, 8, 12], interstellarSeedship),
  worldStudy('orbital-solar-power-sat', 'Orbital SPS microwave array', 'Electronics', ['energy', 'spacecraft'], ['space solar power', 'SPS satellite', 'microwave emitter'], 'Geostationary solar-power satellite pairing vast twin photovoltaic wings with a central phased-array microwave transmitting disc.', 'Central circular transmitter flanked by N bilateral photovoltaic wing bays.', ['Solar wing bays', 2, 4, 6], orbitalSolarPowerSat),
  worldStudy('venus-cloud-gondola', 'Venusian cloud-city gondola', 'Illustration', ['spacecraft', 'planetary'], ['HAVOC Venus', 'cloud gondola', 'aerostat'], 'Buoyant breathable-air envelope cruising 55 km above Venus’s surface while suspending a pressurized atmospheric laboratory gondola.', 'Ellipsoidal buoyant hull suspending a pressurized deck via N bilateral tension straps.', ['Rigging straps', 3, 5, 7], venusCloudGondola),
  worldStudy('titan-methane-sub', 'Titan liquid-methane submarine', 'Illustration', ['spacecraft', 'marine'], ['Titan sub', 'Kraken Mare', 'cryo submarine'], 'Cryogenic radioisotope-heated autonomous submarine engineered to dive through Saturn moon Titan’s frigid hydrocarbon seas.', 'Revolved teardrop pressure hull with dorsal comms sail and N stern control fins.', ['Stern fins', 3, 4, 6], titanMethaneSub),
  worldStudy('europa-melt-probe', 'Europa nuclear ice-melt probe', 'Physics', ['spacecraft', 'cryogenics'], ['cryobot', 'Europa melt probe', 'subsurface ocean'], 'Torpedo-shaped thermal melt-probe descending through kilometers of Europan ice while unspooling a fiber-optic surface relay tether.', 'Revolved thermal nose cone ringed by N active heater bands beneath a dashed surface tether.', ['Heater bands', 4, 7, 10], europaMeltProbe),
  worldStudy('lunar-crater-radio-dish', 'Lunar far-side crater telescope', 'Physics', ['astronomy', 'optics'], ['LCRT', 'crater radio dish', 'far side'], 'Kilometer-scale wire-mesh radio dish draped inside a radio-quiet lunar far-side crater beneath a cable-suspended receiver.', 'Revolved parabolic crater mesh suspending a focal receiver box on N tension cables.', ['Support cables', 4, 6, 8], lunarCraterRadioDish),
  worldStudy('asteroid-cylinder-colony', 'Hollowed asteroid interior colony', 'Illustration', ['orbital', 'geology'], ['hollow asteroid', 'O-Neill rock', 'slag shield'], 'Cutaway carbonaceous asteroid spun around its axis to shelter nested concentric cylindrical habitat rings beneath thick rock radiation shielding.', 'Cutaway irregular rock shell enclosing N coaxial interior habitat rings.', ['Interior rings', 3, 5, 7], asteroidCylinderColony),
  worldStudy('lagrange-sunshade-swarm', 'Lagrange L1 Fresnel sunshade', 'Physics', ['climate', 'optics'], ['L1 sunshade', 'space mirror swarm', 'planetary cooling'], 'Hexagonal constellation of ultra-thin free-flying refractive discs stationed at the Sun–Earth L1 point to trim solar insolation.', 'Hexagonal ring cluster of extruded thin optical sunshade tiles.', ['Swarm rings', 1, 2, 3], lagrangeSunshadeSwarm),
  worldStudy('phobos-tether-depot', 'Phobos monolith tether depot', 'Illustration', ['orbital', 'spacecraft'], ['Phobos depot', 'Mars moon tether', 'momentum exchange'], 'Low-gravity Martian moonlet outfitted with a polar monolith anchor tower and radiating momentum-exchange capture tethers.', 'Geodesic Phobos body topped by a monolithic beacon and N radiating momentum tethers.', ['Tether arms', 3, 5, 8], phobosTetherDepot),
  worldStudy('interstellar-beacon-buoy', 'Interstellar laser-relay buoy', 'Electronics', ['optics', 'networking'], ['deep-space relay', 'laser buoy', 'beacon'], 'Autonomous double-cone optical communication repeater amplifying deep-space laser links across interstellar voids.', 'Biconical transponder body radiating N angled optical transceiver booms.', ['Transceiver booms', 4, 6, 8], interstellarBeaconBuoy),
  worldStudy('black-hole-halo-drive', 'Black-hole halo-drive slingshot', 'Physics', ['astrophysics', 'relativity'], ['halo drive', 'photonic slingshot', 'Kipping drive'], 'Relativistic propulsion concept firing laser beams around a spinning black hole’s photon sphere to harvest blue-shifted gravitational boomerang thrust.', 'Central black hole and photon ring bending N relativistic boomerang laser trajectories.', ['Slingshot rays', 3, 5, 7], blackHoleHaloDrive),
  worldStudy('bussard-funnel-collector', 'Bussard magnetic funnel scoop', 'Physics', ['propulsion', 'plasma'], ['Bussard scoop', 'magnetic funnel', 'interstellar hydrogen'], 'Expanding conical magnetic field lines sweeping ionized interstellar hydrogen backward into a compact fusion reactor throat.', 'Revolved reactor nozzle projecting N expanding concentric magnetic scoop contours.', ['Field rings', 4, 6, 9], bussardFunnelCollector),
]
