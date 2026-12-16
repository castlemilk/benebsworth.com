// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { createAgent } from '@ui-sdk/react/agent'
import { afterEach, expect, it, onTestFinished, vi } from 'vitest'
import { FlameChart } from './flame-chart'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

it('names the profiles and lets the UI SDK select and inspect the same measured frame', async () => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  )
  vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener() {}, removeEventListener() {} }))
  const previous = Object.getOwnPropertyDescriptor(Element.prototype, 'getAnimations')
  Object.defineProperty(Element.prototype, 'getAnimations', { configurable: true, value: () => [] })
  onTestFinished(() => {
    if (previous) Object.defineProperty(Element.prototype, 'getAnimations', previous)
    else Reflect.deleteProperty(Element.prototype, 'getAnimations')
  })
  const agent = createAgent()
  render(
    <FlameChart
      title="Sampled calls"
      profiles={[
        { id: 'one', label: 'Before', tree: { n: 'old', v: 100, s: 10 } },
        { id: 'two', label: 'After', tree: { n: 'new', v: 25, k: [{ n: 'read', v: 5, s: 2 }] } },
      ]}
    />,
  )
  const tabs = agent.snapshot().find((entry) => entry.label === 'Profile snapshots')
  if (!tabs) throw new Error('The profile tabs need an accessible name')
  expect(tabs.actions).toContain('setValue')
  await act(async () => {
    const result = await agent.act({ steps: [{ ref: tabs.ref, action: 'setValue', args: ['After'] }] })
    expect(result.ok, result.error?.message).toBe(true)
  })
  expect(screen.getByRole('tab', { name: 'After', selected: true })).toBeTruthy()
  expect(screen.getByText('25 samples')).toBeTruthy()
  const search = screen.getByRole('searchbox', { name: 'Filter flamechart frames' })
  fireEvent.change(search, { target: { value: 'read' } })
  expect(screen.getByText('Matched: 20.0%')).toBeTruthy()
  fireEvent.click(screen.getByText(/Frame values · 1/))
  fireEvent.click(screen.getByRole('button', { name: 'read' }))
  expect(screen.getByRole('button', { name: 'Reset zoom' })).toBeTruthy()
  fireEvent.click(screen.getByRole('tab', { name: 'Before' }))
  expect(screen.queryByRole('button', { name: 'Reset zoom' })).toBeNull()
  expect(screen.getByText('Matched: 0.0%')).toBeTruthy()
  fireEvent.click(screen.getByText(/Frame values · 0/))
  expect(screen.getByText('No frames match this filter.')).toBeTruthy()
})
