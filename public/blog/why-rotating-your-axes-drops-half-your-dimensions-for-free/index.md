---
title: Why rotating your axes drops half your dimensions for free
date: '2026-12-24T09:00:00.000Z'
description: >-
  Correlated variables look tangled in raw coordinates, so dropping a column
  throws away real signal. Rotating onto the eigenvectors of the covariance
  matrix packs 96.97% of a 3D cloud into two axes and cuts reconstruction error
  sixfold.
labels: 'ai,machine-learning,linear-algebra,pca'
release: true
heroImage: /blog/why-rotating-your-axes-drops-half-your-dimensions-for-free/hero.webp
takeaways:
  - >-
    A 60-point 3D cloud tilted 25° out of the raw x₁x₂ plane loses 18.51% of its
    variance (MSE 0.3818) if you drop raw x₃ directly, even though its true
    thickness is only σ₃ = 0.25.
  - >-
    Rotating onto the eigenvectors of the covariance matrix Σ concentrates
    96.97% of total variance (2.0000 of 2.0625) into the first two principal
    axes and cuts orthogonal MSE to λ₃ = 0.0625, a 6.11× reduction.
  - >-
    Projecting orthogonally onto any candidate 2D plane conserves total variance
    identically by Pythagoras: projected variance plus orthogonal MSE always
    equals tr(Σ) = λ₁ + λ₂ + λ₃, so tilting 40° off optimal raises MSE from
    0.0625 to 0.8011.
  - >-
    PCA and ordinary least squares solve different geometry problems: on the
    correlated 2D slice (ρ = 0.85), PCA minimises perpendicular error (0.1500 vs
    OLS 0.1611) while OLS minimises vertical error (0.2775 vs PCA 0.3000).
markdown_url: /blog/why-rotating-your-axes-drops-half-your-dimensions-for-free/
canonical_url: >-
  https://benebsworth.com/blog/why-rotating-your-axes-drops-half-your-dimensions-for-free/
---
## Key takeaways

- A 60-point 3D cloud tilted 25° out of the raw x₁x₂ plane loses 18.51% of its variance (MSE 0.3818) if you drop raw x₃ directly, even though its true thickness is only σ₃ = 0.25.
- Rotating onto the eigenvectors of the covariance matrix Σ concentrates 96.97% of total variance (2.0000 of 2.0625) into the first two principal axes and cuts orthogonal MSE to λ₃ = 0.0625, a 6.11× reduction.
- Projecting orthogonally onto any candidate 2D plane conserves total variance identically by Pythagoras: projected variance plus orthogonal MSE always equals tr(Σ) = λ₁ + λ₂ + λ₃, so tilting 40° off optimal raises MSE from 0.0625 to 0.8011.
- PCA and ordinary least squares solve different geometry problems: on the correlated 2D slice (ρ = 0.85), PCA minimises perpendicular error (0.1500 vs OLS 0.1611) while OLS minimises vertical error (0.2775 vs PCA 0.3000).

Suppose you record three noisy sensors from a machine or pull three features from a dataset, and you want to compress the data from three numbers per row down to two. The obvious move is to drop whichever raw column has the smallest spread. Look at a tilted 3D cloud of $N = 60$ centred points with correlation $\rho = 0.85$ and out-of-plane thickness $\sigma_3 = 0.25$, pitched $25^\circ$ away from the horizontal coordinate plane. Its raw $x_3$ column has variance $0.3818$ out of a total variance of $2.0625$. Drop $x_3$ and you discard $18.51\%$ of the signal.

Nothing in the data actually needs three dimensions to that extent. The cloud is a thin, tilted slab whose thickness is only $\sigma_3 = 0.25$, which carries variance $0.25^2 = 0.0625$, or just $3.03\%$ of the total. The trouble is not the data. It is the coordinate grid you measured it in. Because the slab is tilted $25^\circ$, the long stretch of the cloud leaks into the raw $x_3$ axis.

Principal component analysis (PCA) fixes this without touching a single point in space. It computes one $3\times 3$ symmetric matrix, the sample covariance $\Sigma$, and rotates the coordinate axes onto its eigenvectors. That single orthogonal rotation packs $96.97\%$ of the total variance into two coordinates and shrinks the reconstruction error from $0.3818$ to $0.0625$, a $6.11\times$ drop, purely by turning the ruler before throwing away the third axis.

