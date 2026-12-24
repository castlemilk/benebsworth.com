import type { Mark, Study } from './definition'
import type { Vec3 } from './engraving'
import {
  box3D,
  cylinder3D,
  extrudedPrism3D,
  loftedHull3D,
  renderScene3D,
  revolvedSolid3D,
  sphere3D,
  type Face3D,
  type Wire3D,
} from './realism'

const { PI, cos, sin, max } = Math
const tau = 2 * PI
const STUDIO = { creaseMode: 'crease' as const, shadow: true, specularRim: true, contrast: 'high' as const }

function vehicleStudy(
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
    tags: ['realistic', 'vehicles', 'studio-3d', ...tags],
    aliases,
    parameters: [{ key: 'detail', label, min: minV, max: maxV, step: 1, initial }],
    model: ({ detail }) => ({ marks: draw(detail) }),
  }
}

// 1. Supersonic Concorde Ogival-Delta SST (paired with 3D model!)
function concordeSst(droop: number): Mark[] {
  const noseDrop = -droop * 2.2
  const faces: Face3D[] = [
    ...loftedHull3D([
      { x: -86, y: noseDrop, rx: 1.5, ry: 1.5 },
      { x: -64, y: noseDrop * 0.35, rx: 5.5, ry: 6 },
      { x: -24, y: 0, rx: 7.5, ry: 8 },
      { x: 48, y: 0, rx: 7, ry: 7.5 },
      { x: 84, y: 1, rx: 2, ry: 2 },
    ], 12, { accentBand: (i) => i === 0 }),
    // Ogival double-delta swept wing
    ...extrudedPrism3D([[-42, 0], [-4, 18], [52, 46], [68, 46], [68, -46], [52, -46], [-4, -18]], -2, 1.5, { axis: 'y', role: 'ink', capRole: 'ink' }),
    // Vertical tailfin
    ...extrudedPrism3D([[44, 4], [76, 28], [84, 28], [74, 4]], -1.5, 1.5, { axis: 'z', role: 'accent' }),
    // Twin underwing Olympus engine nacelles
    ...box3D([48, -5, 17], [28, 5, 11], { role: 'accent' }),
    ...box3D([48, -5, -17], [28, 5, 11], { role: 'accent' }),
  ]
  return renderScene3D({ faces }, { ...STUDIO, yaw: 0.62, pitch: 0.4 })
}

// 2. SR-71 Blackbird Mach-3 Chined Recon Aircraft (paired with 3D model!)
function sr71Blackbird(angle: number): Mark[] {
  const faces: Face3D[] = [
    ...loftedHull3D([
      { x: -86, rx: 2, ry: 1.5, shape: 'chined' },
      { x: -46, rx: 12, ry: 6, shape: 'chined' },
      { x: 18, rx: 14, ry: 7.5, shape: 'chined' },
      { x: 76, rx: 8, ry: 5, shape: 'chined' },
    ], 10, { accentBand: (i) => i === 1 }),
    // Swept chined delta wing & twin J58 spike nacelles
    ...extrudedPrism3D([[-20, 0], [52, 48], [76, 42], [76, -42], [52, -48]], -1.8, 1.8, { axis: 'y', role: 'ink' }),
    ...revolvedSolid3D([[0, -4], [7, 12], [8, 68], [6, 76]], 10, { axis: 'x', offset: [0, 0, 26], role: 'accent' }),
    ...revolvedSolid3D([[0, -4], [7, 12], [8, 68], [6, 76]], 10, { axis: 'x', offset: [0, 0, -26], role: 'accent' }),
    // Inward-canted twin rudders
    ...extrudedPrism3D([[44, 6], [64, 24], [74, 24], [70, 6]], 23, 25, { axis: 'z', role: 'ink' }),
    ...extrudedPrism3D([[44, 6], [64, 24], [74, 24], [70, 6]], -25, -23, { axis: 'z', role: 'ink' }),
  ]
  return renderScene3D({ faces }, { ...STUDIO, yaw: 0.45 + angle * 0.08, pitch: 0.44 })
}

// 3. Hydrofoil America's Cup Racing Yacht
function hydrofoilRacingYacht(heel: number): Mark[] {
  const faces: Face3D[] = [
    ...loftedHull3D([
      { x: -64, y: 0, rx: 2, ry: 5, shape: 'chined' },
      { x: -16, y: -2, rx: 13, ry: 8, shape: 'flatbot' },
      { x: 48, y: 0, rx: 12, ry: 6, shape: 'flatbot' },
      { x: 64, y: 1, rx: 9, ry: 5, shape: 'flatbot' },
    ], 10, { role: 'ink' }),
    // Towering double-skin wing mainsail + jib
    ...extrudedPrism3D([[-10, 4], [14, 96], [34, 90], [42, 8]], -2.5, 2.5, { axis: 'z', role: 'accent', taper: 0.4 }),
    // T-foil canting hydrofoil arms
    ...box3D([-6, -18, 28], [6, 22, 4], { role: 'accent' }),
    ...box3D([-6, -28, 34], [8, 2.5, 22], { role: 'accent' }),
    ...box3D([-6, -10, -26], [6, 18, 4], { role: 'ink' }),
  ]
  return renderScene3D({ faces }, { ...STUDIO, yaw: 0.56, pitch: 0.24, roll: (heel - 3) * 0.05 })
}

