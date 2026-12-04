---
title: Every circle here links every other
date: '2026-12-02T00:00:00.000Z'
description: >-
  The 3-sphere is a 2-sphere's worth of circles, and under stereographic
  projection any two of them are linked exactly once.
labels: 'mathematics,topology,hopf-fibration,fibre-bundles'
draft: false
release: true
heroImage: /blog/every-circle-here-links-every-other/hero.webp
takeaways:
  - >-
    The Hopf map sends the 3-sphere onto the 2-sphere, and the points above each
    base point form a great circle.
  - >-
    After stereographic projection the fibres over colatitude ϑ are round
    circles of radius sec(ϑ/2) on a torus with radii sec(ϑ/2) and tan(ϑ/2).
  - >-
    Any two distinct fibres have linking number +1: each crosses the flat disc
    spanned by the other exactly once, and a 128-point Gauss integral agrees to
    4 decimals.
  - >-
    A section can cover the base sphere minus one point and no more. The two
    polar sections differ by one full turn of phase, the Chern number 1.
markdown_url: /blog/every-circle-here-links-every-other/
canonical_url: 'https://benebsworth.com/blog/every-circle-here-links-every-other/'
---
## Key takeaways

- The Hopf map sends the 3-sphere onto the 2-sphere, and the points above each base point form a great circle.
- After stereographic projection the fibres over colatitude ϑ are round circles of radius sec(ϑ/2) on a torus with radii sec(ϑ/2) and tan(ϑ/2).
- Any two distinct fibres have linking number +1: each crosses the flat disc spanned by the other exactly once, and a 128-point Gauss integral agrees to 4 decimals.
- A section can cover the base sphere minus one point and no more. The two polar sections differ by one full turn of phase, the Chern number 1.

The 3-sphere can be cut into circles, one for each point of an ordinary sphere, with no two circles touching. A reasonable first guess is that it must then be a product: a sphere's worth of separate circles, $S^2\times S^1$, like a bundle of bangles laid side by side. Look at any small patch of the sphere and that guess is right.

Globally it fails, and you can see it fail. Project the 3-sphere into ordinary space and pick any two of the circles. They are linked, like two links of a chain, and they are linked exactly once. Every circle threads every other.

Assume familiarity with complex numbers, stereographic projection and the idea of a fibre bundle. Throughout, the 3-sphere has radius 1, the projection is from the point $(0,0,0,1)$, and the observable is the linking number of two oriented closed curves in $\mathbb{R}^3$, with the sign fixed so that an anticlockwise unit circle and the upward axis through it give $+1$.

## One circle over every point

Write the 3-sphere as the unit vectors of $\mathbb{C}^2$, pairs $(z_1,z_2)$ with $|z_1|^2+|z_2|^2=1$. Multiplying both coordinates by the same phase $e^{i\theta}$ keeps a point on the sphere and moves it around a great circle. Hopf's map, from his 1931 paper, is built to ignore that phase.

> [Equation component] Labeled display-math block (KaTeX-rendered). Wraps a `$$...$$` math expression with an optional `id` for cross-references, an explicit `number` like "(3.2)", and a short `caption` shown below in monospace muted text. The math is rendered server-side via `remark-math` + `rehype-katex` (Katex is the rendering engine, not MathJax). Use this for the *important* equations — the ones the reader should remember, the ones the post's argument hinges on. A 2,000-word post should have 3-5 numbered equations, not 30; the rest stay as inline `$...$` math in running prose. Cross-reference via `<a href="#eqn:...">equation (1)</a>`.

```latex
h(z_1,z_2)=\bigl(2\,\mathrm{Re}\,z_1\bar z_2,\;2\,\mathrm{Im}\,z_1\bar z_2,\;|z_1|^2-|z_2|^2\bigr)
```

$$
h(z_1,z_2)=\bigl(2\,\mathrm{Re}\,z_1\bar z_2,\;2\,\mathrm{Im}\,z_1\bar z_2,\;|z_1|^2-|z_2|^2\bigr)
$$

The three components square and add to 1, so the image is a point of the unit 2-sphere. Call its colatitude $\vartheta$, measured from the north pole, and its longitude $\phi$. The points that land there form one circle, the fibre.

