/**
 * Lightweight topic catalog safe to bundle in client components (no 194-slug
 * server lookup table). Server components resolve explicit per-slug overrides
 * via `lib/topics.ts` and pass `topicKey` down on summaries.
 */
export type Topic = {
  /** absolute path to the topic icon under /public/topics (lowercase, static-export safe) */
  icon: string
  /** Custom monochrome symbols inherit theme ink; brands retain image rendering. */
  renderMode?: 'mask'
  /** short human label shown beside the glyph */
  label: string
  /** brand accent hex keyed to the topic's meaning */
  accent: string
}

const ACCENT = {
  teal: '#00e0b8',
  purple: '#7c5cff',
  orange: '#ff7a59',
  blue: '#4c9be8',
  violet: '#b16cea',
  green: '#34d399',
  amber: '#f5a623',
  indigo: '#6366f1',
  rose: '#f472b6',
  lime: '#a3e635',
  sky: '#38bdf8',
  hiking: '#5b9e6f',
} as const

export const TOPIC = {
  kubernetes: { icon: '/topics/kubernetes.png', label: 'Kubernetes', accent: ACCENT.teal },
  istio: { icon: '/topics/istio.png', label: 'Service Mesh', accent: ACCENT.purple },
  tekton: { icon: '/topics/tekton.png', label: 'CI/CD · Tekton', accent: ACCENT.teal },
  kustomize: { icon: '/topics/kustomize.png', label: 'Config · Kustomize', accent: ACCENT.teal },
  minikube: { icon: '/topics/minikube.png', label: 'Local Dev', accent: ACCENT.teal },
  gcp: { icon: '/topics/gcp.png', label: 'Google Cloud', accent: ACCENT.orange },
  react: { icon: '/topics/react.png', label: 'React', accent: ACCENT.teal },
  algorithms: { icon: '/topics/custom-v6/algorithms.svg', renderMode: 'mask', label: 'Algorithms', accent: ACCENT.orange },
  general: { icon: '/topics/technology.png', label: 'Field Notes', accent: ACCENT.orange },
  technology: { icon: '/topics/technology.png', label: 'Engineering', accent: ACCENT.teal },
  ai: { icon: '/topics/custom-v6/ai.svg', renderMode: 'mask', label: 'AI', accent: ACCENT.purple },
  maths: { icon: '/topics/technology.png', label: 'Mathematics', accent: ACCENT.blue },
  physics: { icon: '/topics/custom-v6/physics.svg', renderMode: 'mask', label: 'Physics', accent: ACCENT.violet },
  software: { icon: '/topics/custom-v6/software.svg', renderMode: 'mask', label: 'Software', accent: ACCENT.green },
  ee: { icon: '/topics/custom-v6/ee.svg', renderMode: 'mask', label: 'Electrical Eng', accent: ACCENT.amber },
  cosmology: { icon: '/topics/custom-v6/cosmology.svg', renderMode: 'mask', label: 'Cosmology', accent: ACCENT.indigo },
  chemistry: { icon: '/topics/technology.png', label: 'Chemistry', accent: ACCENT.rose },
  biology: { icon: '/topics/technology.png', label: 'Life Sciences', accent: ACCENT.lime },
  earth: { icon: '/topics/technology.png', label: 'Earth & Space', accent: ACCENT.sky },
  hiking: { icon: '/topics/technology.png', label: 'Hiking', accent: ACCENT.hiking },
} satisfies Record<string, Topic>

export type TopicKey = keyof typeof TOPIC

const TAG_RULES: Array<{ match: string[]; topic: Topic }> = [
  { match: ['istio', 'service mesh', 'envoy'], topic: TOPIC.istio },
  { match: ['tekton'], topic: TOPIC.tekton },
  { match: ['kustomize'], topic: TOPIC.kustomize },
  { match: ['minikube'], topic: TOPIC.minikube },
  { match: ['react'], topic: TOPIC.react },
  { match: ['algorithms'], topic: TOPIC.algorithms },
  { match: ['gcp'], topic: TOPIC.gcp },
  { match: ['kubernetes', 'containers', 'ci/cd', 'knative', 'skaffold'], topic: TOPIC.kubernetes },
  { match: ['cosmology', 'astrophysics', 'black hole', 'cosmic', 'relativity', 'spacetime'], topic: TOPIC.cosmology },
  { match: ['chemistry', 'biochemistry', 'molecules'], topic: TOPIC.chemistry },
  { match: ['biology', 'life sciences', 'epidemiology', 'ecology', 'evolution'], topic: TOPIC.biology },
  { match: ['earth science', 'geoscience', 'geophysics', 'climate', 'oceanography', 'meteorology', 'planetary science', 'orbital mechanics'], topic: TOPIC.earth },
  { match: ['hiking', 'trail-guide', 'trek', 'trekking'], topic: TOPIC.hiking },
  { match: ['ai', 'artificial intelligence', 'machine-learning', 'machine learning', 'deep-learning', 'deep learning', 'llm'], topic: TOPIC.ai },
  { match: ['electrical engineering', 'electronics', 'circuits', 'dsp', 'signal processing'], topic: TOPIC.ee },
  { match: ['physics', 'quantum', 'mechanics'], topic: TOPIC.physics },
  { match: ['software', 'programming', 'python', 'go', 'nodejs'], topic: TOPIC.software },
  { match: ['personal', 'general'], topic: TOPIC.general },
]

export function topicFromTags(tags?: string[]): Topic {
  const norm = (tags ?? []).map((t) => t.toLowerCase().trim())
  for (const rule of TAG_RULES) {
    if (rule.match.some((m) => norm.includes(m))) return rule.topic
  }
  return TOPIC.technology
}

export function topicKeyFromTags(tags?: string[]): TopicKey {
  const target = topicFromTags(tags)
  for (const [k, v] of Object.entries(TOPIC)) {
    if (v === target) return k as TopicKey
  }
  return 'technology'
}

export function resolveSummaryTopicKey(post: { topicKey?: TopicKey; tags?: string[] }): TopicKey {
  if (post.topicKey && post.topicKey in TOPIC) return post.topicKey
  return topicKeyFromTags(post.tags)
}

export function resolveSummaryTopic(post: { topicKey?: TopicKey; tags?: string[] }): Topic {
  return TOPIC[resolveSummaryTopicKey(post)]
}
