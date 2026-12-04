---
title: A spinning wingnut flips with no torque
date: '2026-12-02T00:00:00.000Z'
description: >-
  Why free rotation about the middle principal axis turns itself over, how fast
  the tilt grows, and why the wait between flips is a logarithm of how straight
  you threw it.
labels: 'physics,classical-mechanics,rigid-body-dynamics,tennis-racket-theorem'
draft: false
release: true
heroImage: /blog/a-spinning-wingnut-flips-with-no-torque/hero.webp
takeaways:
  - >-
    A thin-rod T-handle with moments 3 : 8 : 11, spun 1° off its middle axis,
    turns over every 2.53 turns with no torque acting.
  - >-
    Near the middle axis a small tilt grows by a factor of 69.1 per turn,
    because the growth rate is 0.674 of the spin rate.
  - >-
    Releasing the handle 100 times straighter delays each flip to 4.70 turns:
    every tenfold improvement buys only 1.09 more turns.
  - >-
    The same spin about the smallest-moment axis never flips: that axis stays
    between 0.93° and 1.00° from the angular momentum.
markdown_url: /blog/a-spinning-wingnut-flips-with-no-torque/
canonical_url: 'https://benebsworth.com/blog/a-spinning-wingnut-flips-with-no-torque/'
---
## Key takeaways

- A thin-rod T-handle with moments 3 : 8 : 11, spun 1° off its middle axis, turns over every 2.53 turns with no torque acting.
- Near the middle axis a small tilt grows by a factor of 69.1 per turn, because the growth rate is 0.674 of the spin rate.
- Releasing the handle 100 times straighter delays each flip to 4.70 turns: every tenfold improvement buys only 1.09 more turns.
- The same spin about the smallest-moment axis never flips: that axis stays between 0.93° and 1.00° from the angular momentum.

Spin a free body about one of its principal axes and the angular velocity is parallel to the angular momentum. Nothing in Euler's equations then changes, so the body should keep spinning about that axis forever. For the axes of largest and smallest moment of inertia it does. For the middle one it does not. The story usually told is that the cosmonaut Vladimir Dzhanibekov, on the 1985 mission that revived Salyut 7, watched a wingnut spin off a bolt, turn end over end, carry on, and turn over again. No torque acts on the nut at any point. You can see the same thing on the ground by flipping a tennis racket about the axis that runs across its face, which is why the result is called the tennis-racket theorem.

Assume familiarity with principal axes, the inertia tensor and Euler's equations from a third-year classical mechanics course. Held fixed throughout: a rigid body, zero external torque, and an angular momentum $\mathbf{L}$ of constant magnitude and direction in the lab. The observable is the angle between the spun axis and $\mathbf{L}$. Time is counted in turns at the nominal spin rate $\Omega = L/I$ of the axis being spun.

## Two conserved quantities draw the whole map

Label the principal moments $I_1 \lt I_2 \lt I_3$ and write the angular velocity in the body frame, where the inertia tensor is constant and diagonal. With no torque the lab-frame statement $\dot{\mathbf{L}}=0$ becomes Euler's equations.

> [Equation component] Labeled display-math block (KaTeX-rendered). Wraps a `$$...$$` math expression with an optional `id` for cross-references, an explicit `number` like "(3.2)", and a short `caption` shown below in monospace muted text. The math is rendered server-side via `remark-math` + `rehype-katex` (Katex is the rendering engine, not MathJax). Use this for the *important* equations — the ones the reader should remember, the ones the post's argument hinges on. A 2,000-word post should have 3-5 numbered equations, not 30; the rest stay as inline `$...$` math in running prose. Cross-reference via `<a href="#eqn:...">equation (1)</a>`.

```latex
I_1\dot{\omega}_1=(I_2-I_3)\,\omega_2\omega_3,\qquad I_2\dot{\omega}_2=(I_3-I_1)\,\omega_3\omega_1,\qquad I_3\dot{\omega}_3=(I_1-I_2)\,\omega_1\omega_2
```

$$
I_1\dot{\omega}_1=(I_2-I_3)\,\omega_2\omega_3,\qquad I_2\dot{\omega}_2=(I_3-I_1)\,\omega_3\omega_1,\qquad I_3\dot{\omega}_3=(I_1-I_2)\,\omega_1\omega_2
$$

Each right-hand side is a product of the other two components, so pure spin about any single axis is a fixed point. The interesting question is what happens next door to each fixed point, and two conservation laws answer it without solving anything.

