'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Menu, Waypoints, X } from 'lucide-react'
import { ThemeToggle } from '@/components/theme/theme-toggle'
import { SiteSearch } from '@/components/search/site-search'
import clsx from 'clsx'
import styles from './site-chrome.module.css'

const navLinks = [
  { href: '/projects/', prefix: '/projects', label: 'Projects' },
  { href: '/blog/', prefix: '/blog', label: 'Blog' },
  { href: '/lab/', prefix: '/lab', label: 'Lab' },
  { href: '/learning/', prefix: '/learning', label: 'Learning' },
  { href: '/knowledge/', prefix: '/knowledge', label: 'Knowledge' },
  { href: '/vectors/', prefix: '/vectors', label: 'Vectors' },
  { href: '/hiking/', prefix: '/hiking', label: 'Hiking' },
  { href: '/about/', prefix: '/about', label: 'About' },
]

/**
 * Editorial navigation with measured sticky clearance and an accessible disclosure.
 * `open` is the two-inks form: wide, no rule and not sticky, so the page's drawing has the
 * screen to itself. `home` also leaves out the name, because there the name is the page.
 */
export function SiteNav({ open: inPage = false, home = false }: { open?: boolean; home?: boolean } = {}) {
  const pathname = usePathname()
  const [openPath, setOpenPath] = useState<string | null>(null)
  const [previousPath, setPreviousPath] = useState(pathname)
  if (previousPath !== pathname) {
    setPreviousPath(pathname)
    setOpenPath(null)
  }
  const open = openPath === pathname
  const headerRef = useRef<HTMLElement>(null)
  const menuButtonRef = useRef<HTMLButtonElement>(null)
  const closeMenu = () => setOpenPath(null)

  useEffect(() => {
    const header = headerRef.current
    if (!header) return
    const root = document.documentElement
    const measure = () => {
      const { width, height } = header.getBoundingClientRect()
      // Only a sticky header covers what an anchor scrolls to.
      root.style.setProperty('--site-nav-height', inPage ? '0px' : `${height}px`)
      root.style.setProperty('--site-nav-width', `${width}px`)
    }
    measure()
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure)
    observer?.observe(header)
    window.addEventListener('resize', measure)
    return () => {
      observer?.disconnect()
      window.removeEventListener('resize', measure)
      root.style.setProperty('--site-nav-height', '0px')
      root.style.removeProperty('--site-nav-width')
    }
  }, [inPage])

  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 1024px)')
    const onBreakpoint = () => {
      if (!desktop.matches) return
      const focused = document.activeElement
      if (focused instanceof HTMLAnchorElement && focused.closest('#mobile-nav')) {
        const desktopLink = headerRef.current?.querySelector<HTMLAnchorElement>(`[data-desktop-nav] a[href="${focused.getAttribute('href')}"]`)
        desktopLink?.focus()
      } else if (focused === menuButtonRef.current) {
        const nav = headerRef.current?.querySelector('[data-desktop-nav]')
        const destination = nav?.querySelector<HTMLAnchorElement>('a[aria-current]') ?? nav?.querySelector<HTMLAnchorElement>('a')
        destination?.focus()
      }
      setOpenPath(null)
    }
    desktop.addEventListener('change', onBreakpoint)
    return () => desktop.removeEventListener('change', onBreakpoint)
  }, [])

  useEffect(() => {
    if (!open) return
    const onEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return
      event.preventDefault()
      setOpenPath(null)
      menuButtonRef.current?.focus()
    }
    document.addEventListener('keydown', onEscape)
    // The two-inks menu is a full sheet; the page behind it stays put.
    if (inPage) document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onEscape)
      if (inPage) document.body.style.overflow = ''
    }
  }, [open, inPage])

  return (
    <header
      ref={headerRef}
      data-site-nav=""
      data-open={inPage || undefined}
      data-home={home || undefined}
      className={clsx(styles.header, inPage && styles.open)}
    >
      <div className={styles.headerInner}>
        {!home && <Link
          href="/"
          prefetch={false}
          className={styles.brand}
          onClick={closeMenu}
        >
          Ben Ebsworth
        </Link>}
        <div className={styles.actions}>
          <nav aria-label="Primary" data-desktop-nav="" className={styles.desktopNav}>
            {navLinks.map(({ href, label, prefix }) => {
              const isActive = pathname === prefix || pathname.startsWith(`${prefix}/`) || (prefix === '/learning' && (pathname === '/study' || pathname.startsWith('/study/')))
              return (
                <Link
                  key={href}
                  href={href}
                  prefetch={false}
                  aria-current={isActive ? (pathname === href || pathname === prefix ? 'page' : 'location') : undefined}
                  className={clsx(styles.navLink, isActive && styles.active)}
                >
                  {!inPage && prefix === '/knowledge' && <Waypoints size={14} aria-hidden />}
                  {label}
                </Link>
              )
            })}
          </nav>
          <SiteSearch />
          <ThemeToggle variant={inPage ? 'ink' : 'editorial'} />
          <button
            ref={menuButtonRef}
            type="button"
            onClick={() => setOpenPath(open ? null : pathname)}
            aria-label={open ? 'Close menu' : 'Open menu'}
            aria-expanded={open}
            aria-controls="mobile-nav"
            className={styles.menuButton}
          >
            {inPage ? (open ? 'Close' : 'Menu') : open ? <X className="h-4 w-4" aria-hidden /> : <Menu className="h-4 w-4" aria-hidden />}
          </button>
        </div>
      </div>

      {/* Mobile menu panel */}
      <nav
          id="mobile-nav"
          hidden={!open}
          aria-label="Primary"
          className={styles.mobileNav}
        >
          <ul className={styles.mobileLinks}>
            {navLinks.map(({ href, label, prefix }) => {
              const isActive = pathname === prefix || pathname.startsWith(`${prefix}/`) || (prefix === '/learning' && (pathname === '/study' || pathname.startsWith('/study/')))
              return (
                <li key={href}>
                  <Link
                    href={href}
                    prefetch={false}
                    aria-current={isActive ? (pathname === href || pathname === prefix ? 'page' : 'location') : undefined}
                    onClick={closeMenu}
                    className={clsx(styles.mobileLink, isActive && styles.active)}
                  >
                    {!inPage && prefix === '/knowledge' && <Waypoints size={14} aria-hidden />}
                  {label}
                  </Link>
                </li>
              )
            })}
          </ul>
        </nav>
    </header>
  )
}
