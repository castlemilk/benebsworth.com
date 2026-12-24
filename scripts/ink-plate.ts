/**
 * Ink plates. Takes an article hero (a cream sheet on a black mat) and prints only its ink onto
 * the page colour, so the picture has no edges. There is no filter or blend mode at run time.
 *
 * Steps: find the sheet inside the mat, estimate the sheet's own colour as a slow field, divide by
 * it, lift the paper grain to pure white, crop 3:2 around the ink, fade the last few per cent and
 * multiply by the page colour. A file with no mat (a photograph, a dark poster) is only cropped.
 */
import sharp from 'sharp'

/** --bg of the light theme (components/ink/ink.module.css). */
const PAPER = [0xf4, 0xf1, 0xe9]
type Pixels = Uint8Array | Buffer
type Box = { x0: number; x1: number; y0: number; y1: number }

const lum = (r: number, g: number, b: number) => 0.299 * r + 0.587 * g + 0.114 * b
const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v)
const smooth = (t: number) => { t = clamp(t); return t * t * (3 - 2 * t) }

/** Bounding box of the sheet inside the mat, or null when there is no mat. */
export function findSheet(px: Pixels, W: number, H: number): Box | null {
  const L = (x: number, y: number) => { const i = (y * W + x) * 3; return lum(px[i], px[i + 1], px[i + 2]) }
  const colBright = (x: number) => { let n = 0, t = 0; for (let y = Math.round(H * 0.18); y < H * 0.82; y += 4) { t++; if (L(x, y) > 118) n++ } return n / t }
  const rowBright = (y: number) => { let n = 0, t = 0; for (let x = Math.round(W * 0.18); x < W * 0.82; x += 4) { t++; if (L(x, y) > 118) n++ } return n / t }
  // the mat shows on the left and right in every crop we have; top and bottom may be cut away
  const matSides = [0.004, 0.012, 0.988, 0.996].map((f) => colBright(Math.round(f * (W - 1))))
  if (matSides.some((b) => b > 0.12)) return null
  let x0 = 0, x1 = W - 1, y0 = 0, y1 = H - 1
  while (x0 < W * 0.3 && colBright(x0) < 0.55) x0++
  while (x1 > W * 0.7 && colBright(x1) < 0.55) x1--
  while (y0 < H * 0.3 && rowBright(y0) < 0.55) y0++
  while (y1 > H * 0.7 && rowBright(y1) < 0.55) y1--
  if (x0 >= W * 0.3 - 1 || x1 <= W * 0.7 + 1 || y0 >= H * 0.3 - 1 || y1 <= H * 0.7 + 1) return null
  const m = Math.round(W * 0.017)
  return { x0: x0 + m, x1: x1 - m, y0: y0 + m, y1: y1 - m }
}

/** The sheet's own colour as a coarse grid, ink ignored, holes filled from their neighbours. */
function paperField(px: Pixels, W: number, box: Box) {
  const GX = 18, GY = 12, w = box.x1 - box.x0 + 1, h = box.y1 - box.y0 + 1
  const cells: number[][] = [], all: [number, number[]][] = []
  for (let gy = 0; gy < GY; gy++) for (let gx = 0; gx < GX; gx++) {
    const s: number[][] = []
    for (let y = box.y0 + Math.floor((gy * h) / GY); y < box.y0 + ((gy + 1) * h) / GY; y += 3)
      for (let x = box.x0 + Math.floor((gx * w) / GX); x < box.x0 + ((gx + 1) * w) / GX; x += 3) {
        const i = (y * W + x) * 3; s.push([lum(px[i], px[i + 1], px[i + 2]), px[i], px[i + 1], px[i + 2]])
      }
    s.sort((a, b) => a[0] - b[0])
    const hi = s.slice(Math.floor(s.length * 0.62), Math.floor(s.length * 0.97))
    const m = [1, 2, 3].map((k) => hi.reduce((q, v) => q + v[k], 0) / hi.length)
    cells.push(m); all.push([lum(m[0], m[1], m[2]), m])
  }
  all.sort((a, b) => a[0] - b[0])
  const ref = all[Math.floor(all.length * 0.8)][1], rl = lum(ref[0], ref[1], ref[2])
  let ok: (number[] | null)[] = cells.map((m) => {
    const l = lum(m[0], m[1], m[2])
    // paper is near the reference lightness and has its warm cast; anything else is ink
    return l > rl * 0.93 && Math.abs(m[0] / m[2] - ref[0] / ref[2]) < 0.075 ? m : null
  })
  for (let pass = 0; pass < 40 && ok.some((m) => !m); pass++) {
    ok = ok.map((m, i) => {
      if (m) return m
      const gx = i % GX, gy = (i / GX) | 0, nb: number[][] = []
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const X = gx + dx, Y = gy + dy
        if (X >= 0 && X < GX && Y >= 0 && Y < GY && ok[Y * GX + X]) nb.push(ok[Y * GX + X]!)
      }
      return nb.length ? [0, 1, 2].map((k) => nb.reduce((q, v) => q + v[k], 0) / nb.length) : null
    })
  }
  const sheet = ok.map((m) => m ?? ref)
  return (x: number, y: number) => {
    const u = clamp(((x - box.x0) / w) * GX - 0.5, 0, GX - 1.001), v = clamp(((y - box.y0) / h) * GY - 0.5, 0, GY - 1.001)
    const a = u | 0, b = v | 0, s = u - a, t = v - b
    const c = sheet[b * GX + a], d = sheet[b * GX + a + 1], e = sheet[(b + 1) * GX + a], g = sheet[(b + 1) * GX + a + 1]
    return [0, 1, 2].map((k) => (c[k] * (1 - s) + d[k] * s) * (1 - t) + (e[k] * (1 - s) + g[k] * s) * t)
  }
}

