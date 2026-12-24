import type { Mark, Study } from './definition'
import type { Vec3 } from './engraving'
import {
  box3D,
  cylinder3D,
  extrudedPrism3D,
  geodesicSphere3D,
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

function aeroStudy(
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
    tags: ['scifi', 'futuristic', 'aerospace', 'realistic', ...tags],
    aliases,
    parameters: [{ key: 'detail', label, min: minV, max: maxV, step: 1, initial }],
    model: ({ detail }) => ({ marks: draw(detail) }),
  }
}

// 1. Nuclear Thermal Rocket Engine Cutaway (paired with 3D model!)
function nuclearThermalRocket(rods: number): Mark[] {
  const outerProfile: Array<[number, number]> = [
    [12, 74], [30, 62], [32, 16], [14, -8], [10, -18], [24, -44], [38, -76],
  ]
  const faces: Face3D[] = [
    ...revolvedSolid3D(outerProfile, 16, { sweep: tau * 0.72, startAngle: 0.45, cutRole: 'accent', accentBand: (i) => i === 4 }),
    ...cylinder3D([0, 18, 0], [0, 58, 0], 18, 18, 12, { role: 'accent', capRole: 'accent' }),
  ]
  const wires: Wire3D[] = []
  for (let i = 0; i < rods; i++) {
    const a = (tau * i) / rods
    wires.push({ pts: [[10 * cos(a), 16, 10 * sin(a)], [10 * cos(a), 60, 10 * sin(a)]], role: 'ink', stroke: 'fine' })
  }
  wires.push(
    { pts: [[0, -18, 0], [0, -88, 0]], role: 'accent', stroke: 'fine', dash: 'dashed' },
    { pts: [[-10, -24, 0], [-22, -84, 0]], role: 'accent', stroke: 'hairline' },
    { pts: [[10, -24, 0], [22, -84, 0]], role: 'accent', stroke: 'hairline' },
  )
  return renderScene3D({ faces, wires }, { yaw: 0.42, pitch: 0.24, contrast: 'high' })
}

// 2. VASIMR Variable-Specific-Impulse Magnetoplasma Thruster (paired with 3D model!)
function vasimrThruster(coils: number): Mark[] {
  const faces: Face3D[] = [
    ...revolvedSolid3D([[10, -68], [14, -20], [16, 20], [28, 66]], 14, { axis: 'x', sweep: tau * 0.78, startAngle: 0.35, accentBand: (i) => i === 2 }),
  ]
  const wires: Wire3D[] = []
  for (let i = 0; i < coils; i++) {
    const x = -52 + (94 * i) / max(1, coils - 1)
    const r = i === coils - 1 ? 30 : 22
    faces.push(...revolvedSolid3D([[r - 3, x - 3], [r + 3, x - 3], [r + 3, x + 3], [r - 3, x + 3]], 12, { axis: 'x', role: i % 2 === 0 ? 'accent' : 'ink' }))
  }
  for (let k = -2; k <= 2; k++) {
    wires.push({
      pts: Array.from({ length: 18 }, (_, j): Vec3 => {
        const t = j / 17
        return [-64 + 148 * t, k * (3 + 12 * t * t), 0]
      }),
      role: k === 0 ? 'accent' : 'ink',
      stroke: k === 0 ? 'fine' : 'hairline',
    })
  }
  return renderScene3D({ faces, wires }, { yaw: 0.52, pitch: 0.32 })
}

// 3. Rotating Detonation Engine (RDE) Annular Combustor
function rotatingDetonationEngine(waves: number): Mark[] {
  const faces: Face3D[] = [
    ...revolvedSolid3D([[42, -32], [44, 24], [38, 34]], 18, { sweep: tau * 0.72, startAngle: 0.4, cutRole: 'accent' }),
    ...revolvedSolid3D([[22, -32], [24, 24], [18, 38], [0, 52]], 16, { role: 'ink', accentBand: (i) => i === 1 }),
  ]
  const wires: Wire3D[] = []
  const dots: Dot3D[] = []
  for (let w = 0; w < waves; w++) {
    const a0 = (tau * w) / waves
    const pts = Array.from({ length: 18 }, (_, i): Vec3 => {
      const t = i / 17
      const a = a0 + t * 1.1
      return [33 * cos(a), -28 + 66 * t, 33 * sin(a)]
    })
    wires.push({ pts, role: 'accent', stroke: 'fine', emphasis: true })
    dots.push({ pt: [33 * cos(a0), -26, 33 * sin(a0)], radius: 3.4, role: 'accent' })
  }
  return renderScene3D({ faces, wires, dots }, { yaw: 0.55, pitch: 0.46 })
}

// 4. Hypersonic Scramjet Compression Intake & Combustor
function scramjetIntake(ramps: number): Mark[] {
  const poly: Array<[number, number]> = [[-82, -16], [-30, 12], [24, 16], [82, 26], [82, -18], [20, -10], [-36, -10]]
  const faces: Face3D[] = [
    ...extrudedPrism3D(poly, -22, 22, { axis: 'z', role: 'ink', capRole: 'ink' }),
    ...box3D([22, 0, 0], [34, 8, 36], { role: 'accent' }),
  ]
  const wires: Wire3D[] = []
  for (let i = 0; i < ramps; i++) {
    const x0 = -76 + i * 16
    wires.push({ pts: [[x0, -16, 24], [x0 + 36, 12, 24]], role: 'accent', stroke: 'fine', dash: i > 0 ? 'dashed' : undefined })
  }
  return renderScene3D({ faces, wires }, { yaw: -0.45, pitch: 0.25 })
}

