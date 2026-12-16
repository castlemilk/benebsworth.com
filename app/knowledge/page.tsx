import './hardware-skin.css'
import type { Metadata } from 'next'
import { SiteNav } from '@/components/site/site-nav'
import { SiteFooter } from '@/components/site/site-footer'
import { JsonLd, breadcrumbLd } from '@/components/seo/json-ld'
import { loadKnowledgeLibrary } from '@/lib/knowledge/library'
import { Hardware } from '@/components/ui/hardware'
import { KnowledgeConsoleLoader } from '@/components/knowledge/knowledge-console-loader'

export const metadata: Metadata = {
  title: 'Knowledge graph',
  description:
    'Search and read blog posts, Labs, study chapters and research notes in one browsable knowledge graph.',
  alternates: { canonical: '/knowledge/' },
}

export default function KnowledgePage() {
  const graph = loadKnowledgeLibrary()
  return (
    <>
      <SiteNav />
      <main id="main-content" className="w-full px-3 pb-6 pt-4 sm:px-5" data-pagefind-body>
        <JsonLd data={breadcrumbLd([{ name: 'home', url: '/' }, { name: 'knowledge', url: '/knowledge/' }])} />
        <header className="mx-auto mb-4 flex max-w-[100rem] flex-wrap items-center justify-between gap-x-8 gap-y-2 py-2">
          <h1 className="font-display text-4xl font-[450] tracking-tight sm:text-5xl">Knowledge graph</h1>
          <p className="max-w-[48ch] font-serif text-base leading-relaxed text-muted">Follow a concept from a chapter or article to the experiments that use it.</p>
        </header>
        <Hardware keyColor={{ l: 0.64, c: 0.31, h: 48 }}><KnowledgeConsoleLoader graph={graph} /></Hardware>
      </main>
      <SiteFooter />
    </>
  )
}
