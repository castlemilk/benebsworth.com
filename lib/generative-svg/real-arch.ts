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
  sweptTube3D,
  type Face3D,
  type Wire3D,
} from './realism'

const { PI, cos, sin, max } = Math
const tau = 2 * PI

function realArchStudy(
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
    category: 'Illustration',
    provenance: 'illustrative',
    description,
    basis,
    tags: ['scifi', 'futuristic', 'architecture', 'realistic', ...tags],
    aliases,
    parameters: [{ key: 'detail', label, min: minV, max: maxV, step: 1, initial }],
    model: ({ detail }) => ({ marks: draw(detail) }),
  }
}

// 1. Stepped Brutalist Arcology Ziggurat (paired with 3D model!)
function arcologyZiggurat(tiers: number): Mark[] {
  const faces: Face3D[] = []
  for (let i = 0; i < tiers; i++) {
    const t = i / max(1, tiers - 1)
    const w = 112 - 74 * t
    const y = -48 + 92 * t
    faces.push(...box3D([0, y, 0], [w, 12, w * 0.78], { role: i === tiers - 1 ? 'accent' : 'ink', topRole: 'accent' }))
  }
  faces.push(...cylinder3D([0, 48, 0], [0, 74, 0], 4, 1, 8, { role: 'accent' }))
  return renderScene3D({ faces }, { yaw: 0.64, pitch: 0.36 })
}

// 2. Cantilevered Glass-Rib Skybridge Between Twin Towers
function cantileveredSkybridge(ribs: number): Mark[] {
  const faces: Face3D[] = [
    ...box3D([-54, 0, 0], [26, 108, 30], { role: 'ink', topRole: 'accent' }),
    ...box3D([54, 0, 0], [26, 108, 30], { role: 'ink', topRole: 'accent' }),
    ...box3D([0, 14, 0], [82, 14, 16], { role: 'accent' }),
  ]
  const wires: Wire3D[] = []
  for (let i = 0; i < ribs; i++) {
    const x = -36 + (72 * i) / max(1, ribs - 1)
    wires.push(
      { pts: [[x, 7, -9], [x, 21, -9], [x, 21, 9], [x, 7, 9]], role: 'ink', stroke: 'fine' },
      { pts: [[-41, -18, 0], [x, 7, 0]], role: 'accent', stroke: 'hairline' },
    )
  }
  return renderScene3D({ faces, wires }, { yaw: 0.54, pitch: 0.28 })
}

// 3. Geodesic Mars Habitat Pressure-Dome Cluster
function marsHabitatDomes(pods: number): Mark[] {
  const faces: Face3D[] = [
    ...geodesicSphere3D([0, -10, 0], 34, 1, { hemisphere: true, role: 'accent' }),
  ]
  for (let i = 0; i < pods; i++) {
    const a = (tau * i) / pods
    const cx = 56 * cos(a)
    const cz = 56 * sin(a)
    faces.push(
      ...geodesicSphere3D([cx, -10, cz], 18, 1, { hemisphere: true, role: 'ink' }),
      ...cylinder3D([24 * cos(a), -4, 24 * sin(a)], [42 * cos(a), -4, 42 * sin(a)], 5, 5, 6, { role: 'accent' }),
    )
  }
  return renderScene3D({ faces }, { yaw: 0.48, pitch: 0.46 })
}

// 4. Subterranean Ring-Bunker Sunken Atrium
function subterraneanRingBunker(rings: number): Mark[] {
  const faces: Face3D[] = []
  for (let i = 0; i < rings; i++) {
    const r = 64 - i * 11
    const y = 24 - i * 14
    faces.push(...revolvedSolid3D([[r, y], [r - 6, y], [r - 6, y - 10], [r, y - 10]], 16, { sweep: tau * 0.78, startAngle: 0.38, role: i % 2 === 0 ? 'ink' : 'accent', cutRole: 'accent' }))
  }
  return renderScene3D({ faces }, { yaw: 0.5, pitch: 0.52 })
}

