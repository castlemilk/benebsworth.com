---
title: Why recessive genes never disappear on their own
date: '2026-12-24T05:00:00.000Z'
description: >-
  Mendelian dominance does not erase recessive alleles, and even complete
  lethality leaves them hiding in carriers for hundreds of generations. A
  triangle and a tilted plane show why.
labels: 'biology,genetics,population-genetics,evolution'
release: true
heroImage: /blog/why-recessive-genes-never-disappear-on-their-own/hero.webp
takeaways:
  - >-
    Under neutral random mating, any off-equilibrium genotype mix snaps
    vertically onto the Hardy-Weinberg parabola H = 2pq in a single generation
    and holds q fixed forever.
  - >-
    Even when an aa homozygote is completely lethal (s₂ = 1, s₁ = 0), recessive
    frequency decays only as q_t = q₀ / (1 + t q₀), taking 98 generations to
    fall from q = 0.50 to q = 0.01.
  - >-
    By generation 40 under a recessive lethal starting at q₀ = 0.50, q = 0.0238
    persists because heterozygous carriers (0.0465) outnumber exposed aa
    homozygotes (0.0006) by 82 to 1.
  - >-
    With sickle-cell heterozygote advantage (s₁ = 0.15, s₂ = 0.80), selection
    climbs the lifted parabola to an interior crest at q* = 0.1579 and mean
    fitness w̄* = 0.8737.
markdown_url: /blog/why-recessive-genes-never-disappear-on-their-own/
canonical_url: 'https://benebsworth.com/blog/why-recessive-genes-never-disappear-on-their-own/'
---
## Key takeaways

- Under neutral random mating, any off-equilibrium genotype mix snaps vertically onto the Hardy-Weinberg parabola H = 2pq in a single generation and holds q fixed forever.
- Even when an aa homozygote is completely lethal (s₂ = 1, s₁ = 0), recessive frequency decays only as q_t = q₀ / (1 + t q₀), taking 98 generations to fall from q = 0.50 to q = 0.01.
- By generation 40 under a recessive lethal starting at q₀ = 0.50, q = 0.0238 persists because heterozygous carriers (0.0465) outnumber exposed aa homozygotes (0.0006) by 82 to 1.
- With sickle-cell heterozygote advantage (s₁ = 0.15, s₂ = 0.80), selection climbs the lifted parabola to an interior crest at q* = 0.1579 and mean fitness w̄* = 0.8737.

Soon after Gregor Mendel's pea experiments were rediscovered in 1900, a tempting objection made the rounds in London. Brachydactyly, unusually short fingers, is inherited as a dominant trait. At a 1908 meeting of the Royal Society of Medicine, the statistician Udny Yule argued that if a trait is dominant, it ought to spread across a population until three quarters of everyone has short fingers. The same intuition works in reverse: people routinely assume that recessive traits like blue eyes or rare blood types are slowly dying out simply because dominant alleles mask them.

That intuition is completely backwards. In the same year, Reginald Punnett took the question to the Cambridge mathematician G. H. Hardy over a game of cricket, while the German physician Wilhelm Weinberg published the same derivation in Stuttgart. Dominance is a rule about how an individual organism reads its two gene copies. It has nothing to say about how many copies of each allele pass into the next generation's gametes.

To see both conservation and natural selection at a glance, we can draw every possible diploid population as a single point inside an equilateral triangle, the De Finetti simplex, and lift that triangle into three dimensions by the population's mean fitness.

We will work with one autosomal locus carrying two alleles, $A$ and $a$, in a large randomly mating population with non-overlapping generations. The genotype shares of $AA$, $Aa$ and $aa$ are $(D, H, R)$ with $D + H + R = 1$, and the allele frequencies are $p = D + H/2$ and $q = R + H/2 = 1 - p$. Relative viabilities are normalised to the heterozygote: $w_{AA} = 1 - s_1$, $w_{Aa} = 1$ and $w_{aa} = 1 - s_2$.

## One generation snaps any mix onto a parabola

Suppose a population starts with arbitrary genotype shares $(D_0, H_0, R_0)$ that do not sit in Hardy-Weinberg proportions. We can measure that departure with Wright's coefficient $F_0$: $D_0 = p_0^2 + F_0 p_0 q_0$, $H_0 = 2 p_0 q_0 (1 - F_0)$ and $R_0 = q_0^2 + F_0 p_0 q_0$. A negative $F_0$ means an excess of heterozygotes, while a positive $F_0$ means an excess of homozygotes.

