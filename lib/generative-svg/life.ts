import { closePath, moveTo, cubicTo, type Study, type Point, type Mark, type InkRole } from './definition'
import { tau, range, polar, line, ring, fill, sample, dial } from './primitives'

const { PI, cos, sin, sqrt, abs } = Math
// A specimen is a visual abstraction. Controls change the engraving, not specimen measurements.
function specimen(
  category: 'Anatomy' | 'Biology',
  id: string,
  title: string,
  tags: string[],
  aliases: string[],
  description: string,
  basis: string,
  [label, min, initial, max]: [string, number, number, number],
  draw: (n: number) => Mark[],
): Study {
  return {
    id,
    title,
    category,
    provenance: 'illustrative',
    tags,
    aliases,
    description,
    basis: basis + ' Schematic, not to scale.',
    parameters: [{ key: 'detail', label, min, initial, max, step: 1 }],
    model: ({ detail }) => ({ marks: draw(detail) }),
  }
}
const biology = (...args: Tail) => specimen('Biology', ...args)
const anatomy = (...args: Tail) => specimen('Anatomy', ...args)
type Tail = Parameters<typeof specimen> extends [string, ...infer T] ? T : never
function ellipse(x: number, y: number, w: number, h: number, role: InkRole = 'ink') {
  return line(
    sample((t) => [x + w * cos(t * tau), y + h * sin(t * tau)], 48),
    role,
  )
}
function curve(start: Point, segments: [Point, Point, Point][], role: InkRole = 'ink', fine = false): Mark {
  return {
    kind: 'path',
    paint: 'stroke',
    role,
    stroke: fine ? 'fine' : undefined,
    commands: [moveTo(start), ...segments.map(([a, b, c]) => cubicTo(a, b, c))],
  }
}
const stroke = (points: Point[], role: InkRole = 'ink'): Mark => ({ kind: 'line', role, points })
// Fit periodic cubic splines through a sparse ring of landmarks. Keeping all
// contours in the common mark format preserves export, recolouring and layering.
function skin(
  fn: (a: number) => Point,
  role: InkRole = 'accent',
  tone: 'wash' | 'shade' = 'wash',
  steps = 20,
): Mark {
  const points = range(steps).map((i) => fn((i * tau) / steps))
  const at = (i: number) => points[(i + steps) % steps]
  const control = (i: number, k: number): Point => [
    at(i)[0] + (k * (at(i + 1)[0] - at(i - 1)[0])) / 6,
    at(i)[1] + (k * (at(i + 1)[1] - at(i - 1)[1])) / 6,
  ]
  return {
    kind: 'path',
    role,
    paint: 'fill',
    tone,
    commands: [
      moveTo(at(0)),
      ...range(steps).map((i) => cubicTo(control(i, 1), control(i + 1, -1), at(i + 1))),
      closePath(),
    ],
  }
}
const film = (
  x: number,
  y: number,
  w: number,
  h: number,
  role: InkRole = 'accent',
  tone: 'wash' | 'shade' = 'wash',
) => skin((a) => [x + w * cos(a), y + h * sin(a)], role, tone, 10)
const wash = (points: Point[], role: InkRole = 'accent', tone: 'wash' | 'shade' = 'wash'): Mark => ({
  ...(fill(points, role) as Extract<Mark, { kind: 'path'; paint: 'fill' }>),
  tone,
})
// Vary the width along a stroke while preserving the direction of its centre line.
function taper(fn: (t: number) => Point, width: number, role: InkRole = 'ink', steps = 18): Mark {
  const side = (sign: number) =>
    sample((t) => {
      const [x, y] = fn(t),
        a = fn(Math.max(0, t - 0.005)),
        b = fn(Math.min(1, t + 0.005))
      const dx = b[0] - a[0],
        dy = b[1] - a[1],
        w = (sign * width * (1 - t) ** 0.65) / (Math.hypot(dx, dy) || 1)
      return [x - w * dy, y + w * dx]
    }, steps)
  return fill([...side(1), ...side(-1).reverse()], role)
}
function helix(n: number): Mark[] {
  const axis = (t: number) => 124 + 19 * sin(5 * t) - 27 * t
  const p = (t: number, s: number): Point => [31 + 258 * t, axis(t) + s * 54 * cos(t * tau * n + 0.65)]
  const marks: Mark[] = []
  const count = n * 12
  for (const i of range(count)) {
    const t = (i + 0.5) / count
    const a = p(t, -1),
      b = p(t, 1),
      mid: Point = [a[0], axis(t)]
    marks.push(stroke([a, mid], 'accent'), line([mid, b]))
  }
  // Switch the foreground ribbon at each half turn.
  for (const i of range(n * 2 + 1)) {
    const lo = Math.max(0, (i * PI - 0.65) / (tau * n)),
      hi = Math.min(1, ((i + 1) * PI - 0.65) / (tau * n))
    for (const s of [i % 2 ? 1 : -1, i % 2 ? -1 : 1]) {
      const edge = (side: number) =>
        sample((u) => {
          const t = lo + u * (hi - lo),
            [x, y] = p(t, s)
          return [x + side * 3.4, y + side * 3.4]
        }, 28)
      const role = s === 1 ? 'ink' : 'accent'
      const ribbon = [...edge(-1), ...edge(1).reverse()]
      marks.push((i % 2 ? 1 : -1) === s ? wash(ribbon, role, 'shade') : fill(ribbon, role), line(edge(-1), role))
    }
  }
  return marks
}