// 5. Parametric Twisted Supertall Skyscraper
function parametricTwistedTower(floors: number): Mark[] {
  const faces: Face3D[] = []
  for (let f = 0; f < floors; f++) {
    const t = f / max(1, floors - 1)
    const y = -58 + 116 * t
    const rot = t * PI * 0.65
    const s = 26 * (1 - 0.38 * t)
    const sq: Array<[number, number]> = Array.from({ length: 4 }, (_, i) => {
      const a = rot + (tau * i) / 4 + PI / 4
      return [s * cos(a), s * sin(a)]
    })
    faces.push(...extrudedPrism3D(sq, y - 2.5, y + 2.5, { axis: 'y', role: f % 3 === 0 ? 'accent' : 'ink' }))
  }
  return renderScene3D({ faces }, { yaw: 0.45, pitch: 0.24 })
}

// 6. Brutalist Arch Hydroelectric Dam & Spillway Gates
function brutalistArchDam(gates: number): Mark[] {
  const faces = parametricSurface3D(
    (u, v) => {
      const a = -0.85 + 1.7 * u
      const r = 68 - 14 * v
      return [r * sin(a), -42 + 84 * v, r * cos(a) - 52]
    },
    14,
    8,
    { accentFn: (_, v) => v > 0.82, edge: 'fine' },
  )
  const wires: Wire3D[] = []
  for (let i = 0; i < gates; i++) {
    const a = -0.55 + (1.1 * i) / max(1, gates - 1)
    wires.push({
      pts: [[56 * sin(a), 36, 56 * cos(a) - 52], [72 * sin(a), -44, 72 * cos(a) - 44]],
      role: 'accent',
      stroke: 'fine',
    })
  }
  return renderScene3D({ faces, wires }, { yaw: 0.5, pitch: 0.32 })
}

// 7. Asymmetric Cable-Stayed Harp Suspension Bridge
function cableStayedBridge(cables: number): Mark[] {
  const faces: Face3D[] = [
    ...box3D([0, -14, 0], [148, 6, 20], { role: 'ink', topRole: 'accent' }),
    ...cylinder3D([-24, -46, 0], [-42, 58, 0], 7, 4, 8, { role: 'accent' }),
  ]
  const wires: Wire3D[] = []
  for (let i = 1; i <= cables; i++) {
    const t = i / cables
    const px = -24 - 18 * t
    const py = -10 + 66 * t
    const dx = -24 + 94 * t
    wires.push(
      { pts: [[px, py, 0], [dx, -11, 8]], role: i % 2 === 0 ? 'accent' : 'ink', stroke: 'hairline' },
      { pts: [[px, py, 0], [dx, -11, -8]], role: i % 2 === 0 ? 'accent' : 'ink', stroke: 'hairline' },
    )
  }
  return renderScene3D({ faces, wires }, { yaw: 0.44, pitch: 0.24 })
}

// 8. Saddle-Shaped Tensegrity Stadium Canopy Roof
function tensegrityStadiumRoof(ribs: number): Mark[] {
  const faces = parametricSurface3D(
    (u, v) => {
      const a = u * tau
      const r = 24 + 44 * v
      const y = 18 * cos(2 * a) * v
      return [r * cos(a), y, r * sin(a)]
    },
    ribs * 2,
    5,
    { accentFn: (_, v) => v < 0.25, edge: 'fine' },
  )
  return renderScene3D({ faces }, { yaw: 0.48, pitch: 0.48 })
}

// 9. Solar-Updraft Hyperbolic Collector Chimney Tower
function solarUpdraftTower(spokes: number): Mark[] {
  const faces: Face3D[] = [
    ...revolvedSolid3D([[74, -38], [26, -24], [14, 0], [10, 62]], 16, { role: 'ink', accentBand: (i) => i === 2 }),
  ]
  const wires: Wire3D[] = []
  for (let i = 0; i < spokes; i++) {
    const a = (tau * i) / spokes
    wires.push({ pts: [[74 * cos(a), -38, 74 * sin(a)], [14 * cos(a), 0, 14 * sin(a)]], role: 'accent', stroke: 'hairline' })
  }
  return renderScene3D({ faces, wires }, { yaw: 0.46, pitch: 0.34 })
}

