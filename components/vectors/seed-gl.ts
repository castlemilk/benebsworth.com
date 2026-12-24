/** The living seed head: WebGL2, one instanced draw call, one number changes per frame. */
import { readColour } from '@/components/ink/motion'
import { DESK, GOLDEN, RAD, SHAPE, STRIPES, type Pair } from '@/lib/ink/seed-head'

const VERTEX = `#version 300 es
in vec2 p; in vec2 t; in vec2 k;           // point on the seed, its tangent, (which side of the line, which ink)
in vec2 seed;                              // n, and its direction at the golden angle, worked out in double precision
uniform vec2 view; uniform float R, N, pin, turn, line;
uniform vec3 ink, paper, red; uniform float arm;
out vec3 col;
void main() {
  float n = seed.x, q = sqrt(n / N), s = R / sqrt(N) * (.84 + .5 * q);
  float a = seed.y + (n - pin) * turn, c = cos(a), z = sin(a);
  vec2 nrm = normalize(vec2(t.y, -t.x));
  float e = k.x == 0. ? line : k.x == 1. ? -line : k.x == 2. ? line * .62 : -line * .62;
  vec2 v = p * s + nrm * e + vec2(R * q, 0.);
  v = vec2(v.x * c - v.y * z, v.x * z + v.y * c);
  gl_Position = vec4(v.x / view.x * 2., -v.y / view.y * 2., 0., 1.);
  bool r = mod(n, arm) < .5;
  col = k.y == 1. ? (r ? red : ink) : paper;   // a paper edge, so that seeds stay apart where they overlap
}`
const FRAGMENT = `#version 300 es
precision mediump float; in vec3 col; out vec4 o; void main() { o = vec4(col, 1.); }`

type Four = readonly [Pair, Pair, Pair, Pair]
const cubic = ([p, c, d, q]: Four, t: number): Pair => {
  const u = 1 - t
  const at = (i: 0 | 1) => u * u * u * p[i] + 3 * u * u * t * c[i] + 3 * u * t * t * d[i] + t * t * t * q[i]
  return [at(0), at(1)]
}
const slope = ([p, c, d, q]: Four, t: number): Pair => {
  const u = 1 - t
  const at = (i: 0 | 1) => 3 * u * u * (c[i] - p[i]) + 6 * u * t * (d[i] - c[i]) + 3 * t * t * (q[i] - d[i])
  return [at(0), at(1)]
}

/** One seed as triangles: a paper edge, the ink, then two stripes. */
function mesh() {
  const v: number[] = []
  const push = ([p, t]: readonly [Pair, Pair], side: number, colour: number) => v.push(p[0], p[1], t[0], t[1], side, colour)
  const [tip, c1, c2, end, d1, d2] = SHAPE
  const ring = [[tip, c1, c2, end], [end, d1, d2, tip]].flatMap((half) =>
    Array.from({ length: 10 }, (_, i) => [cubic(half as unknown as Four, i / 9), slope(half as unknown as Four, i / 9)] as const))
  for (const [side, colour] of [[0, 0], [1, 1]]) {
    for (let i = 1; i < ring.length - 1; i++) for (const j of [0, i, i + 1]) push(ring[j], side, colour)
  }
  for (const [p, q, g] of STRIPES) {
    const at = (h: number) => {
      const u = 1 - h
      const point = (i: 0 | 1) => u * u * p[i] + 2 * u * h * q[i] + h * h * g[i]
      const tangent = (i: 0 | 1) => 2 * u * (q[i] - p[i]) + 2 * h * (g[i] - q[i])
      return [[point(0), point(1)], [tangent(0), tangent(1)]] as const
    }
    for (let i = 0; i < 6; i++) {
      const a = at(i / 6)
      const b = at((i + 1) / 6)
      for (const [end, side] of [[a, 2], [a, 3], [b, 2], [b, 2], [a, 3], [b, 3]] as const) push(end, side, 2)
    }
  }
  return new Float32Array(v)
}

export interface SeedHead {
  /** Match the canvas to its box; `radius` is in CSS pixels. */
  fit: (radius: number) => void
  draw: (angle: number) => void
}

export function createSeedHead(canvas: HTMLCanvasElement, onLost: () => void): SeedHead | null {
  const context = canvas.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: 'low-power' })
  const program = context?.createProgram()
  if (!context || !program) return null
  const gl: WebGL2RenderingContext = context
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = gl.createShader(type)
    if (!shader) return null
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null
  gl.useProgram(program)

  const spec = DESK
  const vertices = mesh()
  const seeds = new Float32Array(spec.N * 2)
  for (let i = 0; i < spec.N; i++) {
    const n = spec.N - i
    seeds[2 * i] = n
    seeds[2 * i + 1] = ((spec.at + (n - spec.pin) * GOLDEN) % 360) * RAD
  }
  const attribute = (name: string, stride: number, offset: number, divisor: number) => {
    const at = gl.getAttribLocation(program, name)
    gl.enableVertexAttribArray(at)
    gl.vertexAttribPointer(at, 2, gl.FLOAT, false, stride, offset)
    gl.vertexAttribDivisor(at, divisor)
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW)
  attribute('p', 24, 0, 0)
  attribute('t', 24, 8, 0)
  attribute('k', 24, 16, 0)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, seeds, gl.STATIC_DRAW)
  attribute('seed', 8, 0, 1)
  const uniform = (name: string) => gl.getUniformLocation(program, name)
  gl.uniform1f(uniform('N'), spec.N)
  gl.uniform1f(uniform('pin'), spec.pin)
  gl.uniform1f(uniform('arm'), spec.arm)
  const turn = uniform('turn')

  let last: number | null = null
  let lost = false
  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault()
    lost = true
    onLost()
  }, { once: true })
  return {
    fit(radius) {
      const density = Math.min(2, window.devicePixelRatio || 1)
      const { clientWidth, clientHeight } = canvas
      canvas.width = Math.round(clientWidth * density)
      canvas.height = Math.round(clientHeight * density)
      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.uniform2f(uniform('view'), clientWidth, clientHeight)
      gl.uniform1f(uniform('R'), radius)
      gl.uniform1f(uniform('line'), Math.max(0.36, radius / 1000))
      for (const [name, token] of [['ink', '--ink'], ['paper', '--bg'], ['red', '--red']]) gl.uniform3fv(uniform(name), readColour(canvas, token))
      last = null
    },
    draw(angle) {
      if (angle === last || lost) return
      last = angle
      gl.uniform1f(turn, (angle - GOLDEN) * RAD)
      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.drawArraysInstanced(gl.TRIANGLES, 0, vertices.length / 6, spec.N)
    },
  }
}