> [Equation component] Labeled display-math block (KaTeX-rendered). Wraps a `$$...$$` math expression with an optional `id` for cross-references, an explicit `number` like "(3.2)", and a short `caption` shown below in monospace muted text. The math is rendered server-side via `remark-math` + `rehype-katex` (Katex is the rendering engine, not MathJax). Use this for the *important* equations — the ones the reader should remember, the ones the post's argument hinges on. A 2,000-word post should have 3-5 numbered equations, not 30; the rest stay as inline `$...$` math in running prose. Cross-reference via `<a href="#eqn:...">equation (1)</a>`.

```latex
\theta\;\mapsto\;e^{i\theta}\bigl(\cos\tfrac{\vartheta}{2}\,e^{i\phi},\;\sin\tfrac{\vartheta}{2}\bigr)
```

$$
\theta\;\mapsto\;e^{i\theta}\bigl(\cos\tfrac{\vartheta}{2}\,e^{i\phi},\;\sin\tfrac{\vartheta}{2}\bigr)
$$

Put equation (2) into equation (1) and the phase $\theta$ cancels, leaving $(\sin\vartheta\cos\phi,\sin\vartheta\sin\phi,\cos\vartheta)$. The north pole is $z_2=0$ and the south pole is $z_1=0$.

> [Callout component] Styled info-block component (ported from the feelingdesigner project at ~/projects/feelingdesigner). Renders a rounded card with a tinted background, a 1px left accent bar in the type-specific colour, a quarter-circle SVG in the top-left corner that visually "cuts" the corner, and a floating icon badge that sits half-off the top edge. Seven types are available, each with its own accent colour and icon: info (blue, Info icon, neutral information), warning (yellow, AlertCircle, subtle caution), success (blue, CheckCircle, positive confirmation), error (red, XCircle, something is wrong), thinking (orange, Brain, an insight or mental model), feeling (red, Heart, a subjective observation), and doing (yellow, Hammer, a practical step to take). Used in the post to highlight key insights, contrasts, and gotchas without breaking the prose flow.

Some food for thought: this is the state space of a qubit. A normalised state $(z_1,z_2)$ is a point of the 3-sphere, the base point is its position on the Bloch sphere, and the fibre is the global phase that no measurement can see. [Every qubit gate is a rotation](/blog/every-qubit-gate-is-a-rotation/) works on the base sphere only. The [Bloch sphere Lab](/lab/bloch-sphere/) is this map with the circles thrown away.

## Flattened, the circles stay round

Stereographic projection sends $(x_1,x_2,x_3,x_4)$ on the 3-sphere to $(x_1,x_2,x_3)/(1-x_4)$ in space. It maps circles to circles, apart from circles through the projection point, which become lines. So every fibre should come out round. The fibre over the north pole is the unit circle in the horizontal plane. The fibre over the south pole passes through the projection point and becomes the vertical axis.

Now take all the fibres over one circle of latitude. On that set $|z_1|=\cos(\vartheta/2)$ and $|z_2|=\sin(\vartheta/2)$ are both fixed, which is a torus inside the 3-sphere. Its projection is a torus of revolution about the axis, and a short calculation gives the two radii.

> [Equation component] Labeled display-math block (KaTeX-rendered). Wraps a `$$...$$` math expression with an optional `id` for cross-references, an explicit `number` like "(3.2)", and a short `caption` shown below in monospace muted text. The math is rendered server-side via `remark-math` + `rehype-katex` (Katex is the rendering engine, not MathJax). Use this for the *important* equations — the ones the reader should remember, the ones the post's argument hinges on. A 2,000-word post should have 3-5 numbered equations, not 30; the rest stay as inline `$...$` math in running prose. Cross-reference via `<a href="#eqn:...">equation (1)</a>`.

```latex
R=\sec\tfrac{\vartheta}{2},\qquad r=\tan\tfrac{\vartheta}{2},\qquad R^2-r^2=1
```

$$
R=\sec\tfrac{\vartheta}{2},\qquad r=\tan\tfrac{\vartheta}{2},\qquad R^2-r^2=1
$$

At the north pole the torus has collapsed to the unit circle, $R=1$ and $r=0$. As the latitude drops, the tori swell around it, each one enclosing the last, and near the south pole they open out toward the axis. Space is filled by nested tori with a circle at the core and a line through the hole.

![Eighteen fibres over the equator of the base sphere, drawn as round circles lying on one torus with major radius 1.414 and minor radius 1.000. The amber fibre spans a flat disc and the cyan fibre crosses it once.](/blog/every-circle-here-links-every-other/fibres-on-a-torus.webp)

