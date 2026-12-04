import type { CameraView, SpatialParams } from './types'

/**
 * Third spatial collection (December 2026): ten university, master's and doctoral studies.
 * Each slug has a model in `models/<slug>.ts`, a lesson in `lessons/<slug>.ts` and a linked
 * plate in `components/lab/spatial/diagrams/<slug>.tsx`.
 */
export const GRADUATE_STUDIES = [
  { slug: 'intermediate-axis', blogSlug: 'a-spinning-wingnut-flips-with-no-torque', level: 'university' },
  { slug: 'ewald-sphere', blogSlug: 'a-still-crystal-barely-diffracts', level: 'university' },
  { slug: 'morse-torus', blogSlug: 'flooding-a-doughnut-counts-its-holes', level: 'masters' },
  { slug: 'backbone-helix', blogSlug: 'two-angles-wind-a-protein-helix', level: 'masters' },
  { slug: 'radiation-belt', blogSlug: 'a-trapped-proton-keeps-three-clocks', level: 'masters' },
  { slug: 'space-vector', blogSlug: 'an-inverter-lives-on-the-corners-of-a-cube', level: 'masters' },
  { slug: 'hopf-fibration', blogSlug: 'every-circle-here-links-every-other', level: 'doctoral' },
  { slug: 'belt-trick', blogSlug: 'two-full-turns-undo-themselves', level: 'doctoral' },
  { slug: 'jahn-teller', blogSlug: 'a-molecule-that-cannot-keep-its-symmetry', level: 'doctoral' },
  { slug: 'supercoiling', blogSlug: 'a-twisted-loop-must-writhe', level: 'doctoral' },
] as const

export type GraduateSlug = typeof GRADUATE_STUDIES[number]['slug']
export const isGraduateStudy = (slug: string) => GRADUATE_STUDIES.some(study => study.slug === slug)

/**
 * A static figure for the companion essay, rendered from the lesson by
 * `scripts/render-graduate-studies.mts`. Export `stills: SpatialStill[]` from the lesson module.
 */
export type SpatialStill = {
  /** File stem, written beside the essay in both content/ and public/. */
  name: string
  /** `plate` renders the linked diagram to SVG; `scene` renders the projected 3D frame to WebP. */
  kind: 'plate' | 'scene'
  /** Merged over the lesson defaults. */
  params?: SpatialParams
  /** Timeline position as a fraction of one cycle, 0 to 1. */
  fraction: number
  view?: CameraView
}
