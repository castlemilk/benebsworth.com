export const airTime = 2
export const glassTime = 3
export const transitTime = airTime + glassTime

/** Each segment has length 2. Time is measured in units of one air transit per unit length. */
export function pulseDistance(fraction: number) {
  const time = fraction * transitTime
  return time <= airTime ? time : 2 + (time - airTime) * 2 / glassTime
}

export function cubicWeights(t: number) {
  const u = 1 - t
  return [u ** 3, 3 * u ** 2 * t, 3 * u * t ** 2, t ** 3]
}
