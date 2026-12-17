import React from 'react'
import {
  ASYMPTOTIC_RECT_PSL_DB,
  PLATE_TAU_MAX,
  REFERENCE_INPUT_SNR_DB,
  ampToDb,
  chirpState,
} from '../../../../lib/lab/spatial/models/matched-filter-chirp'
import { PLATE, Plate, plotPoints, type PlateProps } from './plate'

const signed = (value: number, digits: number) => {
  const clean = Math.abs(value) < 0.5 * 10 ** -digits ? 0 : value
  return `${clean < 0 ? '−' : '+'}${Math.abs(clean).toFixed(digits)}`
}

const minus = (value: number, digits: number) => {
  const clean = Math.abs(value) < 0.5 * 10 ** -digits ? 0 : value
  return `${clean < 0 ? '−' : ''}${Math.abs(clean).toFixed(digits)}`
}

/**
 * Linked 2D ink-on-paper plate:
 * Upper panel shows the transmitted LFM chirp alongside its -6 dB noise-buried echo.
 * Lower panel shows the matched-filter compressed magnitude (dB), comparing exact zero-Doppler
 * and active shifted-Doppler slices against the -13.3 dB rectangular sidelobe reference.
 */
export function MatchedFilterChirpDiagram({ params, fraction }: PlateProps) {
  const bt = params.bt
  const doppler = params.doppler
  const window = params.window
  const state = chirpState({ bt, doppler, window }, fraction)

  // Upper panel: time waveform t/T in [-0.75, +0.75], amplitude in [-3.2, +3.2].
  const left = 42
  const right = 305
  const width = right - left
  const tx = (t: number) => left + (width * (t + 0.75)) / 1.5
  const uTop = 50
  const uBot = 112
  const uMid = 0.5 * (uTop + uBot)
  const uHalf = 0.5 * (uBot - uTop)
  const uy = (amp: number) => uMid - (Math.max(-3.2, Math.min(3.2, amp)) / 3.2) * uHalf

  const noisyPoints: [number, number][] = state.noisyEcho.times.map((t, i) => [tx(t), uy(state.noisyEcho.noisyRe[i])])
  const chirpPoints: [number, number][] = []
  for (let i = 0; i < state.noisyEcho.times.length; i++) {
    const t = state.noisyEcho.times[i]
    if (Math.abs(t) <= 0.5 + 1e-9) chirpPoints.push([tx(t), uy(state.noisyEcho.chirpRe[i])])
  }

  // Lower panel: compressed magnitude in dB, [0, -50] dB across tau/T in [-0.25, +0.25].
  const lTop = 146
  const lBot = 222
  const lHeight = lBot - lTop
  const dx = (tau: number) => left + (width * (tau + PLATE_TAU_MAX)) / (2 * PLATE_TAU_MAX)
  const dy = (db: number) => lTop + (lHeight * Math.min(50, Math.max(0, -db))) / 50

  const zeroSlicePoints: [number, number][] = state.sliceTaus.map((tau, i) => [dx(tau), dy(state.zeroDopplerSliceDb[i])])
  const activeSlicePoints: [number, number][] = state.sliceTaus.map((tau, i) => [dx(tau), dy(state.activeDopplerSliceDb[i])])

  const refSidelobeY = dy(ASYMPTOTIC_RECT_PSL_DB)
  const peakInFrame = Math.abs(state.peakTau) <= PLATE_TAU_MAX
  const peakDb = ampToDb(state.peakMagnitude)
  // Place the -13.3 dB reference label away from the active mainlobe peak to prevent text overlap.
  const refLabelOnLeft = state.peakTau > 0.04
  const dopplerTag = Math.abs(doppler) < 1e-6 ? 'Doppler 0' : `Doppler ${signed(doppler, 1)}`
  const winTag = state.window.name === 'Hamming' ? 'Hamming' : 'Rect'

  const title = `LFM chirp pulse compression with time-bandwidth product BT = ${bt.toFixed(0)}, Doppler shift f_d T = ${signed(doppler, 2)}, and ${state.window.name} window. Processing gain is ${signed(state.gainDb, 2)} dB, lifting a ${minus(REFERENCE_INPUT_SNR_DB, 1)} dB buried echo to ${signed(state.outputSnrDb, 2)} dB output SNR, with Rayleigh width 1/B = ${state.rayleighWidthT.toFixed(4)} T, −3 dB mainlobe width ${state.width3dBT.toFixed(4)} T, peak sidelobe ${minus(state.pslDb, 2)} dB, and active slice peak at delay ${minus(state.peakTau, 4)} T (probe at ${minus(state.scanTau, 3)} T reads ${minus(state.scanDb, 1)} dB).`

  return (
    <Plate title={title} heading="Buried chirp to sharp spike">
      {/* Upper panel: transmitted chirp and noise-buried echo */}
      <text x="15" y="43" fontSize="11">Chirp &amp; −6 dB echo · t/T</text>
      <text x="305" y="43" textAnchor="end" fontSize="10.5" fill={PLATE.copper} fontWeight="600">BT = {bt.toFixed(0)}</text>
      <rect x={left} y={uTop} width={width} height={uBot - uTop} fill="none" stroke={PLATE.guide} />
      <path d={`M${left} ${uMid}H${right}`} stroke={PLATE.guide} strokeDasharray="2 3" />
      <path d={`M${tx(-0.5).toFixed(2)} ${uTop}V${uBot}M${tx(0.5).toFixed(2)} ${uTop}V${uBot}`} stroke={PLATE.guide} strokeDasharray="2 3" />
      {[3, 0, -3].map(level => (
        <text key={level} x={left - 4} y={uy(level) + 3.5} textAnchor="end" fontSize="10.5">
          {level > 0 ? `+${level}` : level < 0 ? `−${Math.abs(level)}` : '0'}
        </text>
      ))}
      <polyline points={plotPoints(noisyPoints)} fill="none" stroke={PLATE.muted} strokeWidth="0.95" strokeOpacity="0.82" />
      <polyline points={plotPoints(chirpPoints)} fill="none" stroke={PLATE.copper} strokeWidth="1.25" />
      <text x={tx(-0.5)} y="123" textAnchor="middle" fontSize="10.5" fill={PLATE.muted}>−0.5</text>
      <text x={tx(0)} y="123" textAnchor="middle" fontSize="10.5" fill={PLATE.muted}>0</text>
      <text x={tx(0.5)} y="123" textAnchor="middle" fontSize="10.5" fill={PLATE.muted}>+0.5</text>

      {/* Lower panel: compressed matched-filter response in dB */}
      <text x="15" y="139" fontSize="11">Compressed |χ| (dB) · τ/T</text>
      <text x="305" y="139" textAnchor="end" fontSize="10.5" fill={PLATE.teal} fontWeight="600">{winTag} · {dopplerTag}</text>
      <rect x={left} y={lTop} width={width} height={lHeight} fill="none" stroke={PLATE.guide} />
      {[0, -20, -40].map(db => (
        <g key={db}>
          {db !== 0 && <path d={`M${left} ${dy(db).toFixed(2)}H${right}`} stroke={PLATE.guide} strokeOpacity="0.65" />}
          <text x={left - 4} y={dy(db) + 3.5} textAnchor="end" fontSize="10.5">{db === 0 ? '0' : `−${Math.abs(db)}`}</text>
        </g>
      ))}
      <path d={`M${dx(0).toFixed(2)} ${lTop}V${lBot}`} stroke={PLATE.guide} strokeDasharray="2 3" />
      <path d={`M${left} ${refSidelobeY.toFixed(2)}H${right}`} stroke={PLATE.rose} strokeWidth="1" strokeDasharray="3 2" />
      <text
        x={refLabelOnLeft ? left + 4 : right - 3}
        y={refSidelobeY - 3}
        textAnchor={refLabelOnLeft ? 'start' : 'end'}
        fontSize="10.5"
        fill={PLATE.rose}
      >
        −13.3 dB
      </text>

      <polyline points={plotPoints(zeroSlicePoints)} fill="none" stroke={PLATE.violet} strokeWidth="1.15" strokeDasharray="3 2" />
      <polyline points={plotPoints(activeSlicePoints)} fill="none" stroke={PLATE.teal} strokeWidth="1.65" />

      {Math.abs(doppler) > 1e-6 && peakInFrame && (
        <g>
          <path d={`M${dx(state.peakTau).toFixed(2)} ${dy(peakDb).toFixed(2)}V${lBot}`} stroke={PLATE.teal} strokeOpacity="0.5" strokeDasharray="2 2" />
          <circle cx={dx(state.peakTau)} cy={dy(peakDb)} r="3" fill={PLATE.teal} stroke={PLATE.paper} strokeWidth="1" />
        </g>
      )}
      <circle cx={dx(state.scanTau)} cy={dy(state.scanDb)} r="3.5" fill={PLATE.copper} stroke={PLATE.paper} strokeWidth="1.2" />

      <text x={left} y="234" textAnchor="start" fontSize="10.5" fill={PLATE.muted}>−0.25</text>
      <text x={dx(0)} y="234" textAnchor="middle" fontSize="10.5" fill={PLATE.muted}>0</text>
      <text x={right} y="234" textAnchor="end" fontSize="10.5" fill={PLATE.muted}>+0.25</text>

      {/* Quantitative readout footer */}
      <text x="15" y="252" fontSize="11" fill={PLATE.teal} fontWeight="600">
        Gain {signed(state.gainDb, 2)} dB · Δτ {state.width3dBT.toFixed(3)} T
      </text>
      <text x="305" y="252" textAnchor="end" fontSize="11" fill={PLATE.rose} fontWeight="600">
        PSL {minus(state.pslDb, 1)} dB
      </text>
      <text x="15" y="269" fontSize="11" fill={PLATE.copper}>
        Peak τ {minus(state.peakTau, 3)} T · probe {minus(state.scanDb, 1)} dB
      </text>
      <text x="305" y="269" textAnchor="end" fontSize="11" fill={PLATE.ink}>
        SNR {signed(state.outputSnrDb, 1)} dB
      </text>
    </Plate>
  )
}
