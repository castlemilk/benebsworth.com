import type { Study } from './definition'
import { STUDIES } from './model'
import { renderStudySvg, type Appearance } from './render'

export const instruments = STUDIES.filter((s) => s.tags.includes('instrument-series'))
export const series = {
  'Studio 3D renders': STUDIES.filter((s) => s.tags.includes('studio-3d')),
  'Sci-Fi & futuristic': STUDIES.filter((s) => s.tags.includes('scifi')),
  'Realistic 3D & CAD': STUDIES.filter((s) => s.tags.includes('realistic')),
  'Vehicles & craft': STUDIES.filter((s) => s.tags.includes('vehicles')),
  'Botany & mycology': STUDIES.filter((s) => s.tags.includes('botanical')),
  'Chemistry & molecules': STUDIES.filter((s) => s.tags.includes('chemistry')),
  'Fluid & chaos': STUDIES.filter((s) => s.tags.includes('dynamics')),
  'Aerospace & propulsion': STUDIES.filter((s) => s.tags.includes('aerospace')),
  'Robotics & mecha': STUDIES.filter((s) => s.tags.includes('robotics')),
  'Energy & reactors': STUDIES.filter((s) => s.tags.includes('energy')),
  'Wave physics & optics': STUDIES.filter((s) => s.tags.includes('wave-physics')),
  'Molecular & biomedical': STUDIES.filter((s) => s.tags.includes('biomedical')),
  'Materials & geology': STUDIES.filter((s) => s.tags.includes('materials')),
  '3D geometry & knots': STUDIES.filter((s) => s.tags.includes('differential-geometry')),
  'Precision instruments': STUDIES.filter((s) => s.tags.includes('instruments')),
  'Deep-space cosmos': STUDIES.filter((s) => s.tags.includes('astrophysics')),
  'Quantum & particles': STUDIES.filter((s) => s.tags.includes('quantum')),
  'Cybernetics & robotics': STUDIES.filter((s) => s.tags.includes('cybernetics')),
  'HUD & starships': STUDIES.filter((s) => s.tags.includes('hud')),
  'AI & distributed': STUDIES.filter((s) => s.tags.includes('computing')),
  'Exotic math & fractals': STUDIES.filter((s) => s.tags.includes('scifi') && s.category === 'Mathematics'),
  'Sci-fi architecture': STUDIES.filter((s) => s.tags.includes('scifi') && s.tags.includes('architecture')),
  Xenobiology: STUDIES.filter((s) => s.tags.includes('scifi') && s.tags.includes('fauna')),
  'Fauna & wildlife': STUDIES.filter((s) => s.tags.includes('fauna')),
  'Astrophysics & quantum': STUDIES.filter(
    (s) => s.tags.includes('astrophysics') || s.tags.includes('quantum') || s.tags.includes('relativity'),
  ),
  'Folio plates': STUDIES.filter((s) => s.tags.includes('folio-plates')),
  'Life sciences': STUDIES.filter((s) => s.category === 'Biology' || s.category === 'Anatomy'),
  Biology: STUDIES.filter((s) => s.category === 'Biology'),
  Anatomy: STUDIES.filter((s) => s.category === 'Anatomy'),
  Instruments: instruments,
  'Design collection': STUDIES.filter((s) =>
    [
      'circuit-boards',
      'curve-studies',
      'spatial-structures',
      'optical-patterns',
      'symbol-forms',
      'print-cards',
    ].includes(s.tags[0]),
  ),
  Circuits: STUDIES.filter((s) => s.tags.includes('circuits')),
  Mathematics: STUDIES.filter(
    (s) =>
      s.tags.includes('curve-studies') || s.tags.includes('polar-curves') || s.tags.includes('parametric-curves'),
  ),
  Structures: STUDIES.filter((s) => s.tags.includes('spatial-structures') || s.tags.includes('wireframe')),
  Patterns: STUDIES.filter((s) => s.tags.includes('optical-patterns') || s.tags.includes('pattern')),
  Symbols: STUDIES.filter((s) => s.tags.includes('glyph')),
  Cards: STUDIES.filter((s) => s.tags.includes('print-cards')),
}
export function atlasInk(theme: Appearance['theme']): Partial<Appearance> {
  return { theme, palette: 'folio', weight: 2.2, guideOpacity: 0.75 }
}
export function specimenInk(study: Study, ink: Partial<Appearance>): Partial<Appearance> {
  if (
    (study.category !== 'Biology' &&
      !study.tags.includes('folio-plates') &&
      !study.tags.includes('scifi') &&
      !study.tags.includes('fauna')) ||
    ink.palette !== 'folio'
  )
    return ink
  const dark = ink.theme === 'dark'
  const [inkColor, accentColor] = study.tags.includes('botanical')
    ? dark
      ? ['#d1e5bd', '#97cf92']
      : ['#183d32', '#427246']
    : study.tags.includes('scifi') ||
        study.tags.includes('quantum') ||
        study.tags.includes('astrophysics') ||
        study.tags.includes('marine') ||
        study.tags.includes('optics') ||
        study.tags.includes('mineralogy') ||
        study.id === 'diatom-valve' ||
        study.id === 'double-helix'
      ? dark
        ? ['#cbe3f2', '#6fd4d8']
        : ['#143850', '#1d6f7a']
      : study.tags.includes('horology') || study.tags.includes('architecture') || study.tags.includes('aerospace')
        ? dark
          ? ['#ece2cf', '#e2a96e']
          : ['#26313a', '#9c4e24']
        : dark
          ? ['#f4daca', '#f19d89']
          : ['#51332e', '#b04e38']
  return { ...ink, palette: 'custom', inkColor, accentColor, weight: 1.8 }
}
export const nightInk: Partial<Appearance> = {
  theme: 'dark',
  palette: 'monochrome',
  weight: 1.8,
  guideOpacity: 0.8,
}

