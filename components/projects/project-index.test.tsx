// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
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
    expect(screen.getByRole('link', { name: 'Visit Micropod' }).getAttribute('href')).toBe(
      'https://castlemilk.github.io/micropod/',
    )
  })

  it('restores a shared URL, leaves unrelated parameters alone and ignores unknown technologies', () => {
    history.replaceState(null, '', '/projects/?ref=test&technology=Kubernetes#list')
    render(<ProjectIndex projects={getAllProjects()} />)
    const filter = screen.getByRole('combobox') as HTMLSelectElement
    expect(filter.value).toBe('Kubernetes')
    expect(screen.getAllByRole('heading', { level: 2 }).map((el) => el.textContent)).toEqual([
      'Paprika',
      'Cuttlefish',
    ])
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
    expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(getAllProjects().length)
    act(() => {
      history.replaceState(null, '', '/projects/?technology=Rust')
      window.dispatchEvent(new PopStateEvent('popstate'))
    })
    expect(filter.value).toBe('Rust')
    expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('Micropod')
  })

  it('keeps the catalogue order, count and accessible project links through a filter and reset', () => {
    const projects = getAllProjects()
    render(<ProjectIndex projects={projects} />)
    const filter = screen.getByRole('combobox', { name: 'Filter projects by technology' })
    const titles = () => screen.getAllByRole('heading', { level: 2 }).map((el) => el.textContent)
    const options = screen.getAllByRole('option').map((el) => el.textContent)
    expect(options.filter((value) => value === 'Kubernetes')).toHaveLength(1)
    fireEvent.change(filter, { target: { value: 'Kubernetes' } })
    const selected = projects.filter((p) => p.technologies.some((t) => t.text === 'Kubernetes'))
    expect(location.search).toBe('?technology=Kubernetes')
    expect(titles()).toEqual(selected.map((p) => p.title))
    expect(screen.getByRole('status').textContent).toBe(`${selected.length} of ${projects.length} projects`)
    expect(screen.getByRole('link', { name: 'Paprika' }).getAttribute('href')).toMatch(/^\/projects\/paprika\/?$/)
    expect(screen.queryByRole('link', { name: 'Nutry' })).toBeNull()
    fireEvent.change(filter, { target: { value: '' } })
    expect(location.search).toBe('')
    expect(titles()).toEqual(projects.map((p) => p.title))
  })
})

describe('illustrated project index', () => {
  it('keeps every description, technology and project link available in Focus', () => {
    const entries = getAllProjects()
    history.replaceState(null, '', '/projects/?focus=micropod&ref=home')
    const { container } = render(<ProjectIndex projects={entries} />)
    for (const [i, p] of entries.entries()) {
      expect(screen.getByRole('heading', { level: 2 }).textContent).toBe(p.title)
      expect(screen.getByRole('link', { name: p.title }).getAttribute('href')).toMatch(
        new RegExp('/projects/' + p.slug + '/?$'),
      )
      expect(screen.getByText(p.description)).toBeTruthy()
      const tech = screen.getByRole('list', { name: 'Built with' })
      expect(
        within(tech)
          .getAllByRole('listitem')
          .map((el) => el.textContent),
      ).toEqual(p.technologies.map((t) => t.text))
      expect(container.querySelector('svg[data-project-print]')?.getAttribute('data-project-print')).toBe(p.slug)
      const number = screen.getByRole('button', { name: 'Show ' + p.title, pressed: true })
      expect(number.textContent).toBe(String(i + 1).padStart(2, '0'))
      fireEvent.keyDown(number, { key: 'ArrowRight' })
    }
    expect(location.search).toBe('?focus=micropod&ref=home')
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Show Micropod' }))
    fireEvent.click(screen.getByRole('button', { name: 'Index' }))
    expect(location.search).toBe('?ref=home')
    expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(entries.length)
  })

  it('uses stable numbers and a valid selection when the technology changes', () => {
    history.replaceState(null, '', '/projects/?focus=schol&technology=Kubernetes#list')
    render(<ProjectIndex projects={getAllProjects()} />)
    expect(screen.getByRole('button', { name: 'Index', pressed: true })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Focus' }))
    expect(screen.getByRole('button', { name: 'Show Paprika', pressed: true }).textContent).toBe('02')
    fireEvent.click(screen.getByRole('button', { name: 'Previous project' }))
    expect(screen.getByRole('button', { name: 'Show Cuttlefish', pressed: true }).textContent).toBe('03')
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'Rust' } })
    expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('Micropod')
    expect(screen.queryByRole('button', { name: 'Next project' })).toBeNull()
    expect(location.search).toBe('?focus=micropod&technology=Rust')
    expect(location.hash).toBe('#list')
    fireEvent.click(screen.getByRole('button', { name: 'Index' }))
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'Kubernetes' } })
    fireEvent.click(screen.getByRole('button', { name: 'Focus' }))
    expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('Paprika')
  })
})
