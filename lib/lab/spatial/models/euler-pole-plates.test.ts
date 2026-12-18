import { describe, expect, it } from 'vitest'
import {
  BAND_EDGES,
  DEG,
  EARTH_RADIUS_KM,
  GPS_NA_PA,
  GPS_SAN_ANDREAS_MM_YR,
  MM_PER_YR_PER_DEG_MYR,
  MORVEL_NA_PA,
  NUVEL_1A,
  NUVEL_1A_PAIR_TABLE,
  NUVEL_1A_RECALIBRATION,
  PAIRS,
  TIMELINE_MYR,
  add,
  angularDistance,
  bandIndex,
  bearing,
  circuitClosure,
  cross,
  dot,
  formatPosition,
  latLon,
  norm,
  omegaOf,
  pairPole,
  plateState,
  pointInPoleFrame,
  poleFrame,
  poleFrameCoordinates,
  poleOf,
  quadrantBearing,
  relativeOmega,
  ridgeOffsets,
  rotateAbout,
  scale,
  siteStates,
  speedCurve,
  subtract,
  surfaceSpeed,
  surfaceVelocity,
  unit,
  unitVector,
  type PlateId,
  type Vec,
} from './euler-pole-plates'

const angleDifference = (a: number, b: number) => Math.abs((((a - b) % 360) + 540) % 360 - 180)
const [NA_PA, EU_NA, NZ_PA] = PAIRS

describe('units and the sine law', () => {
  it('converts 1°/Myr at 90° from the pole to 111.19 mm/yr with R = 6371 km', () => {
    expect(EARTH_RADIUS_KM).toBe(6371)
    expect(MM_PER_YR_PER_DEG_MYR).toBeCloseTo(111.19493, 5)
    // Independent route: one turn of the equator in 360 Myr is the circumference 2πR.
    expect(MM_PER_YR_PER_DEG_MYR).toBeCloseTo((2 * Math.PI * 6371) / 360, 10)
    expect(surfaceSpeed(1, 90)).toBeCloseTo(111.195, 3)
    expect(surfaceSpeed(1, 30)).toBeCloseTo(111.19493 / 2, 4)
    expect(surfaceSpeed(1, 0)).toBe(0)
    expect(surfaceSpeed(1, 180)).toBeCloseTo(0, 10)
  })

  it('agrees with the cross product ω × r at every point: speed, direction and perpendicularity', () => {
    const omega = relativeOmega('na', 'pa')
    const pole = pairPole(NA_PA)
    const axis = unit(omega)
    let checked = 0
    for (let lat = -80; lat <= 80; lat += 20) {
      for (let lon = -170; lon <= 170; lon += 34) {
        const r = unitVector(lat, lon)
        const delta = angularDistance(axis, r)
        const v = surfaceVelocity(omega, lat, lon)
        // Closed form ωR sin δ against the vector product.
        expect(v.speed).toBeCloseTo(surfaceSpeed(pole.rate, delta), 9)
        expect(v.speed).toBeCloseTo(norm(cross(omega, r)) * EARTH_RADIUS_KM, 9)
        // Independent spherical trigonometry: the motion is at right angles to the great circle
        // to the pole, 90° clockwise of the bearing to the pole for an anticlockwise rotation.
        expect(angleDifference(v.azimuth, bearing(lat, lon, pole.lat, pole.lon) + 90)).toBeLessThan(1e-8)
        // No vertical component: the velocity is tangent to the sphere.
        expect(Math.abs(dot(cross(omega, r), r))).toBeLessThan(1e-18)
        checked++
      }
    }
    expect(checked).toBe(99)
  })

  it('keeps δ under a finite rotation and matches the velocity by finite differences and path length', () => {
    const omega = relativeOmega('nz', 'pa')
    const axis = unit(omega)
    const rate = norm(omega)
    const start = unitVector(-20, -113.7)
    const delta = angularDistance(axis, start)

    // Central difference of position over ±1 year against v = ω × r.
    const dt = 1e-6
    const plus = rotateAbout(start, axis, rate * dt)
    const minus = rotateAbout(start, axis, -rate * dt)
    const numeric = scale(subtract(plus, minus), EARTH_RADIUS_KM / (2 * dt))
    const exact = scale(cross(omega, start), EARTH_RADIUS_KM)
    for (let i = 0; i < 3; i++) expect(numeric[i]).toBeCloseTo(exact[i], 6)

    // 20 Myr of motion in 4000 steps: the summed chord lengths give the arc ω t R sin δ.
    let path = 0
    let previous = start
    for (let i = 1; i <= 4000; i++) {
      const next = rotateAbout(start, axis, (rate * 20 * i) / 4000)
      path += norm(subtract(next, previous)) * EARTH_RADIUS_KM
      expect(angularDistance(axis, next)).toBeCloseTo(delta, 9)
      previous = next
    }
    expect(path).toBeCloseTo(surfaceSpeed(rate / DEG, delta) * 20, 3)
    expect(path).toBeCloseTo(2960.3, 1)
  })

  it('samples a curve that is zero at both poles, symmetric and greatest 90° away', () => {
    const curve = speedCurve(0.7486)
    expect(curve[0]).toEqual({ delta: 0, speed: 0 })
    expect(curve[curve.length - 1].delta).toBe(180)
    expect(curve[curve.length - 1].speed).toBeCloseTo(0, 10)
    const peak = curve.reduce((best, sample) => (sample.speed > best.speed ? sample : best))
    expect(peak.delta).toBe(90)
    expect(peak.speed).toBeCloseTo(83.24, 2)
    for (let i = 0; i < curve.length; i++) expect(curve[i].speed).toBeCloseTo(curve[curve.length - 1 - i].speed, 9)
  })
})