// Cross a large part of the range per step without skipping any attainable value.
function stride(count: number) {
  const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a)
  let n = Math.max(1, Math.round(count * 0.382))
  while (gcd(count, n) !== 1) n++
  return n
}

// A contact sheet is a deterministic sequence. Edition zero is the authored set.
export function edition(
  number: number,
  root?: Study,
  ink: Partial<Appearance> = nightInk,
  collection: readonly Study[] = instruments,
) {
  if (!Number.isSafeInteger(number) || number < 0 || number > 9999) throw new Error('Invalid edition')
  const studies = root
    ? [
        root,
        ...neighbours(root)
          .slice(0, 15)
          .map((edge) => edge.study),
      ]
    : collection
  return studies.map((study) => {
    const values = Object.fromEntries(
      study.parameters.map((p) => {
        const count = 1 + Math.round((p.max - p.min) / p.step)
        const offset = Math.round((p.initial - p.min) / p.step)
        const index = (offset + number * stride(count)) % count
        return [p.key, Number((p.min + index * p.step).toFixed(10))]
      }),
    )
    // Drawn when first asked for: a sheet is far down its page, and drawing all of it at once blocks a phone.
    let svg = ''
    return { study, values, get svg() { return (svg ||= renderStudySvg(study, values, specimenInk(study, ink))) } }
  })
}

