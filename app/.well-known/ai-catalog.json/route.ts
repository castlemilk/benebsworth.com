export const dynamic = 'force-static'

const SITE = 'https://benebsworth.com'

/**
 * AI Catalog — machine-readable manifest of the site's agent-facing resources,
 * per the emerging ai-catalog convention. Lets registries and agents discover
 * every machine surface in one fetch instead of guessing paths.
 */
export function GET() {
  const catalog = {
    $schema: 'https://agentready.org/schemas/ai-catalog.json',
    name: 'benebsworth.com',
    description:
      'Software, platform & hardware engineering writing: 118 long-form posts, a 71-chapter Machine Learning Systems study corpus, 30+ interactive lab simulations, and an LLM coding benchmark.',
    url: SITE,
    resources: [
      {
        type: 'llms.txt',
        url: `${SITE}/llms.txt`,
        description: 'Curated index of the site with per-post summaries and markdown links.',
      },
      {
        type: 'llms-full.txt',
        url: `${SITE}/llms-full.txt`,
        description: 'Complete text of all posts and study packets in a single response.',
      },
      {
        type: 'markdown-mirrors',
        url: `${SITE}/blog/`,
        description:
          'Every blog post and study chapter serves a markdown sibling at <url>/index.md, linked via <link rel="alternate" type="text/markdown">.',
      },
      {
        type: 'sitemap',
        url: `${SITE}/sitemap.xml`,
        description: 'XML sitemap of all canonical pages.',
      },
      {
        type: 'feed',
        url: `${SITE}/feed.xml`,
        description: 'RSS feed of new posts.',
      },
    ],
  }
  return new Response(JSON.stringify(catalog, null, 2), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  })
}