// 5. Heavy Orbital Lander Belly-Flop Aerodynamic Shell
function starshipReentryHull(tiles: number): Mark[] {
  const hull: Array<[number, number]> = [[0, 74], [14, 54], [20, 24], [20, -56], [18, -68]]
  const faces: Face3D[] = [
    ...revolvedSolid3D(hull, 16, { accentBand: (i) => i === 0 }),
    // Forward & aft aerodynamic control flaps
    ...extrudedPrism3D([[18, 42], [38, 28], [36, 12], [18, 18]], -2.5, 2.5, { axis: 'z', role: 'accent' }),
    ...extrudedPrism3D([[-18, 42], [-38, 28], [-36, 12], [-18, 18]], -2.5, 2.5, { axis: 'z', role: 'accent' }),
    ...extrudedPrism3D([[18, -28], [46, -42], [44, -64], [18, -62]], -3, 3, { axis: 'z', role: 'ink' }),
    ...extrudedPrism3D([[-18, -28], [-46, -42], [-44, -64], [-18, -62]], -3, 3, { axis: 'z', role: 'ink' }),
  ]
  const wires: Wire3D[] = []
  for (let i = 0; i < tiles; i++) {
    const y = -52 + (98 * i) / max(1, tiles - 1)
    wires.push({
      pts: Array.from({ length: 13 }, (_, j): Vec3 => {
        const a = -0.9 + (1.8 * j) / 12
        return [21 * cos(a), y, 21 * sin(a)]
      }),
      role: 'accent',
      stroke: 'hairline',
    })
  }
  return renderScene3D({ faces, wires }, { yaw: 0.58, pitch: 0.34 })
}

// 6. Orbital Transfer Tug & Cryogenic Truss
function orbitalTransferTug(tanks: number): Mark[] {
  const faces: Face3D[] = [
    ...cylinder3D([-52, 0, 0], [52, 0, 0], 6, 6, 8, { role: 'ink' }),
    ...revolvedSolid3D([[14, 52], [18, 66], [8, 72]], 12, { axis: 'x', role: 'accent' }),
    ...revolvedSolid3D([[12, -52], [18, -70]], 12, { axis: 'x', role: 'accent' }),
  ]
  for (let i = 0; i < tanks; i++) {
    const a = (tau * i) / tanks
    faces.push(...sphere3D([0, 22 * cos(a), 22 * sin(a)], 18, 11, 11, 10, 6, { role: i % 2 === 0 ? 'ink' : 'accent' }))
  }
  // Paired solar wing arrays
  faces.push(
    ...box3D([22, 0, 48], [16, 1.5, 42], { role: 'ink' }),
    ...box3D([22, 0, -48], [16, 1.5, 42], { role: 'ink' }),
  )
  return renderScene3D({ faces }, { yaw: 0.62, pitch: 0.38 })
}

// 7. Lunar Descent Lander Octagonal Stage
function lunarLanderStage(legs: number): Mark[] {
  const oct: Array<[number, number]> = Array.from({ length: 8 }, (_, i) => [32 * cos((tau * i) / 8), 32 * sin((tau * i) / 8)])
  const faces: Face3D[] = [
    ...extrudedPrism3D(oct, -14, 14, { axis: 'y', role: 'ink', capRole: 'accent' }),
    ...geodesicSphere3D([0, 32, 0], 20, 1, { role: 'ink' }),
    ...revolvedSolid3D([[8, -14], [18, -32]], 12, { role: 'accent' }),
  ]
  const wires: Wire3D[] = []
  const dots: Dot3D[] = []
  for (let i = 0; i < legs; i++) {
    const a = (tau * i) / legs + PI / 4
    const hip: Vec3 = [30 * cos(a), 4, 30 * sin(a)]
    const foot: Vec3 = [62 * cos(a), -44, 62 * sin(a)]
    const brace: Vec3 = [28 * cos(a), -12, 28 * sin(a)]
    wires.push({ pts: [hip, foot], role: 'ink', stroke: 'fine' }, { pts: [brace, foot], role: 'accent', stroke: 'hairline' })
    dots.push({ pt: foot, radius: 3.4, role: 'accent' })
  }
  return renderScene3D({ faces, wires, dots }, { yaw: 0.45, pitch: 0.36 })
}

