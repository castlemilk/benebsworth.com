---
title: Why a heated plate can never have a hot spot in the middle
date: '2026-12-24T10:00:00.000Z'
description: >-
  Clamp any pattern of heaters and coolers around the edge of a metal disc and
  wait for steady state. Laplace's equation locks every hot spot onto the rim
  and crushes boundary ripples as rⁿ toward the centre.
labels: 'mathematics,pde,harmonic-functions,calculus'
release: true
heroImage: /blog/why-a-heated-plate-can-never-have-a-hot-spot-in-the-middle/hero.webp
takeaways:
  - >-
    On a heated unit disc with no interior heat sources, steady-state
    temperature satisfies Laplace's equation ∇²u = 0, forcing every point to
    equal the average of every circle centred on it (at the origin, exactly a₀ =
    1.0000 for all radii).
  - >-
    Because no point can stand strictly hotter than all its neighbours, the
    global maximum and minimum must sit on the boundary rim: for our four-lobe
    rim, the interior range at r₀ = 0.50 is [0.7568, 1.3000], strictly inside
    the rim range [−0.1583, 2.3000].
  - >-
    Boundary Fourier modes decay radially as rⁿ: halfway to the centre (r₀ =
    0.50), a four-lobe ripple shrinks to 0.5⁴ = 6.25% (amplitude 0.0500 of 0.80)
    and an eight-lobe ripple collapses to 0.5⁸ = 0.39% (amplitude 0.0031).
  - >-
    The analytical Fourier series u(r, θ) = a₀ + a₁ r cos θ + aₙ rⁿ cos(nθ)
    agrees to machine precision with numerical quadrature of the Poisson
    integral formula everywhere inside the disc.
markdown_url: /blog/why-a-heated-plate-can-never-have-a-hot-spot-in-the-middle/
canonical_url: >-
  https://benebsworth.com/blog/why-a-heated-plate-can-never-have-a-hot-spot-in-the-middle/
---
## Key takeaways

- On a heated unit disc with no interior heat sources, steady-state temperature satisfies Laplace's equation ∇²u = 0, forcing every point to equal the average of every circle centred on it (at the origin, exactly a₀ = 1.0000 for all radii).
- Because no point can stand strictly hotter than all its neighbours, the global maximum and minimum must sit on the boundary rim: for our four-lobe rim, the interior range at r₀ = 0.50 is [0.7568, 1.3000], strictly inside the rim range [−0.1583, 2.3000].
- Boundary Fourier modes decay radially as rⁿ: halfway to the centre (r₀ = 0.50), a four-lobe ripple shrinks to 0.5⁴ = 6.25% (amplitude 0.0500 of 0.80) and an eight-lobe ripple collapses to 0.5⁸ = 0.39% (amplitude 0.0031).
- The analytical Fourier series u(r, θ) = a₀ + a₁ r cos θ + aₙ rⁿ cos(nθ) agrees to machine precision with numerical quadrature of the Poisson integral formula everywhere inside the disc.

Take a circular metal plate with no burner underneath it and no ice cube resting on its face. Clamp heaters and coolers around its outer rim $r = 1$ in any pattern you like, such as four hot lobes alternating with four cold valleys tilted warmer on one side than the other, and wait until every thermometer on the plate stops moving. Can a hot spot ever form in the middle, hotter than the hottest clamp on the rim?

Never. Not even a tiny local bump strictly warmer than a circle around it. Once heat flow reaches equilibrium, the interior temperature cannot invent a peak or a trough of its own. Every single global maximum and minimum is pinned to the outer edge, and fine wiggles along the rim are wiped out at astonishing speed as you walk inward.