// 4. Stealth Tumblehome Trimaran Frigate
function stealthTrimaranFrigate(decks: number): Mark[] {
  const faces: Face3D[] = [
    ...loftedHull3D([
      { x: -78, rx: 1.5, ry: 8, shape: 'chined' },
      { x: -30, rx: 12, ry: 10, shape: 'chined' },
      { x: 42, rx: 13, ry: 9, shape: 'chined' },
      { x: 74, rx: 10, ry: 8, shape: 'chined' },
    ], 8, { role: 'ink' }),
    // Twin wave-piercing outrigger amas
    ...box3D([24, -4, 34], [58, 7, 6], { role: 'ink' }),
    ...box3D([24, -4, -34], [58, 7, 6], { role: 'ink' }),
    ...box3D([24, 1, 0], [28, 4, 68], { role: 'ink' }),
  ]
  for (let i = 0; i < decks; i++) {
    faces.push(...extrudedPrism3D([[-26 + i * 8, -9 + i * 1.5], [22 - i * 4, -9 + i * 1.5], [18 - i * 4, 9 - i * 1.5], [-26 + i * 8, 9 - i * 1.5]], 8 + i * 9, 17 + i * 9, { axis: 'y', role: i === decks - 1 ? 'accent' : 'ink', taper: 0.72 }))
  }
  return renderScene3D({ faces }, { ...STUDIO, yaw: 0.58, pitch: 0.34 })
}

// 5. Deep-Submergence Research Submersible Alvin
function deepSubmergenceAlvin(arms: number): Mark[] {
  const faces: Face3D[] = [
    ...loftedHull3D([
      { x: -58, rx: 14, ry: 14 },
      { x: -34, rx: 22, ry: 20 },
      { x: 24, rx: 18, ry: 17 },
      { x: 64, rx: 5, ry: 8 },
    ], 12, { accentBand: (i) => i === 0 }),
    // Conning sail tower + spherical titanium viewport + stern thruster shroud
    ...box3D([-18, 24, 0], [22, 16, 12], { role: 'accent' }),
    ...revolvedSolid3D([[10, 62], [11, 74], [8, 74], [7, 62]], 10, { axis: 'x', role: 'accent' }),
  ]
  for (let i = 0; i < arms; i++) {
    const sz = i % 2 === 0 ? 14 : -14
    faces.push(
      ...cylinder3D([-44, -8, sz], [-66, -14, sz * 1.2], 2.4, 2, 6, { role: 'accent' }),
      ...cylinder3D([-66, -14, sz * 1.2], [-78, -6, sz * 0.7], 2, 1.6, 6, { role: 'ink' }),
    )
  }
  return renderScene3D({ faces }, { ...STUDIO, yaw: 0.52, pitch: 0.24 })
}

// 6. High-Speed Shinkansen Duckbill Bullet Train
function shinkansenBulletTrain(cars: number): Mark[] {
  const faces: Face3D[] = [
    ...loftedHull3D([
      { x: -84, y: -8, rx: 6, ry: 3, shape: 'flatbot' },
      { x: -56, y: -4, rx: 13, ry: 9, shape: 'arch' },
      { x: -24, y: 0, rx: 15, ry: 14, shape: 'arch' },
      { x: 18, y: 0, rx: 15, ry: 14, shape: 'arch' },
    ], 12, { accentBand: (i) => i === 1 }),
  ]
  for (let c = 0; c < cars; c++) {
    const x = 38 + c * 32
    faces.push(...box3D([x, 0, 0], [28, 22, 26], { role: c % 2 === 0 ? 'ink' : 'accent' }))
  }
  return renderScene3D({ faces }, { ...STUDIO, yaw: 0.58, pitch: 0.26 })
}

// 7. Pressurized Lunar Exploration Rover
function pressurizedLunarRover(wheels: number): Mark[] {
  const faces: Face3D[] = [
    ...loftedHull3D([
      { x: -46, y: 8, rx: 16, ry: 16, shape: 'chined' },
      { x: -24, y: 12, rx: 22, ry: 20, shape: 'chined' },
      { x: 34, y: 12, rx: 22, ry: 19, shape: 'chined' },
      { x: 52, y: 8, rx: 16, ry: 15, shape: 'chined' },
    ], 10, { accentBand: (i) => i === 0 }),
    ...box3D([0, -6, 0], [84, 8, 34], { role: 'ink' }),
  ]
  const pairs = Math.max(2, Math.floor(wheels / 2))
  for (let i = 0; i < pairs; i++) {
    const x = -34 + (68 * i) / max(1, pairs - 1)
    for (const sz of [-24, 24]) {
      faces.push(...cylinder3D([x, -16, sz - 5], [x, -16, sz + 5], 13, 13, 12, { role: 'accent', capRole: 'accent' }))
    }
  }
  return renderScene3D({ faces }, { ...STUDIO, yaw: 0.56, pitch: 0.28 })
}

