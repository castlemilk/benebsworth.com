---
title: Why one extra drop flips a titration by six pH units
date: '2026-12-24T04:00:00.000Z'
description: >-
  For 24.95 mL of base, a flask of acid barely moves. One extra drop pushes it
  past equivalence and the pH leaps across six orders of magnitude in hydrogen
  ion concentration because buffer capacity collapses by more than a
  thousand-fold.
labels: 'chemistry,equilibrium,acids-and-bases,titration'
release: true
heroImage: /blog/why-one-extra-drop-flips-a-titration-by-six-ph-units/hero.webp
takeaways:
  - >-
    Titrating 25.00 mL of 0.10 M strong acid with 0.10 M NaOH jumps from pH 4.00
    at 24.95 mL (one drop short) to pH 10.00 at 25.05 mL (one drop past), an
    exact 6.00-unit flip and a million-fold drop in [H⁺] (5.82 units at pKₐ =
    1.0).
  - >-
    For 0.10 M acetic acid (pKₐ = 4.76), Van Slyke buffer capacity β peaks at
    38.42 mM at half-equivalence (12.50 mL, pH 4.76) and collapses more than
    1,500-fold to 24.70 µM at equivalence (25.00 mL, pH 8.73).
  - >-
    Weak-acid equivalence is alkaline, never neutral: at 25.00 mL of base, all
    HA has become conjugate base A⁻, lifting equivalence pH to 8.23 for formic
    acid (pKₐ 3.75), 8.73 for acetic acid (pKₐ 4.76), and 10.95 for HCN (pKₐ
    9.21).
  - >-
    Across ±0.05 mL around equivalence, the cliff shrinks from 5.82 pH units
    (pKₐ 1.0) to 3.55 (formic), 2.54 (acetic), and just 0.05 units for HCN (pKₐ
    9.21), where no visual indicator can catch the endpoint.
markdown_url: /blog/why-one-extra-drop-flips-a-titration-by-six-ph-units/
canonical_url: >-
  https://benebsworth.com/blog/why-one-extra-drop-flips-a-titration-by-six-ph-units/
---
## Key takeaways

- Titrating 25.00 mL of 0.10 M strong acid with 0.10 M NaOH jumps from pH 4.00 at 24.95 mL (one drop short) to pH 10.00 at 25.05 mL (one drop past), an exact 6.00-unit flip and a million-fold drop in [H⁺] (5.82 units at pKₐ = 1.0).
- For 0.10 M acetic acid (pKₐ = 4.76), Van Slyke buffer capacity β peaks at 38.42 mM at half-equivalence (12.50 mL, pH 4.76) and collapses more than 1,500-fold to 24.70 µM at equivalence (25.00 mL, pH 8.73).
- Weak-acid equivalence is alkaline, never neutral: at 25.00 mL of base, all HA has become conjugate base A⁻, lifting equivalence pH to 8.23 for formic acid (pKₐ 3.75), 8.73 for acetic acid (pKₐ 4.76), and 10.95 for HCN (pKₐ 9.21).
- Across ±0.05 mL around equivalence, the cliff shrinks from 5.82 pH units (pKₐ 1.0) to 3.55 (formic), 2.54 (acetic), and just 0.05 units for HCN (pKₐ 9.21), where no visual indicator can catch the endpoint.

Every chemistry student knows the mild panic of the last two drops in a burette. You swirl $25\text{ mL}$ of clear acid in a conical flask with three drops of phenolphthalein. You add $10\text{ mL}$ of sodium hydroxide: clear. You add $20\text{ mL}$: clear. At $24.90\text{ mL}$, a faint pink swirl flashes where the drop lands and vanishes in half a second. Then one single $0.05\text{ mL}$ drop hits the surface and the entire flask locks into vivid magenta.

That sudden colour flip is not a trick of the dye. It is a logarithmic cliff built into water itself.

