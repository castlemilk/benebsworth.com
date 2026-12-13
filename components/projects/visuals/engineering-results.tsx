import { Bars, ProjectExplorer } from './project-explorer'

const loom = 'https://github.com/castlemilk/loom/blob/318adda7cd38044b3465fb15ae0429348ef75ace/benchmarks/m2-max.json'
const paprika = 'https://github.com/paprikacd/paprika'

export function LoomResults() {
  return (
    <ProjectExplorer
      id="loom-performance"
      title="Moving and loading a graph"
      context="Chromium · Apple M2 Max"
      views={[
        {
          label: 'Camera motion',
          title: 'Frame rate while panning the console',
          graphic: <Bars rows={[
            ['5,000 nodes · 20,000 links', 118.86],
            ['25,000 nodes · 100,000 links', 118.10],
          ]} digits={1} unit=" fps" highlight={1} />,
          value: '118.1 fps',
          caption: 'With 25,000 nodes in place',
          explanation: 'Five times as many nodes changed the frame rate by less than 1 fps. Each run measured 72 completed GPU frames on a 960 × 640 canvas after layout.',
          source: ['See the camera trials', loom + '#L77-L124'],
        },
        {
          label: 'File size',
          title: '25,000 nodes and 100,000 links, uncompressed',
          graphic: <Bars rows={[
            ['JSON', 6721838 / 1024 ** 2],
            ['Binary', 2802204 / 1024 ** 2],
          ]} digits={2} unit=" MiB" highlight={1} />,
          value: '58.3%',
          caption: 'Less space for the binary graph',
          explanation: 'Both files describe the same graph, including node positions. Binary saved 3.74 MiB in this sample. HTTP compression could change the gap over the network.',
          source: ['Compare the byte counts', loom + '#L138-L145'],
        },
        {
          label: 'Decode time',
          title: 'Time to decode 25,000 nodes and 100,000 links',
          graphic: <Bars rows={[
            ['JSON', 26.655],
            ['Binary', 57.33],
          ]} digits={1} unit=" ms" />,
          value: '26.7 ms',
          caption: 'To parse the larger JSON file',
          explanation: 'Chromium decoded JSON in under half the time it took to decode the binary file. The test timed one decode per format with both files already in memory.',
          source: ['See the decode timings', loom + '#L138-L145'],
        },
      ]}
    />
  )
}

export function PaprikaResults() {
  return (
    <ProjectExplorer
      id="paprika-performance"
      title="From the controller to the console"
      context="Kubernetes · Performance tests"
      views={[
        {
          label: 'Controller',
          title: 'Average queue wait for 130 applications in kind',
          graphic: <Bars rows={[
            ['Before tuning', 1250],
            ['After tuning', 0.2],
          ]} digits={1} unit=" ms" highlight={1} />,
          value: '≈0.2 ms',
          caption: 'Average wait for a worker',
          explanation: 'A local test combined staggered polls, cached manifests, quieter logging and an increase from three workers to eight. Median reconciliation fell from about 49 to 0.18 ms. Manager CPU fell from 9 to 7 millicores.',
          source: ['Read the controller results', paprika + '/commit/da015f58f00db4fe769db3f776daf9c16abbbe62'],
        },
        {
          label: 'Fleet map',
          title: 'Fleet query latency across 50 registrations',
          graphic: <Bars rows={[
            ['At rest · median', 5],
            ['At rest · p95', 7],
            ['150 patches · median', 5],
            ['150 patches · p95', 23],
          ]} unit=" ms" highlight={3} />,
          value: '23 ms',
          caption: '95th percentile during a burst',
          explanation: 'Each registration reported 20 applications. The slowest query during the burst took 36 ms. Batching updates means the map can be up to 250 ms behind the fleet.',
          source: ['Inspect the fleet test', paprika + '/blob/18c5f16fc8deca02b5039c879b02578a02e6f57d/docs/guides/multi-cluster.md#fleet-scale-characteristics'],
        },
        {
          label: 'Insights',
          title: 'JavaScript for the initial dashboard view',
          graphic: <Bars rows={[
            ['Before · raw', 3562114 / 1024],
            ['After · raw', 2378708 / 1024],
            ['Before · gzip', 945864 / 1024],
            ['After · gzip', 688844 / 1024],
          ]} unit=" KiB" highlight={3} />,
          value: '27.2%',
          caption: 'Less JavaScript after gzip',
          explanation: 'Insights loads the example catalogue and code editor when you open them. That saved 251 KiB of compressed JavaScript on the first view. The build check measures bytes, so it cannot tell us how much sooner the page appeared.',
          source: ['See the build measurements', paprika + '/commit/1175960f185f4317a0be6595e8308668ea5fa552'],
        },
      ]}
    />
  )
}