describe('NUVEL-1A as published (DeMets, Gordon, Argus and Stein 1994)', () => {
  it('has a Cartesian column that agrees with the printed latitude, longitude and rate of every row', () => {
    for (const [id, row] of Object.entries(NUVEL_1A)) {
      if (id === 'pa') continue
      const rebuilt = omegaOf(row)
      // The NUVEL-1A rows print six decimals; the Juan de Fuca row prints five and a 0.1° pole.
      const tolerance = id === 'jf' ? 6e-5 : 7e-7
      for (let i = 0; i < 3; i++) expect(Math.abs(rebuilt[i] - row.omega[i])).toBeLessThan(tolerance)
    }
    expect(norm(NUVEL_1A.pa.omega)).toBe(0)
    expect(NUVEL_1A_RECALIBRATION).toBe(0.9562)
  })

  it('reproduces the separately printed table of plate pairs to its printed precision', () => {
    expect(NUVEL_1A_PAIR_TABLE).toHaveLength(16)
    for (const row of NUVEL_1A_PAIR_TABLE) {
      const pole = poleOf(relativeOmega(row.moving, row.fixed))
      expect(Math.abs(pole.rate - row.rate)).toBeLessThan(0.0055)
      // Printed poles are rounded to 0.1°; allow that plus the rounding of the Cartesian column.
      expect(angularDistance(unitVector(pole.lat, pole.lon), unitVector(row.lat, row.lon))).toBeLessThan(0.08)
    }
  })

  it('prints the three Lab pairs to two decimals in the pair table', () => {
    const printed = (moving: PlateId, fixed: PlateId) => NUVEL_1A_PAIR_TABLE.find(row => row.moving === moving && row.fixed === fixed)?.rate
    expect(printed('na', 'pa')).toBe(0.75)
    expect(printed('eu', 'na')).toBe(0.21)
    expect(printed('nz', 'pa')).toBe(1.36)
    for (const pair of PAIRS) expect(pairPole(pair).rate.toFixed(2)).toBe(printed(pair.moving, pair.fixed)?.toFixed(2))
  })

  it('gives the three poles of the Lab to the digits quoted', () => {
    const na = pairPole(NA_PA)
    expect(na.lat).toBeCloseTo(48.707, 3)
    expect(na.lon).toBeCloseTo(-78.167, 3)
    expect(na.rate).toBeCloseTo(0.7486, 4)
    expect(formatPosition(na.lat, na.lon)).toBe('48.7°N 78.2°W')
    const eu = pairPole(EU_NA)
    expect(eu.lat).toBeCloseTo(62.41, 2)
    expect(eu.lon).toBeCloseTo(135.82, 2)
    expect(eu.rate).toBeCloseTo(0.2137, 4)
    expect(formatPosition(eu.lat, eu.lon)).toBe('62.4°N 135.8°E')
    const nz = pairPole(NZ_PA)
    expect(nz.lat).toBeCloseTo(55.578, 3)
    expect(nz.lon).toBeCloseTo(-90.094, 3)
    expect(nz.rate).toBeCloseTo(1.3599, 4)
    expect(formatPosition(nz.lat, nz.lon)).toBe('55.6°N 90.1°W')
    // Speed 90° from each pole, and the time for one full turn of North America about its pole.
    expect(surfaceSpeed(na.rate, 90)).toBeCloseTo(83.24, 2)
    expect(surfaceSpeed(eu.rate, 90)).toBeCloseTo(23.765, 2)
    expect(surfaceSpeed(nz.rate, 90)).toBeCloseTo(151.22, 2)
    expect(360 / na.rate).toBeCloseTo(480.9, 1)
  })
})

