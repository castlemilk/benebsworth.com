import type { Mark, Point, Study } from './definition'
import { clampPoint, cubicSpline, dotMark, polyFill, strokeLine } from './engraving'

const { PI, cos, sin, exp, abs, min, max } = Math
const tau = 2 * PI

function hudStudy(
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
    tags: ['scifi', 'futuristic', 'hud', ...tags],
    aliases,
    parameters: [{ key: 'detail', label, min: minV, max: maxV, step: 1, initial }],
    model: ({ detail }) => ({ marks: draw(detail) }),
  }
}

// 1. Flight-Director Artificial Horizon Pitch Ladder HUD
function artificialHorizonHud(bankStep: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  const roll = (bankStep - 3) * 0.16
  const rot = (x: number, y: number): Point => clampPoint([cx + x * cos(roll) - y * sin(roll), cy + x * sin(roll) + y * cos(roll)])
  // Horizon bar + graduated positive (solid) & negative (dashed) pitch rungs
  marks.push(strokeLine([rot(-96, 0), rot(-24, 0)], 'ink'), strokeLine([rot(24, 0), rot(96, 0)], 'ink'))
  for (let r = -3; r <= 3; r++) {
    if (r === 0) continue
    const y = r * 22
    const w = 44 - abs(r) * 4
    const dash = r > 0 ? 'dashed' : undefined
    marks.push(
      strokeLine([rot(-w, y), rot(-18, y), rot(-18, y + (r > 0 ? -5 : 5))], 'ink', { stroke: 'fine', dash }),
      strokeLine([rot(w, y), rot(18, y), rot(18, y + (r > 0 ? -5 : 5))], 'ink', { stroke: 'fine', dash }),
    )
  }
  // Fixed center aircraft boresight gull-wing + top roll bank scale arc
  marks.push(strokeLine([[cx - 20, cy], [cx - 8, cy], [cx, cy + 7], [cx + 8, cy], [cx + 20, cy]], 'accent', { emphasis: true }))
  const bankArc = Array.from({ length: 28 }, (_, i): Point => {
    const a = -PI * 0.78 + (PI * 0.56 * i) / 27
    return [cx + 94 * cos(a), cy + 94 * sin(a)]
  })
  marks.push(strokeLine(bankArc, 'guide', { stroke: 'hairline' }))
  return marks
}

// 2. Spacecraft 3-Axis Orbital Navball Gimbal
function orbitalNavball(pitchStep: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  const R = 82
  const shift = (pitchStep - 3) * 10
  marks.push(
    { kind: 'circle', center: [cx, cy], radius: R, role: 'ink', paint: 'fill', tone: 'mist' },
    { kind: 'circle', center: [cx, cy], radius: R, role: 'ink' },
  )
  // Latitude & longitude attitude sphere lines
  for (const dy of [-40, 0, 40]) {
    const y = cy + dy + shift * 0.4
    if (abs(y - cy) < R - 4) {
      const rx = Math.sqrt(R * R - (y - cy) * (y - cy))
      marks.push(strokeLine([[cx - rx, y], [cx + rx, y]], dy === 0 ? 'accent' : 'guide', { stroke: dy === 0 ? 'fine' : 'hairline' }))
    }
  }
  for (const rx of [26, 56]) {
    const pts = Array.from({ length: 36 }, (_, i): Point => [cx + rx * cos((tau * i) / 36), cy + R * sin((tau * i) / 36)])
    marks.push(strokeLine(pts, 'guide', { closed: true, stroke: 'hairline' }))
  }
  // Prograde attitude marker & center chevron
  const pro: Point = [cx + 26, cy - 22 + shift * 0.5]
  marks.push(
    { kind: 'circle', center: pro, radius: 8, role: 'accent', stroke: 'fine' },
    strokeLine([[pro[0] - 14, pro[1]], [pro[0] - 8, pro[1]]], 'accent', { stroke: 'fine' }),
    strokeLine([[pro[0] + 8, pro[1]], [pro[0] + 14, pro[1]]], 'accent', { stroke: 'fine' }),
    strokeLine([[pro[0], pro[1] - 14], [pro[0], pro[1] - 8]], 'accent', { stroke: 'fine' }),
  )
  return marks
}

// 3. Plan-Position Indicator (PPI) Radar Sweep
function radarPpiSweep(sweepStep: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  const R = 94
  for (const r of [24, 48, 72, R]) {
    marks.push({ kind: 'circle', center: [cx, cy], radius: r, role: r === R ? 'ink' : 'guide', stroke: r === R ? undefined : 'hairline' })
  }
  marks.push(strokeLine([[cx - R, cy], [cx + R, cy]], 'guide', { stroke: 'hairline' }), strokeLine([[cx, cy - R], [cx, cy + R]], 'guide', { stroke: 'hairline' }))
  // Sweeping phosphor persistence wedge
  const a0 = -0.6 + sweepStep * 0.55
  const wedge: Point[] = [[cx, cy], ...Array.from({ length: 16 }, (_, i): Point => [cx + R * cos(a0 - (0.65 * i) / 15), cy + R * sin(a0 - (0.65 * i) / 15)])]
  marks.push(polyFill(wedge, 'accent', 'wash'), strokeLine([[cx, cy], [cx + R * cos(a0), cy + R * sin(a0)]], 'accent', { emphasis: true }))
  // Tracked radar blips with velocity vectors
  for (const [bx, by, vx, vy] of [[202, 82, -10, 6], [118, 156, 12, -4], [194, 162, -6, -10], [116, 78, 8, 8]] as const) {
    marks.push(dotMark([bx, by], 3.2, 'accent', 'deep'), strokeLine([[bx, by], [bx + vx, by + vy]], 'accent', { stroke: 'hairline' }))
  }
  return marks
}