Now let the population mate at random with no selection ($s_1 = s_2 = 0$). Each individual contributes $A$ and $a$ gametes in proportion to the copies it carries, so the gamete pool has allele frequencies $p_1 = D_0 + H_0/2 = p_0$ and $q_1 = R_0 + H_0/2 = q_0$. Drawing two gametes independently forms generation 1 zygotes with exact binomial shares.

> [Equation component] Labeled display-math block (KaTeX-rendered). Wraps a `$$...$$` math expression with an optional `id` for cross-references, an explicit `number` like "(3.2)", and a short `caption` shown below in monospace muted text. The math is rendered server-side via `remark-math` + `rehype-katex` (Katex is the rendering engine, not MathJax). Use this for the *important* equations — the ones the reader should remember, the ones the post's argument hinges on. A 2,000-word post should have 3-5 numbered equations, not 30; the rest stay as inline `$...$` math in running prose. Cross-reference via `<a href="#eqn:...">equation (1)</a>`.

```latex
p_1 = D_0 + \frac{H_0}{2} = p_0, \qquad (D_1, H_1, R_1) = (p_0^2,\; 2p_0 q_0,\; q_0^2)
```

$$
p_1 = D_0 + \frac{H_0}{2} = p_0, \qquad (D_1, H_1, R_1) = (p_0^2,\; 2p_0 q_0,\; q_0^2)
$$

Look at what that does inside the De Finetti triangle, where the horizontal coordinate is $q - p = 2q - 1$ and the height above the base is $H$. Vertical lines hold $q$ fixed. Take the Lab's **Off-equilibrium snap** preset: generation 0 starts at $p_0 = q_0 = 0.5000$ with $F_0 = -0.30$, giving $(D_0, H_0, R_0) = (0.1750, 0.6500, 0.1750)$ well above the parabola. In a single generation it drops straight down the vertical line $q = 0.5000$ to $(0.2500, 0.5000, 0.2500)$ and never moves again. Under **Neutral Hardy-Weinberg** with $p_0 = 0.3000$ and $q_0 = 0.7000$, the genotype shares $(0.0900, 0.4200, 0.4900)$ remain identical from generation 0 through generation 40 and forever after.

> [Callout component] Styled info-block component (ported from the feelingdesigner project at ~/projects/feelingdesigner). Renders a rounded card with a tinted background, a 1px left accent bar in the type-specific colour, a quarter-circle SVG in the top-left corner that visually "cuts" the corner, and a floating icon badge that sits half-off the top edge. Seven types are available, each with its own accent colour and icon: info (blue, Info icon, neutral information), warning (yellow, AlertCircle, subtle caution), success (blue, CheckCircle, positive confirmation), error (red, XCircle, something is wrong), thinking (orange, Brain, an insight or mental model), feeling (red, Heart, a subjective observation), and doing (yellow, Hammer, a practical step to take). Used in the post to highlight key insights, contrasts, and gotchas without breaking the prose flow.

Why did Yule expect a 3:1 dominant takeover? He confused a single cross between two heterozygotes ($Aa \times Aa$, which produces 75% dominant phenotypes) with random mating across a mixed population. In a population where $p = 0.30$ and $q = 0.70$, dominant phenotypes ($AA$ plus $Aa$) make up $0.09 + 0.42 = 51\%$, not $75\%$, and they stay at $51\%$ indefinitely unless selection favours them.

## Natural selection tilts the triangle into a ramp

Now switch selection on. Zygotes survive to adulthood in proportion to their viabilities $(1 - s_1, 1, 1 - s_2)$. The fraction surviving is the population's mean fitness $\bar{w}_t = 1 - s_1 D_t - s_2 R_t$. Because $\bar{w}$ is linear in $D$ and $R$, raising every point of the De Finetti triangle by height $\bar{w}$ turns the flat triangle into a tilted emerald plane in three dimensions. Its corners sit at heights $1 - s_1$ over $AA$, $1$ over $Aa$ and $1 - s_2$ over $aa$.

After surviving adults mate at random, the next generation's allele frequency and genotype shares follow the exact recursion.

