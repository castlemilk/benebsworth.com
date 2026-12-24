import type { ControlSpec, EffectModule, Params } from '@/lib/lab/types'

/**
 * Langton's Ant & Turmites — multi-state 2D cellular automaton on a 120×90
 * toroidal lattice.
 *
 * Each step, an ant inspects the tile state c under its feet, turns left ('L')
 * or right ('R') according to rule[c], advances the tile colour to
 * (c + 1) mod |rule|, and moves one cell forward with periodic wrap.
 *
 * Classic 'RL' moves through a brief symmetric start, ~10,000 steps of apparent
 * chaos, and then locks abruptly into an emergent 104-step diagonal highway.
 * Multi-colour rules ('LLRR', 'RLR', 'RRLR') produce growing symmetric crystals,
 * organic chaotic blooms, and nested fractal blocks.
 */

export const controls: ControlSpec[] = [
  {
    key: 'rule',
    label: 'Rule string',
    type: 'select',
    options: [
      { label: 'RL (classic highway)', value: 'RL' },
      { label: 'LLRR (symmetric crystal)', value: 'LLRR' },
      { label: 'RLR (chaotic bloom)', value: 'RLR' },
      { label: 'RRLR (fractal blocks)', value: 'RRLR' },
    ],
  },
  { key: 'ants', label: 'Ants', type: 'range', min: 1, max: 4, step: 1 },
  { key: 'stepsPerFrame', label: 'Steps / frame', type: 'range', min: 10, max: 400, step: 10 },
  {
    key: 'palette',
    label: 'Palette',
    type: 'select',
    options: [
      { label: 'Mineral', value: 'mineral' },
      { label: 'Indigo', value: 'indigo' },
    ],
  },
]

export const defaults: Params = {
  rule: 'RL',
  ants: 1,
  stepsPerFrame: 140,
  palette: 'mineral',
}

const GRID_W = 120
const GRID_H = 90
const GRID_N = GRID_W * GRID_H

// Directions: 0=North, 1=East, 2=South, 3=West
const DX = [0, 1, 0, -1]
const DY = [-1, 0, 1, 0]

export type AntStepResult = {
  x: number
  y: number
  dir: number
  prevState: number
  nextState: number
}

/**
 * Execute a single deterministic Langton's Ant / Turmite step on a w×h
 * toroidal grid, mutating `grid` in place and returning the ant's next pose.
 */
export function stepAnt(
  x: number,
  y: number,
  dir: number,
  grid: Uint8Array,
  w: number,
  h: number,
  rule: string,
): AntStepResult {
  const nStates = Math.max(1, rule.length)
  const idx = y * w + x
  const prevState = grid[idx] % nStates
  const turn = rule[prevState]
  let nextDir = dir & 3
  if (turn === 'R') nextDir = (nextDir + 1) & 3
  else if (turn === 'L') nextDir = (nextDir + 3) & 3
  else if (turn === 'U') nextDir = (nextDir + 2) & 3

  const nextState = (prevState + 1) % nStates
  grid[idx] = nextState

  const nx = (x + DX[nextDir] + w) % w
  const ny = (y + DY[nextDir] + h) % h
  return { x: nx, y: ny, dir: nextDir, prevState, nextState }
}

type RGB = readonly [number, number, number]

// Editorial mineral tones: obsidian, deep Prussian blue, sage teal, warm ochre, terracotta.
const MINERAL_2: readonly RGB[] = [
  [14, 18, 24],    // obsidian
  [233, 180, 76],  // warm ochre
]
const MINERAL_3: readonly RGB[] = [
  [14, 18, 24],    // obsidian
  [45, 157, 143],  // sage teal
  [233, 180, 76],  // warm ochre
]
const MINERAL_4: readonly RGB[] = [
  [14, 18, 24],    // obsidian
  [36, 98, 138],   // deep Prussian blue
  [45, 157, 143],  // sage teal
  [233, 180, 76],  // warm ochre
]

const INDIGO_4: readonly RGB[] = [
  [12, 14, 26],    // midnight
  [99, 102, 241],  // indigo
  [56, 189, 248],  // sky cyan
  [255, 122, 89],  // coral amber
]

function paletteFor(name: string, nStates: number): readonly RGB[] {
  if (name === 'indigo') return INDIGO_4
  if (nStates <= 2) return MINERAL_2
  if (nStates === 3) return MINERAL_3
  return MINERAL_4
}

