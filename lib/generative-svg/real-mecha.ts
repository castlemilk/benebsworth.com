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

function mechaStudy(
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
    tags: ['scifi', 'futuristic', 'robotics', 'realistic', ...tags],
    aliases,
    parameters: [{ key: 'detail', label, min: minV, max: maxV, step: 1, initial }],
    model: ({ detail }) => ({ marks: draw(detail) }),
  }
}

// 1. Articulated Robotic Servo Knee Joint
function servoKneeJoint(flex: number): Mark[] {
  const ang = 0.25 + flex * 0.14
  const thighEnd: Vec3 = [0, 56, 0]
  const shinEnd: Vec3 = [56 * sin(ang), -56 * cos(ang), 0]
  const faces: Face3D[] = [
    ...cylinder3D([0, 0, -14], [0, 0, 14], 18, 18, 14, { role: 'accent', capRole: 'accent' }),
    ...cylinder3D([0, 6, 0], thighEnd, 11, 13, 10, { role: 'ink' }),
    ...cylinder3D([0, -4, 0], shinEnd, 10, 8, 10, { role: 'ink' }),
    // Hydraulic actuator piston behind the joint
    ...cylinder3D([-16, 36, 0], [-14 + 24 * sin(ang), -26 * cos(ang), 0], 4.5, 4.5, 8, { role: 'accent' }),
  ]
  return renderScene3D({ faces }, { yaw: 0.42, pitch: 0.22 })
}

// 2. Planetary Cycloidal Speed-Reducer Gearbox
function cycloidalGearbox(lobes: number): Mark[] {
  const disk: Array<[number, number]> = Array.from({ length: lobes * 4 }, (_, i) => {
    const a = (tau * i) / (lobes * 4)
    const r = 34 + 5 * cos(lobes * a)
    return [r * cos(a), r * sin(a)]
  })
  const faces: Face3D[] = [
    ...extrudedPrism3D(disk, -6, 6, { axis: 'z', role: 'ink', capRole: 'accent' }),
    ...cylinder3D([0, 0, -14], [0, 0, 14], 10, 10, 10, { role: 'accent' }),
  ]
  for (let i = 0; i < lobes + 1; i++) {
    const a = (tau * i) / (lobes + 1)
    faces.push(...cylinder3D([46 * cos(a), 46 * sin(a), -10], [46 * cos(a), 46 * sin(a), 10], 3.2, 3.2, 8, { role: 'ink' }))
  }
  return renderScene3D({ faces }, { yaw: 0.36, pitch: 0.34 })
}

// 3. Hydraulic Hexapod Articulated Leg Assembly
function hydraulicHexapodLeg(pistons: number): Mark[] {
  const hip: Vec3 = [-52, 24, 0]
  const knee: Vec3 = [-6, 40, 0]
  const ankle: Vec3 = [36, -12, 0]
  const foot: Vec3 = [48, -56, 0]
  const faces: Face3D[] = [
    ...box3D(hip, [22, 24, 20], { role: 'ink', topRole: 'accent' }),
    ...cylinder3D(hip, knee, 7, 6, 8, { role: 'ink' }),
    ...cylinder3D(knee, ankle, 6.5, 5, 8, { role: 'ink' }),
    ...cylinder3D(ankle, foot, 4.5, 2.5, 8, { role: 'accent' }),
    ...sphere3D(knee, 9, 9, 9, 10, 6, { role: 'accent' }),
    ...sphere3D(ankle, 7.5, 7.5, 7.5, 10, 6, { role: 'accent' }),
  ]
  for (let i = 0; i < pistons; i++) {
    const off = (i - (pistons - 1) / 2) * 8
    faces.push(...cylinder3D([-42, 10, off], [8, 22, off], 2.4, 2.4, 6, { role: 'accent' }))
  }
  return renderScene3D({ faces }, { yaw: 0.34, pitch: 0.2 })
}

// 4. Robotic Three-Finger Tendon Gripper
function roboticThreeFingerGripper(spread: number): Mark[] {
  const faces: Face3D[] = [
    ...cylinder3D([0, -48, 0], [0, -20, 0], 24, 26, 14, { role: 'ink', capRole: 'accent' }),
    ...sphere3D([0, 26, 0], 12, 12, 12, 10, 6, { role: 'accent' }),
  ]
  const s = 0.7 + spread * 0.12
  for (let i = 0; i < 3; i++) {
    const a = (tau * i) / 3
    const p0: Vec3 = [18 * cos(a), -20, 18 * sin(a)]
    const p1: Vec3 = [32 * s * cos(a), 8, 32 * s * sin(a)]
    const p2: Vec3 = [16 * s * cos(a), 38, 16 * s * sin(a)]
    faces.push(
      ...cylinder3D(p0, p1, 4.2, 3.6, 6, { role: 'ink' }),
      ...cylinder3D(p1, p2, 3.4, 2.4, 6, { role: 'accent' }),
      ...sphere3D(p1, 4.6, 4.6, 4.6, 8, 5, { role: 'accent' }),
    )
  }
  return renderScene3D({ faces }, { yaw: 0.52, pitch: 0.3 })
}

