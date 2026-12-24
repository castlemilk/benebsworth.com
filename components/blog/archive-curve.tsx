'use client'

import { useEffect, useMemo, useRef } from 'react'
import { hasMouse, isWide, mayAnimate } from '@/components/ink/motion'
import { useFilterParams } from '@/components/site/use-filter-params'
import { CURVES, TALL, WIDE, archive, path, sample, type Curve, type Drawn } from '@/lib/ink/curves'
import type { TopicKey } from '@/lib/topic-catalog'
import { cx } from './archive-cx'

const TURN = 1800

/**
 * The rule under the title is a curve. With every topic on show it is the archive itself,
 * articles against time; choose a topic and it becomes a governing law of that subject. Both
 * are sampled at the same steps, so each point only moves up or down, once per choice.
 */
export function ArchiveCurve({ dates, topics, children }: { dates: string[]; topics: string[]; children: React.ReactNode }) {
  const requested = useFilterParams().get('topic')
  const topic = requested && topics.includes(requested) ? (requested as TopicKey) : null
  const whole = useMemo(() => archive(dates), [dates])
  const curve = (topic && CURVES[topic]) || whole
  const first = useMemo(() => sample(whole), [whole])

  const root = useRef<HTMLDivElement>(null)
  const shown = useRef<{ curve: Curve; drawn: Drawn }>({ curve: whole, drawn: first })
  const turn = useRef<(next: Curve) => void>(undefined)

  useEffect(() => {
    const view = new CurveView(root.current!, shown.current)
    turn.current = (next) => view.become(next)
    return () => view.destroy()
  }, [])
  useEffect(() => { turn.current?.(curve) }, [curve])

  return <div ref={root}>
    <div className={cx('curve')} data-part="box" data-dir={whole.dir}>
      <svg viewBox={`0 0 ${WIDE} ${TALL}`} preserveAspectRatio="none" aria-hidden="true">
        <path className={cx('axis')} data-part="axis" d={`M0 ${TALL}H${WIDE}`} />
        <path className={cx('drawn')} data-part="line" d={path(first.h)} />
      </svg>
      <span className={cx('dot')} data-part="dot" style={{ left: '100%', top: 0 }} aria-hidden="true" />
      <p className={cx('curve-note')} data-part="note" style={{ left: '100%', top: 0 }} aria-hidden="true">
        <svg className={cx('pen')} viewBox="0 0 54 34"><path d="M7 5C24 1 41 9 47 28M47 28C43.500 25 40.500 23.500 37 22.800M47 28C48.500 24 50.500 20.500 53 18.200" /></svg>
        <span className={cx('note')} data-part="words">{whole.note}</span>
      </p>
    </div>
    <div className={cx('curve-ends t-small')}><span data-part="from">{whole.ends[0]}</span><span data-part="to">{whole.ends[1]}</span></div>
    <div className={cx('grid curve-law')}>
      {children}
      <div className={cx('law')} data-part="law">
        <p className={cx('eq')} data-part="equation" dangerouslySetInnerHTML={{ __html: `<span>${whole.eq}</span>` }} />
        <p className={cx('t-label say')} data-part="say">{whole.say}</p>
        <p className={cx('t-label law-read')} data-part="read" aria-hidden="true" />
      </div>
    </div>
  </div>
}

/** The drawing itself. It writes to the page directly so a turn costs one path per frame and no render. */
class CurveView {
  private run = 0
  private timer?: ReturnType<typeof setTimeout>
  private abort = new AbortController()
  private part: (name: string) => HTMLElement

