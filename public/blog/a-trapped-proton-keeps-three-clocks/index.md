---
title: A trapped proton keeps three clocks
date: '2026-12-02T00:00:00.000Z'
description: >-
  Why a charged particle spiralling down one of Earth's field lines turns back
  before the atmosphere, and how its gyration, bounce and drift periods follow
  from three adiabatic invariants.
labels: 'earth science,space physics,radiation belts,plasma physics'
draft: false
release: true
heroImage: /blog/a-trapped-proton-keeps-three-clocks/hero.webp
takeaways:
  - >-
    A particle crossing the dipole equator at a 45° pitch angle mirrors at
    23.13° magnetic latitude, where the field is exactly twice its equatorial
    value, whatever its energy, charge or L shell.
  - >-
    The surface loss cone has sin²α = 1/√(4L⁶ − 3L⁵): 16.33° at L = 2 and 5.34°
    at L = 4.
  - >-
    A 10 MeV proton at L = 2 gyrates in 17.1 ms, bounces in 1.04 s and drifts
    round Earth in 2.44 min; each clock is slower than the last by a factor of
    order 1/η, with η = 0.00925.
  - >-
    In a full-orbit integration the magnetic moment holds to 0.07% at η = 0.02
    and wanders by 18% at η = 0.12, while the canonical angular momentum stays
    fixed to better than 1 part in 10,000.
markdown_url: /blog/a-trapped-proton-keeps-three-clocks/
canonical_url: 'https://benebsworth.com/blog/a-trapped-proton-keeps-three-clocks/'
---
## Key takeaways

- A particle crossing the dipole equator at a 45° pitch angle mirrors at 23.13° magnetic latitude, where the field is exactly twice its equatorial value, whatever its energy, charge or L shell.
- The surface loss cone has sin²α = 1/√(4L⁶ − 3L⁵): 16.33° at L = 2 and 5.34° at L = 4.
- A 10 MeV proton at L = 2 gyrates in 17.1 ms, bounces in 1.04 s and drifts round Earth in 2.44 min; each clock is slower than the last by a factor of order 1/η, with η = 0.00925.
- In a full-orbit integration the magnetic moment holds to 0.07% at η = 0.02 and wanders by 18% at η = 0.12, while the canonical angular momentum stays fixed to better than 1 part in 10,000.

Launch a 10 MeV proton from the magnetic equator, two Earth radii from the planet's centre, at 45° to the field. A magnetic force is always perpendicular to the velocity, so it does no work and cannot slow the proton down. The obvious prediction is that the proton spirals along its field line until the line meets the ground: 10,918 km of field line at 30,700 km/s along it, so about 0.36 s to impact.

It never arrives. The proton turns round at 23.13° magnetic latitude, 4,405 km above the surface, and heads back toward the other hemisphere. Left undisturbed it will do that roughly once a second, and in the inner belt that can mean years. Explorer 1 flew into this population in 1958, and its Geiger counter read zero at high altitude because the tube was saturated: a counter of the same design falls silent above about 35,000 counts per second.

Assume familiarity with the Lorentz force, the field of a magnetic dipole and special-relativistic momentum. Held fixed throughout: a static, centred dipole with equatorial surface field $B_0 = 3.11\times10^{-5}$ T, one particle, no electric field, no collisions and no waves. Lengths are in Earth radii ($R_E = 6371.2$ km). The observable is the particle's equatorial pitch angle $\alpha_{eq}$, the angle between its velocity and the field as it crosses the equator.

## The field does no work, so the pitch angle has to give

The speed is fixed, but the split between motion along the field and motion around it is not. A gyrating charge is a small current loop, and a loop in a converging field is pushed toward the weaker side. That push is the mirror force. It acts along the field, it is made entirely of magnetic force, and it still does no work, because every joule it takes from the parallel motion goes into the gyration.

The bookkeeping is one conserved quantity. If the field changes little across one turn of the gyration, the flux through the orbit is an adiabatic invariant:

> [Equation component] Labeled display-math block (KaTeX-rendered). Wraps a `$$...$$` math expression with an optional `id` for cross-references, an explicit `number` like "(3.2)", and a short `caption` shown below in monospace muted text. The math is rendered server-side via `remark-math` + `rehype-katex` (Katex is the rendering engine, not MathJax). Use this for the *important* equations — the ones the reader should remember, the ones the post's argument hinges on. A 2,000-word post should have 3-5 numbered equations, not 30; the rest stay as inline `$...$` math in running prose. Cross-reference via `<a href="#eqn:...">equation (1)</a>`.

