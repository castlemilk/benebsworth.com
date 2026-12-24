---
title: Why a balanced bridge measures one part in a million
date: '2026-12-24T06:00:00.000Z'
description: >-
  Subtracting two resistor dividers cancels supply drift to 0.0000 V at balance
  and lifts microvolt strain signals off a 5 V pedestal. Push-pull symmetry also
  wipes out quarter-bridge sag.
labels: 'engineering,circuits,instrumentation,sensors'
release: true
heroImage: /blog/why-a-balanced-bridge-measures-one-part-in-a-million/hero.webp
takeaways:
  - >-
    At balance (R₂/R₁ = R₄/R₃), a +20% static shift plus a +20% ripple lifts
    excitation from 10.00 V to 14.40 V while the bridge output stays at 0.0000
    V.
  - >-
    A single active 350 Ω strain gauge (quarter-bridge) follows V_th = V_s δ /
    (4 + 2δ): at δ = +10% and 10 V it reads 0.2381 V instead of the linear
    0.2500 V, a −4.76% sag.
  - >-
    Pairing opposite-sign gauges in a half-bridge (V_s δ / 2) or full-bridge
    (V_s δ) cancels nonlinearity to 0.00% and boosts open-circuit sensitivity
    from 2.50 to 5.00 or 10.00 µV per ppm.
  - >-
    Driving a low-impedance detector (R_g = 2 R₀ = 700 Ω) from a full bridge at
    δ = +10% pulls open-circuit 1.0000 V down by −33.11% to 0.6689 V across R_th
    = 346.50 Ω.
markdown_url: /blog/why-a-balanced-bridge-measures-one-part-in-a-million/
canonical_url: >-
  https://benebsworth.com/blog/why-a-balanced-bridge-measures-one-part-in-a-million/
---
## Key takeaways

- At balance (R₂/R₁ = R₄/R₃), a +20% static shift plus a +20% ripple lifts excitation from 10.00 V to 14.40 V while the bridge output stays at 0.0000 V.
- A single active 350 Ω strain gauge (quarter-bridge) follows V_th = V_s δ / (4 + 2δ): at δ = +10% and 10 V it reads 0.2381 V instead of the linear 0.2500 V, a −4.76% sag.
- Pairing opposite-sign gauges in a half-bridge (V_s δ / 2) or full-bridge (V_s δ) cancels nonlinearity to 0.00% and boosts open-circuit sensitivity from 2.50 to 5.00 or 10.00 µV per ppm.
- Driving a low-impedance detector (R_g = 2 R₀ = 700 Ω) from a full bridge at δ = +10% pulls open-circuit 1.0000 V down by −33.11% to 0.6689 V across R_th = 346.50 Ω.

Glue a foil strain gauge onto a steel bridge girder and load the deck. A heavy lorry might stretch the steel by one microstrain (one micrometre per metre), which changes the gauge's $350\,\Omega$ resistance by roughly two parts in a million, or $0.0007\,\Omega$. Put that gauge in a simple voltage divider powered by $10\text{ V}$ and the output moves from $5.000000\text{ V}$ to $5.000005\text{ V}$. Any $0.01\%$ wobble in the power supply moves the voltage by $500\,\mu\text{V}$, burying your $5\,\mu\text{V}$ strain signal a hundred times deep.

Samuel Hunter Christie solved this problem in 1833, and Charles Wheatstone popularised the circuit ten years later. Place a second matched voltage divider beside the first and measure only the difference between their midpoints. That four-resistor diamond removes the $5\text{ V}$ pedestal before the amplifier ever sees it, rejects power-supply drift at balance, and turns tiny fractional resistance changes into clean millivolt and microvolt readings.

We will take four matched arms with nominal resistance $R_0 = 350\,\Omega$, the standard value for metal-foil strain gauges, excited by a nominal $V_s = 10\text{ V}$ source. The left divider carries top arm $R_1$ and bottom arm $R_2$ meeting at node $A$, while the right divider carries $R_3$ and $R_4$ meeting at node $B$. A detector of input resistance $R_g$ connects across $A$ and $B$.

## Two dividers turn supply drift into a common mode