Take $25.00\text{ mL}$ of $0.10\text{ M}$ hydrochloric acid ($\text{HCl}$) and titrate it with $0.10\text{ M}$ $\text{NaOH}$. One drop short of equivalence ($24.95\text{ mL}$), only $5 \times 10^{-6}\text{ mol}$ of unreacted $\text{H}^+$ remains in $49.95\text{ mL}$ of solution: $[\text{H}^+] = 1.00 \times 10^{-4}\text{ M}$, so $\text{pH} = 4.00$. At exact equivalence ($25.00\text{ mL}$), $\text{pH} = 7.00$. One drop past equivalence ($25.05\text{ mL}$), $5 \times 10^{-6}\text{ mol}$ of excess $\text{OH}^-$ sits in $50.05\text{ mL}$ of solution: $[\text{OH}^-] = 1.00 \times 10^{-4}\text{ M}$, so $\text{pH} = 10.00$. Across two drops straddling equivalence, $\text{pH}$ leaps by **$6.00$ full units**, a factor of one million in hydrogen-ion concentration.

Switch to a weak acid like vinegar (acetic acid, $\text{p}K_a = 4.76$) and two things change at once: the middle of the curve flattens into a stubborn buffer plateau, and the equivalence cliff shrinks and climbs above $\text{pH } 7$. One single exact equation explains all of it without the usual textbook approximations.

We'll assume high-school equilibrium constants, logarithms, and molar concentration. Throughout, we titrate $V_a = 25.00\text{ mL}$ of monoprotic acid $\text{HA}$ of analytical concentration $C$ with equimolar strong base $\text{NaOH}$ ($C_b = C$, default $0.10\text{ M}$) at $25^\circ\text{C}$ ($K_w = 1.0 \times 10^{-14}$), so equivalence always lands at $V_b = 25.00\text{ mL}$ and half-equivalence at $V_b = 12.50\text{ mL}$.

## Exact charge balance replaces four textbook recipes

Introductory courses split a weak-acid titration into four separate formulas: a quadratic at $0\text{ mL}$, Henderson-Hasselbalch in the buffer region, a hydrolysis formula at equivalence, and excess strong base afterward. All four are approximations to one conservation law: the flask stays electrically neutral at every drop.

After adding volume $V_b$ of $\text{NaOH}$, the total volume is $V_{\text{tot}} = V_a + V_b$. The diluted analytical acid concentration is $C_{\text{tot}} = C V_a / V_{\text{tot}}$, and the spectator sodium concentration is $[\text{Na}^+] = C V_b / V_{\text{tot}}$. The acid splits between protonated $\text{HA}$ and conjugate base $\text{A}^-$ according to its Bjerrum speciation fractions:

$$
\alpha_{\text{HA}} = \frac{[\text{H}^+]}{[\text{H}^+] + K_a}, \qquad \alpha_{\text{A}^-} = \frac{K_a}{[\text{H}^+] + K_a}
$$

Equating positive and negative charges gives $[\text{H}^+] + [\text{Na}^+] = [\text{OH}^-] + [\text{A}^-]$. Substituting $[\text{OH}^-] = K_w / [\text{H}^+]$ and $[\text{A}^-] = \alpha_{\text{A}^-} C_{\text{tot}}$ and solving for $V_b$ yields a single closed-form curve valid from $0\text{ mL}$ to $50\text{ mL}$ and for every acid strength from $\text{HCl}$ to hydrocyanic acid.

> [Equation component] Labeled display-math block (KaTeX-rendered). Wraps a `$$...$$` math expression with an optional `id` for cross-references, an explicit `number` like "(3.2)", and a short `caption` shown below in monospace muted text. The math is rendered server-side via `remark-math` + `rehype-katex` (Katex is the rendering engine, not MathJax). Use this for the *important* equations — the ones the reader should remember, the ones the post's argument hinges on. A 2,000-word post should have 3-5 numbered equations, not 30; the rest stay as inline `$...$` math in running prose. Cross-reference via `<a href="#eqn:...">equation (1)</a>`.

```latex
V_b(\text{pH}) = V_a\,\frac{\alpha_{\text{A}^-}\,C + [\text{OH}^-] - [\text{H}^+]}{C - [\text{OH}^-] + [\text{H}^+]}
```

$$
V_b(\text{pH}) = V_a\,\frac{\alpha_{\text{A}^-}\,C + [\text{OH}^-] - [\text{H}^+]}{C - [\text{OH}^-] + [\text{H}^+]}
$$

Because the charge residual decreases monotonically with $\text{pH}$, inverting equation (1) gives the exact $\text{pH}(V_b)$ to twelve decimal places at every volume, including dilute solutions and very weak acids where Henderson-Hasselbalch breaks down.

