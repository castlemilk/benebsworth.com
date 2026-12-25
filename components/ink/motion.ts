/** When a drawing may move, and a frame loop that costs nothing while nobody is looking. */
const media = (query: string) => (typeof window === 'undefined' ? null : window.matchMedia?.(query) ?? null)

export const prefersStill = () => media('(prefers-reduced-motion: reduce)')?.matches ?? true
/** The reader has asked the browser to spend less data. Films and living drawings are not worth it then. */
export const savesData = () => (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData ?? false
/** Is there room for two columns? This is about layout only: a narrow window on a computer still moves. */
export const isWide = () => media('(min-width: 900px)')?.matches ?? false
export const hasMouse = () => media('(hover: hover) and (pointer: fine)')?.matches ?? false
/**
 * Loops and films run only here, whatever the width of the window. Phones, touch screens and reduced motion
 * keep the still drawing. The style sheets ask the same question, so that one of the two is always showing.
 */
export const mayAnimate = () => hasMouse() && !prefersStill()

const BATCH = 16 // frames judged together
const WATCHED = 600 // about the first ten seconds
const TOO_SLOW = 30 // ms: a slow drawing looks broken, a still one looks finished

/**
 * Call `frame` on every animation frame while the element is on screen, the tab is visible and motion is
 * welcome. Early on it times itself: where the typical frame takes over 30 ms in two batches running (no
 * graphics card, battery saver) the loop ends for good and `onSlow` runs. One slow batch is forgiven,
 * since any computer stumbles while a page starts.
 */
export function loopWhileVisible(el: Element, frame: (now: number) => void, onSlow?: () => void) {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
  let raf = 0
  let onScreen = false
  let slow = false
  let last = 0
  let watched = 0
  let strikes = 0
  const gaps: number[] = []
  const tick = (now: number) => {
    raf = requestAnimationFrame(tick)
    if (last && watched < WATCHED && ++watched && gaps.push(now - last) === BATCH) {
      const typical = gaps.sort((a, b) => a - b)[BATCH / 2]
      gaps.length = 0
      strikes = typical > TOO_SLOW ? strikes + 1 : 0
      if (strikes === 2) {
        slow = true
        sync()
        onSlow?.()
        return
      }
    }
    last = now
    frame(now)
  }
  const sync = () => {
    const go = onScreen && !document.hidden && !reduced.matches && !slow
    if (go && !raf) {
      last = 0
      raf = requestAnimationFrame(tick)
    }
    if (!go && raf) {
      cancelAnimationFrame(raf)
      raf = 0
    }
  }
  const observer = new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting
    sync()
  }, { rootMargin: '40px' })
  observer.observe(el)
  document.addEventListener('visibilitychange', sync)
  reduced.addEventListener('change', sync)
  return () => {
    observer.disconnect()
    document.removeEventListener('visibilitychange', sync)
    reduced.removeEventListener('change', sync)
    cancelAnimationFrame(raf)
  }
}

/** Run once the browser has nothing better to do, so a drawing never delays the page. Returns a cancel function. */
export function whenIdle(run: () => void, timeout = 1200) {
  if ('requestIdleCallback' in window) {
    const id = window.requestIdleCallback(run, { timeout })
    return () => window.cancelIdleCallback(id)
  }
  const id = setTimeout(run, 200)
  return () => clearTimeout(id)
}

/**
 * Run once the reader does anything: moves the mouse, scrolls, presses a key. The big drawings take over
 * from their pictures then, so a page left alone, or opened in a background tab, does no work at all.
 */
export function whenPresent(run: () => void) {
  const abort = new AbortController()
  let cancel = () => {}
  const wake = () => {
    abort.abort()
    cancel = whenIdle(run)
  }
  for (const sign of ['pointermove', 'pointerdown', 'wheel', 'keydown', 'focusin']) {
    window.addEventListener(sign, wake, { signal: abort.signal, passive: true })
  }
  return () => {
    abort.abort()
    cancel()
  }
}

/** Tell a canvas when the theme changes: its colours are read from the page. */
export function onThemeChange(run: () => void) {
  const observer = new MutationObserver(run)
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
  return () => observer.disconnect()
}

/** A custom property such as `--ink` as three numbers from 0 to 1. */
export function readColour(el: Element, name: string): [number, number, number] {
  const hex = getComputedStyle(el).getPropertyValue(name).trim().match(/[0-9a-f]{2}/gi) ?? ['00', '00', '00']
  return [0, 1, 2].map((i) => parseInt(hex[i], 16) / 255) as [number, number, number]
}
