// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { getAllProjects } from '@/lib/content'
import { MicropodArchitecture, MicropodTuning, ProjectInsights, projectNotes } from './project-insights'

const projects = getAllProjects()
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

function open(slug: string) {
  const report = projectNotes(slug, projects.length)
  if (!report) throw new Error(`No project highlights for ${slug}`)
  return render(<ProjectInsights report={report} />)
}

it.each(projects.map(p => p.slug))('shows facts and a working visual for %s', async slug => {
  if (slug === 'schol') {
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }))
  }
  if (slug === 'telesis') vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 404 })))
  const { container } = open(slug)
  if (slug === 'telesis') await screen.findByText(/Recorded Telesis checks/)
  const facts = screen.getByLabelText('Key figures')
  expect(facts.querySelectorAll('dt')).toHaveLength(3)
  expect(facts.querySelectorAll('dd')).toHaveLength(3)
  expect(container.querySelectorAll('h3')).toHaveLength(2)
  const figure = screen.getByRole('figure')
  const previous = figure.textContent
  const inactive = figure.querySelector('button[aria-pressed="false"]')
  if (slug === 'schol') {
    expect(screen.getByText('Anatomy studies')).toBeTruthy()
    expect(within(facts).getByText('Foot pressure sampling')).toBeTruthy()
    expect(within(facts).getByText('120 Hz')).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Follow a smile' })).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Isolate a ventricle' })).toBeTruthy()
    const guide = within(figure).getByRole('button', { name: 'Controls guide' })
    const hint = document.getElementById(guide.getAttribute('aria-controls')!)!
    expect(hint.hidden).toBe(true)
    fireEvent.click(guide)
    expect(guide.getAttribute('aria-expanded')).toBe('true')
    expect(hint.hidden).toBe(false)
    expect(hint.textContent).toContain('transparent PNG')
    expect(within(hint).getByText('Track a hotspot')).toBeTruthy()
    expect(within(hint).getByText('Compare fascia strain')).toBeTruthy()
    expect(hint.textContent).toContain('Correlations CSV')
  } else if (inactive) {
    fireEvent.click(inactive)
    expect(inactive.getAttribute('aria-pressed')).toBe('true')
  } else {
    fireEvent.change(screen.getByRole('slider'), { target: { value: '25' } })
  }
  expect(figure.textContent).not.toEqual(previous)
})

it.each([
  ['paprika', 'Fleet map', '23 ms'],
  ['cuttlefish', '32 jobs', '0.586 s'],
  ['loom', 'File size', '58.3%'],
  ['storagesentry', 'In Trash', '0 GiB'],
  ['shorted', 'PLS', '−8.08 pp'],
  ['flaggr', '50 flags', '98%'],
  ['telesis', '5 min', '8,640'],
  ['brandbrain', 'Prism', 'SVG'],
  ['nutry', 'Potassium', '3.3×'],
  ['this-site', 'Writing', 'Published posts'],
])('provides three labelled views with a matching result for %s', async (slug, label, expected) => {
  if (slug === 'schol') {
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }))
  }
  if (slug === 'telesis') vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json([])))
  const { container } = open(slug)
  if (slug === 'telesis') await screen.findByText(/Recorded Telesis checks/)
  const region = container.querySelector<HTMLElement>('[data-project-explorer]')!
  const inputs = within(region).getAllByRole('radio') as HTMLInputElement[]
  expect(inputs).toHaveLength(3)
  expect(inputs[0].checked).toBe(true)
  for (const input of inputs) {
    const control = input.labels![0]
    fireEvent.click(control)
    expect(inputs.filter(item => item.checked)).toEqual([input])
    const panel = document.getElementById(input.getAttribute('aria-controls')!)!
    expect(panel).toBe(control.nextElementSibling)
    expect(panel.getAttribute('aria-label')).toBeTruthy()
    if (control.textContent === label) expect(panel.textContent).toContain(expected)
  }
  expect(within(region).getByRole('radio', { name: label })).toBeTruthy()
})