// 10. Floating Oceanic Seastead Modular Hex-Platform
function oceanicSeasteadPlatform(modules: number): Mark[] {
  const faces: Face3D[] = []
  const hex = (cx: number, cz: number, r: number): Array<[number, number]> =>
    Array.from({ length: 6 }, (_, i) => [cx + r * cos((tau * i) / 6), cz + r * sin((tau * i) / 6)])
  faces.push(...extrudedPrism3D(hex(0, 0, 22), -6, 8, { axis: 'y', role: 'accent', capRole: 'accent' }))
  for (let i = 0; i < modules; i++) {
    const a = (tau * i) / modules + PI / 6
    const cx = 42 * cos(a)
    const cz = 42 * sin(a)
    faces.push(
      ...extrudedPrism3D(hex(cx, cz, 18), -6, 6, { axis: 'y', role: 'ink', capRole: 'ink' }),
      ...cylinder3D([cx, -26, cz], [cx, -6, cz], 5, 5, 6, { role: 'ink' }),
    )
  }
  return renderScene3D({ faces }, { yaw: 0.5, pitch: 0.44 })
}

// 11. Orbital Tether Equatorial Sea-Anchor Platform
function orbitalTetherSeaRig(stays: number): Mark[] {
  const faces: Face3D[] = [
    ...extrudedPrism3D([[-42, -42], [42, -42], [42, 42], [-42, 42]], -28, -20, { axis: 'y', role: 'ink', capRole: 'accent' }),
    ...cylinder3D([0, -20, 0], [0, 68, 0], 4, 2.5, 8, { role: 'accent' }),
  ]
  const wires: Wire3D[] = []
  for (let i = 0; i < stays; i++) {
    const a = (tau * i) / stays + PI / 4
    wires.push({ pts: [[38 * cos(a), -20, 38 * sin(a)], [0, 48, 0]], role: 'ink', stroke: 'fine' })
  }
  return renderScene3D({ faces, wires }, { yaw: 0.56, pitch: 0.32 })
}

// 12. Elevated Maglev Monorail Guideway Viaduct
function maglevMonorailViaduct(piers: number): Mark[] {
  const faces: Face3D[] = [
    ...sweptTube3D((t) => [-74 + 148 * t, 14 + 14 * sin(t * PI), 18 * cos(t * PI)], () => 6.5, 22, 6, { role: 'accent' }),
  ]
  for (let i = 0; i < piers; i++) {
    const t = (i + 0.5) / piers
    const x = -74 + 148 * t
    const y = 14 + 14 * sin(t * PI)
    const z = 18 * cos(t * PI)
    faces.push(...cylinder3D([x, -42, z], [x, y - 4, z], 6, 4.5, 8, { role: 'ink' }))
  }
  return renderScene3D({ faces }, { yaw: 0.52, pitch: 0.28 })
}

// 13. Subterranean Vacuum Hyperloop Station Portal
function hyperloopStationPortal(ribs: number): Mark[] {
  const faces: Face3D[] = [
    ...box3D([0, -28, 0], [88, 8, 118], { role: 'ink', topRole: 'accent' }),
  ]
  for (let i = 0; i < ribs; i++) {
    const z = -48 + (96 * i) / max(1, ribs - 1)
    faces.push(
      ...sweptTube3D((t) => [40 * cos(t * PI), -24 + 44 * sin(t * PI), z], () => 3.4, 12, 5, { role: i % 2 === 0 ? 'accent' : 'ink' }),
    )
  }
  return renderScene3D({ faces }, { yaw: 0.56, pitch: 0.22 })
}

// 14. Vertical Hydroponic Sky-Farm Atrium Core
function verticalHydroponicAtrium(decks: number): Mark[] {
  const faces: Face3D[] = [
    ...cylinder3D([0, -56, 0], [0, 56, 0], 10, 10, 10, { role: 'accent' }),
  ]
  for (let i = 0; i < decks; i++) {
    const y = -46 + (92 * i) / max(1, decks - 1)
    const r = 38 - abs(y) * 0.24
    faces.push(...cylinder3D([0, y - 2, 0], [0, y + 2, 0], r, r, 14, { role: i % 2 === 0 ? 'ink' : 'accent' }))
  }
  return renderScene3D({ faces }, { yaw: 0.45, pitch: 0.3 })
}

