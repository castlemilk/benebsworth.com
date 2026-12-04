---
title: An inverter lives on the corners of a cube
date: '2026-12-02T00:00:00.000Z'
description: >-
  A three-phase inverter can deliver 15.5% more undistorted voltage than a sine
  touching the rails suggests, because its three duty cycles live in a cube and
  the motor only sees the cube's shadow.
labels: 'electrical engineering,power-electronics,pulse-width-modulation,motor-drives'
draft: false
release: true
heroImage: /blog/an-inverter-lives-on-the-corners-of-a-cube/hero.webp
takeaways:
  - >-
    The three leg duties of a two-level inverter are a point in a unit cube
    whose eight corners are the eight switch states, and a three-wire load sees
    only the part of that point perpendicular to the (1, 1, 1) diagonal.
  - >-
    Sine PWM stays in the cube's mid-plane and runs out of room at M = 1.
    Sliding each point along the diagonal reaches M = 2/√3 = 1.1547, which is
    15.47% more voltage and exactly V_dc of line-to-line peak.
  - >-
    At M = 1.1 and θ = 0 the sine duties are 1.05, 0.225, 0.225, outside the
    cube. The min-max duties are 0.9125, 0.0875, 0.0875, with the same 0.825
    V_dc between legs.
  - >-
    Space-vector dwell times are the gaps between the sorted duties: T₁ = d_max
    − d_mid and T₂ = d_mid − d_min, so space-vector and carrier PWM with a
    min-max offset are the same modulator.
markdown_url: /blog/an-inverter-lives-on-the-corners-of-a-cube/
canonical_url: 'https://benebsworth.com/blog/an-inverter-lives-on-the-corners-of-a-cube/'
---
## Key takeaways

- The three leg duties of a two-level inverter are a point in a unit cube whose eight corners are the eight switch states, and a three-wire load sees only the part of that point perpendicular to the (1, 1, 1) diagonal.
- Sine PWM stays in the cube's mid-plane and runs out of room at M = 1. Sliding each point along the diagonal reaches M = 2/√3 = 1.1547, which is 15.47% more voltage and exactly V_dc of line-to-line peak.
- At M = 1.1 and θ = 0 the sine duties are 1.05, 0.225, 0.225, outside the cube. The min-max duties are 0.9125, 0.0875, 0.0875, with the same 0.825 V_dc between legs.
- Space-vector dwell times are the gaps between the sorted duties: T₁ = d_max − d_mid and T₂ = d_mid − d_min, so space-vector and carrier PWM with a min-max offset are the same modulator.

A three-phase inverter leg can sit at the top of the DC bus or the bottom, and nowhere else. Average its position over a switching period and you get a duty between 0 and 1. So the largest sine wave a leg can follow swings from rail to rail, with an amplitude of $V_{dc}/2$. Three such sines, 120° apart, should be the most a bus of $V_{dc}$ can give a motor without distortion.

That prediction is wrong by 15.5%. Almost every modern drive asks its legs for waveforms that are not sines at all, and the motor receives sinusoidal voltages $2/\sqrt{3} = 1.1547$ times larger than the rail-to-rail argument allows. From a 400 V supply through a diode rectifier, that is the difference between 331 V and 382 V at the motor terminals.

The usual explanation is "add a third harmonic", which is true and leaves me unsatisfied, because it does not say where the number comes from. The number comes from the shape of a cube.

Assume familiarity with three-phase phasors, the Clarke transform and the idea of pulse-width modulation (PWM) as a duty averaged over one switching period. Throughout, the bus voltage $V_{dc}$ is fixed and stiff, the switches are ideal, and the load is a balanced three-wire star with its neutral floating. The observable is the cycle-averaged voltage, in units of $V_{dc}$.

## Eight states, three duties, one cube

Call the duty of each leg $d_a$, $d_b$, $d_c$: the fraction of a switching period its top switch conducts. Measured from the negative rail, the average voltage of leg $x$ is $d_x V_{dc}$. Three numbers between 0 and 1 are a point in a unit cube. The corners are the instants when every leg sits on a rail: eight switch states, from 000 to 111. Each edge joins two states that differ in one leg, so walking along an edge costs one commutation.