describe('predictions at real plate-boundary sites', () => {
  it('reproduces a published prediction: the GPS pole of DeMets, Gordon and Argus (2010) at the San Andreas point', () => {
    // The paper quotes 49.4 ± 0.3 mm/yr towards N38.1°W ± 0.2° at 36.0°N, 120.6°W for Pacific
    // relative to North America, from the pole 50.2°N 74.5°W at 0.759°/Myr.
    const v = surfaceVelocity(omegaOf(GPS_NA_PA), 36.0, -120.6)
    expect(v.speed).toBeCloseTo(GPS_SAN_ANDREAS_MM_YR, 1)
    expect(angleDifference(v.azimuth + 180, 360 - 38.1)).toBeLessThan(0.15)
    expect(quadrantBearing(v.azimuth + 180)).toBe('N38.0°W')
  })

  it('pins the North America and Pacific numbers: one small circle, one speed, three headings', () => {
    const [san, queen, gulf] = siteStates(NA_PA)
    expect(san.delta).toBeCloseTo(33.314, 3)
    expect(queen.delta).toBeCloseTo(33.909, 3)
    expect(gulf.delta).toBeCloseTo(34.722, 3)
    expect(san.speed).toBeCloseTo(45.72, 2)
    expect(queen.speed).toBeCloseTo(46.44, 2)
    expect(gulf.speed).toBeCloseTo(47.41, 2)
    expect(quadrantBearing(san.azimuth)).toBe('S35.8°E')
    expect(quadrantBearing(san.azimuth + 180)).toBe('N35.8°W')
    expect(quadrantBearing(queen.azimuth)).toBe('S15.3°E')
    expect(quadrantBearing(gulf.azimuth)).toBe('S54.2°E')
    expect(gulf.azimuth - queen.azimuth).toBeCloseTo(-38.9, 1)
    // Distance between the two faults, and the spread of speed along 3,900 km of boundary.
    const km = (a: [number, number], b: [number, number]) => angularDistance(unitVector(...a), unitVector(...b)) * MM_PER_YR_PER_DEG_MYR
    expect(km([36.0, -120.6], [53.0, -132.8])).toBeCloseTo(2117, 0)
    expect(km([53.0, -132.8], [23.5, -108.5])).toBeCloseTo(3866, 0)
    expect(gulf.speed / san.speed - 1).toBeLessThan(0.04)
    // Measured slip at Wallace Creek, 33.9 mm/yr (Sieh and Jahns 1984), against the plate rate there.
    const wallace = surfaceVelocity(relativeOmega('na', 'pa'), 35.27, -119.83)
    expect(wallace.speed).toBeCloseTo(45.63, 2)
    expect(33.9 / wallace.speed).toBeCloseTo(0.743, 3)
  })

  it('agrees with the essay’s own route: δ by the spherical law of cosines and velocity by explicit east and north components', () => {
    // Equation (3) of the essay and the explicit east/north components of ω × r, written out
    // independently of the model's cross product, frame projection and atan2 distance.
    for (const pair of PAIRS) {
      const pole = pairPole(pair)
      const [wx, wy, wz] = relativeOmega(pair.moving, pair.fixed)
      for (const site of siteStates(pair)) {
        const [la, lo, lp, op] = [site.lat * DEG, site.lon * DEG, pole.lat * DEG, pole.lon * DEG]
        const cosDelta = Math.sin(la) * Math.sin(lp) + Math.cos(la) * Math.cos(lp) * Math.cos(lo - op)
        expect(Math.acos(cosDelta) / DEG).toBeCloseTo(site.delta, 8)
        const east = EARTH_RADIUS_KM * (-wx * Math.sin(la) * Math.cos(lo) - wy * Math.sin(la) * Math.sin(lo) + wz * Math.cos(la))
        const north = EARTH_RADIUS_KM * (wx * Math.sin(lo) - wy * Math.cos(lo))
        expect(Math.hypot(east, north)).toBeCloseTo(site.speed, 9)
        expect(angleDifference((Math.atan2(east, north) / DEG + 360) % 360, site.azimuth)).toBeLessThan(1e-8)
      }
    }
  })

  it('pins the remaining comparisons quoted in the essay', () => {
    const [san, , gulf] = siteStates(NA_PA)
    // The three boundary sites span 1.4° of angular distance from the pole.
    expect(gulf.delta - san.delta).toBeCloseTo(1.4, 1)
    const pole = pairPole(NA_PA)
    // No point of the Pacific side of the boundary is within 3,000 km of the pole.
    for (const [lat, lon] of [[23.5, -108.5], [31.5, -114.5], [33.0, -115.5], [36.0, -120.6], [40.4, -124.6], [53.0, -132.8], [58.0, -137.0]]) {
      expect(angularDistance(unitVector(lat, lon), unitVector(pole.lat, pole.lon)) * MM_PER_YR_PER_DEG_MYR).toBeGreaterThan(3000)
    }
    // East Pacific Rise at 20°S against the Gakkel Ridge.
    expect(siteStates(NZ_PA)[1].speed / siteStates(EU_NA)[0].speed).toBeCloseTo(12.2, 1)
    // Polar and equatorial radii against the mean radius, and the largest effect on a speed.
    // The essay says "within 0.25%" and "about 0.3 mm/yr" (polar radius 6356.75 km, equatorial 6378.14 km).
    const worst = Math.max((EARTH_RADIUS_KM - 6356.75) / EARTH_RADIUS_KM, (6378.14 - EARTH_RADIUS_KM) / EARTH_RADIUS_KM)
    expect(worst).toBeGreaterThan(0.002)
    expect(worst).toBeLessThan(0.0025)
    expect(worst * surfaceSpeed(pairPole(NZ_PA).rate, 90)).toBeCloseTo(0.3, 1)
    expect(1 / NUVEL_1A_RECALIBRATION).toBeCloseTo(1.046, 3)
  })

  it('compares NUVEL-1A with GPS and with MORVEL at the San Andreas point', () => {
    const nuvel = surfaceVelocity(relativeOmega('na', 'pa'), 36.0, -120.6)
    const gps = surfaceVelocity(omegaOf(GPS_NA_PA), 36.0, -120.6)
    const morvel = surfaceVelocity(omegaOf(MORVEL_NA_PA), 36.0, -120.6)
    expect(GPS_SAN_ANDREAS_MM_YR - nuvel.speed).toBeCloseTo(3.7, 1)
    expect(GPS_SAN_ANDREAS_MM_YR / nuvel.speed).toBeCloseTo(1.081, 3)
    expect(gps.azimuth - nuvel.azimuth).toBeCloseTo(-2.2, 1)
    expect(morvel.speed).toBeCloseTo(50.9, 1)
    // The paper reports a MORVEL to GPS difference of 2.6 ± 1.7 mm/yr in central California.
    expect(Math.hypot(gps.east - morvel.east, gps.north - morvel.north)).toBeCloseTo(2.5, 1)
    // NUVEL-1 was NUVEL-1A divided by 0.9562: the 1990 model put 47.8 mm/yr on the fault.
    expect(0.7486 / NUVEL_1A_RECALIBRATION).toBeCloseTo(0.7829, 4)
    expect(nuvel.speed / NUVEL_1A_RECALIBRATION).toBeCloseTo(47.8, 1)
    expect(surfaceSpeed(pairPole(NA_PA).rate * 1.046, 33.3)).toBeCloseTo(47.8, 1)
  })

  it('pins the Arctic to Atlantic and East Pacific Rise numbers and their sine ratios', () => {
    const [gakkel, iceland, atlantic] = siteStates(EU_NA)
    expect(gakkel.delta).toBeCloseTo(30.70, 2)
    expect(iceland.delta).toBeCloseTo(50.32, 2)
    expect(atlantic.delta).toBeCloseTo(76.92, 2)
    expect(gakkel.speed).toBeCloseTo(12.13, 2)
    expect(iceland.speed).toBeCloseTo(18.29, 2)
    expect(atlantic.speed).toBeCloseTo(23.15, 2)
    expect(atlantic.speed / gakkel.speed).toBeCloseTo(Math.sin(atlantic.delta * DEG) / Math.sin(gakkel.delta * DEG), 12)
    expect(atlantic.speed / gakkel.speed).toBeCloseTo(1.908, 3)
    expect(iceland.azimuth).toBeCloseTo(106.1, 1)
    expect(quadrantBearing(atlantic.azimuth)).toBe('S83.1°E')
    // The three sites lie within 3.4° of one meridian of the pole: a ridge at right angles to the motion.
    for (const site of [gakkel, iceland, atlantic]) expect(Math.abs(site.psi)).toBeLessThan(3.4)

    const [north, middle, south] = siteStates(NZ_PA)
    expect(north.delta).toBeCloseTo(55.43, 2)
    expect(middle.delta).toBeCloseTo(78.19, 2)
    expect(south.delta).toBeCloseTo(89.56, 2)
    expect(north.speed).toBeCloseTo(124.51, 2)
    expect(middle.speed).toBeCloseTo(148.02, 2)
    expect(south.speed).toBeCloseTo(151.21, 2)
    expect(north.observed?.value).toBe(120)
    expect(atlantic.observed?.value).toBe(22.9)
  })
})