For $0.10\text{ M}$ acetic acid ($\text{p}K_a = 4.76$), equation (1) places the starting flask at $\text{pH} = 2.88$, the half-equivalence midpoint ($12.50\text{ mL}$) at $\text{pH} = 4.76$, one drop before equivalence ($24.95\text{ mL}$) at $\text{pH} = 7.46$, exact equivalence ($25.00\text{ mL}$) at $\text{pH} = 8.73$, and one drop past equivalence ($25.05\text{ mL}$) at $\text{pH} = 10.00$.

![The opening 3D scene in perspective: a translucent blue (pKₐ, Vb, pH) surface spanning pKₐ 1 (front) to 10 (back). The amber curve traces 0.10 M acetic acid (pKₐ 4.76) with its glowing cyan buffer plateau around 12.50 mL, the rose equivalence ridge climbing above neutral pH = 7, and the lime marker paused right on the cliff at 25.00 mL and pH 8.73.](/blog/why-one-extra-drop-flips-a-titration-by-six-ph-units/acetic-buffer-and-cliff.webp)

## Buffer capacity explains both the plateau and the cliff

Why is the curve nearly horizontal at $12.50\text{ mL}$ and nearly vertical at $25.00\text{ mL}$? Donald Van Slyke answered this quantitatively in 1922 by defining **buffer capacity** $\beta$: the number of moles of strong base per litre needed to raise the solution's $\text{pH}$ by one unit. Differentiating the charge balance with respect to $\text{pH}$ gives the exact formula.

> [Equation component] Labeled display-math block (KaTeX-rendered). Wraps a `$$...$$` math expression with an optional `id` for cross-references, an explicit `number` like "(3.2)", and a short `caption` shown below in monospace muted text. The math is rendered server-side via `remark-math` + `rehype-katex` (Katex is the rendering engine, not MathJax). Use this for the *important* equations — the ones the reader should remember, the ones the post's argument hinges on. A 2,000-word post should have 3-5 numbered equations, not 30; the rest stay as inline `$...$` math in running prose. Cross-reference via `<a href="#eqn:...">equation (1)</a>`.

```latex
\beta = (\ln 10)\left(\frac{K_w}{[\text{H}^+]} + [\text{H}^+] + C_{\text{tot}}\,\alpha_{\text{HA}}\,\alpha_{\text{A}^-}\right), \qquad \frac{\mathrm{d}\,\text{pH}}{\mathrm{d}V_b} = \frac{C - \Delta}{(V_a + V_b)\,\beta}
```

$$
\beta = (\ln 10)\left(\frac{K_w}{[\text{H}^+]} + [\text{H}^+] + C_{\text{tot}}\,\alpha_{\text{HA}}\,\alpha_{\text{A}^-}\right), \qquad \frac{\mathrm{d}\,\text{pH}}{\mathrm{d}V_b} = \frac{C - \Delta}{(V_a + V_b)\,\beta}
$$

Equation (2) splits buffering into two reservoirs: water's own ions ($[\text{H}^+] + [\text{OH}^-]$, strong only at very low or very high $\text{pH}$) and the conjugate acid-base pair ($C_{\text{tot}}\,\alpha_{\text{HA}}\,\alpha_{\text{A}^-}$). The product $\alpha_{\text{HA}}(1 - \alpha_{\text{HA}})$ hits its maximum of $\frac{1}{4}$ when $\alpha_{\text{HA}} = \alpha_{\text{A}^-} = 0.50$, right at half-equivalence, where $\text{pH} = \text{p}K_a$.

For $0.10\text{ M}$ acetic acid at $12.50\text{ mL}$ ($C_{\text{tot}} = 0.0667\text{ M}$), $\beta$ reaches **$38.42\text{ mM}$**. Adding one $0.05\text{ mL}$ drop of $\text{NaOH}$ shifts the $\text{pH}$ by just $0.0035$ units: almost every added $\text{OH}^-$ ion is quietly consumed by the abundant $\text{HA}$ molecules.

