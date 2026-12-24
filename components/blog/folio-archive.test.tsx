import React from 'react'
import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { FolioEntry } from './folio-entry'

describe('research folio archive', () => {
  it('keeps the entry semantic without pointer tracking or fake actions', () => {
    const html = renderToStaticMarkup(<FolioEntry accent="#123456"><h2>A real title</h2><p>Article summary</p></FolioEntry>)
    expect(html).toContain('<article')
    expect(html).toContain('Article summary')
    expect(html).not.toContain('<button')
  })
})
