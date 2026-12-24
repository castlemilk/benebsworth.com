import type { Mark, Point, Study } from './definition'
import { clampPoint, cubicSpline, dotMark, polyFill, strokeLine, type Vec3 } from './engraving'
import { geodesicSphere3D, marchingSquaresContours, renderScene3D, type Face3D, type Wire3D } from './realism'

const { PI, cos, sin, exp, hypot, atan2, abs, max } = Math
const tau = 2 * PI

function realHudStudy(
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
    tags: ['scifi', 'futuristic', 'hud', 'telemetry', 'realistic', ...tags],
    aliases,
    parameters: [{ key: 'detail', label, min: minV, max: maxV, step: 1, initial }],
    model: ({ detail }) => ({ marks: draw(detail) }),
  }
}

// 1. 3D Holographic Planetary Orbital Inclination Shells
function holoPlanetaryOrbits(orbits: number): Mark[] {
  const faces: Face3D[] = [
    ...geodesicSphere3D([0, 0, 0], 26, 1, { role: 'ink' }),
  ]
  const wires: Wire3D[] = []
  for (let i = 0; i < orbits; i++) {
    const R = 38 + i * 9
    const inc = 0.25 + (i * 0.42)
    const lan = i * 0.9
    const pts = Array.from({ length: 33 }, (_, k): Vec3 => {
      const a = (tau * k) / 32
      const x0 = R * cos(a)
      const z0 = R * sin(a)
      const y1 = z0 * sin(inc)
      const z1 = z0 * cos(inc)
      return [x0 * cos(lan) - z1 * sin(lan), y1, x0 * sin(lan) + z1 * cos(lan)]
    })
    wires.push({ pts, role: i === 0 || i === orbits - 1 ? 'accent' : 'ink', stroke: i === 0 ? 'fine' : 'hairline', closed: true })
  }
  return renderScene3D({ faces, wires }, { yaw: 0.48, pitch: 0.36 })
}

// 2. Dyson-Swarm Orbital Power Relay Mesh
function dysonSwarmRelay(relays: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  marks.push(
    { kind: 'circle', center: [cx, cy], radius: 20, role: 'accent', paint: 'fill', tone: 'shade' },
    { kind: 'circle', center: [cx, cy], radius: 20, role: 'accent' },
  )
  const pts: Point[] = []
  for (let i = 0; i < relays; i++) {
    const a = (tau * i) / relays
    const r = 56 + (i % 3) * 16
    pts.push([cx + r * cos(a), cy + r * sin(a)])
  }
  for (let i = 0; i < pts.length; i++) {
    const next = pts[(i + 1) % pts.length]
    const skip = pts[(i + 3) % pts.length]
    marks.push(
      strokeLine([pts[i], next], 'ink', { stroke: 'hairline' }),
      strokeLine([pts[i], skip], 'accent', { stroke: 'hairline', dash: 'dotted' }),
      dotMark(pts[i], 3.2, i % 2 === 0 ? 'accent' : 'ink', 'deep'),
    )
  }
  return marks
}

// 3. Starship Thermal-Radiator Heat-Rejection Load Map
function radiatorLoadSchematic(panels: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  marks.push(strokeLine([[cx, 24], [cx, 216]], 'ink', { emphasis: true }))
  const dy = 168 / panels
  for (let i = 0; i < panels; i++) {
    const y = 36 + i * dy
    const hot = i < 2
    for (const s of [-1, 1] as const) {
      const w = 112 - i * 8
      const rect: Point[] = [[cx + s * 10, y + 2], [cx + s * (10 + w), y + 2], [cx + s * (10 + w), y + dy - 4], [cx + s * 10, y + dy - 4]]
      marks.push(polyFill(rect, hot ? 'accent' : 'ink', hot ? 'shade' : 'wash'), strokeLine(rect, hot ? 'accent' : 'ink', { closed: true, stroke: 'hairline' }))
    }
  }
  return marks
}

// 4. Alcubierre Warp-Bubble Metric Expansion/Contraction Slices
function alcubierreMetricSlices(levels: number): Mark[] {
  const field = (x: number, y: number) => {
    const r = hypot(x, y)
    const f = 0.5 * (1 - Math.tanh(4.5 * (r - 0.42)))
    // York time theta ~ x * df/dr
    return x * (1 - f) * f * 8
  }
  const lvls: number[] = []
  for (let i = 1; i <= levels; i++) {
    const v = (0.85 * i) / levels
    lvls.push(v, -v)
  }
  return [
    ...marchingSquaresContours(field, lvls, { cols: 48, rows: 36, accentIndices: [0, 1, 2], dashIndices: lvls.map((v, i) => (v < 0 ? i : -1)).filter((i) => i >= 0) }),
    { kind: 'circle', center: [160, 120], radius: 14, role: 'accent', paint: 'fill', tone: 'wash' },
    dotMark([160, 120], 4, 'accent', 'deep'),
  ]
}

