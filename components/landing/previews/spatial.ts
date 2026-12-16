import type { SpatialFrame, SpatialLesson, SpatialSurface, Vec3 } from '@/lib/lab/spatial/types'
import type { Preview, PreviewFrame } from './frame'

const turn = 2 * Math.PI

// The lessons use bright inks on navy. Preserve their colour distinctions on paper too.
function ink(color: string, frame: PreviewFrame) {
  switch (color) {
    case '#ffffff': case '#eff8ff': return frame.ink
    case '#53617d': case '#607089': case '#9199ae': return frame.muted
    case '#38bdf8': case '#61b5ff': case '#7dd3fc': return frame.blue
    case '#ba91ff': case '#b59aff': case '#b99aff': case '#b298e4': case '#bcb0ed': return frame.violet
    case '#ffc171': case '#ffc46b': case '#ffbf69': case '#ffbd79': case '#f5a623': return frame.orange
    case '#f472b6': case '#ff9ec4': return frame.dark ? '#ff97bc' : '#b02f6d'
    case '#a3e635': case '#bef264': return frame.dark ? '#b1dd63' : '#648017'
    default: return frame.teal
  }
}

// Most lessons have a fixed reference frame (axes, globe, guide curve). The
// moving outline of these lessons needs several poses to frame the whole sweep.
const extentPoses: Record<string, number[]> = {
  'rolling-wheel': [0, 1], 'unwinding-string': [1], 'group-velocity': [0, 1], 'close-packing': [.5],
  'virus-capsid': [.5], 'shell-coiling': [0], 'morse-torus': [0, 1],
  'hatano-nelson': [15 / 32, 16 / 32], 'kelvin-shear': [0, .5, 1], supercoiling: [0, 1],
  gyroscope: [0, .25, .5, .75, 1], 'belt-trick': [0, .18, .33, .38, 1],
  polarisation: [.1, .9], 'hopf-fibration': [.62], 'helical-pitch': [.4, .9],
  'sphere-to-plane': [.4, .9], seasons: [.1, .6],
}

// Each step in the L4 simulation is a prefix of one integration. Scrub its
// last polyline and marker without solving the potential grid on every tick.
function trajectory(full: SpatialFrame, fraction: number): SpatialFrame {
  if (!full.points?.length || !full.lines.length) return full
  const lines = full.lines.slice(), points = full.points.slice()
  const path = lines[lines.length - 1]
  const end = Math.round(fraction * (path.points.length - 1))
  lines[lines.length - 1] = { ...path, points: path.points.slice(0, end + 1) }
  points[points.length - 1] = { ...points[points.length - 1], position: path.points[end] }
  return { lines, points, surfaces: full.surfaces }
}

// The models often rebuild unchanged meshes around a moving vector. Compare with
// the inspection pose so we can reuse its path without caching a whole animation.
function sameMesh(a: SpatialSurface, b: SpatialSurface) {
  return a === b || (a.vertices.length === b.vertices.length && a.indices.length === b.indices.length
    && a.vertices.every((p, i) => p[0] === b.vertices[i][0] && p[1] === b.vertices[i][1] && p[2] === b.vertices[i][2])
    && a.indices.every((index, i) => index === b.indices[i]))
}

type PreviewModel = Pick<SpatialLesson, 'slug' | 'defaults' | 'build' | 'initialView' | 'inspectionStart'>

