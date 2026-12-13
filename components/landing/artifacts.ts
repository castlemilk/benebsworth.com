import type { Artifact } from '@/lib/gen/content'
import { ArtifactKind } from '@/lib/gen/content'

// Draw order and particle shapes (0 square, 1 circle, 2 triangle).
export const WORDS = [
  { key: 'blog', text: 'BLOG', href: '/blog/', accent: 'var(--color-blog)', shape: 0 },
  { key: 'projects', text: 'PROJECTS', href: '/projects/', accent: 'var(--color-project)', shape: 1 },
  { key: 'about', text: 'ABOUT', href: '/about/', accent: 'var(--color-about)', shape: 2 },
]

/**
 * Pool of artifact tiles for landing gaps. More than the gap count so the
 * selection reshuffles each load. `latest post` is patched at runtime with the
 * newest blog slug/title (see grid-nav).
 */
export const ARTIFACTS: Artifact[] = [
  { id: 'nutry', label: 'Nutry →', link: '/projects/nutry/', kind: ArtifactKind.IMAGE, image: '/artifacts/nutry.webp', lines: [], glyph: '' },
  { id: 'latest', label: 'latest post →', link: '/blog/', kind: ArtifactKind.TEXT, image: '', lines: ['↳ NEW', 'latest', 'post'], glyph: '' },
  { id: 'doodle', label: 'generative →', link: '/lab/', kind: ArtifactKind.ANIM, image: '', lines: [], glyph: '' },
  { id: 'me', label: 'about me →', link: '/about/', kind: ArtifactKind.AVATAR, image: '', lines: [], glyph: '' },
  { id: 'gh', label: 'github →', link: 'https://github.com/castlemilk', kind: ArtifactKind.GLYPH, image: '', lines: [], glyph: '{ }' },
  { id: 'archive', label: 'the old site →', link: '/archive/', kind: ArtifactKind.GLYPH, image: '', lines: [], glyph: '⌘' },
]
