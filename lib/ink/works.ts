import { getPublishedPosts } from '@/lib/content'
import { STUDIES } from '@/lib/generative-svg/model'
import { studyUrl } from '@/lib/generative-svg/registry'
import { LAB_DEMO_EFFECTS } from '@/lib/lab/registry'
import type { Works } from './field'

/** One stalk of oats stands for this many drawings, so the back row stays a row of plants and not a hedge. */
export const DRAWINGS_PER_STALK = 10

export const DRAWING_COUNT = STUDIES.length

/** Everything on the site that grows in the landing field: articles newest first, experiments and drawings. */
export function fieldWorks(): Works {
  return {
    posts: getPublishedPosts().map((post) => ({ t: post.title, h: `/blog/${post.slug}/`, m: post.readingTime })),
    labs: LAB_DEMO_EFFECTS.map((effect) => ({ t: effect.title, h: `/lab/${effect.slug}/` })),
    drawings: STUDIES.filter((_, i) => i % DRAWINGS_PER_STALK === 0).map((study) => ({ t: study.title, h: studyUrl(study) })),
  }
}
