import type { Mark, Study } from './definition'
import type { Vec3 } from './engraving'
import {
  box3D,
  cylinder3D,
  extrudedPrism3D,
  geodesicSphere3D,
  loftedHull3D,
  renderScene3D,
  revolvedSolid3D,
  sphere3D,
  sweptTube3D,
  type Face3D,
  type Wire3D,
} from './realism'

const { PI, cos, sin } = Math
const tau = 2 * PI
const STUDIO = { creaseMode: 'crease' as const, shadow: true, specularRim: true, contrast: 'high' as const }

function gadgetStudy(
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
    tags: [...new Set(['realistic', 'studio-3d', 'scifi', 'futuristic', 'hardware', ...tags])],
    aliases,
    parameters: [{ key: 'detail', label, min: minV, max: maxV, step: 1, initial }],
    model: ({ detail }) => ({ marks: draw(detail) }),
  }
}

export const STUDIO_GADGETS_STUDIES: readonly Study[] = [
  gadgetStudy(
    'cyberterminal-neural-deck',
    'Cyberterminal neural cyberdeck',
    ['cyberdeck', 'terminal', 'cyberpunk'],
    ['cyberdeck', 'neural deck', 'field console'],
    'Ruggedized field cyberdeck combining an ortholinear split keypad, dual rotary encoders, and angled holographic display.',
    'Chamfered armored chassis with tilted emissive visor screen, heatsink exhaust fins, and external antenna.',
    ['Display tilt', 1, 3, 5],
    (n) => {
      const faces: Face3D[] = []
      // Armored wedge base
      faces.push(...box3D([0, -16, 0], [118, 18, 66], { role: 'ink' }))
      // Stepped key matrix rows
      for (let r = 0; r < 3; r++) {
        for (let c = -3; c <= 3; c++) {
          faces.push(...box3D([c * 13, -5, 6 + r * 12], [10, 4, 9], { role: r === 0 && c === 3 ? 'accent' : 'ink' }))
        }
      }
      // Tilted upper display hood
      const tilt = 16 + n * 4
      faces.push(...box3D([0, tilt, -28], [108, 42, 8], { role: 'ink' }))
      faces.push(...box3D([0, tilt, -23], [96, 32, 3], { role: 'accent' }))
      // Dual thumb dials & RF whip antenna
      faces.push(...cylinder3D([-48, -6, -16], [-48, 2, -16], 7, 7, 10, { role: 'accent' }))
      faces.push(...cylinder3D([56, -6, -26], [56, 46, -26], 2.2, 1.0, 6, { role: 'ink' }))
      return renderScene3D({ faces }, { ...STUDIO, yaw: 0.48, pitch: 0.42 })
    },
  ),

  gadgetStudy(
    'holographic-wrist-emitter',
    'Holographic wrist gauntlet emitter',
    ['wearable', 'hologram', 'gauntlet'],
    ['wrist emitter', 'holo projector', 'gauntlet'],
    'Segmented titanium forearm cuff housing a triple-aperture optical projector casting a suspended wireframe polyhedron.',
    'Tapered ergonomic wrist chassis with recessed emitter lenses and floating projected geodesic holo-core.',
    ['Holo rings', 1, 2, 3],
    (n) => {
      const faces: Face3D[] = []
      const wires: Wire3D[] = []
      // Forearm cuff hull
      faces.push(
        ...loftedHull3D(
          [
            { x: -64, rx: 28, ry: 22, shape: 'chined' },
            { x: -20, rx: 25, ry: 20, shape: 'chined' },
            { x: 32, rx: 22, ry: 18, shape: 'chined' },
            { x: 64, rx: 19, ry: 16, shape: 'chined' },
          ],
          12,
          { role: 'ink', cull: true },
        ),
      )
      // Emitter turret on dorsal face
      faces.push(...cylinder3D([0, 18, 0], [0, 26, 0], 14, 11, 12, { role: 'accent' }))
      // Floating hologram projection above cuff
      faces.push(...geodesicSphere3D([0, 64, 0], 20, 0, { role: 'accent' }))
      for (let r = 0; r < n; r++) {
        const y = 34 + r * 14
        const rad = 10 + r * 8
        const ring: Vec3[] = []
        for (let k = 0; k <= 16; k++) {
          const a = (tau * k) / 16
          ring.push([rad * cos(a), y, rad * sin(a)])
        }
        wires.push({ pts: ring, role: 'accent', stroke: 'fine', dash: 'dashed' })
      }
      return renderScene3D({ faces, wires }, { ...STUDIO, yaw: 0.56, pitch: 0.3 })
    },
  ),

  gadgetStudy(
    'exosuit-helmet-cutaway',
    'Armored exosuit helmet cutaway',
    ['armor', 'helmet', 'exosuit'],
    ['exosuit helmet', 'power armor', 'visor'],
    'Multi-layered ballistic cranial shell with chined brow visor, dual cheek rebreather filters, and neck seal collar.',
    'Lofted angular helmet dome, swept panoramic optic visor, and twin cylindrical side respirator canisters.',
    ['View yaw', 0, 2, 5],
    (n) => {
      const faces: Face3D[] = []
      faces.push(
        ...loftedHull3D(
          [
            { x: -46, y: 12, rx: 32, ry: 28, shape: 'chined' },
            { x: -12, y: 18, rx: 40, ry: 38, shape: 'chined' },
            { x: 24, y: 12, rx: 36, ry: 34, shape: 'chined' },
            { x: 48, y: -4, rx: 24, ry: 22, shape: 'chined' },
          ],
          14,
          { role: 'ink', accentBand: (i) => i === 2, cull: true },
        ),
      )
      // Mandible guard & neck collar
      faces.push(...box3D([24, -22, 0], [34, 18, 42], { role: 'ink' }))
      faces.push(...cylinder3D([-6, -42, 0], [-6, -26, 0], 30, 28, 14, { role: 'ink' }))
      // Dual cheek filter pods
      for (const sz of [-24, 24]) {
        faces.push(...cylinder3D([20, -20, sz], [36, -24, sz * 1.15], 9.5, 8.5, 10, { role: 'accent' }))
      }
      // Side comms antenna
      faces.push(...cylinder3D([-12, 16, -40], [-18, 56, -40], 2.2, 1.0, 6, { role: 'accent' }))
      return renderScene3D({ faces }, { ...STUDIO, yaw: 0.42 + n * 0.14, pitch: 0.22 })
    },
  ),

  gadgetStudy(
    'smart-optics-ar-visor',
    'Smart-optics AR waveguide visor',
    ['optics', 'ar', 'wearable'],
    ['ar glasses', 'waveguide visor', 'smart visor'],
    'Wrap-around holographic waveguide optics frame integrating temple micro-projectors and binocular depth sensors.',
    'Swept curved optical lens shield bridged to articulated acoustic temple arms and sensor housings.',
    ['View yaw', 0, 2, 5],
    (n) => {
      const faces: Face3D[] = []
      // Curved wrap-around visor shield
      faces.push(
        ...sweptTube3D(
          (t) => {
            const a = (t - 0.5) * 1.9
            return [54 * sin(a), 0, 44 * cos(a) - 24]
          },
          (t) => 11 - 3 * Math.abs(t - 0.5),
          18,
          8,
          { role: 'accent', cull: true },
        ),
      )
      // Upper structural brow bridge
      faces.push(
        ...sweptTube3D(
          (t) => {
            const a = (t - 0.5) * 2.0
            return [56 * sin(a), 11, 46 * cos(a) - 24]
          },
          () => 4.2,
          18,
          6,
          { role: 'ink', cull: true },
        ),
      )
      // Left and right temple stems with micro-battery pods
      for (const sx of [-48, 48]) {
        faces.push(...box3D([sx, 4, -36], [8, 12, 76], { role: 'ink' }))
        faces.push(...cylinder3D([sx, 4, 8], [sx, 4, 18], 5.5, 5.5, 8, { role: 'accent' }))
      }
      return renderScene3D({ faces }, { ...STUDIO, yaw: 0.48 + n * 0.14, pitch: 0.3 })
    },
  ),

  gadgetStudy(
    'handheld-quantum-scanner',
    'Handheld quantum field tricorder',
    ['scanner', 'instrument', 'scifi'],
    ['tricorder', 'quantum scanner', 'sensor'],
    'Clamshell field diagnostics instrument featuring a rotating multi-spectral sensor head and telemetry display bay.',
    'Ergonomic split-body handheld housing with recessed optical dish, radiator vents, and hinged control cover.',
    ['Clamshell angle', 1, 3, 5],
    (n) => {
      const faces: Face3D[] = []
      // Lower grip chassis
      faces.push(...box3D([0, -24, 0], [54, 54, 22], { role: 'ink' }))
      faces.push(...box3D([0, -20, 12], [42, 34, 4], { role: 'accent' }))
      // Hinged upper sensor head
      const lean = -6 - n * 4
      faces.push(...box3D([0, 26, lean], [56, 38, 20], { role: 'ink' }))
      faces.push(...cylinder3D([0, 44, lean], [0, 56, lean], 14, 18, 14, { role: 'accent' }))
      // Three spectral aperture lenses on top face
      for (const sx of [-14, 0, 14]) {
        faces.push(...cylinder3D([sx, 28, lean + 10], [sx, 28, lean + 16], 5.2, 5.2, 8, { role: 'ink' }))
      }
      return renderScene3D({ faces }, { ...STUDIO, yaw: 0.56, pitch: 0.28 })
    },
  ),

  gadgetStudy(
    'portable-fusion-microcore',
    'Portable fusion micro-core cell',
    ['reactor', 'energy', 'scifi'],
    ['fusion cell', 'micro reactor', 'power core'],
    'Armored cylindrical deuterium power cell armored by magnetic containment ribs around a glowing plasma core.',
    'Cutaway radial cage exposing central spherical confinement bottle, twin end-cap terminals, and thermal fins.',
    ['Containment ribs', 4, 6, 8],
    (n) => {
      const faces: Face3D[] = []
      // Top & bottom armored end-caps
      faces.push(...cylinder3D([0, -58, 0], [0, -38, 0], 34, 38, 16, { role: 'ink' }))
      faces.push(...cylinder3D([0, 38, 0], [0, 58, 0], 38, 34, 16, { role: 'ink' }))
      // Central plasma core sphere
      faces.push(...sphere3D([0, 0, 0], 22, 26, 22, 12, 8, { role: 'accent', cull: true }))
      // Outer structural magnetic cage ribs
      for (let i = 0; i < n; i++) {
        const a = (tau * i) / n
        faces.push(
          ...cylinder3D([32 * cos(a), -40, 32 * sin(a)], [32 * cos(a), 40, 32 * sin(a)], 3.8, 3.8, 7, { role: 'ink' }),
        )
      }
      // Equatorial flux rings
      for (const y of [-18, 18]) {
        faces.push(
          ...sweptTube3D((t) => [35 * cos(t * tau), y, 35 * sin(t * tau)], () => 3.2, 20, 6, { closed: true, role: 'accent', cull: true }),
        )
      }
      return renderScene3D({ faces }, { ...STUDIO, yaw: 0.52, pitch: 0.34 })
    },
  ),

  gadgetStudy(
    'cryogenic-stasis-canister',
    'Cryogenic sample stasis canister',
    ['cryogenics', 'containment', 'scifi'],
    ['cryo canister', 'stasis pod', 'dewar'],
    'Vacuum-jacketed liquid-helium biological containment vessel with triple-latch pressure locks and pressure gauge.',
    'Revolved double-walled cryo cylinder caged by vertical shock bumpers and top cryo-valve manifold.',
    ['Shock struts', 3, 4, 6],
    (n) => {
      const faces: Face3D[] = []
      faces.push(
        ...revolvedSolid3D(
          [[0, -56], [28, -56], [30, -44], [24, -40], [24, 36], [30, 42], [26, 52], [14, 58], [0, 58]],
          16,
          { role: 'ink', accentBand: (i) => i === 3 || i === 5, cull: true },
        ),
      )
      for (let i = 0; i < n; i++) {
        const a = (tau * i) / n
        faces.push(...cylinder3D([33 * cos(a), -50, 33 * sin(a)], [33 * cos(a), 46, 33 * sin(a)], 3.2, 3.2, 6, { role: 'ink' }))
      }
      // Top valve wheel
      faces.push(
        ...sweptTube3D((t) => [16 * cos(t * tau), 64, 16 * sin(t * tau)], () => 2.8, 16, 6, { closed: true, role: 'accent', cull: true }),
      )
      return renderScene3D({ faces }, { ...STUDIO, yaw: 0.48, pitch: 0.3 })
    },
  ),

  gadgetStudy(
    'grav-levitation-plinth',
    'Acoustic-maglev display plinth',
    ['levitation', 'magnetics', 'futuristic'],
    ['levitation plinth', 'maglev pedestal', 'anti-gravity'],
    'Superconducting diamagnetic pedestal suspending a faceted crystalline artifact in mid-air above emitter coils.',
    'Stepped concentric superconducting stator base with floating octahedron core and flux field rings.',
    ['Levitation height', 1, 3, 5],
    (n) => {
      const lift = 18 + n * 6
      const faces: Face3D[] = []
      const wires: Wire3D[] = []
      faces.push(...revolvedSolid3D([[56, -54], [52, -40], [42, -34], [38, -24], [18, -22], [18, -28]], 18, { role: 'ink', accentBand: (i) => i === 2, cull: true }))
      // Floating faceted artifact
      faces.push(...geodesicSphere3D([0, lift, 0], 24, 0, { role: 'accent' }))
      // Magnetic flux field rings
      for (let r = 0; r < 3; r++) {
        const y = -16 + r * (lift * 0.42)
        const rad = 32 - r * 5
        const pts: Vec3[] = []
        for (let k = 0; k <= 20; k++) {
          const a = (tau * k) / 20
          pts.push([rad * cos(a), y, rad * sin(a)])
        }
        wires.push({ pts, role: 'accent', stroke: 'fine', dash: 'dashed' })
      }
      return renderScene3D({ faces, wires }, { ...STUDIO, yaw: 0.54, pitch: 0.34 })
    },
  ),

  gadgetStudy(
    'robotic-prosthetic-palm',
    'Bionic articulated prosthetic hand',
    ['bionics', 'robotics', 'prosthetic'],
    ['robot hand', 'bionic hand', 'prosthetic'],
    'Tendon-driven multi-articulating cybernetic hand with machined metacarpal chassis and five segmented phalanges.',
    'Sculpted dorsal palm housing with five multi-jointed robotic fingers curling in natural kinematic posture.',
    ['Grip curl', 1, 3, 6],
    (n) => {
      const curl = 0.14 + n * 0.12
      const faces: Face3D[] = []
      // Wrist cuff + palm chassis
      faces.push(...cylinder3D([0, -64, 0], [0, -40, 0], 18, 20, 12, { role: 'ink' }))
      faces.push(...box3D([0, -14, 0], [56, 48, 18], { role: 'ink' }))
      faces.push(...box3D([0, -14, 10], [34, 24, 4], { role: 'accent' }))
      // Four articulated fingers
      const fxs = [-21, -7, 7, 21]
      const flens = [18, 22, 20, 16]
      for (let f = 0; f < 4; f++) {
        let p: Vec3 = [fxs[f], 10, 0]
        let ang = 0.12
        for (let s = 0; s < 3; s++) {
          ang += curl * (0.7 + s * 0.35)
          const len = flens[f] * (1 - s * 0.2)
          const next: Vec3 = [p[0], p[1] + len * cos(ang), p[2] + len * sin(ang)]
          faces.push(...cylinder3D(p, next, 4.6 - s * 0.7, 4.0 - s * 0.7, 7, { role: s === 1 ? 'accent' : 'ink' }))
          p = next
        }
      }
      // Opposable thumb
      const t0: Vec3 = [-28, -22, 6]
      const t1: Vec3 = [-44, -6, 18]
      const t2: Vec3 = [-40, 10, 30]
      faces.push(...cylinder3D(t0, t1, 5.2, 4.6, 7, { role: 'ink' }))
      faces.push(...cylinder3D(t1, t2, 4.6, 3.8, 7, { role: 'accent' }))
      return renderScene3D({ faces }, { ...STUDIO, yaw: 0.62, pitch: 0.24 })
    },
  ),

  gadgetStudy(
    'titanium-folding-hextool',
    'Precision folding titanium multi-tool',
    ['tool', 'mechanical', 'titanium'],
    ['multitool', 'hex tool', 'folding driver'],
    'CNC-milled skeletonized titanium handle fanning out six hardened hex, torx, and driver blades on twin pivots.',
    'Parallel slotted chassis scales rotating splayed tool arms around stainless pivot barrels.',
    ['Fan spread', 2, 4, 6],
    (n) => {
      const faces: Face3D[] = []
      // Twin side chassis plates
      faces.push(...box3D([0, -10, -10], [88, 22, 5], { role: 'ink' }))
      faces.push(...box3D([0, -10, 10], [88, 22, 5], { role: 'ink' }))
      faces.push(...cylinder3D([-34, -10, -14], [-34, -10, 14], 5.5, 5.5, 8, { role: 'accent' }))
      faces.push(...cylinder3D([34, -10, -14], [34, -10, 14], 5.5, 5.5, 8, { role: 'accent' }))
      // Splayed folding tool bits
      for (let i = 0; i < 5; i++) {
        const a = 0.25 + (i / 4) * (0.4 + n * 0.28)
        const px = i < 3 ? -34 : 34
        const dir = i < 3 ? -1 : 1
        const tip: Vec3 = [px + dir * 56 * cos(a), -10 + 56 * sin(a), (i - 2) * 3.5]
        faces.push(...cylinder3D([px, -10, (i - 2) * 3.5], tip, 3.4, 2.2, 6, { role: i % 2 === 0 ? 'accent' : 'ink' }))
      }
      return renderScene3D({ faces }, { ...STUDIO, yaw: 0.52, pitch: 0.34 })
    },
  ),

  gadgetStudy(
    'plasma-arc-cutter-torch',
    'Industrial plasma arc cutter',
    ['industrial', 'plasma', 'tool'],
    ['plasma cutter', 'arc torch', 'welding'],
    'Heavy-duty orbital salvage plasma torch uniting a baffled ceramic nozzle, cooling shroud, and twin gas manifolds.',
    'Ergonomic pistol grip, finned copper heat exchanger barrel, twin regulator bottles, and focused plasma cone.',
    ['Cooling fins', 4, 6, 8],
    (n) => {
      const faces: Face3D[] = []
      // Main barrel + finned shroud
      faces.push(...revolvedSolid3D([[12, -52], [14, -10], [11, 24], [6, 48], [3, 56]], 12, { axis: 'x', role: 'ink', accentBand: (i) => i >= 2, cull: true }))
      for (let i = 0; i < n; i++) {
        const x = -28 + i * (48 / n)
        faces.push(...cylinder3D([x, 0, 0], [x + 3, 0, 0], 18, 18, 12, { role: 'ink' }))
      }
      // Angled pistol grip & underslung fuel cell
      faces.push(...cylinder3D([-34, -8, 0], [-48, -46, 0], 8.5, 7.5, 8, { role: 'ink' }))
      faces.push(...cylinder3D([-12, -22, 0], [22, -22, 0], 7.5, 7.5, 10, { role: 'accent' }))
      // Focused plasma plume jet
      faces.push(...cylinder3D([56, 0, 0], [88, 0, 0], 4.5, 0.6, 8, { role: 'accent' }))
      return renderScene3D({ faces }, { ...STUDIO, yaw: 0.48, pitch: 0.24 })
    },
  ),

  gadgetStudy(
    'deep-dive-rebreather-pack',
    'Closed-circuit dive rebreather',
    ['diving', 'life-support', 'subsea'],
    ['rebreather', 'ccr', 'scuba pack'],
    'Closed-circuit helium-oxygen scrubbing backpack featuring dual titanium diluent/O2 tanks and corrugated breathing hoses.',
    'Armored scrubber canister flanked by twin high-pressure cylinders and twin swept corrugated inhalation loops.',
    ['View yaw', 0, 2, 5],
    (n) => {
      const faces: Face3D[] = []
      // Central CO2 scrubber canister
      faces.push(...cylinder3D([0, -44, 0], [0, 36, 0], 18, 18, 14, { role: 'ink' }))
      // Twin side O2/diluent tanks
      for (const sx of [-32, 32]) {
        faces.push(...cylinder3D([sx, -42, 4], [sx, 32, 4], 12, 12, 12, { role: sx > 0 ? 'accent' : 'ink' }))
        faces.push(...sphere3D([sx, 32, 4], 12, 10, 12, 10, 6, { role: 'ink', cull: true }))
      }
      // Twin swept breathing loop hoses arcing over shoulders
      for (const s of [-1, 1]) {
        faces.push(
          ...sweptTube3D(
            (t) => [s * (18 + 18 * sin(t * PI)), 34 + 26 * sin(t * PI) - t * 24, 4 + t * 44],
            () => 4.8,
            18,
            7,
            { role: 'ink', accentEvery: 4, cull: true },
          ),
        )
      }
      // Dive mouthpiece valve block
      faces.push(...box3D([0, 10, 50], [28, 12, 12], { role: 'accent' }))
      return renderScene3D({ faces }, { ...STUDIO, yaw: 0.46 + n * 0.14, pitch: 0.26 })
    },
  ),

  gadgetStudy(
    'handheld-lidar-slam-rig',
    'Handheld LiDAR SLAM scanner',
    ['lidar', 'robotics', 'mapping'],
    ['lidar rig', 'slam scanner', 'point cloud'],
    'Portable 3D laser-mapping wand pairing a tilted spinning 360-degree LiDAR puck with dual stereo SLAM cameras.',
    'Machined ergonomic handle, angled multi-beam laser turret, and conical sweeping laser fan rays.',
    ['Laser beams', 6, 10, 14],
    (n) => {
      const faces: Face3D[] = []
      const wires: Wire3D[] = []
      // Handle + electronics grip
      faces.push(...cylinder3D([0, -64, 0], [0, -14, 0], 9.5, 11, 10, { role: 'ink' }))
      faces.push(...box3D([0, -4, 0], [38, 22, 26], { role: 'ink' }))
      // Dual stereo lenses
      for (const sx of [-12, 12]) {
        faces.push(...cylinder3D([sx, -4, 13], [sx, -4, 19], 5.2, 5.2, 8, { role: 'accent' }))
      }
      // Tilted spinning LiDAR puck turret
      faces.push(...cylinder3D([0, 8, -2], [0, 34, 6], 20, 20, 16, { role: 'ink' }))
      faces.push(...cylinder3D([0, 16, 0], [0, 26, 3], 21.5, 21.5, 16, { role: 'accent' }))
      for (let i = 0; i < n; i++) {
        const a = (tau * i) / n
        wires.push({ pts: [[0, 21, 2], [68 * cos(a), 26 + 18 * sin(a * 2), 68 * sin(a)]], role: 'accent', stroke: 'hairline', dash: 'dashed' })
      }
      return renderScene3D({ faces, wires }, { ...STUDIO, yaw: 0.48, pitch: 0.3 })
    },
  ),

  gadgetStudy(
    'modular-field-transceiver',
    'Tactical SDR field transceiver',
    ['radio', 'comms', 'hardware'],
    ['transceiver', 'field radio', 'sdr'],
    'Weatherproof software-defined radio unit equipped with folding whip blade antenna, armored bumper rails, and rotary channel dials.',
    'Ribbed aluminum enclosure with recessed OLED frequency screen, knurled PTT dial, and blade antenna.',
    ['Chassis ribs', 4, 6, 8],
    (n) => {
      const faces: Face3D[] = []
      faces.push(...box3D([0, -14, 0], [50, 74, 24], { role: 'ink' }))
      faces.push(...box3D([0, 2, 13], [36, 22, 3], { role: 'accent' }))
      // Heat-sink side ribs
      for (let i = 0; i < n; i++) {
        const y = -44 + (i / (n - 1)) * 58
        faces.push(...box3D([0, y, 0], [56, 3.5, 20], { role: 'ink' }))
      }
      // Top rotary encoders + tall whip antenna
      faces.push(...cylinder3D([-14, 23, 0], [-14, 34, 0], 6.5, 6.0, 10, { role: 'accent' }))
      faces.push(...cylinder3D([4, 23, 0], [4, 31, 0], 5.0, 4.5, 10, { role: 'ink' }))
      faces.push(...cylinder3D([18, 23, 0], [18, 76, 0], 2.8, 1.2, 6, { role: 'accent' }))
      return renderScene3D({ faces }, { ...STUDIO, yaw: 0.56, pitch: 0.24 })
    },
  ),

  gadgetStudy(
    'pocket-micro-recon-drone',
    'Folding micro-recon quadcopter',
    ['drone', 'uav', 'robotics'],
    ['recon drone', 'micro uav', 'quadcopter'],
    'Palm-sized autonomous surveillance UAV with forward electro-optical gimbal eye and four shrouded ducted rotors.',
    'Streamlined chined avionics fuselage branching into four cantilevered propeller shroud ducts.',
    ['Arm sweep', 1, 3, 5],
    (n) => {
      const sweep = 0.65 + n * 0.08
      const faces: Face3D[] = []
      faces.push(
        ...loftedHull3D(
          [
            { x: -34, rx: 14, ry: 9, shape: 'chined' },
            { x: 0, rx: 18, ry: 12, shape: 'chined' },
            { x: 32, rx: 12, ry: 9, shape: 'chined' },
          ],
          10,
          { role: 'ink', cull: true },
        ),
      )
      // Forward gimbal eye
      faces.push(...sphere3D([36, -2, 0], 8, 8, 8, 10, 6, { role: 'accent', cull: true }))
      // Four shrouded rotor nacelles
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const mx = sx * 42 * sweep
          const mz = sz * 44
          faces.push(...cylinder3D([sx * 12, 0, sz * 12], [mx, 4, mz], 3.2, 2.8, 6, { role: 'ink' }))
          faces.push(
            ...sweptTube3D((t) => [mx + 18 * cos(t * tau), 6, mz + 18 * sin(t * tau)], () => 2.6, 16, 6, { closed: true, role: 'accent', cull: true }),
          )
          faces.push(...cylinder3D([mx, 2, mz], [mx, 10, mz], 4.2, 3.2, 8, { role: 'ink' }))
        }
      }
      return renderScene3D({ faces }, { ...STUDIO, yaw: 0.54, pitch: 0.42 })
    },
  ),

  gadgetStudy(
    'hex-energy-shield-buckler',
    'Hexagonal kinetic barrier emitter',
    ['shield', 'scifi', 'forcefield'],
    ['energy shield', 'hex barrier', 'buckler'],
    'Arm-mounted hexagonal emitter core projecting an interlocking honeycomb lattice of hard-light deflection plates.',
    'Central armored projector boss surrounded by concentrically curved hexagonal barrier cells.',
    ['Hex rings', 1, 2, 2],
    (n) => {
      const faces: Face3D[] = []
      // Central armored emitter hub
      faces.push(...cylinder3D([0, 0, -14], [0, 0, 8], 18, 14, 6, { role: 'ink' }))
      const hexPoly = (cx: number, cy: number, r: number): Array<[number, number]> => {
        const p: Array<[number, number]> = []
        for (let i = 0; i < 6; i++) {
          const a = (tau * i) / 6
          p.push([cx + r * cos(a), cy + r * sin(a)])
        }
        return p
      }
      const centers: Array<[number, number, number]> = [[0, 0, 10]]
      for (let i = 0; i < 6; i++) {
        const a = (tau * i) / 6 + PI / 6
        centers.push([32 * cos(a), 32 * sin(a), 6])
      }
      if (n >= 2) {
        for (let i = 0; i < 12; i++) {
          const a = (tau * i) / 12
          centers.push([60 * cos(a), 60 * sin(a), -4])
        }
      }
      for (let i = 0; i < centers.length; i++) {
        const [cx, cy, cz] = centers[i]
        faces.push(...extrudedPrism3D(hexPoly(cx, cy, 15.5), cz - 2, cz + 2, { axis: 'z', role: i < 7 ? 'accent' : 'ink' }))
      }
      return renderScene3D({ faces }, { ...STUDIO, yaw: 0.48, pitch: 0.28 })
    },
  ),

  gadgetStudy(
    'segmented-armored-vambrace',
    'Articulated laminar exo-vambrace',
    ['armor', 'exosuit', 'biomechanical'],
    ['vambrace', 'exo arm', 'gauntlet armor'],
    'Overlapping composite forearm armor lames mounted over twin hydraulic piston actuators for amplified grip torque.',
    'Layered chined scale plates stepping down a tapered forearm frame with external twin actuator rods.',
    ['Armor lames', 4, 6, 8],
    (n) => {
      const faces: Face3D[] = []
      faces.push(...cylinder3D([-66, 0, 0], [66, 0, 0], 14, 18, 10, { role: 'ink' }))
      for (let i = 0; i < n; i++) {
        const t = i / (n - 1)
        const x = -54 + t * 108
        const r = 17 + t * 9
        faces.push(
          ...revolvedSolid3D(
            [[r, x - 6], [r + 4, x + 5]],
            10,
            { axis: 'x', sweep: PI * 1.3, startAngle: -0.3, role: i % 2 === 0 ? 'ink' : 'accent' },
          ),
        )
      }
      // Twin external hydraulic actuators
      for (const sz of [-22, 22]) {
        faces.push(...cylinder3D([-44, -10, sz], [48, -8, sz], 3.6, 3.6, 7, { role: 'accent' }))
      }
      return renderScene3D({ faces }, { ...STUDIO, yaw: 0.54, pitch: 0.34 })
    },
  ),

  gadgetStudy(
    'rail-accelerator-carbine',
    'Electromagnetic rail-driver rig',
    ['electromagnetic', 'railgun', 'scifi'],
    ['railgun', 'coilgun', 'mass driver'],
    'Twin-rail electromagnetic accelerator test chassis combining parallel copper conductors, capacitor bank, and optical rangefinder.',
    'Linear dual-rail armature channel bridged by segmented magnetic yoke clamps and top holographic sight.',
    ['Yoke clamps', 4, 6, 8],
    (n) => {
      const faces: Face3D[] = []
      // Rear capacitor body + stock frame
      faces.push(...box3D([-52, -4, 0], [52, 26, 20], { role: 'ink' }))
      faces.push(...box3D([-34, -26, 0], [16, 22, 14], { role: 'ink' }))
      // Twin parallel electromagnetic rails
      faces.push(...box3D([24, 6, 0], [108, 6, 12], { role: 'accent' }))
      faces.push(...box3D([24, -8, 0], [108, 6, 12], { role: 'accent' }))
      // Segmented magnetic yoke clamps along barrel
      for (let i = 0; i < n; i++) {
        const x = -18 + (i / (n - 1)) * 84
        faces.push(...box3D([x, -1, 0], [6, 24, 18], { role: 'ink' }))
      }
      // Top optical telemetry sight
      faces.push(...cylinder3D([-26, 18, 0], [4, 18, 0], 6.5, 7.5, 10, { role: 'accent' }))
      return renderScene3D({ faces }, { ...STUDIO, yaw: 0.44, pitch: 0.24 })
    },
  ),

  gadgetStudy(
    'monolith-glyph-datapylon',
    'Monolith resonant data pylon',
    ['artifact', 'monolith', 'scifi'],
    ['data pylon', 'obelisk', 'monolith'],
    'Levitating obsidian-like faceted obelisk split by an energy gap and ringed by counter-rotating telemetry halos.',
    'Tapered chamfered prism split into floating crown and base segments encircled by tilted orbital rings.',
    ['Orbital rings', 1, 2, 3],
    (n) => {
      const faces: Face3D[] = []
      const basePoly: Array<[number, number]> = [[-22, -16], [22, -16], [22, 16], [-22, 16]]
      faces.push(...extrudedPrism3D(basePoly, -68, 12, { axis: 'y', taper: 0.72, role: 'ink' }))
      // Floating glowing core + detached pyramidal apex
      faces.push(...geodesicSphere3D([0, 26, 0], 11, 0, { role: 'accent' }))
      const topPoly: Array<[number, number]> = [[-14, -10], [14, -10], [14, 10], [-14, 10]]
      faces.push(...extrudedPrism3D(topPoly, 38, 68, { axis: 'y', taper: 0.15, role: 'ink' }))
      for (let r = 0; r < n; r++) {
        const rad = 34 + r * 11
        const tilt = (r % 2 === 0 ? 1 : -1) * 0.42
        faces.push(
          ...sweptTube3D(
            (t) => [rad * cos(t * tau), 24 + rad * sin(t * tau) * sin(tilt), rad * sin(t * tau) * cos(tilt)],
            () => 2.4,
            24,
            6,
            { closed: true, role: 'accent', cull: true },
          ),
        )
      }
      return renderScene3D({ faces }, { ...STUDIO, yaw: 0.56, pitch: 0.24 })
    },
  ),

  gadgetStudy(
    'gyroscope-astrolabe-relic',
    'Nested gimbal astrolabe relic',
    ['astrolabe', 'gyroscope', 'artifact'],
    ['gimbal sphere', 'chronometer', 'orrery'],
    'Four concentric precision-engraved bronze gimbal rings spinning freely around a suspended spherical compass core.',
    'Mutually orthogonal rotating gimbal hoops pivoted on axial trunnion pins around a central meridian sphere.',
    ['Gimbal rings', 3, 4, 5],
    (n) => {
      const faces: Face3D[] = []
      faces.push(...sphere3D([0, 0, 0], 16, 16, 16, 12, 8, { role: 'accent', cull: true }))
      for (let i = 0; i < n; i++) {
        const r = 28 + i * 11
        const rx = i * 0.62
        const ry = i * 0.94
        faces.push(
          ...sweptTube3D(
            (t) => {
              const a = t * tau
              const x0 = r * cos(a)
              const y0 = r * sin(a) * cos(rx)
              const z0 = r * sin(a) * sin(rx)
              return [x0 * cos(ry) + z0 * sin(ry), y0, -x0 * sin(ry) + z0 * cos(ry)]
            },
            () => 3.2,
            28,
            6,
            { closed: true, role: i % 2 === 0 ? 'ink' : 'accent', cull: true },
          ),
        )
      }
      return renderScene3D({ faces }, { ...STUDIO, yaw: 0.48, pitch: 0.34 })
    },
  ),

  gadgetStudy(
    'resonance-tuning-monolith',
    'Acoustic resonance tuning beacon',
    ['acoustic', 'artifact', 'scifi'],
    ['tuning fork', 'sonic beacon', 'resonator'],
    'Twin-tine crystalline acoustic resonator mounted on a stepped base radiating concentric standing pressure rings.',
    'Machined U-fork harmonic emitter cradling a suspended resonant sphere and floating wave rings.',
    ['Wave rings', 2, 3, 5],
    (n) => {
      const faces: Face3D[] = []
      faces.push(...revolvedSolid3D([[36, -64], [32, -52], [14, -44], [12, -16]], 14, { role: 'ink', cull: true }))
      // Twin U-fork resonant tines
      for (const s of [-1, 1]) {
        faces.push(
          ...sweptTube3D(
            (t) => [s * (10 + 18 * sin(Math.min(1, t * 2) * (PI / 2))), -18 + t * 80, 0],
            (t) => 5.5 - t * 1.4,
            16,
            8,
            { role: 'ink', cull: true },
          ),
        )
      }
      faces.push(...sphere3D([0, 32, 0], 11, 11, 11, 10, 6, { role: 'accent', cull: true }))
      for (let r = 0; r < n; r++) {
        const rad = 24 + r * 12
        faces.push(
          ...sweptTube3D((t) => [rad * cos(t * tau), 32, rad * sin(t * tau)], () => 1.8, 22, 5, { closed: true, role: 'accent', cull: true }),
        )
      }
      return renderScene3D({ faces }, { ...STUDIO, yaw: 0.48, pitch: 0.28 })
    },
  ),

  gadgetStudy(
    'mechanical-puzzle-cryptex',
    'Mechanical brass cipher cryptex',
    ['cryptography', 'mechanical', 'artifact'],
    ['cryptex', 'cipher drum', 'combination lock'],
    'Cylindrical vault sealed by five independently rotating brass alphabet rings locked by an interior spline bar.',
    'Flanged end-caps clamping grooved combination rings with embossed index lugs and axial keyway rail.',
    ['Cipher rings', 4, 5, 7],
    (n) => {
      const faces: Face3D[] = []
      // End caps
      faces.push(...cylinder3D([-66, 0, 0], [-52, 0, 0], 30, 30, 14, { role: 'ink' }))
      faces.push(...cylinder3D([52, 0, 0], [66, 0, 0], 30, 30, 14, { role: 'ink' }))
      const span = 96
      const rw = span / n
      for (let i = 0; i < n; i++) {
        const x0 = -48 + i * rw + 1.5
        const x1 = x0 + rw - 3
        faces.push(...cylinder3D([x0, 0, 0], [x1, 0, 0], 25, 25, 14, { role: i % 2 === 0 ? 'ink' : 'accent' }))
        // Raised index lug rotated per ring
        const a = i * 0.55
        faces.push(...box3D([(x0 + x1) * 0.5, 27 * cos(a), 27 * sin(a)], [rw * 0.55, 5, 5], { role: 'accent' }))
      }
      // Top alignment pointer bar
      faces.push(...box3D([0, 32, 0], [134, 4, 6], { role: 'ink' }))
      return renderScene3D({ faces }, { ...STUDIO, yaw: 0.52, pitch: 0.34 })
    },
  ),

  gadgetStudy(
    'vtol-hover-jetpack-rig',
    'Twin-turbine VTOL hover jetpack',
    ['jetpack', 'propulsion', 'scifi'],
    ['jetpack', 'rocket pack', 'vtol pack'],
    'Personal vertical-flight thruster harness pairing dual vectoring micro-turbofans with a contoured dorsal fuel saddle.',
    'Twin cylindrical thruster ducts, gimballed exhaust nozzles, dorsal conformal fuel tank, and pilot harness yoke.',
    ['Nozzle gimbal', 1, 3, 5],
    (n) => {
      const tilt = (n - 3) * 6
      const faces: Face3D[] = []
      // Dorsal conformal tank
      faces.push(...box3D([0, 6, -6], [34, 54, 20], { role: 'ink' }))
      // Twin side micro-turbofan pods
      for (const sx of [-30, 30]) {
        faces.push(...cylinder3D([sx, -20, 0], [sx, 36, 0], 14, 15, 12, { role: 'ink' }))
        faces.push(...cylinder3D([sx, 36, 0], [sx, 44, 0], 15, 11, 12, { role: 'accent' }))
        // Gimballed exhaust nozzle
        faces.push(...cylinder3D([sx, -20, 0], [sx, -46, tilt], 13, 17, 12, { role: 'accent' }))
      }
      // Shoulder harness & control grips
      for (const sx of [-18, 18]) {
        faces.push(
          ...sweptTube3D(
            (t) => [sx, 28 - t * 44 + 14 * sin(t * PI), -4 + t * 38],
            () => 3.6,
            12,
            6,
            { role: 'ink', cull: true },
          ),
        )
      }
      return renderScene3D({ faces }, { ...STUDIO, yaw: 0.56, pitch: 0.24 })
    },
  ),

  gadgetStudy(
    'eva-manned-maneuvering-unit',
    'Orbital EVA maneuvering unit',
    ['astronaut', 'spacecraft', 'eva'],
    ['mmu', 'space jetpack', 'manned maneuvering unit'],
    'Untethered orbital backpack featuring 24 cold-gas nitrogen thrusters and twin folding translational/rotational hand controllers.',
    'Boxy thermal-blanketed propulsion module with four corner thruster quads and dual extended armrest control booms.',
    ['View yaw', 0, 2, 5],
    (n) => {
      const faces: Face3D[] = []
      // Main nitrogen tank & avionics backpack
      faces.push(...box3D([0, 4, -18], [58, 74, 28], { role: 'ink' }))
      faces.push(...box3D([0, 4, -3], [46, 56, 6], { role: 'accent' }))
      // Four corner thruster quad housings
      for (const sx of [-32, 32]) {
        for (const sy of [-30, 38]) {
          faces.push(...box3D([sx, sy, -18], [12, 12, 16], { role: 'accent' }))
          faces.push(...cylinder3D([sx, sy, -18], [sx + Math.sign(sx) * 10, sy, -18], 3.2, 1.4, 6, { role: 'ink' }))
        }
      }
      // Twin forward control armrests + joystick grips
      for (const sx of [-26, 26]) {
        faces.push(...box3D([sx, -12, 18], [10, 12, 56], { role: 'ink' }))
        faces.push(...cylinder3D([sx, -6, 42], [sx, 8, 44], 3.5, 3.0, 6, { role: 'accent' }))
      }
      return renderScene3D({ faces }, { ...STUDIO, yaw: 0.52 + n * 0.14, pitch: 0.28 })
    },
  ),

  gadgetStudy(
    'planetary-eva-pressure-helmet',
    'Planetary EVA gold-visor helmet',
    ['astronaut', 'helmet', 'space'],
    ['eva helmet', 'spacesuit helmet', 'apollo helmet'],
    'Hemispherical polycarbonate pressure bubble shielded by an articulated gold-coated solar visor and dual LED worklamps.',
    'Revolved neck disconnect ring, spherical clear pressure dome, hinged outer sunshade, and twin side lamp pods.',
    ['Visor drop', 1, 3, 5],
    (n) => {
      const faces: Face3D[] = []
      // Disconnect neck ring
      faces.push(...cylinder3D([0, -44, 0], [0, -32, 0], 34, 36, 16, { role: 'ink' }))
      // Inner spherical pressure bubble
      faces.push(...sphere3D([0, 2, 0], 38, 40, 38, 16, 10, { role: 'ink', cull: true }))
      // Articulated gold solar shield visor
      const drop = 0.2 + n * 0.12
      faces.push(
        ...revolvedSolid3D(
          [[40, -10], [42, 4], [40, 18], [32, 32], [18, 40]],
          14,
          { sweep: PI * 0.92, startAngle: -PI * 0.46, role: 'accent', offset: [0, 8 - drop * 18, 2] },
        ),
      )
      // Dual side camera & floodlight pods
      for (const sz of [-40, 40]) {
        faces.push(...box3D([0, 6, sz], [18, 14, 10], { role: 'ink' }))
        faces.push(...cylinder3D([8, 6, sz], [14, 6, sz], 4.2, 4.2, 8, { role: 'accent' }))
      }
      return renderScene3D({ faces }, { ...STUDIO, yaw: 0.54, pitch: 0.2 })
    },
  ),
]
