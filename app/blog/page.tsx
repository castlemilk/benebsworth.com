import type { Metadata } from 'next'
import { getPublishedPosts, type BlogPostSummary } from '@/lib/content'
import { topicKeyFor } from '@/lib/topics'
import { InkPage } from '@/components/ink/page'
import { ArchiveCurve } from '@/components/blog/archive-curve'
import { cx } from '@/components/blog/archive-cx'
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

  const postSummaries: BlogPostSummary[] = posts.map((p) => ({
    slug: p.slug,
    title: p.title,
    date: p.date,
    description: p.description,
    tags: p.tags,
    heroImage: p.heroImage,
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
    <InkPage>
      <JsonLd data={ld} />
      <header className={cx('wrap notes-head')}>
        <h1 className={cx('t-page notes-title')}>Engineering notes</h1>
        <ArchiveCurve dates={posts.map((p) => p.date)} topics={[...new Set(postSummaries.map((p) => p.topicKey!))]}>
          <p className={cx('t-deck')}>What I’ve learnt building software, running infrastructure and taking things apart. Benchmarks, diagrams and code you can try.</p>
        </ArchiveCurve>
      </header>
      <BlogContent posts={postSummaries} />
    </InkPage>
  )
}