We assume basic matrix multiplication, dot products, and eigenvectors of symmetric matrices. Every point cloud in the worked examples has exact zero sample mean and $N = 60$ points. Total variance is measured as mean squared radius from the origin.

## The covariance ellipsoid hides the true axes

Stack the $N$ centred 3D data points as rows of an $N \times 3$ matrix $X$. The empirical covariance matrix summarises how the cloud stretches and tilts in every direction.

> [Equation component] Labeled display-math block (KaTeX-rendered). Wraps a `$$...$$` math expression with an optional `id` for cross-references, an explicit `number` like "(3.2)", and a short `caption` shown below in monospace muted text. The math is rendered server-side via `remark-math` + `rehype-katex` (Katex is the rendering engine, not MathJax). Use this for the *important* equations — the ones the reader should remember, the ones the post's argument hinges on. A 2,000-word post should have 3-5 numbered equations, not 30; the rest stay as inline `$...$` math in running prose. Cross-reference via `<a href="#eqn:...">equation (1)</a>`.

```latex
\Sigma = \frac{1}{N} X^\top X = V \Lambda V^\top = \sum_{k=1}^{3} \lambda_k \mathbf{v}_k \mathbf{v}_k^\top
```

$$
\Sigma = \frac{1}{N} X^\top X = V \Lambda V^\top = \sum_{k=1}^{3} \lambda_k \mathbf{v}_k \mathbf{v}_k^\top
$$

Because $\Sigma$ is real, symmetric, and positive semidefinite, the spectral theorem guarantees three real eigenvalues $\lambda_1 \ge \lambda_2 \ge \lambda_3 \ge 0$ and three mutually perpendicular unit eigenvectors $\mathbf{v}_1, \mathbf{v}_2, \mathbf{v}_3$. Geometrically, the level set $\mathbf{x}^\top \Sigma^{-1} \mathbf{x} = 4$ is the $2\sigma$ covariance ellipsoid whose semi-axes point along $\mathbf{v}_1, \mathbf{v}_2, \mathbf{v}_3$ with lengths $2\sqrt{\lambda_1}$, $2\sqrt{\lambda_2}$, and $2\sqrt{\lambda_3}$.

For our default cloud ($\rho = 0.85$, $\sigma_3 = 0.25$), Jacobi eigendecomposition of $\Sigma$ recovers the exact eigenvalues $\lambda_1 = 1.8500$ ($89.70\%$), $\lambda_2 = 0.1500$ ($7.27\%$), and $\lambda_3 = 0.0625$ ($3.03\%$). The trace $\operatorname{tr}(\Sigma) = \lambda_1 + \lambda_2 + \lambda_3 = 2.0625$ is invariant under any rotation. Rotating to $(\mathbf{v}_1, \mathbf{v}_2, \mathbf{v}_3)$ does not create or destroy variance. It concentrates variance onto the leading axes so the trailing axis carries almost nothing.

![The default aligned PCA scene: 60 white centred points inside a translucent pink 2σ covariance ellipsoid with three pink principal-axis arrows. The cyan optimal PC1–PC2 plane cuts cleanly through the long slab, amber dots sit halfway along short coral orthogonal drop lines, and the faint violet square marks the unrotated x₁x₂ plane.](/blog/why-rotating-your-axes-drops-half-your-dimensions-for-free/pca-aligned-ellipsoid.webp)

## Pythagoras locks variance and error together

Pick any 2D plane through the origin with orthonormal basis $\{\mathbf{u}_1, \mathbf{u}_2\}$ and unit normal $\mathbf{n}$. Projecting a data point $\mathbf{x}_i$ orthogonally onto that plane splits $\mathbf{x}_i$ into an in-plane shadow $\hat{\mathbf{x}}_i = \mathbf{x}_i - (\mathbf{x}_i \cdot \mathbf{n})\mathbf{n}$ and a perpendicular residual $(\mathbf{x}_i \cdot \mathbf{n})\mathbf{n}$. Because those two pieces meet at $90^\circ$, Pythagoras applies to every single point: $\|\mathbf{x}_i\|^2 = \|\hat{\mathbf{x}}_i\|^2 + (\mathbf{x}_i \cdot \mathbf{n})^2$. Averaging over all $N$ points turns geometry into the fundamental conservation law of PCA.