> [Equation component] Labeled display-math block (KaTeX-rendered). Wraps a `$$...$$` math expression with an optional `id` for cross-references, an explicit `number` like "(3.2)", and a short `caption` shown below in monospace muted text. The math is rendered server-side via `remark-math` + `rehype-katex` (Katex is the rendering engine, not MathJax). Use this for the *important* equations — the ones the reader should remember, the ones the post's argument hinges on. A 2,000-word post should have 3-5 numbered equations, not 30; the rest stay as inline `$...$` math in running prose. Cross-reference via `<a href="#eqn:...">equation (1)</a>`.

```latex
\bar{w}_t = 1 - s_1 D_t - s_2 R_t, \qquad p_{t+1} = \frac{D_t(1 - s_1) + \tfrac{1}{2} H_t}{\bar{w}_t}, \qquad (D_{t+1}, H_{t+1}, R_{t+1}) = (p_{t+1}^2,\; 2p_{t+1}q_{t+1},\; q_{t+1}^2)
```

$$
\bar{w}_t = 1 - s_1 D_t - s_2 R_t, \qquad p_{t+1} = \frac{D_t(1 - s_1) + \tfrac{1}{2} H_t}{\bar{w}_t}, \qquad (D_{t+1}, H_{t+1}, R_{t+1}) = (p_{t+1}^2,\; 2p_{t+1}q_{t+1},\; q_{t+1}^2)
$$

That lifted geometry makes the central paradox of balancing selection visible in one glance. When both homozygotes suffer a fitness cost ($s_1 > 0, s_2 > 0$), the highest point on the emerald fitness plane is the pure heterozygote apex $Aa$ where $\bar{w} = 1$. Yet a sexually reproducing population can never stay at $Aa$, because mating two heterozygotes immediately recreates $AA$ and $aa$ offspring. Random mating confines every generation from $t = 1$ onward to the cyan Hardy-Weinberg parabola drawn on that tilted plane. Selection simply pushes the population uphill along that curved arch until it hits the highest point the parabola reaches.

Setting $d\bar{w}/dq = 0$ on $\bar{w}(q) = 1 - s_1(1 - q)^2 - s_2 q^2$ locates that crest exactly.

> [Equation component] Labeled display-math block (KaTeX-rendered). Wraps a `$$...$$` math expression with an optional `id` for cross-references, an explicit `number` like "(3.2)", and a short `caption` shown below in monospace muted text. The math is rendered server-side via `remark-math` + `rehype-katex` (Katex is the rendering engine, not MathJax). Use this for the *important* equations — the ones the reader should remember, the ones the post's argument hinges on. A 2,000-word post should have 3-5 numbered equations, not 30; the rest stay as inline `$...$` math in running prose. Cross-reference via `<a href="#eqn:...">equation (1)</a>`.

```latex
q^* = \frac{s_1}{s_1 + s_2}, \qquad p^* = \frac{s_2}{s_1 + s_2}, \qquad \bar{w}^* = 1 - \frac{s_1 s_2}{s_1 + s_2}
```

$$
q^* = \frac{s_1}{s_1 + s_2}, \qquad p^* = \frac{s_2}{s_1 + s_2}, \qquad \bar{w}^* = 1 - \frac{s_1 s_2}{s_1 + s_2}
$$

In regions with endemic falciparum malaria, the sickle-cell haemoglobin allele ($\text{HbS}$) behaves like this model. Homozygous $aa$ individuals suffer severe sickle-cell anaemia ($s_2 = 0.80$), while $AA$ homozygotes face higher malaria mortality than protected $Aa$ carriers ($s_1 = 0.15$). Plugging those numbers into equation (3) gives $q^* = 0.15 / 0.95 = 0.1579$ and $\bar{w}^* = 0.8737$. Notice that the equilibrium depends only on the ratio of the two penalties, never on where the population started.

![The default balancing-selection scene: the emerald mean-fitness plane rises above the blue De Finetti triangle, highest at the Aa apex and lowest at aa. The cyan Hardy-Weinberg arch climbs across the plane to a rose crest at q* = 0.1579, while the amber trajectory snaps from an off-parabola generation 0 onto the arch and climbs past the lime generation 8 marker.](/blog/why-recessive-genes-never-disappear-on-their-own/balancing-selection-ridge.webp)

## Watch the snap and the climb in the Lab