A fibre is a circle on its torus that goes once around the axis and once around the tube. Round circles of that kind on the torus were described by Yvon Villarceau in 1848: slice a doughnut with a plane through its centre that just touches it above and below, and the cut is a pair of circles. The fibre over $(\vartheta,\phi)$ is one of them, in closed form.

> [Equation component] Labeled display-math block (KaTeX-rendered). Wraps a `$$...$$` math expression with an optional `id` for cross-references, an explicit `number` like "(3.2)", and a short `caption` shown below in monospace muted text. The math is rendered server-side via `remark-math` + `rehype-katex` (Katex is the rendering engine, not MathJax). Use this for the *important* equations — the ones the reader should remember, the ones the post's argument hinges on. A 2,000-word post should have 3-5 numbered equations, not 30; the rest stay as inline `$...$` math in running prose. Cross-reference via `<a href="#eqn:...">equation (1)</a>`.

```latex
\mathbf{c}=\tan\tfrac{\vartheta}{2}\,(-\sin\phi,\cos\phi,0),\qquad \rho=\sec\tfrac{\vartheta}{2},\qquad \mathbf{n}=\bigl(-\sin\tfrac{\vartheta}{2}\cos\phi,\,-\sin\tfrac{\vartheta}{2}\sin\phi,\,\cos\tfrac{\vartheta}{2}\bigr)
```

$$
\mathbf{c}=\tan\tfrac{\vartheta}{2}\,(-\sin\phi,\cos\phi,0),\qquad \rho=\sec\tfrac{\vartheta}{2},\qquad \mathbf{n}=\bigl(-\sin\tfrac{\vartheta}{2}\cos\phi,\,-\sin\tfrac{\vartheta}{2}\sin\phi,\,\cos\tfrac{\vartheta}{2}\bigr)
$$

The radius equals the major radius of the torus and the tilt satisfies $\sin(\text{tilt})=r/R$, which is Villarceau's theorem. On the equator, $\vartheta=90°$, the numbers are $R=\sqrt2\approx1.414$ and $r=1$, and every fibre is a circle of radius 1.414 tilted at 45°, with its centre 1 unit from the axis.

## Count the crossings

Here is the calculation the Lab opens on. Take two fibres over the equator, A at longitude 0° and B at longitude 180°. From equation (4), A has centre $(0,1,0)$ and B has centre $(0,-1,0)$, both with radius 1.414, tilted 45° in opposite senses. Their two planes meet along the $y$ axis. B cuts that axis at $y=-1\pm\sqrt2$, which is $0.414$ and $-2.414$. The flat disc spanned by A covers $-0.414\le y\le 2.414$ on the same line. So B passes through A's disc once, at 0.414 from the origin and 0.586 from A's centre, and returns outside it. One signed crossing of a spanning disc is a linking number of 1.