// 15. Brutalist Acoustic Parabolic Listening Mirror
function brutalistAcousticDish(ribs: number): Mark[] {
  const profile: Array<[number, number]> = [[0, -14], [18, -10], [36, 2], [52, 22], [56, 20], [36, -6], [0, -22]]
  const faces: Face3D[] = [
    ...revolvedSolid3D(profile, 16, { axis: 'z', role: 'ink', accentBand: (i) => i === 2 }),
    ...box3D([0, -48, -18], [46, 26, 28], { role: 'ink' }),
  ]
  const wires: Wire3D[] = []
  for (let i = 0; i < ribs; i++) {
    const a = (tau * i) / ribs
    wires.push({ pts: [[48 * cos(a), 48 * sin(a), 18], [0, 0, 58]], role: 'accent', stroke: 'hairline' })
  }
  return renderScene3D({ faces, wires }, { yaw: 0.62, pitch: 0.26 })
}

// 16. Arctic Sub-Glacial Seed-Vault Portal Wedge
function arcticSeedVaultPortal(baffles: number): Mark[] {
  const wedge: Array<[number, number]> = [[-22, -26], [22, -26], [16, 48], [-16, 48]]
  const faces: Face3D[] = [
    ...extrudedPrism3D(wedge, -38, 38, { axis: 'z', role: 'ink', capRole: 'accent', taper: 0.85 }),
    ...box3D([0, -28, 0], [116, 10, 96], { role: 'ink' }),
  ]
  for (let i = 0; i < baffles; i++) {
    const y = -12 + (46 * i) / max(1, baffles - 1)
    faces.push(...box3D([0, y, 40], [26 - i * 1.4, 4, 6], { role: 'accent' }))
  }
  return renderScene3D({ faces }, { yaw: 0.56, pitch: 0.24 })
}

// 17. Cliffside Brutalist Astronomical Wedge Observatory
function cliffsideObservatoryWedge(louvers: number): Mark[] {
  const faces: Face3D[] = [
    ...extrudedPrism3D([[-62, -46], [18, -46], [48, 22], [-62, 22]], -28, 28, { axis: 'z', role: 'ink' }),
    ...geodesicSphere3D([18, 22, 0], 22, 1, { hemisphere: true, role: 'accent' }),
  ]
  for (let i = 0; i < louvers; i++) {
    const y = -34 + (44 * i) / max(1, louvers - 1)
    faces.push(...box3D([22 + i * 3, y, 0], [32, 3.5, 44], { role: 'accent' }))
  }
  return renderScene3D({ faces }, { yaw: 0.56, pitch: 0.28 })
}

// 18. Kinetic Origami Adaptive Solar Facade Louvers
function kineticOrigamiFacade(cols: number): Mark[] {
  const faces: Face3D[] = []
  const rows = 4
  const dx = 116 / cols
  const dy = 88 / rows
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cx = -58 + (c + 0.5) * dx
      const cy = -44 + (r + 0.5) * dy
      const tilt = 12 * sin(((c + r) / (cols + rows)) * PI)
      const p0: Vec3 = [cx - dx * 0.44, cy - dy * 0.44, 0]
      const p1: Vec3 = [cx + dx * 0.44, cy - dy * 0.44, tilt]
      const p2: Vec3 = [cx + dx * 0.44, cy + dy * 0.44, 0]
      const p3: Vec3 = [cx - dx * 0.44, cy + dy * 0.44, -tilt]
      faces.push(
        { verts: [p0, p1, p2], role: (r + c) % 2 === 0 ? 'accent' : 'ink', edge: 'fine' },
        { verts: [p0, p2, p3], role: 'ink', edge: 'fine' },
      )
    }
  }
  return renderScene3D({ faces }, { yaw: 0.46, pitch: 0.24 })
}

// 19. Lunar 3D-Printed Sintered-Regolith Barrel Vault
function lunarRegolithVault(courses: number): Mark[] {
  const faces: Face3D[] = []
  for (let i = 0; i < courses; i++) {
    const z = -48 + (96 * i) / max(1, courses - 1)
    faces.push(
      ...sweptTube3D(
        (t) => [44 * cos(t * PI), -18 + 44 * sin(t * PI), z],
        () => 5.5,
        14,
        6,
        { role: i % 2 === 0 ? 'ink' : 'accent' },
      ),
    )
  }
  return renderScene3D({ faces }, { yaw: 0.58, pitch: 0.3 })
}