```latex
\mu = \frac{p_\perp^2}{2 m B} \quad\Longrightarrow\quad \frac{\sin^2\alpha}{B} = \frac{\sin^2\alpha_{eq}}{B_{eq}}
```

$$
\mu = \frac{p_\perp^2}{2 m B} \quad\Longrightarrow\quad \frac{\sin^2\alpha}{B} = \frac{\sin^2\alpha_{eq}}{B_{eq}}
$$

The particle runs out of parallel motion where $\sin\alpha = 1$, which is where the field has grown to $B_m = B_{eq}/\sin^2\alpha_{eq}$. On a dipole field line, $r = L\cos^2\lambda$ with $\lambda$ the magnetic latitude, the field strength is $B_{eq}\sqrt{1+3\sin^2\lambda}/\cos^6\lambda$. So the mirror latitude solves

> [Equation component] Labeled display-math block (KaTeX-rendered). Wraps a `$$...$$` math expression with an optional `id` for cross-references, an explicit `number` like "(3.2)", and a short `caption` shown below in monospace muted text. The math is rendered server-side via `remark-math` + `rehype-katex` (Katex is the rendering engine, not MathJax). Use this for the *important* equations — the ones the reader should remember, the ones the post's argument hinges on. A 2,000-word post should have 3-5 numbered equations, not 30; the rest stay as inline `$...$` math in running prose. Cross-reference via `<a href="#eqn:...">equation (1)</a>`.

```latex
\sin^2\alpha_{eq} = \frac{\cos^6\lambda_m}{\sqrt{1+3\sin^2\lambda_m}}
```

$$
\sin^2\alpha_{eq} = \frac{\cos^6\lambda_m}{\sqrt{1+3\sin^2\lambda_m}}
$$

For our proton $\sin^2 45^\circ = 1/2$, so it mirrors where the field has doubled. Solving equation (2) numerically gives $\lambda_m = 23.13^\circ$. On the $L = 2$ line that point sits at $r = 2\cos^2 23.13^\circ = 1.691$, which is the 4,405 km of altitude quoted above. A 30° particle needs a fourfold field and reaches 33.15°. A 60° particle stops at 14.69°.

![The magnetic bottle for L = 2: field strength along the line on a log scale against magnetic latitude, with a level at twice the equatorial field meeting the curve at 23.13° north and south, well inside the 45° where the line enters Earth.](/blog/a-trapped-proton-keeps-three-clocks/bottle.svg)

The plate draws equation (2) as a bottle. The teal curve is $B/B_{eq}$ along the line, the copper level is $1/\sin^2\alpha_{eq}$, and the particle lives on the stretch of the level between the walls. The shaded regions are inside the Earth.

The Lab opens paused at the **Mirror point** stop of the **Inner-belt proton** preset. The second readout should say `23.13° / 23.15° to 23.17°`: the first number is equation (2), and the range is where the guiding centre of an integrated orbit turned on each of its seven mirror passes. Nothing in the integrator knows about $\mu$. It only applies the Lorentz force.

> [SpatialLab component] Interactive spatial science workbench. The slug selects a mathematical or physical model with an orbitable 3D scene, parameter sliders, experiment presets, a scrubbable animation timeline, quantitative measurements, a colour legend and explicit model limitations. Play/pause, reset and camera views support careful comparisons. A projected SVG view preserves the same model and controls without WebGL. Each experiment is also available at /lab/<slug>/.

> [Callout component] Styled info-block component (ported from the feelingdesigner project at ~/projects/feelingdesigner). Renders a rounded card with a tinted background, a 1px left accent bar in the type-specific colour, a quarter-circle SVG in the top-left corner that visually "cuts" the corner, and a floating icon badge that sits half-off the top edge. Seven types are available, each with its own accent colour and icon: info (blue, Info icon, neutral information), warning (yellow, AlertCircle, subtle caution), success (blue, CheckCircle, positive confirmation), error (red, XCircle, something is wrong), thinking (orange, Brain, an insight or mental model), feeling (red, Heart, a subjective observation), and doing (yellow, Hammer, a practical step to take). Used in the post to highlight key insights, contrasts, and gotchas without breaking the prose flow.

The drawn gyroradius is too big, on purpose. At the default setting the helix is 5.4 times wider than a real 10 MeV proton's, or it would be thinner than the line it follows. That squeezes the clocks together: the drawn proton makes about 16 turns per bounce where the real one makes about 89. The three periods in the last readout are computed for the real particle.

