import React from 'react'
import {
  EARTH_RADIUS_KM,
  MU_E_CO,
  chandrasekharMassSolar,
  effectiveGamma,
  massRadiusCurve,
  nonRelativisticRadiusKm,
  whiteDwarfState,
} from '../../../../lib/lab/spatial/models/chandrasekhar-degeneracy'
import { PLATE, Plate, plotPoints, type PlateProps } from './plate'

const M_MAX = 1.6
const R_MAX_K = 24
const EARTH_R_K = EARTH_RADIUS_KM / 1000
const X_LOG_MIN = -1 // x = 0.1
const X_LOG_MAX = 1 // x = 10
const G_MIN = 1.28
const G_MAX = 1.72

const formatKm = (km: number) => Math.round(km).toLocaleString('en-US')

const Sub = ({ children }: { children: string }) => (
  <>
    <tspan fontSize="7.8" dy="2.2">{children}</tspan>
    <tspan dy="-2.2">&#8203;</tspan>
  </>
)

/**
 * Linked 320 × 278 paper plate:
 * Upper panel: exact Chandrasekhar mass–radius relation R (10³ km) against M (M_sun), dashed
 * non-relativistic n = 3/2 polytrope curve (R ∝ M^(−1/3)), Earth radius R_⊕ line, and vertical
 * M_Ch collapse wall.
 * Lower panel: local effective adiabatic index Γ_eff(x) descending from 5/3 toward the 4/3
 * dynamical stability boundary, marking both the stellar core x_c and the radial probe shell.
 */
