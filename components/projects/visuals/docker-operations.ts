// Pin each workload to the same revision of the published benchmark archive.
const docs = 'https://github.com/castlemilk/micropod/blob/c74ac95f337e366941f179834f2d196453c319a5/docs/'
const launch = docs + 'benchmarks/2026-11-20/gamma-ci-worker.md#warm-launch-and-exit'
const bridge = docs + 'benchmarks/2026-11-25/phase-b5-hvf-bridge.json'
const output = docs + 'benchmarks/2026-11-26/mounted-ci-gamma.md#single-client-output'
const postgres = docs + 'benchmarks/2026-11-26/testcontainers-ryuk-and-observability.md#executive-summary'
const mounted = docs + 'benchmarks/2026-11-26/phase-b8-virtiofs-notify-and-keep-cache.md#executive-summary'
const cache = docs + 'performance.md#starts-under-churn-with-cache-reader-views-2026-11-29'
const files = docs + 'benchmarks/2026-12-11/conformance-kind-and-engine-perf.json'
const lifecycle = docs + 'performance.md#L527-L553'
const api = docs + 'performance.md#L527-L540'
export const engineReport = docs + 'benchmarks/2026-12-02/kind-engines'

type Operation = {
  name: string
  detail: string
  values: [micropod: number, comparison: number]
  unit: 'ms' | 'µs' | '/s' | 'GiB/s'
  digits: number
  source: string
}

type Suite = {
  label: string
  comparison: 'percentiles' | 'orbstack' | 'docker-desktop' | { newer: string; earlier: string }
  conditions: string
  note: string
  rows: Operation[]
}

const alpine: Operation = {
  name: 'Warm Alpine launch', detail: 'One job, through client exit',
  values: [67, 236], unit: 'ms', digits: 0, source: launch,
}
const throughput: Operation = {
  name: 'docker run --rm', detail: '32 containers, 8 at a time',
  values: [28.81, 17.83], unit: '/s', digits: 2, source: bridge,
}
const published: Operation = {
  name: 'Published port', detail: '32 TCP streams to the Mac',
  values: [11419.8 / 1024, 7559 / 1024], unit: 'GiB/s', digits: 2, source: bridge,
}

export function formatOperation(row: Operation, value: number) {
  return value.toLocaleString('en-AU', { minimumFractionDigits: row.digits, maximumFractionDigits: row.digits })
    + (row.unit === '/s' ? '' : ' ') + row.unit
}

type Fact = [string, string]
export const dockerFacts: [Fact, Fact, Fact] = [
  ['131.35 ms', 'Alpine from create to removal · median on v0.23.3'],
  [formatOperation(throughput, throughput.values[0]), 'Container runs · 62% more per second than OrbStack'],
  ['4.2 GiB', 'Idle node memory · Docker Desktop 6.1 GiB, OrbStack 3.1 GiB'],
]

const launchNote = 'For Alpine, Micropod used “micropod ci run” and OrbStack used “docker run --rm”. The clock started before the command and stopped when the client exited.'

