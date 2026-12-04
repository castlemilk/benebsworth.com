---
title: A still crystal barely diffracts
date: '2026-12-02T00:00:00.000Z'
description: >-
  The Ewald sphere shows why a stationary single crystal in a monochromatic
  X-ray beam gives almost no reflections, and why turning it, or switching to
  electrons, changes that.
labels: 'chemistry,crystallography,x-ray-diffraction,reciprocal-lattice'
draft: false
release: true
heroImage: /blog/a-still-crystal-barely-diffracts/hero.webp
takeaways:
  - >-
    Cu Kα1 radiation (1.5406 Å) permits 112 reflections from copper, yet a
    crystal held still with a 0.002 Å⁻¹ tolerance has 0.24 of them excited on
    average, and a perfect crystal has none.
  - >-
    A reflection of spacing d is excited at a random orientation with
    probability τd, the tolerance divided by the length of its
    reciprocal-lattice vector.
  - >-
    One full turn about [001] sweeps the sphere through a horn torus holding
    3π/16 = 58.9% of the limiting sphere: copper records 68 of its 112
    reflections and 44 stay blind.
  - >-
    At 200 kV an electron wavelength of 0.02508 Å makes the sphere 144
    reciprocal-lattice spacings in radius, and 20 copper reflections light at
    once along [100].
markdown_url: /blog/a-still-crystal-barely-diffracts/
canonical_url: 'https://benebsworth.com/blog/a-still-crystal-barely-diffracts/'
---
## Key takeaways

- Cu Kα1 radiation (1.5406 Å) permits 112 reflections from copper, yet a crystal held still with a 0.002 Å⁻¹ tolerance has 0.24 of them excited on average, and a perfect crystal has none.
- A reflection of spacing d is excited at a random orientation with probability τd, the tolerance divided by the length of its reciprocal-lattice vector.
- One full turn about [001] sweeps the sphere through a horn torus holding 3π/16 = 58.9% of the limiting sphere: copper records 68 of its 112 reflections and 44 stay blind.
- At 200 kV an electron wavelength of 0.02508 Å makes the sphere 144 reciprocal-lattice spacings in radius, and 20 copper reflections light at once along [100].

Put a single crystal of copper in a beam of Cu Kα1 X-rays and ask what lands on the detector. Bragg's law suggests the answer: every set of planes with a spacing large enough reflects, so we should see a pattern of spots, one per plane. Copper has 112 such reflections at this wavelength. Hold the crystal still, though, and the number you actually record is most likely zero.

The famous 1912 photograph by Friedrich, Knipping and Laue did show spots from a stationary crystal, and that is the catch. Their beam was white. With one wavelength and one orientation, Bragg's law is a coincidence that almost never happens, and the cleanest way I know to see why is a construction Paul Ewald introduced in 1913 and set out in full in 1921.

Assume familiarity with Bragg's law, Miller indices and the reciprocal lattice. Throughout, the crystal is cubic with lattice parameter $a$, the beam is a monochromatic plane wave of wavelength $\lambda$, and scattering is elastic and single (the kinematic approximation). Wavevectors follow the crystallographer's convention with no $2\pi$, so $|\mathbf{k}| = 1/\lambda$ and the reciprocal-lattice vector of the reflection $hkl$ is $\mathbf{G} = (h,k,l)/a$. The observable is a count: how many reflections are excited.

## One sphere, one condition

A crystal can only change a wave's momentum by a reciprocal-lattice vector, and elastic scattering cannot change its length. Those two statements together are the whole of diffraction geometry.

> [Equation component] Labeled display-math block (KaTeX-rendered). Wraps a `$$...$$` math expression with an optional `id` for cross-references, an explicit `number` like "(3.2)", and a short `caption` shown below in monospace muted text. The math is rendered server-side via `remark-math` + `rehype-katex` (Katex is the rendering engine, not MathJax). Use this for the *important* equations — the ones the reader should remember, the ones the post's argument hinges on. A 2,000-word post should have 3-5 numbered equations, not 30; the rest stay as inline `$...$` math in running prose. Cross-reference via `<a href="#eqn:...">equation (1)</a>`.

