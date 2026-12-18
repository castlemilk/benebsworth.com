'use client'
import dynamic from 'next/dynamic'
import type { ComponentType } from 'react'
import { ScrollReveal } from '@/components/ui/scroll-reveal'

const loading = () => null

function revealify<T extends object>(Comp: ComponentType<T>) {
  return function Revealed(props: T) {
    return <ScrollReveal><Comp {...props} /></ScrollReveal>
  }
}

export const IngressFlowBasic = dynamic(() => import('./istio-flows').then(m => ({ default: m.IngressFlowBasic })), { ssr: false, loading })
export const EgressFlowBasic = dynamic(() => import('./istio-flows').then(m => ({ default: m.EgressFlowBasic })), { ssr: false, loading })
export const EgressFlowAdvanced = dynamic(() => import('./istio-flows').then(m => ({ default: m.EgressFlowAdvanced })), { ssr: false, loading })

export const FfnnFlow = dynamic(() => import('./neural-graphs').then(m => ({ default: m.FfnnFlow })), { ssr: false, loading })
export const RnnFlow = dynamic(() => import('./neural-graphs').then(m => ({ default: m.RnnFlow })), { ssr: false, loading })
export const LstmFlow = dynamic(() => import('./neural-graphs').then(m => ({ default: m.LstmFlow })), { ssr: false, loading })
export const VaeFlow = dynamic(() => import('./neural-graphs').then(m => ({ default: m.VaeFlow })), { ssr: false, loading })
export const GanFlow = dynamic(() => import('./neural-graphs').then(m => ({ default: m.GanFlow })), { ssr: false, loading })
export const TransformerFlow = dynamic(() => import('./neural-graphs').then(m => ({ default: m.TransformerFlow })), { ssr: false, loading })

export const LabCanvas = dynamic(() => import('./lab-canvas').then(m => ({ default: m.LabCanvas })), { ssr: false, loading })
export const LabSide = dynamic(() => import('./lab-canvas').then(m => ({ default: m.LabSide })), { ssr: false, loading })