function mitochondrion(n: number): Mark[] {
  const map = (u: number, v: number): Point => [
    160 + 113 * u + 8 * v,
    102 + 43 * u * u - 26 * u + (56 - 8 * u) * v,
  ]
  const edge = (r: number) => (a: number) => map(r * cos(a), r * sin(a))
  const marks: Mark[] = [
    skin(edge(1), 'ink'),
    skin(edge(0.93)),
    stroke(sample((t) => edge(1)(tau * t), 112)),
    line(
      sample((t) => edge(0.917)(tau * t), 96),
      'accent',
    ),
  ]
  for (const i of range(n)) {
    const u = -0.81 + (1.62 * (i + 0.5)) / n,
      s = i % 2 ? 1 : -1,
      h = sqrt(0.84 - u * u),
      l = 0.32 + (0.39 * (1 + cos(i * 3.85))) / 2
    const rib = (side: number) =>
      sample((t) => {
        const w = (0.21 / n + 0.025) * sqrt(Math.max(0, 1 - t ** 6))
        return map(u + side * w + ((0.18 * sin(t * 5 + i) + 0.27 * sin(i * 4)) * t) / n, s * h * (1 - (1 + l) * t))
      }, 22)
    const fold = [...rib(1), ...rib(-1).reverse()]
    marks.push(wash(fold, 'accent', 'shade'), line(fold, 'accent'))
  }
  for (const i of range(43)) {
    const a = i * 2.4,
      r = 0.8 * sqrt((i + 0.5) / 43)
    const [x, y] = map(r * cos(a), r * sin(a))
    marks.push(film(x, y, 1.3 + 0.55 * cos(i), 1.3, 'ink', 'shade'))
  }
  return marks
}