// 4. Passive Sonar Bearing-Time Waterfall
function sonarWaterfall(contacts: number): Mark[] {
  const marks: Mark[] = []
  const box: Point[] = [[36, 26], [284, 26], [284, 214], [36, 214]]
  marks.push(polyFill(box, 'ink', 'mist'), strokeLine(box, 'ink', { closed: true, stroke: 'fine' }))
  // Horizontal time strata
  for (let i = 1; i < 6; i++) {
    const y = 26 + (188 * i) / 6
    marks.push(strokeLine([[36, y], [284, y]], 'guide', { stroke: 'hairline', dash: 'dotted' }))
  }
  // Curved acoustic contact bearing-rate tracks descending in time
  for (let c = 0; c < contacts; c++) {
    const x0 = 64 + (192 * c) / max(1, contacts - 1)
    const pts = Array.from({ length: 32 }, (_, j): Point => {
      const t = j / 31
      return clampPoint([x0 + 28 * sin(t * PI * 1.4 + c * 1.1) + (c % 2 ? 18 : -18) * t, 30 + 180 * t])
    })
    marks.push(strokeLine(pts, c % 2 === 0 ? 'accent' : 'ink', { stroke: c === 0 ? undefined : 'fine' }))
    marks.push(dotMark(pts[0], 3, 'accent', 'deep'))
  }
  return marks
}

// 5. 3D Cascading RF Spectrum Waterfall
function spectrumWaterfall(slices: number): Mark[] {
  const marks: Mark[] = []
  for (let s = 0; s < slices; s++) {
    const f = s / max(1, slices - 1)
    const yBase = 48 + f * 158
    const pts = Array.from({ length: 72 }, (_, i): Point => {
      const u = i / 71
      const p1 = 36 * exp(-(((u - 0.28 - 0.04 * sin(f * 5)) / 0.045) ** 2))
      const p2 = 52 * exp(-(((u - 0.56) / 0.032) ** 2)) * (0.4 + 0.6 * sin(f * PI))
      const p3 = 24 * exp(-(((u - 0.78 + 0.05 * f) / 0.055) ** 2))
      const noise = 2.2 * sin(i * 1.7 + s * 2.3)
      return clampPoint([28 + 264 * u, yBase - p1 - p2 - p3 - noise])
    })
    marks.push(strokeLine(pts, s === slices - 1 ? 'accent' : 'ink', { stroke: s === slices - 1 ? 'fine' : 'hairline' }))
  }
  return marks
}

// 6. Equatorial Star-Chart Jump-Route Grid
function starChartGrid(jumps: number): Mark[] {
  const marks: Mark[] = []
  // Celestial RA/Dec grid
  for (let i = 0; i <= 6; i++) {
    const x = 32 + (256 * i) / 6
    marks.push(strokeLine([[x, 26], [x, 214]], 'guide', { stroke: 'hairline', dash: 'dotted' }))
  }
  for (let j = 0; j <= 4; j++) {
    const y = 26 + (188 * j) / 4
    marks.push(strokeLine([[32, y], [288, y]], 'guide', { stroke: 'hairline', dash: 'dotted' }))
  }
  const stars: Point[] = [[54, 174], [98, 122], [134, 62], [168, 134], [206, 86], [244, 152], [272, 64], [116, 186], [224, 194]]
  const route = stars.slice(0, min(stars.length, jumps + 1))
  marks.push(strokeLine(route, 'accent', { stroke: 'fine' }))
  for (let i = 0; i < stars.length; i++) {
    const s = stars[i]
    const onRoute = i < route.length
    if (onRoute) marks.push({ kind: 'circle', center: s, radius: 9, role: 'accent', stroke: 'hairline' })
    marks.push(dotMark(s, onRoute ? 3.2 : 1.8, onRoute ? 'accent' : 'ink', 'deep'))
  }
  return marks
}

// 7. Warp-Core Circular Telemetry Dial
function warpCoreTelemetry(segments: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  marks.push({ kind: 'circle', center: [cx, cy], radius: 34, role: 'accent', paint: 'fill', tone: 'wash' }, { kind: 'circle', center: [cx, cy], radius: 34, role: 'accent', stroke: 'fine' })
  for (let i = 0; i < segments; i++) {
    const a0 = -PI * 1.25 + (PI * 1.5 * i) / segments
    const a1 = a0 + (PI * 1.5) / segments - 0.05
    const r0 = 56
    const r1 = 84 + (i % 3 === 0 ? 8 : 0)
    const active = i < Math.round(segments * 0.72)
    const seg: Point[] = [
      [cx + r0 * cos(a0), cy + r0 * sin(a0)],
      [cx + r1 * cos(a0), cy + r1 * sin(a0)],
      [cx + r1 * cos(a1), cy + r1 * sin(a1)],
      [cx + r0 * cos(a1), cy + r0 * sin(a1)],
    ]
    marks.push(polyFill(seg, active ? 'accent' : 'ink', active ? 'shade' : 'mist'), strokeLine(seg, 'ink', { closed: true, stroke: 'hairline' }))
  }
  return marks
}