With the detector disconnected, each side of the bridge is an independent voltage divider, giving $V_A = V_s R_2 / (R_1 + R_2)$ and $V_B = V_s R_4 / (R_3 + R_4)$. Their difference is the Thévenin open-circuit voltage of the bridge, and shorting the supply $V_s$ puts $R_1 \parallel R_2$ in series with $R_3 \parallel R_4$ to give the Thévenin source resistance.

> [Equation component] Labeled display-math block (KaTeX-rendered). Wraps a `$$...$$` math expression with an optional `id` for cross-references, an explicit `number` like "(3.2)", and a short `caption` shown below in monospace muted text. The math is rendered server-side via `remark-math` + `rehype-katex` (Katex is the rendering engine, not MathJax). Use this for the *important* equations — the ones the reader should remember, the ones the post's argument hinges on. A 2,000-word post should have 3-5 numbered equations, not 30; the rest stay as inline `$...$` math in running prose. Cross-reference via `<a href="#eqn:...">equation (1)</a>`.

```latex
V_{\text{th}} = V_s \left(\frac{R_2}{R_1 + R_2} - \frac{R_4}{R_3 + R_4}\right), \qquad R_{\text{th}} = \frac{R_1 R_2}{R_1 + R_2} + \frac{R_3 R_4}{R_3 + R_4}, \qquad V_{\text{out}} = V_{\text{th}}\,\frac{R_g}{R_g + R_{\text{th}}}
```

$$
V_{\text{th}} = V_s \left(\frac{R_2}{R_1 + R_2} - \frac{R_4}{R_3 + R_4}\right), \qquad R_{\text{th}} = \frac{R_1 R_2}{R_1 + R_2} + \frac{R_3 R_4}{R_3 + R_4}, \qquad V_{\text{out}} = V_{\text{th}}\,\frac{R_g}{R_g + R_{\text{th}}}
$$

Set $R_2 / R_1 = R_4 / R_3$ and the parenthesis in equation (1) vanishes identically. That is the balance condition. Notice what drops out when it holds: $V_s$ multiplies zero. Raise the supply by $+20\%$ from $10.00\text{ V}$ to $12.00\text{ V}$ and both nodes climb together from $5.0000\text{ V}$ to $6.0000\text{ V}$, leaving $V_{\text{out}} = 0.0000\text{ V}$. Add a further $+20\%$ surge to $14.40\text{ V}$ and both nodes hit $7.2000\text{ V}$ while $V_{\text{out}}$ still reads $0.0000\text{ V}$. Even the detector resistance $R_g$ drops out at null, because zero voltage drives zero current through any galvanometer.

Now let a single active gauge change by a fractional amount $\delta = \Delta R / R_0$, so $R_2 = R_0(1 + \delta)$ while the other three arms stay at $R_0$. That is a quarter-bridge. Substituting into equation (1) gives the exact open-circuit response.

> [Equation component] Labeled display-math block (KaTeX-rendered). Wraps a `$$...$$` math expression with an optional `id` for cross-references, an explicit `number` like "(3.2)", and a short `caption` shown below in monospace muted text. The math is rendered server-side via `remark-math` + `rehype-katex` (Katex is the rendering engine, not MathJax). Use this for the *important* equations — the ones the reader should remember, the ones the post's argument hinges on. A 2,000-word post should have 3-5 numbered equations, not 30; the rest stay as inline `$...$` math in running prose. Cross-reference via `<a href="#eqn:...">equation (1)</a>`.

```latex
V_{\text{th}} = V_s\,\frac{\delta}{4 + 2\delta}, \qquad V_{\text{lin}} = \frac{V_s\,\delta}{4}, \qquad \frac{V_{\text{th}} - V_{\text{lin}}}{V_{\text{lin}}} = -\frac{\delta}{2 + \delta}
```

$$
V_{\text{th}} = V_s\,\frac{\delta}{4 + 2\delta}, \qquad V_{\text{lin}} = \frac{V_s\,\delta}{4}, \qquad \frac{V_{\text{th}} - V_{\text{lin}}}{V_{\text{lin}}} = -\frac{\delta}{2 + \delta}
$$

