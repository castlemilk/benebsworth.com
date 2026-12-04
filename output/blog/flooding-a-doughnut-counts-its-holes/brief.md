# Brief: Flooding a doughnut counts its holes

- Lab `morse-torus` · essay `flooding-a-doughnut-counts-its-holes` · maths desk · master's level (differential topology).
- Audience: a reader who knows surfaces in space, the Hessian at a critical point and Betti numbers from a first topology course.

## Thesis

The height function on a tilted round torus has four critical points at heights ±R sin α ± r. The flooded part changes topology only there, each change is the attachment of one cell of dimension equal to the index, and the signed count 1 − 2 + 1 = 0 is the Euler characteristic.

## The prediction that fails

Lay the torus flat. The water has two special levels, so "a bottom and a top", which by Reeb's theorem would make the surface a sphere with χ = 2. The critical sets are circles, not points (Morse-Bott). The right count is 0 + 0. Any tilt splits each circle into a minimum/saddle or saddle/maximum pair 2R sin α apart.

## Assumptions and conventions

- Round torus of revolution, ring radius R (unit of length), tube radius r, ratio 0.2 to 0.6.
- Tilt α of the axis from the vertical: 0 flat, 90° standing on edge (Milnor's picture).
- h is height above the torus centre; M_c = {h ≤ c}; index = number of negative Hessian eigenvalues.
- θ is the angle round the axis, φ round the tube, φ = 0 on the outer equator.
- Mesh counts use the full wet subcomplex of a 48 × 24 triangulation; they can lead or lag a critical height by up to 0.005 R.

## Outline

1. Opening: the flat count and the 2° correction.
2. Find where the tangent plane is level: Equations 1 to 3, the four heights, saddles on the K < 0 half, mean number of critical points 4.
3. Count handles as the water rises: Equation 4, the stage table with mesh counts, the Lab, the Reeb graph, the saddle swap at sin α = r/R and the Villarceau circles.
4. Lay it flat and the count degenerates: 2° preset, the flat preset, Bott's count (Equation 5).
5. What the flood does not tell you: model boundary (Morse homology, Morse-Smale failure of the upright torus, non-round tori); aside on saddles in optimisation and Reeb graphs in data analysis.

## Things worth an editor's eye

- Posts are AI-drafted; no personal anecdote is claimed.
- The sign-off line promises a genus-two follow-up that does not exist yet.
- `/lab/torus-winding/` is a draft, so the essay links the trefoil essay only.