> [Equation component] Labeled display-math block (KaTeX-rendered). Wraps a `$$...$$` math expression with an optional `id` for cross-references, an explicit `number` like "(3.2)", and a short `caption` shown below in monospace muted text. The math is rendered server-side via `remark-math` + `rehype-katex` (Katex is the rendering engine, not MathJax). Use this for the *important* equations — the ones the reader should remember, the ones the post's argument hinges on. A 2,000-word post should have 3-5 numbered equations, not 30; the rest stay as inline `$...$` math in running prose. Cross-reference via `<a href="#eqn:...">equation (1)</a>`.

```latex
\underbrace{\frac{1}{N}\sum_{i=1}^{N}\|\hat{\mathbf{x}}_i\|^2}_{\text{projected variance}} \;+\; \underbrace{\frac{1}{N}\sum_{i=1}^{N}(\mathbf{x}_i \cdot \mathbf{n})^2}_{\text{orthogonal MSE } = \mathbf{n}^\top \Sigma \mathbf{n}} \;=\; \operatorname{tr}(\Sigma) = \lambda_1 + \lambda_2 + \lambda_3
```

$$
\underbrace{\frac{1}{N}\sum_{i=1}^{N}\|\hat{\mathbf{x}}_i\|^2}_{\text{projected variance}} \;+\; \underbrace{\frac{1}{N}\sum_{i=1}^{N}(\mathbf{x}_i \cdot \mathbf{n})^2}_{\text{orthogonal MSE } = \mathbf{n}^\top \Sigma \mathbf{n}} \;=\; \operatorname{tr}(\Sigma) = \lambda_1 + \lambda_2 + \lambda_3
$$

Equation (2) explains why two classic textbook definitions of PCA (maximising projected variance and minimising squared reconstruction error) are literally the same optimisation problem. Since the right-hand side $\operatorname{tr}(\Sigma)$ never changes, minimising $\mathbf{n}^\top \Sigma \mathbf{n}$ over unit normals $\mathbf{n}$ automatically maximises the variance left on the plane. By the Rayleigh quotient theorem, $\mathbf{n}^\top \Sigma \mathbf{n}$ hits its global minimum $\lambda_3$ when $\mathbf{n} = \mathbf{v}_3$, which puts the plane squarely on $\operatorname{span}\{\mathbf{v}_1, \mathbf{v}_2\}$.

Now tilt the candidate plane away from $\operatorname{span}\{\mathbf{v}_1, \mathbf{v}_2\}$ by an angle $\Delta\theta$ around $\mathbf{v}_2$, so its normal becomes $\mathbf{n} = -\sin(\Delta\theta)\mathbf{v}_1 + \cos(\Delta\theta)\mathbf{v}_3$. Substituting into $\mathbf{n}^\top \Sigma \mathbf{n}$ gives the exact penalty of misalignment:

> [Equation component] Labeled display-math block (KaTeX-rendered). Wraps a `$$...$$` math expression with an optional `id` for cross-references, an explicit `number` like "(3.2)", and a short `caption` shown below in monospace muted text. The math is rendered server-side via `remark-math` + `rehype-katex` (Katex is the rendering engine, not MathJax). Use this for the *important* equations — the ones the reader should remember, the ones the post's argument hinges on. A 2,000-word post should have 3-5 numbered equations, not 30; the rest stay as inline `$...$` math in running prose. Cross-reference via `<a href="#eqn:...">equation (1)</a>`.

```latex
\operatorname{MSE}(\Delta\theta) = \mathbf{n}^\top \Sigma \mathbf{n} = \lambda_1 \sin^2(\Delta\theta) + \lambda_3 \cos^2(\Delta\theta)
```

$$
\operatorname{MSE}(\Delta\theta) = \mathbf{n}^\top \Sigma \mathbf{n} = \lambda_1 \sin^2(\Delta\theta) + \lambda_3 \cos^2(\Delta\theta)
$$

