import type { ReactNode } from 'react'
import Link from 'next/link'
import { cx } from './cx'

/** An equation as selectable text. The markup is always one of our own constants. */
export function Equation({ html, className }: { html: string; className?: string }) {
  return <span className={[cx('eq'), className].filter(Boolean).join(' ')} dangerouslySetInnerHTML={{ __html: html }} />
}

export function More({ href, children }: { href: string; children: ReactNode }) {
  return <Link href={href} prefetch={false} className={cx('more')}><span>{children}</span> <i aria-hidden="true">→</i></Link>
}

/** Section title on the left, one link on the same baseline at the right. */
export function SectionHead({ id, title, children }: { id: string; title: ReactNode; children?: ReactNode }) {
  return <header className={cx('head')}><h2 className={cx('t-section')} id={id}>{title}</h2>{children}</header>
}
