---
title: >-
  A molecule that cannot keep its symmetry returns its electrons with the sign
  reversed
date: '2026-12-02T00:00:00.000Z'
description: >-
  Derive the Mexican-hat surfaces of the E ⊗ e Jahn-Teller problem, carry the
  electronic state around their conical intersection, and count when the sign
  flips.
labels: 'chemistry,jahn-teller,conical-intersection,geometric-phase'
draft: false
release: true
heroImage: /blog/a-molecule-that-cannot-keep-its-symmetry/hero.webp
takeaways:
  - >-
    With linear coupling F and force constant K, the two surfaces meet at one
    point and the lower one has a circular trough of radius F/K lying F²/2K
    below it.
  - >-
    Carried once around the trough, the real electronic eigenvector turns
    through 180° and comes back multiplied by −1: a geometric phase of π.
  - >-
    Quadratic coupling G = 0.1 K turns the trough into three wells at 1.25 F/K
    separated by a barrier of 0.417 F²/2K.
  - >-
    The same coupling adds three more intersections at radius F/G, and a loop
    around all four turns the state through −360°, so the sign survives.
markdown_url: /blog/a-molecule-that-cannot-keep-its-symmetry/
canonical_url: 'https://benebsworth.com/blog/a-molecule-that-cannot-keep-its-symmetry/'
---
## Key takeaways

- With linear coupling F and force constant K, the two surfaces meet at one point and the lower one has a circular trough of radius F/K lying F²/2K below it.
- Carried once around the trough, the real electronic eigenvector turns through 180° and comes back multiplied by −1: a geometric phase of π.
- Quadratic coupling G = 0.1 K turns the trough into three wells at 1.25 F/K separated by a barrier of 0.417 F²/2K.
- The same coupling adds three more intersections at radius F/G, and a loop around all four turns the state through −360°, so the sign survives.

Here is a prediction that sounds safe. Take a molecule, push its nuclei slowly around a closed path of shapes, and bring them back to where they started. The electrons have followed along in their lowest state the whole way, the Hamiltonian at the end is the Hamiltonian at the start, so the electronic wavefunction at the end is the one we started with.

For an equilateral triangle of three identical atoms in a doubly degenerate electronic state, the prediction fails by a minus sign. The state comes back as its own negative. Herzberg and Longuet-Higgins pointed this out in 1963, two decades before Berry gave such signs a general theory, and the reason is a single point on the potential-energy surface that the path has walked around.

Assume familiarity with the Born-Oppenheimer approximation, 2 × 2 matrix mechanics and normal modes. We hold three things fixed throughout. The electronic space is two real states. The nuclei move only in one doubly degenerate vibration with coordinates $(Q_x, Q_y) = \rho(\cos\varphi, \sin\varphi)$. And the nuclei are parameters that we steer by hand, so the observable is the overlap of the carried electronic state with its starting value.

## Two sheets that meet at a point

The intuition first. Jahn and Teller showed in 1937 that a non-linear molecule in an orbitally degenerate state always has some distortion that splits the degeneracy linearly. A linear splitting beats a quadratic restoring force near the origin, so the symmetric shape is never the minimum. For a doubly degenerate state E and a doubly degenerate mode e, written E ⊗ e, symmetry leaves one matrix to first and second order in the distortion:

> [Equation component] Labeled display-math block (KaTeX-rendered). Wraps a `$$...$$` math expression with an optional `id` for cross-references, an explicit `number` like "(3.2)", and a short `caption` shown below in monospace muted text. The math is rendered server-side via `remark-math` + `rehype-katex` (Katex is the rendering engine, not MathJax). Use this for the *important* equations — the ones the reader should remember, the ones the post's argument hinges on. A 2,000-word post should have 3-5 numbered equations, not 30; the rest stay as inline `$...$` math in running prose. Cross-reference via `<a href="#eqn:...">equation (1)</a>`.

```latex
H(\mathbf{Q}) = \tfrac{1}{2}K\rho^{2}\,\mathbb{1} - \left(a\,\sigma_z + b\,\sigma_x\right),\qquad a + ib = F\rho\,e^{i\varphi} + G\rho^{2}e^{-2i\varphi}
```

$$
H(\mathbf{Q}) = \tfrac{1}{2}K\rho^{2}\,\mathbb{1} - \left(a\,\sigma_z + b\,\sigma_x\right),\qquad a + ib = F\rho\,e^{i\varphi} + G\rho^{2}e^{-2i\varphi}
$$

