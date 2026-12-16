import { createHash } from 'node:crypto'
import { readFileSync, existsSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import sharp from 'sharp'
import { conditionIcon, scholStudies, studyImage } from '@schol/viewer/studies'
import { AnatomyLayer } from '@schol/viewer/anatomy'
import { checkFaceAssets, viewerAssets } from '@schol/viewer/verify-assets'

describe('Schol site edition', () => {
  it.each(['draco_decoder.js', 'draco_decoder.wasm', 'draco_wasm_wrapper.js'])(
    'ships the exact Three.js decoder asset %s',
    file => {
      const bundled = readFileSync(`public/schol/draco/${file}`)
      const upstream = readFileSync(`node_modules/three/examples/jsm/libs/draco/${file}`)
      expect(bundled.equals(upstream)).toBe(true)
    },
  )

  it('starts with just the skeleton and mounts all available viewer layers', () => {
    const { layers, loaded } = viewerAssets()
    expect(layers.filter((l) => l.shown).map((l) => l.layer)).toEqual([AnatomyLayer.SKELETAL])
    expect(loaded).toEqual([AnatomyLayer.SKELETAL])
    expect(layers.map((l) => l.layer).sort()).toEqual(
      Object.values(AnatomyLayer).filter((l) => l !== AnatomyLayer.NERVOUS).sort(),
    )
    for (const { url } of layers) {
      expect(url).toMatch(/^\/schol\/models\//)
      expect(existsSync('public' + url)).toBe(true)
    }
  })

  it('ships transparent condition icons alongside the original model stills and the organ row renders', async () => {
    const conditions = scholStudies.filter(study => study.group === 'Conditions')
    expect(conditions.map(s => s.id).sort()).toEqual(['scapular-winging', 'scoliosis'])
    for (const { id } of conditions) {
      const icon = conditionIcon(id)
      expect(icon).not.toBe(studyImage(id))
      expect(existsSync('public' + studyImage(id))).toBe(true)
      const image = sharp('public' + icon)
      expect(await image.metadata()).toMatchObject({ width: 256, height: 256, format: 'webp', hasAlpha: true })
      const alpha = (await image.stats()).channels[3]
      expect(alpha.min).toBe(0)
      expect(alpha.max).toBe(255)
    }
    for (const id of ['kidney', 'stomach', 'pancreas', 'gallbladder', 'intestines']) {
      const file = `public/schol/organs/${id}.webp`
      expect(await sharp(file).metadata()).toMatchObject({ width: 192, height: 192, hasAlpha: true })
    }
  })

  it('ships a complete walking grid with replay links to the local viewer', () => {
    const page = readFileSync('public/schol/pressure/index.html', 'utf8')
    const embedded = page.match(/<script id="data" type="application\/json">([\s\S]*?)<\/script>/)
    const data = JSON.parse(embedded![1]) as {
      viewer: string
      csv: string
      walks: Array<{
        end: number
        start: number
        peakFrame: number
        peakFoot: string
        stepFoot: string
        peakUrl: string
        startUrl: string
        endUrl: string
      }>
    }
    expect(data.viewer).toBe('/schol/')
    expect(data.walks).toHaveLength(75)
    const [, ...records] = data.csv.trim().split(/\r?\n/)
    expect(records).toHaveLength(data.walks.length)
    const setups = new Set<string>()
    for (const [i, walk] of data.walks.entries()) {
      const row = records[i].split(',')
      const key = row.slice(0, 5).join(',')
      setups.add(key)
      expect(walk.start).toBe((walk.end + 131) % 132)
      for (const [link, foot, frame] of [
        [walk.peakUrl, walk.peakFoot, walk.peakFrame],
        [walk.startUrl, walk.stepFoot, walk.start],
        [walk.endUrl, walk.stepFoot, walk.end],
      ] as const) {
        expect(link.startsWith('/schol/?')).toBe(true)
        const params = new URLSearchParams(link.slice(link.indexOf('?')))
        expect(['thoracic', 'lumbar', 'rotation', 'leftLeg', 'rightLeg'].map(k => params.get(k)).join(',')).toBe(key)
        expect(params.get('foot')).toBe(foot)
        expect(params.get('playing')).toBe('0')
        expect(Number(params.get('time')) * 132).toBeCloseTo(frame, 8)
      }
    }
    expect(setups.size).toBe(75)
  })

  it('matches every regional pressure and strain trace to its walk and its two score columns', () => {
    const html = readFileSync('public/schol/pressure/index.html', 'utf8')
    const data = html.match(/<script id="data" type="application\/json">([\s\S]*?)<\/script>/)
    type Side = 'left' | 'right'
    type Reading = {
      frame: number
      peak: number
      limited: number
      count: number
      r: number[]
      partial: number[]
    }
    const { walks, traces, chains, regions, frames } = JSON.parse(data![1]) as {
      walks: { peakFoot: Side, peakFrame: number, zone: string, peak: number }[]
      traces: Record<Side, Reading[]>[]
      chains: { id: string }[]
      regions: { name: string }[]
      frames: number
    }
    expect(chains).toHaveLength(11)
    expect(new Set(chains.map(c => c.id)).size).toBe(11)
    expect(regions).toHaveLength(10)
    expect(traces).toHaveLength(75)
    expect(frames).toBe(132)
    for (const [index, feet] of traces.entries()) {
      const w = walks[index]
      const highest = feet[w.peakFoot][regions.findIndex(r => r.name === w.zone)]
      expect(highest.frame).toBe(w.peakFrame)
      expect(highest.peak).toBeCloseTo(w.peak, 1)
      for (const foot of [feet.left, feet.right]) {
        expect(foot).toHaveLength(regions.length)
        for (const trace of foot) {
          expect(trace.peak > 0 && trace.peak <= highest.peak).toBe(true)
          expect(Number.isInteger(trace.frame) && trace.frame >= 0 && trace.frame < frames).toBe(true)
          expect(trace.count >= 6 && trace.count <= frames).toBe(true)
          expect([0, 1]).toContain(trace.limited)
          for (const scores of [trace.r, trace.partial]) {
            expect(scores).toHaveLength(chains.length)
            expect(scores.every(n => Number.isFinite(n) && Math.abs(n) <= 1)).toBe(true)
          }
        }
      }
    }
  })

  it('includes a standalone, attributed reference map for the pressure comparison', async () => {
    const page = readFileSync('public/schol/pressure/index.html', 'utf8')
    expect(page).toContain('href="pressure-reference.svg"')
    expect(page).toContain('id="mun104-left"')
    expect(page).toContain('url(#foot-ramp)')
    expect(page).toContain('55 people · 2,640 contacts')
    expect(page).toContain('35 people · 1,001 contacts')
    expect(page).toContain('68.3% – 75.9%')
    expect(page).toContain('67.1% – 75.5%')
    const figure = readFileSync('public/schol/pressure/pressure-reference.svg', 'utf8')
    expect(figure).not.toMatch(/<(script|foreignObject)\b|\bhref=/i)
    const details = JSON.parse(figure.match(/<metadata>([\s\S]*?)<\/metadata>/)![1])
    expect(details.source).toBe('https://github.com/0todd0000/mun104')
    expect(details.license).toContain('Todd Colin Pataky')
    for (const foot of ['left', 'right']) {
      expect(details.maps['schol-' + foot].forward).toBeCloseTo(0.705, 3)
      expect(details.maps['mun104-' + foot].forward).toBeCloseTo(0.76, 2)
    }
    const image = await sharp(Buffer.from(figure)).metadata()
    expect([image.width, image.height]).toEqual([1120, 862])
  })

  it('pairs the walking report with the packaged dynamics and real, speed-matched reference data', async () => {
    const { evaluateForces, forceSignals, forceCSV, forceSummaryCSV, gaitDifferences } = await import('@schol/viewer/forces')
    const read = (name: string) => readFileSync('public/schol/forces/' + name, 'utf8')
    const html = read('index.html')
    const body = JSON.parse(html.match(/<script id="data" type="application\/json">([\s\S]*?)<\/script>/)![1])
    const data = JSON.parse(read('gait-reference.json'))
    expect(body).toMatchObject({
      ...data, viewer: '/schol/', frames: 132, participants: 120, trials: 999, stances: 1998, contact_N: 25,
      model_hz: 120, plate_hz: 250, source: 'https://doi.org/10.6084/m9.figshare.c.5311538',
    })
    const [columns,...changes] = read('curve-impact.csv').trim().split(/\r?\n/)
    expect(changes).toHaveLength(195)
    expect(body.responses).toHaveLength(changes.length)
    const names = columns.split(',')
    for (const [i,line] of changes.entries()) {
      const sample = body.responses[i]
      expect([sample.channel,sample.output,sample.side,sample.unit].every(Boolean)).toBe(true)
      expect(sample.adjusted - sample.straight).toBeCloseTo(sample.change, 6)
      expect(sample.rms_change).toBeLessThanOrEqual(Math.abs(sample.change)+1e-7)
      expect(sample.time_s * 120).toBeCloseTo(sample.frame_index, 5)
      expect(names.map(name=>String(sample[name])).join(',')).toBe(line)
    }
    for (const axis of ['V', 'AP', 'ML']) {
      const s = data.signals[axis]
      for (const a of [s.model, s.mean, s.p10, s.p90]) {
        expect(a).toHaveLength(101)
        expect(a.every(Number.isFinite)).toBe(true)
      }
      const error = s.model.reduce((sum: number, v: number, i: number) => sum + (s.mean[i] - v) ** 2, 0)
      expect(Math.sqrt(error / 101)).toBeCloseTo(s.rmse, 6)
    }
    const run = await evaluateForces({ movement: 'walking' })
    expect(run.cycle.limitedCount).toBe(0)
    const differences = gaitDifferences(run.cycle)
    expect(differences).toHaveLength(7)
    for (const { key, reading } of differences) {
      const gap = data.differences_pct[key]
      expect(gap.model).toBeCloseTo(Math.abs(reading!.value), 5)
      expect(gap.p10).toBeGreaterThanOrEqual(0)
      expect(gap.p90).toBeGreaterThan(gap.p10)
    }
    expect(data.differences_pct.early.mean).toBeCloseTo(4.622, 3)
    expect(data.differences_pct.rise.mean).toBeCloseTo(17.754, 3)
    expect(run.cycle.totalNs).toBeCloseTo(70 * 9.80665 * 1.1, 4)
    const peak = (run.cycle.left.contact!.early.value + run.cycle.right.contact!.early.value) / 2
    expect(peak / run.cycle.bodyWeight).toBeCloseTo(data.metrics.early_BW.model, 4)
    expect(forceSignals(run.cycle, 'l5', 'frontal')[0].values).toHaveLength(132)
    for (const [name, expected] of [['neutral-frames.csv', forceCSV(run)], ['neutral-summary.csv', forceSummaryCSV(run)]]) {
      expect(html).toContain('href="' + name + '"')
      const [header, ...rows] = read(name).trim().split(/\r?\n/)
      const [keys, ...computed] = expected.trim().split(/\r?\n/)
      expect(header).toEqual(keys)
      expect(rows.length).toEqual(computed.length)
      // Node and the browser may differ in the last few decimals. Selected
      // samples at the contacts, in swing and across the seam must agree.
      for (const i of [0, 5, 11, 33, 66, rows.length - 1]) {
        const stored = rows[i].split(',')
        for (const [k, value] of computed[i].split(',').entries()) {
          if (stored[k] !== value) {
            expect(value).not.toBe('')
            expect(stored[k]).not.toBe('')
            expect(Number(stored[k])).toBeCloseTo(Number(value), 3)
          }
        }
      }
    }
  }, 90000)

  it('preserves the independent walking measurements, model comparison and printed curves', async () => {
    const read = (name: string) => readFileSync('public/schol/forces/' + name, 'utf8')
    const html = read('index.html')
    const check = JSON.parse(read('overground.json'))
    const svg = read('overground.svg')
    expect(check).toMatchObject({
      dataset: '10.6084/m9.figshare.5722711.v6',
      threshold_N: 25,
      plates: { people: 35, trials: 226, stances: 725 },
      moments: { people: 16 },
    })
    expect(check.frames_sha256).toBe(createHash('sha256').update(read('neutral-frames.csv')).digest('hex'))
    expect(JSON.parse(svg.match(/<metadata>([\s\S]*?)<\/metadata>/)![1])).toEqual(check)
    expect(svg).not.toMatch(/<script|foreignObject|var\(--|href=|NaN|Infinity/)
    const charts = [
      ...['V', 'AP', 'ML'].map((key) => check.plates.signals[key]),
      ...['Ankle', 'Knee', 'Hip'].map((key) => check.moments.joints[key].trace),
    ]
    const { data, info } = await sharp(Buffer.from(svg)).removeAlpha().raw().toBuffer({ resolveWithObject: true })
    expect(info).toMatchObject({ width: 1080, height: 864, channels: 3 })
    // Check real ink inside each chart. CSS variables may work in browsers
    // while a standalone SVG decoder silently drops every coloured line.
    for (const [i, chart] of charts.entries()) {
      const { mean, model, p10, p90, rms } = chart
      for (const a of [model, mean, p10, p90]) {
        expect(a).toHaveLength(101)
        expect(a.every(Number.isFinite)).toBe(true)
      }
      expect(p10.every((v: number, k: number) => v <= p90[k])).toBe(true)
      const total = model.reduce((sum: number, x: number, k: number) => sum + (x - mean[k]) ** 2, 0)
      expect(Math.sqrt(total / 101)).toBeCloseTo(rms, 6)
      let line = 0, dashed = 0, band = 0
      const left = 84 + (i % 3) * 344, top = i < 3 ? 214 : 534
      for (let y = top; y < top + 114; y++) {
        for (let x = left; x < left + 258; x++) {
          const j = (y * info.width + x) * 3
          const r = data[j], g = data[j + 1], b = data[j + 2]
          if (r - g > 60 && b < 110) line++
          if (g - r > 40 && r < 115) dashed++
          if (r === 220 && g === 234 && b === 229) band++
        }
      }
      expect(line).toBeGreaterThan(180)
      expect(dashed).toBeGreaterThan(40)
      expect(band).toBeGreaterThan(500)
    }
    expect(html).toContain('href="overground.svg"')
    expect(html).toContain('href="overground.json"')
  })

  it('retains a connected skeleton with valid compressed geometry ranges', () => {
    const bytes = readFileSync('public/schol/models/skeletal.glb')
    const end = 20 + bytes.readUInt32LE(12)
    const text = bytes.subarray(20, end).toString()
    expect(text).not.toMatch(/incus\.|malleus\.|stapes\./i)
    const glb = JSON.parse(text)
    expect(glb.nodes.length).toBeGreaterThan(100)
    for (const node of glb.nodes) {
      if (node.mesh == null) continue
      for (const part of glb.meshes[node.mesh].primitives) {
        const range = glb.bufferViews[part.extensions.KHR_draco_mesh_compression.bufferView]
        expect(range.byteOffset).toBeGreaterThanOrEqual(0)
        expect(end + 8 + range.byteOffset + range.byteLength).toBeLessThanOrEqual(bytes.length)
        expect(glb.accessors[part.indices].count).toBeGreaterThan(0)
      }
    }
  })
})

it('builds the full facial solver with the binary files served by the site', async () => {
  const paths = await checkFaceAssets()
  expect(paths).toEqual(['face-binding', 'face-sdf', 'face-basis', 'face-projection', 'face-motion'].map(name => `/schol/models/rig/${name}.bin`))
}, 30000)
