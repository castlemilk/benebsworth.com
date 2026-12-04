import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import path from 'node:path'
import { createProcessor } from '@mdx-js/mdx'
import matter from 'gray-matter'
import remarkGfm from 'remark-gfm'
import remarkMath from 'remark-math'
import remarkParse from 'remark-parse'
import { unified } from 'unified'
import type { KnowledgeBlock, KnowledgeDocument } from 'loom-core/knowledge-index'
import { getPublishedPosts } from '@/lib/content'
import { labPosterFor } from '@/lib/lab/posters'
import { LAB_EFFECTS } from '@/lib/lab/registry'
import { getCourse } from '@/lib/study/load'
import type { KnowledgeGraph } from './graph'

type SyntaxNode = {
  type: string
  value?: string
  url?: string
  alt?: string
  identifier?: string
  name?: string
  attributes?: { name?: string; value?: unknown }[]
  children?: SyntaxNode[]
}

const mdx = createProcessor({ remarkPlugins: [remarkGfm, remarkMath] })
const markdown = unified().use(remarkParse).use(remarkGfm).use(remarkMath)
const ignored = new Set(['html', 'mdxjsEsm', 'mdxFlowExpression', 'mdxTextExpression', 'definition'])
const inline = (node: SyntaxNode): string => {
  if (ignored.has(node.type) || node.type.startsWith('mdxJsx')) return ''
  if (node.type === 'image' || node.type === 'imageReference') return node.alt ?? ''
  if (node.type === 'break') return ' '
  return node.value ?? node.children?.map(inline).join('') ?? ''
}

export function extractKnowledgeBody(body: string, format: 'md' | 'mdx' = 'mdx') {
  const tree = (format === 'mdx' ? mdx : markdown).parse(body) as SyntaxNode
  const blocks: KnowledgeBlock[] = []
  const images: string[] = []
  const definitions = new Map<string, string>()

  const collect = (node: SyntaxNode) => {
    if (node.type === 'definition' && node.identifier && node.url) definitions.set(node.identifier, node.url)
    node.children?.forEach(collect)
  }
  const collectImages = (node: SyntaxNode) => {
    if (node.type === 'image' && node.url) images.push(node.url)
    if (node.type === 'imageReference' && node.identifier) {
      const url = definitions.get(node.identifier)
      if (url) images.push(url)
    }
    if (node.type.startsWith('mdxJsx') && ['img', 'Image', 'Figure'].includes(node.name ?? '')) {
      const source = node.attributes?.find(attribute => attribute.name === 'src')?.value
      if (typeof source === 'string') images.push(source)
    }
    node.children?.forEach(collectImages)
  }
  const visit = (node: SyntaxNode, listItem = false) => {
    if (ignored.has(node.type)) return
    const kind = node.type === 'heading' || node.type === 'code' ? node.type
      : node.type === 'paragraph' || node.type === 'tableRow' || node.type === 'math'
        ? listItem ? 'list-item' : 'paragraph' : undefined
    if (kind) {
      // Image captions stay with the source figure. The preview uses its image as cover art.
      if (node.type === 'paragraph' && node.children?.every(child => child.type === 'image' || child.type === 'imageReference')) return
      const source = node.type === 'tableRow' ? node.children?.map(inline).join(' · ') ?? '' : inline(node)
      const text = (kind === 'code' ? source : source.replace(/\s+/gu, ' ')).trim()
      if (text) blocks.push({ kind, text })
      return
    }
    node.children?.forEach(child => visit(child, node.type === 'listItem'))
  }
  collect(tree)
  collectImages(tree)
  visit(tree)
  return { blocks, images }
}

function localThumbnail(href: string, candidates: (string | undefined)[]): string | undefined {
  const origin = 'https://knowledge.invalid'
  for (const candidate of candidates) {
    if (!candidate) continue
    try {
      const url = new URL(candidate, origin + href)
      if (url.origin !== origin || !/\.(?:svg|webp|avif|png|jpe?g|gif)$/i.test(url.pathname)) continue
      const localPath = decodeURIComponent(url.pathname)
      if (localPath.includes('\\') || localPath.includes('\0') || localPath.split('/').includes('..')) continue
      if (statSync(path.join(process.cwd(), 'public', localPath), { throwIfNoEntry: false })?.isFile()) return url.pathname
    } catch (error) {
      if (!(error instanceof TypeError || error instanceof URIError)) throw error
    }
  }
}

function documentFromBody(
  metadata: Omit<KnowledgeDocument, 'blocks' | 'thumbnail'>,
  body: string,
  preferredImage: string | undefined,
  format: 'md' | 'mdx',
): KnowledgeDocument {
  try {
    const { blocks, images } = extractKnowledgeBody(body, format)
    return { ...metadata, blocks, thumbnail: localThumbnail(metadata.href, [preferredImage, ...images]) }
  } catch (error) {
    throw new Error(`Could not extract knowledge document ${metadata.id}`, { cause: error })
  }
}

export function loadKnowledgeDocuments(graph: KnowledgeGraph): KnowledgeDocument[] {
  const nodes = new Map(graph.nodes.map(node => [node.id, node]))
  const posts = getPublishedPosts().map(post => documentFromBody({
    id: `blog:${post.slug}`, kind: 'blog', href: `/blog/${post.slug}/`,
    title: post.title, keywords: post.tags, summary: post.description,
  }, post.body, post.heroImage, 'mdx'))

  const chapterRoot = process.env.NODE_ENV === 'development' && process.env.MLSYS_PREVIEW_ROOT
    ? process.env.MLSYS_PREVIEW_ROOT : 'study/mlsys'
  const chapters = getCourse().volumes.flatMap(volume => volume.chapters.flatMap(chapter => {
    const node = nodes.get(`study:${volume.id}/${chapter.slug}`)
    if (!node?.href) return []
    const source = matter(readFileSync(path.join(chapterRoot, volume.id, chapter.slug, 'packet.md'), 'utf8'))
    return [documentFromBody({
      id: node.id, kind: 'study', href: node.href, title: node.label,
      summary: typeof source.data.description === 'string' ? source.data.description : undefined,
    }, source.content, `${node.href}cover.webp`, 'md')]
  }))

  const notes = readdirSync('study/research', { withFileTypes: true }).flatMap(entry => {
    const { name: slug } = entry
    const sourcePath = `study/research/${slug}/packet.md`
    if (!entry.isDirectory() || !existsSync(sourcePath) || !existsSync(`app/study/research/${slug}/page.tsx`)) return []
    const source = matter(readFileSync(sourcePath, 'utf8'))
    const title = source.content.match(/^# (.+)$/m)?.[1] ?? slug
    return [documentFromBody({
      id: `study:research/${slug}`, kind: 'study', href: `/study/research/${slug}/`, title,
    }, source.content, undefined, 'md')]
  })

  const labs = LAB_EFFECTS.map(effect => {
    const source = `content/lab/${effect.slug}.mdx`
    return documentFromBody({
      id: `lab:${effect.slug}`, kind: 'lab', href: `/lab/${effect.slug}/`,
      title: effect.title, summary: effect.blurb, keywords: [effect.category, ...effect.tags],
    }, existsSync(source) ? matter(readFileSync(source, 'utf8')).content : '', labPosterFor(effect.slug), 'mdx')
  })
  return [...posts, ...chapters, ...notes, ...labs].sort((a, b) => a.id < b.id ? -1 : 1)
}
