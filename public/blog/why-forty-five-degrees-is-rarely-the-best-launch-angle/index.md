---
title: Why 45° is rarely the best launch angle
date: '2026-12-24T01:00:00.000Z'
description: >-
  Every textbook says 45° maximises range. Raise the launch point by 15 metres
  or turn on air drag, and 45° falls short because the optimal trajectory must
  kiss the safety paraboloid at ground level.
labels: 'physics,mechanics,kinematics,projectiles'
release: true
heroImage: /blog/why-forty-five-degrees-is-rarely-the-best-launch-angle/hero.webp
takeaways:
  - >-
    Every projectile launched at speed v₀ from height h stays inside a single
    Torricelli paraboloid of safety, and maximum range happens at the exact
    angle θ* whose path touches that dome right on the ground.
  - >-
    From a 15 m cliff at 20 m/s with no drag, the best launch angle drops from
    45° to 37.20° for 53.72 m, while a 45° throw stops 1.28 m shorter at 52.44
    m.
  - >-
    Doubling the cliff to 30 m pulls the optimum down to 32.46° (64.10 m against
    60.87 m at 45°), because extra fall time rewards horizontal speed over extra
    hang time.
  - >-
    Linear air drag of k = 0.2 s⁻¹ shrinks the safety dome and pulls θ* down to
    40.35° on flat ground and 29.26° from a 15 m cliff (39.68 m against 36.51 m
    at 45°).
markdown_url: /blog/why-forty-five-degrees-is-rarely-the-best-launch-angle/
canonical_url: >-
  https://benebsworth.com/blog/why-forty-five-degrees-is-rarely-the-best-launch-angle/
---
## Key takeaways

- Every projectile launched at speed v₀ from height h stays inside a single Torricelli paraboloid of safety, and maximum range happens at the exact angle θ* whose path touches that dome right on the ground.
- From a 15 m cliff at 20 m/s with no drag, the best launch angle drops from 45° to 37.20° for 53.72 m, while a 45° throw stops 1.28 m shorter at 52.44 m.
- Doubling the cliff to 30 m pulls the optimum down to 32.46° (64.10 m against 60.87 m at 45°), because extra fall time rewards horizontal speed over extra hang time.
- Linear air drag of k = 0.2 s⁻¹ shrinks the safety dome and pulls θ* down to 40.35° on flat ground and 29.26° from a 15 m cliff (39.68 m against 36.51 m at 45°).

Ask a Year 10 physics class which launch angle sends a ball the farthest and almost everyone answers $45^\circ$. On flat ground in a vacuum that answer is exact: at $v_0 = 20\,\mathrm{m/s}$ and $g = 9.81\,\mathrm{m/s^2}$, a $45^\circ$ throw travels $40.77\,\mathrm{m}$ and nothing beats it.

Yet almost no real throw lands at the same height it started. A shot-putter releases the shot roughly two metres above the grass. A hose sprays water from waist height. A stone thrown off a coastal cliff falls tens of metres below the thrower's feet. And every ball in the open air pushes through wind resistance. Change either the launch height or the air drag, and $45^\circ$ stops being optimal.

The quickest way to see why is not to differentiate a messy square root, though we can check the result that way too. It is to draw the single surface that encloses every possible flight at speed $v_0$: Evangelista Torricelli's paraboloid of safety.

We'll take uniform gravity $g = 9.81\,\mathrm{m/s^2}$, launch speed $v_0 = 20\,\mathrm{m/s}$ unless noted otherwise, launch height $h$ in metres above a flat landing plane $z = 0$, elevation angle $\theta$ measured from horizontal, and linear air drag $-k\mathbf{v}$ with $k$ in $\mathrm{s^{-1}}$.

## Why height breaks the 45° symmetry

On level ground, range is the product of two competing quantities: horizontal speed $v_0\cos\theta$ and flight time $T = 2v_0\sin\theta / g$. Because $\sin\theta$ and $\cos\theta$ trade off symmetrically, their product $R = (v_0^2 / g)\sin 2\theta$ peaks dead centre at $45^\circ$.

Raise the launch pad to height $h > 0$ above the landing ground, and the projectile gets free flight time even when launched horizontally. A flat throw at $\theta = 0^\circ$ off a $15\,\mathrm{m}$ cliff still stays in the air for $\sqrt{2h/g} = 1.75\,\mathrm{s}$ and lands $34.97\,\mathrm{m}$ out. Because gravity already gives you hang time for free, spending launch speed on steep upward climb buys less extra flight time than spending it on forward speed.