Now fast-forward to equivalence ($25.00\text{ mL}$, $\text{pH} = 8.73$). Virtually all $\text{HA}$ has been converted to $\text{A}^-$ ($\alpha_{\text{HA}} = 1.07 \times 10^{-4}$), so the conjugate-pair term crashes. Meanwhile $\text{pH } 8.73$ is still far from the alkaline end where free $\text{OH}^-$ buffers the solution. Van Slyke's $\beta$ plunges to **$24.70\,\mu\text{M}$**, **more than $1{,}550$ times smaller** than at half-equivalence. Because the slope $\mathrm{d}\text{pH}/\mathrm{d}V_b$ is inversely proportional to $\beta$, the curve stands almost straight up.

> [Callout component] Styled info-block component (ported from the feelingdesigner project at ~/projects/feelingdesigner). Renders a rounded card with a tinted background, a 1px left accent bar in the type-specific colour, a quarter-circle SVG in the top-left corner that visually "cuts" the corner, and a floating icon badge that sits half-off the top edge. Seven types are available, each with its own accent colour and icon: info (blue, Info icon, neutral information), warning (yellow, AlertCircle, subtle caution), success (blue, CheckCircle, positive confirmation), error (red, XCircle, something is wrong), thinking (orange, Brain, an insight or mental model), feeling (red, Heart, a subjective observation), and doing (yellow, Hammer, a practical step to take). Used in the post to highlight key insights, contrasts, and gotchas without breaking the prose flow.

Equivalence for a weak acid is never at $\text{pH } 7$. At $25.00\text{ mL}$ of $\text{NaOH}$, every mole of acetic acid has turned into sodium acetate ($\text{A}^-$), which is itself a weak base that plucks a small fraction of protons back off water ($\text{A}^- + \text{H}_2\text{O} \rightleftharpoons \text{HA} + \text{OH}^-$). That hydrolysis pushes the equivalence point to $\text{pH } 8.73$, which is why phenolphthalein (colour change $8.2$ to $10.0$) works cleanly for vinegar while methyl orange ($3.1$ to $4.4$) turns colour miles too early inside the buffer plateau.

## Walk the 3D surface and drop stops in the Lab

The [Acid-base titration and buffer cliff Lab](/lab/titration-buffer-surface/) stacks the titration curves for every acid from $\text{p}K_a = 1.0$ (foreground) to $\text{p}K_a = 10.0$ (background) into one continuous surface. It opens on **Acetic acid (pKa 4.76)** paused at **Equivalence (25.00 mL)** ($\text{pH} = 8.73$, $\beta = 24.70\,\mu\text{M}$).

> [SpatialLab component] Interactive spatial science workbench. The slug selects a mathematical or physical model with an orbitable 3D scene, parameter sliders, experiment presets, a scrubbable animation timeline, quantitative measurements, a colour legend and explicit model limitations. Play/pause, reset and camera views support careful comparisons. A projected SVG view preserves the same model and controls without WebGL. Each experiment is also available at /lab/<slug>/.

Click the timeline stops in order: **Start (0 mL)** ($\text{pH } 2.88$), **Half-equivalence (pH = pKa)** ($12.50\text{ mL}$, $\text{pH } 4.76$, $\alpha_{\text{HA}} = \alpha_{\text{A}^-} = 0.500$), then step across the three cliff stops: **One drop before (24.95 mL)** ($\text{pH } 7.46$), **Equivalence (25.00 mL)** ($\text{pH } 8.73$), and **One drop after (25.05 mL)** ($\text{pH } 10.00$). Drag **Concentration C** down from $0.10\text{ M}$ to $0.01\text{ M}$ to watch dilution shrink the cliff while keeping equivalence pinned at $25.00\text{ mL}$.

## Speciation crosses where the buffer peaks

The linked plate aligns the titration curve directly above the underlying chemistry. In the top panel, the teal buffer band ($\text{p}K_a \pm 1$) sits across the flat middle of the curve, while the rose phenolphthalein band ($8.2$ to $10.0$) straddles the steep cliff at $25.00\text{ mL}$ ($\Delta\text{pH} = 2.54$). In the bottom panel, the blue $\alpha_{\text{HA}}$ curve falls and the copper $\alpha_{\text{A}^-}$ curve rises, crossing at $0.50$ at exact half-equivalence, right under the summit of the shaded teal buffer capacity $\beta$ before it drops into a steep canyon at $25.00\text{ mL}$.

