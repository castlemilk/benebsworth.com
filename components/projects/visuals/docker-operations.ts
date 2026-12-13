const archive = 'https://github.com/castlemilk/micropod/blob/7f9c1d6025d3cc8f5506980732b56e84c4334c89/docs/'
export const engineReport = archive + 'benchmarks/2026-12-02/kind-engines'
export const apiReport = archive + 'benchmarks/2026-12-12/wave1-wave2-docker-lifecycle-and-engine.json'
export const releaseNotes = 'https://github.com/castlemilk/micropod/releases/tag/v0.23.4'

type Fact = [string, string]
export const dockerFacts: [Fact, Fact, Fact] = [
  ['1.40 s', 'Docker-in-Docker · Docker Desktop 1.58 s, OrbStack 1.44 s'],
  ['25.16 s', 'First pod in CI · Docker Desktop 25.42 s, OrbStack 27.75 s'],
  ['635.5 ms', '10 concurrent lifecycles · Docker Desktop reference 2,620 ms'],
]

type Suite = {
  label: string
  conditions: string
  rows: [operation: string, detail: string, micropodMs: number, desktopMs: number, lowerMs?: number][]
}

// Only show operations with a Docker Desktop reference in the same report.
// The lifecycle reference ran sleep with a two-second stop timeout.
export const suites: Suite[] = [
  {
    label: 'v0.23.4 highlights',
    conditions: 'The release notes combine Alpine 3.20 runs with different shutdown settings. Start shows the range of reported medians. The batch measures wall time for all ten containers with immediate shutdown on Micropod.',
    rows: [
      ['Create', 'Container metadata', 2.02, 45.2],
      ['Start', 'Across test variants', 53.59, 69.6, 28.15],
      ['Exec create', 'Prepare a command', 0.49, 2.5],
      ['Exec start', 'Run the command', 4.57, 19.6],
      ['Logs', 'Read output', 0.58, 4.6],
      ['Remove', 'Delete the container', 2.29, 26.8],
      ['10 concurrent lifecycles', 'Entire batch', 635.5, 2620],
    ],
  },
  {
    label: 'Docker API',
    conditions: 'Median of 30 calls per endpoint on Micropod, or five warm calls for disk usage. These times exclude CLI startup.',
    rows: [
      ['Ping', 'Check engine health', 0.34, 1.9],
      ['docker version', 'Read engine version', 0.27, 5.4],
      ['docker info', 'Read configuration', 0.28, 4.6],
      ['docker ps -a', 'List containers', 0.40, 35.2],
      ['docker images', 'List images', 3.43, 153.7],
      ['docker inspect', 'Read container metadata', 0.45, 1.8],
      ['docker system df', 'Warm disk report', 139.94, 9003.1],
    ],
  },
  {
    label: 'Lifecycle',
    conditions: 'Alpine 3.20 running sleep with a two-second stop timeout on both engines. Micropod medians cover three runs. Docker Desktop medians cover ten.',
    rows: [
      ['Create', 'Cached Alpine image', 1.93, 45.2],
      ['Start', 'Start the container', 28.15, 69.6],
      ['Exec create', 'Prepare a command', 0.40, 2.5],
      ['Exec start', 'Run the command', 4.55, 19.6],
      ['Logs', 'Read output', 0.53, 4.6],
      ['Stop', 'Includes shutdown wait', 2228.78, 2083],
      ['Remove', 'Delete the container', 2.48, 26.8],
      ['Full lifecycle', 'Create through removal', 2266.56, 2252],
    ],
  },
]