// 8. Synchronized Multi-Channel Bioscan Monitor
function bioscanMonitor(beats: number): Mark[] {
  const marks: Mark[] = []
  // Top: ECG QRS complex; Middle: arterial pressure wave; Bottom: neural alpha burst
  const ecg = Array.from({ length: 96 }, (_, i): Point => {
    const t = (i / 95) * beats
    const f = t - Math.floor(t)
    const qrs = 26 * exp(-(((f - 0.35) / 0.025) ** 2)) - 8 * exp(-(((f - 0.31) / 0.018) ** 2)) - 9 * exp(-(((f - 0.39) / 0.02) ** 2)) + 7 * exp(-(((f - 0.56) / 0.06) ** 2))
    return [24 + (272 * i) / 95, 64 - qrs]
  })
  const bp = Array.from({ length: 84 }, (_, i): Point => {
    const t = (i / 83) * beats * tau
    return [24 + (272 * i) / 83, 126 - 14 * sin(t) - 5 * sin(2 * t - 0.7)]
  })
  const eeg = Array.from({ length: 84 }, (_, i): Point => {
    const t = i / 83
    return [24 + 272 * t, 184 - 16 * sin(t * PI * 14) * (0.4 + 0.6 * sin(t * PI * 3))]
  })
  for (const y of [64, 126, 184]) marks.push(strokeLine([[24, y], [296, y]], 'guide', { stroke: 'hairline', dash: 'dotted' }))
  marks.push(strokeLine(ecg, 'accent', { stroke: 'fine' }), strokeLine(bp, 'ink', { stroke: 'fine' }), strokeLine(eeg, 'ink', { stroke: 'hairline' }))
  return marks
}

// 9. Ballistic Proportional-Navigation Intercept Plot
function ballisticIntercept(salvos: number): Mark[] {
  const marks: Mark[] = []
  // Incoming target trajectory from upper right
  const target = Array.from({ length: 40 }, (_, i): Point => {
    const t = i / 39
    return [290 - 210 * t, 36 + 52 * t + 74 * t * t]
  })
  marks.push(strokeLine(target, 'ink', { dash: 'dashed' }))
  // Intercept trajectories launched from lower-left defense site
  for (let i = 0; i < salvos; i++) {
    const idx = 14 + Math.floor((i * 18) / max(1, salvos - 1))
    const hit = target[idx]
    marks.push(
      cubicSpline([[38, 206], [88 + i * 14, 168 - i * 10], [hit[0] - 24, hit[1] + 24], hit], i === 0 ? 'accent' : 'ink', { stroke: i === 0 ? 'fine' : 'hairline' }),
      dotMark(hit, i === 0 ? 4 : 2.5, 'accent', 'deep'),
    )
  }
  marks.push(dotMark([38, 206], 4, 'ink', 'deep'))
  return marks
}

// 10. Inclined Satellite Orbital Ground Track
function orbitalGroundTrack(orbits: number): Mark[] {
  const marks: Mark[] = []
  // Equirectangular latitude/longitude reference frame
  marks.push(strokeLine([[24, 34], [296, 34], [296, 206], [24, 206]], 'ink', { closed: true, stroke: 'hairline' }))
  marks.push(strokeLine([[24, 120], [296, 120]], 'guide', { stroke: 'hairline', dash: 'dashed' }))
  for (let o = 0; o < orbits; o++) {
    const shift = o * 0.55
    const pts = Array.from({ length: 72 }, (_, i): Point => {
      const t = i / 71
      return [24 + 272 * t, 120 - 68 * sin(t * tau + shift)]
    })
    marks.push(strokeLine(pts, o === 0 ? 'accent' : 'ink', { stroke: o === 0 ? 'fine' : 'hairline' }))
    if (o === 0) marks.push(dotMark(pts[22], 3.8, 'accent', 'deep'))
  }
  return marks
}

// 11. Coaxial Spacecraft Docking Alignment Reticle
function dockingAlignmentReticle(offsetStep: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  const dx = (offsetStep - 3) * 10
  const dy = (3 - offsetStep) * 6
  // Fixed chaser camera bore reticle
  marks.push(
    { kind: 'circle', center: [cx, cy], radius: 86, role: 'ink', stroke: 'fine' },
    { kind: 'circle', center: [cx, cy], radius: 44, role: 'guide', stroke: 'hairline', dash: 'dashed' },
    strokeLine([[cx - 94, cy], [cx - 22, cy]], 'ink', { stroke: 'fine' }),
    strokeLine([[cx + 22, cy], [cx + 94, cy]], 'ink', { stroke: 'fine' }),
    strokeLine([[cx, cy - 94], [cx, cy - 22]], 'ink', { stroke: 'fine' }),
    strokeLine([[cx, cy + 22], [cx, cy + 94]], 'ink', { stroke: 'fine' }),
  )
  // Target station COAS cross drifting toward center lock
  const tx = cx + dx
  const ty = cy + dy
  marks.push(
    { kind: 'circle', center: [tx, ty], radius: 18, role: 'accent', paint: 'fill', tone: 'wash' },
    { kind: 'circle', center: [tx, ty], radius: 18, role: 'accent' },
    strokeLine([[tx - 26, ty], [tx + 26, ty]], 'accent', { stroke: 'fine' }),
    strokeLine([[tx, ty - 26], [tx, ty + 26]], 'accent', { stroke: 'fine' }),
  )
  return marks
}

// 12. Infrared Thermal Signature Isotherm Plume
function thermalIsotherm(levels: number): Mark[] {
  const marks: Mark[] = []
  const cx = 124
  const cy = 120
  for (let i = levels; i >= 1; i--) {
    const f = i / levels
    const pts = Array.from({ length: 48 }, (_, j): Point => {
      const a = (tau * j) / 48
      // Asymmetric swept exhaust heat plume extending right
      const stretch = cos(a) > 0 ? 1 + 1.25 * cos(a) : 1
      return clampPoint([cx + 68 * f * stretch * cos(a), cy + 54 * f * sin(a)])
    })
    marks.push(polyFill(pts, i <= 2 ? 'accent' : 'ink', i === 1 ? 'deep' : i === 2 ? 'shade' : 'mist'))
    marks.push(strokeLine(pts, i <= 2 ? 'accent' : 'ink', { closed: true, stroke: i <= 2 ? 'fine' : 'hairline' }))
  }
  return marks
}