![The linked plate for 0.10 M acetic acid (pKₐ 4.76) at equivalence. Top panel: titration curve with teal buffer band (3.76 to 5.76), rose phenolphthalein band (8.2 to 10.0), and the ±0.05 mL drop bracket spanning ΔpH = 2.54 (7.46 to 10.00). Bottom panel: Bjerrum fractions α_HA and α_A⁻ crossing at 0.50 at 12.50 mL directly under the peak of buffer capacity β, which collapses to 24.70 µM at 25.00 mL.](/blog/why-one-extra-drop-flips-a-titration-by-six-ph-units/titration-speciation-plate.svg)

## Why strong acids leap six units and HCN has no cliff

The 3D surface makes the comparison across acid strengths immediate. Slide **Acid strength pKₐ** down to $1.0$ (**Strong acid (HCl-like, pKa 1.0)**) and the left floor drops close to $\text{pH } 1$. Because a strong acid has no conjugate-base buffer holding the pre-equivalence $\text{pH}$ up, the solution stays strongly acidic until the very last drop: at $24.95\text{ mL}$, $\text{pH} = 4.18$, and $\beta$ at equivalence ($25.00\text{ mL}$, $\text{pH} = 7.09$) drops all the way to **$0.56\,\mu\text{M}$**. One drop later ($25.05\text{ mL}$), $\text{pH}$ hits $10.00$, a jump of **$5.82$ units** ($6.00$ units in the ideal $K_a \to \infty$ limit of $\text{HCl}$).

![The strong-acid preset (pKₐ 1.0, 0.10 M) in perspective: the active amber curve lies along the foreground edge of the surface, staying low until 24.95 mL (pH 4.18) before shooting vertically past equivalence (pH 7.09) to pH 10.00 at 25.05 mL, a 5.82-unit cliff highlighted by the tall rose jump bracket.](/blog/why-one-extra-drop-flips-a-titration-by-six-ph-units/strong-acid-six-unit-cliff.webp)

Now look at the back of the surface as $\text{p}K_a$ rises. For any weak acid with $C_{\text{tot}} \gg K_b = K_w / K_a$, the equivalence $\text{pH}$ is set by conjugate-base hydrolysis:

> [Equation component] Labeled display-math block (KaTeX-rendered). Wraps a `$$...$$` math expression with an optional `id` for cross-references, an explicit `number` like "(3.2)", and a short `caption` shown below in monospace muted text. The math is rendered server-side via `remark-math` + `rehype-katex` (Katex is the rendering engine, not MathJax). Use this for the *important* equations — the ones the reader should remember, the ones the post's argument hinges on. A 2,000-word post should have 3-5 numbered equations, not 30; the rest stay as inline `$...$` math in running prose. Cross-reference via `<a href="#eqn:...">equation (1)</a>`.

```latex
\text{pH}_{\text{eq}} \approx \frac{1}{2}\left(\text{p}K_w + \text{p}K_a + \log_{10}\frac{C}{2}\right)
```

$$
\text{pH}_{\text{eq}} \approx \frac{1}{2}\left(\text{p}K_w + \text{p}K_a + \log_{10}\frac{C}{2}\right)
$$

Every unit increase in $\text{p}K_a$ lifts the bottom of the cliff by a full pH unit (through the buffer plateau) while the top of the cliff stays pinned near $\text{pH } 10.00$ (set purely by the one excess drop of $0.10\text{ M}$ $\text{NaOH}$). Watch the cliff shrink across the four Lab presets at $C = 0.10\text{ M}$ and $\pm 0.05\text{ mL}$:

- **Strong acid ($\text{p}K_a = 1.0$)**: $4.18 \to 10.00$, $\text{pH}_{\text{eq}} = 7.09$, $\Delta\text{pH} = 5.82$ ($\beta_{\text{eq}} = 0.56\,\mu\text{M}$).
- **Formic acid ($\text{p}K_a = 3.75$)**: $6.45 \to 10.00$, $\text{pH}_{\text{eq}} = 8.23$, $\Delta\text{pH} = 3.55$ ($\beta_{\text{eq}} = 7.74\,\mu\text{M}$).
- **Acetic acid ($\text{p}K_a = 4.76$)**: $7.46 \to 10.00$, $\text{pH}_{\text{eq}} = 8.73$, $\Delta\text{pH} = 2.54$ ($\beta_{\text{eq}} = 24.70\,\mu\text{M}$).
- **Hydrocyanic acid ($\text{p}K_a = 9.21$)**: $10.93 \to 10.97$, $\text{pH}_{\text{eq}} = 10.95$, $\Delta\text{pH} = 0.05$ ($\beta_{\text{eq}} = 4.07\text{ mM}$).

