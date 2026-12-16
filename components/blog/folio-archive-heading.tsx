import { HandUnderline } from '@/components/mdx/hand-underline'

export function FolioArchiveHeading() {
  return (
    <header className="folio-archive-heading">
      <h1>Engineering <HandUnderline>notes</HandUnderline></h1>
      <p className="folio-archive-intro">What I’ve learnt building software, running infrastructure and taking things apart. Benchmarks, diagrams and code you can try.</p>
    </header>
  )
}
