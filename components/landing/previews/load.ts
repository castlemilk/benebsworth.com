import { isSpatialLab } from '@/lib/lab/spatial/catalog'
import type { LabEntry } from '@/lib/lab/registry'
import type { Preview } from './frame'

// The homepage loads only the groups in view. Never mount an interactive
// workbench, a WebGL context or a full lab controller inside a small card.
type PreviewGroup = () => Promise<{ previews: Record<string, Preview> }>
const groups: Partial<Record<LabEntry['category'], PreviewGroup>> = {
  art: () => import('./art'),
  maths: () => import('./maths'),
  ai: () => import('./maths'),
  engineering: () => import('./engineering'),
  physics: () => import('./physics'),
  cosmology: () => import('./cosmology'),
}

export async function loadPreview(entry: LabEntry): Promise<Preview> {
  if (entry.slug === 'supercoiling') return (await import('./supercoiling')).supercoilingPreview()
  if (isSpatialLab(entry.slug)) {
    const [{ spatialPreview }, { loadSpatialLesson }] = await Promise.all([
      import('./spatial'), import('@/lib/lab/spatial/loaders'),
    ])
    return spatialPreview(await loadSpatialLesson(entry.slug))
  }

  const group = groups[entry.category]
  const preview = (group && (await group()).previews[entry.slug])
    ?? (await import('./canvas-studies')).previews[entry.slug]
  if (!preview) throw new Error(`No homepage preview for ${entry.slug}`)
  return preview
}