At $\Delta\theta = 0^\circ$, $\operatorname{MSE}(0^\circ) = \lambda_3 = 0.0625$ and the plane retains $2.0000$ of $2.0625$ ($96.97\%$). Tilt by $\Delta\theta = 40^\circ$ and $\sin^2 40^\circ = 0.4132$ pulls a huge slice of $\lambda_1 = 1.8500$ into the drop lines: $\operatorname{MSE}(40^\circ)$ jumps to $0.8011$ ($38.84\%$ lost), nearly thirteen times worse, while captured variance falls to $1.2614$ ($61.16\%$). Add them together and you still get $1.2614 + 0.8011 = 2.0625$.

![The tilted preset (Δθ = 40°): the cyan candidate plane slices obliquely across the pink covariance ellipsoid. The coral orthogonal drop lines stretch sharply as the 60 points fall onto the misaligned plane, pushing orthogonal MSE from 0.0625 up to 0.8011.](/blog/why-rotating-your-axes-drops-half-your-dimensions-for-free/pca-tilted-residuals.webp)

> [Callout component] Styled info-block component (ported from the feelingdesigner project at ~/projects/feelingdesigner). Renders a rounded card with a tinted background, a 1px left accent bar in the type-specific colour, a quarter-circle SVG in the top-left corner that visually "cuts" the corner, and a floating icon badge that sits half-off the top edge. Seven types are available, each with its own accent colour and icon: info (blue, Info icon, neutral information), warning (yellow, AlertCircle, subtle caution), success (blue, CheckCircle, positive confirmation), error (red, XCircle, something is wrong), thinking (orange, Brain, an insight or mental model), feeling (red, Heart, a subjective observation), and doing (yellow, Hammer, a practical step to take). Used in the post to highlight key insights, contrasts, and gotchas without breaking the prose flow.

Why did dropping raw $x_3$ hurt so badly ($0.3818$ vs $0.0625$)? Because the slab sits pitched at $25^\circ$ to the horizontal $x_1 x_2$ plane. Plugging $\Delta\theta = 25^\circ$ into equation (3) gives $1.85 \sin^2 25^\circ + 0.0625 \cos^2 25^\circ = 0.3818$, the exact empirical variance $\Sigma_{33}$ of the raw $x_3$ coordinate. Unrotated feature dropping is simply a misaligned projection in disguise.

## Test the rotation in the Lab

The [PCA and the covariance ellipsoid Lab](/lab/pca-variance-ellipsoid/) opens on **Aligned PCA plane (optimal)** with the 60 amber points halfway down their coral drop lines ($t = 0.5$). The readouts confirm eigenvalues $1.8500, 0.1500, 0.0625$, captured variance $96.97\%$, and orthogonal MSE $0.0625$ against the raw $x_3$-drop MSE of $0.3818$.

> [SpatialLab component] Interactive spatial science workbench. The slug selects a mathematical or physical model with an orbitable 3D scene, parameter sliders, experiment presets, a scrubbable animation timeline, quantitative measurements, a colour legend and explicit model limitations. Play/pause, reset and camera views support careful comparisons. A projected SVG view preserves the same model and controls without WebGL. Each experiment is also available at /lab/<slug>/.

Press Play or click the stops (**Full 3D cloud**, **Halfway projection**, **Collapsed to 2D**) to watch the cloud flatten onto the cyan plane along exact perpendicular lines. Drag **Candidate plane tilt Δθ** to $40^\circ$ (or select **Tilted 40° (lost variance)**) to see the coral residuals explode. Then test **Nearly flat pancake (σ3 = 0.10)**, where PC1+PC2 captures $99.50\%$ ($2.0000$ of $2.0100$, MSE $0.0100$), and **Isotropic cloud (ρ = 0)**, where $\Sigma = I_3$ is spherical ($\lambda_1 = \lambda_2 = \lambda_3 = 1.0000$) and every plane keeps only $66.67\%$. Compression is not magic. It works only when the covariance ellipsoid is squashed.

## PCA is not ordinary least squares

People routinely confuse the first principal component with a linear regression line. Both pass through the mean of a 2D scatter cloud, yet they almost never share the same slope. Take our intrinsic 2D correlated slice $(u, v)$ where $\operatorname{Var}(u) = \operatorname{Var}(v) = 1$ and $\operatorname{Cov}(u, v) = \rho = 0.85$.

