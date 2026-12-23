'use client'
import { useMemo, type Dispatch, type SetStateAction } from 'react'
import { STUDIES, STUDY_REGISTRY } from '@/lib/generative-svg/model'
import { composeSvg, effects, frames, presets, type Composition } from '@/lib/generative-svg/composition'
import type { Appearance } from '@/lib/generative-svg/render'
import { useVectorCopy } from '@/components/vectors/use-vector-copy'
import { GammaButton } from '@/components/gamma/GammaButton'
import { GammaSelect } from '@/components/gamma/GammaSelect'
import { RangeSlider } from '@/components/gamma/RangeSlider'
import styles from './atlas.module.css'

const STUDY_OPTIONS = STUDIES.map((s) => ({ value: s.id, label: s.title }))
const OVERLAY_OPTIONS = [{ value: '', label: 'None' }, ...STUDY_OPTIONS]
const EFFECT_OPTIONS = effects.map((k) => ({ value: k, label: k }))
const FRAME_OPTIONS = frames.map((k) => ({ value: k, label: k }))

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

  function parameters(layer: 'base' | 'overlay') {
    const key = layer === 'base' ? 'baseValues' : 'overlayValues'
    const study = STUDY_REGISTRY.get(c[layer])
    return study?.parameters.map((p) => (
      <RangeSlider
        key={`${layer}-${p.key}`}
        size="sm"
        label={p.label}
        aria-label={layer + ' ' + p.label}
        min={p.min}
        max={p.max}
        step={p.step}
        value={c[key]?.[p.key] ?? p.initial}
        onChange={(next) => update({ [key]: { ...c[key], [p.key]: next } })}
      />
    ))
  }

  const slider = (
    key: 'rotation' | 'scale' | 'opacity' | 'count',
    label: string,
    min: number,
    max: number,
    unit = '',
  ) => (
    <RangeSlider
      size="sm"
      label={label}
      aria-label={label}
      min={min}
      max={max}
      step={1}
      value={c[key]}
      formatValue={(v) => `${v}${unit}`}
      onChange={(next) => update({ [key]: next })}
    />
  )

  return (
    <>
      <div className={styles.presetBar}>
        <span className={styles.presetLabel}>Start with a preset</span>
        <div className={styles.presetRow}>
          {Object.entries(presets).map(([name, value]) => (
            <GammaButton
              key={name}
              type="button"
              variant="secondary"
              size="sm"
              aria-pressed={c === value}
              onClick={() => setRecipe(value)}
            >
              {name}
            </GammaButton>
          ))}
        </div>
      </div>
      <div className={styles.composer}>
        <div className={styles.proof}>
          <div className={styles.proofFrame}>
            <img
              src={url}
              width={320}
              height={240}
              alt={`${c.base} · ${c.effect}${c.overlay ? ' with ' + c.overlay : ''}`}
            />
          </div>
          <div className={styles.exportRow}>
            <a
              className="gamma-button gamma-button-primary gamma-button-md"
              href={url}
              download={c.base + '-' + c.effect.toLowerCase() + '.svg'}
            >
              Download composition ↓
            </a>
            <Copy key={JSON.stringify([c, appearance])} svg={svg} />
          </div>
        </div>
        <div className={styles.settings}>
          <GammaSelect
            label="Base drawing"
            size="sm"
            value={c.base}
            options={STUDY_OPTIONS}
            onChange={(e) => update({ base: e.target.value, baseValues: undefined })}
          />
          {parameters('base')}
          <div className={styles.pair}>
            <GammaSelect
              label="Repeat"
              size="sm"
              value={c.effect}
              options={EFFECT_OPTIONS}
              onChange={(e) =>
                update({
                  effect: e.target.value as Composition['effect'],
                  count: Math.min(c.count, e.target.value === 'Tiles' ? 6 : 12),
                })
              }
            />
            <GammaSelect
              label="Frame"
              size="sm"
              value={c.frame}
              options={FRAME_OPTIONS}
              onChange={(e) => update({ frame: e.target.value as Composition['frame'] })}
            />
          </div>
          {c.effect !== 'Single' &&
            c.effect !== 'Mirror' &&
            slider('count', c.effect === 'Tiles' ? 'Grid size' : 'Copies', 2, c.effect === 'Tiles' ? 6 : 12)}
          {slider('rotation', 'Rotation', -180, 180, '°')}
          <div className={styles.settingsDivider} />
          <GammaSelect
            label="Overlay"
            size="sm"
            value={c.overlay}
            options={OVERLAY_OPTIONS}
            onChange={(e) => update({ overlay: e.target.value, overlayValues: undefined })}
          />
          {c.overlay && (
            <>
              {parameters('overlay')}
              {slider('scale', 'Scale', 10, 140, '%')}
              {slider('opacity', 'Opacity', 0, 100, '%')}
            </>
          )}
        </div>
      </div>
      <p className={styles.caption}>
        Tune each layer independently. The frame clips both layers. The SVG keeps the layers separate and includes
        the recipe.
      </p>
    </>
  )
}

function Copy({ svg }: { svg: string }) {
  const { copy, feedback } = useVectorCopy()
  return (
    <GammaButton
      type="button"
      variant="secondary"
      size="md"
      disabled={feedback.status === 'copying'}
      onClick={() => void copy('SVG', () => svg)}
    >
      {feedback.status === 'copied' ? 'Copied' : feedback.status === 'error' ? 'Retry copy' : 'Copy composition'}
    </GammaButton>
  )
}
