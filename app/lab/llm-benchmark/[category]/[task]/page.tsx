import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { SiteNav } from '@/components/site/site-nav'
import { SiteFooter } from '@/components/site/site-footer'
import { Breadcrumb } from '@/components/site/breadcrumb'
import { Reveal } from '@/components/motion/reveal'
import { MdxContent } from '@/components/mdx/mdx-content'
import { JsonLd, SITE_URL, breadcrumbLd } from '@/components/seo/json-ld'
import {
  BENCHMARK_TASKS,
  getCategory,
  getModel,
  getTask,
} from '@/lib/lab/llm-benchmark/registry'
import { resultsForTask, stripOutput } from '@/lib/lab/llm-benchmark/results'
import { getPlugin, pluginTaskCard } from '@/lib/lab/llm-benchmark/plugins'
import { aggregateResults } from '@/lib/lab/llm-benchmark/harness'
import { seoDescription } from '@/lib/seo'
import { loadTaskMdx, loadTaskPostMdx } from '@/lib/lab/llm-benchmark/content'
import { feedbackForTask } from '@/lib/lab/llm-benchmark/feedback'
import { CURATOR_FEEDBACK } from '@/lib/lab/llm-benchmark/feedback-data'
import { Gauge, Clock, DollarSign, Hash, Terminal, Activity } from 'lucide-react'
import Link from 'next/link'
import { BenchmarkDemo } from '@/components/lab/llm-benchmark/demos/demo-registry'
import { BenchmarkNav } from '@/components/lab/llm-benchmark/benchmark-nav'
import { ModelOutputComparison } from '@/components/lab/llm-benchmark/model-output-comparison'
import { GeneratedDemo } from '@/components/lab/llm-benchmark/generated-demo'
import { ScoreBar } from '@/components/lab/llm-benchmark/score-bar'
import { SandboxContract } from '@/components/lab/llm-benchmark/sandbox-contract'
import { RunTraceList } from '@/components/lab/llm-benchmark/run-trace'
import { RelatedRunsPanel } from '@/components/lab/llm-benchmark/related-runs'
import { CuratorNotesPanel } from '@/components/lab/llm-benchmark/curator-note'
import { loadTraceIndex } from '@/lib/lab/llm-benchmark/traces-server'
import { findTraceEntry } from '@/lib/lab/llm-benchmark/traces'
import { formatScore, formatRuntime, formatCost, formatTokens } from '@/components/lab/llm-benchmark/format'
import { modelPath } from '@/lib/lab/llm-benchmark/nav'
import { promptBundleHash } from '@/lib/lab/llm-benchmark/prompt-bundle'

export function generateStaticParams() {
  return BENCHMARK_TASKS.map((task) => ({
    category: task.category,
    task: task.slug,
  }))
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ category: string; task: string }>
}): Promise<Metadata> {
  const { category, task } = await params
  const t = getTask(task)
  const url = `/lab/llm-benchmark/${category}/${task}/`
  const description = t ? seoDescription(`${t.blurb} — ${t.title} in the LLM benchmark.`) : 'LLM benchmark task'
  return {
    title: t ? `${t.title} · LLM Benchmark` : 'LLM Benchmark',
    description,
    alternates: { canonical: url },
    openGraph: {
      type: 'article',
      title: t ? `${t.title} · LLM Benchmark · Ben Ebsworth` : 'LLM Benchmark',
      description,
      url,
      siteName: 'Ben Ebsworth',
      locale: 'en_AU',
      images: [{ url: '/lab/llm-benchmark/opengraph-image.png', width: 1200, height: 630 }],
    },
    twitter: {
      card: 'summary_large_image',
      title: t?.title,
      description: t?.blurb,
      creator: '@benebsworth',
      site: '@benebsworth',
      images: ['/lab/llm-benchmark/opengraph-image.png'],
    },
  }
}

function statusClass(status: string): string {
  return status === 'success'
    ? 'text-emerald-600 dark:text-emerald-400'
    : status === 'timeout'
      ? 'text-amber-600 dark:text-amber-400'
      : 'text-rose-600 dark:text-rose-400'
}

