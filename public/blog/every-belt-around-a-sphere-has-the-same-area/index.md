---
title: Every belt around a sphere has the same area
date: '2026-12-24T03:00:00.000Z'
description: >-
  Slice a sphere and its snug cylinder with two horizontal planes and the two
  rings always have the exact same area. Near the pole the circle shrinks by cos
  φ while the tilted skin stretches by sec φ, and the two factors cancel to 1.
labels: 'mathematics,geometry,sphere,cartography'
release: true
heroImage: /blog/every-belt-around-a-sphere-has-the-same-area/hero.webp
takeaways:
  - >-
    On a unit sphere (R = 1), every horizontal belt of vertical height Δz = 0.35
    has area 2.1991 (17.50% of 4π = 12.5664), whether it straddles the equator
    (−10° to 10.2°) or climbs to high latitude (40° to 83.1°).
  - >-
    Moving poleward shrinks a parallel circle's radius by cos φ while tilting
    the sphere's skin so its meridional arc stretches by sec φ = 1/cos φ, and
    their product holds identically at 1.0000.
  - >-
    Between 65° and 77.5° (Δz = 0.07), the belt's mean radius drops to 0.3208 R
    while its meridional arc stretches by 3.1174, yet both sphere and cylinder
    share area 0.4398.
  - >-
    Summing horizontal belts from south pole to north pole gives the full sphere
    area 4πR² (matching the cylinder's lateral area 1:1) and volume (4/3)πR³
    (exactly 2/3 of the cylinder's 2πR³).
markdown_url: /blog/every-belt-around-a-sphere-has-the-same-area/
canonical_url: 'https://benebsworth.com/blog/every-belt-around-a-sphere-has-the-same-area/'
---
## Key takeaways

- On a unit sphere (R = 1), every horizontal belt of vertical height Δz = 0.35 has area 2.1991 (17.50% of 4π = 12.5664), whether it straddles the equator (−10° to 10.2°) or climbs to high latitude (40° to 83.1°).
- Moving poleward shrinks a parallel circle's radius by cos φ while tilting the sphere's skin so its meridional arc stretches by sec φ = 1/cos φ, and their product holds identically at 1.0000.
- Between 65° and 77.5° (Δz = 0.07), the belt's mean radius drops to 0.3208 R while its meridional arc stretches by 3.1174, yet both sphere and cylinder share area 0.4398.
- Summing horizontal belts from south pole to north pole gives the full sphere area 4πR² (matching the cylinder's lateral area 1:1) and volume (4/3)πR³ (exactly 2/3 of the cylinder's 2πR³).

Hold an orange upright and slice straight through it with two parallel horizontal knives spaced $1\text{ cm}$ apart. Do it once across the fattest part of the equator, and do it again near the top where the peel tapers almost to a point. Ask almost anyone which strip of peel has more area and they point to the equatorial ring: it wraps all the way around a wider circle, so surely it carries more skin.

It does not. Both strips have the exact same surface area. Better still, wrap a tight paper cylinder around the orange so it touches the equator and matches the orange's height from south pole to north pole. Cut the paper cylinder with the same two horizontal knives. The peel on the orange and the paper band on the cylinder have the exact same area, to every decimal place, no matter where along the vertical axis you place the cuts.

Archimedes proved this around 225 BCE in *On the Sphere and Cylinder*. He prized the companion ratios between a sphere and its circumscribing cylinder so highly that he asked for a sphere inside a cylinder, a "hat-box", to be carved on his tombstone in Syracuse. More than a century later, Cicero wrote of hunting through brambles outside the city gates until he spotted that exact diagram on a weathered column.

We'll assume high-school trigonometry and the idea of integrating narrow horizontal strips. Take a sphere of radius $R$ centred at the origin, $x^2 + y^2 + z^2 = R^2$, inside the vertical cylinder $x^2 + y^2 = R^2$ spanning $-R \le z \le R$. Latitude $\phi$ runs from $-90^\circ$ at the south pole to $+90^\circ$ at the north pole, so a point at latitude $\phi$ sits at height $z = R\sin\phi$ and distance $r = R\cos\phi$ from the vertical axis. Unless stated otherwise, our worked numbers use the unit sphere $R = 1$.

## Why a narrower circle does not mean less skin

Stand on the equator ($\phi = 0^\circ$). The sphere's skin is vertical there, pressed flush against the paper cylinder. A tiny vertical step $\mathrm{d}z$ climbs straight up the meridian by $\mathrm{d}s = \mathrm{d}z$, and the circle around the globe has full radius $R$. On both the sphere and the cylinder, a narrow equatorial ribbon of height $\mathrm{d}z$ has area $2\pi R\,\mathrm{d}z$.

Now move up to latitude $\phi$. Two competing changes happen at once.

First, the parallel circle pulls inward toward the spin axis. Its radius shrinks from $R$ to $r(\phi) = R\cos\phi$, so its circumference shrinks by the factor $\cos\phi$:

$$
C(\phi) = 2\pi R\cos\phi
$$

Second, the sphere's skin leans over toward the pole. Its normal points radially outward at angle $\phi$ above the horizontal, which means the tangent line along the meridian tilts away from the vertical cylinder wall by that same angle $\phi$. To gain a vertical rise $\mathrm{d}z$, a bug walking along the meridian has to cover a longer slanted arc $\mathrm{d}s$. Since $z = R\sin\phi$, differentiating gives $\mathrm{d}z = R\cos\phi\,\mathrm{d}\phi$, while arc length along a circle of radius $R$ is $\mathrm{d}s = R\,\mathrm{d}\phi$. Dividing the two gives the slant stretch factor:

> [Equation component] Labeled display-math block (KaTeX-rendered). Wraps a `$$...$$` math expression with an optional `id` for cross-references, an explicit `number` like "(3.2)", and a short `caption` shown below in monospace muted text. The math is rendered server-side via `remark-math` + `rehype-katex` (Katex is the rendering engine, not MathJax). Use this for the *important* equations — the ones the reader should remember, the ones the post's argument hinges on. A 2,000-word post should have 3-5 numbered equations, not 30; the rest stay as inline `$...$` math in running prose. Cross-reference via `<a href="#eqn:...">equation (1)</a>`.

```latex
\mathrm{d}A_{\text{sphere}} = (2\pi R\cos\phi)\,\mathrm{d}s = (2\pi R\cos\phi)\left(\frac{\mathrm{d}z}{\cos\phi}\right) = 2\pi R\,\mathrm{d}z = \mathrm{d}A_{\text{cyl}}
```

$$
\mathrm{d}A_{\text{sphere}} = (2\pi R\cos\phi)\,\mathrm{d}s = (2\pi R\cos\phi)\left(\frac{\mathrm{d}z}{\cos\phi}\right) = 2\pi R\,\mathrm{d}z = \mathrm{d}A_{\text{cyl}}
$$

The $\cos\phi$ in the shrinking circumference and the $1/\cos\phi$ in the stretching slant cancel out completely. Every thin slice of thickness $\mathrm{d}z$ contributes $2\pi R\,\mathrm{d}z$ of surface area, whether it sits at the equator or brushes the north pole.

![The opening scene in perspective: a blue unit sphere inside its white wireframe hat-box cylinder. An amber spherical belt between 20° and 43.8° latitude projects horizontally outward along lime rays onto a cyan cylindrical belt of the exact same height Δz = 0.35 and area 2.1991, with a rose meridional slice showing the slanted arc Δs opposite the vertical height Δz.](/blog/every-belt-around-a-sphere-has-the-same-area/belt-radial-projection.webp)

## Integrating a finite belt, not just a razor-thin strip

Because $\mathrm{d}A_{\text{sphere}} = 2\pi R\,\mathrm{d}z$ has no $\phi$ left inside it, integrating from any lower plane $z_1 = R\sin\phi_1$ to any upper plane $z_2 = R\sin\phi_2$ takes one line.

> [Equation component] Labeled display-math block (KaTeX-rendered). Wraps a `$$...$$` math expression with an optional `id` for cross-references, an explicit `number` like "(3.2)", and a short `caption` shown below in monospace muted text. The math is rendered server-side via `remark-math` + `rehype-katex` (Katex is the rendering engine, not MathJax). Use this for the *important* equations — the ones the reader should remember, the ones the post's argument hinges on. A 2,000-word post should have 3-5 numbered equations, not 30; the rest stay as inline `$...$` math in running prose. Cross-reference via `<a href="#eqn:...">equation (1)</a>`.

```latex
A_{\text{sphere}} = \int_{z_1}^{z_2} 2\pi R\,\mathrm{d}z = 2\pi R(z_2 - z_1) = 2\pi R\,\Delta z = A_{\text{cyl}}
```

$$
A_{\text{sphere}} = \int_{z_1}^{z_2} 2\pi R\,\mathrm{d}z = 2\pi R(z_2 - z_1) = 2\pi R\,\Delta z = A_{\text{cyl}}
$$

Notice a stronger finite-belt fact hiding inside equation (2). A belt running from $\phi_1$ to $\phi_2$ has meridional arc length $\Delta s = R(\phi_2 - \phi_1)$ and vertical height $\Delta z = z_2 - z_1$. Its finite slant stretch is $\Delta s / \Delta z$. Meanwhile, its arc-length-weighted mean radius is

$$
\bar{r} = \frac{1}{\Delta s}\int_{\phi_1}^{\phi_2} R\cos\phi\,(R\,\mathrm{d}\phi) = R\,\frac{\sin\phi_2 - \sin\phi_1}{\phi_2 - \phi_1} = R\,\frac{\Delta z}{\Delta s}
$$

So even for a wide finite belt, and even for a whole hemisphere, the mean radius ratio $\bar{r}/R$ and the finite slant ratio $\Delta s/\Delta z$ are exact reciprocals whose product is $1.0000$.

Check three belts of identical height $\Delta z = 0.3500$ on the unit sphere:

- **Equatorial belt** ($\phi_1 = -10^\circ$ to $10.2^\circ$): arc length $\Delta s = 0.3518$, mean radius factor $\bar{r}/R = 0.9948$, slant stretch $\Delta s/\Delta z = 1.0052$, area $2.1991$ ($17.50\%$ of the sphere).
- **Mid-latitude belt** ($\phi_1 = 20^\circ$ to $43.8^\circ$): arc length $\Delta s = 0.4152$, mean radius factor $\bar{r}/R = 0.8429$, slant stretch $\Delta s/\Delta z = 1.1863$, area $2.1991$ ($17.50\%$ of the sphere).
- **High-latitude belt** ($\phi_1 = 40^\circ$ to $83.1^\circ$): arc length $\Delta s = 0.7525$, mean radius factor $\bar{r}/R = 0.4651$, slant stretch $\Delta s/\Delta z = 2.1500$, area $2.1991$ ($17.50\%$ of the sphere).

The third belt covers $43.1^\circ$ of latitude, more than twice the angular span of the equatorial belt, and wraps around circles less than half as wide, yet its area is still $2.1991$ down to the last digit.

> [Callout component] Styled info-block component (ported from the feelingdesigner project at ~/projects/feelingdesigner). Renders a rounded card with a tinted background, a 1px left accent bar in the type-specific colour, a quarter-circle SVG in the top-left corner that visually "cuts" the corner, and a floating icon badge that sits half-off the top edge. Seven types are available, each with its own accent colour and icon: info (blue, Info icon, neutral information), warning (yellow, AlertCircle, subtle caution), success (blue, CheckCircle, positive confirmation), error (red, XCircle, something is wrong), thinking (orange, Brain, an insight or mental model), feeling (red, Heart, a subjective observation), and doing (yellow, Hammer, a practical step to take). Used in the post to highlight key insights, contrasts, and gotchas without breaking the prose flow.

You can apply equation (2) to Earth in your head. Because the sphere's height from south pole to north pole is $2R$, the fraction of the globe between latitudes $\phi_1$ and $\phi_2$ is simply $\frac{1}{2}(\sin\phi_2 - \sin\phi_1)$. Between $30^\circ\text{ S}$ and $30^\circ\text{ N}$, $\sin 30^\circ = 0.5$, so half of Earth's surface sits inside that $60^\circ$ equatorial belt and the other half fills the remaining $120^\circ$ toward the poles. The tropics ($23.44^\circ\text{ S}$ to $23.44^\circ\text{ N}$) hold $\sin 23.44^\circ = 39.78\%$ of the planet, whereas the Arctic circle above $66.56^\circ\text{ N}$ holds only $\frac{1}{2}(1 - \sin 66.56^\circ) = 4.13\%$.

## Project the belt onto the hat-box in the Lab

The [Archimedes' hat-box Lab](/lab/archimedes-hat-box/) opens on **Mid-latitude belt** ($\phi_1 = 20^\circ$, $\Delta z = 0.35$, $R = 1$), paused at $55\%$ projection so you can see the amber spherical belt, the cyan cylindrical belt, the rose meridional cross-section, and the lime wireframe mid-flight between them. The readouts confirm $A = 2.1991$ ($17.50\%$ of $4\pi = 12.5664$), $\bar{r}/R = 0.8429$, and $\Delta s/\Delta z = 1.1863$.

> [SpatialLab component] Interactive spatial science workbench. The slug selects a mathematical or physical model with an orbitable 3D scene, parameter sliders, experiment presets, a scrubbable animation timeline, quantitative measurements, a colour legend and explicit model limitations. Play/pause, reset and camera views support careful comparisons. A projected SVG view preserves the same model and controls without WebGL. Each experiment is also available at /lab/<slug>/.

Press Play to sweep the lime wireframe straight outward along horizontal rays from the sphere (`0%`) onto the cylinder (`100%`). Then drag **Lower latitude φ₁** up and down while watching the first readout: as long as the upper rim stays below the north pole, the area holds rock-steady at $2.1991$ while $\bar{r}/R$ and $\Delta s/\Delta z$ trade places like a see-saw. Switch to **Polar cap (hemisphere)** ($\phi_1 = 0^\circ$, $\Delta z = 1.00$) to see the entire northern hemisphere collapse into half the cylinder wall: $\Delta s = \pi/2 = 1.5708$, $\bar{r}/R = 2/\pi = 0.6366$, and $A = 2\pi = 6.2832$.

## Reading the cancellation plate

The linked plate splits the geometry into two views. On top is the meridional cross-section: the circle of radius $R$ sitting inside the square hat-box of side $2R$, with the curved copper arc $\Delta s$ projecting horizontally across to the teal vertical segment $\Delta z$. Below it is the exact cancellation graph across latitude $|\phi|$ from $0^\circ$ to $80^\circ$: $\cos\phi$ drops toward zero, $\sec\phi$ climbs steeply toward infinity, and their product sits dead flat on the olive line $y = 1$.

![The linked plate. Top panel: meridional cross-section of the unit sphere inside its hat-box cylinder for the default 20° to 43.8° belt, showing arc Δs = 0.4152 projecting horizontally to Δz = 0.3500 with area 2.1991. Bottom panel: cos φ falling and sec φ rising across latitude 0° to 80°, with their flat olive product line pinned at 1.0000.](/blog/every-belt-around-a-sphere-has-the-same-area/meridional-cancellation-plate.svg)

## Near the pole, a narrow collar stretches three-fold

Push the belt near the pole and the trade-off turns extreme. The Lab's **Near the pole (slant ×3)** preset sets $\phi_1 = 65^\circ$ and $\Delta z = 0.07$, spanning $65.0^\circ$ to $77.5^\circ$. The belt looks like a narrow collar perched high on the sphere: its mean radius is just $0.3208 R$, less than a third of the cylinder's radius. On the cylinder, that same $0.07$ height looks like a paper-thin ribbon wrapping a wide drum. Yet the sphere's collar tilts so steeply toward the pole that its meridional arc is $\Delta s = 0.2182$, stretched by $3.1174$ over $\Delta z = 0.0700$. Both belts hold area $0.4398$, or $3.50\%$ of the full sphere.

![The polar slant preset in perspective: a compact amber collar high on the sphere between 65° and 77.5° latitude projects outward along long lime rays onto a thin cyan ribbon of height Δz = 0.07 on the hat-box cylinder. Although the collar's radius is 0.3208 R, its meridional slant factor is 3.1174 and both belts have area 0.4398.](/blog/every-belt-around-a-sphere-has-the-same-area/polar-slant-belt.webp)

## From one belt to the tombstone ratios and world maps

Let the lower cut drop to the south pole ($z_1 = -R$) and the upper cut rise to the north pole ($z_2 = +R$), so $\Delta z = 2R$. Equation (2) immediately gives the total surface area of a sphere, $A_{\text{sphere}} = 2\pi R(2R) = 4\pi R^2$, matching the cylinder's lateral area $1:1$.

Add the two flat circular caps (each of area $\pi R^2$) to close the hat-box, and the cylinder's total surface area becomes $4\pi R^2 + 2\pi R^2 = 6\pi R^2$. Now divide the sphere into tiny pyramids meeting at its centre, each with base $\mathrm{d}A$ and altitude $R$: their volumes sum to $\frac{1}{3} R A_{\text{sphere}} = \frac{4}{3}\pi R^3$, whereas the cylinder's volume is $\pi R^2 (2R) = 2\pi R^3$. Both total area and volume share the same famous ratio.

> [Equation component] Labeled display-math block (KaTeX-rendered). Wraps a `$$...$$` math expression with an optional `id` for cross-references, an explicit `number` like "(3.2)", and a short `caption` shown below in monospace muted text. The math is rendered server-side via `remark-math` + `rehype-katex` (Katex is the rendering engine, not MathJax). Use this for the *important* equations — the ones the reader should remember, the ones the post's argument hinges on. A 2,000-word post should have 3-5 numbered equations, not 30; the rest stay as inline `$...$` math in running prose. Cross-reference via `<a href="#eqn:...">equation (1)</a>`.

```latex
A_{\text{sphere}} = 4\pi R^2 = \frac{2}{3}\,A_{\text{cyl,total}}, \qquad V_{\text{sphere}} = \frac{4}{3}\pi R^3 = \frac{2}{3}\,V_{\text{cyl}}
```

$$
A_{\text{sphere}} = 4\pi R^2 = \frac{2}{3}\,A_{\text{cyl,total}}, \qquad V_{\text{sphere}} = \frac{4}{3}\pi R^3 = \frac{2}{3}\,V_{\text{cyl}}
$$

For the unit sphere, $A_{\text{sphere}} = 12.5664$, $A_{\text{cyl,total}} = 18.8496$, $V_{\text{sphere}} = 4.1888$, and $V_{\text{cyl}} = 6.2832$.

In 1772, Johann Heinrich Lambert realised that Archimedes' horizontal projection does more than match belt areas: because radial rays preserve longitude $\lambda$ as well as height $z = R\sin\phi$, every small patch between longitudes $\lambda_1, \lambda_2$ and heights $z_1, z_2$ keeps its exact area when projected horizontally onto the cylinder and unrolled flat. That map, the **Lambert cylindrical equal-area projection** $(x, y) = (R\lambda, R\sin\phi)$, shows Greenland and Africa at their true relative sizes, unlike the familiar Mercator map that inflates polar regions.

> [Callout component] Styled info-block component (ported from the feelingdesigner project at ~/projects/feelingdesigner). Renders a rounded card with a tinted background, a 1px left accent bar in the type-specific colour, a quarter-circle SVG in the top-left corner that visually "cuts" the corner, and a floating icon badge that sits half-off the top edge. Seven types are available, each with its own accent colour and icon: info (blue, Info icon, neutral information), warning (yellow, AlertCircle, subtle caution), success (blue, CheckCircle, positive confirmation), error (red, XCircle, something is wrong), thinking (orange, Brain, an insight or mental model), feeling (red, Heart, a subjective observation), and doing (yellow, Hammer, a practical step to take). Used in the post to highlight key insights, contrasts, and gotchas without breaking the prose flow.

The same hat-box argument gives the simplest way to pick a uniformly random point on a sphere in computer graphics or Monte Carlo physics. Pick longitude $\lambda$ uniformly in $[0, 2\pi)$ and height $z$ uniformly in $[-1, 1]$, then set $\phi = \arcsin(z)$. Picking latitude $\phi$ uniformly instead would bunch points densely around both poles because the circles shrink there.

## What the model leaves out

The theorem requires a true sphere of constant radius $R$ inside a coaxial right circular cylinder. Real rotating planets bulge at the equator: Earth's polar radius ($6356.8\text{ km}$) is about $0.335\%$ shorter than its equatorial radius ($6378.1\text{ km}$), so equal-height belts on the WGS-84 ellipsoid differ slightly in area from equator to pole.

Horizontal projection preserves area, not shape or angles. Near the poles, a square on the sphere stretches east–west by $\sec\phi$ and squashes north–south by $\cos\phi$ when projected onto the cylinder, turning a polar cap into a wildly stretched top strip. Gauss's *Theorema Egregium* proves no flat map of a sphere can preserve both areas and angles at once, so the moving lime wireframe in the Lab illustrates a coordinate map rather than a distortion-free physical bend.

Finally, when $z_1 + \Delta z$ reaches the north pole $z = R$, the Lab clamps the upper plane at $R$ and reports the resulting polar cap ($A = 2\pi R(R - z_1)$). Dragging $\phi_1$ to its maximum $70^\circ$ with $\Delta z = 0.35$ produces that clamped cap: height $0.0603$, arc length $0.3491$, slant factor $5.7881$, and area $0.3789$.

## Reading further

- [Open the standalone Lab](/lab/archimedes-hat-box/)
- Archimedes, *On the Sphere and Cylinder*, Book I, Propositions 33–34 (c. 225 BCE), in T. L. Heath, *The Works of Archimedes* (Cambridge University Press, 1897): the original exhaustion proof of the hat-box area and volume ratios.
- Marcus Tullius Cicero, *Tusculan Disputations*, Book V, Chapter 23 (45 BCE): Cicero's account of locating Archimedes' neglected tomb in Syracuse by its carved sphere-and-cylinder emblem.
- Johann Heinrich Lambert, *Beiträge zum Gebrauche der Mathematik und deren Anwendung*, Part III (1772): introduces the cylindrical equal-area map built directly from horizontal radial projection.
- John P. Snyder, *Map Projections: A Working Manual*, U.S. Geological Survey Professional Paper 1395 (1987): compares cylindrical equal-area projections and documents the ellipsoidal corrections for Earth.