> [Equation component] Labeled display-math block (KaTeX-rendered). Wraps a `$$...$$` math expression with an optional `id` for cross-references, an explicit `number` like "(3.2)", and a short `caption` shown below in monospace muted text. The math is rendered server-side via `remark-math` + `rehype-katex` (Katex is the rendering engine, not MathJax). Use this for the *important* equations — the ones the reader should remember, the ones the post's argument hinges on. A 2,000-word post should have 3-5 numbered equations, not 30; the rest stay as inline `$...$` math in running prose. Cross-reference via `<a href="#eqn:...">equation (1)</a>`.

```latex
R(\theta) = \frac{v_0\cos\theta}{g}\left(v_0\sin\theta + \sqrt{v_0^2\sin^2\theta + 2gh}\right)
```

$$
R(\theta) = \frac{v_0\cos\theta}{g}\left(v_0\sin\theta + \sqrt{v_0^2\sin^2\theta + 2gh}\right)
$$

Plug in $v_0 = 20\,\mathrm{m/s}$ and $h = 15\,\mathrm{m}$. A $45^\circ$ launch stays aloft for $3.71\,\mathrm{s}$ and climbs to $25.19\,\mathrm{m}$, yet lands at $52.44\,\mathrm{m}$. Drop the launch angle to $35^\circ$ and the flight is shorter ($3.27\,\mathrm{s}$, apex $21.71\,\mathrm{m}$), yet the faster forward speed carries the projectile to $53.62\,\mathrm{m}$, beating $45^\circ$ by $1.18\,\mathrm{m}$.

![Default 3D scene: a translucent violet paraboloid of safety rising from a 15 m white launch tower over a ground ring of radius 53.72 m. Inside it, the amber 35° trajectory and cyan 37.20° optimal trajectory outdistance the blue 45° reference path, while the lime projectile and velocity arrow pause during descent.](/blog/why-forty-five-degrees-is-rarely-the-best-launch-angle/cliff-safety-paraboloid.webp)

## Torricelli's paraboloid of safety

In 1644, Torricelli asked a defender's question: if an artillery piece at height $h$ fires shells at fixed muzzle speed $v_0$ in any direction, which points in space are unreachable? Eliminate time $t = x / (v_0\cos\theta)$ from the vacuum trajectory $z = h + v_0\sin\theta\,t - \frac{1}{2}gt^2$ and rewrite $1/\cos^2\theta = 1 + \tan^2\theta$:

$$
\frac{g x^2}{2v_0^2}\tan^2\theta - x\tan\theta + \left(z - h + \frac{g x^2}{2v_0^2}\right) = 0.
$$

For a target at horizontal radius $r = \sqrt{x^2 + y^2}$ and height $z$ to be reachable, this quadratic in $\tan\theta$ must have a real root. Setting its discriminant to zero gives the exact boundary between reachable and safe space.

> [Equation component] Labeled display-math block (KaTeX-rendered). Wraps a `$$...$$` math expression with an optional `id` for cross-references, an explicit `number` like "(3.2)", and a short `caption` shown below in monospace muted text. The math is rendered server-side via `remark-math` + `rehype-katex` (Katex is the rendering engine, not MathJax). Use this for the *important* equations — the ones the reader should remember, the ones the post's argument hinges on. A 2,000-word post should have 3-5 numbered equations, not 30; the rest stay as inline `$...$` math in running prose. Cross-reference via `<a href="#eqn:...">equation (1)</a>`.

```latex
z_{\mathrm{env}}(r) = h + \frac{v_0^2}{2g} - \frac{g}{2v_0^2}r^2
```

$$
z_{\mathrm{env}}(r) = h + \frac{v_0^2}{2g} - \frac{g}{2v_0^2}r^2
$$

That single equation solves the maximum-range problem with no calculus at all. Where does the safety dome meet the landing plane $z = 0$? Set $z_{\mathrm{env}}(R_{\max}) = 0$:

$$
R_{\max} = \frac{v_0^2}{g}\sqrt{1 + \frac{2gh}{v_0^2}}.
$$

At that unique outermost ground point, the quadratic in $\tan\theta$ has a double root, meaning only one launch angle reaches it. Plugging $x = R_{\max}$ into the double-root condition $\tan\theta^* = v_0^2 / (g R_{\max})$ gives the exact optimal launch angle in one line.

> [Equation component] Labeled display-math block (KaTeX-rendered). Wraps a `$$...$$` math expression with an optional `id` for cross-references, an explicit `number` like "(3.2)", and a short `caption` shown below in monospace muted text. The math is rendered server-side via `remark-math` + `rehype-katex` (Katex is the rendering engine, not MathJax). Use this for the *important* equations — the ones the reader should remember, the ones the post's argument hinges on. A 2,000-word post should have 3-5 numbered equations, not 30; the rest stay as inline `$...$` math in running prose. Cross-reference via `<a href="#eqn:...">equation (1)</a>`.