const desktopSuites: Suite[] = [
  {
    label: 'Legacy API', comparison: 'docker-desktop',
    conditions: 'September 2026 · Median of 30 calls per endpoint on the same Mac. This test used Micropod’s earlier Apple container runtime and a warm Docker Desktop engine.',
    note: 'Micropod cached the container and image lists for one second. These timings measure warm API responses. They exclude container startup and image downloads.',
    rows: [
      { name: 'Ping', detail: 'Check engine health', values: [0.3, 1.9], unit: 'ms', digits: 1, source: api },
      { name: 'docker version', detail: 'Read engine version', values: [0.4, 5.4], unit: 'ms', digits: 1, source: api },
      { name: 'docker ps -a', detail: 'Cached container list', values: [0.3, 35.2], unit: 'ms', digits: 1, source: api },
      { name: 'docker images', detail: 'Cached image list', values: [0.3, 153.7], unit: 'ms', digits: 1, source: api },
      { name: 'docker inspect', detail: 'Read container metadata', values: [0.5, 1.8], unit: 'ms', digits: 1, source: api },
      { name: 'docker info', detail: 'Read engine configuration', values: [0.4, 4.6], unit: 'ms', digits: 1, source: api },
      { name: 'docker system df', detail: 'Report disk usage', values: [3, 9003.1], unit: 'ms', digits: 1, source: api },
    ],
  },
  {
    label: 'Legacy lifecycle', comparison: 'docker-desktop',
    conditions: 'September 2026 · Median Docker API timings across ten Alpine lifecycles on a warm M-series Mac. Micropod’s earlier Apple runtime booted a VM for every container.',
    note: 'Docker Desktop started Alpine sooner. Its stop call waited the full two-second grace period, while Micropod stopped the VM immediately. That difference accounts for most of the total gap.',
    rows: [
      { name: 'Create', detail: 'Cached Alpine 3.20', values: [39.2, 45.2], unit: 'ms', digits: 1, source: lifecycle },
      { name: 'Start', detail: 'Start the created container', values: [529, 69.6], unit: 'ms', digits: 1, source: lifecycle },
      { name: 'Exec create', detail: 'Prepare the command', values: [0.9, 2.5], unit: 'ms', digits: 1, source: lifecycle },
      { name: 'Exec start', detail: 'Run the command', values: [73.1, 19.6], unit: 'ms', digits: 1, source: lifecycle },
      { name: 'Logs', detail: 'Read container output', values: [28.3, 4.6], unit: 'ms', digits: 1, source: lifecycle },
      { name: 'Stop', detail: 'Docker waited 2 s for shutdown', values: [72.2, 2083], unit: 'ms', digits: 1, source: lifecycle },
      { name: 'Remove', detail: 'Delete the stopped container', values: [69.5, 26.8], unit: 'ms', digits: 1, source: lifecycle },
      { name: 'Full lifecycle', detail: 'Includes shutdown wait', values: [838, 2252], unit: 'ms', digits: 0, source: lifecycle },
    ],
  },
]

const orbStackSuites: Suite[] = [
  {
    label: 'Run & exec', comparison: 'orbstack',
    conditions: 'Micropod and OrbStack 2.2.5 ran on the same M5 Max with four vCPUs each. Each row compares medians from a separate test in November 2026.',
    note: launchNote,
    rows: [
      throughput, alpine,
      { name: 'docker exec', detail: 'Stream 32 MiB of output', values: [54, 67.2], unit: 'ms', digits: 1, source: output },
      { name: 'Testcontainers', detail: 'All 8 HTTP services ready', values: [956.74, 1502.27], unit: 'ms', digits: 2, source: postgres },
      { name: 'PostgreSQL 16 startup', detail: 'Initialise, run SQL and accept TCP', values: [862.85, 2782.49], unit: 'ms', digits: 2, source: postgres },
      { name: 'docker exec psql', detail: 'Insert and read back a row', values: [9.07, 40.25], unit: 'ms', digits: 2, source: postgres },
      published,
    ],
  },
  {
    label: 'Parallel launch', comparison: 'orbstack',
    conditions: 'Time for the whole batch of warm Alpine containers to finish. Both engines had four vCPUs and 4 GiB of memory on the same M5 Max.',
    note: launchNote + ' Medians cover five alternating rounds on 20 November 2026. OrbStack’s 16-job batches ranged from 1.96 to 17.08 seconds.',
    rows: [
      alpine,
      { name: '4 jobs', detail: 'All clients exited', values: [114, 659], unit: 'ms', digits: 0, source: launch },
      { name: '8 jobs', detail: 'All clients exited', values: [167, 1878], unit: 'ms', digits: 0, source: launch },
      { name: '16 jobs', detail: 'All clients exited', values: [322, 2746], unit: 'ms', digits: 0, source: launch },
    ],
  },
  {
    label: 'Network', comparison: 'orbstack',
    conditions: 'Both engines used bridge networking on the same M5 Max. The test measured bulk transfers and the time a new request took while the port was busy.',
    note: 'Medians of three rounds on 25 November 2026. OrbStack served the median request sooner. Micropod had lower latency at the 95th and 99th percentiles.',
    rows: [
      published,
      { name: 'Container to container', detail: '6 GiB over 32 streams', values: [24200.5 / 1024, 22308.5 / 1024], unit: 'GiB/s', digits: 2, source: bridge },
      { name: 'New request · p50', detail: 'Median under load', values: [3.168, 2.728], unit: 'ms', digits: 3, source: bridge },
      { name: 'New request · p95', detail: '95th percentile under load', values: [4.094, 5.493], unit: 'ms', digits: 3, source: bridge },
      { name: 'New request · p99', detail: '99th percentile under load', values: [5.959, 8.006], unit: 'ms', digits: 3, source: bridge },
    ],
  },
  {
    label: 'Mounted files', comparison: 'orbstack',
    conditions: 'Micropod and OrbStack used the same 1,317-file Go checkout mounted from the Mac. The five rounds ran in a fixed order on an M5 Max.',
    note: 'Micropod listed directories faster and finished the warm Git, build and test sequence 149 ms sooner. OrbStack was quicker to open, read and close a single 16 KiB file.',
    rows: [
      { name: 'Warm checkout', detail: 'Git, build and test together', values: [515.85, 664.83], unit: 'ms', digits: 2, source: mounted },
      { name: 'git status', detail: 'Warm checkout', values: [59.64, 64.81], unit: 'ms', digits: 2, source: mounted },
      { name: 'go build', detail: 'Warm build cache', values: [269.10, 352.84], unit: 'ms', digits: 2, source: mounted },
      { name: 'go test', detail: 'Warm test cache', values: [187.22, 243.81], unit: 'ms', digits: 2, source: mounted },
      { name: 'Parallel Git', detail: '8 simultaneous checks', values: [133.04, 169.14], unit: 'ms', digits: 2, source: mounted },
      { name: 'Directory listing', detail: 'Read 100 entries', values: [6.98, 77.28], unit: 'µs', digits: 2, source: mounted },
      { name: 'File metadata', detail: 'Warm lstat after 100 ms', values: [1.33, 6.44], unit: 'µs', digits: 2, source: mounted },
      { name: 'Read 16 KiB', detail: 'Open, read and close', values: [11.42, 8.88], unit: 'µs', digits: 2, source: mounted },
    ],
  },
]