// 5. Orbital Hohmann & Lambert Rendezvous Transfer Arcs
function lambertTransferArcs(burns: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  marks.push(
    dotMark([cx, cy], 10, 'ink', 'shade'),
    { kind: 'circle', center: [cx, cy], radius: 42, role: 'ink', stroke: 'fine' },
    { kind: 'circle', center: [cx, cy], radius: 92, role: 'ink', stroke: 'fine' },
  )
  for (let i = 0; i < burns; i++) {
    const ang0 = PI + i * 0.22
    const pts = Array.from({ length: 32 }, (_, k): Point => {
      const t = k / 31
      const a = ang0 + t * PI
      const r = 42 + 50 * (0.5 - 0.5 * cos(t * PI))
      return clampPoint([cx + r * cos(a), cy + r * sin(a)])
    })
    marks.push(
      strokeLine(pts, i === 0 ? 'accent' : 'ink', { stroke: i === 0 ? 'fine' : 'hairline', dash: i === 0 ? undefined : 'dashed' }),
      dotMark(pts[0], 3, 'accent', 'deep'),
      dotMark(pts[pts.length - 1], 3, 'accent', 'deep'),
    )
  }
  return marks
}

// 6. Phased-Array Synthetic Aperture Radar (SAR) Beam Pattern
function phasedArraySarBeam(elements: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 196
  // Linear phased-array aperture along bottom
  for (let i = 0; i < elements; i++) {
    const x = 68 + (184 * i) / max(1, elements - 1)
    marks.push(dotMark([x, cy], 3, 'accent', 'deep'))
  }
  // Exact sin(Nψ/2)/(N sin(ψ/2)) array factor polar radiation pattern
  const pts = Array.from({ length: 96 }, (_, i): Point => {
    const theta = -PI * 0.48 + (PI * 0.96 * i) / 95
    const psi = PI * sin(theta) * 0.95
    const af = abs(sin(psi * 0.5)) < 1e-4 ? 1 : abs(sin((elements * psi) * 0.5) / (elements * sin(psi * 0.5)))
    const r = 166 * af
    return clampPoint([cx + r * sin(theta), cy - r * cos(theta)])
  })
  marks.push(
    polyFill([[cx, cy], ...pts], 'accent', 'wash'),
    strokeLine([[cx, cy], ...pts], 'accent', { closed: true, stroke: 'fine' }),
    strokeLine([[48, cy], [272, cy]], 'ink', { stroke: 'fine' }),
  )
  return marks
}

// 7. Deep-Space Millisecond Pulsar Navigation Triad
function pulsarNavTriad(pulses: number): Mark[] {
  const marks: Mark[] = []
  const craft: Point = [160, 120]
  const pulsars: Point[] = [[48, 42], [274, 62], [116, 206]]
  for (const p of pulsars) {
    marks.push(
      dotMark(p, 5, 'accent', 'deep'),
      strokeLine([p, craft], 'ink', { stroke: 'hairline', dash: 'dotted' }),
    )
    const dx = craft[0] - p[0]
    const dy = craft[1] - p[1]
    const len = hypot(dx, dy)
    const ang = atan2(dy, dx)
    for (let k = 1; k <= pulses; k++) {
      const dist = (len * k) / (pulses + 0.5)
      const cx = p[0] + dist * cos(ang)
      const cy = p[1] + dist * sin(ang)
      const nx = -sin(ang) * 14
      const ny = cos(ang) * 14
      marks.push(strokeLine([clampPoint([cx - nx, cy - ny]), clampPoint([cx + nx, cy + ny])], k === pulses ? 'accent' : 'ink', { stroke: 'fine' }))
    }
  }
  marks.push({ kind: 'circle', center: craft, radius: 10, role: 'accent', paint: 'fill', tone: 'wash' }, dotMark(craft, 4, 'accent', 'deep'))
  return marks
}

// 8. Exoplanet Atmospheric Transmission Absorption Spectrum
function exoplanetSpectrum(bands: number): Mark[] {
  const marks: Mark[] = []
  marks.push(strokeLine([[24, 198], [296, 198]], 'ink', { stroke: 'fine' }), strokeLine([[24, 34], [24, 198]], 'ink', { stroke: 'fine' }))
  const peaks = Array.from({ length: bands }, (_, i) => 0.14 + (0.74 * i) / max(1, bands - 1))
  const pts = Array.from({ length: 110 }, (_, i): Point => {
    const t = i / 109
    let dip = 0
    for (let b = 0; b < peaks.length; b++) {
      const w = 0.025 + (b % 3) * 0.012
      const h = 44 + (b % 4) * 24
      dip += h * exp(-(((t - peaks[b]) / w) ** 2))
    }
    return clampPoint([24 + 272 * t, 64 + dip + 6 * sin(t * 60)])
  })
  marks.push(polyFill([[24, 198], ...pts, [296, 198]], 'accent', 'mist'), strokeLine(pts, 'accent', { stroke: 'fine' }))
  return marks
}

