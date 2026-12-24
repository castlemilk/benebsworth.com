import type { Mark, Point, Study } from './definition'
import { clampPoint, closedSpline, cubicSpline, dotMark, polyFill, strokeLine, variableRibbon } from './engraving'

const { PI, cos, sin, exp, sqrt, hypot, abs, max } = Math
const tau = 2 * PI

const rot3 = ([x, y, z]: [number, number, number], yaw: number, pitch: number): [number, number, number] => {
  const cy = cos(yaw)
  const sy = sin(yaw)
  const cp = cos(pitch)
  const sp = sin(pitch)
  const x1 = x * cy + z * sy
  const z1 = -x * sy + z * cy
  return [x1, y * cp - z1 * sp, y * sp + z1 * cp]
}
const proj = (v: [number, number, number], cx = 160, cy = 120, s = 1): Point => clampPoint([cx + v[0] * s, cy - v[1] * s])

function cosmosStudy(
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
    tags: ['scifi', 'futuristic', 'astrophysics', ...tags],
    aliases,
    parameters: [{ key: 'detail', label, min: minV, max: maxV, step: 1, initial }],
    model: ({ detail }) => ({ marks: draw(detail) }),
  }
}

// 1. Ringworld Megastructure & Shadow Squares (paired with 3D model!)
function dysonRingHab(squares: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  // Outer colossal ribbon tilted in 3D perspective
  for (const [r, z, role, stroke] of [
    [118, 9, 'ink', undefined],
    [118, -9, 'ink', 'fine'],
    [112, 0, 'accent', 'hairline'],
  ] as const) {
    const pts = Array.from({ length: 72 }, (_, i) => {
      const a = (tau * i) / 72
      return proj(rot3([r * cos(a), r * sin(a), z], 0.32, 1.02), cx, cy)
    })
    marks.push(strokeLine(pts, role, { closed: true, stroke }))
  }
  // Vertical rim walls along the ring
  for (let i = 0; i < 24; i++) {
    const a = (tau * i) / 24
    const p0 = proj(rot3([118 * cos(a), 118 * sin(a), 9], 0.32, 1.02), cx, cy)
    const p1 = proj(rot3([118 * cos(a), 118 * sin(a), -9], 0.32, 1.02), cx, cy)
    marks.push(strokeLine([p0, p1], 'ink', { stroke: 'hairline' }))
  }
  // Inner day-night shadow square ring orbiting central star
  const sr = 58
  for (let i = 0; i < squares; i++) {
    const a0 = (tau * i) / squares
    const a1 = a0 + (tau / squares) * 0.42
    const sq = [
      proj(rot3([sr * cos(a0), sr * sin(a0), 7], 0.32, 1.02), cx, cy),
      proj(rot3([sr * cos(a1), sr * sin(a1), 7], 0.32, 1.02), cx, cy),
      proj(rot3([sr * cos(a1), sr * sin(a1), -7], 0.32, 1.02), cx, cy),
      proj(rot3([sr * cos(a0), sr * sin(a0), -7], 0.32, 1.02), cx, cy),
    ]
    marks.push(polyFill(sq, 'accent', 'shade'), strokeLine(sq, 'accent', { closed: true, stroke: 'hairline' }))
  }
  // Central G-type star + solar flare corona
  marks.push(
    { kind: 'circle', center: [cx, cy], radius: 14, role: 'accent', paint: 'fill', tone: 'wash' },
    { kind: 'circle', center: [cx, cy], radius: 8, role: 'accent', paint: 'fill', tone: 'deep' },
  )
  return marks
}

// 2. O'Neill Cylinder Habitat Colony (paired with 3D model!)
function oNeillCylinder(ribs: number): Mark[] {
  const marks: Mark[] = []
  const cx = 158
  const cy = 124
  const R = 44
  const L = 128
  const p = (x: number, y: number, z: number) => proj(rot3([x, y, z], 0.52, 0.32), cx, cy)
  // Cylindrical hull rings
  for (let i = 0; i <= ribs; i++) {
    const x = -L / 2 + (L * i) / ribs
    const ring = Array.from({ length: 32 }, (_, j) => {
      const a = (tau * j) / 32
      return p(x, R * cos(a), R * sin(a))
    })
    marks.push(strokeLine(ring, i === 0 || i === ribs ? 'ink' : 'guide', { closed: true, stroke: i === 0 || i === ribs ? 'fine' : 'hairline' }))
  }
  // 3 alternating land strips & 3 solar window strips
  for (let s = 0; s < 6; s++) {
    const a0 = (tau * s) / 6
    const a1 = (tau * (s + 1)) / 6
    const quad = [p(-L / 2, R * cos(a0), R * sin(a0)), p(L / 2, R * cos(a0), R * sin(a0)), p(L / 2, R * cos(a1), R * sin(a1)), p(-L / 2, R * cos(a1), R * sin(a1))]
    marks.push(polyFill(quad, s % 2 === 0 ? 'accent' : 'ink', s % 2 === 0 ? 'wash' : 'mist'))
    marks.push(strokeLine([quad[0], quad[1]], 'ink', { stroke: 'fine' }))
  }
  // 3 hinged planar sunlight reflection mirrors fanning from aft endcap
  for (let m = 0; m < 3; m++) {
    const a = (tau * m) / 3 + 0.3
    const mirror = [
      p(L / 2, R * cos(a - 0.32), R * sin(a - 0.32)),
      p(L / 2 + 48, (R + 34) * cos(a - 0.28), (R + 34) * sin(a - 0.28)),
      p(L / 2 + 48, (R + 34) * cos(a + 0.28), (R + 34) * sin(a + 0.28)),
      p(L / 2, R * cos(a + 0.32), R * sin(a + 0.32)),
    ]
    marks.push(polyFill(mirror, 'accent', 'mist'), strokeLine(mirror, 'accent', { closed: true, stroke: 'hairline' }))
  }
  return marks
}

// 3. Shkadov Stellar Engine Mirror Shell
function shkadovThruster(rays: number): Mark[] {
  const marks: Mark[] = []
  const cx = 148
  const cy = 120
  // Central star + unbalanced photonic thrust plume to the right
  marks.push(
    { kind: 'circle', center: [cx, cy], radius: 22, role: 'accent', paint: 'fill', tone: 'wash' },
    { kind: 'circle', center: [cx, cy], radius: 13, role: 'accent', paint: 'fill', tone: 'deep' },
  )
  // Parabolic hemisphere mirror cupping the left half of the star
  const outerArc = Array.from({ length: 40 }, (_, i): Point => {
    const a = PI / 2 + (PI * i) / 39
    return [cx + 82 * cos(a), cy + 86 * sin(a)]
  })
  const innerArc = Array.from({ length: 40 }, (_, i): Point => {
    const a = (3 * PI) / 2 - (PI * i) / 39
    return [cx + 72 * cos(a), cy + 76 * sin(a)]
  })
  marks.push(polyFill([...outerArc, ...innerArc], 'ink', 'shade'), strokeLine([...outerArc, ...innerArc], 'ink', { closed: true }))
  // Reflected photon rays bouncing off the mirror and streaming right for net stellar thrust
  for (let i = 0; i < rays; i++) {
    const a = PI * 0.65 + (PI * 0.7 * i) / max(1, rays - 1)
    const hit: Point = [cx + 72 * cos(a), cy + 76 * sin(a)]
    marks.push(strokeLine([[cx, cy], hit], 'accent', { stroke: 'hairline', dash: 'dotted' }))
    marks.push(strokeLine([hit, [288, hit[1]]], 'accent', { stroke: 'fine' }))
  }
  return marks
}