At one part in a million ($\delta = 10^{-6}$) with $V_s = 10\text{ V}$, the open-circuit signal is $2.500\,\mu\text{V}$ (and $2.498\,\mu\text{V}$ into $R_g = 350\,\text{k}\Omega$), sitting cleanly on a zero-volt baseline with a nonlinearity error of just $-0.5\text{ ppm}$. Push the same quarter-bridge to a large $+10\%$ resistance shift, common in platinum thermometers and thermistors, and the denominator $4 + 2\delta$ catches up with you. The linear tangent predicts $0.2500\text{ V}$, whereas the real bridge delivers $V_{\text{th}} = 10 \times 0.10 / 4.20 = 0.2381\text{ V}$ ($V_{\text{out}} = 0.2379\text{ V}$ at $R_g = 1000\,R_0$), sagging by $-1/21 = -4.76\%$. At $\delta = +40\%$ the sag widens to $-16.67\%$ ($0.8333\text{ V}$ against $1.0000\text{ V}$).

![The default quarter-bridge surface over the resistance-ratio plane (R₂/R₀, R₄/R₀). The amber surface curves upward for R₂ > R₄ and cuts the blue zero-voltage plane along the cyan null diagonal R₂ = R₄. At δ = +10%, the lime operating marker sits at 0.2379 V, visibly below the violet linear tangent (0.2500 V) and far below the straight rose full-bridge diagonal.](/blog/why-a-balanced-bridge-measures-one-part-in-a-million/quarter-bridge-surface.webp)

> [Callout component] Styled info-block component (ported from the feelingdesigner project at ~/projects/feelingdesigner). Renders a rounded card with a tinted background, a 1px left accent bar in the type-specific colour, a quarter-circle SVG in the top-left corner that visually "cuts" the corner, and a floating icon badge that sits half-off the top edge. Seven types are available, each with its own accent colour and icon: info (blue, Info icon, neutral information), warning (yellow, AlertCircle, subtle caution), success (blue, CheckCircle, positive confirmation), error (red, XCircle, something is wrong), thinking (orange, Brain, an insight or mental model), feeling (red, Heart, a subjective observation), and doing (yellow, Hammer, a practical step to take). Used in the post to highlight key insights, contrasts, and gotchas without breaking the prose flow.

Why does the quarter-bridge bend downward for positive $\delta$? As $R_2$ grows, the total resistance $R_1 + R_2 = R_0(2 + \delta)$ of the left divider grows too, starving that branch of current. The extra voltage drop across $\Delta R$ is therefore built out of a shrinking branch current, producing the hyperbolic curve $\delta / (4 + 2\delta)$.

## Watch the null hinge hold in the Lab

The [Wheatstone bridge Lab](/lab/wheatstone-bridge-sensitivity/) draws the loaded quarter-bridge surface $V_{\text{out}}(R_2/R_0, R_4/R_0)$ over the resistance-ratio plane alongside the blue zero-voltage plane, the cyan null diagonal $R_2 = R_4$, the violet small-signal tangent and the straight rose full-bridge response. It opens on **Quarter-bridge strain (δ = +10%)** with $V_s = 10.00\text{ V}$, $V_A = 5.2381\text{ V}$, $V_B = 5.0000\text{ V}$, $V_{\text{th}} = 0.2381\text{ V}$, $V_{\text{out}} = 0.2379\text{ V}$ and $R_{\text{th}} = 358.33\,\Omega$.

> [SpatialLab component] Interactive spatial science workbench. The slug selects a mathematical or physical model with an orbitable 3D scene, parameter sliders, experiment presets, a scrubbable animation timeline, quantitative measurements, a colour legend and explicit model limitations. Play/pause, reset and camera views support careful comparisons. A projected SVG view preserves the same model and controls without WebGL. Each experiment is also available at /lab/<slug>/.

Press Play to sweep a $\pm 20\%$ supply ripple. In the default unbalanced state, the lime marker bobs from $0.1903\text{ V}$ at $8.00\text{ V}$ up to $0.2854\text{ V}$ at $12.00\text{ V}$, a reminder that away from null, output voltage scales directly with excitation. Now click **Balanced null (supply drift test)** and jump to **Supply +20% surge**. Even with the excitation pushed to $14.40\text{ V}$, the entire amber surface pivots around the cyan diagonal while the lime operating point remains locked at $0.0000\text{ V}$.

