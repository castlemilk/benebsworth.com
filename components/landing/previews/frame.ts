/** The landing previews share a 120-unit high drawing space.
 * Square tiles are 120 wide and 4:3 cards are 160 wide. Time is in seconds.
 * Each frame starts with an opaque stage, rounded caps and saved context.
 */
export type PreviewFrame = {
  ctx: CanvasRenderingContext2D
  w: number
  h: number
  cx: number
  cy: number
  t: number
  tiny: boolean
  dark: boolean
  bg: string
  ink: string
  muted: string
  grid: string
  blue: string
  teal: string
  orange: string
  violet: string
  red: string
  line: (x1: number, y1: number, x2: number, y2: number, color: string, width?: number) => void
  dot: (x: number, y: number, radius: number, color: string) => void
  ring: (x: number, y: number, radius: number, color: string, width?: number) => void
  curve: (samples: number, point: (u: number) => [number, number], color: string, width?: number) => void
}
export type Preview = (frame: PreviewFrame) => void

const paper = {
  bg: '#f8f6f0', ink: '#242c33', muted: '#6a747d', grid: '#d8d8d2',
  teal: '#087c71', blue: '#2765b4', orange: '#bc561a', violet: '#6850bc', red: '#b8383e',
}
const night = {
  bg: '#101722', ink: '#f3f2ec', muted: '#97a9ba', grid: '#303d4f',
  teal: '#53d7be', blue: '#79b9ff', orange: '#ffae69', violet: '#baa1ff', red: '#ff8688',
}

/** Keep the math in local coordinates, independent of pixel density and SVG scaling. */
export function createPainter(ctx: CanvasRenderingContext2D, preview: Preview, tiny: boolean, dark: boolean) {
  const w = tiny ? 120 : 160
  const h = 120
  const scale = ctx.canvas.height / h
  const palette = dark ? night : paper
  const stroke = (color: string, width = 1.6) => {
    ctx.strokeStyle = color
    ctx.lineWidth = Math.max(tiny ? 1.85 : 0.6, width)
    ctx.stroke()
  }
  const frame: PreviewFrame = {
    ctx, w, h, cx: w / 2, cy: h / 2, t: 0, tiny, dark, ...palette,
    line(x1, y1, x2, y2, color, width) {
      ctx.beginPath()
      ctx.moveTo(x1, y1)
      ctx.lineTo(x2, y2)
      stroke(color, width)
    },
    dot(x, y, radius, color) {
      ctx.beginPath()
      ctx.arc(x, y, radius, 0, Math.PI * 2)
      ctx.fillStyle = color
      ctx.fill()
    },
    ring(x, y, radius, color, width) {
      ctx.beginPath()
      ctx.arc(x, y, radius, 0, Math.PI * 2)
      stroke(color, width)
    },
    curve(samples, point, color, width) {
      ctx.beginPath()
      for (let i = 0; i <= samples; i++) {
        const [x, y] = point(i / samples)
        if (i === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      }
      stroke(color, width)
    },
  }
  return (time: number) => {
    frame.t = time
    ctx.save()
    try {
      ctx.setTransform(ctx.canvas.width / w, 0, 0, scale, 0, 0)
      ctx.lineJoin = 'round'
      ctx.lineCap = 'round'
      ctx.fillStyle = palette.bg
      ctx.fillRect(0, 0, w, h)
      preview(frame)
    } finally {
      ctx.restore()
    }
  }
}
