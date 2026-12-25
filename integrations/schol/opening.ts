import { preload } from 'react-dom'

/**
 * What the viewer fetches first, known before its script arrives. Every view
 * draws on the skeleton, and every model needs the decoder. The rest depends
 * on the link. Checked against real requests in e2e/schol-opening.spec.ts.
 */
export const OPENING_FILES = ['/schol/draco/draco_wasm_wrapper.js', '/schol/draco/draco_decoder.wasm', '/schol/models/skeletal.glb']

export function filesForLink(search: string): string[] {
  const query = new URLSearchParams(search)
  const files: string[] = []
  if (query.get('mode') === 'head') files.push('rig/bone-distance-fields.bin', 'skin.glb', 'eyes.glb', 'rig/face-binding.bin')
  else if (query.has('movement')) files.push('rig/bone-distance-fields.bin')
  else if (query.has('condition')) files.push('condition-muscles.glb')
  if (query.get('view') === 'heart') files.push('muscular.glb', 'cardiovascular.glb')
  return files.map(file => `/schol/models/${file}`)
}

/** Runs in the page's head, so a shared link never flashes the skeleton that
 *  stands in for the plain opening view. */
export const openingScript = "if(location.search)document.documentElement.setAttribute('data-schol-link','')"

const arrived = (script: HTMLScriptElement) => performance.getEntriesByName(script.src).length > 0

/**
 * Start the model the moment the viewer's scripts have arrived, while the
 * browser is still running them. Any sooner and it would take its bandwidth from the
 * scripts, and the controls would come later. The viewer then finds its files
 * already on their way. Returns a cancel function.
 */
export function fetchAfterScripts(files: string[]): () => void {
  if (typeof PerformanceObserver === 'undefined') return () => {}
  let waited = false
  const look = () => {
    if ('__scholScene' in window) return observer.disconnect()
    const waiting = [...document.querySelectorAll<HTMLScriptElement>('script[src]:not([nomodule])')].some(script => !arrived(script))
    waited ||= waiting
    if (waiting || !waited) return
    observer.disconnect()
    for (const file of files) preload(file, { as: 'fetch', crossOrigin: 'anonymous' })
  }
  const observer = new PerformanceObserver(look)
  observer.observe({ type: 'resource' })
  const first = setTimeout(look, 0)
  return () => {
    clearTimeout(first)
    observer.disconnect()
  }
}

const WORDS = ['view', 'movement', 'expression', 'condition', 'alignment'] as const

/** A short name for a saved view, from its link. */
export function nameLink(search: string): string {
  const query = new URLSearchParams(search)
  const words = WORDS
    .map(name => query.get(name))
    .filter((value): value is string => Boolean(value) && /^[a-z][a-z-]{2,30}$/.test(value!) && value !== 'neutral')
    .map(value => value.replaceAll('-', ' '))
  return [...new Set(words)].join(', ') || (query.get('mode') === 'head' ? 'the head' : 'your last view')
}