export const ColorLegend = dynamic(() => import('./color-legend').then(m => ({ default: m.ColorLegend })), { ssr: false, loading })
export const ZooMiniMap = dynamic(() => import('./zoo-mini-map').then(m => ({ default: m.ZooMiniMap })), { ssr: false, loading })
export const PllDiagram = dynamic(() => import('./pll-diagram').then(m => ({ default: m.PllDiagram })), { ssr: false, loading })
export const AttentionHeatmap = dynamic(() => import('./attention-heatmap').then(m => ({ default: m.AttentionHeatmap })), { ssr: false, loading })
export const SoftmaxLab = dynamic(() => import('./softmax-lab').then(m => ({ default: m.SoftmaxLab })), { ssr: false, loading })
export const TokenSampler = dynamic(() => import('./token-sampler').then(m => ({ default: m.TokenSampler })), { ssr: false, loading })
export const MoEBlock = dynamic(() => import('./moe-block').then(m => ({ default: m.MoEBlock })), { ssr: false, loading })
export const HashTableDemo = dynamic(() => import('./hash-table-demo').then(m => ({ default: m.HashTableDemo })), { ssr: false, loading })
export const ConstraintCascadeDemo = dynamic(() => import('./constraint-cascade-demo').then(m => ({ default: m.ConstraintCascadeDemo })), { ssr: false, loading })
export const DataBuildDemo = revealify(dynamic(() => import('./data-build-demo').then(m => ({ default: m.DataBuildDemo })), { ssr: false, loading }))
export const ArchitectureLedgerDemo = revealify(dynamic(() => import('./architecture-ledger-demo').then(m => ({ default: m.ArchitectureLedgerDemo })), { ssr: false, loading }))
export const DispatchTimelineDemo = revealify(dynamic(() => import('./dispatch-timeline-demo').then(m => ({ default: m.DispatchTimelineDemo })), { ssr: false, loading }))
export const TrainingMemoryDemo = revealify(dynamic(() => import('./training-memory-demo').then(m => ({ default: m.TrainingMemoryDemo })), { ssr: false, loading }))
export const SelectionInequalityDemo = revealify(dynamic(() => import('./selection-inequality-demo').then(m => ({ default: m.SelectionInequalityDemo })), { ssr: false, loading }))
export const QuantizationTradeoffDemo = revealify(dynamic(() => import('./quantization-tradeoff-demo').then(m => ({ default: m.QuantizationTradeoffDemo })), { ssr: false, loading }))
export const RooflineExplorerDemo = revealify(dynamic(() => import('./roofline-explorer-demo').then(m => ({ default: m.RooflineExplorerDemo })), { ssr: false, loading }))
export const PipelineDilutionDemo = revealify(dynamic(() => import('./pipeline-dilution-demo').then(m => ({ default: m.PipelineDilutionDemo })), { ssr: false, loading }))
export const HeadroomKneeDemo = revealify(dynamic(() => import('./headroom-knee-demo').then(m => ({ default: m.HeadroomKneeDemo })), { ssr: false, loading }))
export const StalenessEconDemo = revealify(dynamic(() => import('./staleness-econ-demo').then(m => ({ default: m.StalenessEconDemo })), { ssr: false, loading }))
export const FairnessCriteriaDemo = revealify(dynamic(() => import('./fairness-criteria-demo').then(m => ({ default: m.FairnessCriteriaDemo })), { ssr: false, loading }))
export const CohortBlindnessDemo = revealify(dynamic(() => import('./cohort-blindness-demo').then(m => ({ default: m.CohortBlindnessDemo })), { ssr: false, loading }))
export const FloorIsBandwidthDemo = revealify(dynamic(() => import('./floor-is-bandwidth-demo').then(m => ({ default: m.FloorIsBandwidthDemo })), { ssr: false, loading }))
export const CheckpointIntervalDemo = revealify(dynamic(() => import('./checkpoint-interval-demo').then(m => ({ default: m.CheckpointIntervalDemo })), { ssr: false, loading }))
export const AlphaBetaDemo = revealify(dynamic(() => import('./alpha-beta-demo').then(m => ({ default: m.AlphaBetaDemo })), { ssr: false, loading }))
export const FleetScalingDemo = revealify(dynamic(() => import('./fleet-scaling-demo').then(m => ({ default: m.FleetScalingDemo })), { ssr: false, loading }))
export const PrefillDecodeDemo = revealify(dynamic(() => import('./prefill-decode-demo').then(m => ({ default: m.PrefillDecodeDemo })), { ssr: false, loading }))
export const DriftMonitorDemo = revealify(dynamic(() => import('./drift-monitor-demo').then(m => ({ default: m.DriftMonitorDemo })), { ssr: false, loading }))
export const LocalityBoundDemo = dynamic(() => import('./locality-bound-demo').then(m => ({ default: m.LocalityBoundDemo })), { ssr: false, loading })
export const StorageEngineSim = dynamic(() => import('./storage-engine-sim').then(m => ({ default: m.StorageEngineSim })), { ssr: false, loading })

export const ParallelismRace = dynamic(() => import('./parallelism-race').then(m => ({ default: m.ParallelismRace })), { ssr: false, loading })
export const EmbeddingSpace = dynamic(() => import('./embedding-space').then(m => ({ default: m.EmbeddingSpace })), { ssr: false, loading })
export const PositionalEncoder = dynamic(() => import('./positional-encoder').then(m => ({ default: m.PositionalEncoder })), { ssr: false, loading })
export const ResidualStream = dynamic(() => import('./residual-stream').then(m => ({ default: m.ResidualStream })), { ssr: false, loading })
export const FfnStep = dynamic(() => import('./ffn-step').then(m => ({ default: m.FfnStep })), { ssr: false, loading })
export const GaltonBoard = dynamic(() => import('./galton-board').then(m => ({ default: m.GaltonBoard })), { ssr: false, loading })
export const ComputeGraph = dynamic(() => import('./compute-graph').then(m => ({ default: m.ComputeGraph })), { ssr: false, loading })
export const EntropyMixing = dynamic(() => import('./entropy-mixing').then(m => ({ default: m.EntropyMixing })), { ssr: false, loading })
export const DiffusionLoop = dynamic(() => import('./diffusion-loop').then(m => ({ default: m.DiffusionLoop })), { ssr: false, loading })
export const NoiseSchedule = dynamic(() => import('./diffusion-loop').then(m => ({ default: m.NoiseSchedule })), { ssr: false, loading })
export const DctBlock = dynamic(() => import('./dct-block').then(m => ({ default: m.DctBlock })), { ssr: false, loading })
export const GameOfLife = dynamic(() => import('./game-of-life').then(m => ({ default: m.GameOfLife })), { ssr: false, loading })