// 5. Cybernetic Titanium Vertebral Spine Column
function cyberneticSpineColumn(vertebrae: number): Mark[] {
  const faces: Face3D[] = []
  const wires: Wire3D[] = []
  const cableL: Vec3[] = []
  const cableR: Vec3[] = []
  for (let i = 0; i < vertebrae; i++) {
    const t = i / max(1, vertebrae - 1)
    const y = -64 + 128 * t
    const z = 14 * sin(t * PI * 1.4)
    const r = 16 - 4 * t
    faces.push(
      ...cylinder3D([0, y - 4, z], [0, y + 4, z], r, r * 0.92, 10, { role: i % 2 === 0 ? 'ink' : 'accent' }),
      ...box3D([0, y, z - r - 6], [5, 6, 14], { role: 'accent' }),
    )
    cableL.push([-r - 4, y, z])
    cableR.push([r + 4, y, z])
  }
  wires.push({ pts: cableL, role: 'accent', stroke: 'fine' }, { pts: cableR, role: 'accent', stroke: 'fine' })
  return renderScene3D({ faces, wires }, { yaw: 0.68, pitch: 0.22 })
}

// 6. High-Density Utah-Style Cortical Microelectrode Array
function corticalProbeArray(grid: number): Mark[] {
  const faces: Face3D[] = [
    ...box3D([0, -24, 0], [72, 10, 72], { role: 'ink', topRole: 'accent' }),
  ]
  for (let r = 0; r < grid; r++) {
    for (let c = 0; c < grid; c++) {
      const x = -26 + (52 * c) / max(1, grid - 1)
      const z = -26 + (52 * r) / max(1, grid - 1)
      const h = 28 + 16 * sin(((r + c) / grid) * PI * 0.5)
      faces.push(...cylinder3D([x, -19, z], [x, -19 + h, z], 2.2, 0.4, 5, { role: (r + c) % 2 === 0 ? 'accent' : 'ink' }))
    }
  }
  return renderScene3D({ faces }, { yaw: 0.62, pitch: 0.46 })
}

// 7. Carbon-Fiber Powered Bionic Knee Prosthetic
function bionicKneeProsthetic(struts: number): Mark[] {
  const faces: Face3D[] = [
    ...revolvedSolid3D([[18, 66], [14, 34], [10, 22]], 12, { role: 'ink', accentBand: (i) => i === 0 }),
    ...cylinder3D([0, 14, -10], [0, 14, 10], 14, 14, 12, { role: 'accent' }),
    ...cylinder3D([0, 4, 0], [-6, -54, 0], 5.5, 4.5, 8, { role: 'ink' }),
    // Spring-blade carbon foot arc
    ...sweptTube3D((t) => [-6 + 44 * t * t, -54 - 16 * sin(t * PI * 0.65), 0], () => 3.6, 14, 6, { role: 'accent' }),
  ]
  for (let i = 0; i < struts; i++) {
    const z = -6 + (12 * i) / max(1, struts - 1)
    faces.push(...cylinder3D([10, 12, z], [4, -44, z], 2.2, 2.2, 6, { role: 'ink' }))
  }
  return renderScene3D({ faces }, { yaw: 0.44, pitch: 0.18 })
}

// 8. Armored Mecha Cockpit Ejection Pod
function mechaCockpitPod(ribs: number): Mark[] {
  const hull: Array<[number, number]> = [[-36, -18], [-22, 26], [18, 32], [44, 4], [32, -26], [-18, -28]]
  const faces: Face3D[] = [
    ...extrudedPrism3D(hull, -20, 20, { axis: 'z', role: 'ink', capRole: 'ink', taper: 0.85 }),
    // Armored angular canopy visor
    ...extrudedPrism3D([[-14, 24], [16, 28], [38, 6], [12, 4]], -14, 14, { axis: 'z', role: 'accent', taper: 0.8 }),
  ]
  const wires: Wire3D[] = []
  for (let i = 0; i < ribs; i++) {
    const z = -16 + (32 * i) / max(1, ribs - 1)
    wires.push({ pts: [[-22, 26, z], [18, 32, z], [44, 4, z]], role: 'accent', stroke: 'hairline' })
  }
  return renderScene3D({ faces, wires }, { yaw: 0.56, pitch: 0.28 })
}