export async function plate(src: Buffer) {
  const { data: px, info } = await sharp(src).removeAlpha().toColourspace('srgb').raw().toBuffer({ resolveWithObject: true })
  const W = info.width, H = info.height, box = findSheet(px, W, H)
  if (!box) return sharp(src).removeAlpha()
  const field = paperField(px, W, box)
  const w = box.x1 - box.x0 + 1, h = box.y1 - box.y0 + 1, T = new Float32Array(w * h * 3)
  const WHITE = 0.945
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = ((y + box.y0) * W + x + box.x0) * 3, p = field(x + box.x0, y + box.y0), o = (y * w + x) * 3
    for (let k = 0; k < 3; k++) {
      let t = px[i + k] / p[k] / WHITE
      // soft shoulder: grain just under white goes to white, washes keep their tone
      t = t >= 1 ? 1 : t > 0.93 ? 0.93 + 0.07 * smooth((t - 0.93) / 0.07) ** 0.6 : t
      T[o + k] = t
    }
  }
  // lone grain has no neighbours: weigh each mark by the ink around it (box mean, 15 px, twice)
  const D = new Float32Array(w * h)
  for (let i = 0; i < w * h; i++) D[i] = 1 - Math.min(T[i * 3], T[i * 3 + 1], T[i * 3 + 2])
  const blur = (src: Float32Array, step: number, n: number, count: number, jump: number) => { const out = new Float32Array(src.length), r = Math.max(3, Math.round(w * 0.006)); for (let c = 0; c < count; c++) { let sum = 0; const o = c * jump; for (let i = -r; i <= r; i++) sum += src[o + clamp(i, 0, n - 1) * step]; for (let i = 0; i < n; i++) { out[o + i * step] = sum / (2 * r + 1); sum += src[o + Math.min(n - 1, i + r + 1) * step] - src[o + Math.max(0, i - r) * step] } } return out }
  const M = blur(blur(D, 1, w, h, w), w, h, w, 1)
  for (let i = 0; i < w * h; i++) { const k = smooth((M[i] - 0.006) / 0.02); for (let c = 0; c < 3; c++) T[i * 3 + c] = 1 - (1 - T[i * 3 + c]) * k }
  // frame the ink: rows and columns that carry real marks
  const ink = (x: number, y: number) => { const o = (y * w + x) * 3; return 1 - Math.min(T[o], T[o + 1], T[o + 2]) > 0.13 ? 1 : 0 }
  const cols = new Float32Array(w), rows = new Float32Array(h)
  for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) if (ink(x, y)) { cols[x] += 2 / h; rows[y] += 2 / w }
  const edge = (a: Float32Array, th: number, from: number, dir: number) => { let i = from; while (i >= 0 && i < a.length && a[i] + (a[i + 1] || 0) < th) i += dir; return clamp(i, 0, a.length - 1) }
  const ax0 = edge(cols, 0.012, 0, 1), ax1 = edge(cols, 0.012, w - 1, -1), ay0 = edge(rows, 0.012, 0, 1), ay1 = edge(rows, 0.012, h - 1, -1)
  const R = 3 / 2, pad = 0.035
  let cw = (ax1 - ax0) * (1 + pad * 2), ch = (ay1 - ay0) * (1 + pad * 2)
  if (cw / ch < R) cw = ch * R; else ch = cw / R
  cw = Math.max(cw, w * 0.62); ch = cw / R
  const fit = Math.min(1, w / cw, h / ch); cw = Math.floor(cw * fit); ch = Math.floor(ch * fit)
  const cx = clamp((ax0 + ax1) / 2 - cw / 2, 0, w - cw) | 0, cy = clamp((ay0 + ay1) / 2 - ch / 2, 0, h - ch) | 0
  const out = Buffer.alloc(cw * ch * 3), f = cw * 0.03
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
    const o = ((y + cy) * w + x + cx) * 3, q = (y * cw + x) * 3
    const v = smooth(Math.min(x, cw - 1 - x) / f) * smooth(Math.min(y, ch - 1 - y) / f)
    for (let k = 0; k < 3; k++) out[q + k] = Math.round((1 - (1 - T[o + k]) * v) * PAPER[k])
  }
  return sharp(out, { raw: { width: cw, height: ch, channels: 3 } })
}

