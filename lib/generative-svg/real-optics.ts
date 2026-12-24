import type { Mark, Point, Study } from './definition'
import { clampPoint, dotMark, polyFill, strokeLine } from './engraving'
import { hatchPolygon2D, marchingSquaresContours } from './realism'

const { PI, cos, sin, exp, sqrt, hypot, atan2, abs, max } = Math
const tau = 2 * PI

function opticsStudy(
  id: string,
  title: string,
  category: Study['category'],
  tags: string[],
  aliases: string[],
  description: string,
  basis: string,
  [label, minV, initial, maxV]: [string, number, number, number],
  draw: (n: number) => Mark[],
  provenance: Study['provenance'] = 'math-derived',
): Study {
  return {
    id,
    title,
    category,
    provenance,
    description,
    basis,
    tags: ['scifi', 'futuristic', 'wave-physics', 'realistic', ...tags],
    aliases,
    parameters: [{ key: 'detail', label, min: minV, max: maxV, step: 1, initial }],
    model: ({ detail }) => ({ marks: draw(detail) }),
  }
}

// 1. Hydrogen 3dz² Quantum Orbital Probability Contours
function hydrogen3dz2(levels: number): Mark[] {
  const field = (x: number, y: number) => {
    const r = hypot(x * 1.25, y * 1.25) + 1e-4
    const ct = y * 1.25 / r
    const psi = r * r * exp(-r * 2.15) * (3 * ct * ct - 1)
    return psi
  }
  const lvls: number[] = []
  for (let i = 1; i <= levels; i++) {
    const v = 0.015 + (0.14 * i) / levels
    lvls.push(v, -v * 0.55)
  }
  return [
    ...marchingSquaresContours(field, lvls, { cols: 46, rows: 36, accentIndices: [0, 1, 2, 3], dashIndices: lvls.map((v, i) => (v < 0 ? i : -1)).filter((i) => i >= 0) }),
    dotMark([160, 120], 3, 'accent', 'deep'),
  ]
}

// 2. Hydrogen 4fxyz Octupolar Nodal Orbital Lobes
function hydrogen4fxyz(levels: number): Mark[] {
  const field = (x: number, y: number) => {
    const r = hypot(x * 1.3, y * 1.3) + 1e-4
    const a = atan2(y, x)
    return r * r * exp(-r * 2.2) * sin(3 * a)
  }
  const lvls: number[] = []
  for (let i = 1; i <= levels; i++) {
    const v = 0.014 + (0.095 * i) / levels
    lvls.push(v, -v)
  }
  return [
    ...marchingSquaresContours(field, lvls, { cols: 46, rows: 36, accentIndices: [0, 2, 4], dashIndices: lvls.map((v, i) => (v < 0 ? i : -1)).filter((i) => i >= 0) }),
    dotMark([160, 120], 2.8, 'accent', 'deep'),
  ]
}

// 3. Acoustic Quadrupole Far-Field Pressure Radiation
function acousticQuadrupole(rings: number): Mark[] {
  const field = (x: number, y: number) => {
    const r = hypot(x, y) + 0.05
    const a = atan2(y, x)
    return (cos(2 * a) * cos(r * (4 + rings * 1.4))) / (0.35 + r)
  }
  return marchingSquaresContours(field, [-0.55, -0.22, 0.22, 0.55], {
    cols: 48,
    rows: 38,
    accentIndices: [2, 3],
    dashIndices: [0, 1],
  })
}

// 4. Electric Dipole Near-Field Equipotentials
function dipoleEquipotentials(levels: number): Mark[] {
  const field = (x: number, y: number) => {
    const r1 = hypot(x + 0.42, y) + 0.06
    const r2 = hypot(x - 0.42, y) + 0.06
    return 1 / r1 - 1 / r2
  }
  const lvls: number[] = [0]
  for (let i = 1; i <= levels; i++) {
    const v = (2.6 * i) / levels
    lvls.push(v, -v)
  }
  return [
    ...marchingSquaresContours(field, lvls, { cols: 48, rows: 36, accentIndices: [0, 1, 2], dashIndices: lvls.map((v, i) => (v < 0 ? i : -1)).filter((i) => i >= 0) }),
    dotMark([160 - 0.42 * 138, 120], 4.2, 'accent', 'deep'),
    dotMark([160 + 0.42 * 138, 120], 4.2, 'ink', 'deep'),
  ]
}

