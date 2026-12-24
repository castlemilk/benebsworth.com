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
  type Face3D,
  type Wire3D,
} from './realism'

const { PI, cos, sin, max } = Math
const tau = 2 * PI
const STUDIO = { creaseMode: 'crease' as const, shadow: true, specularRim: true, contrast: 'high' as const }

// NOTE: Never add tag 'modulation' here so registry.test.ts ('Electronics' + 'modulation' === ['qam-constellation']) stays invariant!
function elecStudy(
  id: string,
  title: string,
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
    category: 'Electronics',
    provenance: 'illustrative',
    description,
    basis,
    tags: ['realistic', 'studio-3d', 'hardware', ...tags],
    aliases,
    parameters: [{ key: 'detail', label, min: minV, max: maxV, step: 1, initial }],
    model: ({ detail }) => ({ marks: draw(detail) }),
  }
}

// 1. Cutaway Coaxial N-Type RF Connector
function coaxialRfConnector(threads: number): Mark[] {
  const faces: Face3D[] = [
    ...revolvedSolid3D([[18, -54], [22, -48], [22, 24], [14, 34], [12, 54]], 14, { axis: 'x', sweep: tau * 0.68, startAngle: 0.48, cutRole: 'accent' }),
    ...cylinder3D([-52, 0, 0], [56, 0, 0], 4.5, 4.5, 10, { role: 'accent', capRole: 'accent' }),
  ]
  for (let i = 0; i < threads; i++) {
    const x = -42 + (54 * i) / max(1, threads - 1)
    faces.push(...revolvedSolid3D([[22, x - 1], [25, x], [22, x + 1]], 14, { axis: 'x', sweep: tau * 0.68, startAngle: 0.48, role: 'ink' }))
  }
  return renderScene3D({ faces }, { ...STUDIO, yaw: 0.56, pitch: 0.28 })
}

// 2. Rectangular WR-90 Microwave 90° Waveguide Twist
function microwaveWaveguideTwist(steps: number): Mark[] {
  const faces: Face3D[] = []
  const hw = 18, hh = 9
  const rings: Vec3[][] = []
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const x = -56 + 112 * t
    const a = t * (PI / 2)
    const ca = cos(a), sa = sin(a)
    const corners: Array<[number, number]> = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]]
    rings.push(corners.map(([u, v]): Vec3 => [x, u * ca - v * sa, u * sa + v * ca]))
  }
  for (let i = 0; i < steps; i++) {
    for (let j = 0; j < 4; j++) {
      const jn = (j + 1) % 4
      faces.push({ verts: [rings[i][j], rings[i][jn], rings[i + 1][jn], rings[i + 1][j]], role: j % 2 === 0 ? 'ink' : 'accent', edge: 'fine' })
    }
  }
  // End mounting flanges
  faces.push(
    ...box3D([-58, 0, 0], [5, 46, 30], { role: 'accent' }),
    ...box3D([58, 0, 0], [5, 30, 46], { role: 'accent' }),
  )
  return renderScene3D({ faces }, { ...STUDIO, yaw: 0.56, pitch: 0.3 })
}

// 3. Pyramidal Microwave Standard-Gain Horn Antenna
function pyramidalHornAntenna(corrugations: number): Mark[] {
  const faces: Face3D[] = [
    ...box3D([-54, 0, 0], [28, 16, 24], { role: 'ink' }),
    ...extrudedPrism3D([[-14, -10], [14, -10], [14, 10], [-14, 10]], -40, 56, { axis: 'z', role: 'ink', taper: 2.6 }),
  ]
  const wires: Wire3D[] = []
  for (let i = 1; i <= corrugations; i++) {
    const t = i / (corrugations + 1)
    const z = -40 + 96 * t
    const s = 1 + 1.6 * t
    wires.push({ pts: [[-14 * s, -10 * s, z], [14 * s, -10 * s, z], [14 * s, 10 * s, z], [-14 * s, 10 * s, z]], role: 'accent', stroke: 'hairline', closed: true })
  }
  return renderScene3D({ faces, wires }, { ...STUDIO, yaw: 0.54, pitch: 0.3 })
}

