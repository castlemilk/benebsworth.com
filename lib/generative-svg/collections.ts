import type { Mark, Point, Study } from './definition'
import { tau, range, polar, line, ring, fill, sample, box, dial } from './primitives'

const { sin, cos, PI, abs, sqrt } = Math
const series = {
  'circuit-boards': 'Electronics',
  'curve-studies': 'Mathematics',
  'spatial-structures': 'Illustration',
  'optical-patterns': 'Illustration',
  'symbol-forms': 'Illustration',
  'print-cards': 'Illustration',
} as const

function design(
  group: keyof typeof series,
  id: string,
  title: string,
  tags: string[],
  description: string,
  basis: string,
  [label, min, initial, max]: [string, number, number, number],
  draw: (n: number) => Mark[],
): Study {
  const category = series[group]
  return {
    id,
    title,
    category,
    tags: [group, ...tags],
    aliases: [],
    description,
    basis: basis + (category === 'Electronics' ? ' An illustrative layout without electrical simulation.' : ''),
    provenance: category === 'Mathematics' ? 'math-derived' : 'illustrative',
    parameters: [{ key: 'amount', label, min, initial, max, step: 1 }],
    model: ({ amount }) => ({ marks: draw(amount) }),
  }
}
const wire = (points: Point[], accent = false): Mark => ({ kind: 'line', role: accent ? 'accent' : 'ink', points })
const pad = (x: number, y: number, r = 3) => ring(r, 'accent', [x, y])
const polygon = (n: number, r: number, angle = 0) => range(n + 1).map((i) => polar(r, angle + (tau * i) / n))
const loop = (fn: (a: number) => Point, steps = 240) => line(sample((t) => fn(t * tau), steps))

function ladder(n: number): Mark[] {
  return [
    wire([
      [33, 64],
      [287, 64],
    ]),
    wire([
      [33, 176],
      [287, 176],
    ]),
    ...range(n).flatMap((i) => {
      const x = 52 + (216 * i) / (n - 1)
      return [
        pad(x, 64),
        pad(x, 176),
        line([
          [x, 67],
          [x, 82],
          ...range(8).map((j): Point => [x + (j % 2 ? 6 : -6), 85 + j * 5]),
          [x, 123],
          [x, 137],
        ]),
        wire(
          [
            [x - 10, 137],
            [x + 10, 137],
          ],
          true,
        ),
        wire(
          [
            [x - 10, 144],
            [x + 10, 144],
          ],
          true,
        ),
        line([
          [x, 144],
          [x, 173],
        ]),
      ]
    }),
  ]
}
function spiral(n: number): Mark[] {
  const pitch = 78 / n
  const pts: Point[] = [[160, 120]]
  let x = 160,
    y = 120
  for (const i of range(n * 4)) {
    const length = (1 + Math.floor(i / 2)) * pitch
    x += Math.round(cos((i * PI) / 2)) * length
    y += Math.round(sin((i * PI) / 2)) * length
    pts.push([x, y])
  }
  return [
    wire(pts),
    pad(160, 120, 4),
    line([
      [x, y],
      [x, 23],
      [268, 23],
    ]),
    pad(272, 23, 4),
    ...range(6).map((i) => box(47, 79 + 14 * i, 12, 6, 'accent')),
  ]
}
function bus(n: number): Mark[] {
  return [
    box(28, 51, 42, 138),
    box(250, 51, 42, 138),
    ...range(n).flatMap((i) => {
      const y = 70 + (i * 100) / (n - 1),
        bend = 78 + i * 4
      return [
        pad(64, y),
        pad(256, y),
        wire(
          [
            [67, y],
            [bend, y],
            [bend + 38, y - 38],
            [282 - bend, y - 38],
            [320 - bend, y],
            [253, y],
          ],
          i === 0,
        ),
      ]
    }),
  ]
}
function radialBoard(n: number): Mark[] {
  return [
    ring(24),
    ring(30, 'accent'),
    ...range(n).flatMap((i) => {
      const a = (tau * i) / n,
        r = i % 2 ? 76 : 96,
        b = a + 1.8 / n
      return [
        wire([polar(30, a), polar(48, a), polar(59, b), polar(r - 4, b)], i % 3 === 0),
        ring(4, 'ink', polar(r, b)),
        ring(2, 'accent', polar(38, a + PI / n)),
      ]
    }),
  ]
}