// 4. Penrose Ergosphere Energy Extraction Process
function penroseErgosphere(loops: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  // Oblate static-limit ergosphere shell
  const ergo = Array.from({ length: 64 }, (_, i): Point => {
    const a = (tau * i) / 64
    return [cx + 84 * cos(a), cy + 62 * sin(a)]
  })
  marks.push(polyFill(ergo, 'accent', 'wash'), strokeLine(ergo, 'accent', { closed: true, dash: 'dashed' }))
  // Spherical event horizon inside
  marks.push({ kind: 'circle', center: [cx, cy], radius: 34, role: 'ink', paint: 'fill', tone: 'deep' })
  // Frame-dragging swirl contours inside ergosphere
  for (let i = 0; i < loops; i++) {
    const r = 42 + (i * 36) / max(1, loops)
    const pts = Array.from({ length: 40 }, (_, j): Point => {
      const a = (tau * j) / 40 + i * 0.4
      return [cx + r * cos(a), cy + r * 0.74 * sin(a)]
    })
    marks.push(strokeLine(pts, 'ink', { closed: true, stroke: 'hairline' }))
  }
  // Incoming particle splitting inside ergosphere: negative-energy fragment captured, boosted fragment escapes!
  const split: Point = [cx + 48, cy - 22]
  marks.push(
    cubicSpline([[28, 52], [96, 60], [164, 70], split], 'ink'),
    cubicSpline([split, [cx + 22, cy - 8], [cx + 6, cy]], 'guide', { stroke: 'fine', dash: 'dotted' }),
    cubicSpline([split, [224, 72], [292, 40]], 'accent', { emphasis: true }),
    dotMark(split, 3.6, 'accent', 'deep'),
  )
  return marks
}

// 5. Quasar Relativistic Blazar Jet (paired with 3D model!)
function quasarBlazarJet(shockKnots: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  // Dusty molecular torus & tilted luminous accretion disk
  const torus = Array.from({ length: 56 }, (_, i): Point => {
    const a = (tau * i) / 56
    return clampPoint([cx + 76 * cos(a) * cos(0.32) - 22 * sin(a) * sin(0.32), cy + 76 * cos(a) * sin(0.32) + 22 * sin(a) * cos(0.32)])
  })
  marks.push(polyFill(torus, 'ink', 'wash'), strokeLine(torus, 'ink', { closed: true }))
  // Twin collimated helical relativistic jets along tilted spin axis (-0.32 rad)
  for (const dir of [-1, 1] as const) {
    marks.push(
      ...variableRibbon(
        (t) => [cx + dir * (-34 * t), cy + dir * (-102 * t)],
        (t) => 4 + 26 * t * t,
        'accent',
        { steps: 16, tone: 'wash' },
      ),
    )
    // Helical magnetic field wrapping the jet
    const helix = Array.from({ length: 42 }, (_, i): Point => {
      const t = i / 41
      const w = 4 + 14 * t
      const x0 = cx + dir * (-34 * t)
      const y0 = cy + dir * (-102 * t)
      return clampPoint([x0 + w * sin(t * PI * shockKnots), y0 - w * 0.25 * sin(t * PI * shockKnots)])
    })
    marks.push(strokeLine(helix, 'accent', { stroke: 'fine' }))
    for (let k = 1; k <= shockKnots; k++) {
      const t = k / (shockKnots + 0.6)
      marks.push(dotMark([cx + dir * (-34 * t), cy + dir * (-102 * t)], 2.2 + t * 2, 'accent', 'deep'))
    }
  }
  marks.push({ kind: 'circle', center: [cx, cy], radius: 14, role: 'ink', paint: 'fill', tone: 'deep' })
  return marks
}

// 6. Magnetar Twisted Multipolar Crust & Field Lines
function magnetarField(loops: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  marks.push(
    { kind: 'circle', center: [cx, cy], radius: 22, role: 'ink', paint: 'fill', tone: 'shade' },
    { kind: 'circle', center: [cx, cy], radius: 22, role: 'ink' },
  )
  // Starquake crust fractures on neutron star surface
  marks.push(strokeLine([[cx - 14, cy - 8], [cx - 2, cy + 2], [cx + 12, cy - 6], [cx + 16, cy + 8]], 'accent', { stroke: 'fine' }))
  // Twisted dipole + quadrupole magnetospheric flux bundles
  for (let i = 0; i < loops; i++) {
    const rMax = 44 + (i * 68) / max(1, loops - 1)
    for (const s of [-1, 1] as const) {
      const pts = Array.from({ length: 40 }, (_, j): Point => {
        const th = 0.25 + ((PI - 0.5) * j) / 39
        const r = rMax * sin(th) * sin(th)
        const twist = 0.28 * sin(th * 2) * s
        return clampPoint([cx + s * r * sin(th + twist), cy - r * cos(th)])
      })
      marks.push(strokeLine(pts, i % 2 === 0 ? 'accent' : 'ink', { stroke: i === 0 ? 'fine' : 'hairline' }))
    }
  }
  return marks
}

// 7. White Dwarf Roche-Lobe Accretion Stream
function whiteDwarfAccretion(rings: number): Mark[] {
  const marks: Mark[] = []
  const dPos: Point = [86, 120]
  const wdPos: Point = [226, 120]
  // Teardrop donor star filling its Roche lobe toward L1
  const donor = Array.from({ length: 48 }, (_, i): Point => {
    const a = (tau * i) / 48
    const pull = 1 + 0.36 * max(0, cos(a)) ** 2
    return clampPoint([dPos[0] + 50 * pull * cos(a), dPos[1] + 46 * sin(a)])
  })
  marks.push(polyFill(donor, 'ink', 'wash'), closedSpline(donor, 'ink', { paint: 'stroke' }))
  // Ballistic accretion stream from L1 impacting disk hot spot
  marks.push(
    ...variableRibbon((t) => [154 + 62 * t, 120 - 26 * sin(t * PI * 0.9)], (t) => 5.5 * (1 - 0.45 * t), 'accent', {
      steps: 16,
      tone: 'shade',
    }),
  )
  // Accretion disk around white dwarf
  for (let i = 0; i < rings; i++) {
    const r = 14 + (i * 42) / max(1, rings - 1)
    const pts = Array.from({ length: 44 }, (_, j): Point => {
      const a = (tau * j) / 44
      return clampPoint([wdPos[0] + r * cos(a), wdPos[1] + r * 0.56 * sin(a)])
    })
    marks.push(strokeLine(pts, i < 2 ? 'accent' : 'ink', { closed: true, stroke: i === 0 ? 'fine' : 'hairline' }))
  }
  marks.push(dotMark(wdPos, 4.5, 'accent', 'deep'), dotMark([200, 96], 3.5, 'accent', 'deep'))
  return marks
}

