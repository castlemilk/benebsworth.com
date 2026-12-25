/**
 * The live field. WebGL2, no library. All motion is a function of time in the vertex
 * shader: the page uploads geometry once and then sets one float per frame.
 */
import { FW, FH, layout, SPECIES, LEAVES, leaf, mulberry, bend, sway, GUSTS, ZETA, type Leaf, type Plant, type Row, type Stroke, type Works } from '@/lib/ink/field'

type Colour = [number, number, number]
type Program = { p: WebGLProgram; u: Record<string, WebGLUniformLocation | null>; at: (name: string) => number }
export type LivePlant = Plant & { row: number; y: number; id: number }
export type LiveField = NonNullable<ReturnType<typeof createField>>

const f1 = (n: number) => { const s = n.toFixed(6); return s.includes('.') ? s : s + '.0' }
const SWAY = `
const float ZETA=${f1(ZETA)};
uniform float uT, uWind, uPX, uPush, uSel, uSelAmt, uSel2, uSel2Amt;
float gust(float len,float c,float a,float ph,float x,float w0){
  float k=6.2831853/len, w=k*c, r=w/w0, re=1.-r*r, im=2.*ZETA*r;
  return a/sqrt(re*re+im*im)*cos(k*x-w*uT+ph-atan(im,re));
}
/* tip slope: rest lean + steady-state answer to the wind + the hand */
float tip(vec4 p,float jit,float id,out float dyn){
  float x=p.x,h=p.y,w0=6.2831853*.3*pow(100./h,1.5);
  dyn=(${GUSTS.map((g) => `gust(${f1(g.len)},${f1(g.c)},${f1(g.a)},${f1(g.ph)}+jit,x,w0)`).join('+')})*pow(h/150.,.6)*uWind;
  float d=x-uPX, part=uPush*(d/22.)*exp(-d*d/1100.)*.21;
  float still=max(id==uSel?uSelAmt:0., id==uSel2?uSel2Amt:0.);
  dyn*=1.-still;
  return mix(p.z+part,0.,still)+dyn;
}
vec2 bend(float s,float T,out float ang){
  float s2=s*s,s3=s2*s,s4=s3*s,s5=s4*s,s6=s5*s,s7=s6*s;
  ang=T*(2.*s-s2);
  return vec2(T*(s2-s3/3.)-T*T*T*(2.*s4-2.4*s5+s6-s7/7.)/6., s-T*T*(4.*s3/3.-s4+s5/5.)/2.);
}
uniform vec2 uView; /* the first unit across and how many are showing */
vec4 clip(vec2 q){ return vec4((q.x-uView.x)/uView.y*2.-1., 1.-q.y/${FH / 2}., 0., 1.); }
`
const STEM_V = `#version 300 es
precision highp float;
in vec2 v; in vec4 a; in vec2 b;           /* v: along, side. a: x, h, lean, ground. b: jitter, id */
uniform float uW, uPx;
out float side; out float yy; out float vd; out float hw; flat out float sel;
${SWAY}
void main(){
  float dyn, ang; float T=tip(a,b.x,b.y,dyn);
  vec2 q=bend(v.x,T,ang)*a.y; vec2 n=vec2(cos(ang),sin(ang));
  hw=uW*.5+uPx; side=v.y*hw; vd=dyn;
  vec2 p=vec2(a.x+q.x,a.w-q.y)+vec2(n.x,n.y)*v.y*hw;
  yy=p.y; sel=max(b.y==uSel?uSelAmt:0.,b.y==uSel2?uSel2Amt:0.);
  gl_Position=clip(p);
}`
const STEM_F = `#version 300 es
precision highp float;
in float side; in float yy; in float vd; in float hw; flat in float sel;
uniform float uW, uPx; uniform vec3 uInk, uBg, uRed; out vec4 o;
void main(){
  float c=clamp((uW*.5-abs(side))/uPx+.5,0.,1.)*min(1.,uW/uPx);
  float g=1.-clamp((yy-190.)/${f1((FH - 190) * 0.88)},0.,1.);
  vec3 k=mix(mix(uInk,uBg,.3*clamp(vd*5.,0.,1.)),uRed,sel);
  o=vec4(k*c*g,c*g);
}`
const SPR_V = `#version 300 es
precision highp float;
in vec2 v; in vec4 a; in vec2 b; in vec4 c; in vec4 d;   /* c: at, scale, flip, turn. d: atlas u, v, w, h */
uniform vec4 uCell; uniform float uHead;                 /* cell: w, h, pivot x, pivot y (units) */
out vec2 uv; out float yy; out float vd; flat out float sel;
${SWAY}
void main(){
  float dyn, ang; float T=tip(a,b.x,b.y,dyn);
  vec2 q=bend(c.x,T,ang)*a.y; vec2 o=vec2(a.x+q.x,a.w-q.y);
  float still=max(b.y==uSel?uSelAmt:0.,b.y==uSel2?uSel2Amt:0.);
  float r=ang+c.w+dyn*uHead;
  vec2 l=(v*uCell.xy-uCell.zw)*c.y; l.x*=c.z;
  float cs=cos(r),sn=sin(r);
  vec2 p=o+vec2(l.x*cs-l.y*sn,l.x*sn+l.y*cs);
  uv=d.xy+v*d.zw; yy=p.y; vd=dyn; sel=still; gl_Position=clip(p);
}`
const SPR_F = `#version 300 es
precision highp float;
in vec2 uv; in float yy; in float vd; flat in float sel;
uniform sampler2D uTex; uniform vec3 uInk, uBg, uRed; out vec4 o;
void main(){
  vec4 t=texture(uTex,uv,-.8); float ink=t.a-t.r;            /* premultiplied: r is paper, a − r is ink */
  float g=1.-clamp((yy-190.)/${f1((FH - 190) * 0.88)},0.,1.);
  vec3 k=mix(mix(uInk,uBg,.3*clamp(vd*5.,0.,1.)),uRed,sel);
  o=vec4(uBg*t.r+k*ink,t.a)*g;
}`