The overall sign of the electronic term is a choice of basis. Set $G = 0$ for now. The eigenvalues of $a\sigma_z + b\sigma_x$ are $\pm\sqrt{a^2+b^2} = \pm F\rho$, so the two adiabatic surfaces are

> [Equation component] Labeled display-math block (KaTeX-rendered). Wraps a `$$...$$` math expression with an optional `id` for cross-references, an explicit `number` like "(3.2)", and a short `caption` shown below in monospace muted text. The math is rendered server-side via `remark-math` + `rehype-katex` (Katex is the rendering engine, not MathJax). Use this for the *important* equations — the ones the reader should remember, the ones the post's argument hinges on. A 2,000-word post should have 3-5 numbered equations, not 30; the rest stay as inline `$...$` math in running prose. Cross-reference via `<a href="#eqn:...">equation (1)</a>`.

```latex
E_{\pm}(\rho) = \tfrac{1}{2}K\rho^{2} \pm F\rho,\qquad \rho_0 = \frac{F}{K},\qquad E_{\mathrm{JT}} = \frac{F^{2}}{2K}
```

$$
E_{\pm}(\rho) = \tfrac{1}{2}K\rho^{2} \pm F\rho,\qquad \rho_0 = \frac{F}{K},\qquad E_{\mathrm{JT}} = \frac{F^{2}}{2K}
$$

The lower sheet falls away from the origin, bottoms out on a circle of radius $\rho_0$ at a depth $E_\mathrm{JT}$, the Jahn-Teller stabilisation energy, and climbs back to zero at $2\rho_0$. The upper sheet is a steepening cone. They share exactly one point, and near it the gap $2F\rho$ grows linearly in every direction: a conical intersection. From here on lengths are in $\rho_0$ and energies in $E_\mathrm{JT}$, so the trough sits at radius 1 and energy −1.

![The lower sheet of the E ⊗ e surfaces with its circular trough at radius 1 and depth 1, the upper cone touching it at one white point, and a rose arrow that has been carried once around the amber loop and now points opposite to its faint starting copy.](/blog/a-molecule-that-cannot-keep-its-symmetry/mexican-hat.webp)

With no angular dependence, nothing stops the molecule sliding around the trough. For an X₃ triangle that motion is a pseudorotation: the distortion travels from atom to atom while each atom only circles its own equilibrium site, at radius $\rho/\sqrt{3}$, and the molecule as a whole does not turn. The teal triangle in the Lab shows it going acute, obtuse, acute, with a different apex each time, three times per circuit.

## The state turns at half speed

Now the electrons. Write $a + ib = w\,e^{i\alpha}$, so $\alpha$ is the direction of the coupling in the plane of the two Pauli matrices. A line of algebra confirms that the lower state is

> [Equation component] Labeled display-math block (KaTeX-rendered). Wraps a `$$...$$` math expression with an optional `id` for cross-references, an explicit `number` like "(3.2)", and a short `caption` shown below in monospace muted text. The math is rendered server-side via `remark-math` + `rehype-katex` (Katex is the rendering engine, not MathJax). Use this for the *important* equations — the ones the reader should remember, the ones the post's argument hinges on. A 2,000-word post should have 3-5 numbered equations, not 30; the rest stay as inline `$...$` math in running prose. Cross-reference via `<a href="#eqn:...">equation (1)</a>`.

```latex
|\psi_-\rangle = \begin{pmatrix}\cos(\alpha/2)\\ \sin(\alpha/2)\end{pmatrix},\qquad \alpha = \arg(a + ib)
```

$$
|\psi_-\rangle = \begin{pmatrix}\cos(\alpha/2)\\ \sin(\alpha/2)\end{pmatrix},\qquad \alpha = \arg(a + ib)
$$

With $G = 0$ the mixing angle is the nuclear angle itself. The nuclei go around once and the eigenvector, which is a real arrow in a plane, goes around half a turn. The overlap with the start is $\cos(\varphi/2)$: 0.500 after 120°, 0.000 after 180°, and −1.000 when the loop closes.

A numerical diagonaliser hands back each eigenvector with an arbitrary sign, so we should measure something that does not care. Sample the loop at points $\mathbf{Q}_1 \dots \mathbf{Q}_N$ and multiply the overlaps of neighbours all the way round:

