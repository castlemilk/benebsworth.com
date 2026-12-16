import { scholStudies } from '@schol/viewer/studies'
import { ScholLive } from './visuals/schol-live'
import { subjects } from './subjects'
import type { ReactNode } from 'react'
import Link from 'next/link'
import { getPublishedPosts } from '@/lib/content'
import { LAB_DEMO_EFFECTS } from '@/lib/lab/registry'
import { Benchmarks } from './visuals/benchmarks'
import { DockerOperations, EngineComparison, EnginePerformance } from './visuals/engine-comparison'
import { dockerFacts } from './visuals/docker-operations'
import { CanarySplit, FoodLabels, PositionSlope, RolloutRisk } from './visuals/comparisons'
import { GraphDiagram, JobTimeline, VmDiagram } from './visuals/paths'
import { BrandSpecimen, SiteGrid, StorageMap } from './visuals/specimens'
import { CuttlefishResults } from './visuals/ci-results'
import { CuttlefishDemo } from './visuals/cuttlefish-demo'
import { BrandResults, SiteResults } from './visuals/collection-results'
import { BrandScreens } from './visuals/brand-screens'
import { LoomLibrary } from './visuals/loom-library'
import { TelesisLive } from './visuals/telesis-live'
import { TelesisChecks } from './visuals/telesis-checks'
import { FlaggrPerformance } from './visuals/flaggr-performance'
import { FlaggrAnalytics } from './visuals/flaggr-analytics'
import { LoomResults, PaprikaResults } from './visuals/engineering-results'
import { PaprikaCompute } from './visuals/paprika-compute'
import { FlagResults, TelesisResults } from './visuals/monitoring-results'
import { MarketResults } from './visuals/market-results'
import { StorageResults } from './visuals/storage-results'
import { FoodResults } from './visuals/food-results'
import styles from './insights.module.css'

type Fact = [value: string, label: string]
type ProjectNotes = {
  field: string
  introduction?: string
  facts: [Fact, Fact, Fact]
  context: string
  title: string
  fullWidth?: boolean
  visual: ReactNode
  comparison?: ReactNode
  featureTitle?: string
  afterFeatures?: ReactNode
  features: [name: string, explanation: string][]
  source?: ReactNode
}

