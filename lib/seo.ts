/** Search-result metadata helpers. Editorial descriptions may be longer; meta descriptions need one concise SERP snippet. */
export function seoDescription(value: string, max = 160): string {
  const text = value.replace(/\s+/g, ' ').trim()
  if (text.length <= max) return text
  const takeSentence = (value: string) => value.match(/^.*?[.!?](?=\s|$)/)?.[0].trim()
  const first = takeSentence(text)
  if (first && first.length <= max) {
    let result = first
    let rest = text.slice(first.length).trim()
    while (rest) {
      const next = takeSentence(rest)
      if (!next || `${result} ${next}`.length > max) break
      result = `${result} ${next}`
      rest = rest.slice(next.length).trim()
    }
    return result
  }
  const clause = [...text.matchAll(/[—–;:,](?=\s)/g)]
    .map((match) => text.slice(0, match.index).trim())
    .filter((part) => part.length >= 80 && part.length <= max)
    .at(-1)
  if (clause) return clause
  const cut = text.slice(0, max - 1)
  const words = cut.slice(0, cut.lastIndexOf(' ')).trim().split(' ')
  while (words.length > 1 && /^(a|an|and|as|at|but|by|for|from|in|into|of|on|or|the|to|with)$/i.test(words.at(-1)!)) words.pop()
  return `${words.join(' ')}…`
}

export function clipAtWord(value: string, max: number): string {
  const text = value.replace(/\s+/g, ' ').trim()
  if (text.length <= max) return text
  const limit = Math.max(1, max - 1)
  const slice = text.slice(0, limit)
  const boundary = slice.lastIndexOf(' ')
  const end = boundary >= Math.floor(limit * 0.6) ? boundary : slice.length
  return `${slice.slice(0, end).trimEnd().replace(/[\s/+—–-]+$/, '')}…`
}
