import React from 'react'
import { branchCurves, filmFrameState } from '../../../../lib/lab/spatial/models/minimal-soap-film'
import { PLATE, Plate, plotPoints, type PlateProps } from './plate'

const X0 = 44
const X1 = 304
const Y0 = 56
const Y1 = 192
const H_MAX = 0.78
const A_MAX = 1.3

const px = (h: number) => X0 + ((X1 - X0) * Math.min(H_MAX, Math.max(0, h))) / H_MAX
const py = (areaNorm: number) => Y1 - ((Y1 - Y0) * Math.min(A_MAX, Math.max(0, areaNorm))) / A_MAX

/**
 * Bifurcation plate: normalised soap-film area A/(2πR₁²) against half-separation h/R₁,
 * showing the stable outer catenoid, unstable inner saddle branch, Goldschmidt two-disc line,
 * metastable window [h_g, h_c] and fold catastrophe.
 */
export function MinimalSoapFilmDiagram({ params, fraction }: PlateProps) {
  const h = params.separation ?? 0.58
  const ratio = params.ratio ?? 1
  const showUnstable = (params.unstable ?? 1) >= 0.5
  const state = filmFrameState(h, ratio, fraction)
  const curves = branchCurves(ratio)

  const stablePts: [number, number][] = curves.stable.map(p => [px(p.h), py(p.areaNorm)])
  const unstablePts: [number, number][] = curves.unstable.map(p => [px(p.h), py(p.areaNorm)])
  const xGold = px(curves.goldschmidtH)
  const xFold = px(curves.fold.h)
  const yFold = py(curves.fold.areaNorm)
  const yGold = py(curves.goldschmidtAreaNorm)
  const xCur = px(h)
  const yCur = py(state.activeAreaNorm)

  const unstableLabelY = Math.max(Y0 + 12, py(curves.goldschmidtAreaNorm) - 14)
  const targetStableH = 0.48 * curves.goldschmidtH
  const stableAnchor = curves.stable.reduce((best, cur) =>
    Math.abs(cur.h - targetStableH) < Math.abs(best.h - targetStableH) ? cur : best,
  )
  const stableLabelX = Math.min(xGold - 42, px(stableAnchor.h) + 10)
  const stableLabelY = Math.min(Y1 - 22, py(stableAnchor.areaNorm) + 16)

  const equalRings = Math.abs(ratio - 1) < 1e-6
  const areaLabel = equalRings ? 'A / (2πR²)' : `A / (2πR₁²) · R₂/R₁ = ${ratio.toFixed(2)}`
  const regimeWord = state.regime === 'stable' ? 'globally stable' : state.regime === 'metastable' ? 'metastable' : 'snapped past fold'

  const title = state.exists && state.stable && state.unstable
    ? `At half-separation h/R = ${h.toFixed(2)} (ring ratio ${ratio.toFixed(2)}), the soap film is ${regimeWord}. Stable outer catenoid area is ${state.stable.areaNorm.toFixed(4)} and unstable inner saddle area is ${state.unstable.areaNorm.toFixed(4)} in units of 2πR², versus ${state.goldschmidtAreaNorm.toFixed(4)} for two flat Goldschmidt discs. Active timeline area is ${state.activeAreaNorm.toFixed(4)}, with metastable window [${state.goldschmidtH.toFixed(3)}, ${state.fold.h.toFixed(3)}].`
    : `At half-separation h/R = ${h.toFixed(2)} (ring ratio ${ratio.toFixed(2)}), the rings exceed the fold catastrophe h_c = ${state.fold.h.toFixed(3)}. No smooth catenoid exists, and the soap film snaps into two flat Goldschmidt discs of normalised area ${state.goldschmidtAreaNorm.toFixed(4)}.`

  return <Plate title={title} heading="Area versus half-separation">
    <text x="15" y="43" fontSize="11.5">Normalised area {areaLabel}</text>

    {/* Plot frame and metastable window shading [h_g, h_c] */}
    <rect x={xGold} y={Y0} width={Math.max(0, xFold - xGold)} height={Y1 - Y0} fill={PLATE.copper} fillOpacity="0.11" />
    <rect x={X0} y={Y0} width={X1 - X0} height={Y1 - Y0} fill="none" stroke={PLATE.guide} />

    {/* Horizontal reference ticks */}
    {[0, 0.5, 1.0, 1.2].map(val => <g key={val}>
      <path d={`M${X0} ${py(val).toFixed(2)}H${X1}`} stroke={PLATE.guide} strokeOpacity={val === 1 ? '0.6' : '0.45'} strokeDasharray={val === 0 ? undefined : '2 3'} />
      <text x={X0 - 5} y={py(val) + 4} textAnchor="end" fontSize="11">{val === 0 ? '0' : val.toFixed(1)}</text>
    </g>)}

    {/* Vertical guides at Goldschmidt crossover h_g and fold catastrophe h_c */}
    <path d={`M${xGold.toFixed(2)} ${Y0}V${Y1}`} stroke={PLATE.muted} strokeDasharray="3 3" strokeOpacity="0.7" />
    <path d={`M${xFold.toFixed(2)} ${Y0}V${Y1}`} stroke={PLATE.rose} strokeDasharray="3 3" strokeOpacity="0.8" />
    <text x={xGold - 4} y={Y1 - 5} textAnchor="end" fontSize="10.5" fill={PLATE.muted}>h_g</text>
    <text x={xFold + 4} y={Y1 - 5} textAnchor="start" fontSize="10.5" fill={PLATE.rose}>h_c</text>

    {/* Goldschmidt two-disc horizontal line */}
    <path d={`M${X0} ${yGold.toFixed(2)}H${X1}`} stroke={PLATE.olive} strokeWidth="1.4" strokeDasharray="5 3" />
    <text x={X0 + 6} y={yGold + 13} textAnchor="start" fontSize="10.5" fill={PLATE.olive}>two discs</text>

    {/* Upper unstable branch and lower stable branch */}
    <polyline points={plotPoints(unstablePts)} fill="none" stroke={PLATE.copper} strokeWidth="1.6" strokeDasharray="4 2.5" strokeOpacity={showUnstable ? '0.95' : '0.45'} />
    <polyline points={plotPoints(stablePts)} fill="none" stroke={PLATE.blue} strokeWidth="2.1" />
    <text x={X0 + 6} y={unstableLabelY} fontSize="10.5" fill={PLATE.copper} fillOpacity={showUnstable ? '1' : '0.55'}>unstable</text>
    <text x={stableLabelX} y={stableLabelY} fontSize="10.5" fill={PLATE.blue}>stable</text>

    {/* Fold catastrophe point */}
    <circle cx={xFold} cy={yFold} r="3.6" fill={PLATE.rose} stroke={PLATE.paper} strokeWidth="1.2" />
    <text x={xFold + 6} y={yFold + 4} fontSize="10.5" fill={PLATE.rose} fontWeight="600">fold</text>

    {/* Active half-separation line, barrier bracket and live timeline area marker */}
    <path d={`M${xCur.toFixed(2)} ${Y0}V${Y1}`} stroke={PLATE.ink} strokeOpacity="0.22" />
    {state.exists && state.stable && state.unstable && <>
      <path d={`M${xCur.toFixed(2)} ${py(state.stable.areaNorm).toFixed(2)}V${py(state.unstable.areaNorm).toFixed(2)}`} stroke={PLATE.copper} strokeWidth="2" />
      <circle cx={xCur} cy={py(state.stable.areaNorm)} r="2.8" fill={PLATE.blue} />
      {showUnstable && <circle cx={xCur} cy={py(state.unstable.areaNorm)} r="2.6" fill={PLATE.copper} />}
    </>}
    <circle cx={xCur} cy={yCur} r="4.5" fill={PLATE.teal} stroke={PLATE.paper} strokeWidth="1.5" />

    {/* X-axis ticks */}
    {[0, 0.2, 0.4, 0.6].map(val => <text key={val} x={px(val)} y={Y1 + 14} textAnchor="middle" fontSize="11">{val === 0 ? '0' : val.toFixed(1)}</text>)}
    <text x={X1} y={Y1 + 14} textAnchor="end" fontSize="11" fill={PLATE.muted}>h / R</text>

    {/* Quantitative footer */}
    {state.exists && state.stable && state.unstable ? <>
      <text x="15" y="227" fontSize="11.5" fill={PLATE.blue} fontWeight="600">
        Film {state.activeAreaNorm.toFixed(4)} · stable {state.stable.areaNorm.toFixed(4)} · saddle {state.unstable.areaNorm.toFixed(4)}
      </text>
      <text x="15" y="246" fontSize="11.5" fill={PLATE.copper}>
        Waist c₊ {state.stable.c.toFixed(3)} · c₋ {state.unstable.c.toFixed(3)} · barrier {state.barrierNorm.toFixed(4)}
      </text>
    </> : <>
      <text x="15" y="227" fontSize="11.5" fill={PLATE.rose} fontWeight="600">
        Snapped past fold · two flat discs {state.goldschmidtAreaNorm.toFixed(4)}
      </text>
      <text x="15" y="246" fontSize="11.5" fill={PLATE.muted}>
        No catenoid above h_c = {state.fold.h.toFixed(3)} · h = {h.toFixed(2)} R
      </text>
    </>}
    <text x="15" y="265" fontSize="11" fill={PLATE.muted}>
      Metastable [{state.goldschmidtH.toFixed(3)}, {state.fold.h.toFixed(3)}]
    </text>
    <text x="305" y="265" textAnchor="end" fontSize="11" fill={state.regime === 'snapped' ? PLATE.rose : state.regime === 'metastable' ? PLATE.copper : PLATE.teal} fontWeight="600">
      {state.regime}
    </text>
  </Plate>
}