// 9. Agile Quadruped Robotic Chassis
function quadrupedRobotChassis(stride: number): Mark[] {
  const faces: Face3D[] = [
    ...box3D([0, 14, 0], [74, 16, 28], { role: 'ink', topRole: 'accent' }),
    ...box3D([40, 18, 0], [14, 12, 16], { role: 'accent' }),
  ]
  const s = (stride - 3) * 6
  const mounts: Array<[number, number, number]> = [
    [28, 12, 18], [28, 12, -18], [-28, 12, 18], [-28, 12, -18],
  ]
  mounts.forEach(([mx, my, mz], idx) => {
    const dir = idx % 2 === 0 ? s : -s
    const knee: Vec3 = [mx - 10 + dir * 0.5, my - 26, mz]
    const foot: Vec3 = [mx + dir, my - 56, mz]
    faces.push(
      ...cylinder3D([mx, my, mz], knee, 4, 3.5, 6, { role: 'ink' }),
      ...cylinder3D(knee, foot, 3.2, 2.2, 6, { role: 'accent' }),
    )
  })
  return renderScene3D({ faces }, { yaw: 0.54, pitch: 0.28 })
}

// 10. Autonomous Abyssal AUV Torpedo Drone
function autonomousAuvDrone(fins: number): Mark[] {
  const body: Array<[number, number]> = [[0, 74], [12, 58], [16, 24], [16, -42], [10, -68], [4, -76]]
  const faces: Face3D[] = [
    ...revolvedSolid3D(body, 14, { axis: 'x', role: 'ink', accentBand: (i) => i === 0 || i === 4 }),
  ]
  for (let i = 0; i < fins; i++) {
    const a = (tau * i) / fins
    const p0: Vec3 = [-58, 10 * cos(a), 10 * sin(a)]
    const p1: Vec3 = [-68, 28 * cos(a), 28 * sin(a)]
    const p2: Vec3 = [-74, 22 * cos(a), 22 * sin(a)]
    const p3: Vec3 = [-68, 8 * cos(a), 8 * sin(a)]
    faces.push({ verts: [p0, p1, p2, p3], role: 'accent', edge: 'fine' })
  }
  return renderScene3D({ faces }, { yaw: 0.52, pitch: 0.34 })
}

// 11. Tracked Autonomous EOD Utility Rover
function trackedEodRover(grousers: number): Mark[] {
  const faces: Face3D[] = [
    ...box3D([0, 4, 0], [52, 16, 30], { role: 'ink', topRole: 'accent' }),
    // Articulated deck arm
    ...cylinder3D([8, 12, 0], [-14, 42, 0], 4, 3.5, 6, { role: 'accent' }),
    ...cylinder3D([-14, 42, 0], [26, 48, 0], 3.2, 2.8, 6, { role: 'ink' }),
  ]
  for (const sz of [-20, 20]) {
    faces.push(
      ...cylinder3D([-24, -10, sz - 4], [-24, -10, sz + 4], 12, 12, 10, { role: 'ink' }),
      ...cylinder3D([24, -10, sz - 4], [24, -10, sz + 4], 12, 12, 10, { role: 'ink' }),
      ...box3D([0, -10, sz], [48, 22, 8], { role: 'ink' }),
    )
    for (let g = 0; g < grousers; g++) {
      const x = -22 + (44 * g) / max(1, grousers - 1)
      faces.push(...box3D([x, -22, sz], [2.5, 2.5, 9], { role: 'accent' }))
    }
  }
  return renderScene3D({ faces }, { yaw: 0.56, pitch: 0.32 })
}

// 12. High-Resolution Optical Rotary Encoder Disc
function opticalEncoderActuator(slots: number): Mark[] {
  const faces: Face3D[] = [
    ...cylinder3D([0, -18, 0], [0, -6, 0], 46, 46, 20, { role: 'ink' }),
    ...cylinder3D([0, -6, 0], [0, 18, 0], 14, 14, 14, { role: 'accent', capRole: 'accent' }),
    ...box3D([42, 6, 0], [18, 14, 14], { role: 'accent' }),
  ]
  const wires: Wire3D[] = []
  for (let i = 0; i < slots; i++) {
    const a = (tau * i) / slots
    wires.push({ pts: [[24 * cos(a), -5, 24 * sin(a)], [40 * cos(a), -5, 40 * sin(a)]], role: i % 4 === 0 ? 'accent' : 'ink', stroke: 'fine' })
  }
  return renderScene3D({ faces, wires }, { yaw: 0.42, pitch: 0.58 })
}

// 13. Stabilized Gimbaled EO/IR Sensor Turret Ball
function gimbaledSensorBall(lenses: number): Mark[] {
  const faces: Face3D[] = [
    ...cylinder3D([0, 34, 0], [0, 52, 0], 24, 28, 14, { role: 'ink' }),
    ...box3D([-34, 12, 0], [8, 44, 14], { role: 'ink' }),
    ...box3D([34, 12, 0], [8, 44, 14], { role: 'ink' }),
    ...geodesicSphere3D([0, 0, 0], 28, 1, { role: 'ink' }),
  ]
  for (let i = 0; i < lenses; i++) {
    const a = -0.6 + (1.2 * i) / max(1, lenses - 1)
    const p0: Vec3 = [14 * sin(a), -4 + i * 3, 24]
    const p1: Vec3 = [14 * sin(a), -4 + i * 3, 33]
    faces.push(...cylinder3D(p0, p1, 6.5 - i * 0.7, 7 - i * 0.7, 10, { role: 'accent', capRole: 'accent' }))
  }
  return renderScene3D({ faces }, { yaw: -0.45, pitch: 0.28 })
}

