// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { evaluateFlag } from '@/vendor/flaggr-evaluator'
import { createVisitors, scenarios } from './flaggr-eval'
import { FlaggrAnalytics } from './flaggr-analytics'
import { FlaggrPerformance } from './flaggr-performance'

afterEach(cleanup)

function choose(name: string | RegExp) {
  fireEvent.click(screen.getByRole('button', { name }))
}

it('shows the Go medians and reproduces each assignment count with the TypeScript evaluator', () => {
  const raw = readFileSync('public/projects/flaggr-benchmark.txt', 'utf8')
  const rows = [...raw.matchAll(/^BenchmarkCheckout\/(\w+)\s+\d+\s+([\d.]+) ns\/op\s+([\d.]+) enabled\/4096/gm)]
  const names = ['EnabledDefault', 'CountryAndPlan', 'CountryAndPlan5Pct', 'Split50x50']
  render(<FlaggrPerformance />)
  expect(screen.getByText('2.60M')).toBeTruthy()
  choose('Time per flag')
  for (const [index, name] of names.entries()) {
    const runs = rows.filter(row => row[1] === name)
    expect(runs).toHaveLength(7)
    const median = runs.map(row => Number(row[2])).sort((a, b) => a - b)[3]
    const { label, assigned } = scenarios[index]
    expect(runs.every(row => Number(row[3]) === assigned)).toBe(true)
    choose(label + ', ' + median.toFixed(1) + ' ns per evaluation')
    expect(screen.getByRole('img').getAttribute('aria-label')).toBe(
      assigned.toLocaleString('en-AU') + ' of 4,096 visitors assigned to the new checkout',
    )
  }
  expect(screen.getByRole('link').getAttribute('href')).toBe('/projects/flaggr-benchmark.txt')
})

it('can run the local evaluator and return to the recorded Go results', async () => {
  render(<FlaggrPerformance />)
  choose('Run in this browser')
  await screen.findByText('TypeScript · This browser', {}, { timeout: 12000 })
  expect(screen.queryByRole('alert')).toBeNull()
  choose('Show Go results')
  expect(screen.getByText('Go · Apple M2 Max')).toBeTruthy()
  expect(screen.getByText('2.60M')).toBeTruthy()
}, 15000)

it('keeps the illustrated device groups aligned with the 5% rollout', () => {
  const visitors = createVisitors()
  const { config } = scenarios[2]
  render(<FlaggrAnalytics />)
  expect(screen.getByText('+158 ms')).toBeTruthy()
  for (const [i, device] of ['Mobile', 'Desktop'].entries()) {
    const group = visitors.slice(i * 2048, (i + 1) * 2048)
    const assignments = group.filter(visitor => evaluateFlag(config, visitor).value === true)
    choose(device)
    expect(screen.getByText(assignments.length + ' sessions')).toBeTruthy()
    expect(screen.getByText(i ? '+5 ms' : '+200 ms')).toBeTruthy()
  }
})

it('compares matching variants and distinguishes percentage points from percentages', () => {
  render(<FlaggrAnalytics />)
  choose('Mobile')
  choose(/^LCP/)
  expect(screen.getByText('+0.95 s')).toBeTruthy()
  choose(/^Conversion/)
  expect(screen.getByText('−19.52 pp')).toBeTruthy()
  expect(screen.getByText(/53 of 105 shoppers/)).toBeTruthy()
  choose(/^JS errors/)
  expect(screen.getByText('+2.52 pp')).toBeTruthy()
  choose('Desktop')
  expect(screen.getByText('−0.62 pp')).toBeTruthy()
  choose(/^CLS/)
  expect(screen.getByText('No change')).toBeTruthy()
})
