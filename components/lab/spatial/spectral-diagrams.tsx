import React from 'react'
import type { SpatialParams } from '../../../lib/lab/spatial/types'
import { chainEigenvalue, chainMode, kelvinMode, modeAt, sites } from '../../../lib/lab/spatial/shear-and-chain'

const ink = '#202e34', paper = '#f5f0df', teal = '#006e64', copper = '#a64227', guide = '#b8b7a7'
type Props = { params: SpatialParams; fraction: number }

function Plate({ title, children }: { title: string; children: React.ReactNode }) {
  return <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 278" width="320" height="278"
    role="img" aria-label={title} style={{ width: '100%', height: 'auto', display: 'block' }}
    fill={ink} fontSize="12" fontFamily="system-ui, sans-serif">
    <title>{title}</title><rect width="320" height="278" fill={paper} />{children}
  </svg>
}

export function ShearDiagram({ params: { tilt, reynolds }, fraction }: Props) {
  const time = fraction * 2 * tilt
  const mode = kelvinMode(tilt, reynolds, time)
  const x = (u: number) => 40 + 259 * u
  const y = (ratio: number) => 120 - 34 * Math.log10(ratio)
  const samples = Array.from({ length: 151 }, (_, i) => kelvinMode(tilt, reynolds, 2 * tilt * i / 150))
  const curve = (key: 'gain' | 'inviscid' | 'enstrophy') => samples.map((m, i) => [x(i / 150), y(m[key])].join(',')).join(' ')
  return <Plate title={`At shear time ${time.toFixed(2)}, kinetic energy gain is ${mode.gain.toFixed(3)} and enstrophy ratio is ${mode.enstrophy.toFixed(3)}.`}>
    <text x="15" y="25" fontSize="20" fontFamily="Georgia,serif">The Orr swing</text>
    <text x="15" y="47">Ratio to the initial mode · logarithmic scale</text>
    {[10, 1, 0.1, 0.01].map(v => <g key={v}><path d={`M40 ${y(v)}h259`} stroke={guide} /><text x="33" y={y(v) + 4} textAnchor="end">{v}</text></g>)}
    <svg x="40" y="65" width="259" height="125" viewBox="40 65 259 125" overflow="hidden">
      <path d={`M${x(fraction)} 65v125`} stroke={guide} />
      <polyline points={curve('inviscid')} fill="none" stroke={ink} strokeWidth="1.5" strokeDasharray="4 4" />
      <polyline points={curve('enstrophy')} fill="none" stroke={copper} strokeWidth="2" />
      <polyline points={curve('gain')} fill="none" stroke={teal} strokeWidth="2.6" />
      <circle cx={x(fraction)} cy={y(mode.gain)} r="4" fill={teal} />
    </svg>
    {[0, 0.5, 1].map(u => <text key={u} x={x(u)} y="206" textAnchor="middle">{u * 2 * tilt}</text>)}
    <text x="169" y="223" textAnchor="middle">Shear time, St</text>
    <text x="15" y="246" fill={teal}>Energy ×{mode.gain.toFixed(3)}</text>
    <text x="160" y="246" fill={copper}>Enstrophy ×{mode.enstrophy.toFixed(3)}</text>
    <text x="15" y="266">Dashed curve · inviscid energy</text>
  </Plate>
}

export function ChainDiagram({ params: { bias, boundary }, fraction }: Props) {
  const open = Boolean(boundary), m = modeAt(fraction), state = chainMode(bias, open, m)
  const rx = (v: number) => 160 + 40 * v, iy = (v: number) => 106 - 40 * v
  const siteX = (i: number) => 24 + i * 8.75, densityY = (d: number) => 247 - d * 48
  const outline = Array.from({ length: 129 }, (_, i) => {
    const k = i * Math.PI / 64
    return [rx(2 * Math.cosh(bias) * Math.cos(k)), iy(-2 * Math.sinh(bias) * Math.sin(k))].join(',')
  }).join(' ')
  return <Plate title={`${open ? 'Open chain' : 'Ring'}, mode ${m}, energy ${state.re.toFixed(3)} + ${state.im.toFixed(3)} i. Right-density centre ${state.centre.toFixed(2)}.`}>
    <text x="15" y="25" fontFamily="Georgia,serif" fontSize="20">Complex energy plane</text>
    <path d="M21 106h278 M160 35v132" stroke={guide} />
    <text x="169" y="48">Im E/J</text><text x="250" y="132">Re E/J</text>
    {[-2, 2].map(v => <text key={v} x={rx(v)} y="103" textAnchor="middle">{v}</text>)}
    <polyline points={outline} stroke={guide} fill="none" strokeDasharray="3 3" />
    {Array.from({ length: sites }, (_, i) => {
      const e = chainEigenvalue(bias, open, i + 1)
      return <circle key={i} cx={rx(e.re)} cy={iy(e.im)} r="2.5" fill={teal} />
    })}
    <circle cx={rx(state.re)} cy={iy(state.im)} r="5" fill={copper} stroke={paper} strokeWidth="1.5" />
    <text x="15" y="181">{open ? 'Open chain' : 'Periodic ring'} · mode {m} of {sites}</text>
    <text x="15" y="195" fontWeight="600">Density per site</text>
    {state.profile.map((v, i) => <g key={i}>
      <path d={`M${siteX(i)} 247V${densityY(v.right)}`} stroke={teal} strokeWidth="4" />
      <circle cx={siteX(i)} cy={densityY(v.bulk)} r="1.7" fill={copper} />
    </g>)}
    <path d="M19 248h282" stroke={guide} />
    <text x="15" y="268" fill={teal}>Bars · right density</text><text x="154" y="268" fill={copper}>Dots · biorthogonal</text>
  </Plate>
}
