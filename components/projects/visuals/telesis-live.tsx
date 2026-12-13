import { UptimeChecks } from '../../../integrations/uptime-embed/uptime-checks'
import type { Reading } from '../../../integrations/uptime-embed/quick-check'
import styles from './telesis-live.module.css'

const pages = [
  { label: 'Homepage', path: '/' },
  { label: 'Blog', path: '/blog/' },
  { label: 'Knowledge graph', path: '/knowledge/' },
]

// A dated fallback for the static download, obtained from the public Quick Check API.
const snapshot: Reading[] = [
  { path: '/', status: 'up', http: 200, ms: 68, at: '2026-12-12T09:05:43.862Z' },
  { path: '/blog/', status: 'up', http: 200, ms: 167, at: '2026-12-12T09:05:44.053Z' },
  { path: '/knowledge/', status: 'up', http: 200, ms: 87, at: '2026-12-12T09:05:44.272Z' },
  { path: '/', status: 'up', http: 200, ms: 331, at: '2026-12-12T08:04:53.596Z' },
  { path: '/blog/', status: 'up', http: 200, ms: 934, at: '2026-12-12T08:05:18.397Z' },
  { path: '/knowledge/', status: 'up', http: 200, ms: 440, at: '2026-12-12T08:05:19.393Z' },
]

export function TelesisLive({ standalone = false, logoSrc = '/projects/telesis.png' }: { standalone?: boolean; logoSrc?: string }) {
  const target = standalone
    ? { standaloneOrigin: 'https://benebsworth.com' }
    : { endpoint: '/api/telesis' }
  return (
    <section className={styles.section} aria-labelledby="live-uptime">
      <p>HTTP monitoring</p>
      <h2 id="live-uptime">Embedded uptime monitor</h2>
      <p>This Telesis widget checks the site you’re reading. Switch to <strong>This browser</strong> to test the same pages from your device.</p>
      <UptimeChecks {...target} siteName="benebsworth.com" logoSrc={logoSrc} pages={pages} snapshot={snapshot} />
    </section>
  )
}