The [Hardy-Weinberg simplex Lab](/lab/hardy-weinberg-simplex/) opens on this sickle-cell landscape at generation 8, starting from $p_0 = 0.3000$ ($q_0 = 0.7000$) and $F_0 = -0.25$. Generation 0 starts off the cyan arch at $(0.0375, 0.5250, 0.4375)$ with $\bar{w} = 0.6444$. By generation 1 the population has already snapped onto the arch at $q = 0.5432$ and $\bar{w} = 0.7327$. At the entry stop (generation 8) it reaches $q = 0.2122$ and $\bar{w} = 0.8709$. By generation 40 it sits at $q = 0.1582$ and $\bar{w} = 0.8737$, within $0.0003$ of the exact equilibrium.

> [SpatialLab component] Interactive spatial science workbench. The slug selects a mathematical or physical model with an orbitable 3D scene, parameter sliders, experiment presets, a scrubbable animation timeline, quantitative measurements, a colour legend and explicit model limitations. Play/pause, reset and camera views support careful comparisons. A projected SVG view preserves the same model and controls without WebGL. Each experiment is also available at /lab/<slug>/.

Drag **Selection against aa (s₂)** all the way to $1.00$ while keeping $s_1 = 0.15$: even if the $aa$ homozygote is 100% lethal, malaria protection for $Aa$ still pins the allele at $q^* = 0.15 / 1.15 = 0.1304$. Only dropping $s_1$ to $0$ removes the interior crest and tilts the arch all the way down to $q^* = 0$.

![The linked plate for the default sickle-cell state. Top panel: flat De Finetti triangle showing the teal Hardy-Weinberg parabola, the copper jump from an off-parabola start at generation 0 and the climb toward the rose equilibrium q* = 0.1579. Bottom panel: q(t) falling from 0.7000 toward 0.1582 while mean fitness w̄(t) climbs monotonically from 0.7327 at generation 1 to 0.8737 by generation 40.](/blog/why-recessive-genes-never-disappear-on-their-own/simplex-and-trajectory.svg)

## Why even a lethal recessive takes a century of generations to clear

Now ask the harder question. What if the recessive allele offers no heterozygote benefit at all ($s_1 = 0$) and kills every $aa$ homozygote before reproduction ($s_2 = 1$)? Surely selection eliminates a fatal gene rapidly.

Put $s_1 = 0$ and $s_2 = 1$ into equation (2) for a population on the Hardy-Weinberg parabola. Every $aa$ individual dies, leaving only $p^2$ of $AA$ and $2pq$ of $Aa$, so $\bar{w}_t = 1 - q_t^2 = (1 - q_t)(1 + q_t) = p_t(1 + q_t)$. The $a$ alleles entering the next gamete pool come solely from heterozygotes, contributing $p_t q_t$. Dividing by $\bar{w}_t$ cancels $p_t$ cleanly and gives a telescope recursion whose exact solution is a hyperbola in time.

> [Equation component] Labeled display-math block (KaTeX-rendered). Wraps a `$$...$$` math expression with an optional `id` for cross-references, an explicit `number` like "(3.2)", and a short `caption` shown below in monospace muted text. The math is rendered server-side via `remark-math` + `rehype-katex` (Katex is the rendering engine, not MathJax). Use this for the *important* equations — the ones the reader should remember, the ones the post's argument hinges on. A 2,000-word post should have 3-5 numbered equations, not 30; the rest stay as inline `$...$` math in running prose. Cross-reference via `<a href="#eqn:...">equation (1)</a>`.

```latex
q_{t+1} = \frac{q_t}{1 + q_t} \;\Longrightarrow\; q_t = \frac{q_0}{1 + t\,q_0}, \qquad t = \frac{1}{q_{\text{target}}} - \frac{1}{q_0}
```

$$
q_{t+1} = \frac{q_t}{1 + q_t} \;\Longrightarrow\; q_t = \frac{q_0}{1 + t\,q_0}, \qquad t = \frac{1}{q_{\text{target}}} - \frac{1}{q_0}
$$

The numbers are startling. Switch the Lab to **Recessive lethal (s2=1)**, starting at $q_0 = 0.5000$ ($D = 0.2500, H = 0.5000, R = 0.2500$). In the first generation selection cuts $q$ cleanly from $0.5000$ to $0.3333$, and by generation 8 it is down to $0.1000$.

Then the pace collapses. At generation 20, $q = 0.0455$, and at generation 40, $q = 0.0238$. To push $q$ from $0.50$ down to $0.01$ takes $1/0.01 - 1/0.50 = 98$ generations. Pushing it one more decade down to $0.001$ takes another $900$ generations.