// 8. Martian Skycrane Powered Descent Rig
function martianSkycrane(thrusters: number): Mark[] {
  const faces: Face3D[] = [
    ...box3D([0, 32, 0], [56, 12, 34], { role: 'ink', topRole: 'accent' }),
    // Suspended rover beneath bridle cables
    ...box3D([0, -28, 0], [34, 14, 24], { role: 'accent' }),
  ]
  const wires: Wire3D[] = [
    { pts: [[-18, 26, -10], [-14, -21, -8]], role: 'ink', stroke: 'hairline', dash: 'dashed' },
    { pts: [[18, 26, -10], [14, -21, -8]], role: 'ink', stroke: 'hairline', dash: 'dashed' },
    { pts: [[-18, 26, 10], [-14, -21, 8]], role: 'ink', stroke: 'hairline', dash: 'dashed' },
    { pts: [[18, 26, 10], [14, -21, 8]], role: 'ink', stroke: 'hairline', dash: 'dashed' },
  ]
  for (let i = 0; i < thrusters; i++) {
    const a = (tau * i) / thrusters + PI / 4
    const p0: Vec3 = [24 * cos(a), 32, 16 * sin(a)]
    const p1: Vec3 = [44 * cos(a), 20, 30 * sin(a)]
    faces.push(...cylinder3D(p0, p1, 4.5, 7, 8, { role: 'accent' }))
    wires.push({ pts: [p1, [54 * cos(a), -8, 38 * sin(a)]], role: 'accent', stroke: 'hairline', dash: 'dotted' })
  }
  return renderScene3D({ faces, wires }, { yaw: 0.56, pitch: 0.3 })
}

// 9. Hall-Effect Ion Thruster Magnetic Channel
function hallIonThruster(magnets: number): Mark[] {
  const faces: Face3D[] = [
    ...revolvedSolid3D([[36, -18], [40, 16], [30, 18], [26, -14]], 18, { sweep: tau * 0.75, startAngle: 0.4, cutRole: 'accent' }),
    ...cylinder3D([0, -18, 0], [0, 18, 0], 14, 14, 12, { role: 'ink', capRole: 'accent' }),
  ]
  const wires: Wire3D[] = []
  for (let i = 0; i < magnets; i++) {
    const a = (tau * i) / magnets
    faces.push(...cylinder3D([44 * cos(a), -14, 44 * sin(a)], [44 * cos(a), 14, 44 * sin(a)], 5, 5, 8, { role: i % 2 === 0 ? 'accent' : 'ink' }))
    wires.push({ pts: [[28 * cos(a), 18, 28 * sin(a)], [34 * cos(a), 64, 34 * sin(a)]], role: 'accent', stroke: 'hairline' })
  }
  return renderScene3D({ faces, wires }, { yaw: 0.48, pitch: 0.52 })
}

// 10. Alcubierre Warp-Coil Nacelle Cutaway
function warpNacelleCutaway(coils: number): Mark[] {
  const faces: Face3D[] = [
    ...revolvedSolid3D([[0, -78], [16, -64], [20, 56], [14, 74], [0, 82]], 14, { axis: 'x', sweep: tau * 0.65, startAngle: 0.5, cutRole: 'accent' }),
  ]
  for (let i = 0; i < coils; i++) {
    const x = -52 + (104 * i) / max(1, coils - 1)
    faces.push(...revolvedSolid3D([[12, x - 3], [16, x - 3], [16, x + 3], [12, x + 3]], 12, { axis: 'x', role: 'accent' }))
  }
  const wires: Wire3D[] = [
    { pts: [[-72, 0, 0], [72, 0, 0]], role: 'accent', stroke: 'fine', emphasis: true },
  ]
  return renderScene3D({ faces, wires }, { yaw: 0.54, pitch: 0.34 })
}

// 11. Orbital Electromagnetic Railgun Turret
function orbitalRailgunTurret(capacitors: number): Mark[] {
  const faces: Face3D[] = [
    ...cylinder3D([0, -32, 0], [0, -14, 0], 34, 28, 12, { role: 'ink' }),
    ...box3D([-12, 4, 0], [44, 24, 28], { role: 'ink', topRole: 'accent' }),
    // Twin parallel accelerator rails
    ...box3D([42, 11, 0], [76, 5, 10], { role: 'accent' }),
    ...box3D([42, -1, 0], [76, 5, 10], { role: 'accent' }),
  ]
  for (let i = 0; i < capacitors; i++) {
    const x = 12 + (58 * i) / max(1, capacitors - 1)
    faces.push(...box3D([x, 5, 0], [4, 18, 16], { role: 'ink' }))
  }
  const wires: Wire3D[] = [
    { pts: [[80, 5, 0], [108, 5, 0]], role: 'accent', stroke: 'fine', dash: 'dashed' },
  ]
  return renderScene3D({ faces, wires }, { yaw: 0.56, pitch: 0.3 })
}

// 12. Deep-Space Centrifuge Interstellar Cruiser
function centrifugeCruiser(rings: number): Mark[] {
  const faces: Face3D[] = [
    ...cylinder3D([-84, 0, 0], [78, 0, 0], 5, 5, 10, { role: 'ink' }),
    ...revolvedSolid3D([[5, 72], [18, 86], [0, 96]], 12, { axis: 'x', role: 'accent' }),
    ...revolvedSolid3D([[12, -84], [22, -98]], 12, { axis: 'x', role: 'accent' }),
  ]
  const wires: Wire3D[] = []
  for (let r = 0; r < rings; r++) {
    const x = -34 + (68 * r) / max(1, rings - 1)
    const R = 36 - r * 3
    faces.push(
      ...sweptTube3D((t) => [x, R * cos(t * tau), R * sin(t * tau)], () => 4.2, 18, 6, { closed: true, role: r % 2 === 0 ? 'ink' : 'accent' }),
    )
    for (let s = 0; s < 4; s++) {
      const a = (tau * s) / 4 + r * 0.4
      wires.push({ pts: [[x, 0, 0], [x, R * cos(a), R * sin(a)]], role: 'ink', stroke: 'fine' })
    }
  }
  return renderScene3D({ faces, wires }, { yaw: 0.58, pitch: 0.34 })
}

