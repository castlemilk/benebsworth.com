'use client'

import { useEffect, useRef, type ReactNode } from 'react'
import { hasMouse, isWide, loopWhileVisible, mayAnimate, onThemeChange, whenPresent } from '@/components/ink/motion'
import { DESK, GOLDEN, LINES, PHONE, seedPaths, seedReading } from '@/lib/ink/seed-head'
import type { SeedHead } from './seed-gl'
import { cx } from './library-cx'

const MIN = 137.2
const MAX = 137.8
const MARKS = [
  { side: 'end', angle: (LINES[0][0] / LINES[0][1]) * 360, name: `${LINES[0][1]} lines` },
  { side: 'start', angle: GOLDEN, name: 'golden' },
  { side: 'mid', angle: (LINES[1][0] / LINES[1][1]) * 360, name: `${LINES[1][1]} lines` },
]

/** Rest on the golden angle, drift a seventh of a degree to 34 straight lines, rest there, wind back. */
const REST = 8_000
const DRIFT = 44_000
const HOLD = 7_000
const AWAY = MARKS[2].angle
const smooth = (u: number) => (1 - Math.cos(Math.PI * u)) / 2
function drifted(ms: number) {
  const c = ms % (REST + DRIFT + HOLD + DRIFT)
  const u = c < REST ? 0 : c < REST + DRIFT ? smooth((c - REST) / DRIFT) : c < REST + DRIFT + HOLD ? 1 : 1 - smooth((c - REST - DRIFT - HOLD) / DRIFT)
  return GOLDEN + (AWAY - GOLDEN) * u
}

/**
 * The opening of the vector library: one drawing made by one rule, with the rule beside it.
 * The finished drawing is a picture (children). A computer with a mouse gets a living copy that
 * drifts so slowly you notice it only by looking twice; a phone redraws its still when the slider moves.
 */
