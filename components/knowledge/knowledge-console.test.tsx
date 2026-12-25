// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import type { KnowledgeGraph } from '@/lib/knowledge/graph'
import { packGraph } from '@/lib/knowledge/model'
import { summarizeKnowledge } from '@/lib/knowledge/summary'

const { push, map } = vi.hoisted(() => ({
  push: vi.fn(),
  map: Object.fromEntries(['destroy', 'setLayouts', 'setKinds', 'setMode', 'select', 'setPath', 'setPaused', 'panBy', 'zoomTo', 'zoomBy', 'fit', 'reset']
    .map(name => [name, vi.fn()])),
}))
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }))
// The canvas has its own tests. Here it only has to be told the right things.
vi.mock('./graph-map', () => ({ ZOOM_MIN: 0.1, ZOOM_MAX: 4, GraphMap: function GraphMap() { return map } }))
import { KnowledgeConsole } from './knowledge-console'

const graph: KnowledgeGraph = {
  nodes: [
    { id: 'blog:one', kind: 'blog', label: 'Shared post', href: '/blog/one/', preview: '/knowledge-data/preview-a.json' },
    { id: 'lab:one', kind: 'lab', label: 'Shared lab', href: '/lab/one/' },
    { id: 'lab:two', kind: 'lab', label: 'Second lab', href: '/lab/two/' },
    { id: 'tag:shared', kind: 'tag', label: 'Shared topic' },
    { id: 'tag:rare', kind: 'tag', label: 'Rare topic' },
  ],
  edges: [
    { source: 'blog:one', target: 'tag:shared', kind: 'tag', evidence: 'shared-tag' },
    { source: 'lab:one', target: 'tag:shared', kind: 'tag', evidence: 'shared-tag' },
    { source: 'lab:one', target: 'tag:rare', kind: 'tag', evidence: 'shared-tag' },
    { source: 'lab:two', target: 'tag:rare', kind: 'tag', evidence: 'shared-tag' },
  ],
  graphUrl: '/graph.json', detailsUrl: '/details.json',
}
const files = packGraph(graph, { drift: Array(10).fill(0), lanes: Array(10).fill(0), cloud: Array(15).fill(0) })
let broken = false

beforeEach(() => {
  broken = false
  push.mockReset()
  Object.values(map).forEach(call => call.mockReset())
  history.replaceState(null, '', '/knowledge/')
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} unobserve() {} })
  vi.stubGlobal('fetch', vi.fn(async (url: string) => broken
    ? new Response(null, { status: 503 }) : Response.json(url === '/graph.json' ? files.core : files.details)))
})
afterEach(() => { cleanup(); vi.unstubAllGlobals() })

const open = async () => {
  render(<KnowledgeConsole summary={summarizeKnowledge(graph)} />)
  await waitFor(() => expect(map.setLayouts).toHaveBeenCalled())
}
const search = (value: string) => fireEvent.change(screen.getByPlaceholderText('Title, topic or phrase'), { target: { value } })
const results = () => within(screen.getByRole('list', { name: 'Search results' }))
const layer = (name: RegExp) => screen.getByRole('switch', { name })

