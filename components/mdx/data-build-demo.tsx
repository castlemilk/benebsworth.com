'use client'

/**
 * DataBuildDemo — a broken data build fails by succeeding.
 *
 * The reader injects one of three real defect shapes into a dataset build
 * pipeline and chooses how much validation the team bothered to write. A
 * packet flows left to right through the stages; schema and statistical
 * gates catch what they can. Whatever gets through reaches deployment with
 * every checkmark green — and the accuracy sags anyway, because the defect
 * was never in the code.
 *
 * The cost model is the essay's point: detection distance is the multiplier.
 * Caught at ingestion, a defect costs one rejected batch. Caught in
 * production, every downstream artifact — features, splits, releases, the
 * trained model, the validation evidence — must be rebuilt.
 *
 * Stage-stepped animation on a timer; self-contained React + SVG, no deps.
 */

import { useEffect, useMemo, useRef, useState } from 'react'

/* ------------------------------------------------------------------ *
 * Model — the pipeline, the defects, the gates
 * ------------------------------------------------------------------ */

type DefectId = 'zip' | 'mic' | 'stale'
type ValidationLevel = 'none' | 'schema' | 'full'

type Stage = {
  id: string
  label: string
  /** engineer-days to rebuild/revalidate this stage's artifact */
  cost: number
}

const STAGES: Stage[] = [
  { id: 'sources', label: 'sources', cost: 0 },
  { id: 'ingest', label: 'ingest', cost: 0 },
  { id: 'transform', label: 'transform', cost: 5 },
  { id: 'release', label: 'release', cost: 3 },
  { id: 'train', label: 'train', cost: 10 },
  { id: 'deploy', label: 'deploy', cost: 15 },
]

const DEFECTS: Record<
  DefectId,
  { label: string; short: string; caughtBy: 'schema' | 'statistical' | null }
> = {
  zip: {
    label: 'ZIP column retyped as float',
    short: 'retyped column',
    caughtBy: 'schema',
  },
  mic: {
    label: 'new microphone revision',
    short: 'mic revision',
    caughtBy: 'statistical',
  },
  stale: {
    label: 'fraud corpus 6 months stale',
    short: 'stale corpus',
    caughtBy: 'statistical',
  },
}

/** Stage index at which each gate sits: schema guards ingest, statistics guard the split/release boundary. */
const SCHEMA_GATE_AT = 1 // ingest
const STATS_GATE_AT = 3 // after transform, before split+release

const C_GREEN = '#34d399'
const C_AMBER = '#f59e0b'
const C_RED = '#ef4444'
const C_VIOLET = '#7c5cff'

/**
 * Where does this defect stop, given the validation level?
 * Returns the stage index the packet reaches before stopping.
 */
function terminalStage(defect: DefectId, level: ValidationLevel): { stage: number; caughtBy: 'schema' | 'statistical' | null } {
  const caught = DEFECTS[defect].caughtBy
  if (level === 'none') return { stage: STAGES.length - 1, caughtBy: null }
  if (caught === 'schema') return { stage: SCHEMA_GATE_AT, caughtBy: 'schema' }
  // statistical defects pass the schema gate no matter what
  if (level === 'full') return { stage: STATS_GATE_AT, caughtBy: 'statistical' }
  return { stage: STAGES.length - 1, caughtBy: null }
}

/** Rebuild cost: every artifact downstream of sources that hardened before detection. */
function rebuildCost(terminal: number, caught: boolean): number {
  if (!caught) return STAGES.reduce((acc, s) => acc + s.cost, 0) // everything, incl. production damage
  // caught at a gate: artifacts strictly before the gate's stage exist but are batch-scoped — cheap
  return STAGES.slice(0, terminal).reduce((acc, s) => acc + s.cost, 0)
}

const STEP_MS = 520

