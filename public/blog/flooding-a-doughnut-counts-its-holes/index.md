---
title: Flooding a doughnut counts its holes
date: '2026-12-02T00:00:00.000Z'
description: >-
  Raise a water level through a tilted torus and the flooded part changes shape
  at exactly four heights, whose signed count is the Euler characteristic.
labels: 'mathematics,topology,morse-theory,differential-geometry'
draft: false
release: true
heroImage: /blog/flooding-a-doughnut-counts-its-holes/hero.webp
takeaways:
  - >-
    The height function on a tilted torus has four critical points at heights ±R
    sin α ± r, and their signed count 1 − 2 + 1 = 0 is the Euler characteristic
    of the torus.
  - >-
    With r/R = 0.4 and a 60° tilt the flooded part is a disc, then a cylinder,
    then a torus minus a disc, with Euler characteristic +1, 0 and −1 counted
    directly on a 48 × 24 mesh.
  - >-
    Lying flat, the torus has two critical circles and no critical points; a
    tilt of 2° splits each circle into a pair 0.070 R apart in height.
  - >-
    The two saddles swap order when sin α = r/R, which is 23.6° for r/R = 0.4,
    and at that tilt the shoreline is a pair of Villarceau circles.
markdown_url: /blog/flooding-a-doughnut-counts-its-holes/
canonical_url: 'https://benebsworth.com/blog/flooding-a-doughnut-counts-its-holes/'
---
## Key takeaways

- The height function on a tilted torus has four critical points at heights ±R sin α ± r, and their signed count 1 − 2 + 1 = 0 is the Euler characteristic of the torus.
- With r/R = 0.4 and a 60° tilt the flooded part is a disc, then a cylinder, then a torus minus a disc, with Euler characteristic +1, 0 and −1 counted directly on a 48 × 24 mesh.
- Lying flat, the torus has two critical circles and no critical points; a tilt of 2° splits each circle into a pair 0.070 R apart in height.
- The two saddles swap order when sin α = r/R, which is 23.6° for r/R = 0.4, and at that tilt the shoreline is a pair of Villarceau circles.

Lay a doughnut flat on a table and flood the room. The water first touches the doughnut at its lowest height and last touches it at its highest, and nothing dramatic seems to happen in between. Two special levels suggests two special points, a bottom and a top. A closed surface whose height function has only a bottom and a top is a sphere, a theorem of Georges Reeb from 1946, and its Euler characteristic is $1+1=2$.

The doughnut is not a sphere, so the count is wrong somewhere. Lean it over by 2° and the error shows itself: the water now meets four special points, at heights $-0.435$, $-0.365$, $+0.365$ and $+0.435$ in units of the ring radius, and signed properly they add up to 0. The flat doughnut was hiding two whole circles of special points.

Assume familiarity with surfaces in space, the Hessian of a function at a critical point, and Betti numbers at the level of a first topology course. The object is a round torus with ring radius $R$ and tube radius $r$, and the observable is the topology of the flooded part $M_c=\{h\le c\}$, where $h$ is height above the torus centre. Lengths are in units of $R$. The surface is closed, so there are no boundary conditions, and the only things we vary are the tilt $\alpha$ of the axis from the vertical and the ratio $r/R$.

## Find where the tangent plane is level

Water can only change the shape of what it has flooded at a point where the surface is momentarily level. Everywhere else the shoreline just slides. So the first job is to find the points where the tangent plane is horizontal.

Let $\theta$ be the angle round the axis and $\varphi$ the angle round the tube, with $\varphi=0$ on the outer equator. Tilt the axis by $\alpha$ about a horizontal line, so that $\alpha=0$ is lying flat and $\alpha=90°$ is standing on edge like a wheel.

> [Equation component] Labeled display-math block (KaTeX-rendered). Wraps a `$$...$$` math expression with an optional `id` for cross-references, an explicit `number` like "(3.2)", and a short `caption` shown below in monospace muted text. The math is rendered server-side via `remark-math` + `rehype-katex` (Katex is the rendering engine, not MathJax). Use this for the *important* equations — the ones the reader should remember, the ones the post's argument hinges on. A 2,000-word post should have 3-5 numbered equations, not 30; the rest stay as inline `$...$` math in running prose. Cross-reference via `<a href="#eqn:...">equation (1)</a>`.

```latex
h(\theta,\varphi)=(R+r\cos\varphi)\,\sin\theta\,\sin\alpha+r\sin\varphi\,\cos\alpha
```

