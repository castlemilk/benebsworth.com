import {
  forceCollide, forceLink, forceManyBody, forceSimulation, forceX, forceY,
  type Simulation, type SimulationLinkDatum, type SimulationNodeDatum,
} from 'd3-force'
import {
  forceCollide as collide3d, forceLink as link3d, forceManyBody as charge3d, forceSimulation as simulation3d,
  forceX as x3d, forceY as y3d, forceZ as z3d,
} from 'd3-force-3d'
import type { NodeKind } from './graph'
import { isHubKind, laneX } from './model'

/**
 * The force layout, kept away from the page. The index script runs it once at
 * build time and saves the settled positions. In the browser it only runs in a
 * worker, when a drag or a hidden layer needs the map to move.
 */

export type FlatMode = 'drift' | 'lanes' | 'orbit'
export type LayoutGraph = {
  kinds: NodeKind[]
  /** Nodes drawn with artwork claim more room. */
  art: boolean[]
  links: { source: number; target: number; kind: 'tag' | 'concept' | 'category' | 'companion' }[]
}

type Body = SimulationNodeDatum & { i: number; hub: boolean; degree: number; size: number; z?: number; vz?: number }
type Bond = SimulationLinkDatum<Body> & { kind: LayoutGraph['links'][number]['kind'] }

const bodyRadius = (hub: boolean, degree: number) => hub ? Math.min(5 + degree * 0.55, 15) : Math.min(3 + degree * 0.65, 9)

function bodies(graph: LayoutGraph): Body[] {
  const degree = new Uint16Array(graph.kinds.length)
  for (const { source, target } of graph.links) { degree[source]++; degree[target]++ }
  return graph.kinds.map((kind, i) => {
    const hub = isHubKind(kind)
    return { i, hub, degree: degree[i], size: bodyRadius(hub, degree[i]) + (graph.art[i] ? (hub ? 16 : 9) : 7) }
  })
}

export class FlatLayout {
  /** x, y per node, in graph order. */
  readonly positions: Float32Array
  private readonly nodes: Body[]
  private readonly simulation: Simulation<Body, undefined>
  private visible: Body[] = []
  private held: Body | null = null

  constructor(private readonly graph: LayoutGraph, start?: ArrayLike<number>) {
    this.nodes = bodies(graph)
    this.positions = new Float32Array(this.nodes.length * 2)
    this.simulation = forceSimulation<Body>([]).stop()
    if (start) this.place(start)
  }

  get alpha() { return this.simulation.alpha() }

  place(positions: ArrayLike<number>) {
    for (const node of this.nodes) {
      node.x = this.positions[node.i * 2] = positions[node.i * 2]
      node.y = this.positions[node.i * 2 + 1] = positions[node.i * 2 + 1]
      node.vx = node.vy = 0
    }
  }

  /** Choose the visible nodes and the forces for a layout, then warm it. */
  arrange(mode: FlatMode, shown: (index: number) => boolean, alpha: number) {
    this.visible = this.nodes.filter(node => shown(node.i))
    const links: Bond[] = this.graph.links
      .filter(link => shown(link.source) && shown(link.target))
      .map(link => ({ ...link }))
    const link = forceLink<Body, Bond>(links).id(node => node.i)
    const { simulation } = this
    // Forces look nodes up as they attach, so they come off before the nodes change.
    for (const force of ['link', 'charge', 'collide', 'x', 'y']) simulation.force(force, null)
    simulation.nodes(this.visible)
    if (mode === 'lanes') {
      link.strength(bond => bond.kind === 'concept' ? 0.14 : 0.07)
      simulation
        .force('x', forceX<Body>(node => laneX(this.graph.kinds[node.i])).strength(0.5))
        .force('y', forceY<Body>(0).strength(0.02))
        .force('charge', forceManyBody<Body>().strength(-18))
    } else if (mode === 'orbit') {
      // The rings are exact, so a drag only stretches away from them.
      const home = Float32Array.from(this.positions)
      link.strength(0.02)
      simulation
        .force('x', forceX<Body>(node => home[node.i * 2]).strength(0.3))
        .force('y', forceY<Body>(node => home[node.i * 2 + 1]).strength(0.3))
    } else {
      // Hubs carry the labels, so they push hardest.
      link.strength(bond => bond.kind === 'concept' ? 0.5 : 0.32).distance(bond => bond.kind === 'category' ? 70 : 46)
      simulation
        .force('x', forceX<Body>(0).strength(0.04))
        .force('y', forceY<Body>(0).strength(0.05))
        .force('charge', forceManyBody<Body>().strength(node => node.hub ? -80 - node.degree * 8 : -42))
    }
    simulation.force('link', link)
    if (mode !== 'orbit') simulation.force('collide', forceCollide<Body>().radius(node => node.size))
    simulation.alphaTarget(0).alpha(alpha)
  }

  hold(index: number, x: number, y: number) {
    const node = this.nodes[index]
    if (this.held && this.held !== node) this.release()
    this.held = node
    node.fx = x
    node.fy = y
    this.simulation.alphaTarget(0.2)
    if (this.simulation.alpha() < 0.2) this.simulation.alpha(0.2)
  }

  release() {
    if (this.held) this.held.fx = this.held.fy = null
    this.held = null
    this.simulation.alphaTarget(0)
  }

  tick(steps = 1) {
    this.simulation.tick(steps)
    for (const node of this.visible) {
      this.positions[node.i * 2] = node.x!
      this.positions[node.i * 2 + 1] = node.y!
    }
  }
}

/** Settle the graph as a ball. Used at build time only. */
export function cloudLayout(graph: LayoutGraph, start: ArrayLike<number>, steps = 260): Float32Array {
  const nodes = bodies(graph)
  // A fixed spread along z keeps every build identical.
  nodes.forEach((node, i) => Object.assign(node, {
    x: start[i * 2], y: start[i * 2 + 1], z: ((i * 0.618034) % 1 - 0.5) * 24, vx: 0, vy: 0, vz: 0,
  }))
  const simulation = simulation3d<Body>(nodes)
    .numDimensions(3)
    .force('link', link3d<Body, Bond>(graph.links.map(link => ({ ...link }))).id(node => node.i).distance(38).strength(0.3))
    .force('charge', charge3d<Body>().strength(node => node.hub ? -70 - node.degree * 6 : -28))
    .force('x', x3d<Body>(0).strength(0.06))
    .force('y', y3d<Body>(0).strength(0.06))
    .force('z', z3d<Body>(0).strength(0.06))
    .force('collide', collide3d<Body>().radius(node => node.size))
    .stop()
  for (let i = 0; i < steps; i++) simulation.tick()
  return Float32Array.from(nodes.flatMap(node => [node.x!, node.y!, node.z!]))
}

/** Positions for the three layouts that don't depend on a selection. */
export function settleLayouts(graph: LayoutGraph) {
  const all = () => true
  const drift = new FlatLayout(graph)
  drift.arrange('drift', all, 0.55)
  drift.tick(320)
  const lanes = new FlatLayout(graph, drift.positions)
  lanes.arrange('lanes', all, 0.55)
  lanes.tick(320)
  return { drift: drift.positions, lanes: lanes.positions, cloud: cloudLayout(graph, drift.positions) }
}
