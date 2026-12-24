---
title: Why a rainbow is always at 42 degrees
date: '2026-12-24T02:00:00.000Z'
description: >-
  Sunlight hits every part of a raindrop and scatters across the sky, yet the
  rainbow hangs on a sharp 42° cone. Snell's law creates a turning point where
  exiting rays pile up into a bright caustic.
labels: 'earth,optics,rainbows,refraction'
release: true
heroImage: /blog/why-a-rainbow-is-always-at-forty-two-degrees/hero.webp
takeaways:
  - >-
    After one internal reflection in a spherical water drop, the viewing angle
    φ₁ = 4r − 2i reaches a sharp maximum where dφ₁/db = 0, crowding a wide swath
    of sunlight into a bright caustic cone.
  - >-
    For red light at 656 nm (n = 1.3314), that primary caustic peaks at 42.31°
    (impact parameter b/R = 0.8617). For violet at 405 nm (n = 1.3435) it peaks
    at 40.58°, making the primary bow 1.74° wide with red outside.
  - >-
    Two internal reflections produce a minimum viewing angle instead: 50.47° for
    red and 53.61° for violet, reversing the colour order and widening the
    secondary bow to 3.13°.
  - >-
    Because primary rays stay at or below 42.31° and secondary rays stay at or
    above 50.47°, no 1- or 2-bounce light escapes into the 8.16° gap between
    them, forming Alexander's dark band.
markdown_url: /blog/why-a-rainbow-is-always-at-forty-two-degrees/
canonical_url: 'https://benebsworth.com/blog/why-a-rainbow-is-always-at-forty-two-degrees/'
---
## Key takeaways

- After one internal reflection in a spherical water drop, the viewing angle φ₁ = 4r − 2i reaches a sharp maximum where dφ₁/db = 0, crowding a wide swath of sunlight into a bright caustic cone.
- For red light at 656 nm (n = 1.3314), that primary caustic peaks at 42.31° (impact parameter b/R = 0.8617). For violet at 405 nm (n = 1.3435) it peaks at 40.58°, making the primary bow 1.74° wide with red outside.
- Two internal reflections produce a minimum viewing angle instead: 50.47° for red and 53.61° for violet, reversing the colour order and widening the secondary bow to 3.13°.
- Because primary rays stay at or below 42.31° and secondary rays stay at or above 50.47°, no 1- or 2-bounce light escapes into the 8.16° gap between them, forming Alexander's dark band.

Stand with the Sun behind your head and look at a rain shower ahead. Find the shadow of your own head on the ground: that direction points straight along the antisolar axis. Every single time a primary rainbow appears, its bright red outer rim sits on a circle $42^\circ$ around that shadow. Not $30^\circ$, not $60^\circ$, and never moving closer as you walk toward it.

Why does a spherical drop of water concentrate light at one stubborn angle instead of washing the sky evenly? The answer does not come from dispersion alone. Even pure single-colour laser light shining through a cloud of water droplets builds a razor-bright ring at $42^\circ$. Dispersion only splits that bright ring into colours.

The real engine is a **caustic**, a turning point in the deflection angle first calculated by René Descartes in 1637. When you trace parallel rays across the face of a raindrop using Snell's law, the exit angle rises, stalls at a flat peak, and turns back. Around that flat peak, rays entering across a broad strip of the drop all leave in nearly the same direction.

We model a spherical drop of pure liquid water at $20^\circ\mathrm{C}$ with radius $R = 1$ and real dispersion across visible wavelengths: red $656\,\mathrm{nm}$ ($n = 1.3314$), green $532\,\mathrm{nm}$ ($n = 1.3350$), and violet $405\,\mathrm{nm}$ ($n = 1.3435$). Each incoming ray is labelled by its dimensionless impact parameter $b / R \in (0, 1)$, the sideways distance from the drop's centre line.

## One bounce through a spherical drop

A parallel ray hitting the drop at height $b$ meets the curved water surface at incidence angle $i$, where $\sin i = b / R$. By Snell's law, it bends toward the inward radius to refraction angle $r$, where $\sin r = (\sin i) / n = b / (nR)$.

Inside a sphere, every chord connects two points on the circle symmetrically, so the ray strikes the back wall at the exact same internal angle $r$. Part of the light reflects specularly (angle of reflection equals $r$), crosses a second equal chord to the front hemisphere, and refracts back out into air at angle $i$ to the outward normal.