```latex
\sin\theta^* = \frac{1}{\sqrt{2 + 2gh/v_0^2}}, \qquad t_{\mathrm{touch}}(\theta) = \frac{v_0}{g\sin\theta}
```

$$
\sin\theta^* = \frac{1}{\sqrt{2 + 2gh/v_0^2}}, \qquad t_{\mathrm{touch}}(\theta) = \frac{v_0}{g\sin\theta}
$$

Check the geometry behind $t_{\mathrm{touch}}$. Every vacuum trajectory touches the safety dome once, at $t_{\mathrm{touch}} = v_0 / (g\sin\theta)$. If $\theta > \theta^*$, the path kisses the dome in midair and drops back inside before landing. At $h = 15\,\mathrm{m}$ and $\theta = 45^\circ$, the ball touches the violet dome at $t = 2.88\,\mathrm{s}$ (about $78\%$ of its flight) while still airborne, then falls short at $52.44\,\mathrm{m}$. If $\theta < \theta^*$, the ball strikes the ground before its tangency point arrives. Only at $\theta = \theta^*$ does tangency land squarely on the ground, giving $37.20^\circ$ and $53.72\,\mathrm{m}$ for our $15\,\mathrm{m}$ cliff.

> [Callout component] Styled info-block component (ported from the feelingdesigner project at ~/projects/feelingdesigner). Renders a rounded card with a tinted background, a 1px left accent bar in the type-specific colour, a quarter-circle SVG in the top-left corner that visually "cuts" the corner, and a floating icon badge that sits half-off the top edge. Seven types are available, each with its own accent colour and icon: info (blue, Info icon, neutral information), warning (yellow, AlertCircle, subtle caution), success (blue, CheckCircle, positive confirmation), error (red, XCircle, something is wrong), thinking (orange, Brain, an insight or mental model), feeling (red, Heart, a subjective observation), and doing (yellow, Hammer, a practical step to take). Used in the post to highlight key insights, contrasts, and gotchas without breaking the prose flow.

Notice what happens as the cliff grows taller. The dimensionless height ratio $2gh / v_0^2$ compares gravitational potential energy gained on the drop against initial kinetic energy. At $h = 0$ the ratio is $0$ and $\sin\theta^* = 1/\sqrt{2}$, so $\theta^* = 45^\circ$. At $h = 15\,\mathrm{m}$ ($v_0 = 20\,\mathrm{m/s}$) the ratio is $0.7358$ and $\theta^*$ drops to $37.20^\circ$. At $h = 30\,\mathrm{m}$ it is $1.4715$ and $\theta^*$ drops to $32.46^\circ$, pushing $R_{\max}$ to $64.10\,\mathrm{m}$ while $45^\circ$ lags $3.23\,\mathrm{m}$ behind at $60.87\,\mathrm{m}$.

## Explore the envelope in the Lab

The [Projectile safety parabola Lab](/lab/projectile-envelope/) opens on the $15\,\mathrm{m}$ cliff with $\theta = 35^\circ$, paused at flight fraction $0.78$ ($t = 2.55\,\mathrm{s}$). At that instant the lime ball sits at $x = 41.83\,\mathrm{m}$, $z = 12.32\,\mathrm{m}$, just $1.62\,\mathrm{m}$ below the violet safety dome overhead.

> [SpatialLab component] Interactive spatial science workbench. The slug selects a mathematical or physical model with an orbitable 3D scene, parameter sliders, experiment presets, a scrubbable animation timeline, quantitative measurements, a colour legend and explicit model limitations. Play/pause, reset and camera views support careful comparisons. A projected SVG view preserves the same model and controls without WebGL. Each experiment is also available at /lab/<slug>/.

Try **Flat ground (h = 0 m, 45°)** to watch the cyan optimal curve and blue $45^\circ$ curve merge at $40.77\,\mathrm{m}$. Then switch to **Steep cliff (h = 30 m, 32°)** and orbit to the Front view: you can see the $45^\circ$ arc rise higher, brush the safety parabola mid-flight, and curve downward inside the cyan optimal path.

![Linked two-panel plate. Top: side profile from the 15 m launch tower showing the dashed violet safety parabola enclosing the amber 35° path, cyan 37.20° optimal path, and dashed blue 45° path. Bottom: horizontal range R(θ) across 5° to 85°, peaking at θ* = 37.20° (53.72 m) to the left of the 45° marker (52.44 m).](/blog/why-forty-five-degrees-is-rarely-the-best-launch-angle/range-curve-and-envelope.svg)

## Air drag pushes the best angle lower still