```latex
\mathbf{k}_{\text{out}} = \mathbf{k}_{\text{in}} + \mathbf{G}, \qquad \left|\mathbf{k}_{\text{in}} + \mathbf{G}\right| = \frac{1}{\lambda}
```

$$
\mathbf{k}_{\text{out}} = \mathbf{k}_{\text{in}} + \mathbf{G}, \qquad \left|\mathbf{k}_{\text{in}} + \mathbf{G}\right| = \frac{1}{\lambda}
$$

Draw $\mathbf{k}_{\text{in}}$ so that its tip sits on the origin $O$ of the reciprocal lattice, and call its tail $C$. The second equality says the distance from $C$ to the lattice point $\mathbf{G}$ equals $1/\lambda$. So a reflection happens exactly when a lattice point lies on a sphere of radius $1/\lambda$ centred on $C$. That is the Ewald sphere. The origin is always on it, and the diffracted beam points from $C$ to whichever other lattice point happens to be on it too.

Squaring equation (1) gives $2\,\mathbf{k}_{\text{in}}\cdot\mathbf{G} + G^2 = 0$. If the beam makes an angle $\theta$ with the reflecting planes, then $\mathbf{k}_{\text{in}}\cdot\mathbf{G} = -(G/\lambda)\sin\theta$, and we get a familiar result back.

> [Equation component] Labeled display-math block (KaTeX-rendered). Wraps a `$$...$$` math expression with an optional `id` for cross-references, an explicit `number` like "(3.2)", and a short `caption` shown below in monospace muted text. The math is rendered server-side via `remark-math` + `rehype-katex` (Katex is the rendering engine, not MathJax). Use this for the *important* equations — the ones the reader should remember, the ones the post's argument hinges on. A 2,000-word post should have 3-5 numbered equations, not 30; the rest stay as inline `$...$` math in running prose. Cross-reference via `<a href="#eqn:...">equation (1)</a>`.

```latex
|\mathbf{G}| = \frac{2\sin\theta}{\lambda} \;\Longleftrightarrow\; \lambda = 2d\sin\theta, \qquad d = \frac{1}{|\mathbf{G}|} = \frac{a}{\sqrt{h^2+k^2+l^2}}
```

$$
|\mathbf{G}| = \frac{2\sin\theta}{\lambda} \;\Longleftrightarrow\; \lambda = 2d\sin\theta, \qquad d = \frac{1}{|\mathbf{G}|} = \frac{a}{\sqrt{h^2+k^2+l^2}}
$$

Let's put digits in. Copper is face-centred cubic with $a = 3.6149$ Å, so its 111 planes are $d = 3.6149/\sqrt{3} = 2.0871$ Å apart. With $\lambda = 1.5406$ Å, $\sin\theta = 0.36908$ and the scattering angle is $2\theta = 43.32°$. Since $\sin\theta \le 1$, no lattice point further than $2/\lambda$ from the origin can ever reflect. That ball is the limiting sphere, and for copper it holds 112 allowed reflections in 8 families (counting $hkl$ and its opposite $\bar h\bar k\bar l$ separately, as a detector does, and leaving out the origin), from 111 out to 420 with $d \ge 0.770$ Å.

![The Ewald construction for copper in Cu Kα1 radiation at a rotation of 71.87 degrees: the rose sphere of radius 1/λ touches the lattice origin, and only the 111 and 11−1 points sit on it, each with an amber diffracted beam at 2θ = 43.32 degrees.](/blog/a-still-crystal-barely-diffracts/ewald-construction.webp)

Now the failed prediction is easy to see. Equation (2) says which reflections are possible. Equation (1) says which are happening, and it asks a discrete set of points to sit on a surface of zero thickness. For a perfect, infinite crystal and one exact wavelength, a generic orientation puts none of the 112 there.