// 8. Cyber-Enduro Electric Superbike Silhouette
function cyberElectricMoto(spokes: number): Mark[] {
  const faces: Face3D[] = [
    ...cylinder3D([-44, -14, -5], [-44, -14, 5], 22, 22, 16, { role: 'ink', capRole: 'ink' }),
    ...cylinder3D([44, -14, -5], [44, -14, 5], 22, 22, 16, { role: 'ink', capRole: 'ink' }),
    ...extrudedPrism3D([[-36, 4], [-14, 24], [22, 20], [46, 12], [18, -4], [-22, -10]], -9, 9, { axis: 'z', role: 'accent', taper: 0.78 }),
    ...cylinder3D([-24, 20, 0], [-44, -14, 0], 3.2, 2.8, 6, { role: 'ink' }),
    ...cylinder3D([18, -4, 0], [44, -14, 0], 4, 3.2, 6, { role: 'ink' }),
  ]
  const wires: Wire3D[] = []
  for (let i = 0; i < spokes; i++) {
    const a = (tau * i) / spokes
    wires.push(
      { pts: [[-44, -14, 6], [-44 + 18 * cos(a), -14 + 18 * sin(a), 6]], role: 'accent', stroke: 'hairline' },
      { pts: [[44, -14, 6], [44 + 18 * cos(a), -14 + 18 * sin(a), 6]], role: 'accent', stroke: 'hairline' },
    )
  }
  return renderScene3D({ faces, wires }, { ...STUDIO, yaw: 0.44, pitch: 0.2 })
}

// 9. Le Mans LMP1 Aerodynamic Prototype Coupe
function leMansPrototype(fins: number): Mark[] {
  const faces: Face3D[] = [
    ...loftedHull3D([
      { x: -68, y: -4, rx: 22, ry: 6, shape: 'flatbot' },
      { x: -24, y: 2, rx: 26, ry: 12, shape: 'flatbot' },
      { x: 12, y: 6, rx: 24, ry: 14, shape: 'arch' },
      { x: 64, y: 0, rx: 25, ry: 10, shape: 'flatbot' },
    ], 12, { accentBand: (i) => i === 1 }),
    // Rear aerodynamic wing + sharkfin
    ...box3D([62, 18, 0], [10, 2.5, 48], { role: 'accent' }),
    ...extrudedPrism3D([[24, 12], [60, 18], [60, 8], [24, 8]], -1.5, 1.5, { axis: 'z', role: 'accent' }),
  ]
  for (const x of [-40, 38]) {
    for (const sz of [-25, 25]) {
      faces.push(...cylinder3D([x, -7, sz - 4], [x, -7, sz + 4], 11, 11, 10, { role: 'ink' }))
    }
  }
  const wires: Wire3D[] = []
  for (let i = 0; i < fins; i++) {
    const z = -18 + (36 * i) / max(1, fins - 1)
    wires.push({ pts: [[-66, -2, z], [0, 16, z * 0.7], [68, 22, z]], role: 'accent', stroke: 'hairline', dash: 'dotted' })
  }
  return renderScene3D({ faces, wires }, { ...STUDIO, yaw: 0.62, pitch: 0.34 })
}

// 10. Formula-1 Ground-Effect Monocoque Racecar (paired with 3D model!)
function f1GroundEffectCar(elements: number): Mark[] {
  const faces: Face3D[] = [
    ...loftedHull3D([
      { x: -78, y: -4, rx: 4, ry: 3, shape: 'flatbot' },
      { x: -26, y: 2, rx: 10, ry: 9, shape: 'arch' },
      { x: 18, y: 4, rx: 14, ry: 11, shape: 'arch' },
      { x: 62, y: 0, rx: 6, ry: 6, shape: 'arch' },
    ], 10, { accentBand: (i) => i === 1 }),
    // Wide multi-element front wing & sculpted sidepods & rear DRS wing
    ...box3D([-74, -8, 0], [16, 3, 56], { role: 'accent' }),
    ...box3D([6, -2, 18], [46, 10, 14], { role: 'ink' }),
    ...box3D([6, -2, -18], [46, 10, 14], { role: 'ink' }),
    ...box3D([64, 16, 0], [12, 3, 32], { role: 'accent' }),
  ]
  for (const x of [-44, 42]) {
    for (const sz of [-28, 28]) {
      faces.push(...cylinder3D([x, -4, sz - 6], [x, -4, sz + 6], 12, 12, 12, { role: 'ink' }))
    }
  }
  for (let i = 1; i < elements; i++) {
    faces.push(...box3D([64, 16 + i * 4.5, 0], [8, 1.5, 32], { role: 'accent' }))
  }
  return renderScene3D({ faces }, { ...STUDIO, yaw: 0.62, pitch: 0.34 })
}

// 11. Six-Rotor Tilt-Wing Urban eVTOL Air Taxi
function tiltWingEvtol(rotors: number): Mark[] {
  const faces: Face3D[] = [
    ...loftedHull3D([
      { x: -46, rx: 6, ry: 6 },
      { x: -16, rx: 14, ry: 13 },
      { x: 16, rx: 12, ry: 11 },
      { x: 54, rx: 3, ry: 4 },
    ], 10, { accentBand: (i) => i === 0 }),
    ...box3D([0, 8, 0], [16, 3, 108], { role: 'ink' }),
  ]
  const wires: Wire3D[] = []
  for (let i = 0; i < rotors; i++) {
    const z = -50 + (100 * i) / max(1, rotors - 1)
    if (Math.abs(z) < 12) continue
    faces.push(...cylinder3D([-12, 10, z], [4, 10, z], 3.5, 3.5, 6, { role: 'accent' }))
    wires.push({
      pts: Array.from({ length: 15 }, (_, k): Vec3 => [-12, 10 + 14 * cos((tau * k) / 14), z + 14 * sin((tau * k) / 14)]),
      role: 'accent',
      stroke: 'hairline',
    })
  }
  return renderScene3D({ faces, wires }, { ...STUDIO, yaw: 0.56, pitch: 0.36 })
}