$$
h(\theta,\varphi)=(R+r\cos\varphi)\,\sin\theta\,\sin\alpha+r\sin\varphi\,\cos\alpha
$$

The derivative in $\theta$ is proportional to $\cos\theta\,\sin\alpha$. For any tilt other than zero that forces $\theta=\pm 90°$: every critical point lies in the vertical plane that contains the axis. That plane cuts the torus in two circles of radius $r$, one on the high side and one on the low side, and on each of them the height collapses to a single sine.

> [Equation component] Labeled display-math block (KaTeX-rendered). Wraps a `$$...$$` math expression with an optional `id` for cross-references, an explicit `number` like "(3.2)", and a short `caption` shown below in monospace muted text. The math is rendered server-side via `remark-math` + `rehype-katex` (Katex is the rendering engine, not MathJax). Use this for the *important* equations — the ones the reader should remember, the ones the post's argument hinges on. A 2,000-word post should have 3-5 numbered equations, not 30; the rest stay as inline `$...$` math in running prose. Cross-reference via `<a href="#eqn:...">equation (1)</a>`.

```latex
h_{\pm}(\varphi)=\pm R\sin\alpha+r\sin(\varphi\pm\alpha)\quad\Longrightarrow\quad h_{\mathrm{crit}}=\pm R\sin\alpha\pm r
```

$$
h_{\pm}(\varphi)=\pm R\sin\alpha+r\sin(\varphi\pm\alpha)\quad\Longrightarrow\quad h_{\mathrm{crit}}=\pm R\sin\alpha\pm r
$$

The critical points are the top and bottom of each tube circle. That is four points and four heights. With $r/R=0.4$ and $\alpha=60°$, $\sin\alpha=0.866$ and the heights are $-1.266$, $-0.466$, $+0.466$ and $+1.266$.

The mixed second derivative vanishes at all four, so the Hessian is diagonal and its signs can be read off. The bottom of the low circle is a minimum (index 0, no downhill directions). The top of the high circle is a maximum (index 2). The other two are saddles (index 1), and both sit on the inner wall of the hole. There is a geometric reason. In orthonormal coordinates at a critical point, the Hessian determinant of a height function is the Gaussian curvature.

> [Equation component] Labeled display-math block (KaTeX-rendered). Wraps a `$$...$$` math expression with an optional `id` for cross-references, an explicit `number` like "(3.2)", and a short `caption` shown below in monospace muted text. The math is rendered server-side via `remark-math` + `rehype-katex` (Katex is the rendering engine, not MathJax). Use this for the *important* equations — the ones the reader should remember, the ones the post's argument hinges on. A 2,000-word post should have 3-5 numbered equations, not 30; the rest stay as inline `$...$` math in running prose. Cross-reference via `<a href="#eqn:...">equation (1)</a>`.

```latex
K=\frac{\cos\varphi}{r\,(R+r\cos\varphi)},\qquad \frac{1}{2\pi}\int_{T^2}|K|\,dA=4
```

$$
K=\frac{\cos\varphi}{r\,(R+r\cos\varphi)},\qquad \frac{1}{2\pi}\int_{T^2}|K|\,dA=4
$$

The outer half has $K>0$ and can only host extrema. The inner half has $K<0$ and can only host saddles. For $r/R=0.4$ the curvature runs from $+1.786/R^2$ on the outer equator to $-4.167/R^2$ on the inner one. The integral in Equation 3 is the average number of critical points over every choice of up, and it comes to exactly 4. We will see shortly that a height function with nondegenerate critical points cannot have fewer than four on a torus, so an average of 4 leaves no room for more: every generic tilt gives exactly four. (A related identity, that the signed integral of $K$ vanishes, is the Gauss-Bonnet theorem from [the essay on carrying an arrow round a sphere](/blog/a-loop-on-a-sphere-turns-an-arrow/).)

![A torus tilted 60° with the water plane through its centre: the flooded lower half is a blue cylinder, the shoreline is two white loops round the tube, and four dots mark the minimum at −1.266 R, saddles at ±0.466 R and the maximum at +1.266 R.](/blog/flooding-a-doughnut-counts-its-holes/flooded-torus.webp)