// 4. Axial-Mode Helical Space-Telemetry Antenna
function helicalSpaceAntenna(turns: number): Mark[] {
  const faces: Face3D[] = [
    ...cylinder3D([-58, 0, 0], [-52, 0, 0], 34, 34, 16, { role: 'ink', capRole: 'ink' }),
    ...sweptTube3D(
      (t) => {
        const a = t * tau * turns
        return [-52 + 114 * t, 18 * cos(a), 18 * sin(a)]
      },
      () => 2.6,
      turns * 10,
      5,
      { role: 'accent' },
    ),
  ]
  return renderScene3D({ faces }, { ...STUDIO, yaw: 0.54, pitch: 0.28 })
}

// 5. Yagi–Uda Directional Parasitic Director Boom
function yagiUdaAntenna(directors: number): Mark[] {
  const faces: Face3D[] = [
    ...cylinder3D([-66, 0, 0], [66, 0, 0], 3, 3, 8, { role: 'ink' }),
    // Rear reflector & folded driven dipole
    ...cylinder3D([-56, 0, -44], [-56, 0, 44], 2.2, 2.2, 6, { role: 'ink' }),
    ...cylinder3D([-34, 0, -38], [-34, 0, 38], 3.2, 3.2, 6, { role: 'accent' }),
  ]
  for (let i = 0; i < directors; i++) {
    const x = -10 + (72 * i) / max(1, directors - 1)
    const len = 34 - i * (10 / max(1, directors))
    faces.push(...cylinder3D([x, 0, -len], [x, 0, len], 2, 2, 6, { role: i % 2 === 0 ? 'accent' : 'ink' }))
  }
  return renderScene3D({ faces }, { ...STUDIO, yaw: 0.52, pitch: 0.42 })
}

// 6. Log-Periodic Wideband Dipole Array (LPDA)
function logPeriodicDipole(elements: number): Mark[] {
  const faces: Face3D[] = [
    ...cylinder3D([-68, 3, 0], [68, 3, 0], 2.4, 2, 6, { role: 'ink' }),
    ...cylinder3D([-68, -3, 0], [68, -3, 0], 2.4, 2, 6, { role: 'ink' }),
  ]
  for (let i = 0; i < elements; i++) {
    const t = i / max(1, elements - 1)
    const x = -62 + 124 * t
    const len = 48 * Math.pow(0.84, i)
    faces.push(...cylinder3D([x, i % 2 === 0 ? 3 : -3, -len], [x, i % 2 === 0 ? 3 : -3, len], 2, 2, 6, { role: i % 2 === 0 ? 'accent' : 'ink' }))
  }
  return renderScene3D({ faces }, { ...STUDIO, yaw: 0.56, pitch: 0.42 })
}

// 7. Toroidal Ferrite Core RF Choke Inductor
function toroidalFerriteChoke(turns: number): Mark[] {
  const faces: Face3D[] = [
    ...sweptTube3D((t) => [42 * cos(t * tau), 0, 42 * sin(t * tau)], () => 13, 24, 8, { closed: true, role: 'ink' }),
    ...sweptTube3D(
      (t) => {
        const a = t * tau * 0.85
        const b = t * tau * turns
        const R = 42 + 16 * cos(b)
        return [R * cos(a), 16 * sin(b), R * sin(a)]
      },
      () => 2.2,
      turns * 8,
      5,
      { role: 'accent' },
    ),
  ]
  return renderScene3D({ faces }, { ...STUDIO, yaw: 0.44, pitch: 0.54 })
}

// 8. Air-Dielectric Variable Rotary Tuning Capacitor
function variableAirCapacitor(plates: number): Mark[] {
  const faces: Face3D[] = [
    ...cylinder3D([-52, 0, 0], [52, 0, 0], 4, 4, 8, { role: 'accent' }),
    ...box3D([-44, 0, 0], [5, 56, 56], { role: 'ink' }),
    ...box3D([44, 0, 0], [5, 56, 56], { role: 'ink' }),
  ]
  for (let i = 0; i < plates; i++) {
    const x = -34 + (68 * i) / max(1, plates - 1)
    faces.push(
      ...box3D([x, 12, 10], [2, 24, 34], { role: 'accent' }),
      ...box3D([x + 3, -10, -10], [2, 24, 34], { role: 'ink' }),
    )
  }
  return renderScene3D({ faces }, { ...STUDIO, yaw: 0.56, pitch: 0.34 })
}