## The loss cone is the bottle's missing floor

Equation (2) has no reason to stop at the surface. A particle with a small enough pitch angle needs a mirror field stronger than anything the line offers above ground, and it hits the planet first. The field line of shell $L$ reaches $r = 1$ at $\cos^2\lambda = 1/L$. Put that latitude into the dipole field strength and the boundary pitch angle comes out in closed form:

> [Equation component] Labeled display-math block (KaTeX-rendered). Wraps a `$$...$$` math expression with an optional `id` for cross-references, an explicit `number` like "(3.2)", and a short `caption` shown below in monospace muted text. The math is rendered server-side via `remark-math` + `rehype-katex` (Katex is the rendering engine, not MathJax). Use this for the *important* equations — the ones the reader should remember, the ones the post's argument hinges on. A 2,000-word post should have 3-5 numbered equations, not 30; the rest stay as inline `$...$` math in running prose. Cross-reference via `<a href="#eqn:...">equation (1)</a>`.

```latex
\sin^2\alpha_{lc} = \frac{1}{\sqrt{4L^6 - 3L^5}}
```

$$
\sin^2\alpha_{lc} = \frac{1}{\sqrt{4L^6 - 3L^5}}
$$

At $L = 2$ this is 16.33°. At $L = 4$ it is 5.34°, and at geostationary distance, $L = 6.6$, only 2.46°. Far out, the cone closes as $\sin\alpha_{lc} \approx 1/(\sqrt2\,L^{3/2})$, which already gives 2.39° at 6.6. The real floor is the upper atmosphere, not the ground. Raising the absorbing level to 100 km widens the cone at $L = 2$ to 16.77°.

Choose **Inside the loss cone**. The pitch angle is 12°, so equation (2) asks for 23.13 times the equatorial field and a mirror latitude of 49.87°. The line enters the Earth at 45°, where the field is only 12.65 times its equatorial value. The first readout reports the particle absorbed after 0.20 bounce periods, and the plate shows why.

One caution at the edge. Equation (3) describes the guiding centre, and the drawn helix is wide. At 17°, just outside the cone, the guiding centre mirrors at 44.31° but the drawn orbit touches the surface on its fourth bounce, and the readout says so.

![The same bottle for a 12° pitch angle at L = 2: the dashed level at 23.13 times the equatorial field meets the curve at 49.87°, beyond the 45° where the line enters Earth, and the marker stops at the surface.](/blog/a-trapped-proton-keeps-three-clocks/loss-cone.svg)

So the opening prediction was right about one thing. Particles that travel almost straight along the field do reach the atmosphere, and the belt we observe is what remains after they have gone.

## Three clocks, each slower by a factor of 1/η

Everything so far is geometry. Time enters through one small number: the gyroradius as a fraction of the shell's radius, $\eta = p/(|q|\,B_{eq}\,L R_E)$. For the 10 MeV proton at $L = 2$ the momentum is 137.35 MeV/c, the equatorial field is 3,888 nT, and the gyroradius is 118 km against a shell radius of 12,742 km: $\eta = 0.00925$.

The fastest clock is the gyration, $T_g = 2\pi\gamma m/(|q|B_{eq})$, which is 17.05 ms. The second is the bounce between mirror points. The guiding centre moves along the line at $v\cos\alpha$, so the period is an integral of arc length over parallel speed, and every length in it scales with $L$:

> [Equation component] Labeled display-math block (KaTeX-rendered). Wraps a `$$...$$` math expression with an optional `id` for cross-references, an explicit `number` like "(3.2)", and a short `caption` shown below in monospace muted text. The math is rendered server-side via `remark-math` + `rehype-katex` (Katex is the rendering engine, not MathJax). Use this for the *important* equations — the ones the reader should remember, the ones the post's argument hinges on. A 2,000-word post should have 3-5 numbered equations, not 30; the rest stay as inline `$...$` math in running prose. Cross-reference via `<a href="#eqn:...">equation (1)</a>`.

```latex
T_b = \frac{4 L R_E}{v}\,T(\alpha_{eq}), \qquad T(\alpha_{eq}) = \int_0^{\lambda_m} \frac{\cos\lambda\,\sqrt{1+3\sin^2\lambda}}{\sqrt{1 - B(\lambda)/B_m}}\,d\lambda
```