it.each([[10, 2], [50, 10], [100, 20]])('keeps failures visible at %i%% until the reader advances to rollback', (share, count) => {
  open('paprika')
  const figure = screen.getByRole('figure')
  const demo = within(figure)
  const errors = () => figure.querySelectorAll('[data-error]')
  fireEvent.click(demo.getByRole('button', { name: share + '%' }))
  expect(errors()).toHaveLength(0)
  fireEvent.click(demo.getByRole('button', { name: 'Fail HTTP check' }))
  expect(demo.getByRole('button', { name: share + '%', pressed: true })).toBeTruthy()
  expect(figure.querySelectorAll('[data-canary=true]')).toHaveLength(share)
  expect(errors()).toHaveLength(count)
  expect(figure.querySelectorAll('[data-canary=false][data-error]')).toHaveLength(0)
  expect(demo.getByText(count + ' of ' + share + ' v2 requests failed.')).toBeTruthy()
  expect(demo.getByText('Pods ready')).toBeTruthy()
  expect(demo.getByText('GET /checkout · 503')).toBeTruthy()
  fireEvent.click(demo.getByRole('button', { name: 'Show rollback' }))
  expect(errors()).toHaveLength(0)
  expect(figure.querySelectorAll('[data-canary=false]')).toHaveLength(100)
  expect(demo.getByText('GET /checkout · 200')).toBeTruthy()
  expect(demo.getByText('Stable v1 · 100%')).toBeTruthy()
  expect(demo.queryByRole('button', { pressed: true })).toBeNull()
  fireEvent.click(demo.getByRole('button', { name: 'Reset example' }))
  expect(demo.getByText('Canary v2 · 10%')).toBeTruthy()
  expect(demo.getByText('GET /checkout · 200')).toBeTruthy()
})

it('only charts sandbox launches measured to the same first command', () => {
  open('paprika')
  const compute = within(screen.getByRole('region', { name: 'Pod provisioning and sandbox startup' }))
  const chart = within(compute.getByRole('table', { name: /first successful command/ }))
  for (const [name, asset, value, endpoint] of [
    ['Kubernetes', 'kubernetes.svg', '630 ms', 'Pod launch to Running'],
    ['Agent37', 'agent37.png', '2.21 s', 'Apply to first verified HTTP response'],
    ['Boat', 'boat.png', '11.1 s', 'Job submission to completed Go build'],
  ]) {
    const provider = compute.getAllByRole('link', { name })[0]
    expect(provider.querySelector('img')?.getAttribute('src')).toBe('/projects/' + asset)
    expect(provider.parentElement?.textContent).toContain(value)
    expect(provider.parentElement?.textContent).toContain(endpoint)
  }
  expect(chart.queryByText('Kubernetes')).toBeNull()
  expect(chart.getAllByRole('cell').map(el => el.textContent)).toEqual([
    '6.20 s', '10.74 s', '11.66 s', '4.01 s', '4.82 s', '5.07 s',
  ])
})

it('keeps the Cuttlefish workflow intact when switching rigs and blocks Build until the failed test passes', () => {
  open('cuttlefish')
  const region = screen.getByRole('region', { name: 'Run CI on your own machine' })
  const flow = within(region)
  const click = (name: string) => fireEvent.click(flow.getByRole('button', { name }))
  const states = () => Array.from(region.querySelectorAll('[data-state]'), node => node.getAttribute('data-state'))
  expect(region.querySelector('pre')?.textContent).toContain('--runner-id "$RIG_ID"')
  click('Rig pool')
  expect(region.querySelector('pre')?.textContent).toContain('--runner-pool team')
  expect(region.querySelector('pre')?.textContent).toContain('--workflow ./ci.yaml')
  expect(states()).toEqual(['Passed', 'Running', 'Running', 'Running', 'Waiting'])
  click('Fail tests')
  expect(states()).toEqual(['Passed', 'Passed', 'Passed', 'Failed', 'Blocked'])
  click('Retry tests')
  expect(states()).toEqual(['Passed', 'Passed', 'Passed', 'Retrying', 'Waiting'])
  click('Pass retry')
  expect(states()).toEqual(['Passed', 'Passed', 'Passed', 'Passed', 'Running'])
  click('Finish build')
  expect(flow.getByText('5 of 5 passed')).toBeTruthy()
  click('Run again')
  expect(states()).toEqual(['Running', 'Waiting', 'Waiting', 'Waiting', 'Waiting'])
  click('Start checks')
  click('Pass checks')
  expect(states().at(-1)).toBe('Running')
})