The modulation index $M$ is the phase amplitude we ask for, divided by $V_{dc}/2$. With electrical angle $\theta$ and phase offsets $\varphi_x$ of 0°, 120° and 240°, any modulator that produces those phase voltages has duties of the form

> [Equation component] Labeled display-math block (KaTeX-rendered). Wraps a `$$...$$` math expression with an optional `id` for cross-references, an explicit `number` like "(3.2)", and a short `caption` shown below in monospace muted text. The math is rendered server-side via `remark-math` + `rehype-katex` (Katex is the rendering engine, not MathJax). Use this for the *important* equations — the ones the reader should remember, the ones the post's argument hinges on. A 2,000-word post should have 3-5 numbered equations, not 30; the rest stay as inline `$...$` math in running prose. Cross-reference via `<a href="#eqn:...">equation (1)</a>`.

```latex
d_x(\theta) = \tfrac12 + \tfrac{M}{2}\cos(\theta - \varphi_x) + z(\theta), \qquad x \in \{a, b, c\}
```

$$
d_x(\theta) = \tfrac12 + \tfrac{M}{2}\cos(\theta - \varphi_x) + z(\theta), \qquad x \in \{a, b, c\}
$$

Why is $z$ free? A three-wire load has no path for a current common to all three legs. It responds to differences between legs, and $z$ cancels in every difference. In the cube, adding $z$ to all three duties moves the point parallel to the body diagonal from 000 to 111. The Clarke transform, in its amplitude-invariant form, separates the part the load sees from the part it does not:

> [Equation component] Labeled display-math block (KaTeX-rendered). Wraps a `$$...$$` math expression with an optional `id` for cross-references, an explicit `number` like "(3.2)", and a short `caption` shown below in monospace muted text. The math is rendered server-side via `remark-math` + `rehype-katex` (Katex is the rendering engine, not MathJax). Use this for the *important* equations — the ones the reader should remember, the ones the post's argument hinges on. A 2,000-word post should have 3-5 numbered equations, not 30; the rest stay as inline `$...$` math in running prose. Cross-reference via `<a href="#eqn:...">equation (1)</a>`.

```latex
d_\alpha = \tfrac23\left(d_a - \tfrac12 d_b - \tfrac12 d_c\right), \qquad d_\beta = \tfrac{1}{\sqrt3}\left(d_b - d_c\right), \qquad d_0 = \tfrac13\left(d_a + d_b + d_c\right)
```

$$
d_\alpha = \tfrac23\left(d_a - \tfrac12 d_b - \tfrac12 d_c\right), \qquad d_\beta = \tfrac{1}{\sqrt3}\left(d_b - d_c\right), \qquad d_0 = \tfrac13\left(d_a + d_b + d_c\right)
$$

Look down the diagonal and the cube becomes the hexagon of every drives textbook. The six active states land at radius $2/3$, 60° apart, and both 000 and 111 land on the centre. The reference of equation 1 is a circle of radius $M/2$ in this view, whatever $z$ does.

Here is the point the flat picture hides. There are two hexagons. Sine PWM sets $z = 0$, so $d_0 = 1/2$ always, and the point never leaves the plane through the cube's centre perpendicular to the diagonal. That plane cuts the cube in a regular hexagon whose corners are the midpoints of six edges, such as $(1, \tfrac12, 0)$. In Clarke coordinates its inscribed circle has radius $1/2$. A circle of radius $M/2$ fits inside only while $M \le 1$. That is the rail-to-rail argument, and it is correct about this one slice.

The textbook hexagon is the cube's shadow, and the shadow is bigger than the slice. Its inscribed circle has radius $1/\sqrt{3} = 0.577$. The shadow is the slice scaled by $2/\sqrt{3}$ and turned by 30°, with one third more area. Every point of the shadow lies under some point of the cube. The modulator's job is to find the right height.

