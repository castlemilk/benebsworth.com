import React from 'react'
import { METHOD_KEYS, PLATE_SIZE, madelungState, type MethodKey } from '../../../../lib/lab/spatial/models/madelung-sum'
import { PLATE, Plate, plotPoints, type PlateProps } from './plate'

const signed = (value: number, digits: number) => {
  const clean = Math.abs(value) < 0.5 * Math.pow(10, -digits) ? 0 : value
  return `${clean < 0 ? '−' : '+'}${Math.abs(clean).toFixed(digits)}`
}
const plain = (value: number, digits: number) => {
  const clean = Math.abs(value) < 0.5 * Math.pow(10, -digits) ? 0 : value
  return clean.toFixed(digits).replace('-', '−')
}

/**
 * Blue marks the chosen summation region, as the sky outline does in the 3D scene. The other three
 * methods keep one quiet colour each and are named at the right-hand end of their curves. None of
 * them is teal or copper, which would read as the scene's anions and cations.
 */
const REST_COLOR: Record<MethodKey, string> = {
  sphere: PLATE.violet,
  'neutral-sphere': PLATE.olive,
  cube: PLATE.muted,
  evjen: PLATE.ink,
}
const METHOD_TAG: Record<MethodKey, string> = {
  sphere: 'sph. whole',
  'neutral-sphere': 'sph. neutral',
  cube: 'cube whole',
  evjen: 'cube Evjen',
}

const X0 = 36
const X1 = 244
const A_TOP = 54
const A_BOTTOM = 128
const B_TOP = 142
const B_BOTTOM = 226
const LOG_MIN = -6
const LOG_MAX = 2

/**
 * Linked convergence plate. Top: the partial sum against region size, with the whole-ion sphere
 * swinging about the Ewald limit. Bottom: |partial sum − M| on a log scale for all four methods.
 */