it('rounds each GitHub job separately, accounts for credit and rig cost, and handles free runners', () => {
  open('cuttlefish')
  const region = screen.getByRole('region', { name: /save on GitHub Actions/ })
  const costs = within(region)
  const change = (label: RegExp, value: string) => fireEvent.change(costs.getByLabelText(label), { target: { value } })
  expect(region.textContent).toContain('4m 55s')
  expect(region.textContent).toContain('9 runner minutes')
  expect(costs.getByText('9,000 min × $0.006 less $12.00 of included compute.')).toBeTruthy()
  expect(costs.getByText('$24.00')).toBeTruthy()
  change(/Runs moved/, '100')
  expect(costs.getByText('$0.00')).toBeTruthy()
  expect(costs.getByText('more per month to run locally')).toBeTruthy()
  change(/Unused GitHub credit/, '0')
  change(/Monthly rig cost/, '5.40')
  expect(costs.getByText('difference per month')).toBeTruthy()
  change(/GitHub Actions runner/, 'macOS · standard')
  expect(costs.getByText('$50.40')).toBeTruthy()
  change(/GitHub Actions runner/, 'Public repo · standard runner')
  expect(costs.getByText('more per month to run locally')).toBeTruthy()
  expect((costs.getByLabelText(/Unused GitHub credit/) as HTMLInputElement).disabled).toBe(true)
  change(/Runs moved/, '-1')
  expect(costs.getByText(/Enter values/)).toBeTruthy()
})

it('shows the matched hosted result for the whole pipeline as well as the short jobs', () => {
  open('cuttlefish')
  const chart = within(screen.getByRole('figure', { name: 'Local CI vs GitHub Actions' }))
  const readings = () => chart.getAllByRole('listitem').map(el => el.querySelector('strong')?.textContent?.replaceAll('\u00a0', ' '))
  expect(readings()).toEqual(['4.183 s', '3.870 s', '1.896 s'])
  fireEvent.click(chart.getByRole('button', { name: 'Full CI' }))
  expect(readings()).toEqual(['12.24 s', '21.66 s', '13.02 s'])
  expect(chart.getByRole('link').getAttribute('href')).toContain('gamma-ci-worker.md#complete-ci-pipeline')
})

it('shows each BrandBrain profile with its own type, palette, logo and source', () => {
  open('brandbrain')
  const profile = within(screen.getByRole('figure'))
  for (const [name, font, count] of [
    ['Netflix', 'Netflix Sans Variable', 5],
    ['Patagonia', 'RidgewaySans', 5],
    ['Spotify', 'Circular', 2],
  ] as const) {
    const slug = name.toLowerCase()
    fireEvent.click(profile.getByRole('button', { name }))
    expect(profile.getByText(font)).toBeTruthy()
    expect(profile.getByText(new RegExp(slug + '[.]com'))).toBeTruthy()
    expect(profile.getByRole('list', { name: 'Observed palette' }).children).toHaveLength(count)
    expect(profile.getByRole('link', { name: 'Explore ' + name + ' on BrandBrain' }).getAttribute('href'))
      .toBe('https://brandbrain.dev/brands/' + slug)
    expect(screen.getByRole('figure').querySelector('img')?.getAttribute('src')).toBe('/projects/' + slug + '.svg')
  }
  const gallery = within(screen.getByRole('region', { name: /From captured screens/ }))
  const controls = gallery.getAllByRole('radio') as HTMLInputElement[]
  expect(controls[0].checked).toBe(true)
  for (const control of controls) {
    fireEvent.click(control.labels![0])
    expect(control.checked).toBe(true)
    const panel = document.getElementById(control.getAttribute('aria-controls')!)!
    expect(panel.querySelectorAll('img')).toHaveLength(control === controls[0] ? 2 : 1)
  }
  expect(gallery.getByText('#7041C5')).toBeTruthy()
})

it('links every Shorted observation to its trading day and keeps the source dates aligned', () => {
  const { container } = open('shorted')
  const series = container.querySelectorAll('[data-project-explorer] ol')
  expect(series).toHaveLength(3)
  for (const list of series) {
    const dates = [...list.querySelectorAll('time')].map(el => el.dateTime)
    expect(dates).toEqual(['2026-11-27', '2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04'])
    expect([...list.querySelectorAll('a')].map(el => el.href)).toEqual(dates.map(day => 'https://shorted.com.au/market/' + day))
  }
})

it('keeps physical disk use, cold boot and aggregate network rates in separate units', () => {
  render(<MicropodTuning />)
  const figure = screen.getByRole('figure')
  const text = () => figure.textContent?.replaceAll('\u00a0', ' ')
  expect(text()).toContain('8,527.2 MiB/s')
  fireEvent.click(screen.getByRole('button', { name: 'Linux boot' }))
  expect(text()).toContain('98.36 ms')
  expect(text()).not.toContain('MiB/s')
  fireEvent.click(screen.getByRole('button', { name: 'APFS' }))
  expect(text()).toContain('64.1 MiB')
  expect(figure.querySelector('a')?.hash).toContain('apfs')
})