![The balanced null preset during the +20% ripple peak (V_s = 14.40 V). Both sides of the amber output surface steepen sharply away from the blue zero plane, yet the cyan null diagonal R₂ = R₄ acts as an immovable hinge holding the lime operating dot at 0.0000 V.](/blog/why-a-balanced-bridge-measures-one-part-in-a-million/balanced-null-surge.webp)

## Push-pull symmetry erases the curve completely

Can you keep the branch current constant so the bridge stops sagging? Yes: pair two active gauges that move in opposite directions, bonding one gauge on the tension face of a bending beam ($R_2 = R_0(1 + \delta)$) and a matched gauge on the compression face ($R_1 = R_0(1 - \delta)$). Their series sum is $R_1 + R_2 = R_0(1 - \delta) + R_0(1 + \delta) = 2R_0$ for every $\delta$. The branch current never changes, so the divider voltage becomes strictly linear. Repeat the mirror pairing on the right divider for a full bridge ($R_3 = R_0(1 + \delta), R_4 = R_0(1 - \delta)$) and the signal doubles again.

> [Equation component] Labeled display-math block (KaTeX-rendered). Wraps a `$$...$$` math expression with an optional `id` for cross-references, an explicit `number` like "(3.2)", and a short `caption` shown below in monospace muted text. The math is rendered server-side via `remark-math` + `rehype-katex` (Katex is the rendering engine, not MathJax). Use this for the *important* equations — the ones the reader should remember, the ones the post's argument hinges on. A 2,000-word post should have 3-5 numbered equations, not 30; the rest stay as inline `$...$` math in running prose. Cross-reference via `<a href="#eqn:...">equation (1)</a>`.

```latex
V_{\text{th, half}} = \frac{V_s\,\delta}{2}, \qquad V_{\text{th, full}} = V_s\,\delta
```

$$
V_{\text{th, half}} = \frac{V_s\,\delta}{2}, \qquad V_{\text{th, full}} = V_s\,\delta
$$

Test both presets in the Lab at $\delta = +10\%$ and $V_s = 10.00\text{ V}$. Under **Half-bridge push-pull**, $V_A = 5.5000\text{ V}$ and $V_B = 5.0000\text{ V}$, giving $V_{\text{th}} = 0.5000\text{ V}$, $0.00\%$ nonlinearity and $4.995\,\mu\text{V/ppm}$ into $R_g = 1000\,R_0$. In a full bridge with a high-impedance amplifier, $V_A = 5.5000\text{ V}$ and $V_B = 4.5000\text{ V}$, delivering $V_{\text{th}} = 1.0000\text{ V}$, $0.00\%$ nonlinearity and $9.990\,\mu\text{V/ppm}$ (open-circuit $10.000\,\mu\text{V/ppm}$). Opposite-arm pairing buys a second bonus in the field: uniform temperature changes shift every gauge by the same $+\delta_T$, which cancels out of $V_A - V_B$ just as supply drift does at null.

![The linked plate for the default quarter-bridge state. Top panel: Wheatstone diamond showing active arm R₂ in copper, reference arms in blue, live node voltages 5.2381 V and 5.0000 V, and the Thévenin summary card. Bottom panel: normalised V_th / V_s across δ from −40% to +40%, contrasting the sagging copper quarter-bridge against its dashed tangent and the straight rose half-bridge and violet full-bridge lines.](/blog/why-a-balanced-bridge-measures-one-part-in-a-million/schematic-and-nonlinearity.svg)

## Detector loading steals signal before the amplifier sees it

Equation (1) hides one more practical trap. Even when a full bridge generates an exact linear $V_{\text{th}} = 1.0000\text{ V}$ at $\delta = +10\%$, that voltage only appears if the detector draws negligible current. Every bridge has an internal Thévenin resistance near $R_0 = 350\,\Omega$ ($346.50\,\Omega$ for the full bridge at $\delta = +10\%$, because $R_{\text{th}} = R_0(1 - \delta^2)$).