// 9. Ceramic High-Voltage Vacuum Relay Switch
function ceramicVacuumRelay(sheds: number): Mark[] {
  const faces: Face3D[] = [
    ...cylinder3D([0, -48, 0], [0, 48, 0], 22, 22, 14, { role: 'ink', capRole: 'accent' }),
    ...cylinder3D([-12, 48, 0], [-12, 66, 0], 4, 4, 8, { role: 'accent' }),
    ...cylinder3D([12, 48, 0], [12, 66, 0], 4, 4, 8, { role: 'accent' }),
  ]
  for (let i = 0; i < sheds; i++) {
    const y = -30 + (60 * i) / max(1, sheds - 1)
    faces.push(...revolvedSolid3D([[22, y - 2], [32, y], [22, y + 2]], 14, { role: i % 2 === 0 ? 'accent' : 'ink' }))
  }
  return renderScene3D({ faces }, { ...STUDIO, yaw: 0.45, pitch: 0.24 })
}

// 10. Extruded Aluminum High-Fin-Density CPU Heatsink
function aluminumCpuHeatsink(fins: number): Mark[] {
  const faces: Face3D[] = [
    ...box3D([0, -24, 0], [92, 10, 74], { role: 'accent' }),
  ]
  for (let i = 0; i < fins; i++) {
    const x = -42 + (84 * i) / max(1, fins - 1)
    faces.push(...box3D([x, 8, 0], [2.4, 54, 70], { role: i % 3 === 0 ? 'accent' : 'ink' }))
  }
  return renderScene3D({ faces }, { ...STUDIO, yaw: 0.58, pitch: 0.34 })
}

// 11. Copper Vapor-Chamber Heatpipe Thermal Tower
function copperHeatpipeTower(pipes: number): Mark[] {
  const faces: Face3D[] = [
    ...box3D([0, -42, 0], [38, 10, 38], { role: 'accent' }),
  ]
  for (let s = 0; s < 7; s++) {
    faces.push(...box3D([0, -6 + s * 9, 0], [74, 2, 46], { role: 'ink' }))
  }
  for (let i = 0; i < pipes; i++) {
    const z = -14 + (28 * i) / max(1, pipes - 1)
    faces.push(
      ...sweptTube3D((t) => [-28 * sin(t * PI) - 8 * (1 - t), -38 + 92 * t, z], () => 3, 14, 5, { role: 'accent' }),
      ...sweptTube3D((t) => [28 * sin(t * PI) + 8 * (1 - t), -38 + 92 * t, z], () => 3, 14, 5, { role: 'accent' }),
    )
  }
  return renderScene3D({ faces }, { ...STUDIO, yaw: 0.54, pitch: 0.26 })
}

// 12. Shrouded Axial Brushless Server Cooling Fan
function axialCoolingFan(blades: number): Mark[] {
  const faces: Face3D[] = [
    ...extrudedPrism3D([[-48, -48], [48, -48], [48, 48], [-48, 48]], -12, 12, { axis: 'z', role: 'ink' }),
    ...cylinder3D([0, 0, -14], [0, 0, 14], 16, 16, 12, { role: 'accent', capRole: 'accent' }),
  ]
  for (let i = 0; i < blades; i++) {
    const a = (tau * i) / blades
    const a2 = a + 0.45
    faces.push({
      verts: [
        [16 * cos(a), 16 * sin(a), -6],
        [42 * cos(a), 42 * sin(a), -8],
        [42 * cos(a2), 42 * sin(a2), 8],
        [16 * cos(a2), 16 * sin(a2), 6],
      ],
      role: i % 2 === 0 ? 'accent' : 'ink',
      edge: 'fine',
    })
  }
  return renderScene3D({ faces }, { ...STUDIO, yaw: 0.46, pitch: 0.34 })
}

// 13. Hybrid Stepper Motor Toothed Stator–Rotor Cutaway
function stepperMotorStator(poles: number): Mark[] {
  const faces: Face3D[] = [
    ...cylinder3D([0, -16, 0], [0, 16, 0], 18, 18, 16, { role: 'accent', capRole: 'accent' }),
    ...cylinder3D([0, -34, 0], [0, 34, 0], 6, 6, 10, { role: 'ink' }),
  ]
  for (let i = 0; i < poles; i++) {
    const a = (tau * i) / poles
    faces.push(...box3D([36 * cos(a), 0, 36 * sin(a)], [12, 28, 12], { role: i % 2 === 0 ? 'ink' : 'accent' }))
  }
  return renderScene3D({ faces }, { ...STUDIO, yaw: 0.48, pitch: 0.44 })
}