Real projectiles lose horizontal speed throughout their flight, which tilts the trade-off against steep throws even on flat ground. To keep the maths exact and fast, the Lab models air resistance as linear drag $\mathbf{a} = -g\hat{\mathbf{z}} - k\mathbf{v}$ with terminal speed $v_t = g/k$.

With linear drag, horizontal speed decays exponentially as $v_x(t) = v_0\cos\theta\,e^{-kt}$, so no launch can ever cross the vertical asymptote $x = (v_0\cos\theta)/k$. The steeper you aim, the longer the projectile lingers in the air while drag bleeds away its forward velocity.

> [Equation component] Labeled display-math block (KaTeX-rendered). Wraps a `$$...$$` math expression with an optional `id` for cross-references, an explicit `number` like "(3.2)", and a short `caption` shown below in monospace muted text. The math is rendered server-side via `remark-math` + `rehype-katex` (Katex is the rendering engine, not MathJax). Use this for the *important* equations — the ones the reader should remember, the ones the post's argument hinges on. A 2,000-word post should have 3-5 numbered equations, not 30; the rest stay as inline `$...$` math in running prose. Cross-reference via `<a href="#eqn:...">equation (1)</a>`.

```latex
x(t) = \frac{v_0\cos\theta}{k}\bigl(1 - e^{-kt}\bigr), \qquad t_{\mathrm{touch}}(\theta) = \frac{1}{k}\ln\!\left(1 + \frac{k v_0}{g\sin\theta}\right)
```

$$
x(t) = \frac{v_0\cos\theta}{k}\bigl(1 - e^{-kt}\bigr), \qquad t_{\mathrm{touch}}(\theta) = \frac{1}{k}\ln\!\left(1 + \frac{k v_0}{g\sin\theta}\right)
$$

Remarkably, the geometric envelope rule survives linear drag intact: every drag trajectory stays inside a smaller dome whose cross-section is still closed-form, and the optimal angle $\theta^*$ is still the angle whose tangency point lands right on $z = 0$.

Turn on **With air drag (k = 0.2 s⁻¹)** on the $15\,\mathrm{m}$ cliff. The violet dome contracts visibly inside the stage. Maximum range drops from $53.72\,\mathrm{m}$ to $39.68\,\mathrm{m}$, and cliff height and air drag stack together to pull $\theta^*$ down to $29.26^\circ$. At $45^\circ$, the projectile stalls to $36.51\,\mathrm{m}$ ($3.17\,\mathrm{m}$ short), while even flat ground ($h = 0\,\mathrm{m}$) with $k = 0.2\,\mathrm{s^{-1}}$ shifts the best angle down from $45.00^\circ$ to $40.35^\circ$.

![Drag preset scene at k = 0.2 s⁻¹ from the 15 m cliff: the violet safety dome contracts sharply compared with the vacuum frame, maximum range drops to 39.68 m at θ* = 29.26°, and the 35° amber path kisses the dome mid-descent before landing at 39.26 m.](/blog/why-forty-five-degrees-is-rarely-the-best-launch-angle/drag-shrunk-envelope.webp)

## What the model leaves out

Linear drag $-k\mathbf{v}$ describes tiny droplets and slow motion in viscous fluids. Fast sports balls (cricket balls, golf balls and javelins) sit at high Reynolds numbers where aerodynamic drag scales with speed squared ($-c v\mathbf{v}$). Quadratic drag produces the same qualitative shift toward lower launch angles (often $30^\circ$ to $38^\circ$ on level ground), with an even sharper asymmetry between ascent and descent.

The model also ignores spin-induced Magnus lift, crosswinds, and aerodynamic lift on asymmetric bodies like javelins or frisbees. A back-spinning golf ball generates upward lift that cuts optimal launch angles down toward $10^\circ$ to $15^\circ$. Finally, we treat gravity as constant and the landing plane as flat. Throwing uphill ($h < 0$) reverses the cliff effect and pushes $\theta^*$ above $45^\circ$.

## Reading further

- [Open the standalone Lab](/lab/projectile-envelope/)
- Evangelista Torricelli, *Opera Geometrica* (1644), *De motu gravium naturaliter descendentium et proiectorum*: the original construction of the parabola of safety.
- John R. Taylor, *Classical Mechanics* (2005), chapter 2: linear and quadratic air resistance on projectiles, including closed-form linear-drag range curves.
- Peter J. Brancazio, "Looking into Chapman's homer: The physics of judging a fly ball", *American Journal of Physics* 53 (1985): how aerodynamic drag alters trajectory symmetry and optimal launch angles in real sport.
- Richard H. Price and Joseph D. Romano, "Aim high and go far — optimal projectile launch angles greater than 45°", *American Journal of Physics* 66 (1998): the uphill case and when $45^\circ$ fails in the opposite direction.