// 8. Gravitational Wave Quadrupole Strain (+ and × Polarizations)
function gravitationalWaveStrain(phases: number): Mark[] {
  const marks: Mark[] = []
  for (const [cx, rot, label] of [
    [92, 0, 'ink'],
    [228, PI / 4, 'accent'],
  ] as const) {
    const cy = 120
    for (let k = 0; k < phases; k++) {
      const h = -0.34 + (0.68 * k) / max(1, phases - 1)
      const rx = 50 * (1 + h)
      const ry = 50 * (1 - h)
      const pts = Array.from({ length: 48 }, (_, i): Point => {
        const a = (tau * i) / 48
        const x0 = rx * cos(a)
        const y0 = ry * sin(a)
        return clampPoint([cx + x0 * cos(rot) - y0 * sin(rot), cy + x0 * sin(rot) + y0 * cos(rot)])
      })
      marks.push(strokeLine(pts, k === 0 || k === phases - 1 ? label : 'guide', { closed: true, stroke: k === 0 || k === phases - 1 ? 'fine' : 'hairline' }))
    }
    // Ring of free-falling test masses at extreme strain phase
    for (let m = 0; m < 12; m++) {
      const a = (tau * m) / 12
      const x0 = 50 * 1.34 * cos(a)
      const y0 = 50 * 0.66 * sin(a)
      marks.push(dotMark(clampPoint([cx + x0 * cos(rot) - y0 * sin(rot), cy + x0 * sin(rot) + y0 * cos(rot)]), 2.2, label, 'deep'))
    }
  }
  return marks
}

// 9. Cosmic Web Dark-Matter Filaments & Supercluster Voids
function cosmicWebFilaments(nodes: number): Mark[] {
  const marks: Mark[] = []
  // Deterministic low-discrepancy galaxy cluster nodes
  const pts: Point[] = Array.from({ length: nodes }, (_, i) => {
    const u = ((i * 0.754877666 + 0.13) % 1)
    const v = ((i * 0.569840291 + 0.27) % 1)
    return [24 + u * 272, 22 + v * 196]
  })
  // Filament bridges between nearby halos with organic curved tension
  for (let i = 0; i < pts.length; i++) {
    for (let j = i + 1; j < pts.length; j++) {
      const d = hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1])
      if (d < 78) {
        const mx = (pts[i][0] + pts[j][0]) / 2 + ((i - j) % 5) * 1.8
        const my = (pts[i][1] + pts[j][1]) / 2 + ((i + j) % 5) * 1.6
        marks.push(cubicSpline([pts[i], clampPoint([mx, my]), pts[j]], d < 42 ? 'accent' : 'ink', { stroke: d < 42 ? 'fine' : 'hairline' }))
      }
    }
  }
  for (let i = 0; i < pts.length; i++) {
    const major = i % 5 === 0
    if (major) marks.push({ kind: 'circle', center: pts[i], radius: 8, role: 'accent', paint: 'fill', tone: 'wash' })
    marks.push(dotMark(pts[i], major ? 3.2 : 1.7, major ? 'accent' : 'ink', 'deep'))
  }
  return marks
}

// 10. Exoplanet Transit Photometry Light Curve
function exoplanetTransit(radiusRatio: number): Mark[] {
  const marks: Mark[] = []
  // Stellar disk in upper half + transiting exoplanet silhouette + chord
  const sx = 160
  const sy = 76
  const R = 48
  const rp = 5 + radiusRatio * 2.4
  marks.push(
    { kind: 'circle', center: [sx, sy], radius: R, role: 'ink', paint: 'fill', tone: 'wash' },
    { kind: 'circle', center: [sx, sy], radius: R, role: 'ink' },
    strokeLine([[54, sy + 14], [266, sy + 14]], 'guide', { stroke: 'hairline', dash: 'dashed' }),
    { kind: 'circle', center: [sx + 16, sy + 14], radius: rp, role: 'accent', paint: 'fill', tone: 'deep' },
  )
  // Photometric transit dip curve below
  const depth = 10 + radiusRatio * 7.5
  const curve = Array.from({ length: 80 }, (_, i): Point => {
    const x = 32 + (256 * i) / 79
    const u = abs(x - 160) / 52
    const dip = u < 0.72 ? depth : u < 1.05 ? depth * 0.5 * (1 + cos(((u - 0.72) / 0.33) * PI)) : 0
    return [x, 154 + dip]
  })
  marks.push(strokeLine([[28, 154], [292, 154]], 'guide', { stroke: 'hairline' }))
  marks.push(strokeLine(curve, 'accent'))
  return marks
}

// 11. Five Lagrange Points & Trojan Tadpole Orbits
function lagrangeStabilityMap(orbits: number): Mark[] {
  const marks: Mark[] = []
  const cx = 152
  const cy = 120
  const R = 78
  // Primary (left) & Secondary body (right on orbital circle)
  marks.push(
    { kind: 'circle', center: [cx, cy], radius: R, role: 'guide', stroke: 'hairline', dash: 'dashed' },
    { kind: 'circle', center: [cx - 10, cy], radius: 13, role: 'ink', paint: 'fill', tone: 'deep' },
    { kind: 'circle', center: [cx + R, cy], radius: 6, role: 'ink', paint: 'fill', tone: 'shade' },
  )
  // L1, L2, L3 collinear + L4, L5 equilateral trojan points
  const lPts: Point[] = [
    [cx + R - 20, cy],
    [cx + R + 20, cy],
    [cx - R, cy],
    [cx + R * cos(-PI / 3), cy + R * sin(-PI / 3)],
    [cx + R * cos(PI / 3), cy + R * sin(PI / 3)],
  ]
  for (const pt of lPts) marks.push(dotMark(pt, 3.2, 'accent', 'deep'))
  // Trojan tadpole libration contours around L4 and L5
  for (const s of [-1, 1] as const) {
    for (let k = 1; k <= orbits; k++) {
      const span = 0.22 + k * 0.14
      const thick = 5 + k * 3.8
      const tadpole = Array.from({ length: 36 }, (_, i): Point => {
        const t = (tau * i) / 36
        const a = s * (PI / 3) + span * cos(t)
        const r = R + thick * sin(t) * (1 - 0.25 * cos(t))
        return clampPoint([cx + r * cos(a), cy + r * sin(a)])
      })
      marks.push(strokeLine(tadpole, k === 1 ? 'accent' : 'ink', { closed: true, stroke: 'hairline' }))
    }
  }
  return marks
}

