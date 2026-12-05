import { researchPath, researchReviews } from '@/content/research'
import { getPublishedPosts } from '@/lib/content'
import { getAllChapterParams, getChapter } from '@/lib/study/load'
import { LAB_CONCEPT_GUIDES, LAB_DEMO_EFFECTS, CATEGORIES } from '@/lib/lab/registry'
import { topicFor } from '@/lib/topics'
import { hikes } from '@/content/hiking'
import { BENCHMARK_TASKS, BENCHMARK_MODELS } from '@/lib/lab/llm-benchmark/registry'
import { benchmarkPath, modelIndexPath, taskPath } from '@/lib/lab/llm-benchmark/nav'
export const dynamic = 'force-static'

/**
 * llms.txt — a machine-readable site manifest. The spec is from
 * https://llmstxt.org/ — short version: it's a plain-text file that
 * gives LLMs (and AI crawlers) a curated, terse index of the site.
 *
 * Convention (per llmstxt.org):
 *   - H1 with the site name
 *   - A blockquote with a one-paragraph summary (in the LLM's voice)
 *   - Sections starting with H2
 *   - Each section is a list of `[name](url): description` lines
 *
 * The format is intentionally simple. We are not trying to be clever;
 * the goal is to give an LLM a quick "what is this site" + "what are
 * the canonical URLs" without having to crawl and parse the homepage.
 */