export function ChandrasekharDegeneracyDiagram({ params, fraction }: PlateProps) {
  const state = whiteDwarfState(
    { xc: params.xc, muE: params.muE, compareNr: params.compareNr },
    fraction,
  )
  const { solution: sol, probe, showNr } = state
  const curve = massRadiusCurve(sol.muE)
  const isIron = sol.muE > 2.05

  // Upper panel geometry: M ∈ [0, 1.6] M_sun, R ∈ [0, 24] × 10³ km.
  const x0 = 38
  const x1 = 306
  const y0 = 47
  const y1 = 144
  const mx = (m: number) => x0 + ((x1 - x0) * Math.min(M_MAX, Math.max(0, m))) / M_MAX
  const my = (rK: number) => y1 - ((y1 - y0) * Math.min(R_MAX_K, Math.max(0, rK))) / R_MAX_K

  const xWall = mx(sol.mChSolar)
  const yEarth = my(EARTH_R_K)

  // Exact Chandrasekhar M–R polyline (clipped neatly to R <= 24 × 10³ km, ending at (M_Ch, 0)).
  const relPts: [number, number][] = []
  for (const pt of curve) {
    const rK = pt.radiusKm / 1000
    if (rK <= R_MAX_K) relPts.push([mx(pt.massSolar), my(rK)])
  }
  relPts.push([xWall, my(0)])

  // Reference C/O (μ_e = 2.0) curve shown faintly when iron core is selected.
  const coRefPts: [number, number][] = []
  const coWallX = mx(chandrasekharMassSolar(MU_E_CO))
  if (isIron) {
    for (const pt of massRadiusCurve(MU_E_CO)) {
      const rK = pt.radiusKm / 1000
      if (rK <= R_MAX_K) coRefPts.push([mx(pt.massSolar), my(rK)])
    }
    coRefPts.push([coWallX, my(0)])
  }

  // Non-relativistic n = 3/2 polytrope curve R_NR(M) ∝ M^(−1/3) clipped to R_NR <= 24 × 10³ km.
  const nrPts: [number, number][] = []
  for (let i = 1; i <= 72; i++) {
    const m = (M_MAX * i) / 72
    const rK = nonRelativisticRadiusKm(m, sol.muE) / 1000
    if (rK <= R_MAX_K) nrPts.push([mx(m), my(rK)])
  }

  const activeX = mx(sol.massSolar)
  const activeY = my(sol.radiusKm / 1000)
  const activeNrY = my(sol.nrRadiusKm / 1000)

  // Lower panel geometry: Γ_eff(x) vs log10(x) for x ∈ [0.1, 10].
  const gy0 = 178
  const gy1 = 228
  const gx = (x: number) => {
    const lx = Math.log10(Math.min(10, Math.max(0.1, x)))
    return x0 + ((x1 - x0) * (lx - X_LOG_MIN)) / (X_LOG_MAX - X_LOG_MIN)
  }
  const gy = (g: number) => gy1 - ((gy1 - gy0) * (Math.min(G_MAX, Math.max(G_MIN, g)) - G_MIN)) / (G_MAX - G_MIN)

  const gammaPts: [number, number][] = Array.from({ length: 65 }, (_, i) => {
    const x = 10 ** (X_LOG_MIN + ((X_LOG_MAX - X_LOG_MIN) * i) / 64)
    return [gx(x), gy(effectiveGamma(x))]
  })

  const coreGx = gx(sol.xc)
  const coreGy = gy(sol.centralGamma)
  const probeClampedX = Math.max(0.1, probe.x)
  const probeGx = gx(probeClampedX)
  const probeGy = gy(probe.x >= 0.1 ? probe.gamma : effectiveGamma(0.1))

  const pctLimit = (sol.massRatioToLimit * 100).toFixed(1)
  const compLabel = isIron ? 'iron-56 (μ_e = 2.154)' : 'carbon-oxygen or helium (μ_e = 2.0)'
  const title = `Relativistic white dwarf (${compLabel}) at central Fermi parameter x_c = ${sol.xc.toFixed(2)}: mass M = ${sol.massSolar.toFixed(4)} M_sun (${pctLimit}% of Chandrasekhar limit ${sol.mChSolar.toFixed(4)} M_sun), radius R = ${formatKm(sol.radiusKm)} km (${sol.radiusEarth.toFixed(3)} Earth radii) against non-relativistic n = 3/2 radius ${formatKm(sol.nrRadiusKm)} km. Central adiabatic index Γ_eff = ${sol.centralGamma.toFixed(4)} (mean ${sol.meanGamma.toFixed(4)}); radial probe at r/R = ${probe.rFrac.toFixed(2)} has x = ${probe.x.toFixed(3)} and Γ_eff = ${probe.gamma.toFixed(4)}.`

  return (
    <Plate title={title} heading="Mass, radius and the 4/3 cliff">
      {/* Compact inline legend for upper M–R panel */}
      <text x="15" y="40" fontSize="10.5">R (10³ km)</text>
      <line x1="76" y1="36.5" x2="87" y2="36.5" stroke={PLATE.blue} strokeWidth="2" />
      <text x="90" y="40" fontSize="10.5" fill={PLATE.blue} fontWeight="600">Exact</text>
      <line x1="126" y1="36.5" x2="137" y2="36.5" stroke={PLATE.violet} strokeWidth="1.5" strokeDasharray="3 2" />
      <text x="140" y="40" fontSize="10.5" fill={PLATE.violet} fontWeight="600">n=3/2</text>
      <line x1="181" y1="36.5" x2="192" y2="36.5" stroke={PLATE.rose} strokeWidth="1.5" strokeDasharray="3 2" />
      <text x="195" y="40" fontSize="10.5" fill={PLATE.rose} fontWeight="600">M<Sub>Ch</Sub></text>
      <line x1="236" y1="36.5" x2="247" y2="36.5" stroke={PLATE.olive} strokeWidth="1.3" strokeDasharray="2 2" />
      <text x="250" y="40" fontSize="10.5" fill={PLATE.olive}>R⊕</text>

      {/* Upper plot frame and forbidden collapse region right of M_Ch */}
      <rect x={xWall} y={y0} width={x1 - xWall} height={y1 - y0} fill={PLATE.rose} fillOpacity="0.09" />
      <rect x={x0} y={y0} width={x1 - x0} height={y1 - y0} fill="none" stroke={PLATE.guide} />

      {/* Horizontal gridlines and y-axis ticks (0, 8, 16, 24 × 10³ km) */}
      {[0, 8, 16, 24].map(rK => (
        <g key={rK}>
          {rK > 0 && rK < 24 && (
            <path d={`M${x0} ${my(rK).toFixed(2)}H${x1}`} stroke={PLATE.guide} strokeDasharray="2 3" strokeOpacity="0.65" />
          )}
          <text x={x0 - 5} y={my(rK) + 3.5} textAnchor="end" fontSize="10.5">{rK}</text>
        </g>
      ))}

      {/* Earth radius horizontal reference line */}
      <path d={`M${x0} ${yEarth.toFixed(2)}H${x1}`} stroke={PLATE.olive} strokeDasharray="2 2" strokeOpacity="0.8" />
      <text x={x0 + 4} y={yEarth - 3.5} fontSize="10.5" fill={PLATE.olive}>R⊕ 6.37</text>

      {/* X-axis ticks (M in solar masses) */}
      {[0, 0.5, 1.0].map(m => (
        <g key={m}>
          <line x1={mx(m)} y1={y1} x2={mx(m)} y2={y1 + 3.5} stroke={PLATE.guide} />
          <text x={mx(m)} y={y1 + 13} textAnchor={m === 0 ? 'start' : 'middle'} fontSize="10.5">
            {m === 0 ? '0' : m.toFixed(1)}
          </text>
        </g>
      ))}
      <line x1={mx(1.5)} y1={y1} x2={mx(1.5)} y2={y1 + 3.5} stroke={PLATE.guide} />
      <text x={x1} y={y1 + 13} textAnchor="end" fontSize="10.5">1.5 M<Sub>sun</Sub></text>

      {/* Faint C/O reference curve when comparing iron core */}
      {isIron && (
        <>
          <line x1={coWallX} y1={y0} x2={coWallX} y2={y1} stroke={PLATE.guide} strokeDasharray="2 3" />
          <polyline points={plotPoints(coRefPts)} fill="none" stroke={PLATE.guide} strokeWidth="1.2" />
        </>
      )}

      {/* Non-relativistic n = 3/2 dashed curve and exact Chandrasekhar relativistic curve */}
      <polyline points={plotPoints(nrPts)} fill="none" stroke={PLATE.violet} strokeWidth="1.4" strokeDasharray="3.5 2.5" />
      <polyline points={plotPoints(relPts)} fill="none" stroke={PLATE.blue} strokeWidth="2.0" />

      {/* Vertical Chandrasekhar wall */}
      <line x1={xWall} y1={y0} x2={xWall} y2={y1} stroke={PLATE.rose} strokeWidth="1.4" strokeDasharray="3 2.5" />
      <text x={xWall - 4} y={y0 + 12} textAnchor="end" fontSize="10.5" fill={PLATE.rose} fontWeight="600">
        M<Sub>Ch</Sub> = {sol.mChSolar.toFixed(2)} M<Sub>sun</Sub>
      </text>

      {/* Active star marker + non-relativistic comparison drop */}
      {showNr && sol.nrRadiusKm / 1000 <= R_MAX_K && (
        <>
          <line x1={activeX} y1={activeNrY} x2={activeX} y2={activeY} stroke={PLATE.violet} strokeWidth="1.3" strokeDasharray="2 1.5" />
          <circle cx={activeX} cy={activeNrY} r="3.2" fill={PLATE.paper} stroke={PLATE.violet} strokeWidth="1.6" />
        </>
      )}
      <circle cx={activeX} cy={activeY} r="4.4" fill={PLATE.copper} stroke={PLATE.paper} strokeWidth="1.5" />

      {/* Lower panel: effective adiabatic index Γ_eff(x) vs log10(x) */}
      <text x="15" y="172" fontSize="10.5">Adiabatic index Γ<Sub>eff</Sub>(x)</text>
      <circle cx="174" cy="168.5" r="3.2" fill={PLATE.copper} />
      <text x="180" y="172" fontSize="10.5" fill={PLATE.copper} fontWeight="600">Core x<Sub>c</Sub></text>
      <circle cx="235" cy="168.5" r="3" fill={PLATE.paper} stroke={PLATE.blue} strokeWidth="1.6" />
      <text x="241" y="172" fontSize="10.5" fill={PLATE.blue} fontWeight="600">Probe x(r)</text>

      <rect x={x0} y={gy0} width={x1 - x0} height={gy1 - gy0} fill="none" stroke={PLATE.guide} />

      {/* Reference horizontal lines at 5/3, 1.5, and 4/3 collapse threshold */}
      <path d={`M${x0} ${gy(5 / 3).toFixed(2)}H${x1}`} stroke={PLATE.teal} strokeDasharray="2 3" strokeOpacity="0.65" />
      <text x={x0 - 5} y={gy(5 / 3) + 3.5} textAnchor="end" fontSize="10.5" fill={PLATE.teal}>5/3</text>

      <path d={`M${x0} ${gy(1.5).toFixed(2)}H${x1}`} stroke={PLATE.guide} strokeDasharray="2 3" strokeOpacity="0.6" />
      <text x={x0 - 5} y={gy(1.5) + 3.5} textAnchor="end" fontSize="10.5">1.5</text>

      <path d={`M${x0} ${gy(4 / 3).toFixed(2)}H${x1}`} stroke={PLATE.rose} strokeWidth="1.2" strokeDasharray="3 2" />
      <text x={x0 - 5} y={gy(4 / 3) + 3.5} textAnchor="end" fontSize="10.5" fill={PLATE.rose} fontWeight="600">4/3</text>
      <text x={x0 + 4} y={gy(4 / 3) - 3} fontSize="10.5" fill={PLATE.rose}>4/3 collapse edge</text>

      {/* Log-x ticks for Fermi relativity x */}
      {[
        { x: 0.1, label: '0.1' },
        { x: 0.3, label: '0.3' },
        { x: 1, label: 'x = 1' },
        { x: 3, label: '3' },
        { x: 10, label: '10' },
      ].map(({ x, label }) => (
        <g key={label}>
          <line x1={gx(x)} y1={gy1} x2={gx(x)} y2={gy1 + 3} stroke={PLATE.guide} />
          <text
            x={gx(x)}
            y={gy1 + 12.5}
            textAnchor={x === 0.1 ? 'start' : x === 10 ? 'end' : 'middle'}
            fontSize="10.5"
          >
            {label}
          </text>
        </g>
      ))}

      {/* Exact Γ_eff(x) curve and live markers */}
      <polyline points={plotPoints(gammaPts)} fill="none" stroke={PLATE.teal} strokeWidth="1.9" />
      <circle cx={probeGx} cy={probeGy} r="3.4" fill={PLATE.paper} stroke={PLATE.blue} strokeWidth="1.7" />
      <circle cx={coreGx} cy={coreGy} r="4.0" fill={PLATE.copper} stroke={PLATE.paper} strokeWidth="1.3" />

      {/* Quantitative two-line footer */}
      <text x="15" y="255" fontSize="10.5" fontWeight="600" fill={PLATE.ink}>
        M = {sol.massSolar.toFixed(3)} M<Sub>sun</Sub> ({pctLimit}% M<Sub>Ch</Sub>) · R = {formatKm(sol.radiusKm)} km ({sol.radiusEarth.toFixed(2)} R⊕)
      </text>
      <text x="15" y="271" fontSize="10.5" fill={PLATE.muted}>
        x<Sub>c</Sub> = {sol.xc.toFixed(2)} · Γ<Sub>c</Sub> = {sol.centralGamma.toFixed(3)} · n=3/2: {formatKm(sol.nrRadiusKm)} km · μ<Sub>e</Sub> = {sol.muE}
      </text>
    </Plate>
  )
}