const notes: Record<string, ProjectNotes> = {
  schol: {
    field: subjects['schol'],
    facts: [
      [String(scholStudies.length), 'Anatomy studies'],
      [String(scholStudies.filter(study => study.group === 'Organs').length), 'Organ views'],
      ['120 Hz', 'Foot pressure sampling'],
    ],
    context: 'Live project',
    title: 'Human anatomy',
    fullWidth: true,
    visual: <ScholLive />,
    featureTitle: 'What to try',
    features: [
      ['Follow a smile', 'Choose Head, then Smile. Pause at the widest point and switch to Cutaway to see which muscles lift the cheeks.'],
      ['Isolate a ventricle', 'Open Heart and choose the right ventricle in Details. Use Export to save a transparent PNG or a 3D model.'],
    ],
  },
  micropod: {
    field: subjects['micropod'],
    introduction: 'Run Compose, Testcontainers and local Kubernetes in one warm Linux VM. Give each CI job its own Docker socket without booting a new VM for every job.',
    facts: dockerFacts,
    context: 'Three engines · Apple M5 Max',
    title: 'Container performance',
    visual: <EnginePerformance />,
    comparison: <><DockerOperations /><EngineComparison /></>,
    featureTitle: 'Running CI on a Mac',
    source: <a href="https://castlemilk.github.io/micropod/benchmarks/">Explore all Micropod benchmarks</a>,
    features: [
      ['One Docker socket per CI job', 'Each job gets its own view of the shared engine. In a separate check, a neighbouring job could see neither of the two cluster nodes on Micropod. It could see both on Docker Desktop and OrbStack.'],
      ['A fresh VM from a snapshot', 'Start a dedicated worker from an APFS snapshot. Across five restores, Docker answered its first ping in a median of 10.68 ms.'],
    ],
  },
  paprika: {
    field: subjects['paprika'],
    facts: [['130 apps', 'Local controller benchmark'], ['≈0.18 ms', 'Median reconciliation after tuning'], ['23 ms', 'Fleet query p95 during a burst']],
    featureTitle: 'From Git to live traffic',
    afterFeatures: <><PaprikaCompute /><PaprikaResults /></>,
    context: 'Checkout service · Interactive example',
    title: 'Would you promote this release?',
    visual: <CanarySplit />,
    features: [
      ['Reconcile the application', 'Paprika renders the manifests from Git or Helm, compares them with the live cluster and shows which fields changed. The release records the exact revision under test.'],
      ['Let health checks govern the rollout', 'Shift traffic through Istio or the Gateway API. Paprika checks the workloads and tests the service before the next step. If a check fails, inspect errors and traces in Insights or let a rollback policy restore the previous release.'],
    ],
    source: <a href="https://github.com/paprikacd/paprika/blob/c41018b298301ea028246e45a8da8d7fb34feaeb/docs/guides/canary.md#how-it-works">Read the canary policy</a>,
  },
  cuttlefish: {
    field: subjects['cuttlefish'],
    facts: [['322 ms', '16 container launches on a Mac rig'], ['1.44 s', '16 cached Go jobs on the same rig'], ['55%', 'Less time for 16 offline npm jobs vs GitHub-hosted Docker']],
    comparison: <CuttlefishDemo />,
    featureTitle: 'How fast is a local rig?',
    afterFeatures: <CuttlefishResults />,
    context: 'Measured · Warm workers · ARM64',
    title: 'Local CI vs GitHub Actions',
    visual: <Benchmarks project="cuttlefish" />,
    features: [
      ['The same containers on three workers', 'I ran the same images on Micropod and OrbStack on an M5 Max, then on Docker on a GitHub-hosted Ubuntu runner. All three had four virtual CPUs. The Mac VMs had 4 GiB of memory each and Ubuntu had 15.57 GiB.'],
      ['Where the time goes', 'Micropod finished the small parallel jobs first. GitHub finished the full Go, Node and PostgreSQL pipeline 0.78 seconds sooner. These medians measure work on warm machines, excluding queue time and runner setup.'],
    ],
    source: <a href="https://github.com/castlemilk/micropod/actions/runs/44632524412">Inspect the GitHub Actions run</a>,
  },
  loom: {
    field: subjects['loom'],
    facts: [['25,000', 'Positioned nodes'], ['100,000', 'Links in the same graph'], ['4 calls', 'WebGL draws per console frame']],
    comparison: <><LoomLibrary /><LoomResults /></>,
    context: 'Interactive graph · Loom',
    title: 'Follow a connection',
    visual: <GraphDiagram />,
    features: [
      ['Open one neighbourhood', 'A SQLite database and WebAssembly let the browser fetch the part of the graph you want to explore.'],
      ['Move a large graph', 'The console benchmark measured 72 frames of camera movement over a fixed layout. WebGL rendered each frame in four draw calls.'],
    ],
    source: <a href="https://castlemilk.github.io/loom/studio/?example=blank">Open Loom Studio</a>,
  },
  storagesentry: {
    field: subjects['storagesentry'],
    facts: [['3 views', 'Docker, caches and local models'], ['SHA-256', 'Duplicate file matching'], ['2 totals', 'Bytes selected and space freed']],
    comparison: <StorageResults />,
    context: 'Example · 40 GiB scan',
    title: 'Where the space went',
    visual: <StorageMap />,
    features: [
      ['Trace a build to its owner', 'Open a folder in the treemap to find the repository or worktree that created the files.'],
      ['Review both paths', 'Choose which copy to keep, then review the queue before moving files to the Trash. Check free space separately.'],
    ],
  },
  shorted: {
    field: subjects['shorted'],
    facts: [['June 2010', 'Start of the market archive'], ['Daily', 'Trading day snapshots'], ['755', 'Securities reported on 4 Dec 2026']],
    comparison: <MarketResults />,
    context: 'Illustration · Two fictional companies',
    title: 'Two paths to the same 5%',
    visual: <PositionSlope />,
    features: [
      ['Revisit a trading day', 'Open a market snapshot to compare all reported positions on the date they were held.'],
      ['Follow the move', 'Filter companies in the screener, then open a history to see whether a position rose or fell.'],
    ],
    source: <a href="https://shorted.com.au/market">Browse market snapshots</a>,
  },
  flaggr: {
    field: subjects['flaggr'],
    facts: [['2.60M/s', 'Local Go evaluations · 5% rollout'], ['100 flags', 'Maximum per batch request'], ['5', 'Web Vitals tracked by variant']],
    comparison: <><FlaggrPerformance /><FlaggrAnalytics /></>,
    featureTitle: 'Should the rollout continue?',
    afterFeatures: <FlagResults />,
    context: 'Example · Relative error rate',
    title: 'How a small rollout hides errors',
    visual: <RolloutRisk />,
    features: [
      ['Keep the same shoppers together', 'Flaggr uses a stable targeting key to assign a visitor to a rollout. With the same key, rule and percentage, a shopper keeps the same checkout between visits.'],
      ['Decide when to pause', 'Set limits on errors and latency before sending more traffic. When a limit trips, hold the rollout and inspect the affected variant or roll it back.'],
    ],
    source: <a href="https://flaggr.dev/docs/guides/performance">Explore local and remote evaluation</a>,
  },
  telesis: {
    field: subjects['telesis'],
    facts: [['30 sec', 'Shortest Pro check interval'], ['90 days', 'Pro monitoring history'], ['2 events', 'Job start and finish']],
    comparison: <><TelesisLive /><TelesisChecks /></>,
    featureTitle: 'When the page looks healthy',
    afterFeatures: <TelesisResults />,
    context: 'Example · Scheduled job',
    title: 'Did the job finish?',
    visual: <JobTimeline />,
    features: [
      ['Check the data behind a page', 'A dashboard can return HTTP 200 while yesterday’s data is still on screen. Check the refresh job alongside the page.'],
      ['Trace an incident', 'Read the last browser assertion or job check-in, then route an alert and update the public status page.'],
    ],
    source: <a href="https://telesis.dev/">Try Quick Check on your own URL</a>,
  },
  brandbrain: {
    field: subjects['brandbrain'],
    facts: [['7 variants', 'Logos in the Netflix profile'], ['20 colours', 'Discovered on Patagonia’s site'], ['2 widths', 'Desktop and mobile captures below']],
    featureTitle: 'Start with a name or domain',
    afterFeatures: <><BrandScreens /><BrandResults /></>,
    context: 'Public profiles · 12 Dec 2026',
    title: 'Inside a brand record',
    visual: <BrandSpecimen />,
    features: [
      ['Find the company behind the mark', 'Search by name or paste a domain. BrandBrain brings the canonical domain, industry, logo variants, colours and typefaces together. Switch profiles to see what discovery found on each site.'],
      ['See how the brand works on screen', 'Compare desktop and mobile captures to find the colours used for actions, the type scale and the spacing between components. Export the record as JSON or CSV, or use the API to keep a catalogue up to date.'],
    ],
    source: <a href="https://brandbrain.dev/brands">Explore the BrandBrain directory</a>,
  },
  nutry: {
    field: subjects['nutry'],
    facts: [['11,000+', 'Foods in the original index'], ['60+', 'Nutritional values in the profiler'], ['2 foods', 'Side-by-side comparison']],
    comparison: <FoodResults />,
    context: 'Worked example · FDA fruit data',
    title: 'Fibre at the same serving size',
    visual: <FoodLabels />,
    features: [
      ['Search across sources', 'A single query searches food names across datasets, even with a spelling mistake.'],
      ['Compare like units', 'Mapping the names and units from each source into one record format makes a side-by-side comparison possible.'],
    ],
    source: <a href="https://github.com/castlemilk/nutry/blob/8d77735341c2beed83c2131cc1c84bd2ee9eebf1/README.md">Explore the original Nutry interface</a>,
  },
}

