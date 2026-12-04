---
title: 'Two angles wind a protein helix, and the turn need not close'
date: '2026-12-02T00:00:00.000Z'
description: >-
  Repeat one pair of backbone torsions along a polypeptide and the chain becomes
  a helix whose residues per turn and rise follow from a short formula.
labels: 'biology,protein-structure,alpha-helix,ramachandran-plot'
draft: false
release: true
heroImage: /blog/two-angles-wind-a-protein-helix/hero.webp
takeaways:
  - >-
    A backbone with rigid bonds, rigid bond angles and planar trans peptides,
    given the same φ and ψ at every residue, is always a helix: each residue is
    the last one turned by θ and lifted by d.
  - >-
    For φ = −57° and ψ = −47° on the Engh and Huber backbone, θ = 99.4°, so the
    α-helix has 3.62 residues per turn, a 1.56 Å rise and a 3.09 Å hydrogen bond
    from residue i to i+4.
  - >-
    Residues per turn depends almost entirely on φ + ψ: turning φ and ψ by 20°
    each in opposite senses moves it from 3.66 to 3.61, while 20° each in the
    same sense moves it from 3.17 to 4.14.
  - >-
    The rise grows 0.032 Å per degree of the N-Cα-C angle: the α torsions reach
    the textbook 1.50 Å at a tetrahedral 109.5°, and the π-helix torsions only
    bond once that angle opens to about 115°.
markdown_url: /blog/two-angles-wind-a-protein-helix/
canonical_url: 'https://benebsworth.com/blog/two-angles-wind-a-protein-helix/'
---
## Key takeaways

- A backbone with rigid bonds, rigid bond angles and planar trans peptides, given the same φ and ψ at every residue, is always a helix: each residue is the last one turned by θ and lifted by d.
- For φ = −57° and ψ = −47° on the Engh and Huber backbone, θ = 99.4°, so the α-helix has 3.62 residues per turn, a 1.56 Å rise and a 3.09 Å hydrogen bond from residue i to i+4.
- Residues per turn depends almost entirely on φ + ψ: turning φ and ψ by 20° each in opposite senses moves it from 3.66 to 3.61, while 20° each in the same sense moves it from 3.17 to 4.14.
- The rise grows 0.032 Å per degree of the N-Cα-C angle: the α torsions reach the textbook 1.50 Å at a tetrahedral 109.5°, and the π-helix torsions only bond once that angle opens to about 115°.

A crystal repeats after a whole number of steps, so a regular polymer chain ought to as well. Put one residue down, apply the same operation again and again, and after two, three or four residues you should be back above where you started. That was the working assumption at the Cavendish in 1950, when Bragg, Kendrew and Perutz catalogued hydrogen-bonded polypeptide helices with whole numbers of residues per turn. A year later Pauling, Corey and Branson published a helix with 3.69 residues per turn, 1.47 Å per residue and 5.44 Å per turn, and that one turned out to be in the proteins.

Give every residue the same two backbone torsions and you get a helix, and the number of residues per turn is whatever the geometry says it is.

> [PullQuote component] Editorial pull-quote. Renders a striking sentence from the surrounding prose as a large, italicised blockquote with a branded accent border. The quote text follows this placeholder verbatim, so the LLM reader still sees the highlighted sentence.

Nothing in the chain asks for a whole number of residues per turn.

