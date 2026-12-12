// December 2, 2026, kind-engines.json (engineReport). Each row uses
// the reported median for the whole operation, never a sum of medians.
type Trial = {
  label: string
  conditions: string
  result: string
  rows: {
    name: string
    detail: string
    seconds: [micropod: number, desktop: number, orbstack: number]
  }[]
}

export const trials: Trial[] = [
  {
    label: 'Docker-in-Docker',
    conditions: 'Run a nested Docker 28 daemon, load Alpine and run it to completion. Medians from 19 interleaved rounds.',
    result: 'Micropod finished before Docker Desktop in 13 of 19 rounds and before OrbStack in 11. OrbStack started the daemon and loaded Alpine fastest. Cleanup was timed separately.',
    rows: [
      { name: 'Full workflow', detail: 'Launch to Alpine exit', seconds: [1.40, 1.58, 1.44] },
      { name: 'Start Docker', detail: 'Wait for docker info', seconds: [1.12, 1.22, 1.10] },
      { name: 'docker load', detail: 'Import the Alpine image', seconds: [0.10, 0.13, 0.08] },
      { name: 'docker run --rm', detail: 'Run Alpine inside Docker', seconds: [0.17, 0.17, 0.22] },
      { name: 'docker rm -f -v', detail: 'Remove the outer daemon', seconds: [0.05, 0.09, 0.15] },
    ],
  },
  {
    label: 'CI job',
    conditions: 'Run a one-node Kubernetes cluster inside a CI container. Medians from 11 interleaved rounds.',
    result: 'Micropod reached the first running pod before OrbStack in 9 of 11 rounds and before Docker Desktop in 6. The 260 ms gap with Docker Desktop was small compared with the variation between runs.',
    rows: [
      { name: 'First pod', detail: 'Create to pod Running', seconds: [25.16, 25.42, 27.75] },
      { name: 'Create cluster', detail: 'Inside the CI job', seconds: [7.59, 8.01, 9.36] },
      { name: 'Node ready', detail: 'From the start of creation', seconds: [24.52, 24.76, 26.43] },
      { name: 'Schedule pod', detail: 'From Ready to Running', seconds: [0.63, 0.62, 0.69] },
      { name: 'Delete cluster', detail: 'Remove the kind node', seconds: [0.58, 0.52, 0.84] },
      { name: 'Remove CI job', detail: 'Clean up the job container', seconds: [0.11, 0.22, 0.23] },
    ],
  },
  {
    label: '1 node',
    conditions: 'Create a single-node cluster with stock kind, deploy one replica and remove the cluster. Medians from 11 interleaved rounds.',
    result: 'Micropod reached Ready before OrbStack in all 11 rounds. It beat Docker Desktop in 4 of 11 rounds despite a lower median.',
    rows: [
      { name: 'Create cluster', detail: 'Until kind returns', seconds: [8.31, 9.90, 11.60] },
      { name: 'Node ready', detail: 'From the start of creation', seconds: [25.17, 25.83, 29.90] },
      { name: 'Deploy one replica', detail: 'Until Available', seconds: [0.67, 0.70, 0.97] },
      { name: 'Delete cluster', detail: 'Remove the node', seconds: [0.68, 0.51, 1.39] },
    ],
  },
  {
    label: '3 nodes',
    conditions: 'Create a three-node cluster with stock kind, load an image and deploy 30 replicas. Medians from 11 interleaved rounds.',
    result: 'Docker Desktop reached Ready 0.11 s ahead of Micropod by median time and deployed 30 replicas sooner. OrbStack had the fastest median image load.',
    rows: [
      { name: 'Create cluster', detail: 'Until kind returns', seconds: [18.79, 19.95, 22.48] },
      { name: 'All nodes ready', detail: 'From the start of creation', seconds: [31.59, 31.48, 35.43] },
      { name: 'Load image', detail: '212 MiB onto all three nodes', seconds: [3.96, 4.30, 3.77] },
      { name: 'Deploy 30 replicas', detail: 'Until Available', seconds: [1.57, 1.29, 1.90] },
      { name: 'Delete cluster', detail: 'Remove all three nodes', seconds: [1.82, 1.49, 2.58] },
    ],
  },
]