// 5. Fresnel Zone-Plate Optical Caustic Focus
function fresnelCausticFocus(zones: number): Mark[] {
  const marks: Mark[] = []
  const xPlate = 76
  const fx = 248
  const cy = 120
  for (let k = 1; k <= zones; k++) {
    const r = 16 * sqrt(k)
    const rPrev = 16 * sqrt(k - 1)
    if (r > 94) break
    if (k % 2 === 1) {
      marks.push(
        polyFill([[xPlate - 4, cy - r], [xPlate + 4, cy - r], [xPlate + 4, cy - rPrev], [xPlate - 4, cy - rPrev]], 'ink', 'deep'),
        polyFill([[xPlate - 4, cy + rPrev], [xPlate + 4, cy + rPrev], [xPlate + 4, cy + r], [xPlate - 4, cy + r]], 'ink', 'deep'),
      )
    } else {
      const yMid = (r + rPrev) * 0.5
      marks.push(
        strokeLine([[24, cy - yMid], [xPlate, cy - yMid], [fx, cy], [296, cy + yMid * 0.25]], k === 2 ? 'accent' : 'ink', { stroke: 'hairline' }),
        strokeLine([[24, cy + yMid], [xPlate, cy + yMid], [fx, cy], [296, cy - yMid * 0.25]], k === 2 ? 'accent' : 'ink', { stroke: 'hairline' }),
      )
    }
  }
  marks.push({ kind: 'circle', center: [fx, cy], radius: 10, role: 'accent', paint: 'fill', tone: 'wash' }, dotMark([fx, cy], 3.8, 'accent', 'deep'))
  return marks
}

// 6. Mie Electromagnetic Scattering Forward Lobe Diagram
function mieScatteringLobe(lobes: number): Mark[] {
  const marks: Mark[] = []
  const cx = 104
  const cy = 120
  const polar = (scale: number): Point[] =>
    Array.from({ length: 96 }, (_, i): Point => {
      const a = (tau * i) / 96
      const fwd = exp(-((a > PI ? tau - a : a) ** 2) / 0.14) * 142
      const side = (22 + 16 * abs(cos(a * lobes))) * (0.45 + 0.55 * cos(a * 0.5) ** 2)
      const r = (fwd + side) * scale
      return clampPoint([cx + r * cos(a), cy + r * sin(a)])
    })
  const outer = polar(1)
  const inner = polar(0.62)
  marks.push(
    polyFill(outer, 'accent', 'mist'),
    polyFill(inner, 'ink', 'wash'),
    strokeLine(outer, 'accent', { closed: true, stroke: 'fine' }),
    strokeLine(inner, 'ink', { closed: true, stroke: 'hairline' }),
    strokeLine([[20, cy], [298, cy]], 'guide', { stroke: 'hairline', dash: 'dashed' }),
    dotMark([cx, cy], 5, 'ink', 'deep'),
  )
  return marks
}

// 7. Helmholtz Resonator Cavity Standing-Wave Eigenmodes
function helmholtzEigenmodes(mode: number): Mark[] {
  const field = (x: number, y: number) => {
    const r = hypot(x + 0.12, y)
    const cavity = r < 0.72 ? cos(r * (3.5 + mode * 2.2)) * cos(atan2(y, x + 0.12) * mode) : 0
    const neck = x > 0.5 && abs(y) < 0.18 ? cos((x - 0.5) * 9) * 0.6 : 0
    return cavity + neck
  }
  const marks = marchingSquaresContours(field, [-0.55, -0.2, 0.2, 0.55], { cols: 44, rows: 34, accentIndices: [2, 3], dashIndices: [0, 1] })
  marks.push(
    strokeLine([[228, 102], [292, 102], [292, 138], [228, 138]], 'ink', { stroke: 'fine' }),
    { kind: 'circle', center: [144, 120], radius: 74, role: 'ink', stroke: 'fine' },
  )
  return marks
}

// 8. Chladni Circular Vibrating Plate Nodal Curves
function chladniCircularNodal(m: number): Mark[] {
  const n = m + 1
  const field = (x: number, y: number) => {
    const r = hypot(x, y)
    if (r > 0.94) return 2
    const a = atan2(y, x)
    return cos(m * a) * sin(n * PI * r) - 0.35 * sin(n * a) * cos(m * PI * r)
  }
  return [
    { kind: 'circle', center: [160, 120], radius: 95, role: 'ink', paint: 'fill', tone: 'mist' },
    ...marchingSquaresContours(field, [-0.28, 0, 0.28], {
      cols: 48,
      rows: 48,
      x0: 64,
      y0: 24,
      w: 192,
      h: 192,
      accentIndices: [1],
      dashIndices: [0],
    }),
    { kind: 'circle', center: [160, 120], radius: 95, role: 'ink' },
  ]
}

// 9. Whispering-Gallery Microtoroid Azimuthal Modes
function whisperingGalleryModes(order: number): Mark[] {
  const field = (x: number, y: number) => {
    const r = hypot(x, y)
    const a = atan2(y, x)
    return exp(-((r - 0.72) ** 2) / 0.018) * cos(order * a)
  }
  return [
    { kind: 'circle', center: [160, 120], radius: 92, role: 'ink', stroke: 'fine' },
    { kind: 'circle', center: [160, 120], radius: 56, role: 'guide', stroke: 'hairline', dash: 'dotted' },
    ...marchingSquaresContours(field, [-0.45, 0.45], {
      cols: 48,
      rows: 48,
      x0: 64,
      y0: 24,
      w: 192,
      h: 192,
      accentIndices: [1],
      dashIndices: [0],
    }),
  ]
}

