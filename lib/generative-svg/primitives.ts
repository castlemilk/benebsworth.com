import { closePath, lineTo, moveTo, type InkRole, type Mark, type Point } from './definition'

const tau = 2 * Math.PI
const range = (n: number) => Array.from({ length: n }, (_, i) => i)
const polar = (r: number, a: number): Point => [160 + r * Math.cos(a), 120 + r * Math.sin(a)]
const line = (points: Point[], role: InkRole = 'ink'): Mark => ({ kind: 'line', points, role, stroke: 'fine' })
const ring = (radius: number, role: InkRole = 'ink', center: Point = [160, 120]): Mark => ({
  kind: 'circle',
  center,
  radius,
  role,
  stroke: 'fine',
})
const fill = ([start, ...rest]: Point[], role: InkRole = 'ink'): Mark => ({
  kind: 'path',
  commands: [moveTo(start), ...rest.map(lineTo), closePath()],
  role,
  paint: 'fill',
})
const sample = (fn: (t: number) => Point, n = 64) => range(n + 1).map((i) => fn(i / n))
const box = (x: number, y: number, w: number, h: number, role: InkRole = 'ink') =>
  line(
    [
      [x, y],
      [x + w, y],
      [x + w, y + h],
      [x, y + h],
      [x, y],
    ],
    role,
  )

// Two families of constant-coordinate curves in the same projected surface.
function mesh(project: (u: number, v: number) => Point, cols: number, rows: number) {
  return [
    ...range(cols + 1).map((i) => line(sample((t) => project(i / cols, t)))),
    ...range(rows + 1).map((j) =>
      line(
        sample((t) => project(t, j / rows)),
        j === rows / 2 ? 'accent' : 'ink',
      ),
    ),
  ]
}

function dial(n: number, r: number) {
  return range(n).map((i) =>
    line([polar(r, (i * tau) / n), polar(r + (i % 5 ? 3 : 8), (i * tau) / n)], i % 5 ? 'guide' : 'accent'),
  )
}
export { tau, range, polar, line, ring, fill, sample, box, mesh, dial }