function cell(n: number): Mark[] {
  const shape =
    (r: number) =>
    (a: number): Point => {
      const d = r * (1 + 0.085 * sin(3 * a) + 0.04 * cos(5 * a) + 0.027 * sin(8 * a))
      return [157 + 114 * d * cos(a), 118 + 90 * d * sin(a)]
    }
  const nucleus = (a: number): Point => [139 + 36 * cos(a) + 3 * sin(2 * a), 110 + 33 * sin(a) + 2 * cos(4 * a)]
  const marks: Mark[] = [
    skin(shape(1), 'ink', 'wash', 48),
    stroke(sample((t) => shape(1)(t * tau), 128)),
    line(sample((t) => shape(0.96)(t * tau), 128)),
    skin(nucleus, 'accent', 'shade', 32),
    line(
      sample((t) => nucleus(t * tau), 96),
      'accent',
    ),
    film(134, 110, 14, 12, 'ink', 'shade'),
    ellipse(134, 110, 13, 11),
    film(131, 108, 8, 7, 'accent', 'shade'),
  ]
  for (const i of range(n)) {
    const a = i * 2.4,
      r = 17 + (12 * (i % 5)) / 5
    marks.push(film(139 + r * cos(a), 110 + r * sin(a), 2 + sin(i), 2, 'ink', 'shade'))
  }
  for (const i of range(6)) {
    const points = sample((t) => {
      const a = -1.55 + t * 2.98 + 0.12 * sin(i * 1.3),
        r = 42 + i * 5 + 3 * sin(a * 5 + i * 0.6)
      return [139 + r * cos(a), 110 + r * 0.89 * sin(a)]
    }, 38)
    marks.push(line(points, i % 2 ? 'ink' : 'accent'))
    for (const j of range(6)) {
      const [x, y] = points[2 + j * 6]
      marks.push(film(x + 1.4, y, 1.2, 1.2, 'ink', 'shade'))
    }
  }
  for (const i of range(5)) {
    const fn = (t: number): Point => [102 + 70 * t + 3 * sin(i), 158 + i * 4 + 6 * sin(PI * t) + 6 * t]
    marks.push(taper(fn, 1.8, 'accent'))
  }
  for (const [x, y, a] of [
    [90, 79, 0.5],
    [83, 139, -0.6],
    [231, 92, 1.3],
    [202, 166, -0.8],
  ]) {
    const local = (u: number, v: number): Point => [x + u * cos(a) - v * sin(a), y + u * sin(a) + v * cos(a)]
    const edge = (b: number) => local(17 * cos(b), 7 * sin(b) + 3 * cos(2 * b))
    marks.push(
      skin(edge, 'accent', 'shade'),
      line(sample((t) => edge(t * tau), 32)),
      line(
        sample((t) => local(-13 + 26 * t, 3 * sin(t * tau * 4) + 3 * cos(2 * t * PI)), 30),
        'accent',
      ),
    )
  }
  for (const i of range(38)) {
    const [x, y] = shape(0.73 + 0.16 * cos(i * 1.7))(i * 2.4),
      r = 1.5 + 1.1 * sin(i * 4)
    marks.push(film(x, y, r, r, 'ink', 'shade'))
  }
  return marks
}
function chloroplast(n: number): Mark[] {
  const edge =
    (r: number) =>
    (a: number): Point => [160 + r * 122 * cos(a), 120 + r * 69 * sin(a) - 20 * r * cos(a) + 6 * cos(2 * a)]
  const marks: Mark[] = [
    skin(edge(1)),
    skin(edge(0.91)),
    stroke(sample((t) => edge(1)(t * tau), 96)),
    line(
      sample((t) => edge(0.94)(t * tau), 96),
      'accent',
    ),
  ]
  for (const j of range(3))
    marks.push(
      line(
        sample((t) => [62 + 196 * t, 132 - 34 * t + 9 * sin(8 * t) + 5 * j]),
        'ink',
      ),
    )
  for (const i of range(n)) {
    const x = 77 + (166 * i) / (n - 1),
      y = 122 - (x - 160) * 0.15 + 9 * cos(4 * i),
      w = Math.min(24, 74 / (n - 1)),
      count = 5 + (i % 4)
    for (const j of range(count)) {
      const cx = x + 2 * sin(i + j * 0.4),
        cy = y + 6 * (j - count / 2)
      marks.push(film(cx, cy, w, 5, 'accent', 'shade'), ellipse(cx, cy, w, 5, j === 0 ? 'ink' : 'accent'))
    }
  }
  for (const i of range(27)) {
    const [x, y] = edge(0.79 + 0.07 * sin(i))(i * 2.4)
    marks.push(film(x, y, 1.7, 1.3, 'ink', 'shade'))
  }
  return marks
}