describe('circuit closure', () => {
  it('sums the three relative angular velocities of each circuit to zero', () => {
    for (const pair of PAIRS) {
      const total = add(add(relativeOmega(pair.moving, pair.fixed), relativeOmega(pair.fixed, pair.third)), relativeOmega(pair.third, pair.moving))
      expect(norm(total)).toBeLessThan(1e-17)
    }
  })

  it('closes the velocity triangle at the junction and at any other point of the sphere', () => {
    for (const pair of PAIRS) {
      const closure = circuitClosure(pair)
      expect(closure.gap).toBeLessThan(1e-10)
      for (const [lat, lon] of [[-63, 12], [5, -170], [77, 95]]) {
        const legs: [PlateId, PlateId][] = [[pair.moving, pair.fixed], [pair.fixed, pair.third], [pair.third, pair.moving]]
        const sum = legs.map(([a, b]) => surfaceVelocity(relativeOmega(a, b), lat, lon))
          .reduce((acc, v) => [acc[0] + v.east, acc[1] + v.north], [0, 0])
        expect(Math.hypot(sum[0], sum[1])).toBeLessThan(1e-10)
      }
    }
  })

  it('pins the triangles quoted in the essay and the Lab guide', () => {
    const azores = circuitClosure(EU_NA).legs
    expect(azores.map(leg => leg.speed.toFixed(1))).toEqual(['23.2', '19.4', '4.7'])
    expect(azores.map(leg => quadrantBearing(leg.azimuth))).toEqual(['S83.2°E', 'N75.8°W', 'S64.4°W'])
    const mendocino = circuitClosure(NA_PA).legs
    expect(mendocino.map(leg => leg.speed.toFixed(1))).toEqual(['46.0', '55.5', '32.5'])
    expect(mendocino.map(leg => quadrantBearing(leg.azimuth))).toEqual(['S30.1°E', 'N65.9°W', 'N58.2°E'])
    const galapagos = circuitClosure(NZ_PA).legs
    expect(galapagos.map(leg => leg.speed.toFixed(1))).toEqual(['123.0', '128.5', '38.5'])
    // Africa to North America at 38°N on the ridge, against a measured 19.8 ± 0.2 mm/yr.
    expect(surfaceVelocity(relativeOmega('af', 'na'), 38.0, -30.5).speed).toBeCloseTo(19.9, 1)
  })

  it('opens by |scale − 1| times the first leg when one rate is rescaled', () => {
    for (const pair of PAIRS) {
      for (const factor of [0.5, 0.9562, 1.046, 1.114, 1.5]) {
        const closed = circuitClosure(pair)
        const opened = circuitClosure(pair, factor)
        expect(opened.gap).toBeCloseTo(Math.abs(factor - 1) * closed.legs[0].speed, 9)
        expect(opened.legs[0].speed).toBeCloseTo(factor * closed.legs[0].speed, 9)
      }
    }
    expect(circuitClosure(NA_PA, 1.046).gap).toBeCloseTo(2.12, 2)
    expect(circuitClosure(EU_NA, 1.046).gap).toBeCloseTo(1.07, 2)
    // A gap the size of the 14 ± 5 mm/yr non-closure reported at the Galápagos junction.
    expect(circuitClosure(NZ_PA, 1.114).gap).toBeCloseTo(14.0, 1)
  })

  it('finds the rounded pair table closing only to its printed precision', () => {
    const row = (moving: PlateId, fixed: PlateId) => {
      const found = NUVEL_1A_PAIR_TABLE.find(item => item.moving === moving && item.fixed === fixed)
      if (!found) throw new Error(`missing ${moving}-${fixed}`)
      return omegaOf(found)
    }
    // Eurasia to North America, North America to Africa, Africa to Eurasia.
    const azores = add(subtract(row('eu', 'na'), row('af', 'na')), row('af', 'eu'))
    expect(norm(azores) / DEG).toBeCloseTo(0.0065, 4)
    expect(norm(azores) / DEG).toBeLessThan(0.012)
    // Cocos to Nazca, Nazca to Pacific, Pacific to Cocos.
    const galapagos = subtract(add(row('co', 'nz'), row('nz', 'pa')), row('co', 'pa'))
    expect(norm(galapagos) / DEG).toBeLessThan(0.012)
  })
})

