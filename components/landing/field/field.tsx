'use client'

import { useEffect, useRef, type ReactNode } from 'react'
import { hasMouse, loopWhileVisible, onThemeChange, readColour, savesData, whenPresent } from '@/components/ink/motion'
import type { Work, Works } from '@/lib/ink/field'
import type { LivePlant } from './live'
import { cx } from '../landing-cx'

const KIND = { posts: 'Article', labs: 'Lab experiment', drawings: 'Drawing' }

/**
 * The living drawing on the landing page. The finished field is already on the page as a
 * picture (children); on a computer with a mouse a WebGL2 copy of the same field takes over
 * at the reader's first move and the wind rises from nothing. Without it nothing is missing.
 */
export function Field({ newest, children }: { newest: Work; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const link = useRef<HTMLAnchorElement>(null)
  const tag = useRef<HTMLParagraphElement>(null)

  useEffect(() => {
    if (!hasMouse() || savesData()) return
    let stop = () => {}
    let gone = false
    const cancel = whenPresent(() => {
      raiseWind({ field: root.current!, canvas: canvas.current!, link: link.current!, tag: tag.current! }, () => gone)
        .then((clean) => { if (gone) clean(); else stop = clean })
        // No WebGL2, no network: the still drawing stays.
        .catch(() => undefined)
    })
    return () => {
      gone = true
      cancel()
      stop()
    }
  }, [])

  return <div ref={root} className={cx('field')}>
    {children}
    <canvas ref={canvas} aria-hidden="true" />
    <a ref={link} className={cx('field-link')} href={newest.h} aria-label="Browse the field. Left and right arrows move between pages, Enter opens one." />
    <p ref={tag} className={cx('field-tag')} aria-live="polite" hidden><span /><b className={cx('t-label')} /></p>
  </div>
}

type Parts = { field: HTMLDivElement; canvas: HTMLCanvasElement; link: HTMLAnchorElement; tag: HTMLParagraphElement }

async function raiseWind({ field, canvas, link, tag }: Parts, gone: () => boolean): Promise<() => void> {
  const [{ createField }, works] = await Promise.all([
    import('./live'),
    fetch('/ink/field.json').then((response) => response.json() as Promise<Works>),
  ])
  const nothing = () => {}
  if (gone()) return nothing
  const live = createField(canvas, works, () => ({ bg: readColour(field, '--bg'), ink: readColour(field, '--ink'), red: readColour(field, '--red') }))
  if (!live) return nothing

  const state = live.state
  const still = window.matchMedia('(prefers-reduced-motion: reduce)')
  const newest = live.plants.find((plant) => plant.newest)!
  const abort = new AbortController()
  const { signal } = abort
  let target: LivePlant | null = null
  let handX = 0
  let inside = false
  let last = 0
  let slow = false

  live.resize()
  live.draw()
  field.dataset.live = ''
  const resize = new ResizeObserver(() => { live.resize(); live.draw(); place() })
  resize.observe(canvas)
  const offTheme = onThemeChange(() => { live.retint(); live.draw() })

  const ease = (from: number, to: number, dt: number, tau: number) => from + (to - from) * (1 - Math.exp(-dt / tau))
  const offLoop = loopWhileVisible(field, (now) => {
    const dt = Math.min(0.05, (now - last) / 1000 || 0)
    last = now
    state.t += dt
    state.wind = Math.min(1, state.wind + dt / 7) // the wind takes 7 s to rise
    state.px = ease(state.px, handX, dt, 0.16)
    state.push = ease(state.push, inside ? 1 : 0, dt, inside ? 0.35 : 0.9)
    state.selAmt = ease(state.selAmt, target ? 1 : 0, dt, 0.22)
    state.sel2Amt = ease(state.sel2Amt, 0, dt, 0.35)
    live.draw()
  }, () => { slow = true })
  /** With reduced motion, or a computer too slow for the wind, there is no loop: a pick redraws one still frame. */
  const redrawStill = () => {
    if (!still.matches && !slow) return
    Object.assign(state, { push: 0, selAmt: target ? 1 : 0, sel2Amt: 0 })
    live.draw()
  }

  function choose(plant: LivePlant | null) {
    if (plant === target) return
    if (target) {
      state.sel2 = target.id
      state.sel2Amt = state.selAmt
    }
    target = plant
    if (plant) {
      state.sel = plant.id
      state.selAmt = plant.id === state.sel2 ? state.sel2Amt : 0
    }
    field.toggleAttribute('data-picking', !!plant && plant !== newest)
    const { it } = plant ?? newest
    link.href = it.h
    if (!plant || plant === newest) {
      tag.hidden = true
      redrawStill()
      return
    }
    tag.hidden = false
    tag.firstElementChild!.textContent = it.t
    tag.lastElementChild!.textContent = KIND[live!.rows[plant.row].key] + (it.m ? `, ${it.m} min` : '')
    place()
    redrawStill()
  }

  /** The label stands above the canopy; a hairline runs down to the ear, which stands upright while it is held. */
  function place() {
    if (!target || tag.hidden) return
    const plant = target
    const { from, span } = live!.view()
    if (plant.x < from) return choose(null) // the window has been narrowed past it
    const k = field.clientWidth / span
    const x = (plant.x - from) * k
    const left = Math.max(20, Math.min(field.clientWidth - tag.offsetWidth - 20, x - tag.offsetWidth / 2))
    const ear = (plant.y - plant.h - [118, 96, 80][plant.row] * plant.s) * k
    const top = 26 * k - tag.offsetHeight
    tag.style.transform = `translate(${left}px, ${top}px)`
    tag.style.setProperty('--pin', `${x - left}px`)
    tag.style.setProperty('--drop', `${Math.max(0, ear - top - tag.offsetHeight)}px`)
  }

  link.addEventListener('pointermove', (event) => {
    if (event.pointerType === 'touch') return
    const box = field.getBoundingClientRect()
    const { from, span } = live.view()
    const k = span / box.width
    const x = from + (event.clientX - box.left) * k
    if (!inside) state.px = x
    handX = x
    inside = true
    choose(live.pick(x, (event.clientY - box.top) * k) || target)
  }, { signal })
  link.addEventListener('pointerleave', () => { inside = false; choose(null) }, { signal })
  link.addEventListener('focus', () => { if (link.matches(':focus-visible')) choose(newest) }, { signal })
  link.addEventListener('blur', () => { if (!inside) choose(null) }, { signal })
  link.addEventListener('keydown', (event) => {
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key]
    if (!step) return
    event.preventDefault()
    const from = target ?? newest
    const seen = (row: { plants: LivePlant[] }) => row.plants.filter((plant) => plant.x >= live.view().from)
    if (step[0]) {
      const row = seen(live.rows[from.row])
      choose(row[Math.max(0, Math.min(row.length - 1, row.indexOf(from) + step[0]))])
    } else {
      const row = live.rows[from.row + step[1]]
      if (row) choose(seen(row).reduce((a, b) => (Math.abs(b.x - from.x) < Math.abs(a.x - from.x) ? b : a)))
    }
  }, { signal })
  // If the browser takes the graphics context back, the picture underneath returns.
  canvas.addEventListener('webglcontextlost', () => { delete field.dataset.live }, { signal })

  return () => {
    abort.abort()
    offLoop()
    offTheme()
    resize.disconnect()
    delete field.dataset.live
    live.destroy()
  }
}