function leaf(n: number): Mark[] {
  const axis = (t: number) => 121 + 85 * t - 14 * sin(PI * t)
  const edge = (t: number, s: number): Point => {
    const w = (67 + 7 * s) * sin(PI * t) ** 0.88 * (1 + 0.2 * cos(PI * t)) * (1 + 0.019 * sin(t * 124 + s))
    return [axis(t) + s * w, 200 - 183 * t + s * 16 * sin(t * PI)]
  }
  const marks: Mark[] = []
  for (const s of [-1, 1]) {
    const outline = [...sample((t) => edge(t, s), 156), ...sample((t) => edge(t, 0), 32).reverse()]
    marks.push(wash(outline, 'accent', s === 1 ? 'shade' : 'wash'), line(outline, 'accent'))
    for (const i of range(n)) {
      const t = (i + 0.3 + 0.17 * s) / (n + 1),
        reach = t + 0.16 * (1 - t)
      const vein = (u: number): Point => {
        const v = t + (reach - t) * (1 - (1 - u) ** 2),
          a = edge(v, 0),
          b = edge(v, s)
        return [a[0] + u * (b[0] - a[0]), a[1] + u * (b[1] - a[1])]
      }
      marks.push(taper(vein, 0.85, 'ink'))
      for (const j of range(5)) {
        const u = 0.15 + j * 0.14,
          [x, y] = vein(u),
          [bx, by] = vein(u + 0.18)
        marks.push(taper((v) => [x + v * (bx - x), y + v * (by - y) - v * (1 - t) * 10], 0.42, 'accent', 6))
      }
    }
  }
  marks.push(taper((t) => [axis((205 * t - 22) / 183), 222 - 205 * t], 2.55))
  return marks
}
function fern(n: number): Mark[] {
  const hub = (t: number): Point => [109 + 102 * t * t - 9 * sin(PI * t), 219 - 197 * t]
  const marks: Mark[] = [taper(hub, 2.7)]
  for (const i of range(n))
    for (const s of [-1, 1]) {
      const t = (i + 0.95 + s * 0.21) / (n + 1),
        [x, y] = hub(t),
        l = (1 - t) ** 0.76 * (s < 0 ? 83 : 132) * (1 + 0.085 * sin(6 * i + s)) + 6
      const mid = (u: number): Point => [
        x + s * l * u,
        y - l * (0.21 * u + 0.21 * u * u + 0.045 * sin(5 * u + i) * u),
      ]
      const edge = (side: number) =>
        sample((u) => {
          const [px, py] = mid(u)
          return [
            px,
            py +
              side *
                (1.3 + Math.min(7, 76 / n)) *
                sin(PI * u) ** 0.71 *
                (0.78 + 0.22 * cos(PI * 18 * u)) *
                (1 - 0.45 * t),
          ]
        }, 60)
      const outline = [...edge(1), ...edge(-1).reverse()]
      marks.push(wash(outline, 'accent', 'shade'), line(outline, 'accent'), taper(mid, 0.78))
      for (const j of range(7)) {
        const u = 0.08 + 0.11 * j,
          [a, b] = mid(u),
          [c, d] = mid(u + 0.09)
        marks.push(
          line(
            [
              [a, b],
              [c, d - 3 * sin(u * PI)],
            ],
            'accent',
          ),
        )
      }
    }
  return marks
}
function diatom(n: number): Mark[] {
  const marks: Mark[] = [
    film(160, 120, 96, 96),
    ring(96),
    ring(92, 'accent'),
    ring(86),
    ring(26),
    ring(18, 'accent'),
    film(160, 120, 13, 13, 'accent', 'shade'),
  ]
  for (const i of range(n)) {
    const a = (tau * i) / n
    marks.push(line(sample((t) => polar(26 + 60 * t, a + 0.1 * sin(t * PI)), 16)))
    for (const j of range(7)) {
      const r = 30 + 8.5 * j,
        b = a + PI / n + 0.1 * sin(((r - 26) * PI) / 60),
        size = 1.15 + j * 0.28
      marks.push(ring(size, 'accent', polar(r, b)))
    }
    marks.push(line([polar(88, a), polar(95, a)]))
  }
  return marks
}
function medusa(n: number): Mark[] {
  const marks: Mark[] = []
  for (const i of range(n)) {
    const x = 95 + (130 * i) / (n - 1),
      l = 87 + 25 * sin(2.7 * i)
    const flow = (t: number): Point => [x + 19 * t * sin(t * 7 + 0.78 * i) - 18 * t * t, 106 + l * t]
    marks.push(taper(flow, i % 3 ? 0.87 : 1.6, i % 4 ? 'ink' : 'accent', 50))
  }
  for (const i of range(4)) {
    const ribbon = (s: number) =>
      sample(
        (t) => [
          124 + 21 * i + 11 * sin(7 * t + i) - 14 * t + s * (8 + 3 * sin(35 * t + i)) * (1 - 0.75 * t),
          100 + 98 * t,
        ],
        68,
      )
    const strip = [...ribbon(1), ...ribbon(-1).reverse()]
    marks.push(wash(strip, 'accent', 'shade'), line(strip, 'accent'))
  }
  const bell = (t: number, r: number): Point => [
    160 + 86 * r * cos(t * PI),
    109 - 78 * r * sin(t * PI) ** 0.81 + 6 * cos(t * PI),
  ]
  const rim = (t: number): Point => [
    246 - 172 * t,
    109 + 6 * (1 - 2 * t) + 7 * sin(t * PI) + 4 * abs(sin(t * PI * 15)),
  ]
  const shell = [...sample((t) => bell(t, 1), 90), ...sample(rim, 100).reverse()]
  marks.push(
    wash(shell),
    stroke(shell),
    line(
      sample((t) => bell(t, 0.92)),
      'accent',
    ),
  )
  for (const i of range(13)) {
    const x = (i - 6) / 6
    marks.push(
      line(
        sample(
          (t) => [
            160 + x * 81 * sin((t * PI) / 2) + 4 * sin(t * PI * 2) * x,
            40 + 68 * (1 - cos((t * PI) / 2)) + 5 * x,
          ],
          36,
        ),
        i % 3 ? 'ink' : 'accent',
      ),
    )
  }
  for (const i of range(25)) {
    const [x, y] = bell(0.11 + (0.78 * i) / 24, 0.84 - 0.08 * cos(4 * i))
    marks.push(film(x, y, 1.3 + 0.7 * sin(i), 1.4, 'accent', 'shade'))
  }
  return marks
}

