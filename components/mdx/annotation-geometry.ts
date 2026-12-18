export type Rect = { x: number; y: number; width: number; height: number }
const point = (x: number, y: number) => `${Number(x.toFixed(2))} ${Number(y.toFixed(2))}`
type Point = { x: number; y: number }
type Seg =
  | { kind: 'L'; x: number; y: number }
  | { kind: 'C'; c1x: number; c1y: number; c2x: number; c2y: number; x: number; y: number }
type Subpath = { sx: number; sy: number; segs: Seg[] }

function makeRng(seed: number) {
  let s = (Math.abs(Math.trunc(seed)) || 1) % 2147483647
  if (s <= 0) s = 1
  return () => {
    s = (s * 48271) % 2147483647
    return (s - 1) / 2147483646
  }
}

function parseSubpaths(path: string): Subpath[] {
  const tokens = path.match(/[MLQCSZmlqcsz]|-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/g)
  if (!tokens) return []
  const subpaths: Subpath[] = []
  let current: Subpath | null = null
  let cx = 0, cy = 0, prevC2: Point | null = null
  let cmd = ''
  let i = 0
  const num = () => Number(tokens[i++])
  while (i < tokens.length) {
    if (/^[A-Za-z]$/.test(tokens[i])) cmd = tokens[i++]
    const upper = cmd.toUpperCase()
    const rel = cmd !== upper
    if (upper === 'M') {
      const x = num() + (rel ? cx : 0), y = num() + (rel ? cy : 0)
      current = { sx: x, sy: y, segs: [] }
      subpaths.push(current)
      cx = x; cy = y; prevC2 = null
      cmd = rel ? 'l' : 'L'
    } else if (upper === 'L') {
      const x = num() + (rel ? cx : 0), y = num() + (rel ? cy : 0)
      current?.segs.push({ kind: 'L', x, y })
      cx = x; cy = y; prevC2 = null
    } else if (upper === 'Q') {
      const qx = num() + (rel ? cx : 0), qy = num() + (rel ? cy : 0)
      const x = num() + (rel ? cx : 0), y = num() + (rel ? cy : 0)
      current?.segs.push({
        kind: 'C',
        c1x: cx + (2 / 3) * (qx - cx), c1y: cy + (2 / 3) * (qy - cy),
        c2x: x + (2 / 3) * (qx - x), c2y: y + (2 / 3) * (qy - y),
        x, y,
      })
      cx = x; cy = y; prevC2 = null
    } else if (upper === 'C') {
      const c1x = num() + (rel ? cx : 0), c1y = num() + (rel ? cy : 0)
      const c2x = num() + (rel ? cx : 0), c2y = num() + (rel ? cy : 0)
      const x = num() + (rel ? cx : 0), y = num() + (rel ? cy : 0)
      current?.segs.push({ kind: 'C', c1x, c1y, c2x, c2y, x, y })
      prevC2 = { x: c2x, y: c2y }; cx = x; cy = y
    } else if (upper === 'S') {
      const c2x = num() + (rel ? cx : 0), c2y = num() + (rel ? cy : 0)
      const x = num() + (rel ? cx : 0), y = num() + (rel ? cy : 0)
      const c1x = prevC2 ? 2 * cx - prevC2.x : cx
      const c1y = prevC2 ? 2 * cy - prevC2.y : cy
      current?.segs.push({ kind: 'C', c1x, c1y, c2x, c2y, x, y })
      prevC2 = { x: c2x, y: c2y }; cx = x; cy = y
    } else if (upper === 'Z') {
      if (current && Math.hypot(current.sx - cx, current.sy - cy) > 0.01) {
        current.segs.push({ kind: 'L', x: current.sx, y: current.sy })
        cx = current.sx; cy = current.sy
      }
      prevC2 = null
    } else {
      i++
    }
  }
  return subpaths
}

