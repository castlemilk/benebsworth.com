import type { Mark, Point, Study } from './definition'
import {tau, range, polar, line, ring, fill, sample, box, mesh, dial} from './primitives'
const { PI, sin, cos, exp, sqrt } = Math
function register(): Mark[] {
  return [24, 296].flatMap((x) =>
    [27, 213].flatMap((y) => [
      line(
        [
          [x - 5, y],
          [x + 5, y],
        ],
        'guide',
      ),
      line(
        [
          [x, y - 5],
          [x, y + 5],
        ],
        'guide',
      ),
    ]),
  )
}
function plate(
  id: string,
  title: string,
  tags: string[],
  description: string,
  basis: string,
  control: [string, string, number, number, number],
  draw: (value: number) => Mark[],
  category: Study['category'] = 'Mathematics',
  aliases: string[] = [],
): Study {
  const [key, label, min, initial, max] = control
  return {
    id,
    title,
    tags: [...tags, 'instrument-series'],
    category,
    aliases,
    provenance: category === 'Mathematics' ? 'math-derived' : 'illustrative',
    description,
    basis,
    parameters: [{ key, label, min, initial, max, step: 1 }],
    model: (p) => ({ marks: [...draw(p[key]), ...register()] }),
  }
}

export const INSTRUMENTS: Study[] = [
  plate(
    'meridian-cage',
    'Meridian cage',
    ['wireframe', 'rotation', 'geometry'],
    'Tilt the pole to reveal the far side of the globe.',
    'Orthographic projection of a unit sphere. Sample both angular coordinates in 64 intervals per line. Rear arcs remain visible.',
    ['tilt', 'Axial tilt (°)', 0, 23, 60],
    (tilt) => {
      const a = (tilt * PI) / 180
      return [
        ring(88),
        ...dial(60, 96),
        ...mesh(
          (u, v) => {
            const b = (v - 0.5) * PI
            const lat = u * tau
            return [160 + 88 * cos(lat) * cos(b), 120 - 88 * (sin(b) * cos(a) + cos(b) * sin(lat) * sin(a))]
          },
          20,
          14,
        ),
      ]
    },
    'Mathematics',
    ['globe', 'sphere'],
  ),
  plate(
    'throat-surface',
    'Hyperboloid',
    ['wireframe', 'conic-sections', 'geometry'],
    'Narrow the waist of a ruled surface made from two families of straight lines.',
    'The two rulings are rotations of (a, ±76t, 83t) for −1 ≤ t ≤ 1. Project depth onto the vertical axis at scale 0.16. All lengths use drawing units.',
    ['waist', 'Waist radius', 12, 28, 54],
    (a) => {
      const p = (angle: number, t: number, sign: number): Point => [
        160 + a * cos(angle) - sign * 76 * t * sin(angle),
        120 + 83 * t + 0.16 * (a * sin(angle) + sign * 76 * t * cos(angle)),
      ]
      return [
        ...[-1, 1].flatMap((sign) => range(24).map((i) => line([-1, 1].map((t) => p((tau * i) / 24, t, sign))))),
        ...range(9).map((i) =>
          line(
            sample((t) => p(t * tau, i / 4 - 1, 1)),
            i === 4 ? 'accent' : 'ink',
          ),
        ),
      ]
    },
    'Mathematics',
    ['ruled surface'],
  ),
  plate(
    'orbital-winding',
    'Orbital winding',
    ['wireframe', 'parametric-curves', 'rotation'],
    'Wind a single filament around a tilted torus.',
    'One turn of the major circle with n turns of the minor circle. Radii 74 and 26. Orthographic projection tilted 30°, sampled 24 times per winding.',
    ['turns', 'Windings', 5, 19, 32],
    (n) => [
      ring(100, 'guide'),
      line(
        sample((t) => {
          const a = t * tau,
            r = 74 + 26 * cos(n * a)
          return [160 + r * cos(a), 120 + (r * sin(a) * sqrt(3)) / 2 + 13 * sin(n * a)]
        }, 24 * n),
      ),
      ...dial(40, 102),
    ],
    'Mathematics',
    ['toroid', 'coil'],
  ),
  plate(
    'twisted-band',
    'Möbius band',
    ['wireframe', 'topology', 'parametric-curves'],
    'Follow a strip through an odd number of half turns.',
    'For angle θ from 0 to 2π, twist the cross section through kθ/2. Radius 74, half width 28. Oblique projection with transparent back faces. Sample 64 intervals per rail.',
    ['order', 'Extra full turns', 0, 1, 3],
    (n) =>
      mesh(
        (u, v) => {
          const a = tau * u,
            b = (n + 0.5) * a,
            w = 56 * v - 28,
            r = 74 + w * cos(b)
          return [160 + r * cos(a), 120 + 0.72 * r * sin(a) + 0.68 * w * sin(b)]
        },
        40,
        8,
      ),
    'Mathematics',
    ['mobius strip'],
  ),
  plate(
    'signal-ridge',
    'Signal ridge',
    ['wireframe', 'fields', 'signal-processing'],
    'Move a pair of peaks through a stack of traces.',
    'Plot 29 slices of exp(−8((x−d)²+y²)) + 0.7 exp(−10((x+d)²+(y−0.35)²)) over [−1,1]². Offset each row for depth. Sample 80 intervals per slice.',
    ['spacing', 'Peak spacing (%)', 15, 42, 65],
    (s) =>
      range(29).map((i) =>
        line(
          sample((t) => {
            const x = 2 * t - 1,
              y = i / 14 - 1,
              d = s / 100
            return [
              160 + 102 * x - 26 * y,
              145 +
                57 * y -
                99 * (exp(-8 * ((x - d) ** 2 + y * y)) + 0.7 * exp(-10 * ((x + d) ** 2 + (y - 0.35) ** 2))),
            ]
          }, 80),
          i === 14 ? 'accent' : 'ink',
        ),
      ),
    'Mathematics',
    ['waterfall plot', 'gaussian'],
  ),
  plate(
    'contour-island',
    'Contour island',
    ['contours', 'contour-fields', 'polar-curves'],
    'Build a coastline from nested harmonic rings.',
    'For each of 16 levels u, sample 120 angular intervals. Radius is (6 + 75u) times a positive sum of harmonics at frequencies 3, n and 11. A synthetic relief map.',
    ['lobes', 'Coastal folds', 4, 7, 10],
    (n) =>
      range(16).map((i) =>
        line(
          sample((t) => {
            const a = t * tau,
              u = i / 15,
              r = (6 + 75 * u) * (1 + 0.12 * cos(3 * a + u) + 0.08 * sin(n * a - 2 * u) + 0.045 * cos(11 * a))
            return [160 + 1.26 * r * cos(a) - 16 * (1 - u), 120 + r * sin(a)]
          }, 120),
          i % 5 === 0 ? 'accent' : 'ink',
        ),
      ),
    'Mathematics',
    ['topography', 'isoline'],
  ),
  plate(
    'focal-fan',
    'Focal fan',
    ['geometry', 'optics', 'curves'],
    'Trace parallel rays into a parabolic mirror and back to its focus.',
    'For y from −90 to 90, x = y²/(4f). Each incoming horizontal ray reflects through (f,0) in drawing units. Ideal two-dimensional specular reflection.',
    ['focus', 'Focal length', 22, 48, 92],
    (f) => {
      const p = (y: number): Point => [51 + (y * y) / (4 * f), 120 + y]
      return [
        line(sample((t) => p(180 * t - 90))),
        line(
          [
            [32, 120],
            [292, 120],
          ],
          'guide',
        ),
        ...range(17).map((i) => line([[282, 40 + i * 10], p(i * 10 - 80), [51 + f, 120]])),
        ring(5, 'accent', [51 + f, 120]),
      ]
    },
    'Mathematics',
    ['parabola', 'reflector'],
  ),
  plate(
    'chord-envelope',
    'Chord envelope',
    ['circle-geometry', 'chords', 'string-art'],
    'Multiply evenly spaced angles to draw a curved envelope with straight chords.',
    'Connect each of 97 points i on a circle to ki modulo 97. Omit the fixed point. Radius 91 in drawing units.',
    ['factor', 'Multiplier', 2, 3, 9],
    (k) => [
      ring(91),
      ...dial(60, 96),
      ...range(96).map((i) =>
        line([polar(91, (tau * (i + 1)) / 97), polar(91, (tau * (((i + 1) * k) % 97)) / 97)]),
      ),
    ],
  ),
  plate(
    'scan-bust',
    'Scan bust',
    ['wireframe', 'silhouette', 'portrait'],
    'Rotate a gridded face with sculpted eye sockets, nose and chin.',
    'An illustrative front shell sampled on a longitude and latitude grid. Elliptical sections taper at the jaw. Gaussian offsets form facial landmarks. No anatomical measurements.',
    ['yaw', 'Head rotation (°)', -55, 24, 55],
    (yaw) => {
      const a = (yaw * PI) / 180
      return [
        ...mesh(
          (u, v) => {
            const b = (u - 0.5) * PI,
              y = 2 * v - 1,
              h = sqrt(1 - y * y),
              x = h * sin(b)
            const bump = (w: number, k: number) => exp(-w * x * x - k * y * y)
            const z =
              h *
              cos(b) *
              (1 +
                0.39 * bump(55, 30) +
                0.12 * exp(-24 * x * x - 300 * (y - 0.29) ** 2) -
                0.23 * exp(-40 * (Math.abs(x) - 0.38) ** 2 - 90 * (y + 0.14) ** 2))
            return [160 + 72 * (x * (1 - 0.44 * Math.max(0, y)) * cos(a) + z * sin(a)), 115 + 94 * y]
          },
          26,
          32,
        ),
        ...[-1, 1].flatMap((side) =>
          range(21).map((i) =>
            line(
              [
                [160 + side * 115, 25 + 9 * i],
                [160 + side * (i % 5 ? 111 : 104), 25 + 9 * i],
              ],
              'guide',
            ),
          ),
        ),
      ]
    },
    'Illustration',
    ['head', 'face', 'human'],
  ),
  plate(
    'fanout-chip',
    'Fanout chip',
    ['circuits', 'routing', 'digital-electronics'],
    'Route four banks of contacts from a central die to an array of pads.',
    'A square package with n paths on each side, rotated by quarter turns. Pad pitch expands from 9 to 18 drawing units. Decorative routing only.',
    ['pins', 'Pins per side', 3, 7, 9],
    (n) => [
      box(116, 76, 88, 88),
      box(124, 84, 72, 72),
      box(138, 98, 44, 44, 'accent'),
      ring(5, 'ink', [132, 92]),
      ...range(4).flatMap((k) =>
        range(n).flatMap((i) => {
          const a = (k * PI) / 2,
            b = (i - (n - 1) / 2) * 9
          const p = (x: number, y: number): Point => [160 + x * cos(a) - y * sin(a), 120 + y * cos(a) + x * sin(a)]
          return [
            line([p(44, b), p(52, b), p(52 + Math.abs(b), 2 * b), p(96, 2 * b)]),
            ring(3, 'ink', p(99, 2 * b)),
          ]
        }),
      ),
    ],
    'Electronics',
    ['PCB', 'processor'],
  ),
  plate(
    'patch-matrix',
    'Patch matrix',
    ['circuits', 'routing', 'lattice'],
    'Shift a diagonal pattern of taps across a switching grid.',
    'Eight rows cross twelve columns. Rings mark (column + 3 × row + offset) mod 7 = 0. The grid is a schematic motif without electrical behaviour.',
    ['offset', 'Tap offset', 0, 2, 6],
    (n) => [
      ...range(12).flatMap((i) => [
        line([
          [61 + 18 * i, 39],
          [61 + 18 * i, 201],
        ]),
        box(58 + 18 * i, 33, 6, 6),
        box(58 + 18 * i, 201, 6, 6),
      ]),
      ...range(8).flatMap((j) => [
        line([
          [36, 57 + 18 * j],
          [284, 57 + 18 * j],
        ]),
        ring(4, 'ink', [32, 57 + 18 * j]),
        ring(4, 'ink', [288, 57 + 18 * j]),
        ...range(12)
          .filter((i) => (i + 3 * j + n) % 7 === 0)
          .map((i) => ring(6, 'accent', [61 + i * 18, 57 + j * 18])),
      ]),
    ],
    'Electronics',
    ['switchboard', 'crossbar'],
  ),
  plate(
    'phase-register',
    'Phase register',
    ['timing', 'signal-processing', 'digital-electronics'],
    'Compare aligned pulse trains as each successive row doubles its period.',
    'Five illustrative timing tracks over 32 slots. Row i toggles every 2ⁱ slots with a shared integer offset. Ideal edges, no propagation delays.',
    ['delay', 'Slot offset', 0, 3, 15],
    (d) => [
      ...range(33).map((i) =>
        line(
          [
            [32 + 8 * i, 26],
            [32 + 8 * i, 214],
          ],
          'guide',
        ),
      ),
      ...range(5).map((j) =>
        line(
          range(32).flatMap((i) => {
            const y = 37 + 36 * j + 20 * (Math.floor((i + d) / 2 ** j) % 2)
            return [
              [32 + 8 * i, y],
              [40 + 8 * i, y],
            ] as Point[]
          }),
          j === 0 ? 'accent' : 'ink',
        ),
      ),
    ],
    'Electronics',
    ['clock divider', 'pulse'],
  ),
  plate(
    'iris-wheel',
    'Iris wheel',
    ['glyph', 'rotation', 'optics'],
    'Interlock tapered vanes around a clear aperture.',
    'Each vane spans one sector of a radius 90 disc, offset progressively toward the central opening. Illustrative shutter emblem.',
    ['vanes', 'Vanes', 4, 8, 14],
    (n) => [
      ring(96),
      ...range(n).map((i) => {
        const a = (i * tau) / n,
          w = tau / n
        const edge = (offset: number) => sample((t) => polar(31 + 59 * t, a + 0.78 * (1 - t) + offset * w), 24)
        return fill([...edge(0), ...edge(0.82).reverse()], i === 0 ? 'accent' : 'ink')
      }),
    ],
    'Illustration',
    ['shutter', 'aperture'],
  ),
  plate(
    'vector-flare',
    'Vector flare',
    ['glyph', 'symmetry', 'negative-space'],
    'Cut a star from alternating long and short cusps.',
    'Two rings of points around a hollow centre. Each blade narrows along a quadratic profile toward its tip. Decorative radial symbol.',
    ['points', 'Star points', 4, 8, 16],
    (n) =>
      range(n).map((i) => {
        const a = (tau * i) / n
        const side = (s: number) =>
          sample((t) => polar(16 + (i % 2 ? 52 : 86) * t, a + ((s * 2.8) / n) * (1 - t) ** 2), 16)
        return fill([...side(1), ...side(-1).reverse()])
      }),
    'Illustration',
    ['spark', 'starburst'],
  ),
  plate(
    'transit-mark',
    'Transit mark',
    ['glyph', 'routing', 'negative-space'],
    'Split a single line into a fan of terminals.',
    'A radial hub and n angular branches. The spacing follows a half circle, with transparent terminal holes. Decorative network emblem.',
    ['ports', 'Terminals', 3, 5, 8],
    (n) => [
      ring(28, 'accent', [86, 120]),
      ring(36, 'ink', [86, 120]),
      ...range(n).flatMap((i) => {
        const a = 2.5 * (i / (n - 1) - 0.5),
          x = 157 + 104 * cos(a),
          y = 120 + 92 * sin(a)
        return [
          {
            kind: 'line',
            role: 'ink',
            emphasis: true,
            points: [
              [86 + 36 * cos(a), 120 + 36 * sin(a)],
              [x - 13 * cos(a), y - 13 * sin(a)],
            ],
          } as Mark,
          { kind: 'circle', role: 'ink', emphasis: true, center: [x, y], radius: 13 } as Mark,
        ]
      }),
    ],
    'Illustration',
    ['hub', 'connector'],
  ),
  plate(
    'sector-index',
    'Sector index',
    ['glyph', 'circle-geometry', 'timing'],
    'Set a heavy circular scale against fine calibration marks.',
    'Two segmented tracks with n equal angular divisions and a quarter-sector gap. The short track spans half the dial. Decorative gauge.',
    ['sectors', 'Segments', 6, 12, 24],
    (n) => [
      ...dial(60, 96),
      ring(40),
      ...range(n).flatMap((i) => {
        const arc = (r: number) => sample((t) => polar(r, (tau * (i + 0.75 * t)) / n), 12)
        return [
          fill([...arc(72), ...arc(89).reverse()]),
          ...(i < n / 2 ? [fill([...arc(49), ...arc(61).reverse()], 'accent')] : []),
        ]
      }),
    ],
    'Illustration',
    ['dial', 'gauge'],
  ),
]