> [Equation component] Labeled display-math block (KaTeX-rendered). Wraps a `$$...$$` math expression with an optional `id` for cross-references, an explicit `number` like "(3.2)", and a short `caption` shown below in monospace muted text. The math is rendered server-side via `remark-math` + `rehype-katex` (Katex is the rendering engine, not MathJax). Use this for the *important* equations — the ones the reader should remember, the ones the post's argument hinges on. A 2,000-word post should have 3-5 numbered equations, not 30; the rest stay as inline `$...$` math in running prose. Cross-reference via `<a href="#eqn:...">equation (1)</a>`.

```latex
\gamma = -\arg\prod_{j=1}^{N}\langle\psi_-(\mathbf{Q}_j)\,|\,\psi_-(\mathbf{Q}_{j+1})\rangle,\qquad \mathbf{Q}_{N+1} = \mathbf{Q}_1
```

$$
\gamma = -\arg\prod_{j=1}^{N}\langle\psi_-(\mathbf{Q}_j)\,|\,\psi_-(\mathbf{Q}_{j+1})\rangle,\qquad \mathbf{Q}_{N+1} = \mathbf{Q}_1
$$

This is what the Lab computes. It opens paused at **Half way**, with the marker at 180° and the rose arrow at right angles to its faint starting copy. The readout says overlap 0.000. Press **Back at the start** and the arrow lies exactly opposite its copy, the overlap reads −1.000, and the whole-loop readout reports a phase of π with the state turned 180.0°. Switch to the top view to watch the trail of arrows make its half twist.

> [SpatialLab component] Interactive spatial science workbench. The slug selects a mathematical or physical model with an orbitable 3D scene, parameter sliders, experiment presets, a scrubbable animation timeline, quantitative measurements, a colour legend and explicit model limitations. Play/pause, reset and camera views support careful comparisons. A projected SVG view preserves the same model and controls without WebGL. Each experiment is also available at /lab/<slug>/.

![Around the trough the lower-sheet energy stays at −1.000 while the overlap of the carried eigenvector with its start falls from +1 through 0 at 180° to −1 at 360°: geometric phase π, one intersection enclosed.](/blog/a-molecule-that-cannot-keep-its-symmetry/half-turn.svg)

Then choose **Loop that misses the cone**. The loop has radius 0.8 and its centre is 1.6 from the origin. The arrow swings 15° away, the overlap dips to 0.966, and everything returns: phase 0. The sign is a property of what the loop encloses. If this smells like carrying a tangent arrow around a triangle on a sphere, it should. That is the same holonomy idea as in [a loop on a sphere turns an arrow](/blog/a-loop-on-a-sphere-turns-an-arrow/), with the curvature here squeezed into one point.

> [Callout component] Styled info-block component (ported from the feelingdesigner project at ~/projects/feelingdesigner). Renders a rounded card with a tinted background, a 1px left accent bar in the type-specific colour, a quarter-circle SVG in the top-left corner that visually "cuts" the corner, and a floating icon badge that sits half-off the top edge. Seven types are available, each with its own accent colour and icon: info (blue, Info icon, neutral information), warning (yellow, AlertCircle, subtle caution), success (blue, CheckCircle, positive confirmation), error (red, XCircle, something is wrong), thinking (orange, Brain, an insight or mental model), feeling (red, Heart, a subjective observation), and doing (yellow, Hammer, a practical step to take). Used in the post to highlight key insights, contrasts, and gotchas without breaking the prose flow.

The total wavefunction still has to be single valued. Longuet-Higgins, Öpik, Pryce and Sack saw the consequence in 1958: the nuclear factor must change sign too, so the pseudorotation quantum number takes half-odd-integer values. The Lab does not compute that. It only shows why it has to happen.

## Quadratic coupling puts three wells in the trough

Free pseudorotation is an artefact of stopping at first order. Restore $G$ in equation (1) and take the modulus of $a + ib$:

> [Equation component] Labeled display-math block (KaTeX-rendered). Wraps a `$$...$$` math expression with an optional `id` for cross-references, an explicit `number` like "(3.2)", and a short `caption` shown below in monospace muted text. The math is rendered server-side via `remark-math` + `rehype-katex` (Katex is the rendering engine, not MathJax). Use this for the *important* equations — the ones the reader should remember, the ones the post's argument hinges on. A 2,000-word post should have 3-5 numbered equations, not 30; the rest stay as inline `$...$` math in running prose. Cross-reference via `<a href="#eqn:...">equation (1)</a>`.