Add up the clockwise turns along the way: $(i - r)$ on entry, $(\pi - 2r)$ at the internal reflection, and $(i - r)$ on exit. Subtract that total deflection from $180^\circ$ to measure the viewing angle $\phi_1$ back from the antisolar axis, the angle at which an observer on the ground looks up to catch the exiting beam.

> [Equation component] Labeled display-math block (KaTeX-rendered). Wraps a `$$...$$` math expression with an optional `id` for cross-references, an explicit `number` like "(3.2)", and a short `caption` shown below in monospace muted text. The math is rendered server-side via `remark-math` + `rehype-katex` (Katex is the rendering engine, not MathJax). Use this for the *important* equations — the ones the reader should remember, the ones the post's argument hinges on. A 2,000-word post should have 3-5 numbered equations, not 30; the rest stay as inline `$...$` math in running prose. Cross-reference via `<a href="#eqn:...">equation (1)</a>`.

```latex
\sin i = \frac{b}{R}, \qquad \sin r = \frac{\sin i}{n}, \qquad \phi_1(b) = 4r - 2i
```

$$
\sin i = \frac{b}{R}, \qquad \sin r = \frac{\sin i}{n}, \qquad \phi_1(b) = 4r - 2i
$$

Check the two extremes for red light ($n = 1.3314$). A dead-centre ray ($b / R = 0$) hits squarely ($i = r = 0^\circ$), bounces straight back to the Sun, and exits at $\phi_1 = 0^\circ$. Move outward to $b / R = 0.30$: $i = 17.46^\circ$, $r = 13.02^\circ$, and $\phi_1 = 17.17^\circ$. Push all the way to the grazing edge ($b / R \to 1$): $i \to 90^\circ$, $r \to \arcsin(1/n) = 48.69^\circ$, and $\phi_1 \to 14.76^\circ$. Because $\phi_1$ starts at $0^\circ$, climbs past $40^\circ$, and falls back to $14.76^\circ$ at the rim, it must pass through a maximum in between.

![Default 3D scene: a translucent sky-blue spherical water drop with amber parallel solar rays entering from the left, reflecting once off the back wall, and bunching along the 42.31° cyan caustic cone. The coral active ray at b/R = 0.86 carries a lime wavefront pulse exiting right on the cone.](/blog/why-a-rainbow-is-always-at-forty-two-degrees/primary-caustic-cone.webp)

## Where the rays pile up: Descartes's caustic

Find that peak by setting $d\phi_1 / di = 4\,(dr/di) - 2 = 0$, which requires $dr/di = 1/2$. Differentiate $\sin i = n\sin r$ to get $\cos i = n\cos r\,(dr/di)$, substitute $dr/di = 1/2$, square both sides, and replace $n^2\cos^2 r = n^2 - \sin^2 i = n^2 - 1 + \cos^2 i$. The critical incidence angle falls out in closed form.

> [Equation component] Labeled display-math block (KaTeX-rendered). Wraps a `$$...$$` math expression with an optional `id` for cross-references, an explicit `number` like "(3.2)", and a short `caption` shown below in monospace muted text. The math is rendered server-side via `remark-math` + `rehype-katex` (Katex is the rendering engine, not MathJax). Use this for the *important* equations — the ones the reader should remember, the ones the post's argument hinges on. A 2,000-word post should have 3-5 numbered equations, not 30; the rest stay as inline `$...$` math in running prose. Cross-reference via `<a href="#eqn:...">equation (1)</a>`.

```latex
\cos i_c = \sqrt{\frac{n^2 - 1}{(p + 1)^2 - 1}}, \qquad \frac{b_c}{R} = \sin i_c
```

$$
\cos i_c = \sqrt{\frac{n^2 - 1}{(p + 1)^2 - 1}}, \qquad \frac{b_c}{R} = \sin i_c
$$

For red light at $656\,\mathrm{nm}$ ($n = 1.3314$) and $p = 1$, equation (2) yields $\cos i_c = \sqrt{(1.3314^2 - 1)/3} = 0.5075$, so $i_c = 59.50^\circ$, $b_c / R = 0.8617$, and $r_c = 40.33^\circ$. Plugging into equation (1) gives the exact primary red rainbow angle:

