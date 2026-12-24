import type { ControlSpec, EffectModule, Params } from '@/lib/lab/types'

/**
 * Tabular Q-Learning Gridworld — real-time off-policy TD control.
 *
 * An agent explores a 2D gridworld using ε-greedy action selection and
 * updates action values after every transition via the Bellman update:
 *   Q(s, a) ← Q(s, a) + α [ r + γ max_{a'} Q(s', a') − Q(s, a) ]
 *
 * Left (~68%): live state-value heatmap V(s) = max_a Q(s, a) painted from
 * deep indigo (low) through luminous teal to warm amber (high), overlaid with
 * optimal policy arrows, crimson hazards, gold goal, and the agent's glowing
 * trail. Right (~32%): rolling episode return curve converging toward the
 * optimal return plus a live telemetry HUD.
 */

export const controls: ControlSpec[] = [
  {
    key: 'world',
    label: 'Gridworld',
    type: 'select',
    options: [
      { label: 'Cliff walk', value: 'cliff' },
      { label: 'Labyrinth maze', value: 'maze' },
      { label: 'Narrow bridge', value: 'bridge' },
    ],
  },
  { key: 'alpha', label: 'Learning rate α', type: 'range', min: 0.05, max: 0.8, step: 0.05 },
  { key: 'gamma', label: 'Discount γ', type: 'range', min: 0.5, max: 0.99, step: 0.01 },
  { key: 'epsilon', label: 'Exploration ε', type: 'range', min: 0.02, max: 0.5, step: 0.02 },
]

export const defaults: Params = {
  world: 'cliff',
  alpha: 0.3,
  gamma: 0.95,
  epsilon: 0.15,
}

/**
 * Single tabular Q-learning Bellman backup step.
 *   Q'(s, a) = Q(s, a) + α · (r + γ · max_{a'} Q(s', a') − Q(s, a))
 */
export function qBellmanUpdate(
  qSa: number,
  reward: number,
  maxNextQ: number,
  alpha: number,
  gamma: number,
): number {
  return qSa + alpha * (reward + gamma * maxNextQ - qSa)
}

const CELL_WALL = 1
const CELL_HAZARD = 2
const CELL_GOAL = 3
const CELL_START = 4

// 4 cardinal actions: 0=Up, 1=Right, 2=Down, 3=Left
const DX = [0, 1, 0, -1]
const DY = [-1, 0, 1, 0]

type WorldSpec = {
  cols: number
  rows: number
  startX: number
  startY: number
  goalX: number
  goalY: number
  goalReward: number
  hazardPenalty: number
  optimalReturn: number
  optimalSteps: number
  cells: Uint8Array
}