Assume familiarity with torsion angles, rotation matrices and the idea of a Ramachandran plot. We hold fixed the bond lengths and bond angles of the backbone (Engh and Huber's 1991 values), a planar trans peptide ($\omega = 180°$), and one $(\varphi, \psi)$ pair for the whole chain. The observables are the ones fibre diffraction measures: the rise per residue $d$ and the pitch $P$. Residues per turn is their ratio, $n = P/d$, signed positive for a right-handed helix.

## Every repeated pair is a screw

Start with why the result has to be a helix at all. The IUPAC-IUB convention defines $\varphi$ as the torsion C-N-Cα-C about the N-Cα bond and $\psi$ as N-Cα-C-N about the Cα-C bond, with the fully extended chain at 180° for both. If every residue has the same internal coordinates, then residue $i+1$ is a rigid copy of residue $i$. The motion that carries one onto the next is the same all the way along the chain:

> [Equation component] Labeled display-math block (KaTeX-rendered). Wraps a `$$...$$` math expression with an optional `id` for cross-references, an explicit `number` like "(3.2)", and a short `caption` shown below in monospace muted text. The math is rendered server-side via `remark-math` + `rehype-katex` (Katex is the rendering engine, not MathJax). Use this for the *important* equations — the ones the reader should remember, the ones the post's argument hinges on. A 2,000-word post should have 3-5 numbered equations, not 30; the rest stay as inline `$...$` math in running prose. Cross-reference via `<a href="#eqn:...">equation (1)</a>`.

```latex
\mathbf{x}_{i+1} = R\,\mathbf{x}_i + \mathbf{t}
```

$$
\mathbf{x}_{i+1} = R\,\mathbf{x}_i + \mathbf{t}
$$

Chasles' theorem says any rigid motion in three dimensions is a screw: a turn by some angle $\theta$ about an axis $\hat{\mathbf{u}}$, plus a slide along that same axis. Apply the same screw 14 times and the atoms sit on coaxial helices. The numbers we want fall straight out of $R$ and $\mathbf{t}$:

> [Equation component] Labeled display-math block (KaTeX-rendered). Wraps a `$$...$$` math expression with an optional `id` for cross-references, an explicit `number` like "(3.2)", and a short `caption` shown below in monospace muted text. The math is rendered server-side via `remark-math` + `rehype-katex` (Katex is the rendering engine, not MathJax). Use this for the *important* equations — the ones the reader should remember, the ones the post's argument hinges on. A 2,000-word post should have 3-5 numbered equations, not 30; the rest stay as inline `$...$` math in running prose. Cross-reference via `<a href="#eqn:...">equation (1)</a>`.

```latex
\cos\theta = \tfrac{1}{2}\left(\operatorname{tr}R - 1\right),\qquad d = \mathbf{t}\cdot\hat{\mathbf{u}},\qquad n = \frac{360°}{\theta},\qquad P = n\,d
```

$$
\cos\theta = \tfrac{1}{2}\left(\operatorname{tr}R - 1\right),\qquad d = \mathbf{t}\cdot\hat{\mathbf{u}},\qquad n = \frac{360°}{\theta},\qquad P = n\,d
$$

The Lab does exactly this. It builds atoms from internal coordinates, fits a frame to N, Cα and C of two neighbouring residues, and reads $\theta$, the axis and $d$ off the motion between the frames. One invariant is worth knowing before we go on: with a trans peptide, consecutive Cα atoms are 3.80 Å apart whatever $\varphi$ and $\psi$ are, because nothing between them rotates.

![The α-helix built from φ = −57° and ψ = −47°: 14 residues wound about a white axis, a lime staircase to each Cα, cyan hydrogen bonds from residue i to i+4, an amber turn of 3.62 residues and 5.64 Å, and a floor wheel whose 14 spokes never coincide.](/blog/two-angles-wind-a-protein-helix/alpha-helix.webp)

Hold **Target fold** below. The readouts should say 3.62 residues per turn, right-handed, with a rise of 1.56 Å, a pitch of 5.64 Å and a 3.09 Å hydrogen bond from the carbonyl of residue $i$ to the amide of residue $i+4$. Then press **Extended strand** and play: the chain winds from a flat zigzag with a 3.64 Å rise into the helix, and the hydrogen bond partner steps from $i+3$ to $i+4$ in the last tenth of the path.

> [SpatialLab component] Interactive spatial science workbench. The slug selects a mathematical or physical model with an orbitable 3D scene, parameter sliders, experiment presets, a scrubbable animation timeline, quantitative measurements, a colour legend and explicit model limitations. Play/pause, reset and camera views support careful comparisons. A projected SVG view preserves the same model and controls without WebGL. Each experiment is also available at /lab/<slug>/.

## Residues per turn in closed form

We don't need coordinates to get $\theta$. Give each bond a frame with its x axis along the bond. Stepping from one bond to the next is a turn about x by the torsion, then a turn about z by the supplement of the bond angle. Three such steps cross one residue, and the product of their six unit quaternions is the rotation $R$. This follows Miyazawa's 1961 transfer-matrix treatment of polymer chains. For a trans peptide the middle of the product collapses, because a half-turn sandwiched between two bond-angle turns is itself a half-turn. What is left is short:

> [Equation component] Labeled display-math block (KaTeX-rendered). Wraps a `$$...$$` math expression with an optional `id` for cross-references, an explicit `number` like "(3.2)", and a short `caption` shown below in monospace muted text. The math is rendered server-side via `remark-math` + `rehype-katex` (Katex is the rendering engine, not MathJax). Use this for the *important* equations — the ones the reader should remember, the ones the post's argument hinges on. A 2,000-word post should have 3-5 numbered equations, not 30; the rest stay as inline `$...$` math in running prose. Cross-reference via `<a href="#eqn:...">equation (1)</a>`.

```latex
\cos\frac{\theta}{2} = \left|\,\sin\frac{\tau}{2}\cos\delta\,\sin\frac{\varphi+\psi}{2} + \cos\frac{\tau}{2}\sin\delta\,\sin\frac{\psi-\varphi}{2}\,\right|
```

$$
\cos\frac{\theta}{2} = \left|\,\sin\frac{\tau}{2}\cos\delta\,\sin\frac{\varphi+\psi}{2} + \cos\frac{\tau}{2}\sin\delta\,\sin\frac{\psi-\varphi}{2}\,\right|
$$

Let's put the α-helix through it. Engh and Huber give $\tau = 111.2°$, and $\delta = (121.7° - 116.2°)/2 = 2.75°$. The two prefactors are 0.8242 and 0.0271. With $\varphi + \psi = -104°$ and $\psi - \varphi = 10°$ the bracket is $-0.6494 + 0.0024 = -0.6471$, so $\theta = 99.36°$ and $n = 3.62$. The Lab's frame-fitting route and this one agree to a hundred-thousandth of a degree across the whole map. That is the check I trust most here.

Look at the sizes of those prefactors. The second is thirty times smaller than the first, because the angles at C and N nearly match. So $\theta$ depends almost entirely on the sum $\varphi + \psi$. Trade 20° of $\varphi$ for 20° of $\psi$ along the diagonal $\varphi + \psi = -104°$, from $(-42°, -62°)$ to $(-62°, -42°)$, and residues per turn only moves from 3.66 to 3.61. Shift both by 20° across it instead, from $(-47°, -37°)$ to $(-67°, -57°)$, and it goes from 3.17 to 4.14.

![Map of φ against ψ with straight diagonal lines of equal residues per turn (2, 3, 3.6 and 4.4), dotted arcs of equal rise, tinted right- and left-handed bands, and a marker on the α-helix reading n 3.62, rise 1.56 Å, pitch 5.64 Å.](/blog/two-angles-wind-a-protein-helix/torsion-map.svg)

That is what the plate beside the Lab draws. It shares the axes of a Ramachandran plot but has no sterics, so every point is drawn, reachable or not. Lines of equal $n$ are near-straight diagonals. The thick one is $n = 2$, the flat twofold ribbon, and it runs corner to corner through the β-strand region: the antiparallel strand at $(-139°, +135°)$ has 2.01 residues per turn and a 3.47 Å rise. Cross that line and the hand flips. Polyproline II at $(-75°, +145°)$ sits on the other side, left-handed, with 2.99 residues per turn and a 3.08 Å rise.

Set $\tau$ to the tetrahedral angle and $\delta$ to zero and equation 3 becomes a shortcut you will find in textbooks:

> [Equation component] Labeled display-math block (KaTeX-rendered). Wraps a `$$...$$` math expression with an optional `id` for cross-references, an explicit `number` like "(3.2)", and a short `caption` shown below in monospace muted text. The math is rendered server-side via `remark-math` + `rehype-katex` (Katex is the rendering engine, not MathJax). Use this for the *important* equations — the ones the reader should remember, the ones the post's argument hinges on. A 2,000-word post should have 3-5 numbered equations, not 30; the rest stay as inline `$...$` math in running prose. Cross-reference via `<a href="#eqn:...">equation (1)</a>`.

```latex
3\cos\theta = 1 - 4\cos^2\frac{\varphi+\psi}{2}
```

$$
3\cos\theta = 1 - 4\cos^2\frac{\varphi+\psi}{2}
$$

It gives 3.60 for the α-helix, which is why it gets quoted. It gives 2.90 for polyproline II against 2.99 from the full formula, because far from $\psi = \varphi$ the small second term matters.

> [Callout component] Styled info-block component (ported from the feelingdesigner project at ~/projects/feelingdesigner). Renders a rounded card with a tinted background, a 1px left accent bar in the type-specific colour, a quarter-circle SVG in the top-left corner that visually "cuts" the corner, and a floating icon badge that sits half-off the top edge. Seven types are available, each with its own accent colour and icon: info (blue, Info icon, neutral information), warning (yellow, AlertCircle, subtle caution), success (blue, CheckCircle, positive confirmation), error (red, XCircle, something is wrong), thinking (orange, Brain, an insight or mental model), feeling (red, Heart, a subjective observation), and doing (yellow, Hammer, a practical step to take). Used in the post to highlight key insights, contrasts, and gotchas without breaking the prose flow.

A limiting case comes for free. The bracket in equation 3 can never exceed $\sin(\tau/2 + \delta)$, so the turn per residue has a floor and residues per turn has a ceiling, given below. For this backbone the floor is 63.3° and the ceiling is 5.69 residues per turn, reached at $(0°, 180°)$ where the chain closes into a flat ring with no rise at all. The second helix in the 1951 paper, at 5.13 residues per turn, sits under that ceiling.

> [Equation component] Labeled display-math block (KaTeX-rendered). Wraps a `$$...$$` math expression with an optional `id` for cross-references, an explicit `number` like "(3.2)", and a short `caption` shown below in monospace muted text. The math is rendered server-side via `remark-math` + `rehype-katex` (Katex is the rendering engine, not MathJax). Use this for the *important* equations — the ones the reader should remember, the ones the post's argument hinges on. A 2,000-word post should have 3-5 numbered equations, not 30; the rest stay as inline `$...$` math in running prose. Cross-reference via `<a href="#eqn:...">equation (1)</a>`.

```latex
\theta_{\min} = 180° - \tau - 2\delta,\qquad n_{\max} = \frac{360°}{\theta_{\min}}
```

$$
\theta_{\min} = 180° - \tau - 2\delta,\qquad n_{\max} = \frac{360°}{\theta_{\min}}
$$

## Why 3.6 and not 3 or 4

The integer helices are on the map too. Choose the **3₁₀ helix** preset, $(-49°, -26°)$: 2.99 residues per turn, a 1.99 Å rise, and a hydrogen bond from $i$ to $i+3$ at 2.83 Å. Now switch to the top view. The floor wheel, one spoke per residue, has closed into a triangle. Reset to the α-helix and the same wheel is a 14-pointed star in which no two spokes coincide.

![Looking down the α-helix axis: the floor wheel has 14 spokes at 99.4° steps joined in chain order, and no spoke lands on another.](/blog/two-angles-wind-a-protein-helix/alpha-wheel.webp)

So a threefold helix was available, and a twofold ribbon, and the chain could pass smoothly between them. What picked 3.6? The hydrogen bond did. Along the winding path the $i$ to $i+3$ bond forms first and has let go by the time the $i+4$ bond closes to 3.09 Å with an N-H···O angle of 163°. Eisenberg's account of the discovery makes the same point: stereochemistry decides which helices are possible, and integral symmetry plays no part.

There is a second thing the map shows, and I didn't expect it. The dotted arcs of equal rise are tangent to the lines of equal $n$ right where the α-helix sits. Along the $n = 3.6$ line the rise is never less than 1.57 Å, and that minimum falls near $(-62°, -41°)$. Near there, residues per turn and rise are effectively one number, not two. I suspect that tangency is why wobbles that trade $\varphi$ against $\psi$ disturb the pitch so little, though I have not checked it against structures.

> [Callout component] Styled info-block component (ported from the feelingdesigner project at ~/projects/feelingdesigner). Renders a rounded card with a tinted background, a 1px left accent bar in the type-specific colour, a quarter-circle SVG in the top-left corner that visually "cuts" the corner, and a floating icon badge that sits half-off the top edge. Seven types are available, each with its own accent colour and icon: info (blue, Info icon, neutral information), warning (yellow, AlertCircle, subtle caution), success (blue, CheckCircle, positive confirmation), error (red, XCircle, something is wrong), thinking (orange, Brain, an insight or mental model), feeling (red, Heart, a subjective observation), and doing (yellow, Hammer, a practical step to take). Used in the post to highlight key insights, contrasts, and gotchas without breaking the prose flow.

You may have noticed 1.56 Å and 5.64 Å where the textbooks say 1.5 Å and 5.4 Å. The torsions are the standard ones; the difference is the backbone they are applied to. The rise grows by 0.032 Å for every degree the N-Cα-C angle opens. Drag the τ slider from 111.2° down to 109.5° and the same $(-57°, -47°)$ gives 3.59 residues per turn, 1.50 Å and 5.39 Å. Bond angles are not the only route. Leave τ alone and twist each peptide 2° out of plane, to $\omega = 178°$, and the model gives 3.60, 1.51 Å and 5.43 Å. "Two angles fix the helix" is true only once you say what else you froze.

The π-helix makes the point harder to miss. Its usual torsions, $(-57°, -70°)$, on the default backbone give 4.26 residues per turn, a 1.02 Å rise and an $i$ to $i+5$ contact of 2.28 Å, which is two atoms overlapping, not a bond. The **π-helix** preset opens τ to 114.9°, and then the same torsions give 4.41 residues per turn, 1.14 Å and a 2.74 Å bond. That strain of nearly 4° may be part of why the π-helix is rare, though the Lab has no energies to test it.

| Conformation | (φ, ψ) | Residues per turn | Rise | Hand |
| --- | --- | --- | --- | --- |
| Fully extended | (180°, 180°) | 2.00 | 3.64 Å | none |
| β-strand, antiparallel | (−139°, +135°) | 2.01 | 3.47 Å | right, barely |
| Polyproline II | (−75°, +145°) | 2.99 | 3.08 Å | left |
| 3₁₀ helix | (−49°, −26°) | 2.99 | 1.99 Å | right |
| α-helix | (−57°, −47°) | 3.62 | 1.56 Å | right |
| π-helix, τ = 114.9° | (−57°, −70°) | 4.41 | 1.14 Å | right |

## What the model leaves out

This is backbone geometry and nothing else. There are no side chains and no steric exclusion, so the map is filled in everywhere, including the large regions where atoms would sit on top of one another. The allowed regions of Ramachandran, Ramakrishnan and Sasisekharan come from testing every atom pair against hard-sphere contact distances, which is a different calculation laid over the same axes. There is no energy model either. The cyan bonds are a geometric test (N to O between 2.6 and 3.5 Å, at least 120° at a hydrogen placed 1.0 Å from N), and they say nothing about strength.

Real helices are also not this regular. Torsions vary from residue to residue, bond angles flex by a couple of degrees, and ω strays from 180°. A chain with varying torsions has a local screw at each residue but no single axis, and following that axis as it bends needs coordinates from a structure.

If you liked the screw geometry, the [DNA grooves essay](/blog/dna-strands-are-not-opposite/) and its [Lab](/lab/dna-grooves/) do the two-strand version.

[Open the standalone Lab](/lab/backbone-helix/)

- [Pauling, Corey and Branson, "The structure of proteins: two hydrogen-bonded helical configurations of the polypeptide chain" (1951)](https://doi.org/10.1073/pnas.37.4.205): the 3.7-residue and 5.1-residue helices.
- [Miyazawa, "Helical parameters of infinite polymer chains as functions of bond lengths, bond angles, and internal rotation angles" (1961)](https://doi.org/10.1002/pol.1961.1205516121): the transfer-matrix method behind equation 3.
- [Ramachandran, Ramakrishnan and Sasisekharan, "Stereochemistry of polypeptide chain configurations" (1963)](https://doi.org/10.1016/S0022-2836%2863%2980023-6): the steric map this essay leaves out.
- [Engh and Huber, "Accurate bond and angle parameters for X-ray protein structure refinement" (1991)](https://doi.org/10.1107/S0108767391001071): the backbone held fixed here.
- [Eisenberg, "The discovery of the α-helix and β-sheet" (2003)](https://doi.org/10.1073/pnas.2034522100): the history, including the integer assumption.

Next I would like to let the torsions vary along the chain and watch the axis bend.
