---
title: Every orbit draws a perfect circle in velocity space
date: '2026-12-24T07:00:00.000Z'
description: >-
  A planet on an eccentric ellipse speeds up near the star and crawls far away,
  yet the tip of its velocity vector never leaves a perfect circle shifted off
  the origin.
labels: 'cosmology,astrophysics,orbits,mechanics'
release: true
heroImage: /blog/every-orbit-draws-a-perfect-circle-in-velocity-space/hero.webp
takeaways:
  - >-
    On an orbit with a = 1.00 AU and e = 0.60 around a 1 M☉ star, the radius
    vector sweeps area at the constant rate 2.5133 AU²/yr, so 5%-period wedges
    at perihelion (84.0° wide) and aphelion (5.6° wide) have identical area
    0.1257 AU².
  - >-
    In velocity space, every bound inverse-square orbit traces a perfect circle
    of radius v₀ = μ/h = 7.8540 AU/yr centred at (0, e·v₀) = (0, 4.7124) AU/yr,
    shifted perpendicular to the Laplace-Runge-Lenz vector.
  - >-
    Because the planet sweeps the first 90° of angle in just 7.12% of the
    orbital year, its perihelion speed of 12.5664 AU/yr (59.6 km/s) is exactly
    4.00× its aphelion speed of 3.1416 AU/yr (14.9 km/s).
  - >-
    At Halley-like eccentricity e = 0.85 and a = 1.50 AU, the hodograph remains
    a true circle of radius 9.7387 AU/yr, while its centre shifts to 8.2779
    AU/yr and the speed ratio climbs to 12.33×.
markdown_url: /blog/every-orbit-draws-a-perfect-circle-in-velocity-space/
canonical_url: >-
  https://benebsworth.com/blog/every-orbit-draws-a-perfect-circle-in-velocity-space/
---
## Key takeaways

- On an orbit with a = 1.00 AU and e = 0.60 around a 1 M☉ star, the radius vector sweeps area at the constant rate 2.5133 AU²/yr, so 5%-period wedges at perihelion (84.0° wide) and aphelion (5.6° wide) have identical area 0.1257 AU².
- In velocity space, every bound inverse-square orbit traces a perfect circle of radius v₀ = μ/h = 7.8540 AU/yr centred at (0, e·v₀) = (0, 4.7124) AU/yr, shifted perpendicular to the Laplace-Runge-Lenz vector.
- Because the planet sweeps the first 90° of angle in just 7.12% of the orbital year, its perihelion speed of 12.5664 AU/yr (59.6 km/s) is exactly 4.00× its aphelion speed of 3.1416 AU/yr (14.9 km/s).
- At Halley-like eccentricity e = 0.85 and a = 1.50 AU, the hodograph remains a true circle of radius 9.7387 AU/yr, while its centre shifts to 8.2779 AU/yr and the speed ratio climbs to 12.33×.

An eccentric planet looks messy in position space. It whips round its star at perihelion, slings outward along a stretched ellipse, and spends most of its year crawling near aphelion. For a body orbiting a $1\,M_\odot$ star at semi-major axis $a = 1.00\text{ AU}$ and eccentricity $e = 0.60$, the distance swings by a factor of four, from $r_p = 0.4000\text{ AU}$ to $r_a = 1.6000\text{ AU}$. Its speed swings by the same factor of four, from $12.5664\text{ AU/yr}$ ($59.6\text{ km/s}$) down to $3.1416\text{ AU/yr}$ ($14.9\text{ km/s}$).

Now throw away the planet's position and plot only its velocity vector $(v_x, v_y)$ at every instant, all tails pinned to one origin. You might expect an egg, a teardrop, or another ellipse. Instead, the tip of the velocity vector traces an exact circle.

William Rowan Hamilton published this result in 1846 and named the curve the velocity hodograph. Richard Feynman later used it as the spine of his famous 1964 Caltech lecture on planetary motion, because once you see why velocity moves on a circle, Kepler's elliptical orbit falls out in three lines of geometry.

We'll work in astronomical units ($\text{AU}$) for distance and Julian years ($\text{yr}$) for time around a $1\,M_\odot$ star, where the gravitational parameter is $\mu = GM_\odot = 4\pi^2\text{ AU}^3\,\text{yr}^{-2}$ and $1\text{ AU/yr} = 4.7405\text{ km/s}$. Unless noted otherwise, the worked numbers use $a = 1.00\text{ AU}$, $e = 0.60$, and orbital inclination $i = 18^\circ$.