```latex
E_{\pm}(\rho,\varphi) = \tfrac{1}{2}K\rho^{2} \pm \rho\sqrt{F^{2} + G^{2}\rho^{2} + 2FG\rho\cos 3\varphi}
```

$$
E_{\pm}(\rho,\varphi) = \tfrac{1}{2}K\rho^{2} \pm \rho\sqrt{F^{2} + G^{2}\rho^{2} + 2FG\rho\cos 3\varphi}
$$

Where $\cos 3\varphi = 1$ the square root is $F + G\rho$ and the lower sheet is a parabola with a softened force constant $K - 2G$. Where $\cos 3\varphi = -1$ it is stiffened to $K + 2G$. So for $FG > 0$ there are three wells and three saddles:

| | Radius | Energy | At G = 0.1 K | At G = 0.3 K |
| --- | --- | --- | --- | --- |
| Wells | $F/(K-2G)$ | $-F^2/2(K-2G)$ | 1.250, −1.250 | 2.500, −2.500 |
| Saddles | $F/(K+2G)$ | $-F^2/2(K+2G)$ | 0.833, −0.833 | 0.625, −0.625 |
| Barrier | | $2F^2G/(K^2-4G^2)$ | 0.417 | 1.875 |

Choose **Warped trough, three wells** and the readouts give the middle column. The limiting case is worth a look as well: for small $G$ the barrier is $4(G/K)\,E_\mathrm{JT}$, so it vanishes linearly and the trough is recovered. The loop still encloses the one intersection, and the overlap still ends at −1.000. Warping changes the energy along the path, and I think it is easy to assume it must change the sign too. It cannot, because the sign only counts enclosed cones.

## Four cones give the sign back

The careful reader might now make a second safe prediction: every loop around the origin flips the sign. Look at the square root in equation (5) again. It vanishes when $\cos 3\varphi = -1$ and $\rho = F/G$, so the sheets touch at three more points, out along the saddle directions. Zwanziger and Grant found them in 1987 (in their notation the radius reads $2k/g$). At $G = 0.3K$ they sit at radius 3.33 and energy 11.1, far above the wells, and each is a lopsided cone whose gap opens 3 times faster across the ray than along it.

The winding of $\alpha$ tells us what they do. Close to the origin the first term of $a + ib$ dominates and $\alpha$ advances by $+2\pi$ per circuit. Far outside, the second term dominates and $\alpha$ advances by $-4\pi$.

> [Equation component] Labeled display-math block (KaTeX-rendered). Wraps a `$$...$$` math expression with an optional `id` for cross-references, an explicit `number` like "(3.2)", and a short `caption` shown below in monospace muted text. The math is rendered server-side via `remark-math` + `rehype-katex` (Katex is the rendering engine, not MathJax). Use this for the *important* equations — the ones the reader should remember, the ones the post's argument hinges on. A 2,000-word post should have 3-5 numbered equations, not 30; the rest stay as inline `$...$` math in running prose. Cross-reference via `<a href="#eqn:...">equation (1)</a>`.

```latex
\gamma = \pi\,(n_0 - n_{\mathrm{outer}}) \bmod 2\pi,\qquad n_0\in\{0,1\},\quad n_{\mathrm{outer}}\in\{0,1,2,3\}
```

$$
\gamma = \pi\,(n_0 - n_{\mathrm{outer}}) \bmod 2\pi,\qquad n_0\in\{0,1\},\quad n_{\mathrm{outer}}\in\{0,1,2,3\}
$$

Choose **Wide loop around four cones**: radius 3.7 at $G = 0.3K$. The stage zooms out, three violet cones appear on the rim, and the state turns through −360.0°. The overlap passes through −1.000 at 180° and comes home at +1.000.

![On a loop of radius 3.7 around all four intersections the lower-sheet energy climbs three ridges and the overlap goes from +1 down to −1 at 180° and back to +1 at 360°: geometric phase 0, net turn −360°.](/blog/a-molecule-that-cannot-keep-its-symmetry/four-cones.svg)

