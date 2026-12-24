// @vitest-environment jsdom
import React from 'react'
import { afterEach, describe, expect, it } from 'vitest'
import { act, cleanup, fireEvent, render } from '@testing-library/react'
import { BlogContent } from './blog-content'
import type { BlogPostSummary } from '@/lib/content'
afterEach(() => {
  cleanup()
  history.replaceState(null, '', '/')
})
const posts: BlogPostSummary[] = [
  { slug: 'first', title: 'Signal alpha', description: 'A shared description', tags: ['Kubernetes', 'rare-tag'], date: '2026-10-22', readingTime: 5, heroImage: '/first.webp' },
  { slug: 'second', title: 'Second note', description: 'Signal in a description', tags: ['React'], date: '2026-10-21', readingTime: 4, heroImage: '' },
  { slug: 'third', title: 'Third note', description: 'An ordinary description', tags: ['Kubernetes'], date: '2026-10-20', readingTime: 3, heroImage: '/third.webp' },
  { slug: 'fourth', title: 'Fourth note', description: 'No shared term', tags: ['Istio'], date: '2026-10-19', readingTime: 2, heroImage: '' },
]
// Every article has one row in the archive list; the lead and recent plates repeat the newest.
function titles(container: HTMLElement) { return Array.from(container.querySelectorAll('[data-archive-row] a')).map(a => a.querySelector('time + span')?.textContent) }
function plates(container: HTMLElement) { return [...container.querySelectorAll('section[aria-label="Newest"] img, section[aria-label="Recent"] img')].map(img => img.getAttribute('src')) }
describe('archive discovery interactions', () => {
  it('keeps full counts, stable topic ties, source order, dates and exact destinations', () => {
    const v = render(<BlogContent posts={posts} />)
    expect(v.getAllByRole('button').map(b => b.textContent)).toEqual(['All topics4', 'Kubernetes2', 'Service Mesh1', 'React1'])
    expect(titles(v.container)).toEqual(posts.map(p => p.title))
    expect([...v.container.querySelectorAll('[data-archive-row] a')].map(a => a.getAttribute('href')?.replace(/\/$/, ''))).toEqual(posts.map(p => `/blog/${p.slug}`))
    expect(v.container.querySelector('time')?.getAttribute('datetime')).toBe(posts[0].date)
    expect(plates(v.container)).toEqual(['/first.webp', '/third.webp'])
    for (const src of ['/first.webp', '/third.webp']) expect(v.container.querySelector(`img[src="${src}"]`)?.getAttribute('alt')).toBe('')
    expect(v.queryByRole('button', { name: 'Clear search' })).toBeNull()
  })
  it('prints our own artwork as ink plates and puts the plates away while the list is filtered', () => {
    const v = render(<BlogContent posts={[
      { ...posts[0], heroImage: '/blog/first/hero.webp' },
      { ...posts[2], heroImage: '/blog/third/hero.svg' },
    ]} />)
    // Each printed plate has an ink file for the light theme and a sheet for the dark one.
    const all = ['/ink/plates/first-960.webp', '/blog-thumbs/first-800.webp', '/blog/third/hero.svg']
    expect(plates(v.container)).toEqual(all)
    expect([...v.container.querySelectorAll('img')].every(img => img.getAttribute('loading') === 'lazy')).toBe(true)
    fireEvent.change(v.getByRole('searchbox'), { target: { value: 'kubernetes' } })
    expect(plates(v.container)).toEqual([])
    expect(titles(v.container)).toEqual(['Signal alpha', 'Third note'])
    fireEvent.click(v.getByRole('button', { name: 'Clear search' }))
    expect(plates(v.container)).toEqual(all)
  })
  it('opens with 24 rows, shows the rest on request and searches all of them', () => {
    const many = Array.from({ length: 30 }, (_, i) => ({ ...posts[1], slug: `note-${i}`, title: `Note ${i}`, description: '' }))
    const v = render(<BlogContent posts={many} />)
    const late = () => [...v.container.querySelectorAll('[data-archive-row]')].filter(row => row.className).length
    expect(titles(v.container)).toHaveLength(30)
    expect(late()).toBe(6)
    fireEvent.change(v.getByRole('searchbox'), { target: { value: 'note 29' } })
    expect(titles(v.container)).toEqual(['Note 29'])
    expect(late()).toBe(0)
    fireEvent.click(v.getByRole('button', { name: 'Clear search' }))
    fireEvent.click(v.getByRole('button', { name: 'Show all 30 articles' }))
    expect(late()).toBe(0)
    expect(v.queryByRole('button', { name: /^Show all/ })).toBeNull()
  })
  it.each([['  SIGNAL  ', ['Signal alpha', 'Second note']], ['RARE-TAG', ['Signal alpha']], ['ordinary', ['Third note']]])('matches title, description and tags for %s', (query, expected) => {
    const v = render(<BlogContent posts={posts} />)
    fireEvent.change(v.getByRole('searchbox'), { target: { value: query } })
    expect(titles(v.container)).toEqual(expected)
    expect(v.getByRole('status').textContent).toBe(`${expected.length} result${expected.length === 1 ? '' : 's'} for "${query.trim()}"`)
    expect(v.getByRole('button', { name: /All topics\s*4/ }).textContent).toBe('All topics4')
  })
  it('intersects topic/search, restores clear focus without clearing topic, and toggles topic/All', () => {
    const v = render(<BlogContent posts={posts} />)
    const input = v.getByRole('searchbox') as HTMLInputElement
    const topic = v.getByRole('button', { name: /Kubernetes\s*2/ })
    fireEvent.change(input, { target: { value: 'signal' } })
    fireEvent.click(topic)
    expect(titles(v.container)).toEqual(['Signal alpha'])
    expect(v.getByRole('status').textContent).toBe('1 result for "signal" · Kubernetes')
    const clear = v.getByRole('button', { name: 'Clear search' })
    clear.focus(); fireEvent.click(clear)
    expect(document.activeElement).toBe(input)
    expect(input.value).toBe('')
    expect(topic.getAttribute('aria-pressed')).toBe('true')
    expect(titles(v.container)).toEqual(['Signal alpha', 'Third note'])
    fireEvent.click(topic)
    expect(topic.getAttribute('aria-pressed')).toBe('false')
    expect(titles(v.container)).toEqual(posts.map(p => p.title))
    fireEvent.change(input, { target: { value: 'signal' } }); fireEvent.click(topic)
    fireEvent.click(v.getByRole('button', { name: /All topics\s*4/ }))
    expect(input.value).toBe('signal')
    expect(titles(v.container)).toEqual(['Signal alpha', 'Second note'])
  })
  it('announces no results and returns to the original URL without invented links', () => {
    const v = render(<BlogContent posts={posts} />)
    const url = window.location.href
    fireEvent.change(v.getByRole('searchbox'), { target: { value: 'unmatched phrase' } })
    expect(v.getByRole('status').textContent).toBe('0 results for "unmatched phrase"')
    expect(v.getByText('No posts match your search. Try a different term or topic.')).toBeTruthy()
    expect(v.queryAllByRole('link')).toHaveLength(0)
    fireEvent.click(v.getByRole('button', { name: 'Clear search' }))
    expect(titles(v.container)).toEqual(posts.map(p => p.title))
    expect(window.location.href).toBe(url)
  })
  it('does not mislabel whitespace-only queries', () => {
    const v = render(<BlogContent posts={posts} />)
    fireEvent.change(v.getByRole('searchbox'), { target: { value: '   ' } })
    expect(v.queryByRole('status')).toBeNull()
    fireEvent.click(v.getByRole('button', { name: /React\s*1/ }))
    expect(v.getByRole('status').textContent).toBe('1 result for React')
  })
  it('recovers from an empty query/topic intersection in one action and returns focus to search', () => {
    const v = render(<BlogContent posts={posts} />)
    const url = window.location.href
    const input = v.getByRole('searchbox') as HTMLInputElement
    const topic = v.getByRole('button', { name: /React\s*1/ })
    fireEvent.change(input, { target: { value: 'rare-tag' } })
    fireEvent.click(topic)
    expect(v.getByRole('status').textContent).toBe('0 results for "rare-tag" · React')
    expect(v.getByRole('heading', { name: 'No matching field notes' })).toBeTruthy()
    const reset = v.getByRole('button', { name: 'Clear filters' })
    reset.focus()
    fireEvent.click(reset)
    expect(input.value).toBe('')
    expect(document.activeElement).toBe(input)
    expect(topic.getAttribute('aria-pressed')).toBe('false')
    expect(v.getByRole('button', { name: /All topics\s*4/ }).getAttribute('aria-pressed')).toBe('true')
    expect(titles(v.container)).toEqual(posts.map(p => p.title))
    expect(v.queryByRole('button', { name: 'Clear filters' })).toBeNull()
    expect(window.location.href).toBe(url)

    fireEvent.change(input, { target: { value: 'unmatched again' } })
    fireEvent.click(v.getByRole('button', { name: 'Clear filters' }))
    expect(document.activeElement).toBe(input)
    expect(titles(v.container)).toEqual(posts.map(p => p.title))
  })
  it('restores known URL values and keeps unrelated query parameters and the fragment', () => {
    history.replaceState(null, '', '/blog/?ref=reading&topic=kubernetes&archiveQuery=signal#archive-index')
    const v = render(<BlogContent posts={posts} />)
    const input = v.getByRole('searchbox') as HTMLInputElement
    expect(input.value).toBe('signal')
    expect(titles(v.container)).toEqual(['Signal alpha'])
    fireEvent.click(v.getByRole('button', { name: 'Clear search' }))
    expect(location.search).toBe('?ref=reading&topic=kubernetes')
    expect(location.hash).toBe('#archive-index')
    const length = history.length
    fireEvent.change(input, { target: { value: 'ordinary' } })
    expect(history.length).toBe(length)
    expect(new URLSearchParams(location.search).get('archiveQuery')).toBe('ordinary')

    act(() => {
      history.replaceState(null, '', '/blog/?topic=unknown&archiveQuery=signal')
      window.dispatchEvent(new PopStateEvent('popstate'))
    })
    expect(input.value).toBe('signal')
    expect(v.getByRole('button', { name: /All topics\s*4/ }).getAttribute('aria-pressed')).toBe('true')
    expect(titles(v.container)).toEqual(['Signal alpha', 'Second note'])
  })
  it('distinguishes empty source data from filtered no-results', () => {
    const v = render(<BlogContent posts={[]} />)
    expect(v.getByRole('status').textContent).toBe('No posts are available yet.')
    expect(v.getByRole('button', { name: /All topics\s*0/ })).toBeTruthy()
    expect(v.queryAllByRole('link')).toHaveLength(0)
    expect(v.queryByRole('button', { name: 'Clear filters' })).toBeNull()
  })
  it('keeps long copy whole and leaves out a picture that does not exist', () => {
    const long = 'LongUnbrokenToken'.repeat(20)
    const v = render(<BlogContent posts={[{ ...posts[0], title: long, description: long, heroImage: '' }]} />)
    expect(v.getByRole('heading', { name: long, level: 2 }).textContent).toBe(long)
    expect(titles(v.container)).toEqual([long])
    expect(plates(v.container)).toEqual([])
    expect(v.container.querySelector('img[src=""]')).toBeNull()
  })
})