![Two fibres over opposite points of the equator. The cyan circle passes through the amber disc at a single point 0.586 from the disc's centre and returns outside it.](/blog/every-circle-here-links-every-other/two-fibres-linked.webp)

Hold the stop **B over the equator** and choose **Two fibres, linked once**. The readout should say B crosses the disc once, 0.586 from its centre. Then press play. The base point of B slides from the north pole to the south pole, B grows from the unit circle to the vertical axis, and the crossing count never leaves one.

> [SpatialLab component] Interactive spatial science workbench. The slug selects a mathematical or physical model with an orbitable 3D scene, parameter sliders, experiment presets, a scrubbable animation timeline, quantitative measurements, a colour legend and explicit model limitations. Play/pause, reset and camera views support careful comparisons. A projected SVG view preserves the same model and controls without WebGL. Each experiment is also available at /lab/<slug>/.

The count is not an accident of that symmetric pair. The flat disc inside a projected fibre is the image of half a great 2-sphere, and that half-sphere meets every other fibre exactly once. I checked this by brute force for 400 random pairs of base points and found one crossing each time, always in the positive sense. For a limiting case choose **Near the pole**: at latitude 60° the torus under A has shrunk to $R=1.035$ and $r=0.268$, hugging the unit circle, and the link survives.

> [PullQuote component] Editorial pull-quote. Renders a striking sentence from the surrounding prose as a large, italicised blockquote with a branded accent border. The quote text follows this placeholder verbatim, so the LLM reader still sees the highlighted sentence.

Slide one base point from pole to pole and its circle grows from the unit circle to a straight line. It threads the other circle the whole way.

## Then check it with Gauss's integral

Counting crossings uses the fact that our curves are round. Gauss's 1833 formula needs no such luck. It is Ampère's law in disguise: run a unit current around one loop, add up its magnetic field around the other, and you collect the number of times the second loop encircles the current.

> [Equation component] Labeled display-math block (KaTeX-rendered). Wraps a `$$...$$` math expression with an optional `id` for cross-references, an explicit `number` like "(3.2)", and a short `caption` shown below in monospace muted text. The math is rendered server-side via `remark-math` + `rehype-katex` (Katex is the rendering engine, not MathJax). Use this for the *important* equations — the ones the reader should remember, the ones the post's argument hinges on. A 2,000-word post should have 3-5 numbered equations, not 30; the rest stay as inline `$...$` math in running prose. Cross-reference via `<a href="#eqn:...">equation (1)</a>`.

```latex
\mathrm{Lk}(A,B)=\frac{1}{4\pi}\oint_A\oint_B\frac{(\mathbf{r}_A-\mathbf{r}_B)\cdot(d\mathbf{r}_A\times d\mathbf{r}_B)}{|\mathbf{r}_A-\mathbf{r}_B|^3}
```

$$
\mathrm{Lk}(A,B)=\frac{1}{4\pi}\oint_A\oint_B\frac{(\mathbf{r}_A-\mathbf{r}_B)\cdot(d\mathbf{r}_A\times d\mathbf{r}_B)}{|\mathbf{r}_A-\mathbf{r}_B|^3}
$$

The Lab evaluates the double integral with a midpoint rule in the phase $\theta$ on each fibre. For the default pair, 8 points per fibre already give 1.0002 and 16 points are within one part in a million. Across 150 random pairs at least 20° apart on the base sphere, 128 points give $+1$ with an error below 0.0002 every time.

![Plate for two equatorial fibres 30° apart. The base map shows A and B on the same latitude, and the error of the Gauss sum falls from 0.4 at 8 points per fibre, where the sum is 0.5952, to less than a billionth at 128 points.](/blog/every-circle-here-links-every-other/linking-integral.svg)

Close fibres are harder work, which the plate shows honestly. Move the longitude slider to 30° and the 8-point sum is 0.595, nowhere near an integer. It still lands on $+1$ by 128 points. The integrand sharpens as two fibres approach, because fibres stay a constant distance apart in the 3-sphere: half the angle between their base points. The integer does not care.

For contrast, take two horizontal circles on the same torus. They are not fibres, since each one maps onto a whole circle of latitude, and their Gauss integral is 0. A torus can be combed into unlinked circles or into circles linked once. The Hopf map picks the second.

## Why no product can do this

A product $S^2\times S^1$ comes with a section: a copy of the sphere that meets each circle once. Equation (2) at $\theta=0$ is an attempt at one, $\sigma_S=(\cos\tfrac{\vartheta}{2}e^{i\phi},\sin\tfrac{\vartheta}{2})$. It is fine everywhere except the north pole, where it depends on $\phi$ and smears out into the whole fibre. In the projection its image is the upper half of the unit sphere, a dome whose rim is the unit circle. So the best available section is a disc spanning the one fibre it misses, and every other fibre crosses it once. That is the linking number again.

Start from the north instead with $\sigma_N=(\cos\tfrac{\vartheta}{2},\sin\tfrac{\vartheta}{2}e^{-i\phi})$ and the failure moves to the south pole. On the overlap the two disagree by a phase that winds once around every circle of latitude. No cleverer choice escapes: a loop around the $S^1$ factor of a product cannot be shrunk to a point, and every loop in the 3-sphere can.

> [Equation component] Labeled display-math block (KaTeX-rendered). Wraps a `$$...$$` math expression with an optional `id` for cross-references, an explicit `number` like "(3.2)", and a short `caption` shown below in monospace muted text. The math is rendered server-side via `remark-math` + `rehype-katex` (Katex is the rendering engine, not MathJax). Use this for the *important* equations — the ones the reader should remember, the ones the post's argument hinges on. A 2,000-word post should have 3-5 numbered equations, not 30; the rest stay as inline `$...$` math in running prose. Cross-reference via `<a href="#eqn:...">equation (1)</a>`.

```latex
\sigma_S=e^{i\phi}\,\sigma_N,\qquad \frac{1}{2\pi}\Bigl(\oint A_S-\oint A_N\Bigr)=1,\qquad A=\mathrm{Im}\,\langle z,dz\rangle
```

$$
\sigma_S=e^{i\phi}\,\sigma_N,\qquad \frac{1}{2\pi}\Bigl(\oint A_S-\oint A_N\Bigr)=1,\qquad A=\mathrm{Im}\,\langle z,dz\rangle
$$

Around colatitude $\vartheta$ the two integrals are $2\pi\cos^2(\vartheta/2)$ and $-2\pi\sin^2(\vartheta/2)$. The second is minus half the solid angle of the northern cap, $-\pi$ on the equator. Compare [a loop on a sphere can turn an arrow](/blog/a-loop-on-a-sphere-turns-an-arrow/), where a tangent vector turns by the full solid angle. Same sphere, a different bundle over it, half the twist.

> [Callout component] Styled info-block component (ported from the feelingdesigner project at ~/projects/feelingdesigner). Renders a rounded card with a tinted background, a 1px left accent bar in the type-specific colour, a quarter-circle SVG in the top-left corner that visually "cuts" the corner, and a floating icon badge that sits half-off the top edge. Seven types are available, each with its own accent colour and icon: info (blue, Info icon, neutral information), warning (yellow, AlertCircle, subtle caution), success (blue, CheckCircle, positive confirmation), error (red, XCircle, something is wrong), thinking (orange, Brain, an insight or mental model), feeling (red, Heart, a subjective observation), and doing (yellow, Hammer, a practical step to take). Used in the post to highlight key insights, contrasts, and gotchas without breaking the prose flow.

Sign convention. With the map in equation (1), the orientation of each fibre by increasing $\theta$ and projection from $(0,0,0,1)$, the linking number is $+1$. Reflect the picture in a mirror, or conjugate one coordinate, and every pair gives $-1$. The Lab draws the model through a proper rotation, so what you see has the handedness of the formula.

## What the picture leaves out

This is a picture of one map. The Lab measures a linking number and I have not proved here why that integer matters. Hopf showed that the linking number of two fibres is a homotopy invariant of a map $S^3\to S^2$, now called the Hopf invariant, so this map cannot be shrunk to a point and there are infinitely many classes of such maps. It was shown later that the invariant classifies them: $\pi_3(S^2)\cong\mathbb{Z}$, generated by this one. That needs cohomology or a degree argument, and Hatcher's chapter 4 is the place to read it. The same goes for the Chern number and for the connection $A$, which physicists know as the potential of a Dirac monopole of unit charge. Urbantke's review collects these and five more appearances.

The drawing has its own limits. Stereographic projection distorts size, so circles that are all the same length in the 3-sphere look unequal, and the Lab clips anything beyond 3.21 radii from the centre. Fibres near the south pole show as arcs. The fibre colours come in three bands, where a continuous hue would be truer. Curves that wind several times around a torus, such as the trefoil, are a different problem: they are knots, and a Hopf fibre is always a plain circle.

What I would like to try next is the quaternionic cousin, where the 7-sphere fibres over the 4-sphere with 3-spheres for fibres. I do not yet know what an honest picture of that looks like. Watch this space.

## Reading further

[Open the standalone Lab](/lab/hopf-fibration/)

- [Heinz Hopf, "Über die Abbildungen der dreidimensionalen Sphäre auf die Kugelfläche" (1931)](https://doi.org/10.1007/BF01457962): the original paper, which defines the map and proves it is not homotopic to a constant.
- [David Lyons, "An elementary introduction to the Hopf fibration" (2003)](https://arxiv.org/abs/2212.01642): the fibres, their projections and the linking, by way of quaternions and rotations.
- [H. K. Urbantke, "The Hopf fibration: seven times in physics" (2003)](https://doi.org/10.1016/S0393-0440(02)00121-3): the qubit, the monopole and five other places the same bundle turns up.
- [Allen Hatcher, *Algebraic Topology* (2002)](https://pi.math.cornell.edu/~hatcher/AT/ATpage.html): fibre bundles in section 4.2, and "The Hopf invariant" among the additional topics of chapter 4.
- [Ricca and Nipoti, "Gauss' linking number revisited" (2011)](https://doi.org/10.1142/S0218216511009261): the history and derivation of the integral in equation (5).
- [The 1848 note on Villarceau's theorem](https://www.numdam.org/item/NAM_1848_1_7__345_1/): the round circles on a torus, in *Nouvelles annales de mathématiques* 7, pages 345 to 347.