it('keeps Docker Desktop as the reference for every API and lifecycle row', () => {
  open('micropod')
  const panel = within(screen.getByRole('region', { name: 'Everyday Docker performance' }))
  expect(panel.getByText('v0.23.3')).toBeTruthy()
  expect(panel.getByText('Sep 2026')).toBeTruthy()
  expect(panel.getByRole('link', { name: /v0.23.4 release notes/ }).getAttribute('href')).toContain('/releases/tag/v0.23.4')
  expect(panel.getByRole('row', { name: /^Start/ }).textContent).toContain('28.15–53.59 ms')
  expect(panel.getByRole('row', { name: /10 concurrent/ }).textContent).toContain('2,620.00 ms')
  fireEvent.click(panel.getByRole('button', { name: 'Docker API' }))
  expect(panel.getByRole('row', { name: /docker system df/ }).textContent).toContain('9,003.10 ms')
  fireEvent.click(panel.getByRole('button', { name: 'Lifecycle' }))
  expect(panel.getByRole('link', { name: 'Docker Desktop' })).toBeTruthy()
  expect(within(panel.getByRole('row', { name: /Full lifecycle/ })).getAllByRole('cell').map(c => c.textContent))
    .toEqual(['2,266.56 ms', '2,252.00 ms'])
})