// 13. Toroidal Aerospike Altitude-Compensating Nozzle
function aerospikeNozzle(cells: number): Mark[] {
  const spike: Array<[number, number]> = [[0, -64], [8, -42], [20, -14], [36, 18], [44, 34]]
  const faces: Face3D[] = [
    ...revolvedSolid3D(spike, 18, { role: 'ink', accentBand: (i) => i === 3 }),
    ...revolvedSolid3D([[44, 34], [52, 42], [48, 56], [34, 56]], 18, { role: 'accent' }),
  ]
  const wires: Wire3D[] = []
  for (let i = 0; i < cells; i++) {
    const a = (tau * i) / cells
    wires.push({
      pts: [[44 * cos(a), 34, 44 * sin(a)], [22 * cos(a), -12, 22 * sin(a)], [14 * cos(a), -62, 14 * sin(a)]],
      role: 'accent',
      stroke: 'hairline',
    })
  }
  return renderScene3D({ faces, wires }, { yaw: 0.42, pitch: 0.36 })
}

// 14. Stealth Cranked-Kite UCAV Flying Wing
function stealthFlyingWing(ribs: number): Mark[] {
  const wing: Array<[number, number]> = [
    [0, 56], [24, 32], [78, -6], [68, -24], [34, -14], [14, -36],
    [0, -24], [-14, -36], [-34, -14], [-68, -24], [-78, -6], [-24, 32],
  ]
  const faces: Face3D[] = [
    ...extrudedPrism3D(wing, -3, 3, { axis: 'y', role: 'ink', capRole: 'ink', taper: 0.88 }),
    ...extrudedPrism3D([[0, 44], [12, 12], [0, -14], [-12, 12]], 3, 12, { axis: 'y', role: 'accent', taper: 0.45 }),
  ]
  const wires: Wire3D[] = []
  for (let i = 1; i <= ribs; i++) {
    const s = i / (ribs + 1)
    wires.push({ pts: [[-70 * s, 28 - 44 * s, 4], [0, 44 - 22 * s, 10], [70 * s, 28 - 44 * s, 4]], role: 'accent', stroke: 'hairline' })
  }
  return renderScene3D({ faces, wires }, { yaw: 0.52, pitch: 0.62 })
}

// 15. VTOL Ducted Tilt-Rotor Cargo Drone
function vtolTiltRotor(blades: number): Mark[] {
  const faces: Face3D[] = [
    ...box3D([0, 0, 0], [42, 16, 22], { role: 'ink', topRole: 'accent' }),
    ...box3D([0, 2, 0], [92, 4, 14], { role: 'ink' }),
  ]
  const wires: Wire3D[] = []
  for (const sx of [-48, 48]) {
    faces.push(...revolvedSolid3D([[18, -5], [20, 5], [16, 5], [14, -5]], 14, { offset: [sx, 8, 0], role: 'accent' }))
    for (let b = 0; b < blades; b++) {
      const a = (tau * b) / blades
      wires.push({ pts: [[sx, 8, 0], [sx + 16 * cos(a), 8, 16 * sin(a)]], role: 'ink', stroke: 'fine' })
    }
  }
  return renderScene3D({ faces, wires }, { yaw: 0.48, pitch: 0.46 })
}

// 16. Hypersonic Caret-Wing Waverider
function hypersonicWaverider(strakes: number): Mark[] {
  const faces: Face3D[] = [
    ...extrudedPrism3D([[0, 74], [52, -48], [18, -32], [0, -56], [-18, -32], [-52, -48]], -4, 4, { axis: 'y', role: 'ink', taper: 0.72 }),
    ...extrudedPrism3D([[0, 62], [14, -36], [-14, -36]], 4, 16, { axis: 'y', role: 'accent', taper: 0.35 }),
  ]
  const wires: Wire3D[] = []
  for (let i = 1; i <= strakes; i++) {
    const t = i / (strakes + 1)
    wires.push({ pts: [[0, 74, 0], [56 * t, -52, -6], [-56 * t, -52, -6], [0, 74, 0]], role: 'accent', stroke: 'hairline', dash: 'dashed' })
  }
  return renderScene3D({ faces, wires }, { yaw: 0.62, pitch: 0.56 })
}

// 17. Space-Elevator Electromagnetic Climber Carriage
function spaceElevatorClimber(rollers: number): Mark[] {
  const faces: Face3D[] = [
    ...box3D([0, 0, 0], [4, 140, 2], { role: 'accent' }),
    ...extrudedPrism3D([[-24, -18], [24, -18], [32, 0], [24, 18], [-24, 18], [-32, 0]], -18, 18, { axis: 'y', role: 'ink', capRole: 'accent' }),
    ...box3D([0, -24, 0], [72, 2, 28], { role: 'accent' }),
  ]
  for (let i = 0; i < rollers; i++) {
    const y = -12 + (24 * i) / max(1, rollers - 1)
    faces.push(
      ...cylinder3D([-10, y, -6], [-10, y, 6], 4, 4, 8, { role: 'accent' }),
      ...cylinder3D([10, y, -6], [10, y, 6], 4, 4, 8, { role: 'accent' }),
    )
  }
  return renderScene3D({ faces }, { yaw: 0.54, pitch: 0.32 })
}

