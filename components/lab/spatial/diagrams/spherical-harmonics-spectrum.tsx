import React from 'react'
import { eigenvalue, harmonicState } from '../../../../lib/lab/spatial/models/spherical-harmonics-spectrum'
import { PLATE, Plate, plotPoints, type PlateProps } from './plate'

const DEGREES = [1, 2, 3, 4, 5, 6] as const

const cleanZero = (v: number, digits: number) => (Math.abs(v) < 0.5 * Math.pow(10, -digits) ? (0).toFixed(digits) : v.toFixed(digits))

/** Split the oscillating polar curve into positive and negative polyline segments at exact zero crossings. */
function splitProfileRuns(points: { latDeg: number; y: number }[], px: (lat: number) => number, py: (v: number) => number) {
  const runs: { positive: boolean; coords: [number, number][] }[] = []
  const pushSeg = (positive: boolean, a: [number, number], b: [number, number]) => {
    const last = runs[runs.length - 1]
    if (last && last.positive === positive) last.coords.push(b)
    else runs.push({ positive, coords: [a, b] })
  }
  for (let i = 1; i < points.length; i++) {
    const p0 = points[i - 1]
    const p1 = points[i]
    const c0: [number, number] = [px(p0.latDeg), py(p0.y)]
    const c1: [number, number] = [px(p1.latDeg), py(p1.y)]
    if ((p0.y > 0 && p1.y < 0) || (p0.y < 0 && p1.y > 0)) {
      const t = p0.y / (p0.y - p1.y)
      const zeroCoord: [number, number] = [px(p0.latDeg + t * (p1.latDeg - p0.latDeg)), py(0)]
      pushSeg(p0.y > 0, c0, zeroCoord)
      pushSeg(p1.y > 0, zeroCoord, c1)
    } else {
      pushSeg(p0.y + p1.y >= 0, c0, c1)
    }
  }
  return runs.filter(run => run.coords.length >= 2)
}

/**
 * Linked plate for the Laplace-Beltrami spherical harmonics Lab:
 * top panel shows the orthonormal polar profile P̄_l^m(cos θ) against latitude with exact nodal
 * latitudes marked; bottom panel compares the discrete eigenvalue ladder l(l + 1) against flat
 * integer squares l² and reports the 8-point Gauss-Legendre L²(S²) orthonormality check.
 */
