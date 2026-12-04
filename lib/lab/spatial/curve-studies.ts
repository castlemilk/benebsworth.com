import { TAU, linspace } from './geometry'
import type { CameraView, SpatialFrame, SpatialLesson, SpatialLine, SpatialStop, Vec3 } from './types'
import { airTime, pulseDistance, transitTime } from './curve-measurements'
import { SPATIAL_CATALOG } from './catalog'

const ink = '#8cded5',
  construction = '#b298e4',
  marker = '#ffc171'
const line = (points: Vec3[], color = ink): SpatialLine => ({ points, color })
const trace = (f: (u: number) => Vec3, color = ink) => line(linspace(121, f), color)
const xy = (x: number, y: number): Vec3 => [x, y, 0]
const mix = (a: Vec3, b: Vec3, t: number): Vec3 => [
  a[0] + t * (b[0] - a[0]),
  a[1] + t * (b[1] - a[1]),
  a[2] + t * (b[2] - a[2]),
]
const dot = (position: Vec3, color = marker) => ({ position, color, size: 0.082 })
const deg = Math.PI / 180
const value = (label: string, number: number, unit = '') => ({
  label,
  value: number.toFixed(2) + (unit ? ' ' + unit : ''),
})

type Study = {
  view: CameraView
  inspectionStart?: number
  stops: SpatialStop[]
  knob: string
  unit: string
  range: [number, number, number]
  cases: [string, number][]
  legend: [string, string, string]
  note: string
  limit: string
  read: (k: number) => ReturnType<typeof value>[]
  draw: (k: number, phase: number) => SpatialFrame
}