## Equal areas in equal times

Gravity acts straight along the line joining the planet to the star, so it applies zero torque about the focus $F_1$. Specific angular momentum $\mathbf{h} = \mathbf{r} \times \mathbf{v}$ stays fixed in both direction and magnitude. Fixed direction traps the orbit in a flat plane tilted at inclination $i$. Fixed magnitude locks the rate at which the radius vector sweeps out area.

In a short interval $\mathrm{d}t$, the planet moves by $r\,\mathrm{d}\nu$ perpendicular to the radius vector (where $\nu$ is the true anomaly measured from perihelion), carving a thin triangle of area $\mathrm{d}A = \frac{1}{2} r^2\,\mathrm{d}\nu$. Since $h = r^2 \dot{\nu}$, that rate never changes anywhere round the orbit.

> [Equation component] Labeled display-math block (KaTeX-rendered). Wraps a `$$...$$` math expression with an optional `id` for cross-references, an explicit `number` like "(3.2)", and a short `caption` shown below in monospace muted text. The math is rendered server-side via `remark-math` + `rehype-katex` (Katex is the rendering engine, not MathJax). Use this for the *important* equations — the ones the reader should remember, the ones the post's argument hinges on. A 2,000-word post should have 3-5 numbered equations, not 30; the rest stay as inline `$...$` math in running prose. Cross-reference via `<a href="#eqn:...">equation (1)</a>`.

```latex
\frac{\mathrm{d}A}{\mathrm{d}t} = \frac{1}{2} r^2 \dot{\nu} = \frac{h}{2} = \frac{1}{2}\sqrt{\mu a(1 - e^2)}
```

$$
\frac{\mathrm{d}A}{\mathrm{d}t} = \frac{1}{2} r^2 \dot{\nu} = \frac{h}{2} = \frac{1}{2}\sqrt{\mu a(1 - e^2)}
$$

For our $a = 1.00\text{ AU}$, $e = 0.60$ orbit, the semi-minor axis is $b = a\sqrt{1 - e^2} = 0.8000\text{ AU}$, the period is $T = a^{3/2} = 1.0000\text{ yr}$, and specific angular momentum is $h = 5.0265\text{ AU}^2/\text{yr}$. Every year the planet sweeps the full ellipse area $\pi a b = 2.5133\text{ AU}^2$ at the steady rate $\mathrm{d}A/\mathrm{d}t = 2.5133\text{ AU}^2/\text{yr}$.

Take two slices of time, each lasting $5\%$ of the orbital year ($\Delta t = 0.0500\text{ yr}$), one centred on perihelion and the other on aphelion. At perihelion the planet is $0.4000\text{ AU}$ from the star and tears across $84.0^\circ$ of true anomaly. At aphelion it sits $1.6000\text{ AU}$ out and creeps across only $5.6^\circ$. One wedge is short and stubby, while the other is long and needle-thin. Both have the exact same area: $\Delta A = 0.1257\text{ AU}^2$.

![The default 3D scene showing the tilted e = 0.60 elliptical orbit on the left with the amber perihelion wedge (84.0° wide) and cyan aphelion wedge (5.6° wide) sharing identical area 0.1257 AU², alongside the exact violet velocity hodograph circle of radius 7.8540 AU/yr on the right.](/blog/every-orbit-draws-a-perfect-circle-in-velocity-space/eccentric-orbit-and-hodograph.webp)

That uneven pace means angle and time fall sharply out of step. To locate the planet at a given fraction $f$ of the orbital year, you convert elapsed time into mean anomaly $M = 2\pi f$ and solve Kepler's transcendental equation $M = E - e\sin E$ for the eccentric anomaly $E$. At $e = 0.60$, the planet crosses the latus rectum ($\nu = 90.0^\circ$, $r = 0.6400\text{ AU}$) at $f = 0.0712$, just $7.12\%$ of the year after perihelion. It spends the remaining $42.88\%$ of the half-year climbing out to aphelion.

## Why velocity traces a perfect circle