export function projectNotes(slug: string, projectCount: number): ProjectNotes | undefined {
  if (slug !== 'this-site') return notes[slug]
  return {
    field: subjects['this-site'],
    facts: [[String(getPublishedPosts().length), 'Published posts'], [String(LAB_DEMO_EFFECTS.length), 'Interactive lab effects'], [String(projectCount), 'Project pages']],
    context: 'Live layout · Seed 123',
    title: 'How three words fit in 20 cells',
    visual: <SiteGrid />,
    comparison: <SiteResults />,
    features: [
      ['Reproduce a layout', 'Change the grid shape and the same seed gives you a repeatable way to test the navigation on a smaller screen.'],
      ['Explore related ideas', 'The knowledge graph connects articles, interactive experiments and study chapters by subject.'],
    ],
    source: <Link href="/knowledge/">Explore the knowledge graph</Link>,
  }
}

export function ProjectFigure({ context, title, children }: { context: string; title: string; children: ReactNode }) {
  return (
    <figure className={styles.figure} aria-label={title}>
      <figcaption><span>{context}</span>{title}</figcaption>
      {children}
    </figure>
  )
}

export function ProjectInsights({ report }: { report: ProjectNotes }) {
  return (
    <section aria-label="Project highlights">
      {report.fullWidth && (
        <figure className={styles.liveViewer} aria-label={report.title}>
          {report.visual}
        </figure>
      )}
      <dl aria-label="Key figures" className={styles.stats}>
        {report.facts.map(([value, label]) => (
          <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
        ))}
      </dl>
      {report.comparison}
      <div className={report.fullWidth ? styles.liveFeatures : styles.spread}>
        <div className={styles.features}>
          <h2 id="key-features">{report.featureTitle ?? 'Key features'}</h2>
          {report.features.map(([name, explanation]) => (
            <div key={name}><h3>{name}</h3><p>{explanation}</p></div>
          ))}
          {report.source}
        </div>
        {!report.fullWidth && <ProjectFigure title={report.title} context={report.context}>{report.visual}</ProjectFigure>}
      </div>
      {report.afterFeatures}
    </section>
  )
}

export function MicropodArchitecture() {
  return <ProjectFigure context="Architecture · Apple silicon" title="From macOS to Linux"><VmDiagram /></ProjectFigure>
}

export function MicropodTuning() {
  return (
    <ProjectFigure context="Micropod only · Apple M5 Max" title="Measuring the virtual machine">
      <Benchmarks project="micropod" />
    </ProjectFigure>
  )
}