// 9. Multi-Spectral Terrain Lidar Elevation Swath
function lidarElevationSwath(lines: number): Mark[] {
  const marks: Mark[] = []
  for (let r = 0; r < lines; r++) {
    const tR = r / max(1, lines - 1)
    const y0 = 42 + 158 * tR
    const pts = Array.from({ length: 48 }, (_, c): Point => {
      const tC = c / 47
      const x = 24 + 272 * tC
      const peak = 42 * exp(-(((tC - 0.38) ** 2 + (tR - 0.45) ** 2) / 0.05)) + 30 * exp(-(((tC - 0.72) ** 2 + (tR - 0.62) ** 2) / 0.04))
      return clampPoint([x, y0 - peak])
    })
    marks.push(strokeLine(pts, r % 3 === 0 ? 'accent' : 'ink', { stroke: r % 3 === 0 ? 'fine' : 'hairline' }))
  }
  return marks
}

// 10. Autonomous Drone Swarm Consensus Formation Vectors
function swarmConsensusVectors(drones: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  const pts: Point[] = Array.from({ length: drones }, (_, i) => {
    const a = (tau * i) / drones + 0.3
    const r = 46 + (i % 3) * 22
    return [cx + r * cos(a), cy + r * 0.85 * sin(a)]
  })
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i]
    const n = pts[(i + 1) % pts.length]
    marks.push(
      strokeLine([p, n], 'ink', { stroke: 'hairline', dash: 'dotted' }),
      // Velocity consensus vector pointing uniformly north-east
      strokeLine([p, [p[0] + 18, p[1] - 12]], 'accent', { stroke: 'fine' }),
      dotMark(p, 3.6, 'accent', 'deep'),
    )
  }
  return marks
}

// 11. Orbital Debris Kessler-Cascade Altitude Shells
function kesslerDebrisShells(shells: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  marks.push({ kind: 'circle', center: [cx, cy], radius: 26, role: 'ink', paint: 'fill', tone: 'shade' }, { kind: 'circle', center: [cx, cy], radius: 26, role: 'ink' })
  for (let s = 1; s <= shells; s++) {
    const r = 34 + (62 * s) / shells
    marks.push({ kind: 'circle', center: [cx, cy], radius: r, role: s === 2 ? 'accent' : 'guide', stroke: 'hairline', dash: 'dotted' })
    const count = 8 + s * 5
    for (let k = 0; k < count; k++) {
      const a = (tau * k) / count + s * 0.6 + sin(k * 2.1) * 0.15
      marks.push(dotMark([cx + r * cos(a), cy + r * sin(a)], s === 2 ? 2.1 : 1.4, s === 2 ? 'accent' : 'ink', 'deep'))
    }
  }
  return marks
}

// 12. Space-Weather Coronal Mass Ejection (CME) Bow Shock
function cmeShockArrival(fronts: number): Mark[] {
  const marks: Mark[] = []
  // Sun at left -> expanding CME shock fronts -> planetary magnetosphere at right
  marks.push({ kind: 'circle', center: [36, 120], radius: 18, role: 'accent', paint: 'fill', tone: 'shade' }, { kind: 'circle', center: [36, 120], radius: 18, role: 'accent' })
  marks.push(dotMark([266, 120], 6, 'ink', 'deep'))
  for (let i = 1; i <= fronts; i++) {
    const r = 34 + (196 * i) / fronts
    const arc = Array.from({ length: 24 }, (_, k): Point => {
      const a = -0.68 + (1.36 * k) / 23
      return clampPoint([36 + r * cos(a), 120 + r * sin(a)])
    })
    marks.push(strokeLine(arc, i === fronts ? 'accent' : 'ink', { stroke: i === fronts ? 'fine' : 'hairline', dash: i < fronts ? 'dashed' : undefined }))
  }
  return marks
}

// 13. Cryogenic Propellant Triple-Point Phase Diagram
function cryogenicPhaseDiagram(isobars: number): Mark[] {
  const marks: Mark[] = []
  marks.push(strokeLine([[34, 28], [34, 206], [292, 206]], 'ink', { stroke: 'fine' }))
  const tp: Point = [126, 148]
  const cp: Point = [232, 66]
  marks.push(
    cubicSpline([[34, 198], [84, 174], tp], 'ink', { emphasis: true }),
    cubicSpline([tp, [120, 92], [116, 30]], 'ink', { emphasis: true }),
    cubicSpline([tp, [184, 114], cp], 'accent', { emphasis: true }),
    dotMark(tp, 4.5, 'accent', 'deep'),
    dotMark(cp, 4.5, 'accent', 'deep'),
  )
  for (let i = 1; i <= isobars; i++) {
    const y = 42 + (148 * i) / (isobars + 1)
    marks.push(strokeLine([[34, y], [286, y]], 'guide', { stroke: 'hairline', dash: 'dotted' }))
  }
  return marks
}

