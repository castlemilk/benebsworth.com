import { HandUnderline } from '../mdx/hand-underline'

/**
 * OpeningQuestion — the packet's cold-open hook, styled as a structural
 * folio card: hairline rules above and below (never a tinted fill, per the
 * reading-surface direction), a red handwritten label underlined by the
 * measured hand stroke, and the question itself in large italic serif.
 *
 * The eye-catcher is editorial, not chrome: on a page full of learning
 * tooling (chips, actions, the audio player card) the hook stands apart
 * precisely because it is typography rather than UI.
 */
export function OpeningQuestion({ question }: { question: string }) {
  return (
    <aside className="study-opening-question not-prose" aria-label="The opening question">
      <p className="study-opening-question-label">
        <HandUnderline>the opening question</HandUnderline>
      </p>
      <p className="study-opening-question-text">{question}</p>
    </aside>
  )
}
