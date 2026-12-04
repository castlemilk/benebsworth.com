# Brief: An inverter lives on the corners of a cube

**Audience and level.** Master's level power electronics or drives. Assumes three-phase phasors, the Clarke transform and PWM as a cycle-averaged duty.

**Thesis.** The three leg duties of a two-level inverter are a point in a unit cube. A three-wire load sees only the projection along the (1, 1, 1) diagonal. Sine PWM stays in the cube's mid-plane section (inscribed radius 1/2 in Clarke units), while the projection of the whole cube is a hexagon 2/√3 times larger (inscribed radius 1/√3). Zero-sequence injection is a slide along the diagonal to where the cube is wider, and the 15.47% is the ratio of the two hexagons.

**The failed prediction.** "The largest undistorted sine a bus V_dc can give is V_dc/2 per phase, when the sine touches the rails." True for the mid-plane slice only.

**Assumptions held fixed.** Stiff bus, ideal switches, balanced three-wire star load with floating neutral, cycle-averaged voltages in units of V_dc, amplitude-invariant Clarke transform, M = phase amplitude / (V_dc/2), duties measured from the negative rail.

**Outline.**
1. Opening: the rail-to-rail prediction, the 15.5% it misses, 331 V against 382 V from a 400 V supply.
2. Eight states, three duties, one cube: duties (eq. 1), Clarke (eq. 2), section hexagon versus shadow hexagon. Still: duty-cube.webp.
3. Sliding along the diagonal: worked frame M = 1.1, θ = 0; min-max offset (eq. 3); peak duty and the limit (eq. 4); the Lab; clipping cost. Still: saddle.svg.
4. Dwell times are the gaps between the duties: van der Broeck dwell times (eq. 5); sorting identity and the six tetrahedra (eq. 6); equivalence with carrier PWM; DPWM1 and third harmonic; limiting cases. Still: limit.svg.
5. What the cube leaves out: six-step comparison, mains example, averages only, dead time, common-mode voltage, overmodulation, multilevel.
6. Reading further.