it('compares the same stock kind workloads and links directly to each engine', () => {
  open('micropod')
  const section = within(screen.getByRole('region', { name: 'Micropod vs Docker Desktop vs OrbStack' }))
  const cells = (name: string) => within(section.getByRole('row', { name: new RegExp('^' + name) }))
    .getAllByRole('cell').map(cell => cell.textContent)
  const chart = within(screen.getByRole('figure', { name: 'Container performance' }))
  const links = [
    ['Micropod', 'https://castlemilk.github.io/micropod/', 'micropod'],
    ['Docker Desktop', 'https://www.docker.com/products/docker-desktop/', 'docker-desktop'],
    ['OrbStack', 'https://orbstack.dev/', 'orbstack'],
  ]
  for (const [name, href, icon] of links) {
    for (const scope of [section, chart]) {
      const link = scope.getByRole('link', { name })
      expect(link.getAttribute('href')).toBe(href)
      expect(link.querySelector('img')?.getAttribute('src')).toBe(`/projects/${icon}.png`)
    }
  }
  expect(section.getByRole('link', { name: /test setup/ }).getAttribute('href'))
    .toMatch(/^\/blog\/running-cuttlefish-ci-rigs-on-micropod\/?#running-kind-and-docker-in-docker-inside-ci-jobs$/)
  for (const competitor of ['Docker Desktop', 'OrbStack']) {
    expect(section.getByRole('columnheader', { name: 'vs ' + competitor })).toBeTruthy()
  }
  expect(section.getByText(/19 interleaved rounds/)).toBeTruthy()
  expect(cells('Full workflow')).toEqual(['1.40 s', '1.58 s', '1.44 s', '11% less time', '3% less time'])
  expect(cells('Start Docker')).toEqual(['1.12 s', '1.22 s', '1.10 s', '8% less time', '2% more time'])
  expect(cells('docker run')).toEqual(['0.17 s', '0.17 s', '0.22 s', 'Same median', '23% less time'])
  expect(cells('docker load')).toEqual(['0.10 s', '0.13 s', '0.08 s', '23% less time', '25% more time'])
  expect(cells('docker rm')).toEqual(['0.05 s', '0.09 s', '0.15 s', '44% less time', '67% less time'])
  fireEvent.click(section.getByRole('button', { name: 'CI job' }))
  expect(cells('First pod')).toEqual(['25.16 s', '25.42 s', '27.75 s', '1% less time', '9% less time'])
  expect(section.getByText(/11 interleaved rounds/)).toBeTruthy()
  fireEvent.click(section.getByRole('button', { name: '3 nodes' }))
  expect(section.getByRole('button', { name: '3 nodes' }).getAttribute('aria-pressed')).toBe('true')
  expect(cells('Create cluster')).toEqual(['18.79 s', '19.95 s', '22.48 s', '6% less time', '16% less time'])
  expect(cells('All nodes ready')).toEqual(['31.59 s', '31.48 s', '35.43 s', '0.3% more time', '11% less time'])
  expect(cells('Deploy 30 replicas')).toEqual(['1.57 s', '1.29 s', '1.90 s', '22% more time', '17% less time'])
  expect(section.getByText(/Docker Desktop reached Ready 0.11 s ahead/)).toBeTruthy()
  fireEvent.click(section.getByRole('button', { name: '1 node' }))
  expect(cells('Create cluster')).toEqual(['8.31 s', '9.90 s', '11.60 s', '16% less time', '28% less time'])
  expect(cells('Node ready')).toEqual(['25.17 s', '25.83 s', '29.90 s', '3% less time', '16% less time'])
  expect(cells('Delete cluster')).toEqual(['0.68 s', '0.51 s', '1.39 s', '33% more time', '51% less time'])

})

it('compares like workloads and keeps host samples separate from elapsed times', () => {
  open('micropod')
  const chart = within(screen.getByRole('figure', { name: 'Container performance' }))
  const workloads = [
    ['Docker-in-Docker', '1.40 s', '1.58 s', '1.44 s'],
    ['Image load', '3.96 s', '4.30 s', '3.77 s'],
    ['First pod', '25.16 s', '25.42 s', '27.75 s'],
    ['30 replicas', '1.57 s', '1.29 s', '1.90 s'],
    ['Idle CPU', '16.9%', '19.4%', '10.9%'],
    ['Memory', '4.2 GiB', '6.1 GiB', '3.1 GiB'],
  ]
  for (const [name, ...results] of workloads) {
    fireEvent.click(chart.getByRole('button', { name }))
    const rows = chart.getAllByRole('listitem')
    expect(rows.map(row => row.querySelector('strong')?.textContent)).toEqual(results)
    expect(rows.map(row => row.querySelector('a')?.getAttribute('aria-label'))).toEqual(['Micropod', 'Docker Desktop', 'OrbStack'])
    expect(rows.map(row => row.querySelector('small')?.textContent)).toEqual(['v0.14.3', 'v4.101.0', 'v2.2.5'])
    const timings = results[0].endsWith(' s')
    const source = chart.getByRole('link', { name: timings ? 'See raw timings' : 'See sampling method' })
    expect(source.getAttribute('href')).toContain(timings ? 'kind-engines.json' : 'kind-engines.md#idle-cost-best-effort')
  }
})

it('explains how restoring a dedicated VM differs from a shared Docker request', () => {
  render(<MicropodArchitecture />)
  const figure = screen.getByRole('figure')
  expect(figure.textContent).toContain('vsock')
  fireEvent.click(screen.getByRole('button', { name: 'VM restore' }))
  expect(figure.textContent).toContain('snapshot’s disk blocks')
})

it('weights the overall error rate by the exposed share of traffic', () => {
  open('flaggr')
  const figure = screen.getByRole('figure')
  expect(figure.textContent).toContain('1.05×')
  fireEvent.change(screen.getByRole('slider'), { target: { value: '75' } })
  expect(figure.textContent).toContain('1.75×')
})

it('compares fibre on an equal basis when the serving sizes differ', () => {
  open('nutry')
  fireEvent.click(screen.getByRole('button', { name: 'Per 100 g' }))
  expect(screen.getByRole('figure').textContent).toContain('2.07 g')
  expect(screen.getByRole('figure').textContent).toContain('2.38 g')
})

it('shows an example incident and recovery for each Telesis feature', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json([])))
  open('telesis')
  await screen.findByText(/Recorded Telesis checks/)
  const demo = within(screen.getByRole('region', { name: 'What broke at checkout?' }))
  for (const [name, check, bad, good] of [
    ['HTTP', 'GET /checkout/health', 'Body mismatch', 'Checks passed'],
    ['gRPC', 'StreamCheckResults', 'Failure reported', 'Success reported'],
    ['Playwright', 'Basket → Checkout', 'Assertion failed', 'Journey passed'],
    ['Endpoint security', 'checkout.example', 'Header missing', 'Checks passed'],
  ]) {
    fireEvent.click(demo.getByRole('button', { name }))
    expect(demo.getByText(check)).toBeTruthy()
    const hours = within(demo.getByRole('group', { name: 'Simulated hourly results' }))
    expect(hours.getAllByRole('button')).toHaveLength(24)
    expect(hours.getByRole('button', { pressed: true }).getAttribute('aria-label')).toContain(bad)
    fireEvent.click(hours.getByRole('button', { name: /23:00/ }))
    expect(demo.getByText('23:00 · ' + good)).toBeTruthy()
  }
})