function program(gl: WebGL2RenderingContext, vs: string, fs: string): Program {
  const p = gl.createProgram()
  for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
    const sh = gl.createShader(t)!; gl.shaderSource(sh, s); gl.compileShader(sh)
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh) ?? 'shader')
    gl.attachShader(p, sh)
  }
  gl.linkProgram(p)
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? 'program')
  const u: Program['u'] = {}, n: number = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS)
  for (let i = 0; i < n; i++) { const { name } = gl.getActiveUniform(p, i)!; u[name] = gl.getUniformLocation(p, name) }
  return { p, u, at: (k: string) => gl.getAttribLocation(p, k) }
}

/** Draw every ear and leaf variant once into one texture: black ink, white bodies, clear ground. */
function atlas(unit: number) {
  const kinds: [string, number[], Stroke[][]][] = [...Object.entries(SPECIES).map(([k, s]) => [k, s.cell, s.seeds.map((q) => s.draw(mulberry(q)))] as [string, number[], Stroke[][]]), ['leaf', LEAVES.cell, LEAVES.seeds.map((q) => leaf(mulberry(q)))]]
  const pad = 2, W = 2048
  let x = 0, y = 0, rowH = 0
  const place: Record<string, number[][]> = {}
  for (const [k, [w, h], vs] of kinds) place[k] = vs.map(() => {
    const cw = Math.ceil(w * unit) + pad * 2, ch = Math.ceil(h * unit) + pad * 2
    if (x + cw > W) { x = 0; y += rowH; rowH = 0 }
    const r = [x + pad, y + pad]; x += cw; rowH = Math.max(rowH, ch); return r
  })
  const H = 2 ** Math.ceil(Math.log2(y + rowH)), c = document.createElement('canvas'); c.width = W; c.height = H
  const g = c.getContext('2d')!; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = '#000'; g.fillStyle = '#fff'
  const uv: Record<string, number[][]> = {}
  for (const [k, [w, h, px, py], vs] of kinds) uv[k] = vs.map((shapes, i) => {
    const [X, Y] = place[k][i]
    g.setTransform(unit, 0, 0, unit, X + px * unit, Y + py * unit)
    for (const q of shapes) { const p = new Path2D(q.d); if (q.fill) g.fill(p); g.lineWidth = q.w; g.stroke(p) }
    return [X / W, Y / H, (w * unit) / W, (h * unit) / H]
  })
  return { canvas: c, uv }
}