> [Equation component] Labeled display-math block (KaTeX-rendered). Wraps a `$$...$$` math expression with an optional `id` for cross-references, an explicit `number` like "(3.2)", and a short `caption` shown below in monospace muted text. The math is rendered server-side via `remark-math` + `rehype-katex` (Katex is the rendering engine, not MathJax). Use this for the *important* equations — the ones the reader should remember, the ones the post's argument hinges on. A 2,000-word post should have 3-5 numbered equations, not 30; the rest stay as inline `$...$` math in running prose. Cross-reference via `<a href="#eqn:...">equation (1)</a>`.

```latex
2T=\frac{L_1^2}{I_1}+\frac{L_2^2}{I_2}+\frac{L_3^2}{I_3},\qquad L^2=L_1^2+L_2^2+L_3^2
```

$$
2T=\frac{L_1^2}{I_1}+\frac{L_2^2}{I_2}+\frac{L_3^2}{I_3},\qquad L^2=L_1^2+L_2^2+L_3^2
$$

Seen from the body, $\mathbf{L}$ is not fixed: it has constant length and wanders over a sphere. Constant energy confines it to an ellipsoid as well. The tip of $\mathbf{L}$ therefore slides along the curve where the two surfaces meet, called a polhode. The geometric picture is Poinsot's, from 1834. Around the axis of smallest moment the energy is at its maximum for the given $L$, and the polhodes are small closed loops. Around the largest moment it is at its minimum, with closed loops again. A body started beside either axis stays beside it.

The middle axis sits at a saddle of the energy. Set the energy equal to that of pure spin about $\mathbf{e}_2$, which is $2T=L^2/I_2$, and the two conditions in Equation 2 combine into a pair of planes.

> [Equation component] Labeled display-math block (KaTeX-rendered). Wraps a `$$...$$` math expression with an optional `id` for cross-references, an explicit `number` like "(3.2)", and a short `caption` shown below in monospace muted text. The math is rendered server-side via `remark-math` + `rehype-katex` (Katex is the rendering engine, not MathJax). Use this for the *important* equations — the ones the reader should remember, the ones the post's argument hinges on. A 2,000-word post should have 3-5 numbered equations, not 30; the rest stay as inline `$...$` math in running prose. Cross-reference via `<a href="#eqn:...">equation (1)</a>`.

```latex
\left(\frac{1}{I_1}-\frac{1}{I_2}\right)L_1^2=\left(\frac{1}{I_2}-\frac{1}{I_3}\right)L_3^2
```

$$
\left(\frac{1}{I_1}-\frac{1}{I_2}\right)L_1^2=\left(\frac{1}{I_2}-\frac{1}{I_3}\right)L_3^2
$$

These planes cut the sphere in two great circles that cross at $+\mathbf{e}_2$ and $-\mathbf{e}_2$. They are exact circles, because a plane through the centre of a sphere always cuts it in one. That holds on the sphere of $\mathbf{L}$; in the components of $\boldsymbol{\omega}$ the same curves are ellipses. A polhode that starts close to $+\mathbf{e}_2$ cannot close up around it, because the only curves there are the ones that hug the crossing and leave. It follows one circle all the way round to $-\mathbf{e}_2$, then the other circle back. That trip is the flip.

![Left: a T-handle at mid-flip, its amber stem axis 90.0° from the fixed violet angular momentum. Right: the body-frame momentum sphere, with closed grey polhodes around the teal and blue axes and the two rose separatrix circles crossing at the amber middle axis.](/blog/a-spinning-wingnut-flips-with-no-torque/polhodes.webp)

The body in the figure is the one used for every number below: a T-handle made of two thin uniform rods, with the stem as long as half the crossbar. Its moments about the centre of mass are in the ratio 3 : 8 : 11. The smallest belongs to the crossbar direction, the middle one to the stem, and the largest to the normal of the T. For this handle the separatrix planes sit 22.0° either side of the normal.

## The middle axis is a saddle

The map says the handle leaves. The linearised equations say how quickly. Spin at rate $\Omega$ about $\mathbf{e}_2$ and let $\omega_1$ and $\omega_3$ be small. To first order $\omega_2$ stays put, and the first and third of Euler's equations become a linear pair. Eliminating $\omega_3$ gives one second-order equation.