export function GET() {
  const base = 'https://benebsworth.com'
  const posts = getPublishedPosts()
  // Surface the most recent N posts in the manifest; LLM context is
  // precious, and old posts are reachable via /blog/.
  const RECENT_POSTS = 12
  const recent = posts.slice(0, RECENT_POSTS)
  const labsByCategory = CATEGORIES.map((cat) => ({
    ...cat,
    effects: LAB_DEMO_EFFECTS.filter((e) => e.category === cat.key),
  }))

  const lines: string[] = []
  lines.push('# Ben Ebsworth')
  lines.push('')
  lines.push(
    '> Software, platform & hardware engineer based in Melbourne, Australia. ' +
      'Writing on Kubernetes, distributed systems, electrical engineering, ' +
      'signal processing, and AI. The site also hosts an interactive lab of ' +
      'parameterised simulations: each lab is a working canvas-based model ' +
      'with live controls, on a wide range of physics, math, and engineering topics.',
  )
  lines.push('')
  lines.push('A plain-Markdown sibling of every blog post is available at `/blog/<slug>/index.md`.')
  lines.push('')
  lines.push('## Main')
  lines.push('')
  for (const u of [
    { name: 'Home', url: '/', desc: 'Landing page with the latest post and a random lab matrix.' },
    { name: 'Research', url: researchPath(), desc: 'Source-backed literature reviews and proposed experiments.' },
    { name: 'About', url: '/about/', desc: 'Career timeline, talks, skills, certifications.' },
    { name: 'Now', url: '/now/', desc: "What Ben is focused on right now: work, building, learning, writing." },
    { name: 'Uses', url: '/uses/', desc: 'Tools, languages, platform stack and how this site is built.' },
    { name: 'Projects', url: '/projects/', desc: 'Open-source and side projects.' },
    { name: 'Blog', url: '/blog/', desc: 'Long-form writing with interactive figures.' },
    { name: 'Lab', url: '/lab/', desc: '30+ interactive canvas simulations, parameterised.' },
    { name: 'Hiking', url: '/hiking/', desc: 'Long-distance hiking journal, completed and planned multi-day routes with bespoke journey maps.' },
    { name: 'LLM Benchmark', url: '/lab/llm-benchmark/', desc: 'A hands-on coding benchmark comparing frontier LLMs across real generative tasks.' },
  ]) {
    lines.push(`- [${u.name}](${base}${u.url}): ${u.desc}`)
  }
  lines.push('')
  lines.push('## Research reviews', '')
  for (const review of researchReviews) lines.push(`- [${review.title}](${base}${researchPath(review.slug)}): ${review.thesis}`)
  lines.push('')
  lines.push(`## Recent posts (${recent.length} of ${posts.length})`)
  lines.push('')
  for (const p of recent) {
    const t = topicFor(p)
    // Emit the HTML post AND an explicit, machine-readable link to its
    // plain-Markdown sibling (/blog/<slug>/index.md). The prose note above
    // describes the convention; this makes the .md a first-class, followable
    // discovery artifact so AI crawlers don't have to infer the URL pattern.
    lines.push(
      `- [${p.title}](${base}/blog/${p.slug}/) [${t.label}]: ${p.description} — [Markdown](${base}/blog/${p.slug}/index.md)`,
    )
  }
  lines.push('')
  lines.push('## Lab effects (by category)')
  lines.push('')
  for (const cat of labsByCategory) {
    if (cat.effects.length === 0) continue
    lines.push(`### ${cat.label} (${cat.effects.length})`)
    lines.push('')
    for (const e of cat.effects) {
      lines.push(`- [${e.title}](${base}/lab/${e.slug}/): ${e.blurb}`)
    }
    lines.push('')
  }
  if (LAB_CONCEPT_GUIDES.length > 0) {
    lines.push('## Lab concept guides')
    lines.push('')
    for (const e of LAB_CONCEPT_GUIDES) {
      lines.push(`- [${e.title}](${base}/lab/${e.slug}/): ${e.blurb}`)
    }
    lines.push('')
  }
  // Study packets: one flattened-markdown sibling per chapter — packet
  // markers resolved, charts as data tables, quiz + glossary inline.
  const study = getAllChapterParams()
    .map((p) => getChapter(p.volume, p.chapter))
    .filter((l): l is NonNullable<typeof l> => Boolean(l?.packetBody))
  if (study.length) {
    lines.push('## Study — Machine Learning Systems (mlsysbook.ai)')
    lines.push('')
    lines.push(
      'Chapter-by-chapter study packets for the Harvard CS249r book: guided notes, original figures, equations, quizzes and a generated audio overview. ' +
        'Each packet also ships as a flattened plain-Markdown sibling at `/study/<volume>/<chapter>/index.md`.',
    )
    lines.push('')
    for (const l of study) {
      const href = `${base}/study/${l.volume.id}/${l.chapter.slug}/`
      lines.push(`- [${l.chapter.title}](${href}): ${l.volume.title} — [Markdown](${href}index.md)`)
    }
    lines.push('')
  }
  lines.push('## LLM Benchmark')
  lines.push('')
  lines.push(
    `A hands-on coding benchmark comparing ${BENCHMARK_MODELS.length} frontier models ` +
      `across ${BENCHMARK_TASKS.length} real generative tasks (3D physics, games, security, ` +
      `UI, maths, physics, electronics) with live, runnable demos of each model's output.`,
  )
  lines.push('')
  lines.push(`- [Overview](${base}${benchmarkPath()}): The benchmark landing — categories, tasks and the leaderboard.`)
  lines.push(`- [Models](${base}${modelIndexPath()}): Every model measured, with cost and context-window specs.`)
  for (const t of BENCHMARK_TASKS) {
    lines.push(`- [${t.title}](${base}${taskPath(t)}): ${t.blurb}`)
  }
  lines.push('')
  lines.push('## Hiking')
  lines.push('')
  for (const h of hikes) {
    lines.push(`- [${h.name}](${base}/hiking/${h.slug}/): ${h.summary}`)
  }
  lines.push('')
  lines.push('## Feeds')
  lines.push('')
  lines.push('- [RSS feed](https://benebsworth.com/feed.xml)')
  lines.push('- [llms-full.txt](https://benebsworth.com/llms-full.txt): complete text of every post and study packet in one file')
  lines.push('- [Sitemap](https://benebsworth.com/sitemap.xml)')
  lines.push('')
  lines.push('## Contact')
  lines.push('')
  lines.push('- GitHub: https://github.com/castlemilk')
  lines.push('- LinkedIn: https://www.linkedin.com/in/benebsworth/')
  lines.push('- Email: ben.ebsworth@gmail.com')
  lines.push('')
  return new Response(lines.join('\n'), {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  })
}
