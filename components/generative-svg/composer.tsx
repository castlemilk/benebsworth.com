'use client'
import { useMemo, type Dispatch, type SetStateAction } from 'react'
import { STUDIES, STUDY_REGISTRY } from '@/lib/generative-svg/model'
import { composeSvg, effects, frames, presets, type Composition } from '@/lib/generative-svg/composition'
import type { Appearance } from '@/lib/generative-svg/render'
import { useVectorCopy } from '@/components/vectors/use-vector-copy'
import styles from './atlas.module.css'

export function Composer({
  recipe: c,
  setRecipe,
  appearance,
}: {
  recipe: Composition
  setRecipe: Dispatch<SetStateAction<Composition>>
  appearance: Partial<Appearance>
}) {
  const svg = useMemo(() => composeSvg(c, appearance), [c, appearance])
  const url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
  const update = (change: Partial<Composition>) => setRecipe((prev) => ({ ...prev, ...change }))
  const options = STUDIES.map((s) => (
    <option key={s.id} value={s.id}>
      {s.title}
    </option>
  ))
  function parameters(layer: 'base' | 'overlay') {
    const key = layer === 'base' ? 'baseValues' : 'overlayValues'
    const study = STUDY_REGISTRY.get(c[layer])
    return study?.parameters.map((p) => (
      <label key={p.key} className={styles.slider}>
        {p.label}
        <input
          type="range"
          aria-label={layer + ' ' + p.label}
          min={p.min}
          max={p.max}
          step={p.step}
          value={c[key]?.[p.key] ?? p.initial}
          onChange={(e) => update({ [key]: { ...c[key], [p.key]: +e.target.value } })}
        />
        <output>{c[key]?.[p.key] ?? p.initial}</output>
      </label>
    ))
  }
  const slider = (
    key: 'rotation' | 'scale' | 'opacity' | 'count',
    label: string,
    min: number,
    max: number,
    unit = '',
  ) => (
    <label className={styles.slider}>
      {label}
      <input
        type="range"
        aria-label={label}
        min={min}
        max={max}
        value={c[key]}
        onChange={(e) => update({ [key]: +e.target.value })}
      />
      <output>
        {c[key]}
        {unit}
      </output>
    </label>
  )
  return (
    <>
      <div className={styles.controls}>
        <span>Start with a preset</span>
        {Object.entries(presets).map(([name, value]) => (
          <button key={name} type="button" aria-pressed={c === value} onClick={() => setRecipe(value)}>
            {name}
          </button>
        ))}
      </div>
      <div className={styles.composer}>
        <div className={styles.proof}>
          <img
            src={url}
            width={320}
            height={240}
            alt={`${c.base} · ${c.effect}${c.overlay ? ' with ' + c.overlay : ''}`}
          />
          <div className={styles.controls}>
            <a href={url} download={c.base + '-' + c.effect.toLowerCase() + '.svg'}>
              Download composition ↓
            </a>
            <Copy key={JSON.stringify([c, appearance])} svg={svg} />
          </div>
        </div>
        <div className={styles.settings}>
          <label>
            Base drawing
            <select value={c.base} onChange={(e) => update({ base: e.target.value, baseValues: undefined })}>
              {options}
            </select>
          </label>
          {parameters('base')}
          <div className={styles.pair}>
            <label>
              Repeat
              <select
                value={c.effect}
                onChange={(e) =>
                  update({
                    effect: e.target.value as Composition['effect'],
                    count: Math.min(c.count, e.target.value === 'Tiles' ? 6 : 12),
                  })
                }
              >
                {effects.map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
            </label>
            <label>
              Frame
              <select value={c.frame} onChange={(e) => update({ frame: e.target.value as Composition['frame'] })}>
                {frames.map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
            </label>
          </div>
          {c.effect !== 'Single' &&
            c.effect !== 'Mirror' &&
            slider('count', c.effect === 'Tiles' ? 'Grid size' : 'Copies', 2, c.effect === 'Tiles' ? 6 : 12)}
          {slider('rotation', 'Rotation', -180, 180, '°')}
          <label>
            Overlay
            <select
              value={c.overlay}
              onChange={(e) => update({ overlay: e.target.value, overlayValues: undefined })}
            >
              <option value="">None</option>
              {options}
            </select>
          </label>
          {c.overlay && (
            <>
              {parameters('overlay')}
              {slider('scale', 'Scale', 10, 140, '%')}
              {slider('opacity', 'Opacity', 0, 100, '%')}
            </>
          )}
        </div>
      </div>
      <p>
        Tune each layer independently. The frame clips both layers. The SVG keeps the layers separate and includes
        the recipe.
      </p>
    </>
  )
}
function Copy({ svg }: { svg: string }) {
  const { copy, feedback } = useVectorCopy()
  return (
    <button type="button" disabled={feedback.status === 'copying'} onClick={() => void copy('SVG', () => svg)}>
      {feedback.status === 'copied' ? 'Copied' : feedback.status === 'error' ? 'Retry copy' : 'Copy composition'}
    </button>
  )
}