// 12. Articulated Heavy-Cargo Martian Hauler Convoy
function marsHeavyHauler(axles: number): Mark[] {
  const faces: Face3D[] = [
    ...box3D([-38, 12, 0], [34, 24, 28], { role: 'accent', topRole: 'accent' }),
    ...box3D([24, 16, 0], [72, 28, 32], { role: 'ink', topRole: 'ink' }),
    ...box3D([0, -4, 0], [116, 6, 26], { role: 'ink' }),
  ]
  for (let i = 0; i < axles; i++) {
    const x = -48 + (104 * i) / max(1, axles - 1)
    for (const sz of [-18, 18]) {
      faces.push(...cylinder3D([x, -12, sz - 4], [x, -12, sz + 4], 10, 10, 10, { role: 'accent' }))
    }
  }
  return renderScene3D({ faces }, { ...STUDIO, yaw: 0.56, pitch: 0.28 })
}

// 13. Autonomous Stratospheric Cargo Airship Dirigible
function cargoAirshipDirigible(fins: number): Mark[] {
  const faces: Face3D[] = [
    ...loftedHull3D([
      { x: -78, rx: 4, ry: 4 },
      { x: -42, rx: 28, ry: 26 },
      { x: 16, rx: 28, ry: 26 },
      { x: 56, rx: 16, ry: 15 },
      { x: 82, rx: 2, ry: 2 },
    ], 14, { accentBand: (i) => i === 1 }),
    ...box3D([-12, -30, 0], [42, 10, 12], { role: 'accent' }),
  ]
  for (let i = 0; i < fins; i++) {
    const a = (tau * i) / fins + PI / 4
    faces.push({
      verts: [
        [44, 16 * cos(a), 16 * sin(a)],
        [72, 34 * cos(a), 34 * sin(a)],
        [78, 28 * cos(a), 28 * sin(a)],
        [72, 8 * cos(a), 8 * sin(a)],
      ],
      role: 'accent',
      edge: 'fine',
    })
  }
  return renderScene3D({ faces }, { ...STUDIO, yaw: 0.52, pitch: 0.26 })
}

// 14. Caspian Wing-in-Ground-Effect Ekranoplan
function groundEffectEkranoplan(engines: number): Mark[] {
  const faces: Face3D[] = [
    ...loftedHull3D([
      { x: -76, rx: 4, ry: 5, shape: 'chined' },
      { x: -34, rx: 12, ry: 12, shape: 'chined' },
      { x: 34, rx: 11, ry: 11, shape: 'chined' },
      { x: 74, rx: 4, ry: 6, shape: 'chined' },
    ], 10, { role: 'ink' }),
    // Stubby high-lift main ground-effect wing & T-tail
    ...box3D([4, 0, 0], [34, 3.5, 86], { role: 'ink' }),
    ...box3D([66, 26, 0], [14, 3, 52], { role: 'accent' }),
    ...extrudedPrism3D([[46, 6], [62, 28], [74, 28], [68, 6]], -2.5, 2.5, { axis: 'z', role: 'ink' }),
  ]
  for (let i = 0; i < engines; i++) {
    const z = -26 + (52 * i) / max(1, engines - 1)
    if (Math.abs(z) < 6) continue
    faces.push(...cylinder3D([-52, 8, z], [-30, 6, z], 4.5, 4, 8, { role: 'accent' }))
  }
  return renderScene3D({ faces }, { ...STUDIO, yaw: 0.56, pitch: 0.34 })
}

// 15. Polar Nuclear Icebreaker Spoon-Bow Hull
function polarIcebreakerHull(decks: number): Mark[] {
  const faces: Face3D[] = [
    ...loftedHull3D([
      { x: -76, y: 6, rx: 5, ry: 6, shape: 'chined' },
      { x: -40, y: -4, rx: 22, ry: 14, shape: 'chined' },
      { x: 38, y: -4, rx: 22, ry: 14, shape: 'chined' },
      { x: 74, y: 0, rx: 16, ry: 12, shape: 'chined' },
    ], 10, { accentBand: (i) => i === 0 }),
  ]
  for (let d = 0; d < decks; d++) {
    faces.push(...box3D([-6 + d * 4, 14 + d * 10, 0], [54 - d * 10, 9, 30 - d * 4], { role: d === decks - 1 ? 'accent' : 'ink' }))
  }
  return renderScene3D({ faces }, { ...STUDIO, yaw: 0.6, pitch: 0.3 })
}

// 16. Solar-Electric Twin-Hull Ocean Catamaran
function oceanSolarCatamaran(panels: number): Mark[] {
  const faces: Face3D[] = [
    ...loftedHull3D([{ x: -64, z: 26, rx: 2, ry: 6 }, { x: 0, z: 26, rx: 7, ry: 8 }, { x: 64, z: 26, rx: 5, ry: 6 }], 8, { role: 'ink' }),
    ...loftedHull3D([{ x: -64, z: -26, rx: 2, ry: 6 }, { x: 0, z: -26, rx: 7, ry: 8 }, { x: 64, z: -26, rx: 5, ry: 6 }], 8, { role: 'ink' }),
    ...box3D([4, 8, 0], [82, 6, 56], { role: 'ink' }),
  ]
  for (let i = 0; i < panels; i++) {
    const x = -28 + (64 * i) / max(1, panels - 1)
    faces.push(...box3D([x, 14, 0], [11, 2, 46], { role: 'accent' }))
  }
  return renderScene3D({ faces }, { ...STUDIO, yaw: 0.56, pitch: 0.36 })
}