const buildSuites: Suite[] = [
  {
    label: 'Container start', comparison: { newer: '2837009c9', earlier: '2fdda7d27' },
    conditions: 'Two Micropod builds, before and after changes to cache mounts. Each run started 2,000 Alpine containers, 16 at a time, alongside 16 long-running cache readers.',
    note: 'Medians of three runs on 29 November 2026 with 8 vCPUs and 16 GiB. The newer build detached cache mounts after startup. The gains varied with concurrency and cache use.',
    rows: [
      { name: 'Container starts', detail: 'With cache mounts enabled', values: [61.4, 41.9], unit: '/s', digits: 1, source: cache },
      { name: 'POST /start · p50', detail: 'Median start call', values: [110, 126], unit: 'ms', digits: 0, source: cache },
      { name: 'POST /start · p95', detail: '95th percentile start call', values: [260, 731], unit: 'ms', digits: 0, source: cache },
      { name: 'Full run · p50', detail: 'Create to removal', values: [204, 268], unit: 'ms', digits: 0, source: cache },
      { name: 'Full run · p95', detail: 'Create to removal', values: [550, 1168], unit: 'ms', digits: 0, source: cache },
    ],
  },
  {
    label: 'Images & files', comparison: { newer: '17dbaf64d', earlier: '3327716f9' },
    conditions: 'Two Micropod release builds on the same M5 Max with 8 vCPUs and 16 GiB. Each operation ran once per build on 11 December 2026.',
    note: 'Saving the image took about 400 ms less in the newer build. Loading it took about 77 ms longer. These single runs give an indication of cost, with no estimate of variability.',
    rows: [
      { name: 'docker save', detail: 'Export a 64 MiB image', values: [88.43, 487.66], unit: 'ms', digits: 2, source: files },
      { name: 'docker load', detail: 'Import a 64 MiB image', values: [420.45, 343.47], unit: 'ms', digits: 2, source: files },
      { name: 'docker cp · out', detail: '32 MiB from the container', values: [38.83, 56.2], unit: 'ms', digits: 2, source: files },
      { name: 'docker cp · in', detail: '32 MiB into the container', values: [97.27, 105.82], unit: 'ms', digits: 2, source: files },
    ],
  },
]