With a rim temperature $f(\theta) = 1.00 + 0.50\cos\theta + 0.80\cos(4\theta)$ swinging from $-0.1583$ to $2.3000$, walk just halfway to the centre ($r_0 = 0.50$). The four-lobe ripple loses $93.75\%$ of its amplitude, shrinking from $0.80$ to $0.0500$, and the temperature across the entire circle $r_0 = 0.50$ stays trapped inside $[0.7568, 1.3000]$. Double the rim frequency to eight lobes ($n = 8$) and halfway in only $0.39\%$ of the ripple survives ($0.0031$ of $0.80$).

We assume multivariable partial derivatives and basic polar coordinates $(r, \theta)$. Temperature $u(r, \theta)$ is measured in dimensionless units above ambient, with fixed rim mean $a_0 = 1.00$ and disc radius $R = 1$.

## Steady heat obeys the averaging rule

When a flat, uniform plate has no internal heat sources or sinks and its temperature no longer changes in time ($u_t = 0$), Fourier's law of heat conduction requires the net heat flux out of every tiny patch to vanish. That balance is Laplace's equation.

> [Equation component] Labeled display-math block (KaTeX-rendered). Wraps a `$$...$$` math expression with an optional `id` for cross-references, an explicit `number` like "(3.2)", and a short `caption` shown below in monospace muted text. The math is rendered server-side via `remark-math` + `rehype-katex` (Katex is the rendering engine, not MathJax). Use this for the *important* equations — the ones the reader should remember, the ones the post's argument hinges on. A 2,000-word post should have 3-5 numbered equations, not 30; the rest stay as inline `$...$` math in running prose. Cross-reference via `<a href="#eqn:...">equation (1)</a>`.

```latex
\nabla^2 u = \frac{\partial^2 u}{\partial x^2} + \frac{\partial^2 u}{\partial y^2} = u_{rr} + \frac{1}{r}u_r + \frac{1}{r^2}u_{\theta\theta} = 0, \qquad u(1, \theta) = f(\theta)
```

$$
\nabla^2 u = \frac{\partial^2 u}{\partial x^2} + \frac{\partial^2 u}{\partial y^2} = u_{rr} + \frac{1}{r}u_r + \frac{1}{r^2}u_{\theta\theta} = 0, \qquad u(1, \theta) = f(\theta)
$$

A function solving $\nabla^2 u = 0$ is called **harmonic**. The second derivative measures curvature, so $u_{xx} + u_{yy} = 0$ says that wherever the surface curves downward like a dome along $x$ ($u_{xx} < 0$), it must curve upward by the exact same amount like a trough along $y$ ($u_{yy} = -u_{xx} > 0$). Every non-flat point of a harmonic membrane is a saddle, never a cap or a bowl.

That local balance integrates up to the **mean-value property**: for any circle of radius $\rho$ lying inside the disc around any interior point $(x_0, y_0)$, the average of $u$ around the circle equals $u(x_0, y_0)$ identically. At the origin, the average around every concentric circle of radius $r \in (0, 1]$ equals the exact centre value $u(0, 0) = a_0 = 1.0000$.

The **strong maximum principle** follows in one breath. Suppose an interior point $P$ were strictly hotter than every nearby point, or tied for the global maximum while neighbours sat cooler. Then the average around a small circle centred on $P$ would have to be strictly smaller than $u(P)$, contradicting the mean-value property! Therefore, unless $u$ is flat everywhere, its global maximum and minimum must occur strictly on the boundary rim $r = 1$.

![The default four-lobe harmonic membrane (n = 4, aₙ = 0.80, a₁ = 0.50). The translucent blue surface hangs from the wavy amber boundary rim, which reaches its global peak 2.3000 at the rose marker on θ = 0. Halfway in at r₀ = 0.50, the glowing cyan averaging circle sits much flatter (range 0.7568 to 1.3000) while keeping its exact mean at the white centre point u(0, 0) = 1.0000.](/blog/why-a-heated-plate-can-never-have-a-hot-spot-in-the-middle/harmonic-membrane-four-lobes.webp)

## Why high frequencies die as rⁿ

