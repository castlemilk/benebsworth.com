import React from 'react'
import { labMeasurement } from '../../../../lib/lab/spatial/models/jahn-teller'
import { PLATE, Plate, plotPoints, type PlateProps } from './plate'

/** Fixed-point text with a true minus sign and no negative zero. */
export function fixed(value: number, digits: number) {
  const text = Math.abs(value).toFixed(digits)
  return value < 0 && Number(text) !== 0 ? `−${text}` : text
}

/** "π", "0" or "undefined" for the whole-loop geometric phase of a Lab measurement. */
export const phaseLabel = (m: { defined: boolean; phase: number }) => !m.defined ? 'undefined' : m.phase ? 'π' : '0'

const LEFT = 46, RIGHT = 304
const ENERGY_TOP = 64, ENERGY_BOTTOM = 118
const OVERLAP_TOP = 148, OVERLAP_BOTTOM = 212

/**
 * Linked plate for the Jahn–Teller Lab. It answers the question the surface cannot: does the electronic
 * state come back to itself? The upper panel unrolls the lower-sheet energy around the loop, the lower
 * panel the overlap of the carried eigenvector with its starting value.
 */
export function JahnTellerDiagram({ params: { quadratic, radius, offset }, fraction }: PlateProps) {
  const m = labMeasurement(quadratic, radius, offset, fraction)
  const { profile } = m
  const x = (theta: number) => LEFT + (RIGHT - LEFT) * theta / (2 * Math.PI)
  const energies = profile.lower.map(value => value / m.unit)
  let low = Math.min(...energies), high = Math.max(...energies)
  if (high - low < 0.4) { const mid = 0.5 * (high + low); low = mid - 0.2; high = mid + 0.2 }
  const energyY = (value: number) => ENERGY_BOTTOM - 5 - (ENERGY_BOTTOM - ENERGY_TOP - 10) * (value - low) / (high - low)
  const overlapY = (value: number) => 0.5 * (OVERLAP_TOP + OVERLAP_BOTTOM) - (0.5 * (OVERLAP_BOTTOM - OVERLAP_TOP) - 4) * value
  const energyCurve = plotPoints(profile.thetas.map((theta, j) => [x(theta), energyY(energies[j])]))
  const overlapCurve = plotPoints(profile.thetas.map((theta, j) => [x(theta), overlapY(profile.overlaps[j])]))
  const cones = `${m.enclosed} cone${m.enclosed === 1 ? '' : 's'} inside`
  const final = profile.overlaps[profile.steps]
  const title = `At loop angle ${m.degrees.toFixed(0)}°, the lower-sheet energy is ${fixed(m.energy, 3)} E_JT and the eigenvector overlap with its start is ${fixed(m.overlap, 3)}. `
    + (m.defined
      ? `The closed loop encloses ${m.enclosed} intersection${m.enclosed === 1 ? '' : 's'} and its geometric phase is ${phaseLabel(m)}.`
      : 'The loop passes through an intersection, so its geometric phase is undefined.')
  return <Plate title={title} heading="One circuit of the loop">
    <text x="15" y="44" fontWeight="600">{m.defined ? `Phase ${phaseLabel(m)} · ${cones} · net turn ${fixed(m.netTurnDegrees, 0)}°` : 'Phase undefined · the loop crosses a cone'}</text>

    <text x={LEFT} y="59" fontSize="11" fill={PLATE.blue}>Lower-sheet energy on the loop, E_JT</text>
    <path d={`M${LEFT} ${ENERGY_TOP}V${ENERGY_BOTTOM}H${RIGHT}`} stroke={PLATE.guide} fill="none" />
    <text x={LEFT - 5} y={ENERGY_TOP + 9} fontSize="11" textAnchor="end">{fixed(high, 2)}</text>
    <text x={LEFT - 5} y={ENERGY_BOTTOM - 2} fontSize="11" textAnchor="end">{fixed(low, 2)}</text>

    <text x={LEFT} y="143" fontSize="11" fill={PLATE.rose}>Overlap with the starting state, ⟨ψ(0)|ψ(θ)⟩</text>
    {[1, 0, -1].map(value => <g key={value}>
      <path d={`M${LEFT} ${overlapY(value)}H${RIGHT}`} stroke={PLATE.guide} strokeDasharray={value ? undefined : '3 3'} />
      <text x={LEFT - 5} y={overlapY(value) + 4} fontSize="11" textAnchor="end">{value > 0 ? '+1' : fixed(value, 0)}</text>
    </g>)}

    <path d={`M${x(m.theta)} ${ENERGY_TOP}V${ENERGY_BOTTOM}M${x(m.theta)} ${OVERLAP_TOP}V${OVERLAP_BOTTOM}`} stroke={PLATE.muted} strokeDasharray="2 3" />
    <polyline points={energyCurve} fill="none" stroke={PLATE.blue} strokeWidth="2.2" strokeLinejoin="round" />
    <polyline points={overlapCurve} fill="none" stroke={PLATE.rose} strokeWidth="2.4" strokeLinejoin="round" />
    <circle cx={RIGHT} cy={overlapY(final)} r="4.5" fill={PLATE.paper} stroke={PLATE.rose} strokeWidth="1.6" />
    <circle cx={x(m.theta)} cy={energyY(m.energy)} r="4" fill={PLATE.blue} stroke={PLATE.paper} strokeWidth="1.2" />
    <circle cx={x(m.theta)} cy={overlapY(m.overlap)} r="4" fill={PLATE.rose} stroke={PLATE.paper} strokeWidth="1.2" />

    {[0, 90, 180, 270, 360].map(degrees => <text key={degrees} x={x(degrees * Math.PI / 180)} y="227" fontSize="11" textAnchor={degrees === 0 ? 'start' : degrees === 360 ? 'end' : 'middle'}>{degrees}°</text>)}
    <text x="15" y="247" fill={PLATE.blue}>Loop angle θ = {m.degrees.toFixed(0)}° · energy {fixed(m.energy, 3)} E_JT</text>
    <text x="15" y="266" fill={PLATE.rose}>Overlap {fixed(m.overlap, 3)} · state turned {fixed(m.turnDegrees, 1)}° so far</text>
  </Plate>
}