// 14. Brushless Outrunner Drone Motor Bell & Windings
function brushlessOutrunnerMotor(slots: number): Mark[] {
  const faces: Face3D[] = [
    ...revolvedSolid3D([[36, -18], [38, 20], [10, 22], [8, 42]], 16, { sweep: tau * 0.68, startAngle: 0.48, cutRole: 'accent' }),
    ...cylinder3D([0, -24, 0], [0, 20, 0], 10, 10, 10, { role: 'ink' }),
  ]
  for (let i = 0; i < slots; i++) {
    const a = (tau * i) / slots
    faces.push(...cylinder3D([12 * cos(a), 0, 12 * sin(a)], [28 * cos(a), 0, 28 * sin(a)], 5.5, 5.5, 6, { role: 'accent' }))
  }
  return renderScene3D({ faces }, { ...STUDIO, yaw: 0.48, pitch: 0.34 })
}

// 15. Surface-Mount QFN Quad-Flat No-Lead IC Package
function qfnSiliconPackage(pins: number): Mark[] {
  const faces: Face3D[] = [
    ...box3D([0, 0, 0], [64, 12, 64], { role: 'ink', topRole: 'ink' }),
    ...box3D([0, 7, 0], [28, 2, 28], { role: 'accent' }),
  ]
  for (let i = 0; i < pins; i++) {
    const d = -24 + (48 * i) / max(1, pins - 1)
    faces.push(
      ...box3D([d, -5, 34], [3.2, 4, 7], { role: 'accent' }),
      ...box3D([d, -5, -34], [3.2, 4, 7], { role: 'accent' }),
      ...box3D([34, -5, d], [7, 4, 3.2], { role: 'accent' }),
      ...box3D([-34, -5, d], [7, 4, 3.2], { role: 'accent' }),
    )
  }
  return renderScene3D({ faces }, { ...STUDIO, yaw: 0.62, pitch: 0.42 })
}

// 16. Ball-Grid-Array (BGA) Flip-Chip Solder Matrix
function bgaSolderMatrix(grid: number): Mark[] {
  const faces: Face3D[] = [
    ...box3D([0, 12, 0], [82, 8, 82], { role: 'ink', topRole: 'accent' }),
    ...box3D([0, 20, 0], [42, 6, 42], { role: 'accent' }),
  ]
  const step = 64 / max(1, grid - 1)
  for (let r = 0; r < grid; r++) {
    for (let c = 0; c < grid; c++) {
      faces.push(...sphere3D([-32 + c * step, 2, -32 + r * step], 3.8, 3.8, 3.8, 6, 4, { role: (r + c) % 2 === 0 ? 'accent' : 'ink', cull: true }))
    }
  }
  return renderScene3D({ faces }, { ...STUDIO, yaw: 0.56, pitch: -0.34 })
}

// 17. Ceramic Dual-Inline Quartz-Window EPROM Package
function ceramicEpromPackage(pins: number): Mark[] {
  const faces: Face3D[] = [
    ...box3D([0, 4, 0], [96, 14, 38], { role: 'ink', topRole: 'ink' }),
    ...box3D([0, 12, 0], [28, 3, 22], { role: 'accent' }),
  ]
  for (let i = 0; i < pins; i++) {
    const x = -40 + (80 * i) / max(1, pins - 1)
    for (const sz of [-21, 21]) {
      faces.push(...box3D([x, -10, sz], [3, 22, 2.5], { role: 'accent' }))
    }
  }
  return renderScene3D({ faces }, { ...STUDIO, yaw: 0.56, pitch: 0.34 })
}

// 18. Duplex Fiber-Optic LC Ceramic Ferrule Transceiver
function fiberOpticLcFerrule(fibers: number): Mark[] {
  const faces: Face3D[] = [
    ...box3D([18, 0, 0], [64, 22, 34], { role: 'ink', topRole: 'ink' }),
    ...cylinder3D([-44, 0, -9], [-14, 0, -9], 4.5, 4.5, 10, { role: 'accent', capRole: 'accent' }),
    ...cylinder3D([-44, 0, 9], [-14, 0, 9], 4.5, 4.5, 10, { role: 'accent', capRole: 'accent' }),
  ]
  const wires: Wire3D[] = []
  for (let i = 0; i < fibers; i++) {
    const z = -9 + (18 * i) / max(1, fibers - 1)
    wires.push({ pts: [[-74, 0, z], [-44, 0, z]], role: 'accent', stroke: 'fine', dash: i % 2 === 0 ? undefined : 'dashed' })
  }
  return renderScene3D({ faces, wires }, { ...STUDIO, yaw: 0.56, pitch: 0.28 })
}