function buildWorld(kind: string): WorldSpec {
  if (kind === 'maze') {
    const cols = 12
    const rows = 7
    const cells = new Uint8Array(cols * rows)
    const set = (x: number, y: number, t: number) => {
      cells[y * cols + x] = t
    }
    // Walled labyrinth with two routes and two dead-end hazards
    const walls: [number, number][] = [
      [2, 1], [2, 2], [2, 3], [2, 4], [2, 5],
      [4, 0], [4, 1], [4, 2], [4, 4], [4, 5],
      [6, 2], [6, 3], [6, 4], [6, 5], [6, 6],
      [8, 0], [8, 1], [8, 2], [8, 3], [8, 5],
      [10, 2], [10, 3], [10, 4], [10, 5],
    ]
    for (const [wx, wy] of walls) set(wx, wy, CELL_WALL)
    set(5, 5, CELL_HAZARD)
    set(7, 1, CELL_HAZARD)
    set(9, 4, CELL_HAZARD)
    set(0, 6, CELL_START)
    set(11, 0, CELL_GOAL)
    return {
      cols,
      rows,
      startX: 0,
      startY: 6,
      goalX: 11,
      goalY: 0,
      goalReward: 25,
      hazardPenalty: -20,
      optimalReturn: 7,
      optimalSteps: 19,
      cells,
    }
  }

  if (kind === 'bridge') {
    const cols = 12
    const rows = 7
    const cells = new Uint8Array(cols * rows)
    const set = (x: number, y: number, t: number) => {
      cells[y * cols + x] = t
    }
    // Twin chasms flanking a 1-cell narrow shortcut bridge on row 3,
    // plus a longer safe detour along rows 0-1.
    for (let x = 3; x <= 8; x++) {
      set(x, 2, CELL_HAZARD)
      set(x, 4, CELL_HAZARD)
      set(x, 5, CELL_HAZARD)
      set(x, 6, CELL_HAZARD)
    }
    // Subtle barrier forcing either bridge (row 3) or upper walkway (row 0-1)
    set(5, 1, CELL_WALL)
    set(6, 1, CELL_WALL)
    set(0, 3, CELL_START)
    set(11, 3, CELL_GOAL)
    return {
      cols,
      rows,
      startX: 0,
      startY: 3,
      goalX: 11,
      goalY: 3,
      goalReward: 25,
      hazardPenalty: -35,
      optimalReturn: 15,
      optimalSteps: 11,
      cells,
    }
  }

  // Classic Sutton & Barto cliff-walk (12×5)
  const cols = 12
  const rows = 5
  const cells = new Uint8Array(cols * rows)
  const set = (x: number, y: number, t: number) => {
    cells[y * cols + x] = t
  }
  for (let x = 1; x <= 10; x++) set(x, 4, CELL_HAZARD)
  set(0, 4, CELL_START)
  set(11, 4, CELL_GOAL)
  return {
    cols,
    rows,
    startX: 0,
    startY: 4,
    goalX: 11,
    goalY: 4,
    goalReward: 20,
    hazardPenalty: -40,
    optimalReturn: 8,
    optimalSteps: 13,
    cells,
  }
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '')
  const full = clean.length === 3 ? clean.split('').map(c => c + c).join('') : clean
  return [
    parseInt(full.slice(0, 2), 16) || 0,
    parseInt(full.slice(2, 4), 16) || 0,
    parseInt(full.slice(4, 6), 16) || 0,
  ]
}

function isLightBg(hex: string): boolean {
  const [r, g, b] = hexToRgb(hex)
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) > 128
}

// Interpolate value t in [0, 1] across deep indigo → luminous teal → warm amber.
function valueColor(t: number, light: boolean): string {
  const c = Math.max(0, Math.min(1, t))
  let r: number
  let g: number
  let b: number
  if (c < 0.52) {
    const u = c / 0.52
    const r0 = light ? 55 : 28
    const g0 = light ? 48 : 25
    const b0 = light ? 120 : 84
    const r1 = 15
    const g1 = 158
    const b1 = 148
    r = r0 + (r1 - r0) * u
    g = g0 + (g1 - g0) * u
    b = b0 + (b1 - b0) * u
  } else {
    const u = (c - 0.52) / 0.48
    r = 15 + (245 - 15) * u
    g = 158 + (166 - 158) * u
    b = 148 + (35 - 148) * u
  }
  return `rgb(${Math.round(r)},${Math.round(g)},${Math.round(b)})`
}

const HISTORY_CAP = 120
const TRAIL_CAP = 18
const HOLD_MS = 2400

