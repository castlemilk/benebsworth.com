---
title: A twisted loop must writhe
date: '2026-12-02T00:00:00.000Z'
description: >-
  Under-wind a closed DNA ring by six turns and the elastic energy moves three
  quarters of the deficit out of the helix and into the shape of the loop.
labels: 'biology,dna-topology,supercoiling,elastic-rods'
draft: false
release: true
heroImage: /blog/a-twisted-loop-must-writhe/hero.webp
takeaways:
  - >-
    For a closed ribbon the linking number is an integer and splits exactly as
    Lk = Tw + Wr; in the Lab the sum holds to three decimals in every frame
    while both terms change.
  - >-
    A flat ring of an isotropic rod buckles once its excess linking number
    passes √3·A/C, which is 0.866 turns for DNA with C/A = 2.
  - >-
    In a two-parameter family of loops, a ring with ΔLk = −6 and C/A = 2 has its
    energy minimum at Wr = −4.53 and ΔTw = −1.47, with 26.4 units of elastic
    energy against 73 for the flat ring.
  - >-
    The model's 75% writhe share happens to sit near the 72% (a 2.6 : 1 split)
    that Boles, White and Cozzarelli measured on plasmids; it moves to 68% at
    C/A = 1.5, so read it as a consistency check on a zero-temperature toy, not
    a prediction.
markdown_url: /blog/a-twisted-loop-must-writhe/
canonical_url: 'https://benebsworth.com/blog/a-twisted-loop-must-writhe/'
---
## Key takeaways

- For a closed ribbon the linking number is an integer and splits exactly as Lk = Tw + Wr; in the Lab the sum holds to three decimals in every frame while both terms change.
- A flat ring of an isotropic rod buckles once its excess linking number passes √3·A/C, which is 0.866 turns for DNA with C/A = 2.
- In a two-parameter family of loops, a ring with ΔLk = −6 and C/A = 2 has its energy minimum at Wr = −4.53 and ΔTw = −1.47, with 26.4 units of elastic energy against 73 for the flat ring.
- The model's 75% writhe share happens to sit near the 72% (a 2.6 : 1 split) that Boles, White and Cozzarelli measured on plasmids; it moves to 68% at C/A = 1.5, so read it as a consistency check on a zero-temperature toy, not a prediction.

Take a ring of DNA 1,050 base pairs long. Relaxed, its two strands wind around each other 100 times. Now remove 6 of those turns and seal the ring again. The obvious prediction is that every turn of the helix loosens a little: 94 turns spread over 1,050 base pairs, so the repeat drifts from 10.5 to 11.17 base pairs per turn and the ring stays a flat circle.

That is not what an electron micrograph shows. The ring comes out wrapped around itself like a wrung towel, and most of the helix inside it is close to its relaxed pitch. The missing turns have left the helix and gone into the path of the helix axis through space.

Assume familiarity with space curves (tangent, curvature, the Frenet picture) and with the elastic energy of a thin rod. We hold three things fixed throughout: the contour length $L$ of the ring, the linking number of its two strands, and the rod's two stiffnesses. The observable is how a fixed linking deficit divides between two geometric quantities, and the boundary condition is closure: the rod is a ring, with no free end to spin.

## One integer, two real numbers

Model the duplex as a ribbon: a closed centreline with a unit vector $\mathbf{u}$ attached, perpendicular to the tangent $\mathbf{T}$, pointing from the axis to one strand. The two edges of the ribbon are two closed curves, and two closed curves have a linking number $Lk$. It is an integer, and no deformation changes it unless one edge passes through the other. For DNA that means cutting a strand.

Two other numbers describe the ribbon. The twist counts how many times $\mathbf{u}$ turns about the axis. The writhe belongs to the axis alone: view the curve from a direction, count its self-crossings with signs, and average over all directions. Neither is an integer and neither is conserved. Their sum is.

> [Equation component] Labeled display-math block (KaTeX-rendered). Wraps a `$$...$$` math expression with an optional `id` for cross-references, an explicit `number` like "(3.2)", and a short `caption` shown below in monospace muted text. The math is rendered server-side via `remark-math` + `rehype-katex` (Katex is the rendering engine, not MathJax). Use this for the *important* equations — the ones the reader should remember, the ones the post's argument hinges on. A 2,000-word post should have 3-5 numbered equations, not 30; the rest stay as inline `$...$` math in running prose. Cross-reference via `<a href="#eqn:...">equation (1)</a>`.

```latex
Lk = Tw + Wr
```

$$
Lk = Tw + Wr
$$