// 19. Coaxial Cavity Combline Microwave Bandpass Filter
function coaxialCavityFilter(cavities: number): Mark[] {
  const faces: Face3D[] = [
    ...box3D([0, -18, 0], [118, 8, 42], { role: 'ink' }),
    ...box3D([0, 0, -19], [118, 32, 4], { role: 'ink' }),
  ]
  for (let i = 0; i < cavities; i++) {
    const x = -44 + (88 * i) / max(1, cavities - 1)
    faces.push(
      ...cylinder3D([x, -14, 0], [x, 14, 0], 6.5, 6.5, 10, { role: 'accent', capRole: 'accent' }),
      ...box3D([x, 16, 0], [4, 6, 4], { role: 'ink' }),
    )
  }
  return renderScene3D({ faces }, { ...STUDIO, yaw: 0.52, pitch: 0.34 })
}

// 20. Traveling-Wave Tube (TWT) Slow-Wave Helix Amplifier
function travelingWaveTube(turns: number): Mark[] {
  const faces: Face3D[] = [
    ...revolvedSolid3D([[18, -68], [20, -42], [14, -36], [14, 42], [22, 52], [20, 68]], 14, { axis: 'x', sweep: tau * 0.65, startAngle: 0.5, cutRole: 'accent' }),
    ...sweptTube3D(
      (t) => {
        const a = t * tau * turns
        return [-38 + 80 * t, 7 * cos(a), 7 * sin(a)]
      },
      () => 1.5,
      turns * 8,
      5,
      { role: 'accent' },
    ),
  ]
  return renderScene3D({ faces }, { ...STUDIO, yaw: 0.52, pitch: 0.28 })
}

// 21. Cavity Magnetron Resonant Anode Block (paired with 3D model!)
function magnetronAnodeCavities(cavities: number): Mark[] {
  const faces: Face3D[] = [
    ...cylinder3D([0, -18, 0], [0, 18, 0], 11, 11, 12, { role: 'accent', capRole: 'accent' }),
  ]
  for (let i = 0; i < cavities; i++) {
    const a = (tau * i) / cavities
    faces.push(
      ...cylinder3D([34 * cos(a), -16, 34 * sin(a)], [34 * cos(a), 16, 34 * sin(a)], 9.5, 9.5, 10, { role: i % 2 === 0 ? 'ink' : 'accent' }),
      ...box3D([22 * cos(a), 0, 22 * sin(a)], [6, 30, 6], { role: 'ink' }),
    )
  }
  return renderScene3D({ faces }, { ...STUDIO, yaw: 0.45, pitch: 0.48 })
}

// 22. Two-Cavity Klystron Electron-Bunching Accelerator
function klystronBuncherTube(cavities: number): Mark[] {
  const faces: Face3D[] = [
    ...cylinder3D([-68, 0, 0], [68, 0, 0], 6, 6, 10, { role: 'ink' }),
  ]
  for (let i = 0; i < cavities; i++) {
    const x = -40 + (80 * i) / max(1, cavities - 1)
    faces.push(...revolvedSolid3D([[8, x - 9], [28, x - 9], [28, x + 9], [8, x + 9]], 14, { axis: 'x', sweep: tau * 0.68, startAngle: 0.48, role: i % 2 === 0 ? 'accent' : 'ink', cutRole: 'accent' }))
  }
  return renderScene3D({ faces }, { ...STUDIO, yaw: 0.54, pitch: 0.28 })
}

// 23. High-Power Insulated-Gate Bipolar Transistor (IGBT) Module
function powerIgbtModule(dies: number): Mark[] {
  const faces: Face3D[] = [
    ...box3D([0, -14, 0], [108, 12, 62], { role: 'ink', topRole: 'ink' }),
    ...box3D([-38, 6, -18], [16, 26, 14], { role: 'accent' }),
    ...box3D([38, 6, -18], [16, 26, 14], { role: 'accent' }),
  ]
  for (let i = 0; i < dies; i++) {
    const x = -34 + (68 * i) / max(1, dies - 1)
    faces.push(...box3D([x, -5, 10], [14, 4, 22], { role: 'accent' }))
  }
  return renderScene3D({ faces }, { ...STUDIO, yaw: 0.56, pitch: 0.34 })
}