// 10. Korteweg–de Vries Two-Soliton Elastic Collision
function kdvSolitonCollision(slices: number): Mark[] {
  const marks: Mark[] = []
  for (let s = 0; s < slices; s++) {
    const t = -1 + (2 * s) / max(1, slices - 1)
    const yBase = 204 - (156 * s) / max(1, slices - 1)
    const pts = Array.from({ length: 64 }, (_, i): Point => {
      const x = -1 + (2 * i) / 63
      const sech1 = 1 / Math.cosh((x - 0.55 * t) * 7.5)
      const sech2 = 1 / Math.cosh((x + 0.32 * t) * 5.2)
      const h = 34 * sech1 * sech1 + 19 * sech2 * sech2
      return clampPoint([28 + (264 * i) / 63, yBase - h])
    })
    marks.push(strokeLine(pts, s === Math.floor(slices / 2) ? 'accent' : 'ink', { stroke: s === Math.floor(slices / 2) ? 'fine' : 'hairline' }))
  }
  return marks
}

// 11. Supersonic Exhaust Mach-Diamond Shock Cells
function machDiamondExhaust(cells: number): Mark[] {
  const marks: Mark[] = []
  const ox = 54
  const cy = 120
  // Nozzle throat cutaway
  const nozzle: Point[] = [[22, 76], [54, 92], [54, 148], [22, 164]]
  marks.push(polyFill(nozzle, 'ink', 'shade'), ...hatchPolygon2D(nozzle, PI / 4, 7, 'ink', 'hairline'), strokeLine(nozzle, 'ink', { closed: true }))
  const dx = 232 / cells
  for (let i = 0; i < cells; i++) {
    const x0 = ox + i * dx
    const xm = x0 + dx * 0.5
    const x1 = x0 + dx
    const amp = 28 * exp(-i * 0.14)
    const dia: Point[] = [[x0, cy], [xm, cy - amp], [x1, cy], [xm, cy + amp]]
    marks.push(polyFill(dia, 'accent', i % 2 === 0 ? 'wash' : 'mist'), strokeLine(dia, 'accent', { closed: true, stroke: 'fine' }))
    marks.push(strokeLine([[x0, cy - amp * 1.1], [x1, cy - amp * 0.95]], 'ink', { stroke: 'hairline' }))
    marks.push(strokeLine([[x0, cy + amp * 1.1], [x1, cy + amp * 0.95]], 'ink', { stroke: 'hairline' }))
  }
  return marks
}

// 12. Von Kármán Alternating Vortex Street Contours
function vonKarmanVortices(pairs: number): Mark[] {
  const field = (x: number, y: number) => {
    let psi = y * 0.65
    for (let k = 0; k < pairs; k++) {
      const vx = -0.55 + (1.45 * k) / max(1, pairs - 1)
      const vy = k % 2 === 0 ? 0.24 : -0.24
      const sgn = k % 2 === 0 ? 1 : -1
      const d2 = (x - vx) ** 2 + (y - vy) ** 2 + 0.018
      psi += sgn * 0.24 * Math.log(d2)
    }
    return psi
  }
  return [
    ...marchingSquaresContours(field, [-0.55, -0.25, 0, 0.25, 0.55], { cols: 50, rows: 34, accentIndices: [1, 3], dashIndices: [0, 4] }),
    { kind: 'circle', center: [54, 120], radius: 14, role: 'ink', paint: 'fill', tone: 'deep' },
  ]
}

// 13. Kelvin–Helmholtz Fluid Shear Billow Roll-Up
function kelvinHelmholtzShear(billows: number): Mark[] {
  const field = (x: number, y: number) => {
    const wave = 0.28 * sin(x * PI * billows)
    const roll = 0.16 * sin(x * PI * billows * 2 + y * 5) * exp(-(y * y) / 0.12)
    return y - wave - roll
  }
  return marchingSquaresContours(field, [-0.45, -0.2, 0, 0.2, 0.45], {
    cols: 52,
    rows: 34,
    accentIndices: [2],
    dashIndices: [0, 4],
  })
}

// 14. Rayleigh–Bénard Thermal Convection Rolls
function rayleighBenardRolls(cells: number): Mark[] {
  const field = (x: number, y: number) => sin((x + 1) * 0.5 * PI * cells) * cos(y * PI * 0.5)
  const marks = marchingSquaresContours(field, [-0.75, -0.38, 0, 0.38, 0.75], {
    cols: 48,
    rows: 30,
    y0: 34,
    h: 172,
    accentIndices: [1, 3],
    dashIndices: [0, 1],
  })
  marks.push(
    strokeLine([[22, 34], [298, 34]], 'ink', { stroke: 'fine' }),
    strokeLine([[22, 206], [298, 206]], 'accent', { stroke: 'fine', emphasis: true }),
  )
  return marks
}