// 17. Amphibious Air-Cushion Hovercraft & Twin Ducted Fans
function amphibiousHovercraft(fans: number): Mark[] {
  const faces: Face3D[] = [
    ...extrudedPrism3D([[-56, -24], [38, -28], [58, -14], [58, 14], [38, 28], [-56, 24]], -14, 0, { axis: 'y', role: 'ink', taper: 0.9 }),
    ...box3D([-6, 8, 0], [66, 14, 34], { role: 'ink', topRole: 'accent' }),
  ]
  for (let i = 0; i < fans; i++) {
    const z = -18 + (36 * i) / max(1, fans - 1)
    faces.push(...revolvedSolid3D([[12, -46], [13, -36], [10, -36], [9, -46]], 12, { axis: 'x', offset: [0, 18, z], role: 'accent' }))
  }
  return renderScene3D({ faces }, { ...STUDIO, yaw: 0.58, pitch: 0.32 })
}

// 18. Articulated Polar Tracked Snowcat Crawler
function polarSnowcatCrawler(pods: number): Mark[] {
  const faces: Face3D[] = [
    ...box3D([-26, 12, 0], [42, 22, 28], { role: 'accent' }),
    ...box3D([30, 12, 0], [46, 22, 28], { role: 'ink' }),
  ]
  for (let i = 0; i < pods; i++) {
    const x = i < pods / 2 ? -26 : 30
    const z = i % 2 === 0 ? 18 : -18
    faces.push(...box3D([x, -8, z], [36, 12, 9], { role: 'ink' }))
  }
  return renderScene3D({ faces }, { ...STUDIO, yaw: 0.56, pitch: 0.3 })
}

// 19. Quad-Ducted Heavy Cargo VTOL Lifter
function quadDuctedCargoVtol(blades: number): Mark[] {
  const faces: Face3D[] = [
    ...box3D([0, 2, 0], [64, 18, 24], { role: 'ink', topRole: 'accent' }),
  ]
  const wires: Wire3D[] = []
  for (const [x, z] of [[-26, 36], [26, 36], [-26, -36], [26, -36]]) {
    faces.push(
      ...box3D([x, 4, z * 0.5], [8, 4, 24], { role: 'ink' }),
      ...revolvedSolid3D([[16, 0], [17, 8], [14, 8], [13, 0]], 12, { offset: [x, 2, z], role: 'accent' }),
    )
    for (let b = 0; b < blades; b++) {
      const a = (tau * b) / blades
      wires.push({ pts: [[x, 6, z], [x + 13 * cos(a), 6, z + 13 * sin(a)]], role: 'ink', stroke: 'fine' })
    }
  }
  return renderScene3D({ faces, wires }, { ...STUDIO, yaw: 0.54, pitch: 0.44 })
}

// 20. Quiet Low-Boom Supersonic Business Jet
function lowBoomSupersonicJet(windows: number): Mark[] {
  const faces: Face3D[] = [
    ...loftedHull3D([
      { x: -86, rx: 1.5, ry: 1.5 },
      { x: -46, rx: 7, ry: 7 },
      { x: 24, rx: 9, ry: 9 },
      { x: 76, rx: 3, ry: 4 },
    ], 12, { accentBand: (i) => i === 0 }),
    ...extrudedPrism3D([[-10, 0], [28, 48], [46, 48], [26, 0], [46, -48], [28, -48]], -1.5, 1.5, { axis: 'y', role: 'ink' }),
    ...extrudedPrism3D([[48, 4], [66, 26], [76, 26], [70, 4]], -1.5, 1.5, { axis: 'z', role: 'accent' }),
  ]
  const wires: Wire3D[] = []
  for (let i = 0; i < windows; i++) {
    const x = -34 + (44 * i) / max(1, windows - 1)
    wires.push({ pts: [[x, 3, 9], [x + 3, 3, 9]], role: 'accent', stroke: 'fine' })
  }
  return renderScene3D({ faces, wires }, { ...STUDIO, yaw: 0.56, pitch: 0.36 })
}

// 21. Stratospheric Solar HALE Ultra-High-Aspect Drone
function stratosphericHaleDrone(booms: number): Mark[] {
  const faces: Face3D[] = [
    ...box3D([0, 6, 0], [16, 2.5, 152], { role: 'accent' }),
  ]
  for (let i = 0; i < booms; i++) {
    const z = -48 + (96 * i) / max(1, booms - 1)
    faces.push(
      ...cylinder3D([-24, 2, z], [38, 2, z], 2.2, 2, 6, { role: 'ink' }),
      ...box3D([38, 6, z], [8, 12, 2], { role: 'accent' }),
    )
  }
  return renderScene3D({ faces }, { ...STUDIO, yaw: 0.58, pitch: 0.42 })
}

// 22. Autonomous Wave-Glider Ocean Hydrographic Craft
function waveGliderSurfaceCraft(wings: number): Mark[] {
  const faces: Face3D[] = [
    ...loftedHull3D([
      { x: -46, y: 28, rx: 4, ry: 3 },
      { x: 0, y: 28, rx: 14, ry: 4 },
      { x: 46, y: 28, rx: 6, ry: 3 },
    ], 10, { role: 'accent' }),
    ...cylinder3D([0, -34, 0], [0, 26, 0], 1.5, 1.5, 6, { role: 'ink' }),
    ...box3D([0, -34, 0], [42, 4, 14], { role: 'ink' }),
  ]
  for (let i = 0; i < wings; i++) {
    const x = -18 + (36 * i) / max(1, wings - 1)
    faces.push(...box3D([x, -34, 0], [5, 1.5, 44], { role: 'accent' }))
  }
  return renderScene3D({ faces }, { ...STUDIO, yaw: 0.54, pitch: 0.24 })
}

