import type { SpatialLesson } from './types'

type LessonModule = Promise<{ default?: SpatialLesson } & Record<string, unknown>>

/** The original collection ships one module per desk; later lessons ship one module per lab. */
const DESK_MODULES: Record<string, () => Promise<SpatialLesson[]>> = {
  maths: () => import('./maths').then(m => m.mathsLessons),
  physics: () => import('./physics').then(m => m.physicsLessons),
  engineering: () => import('./engineering').then(m => m.engineeringLessons),
}
const DESK_OF_SLUG: Record<string, keyof typeof DESK_MODULES> = {
  'singular-values': 'maths', 'parallel-transport': 'maths', 'complex-roots': 'maths',
  'polarisation': 'physics', 'group-velocity': 'physics', 'gyroscope': 'physics',
  'phased-array': 'engineering', 'rotating-field': 'engineering', 'waveguide': 'engineering', 'poynting-flow': 'engineering',
}
/** One chunk per lesson: `lib/lab/spatial/lessons/<slug>.ts` exports `lesson`. */
export const LESSON_MODULES: Record<string, () => LessonModule> = {
  'kelvin-shear': () => import('./lessons/kelvin-shear'),
  'hatano-nelson': () => import('./lessons/hatano-nelson'),
  'hydrogen-orbitals': () => import('./lessons/hydrogen-orbitals'),
  'vsepr': () => import('./lessons/vsepr'),
  'close-packing': () => import('./lessons/close-packing'),
  'virus-capsid': () => import('./lessons/virus-capsid'),
  'shell-coiling': () => import('./lessons/shell-coiling'),
  'dna-grooves': () => import('./lessons/dna-grooves'),
  'seasons': () => import('./lessons/seasons'),
  'tides': () => import('./lessons/tides'),
  'seismic-shadow': () => import('./lessons/seismic-shadow'),
  'lagrange-points': () => import('./lessons/lagrange-points'),
  'intermediate-axis': () => import('./lessons/intermediate-axis'),
  'ewald-sphere': () => import('./lessons/ewald-sphere'),
  'morse-torus': () => import('./lessons/morse-torus'),
  'backbone-helix': () => import('./lessons/backbone-helix'),
  'radiation-belt': () => import('./lessons/radiation-belt'),
  'space-vector': () => import('./lessons/space-vector'),
  'hopf-fibration': () => import('./lessons/hopf-fibration'),
  'belt-trick': () => import('./lessons/belt-trick'),
  'jahn-teller': () => import('./lessons/jahn-teller'),
  'supercoiling': () => import('./lessons/supercoiling'),
  'gauss-bonnet-saddle': () => import('./lessons/gauss-bonnet-saddle'),
  'brachistochrone-cycloid': () => import('./lessons/brachistochrone-cycloid'),
  'minimal-soap-film': () => import('./lessons/minimal-soap-film'),
  'spherical-harmonics-spectrum': () => import('./lessons/spherical-harmonics-spectrum'),
  'gram-schmidt-qr': () => import('./lessons/gram-schmidt-qr'),
  'rutherford-scattering': () => import('./lessons/rutherford-scattering'),
  'foucault-pendulum': () => import('./lessons/foucault-pendulum'),
  'stern-gerlach-chain': () => import('./lessons/stern-gerlach-chain'),
  'larmor-rabi-resonance': () => import('./lessons/larmor-rabi-resonance'),
  'bragg-laue-diffraction': () => import('./lessons/bragg-laue-diffraction'),
  'nyquist-contour': () => import('./lessons/nyquist-contour'),
  'matched-filter-chirp': () => import('./lessons/matched-filter-chirp'),
  'ofdm-cyclic-prefix': () => import('./lessons/ofdm-cyclic-prefix'),
  'kalman-covariance': () => import('./lessons/kalman-covariance'),
  'mimo-spatial-multiplexing': () => import('./lessons/mimo-spatial-multiplexing'),
  'huckel-benzene': () => import('./lessons/huckel-benzene'),
  'diels-alder-fmo': () => import('./lessons/diels-alder-fmo'),
  'crystal-field-splitting': () => import('./lessons/crystal-field-splitting'),
  'lennard-jones-phase': () => import('./lessons/lennard-jones-phase'),
  'arrhenius-saddle-pes': () => import('./lessons/arrhenius-saddle-pes'),
  'hodgkin-huxley-spike': () => import('./lessons/hodgkin-huxley-spike'),
  'enzyme-allostery-mwc': () => import('./lessons/enzyme-allostery-mwc'),
  'sir-epidemic-manifold': () => import('./lessons/sir-epidemic-manifold'),
  'phyllotaxis-golden-angle': () => import('./lessons/phyllotaxis-golden-angle'),
  'wright-fisher-drift': () => import('./lessons/wright-fisher-drift'),
  'coriolis-rossby-waves': () => import('./lessons/coriolis-rossby-waves'),
  'hohmann-transfer': () => import('./lessons/hohmann-transfer'),
  'milankovitch-insolation': () => import('./lessons/milankovitch-insolation'),
  'ekman-spiral': () => import('./lessons/ekman-spiral'),
  'magnetosphere-bow-shock': () => import('./lessons/magnetosphere-bow-shock'),
  'rope-rotary-embeddings': () => import('./lessons/rope-rotary-embeddings'),
  'double-descent-ridge': () => import('./lessons/double-descent-ridge'),
  'diffusion-score-flow': () => import('./lessons/diffusion-score-flow'),
  'lora-low-rank-subspace': () => import('./lessons/lora-low-rank-subspace'),
  'softmax-temperature-simplex': () => import('./lessons/softmax-temperature-simplex'),
  'kerr-ergosphere': () => import('./lessons/kerr-ergosphere'),
  'friedmann-phase-plane': () => import('./lessons/friedmann-phase-plane'),
  'baryon-acoustic-oscillations': () => import('./lessons/baryon-acoustic-oscillations'),
  'roche-lobe-overflow': () => import('./lessons/roche-lobe-overflow'),
  'chandrasekhar-degeneracy': () => import('./lessons/chandrasekhar-degeneracy'),
  'dandelin-spheres': () => import('./lessons/dandelin-spheres'),
  'delaunay-paraboloid-lift': () => import('./lessons/delaunay-paraboloid-lift'),
  'stokes-surface-independence': () => import('./lessons/stokes-surface-independence'),
  'bessel-drum-modes': () => import('./lessons/bessel-drum-modes'),
  'relativistic-aberration': () => import('./lessons/relativistic-aberration'),
  'arago-spot': () => import('./lessons/arago-spot'),
  'skin-effect-conductor': () => import('./lessons/skin-effect-conductor'),
  'symmetrical-components': () => import('./lessons/symmetrical-components'),
  'hertzian-dipole-detachment': () => import('./lessons/hertzian-dipole-detachment'),
  'cyclohexane-pucker-sphere': () => import('./lessons/cyclohexane-pucker-sphere'),
  'madelung-sum': () => import('./lessons/madelung-sum'),
  'cochlear-tonotopy': () => import('./lessons/cochlear-tonotopy'),
  'murray-branching': () => import('./lessons/murray-branching'),
  'euler-pole-plates': () => import('./lessons/euler-pole-plates'),
  'sun-synchronous-j2': () => import('./lessons/sun-synchronous-j2'),
  'relu-folding-regions': () => import('./lessons/relu-folding-regions'),
  'momentum-ravine': () => import('./lessons/momentum-ravine'),
  'high-dimensional-sphere': () => import('./lessons/high-dimensional-sphere'),
  'cosmic-horizons-light-cone': () => import('./lessons/cosmic-horizons-light-cone'),
  'schwarzschild-isco': () => import('./lessons/schwarzschild-isco'),
  'projectile-envelope': () => import('./lessons/projectile-envelope'),
  'snell-rainbow-caustic': () => import('./lessons/snell-rainbow-caustic'),
  'archimedes-hat-box': () => import('./lessons/archimedes-hat-box'),
  'titration-buffer-surface': () => import('./lessons/titration-buffer-surface'),
  'hardy-weinberg-simplex': () => import('./lessons/hardy-weinberg-simplex'),
  'wheatstone-bridge-sensitivity': () => import('./lessons/wheatstone-bridge-sensitivity'),
  'kepler-equal-areas': () => import('./lessons/kepler-equal-areas'),
  'euler-buckling-pitchfork': () => import('./lessons/euler-buckling-pitchfork'),
  'pca-variance-ellipsoid': () => import('./lessons/pca-variance-ellipsoid'),
  'laplace-harmonic-membrane': () => import('./lessons/laplace-harmonic-membrane'),
}

export async function loadSpatialLesson(slug: string): Promise<SpatialLesson> {
  const desk = DESK_OF_SLUG[slug]
  if (desk) {
    const lesson = (await DESK_MODULES[desk]()).find(item => item.slug === slug)
    if (lesson) return lesson
  }
  const loader = LESSON_MODULES[slug]
  if (loader) {
    const mod = await loader()
    const lesson = (mod.lesson ?? mod.default) as SpatialLesson | undefined
    if (lesson?.slug === slug) return lesson
  }
  const { curveLesson } = await import('./curve-studies')
  const curve = curveLesson(slug)
  if (curve) return curve
  throw new Error(`Unknown spatial lesson: ${slug}`)
}
