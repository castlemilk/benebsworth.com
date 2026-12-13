// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { getAllProjects } from '@/lib/content'
import { ProjectIndex } from './project-index'

afterEach(() => {
  cleanup()
  history.replaceState(null, '', '/')
})

describe('project technology filter', () => {
  it('separates case studies from product sites and source repositories', () => {
    const entries = getAllProjects()
    render(<ProjectIndex projects={entries} />)
    for (const p of entries) {
      const detail = screen.getByRole('link', { name: p.title })
      expect(detail.getAttribute('href')?.replace(/\/$/, '')).toBe('/projects/' + p.slug)
      const href = p.website ?? p.link?.url
      if (!href) continue
      const name = href.startsWith('https://github.com/') ? 'View ' + p.title + ' source' : 'Visit ' + p.title
      const link = screen.getByRole('link', { name })
      expect(link.getAttribute('href')).toBe(href)
      expect(link.getAttribute('target')).toBe('_blank')
      expect(detail.contains(link)).toBe(false)
    }
    expect(screen.getByRole('link', { name: 'Visit Micropod' }).getAttribute('href')).toBe('https://castlemilk.github.io/micropod/')
  })

  it('restores a shared URL, leaves unrelated parameters alone and ignores unknown technologies', () => {
    history.replaceState(null, '', '/projects/?ref=test&technology=Kubernetes#list')
    render(<ProjectIndex projects={getAllProjects()} />)
    const filter = screen.getByRole('combobox') as HTMLSelectElement
    expect(filter.value).toBe('Kubernetes')
    expect(screen.getAllByRole('heading').map(el => el.textContent)).toEqual(['Paprika', 'Cuttlefish'])
    fireEvent.change(filter, { target: { value: 'SwiftUI' } })
    expect(location.search).toBe('?ref=test&technology=SwiftUI')
    expect(location.hash).toBe('#list')
    fireEvent.change(filter, { target: { value: '' } })
    expect(location.search).toBe('?ref=test')
    act(() => {
      history.replaceState(null, '', '/projects/?technology=unknown')
      window.dispatchEvent(new PopStateEvent('popstate'))
    })
    expect(filter.value).toBe('')
    expect(screen.getAllByRole('heading')).toHaveLength(getAllProjects().length)
    act(() => {
      history.replaceState(null, '', '/projects/?technology=Rust')
      window.dispatchEvent(new PopStateEvent('popstate'))
    })
    expect(filter.value).toBe('Rust')
    expect(screen.getByRole('heading').textContent).toBe('Micropod')
  })

  it('keeps the catalogue order, count and accessible project links through a filter and reset', () => {
    const projects = getAllProjects()
    render(<ProjectIndex projects={projects} />)
    const filter = screen.getByRole('combobox', { name: 'Filter projects by technology' })
    const titles = () => screen.getAllByRole('heading').map(el => el.textContent)
    const options = screen.getAllByRole('option').map(el => el.textContent)
    expect(options.filter(value => value === 'Kubernetes')).toHaveLength(1)
    fireEvent.change(filter, { target: { value: 'Kubernetes' } })
    const selected = projects.filter(p => p.technologies.some(t => t.text === 'Kubernetes'))
    expect(location.search).toBe('?technology=Kubernetes')
    expect(titles()).toEqual(selected.map(p => p.title))
    expect(screen.getByRole('status').textContent).toBe(`${selected.length} of 11 projects`)
    expect(screen.getByRole('link', { name: 'Paprika' }).getAttribute('href')).toMatch(/^\/projects\/paprika\/?$/)
    expect(screen.queryByRole('link', { name: 'Nutry' })).toBeNull()
    fireEvent.change(filter, { target: { value: '' } })
    expect(location.search).toBe('')
    expect(titles()).toEqual(projects.map(p => p.title))
  })
})
