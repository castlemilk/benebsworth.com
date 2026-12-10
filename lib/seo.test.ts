import { describe, expect, it } from 'vitest'
import { clipAtWord, seoDescription } from './seo'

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
  it('clips composed labels at a word boundary with an ellipsis', () => {
    expect(clipAtWord('Consensus / DeepSeek V4 Pro + Qwen3.8 Max Preview', 33)).toBe('Consensus / DeepSeek V4 Pro…')
    expect(clipAtWord('short label', 33)).toBe('short label')
  })
})
