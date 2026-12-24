import type { ReactNode } from 'react'
import { SiteNav } from '@/components/site/site-nav'
import { SiteFooter } from '@/components/site/site-footer'
import { cx } from './cx'

/** The frame of a two-inks page: its tokens, the wide navigation and the footer. */
export function InkPage({ children, className, home = false }: { children: ReactNode; className?: string; home?: boolean }) {
  return <div className={[cx('page'), className].filter(Boolean).join(' ')}>
    <SiteNav open home={home} />
    <main id="main-content">{children}</main>
    <SiteFooter open />
  </div>
}