$$
\phi_{1,c}(\text{red}) = 4(40.33^\circ) - 2(59.50^\circ) = 42.31^\circ.
$$

Why does this peak shine so brightly? Near a maximum, the slope $d\phi_1 / db$ vanishes. Even though the Lab's default impact parameter is $b / R = 0.86$ instead of the exact $0.8617$, its exit angle is still $42.31^\circ$ to two decimal places. Every ray hitting the drop between $b / R = 0.82$ and $0.90$ exits inside a sliver less than half a degree wide. Rotate that exiting beam around the antisolar axis through all azimuths of the sphere and you get the $42.31^\circ$ cone of light that every drop sends back toward your eye.

> [Callout component] Styled info-block component (ported from the feelingdesigner project at ~/projects/feelingdesigner). Renders a rounded card with a tinted background, a 1px left accent bar in the type-specific colour, a quarter-circle SVG in the top-left corner that visually "cuts" the corner, and a floating icon badge that sits half-off the top edge. Seven types are available, each with its own accent colour and icon: info (blue, Info icon, neutral information), warning (yellow, AlertCircle, subtle caution), success (blue, CheckCircle, positive confirmation), error (red, XCircle, something is wrong), thinking (orange, Brain, an insight or mental model), feeling (red, Heart, a subjective observation), and doing (yellow, Hammer, a practical step to take). Used in the post to highlight key insights, contrasts, and gotchas without breaking the prose flow.

Each raindrop emits a complete $42^\circ$ cone of red light, yet your eye only sits on one ray of that cone. You see red from the drops positioned $42.31^\circ$ away from your shadow, green from drops slightly lower at $41.79^\circ$, and violet from drops at $40.58^\circ$. No two observers ever see the exact same rainbow: each person stands at the apex of their own cone of drops.

## Sweep the impact parameter in the Lab

The [Rainbow caustic in a raindrop Lab](/lab/snell-rainbow-caustic/) opens on **Primary red caustic (656 nm)** at $b / R = 0.86$, with the lime wavefront pulse just emerging along the cyan caustic cone.

> [SpatialLab component] Interactive spatial science workbench. The slug selects a mathematical or physical model with an orbitable 3D scene, parameter sliders, experiment presets, a scrubbable animation timeline, quantitative measurements, a colour legend and explicit model limitations. Play/pause, reset and camera views support careful comparisons. A projected SVG view preserves the same model and controls without WebGL. Each experiment is also available at /lab/<slug>/.

Drag **Impact parameter b / R** slowly from $0.05$ up to $0.99$ while watching the bottom panel of the plate. The coral ray swings down to $42.31^\circ$ at $b / R = 0.8617$, pauses, and swings back up toward the antisolar axis as you graze the top of the drop. Because no primary ray ever exits past $42.31^\circ$, every ray with $b / R < 0.86$ or $b / R > 0.86$ lands *inside* the cone, which is why the sky inside a primary rainbow always looks brighter than the sky outside it.

![Linked two-panel plate. Top: equatorial cut through the spherical drop showing incoming sunlight, the parallel ray fan, entry normal, active ray at b/R = 0.86, and moving pulse. Bottom: Descartes viewing angle φ(b/R) for red 656 nm and violet 405 nm, peaking flatly at 42.31° (b/R = 0.8617) and 40.58° (b/R = 0.8554).](/blog/why-a-rainbow-is-always-at-forty-two-degrees/descartes-deflection-curve.svg)

## Dispersion, the second bounce, and Alexander's dark band

Water bends shorter wavelengths more strongly than longer ones. At green $532\,\mathrm{nm}$ ($n = 1.3350$) the caustic drops to $41.79^\circ$. At violet $405\,\mathrm{nm}$ ($n = 1.3435$) it drops to $40.58^\circ$ (at $b_c / R = 0.8554$). That puts red on the outer edge of the primary bow and violet on the inner edge across an angular spread of $1.74^\circ$.

Now let the ray reflect **twice** inside the drop ($p = 2$). The extra reflection adds another $(\pi - 2r)$ turn, sending the ray out from the upper side of the drop back toward the Sun. Measuring its viewing angle from the antisolar axis gives the secondary rainbow law.

