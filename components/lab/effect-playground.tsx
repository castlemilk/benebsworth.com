'use client'
import { use, type ReactNode } from 'react'
import { EFFECT_LOADERS, getEffect } from '@/lib/lab/registry'
import type { EffectModule } from '@/lib/lab/types'
import { EffectCanvas } from './effect-canvas'
import { Controls } from './controls'
import { Otherwise } from './otherwise'
import { useUrlParams } from './use-url-params'

type Variant = 'panel' | 'editorial'

const modules = new Map<string, Promise<EffectModule>>()
function moduleOf(slug: string) {
  let effect = modules.get(slug)
  if (!effect) modules.set(slug, effect = EFFECT_LOADERS[slug]())
  return effect
}

/** The simulation and its controls. The build waits for the module, so both are in the page from the start, with no
 *  Suspense boundary here: React would send that part late and leave a gap to be filled. */
export function EffectPlayground(props: { slug: string; variant?: Variant; header?: ReactNode }) {
  return <Otherwise instead={<>{props.header}<p className="my-10 text-muted" role="status">The simulation could not be loaded. Reload the page to try again.</p></>}>
    <Playground key={props.slug} {...props} />
  </Otherwise>
}

function Playground({ slug, variant = 'panel', header }: { slug: string; variant?: Variant; header?: ReactNode }) {
  const effect = use(moduleOf(slug))
  const { title, category } = getEffect(slug)!
  const { params, setParam, reset, permalink } = useUrlParams(effect.defaults, effect.controls)
  return (
    <div className={variant === 'editorial' ? "lab-instrument" : "grid gap-6 lg:grid-cols-[1fr_320px]"}>
      <div className={variant === 'editorial' ? 'lab-instrument-stage' : ''}>
        {header}
        <EffectCanvas effect={effect} params={params} quality="full"
          ariaLabel={`${title} animation`}
          className="aspect-[16/10] w-full min-w-0 overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-stage)]" />
        {variant === 'editorial' && slug === 'wave-superposition' && <div className="lab-instrument-legend" aria-label="Wave legend">
          <span><i style={{background:String(params.color)}} />Result (sum)</span>
          {Boolean(params.showComponents) && <><span><i style={{background:'#00c8b4'}} />Wave 1 · {Number(params.freq1)} Hz</span><span><i style={{background:'#e68c3c'}} />Wave 2 · {Number(params.freq2)} Hz</span></>}
        </div>}
      </div>
      <Controls category={category} title={title} variant={variant} specs={effect.controls} params={params} onChange={setParam} onReset={reset}
        onCopy={() => navigator.clipboard?.writeText(permalink()).catch(() => {})} />
    </div>
  )
}