Here is the surprise that turns the inverse-square law into pure circle geometry. Ask how much the velocity vector changes per radian of true anomaly, not per unit time. Divide Newton's gravitational acceleration by the angular speed $\dot{\nu} = h / r^2$.

> [Equation component] Labeled display-math block (KaTeX-rendered). Wraps a `$$...$$` math expression with an optional `id` for cross-references, an explicit `number` like "(3.2)", and a short `caption` shown below in monospace muted text. The math is rendered server-side via `remark-math` + `rehype-katex` (Katex is the rendering engine, not MathJax). Use this for the *important* equations — the ones the reader should remember, the ones the post's argument hinges on. A 2,000-word post should have 3-5 numbered equations, not 30; the rest stay as inline `$...$` math in running prose. Cross-reference via `<a href="#eqn:...">equation (1)</a>`.

```latex
\frac{\mathrm{d}\mathbf{v}}{\mathrm{d}\nu} = \frac{\mathrm{d}\mathbf{v}/\mathrm{d}t}{\mathrm{d}\nu/\mathrm{d}t} = \frac{-(\mu / r^2)\,\hat{\mathbf{r}}}{h / r^2} = -\frac{\mu}{h}\,\hat{\mathbf{r}}(\nu)
```

$$
\frac{\mathrm{d}\mathbf{v}}{\mathrm{d}\nu} = \frac{\mathrm{d}\mathbf{v}/\mathrm{d}t}{\mathrm{d}\nu/\mathrm{d}t} = \frac{-(\mu / r^2)\,\hat{\mathbf{r}}}{h / r^2} = -\frac{\mu}{h}\,\hat{\mathbf{r}}(\nu)
$$

Every factor of $r$ vanishes. That cancellation happens for one force law alone: the $1/r^2$ law. Every extra radian of true anomaly rotates the acceleration direction $\hat{\mathbf{r}}(\nu) = (\cos\nu, \sin\nu)$ by one radian and adds a velocity increment of exact magnitude $v_0 = \mu / h$. Integrating $\mathrm{d}\mathbf{v}/\mathrm{d}\nu = -v_0(\cos\nu, \sin\nu)$ immediately yields the closed-form hodograph.

> [Equation component] Labeled display-math block (KaTeX-rendered). Wraps a `$$...$$` math expression with an optional `id` for cross-references, an explicit `number` like "(3.2)", and a short `caption` shown below in monospace muted text. The math is rendered server-side via `remark-math` + `rehype-katex` (Katex is the rendering engine, not MathJax). Use this for the *important* equations — the ones the reader should remember, the ones the post's argument hinges on. A 2,000-word post should have 3-5 numbered equations, not 30; the rest stay as inline `$...$` math in running prose. Cross-reference via `<a href="#eqn:...">equation (1)</a>`.

```latex
v_x(\nu) = -v_0 \sin\nu, \qquad v_y(\nu) = v_0 (e + \cos\nu), \qquad v_0 = \frac{\mu}{h} = \sqrt{\frac{\mu}{a(1 - e^2)}}
```

$$
v_x(\nu) = -v_0 \sin\nu, \qquad v_y(\nu) = v_0 (e + \cos\nu), \qquad v_0 = \frac{\mu}{h} = \sqrt{\frac{\mu}{a(1 - e^2)}}
$$

Subtract the constant vector $\mathbf{C} = (0, e v_0)$ from $\mathbf{v}(\nu)$ and take the length:

$$
|\mathbf{v}(\nu) - \mathbf{C}| = \sqrt{(-v_0 \sin\nu)^2 + (v_0 \cos\nu)^2} = v_0
$$

It never varies. For our default orbit ($a = 1.00\text{ AU}$, $e = 0.60$), the hodograph radius is $v_0 = 7.8540\text{ AU/yr}$ and the circle centre sits at $(0, 4.7124)\text{ AU/yr}$. At perihelion ($\nu = 0^\circ$), the velocity vector reaches the top of the circle at $v_p = v_0(1 + e) = 12.5664\text{ AU/yr}$. At aphelion ($\nu = 180^\circ$), it touches the bottom of the circle at $v_a = v_0(1 - e) = 3.1416\text{ AU/yr}$. The speed ratio $(1 + e)/(1 - e) = 4.0000$ is simply the ratio of the longest and shortest chords from the origin to that shifted circle.

