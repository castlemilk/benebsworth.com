import { describe, expect, it } from 'vitest'
import { STUDIES, STUDY_REGISTRY, geometryFor } from './model'
import { FAUNA_STUDIES } from './fauna'
import { SCIFI_PHYSICS_STUDIES } from './scifi-physics'
import { SCIFI_TECH_STUDIES } from './scifi-tech'
import { SCIFI_FORMS_STUDIES } from './scifi-forms'
import { SCIFI_COSMOS_STUDIES } from './scifi-cosmos'
import { SCIFI_QUANTUM_STUDIES } from './scifi-quantum'
import { SCIFI_CYBER_STUDIES } from './scifi-cyber'
import { SCIFI_HUD_STUDIES } from './scifi-hud'
import { SCIFI_COMPUTE_STUDIES } from './scifi-compute'
import { SCIFI_MATH_STUDIES } from './scifi-math'
import { SCIFI_ARCH_STUDIES } from './scifi-arch'
import { SCIFI_BIO_STUDIES } from './scifi-bio'
import { REAL_AEROSPACE_STUDIES } from './real-aerospace'
import { REAL_MECHA_STUDIES } from './real-mecha'
import { REAL_ENERGY_STUDIES } from './real-energy'
import { REAL_OPTICS_STUDIES } from './real-optics'
import { REAL_FAUNA_STUDIES } from './real-fauna'
import { REAL_ANATOMY_STUDIES } from './real-anatomy'
import { REAL_MATERIALS_STUDIES } from './real-materials'
import { REAL_ARCH_STUDIES } from './real-arch'
import { REAL_COMPUTE_STUDIES } from './real-compute'
import { REAL_MATH3D_STUDIES } from './real-math3d'
import { REAL_INSTRUMENTS_STUDIES } from './real-instruments'
import { REAL_HUD_STUDIES } from './real-hud'
import { STUDIO_VEHICLES_STUDIES } from './studio-vehicles'
import { STUDIO_OPTICS_ART_STUDIES } from './studio-optics-art'
import { STUDIO_MEGAFAUNA_STUDIES } from './studio-megafauna'
import { STUDIO_BOTANY_STUDIES } from './studio-botany'
import { STUDIO_SCIFI_WORLDS_STUDIES } from './studio-scifi-worlds'
import { STUDIO_ELECTRONICS_STUDIES } from './studio-electronics'
import { STUDIO_CHEMISTRY_STUDIES } from './studio-chemistry'
import { STUDIO_ARCHITECTURE_STUDIES } from './studio-architecture'
import { STUDIO_GADGETS_STUDIES } from './studio-weapons-relics'
import { STUDIO_FLUID_CHAOS_STUDIES } from './studio-fluid-chaos'
import { STUDIO_COSMOS2_STUDIES } from './studio-cosmos2'
import { renderStudySvg } from './render'
import { searchStudies } from './registry'
import { series } from './atlas'
import { homeView, spatialIds, spatialModel, spatialSvg, type SpatialId } from './spatial'

const WAVE_1_STUDIES = [
  ...FAUNA_STUDIES,
  ...SCIFI_PHYSICS_STUDIES,
  ...SCIFI_TECH_STUDIES,
  ...SCIFI_FORMS_STUDIES,
]

const WAVE_2_STUDIES = [
  ...SCIFI_COSMOS_STUDIES,
  ...SCIFI_QUANTUM_STUDIES,
  ...SCIFI_CYBER_STUDIES,
  ...SCIFI_HUD_STUDIES,
  ...SCIFI_COMPUTE_STUDIES,
  ...SCIFI_MATH_STUDIES,
  ...SCIFI_ARCH_STUDIES,
  ...SCIFI_BIO_STUDIES,
]

const WAVE_3_STUDIES = [
  ...REAL_AEROSPACE_STUDIES,
  ...REAL_MECHA_STUDIES,
  ...REAL_ENERGY_STUDIES,
  ...REAL_OPTICS_STUDIES,
  ...REAL_FAUNA_STUDIES,
  ...REAL_ANATOMY_STUDIES,
  ...REAL_MATERIALS_STUDIES,
  ...REAL_ARCH_STUDIES,
  ...REAL_COMPUTE_STUDIES,
  ...REAL_MATH3D_STUDIES,
  ...REAL_INSTRUMENTS_STUDIES,
  ...REAL_HUD_STUDIES,
]