// 14. Piezoelectric Nanometer Inchworm Linear Actuator
function piezoInchwormWalker(stacks: number): Mark[] {
  const faces: Face3D[] = [
    ...box3D([0, -20, 0], [118, 8, 28], { role: 'ink' }),
    ...box3D([-34, -4, 0], [18, 22, 24], { role: 'accent' }),
    ...box3D([34, -4, 0], [18, 22, 24], { role: 'accent' }),
  ]
  for (let i = 0; i < stacks; i++) {
    const x = -22 + (44 * i) / max(1, stacks - 1)
    faces.push(...box3D([x, -4, 0], [3.5, 16, 18], { role: i % 2 === 0 ? 'ink' : 'accent' }))
  }
  return renderScene3D({ faces }, { yaw: 0.48, pitch: 0.34 })
}

// 15. Articulated Microsurgical Laparoscope Manipulator
function surgicalLaparoscopeArm(arms: number): Mark[] {
  const faces: Face3D[] = [
    ...cylinder3D([0, 42, 0], [0, 62, 0], 26, 26, 14, { role: 'ink', capRole: 'accent' }),
  ]
  const wires: Wire3D[] = []
  const dots: Dot3D[] = [{ pt: [0, -34, 0], radius: 3.8, role: 'accent' }]
  for (let i = 0; i < arms; i++) {
    const a = (tau * i) / arms
    const p0: Vec3 = [22 * cos(a), 42, 22 * sin(a)]
    const p1: Vec3 = [42 * cos(a), 8, 42 * sin(a)]
    const p2: Vec3 = [8 * cos(a), -28, 8 * sin(a)]
    faces.push(
      ...cylinder3D(p0, p1, 3.6, 3.2, 6, { role: 'ink' }),
      ...cylinder3D(p1, p2, 2.8, 1.8, 6, { role: 'accent' }),
    )
    wires.push({ pts: [p2, [0, -34, 0]], role: 'accent', stroke: 'fine' })
  }
  return renderScene3D({ faces, wires, dots }, { yaw: 0.52, pitch: 0.3 })
}

// 16. Powered Exoskeleton Ankle Torque Exotendon
function poweredAnkleExoskeleton(springs: number): Mark[] {
  const faces: Face3D[] = [
    ...cylinder3D([0, 12, 0], [0, 62, 0], 11, 13, 12, { role: 'ink' }),
    ...cylinder3D([0, 0, -14], [0, 0, 14], 12, 12, 12, { role: 'accent' }),
    ...box3D([18, -14, 0], [52, 8, 22], { role: 'ink', topRole: 'accent' }),
  ]
  const wires: Wire3D[] = []
  for (let i = 0; i < springs; i++) {
    const z = -9 + (18 * i) / max(1, springs - 1)
    wires.push({ pts: [[-10, 52, z], [-16, 14, z], [-10, -12, z]], role: 'accent', stroke: 'fine' })
  }
  return renderScene3D({ faces, wires }, { yaw: 0.48, pitch: 0.24 })
}

// 17. Mecha Armored Shoulder Pauldron & Vernier Array
function mechaShoulderPauldron(vents: number): Mark[] {
  const arch: Array<[number, number]> = [[-44, -14], [-38, 24], [-10, 38], [26, 32], [46, 4], [38, -18], [16, -8], [-22, -8]]
  const faces: Face3D[] = [
    ...extrudedPrism3D(arch, -22, 22, { axis: 'z', role: 'ink', capRole: 'ink', taper: 0.84 }),
    ...sphere3D([0, -14, 0], 18, 18, 18, 10, 6, { role: 'accent' }),
  ]
  for (let i = 0; i < vents; i++) {
    const x = -22 + (44 * i) / max(1, vents - 1)
    faces.push(...box3D([x, 28, 0], [4, 10, 26], { role: 'accent' }))
  }
  return renderScene3D({ faces }, { yaw: 0.56, pitch: 0.34 })
}