> [Callout component] Styled info-block component (ported from the feelingdesigner project at ~/projects/feelingdesigner). Renders a rounded card with a tinted background, a 1px left accent bar in the type-specific colour, a quarter-circle SVG in the top-left corner that visually "cuts" the corner, and a floating icon badge that sits half-off the top edge. Seven types are available, each with its own accent colour and icon: info (blue, Info icon, neutral information), warning (yellow, AlertCircle, subtle caution), success (blue, CheckCircle, positive confirmation), error (red, XCircle, something is wrong), thinking (orange, Brain, an insight or mental model), feeling (red, Heart, a subjective observation), and doing (yellow, Hammer, a practical step to take). Used in the post to highlight key insights, contrasts, and gotchas without breaking the prose flow.

The centring matters for the count and for nothing else here. A primitive lattice allows every $hkl$, body-centred needs $h+k+l$ even, and face-centred needs $h$, $k$, $l$ all even or all odd. So iron's first lines are 110, 200, 211 and copper's are 111, 200, 220. The absent sites are still drawn on the Lab's plate, as hollow circles.

## How rare is a reflection?

Real crystals are finite and a little mosaic, and no beam is perfectly monochromatic, so each lattice point is a small blob and the sphere is a thin shell. I'll lump all of that into one tolerance $\tau$ on the excitation error, the radial distance of a lattice point from the sphere.

> [Equation component] Labeled display-math block (KaTeX-rendered). Wraps a `$$...$$` math expression with an optional `id` for cross-references, an explicit `number` like "(3.2)", and a short `caption` shown below in monospace muted text. The math is rendered server-side via `remark-math` + `rehype-katex` (Katex is the rendering engine, not MathJax). Use this for the *important* equations — the ones the reader should remember, the ones the post's argument hinges on. A 2,000-word post should have 3-5 numbered equations, not 30; the rest stay as inline `$...$` math in running prose. Cross-reference via `<a href="#eqn:...">equation (1)</a>`.

```latex
s = \left|\mathbf{k}_{\text{in}} + \mathbf{G}\right| - \frac{1}{\lambda}, \qquad |s| \le \tau
```

$$
s = \left|\mathbf{k}_{\text{in}} + \mathbf{G}\right| - \frac{1}{\lambda}, \qquad |s| \le \tau
$$

How often is that satisfied? For a randomly oriented crystal, a lattice point at distance $G$ from the origin is spread uniformly over a sphere of radius $G$. The condition $|s|\le\tau$ confines it to a zone between two planes perpendicular to the beam, and a line of algebra on equation (3) shows the zone is exactly $2\tau$ wide. Archimedes' hat-box theorem says the area of such a zone depends only on its width, so the chance is $2\tau/2G$.

> [Equation component] Labeled display-math block (KaTeX-rendered). Wraps a `$$...$$` math expression with an optional `id` for cross-references, an explicit `number` like "(3.2)", and a short `caption` shown below in monospace muted text. The math is rendered server-side via `remark-math` + `rehype-katex` (Katex is the rendering engine, not MathJax). Use this for the *important* equations — the ones the reader should remember, the ones the post's argument hinges on. A 2,000-word post should have 3-5 numbered equations, not 30; the rest stay as inline `$...$` math in running prose. Cross-reference via `<a href="#eqn:...">equation (1)</a>`.

```latex
P_{hkl} = \frac{\tau}{G} = \tau\, d_{hkl}, \qquad \langle n \rangle = \tau \sum_{hkl} d_{hkl}
```

$$
P_{hkl} = \frac{\tau}{G} = \tau\, d_{hkl}, \qquad \langle n \rangle = \tau \sum_{hkl} d_{hkl}
$$