const WAVE_4_STUDIES = [
  ...STUDIO_VEHICLES_STUDIES,
  ...STUDIO_OPTICS_ART_STUDIES,
  ...STUDIO_MEGAFAUNA_STUDIES,
  ...STUDIO_BOTANY_STUDIES,
  ...STUDIO_SCIFI_WORLDS_STUDIES,
  ...STUDIO_ELECTRONICS_STUDIES,
  ...STUDIO_CHEMISTRY_STUDIES,
  ...STUDIO_ARCHITECTURE_STUDIES,
  ...STUDIO_GADGETS_STUDIES,
  ...STUDIO_FLUID_CHAOS_STUDIES,
  ...STUDIO_COSMOS2_STUDIES,
]

const ALL_EXPANSION = [...WAVE_1_STUDIES, ...WAVE_2_STUDIES, ...WAVE_3_STUDIES, ...WAVE_4_STUDIES]

const EXPANSION_SPATIAL_IDS: readonly SpatialId[] = [
  'manta-ray-plate',
  'octopus-cephalopod',
  'bat-wing-skeleton',
  'human-brain-lateral',
  'kerr-black-hole',
  'tokamak-fusion-torus',
  'orbital-ring-station',
  'tesseract-hypercube',
  'dyson-ring-hab',
  'o-neill-cylinder',
  'quasar-blazar-jet',
  'calabi-yau-quintic',
  'e8-lie-group-petrie',
  'stargate-chevron-ring',
  'radiolarian-silica-test',
  'bacteriophage-t4-capsid',
  'nuclear-thermal-rocket',
  'vasimr-plasma-thruster',
  'stellarator-w7x-coils',
  'klein-bottle-figure8',
  'trefoil-tubular-knot',
  'fullerene-c60-buckyball',
  'gyroid-tpms-lattice',
  'tourbillon-cage-escapement',
  'great-white-shark-profile',
  'atp-synthase-rotary-motor',
  'arcology-stepped-ziggurat',
  'turbofan-bypass-cutaway',
  'concorde-supersonic-sst',
  'sr71-blackbird-mach3',
  'f1-ground-effect-car',
  'grand-piano-harp',
  'brass-armillary-sphere',
  't-rex-cranial-jaw',
  'woolly-mammoth-tusks',
  'bishop-ring-habitat',
  'bernal-sphere-habitat',
  'magnetron-anode-cavities',
  'caffeine-purine-3d',
  'ferrocene-sandwich-3d',
  'pantheon-coffered-dome',
  'eva-manned-maneuvering-unit',
  'aizawa-strange-attractor',
]

