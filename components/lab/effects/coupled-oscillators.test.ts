import { expect, it } from 'vitest'
import { coupledOscillators, defaults } from './coupled-oscillators'

it.each([[52, 52], [136, 102], [352, 264]])('keeps the preview centred and separated at %d × %d', (w, h) => {
  const rects: { left: number; right: number; top: number; bottom: number }[] = []
  const ctx = {
    fillRect(x: number, y: number, width: number, height: number) {
      rects.push({ left: x, right: x + width, top: y, bottom: y + height })
    },
    save() {}, restore() {}, beginPath() {}, moveTo() {}, lineTo() {}, stroke() {}, strokeRect() {}, fillText() {},
  } as unknown as CanvasRenderingContext2D
  const renderer = coupledOscillators.createRenderer(ctx, { w, h, dpr: 1 })
  const params = { ...defaults, initMode: 'nm2' }
  // Opposing displacements test both the inner and outer limits over a full cycle.
  for (let frame = 0; frame < 80; frame++) {
    rects.length = 0
    renderer.step(frame * 33, params)
    const [, wallL, wallR, left, right] = rects
    expect(wallL.left + wallR.right).toBeCloseTo(w)
    expect(left.left + right.right).toBeCloseTo(w)
    expect(wallL.left).toBeGreaterThan(0)
    expect(wallL.right).toBeLessThan(left.left)
    expect(left.right).toBeLessThan(right.left)
    expect(right.right).toBeLessThan(wallR.left)
    for (const rect of [wallL, left, right, wallR]) {
      expect(rect.top + rect.bottom).toBeCloseTo(h)
      expect(rect.top).toBeGreaterThan(0)
      expect(rect.bottom).toBeLessThan(h)
    }
  }
})