> [Callout component] Styled info-block component (ported from the feelingdesigner project at ~/projects/feelingdesigner). Renders a rounded card with a tinted background, a 1px left accent bar in the type-specific colour, a quarter-circle SVG in the top-left corner that visually "cuts" the corner, and a floating icon badge that sits half-off the top edge. Seven types are available, each with its own accent colour and icon: info (blue, Info icon, neutral information), warning (yellow, AlertCircle, subtle caution), success (blue, CheckCircle, positive confirmation), error (red, XCircle, something is wrong), thinking (orange, Brain, an insight or mental model), feeling (red, Heart, a subjective observation), and doing (yellow, Hammer, a practical step to take). Used in the post to highlight key insights, contrasts, and gotchas without breaking the prose flow.

The saddles are the points this picture hides worst. The upper one sits on the underside of the far tube and is seen only through it, and in the front view both lie on the outline of the hole. Orbit the Lab before trusting where you think they are.

## Count handles as the water rises

Morse's insight was that each critical point changes the flooded part in one standard way, fixed by its index. Passing a point of index $\lambda$ glues on a $\lambda$-dimensional cell. A minimum adds a point, which the water fattens into a disc. A saddle adds an arc, a bridge between two places on the existing shore. A maximum adds a cap. Since a cell of dimension $\lambda$ contributes $(-1)^\lambda$ to the Euler characteristic $\chi$, the bookkeeping is one line.

> [Equation component] Labeled display-math block (KaTeX-rendered). Wraps a `$$...$$` math expression with an optional `id` for cross-references, an explicit `number` like "(3.2)", and a short `caption` shown below in monospace muted text. The math is rendered server-side via `remark-math` + `rehype-katex` (Katex is the rendering engine, not MathJax). Use this for the *important* equations — the ones the reader should remember, the ones the post's argument hinges on. A 2,000-word post should have 3-5 numbered equations, not 30; the rest stay as inline `$...$` math in running prose. Cross-reference via `<a href="#eqn:...">equation (1)</a>`.

```latex
\chi(M_c)=\sum_{p\,:\,h(p)\le c}(-1)^{\lambda(p)},\qquad \chi(T^2)=1-2+1=0
```

$$
\chi(M_c)=\sum_{p\,:\,h(p)\le c}(-1)^{\lambda(p)},\qquad \chi(T^2)=1-2+1=0
$$

Run it for the 60° torus. The Lab does not take Equation 4 on trust: it triangulates the torus with 48 × 24 vertices, keeps the vertices, edges and faces that are entirely under water, and counts $V-E+F$.

| Water level $c/R$ | Flooded part | $(b_0,b_1,b_2)$ | $\chi$ | Shoreline loops | Wet mesh $V-E+F$ |
|---|---|---|---|---|---|
| $-0.866$ | disc | (1, 0, 0) | $+1$ | 1 | 123 − 325 + 203 |
| $0$ | cylinder | (1, 1, 0) | $0$ | 2 | 578 − 1680 + 1102 |
| $+0.866$ | torus minus a disc | (1, 2, 0) | $-1$ | 1 | 1031 − 3051 + 2019 |
| above $+1.266$ | torus | (1, 2, 1) | $0$ | 0 | 1152 − 3456 + 2304 |

The first saddle joins the bowl's rim to itself and turns the disc into a cylinder: one new loop. The second saddle bridges the cylinder's two ends, which adds the second independent loop and leaves a single round hole in the surface. The maximum caps it. The Betti numbers of the finished torus are (1, 2, 1), and there are exactly 1, 2 and 1 critical points of index 0, 1 and 2. The Morse inequalities say a function needs at least $b_\lambda$ critical points of index $\lambda$, so four is the minimum for any Morse function on a torus and this height function is as economical as one can be.

The Lab opens paused at **Between the saddles** with tilt 60° and $r/R=0.4$. Check that the readout says `578 − 1680 + 1102 = 0` and `(1, 1, 0) cylinder · 2 loops round the tube`. Step to **Bowl** and expect `+1`, then **One hole left to close** and expect `−1`. Then choose **Upright**, the position Milnor uses to open *Morse Theory*: the critical heights become $\pm 0.6$ and $\pm 1.4$, and back at **Between the saddles** the count reads `600 − 1752 + 1152 = 0`.

> [SpatialLab component] Interactive spatial science workbench. The slug selects a mathematical or physical model with an orbitable 3D scene, parameter sliders, experiment presets, a scrubbable animation timeline, quantitative measurements, a colour legend and explicit model limitations. Play/pause, reset and camera views support careful comparisons. A projected SVG view preserves the same model and controls without WebGL. Each experiment is also available at /lab/<slug>/.

The plate beside the scene draws the same story as a graph. Shrink every shoreline loop to a point and stack the points by height. A disc stage has one loop per level, so it becomes a single strand. The cylinder stage has two, so the strand splits in two. The result is the Reeb graph of $h$: a loop with a tail at each end.