export function MadelungSumDiagram({ params, fraction }: PlateProps) {
  const state = madelungState({ structure: params.structure, method: params.method, size: params.size }, fraction)
  const { series, limit, step, structure } = state

  const colorOf = (key: MethodKey) => (key === state.method ? PLATE.blue : REST_COLOR[key])
  const px = (size: number) => X0 + ((X1 - X0) * size) / PLATE_SIZE

  // Top panel: a linear axis wide enough for the sphere's swing, rounded outward to even numbers.
  const sphereValues = series.sphere.map(point => point.value)
  const lo = 2 * Math.floor(Math.min(...sphereValues) / 2) - 2
  const hi = 2 * Math.ceil(Math.max(...sphereValues) / 2) + 2
  // Unclamped: curves that leave the axis (whole-ion cubes in CsCl) are cut by the clip path.
  const ay = (value: number) => A_BOTTOM - ((A_BOTTOM - A_TOP) * (value - lo)) / (hi - lo)
  const offScale = step.value > hi ? 1 : step.value < lo ? -1 : 0

  // Bottom panel: log10 of the absolute error, clamped to the plotted decades.
  const logError = (value: number) => Math.min(LOG_MAX, Math.max(LOG_MIN, Math.log10(Math.max(1e-12, Math.abs(value - limit)))))
  const by = (value: number) => B_BOTTOM - ((B_BOTTOM - B_TOP) * (logError(value) - LOG_MIN)) / (LOG_MAX - LOG_MIN)

  // Direct labels at the right edge, pushed apart so that two curves ending together stay readable.
  const labels = METHOD_KEYS
    .map(key => ({ key, y: by(series[key][series[key].length - 1].value) }))
    .sort((a, b) => a.y - b.y)
  for (let n = 1; n < labels.length; n++) labels[n].y = Math.max(labels[n].y, labels[n - 1].y + 11.5)
  const overflow = labels[labels.length - 1].y - (B_BOTTOM - 1)
  if (overflow > 0) for (const label of labels) label.y -= overflow
  for (let n = labels.length - 2; n >= 0; n--) labels[n].y = Math.min(labels[n].y, labels[n + 1].y - 11.5)

  const isSphere = state.method === 'sphere' || state.method === 'neutral-sphere'
  const stepName = isSphere ? `shell ${state.stepIndex + 1} of ${state.steps.length} at ${step.size.toFixed(3)} r₀` : `cube ${state.stepIndex + 1} of ${state.steps.length}`
  const methodName = `${state.methodLabel}`
  const evjenLast = series.evjen[series.evjen.length - 1].value
  const rawCharge = Math.round(state.shell?.netCharge ?? step.netCharge)
  const chargeText = rawCharge === 0 ? '0' : `${rawCharge < 0 ? '−' : '+'}${Math.abs(rawCharge)} e`
  const regionText = state.method === 'neutral-sphere'
    ? `The net charge ${chargeText} of its ${step.ions} neighbours and the reference ion is cancelled on the sphere.`
    : `The region has net charge ${chargeText} and ${step.ions} neighbours.`
  const title = `${structure.name} (${structure.formula}), ${methodName}, ${stepName}: partial sum ${plain(step.value, 4)} against the Madelung constant ${limit.toFixed(6)} from an Ewald sum, error ${signed(state.error, 4)} (${signed(state.errorPercent, 2)}%). ${regionText} Out to n = ${PLATE_SIZE} the whole-ion sphere ranges from ${plain(Math.min(...sphereValues), 2)} to ${plain(Math.max(...sphereValues), 2)} while Evjen cube ${PLATE_SIZE} gives ${plain(evjenLast, 6)}.`

  const selected = series[state.method]
  const markX = px(step.size)

  return <Plate title={title} heading="Partial sums">
    <text x="15" y="42" fontSize="11.5" fill={PLATE.blue} fontWeight="600">
      {structure.formula} · {methodName}
    </text>
    <text x="305" y="42" textAnchor="end" fontSize="10.5" fill={PLATE.muted}>
      M = {limit.toFixed(6)}
    </text>

    <defs>
      <clipPath id="madelung-sum-top"><rect x={X0} y={A_TOP} width={X1 - X0} height={A_BOTTOM - A_TOP} /></clipPath>
    </defs>

    {/* Top panel: partial sum on a linear axis */}
    <rect x={X0} y={A_TOP} width={X1 - X0} height={A_BOTTOM - A_TOP} fill="none" stroke={PLATE.guide} strokeWidth="0.9" />
    {[lo, 0, hi].map(tick => <g key={tick}>
      {tick === 0 && <path d={`M${X0} ${ay(0).toFixed(2)}H${X1}`} stroke={PLATE.guide} strokeOpacity="0.6" />}
      <text x={X0 - 4} y={(ay(tick) + 3.5).toFixed(2)} textAnchor="end" fontSize="10.5" fill={PLATE.muted}>{plain(tick, 0)}</text>
    </g>)}
    <text x={X1 + 5} y={A_TOP + 9} fontSize="10.5" fill={PLATE.ink}>partial</text>
    <text x={X1 + 5} y={A_TOP + 21} fontSize="10.5" fill={PLATE.ink}>sum</text>
    <path d={`M${X0} ${ay(limit).toFixed(2)}H${X1}`} stroke={PLATE.ink} strokeWidth="1" strokeDasharray="4 2.5" />
    <text x={X1 + 5} y={(ay(limit) + 3.5).toFixed(2)} fontSize="10.5" fill={PLATE.ink} fontWeight="600">M</text>
    <g clipPath="url(#madelung-sum-top)">
      <polyline
        points={plotPoints(series.sphere.map(point => [px(point.size), ay(point.value)]))}
        fill="none" stroke={colorOf('sphere')} strokeWidth={state.method === 'sphere' ? 1.7 : 1} strokeOpacity={state.method === 'sphere' ? 1 : 0.6} strokeLinejoin="round"
      />
      {state.method !== 'sphere' && <polyline
        points={plotPoints(selected.map(point => [px(point.size), ay(point.value)]))}
        fill="none" stroke={PLATE.blue} strokeWidth="1.9" strokeLinejoin="round"
      />}
      {!isSphere && selected.map(point => <circle key={point.size} cx={px(point.size).toFixed(2)} cy={ay(point.value).toFixed(2)} r="2.1" fill={PLATE.blue} />)}
    </g>
    {offScale === 0
      ? <circle cx={markX.toFixed(2)} cy={ay(step.value).toFixed(2)} r="5.2" fill="none" stroke={PLATE.rose} strokeWidth="1.6" />
      : <path
        // Off the axis: an arrowhead on the frame points to where the partial sum has gone.
        d={offScale > 0
          ? `M${(markX - 5).toFixed(2)} ${A_TOP + 8}L${markX.toFixed(2)} ${A_TOP + 1}L${(markX + 5).toFixed(2)} ${A_TOP + 8}Z`
          : `M${(markX - 5).toFixed(2)} ${A_BOTTOM - 8}L${markX.toFixed(2)} ${A_BOTTOM - 1}L${(markX + 5).toFixed(2)} ${A_BOTTOM - 8}Z`}
        fill={PLATE.rose}
      />}

    {/* Bottom panel: absolute error on a log axis */}
    <rect x={X0} y={B_TOP} width={X1 - X0} height={B_BOTTOM - B_TOP} fill="none" stroke={PLATE.guide} strokeWidth="0.9" />
    {[2, 0, -2, -4, -6].map(power => {
      const y = B_BOTTOM - ((B_BOTTOM - B_TOP) * (power - LOG_MIN)) / (LOG_MAX - LOG_MIN)
      return <g key={power}>
        {power !== LOG_MIN && power !== LOG_MAX && <path d={`M${X0} ${y.toFixed(2)}H${X1}`} stroke={PLATE.guide} strokeOpacity="0.5" />}
        <text x={X0 - 4} y={y + 3.5} textAnchor="end" fontSize="10.5" fill={PLATE.muted}>
          {power === 0 ? '1' : <>10<tspan dy="-4" fontSize="8.5">{plain(power, 0)}</tspan></>}
        </text>
      </g>
    })}
    {METHOD_KEYS.map(key => {
      const active = key === state.method
      const sphere = key === 'sphere' || key === 'neutral-sphere'
      return <g key={key}>
        <polyline
          points={plotPoints(series[key].map(point => [px(point.size), by(point.value)]))}
          fill="none" stroke={colorOf(key)} strokeWidth={active ? 1.9 : 1} strokeOpacity={active ? 1 : 0.62} strokeLinejoin="round"
        />
        {!sphere && series[key].map(point => <circle key={point.size} cx={px(point.size).toFixed(2)} cy={by(point.value).toFixed(2)} r={active ? 2.3 : 1.7} fill={colorOf(key)} />)}
      </g>
    })}
    {labels.map(label => <text key={label.key} x={X1 + 5} y={(label.y + 3.5).toFixed(2)} fontSize="10.5" fill={colorOf(label.key)} fontWeight={label.key === state.method ? '700' : '400'}>
      {METHOD_TAG[label.key]}
    </text>)}
    <circle cx={markX.toFixed(2)} cy={by(step.value).toFixed(2)} r="5.2" fill="none" stroke={PLATE.rose} strokeWidth="1.6" />

    {/* Shared size axis */}
    {[0, 2, 4, 6, 8].map(tick => <g key={tick}>
      <path d={`M${px(tick).toFixed(2)} ${B_BOTTOM}v3`} stroke={PLATE.guide} />
      <text x={px(tick).toFixed(2)} y={B_BOTTOM + 13} textAnchor="middle" fontSize="10.5" fill={PLATE.muted}>{tick}</text>
    </g>)}
    <text x="305" y={B_BOTTOM + 13} textAnchor="end" fontSize="10.5" fill={PLATE.ink}>size n</text>
    <text x={X0 + 4} y={B_BOTTOM - 5} fontSize="10.5" fill={PLATE.ink}>|sum − M|, log scale</text>

    {/* Bottom quantitative strip */}
    <path d="M15 246H305" stroke={PLATE.guide} strokeWidth="0.9" />
    <text x="15" y="264" fontSize="11.5" fill={PLATE.blue} fontWeight="600">
      {isSphere ? `shell at ${step.size.toFixed(3)} r₀` : `cube ${step.size}`}: {plain(step.value, 4)}
    </text>
    <text x="305" y="264" textAnchor="end" fontSize="11" fill={PLATE.rose} fontWeight="600">
      error {signed(state.error, 4)}
    </text>
  </Plate>
}