// 15. Magnetic Reconnection X-Point Separatrix Flux
function magneticReconnectionXpoint(levels: number): Mark[] {
  const field = (x: number, y: number) => x * x - 1.35 * y * y + 0.18 * (x ** 4 - y ** 4)
  const lvls: number[] = [0]
  for (let i = 1; i <= levels; i++) {
    const v = (0.72 * i) / levels
    lvls.push(v, -v)
  }
  return [
    ...marchingSquaresContours(field, lvls, { cols: 46, rows: 36, accentIndices: [0], dashIndices: lvls.map((v, i) => (v < 0 ? i : -1)).filter((i) => i >= 0) }),
    dotMark([160, 120], 4.2, 'accent', 'deep'),
  ]
}

// 16. Alfvén Torsional Plasma Flux-Tube Twist
function alfvenFluxTube(strands: number): Mark[] {
  const marks: Mark[] = []
  for (let i = 0; i < strands; i++) {
    const ph = (tau * i) / strands
    const pts = Array.from({ length: 56 }, (_, k): Point => {
      const t = k / 55
      const x = 24 + 272 * t
      const env = 42 + 22 * sin(t * PI)
      const twist = ph + t * tau * 1.8 + 0.65 * sin(t * PI * 3)
      return clampPoint([x, 120 + env * sin(twist)])
    })
    marks.push(strokeLine(pts, i % 3 === 0 ? 'accent' : 'ink', { stroke: i % 3 === 0 ? 'fine' : 'hairline' }))
  }
  return marks
}

// 17. Faraday Cage Electrostatic Field-Free Cavity
function faradayCageShielding(lines: number): Mark[] {
  const field = (x: number, y: number) => {
    const r = hypot(x, y)
    const r0 = 0.48
    if (r < r0) return 0
    return x * (1 - (r0 * r0) / (r * r + 1e-4))
  }
  const lvls = Array.from({ length: lines }, (_, i) => -0.78 + (1.56 * i) / max(1, lines - 1))
  return [
    ...marchingSquaresContours(field, lvls, { cols: 46, rows: 36, accentIndices: [Math.floor(lines / 2)] }),
    { kind: 'circle', center: [160, 120], radius: 52, role: 'accent', paint: 'fill', tone: 'mist' },
    { kind: 'circle', center: [160, 120], radius: 52, role: 'accent', stroke: 'fine', dash: 'dashed' },
  ]
}

// 18. Photonic Crystal Bandgap Point-Defect Microcavity
function photonicBandgapCavity(rings: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  const pitch = 18
  for (let q = -rings; q <= rings; q++) {
    for (let r = -rings; r <= rings; r++) {
      if (abs(q + r) > rings) continue
      const x = cx + pitch * (q + r * 0.5)
      const y = cy + pitch * (r * 0.866)
      if (q === 0 && r === 0) {
        marks.push({ kind: 'circle', center: [x, y], radius: 13, role: 'accent', paint: 'fill', tone: 'wash' })
        marks.push(dotMark([x, y], 5, 'accent', 'deep'))
        continue
      }
      if (x > 20 && x < 300 && y > 20 && y < 220) {
        marks.push({ kind: 'circle', center: [x, y], radius: 5.2, role: 'ink', paint: 'fill', tone: 'shade' })
        marks.push({ kind: 'circle', center: [x, y], radius: 5.2, role: 'ink', stroke: 'hairline' })
      }
    }
  }
  return marks
}

// 19. Optical Vortex Orbital-Angular-Momentum (OAM) Phase Screw
function opticalVortexOam(charge: number): Mark[] {
  const field = (x: number, y: number) => {
    const r = hypot(x, y)
    const a = atan2(y, x)
    return sin(charge * a + r * 9.5) * (1 - exp(-r * r * 14))
  }
  return [
    ...marchingSquaresContours(field, [-0.5, 0, 0.5], {
      cols: 48,
      rows: 48,
      x0: 64,
      y0: 24,
      w: 192,
      h: 192,
      accentIndices: [1],
      dashIndices: [0],
    }),
    { kind: 'circle', center: [160, 120], radius: 11, role: 'accent', stroke: 'fine' },
  ]
}

