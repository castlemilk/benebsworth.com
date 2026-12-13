// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { loadKnowledgeLibrary } from '@/lib/knowledge/library'
import { LoomLibrary } from './loom-library'

afterEach(cleanup)

it('links every topic to the selected node and its published neighbours', () => {
  const graph = loadKnowledgeLibrary()
  render(<LoomLibrary />)
  const options = screen.getAllByRole('radio') as HTMLInputElement[]
  expect(options.map(input => input.labels?.[0].textContent)).toEqual(['Feedback', 'Waves', 'Neural networks'])
  expect(options[0].checked).toBe(true)
  for (const input of options) {
    fireEvent.click(input.labels![0])
    expect(options.filter(item => item.checked)).toEqual([input])
    const map = document.getElementById(input.getAttribute('aria-controls')!)!
    expect(map).toBe(input.labels![0].nextElementSibling)
    const hub = map.querySelector<HTMLAnchorElement>('a[href*="#node="]')!
    expect(hub.pathname.replace(/\/$/, '')).toBe('/knowledge')
    const id = new URLSearchParams(hub.hash.slice(1)).get('node')
    expect(graph.nodes.find(node => node.id === id)?.label.toLowerCase()).toBe(input.value)
    const neighbours = graph.edges.filter(edge => edge.target === id).map(edge => edge.source)
    const pages = [...map.querySelectorAll('a')].filter(a => a !== hub)
    expect(pages).toHaveLength(3)
    expect(pages[0].pathname).toMatch(/^\/blog\//)
    for (const link of pages) {
      const node = graph.nodes.find(node => node.href?.replace(/\/$/, '') === link.pathname.replace(/\/$/, ''))
      expect(neighbours).toContain(node?.id)
    }
  }
})