// 24. Corrugated Millimeter-Wave Cassegrain Feedhorn
function corrugatedFeedhorn(grooves: number): Mark[] {
  const profile: Array<[number, number]> = [[8, -52]]
  for (let i = 0; i <= grooves; i++) {
    const t = i / grooves
    const y = -46 + 96 * t
    const r = 10 + 34 * t
    profile.push([r, y], [r + 4, y + 2])
  }
  const faces = revolvedSolid3D(profile, 16, { sweep: tau * 0.7, startAngle: 0.45, cutRole: 'accent' })
  return renderScene3D({ faces }, { ...STUDIO, yaw: 0.48, pitch: 0.32 })
}

// 25. Piezoelectric Ultrasonic Transducer Stack
function piezoUltrasonicStack(rings: number): Mark[] {
  const faces: Face3D[] = [
    ...cylinder3D([0, -52, 0], [0, -28, 0], 26, 26, 14, { role: 'ink' }),
    ...revolvedSolid3D([[26, 18], [14, 48], [10, 62]], 14, { role: 'ink', accentBand: (i) => i === 1 }),
  ]
  for (let i = 0; i < rings; i++) {
    const y = -22 + (34 * i) / max(1, rings - 1)
    faces.push(...cylinder3D([0, y - 3, 0], [0, y + 3, 0], 24, 24, 14, { role: i % 2 === 0 ? 'accent' : 'ink' }))
  }
  return renderScene3D({ faces }, { ...STUDIO, yaw: 0.46, pitch: 0.26 })
}