For copper's 112 reflections the spacings sum to 122.1 Å. A tolerance of 0.002 Å⁻¹ is generous: it corresponds to a crystallite only 500 Å across. Even so, $\langle n\rangle = 0.244$, and a Monte Carlo over random orientations finds something lit in about one orientation out of five. Tighten the tolerance tenfold, which is closer to a decent crystal, and it is 0.024. Send $\tau$ to zero and the count goes to zero with it. That is the title of this post, with a number attached.

## Turning the crystal

So we have to move something. The oldest fix is to rotate the crystal about an axis perpendicular to the beam, which turns the reciprocal lattice about the same axis through $O$. I'll take the axis along [001]. Each lattice point then rides a circle of radius $\xi = \sqrt{h^2+k^2}/a$ at height $\zeta = l/a$, and it reflects at the instants its circle pierces the sphere.

> [Equation component] Labeled display-math block (KaTeX-rendered). Wraps a `$$...$$` math expression with an optional `id` for cross-references, an explicit `number` like "(3.2)", and a short `caption` shown below in monospace muted text. The math is rendered server-side via `remark-math` + `rehype-katex` (Katex is the rendering engine, not MathJax). Use this for the *important* equations — the ones the reader should remember, the ones the post's argument hinges on. A 2,000-word post should have 3-5 numbered equations, not 30; the rest stay as inline `$...$` math in running prose. Cross-reference via `<a href="#eqn:...">equation (1)</a>`.

```latex
\cos(\varphi + \alpha) = -\frac{\lambda\,(h^2+k^2+l^2)}{2a\sqrt{h^2+k^2}}
```

$$
\cos(\varphi + \alpha) = -\frac{\lambda\,(h^2+k^2+l^2)}{2a\sqrt{h^2+k^2}}
$$

For copper 111 the right-hand side is $-0.4520$ and $\alpha = 45°$, which gives $\varphi = 71.87°$ and $198.13°$. Two crossings per turn, as the sphere enters and leaves.

Try it. The Lab below opens paused on the stop **Turned 71.87°**. The first readout should say `2 · 111 and 11−1 · 2θ 43.32° · d 2.087 Å`: the 111 point and its mirror image below the equator are on the sphere together. Orbit the view and check that the two amber dots really are on the rose surface. Then press **Beam along [100]**, where the nearest reflection misses by 0.0688 Å⁻¹, and **Full turn**, where the second readout should reach 68 of 112. The stop keeps its angle under every preset, but 111 sits on the sphere there only for copper in Cu Kα1: iron's lattice points are elsewhere and the readout says so.

> [SpatialLab component] Interactive spatial science workbench. The slug selects a mathematical or physical model with an orbitable 3D scene, parameter sliders, experiment presets, a scrubbable animation timeline, quantitative measurements, a colour legend and explicit model limitations. Play/pause, reset and camera views support careful comparisons. A projected SVG view preserves the same model and controls without WebGL. Each experiment is also available at /lab/<slug>/.

Why 68 and not 112? Equation (5) has no solution when its right-hand side is below $-1$. Rearranged, a point is reachable only if $(\xi - 1/\lambda)^2 + \zeta^2 \le 1/\lambda^2$, which is the solid you get by spinning the Ewald sphere about a line tangent to it: a horn torus, a doughnut whose hole has closed to a point.

> [Equation component] Labeled display-math block (KaTeX-rendered). Wraps a `$$...$$` math expression with an optional `id` for cross-references, an explicit `number` like "(3.2)", and a short `caption` shown below in monospace muted text. The math is rendered server-side via `remark-math` + `rehype-katex` (Katex is the rendering engine, not MathJax). Use this for the *important* equations — the ones the reader should remember, the ones the post's argument hinges on. A 2,000-word post should have 3-5 numbered equations, not 30; the rest stay as inline `$...$` math in running prose. Cross-reference via `<a href="#eqn:...">equation (1)</a>`.

```latex
\frac{V_{\text{torus}}}{V_{\text{limit}}} = \frac{2\pi^2/\lambda^3}{\tfrac{4}{3}\pi\,(2/\lambda)^3} = \frac{3\pi}{16} \approx 0.589
```