// 20. Transformation-Optics Metamaterial Invisibility Cloak
function metamaterialCloakRays(rays: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  const R1 = 34
  const R2 = 76
  marks.push(
    { kind: 'circle', center: [cx, cy], radius: R2, role: 'accent', paint: 'fill', tone: 'mist' },
    { kind: 'circle', center: [cx, cy], radius: R2, role: 'accent', stroke: 'fine', dash: 'dashed' },
    { kind: 'circle', center: [cx, cy], radius: R1, role: 'ink', paint: 'fill', tone: 'shade' },
    { kind: 'circle', center: [cx, cy], radius: R1, role: 'ink' },
  )
  for (let i = 0; i < rays; i++) {
    const y0 = 32 + (176 * i) / max(1, rays - 1)
    const dy0 = y0 - cy
    const pts = Array.from({ length: 64 }, (_, k): Point => {
      const x = 18 + (284 * k) / 63
      const dx = x - cx
      const r = hypot(dx, dy0)
      let y = y0
      if (r < R2) {
        const sgn = dy0 >= 0 ? 1 : -1
        const rMapped = R1 + ((R2 - R1) * r) / R2
        const deflect = sqrt(max(0, rMapped * rMapped - dx * dx))
        y = cy + sgn * max(abs(dy0), deflect)
      }
      return clampPoint([x, y])
    })
    marks.push(strokeLine(pts, abs(dy0) < R1 ? 'accent' : 'ink', { stroke: abs(dy0) < R1 ? 'fine' : 'hairline' }))
  }
  return marks
}

// 21. Fabry–Pérot Optical Cavity Airy Transmission Fringes
function fabryPerotAiry(finesse: number): Mark[] {
  const marks: Mark[] = []
  const F = finesse * finesse * 2.5
  const pts = Array.from({ length: 120 }, (_, i): Point => {
    const x = 24 + (272 * i) / 119
    const delta = ((i / 119) * 3 - 0.5) * PI
    const T = 1 / (1 + F * sin(delta) ** 2)
    return [x, 198 - T * 156]
  })
  const area: Point[] = [[24, 198], ...pts, [296, 198]]
  marks.push(
    polyFill(area, 'accent', 'mist'),
    strokeLine([[24, 198], [296, 198]], 'guide', { stroke: 'hairline' }),
    strokeLine(pts, 'accent', { stroke: 'fine' }),
  )
  return marks
}

// 22. Distributed Bragg Reflector Photonic Stopband
function braggGratingStopband(periods: number): Mark[] {
  const marks: Mark[] = []
  const w = 224 / (periods * 2)
  for (let i = 0; i < periods * 2; i++) {
    const x = 48 + i * w
    const hi = i % 2 === 0
    const rect: Point[] = [[x, 42], [x + w, 42], [x + w, 132], [x, 132]]
    marks.push(polyFill(rect, hi ? 'ink' : 'accent', hi ? 'shade' : 'mist'), strokeLine(rect, 'ink', { closed: true, stroke: 'hairline' }))
  }
  const wave = Array.from({ length: 80 }, (_, i): Point => {
    const t = i / 79
    const env = exp(-t * 2.6)
    return [48 + 224 * t, 178 - 26 * env * sin(t * PI * periods * 2)]
  })
  marks.push(strokeLine(wave, 'accent', { stroke: 'fine', emphasis: true }))
  return marks
}

// 23. Gravitational Lensing Einstein Cross Caustic
function einsteinCrossCaustic(contours: number): Mark[] {
  const field = (x: number, y: number) => {
    const r = hypot(x, y) + 0.04
    return 0.5 * (x * x + y * y) - 0.42 * Math.log(r) + 0.14 * (x * x - y * y)
  }
  const lvls = Array.from({ length: contours }, (_, i) => 0.12 + (0.58 * i) / max(1, contours - 1))
  const marks = marchingSquaresContours(field, lvls, { cols: 46, rows: 36, accentIndices: [0, 1] })
  for (const pt of ([[160, 56], [160, 184], [84, 120], [236, 120]] as Point[])) {
    marks.push({ kind: 'circle', center: pt, radius: 9, role: 'accent', paint: 'fill', tone: 'wash' }, dotMark(pt, 3.8, 'accent', 'deep'))
  }
  marks.push(dotMark([160, 120], 5, 'ink', 'deep'))
  return marks
}