- **PCA** treats $u$ and $v$ symmetrically and minimises the **perpendicular** squared distance to the line. By symmetry the leading eigenvector is $(1, 1)/\sqrt{2}$, giving the $45^\circ$ line $v = u$ with orthogonal MSE $1 - \rho = 0.1500$ and vertical MSE $2(1 - \rho) = 0.3000$.
- **OLS regression** of $v$ on $u$ treats $u$ as noise-free and minimises the **vertical** squared distance $(v - \hat{\beta} u)^2$. Its slope is $\hat{\beta} = \operatorname{Cov}(u, v) / \operatorname{Var}(u) = \rho = 0.85$, shallower than $45^\circ$ (regression toward the mean!). Its vertical MSE is $1 - \rho^2 = 0.2775$, beating PCA's $0.3000$ vertically, while its perpendicular MSE is $(1 - \rho^2)/(1 + \rho^2) = 0.1611$, worse than PCA's $0.1500$.

![The linked plate. Top left shows the scree bars for λ₁ = 1.85 (89.7%), λ₂ = 0.15 (7.3%), and λ₃ = 0.0625 (3.0%). Top right compares the optimal PC1+PC2 variance bar against the current plane split into teal captured variance and copper orthogonal MSE. Bottom plots the 60 points in the correlated 2D slice (u, v) with the rose 45° PCA line and perpendicular residuals beside the dashed blue OLS line (slope 0.85) and vertical residuals.](/blog/why-rotating-your-axes-drops-half-your-dimensions-for-free/scree-and-ols-comparison.svg)

> [Callout component] Styled info-block component (ported from the feelingdesigner project at ~/projects/feelingdesigner). Renders a rounded card with a tinted background, a 1px left accent bar in the type-specific colour, a quarter-circle SVG in the top-left corner that visually "cuts" the corner, and a floating icon badge that sits half-off the top edge. Seven types are available, each with its own accent colour and icon: info (blue, Info icon, neutral information), warning (yellow, AlertCircle, subtle caution), success (blue, CheckCircle, positive confirmation), error (red, XCircle, something is wrong), thinking (orange, Brain, an insight or mental model), feeling (red, Heart, a subjective observation), and doing (yellow, Hammer, a practical step to take). Used in the post to highlight key insights, contrasts, and gotchas without breaking the prose flow.

When you scale up from 3 dimensions to 1,000-dimensional embeddings or high-resolution images, the same geometry runs unchanged. If 95% of variance lives in a 50-dimensional tilted ellipsoid inside $\mathbb{R}^{1000}$, raw feature selection throws away signal on every axis, while rotating into the top 50 eigenvectors drops 950 dimensions for almost free.

## What the model leaves out

PCA sees only the mean and the second-moment covariance matrix $\Sigma$. If data lies on a curved nonlinear manifold (a spiral, a sphere, or a folded sheet), a flat 2D plane slices through the curve and inflates orthogonal residuals even when the true intrinsic dimension is two.

Because PCA minimises squared Euclidean distance, it is sensitive to feature units and extreme outliers. Rescaling one column from metres to millimetres multiplies its variance by $10^6$ and pulls $\mathbf{v}_1$ straight onto that column unless features are standardised first. A single far outlier can also swing the leading eigenvector toward itself.

Finally, our 60-point cloud is Cholesky-whitened before scaling so its empirical covariance matches the exact theoretical matrix without finite-sample noise. On real finite samples, sample eigenvectors wobble, especially when two eigenvalues are close (as in the isotropic preset where any orthogonal basis is equally valid).

## Reading further

- [Open the standalone Lab](/lab/pca-variance-ellipsoid/)
- Karl Pearson, "On Lines and Planes of Closest Fit to Systems of Points in Space", *Philosophical Magazine* 2 (1901): the original geometric derivation of orthogonal least-squares planes.
- Harold Hotelling, "Analysis of a Complex of Statistical Variables into Principal Components", *Journal of Educational Psychology* 24 (1933): the variance-maximisation formulation and terminology.
- Ian T. Jolliffe, *Principal Component Analysis*, 2nd ed. (Springer, 2002): chapters 1–3 on covariance ellipsoids, scree plots, and scaling pitfalls.
- Gilbert Strang, *Linear Algebra and Learning from Data* (Wellesley-Cambridge Press, 2019): chapter I.8 connecting SVD, symmetric eigendecomposition, and low-rank approximation.