export const KvCacheCompressor = dynamic(() => import('./kv-cache-compressor').then(m => ({ default: m.KvCacheCompressor })), { ssr: false, loading })
export const KvQuantDial = dynamic(() => import('./kv-quant-dial').then(m => ({ default: m.KvQuantDial })), { ssr: false, loading })
export const KvEvictionWindow = dynamic(() => import('./kv-eviction-window').then(m => ({ default: m.KvEvictionWindow })), { ssr: false, loading })
export const KvAblationLedger = dynamic(() => import('./kv-ablation-ledger').then(m => ({ default: m.KvAblationLedger })), { ssr: false, loading })
export const KvContextHistogram = dynamic(() => import('./kv-context-histogram').then(m => ({ default: m.KvContextHistogram })), { ssr: false, loading })

export const MemoryHierarchyChart = dynamic(() => import('./memory-chip-ecosystem').then(m => ({ default: m.MemoryHierarchyChart })), { ssr: false, loading })
export const DramRefreshCell = dynamic(() => import('./memory-chip-ecosystem').then(m => ({ default: m.DramRefreshCell })), { ssr: false, loading })
export const MemoryPackagingTradeoff = dynamic(() => import('./memory-chip-ecosystem').then(m => ({ default: m.MemoryPackagingTradeoff })), { ssr: false, loading })
export const AiMemorySizer = dynamic(() => import('./memory-chip-ecosystem').then(m => ({ default: m.AiMemorySizer })), { ssr: false, loading })
export const MemoryMarketBars = dynamic(() => import('./memory-chip-ecosystem').then(m => ({ default: m.MemoryMarketBars })), { ssr: false, loading })
export const MemoryKnowledgeGraph = dynamic(() => import('./memory-chip-ecosystem').then(m => ({ default: m.MemoryKnowledgeGraph })), { ssr: false, loading })
export const DeepSpecEli5Flow = dynamic(() => import('./deepspec-eli5-flow').then(m => ({ default: m.DeepSpecEli5Flow })), { ssr: false, loading })
export const DeepSpecArchitecture = dynamic(() => import('./deepspec-architecture').then(m => ({ default: m.DeepSpecArchitecture })), { ssr: false, loading })

// Cutting-edge expansion: reasoning, state-space models (Mamba), QEC, diffusion policy.
export const ReasoningTree = dynamic(() => import('./reasoning-tree').then(m => ({ default: m.ReasoningTree })), { ssr: false, loading })
export const ComputeScaling = dynamic(() => import('./compute-scaling').then(m => ({ default: m.ComputeScaling })), { ssr: false, loading })
export const CostRace = dynamic(() => import('./cost-race').then(m => ({ default: m.CostRace })), { ssr: false, loading })
export const SelectiveScan = dynamic(() => import('./selective-scan').then(m => ({ default: m.SelectiveScan })), { ssr: false, loading })
export const SurfaceCodeLattice = dynamic(() => import('./surface-code-lattice').then(m => ({ default: m.SurfaceCodeLattice })), { ssr: false, loading })
export const ThresholdCurve = dynamic(() => import('./threshold-curve').then(m => ({ default: m.ThresholdCurve })), { ssr: false, loading })
export const DenoisingPlanner = dynamic(() => import('./denoising-planner').then(m => ({ default: m.DenoisingPlanner })), { ssr: false, loading })
export const ModeCollapseStrip = dynamic(() => import('./mode-collapse-strip').then(m => ({ default: m.ModeCollapseStrip })), { ssr: false, loading })

// Cosmology flagship widgets (black-hole-cosmology essay).
export const SchwarzschildCalculator = dynamic(() => import('./schwarzschild-calculator').then(m => ({ default: m.SchwarzschildCalculator })), { ssr: false, loading })
export const HolographicReduction = dynamic(() => import('./holographic-reduction').then(m => ({ default: m.HolographicReduction })), { ssr: false, loading })
export const NestedUniverses = dynamic(() => import('./nested-universes').then(m => ({ default: m.NestedUniverses })), { ssr: false, loading })
export const WhiteHoleBounce = dynamic(() => import('./white-hole-bounce').then(m => ({ default: m.WhiteHoleBounce })), { ssr: false, loading })