// 23. Carbon-Kevlar Olympic Sprint Kayak Shell
function carbonSprintKayak(ribs: number): Mark[] {
  const faces: Face3D[] = [
    ...loftedHull3D([
      { x: -86, rx: 1, ry: 2 },
      { x: -38, rx: 12, ry: 8, shape: 'arch' },
      { x: 0, rx: 15, ry: 9, shape: 'arch' },
      { x: 42, rx: 11, ry: 8, shape: 'arch' },
      { x: 86, rx: 1, ry: 2 },
    ], 12, { accentBand: (i) => i === 1 || i === 2 }),
  ]
  const wires: Wire3D[] = []
  for (let i = 0; i < ribs; i++) {
    const x = -48 + (96 * i) / max(1, ribs - 1)
    wires.push({ pts: [[x, -5, -10], [x, 8, 0], [x, -5, 10]], role: 'accent', stroke: 'hairline' })
  }
  return renderScene3D({ faces, wires }, { ...STUDIO, yaw: 0.52, pitch: 0.36 })
}

// 24. Orbital Lifting-Body Reusable Spaceplane
function orbitalLiftingSpaceplane(tiles: number): Mark[] {
  const faces: Face3D[] = [
    ...loftedHull3D([
      { x: -64, y: -2, rx: 8, ry: 6, shape: 'flatbot' },
      { x: -24, y: 2, rx: 22, ry: 14, shape: 'flatbot' },
      { x: 24, y: 2, rx: 28, ry: 15, shape: 'flatbot' },
      { x: 56, y: 0, rx: 24, ry: 12, shape: 'flatbot' },
    ], 12, { accentBand: (i) => i === 0 }),
    // Upward-canted twin winglets
    ...extrudedPrism3D([[24, 0], [56, 26], [62, 24], [52, 0]], 26, 29, { axis: 'z', role: 'accent' }),
    ...extrudedPrism3D([[24, 0], [56, 26], [62, 24], [52, 0]], -29, -26, { axis: 'z', role: 'accent' }),
  ]
  const wires: Wire3D[] = []
  for (let i = 0; i < tiles; i++) {
    const x = -42 + (88 * i) / max(1, tiles - 1)
    wires.push({ pts: [[x, -8, -18], [x, -8, 18]], role: 'accent', stroke: 'hairline' })
  }
  return renderScene3D({ faces, wires }, { ...STUDIO, yaw: 0.58, pitch: 0.32 })
}

// 25. Cryogenic LNG Moss-Spherical Tank Carrier Ship
function lngSphericalCarrier(tanks: number): Mark[] {
  const faces: Face3D[] = [
    ...loftedHull3D([
      { x: -82, y: 2, rx: 4, ry: 8, shape: 'chined' },
      { x: -48, y: -4, rx: 20, ry: 12, shape: 'flatbot' },
      { x: 56, y: -4, rx: 20, ry: 12, shape: 'flatbot' },
      { x: 82, y: 0, rx: 14, ry: 10, shape: 'flatbot' },
    ], 10, { role: 'ink' }),
    ...box3D([64, 16, 0], [18, 22, 26], { role: 'ink', topRole: 'accent' }),
  ]
  for (let i = 0; i < tanks; i++) {
    const x = -42 + (84 * i) / max(1, tanks - 1)
    faces.push(...sphere3D([x, 10, 0], 14, 14, 14, 10, 6, { role: 'accent', cull: true }))
  }
  return renderScene3D({ faces }, { ...STUDIO, yaw: 0.58, pitch: 0.34 })
}

