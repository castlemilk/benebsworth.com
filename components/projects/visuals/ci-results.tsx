import { Bars, ProjectExplorer } from './project-explorer'

const report = 'https://github.com/castlemilk/micropod/blob/c74ac95f337e366941f179834f2d196453c319a5/docs/benchmarks/2026-11-20/full-ci.md'
const micropod = '/projects/micropod.png'
const orbstack = '/projects/orbstack.png'

// Wall time in seconds for the entire warm batch, including dispatch and cleanup.
// Preparation of the reusable suite is outside the warm batch timer.
const batches = [
  { jobs: 32, source: 6.168, prepared: 0.586, orbSource: 12.972, orbPrepared: 4.172 },
  { jobs: 16, source: 3.225, prepared: 0.255, orbSource: 6.639, orbPrepared: 2.973 },
  { jobs: 1, source: 0.652, prepared: 0.051, orbSource: 0.876, orbPrepared: 0.283 },
] as const

export function CuttlefishResults() {
  const views = batches.map(({ jobs, source, prepared, orbSource, orbPrepared }) => ({
    label: jobs === 1 ? '1 job' : jobs + ' jobs',
    title: 'Time to finish the whole Go batch',
    graphic: <Bars digits={3} unit=" s" highlight={1} rows={[
      ['Micropod · from source', source, '/projects/micropod/', micropod],
      ['Micropod · prepared', prepared, undefined, micropod],
      ['OrbStack · from source', orbSource, 'https://orbstack.dev/', orbstack],
      ['OrbStack · prepared', orbPrepared, undefined, orbstack],
    ]} />,
    value: (source - prepared).toFixed(3) + ' s',
    caption: 'saved by reusing the build on Micropod',
    explanation: 'The prepared jobs reuse compiled binaries and still run all seven tests in fresh workspaces. These warm timings exclude the initial build. Both engines had four vCPUs and 4 GiB on the same Mac.',
    source: ['Read the three-round benchmark', report + '#concurrent-go-ci'] as const,
  }))
  return <ProjectExplorer id="ci-performance" title="Build once, run in parallel"
    context="Warm revision · Apple M5 Max" views={views} />
}
