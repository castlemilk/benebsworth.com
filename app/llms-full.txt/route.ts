import fs from 'node:fs'
import path from 'node:path'
import { getPublishedPosts } from '@/lib/content'
import { getCourse } from '@/lib/study/load'

export const dynamic = 'force-static'

const SITE = 'https://benebsworth.com'

/**
 * llms-full.txt — the companion to llms.txt carrying the site's full text in
 * one response, so an agent can ingest everything in a single fetch instead
 * of crawling. Built from the same markdown the `.md` siblings serve (blog)
 * and the packet sources (study), in stable order: posts newest-first, then
 * study volumes in course order.
 */
export function GET() {
  const parts: string[] = [
    '# benebsworth.com — full content',
    '',
    '> Complete text of the blog and the Machine Learning Systems study corpus.',
    `> Canonical index with links: ${SITE}/llms.txt`,
    '',
  ]

  for (const post of getPublishedPosts()) {
    const mdPath = path.join(process.cwd(), 'public', 'blog', post.slug, 'index.md')
    if (!fs.existsSync(mdPath)) continue
    const body = fs.readFileSync(mdPath, 'utf8').trim()
    parts.push('', `---`, '', `## [post] ${post.title}`, '', `URL: ${SITE}/blog/${post.slug}/`, '', body)
  }

  for (const vol of getCourse().volumes) {
    for (const ch of vol.chapters) {
      if (!ch.hasPacket) continue
      const packetPath = path.join(process.cwd(), 'study', 'mlsys', vol.id, ch.slug, 'packet.md')
      if (!fs.existsSync(packetPath)) continue
      const raw = fs.readFileSync(packetPath, 'utf8')
      // Strip frontmatter; the body is already plain markdown.
      const body = raw.replace(/^---\n[\s\S]*?\n---\n/, '').trim()
      parts.push('', `---`, '', `## [study ${vol.id}] ${ch.title}`, '', `URL: ${SITE}/study/${vol.id}/${ch.slug}/`, '', body)
    }
  }

  return new Response(parts.join('\n'), {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  })
}
