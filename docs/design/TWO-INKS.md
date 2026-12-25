# Two inks

The look of the landing page, the blog index and article header, the vector library and the hiking index. 24 December 2026.

The page is printed, and on each page one drawing is alive. That drawing obeys a real law, and the law is set next to it. Black is what has been printed. Red is what is happening now: the newest article, the part of a project that moves, the sun where it stands this minute, a note in handwriting.

| Page | The living drawing | Law beside it | Still version |
|---|---|---|---|
| `/` | A field of grain, one stalk per article, experiment and ten drawings, moved by wind | the phase of a gust over the field | `public/ink/field-*.avif` |
| `/blog/` | The rule under the title: the archive against time, or one curve for the chosen topic | the curve's own equation | the same path, drawn on the server |
| `/vectors/` | A seed head of 900 seeds that drifts 0.14° in 44 seconds | r = c√n, θ = n × angle | `public/ink/seed-*.avif`, inline SVG on phones |
| `/hiking/` | The sun over each walk, worked out for this minute | solar elevation | the sun's place at page load |

## Rules

1. One living drawing per page. Everything else is still, or answers a hand.
2. Slow enough to miss. Movement reads as wind over grass or a tide, never as an effect.
3. Phones, touch screens, data saving and reduced motion get the finished drawing as a picture: no canvas, no loop, no film. A phone's slider redraws the picture when it is moved, and only then. The mouse decides, not the width: a narrow window on a computer moves like a wide one, and the field shows its right-hand end there. A style sheet that hides a picture must show its living copy at that same width.
4. A drawing never delays the page. Scripts for it load when the browser is idle or the reader is near; the field and the seed head wait for the reader's first move.
   It times its first frames too: where they are slow (no graphics card, battery saver) it stops and stays still.
5. Generated films and engravings say that they are generated. They never stand in for a photograph of a real walk.
6. No cards, tints, shadows or rounded pictures. Lines separate the rows of a list and nothing else.
7. Labels are sentence case, 15 px, 13 px at the smallest. No italics: the serif has no italic, and a slanted roman looks cheap.

## Where things are

- `components/ink/`: tokens and type (`ink.module.css`, scoped to `.page`), the page frame, plates, films, `motion.ts` for when a drawing may move.
- `lib/ink/`: the laws. The field, the seed head, the sun and the topic curves, each with tests.
- `scripts/gen-ink.mts`: runs before `dev` and `build`. Writes the still field, article plates, a thumbnail file for each vector study in both themes, and artwork previews to `public/ink/` (gitignored).
- `cx('t-label wrap')` looks names up in the page's own CSS module and in the shared one, and throws in development on a name that is in neither.

## What this replaced

These are earlier decisions that the four pages no longer follow. The rest of the site still does.

| Before | Now | To put it back |
|---|---|---|
| 72rem column | 84rem | `--measure` in `ink.module.css` |
| Sticky header with breadcrumbs | Header scrolls away, no breadcrumbs (articles keep both) | `open` on `SiteNav` in `components/ink/page.tsx` |
| Word grid opens the landing page | It closes the page, in serif. No particles or live tile | `components/landing/grid-nav.tsx` is still here |
| Live lab previews on the landing page | Four line engravings | `components/landing/lab-matrix.tsx` is still here |
| Photo and video reels on hiking cards | One photograph per walk, cut along its skyline | `components/hiking/hike-media-card.tsx` is still here |
| Topic icons and pills | Words with counts | `TopicMarker` and `PostTag` are still here |
| Vector thumbnails inline in the page, all 1,000 at once | Files fetched as they come near, 54 first, then "Show all" | `FIRST_SHOWN` in `components/generative-svg/wall.tsx` |
| Vector cards of mixed height with an accent colour each | An even wall, one drawing in nine hung large | `wall.tsx` and `gallery.module.css` |

## Generated pictures

Made with BrandBrain on 24 December 2026. Each is captioned as generated wherever it is shown.

- `public/ink/film-{sea,ink,plotter}.*`: three six second films (Muse Video), re-encoded as AV1 and H.264, with a still for phones and reduced motion.
- `public/hiking/engravings/*.webp`: six engravings, one for each planned walk. They illustrate the kind of country, not a photographed place.

Everything else is drawn by code in this repository, or is an existing photograph or article picture.

## Before and after

`docs/design/two-inks/*.webp`: each page at 1440 and 390 px, before and after. Median Lighthouse performance on 24 December 2026, in a container without a graphics card (the vector library before is from `15980af`):

| Page | Phone before | Phone after | Desktop before | Desktop after |
|---|---|---|---|---|
| Landing | 69 | 94 | 62 | 100 |
| Blog | 99 | 99 | 97 | 100 |
| Vectors | 25 | 98 | 31 | 100 |
| Hiking | 90 | 100 | 72 | 100 |
| Article | 93 | 95 | not measured | 100 |