const studies: Record<string, Study> = {
  'rolling-wheel': {
    view: 'front',
    stops: [{ label: 'Contact phase', fraction: 0 }, { label: 'Half a turn', fraction: 0.5 }],
    knob: 'Mark radius / wheel radius',
    unit: '',
    range: [0, 1.4, 0.05],
    cases: [
      ['On the rim', 1],
      ['Inside', 0.5],
      ['Beyond the rim', 1.3],
    ],
    legend: ['Mark trajectory', 'Wheel and road', 'Moving mark'],
    note: 'One turn carries the axle one circumference along the road. Only the ink mark moves when you change its distance from the axle.',
    limit: 'The wheel rolls without slipping. A mark beyond the rim represents a pin on an extended spoke.',
    read: (k) => [
      value('Travel per turn', TAU, 'radii'),
      value('Mark height at contact phase', 1 - k, 'radii'),
      value('Horizontal speed there / axle speed', 1 - k),
    ],
    draw(k, phase) {
      const r = 0.73,
        x = r * (phase - Math.PI)
      const pin = (t: number) => xy(r * (t - Math.PI - k * Math.sin(t)), r * (1 - k * Math.cos(t)) - 0.9)
      return {
        lines: [
          trace((u) => pin(u * TAU)),
          trace((u) => xy(x + r * Math.cos(TAU * u), r - 0.9 + r * Math.sin(TAU * u)), construction),
          line([xy(-2.8, -0.9), xy(2.8, -0.9)], construction),
          line([xy(x, r - 0.9), pin(phase)], marker),
        ],
        points: [dot(pin(phase))],
      }
    },
  },
  'unwinding-string': {
    view: 'front',
    stops: [{ label: 'String starts', fraction: 0 }, { label: 'Fully unwound', fraction: 1 }],
    knob: 'Unwinding angle',
    unit: '°',
    range: [20, 180, 1],
    cases: [
      ['Quarter turn', 90],
      ['Half turn', 180],
    ],
    legend: ['Tip path', 'Spool', 'Released arc and taut string'],
    note: 'Trace the tip of a taut string leaving a round spool. The straight length equals the arc that has come off the rim.',
    limit: 'The spool has unit radius. String thickness and stretch are omitted.',
    read: (k) => [
      value('Released length', k * deg, 'radii'),
      value('Tip distance from centre', Math.hypot(1, k * deg), 'radii'),
    ],
    draw(k, phase) {
      const sweep = k * deg,
        r = 0.72,
        t = (sweep * phase) / TAU
      const rim = (a: number) => xy(r * Math.cos(a), r * Math.sin(a))
      const tip = (a: number) => xy(r * (Math.cos(a) + a * Math.sin(a)), r * (Math.sin(a) - a * Math.cos(a)))
      return {
        lines: [
          trace((u) => tip(sweep * u)),
          trace((u) => rim(TAU * u), construction),
          trace((u) => rim(t * u), marker),
          line([rim(t), tip(t)], marker),
        ],
        points: [dot(tip(t)), dot(rim(t), construction)],
      }
    },
  },
  'hanging-chain': {
    view: 'front',
    stops: [{ label: 'Left support', fraction: 0 }, { label: 'Lowest point', fraction: 0.5 }, { label: 'Right support', fraction: 1 }],
    knob: 'Catenary parameter',
    unit: 'm',
    range: [1, 3, 0.1],
    cases: [
      ['Tight chain', 2.5],
      ['Deep sag', 1],
    ],
    legend: ['Hanging chain', 'Equal-height supports', 'Position along chain'],
    note: 'Hold the supports four metres apart and vary horizontal tension per unit weight. The moving dot visits equal lengths of chain in equal times.',
    limit: 'The curve is a static equilibrium of a uniform flexible chain. The dot is a distance marker.',
    read: (a) => [
      value('Sag', a * (Math.cosh(2 / a) - 1), 'm'),
      value('Chain length', 2 * a * Math.sinh(2 / a), 'm'),
    ],
    draw(a, phase) {
      const y = (x: number) => 1.1 + a * (Math.cosh(x / a) - Math.cosh(2 / a))
      const x = a * Math.asinh(((2 * phase) / TAU - 1) * Math.sinh(2 / a))
      return {
        lines: [trace((u) => xy(4 * u - 2, y(4 * u - 2))), line([xy(-2, 1.1), xy(2, 1.1)], construction)],
        points: [dot(xy(x, y(x))), dot(xy(-2, 1.1), construction), dot(xy(2, 1.1), construction)],
      }
    },
  },
  'torus-winding': {
    view: 'perspective',
    stops: [{ label: 'Start of strand', fraction: 0 }, { label: 'One lap', fraction: 0.5 }, { label: 'Two laps', fraction: 1 }],
    knob: 'Tube turns',
    unit: '',
    range: [1, 7, 2],
    cases: [
      ['Trefoil', 3],
      ['Five turns', 5],
      ['Single twist', 1],
    ],
    legend: ['Closed strand', 'Tube sections', 'Travelling point'],
    note: 'Follow two laps around the central hole. An odd number of turns around the tube closes one strand.',
    limit: 'The crossing in a flat view can hide a depth difference. Turn the model to inspect it.',
    read: (q) => [
      value('Laps around hole', 2),
      value('Turns around tube', q),
      value('Tube turns per lap', q / 2),
    ],
    draw(q, phase) {
      const torus = (a: number, b: number): Vec3 => [
        (1.45 + 0.55 * Math.cos(b)) * Math.cos(a),
        0.55 * Math.sin(b),
        (1.45 + 0.55 * Math.cos(b)) * Math.sin(a),
      ]
      const knot = (t: number) => torus(2 * t, q * t)
      return {
        lines: [
          ...Array.from({ length: 12 }, (_, i) => trace((u) => torus((i * TAU) / 12, u * TAU), construction)),
          trace((u) => knot(u * TAU)),
        ],
        points: [dot(knot(phase))],
      }
    },
  },
  'bezier-handles': {
    inspectionStart: 0.5,
    view: 'front',
    stops: [{ label: 'First anchor', fraction: 0 }, { label: 'Midpoint', fraction: 0.5 }, { label: 'Last anchor', fraction: 1 }],
    knob: 'First handle height',
    unit: '',
    range: [-1.8, 2, 0.1],
    cases: [
      ['High handle', 1.6],
      ['Level handle', 0],
      ['Low handle', -1.6],
    ],
    legend: ['Cubic curve', 'Control polygon', 'Interpolation at t'],
    note: 'Scrub the timeline to follow three rounds of straight-line interpolation. The amber point is the last remaining point.',
    limit: 'The timeline advances the parameter uniformly. Speed along the curve varies.',
    read: (h) => [
      value('First handle height', h),
      value('Height at t = 0.5', (3 * h - 3) / 8),
      value('Midpoint response per unit handle lift', 3 / 8),
    ],
    draw(h, phase) {
      const p = [xy(-2, 0), xy(-1, h), xy(1, -1), xy(2, 0)]
      const level = (points: Vec3[], t: number) => points.slice(1).map((b, i) => mix(points[i], b, t))
      const sample = (t: number) => level(level(level(p, t), t), t)[0]
      const t = phase / TAU,
        first = level(p, t),
        second = level(first, t)
      return {
        lines: [line(p, construction), trace(sample), { ...line(first, marker), opacity: 0.55 }, line(second, marker)],
        points: [
          ...p.map(position => ({ position, color: construction, size: 0.055 })),
          ...second.map(position => ({ position, color: marker, size: 0.055 })),
          dot(sample(t)),
        ],
      }
    },
  },
  'refracted-ray': {
    inspectionStart: airTime / transitTime,
    view: 'front',
    stops: [{ label: 'Pulse enters', fraction: 0 }, { label: 'At the interface', fraction: airTime / transitTime }, { label: 'End of glass path', fraction: 1 }],
    knob: 'Incidence angle',
    unit: '°',
    range: [0, 75, 1],
    cases: [
      ['Thirty degrees', 30],
      ['Sixty degrees', 60],
      ['Normal incidence', 0],
    ],
    legend: ['Ray in glass', 'Surface and normal', 'Pulse in air or glass'],
    note: 'Trace a pulse from air into glass of index 1.5. Each cross-mark is one unit of elapsed time. The marks sit closer together in glass.',
    limit:
      'The ray shows transmission through a flat interface. Reflected intensity and dispersion are omitted.',
    read: (a) => [
      value('Refracted angle', Math.asin(Math.sin(a * deg) / 1.5) / deg, '°'),
      value('Glass speed / air speed', 1 / 1.5),
    ],
    draw(a, phase) {
      const b = Math.asin(Math.sin(a * deg) / 1.5),
        origin = xy(0, 0)
      const start = xy(-2 * Math.sin(a * deg), 2 * Math.cos(a * deg)),
        end = xy(2 * Math.sin(b), -2 * Math.cos(b))
      const distance = pulseDistance(phase / TAU)
      const tick = (from: Vec3, to: Vec3, fraction: number) => {
        const [x, y] = mix(from, to, fraction)
        const dx = (to[1] - from[1]) * 0.045, dy = (from[0] - to[0]) * 0.045
        return line([xy(x - dx, y - dy), xy(x + dx, y + dy)], construction)
      }
      return {
        lines: [
          line([xy(-2.4, 0), xy(2.4, 0)], construction),
          line([xy(0, -2), xy(0, 2)], construction),
          line([start, origin], marker),
          line([origin, end]),
          tick(start, origin, 0.5),
          tick(origin, end, 1 / 3),
          tick(origin, end, 2 / 3),
        ],
        surfaces: [{
          vertices: [[-2.4, 0, -0.02], [2.4, 0, -0.02], [2.4, -2.1, -0.02], [-2.4, -2.1, -0.02]],
          indices: [0, 1, 2, 0, 2, 3], color: ink, opacity: 0.08,
        }],
        points: [dot(distance < 2 ? mix(start, origin, distance / 2) : mix(origin, end, (distance - 2) / 2))],
      }
    },
  },
  'parabolic-focus': {
    view: 'front',
    stops: [{ label: 'Plane wavefront', fraction: 0 }, { label: 'At the focus', fraction: 1 }],
    knob: 'Focal length',
    unit: 'm',
    range: [0.65, 1.6, 0.05],
    cases: [
      ['One metre', 1],
      ['Shallow mirror', 1.5],
      ['Deep mirror', 0.7],
    ],
    legend: ['Reflected rays', 'Mirror profile', 'Pulse front'],
    note: 'Parallel rays start together on the same horizontal line. Follow the dots until they meet at the focus.',
    limit: 'This is a cross-section of an ideal reflector. The rays arrive parallel to its axis.',
    read: (f) => [
      value('Vertex to focus', f, 'm'),
      value('Path from y = 2 m', 2 + f, 'm'),
      value('Mirror height at x = 1 m', 1 / (4 * f), 'm'),
    ],
    draw(f, phase) {
      const y = (x: number) => (x * x) / (4 * f),
        focus = xy(0, f - 0.8)
      const lines = [
        trace((u) => {
          const x = 3.6 * u - 1.8
          return xy(x, y(x) - 0.8)
        }, construction),
      ]
      const points = [dot(focus, ink)]
      for (const x of [-1.55, -0.8, 0, 0.8, 1.55]) {
        const start = xy(x, 1.2),
          hit = xy(x, y(x) - 0.8),
          before = 2 - y(x),
          travel = ((2 + f) * phase) / TAU
        lines.push(line([start, hit, focus]))
        points.push(
          dot(
            travel < before
              ? mix(start, hit, travel / before)
              : mix(hit, focus, (travel - before) / (f + y(x))),
          ),
        )
      }
      return { lines, points }
    },
  },
  'helical-pitch': {
    inspectionStart: 0.5,
    view: 'perspective',
    stops: [{ label: 'Start seam', fraction: 0 }, { label: 'Half a turn', fraction: 0.5 }, { label: 'Full turn', fraction: 1 }],
    knob: 'Rise per turn',
    unit: 'm',
    range: [0.25, 2.5, 0.05],
    cases: [
      ['One metre rise', 1],
      ['Steep thread', 2.4],
      ['Fine thread', 0.3],
    ],
    legend: ['Helical path', 'Axial rise and base circle', 'Moving point'],
    note: 'Keep the radius at one metre. The vertical guide shows the axial rise while the point completes a turn.',
    limit:
      'The path follows one ideal thread centreline. Flank shape and friction do not enter the length calculation.',
    read: (p) => [
      value('One turn of thread', Math.hypot(TAU, p), 'm'),
      value('Lead angle', Math.atan(p / TAU) / deg, '°'),
    ],
    draw(p, phase) {
      const helix = (u: number): Vec3 => [Math.cos(TAU * u), p * (u - 0.5), Math.sin(TAU * u)]
      return {
        lines: [
          trace(helix),
          trace((u) => [Math.cos(TAU * u), -p / 2, Math.sin(TAU * u)], construction),
          { ...trace((u) => [Math.cos(TAU * u), p / 2, Math.sin(TAU * u)], construction), opacity: 0.38 },
          line(
            [
              [1, -p / 2, 0],
              [1, p / 2, 0],
            ],
            construction,
          ),
        ],
        points: [dot(helix(phase / TAU))],
      }
    },
  },
  'scope-figures': {
    view: 'front',
    stops: [{ label: 'Horizontal peak', fraction: 0 }, { label: 'Zero crossing', fraction: 0.25 }],
    knob: 'Relative phase',
    unit: '°',
    range: [0, 90, 1],
    cases: [
      ['Eighth cycle', 45],
      ['In step', 0],
      ['Quarter cycle', 90],
    ],
    legend: ['XY trace', 'Signal axes', 'Sample pair'],
    note: 'Each sample supplies a horizontal and a vertical voltage. Both channels swing through the same range while their relative phase changes the trace.',
    limit: 'Both signals are ideal sinusoids at the same frequency and amplitude.',
    read: (a) => [
      value('Vertical signal at horizontal peak', Math.cos(a * deg), 'V'),
      value('Enclosed area', Math.PI * Math.sin(a * deg), 'V²'),
    ],
    draw(a, phase) {
      const sample = (t: number) => xy(1.5 * Math.cos(t), 1.5 * Math.cos(t + a * deg)),
        p = sample(phase)
      return {
        lines: [
          trace((u) => sample(TAU * u)),
          line([xy(-1.8, 0), xy(1.8, 0)], construction),
          line([xy(0, -1.8), xy(0, 1.8)], construction),
          line([xy(p[0], 0), p, xy(0, p[1])], marker),
        ],
        points: [dot(p)],
      }
    },
  },
  'sphere-to-plane': {
    view: 'perspective',
    stops: [{ label: 'Prime meridian', fraction: 0 }, { label: 'Quarter turn', fraction: 0.25 }],
    knob: 'Latitude',
    unit: '°',
    range: [-60, 45, 1],
    cases: [
      ['Thirty north', 30],
      ['Equator', 0],
      ['Thirty south', -30],
    ],
    legend: ['Projected circle', 'Sphere meridians', 'Projection line'],
    note: 'Cast a straight line from the north pole through the moving point. Its intersection with the equatorial plane traces the projected circle.',
    limit: 'The north pole has no finite image. The displayed latitudes keep the projected circle on screen.',
    read: (a) => [
      value('Latitude circle radius', Math.cos(a * deg)),
      value('Projected radius', Math.cos(a * deg) / (1 - Math.sin(a * deg))),
    ],
    draw(a, phase) {
      const angle = a * deg,
        radius = Math.cos(angle) / (1 - Math.sin(angle))
      const circle = (r: number, y: number, t: number): Vec3 => [r * Math.cos(t), y, r * Math.sin(t)]
      const p = circle(Math.cos(angle), Math.sin(angle), phase),
        foot = circle(radius, 0, phase),
        pole: Vec3 = [0, 1, 0]
      const lines = Array.from({ length: 8 }, (_, i) =>
        trace(
          (u) => circle(Math.cos(Math.PI * (u - 0.5)), Math.sin(Math.PI * (u - 0.5)), (i * TAU) / 8),
          construction,
        ),
      )
      lines.push(
        trace((u) => circle(radius, 0, TAU * u)),
        trace((u) => circle(Math.cos(angle), Math.sin(angle), TAU * u), construction),
        line([pole, angle < 0 ? p : foot], marker),
      )
      return { lines, points: [dot(p), dot(foot, ink), dot(pole)] }
    },
  },
}

export function curveLesson(slug: string): SpatialLesson | undefined {
  const entry = SPATIAL_CATALOG.find((item) => item.slug === slug)
  if (!entry || !Object.hasOwn(studies, slug)) return undefined
  const s = studies[entry.slug]
  const [min, max, step] = s.range
  return {
    ...entry,
    description: entry.blurb,
    accent: ink,
    initialView: s.view,
    inspectionStart: s.inspectionStart,
    cameraDistance: entry.slug === 'rolling-wheel' ? 8.5 : 7,
    stops: s.stops,
    defaults: { setting: s.cases[0][1] },
    controls: [{ key: 'setting', label: s.knob, unit: s.unit, min, max, step }],
    presets: s.cases.map(([label, setting]) => ({ label, params: { setting } })),
    legend: s.legend.map((label, i) => ({ label, color: [ink, construction, marker][i] })),
    explanation: s.note,
    limitation: s.limit,
    readouts: (p) => s.read(p.setting),
    build: (p, t) => s.draw(p.setting, t),
  }
}