// 18. Carbon-Fiber X-Frame Heavy-Lift Quadcopter
function carbonQuadcopterFrame(arms: number): Mark[] {
  const faces: Face3D[] = [
    ...extrudedPrism3D(Array.from({ length: 6 }, (_, i) => [18 * cos((tau * i) / 6), 18 * sin((tau * i) / 6)]), -5, 5, { axis: 'y', role: 'ink', capRole: 'accent' }),
  ]
  const wires: Wire3D[] = []
  for (let i = 0; i < arms; i++) {
    const a = (tau * i) / arms + PI / 4
    const tip: Vec3 = [56 * cos(a), 2, 56 * sin(a)]
    faces.push(
      ...cylinder3D([14 * cos(a), 0, 14 * sin(a)], tip, 3.2, 2.8, 6, { role: 'ink' }),
      ...cylinder3D([tip[0], 2, tip[2]], [tip[0], 10, tip[2]], 6, 6, 8, { role: 'accent' }),
    )
    wires.push({
      pts: Array.from({ length: 17 }, (_, j): Vec3 => [tip[0] + 20 * cos((tau * j) / 16), 11, tip[2] + 20 * sin((tau * j) / 16)]),
      role: 'accent',
      stroke: 'hairline',
    })
  }
  return renderScene3D({ faces, wires }, { yaw: 0.45, pitch: 0.52 })
}

// 19. Bipedal Inverse-Kinematics Robotic Pelvis
function bipedalPelvisActuator(links: number): Mark[] {
  const faces: Face3D[] = [
    ...box3D([0, 24, 0], [64, 16, 26], { role: 'ink', topRole: 'accent' }),
    ...cylinder3D([0, 32, 0], [0, 52, 0], 12, 14, 10, { role: 'accent' }),
  ]
  for (const sx of [-32, 32]) {
    faces.push(
      ...sphere3D([sx, 14, 0], 12, 12, 12, 10, 6, { role: 'accent' }),
      ...cylinder3D([sx, 6, 0], [sx * 0.9, -46, 0], 7, 5.5, 8, { role: 'ink' }),
    )
  }
  const wires: Wire3D[] = []
  for (let i = 0; i < links; i++) {
    const x = -22 + (44 * i) / max(1, links - 1)
    wires.push({ pts: [[x, 16, 14], [x * 1.2, -16, 12]], role: 'accent', stroke: 'hairline' })
  }
  return renderScene3D({ faces, wires }, { yaw: 0.44, pitch: 0.24 })
}

// 20. Contactless Coaxial Magnetic Gear Coupling
function coaxialMagneticGear(poles: number): Mark[] {
  const faces: Face3D[] = [
    ...cylinder3D([0, -10, 0], [0, 10, 0], 16, 16, 12, { role: 'accent' }),
  ]
  for (let i = 0; i < poles; i++) {
    const a = (tau * i) / poles
    faces.push(
      ...box3D([28 * cos(a), 0, 28 * sin(a)], [6, 18, 6], { role: i % 2 === 0 ? 'accent' : 'ink' }),
      ...box3D([48 * cos(a + 0.12), 0, 48 * sin(a + 0.12)], [7, 18, 7], { role: 'ink' }),
    )
  }
  return renderScene3D({ faces }, { yaw: 0.48, pitch: 0.54 })
}

// 21. Cable-Driven Continuum Snake Manipulator
function continuumSnakeRobot(disks: number): Mark[] {
  const curve = (t: number): Vec3 => [58 * sin(t * PI * 1.35) - 18, -56 + 114 * t, 28 * cos(t * PI * 1.6)]
  const faces: Face3D[] = [
    ...sweptTube3D(curve, (t) => 6 - 2.2 * t, 20, 8, { role: 'ink', accentEvery: 4 }),
  ]
  for (let i = 0; i < disks; i++) {
    const t = i / max(1, disks - 1)
    const p = curve(t)
    const p2 = curve(Math.min(1, t + 0.03))
    faces.push(...cylinder3D(p, p2, 11 - 3 * t, 11 - 3 * t, 10, { role: i % 2 === 0 ? 'accent' : 'ink' }))
  }
  return renderScene3D({ faces }, { yaw: 0.52, pitch: 0.26 })
}

// 22. Soft-Actuator Pneumatic Gripper Manifold
function pneumaticGripperManifold(chambers: number): Mark[] {
  const faces: Face3D[] = [
    ...cylinder3D([0, 32, 0], [0, 52, 0], 18, 16, 12, { role: 'ink', capRole: 'accent' }),
  ]
  for (let f = 0; f < 4; f++) {
    const a = (tau * f) / 4
    for (let c = 0; c < chambers; c++) {
      const t = (c + 0.5) / chambers
      const r = 16 + 26 * sin(t * PI * 0.72)
      const y = 30 - 68 * t
      faces.push(...sphere3D([r * cos(a), y, r * sin(a)], 6.2, 5.2, 6.2, 8, 5, { role: c % 2 === 0 ? 'accent' : 'ink' }))
    }
  }
  return renderScene3D({ faces }, { yaw: 0.54, pitch: 0.28 })
}

// 23. Autonomous Subterranean Hex-Drill Boring Head
function autonomousHexDrill(cutters: number): Mark[] {
  const faces: Face3D[] = [
    ...revolvedSolid3D([[0, 56], [24, 34], [44, 0], [44, -44]], 14, { role: 'ink', accentBand: (i) => i === 1 }),
  ]
  for (let i = 0; i < cutters; i++) {
    const a = (tau * i) / cutters
    const r = 14 + (i % 3) * 11
    const y = 42 - r * 0.9
    faces.push(...cylinder3D([r * cos(a), y, r * sin(a)], [(r + 6) * cos(a), y + 4, (r + 6) * sin(a)], 4.5, 4.5, 8, { role: 'accent' }))
  }
  return renderScene3D({ faces }, { yaw: 0.45, pitch: 0.42 })
}

