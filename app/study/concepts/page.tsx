import type { Metadata } from 'next'
import { SiteNav } from '@/components/site/site-nav'
import { SiteFooter } from '@/components/site/site-footer'
import { Breadcrumb } from '@/components/site/breadcrumb'
import { getGlossaryIndex, chapterHref } from '@/lib/study/load'
import { renderMarkdown } from '@/lib/study/markdown'

export const metadata: Metadata = {
  title: 'Concept index — Machine Learning Systems study',
  description:
    'Every glossary term defined across the MLSys study packets, linked back to its chapter.',
  alternates: { canonical: '/study/concepts/' },
}

export default async function ConceptsPage() {
  const entries = getGlossaryIndex()
  // Terms recur across chapters (each packet defines its own copy); group by
  // normalized term so the index reads as one entry per concept.
  const grouped = new Map<string, typeof entries>()
  for (const e of entries) {
    const k = e.term.toLowerCase()
    grouped.set(k, [...(grouped.get(k) ?? []), e])
  }
  const terms = await Promise.all(
    [...grouped.values()].map(async (group) => ({
      term: group[0].term,
      termHtml: await renderMarkdown(group[0].term),
      defHtml: await renderMarkdown(group[0].def),
      sources: group,
    })),
  )
  terms.sort((a, b) => a.term.localeCompare(b.term))
  const letters = [...new Set(terms.map((t) => t.term[0]?.toUpperCase() ?? '#'))]

  return (
    <>
      <SiteNav />
      <main id="main-content" className="mx-auto w-full max-w-6xl px-4 pb-20 sm:px-8">
        <Breadcrumb
          className="mb-8"
          items={[
            { label: 'Home', href: '/' },
            { label: 'Learning', href: '/learning/' },
            { label: 'Machine Learning Systems', href: '/study/' },
            { label: 'Concept index' },
          ]}
        />

        <header className="mb-10 max-w-3xl">
          <h1 className="font-serif text-4xl font-[450] tracking-tight sm:text-6xl">Concept index</h1>
          <p className="mt-4 font-serif text-lg leading-relaxed text-muted">
            {terms.length} definitions from <em>Machine Learning Systems</em>. Select a term to read it in the chapter glossary.
          </p>
        </header>

        <nav aria-label="Jump to letter" className="mb-8 flex flex-wrap gap-1 border-y border-border py-2 font-label text-lg">
          {letters.map((l) => (
            <a key={l} href={`#c-${l}`} className="inline-grid min-h-11 min-w-10 place-items-center text-fg underline-offset-4 hover:underline">
              {l}
            </a>
          ))}
        </nav>

        <div className="space-y-8">
          {letters.map((l) => (
            <section key={l} id={`c-${l}`} className="scroll-mt-[var(--article-anchor-offset)]">
              <h2 className="mb-3 border-b border-border pb-2 font-serif text-3xl">
                {l}
              </h2>
              <dl>
                {terms
                  .filter((t) => (t.term[0]?.toUpperCase() ?? '#') === l)
                  .map((t) => (
                    <div key={t.term} className="grid gap-1 py-3 sm:grid-cols-[minmax(0,14rem)_minmax(0,1fr)] sm:gap-6">
                      <dt className="font-medium [overflow-wrap:anywhere]">
                        <a
                          href={`${chapterHref({ volumeId: t.sources[0].volume, slug: t.sources[0].slug })}#glossary`}
                          className="underline-offset-4 hover:underline"
                        >
                          <span dangerouslySetInnerHTML={{ __html: t.termHtml }} />
                        </a>
                      </dt>
                      <dd className="max-w-[68ch] text-base leading-relaxed text-muted [overflow-wrap:anywhere]">
                        <span dangerouslySetInnerHTML={{ __html: t.defHtml }} />{' '}
                        <span className="mt-1 block font-label text-sm">
                          {t.sources.map((s) => `${s.volume} · ${s.title}`).join(', ')}
                        </span>
                      </dd>
                    </div>
                  ))}
              </dl>
            </section>
          ))}
        </div>
      </main>
      <SiteFooter />
    </>
  )
}