export function DataBuildDemo() {
  const [defect, setDefect] = useState<DefectId>('mic')
  const [level, setLevel] = useState<ValidationLevel>('schema')
  const [pos, setPos] = useState(-1) // packet stage index; -1 = idle at sources
  const [running, setRunning] = useState(false)
  const [finished, setFinished] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const outcome = useMemo(() => terminalStage(defect, level), [defect, level])
  const caught = outcome.caughtBy !== null
  const cost = useMemo(() => rebuildCost(outcome.stage, caught), [outcome, caught])

  useEffect(() => {
    // reset on any control change
    if (timer.current) clearTimeout(timer.current)
    setPos(-1)
    setRunning(false)
    setFinished(false)
    return () => {
      if (timer.current) clearTimeout(timer.current)
    }
  }, [defect, level])

  useEffect(() => {
    if (!running) return
    if (pos >= outcome.stage) {
      setRunning(false)
      setFinished(true)
      return
    }
    timer.current = setTimeout(() => setPos((p) => p + 1), STEP_MS)
    return () => {
      if (timer.current) clearTimeout(timer.current)
    }
  }, [running, pos, outcome.stage])

  const run = () => {
    if (timer.current) clearTimeout(timer.current)
    setPos(0)
    setFinished(false)
    setRunning(true)
  }

  /* ---------------- layout ---------------- */
  const W = 680
  const padX = 20
  const nodeW = 88
  const gap = (W - padX * 2 - STAGES.length * nodeW) / (STAGES.length - 1)
  const nodeY = 84
  const nodeH = 46
  const svgH = 200
  const cx = (i: number) => padX + i * (nodeW + gap) + nodeW / 2
  const x0 = (i: number) => padX + i * (nodeW + gap)

  const packetX = pos < 0 ? cx(0) : cx(Math.min(pos, STAGES.length - 1))
  const packetVisible = pos >= 0

  const defectBtn = (id: DefectId) => (
    <button
      key={id}
      onClick={() => setDefect(id)}
      style={{
        padding: '6px 12px',
        borderRadius: 8,
        border: '1px solid var(--border)',
        background: defect === id ? C_RED : 'transparent',
        color: defect === id ? '#fff' : 'var(--foreground)',
        fontSize: 13,
        cursor: 'pointer',
      }}
    >
      {DEFECTS[id].label}
    </button>
  )

  const levelBtn = (lv: ValidationLevel, label: string) => (
    <button
      key={lv}
      onClick={() => setLevel(lv)}
      style={{
        padding: '6px 12px',
        borderRadius: 8,
        border: '1px solid var(--border)',
        background: level === lv ? C_VIOLET : 'transparent',
        color: level === lv ? '#fff' : 'var(--foreground)',
        fontSize: 13,
        cursor: 'pointer',
      }}
    >
      {label}
    </button>
  )

  const gateActive = (gate: 'schema' | 'statistical') =>
    gate === 'schema' ? level !== 'none' : level === 'full'

  const verdict = useMemo(() => {
    if (!finished) return ''
    if (!caught) {
      if (defect === 'zip') return 'the float column parses cleanly, trains cleanly, and corrupts every downstream feature. the build is green and wrong.'
      if (defect === 'mic') return 'valid audio, wrong distribution. nothing alarms — the model just stops hearing the new devices.'
      return 'perfect schema, wrong world. the corpus is immaculate and six months dead.'
    }
    if (outcome.caughtBy === 'schema') return 'type mismatch at ingestion. the schema is the type system, and this is the compile error.'
    if (defect === 'mic') return 'PSI divergence on the acoustic features — the statistical gate is the integration test.'
    return 'the freshness window catches the corpus age before a single feature hardens.'
  }, [finished, caught, defect, outcome.caughtBy])

  return (
    <div
      style={{
        border: '1px solid var(--border)',
        borderRadius: 14,
        padding: '20px 20px 14px',
        background: 'var(--card, rgba(127,127,127,0.04))',
      }}
    >
      {/* defect picker */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10, alignItems: 'center' }}>
        <span style={{ fontSize: 12.5, opacity: 0.7, minWidth: 88 }}>inject defect</span>
        {(Object.keys(DEFECTS) as DefectId[]).map(defectBtn)}
      </div>

      {/* validation level + run */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 16, alignItems: 'center' }}>
        <span style={{ fontSize: 12.5, opacity: 0.7, minWidth: 88 }}>validation</span>
        {levelBtn('none', 'none — the hope strategy')}
        {levelBtn('schema', 'schema only')}
        {levelBtn('full', 'schema + statistical')}
        <button
          onClick={run}
          style={{
            marginLeft: 'auto',
            padding: '7px 16px',
            borderRadius: 8,
            border: 'none',
            background: running ? 'var(--border)' : C_GREEN,
            color: running ? 'var(--foreground)' : '#10231a',
            fontWeight: 700,
            fontSize: 13,
            cursor: running ? 'default' : 'pointer',
          }}
          disabled={running}
        >
          {running ? 'building…' : finished ? 'run again' : 'run the build'}
        </button>
      </div>

      <svg viewBox={`0 0 ${W} ${svgH}`} width="100%" role="img" aria-label="A dataset build pipeline with injectable defects and validation gates">
        {/* edges */}
        {STAGES.slice(0, -1).map((s, i) => (
          <line
            key={s.id}
            x1={x0(i) + nodeW}
            y1={nodeY + nodeH / 2}
            x2={x0(i + 1)}
            y2={nodeY + nodeH / 2}
            stroke="var(--foreground)"
            strokeWidth={1.2}
            opacity={0.3}
          />
        ))}

        {/* schema gate — at ingest entry */}
        <g opacity={gateActive('schema') ? 1 : 0.18}>
          <rect
            x={x0(SCHEMA_GATE_AT) - gap / 2 - 3}
            y={nodeY - 14}
            width={6}
            height={nodeH + 28}
            rx={3}
            fill={C_AMBER}
          />
          <text
            x={x0(SCHEMA_GATE_AT) - gap / 2}
            y={nodeY - 22}
            fontSize={10.5}
            fontWeight={700}
            fill={C_AMBER}
            textAnchor="middle"
          >
            schema
          </text>
        </g>

        {/* statistical gate — after transform */}
        <g opacity={gateActive('statistical') ? 1 : 0.18}>
          <rect
            x={x0(STATS_GATE_AT) - gap / 2 - 3}
            y={nodeY - 14}
            width={6}
            height={nodeH + 28}
            rx={3}
            fill={C_VIOLET}
          />
          <text
            x={x0(STATS_GATE_AT) - gap / 2}
            y={nodeY - 22}
            fontSize={10.5}
            fontWeight={700}
            fill={C_VIOLET}
            textAnchor="middle"
          >
            statistical
          </text>
        </g>

        {/* stage nodes */}
        {STAGES.map((s, i) => {
          const passed = pos > i || (finished && pos >= i && (caught ? i < outcome.stage : true))
          const isTerminal = finished && i === outcome.stage
          const failedHere = isTerminal && !caught && i === STAGES.length - 1
          const caughtHere = isTerminal && caught
          return (
            <g key={s.id}>
              <rect
                x={x0(i)}
                y={nodeY}
                width={nodeW}
                height={nodeH}
                rx={9}
                fill={
                  caughtHere
                    ? C_AMBER
                    : failedHere
                      ? C_GREEN
                      : passed
                        ? C_GREEN
                        : 'transparent'
                }
                opacity={caughtHere ? 0.9 : passed || failedHere ? 0.75 : 1}
                stroke="var(--border)"
                strokeWidth={passed || isTerminal ? 0 : 1.2}
              />
              <text
                x={cx(i)}
                y={nodeY + nodeH / 2 + 1}
                fontSize={11.5}
                fontWeight={600}
                fill={passed || isTerminal ? '#10231a' : 'var(--foreground)'}
                textAnchor="middle"
                dominantBaseline="middle"
              >
                {s.label}
              </text>
              {/* the green tick of false confidence */}
              {passed && !caughtHere && (
                <text x={cx(i)} y={nodeY - 8} fontSize={11} fill={C_GREEN} textAnchor="middle" fontWeight={800}>
                  ✓
                </text>
              )}
              {caughtHere && (
                <text x={cx(i)} y={nodeY - 8} fontSize={11} fill={C_AMBER} textAnchor="middle" fontWeight={800}>
                  ✕ rejected
                </text>
              )}
            </g>
          )
        })}

        {/* accuracy sag at deploy — the silence made visible */}
        {finished && !caught && (
          <g>
            <text x={W - padX} y={nodeY + nodeH + 22} fontSize={11.5} fill={C_RED} textAnchor="end" fontWeight={700}>
              accuracy 94.1 → 89.7 · no alarm raised
            </text>
          </g>
        )}
        {finished && caught && (
          <text
            x={cx(outcome.stage) < 150 ? padX : cx(outcome.stage) > W - 200 ? W - padX : cx(outcome.stage)}
            y={nodeY + nodeH + 22}
            fontSize={11.5}
            fill={C_GREEN}
            textAnchor={cx(outcome.stage) < 150 ? 'start' : cx(outcome.stage) > W - 200 ? 'end' : 'middle'}
            fontWeight={700}
          >
            defect stopped here — nothing downstream hardened
          </text>
        )}

        {/* the defect packet */}
        {packetVisible && (
          <g>
            <circle cx={packetX} cy={nodeY} r={7} fill={C_RED} opacity={0.95} stroke="#fff" strokeWidth={1.2} />
            <text x={packetX} y={nodeY + 0.5} fontSize={8} fill="#fff" textAnchor="middle" dominantBaseline="middle" fontWeight={800}>
              ✕
            </text>
          </g>
        )}

        {/* lane caption */}
        <text x={padX} y={30} fontSize={11.5} fill="var(--foreground)" opacity={0.6}>
          every stage does competent work — the defect is upstream of all of them
        </text>
      </svg>

      {/* readouts */}
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 14, flexWrap: 'wrap', margin: '8px 0 12px', minHeight: 30 }}>
        {finished ? (
          <>
            <span style={{ fontSize: 22, fontWeight: 800, color: cost === 0 ? C_GREEN : cost < 10 ? C_AMBER : C_RED, fontVariantNumeric: 'tabular-nums' }}>
              {cost === 0 ? 'cost ≈ 0' : `${cost} engineer-days to rebuild`}
            </span>
            <span style={{ fontSize: 13.5, opacity: 0.85 }}>{verdict}</span>
          </>
        ) : (
          <span style={{ fontSize: 13.5, opacity: 0.6, fontStyle: 'italic' }}>
            pick a defect and a validation level, then run the build
          </span>
        )}
      </div>

      <div
        style={{
          border: '1px dashed var(--border)',
          borderRadius: 10,
          padding: '10px 14px',
          fontSize: 13.5,
          lineHeight: 1.55,
          opacity: 0.92,
        }}
      >
        <strong>Schemas prove the data is well-formed; statistics prove it is the right data.</strong> The retyped
        column is the compile error — type checking catches it where it enters. But the microphone revision is
        perfectly well-formed audio, and the stale corpus is perfectly well-formed fraud data. Well-formed and
        wrong is exactly what integration tests exist for, which is what the statistical gate is. Detection
        distance is the whole bill: caught at ingestion the defect costs a rejected batch, and caught in
        production it costs the features, the splits, the releases, the training runs, the validation evidence —
        everything that hardened downstream of a corrupted source.
      </div>

      <p style={{ fontSize: 12.5, opacity: 0.62, margin: '12px 2px 2px', lineHeight: 1.5, textAlign: 'center' }}>
        Rebuild costs are illustrative engineer-days; the ratios are the argument. Asynchronous statistical checks
        (PSI, K-S, freshness windows) run off the hot path over windows of accepted data.
      </p>
    </div>
  )
}
