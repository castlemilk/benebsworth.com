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
        <header className="mx-auto mb-5 flex max-w-[100rem] flex-wrap items-end justify-between gap-3 border-b border-border pb-4">
          <h1 className="font-display text-4xl tracking-tight sm:text-5xl">Knowledge graph</h1>
          <p className="max-w-[43ch] text-sm leading-relaxed text-muted">Find a post or study, then follow its links to related work.</p>
        </header>
        <Hardware keyColor={{ l: 0.64, c: 0.31, h: 48 }}><KnowledgeConsoleLoader graph={graph} /></Hardware>
      </main>
      <SiteFooter />
    </>
  )
}