Separate variables in polar coordinates by trying $u(r, \theta) = R(r)\cos(n\theta)$. Substituting into equation (1) yields the Euler equation $r^2 R'' + r R' - n^2 R = 0$, whose solutions are $r^n$ and $r^{-n}$. Because temperature must stay finite at the centre $r = 0$, we discard $r^{-n}$ and keep only $r^n$. Superposing the mean $a_0$, a dipole tilt $a_1 \cos\theta$, and one harmonic ripple $a_n \cos(n\theta)$ produces the exact closed-form Dirichlet solution.

> [Equation component] Labeled display-math block (KaTeX-rendered). Wraps a `$$...$$` math expression with an optional `id` for cross-references, an explicit `number` like "(3.2)", and a short `caption` shown below in monospace muted text. The math is rendered server-side via `remark-math` + `rehype-katex` (Katex is the rendering engine, not MathJax). Use this for the *important* equations — the ones the reader should remember, the ones the post's argument hinges on. A 2,000-word post should have 3-5 numbered equations, not 30; the rest stay as inline `$...$` math in running prose. Cross-reference via `<a href="#eqn:...">equation (1)</a>`.

```latex
u(r, \theta) = a_0 + a_1 r \cos\theta + a_n r^n \cos(n\theta)
```

$$
u(r, \theta) = a_0 + a_1 r \cos\theta + a_n r^n \cos(n\theta)
$$

Look at the power $r^n$. Inside the disc, $r < 1$, so raising $r$ to a larger exponent crushes fine boundary oscillations mercilessly while letting low modes penetrate much farther:

- The constant mean $a_0$ ($n = 0$) does not decay at all: $r^0 = 1$, reaching the centre intact at $1.0000$.
- The dipole tilt $a_1 \cos\theta$ ($n = 1$) decays linearly as $r$: halfway in at $r_0 = 0.50$, $50\%$ survives (amplitude $0.2500$ of $0.50$), forming the flat tilted violet plane.
- The four-lobe mode ($n = 4$) shrinks as $r^4$: at $r_0 = 0.50$, only $0.5^4 = 0.0625$ ($6.25\%$) survives ($0.0500$ of $0.80$). At $r_0 = 0.10$, just $0.01\%$ ($0.0001$) remains.
- The eight-lobe mode ($n = 8$) shrinks as $r^8$: at $r_0 = 0.50$, only $0.5^8 = 0.003906$ ($0.39\%$) survives ($0.0031$ of $0.80$).

Why physically? Rapidly alternating hot and cold clamps sit right next to each other along the rim, so heat short-circuits sideways between adjacent lobes before it can travel deep into the plate. Broad hot and cold halves ($n = 1$) sit a full diameter apart, so their gradient survives all the way across the centre.

![The high-frequency preset (n = 8, aₙ = 0.80, a₁ = 0.50) at r₀ = 0.50. Although the amber boundary rim oscillates sharply between −0.2623 and 2.3000 with eight lobes, the ripple decays to 0.39% halfway in, so the cyan probe circle hugs the violet dipole plane almost indistinguishably (range 0.7531 to 1.2531).](/blog/why-a-heated-plate-can-never-have-a-hot-spot-in-the-middle/harmonic-membrane-high-mode.webp)

> [Callout component] Styled info-block component (ported from the feelingdesigner project at ~/projects/feelingdesigner). Renders a rounded card with a tinted background, a 1px left accent bar in the type-specific colour, a quarter-circle SVG in the top-left corner that visually "cuts" the corner, and a floating icon badge that sits half-off the top edge. Seven types are available, each with its own accent colour and icon: info (blue, Info icon, neutral information), warning (yellow, AlertCircle, subtle caution), success (blue, CheckCircle, positive confirmation), error (red, XCircle, something is wrong), thinking (orange, Brain, an insight or mental model), feeling (red, Heart, a subjective observation), and doing (yellow, Hammer, a practical step to take). Used in the post to highlight key insights, contrasts, and gotchas without breaking the prose flow.