// 13. Polyalphabetic Cryptographic Cipher Wheel
function cipherWheel(notches: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  for (const r of [94, 72, 48, 24]) {
    marks.push({ kind: 'circle', center: [cx, cy], radius: r, role: r === 72 ? 'accent' : 'ink', stroke: r === 94 ? undefined : 'fine' })
  }
  for (let i = 0; i < notches; i++) {
    const a = (tau * i) / notches
    marks.push(strokeLine([[cx + 72 * cos(a), cy + 72 * sin(a)], [cx + 94 * cos(a), cy + 94 * sin(a)]], 'ink', { stroke: 'hairline' }))
    const a2 = a + 0.25
    marks.push(strokeLine([[cx + 48 * cos(a2), cy + 48 * sin(a2)], [cx + 72 * cos(a2), cy + 72 * sin(a2)]], 'accent', { stroke: 'hairline' }))
  }
  // Scrambler wiring chords inside inner rotor
  for (let i = 0; i < 8; i++) {
    const a0 = (tau * i) / 8
    const a1 = (tau * ((i * 3 + 2) % 8)) / 8
    marks.push(cubicSpline([[cx + 48 * cos(a0), cy + 48 * sin(a0)], [cx, cy], [cx + 48 * cos(a1), cy + 48 * sin(a1)]], i < 3 ? 'accent' : 'guide', { stroke: 'hairline' }))
  }
  return marks
}

// 14. Three-Station Seismic Epicenter Triangulation
function seismicTriangulation(rings: number): Mark[] {
  const marks: Mark[] = []
  const epi: Point = [162, 118]
  const stations: Point[] = [[108, 80], [218, 86], [142, 168]]
  for (const st of stations) {
    const dist = Math.hypot(epi[0] - st[0], epi[1] - st[1])
    for (let k = 1; k <= rings; k++) {
      const r = (dist * k) / rings
      if (st[0] - r >= 8 && st[0] + r <= 312 && st[1] - r >= 8 && st[1] + r <= 232) {
        marks.push({
          kind: 'circle',
          center: st,
          radius: r,
          role: k === rings ? 'accent' : 'ink',
          stroke: k === rings ? 'fine' : 'hairline',
          dash: k === rings ? undefined : 'dotted',
        })
      }
    }
    marks.push(strokeLine([st, epi], 'guide', { stroke: 'hairline', dash: 'dashed' }))
    marks.push(dotMark(st, 3.8, 'ink', 'deep'))
  }
  marks.push(
    { kind: 'circle', center: epi, radius: 11, role: 'accent', paint: 'fill', tone: 'wash' },
    { kind: 'circle', center: epi, radius: 11, role: 'accent', stroke: 'fine' },
    dotMark(epi, 4, 'accent', 'deep'),
  )
  return marks
}

// 15. Gravimetric Anomaly Contour Mesh
function gravimetricAnomaly(lines: number): Mark[] {
  const marks: Mark[] = []
  const rows = lines + 4
  for (let r = 0; r < rows; r++) {
    const y0 = 38 + (164 * r) / (rows - 1)
    const pts = Array.from({ length: 48 }, (_, c): Point => {
      const x = 26 + (268 * c) / 47
      const d2 = ((x - 160) / 44) ** 2 + ((y0 - 118) / 36) ** 2
      const dip = 44 * exp(-d2 * 1.4)
      return clampPoint([x, y0 + dip])
    })
    marks.push(strokeLine(pts, r === Math.floor(rows / 2) ? 'accent' : 'ink', { stroke: 'hairline' }))
  }
  marks.push(dotMark([160, 162], 3.2, 'accent', 'deep'))
  return marks
}

// 16. Atmospheric Reentry Heating Corridor Envelope
function atmosphericEntryCorridor(paths: number): Mark[] {
  const marks: Mark[] = []
  // Axes
  marks.push(strokeLine([[34, 26], [34, 206], [292, 206]], 'ink', { stroke: 'fine' }))
  // Upper skip-out boundary & lower peak-G thermal limit envelope
  const upper = Array.from({ length: 32 }, (_, i): Point => [34 + (256 * i) / 31, 46 + 130 * Math.pow(i / 31, 1.55)])
  const lower = Array.from({ length: 32 }, (_, i): Point => [34 + (256 * i) / 31, 86 + 114 * Math.pow(i / 31, 1.2)])
  marks.push(polyFill([...upper, ...lower.slice().reverse()], 'accent', 'wash'))
  marks.push(strokeLine(upper, 'ink', { dash: 'dashed' }), strokeLine(lower, 'ink', { dash: 'dashed' }))
  for (let p = 0; p < paths; p++) {
    const f = (p + 1) / (paths + 1)
    const traj = upper.map((u, i): Point => [u[0], u[1] + (lower[i][1] - u[1]) * f + 6 * sin((i / 31) * PI * 3)])
    marks.push(strokeLine(traj, p === Math.floor(paths / 2) ? 'accent' : 'ink', { stroke: p === Math.floor(paths / 2) ? 'fine' : 'hairline' }))
  }
  return marks
}