![Reeb graph for tilt 60° and r/R 0.4: a tail from the minimum at −1.27, a loop between the saddles at −0.47 and +0.47, a tail to the maximum at +1.27; the water level 0.00 R crosses the loop twice, and the panel reads cylinder, Betti (1, 1, 0), Euler number 0, 2 shoreline loops.](/blog/flooding-a-doughnut-counts-its-holes/reeb-tilted.svg)

The graph has one independent cycle because the torus has genus one. For a closed orientable surface and a Morse function with distinct critical heights, the number of loops in the Reeb graph equals the genus, a result [Cole-McLaughlin and co-authors](https://doi.org/10.1007/s00454-004-1122-6) proved in 2004. Here the tails have length $2r$ and the loop has height $2(R\sin\alpha-r)$.

That last expression goes to zero when $\sin\alpha=r/R$, at 23.6° for $r/R=0.4$. Below that tilt the saddles swap order: the first one the water reaches is on the high side, and the two shorelines of the cylinder stage run round the axis, not round the tube. The Betti numbers cannot tell those two cylinders apart. The readout can, because it tracks how each shoreline winds. To land exactly on the swap, set $r/R=0.5$ and choose **Tilted 30°**. Both saddles are then at height 0, and the level plane through the centre is tangent to the torus at both. It cuts the surface in two full circles of radius $R$, the [Villarceau circles](https://numdam.org/item/NAM_1848_1_7__345_1/), which cross at the two saddles.

> [Callout component] Styled info-block component (ported from the feelingdesigner project at ~/projects/feelingdesigner). Renders a rounded card with a tinted background, a 1px left accent bar in the type-specific colour, a quarter-circle SVG in the top-left corner that visually "cuts" the corner, and a floating icon badge that sits half-off the top edge. Seven types are available, each with its own accent colour and icon: info (blue, Info icon, neutral information), warning (yellow, AlertCircle, subtle caution), success (blue, CheckCircle, positive confirmation), error (red, XCircle, something is wrong), thinking (orange, Brain, an insight or mental model), feeling (red, Heart, a subjective observation), and doing (yellow, Hammer, a practical step to take). Used in the post to highlight key insights, contrasts, and gotchas without breaking the prose flow.

The timeline is not uniform in height. The minimum, the two saddles and the maximum are pinned at 10, 35, 65 and 90% so the named frames stay inside their stages at every tilt. Read the water level from the readout, not from the slider position.

## Lay it flat and the count degenerates

Now choose **Almost flat (2°)**. Equation 2 still gives four heights, $-0.435$, $-0.365$, $+0.365$ and $+0.435$, in two close pairs separated by $2R\sin 2°=0.070R$. At **Bowl** the flooded part is a small disc counted as `59 − 128 + 70 = +1`. The disc stage survives, but it has become a thin sliver of the height range.

Choose **Flat: degenerate** and the sliver is gone. At $\alpha=0$ the $\theta$ derivative of Equation 1 vanishes identically, and the critical set is the two circles $\varphi=\pm 90°$ at heights $\pm r$. At **Bowl** the water has just reached the lower circle and the wet mesh is a bare ring, `48 − 48 + 0 = 0`. There is no disc. The flooded part jumps from nothing to a cylinder, then from a cylinder to the whole torus.

![Reeb graph for the flat torus with r/R 0.4: two critical circles at −0.40 and +0.40 joined by a loop with no tails; at water level 0.00 R the flooded part is a cylinder with Betti (1, 1, 0), Euler number 0 and 2 shoreline loops.](/blog/flooding-a-doughnut-counts-its-holes/reeb-flat.svg)

A critical point is nondegenerate when its Hessian is invertible. Along a critical circle the Hessian has a zero eigenvalue in the direction of the circle, which is the $K=0$ of Equation 3 at $\varphi=\pm 90°$. So the flat height function is not a Morse function, and the opening count was applying Equation 4 where it has no licence. Raoul Bott's repair, in 1954, was to ask for nondegeneracy only across the critical set. Each critical manifold $C$ then contributes its own Poincaré polynomial $P_t(C)$, shifted by the number $\lambda_C$ of downhill directions normal to it.

> [Equation component] Labeled display-math block (KaTeX-rendered). Wraps a `$$...$$` math expression with an optional `id` for cross-references, an explicit `number` like "(3.2)", and a short `caption` shown below in monospace muted text. The math is rendered server-side via `remark-math` + `rehype-katex` (Katex is the rendering engine, not MathJax). Use this for the *important* equations — the ones the reader should remember, the ones the post's argument hinges on. A 2,000-word post should have 3-5 numbered equations, not 30; the rest stay as inline `$...$` math in running prose. Cross-reference via `<a href="#eqn:...">equation (1)</a>`.

```latex
\sum_{C}t^{\lambda_C}P_t(C)=(1+t)+t\,(1+t)=1+2t+t^2
```

$$
\sum_{C}t^{\lambda_C}P_t(C)=(1+t)+t\,(1+t)=1+2t+t^2
$$

Setting $t=-1$ gives $\chi=0$ again, because a circle has Euler characteristic 0 and two of them still sum to 0. The honest version of the opening count was never $1+1$. It was $0+0$.

> [PullQuote component] Editorial pull-quote. Renders a striking sentence from the surrounding prose as a large, italicised blockquote with a branded accent border. The quote text follows this placeholder verbatim, so the LLM reader still sees the highlighted sentence.

Two critical levels are not two critical points. Tilt the torus by any angle at all and each level splits in two.

The flat torus is the limiting case of Equation 2, not an exception to it: as $\alpha\to 0$ the pairs at $\pm r\pm R\sin\alpha$ merge. What changes at the limit is the kind of critical set, and that is why the slider's last degree looks so different from the 89 before it.

## What the flood does not tell you

This is one round torus and one family of functions on it. The model reports indices, counts and the topology of sublevel sets. That is the handle-by-handle half of Morse theory, and it never needs a metric.

The other half does. Morse homology builds a chain complex from the critical points and counts steepest-descent paths between points of neighbouring index. That requires a choice of metric and the Morse-Smale condition, which forbids a descent path from one saddle straight into another. The **Upright** torus violates it: by mirror symmetry the two descent paths that leave the upper saddle run round the inner equator and end on the lower saddle. A small tilt breaks the symmetry and the paths fall to the minimum. The Lab draws no flow lines, so treat that as a different problem with its own construction. Knotted or bumpy tori are another: averaged over directions of up, they have more than four critical points.

> [Callout component] Styled info-block component (ported from the feelingdesigner project at ~/projects/feelingdesigner). Renders a rounded card with a tinted background, a 1px left accent bar in the type-specific colour, a quarter-circle SVG in the top-left corner that visually "cuts" the corner, and a floating icon badge that sits half-off the top edge. Seven types are available, each with its own accent colour and icon: info (blue, Info icon, neutral information), warning (yellow, AlertCircle, subtle caution), success (blue, CheckCircle, positive confirmation), error (red, XCircle, something is wrong), thinking (orange, Brain, an insight or mental model), feeling (red, Heart, a subjective observation), and doing (yellow, Hammer, a practical step to take). Used in the post to highlight key insights, contrasts, and gotchas without breaking the prose flow.

**Aside: saddles in other places.** A critical point of a function of $N$ variables is a minimum only if all $N$ Hessian eigenvalues are positive, so as $N$ grows a typical critical point has some downhill direction. [Dauphin and co-authors](https://arxiv.org/abs/1406.2572) argued in 2014 that this is why saddles, more than poor local minima, slow gradient-based optimisers of the kind in [the gradient-descent essay](/blog/learning-by-rolling-downhill/). That argument leans on random-matrix models of the Hessian, and a trained network is not a random matrix, so I read it as a guide and not a theorem. Reeb graphs have a more settled second life: topological data analysis computes them for sampled scalar fields to summarise how level sets merge and split.

If the winding of a curve round a torus is the part you want next, [the torus winding Lab](/lab/torus-winding/) counts it two ways.

[Open the standalone Lab](/lab/morse-torus/) · [Milnor, *Morse Theory* (1963)](https://press.princeton.edu/books/paperback/9780691080086/morse-theory-am-51-volume-51) · [Morse, critical points of a function of n variables (1925)](https://doi.org/10.1090/S0002-9947-1925-1501318-X) · [Bott, nondegenerate critical manifolds (1954)](https://doi.org/10.2307/1969631) · [Matsumoto, *An Introduction to Morse Theory*](https://bookstore.ams.org/MMONO/208) · [Cole-McLaughlin et al., loops in Reeb graphs of 2-manifolds (2004)](https://doi.org/10.1007/s00454-004-1122-6)

Next on this bench: put a second hole in the doughnut and watch the Reeb graph grow a second loop.
