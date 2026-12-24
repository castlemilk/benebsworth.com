import type { Mark, Point, Study } from './definition'
import {
  clampPoint,
  closedSpline,
  compoundFill,
  contourHatch,
  crossHatchPolygon,
  cubicSpline,
  dotMark,
  hatchPolygon,
  pointInPolygon,
  polyFill,
  smoothstep,
  stipplePolygon,
  strokeLine,
  variableRibbon,
  type Face3D,
  type Vec3,
} from './engraving'
import { renderColonizationTree, spaceColonization } from './growth'
import { buildLatheFaces, renderHlrMesh } from './hlr'
import {
  fitCubicCommands,
  marchingSquares,
  sdEllipse,
  sdfNormal,
  sdfReliefLight,
  sdfToMarks,
  sdTaperedCapsule,
  smin,
  type ScalarField2D,
} from './sdf'
import { streamlineHatch, voronoiStipple } from './shading'

const { PI, cos, sin, exp, sqrt, hypot, abs, atan2, min, max } = Math
const tau = 2 * PI

// ---------------------------------------------------------------------------
// 1. Chambered Nautilus (Biology · logarithmic spiral, septa, siphuncle, stipple)
// ---------------------------------------------------------------------------

function nautilus(chambers: number): Mark[] {
  const marks: Mark[] = []
  const cx = 154
  const cy = 122
  const b = 0.175
  const a = 11.5
  const thetaMax = 1.88 * tau
  const thetaMin = 0.08 * tau
  const spiral = (theta: number, scale = 1): Point => {
    const r = a * exp(b * theta) * scale
    const phi = theta - 0.62
    return clampPoint([cx + r * cos(phi), cy - r * sin(phi)])
  }

  const outerPts: Point[] = []
  for (let i = 0; i <= 160; i++) outerPts.push(spiral(thetaMin + ((thetaMax - thetaMin) * i) / 160))

  const shellRing: Point[] = []
  for (let i = 0; i < 84; i++) shellRing.push(spiral(thetaMax - tau + (tau * i) / 84))
  marks.push(closedSpline(shellRing, 'ink', { paint: 'fill', tone: 'mist' }))

  const innerRing: Point[] = []
  for (let i = 0; i < 64; i++) innerRing.push(spiral(thetaMax - 1.82 * tau + (tau * i) / 64))
  marks.push(closedSpline(innerRing, 'ink', { paint: 'fill', tone: 'wash' }))

  const coreRing: Point[] = []
  for (let i = 0; i < 32; i++) coreRing.push(spiral(thetaMin + (tau * 0.9 * i) / 32))
  marks.push(closedSpline(coreRing, 'accent', { paint: 'fill', tone: 'shade' }))

  const septaEnd = thetaMax - 0.56
  const septaStart = thetaMin + 0.36 * tau
  const siphunclePts: Point[] = []

  for (let i = 0; i < chambers; i++) {
    const frac = i / (chambers - 1)
    const theta = septaStart + (septaEnd - septaStart) * frac
    const pOuter = spiral(theta)
    const pInner = spiral(theta - tau)
    const rOuter = a * exp(b * theta)
    const rInner = a * exp(b * (theta - tau))
    const rMid = (rInner + rOuter) * 0.5
    const phiMid = theta - 0.28 - 0.62
    const pBow = clampPoint([cx + rMid * cos(phiMid), cy - rMid * sin(phiMid)])

    if (i > 0 && theta > thetaMax - 1.25 * tau) {
      const prevTheta = septaStart + (septaEnd - septaStart) * ((i - 1) / (chambers - 1))
      const qOuter = spiral(prevTheta)
      const qInner = spiral(prevTheta - tau)
      const rPrevMid = (a * exp(b * prevTheta) + a * exp(b * (prevTheta - tau))) * 0.5
      const qBow = clampPoint([
        cx + rPrevMid * cos(prevTheta - 0.28 - 0.62),
        cy - rPrevMid * sin(prevTheta - 0.28 - 0.62),
      ])
      const tone = frac > 0.8 ? 'mist' : frac > 0.48 ? 'wash' : 'shade'
      marks.push(polyFill([qInner, qBow, qOuter, pOuter, pBow, pInner], 'accent', tone))
    }

    marks.push(cubicSpline([pInner, pBow, pOuter], 'ink', { stroke: frac > 0.45 ? 'fine' : 'hairline' }))
    if (frac > 0.52) {
      const pOuter2 = spiral(theta - 0.03)
      const pBow2 = clampPoint([cx + rMid * cos(phiMid - 0.035), cy - rMid * sin(phiMid - 0.035)])
      marks.push(cubicSpline([pInner, pBow2, pOuter2], 'ink', { stroke: 'hairline' }))
    }

    // Real Nautilus siphuncle runs centrally through each concave septum via a short backward-pointing septal neck
    const rSiph = rInner + (rOuter - rInner) * 0.48
    const phiSiph = theta - 0.27 - 0.62
    siphunclePts.push(clampPoint([cx + rSiph * cos(phiSiph), cy - rSiph * sin(phiSiph)]))
  }

  if (siphunclePts.length >= 2) {
    marks.push(cubicSpline(siphunclePts, 'accent', { stroke: 'fine' }))
    for (let i = 3; i < siphunclePts.length; i += 2) marks.push(dotMark(siphunclePts[i], 1.15, 'accent', 'deep'))
  }

  // Growth lines curving across the living body chamber
  marks.push(
    ...contourHatch(
      (u, v) => {
        const th = septaEnd + (thetaMax - septaEnd) * u
        const rIn = a * exp(b * (th - tau))
        const rOut = a * exp(b * th)
        const r = rIn + (rOut - rIn) * v
        const bow = 0.2 * sin(v * PI)
        const phi = th - bow - 0.62
        return [cx + r * cos(phi), cy - r * sin(phi)]
      },
      {
        lines: 12,
        steps: 20,
        axis: 'u',
        role: 'ink',
        stroke: 'hairline',
        visibility: (u, v) => u > 0.06 && (v > 0.62 || v < 0.24 || u > 0.78),
      },
    ),
  )

  marks.push(
    ...voronoiStipple({
      contains: shellRing,
      bounds: [56, 26, 248, 218],
      count: 105,
      iterations: 5,
      gridRes: 42,
      minRadius: 0.35,
      maxRadius: 0.84,
      role: 'ink',
      tone: 'deep',
      density: (x, y) => {
        const d = hypot(x - cx, y - cy)
        const ang = atan2(y - cy, x - cx)
        const core = 1 - smoothstep(14, 52, d)
        const rimShadow = smoothstep(54, 92, d) * smoothstep(-0.1, 1.2, sin(ang - 0.35))
        return min(0.92, core * 0.72 + rimShadow * 0.62)
      },
    }),
  )

  const mouthStart = spiral(thetaMax)
  const mouthInner = spiral(thetaMax - tau)
  const mouthMid: Point = [(mouthStart[0] + mouthInner[0]) * 0.5 + 14, (mouthStart[1] + mouthInner[1]) * 0.5 + 8]
  marks.push(strokeLine(outerPts, 'ink'))
  marks.push(cubicSpline([mouthStart, clampPoint(mouthMid), mouthInner], 'ink', { stroke: 'fine' }))

  const sheenPts: Point[] = []
  for (let i = 0; i <= 64; i++) sheenPts.push(spiral(thetaMax - 0.92 * tau + (0.88 * tau * i) / 64, 0.955))
  marks.push(strokeLine(sheenPts, 'accent', { stroke: 'hairline' }))

  marks.push(
    strokeLine([[cx - 7, cy], [cx + 7, cy]], 'guide', { stroke: 'hairline' }),
    strokeLine([[cx, cy - 7], [cx, cy + 7]], 'guide', { stroke: 'hairline' }),
  )

  return marks
}

// ---------------------------------------------------------------------------
// 2. Botanical Ginkgo Leaf (Biology · authentic flabellate dichotomous venation)
// ---------------------------------------------------------------------------

function ginkgo(generations: number): Mark[] {
  const marks: Mark[] = []
  const base: Point = [158, 154]

  // Real Ginkgo biloba: broad cuneate wedge base, deep narrow central cleft, gently wavy upper margin
  const marginRadius = (u: number): number => {
    const cleft = 0.36 * exp(-((u - 0.02) ** 2) / 0.011)
    const arch = 1 - 0.14 * u * u
    const asym = 1 + 0.035 * u
    const wave = 0.014 * sin(u * 7 * PI + 0.5) * (1 - 0.5 * u * u) + 0.008 * cos(u * 13 * PI) * (1 - u * u)
    return 118 * (arch * asym - cleft + wave)
  }

  const fanPoint = (u: number, rFrac: number): Point => {
    const angle = -PI / 2 + u * 1.08 + 0.03 * sin(u * PI)
    const r = marginRadius(u) * rFrac
    return clampPoint([base[0] + r * cos(angle), base[1] + r * sin(angle)])
  }

  const bladePts: Point[] = [base]
  const rightShadePts: Point[] = [base]
  for (let i = 1; i <= 8; i++) bladePts.push(fanPoint(-1, i / 8))
  for (let i = 1; i <= 64; i++) {
    const u = -1 + (2 * i) / 64
    const pt = fanPoint(u, 1)
    bladePts.push(pt)
    if (u >= 0.02) rightShadePts.push(pt)
  }
  for (let i = 7; i >= 1; i--) {
    const pt = fanPoint(1, i / 8)
    bladePts.push(pt)
    rightShadePts.push(pt)
  }

  // Subtle folded two-lobe wash (lit left lobe, gently shaded right lobe)
  marks.push(closedSpline(bladePts, 'accent', { paint: 'fill', tone: 'mist' }))
  marks.push(closedSpline(rightShadePts, 'accent', { paint: 'fill', tone: 'wash' }))

  // Authentic parallel-flabellate dichotomous venation:
  // Taut, crisp straight-to-gently-curving radiating veins splitting cleanly at acute angles (zero wiggly overshoot!)
  const drawFlabellateVein = (uStart: number, uEnd: number, r0: number, r1: number, depth: number) => {
    const pts: Point[] = []
    const segs = 5
    for (let i = 0; i <= segs; i++) {
      const t = i / segs
      const u = uStart + (uEnd - uStart) * t
      const r = r0 + (r1 - r0) * t
      pts.push(fanPoint(u, r))
    }
    marks.push(
      strokeLine(pts, depth >= generations - 1 ? 'ink' : 'accent', {
        stroke: depth >= generations - 1 ? 'fine' : 'hairline',
      }),
    )
    if (depth <= 0) return
    const spread = 0.25 / 2 ** (generations - depth)
    const nextR = depth === 1 ? 0.992 : min(0.95, r1 + (1 - r1) * 0.52)
    const leftU = max(-0.985, uEnd - spread)
    const rightU = min(0.985, uEnd + spread)
    if (abs(leftU - 0.02) > 0.022) drawFlabellateVein(uEnd, leftU, r1, nextR, depth - 1)
    if (abs(rightU - 0.02) > 0.022) drawFlabellateVein(uEnd, rightU, r1, nextR, depth - 1)
  }

  // Six primary vascular strands emerging cleanly from the petiole bundle across both lobes
  for (const [u0, u1, r1] of [
    [-0.08, -0.78, 0.34],
    [-0.05, -0.44, 0.32],
    [-0.02, -0.18, 0.30],
    [0.04, 0.20, 0.30],
    [0.07, 0.46, 0.32],
    [0.10, 0.80, 0.34],
  ] as [number, number, number][]) {
    drawFlabellateVein(u0, u1, 0.02, r1, generations - 1)
  }

  // Delicate basal stippling where the vascular bundles coalesce into the petiole
  marks.push(
    ...voronoiStipple({
      contains: bladePts,
      bounds: [56, 32, 260, 158],
      count: 64,
      iterations: 4,
      gridRes: 36,
      minRadius: 0.34,
      maxRadius: 0.78,
      role: 'ink',
      tone: 'deep',
      density: (x, y) => {
        const d = hypot(x - base[0], y - base[1])
        const basal = 1 - smoothstep(8, 52, d)
        const sinus = exp(-((x - 160) ** 2) / 90) * smoothstep(138, 86, y) * 0.45
        return min(0.88, basal * 0.78 + sinus)
      },
    }),
  )

  // Slender, slightly curved petiole with basal pulvinus thickening
  const petioleCurve = (t: number): Point => [base[0] - 9 * sin(t * PI * 0.7) + 4 * t * t, base[1] - 3 + 70 * t]
  marks.push(
    ...variableRibbon(petioleCurve, (t) => 4.2 - 1.2 * sin(t * PI) + 2.2 * (1 - t) ** 3 + 1.1 * t ** 3, 'ink', {
      steps: 24,
      tone: 'deep',
    }),
  )
  marks.push(closedSpline(bladePts, 'ink', { paint: 'stroke', stroke: 'fine' }))

  return marks
}