// 17. Forward-Swept Starship Hull Deck Blueprint
function starshipDeckBlueprint(ribs: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const hull: Point[] = [
    [cx, 20], [cx + 22, 62], [cx + 42, 118], [cx + 98, 92], [cx + 112, 114],
    [cx + 68, 164], [cx + 44, 198], [cx + 26, 214], [cx - 26, 214], [cx - 44, 198],
    [cx - 68, 164], [cx - 112, 114], [cx - 98, 92], [cx - 42, 118], [cx - 22, 62],
  ]
  marks.push(polyFill(hull, 'ink', 'wash'), strokeLine(hull, 'ink', { closed: true }))
  // Central command bridge spine & twin warp nacelles
  marks.push(strokeLine([[cx, 22], [cx, 212]], 'accent', { stroke: 'hairline' }))
  for (let i = 1; i <= ribs; i++) {
    const y = 52 + (146 * i) / (ribs + 1)
    marks.push(strokeLine([[cx - 24, y], [cx + 24, y]], 'ink', { stroke: 'hairline' }))
  }
  for (const s of [-1, 1] as const) {
    marks.push(strokeLine([[cx + s * 86, 102], [cx + s * 64, 166]], 'accent', { stroke: 'fine' }))
  }
  return marks
}

// 18. Faceted Stealth Hypersonic Interceptor Blueprint
function deltaWingInterceptor(panels: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const airframe: Point[] = [
    [cx, 22], [cx + 20, 74], [cx + 114, 158], [cx + 88, 184], [cx + 34, 168],
    [cx + 22, 208], [cx, 194], [cx - 22, 208], [cx - 34, 168], [cx - 88, 184],
    [cx - 114, 158], [cx - 20, 74],
  ]
  marks.push(polyFill(airframe, 'ink', 'shade'), strokeLine(airframe, 'ink', { closed: true }))
  // Sawtooth radar-deflecting internal panel lines & cockpit canopy
  const canopy: Point[] = [[cx, 54], [cx + 9, 80], [cx, 106], [cx - 9, 80]]
  marks.push(polyFill(canopy, 'accent', 'deep'), strokeLine(canopy, 'accent', { closed: true, stroke: 'fine' }))
  for (let i = 1; i <= panels; i++) {
    const y = 92 + (78 * i) / (panels + 1)
    const w = 18 + i * 16
    marks.push(strokeLine([[cx - w, y + 10], [cx, y], [cx + w, y + 10]], 'ink', { stroke: 'hairline' }))
  }
  return marks
}

// 19. Penning-Malmberg Antimatter Magnetic Bottle
function antimatterBottle(coils: number): Mark[] {
  const marks: Mark[] = []
  const cy = 120
  // External superconducting mirror coils
  for (let i = 0; i < coils; i++) {
    const x = 52 + (216 * i) / max(1, coils - 1)
    const h = i === 0 || i === coils - 1 ? 66 : 54
    const coil: Point[] = [[x - 6, cy - h], [x + 6, cy - h], [x + 6, cy + h], [x - 6, cy + h]]
    marks.push(polyFill(coil, 'ink', 'wash'), strokeLine(coil, 'ink', { closed: true, stroke: 'fine' }))
  }
  // Pinched magnetic mirror bottle field lines confining suspended positron cloud
  for (let k = -3; k <= 3; k++) {
    const pts = Array.from({ length: 44 }, (_, i): Point => {
      const t = i / 43
      const pinch = 0.45 + 0.55 * sin(t * PI)
      return [34 + 252 * t, cy + k * 14 * pinch]
    })
    marks.push(strokeLine(pts, k === 0 ? 'accent' : 'ink', { stroke: 'hairline' }))
  }
  // Levitated antimatter core halo
  marks.push(
    { kind: 'circle', center: [160, cy], radius: 20, role: 'accent', paint: 'fill', tone: 'wash' },
    { kind: 'circle', center: [160, cy], radius: 9, role: 'accent', paint: 'fill', tone: 'deep' },
  )
  return marks
}

// 20. Deep-Space Optical Laser Comms Terminal
function laserCommsTerminal(rings: number): Mark[] {
  const marks: Mark[] = []
  // Gimbaled Cassegrain telescope barrel aiming upper-right
  const barrel: Point[] = [[64, 152], [156, 98], [184, 146], [92, 200]]
  marks.push(polyFill(barrel, 'ink', 'wash'), strokeLine(barrel, 'ink', { closed: true }))
  // Collimated optical laser beacon beam + expanding wavefront arcs
  marks.push(strokeLine([[170, 122], [292, 50]], 'accent', { emphasis: true }))
  for (let i = 1; i <= rings; i++) {
    const d = i * 22
    const cx = 170 + d * 0.86
    const cy = 122 - d * 0.5
    const r = 8 + i * 5
    const arc = Array.from({ length: 16 }, (_, j): Point => {
      const a = -0.52 - 0.65 + (1.3 * j) / 15
      return clampPoint([cx + r * cos(a), cy + r * sin(a)])
    })
    marks.push(strokeLine(arc, 'accent', { stroke: 'hairline' }))
  }
  return marks
}

// 21. Hexagonal Segmented Subspace Array Dish
function subspaceTransceiverDish(rings: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  const r = 17
  for (let q = -rings; q <= rings; q++) {
    for (let s = -rings; s <= rings; s++) {
      if (abs(q + s) > rings) continue
      const px = cx + r * 1.72 * (q + s * 0.5)
      const py = cy + r * 1.48 * s
      if (px < 26 || px > 294 || py < 26 || py > 214) continue
      const hex: Point[] = Array.from({ length: 6 }, (_, i) => [px + r * 0.9 * cos((tau * i) / 6 + PI / 6), py + r * 0.9 * sin((tau * i) / 6 + PI / 6)])
      const isCenter = q === 0 && s === 0
      marks.push(polyFill(hex, isCenter ? 'accent' : 'ink', isCenter ? 'deep' : (q + s) % 2 === 0 ? 'wash' : 'mist'))
      marks.push(strokeLine(hex, isCenter ? 'accent' : 'ink', { closed: true, stroke: 'hairline' }))
    }
  }
  return marks
}

