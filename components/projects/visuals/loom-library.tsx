import { Fragment } from 'react'
import Link from 'next/link'
import { ArrowUpRight, BookOpen, Network } from 'lucide-react'
import type { KGNode } from '@/lib/knowledge/graph'
import { loadKnowledgeLibrary } from '@/lib/knowledge/library'
import styles from './loom-library.module.css'

const topics = ['feedback', 'waves', 'neural-networks']
const count = new Intl.NumberFormat('en-AU')

function DocumentLink({ node }: { node: KGNode }) {
  return (
    <Link className={styles.document} href={node.href!} prefetch={false}>
      {node.thumbnail
        ? <img className={styles.thumbnail} alt="" width={108} height={72} loading="lazy" src={node.thumbnail} />
        : <span className={styles.thumbnail}><BookOpen size={26} aria-hidden="true" /></span>}
      <span>
        <small>{node.kind === 'blog' ? 'Blog post' : node.kind} <ArrowUpRight size={14} aria-hidden="true" /></small>
        <strong>{node.label}</strong>
      </span>
    </Link>
  )
}

// Use the same published graph as /knowledge/. Only render the selected
// neighbourhoods here, keeping the console and its search index off this page.
export function LoomLibrary() {
  const graph = loadKnowledgeLibrary()
  const nodes = new Map(graph.nodes.map(node => [node.id, node]))
  const views = topics.flatMap(key => {
    // A matching glossary entry takes precedence over a tag in the graph.
    const hub = nodes.get('concept:' + key) ?? nodes.get('tag:' + key)
    if (!hub) return []
    const ids = new Set(graph.edges.filter(edge => edge.target === hub.id).map(edge => edge.source))
    const linked = [...ids].map(id => nodes.get(id)).filter((node): node is KGNode => Boolean(node?.href))
    const article = linked.find(node => node.kind === 'blog')
    const related = linked.filter(node => node.kind === 'lab' || node.kind === 'study').slice(0, 2)
    if (!article || related.length !== 2) return []
    const label = hub.label.replaceAll('-', ' ').replace(/^./, first => first.toUpperCase())
    return [{ key, label, hub, article, related }]
  })

  return (
    <section className={styles.library} aria-labelledby="blog-knowledge">
      <header>
        <div>
          <p className={styles.kicker}>{count.format(nodes.size)} nodes · {count.format(graph.edges.length)} connections</p>
          <h2 id="blog-knowledge">The blog’s knowledge graph</h2>
        </div>
        <Link href="/knowledge/" prefetch={false}>Explore the full graph <ArrowUpRight size={17} aria-hidden="true" /></Link>
      </header>
      <p className={styles.intro}>
        I use Loom to index my writing, Lab experiments and study notes. It powers search and reading previews in the graph.
        Pick a topic to see where a blog post leads.
      </p>
      <div className={styles.picker} role="group" aria-label="Explore a topic">
        {views.map(({ key, label, hub, article, related }, index) => {
          const id = 'loom-' + key
          return (
            <Fragment key={key}>
              <input type="radio" id={id} name="loom-topic" value={key} defaultChecked={index === 0} aria-controls={id + '-map'} />
              <label htmlFor={id}>{label}</label>
              <div className={styles.map} role="group" id={id + '-map'} aria-label={label + ' connections'}>
                <DocumentLink node={article} />
                <span className={styles.edge} aria-hidden="true" />
                <Link className={styles.hub} prefetch={false} href={'/knowledge/#' + new URLSearchParams({ node: hub.id })}
                  aria-label={'Open ' + label + ' in the knowledge graph'}>
                  <Network size={22} aria-hidden="true" />
                  <strong>{label}</strong>
                  <span>Open in graph <ArrowUpRight size={14} aria-hidden="true" /></span>
                </Link>
                <svg className={styles.fork} aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none">
                  <path d="M0 50 C48 50 52 25 100 25 M0 50 C48 50 52 75 100 75" vectorEffect="non-scaling-stroke" />
                </svg>
                <div className={styles.related}>
                  {related.map(node => <DocumentLink key={node.id} node={node} />)}
                </div>
              </div>
            </Fragment>
          )
        })}
      </div>
    </section>
  )
}