// 14. Fusion Lawson Triple-Product Ignition Contour Map
function lawsonIgnitionMap(levels: number): Mark[] {
  const field = (x: number, y: number) => {
    const tPeak = (x - 0.08) ** 2 * 2.2
    const val = y - (tPeak - 0.35)
    return val
  }
  const lvls = Array.from({ length: levels }, (_, i) => -0.45 + (1.15 * i) / max(1, levels - 1))
  const marks = marchingSquaresContours(field, lvls, { cols: 44, rows: 32, x0: 36, y0: 26, w: 254, h: 176, accentIndices: [levels - 1, levels - 2] })
  marks.push(strokeLine([[36, 26], [36, 202], [290, 202]], 'ink', { stroke: 'fine' }), dotMark([174, 58], 4.5, 'accent', 'deep'))
  return marks
}

// 15. Quantum Error-Correction Surface-Code Threshold Plot
function qecThresholdPlot(distances: number): Mark[] {
  const marks: Mark[] = []
  marks.push(strokeLine([[34, 28], [34, 204], [290, 204]], 'ink', { stroke: 'fine' }))
  const tx = 166
  const ty = 112
  marks.push(strokeLine([[tx, 28], [tx, 204]], 'accent', { stroke: 'hairline', dash: 'dashed' }))
  for (let d = 0; d < distances; d++) {
    const slope = 0.8 + d * 0.45
    const pts = Array.from({ length: 32 }, (_, i): Point => {
      const t = i / 31
      const x = 42 + 240 * t
      const u = (x - tx) / 120
      const y = ty - 68 * Math.tanh(u * slope)
      return clampPoint([x, y])
    })
    marks.push(strokeLine(pts, d === distances - 1 ? 'accent' : 'ink', { stroke: d === distances - 1 ? 'fine' : 'hairline' }))
  }
  marks.push(dotMark([tx, ty], 4.5, 'accent', 'deep'))
  return marks
}

// 16. Relativistic Minkowski Spacetime Light-Cone Causality
function minkowskiLightCone(hyperbolas: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  // Future & past light cones
  marks.push(
    polyFill([[cx, cy], [66, 26], [254, 26]], 'accent', 'mist'),
    polyFill([[cx, cy], [66, 214], [254, 214]], 'ink', 'mist'),
    strokeLine([[66, 26], [254, 214]], 'accent', { emphasis: true }),
    strokeLine([[254, 26], [66, 214]], 'accent', { emphasis: true }),
    strokeLine([[28, cy], [292, cy]], 'guide', { stroke: 'hairline' }),
    strokeLine([[cx, 18], [cx, 222]], 'guide', { stroke: 'hairline' }),
    dotMark([cx, cy], 4, 'accent', 'deep'),
  )
  for (let k = 1; k <= hyperbolas; k++) {
    const s = k * 20
    const top = Array.from({ length: 28 }, (_, i): Point => {
      const u = -1.35 + (2.7 * i) / 27
      return clampPoint([cx + s * Math.sinh(u), cy - s * Math.cosh(u)])
    })
    const bot = top.map(([x, y]): Point => [x, 240 - y])
    marks.push(strokeLine(top, 'ink', { stroke: 'hairline' }), strokeLine(bot, 'ink', { stroke: 'hairline' }))
  }
  return marks
}

// 17. Carter–Penrose Conformal Spacetime Causal Diamond
function carterPenroseDiagram(geodesics: number): Mark[] {
  const marks: Mark[] = []
  const diamond: Point[] = [[160, 22], [268, 120], [160, 218], [52, 120]]
  marks.push(polyFill(diamond, 'ink', 'mist'), strokeLine(diamond, 'ink', { closed: true, emphasis: true }))
  for (let i = 1; i <= geodesics; i++) {
    const t = i / (geodesics + 1)
    const u = -1 + 2 * t
    // Timelike vertical-curved worldlines & spacelike horizontal-curved Cauchy slices
    const timeCurve = Array.from({ length: 24 }, (_, k): Point => {
      const s = -1 + (2 * k) / 23
      return [160 + u * 96 * (1 - abs(s) * 0.72), 120 + s * 90 * (1 - abs(u) * 0.25)]
    })
    const spaceCurve = Array.from({ length: 24 }, (_, k): Point => {
      const s = -1 + (2 * k) / 23
      return [160 + s * 98 * (1 - abs(u) * 0.65), 120 + u * 88 * (1 - abs(s) * 0.3)]
    })
    marks.push(
      cubicSpline(timeCurve, i === Math.ceil(geodesics / 2) ? 'accent' : 'ink', { stroke: 'hairline' }),
      cubicSpline(spaceCurve, 'ink', { stroke: 'hairline', dash: 'dotted' }),
    )
  }
  return marks
}

// 18. Tidal Spaghettification Geodesic Deviation Stream
function tidalGeodesicStream(particles: number): Mark[] {
  const marks: Mark[] = []
  // Singularity well at left pulling circular ring of test particles into elongated needle ellipses
  marks.push({ kind: 'circle', center: [44, 120], radius: 18, role: 'ink', paint: 'fill', tone: 'deep' }, { kind: 'circle', center: [44, 120], radius: 24, role: 'accent', stroke: 'fine', dash: 'dashed' })
  for (let k = 0; k < particles; k++) {
    const t = k / max(1, particles - 1)
    const cx = 92 + 178 * t
    const rx = 28 - 14 * t
    const ry = 5 + 14 * t
    const pts = Array.from({ length: 24 }, (_, i): Point => [cx + rx * cos((tau * i) / 24), 120 + ry * sin((tau * i) / 24)])
    marks.push(polyFill(pts, k === 0 ? 'accent' : 'ink', 'wash'), strokeLine(pts, k === 0 ? 'accent' : 'ink', { closed: true, stroke: 'fine' }))
  }
  return marks
}