Călugăreanu proved it for curves in the years around 1960, White generalised it in 1969, and Fuller gave the writhe its name in 1971 with DNA already in mind. Both terms are integrals we can compute.

> [Equation component] Labeled display-math block (KaTeX-rendered). Wraps a `$$...$$` math expression with an optional `id` for cross-references, an explicit `number` like "(3.2)", and a short `caption` shown below in monospace muted text. The math is rendered server-side via `remark-math` + `rehype-katex` (Katex is the rendering engine, not MathJax). Use this for the *important* equations — the ones the reader should remember, the ones the post's argument hinges on. A 2,000-word post should have 3-5 numbered equations, not 30; the rest stay as inline `$...$` math in running prose. Cross-reference via `<a href="#eqn:...">equation (1)</a>`.

```latex
Tw = \frac{1}{2\pi}\oint (\mathbf{u}\times\mathbf{u}')\cdot\mathbf{T}\,ds,\qquad Wr = \frac{1}{4\pi}\oint\!\!\oint \frac{(\mathbf{r}_1-\mathbf{r}_2)\cdot(d\mathbf{r}_1\times d\mathbf{r}_2)}{|\mathbf{r}_1-\mathbf{r}_2|^{3}}
```

$$
Tw = \frac{1}{2\pi}\oint (\mathbf{u}\times\mathbf{u}')\cdot\mathbf{T}\,ds,\qquad Wr = \frac{1}{4\pi}\oint\!\!\oint \frac{(\mathbf{r}_1-\mathbf{r}_2)\cdot(d\mathbf{r}_1\times d\mathbf{r}_2)}{|\mathbf{r}_1-\mathbf{r}_2|^{3}}
$$

> [Callout component] Styled info-block component (ported from the feelingdesigner project at ~/projects/feelingdesigner). Renders a rounded card with a tinted background, a 1px left accent bar in the type-specific colour, a quarter-circle SVG in the top-left corner that visually "cuts" the corner, and a floating icon badge that sits half-off the top edge. Seven types are available, each with its own accent colour and icon: info (blue, Info icon, neutral information), warning (yellow, AlertCircle, subtle caution), success (blue, CheckCircle, positive confirmation), error (red, XCircle, something is wrong), thinking (orange, Brain, an insight or mental model), feeling (red, Heart, a subjective observation), and doing (yellow, Hammer, a practical step to take). Used in the post to highlight key insights, contrasts, and gotchas without breaking the prose flow.

Signs. I use the convention in which right-handed B-DNA has positive linking number. An under-wound ring then has $\Delta Lk = Lk - Lk_0$ negative, where $Lk_0$ is the base-pair count divided by 10.5. Negative writhe is a right-handed interwinding of the two halves of the loop, which is the handedness seen in under-wound plasmids.

Two limiting cases are worth having in your pocket. A planar curve has zero writhe, because its mirror image in the plane is itself. Less obviously, any closed curve on a sphere has zero writhe: frame it with the outward normal, and the twist vanishes while the pushed-off edge can be scaled away to infinity without crossing. Fuller points this out in his 1971 paper. So a loop must become long and thin before it can wind.

The ribbon in the Lab carries only the excess. Its edges link $\Delta Lk$ times, as if we were watching the duplex from a frame that turns with the relaxed helix.

## What it costs to twist and what it costs to bend

Treat the duplex as an inextensible, isotropic elastic rod with bending persistence length $A$ and twisting persistence length $C$. For DNA $A \approx 50$ nm. Torque measurements on single molecules by Bryant and colleagues gave a twist rigidity of 410 pN nm², which is $C \approx 100$ nm, so I take $C/A = 2$ as the default. Older estimates run lower, so the Lab has a slider for it.

In an isotropic rod at equilibrium the excess twist spreads uniformly along the length. With $\Delta Tw = \Delta Lk - Wr$ from equation (1), the energy depends on the shape of the axis alone. Measured in units of $E_0 = 2\pi^2 A/L$, the bending energy of the relaxed circle in units of $k_BT$, it reads

> [Equation component] Labeled display-math block (KaTeX-rendered). Wraps a `$$...$$` math expression with an optional `id` for cross-references, an explicit `number` like "(3.2)", and a short `caption` shown below in monospace muted text. The math is rendered server-side via `remark-math` + `rehype-katex` (Katex is the rendering engine, not MathJax). Use this for the *important* equations — the ones the reader should remember, the ones the post's argument hinges on. A 2,000-word post should have 3-5 numbered equations, not 30; the rest stay as inline `$...$` math in running prose. Cross-reference via `<a href="#eqn:...">equation (1)</a>`.

```latex
\frac{E}{E_0} = \frac{L}{4\pi^2}\oint \kappa^2\,ds + \frac{C}{A}\left(\Delta Lk - Wr\right)^2
```

$$
\frac{E}{E_0} = \frac{L}{4\pi^2}\oint \kappa^2\,ds + \frac{C}{A}\left(\Delta Lk - Wr\right)^2
$$

The flat circle has bending energy 1 and no writhe, so it costs $1 + (C/A)\,\Delta Lk^2$. For our ring that is $1 + 2 \times 36 = 73$. On 1,050 base pairs the contour is 357 nm and $E_0$ is 2.765 $k_BT$, so the loosened-helix prediction costs 201.8 $k_BT$.

## When the circle gives way

How much twist can a flat ring hold? Perturb the circle two ways at once: stretch it into an ellipse of aspect $1 + e$, and wring it about the long axis through $n$ half-turns, so that seen from the side the two halves of the loop cross $n$ times. I will call $n$ the number of nodes. Either move alone creates no writhe. An ellipse is planar, and a wrung circle stays on a sphere. Together they do, and to second order

> [Equation component] Labeled display-math block (KaTeX-rendered). Wraps a `$$...$$` math expression with an optional `id` for cross-references, an explicit `number` like "(3.2)", and a short `caption` shown below in monospace muted text. The math is rendered server-side via `remark-math` + `rehype-katex` (Katex is the rendering engine, not MathJax). Use this for the *important* equations — the ones the reader should remember, the ones the post's argument hinges on. A 2,000-word post should have 3-5 numbered equations, not 30; the rest stay as inline `$...$` math in running prose. Cross-reference via `<a href="#eqn:...">equation (1)</a>`.

```latex
b \simeq 1 + \tfrac{9}{8}e^2 + \tfrac{3\pi^2}{8}n^2,\qquad Wr \simeq -\tfrac{3\pi}{8}\,e\,n
```

$$
b \simeq 1 + \tfrac{9}{8}e^2 + \tfrac{3\pi^2}{8}n^2,\qquad Wr \simeq -\tfrac{3\pi}{8}\,e\,n
$$

Put these into equation (3). The twist term contributes a cross term $\tfrac{3\pi}{4}(C/A)\,\Delta Lk\,e\,n$, and the quadratic form in $(e, n)$ stops being positive when the square of half that coefficient exceeds the product of the other two. The factors of $\pi$ cancel and leave a clean number.

> [Equation component] Labeled display-math block (KaTeX-rendered). Wraps a `$$...$$` math expression with an optional `id` for cross-references, an explicit `number` like "(3.2)", and a short `caption` shown below in monospace muted text. The math is rendered server-side via `remark-math` + `rehype-katex` (Katex is the rendering engine, not MathJax). Use this for the *important* equations — the ones the reader should remember, the ones the post's argument hinges on. A 2,000-word post should have 3-5 numbered equations, not 30; the rest stay as inline `$...$` math in running prose. Cross-reference via `<a href="#eqn:...">equation (1)</a>`.

```latex
|\Delta Lk|_c = \sqrt{3}\,\frac{A}{C}
```

$$
|\Delta Lk|_c = \sqrt{3}\,\frac{A}{C}
$$

This is Michell's result of 1889, rediscovered by Zajac in 1962 and several times since. The coefficients of equation (4) are not assumed. The test suite recovers all three by finite differences of the bending integral and the Gauss integral, and $\sqrt{3}$ falls out to three decimals.

A trial family normally gives only an upper bound on a buckling load, so an exact hit needs explaining. With $e = 2\varepsilon$ and $n = 4\zeta/\pi$, the two moves are, to first order, an in-plane ripple $\varepsilon\cos 2\theta$ and an out-of-plane ripple $\zeta\sin 2\theta$ of the circle. The second variation of the energy about a circle splits by Fourier mode, and that pair is the whole of the mode that goes first. A test builds those ripples without the family and gets $\sqrt{3}$ again, with $\sqrt{8}$ for the three-lobed mode. For $C/A = 2$ the threshold is 0.866 turns, so a single missing turn is already enough. For $C/A = 1.5$ it is 1.155, and a ring with $\Delta Lk = -1$ stays flat.

![Energy against nodes for ΔLk = −1 and C/A = 1.5: the total rises from 2.50 at the flat ring, which is the minimum, to 9.75 at 2.5 nodes, where writhe −1.674 and twist +0.674 still sum to −1.000.](/blog/a-twisted-loop-must-writhe/below-threshold.svg)

> [Callout component] Styled info-block component (ported from the feelingdesigner project at ~/projects/feelingdesigner). Renders a rounded card with a tinted background, a 1px left accent bar in the type-specific colour, a quarter-circle SVG in the top-left corner that visually "cuts" the corner, and a floating icon badge that sits half-off the top edge. Seven types are available, each with its own accent colour and icon: info (blue, Info icon, neutral information), warning (yellow, AlertCircle, subtle caution), success (blue, CheckCircle, positive confirmation), error (red, XCircle, something is wrong), thinking (orange, Brain, an insight or mental model), feeling (red, Heart, a subjective observation), and doing (yellow, Hammer, a practical step to take). Used in the post to highlight key insights, contrasts, and gotchas without breaking the prose flow.

Some food for thought: the unstable mode is the saddle shape a potato crisp has, combined with a slight squeeze. Michell was thinking about metal wire, where $A/C$ is about 1.25 and the limit is 2.16 turns. The sharpest number in DNA topology was first worked out for a wire, sixty years before anyone knew the molecule was a helix.

## The plectoneme wins by a wide margin

Past the threshold the small-amplitude expansion says only that the circle loses. To see what replaces it we need shapes far from a circle, so the Lab uses a two-parameter family: a planar loop with rounded ends and aspect ratio $a$, wrung through $n$ half-turns, always rescaled to the same length. At each $n$ it picks the aspect that minimises equation (3), then it looks for the best $n$. The family contains the buckling mode above, which is why its threshold is exact. Beyond that, its minimum is an upper bound on the true elastic energy and nothing more.

The Lab opens paused on **Energy minimum** for $\Delta Lk = -6$ and $C/A = 2$. Read the first two numbers: writhe −4.526 and excess twist −1.474, summing to −6.000, with the Gauss integral of the two drawn edges also at −6.000. Then press **Flat ring, all twist** and watch the same ribbon carry all six turns in its rungs at 73.00 units of energy. Press **Over-writhed** and the writhe overshoots to −6.597, so the twist has to change hand to +0.597.

> [SpatialLab component] Interactive spatial science workbench. The slug selects a mathematical or physical model with an orbitable 3D scene, parameter sliders, experiment presets, a scrubbable animation timeline, quantitative measurements, a colour legend and explicit model limitations. Play/pause, reset and camera views support careful comparisons. A projected SVG view preserves the same model and controls without WebGL. Each experiment is also available at /lab/<slug>/.

![Energy against nodes for ΔLk = −6 and C/A = 2: twisting energy falls from 72 to near zero, bending energy climbs, and the total has its minimum of 26.35 at 5.12 nodes, where writhe −4.526 and twist −1.474 sum to −6.000.](/blog/a-twisted-loop-must-writhe/energy-minimum.svg)

At the minimum the loop has 5.12 nodes and an aspect of 18. The energy is 26.35 units, of which 22.01 is bending and 4.35 is twist: 72.9 $k_BT$ instead of 201.8. Three quarters of the deficit, 75%, has become writhe. The helix inside the ring is under-wound by 1.47 turns in 100, not by 6.

![The energy-minimising ribbon for ΔLk = −6: a slender right-handed plectoneme with five crossings, drawn against the relaxed circle of the same contour length.](/blog/a-twisted-loop-must-writhe/plectoneme.webp)

How does that compare with real DNA? Boles, White and Cozzarelli measured plasmids by electron microscopy in 1990 and found the ratio of writhe change to twist change fixed at 2.6 : 1, which is a writhe share of 0.72, with a number of supercoils equal to 89% of the linking deficit. The model's 75% share and its 5.12 nodes for a deficit of 6 (85%) land close to both. I would not call that agreement. The model is a zero-temperature loop with a stiffness ratio and a slenderness limit that I chose; the measurement averages over fluctuating, branched plasmids. Drop $C/A$ to 1.5 and the share falls to 68%. What survives is the rough size of the effect: most of the deficit goes into writhe.

> [PullQuote component] Editorial pull-quote. Renders a striking sentence from the surrounding prose as a large, italicised blockquote with a branded accent border. The quote text follows this placeholder verbatim, so the LLM reader still sees the highlighted sentence.

The helix keeps its pitch and the loop pays in shape.

Try three more things. Choose **Below the buckling threshold** and the minimum snaps back to the flat ring. From there, drag $C/A$ upward and the readout flips from "flat ring" to a small $n$ as you pass 1.73, which is $\sqrt{3}$; at $C/A = 2$ the buckled ring sits at 0.31 nodes with 2.96 units against 3 for the circle. That gentle onset is a property of the family. For the real rod, Goriely's review notes that the instability appears to be subcritical, with no stable shape close to the unstable circle, so a real ring should jump where this one eases away. Choose **Fat loop, aspect ≤ 4** and the writhe share collapses to 24%, because a stubby loop cannot wind far. Choose **Relaxed ring, ΔLk = 0** and press **Over-writhed**: the edges are unlinked, yet wringing the loop to a writhe of −0.786 forces a twist of +0.786 into the rungs. Equation (1) takes no notice of what the energy prefers.

## What the model leaves out

> [Callout component] Styled info-block component (ported from the feelingdesigner project at ~/projects/feelingdesigner). Renders a rounded card with a tinted background, a 1px left accent bar in the type-specific colour, a quarter-circle SVG in the top-left corner that visually "cuts" the corner, and a floating icon badge that sits half-off the top edge. Seven types are available, each with its own accent colour and icon: info (blue, Info icon, neutral information), warning (yellow, AlertCircle, subtle caution), success (blue, CheckCircle, positive confirmation), error (red, XCircle, something is wrong), thinking (orange, Brain, an insight or mental model), feeling (red, Heart, a subjective observation), and doing (yellow, Hammer, a practical step to take). Used in the post to highlight key insights, contrasts, and gotchas without breaking the prose flow.

The minimum shown is the best member of a two-parameter family, not the equilibrium shape of a rod. Real minimisers come from the rod equations with self-contact, which Coleman and Swigon solved for rings in 2000, or from Monte Carlo sampling.

The rod in the Lab is infinitely thin. At the default minimum its two limbs sit 9.0 nm apart on a 1,050 bp ring, and nothing but the bending cost of the end loops keeps them from closing further. Real DNA is a charged polymer 2 nm across in salt water, and electrostatic repulsion and entropy set the superhelix radius. The slenderness limit is a crude stand-in for that.

There are no thermal fluctuations. With energy differences of tens of $k_BT$ on a short ring that is tolerable, but long plasmids branch, and branching is entropy. For the same reason the model has no length scale: it depends on $\Delta Lk$ and $C/A$ alone, whereas long DNA depends on the superhelical density $\sigma = \Delta Lk/Lk_0$. For plasmid pBR322, 4,361 bp with $Lk_0 = 415.3$, the typical bacterial $\sigma$ of −0.06 means $\Delta Lk \approx -25$, far more nodes than this family is meant for.

Nor does the duplex here ever open. Under enough negative stress real DNA melts locally, which absorbs twist cheaply, and cells depend on that to start transcription and replication.

The linking number itself changes only when an enzyme cuts. Type IA topoisomerases pass one strand through a break in the other and change $Lk$ in steps of 1 (type IB enzymes nick one strand and let the duplex swivel, releasing several turns per cut). Type II enzymes pass a whole duplex through a double-strand break and change it in steps of 2, as Brown and Cozzarelli showed for gyrase. In the Lab that is the one slider you cannot move by deforming the ribbon.

If you want the geometry of the helix that all this twist lives in, the [groove essay](/blog/dna-strands-are-not-opposite/) and its [Lab](/lab/dna-grooves/) cover it.

## Reading further

- [Open the standalone Lab](/lab/supercoiling/)
- [Călugăreanu, "Sur les classes d'isotopie des nœuds tridimensionnels et leurs invariants" (1961)](https://dml.cz/handle/10338.dmlcz/100486): the invariant that becomes equation (1).
- [Fuller, "The writhing number of a space curve" (1971)](https://doi.org/10.1073/pnas.68.4.815): names the writhe, and shows it vanishes on a sphere.
- [Boles, White and Cozzarelli, "Structure of plectonemically supercoiled DNA" (1990)](https://doi.org/10.1016/S0022-2836(05)80272-4): the measured 2.6 : 1 split and the 89% node count.
- [Goriely, "Twisted elastic rings and the rediscoveries of Michell's instability" (2006)](https://doi.org/10.1007/s10659-006-9055-3): the history and the mechanics of equation (5).
- [Klenin and Langowski, "Computation of writhe in modeling of supercoiled DNA" (2000)](https://pubmed.ncbi.nlm.nih.gov/10935971/): the exact polygon formula the tests use as a second opinion.

Next I would like to give the rod a thickness and let the limbs touch, to see how much of the 75% survives contact. Watch this space.