![The duty cube standing on its 000 corner at M = 1.1 and 30°, with the min-max path weaving above and below the mid-plane hexagon and duties of 0.9763, 0.5000 and 0.0237.](/blog/an-inverter-lives-on-the-corners-of-a-cube/duty-cube.webp)

## Sliding along the diagonal

Take $M = 1.1$ and $\theta = 0$, the peak of phase a. Sine PWM asks for duties of 1.05, 0.225 and 0.225. Leg a would have to conduct for 105% of the period. The point is outside the cube, through the face $d_a = 1$.

Now look at the other two legs. They sit at 0.225, a long way from their bottom rail. Lower all three duties together until the highest is as far below 1 as the lowest is above 0:

> [Equation component] Labeled display-math block (KaTeX-rendered). Wraps a `$$...$$` math expression with an optional `id` for cross-references, an explicit `number` like "(3.2)", and a short `caption` shown below in monospace muted text. The math is rendered server-side via `remark-math` + `rehype-katex` (Katex is the rendering engine, not MathJax). Use this for the *important* equations — the ones the reader should remember, the ones the post's argument hinges on. A 2,000-word post should have 3-5 numbered equations, not 30; the rest stay as inline `$...$` math in running prose. Cross-reference via `<a href="#eqn:...">equation (1)</a>`.

```latex
z(\theta) = -\tfrac{M}{4}\left[\max_x \cos(\theta - \varphi_x) + \min_x \cos(\theta - \varphi_x)\right]
```

$$
z(\theta) = -\tfrac{M}{4}\left[\max_x \cos(\theta - \varphi_x) + \min_x \cos(\theta - \varphi_x)\right]
$$

At our frame the bracket is $1 - \tfrac12$, so $z = -M/8 = -0.1375$. The duties become 0.9125, 0.0875 and 0.0875, inside the cube with 0.0875 of clearance at both ends. The difference between leg a and leg b is 0.825 before and after. The motor cannot tell.

> [Callout component] Styled info-block component (ported from the feelingdesigner project at ~/projects/feelingdesigner). Renders a rounded card with a tinted background, a 1px left accent bar in the type-specific colour, a quarter-circle SVG in the top-left corner that visually "cuts" the corner, and a floating icon badge that sits half-off the top edge. Seven types are available, each with its own accent colour and icon: info (blue, Info icon, neutral information), warning (yellow, AlertCircle, subtle caution), success (blue, CheckCircle, positive confirmation), error (red, XCircle, something is wrong), thinking (orange, Brain, an insight or mental model), feeling (red, Heart, a subjective observation), and doing (yellow, Hammer, a practical step to take). Used in the post to highlight key insights, contrasts, and gotchas without breaking the prose flow.

The slide costs nothing because the cube is wider off-centre. At $\theta = 0$ the reference points straight at state 100, which sits at height $d_0 = 1/3$ on the diagonal, below the mid-plane at $1/2$. The min-max point lowers itself to $d_0 = 0.3625$, toward that corner. Sixty degrees later the reference points at 110, at height $2/3$, and the point climbs. The path bobs up and down three times per cycle, which is why the offset is mostly third harmonic.

How far can this go? The worst case moves from the phase peak to the middle of a sector, $\theta = 30°$, where the largest and smallest cosines are $\pm\sqrt{3}/2$ and the offset is zero. The peak duty over a cycle is

> [Equation component] Labeled display-math block (KaTeX-rendered). Wraps a `$$...$$` math expression with an optional `id` for cross-references, an explicit `number` like "(3.2)", and a short `caption` shown below in monospace muted text. The math is rendered server-side via `remark-math` + `rehype-katex` (Katex is the rendering engine, not MathJax). Use this for the *important* equations — the ones the reader should remember, the ones the post's argument hinges on. A 2,000-word post should have 3-5 numbered equations, not 30; the rest stay as inline `$...$` math in running prose. Cross-reference via `<a href="#eqn:...">equation (1)</a>`.

```latex
d_{\text{peak}} = \tfrac12 + \tfrac{\sqrt3}{4}M \le 1 \quad\Longrightarrow\quad M \le \tfrac{2}{\sqrt3} = 1.1547
```

