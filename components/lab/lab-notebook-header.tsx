import Link from 'next/link'
import { ArrowUpRight, ArrowDown } from 'lucide-react'
import { LabCard } from './lab-card'
import { CategoryIcon } from './category-icon'

const tools = [
  { href: '/lab/llm-benchmark/', title: 'LLM Benchmark', detail: 'Code, reasoning & UI tasks' },
  { href: '/lab/harness-eval/', title: 'Harness Eval', detail: 'Fast, deep & hard suites' },
  { href: '/lab/cost-dashboard/', title: 'Cost & Model Dashboard', detail: 'Tokens, budgets & duration' },
  { href: '/lab/carbon/', title: 'Carbon Capture Research', detail: 'Cited pathways & trade-offs' },
]

export function LabNotebookHeader() {
  return (
    <section className="lab-notebook-opening" aria-labelledby="lab-heading">
      <header className="lab-notebook-title">
        <h1 id="lab-heading">Ideas you can<br /><em>put your hands on.</em></h1>
        <p className="lab-notebook-intro">Try combining two waves, tuning a circuit or comparing language models. Each experiment includes the controls and the maths behind it.</p>
      </header>
      <div className="lab-notebook-desk">
        <Link href="/lab/wave-superposition/" prefetch={false} className="lab-notebook-feature">
          <div className="lab-notebook-feature-meta"><span>Start exploring</span><span className="lab-notebook-topic"><CategoryIcon category="physics" fallback="" /> Physics</span></div>
          <p className="lab-notebook-note">Open this. Change a wave.<svg aria-hidden="true" viewBox="0 0 64 48"><path d="M4 5 C46 2 54 16 43 41 M35 32 L43 42 L53 35" /></svg></p>
          <LabCard slug="wave-superposition" priority />
          <div className="lab-notebook-feature-caption"><h2>Wave Superposition</h2><ArrowUpRight aria-hidden="true" size={18} /></div>
          <p>Adjust the frequency of one wave and watch the beats move through the sum.</p>
        </Link>
        <aside className="lab-notebook-index" aria-labelledby="lab-tools-heading">
          <h2 id="lab-tools-heading">Research &amp; tools</h2>
          <ol>{tools.map((tool, index) => <li key={tool.href}><Link href={tool.href} prefetch={false}><span className="lab-notebook-number" aria-hidden="true">0{index + 1}</span><span><strong>{tool.title}</strong><small>{tool.detail}</small></span><ArrowUpRight aria-hidden="true" size={18} /></Link></li>)}</ol>
          <a className="lab-notebook-browse" href="#experiment-index">Browse the experiment index <ArrowDown aria-hidden="true" size={16} /></a>
        </aside>
      </div>
    </section>
  )
}
