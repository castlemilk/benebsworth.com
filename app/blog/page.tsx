import type { Metadata } from 'next'
import { getPublishedPosts, type BlogPostSummary } from '@/lib/content'
import { topicKeyFor } from '@/lib/topics'
import { SiteNav } from '@/components/site/site-nav'
import { SiteFooter } from '@/components/site/site-footer'
import { Breadcrumb } from '@/components/site/breadcrumb'
import { FolioArchiveHeading } from '@/components/blog/folio-archive-heading'
import { BlogContent } from '@/components/blog/blog-content'
import { JsonLd, SITE_URL, breadcrumbLd, collectionPageLd } from '@/components/seo/json-ld'

export const metadata: Metadata = {
  title: 'Blog',
  description:
    'Engineering writing by Ben Ebsworth — Kubernetes, Istio service mesh, CI/CD, platform engineering, cloud (GCP/AWS) and hands-on field notes.',
  alternates: { canonical: '/blog/' },
  openGraph: {
    type: 'website',
    title: 'Blog · Ben Ebsworth',
    description: 'Kubernetes, service mesh, CI/CD, platform engineering and cloud — practical writing & field notes.',
    url: '/blog/',
    siteName: 'Ben Ebsworth',
    locale: 'en_AU',
  },
  twitter: { card: 'summary_large_image', title: 'Blog · Ben Ebsworth', creator: '@benebsworth', site: '@benebsworth' },
}

export default function BlogPage() {
  const posts = getPublishedPosts()

  const postSummaries: BlogPostSummary[] = posts.map((p, index) => ({
    slug: p.slug,
    title: p.title,
    date: p.date,
    description: p.description,
    tags: p.tags,
    // Non-featured cards render the compact thumbnail; only the lead card (index 0)
    // or posts without a generated thumbnail read heroImage.
    heroImage: index === 0 || !p.thumbnail ? p.heroImage : '',
    thumbnail: p.thumbnail,
    readingTime: p.readingTime,
    topicKey: topicKeyFor(p),
  }))

  const ld = [
    breadcrumbLd([
      { name: 'Home', url: `${SITE_URL}/` },
      { name: 'Blog', url: `${SITE_URL}/blog/` },
    ]),
    collectionPageLd({
      name: 'Blog · Ben Ebsworth',
      description: 'Long-form technical writing on Kubernetes, service mesh, CI/CD and developer experience.',
      url: `${SITE_URL}/blog/`,
      items: posts.map((p) => ({ name: p.title, url: `${SITE_URL}/blog/${p.slug}/` })),
    }),
  ]

  return (
    <>
      <JsonLd data={ld} />
      <SiteNav />
      <Breadcrumb items={[{ label: 'Home', href: '/' }, { label: 'Blog' }]} />

      <main id="main-content" className="folio-archive mx-auto w-full max-w-6xl px-4 pb-20 sm:px-8">
        <FolioArchiveHeading />

        <BlogContent posts={postSummaries} />
      </main>

      <SiteFooter />
    </>
  )
}