// 12. Spherical Oort Cloud Halo & Inner Ecliptic
function oortCloudShell(comets: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  // Outer spherical Oort halo boundary + Hills inner disk
  marks.push(
    { kind: 'circle', center: [cx, cy], radius: 96, role: 'ink', paint: 'fill', tone: 'mist' },
    { kind: 'circle', center: [cx, cy], radius: 96, role: 'guide', stroke: 'hairline', dash: 'dotted' },
  )
  for (let i = 0; i < 4; i++) {
    const r = 18 + i * 11
    const ecl = Array.from({ length: 40 }, (_, j): Point => [cx + r * cos((tau * j) / 40), cy + r * 0.32 * sin((tau * j) / 40)])
    marks.push(strokeLine(ecl, i === 3 ? 'accent' : 'ink', { closed: true, stroke: 'hairline' }))
  }
  marks.push(dotMark([cx, cy], 3.5, 'accent', 'deep'))
  // Distributed icy planetesimals on spherical shell + high-eccentricity comet dive
  for (let i = 0; i < comets; i++) {
    const r = 58 + 35 * sqrt(((i * 0.6180339) % 1))
    const a = i * 2.3999632
    marks.push(dotMark([cx + r * cos(a), cy + r * sin(a)], i % 4 === 0 ? 1.8 : 1.0, i % 4 === 0 ? 'accent' : 'ink', 'deep'))
  }
  // Long-period plunging comet orbit
  const plunge = Array.from({ length: 44 }, (_, i): Point => {
    const a = (tau * i) / 44
    return clampPoint([cx - 38 + 54 * cos(a), cy - 20 + 18 * sin(a)])
  })
  marks.push(strokeLine(plunge, 'accent', { closed: true, stroke: 'fine', dash: 'dashed' }))
  return marks
}

// 13. Bussard Interstellar Ramjet Magnetic Scoop
function bussardRamjet(fieldLines: number): Mark[] {
  const marks: Mark[] = []
  const cy = 120
  // Parabolic electromagnetic hydrogen intake funnel opening left
  for (let i = -fieldLines; i <= fieldLines; i++) {
    if (i === 0) continue
    const f = i / fieldLines
    const pts = Array.from({ length: 28 }, (_, j): Point => {
      const t = j / 27
      const x = 22 + 136 * t
      const y = cy + f * (96 * (1 - t) ** 1.45 + 6)
      return clampPoint([x, y])
    })
    marks.push(strokeLine(pts, abs(i) === fieldLines ? 'accent' : 'ink', { stroke: abs(i) === fieldLines ? 'fine' : 'hairline' }))
  }
  // Fusion reactor core spine + radiator fins + relativistic exhaust plume
  const hull: Point[] = [[156, cy - 10], [238, cy - 14], [250, cy], [238, cy + 14], [156, cy + 10]]
  marks.push(polyFill(hull, 'ink', 'shade'), strokeLine(hull, 'ink', { closed: true }))
  marks.push(
    ...variableRibbon((t) => [248 + 52 * t, cy], (t) => 6 + 18 * t, 'accent', { steps: 12, tone: 'wash' }),
    strokeLine([[248, cy], [302, cy]], 'accent', { stroke: 'fine' }),
  )
  return marks
}

// 14. Solar Sail Heliogyro Petal Craft
function solarSailHeliogyro(petals: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  // gossamer tensioned sail blades around central payload hub
  for (let i = 0; i < petals; i++) {
    const a = (tau * i) / petals - PI / 2
    const da = (tau / petals) * 0.36
    const blade: Point[] = [
      [cx + 14 * cos(a - da * 0.4), cy + 14 * sin(a - da * 0.4)],
      [cx + 96 * cos(a - da * 0.7), cy + 96 * sin(a - da * 0.7)],
      [cx + 102 * cos(a), cy + 102 * sin(a)],
      [cx + 96 * cos(a + da * 0.7), cy + 96 * sin(a + da * 0.7)],
      [cx + 14 * cos(a + da * 0.4), cy + 14 * sin(a + da * 0.4)],
    ]
    marks.push(polyFill(blade, i % 2 === 0 ? 'accent' : 'ink', i % 2 === 0 ? 'wash' : 'mist'))
    marks.push(strokeLine(blade, 'ink', { closed: true, stroke: 'fine' }))
    // Carbon boom mast + ripstop tension ribs
    marks.push(strokeLine([[cx, cy], [cx + 102 * cos(a), cy + 102 * sin(a)]], 'accent', { stroke: 'hairline' }))
  }
  marks.push({ kind: 'circle', center: [cx, cy], radius: 14, role: 'ink', paint: 'fill', tone: 'shade' }, { kind: 'circle', center: [cx, cy], radius: 14, role: 'ink' })
  return marks
}

// 15. Generation Ship Multi-Ring Centrifuge Spindle
function generationShip(rings: number): Mark[] {
  const marks: Mark[] = []
  const cy = 120
  // Forward ablative ice-asteroid shield dome on left
  const shield: Point[] = [[30, cy], [48, cy - 42], [68, cy - 46], [68, cy + 46], [48, cy + 42]]
  marks.push(polyFill(shield, 'ink', 'shade'), closedSpline(shield, 'ink', { paint: 'stroke' }))
  // Central zero-G truss spine
  marks.push(strokeLine([[66, cy - 6], [262, cy - 6]], 'ink', { stroke: 'fine' }), strokeLine([[66, cy + 6], [262, cy + 6]], 'ink', { stroke: 'fine' }))
  // Counter-rotating habitat centrifuge drums
  for (let i = 0; i < rings; i++) {
    const x = 96 + (i * 124) / max(1, rings - 1)
    const rx = 12
    const ry = 56 - i * 4
    const pts = Array.from({ length: 36 }, (_, j): Point => [x + rx * cos((tau * j) / 36), cy + ry * sin((tau * j) / 36)])
    marks.push(polyFill(pts, i % 2 === 0 ? 'accent' : 'ink', 'wash'), strokeLine(pts, i % 2 === 0 ? 'accent' : 'ink', { closed: true, stroke: 'fine' }))
    marks.push(strokeLine([[x, cy - ry], [x, cy + ry]], 'ink', { stroke: 'hairline' }))
  }
  // Aft fusion drive bell & exhaust
  const bell: Point[] = [[254, cy - 10], [284, cy - 24], [284, cy + 24], [254, cy + 10]]
  marks.push(polyFill(bell, 'ink', 'wash'), strokeLine(bell, 'ink', { closed: true }))
  marks.push(strokeLine([[284, cy], [306, cy]], 'accent', { emphasis: true }))
  return marks
}