$$
T_b = \frac{4 L R_E}{v}\,T(\alpha_{eq}), \qquad T(\alpha_{eq}) = \int_0^{\lambda_m} \frac{\cos\lambda\,\sqrt{1+3\sin^2\lambda}}{\sqrt{1 - B(\lambda)/B_m}}\,d\lambda
$$

Let's put digits in. Quadrature gives $T(45^\circ) = 0.8869$, and the proton moves at $0.14484\,c = 43{,}423$ km/s, so $T_b = 4 \times 2 \times 6371.2 \times 0.8869 / 43{,}423 = 1.041$ s. The linear fit gives $T = 0.904$, which is 1.9% high.

The limiting case is a useful check. As $\alpha_{eq} \to 90^\circ$ the mirror points close on the equator, yet $T$ does not go to zero: it tends to $\pi\sqrt2/6 = 0.7405$, the period of a small oscillation in the bottom of the bottle. Choose **Equatorially trapped (90°)** and the mirror readout becomes `0.00° / 0.00°` while the bounce period stays finite at 1.30 s.

The third clock comes from the field being weaker on the outside of the shell and curved. Both effects push the guiding centre sideways, in the same direction, at a speed of order $\eta v$. Averaged over a bounce, the ratios of the clocks are

> [Equation component] Labeled display-math block (KaTeX-rendered). Wraps a `$$...$$` math expression with an optional `id` for cross-references, an explicit `number` like "(3.2)", and a short `caption` shown below in monospace muted text. The math is rendered server-side via `remark-math` + `rehype-katex` (Katex is the rendering engine, not MathJax). Use this for the *important* equations — the ones the reader should remember, the ones the post's argument hinges on. A 2,000-word post should have 3-5 numbered equations, not 30; the rest stay as inline `$...$` math in running prose. Cross-reference via `<a href="#eqn:...">equation (1)</a>`.

```latex
\frac{T_b}{T_g} = \frac{2\,T(\alpha_{eq})}{\pi\,\eta}, \qquad \frac{T_d}{T_b} = \frac{\pi}{6\,\eta\,D(\alpha_{eq})}
```

$$
\frac{T_b}{T_g} = \frac{2\,T(\alpha_{eq})}{\pi\,\eta}, \qquad \frac{T_d}{T_b} = \frac{\pi}{6\,\eta\,D(\alpha_{eq})}
$$

With $D(45^\circ) = 0.4034$ the proton's ratios are 61.0 and 140.4, so the drift period is 146.1 s, or 2.44 min.

| | η | Gyration | Bounce | Drift |
|---|---|---|---|---|
| 10 MeV proton, $L = 2$, 45° | 0.00925 | 17.1 ms | 1.04 s | 2.44 min, westward |
| 1 MeV electron, $L = 4$, 30° | 0.000383 | 0.217 ms | 0.361 s | 19.4 min, eastward |

The drift direction depends on the sign of the charge, which is the only place the sign matters. Choose **Outer-belt electron** and the trail steps east from one field line to the next, where the proton stepped west. Over the four bounces on the timeline the drawn proton moves 55.1° of longitude, where the real one would move 10.3°.