/** Excalidraw-style double strokes with a stable seed and exact attachment vertices. */
export function sketchPath(path: string, seed = 173, roughness = 1.45): string {
  const rng = makeRng(seed)
  const jitter = (amp: number) => (rng() * 2 - 1) * amp
  const strokes: string[] = []
  for (const sub of parseSubpaths(path)) {
    if (!sub.segs.length) continue
    for (let pass = 0; pass < 2; pass++) {
      const passScale = pass === 0 ? 1 : 1.15
      let cx = sub.sx, cy = sub.sy
      const parts = [`M${point(cx, cy)}`]
      for (const seg of sub.segs) {
        const dx = seg.x - cx, dy = seg.y - cy
        const len = Math.hypot(dx, dy)
        const amp = Math.min(3, Math.max(0.15, roughness * passScale)) * (len < 12 ? Math.max(0.25, len / 12) : 1)
        if (seg.kind === 'L') {
          const bow = len > 0 ? jitter(Math.min(3, roughness * 0.65) * Math.min(1, len / 40)) : 0
          const nx = len > 0 ? -dy / len : 0, ny = len > 0 ? dx / len : 0
          const c1x = cx + dx / 3 + nx * bow + jitter(amp)
          const c1y = cy + dy / 3 + ny * bow + jitter(amp)
          const c2x = cx + (dx * 2) / 3 + nx * bow + jitter(amp)
          const c2y = cy + (dy * 2) / 3 + ny * bow + jitter(amp)
          parts.push(`C${point(c1x, c1y)} ${point(c2x, c2y)} ${point(seg.x, seg.y)}`)
        } else {
          const c1x = seg.c1x + jitter(amp), c1y = seg.c1y + jitter(amp)
          const c2x = seg.c2x + jitter(amp), c2y = seg.c2y + jitter(amp)
          parts.push(`C${point(c1x, c1y)} ${point(c2x, c2y)} ${point(seg.x, seg.y)}`)
        }
        cx = seg.x; cy = seg.y
      }
      strokes.push(parts.join(' '))
    }
  }
  return strokes.join(' ')
}
export function penCurve(start:Point,c1:Point,c2:Point,end:Point):string {
  return sketchPath(`M${point(start.x,start.y)} C${point(c1.x,c1.y)} ${point(c2.x,c2.y)} ${point(end.x,end.y)}`)
}
/** Route through the whitespace between two non-overlapping layout regions. */
export function connectorPath(target: Rect, note: Rect, anchor?: Rect, kind: 'arrow'|'bracket'='arrow'): string | null {
  if (![target,note,...(anchor?[anchor]:[])].every(r=>Object.values(r).every(Number.isFinite)&&r.width>0&&r.height>0)) return null
  let sx: number, sy: number, ex: number, ey: number, vertical = false
  const gap=7
  if(note.y+note.height <= target.y){sx=note.x+note.width*.45;sy=note.y+note.height+gap;ex=Math.min(target.x+target.width*.85,Math.max(target.x+target.width*.15,sx));ey=target.y-gap;vertical=true}
  else if(target.y+target.height <= note.y){sx=note.x+note.width*.45;sy=note.y-gap;ex=Math.min(target.x+target.width*.85,Math.max(target.x+target.width*.15,sx));ey=target.y+target.height+gap;vertical=true}
  else if(target.x+target.width <= note.x){sx=note.x-gap;sy=note.y+Math.min(note.height*.5,45);ex=target.x+target.width+gap;ey=Math.min(target.y+target.height*.8,Math.max(target.y+target.height*.2,sy))}
  else if(note.x+note.width <= target.x){sx=note.x+note.width+gap;sy=note.y+Math.min(note.height*.5,45);ex=target.x-gap;ey=Math.min(target.y+target.height*.8,Math.max(target.y+target.height*.2,sy))}
  else return null // Never draw through overlapping prose.
  if(anchor){ex=anchor.x+anchor.width/2;ey=anchor.y+anchor.height/2}
  const dx=ex-sx,dy=ey-sy
  // A deliberate bow remains visible even when start and target align exactly.
  // Scale with distance, cap the flourish, and keep controls inside the layout.
  const distance=Math.hypot(dx,dy)
  if(distance<2)return null
  const bow=Math.min(64,distance*.34)*(vertical?1:-1)
  const nx=-dy/distance,ny=dx/distance
  const left=Math.min(target.x,note.x),right=Math.max(target.x+target.width,note.x+note.width)
  const top=Math.min(target.y,note.y),bottom=Math.max(target.y+target.height,note.y+note.height)
  const clamp=(n:number,min:number,max:number)=>Math.min(max,Math.max(min,n))
  const c1x=clamp(sx+dx*.28+nx*bow,left,right),c1y=clamp(sy+dy*.28+ny*bow,top,bottom)
  const c2x=clamp(sx+dx*.78+nx*bow*.85,left,right),c2y=clamp(sy+dy*.78+ny*bow*.85,top,bottom)
  const angle=Math.atan2(ey-c2y,ex-c2x),len=12
  const ax=ex-len*Math.cos(angle-.45),ay=ey-len*Math.sin(angle-.45),bx=ex-len*.76*Math.cos(angle+.55),by=ey-len*.76*Math.sin(angle+.55)
  if(kind==='bracket'&&!vertical){
    const x=note.x>=target.x+target.width?target.x+target.width+gap:target.x-gap,cap=x>target.x?-7:7
    return sketchPath(`M${point(sx,sy)} Q${point((sx+x)/2,sy)} ${point(x,target.y+target.height/2)} M${point(x+cap,target.y)} L${point(x,target.y)} L${point(x,target.y+target.height)} L${point(x+cap,target.y+target.height)}`,311)
  }
  const stroke=penCurve({x:sx,y:sy},{x:c1x,y:c1y},{x:c2x,y:c2y},{x:ex,y:ey})
  return `${stroke} ${sketchPath(`M${point(ax,ay)} Q${point((ax+ex)/2+1.3,(ay+ey)/2-.7)} ${point(ex,ey)} Q${point((bx+ex)/2-.8,(by+ey)/2+.6)} ${point(bx,by)}`,271,.6)}`
}
/** Merge text fragments sharing a baseline, leaving a separate stroke per wrapped line. */
export function underlinePaths(rects: Rect[]): string[] {
  const lines: Rect[]=[]
  for(const r of rects.filter(r=>r.width>0&&r.height>0&&Object.values(r).every(Number.isFinite)).sort((a,b)=>a.y-b.y||a.x-b.x)){
    const line=lines.find(l=>Math.abs((l.y+l.height)-(r.y+r.height))<4)
    if(line){const right=Math.max(line.x+line.width,r.x+r.width);line.x=Math.min(line.x,r.x);line.width=right-line.x}
    else lines.push({...r})
  }
  return lines.map(r=>{const x=r.x,y=r.y+r.height+3,w=r.width;return `${penCurve({x,y},{x:x+w*.23,y:y+Math.min(9,w*.03)},{x:x+w*.63,y:y+Math.min(12,w*.04)},{x:x+w,y:y-1})}`})
}