// 18. Orbital Laser Debris-Broom Satellite
function orbitalLaserBroom(mirrors: number): Mark[] {
  const faces: Face3D[] = [
    ...box3D([0, 0, 0], [24, 24, 28], { role: 'ink', topRole: 'accent' }),
    ...revolvedSolid3D([[12, 14], [24, 28], [22, 30], [10, 16]], 14, { axis: 'z', role: 'accent' }),
    ...box3D([-52, 0, 0], [58, 2, 18], { role: 'ink' }),
    ...box3D([52, 0, 0], [58, 2, 18], { role: 'ink' }),
  ]
  const wires: Wire3D[] = []
  for (let i = 0; i < mirrors; i++) {
    const a = (tau * i) / mirrors
    wires.push({ pts: [[18 * cos(a), 18 * sin(a), 26], [0, 0, 86]], role: 'accent', stroke: 'hairline' })
  }
  wires.push({ pts: [[0, 0, 14], [0, 0, 92]], role: 'accent', stroke: 'fine', emphasis: true })
  return renderScene3D({ faces, wires }, { yaw: 0.64, pitch: 0.34 })
}

// 19. Interstellar Laser-Pushed Wafer Lightsail Probe
function waferLightsailProbe(vanes: number): Mark[] {
  const faces: Face3D[] = [
    ...revolvedSolid3D([[4, 0], [56, 12], [58, 13], [4, 2]], 18, { role: 'ink', accentBand: (i) => i === 0 }),
    ...box3D([0, -14, 0], [10, 6, 10], { role: 'accent' }),
  ]
  const wires: Wire3D[] = []
  for (let i = 0; i < vanes; i++) {
    const a = (tau * i) / vanes
    wires.push({ pts: [[56 * cos(a), 12, 56 * sin(a)], [0, -14, 0]], role: 'accent', stroke: 'hairline' })
  }
  return renderScene3D({ faces, wires }, { yaw: 0.45, pitch: 0.48 })
}

// 20. Cryogenic Rocket Turbopump Impeller
function cryoTurbopumpImpeller(vanes: number): Mark[] {
  const faces: Face3D[] = [
    ...revolvedSolid3D([[8, 24], [14, 14], [44, -8], [44, -14], [8, -14]], 16, { role: 'ink', accentBand: (i) => i === 0 }),
  ]
  for (let i = 0; i < vanes; i++) {
    const a0 = (tau * i) / vanes
    const blade: Vec3[] = []
    const bladeTop: Vec3[] = []
    for (let k = 0; k <= 5; k++) {
      const t = k / 5
      const r = 12 + 32 * t
      const a = a0 + 0.85 * t * t
      const y = 16 - 24 * t
      blade.push([r * cos(a), y, r * sin(a)])
      bladeTop.push([r * cos(a), y + 8, r * sin(a)])
    }
    for (let k = 0; k < 5; k++) {
      faces.push({ verts: [blade[k], blade[k + 1], bladeTop[k + 1], bladeTop[k]], role: i % 2 === 0 ? 'accent' : 'ink', edge: 'fine' })
    }
  }
  return renderScene3D({ faces }, { yaw: 0.48, pitch: 0.64 })
}

// 21. Gimbaled Multi-Nozzle Engine Cluster
function gimbaledNozzleCluster(ringCount: number): Mark[] {
  const faces: Face3D[] = [
    ...cylinder3D([0, 26, 0], [0, 42, 0], 50, 48, 16, { role: 'ink', capRole: 'accent' }),
    ...revolvedSolid3D([[7, 26], [14, -16]], 10, { role: 'accent' }),
  ]
  for (let i = 0; i < ringCount; i++) {
    const a = (tau * i) / ringCount
    faces.push(...revolvedSolid3D([[6, 26], [12, -14]], 10, { offset: [30 * cos(a), 0, 30 * sin(a)], role: i % 2 === 0 ? 'ink' : 'accent' }))
  }
  return renderScene3D({ faces }, { yaw: 0.45, pitch: -0.44 })
}

// 22. Expandable Ribbed Orbital Habitat Module
function inflatableOrbitalHab(lobes: number): Mark[] {
  const faces: Face3D[] = [
    ...cylinder3D([-66, 0, 0], [-42, 0, 0], 14, 14, 12, { role: 'accent' }),
    ...cylinder3D([42, 0, 0], [66, 0, 0], 14, 14, 12, { role: 'accent' }),
  ]
  const uSteps = lobes * 2
  const profile: Array<[number, number]> = [[14, -42], [32, -30], [36, 0], [32, 30], [14, 42]]
  faces.push(...revolvedSolid3D(profile, uSteps, { axis: 'x', role: 'ink', accentBand: (i) => i === 1 || i === 2 }))
  const wires: Wire3D[] = []
  for (let i = 0; i < lobes; i++) {
    const a = (tau * i) / lobes
    wires.push({
      pts: profile.map(([r, x]): Vec3 => [x, (r + 1) * cos(a), (r + 1) * sin(a)]),
      role: 'accent',
      stroke: 'fine',
    })
  }
  return renderScene3D({ faces, wires }, { yaw: 0.55, pitch: 0.34 })
}