// 20. Cyberpunk Multi-Level Elevated Transit Interchange
function cyberpunkTransitInterchange(decks: number): Mark[] {
  const faces: Face3D[] = []
  for (let d = 0; d < decks; d++) {
    const y = -30 + (60 * d) / max(1, decks - 1)
    const a = (PI * d) / decks
    const dirX = cos(a), dirZ = sin(a)
    faces.push(
      ...sweptTube3D((t) => [(-68 + 136 * t) * dirX, y + 6 * sin(t * PI), (-68 + 136 * t) * dirZ], () => 6, 16, 6, { role: d % 2 === 0 ? 'ink' : 'accent' }),
    )
  }
  faces.push(...cylinder3D([0, -48, 0], [0, 48, 0], 11, 11, 10, { role: 'accent', capRole: 'accent' }))
  return renderScene3D({ faces }, { yaw: 0.52, pitch: 0.44 })
}

// 21. Passive Desert Wind-Catcher Thermal Cooling Spire
function desertWindCatcherSpire(shafts: number): Mark[] {
  const faces: Face3D[] = [
    ...box3D([0, -34, 0], [74, 24, 54], { role: 'ink', topRole: 'ink' }),
    ...box3D([0, 14, 0], [32, 74, 32], { role: 'ink', topRole: 'accent' }),
  ]
  for (let i = 0; i < shafts; i++) {
    const x = -11 + (22 * i) / max(1, shafts - 1)
    faces.push(...box3D([x, 54, 0], [3, 16, 26], { role: 'accent' }))
  }
  return renderScene3D({ faces }, { yaw: 0.58, pitch: 0.28 })
}

// 22. Oceanic Tidal-Barrage Sluice-Gate Caisson
function tidalBarrageCaisson(bays: number): Mark[] {
  const faces: Face3D[] = [
    ...box3D([0, 26, 0], [124, 8, 34], { role: 'ink', topRole: 'accent' }),
    ...box3D([0, -28, 0], [124, 10, 42], { role: 'ink' }),
  ]
  for (let i = 0; i <= bays; i++) {
    const x = -56 + (112 * i) / bays
    faces.push(...box3D([x, -2, 0], [7, 48, 38], { role: 'ink' }))
    if (i < bays) {
      const mx = x + 56 / bays
      faces.push(...cylinder3D([mx, -8, -18], [mx, -8, 18], 10, 10, 10, { role: 'accent' }))
    }
  }
  return renderScene3D({ faces }, { yaw: 0.52, pitch: 0.26 })
}

// 23. Geothermal Condenser Twin Cooling Domes
function geothermalCondenserDomes(pipes: number): Mark[] {
  const faces: Face3D[] = [
    ...revolvedSolid3D([[36, -34], [24, 0], [28, 42]], 14, { offset: [-32, 0, 0], role: 'ink', accentBand: (i) => i === 1 }),
    ...revolvedSolid3D([[32, -34], [21, 0], [25, 36]], 14, { offset: [32, 0, 0], role: 'ink', accentBand: (i) => i === 1 }),
  ]
  for (let i = 0; i < pipes; i++) {
    const z = -12 + (24 * i) / max(1, pipes - 1)
    faces.push(...cylinder3D([-24, -18 + i * 6, z], [24, -18 + i * 6, z], 3.2, 3.2, 6, { role: 'accent' }))
  }
  return renderScene3D({ faces }, { yaw: 0.48, pitch: 0.3 })
}

// 24. Space-Elevator Counterweight Orbital Asteroid Dock
function orbitalCounterweightDock(berths: number): Mark[] {
  const faces: Face3D[] = [
    ...geodesicSphere3D([0, 12, 0], 34, 1, { role: 'ink' }),
    ...cylinder3D([0, -64, 0], [0, -22, 0], 3.5, 3.5, 8, { role: 'accent' }),
  ]
  for (let i = 0; i < berths; i++) {
    const a = (tau * i) / berths
    faces.push(...cylinder3D([28 * cos(a), 12, 28 * sin(a)], [56 * cos(a), 12, 56 * sin(a)], 6, 4.5, 8, { role: i % 2 === 0 ? 'accent' : 'ink' }))
  }
  return renderScene3D({ faces }, { yaw: 0.5, pitch: 0.34 })
}

