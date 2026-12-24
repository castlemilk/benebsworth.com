'use client'

import { useMemo, useRef, useState, type PointerEvent, type Dispatch, type SetStateAction } from 'react'
import { STUDY_REGISTRY } from '@/lib/generative-svg/model'
import {
  homeView,
  spatialIds,
  spatialModel,
  spatialSvg,
  type SpatialId,
  type View,
} from '@/lib/generative-svg/spatial'
import { useVectorCopy } from '@/components/vectors/use-vector-copy'
import { GammaButton } from '@/components/gamma/GammaButton'
import { GammaSelect } from '@/components/gamma/GammaSelect'
import { RangeSlider } from '@/components/gamma/RangeSlider'
import styles from './atlas.module.css'

const clamp = (v: number, limit: number) => Math.max(-limit, Math.min(limit, v))
const angle = (v: number) => ((((v + 540) % 360) + 360) % 360) - 180
type Coord = { x: number; y: number }

const SPATIAL_OPTIONS = spatialIds.map((key) => ({
  value: key,
  label: STUDY_REGISTRY.get(key)!.title,
}))

export function SpatialViewer({
  theme,
  id,
  select,
  view,
  setView,
}: {
  theme: 'light' | 'dark'
  id: SpatialId
  select: (id: SpatialId) => void
  view: View
  setView: Dispatch<SetStateAction<View>>
}) {
  const [pan, setPan] = useState(false)
  const pointers = useRef(new Map<number, Coord>())
  const parts = useMemo(() => spatialModel(id), [id])
  const svg = useMemo(() => spatialSvg(id, view, theme, parts), [id, view, theme, parts])
  const title = STUDY_REGISTRY.get(id)!.title
  function change(delta: Partial<View>) {
    setView((v) => ({ ...v, ...delta }))
  }
  function zoom(factor: number) {
    setView((v) => ({ ...v, zoom: Math.max(0.5, Math.min(5, v.zoom * factor)) }))
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    const start = pointers.current.get(e.pointerId)
    if (!start) return
    const next = { x: e.clientX, y: e.clientY }
    pointers.current.set(e.pointerId, next)
    const dx = next.x - start.x,
      dy = next.y - start.y
    const width = e.currentTarget.clientWidth
    if (pointers.current.size === 2) {
      const other = [...pointers.current.values()].find((p) => p !== next)!
      const before = Math.hypot(start.x - other.x, start.y - other.y)
      if (before > 0) zoom(Math.hypot(next.x - other.x, next.y - other.y) / before)
    } else if (pan || e.shiftKey) {
      setView((v) => ({
        ...v,
        x: clamp(v.x + (dx * 300) / width / v.zoom, 120),
        y: clamp(v.y + (dy * 300) / width / v.zoom, 100),
      }))
    } else {
      setView((v) => ({
        ...v,
        yaw: angle(v.yaw + (dx * 300) / width),
        pitch: angle(v.pitch - (dy * 300) / width),
      }))
    }
  }
  function finish(e: PointerEvent<HTMLDivElement>) {
    pointers.current.delete(e.pointerId)
  }
  function slider(key: 'yaw' | 'pitch' | 'roll' | 'zoom', name: string) {
    const scale = key === 'zoom'
    const current = Math.round(view[key] * (scale ? 100 : 1))
    return (
      <RangeSlider
        size="sm"
        label={name}
        min={scale ? 50 : -180}
        max={scale ? 500 : 180}
        step={1}
        value={current}
        formatValue={(v) => `${v}${scale ? '%' : '°'}`}
        onChange={(next) => change({ [key]: next / (scale ? 100 : 1) })}
      />
    )
  }
  return (
    <div className={`${styles.composer} ${styles.spatialComposer}`}>
      <div className={styles.proof}>
        <div
          className={styles.space}
          data-pan={pan}
          role="group"
          tabIndex={0}
          aria-label={title + ' in 3D'}
          aria-describedby="camera-help"
          onPointerDown={(e) => {
            if (e.button !== 0 || pointers.current.size >= 2) return
            e.currentTarget.setPointerCapture(e.pointerId)
            pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
          }}
          onPointerMove={move}
          onLostPointerCapture={finish}
          onPointerCancel={finish}
          onPointerUp={finish}
          onKeyDown={(e) => {
            const d = e.shiftKey ? 1 : 10
            switch (e.key) {
              case 'ArrowRight':
                change({ yaw: angle(view.yaw + d) })
                break
              case 'ArrowLeft':
                change({ yaw: angle(view.yaw - d) })
                break
              case 'ArrowUp':
                change({ pitch: angle(view.pitch + d) })
                break
              case 'ArrowDown':
                change({ pitch: angle(view.pitch - d) })
                break
              case '=':
              case '+':
                zoom(1.15)
                break
              case '-':
                zoom(1 / 1.15)
                break
              case 'Home':
                setView(homeView)
                break
              default:
                return
            }
            e.preventDefault()
          }}
          ref={(el) => {
            if (!el) return
            const wheel = (event: WheelEvent) => {
              if (event.ctrlKey || document.activeElement === el) {
                event.preventDefault()
                zoom(Math.exp(-clamp(event.deltaY, 120) * 0.0025))
              }
            }
            el.addEventListener('wheel', wheel, { passive: false })
            return () => el.removeEventListener('wheel', wheel)
          }}
        >
          <img
            alt={title + ' projection'}
            draggable={false}
            width={900}
            height={750}
            src={'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)}
          />
        </div>
        <p id="camera-help" className={styles.caption}>
          Drag or use arrow keys to rotate. Pinch, use + / − or click then scroll to zoom. Shift-drag to pan.
        </p>
      </div>
      <div className={styles.settings}>
        <GammaSelect
          label="3D model"
          size="sm"
          value={id}
          options={SPATIAL_OPTIONS}
          onChange={(e) => {
            select(e.target.value as SpatialId)
            setView(homeView)
          }}
        />
        <div className={styles.buttonGroup}>
          <GammaButton type="button" variant="secondary" size="sm" aria-pressed={!pan} onClick={() => setPan(false)}>
            Rotate
          </GammaButton>
          <GammaButton type="button" variant="secondary" size="sm" aria-pressed={pan} onClick={() => setPan(true)}>
            Pan
          </GammaButton>
          <GammaButton
            type="button"
            variant="quiet"
            size="sm"
            onClick={() => {
              setView(homeView)
              setPan(false)
            }}
          >
            Reset view
          </GammaButton>
        </div>
        {slider('yaw', 'Yaw')}
        {slider('pitch', 'Pitch')}
        {slider('roll', 'Roll')}
        {slider('zoom', 'Zoom')}
        <div className={styles.buttonGroup}>
          {(['Front', 'Side', 'Top'] as const).map((label) => (
            <GammaButton
              type="button"
              variant="secondary"
              size="sm"
              key={label}
              onClick={() =>
                setView((v) => ({
                  ...homeView,
                  ...(v.perspective !== undefined ? { perspective: v.perspective } : {}),
                  ...(v.shading !== undefined ? { shading: v.shading } : {}),
                  yaw: label === 'Side' ? 90 : 0,
                  pitch: label === 'Top' ? 90 : 0,
                }))
              }
            >
              {label}
            </GammaButton>
          ))}
        </div>
        <div className={styles.buttonGroup}>
          <GammaButton
            type="button"
            variant="secondary"
            size="sm"
            aria-pressed={(view.perspective ?? 0) > 0}
            onClick={() =>
              change({ perspective: (view.perspective ?? 0) > 0 ? 0 : 0.45 })
            }
          >
            {(view.perspective ?? 0) > 0 ? 'Perspective' : 'Orthographic'}
          </GammaButton>
          <GammaButton
            type="button"
            variant="secondary"
            size="sm"
            aria-pressed={view.shading === 'engraved'}
            onClick={() =>
              change({ shading: view.shading === 'engraved' ? 'shaded' : 'engraved' })
            }
          >
            {view.shading === 'engraved' ? 'Engraved' : 'Shaded'}
          </GammaButton>
        </div>
        <div className={styles.exportRow}>
          <a
            className="gamma-button gamma-button-primary gamma-button-md"
            href={'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)}
            download={id + '-view.svg'}
          >
            Save view as SVG ↓
          </a>
          <CopyView key={JSON.stringify([id, view, theme])} svg={svg} />
        </div>
        <p className={styles.caption}>
          The SVG captures this angle and crop on a transparent background. Models are illustrative.
        </p>
      </div>
    </div>
  )
}

function CopyView({ svg }: { svg: string }) {
  const { feedback, copy } = useVectorCopy()
  return (
    <GammaButton
      type="button"
      variant="secondary"
      size="md"
      disabled={feedback.status === 'copying'}
      onClick={() => void copy('SVG', () => svg)}
    >
      {feedback.status === 'copied' ? 'Copied' : feedback.status === 'error' ? 'Retry copy' : 'Copy view'}
    </GammaButton>
  )
}