$$
\frac{V_{\text{torus}}}{V_{\text{limit}}} = \frac{2\pi^2/\lambda^3}{\tfrac{4}{3}\pi\,(2/\lambda)^3} = \frac{3\pi}{16} \approx 0.589
$$

Everything else is the blind region: a cusp around the rotation axis that is narrow near the origin and widens with $G$ until, on the limiting sphere itself, only the equator can be reached. Copper's 68 of 112 is 60.7%, close to the continuum 58.9% for so few points. The plate shows where the missing 44 are: 002 and 00−2 sit on the axis itself, and most of 331 and 420 lie too far above or below the equator.

![The rotation record for copper after a full turn about [001] in Cu Kα1 radiation: 68 of 112 reflections recorded, with 111, 220 and 222 complete, 200 and 400 at 4 of 6, 311 at 16 of 24, and 331 and 420 at 8 of 24. The strip beneath shows something diffracting for 12.5% of the turn.](./rotation-record.svg)

The strip under the bars is my favourite part. Each mark is a stretch of the turn during which anything at all is diffracting. With $\tau = 0.002$ Å⁻¹ they add up to 12.5% of the turn, and at $\tau = 0.0002$ Å⁻¹ to 1.25%. A rotating crystal spends nearly all of its time dark, and collects its pattern in flashes.

> [Callout component] Styled info-block component (ported from the feelingdesigner project at ~/projects/feelingdesigner). Renders a rounded card with a tinted background, a 1px left accent bar in the type-specific colour, a quarter-circle SVG in the top-left corner that visually "cuts" the corner, and a floating icon badge that sits half-off the top edge. Seven types are available, each with its own accent colour and icon: info (blue, Info icon, neutral information), warning (yellow, AlertCircle, subtle caution), success (blue, CheckCircle, positive confirmation), error (red, XCircle, something is wrong), thinking (orange, Brain, an insight or mental model), feeling (red, Heart, a subjective observation), and doing (yellow, Hammer, a practical step to take). Used in the post to highlight key insights, contrasts, and gotchas without breaking the prose flow.

Some food for thought: the other two classical methods are the same construction with a different thing smeared. A powder is every orientation at once, so each lattice point becomes a shell about the origin and all 112 reflections appear, collapsed into 8 rings. A white beam is every wavelength at once, a nest of spheres through $O$ that fills a volume. I suspect most of experimental diffraction is a catalogue of ways to thicken either the points or the sphere.

## Electrons flatten the sphere

Now choose **Copper, 200 kV electrons** and press **Beam along [100]**. The first readout jumps to 20 reflections at once.

Nothing about the crystal changed. A 200 kV electron has a relativistic wavelength of 0.02508 Å, so the sphere's radius is 39.87 Å⁻¹, which is 144 times copper's reciprocal spacing $1/a$. Near the origin a sphere that large is close to a plane. For a lattice point in the plane through $O$ perpendicular to the beam, equation (3) expands to $s \approx \lambda G^2/2$. That is 0.0038 Å⁻¹ for 002 and 0.0192 Å⁻¹ for 024. A foil 50 Å thick has a tolerance near 0.02 Å⁻¹, so every point out to $G = 1.26$ Å⁻¹ is lit: four each of 020, 022 and 040, and eight of 042.

![Copper under 200 kV electrons with the beam along [100]: the Ewald sphere is a nearly flat disc through the origin and 20 reflections of the zero-order zone are lit together, their diffracted beams almost parallel.](./electron-zone-axis.webp)

| | Cu Kα1 X-rays | 200 kV electrons |
| --- | --- | --- |
| Wavelength | 1.5406 Å | 0.02508 Å |
| Sphere radius | 0.649 Å⁻¹ | 39.87 Å⁻¹ |
| Copper reflections inside the limiting sphere | 112 | 2.51 × 10⁷ |
| Excited along [100], crystal still | 0 | 20 |