// 25. Abyssal Deep-Sea Titanium Research Bathysphere
function abyssalBathysphere(viewports: number): Mark[] {
  const faces: Face3D[] = [
    ...geodesicSphere3D([0, 0, 0], 38, 1, { role: 'ink' }),
    ...box3D([0, -44, 0], [56, 8, 44], { role: 'ink', topRole: 'accent' }),
    ...cylinder3D([-24, -40, 0], [-24, -18, 0], 4, 4, 6, { role: 'accent' }),
    ...cylinder3D([24, -40, 0], [24, -18, 0], 4, 4, 6, { role: 'accent' }),
  ]
  for (let i = 0; i < viewports; i++) {
    const a = -0.7 + (1.4 * i) / max(1, viewports - 1)
    faces.push(...cylinder3D([30 * sin(a), 2, 30 * cos(a)], [42 * sin(a), 2, 42 * cos(a)], 8, 6.5, 10, { role: 'accent', capRole: 'accent' }))
  }
  return renderScene3D({ faces }, { yaw: -0.45, pitch: 0.24 })
}

const { abs } = Math

export const REAL_ARCH_STUDIES: readonly Study[] = [
  realArchStudy('arcology-stepped-ziggurat', 'Arcology stepped ziggurat', ['megastructure', 'brutalist'], ['ziggurat arcology', 'stepped megacity', 'brutalist pyramid'], 'Shaded 3D terraced megastructure stacking progressively narrower habitat decks beneath a central communications mast.', 'N stepped rectangular arcology tiers crowned by a tapered axial transmission spire.', ['Terrace tiers', 4, 6, 9], arcologyZiggurat),
  realArchStudy('cantilevered-skybridge', 'Cantilevered glass skybridge', ['megastructure', 'structural'], ['skybridge', 'twin towers', 'cantilever truss'], 'Elevated glass-ribbed pedestrian skybridge spanning high between twin brutalist high-rise cores on diagonal bracing cables.', 'Twin shaded tower cores linked by a ribbed tubular skybridge and N tension tie-backs.', ['Glazing ribs', 4, 7, 10], cantileveredSkybridge),
  realArchStudy('mars-habitat-domes', 'Geodesic Mars dome colony', ['spacecraft', 'colony'], ['Mars base', 'pressure domes', 'geodesic colony'], 'Clustered geodesic Martian pressure domes interconnected by pressurized cylindrical airlock tunnels.', 'Central geodesic dome linked via pressurized airlock tubes to N perimeter satellite domes.', ['Satellite domes', 3, 5, 7], marsHabitatDomes),
  realArchStudy('subterranean-ring-bunker', 'Subterranean ring atrium', ['brutalist', 'megastructure'], ['sunken atrium', 'ring bunker', 'earthscraper'], 'Cutaway stepped circular subterranean earthscraper descending tier by tier around an open central lightwell.', 'Cutaway descending concentric circular concrete galleries stepping down around an open shaft.', ['Gallery rings', 3, 5, 7], subterraneanRingBunker),
  realArchStudy('parametric-twisted-tower', 'Parametric twisted supertall', ['structural', 'parametric'], ['twisting skyscraper', 'torsion tower', 'parametric high-rise'], 'Tapered supertall skyscraper rotating smoothly floor by floor to break vortex-shedding wind loads.', 'N progressively scaled and rotated square floor plates ascending in a helical twist.', ['Floor plates', 8, 12, 16], parametricTwistedTower),
  realArchStudy('brutalist-arch-dam', 'Brutalist concrete arch dam', ['brutalist', 'structural'], ['hydroelectric dam', 'arch spillway', 'concrete wall'], 'Doubly curved concrete arch dam transferring reservoir pressure into canyon walls across stepped crest spillways.', 'Curved 3D parametric arch shell breached along its crest by N spillway waterfall chutes.', ['Spillway gates', 3, 5, 8], brutalistArchDam),
  realArchStudy('cable-stayed-bridge', 'Asymmetric cable-stayed harp', ['structural', 'infrastructure'], ['cable-stayed bridge', 'harp pylon', 'suspension deck'], 'Cantilevered asymmetric inclined pylon suspending a sleek roadway deck via parallel fan-arranged tension stays.', 'Inclined concrete pylon anchoring N paired bilateral stay cables to an elevated deck.', ['Stay cables', 5, 8, 12], cableStayedBridge),
  realArchStudy('tensegrity-stadium-roof', 'Hyperbolic stadium canopy', ['structural', 'parametric'], ['saddle canopy', 'stadium roof', 'tensile ring'], 'Doubly curved hyperbolic-paraboloid stadium roof suspended around an open central oculus.', '3D annular saddle surface z = A cos(2θ)·r faceted across N radial tensile ribs.', ['Radial ribs', 6, 10, 14], tensegrityStadiumRoof),
  realArchStudy('solar-updraft-tower', 'Solar-updraft chimney tower', ['energy', 'megastructure'], ['solar chimney', 'updraft tower', 'thermal collector'], 'Wide translucent greenhouse collector skirt funneling sun-heated desert air up a towering hyperbolic concrete chimney.', 'Revolved hyperbolic collector skirt transitioning into a tall axial thermal updraft chimney.', ['Collector ribs', 6, 12, 18], solarUpdraftTower),
  realArchStudy('oceanic-seastead-platform', 'Oceanic modular hex seastead', ['marine', 'colony'], ['seastead', 'floating city', 'hex platform'], 'Semi-submersible floating ocean colony linking buoyant hexagonal deck modules on deep-draft stability caissons.', 'Central hex hub ringed by N floating hexagonal platforms supported on underwater spar columns.', ['Outer modules', 4, 6, 6], oceanicSeasteadPlatform),
  realArchStudy('orbital-tether-sea-rig', 'Orbital tether sea-anchor rig', ['megastructure', 'marine'], ['tether anchor', 'ocean platform', 'space elevator base'], 'Equatorial ocean anchoring barge guy-wired to stabilize the lower terminus of a planetary space elevator tether.', 'Square offshore caisson platform supporting an axial tether mast braced by N guy stays.', ['Anchor stays', 4, 6, 8], orbitalTetherSeaRig),
  realArchStudy('maglev-monorail-viaduct', 'Maglev monorail viaduct', ['infrastructure', 'transportation'], ['monorail guideway', 'elevated viaduct', 'maglev track'], 'Sweeping elevated concrete maglev guideway curving gracefully across tapered cylindrical support piers.', '3D curved swept guideway beam resting on N aligned cylindrical concrete piers.', ['Support piers', 3, 5, 7], maglevMonorailViaduct),
  realArchStudy('hyperloop-station-portal', 'Hyperloop station portal', ['infrastructure', 'transportation'], ['vacuum station', 'arched concourse', 'transit tunnel'], 'Ribbed arched concrete and steel concourse sheltering a sub-atmospheric maglev platform deck.', 'Shaded station deck spanned by N swept structural portal arches.', ['Portal arches', 4, 6, 9], hyperloopStationPortal),
  realArchStudy('vertical-hydroponic-atrium', 'Vertical hydroponic atrium', ['solarpunk', 'parametric'], ['vertical farm', 'hydroponic spire', 'sky greenhouse'], 'Stacked circular aeroponic growing decks spiraling around a sunlit central water-recycling service core.', 'Central service column surrounded by N tiered circular agricultural trays.', ['Growing decks', 5, 8, 11], verticalHydroponicAtrium),
  realArchStudy('brutalist-acoustic-dish', 'Brutalist acoustic listening dish', ['brutalist', 'acoustics'], ['sound mirror', 'parabolic dish', 'acoustic concrete'], 'Monolithic cast-concrete parabolic sound mirror perched atop a bunker plinth to focus distant acoustic waves.', 'Revolved parabolic concrete reflector atop a rectangular plinth with N focal rays.', ['Acoustic rays', 6, 10, 14], brutalistAcousticDish),
  realArchStudy('arctic-seed-vault-portal', 'Arctic seed-vault portal', ['brutalist', 'monument'], ['Svalbard vault', 'seed bunker', 'glacial portal'], 'Monolithic concrete wedge jutting out of a permafrost mountainside with illuminated louver baffles along its brow.', 'Tapered extruded portal wedge embedded in a glacial plinth lined with N entrance baffles.', ['Portal baffles', 3, 5, 8], arcticSeedVaultPortal),
  realArchStudy('cliffside-observatory-wedge', 'Cliffside brutalist observatory', ['brutalist', 'astronomy'], ['cliff observatory', 'dome bunker', 'astronomical wedge'], 'Cantilevered raw-concrete wedge anchored into a vertical rock face and topped by a geodesic telescope dome.', 'Extruded angular concrete cliff structure crowned by a geodesic observatory dome and N shading louvers.', ['Sun louvers', 3, 5, 7], cliffsideObservatoryWedge),
  realArchStudy('kinetic-origami-facade', 'Kinetic origami solar facade', ['parametric', 'solarpunk'], ['kinetic facade', 'adaptive louvers', 'responsive skin'], 'Dynamic architectural curtain wall of folded triangular shading panels opening and closing in response to solar azimuth.', 'Grid of tilted dual-triangle kinetic shading cells undulating in a sinusoidal wave.', ['Facade columns', 4, 6, 8], kineticOrigamiFacade),
  realArchStudy('lunar-regolith-vault', '3D-printed lunar regolith vault', ['spacecraft', 'colony'], ['lunar habitat', 'sintered regolith', 'radiation vault'], 'Layered microwave-sintered lunar soil vault printed arch by arch to shield an inflatable habitat from cosmic radiation.', 'N sequential thick extruded arch courses forming a barrel-vaulted radiation shield.', ['Printed courses', 5, 8, 11], lunarRegolithVault),
  realArchStudy('cyberpunk-transit-interchange', 'Multi-level transit interchange', ['infrastructure', 'cyberpunk'], ['highway interchange', 'stacked transit', 'cyberpunk stack'], 'Intersecting elevated transit guideways weaving across multiple vertical grades around a central structural core.', 'Central cylindrical tower penetrated by N multi-level rotated elevated transit ribbons.', ['Transit levels', 3, 4, 6], cyberpunkTransitInterchange),
  realArchStudy('desert-wind-catcher-spire', 'Passive wind-catcher spire', ['solarpunk', 'thermodynamics'], ['badgir', 'windcatcher', 'passive cooling'], 'Tall louvered thermal chimney capturing prevailing desert breezes to drive zero-energy evaporative interior cooling.', 'Shaded courtyard base topped by a vertical shaft divided by N upper directional wind vanes.', ['Intake shafts', 3, 5, 7], desertWindCatcherSpire),
  realArchStudy('tidal-barrage-caisson', 'Tidal-barrage sluice caisson', ['energy', 'marine'], ['tidal dam', 'hydro sluice', 'estuary barrage'], 'Reinforced marine concrete barrage spanning a tidal estuary with submerged bulb turbines set between vertical piers.', 'Upper roadway and submerged foundation linked by piers framing N axial marine turbine nacelles.', ['Turbine bays', 3, 4, 6], tidalBarrageCaisson),
  realArchStudy('geothermal-condenser-domes', 'Geothermal cooling towers', ['energy', 'infrastructure'], ['cooling towers', 'geothermal plant', 'condenser manifold'], 'Paired hyperbolic natural-draft cooling towers bridged by insulated high-pressure geothermal steam manifolds.', 'Two offset revolved hyperbolic cooling shells linked by N parallel steam conduits.', ['Steam conduits', 2, 4, 6], geothermalCondenserDomes),
  realArchStudy('orbital-counterweight-dock', 'Orbital counterweight dock', ['spacecraft', 'megastructure'], ['counterweight station', 'elevator apex', 'asteroid dock'], 'Captured asteroid serving as the geostationary counterweight of a space elevator, fitted with radial docking arms.', 'Geodesic asteroid mass anchored to a downward tether and ringed by N tubular docking berths.', ['Docking berths', 4, 6, 8], orbitalCounterweightDock),
  realArchStudy('abyssal-bathysphere', 'Abyssal titanium bathysphere', ['marine', 'spacecraft'], ['bathysphere', 'deep-sea submersible', 'hadal sphere'], 'Thick-walled spherical titanium pressure hull resting on a syntactic-foam sled with conical acrylic deep-ocean viewports.', 'Geodesic spherical titanium hull mounted on a skid frame with N protruding viewport cones.', ['Viewport cones', 2, 3, 5], abyssalBathysphere),
]