// 16. Lunar Electromagnetic Mass Driver Track
function orbitalMassDriver(coils: number): Mark[] {
  const marks: Mark[] = []
  // Lunar curved surface horizon
  const lunar = Array.from({ length: 48 }, (_, i): Point => {
    const x = 18 + (284 * i) / 47
    return [x, 194 + 0.0009 * (x - 160) ** 2]
  })
  marks.push(polyFill([...lunar, [302, 224], [18, 224]], 'ink', 'wash'), strokeLine(lunar, 'ink'))
  // Inclined superconducting accelerator rails ascending right
  const x0 = 36
  const y0 = 196
  const x1 = 228
  const y1 = 104
  marks.push(strokeLine([[x0, y0], [x1, y1]], 'ink'), strokeLine([[x0 + 4, y0 + 8], [x1 + 4, y1 + 8]], 'ink', { stroke: 'fine' }))
  for (let i = 0; i < coils; i++) {
    const t = i / max(1, coils - 1)
    const cx = x0 + (x1 - x0) * t
    const cy = y0 + (y1 - y0) * t
    marks.push(strokeLine([[cx - 4, cy - 8], [cx + 6, cy + 10]], i % 2 === 0 ? 'accent' : 'ink', { stroke: 'fine' }))
  }
  // Launched payload ballistic trajectory arc into orbit
  const arc = Array.from({ length: 32 }, (_, i): Point => {
    const t = i / 31
    return clampPoint([x1 + 74 * t, y1 - 36 * t + 14 * t * t])
  })
  marks.push(strokeLine(arc, 'accent', { dash: 'dashed' }), dotMark(arc[14], 3.5, 'accent', 'deep'))
  return marks
}

// 17. Momentum-Exchange Orbital Rotovator Skyhook
function spaceTetherRotovator(ticks: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 112
  const r = 68
  // Cycloid path of grappling tip kissing upper atmosphere
  const cycloid = Array.from({ length: 72 }, (_, i): Point => {
    const t = -PI + (tau * i) / 71
    return clampPoint([cx + 42 * t + 52 * sin(t), 124 - 56 * cos(t)])
  })
  marks.push(strokeLine(cycloid, 'accent', { stroke: 'fine', dash: 'dashed' }))
  // Rotating tether arm & counterweight + orbital hub
  marks.push(
    { kind: 'circle', center: [cx, cy], radius: r, role: 'guide', stroke: 'hairline', dash: 'dotted' },
    strokeLine([[cx - r * 0.72, cy - r * 0.68], [cx + r * 0.72, cy + r * 0.68]], 'ink'),
    dotMark([cx, cy], 5, 'ink', 'deep'),
    dotMark([cx - r * 0.72, cy - r * 0.68], 4, 'ink', 'shade'),
    dotMark([cx + r * 0.72, cy + r * 0.68], 4, 'accent', 'deep'),
  )
  for (let i = 1; i <= ticks; i++) {
    const a = (tau * i) / ticks
    marks.push(strokeLine([[cx + (r - 5) * cos(a), cy + (r - 5) * sin(a)], [cx + (r + 5) * cos(a), cy + (r + 5) * sin(a)]], 'ink', { stroke: 'hairline' }))
  }
  // Atmospheric limb below
  marks.push(strokeLine([[24, 194], [296, 194]], 'ink', { stroke: 'fine' }))
  return marks
}

// 18. Saturnian Shepherd Moon Ring Gap Wakes
function planetaryRingShepherd(waves: number): Mark[] {
  const marks: Mark[] = []
  const cy = 120
  // Parallel ringlet streams above and below the cleared Encke-like gap
  for (let i = 0; i < 6; i++) {
    const offset = 22 + i * 13
    for (const s of [-1, 1] as const) {
      const pts = Array.from({ length: 72 }, (_, j): Point => {
        const x = 22 + (276 * j) / 71
        // Trailing scalloped gravitational wake behind the shepherd moon!
        const wakeX = s < 0 ? x - 160 : 160 - x
        const amp = i === 0 && wakeX > 0 ? 7.5 * exp(-wakeX / 95) * sin((wakeX / 24) * waves * 0.5) : 0
        return clampPoint([x, cy + s * offset + amp])
      })
      marks.push(strokeLine(pts, i === 0 ? 'accent' : 'ink', { stroke: i === 0 ? 'fine' : 'hairline' }))
    }
  }
  // Shepherd moonlet orbiting inside the cleared gap
  marks.push(
    { kind: 'circle', center: [160, cy], radius: 10, role: 'ink', paint: 'fill', tone: 'shade' },
    { kind: 'circle', center: [160, cy], radius: 10, role: 'accent', stroke: 'fine' },
  )
  return marks
}

// 19. Kardashev Matrioshka Nested Dyson Brain Shells
function matrioshkaBrain(shells: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  // Nested cutaway computational shells radiating waste heat outward
  for (let i = shells; i >= 1; i--) {
    const r = 16 + (i * 80) / shells
    // 270-degree cutaway arc exposing inner shells
    const pts = Array.from({ length: 48 }, (_, j): Point => {
      const a = 0.25 + ((1.5 * PI) * j) / 47
      return [cx + r * cos(a), cy + r * sin(a)]
    })
    marks.push(strokeLine(pts, i === 1 || i === shells ? 'accent' : 'ink', { stroke: i === shells ? undefined : 'fine' }))
    // Cutaway radial edge ticks
    marks.push(
      strokeLine([[cx + r * cos(0.25), cy + r * sin(0.25)], [cx + (r - 8) * cos(0.25), cy + (r - 8) * sin(0.25)]], 'ink', { stroke: 'hairline' }),
      strokeLine([[cx + r * cos(0.25 + 1.5 * PI), cy + r * sin(0.25 + 1.5 * PI)], [cx + (r - 8) * cos(0.25 + 1.5 * PI), cy + (r - 8) * sin(0.25 + 1.5 * PI)]], 'ink', { stroke: 'hairline' }),
    )
  }
  // Central stellar energy core + radiant data bus beams
  marks.push({ kind: 'circle', center: [cx, cy], radius: 11, role: 'accent', paint: 'fill', tone: 'deep' })
  for (let k = 0; k < 6; k++) {
    const a = -0.25 - (k * 0.22)
    marks.push(strokeLine([[cx + 14 * cos(a), cy + 14 * sin(a)], [cx + 96 * cos(a), cy + 96 * sin(a)]], 'accent', { stroke: 'hairline', dash: 'dotted' }))
  }
  return marks
}