const december = 'https://github.com/castlemilk/micropod/blob/8930cd8ed3d347907106897ef44b2ce7dcb747bf/docs/benchmarks/2026-12-12/wave1-wave2-docker-lifecycle-and-engine.json'
const releases = { newer: 'v0.23.3', earlier: 'v0.23.2' }
const rig = '12 December 2026 · Apple M5 Max running live CI, 16 vCPUs and 47 GiB of guest memory. '
const load = 'One-minute host load fell from 80.94 to 36.79 between runs, so the timings include changes in CI traffic.'

function timing(name: string, detail: string, first: number, second: number, digits = 2): Operation {
  return { name, detail, values: [first, second], unit: 'ms', digits, source: december }
}

const latestSuites: Suite[] = [
  {
    label: 'Lifecycle', comparison: 'percentiles',
    conditions: rig + 'Ten Alpine 3.20 containers on Micropod v0.23.3, each with a SIGTERM handler and two seconds to exit.',
    note: 'The full timer includes running a command, reading logs and cleaning up. Each phase has its own median. With ten samples the reported 95th percentile is the slowest observation.',
    rows: [
      timing('Full lifecycle', 'Create through removal', 131.35, 172.62),
      timing('Create', 'Cached Alpine image', 2.18, 4.47),
      timing('Start', 'Start the container', 53.59, 85.50),
      timing('Exec create', 'Prepare the command', 0.49, 0.69),
      timing('Exec start', 'Run the command', 4.57, 7.88),
      timing('Logs', 'Read output', 0.59, 2.45),
      timing('Stop', 'Graceful exit', 64.56, 105.64),
      timing('Remove', 'Delete the container', 2.29, 2.84),
    ],
  },
  {
    label: 'Docker API', comparison: releases,
    conditions: rig + 'Median of 30 requests per endpoint over a persistent Docker socket.',
    note: load,
    rows: [
      timing('Ping', 'Check engine health', 0.34, 0.45),
      timing('docker version', 'Read engine version', 0.27, 0.43),
      timing('docker info', 'Read configuration', 0.28, 2.13),
      timing('docker ps -a', 'List containers', 0.40, 0.91),
      timing('docker images', 'List 39 images', 3.43, 6.12),
      timing('docker inspect', 'Read container metadata', 0.45, 1.27),
      timing('docker volume ls', 'List volumes', 0.48, 1.14),
    ],
  },
  {
    label: 'Disk & network', comparison: releases,
    conditions: rig + 'Median of five warm disk reports or ten create and delete calls per operation.',
    note: 'Micropod reuses sizes for idle volumes and checks container filesystems in parallel. ' + load,
    rows: [
      timing('docker system df', 'Full disk report', 139.94, 1873.76),
      timing('Containers', 'Writable layers only', 122.03, 1621.19),
      timing('Volumes', 'Volume usage only', 0.80, 174.12),
      timing('Create volume', 'New data volume', 4.57, 12.89),
      timing('Delete volume', 'Remove data volume', 3.25, 20.42),
      timing('Create network', 'New network', 4.62, 38.12),
      timing('Delete network', 'Remove network', 28.93, 49.67),
    ],
  },
  {
    label: '10 workers', comparison: releases,
    conditions: rig + 'Wall time for all ten concurrent operations to finish. Each batch completed without errors.',
    note: 'The lifecycle batch used an immediate stop. The single-container test allowed two seconds for shutdown. ' + load,
    rows: [
      timing('Full lifecycle', 'Zero shutdown grace', 635.5, 1653.6, 1),
      timing('Run and remove', 'Alpine running true', 572.2, 1306.0, 1),
      timing('Volume', 'Create and remove', 19.2, 53.0, 1),
      timing('Container', 'Create and remove', 30.2, 83.7, 1),
    ],
  },
]

export const dockerGroups = [
  { label: 'Micropod · December 2026', suites: latestSuites },
  { label: 'vs OrbStack', suites: orbStackSuites },
  { label: 'Desktop · Sep 2026', suites: desktopSuites },
  { label: 'Micropod builds', suites: buildSuites },
]
