---
title: Two full turns undo themselves
date: '2026-12-02T00:00:00.000Z'
description: >-
  An explicit homotopy of loops in SO(3) removes a 720° twist from a belt with
  both ends held, and the quaternion lift shows why 360° cannot be removed.
labels: 'physics,topology,lie-groups,spinors'
draft: false
release: true
heroImage: /blog/two-full-turns-undo-themselves/hero.webp
takeaways:
  - >-
    A belt twisted through 720° with both end frames held is a loop in SO(3)
    that shrinks to a point. Its lift to SU(2) is a circle of radius cos(πs/2)
    that closes at +1 for every s.
  - >-
    A belt twisted through 360° lifts to a path that ends at −1, so no
    deformation with the buckle held can flatten it. The natural attempt turns
    the buckle by 360° × s.
  - >-
    In the rotation-vector ball the 720° loop crosses the boundary 2 times and
    then 0 times. The 360° loop crosses once, and the parity cannot change.
  - >-
    Neutron interferometry measured the spinor period as 716.8 ± 3.8°, against
    720° for a spinor and 360° for a vector.
markdown_url: /blog/two-full-turns-undo-themselves/
canonical_url: 'https://benebsworth.com/blog/two-full-turns-undo-themselves/'
---
## Key takeaways

- A belt twisted through 720° with both end frames held is a loop in SO(3) that shrinks to a point. Its lift to SU(2) is a circle of radius cos(πs/2) that closes at +1 for every s.
- A belt twisted through 360° lifts to a path that ends at −1, so no deformation with the buckle held can flatten it. The natural attempt turns the buckle by 360° × s.
- In the rotation-vector ball the 720° loop crosses the boundary 2 times and then 0 times. The 360° loop crosses once, and the parity cannot change.
- Neutron interferometry measured the spinor period as 716.8 ± 3.8°, against 720° for a spinor and 360° for a vector.

Twist one end of a belt through a full turn and hold both ends so they cannot rotate. A full turn is the identity rotation, so the sensible prediction is that the twist is not really there, and that some patient sliding of the belt will take it out. Two full turns should then be the same job done twice.

Try it and the prediction fails in both directions. The single turn will not come out, whatever we do with the belt, unless the buckle is allowed to turn. The double turn comes out completely: carry the buckle once around the belt, keeping it parallel to itself, and the belt lies flat. The demonstration is credited to Dirac, and it shows that a path of rotations remembers something a rotation matrix does not.

Assume familiarity with rotation matrices, the Pauli matrices and the idea of a homotopy of loops. We hold three things fixed: the orientation of the clamp, the orientation of the buckle, and the length of the belt. The buckle may move, but it may not turn. The observable is whether the twist can be removed, and we will find that it is a single bit.

## A belt is a path of rotations

Paint a small frame on the belt at every station $t$ from the clamp ($t=0$) to the buckle ($t=1$): one arrow along the belt, one across it, one out of its face. Comparing each frame with the clamp's gives a rotation $\gamma(t)$. Holding both ends means $\gamma(0)=\gamma(1)=1$, so a belt is a closed loop in the rotation group SO(3), and deforming the belt with the ends held is a homotopy of that loop. The belt's position in space has dropped out. Only the loop matters.

We need a picture of SO(3) to draw loops in. Represent a rotation by its axis scaled by its angle, with the angle between 0 and π. That fills a solid ball of radius π, with the identity at the centre. A half turn about $\mathbf{n}$ and a half turn about $-\mathbf{n}$ are the same rotation, so opposite points of the boundary are glued together. A belt with $N$ full twists is the loop $R_z(2\pi N t)$. For $N=1$ it runs from the centre up to the boundary, jumps to the antipode and returns. For $N=2$ it does that twice, reaching the boundary at stations 0.25 and 0.75.

