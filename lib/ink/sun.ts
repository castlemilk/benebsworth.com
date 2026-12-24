/**
 * Where the sun is over a place, right now.
 * Low-precision solar position (Astronomical Almanac): good to about 0.02° in declination
 * and a few seconds in the equation of time, far finer than a pixel here.
 */
export type Place = { lat: number; lon: number; tz: string }

const RAD = Math.PI / 180
export const SET = -0.833 // centre of the disc at sunrise and sunset, refraction and radius included

function almanac(ms: number) {
  const n = ms / 86400000 + 2440587.5 - 2451545
  const L = (280.46 + 0.9856474 * n) % 360, g = ((357.528 + 0.9856003 * n) % 360) * RAD
  const lam = (L + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD, eps = (23.439 - 4e-7 * n) * RAD
  const dec = Math.asin(Math.sin(eps) * Math.sin(lam)), ra = Math.atan2(Math.cos(eps) * Math.sin(lam), Math.cos(lam))
  let eot = L - ra / RAD; eot = ((((eot + 180) % 360) + 360) % 360) - 180 // degrees
  return { dec, eot }
}
/** Hour angle (degrees, 0 at true noon, negative in the morning) and altitude (degrees). */
export function sunAt(ms: number, lat: number, lon: number) {
  const { dec, eot } = almanac(ms), ut = (ms % 86400000) / 86400000 * 360
  let H = ut - 180 + lon + eot; H = ((((H + 180) % 360) + 360) % 360) - 180
  return { H, alt: altitude(H, lat, dec), dec }
}
/** sin a = sin φ sin δ + cos φ cos δ cos H */
export const altitude = (H: number, lat: number, dec: number) => Math.asin(Math.sin(lat * RAD) * Math.sin(dec) + Math.cos(lat * RAD) * Math.cos(dec) * Math.cos(H * RAD)) / RAD

/** The next time the sun crosses the horizon, or null within 200 days. */
export function nextCrossing(ms: number, lat: number, lon: number) {
  const up = (t: number) => sunAt(t, lat, lon).alt > SET
  const now = up(ms), step = 6 * 60000
  for (let t = ms + step; t < ms + 200 * 86400000; t += step) {
    if (up(t) !== now) { let a = t - step, b = t; while (b - a > 5000) { const m = (a + b) / 2; if (up(m) === now) a = m; else b = m } return { at: b, rises: !now } }
  }
  return null
}
const clock = (ms: number, tz: string) => new Intl.DateTimeFormat('en-AU', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: tz }).format(ms).replace(/\s?([ap])\.?m\.?/i, ' $1m')
const date = (ms: number, tz: string) => new Intl.DateTimeFormat('en-AU', { day: 'numeric', month: 'long', timeZone: tz }).format(ms)

/** "3:25 pm there now. The sun is 48° up and sets at 7:28 pm." */
export function sentence(ms: number, { lat, lon, tz }: Place) {
  const { alt } = sunAt(ms, lat, lon), next = nextCrossing(ms, lat, lon), deg = Math.max(1, Math.round(Math.abs(alt)))
  const where = alt > SET ? `${deg}° up` : `${deg}° below the horizon`
  if (!next) return `${clock(ms, tz)} there now. The sun is ${where}.`
  const far = next.at - ms > 26 * 3600000
  const when = far ? `on ${date(next.at, tz)}` : `at ${clock(next.at, tz)}`
  return `${clock(ms, tz)} there now. The sun is ${where} and ${far ? (next.rises ? 'does not rise until' : 'does not set until') + ' ' + date(next.at, tz) : (next.rises ? 'rises ' : 'sets ') + when}.`
}