// Nested SVG viewports retain titles and recipes, and can be ungrouped independently.
export function sheetSvg(items: ReturnType<typeof edition>) {
  const height = 240 * Math.ceil(items.length / 4)
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="${height}" viewBox="0 0 1280 ${height}"><title>Vector atlas</title>${items.map(({ study, svg }, i) => `<g id="${study.id}" transform="translate(${(i % 4) * 320} ${Math.floor(i / 4) * 240})">${svg}</g>`).join('')}</svg>`
}

const STUDY_COUNT = STUDIES.length
const tagFreqList: number[] = []
const tagIdfList: number[] = []
const tagLabelList: string[] = []
const tagIndexByName = new Map<string, number>()
const studiesByTag: number[][] = []
const studyIndexById = new Map<string, number>()

for (let i = 0; i < STUDY_COUNT; i++) {
  const study = STUDIES[i]
  studyIndexById.set(study.id, i)
  for (const tag of study.tags) {
    let tid = tagIndexByName.get(tag)
    if (tid === undefined) {
      tid = tagFreqList.length
      tagIndexByName.set(tag, tid)
      tagFreqList.push(0)
      tagIdfList.push(0)
      tagLabelList.push(tag.replaceAll('-', ' '))
      studiesByTag.push([])
    }
    tagFreqList[tid]++
    studiesByTag[tid].push(i)
  }
}
for (let tid = 0; tid < tagFreqList.length; tid++) {
  tagIdfList[tid] = Math.log(STUDY_COUNT / tagFreqList[tid])
}

const studiesByCategory = new Map<string, number[]>()
const studiesByProvenance = new Map<string, number[]>()
const cleanProvenance = new Map<string, string>()
for (let i = 0; i < STUDY_COUNT; i++) {
  const s = STUDIES[i]
  let catArr = studiesByCategory.get(s.category)
  if (!catArr) {
    catArr = []
    studiesByCategory.set(s.category, catArr)
  }
  catArr.push(i)
  let provArr = studiesByProvenance.get(s.provenance)
  if (!provArr) {
    provArr = []
    studiesByProvenance.set(s.provenance, provArr)
    cleanProvenance.set(s.provenance, s.provenance.replaceAll('-', ' '))
  }
  provArr.push(i)
}

// Reusable scratch buffers for zero-allocation O(deg) neighbour scoring at 420+ studies
const scoreBuf = new Float64Array(STUDY_COUNT)
const bestTagBuf = new Int32Array(STUDY_COUNT).fill(-1)
const bestFreqBuf = new Int32Array(STUDY_COUNT)
const touchedBuf = new Int32Array(STUDY_COUNT)

type NeighbourEdge = { study: Study; score: number; reason: string }
const neighbourCache = new WeakMap<Study, readonly NeighbourEdge[]>()

// Prefer specific shared concepts over ubiquitous series tags. Every edge has a readable reason.
export function neighbours(root: Study) {
  const cached = neighbourCache.get(root)
  if (cached) return cached
  const rootIdx = studyIndexById.get(root.id) ?? -1
  let touchedCount = 0

  const touch = (idx: number) => {
    if (scoreBuf[idx] === 0 && bestTagBuf[idx] === -1) {
      touchedBuf[touchedCount++] = idx
    }
  }

  for (let t = 0; t < root.tags.length; t++) {
    const tid = tagIndexByName.get(root.tags[t])
    if (tid === undefined) continue
    const idf = tagIdfList[tid]
    const freq = tagFreqList[tid]
    const list = studiesByTag[tid]
    for (let k = 0; k < list.length; k++) {
      const idx = list[k]
      if (idx === rootIdx) continue
      touch(idx)
      scoreBuf[idx] += idf
      if (bestTagBuf[idx] === -1 || freq < bestFreqBuf[idx]) {
        bestTagBuf[idx] = tid
        bestFreqBuf[idx] = freq
      }
    }
  }

  const catList = studiesByCategory.get(root.category)
  if (catList) {
    for (let k = 0; k < catList.length; k++) {
      const idx = catList[k]
      if (idx === rootIdx) continue
      touch(idx)
      scoreBuf[idx] += 1
    }
  }

  const provList = studiesByProvenance.get(root.provenance)
  if (provList) {
    for (let k = 0; k < provList.length; k++) {
      const idx = provList[k]
      if (idx === rootIdx) continue
      touch(idx)
      scoreBuf[idx] += 0.25
    }
  }

  const MAX_NEIGHBOURS = 32
  const topIdx = new Int32Array(MAX_NEIGHBOURS)
  const topScore = new Float64Array(MAX_NEIGHBOURS)
  const topTid = new Int32Array(MAX_NEIGHBOURS)
  let topLen = 0
  let minTopScore = -1

  for (let k = 0; k < touchedCount; k++) {
    const idx = touchedBuf[k]
    const score = scoreBuf[idx]
    const tid = bestTagBuf[idx]
    scoreBuf[idx] = 0
    bestTagBuf[idx] = -1
    if (score <= 0) continue
    if (topLen < MAX_NEIGHBOURS || score > minTopScore) {
      let pos = topLen < MAX_NEIGHBOURS ? topLen++ : MAX_NEIGHBOURS - 1
      while (pos > 0 && score > topScore[pos - 1]) {
        topIdx[pos] = topIdx[pos - 1]
        topScore[pos] = topScore[pos - 1]
        topTid[pos] = topTid[pos - 1]
        pos--
      }
      topIdx[pos] = idx
      topScore[pos] = score
      topTid[pos] = tid
      minTopScore = topScore[topLen - 1]
    }
  }

  const rootCatLabel = root.category
  const rootProvLabel = cleanProvenance.get(root.provenance) ?? root.provenance.replaceAll('-', ' ')
  const result: NeighbourEdge[] = new Array(topLen)
  for (let k = 0; k < topLen; k++) {
    const study = STUDIES[topIdx[k]]
    const tid = topTid[k]
    const reason = tid !== -1 ? tagLabelList[tid] : study.category === root.category ? rootCatLabel : rootProvLabel
    result[k] = { study, score: topScore[k], reason }
  }
  neighbourCache.set(root, result)
  return result
}
