import { MDXRemote } from 'next-mdx-remote/rsc'
import { BASE_MDX_CUSTOM_TAGS, baseMdxComponents } from './base-mdx-components'
import { KatexStyles } from './lazy-katex'
import { mdxOptions } from './mdx-options'

/** True when MDX prose contains TeX math or an Equation/AudioOverview block. */
function hasMathContent(source: string): boolean {
  if (/<(?:Equation|AudioOverview)\b/.test(source)) return true
  const stripped = source.replace(/```[\s\S]*?```/g, '').replace(/`[^`]+`/g, '')
  return /\$\$[\s\S]+?\$\$|(?<!\\)\$(?!\s)[^$\n]+?(?<!\s)\$/.test(stripped)
}

/** True when MDX prose invokes a custom JSX component outside the pure-server base set. */
function needsExtendedMdxComponents(source: string): boolean {
  const stripped = source.replace(/```[\s\S]*?```/g, '').replace(/`[^`]+`/g, '')
  for (const match of stripped.matchAll(/<([A-Z][A-Za-z0-9]*)\b/g)) {
    if (!BASE_MDX_CUSTOM_TAGS.has(match[1])) return true
  }
  return false
}

export async function MdxContent({
  source,
  slug,
  imageBasePath,
}: {
  source: string
  slug?: string
  imageBasePath?: string
}) {
  const basePath = imageBasePath ?? (slug ? `/blog/${slug}` : undefined)
  const needsKatex = hasMathContent(source)
  const components = needsExtendedMdxComponents(source)
    ? (await import('./mdx-components')).mdxComponents
    : baseMdxComponents
  return (
    <div className="prose dark:prose-invert max-w-none prose-pre:text-[#ececf0] prose-pre:rounded-xl prose-pre:px-5 prose-pre:py-4 prose-pre:overflow-x-auto [&_[data-rehype-pretty-code-figure]]:my-7 prose-code:bg-transparent prose-code:p-0 prose-code:font-normal prose-code:before:content-none prose-code:after:content-none">
      {needsKatex && <KatexStyles />}
      <MDXRemote
        source={source}
        components={components}
        options={mdxOptions(basePath)}
      />
    </div>
  )
}