![The scene at the Mirror point stop: Earth at the centre of a cage of L = 2 field lines, the particle's helical trail winding along one line, turning at the violet rings at 23.13° latitude and stepping westward between bounces. The gyroradius is drawn 5.4 times too large.](/blog/a-trapped-proton-keeps-three-clocks/bounce.webp)

> [Callout component] Styled info-block component (ported from the feelingdesigner project at ~/projects/feelingdesigner). Renders a rounded card with a tinted background, a 1px left accent bar in the type-specific colour, a quarter-circle SVG in the top-left corner that visually "cuts" the corner, and a floating icon badge that sits half-off the top edge. Seven types are available, each with its own accent colour and icon: info (blue, Info icon, neutral information), warning (yellow, AlertCircle, subtle caution), success (blue, CheckCircle, positive confirmation), error (red, XCircle, something is wrong), thinking (orange, Brain, an insight or mental model), feeling (red, Heart, a subjective observation), and doing (yellow, Hammer, a practical step to take). Used in the post to highlight key insights, contrasts, and gotchas without breaking the prose flow.

Each clock has its own invariant. The gyration keeps $\mu$. The bounce keeps the integral of parallel momentum along the line, which is what holds the mirror latitude steady while the particle drifts. The drift keeps the magnetic flux enclosed by the drift shell, and in a pure dipole that is the statement that the particle stays on the same $L$.

## Where the first invariant gives out

"Adiabatic" is a promise that holds only while $\eta$ is small, and the Lab lets you break it. The last slider sets the drawn $\eta$. The third readout reports how far $\mu$ wandered over the run, and for the 45° proton it grows from 0.07% at $\eta = 0.02$ to 1.1% at 0.05, 5.8% at 0.08 and 18% at 0.12. At the top of the slider the turning latitudes are scattered over several degrees and the bottle picture has stopped being a good description.

One quantity survives. The dipole is symmetric about its axis, so the canonical angular momentum about that axis is conserved exactly, at any gyroradius:

> [Equation component] Labeled display-math block (KaTeX-rendered). Wraps a `$$...$$` math expression with an optional `id` for cross-references, an explicit `number` like "(3.2)", and a short `caption` shown below in monospace muted text. The math is rendered server-side via `remark-math` + `rehype-katex` (Katex is the rendering engine, not MathJax). Use this for the *important* equations — the ones the reader should remember, the ones the post's argument hinges on. A 2,000-word post should have 3-5 numbered equations, not 30; the rest stay as inline `$...$` math in running prose. Cross-reference via `<a href="#eqn:...">equation (1)</a>`.

```latex
p_\varphi = \gamma m\,\rho\,v_\varphi + q\,\rho\,A_\varphi
```

$$
p_\varphi = \gamma m\,\rho\,v_\varphi + q\,\rho\,A_\varphi
$$

This is Størmer's invariant, and I use it as the test of the integrator. The Boris scheme the Lab uses conserves speed to round-off by construction and holds $p_\varphi$ to 5 parts in a million over the default run, with the error falling fourfold when the step is halved. The loss of $\mu$ at large $\eta$ is physics, not numerics.

> [Callout component] Styled info-block component (ported from the feelingdesigner project at ~/projects/feelingdesigner). Renders a rounded card with a tinted background, a 1px left accent bar in the type-specific colour, a quarter-circle SVG in the top-left corner that visually "cuts" the corner, and a floating icon badge that sits half-off the top edge. Seven types are available, each with its own accent colour and icon: info (blue, Info icon, neutral information), warning (yellow, AlertCircle, subtle caution), success (blue, CheckCircle, positive confirmation), error (red, XCircle, something is wrong), thinking (orange, Brain, an insight or mental model), feeling (red, Heart, a subjective observation), and doing (yellow, Hammer, a practical step to take). Used in the post to highlight key insights, contrasts, and gotchas without breaking the prose flow.

An aside on the value of $B_0$. The textbook 0.311 gauss matches the reference field of about 1960. The 2020 reference field's dipole gives $2.98\times10^{-5}$ T, 4% lower. In the weaker field the proton's gyration takes 17.8 ms and its drift 140 s; the bounce period does not contain $B_0$ at all.

What the model leaves out is most of radiation-belt physics. The real dipole is tilted and offset, which lowers the mirror points over the South Atlantic. Storms inject particles and move them across $L$, breaking the third invariant. Waves scatter pitch angles into the loss cone, which is how the belts drain. Each of those is a diffusion problem for a distribution of particles, and a single orbit in a static field cannot pose it.

[Open the standalone Lab](/lab/radiation-belt/) · [Van Allen, Ludwig, Ray and McIlwain, "Observation of high intensity radiation by satellites 1958 Alpha and Gamma" (1958)](https://doi.org/10.2514/8.7396) · [Northrop, "The guiding center approximation to charged particle motion" (1961)](https://doi.org/10.1016/0003-4916%2861%2990167-1) · [Hamlin, Karplus, Vik and Watson, "Mirror and azimuthal drift frequencies for geomagnetically trapped particles" (1961)](https://doi.org/10.1029/JZ066i001p00001) · [Walt, *Introduction to Geomagnetically Trapped Radiation* (1994)](https://doi.org/10.1017/CBO9780511524981) · [Qin and colleagues, "Why is Boris algorithm so good?" (2013)](https://doi.org/10.1063/1.4818428)

The tides and the Lagrange points on this site are also problems where the right frame does most of the work: see [the Sun pulls harder, but the Moon makes the tides](/blog/the-sun-pulls-harder-but-the-moon-makes-the-tides/) and [stable Lagrange points sit on hilltops](/blog/stable-lagrange-points-sit-on-hilltops/). Next I want to shake this bottle with a slow wave at the drift frequency and watch the third invariant go.