Connect a classical moving-coil galvanometer or heavy analogue load with $R_g = 2\,R_0 = 700\,\Omega$ (the Lab's **Full-bridge loaded (Rg = 2 R0)** preset), and the detector forms a voltage divider with $R_{\text{th}}$. Current $I_g = 0.956\text{ mA}$ flows across the bridge, pulling the measured output down from $1.0000\text{ V}$ to $V_{\text{out}} = 1.0000 \times 700 / (700 + 346.50) = 0.6689\text{ V}$, a $-33.11\%$ attenuation. Small-signal sensitivity drops from $10.000$ to $6.667\,\mu\text{V/ppm}$. Worse still, because $R_{\text{th}} = R_0(1 - \delta^2)$ depends slightly on $\delta$, heavy loading even re-introduces a tiny cubic nonlinearity into a full bridge. Modern instrumentation amplifiers solve this cleanly with megaohm input impedances ($R_g / R_0 > 10^3$), keeping loading drop below $-0.10\%$ and letting the bridge act as a pure voltage source.

> [Callout component] Styled info-block component (ported from the feelingdesigner project at ~/projects/feelingdesigner). Renders a rounded card with a tinted background, a 1px left accent bar in the type-specific colour, a quarter-circle SVG in the top-left corner that visually "cuts" the corner, and a floating icon badge that sits half-off the top edge. Seven types are available, each with its own accent colour and icon: info (blue, Info icon, neutral information), warning (yellow, AlertCircle, subtle caution), success (blue, CheckCircle, positive confirmation), error (red, XCircle, something is wrong), thinking (orange, Brain, an insight or mental model), feeling (red, Heart, a subjective observation), and doing (yellow, Hammer, a practical step to take). Used in the post to highlight key insights, contrasts, and gotchas without breaking the prose flow.

In a null-balance measurement, the way Wheatstone and Lord Kelvin originally used the circuit, you adjust a calibrated decade box in $R_4$ until the galvanometer reads zero. At exact null $I_g = 0$, so neither galvanometer impedance $R_g$ nor supply voltage $V_s$ can bias the resistance reading.

## What the model leaves out

The model treats the bridge as four ideal lumped DC resistors around $R_0 = 350\,\Omega$ with zero lead resistance and zero noise. On a real structure, long copper leads connecting a remote quarter-bridge gauge add temperature-dependent series resistance. Engineers route a third sensing wire so lead resistance splits evenly between adjacent arms and cancels.

A $10\text{ V}$ supply across $350\,\Omega$ dissipates $V_s^2 / (4 R_0) = 71\text{ mW}$ per gauge, which can warm a poorly bonded plastic specimen and cause thermal drift. Finally, every $350\,\Omega$ bridge has an irreducible Johnson-Nyquist thermal noise floor of $\sqrt{4 k_B T R_0} \approx 2.4\text{ nV}/\sqrt{\text{Hz}}$ at $300\text{ K}$, plus microvolt thermocouple junctions wherever dissimilar metals meet. Reaching sub-ppm resolution in the lab therefore pairs the bridge with AC carrier excitation and a lock-in amplifier, shifting the signal away from DC thermocouple offsets and $1/f$ amplifier noise.

## Reading further

- [Open the standalone Lab](/lab/wheatstone-bridge-sensitivity/)
- Samuel Hunter Christie, "Experimental Determination of the Laws of Magneto-Electric Induction in Different Masses of the Same Metal, and of Its Intensity in Different Metals", *Philosophical Transactions of the Royal Society* 123 (1833), pp. 95-142: the original diamond bridge circuit.
- Charles Wheatstone, "An Account of Several New Instruments and Processes for Determining the Constants of a Voltaic Circuit", *Philosophical Transactions of the Royal Society* 133 (1843), pp. 303-327: the Bakerian Lecture that introduced the differential resistance measurer to wide use.
- Paul Horowitz and Winfield Hill, *The Art of Electronics* (3rd ed., Cambridge University Press, 2015): chapter 5 covers instrumentation amplifiers, bridge excitation and common-mode rejection.
- Karl Hoffmann, *An Introduction to Measurements using Strain Gauges* (Hottinger Baldwin Messtechnik, 1989): practical quarter-, half- and full-bridge wiring, temperature compensation and lead-wire cancellation.