export const BIOLOGY: Study[] = [
  biology(
    'double-helix',
    'Double helix',
    ['genetics', 'periodic'],
    ['DNA', 'nucleic acid'],
    'Follow two winding strands across a ladder of paired bases.',
    'Opposing projected cosines share evenly spaced crossbars. The twist and spacing are decorative.',
    ['Turns', 1, 3, 6],
    helix,
  ),
  biology(
    'mitochondrial-folds',
    'Mitochondrial folds',
    ['cell', 'organelles'],
    ['mitochondrion', 'mitochondria', 'cristae'],
    'Look inside a mitochondrion at the folds of its inner membrane.',
    'Two curved shells enclose alternating loops suggesting cristae.',
    ['Folds', 5, 10, 14],
    mitochondrion,
  ),
  biology(
    'animal-cell',
    'Animal cell',
    ['cell', 'organelles'],
    ['cytoplasm', 'nucleus'],
    'Find the nucleus, membrane and clusters of folded membranes.',
    'An asymmetric outline surrounds a double nuclear envelope, a nucleolus and stylised organelles. The slider varies stippling.',
    ['Nuclear dots', 6, 14, 22],
    cell,
  ),
  biology(
    'chloroplast-stacks',
    'Chloroplast stacks',
    ['cell', 'organelles', 'botanical'],
    ['grana', 'thylakoids'],
    'See stacks of flattened discs inside a chloroplast.',
    'A tilted envelope surrounds stacks of overlapping discs linked by membrane strands.',
    ['Stacks', 3, 5, 8],
    chloroplast,
  ),
  biology(
    'leaf-venation',
    'Leaf venation',
    ['botanical', 'branch'],
    ['midrib', 'veins'],
    'Follow the midrib out into paired veins.',
    'A tapered blade surrounds curved lateral veins and tapered secondary veins.',
    ['Vein pairs', 5, 11, 17],
    leaf,
  ),
  biology(
    'fern-frond',
    'Fern frond',
    ['botanical', 'silhouette'],
    ['pinnae', 'fern'],
    'Grow paired leaflets along a curving stem.',
    'Two tapered contours form each leaflet. Their lengths decrease toward the apex.',
    ['Leaflet pairs', 6, 15, 22],
    fern,
  ),
  biology(
    'diatom-valve',
    'Diatom valve',
    ['symmetry', 'cell'],
    ['frustule', 'plankton'],
    'Arrange pores in radial rows across a microscopic shell.',
    'A centric diatom motif uses rings of increasing pore size between arched ribs.',
    ['Radial rows', 12, 24, 36],
    diatom,
  ),
  biology(
    'jellyfish-bell',
    'Jellyfish bell',
    ['marine', 'curves'],
    ['medusa', 'jellyfish'],
    'Trace the ribs of a translucent bell and the filaments beneath it.',
    'A translucent dome, scalloped edge, folded oral arms and trailing tentacles suggest a medusa.',
    ['Tentacles', 6, 16, 26],
    medusa,
  ),
]