This is the limiting case of the whole construction. As $\lambda \to 0$ the sphere becomes a plane and $s \to 0$ for an entire layer of the lattice, so a still crystal diffracts richly. The opposite limit is just as clean: once $\lambda$ exceeds $2d_{111} = 4.174$ Å the limiting sphere is empty and copper cannot diffract at any orientation.

## What the model leaves out

> [Callout component] Styled info-block component (ported from the feelingdesigner project at ~/projects/feelingdesigner). Renders a rounded card with a tinted background, a 1px left accent bar in the type-specific colour, a quarter-circle SVG in the top-left corner that visually "cuts" the corner, and a floating icon badge that sits half-off the top edge. Seven types are available, each with its own accent colour and icon: info (blue, Info icon, neutral information), warning (yellow, AlertCircle, subtle caution), success (blue, CheckCircle, positive confirmation), error (red, XCircle, something is wrong), thinking (orange, Brain, an insight or mental model), feeling (red, Heart, a subjective observation), and doing (yellow, Hammer, a practical step to take). Used in the post to highlight key insights, contrasts, and gotchas without breaking the prose flow.

The Lab counts geometry only. Every allowed reflection is treated alike: there are no structure factors, so no intensities, and no Lorentz, polarisation or absorption corrections. For electrons that is a serious omission. A 200 kV beam scatters so strongly that the diffracted beams are themselves rescattered in all but the thinnest foils, and real intensities need dynamical theory, a different problem from the one solved here.

A few more idealisations. The tolerance is one isotropic number, where a real crystal has a mosaic spread that smears points tangentially and a bandwidth that thickens the sphere radially. Cu Kα is really a doublet, and I have used Kα1 alone. The cell is cubic. Any other system needs a metric tensor in place of $h^2+k^2+l^2$, though the sphere itself does not care. And the electron beam is tracked only out to 3 Å⁻¹, a tiny corner of its limiting sphere.

Next I would like to give each lattice point its structure factor and let the dots carry intensity, which is where systematic absences from glide planes and screw axes come in. Watch this space.

## Reading further

[Open the standalone Lab](/lab/ewald-sphere/). On this site, [Two different crystals hide in one stack of oranges](/blog/two-crystals-hide-in-one-stack-of-oranges/) builds copper's lattice in real space, and [Band gaps are just Bragg reflection](/blog/band-gaps-are-bragg-reflection/) applies the same condition to electrons inside the crystal.

- [P. P. Ewald, "Das reziproke Gitter in der Strukturtheorie", Zeitschrift für Kristallographie 56, 129 (1921)](https://doi.org/10.1524/zkri.1921.56.1.129): the reciprocal lattice and the sphere of reflection, set out in full.
- P. P. Ewald, "Zur Theorie der Interferenzen der Röntgenstrahlen in Kristallen", Physikalische Zeitschrift 14, 465 (1913): where the sphere of reflection first appears.
- [W. Friedrich, P. Knipping and M. Laue, "Interferenzerscheinungen bei Röntgenstrahlen", Annalen der Physik 346, 971 (1913)](https://doi.org/10.1002/andp.19133461004): the reprint of the 1912 discovery, made with a white beam.
- W. L. Bragg, "The diffraction of short electromagnetic waves by a crystal", Proceedings of the Cambridge Philosophical Society 17, 43 (1913): the reflection picture and the law.
- [J. D. Bernal, "On the interpretation of X-ray, single crystal, rotation photographs", Proceedings of the Royal Society A 113, 117 (1926)](https://doi.org/10.1098/rspa.1926.0143): the rotation method, with the cylindrical coordinates used above.
- [Z. Dauter, "Data-collection strategies", Acta Crystallographica D55, 1703 (1999)](https://doi.org/10.1107/S0907444999008367): a modern treatment of rotation data and the blind region.
- [B. E. Warren, *X-Ray Diffraction*, Dover (1990), first published 1969](https://openlibrary.org/isbn/9780486663173): the standard text.
