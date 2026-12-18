'use client'
import dynamic from 'next/dynamic'
import { lazy, Suspense, useEffect, useRef, useState, type ComponentProps, type ComponentType } from 'react'
import { ScrollReveal } from '@/components/ui/scroll-reveal'

const loading = () => null

function revealify<T extends object>(Comp: ComponentType<T>) {
  return function Revealed(props: T) {
    return <ScrollReveal><Comp {...props} /></ScrollReveal>
  }
}

/**
 * Viewport + post-load idle React.lazy wrapper for client-only MDX demos (`ssr: false`).
 * Keeps widget JS chunks off the critical FCP/LCP path while still hydrating
 * immediately when scrolled within 500px — or during browser idle after
 * window.load so in-page find, screen readers, anchor links, and E2E tests
 * always see every interactive figure.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function lazyOnVisible<C extends ComponentType<any>>(
  loader: () => Promise<{ default: C }>,
): ComponentType<ComponentProps<C>> {
  const Lazy = lazy(loader)
  return function ViewportLazy(props: ComponentProps<C>) {
    const ref = useRef<HTMLDivElement>(null)
    const [visible, setVisible] = useState(false)

    useEffect(() => {
      const el = ref.current
      if (!el || typeof IntersectionObserver === 'undefined') {
        setVisible(true)
        return
      }
      let active = true
      let idleId: number | null = null
      let timerId: ReturnType<typeof setTimeout> | null = null

      const reveal = () => {
        if (!active) return
        active = false
        observer.disconnect()
        setVisible(true)
      }

      const scheduleIdleReveal = () => {
        if (!active) return
        if (typeof window.requestIdleCallback === 'function') {
          idleId = window.requestIdleCallback(reveal, { timeout: 600 })
        } else {
          timerId = setTimeout(reveal, 200)
        }
      }

      const observer = new IntersectionObserver(
        ([entry]) => {
          if (!entry?.isIntersecting) return
          reveal()
        },
        { rootMargin: '500px 0px' },
      )
      observer.observe(el)

      if (document.readyState === 'complete') {
        scheduleIdleReveal()
      } else {
        window.addEventListener('load', scheduleIdleReveal, { once: true })
      }

      return () => {
        active = false
        observer.disconnect()
        window.removeEventListener('load', scheduleIdleReveal)
        if (idleId !== null && typeof window.cancelIdleCallback === 'function') {
          window.cancelIdleCallback(idleId)
        }
        if (timerId !== null) clearTimeout(timerId)
      }
    }, [])

    if (!visible) return <div ref={ref} aria-hidden="true" />
    return (
      <Suspense fallback={null}>
        <Lazy {...props} />
      </Suspense>
    )
  }
}

export const IngressFlowBasic = lazyOnVisible(() => import('./istio-flows').then(m => ({ default: m.IngressFlowBasic })))
export const EgressFlowBasic = lazyOnVisible(() => import('./istio-flows').then(m => ({ default: m.EgressFlowBasic })))
export const EgressFlowAdvanced = lazyOnVisible(() => import('./istio-flows').then(m => ({ default: m.EgressFlowAdvanced })))

export const FfnnFlow = lazyOnVisible(() => import('./neural-graphs').then(m => ({ default: m.FfnnFlow })))
export const RnnFlow = lazyOnVisible(() => import('./neural-graphs').then(m => ({ default: m.RnnFlow })))
export const LstmFlow = lazyOnVisible(() => import('./neural-graphs').then(m => ({ default: m.LstmFlow })))
export const VaeFlow = lazyOnVisible(() => import('./neural-graphs').then(m => ({ default: m.VaeFlow })))
export const GanFlow = lazyOnVisible(() => import('./neural-graphs').then(m => ({ default: m.GanFlow })))
export const TransformerFlow = lazyOnVisible(() => import('./neural-graphs').then(m => ({ default: m.TransformerFlow })))

// LabCanvas / LabSide host direct-child wide chapter canvases evaluated on load.
export const LabCanvas = dynamic(() => import('./lab-canvas').then(m => ({ default: m.LabCanvas })), { ssr: false, loading })
export const LabSide = dynamic(() => import('./lab-canvas').then(m => ({ default: m.LabSide })), { ssr: false, loading })

export const ColorLegend = lazyOnVisible(() => import('./color-legend').then(m => ({ default: m.ColorLegend })))
export const ZooMiniMap = lazyOnVisible(() => import('./zoo-mini-map').then(m => ({ default: m.ZooMiniMap })))
export const PllDiagram = lazyOnVisible(() => import('./pll-diagram').then(m => ({ default: m.PllDiagram })))
export const AttentionHeatmap = lazyOnVisible(() => import('./attention-heatmap').then(m => ({ default: m.AttentionHeatmap })))
export const SoftmaxLab = lazyOnVisible(() => import('./softmax-lab').then(m => ({ default: m.SoftmaxLab })))
export const TokenSampler = lazyOnVisible(() => import('./token-sampler').then(m => ({ default: m.TokenSampler })))
export const MoEBlock = lazyOnVisible(() => import('./moe-block').then(m => ({ default: m.MoEBlock })))
export const HashTableDemo = lazyOnVisible(() => import('./hash-table-demo').then(m => ({ default: m.HashTableDemo })))
export const ConstraintCascadeDemo = lazyOnVisible(() => import('./constraint-cascade-demo').then(m => ({ default: m.ConstraintCascadeDemo })))
export const DataBuildDemo = revealify(lazyOnVisible(() => import('./data-build-demo').then(m => ({ default: m.DataBuildDemo }))))
export const ArchitectureLedgerDemo = revealify(lazyOnVisible(() => import('./architecture-ledger-demo').then(m => ({ default: m.ArchitectureLedgerDemo }))))
export const DispatchTimelineDemo = revealify(lazyOnVisible(() => import('./dispatch-timeline-demo').then(m => ({ default: m.DispatchTimelineDemo }))))
export const TrainingMemoryDemo = revealify(lazyOnVisible(() => import('./training-memory-demo').then(m => ({ default: m.TrainingMemoryDemo }))))
export const SelectionInequalityDemo = revealify(lazyOnVisible(() => import('./selection-inequality-demo').then(m => ({ default: m.SelectionInequalityDemo }))))
export const QuantizationTradeoffDemo = revealify(lazyOnVisible(() => import('./quantization-tradeoff-demo').then(m => ({ default: m.QuantizationTradeoffDemo }))))
export const RooflineExplorerDemo = revealify(lazyOnVisible(() => import('./roofline-explorer-demo').then(m => ({ default: m.RooflineExplorerDemo }))))
export const PipelineDilutionDemo = revealify(lazyOnVisible(() => import('./pipeline-dilution-demo').then(m => ({ default: m.PipelineDilutionDemo }))))
export const HeadroomKneeDemo = revealify(lazyOnVisible(() => import('./headroom-knee-demo').then(m => ({ default: m.HeadroomKneeDemo }))))
export const StalenessEconDemo = revealify(lazyOnVisible(() => import('./staleness-econ-demo').then(m => ({ default: m.StalenessEconDemo }))))
export const FairnessCriteriaDemo = revealify(lazyOnVisible(() => import('./fairness-criteria-demo').then(m => ({ default: m.FairnessCriteriaDemo }))))
export const CohortBlindnessDemo = revealify(lazyOnVisible(() => import('./cohort-blindness-demo').then(m => ({ default: m.CohortBlindnessDemo }))))
export const FloorIsBandwidthDemo = revealify(lazyOnVisible(() => import('./floor-is-bandwidth-demo').then(m => ({ default: m.FloorIsBandwidthDemo }))))
export const CheckpointIntervalDemo = revealify(lazyOnVisible(() => import('./checkpoint-interval-demo').then(m => ({ default: m.CheckpointIntervalDemo }))))
export const AlphaBetaDemo = revealify(lazyOnVisible(() => import('./alpha-beta-demo').then(m => ({ default: m.AlphaBetaDemo }))))
export const FleetScalingDemo = revealify(lazyOnVisible(() => import('./fleet-scaling-demo').then(m => ({ default: m.FleetScalingDemo }))))
export const PrefillDecodeDemo = revealify(lazyOnVisible(() => import('./prefill-decode-demo').then(m => ({ default: m.PrefillDecodeDemo }))))
export const DriftMonitorDemo = revealify(lazyOnVisible(() => import('./drift-monitor-demo').then(m => ({ default: m.DriftMonitorDemo }))))
export const LocalityBoundDemo = lazyOnVisible(() => import('./locality-bound-demo').then(m => ({ default: m.LocalityBoundDemo })))
export const StorageEngineSim = lazyOnVisible(() => import('./storage-engine-sim').then(m => ({ default: m.StorageEngineSim })))

export const ParallelismRace = lazyOnVisible(() => import('./parallelism-race').then(m => ({ default: m.ParallelismRace })))
export const EmbeddingSpace = lazyOnVisible(() => import('./embedding-space').then(m => ({ default: m.EmbeddingSpace })))
export const PositionalEncoder = lazyOnVisible(() => import('./positional-encoder').then(m => ({ default: m.PositionalEncoder })))
export const ResidualStream = lazyOnVisible(() => import('./residual-stream').then(m => ({ default: m.ResidualStream })))
export const FfnStep = lazyOnVisible(() => import('./ffn-step').then(m => ({ default: m.FfnStep })))
export const GaltonBoard = lazyOnVisible(() => import('./galton-board').then(m => ({ default: m.GaltonBoard })))
export const ComputeGraph = lazyOnVisible(() => import('./compute-graph').then(m => ({ default: m.ComputeGraph })))
export const EntropyMixing = lazyOnVisible(() => import('./entropy-mixing').then(m => ({ default: m.EntropyMixing })))
export const DiffusionLoop = lazyOnVisible(() => import('./diffusion-loop').then(m => ({ default: m.DiffusionLoop })))
export const NoiseSchedule = lazyOnVisible(() => import('./diffusion-loop').then(m => ({ default: m.NoiseSchedule })))
export const DctBlock = lazyOnVisible(() => import('./dct-block').then(m => ({ default: m.DctBlock })))
export const GameOfLife = lazyOnVisible(() => import('./game-of-life').then(m => ({ default: m.GameOfLife })))

export const KvCacheCompressor = lazyOnVisible(() => import('./kv-cache-compressor').then(m => ({ default: m.KvCacheCompressor })))
export const KvQuantDial = lazyOnVisible(() => import('./kv-quant-dial').then(m => ({ default: m.KvQuantDial })))
export const KvEvictionWindow = lazyOnVisible(() => import('./kv-eviction-window').then(m => ({ default: m.KvEvictionWindow })))
export const KvAblationLedger = lazyOnVisible(() => import('./kv-ablation-ledger').then(m => ({ default: m.KvAblationLedger })))
export const KvContextHistogram = lazyOnVisible(() => import('./kv-context-histogram').then(m => ({ default: m.KvContextHistogram })))

export const MemoryHierarchyChart = lazyOnVisible(() => import('./memory-chip-ecosystem').then(m => ({ default: m.MemoryHierarchyChart })))
export const DramRefreshCell = lazyOnVisible(() => import('./memory-chip-ecosystem').then(m => ({ default: m.DramRefreshCell })))
export const MemoryPackagingTradeoff = lazyOnVisible(() => import('./memory-chip-ecosystem').then(m => ({ default: m.MemoryPackagingTradeoff })))
export const AiMemorySizer = lazyOnVisible(() => import('./memory-chip-ecosystem').then(m => ({ default: m.AiMemorySizer })))
export const MemoryMarketBars = lazyOnVisible(() => import('./memory-chip-ecosystem').then(m => ({ default: m.MemoryMarketBars })))
export const MemoryKnowledgeGraph = lazyOnVisible(() => import('./memory-chip-ecosystem').then(m => ({ default: m.MemoryKnowledgeGraph })))
export const DeepSpecEli5Flow = lazyOnVisible(() => import('./deepspec-eli5-flow').then(m => ({ default: m.DeepSpecEli5Flow })))
export const DeepSpecArchitecture = lazyOnVisible(() => import('./deepspec-architecture').then(m => ({ default: m.DeepSpecArchitecture })))

// Cutting-edge expansion: reasoning, state-space models (Mamba), QEC, diffusion policy.
export const ReasoningTree = lazyOnVisible(() => import('./reasoning-tree').then(m => ({ default: m.ReasoningTree })))
export const ComputeScaling = lazyOnVisible(() => import('./compute-scaling').then(m => ({ default: m.ComputeScaling })))
export const CostRace = lazyOnVisible(() => import('./cost-race').then(m => ({ default: m.CostRace })))
export const SelectiveScan = lazyOnVisible(() => import('./selective-scan').then(m => ({ default: m.SelectiveScan })))
export const SurfaceCodeLattice = lazyOnVisible(() => import('./surface-code-lattice').then(m => ({ default: m.SurfaceCodeLattice })))
export const ThresholdCurve = lazyOnVisible(() => import('./threshold-curve').then(m => ({ default: m.ThresholdCurve })))
export const DenoisingPlanner = lazyOnVisible(() => import('./denoising-planner').then(m => ({ default: m.DenoisingPlanner })))
export const ModeCollapseStrip = lazyOnVisible(() => import('./mode-collapse-strip').then(m => ({ default: m.ModeCollapseStrip })))

// Cosmology flagship widgets (black-hole-cosmology essay).
export const SchwarzschildCalculator = lazyOnVisible(() => import('./schwarzschild-calculator').then(m => ({ default: m.SchwarzschildCalculator })))
export const HolographicReduction = lazyOnVisible(() => import('./holographic-reduction').then(m => ({ default: m.HolographicReduction })))
export const NestedUniverses = lazyOnVisible(() => import('./nested-universes').then(m => ({ default: m.NestedUniverses })))
export const WhiteHoleBounce = lazyOnVisible(() => import('./white-hole-bounce').then(m => ({ default: m.WhiteHoleBounce })))

// Bklit-inspired reusable benchmark & performance comparison charts.
export const BenchmarkBars = lazyOnVisible(() => import('./benchmark-charts').then(m => ({ default: m.BenchmarkBars })))
export const BenchmarkDumbbell = lazyOnVisible(() => import('./benchmark-charts').then(m => ({ default: m.BenchmarkDumbbell })))
export const BenchmarkProgression = lazyOnVisible(() => import('./benchmark-charts').then(m => ({ default: m.BenchmarkProgression })))
export const BenchmarkRings = lazyOnVisible(() => import('./benchmark-charts').then(m => ({ default: m.BenchmarkRings })))
export const FlameChart = lazyOnVisible(() => import('./flame-chart').then(m => ({ default: m.FlameChart })))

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