// 20. Tidally Locked Eyeball Exoplanet
function eyeballExoplanet(rings: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  const R = 84
  // Ice-covered nightside globe
  marks.push(
    { kind: 'circle', center: [cx, cy], radius: R, role: 'ink', paint: 'fill', tone: 'wash' },
    { kind: 'circle', center: [cx, cy], radius: R, role: 'ink' },
  )
  // Sub-stellar open ocean "iris" + atmospheric cyclone bands
  for (let i = 1; i <= rings; i++) {
    const r = (i * 58) / rings
    marks.push({
      kind: 'circle',
      center: [cx - 14 + i * 2, cy],
      radius: r,
      role: i <= 2 ? 'accent' : 'ink',
      stroke: i === 2 ? 'fine' : 'hairline',
      dash: i === rings ? 'dashed' : undefined,
    })
  }
  marks.push({ kind: 'circle', center: [cx - 14, cy], radius: 14, role: 'accent', paint: 'fill', tone: 'shade' })
  // Incoming stellar insolation rays from left
  for (let k = -2; k <= 2; k++) {
    marks.push(strokeLine([[24, cy + k * 28], [62, cy + k * 28]], 'accent', { stroke: 'hairline' }))
  }
  return marks
}

// 21. Asteroid Tether Mining Refinery Rig
function asteroidMiningRig(anchors: number): Mark[] {
  const marks: Mark[] = []
  // Faceted irregular carbonaceous asteroid body
  const rock: Point[] = [
    [94, 114], [128, 92], [182, 94], [224, 116], [234, 152], [204, 186], [148, 194], [102, 176], [84, 146],
  ]
  marks.push(polyFill(rock, 'ink', 'shade'), strokeLine(rock, 'ink', { closed: true }))
  // Surface craters
  marks.push(
    { kind: 'circle', center: [132, 144], radius: 14, role: 'ink', stroke: 'hairline' },
    { kind: 'circle', center: [186, 134], radius: 10, role: 'ink', stroke: 'hairline' },
  )
  // Anchored orbital refinery ring + drill shaft + radial harpoon tethers
  const rig: Point[] = [[134, 34], [186, 34], [192, 54], [128, 54]]
  marks.push(polyFill(rig, 'accent', 'wash'), strokeLine(rig, 'accent', { closed: true, stroke: 'fine' }))
  marks.push(strokeLine([[160, 54], [160, 148]], 'accent', { emphasis: true }))
  for (let i = 0; i < anchors; i++) {
    const idx = Math.floor((i * rock.length) / anchors) % rock.length
    marks.push(strokeLine([[160, 46], rock[idx]], 'ink', { stroke: 'hairline', dash: 'dashed' }))
    marks.push(dotMark(rock[idx], 2.4, 'accent', 'deep'))
  }
  return marks
}

// 22. Venus Cloud-City Aerostat Habitat
function venusAerostat(ribs: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 96
  // Lenticular buoyant geodesic envelope
  const hull = Array.from({ length: 56 }, (_, i): Point => {
    const a = (tau * i) / 56
    return [cx + 98 * cos(a), cy + 44 * sin(a)]
  })
  marks.push(polyFill(hull, 'ink', 'wash'), strokeLine(hull, 'ink', { closed: true }))
  for (let i = 1; i < ribs; i++) {
    const f = -1 + (2 * i) / ribs
    const pts = Array.from({ length: 24 }, (_, j): Point => {
      const t = -1 + (2 * j) / 23
      return [cx + 98 * f * sqrt(max(0, 1 - t * t)), cy + 44 * t]
    })
    marks.push(strokeLine(pts, 'ink', { stroke: 'hairline' }))
  }
  // Underslung suspended pressurized gondola + solar arrays + atmospheric cloud strata
  const gondola: Point[] = [[132, 152], [188, 152], [178, 174], [142, 174]]
  marks.push(polyFill(gondola, 'accent', 'shade'), strokeLine(gondola, 'ink', { closed: true, stroke: 'fine' }))
  marks.push(
    strokeLine([[110, 134], [136, 152]], 'ink', { stroke: 'hairline' }),
    strokeLine([[210, 134], [184, 152]], 'ink', { stroke: 'hairline' }),
    strokeLine([[24, 198], [296, 198]], 'guide', { stroke: 'hairline', dash: 'dashed' }),
    strokeLine([[48, 212], [272, 212]], 'guide', { stroke: 'hairline', dash: 'dotted' }),
  )
  return marks
}

// 23. Europa Subsurface Ocean Cryobot Probe
function europaCryobot(pings: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  // Thick ice crust layer at top + melt-column umbilical tether
  const ice: Point[] = [[24, 24], [296, 24], [296, 108], [174, 108], [166, 94], [154, 94], [146, 108], [24, 108]]
  marks.push(polyFill(ice, 'ink', 'wash'), strokeLine(ice, 'ink', { closed: true, stroke: 'fine' }))
  marks.push(strokeLine([[cx, 24], [cx, 128]], 'accent', { stroke: 'hairline', dash: 'dashed' }))
  // Hydrobot probe emerging into dark subsurface ocean
  const probe: Point[] = [[cx, 118], [cx + 12, 134], [cx + 8, 152], [cx - 8, 152], [cx - 12, 134]]
  marks.push(polyFill(probe, 'accent', 'deep'), strokeLine(probe, 'ink', { closed: true }))
  // Downward active sonar fan arcs probing seafloor vents
  for (let i = 1; i <= pings; i++) {
    const r = 14 + i * 13
    const arc = Array.from({ length: 24 }, (_, j): Point => {
      const a = PI * 0.25 + (PI * 0.5 * j) / 23
      return clampPoint([cx + r * cos(a), 152 + r * sin(a)])
    })
    marks.push(strokeLine(arc, i % 2 === 0 ? 'accent' : 'ink', { stroke: 'hairline' }))
  }
  return marks
}

// 24. Relativistic Starfield Aberration Headlight Cone
function relativisticAberration(betaSteps: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  const beta = 0.25 + betaSteps * 0.1
  // Forward Lorentz-beamed starlight rays compressing toward velocity vector (+x)
  for (let i = 0; i < 24; i++) {
    const th0 = (tau * i) / 24
    const cosTh = (cos(th0) + beta) / (1 + beta * cos(th0))
    const sinTh = (sqrt(1 - beta * beta) * sin(th0)) / (1 + beta * cos(th0))
    const p1 = clampPoint([cx + 96 * cosTh, cy + 96 * sinTh])
    const p0 = clampPoint([cx + 18 * cosTh, cy + 18 * sinTh])
    marks.push(strokeLine([p0, p1], cosTh > 0.5 ? 'accent' : 'ink', { stroke: cosTh > 0.5 ? 'fine' : 'hairline' }))
    marks.push(dotMark(p1, cosTh > 0.5 ? 2.4 : 1.3, cosTh > 0.5 ? 'accent' : 'ink', 'deep'))
  }
  marks.push({ kind: 'circle', center: [cx, cy], radius: 96, role: 'guide', stroke: 'hairline', dash: 'dotted' })
  marks.push(dotMark([cx, cy], 3.5, 'ink', 'deep'))
  return marks
}