// 23. Planetary Atmospheric Entry Aeroshell Probe
function planetaryAeroshell(ribs: number): Mark[] {
  const profile: Array<[number, number]> = [[0, -34], [28, -22], [58, 6], [42, 22], [18, 28], [0, 30]]
  const faces: Face3D[] = [
    ...revolvedSolid3D(profile, 18, { sweep: tau * 0.72, startAngle: 0.45, cutRole: 'accent', accentBand: (i) => i <= 1 }),
    ...sphere3D([0, 4, 0], 16, 12, 16, 10, 6, { role: 'accent' }),
  ]
  const wires: Wire3D[] = []
  for (let i = 0; i < ribs; i++) {
    const x = -54 + (108 * i) / max(1, ribs - 1)
    wires.push({ pts: [[x, -52, 0], [x * 1.15, -36 + abs(x) * 0.35, 0]], role: 'accent', stroke: 'hairline', dash: 'dotted' })
  }
  return renderScene3D({ faces, wires }, { yaw: 0.44, pitch: 0.38 })
}

// 24. Point-Defense Electromagnetic Coilgun Mount
function pointDefenseCoilgun(stages: number): Mark[] {
  const faces: Face3D[] = [
    ...cylinder3D([0, -24, 0], [0, -10, 0], 26, 20, 12, { role: 'ink' }),
    ...box3D([-8, 4, 0], [32, 18, 22], { role: 'ink', topRole: 'accent' }),
    ...cylinder3D([8, 6, 0], [74, 16, 0], 4, 3.5, 8, { role: 'ink' }),
  ]
  for (let i = 0; i < stages; i++) {
    const t = (i + 0.5) / stages
    const x = 14 + 54 * t
    const y = 7 + 9 * t
    faces.push(...cylinder3D([x - 2, y - 0.3, 0], [x + 2, y + 0.3, 0], 7.5, 7.5, 8, { role: 'accent' }))
  }
  return renderScene3D({ faces }, { yaw: 0.55, pitch: 0.28 })
}

// 25. Asteroid Capture Articulated Claw Spacecraft
function asteroidCaptureClaw(arms: number): Mark[] {
  const faces: Face3D[] = [
    ...cylinder3D([0, 26, 0], [0, 52, 0], 22, 18, 12, { role: 'ink', capRole: 'accent' }),
    ...geodesicSphere3D([0, -16, 0], 20, 1, { role: 'ink' }),
  ]
  for (let i = 0; i < arms; i++) {
    const a = (tau * i) / arms
    const p0: Vec3 = [20 * cos(a), 26, 20 * sin(a)]
    const p1: Vec3 = [44 * cos(a), -2, 44 * sin(a)]
    const p2: Vec3 = [26 * cos(a), -36, 26 * sin(a)]
    faces.push(
      ...cylinder3D(p0, p1, 3.5, 3, 6, { role: 'accent' }),
      ...cylinder3D(p1, p2, 3, 2, 6, { role: 'ink' }),
    )
  }
  return renderScene3D({ faces }, { yaw: 0.52, pitch: 0.32 })
}

const { abs } = Math