> [Callout component] Styled info-block component (ported from the feelingdesigner project at ~/projects/feelingdesigner). Renders a rounded card with a tinted background, a 1px left accent bar in the type-specific colour, a quarter-circle SVG in the top-left corner that visually "cuts" the corner, and a floating icon badge that sits half-off the top edge. Seven types are available, each with its own accent colour and icon: info (blue, Info icon, neutral information), warning (yellow, AlertCircle, subtle caution), success (blue, CheckCircle, positive confirmation), error (red, XCircle, something is wrong), thinking (orange, Brain, an insight or mental model), feeling (red, Heart, a subjective observation), and doing (yellow, Hammer, a practical step to take). Used in the post to highlight key insights, contrasts, and gotchas without breaking the prose flow.

Where does the shift vector $\mathbf{C} = (0, e v_0)$ come from physically? It is a $90^\circ$ rotation of the conserved Laplace-Runge-Lenz eccentricity vector $\mathbf{e} = (\mathbf{v} \times \mathbf{h})/\mu - \hat{\mathbf{r}}$, which points straight from the star to perihelion with length $e$. Because $\mathbf{e}$ stays locked in space for a pure $1/r^2$ field, the hodograph circle never drifts or precesses. The moment you add a tiny perturbation such as Jupiter's tug or general relativity, $\mathbf{e}$ slowly rotates, and the velocity circle swings around the origin with it.

## Test both spaces side by side in the Lab

The [Kepler equal-areas Lab](/lab/kepler-equal-areas/) renders the tilted 3D orbit on the left and its parallel velocity hodograph on the right. On entry ($f = 0.14$, $\nu = 122.4^\circ$), the planet sits $r = 0.9438\text{ AU}$ from the star moving at $6.6467\text{ AU/yr}$ ($31.5\text{ km/s}$). Notice that the lime tangent velocity arrow attached to the planet points in the exact same 3D direction as the lime arrow $\mathbf{v}(t)$ stretching from the velocity origin $O_v$ to the violet circle on the right.

> [SpatialLab component] Interactive spatial science workbench. The slug selects a mathematical or physical model with an orbitable 3D scene, parameter sliders, experiment presets, a scrubbable animation timeline, quantitative measurements, a colour legend and explicit model limitations. Play/pause, reset and camera views support careful comparisons. A projected SVG view preserves the same model and controls without WebGL. Each experiment is also available at /lab/<slug>/.

Press Play and watch the pace in both panels. As the planet drops through the amber perihelion wedge, the velocity tip whips rapidly across the top of the violet circle. As it crawls through the narrow cyan aphelion wedge, the velocity tip lingers near the bottom. Click **Latus rectum (90°)** to jump to $f = 0.0712$ where $r = p = 0.6400\text{ AU}$ and $v = 9.1592\text{ AU/yr}$ ($43.4\text{ km/s}$). Orbit the camera or drag **Orbital inclination i** to $60^\circ$ to see both the orbital plane and the hodograph tilt together above the horizontal ecliptic ring.

![The linked plate comparing position space on the left and velocity space on the right at the entry state (e = 0.60, a = 1.00 AU, ν = 122.4°). Both 5%-period wedges equal 0.1257 AU², while the dashed radius from C = (0, 4.7124) to the live velocity tip holds at v₀ = 7.8540 AU/yr.](/blog/every-orbit-draws-a-perfect-circle-in-velocity-space/position-and-velocity-space.svg)

## From Earth to a Halley-like comet

Eccentricity never breaks the circularity of the hodograph. It only slides the origin closer to the rim. Switch to **Earth-like (e = 0.02)** at $a = 1.00\text{ AU}$ and $i = 0^\circ$: the hodograph has radius $v_0 = 6.2844\text{ AU/yr}$ and sits nearly centred at $(0, 0.1257)\text{ AU/yr}$, so perihelion ($30.39\text{ km/s}$) outruns aphelion ($29.20\text{ km/s}$) by just $4.1\%$, and the two $5\%$ wedges span almost matching arcs ($18.7^\circ$ vs $17.3^\circ$).

