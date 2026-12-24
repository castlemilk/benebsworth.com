import type { CameraView, SpatialParams } from './types'

/**
 * Third spatial collection (December 2026): ten university, master's and doctoral studies.
 * Each slug has a model in `models/<slug>.ts`, a lesson in `lessons/<slug>.ts` and a linked
 * plate in `components/lab/spatial/diagrams/<slug>.tsx`.
 */
export const GRADUATE_STUDIES = [
  { slug: 'intermediate-axis', blogSlug: 'a-spinning-wingnut-flips-with-no-torque', level: 'university' },
  { slug: 'ewald-sphere', blogSlug: 'a-still-crystal-barely-diffracts', level: 'university' },
  { slug: 'morse-torus', blogSlug: 'flooding-a-doughnut-counts-its-holes', level: 'masters' },
  { slug: 'backbone-helix', blogSlug: 'two-angles-wind-a-protein-helix', level: 'masters' },
  { slug: 'radiation-belt', blogSlug: 'a-trapped-proton-keeps-three-clocks', level: 'masters' },
  { slug: 'space-vector', blogSlug: 'an-inverter-lives-on-the-corners-of-a-cube', level: 'masters' },
  { slug: 'hopf-fibration', blogSlug: 'every-circle-here-links-every-other', level: 'doctoral' },
  { slug: 'belt-trick', blogSlug: 'two-full-turns-undo-themselves', level: 'doctoral' },
  { slug: 'jahn-teller', blogSlug: 'a-molecule-that-cannot-keep-its-symmetry', level: 'doctoral' },
  { slug: 'supercoiling', blogSlug: 'a-twisted-loop-must-writhe', level: 'doctoral' },
  // Fourth spatial collection (December 2026): forty university-level studies across all eight desks.
  // Mathematics
  { slug: 'gauss-bonnet-saddle', blogSlug: 'bending-paper-never-changes-its-curvature', level: 'university' },
  { slug: 'brachistochrone-cycloid', blogSlug: 'the-fastest-path-downhill-drops-past-the-finish', level: 'university' },
  { slug: 'minimal-soap-film', blogSlug: 'why-a-soap-film-snaps-before-the-rings-are-two-radii-apart', level: 'university' },
  { slug: 'spherical-harmonics-spectrum', blogSlug: 'why-a-sphere-only-rings-at-integer-squares', level: 'university' },
  { slug: 'gram-schmidt-qr', blogSlug: 'why-classic-gram-schmidt-loses-orthogonality', level: 'university' },
  // Physics
  { slug: 'rutherford-scattering', blogSlug: 'how-one-backward-alpha-particle-shrank-the-atom', level: 'university' },
  { slug: 'foucault-pendulum', blogSlug: 'the-floor-turns-under-a-pendulum-slower-than-the-earth', level: 'university' },
  { slug: 'stern-gerlach-chain', blogSlug: 'measuring-spin-sideways-erases-what-you-just-knew', level: 'university' },
  { slug: 'larmor-rabi-resonance', blogSlug: 'a-tiny-sideways-field-can-flip-a-spin-upside-down', level: 'university' },
  { slug: 'bragg-laue-diffraction', blogSlug: 'why-a-crystal-only-reflects-at-magic-angles', level: 'university' },
  // Electrical Engineering
  { slug: 'nyquist-contour', blogSlug: 'why-an-unstable-plant-can-still-be-stabilised-by-feedback', level: 'university' },
  { slug: 'matched-filter-chirp', blogSlug: 'how-radar-sees-a-pulse-buried-below-the-noise', level: 'university' },
  { slug: 'ofdm-cyclic-prefix', blogSlug: 'why-wi-fi-copies-the-end-of-every-symbol-to-the-front', level: 'university' },
  { slug: 'kalman-covariance', blogSlug: 'how-a-kalman-filter-weighs-a-noisy-sensor-against-physics', level: 'university' },
  { slug: 'mimo-spatial-multiplexing', blogSlug: 'how-two-antennas-double-bandwidth-in-the-same-air', level: 'university' },
  // Chemistry
  { slug: 'huckel-benzene', blogSlug: 'why-six-pi-electrons-stabilise-a-ring-and-four-destabilise-it', level: 'university' },
  { slug: 'diels-alder-fmo', blogSlug: 'why-four-plus-two-cycloaddition-works-in-the-dark-and-two-plus-two-does-not', level: 'university' },
  { slug: 'crystal-field-splitting', blogSlug: 'why-iron-complexes-flip-from-magnetic-to-non-magnetic', level: 'university' },
  { slug: 'lennard-jones-phase', blogSlug: 'two-exponents-predict-when-argon-melts-and-boils', level: 'university' },
  { slug: 'arrhenius-saddle-pes', blogSlug: 'why-a-reaction-climbs-a-mountain-pass-instead-of-going-straight', level: 'university' },
  // Life Sciences
  { slug: 'hodgkin-huxley-spike', blogSlug: 'why-a-neuron-cannot-fire-half-a-spike', level: 'university' },
  { slug: 'enzyme-allostery-mwc', blogSlug: 'why-haemoglobin-holds-tight-in-the-lungs-and-lets-go-in-muscle', level: 'university' },
  { slug: 'sir-epidemic-manifold', blogSlug: 'why-stopping-an-epidemic-never-needs-vaccinating-everyone', level: 'university' },
  { slug: 'phyllotaxis-golden-angle', blogSlug: 'why-a-sunflower-head-counts-in-fibonacci-pairs', level: 'university' },
  { slug: 'wright-fisher-drift', blogSlug: 'why-most-beneficial-mutations-still-die-out', level: 'university' },
  // Earth & Space
  { slug: 'coriolis-rossby-waves', blogSlug: 'why-jet-stream-meanders-drift-west-against-an-eastward-wind', level: 'university' },
  { slug: 'hohmann-transfer', blogSlug: 'to-catch-a-spaceship-ahead-of-you-fire-your-brakes', level: 'university' },
  { slug: 'milankovitch-insolation', blogSlug: 'why-a-circular-orbit-wont-stop-ice-ages', level: 'university' },
  { slug: 'ekman-spiral', blogSlug: 'why-wind-pushes-surface-ocean-water-ninety-degrees-sideways', level: 'university' },
  { slug: 'magnetosphere-bow-shock', blogSlug: 'where-the-solar-wind-stops-ten-earth-radii-upwind', level: 'university' },
  // AI & Machine Learning
  { slug: 'rope-rotary-embeddings', blogSlug: 'why-rotating-pairs-of-numbers-teaches-a-transformer-distance', level: 'university' },
  { slug: 'double-descent-ridge', blogSlug: 'why-adding-more-parameters-makes-a-model-overfit-then-recover', level: 'university' },
  { slug: 'diffusion-score-flow', blogSlug: 'how-reversing-noise-turns-a-cloud-into-a-manifold', level: 'university' },
  { slug: 'lora-low-rank-subspace', blogSlug: 'why-fine-tuning-a-billion-weights-lives-in-a-flat-subspace', level: 'university' },
  { slug: 'softmax-temperature-simplex', blogSlug: 'how-temperature-bends-the-probability-simplex', level: 'university' },
  // Cosmology
  { slug: 'kerr-ergosphere', blogSlug: 'why-you-cannot-stand-still-outside-a-spinning-black-hole', level: 'university' },
  { slug: 'friedmann-phase-plane', blogSlug: 'why-a-flat-universe-still-has-three-fates', level: 'university' },
  { slug: 'baryon-acoustic-oscillations', blogSlug: 'the-frozen-sound-wave-half-a-billion-light-years-wide', level: 'university' },
  { slug: 'roche-lobe-overflow', blogSlug: 'how-one-star-steals-mass-through-a-saddle-point', level: 'university' },
  { slug: 'chandrasekhar-degeneracy', blogSlug: 'why-heavier-white-dwarfs-are-smaller-until-they-vanish', level: 'university' },
  // Fifth spatial collection (December 2026): twenty university and master's studies across all eight desks.
  // Mathematics
  { slug: 'dandelin-spheres', blogSlug: 'two-spheres-in-a-cone-find-the-foci-of-an-ellipse', level: 'university' },
  { slug: 'delaunay-paraboloid-lift', blogSlug: 'lifting-points-onto-a-paraboloid-triangulates-them', level: 'masters' },
  { slug: 'stokes-surface-independence', blogSlug: 'any-surface-on-the-same-loop-catches-the-same-curl', level: 'university' },
  // Physics
  { slug: 'bessel-drum-modes', blogSlug: 'a-drum-cannot-play-a-harmonic-series', level: 'university' },
  { slug: 'relativistic-aberration', blogSlug: 'at-ninety-percent-of-light-speed-the-sky-crowds-ahead', level: 'university' },
  { slug: 'arago-spot', blogSlug: 'a-round-shadow-has-a-bright-centre', level: 'university' },
  // Electrical Engineering
  { slug: 'skin-effect-conductor', blogSlug: 'mains-current-avoids-the-middle-of-a-thick-wire', level: 'university' },
  { slug: 'symmetrical-components', blogSlug: 'any-unbalanced-three-phase-fault-is-three-balanced-sets', level: 'university' },
  { slug: 'hertzian-dipole-detachment', blogSlug: 'how-a-field-line-lets-go-of-an-antenna', level: 'masters' },
  // Chemistry
  { slug: 'cyclohexane-pucker-sphere', blogSlug: 'a-six-membered-ring-flips-across-a-sphere-of-shapes', level: 'masters' },
  { slug: 'madelung-sum', blogSlug: 'the-sum-that-holds-salt-together-depends-on-how-you-add-it', level: 'university' },
  // Life Sciences
  { slug: 'cochlear-tonotopy', blogSlug: 'the-inner-ear-unrolls-pitch-along-a-spiral', level: 'university' },
  { slug: 'murray-branching', blogSlug: 'why-an-arterys-radius-cubed-is-shared-by-its-branches', level: 'university' },
  // Earth & Space
  { slug: 'euler-pole-plates', blogSlug: 'every-tectonic-plate-turns-about-a-pole', level: 'university' },
  { slug: 'sun-synchronous-j2', blogSlug: 'earths-bulge-keeps-a-satellite-in-step-with-the-sun', level: 'university' },
  // AI & Machine Learning
  { slug: 'relu-folding-regions', blogSlug: 'a-relu-network-folds-space-into-flat-facets', level: 'university' },
  { slug: 'momentum-ravine', blogSlug: 'why-momentum-crosses-a-ravine-that-stalls-gradient-descent', level: 'university' },
  { slug: 'high-dimensional-sphere', blogSlug: 'in-high-dimensions-nearly-all-of-a-sphere-sits-at-its-equator', level: 'masters' },
  // Cosmology
  { slug: 'cosmic-horizons-light-cone', blogSlug: 'galaxies-receding-faster-than-light-are-still-in-view', level: 'masters' },
  { slug: 'schwarzschild-isco', blogSlug: 'no-circular-orbit-survives-inside-three-schwarzschild-radii', level: 'university' },
  // Sixth spatial collection (December 2026): ten high-school-to-university studies across all eight desks.
  { slug: 'projectile-envelope', blogSlug: 'why-forty-five-degrees-is-rarely-the-best-launch-angle', level: 'high-school' },
  { slug: 'snell-rainbow-caustic', blogSlug: 'why-a-rainbow-is-always-at-forty-two-degrees', level: 'high-school' },
  { slug: 'archimedes-hat-box', blogSlug: 'every-belt-around-a-sphere-has-the-same-area', level: 'high-school' },
  { slug: 'titration-buffer-surface', blogSlug: 'why-one-extra-drop-flips-a-titration-by-six-ph-units', level: 'high-school' },
  { slug: 'hardy-weinberg-simplex', blogSlug: 'why-recessive-genes-never-disappear-on-their-own', level: 'first-year' },
  { slug: 'wheatstone-bridge-sensitivity', blogSlug: 'why-a-balanced-bridge-measures-one-part-in-a-million', level: 'first-year' },
  { slug: 'kepler-equal-areas', blogSlug: 'every-orbit-draws-a-perfect-circle-in-velocity-space', level: 'university' },
  { slug: 'euler-buckling-pitchfork', blogSlug: 'why-a-straight-ruler-snaps-sideways-at-one-exact-load', level: 'university' },
  { slug: 'pca-variance-ellipsoid', blogSlug: 'why-rotating-your-axes-drops-half-your-dimensions-for-free', level: 'university' },
  { slug: 'laplace-harmonic-membrane', blogSlug: 'why-a-heated-plate-can-never-have-a-hot-spot-in-the-middle', level: 'university' },
] as const

export type GraduateSlug = typeof GRADUATE_STUDIES[number]['slug']
export const isGraduateStudy = (slug: string) => GRADUATE_STUDIES.some(study => study.slug === slug)

/**
 * A static figure for the companion essay, rendered from the lesson by
 * `scripts/render-graduate-studies.mts`. Export `stills: SpatialStill[]` from the lesson module.
 */
export type SpatialStill = {
  /** File stem, written beside the essay in both content/ and public/. */
  name: string
  /** `plate` renders the linked diagram to SVG; `scene` renders the projected 3D frame to WebP. */
  kind: 'plate' | 'scene'
  /** Merged over the lesson defaults. */
  params?: SpatialParams
  /** Timeline position as a fraction of one cycle, 0 to 1. */
  fraction: number
  view?: CameraView
}