> [Equation component] Labeled display-math block (KaTeX-rendered). Wraps a `$$...$$` math expression with an optional `id` for cross-references, an explicit `number` like "(3.2)", and a short `caption` shown below in monospace muted text. The math is rendered server-side via `remark-math` + `rehype-katex` (Katex is the rendering engine, not MathJax). Use this for the *important* equations — the ones the reader should remember, the ones the post's argument hinges on. A 2,000-word post should have 3-5 numbered equations, not 30; the rest stay as inline `$...$` math in running prose. Cross-reference via `<a href="#eqn:...">equation (1)</a>`.

```latex
\phi_2(b) = 180^\circ - (6r - 2i), \qquad \cos i_{c,2} = \sqrt{\frac{n^2 - 1}{8}}
```

$$
\phi_2(b) = 180^\circ - (6r - 2i), \qquad \cos i_{c,2} = \sqrt{\frac{n^2 - 1}{8}}
$$

Plug $n = 1.3314$ (red $656\,\mathrm{nm}$) into equation (3): $b_{c,2} / R = 0.9505$ ($i_c = 71.89^\circ$, $r_c = 45.55^\circ$), giving a **minimum** viewing angle of $\phi_{2,c}(\text{red}) = 50.47^\circ$. For violet $405\,\mathrm{nm}$ ($n = 1.3435$), the minimum sits higher at $\phi_{2,c}(\text{violet}) = 53.61^\circ$.

Two famous features of double rainbows follow immediately.

First, the colours reverse and the band widens. Because the refractive index pushes the minimum upward instead of the maximum downward, violet sits on the *outside* ($53.61^\circ$) and red on the *inside* ($50.47^\circ$). The angular spread is $3.13^\circ$ (nearly double the primary bow's $1.74^\circ$), spreading the fainter two-bounce light over almost twice the sky area.

Second, Alexander's dark band opens between the two bows. Primary rays only exit at $\phi \le 42.31^\circ$, and secondary rays only exit at $\phi \ge 50.47^\circ$. Between $42.31^\circ$ and $50.47^\circ$, neither one-bounce nor two-bounce light can escape the drop. That $8.16^\circ$-wide belt of darker sky was first recorded by Alexander of Aphrodisias around 200 CE.

![Secondary rainbow preset at b/R = 0.95 with two internal reflections: the coral ray bounces twice inside the drop before exiting along the wider 50.47° cyan caustic cone, leaving an 8.16° dark band outside the primary 42.31° cone.](/blog/why-a-rainbow-is-always-at-forty-two-degrees/secondary-two-bounce-cone.webp)

## What the model leaves out

Geometric ray optics explains the exact angles of the primary and secondary bows and Alexander's dark band, yet real rainbows carry finer physics. Each reflection and refraction splits energy according to Fresnel's equations, which also strongly polarise rainbow light tangentially along the arc (a polarising filter rotated across a rainbow can nearly erase it). Because light enters near Brewster's angle inside the drop, the second reflection loses roughly $90\%$ of the remaining intensity, making the secondary bow much dimmer than the primary.

Wave optics matters too. Because two slightly different impact parameters on either side of $b_c / R$ exit at the exact same angle $\phi < \phi_c$ with slightly different optical path lengths, they interfere constructively and destructively. In fine, uniform drizzle droplets, that interference produces faint pastel **supernumerary bows** tucked just inside the violet rim, explained by George Biddell Airy in 1838. Finally, the Sun is not a point source: its $0.53^\circ$ angular diameter blurs the sharp caustic edge, and large falling raindrops flatten slightly under aerodynamic drag, subtly shifting the tops of real bows.

## Reading further

- [Open the standalone Lab](/lab/snell-rainbow-caustic/)
- René Descartes, *Discours de la méthode*, appendix *Les Météores*, Discourse VIII (1637): the first numerical ray-trace of ten thousand incoming rays predicting both the $42^\circ$ primary and $51^\circ$ secondary bows.
- Isaac Newton, *Opticks* (1704), Book I, Part II, Proposition IX: adding wavelength dispersion to Descartes's geometry to explain the colours and angular width of both bows.
- George Biddell Airy, "On the intensity of light in the neighbourhood of a caustic", *Transactions of the Cambridge Philosophical Society* 6 (1838): the wave-diffraction theory of supernumerary bows.
- Raymond L. Lee Jr. and Alistair B. Fraser, *The Rainbow Bridge: Rainbows in Art, Myth, and Science* (2001): modern atmospheric optics, polarisation, and drop-shape measurements.
