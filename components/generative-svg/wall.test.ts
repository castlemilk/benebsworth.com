import { describe, expect, it } from 'vitest'
import { STUDIES } from '@/lib/generative-svg/model'
import { slim } from '@/scripts/ink-studies'
import { FIRST_SHOWN, hang, isLarge } from './wall'

describe('the wall', () => {
  it('hangs every study once, with real ones first', () => {
    const hung = hang(STUDIES)
    expect(new Set(hung).size).toBe(STUDIES.length)
    // Every name in the hanging order still exists: a misspelt one would leave the rest out of place.
    const usual = STUDIES[0]
    expect(hung.indexOf(usual)).toBe(FIRST_SHOWN)
  })
  it('hangs one in nine large, and none when there are only a few', () => {
    expect(Array.from({ length: 36 }, (_, i) => i).filter((i) => isLarge(i, 36))).toEqual([0, 13, 18, 31])
    expect(isLarge(0, 8)).toBe(false)
  })
  it('keeps every stroke, fill and label when it slims a drawing', () => {
    const svg = '<svg viewBox="0 0 320 240"><metadata>{}</metadata><polyline points="1.2345,2 3,4" fill="none" stroke="#111111" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="10" cy="10" r="5" fill="none" stroke="#111111" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="1" cy="1" r="2" fill="#b32624" stroke="none"/><text x="3" y="4" fill="#111111">n</text></svg>'
    expect(slim(svg)).toBe('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 240" width="320" height="240"><g stroke-linejoin="round" stroke-linecap="round" fill="none"><path d="M1.2 2L3 4M5 10a5 5 0 1 0 10 0a5 5 0 1 0 -10 0" stroke="#111111" stroke-width="2.4"/><circle cx="1" cy="1" r="2" fill="#b32624"/><text x="3" y="4" fill="#111111">n</text></g></svg>')
  })
})