export const QLearningGrid: EffectModule = {
  controls,
  defaults,
  createRenderer(ctx, dims, theme = { bg: '#0a0a0c', fg: '#ececf0' }) {
    const { w, h } = dims
    const light = isLightBg(theme.bg)

    let spec = buildWorld('cliff')
    let qTable = new Float64Array(spec.cols * spec.rows * 4)
    let visited = new Uint16Array(spec.cols * spec.rows)

    // Pre-allocated ring buffers (zero per-frame allocations)
    const rawReturns = new Float32Array(HISTORY_CAP)
    const emaReturns = new Float32Array(HISTORY_CAP)
    const trailX = new Float32Array(TRAIL_CAP)
    const trailY = new Float32Array(TRAIL_CAP)
    let histCount = 0
    let histHead = 0
    let trailCount = 0
    let trailHead = 0

    let agentX = spec.startX
    let agentY = spec.startY
    let episode = 0
    let epSteps = 0
    let epReturn = 0
    let lastReturn = 0
    let lastSteps = 0
    let ema = -25
    let stableEpisodes = 0
    let phase: 'learn' | 'hold' = 'learn'
    let holdUntil = 0
    let lastWorld = ''
    let demoTick = 0

    function pushTrail(x: number, y: number) {
      trailX[trailHead] = x
      trailY[trailHead] = y
      trailHead = (trailHead + 1) % TRAIL_CAP
      if (trailCount < TRAIL_CAP) trailCount++
    }

    function pushHistory(ret: number) {
      rawReturns[histHead] = ret
      ema = histCount === 0 ? ret : ema * 0.85 + ret * 0.15
      emaReturns[histHead] = ema
      histHead = (histHead + 1) % HISTORY_CAP
      if (histCount < HISTORY_CAP) histCount++
    }

    function resetAll(worldKey: string) {
      spec = buildWorld(worldKey)
      const n = spec.cols * spec.rows
      qTable = new Float64Array(n * 4)
      visited = new Uint16Array(n)
      histCount = 0
      histHead = 0
      trailCount = 0
      trailHead = 0
      agentX = spec.startX
      agentY = spec.startY
      episode = 0
      epSteps = 0
      epReturn = 0
      lastReturn = 0
      lastSteps = 0
      ema = -25
      stableEpisodes = 0
      phase = 'learn'
      holdUntil = 0
      demoTick = 0
      visited[agentY * spec.cols + agentX] = 1
      pushTrail(agentX, agentY)
    }

    function bestAction(stateIdx: number): { act: number; val: number } {
      const base = stateIdx * 4
      let bestA = 0
      let bestV = qTable[base]
      for (let a = 1; a < 4; a++) {
        const v = qTable[base + a]
        if (v > bestV) {
          bestV = v
          bestA = a
        }
      }
      return { act: bestA, val: bestV }
    }

    function stepAgent(alpha: number, gamma: number, epsilon: number, greedyOnly: boolean, tMs: number) {
      const { cols, rows, cells } = spec
      const sIdx = agentY * cols + agentX

      let action: number
      if (!greedyOnly && Math.random() < epsilon) {
        action = (Math.random() * 4) | 0
      } else {
        // Tie-break uniformly among maximal Q actions so early exploration isn't stuck going up.
        const base = sIdx * 4
        let maxV = qTable[base]
        for (let a = 1; a < 4; a++) {
          if (qTable[base + a] > maxV) maxV = qTable[base + a]
        }
        let bestCount = 0
        action = 0
        for (let a = 0; a < 4; a++) {
          if (Math.abs(qTable[base + a] - maxV) < 1e-9) {
            bestCount++
            if (Math.random() * bestCount < 1) action = a
          }
        }
      }

      let nx = agentX + DX[action]
      let ny = agentY + DY[action]
      if (nx < 0 || nx >= cols || ny < 0 || ny >= rows || cells[ny * cols + nx] === CELL_WALL) {
        nx = agentX
        ny = agentY
      }

      const nextIdx = ny * cols + nx
      const cellType = cells[nextIdx]
      let reward = -1
      let terminal = false

      if (cellType === CELL_HAZARD) {
        reward = spec.hazardPenalty
        nx = spec.startX
        ny = spec.startY
      } else if (cellType === CELL_GOAL) {
        reward = spec.goalReward
        terminal = true
      }

      const targetIdx = ny * cols + nx
      if (!greedyOnly) {
        const maxNext = terminal ? 0 : bestAction(targetIdx).val
        const qIndex = sIdx * 4 + action
        qTable[qIndex] = qBellmanUpdate(qTable[qIndex], reward, maxNext, alpha, gamma)
      }

      visited[sIdx] = Math.min(65535, visited[sIdx] + 1)
      visited[targetIdx] = Math.min(65535, visited[targetIdx] + 1)
      agentX = nx
      agentY = ny
      pushTrail(agentX, agentY)
      epSteps++
      epReturn += reward

      const maxSteps = cols * rows * 3
      if (terminal || epSteps >= maxSteps) {
        if (!greedyOnly) {
          episode++
          lastReturn = epReturn
          lastSteps = terminal ? epSteps : maxSteps
          pushHistory(epReturn)

          if (terminal && epSteps <= spec.optimalSteps + 4 && epReturn >= spec.optimalReturn - 6) {
            stableEpisodes++
          } else {
            stableEpisodes = Math.max(0, stableEpisodes - 1)
          }

          if (
            (episode >= 55 && stableEpisodes >= 14) ||
            episode >= 260
          ) {
            phase = 'hold'
            holdUntil = tMs + HOLD_MS
          }
        }
        agentX = spec.startX
        agentY = spec.startY
        epSteps = 0
        epReturn = 0
        trailCount = 0
        trailHead = 0
        pushTrail(agentX, agentY)
      }
    }

    function drawArrow(cx: number, cy: number, dir: number, size: number, color: string) {
      const ang = dir === 0 ? -Math.PI / 2 : dir === 1 ? 0 : dir === 2 ? Math.PI / 2 : Math.PI
      const ca = Math.cos(ang)
      const sa = Math.sin(ang)
      const tipX = cx + ca * size
      const tipY = cy + sa * size
      const tailX = cx - ca * size * 0.72
      const tailY = cy - sa * size * 0.72
      const wing = size * 0.56
      const w1x = tipX - ca * wing - sa * wing * 0.65
      const w1y = tipY - sa * wing + ca * wing * 0.65
      const w2x = tipX - ca * wing + sa * wing * 0.65
      const w2y = tipY - sa * wing - ca * wing * 0.65

      ctx.strokeStyle = color
      ctx.lineWidth = Math.max(1.1, size * 0.22)
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      ctx.beginPath()
      ctx.moveTo(tailX, tailY)
      ctx.lineTo(tipX, tipY)
      ctx.moveTo(w1x, w1y)
      ctx.lineTo(tipX, tipY)
      ctx.lineTo(w2x, w2y)
      ctx.stroke()
    }

    return {
      step(t, p) {
        if (w < 60 || h < 60) return

        const worldKey = (p.world as string) || 'cliff'
        const alpha = Number(p.alpha ?? defaults.alpha)
        const gamma = Number(p.gamma ?? defaults.gamma)
        const epsilon = Number(p.epsilon ?? defaults.epsilon)

        if (worldKey !== lastWorld) {
          resetAll(worldKey)
          lastWorld = worldKey
        }

        if (phase === 'learn') {
          const stepsThisFrame = episode < 15 ? 7 : 12
          for (let k = 0; k < stepsThisFrame; k++) {
            stepAgent(alpha, gamma, epsilon, false, t)
            if (phase !== 'learn') break
          }
        } else {
          // Showcase the learned greedy trajectory slowly during hold
          demoTick++
          if (demoTick % 4 === 0) {
            stepAgent(alpha, gamma, 0, true, t)
          }
          if (t >= holdUntil) {
            resetAll(worldKey)
          }
        }

        // ── Background & Layout ──────────────────────────────────────────
        ctx.fillStyle = theme.bg
        ctx.fillRect(0, 0, w, h)

        const narrow = w < 440
        const pad = narrow ? 8 : 14
        const rightW = Math.max(106, Math.round(w * (narrow ? 0.34 : 0.32)))
        const leftW = w - rightW - pad * 2
        const dividerX = pad + leftW + Math.round(pad * 0.5)

        // Subtle panel divider
        ctx.save()
        ctx.strokeStyle = theme.fg
        ctx.globalAlpha = 0.14
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.moveTo(dividerX, pad)
        ctx.lineTo(dividerX, h - pad)
        ctx.stroke()
        ctx.restore()

        // ── Left Panel: Gridworld + Live Value Heatmap ───────────────────
        const headerH = narrow ? 18 : 22
        const footerH = narrow ? 16 : 20
        const availW = Math.max(20, leftW - 4)
        const availH = Math.max(20, h - pad * 2 - headerH - footerH)
        const cellSize = Math.floor(Math.min(availW / spec.cols, availH / spec.rows))
        const gridW = cellSize * spec.cols
        const gridH = cellSize * spec.rows
        const gx0 = Math.round(pad + (leftW - gridW) * 0.5)
        const gy0 = Math.round(pad + headerH + (availH - gridH) * 0.5)

        // Compute dynamic value scale across visited cells
        let vMin = -12
        let vMax = spec.goalReward * 0.85
        for (let i = 0; i < spec.cols * spec.rows; i++) {
          if (visited[i] > 0 && spec.cells[i] !== CELL_WALL && spec.cells[i] !== CELL_HAZARD && spec.cells[i] !== CELL_GOAL) {
            const v = bestAction(i).val
            if (v < vMin) vMin = v
            if (v > vMax) vMax = v
          }
        }
        const vSpan = Math.max(1e-3, vMax - vMin)

        // Title above grid
        ctx.save()
        ctx.fillStyle = theme.fg
        ctx.textAlign = 'left'
        ctx.textBaseline = 'top'
        ctx.font = narrow ? 'bold 10px monospace' : 'bold 11px monospace'
        const worldTitle = worldKey === 'cliff' ? 'CLIFF WALK' : worldKey === 'maze' ? 'LABYRINTH' : 'NARROW BRIDGE'
        ctx.fillText(`Q-LEARNING · ${worldTitle}`, gx0, pad)
        ctx.restore()

        // Draw cells
        const gap = cellSize >= 18 ? 1.5 : 1
        for (let y = 0; y < spec.rows; y++) {
          for (let x = 0; x < spec.cols; x++) {
            const idx = y * spec.cols + x
            const type = spec.cells[idx]
            const cx = gx0 + x * cellSize
            const cy = gy0 + y * cellSize
            const inner = Math.max(2, cellSize - gap)

            if (type === CELL_WALL) {
              ctx.fillStyle = light ? '#334155' : '#272b36'
              ctx.fillRect(cx, cy, inner, inner)
              ctx.strokeStyle = light ? 'rgba(255,255,255,0.18)' : 'rgba(255,255,255,0.08)'
              ctx.lineWidth = 1
              ctx.strokeRect(cx + 0.5, cy + 0.5, inner - 1, inner - 1)
            } else if (type === CELL_HAZARD) {
              ctx.fillStyle = light ? '#dc2626' : '#991b1b'
              ctx.fillRect(cx, cy, inner, inner)
              // Diagonal hazard stripe
              ctx.save()
              ctx.strokeStyle = light ? 'rgba(255,255,255,0.35)' : 'rgba(252,165,165,0.35)'
              ctx.lineWidth = 1
              ctx.beginPath()
              ctx.moveTo(cx + 2, cy + inner - 2)
              ctx.lineTo(cx + inner - 2, cy + 2)
              ctx.stroke()
              ctx.restore()
            } else if (type === CELL_GOAL) {
              ctx.fillStyle = '#f59e0b'
              ctx.fillRect(cx, cy, inner, inner)
              ctx.save()
              ctx.strokeStyle = '#fef3c7'
              ctx.lineWidth = 1.5
              ctx.strokeRect(cx + 1.5, cy + 1.5, Math.max(1, inner - 3), Math.max(1, inner - 3))
              ctx.fillStyle = '#1c1917'
              ctx.font = `bold ${Math.max(8, Math.floor(cellSize * 0.44))}px monospace`
              ctx.textAlign = 'center'
              ctx.textBaseline = 'middle'
              ctx.fillText('G', cx + inner * 0.5, cy + inner * 0.54)
              ctx.restore()
            } else {
              const isVis = visited[idx] > 0
              if (isVis) {
                const best = bestAction(idx)
                const norm = (best.val - vMin) / vSpan
                ctx.fillStyle = valueColor(norm, light)
                ctx.fillRect(cx, cy, inner, inner)

                // Policy arrow in visited cells
                const arrowColor = norm > 0.62 ? 'rgba(15,23,42,0.88)' : 'rgba(248,250,252,0.88)'
                drawArrow(
                  cx + inner * 0.5,
                  cy + inner * 0.5,
                  best.act,
                  Math.max(3, cellSize * 0.25),
                  arrowColor,
                )
              } else {
                ctx.fillStyle = light ? 'rgba(15,23,42,0.06)' : 'rgba(255,255,255,0.05)'
                ctx.fillRect(cx, cy, inner, inner)
              }

              if (type === CELL_START && cellSize >= 14) {
                ctx.save()
                ctx.fillStyle = isVis ? 'rgba(255,255,255,0.75)' : theme.fg
                ctx.globalAlpha = 0.72
                ctx.font = `bold ${Math.max(7, Math.floor(cellSize * 0.28))}px monospace`
                ctx.textAlign = 'left'
                ctx.textBaseline = 'top'
                ctx.fillText('S', cx + 2, cy + 1.5)
                ctx.restore()
              }
            }
          }
        }

        // Fading agent trail
        if (trailCount > 1) {
          ctx.save()
          for (let i = 1; i < trailCount; i++) {
            const idx0 = (trailHead - trailCount + i - 1 + TRAIL_CAP * 2) % TRAIL_CAP
            const idx1 = (trailHead - trailCount + i + TRAIL_CAP * 2) % TRAIL_CAP
            const x0 = gx0 + (trailX[idx0] + 0.5) * cellSize
            const y0 = gy0 + (trailY[idx0] + 0.5) * cellSize
            const x1 = gx0 + (trailX[idx1] + 0.5) * cellSize
            const y1 = gy0 + (trailY[idx1] + 0.5) * cellSize
            // Skip teleport jumps (reset from hazard/goal to start)
            if (Math.hypot(x1 - x0, y1 - y0) > cellSize * 2.2) continue
            const frac = i / trailCount
            ctx.strokeStyle = phase === 'hold' ? '#fde047' : '#38bdf8'
            ctx.globalAlpha = frac * 0.7
            ctx.lineWidth = Math.max(1.5, cellSize * 0.14 * frac)
            ctx.lineCap = 'round'
            ctx.beginPath()
            ctx.moveTo(x0, y0)
            ctx.lineTo(x1, y1)
            ctx.stroke()
          }
          ctx.restore()
        }

        // Live glowing agent dot
        const ax = gx0 + (agentX + 0.5) * cellSize
        const ay = gy0 + (agentY + 0.5) * cellSize
        const ar = Math.max(3, cellSize * 0.24)
        ctx.save()
        ctx.beginPath()
        ctx.arc(ax, ay, ar * 1.75, 0, Math.PI * 2)
        ctx.fillStyle = phase === 'hold' ? '#fde047' : '#38bdf8'
        ctx.globalAlpha = 0.28
        ctx.fill()
        ctx.beginPath()
        ctx.arc(ax, ay, ar, 0, Math.PI * 2)
        ctx.fillStyle = '#ffffff'
        ctx.globalAlpha = 1
        ctx.fill()
        ctx.lineWidth = 1.6
        ctx.strokeStyle = phase === 'hold' ? '#f59e0b' : '#0284c7'
        ctx.stroke()
        ctx.restore()

        // Value legend bar at bottom of left panel
        const legY = h - pad - 10
        const legW = Math.min(gridW, narrow ? 92 : 124)
        const steps = 16
        for (let i = 0; i < steps; i++) {
          ctx.fillStyle = valueColor(i / (steps - 1), light)
          ctx.fillRect(gx0 + (legW * i) / steps, legY + 2, legW / steps + 0.6, 5)
        }
        ctx.save()
        ctx.fillStyle = theme.fg
        ctx.globalAlpha = 0.72
        ctx.font = '9px monospace'
        ctx.textAlign = 'left'
        ctx.textBaseline = 'middle'
        ctx.fillText('V(s)', gx0 + legW + 6, legY + 5)
        ctx.restore()

        // ── Right Panel: HUD + Rolling Episode Return Curve ──────────────
        const rx = dividerX + Math.round(pad * 0.65)
        const rw = Math.max(40, w - rx - pad)
        const fontSm = narrow ? '9px monospace' : '10px monospace'
        const fontVal = narrow ? 'bold 11px monospace' : 'bold 12px monospace'

        ctx.save()
        ctx.textAlign = 'left'
        ctx.textBaseline = 'top'

        const statusLabel = phase === 'hold' ? 'CONVERGED' : 'LEARNING'
        ctx.fillStyle = phase === 'hold' ? '#f59e0b' : '#14b8a6'
        ctx.font = narrow ? 'bold 9px monospace' : 'bold 10px monospace'
        ctx.fillText(statusLabel, rx, pad)

        // 2×2 compact telemetry grid
        const hudY = pad + (narrow ? 16 : 20)
        const col2 = rx + Math.round(rw * 0.52)
        const rowGap = narrow ? 28 : 34

        const drawStat = (x: number, y: number, label: string, val: string) => {
          ctx.fillStyle = theme.fg
          ctx.globalAlpha = 0.6
          ctx.font = fontSm
          ctx.fillText(label, x, y)
          ctx.globalAlpha = 1
          ctx.font = fontVal
          ctx.fillText(val, x, y + 11)
        }

        drawStat(rx, hudY, 'EPISODE', `${episode}`)
        drawStat(col2, hudY, 'ε', epsilon.toFixed(2))
        drawStat(rx, hudY + rowGap, 'RETURN', episode > 0 ? lastReturn.toFixed(0) : '—')
        drawStat(col2, hudY + rowGap, 'STEPS', episode > 0 ? `${lastSteps}` : '—')

        // Rolling return plot
        const plotTop = hudY + rowGap * 2 + (narrow ? 12 : 18)
        const plotBot = h - pad - 14
        const plotH = plotBot - plotTop
        if (plotH > 32) {
          ctx.fillStyle = theme.fg
          ctx.globalAlpha = 0.72
          ctx.font = fontSm
          ctx.fillText('EPISODE RETURN', rx, plotTop - 13)

          // Plot frame
          ctx.fillStyle = light ? 'rgba(15,23,42,0.04)' : 'rgba(255,255,255,0.035)'
          ctx.globalAlpha = 1
          ctx.fillRect(rx, plotTop, rw, plotH)
          ctx.strokeStyle = theme.fg
          ctx.globalAlpha = 0.16
          ctx.lineWidth = 1
          ctx.strokeRect(rx + 0.5, plotTop + 0.5, rw - 1, plotH - 1)

          const yMin = Math.min(spec.hazardPenalty * 2.2, -70)
          const yMax = spec.optimalReturn + 10
          const mapY = (v: number) => {
            const clamped = Math.max(yMin, Math.min(yMax, v))
            return plotBot - ((clamped - yMin) / (yMax - yMin)) * plotH
          }

          // Dashed optimal return reference line
          const optY = mapY(spec.optimalReturn)
          ctx.save()
          ctx.setLineDash([3, 3])
          ctx.strokeStyle = '#f59e0b'
          ctx.globalAlpha = 0.75
          ctx.lineWidth = 1
          ctx.beginPath()
          ctx.moveTo(rx + 2, optY)
          ctx.lineTo(rx + rw - 2, optY)
          ctx.stroke()
          ctx.setLineDash([])
          ctx.fillStyle = '#f59e0b'
          ctx.globalAlpha = 0.9
          ctx.font = '8px monospace'
          ctx.textAlign = 'right'
          ctx.textBaseline = 'bottom'
          ctx.fillText(`opt ${spec.optimalReturn}`, rx + rw - 3, Math.max(plotTop + 10, optY - 2))
          ctx.restore()

          if (histCount > 1) {
            // Raw episode returns (faint)
            ctx.strokeStyle = light ? '#64748b' : '#94a3b8'
            ctx.globalAlpha = 0.35
            ctx.lineWidth = 1
            ctx.beginPath()
            for (let i = 0; i < histCount; i++) {
              const idx = (histHead - histCount + i + HISTORY_CAP * 2) % HISTORY_CAP
              const px = rx + 2 + (i / (HISTORY_CAP - 1)) * (rw - 4)
              const py = mapY(rawReturns[idx])
              if (i === 0) ctx.moveTo(px, py)
              else ctx.lineTo(px, py)
            }
            ctx.stroke()

            // Smoothed rolling EMA return curve
            ctx.strokeStyle = '#14b8a6'
            ctx.globalAlpha = 1
            ctx.lineWidth = 1.8
            ctx.beginPath()
            for (let i = 0; i < histCount; i++) {
              const idx = (histHead - histCount + i + HISTORY_CAP * 2) % HISTORY_CAP
              const px = rx + 2 + (i / (HISTORY_CAP - 1)) * (rw - 4)
              const py = mapY(emaReturns[idx])
              if (i === 0) ctx.moveTo(px, py)
              else ctx.lineTo(px, py)
            }
            ctx.stroke()
          }

          ctx.fillStyle = theme.fg
          ctx.globalAlpha = 0.55
          ctx.font = '8px monospace'
          ctx.textAlign = 'left'
          ctx.textBaseline = 'top'
          ctx.fillText(`α=${alpha.toFixed(2)} γ=${gamma.toFixed(2)}`, rx, plotBot + 4)
        }
        ctx.restore()
      },
    }
  },
}