// ---------------------------------------------------------------------------
// 3. Scarab Carapace (Biology · authentic Scarabaeus clypeus, pronotum, legs)
// ---------------------------------------------------------------------------

function scarab(striaeCount: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const sym = (pts: Point[]): Point[] => [
    ...pts,
    ...pts
      .slice(1, -1)
      .reverse()
      .map(([x, y]): Point => [2 * cx - x, y]),
  ]

  // Helper: anatomically segmented insect leg (swollen femur -> curved tibia w/ spurs -> 5-bead tarsus + claws)
  const drawInsectLeg = (
    side: -1 | 1,
    hip: Point,
    knee: Point,
    ankle: Point,
    foot: Point,
    options: { femurW: number; tibiaW: number; diggingTeeth?: boolean },
  ) => {
    const m = ([x, y]: Point): Point => [cx + side * (cx - x), y]
    const pHip = m(hip)
    const pKnee = m(knee)
    const pAnkle = m(ankle)
    const pFoot = m(foot)

    // 1. Swollen muscular femur
    marks.push(
      ...variableRibbon(
        (t) => [pHip[0] + (pKnee[0] - pHip[0]) * t, pHip[1] + (pKnee[1] - pHip[1]) * t],
        (t) => options.femurW * (0.55 + 0.55 * sin(t * PI)),
        'ink',
        { steps: 10, tone: 'shade', outline: 'fine' },
      ),
    )

    // 2. Curved tibia (widening slightly toward apex; fossorial teeth on foretibia)
    const tibMid: Point = [
      (pKnee[0] + pAnkle[0]) * 0.5 - side * 3,
      (pKnee[1] + pAnkle[1]) * 0.5 - 2,
    ]
    const tibCurve = (t: number): Point => {
      const u = 1 - t
      return [
        u * u * pKnee[0] + 2 * u * t * tibMid[0] + t * t * pAnkle[0],
        u * u * pKnee[1] + 2 * u * t * tibMid[1] + t * t * pAnkle[1],
      ]
    }
    marks.push(
      ...variableRibbon(tibCurve, (t) => options.tibiaW * (0.72 + 0.35 * t), 'ink', {
        steps: 12,
        tone: 'shade',
        outline: 'fine',
      }),
    )

    if (options.diggingTeeth) {
      // 4 strong outer fossorial digging teeth characteristic of Scarabaeus foretibiae
      for (let k = 0; k < 4; k++) {
        const t = 0.28 + k * 0.21
        const p = tibCurve(t)
        const len = 5.4 + k * 0.5
        marks.push(
          polyFill(
            [p, clampPoint([p[0] - side * len, p[1] - 3.6]), clampPoint([p[0] - side * 1.2, p[1] - 4.4])],
            'ink',
            'deep',
          ),
        )
      }
    } else {
      // Apical tibial spur on mid & hind legs
      const ang = atan2(pFoot[1] - pAnkle[1], pFoot[0] - pAnkle[0])
      marks.push(
        strokeLine([pAnkle, clampPoint([pAnkle[0] + 5.5 * cos(ang + side * 0.55), pAnkle[1] + 5.5 * sin(ang + side * 0.55)])], 'ink', {
          stroke: 'hairline',
        }),
      )
    }

    // 3. Five-segmented beaded tarsus + paired curved tarsal claws (ungues)
    const tarsusPts: Point[] = []
    for (let k = 0; k <= 5; k++) {
      const t = k / 5
      tarsusPts.push(clampPoint([pAnkle[0] + (pFoot[0] - pAnkle[0]) * t, pAnkle[1] + (pFoot[1] - pAnkle[1]) * t]))
    }
    marks.push(strokeLine(tarsusPts, 'ink', { stroke: 'fine' }))
    for (let k = 1; k <= 4; k++) marks.push(dotMark(tarsusPts[k], 1.15, 'ink', 'deep'))
    const ang = atan2(pFoot[1] - pAnkle[1], pFoot[0] - pAnkle[0])
    for (const s of [-0.42, 0.42]) {
      marks.push(
        cubicSpline(
          [
            pFoot,
            clampPoint([pFoot[0] + 3.5 * cos(ang + s), pFoot[1] + 3.5 * sin(ang + s)]),
            clampPoint([pFoot[0] + 6.2 * cos(ang + s * 1.45), pFoot[1] + 6.2 * sin(ang + s * 1.45)]),
          ],
          'ink',
          { stroke: 'hairline' },
        ),
      )
    }
  }

  for (const side of [-1, 1] as const) {
    // Foreleg (digging fossorial tibia)
    drawInsectLeg(side, [122, 86], [104, 72], [88, 42], [82, 26], { femurW: 7.5, tibiaW: 4.8, diggingTeeth: true })
    // Midleg
    drawInsectLeg(side, [116, 126], [88, 128], [66, 146], [52, 166], { femurW: 6.8, tibiaW: 3.6 })
    // Hindleg (long curved metatibia)
    drawInsectLeg(side, [118, 158], [94, 174], [80, 198], [70, 222], { femurW: 7.4, tibiaW: 3.8 })

    // Lamellate antennae (3-leaf scarab club)
    const m = ([x, y]: Point): Point => [cx + side * (cx - x), y]
    const antBase = m([144, 56])
    const antMid = m([130, 44])
    const antClub = m([124, 36])
    marks.push(cubicSpline([antBase, antMid, antClub], 'ink', { stroke: 'fine' }))
    for (let k = 0; k < 3; k++) {
      marks.push(polyFill([antClub, m([114 - k * 2.5, 31 + k * 3.6]), m([121, 35 + k * 2.2])], 'accent', 'deep'))
    }
  }

  // Authentic 6-dentate scalloped Scarabaeus clypeus (anterior digging head shield) + ocular canthus
  const headPoly = sym([
    [160, 41],
    [155, 36],
    [150, 42],
    [144, 39],
    [141, 47],
    [136, 48],
    [138, 58],
    [145, 66],
    [160, 68],
  ])
  marks.push(polyFill(headPoly, 'ink', 'shade'), strokeLine(headPoly, 'ink', { closed: true, stroke: 'fine' }))
  // Compound eyes set at posterior lateral head margins + frontal carina
  marks.push(dotMark([141, 59], 2.4, 'accent', 'deep'), dotMark([179, 59], 2.4, 'accent', 'deep'))
  marks.push(cubicSpline([[148, 55], [160, 50], [172, 55]], 'ink', { stroke: 'fine' }))

  // Convex Pronotum with anterior collar excavation & lateral punctate texture
  const pronotumPoly = sym([
    [160, 65],
    [137, 64],
    [120, 78],
    [116, 98],
    [124, 112],
    [144, 115],
    [160, 113],
  ])
  marks.push(closedSpline(pronotumPoly, 'accent', { paint: 'fill', tone: 'wash' }))
  const pronotumShadow: Point[] = [[168, 66], [188, 72], [202, 88], [196, 109], [176, 114], [154, 113], [172, 98], [176, 80]]
  marks.push(closedSpline(pronotumShadow, 'ink', { paint: 'fill', tone: 'wash' }))
  marks.push(
    ...voronoiStipple({
      contains: pronotumPoly,
      bounds: [114, 62, 206, 116],
      count: 72,
      iterations: 4,
      gridRes: 36,
      minRadius: 0.38,
      maxRadius: 0.86,
      role: 'ink',
      tone: 'deep',
      density: (x, y) => min(0.92, smoothstep(12, 44, abs(x - cx)) * 0.48 + smoothstep(148, 200, x) * 0.55 + smoothstep(84, 113, y) * 0.42),
    }),
  )
  marks.push(closedSpline(pronotumPoly, 'ink', { paint: 'stroke' }))

  // Triangular Scutellum
  const scutellum: Point[] = [[153, 113], [167, 113], [160, 126]]
  marks.push(polyFill(scutellum, 'accent', 'deep'), strokeLine(scutellum, 'ink', { closed: true, stroke: 'fine' }))

  // Paired Convex Elytra with humeral calli, fluted striae, and punctate grooves
  const elytraOutline = (side: -1 | 1): Point[] => [
    [cx, 125], [cx + side * 7, 114], [cx + side * 36, 114], [cx + side * 46, 134],
    [cx + side * 44, 166], [cx + side * 32, 194], [cx + side * 14, 208], [cx, 211],
  ]
  const leftElytron = elytraOutline(-1)
  const rightElytron = elytraOutline(1)

  marks.push(closedSpline(leftElytron, 'accent', { paint: 'fill', tone: 'mist' }))
  marks.push(closedSpline(rightElytron, 'accent', { paint: 'fill', tone: 'wash' }))
  marks.push(
    ...hatchPolygon(rightElytron, {
      angle: 0.62, spacing: 3.8, role: 'ink', stroke: 'hairline',
      density: ([x, y]) => smoothstep(168, 204, x) * 0.78 + smoothstep(172, 210, y) * 0.48,
      threshold: 0.36,
    }),
    ...hatchPolygon(leftElytron, {
      angle: -0.62, spacing: 4.2, role: 'ink', stroke: 'hairline',
      density: ([x, y]) => smoothstep(134, 115, x) * 0.64 + smoothstep(178, 210, y) * 0.44,
      threshold: 0.42,
    }),
  )

  for (const side of [-1, 1] as const) {
    const patch = (u: number, v: number): Point => {
      const y = 117 + 91 * v
      const halfW = 45 * sin(0.2 * PI + 0.8 * PI * v ** 0.88)
      return [cx + side * (2.5 + u * (halfW - 4.5)), y]
    }
    marks.push(
      ...contourHatch(patch, {
        lines: striaeCount, steps: 22, axis: 'u', role: 'ink', stroke: 'hairline',
        uMin: 0.08, uMax: 0.92, vMin: 0.04, vMax: 0.92,
        visibility: (u, v) => !(side === -1 && u > 0.24 && u < 0.62 && v > 0.16 && v < 0.44),
      }),
    )
    for (let s = 1; s < striaeCount; s += 2) {
      const u = 0.08 + (0.84 * s) / max(1, striaeCount - 1)
      for (let k = 1; k <= 6; k++) {
        const v = 0.12 + k * 0.13
        if (side === -1 && u > 0.24 && u < 0.62 && v > 0.16 && v < 0.44) continue
        marks.push(dotMark(patch(u, v), 0.66, 'accent', 'shade'))
      }
    }
  }

  marks.push(closedSpline(leftElytron, 'ink', { paint: 'stroke' }), closedSpline(rightElytron, 'ink', { paint: 'stroke' }))
  marks.push(strokeLine([[cx, 125], [cx, 211]], 'ink', { stroke: 'fine' }))
  return marks
}

// ---------------------------------------------------------------------------
// 4. Human Heart Plate (Anatomy · Gray's Plate 490 Sternocostal Surface)
// ---------------------------------------------------------------------------