> [Equation component] Labeled display-math block (KaTeX-rendered). Wraps a `$$...$$` math expression with an optional `id` for cross-references, an explicit `number` like "(3.2)", and a short `caption` shown below in monospace muted text. The math is rendered server-side via `remark-math` + `rehype-katex` (Katex is the rendering engine, not MathJax). Use this for the *important* equations — the ones the reader should remember, the ones the post's argument hinges on. A 2,000-word post should have 3-5 numbered equations, not 30; the rest stay as inline `$...$` math in running prose. Cross-reference via `<a href="#eqn:...">equation (1)</a>`.

```latex
\ddot{\omega}_1=\lambda^2\omega_1,\qquad \lambda=\Omega\sqrt{\frac{(I_2-I_1)(I_3-I_2)}{I_1I_3}}
```

$$
\ddot{\omega}_1=\lambda^2\omega_1,\qquad \lambda=\Omega\sqrt{\frac{(I_2-I_1)(I_3-I_2)}{I_1I_3}}
$$

Repeat the algebra about $\mathbf{e}_1$ or $\mathbf{e}_3$ and one of the two brackets changes sign. The exponent turns imaginary and the perturbation oscillates. Only the middle axis has both brackets positive.

Let's put the handle in. With moments 3 : 8 : 11 the ratio is $\lambda/\Omega=\sqrt{5/11}=0.674$, so over one turn a small tilt is multiplied by $e^{2\pi\times0.674}=69.1$. A handle released a hundredth of a degree off true is a whole degree off 1.23 turns later. This is why a racket thrown about that axis does not stay on it: the precision required grows exponentially with the time you want the spin to last.

> [Callout component] Styled info-block component (ported from the feelingdesigner project at ~/projects/feelingdesigner). Renders a rounded card with a tinted background, a 1px left accent bar in the type-specific colour, a quarter-circle SVG in the top-left corner that visually "cuts" the corner, and a floating icon badge that sits half-off the top edge. Seven types are available, each with its own accent colour and icon: info (blue, Info icon, neutral information), warning (yellow, AlertCircle, subtle caution), success (blue, CheckCircle, positive confirmation), error (red, XCircle, something is wrong), thinking (orange, Brain, an insight or mental model), feeling (red, Heart, a subjective observation), and doing (yellow, Hammer, a practical step to take). Used in the post to highlight key insights, contrasts, and gotchas without breaking the prose flow.

A note on what "tilt" means here. The handle is released with $\mathbf{L}$ lying in a principal plane, at an angle $\varepsilon$ from the axis being spun. For the middle axis the lean is toward the normal of the T. On that start the $\mathbf{e}_2$ component of $\mathbf{L}$ is at its extreme value, which pins the phase of the exact solution below.

The Lab opens paused on **Mid-flip** with the handle released 1° off its middle axis. On the left the handle tumbles in the lab frame about the fixed violet $\mathbf{L}$. On the right is the same instant on the momentum sphere. Before pressing play, check two readouts: the spun axis should be 90.0° from $\mathbf{L}$ after 1.27 turns, and the whole run should report one flip every 2.53 turns. Then choose **Same spin on the long axis**. The flip readout should change to "none", with the axis held between 0.93° and 1.00° from $\mathbf{L}$. Switch to the top view to look straight down the crossing of the two rose circles.

> [SpatialLab component] Interactive spatial science workbench. The slug selects a mathematical or physical model with an orbitable 3D scene, parameter sliders, experiment presets, a scrubbable animation timeline, quantitative measurements, a colour legend and explicit model limitations. Play/pause, reset and camera views support careful comparisons. A projected SVG view preserves the same model and controls without WebGL. Each experiment is also available at /lab/<slug>/.

The plate beside the scene plots the three body-frame components across one full cycle. The stem component $\omega_2$ looks like a square wave: it sits at $+\Omega$, switches to $-\Omega$, sits, and switches back. The other two arrive only as pulses during each switch: $\omega_1$ with alternating sign, $\omega_3$ with the same sign each time. At mid-flip $\omega_2$ passes through zero, $\omega_1$ reaches $-\Omega$ and $\omega_3$ peaks at $0.674\,\Omega$. For that instant the handle has no spin about its stem at all: it turns about a line in the plane of the crossbar and the normal, 34.0° from the crossbar.

![Body-frame angular velocity over one cycle for the 3 : 8 : 11 handle released 1° off its middle axis: the stem component switches sign every 2.53 turns, and on a log scale the tilt climbs in a straight line at 69.1 times per turn before saturating at 90.0° after 1.27 turns.](/blog/a-spinning-wingnut-flips-with-no-torque/flip.svg)