// 19. Pulsar Magnetosphere Light-Cylinder Open Field Lines
function pulsarLightCylinder(lines: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  marks.push(
    strokeLine([[64, 22], [64, 218]], 'accent', { stroke: 'hairline', dash: 'dashed' }),
    strokeLine([[256, 22], [256, 218]], 'accent', { stroke: 'hairline', dash: 'dashed' }),
    dotMark([cx, cy], 7, 'accent', 'deep'),
  )
  for (let i = 1; i <= lines; i++) {
    const rMax = 30 + (64 * i) / lines
    const closed = rMax < 84
    const pts = Array.from({ length: 36 }, (_, k): Point => {
      const a = (tau * k) / 35
      const r = rMax * sin(a) * sin(a)
      return clampPoint([cx + r * sin(a), cy - r * cos(a)])
    })
    marks.push(strokeLine(pts, closed ? 'ink' : 'accent', { stroke: 'hairline', dash: closed ? undefined : 'dotted' }))
  }
  return marks
}

// 20. Interplanetary Delta-V Porkchop Launch Window Contours
function porkchopDeltaVMap(levels: number): Mark[] {
  const field = (x: number, y: number) => {
    const lobe1 = ((x + 0.34) / 0.55) ** 2 + ((y - 0.16) / 0.42) ** 2
    const lobe2 = ((x - 0.36) / 0.52) ** 2 + ((y + 0.24) / 0.48) ** 2
    return Math.min(lobe1, lobe2) + 0.18 * sin(x * 3) * cos(y * 3)
  }
  const lvls = Array.from({ length: levels }, (_, i) => 0.12 + (1.05 * i) / max(1, levels - 1))
  const marks = marchingSquaresContours(field, lvls, { cols: 46, rows: 34, x0: 32, y0: 24, w: 258, h: 184, accentIndices: [0, 1] })
  marks.push(strokeLine([[32, 24], [32, 208], [290, 208]], 'ink', { stroke: 'fine' }))
  return marks
}

// 21. Starship Hull Structural Stress Isocontour Map
function hullStressHeatmap(levels: number): Mark[] {
  const field = (x: number, y: number) => {
    const notch1 = exp(-(((x + 0.28) ** 2 + (y - 0.1) ** 2) / 0.08))
    const notch2 = exp(-(((x - 0.32) ** 2 + (y + 0.15) ** 2) / 0.06))
    return notch1 + 0.85 * notch2 - 0.3 * (y * y)
  }
  const lvls = Array.from({ length: levels }, (_, i) => 0.1 + (0.78 * i) / max(1, levels - 1))
  return [
    ...marchingSquaresContours(field, lvls, { cols: 46, rows: 34, accentIndices: [levels - 1, levels - 2] }),
    strokeLine([[24, 52], [296, 78], [296, 162], [24, 188]], 'ink', { closed: true, stroke: 'fine' }),
  ]
}

// 22. Subspace Phase-Locked Loop Constellation Capture
function subspacePllCapture(loops: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  marks.push(
    strokeLine([[32, cy], [288, cy]], 'guide', { stroke: 'hairline' }),
    strokeLine([[cx, 22], [cx, 218]], 'guide', { stroke: 'hairline' }),
  )
  for (let q = 0; q < 4; q++) {
    const a0 = PI / 4 + (tau * q) / 4
    const tx = cx + 62 * cos(a0)
    const ty = cy + 62 * sin(a0)
    const spiral = Array.from({ length: 32 }, (_, i): Point => {
      const t = i / 31
      const r = 34 * (1 - t)
      const a = a0 + t * tau * (0.8 + loops * 0.22)
      return clampPoint([tx + r * cos(a), ty + r * sin(a)])
    })
    marks.push(strokeLine(spiral, q % 2 === 0 ? 'accent' : 'ink', { stroke: 'hairline' }), dotMark([tx, ty], 4, 'accent', 'deep'))
  }
  return marks
}

// 23. Cybernetic Neural-Link Cortical Impedance Topography
function corticalImpedanceTopo(levels: number): Mark[] {
  const field = (x: number, y: number) => {
    if (hypot(x, y) > 0.88) return 2
    return 0.65 * exp(-(((x + 0.25) ** 2 + (y + 0.18) ** 2) / 0.14)) - 0.55 * exp(-(((x - 0.3) ** 2 + (y - 0.22) ** 2) / 0.16))
  }
  const lvls = Array.from({ length: levels }, (_, i) => -0.45 + (1.0 * i) / max(1, levels - 1))
  return [
    { kind: 'circle', center: [160, 120], radius: 92, role: 'ink', paint: 'fill', tone: 'mist' },
    ...marchingSquaresContours(field, lvls, { cols: 46, rows: 46, x0: 66, y0: 26, w: 188, h: 188, accentIndices: [0, levels - 1] }),
    { kind: 'circle', center: [160, 120], radius: 92, role: 'ink' },
  ]
}

