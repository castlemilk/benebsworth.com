'use client'

import { memo, type Dispatch, type SetStateAction } from 'react'
import {
  APPEARANCE_PRESETS,
  DEFAULT_APPEARANCE,
  activePreset,
  inksFor,
  lowContrastInks,
  presetAppearance,
  type Appearance,
} from '@/lib/generative-svg/render'
import { GammaButton } from '@/components/gamma/GammaButton'
import { GammaSelect } from '@/components/gamma/GammaSelect'
import { RangeSlider } from '@/components/gamma/RangeSlider'
import styles from './gallery.module.css'

const PRESET_OPTIONS = [
  ...APPEARANCE_PRESETS.map((p) => ({ value: p.id, label: p.label })),
  { value: 'custom', label: 'Custom', disabled: true },
]

const INK_OPTIONS = [
  { value: 'folio', label: 'Graphite + red' },
  { value: 'monochrome', label: 'Monochrome' },
  { value: 'custom', label: 'Custom colors' },
]

const SURFACE_OPTIONS = [
  { value: 'light', label: 'Paper' },
  { value: 'dark', label: 'Night' },
]

const LINECAP_OPTIONS = [
  { value: 'round', label: 'Round' },
  { value: 'butt', label: 'Flat' },
]

export const StyleLab = memo(function StyleLab({
  appearance,
  setAppearance,
}: {
  appearance: Appearance
  setAppearance: Dispatch<SetStateAction<Appearance>>
}) {
  const lowContrast = lowContrastInks(appearance)
  return (
    <fieldset className={styles.appearance}>
      <legend className={styles.appearanceLegend}>Appearance</legend>
      <div className={styles.appearanceHead}>
        <p className={styles.labHint}>
          Start with a preset, then tune the drawing. Your geometry stays put.
        </p>
        <GammaButton
          type="button"
          variant="secondary"
          size="sm"
          onClick={() => setAppearance(DEFAULT_APPEARANCE)}
        >
          Reset appearance
        </GammaButton>
      </div>

      <div className={styles.appearanceGrid}>
        <GammaSelect
          label="Style preset"
          size="sm"
          value={activePreset(appearance)}
          options={PRESET_OPTIONS}
          onChange={(e) => setAppearance(presetAppearance(e.target.value, appearance.theme))}
        />
        <GammaSelect
          label="Ink"
          size="sm"
          value={appearance.palette}
          options={INK_OPTIONS}
          onChange={(e) =>
            setAppearance((current) => {
              const palette = e.target.value as Appearance['palette']
              const inks = inksFor(current)
              return {
                ...current,
                palette,
                ...(palette === 'custom' ? { inkColor: inks.ink, accentColor: inks.accent } : {}),
              }
            })
          }
        />
        <GammaSelect
          label="Preview surface"
          size="sm"
          value={appearance.theme}
          options={SURFACE_OPTIONS}
          onChange={(e) =>
            setAppearance((a) => ({ ...a, theme: e.target.value as Appearance['theme'] }))
          }
        />
        <RangeSlider
          label="Line weight"
          size="sm"
          min={1.5}
          max={4}
          step={0.1}
          value={appearance.weight}
          formatValue={(v) => v.toFixed(1)}
          onChange={(weight) => setAppearance((a) => ({ ...a, weight }))}
        />
        <label className={styles.switchControl}>
          <input
            type="checkbox"
            checked={appearance.guides}
            onChange={(e) => setAppearance((a) => ({ ...a, guides: e.target.checked }))}
          />
          <span>Construction lines</span>
        </label>
      </div>

      {appearance.palette === 'custom' && (
        <div className={styles.customInks}>
          <label className={styles.colorControl}>
            <span className={styles.colorLabel}>Drawing ink</span>
            <span className={styles.colorWell}>
              <input
                aria-label="Drawing ink"
                type="color"
                value={appearance.inkColor}
                onChange={(e) => setAppearance((a) => ({ ...a, inkColor: e.target.value }))}
              />
              <output aria-hidden="true">{appearance.inkColor}</output>
            </span>
          </label>
          <label className={styles.colorControl}>
            <span className={styles.colorLabel}>Accent ink</span>
            <span className={styles.colorWell}>
              <input
                aria-label="Accent ink"
                type="color"
                value={appearance.accentColor}
                onChange={(e) => setAppearance((a) => ({ ...a, accentColor: e.target.value }))}
              />
              <output aria-hidden="true">{appearance.accentColor}</output>
            </span>
          </label>
          <p className={styles.customInksNote}>
            Custom inks stay unchanged when you switch surfaces.
          </p>
        </div>
      )}

      <details className={styles.tuning}>
        <summary>
          <span>Fine tune strokes</span>
        </summary>
        <div className={styles.tuningGrid}>
          <GammaSelect
            label="Line ends"
            size="sm"
            value={appearance.linecap}
            options={LINECAP_OPTIONS}
            onChange={(e) =>
              setAppearance((a) => ({ ...a, linecap: e.target.value as Appearance['linecap'] }))
            }
          />
          <RangeSlider
            label="Guide opacity"
            size="sm"
            min={0.2}
            max={1}
            step={0.1}
            disabled={!appearance.guides}
            value={appearance.guideOpacity}
            formatValue={(v) => `${Math.round(v * 100)}%`}
            onChange={(guideOpacity) => setAppearance((a) => ({ ...a, guideOpacity }))}
          />
          <RangeSlider
            label="Selection emphasis"
            size="sm"
            min={1.25}
            max={2}
            step={0.05}
            value={appearance.emphasis}
            formatValue={(v) => `${v.toFixed(2)}×`}
            onChange={(emphasis) => setAppearance((a) => ({ ...a, emphasis }))}
          />
        </div>
        <p className={styles.tuningNote}>
          Emphasis affects selected graph nodes and marked states. It never moves points or changes
          the model.
        </p>
      </details>

      <p
        role="status"
        aria-label="Ink contrast"
        className={styles.contrast}
        data-low={lowContrast.length > 0 || undefined}
      >
        <span className={styles.contrastDot} aria-hidden="true" />
        <span>
          {lowContrast.length
            ? `Low contrast: ${lowContrast.join(' and ')} may be hard to read on this surface. Choose another color or reset appearance.`
            : 'Drawing inks have at least 4.5:1 contrast against the selected surface.'}
        </span>
      </p>
    </fieldset>
  )
})