describe('the knowledge console', () => {
  it('lists the main topics before the graph arrives', () => {
    render(<KnowledgeConsole summary={summarizeKnowledge(graph)} />)
    expect(within(screen.getByRole('listbox', { name: 'Topics by link count' })).getAllByRole('option')).toHaveLength(2)
    expect(screen.getByText('4 links', { exact: false })).toBeTruthy()
  })

  it('takes a hidden layer out of the search and brings it back', async () => {
    await open(); search('Shared')
    expect(results().getByText('Shared lab')).toBeTruthy()
    fireEvent.click(layer(/^lab/))
    expect(results().queryByText('Shared lab')).toBeNull()
    fireEvent.click(layer(/^lab/))
    expect(results().getByText('Shared lab')).toBeTruthy()
  })

  it('counts and lists only the visible connections', async () => {
    await open(); search('Shared topic')
    fireEvent.keyDown(screen.getByPlaceholderText('Title, topic or phrase'), { key: 'Enter' })
    expect(within(screen.getByRole('listbox', { name: 'Connections' })).getAllByRole('option')).toHaveLength(2)
    expect(screen.getByText('2 links')).toBeTruthy()
    fireEvent.click(layer(/^lab/))
    expect(within(screen.getByRole('listbox', { name: 'Connections' })).getAllByRole('option')).toHaveLength(1)
    expect(screen.getByText('1 link')).toBeTruthy()
  })

  it('forgets a selection when its layer is hidden, so Enter opens nothing', async () => {
    await open(); search('Shared post')
    fireEvent.click(results().getByText('Shared post'))
    const canvas = screen.getByRole('img', { name: /^Knowledge graph/ })
    fireEvent.keyDown(canvas, { key: 'Enter' })
    expect(push).toHaveBeenCalledExactlyOnceWith('/blog/one/')
    fireEvent.click(layer(/^blog/))
    expect(screen.queryByRole('link', { name: 'Open page' })).toBeNull()
    fireEvent.keyDown(canvas, { key: 'Enter' })
    expect(push).toHaveBeenCalledTimes(1)
  })

  it('moves through the results from the keyboard', async () => {
    await open(); search('Shared')
    const field = screen.getByPlaceholderText('Title, topic or phrase')
    fireEvent.keyDown(field, { key: 'ArrowDown' })
    const [first, second] = results().getAllByRole('button')
    expect(document.activeElement).toBe(first)
    fireEvent.keyDown(first, { key: 'ArrowDown' })
    expect(document.activeElement).toBe(second)
    fireEvent.keyDown(second, { key: 'Escape' })
    expect(document.activeElement).toBe(field)
    expect((field as HTMLInputElement).value).toBe('')
  })

  it('offers close titles when nothing matches', async () => {
    await open(); search('secnod')
    expect(screen.getByText('No exact match. Close titles:')).toBeTruthy()
    expect(results().getByText('Second lab')).toBeTruthy()
    search('kubernetes')
    expect(screen.getByText('No matching nodes')).toBeTruthy()
  })

  it('finds a route, keeps it in the address and clears it', async () => {
    await open(); search('Shared post')
    fireEvent.click(results().getByText('Shared post'))
    fireEvent.click(screen.getByRole('button', { name: 'Find a route' }))
    fireEvent.change(screen.getByPlaceholderText('Another title or topic'), { target: { value: 'Second' } })
    fireEvent.click(within(screen.getByRole('list', { name: 'Route destinations' })).getByText('Second lab'))
    const route = screen.getByRole('region', { name: 'Route' })
    expect(within(route).getAllByRole('listitem').map(item => item.querySelector('span:last-child')?.firstChild?.textContent))
      .toEqual(['Shared post', 'Shared topic', 'Shared lab', 'Rare topic', 'Second lab'])
    expect(location.hash).toBe('#node=blog%3Aone&to=lab%3Atwo')
    expect(map.setPath).toHaveBeenLastCalledWith(['blog:one', 'tag:shared', 'lab:one', 'tag:rare', 'lab:two'])
    fireEvent.click(within(route).getByRole('button', { name: 'Clear route' }))
    expect(screen.queryByRole('region', { name: 'Route' })).toBeNull()
    expect(location.hash).toBe('#node=blog%3Aone')
  })

  it('opens a saved route', async () => {
    history.replaceState(null, '', '/knowledge/#node=lab%3Aone&to=lab%3Atwo')
    await open()
    expect(await screen.findByText('2 steps to Second lab')).toBeTruthy()
  })

  it('says when the map file fails and tries again', async () => {
    broken = true
    render(<KnowledgeConsole summary={summarizeKnowledge(graph)} />)
    const retry = await screen.findByRole('button', { name: 'Try again' })
    expect(map.setLayouts).not.toHaveBeenCalled()
    broken = false
    fireEvent.click(retry)
    await waitFor(() => expect(map.setLayouts).toHaveBeenCalled())
  })

  it('passes pause, zoom and pan to the map', async () => {
    await open()
    fireEvent.click(screen.getByRole('button', { name: 'Pause layout' }))
    expect(map.setPaused).toHaveBeenLastCalledWith(true)
    expect(screen.getByRole('button', { name: 'Resume layout' })).toBeTruthy()
    const canvas = screen.getByRole('img', { name: /^Knowledge graph/ })
    fireEvent.keyDown(canvas, { key: '+' })
    expect(map.zoomBy).toHaveBeenLastCalledWith(1.2)
    fireEvent.keyDown(canvas, { key: 'ArrowLeft' })
    expect(map.panBy).toHaveBeenLastCalledWith(44, 0)
    fireEvent.click(screen.getByRole('radio', { name: 'cloud' }))
    expect(map.setMode).toHaveBeenLastCalledWith('cloud')
  })
})