describe('pole frame and the Lab state', () => {
  it('builds a right-handed orthonormal frame with the anchor site on ψ = 0', () => {
    for (const pair of PAIRS) {
      const { pole, u, t } = poleFrame(pair)
      for (const v of [pole, u, t]) expect(norm(v)).toBeCloseTo(1, 12)
      expect(dot(pole, u)).toBeCloseTo(0, 12)
      expect(dot(cross(pole, u), t)).toBeCloseTo(1, 12)
      const anchor = pair.sites[pair.anchor]
      expect(poleFrameCoordinates(pair, anchor.lat, anchor.lon).psi).toBeCloseTo(0, 9)
      // Round trip through the frame.
      for (const [delta, psi] of [[12, -140], [33.3, 0], [90, 77], [171, 163]]) {
        const { lat, lon } = latLon(pointInPoleFrame(pair, delta, psi))
        const back = poleFrameCoordinates(pair, lat, lon)
        expect(back.delta).toBeCloseTo(delta, 9)
        expect(back.psi).toBeCloseTo(psi, 9)
      }
      // Sites are listed in order of distance from the pole.
      const deltas = siteStates(pair).map(site => site.delta)
      expect([...deltas].sort((a, b) => a - b)).toEqual(deltas)
    }
  })

  it('draws the stepped ridge through the anchor, and through every site of the two spreading pairs', () => {
    expect(BAND_EDGES[0]).toBe(4)
    expect(BAND_EDGES[BAND_EDGES.length - 1]).toBe(176)
    expect(bandIndex(5)).toBe(0)
    expect(bandIndex(22)).toBe(0)
    expect(bandIndex(22.1)).toBe(1)
    expect(bandIndex(175)).toBe(10)
    for (const pair of PAIRS) {
      const offsets = ridgeOffsets(pair)
      expect(offsets).toHaveLength(BAND_EDGES.length - 1)
      const sites = siteStates(pair)
      expect(offsets[bandIndex(sites[pair.anchor].delta)]).toBe(0)
      if (pair.key !== 'na-pa') {
        for (const site of sites) expect(offsets[bandIndex(site.delta)]).toBeCloseTo(site.psi, 9)
      }
      for (const offset of offsets) expect(Math.abs(offset)).toBeLessThan(10)
    }
  })

  it('reports the entry frame: 45.7 mm/yr, a 3498 km lever arm and 914 km in 20 Myr', () => {
    const state = plateState({ probe: 33.3, rateScale: 1, pair: 0 }, 2 / 3)
    expect(state.pair.key).toBe('na-pa')
    expect(state.rate).toBeCloseTo(0.7486, 4)
    expect(state.speed).toBeCloseTo(45.70, 2)
    expect(state.publishedSpeed).toBe(state.speed)
    expect(state.leverArm).toBeCloseTo(3497.8, 1)
    expect(state.equatorSpeed).toBeCloseTo(83.24, 2)
    expect(state.elapsed).toBeCloseTo(20, 12)
    expect(state.rotation).toBeCloseTo(14.97, 2)
    expect(state.travel).toBeCloseTo(914.0, 1)
    expect(formatPosition(state.startLat, state.startLon)).toBe('36.0°N 120.6°W')
    expect(quadrantBearing(state.startAzimuth)).toBe('S35.8°E')
    expect(state.matchedSite?.short).toBe('San Andreas')
    expect(state.closure.gap).toBeLessThan(1e-10)
    expect(TIMELINE_MYR).toBe(30)
  })

  it('moves the probe exactly as a rotation of its starting point about the pole', () => {
    for (const [probe, rateScale, pair, fraction] of [[33.3, 1, 0, 2 / 3], [76.9, 1.3, 1, 1], [78.2, 0.7, 2, 0.4], [150, 1.5, 2, 1]]) {
      const state = plateState({ probe, rateScale, pair }, fraction)
      const axis = unit(relativeOmega(state.pair.moving, state.pair.fixed))
      const start = unitVector(state.startLat, state.startLon)
      const moved = rotateAbout(start, axis, state.rotation * DEG)
      expect(angularDistance(moved, unitVector(state.lat, state.lon))).toBeLessThan(1e-9)
      expect(angularDistance(axis, moved)).toBeCloseTo(probe, 9)
      expect(state.rotation).toBeCloseTo(state.pole.rate * rateScale * fraction * TIMELINE_MYR, 12)
      expect(state.travel).toBeCloseTo(state.speed * state.elapsed, 12)
      expect(state.speed).toBeCloseTo(state.publishedSpeed * rateScale, 12)
      expect(state.leverArm).toBeCloseTo(EARTH_RADIUS_KM * Math.sin(probe * DEG), 12)
      // Arc length on the small circle: lever arm times the angle turned.
      expect(state.travel).toBeCloseTo(state.leverArm * state.rotation * DEG, 9)
    }
  })

  it('puts each preset probe on the small circle of its site and matches the site speed to 0.1 mm/yr', () => {
    const cases: [number, number, number, string, string][] = [
      [33.3, 0, 0, 'San Andreas', '45.7'],
      [30.7, 1, 0, 'Gakkel Ridge', '12.1'],
      [76.9, 1, 2, 'Atlantic 40°N', '23.1'],
      [78.2, 2, 1, 'Rise at 20°S', '148.0'],
    ]
    for (const [probe, pair, siteIndex, short, speed] of cases) {
      const state = plateState({ probe, rateScale: 1, pair }, 0)
      expect(state.matchedSite?.short).toBe(short)
      expect(state.sites[siteIndex].short).toBe(short)
      expect(state.speed.toFixed(1)).toBe(speed)
      expect(state.sites[siteIndex].speed.toFixed(1)).toBe(speed)
      const site = state.sites[siteIndex]
      expect(formatPosition(state.startLat, state.startLon)).toBe(formatPosition(site.lat, site.lon))
    }
    expect(plateState({ probe: 78.2, rateScale: 1, pair: 2 }, 1).travel).toBeCloseTo(4441, 0)
    expect(plateState({ probe: 78.2, rateScale: 1, pair: 2 }, 1).rotation).toBeCloseTo(40.80, 2)
    expect(plateState({ probe: 33.3, rateScale: 1.081, pair: 0 }, 0).speed).toBeCloseTo(49.4, 1)
  })

  it('formats headings and positions', () => {
    expect(quadrantBearing(0)).toBe('N0.0°E')
    expect(quadrantBearing(144.2)).toBe('S35.8°E')
    expect(quadrantBearing(244.4)).toBe('S64.4°W')
    expect(quadrantBearing(324.2)).toBe('N35.8°W')
    expect(quadrantBearing(-35.8)).toBe('N35.8°W')
    expect(formatPosition(-20, -113.7)).toBe('20.0°S 113.7°W')
    expect(formatPosition(62.41, 135.82)).toBe('62.4°N 135.8°E')
    expect(formatPosition(10, 190)).toBe('10.0°N 170.0°W')
    const v: Vec = [0, 0, 2]
    expect(latLon(v).lat).toBeCloseTo(90, 12)
  })
})