export default async function BenchmarkTaskPage({
  params,
}: {
  params: Promise<{ category: string; task: string }>
}) {
  const { category, task } = await params
  const cat = getCategory(category)
  const t = getTask(task)
  if (!cat || !t || t.category !== category) notFound()

  const body = loadTaskMdx(task)
  const postBody = loadTaskPostMdx(task)
  const results = resultsForTask(t.id)
  const overall = aggregateResults(results)

  // Run traces are matched against the PUBLISHED index (read from the repo at
  // build time), never probed for at runtime: this is a static export, so a
  // record whose sweep logs were never published — every record written before
  // the run log existed — must resolve to "no trace" without a 404.
  // The prompt bundle these results WOULD run under today (prompt + applied
  // sandbox contract + frame prelude). A record stamped with a different one
  // was scored under conditions this page no longer describes, and says so
  // beside the model name. Computed at build time — server component.
  const currentBundle = promptBundleHash(t)

  // Curator ratings for this task (#14) — committed sidecar data, read here
  // (the page is the loader) and handed to the comparison panes as a prop.
  const curatorFeedback = feedbackForTask(CURATOR_FEEDBACK, t.id)

  const traceIndex = loadTraceIndex()
  const traces = results
    .map((result) => ({
      entry: findTraceEntry(traceIndex, result.runLogRef),
      modelName: getModel(result.modelId)?.name ?? result.modelId,
    }))
    .filter((item): item is { entry: NonNullable<typeof item.entry>; modelName: string } =>
      Boolean(item.entry),
    )

  const breadcrumb = breadcrumbLd([
    { name: 'Home', url: `${SITE_URL}/` },
    { name: 'Lab', url: `${SITE_URL}/lab/` },
    { name: 'LLM Benchmark', url: `${SITE_URL}/lab/llm-benchmark/` },
    { name: cat.label, url: `${SITE_URL}/lab/llm-benchmark/${category}/` },
    { name: t.title, url: `${SITE_URL}/lab/llm-benchmark/${category}/${task}/` },
  ])

  const appLd = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: t.title,
    description: t.blurb,
    url: `${SITE_URL}/lab/llm-benchmark/${category}/${task}/`,
    applicationCategory: 'EducationalApplication',
    applicationSubCategory: cat.label,
    operatingSystem: 'Any (browser-based)',
    inLanguage: 'en-AU',
    isAccessibleForFree: true,
    author: { '@type': 'Person', name: 'Ben Ebsworth', url: `${SITE_URL}/about/` },
  }

  return (
    <>
      <JsonLd data={[breadcrumb, appLd]} />
      <SiteNav />
      <main id="main-content" className="mx-auto w-full max-w-6xl px-6 pb-24 sm:px-8">
        <Breadcrumb items={[
            { label: 'Home', href: '/' },
            { label: 'Lab', href: '/lab/' },
            { label: 'LLM Benchmark', href: '/lab/llm-benchmark/' },
            { label: cat.label, href: `/lab/llm-benchmark/${category}/` },
            { label: t.title },
          ]}
        />
        <BenchmarkNav />

        {/* ── Header ──────────────────────────────────────────────────── */}
        <section className="pb-10">
          <Reveal>
            <div className="flex items-center gap-3">
              <span className="font-mono text-2xl" style={{ color: cat.accent }} aria-hidden>
                {cat.glyph}
              </span>
              <span className="font-mono text-xs uppercase tracking-[0.2em] text-muted">
                {cat.label}
              </span>
            </div>
          </Reveal>
          <Reveal delay={80}>
            <h1 className="mt-3 type-h1">{t.title}</h1>
          </Reveal>
          <Reveal delay={160}>
            <p className="mt-4 max-w-prose type-body text-fg/70">{t.blurb}</p>
          </Reveal>
          <Reveal delay={240}>
            <div className="mt-6 flex flex-wrap gap-3 font-mono text-xs text-muted">
              <span className="rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1">
                Runtime: {t.runtimeHint}
              </span>
              <span className="rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1">
                Default iterations: {t.iterationsDefault}
              </span>
              {t.pluginId && (
                <span
                  title={`Contributed by the '${t.pluginId}' plugin`}
                  className="rounded-full border border-[var(--color-project)]/40 bg-[var(--color-project)]/10 px-3 py-1 text-[var(--color-project)]"
                >
                  {getPlugin(t.pluginId)?.name ?? t.pluginId} plugin
                </span>
              )}
            </div>
          </Reveal>
        </section>

        {/* ── Explainer ───────────────────────────────────────────────── */}
        {body && (
          <Reveal delay={320}>
            <article className="mx-auto mb-16 max-w-3xl">
              <MdxContent source={body} />
            </article>
          </Reveal>
        )}

        {/* ── Prompt ───────────────────────────────────────────────────── */}
        <Reveal>
          <div className="mb-10 overflow-hidden rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)]">
            <div className="flex items-center gap-2 border-b border-[var(--color-border)] bg-[var(--color-surface-2)] px-5 py-3 font-mono text-xs uppercase tracking-wider text-muted">
              <Terminal className="h-4 w-4" aria-hidden />
              Prompt
            </div>
            <div className="p-5">
              <p className="whitespace-pre-wrap font-mono text-sm leading-relaxed text-fg/90">
                {t.prompt}
              </p>
              {/* What the model ACTUALLY received: the task prompt plus the
                  applied sandbox contract (global, task-specific, or none). */}
              <SandboxContract task={t} />
            </div>
          </div>
        </Reveal>

        {/* ── Live demo ───────────────────────────────────────────────── */}
        <Reveal delay={80}>
          <div className="mb-16 overflow-hidden rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-1">
            <div className="rounded-lg border border-[var(--color-border)]/60 bg-[var(--color-bg)] p-1">
              <BenchmarkDemo task={t} />
            </div>
          </div>
        </Reveal>

        {/* ── Plugin task card (optional UI extension) ──────────────────── */}
        {(() => {
          const Card = pluginTaskCard(t)
          if (!Card) return null
          return (
            <Reveal delay={100}>
              <div className="mb-16">
                <Card task={t} />
              </div>
            </Reveal>
          )
        })()}

        {/* ── Generated demo ───────────────────────────────────────────── */}
        <Reveal delay={120}>
          {/* scroll-margin so the `#run` deep link (from results-table rows)
              lands below the two sticky nav bars. */}
          <div id="run" className="mb-16 scroll-mt-40">
            <GeneratedDemo task={t} results={results.map(stripOutput)} />
          </div>
        </Reveal>

        {/* ── Results ──────────────────────────────────────────────────── */}
        <section>
          <Reveal>
            <h2 className="type-h2 mb-6 flex items-center gap-3">
              <Activity className="h-6 w-6 text-muted" aria-hidden />
              Results
            </h2>
          </Reveal>

          <Reveal delay={80}>
            <div className="mb-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
              <ResultStat label="Runs" value={overall.count.toString()} icon={<Hash className="h-4 w-4" />} />
              <ResultStat label="Avg score" value={formatScore(overall.avgScore)} icon={<Gauge className="h-4 w-4" />} />
              <ResultStat label="Avg runtime" value={formatRuntime(overall.avgRuntimeMs)} icon={<Clock className="h-4 w-4" />} />
              <ResultStat label="Avg cost" value={formatCost(overall.avgCostUsd)} icon={<DollarSign className="h-4 w-4" />} />
            </div>
          </Reveal>

          <Reveal delay={160}>
            <div className="overflow-x-auto rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)]">
              <table className="w-full min-w-[560px] text-left text-sm">
                <caption className="sr-only">
                  Per-model results for {t.title}: score, status, runtime, tokens, and cost.
                </caption>
                <thead className="bg-[var(--color-surface-2)] font-mono text-xs uppercase tracking-wider text-muted">
                  <tr>
                    <th scope="col" className="px-5 py-3">Model</th>
                    <th scope="col" className="px-5 py-3">Score</th>
                    <th scope="col" className="px-5 py-3 text-right">Status</th>
                    <th scope="col" className="px-5 py-3 text-right">Runtime</th>
                    <th scope="col" className="px-5 py-3 text-right">Tokens in</th>
                    <th scope="col" className="px-5 py-3 text-right">Tokens out</th>
                    <th scope="col" className="px-5 py-3 text-right">Cost</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-border)]">
                  {results
                    .slice()
                    .sort((a, b) => b.score - a.score)
                    .map((result) => {
                      const model = getModel(result.modelId)
                      return (
                        <tr key={result.modelId} className="group relative cursor-pointer transition-colors hover:bg-[var(--color-surface-2)]/50">
                          <td className="whitespace-nowrap px-5 py-3 font-medium">
                            {/* Stretched link: whole row → this model's page. z-[5]
                                covers cell content (score bar); the named link is z-10. */}
                            {model && (
                              <Link
                                href={modelPath(model)}
                                aria-label={`${model.name} — all tasks`}
                                className="absolute inset-0 z-[5]"
                              />
                            )}
                            {model ? (
                              <Link
                                href={modelPath(model)}
                                className="relative z-10 transition-colors hover:text-[var(--color-project)]"
                              >
                                {model.name}
                              </Link>
                            ) : (
                              result.modelId
                            )}
                            {result.source === 'seeded' && (
                              <span className="relative z-10 ml-1.5 font-mono text-[0.75rem] text-muted">· sample</span>
                            )}
                            {/* Stale-bundle marker: shown ONLY when this record
                                names a bundle and it is not the current one. A
                                current-bundle record says nothing — the default
                                is "these numbers describe the prompt above". */}
                            {result.promptBundle && result.promptBundle !== currentBundle && (
                              <span
                                title={`Produced under prompt bundle ${result.promptBundle}; current is ${currentBundle}. The prompt, its sandbox contract, or the frame prelude this artifact is published in has changed since this run.`}
                                className="relative z-10 ml-1.5 font-mono text-[0.75rem] text-muted"
                              >
                                · bundle {result.promptBundle.slice(0, 8)} (stale)
                              </span>
                            )}
                          </td>
                          <td className="px-5 py-3">
                            <ScoreBar score={result.score} width="w-20" />
                          </td>
                          <td className={`whitespace-nowrap px-5 py-3 text-right font-mono ${statusClass(result.status)}`}>
                            {result.status}
                          </td>
                          <td className="whitespace-nowrap px-5 py-3 text-right font-mono">{formatRuntime(result.runtimeMs)}</td>
                          <td className="px-5 py-3 text-right font-mono">{formatTokens(result.tokensIn)}</td>
                          <td className="px-5 py-3 text-right font-mono">{formatTokens(result.tokensOut)}</td>
                          <td className="whitespace-nowrap px-5 py-3 text-right font-mono">{formatCost(result.costUsd)}</td>
                        </tr>
                      )
                    })}
                  {results.length === 0 && (
                    <tr>
                      <td colSpan={7} className="px-5 py-8 text-center text-muted">
                        No results yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </Reveal>

          {/* Run traces — the event log behind the numbers above. Renders
              nothing when no model on this task has a published trace. */}
          {traces.length > 0 && (
            <Reveal delay={200}>
              <div className="mt-8">
                <h3 className="type-h3 mb-1">Iteration traces</h3>
                <p className="mb-4 max-w-prose text-sm text-fg/70">
                  The append-only run log behind each row: the prompt that was sent, every retry,
                  what each iteration emitted, and how the checks scored it.
                </p>
                <RunTraceList items={traces} untracedCount={results.length - traces.length} />
              </div>
            </Reveal>
          )}

          {/* Cross-run references: the runs elsewhere on the board that failed
              the same checks. Renders nothing when no record on this task has
              a failure signature with a neighbour (every text-only task, and
              every clean sweep). */}
          <Reveal delay={220}>
            {/* The panel owns its own top margin so that rendering nothing
                leaves no gap behind. */}
            <RelatedRunsPanel results={results} />
          </Reveal>

          {/* Curator judgment (#14): what the checks cannot score, disclosed as
              one person's opinion. Renders nothing on an unrated task. */}
          <Reveal delay={230}>
            <CuratorNotesPanel
              entries={curatorFeedback}
              modelName={(modelId) => getModel(modelId)?.name ?? modelId}
            />
          </Reveal>

          <Reveal delay={240}>
            <div className="mt-8 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
              <h3 className="type-h3 mb-2">Method notes</h3>
              <p className="text-fg/70">{t.methodNotes}</p>
            </div>
          </Reveal>

          <Reveal delay={280}>
            <div className="mt-16">
              <h2 className="type-h2 mb-6">Generated outputs</h2>
              <ModelOutputComparison
                taskId={t.id}
                results={results.map(stripOutput)}
                taskTitle={t.title}
                feedback={curatorFeedback}
              />
            </div>
          </Reveal>

          {postBody && (
            <Reveal delay={320}>
              <article className="mx-auto mt-16 max-w-3xl">
                <MdxContent source={postBody} />
              </article>
            </Reveal>
          )}
        </section>
      </main>
      <SiteFooter />
    </>
  )
}

function ResultStat({
  label,
  value,
  icon,
}: {
  label: string
  value: string
  icon: React.ReactNode
}) {
  return (
    <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
      <div className="flex items-center gap-2 text-muted">
        {icon}
        <span className="font-mono text-xs uppercase tracking-wider">{label}</span>
      </div>
      <p className="mt-2 font-mono text-xl font-semibold">{value}</p>
    </div>
  )
}