// 24. Exo-Suit Closed-Loop ECLSS Life-Support Flow Schematic
function eclssLifeSupportLoop(stages: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  marks.push({ kind: 'circle', center: [cx, cy], radius: 74, role: 'ink', stroke: 'fine' }, { kind: 'circle', center: [cx, cy], radius: 52, role: 'accent', stroke: 'hairline', dash: 'dashed' })
  for (let i = 0; i < stages; i++) {
    const a = (tau * i) / stages - PI / 2
    const x = cx + 74 * cos(a)
    const y = cy + 74 * sin(a)
    const box: Point[] = [[x - 14, y - 10], [x + 14, y - 10], [x + 14, y + 10], [x - 14, y + 10]]
    marks.push(polyFill(box, i % 2 === 0 ? 'accent' : 'ink', i % 2 === 0 ? 'shade' : 'wash'), strokeLine(box, 'ink', { closed: true, stroke: 'fine' }))
  }
  marks.push({ kind: 'circle', center: [cx, cy], radius: 20, role: 'accent', paint: 'fill', tone: 'wash' }, dotMark([cx, cy], 5, 'accent', 'deep'))
  return marks
}

// 25. Planetary Terraforming Radiative Energy-Balance Diagram
function terraformingRadiativeBalance(layers: number): Mark[] {
  const marks: Mark[] = []
  // Planetary surface arc along bottom + atmospheric greenhouse layers + solar inflow / IR trapped arrows
  const surf = Array.from({ length: 32 }, (_, i): Point => [24 + (272 * i) / 31, 206 - 24 * sin((PI * i) / 31)])
  marks.push(polyFill([...surf, [296, 224], [24, 224]], 'ink', 'shade'), strokeLine(surf, 'ink'))
  for (let i = 1; i <= layers; i++) {
    const y = 162 - (i * 116) / layers
    marks.push(strokeLine([[28, y], [292, y]], 'guide', { stroke: 'hairline', dash: 'dotted' }))
  }
  // Incoming solar shortwave rays & bouncing trapped IR greenhouse waves
  marks.push(
    strokeLine([[64, 24], [118, 184]], 'accent', { emphasis: true }),
    strokeLine([[108, 24], [156, 182]], 'ink', { stroke: 'fine' }),
    cubicSpline([[164, 182], [186, 114], [212, 186], [242, 74], [268, 26]], 'accent', { stroke: 'fine', dash: 'dashed' }),
  )
  return marks
}

