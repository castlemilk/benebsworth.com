import type { Metadata } from 'next'
import { SiteNav } from '@/components/site/site-nav'
import { SiteFooter } from '@/components/site/site-footer'
import { Breadcrumb } from '@/components/site/breadcrumb'
import { LibraryList, type LearningEntry } from '@/components/learning/library-list'
import { getCourse } from '@/lib/study/load'

export const metadata: Metadata = { title: 'Learning', description: 'Notes, diagrams and self-tests from books and technical research.', alternates: { canonical: '/learning/' } }

export default function LearningPage() {
  const course = getCourse()
  const chapters = course.volumes.flatMap((volume) => volume.chapters)
  const entries: LearningEntry[] = [
    { id: 'mlsys', title: course.title, creator: course.sourceAuthor, description: 'Follow the cost of a model from training to deployment, with chapter notes, diagrams and audio.', type: 'Book', image: '/learning/ml-systems.webp', href: '/study/', detail: `${chapters.filter((chapter) => chapter.hasPacket).length} packets` },
    { id: 'kolibri', title: 'Kolibri: A sparse model as a system', creator: 'Aleph Alpha', description: 'Trace how Kolibri routes a token to a subset of its experts and what it keeps in memory.', type: 'Research', href: '/study/research/kolibri/', detail: 'Study packet' },
  ]
  return (
    <>
      <SiteNav />
      <main id="main-content" className="mx-auto w-full max-w-6xl px-4 pb-20 sm:px-8">
        <Breadcrumb items={[{ label: 'Home', href: '/' }, { label: 'Learning' }]} />
        <header className="learning-heading">
          <h1>Learning</h1>
          <p>My notes on the books and research papers I’m reading, with diagrams and questions to test what I’ve understood.</p>
        </header>
        <LibraryList entries={entries} />
      </main>
      <SiteFooter />
    </>
  )
}