One more experiment with the sliders: keep $G/K = 0.3$, set the offset to 2.0 and the radius to 1.6. That loop holds one outer cone and nothing else, and the state turns −180.0°. Each cone carries its own sign. Some food for thought: a square root picks up the same minus sign around its branch point, as in [complex roots need another floor](/blog/complex-roots-need-another-floor/), and the eigenvector here is a square root of $a + ib$ in a fairly literal sense.

> [Callout component] Styled info-block component (ported from the feelingdesigner project at ~/projects/feelingdesigner). Renders a rounded card with a tinted background, a 1px left accent bar in the type-specific colour, a quarter-circle SVG in the top-left corner that visually "cuts" the corner, and a floating icon badge that sits half-off the top edge. Seven types are available, each with its own accent colour and icon: info (blue, Info icon, neutral information), warning (yellow, AlertCircle, subtle caution), success (blue, CheckCircle, positive confirmation), error (red, XCircle, something is wrong), thinking (orange, Brain, an insight or mental model), feeling (red, Heart, a subjective observation), and doing (yellow, Hammer, a practical step to take). Used in the post to highlight key insights, contrasts, and gotchas without breaking the prose flow.

The phase is exactly π only because the Hamiltonian is real. Add a term $m\sigma_y$ and it becomes complex: the cone opens into an avoided crossing. Berry's rule then gives half a solid angle: $\pi(1 - m/\sqrt{m^2 + w^2})$ for a loop at coupling strength $w$, which is 52.7° when $m = w$. Spin-orbit coupling is the molecular route to a complex Hamiltonian, and Schön and Köppel showed in 1998 that it takes the phase smoothly from π down to 0.

## What the surfaces leave out

Everything above is static. The nuclei were pushed around by hand on a two-state, one-mode model, and height in the Lab is plain energy: 0.7 world units per $E_\mathrm{JT}$ on the close stage and 0.2 on the wide one. Solving for the nuclear motion on these surfaces is a different problem, the vibronic Schrödinger equation, and that is where the half-odd-integer levels, tunnelling splittings between the three wells and hops through the cone live. Koizumi and Bersuker showed in 1999 that strong quadratic coupling lets the tunnelling path go around all four cones, which makes the ground state non-degenerate.

Real molecules also keep you honest. Sodium trimer was the first experimental claim, in 1986, from fractional quantum numbers in its B state. Ernst and Rakowsky reassigned that band with integer quantisation in 1995, and a phase of π was established spectroscopically in 1998 from a different band, the A ← X transition. I find that history a useful warning about how hard a sign is to measure.

## Reading further

- [Open the standalone Lab](/lab/jahn-teller/)
- [Jahn and Teller, "Stability of polyatomic molecules in degenerate electronic states. I. Orbital degeneracy" (1937)](https://doi.org/10.1098/rspa.1937.0142): the original theorem.
- [Longuet-Higgins, Öpik, Pryce and Sack, "Studies of the Jahn-Teller effect. II. The dynamical problem" (1958)](https://doi.org/10.1098/rspa.1958.0022): the double-valued electronic factor and half-odd-integer quantum numbers.
- [Herzberg and Longuet-Higgins, "Intersection of potential energy surfaces in polyatomic molecules" (1963)](https://doi.org/10.1039/DF9633500077): the sign change around a conical intersection.
- [Berry, "Quantal phase factors accompanying adiabatic changes" (1984)](https://doi.org/10.1098/rspa.1984.0023): the general theory and the half-solid-angle rule.
- [Schön and Köppel, "Geometric phases and quantum dynamics in spin-orbit coupled systems" (1998)](https://doi.org/10.1063/1.475522): how spin-orbit coupling takes the phase smoothly between π and 0.
- [Zwanziger and Grant, "Topological phase in molecular bound states: Application to the E⊗e system" (1987)](https://doi.org/10.1063/1.453083): the three outer intersections.
- [Bersuker, *The Jahn-Teller Effect* (2006)](https://doi.org/10.1017/CBO9780511524769): the standard text for the surfaces and their stationary points.
- [von Busch and co-workers, "Unambiguous proof for Berry's phase in the sodium trimer" (1998)](https://doi.org/10.1103/PhysRevLett.81.4584), after [Delacrétaz and co-workers (1986)](https://doi.org/10.1103/PhysRevLett.56.2598) and [Ernst and Rakowsky (1995)](https://doi.org/10.1103/PhysRevLett.74.58).

Next I would like to put a wave packet on the lower sheet and watch it interfere with itself behind the cone. Watch this space.
