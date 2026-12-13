// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { TelesisLive } from './telesis-live'

afterEach(() => {
  cleanup()
  localStorage.clear()
  vi.unstubAllGlobals()
})

it('lets a standalone reader check the public site on demand without a preview server', async () => {
  const request = vi.fn().mockResolvedValue(new Response(null, { status: 204 }))
  vi.stubGlobal('fetch', request)
  render(<TelesisLive standalone />)
  expect(screen.getByRole('group', { name: 'Embedded Telesis status monitor' })).toBeTruthy()
  expect(screen.getByText('Embedded view')).toBeTruthy()
  expect(screen.getByText('3 of 3 endpoints up')).toBeTruthy()
  expect(screen.getAllByRole('group', { name: /hourly status/ })).toHaveLength(3)
  const chart = screen.getByRole('group', { name: 'Homepage hourly status' })
  expect(chart.children).toHaveLength(24)
  expect(chart.querySelectorAll('[data-sample=up]')).toHaveLength(2)
  expect(chart.querySelectorAll('[data-sample=unavailable]')).toHaveLength(22)
  fireEvent.click(chart.children[22])
  expect(screen.getByText(/08:00 UTC · Up 200 · 331 ms/)).toBeTruthy()
  expect(screen.getByText(/Recorded Telesis checks/)).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Refresh checks' })).toBeNull()
  expect(request).not.toHaveBeenCalled()
  const links = screen.getAllByRole('link').map(link => link.getAttribute('href'))
  expect(links).toEqual(['https://benebsworth.com/', 'https://benebsworth.com/blog/', 'https://benebsworth.com/knowledge/'])
  fireEvent.click(screen.getByRole('button', { name: 'This browser' }))
  await screen.findByText(/HTTP HEAD from this browser to benebsworth.com/)
  expect(request.mock.calls.map(([url]) => url.href)).toEqual(links)
  expect(screen.getAllByText('Up · 204')).toHaveLength(3)
  fireEvent.click(screen.getByRole('button', { name: 'Telesis' }))
  expect(screen.getAllByText('Up · 200')).toHaveLength(3)
  expect(request).toHaveBeenCalledTimes(3)
})

it('keeps saved results separate from a new set of same-origin browser checks', async () => {
  const request = vi.fn().mockResolvedValueOnce(new Response(null, { status: 404 }))
    .mockResolvedValue(new Response(null, { status: 204 }))
  vi.stubGlobal('fetch', request)
  render(<TelesisLive />)
  await screen.findByText(/Recorded Telesis checks/)
  expect(request.mock.calls[0][0]).toBe('/api/telesis')
  expect(screen.getAllByText('Up · 200')).toHaveLength(3)
  fireEvent.click(screen.getByRole('button', { name: 'This browser' }))
  await screen.findByText(/HTTP HEAD from this browser/)
  expect(screen.getAllByText('Up · 204')).toHaveLength(3)
  expect(screen.queryByText(/Recorded Telesis/)).toBeNull()
  expect(request.mock.calls.slice(1).map(([url]) => url.pathname)).toEqual(['/', '/blog/', '/knowledge/'])
  for (const [url, options] of request.mock.calls.slice(1)) {
    expect(url.origin).toBe(location.origin)
    expect(options).toMatchObject({ method: 'HEAD', credentials: 'omit', cache: 'no-store' })
  }
})

it('does not mask reported failures or missing measurements with older successes', async () => {
  const at = new Date().toISOString()
  const request = vi.fn().mockResolvedValueOnce(Response.json([
    { path: '/', status: 'failed', http: 503, ms: 36, at },
    { path: '/blog/', status: 'timeout', ms: 10001, at },
    { path: '/knowledge/', status: 'unavailable' },
  ])).mockResolvedValueOnce(Response.json([{ path: '/', status: 'up', http: 200, ms: 101, at }]))
  vi.stubGlobal('fetch', request)
  render(<TelesisLive />)
  await screen.findByText('Failed · 503')
  expect(screen.getByText('0 of 3 endpoints up').getAttribute('data-state')).toBe('failed')
  expect(screen.getByRole('group', { name: /Homepage hourly status/ }).lastElementChild?.getAttribute('data-sample')).toBe('failed')
  expect(screen.getByRole('group', { name: /Blog hourly status/ }).lastElementChild?.getAttribute('data-sample')).toBe('timeout')
  expect(screen.getByRole('group', { name: /Knowledge graph hourly status/ }).lastElementChild?.getAttribute('data-sample')).toBe('unavailable')
  expect(screen.getByText('Timeout')).toBeTruthy()
  expect(screen.getByText('No result')).toBeTruthy()
  expect(screen.queryByText('Up · 200')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Refresh checks' }))
  await screen.findByText('101 ms')
  expect(screen.getByText('1 of 3 endpoints up').getAttribute('data-state')).toBe('unavailable')
  expect(screen.getByRole('group', { name: /Homepage hourly status/ }).children).toHaveLength(24)
  expect(screen.getAllByText('No result')).toHaveLength(2)
  expect(screen.queryByText(/Recorded Telesis/)).toBeNull()
})

it('keeps a failed hour red after recovery, across refreshes and separately from recorded checks', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockResolvedValue(new Response(null, { status: 200 })))
  const { unmount } = render(<TelesisLive standalone />)
  const samples = () => Array.from(screen.getByRole('group', { name: 'Homepage hourly status' }).children,
    element => element.getAttribute('data-sample')).filter(s => s !== 'unavailable')
  fireEvent.click(screen.getByRole('button', { name: 'This browser' }))
  await screen.findByText('2 of 3 endpoints up')
  expect(samples()).toEqual(['failed'])
  fireEvent.click(screen.getByRole('button', { name: 'Refresh checks' }))
  await screen.findByText('3 of 3 endpoints up')
  expect(samples()).toEqual(['failed'])
  fireEvent.click(screen.getByRole('button', { name: 'Telesis' }))
  expect(samples()).toEqual(['up', 'up'])
  unmount()
  render(<TelesisLive standalone />)
  fireEvent.click(screen.getByRole('button', { name: 'This browser' }))
  await screen.findByText(/HTTP HEAD from this browser/)
  expect(samples()).toEqual(['failed'])
})