export function spatialPreview(lesson: PreviewModel): Preview {
  const { slug, defaults, initialView } = lesson
  const front = initialView === 'front', top = initialView === 'top'
  const x = (p: Vec3) => front || top ? p[0] : .83 * p[0] - .56 * p[2]
  const y = (p: Vec3) => front ? -p[1] : top ? p[2] : -.9 * p[1] + .25 * p[0] + .37 * p[2]
  const depth = (p: Vec3) => front ? p[2] : top ? p[1] : .5 * p[0] + .44 * p[1] + .75 * p[2]
  const orbit = slug === 'lagrange-points' ? lesson.build(defaults, turn) : null
  const build = (u: number) => orbit ? trajectory(orbit, u) : lesson.build(defaults, u * turn)
  const poses: Record<string, number> = { 'shell-coiling': 0, 'belt-trick': .28, supercoiling: .17 }
  const start = poses[slug] ?? lesson.inspectionStart ?? .38
  const still = build(start)
  let left = Infinity, right = -Infinity, bottom = -Infinity, upper = Infinity
  function include(p: Vec3, radius = 0) {
    const u = x(p), v = y(p)
    left = Math.min(left, u - radius)
    right = Math.max(right, u + radius)
    upper = Math.min(upper, v - radius)
    bottom = Math.max(bottom, v + radius)
  }
  function measure(scene: SpatialFrame) {
    for (const line of scene.lines) for (const p of line.points) include(p)
    for (const mesh of scene.surfaces ?? []) for (const p of mesh.vertices) include(p)
    for (const point of scene.points ?? []) include(point.position, point.size ?? .055)
  }
  measure(still)
  for (const pose of extentPoses[slug] ?? []) if (pose !== start) measure(build(pose))

  // Uniform timing for closed cycles. Ease through the ends of open timelines
  // so e.g. a wheel at the right edge never jumps back to the left edge.
  const sweep = ['rolling-wheel', 'unwinding-string', 'hanging-chain', 'bezier-handles',
    'refracted-ray', 'parabolic-focus', 'helical-pitch', 'parallel-transport', 'group-velocity',
    'seismic-shadow', 'lagrange-points', 'morse-torus', 'kelvin-shear', 'supercoiling',
    'backbone-helix', 'intermediate-axis', 'belt-trick', 'radiation-belt', 'gyroscope', 'tides',
    'complex-roots', 'hatano-nelson', 'hopf-fibration', 'jahn-teller'].includes(slug)
  const offset = Math.acos(1 - 2 * start)
  let projected = new Float32Array(0)
  const meshes: { width: number; path: Path2D }[] = []
  return frame => {
    const { ctx, t, tiny, w, h, cx, cy } = frame
    const u = sweep ? .5 - .5 * Math.cos(offset + .72 * t) : (start + t / 6.4) % 1
    const scene = t === 0 ? still : build(u)
    const scale = Math.min((w - 16) / (right - left), (h - 16) / (bottom - upper))
    const dx = cx - (right + left) * scale / 2, dy = cy - (bottom + upper) * scale / 2
    const px = (p: Vec3) => dx + scale * x(p)
    const py = (p: Vec3) => dy + scale * y(p)

    // Project shared vertices once. Consistent winding gives a single translucent
    // silhouette per mesh, including holes, without seams between triangles.
    for (const [index, mesh] of (scene.surfaces ?? []).entries()) {
      const { vertices, indices, color, opacity } = mesh
      ctx.fillStyle = ink(color, frame)
      ctx.globalAlpha = Math.min(.5, (opacity ?? .16) * 1.5)
      const original = still.surfaces?.[index]
      const fixed = typeof Path2D !== 'undefined' && original && sameMesh(original, mesh)
      if (fixed && meshes[index]?.width === w) {
        ctx.fill(meshes[index].path)
        continue
      }
      const path = fixed ? new Path2D() : undefined
      const target = path ?? ctx
      if (projected.length < vertices.length * 2) projected = new Float32Array(vertices.length * 2)
      for (let j = 0; j < vertices.length; j++) {
        projected[2 * j] = px(vertices[j])
        projected[2 * j + 1] = py(vertices[j])
      }
      ctx.beginPath()
      for (let j = 0; j < indices.length; j += 3) {
        const a = 2 * indices[j], b = 2 * indices[j + 1], c = 2 * indices[j + 2]
        const ax = projected[a], ay = projected[a + 1], bx = projected[b], by = projected[b + 1]
        const cx = projected[c], cy = projected[c + 1]
        const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax)
        if (Math.abs(area) < .001) continue
        target.moveTo(ax, ay)
        if (area > 0) { target.lineTo(bx, by); target.lineTo(cx, cy) }
        else { target.lineTo(cx, cy); target.lineTo(bx, by) }
      }
      if (path) {
        meshes[index] = { width: w, path }
        ctx.fill(path)
      } else ctx.fill()
    }

    const busy = scene.lines.length > 40
    for (const { points, color, opacity = 1 } of scene.lines) {
      if (points.length < 2) continue
      const guide = opacity < .8 || color === '#b298e4' || color === '#53617d'
      ctx.globalAlpha = opacity * (guide ? .8 : 1)
      ctx.strokeStyle = ink(color, frame)
      ctx.lineWidth = (guide ? .85 : busy ? 1.25 : 1.85) * (tiny ? 1.5 : 1)
      ctx.beginPath()
      ctx.moveTo(px(points[0]), py(points[0]))
      for (let j = 1; j < points.length; j++) ctx.lineTo(px(points[j]), py(points[j]))
      ctx.stroke()
    }

    const dots = (scene.points ?? []).slice().sort((a, b) => depth(a.position) - depth(b.position))
    ctx.globalAlpha = 1
    for (const { position, size = .055, color } of dots) {
      const radius = Math.max(dots.length > 15 ? 1 : tiny ? 3.6 : 2.8, size * scale)
      ctx.beginPath()
      ctx.arc(px(position), py(position), radius, 0, turn)
      ctx.fillStyle = ink(color, frame)
      ctx.fill()
      ctx.strokeStyle = frame.bg
      ctx.lineWidth = radius > 2 ? 1 : .4
      ctx.stroke()
    }
  }
}