function heartPlate(detail: number): Mark[] {
  const marks: Mark[] = []

  // Helper: smooth curved vessel with anatomical shading lines and elliptical lumen opening
  const drawVessel = (
    center: (t: number) => Point,
    width: (t: number) => number,
    role: 'ink' | 'accent',
    tone: 'wash' | 'shade',
    lumenEnd: 'start' | 'end' | 'none' = 'end',
  ) => {
    marks.push(...variableRibbon(center, width, role, { steps: 22, tone, outline: 'fine' }))
    for (const s of [-0.26, 0.24]) {
      const pts: Point[] = []
      for (let i = 1; i <= 10; i++) {
        const t = i / 11
        const p = center(t)
        const a = center(max(0, t - 0.02))
        const b = center(min(1, t + 0.02))
        const len = hypot(b[0] - a[0], b[1] - a[1]) || 1
        const nx = -(b[1] - a[1]) / len
        const ny = (b[0] - a[0]) / len
        pts.push(clampPoint([p[0] + nx * s * width(t), p[1] + ny * s * width(t)]))
      }
      marks.push(cubicSpline(pts, 'ink', { stroke: 'hairline' }))
    }
    if (lumenEnd !== 'none') {
      const t = lumenEnd === 'end' ? 1 : 0
      const p = center(t)
      const a = center(max(0, t - 0.02))
      const b = center(min(1, t + 0.02))
      const len = hypot(b[0] - a[0], b[1] - a[1]) || 1
      const tx = (b[0] - a[0]) / len
      const ty = (b[1] - a[1]) / len
      const nx = -ty
      const ny = tx
      const rx = width(t) * 0.48
      const ry = rx * 0.34
      const ring = Array.from({ length: 12 }, (_, i): Point => {
        const ang = (tau * i) / 12
        return clampPoint([p[0] + nx * rx * cos(ang) + tx * ry * sin(ang), p[1] + ny * rx * cos(ang) + ty * ry * sin(ang)])
      })
      marks.push(closedSpline(ring, role, { paint: 'fill', tone: 'deep' }))
      marks.push(closedSpline(ring, 'ink', { paint: 'stroke', stroke: 'hairline' }))
    }
  }

  // --- Layer 1 (Posterior great vessels): SDF-blended SVC + Brachiocephalics, IVC, Pulmonary Veins ---
  const svcTreeSdf: ScalarField2D = (x, y) => {
    const svc = sdTaperedCapsule(x, y, [116, 102], [112, 46], 8.8, 8.2)
    const rBrach = sdTaperedCapsule(x, y, [112, 47], [99, 22], 5.4, 4.6)
    const lBrach = sdTaperedCapsule(x, y, [114, 46], [132, 24], 5.2, 4.4)
    return smin(svc, smin(rBrach, lBrach, 4.5), 5)
  }
  marks.push(
    ...sdfToMarks(svcTreeSdf, {
      bounds: [90, 14, 142, 112],
      cols: 34,
      rows: 52,
      role: 'ink',
      tone: 'wash',
      stroke: 'fine',
      tolerance: 0.7,
    }).marks,
  )
  // Elliptical ostia on brachiocephalic veins & IVC
  for (const [ox, oy, rx, ry] of [[99, 22, 4.5, 1.8], [132, 24, 4.2, 1.8]] as [number, number, number, number][]) {
    const ring = Array.from({ length: 10 }, (_, i): Point => [ox + rx * cos((tau * i) / 10), oy + ry * sin((tau * i) / 10)])
    marks.push(closedSpline(ring, 'ink', { paint: 'fill', tone: 'deep' }))
  }
  drawVessel((t) => [116 - 2 * t, 174 + 36 * t], () => 17.0, 'ink', 'wash', 'end')
  drawVessel((t) => [198 + 26 * t, 104 - 5 * t], () => 7.2, 'accent', 'shade', 'end')
  drawVessel((t) => [202 + 24 * t, 118 + 3 * t], () => 7.2, 'accent', 'shade', 'end')

  // --- Layer 2 (SDF-blended Aortic Arch + 3 Asymmetric Great Branches -> seamless organic fillets!) ---
  const aortaSdf: ScalarField2D = (x, y) => {
    const archRing = abs(hypot(x - 156, y - 88) - 33) - 9.8
    const archTrim = max(archRing, max(y - 102, 122 - x))
    const b1 = sdTaperedCapsule(x, y, [142, 56], [134, 21], 5.2, 4.3)
    const b2 = sdTaperedCapsule(x, y, [156, 53], [154, 18], 3.8, 3.2)
    const b3 = sdTaperedCapsule(x, y, [169, 56], [178, 22], 4.1, 3.4)
    return smin(archTrim, smin(smin(b1, b2, 3.5), b3, 3.5), 5.5)
  }
  marks.push(
    ...sdfToMarks(aortaSdf, {
      bounds: [118, 12, 204, 110],
      cols: 50,
      rows: 52,
      role: 'accent',
      tone: 'wash',
      stroke: 'fine',
      strokeRole: 'accent',
      tolerance: 0.72,
    }).marks,
  )
  for (const [ox, oy, rx, ry] of [[134, 21, 4.2, 1.7], [154, 18, 3.2, 1.5], [178, 22, 3.4, 1.5]] as [number, number, number, number][]) {
    const ring = Array.from({ length: 10 }, (_, i): Point => [ox + rx * cos((tau * i) / 10), oy + ry * sin((tau * i) / 10)])
    marks.push(closedSpline(ring, 'accent', { paint: 'fill', tone: 'deep' }))
  }

  // --- Layer 3 (Right Atrium/Auricle, Left Auricle & Oblique Ventricular Myocardium via SDF!) ---
  const heartBodySdf: ScalarField2D = (x, y) => {
    const rAtrium = sdEllipse(x, y, 112, 134, 24, 38, -0.14)
    const rVentricle = sdEllipse(x, y, 148, 158, 42, 40, 0.24)
    const lVentricle = sdEllipse(x, y, 178, 162, 36, 48, -0.44)
    const apex = sdEllipse(x, y, 194, 198, 17, 15, -0.52)
    const lAuricle = sdEllipse(x, y, 192, 108, 19, 13, 0.28)
    return smin(smin(rAtrium, rVentricle, 14), smin(smin(lVentricle, apex, 16), lAuricle, 10), 14)
  }

  const { marks: bodyMarks } = sdfToMarks(heartBodySdf, {
    bounds: [82, 84, 232, 222],
    cols: 56,
    rows: 52,
    role: 'accent',
    tone: 'wash',
    stroke: 'standard',
    strokeRole: 'ink',
    tolerance: 0.75,
  })
  marks.push(bodyMarks[0])

  // Volumetric myocardial core-shadow along the diaphragmatic & left-lateral curvature
  const heartShadow = (x: number, y: number) => {
    const light = sdfReliefLight(heartBodySdf, x, y, 26, [-0.52, -0.58, 0.62])
    const inferior = smoothstep(156, 212, y) * 0.28
    return min(1, 1 - light + inferior)
  }

  // Helical superficial myocardial muscle fibres converging toward the apical vortex
  marks.push(
    ...streamlineHatch({
      contains: ([x, y]) => heartBodySdf(x, y) < -2.6 && x > 106,
      bounds: [96, 102, 222, 216],
      direction: (x, y) => {
        const dx = 196 - x
        const dy = 208 - y
        const len = hypot(dx, dy) || 1
        return [(dx / len) * 0.72 + 0.35, (dy / len) * 0.72 + 0.45]
      },
      shadow: heartShadow,
      separation: 6.2 - detail * 0.3,
      threshold: 0.25,
      maxLines: 44 + detail * 4,
      role: 'ink',
      stroke: 'hairline',
    }),
  )

  // Density-Weighted Voronoi Stippling along right atrial groove, inferior border & apical shadow
  marks.push(
    ...voronoiStipple({
      contains: ([x, y]) => heartBodySdf(x, y) < -1.8,
      bounds: [86, 94, 224, 218],
      count: 78 + detail * 8,
      iterations: 4,
      gridRes: 38,
      minRadius: 0.35,
      maxRadius: 0.85,
      role: 'ink',
      tone: 'deep',
      density: (x, y) => {
        const s = heartShadow(x, y)
        return s > 0.32 ? (s - 0.32) * 1.45 : 0
      },
    }),
  )

  // --- Layer 4 (SDF-blended Anterior Pulmonary Trunk & Left Pulmonary Artery Bifurcation) ---
  const pulmSdf: ScalarField2D = (x, y) => {
    const trunk = sdTaperedCapsule(x, y, [146, 120], [170, 76], 10.5, 8.8)
    const leftBranch = sdTaperedCapsule(x, y, [170, 77], [218, 80], 7.4, 6.0)
    return smin(trunk, leftBranch, 6)
  }
  marks.push(
    ...sdfToMarks(pulmSdf, {
      bounds: [130, 64, 226, 132],
      cols: 46,
      rows: 34,
      role: 'ink',
      tone: 'wash',
      stroke: 'fine',
      tolerance: 0.7,
    }).marks,
  )
  const lpRing = Array.from({ length: 10 }, (_, i): Point => [218 + 2.2 * cos((tau * i) / 10), 80 + 5.8 * sin((tau * i) / 10)])
  marks.push(closedSpline(lpRing, 'ink', { paint: 'fill', tone: 'deep' }))
  // Ligamentum arteriosum tethering the pulmonary bifurcation to the aortic arch
  marks.push(strokeLine([[166, 68], [162, 58]], 'ink', { stroke: 'fine' }))

  // Anatomical sulci & auricular boundaries (coronary sulcus separating right atrium from right ventricle; crenulated auricles)
  marks.push(
    cubicSpline([[102, 102], [122, 98], [136, 114], [126, 134], [116, 158], [126, 180]], 'ink', { stroke: 'fine' }),
    cubicSpline([[176, 104], [192, 96], [208, 106], [202, 122], [182, 118]], 'ink', { stroke: 'fine' }),
  )

  // --- Layer 5 (Anatomical Coronary Vasculature: LAD in Anterior Interventricular Sulcus + RCA!) ---
  // Anterior Interventricular Artery (LAD) + Space-Colonization Murray's-Law Diagonal Branches
  const coronaryNodes = spaceColonization({
    contains: ([x, y]) => heartBodySdf(x, y) < -5 && x > 122 && y > 112,
    bounds: [120, 112, 218, 210],
    roots: [[166, 116]],
    attractors: 38 + detail * 8,
    influenceRadius: 34,
    killRadius: 7.5,
    stepSize: 4.8,
    maxIterations: 52,
    maxNodes: 56 + detail * 10,
    murrayExponent: 2.9,
    tipRadius: 0.42,
    maxRadius: 2.3,
    tropism: [0.22, 0.38],
    seed: 0.31,
  })
  marks.push(...renderColonizationTree(coronaryNodes, { role: 'accent', tipRole: 'accent', ribbonThreshold: 0.85 }))

  // Right Coronary Artery (RCA) curving cleanly down the right atrioventricular sulcus + right marginal branch
  marks.push(
    ...variableRibbon(
      (t) => [136 - 18 * sin(t * PI * 0.8) + 8 * t, 122 + 64 * t],
      (t) => 2.4 * (1 - 0.55 * t),
      'accent',
      { steps: 16 },
    ),
    cubicSpline([[126, 156], [142, 168], [160, 178]], 'accent', { stroke: 'fine' }),
  )

  if (bodyMarks[1]) marks.push(bodyMarks[1])
  return marks
}

// ---------------------------------------------------------------------------
// 5. Achromatic Doublet Lens (Physics · exact Snell's law ray trace + cutaway)
// ---------------------------------------------------------------------------

interface OpticalSurface {
  cx: number
  R: number
  nBefore: number
  nAfter: number
}

const DOUBLET_SURFACES: readonly OpticalSurface[] = [
  { cx: 120 + 82, R: 82, nBefore: 1.0, nAfter: 1.5168 },
  { cx: 148 - 72, R: -72, nBefore: 1.5168, nAfter: 1.6477 },
  { cx: 162 - 240, R: -240, nBefore: 1.6477, nAfter: 1.0 },
]