$$
d_{\text{peak}} = \tfrac12 + \tfrac{\sqrt3}{4}M \le 1 \quad\Longrightarrow\quad M \le \tfrac{2}{\sqrt3} = 1.1547
$$

For $M = 1.1$ that is 0.9763. At the limit, the line-to-line fundamental $\tfrac{\sqrt3}{2} M V_{dc}$ is exactly $V_{dc}$. That had to be so: the largest line-to-line voltage any state offers is the full bus, and the limit is the sine that just reaches it.

> [SpatialLab component] Interactive spatial science workbench. The slug selects a mathematical or physical model with an orbitable 3D scene, parameter sliders, experiment presets, a scrubbable animation timeline, quantitative measurements, a colour legend and explicit model limitations. Play/pause, reset and camera views support careful comparisons. A projected SVG view preserves the same model and controls without WebGL. Each experiment is also available at /lab/<slug>/.

The Lab opens paused on the frame we just worked. Hold the **Phase a peak** stop and read the duties: 0.9125 / 0.0875 / 0.0875, with a peak over the cycle of 0.9763, inside the cube. Now choose **Sine PWM overdriven (M = 1.1)**. The point jumps straight up to the blue mid-plane and turns rose, the duties read 1.0500 / 0.2250 / 0.2250, and six stretches of the path turn rose where they poke through a face. Together they cover 82% of the cycle. Switch to the top view and the two paths are the same circle. Only the side views tell them apart.

A real inverter cannot leave the cube, so an overdriven sine modulator clips. The Lab's last readout shows the cost: 0.922 $V_{dc}$ of line-to-line fundamental where 0.953 was asked, and the missing 3.2% comes back as distortion, with a fifth harmonic at 2.1% of the fundamental.

![Leg duties over one cycle at M = 1.1 with the min-max offset: leg a peaks at 0.9763 with a dip to 0.9125 at 0°, against the dashed sine that would reach 1.05, and the hexagon below shows T1 = 0.825 on state 100.](/blog/an-inverter-lives-on-the-corners-of-a-cube/saddle.svg)

The plate shows the same thing as waveforms. The dashed curve is the sine that leaves the rails. The solid curve for leg a has a dip at its crest, the double-humped shape drives engineers call a saddle.

## Dwell times are the gaps between the duties

So far this is carrier PWM with a clever offset. Space-vector modulation, as van der Broeck, Skudelny and Stanke set it out in 1988, starts somewhere else. It takes the reference vector in the hexagon, picks the two active states either side of it, and holds each for long enough that the average lands on the reference. Inside sector 1, with $\gamma$ the angle past state 100,

> [Equation component] Labeled display-math block (KaTeX-rendered). Wraps a `$$...$$` math expression with an optional `id` for cross-references, an explicit `number` like "(3.2)", and a short `caption` shown below in monospace muted text. The math is rendered server-side via `remark-math` + `rehype-katex` (Katex is the rendering engine, not MathJax). Use this for the *important* equations — the ones the reader should remember, the ones the post's argument hinges on. A 2,000-word post should have 3-5 numbered equations, not 30; the rest stay as inline `$...$` math in running prose. Cross-reference via `<a href="#eqn:...">equation (1)</a>`.

```latex
T_1 = \tfrac{\sqrt3}{2}M\sin(60^\circ - \gamma), \qquad T_2 = \tfrac{\sqrt3}{2}M\sin\gamma, \qquad T_0 = 1 - T_1 - T_2
```

$$
T_1 = \tfrac{\sqrt3}{2}M\sin(60^\circ - \gamma), \qquad T_2 = \tfrac{\sqrt3}{2}M\sin\gamma, \qquad T_0 = 1 - T_1 - T_2
$$

At $M = 1.1$ and $\gamma = 0$ this gives $T_1 = 0.825$, $T_2 = 0$ and $T_0 = 0.175$. At 30° the two active times are equal at 0.476, leaving 0.047.