  constructor(root: HTMLElement, private now: { curve: Curve; drawn: Drawn }) {
    this.part = (name) => root.querySelector<HTMLElement>(`[data-part='${name}']`)!
    const { signal } = this.abort
    window.addEventListener('resize', () => this.label(this.now.curve, this.now.drawn), { passive: true, signal })
    void document.fonts?.ready.then(() => { if (!signal.aborted) this.label(this.now.curve, this.now.drawn) })
    if (!hasMouse() || !isWide()) return
    // Pointing at the line reads it: the dot goes to the pointer and the exact value is printed.
    const box = this.part('box')
    box.addEventListener('pointermove', (event) => {
      if (box.dataset.quiet !== undefined) return
      const { curve, drawn } = this.now
      const frame = box.getBoundingClientRect()
      const u = Math.min(1, Math.max(0, (event.clientX - frame.left) / frame.width))
      const x = curve.x[0] + u * (curve.x[1] - curve.x[0])
      box.dataset.reading = ''
      this.put('dot', u, drawn.h[Math.round(u * WIDE)])
      this.part('read').textContent = curve.read(x, curve.f(x))
    }, { signal })
    box.addEventListener('pointerleave', () => {
      delete box.dataset.reading
      this.part('read').textContent = ''
      this.put('dot', this.now.drawn.u, this.now.drawn.top)
    }, { signal })
  }

  destroy() {
    this.run++
    clearTimeout(this.timer)
    this.abort.abort()
  }

  become(curve: Curve) {
    if (curve === this.now.curve) return
    const from = this.now.drawn
    const to = sample(curve)
    const run = ++this.run
    clearTimeout(this.timer)
    const box = this.part('box')
    const law = this.part('law')
    if (!mayAnimate()) {
      this.now = { curve, drawn: to }
      this.paint(to)
      this.label(curve, to)
      return
    }
    box.dataset.quiet = ''
    law.style.opacity = '0'
    this.timer = setTimeout(() => {
      this.label(curve, to)
      law.style.opacity = '1'
    }, 300)
    const start = performance.now()
    const mix: Drawn = { h: new Float32Array(WIDE + 1), zero: 0, u: 0, top: 0 }
    const step = (time: number) => {
      if (run !== this.run) return
      const t = Math.min(1, (time - start) / TURN)
      const eased = t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2
      const between = (a: number, b: number) => a + (b - a) * eased
      for (let i = 0; i <= WIDE; i++) mix.h[i] = between(from.h[i], to.h[i])
      mix.zero = between(from.zero, to.zero)
      mix.u = between(from.u, to.u)
      mix.top = mix.h[Math.round(mix.u * WIDE)] // the dot rides the line
      // A second choice made halfway starts from here.
      this.now = { curve, drawn: t < 1 ? mix : to }
      this.paint(this.now.drawn)
      if (t < 1) requestAnimationFrame(step)
      else delete box.dataset.quiet
    }
    requestAnimationFrame(step)
  }

  private put(name: string, u: number, y: number) {
    const { style } = this.part(name)
    style.left = `${(u * 100).toFixed(2)}%`
    style.top = `${((y / TALL) * 100).toFixed(2)}%`
  }

  private paint({ h, zero, u, top }: Drawn) {
    this.part('line').setAttribute('d', path(h))
    this.part('axis').setAttribute('d', `M0 ${zero.toFixed(1)}H${WIDE}`)
    this.put('dot', u, top)
  }

  private label(curve: Curve, { u, top }: Drawn) {
    const equation = this.part('equation')
    equation.innerHTML = `<span>${curve.eq}</span>`
    equation.toggleAttribute('data-code', !!curve.code)
    this.part('say').textContent = curve.say
    this.part('read').textContent = ''
    this.part('from').textContent = curve.ends[0]
    this.part('to').textContent = curve.ends[1]
    this.part('words').textContent = curve.note
    this.put('note', u, top)
    // Keep the note on the page: its own side, then the other one, then two lines on the roomier side.
    const box = this.part('box')
    const words = this.part('words')
    const margin = box.getBoundingClientRect().left - 8
    const x = u * box.clientWidth
    words.style.whiteSpace = ''
    words.style.width = ''
    const room = { l: x - 62 + margin, r: box.clientWidth - x - 62 + margin }
    let side = curve.dir[1] as 'l' | 'r'
    const other = side === 'l' ? 'r' : 'l'
    if (words.offsetWidth > room[side]) {
      if (words.offsetWidth <= room[other]) side = other
      else {
        if (room[side] < 110) side = other
        words.style.whiteSpace = 'normal'
        words.style.width = `${room[side]}px`
      }
    }
    box.dataset.dir = curve.dir[0] + side
  }
}