export function traceAchromaticRay(y0: number): {
  points: Point[]
  interfaces: { x: number; y: number; sinI: number; sinT: number; n1: number; n2: number }[]
} {
  let x = 22
  let y = y0
  let dx = 1
  let dy = 0
  const points: Point[] = [[x, y]]
  const interfaces: { x: number; y: number; sinI: number; sinT: number; n1: number; n2: number }[] = []

  for (const s of DOUBLET_SURFACES) {
    const ocx = x - s.cx
    const ocy = y - 120
    const b = ocx * dx + ocy * dy
    const c = ocx * ocx + ocy * ocy - s.R * s.R
    const disc = b * b - c
    if (disc < 0) break
    const root = sqrt(disc)
    const t = s.R > 0 ? -b - root : -b + root
    x += t * dx
    y += t * dy
    points.push([x, y])

    let nx = (x - s.cx) / abs(s.R)
    let ny = (y - 120) / abs(s.R)
    if (nx * dx + ny * dy > 0) {
      nx = -nx
      ny = -ny
    }
    const cosI = -(nx * dx + ny * dy)
    const sinI = sqrt(max(0, 1 - cosI * cosI))
    const eta = s.nBefore / s.nAfter
    const sinT2 = eta * eta * (1 - cosI * cosI)
    if (sinT2 >= 1) break
    const cosT = sqrt(1 - sinT2)
    const sinT = sqrt(sinT2)
    interfaces.push({ x, y, sinI, sinT, n1: s.nBefore, n2: s.nAfter })

    const k = eta * cosI - cosT
    const ndx = eta * dx + k * nx
    const ndy = eta * dy + k * ny
    const norm = hypot(ndx, ndy)
    dx = ndx / norm
    dy = ndy / norm
  }

  const tEnd = (294 - x) / dx
  points.push(clampPoint([294, y + tEnd * dy]))
  return { points, interfaces }
}

function achromaticLens(rayPairs: number): Mark[] {
  const marks: Mark[] = []
  const surfX = (s: OpticalSurface, y: number) => {
    const dy = y - 120
    const dx = sqrt(max(0, s.R * s.R - dy * dy))
    return s.R > 0 ? s.cx - dx : s.cx + dx
  }

  const semiAperture = 54
  const ys = Array.from({ length: 41 }, (_, i) => 120 - semiAperture + (2 * semiAperture * i) / 40)
  const crownPoly: Point[] = [...ys.map((y): Point => [surfX(DOUBLET_SURFACES[0], y), y]), ...[...ys].reverse().map((y): Point => [surfX(DOUBLET_SURFACES[1], y), y])]
  const flintPoly: Point[] = [...ys.map((y): Point => [surfX(DOUBLET_SURFACES[1], y), y]), ...[...ys].reverse().map((y): Point => [surfX(DOUBLET_SURFACES[2], y), y])]

  const topWall: Point[] = [[88, 42], [192, 42], [192, 60], [176, 60], [176, 66], [110, 66], [110, 58], [88, 58]]
  const botWall: Point[] = topWall.map(([x, y]): Point => [x, 240 - y])

  for (const wall of [topWall, botWall]) {
    marks.push(polyFill(wall, 'ink', 'wash'))
    marks.push(
      ...crossHatchPolygon(wall, {
        angle: PI / 4, spacing: 4.5, role: 'ink', stroke: 'hairline',
        crossAngle: -PI / 4, crossSpacing: 9.0, crossThreshold: 0.4,
        density: ([x]) => smoothstep(106, 174, x) * 0.75 + 0.25, threshold: 0.1,
      }),
    )
    marks.push(strokeLine(wall, 'ink', { closed: true, stroke: 'fine' }))
  }

  for (let x = 94; x <= 186; x += 6) {
    marks.push(strokeLine([[x, 36], [x, 42]], 'ink', { stroke: 'fine' }), strokeLine([[x, 198], [x, 204]], 'ink', { stroke: 'fine' }))
  }
  marks.push(strokeLine([[88, 36], [192, 36]], 'ink', { stroke: 'hairline' }), strokeLine([[88, 204], [192, 204]], 'ink', { stroke: 'hairline' }))
  marks.push(polyFill([[178, 60], [184, 60], [184, 74], [178, 70]], 'ink', 'deep'), polyFill([[178, 180], [184, 180], [184, 166], [178, 170]], 'ink', 'deep'))

  marks.push(polyFill(crownPoly, 'ink', 'mist'), polyFill(flintPoly, 'accent', 'wash'))
  marks.push(...hatchPolygon(crownPoly, { angle: -PI / 3, spacing: 11, role: 'ink', stroke: 'hairline', density: ([, y]) => (y < 112 ? 0.8 : 0.1), threshold: 0.5 }))
  marks.push(strokeLine(crownPoly, 'ink', { closed: true, stroke: 'fine' }), strokeLine(flintPoly, 'ink', { closed: true, stroke: 'fine' }))
  marks.push(strokeLine([[18, 120], [302, 120]], 'guide', { stroke: 'fine', dash: 'dashed' }))

  const paraxial = traceAchromaticRay(116)
  const pLast = paraxial.points[paraxial.points.length - 1]
  const pPrev = paraxial.points[paraxial.points.length - 2]
  const focusX = pPrev[0] + ((120 - pPrev[1]) * (pLast[0] - pPrev[0])) / (pLast[1] - pPrev[1])
  if (focusX > 180 && focusX < 304) {
    marks.push(strokeLine([[focusX, 54], [focusX, 186]], 'guide', { stroke: 'hairline', dash: 'dotted' }), dotMark([focusX, 120], 2.6, 'accent'))
  }

  for (let i = 0; i < rayPairs; i++) {
    const frac = rayPairs === 1 ? 0 : (i / (rayPairs - 1)) * 2 - 1
    const y0 = 120 + frac * 44
    const { points } = traceAchromaticRay(y0)
    const isMarginal = i === 0 || i === rayPairs - 1
    marks.push(strokeLine(points, isMarginal ? 'accent' : 'ink', { stroke: isMarginal ? undefined : 'fine' }))
    marks.push(strokeLine([[54, y0 - 2.4], [59, y0], [54, y0 + 2.4]], isMarginal ? 'accent' : 'ink', { stroke: 'hairline' }))
  }
  return marks
}

// ---------------------------------------------------------------------------
// 6. Mechanical Escapement (Illustration · Swiss lever watch escapement plate)
// ---------------------------------------------------------------------------

function escapement(teeth: number): Mark[] {
  const marks: Mark[] = []
  const ew: Point = [90, 134]
  const bw: Point = [226, 122]
  const pf: Point = [150, 74]

  const bridgePoly: Point[] = [[138, 40], [262, 40], [288, 68], [290, 174], [258, 202], [182, 202], [164, 166], [144, 88]]
  marks.push(polyFill(bridgePoly, 'ink', 'mist'))
  marks.push(
    ...stipplePolygon(bridgePoly, {
      samples: 280, maxDots: 105, minRadius: 0.4, maxRadius: 0.85, role: 'ink', tone: 'shade',
      density: ([x, y]) => (hypot(x - bw[0], y - bw[1]) > 58 && hypot(x - pf[0], y - pf[1]) > 15 ? 0.68 : 0.12),
    }),
  )
  marks.push(strokeLine(bridgePoly, 'ink', { closed: true, stroke: 'hairline' }))

  for (const sc of [[152, 49], [268, 60], [264, 184]] as Point[]) {
    marks.push(dotMark(sc, 4.2, 'ink', 'wash'), { kind: 'circle', center: sc, radius: 4.2, role: 'ink', stroke: 'fine' }, strokeLine([[sc[0] - 3, sc[1] - 2], [sc[0] + 3, sc[1] + 2]], 'ink', { stroke: 'fine' }))
  }

  // Club-tooth escape wheel
  const rRoot = 31
  const rTip = 46
  const wheelOuter: Point[] = []
  for (let i = 0; i < teeth; i++) {
    const a0 = (tau * i) / teeth
    const step = tau / teeth
    wheelOuter.push(
      [ew[0] + rRoot * cos(a0), ew[1] + rRoot * sin(a0)],
      [ew[0] + (rRoot + 5) * cos(a0 + step * 0.25), ew[1] + (rRoot + 5) * sin(a0 + step * 0.25)],
      [ew[0] + rTip * cos(a0 + step * 0.62), ew[1] + rTip * sin(a0 + step * 0.62)],
      [ew[0] + (rTip - 2.2) * cos(a0 + step * 0.78), ew[1] + (rTip - 2.2) * sin(a0 + step * 0.78)],
      [ew[0] + (rRoot + 1.4) * cos(a0 + step * 0.68), ew[1] + (rRoot + 1.4) * sin(a0 + step * 0.68)],
    )
  }
  const spokeHoles: Point[][] = []
  for (let i = 0; i < 5; i++) {
    const aStart = (tau * i) / 5 + 0.17
    const aEnd = (tau * (i + 1)) / 5 - 0.17
    const hole: Point[] = []
    for (let k = 0; k <= 8; k++) hole.push([ew[0] + 26 * cos(aStart + ((aEnd - aStart) * k) / 8), ew[1] + 26 * sin(aStart + ((aEnd - aStart) * k) / 8)])
    for (let k = 8; k >= 0; k--) hole.push([ew[0] + 10.5 * cos(aStart + ((aEnd - aStart) * k) / 8), ew[1] + 10.5 * sin(aStart + ((aEnd - aStart) * k) / 8)])
    spokeHoles.push(hole)
  }
  marks.push(compoundFill([wheelOuter, ...spokeHoles], 'ink', { tone: 'shade' }))
  marks.push(strokeLine(wheelOuter, 'ink', { closed: true, stroke: 'fine' }))
  for (const h of spokeHoles) marks.push(strokeLine(h, 'ink', { closed: true, stroke: 'hairline' }))
  marks.push({ kind: 'circle', center: ew, radius: 7.2, role: 'ink', stroke: 'fine' }, dotMark(ew, 3.2, 'accent', 'deep'))

  // Authentic Swiss Lever Anchor Pallet Fork (entry/exit arms + fork horn + banking pins)
  const anchorPoly: Point[] = [
    [144, 67], [156, 68], [176, 94], [182, 95], [177, 102], [170, 99], [166, 104], [161, 98],
    [149, 82], [134, 83], [114, 78], [97, 87], [92, 80], [114, 67], [140, 65],
  ]
  marks.push(polyFill(anchorPoly, 'ink', 'wash'), strokeLine(anchorPoly, 'ink', { closed: true, stroke: 'fine' }))
  // Banking pins straddling the lever stem
  marks.push(dotMark([168, 78], 1.7, 'ink', 'deep'), dotMark([156, 96], 1.7, 'ink', 'deep'))
  const entryStone: Point[] = [[92, 80], [99, 85], [93, 95], [86, 90]]
  const exitStone: Point[] = [[129, 81], [137, 83], [132, 94], [124, 91]]
  marks.push(polyFill(entryStone, 'accent', 'deep'), strokeLine(entryStone, 'accent', { closed: true, stroke: 'fine' }), polyFill(exitStone, 'accent', 'deep'), strokeLine(exitStone, 'accent', { closed: true, stroke: 'fine' }), dotMark(pf, 3.0, 'accent', 'deep'))

  const bwOuter = Array.from({ length: 64 }, (_, i): Point => [bw[0] + 55 * cos((tau * i) / 64), bw[1] + 55 * sin((tau * i) / 64)])
  const bwInner = Array.from({ length: 64 }, (_, i): Point => [bw[0] + 47 * cos((tau * i) / 64), bw[1] + 47 * sin((tau * i) / 64)])
  marks.push(compoundFill([bwOuter, bwInner], 'ink', { tone: 'shade' }))
  marks.push({ kind: 'circle', center: bw, radius: 55, role: 'ink' }, { kind: 'circle', center: bw, radius: 47, role: 'ink', stroke: 'fine' })
  for (let i = 0; i < 3; i++) {
    const a = -0.3 + (tau * i) / 3
    marks.push(...variableRibbon((t) => [bw[0] + (9 + 39 * t) * cos(a), bw[1] + (9 + 39 * t) * sin(a)], (t) => 5.0 - 1.8 * t, 'ink', { steps: 8, tone: 'shade', outline: 'hairline' }))
  }
  for (let i = 0; i < 16; i++) {
    const a = (tau * i) / 16
    marks.push(strokeLine([[bw[0] + 55 * cos(a), bw[1] + 55 * sin(a)], [bw[0] + 59.5 * cos(a), bw[1] + 59.5 * sin(a)]], 'ink', { stroke: 'fine' }), dotMark([bw[0] + 59.5 * cos(a), bw[1] + 59.5 * sin(a)], 1.6, 'ink', 'deep'))
  }

  const springPts: Point[] = []
  for (let i = 0; i <= 220; i++) {
    const t = i / 220
    const a = t * 6.25 * tau + 0.5
    springPts.push([bw[0] + (7 + 33 * t) * cos(a), bw[1] + (7 + 33 * t) * sin(a)])
  }
  marks.push(strokeLine(springPts, 'accent', { stroke: 'hairline' }))
  marks.push(dotMark(bw, 7.8, 'ink', 'wash'), { kind: 'circle', center: bw, radius: 7.8, role: 'ink', stroke: 'fine' }, dotMark(bw, 3.5, 'accent', 'deep'))
  marks.push({ kind: 'circle', center: ew, radius: 39, role: 'guide', stroke: 'hairline', dash: 'dashed' }, { kind: 'circle', center: bw, radius: 43, role: 'guide', stroke: 'hairline', dash: 'dotted' })
  return marks
}