const ANT_COLORS_MINERAL = ['#e06d53', '#fde047', '#38bdf8', '#f472b6']
const ANT_COLORS_INDIGO = ['#fde047', '#ff7a59', '#34d399', '#e879f9']
const HOLD_MS = 1400

export const LangtonsAntTurmites: EffectModule = {
  controls,
  defaults,
  createRenderer(ctx, dims, theme = { bg: '#0a0a0c', fg: '#ececf0' }) {
    const { w, h, dpr } = dims

    // Pre-allocated simulation buffers
    const grid = new Uint8Array(GRID_N)
    const antX = new Int32Array(4)
    const antY = new Int32Array(4)
    const antDir = new Int32Array(4)

    // Pre-allocated device-pixel ImageData (same fast path as ising-model.ts)
    const dw = Math.max(1, Math.round(w * dpr))
    const dh = Math.max(1, Math.round(h * dpr))
    const img = ctx.createImageData(dw, dh)
    const data = img.data
    for (let i = 3; i < data.length; i += 4) data[i] = 255

    const colOf = new Int32Array(dw)
    for (let px = 0; px < dw; px++) colOf[px] = Math.min(GRID_W - 1, ((px * GRID_W) / dw) | 0)
    const rowOf = new Int32Array(dh)
    for (let py = 0; py < dh; py++) rowOf[py] = Math.min(GRID_H - 1, ((py * GRID_H) / dh) | 0)

    let totalSteps = 0
    let activeTiles = 0
    let edgeWraps = 0
    let lastKey = ''
    let phaseLabel: 'symmetric' | 'chaotic' | 'highway' = 'symmetric'
    let resetting = false
    let resetAt = 0

    // Highway periodicity detector for primary ant (104-step cycle for RL)
    let anchorX = 0
    let anchorY = 0
    let prevDx = 0
    let prevDy = 0
    let repeatMatches = 0

    function reset(antCount: number) {
      grid.fill(0)
      const cx = GRID_W >> 1
      const cy = GRID_H >> 1
      const offsets: readonly [number, number, number][] = [
        [0, 0, 0],
        [-14, 0, 2],
        [14, 0, 1],
        [0, -10, 3],
      ]
      for (let i = 0; i < antCount; i++) {
        const [ox, oy, d] = offsets[i]
        antX[i] = (cx + ox + GRID_W) % GRID_W
        antY[i] = (cy + oy + GRID_H) % GRID_H
        antDir[i] = d
      }
      totalSteps = 0
      activeTiles = 0
      edgeWraps = 0
      phaseLabel = 'symmetric'
      resetting = false
      resetAt = 0
      anchorX = antX[0]
      anchorY = antY[0]
      prevDx = 0
      prevDy = 0
      repeatMatches = 0
    }

    return {
      step(t, p) {
        if (w < 40 || h < 40) return

        const rule = ((p.rule as string) || 'RL').toUpperCase()
        const antCount = Math.max(1, Math.min(4, Math.round(Number(p.ants ?? defaults.ants))))
        const stepsPerFrame = Math.max(1, Math.round(Number(p.stepsPerFrame ?? defaults.stepsPerFrame)))
        const palName = (p.palette as string) || 'mineral'

        const key = `${rule}|${antCount}`
        if (key !== lastKey) {
          reset(antCount)
          lastKey = key
        }

        if (resetting) {
          if (t >= resetAt) reset(antCount)
        } else {
          for (let s = 0; s < stepsPerFrame; s++) {
            for (let a = 0; a < antCount; a++) {
              const ox = antX[a]
              const oy = antY[a]
              const res = stepAnt(ox, oy, antDir[a], grid, GRID_W, GRID_H, rule)
              antX[a] = res.x
              antY[a] = res.y
              antDir[a] = res.dir

              if (res.prevState === 0 && res.nextState !== 0) activeTiles++
              else if (res.prevState !== 0 && res.nextState === 0) activeTiles--

              // Detect toroidal wrap across lattice edge
              if (Math.abs(res.x - ox) > 1 || Math.abs(res.y - oy) > 1) {
                edgeWraps++
              }
            }
            totalSteps++

            // Check 104-step highway periodicity for classic RL
            if (rule === 'RL' && antCount === 1 && totalSteps % 104 === 0) {
              let dx = antX[0] - anchorX
              let dy = antY[0] - anchorY
              if (dx > GRID_W / 2) dx -= GRID_W
              if (dx < -GRID_W / 2) dx += GRID_W
              if (dy > GRID_H / 2) dy -= GRID_H
              if (dy < -GRID_H / 2) dy += GRID_H
              if (dx === prevDx && dy === prevDy && (dx !== 0 || dy !== 0)) {
                repeatMatches++
              } else {
                repeatMatches = 0
              }
              prevDx = dx
              prevDy = dy
              anchorX = antX[0]
              anchorY = antY[0]
            }
          }

          // Classify phase
          if (rule === 'LLRR' && antCount === 1) {
            phaseLabel = 'symmetric'
          } else if (rule === 'RL' && antCount === 1) {
            if (repeatMatches >= 2 || totalSteps >= 10300) phaseLabel = 'highway'
            else if (totalSteps < 450) phaseLabel = 'symmetric'
            else phaseLabel = 'chaotic'
          } else {
            phaseLabel = totalSteps < 350 ? 'symmetric' : 'chaotic'
          }

          // Smooth auto-reset once highway wraps or canvas saturates
          const activeFrac = activeTiles / GRID_N
          if (
            (phaseLabel === 'highway' && edgeWraps >= 3) ||
            edgeWraps >= 12 ||
            activeFrac > 0.72 ||
            totalSteps >= 55000
          ) {
            resetting = true
            resetAt = t + HOLD_MS
          }
        }

        // ── Blit 120×90 Lattice to ImageData ─────────────────────────────
        const pal = paletteFor(palName, rule.length)
        const palLen = pal.length
        let di = 0
        for (let py = 0; py < dh; py++) {
          const rBase = rowOf[py] * GRID_W
          for (let px = 0; px < dw; px++) {
            const c = pal[grid[rBase + colOf[px]] % palLen]
            data[di] = c[0]
            data[di + 1] = c[1]
            data[di + 2] = c[2]
            di += 4
          }
        }
        ctx.putImageData(img, 0, 0)

        // ── Glowing Ant Cursors (CSS-pixel space) ────────────────────────
        const cellW = w / GRID_W
        const cellH = h / GRID_H
        const antPalette = palName === 'indigo' ? ANT_COLORS_INDIGO : ANT_COLORS_MINERAL
        ctx.save()
        for (let a = 0; a < antCount; a++) {
          const ax = (antX[a] + 0.5) * cellW
          const ay = (antY[a] + 0.5) * cellH
          const col = antPalette[a % antPalette.length]
          const r = Math.max(3.2, Math.min(cellW, cellH) * 0.9)

          ctx.beginPath()
          ctx.arc(ax, ay, r * 2.1, 0, Math.PI * 2)
          ctx.fillStyle = col
          ctx.globalAlpha = 0.28
          ctx.fill()

          ctx.beginPath()
          ctx.arc(ax, ay, r, 0, Math.PI * 2)
          ctx.fillStyle = col
          ctx.globalAlpha = 1
          ctx.fill()

          ctx.beginPath()
          ctx.arc(ax, ay, r * 0.42, 0, Math.PI * 2)
          ctx.fillStyle = '#ffffff'
          ctx.fill()
        }
        ctx.restore()

        // ── Clean Editorial HUD ──────────────────────────────────────────
        const narrow = w < 420
        const activePct = ((activeTiles / GRID_N) * 100).toFixed(1)
        const line1 = `RULE ${rule} · ${GRID_W}×${GRID_H}   STEPS ${totalSteps}`
        const statusTail = resetting ? ' · resetting' : ''
        const line2 = `ACTIVE ${activePct}%   PHASE ${phaseLabel}${statusTail}`

        ctx.save()
        ctx.font = narrow ? '9px monospace' : '10px monospace'
        ctx.textAlign = 'left'
        ctx.textBaseline = 'top'
        const tw = Math.min(
          w - 20,
          Math.max(ctx.measureText(line1).width, ctx.measureText(line2).width) + 14,
        )
        ctx.fillStyle = theme.bg
        ctx.globalAlpha = 0.78
        ctx.fillRect(8, 8, tw, narrow ? 28 : 31)
        ctx.strokeStyle = theme.fg
        ctx.globalAlpha = 0.2
        ctx.lineWidth = 1
        ctx.strokeRect(8.5, 8.5, tw - 1, (narrow ? 28 : 31) - 1)

        ctx.fillStyle = theme.fg
        ctx.globalAlpha = 0.95
        ctx.fillText(line1, 14, 12)
        ctx.fillStyle = phaseLabel === 'highway' ? '#fbbf24' : theme.fg
        ctx.globalAlpha = phaseLabel === 'highway' ? 1 : 0.8
        ctx.fillText(line2, 14, narrow ? 23 : 25)
        ctx.restore()
      },
    }
  },
}