// 22. Tactical Holographic Terrain Flight Corridor
function holoTerrainWireframe(slices: number): Mark[] {
  const marks: Mark[] = []
  for (let i = 0; i < slices; i++) {
    const f = i / max(1, slices - 1)
    const y0 = 66 + f * 136
    const pts = Array.from({ length: 44 }, (_, j): Point => {
      const u = j / 43
      const peakL = 42 * exp(-(((u - 0.24) / 0.14) ** 2))
      const peakR = 48 * exp(-(((u - 0.78) / 0.15) ** 2))
      return clampPoint([24 + 272 * u, y0 - (peakL + peakR) * (0.45 + 0.55 * sin(f * PI))])
    })
    marks.push(strokeLine(pts, 'ink', { stroke: 'hairline' }))
  }
  // Highlighted low-altitude canyon flight corridor path threading central valley
  marks.push(
    cubicSpline([[160, 206], [148, 152], [174, 108], [160, 34]], 'accent', { emphasis: true }),
    dotMark([160, 34], 3.5, 'accent', 'deep'),
  )
  return marks
}

// 23. Relativistic Proper-Time Lorentz Dilation Gauge
function chronoDilationGauge(gammaStep: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  // Outer coordinate-time clock ring & inner contracted proper-time ring
  marks.push(
    { kind: 'circle', center: [cx, cy], radius: 92, role: 'ink' },
    { kind: 'circle', center: [cx, cy], radius: 64, role: 'accent', stroke: 'fine' },
  )
  for (let i = 0; i < 12; i++) {
    const a = -PI / 2 + (tau * i) / 12
    marks.push(strokeLine([[cx + 80 * cos(a), cy + 80 * sin(a)], [cx + 92 * cos(a), cy + 92 * sin(a)]], 'ink', { stroke: 'fine' }))
  }
  // Coordinate hand vs dilated proper-time hand (1 / gamma)
  const aCoord = -PI / 2 + 2.4
  const aProper = -PI / 2 + 2.4 / (1 + gammaStep * 0.42)
  marks.push(
    strokeLine([[cx, cy], [cx + 76 * cos(aCoord), cy + 76 * sin(aCoord)]], 'ink', { emphasis: true }),
    strokeLine([[cx, cy], [cx + 54 * cos(aProper), cy + 54 * sin(aProper)]], 'accent', { emphasis: true }),
    dotMark([cx, cy], 4, 'accent', 'deep'),
  )
  return marks
}

// 24. Cryogenic Propellant Dome Tank with Anti-Slosh Baffles
function fuelSloshTank(baffles: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  // Spherical-dome cylindrical cryogenic pressure vessel
  const tank = Array.from({ length: 48 }, (_, i): Point => {
    const a = (tau * i) / 48
    return [cx + 68 * cos(a), 120 + 94 * sin(a)]
  })
  marks.push(polyFill(tank, 'ink', 'mist'), strokeLine(tank, 'ink', { closed: true }))
  // Liquid LOX fill level + slosh wave meniscus
  const fillY = 126
  const wave = Array.from({ length: 32 }, (_, i): Point => {
    const t = -1 + (2 * i) / 31
    return [cx + 66 * t, fillY + 6 * sin(t * PI * 2)]
  })
  marks.push(strokeLine(wave, 'accent', { emphasis: true }))
  // Horizontal ring anti-slosh baffles along inner wall
  for (let i = 0; i < baffles; i++) {
    const y = 66 + (108 * i) / max(1, baffles - 1)
    const halfW = 66 * Math.sqrt(max(0.05, 1 - ((y - 120) / 94) ** 2))
    marks.push(
      strokeLine([[cx - halfW, y], [cx - halfW + 18, y]], 'ink', { stroke: 'fine' }),
      strokeLine([[cx + halfW - 18, y], [cx + halfW, y]], 'ink', { stroke: 'fine' }),
    )
  }
  return marks
}

// 25. Multi-Pass Planetary Aerobraking Orbits
function aerobrakingShell(passes: number): Mark[] {
  const marks: Mark[] = []
  const cx = 86
  const cy = 120
  const rP = 32
  marks.push(
    { kind: 'circle', center: [cx, cy], radius: rP, role: 'ink', paint: 'fill', tone: 'shade' },
    { kind: 'circle', center: [cx, cy], radius: rP, role: 'ink' },
    { kind: 'circle', center: [cx, cy], radius: rP + 10, role: 'accent', stroke: 'hairline', dash: 'dashed' },
  )
  // Decaying eccentric apoapsis loops all sharing the periapsis dip inside upper atmosphere
  for (let i = 0; i < passes; i++) {
    const rx = 56 + ((passes - 1 - i) * 62) / max(1, passes - 1)
    const ry = 42 + ((passes - 1 - i) * 34) / max(1, passes - 1)
    const ocx = cx - rP - 6 + rx
    const pts = Array.from({ length: 56 }, (_, j): Point => [ocx + rx * cos((tau * j) / 56), cy + ry * sin((tau * j) / 56)])
    marks.push(strokeLine(pts, i === passes - 1 ? 'accent' : 'ink', { closed: true, stroke: i === passes - 1 ? 'fine' : 'hairline' }))
  }
  marks.push(dotMark([cx - rP - 6, cy], 3.5, 'accent', 'deep'))
  return marks
}