In the cube, these numbers are coordinates. Sector 1 is the tetrahedron with corners 000, 100, 110 and 111. A point inside it is a weighted average of those four corners, and the weights are the times spent on each. Read them off by sorting the duties:

> [Equation component] Labeled display-math block (KaTeX-rendered). Wraps a `$$...$$` math expression with an optional `id` for cross-references, an explicit `number` like "(3.2)", and a short `caption` shown below in monospace muted text. The math is rendered server-side via `remark-math` + `rehype-katex` (Katex is the rendering engine, not MathJax). Use this for the *important* equations — the ones the reader should remember, the ones the post's argument hinges on. A 2,000-word post should have 3-5 numbered equations, not 30; the rest stay as inline `$...$` math in running prose. Cross-reference via `<a href="#eqn:...">equation (1)</a>`.

```latex
t_{000} = 1 - d_{\max}, \qquad T_1 = d_{\max} - d_{\text{mid}}, \qquad T_2 = d_{\text{mid}} - d_{\min}, \qquad t_{111} = d_{\min}
```

$$
t_{000} = 1 - d_{\max}, \qquad T_1 = d_{\max} - d_{\text{mid}}, \qquad T_2 = d_{\text{mid}} - d_{\min}, \qquad t_{111} = d_{\min}
$$

Check it on our frame: $0.9125 - 0.0875 = 0.825$ for $T_1$, nothing for $T_2$, and $0.0875$ each for 000 and 111. In even sectors the two active states swap roles, because the state with one leg high then closes the sector. Six such tetrahedra, each of volume $1/6$, share the diagonal as a common edge and tile the cube. The six sectors of the hexagon are their shadows.

Equation 6 settles an old argument. The active times $T_1$ and $T_2$ are differences of duties, so no offset can change them. The offset only decides how $T_0$ divides between 000 and 111. Splitting it equally means $1 - d_{\max} = d_{\min}$, which is the min-max rule of equation 3. Space-vector modulation with a symmetric zero split and carrier PWM with a min-max offset are one modulator described twice.

> [Callout component] Styled info-block component (ported from the feelingdesigner project at ~/projects/feelingdesigner). Renders a rounded card with a tinted background, a 1px left accent bar in the type-specific colour, a quarter-circle SVG in the top-left corner that visually "cuts" the corner, and a floating icon badge that sits half-off the top edge. Seven types are available, each with its own accent colour and icon: info (blue, Info icon, neutral information), warning (yellow, AlertCircle, subtle caution), success (blue, CheckCircle, positive confirmation), error (red, XCircle, something is wrong), thinking (orange, Brain, an insight or mental model), feeling (red, Heart, a subjective observation), and doing (yellow, Hammer, a practical step to take). Used in the post to highlight key insights, contrasts, and gotchas without breaking the prose flow.

Give all of $T_0$ to one zero state and a leg stays on a rail without switching. The Lab's **Discontinuous** scheme clamps whichever leg has the largest reference: at our frame the duties read 1.0000 / 0.1750 / 0.1750. Each leg rests for a third of the cycle, which cuts switching loss. Choose **Third harmonic, M = 1.1** for the smooth version: a cosine at $3\theta$ of amplitude $M/6$ gives 0.9583 / 0.1333 / 0.1333 and the same limit of 1.1547. All four schemes share one shadow.

Now the limiting case. Choose **Space vector at its limit (M = 1.155)** and hold **Mid-sector (30°)**. The readouts show $T_1 = T_2 = 0.500$, $T_0 = 0.000$ and duties of 1.0000 / 0.5000 / 0.0000. The point sits on the midpoint of the edge from 100 to 110. There is no zero time left to split, so no offset can help. The circle has touched the side of the shadow hexagon.

![At M = 1.155 and 30° the reference circle touches the outer hexagon: T1 = T2 = 0.500, T0 = 0.000, and the three leg duties are 1.0000, 0.5000 and 0.0000.](/blog/an-inverter-lives-on-the-corners-of-a-cube/limit.svg)