export const REAL_HUD_STUDIES: readonly Study[] = [
  realHudStudy('holo-planetary-orbits', '3D holographic orbital shells', 'Physics', ['astrophysics', 'orbital'], ['orbital inclination', '3D orbits', 'holo globe'], 'Shaded geodesic planet surrounded by inclined 3D Keplerian orbital rings across varied longitudes of ascending node.', 'Geodesic planetary core encircled by N tilted 3D circular orbital rings.', ['Orbital rings', 3, 5, 8], holoPlanetaryOrbits),
  realHudStudy('dyson-swarm-relay', 'Dyson-swarm power relay mesh', 'Distributed systems', ['astrophysics', 'networking'], ['Dyson swarm', 'orbital laser mesh', 'power relay'], 'Ring of solar-harvesting orbital collectors beaming microwave power through a redundant multi-hop relay constellation.', 'Central star encircled by N collector satellites linked by nearest- and skip-neighbor power beams.', ['Swarm relays', 8, 12, 18], dysonSwarmRelay),
  realHudStudy('radiator-load-schematic', 'Starship thermal radiator load', 'Physics', ['spacecraft', 'thermodynamics'], ['droplet radiator', 'thermal load', 'heat rejection'], 'Bilateral starship heat-rejection wing panels graded from glowing hot reactor-root radiators to cooler outer fins.', 'Central thermal spine feeding N bilateral tapered radiator wing bays.', ['Radiator bays', 4, 6, 9], radiatorLoadSchematic),
  realHudStudy('alcubierre-metric-slices', 'Alcubierre warp metric slices', 'Physics', ['relativity', 'fields'], ['Alcubierre bubble', 'York time', 'warp expansion'], 'Marching-squares York-time expansion/contraction contours compressing spacetime ahead of a warp vessel and expanding it astern.', 'Stitched contours of signed metric expansion θ = x·f(r)(1−f(r)).', ['Metric contours', 3, 5, 7], alcubierreMetricSlices, 'math-derived'),
  realHudStudy('lambert-transfer-arcs', 'Lambert orbital transfer arcs', 'Physics', ['astrophysics', 'orbital'], ['Hohmann transfer', 'Lambert arc', 'orbital burn'], 'Coplanar minimum-energy transfer ellipses bridging an inner parking orbit to an outer planetary rendezvous ring.', 'Concentric circular orbits joined by N phase-shifted elliptical transfer trajectories.', ['Transfer burns', 2, 4, 6], lambertTransferArcs, 'math-derived'),
  realHudStudy('phased-array-sar-beam', 'Phased-array SAR beam pattern', 'Electronics', ['radar', 'waves'], ['array factor', 'beamforming', 'SAR lobe'], 'Analytical polar antenna array factor showing main-beam sharpening and sidelobe suppression as emitter elements increase.', 'Exact array factor |sin(Nψ/2)/(N sin(ψ/2))| plotted above an N-element phased aperture.', ['Array elements', 4, 8, 14], phasedArraySarBeam, 'math-derived'),
  realHudStudy('pulsar-nav-triad', 'Millisecond pulsar nav triad', 'Physics', ['astrophysics', 'navigation'], ['X-ray pulsar navigation', 'XNAV', 'deep-space GPS'], 'Autonomous deep-space navigation fixing a spacecraft’s 3D position by timing phase arrivals from three millisecond pulsars.', 'Three pulsar emitters projecting N quantized phase wavefronts converging onto a spacecraft fix.', ['Phase ticks', 3, 5, 8], pulsarNavTriad),
  realHudStudy('exoplanet-transmission-spectrum', 'Exoplanet absorption spectrum', 'Physics', ['astrophysics', 'optics'], ['transmission spectrum', 'JWST', 'biosignature dips'], 'Atmospheric transmission spectroscopy curve revealing water, methane and ozone molecular absorption troughs in starlight.', 'Continuum spectrum modulated by N Gaussian molecular absorption features.', ['Spectral bands', 4, 6, 9], exoplanetSpectrum),
  realHudStudy('lidar-elevation-swath', 'Multi-spectral lidar swath', 'Illustration', ['sensors', 'geology'], ['lidar terrain', 'point-cloud swath', 'ridge elevation'], 'Stacked airborne lidar range profiles sculpting twin topographic peaks across a forward-looking terrain swath.', 'N stacked Gaussian-modulated elevation scan lines.', ['Scan lines', 8, 12, 16], lidarElevationSwath),
  realHudStudy('swarm-consensus-vectors', 'Drone swarm consensus vectors', 'Distributed systems', ['robotics', 'autonomous'], ['flocking consensus', 'swarm formation', 'boids'], 'Decentralized autonomous drone formation aligning individual velocity headings via local neighbor consensus links.', 'N networked swarm agents displaying aligned heading arrows and neighbor link mesh.', ['Swarm agents', 6, 10, 14], swarmConsensusVectors),
  realHudStudy('kessler-debris-shells', 'Kessler debris altitude shells', 'Physics', ['astrophysics', 'orbital'], ['Kessler syndrome', 'orbital debris', 'LEO shell'], 'Concentric low-Earth-orbit altitude bands highlighting the densely populated collisional debris shell.', 'Planetary disc ringed by N orbital shells populated with debris particle rings.', ['Altitude shells', 3, 5, 7], kesslerDebrisShells),
  realHudStudy('cme-shock-arrival', 'Solar CME shock arrival map', 'Physics', ['astrophysics', 'plasma'], ['coronal mass ejection', 'space weather', 'interplanetary shock'], 'Expanding coronal mass ejection shockwave fronts propagating across interplanetary space toward a planetary magnetosphere.', 'Solar disc launching N expanding parabolic interplanetary shockwave arcs.', ['Shock fronts', 4, 6, 9], cmeShockArrival),
  realHudStudy('cryogenic-phase-diagram', 'Cryogenic triple-point chart', 'Physics', ['thermodynamics', 'cryogenics'], ['phase diagram', 'triple point', 'supercritical fluid'], 'Pressure–temperature thermodynamic phase map marking solid, liquid, vapor boundaries, triple point and critical point.', 'Three-branch Clausius–Clapeyron phase boundary curves overlaid on N isobar reference lines.', ['Isobar lines', 3, 5, 7], cryogenicPhaseDiagram),
  realHudStudy('lawson-ignition-map', 'Fusion Lawson ignition map', 'Physics', ['fusion', 'thermodynamics'], ['Lawson criterion', 'triple product', 'fusion ignition'], 'Temperature-versus-triple-product ignition contour plot locating the optimal deuterium–tritium burning plasma minimum.', 'Marching-squares contours of the Lawson ignition boundary over plasma temperature.', ['Gain contours', 4, 6, 8], lawsonIgnitionMap, 'math-derived'),
  realHudStudy('qec-threshold-plot', 'QEC surface-code threshold', 'Physics', ['quantum', 'algorithms'], ['fault-tolerant threshold', 'logical error rate', 'code distance'], 'Logical-versus-physical qubit error curves crossing sharply at the fault-tolerant error-correction threshold.', 'N code-distance sigmoid curves intersecting at a single vertical threshold error rate.', ['Code distances', 3, 5, 7], qecThresholdPlot, 'math-derived'),
  realHudStudy('minkowski-light-cone', 'Minkowski spacetime light cone', 'Physics', ['relativity', 'spacetime'], ['light cone', 'Minkowski diagram', 'proper time'], 'Special-relativistic spacetime causality diagram separating timelike future/past cones from spacelike elsewhere via proper-time hyperbolas.', '45° null light cones framing N invariant proper-time hyperbolas t² − x² = τ².', ['Proper-time curves', 2, 4, 6], minkowskiLightCone, 'math-derived'),
  realHudStudy('carter-penrose-diagram', 'Carter–Penrose conformal diamond', 'Physics', ['relativity', 'spacetime'], ['Penrose diagram', 'conformal infinity', 'causal diamond'], 'Conformally compactified Minkowski spacetime bringing past and future null infinities onto a finite 45-degree diamond.', 'Causal diamond filled with N curved timelike worldlines and dotted spacelike Cauchy slices.', ['Coordinate curves', 4, 6, 8], carterPenroseDiagram, 'math-derived'),
  realHudStudy('tidal-geodesic-stream', 'Tidal spaghettification stream', 'Physics', ['relativity', 'astrophysics'], ['tidal stretching', 'geodesic deviation', 'spaghettification'], 'Sequence of infalling circular test-particle clouds stretching radially and squeezing transversely near a black-hole horizon.', 'N progressively eccentric tidal-strain ellipses converging onto a central horizon well.', ['Infall snapshots', 4, 6, 8], tidalGeodesicStream),
  realHudStudy('pulsar-light-cylinder', 'Pulsar light-cylinder field map', 'Physics', ['astrophysics', 'electromagnetism'], ['light cylinder', 'pulsar magnetosphere', 'open field lines'], 'Corotating dipole magnetic field loops closing inside the relativistic light cylinder while outer lines tear open to infinity.', 'Dipolar r = R sin²θ loops bounded laterally by vertical dashed light-cylinder walls.', ['Dipole shells', 4, 7, 10], pulsarLightCylinder, 'math-derived'),
  realHudStudy('porkchop-deltav-map', 'Interplanetary delta-V porkchop', 'Physics', ['astrophysics', 'orbital'], ['porkchop plot', 'launch window', 'delta-V contours'], 'Departure-versus-arrival launch-window contour map exposing the dual Type-I and Type-II minimum delta-V interplanetary valleys.', 'Marching-squares bimodal orbital transfer energy contours across launch and arrival dates.', ['Delta-V contours', 5, 7, 10], porkchopDeltaVMap, 'math-derived'),
  realHudStudy('hull-stress-heatmap', 'Hull structural stress contours', 'Physics', ['spacecraft', 'mechanics'], ['von Mises stress', 'finite element', 'hull load'], 'Marching-squares von Mises structural stress concentrations blooming around twin load-bearing bulkhead notches.', 'Stitched stress-intensity iso-contours bounded inside a tapered structural hull plate.', ['Stress levels', 4, 6, 8], hullStressHeatmap, 'math-derived'),
  realHudStudy('subspace-pll-capture', 'Phase-locked constellation lock', 'Electronics', ['signal-processing', 'phase-lock'], ['PLL capture', 'carrier recovery', 'QPSK spiral'], 'Quadrature carrier-recovery trajectories spiraling inward from frequency offset onto four phase-locked QPSK symbol states.', 'Four symmetric logarithmic phase-capture spirals converging onto quadrant constellation locks.', ['Capture turns', 2, 4, 6], subspacePllCapture, 'math-derived'),
  realHudStudy('cortical-impedance-topo', 'Cortical impedance topography', 'Electronics', ['cybernetics', 'neuroscience'], ['EEG topomap', 'cortical map', 'neural telemetry'], 'Spherical scalp-projected neural potential topography showing dipolar cortical activation peaks extracted via marching squares.', 'Stitched dipolar potential contours clipped inside a circular cranial projection.', ['Potential levels', 5, 7, 9], corticalImpedanceTopo, 'math-derived'),
  realHudStudy('eclss-life-support-loop', 'Closed-loop ECLSS schematic', 'Illustration', ['spacecraft', 'ecology'], ['life support', 'Sabatier loop', 'closed ecology'], 'Closed-loop spacecraft environmental control ring recycling CO₂, water and oxygen across N modular bioreactor stations.', 'Dual concentric circulation rings interconnecting N modular scrubbing and regeneration stations.', ['ECLSS modules', 4, 6, 8], eclssLifeSupportLoop),
  realHudStudy('terraforming-radiative-balance', 'Terraforming radiative balance', 'Physics', ['planetary', 'thermodynamics'], ['greenhouse balance', 'radiative forcing', 'terraforming'], 'Planetary radiative budget schematic tracking incoming solar shortwave flux against multi-layer atmospheric infrared trapping.', 'Curved planetary surface beneath N atmospheric strata with incident solar and reflected IR rays.', ['Atmospheric strata', 3, 5, 7], terraformingRadiativeBalance),
]