The lower panel is the check on Equation 4. On a logarithmic axis exponential growth is a straight line, and the dashed linear prediction stays within 3% of the computed tilt up to 30°. After that the full equations take over and bring the handle down the far side.

## How long between flips

Linear theory cannot give the return trip. The full solution of Equation 1 can: it is written in Jacobi elliptic functions, and Landau and Lifshitz work it through in section 37 of *Mechanics*. Near the middle axis $\omega_2$ is proportional to $\operatorname{sn}(nt,k)$, a function that for $k$ close to 1 is exactly the square wave on the plate. Its zeros are $2K(k)/n$ apart, where $K$ is the complete elliptic integral of the first kind. Close to the separatrix $n$ tends to $\lambda$, and $K$ has a logarithmic singularity in the complementary modulus $k'=\sqrt{1-k^2}$.

> [Equation component] Labeled display-math block (KaTeX-rendered). Wraps a `$$...$$` math expression with an optional `id` for cross-references, an explicit `number` like "(3.2)", and a short `caption` shown below in monospace muted text. The math is rendered server-side via `remark-math` + `rehype-katex` (Katex is the rendering engine, not MathJax). Use this for the *important* equations — the ones the reader should remember, the ones the post's argument hinges on. A 2,000-word post should have 3-5 numbered equations, not 30; the rest stay as inline `$...$` math in running prose. Cross-reference via `<a href="#eqn:...">equation (1)</a>`.

```latex
\Delta t_{\rm flip}=\frac{2K(k)}{n}\approx\frac{2}{\lambda}\ln\frac{4}{k'},\qquad k'\approx\varepsilon\sqrt{\frac{I_2(I_3-I_1)}{I_3(I_2-I_1)}}
```

$$
\Delta t_{\rm flip}=\frac{2K(k)}{n}\approx\frac{2}{\lambda}\ln\frac{4}{k'},\qquad k'\approx\varepsilon\sqrt{\frac{I_2(I_3-I_1)}{I_3(I_2-I_1)}}
$$

Now the worked case. For 3 : 8 : 11 the square root is 1.079, and 1° is 0.01745 rad, so $k'=0.0188$ and $\ln(4/k')=5.359$. The exact integral is $K=5.359$ as well: the logarithm is already accurate to four figures. In turns the interval is $K/(\pi\lambda/\Omega)=5.359/(\pi\times0.674)=2.53$, the number on the readout. Half of that, 1.27 turns, takes the handle from upright to mid-flip.

The logarithm is the result I would keep from this essay. Make the release ten times straighter and the interval grows by $\ln 10/(\pi\lambda/\Omega)=1.09$ turns, no more. Choose **Released 100× straighter** and the readout moves from 2.53 to 4.70 turns. A release at 0.1° gives 3.62 turns, and a sloppy 10° gives 1.45. Three orders of magnitude in care buy a factor of 3.24 in waiting time, while the flip itself, the steep part of the square wave, is as quick every time.

![The same handle released at 0.01°: the tilt climbs four decades along the same straight line, the flips are 4.70 turns apart, and each switch is as abrupt as before.](/blog/a-spinning-wingnut-flips-with-no-torque/straighter.svg)

The limiting case runs the other way. Lengthen the stem and $I_1$ rises toward $I_2$; in this thin-rod model they meet when the stem is 1.4274 times half the crossbar. The first bracket in Equation 4 closes and $\lambda$ falls to zero. The **Nearly symmetric handle** preset stops just short, at moments 7.59 : 8.00 : 15.59. Growth drops to 2.78 times per turn and the flips stretch to one every 8.37 turns. At exact symmetry the saddle is gone. The two axes are then equivalent, and $\mathbf{L}$ circles the remaining distinct axis in steady precession.

> [Callout component] Styled info-block component (ported from the feelingdesigner project at ~/projects/feelingdesigner). Renders a rounded card with a tinted background, a 1px left accent bar in the type-specific colour, a quarter-circle SVG in the top-left corner that visually "cuts" the corner, and a floating icon badge that sits half-off the top edge. Seven types are available, each with its own accent colour and icon: info (blue, Info icon, neutral information), warning (yellow, AlertCircle, subtle caution), success (blue, CheckCircle, positive confirmation), error (red, XCircle, something is wrong), thinking (orange, Brain, an insight or mental model), feeling (red, Heart, a subjective observation), and doing (yellow, Hammer, a practical step to take). Used in the post to highlight key insights, contrasts, and gotchas without breaking the prose flow.