describe('880-vector studio 3D, fauna & sci-fi expansion (1,000 total studies)', () => {
  it('registers all 880 expansion studies across thirty-five modules for 1,000 total studies', () => {
    expect(WAVE_1_STUDIES).toHaveLength(100)
    expect(WAVE_2_STUDIES).toHaveLength(200)
    expect(WAVE_3_STUDIES).toHaveLength(300)
    expect(WAVE_4_STUDIES).toHaveLength(280)
    expect(ALL_EXPANSION).toHaveLength(880)
    expect(STUDIES).toHaveLength(1000)
    for (const s of ALL_EXPANSION) expect(STUDY_REGISTRY.get(s.id)).toMatchObject({ id: s.id, title: s.title })
  })

  it('keeps every expansion study bounded, deterministic and free of forbidden SVG constructs', () => {
    for (const study of ALL_EXPANSION) {
      const [param] = study.parameters
      const sampleValues = param ? [param.min, param.initial, param.max] : [undefined]
      for (const value of sampleValues) {
        const vals = param && value !== undefined ? { [param.key]: value } : {}
        const g1 = geometryFor(study, vals)
        const g2 = geometryFor(study, vals)
        expect(g1.marks.length).toBeGreaterThan(0)
        expect(g1).toEqual(g2)
      }
      const svg = renderStudySvg(study, {}, { theme: 'dark', palette: 'folio' })
      expect(svg).not.toMatch(/NaN|Infinity|<rect|<image|<script|<defs|url\(|currentColor/)
    }
  }, 20_000)

  it('indexes curated studio 3D, sci-fi, chemistry, vehicles, botany, fluid dynamics and realistic series', () => {
    expect(series['Studio 3D renders'].length).toBeGreaterThanOrEqual(200)
    expect(series['Sci-Fi & futuristic'].length).toBeGreaterThanOrEqual(500)
    expect(series['Realistic 3D & CAD'].length).toBeGreaterThanOrEqual(550)
    expect(series['Vehicles & craft'].length).toBeGreaterThanOrEqual(25)
    expect(series['Botany & mycology'].length).toBeGreaterThanOrEqual(25)
    expect(series['Chemistry & molecules'].length).toBeGreaterThanOrEqual(25)
    expect(series['Fluid & chaos'].length).toBeGreaterThanOrEqual(25)
    expect(series['Aerospace & propulsion'].length).toBeGreaterThanOrEqual(25)
    expect(series['Robotics & mecha'].length).toBeGreaterThanOrEqual(25)
    expect(series['Energy & reactors'].length).toBeGreaterThanOrEqual(25)
    expect(series['Wave physics & optics'].length).toBeGreaterThanOrEqual(25)
    expect(series['Molecular & biomedical'].length).toBeGreaterThanOrEqual(25)
    expect(series['Materials & geology'].length).toBeGreaterThanOrEqual(25)
    expect(series['3D geometry & knots'].length).toBeGreaterThanOrEqual(25)
    expect(series['Precision instruments'].length).toBeGreaterThanOrEqual(25)
    expect(series['Fauna & wildlife'].length).toBeGreaterThanOrEqual(100)

    expect(searchStudies(STUDY_REGISTRY, 'Kerr black hole')[0].id).toBe('kerr-black-hole')
    expect(searchStudies(STUDY_REGISTRY, 'ringworld')[0].id).toBe('dyson-ring-hab')
    expect(searchStudies(STUDY_REGISTRY, 'stellarator')[0].id).toBe('stellarator-w7x-coils')
    expect(searchStudies(STUDY_REGISTRY, 'Klein bottle')[0].id).toBe('klein-bottle-figure8')
    expect(searchStudies(STUDY_REGISTRY, 'turbofan')[0].id).toBe('turbofan-bypass-cutaway')
    expect(searchStudies(STUDY_REGISTRY, 'ATP synthase')[0].id).toBe('atp-synthase-rotary-motor')
    expect(searchStudies(STUDY_REGISTRY, 'Carcharodon')[0].id).toBe('great-white-shark-profile')
    expect(searchStudies(STUDY_REGISTRY, 'Concorde')[0].id).toBe('concorde-supersonic-sst')
    expect(searchStudies(STUDY_REGISTRY, 'ferrocene')[0].id).toBe('ferrocene-sandwich-3d')
    expect(searchStudies(STUDY_REGISTRY, 'Bishop Ring')[0].id).toBe('bishop-ring-habitat')
    expect(searchStudies(STUDY_REGISTRY, 'Aizawa')[0].id).toBe('aizawa-strange-attractor')
  })

  it('provides 75 3D spatial models including all 43 fauna, sci-fi and studio 3D expansion pieces', () => {
    expect(spatialIds).toHaveLength(75)
    for (const id of EXPANSION_SPATIAL_IDS) {
      expect(spatialIds).toContain(id)
      const parts = spatialModel(id)
      expect(parts.length).toBeGreaterThan(10)
      const shaded = spatialSvg(id, { ...homeView, perspective: 0.45, shading: 'shaded' }, 'dark', parts)
      const engraved = spatialSvg(id, { ...homeView, perspective: 0.45, shading: 'engraved' }, 'light', parts)
      expect(shaded).not.toMatch(/NaN|Infinity|<script|<image/)
      expect(engraved).not.toMatch(/NaN|Infinity|<script|<image/)
      expect(shaded).not.toBe(engraved)
    }
  }, 20_000)
})
