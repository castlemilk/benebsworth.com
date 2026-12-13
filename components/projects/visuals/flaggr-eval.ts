import { evaluateFlag, type FlagConfig } from '@/vendor/flaggr-evaluator'

const base = { key: 'checkout-v2', type: 'boolean', enabled: true, defaultValue: false } as const
const rule = {
  id: 'au-pro', value: true,
  conditions: [
    { property: 'country', operator: 'equals', value: 'AU' },
    { property: 'plan', operator: 'equals', value: 'pro' },
  ],
}

// Median ns/op and successful assignments from public/projects/flaggr-benchmark.txt.
export const scenarios: { label: string; config: FlagConfig; ns: number; assigned: number }[] = [
  { label: 'Default value', config: base, ns: 168.3, assigned: 0 },
  { label: 'Country + plan', config: { ...base, targeting: [rule] }, ns: 203.1, assigned: 4096 },
  { label: 'Rules + 5% rollout', config: { ...base, targeting: [{ ...rule, rolloutPercentage: 5 }] }, ns: 385.1, assigned: 208 },
  { label: '50/50 split', config: { ...base, variants: [
    { name: 'control', value: false, weight: 50 }, { name: 'test', value: true, weight: 50 },
  ] }, ns: 415.3, assigned: 2048 },
]

export function createVisitors() {
  return Array.from({ length: 4096 }, (_, i) => ({
    targetingKey: 'visitor-' + String(i).padStart(4, '0'), country: 'AU', plan: 'pro',
  }))
}

export function median(samples: readonly number[]) {
  return [...samples].sort((a, b) => a - b)[Math.floor(samples.length / 2)]
}

// Vary the context and consume each result. Yield between samples, keeping
// scheduling, rendering and initialisation outside the measured interval.
export async function measureLocalFlags(signal: AbortSignal, progress: (count: number) => void) {
  const visitors = createVisitors()
  const passes = 8
  const times = scenarios.map(() => [] as number[])
  for (let round = 0; round <= 7; round++) {
    for (const [index, scenario] of scenarios.entries()) {
      await new Promise(resolve => setTimeout(resolve, 0))
      signal.throwIfAborted()
      let enabled = 0
      const start = performance.now()
      for (let pass = 0; pass < passes; pass++) {
        for (const visitor of visitors) {
          if (evaluateFlag(scenario.config, visitor).value === true) enabled++
        }
      }
      const elapsed = performance.now() - start
      if (enabled !== passes * scenario.assigned) throw new Error('Flag assignment mismatch')
      if (round) times[index].push(elapsed * 1e6 / (passes * visitors.length))
    }
    progress(round)
  }
  const results = times.map(median)
  if (results.some(ns => !Number.isFinite(ns) || ns <= 0)) throw new Error('Timer resolution too low')
  return results
}