Some food for thought: any flat body has $I_3=I_1+I_2$, and the T-handle is flat. Put that into the wobble frequency about the normal and it collapses to $\Omega$ exactly. Seen from the handle, the stable wobble about its largest axis takes one turn per turn, whatever the stem length, while the cone it sweeps runs from 0.37° to 1.00°. It is the same identity behind [Feynman's wobbling plate](https://doi.org/10.1119/1.2402156), where the wobble seen from the lab runs at twice the spin.

## What the model leaves out

Everything here is a rigid body with no dissipation, and that boundary matters more than any other. Give the body a way to lose kinetic energy while keeping $\mathbf{L}$, and it drifts across the polhodes toward the lowest energy available, which is spin about the axis of largest moment. The smallest-moment axis, perfectly stable in Equation 4, becomes unstable over long times. Explorer 1 found this out in 1958. It was a slender cylinder spun about its long axis, with four flexible whip antennas, and soon after reaching orbit it was tumbling end over end. The energy argument is the standard explanation, and Bracewell and Garriott's paper on the rotation of artificial satellites appeared in *Nature* that September. Modelling it needs flexible parts and a damping law, which is a different problem from the one solved here.

The handle is also idealised. Thin rods fix the 3 : 8 : 11 ratio; a real wingnut or a T-handle with thickness has other moments, though the same ordering. The Lab integrates the attitude as a unit quaternion with fixed-step fourth-order Runge-Kutta, 2,400 steps per run, and holds energy and $|\mathbf{L}|$ to better than one part in $10^8$. One thing it does not show as a number is how far the handle has turned about $\mathbf{L}$ after a full cycle. That angle has a geometric part, [worked out by Montgomery in 1991](https://doi.org/10.1119/1.16514), which is a relative of the holonomy in [a loop on a sphere turns an arrow](/blog/a-loop-on-a-sphere-turns-an-arrow/).

> [Callout component] Styled info-block component (ported from the feelingdesigner project at ~/projects/feelingdesigner). Renders a rounded card with a tinted background, a 1px left accent bar in the type-specific colour, a quarter-circle SVG in the top-left corner that visually "cuts" the corner, and a floating icon badge that sits half-off the top edge. Seven types are available, each with its own accent colour and icon: info (blue, Info icon, neutral information), warning (yellow, AlertCircle, subtle caution), success (blue, CheckCircle, positive confirmation), error (red, XCircle, something is wrong), thinking (orange, Brain, an insight or mental model), feeling (red, Heart, a subjective observation), and doing (yellow, Hammer, a practical step to take). Used in the post to highlight key insights, contrasts, and gotchas without breaking the prose flow.

The Earth is not about to do this. It spins about its axis of largest moment, the stable end of the map, and it is not rigid, so any wobble is damped toward that axis instead of away from it. A rigid Earth with the measured dynamical ellipticity would wobble freely about once every 304 days. The observed Chandler wobble takes about 433 days because the real planet yields.

If the torque-free case feels too quiet, the companion piece is [a gyroscope falls sideways](/blog/a-gyroscope-falls-sideways/), with [its own Lab](/lab/gyroscope/), where gravity supplies a torque and $\mathbf{L}$ itself moves.

## Reading further

- [Open the standalone Lab](/lab/intermediate-axis/)
- [Ashbaugh, Chicone and Cushman, "The twisting tennis racket" (1991)](https://doi.org/10.1007/BF01049489): *Journal of Dynamics and Differential Equations* 3, 67 to 85. The careful treatment of the half twist a racket makes when flipped about its middle axis.
- Landau and Lifshitz, *Mechanics*, 3rd edition (1976), section 37, "The asymmetrical top": the elliptic-function solution used above, in a few dense pages.
- [Brizard, "A primer on elliptic functions with applications in classical mechanics" (2009)](https://arxiv.org/abs/0711.4064): *European Journal of Physics* 30, 729. A modern route to the same solution, with the Jacobi functions introduced from scratch.
- [Poinsot, "Théorie nouvelle de la rotation des corps" (1834, reprinted 1851)](https://www.numdam.org/item/JMPA_1851_1_16__9_0/): the geometric construction that the polhodes come from.
- [Bracewell and Garriott, "Rotation of artificial Earth satellites" (1958)](https://doi.org/10.1038/182760a0): *Nature* 182, 760 to 762, published seven months after Explorer 1 was launched.

Next I would like to add the damping: a small flexible antenna on the handle, and a slider for how fast it bleeds energy, to watch a stable long-axis spin unwind into a flat one. Watch this space.