// ---------------------------------------------------------------------------
// 7. Quartz Crystal Cluster (Illustration · Exact 3D HLR + Crevice AO + Shadow)
// ---------------------------------------------------------------------------

export function buildQuartzFaces(): Face3D[] {
  const faces: Face3D[] = []
  const crystals = [
    { x: 0, y: 38, z: -6, r: 21, h: 122, tip: 31, tiltX: -0.04, tiltZ: 0.03, rot: 0.25, role: 'ink' as const },
    { x: -38, y: 42, z: 6, r: 15, h: 92, tip: 24, tiltX: 0.06, tiltZ: -0.26, rot: 0.58, role: 'ink' as const },
    { x: 38, y: 42, z: -10, r: 16, h: 98, tip: 25, tiltX: -0.08, tiltZ: 0.28, rot: 0.12, role: 'ink' as const },
    { x: -20, y: 46, z: 28, r: 12.5, h: 70, tip: 19, tiltX: 0.2, tiltZ: -0.18, rot: 0.44, role: 'accent' as const },
    { x: 24, y: 46, z: 24, r: 12.5, h: 66, tip: 18, tiltX: 0.22, tiltZ: 0.22, rot: 0.88, role: 'accent' as const },
    { x: -58, y: 48, z: -8, r: 10.5, h: 56, tip: 15, tiltX: -0.1, tiltZ: -0.5, rot: 0.22, role: 'ink' as const },
    { x: 58, y: 48, z: 6, r: 10.5, h: 54, tip: 15, tiltX: 0.08, tiltZ: 0.54, rot: 0.78, role: 'ink' as const },
  ]

  for (const c of crystals) {
    const transform = ([px, py, pz]: Vec3): Vec3 => {
      const x1 = px * cos(c.tiltZ) - py * sin(c.tiltZ)
      const y1 = px * sin(c.tiltZ) + py * cos(c.tiltZ)
      const y2 = y1 * cos(c.tiltX) - pz * sin(c.tiltX)
      const z2 = y1 * sin(c.tiltX) + pz * cos(c.tiltX)
      return [c.x + x1, c.y + y2, c.z + z2]
    }
    const baseRing: Vec3[] = []
    const topRing: Vec3[] = []
    for (let i = 0; i < 6; i++) {
      const a = c.rot + (tau * i) / 6
      const rr = c.r * (i % 2 === 0 ? 1.04 : 0.96)
      baseRing.push(transform([rr * cos(a), 0, rr * sin(a)]))
      topRing.push(transform([rr * 0.94 * cos(a), -c.h, rr * 0.94 * sin(a)]))
    }
    const apex = transform([0, -(c.h + c.tip), 0])

    for (let i = 0; i < 6; i++) {
      const next = (i + 1) % 6
      faces.push({ vertices: [baseRing[i], baseRing[next], topRing[next], topRing[i]], role: c.role, striations: c.h > 80 ? 7 : 4 })
      faces.push({ vertices: [topRing[i], topRing[next], apex], role: c.role })
    }
  }
  return faces
}

function quartzCluster(angle: number): Mark[] {
  const { marks } = renderHlrMesh(
    buildQuartzFaces(),
    { yaw: angle, pitch: -12, center: [160, 146], scale: 0.95, perspective: 520 },
    {
      lightDir: [-0.52, -0.58, 0.62],
      creaseAngleDeg: 22,
      ambientOcclusion: true,
      aoRays: 10,
      aoRadius: 60,
      lightModulatedSilhouettes: true,
      castShadowY: 50,
    },
  )

  const matrixPoly: Point[] = [[68, 192], [106, 187], [160, 185], [214, 187], [252, 194], [244, 214], [194, 222], [122, 222], [76, 212]]
  marks.push(polyFill(matrixPoly, 'ink', 'shade'))
  marks.push(
    ...voronoiStipple({
      contains: matrixPoly,
      bounds: [66, 184, 254, 224],
      count: 72,
      iterations: 4,
      gridRes: 34,
      minRadius: 0.42,
      maxRadius: 1.05,
      role: 'ink',
      tone: 'deep',
      density: (x, y) => smoothstep(184, 220, y) * 0.8 + smoothstep(120, 250, x) * 0.25,
    }),
  )
  marks.push(strokeLine(matrixPoly, 'ink', { closed: true, stroke: 'fine' }))
  return marks
}

// ---------------------------------------------------------------------------
// 8. Geodesic Observatory Dome (Mathematics · Exact 3D HLR + AO + Meridian)
// ---------------------------------------------------------------------------

export function buildObservatoryFaces(azimuthDeg: number): { dome: Face3D[]; drum: Face3D[]; scope: Face3D[] } {
  const az = ((52 + azimuthDeg) * PI) / 180
  const R = 74
  const dome: Face3D[] = []
  const drum: Face3D[] = []
  const scope: Face3D[] = []

  const rings = 5
  const sectors = 16
  const domePt = (lat: number, lon: number): Vec3 => [R * cos(lat) * cos(lon), -R * sin(lat), R * cos(lat) * sin(lon)]

  const inSlit = (lon: number, lat: number) => {
    let d = ((lon - az + PI) % tau) - PI
    if (d < -PI) d += tau
    return abs(d) < 0.24 && lat > 0.12
  }

  for (let j = 0; j < rings; j++) {
    const lat0 = (j * PI * 0.48) / rings
    const lat1 = ((j + 1) * PI * 0.48) / rings
    for (let i = 0; i < sectors; i++) {
      const lon0 = (i * tau) / sectors + (j % 2 ? PI / sectors : 0)
      const lon1 = ((i + 1) * tau) / sectors + (j % 2 ? PI / sectors : 0)
      if (inSlit((lon0 + lon1) * 0.5, (lat0 + lat1) * 0.5)) continue
      const a = domePt(lat0, lon0)
      const b = domePt(lat0, lon1)
      const c = domePt(lat1, lon1)
      const d = domePt(lat1, lon0)
      dome.push({ vertices: [a, d, b], role: 'ink' })
      if (j < rings - 1) dome.push({ vertices: [b, d, c], role: 'ink' })
    }
  }

  const drumH = 38
  for (let i = 0; i < sectors; i++) {
    const lon0 = (i * tau) / sectors
    const lon1 = ((i + 1) * tau) / sectors
    drum.push({
      vertices: [
        [R * 1.03 * cos(lon0), 1, R * 1.03 * sin(lon0)],
        [R * 1.03 * cos(lon1), 1, R * 1.03 * sin(lon1)],
        [R * 1.03 * cos(lon1), drumH, R * 1.03 * sin(lon1)],
        [R * 1.03 * cos(lon0), drumH, R * 1.03 * sin(lon0)],
      ],
      role: 'ink',
      striations: 2,
    })
  }

  const elev = 0.72
  const dir: Vec3 = [cos(elev) * cos(az), -sin(elev), cos(elev) * sin(az)]
  const side: Vec3 = [-sin(az), 0, cos(az)]
  const up: Vec3 = [dir[1] * side[2] - dir[2] * side[1], dir[2] * side[0] - dir[0] * side[2], dir[0] * side[1] - dir[1] * side[0]]
  const tubePt = (dist: number, ang: number, rad: number): Vec3 => [
    dir[0] * dist + (side[0] * cos(ang) + up[0] * sin(ang)) * rad,
    -14 + dir[1] * dist + (side[1] * cos(ang) + up[1] * sin(ang)) * rad,
    dir[2] * dist + (side[2] * cos(ang) + up[2] * sin(ang)) * rad,
  ]
  for (let i = 0; i < 8; i++) {
    const a0 = (i * tau) / 8
    const a1 = ((i + 1) * tau) / 8
    scope.push({ vertices: [tubePt(16, a0, 9.5), tubePt(16, a1, 9.5), tubePt(92, a1, 11.5), tubePt(92, a0, 11.5)], role: 'accent' })
  }

  return { dome, drum, scope }
}

function geodesicObservatory(azimuth: number): Mark[] {
  const marks: Mark[] = []
  const ringPts: Point[] = []
  for (let i = 0; i <= 72; i++) ringPts.push(clampPoint([160 + 104 * cos((i * tau) / 72), 188 + 26 * sin((i * tau) / 72)]))
  marks.push(strokeLine(ringPts, 'guide', { stroke: 'fine' }))
  for (let i = 0; i < 36; i++) {
    const a = (i * tau) / 36
    const major = i % 3 === 0
    const r0 = major ? 97 : 100
    marks.push(strokeLine([clampPoint([160 + r0 * cos(a), 188 + r0 * 0.25 * sin(a)]), clampPoint([160 + 104 * cos(a), 188 + 26 * sin(a)])], major ? 'accent' : 'guide', { stroke: 'hairline' }))
  }

  const { dome, drum, scope } = buildObservatoryFaces(azimuth)
  const hlr = renderHlrMesh(
    [...drum, ...dome, ...scope],
    { yaw: 12, pitch: -18, center: [160, 148], scale: 1.0, perspective: 540 },
    {
      lightDir: [-0.48, -0.62, 0.62],
      creaseAngleDeg: 14,
      ambientOcclusion: true,
      aoRays: 8,
      aoRadius: 60,
      lightModulatedSilhouettes: true,
    },
  )
  marks.push(...hlr.marks)
  return marks
}

// ---------------------------------------------------------------------------
// 9. Gorgonian Sea Fan (Biology · Dense Space Colonization + Anastomoses)
// ---------------------------------------------------------------------------

function seaFan(detail: number): Mark[] {
  const marks: Mark[] = []
  const fanDomain: ScalarField2D = (x, y) => {
    const lobeL = sdEllipse(x, y, 122, 98, 68, 76, -0.34)
    const lobeR = sdEllipse(x, y, 200, 106, 66, 72, 0.30)
    const crown = sdEllipse(x, y, 160, 72, 60, 48, 0.04)
    const stemBase = sdTaperedCapsule(x, y, [160, 200], [160, 152], 14, 34)
    return smin(smin(lobeL, lobeR, 26), smin(crown, stemBase, 24), 22)
  }

  const { marks: halo } = sdfToMarks(fanDomain, {
    bounds: [42, 18, 278, 212],
    cols: 58,
    rows: 50,
    role: 'accent',
    tone: 'mist',
    stroke: 'none',
    tolerance: 1.4,
  })
  marks.push(...halo)

  const rock: Point[] = [[102, 202], [134, 194], [160, 191], [188, 195], [218, 204], [208, 220], [160, 224], [112, 218]]
  marks.push(closedSpline(rock, 'ink', { paint: 'fill', tone: 'wash' }))
  marks.push(
    ...voronoiStipple({
      contains: rock,
      bounds: [100, 190, 220, 226],
      count: 48,
      iterations: 4,
      gridRes: 30,
      minRadius: 0.4,
      maxRadius: 0.95,
      role: 'ink',
      tone: 'deep',
      density: (x, y) => smoothstep(192, 222, y) * 0.8 + smoothstep(140, 216, x) * 0.25,
    }),
  )
  marks.push(closedSpline(rock, 'ink', { paint: 'stroke', stroke: 'fine' }))

  // Dense multi-order Space Colonization + Murray's Law branching colony
  const nodes = spaceColonization({
    contains: ([x, y]) => fanDomain(x, y) < -2,
    bounds: [46, 20, 274, 202],
    roots: [[160, 198]],
    attractors: 165 + detail * 42,
    influenceRadius: 32,
    killRadius: 5.8,
    stepSize: 4.1,
    maxIterations: 95,
    maxNodes: 205 + detail * 45,
    murrayExponent: 2.6,
    tipRadius: 0.36,
    maxRadius: 4.5,
    tropism: [0, -0.15],
    seed: 0.19,
  })

  // Gorgonian reticulated anastomoses: cross-bridges strictly between distant cousin branches (tree depth diff/separation)
  const ancestor = (id: number, hops: number) => {
    let cur = id
    for (let k = 0; k < hops && cur > 0; k++) cur = nodes[cur].parent
    return cur
  }
  let bridges = 0
  const maxBridges = 32 + detail * 10
  for (let i = 10; i < nodes.length && bridges < maxBridges; i += 2) {
    const a = nodes[i]
    const ancA = ancestor(a.id, 4)
    for (let j = i + 8; j < nodes.length && bridges < maxBridges; j += 3) {
      const b = nodes[j]
      if (ancestor(b.id, 4) === ancA) continue
      const d = hypot(a.pt[0] - b.pt[0], a.pt[1] - b.pt[1])
      if (d > 7 && d < 16) {
        marks.push(strokeLine([a.pt, b.pt], 'accent', { stroke: 'hairline' }))
        bridges++
        break
      }
    }
  }

  marks.push(
    ...renderColonizationTree(nodes, {
      role: 'ink',
      tipRole: 'accent',
      ribbonThreshold: 1.0,
      tipNodes: true,
    }),
  )

  return marks
}