export const STUDIO_ELECTRONICS_STUDIES: readonly Study[] = [
  elecStudy('coaxial-rf-connector', 'Coaxial N-type RF connector', ['radio-frequency', 'cutaway'], ['N connector', '50 ohm coax', 'RF plug'], 'Cutaway precision 50-ohm coaxial RF connector exposing its central brass pin, dielectric insulator and machined coupling threads.', '245° cutaway stepped barrel around a central coaxial pin with N external thread rings.', ['Coupling threads', 4, 7, 10], coaxialRfConnector),
  elecStudy('microwave-waveguide-twist', 'WR-90 90° waveguide twist', ['radio-frequency', 'microwaves'], ['WR-90', 'waveguide twist', 'polarization rotator'], 'Rectangular copper microwave waveguide rotating smoothly by 90 degrees between bolted end flanges to twist TE10 polarization.', 'Helically twisted rectangular waveguide tube terminated by orthogonal bolted flanges.', ['Twist sections', 6, 10, 14], microwaveWaveguideTwist),
  elecStudy('pyramidal-horn-antenna', 'Pyramidal standard-gain horn', ['radio-frequency', 'antennas'], ['horn antenna', 'microwave horn', 'gain standard'], 'Flared pyramidal microwave horn transitioning impedance smoothly from a rectangular feed waveguide into free space.', 'Feed waveguide expanding into a tapered pyramidal horn with N internal phase-flaring contours.', ['Aperture contours', 3, 5, 8], pyramidalHornAntenna),
  elecStudy('helical-space-antenna', 'Axial-mode helical space antenna', ['radio-frequency', 'antennas'], ['helical antenna', 'circular polarization', 'satcom helix'], 'Circularly polarized axial-mode helical telemetry antenna projecting forward from a circular ground-plane reflector.', 'Circular reflector disc launching an N-turn Bishop-swept axial copper helix.', ['Helix turns', 4, 7, 10], helicalSpaceAntenna),
  elecStudy('yagi-uda-antenna', 'Yagi–Uda directional boom array', ['radio-frequency', 'antennas'], ['Yagi antenna', 'parasitic directors', 'VHF boom'], 'End-fire directional antenna coupling a rear reflector and driven dipole to N progressively shorter parasitic director rods.', 'Axial boom carrying reflector, driven element and N tapered parasitic director rods.', ['Director rods', 3, 6, 9], yagiUdaAntenna),
  elecStudy('log-periodic-dipole', 'Log-periodic wideband array', ['radio-frequency', 'antennas'], ['LPDA', 'log-periodic', 'broadband dipole'], 'Frequency-independent wideband dipole array alternating geometrically scaled element pairs along a twin-feeder boom.', 'Twin feeder boom carrying N geometrically tapered alternating dipole pairs.', ['Dipole pairs', 5, 8, 12], logPeriodicDipole),
  elecStudy('toroidal-ferrite-choke', 'Toroidal ferrite RF choke', ['electromagnetism', 'inductors'], ['toroid inductor', 'ferrite choke', 'common mode'], 'High-permeability toroidal ferrite core tightly wound with enameled copper turns to confine magnetic flux and suppress EMI.', 'Shaded toroidal core encircled by an N-turn Bishop-swept copper winding.', ['Copper turns', 8, 14, 20], toroidalFerriteChoke),
  elecStudy('variable-air-capacitor', 'Air-dielectric rotary capacitor', ['radio-frequency', 'capacitors'], ['variable capacitor', 'tuning cap', 'interleaved vanes'], 'Precision air-gap rotary tuning capacitor intermeshing stationary stator plates with rotating shaft-mounted rotor vanes.', 'End frames and rotary shaft interleaving N alternating stator and rotor vane plates.', ['Plate pairs', 4, 7, 10], variableAirCapacitor),
  elecStudy('ceramic-vacuum-relay', 'Ceramic HV vacuum relay switch', ['high-voltage', 'vacuum'], ['vacuum relay', 'kilovolt switch', 'ceramic sheds'], 'High-voltage glazed ceramic vacuum relay corrugated with anti-flashover creepage sheds beneath dual terminal posts.', 'Cylindrical ceramic body ringed by N external insulator sheds and top contact posts.', ['Creepage sheds', 3, 5, 8], ceramicVacuumRelay),
  elecStudy('aluminum-cpu-heatsink', 'High-density aluminum heatsink', ['thermodynamics', 'silicon'], ['extruded heatsink', 'cooling fins', 'thermal dissipation'], 'Machined thermal-spreader base carrying parallel high-aspect extruded aluminum convection fins for dense silicon cooling.', 'Base spreader plate supporting N parallel vertical extruded aluminum cooling fins.', ['Cooling fins', 7, 11, 16], aluminumCpuHeatsink),
  elecStudy('copper-heatpipe-tower', 'Copper heatpipe vapor tower', ['thermodynamics', 'silicon'], ['heatpipe cooler', 'vapor chamber', 'tower heatsink'], 'U-bent phase-change copper heatpipes conducting heat upward from a CPU coldplate through stacked aluminum dissipation fins.', 'Coldplate base routing N pairs of curved copper heatpipes through stacked cooling fins.', ['Heatpipe pairs', 2, 3, 5], copperHeatpipeTower),
  elecStudy('axial-cooling-fan', 'Shrouded axial server fan', ['thermodynamics', 'mechanics'], ['axial fan', 'cooling impeller', 'PWM fan'], 'Square-frame shrouded brushless cooling fan spinning swept high-static-pressure aerodynamic impeller blades.', 'Extruded square fan housing and central hub radiating N pitched 3D impeller blades.', ['Fan blades', 5, 7, 11], axialCoolingFan),
  elecStudy('stepper-motor-stator', 'Stepper motor toothed stator', ['mechanics', 'electromagnetism'], ['stepper motor', 'reluctance poles', 'stator rotor'], 'Cutaway hybrid stepper motor exposing salient wound stator pole shoes aligned around a coaxial permanent-magnet rotor.', 'Central shaft and rotor surrounded by N salient radial electromagnetic stator poles.', ['Stator poles', 6, 8, 12], stepperMotorStator),
  elecStudy('brushless-outrunner-motor', 'Brushless outrunner motor bell', ['mechanics', 'electromagnetism'], ['BLDC outrunner', 'drone motor', 'copper stator'], 'Cutaway high-torque outrunner brushless motor revealing radial copper stator windings inside an outer spinning magnet bell.', 'Cutaway outer rotor bell housing N radial cylindrical stator winding slots.', ['Stator slots', 6, 9, 12], brushlessOutrunnerMotor),
  elecStudy('qfn-silicon-package', 'QFN surface-mount IC package', ['silicon', 'semiconductor'], ['QFN', 'SMD chip', 'no-lead package'], 'Low-profile quad-flat no-lead semiconductor package exposing an exposed silicon die mark and perimeter solderable contact pads.', 'Square molded body bordered on all four sides by N metallic perimeter contact pads.', ['Pins per side', 4, 6, 8], qfnSiliconPackage),
  elecStudy('bga-solder-matrix', 'BGA flip-chip solder matrix', ['silicon', 'semiconductor'], ['ball grid array', 'BGA', 'flip-chip'], 'Underside 3D perspective of a high-pin-count flip-chip BGA package arrayed with an N×N grid of spherical solder bump interconnects.', 'Substrate and silicon die resting over an N×N array of shaded spherical solder balls.', ['Grid width', 4, 6, 7], bgaSolderMatrix),
  elecStudy('ceramic-eprom-package', 'Ceramic quartz-window EPROM', ['silicon', 'memory'], ['UV EPROM', 'CDIP', 'quartz window'], 'Classic ceramic dual-inline package featuring a UV-transparent fused-quartz erasure window over the silicon die and twin pin rows.', 'Ceramic DIP body with recessed quartz die window flanked by N dual-inline lead legs.', ['Pins per side', 6, 8, 12], ceramicEpromPackage),
  elecStudy('fiber-optic-lc-ferrule', 'Duplex LC fiber-optic ferrule', ['photonics', 'networking'], ['LC connector', 'optical ferrule', 'SFP transceiver'], 'High-density duplex optical transceiver module projecting twin precision zirconia alignment ferrules into laser-carrying glass fibers.', 'Transceiver cage extending twin cylindrical ceramic ferrules coupled to N optical beams.', ['Fiber channels', 2, 2, 4], fiberOpticLcFerrule),
  elecStudy('coaxial-cavity-filter', 'Combline microwave cavity filter', ['radio-frequency', 'microwaves'], ['cavity filter', 'combline', 'bandpass RF'], 'Machined aluminum cellular/radar bandpass filter tuning coupled resonant quarter-wave coaxial posts inside a milled chamber.', 'Cutaway milled RF chassis enclosing N coaxial resonant post cavities and tuning screws.', ['Resonant cavities', 3, 5, 7], coaxialCavityFilter),
  elecStudy('traveling-wave-tube', 'Traveling-wave tube helix amp', ['radio-frequency', 'vacuum'], ['TWT', 'TWTA', 'spacecraft amplifier'], 'Cutaway vacuum microwave power amplifier coupling an axial electron beam continuously to a slow-wave helical RF wire.', 'Cutaway vacuum envelope enclosing an N-turn slow-wave helical transmission line.', ['Helix turns', 6, 10, 14], travelingWaveTube),
  elecStudy('magnetron-anode-cavities', 'Cavity magnetron anode block', ['radio-frequency', 'microwaves'], ['magnetron', 'radar oscillator', 'resonant cavities'], 'Cross-sectional solid copper magnetron anode block ringing a central cathode with N coupled cylindrical microwave resonant cavities.', 'Central thermionic cathode encircled by N cylindrical slot-coupled resonant cavities.', ['Anode cavities', 6, 8, 12], magnetronAnodeCavities),
  elecStudy('klystron-buncher-tube', 'Multi-cavity klystron buncher', ['radio-frequency', 'accelerators'], ['klystron', 'velocity bunching', 'RF amplifier'], 'High-power linear-beam vacuum amplifier grouping electrons into dense resonant bunches across N cutaway toroidal RF cavities.', 'Axial drift tube threaded through N cutaway coaxial toroidal microwave cavities.', ['RF cavities', 2, 3, 5], klystronBuncherTube),
  elecStudy('power-igbt-module', 'High-power IGBT inverter module', ['energy', 'semiconductor'], ['IGBT', 'power electronics', 'silicon carbide'], 'Heavy-current traction inverter module mounting parallel silicon-carbide power dies beneath dual copper busbar terminals.', 'Insulated baseplate carrying N parallel power semiconductor dies and twin busbars.', ['Power dies', 3, 4, 6], powerIgbtModule),
  elecStudy('corrugated-feedhorn', 'Corrugated millimeter feedhorn', ['radio-frequency', 'astronomy'], ['corrugated horn', 'radio astronomy', 'scalar feed'], 'Cutaway scalar conical radio-telescope feedhorn machined with quarter-wave internal corrugations for ultra-low sidelobe symmetry.', '250° cutaway conical horn lined with N quarter-wave scalar choke corrugations.', ['Choke grooves', 6, 10, 14], corrugatedFeedhorn),
  elecStudy('piezo-ultrasonic-stack', 'Langevin ultrasonic transducer', ['acoustics', 'mechanics'], ['Langevin horn', 'piezo stack', 'ultrasonic welder'], 'Bolt-clamped Langevin transducer compressing stacked piezoelectric ceramic rings behind an exponentially tapered acoustic amplifying horn.', 'Backing mass, N stacked piezoelectric ceramic discs and an output acoustic amplification horn.', ['Piezo rings', 3, 5, 7], piezoUltrasonicStack),
]
