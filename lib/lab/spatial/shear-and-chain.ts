// Dimensionless shear time τ = St, streamwise wavenumber kx = 1.
export function kelvinMode(tilt: number, reynolds: number, time: number) {
  const ky = tilt - time
  const integral = time * (1 + tilt * tilt - tilt * time + time * time / 3)
  const amplitude = Math.exp(-integral / reynolds)
  const inviscid = (1 + tilt * tilt) / (1 + ky * ky)
  const enstrophy = amplitude * amplitude
  return { ky, amplitude, enstrophy, inviscid, gain: inviscid * enstrophy }
}

export const sites = 32
export const modeAt = (fraction: number) => 1 + Math.round(fraction * (sites - 1))

// H[n,n-1] = exp(g), H[n,n+1] = exp(-g). Hopping energy unit J = 1.
export function chainEigenvalue(g: number, open: boolean, mode: number) {
  if (open) return { re: 2 * Math.cos(Math.PI * mode / (sites + 1)), im: 0 }
  const k = 2 * Math.PI * (mode - 1) / sites
  return { re: 2 * Math.cosh(g) * Math.cos(k), im: -2 * Math.sinh(g) * Math.sin(k) }
}

export function chainMode(g: number, open: boolean, mode: number) {
  const q = mode * Math.PI / (sites + 1)
  const k = 2 * Math.PI * (mode - 1) / sites
  const vector = Array.from({ length: sites }, (_, i) => {
    const n = i + 1
    if (!open) return { re: Math.cos(k * n), im: Math.sin(k * n), bulk: 1 / sites }
    const wave = Math.sin(q * n)
    return { re: Math.exp(g * (n - (sites + 1) / 2)) * wave, im: 0, bulk: 2 * wave * wave / (sites + 1) }
  })
  const norm = Math.sqrt(vector.reduce((sum, v) => sum + v.re * v.re + v.im * v.im, 0))
  const profile = vector.map(v => ({ re: v.re / norm, im: v.im / norm, right: (v.re ** 2 + v.im ** 2) / norm ** 2, bulk: v.bulk }))
  const centre = profile.reduce((sum, v, i) => sum + (i + 1) * v.right, 0)
  return { profile, centre, ...chainEigenvalue(g, open, mode) }
}