// ---------------------------------------------------------------------------
// 10. Brain Coral Meander (Biology · Authentic Diploria Labyrinth Ridges)
// ---------------------------------------------------------------------------

function brainCoral(detail: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const cy = 120
  const rx = 96
  const ry = 84

  const dome: Point[] = Array.from({ length: 56 }, (_, i) => [cx + rx * cos((tau * i) / 56), cy + ry * sin((tau * i) / 56)])
  marks.push(closedSpline(dome, 'accent', { paint: 'fill', tone: 'wash' }))

  // Authentic Diploria labyrinthiformis meandroid ridge field:
  // Multi-octave curl/domain-warped harmonic labyrinth filling 100% of the hemispherical corallum!
  const freq = 0.135 + detail * 0.015
  const labyrinthField: ScalarField2D = (x, y) => {
    const nx = (x - cx) / rx
    const ny = (y - cy) / ry
    const r = hypot(nx, ny)
    if (r >= 0.96) return 0.5
    // Domain-warped organic phase creating genuine non-repeating meandering brain-coral channels
    const dx = x - cx
    const dy = y - cy
    const wx = dx + 19 * sin(dy * 0.052 + 0.8) + 11 * cos((dx - dy) * 0.041)
    const wy = dy + 19 * cos(dx * 0.049 - 0.5) + 11 * sin((dx + dy) * 0.039)
    const w2x = wx + 8.5 * sin(wy * 0.088 + 1.2)
    const w2y = wy + 8.5 * cos(wx * 0.084 - 0.7)
    const ridge = sin(w2x * freq + 1.3 * sin(w2y * freq * 0.78)) * 0.65 + cos(w2y * freq * 0.92 - 1.1 * cos(w2x * freq * 0.72)) * 0.35
    // Gently fade into the circular skeletal margin so ridges terminate naturally near the rim
    const rim = smoothstep(0.78, 0.96, r)
    return 0.08 + rim * 0.55 - ridge
  }

  // Extract continuous calcified ridge walls (collines) & valleys (ambulacra)
  const { marks: ridgeMarks, contours } = sdfToMarks(labyrinthField, {
    bounds: [cx - rx, cy - ry, cx + rx, cy + ry],
    cols: 84,
    rows: 74,
    role: 'ink',
    tone: 'shade',
    stroke: 'fine',
    tolerance: 0.75,
    minPoints: 8,
  })
  marks.push(...ridgeMarks)

  // Dense transverse calcified septocostae (parallel plates lining every meandroid ridge wall!)
  for (const loop of contours) {
    const n = loop.length
    const step = max(2, Math.floor(n / 22))
    for (let i = 0; i < n; i += step) {
      const prev = loop[(i - 1 + n) % n]
      const curr = loop[i]
      const next = loop[(i + 1) % n]
      const tx = next[0] - prev[0]
      const ty = next[1] - prev[1]
      const len = hypot(tx, ty) || 1
      const nx = -ty / len
      const ny = tx / len
      marks.push(
        strokeLine(
          [clampPoint([curr[0] - nx * 2.1, curr[1] - ny * 2.1]), clampPoint([curr[0] + nx * 2.1, curr[1] + ny * 2.1])],
          'ink',
          { stroke: 'hairline' },
        ),
      )
    }
  }

  // Spherical dome Voronoi stippling along the shadowed lower-right perimeter
  marks.push(
    ...voronoiStipple({
      contains: dome,
      bounds: [cx - rx, cy - ry, cx + rx, cy + ry],
      count: 74,
      iterations: 4,
      gridRes: 36,
      minRadius: 0.35,
      maxRadius: 0.84,
      role: 'ink',
      tone: 'deep',
      density: (x, y) => {
        const dx = (x - cx) / rx
        const dy = (y - cy) / ry
        const r = hypot(dx, dy)
        const dirShadow = smoothstep(-0.2, 0.9, dx * 0.65 + dy * 0.72)
        return min(0.92, smoothstep(0.58, 1.0, r) * 0.65 + dirShadow * 0.42)
      },
    }),
  )

  marks.push(closedSpline(dome, 'ink', { paint: 'stroke' }))
  return marks
}

// ---------------------------------------------------------------------------
// 11. Anatomical Skull Plate (Anatomy · Gray's Anatomy Norma Frontalis)
// ---------------------------------------------------------------------------