// 24. Cryo-Cooled Autonomous 360° LIDAR Turret
function cryoLidarTurret(beams: number): Mark[] {
  const faces: Face3D[] = [
    ...cylinder3D([0, -26, 0], [0, -10, 0], 30, 30, 14, { role: 'ink' }),
    ...cylinder3D([0, -10, 0], [0, 18, 0], 24, 24, 14, { role: 'accent' }),
    ...cylinder3D([0, 18, 0], [0, 28, 0], 28, 22, 14, { role: 'ink', capRole: 'accent' }),
  ]
  const wires: Wire3D[] = []
  for (let i = 0; i < beams; i++) {
    const a = (tau * i) / beams
    wires.push({ pts: [[24 * cos(a), 4, 24 * sin(a)], [62 * cos(a), 4 + (i % 3 - 1) * 10, 62 * sin(a)]], role: 'accent', stroke: 'hairline' })
  }
  return renderScene3D({ faces, wires }, { yaw: 0.46, pitch: 0.36 })
}

// 25. Precision 5-Axis CNC Milling Spindle Head
function cncFiveAxisSpindle(flutes: number): Mark[] {
  const faces: Face3D[] = [
    ...box3D([0, 42, 0], [44, 22, 34], { role: 'ink', topRole: 'accent' }),
    ...revolvedSolid3D([[18, 31], [16, 4], [12, -8], [5, -18], [4, -46]], 14, { role: 'ink', accentBand: (i) => i === 2 }),
    ...box3D([0, -56, 0], [72, 8, 52], { role: 'ink' }),
  ]
  const wires: Wire3D[] = []
  for (let i = 0; i < flutes; i++) {
    const a0 = (tau * i) / flutes
    wires.push({
      pts: Array.from({ length: 12 }, (_, k): Vec3 => {
        const t = k / 11
        return [5 * cos(a0 + t * 2.4), -18 - 28 * t, 5 * sin(a0 + t * 2.4)]
      }),
      role: 'accent',
      stroke: 'fine',
    })
  }
  return renderScene3D({ faces, wires }, { yaw: 0.56, pitch: 0.3 })
}