![The recessive lethal preset at generation 20: the emerald fitness plane drops to zero at the aa corner while AA and Aa both stand at height 1.0000. The cyan Hardy-Weinberg arch rises smoothly toward AA, and the amber path crawls slowly along the nearly flat upper shoulder where q = 0.0455 and mean fitness is already 0.9979.](/blog/why-recessive-genes-never-disappear-on-their-own/recessive-lethal-crawl.webp)

The shelter ratio $H / R = 2p / q$ explains the stall. Selection can only see $a$ when two copies meet in an $aa$ homozygote, which happens with probability $q^2$. Meanwhile, $2pq$ individuals carry a hidden copy as phenotypically healthy $Aa$ heterozygotes.

At $q_0 = 0.5000$, carriers outnumber affected homozygotes by $2.00$ to $1$. By generation 8 ($q = 0.1000$) the ratio is $18.00$ to $1$. By generation 40 ($q = 0.0238$), $4.65\%$ of the population are silent carriers against just $0.06\%$ affected homozygotes, an $82.00$-to-$1$ shelter. At $q = 0.01$, there are $198$ hidden carriers for every individual selection can touch.

> [Callout component] Styled info-block component (ported from the feelingdesigner project at ~/projects/feelingdesigner). Renders a rounded card with a tinted background, a 1px left accent bar in the type-specific colour, a quarter-circle SVG in the top-left corner that visually "cuts" the corner, and a floating icon badge that sits half-off the top edge. Seven types are available, each with its own accent colour and icon: info (blue, Info icon, neutral information), warning (yellow, AlertCircle, subtle caution), success (blue, CheckCircle, positive confirmation), error (red, XCircle, something is wrong), thinking (orange, Brain, an insight or mental model), feeling (red, Heart, a subjective observation), and doing (yellow, Hammer, a practical step to take). Used in the post to highlight key insights, contrasts, and gotchas without breaking the prose flow.

Look at the slope of the lifted cyan arch near the $AA$ corner in the recessive-lethal scene. Mean fitness on the parabola is $\bar{w}(q) = 1 - q^2$, whose derivative $-2q$ vanishes at $q = 0$. The fitness ramp goes flat right where $a$ becomes rare, so selection runs out of gradient just as the last few percent of the allele hide inside heterozygotes.

## What the model leaves out

The Lab tracks a deterministic, infinitely large population at a single autosomal locus with constant viabilities and discrete non-overlapping generations. Real populations are finite, so random sampling (genetic drift) can carry a rare recessive allele to $q = 0$ by chance even when deterministic selection stalls.

Mutation also pushes in the opposite direction: a recurrent mutation rate $\mu$ from $A$ to $a$ holds a recessive lethal at a mutation-selection balance of $q_{\text{eq}} = \sqrt{\mu}$, so $\mu = 10^{-4}$ keeps $q$ near $0.01$ indefinitely.

Inbreeding and population structure change the geometry as well. Sustained inbreeding ($F > 0$) holds the population below the Hardy-Weinberg parabola at $R = q^2 + Fpq$, exposing more recessive homozygotes to selection and speeding up clearance. Finally, sex-linked loci follow a different recursion because hemizygous males expose single recessive copies directly, and multi-locus linkage or frequency-dependent fitness can break the monotonic climb of mean fitness.

## Reading further

- [Open the standalone Lab](/lab/hardy-weinberg-simplex/)
- G. H. Hardy, "Mendelian Proportions in a Mixed Population", *Science* 28 (1908), pp. 49-50: the half-page letter answering Yule's objection.
- Wilhelm Weinberg, "Über den Nachweis der Vererbung beim Menschen", *Jahreshefte des Vereins für vaterländische Naturkunde in Württemberg* 64 (1908), pp. 368-382: the independent derivation and extension to multiple alleles.
- Anthony C. Allison, "Protection Afforded by Sickle-Cell Trait Against Subtertian Malarial Infection", *British Medical Journal* 1 (1954), pp. 290-294: the classic field evidence for heterozygote advantage in human haemoglobin.
- John H. Gillespie, *Population Genetics: A Concise Guide* (2nd ed., Johns Hopkins University Press, 2004): chapters 1 and 3 develop viability selection, the De Finetti diagram and genetic load.
