import Link from 'next/link'
import { Plate, PlatePreload, type PlateSource } from '@/components/ink/plate'
import { Equation } from '@/components/ink/parts'
import { CURVES, TALL, WIDE, path, sample } from '@/lib/ink/curves'
import { TOPIC, type TopicKey } from '@/lib/topics'
import { cx } from './masthead-cx'

const day = (date: string) => new Date(date).toLocaleDateString('en-AU', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })

const SIZES = '(min-width: 1152px) 1088px, 88vw'

/**
 * One reading masthead for every post: the title, then a law from the article's subject drawn as the
 * rule, then the article's picture. Presentation never rewrites frontmatter.
 */
export function ArticleMasthead({ title, description, date, readingTime, tags, topic, plate }: {
  title: string; description?: string; date: string; readingTime: number; tags: string[]; topic: TopicKey; plate?: PlateSource
}) {
  const curve = CURVES[topic] ?? CURVES.general!
  return <header className={cx('page masthead')}>
    <p className={cx('t-label masthead-meta')}>
      <Link href={`/blog/?topic=${topic}`} prefetch={false}>{TOPIC[topic].label}</Link>, <time dateTime={date}>{day(date)}</time>, {readingTime} min read, Ben Ebsworth
    </p>
    <h1>{title}</h1>
    {description && <p className={cx('t-deck masthead-deck')}>{description}</p>}
    <figure className={cx('masthead-rule')} data-pagefind-ignore="">
      <svg viewBox={`0 -6 ${WIDE} ${TALL + 12}`} preserveAspectRatio="none" aria-hidden="true"><path d={path(sample(curve).h)} /></svg>
      <figcaption className={cx('t-small')}><Equation html={curve.eq} /> <span>{TOPIC[topic].label}’s curve. {curve.say}</span></figcaption>
    </figure>
    {plate?.printed && <PlatePreload slug={plate.slug} sizes={SIZES} />}
    {plate && <Plate {...plate} priority className={cx('masthead-plate')} sizes={SIZES} />}
    {tags.length > 0 && <ul className={cx('t-label masthead-tags')} aria-label="Article topics" data-pagefind-ignore="">{tags.slice(0, 6).map((tag) => <li key={tag}>{tag}</li>)}</ul>}
  </header>
}