By $\text{p}K_a = 9.21$, water's own $[\text{OH}^-]$ buffer ($4.07\text{ mM}$ at $\text{pH } 10.95$) completely fills in the canyon. The cliff is gone, and no colour indicator can tell $24.95\text{ mL}$ from $25.05\text{ mL}$.

> [Callout component] Styled info-block component (ported from the feelingdesigner project at ~/projects/feelingdesigner). Renders a rounded card with a tinted background, a 1px left accent bar in the type-specific colour, a quarter-circle SVG in the top-left corner that visually "cuts" the corner, and a floating icon badge that sits half-off the top edge. Seven types are available, each with its own accent colour and icon: info (blue, Info icon, neutral information), warning (yellow, AlertCircle, subtle caution), success (blue, CheckCircle, positive confirmation), error (red, XCircle, something is wrong), thinking (orange, Brain, an insight or mental model), feeling (red, Heart, a subjective observation), and doing (yellow, Hammer, a practical step to take). Used in the post to highlight key insights, contrasts, and gotchas without breaking the prose flow.

Analytical chemists use a quick rule of thumb straight from equation (3): for a sharp visual titration endpoint in water, you need $C \cdot K_a \gtrsim 10^{-8}$. For $0.10\text{ M}$ acetic acid, $C \cdot K_a = 1.74 \times 10^{-6}$ (comfortably sharp, $\Delta\text{pH} = 2.54$). For $0.10\text{ M}$ $\text{HCN}$, $C \cdot K_a = 6.17 \times 10^{-11}$, nearly two hundred times too weak for a visual indicator in aqueous solution.

## What the model leaves out

The solver uses ideal concentrations in place of thermodynamic activities ($\gamma_i = 1$). At ionic strengths of $0.05$ to $0.25\text{ M}$ (matching $C = 0.10$ to $0.50\text{ M}$), Debye-Hückel electrostatic shielding lowers the effective activity of $\text{H}^+$ and $\text{A}^-$, shifting real glass-electrode readings by roughly $0.05$ to $0.15\text{ pH}$ units relative to the ideal curve.

Temperature is fixed at $25^\circ\text{C}$ ($K_w = 1.0 \times 10^{-14}$). Neutral water drops to $\text{pH } 6.63$ at $50^\circ\text{C}$ and rises to $\text{pH } 7.47$ at $0^\circ\text{C}$, shifting equivalence $\text{pH}$ accordingly.

Real alkaline titrants also absorb atmospheric $\text{CO}_2$, forming carbonate ions that add a gentle secondary buffer around $\text{pH } 6.3$ and $10.3$ and slightly round off the top of the equivalence cliff unless the $\text{NaOH}$ is freshly standardised. Finally, the model covers monoprotic acids only. Diprotic and triprotic acids (such as carbonic or phosphoric acid) create a staircase of plateaus and cliffs separated by each successive $\text{p}K_a$.

## Reading further

- [Open the standalone Lab](/lab/titration-buffer-surface/)
- Donald D. Van Slyke, "On the Measurement of Buffer Values and on the Relationship of Buffer Value to the Dissociation Constant of the Buffer and the Concentration and Reaction of the Buffer Solution", *Journal of Biological Chemistry* 52 (1922): the paper introducing the exact buffer capacity $\beta$.
- Robert de Levie, "Explicit Expressions of the General Form of the Titration Curve in Terms of Concentration", *Journal of Chemical Education* 70 (1993): derives the exact single-equation charge-balance titration formula $V_b(\text{pH})$ without textbook approximations.
- Daniel C. Harris, *Quantitative Chemical Analysis*, 10th ed. (W. H. Freeman, 2020): chapters 10 and 11 cover weak-acid titration curves, Gran plots, indicator selection, and ionic-strength activity corrections.
- James N. Butler, *Ionic Equilibrium: Solubility and pH Calculations* (Wiley, 1998): detailed graphical speciation (Bjerrum and Sillén diagrams) and exact charge-balance methods.
