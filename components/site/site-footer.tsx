import Link from 'next/link'
import styles from './site-chrome.module.css'

const sections = [
  ['Projects', '/projects/'], ['Blog', '/blog/'], ['Lab', '/lab/'],
  ['Learning', '/learning/'], ['Knowledge', '/knowledge/'], ['Vectors', '/vectors/'],
  ['Hiking', '/hiking/'], ['About', '/about/'], ['Now', '/now/'], ['Uses', '/uses/'],
]

/** `open` matches the wide, unruled pages that use the two-inks navigation. */
export function SiteFooter({ open = false }: { open?: boolean } = {}) {
  return (
    <footer className={open ? `${styles.footer} ${styles.openFooter}` : styles.footer}>
      <div>
        <Link href="/" prefetch={false} className={styles.brand}>Ben Ebsworth</Link>
        <p>Melbourne, Australia</p>
      </div>
      <nav aria-label="Footer" className={styles.directory}>
        {sections.map(([label, href]) => <Link key={href} href={href} prefetch={false}>{label}</Link>)}
        <Link href="/lab/circuit-sim/" prefetch={false}>Circuit simulator</Link>
        <Link href="/lab/llm-benchmark/" prefetch={false}>LLM benchmark</Link>
      </nav>
      <div className={styles.contact}>
        <a href="https://github.com/castlemilk" target="_blank" rel="noreferrer">GitHub</a>
        <a href="https://www.linkedin.com/in/benebsworth/" target="_blank" rel="noreferrer">LinkedIn</a>
        <a href="/feed.xml">RSS feed</a>
        <span>© {new Date().getFullYear()} Ben Ebsworth</span>
      </div>
    </footer>
  )
}