export const SCIFI_HUD_STUDIES: readonly Study[] = [
  hudStudy('artificial-horizon-hud', 'Flight-director pitch HUD', 'Illustration', ['avionics', 'aerospace'], ['artificial horizon', 'attitude indicator', 'cockpit ladder'], 'A collimated aircraft pitch-ladder HUD with bank-angle scale and fixed gull-wing boresight symbol.', 'Rotated pitch rungs (solid climb, dashed dive) around a fixed center attitude reference.', ['Bank roll', 0, 2, 6], artificialHorizonHud, 'math-derived'),
  hudStudy('orbital-navball-gimbal', 'Orbital 3-axis navball', 'Illustration', ['avionics', 'aerospace'], ['spacecraft navball', 'prograde indicator', 'attitude sphere'], 'A spherical spacecraft attitude indicator displaying horizon pitch, meridian grids and prograde vector lock.', 'Projected attitude sphere with moving pitch horizon and prograde reticle.', ['Pitch angle', 0, 3, 6], orbitalNavball, 'math-derived'),
  hudStudy('radar-ppi-sweep', 'Radar PPI sweep scope', 'Electronics', ['radar', 'telemetry'], ['plan position indicator', 'radar scope', 'sweep blips'], 'A polar plan-position radar display with range rings, phosphor persistence sweep and target velocity vectors.', 'Concentric range circles, swept sector polygon and tracked blip vectors.', ['Sweep azimuth', 0, 2, 8], radarPpiSweep, 'math-derived'),
  hudStudy('sonar-waterfall-bearing', 'Passive sonar waterfall', 'Electronics', ['acoustics', 'telemetry'], ['bearing-time display', 'sonar tracks', 'acoustic waterfall'], 'A bearing-versus-time passive sonar waterfall tracing curved acoustic contacts across azimuth sectors.', 'Sinusoidal bearing-rate tracks descending through time-indexed horizontal strata.', ['Acoustic contacts', 3, 5, 8], sonarWaterfall),
  hudStudy('spectrum-analyzer-waterfall', 'RF spectrogram waterfall', 'Electronics', ['signal-processing', 'radio-frequency'], ['3D RF spectrum', 'waterfall spectrogram', 'carrier peaks'], 'Cascading radio-frequency power spectra revealing narrowband carriers and drifting modulated signals.', 'Offset Gaussian spectral ridges stacked chronologically from top to bottom.', ['Time slices', 6, 10, 14], spectrumWaterfall, 'math-derived'),
  hudStudy('star-chart-constellation-grid', 'Star-chart jump routes', 'Illustration', ['astronomy', 'navigation'], ['interstellar star map', 'jump route chart', 'celestial grid'], 'An equatorial celestial chart plotting multi-hop interstellar jump corridors across anchor stars.', 'Right-ascension/declination grid overlaid with a highlighted multi-star route.', ['Jump hops', 3, 5, 8], starChartGrid, 'topology'),
  hudStudy('warp-core-telemetry-ring', 'Warp-core telemetry dial', 'Illustration', ['telemetry', 'instrumentation'], ['reactor gauge', 'radial status ring', 'sci-fi dial'], 'A segmented radial containment dial monitoring harmonic output across a circular reactor telemetry ring.', 'Polar annular segments subdivided around a central core indicator.', ['Dial segments', 12, 18, 28], warpCoreTelemetry, 'math-derived'),
  hudStudy('bioscan-waveform-monitor', 'Multi-channel bioscan trace', 'Electronics', ['bioelectronics', 'telemetry'], ['ECG EEG monitor', 'medical tricorder', 'vital waveforms'], 'Synchronized cardiac QRS spikes, arterial pulse pressure and cortical alpha-wave telemetry channels.', 'Three stacked analytical physiological waveform traces over dashed baselines.', ['Cardiac cycles', 2, 3, 5], bioscanMonitor, 'math-derived'),
  hudStudy('ballistic-intercept-plot', 'Proportional intercept plot', 'Algorithms', ['aerospace', 'trajectories'], ['ballistic intercept', 'lead pursuit curve', 'defense trajectory'], 'Proportional-navigation intercept trajectories converging onto a ballistic target along curved lead paths.', 'Parabolic incoming target track intersected by cubic pursuit arcs.', ['Intercept salvos', 2, 4, 6], ballisticIntercept, 'math-derived'),
  hudStudy('orbital-ground-track', 'Orbital ground-track map', 'Algorithms', ['aerospace', 'orbital'], ['satellite ground track', 'inclined orbit trace', 'equirectangular pass'], 'Sinusoidal Earth-fixed ground tracks traced by an inclined low-Earth satellite across successive orbital revolutions.', 'Phase-shifted sinusoidal passes within an equirectangular latitude-longitude box.', ['Orbital passes', 2, 4, 6], orbitalGroundTrack, 'math-derived'),
  hudStudy('docking-alignment-reticle', 'Spacecraft docking reticle', 'Illustration', ['aerospace', 'avionics'], ['rendezvous reticle', 'COAS alignment', 'orbital docking sight'], 'A coaxial spacecraft rendezvous optical alignment sight tracking relative target offset toward hard-dock lock.', 'Fixed chaser crosshair concentric rings paired with a drifting target alignment mark.', ['Drift offset', 0, 2, 6], dockingAlignmentReticle, 'math-derived'),
  hudStudy('thermal-signature-isotherm', 'Infrared thermal isotherms', 'Physics', ['thermodynamics', 'sensing'], ['heat plume contours', 'IR signature', 'thermal map'], 'Concentric infrared radiation isotherms mapping a hot engine core and swept trailing exhaust plume.', 'Asymmetric stretched contour rings graded from core heat to ambient.', ['Isotherm levels', 4, 6, 9], thermalIsotherm, 'math-derived'),
  hudStudy('cryptographic-cipher-wheel', 'Polyalphabetic cipher rotor', 'Algorithms', ['cryptography', 'instrumentation'], ['Enigma rotor', 'cipher disk', 'scrambler wheel'], 'Concentric notched substitution rings and internal cross-wiring chords inspired by rotor cipher machines.', 'Nested graduated rings with internal modular permutation chords.', ['Alphabet notches', 16, 26, 32], cipherWheel, 'topology'),
  hudStudy('seismic-triangulation-rings', 'Seismic epicenter triangulation', 'Physics', ['geology', 'sensing'], ['trilateration circles', 'earthquake epicenter', 'three-station wave'], 'Three seismic monitoring stations intersecting concentric P-wave arrival radii to pinpoint an epicenter.', 'Exact Euclidean trilateration circles centered at three sensor coordinates.', ['Wavefront rings', 2, 3, 5], seismicTriangulation, 'math-derived'),
  hudStudy('gravimetric-anomaly-grid', 'Gravimetric anomaly mesh', 'Physics', ['gravity', 'sensing'], ['mascon gravity well', 'gravimetry map', 'density anomaly'], 'A deformed survey grid dipping sharply above a dense subsurface mass concentration.', 'Gaussian gravity-well deflection applied to parallel terrain scan lines.', ['Grid lines', 6, 10, 14], gravimetricAnomaly, 'math-derived'),
  hudStudy('atmospheric-entry-corridor', 'Reentry corridor envelope', 'Physics', ['aerospace', 'trajectories'], ['reentry envelope', 'skip-out boundary', 'thermal flight corridor'], 'Safe lifting-reentry flight paths threaded between upper atmospheric skip-out and lower peak-G thermal limits.', 'Altitude-velocity power-law corridor bounds containing modulated descent profiles.', ['Descent profiles', 2, 3, 5], atmosphericEntryCorridor, 'math-derived'),
  hudStudy('starship-deck-blueprint', 'Forward-swept starship hull', 'Illustration', ['aerospace', 'architecture'], ['starship blueprint', 'sci-fi ship planform', 'deck schematic'], 'Top-down architectural hull planform of a forward-swept deep-space cruiser with twin warp pylons.', 'Symmetric forward-swept starship outline with internal structural bulkhead ribs.', ['Deck bulkheads', 4, 7, 10], starshipDeckBlueprint),
  hudStudy('delta-wing-interceptor', 'Stealth hypersonic delta', 'Illustration', ['aerospace', 'architecture'], ['stealth fighter', 'delta wing blueprint', 'faceted interceptor'], 'Top-down schematic of a faceted delta-wing interceptor featuring radar-deflecting sawtooth panel lines.', 'Symmetric faceted delta planform with angled internal chine and panel geometry.', ['Airframe panels', 3, 5, 7], deltaWingInterceptor),
  hudStudy('antimatter-magnetic-bottle', 'Antimatter magnetic bottle', 'Physics', ['plasma', 'magnetism'], ['Penning trap', 'magnetic mirror', 'antimatter containment'], 'Pinched superconducting magnetic mirror coils suspending a glowing cloud of positrons in ultra-high vacuum.', 'Axial coil cross-sections pinching sinusoidal flux tubes around a central containment halo.', ['Mirror coils', 4, 6, 8], antimatterBottle),
  hudStudy('laser-comms-optical-terminal', 'Deep-space laser terminal', 'Electronics', ['optics', 'aerospace'], ['optical telecom', 'laser beacon', 'DSOC terminal'], 'A gimbaled deep-space optical transceiver projecting a collimated coherent laser link across interplanetary space.', 'Angled telescope barrel emitting an optical carrier beam and expanding wavefront arcs.', ['Wavefront arcs', 3, 5, 8], laserCommsTerminal),
  hudStudy('subspace-transceiver-dish', 'Hexagonal phased array dish', 'Electronics', ['radio-frequency', 'aerospace'], ['segmented mirror', 'JWST hex array', 'phased dish'], 'A honeycomb array of hexagonal reflective transceiver elements focusing faint deep-space signals.', 'Axial hexagonal lattice of tiled mirror segments centered on an active feed hub.', ['Hex rings', 2, 3, 4], subspaceTransceiverDish, 'math-derived'),
  hudStudy('holo-terrain-wireframe', 'Holographic canyon corridor', 'Illustration', ['telemetry', 'topography'], ['tactical terrain HUD', 'vector mountain mesh', 'flight corridor'], 'A wireframe canyon elevation scan overlaid with a low-altitude terrain-following flight corridor.', 'Stacked twin-peak Gaussian ridgeline slices bisected by a spline flight path.', ['Terrain slices', 7, 11, 15], holoTerrainWireframe, 'math-derived'),
  hudStudy('chrono-dilation-gauge', 'Lorentz time-dilation dial', 'Physics', ['relativity', 'horology'], ['proper time gauge', 'twin paradox clock', 'Lorentz gamma dial'], 'Dual coaxial clock hands comparing external coordinate time against Lorentz-contracted shipboard proper time.', 'Graduated 12-hour dial contrasting coordinate angle θ with dilated angle θ/γ.', ['Lorentz γ step', 1, 4, 7], chronoDilationGauge, 'math-derived'),
  hudStudy('fuel-slosh-baffle-tank', 'Cryogenic anti-slosh tank', 'Illustration', ['aerospace', 'propulsion'], ['LOX propellant tank', 'baffle dome', 'cryo vessel'], 'Cutaway cryogenic pressure tank showing liquid-oxygen meniscus waves damped by internal ring baffles.', 'Elliptical dome vessel with sinusoidal liquid surface and wall-mounted ring baffles.', ['Ring baffles', 3, 5, 8], fuelSloshTank),
  hudStudy('aerobraking-pass-shell', 'Planetary aerobraking orbits', 'Algorithms', ['aerospace', 'orbital'], ['aerobraking passes', 'apoapsis decay', 'orbital capture'], 'Successive elliptical orbits shrinking their apoapsis by dipping cleanly through a planet’s upper atmosphere.', 'Nested confocal-like ellipses tangent at the atmospheric periapsis skim point.', ['Aerobrake passes', 3, 5, 8], aerobrakingShell, 'math-derived'),
]