In the other direction, as $M$ falls to zero the path shrinks to the cube's centre and the whole period goes to the zero states, half each.

## What the cube leaves out

How good is 1.1547? Hava, Kerkman and Lipo measure modulators against six-step operation, where each leg switches up and down once per cycle and the phase fundamental is $(2/\pi)V_{dc}$. Sine PWM reaches 78.5% of that and every scheme with a free zero sequence reaches 90.7%. For a drive fed from a 400 V supply through a diode rectifier, the bus is about 540 V. Sine PWM tops out at 331 V line-to-line, 83% of the supply. The min-max scheme reaches 382 V, or 95%.

> [Callout component] Styled info-block component (ported from the feelingdesigner project at ~/projects/feelingdesigner). Renders a rounded card with a tinted background, a 1px left accent bar in the type-specific colour, a quarter-circle SVG in the top-left corner that visually "cuts" the corner, and a floating icon badge that sits half-off the top edge. Seven types are available, each with its own accent colour and icon: info (blue, Info icon, neutral information), warning (yellow, AlertCircle, subtle caution), success (blue, CheckCircle, positive confirmation), error (red, XCircle, something is wrong), thinking (orange, Brain, an insight or mental model), feeling (red, Heart, a subjective observation), and doing (yellow, Hammer, a practical step to take). Used in the post to highlight key insights, contrasts, and gotchas without breaking the prose flow.

Every duty here is an average over one switching period. The cube says nothing about the order of the states inside the period, the current ripple that order produces, or the harmonics near the switching frequency. On those measures the four schemes differ a great deal, and the Lab shows them as equals.

The switches are ideal, so there is no dead time, no device drop and no minimum pulse width. Real drives stop a little short of the rails for those reasons. The bus is stiff. The offset $z$ is invisible to the motor windings, but it is a real voltage between the motor neutral and the bus midpoint. The larger common-mode story is one the averages hide: at every commutation the neutral steps by $V_{dc}/3$, whatever $z$ is, and those edges drive bearing and leakage currents through stray capacitance.

Between the limit circle and the corners of the hexagon lies the overmodulation region, where the fundamental keeps rising toward six-step at the price of low-order harmonics. That needs a rule for distorting the reference, and it is a different problem. So is the three-level inverter, whose states form a lattice of 27 points in a larger cube.

I like the cube because it turns a trick into a picture. The voltage was always there, in the corners the mid-plane never visits. If you want the machine side of the story, [three phases make a rotating field](/blog/three-phases-make-a-rotating-field/) and its [rotating field Lab](/lab/rotating-field/) show what the motor does with the $\alpha$-$\beta$ vector. The saddle's harmonic content is a job for the [Fourier series Lab](/lab/fourier-series/), with [every wave is a circle](/blog/every-wave-is-a-circle/) as the primer. Next I would like to put the switching ripple back and see which path through the corners wastes the least.

## Reading further

- [Open the standalone Lab](/lab/space-vector/)
- [van der Broeck, Skudelny and Stanke, "Analysis and realization of a pulsewidth modulator based on voltage space vectors" (1988)](https://doi.org/10.1109/28.87265): the paper that set out space-vector modulation and its dwell times, in IEEE Transactions on Industry Applications 24(1).
- [Hava, Kerkman and Lipo, "Simple analytical and graphical methods for carrier-based PWM-VSI drives" (1999)](https://doi.org/10.1109/63.737592): the zero-sequence view of every common modulator, continuous and discontinuous.
- [Zhou and Wang, "Relationship between space-vector modulation and three-phase carrier-based PWM" (2002)](https://doi.org/10.1109/41.982262): the equivalence of the two descriptions, worked through in detail.
- [Houldsworth and Grant, "The use of harmonic distortion to increase the output voltage of a three-phase PWM inverter" (1984)](https://doi.org/10.1109/TIA.1984.4504587): the third-harmonic route to the same extra voltage.
- [Holmes and Lipo, *Pulse Width Modulation for Power Converters* (2003)](https://doi.org/10.1109/9780470546284): the standard text, including the harmonic analysis this essay leaves out.
