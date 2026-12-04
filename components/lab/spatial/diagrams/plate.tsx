import React from 'react'
import type { SpatialParams } from '../../../../lib/lab/spatial/types'

/** Ink-on-paper palette shared by the linked diagrams. Every colour clears 4.5:1 on the paper. */
export const PLATE = {
  ink: '#202e34', paper: '#f5f0df', guide: '#b8b7a7', muted: '#5d6660',
  teal: '#006e64', copper: '#a64227', violet: '#5b4b9a', blue: '#1f5f99', olive: '#5d6b12', rose: '#a3345f',
} as const

export const PLATE_WIDTH = 320
export const PLATE_HEIGHT = 278
export type PlateProps = { params: SpatialParams; fraction: number }

/**
 * A 320 × 278 paper plate. `title` is the accessible name: state the current measurement in a full
 * sentence, because tests and screen readers read the plate through it.
 */
export function Plate({ title, heading, children }: { title: string; heading?: string; children: React.ReactNode }) {
  return <svg xmlns="http://www.w3.org/2000/svg" viewBox={`0 0 ${PLATE_WIDTH} ${PLATE_HEIGHT}`} width={PLATE_WIDTH} height={PLATE_HEIGHT}
    role="img" aria-label={title} style={{ width: '100%', height: 'auto', display: 'block' }}
    fill={PLATE.ink} fontSize="12" fontFamily="system-ui, sans-serif">
    <title>{title}</title><rect width={PLATE_WIDTH} height={PLATE_HEIGHT} fill={PLATE.paper} />
    {heading && <text x="15" y="25" fontSize="20" fontFamily="Georgia,serif">{heading}</text>}
    {children}
  </svg>
}

/** Join [x, y] pairs for a polyline, rounded so stills stay byte-stable and small. */
export const plotPoints = (points: [number, number][]) => points.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(' ')