// Bklit-inspired reusable benchmark & performance comparison charts.
export const BenchmarkBars = dynamic(() => import('./benchmark-charts').then(m => ({ default: m.BenchmarkBars })), { ssr: false, loading })
export const BenchmarkDumbbell = dynamic(() => import('./benchmark-charts').then(m => ({ default: m.BenchmarkDumbbell })), { ssr: false, loading })
export const BenchmarkProgression = dynamic(() => import('./benchmark-charts').then(m => ({ default: m.BenchmarkProgression })), { ssr: false, loading })
export const BenchmarkRings = dynamic(() => import('./benchmark-charts').then(m => ({ default: m.BenchmarkRings })), { ssr: false, loading })
export const FlameChart = dynamic(() => import('./flame-chart').then(m => ({ default: m.FlameChart })), { ssr: false, loading })

// Specialty client islands: keep SSR HTML (ssr: true) while splitting JS/CSS
// so posts that do not use them never download charts, @ui-sdk, TrailKit or Spatial catalogs.
export const KolibriExplorers = dynamic(() => import('@/components/study/kolibri-explorers').then(m => ({ default: m.KolibriExplorers })))
export const AudioOverview = dynamic(() => import('./audio-overview').then(m => ({ default: m.AudioOverview })))
export const AttentionCostCurve = dynamic(() => import('./attention-cost-curve').then(m => ({ default: m.AttentionCostCurve })))
export const DeltaMemory = dynamic(() => import('./delta-memory').then(m => ({ default: m.DeltaMemory })))
export const AttnResDepth = dynamic(() => import('./attn-res-depth').then(m => ({ default: m.AttnResDepth })))
export const TrailMap = dynamic(() => import('./trailkit/trail-map').then(m => ({ default: m.TrailMap })))
export const TrailSummary = dynamic(() => import('./trailkit/trail-summary').then(m => ({ default: m.TrailSummary })))
export const Stages = dynamic(() => import('./trailkit/stages').then(m => ({ default: m.Stages })))
export const Stage = dynamic(() => import('./trailkit/stages').then(m => ({ default: m.Stage })))
export const Checkpoint = dynamic(() => import('./trailkit/stages').then(m => ({ default: m.Checkpoint })))
export const TrailGrid = dynamic(() => import('./trailkit/trail-grid').then(m => ({ default: m.TrailGrid })))
export const Stop = dynamic(() => import('./trailkit/stop').then(m => ({ default: m.Stop })))
export const Landmark = dynamic(() => import('./trailkit/landmark').then(m => ({ default: m.Landmark })))
export const Quest = dynamic(() => import('./trailkit/quest').then(m => ({ default: m.Quest })))
export const Flora = dynamic(() => import('./trailkit/species').then(m => ({ default: m.Flora })))
export const Fauna = dynamic(() => import('./trailkit/species').then(m => ({ default: m.Fauna })))
export const GearList = dynamic(() => import('./trailkit/gear').then(m => ({ default: m.GearList })))
export const Gear = dynamic(() => import('./trailkit/gear').then(m => ({ default: m.Gear })))
export const TrailFigure = dynamic(() => import('./trailkit/trail-figure').then(m => ({ default: m.TrailFigure })))
export const StageProfile = dynamic(() => import('./trailkit/stage-profile').then(m => ({ default: m.StageProfile })))
export const UniverseScale = dynamic(() => import('./universe-scale-embed').then(m => ({ default: m.UniverseScale })))
export const BlackHoleSim = dynamic(() => import('./black-hole-sim-embed').then(m => ({ default: m.BlackHoleSim })))
export const ArtifactFrame = dynamic(() => import('./artifact-frame').then(m => ({ default: m.ArtifactFrame })))
export const SpatialLab = dynamic(() => import('./spatial-lab').then(m => ({ default: m.SpatialLab })))
export const UsbIdentityChain = dynamic(() => import('./usb-wifi-diagrams').then(m => ({ default: m.UsbIdentityChain })))
export const DriverLayerStack = dynamic(() => import('./usb-wifi-diagrams').then(m => ({ default: m.DriverLayerStack })))
export const BringupTimeline = dynamic(() => import('./usb-wifi-diagrams').then(m => ({ default: m.BringupTimeline })))
export const InteractiveStudy = dynamic(() => import('./interactive-study').then(m => ({ default: m.InteractiveStudy })))
export const AnnotatedBlock = dynamic(() => import('./annotated-block').then(m => ({ default: m.AnnotatedBlock })))
export const AnnotationTarget = dynamic(() => import('./annotated-block').then(m => ({ default: m.AnnotationTarget })))
export const MarginNote = dynamic(() => import('./annotated-block').then(m => ({ default: m.MarginNote })))