// 24. Acoustic Metamaterial Coiled Space-Labyrinth Lens
function acousticLabyrinthLens(channels: number): Mark[] {
  const marks: Mark[] = []
  const ox = 84
  const oy = 32
  const w = 152
  const h = 176
  const rowH = h / channels
  for (let r = 0; r < channels; r++) {
    const y0 = oy + r * rowH
    const y1 = y0 + rowH
    marks.push(strokeLine([[ox, y0], [ox + w, y0]], 'ink', { stroke: 'fine' }))
    const folds = 3 + Math.round(4 * sin(((r + 0.5) / channels) * PI))
    const dx = w / (folds + 1)
    const path: Point[] = [[ox, (y0 + y1) * 0.5]]
    for (let f = 1; f <= folds; f++) {
      const fx = ox + f * dx
      const top = f % 2 === 1
      marks.push(strokeLine([[fx, top ? y0 : y0 + rowH * 0.25], [fx, top ? y1 - rowH * 0.25 : y1]], 'ink', { stroke: 'hairline' }))
      path.push([fx, top ? y1 - rowH * 0.14 : y0 + rowH * 0.14])
    }
    path.push([ox + w, (y0 + y1) * 0.5])
    marks.push(strokeLine(path, r === Math.floor(channels / 2) ? 'accent' : 'ink', { stroke: 'hairline', dash: 'dotted' }))
  }
  marks.push(strokeLine([[ox, oy + h], [ox + w, oy + h]], 'ink', { stroke: 'fine' }))
  // Focused outgoing wavefront arcs
  for (let k = 1; k <= 3; k++) {
    const pts = Array.from({ length: 18 }, (_, i): Point => {
      const a = -0.8 + (1.6 * i) / 17
      return clampPoint([284 - k * 14 * cos(a), 120 + k * 24 * sin(a)])
    })
    marks.push(strokeLine(pts, 'accent', { stroke: 'fine' }))
  }
  return marks
}

// 25. Bunimovich Stadium Quantum Billiard Scar Modes
function quantumBilliardScars(kWave: number): Mark[] {
  const field = (x: number, y: number) => {
    const inside = abs(x) < 0.45 ? abs(y) < 0.55 : hypot(abs(x) - 0.45, y) < 0.55
    if (!inside) return 2
    const k = 4 + kWave * 1.6
    return sin(k * x) * cos(k * y * 1.15) + 0.65 * cos(k * (x * 0.6 + y * 0.8)) * exp(-((y * 1.8) ** 2))
  }
  const marks = marchingSquaresContours(field, [-0.55, 0, 0.55], {
    cols: 50,
    rows: 34,
    accentIndices: [1],
    dashIndices: [0],
  })
  // Stadium perimeter boundary
  const left = Array.from({ length: 16 }, (_, i): Point => [98 - 56 * cos(-PI / 2 + (PI * i) / 15), 120 + 56 * sin(-PI / 2 + (PI * i) / 15)])
  const right = Array.from({ length: 16 }, (_, i): Point => [222 + 56 * cos(PI / 2 - (PI * i) / 15), 120 + 56 * sin(PI / 2 - (PI * i) / 15)])
  marks.push(strokeLine([...left, ...right], 'ink', { closed: true }))
  return marks
}

