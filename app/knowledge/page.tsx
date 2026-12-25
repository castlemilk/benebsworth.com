import '@/components/knowledge/hardware.generated.css'
import type { Metadata } from 'next'
import localFont from 'next/font/local'
import { preload } from 'react-dom'
import { SiteNav } from '@/components/site/site-nav'
import { SiteFooter } from '@/components/site/site-footer'
import { JsonLd, breadcrumbLd } from '@/components/seo/json-ld'
import { loadKnowledgeLibrary } from '@/lib/knowledge/library'
import { Hardware } from '@/components/ui/hardware'
import { summarizeKnowledge } from '@/lib/knowledge/summary'
import { KnowledgeConsole } from '@/components/knowledge/knowledge-console'

// SPEC-01 hardware skin typeface — scoped to /knowledge so other routes never
// preload or emit 4 unused IBM Plex Mono font files.
const plexMono = localFont({
  src: [
    { path: '../fonts/ibm-plex-mono-200.woff2', weight: '200' },
    { path: '../fonts/ibm-plex-mono-300.woff2', weight: '300' },
    { path: '../fonts/ibm-plex-mono-400.woff2', weight: '400' },
    { path: '../fonts/ibm-plex-mono-500.woff2', weight: '500' },
  ],
  variable: '--font-plex-mono',
  // The map's data matters more to the first few seconds than its lettering.
  preload: false,
})

// The site's red ink, #b32624, as the skin wants it.
const RED_INK = { l: 0.5, c: 0.18, h: 27.5 }

export const metadata: Metadata = {
  title: 'Knowledge graph',
  description:
    'Search and read blog posts, Labs, study chapters and research notes in one browsable knowledge graph.',
  alternates: { canonical: '/knowledge/' },
}

export default function KnowledgePage() {
  const summary = summarizeKnowledge(loadKnowledgeLibrary())
  if (summary.graphUrl) preload(summary.graphUrl, { as: 'fetch', crossOrigin: 'anonymous' })
  return (
    <>
      <SiteNav />
      <main id="main-content" className="w-full px-3 pb-6 pt-4 sm:px-5" data-pagefind-body>
        <JsonLd data={breadcrumbLd([{ name: 'home', url: '/' }, { name: 'knowledge', url: '/knowledge/' }])} />
        <header className="mx-auto mb-4 flex max-w-[100rem] flex-wrap items-center justify-between gap-x-8 gap-y-2 py-2">
          <h1 className="font-display text-4xl font-[450] tracking-tight sm:text-5xl">Knowledge graph</h1>
          <p className="max-w-[48ch] font-serif text-base leading-relaxed text-muted">Follow a concept from a chapter or article to the experiments that use it.</p>
        </header>
        <div className={plexMono.variable}>
          <Hardware keyColor={RED_INK}><KnowledgeConsole summary={summary} /></Hardware>
        </div>
      </main>
      <SiteFooter />
    </>
  )
}
