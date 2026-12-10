import { describe, expect, it } from 'vitest'
import { seoDescription } from './seo'

describe('seoDescription', () => {
  it('keeps concise descriptions unchanged', () => {
    expect(seoDescription('A concise useful summary.')).toBe('A concise useful summary.')
  })
  it('prefers a complete first sentence within the SERP budget', () => {
    const result = seoDescription('First sentence wins. '+ 'Detail. '.repeat(40))
    expect(result).toMatch(/^First sentence wins\./)
    expect(result.length).toBeLessThanOrEqual(160)
  })
  it('falls back to a substantial clause or word boundary instead of cutting mid-word', () => {
    const long = 'A very long opening clause with useful context, '+ 'and much more detail '.repeat(20)
    const result = seoDescription(long)
    expect(result.length).toBeLessThanOrEqual(160)
    expect(result).not.toMatch(/\b(and|the|of|to|with)…$/i)
  })
})