export const REAL_OPTICS_STUDIES: readonly Study[] = [
  opticsStudy('hydrogen-3dz2-orbital', 'Hydrogen 3dz² orbital contours', 'Physics', ['quantum', 'atomic'], ['3dz2 orbital', 'hydrogen wavefunction', 'doughnut orbital'], 'Marching-squares probability density contours of the hydrogen 3dz² atomic orbital showing polar lobes and equatorial torus.', 'Exact polar-azimuthal 3dz² nodal function extracted with stitched marching-squares iso-contours.', ['Contour levels', 3, 5, 7], hydrogen3dz2),
  opticsStudy('hydrogen-4fxyz-orbital', 'Hydrogen 4f octupole lobes', 'Physics', ['quantum', 'atomic'], ['4f orbital', 'octupolar wavefunction', 'quantum lobes'], 'Six-lobed alternating-phase slice of a hydrogen f-orbital extracted via marching-squares signed phase contours.', 'Signed radial-angular octupole harmonic contoured with solid positive and dashed negative lobes.', ['Contour levels', 3, 5, 7], hydrogen4fxyz),
  opticsStudy('acoustic-quadrupole-field', 'Acoustic quadrupole radiation', 'Physics', ['acoustics', 'fields'], ['quadrupole wave', 'aerodynamic sound', 'pressure field'], 'Far-field four-lobe acoustic pressure radiation pattern produced by opposing dipole sources.', 'Marching-squares pressure contours of cos(2θ)cos(kr)/(r+r₀).', ['Wave frequency', 2, 4, 6], acousticQuadrupole),
  opticsStudy('dipole-equipotentials', 'Electric dipole equipotentials', 'Physics', ['electromagnetism', 'fields'], ['dipole potential', 'equipotential map', 'electrostatics'], 'Positive and negative electrostatic equipotential curves surrounding paired opposite point charges with central zero plane.', 'Stitched marching-squares contours of V = 1/r₁ − 1/r₂.', ['Potential levels', 3, 5, 7], dipoleEquipotentials),
  opticsStudy('fresnel-caustic-focus', 'Fresnel zone-plate focus', 'Physics', ['optics', 'diffraction'], ['Fresnel lens', 'zone plate', 'diffractive focus'], 'Alternating opaque and transparent radial Fresnel zones diffracting collimated light constructively onto a sharp focal caustic.', 'Half-period zones r_k = r₀√k with converging ray envelopes onto the principal focus.', ['Fresnel zones', 6, 12, 18], fresnelCausticFocus),
  opticsStudy('mie-scattering-lobe', 'Mie forward scattering lobe', 'Physics', ['optics', 'electromagnetism'], ['Mie scattering', 'aerosol phase function', 'forward diffraction'], 'Polar intensity distribution of electromagnetic Mie scattering from a wavelength-scale dielectric sphere.', 'Strong forward diffraction lobe paired with N oscillatory side-scatter sidelobes.', ['Side lobes', 4, 8, 12], mieScatteringLobe),
  opticsStudy('helmholtz-eigenmodes', 'Helmholtz cavity eigenmodes', 'Physics', ['acoustics', 'resonance'], ['Helmholtz resonator', 'cavity modes', 'acoustic pressure'], 'Standing acoustic pressure eigenmodes trapped inside a spherical resonator coupled to an open cylindrical neck.', 'Marching-squares internal standing-wave pressure nodes inside a circular cavity and neck.', ['Mode order', 1, 3, 5], helmholtzEigenmodes),
  opticsStudy('chladni-circular-nodal', 'Chladni plate nodal curves', 'Physics', ['acoustics', 'resonance'], ['Chladni plate', 'cymatics', 'nodal lines'], 'Zero-amplitude nodal figures traced by sand grains on a harmonically driven circular metal plate.', 'Stitched marching-squares zero contours of coupled radial-azimuthal circular membrane eigenfunctions.', ['Azimuthal mode', 2, 4, 6], chladniCircularNodal),
  opticsStudy('whispering-gallery-modes', 'Whispering-gallery microtoroid', 'Physics', ['optics', 'resonance'], ['WGM resonator', 'optical cavity', 'rim modes'], 'High-Q optical intensity lobes clinging to the dielectric rim of a circular whispering-gallery microresonator.', 'Gaussian rim-localized cos(mθ) eigenmodes extracted via marching squares.', ['Azimuthal order', 8, 14, 20], whisperingGalleryModes),
  opticsStudy('kdv-soliton-collision', 'KdV two-soliton collision', 'Mathematics', ['waves', 'nonlinear'], ['soliton wave', 'Korteweg-de Vries', 'elastic collision'], 'Space-time waterfall showing a tall fast KdV soliton overtaking a slower soliton and emerging unchanged after nonlinear phase shift.', 'Stacked sech² soliton profiles parameterized across collision time.', ['Time slices', 6, 10, 14], kdvSolitonCollision),
  opticsStudy('mach-diamond-exhaust', 'Mach-diamond shock cells', 'Physics', ['fluid-dynamics', 'propulsion'], ['shock diamonds', 'Mach disks', 'supersonic plume'], 'Repeating oblique expansion-compression shock diamonds glowing downstream of an overexpanded rocket nozzle.', 'Cross-hatched nozzle exit discharging N damped supersonic diamond shock cells.', ['Shock cells', 3, 5, 7], machDiamondExhaust, 'illustrative'),
  opticsStudy('von-karman-vortices', 'Von Kármán vortex street', 'Physics', ['fluid-dynamics', 'fields'], ['vortex street', 'wake shedding', 'streamlines'], 'Alternating counter-rotating fluid vortices shedding periodically behind a bluff cylinder in crossflow.', 'Marching-squares streamfunction contours of staggered logarithmic point-vortex pairs.', ['Vortex pairs', 4, 6, 8], vonKarmanVortices),
  opticsStudy('kelvin-helmholtz-shear', 'Kelvin–Helmholtz shear billows', 'Physics', ['fluid-dynamics', 'fields'], ['shear instability', 'KH billows', 'vortex roll-up'], 'Interface contours rolling up into breaking wave billows between two differentially shearing fluid layers.', 'Marching-squares density contours of a nonlinearly steepening shear interface.', ['Billow waves', 2, 3, 5], kelvinHelmholtzShear),
  opticsStudy('rayleigh-benard-rolls', 'Rayleigh–Bénard convection', 'Physics', ['fluid-dynamics', 'thermodynamics'], ['convection rolls', 'thermal plumes', 'Bénard cells'], 'Counter-rotating buoyancy convection rolls forming between a heated lower plate and cooled upper boundary.', 'Marching-squares streamfunction contours of sin(πnx/L)cos(πy/H).', ['Convection rolls', 3, 5, 7], rayleighBenardRolls),
  opticsStudy('magnetic-reconnection-xpoint', 'Magnetic reconnection X-point', 'Physics', ['plasma', 'electromagnetism'], ['X-point', 'magnetic separatrix', 'solar flare'], 'Hyperbolic magnetic flux separatrix where opposing plasma field lines pinch, sever, and snap into high-velocity outflows.', 'Marching-squares vector-potential flux contours around a hyperbolic saddle X-point.', ['Flux levels', 3, 5, 7], magneticReconnectionXpoint),
  opticsStudy('alfven-flux-tube', 'Alfvén torsional flux tube', 'Physics', ['plasma', 'waves'], ['Alfven wave', 'coronal flux tube', 'MHD wave'], 'Transverse torsional magnetohydrodynamic Alfvén waves propagating along a braided solar coronal magnetic flux tube.', 'Multi-strand helical magnetic field lines modulated by a traveling torsional wave packet.', ['Flux strands', 5, 9, 13], alfvenFluxTube),
  opticsStudy('faraday-cage-shielding', 'Faraday cage field exclusion', 'Physics', ['electromagnetism', 'fields'], ['Faraday shield', 'electrostatic cage', 'field exclusion'], 'External electrostatic potential lines wrapping smoothly around a conductive enclosure while the interior remains completely field-free.', 'Marching-squares exterior potential x(1 − R²/r²) with zeroed conductive cavity.', ['Field lines', 6, 10, 14], faradayCageShielding),
  opticsStudy('photonic-bandgap-cavity', 'Photonic bandgap defect cavity', 'Electronics', ['optics', 'photonics'], ['photonic crystal', 'defect microcavity', 'optical bandgap'], 'Hexagonal lattice of dielectric pillars with a missing central rod trapping a single localized optical resonant mode.', 'Triangular-lattice air/dielectric pillar array surrounding a highlighted central point-defect cavity.', ['Lattice rings', 3, 4, 5], photonicBandgapCavity, 'illustrative'),
  opticsStudy('optical-vortex-oam', 'Optical vortex OAM phase', 'Physics', ['optics', 'quantum'], ['orbital angular momentum', 'phase singularity', 'helical light'], 'Spiral wavefront phase contours winding around a central dark phase singularity carrying quantized orbital angular momentum.', 'Marching-squares contours of sin(ℓθ + kr) with topological charge ℓ.', ['Topological charge', 1, 3, 5], opticalVortexOam),
  opticsStudy('metamaterial-cloak-rays', 'Metamaterial cloaking rays', 'Physics', ['optics', 'metamaterials'], ['invisibility cloak', 'transformation optics', 'geodesic bending'], 'Coordinate-transformed optical rays smoothly curving around a shielded core and resuming undistorted downstream trajectories.', 'Radial transformation mapping r′ = R₁ + r(R₂−R₁)/R₂ across N collimated optical rays.', ['Optical rays', 7, 11, 15], metamaterialCloakRays),
  opticsStudy('fabry-perot-airy', 'Fabry–Pérot Airy fringes', 'Physics', ['optics', 'resonance'], ['Airy function', 'optical etalon', 'cavity finesse'], 'Razor-sharp resonant transmission peaks of a high-finesse parallel-mirror Fabry–Pérot optical interferometer.', 'Exact Airy transmittance T(δ) = 1 / (1 + F sin²δ) over three free spectral ranges.', ['Cavity finesse', 2, 5, 8], fabryPerotAiry),
  opticsStudy('bragg-grating-stopband', 'Distributed Bragg reflector', 'Electronics', ['optics', 'photonics'], ['DBR mirror', 'Bragg grating', 'quarter-wave stack'], 'Alternating high- and low-index quarter-wave dielectric layers exponentially attenuating an incident optical wave inside the stopband.', 'N-period quarter-wave multilayer stack paired with an evanescently decaying standing-wave envelope.', ['Stack periods', 4, 7, 10], braggGratingStopband, 'illustrative'),
  opticsStudy('einstein-cross-caustic', 'Einstein cross lensing map', 'Physics', ['astrophysics', 'relativity'], ['Einstein cross', 'gravitational lensing', 'time-delay surface'], 'Quadruple gravitationally lensed quasar images perched at saddle and stationary points of a sheared Fermat time-delay surface.', 'Marching-squares Fermat potential contours with four magnified lensed image knots.', ['Potential contours', 4, 6, 8], einsteinCrossCaustic),
  opticsStudy('acoustic-labyrinth-lens', 'Space-coiled acoustic lens', 'Physics', ['acoustics', 'metamaterials'], ['labyrinthine metamaterial', 'coiled space', 'acoustic focusing'], 'Folded sub-wavelength labyrinth channels delaying acoustic phase across the aperture to focus sound into a crisp focal spot.', 'N phase-graded meandering baffle channels launching converging curved wavefronts.', ['Phase channels', 5, 7, 9], acousticLabyrinthLens, 'illustrative'),
  opticsStudy('quantum-billiard-scars', 'Quantum billiard scar modes', 'Physics', ['quantum', 'chaos'], ['Bunimovich stadium', 'quantum scar', 'chaotic eigenstate'], 'High-energy wavefunction density scarring along unstable periodic classical orbits inside a chaotic Bunimovich stadium billiard.', 'Marching-squares nodal lines clipped to a stadium cavity highlighting periodic-orbit scars.', ['Wave number', 2, 4, 6], quantumBilliardScars),
]