function iris(n: number): Mark[] {
  return [
    ring(91),
    ring(86),
    ring(34, 'accent'),
    fill(sample((t) => polar(27, t * tau), 64)),
    ...range(n).map((i) =>
      line(
        sample((t) => polar(35 + (48 - 5 * sin(7 * i)) * t, (tau * i) / n + 0.032 * sin(t * 10 + i)), 18),
        i % 6 ? 'ink' : 'accent',
      ),
    ),
    ...dial(40, 96),
  ]
}
function lungs(depth: number): Mark[] {
  const result: Mark[] = [
    stroke([
      [153, 22],
      [153, 77],
      [113, 109],
    ]),
    stroke([
      [167, 22],
      [167, 77],
      [207, 109],
    ]),
    ...range(9).map((i) =>
      line([
        [154, 26 + 5 * i],
        [166, 26 + 5 * i],
      ]),
    ),
  ]
  for (const s of [-1, 1]) {
    const p = (x: number, y: number): Point => [160 + s * x, y]
    result.push(
      curve(p(24, 69), [
        [p(24, 18), p(70, 25), p(92, 88)],
        [p(108, 129), p(122, 222), p(81, 205)],
        [p(42, 189), p(12, 215), p(18, 151)],
        [p(21, 125), p(36, 113), p(24, 69)],
      ]),
    )
    const branch = (start: Point, a: number, l: number, d: number) => {
      const end: Point = [start[0] + s * l * cos(a), start[1] + l * sin(a)]
      result.push((d > 1 ? stroke : line)([start, end], d > 1 ? 'accent' : 'ink'))
      if (d > 0) for (const sign of [-1, 1]) branch(end, a + sign * 0.58, l * 0.62, d - 1)
    }
    branch(p(47, 109), 1.29, 30, depth)
    branch(p(47, 109), -1.22, 21, depth)
  }
  return result
}
function neural(n: number): Mark[] {
  const body = (a: number, r: number): Point => [97 + cos(a) * r, 120 + sin(a) * r]
  return [
    ring(11, 'accent', [97, 120]),
    line(sample((t) => body(t * tau, 24 + 4 * sin(n * t * tau)), 80)),
    ...range(n).flatMap((i) => {
      const a = 0.65 + (i * (tau - 1.3)) / (n - 1),
        tip = body(a, 60 + 5 * sin(i))
      return [
        line([body(a, 24 + 4 * sin(n * a)), body(a + 0.14, 39), tip]),
        ...[-1, 1].map((s) => line([tip, body(a + 0.17 * s, 79)])),
      ]
    }),
    stroke(
      [
        [120, 120],
        [259, 120],
      ],
      'accent',
    ),
    ...range(5).map((i) => ellipse(139 + 25 * i, 120, 10, 6)),
    ...range(6).map((i) =>
      line([
        [259, 120],
        [274, 95 + 10 * i],
        [294, 90 + 12 * i],
      ]),
    ),
  ]
}
function cochlea(n: number): Mark[] {
  const p = (u: number, r: number) => polar(9 + 87 * u + r, 5 * PI * u + 0.43)
  return [
    line(sample((t) => p(t, -5), 220)),
    stroke(sample((t) => p(t, 5), 220)),
    ...range(n).map((i) => line([p(i / n, -5), p(i / n, 5)], i % 5 ? 'ink' : 'accent')),
  ]
}
function kidney(n: number): Mark[] {
  return [
    curve(
      [185, 106],
      [
        [
          [251, 31],
          [152, 8],
          [105, 53],
        ],
        [
          [43, 107],
          [96, 218],
          [166, 210],
        ],
        [
          [229, 205],
          [222, 147],
          [185, 137],
        ],
        [
          [160, 131],
          [166, 119],
          [185, 106],
        ],
      ],
    ),
    curve(
      [175, 120],
      [
        [
          [229, 119],
          [221, 160],
          [242, 209],
        ],
      ],
      'accent',
    ),
    ...range(n).flatMap((i) => {
      const a = 1.12 + (4.08 * i) / (n - 1)
      const p = (r: number, b = 0): Point => [161 + 60 * r * cos(a + b), 120 + 78 * r * sin(a + b)]
      return [line([p(1, -0.19), p(0.48), p(1, 0.19), p(1, -0.19)]), line([p(0.48), [170, 121]], 'accent')]
    }),
  ]
}
function muscle(n: number): Mark[] {
  return [
    stroke([
      [22, 120],
      [55, 120],
    ]),
    stroke([
      [265, 120],
      [298, 120],
    ]),
    ...range(n).map((i) =>
      line(
        sample((t) => [55 + 210 * t, 120 + (i / (n - 1) - 0.5) * 125 * sin(t * PI) ** 1.45], 64),
        i === Math.floor(n / 2) ? 'accent' : 'ink',
      ),
    ),
    ...range(15).map((i) => {
      const t = (i + 1) / 16,
        h = 62 * sin(PI * t) ** 1.45
      return line(
        [
          [55 + 210 * t - 4, 120 - h],
          [55 + 210 * t + 4, 120 + h],
        ],
        'guide',
      )
    }),
  ]
}
function bone(n: number): Mark[] {
  const half = (s: number): Mark => {
    const p = (x: number, y: number): Point => [160 + x * s, y]
    return curve(p(0, 34), [
      [p(53, 11), p(58, 60), p(26, 70)],
      [p(16, 82), p(16, 158), p(26, 170)],
      [p(58, 180), p(53, 229), p(0, 206)],
    ])
  }
  return [
    half(1),
    half(-1),
    ellipse(160, 120, 12, 49, 'accent'),
    ...[-1, 1].flatMap((s) =>
      range(n).map((i) => {
        const x = (i / (n - 1) - 0.5) * 56
        return line(
          [
            [160 + x, 120 + s * (83 - abs(x) * 0.43)],
            [160 - x * 0.51, 120 + s * 54],
          ],
          i % 3 ? 'ink' : 'accent',
        )
      }),
    ),
  ]
}
function retina(n: number): Mark[] {
  const branch = (x: number, y: number, a: number, l: number, d: number): Mark[] => {
    const end: Point = [x + l * cos(a), y + l * sin(a)]
    return [
      line([[x, y], end], d > 1 ? 'accent' : 'ink'),
      ...(d > 0 ? [-1, 1].flatMap((s) => branch(...end, a + 0.59 * s, l * 0.62, d - 1)) : []),
    ]
  }
  return [
    ring(102),
    ring(10, 'accent', [184, 120]),
    ring(5, 'ink', [130, 120]),
    ...[-1, 1].flatMap((s) => [...branch(184, 120, 2.39 * s, 40, n), ...branch(184, 120, 1.01 * s, 29, n - 1)]),
  ]
}
export const ANATOMY: Study[] = [
  anatomy(
    'iris-fibres',
    'Iris fibres',
    ['eye', 'radial'],
    ['pupil', 'ocular'],
    'Explore the radial texture surrounding the pupil.',
    'Wavy radial strokes surround a filled pupil. Exterior ticks are construction guides.',
    ['Fibre strokes', 32, 86, 140],
    iris,
  ),
  anatomy(
    'bronchial-tree',
    'Bronchial tree',
    ['respiratory', 'branch'],
    ['lungs', 'trachea', 'bronchi'],
    'Follow branching airways into both lungs.',
    'Paired lung contours surround a simplified trachea and mirrored branching airways. Lobes and left-right differences are omitted.',
    ['Branch depth', 1, 3, 4],
    lungs,
  ),
  anatomy(
    'neuron-arbour',
    'Neuron arbour',
    ['nervous-system', 'branch', 'cell'],
    ['axon', 'dendrites', 'myelin'],
    'Follow a neuron from its dendritic tree to the ends of its axon.',
    'A cell body and branching dendrites lead into a segmented axon with terminal branches.',
    ['Dendrites', 4, 9, 16],
    neural,
  ),
  anatomy(
    'cochlear-spiral',
    'Cochlear spiral',
    ['ear', 'curves'],
    ['cochlea', 'inner ear'],
    'Trace a spiral through the inner ear.',
    'A widening-radius spiral evokes the cochlea in plan. Crossbars show drawing intervals.',
    ['Crossbars', 12, 55, 92],
    cochlea,
  ),
  anatomy(
    'renal-section',
    'Renal section',
    ['urinary', 'branch'],
    ['kidney', 'renal pyramids'],
    'Look inside a kidney at the arrangement of the renal pyramids.',
    'A curved outline encloses wedges pointing toward a common collecting region and a single outflow.',
    ['Pyramid motifs', 5, 8, 10],
    kidney,
  ),
  anatomy(
    'muscle-belly',
    'Muscle belly',
    ['musculoskeletal', 'fibres'],
    ['tendon', 'fusiform'],
    'Trace parallel fibres between narrow tendons.',
    'A fusiform envelope tapers to each end. Transverse lines are guides.',
    ['Fibre strokes', 7, 17, 29],
    muscle,
  ),
  anatomy(
    'long-bone',
    'Long bone',
    ['musculoskeletal', 'skeleton'],
    ['marrow', 'bone'],
    'See a central cavity and a lattice at each end.',
    'A stylised longitudinal section places a marrow cavity between two fans of trabecular lines.',
    ['Lattice density', 5, 13, 21],
    bone,
  ),
  anatomy(
    'retinal-vessels',
    'Retinal vessels',
    ['eye', 'branch'],
    ['retina', 'optic disc', 'fundus'],
    'Trace vessels spreading across a circular field.',
    'Four stylised trees branch from an offset optic disc. Each daughter segment is 62 percent of its parent.',
    ['Branch depth', 2, 4, 5],
    retina,
  ),
]