// 25. Hawking Radiation Event-Horizon Virtual Pairs
function hawkingHorizonPairs(pairs: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 224
  const R = 114
  // Curved black hole event horizon dome at bottom
  const horizon = Array.from({ length: 56 }, (_, i): Point => {
    const a = PI + (PI * i) / 55
    return clampPoint([cx + R * 1.15 * cos(a), cy + R * sin(a)])
  })
  marks.push(polyFill([...horizon, [292, 224], [28, 224]], 'ink', 'shade'), strokeLine(horizon, 'ink'))
  // Virtual particle-antiparticle loops splitting at horizon: one escapes as Hawking photon, partner falls inside
  for (let i = 0; i < pairs; i++) {
    const a = PI * 1.2 + (PI * 0.6 * i) / max(1, pairs - 1)
    const ox = cx + (R * 1.15 + 4) * cos(a)
    const oy = cy + (R + 4) * sin(a)
    const esc = clampPoint([ox + 68 * cos(a), oy + 68 * sin(a)])
    const fall = clampPoint([ox - 42 * cos(a), oy - 42 * sin(a)])
    marks.push(
      cubicSpline([[ox, oy], [ox + 26 * cos(a + 0.35), oy + 26 * sin(a + 0.35)], esc], 'accent', { stroke: 'fine' }),
      cubicSpline([[ox, oy], [ox - 18 * cos(a - 0.35), oy - 18 * sin(a - 0.35)], fall], 'ink', { stroke: 'hairline', dash: 'dashed' }),
      dotMark(esc, 2.8, 'accent', 'deep'),
      dotMark(fall, 2.0, 'ink', 'shade'),
    )
  }
  return marks
}