export const STUDIO_VEHICLES_STUDIES: readonly Study[] = [
  vehicleStudy('concorde-supersonic-sst', 'Concorde ogival-delta SST', 'Illustration', ['aerospace', 'aircraft'], ['Concorde', 'supersonic transport', 'droop snoot'], 'Lofted 3D supersonic airliner with double-delta ogival wing, twin underwing nacelles and articulating droop-snoot visor.', 'Smooth lofted fuselage, extruded ogival wing and variable nose-droop angle with crease-extracted shading.', ['Nose droop', 0, 3, 5], concordeSst),
  vehicleStudy('sr71-blackbird-mach3', 'SR-71 Blackbird Mach-3', 'Illustration', ['aerospace', 'aircraft'], ['Blackbird', 'SR-71', 'Mach 3 recon'], 'Chined titanium fuselage blended seamlessly into twin inlet-spike J58 engine nacelles and inward-canted rudders.', 'Lofted chined Mach-3 fuselage paired with revolved shock-cone nacelles and cast studio shadow.', ['Camera yaw', 1, 3, 6], sr71Blackbird),
  vehicleStudy('hydrofoil-racing-yacht', 'Hydrofoil America’s Cup yacht', 'Illustration', ['marine', 'fluid-dynamics'], ['AC75', 'foiling monohull', 'wing sail'], 'Foiling monohull racing yacht lifted clear of the water on canting T-foils beneath a towering double-skin wing sail.', 'Lofted chined hull, extruded wing mainsail and canted hydrofoil arms across heel angles.', ['Heel angle', 1, 3, 5], hydrofoilRacingYacht),
  vehicleStudy('stealth-trimaran-frigate', 'Stealth trimaran frigate', 'Illustration', ['marine', 'stealth'], ['trimaran ship', 'tumblehome hull', 'wave piercer'], 'Wave-piercing main hull stabilized by slender outrigger amas beneath a faceted radar-deflecting tumblehome superstructure.', 'Lofted main hull, outrigger amas and N stepped stealth superstructure decks.', ['Superstructure tiers', 2, 3, 4], stealthTrimaranFrigate),
  vehicleStudy('deep-submergence-alvin', 'Deep-submergence sub Alvin', 'Illustration', ['marine', 'spacecraft'], ['Alvin submersible', 'DSV', 'ocean research sub'], 'Lofted syntactic-foam research submersible with dorsal conning sail, shrouded stern propulsor and articulated sampling arms.', 'Lofted hydrodynamic shell fitted with stern shroud and N articulated sample manipulators.', ['Manipulator arms', 1, 2, 4], deepSubmergenceAlvin),
  vehicleStudy('shinkansen-bullet-train', 'Shinkansen duckbill bullet train', 'Illustration', ['transportation', 'fluid-dynamics'], ['Shinkansen', 'N700', 'high-speed rail'], 'Aerodynamically sculpted long-nose bullet train profiled to suppress supersonic tunnel-exit sonic booms.', 'Lofted duckbill nose transitioning into N linked passenger coaches with specular rim highlights.', ['Passenger cars', 1, 2, 4], shinkansenBulletTrain),
  vehicleStudy('pressurized-lunar-rover', 'Pressurized lunar surface rover', 'Illustration', ['aerospace', 'robotics'], ['lunar cruiser', 'habitable rover', 'Moon truck'], 'Pressurized crewed lunar exploration cabin riding on independent multi-wheel mesh-tire mobility pods.', 'Lofted chined pressurized cabin carried atop N/2 bilateral rugged lunar wheel pairs.', ['Drive wheels', 4, 6, 8], pressurizedLunarRover),
  vehicleStudy('cyber-electric-moto', 'Cyber-enduro electric superbike', 'Illustration', ['transportation', 'scifi'], ['electric motorcycle', 'cyber bike', 'hubless moto'], 'Sculpted monocoque electric motorcycle frame suspending oversized twin-disc wheels on an inverted front fork.', 'Extruded angular fairing chassis linking twin spoked wheels with cast ground shadow.', ['Wheel spokes', 5, 8, 12], cyberElectricMoto),
  vehicleStudy('le-mans-prototype', 'Le Mans LMP1 aero prototype', 'Illustration', ['transportation', 'fluid-dynamics'], ['LMP1', 'hypercar', 'endurance racer'], 'Low-slung endurance prototype racer featuring a teardrop canopy, central dorsal sharkfin and rear downforce wing.', 'Lofted ground-hugging coupe body, rear wing and N overhead aerodynamic flow streamlines.', ['Aero streamlines', 3, 5, 7], leMansPrototype),
  vehicleStudy('f1-ground-effect-car', 'Formula-1 ground-effect car', 'Illustration', ['transportation', 'fluid-dynamics'], ['Formula 1', 'open-wheel racer', 'Venturi car'], 'Open-wheel single-seater combining a multi-element front wing, sculpted Venturi sidepods and stacked rear DRS planes.', 'Lofted narrow monocoque flanked by sculpted sidepods, open slick tires and N rear wing elements.', ['Rear wing planes', 1, 2, 4], f1GroundEffectCar),
  vehicleStudy('tilt-wing-evtol', 'Six-rotor tilt-wing eVTOL', 'Illustration', ['aircraft', 'transportation'], ['air taxi', 'eVTOL', 'electric aircraft'], 'Distributed-electric urban air-mobility aircraft carrying multiple tilting proprotors along a clean high-aspect wing.', 'Lofted teardrop cabin beneath a high wing mounting N swept tilt-rotor discs.', ['Tilt rotors', 4, 6, 8], tiltWingEvtol),
  vehicleStudy('mars-heavy-hauler', 'Articulated Mars cargo hauler', 'Illustration', ['aerospace', 'transportation'], ['Mars truck', 'planetary hauler', 'cargo rover'], 'Heavy-duty articulated planetary logistics hauler carrying pressurized cargo containers over multi-axle off-road bogies.', 'Forward cab and rear cargo module supported across N heavy bilateral off-road axles.', ['Drive axles', 3, 4, 6], marsHeavyHauler),
  vehicleStudy('cargo-airship-dirigible', 'Stratospheric cargo airship', 'Illustration', ['aircraft', 'transportation'], ['dirigible', 'hybrid airship', 'rigid blimp'], 'Rigid lenticular-fuselage buoyant cargo airship stabilized by cruciform stern control fins above a slung payload gondola.', 'Lofted streamlined envelope fitted with an underslung gondola and N stern tailfins.', ['Tail fins', 3, 4, 6], cargoAirshipDirigible),
  vehicleStudy('ground-effect-ekranoplan', 'Caspian ground-effect ekranoplan', 'Illustration', ['aircraft', 'marine'], ['ekranoplan', 'WIG craft', 'sea monster'], 'Wing-in-ground-effect marine skimmer banking high-mounted nose turbofans beneath stubby wings to ride a cushion of compressed air.', 'Lofted flying-boat hull, stubby main wing, towering T-tail and N nose-mounted boost turbines.', ['Boost turbines', 2, 4, 6], groundEffectEkranoplan),
  vehicleStudy('polar-icebreaker-hull', 'Nuclear polar icebreaker hull', 'Illustration', ['marine', 'transportation'], ['icebreaker', 'Arctic vessel', 'spoon bow'], 'Reinforced spoon-bow polar icebreaker engineered to ride up onto multi-year sea ice and crush it downward by hull weight.', 'Lofted flared ice-crushing hull topped by N terraced bridge superstructure tiers.', ['Bridge decks', 2, 3, 5], polarIcebreakerHull),
  vehicleStudy('ocean-solar-catamaran', 'Solar-electric ocean catamaran', 'Illustration', ['marine', 'energy'], ['solar yacht', 'catamaran', 'zero-emission ship'], 'Twin-hull ocean cruiser spanning a wide flat deck arrayed with photovoltaic solar panels for silent transoceanic range.', 'Paired slender lofted catamaran hulls supporting a bridge deck tiled with N solar arrays.', ['Solar arrays', 3, 5, 7], oceanSolarCatamaran),
  vehicleStudy('amphibious-hovercraft', 'Amphibious air-cushion hovercraft', 'Illustration', ['marine', 'transportation'], ['hovercraft', 'ACV', 'air cushion'], 'Skirted amphibious assault and rescue craft propelled across water, mud and ice by stern shrouded lift-thrust fans.', 'Beveled flexible plenum skirt, cabin deckhouse and N stern ducted propulsion shrouds.', ['Ducted fans', 2, 3, 4], amphibiousHovercraft),
  vehicleStudy('polar-snowcat-crawler', 'Articulated polar snowcat', 'Illustration', ['transportation', 'robotics'], ['snowcat', 'tracked crawler', 'Antarctic rover'], 'Dual-chassis articulated Antarctic transport gliding over deep powder snow on wide low-ground-pressure rubber track pods.', 'Articulated front cab and rear habitat module carried on N wide bilateral track pods.', ['Track pods', 2, 4, 4], polarSnowcatCrawler),
  vehicleStudy('quad-ducted-cargo-vtol', 'Quad-ducted heavy VTOL lifter', 'Illustration', ['aircraft', 'scifi'], ['quad ducted', 'dropship', 'cargo VTOL'], 'Heavy-lift utility VTOL strapping four large shrouded lift fans to outrigger sponsons around a central cargo bay.', 'Central fuselage flanked by four shrouded lift ducts each housing N fan blades.', ['Rotor blades', 3, 5, 7], quadDuctedCargoVtol),
  vehicleStudy('low-boom-supersonic-jet', 'Low-boom supersonic business jet', 'Illustration', ['aircraft', 'aerospace'], ['quiet supersonic', 'X-59', 'needle nose jet'], 'Elongated needle-nose supersonic jet sculpted to spread pressure shocks smoothly and reduce sonic booms to a soft thump.', 'Slender lofted fuselage, swept arrow wing and N cabin portholes.', ['Cabin windows', 4, 7, 10], lowBoomSupersonicJet),
  vehicleStudy('stratospheric-hale-drone', 'Stratospheric solar HALE drone', 'Illustration', ['aircraft', 'energy'], ['solar UAV', 'high-altitude pseudo-satellite', 'HALE'], 'Ultra-high-aspect solar-winged stratospheric pseudo-satellite staying aloft for months on continuous solar harvesting.', 'Wide solar wing carrying N slender twin-tail equipment booms.', ['Tail booms', 2, 3, 5], stratosphericHaleDrone),
  vehicleStudy('wave-glider-surface-craft', 'Autonomous ocean wave-glider', 'Illustration', ['marine', 'robotics'], ['wave glider', 'ocean drone', 'hydrofoil sub'], 'Two-part autonomous ocean sensor platform converting vertical wave heave into forward thrust via submerged louvered hydrofoils.', 'Surface solar float tethered down to a submerged glider fitted with N articulated hydrofoil louvers.', ['Hydrofoil louvers', 4, 6, 8], waveGliderSurfaceCraft),
  vehicleStudy('carbon-sprint-kayak', 'Carbon-Kevlar sprint kayak shell', 'Illustration', ['marine', 'fluid-dynamics'], ['racing kayak', 'K1 shell', 'slender hull'], 'Needle-slender hydrodynamic flatwater sprint kayak lofted for minimal wave-making drag.', 'Smoothly lofted slender shell reinforced by N internal composite deck ribs.', ['Composite ribs', 4, 7, 10], carbonSprintKayak),
  vehicleStudy('orbital-lifting-spaceplane', 'Lifting-body orbital spaceplane', 'Illustration', ['aerospace', 'scifi'], ['Dream Chaser', 'lifting body', 'runway spaceplane'], 'Wingless aerodynamic lifting-body spacecraft returning from low-Earth orbit to land horizontally on commercial runways.', 'Flat-bottomed lofted lifting hull with upward-canted twin winglets and N belly thermal-tile ribs.', ['Thermal courses', 4, 7, 10], orbitalLiftingSpaceplane),
  vehicleStudy('lng-spherical-carrier', 'Cryogenic LNG spherical carrier', 'Illustration', ['marine', 'cryogenics'], ['Moss tank', 'LNG ship', 'cryogenic tanker'], 'Ocean-going liquefied-natural-gas carrier cradling a row of insulated aluminum Moss containment spheres along its deck.', 'Lofted wide-beam tanker hull cradling N spherical cryogenic pressure domes forward of the bridge.', ['Moss spheres', 3, 4, 5], lngSphericalCarrier),
]