function skullPlate(detail: number): Mark[] {
  const marks: Mark[] = []
  const cx = 160
  const sym = (pts: Point[]): Point[] => [
    ...pts,
    ...pts
      .slice(1, -1)
      .reverse()
      .map(([x, y]): Point => [2 * cx - x, y]),
  ]

  // 1. Anatomically proportioned Norma Frontalis outer silhouette (height : bizygomatic ≈ 1.48 : 1):
  //    Broad parietal dome -> gentle temporal lines -> malar/zygomatic arches -> wide mandibular angles (gonion)
  //    -> oblique mandibular body -> sculpted mental protuberance (chin)
  const craniumAndFace = sym([
    [cx, 18], // Vertex
    [cx - 26, 21],
    [cx - 48, 34],
    [cx - 60, 56], // Parietal eminence
    [cx - 61, 80],
    [cx - 56, 98], // Slight temporal constriction above zygomatic process
    [cx - 59, 114], // Lateral orbital rim / frontozygomatic junction
    [cx - 62, 130], // Bizygomatic widest point (zygion)
    [cx - 57, 146], // Inferior zygomatic border
    [cx - 50, 156], // Masseteric notch / anterior ramus
    [cx - 48, 177], // Ascending mandibular ramus
    [cx - 44, 191], // Mandibular angle (gonion)
    [cx - 30, 208], // Mandibular body
    [cx - 14, 219], // Squared mental tubercle
    [cx, 220], // Gnathion (chin midline)
  ])

  // Anatomically shaped rounded-trapezoidal Orbital Cavities (wider than tall, sloping slightly inferolaterally)
  const orbitRing = (side: -1 | 1): Point[] => [
    [cx + side * 12, 102], // Medial supraorbital corner
    [cx + side * 28, 99], // Supraorbital arch crest
    [cx + side * 44, 103], // Superolateral corner
    [cx + side * 46, 117], // Lateral orbital rim
    [cx + side * 41, 129], // Inferolateral rim (tilted gently downward)
    [cx + side * 25, 130], // Infraorbital margin
    [cx + side * 12, 125], // Inferomedial lacrimal rim
    [cx + side * 10, 112], // Medial nasal wall
  ]
  const leftOrbit = orbitRing(-1)
  const rightOrbit = orbitRing(1)

  // Inverted-pear Piriform Nasal Aperture (narrow apex below nasal bones, broad rounded base, central nasal spine)
  const piriformAperture: Point[] = [
    [cx, 121], // Rhinion (inferior tip of nasal bones)
    [cx - 5, 129],
    [cx - 12, 142],
    [cx - 11, 152], // Rounded lateral nasal sill
    [cx - 4, 154],
    [cx, 150], // Anterior nasal spine projecting up at midline!
    [cx + 4, 154],
    [cx + 11, 152],
    [cx + 12, 142],
    [cx + 5, 129],
  ]

  // Sub-zygomatic infratemporal fossae (the dark triangular hollows under each zygomatic arch beside the maxilla!)
  const infraTempHollow = (side: -1 | 1): Point[] => [
    [cx + side * 40, 148],
    [cx + side * 54, 145],
    [cx + side * 49, 168],
    [cx + side * 38, 162],
  ]

  // Base cranial ivory wash with true even-odd transparent cutouts for orbits & piriform aperture
  marks.push(compoundFill([craniumAndFace, leftOrbit, rightOrbit, piriformAperture], 'ink', { tone: 'mist', smooth: true }))

  // Anatomical shadow planes (temporal fossae, sub-malar hollows, mandibular ramus & sub-mental shadow)
  for (const side of [-1, 1] as const) {
    // Temporal fossa concavity behind the lateral orbital rim
    const tempFossa: Point[] = [
      [cx + side * 48, 56],
      [cx + side * 60, 68],
      [cx + side * 59, 98],
      [cx + side * 49, 102],
      [cx + side * 46, 78],
    ]
    marks.push(closedSpline(tempFossa, 'ink', { paint: 'fill', tone: side === 1 ? 'shade' : 'wash' }))
    // Recessed infratemporal / sub-zygomatic shadow hollow
    marks.push(closedSpline(infraTempHollow(side), 'ink', { paint: 'fill', tone: 'shade' }))
    marks.push(closedSpline(infraTempHollow(side), 'ink', { paint: 'stroke', stroke: 'hairline' }))

    // Deep recessed orbital cavity + internal orbital anatomy (superior/inferior orbital fissures & optic canal!)
    const orb = side === -1 ? leftOrbit : rightOrbit
    marks.push(closedSpline(orb, 'ink', { paint: 'fill', tone: 'shade' }))
    // Deeper inner shadow cone inside upper-medial orbit
    const deepOrb: Point[] = orb.map(([x, y]) => [cx + side * 27 + (x - (cx + side * 27)) * 0.64, 113 + (y - 113) * 0.62])
    marks.push(closedSpline(deepOrb, 'ink', { paint: 'fill', tone: 'deep' }))
    // Optic canal + superior & inferior orbital fissures (signature osteological detail!)
    marks.push(
      dotMark([cx + side * 21, 113], 2.2, 'ink'),
      cubicSpline([[cx + side * 23, 113], [cx + side * 31, 108], [cx + side * 39, 105]], 'ink', { stroke: 'fine' }),
      cubicSpline([[cx + side * 26, 117], [cx + side * 34, 122], [cx + side * 40, 126]], 'ink', { stroke: 'hairline' }),
    )
    // Supraorbital notch & Infraorbital foramen directly below mid-orbit!
    marks.push(
      dotMark([cx + side * 21, 97], 1.15, 'ink', 'deep'),
      dotMark([cx + side * 24, 137], 1.65, 'ink', 'deep'),
      // Mental foramen on mandibular body below second premolar
      dotMark([cx + side * 24, 200], 1.55, 'ink', 'deep'),
    )
  }

  // Right-side volumetric cranial form shadow (light from upper-left!)
  const rightVaultShadow: Point[] = [
    [cx + 12, 20], [cx + 42, 30], [cx + 59, 54], [cx + 60, 96], [cx + 61, 130], [cx + 49, 190],
    [cx + 28, 212], [cx, 219], [cx + 22, 200], [cx + 38, 174], [cx + 48, 130], [cx + 46, 76], [cx + 32, 38],
  ]
  marks.push(closedSpline(rightVaultShadow, 'ink', { paint: 'fill', tone: 'wash' }))

  // Piriform nasal cavity internal anatomy: deep nasal recess, bony vomer septum & paired inferior nasal conchae!
  marks.push(closedSpline(piriformAperture, 'ink', { paint: 'fill', tone: 'deep' }))
  marks.push(
    strokeLine([[cx, 122], [cx, 151]], 'accent', { stroke: 'fine' }), // Vomer & perpendicular ethmoid plate
    cubicSpline([[cx - 11, 139], [cx - 6, 141], [cx - 4, 148]], 'ink', { stroke: 'hairline' }), // Left inferior concha
    cubicSpline([[cx + 11, 139], [cx + 6, 141], [cx + 4, 148]], 'ink', { stroke: 'hairline' }), // Right inferior concha
  )

  // --- Osteological Sutures & Surface Bony Landmarks ---
  // 1. Serrated Coronal & Sagittal Cranial Sutures across the upper vault
  const coronal: Point[] = []
  for (let i = 0; i <= 26; i++) {
    const t = i / 26
    const x = cx - 53 + 106 * t
    const y = 52 - 14 * sin(t * PI) + (i % 2 ? 1.4 : -1.4) * sin(t * PI)
    coronal.push(clampPoint([x, y]))
  }
  marks.push(strokeLine(coronal, 'accent', { stroke: 'hairline' }))

  // 2. Paired Nasal Bones + Frontonasal (nasion) & Internasal sutures
  marks.push(
    cubicSpline([[cx - 7, 98], [cx, 99], [cx + 7, 98]], 'accent', { stroke: 'hairline' }), // Frontonasal suture
    strokeLine([[cx, 99], [cx, 121]], 'ink', { stroke: 'hairline' }), // Internasal suture
    cubicSpline([[cx - 7, 98], [cx - 5, 111], [cx - 6, 123]], 'ink', { stroke: 'hairline' }),
    cubicSpline([[cx + 7, 98], [cx + 5, 111], [cx + 6, 123]], 'ink', { stroke: 'hairline' }),
  )

  // 3. Gentle Double-Arched Superciliary Ridges & Glabella + Temporal Lines + Zygomaticomaxillary Sutures
  marks.push(
    cubicSpline([[cx - 45, 98], [cx - 28, 91], [cx - 9, 94], [cx, 96], [cx + 9, 94], [cx + 28, 91], [cx + 45, 98]], 'ink', { stroke: 'fine' }),
  )
  for (const side of [-1, 1] as const) {
    // Temporal line sweeping cleanly from lateral orbital process up onto parietal bone
    marks.push(
      cubicSpline(
        [[cx + side * 46, 102], [cx + side * 51, 86], [cx + side * 49, 64], [cx + side * 42, 46]],
        'ink',
        { stroke: 'hairline' },
      ),
    )
    // Zygomaticomaxillary suture & malar cheekbone contour
    marks.push(
      cubicSpline([[cx + side * 31, 130], [cx + side * 38, 138], [cx + side * 46, 146]], 'accent', { stroke: 'hairline' }),
      // Mandibular ascending ramus anterior border & mental trigone shadow line
      cubicSpline([[cx + side * 48, 152], [cx + side * 44, 172], [cx + side * 36, 186]], 'ink', { stroke: 'hairline' }),
    )
  }
  // Sculpted mental protuberance (chin trigone contour)
  marks.push(cubicSpline([[cx - 15, 212], [cx - 6, 207], [cx, 209], [cx + 6, 207], [cx + 15, 212]], 'ink', { stroke: 'hairline' }))

  // --- Anatomically Contoured Upper & Lower Dental Arcades (Incisors, Canines, Premolars!) ---
  // Maxillary & Mandibular tooth widths (foreshortened naturally around the horseshoe arch)
  const upperSpec = [
    { x: -3.2, w: 5.8, h: 9.2, pointed: false }, // Central incisor L
    { x: 3.2, w: 5.8, h: 9.2, pointed: false }, // Central incisor R
    { x: -8.6, w: 4.5, h: 8.4, pointed: false }, // Lateral incisor L
    { x: 8.6, w: 4.5, h: 8.4, pointed: false }, // Lateral incisor R
    { x: -13.4, w: 4.6, h: 9.4, pointed: true }, // Canine L
    { x: 13.4, w: 4.6, h: 9.4, pointed: true }, // Canine R
    { x: -18.0, w: 4.2, h: 8.2, pointed: false }, // 1st premolar L
    { x: 18.0, w: 4.2, h: 8.2, pointed: false }, // 1st premolar R
    { x: -22.2, w: 3.8, h: 7.5, pointed: false }, // 2nd premolar L
    { x: 22.2, w: 3.8, h: 7.5, pointed: false }, // 2nd premolar R
    { x: -25.8, w: 3.3, h: 6.8, pointed: false }, // 1st molar L (foreshortened)
    { x: 25.8, w: 3.3, h: 6.8, pointed: false }, // 1st molar R
  ]
  for (const t of upperSpec) {
    const tx = cx + t.x
    const archCurve = 0.008 * t.x * t.x
    const yGum = 165.5 - archCurve
    const yTip = yGum + t.h
    const hw = t.w * 0.48
    const crown: Point[] = t.pointed
      ? [[tx - hw, yGum + 1.5], [tx, yGum], [tx + hw, yGum + 1.5], [tx + hw * 0.85, yTip - 2.5], [tx, yTip], [tx - hw * 0.85, yTip - 2.5]]
      : [[tx - hw, yGum + 1.4], [tx, yGum], [tx + hw, yGum + 1.4], [tx + hw * 0.9, yTip - 0.8], [tx, yTip], [tx - hw * 0.9, yTip - 0.8]]
    marks.push(polyFill(crown, 'ink', 'mist'), strokeLine(crown, 'ink', { closed: true, stroke: 'hairline' }))
  }

  const lowerSpec = [
    { x: -2.4, w: 4.2, h: 7.6 }, // Central incisor L
    { x: 2.4, w: 4.2, h: 7.6 }, // Central incisor R
    { x: -6.8, w: 4.2, h: 7.8 }, // Lateral incisor L
    { x: 6.8, w: 4.2, h: 7.8 }, // Lateral incisor R
    { x: -11.4, w: 4.4, h: 8.4 }, // Canine L
    { x: 11.4, w: 4.4, h: 8.4 }, // Canine R
    { x: -16.0, w: 4.2, h: 7.8 }, // 1st premolar L
    { x: 16.0, w: 4.2, h: 7.8 }, // 1st premolar R
    { x: -20.2, w: 3.9, h: 7.2 }, // 2nd premolar L
    { x: 20.2, w: 3.9, h: 7.2 }, // 2nd premolar R
    { x: -24.0, w: 3.4, h: 6.6 }, // 1st molar L
    { x: 24.0, w: 3.4, h: 6.6 }, // 1st molar R
  ]
  for (const t of lowerSpec) {
    const tx = cx + t.x
    const archCurve = 0.008 * t.x * t.x
    const yTop = 175.2 - archCurve
    const yGum = yTop + t.h
    const hw = t.w * 0.47
    const crown: Point[] = [
      [tx - hw * 0.9, yTop + 0.6], [tx, yTop], [tx + hw * 0.9, yTop + 0.6],
      [tx + hw, yGum - 1.4], [tx, yGum], [tx - hw, yGum - 1.4],
    ]
    marks.push(polyFill(crown, 'ink', 'mist'), strokeLine(crown, 'ink', { closed: true, stroke: 'hairline' }))
  }

  // --- Curvature-Aligned Cranial Engraving Streamlines & Density-Weighted Voronoi Stippling ---
  const craniumDomeField: ScalarField2D = (x, y) => sdEllipse(x, y, cx, 76, 61, 58, 0)
  const skullShade = (x: number, y: number) => {
    const dx = (x - cx) / 62
    const dy = (y - 96) / 100
    const rightLit = smoothstep(-0.15, 0.95, dx * 0.85 + dy * 0.25)
    const rim = smoothstep(0.55, 1.0, hypot((x - cx) / 61, (y - 78) / 60)) * (y < 110 ? 0.5 : 0.2)
    const jaw = smoothstep(186, 220, y) * 0.48
    return min(1, rightLit * 0.68 + rim + jaw)
  }

  marks.push(
    ...streamlineHatch({
      contains: ([x, y]) => {
        if (!pointInPolygon([x, y], craniumAndFace)) return false
        if (y > 160 && abs(x - cx) < 28) return false // Keep dental arcade & chin center crisp
        if (y > 96 && y < 134 && abs(x - cx) > 8 && abs(x - cx) < 48) return false // Skip orbits
        if (y > 118 && y < 156 && abs(x - cx) < 15) return false // Skip nasal cavity
        return true
      },
      bounds: [96, 22, 224, 218],
      direction: (x, y) => {
        if (y < 112) {
          const [nx, ny] = sdfNormal(craniumDomeField, x, y)
          return [-ny, nx]
        }
        return [x >= cx ? -0.35 : 0.35, 0.94]
      },
      shadow: skullShade,
      separation: 6.4 - detail * 0.32,
      threshold: 0.38,
      maxLines: 38 + detail * 5,
      role: 'ink',
      stroke: 'hairline',
    }),
  )

  marks.push(
    ...voronoiStipple({
      contains: craniumAndFace,
      bounds: [96, 20, 224, 220],
      count: 72 + detail * 9,
      iterations: 5,
      gridRes: 42,
      minRadius: 0.34,
      maxRadius: 0.82,
      role: 'ink',
      tone: 'deep',
      density: (x, y) => {
        if (y > 162 && y < 186 && abs(x - cx) < 28) return 0 // Keep teeth clean
        if (y > 98 && y < 132 && abs(x - cx) > 10 && abs(x - cx) < 46) return 0 // Skip orbits
        if (y > 120 && y < 154 && abs(x - cx) < 13) return 0 // Skip nasal cavity
        const s = skullShade(x, y)
        return s > 0.36 ? (s - 0.36) * 1.45 : 0
      },
    }),
  )

  // Crisp final anatomical outlines for cranium, orbital rims & piriform nasal aperture
  marks.push(
    closedSpline(craniumAndFace, 'ink', { paint: 'stroke' }),
    closedSpline(leftOrbit, 'ink', { paint: 'stroke', stroke: 'fine' }),
    closedSpline(rightOrbit, 'ink', { paint: 'stroke', stroke: 'fine' }),
    closedSpline(piriformAperture, 'ink', { paint: 'stroke', stroke: 'fine' }),
  )

  return marks
}

// ---------------------------------------------------------------------------
// 12. Precision Bevel / Spur Gear Assembly (Illustration · Exact 3D HLR)
// ---------------------------------------------------------------------------

export function buildGearAssemblyFaces(): Face3D[] {
  const faces: Face3D[] = []
  const teeth = 14
  const rRoot = 54
  const rTip = 72
  const halfT = 14

  const ringPts: { r: number; a: number }[] = []
  for (let i = 0; i < teeth; i++) {
    const a0 = (tau * i) / teeth
    const step = tau / teeth
    ringPts.push(
      { r: rRoot, a: a0 },
      { r: rTip, a: a0 + step * 0.18 },
      { r: rTip, a: a0 + step * 0.44 },
      { r: rRoot, a: a0 + step * 0.62 },
    )
  }

  const n = ringPts.length
  const topOuter: Vec3[] = ringPts.map(({ r, a }) => [r * 0.96 * cos(a), -halfT, r * 0.96 * sin(a)])
  const botOuter: Vec3[] = ringPts.map(({ r, a }) => [r * cos(a), halfT, r * sin(a)])
  const topWeb: Vec3[] = ringPts.map(({ a }) => [42 * cos(a), -halfT, 42 * sin(a)])

  for (let i = 0; i < n; i++) {
    const next = (i + 1) % n
    faces.push({ vertices: [botOuter[i], topOuter[i], topOuter[next], botOuter[next]], role: 'ink' })
    faces.push({ vertices: [topOuter[i], topWeb[i], topWeb[next], topOuter[next]], role: 'ink' })
  }

  faces.push(
    ...buildLatheFaces(
      [
        [42, -halfT],
        [42, -halfT + 5],
        [24, -halfT + 5],
        [24, -halfT - 10],
        [15, -halfT - 10],
      ],
      16,
      { role: 'ink', capBottom: false },
    ),
  )
  faces.push(
    ...buildLatheFaces(
      [
        [14.5, -halfT - 34],
        [14.5, halfT + 26],
      ],
      16,
      { role: 'accent', capTop: true, capBottom: true },
    ),
  )

  return faces
}