Switch to **Mercury (e = 0.21)** (modelled at the slider minimum $a = 0.50\text{ AU}$ and $i = 8^\circ$): the orbit shrinks to a $0.3536\text{ yr}$ period, the hodograph swells to $v_0 = 9.0884\text{ AU/yr}$ centred at $(0, 1.9086)\text{ AU/yr}$, and the speed swings by $1.53\times$ between $52.1\text{ km/s}$ and $34.0\text{ km/s}$.

Now jump to **Halley-like comet (e = 0.85)** at $a = 1.50\text{ AU}$ and $i = 18^\circ$. Perihelion plunges to $0.2250\text{ AU}$ while aphelion stretches to $2.7750\text{ AU}$ over a $1.8371\text{ yr}$ orbit. Yet the hodograph is still an exact circle of radius $v_0 = 9.7387\text{ AU/yr}$. Its centre shifts out to $(0, 8.2779)\text{ AU/yr}$, leaving the velocity origin hovering just $1.4608\text{ AU/yr}$ from the bottom edge. The comet plunges past the star at $18.0167\text{ AU/yr}$ ($85.4\text{ km/s}$) and creeps through aphelion at $1.4608\text{ AU/yr}$ ($6.9\text{ km/s}$), a $12.33\times$ swing. Both $5\%$-period wedges still sweep exact area $0.1862\text{ AU}^2$, opening to $210.4^\circ$ around perihelion against a razor-thin $2.8^\circ$ at aphelion.

![The Halley-like comet preset (e = 0.85, a = 1.50 AU, i = 18°): the perihelion wedge wraps 210.4° around the star while the equal-area aphelion wedge narrows to 2.8°, and the velocity origin sits close to the bottom edge of the shifted hodograph circle.](/blog/every-orbit-draws-a-perfect-circle-in-velocity-space/halley-comet-velocity-shift.webp)

What happens if $e$ reaches $1$ or climbs above it? The velocity circle never stops being a circle. At $e = 1$ (a parabolic escape orbit), the origin touches the bottom rim of the circle where $v_a = 0$ at infinity. For $e > 1$ (a hyperbolic flyby), the origin moves outside the circle, and the trajectory traces only the circular arc between the two tangents from the origin: the incoming and outgoing asymptote velocities.

## What the model leaves out

The Lab integrates the ideal two-body Kepler problem for a test mass around a fixed $1\,M_\odot$ star. Real Solar System orbits experience gravitational tugs from neighbouring planets (especially Jupiter) and weak general-relativistic spacetime curvature, both of which slowly precess the Laplace-Runge-Lenz vector so the ellipse never closes cleanly onto itself.

The semi-major axis control runs from $0.50\text{ AU}$ to $2.00\text{ AU}$ and eccentricity stops at $0.85$, keeping both foci and the equal-time wedges readable in one 3D stage. That means the Mercury preset uses $a = 0.50\text{ AU}$ instead of Mercury's true $0.387\text{ AU}$ (preserving Mercury's $e = 0.21$ and $i = 8^\circ$), and the Halley-like preset stops at $e = 0.85, a = 1.50\text{ AU}$ rather than Halley's $e = 0.967, a = 17.8\text{ AU}$. Finally, the line of nodes is aligned with the line of apsides ($\omega = 0^\circ$). Rotating $\omega$ simply turns both the ellipse and the hodograph together inside the tilted orbital plane without changing any area or circle radius.

## Reading further

- [Open the standalone Lab](/lab/kepler-equal-areas/)
- Johannes Kepler, *Astronomia Nova* (1609): the original geometric derivation of the area law and elliptical orbit of Mars from Tycho Brahe's observations.
- William Rowan Hamilton, "The Hodograph, or a New Method of Expressing in Symbolical Language the Newtonian Law of Attraction", *Proceedings of the Royal Irish Academy* 3 (1846), 344-353: the paper that coined the term and proved the velocity curve is a circle.
- David L. Goodstein and Judith R. Goodstein, *Feynman's Lost Lecture: The Motion of Planets Around the Sun* (1996): reconstructs Feynman's elementary geometric proof of elliptical orbits directly from the circular hodograph.
- Herbert Goldstein, Charles Poole, and John Safko, *Classical Mechanics* (3rd ed., 2002): chapter 3 develops the Kepler problem, the Laplace-Runge-Lenz vector, and velocity-space symmetry.