![The belt at s = 0.50 in the Lab: the buckle sits 0.354 belt lengths from the clamp with its frame parallel to the clamp's, and in the ball the loop of frames has shrunk to a closed curve touching the boundary.](/blog/two-full-turns-undo-themselves/belt-halfway.webp)

## Two turns slide off the sphere

Here is the idea before the algebra. A double twist is two single twists, one after the other. A single twist about $z$ and a single twist about $-z$ cancel. So keep one factor fixed and swing the axis of the other from $+z$ to $-z$. Each factor is a full turn about some axis at every stage, so both ends stay put throughout.

> [Equation component] Labeled display-math block (KaTeX-rendered). Wraps a `$$...$$` math expression with an optional `id` for cross-references, an explicit `number` like "(3.2)", and a short `caption` shown below in monospace muted text. The math is rendered server-side via `remark-math` + `rehype-katex` (Katex is the rendering engine, not MathJax). Use this for the *important* equations — the ones the reader should remember, the ones the post's argument hinges on. A 2,000-word post should have 3-5 numbered equations, not 30; the rest stay as inline `$...$` math in running prose. Cross-reference via `<a href="#eqn:...">equation (1)</a>`.

```latex
\gamma_s(t)=R_z(2\pi t)\,R_{\mathbf{n}(s)}(2\pi t),\qquad \mathbf{n}(s)=(\sin\pi s,\,0,\,\cos\pi s)
```

$$
\gamma_s(t)=R_z(2\pi t)\,R_{\mathbf{n}(s)}(2\pi t),\qquad \mathbf{n}(s)=(\sin\pi s,\,0,\,\cos\pi s)
$$

To see what this loop is doing, lift it to the unit quaternions, which are the group SU(2) and the 3-sphere $S^3$ at once.

> [Equation component] Labeled display-math block (KaTeX-rendered). Wraps a `$$...$$` math expression with an optional `id` for cross-references, an explicit `number` like "(3.2)", and a short `caption` shown below in monospace muted text. The math is rendered server-side via `remark-math` + `rehype-katex` (Katex is the rendering engine, not MathJax). Use this for the *important* equations — the ones the reader should remember, the ones the post's argument hinges on. A 2,000-word post should have 3-5 numbered equations, not 30; the rest stay as inline `$...$` math in running prose. Cross-reference via `<a href="#eqn:...">equation (1)</a>`.

```latex
q(\theta,\mathbf{n})=\cos\tfrac{\theta}{2}+\sin\tfrac{\theta}{2}\,(n_x i+n_y j+n_z k)
```

$$
q(\theta,\mathbf{n})=\cos\tfrac{\theta}{2}+\sin\tfrac{\theta}{2}\,(n_x i+n_y j+n_z k)
$$

Multiply the two factors of equation (1) as quaternions and collect terms. With $\mathbf{m}(s)=(\sin\tfrac{\pi s}{2},0,\cos\tfrac{\pi s}{2})$, the bisector of the two axes, the lift is

> [Equation component] Labeled display-math block (KaTeX-rendered). Wraps a `$$...$$` math expression with an optional `id` for cross-references, an explicit `number` like "(3.2)", and a short `caption` shown below in monospace muted text. The math is rendered server-side via `remark-math` + `rehype-katex` (Katex is the rendering engine, not MathJax). Use this for the *important* equations — the ones the reader should remember, the ones the post's argument hinges on. A 2,000-word post should have 3-5 numbered equations, not 30; the rest stay as inline `$...$` math in running prose. Cross-reference via `<a href="#eqn:...">equation (1)</a>`.

```latex
q_s(t)=\sin^2\tfrac{\pi s}{2}+\cos^2\tfrac{\pi s}{2}\cos 2\pi t+\cos\tfrac{\pi s}{2}\sin 2\pi t\;\mathbf{m}(s)+\tfrac{1}{2}\sin\pi s\,(1-\cos 2\pi t)\;\hat{\mathbf{y}}
```

$$
q_s(t)=\sin^2\tfrac{\pi s}{2}+\cos^2\tfrac{\pi s}{2}\cos 2\pi t+\cos\tfrac{\pi s}{2}\sin 2\pi t\;\mathbf{m}(s)+\tfrac{1}{2}\sin\pi s\,(1-\cos 2\pi t)\;\hat{\mathbf{y}}
$$

At $s=0$ this is $\cos 2\pi t+\sin 2\pi t\,k$, a great circle of $S^3$ through $+1$ and $-1$. For larger $s$ it is still a circle through $+1$, but smaller, like an elastic band being slid off a ball. At $s=1$ it is the single point $+1$ and the belt is flat.

> [PullQuote component] Editorial pull-quote. Renders a striking sentence from the surrounding prose as a large, italicised blockquote with a branded accent border. The quote text follows this placeholder verbatim, so the LLM reader still sees the highlighted sentence.

The double twist is a great circle on a sphere, and a great circle is the one loop you can always slide off.

Let's work the halfway frame in digits. At $s=\tfrac12$ the radius is $\cos 45^\circ = 0.707$. The far point has real part $-\cos 90^\circ = 0$, so the middle of the belt is turned by exactly 180° about $y$: the loop touches the boundary of the ball without crossing it. A quarter of the way along, equation (1) gives $R_z(90^\circ)R_x(90^\circ)$, which sends $x$ to $y$ to $z$ to $x$. That is a 120° turn about the cube diagonal.

Now do it in the Lab. It opens paused on **Passing around the end**, which is $s=0.50$. Read "180.0° about (0.00, 1.00, 0.00)" for the marked rung, and "0 (even) · grazing at 180°" for the crossings. Choose **Quarter-belt rung** and the rung reads 120.0° about (−0.82, 0.58, 0.00), the cube diagonal seen from the Lab's turned frame. Then press **Fully twisted** and **Flat** for the two limits: 2.000 turns with 2 crossings, and 0.000 turns with none.

> [SpatialLab component] Interactive spatial science workbench. The slug selects a mathematical or physical model with an orbitable 3D scene, parameter sliders, experiment presets, a scrubbable animation timeline, quantitative measurements, a colour legend and explicit model limitations. Play/pause, reset and camera views support careful comparisons. A projected SVG view preserves the same model and controls without WebGL. Each experiment is also available at /lab/<slug>/.

![At s = 0.25 the two-turn loop leaves the ball twice and re-enters at the antipodes: 2 crossings, lift radius 0.924, closing at +1.](/blog/two-full-turns-undo-themselves/two-turns.svg)

> [Callout component] Styled info-block component (ported from the feelingdesigner project at ~/projects/feelingdesigner). Renders a rounded card with a tinted background, a 1px left accent bar in the type-specific colour, a quarter-circle SVG in the top-left corner that visually "cuts" the corner, and a floating icon badge that sits half-off the top edge. Seven types are available, each with its own accent colour and icon: info (blue, Info icon, neutral information), warning (yellow, AlertCircle, subtle caution), success (blue, CheckCircle, positive confirmation), error (red, XCircle, something is wrong), thinking (orange, Brain, an insight or mental model), feeling (red, Heart, a subjective observation), and doing (yellow, Hammer, a practical step to take). Used in the post to highlight key insights, contrasts, and gotchas without breaking the prose flow.

The Lab draws equation (1) in a turned frame: every loop is conjugated by a rotation of $3\pi s/2$ about $y$. That changes none of the numbers above except the direction of an axis, but it decides where the belt goes in space. Drawn without it, this strip passes through itself for $s$ between 0.28 and 0.37. With it, the buckle swings behind the clamp, 0.354 belt lengths away at halfway, and the strip stays clear of itself.

One more number comes out of the frames. The twist of the strip is the integral of the frame's spin about the belt's own tangent.

> [Equation component] Labeled display-math block (KaTeX-rendered). Wraps a `$$...$$` math expression with an optional `id` for cross-references, an explicit `number` like "(3.2)", and a short `caption` shown below in monospace muted text. The math is rendered server-side via `remark-math` + `rehype-katex` (Katex is the rendering engine, not MathJax). Use this for the *important* equations — the ones the reader should remember, the ones the post's argument hinges on. A 2,000-word post should have 3-5 numbered equations, not 30; the rest stay as inline `$...$` math in running prose. Cross-reference via `<a href="#eqn:...">equation (1)</a>`.

```latex
\mathrm{Tw}(s)=N\cos^3\tfrac{\pi s}{2}
```

$$
\mathrm{Tw}(s)=N\cos^3\tfrac{\pi s}{2}
$$

For two turns that is 2.000, 1.577, 0.707 and 0.000 at $s$ = 0, 0.25, 0.5 and 1, passing through exactly 1 turn at $s=0.416$ with nothing special happening there. The missing twist has gone into the bending of the centreline. I find this the most persuasive part of the hand demonstration: nothing snaps, the twist just drains away.

## One turn is stuck at the antipode

Why can't the same trick take out one turn? The lift of $R_z(2\pi t)$ is $\cos\pi t+\sin\pi t\,k$, which starts at $+1$ and ends at $-1$. Lifts vary continuously under a homotopy, and with the buckle held the endpoint may only be $+1$ or $-1$. It cannot jump. So every deformation of the single twist still ends at $-1$, and the flat belt, whose lift sits at $+1$, is out of reach. Since $S^3$ is simply connected, the endpoint is also the only obstruction, which is the statement $\pi_1(\mathrm{SO}(3))=\mathbb{Z}_2$.

The ball tells the same story by counting. Each crossing of the boundary swaps $q$ for $-q$, so a closed loop's lift ends at $+1$ exactly when it crosses an even number of times. Two turns cross 2 times and then 0 times. One turn crosses once.

It is instructive to try anyway. Apply equation (1) with half the angle in each factor, so that $s=0$ is one twist and $s=1$ is flat, and watch the end frame.

> [Equation component] Labeled display-math block (KaTeX-rendered). Wraps a `$$...$$` math expression with an optional `id` for cross-references, an explicit `number` like "(3.2)", and a short `caption` shown below in monospace muted text. The math is rendered server-side via `remark-math` + `rehype-katex` (Katex is the rendering engine, not MathJax). Use this for the *important* equations — the ones the reader should remember, the ones the post's argument hinges on. A 2,000-word post should have 3-5 numbered equations, not 30; the rest stay as inline `$...$` math in running prose. Cross-reference via `<a href="#eqn:...">equation (1)</a>`.

```latex
q_s(1)=-\cos\pi s+\sin\pi s\;j,\qquad \gamma_s(1)=R_y(-2\pi s)
```

$$
q_s(1)=-\cos\pi s+\sin\pi s\;j,\qquad \gamma_s(1)=R_y(-2\pi s)
$$

![For one turn at s = 0.25 the path of frames crosses the boundary once and stays open: the lift ends at w = −0.707 and the buckle has turned 90°.](/blog/two-full-turns-undo-themselves/one-turn.svg)

Choose **One turn: stuck** and scrub the timeline. The last readout climbs from 0.0° to 90.0° at $s=0.25$, 180.0° at halfway and 360.0° at the end. The belt does go flat, but only because the buckle made one full turn of its own on the way. We have moved the twist out of the belt and into the hand.

> [Callout component] Styled info-block component (ported from the feelingdesigner project at ~/projects/feelingdesigner). Renders a rounded card with a tinted background, a 1px left accent bar in the type-specific colour, a quarter-circle SVG in the top-left corner that visually "cuts" the corner, and a floating icon badge that sits half-off the top edge. Seven types are available, each with its own accent colour and icon: info (blue, Info icon, neutral information), warning (yellow, AlertCircle, subtle caution), success (blue, CheckCircle, positive confirmation), error (red, XCircle, something is wrong), thinking (orange, Brain, an insight or mental model), feeling (red, Heart, a subjective observation), and doing (yellow, Hammer, a practical step to take). Used in the post to highlight key insights, contrasts, and gotchas without breaking the prose flow.

Some food for thought: the second factor of equation (1) also proves the group fact directly. Swinging $\mathbf{n}$ from $+z$ to $-z$ deforms the one-turn loop $R_{\mathbf{n}}(2\pi t)$ into its own reverse, with both ends at the identity throughout, so the generator of the fundamental group equals its inverse, and anything equal to its inverse squares to the identity.

## What the neutron saw

None of this would be more than a party trick if nature only used SO(3). A spin-½ state transforms under the lift, by $e^{-i\alpha\,\boldsymbol{\sigma}\cdot\mathbf{n}/2}$, so a rotation by $\alpha=2\pi$ multiplies it by $-1$. An overall sign is invisible. A relative sign is not. Split a neutron beam in a silicon crystal interferometer, precess the spin in one arm through an angle $\alpha$ with a magnetic field, and recombine:

> [Equation component] Labeled display-math block (KaTeX-rendered). Wraps a `$$...$$` math expression with an optional `id` for cross-references, an explicit `number` like "(3.2)", and a short `caption` shown below in monospace muted text. The math is rendered server-side via `remark-math` + `rehype-katex` (Katex is the rendering engine, not MathJax). Use this for the *important* equations — the ones the reader should remember, the ones the post's argument hinges on. A 2,000-word post should have 3-5 numbered equations, not 30; the rest stay as inline `$...$` math in running prose. Cross-reference via `<a href="#eqn:...">equation (1)</a>`.

```latex
I(\alpha)=\tfrac{1}{2}\left(1+\cos\tfrac{\alpha}{2}\right)
```

$$
I(\alpha)=\tfrac{1}{2}\left(1+\cos\tfrac{\alpha}{2}\right)
$$

Two groups saw this in 1975: Rauch and colleagues, and independently Werner, Colella, Overhauser and Eagen. A later precision run by Rauch's group measured the period as 716.8 ± 3.8°, within one standard error of 720° and nowhere near 360°. The fields involved are modest. For a thermal neutron at 2,200 m/s a 4π turn takes a field integral of 0.151 mT m, about 15 mT across 1 cm.

The belt does not derive that sign. It shows that the group of rotations has room for it. The same double cover is what turns a qubit gate into a rotation of the [Bloch sphere](/lab/bloch-sphere/) by twice the half-angle, as in [every qubit gate is a rotation](/blog/every-qubit-gate-is-a-rotation/). The holonomy in [a loop on a sphere turns an arrow](/blog/a-loop-on-a-sphere-turns-an-arrow/) is a cousin: there too a closed path remembers something.

## What the model leaves out

> [Callout component] Styled info-block component (ported from the feelingdesigner project at ~/projects/feelingdesigner). Renders a rounded card with a tinted background, a 1px left accent bar in the type-specific colour, a quarter-circle SVG in the top-left corner that visually "cuts" the corner, and a floating icon badge that sits half-off the top edge. Seven types are available, each with its own accent colour and icon: info (blue, Info icon, neutral information), warning (yellow, AlertCircle, subtle caution), success (blue, CheckCircle, positive confirmation), error (red, XCircle, something is wrong), thinking (orange, Brain, an insight or mental model), feeling (red, Heart, a subjective observation), and doing (yellow, Hammer, a practical step to take). Used in the post to highlight key insights, contrasts, and gotchas without breaking the prose flow.

The Lab is kinematics only. The strip is an inextensible framed curve with a half-width of 0.05 belt lengths and no thickness, stiffness or gravity. A real belt would choose its own shape. Ours follows equation (1) in one particular frame, and a different frame gives a different motion for a conjugate loop in the same class.

The one-turn setting is a single attempted family, not a search over all deformations. The proof that no family works is the lifting argument, not the animation. And the hardest question is left alone: why particles with half-integer spin are fermions. The spin-statistics theorem needs relativistic field theory, a different problem from the topology of one rotation group.

Next I would like to give the strip some bending stiffness and see which path an elastic belt takes through the same homotopy class. Watch this space.

## Reading further

[Open the standalone Lab](/lab/belt-trick/)

- [Rauch, Zeilinger, Badurek, Wilfing, Bauspiess and Bonse, "Verification of coherent spinor rotation of fermions" (1975)](https://doi.org/10.1016/0375-9601(75)90798-7): the Vienna group's neutron experiment.
- [Werner, Colella, Overhauser and Eagen, "Observation of the phase shift of a neutron due to precession in a magnetic field" (1975)](https://doi.org/10.1103/PhysRevLett.35.1053): an independent measurement published the same year.
- [Rauch, Wilfing, Bauspiess and Bonse, "Precise determination of the 4π-periodicity factor of a spinor wave function" (1978)](https://doi.org/10.1007/BF01321193): the source of 716.8 ± 3.8°.
- [Staley, "Understanding quaternions and the Dirac belt trick" (2010)](https://arxiv.org/abs/1001.1778): the quaternion picture at undergraduate level.
- [Bolker, "The spinor spanner" (1973)](https://doi.org/10.2307/2318771): an elementary account of the trick for mathematicians.
- Misner, Thorne and Wheeler, *Gravitation* (1973), the section on orientation-entanglement in chapter 41, for the physical demonstration with strings.
