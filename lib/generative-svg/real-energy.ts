import type { Mark, Study } from './definition'
import type { Vec3 } from './engraving'
import {
  box3D,
  cylinder3D,
  extrudedPrism3D,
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

function energyStudy(
  id: string,
  title: string,
  category: Study['category'],
  tags: string[],
  aliases: string[],
  description: string,
  basis: string,
  [label, minV, initial, maxV]: [string, number, number, number],
  draw: (n: number) => Mark[],
  provenance: Study['provenance'] = 'illustrative',
): Study {
  return {
    id,
    title,
    category,
    provenance,
    description,
    basis,
    tags: ['scifi', 'futuristic', 'energy', 'realistic', ...tags],
    aliases,
    parameters: [{ key: 'detail', label, min: minV, max: maxV, step: 1, initial }],
    model: ({ detail }) => ({ marks: draw(detail) }),
  }
}

// 1. Wendelstein 7-X Twisted Stellarator Coils (paired with 3D model!)
function stellaratorW7x(coils: number): Mark[] {
  // Twisted 5-fold ribbon plasma core
  const plasma = (t: number): Vec3 => {
    const a = t * tau
    const R = 48 + 8 * cos(5 * a)
    return [R * cos(a), 10 * sin(5 * a), R * sin(a)]
  }
  const faces: Face3D[] = [
    ...sweptTube3D(plasma, (t) => 9 + 3 * cos(5 * t * tau), 40, 6, { closed: true, role: 'accent' }),
  ]
  const wires: Wire3D[] = []
  for (let i = 0; i < coils; i++) {
    const a0 = (tau * i) / coils
    const pts = Array.from({ length: 19 }, (_, j): Vec3 => {
      const b = (tau * j) / 18
      const twist = a0 + 0.22 * sin(2 * b) * cos(5 * a0)
      const R = 48 + 8 * cos(5 * a0) + (20 + 5 * cos(5 * a0)) * cos(b)
      const y = 10 * sin(5 * a0) + 22 * sin(b)
      return [R * cos(twist), y, R * sin(twist)]
    })
    wires.push({ pts, role: 'ink', stroke: 'fine', closed: true })
  }
  return renderScene3D({ faces, wires }, { yaw: 0.44, pitch: 0.54 })
}

// 2. Inertial Confinement Fusion (ICF) Gold Hohlraum Target
function icfHohlraumTarget(beams: number): Mark[] {
  const faces: Face3D[] = [
    ...revolvedSolid3D([[24, -46], [28, -44], [28, 44], [24, 46]], 16, { sweep: tau * 0.68, startAngle: 0.5, cutRole: 'accent' }),
    ...sphere3D([0, 0, 0], 11, 11, 11, 10, 6, { role: 'accent' }),
  ]
  const wires: Wire3D[] = []
  for (let i = 0; i < beams; i++) {
    const a = (tau * i) / beams
    wires.push(
      { pts: [[34 * cos(a), 76, 34 * sin(a)], [14 * cos(a), 44, 14 * sin(a)], [24 * cos(a + 0.5), 14, 24 * sin(a + 0.5)]], role: 'accent', stroke: 'hairline' },
      { pts: [[34 * cos(a), -76, 34 * sin(a)], [14 * cos(a), -44, 14 * sin(a)], [24 * cos(a + 0.5), -14, 24 * sin(a + 0.5)]], role: 'accent', stroke: 'hairline' },
    )
  }
  return renderScene3D({ faces, wires }, { yaw: 0.45, pitch: 0.34 })
}

// 3. Z-Pinch Magnetized Plasma Column
function zPinchPlasmaColumn(rings: number): Mark[] {
  const faces: Face3D[] = [
    ...cylinder3D([0, 48, 0], [0, 58, 0], 42, 42, 14, { role: 'ink', capRole: 'accent' }),
    ...cylinder3D([0, -58, 0], [0, -48, 0], 42, 42, 14, { role: 'ink' }),
    ...revolvedSolid3D([[24, -48], [16, -24], [8, 0], [16, 24], [24, 48]], 14, { role: 'accent' }),
  ]
  const wires: Wire3D[] = []
  for (let i = 0; i < rings; i++) {
    const y = -36 + (72 * i) / max(1, rings - 1)
    const r = 24 + 14 * (abs(y) / 40)
    wires.push({
      pts: Array.from({ length: 19 }, (_, j): Vec3 => [r * cos((tau * j) / 18), y, r * sin((tau * j) / 18)]),
      role: 'ink',
      stroke: 'hairline',
      closed: true,
    })
  }
  return renderScene3D({ faces, wires }, { yaw: 0.42, pitch: 0.28 })
}

// 4. Molten-Salt Thorium Reactor Core Cutaway
function moltenSaltReactor(channels: number): Mark[] {
  const vessel: Array<[number, number]> = [[0, -58], [32, -48], [38, -22], [38, 38], [32, 54], [0, 58]]
  const faces: Face3D[] = [
    ...revolvedSolid3D(vessel, 16, { sweep: tau * 0.68, startAngle: 0.48, cutRole: 'accent' }),
  ]
  for (let i = 0; i < channels; i++) {
    const a = (tau * i) / channels
    const r = i === 0 ? 0 : 18
    faces.push(...cylinder3D([r * cos(a), -32, r * sin(a)], [r * cos(a), 32, r * sin(a)], 4.5, 4.5, 6, { role: i % 2 === 0 ? 'accent' : 'ink' }))
  }
  return renderScene3D({ faces }, { yaw: 0.45, pitch: 0.3 })
}

// 5. Betavoltaic Diamond Nuclear Micro-Battery Stack
function betavoltaicDiamondCell(layers: number): Mark[] {
  const hex: Array<[number, number]> = Array.from({ length: 6 }, (_, i) => [42 * cos((tau * i) / 6), 42 * sin((tau * i) / 6)])
  const faces: Face3D[] = []
  for (let i = 0; i < layers; i++) {
    const y = -36 + (72 * i) / max(1, layers - 1)
    faces.push(...extrudedPrism3D(hex, y - 3, y + 3, { axis: 'y', role: i % 2 === 0 ? 'ink' : 'accent', capRole: i % 2 === 0 ? 'ink' : 'accent' }))
  }
  return renderScene3D({ faces }, { yaw: 0.52, pitch: 0.38 })
}

// 6. Compact Isochronous Cyclotron Dee Magnets
function compactCyclotron(turns: number): Mark[] {
  const semi = (s: number): Array<[number, number]> =>
    Array.from({ length: 12 }, (_, i) => {
      const a = -PI / 2 + (PI * i) / 11
      return [s * (4 + 46 * cos(a)), 46 * sin(a)]
    })
  const faces: Face3D[] = [
    ...extrudedPrism3D(semi(1), -12, 12, { axis: 'y', role: 'ink', capRole: 'ink' }),
    ...extrudedPrism3D(semi(-1), -12, 12, { axis: 'y', role: 'ink', capRole: 'ink' }),
  ]
  const pts = Array.from({ length: turns * 18 }, (_, i): Vec3 => {
    const t = i / (turns * 18 - 1)
    const a = t * tau * turns
    const r = 4 + 44 * t
    return [r * cos(a), 14, r * sin(a)]
  })
  const wires: Wire3D[] = [{ pts, role: 'accent', stroke: 'fine', emphasis: true }]
  return renderScene3D({ faces, wires }, { yaw: 0.46, pitch: 0.56 })
}

// 7. Free-Electron Laser Magnetic Undulator Array
function felUndulatorArray(poles: number): Mark[] {
  const faces: Face3D[] = []
  for (let i = 0; i < poles; i++) {
    const x = -66 + (132 * i) / max(1, poles - 1)
    faces.push(
      ...box3D([x, 22, 0], [10, 18, 28], { role: i % 2 === 0 ? 'ink' : 'accent' }),
      ...box3D([x, -22, 0], [10, 18, 28], { role: i % 2 === 0 ? 'accent' : 'ink' }),
    )
  }
  const beam = Array.from({ length: 48 }, (_, i): Vec3 => {
    const t = i / 47
    return [-78 + 156 * t, 0, 9 * sin(t * PI * poles)]
  })
  const wires: Wire3D[] = [{ pts: beam, role: 'accent', stroke: 'fine', emphasis: true }]
  return renderScene3D({ faces, wires }, { yaw: 0.5, pitch: 0.34 })
}

// 8. Cryogenic Dilution Refrigerator Gold-Plated Stages
function cryoDilutionFridge(stages: number): Mark[] {
  const faces: Face3D[] = []
  const wires: Wire3D[] = []
  for (let i = 0; i < stages; i++) {
    const t = i / max(1, stages - 1)
    const y = 52 - 104 * t
    const r = 42 - 14 * t
    faces.push(...cylinder3D([0, y - 2.5, 0], [0, y + 2.5, 0], r, r, 14, { role: i === stages - 1 ? 'accent' : 'ink', capRole: i === stages - 1 ? 'accent' : 'ink' }))
  }
  for (let k = 0; k < 4; k++) {
    const a = (tau * k) / 4 + PI / 4
    wires.push({ pts: [[24 * cos(a), 52, 24 * sin(a)], [18 * cos(a), -52, 18 * sin(a)]], role: k % 2 === 0 ? 'accent' : 'ink', stroke: 'fine' })
  }
  return renderScene3D({ faces, wires }, { yaw: 0.45, pitch: 0.28 })
}

// 9. LIGO Quad-Pendulum Optical Suspension Mirror
function ligoSuspensionMirror(stages: number): Mark[] {
  const faces: Face3D[] = [
    ...box3D([0, 56, 0], [64, 8, 28], { role: 'ink' }),
    ...cylinder3D([0, -40, -10], [0, -40, 10], 22, 22, 16, { role: 'accent', capRole: 'accent' }),
  ]
  for (let s = 1; s < stages; s++) {
    const y = 50 - (76 * s) / stages
    faces.push(...box3D([0, y, 0], [44 - s * 4, 8, 16], { role: 'ink' }))
  }
  const wires: Wire3D[] = [
    { pts: [[-18, 52, 0], [-18, -40, 0]], role: 'ink', stroke: 'hairline' },
    { pts: [[18, 52, 0], [18, -40, 0]], role: 'ink', stroke: 'hairline' },
    { pts: [[0, -40, -54], [0, -40, 54]], role: 'accent', stroke: 'fine', emphasis: true },
  ]
  return renderScene3D({ faces, wires }, { yaw: 0.56, pitch: 0.24 })
}

// 10. Superconducting Magnetic Energy Storage (SMES) Toroid Bank
function smesCoilBank(coils: number): Mark[] {
  const faces: Face3D[] = []
  for (let i = 0; i < coils; i++) {
    const a = (tau * i) / coils
    faces.push(
      ...sweptTube3D(
        (t) => {
          const b = t * tau
          const r = 36 + 16 * cos(b)
          return [r * cos(a), 18 * sin(b), r * sin(a)]
        },
        () => 3.5,
        14,
        5,
        { closed: true, role: i % 2 === 0 ? 'accent' : 'ink' },
      ),
    )
  }
  return renderScene3D({ faces }, { yaw: 0.45, pitch: 0.46 })
}

// 11. Solid-Oxide Fuel-Cell Bipolar Stack
function solidOxideFuelCell(cells: number): Mark[] {
  const faces: Face3D[] = []
  for (let i = 0; i < cells; i++) {
    const y = -44 + (88 * i) / max(1, cells - 1)
    faces.push(...box3D([0, y, 0], [56, 6, 44], { role: i % 2 === 0 ? 'ink' : 'accent' }))
  }
  faces.push(
    ...cylinder3D([-34, -48, -14], [-34, 48, -14], 4, 4, 8, { role: 'accent' }),
    ...cylinder3D([34, -48, 14], [34, 48, 14], 4, 4, 8, { role: 'ink' }),
  )
  return renderScene3D({ faces }, { yaw: 0.62, pitch: 0.36 })
}

// 12. Magnetohydrodynamic (MHD) Plasma Generator Duct
function mhdGeneratorDuct(electrodes: number): Mark[] {
  const faces: Face3D[] = [
    ...extrudedPrism3D([[-62, -14], [62, -26], [62, 26], [-62, 14]], -18, 18, { axis: 'z', role: 'ink', taper: 0.92 }),
  ]
  const wires: Wire3D[] = []
  for (let i = 0; i < electrodes; i++) {
    const x = -48 + (96 * i) / max(1, electrodes - 1)
    faces.push(
      ...box3D([x, 22, 0], [6, 5, 22], { role: 'accent' }),
      ...box3D([x, -22, 0], [6, 5, 22], { role: 'accent' }),
    )
    wires.push({ pts: [[x, -18, 0], [x, 18, 0]], role: 'accent', stroke: 'hairline', dash: 'dotted' })
  }
  return renderScene3D({ faces, wires }, { yaw: 0.54, pitch: 0.3 })
}

// 13. Optical Kerr Microresonator Frequency Comb Cavity
function kerrMicrocombCavity(modes: number): Mark[] {
  const faces: Face3D[] = [
    ...sweptTube3D((t) => [42 * cos(t * tau), 0, 42 * sin(t * tau)], () => 6.5, 26, 6, { closed: true, role: 'ink' }),
    ...cylinder3D([-68, 0, 52], [68, 0, 52], 3, 3, 6, { role: 'accent' }),
  ]
  const wires: Wire3D[] = []
  for (let m = 0; m < modes; m++) {
    const a = (tau * m) / modes
    wires.push({ pts: [[42 * cos(a), 8, 42 * sin(a)], [42 * cos(a), 24 + 12 * sin(m * 1.4), 42 * sin(a)]], role: 'accent', stroke: 'fine' })
  }
  return renderScene3D({ faces, wires }, { yaw: 0.42, pitch: 0.54 })
}

// 14. Cylindrical Penning Antimatter Trap Stack
function penningTrapStack(rings: number): Mark[] {
  const faces: Face3D[] = [
    ...sphere3D([0, 0, 0], 7, 14, 7, 10, 6, { role: 'accent' }),
  ]
  for (let i = 0; i < rings; i++) {
    const y = -44 + (88 * i) / max(1, rings - 1)
    faces.push(...revolvedSolid3D([[24, y - 5], [30, y - 5], [30, y + 5], [24, y + 5]], 16, { sweep: tau * 0.72, startAngle: 0.45, role: i === Math.floor(rings / 2) ? 'accent' : 'ink', cutRole: 'accent' }))
  }
  return renderScene3D({ faces }, { yaw: 0.48, pitch: 0.3 })
}

// 15. Radioisotope Thermoelectric Generator (RTG) Finned Cask
function rtgFinnedCask(fins: number): Mark[] {
  const faces: Face3D[] = [
    ...cylinder3D([0, -52, 0], [0, 52, 0], 18, 18, 14, { role: 'ink', capRole: 'accent' }),
  ]
  for (let i = 0; i < fins; i++) {
    const a = (tau * i) / fins
    const p0: Vec3 = [18 * cos(a), -44, 18 * sin(a)]
    const p1: Vec3 = [44 * cos(a), -44, 44 * sin(a)]
    const p2: Vec3 = [40 * cos(a), 44, 40 * sin(a)]
    const p3: Vec3 = [18 * cos(a), 44, 18 * sin(a)]
    faces.push({ verts: [p0, p1, p2, p3], role: i % 2 === 0 ? 'accent' : 'ink', edge: 'fine' })
  }
  return renderScene3D({ faces }, { yaw: 0.5, pitch: 0.36 })
}

// 16. Closed-Loop Deep-Borehole Geothermal Heat Exchanger
function geothermalBoreholeLoop(loops: number): Mark[] {
  const faces: Face3D[] = [
    ...box3D([0, 48, 0], [74, 8, 44], { role: 'ink', topRole: 'accent' }),
  ]
  for (let i = 0; i < loops; i++) {
    const a = (tau * i) / loops
    const curve = (t: number): Vec3 => {
      const s = sin(t * PI)
      const r = 10 + 30 * s
      return [r * cos(a), 44 - 96 * sin(t * PI * 0.5) * (t < 0.5 ? 1 : 1 - (t - 0.5) * 0), r * sin(a)]
    }
    const uCurve = (t: number): Vec3 => {
      const ang = t * PI
      const x = (12 + 26 * sin(ang)) * cos(a)
      const z = (12 + 26 * sin(ang)) * sin(a)
      const y = 44 - 96 * sin(ang)
      return [x, y, z]
    }
    void curve
    faces.push(...sweptTube3D(uCurve, () => 2.8, 18, 5, { role: i % 2 === 0 ? 'accent' : 'ink' }))
  }
  return renderScene3D({ faces }, { yaw: 0.52, pitch: 0.24 })
}

// 17. High-Power Millimeter-Wave Gyrotron Cavity
function gyrotronCavity(rings: number): Mark[] {
  const profile: Array<[number, number]> = [[10, -58], [16, -24], [12, 0], [26, 32], [32, 56]]
  const faces: Face3D[] = [
    ...revolvedSolid3D(profile, 16, { sweep: tau * 0.72, startAngle: 0.45, cutRole: 'accent' }),
  ]
  const wires: Wire3D[] = [
    {
      pts: Array.from({ length: 40 }, (_, i): Vec3 => {
        const t = i / 39
        const a = t * tau * (rings + 2)
        const r = 5 + 8 * t
        return [r * cos(a), -52 + 104 * t, r * sin(a)]
      }),
      role: 'accent',
      stroke: 'fine',
      emphasis: true,
    },
  ]
  return renderScene3D({ faces, wires }, { yaw: 0.48, pitch: 0.3 })
}

// 18. Fast-Breeder Liquid-Sodium Primary Coolant Loop
function sodiumCoolantLoop(exchangers: number): Mark[] {
  const faces: Face3D[] = [
    ...cylinder3D([-40, -34, 0], [-40, 34, 0], 24, 24, 14, { role: 'accent', capRole: 'accent' }),
    ...cylinder3D([40, -28, 0], [40, 28, 0], 18, 18, 12, { role: 'ink', capRole: 'ink' }),
  ]
  for (let i = 0; i < exchangers; i++) {
    const z = -14 + (28 * i) / max(1, exchangers - 1)
    faces.push(
      ...cylinder3D([-20, 20, z], [24, 20, z], 4, 4, 6, { role: 'accent' }),
      ...cylinder3D([-20, -20, z], [24, -20, z], 4, 4, 6, { role: 'ink' }),
    )
  }
  return renderScene3D({ faces }, { yaw: 0.54, pitch: 0.32 })
}

// 19. Tokamak Tungsten Monoblock Divertor Cassette
function tokamakDivertorCassette(tiles: number): Mark[] {
  const profile: Array<[number, number]> = [[-44, 24], [-22, -26], [0, -8], [22, -26], [44, 24], [34, 28], [16, -8], [0, 8], [-16, -8], [-34, 28]]
  const faces: Face3D[] = [
    ...extrudedPrism3D(profile, -16, 16, { axis: 'z', role: 'ink', capRole: 'accent' }),
  ]
  const wires: Wire3D[] = []
  for (let i = 0; i < tiles; i++) {
    const z = -14 + (28 * i) / max(1, tiles - 1)
    wires.push({ pts: [[-36, 22, z], [-20, -18, z], [0, -2, z], [20, -18, z], [36, 22, z]], role: 'accent', stroke: 'hairline' })
  }
  return renderScene3D({ faces, wires }, { yaw: 0.54, pitch: 0.34 })
}

// 20. High-Voltage Marx Impulse Generator Tower
function marxImpulseGenerator(stages: number): Mark[] {
  const faces: Face3D[] = []
  const wires: Wire3D[] = []
  const dots: Dot3D[] = []
  for (let i = 0; i < stages; i++) {
    const y = -52 + (104 * i) / max(1, stages - 1)
    faces.push(...box3D([0, y, 0], [48, 7, 20], { role: i % 2 === 0 ? 'ink' : 'accent' }))
    if (i + 1 < stages) {
      const yNext = -52 + (104 * (i + 1)) / max(1, stages - 1)
      wires.push({ pts: [[-20, y + 3, 12], [20, yNext - 3, 12]], role: 'accent', stroke: 'fine' })
      dots.push({ pt: [0, (y + yNext) * 0.5, 12], radius: 2.6, role: 'accent' })
    }
  }
  faces.push(...sphere3D([0, 62, 0], 14, 14, 14, 10, 6, { role: 'accent' }))
  return renderScene3D({ faces, wires, dots }, { yaw: 0.44, pitch: 0.22 })
}

// 21. Electrostatic Van de Graaff Accelerating Column
function vanDeGraaffColumn(rings: number): Mark[] {
  const faces: Face3D[] = [
    ...sphere3D([0, 42, 0], 26, 26, 26, 14, 8, { role: 'accent' }),
    ...cylinder3D([0, -56, 0], [0, 22, 0], 10, 10, 10, { role: 'ink' }),
    ...cylinder3D([0, -64, 0], [0, -54, 0], 30, 26, 12, { role: 'ink' }),
  ]
  for (let i = 0; i < rings; i++) {
    const y = -44 + (58 * i) / max(1, rings - 1)
    faces.push(...revolvedSolid3D([[15, y - 1.5], [18, y - 1.5], [18, y + 1.5], [15, y + 1.5]], 12, { role: 'ink' }))
  }
  return renderScene3D({ faces }, { yaw: 0.42, pitch: 0.24 })
}

// 22. Vacuum Turbomolecular Multi-Stage Rotor Stack
function turbomolecularRotor(stages: number): Mark[] {
  const faces: Face3D[] = [
    ...cylinder3D([0, -48, 0], [0, 48, 0], 12, 12, 12, { role: 'ink', capRole: 'accent' }),
  ]
  for (let s = 0; s < stages; s++) {
    const y = -34 + (68 * s) / max(1, stages - 1)
    const blades = 10
    for (let b = 0; b < blades; b++) {
      const a = (tau * b) / blades + s * 0.2
      const a2 = a + 0.28
      faces.push({
        verts: [
          [12 * cos(a), y - 3, 12 * sin(a)],
          [38 * cos(a), y - 1, 38 * sin(a)],
          [38 * cos(a2), y + 3, 38 * sin(a2)],
          [12 * cos(a2), y + 1, 12 * sin(a2)],
        ],
        role: s % 2 === 0 ? 'ink' : 'accent',
        edge: 'fine',
      })
    }
  }
  return renderScene3D({ faces }, { yaw: 0.45, pitch: 0.38 })
}

// 23. Electron-Beam Lithography Magnetic Lens Column
function ebeamLithographyColumn(lenses: number): Mark[] {
  const faces: Face3D[] = [
    ...box3D([0, -52, 0], [64, 6, 64], { role: 'ink', topRole: 'accent' }),
    ...revolvedSolid3D([[8, 56], [16, 44], [6, 36]], 12, { role: 'accent' }),
  ]
  for (let i = 0; i < lenses; i++) {
    const y = 26 - (62 * i) / max(1, lenses - 1)
    faces.push(...revolvedSolid3D([[14, y - 5], [26, y - 5], [26, y + 5], [14, y + 5]], 14, { sweep: tau * 0.72, startAngle: 0.45, cutRole: 'accent' }))
  }
  const wires: Wire3D[] = [
    { pts: [[0, 42, 0], [8, 12, 0], [0, -49, 0]], role: 'accent', stroke: 'fine' },
    { pts: [[0, 42, 0], [-8, 12, 0], [0, -49, 0]], role: 'accent', stroke: 'fine' },
  ]
  return renderScene3D({ faces, wires }, { yaw: 0.48, pitch: 0.28 })
}

// 24. Synchrotron Double-Crystal Bragg Monochromator
function synchrotronMonochromator(rays: number): Mark[] {
  const faces: Face3D[] = [
    ...box3D([-24, -14, 0], [28, 6, 22], { role: 'accent' }),
    ...box3D([24, 14, 0], [28, 6, 22], { role: 'accent' }),
    ...cylinder3D([-24, -36, 0], [-24, -17, 0], 6, 6, 8, { role: 'ink' }),
    ...cylinder3D([24, 17, 0], [24, 36, 0], 6, 6, 8, { role: 'ink' }),
  ]
  const wires: Wire3D[] = []
  for (let i = 0; i < rays; i++) {
    const z = -8 + (16 * i) / max(1, rays - 1)
    wires.push({ pts: [[-72, -14, z], [-24, -14, z], [24, 14, z], [72, 14, z]], role: i === Math.floor(rays / 2) ? 'accent' : 'ink', stroke: 'fine' })
  }
  return renderScene3D({ faces, wires }, { yaw: 0.5, pitch: 0.34 })
}

// 25. Ultrasonic Acoustic Levitation Phased Array
function acousticLevitationArray(nodes: number): Mark[] {
  const faces: Face3D[] = [
    ...revolvedSolid3D([[0, 44], [28, 40], [42, 30], [42, 36], [0, 50]], 16, { role: 'ink' }),
    ...revolvedSolid3D([[0, -44], [28, -40], [42, -30], [42, -36], [0, -50]], 16, { role: 'ink' }),
  ]
  for (let i = 0; i < nodes; i++) {
    const y = -22 + (44 * i) / max(1, nodes - 1)
    faces.push(...sphere3D([0, y, 0], 4.5, 3.2, 4.5, 8, 5, { role: 'accent' }))
  }
  const wires: Wire3D[] = []
  for (let k = -1; k <= 1; k++) {
    wires.push({
      pts: Array.from({ length: 24 }, (_, j): Vec3 => {
        const t = j / 23
        const y = -36 + 72 * t
        return [14 * sin(t * PI * nodes) + k * 8, y, 0]
      }),
      role: k === 0 ? 'accent' : 'ink',
      stroke: 'hairline',
    })
  }
  return renderScene3D({ faces, wires }, { yaw: 0.42, pitch: 0.24 })
}

const { abs } = Math

export const REAL_ENERGY_STUDIES: readonly Study[] = [
  energyStudy('stellarator-w7x-coils', 'Wendelstein 7-X stellarator', 'Physics', ['fusion', 'plasma'], ['stellarator', 'W7-X', 'twisted magnetic coils'], 'Non-planar modular superconducting coils wrapping a five-fold twisted helical fusion plasma ribbon.', 'Swept 5-period twisted plasma torus enclosed by N sculpted non-planar modular magnet contours.', ['Modular coils', 10, 15, 20], stellaratorW7x),
  energyStudy('icf-hohlraum-target', 'ICF laser hohlraum target', 'Physics', ['fusion', 'optics'], ['hohlraum', 'inertial confinement', 'NIF target'], 'Cutaway cylindrical gold radiation cavity channeling symmetric high-energy laser cones onto a central cryogenic fuel pellet.', 'Cutaway cylindrical hohlraum around a spherical deuterium-tritium capsule with N converging laser paths.', ['Laser beams', 4, 8, 12], icfHohlraumTarget),
  energyStudy('z-pinch-plasma-column', 'Z-pinch magnetized plasma', 'Physics', ['fusion', 'plasma'], ['Z-pinch', 'Lorentz pinch', 'plasma column'], 'Axial mega-ampere current pulse compressing a central cylindrical plasma column inward via its own azimuthal magnetic field.', 'Coaxial anode/cathode plates pinching an hourglass plasma column encircled by N azimuthal B-field rings.', ['Field rings', 4, 6, 9], zPinchPlasmaColumn),
  energyStudy('molten-salt-reactor', 'Molten-salt thorium core', 'Physics', ['nuclear', 'cutaway'], ['MSR', 'thorium reactor', 'molten salt'], 'Cutaway graphite-moderated molten-salt reactor vessel exposing vertical fluoride-salt circulation channels.', 'Revolved 245° cutaway pressure vessel containing N hexagonal-array graphite moderator channels.', ['Salt channels', 5, 7, 11], moltenSaltReactor),
  energyStudy('betavoltaic-diamond-cell', 'Betavoltaic diamond battery', 'Electronics', ['nuclear', 'semiconductor'], ['diamond battery', 'carbon-14 cell', 'betavoltaic'], 'Multi-layer hexagonal synthetic-diamond semiconductor stack harvesting beta-decay electrons for century-scale micro-power.', 'Stacked hexagonal extruded p-i-n diamond junction wafers with alternating emitter layers.', ['Junction layers', 4, 7, 10], betavoltaicDiamondCell),
  energyStudy('compact-cyclotron-dees', 'Isochronous cyclotron dees', 'Physics', ['accelerators', 'electromagnetism'], ['cyclotron', 'dee electrodes', 'ion accelerator'], 'Paired D-shaped RF accelerating electrodes guiding ions outward along a rising Archimedean extraction spiral.', 'Dual extruded semicircular dee cavities overlaid by an N-turn accelerated spiral ion orbit.', ['Spiral turns', 3, 5, 7], compactCyclotron),
  energyStudy('fel-undulator-array', 'Free-electron laser undulator', 'Physics', ['accelerators', 'optics'], ['FEL', 'magnetic undulator', 'X-ray laser'], 'Alternating-polarity magnet array forcing relativistic electrons into sinusoidal oscillations to emit coherent X-ray pulses.', 'Opposing upper and lower alternating magnetic pole arrays with a sinusoidal relativistic electron beam.', ['Magnet periods', 5, 8, 11], felUndulatorArray),
  energyStudy('cryo-dilution-fridge', 'Cryogenic dilution stages', 'Physics', ['quantum', 'cryogenics'], ['dilution refrigerator', 'millikelvin cryostat', 'mK stage'], 'Tiered gold-plated thermal plates stepping down from 4 Kelvin to a 10-millikelvin quantum-processor mixing chamber.', 'Cascading stepped circular copper/gold flanges linked by coaxial RF readout lines.', ['Thermal stages', 4, 6, 8], cryoDilutionFridge),
  energyStudy('ligo-suspension-mirror', 'LIGO quad-pendulum mirror', 'Physics', ['optics', 'relativity'], ['gravitational-wave mirror', 'LIGO test mass', 'seismic isolation'], 'Multi-stage pendulum seismic-isolation stack suspending a fused-silica interferometer test mass in an optical laser beam.', 'Multi-tier suspended mass blocks terminating in a cylindrical mirror traversed by an axial laser path.', ['Pendulum stages', 2, 4, 5], ligoSuspensionMirror),
  energyStudy('smes-coil-bank', 'SMES superconducting toroid', 'Electronics', ['electromagnetism', 'cryogenics'], ['SMES', 'superconducting storage', 'toroidal inductor'], 'Ring of zero-resistance superconducting coils storing megajoules of grid energy directly in a closed magnetic field.', 'Toroidal ring of N swept superconducting solenoid loops arranged to cancel stray external fields.', ['Toroid coils', 6, 10, 14], smesCoilBank),
  energyStudy('solid-oxide-fuel-cell', 'Solid-oxide fuel-cell stack', 'Electronics', ['electrochemistry', 'thermodynamics'], ['SOFC', 'fuel cell stack', 'bipolar plates'], 'Alternating ceramic-electrolyte and metallic bipolar interconnect plates supplied by parallel gas distribution manifolds.', 'Vertical stack of N alternating cathode/electrolyte plates flanked by cylindrical gas manifolds.', ['Stack cells', 5, 8, 12], solidOxideFuelCell),
  energyStudy('mhd-generator-duct', 'MHD plasma generator duct', 'Physics', ['plasma', 'electromagnetism'], ['magnetohydrodynamic', 'MHD channel', 'Faraday electrodes'], 'Expanding insulated flow channel extracting electrical current directly from seeded ionized gas via segmented Faraday electrodes.', 'Tapered extruded plasma channel lined top and bottom with N paired current-collecting electrodes.', ['Electrode pairs', 4, 7, 10], mhdGeneratorDuct),
  energyStudy('kerr-microcomb-cavity', 'Kerr microcomb resonator', 'Electronics', ['optics', 'photonics'], ['frequency comb', 'microresonator', 'Kerr soliton'], 'Waveguide-coupled dielectric microtoroid generating evenly spaced optical frequency-comb teeth via Kerr nonlinearity.', 'Swept dielectric ring resonator evanescently coupled to a straight bus waveguide with N comb-line markers.', ['Comb lines', 6, 12, 18], kerrMicrocombCavity),
  energyStudy('penning-trap-stack', 'Penning antimatter trap stack', 'Physics', ['quantum', 'electromagnetism'], ['Penning trap', 'antiproton trap', 'Malmberg trap'], 'Cutaway stack of precision cylindrical gold-plated electrodes confining a cigar-shaped cloud of antimatter in vacuum.', 'Cutaway coaxial electrode rings confining a centered prolate non-neutral plasma cloud.', ['Electrode rings', 3, 5, 7], penningTrapStack),
  energyStudy('rtg-finned-cask', 'Deep-space RTG finned cask', 'Physics', ['nuclear', 'spacecraft'], ['MMRTG', 'radioisotope generator', 'plutonium battery'], 'Radiator-finned cylindrical plutonium-238 thermoelectric generator converting decay heat into deep-space electrical power.', 'Central cylindrical isotope housing radiating N tapered aluminum cooling fins.', ['Radiator fins', 6, 8, 12], rtgFinnedCask),
  energyStudy('geothermal-borehole-loop', 'Closed-loop geothermal array', 'Physics', ['thermodynamics', 'geology'], ['EGS', 'deep borehole', 'closed-loop geothermal'], 'Deep subsurface multilateral closed-loop radiator pipes harvesting conductive basement rock heat without fluid loss.', 'Surface wellhead manifold descending into N symmetric 3D subsurface U-tube heat-exchange loops.', ['Borehole loops', 3, 5, 8], geothermalBoreholeLoop),
  energyStudy('gyrotron-cavity', 'Millimeter-wave gyrotron', 'Electronics', ['plasma', 'electromagnetism'], ['gyrotron', 'cyclotron maser', 'ECRH heating'], 'Cutaway vacuum electron tube guiding a helical gyrating beam through a resonant cavity to heat fusion plasmas.', 'Cutaway tapered interaction cavity traversed by a tight helical relativistic electron trajectory.', ['Cyclotron turns', 3, 6, 9], gyrotronCavity),
  energyStudy('sodium-coolant-loop', 'Liquid-sodium primary loop', 'Physics', ['nuclear', 'thermodynamics'], ['fast breeder', 'sodium reactor', 'coolant loop'], 'Dual-vessel fast-neutron reactor core coupled to an intermediate heat exchanger via parallel liquid-metal coolant pipes.', 'Primary core drum linked to a secondary exchanger cylinder by N parallel upper and lower coolant runs.', ['Coolant runs', 2, 3, 4], sodiumCoolantLoop),
  energyStudy('tokamak-divertor-cassette', 'Tokamak tungsten divertor', 'Physics', ['fusion', 'materials'], ['divertor cassette', 'W-shaped divertor', 'plasma exhaust'], 'W-shaped armor-tiled tungsten exhaust target intercepting scrape-off-layer fusion plasma heat loads at the bottom of a tokamak.', 'Extruded W-profile divertor dome lined with N contoured monoblock thermal-tile ribs.', ['Tile bands', 4, 7, 10], tokamakDivertorCassette),
  energyStudy('marx-impulse-generator', 'Marx high-voltage tower', 'Electronics', ['electromagnetism', 'high-voltage'], ['Marx bank', 'impulse generator', 'spark gap tower'], 'Staged capacitor bank charged in parallel and fired in series via cascading spark gaps to generate megavolt pulses.', 'Vertical stack of N capacitor stages linked by diagonal spark-gap firing switches to a spherical top electrode.', ['Bank stages', 4, 6, 9], marxImpulseGenerator),
  energyStudy('van-de-graaff-column', 'Van de Graaff HV column', 'Physics', ['electromagnetism', 'accelerators'], ['electrostatic accelerator', 'Van de Graaff', 'equipotential rings'], 'High-voltage terminal sphere atop an insulating column ringed by graded equipotential corona shields.', 'Spherical HV dome over an axial charging column surrounded by N coaxial equipotential guard rings.', ['Guard rings', 5, 8, 12], vanDeGraaffColumn),
  energyStudy('turbomolecular-rotor', 'Turbomolecular vacuum rotor', 'Electronics', ['mechanics', 'vacuum'], ['turbo pump', 'molecular pump', 'ultra-high vacuum'], 'Multi-stage high-speed angled turbine rotor compressing stray gas molecules downward into an ultra-high-vacuum foreline.', 'Central spindle carrying N stacked stages of pitched radial molecular-drag turbine blades.', ['Rotor stages', 3, 5, 7], turbomolecularRotor),
  energyStudy('ebeam-lithography-column', 'E-beam lithography column', 'Electronics', ['optics', 'semiconductor'], ['electron beam', 'EBL column', 'magnetic lenses'], 'Cutaway electrostatic-magnetic column focusing a nanometer-scale electron beam onto a resist-coated wafer stage.', 'Cathode emitter, N cutaway electromagnetic focusing lens rings and converging ray envelopes.', ['Focusing lenses', 2, 4, 6], ebeamLithographyColumn),
  energyStudy('synchrotron-monochromator', 'Bragg crystal monochromator', 'Physics', ['optics', 'accelerators'], ['double crystal monochromator', 'X-ray Bragg', 'beamline optics'], 'Offset pair of precision-angled silicon single crystals selecting a narrow X-ray wavelength band via double Bragg reflection.', 'Two offset parallel crystal blocks deflecting a ribbon of N coherent synchrotron X-ray beams.', ['X-ray rays', 3, 5, 7], synchrotronMonochromator),
  energyStudy('acoustic-levitation-array', 'Acoustic levitation array', 'Physics', ['acoustics', 'waves'], ['ultrasonic levitator', 'standing-wave nodes', 'phased acoustics'], 'Opposing curved ultrasonic transducer dishes establishing vertical standing pressure nodes that suspend droplets in mid-air.', 'Opposing concave revolved transducer bowls suspending N oblate droplets along standing-wave nodal curves.', ['Trapped nodes', 3, 5, 7], acousticLevitationArray),
]
