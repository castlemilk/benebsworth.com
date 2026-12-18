import { SPATIAL_CATALOG } from './spatial/catalog'

export const LAB_POSTERS: Record<string, string> = {
  ...Object.fromEntries(SPATIAL_CATALOG.map(entry => [entry.slug, `/blog/${entry.blogSlug}/hero.webp`])),
  'aliasing-and-nyquist': '/lab/previews/aliasing-and-nyquist.webp',
  'am-modulation': '/lab/previews/am-modulation.webp',
  'band-structure': '/lab/previews/band-structure.webp',
  'black-hole-sim': '/lab/previews/black-hole-sim.webp',
  'black-hole': '/lab/previews/black-hole.webp',
  'bloch-sphere': '/lab/previews/bloch-sphere.webp',
  'bode-plotter': '/lab/previews/bode-plotter.webp',
  'boids-flocking': '/lab/previews/boids-flocking.webp',
  'chaos-sensitivity': '/lab/previews/chaos-sensitivity.webp',
  'circuit-sim': '/lab/previews/circuit-sim.webp',
  'cmb-sky': '/lab/previews/cmb-sky.webp',
  'complex-maps-and-airfoils': '/lab/previews/complex-maps-and-airfoils.webp',
  'conformal-grid': '/lab/previews/conformal-grid.webp',
  'constellation-plot': '/lab/previews/constellation-plot.webp',
  'cosmic-expansion': '/lab/previews/cosmic-expansion.webp',
  'coupled-oscillators': '/lab/previews/coupled-oscillators.webp',
  'cyclic-automaton': '/lab/previews/cyclic-automaton.webp',
  'dot-lattice': '/lab/previews/dot-lattice.webp',
  'double-pendulum': '/lab/previews/double-pendulum.webp',
  'exoplanet-transit': '/lab/previews/exoplanet-transit.webp',
  'eye-diagram': '/lab/previews/eye-diagram.webp',
  'feedback-stability-margins': '/lab/previews/feedback-stability-margins.webp',
  'fft-spectrum': '/lab/previews/fft-spectrum.webp',
  'fine-tuning': '/lab/previews/fine-tuning.webp',
  'flow-field': '/lab/previews/flow-field.webp',
  'flow-streams': '/lab/previews/flow-streams.webp',
  'fourier-series': '/lab/previews/fourier-series.webp',
  'gradient-descent': '/lab/previews/gradient-descent.webp',
  'gravitational-lensing': '/lab/previews/gravitational-lensing.webp',
  'gw-chirp': '/lab/previews/gw-chirp.webp',
  'holographic-bound': '/lab/previews/holographic-bound.webp',
  'hr-diagram': '/lab/previews/hr-diagram.webp',
  'inverse-kinematics': '/lab/previews/inverse-kinematics.webp',
  'ising-model': '/lab/previews/ising-model.webp',
  'k-means': '/lab/previews/k-means.webp',
  'kinetic-gas': '/lab/previews/kinetic-gas.webp',
  'logistic-bifurcation': '/lab/previews/logistic-bifurcation.webp',
  'lorenz-attractor': '/lab/previews/lorenz-attractor.webp',
  'mandelbrot-julia': '/lab/previews/mandelbrot-julia.webp',
  'mesh-wave': '/lab/previews/mesh-wave.webp',
  'metaball-bloom': '/lab/previews/metaball-bloom.webp',
  'neural-boundary': '/lab/previews/neural-boundary.webp',
  'orbits': '/lab/previews/orbits.webp',
  'pathfinding': '/lab/previews/pathfinding.webp',
  'phase-portrait': '/lab/previews/phase-portrait.webp',
  'pid-tuner': '/lab/previews/pid-tuner.webp',
  'pll-lock-in': '/lab/previews/pll-lock-in.webp',
  'pole-zero': '/lab/previews/pole-zero.webp',
  'quantum-tunneling': '/lab/previews/quantum-tunneling.webp',
  'random-walk': '/lab/previews/random-walk.webp',
  'reaction-diffusion': '/lab/previews/reaction-diffusion.webp',
  'ripple-grid': '/lab/previews/ripple-grid.webp',
  'rlc-resonance': '/lab/previews/rlc-resonance.webp',
  'rotation-curve': '/lab/previews/rotation-curve.webp',
  'self-attention': '/lab/previews/self-attention.webp',
  'smith-chart': '/lab/previews/smith-chart.webp',
  'spacetime-curvature': '/lab/previews/spacetime-curvature.webp',
  'spirograph-rose': '/lab/previews/spirograph-rose.webp',
  'starfield': '/lab/previews/starfield.webp',
  'transmission-line': '/lab/previews/transmission-line.webp',
  'truchet-tiles': '/lab/previews/truchet-tiles.webp',
  'turing-patterns': '/lab/previews/turing-patterns.webp',
  'universe-scale': '/lab/previews/universe-scale.jpg',
  'voronoi-bloom': '/lab/previews/voronoi-bloom.webp',
  'wave-superposition': '/lab/previews/wave-superposition.webp',
}

export function labPosterFor(slug: string): string | undefined {
  return LAB_POSTERS[slug]
}

/**
 * Compact card thumbnail for lab index grids and homepage preview matrices.
 * Full-resolution `labPosterFor()` stays intact for OpenGraph image generation
 * and knowledge-graph indexing.
 */
export function labThumbFor(slug: string): string | undefined {
  return LAB_POSTERS[slug] ? `/lab-thumbs/${slug}-560.webp` : undefined
}
