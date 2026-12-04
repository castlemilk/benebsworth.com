'use client'

import { useCallback, useMemo, useState } from 'react'
import { SpatialScene } from '@/components/lab/spatial/scene'
import type { CameraView } from '@/components/lab/spatial/fallback'
import { torusCut, torusFrame, type RingView } from '@/lib/study/figure-models'
import styles from './styles.module.css'

const scopes: [RingView, string][] = [['ring', 'One ring'], ['layer', 'One layer'], ['volume', 'Whole cube']]

export default function TorusExplorer() {
  const [scope, setScope] = useState<RingView>('ring')
  const [view, setView] = useState<CameraView>('perspective')
  const [cameraReset, setCameraReset] = useState(0)
  const [fallback, setFallback] = useState(false)
  const onFallback = useCallback(() => setFallback(true), [])
  const frame = useMemo(() => torusFrame(scope), [scope])
  const { rings, crossing } = torusCut(4, scope)
  const setCamera = (next: CameraView) => { setView(next); setCameraReset(n => n + 1) }
  return <section className={styles.panel} aria-label="Torus bisection explorer">
    <div className={styles.heading}><h4>Trace the x-rings</h4><span>4 × 4 × 4 torus</span></div>
    <div className={styles.stage}>
      <SpatialScene frame={frame} title="Torus bisection" cameraDistance={8.3} view={view} cameraReset={cameraReset} onFallback={onFallback} />
    </div>
    <div className={styles.legend}><span>Centre link</span><span>Wraparound link</span></div>
    <div className={styles.actions} role="group" aria-label="Rings shown">{scopes.map(([id, label]) =>
      <button key={id} aria-pressed={scope === id} onClick={() => setScope(id)}>{label}</button>)}</div>
    <p role="status">{rings} {rings === 1 ? 'ring' : 'rings'} × 2 links = <strong>{crossing} crossing links</strong>.</p>
    <p>Each arc joins the last node back to the first. Links along y and z stay within each half and are omitted.</p>
    <div className={styles.actions} role="group" aria-label="Camera">
      <button aria-pressed={view === 'front'} onClick={() => setCamera('front')}>Front view</button>
      <button aria-pressed={view === 'perspective'} onClick={() => setCamera('perspective')}>Oblique view</button>
      <button onClick={() => { setScope('ring'); setCamera('perspective') }}>Reset model</button>
    </div>
    {!fallback && <p className={styles.hint}>Drag to orbit the cut plane.</p>}
  </section>
}