export function SeedOpening({ title, children }: { title: ReactNode; children: ReactNode }) {
  const root = useRef<HTMLElement>(null)

  useEffect(() => {
    const el = root.current!
    const find = <T extends Element>(selector: string) => el.querySelector<T>(selector)!
    const figure = find<HTMLElement>('figure')
    const canvas = find<HTMLCanvasElement>('canvas')
    const slider = find<HTMLInputElement>('input')
    const number = find('[data-angle]')
    const reading = find('[data-reading]')
    const again = find<HTMLButtonElement>('[data-again]')
    const abort = new AbortController()
    const { signal } = abort
    const clean: (() => void)[] = []
    const wide = isWide()
    let spec = wide ? DESK : PHONE
    let head: SeedHead | null = null
    let angle = GOLDEN
    let held = false
    let shown = 0 // milliseconds of drift seen, so that it never jumps after a pause
    let started = 0
    let queued = 0
    let gliding = 0

    const print = () => {
      number.textContent = `${angle.toFixed(3)}°`
      slider.value = String(angle)
      slider.setAttribute('aria-valuetext', `${angle.toFixed(3)} degrees`)
      reading.textContent = seedReading(angle, spec.N)
    }
    const redraw = () => {
      queued = 0
      const paths = seedPaths(angle, 180, spec)
      for (const part of ['ink', 'red', 'vein'] as const) find(`[data-part="${part}"]`).setAttribute('d', paths[part])
      figure.dataset.drawn = ''
    }
    const set = (next: number) => {
      angle = next
      if (head) head.draw(angle)
      else queued ||= requestAnimationFrame(redraw)
      print()
    }
    const take = () => {
      held = true
      if (head && mayAnimate()) again.hidden = false
    }
    const glide = (to: number, done?: () => void) => {
      cancelAnimationFrame(gliding)
      const from = angle
      const start = performance.now()
      const length = mayAnimate() ? 2400 : 0
      const step = (now: number) => {
        const u = length ? Math.min(1, (now - start) / length) : 1
        set(from + (to - from) * (1 - (1 - u) ** 3))
        if (u < 1) gliding = requestAnimationFrame(step)
        else done?.()
      }
      gliding = requestAnimationFrame(step)
    }

    slider.addEventListener('input', () => { cancelAnimationFrame(gliding); take(); set(Number(slider.value)) }, { signal })
    for (const mark of el.querySelectorAll<HTMLButtonElement>('[data-to]')) {
      mark.addEventListener('click', () => { take(); glide(Number(mark.dataset.to)) }, { signal })
    }
    again.addEventListener('click', () => {
      again.hidden = true
      slider.focus({ preventScroll: true })
      glide(GOLDEN, () => { held = false; started = shown })
    }, { signal })

    if (wide && hasMouse()) clean.push(whenPresent(() => {
      void import('./seed-gl').then(({ createSeedHead }) => {
        if (signal.aborted) return
        canvas.hidden = false
        const live = createSeedHead(canvas, () => {
          delete figure.dataset.live
          canvas.hidden = true
          head = null
          spec = DESK
        })
        if (!live) { canvas.hidden = true; return }
        const fit = () => { live.fit((figure.clientWidth * 460) / 960); live.draw(angle) }
        fit()
        head = live
        figure.dataset.live = ''
        const resize = new ResizeObserver(fit)
        resize.observe(figure)
        clean.push(() => resize.disconnect(), onThemeChange(fit))
        if (!mayAnimate()) return
        let last = 0
        clean.push(loopWhileVisible(figure, (now) => {
          if (last && now - last < 200) shown += now - last
          last = now
          if (held || !head) return
          const next = drifted(shown - started)
          if (next === angle) return
          angle = next
          head.draw(angle)
          if (Math.abs(Number(slider.value) - angle) >= 0.001 || next === GOLDEN || next === AWAY) print()
        }))
      }).catch(() => undefined) // the still drawing stays
    }))
    return () => {
      abort.abort()
      cancelAnimationFrame(queued)
      cancelAnimationFrame(gliding)
      clean.forEach((run) => run())
    }
  }, [])

  return <header ref={root} className={cx('wrap grid rule')}>
    {title}
    <figure className={cx('seedhead')} aria-label="A seed head drawn by one rule">
      {children}
      <canvas aria-hidden="true" hidden />
      <p className={cx('note')} aria-hidden="true">every 34th seed</p>
      <svg className={cx('pen')} viewBox="0 0 100 60" aria-hidden="true"><path d="M96 5C74 3 41 12 9 49M9 49C10.5 43 11 38 11.5 33M9 49C14.5 46.5 20 45.5 25 45.2" /></svg>
    </figure>
    <div className={cx('law')}>
      <p className={cx('eq law-eq')} aria-label="r = c times the square root of n, theta = n times the angle">
        <i>r</i> = <i>c</i>√<span className="rad"><i>n</i></span>, <i>θ</i> = <i>n</i> × <b data-angle>{GOLDEN.toFixed(3)}°</b>
      </p>
      <div className={cx('law-range')}>
        <input className={cx('range')} type="range" min={MIN} max={MAX} step={0.001} defaultValue={GOLDEN.toFixed(3)} aria-label="Angle from one seed to the next, in degrees" />
        <ul>
          {MARKS.map(({ side, angle, name }) => <li key={name} data-side={side} style={{ left: `${(((angle - MIN) / (MAX - MIN)) * 100).toFixed(2)}%` }}>
            <button type="button" data-to={angle}>{name}</button>
          </li>)}
        </ul>
      </div>
      <p className={cx('t-label law-say')}>
        <span data-reading><span className={cx('n-desk')}>{DESK.N}</span><span className={cx('n-phone')}>{PHONE.N}</span> seeds. At the golden angle no two line up.</span>{' '}
        <button type="button" data-again hidden>Let it drift</button>
      </p>
    </div>
  </header>
}
