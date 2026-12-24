import { cx } from './cx'

export type PlateSource = { slug: string; image: string; /** Has files from scripts/gen-plates.mts. */ printed: boolean }

/**
 * An article's picture. In the light theme it is the ink alone, printed on the page;
 * in the dark theme it is the painted sheet, dimmed. Only the one on show is fetched.
 */
export function Plate({ slug, image, printed, sizes, className, priority = false }: PlateSource & { sizes: string; className?: string; priority?: boolean }) {
  if (!image) return null
  const loading = priority ? undefined : 'lazy'
  if (!printed) {
    return <span className={[cx('plate'), className].filter(Boolean).join(' ')} data-photo=""><img src={image} width={960} height={640} alt="" loading={loading} decoding="async" /></span>
  }
  return <span className={[cx('plate'), className].filter(Boolean).join(' ')}>
    <img
      className={cx('plate-ink')} src={plateUrl(slug, 960)} srcSet={plateSet(slug)}
      sizes={sizes} width={960} height={640} alt="" loading="lazy" decoding="async" fetchPriority={priority ? 'high' : undefined}
    />
    <img className={cx('plate-sheet')} src={`/blog-thumbs/${slug}-800.webp`} width={720} height={480} alt="" loading="lazy" decoding="async" />
  </span>
}

export const plateUrl = (slug: string, width: number) => `/ink/plates/${slug}-${width}.webp`
const plateSet = (slug: string) => [480, 720, 960, 1440].map((w) => `${plateUrl(slug, w)} ${w}w`).join(', ')

/** Ask for a plate before the page is laid out, for a wide page whose first picture it is. Dark readers get the sheet instead. */
export function PlatePreload({ slug, sizes }: { slug: string; sizes: string }) {
  return <link rel="preload" as="image" imageSrcSet={plateSet(slug)} imageSizes={sizes} media="(min-width: 900px) and (prefers-color-scheme: light)" fetchPriority="high" />
}