This is also why inverse heat problems are notoriously ill-posed. Going forward from the rim to $r_0 = 0.50$ multiplies mode $n = 8$ by $1/256$. Trying to infer rim temperatures from interior thermometers multiplies measurement noise in mode $n = 8$ by $256$, and in mode $n = 20$ by over a million.

## Probe the membrane in the Lab

The [Laplace's equation Lab](/lab/laplace-harmonic-membrane/) opens on **Four-lobe rim (n = 4)** with the cyan averaging circle paused at **Halfway in (r₀ = 0.50)**. The readouts report centre value and circle mean $1.0000$, mode-4 radial survival $6.25\%$ (amplitude $0.0500$ of $0.80$), and probe range $[0.7568, 1.3000]$ strictly inside the rim range $[-0.1583, 2.3000]$.

> [SpatialLab component] Interactive spatial science workbench. The slug selects a mathematical or physical model with an orbitable 3D scene, parameter sliders, experiment presets, a scrubbable animation timeline, quantitative measurements, a colour legend and explicit model limitations. Play/pause, reset and camera views support careful comparisons. A projected SVG view preserves the same model and controls without WebGL. Each experiment is also available at /lab/<slug>/.

Sweep the timeline from **Near centre (r₀ = 0.10)** out to **Near rim (r₀ = 0.90)**. At $r_0 = 0.90$ mode 4 still holds $65.61\%$ ($[0.1511, 1.9749]$), at $r_0 = 0.70$ it falls to $24.01\%$ ($[0.5512, 1.5421]$), and at $r_0 = 0.10$ it drops to $0.01\%$ ($[0.9501, 1.0501]$). Switch to **High-frequency ripple (n = 8)** to watch the cyan probe circle collapse onto the violet dipole ring, or **Symmetric crown (a₁ = 0, n = 6)** to watch a six-lobe boundary $[0.2000, 1.8000]$ flatten to $[0.9875, 1.0125]$ ($1.56\%$ survival) at $r_0 = 0.50$.

## The Poisson kernel as a weighted boundary average

Even without Fourier series, every interior temperature is a single explicit weighted average of the rim temperature $f(\phi)$, known as the **Poisson integral formula**.

> [Equation component] Labeled display-math block (KaTeX-rendered). Wraps a `$$...$$` math expression with an optional `id` for cross-references, an explicit `number` like "(3.2)", and a short `caption` shown below in monospace muted text. The math is rendered server-side via `remark-math` + `rehype-katex` (Katex is the rendering engine, not MathJax). Use this for the *important* equations — the ones the reader should remember, the ones the post's argument hinges on. A 2,000-word post should have 3-5 numbered equations, not 30; the rest stay as inline `$...$` math in running prose. Cross-reference via `<a href="#eqn:...">equation (1)</a>`.

```latex
u(r, \theta) = \frac{1}{2\pi}\int_{0}^{2\pi} \frac{1 - r^2}{1 - 2r\cos(\theta - \phi) + r^2}\,f(\phi)\,\mathrm{d}\phi
```

$$
u(r, \theta) = \frac{1}{2\pi}\int_{0}^{2\pi} \frac{1 - r^2}{1 - 2r\cos(\theta - \phi) + r^2}\,f(\phi)\,\mathrm{d}\phi
$$

The Poisson kernel $P_r(\theta - \phi) = (1 - r^2)/(1 - 2r\cos(\theta - \phi) + r^2)$ is strictly positive for every $r < 1$ and integrates to $1$ over $[0, 2\pi)$ (since $\frac{1}{2\pi}\int_0^{2\pi} P_r(\psi)\,\mathrm{d}\psi = 1$). That gives a second, direct proof of the maximum principle: a strictly positive weighted average of $f(\phi)$ can never exceed $\max f$ or fall below $\min f$.

At $r = 0$ the kernel reduces to the flat constant $1$, returning the unweighted rim mean $a_0$. As $r \to 1$, the kernel sharpens into a tall spike at $\phi = \theta$, recovering $f(\theta)$. Our unit test suite verifies equation (2) directly against 256-point numerical quadrature of equation (3) to better than $10^{-10}$ across radii, angles, and harmonic modes.

![The linked plate. Top plots the radial decay curves (r/R)^k for k = 1, 2, 4, 8 with vertical markers at r = 0.50 showing mode 4 keeping 6.25% while mode 8 keeps 0.39%. Bottom unwraps the angle θ from 0 to 2π, plotting the copper boundary temperature f(θ) against the much flatter teal probe trace u(0.50, θ) and the dashed horizontal mean line a₀ = 1.0000.](/blog/why-a-heated-plate-can-never-have-a-hot-spot-in-the-middle/radial-decay-and-probe-trace.svg)

> [Callout component] Styled info-block component (ported from the feelingdesigner project at ~/projects/feelingdesigner). Renders a rounded card with a tinted background, a 1px left accent bar in the type-specific colour, a quarter-circle SVG in the top-left corner that visually "cuts" the corner, and a floating icon badge that sits half-off the top edge. Seven types are available, each with its own accent colour and icon: info (blue, Info icon, neutral information), warning (yellow, AlertCircle, subtle caution), success (blue, CheckCircle, positive confirmation), error (red, XCircle, something is wrong), thinking (orange, Brain, an insight or mental model), feeling (red, Heart, a subjective observation), and doing (yellow, Hammer, a practical step to take). Used in the post to highlight key insights, contrasts, and gotchas without breaking the prose flow.

The exact same equation governs soap films stretched over a bent wire hoop (for small slopes), electrostatic potentials in charge-free space, and incompressible irrotational fluid flow. A stretched rubber membrane over a wavy circular rim cannot bulge higher than the highest point of its wire frame either, for the exact same mathematical reason.

## What the model leaves out

Laplace's equation assumes zero internal heat generation. Put a resistive heater or radioactive core inside the plate and the governing law switches to **Poisson's equation** $\nabla^2 u = -q/\kappa$: with $q > 0$, $u_{xx} + u_{yy} < 0$ allows genuine dome-shaped hot spots in the interior, breaking the maximum principle.

It also assumes steady state ($u_t = 0$). During transient cooling or heating ($u_t = \alpha \nabla^2 u$), an initial hot spot stamped in the middle of the plate does exist at $t = 0$, though diffusion immediately flattens it so the parabolic maximum principle still forbids any new hot spot from growing inside later.

Finally, our plate is isotropic, uniform, and circular with prescribed Dirichlet rim temperatures. Insulated Neumann boundaries, mixed Robin cooling into surrounding air, anisotropic materials, and jagged domains preserve the maximum principle in general, though their solutions no longer reduce to clean $r^n \cos(n\theta)$ powers without conformal mapping or numerical solvers.

## Reading further

- [Open the standalone Lab](/lab/laplace-harmonic-membrane/)
- Siméon Denis Poisson, "Mémoire sur la manière d'exprimer les fonctions par des séries de quantités périodiques", *Journal de l'École Polytechnique* 11 (1820): early derivation of the Poisson integral representation on the disc.
- Lawrence C. Evans, *Partial Differential Equations*, 2nd ed. (American Mathematical Society, 2010): chapter 2.2 on Laplace's equation, the mean-value formulas, and the strong maximum principle.
- Elias M. Stein and Rami Shakarchi, *Fourier Analysis: An Introduction* (Princeton University Press, 2003): chapter 2 on the Dirichlet problem in the unit disc and the Poisson kernel.
- Walter A. Strauss, *Partial Differential Equations: An Introduction*, 2nd ed. (Wiley, 2008): chapter 6.3 on harmonic functions in polar coordinates and separation of variables.