export function createField(canvas: HTMLCanvasElement, works: Works, colours: () => { bg: Colour; ink: Colour; red: Colour }) {
  const context = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'low-power', depth: false, stencil: false })
  if (!context) return null
  const gl: WebGL2RenderingContext = context
  const rows = layout(works) as (Row & { plants: LivePlant[] })[], stem = program(gl, STEM_V, STEM_F), spr = program(gl, SPR_V, SPR_F)
  const plants: LivePlant[] = []; rows.forEach((r, ri) => r.plants.forEach((p) => { p.row = ri; p.y = r.y; p.id = plants.length; plants.push(p) }))

  const SEG = 14, sv: number[] = []; for (let i = 0; i <= SEG; i++) sv.push(i / SEG, -1, i / SEG, 1)
  const buf = (data: number[]) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW); return b }
  const stripB = buf(sv), quadB = buf([0, 0, 1, 0, 0, 1, 1, 1])
  type Group = { tone: number; red: boolean; w: number; cell: number[]; n: number; ln: number; stems: WebGLVertexArrayObject; ears: WebGLVertexArrayObject; leaves: WebGLVertexArrayObject | null }
  let unit = 0, tex: WebGLTexture | null = null, groups: Group[] = []

  function vao(prog: Program, base: WebGLBuffer, data: number[], layoutSpec: [string, number][]) {
    const v = gl.createVertexArray(); gl.bindVertexArray(v)
    gl.bindBuffer(gl.ARRAY_BUFFER, base); const l = prog.at('v'); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0)
    buf(data)
    const stride = layoutSpec.reduce((s, q) => s + q[1], 0) * 4; let off = 0
    for (const [name, n] of layoutSpec) { const at = prog.at(name); if (at >= 0) { gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, n, gl.FLOAT, false, stride, off); gl.vertexAttribDivisor(at, 1) } off += n * 4 }
    return v
  }
  function build(scale: number) {
    const want = Math.min(3.6, Math.max(1.8, scale * 2)); if (tex && Math.abs(want - unit) < 0.25) return
    unit = want
    const a = atlas(unit), uv = a.uv
    if (tex) gl.deleteTexture(tex)
    tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, a.canvas); gl.generateMipmap(gl.TEXTURE_2D)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    for (const s of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, s, gl.CLAMP_TO_EDGE)
    groups = []
    for (const r of rows) for (const newest of [false, true]) {
      const ps = r.plants.filter((p) => !!p.newest === newest); if (!ps.length) continue
      const base = (p: LivePlant) => [p.x, p.h, p.lean, p.y, p.jit, p.id]
      const lv = ps.filter((p): p is LivePlant & { leaf: Leaf } => !!p.leaf), S: [string, number][] = [['a', 4], ['b', 2]], E: [string, number][] = [...S, ['c', 4], ['d', 4]]
      groups.push({
        tone: r.tone, red: newest, w: newest ? 1.4 : r.stem, cell: SPECIES[r.species].cell, n: ps.length, ln: lv.length,
        stems: vao(stem, stripB, ps.flatMap(base), S),
        ears: vao(spr, quadB, ps.flatMap((p) => [...base(p), 1, p.s, p.flip, 0, ...uv[r.species][p.v]]), E),
        leaves: lv.length ? vao(spr, quadB, lv.flatMap((p) => [...base(p), p.leaf.at, p.leaf.s, p.leaf.flip, p.leaf.tilt * p.leaf.flip, ...uv.leaf[p.leaf.v]]), E) : null,
      })
    }
    gl.bindVertexArray(null)
  }

  const s = { t: 0, wind: 0, px: 0, push: 0, sel: -1, selAmt: 0, sel2: -1, sel2Amt: 0 }
  let col = colours(), W = 0, H = 0, px = 1, from = 0, span = FW
  const mix = (a: Colour, b: Colour, t: number) => a.map((v, i) => v * t + b[i] * (1 - t))
  function resize() {
    const dpr = Math.min(devicePixelRatio || 1, 2), w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr)
    if (!w || (w === W && h === H)) return
    // A box too narrow for the whole field shows its right-hand end, exactly as the picture under it is cropped.
    canvas.width = W = w; canvas.height = H = h; span = Math.min(FW, (FH * w) / h); from = FW - span; px = span / W; build(W / span)
  }
  function common(q: Program) {
    gl.useProgram(q.p)
    gl.uniform1f(q.u.uT, s.t); gl.uniform1f(q.u.uWind, s.wind); gl.uniform1f(q.u.uPX, s.px); gl.uniform1f(q.u.uPush, s.push)
    gl.uniform1f(q.u.uSel, s.sel); gl.uniform1f(q.u.uSelAmt, s.selAmt); gl.uniform1f(q.u.uSel2, s.sel2); gl.uniform1f(q.u.uSel2Amt, s.sel2Amt)
    gl.uniform2f(q.u.uView, from, span); gl.uniform3fv(q.u.uBg, col.bg); gl.uniform3fv(q.u.uRed, col.red)
  }
  function draw() {
    gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT)
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    common(stem); gl.uniform1f(stem.u.uPx, px); common(spr); gl.uniform1i(spr.u.uTex, 0); gl.bindTexture(gl.TEXTURE_2D, tex)
    for (const g of groups) {
      const ink = g.red ? col.red : mix(col.ink, col.bg, g.tone)
      gl.useProgram(stem.p); gl.uniform3fv(stem.u.uInk, ink); gl.uniform1f(stem.u.uW, g.w); gl.bindVertexArray(g.stems); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, sv.length / 2, g.n)
      gl.useProgram(spr.p); gl.uniform3fv(spr.u.uInk, ink)
      if (g.leaves) { gl.uniform4fv(spr.u.uCell, LEAVES.cell); gl.uniform1f(spr.u.uHead, 0.15); gl.bindVertexArray(g.leaves); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, g.ln) }
      gl.uniform4fv(spr.u.uCell, g.cell); gl.uniform1f(spr.u.uHead, 0.35); gl.bindVertexArray(g.ears); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, g.n)
    }
    gl.bindVertexArray(null)
  }

  /** Where the ear of plant p is right now (field units). Same formula as the shader, used only for picking. */
  function ear(p: LivePlant) {
    const T = p.lean + sway(p, s.t) * s.wind, [x, y, a] = bend(1, T), len = SPECIES[rows[p.row].species].cell[3] * 0.72 * p.s
    const X = p.x + x * p.h, Y = p.y - y * p.h
    return { x: X, y: Y, tx: X + Math.sin(a) * len, ty: Y - Math.cos(a) * len }
  }
  function pick(x: number, y: number) {
    let best: LivePlant | null = null, bd = 30
    for (const p of plants) {
      if (Math.abs(p.x - x) > 90) continue
      const e = ear(p), dx = e.tx - e.x, dy = e.ty - e.y, q = Math.max(0, Math.min(1, ((x - e.x) * dx + (y - e.y) * dy) / (dx * dx + dy * dy)))
      const d = Math.hypot(e.x + dx * q - x, e.y + dy * q - y) + (2 - p.row) * 3
      if (d < bd) { bd = d; best = p }
    }
    return best
  }
  return { state: s, plants, rows, view: () => ({ from, span }), resize, draw, ear, pick, retint() { col = colours() }, destroy() { gl.getExtension('WEBGL_lose_context')?.loseContext() } }
}
