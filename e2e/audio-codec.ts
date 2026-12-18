import type { Page } from '@playwright/test'

type Box = { start: number; end: number }

function findIsoBox(view: DataView, start: number, end: number, target: string): Box | null {
  let offset = start
  while (offset + 8 <= end) {
    let size = view.getUint32(offset)
    const type = String.fromCharCode(
      view.getUint8(offset + 4),
      view.getUint8(offset + 5),
      view.getUint8(offset + 6),
      view.getUint8(offset + 7),
    )
    let header = 8
    if (size === 1) {
      if (offset + 16 > end) break
      size = Number(view.getBigUint64(offset + 8))
      header = 16
    } else if (size === 0) {
      size = end - offset
    }
    if (size < header || offset + size > end) break
    if (type === target) return { start: offset + header, end: offset + size }
    offset += size
  }
  return null
}

/** Validate an ISO BMFF (.m4a/.mp4) container and extract its duration in seconds. */
export function parseMp4Duration(bytes: Uint8Array): number {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  if (!findIsoBox(view, 0, bytes.byteLength, 'ftyp')) {
    throw new Error('Expected a valid MP4/M4A file (missing ftyp box)')
  }
  const moov = findIsoBox(view, 0, bytes.byteLength, 'moov')
  if (!moov) throw new Error('Expected a valid MP4/M4A file (missing moov box)')
  const mvhd = findIsoBox(view, moov.start, moov.end, 'mvhd')
  if (!mvhd) throw new Error('Expected a valid MP4/M4A file (missing mvhd box)')

  const version = view.getUint8(mvhd.start)
  const timescale = version === 1 ? view.getUint32(mvhd.start + 20) : view.getUint32(mvhd.start + 12)
  const duration = version === 1
    ? Number(view.getBigUint64(mvhd.start + 24))
    : view.getUint32(mvhd.start + 16)
  if (!timescale || !duration) throw new Error('Invalid MP4 mvhd timescale or duration')
  return duration / timescale
}

/** Build an open-codec 8-bit mono silent RIFF WAV matching the target duration. */
export function buildSilentWav(durationSeconds: number, sampleRate = 8000): Buffer {
  const dataSize = Math.max(sampleRate, Math.ceil(durationSeconds * sampleRate))
  const wav = Buffer.alloc(44 + dataSize, 0x80)
  wav.write('RIFF', 0, 'ascii')
  wav.writeUInt32LE(36 + dataSize, 4)
  wav.write('WAVE', 8, 'ascii')
  wav.write('fmt ', 12, 'ascii')
  wav.writeUInt32LE(16, 16) // PCM fmt chunk size
  wav.writeUInt16LE(1, 20) // AudioFormat = PCM
  wav.writeUInt16LE(1, 22) // NumChannels = 1
  wav.writeUInt32LE(sampleRate, 24)
  wav.writeUInt32LE(sampleRate, 28) // ByteRate = SampleRate * 1 * 8/8
  wav.writeUInt16LE(1, 32) // BlockAlign
  wav.writeUInt16LE(8, 34) // BitsPerSample
  wav.write('data', 36, 'ascii')
  wav.writeUInt32LE(dataSize, 40)
  return wav
}

/**
 * Playwright ships Google Chrome for Testing (with proprietary AAC decoding) on
 * Linux x86_64, macOS, and Windows, but falls back to open-source Chromium on
 * Linux ARM64 where `<audio src="...m4a">` rejects AAC with NotSupportedError.
 *
 * When the active browser natively decodes AAC this helper is a no-op.
 * Otherwise it verifies the real exported `.m4a` over HTTP (status 200,
 * `audio/mp4` MIME type, and valid `ftyp` + `moov > mvhd` container) and serves
 * a duration-matched PCM WAV so the real HTMLMediaElement playback, seek, and
 * `timeupdate` pipeline still runs end to end.
 */
export async function ensurePlayableAudio(page: Page): Promise<void> {
  const canPlayAac = await page.evaluate(
    () => document.createElement('audio').canPlayType('audio/mp4; codecs="mp4a.40.2"') !== '',
  )
  if (canPlayAac) return

  const wavByUrl = new Map<string, Promise<Buffer>>()
  await page.route('**/*.m4a', async (route) => {
    const req = route.request()
    const url = req.url()
    let wavPromise = wavByUrl.get(url)
    if (!wavPromise) {
      wavPromise = (async () => {
        const headers = { ...req.headers() }
        delete headers.range
        const response = await route.fetch({ headers })
        if (response.status() !== 200) {
          throw new Error(`Expected 200 for ${url}, got ${response.status()}`)
        }
        const contentType = response.headers()['content-type'] ?? ''
        if (!/audio\/(mp4|x-m4a)/i.test(contentType)) {
          throw new Error(`Expected audio/mp4 content-type for ${url}, got "${contentType}"`)
        }
        const duration = parseMp4Duration(await response.body())
        return buildSilentWav(duration)
      })()
      wavByUrl.set(url, wavPromise)
    }

    const wav = await wavPromise
    const range = req.headers().range
    const match = range ? /^bytes=(\d+)-(\d*)$/.exec(range) : null
    if (match) {
      const start = Number(match[1])
      if (start >= wav.length) {
        await route.fulfill({
          status: 416,
          headers: { 'content-range': `bytes */${wav.length}` },
        })
        return
      }
      const end = match[2] ? Math.min(Number(match[2]), wav.length - 1) : wav.length - 1
      const slice = wav.subarray(start, end + 1)
      await route.fulfill({
        status: 206,
        headers: {
          'content-type': 'audio/wav',
          'accept-ranges': 'bytes',
          'content-length': String(slice.length),
          'content-range': `bytes ${start}-${end}/${wav.length}`,
        },
        body: slice,
      })
      return
    }

    await route.fulfill({
      status: 200,
      headers: {
        'content-type': 'audio/wav',
        'accept-ranges': 'bytes',
        'content-length': String(wav.length),
      },
      body: wav,
    })
  })
}