export const REAL_MECHA_STUDIES: readonly Study[] = [
  mechaStudy('servo-knee-joint', 'Articulated servo knee joint', 'Electronics', ['mechanics', 'actuator'], ['robot knee', 'hydraulic joint', 'mecha actuator'], 'Shaded 3D robotic knee linkage coupling upper and lower carbon struts through a coaxial rotary servo and rear hydraulic piston.', 'Two 3D tubular limb segments pivoting around a shaded drum actuator driven by a rear piston.', ['Flexion step', 1, 3, 6], servoKneeJoint),
  mechaStudy('cycloidal-speed-reducer', 'Cycloidal speed reducer', 'Electronics', ['mechanics', 'gears'], ['cycloidal drive', 'eccentric cam', 'robotic gearbox'], 'Zero-backlash epitrochoidal cycloidal rotor meshing inside a perimeter ring of stationary hardened roller pins.', 'Extruded N-lobe cycloidal disc surrounded by N+1 cylindrical perimeter ring pins.', ['Rotor lobes', 6, 9, 12], cycloidalGearbox),
  mechaStudy('hydraulic-hexapod-leg', 'Hydraulic hexapod leg rig', 'Illustration', ['mechanics', 'kinematics'], ['hexapod leg', 'walker limb', 'hydraulic linkage'], 'Three-degree-of-freedom armored walker leg combining spherical knee joints with parallel hydraulic drive cylinders.', 'Shaded coxa housing, femur and tibia struts with N parallel hydraulic cylinders.', ['Drive pistons', 1, 2, 3], hydraulicHexapodLeg),
  mechaStudy('robotic-tendon-gripper', 'Three-finger robotic gripper', 'Electronics', ['mechanics', 'manipulation'], ['robot gripper', 'three-finger hand', 'end effector'], 'Precision three-finger articulated robotic manipulator converging symmetrically around a spherical grasped payload.', 'Three radial two-phalanx cylindrical fingers pivoting from a wrist drum around a centered sphere.', ['Grip aperture', 1, 3, 5], roboticThreeFingerGripper),
  mechaStudy('cybernetic-spine-column', 'Cybernetic titanium spine', 'Illustration', ['cybernetics', 'biomechanics'], ['bionic spine', 'vertebral implant', 'neural column'], 'Segmented titanium-alloy spinal column with dorsal spinous fins and bilateral armored neural-bus conduits.', 'S-curved column of N shaded vertebral discs flanked by twin longitudinal neural cables.', ['Vertebrae', 5, 8, 11], cyberneticSpineColumn),
  mechaStudy('cortical-probe-array', 'Cortical microelectrode array', 'Electronics', ['cybernetics', 'neuroscience'], ['Utah array', 'BCI needles', 'cortical silicon'], 'Shaded 3D silicon neural-interface die bristling with tapered microelectrode needles of graded penetration depth.', 'Silicon substrate carrying an N×N matrix of tapered conical silicon micro-needles.', ['Grid width', 3, 5, 6], corticalProbeArray),
  mechaStudy('bionic-knee-prosthetic', 'Carbon-fiber bionic prosthetic', 'Illustration', ['cybernetics', 'biomechanics'], ['prosthetic leg', 'running blade', 'bionic knee'], 'Microprocessor-controlled prosthetic knee assembly pairing a rotary damping hub with a swept carbon-fiber spring blade.', 'Socket collar, rotary knee drum, N structural struts and a Bishop-swept J-curve foot blade.', ['Support struts', 1, 2, 3], bionicKneeProsthetic),
  mechaStudy('mecha-cockpit-pod', 'Armored mecha ejection pod', 'Illustration', ['mecha', 'spacecraft'], ['cockpit pod', 'ejection capsule', 'pilot shell'], 'Faceted composite pilot survival pod with recessed armored visor plating and structural canopy ribs.', 'Extruded polygonal hull with faceted recessed visor shell and N reinforcement ribs.', ['Canopy ribs', 3, 5, 7], mechaCockpitPod),
  mechaStudy('quadruped-robot-chassis', 'Agile quadruped robot chassis', 'Illustration', ['kinematics', 'mecha'], ['robot dog', 'quadruped walker', 'legged robot'], 'Dynamic four-legged autonomous field robot with compact sensor head and knee-flexed compliant legs.', 'Shaded torso chassis with forward sensor pod and four articulated two-link legs in trot phase.', ['Gait phase', 1, 3, 5], quadrupedRobotChassis),
  mechaStudy('autonomous-auv-drone', 'Abyssal AUV torpedo drone', 'Illustration', ['marine', 'autonomous'], ['underwater drone', 'AUV torpedo', 'ocean glider'], 'Hydrodynamic autonomous underwater vehicle with laminar nose sonar dome and cruciform stern control fins.', 'Revolved teardrop pressure hull fitted with N radially arranged tapered control fins.', ['Control fins', 3, 4, 6], autonomousAuvDrone),
  mechaStudy('tracked-eod-rover', 'Tracked EOD utility rover', 'Illustration', ['autonomous', 'mechanics'], ['tracked robot', 'bomb disposal rover', 'crawler chassis'], 'Heavy dual-track autonomous crawler carrying an articulated deck manipulator arm over cleated traction treads.', 'Shaded twin-track chassis with N perimeter tread grousers and a two-link deck manipulator.', ['Tread grousers', 5, 8, 12], trackedEodRover),
  mechaStudy('optical-encoder-actuator', 'Optical rotary encoder disc', 'Electronics', ['optics', 'sensors'], ['rotary encoder', 'code wheel', 'servo feedback'], 'Precision glass optical code wheel with radial grating slots passing through a fork optoelectronic readhead.', 'Shaded rotary hub, code disc with N radial optical slits and a perimeter U-channel readhead.', ['Grating slots', 12, 20, 28], opticalEncoderActuator),
  mechaStudy('gimbaled-sensor-ball', 'Gimbaled EO/IR sensor ball', 'Electronics', ['optics', 'sensors'], ['FLIR turret', 'sensor gimbal', 'optical ball'], 'Two-axis gyro-stabilized airborne electro-optical turret housing clustered multi-spectral telephoto apertures.', 'Yoke gimbal mounting a geodesic sensor sphere fitted with N protruding optical objective barrels.', ['Optical lenses', 2, 3, 5], gimbaledSensorBall),
  mechaStudy('piezo-inchworm-walker', 'Piezo inchworm nano-walker', 'Electronics', ['mechanics', 'actuator'], ['piezo actuator', 'inchworm motor', 'nanopositioner'], 'Sub-nanometer linear piezoelectric motor clamping and stepping along a precision guide rail via stacked ceramic wafers.', 'Linear guide rail carrying twin clamp blocks bridged by N layered piezoelectric expansion wafers.', ['Piezo wafers', 4, 7, 10], piezoInchwormWalker),
  mechaStudy('surgical-laparoscope-arm', 'Microsurgical laparoscope rig', 'Electronics', ['cybernetics', 'mechanics'], ['surgical robot', 'laparoscope', 'teleoperation arm'], 'Multi-arm robotic surgical head converging concentric articulated instrument booms onto a single remote center of motion.', 'Overhead drum supporting N articulated two-stage booms converging on a focal operating point.', ['Instrument arms', 3, 4, 6], surgicalLaparoscopeArm),
  mechaStudy('powered-ankle-exoskeleton', 'Powered ankle exotendon', 'Illustration', ['cybernetics', 'biomechanics'], ['exoskeleton boot', 'ankle actuator', 'wearable robotics'], 'Wearable carbon-fiber ankle exoskeleton routing active tensioned tendons around a rotary malleolus torque hub.', 'Shaded tibial cuff, ankle drum, footplate and N posterior tensioned assist cables.', ['Assist cables', 2, 3, 5], poweredAnkleExoskeleton),
  mechaStudy('mecha-shoulder-pauldron', 'Mecha armored pauldron', 'Illustration', ['mecha', 'armor'], ['shoulder armor', 'mecha pauldron', 'vernier armor'], 'Layered beveled composite shoulder armor housing a spherical ball-joint mount and dorsal thruster louvers.', 'Extruded curved armor shell over a spherical joint core with N top exhaust louver blocks.', ['Exhaust louvers', 3, 5, 7], mechaShoulderPauldron),
  mechaStudy('carbon-quadcopter-frame', 'Carbon-fiber multirotor frame', 'Illustration', ['aircraft', 'autonomous'], ['quadcopter', 'hexacopter', 'drone frame'], 'Ultralight monocoque hexagonal electronics hub radiating tubular carbon booms and brushed rotor disc sweeps.', 'Hexagonal center deck with N tubular arms, motor bells and swept rotor tip circles.', ['Rotor arms', 4, 6, 8], carbonQuadcopterFrame),
  mechaStudy('bipedal-pelvis-actuator', 'Bipedal IK robotic pelvis', 'Illustration', ['mecha', 'kinematics'], ['humanoid pelvis', 'biped hips', 'robotic hip'], 'Dual-spherical-joint humanoid hip block transmitting axial spine loads into independent femoral drive shafts.', 'Shaded pelvic chassis with axial waist column, spherical hip joints and N stabilizing linkage rods.', ['Stabilizer links', 2, 4, 6], bipedalPelvisActuator),
  mechaStudy('coaxial-magnetic-gear', 'Coaxial magnetic gear coupling', 'Electronics', ['electromagnetism', 'gears'], ['magnetic gear', 'contactless torque', 'flux modulator'], 'Frictionless concentric permanent-magnet torque coupler transmitting power across an air gap without mechanical teeth.', 'Inner shaft encircled by N inner and outer alternating pole blocks in coaxial alignment.', ['Magnetic poles', 6, 10, 14], coaxialMagneticGear),
  mechaStudy('continuum-snake-robot', 'Continuum snake manipulator', 'Illustration', ['mechanics', 'kinematics'], ['continuum robot', 'elephant trunk arm', 'tendon snake'], 'Hyper-redundant flexible robotic trunk curving continuously in 3D via distributed tendon spacer discs.', 'Bishop-swept 3D space curve encircled by N coaxial cable-routing spacer discs.', ['Spacer discs', 6, 10, 14], continuumSnakeRobot),
  mechaStudy('pneumatic-gripper-manifold', 'Soft pneumatic gripper claw', 'Illustration', ['mechanics', 'manipulation'], ['soft gripper', 'pneumatic claw', 'elastomer fingers'], 'Four-finger compliant pneumatic bellows gripper curving inward under positive air pressure from a wrist manifold.', 'Cylindrical wrist manifold feeding four curved rows of N inflated elastomeric bellows chambers.', ['Bellows chambers', 3, 5, 7], pneumaticGripperManifold),
  mechaStudy('autonomous-hex-drill', 'Subterranean hex-drill head', 'Illustration', ['mechanics', 'geology'], ['tunnel borer', 'planetary drill', 'boring head'], 'Conical planetary tunnel-boring cutterhead studded with tungsten-carbide roller-cone bit clusters.', 'Revolved conical boring crown armed with N protruding spiral-arranged roller cutter cylinders.', ['Roller cutters', 6, 12, 18], autonomousHexDrill),
  mechaStudy('cryo-lidar-turret', '360° solid-state LIDAR turret', 'Electronics', ['optics', 'sensors'], ['LIDAR puck', 'laser scanner', 'autonomous sensor'], 'Compact cylindrical multi-channel laser rangefinder projecting layered 360-degree scanning fans from an optical window.', 'Three-tier cylindrical sensor puck emitting N radial multi-elevation laser scan rays.', ['Laser channels', 8, 16, 24], cryoLidarTurret),
  mechaStudy('cnc-five-axis-spindle', '5-axis CNC milling spindle', 'Electronics', ['mechanics', 'manufacturing'], ['CNC spindle', 'end mill', 'machining head'], 'High-speed vertical milling head with tapered collet chuck and helically fluted carbide end mill hovering above a fixture plate.', 'Spindle block, revolved collet taper, worktable and N helical cutting-flute curves.', ['Cutter flutes', 2, 4, 6], cncFiveAxisSpindle),
]