function precisionGear(angle: number): Mark[] {
  const { marks } = renderHlrMesh(
    buildGearAssemblyFaces(),
    { yaw: angle, pitch: -34, center: [160, 126], scale: 1.15, perspective: 520 },
    {
      lightDir: [-0.5, -0.62, 0.6],
      creaseAngleDeg: 24,
      showHidden: true,
      ambientOcclusion: true,
      aoRays: 8,
      aoRadius: 48,
      lightModulatedSilhouettes: true,
      castShadowY: 42,
    },
  )
  return marks
}

// ---------------------------------------------------------------------------
// Exported Study Definitions (12 High-Fidelity Folio Plates)
// ---------------------------------------------------------------------------

export const HIGH_FIDELITY_PLATES: readonly Study[] = [
  {
    id: 'chambered-nautilus',
    title: 'Chambered nautilus',
    category: 'Biology',
    provenance: 'illustrative',
    description:
      'Logarithmic shell cross-section with concave septa, central siphuncle, growth-line contour hatching and Voronoi stippling.',
    basis:
      'Equiangular spiral r(θ) = a·e^(bθ) with b = 0.175 in a 320 × 240 canvas. Concave cubic septa, siphuncle path, contour hatching and density-weighted Voronoi stippling. Illustrative natural history plate, not a species measurement.',
    tags: ['folio-plates', 'marine', 'spiral', 'engraving'],
    aliases: ['nautilus', 'logarithmic shell', 'cephalopod'],
    parameters: [{ key: 'detail', label: 'Chambers', min: 14, max: 24, step: 1, initial: 18 }],
    model: ({ detail }) => ({ marks: nautilus(detail) }),
  },
  {
    id: 'botanical-ginkgo',
    title: 'Ginkgo leaf plate',
    category: 'Biology',
    provenance: 'illustrative',
    description:
      'Bilobed maidenhair leaf with flabellate dichotomous venation, gently waved margin, basal Voronoi stippling and tapered petiole.',
    basis:
      'Parametric bilobed fan silhouette with parallel-flabellate binary venation forks and density-weighted Voronoi basal stippling. Illustrative botanical engraving, not a taxonomic key.',
    tags: ['folio-plates', 'botanical', 'leaf', 'engraving'],
    aliases: ['ginkgo biloba', 'maidenhair leaf', 'fan leaf'],
    parameters: [{ key: 'detail', label: 'Vein generations', min: 3, max: 5, step: 1, initial: 4 }],
    model: ({ detail }) => ({ marks: ginkgo(detail) }),
  },
  {
    id: 'scarab-carapace',
    title: 'Scarab carapace',
    category: 'Biology',
    provenance: 'illustrative',
    description:
      'Dorsal Scarabaeus plate featuring 6-dentate clypeus, fluted elytra, punctate striae, lamellate antennae and segmented fossorial legs.',
    basis:
      'Symmetric dorsal anatomy constructed from cubic splines, segmented femur-tibia-tarsus limbs with fossorial teeth, curved striae and Voronoi pronotum stippling. Illustrative entomological study, not a field specimen.',
    tags: ['folio-plates', 'entomology', 'insect', 'engraving'],
    aliases: ['beetle', 'coleoptera', 'scarab beetle'],
    parameters: [{ key: 'detail', label: 'Elytra striae', min: 5, max: 9, step: 1, initial: 7 }],
    model: ({ detail }) => ({ marks: scarab(detail) }),
  },
  {
    id: 'human-heart-plate',
    title: 'Cardiac plate',
    category: 'Anatomy',
    provenance: 'illustrative',
    description:
      'Sternocostal cardiac engraving with aortic arch, pulmonary bifurcation, venae cavae, Space-Colonization LAD coronaries and helical fibres.',
    basis:
      'Layered sternocostal anatomy combining SDF-blended cardiac chambers, great vessels, Space Colonization Murray’s-law LAD & RCA coronaries, bulbospiral RK4 streamlines and Voronoi stippling. Schematic anatomical plate, not for clinical use.',
    tags: ['folio-plates', 'cardiovascular', 'organ', 'sdf', 'engraving'],
    aliases: ['heart', 'aorta', 'coronary arteries'],
    parameters: [{ key: 'detail', label: 'Myocardial detail', min: 4, max: 8, step: 1, initial: 6 }],
    model: ({ detail }) => ({ marks: heartPlate(detail) }),
  },
  {
    id: 'achromatic-lens',
    title: 'Achromatic doublet',
    category: 'Physics',
    provenance: 'math-derived',
    description:
      'Cutaway optical barrel with cross-hatched housing, crown and flint glass elements and exact Snell-traced focusing rays.',
    basis:
      'Exact 2D vector Snell refraction (n₁ = 1.5168 crown, n₂ = 1.6477 flint) at three spherical surfaces (R = 82, −72, −240). Monochromatic ray trace; chromatic dispersion and coatings are omitted.',
    tags: ['folio-plates', 'optics', 'lens', 'engraving'],
    aliases: ['achromat', 'doublet lens', 'Snell refraction'],
    parameters: [{ key: 'aperture', label: 'Aperture rays', min: 3, max: 7, step: 2, initial: 5 }],
    model: ({ aperture }) => ({ marks: achromaticLens(aperture) }),
  },
  {
    id: 'mechanical-escapement',
    title: 'Anchor escapement',
    category: 'Illustration',
    provenance: 'illustrative',
    description:
      'Swiss lever watch escapement with club-tooth escape wheel, ruby pallet stones, banking pins, spiral hairspring and perlage bridge.',
    basis:
      'Geometric horological plate combining even-odd spoked wheel cutouts, asymmetric club-tooth contour, Swiss lever fork, Archimedean spiral hairspring and R2 perlage stippling. Static kinematic illustration, not a simulated gear train.',
    tags: ['folio-plates', 'horology', 'gears', 'engraving'],
    aliases: ['watch movement', 'swiss lever', 'balance wheel'],
    parameters: [{ key: 'teeth', label: 'Escape teeth', min: 11, max: 17, step: 2, initial: 15 }],
    model: ({ teeth }) => ({ marks: escapement(teeth) }),
  },
  {
    id: 'quartz-crystal-cluster',
    title: 'Quartz crystal cluster',
    category: 'Illustration',
    provenance: 'illustrative',
    description:
      'Seven intergrown hexagonal quartz prisms projected with exact 3D hidden-line removal, crevice ambient occlusion and growth striations.',
    basis:
      '3D hexagonal prisms with six-sided pyramidal terminations rendered with screen-space HLR, Fibonacci hemisphere crevice ambient occlusion, light-modulated silhouettes, hairline striations and cast shadow. Illustrative mineral geometry.',
    tags: ['folio-plates', 'mineralogy', 'crystals', 'hlr', 'engraving'],
    aliases: ['quartz', 'crystal cluster', 'hexagonal prism'],
    parameters: [{ key: 'angle', label: 'View azimuth (°)', min: -45, max: 45, step: 5, initial: 15 }],
    model: ({ angle }) => ({ marks: quartzCluster(angle) }),
  },
  {
    id: 'geodesic-observatory',
    title: 'Geodesic observatory',
    category: 'Mathematics',
    provenance: 'math-derived',
    description:
      'Subdivided 3D geodesic hemisphere dome with exact hidden-line removal, open meridian shutter, interior refractor and azimuth dial.',
    basis:
      'Triangulated spherical dome (R = 74) and cylindrical drum projected with perspective camera (d = 540), exact screen-space HLR, crevice AO and Lambert shading. Meridian slit rotates continuously with azimuth.',
    tags: ['folio-plates', 'architecture', 'geodesic', 'hlr', 'wireframe'],
    aliases: ['observatory dome', 'geodesic dome', 'telescope dome'],
    parameters: [{ key: 'azimuth', label: 'Dome azimuth (°)', min: -60, max: 60, step: 10, initial: 20 }],
    model: ({ azimuth }) => ({ marks: geodesicObservatory(azimuth) }),
  },
  {
    id: 'vascular-coral-fan',
    title: 'Gorgonian sea fan',
    category: 'Biology',
    provenance: 'illustrative',
    description:
      'Reticulated sea-fan colony grown via Space Colonization with Murray’s-law tapering, cross-branch anastomoses and reef stippling.',
    basis:
      'Deterministic Space Colonization over R2 auxin attractors with bottom-up Murray’s-law radius accumulation (k = 2.6), inter-branch anastomoses and Voronoi-stippled holdfast substrate. Generative marine illustration, not a species survey.',
    tags: ['folio-plates', 'marine', 'coral', 'growth', 'engraving'],
    aliases: ['sea fan', 'gorgonian', 'space colonization', 'Murray law'],
    parameters: [{ key: 'detail', label: 'Colony density', min: 1, max: 5, step: 1, initial: 3 }],
    model: ({ detail }) => ({ marks: seaFan(detail) }),
  },
  {
    id: 'brain-coral-meander',
    title: 'Brain coral meander',
    category: 'Biology',
    provenance: 'illustrative',
    description:
      'Diploria meandroid labyrinth evolved via Gray-Scott reaction-diffusion with radiating calcified septocostae and Voronoi dome shading.',
    basis:
      'Deterministic 2D Gray-Scott reaction-diffusion labyrinth (f = 0.037, k = 0.060) extracted via Marching Squares cubic contours, lined with transverse septocostae and Voronoi perimeter shading. Illustrative marine morphology.',
    tags: ['folio-plates', 'marine', 'coral', 'differential-growth', 'engraving'],
    aliases: ['brain coral', 'meander', 'turing labyrinth', 'sulci'],
    parameters: [{ key: 'detail', label: 'Growth stage', min: 1, max: 5, step: 1, initial: 3 }],
    model: ({ detail }) => ({ marks: brainCoral(detail) }),
  },
  {
    id: 'anatomical-skull-plate',
    title: 'Osteology skull plate',
    category: 'Anatomy',
    provenance: 'illustrative',
    description:
      'Norma frontalis human skull with trapezoidal orbits, orbital fissures, piriform aperture, nasal conchae, contoured dentition and mandible.',
    basis:
      'Anterior osteological proportions featuring cranial vault, coronal suture, temporal fossae, orbital fissures and optic canals, piriform nasal aperture with vomer and inferior conchae, infraorbital/mental foramina, contoured dental arcades and Voronoi shading. Schematic osteology plate, not a clinical reference.',
    tags: ['folio-plates', 'skeleton', 'cranium', 'sdf', 'engraving'],
    aliases: ['skull', 'cranium', 'orbits', 'osteology'],
    parameters: [{ key: 'detail', label: 'Engraving density', min: 4, max: 8, step: 1, initial: 6 }],
    model: ({ detail }) => ({ marks: skullPlate(detail) }),
  },
  {
    id: 'precision-bevel-gear',
    title: 'Bevel gear cutaway',
    category: 'Illustration',
    provenance: 'illustrative',
    description:
      '3D mechanical gear and stepped drive shaft rendered with exact hidden-line removal, dashed cutaway lines, crevice AO and cast shadow.',
    basis:
      'Extruded 14-tooth bevelled gear and lathed stepped shaft rendered through exact screen-space HLR, silhouette/crease extraction, analytical ray-cast crevice AO, dashed hidden construction edges and projected cast shadow. Illustrative CAD study.',
    tags: ['folio-plates', 'horology', 'gears', 'hlr', 'engraving'],
    aliases: ['bevel gear', 'spur gear', 'CAD cutaway', 'hidden line'],
    parameters: [{ key: 'angle', label: 'View angle (°)', min: -45, max: 45, step: 15, initial: 15 }],
    model: ({ angle }) => ({ marks: precisionGear(angle) }),
  },
]

export { marchingSquares, fitCubicCommands }