export const REAL_AEROSPACE_STUDIES: readonly Study[] = [
  aeroStudy('nuclear-thermal-rocket', 'Nuclear thermal rocket cutaway', 'Physics', ['propulsion', 'cutaway'], ['NTR engine', 'nuclear rocket', 'fission thruster'], 'Shaded 3D cutaway of a solid-core nuclear thermal rocket showing fuel-element control rods feeding a de Laval bell nozzle.', 'Revolved 260° cutaway shell with cylindrical reactor core, axial control rods and exhaust expansion cone.', ['Fuel rods', 4, 8, 12], nuclearThermalRocket),
  aeroStudy('vasimr-plasma-thruster', 'VASIMR magnetoplasma thruster', 'Physics', ['propulsion', 'plasma'], ['VASIMR', 'magnetoplasma engine', 'ICRF thruster'], 'Cutaway three-stage variable specific impulse magnetoplasma rocket with superconducting solenoid rings and magnetic nozzle.', 'Coaxial cutaway quartz plasma tube encircled by N superconducting solenoids and diverging magnetic field lines.', ['Solenoid rings', 3, 5, 7], vasimrThruster),
  aeroStudy('rotating-detonation-engine', 'Rotating detonation combustor', 'Physics', ['propulsion', 'thermodynamics'], ['RDE', 'detonation wave engine', 'annular combustor'], 'Annular rocket combustor sustaining continuous supersonic detonation waves racing around a central plug.', 'Cutaway coaxial annulus with helical supersonic shock fronts spiraling from the injector ring.', ['Detonation waves', 1, 3, 5], rotatingDetonationEngine),
  aeroStudy('scramjet-compression-intake', 'Hypersonic scramjet intake', 'Physics', ['propulsion', 'fluid-dynamics'], ['scramjet', 'supersonic combustion', 'oblique shock'], 'Shaded 3D hypersonic air-breathing duct compressing incoming Mach-7 airflow via oblique shock ramps into a flameholder.', 'Extruded variable-area compression duct with oblique shock trains converging onto the isolator lip.', ['Shock ramps', 2, 4, 6], scramjetIntake),
  aeroStudy('starship-reentry-hull', 'Belly-flop orbital reentry hull', 'Illustration', ['spacecraft', 'reentry'], ['reentry ship', 'aerodynamic flaps', 'heatshield tiles'], 'Heavy reusable stainless-steel spacecraft with four articulated aerodynamic flaps and windward thermal-tile courses.', 'Revolved ogive hull with four extruded control surfaces and circumferential windward heatshield courses.', ['Tile courses', 4, 7, 11], starshipReentryHull),
  aeroStudy('orbital-transfer-tug', 'Cryogenic orbital transfer tug', 'Illustration', ['spacecraft', 'orbital'], ['space tug', 'cryogenic truss', 'orbital ferry'], 'Modular cislunar logistics tug carrying clustered spherical cryogenic propellant tanks along a central spine truss.', 'Axial spine bus surrounded by N spherical LOX/LH2 tanks, docking adapter and twin solar wings.', ['Propellant tanks', 3, 4, 6], orbitalTransferTug),
  aeroStudy('lunar-lander-stage', 'Octagonal lunar descent lander', 'Illustration', ['spacecraft', 'landing'], ['lunar module', 'descent stage', 'lander legs'], 'Faceted octagonal descent chassis topped by a geodesic ascent pressure cabin and splayed shock-absorbing landing gear.', 'Extruded octagonal descent bus with icosahedral cabin dome and N triangulated crush-core legs.', ['Landing legs', 3, 4, 6], lunarLanderStage),
  aeroStudy('martian-skycrane-rig', 'Martian skycrane descent rig', 'Illustration', ['spacecraft', 'robotics'], ['skycrane', 'Mars EDL', 'bridle descent'], 'Powered descent stage hovering on canted retro-rockets while lowering a planetary rover on a four-cable nylon bridle.', 'Shaded upper descent chassis with N canted rocket pods and four tensioned suspension cables.', ['Retro thrusters', 4, 6, 8], martianSkycrane),
  aeroStudy('hall-ion-thruster', 'Hall-effect ion thruster', 'Electronics', ['propulsion', 'plasma'], ['Hall thruster', 'xenon ion drive', 'electric propulsion'], 'Cutaway annular ceramic discharge channel surrounded by electromagnetic coils accelerating a collimated xenon ion plume.', 'Cutaway annular discharge ring with N perimeter electromagnet poles and axial ion beam lines.', ['Field coils', 4, 8, 12], hallIonThruster),
  aeroStudy('warp-nacelle-cutaway', 'Alcubierre warp-coil nacelle', 'Physics', ['spacecraft', 'relativity'], ['warp nacelle', 'field coils', 'metric drive'], 'Sectioned sleek starship propulsion nacelle exposing stacked superconducting field-shaping torus coils.', '65% longitudinal revolved hull cutaway revealing N coaxial toroidal field coils along an energy conduit.', ['Field coils', 4, 7, 10], warpNacelleCutaway),
  aeroStudy('orbital-railgun-turret', 'Orbital railgun turret mount', 'Electronics', ['electromagnetism', 'spacecraft'], ['railgun', 'Lorentz launcher', 'mass accelerator'], 'Twin-rail electromagnetic mass accelerator on a slewing turret with pulsed capacitor containment ribs.', 'Pedestal turret housing supporting parallel conductor rails bridged by N structural containment ribs.', ['Containment ribs', 3, 6, 9], orbitalRailgunTurret),
  aeroStudy('centrifuge-cruiser', 'Interstellar centrifuge cruiser', 'Illustration', ['spacecraft', 'megastructure'], ['centrifuge ship', 'artificial gravity ship', 'interstellar cruiser'], 'Deep-space exploration vessel featuring counter-rotating habitat rings mounted along a central fusion spine.', 'Central axial truss carrying N swept toroidal habitat rings with radial pressurized elevator spokes.', ['Habitat rings', 2, 3, 4], centrifugeCruiser),
  aeroStudy('aerospike-nozzle', 'Toroidal aerospike nozzle', 'Physics', ['propulsion', 'fluid-dynamics'], ['aerospike', 'altitude compensating nozzle', 'plug nozzle'], 'Altitude-compensating truncated plug nozzle expanding exhaust against ambient atmospheric pressure.', 'Revolved parabolic central plug surrounded by an annular combustor cowl and N exhaust expansion streamlines.', ['Combustor cells', 8, 14, 20], aerospikeNozzle),
  aeroStudy('stealth-flying-wing', 'Stealth cranked-kite UCAV', 'Illustration', ['aircraft', 'stealth'], ['flying wing', 'stealth drone', 'UCAV'], 'Faceted low-observable tailless flying-wing airframe with sawtooth trailing edges and dorsal intake ridge.', 'Tapered extruded cranked-kite planform with faceted dorsal spine and internal radar-absorbent ribs.', ['Wing ribs', 2, 4, 6], stealthFlyingWing),
  aeroStudy('vtol-tilt-rotor', 'VTOL ducted tilt-rotor craft', 'Illustration', ['aircraft', 'robotics'], ['VTOL drone', 'tilt rotor', 'ducted fan'], 'Twin-nacelle vertical-takeoff transport with shrouded coaxial ducted fans mounted at the wingtips.', 'Central fuselage box and high wing carrying twin revolved rotor shrouds with N fan blades each.', ['Fan blades', 3, 5, 7], vtolTiltRotor),
  aeroStudy('hypersonic-waverider', 'Hypersonic caret waverider', 'Physics', ['aircraft', 'fluid-dynamics'], ['waverider', 'caret wing', 'Mach 10 glider'], 'Swept delta lifting body engineered to ride directly atop its own attached oblique bow shockwave.', 'Faceted tapered lifting delta with dorsal ridge and attached shockwave plane projections.', ['Shock strakes', 2, 4, 6], hypersonicWaverider),
  aeroStudy('space-elevator-climber', 'Space-elevator ribbon climber', 'Illustration', ['megastructure', 'robotics'], ['orbital climber', 'tether carriage', 'space elevator'], 'Laser-beamed climber carriage gripping a carbon-nanotube orbital tether with opposing traction roller banks.', 'Vertical tether ribbon passing through a hexagonal climber chassis with N opposing drive rollers and lower photovoltaic receiver.', ['Traction rollers', 2, 4, 6], spaceElevatorClimber),
  aeroStudy('orbital-laser-broom', 'Orbital debris laser broom', 'Electronics', ['optics', 'spacecraft'], ['laser broom', 'debris ablation', 'orbital defense'], 'Solar-powered orbital station focusing a pulsed ablation mirror onto tumbling space debris to lower its perigee.', 'Satellite bus with twin solar wings, parabolic beam director and N converging optical rays.', ['Beam rays', 4, 8, 12], orbitalLaserBroom),
  aeroStudy('wafer-lightsail-probe', 'Laser-pushed lightsail probe', 'Physics', ['optics', 'spacecraft'], ['Breakthrough Starshot', 'gram sail', 'photonic sail'], 'Ultra-thin parabolic dielectric lightsail tethered to a gram-scale nanocraft payload for relativistic interstellar flight.', 'Revolved shallow parabolic reflector dish linked by N tensile suspension vanes to a central wafer payload.', ['Suspension vanes', 4, 8, 12], waferLightsailProbe),
  aeroStudy('cryo-turbopump-impeller', 'Cryogenic turbopump impeller', 'Electronics', ['propulsion', 'mechanics'], ['rocket impeller', 'centrifugal pump', 'turbopump'], 'High-RPM liquid-oxygen centrifugal impeller with backward-swept 3D helical inducer blades.', 'Revolved conical hub carrying N swept logarithmic 3D impeller vanes projected in high-angle perspective.', ['Impeller vanes', 5, 8, 12], cryoTurbopumpImpeller),
  aeroStudy('gimbaled-nozzle-cluster', 'Gimbaled multi-nozzle cluster', 'Physics', ['propulsion', 'spacecraft'], ['booster cluster', 'rocket stage', 'engine bell ring'], 'Heavy-lift first-stage thrust puck packing a central core bell surrounded by a ring of gimbaled booster nozzles.', 'Cylindrical thrust structure mounting one central nozzle and N perimeter bell nozzles in upward perspective.', ['Outer nozzles', 6, 8, 12], gimbaledNozzleCluster),
  aeroStudy('inflatable-orbital-hab', 'Expandable orbital habitat', 'Illustration', ['spacecraft', 'architecture'], ['inflatable habitat', 'transhab', 'orbital module'], 'Soft-goods Kevlar-restrained expandable space station module flanked by rigid aluminum docking nodes.', 'Ribbed revolved pressure hull bounded by axial docking collars and N external restraint straps.', ['Restraint straps', 6, 10, 14], inflatableOrbitalHab),
  aeroStudy('planetary-aeroshell', 'Atmospheric entry aeroshell', 'Physics', ['spacecraft', 'reentry'], ['heatshield probe', 'entry capsule', 'blunt body'], 'Cutaway 70°-sphere-cone planetary entry capsule shielding an inner scientific descent sphere behind a phenolic ablator.', 'Cutaway blunt-cone aeroshell revealing an internal descent payload sphere and bow-shock standoff streams.', ['Flow streams', 5, 9, 13], planetaryAeroshell),
  aeroStudy('point-defense-coilgun', 'Point-defense coilgun mount', 'Electronics', ['electromagnetism', 'spacecraft'], ['coilgun', 'Gauss cannon', 'point defense'], 'Multi-stage electromagnetic induction launcher on a stabilized naval/orbital turret with sequential accelerator coils.', 'Turret pedestal and breech housing supporting a barrel wrapped in N coaxial accelerator solenoid stages.', ['Solenoid stages', 4, 7, 10], pointDefenseCoilgun),
  aeroStudy('asteroid-capture-claw', 'Asteroid capture claw craft', 'Illustration', ['spacecraft', 'robotics'], ['asteroid redirect', 'capture claw', 'grappling probe'], 'Deep-space retrieval probe deploying articulated multi-finger capture arms around a tumbling irregular asteroid.', 'Cylindrical spacecraft bus extending N two-segment articulated capture arms around a faceted geodesic asteroid.', ['Capture arms', 3, 5, 7], asteroidCaptureClaw),
]