export const SCIFI_COSMOS_STUDIES: readonly Study[] = [
  cosmosStudy('dyson-ring-hab', 'Ringworld megastructure', 'Illustration', ['megastructures', 'orbital'], ['Niven ringworld', 'shadow squares', 'stellar ring'], 'A colossal stellar-scale ring habitat encircled by inner day-night shadow squares.', 'Tilted orthographic 3D projection of a concentric ring ribbon and inner occulting squares.', ['Shadow squares', 6, 10, 16], dysonRingHab),
  cosmosStudy('o-neill-cylinder', 'O’Neill cylinder colony', 'Illustration', ['megastructures', 'aerospace'], ['Island Three', 'cylinder habitat', 'space colony'], 'A rotating cylindrical space settlement with alternating land strips, solar windows and hinged mirrors.', '3D orthographic projection of a segmented cylinder with three aft reflection mirrors.', ['Hull ribs', 4, 7, 11], oNeillCylinder),
  cosmosStudy('shkadov-thruster', 'Shkadov stellar engine', 'Physics', ['megastructures', 'propulsion'], ['stellar engine', 'class A thruster', 'star mirror'], 'A hemispherical statite mirror reflecting half a star’s radiation pressure to accelerate the entire solar system.', 'Parabolic mirror shell reflecting radial stellar rays into a collimated thrust beam.', ['Reflected rays', 5, 8, 12], shkadovThruster, 'math-derived'),
  cosmosStudy('penrose-ergosphere', 'Penrose ergosphere process', 'Physics', ['relativity', 'black-holes'], ['ergosphere extraction', 'Kerr frame dragging', 'Penrose process'], 'A particle entering a rotating black hole’s oblate ergosphere splits so one fragment escapes with net extracted rotational energy.', 'Oblate static limit, spherical event horizon, frame-dragging contours and split geodesic trajectory.', ['Frame-drag rings', 3, 5, 8], penroseErgosphere),
  cosmosStudy('quasar-blazar-jet', 'Quasar blazar jet', 'Physics', ['black-holes', 'plasma'], ['active galactic nucleus', 'AGN blazar', 'relativistic jet'], 'A supermassive black hole torus launching twin magnetically collimated relativistic plasma jets with shock knots.', 'Tilted accretion torus with bi-polar helical flux tubes and periodic shock nodes.', ['Shock knots', 3, 5, 8], quasarBlazarJet),
  cosmosStudy('neutron-star-magnetar', 'Magnetar twisted fields', 'Physics', ['magnetism', 'plasma'], ['magnetar starquake', 'neutron star field', 'super-magnetic star'], 'A crust-fractured magnetar threading twisted multipolar magnetic flux bundles through its magnetosphere.', 'Twisted dipole field equations r = R sin²θ with shear angle modulation.', ['Flux bundles', 3, 5, 8], magnetarField, 'math-derived'),
  cosmosStudy('white-dwarf-accretion', 'Roche-lobe accretion stream', 'Physics', ['binary-stars', 'orbital'], ['cataclysmic variable', 'mass transfer', 'accretion hot spot'], 'A teardrop donor star overflowing its Roche lobe into a ballistic plasma stream feeding a white dwarf accretion disk.', 'Roche-distorted donor contour, L1 ballistic stream ribbon and elliptical Keplerian disk.', ['Disk rings', 4, 6, 9], whiteDwarfAccretion),
  cosmosStudy('gravitational-wave-strain', 'Gravitational-wave strain (plus / cross)', 'Physics', ['relativity', 'waves'], ['quadrupole strain', 'plus cross polarization', 'LIGO strain ring'], 'Quadrupole tidal deformation of a ring of free-falling test masses under plus (+) and cross (×) gravitational waves.', 'Orthogonal tidal strain ellipses rx = r(1+h), ry = r(1−h) at 0° and 45°.', ['Phase frames', 3, 5, 7], gravitationalWaveStrain, 'math-derived'),
  cosmosStudy('cosmic-web-filaments', 'Cosmic web dark-matter filaments', 'Physics', ['cosmology', 'networks'], ['large-scale structure', 'supercluster filaments', 'dark matter web'], 'Interconnected dark-matter filaments bridging galaxy supercluster nodes around vast cosmic voids.', 'Proximity filament graph over quasi-random supercluster halo coordinates.', ['Halo nodes', 18, 28, 42], cosmicWebFilaments, 'topology'),
  cosmosStudy('exoplanet-transit-curve', 'Exoplanet transit photometry', 'Physics', ['exoplanets', 'astronomy'], ['transit light curve', 'Kepler photometry', 'planetary transit'], 'An exoplanet crossing its host star’s disk paired with the corresponding fractional flux dip below.', 'Circular occultation chord and trapezoidal limb-darkened photometric transit curve.', ['Planet radius', 2, 4, 7], exoplanetTransit, 'math-derived'),
  cosmosStudy('lagrange-stability-map', 'Lagrange points & Trojan orbits', 'Physics', ['orbital', 'mechanics'], ['L1 L2 L3 L4 L5', 'Trojan tadpole orbit', 'three-body stability'], 'The five gravitational equilibrium points of a two-body system with libration tadpole contours around L4 and L5.', 'Equilateral L4/L5 stability wells and collinear L1–L3 points along the orbital circle.', ['Tadpole contours', 2, 3, 5], lagrangeStabilityMap, 'math-derived'),
  cosmosStudy('oort-cloud-shell', 'Oort cloud spherical halo', 'Physics', ['astronomy', 'orbital'], ['cometary halo', 'Oort shell', 'long-period comet'], 'A spherical reservoir of icy planetesimals enveloping the inner planetary ecliptic with a plunging comet orbit.', 'Phyllotaxis-distributed spherical halo around projected inner ecliptic ellipses.', ['Comet bodies', 24, 44, 72], oortCloudShell),
  cosmosStudy('bussard-ramjet-scoop', 'Bussard interstellar ramjet', 'Illustration', ['propulsion', 'aerospace'], ['fusion ramjet', 'magnetic hydrogen scoop', 'interstellar drive'], 'A kilometer-scale parabolic magnetic funnel collecting interstellar hydrogen to fuel an axial fusion engine.', 'Power-law converging magnetic intake streamlines terminating in an axial reactor plume.', ['Scoop field lines', 3, 5, 8], bussardRamjet),
  cosmosStudy('solar-sail-heliogyro', 'Solar sail heliogyro', 'Illustration', ['propulsion', 'aerospace'], ['photonic sail', 'light sail', 'heliogyro craft'], 'Spin-stabilized gossamer reflective sail blades propelled continuously by solar radiation pressure.', 'N-fold symmetric reflective sail petals anchored to a central avionics hub.', ['Sail petals', 4, 6, 10], solarSailHeliogyro, 'math-derived'),
  cosmosStudy('generation-ship-spindle', 'Generation ship centrifuge', 'Illustration', ['megastructures', 'aerospace'], ['interstellar ark', 'centrifuge starship', 'colony ship'], 'A multi-century interstellar vessel shielded by an ablative ice dome with counter-rotating gravity drums.', 'Longitudinal truss spine carrying counter-rotating elliptical habitat cylinders.', ['Centrifuge rings', 3, 4, 6], generationShip),
  cosmosStudy('orbital-mass-driver', 'Lunar mass-driver launcher', 'Illustration', ['propulsion', 'aerospace'], ['electromagnetic catapult', 'coilgun launcher', 'lunar rail'], 'A surface-mounted electromagnetic coilgun accelerating cargo canisters directly into lunar transfer orbit.', 'Inclined linear accelerator rails with spaced drive coils and ballistic tangent arc.', ['Drive coils', 6, 10, 16], orbitalMassDriver),
  cosmosStudy('space-tether-rotovator', 'Orbital rotovator skyhook', 'Physics', ['orbital', 'aerospace'], ['momentum exchange tether', 'orbital skyhook', 'cycloid tether'], 'A spinning orbital tether whose lower grapple tip traces a cycloid that briefly matches suborbital spacecraft velocity.', 'Rotating tether diameter inscribed inside a cycloid tip-velocity locus.', ['Phase ticks', 8, 12, 20], spaceTetherRotovator, 'math-derived'),
  cosmosStudy('planetary-ring-shepherd', 'Shepherd-moon ring wakes', 'Physics', ['planetary', 'waves'], ['Encke gap', 'Prometheus wakes', 'ringlet density waves'], 'A small shepherd moon clearing a planetary ring gap and exciting scalloped gravitational density wakes along both edges.', 'Exponentially damped sinusoidal trailing density wakes excited by a gap moonlet.', ['Wake ripples', 4, 7, 12], planetaryRingShepherd, 'math-derived'),
  cosmosStudy('kardashev-matrioshka', 'Matrioshka Dyson brain', 'Illustration', ['megastructures', 'computing'], ['Kardashev Type II', 'nested Dyson spheres', 'stellar computer'], 'Concentric cutaway computational Dyson shells cascading stellar energy from hot inner cores to cold outer layers.', 'Concentric 270° cutaway shells around a central stellar power source.', ['Compute shells', 4, 6, 9], matrioshkaBrain),
  cosmosStudy('tidally-locked-eyeball', 'Tidally locked eyeball planet', 'Physics', ['exoplanets', 'planetary'], ['eyeball world', 'synchronous exoplanet', 'substellar ocean'], 'A synchronously rotating exoplanet with a permanent open substellar ocean ringed by global glacier ice.', 'Concentric thermal climate zones offset toward the substellar insolation axis.', ['Climate rings', 3, 5, 8], eyeballExoplanet),
  cosmosStudy('asteroid-mining-rig', 'Asteroid tether refinery', 'Illustration', ['aerospace', 'megastructures'], ['space mining', 'asteroid capture rig', 'orbital refinery'], 'A tethered orbital processing deck anchored via harpoon cables to a rotating carbonaceous asteroid.', 'Faceted asteroid polygon anchored to an overhead extraction rig and central drill column.', ['Anchor tethers', 3, 5, 7], asteroidMiningRig),
  cosmosStudy('venus-aerostat-habitat', 'Venusian aerostat cloud-city', 'Illustration', ['aerospace', 'architecture'], ['floating cloud city', 'HAVOC aerostat', 'buoyant habitat'], 'A lenticular breathable-air buoyant habitat floating at 50 km altitude in temperate upper-atmosphere cloud decks.', 'Geodesic lenticular envelope suspending a pressurized research gondola above cloud strata.', ['Hull meridians', 4, 7, 11], venusAerostat),
  cosmosStudy('europa-cryobot-probe', 'Europa ocean cryobot', 'Illustration', ['aerospace', 'robotics'], ['ice-penetrating probe', 'subsurface ocean sonar', 'cryobot hydrobot'], 'A nuclear melt-probe descending through kilometers of planetary ice crust and emitting sonar pings into the dark ocean.', 'Sectioned ice shell, umbilical melt channel and radial subsurface sonar arcs.', ['Sonar pings', 3, 5, 8], europaCryobot),
  cosmosStudy('relativistic-aberration', 'Relativistic headlight beaming', 'Physics', ['relativity', 'optics'], ['starfield aberration', 'Lorentz beaming', '0.9c warp view'], 'Aberration of light compressing an isotropic starfield into a forward blue-shifted cone as velocity approaches c.', 'Exact relativistic aberration cos θ′ = (cos θ + β)/(1 + β cos θ) across 24 directions.', ['Velocity β step', 1, 5, 7], relativisticAberration, 'math-derived'),
  cosmosStudy('hawking-horizon-pairs', 'Hawking radiation pairs', 'Physics', ['relativity', 'quantum'], ['event horizon evaporation', 'virtual particle pairs', 'Hawking photons'], 'Quantum vacuum fluctuations splitting across an event horizon so positive-energy quanta escape while partners fall inward.', 'Horizon arc with paired escaping solid trajectories and infalling dashed partner paths.', ['Virtual pairs', 3, 5, 8], hawkingHorizonPairs),
]