const circuits = [
  design(
    'circuit-boards',
    'capacitor-bank',
    'Capacitor bank',
    ['circuits', 'filters'],
    'Add parallel branches between two supply rails.',
    'Each branch places a zigzag resistor and two capacitor plates in series.',
    ['Branches', 3, 7, 10],
    ladder,
  ),
  design(
    'circuit-boards',
    'spiral-trace',
    'Spiral trace',
    ['circuits', 'routing'],
    'Wind an angular track out from a central contact.',
    'Alternating orthogonal segments grow one pitch every second segment.',
    ['Trace turns', 3, 8, 12],
    spiral,
  ),
  design(
    'circuit-boards',
    'ribbon-bus',
    'Ribbon bus',
    ['circuits', 'routing'],
    'Bend parallel traces between two rows of contacts.',
    'Each track uses a pair of 45 degree bends between horizontal runs.',
    ['Tracks', 3, 8, 10],
    bus,
  ),
  design(
    'circuit-boards',
    'radial-board',
    'Radial board',
    ['circuits', 'rotation'],
    'Distribute pads on two alternating radii.',
    'Each radial trace bends once before reaching its terminal ring.',
    ['Contacts', 8, 22, 32],
    radialBoard,
  ),
]
function knot(n: number): Mark[] {
  return [
    loop((a) => [160 + 54 * (sin(a) + 1.46 * sin(n * a)), 120 + 41 * (cos(a) - 1.46 * cos(n * a))], 480),
    ...range(n + 1).map((i) =>
      ring(3, 'accent', [
        160 + 54 * 2.46 * sin(((2 * i + 1) * PI) / (n + 1)),
        120 + 41 * 2.46 * cos(((2 * i + 1) * PI) / (n + 1)),
      ]),
    ),
  ]
}
function rose(n: number): Mark[] {
  return range(10).map((i) => loop((a) => polar((100 - 5 * i) * cos(n * a), a + i * 0.013), 360))
}
function superellipse(n: number): Mark[] {
  const f = (x: number) => Math.sign(x) * abs(x) ** (2 / n)
  return range(13).map((i) =>
    line(
      sample((t) => {
        const a = t * tau,
          x = (107 - 7 * i) * f(cos(a)),
          y = (73 - 5 * i) * f(sin(a)),
          b = i * 0.104
        return [160 + x * cos(b) - y * sin(b), 120 + x * sin(b) + y * cos(b)]
      }, 96),
      i % 4 === 0 ? 'accent' : 'ink',
    ),
  )
}
function cycloid(n: number): Mark[] {
  return range(11).map((i) =>
    line(
      sample((t) => {
        const a = n * t * tau,
          b = 0.25 + i * 0.13
        return [38 + 244 * t - (244 / (tau * n)) * b * sin(a), 120 + 55 * b * cos(a)]
      }, n * 48),
      i === 6 ? 'accent' : 'ink',
    ),
  )
}
const maths = [
  design(
    'curve-studies',
    'harmonic-braid',
    'Harmonic braid',
    ['harmonics', 'parametric-curves'],
    'Combine a fundamental and a counter-rotating harmonic.',
    'Sample (sin t + 1.46 sin nt, cos t − 1.46 cos nt) on one turn in 480 steps. Horizontal and vertical scales are 54 and 41 drawing units. Rings mark phase opposition.',
    ['Harmonic order', 2, 5, 15],
    knot,
  ),
  design(
    'curve-studies',
    'rhodonea-stack',
    'Rhodonea stack',
    ['polar-curves', 'rotation'],
    'Turn ten rose curves through small successive angles.',
    'r = R cos(nθ), sampled over one turn in 360 steps. R drops by five units while each copy turns 0.013 radians.',
    ['Rose frequency', 2, 5, 11],
    rose,
  ),
  design(
    'curve-studies',
    'lame-shells',
    'Lamé shells',
    ['parametric-curves', 'rotation'],
    'Turn diamonds into rounded rectangles and nest them.',
    'Each contour satisfies |x/a|ⁿ + |y/b|ⁿ = 1 before rotation. Sample 96 angular steps per turn and rotate successive shells by 0.104 radians.',
    ['Exponent', 1, 4, 8],
    superellipse,
  ),
  design(
    'curve-studies',
    'trochoid-ribbon',
    'Trochoid ribbon',
    ['curves', 'periodic'],
    'Watch a rolling point pass from ripples to loops.',
    'Sample (t − b sin t, b cos t) in 48 intervals per turn. Eleven b values span 0.25 to 1.55. The horizontal span of n turns is 244 units, vertical scale 55.',
    ['Revolutions', 2, 4, 8],
    cycloid,
  ),
]
function tower(n: number): Mark[] {
  const corner = (i: number, j: number): Point => {
    const a = (tau * j) / 4 + (1.6 * i) / n
    return [160 + 77 * cos(a), 43 + (154 * i) / n + 21 * sin(a)]
  }
  return range(n + 1).flatMap((i) => [
    line(
      range(5).map((j) => corner(i, j)),
      i % 4 ? 'ink' : 'accent',
    ),
    ...(i ? range(4).map((j) => line([corner(i - 1, j), corner(i, j)])) : []),
  ])
}
function vault(n: number): Mark[] {
  const p = (i: number, t: number): Point => [
    104 + (i * 112) / n + 73 * cos(t * PI),
    186 - (i * 48) / n - 99 * sin(t * PI),
  ]
  return [
    ...range(n + 1).map((i) =>
      line(
        sample((t) => p(i, t), 32),
        i === 0 ? 'accent' : 'ink',
      ),
    ),
    ...range(11).map((i) => line([p(0, i / 10), p(n, i / 10)])),
  ]
}
function truss(n: number): Mark[] {
  const p = (i: number, side: number): Point => [34 + (i * 252) / n, 170 - side * (32 + 92 * sin((PI * i) / n))]
  return [
    ...[0, 1].map((side) => wire(range(n + 1).map((i) => p(i, side)))),
    ...range(n + 1).flatMap((i) => [
      line([p(i, 0), p(i, 1)]),
      ring(3, 'accent', p(i, 1)),
      ...(i ? [line([p(i - 1, i % 2), p(i, 1 - (i % 2))])] : []),
    ]),
    line(
      [
        [22, 184],
        [298, 184],
      ],
      'guide',
    ),
  ]
}
function columns(n: number): Mark[] {
  const p = (i: number, j: number, z: number): Point => [160 + 25 * (i - j), 109 + 12 * (i + j) - z]
  return range(5).flatMap((i) =>
    range(5).flatMap((j) => {
      const h = 14 + 64 * (0.5 + 0.5 * cos((i + j) * n * 0.32 + (i - j) * 0.55))
      const top = [p(i, j, h), p(i + 0.8, j, h), p(i + 0.8, j + 0.8, h), p(i, j + 0.8, h)]
      return [
        fill(top, 'accent'),
        line([...top, top[0]]),
        line([top[1], p(i + 0.8, j, 0), p(i + 0.8, j + 0.8, 0), p(i, j + 0.8, 0), top[3]]),
        line([top[2], p(i + 0.8, j + 0.8, 0)]),
      ]
    }),
  )
}
const structures = [
  design(
    'spatial-structures',
    'twist-tower',
    'Twist tower',
    ['wireframe', 'architecture'],
    'Stack rotating square floors around an upright core.',
    'Four corners advance through 1.6 radians over the height. Vertical depth is foreshortened.',
    ['Floors', 4, 15, 22],
    tower,
  ),
  design(
    'spatial-structures',
    'barrel-vault',
    'Barrel vault',
    ['wireframe', 'architecture'],
    'Stretch a row of arches along an oblique axis.',
    'Half ellipses sampled in 32 steps share eleven straight rails.',
    ['Ribs', 3, 12, 20],
    vault,
  ),
  design(
    'spatial-structures',
    'bowstring-truss',
    'Bowstring truss',
    ['architecture', 'lattice'],
    'Brace a curved bridge with alternating diagonals.',
    'The upper chord samples a half sine above a straight deck. No structural loads are modelled.',
    ['Bays', 5, 12, 21],
    truss,
  ),
  design(
    'spatial-structures',
    'column-field',
    'Column field',
    ['architecture', 'fields'],
    'Roll a wave across a five by five field of towers.',
    'A cosine controls prism height in an oblique projection. Edges remain visible through the walls.',
    ['Wave rate', 1, 4, 9],
    columns,
  ),
]
function ripple(n: number): Mark[] {
  return range(29).map((i) =>
    line(
      sample((t) => [30 + 260 * t, 39 + i * 5.8 + 17 * sin(t * tau * 2 + i * 0.16) * sin((PI * t * n) / 3)], 84),
      i % 7 ? 'ink' : 'accent',
    ),
  )
}
function halftone(n: number): Mark[] {
  return range(19).flatMap((i) =>
    range(13).map((j) => {
      const r = 0.75 + 5 * (0.5 + 0.5 * sin(n * 0.29 * sqrt((i - 9) ** 2 + (j - 6) ** 2)))
      return ring(r, i === 9 ? 'accent' : 'ink', [34 + i * 14, 36 + j * 14])
    }),
  )
}
function loom(n: number): Mark[] {
  return range(12).flatMap((i) =>
    range(8).map((j) => {
      const x = 39 + i * 22,
        y = 43 + j * 22
      const side = (i * i + j * j + i * j + n * i) % 7 < 3 ? 1 : -1
      return fill(
        [
          [x - 10, y + side * 10],
          [x + 10, y - side * 10],
          [x + 10, y + side * 10],
        ],
        (i + j) % n === 0 ? 'accent' : 'ink',
      )
    }),
  )
}
function moire(n: number): Mark[] {
  return [-1, 1].flatMap((side) =>
    range(22).map((i) => ring(6 + 4 * i, side === 1 ? 'accent' : 'ink', [160 + side * n, 120])),
  )
}
const patterns = [
  design(
    'optical-patterns',
    'wave-cloth',
    'Wave cloth',
    ['pattern', 'line-textiles'],
    'Fold parallel threads across a modulated wave.',
    'Each thread samples two multiplied sine waves over 84 intervals.',
    ['Fold rate', 1, 5, 11],
    ripple,
  ),
  design(
    'optical-patterns',
    'ring-screen',
    'Ring screen',
    ['pattern', 'fields'],
    'Vary ring sizes with distance from the centre.',
    'A radial sine sets the radii of a 19 by 13 dot screen.',
    ['Pulse rate', 1, 5, 12],
    halftone,
  ),
  design(
    'optical-patterns',
    'triangle-loom',
    'Triangle loom',
    ['pattern', 'tiling'],
    'Flip diagonal cuts in a woven triangular grid.',
    'A modular polynomial of row and column chooses one triangular half of each cell.',
    ['Repeat interval', 2, 5, 9],
    loom,
  ),
  design(
    'optical-patterns',
    'moire-lenses',
    'Moiré lenses',
    ['interference', 'circle-geometry'],
    'Separate two sets of concentric circles.',
    'Twenty-two rings at a pitch of four units form each family. The control shifts each centre by the same distance in opposite directions.',
    ['Centre shift', 4, 22, 48],
    moire,
  ),
]
function petals(n: number): Mark[] {
  return range(n).map((i) => {
    const a = (tau * i) / n
    return fill(
      [
        ...sample((t) => polar(18 + 81 * t, a + 0.64 * t), 18),
        ...sample((t) => polar(99 - 81 * t, a + 0.64 * (1 - t) + (4.7 / n) * sin(PI * t)), 18),
      ],
      i % 3 ? 'ink' : 'accent',
    )
  })
}
function facets(n: number): Mark[] {
  return range(n).flatMap((i) => {
    const a = (i * tau) / n,
      b = ((i + 1) * tau) / n
    return [
      fill([polar(34, a), polar(98, a), polar(69, (a + b) / 2)], i % 2 ? 'accent' : 'ink'),
      line([polar(98, a), polar(98, b), polar(34, b), polar(34, a)]),
    ]
  })
}
function bloom(n: number): Mark[] {
  return range(n).map((i) => ring(49, i % 4 === 0 ? 'accent' : 'ink', polar(49, (i * tau) / n)))
}
function tiles(n: number): Mark[] {
  return range(n).map((i) => line(polygon(6, 100 - (79 * i) / n, i * 0.15), i % 3 ? 'ink' : 'accent'))
}
const shapes = [
  design(
    'symbol-forms',
    'pinwheel-petals',
    'Pinwheel petals',
    ['glyph', 'rotation'],
    'Curl pointed leaves around an open centre.',
    'Each blade follows two polar sweeps with sinusoidal separation.',
    ['Leaves', 4, 11, 19],
    petals,
  ),
  design(
    'symbol-forms',
    'facet-cut',
    'Facet cut',
    ['glyph', 'polygons'],
    'Cut a ring into contrasting facets.',
    'Wedges join two concentric regular polygons at their angular midpoints.',
    ['Facets', 4, 9, 18],
    facets,
  ),
  design(
    'symbol-forms',
    'circle-bloom',
    'Circle bloom',
    ['circle-geometry', 'rotation'],
    'Rotate equal circles around their shared point.',
    'Each centre is 49 drawing units from the common point, equal to the radius.',
    ['Circles', 3, 16, 31],
    bloom,
  ),
  design(
    'symbol-forms',
    'hexagon-tunnel',
    'Hexagon tunnel',
    ['hexagons', 'rotation'],
    'Step through nested hexagonal frames.',
    'The radius shrinks linearly as each frame rotates by 0.15 radians.',
    ['Frames', 4, 16, 26],
    tiles,
  ),
]
function card(marks: Mark[], index: number): Mark[] {
  return [
    box(21, 18, 278, 204),
    box(28, 25, 264, 190, 'guide'),
    ...marks,
    ...range(4).flatMap((i) => [
      box(37, 41 + 12 * i, 6, 6),
      ...(i === index
        ? [
            fill(
              [
                [37, 41 + 12 * i],
                [43, 41 + 12 * i],
                [43, 47 + 12 * i],
                [37, 47 + 12 * i],
              ],
              'accent',
            ),
          ]
        : []),
    ]),
    ...range(9).map((i) =>
      wire(
        [
          [276, 116 + i * 9],
          [i % 3 ? 268 : 259, 116 + i * 9],
        ],
        i % 3 === 0,
      ),
    ),
    ...range(15).map((i) =>
      line([
        [39 + i * 3, 184],
        [39 + i * 3, i % 3 ? 199 : 205],
      ]),
    ),
    line(
      [
        [241, 41],
        [276, 41],
        [276, 76],
      ],
      'accent',
    ),
  ]
}
const cards = [
  design(
    'print-cards',
    'solar-card',
    'Solar card',
    ['card', 'rotation'],
    'Frame a dark sun in an indexed print card.',
    'A calibrated scale surrounds alternating open and closed sectors.',
    ['Solar sectors', 5, 12, 21],
    (n) =>
      card(
        [
          ring(54),
          ...dial(60, 79),
          ...range(n).map((i) =>
            fill(
              [polar(17, (tau * i) / n), polar(72, (tau * i) / n), polar(65, (tau * (i + 0.72)) / n)],
              i % 3 ? 'ink' : 'accent',
            ),
          ),
        ],
        0,
      ),
  ),
  design(
    'print-cards',
    'relay-card',
    'Relay card',
    ['card', 'circuits'],
    'Arrange paired contacts around a central relay.',
    'Staggered circuit traces mirror across the centre of the print.',
    ['Terminal pairs', 3, 7, 11],
    (n) =>
      card(
        [
          box(137, 52, 46, 136),
          ...range(n).flatMap((i) =>
            [-1, 1].flatMap((s) => {
              const y = 70 + (i * 100) / (n - 1),
                d = 60 + 18 * sin(i * 1.5)
              return [
                wire([
                  [160 + s * 23, y],
                  [160 + s * 34, y],
                  [160 + s * d, y - 8],
                  [160 + s * 84, y - 8],
                ]),
                pad(160 + s * 88, y - 8, 4),
              ]
            }),
          ),
        ],
        1,
      ),
  ),
  design(
    'print-cards',
    'lunar-card',
    'Lunar card',
    ['card', 'contours'],
    'Sweep a thin crescent across a striped disc.',
    'Parallel chords are split at the moving ellipse boundary to form a lunar silhouette.',
    ['Terminator', -8, 3, 8],
    (n) =>
      card(
        [
          ring(80),
          ...range(39).map((i) => {
            const y = (i - 19) * 4,
              x = sqrt(80 ** 2 - y * y)
            return wire(
              [
                [160 - x, 120 + y],
                [160 + (x * n) / 10, 120 + y],
              ],
              i % 5 === 0,
            )
          }),
        ],
        2,
      ),
  ),
  design(
    'print-cards',
    'summit-card',
    'Summit card',
    ['card', 'landscape'],
    'Stack a mountain profile under a rising disc.',
    'Offset folded polylines use a sinusoidal displacement along the ridge.',
    ['Ridges', 4, 15, 24],
    (n) =>
      card(
        [
          ring(32, 'accent', [190, 84]),
          ...range(n).map((i) => {
            const y = 125 + (59 * i) / n
            return line([
              [65, y],
              [115, y - 34],
              [140, y - 19],
              [172, y - 56 + 8 * sin(i * 0.42)],
              [212, y - 17],
              [224, y - 26],
              [250, y],
            ])
          }),
        ],
        3,
      ),
  ),
]
export const COLLECTION_STUDIES = [...circuits, ...maths, ...structures, ...patterns, ...shapes, ...cards]
