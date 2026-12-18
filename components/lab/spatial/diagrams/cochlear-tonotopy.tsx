import React from 'react'
import {
  APEX_HZ, BASE_HZ, GREENWOOD_A_HZ, GREENWOOD_K, GREENWOOD_SLOPE, MEMBRANE_LENGTH_MM, OCTAVE_TICK_SEMITONES,
  displacementAt, distanceFromBaseMm, frequencyAtDistanceMm, frequencyOfSemitone, mmPerOctaveAt, mmPerOctaveLimit,
  noteName, separationMm, travellingWave,
  type TravellingWave,
} from '../../../../lib/lab/spatial/models/cochlear-tonotopy'
import { PLATE, Plate, plotPoints, type PlateProps } from './plate'

const TAU = 2 * Math.PI

/**
 * Two linked panels on one axis, distance from the base in millimetres. Above, Greenwood's map as
 * frequency (log scale) against place, with a hairline dropped from every A to show how the octave
 * spacing closes up toward the apex, and the pure exponential it departs from. Below, the passive
 * long-wave envelope and instantaneous displacement of each tone.
 */
export function CochlearTonotopyDiagram({ params, fraction }: PlateProps) {
  const pitch = Math.round(params.pitch)
  const interval = Math.round(params.interval)
  const f1 = frequencyOfSemitone(pitch)
  const f2 = frequencyOfSemitone(pitch + interval)
  const d1 = distanceFromBaseMm(f1)
  const d2 = distanceFromBaseMm(f2)
  const wave1 = travellingWave(f1)
  const wave2 = travellingWave(f2)
  const phase = fraction * TAU

  const left = 42
  const right = 306
  const mapTop = 52
  const mapBot = 136
  const waveTop = 158
  const waveBot = 222
  const waveMid = (waveTop + waveBot) / 2
  const waveGain = (waveBot - waveTop) / 2 - 3

  const logLo = Math.log10(APEX_HZ)
  const logHi = Math.log10(BASE_HZ)
  const dx = (mm: number) => left + ((right - left) * Math.max(0, Math.min(MEMBRANE_LENGTH_MM, mm))) / MEMBRANE_LENGTH_MM
  const fy = (hz: number) => mapBot - ((mapBot - mapTop) * (Math.log10(Math.max(APEX_HZ, Math.min(BASE_HZ, hz))) - logLo)) / (logHi - logLo)

  const steps = 140
  const curve: [number, number][] = []
  const exponential: [number, number][] = []
  for (let i = 0; i <= steps; i++) {
    const mm = (MEMBRANE_LENGTH_MM * i) / steps
    curve.push([dx(mm), fy(frequencyAtDistanceMm(mm))])
    // The same map with k = 0: a straight line on these axes.
    exponential.push([dx(mm), fy(GREENWOOD_A_HZ * 10 ** (GREENWOOD_SLOPE * (1 - mm / MEMBRANE_LENGTH_MM)))])
  }

  const envelopeShape = (wave: TravellingWave) => {
    const upper: [number, number][] = []
    const lower: [number, number][] = []
    const live: [number, number][] = []
    const count = 264
    const cos = Math.cos(phase)
    const sin = Math.sin(phase)
    for (let i = 0; i <= count; i++) {
      const mm = (MEMBRANE_LENGTH_MM * i) / count
      const sample = displacementAt(wave, mm)
      upper.push([dx(mm), waveMid - waveGain * sample.envelope])
      lower.push([dx(mm), waveMid + waveGain * sample.envelope])
      live.push([dx(mm), waveMid - waveGain * (sample.real * cos - sample.imag * sin)])
    }
    return { band: plotPoints([...upper, ...lower.reverse()]), live: plotPoints(live) }
  }
  const shape1 = envelopeShape(wave1)
  const shape2 = envelopeShape(wave2)

  const name1 = noteName(pitch)
  const name2 = noteName(pitch + interval)
  const apart = separationMm(f1, f2)
  const title = `On Greenwood's map of a ${MEMBRANE_LENGTH_MM} mm human basilar membrane, ${name1} at ${f1.toFixed(1)} Hz has its place ${d1.toFixed(2)} mm from the base and ${name2} at ${f2.toFixed(1)} Hz has its place ${d2.toFixed(2)} mm from the base, ${apart.toFixed(2)} mm apart. The local scale at tone 1 is ${mmPerOctaveAt(f1).toFixed(2)} mm per octave against a limit of ${mmPerOctaveLimit().toFixed(2)} mm. In the passive long-wave model the wave of tone 1 crests ${wave1.shortfallMm.toFixed(2)} mm short of its place and is ${wave1.halfWidthMm.toFixed(2)} mm wide at half height; the wave of tone 2 crests ${wave2.shortfallMm.toFixed(2)} mm short and is ${wave2.halfWidthMm.toFixed(2)} mm wide.`

  return <Plate title={title} heading="Place map and wave">
    <text x="15" y="41" fontSize="11" fill={PLATE.muted}>
      f = {GREENWOOD_A_HZ} (10^({GREENWOOD_SLOPE}x) − {GREENWOOD_K}) Hz · x from the apex
    </text>

    {/* Greenwood map: frequency on a log scale against distance from the base */}
    <rect x={left} y={mapTop} width={right - left} height={mapBot - mapTop} fill="none" stroke={PLATE.guide} strokeWidth="0.7" />
    {[100, 1000, 10000].map(hz => <g key={hz}>
      <path d={`M${left} ${fy(hz).toFixed(2)}H${right}`} stroke={PLATE.guide} strokeWidth="0.45" />
      <text x={left - 4} y={fy(hz) + 3.5} textAnchor="end" fontSize="10">{hz >= 1000 ? `${hz / 1000} kHz` : `${hz} Hz`}</text>
    </g>)}
    {OCTAVE_TICK_SEMITONES.map(n => {
      const hz = frequencyOfSemitone(n)
      const x = dx(distanceFromBaseMm(hz)).toFixed(2)
      return <g key={n}>
        <path d={`M${x} ${fy(hz).toFixed(2)}V${mapBot + 5}`} stroke={PLATE.muted} strokeWidth="0.6" />
        <circle cx={x} cy={fy(hz)} r="1.7" fill={PLATE.ink} />
      </g>
    })}
    <polyline points={plotPoints(exponential)} fill="none" stroke={PLATE.violet} strokeWidth="0.9" strokeDasharray="3 2" />
    <polyline points={plotPoints(curve)} fill="none" stroke={PLATE.ink} strokeWidth="1.8" />
    <text x={right - 4} y={mapTop + 12} textAnchor="end" fontSize="10.5" fill={PLATE.muted}>every A, A9 to A0</text>
    <text x={right - 4} y={fy(GREENWOOD_A_HZ) - 13} textAnchor="end" fontSize="10.5" fill={PLATE.violet}>k = 0</text>

    {/* Passive travelling wave of each tone on the same axis */}
    <text x="15" y="150" fontSize="10.5">
      <tspan fill={PLATE.copper} fontWeight="600">tone 1</tspan>
      <tspan dx="3" fill={PLATE.muted}>and</tspan>
      <tspan dx="3" fill={PLATE.teal} fontWeight="600">tone 2</tspan>
      <tspan dx="3" fill={PLATE.muted}>passive wave, each scaled to its crest</tspan>
    </text>
    <rect x={left} y={waveTop} width={right - left} height={waveBot - waveTop} fill="none" stroke={PLATE.guide} strokeWidth="0.7" />
    <path d={`M${left} ${waveMid}H${right}`} stroke={PLATE.guide} strokeWidth="0.45" />
    <polygon points={shape2.band} fill={PLATE.teal} opacity="0.2" />
    <polygon points={shape1.band} fill={PLATE.copper} opacity="0.2" />
    <polyline points={shape2.live} fill="none" stroke={PLATE.teal} strokeWidth="1.3" />
    <polyline points={shape1.live} fill="none" stroke={PLATE.copper} strokeWidth="1.4" />

    {/* Place of each tone, carried through both panels */}
    <path d={`M${dx(d2).toFixed(2)} ${fy(f2).toFixed(2)}V${mapBot} M${dx(d2).toFixed(2)} ${waveTop}V${waveBot}`} stroke={PLATE.teal} strokeWidth="0.9" strokeDasharray="3 2" />
    <path d={`M${dx(d1).toFixed(2)} ${fy(f1).toFixed(2)}V${mapBot} M${dx(d1).toFixed(2)} ${waveTop}V${waveBot}`} stroke={PLATE.copper} strokeWidth="0.9" strokeDasharray="3 2" />
    <circle cx={dx(d2)} cy={fy(f2)} r="3.4" fill={PLATE.teal} stroke={PLATE.paper} strokeWidth="1.1" />
    <circle cx={dx(d1)} cy={fy(f1)} r="3.6" fill={PLATE.copper} stroke={PLATE.paper} strokeWidth="1.1" />

    {/* Shared distance axis */}
    {[5, 10, 15, 20, 25, 30].map(mm => (
      <path key={mm} d={`M${dx(mm).toFixed(2)} ${waveBot}v${mm % 10 === 0 ? 4 : 2.5}`} stroke={PLATE.muted} strokeWidth="0.7" />
    ))}
    {[0, 10, 20, 35].map(mm => (
      <text key={mm} x={dx(mm)} y={waveBot + 14} textAnchor={mm === 35 ? 'end' : mm === 0 ? 'start' : 'middle'} fontSize="10.5">
        {mm === 0 ? '0 base' : mm === 35 ? 'apex 35 mm' : mm}
      </text>
    ))}

    {/* Summary readouts */}
    <text x="15" y="253" fontSize="11" fontWeight="600" fill={PLATE.copper}>
      {name1} {f1.toFixed(1)} Hz at {d1.toFixed(2)} mm
    </text>
    <text x={right} y="253" textAnchor="end" fontSize="10.5" fill={PLATE.copper}>
      crest {wave1.shortfallMm.toFixed(2)} mm short
    </text>
    <text x="15" y="270" fontSize="11" fontWeight="600" fill={PLATE.teal}>
      {name2} {f2.toFixed(1)} Hz at {d2.toFixed(2)} mm
    </text>
    <text x={right} y="270" textAnchor="end" fontSize="10.5" >
      {apart.toFixed(2)} mm apart
    </text>
  </Plate>
}