export function SphericalHarmonicsDiagram({ params, fraction }: PlateProps) {
  const state = harmonicState({ l: params.l, m: params.m, amplitude: params.amplitude }, fraction)
  // Top panel: latitude −90° (south) to +90° (north) across x ∈ [42, 304], y ∈ [50, 130].
  const px = (latDeg: number) => 42 + (262 * (latDeg + 90)) / 180
  const yScale = Math.max(1.2, Math.ceil(state.polarMax * 10) / 10)
  const py = (value: number) => 90 - (36 * value) / yScale
  const envelopeCoords: [number, number][] = state.polarProfile.map(sample => [px(sample.latDeg), py(sample.value)])
  const liveSamples = state.polarProfile.map(sample => ({ latDeg: sample.latDeg, y: sample.value * state.cosPhase }))
  const liveRuns = splitProfileRuns(liveSamples, px, py)

  // Bottom panel: eigenvalue ladder l = 1..6 across x ∈ [62, 282], λ ∈ [0, 45] mapped to y ∈ [222, 170].
  const lx = (deg: number) => 62 + 44 * (deg - 1)
  const ly = (val: number) => 222 - (52 * val) / 45
  const flatPoints: [number, number][] = DEGREES.map(deg => [lx(deg), ly(deg * deg)])

  const normText = cleanZero(state.normQuad, 5)
  const crossText = cleanZero(state.crossQuad, 5)
  const clampNote = state.clamped ? ` (m clamped from ${state.mRequested})` : ''
  const title = `Spherical harmonic Y(${state.l}, ${state.m})${clampNote} has Laplace-Beltrami eigenvalue ${state.eigenvalue} compared with flat square ${state.naiveSquare}, ${state.totalNodes} nodal circles (${state.meridianNodes} meridian and ${state.latitudeNodes} latitude) bounding ${state.nodalDomains} lobes, and 8-point Gauss-Legendre integrals ‖Y‖² = ${normText} and ⟨Y, Y(${state.crossDegree})⟩ = ${crossText}.`

  const activeLamY = ly(state.eigenvalue)
  const activeLamX = lx(state.l)
  const labelLeft = state.l >= 5

  return (
    <Plate title={title} heading="Eigenmode spectrum">
      <text x="15" y="42" fontSize="11">Polar profile vs latitude</text>
      <text x="305" y="42" textAnchor="end" fontSize="11" fontWeight="600" fill={state.clamped ? PLATE.rose : PLATE.blue}>
        {state.clamped ? `l=${state.l}, m=${state.m} (clamped ${state.mRequested})` : `l=${state.l}, m=${state.m} · 2l+1=${state.degeneracy}`}
      </text>

      <rect x="42" y="50" width="262" height="80" fill="none" stroke={PLATE.guide} />
      <path d={`M42 ${py(0)}H304`} stroke={PLATE.guide} strokeDasharray="2 3" />
      <path d={`M${px(0)} 50V130`} stroke={PLATE.guide} strokeDasharray="2 3" />
      <text x="38" y={py(yScale) + 4} textAnchor="end" fontSize="10.5">+{yScale.toFixed(1)}</text>
      <text x="38" y={py(0) + 4} textAnchor="end" fontSize="10.5">0</text>
      <text x="38" y={py(-yScale) + 4} textAnchor="end" fontSize="10.5">−{yScale.toFixed(1)}</text>
      <text x="42" y="142" textAnchor="start" fontSize="10.5">−90°</text>
      <text x={px(0)} y="142" textAnchor="middle" fontSize="10.5">0°</text>
      <text x="304" y="142" textAnchor="end" fontSize="10.5">+90°</text>

      <polyline points={plotPoints(envelopeCoords)} fill="none" stroke={PLATE.guide} strokeWidth="1.2" strokeDasharray="3 2" />
      {liveRuns.map((run, idx) => (
        <polyline
          key={idx}
          points={plotPoints(run.coords)}
          fill="none"
          stroke={run.positive ? PLATE.blue : PLATE.copper}
          strokeWidth="1.8"
        />
      ))}
      {state.nodalLatitudesDeg.map((latDeg, idx) => {
        const cx = px(latDeg)
        return (
          <g key={idx}>
            <path d={`M${cx.toFixed(2)} 83V97`} stroke={PLATE.ink} strokeOpacity="0.45" />
            <circle cx={cx} cy={py(0)} r="3.4" fill={PLATE.paper} stroke={PLATE.ink} strokeWidth="1.5" />
          </g>
        )
      })}

      <text x="15" y="160" fontSize="11">Eigenvalue ladder λ = l(l+1) vs flat l²</text>
      {[0, 20, 40].map(val => (
        <g key={val}>
          <path d={`M42 ${ly(val)}H304`} stroke={PLATE.guide} strokeOpacity={val === 0 ? 1 : 0.65} />
          <text x="37" y={ly(val) + 4} textAnchor="end" fontSize="10.5">{val}</text>
        </g>
      ))}
      <circle cx="52" cy="175" r="3" fill={PLATE.blue} />
      <text x="59" y="179" fontSize="10.5" fill={PLATE.blue}>l(l+1)</text>
      <circle cx="101" cy="175" r="2.5" fill={PLATE.paper} stroke={PLATE.muted} strokeWidth="1.2" />
      <text x="108" y="179" fontSize="10.5" fill={PLATE.muted}>l²</text>

      <polyline points={plotPoints(flatPoints)} fill="none" stroke={PLATE.muted} strokeWidth="1.1" strokeDasharray="2 3" />
      {DEGREES.map(deg => {
        const active = deg === state.l
        const x = lx(deg)
        const yFlat = ly(deg * deg)
        const yEig = ly(eigenvalue(deg))
        return (
          <g key={deg}>
            <path d={`M${x} ${yFlat}V${yEig}`} stroke={active ? PLATE.copper : PLATE.guide} strokeWidth={active ? 2 : 1.2} />
            <circle cx={x} cy={yFlat} r="2.4" fill={PLATE.paper} stroke={PLATE.muted} strokeWidth="1.2" />
            <circle cx={x} cy={yEig} r={active ? 4.4 : 2.9} fill={active ? PLATE.blue : PLATE.muted} />
            <text x={x} y="235" textAnchor="middle" fontSize="10.5" fontWeight={active ? '600' : '400'} fill={active ? PLATE.blue : PLATE.ink}>
              {deg}
            </text>
          </g>
        )
      })}
      <text
        x={labelLeft ? activeLamX - 9 : activeLamX}
        y={labelLeft ? activeLamY + 4 : activeLamY - 8}
        textAnchor={labelLeft ? 'end' : 'middle'}
        fontSize="11"
        fontWeight="600"
        fill={PLATE.blue}
      >
        {state.eigenvalue}
      </text>

      <text x="15" y="253" fontSize="10.5" fontWeight="600" fill={PLATE.teal}>GL(8) ‖Y‖² = {normText}</text>
      <text x="305" y="253" textAnchor="end" fontSize="10.5" fontWeight="600" fill={PLATE.violet}>
        ⟨Y, Y({state.crossDegree})⟩ = {crossText}
      </text>
      <text x="15" y="270" fontSize="10.5" fill={PLATE.ink}>
        Nodes: {state.totalNodes} ({state.meridianNodes} mer + {state.latitudeNodes} lat) · {state.nodalDomains} lobes
      </text>
      <text x="305" y="270" textAnchor="end" fontSize="10.5" fontWeight="600" fill={PLATE.copper}>
        λ = {state.eigenvalue} (l²+{state.l})
      </text>
    </Plate>
  )
}
