// @vitest-environment jsdom
import { cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { PageTurn } from './page-turn'

const route = vi.hoisted(() => ({ path: '/blog/' }))
vi.mock('next/navigation', () => ({ usePathname: () => route.path }))

const line = () => document.querySelector('.page-turn')
/** A link that Next has taken over calls preventDefault; a plain one is left to the browser. */
function page(href: string, takenOver = true) {
  const tree = () => <><a href={href} onClick={(event) => takenOver && event.preventDefault()}>Go</a><PageTurn /></>
  const view = render(tree())
  return { press: () => fireEvent.click(view.getByText('Go')), arrive: (path: string) => { route.path = path; view.rerender(tree()) } }
}

beforeEach(() => { route.path = '/blog/'; window.history.replaceState(null, '', '/blog/') })
afterEach(cleanup)

it('draws the line from the click until the next page arrives, and not when you come back', () => {
  const { press, arrive } = page('/lab/')
  expect(line()).toBeNull()
  press()
  expect(line()).not.toBeNull()
  arrive('/lab/')
  expect(line()).toBeNull()
  arrive('/blog/')
  expect(line()).toBeNull()
})

it.each([
  ['a place on the same page', '/blog/#notes', true],
  ['another site', 'https://example.com/lab/', true],
])('stays out of the way for %s', (_, href, takenOver) => {
  page(href, takenOver).press()
  expect(line()).toBeNull()
})
