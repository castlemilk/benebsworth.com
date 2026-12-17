import { expect, test, type Page } from '@playwright/test'
import type { PerspectiveCamera, SkinnedMesh } from 'three'
import type { AnatomyLayer } from '@schol/viewer/anatomy'
import { scholLaunchOptions } from './schol-browser'

test.use({
  launchOptions: scholLaunchOptions,
  viewport: { width: 1000, height: 740 },
  contextOptions: { reducedMotion: 'reduce' },
})

async function openFace(page: Page, expression = 'mouth-stretch') {
  await page.goto(
    '/schol/?clean&mode=head&camera=front&playing=0&movement=walking&expression=' + expression + '&time=0.13',
    { waitUntil: 'domcontentloaded' },
  )
  await page.waitForFunction(
    () =>
      window.__scholBody?.ready &&
      window.__scholFocus?.getState().settled &&
      window.__scholBody.getFaceStats().projection.path === 'exact' &&
      window.__scholScene?.getObjectByName('body-skin')?.visible,
    null,
    { timeout: 150000 },
  )
}

test('a configured walk keeps its pose on entering Head, smiling, returning and reopening the link', async ({
  page,
}) => {
  test.setTimeout(240000)
  await page.setViewportSize({ width: 1388, height: 835 })
  await page.goto(
    '/schol/?movement=walking&camera=front&layers=skin,eyes&time=0.42&playing=0&alignment=scoliosis&thoracic=77&lumbar=-68&strength=86',
    { waitUntil: 'domcontentloaded' },
  )
  const contact = page.getByTestId('motion-contact')
  const bodyReady = async () => {
    await expect(contact).toHaveAttribute('aria-busy', 'false', { timeout: 80000 })
    await expect(contact).not.toContainText('Fit unavailable')
    await expect(page.getByRole('slider', { name: 'Thoracic bend' })).toHaveValue('77')
  }
  const pose = () =>
    page.evaluate(() => {
      const b = window.__scholBody!
      const { pelvis, thorax, head } = b.getBoneWorldMatrices()
      return { movement: b.getSource().id, time: b.getTimeSec(), pelvis, thorax, head }
    })
  const headReady = () =>
    page.waitForFunction(
      () =>
        window.__scholFocus?.getState().settled &&
        window.__scholBody?.getFaceStats().projection.path === 'exact' &&
        window.__scholBody.getFace()?.expressionId === 'smile',
    )
  await bodyReady()
  const original = await pose()
  const modes = page.getByTestId('mode-segment')
  await modes.getByRole('radio', { name: 'Head', exact: true }).click()
  await page.waitForFunction(
    () =>
      window.__scholFocus?.getState().settled && window.__scholScene?.getObjectByName('body-skin')?.visible,
  )
  expect(await pose()).toEqual(original)
  await page.evaluate(() => window.__scholStore!.getState().setExpression('smile'))
  await headReady()
  expect(await pose()).toEqual(original)
  await expect.poll(() => new URL(page.url()).searchParams.get('expression')).toBe('smile')
  const link = new URL(page.url())
  expect(link.searchParams.get('alignment')).toBe('scoliosis')
  expect(link.searchParams.get('lumbar')).toBe('-68')
  await modes.getByRole('radio', { name: 'Body', exact: true }).click()
  await bodyReady()
  expect(await pose()).toEqual(original)
  await page.goto(link.href, { waitUntil: 'domcontentloaded' })
  await headReady()
  await expect.poll(pose, { timeout: 70000 }).toEqual(original)
  await modes.getByRole('radio', { name: 'Body', exact: true }).click()
  await bodyReady()
  expect(await pose()).toEqual(original)
})

test('facial contact stays active while the jaw moves over a walk and settles accurately on pause', async ({
  page,
}, info) => {
  test.setTimeout(210000)
  const faults: string[] = []
  page.on('pageerror', (err) => faults.push(err.message))
  page.on('console', (msg) => {
    if (/shader error|invalid_operation|continuous face projection unavailable/i.test(msg.text()))
      faults.push(msg.text())
  })
  const loaded = page.waitForResponse((r) => r.url().endsWith('/rig/face-motion.bin') && r.ok(), {
    timeout: 150000,
  })
  await openFace(page)
  await loaded
  const trace = await page.evaluate(async () => {
    const b = window.__scholBody!,
      s = window.__scholStore!
    const mesh = window.__scholScene!.getObjectByName('body-skin') as SkinnedMesh
    const index = (id: string) => mesh.userData.parts.findIndex((p: { id: string }) => p.id === id)
    const camera = window.__scholCamera!
    const results: { phase: number; angle: number; path: string; enabled: number }[] = []
    let mismatch = 0,
      lipGap = 0,
      neckGap = 0,
      extent = 0,
      shots = 0
    const sample = (part: string, vertices: number[]) => {
      const read = b.readFaceVertices('skin' as AnatomyLayer, index(part), vertices)
      if ('error' in read) throw new Error(read.error)
      for (const [i, p] of read.gpu.entries()) {
        mismatch = Math.max(mismatch, Math.hypot(...p.map((x, k) => x - read.cpu[i][k])))
        const v = mesh.position.clone().fromArray(p).project(camera)
        extent = Math.max(extent, Math.abs(v.x), Math.abs(v.y))
      }
      return read.gpu
    }
    // Compare facial GPU positions with the duplicated points across
    // the join that are driven by the body rig. A closed lip seam alone
    // does not catch an opening under the jaw or at the base of the skull.
    const joins = [
      [3, 77, 49, 127],
      [5, 92, 13, 46],
      [34, 90, 41, 20],
      [36, 38, 42, 28],
    ]
    const checkNeck = () => {
      const point = mesh.position.clone()
      for (const side of ['Skin.l#', 'Skin.r#']) {
        for (const [patch, local, neighbour, twin] of joins) {
          const read = b.readFaceVertices('skin' as AnatomyLayer, index(side + patch), [local])
          if ('error' in read) throw new Error(read.error)
          const other = mesh.userData.parts[index(side + neighbour)]
          mesh.getVertexPosition(other.vertexStart + twin, point).applyMatrix4(mesh.matrixWorld)
          neckGap = Math.max(neckGap, point.distanceTo(point.clone().fromArray(read.gpu[0])))
        }
      }
    }
    s.getState().setSpeed(0.5)
    s.getState().playExpression('mouth-stretch')
    // The simulation caps each tick at 100 ms, even when CPU rendering takes
    // seconds. Sample distinct solved frames across the expression.
    const deadline = performance.now() + 120_000
    let version = b.getFrameVersion()
    while (performance.now() < deadline) {
      await new Promise(requestAnimationFrame)
      if (b.getFrameVersion() === version) continue
      version = b.getFrameVersion()
      const f = b.getFace()
      if (!f || f.expressionId !== 'mouth-stretch') continue
      const p = b.getFaceStats().projection
      if (f.jawDeg > 3 && f.jawDeg < 34.8)
        results.push({ phase: f.tNorm, angle: f.jawDeg, path: p.path, enabled: p.on })
      if (p.path === 'motion' && f.tNorm > 0.13 + shots * 0.07 && shots < 4) {
        if (shots === 1 || shots === 3) checkNeck()
        sample('Skin.l#30', [4, 24, 145, 290])
        sample('Skin.r#36', [37])
        const rim = [6, 7, 8, 10, 11]
        const left = sample('Skin.l#33', rim)
        const right = sample('Skin.r#33', rim)
        for (const [i, v] of left.entries()) {
          lipGap = Math.max(lipGap, Math.hypot(...v.map((x, k) => x - right[i][k])))
        }
        shots++
      }
      if (shots === 4 && f.tNorm > 0.68 && f.tNorm < 0.9 && p.path === 'motion') break
    }
    s.setPlaying(false)
    return { results, shots, mismatch, lipGap, neckGap, extent, source: b.getSource().id }
  })
  expect(trace.source).toBe('walking')
  expect(trace.shots).toBe(4)
  expect(trace.extent).toBeLessThan(0.99)
  expect(trace.mismatch).toBeLessThan(0.00001)
  expect(trace.lipGap).toBeLessThan(0.00045)
  expect(trace.neckGap).toBeLessThan(0.00005)
  expect(trace.results.some((v) => v.phase < 0.4)).toBeTruthy()
  expect(trace.results.some((v) => v.phase > 0.6)).toBeTruthy()
  expect(trace.results.filter((v) => v.path !== 'motion' || !v.enabled)).toEqual([])
  await page.waitForFunction(() => window.__scholBody?.getFaceStats().projection.path === 'exact')
  await page.screenshot({ path: info.outputPath('jaw-release.png') })
  expect(faults).toEqual([])
})

test('refining a paused walk keeps the lips and cheeks within 1 mm of the moving pose', async ({ page }) => {
  test.setTimeout(180000)
  await openFace(page)
  const samples = await page.evaluate(async () => {
    const b = window.__scholBody!,
      s = window.__scholStore!.getState()
    const mesh = window.__scholScene!.getObjectByName('body-skin') as SkinnedMesh
    const patches = ['Skin.l#121', 'Skin.r#121', 'Skin.l#30', 'Skin.r#30'].map((part) => {
      const index = mesh.userData.parts.findIndex((p: { id: string }) => p.id === part)
      if (index < 0) throw new Error('Missing patch ' + part)
      return {
        index,
        vertices: Array.from(
          { length: Math.ceil(mesh.userData.parts[index].vertexCount / 8) },
          (_, i) => i * 8,
        ),
      }
    })
    const read = () =>
      patches.flatMap(({ index, vertices }) => {
        const q = b.readFaceVertices('skin' as AnatomyLayer, index, vertices)
        if ('error' in q) throw new Error(q.error)
        return q.gpu
      })
    // Seeking while paused displays the playback sample immediately, then
    // refines that same frame when the worker answers. Check both directions.
    const samples = []
    for (const time of [0.42, 0.66, 0.88, 2.31]) {
      s.setTimeSec(time)
      const start = performance.now()
      const waitFor = async (path: string) => {
        while (Math.abs(b.getTimeSec() - time) > 0.001 || b.getFaceStats().projection.path !== path) {
          if (performance.now() - start > 10000) throw new Error('Missing ' + path + ' at ' + time)
          await new Promise(requestAnimationFrame)
        }
      }
      await waitFor('motion')
      const moving = read()
      await waitFor('exact')
      const settled = read()
      samples.push({
        time,
        count: moving.length,
        mm: 1000 * Math.max(...moving.map((p, i) => Math.hypot(...p.map((x, k) => x - settled[i][k])))),
      })
    }
    return samples
  })
  for (const { count, mm, time } of samples) {
    expect(count).toBeGreaterThan(150)
    expect(mm, String(time)).toBeLessThan(1)
  }
})

test('switching between smile, blink, gaze and speech never applies the previous expression', async ({
  page,
}) => {
  test.setTimeout(210000)
  await openFace(page, 'smile')
  for (const id of ['smile', 'blink', 'gaze-left', 'speech-jaw', 'mouth-stretch', 'smile']) {
    await page.evaluate((id) => {
      const s = window.__scholStore!.getState()
      s.setSpeed(0.25)
      s.playExpression(id)
    }, id)
    await page.waitForFunction((id) => {
      const b = window.__scholBody!,
        f = b.getFace(),
        p = b.getFaceStats().projection
      return f?.expressionId === id && f.tNorm > 0.02 && p.path === 'motion' && p.on === 1
    }, id)
    const diff = await page.evaluate(() => {
      const mesh = window.__scholScene!.getObjectByName('body-skin') as SkinnedMesh
      const b = window.__scholBody!
      const i = mesh.userData.parts.findIndex((p: { id: string }) => p.id === 'Skin.r#30')
      const q = b.readFaceVertices('skin' as AnatomyLayer, i, [4, 24, 66, 105, 290])
      if ('error' in q) throw new Error(q.error)
      return Math.max(...q.gpu.map((p, j) => Math.hypot(...p.map((v, k) => v - q.cpu[j][k]))))
    })
    expect(diff, id).toBeLessThan(0.00001)
  }
})

test('a damaged optional motion track still allows the precise solver to finish a pose', async ({ page }) => {
  test.setTimeout(180000)
  let requested = false
  await page.route('**/rig/face-motion.bin', async (route) => {
    requested = true
    await route.fulfill({ contentType: 'application/octet-stream', body: Buffer.from('stale') })
  })
  await openFace(page)
  await expect.poll(() => requested).toBe(true)
  // A small movement may need zero corrections. Check a wide opening that
  // is known to need the solver even when no track could be decoded.
  await page.evaluate(() => window.__scholStore!.getState().setTimeSec(1.6))
  await page.waitForFunction(
    () =>
      (window.__scholBody?.getFace()?.jawDeg ?? 0) > 34 &&
      window.__scholBody?.getFaceStats().projection.path === 'exact',
  )
  const stats = await page.evaluate(() => {
    const s = window.__scholBody!.getFaceStats()
    return [s.faceOn, s.projection.on, s.projection.error]
  })
  expect(stats).toEqual([1, 1, null])
})

test('the warmed skin keeps the back and pelvis joined during arm raises and squats', async ({ page }) => {
  // The same warmed mesh goes through five movements and 40 synchronous
  // pixel readbacks. Keep it mounted for the entire sequence on SwiftShader.
  test.setTimeout(420000)
  await openFace(page)
  await page.evaluate(() => window.__scholStore!.getState().setExpression(null))
  for (const movement of ['overhead-press', 'overhead-reach', 'squat', 'lunge', 'walking']) {
    await page.evaluate((movement) => {
      const s = window.__scholStore!
      s.setMovement(movement)
      s.setTime(0.5)
    }, movement)
    await page.waitForFunction(
      (m) => window.__scholBody?.getSource().id === m && !window.__scholBody.getFace(),
      movement,
    )
    const seam = await page.evaluate(async () => {
      for (let k = 0; k < 3; k++) await new Promise(requestAnimationFrame)
      const mesh = window.__scholScene!.getObjectByName('body-skin') as SkinnedMesh
      const p = mesh.geometry.getAttribute('position'),
        half = p.count / 2
      const left = mesh.position.clone(),
        right = mesh.position.clone()
      let back = 0,
        pelvis = 0,
        gap = 0
      for (let i = 0; i < half; i++) {
        const y = p.getY(i)
        if (y < 0.71 || y > 1.47 || Math.abs(p.getX(i)) > 0.00001) continue
        if (y > 1.1 && p.getZ(i) < 0) back++
        if (y < 0.92) pelvis++
        mesh.getVertexPosition(i, left)
        mesh.getVertexPosition(i + half, right)
        gap = Math.max(gap, left.distanceTo(right))
      }
      return { back, pelvis, gap, visible: mesh.visible }
    })
    expect(seam.visible).toBeTruthy()
    expect(seam.back).toBeGreaterThan(10)
    expect(seam.pelvis).toBeGreaterThan(20)
    expect(seam.gap, movement).toBeLessThan(0.0001)
    if (movement.startsWith('overhead-')) {
      await checkCoverage(page, ['scapula_l', 'scapula_r', 'humerus_l', 'humerus_r'], ['front', 'back'])
    }
    if (movement === 'squat' || movement === 'lunge') {
      await checkCoverage(page, ['pelvis', 'femur_l', 'femur_r', 'tibia_l', 'tibia_r'], ['hips', 'side'])
    }
  }
  await page.evaluate(() => {
    const store = window.__scholStore!
    store.setMovement('overhead-press')
    store.setTime(0.17)
  })
  await page.waitForFunction(
    () =>
      window.__scholBody?.getSource().id === 'overhead-press' &&
      window.__scholBody.getFocus().settled &&
      window.__scholBody.getSolvedTimeSec() === 82 / 120,
  )
  // This is the turn of the radius that exposed the mid-forearm on Linux.
  await checkCoverage(page, ['ulna_l', 'ulna_r', 'radius_l', 'radius_r'], ['front', 'back'])
})

test('the open mouth is shaded from both sides of the head', async ({ page }) => {
  test.setTimeout(180000)
  await page.goto('/schol/?clean&mode=head&camera=front&expression=mouth-stretch&time=0.5', {
    waitUntil: 'domcontentloaded',
  })
  await page.waitForFunction(
    () =>
      window.__scholFocus?.getState().settled &&
      window.__scholBody?.getFaceStats().projection.path === 'exact' &&
      (window.__scholBody.getFace()?.jawDeg ?? 0) > 34,
  )
  const readings = await page.evaluate(() => {
    const body = window.__scholBody!,
      scene = window.__scholScene!,
      renderer = window.__scholRenderer!,
      camera = window.__scholCamera!.clone()
    const skin = scene.getObjectByName('body-skin') as SkinnedMesh
    const shade = scene.getObjectByName('face-cavities')!
    if (!shade?.visible) throw new Error('Missing mouth shading')
    const front = camera.position.clone()
    const target = camera
      .getWorldDirection(front.clone())
      .multiplyScalar(body.getFocus().cameraDistance)
      .add(front)
    const canvas = document.createElement('canvas')
    canvas.width = renderer.domElement.width
    canvas.height = renderer.domElement.height
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!
    try {
      return [-1, 1].map((side) => {
        camera.position
          .copy(front)
          .sub(target)
          .applyAxisAngle(camera.up, side * 0.28 * Math.PI)
          .add(target)
        camera.lookAt(target)
        camera.updateMatrixWorld(true)
        // Project the far lip sleeve and sample a patch just inside its lower edge.
        const id = side < 0 ? 'Skin.l#121' : 'Skin.r#121'
        const part = skin.userData.parts.findIndex((p: { id: string }) => p.id === id)
        const rim = body.readFaceVertices('skin' as AnatomyLayer, part, [376, 420, 430, 450])
        if ('error' in rim) throw new Error(rim.error)
        const [top, a, b, bottom] = rim.gpu.map((v) => front.clone().fromArray(v).project(camera))
        const point = a.lerp(b, 0.28)
        const x = Math.round(((1 + point.x + 0.075 * (bottom.x - top.x)) * canvas.width) / 2)
        const y = Math.round(((1 - point.y) * canvas.height) / 2)
        const coverage = (visible: boolean) => {
          shade.visible = visible
          renderer.render(scene, camera)
          ctx.clearRect(0, 0, canvas.width, canvas.height)
          ctx.drawImage(renderer.domElement, 0, 0)
          const pixels = ctx.getImageData(x - 4, y - 4, 9, 9).data
          let tissue = 0
          for (let i = 0; i < pixels.length; i += 4) if (pixels[i] - pixels[i + 1] > 22) tissue++
          return tissue / 81
        }
        return [coverage(true), coverage(false)]
      })
    } finally {
      shade.visible = true
      renderer.render(scene, window.__scholCamera!)
    }
  })
  for (const [shaded, control] of readings) {
    expect(shaded).toBeGreaterThan(0.75)
    expect(shaded - control).toBeGreaterThan(0.55)
  }
})

test('the neck, clavicles and ribs stay covered during a curved walk with an open jaw', async ({ page }) => {
  test.setTimeout(180000)
  await page.setViewportSize({ width: 520, height: 872 })
  await page.goto(
    '/schol/?mode=head&clean&movement=walking&camera=front&expression=mouth-stretch&time=0.42&cycle=1&playing=0&alignment=scoliosis&thoracic=77&lumbar=-68&strength=86',
    { waitUntil: 'domcontentloaded' },
  )
  await page.waitForFunction(
    () =>
      window.__scholBody?.getFaceStats().projection.path === 'exact' &&
      (window.__scholBody.getFace()?.jawDeg ?? 0) > 34 &&
      window.__scholFocus?.getState().settled &&
      window.__scholScene?.getObjectByName('body-skin')?.visible,
    null,
    { timeout: 150000 },
  )
  await checkCoverage(
    page,
    ['cervical_c5', 'cervical_c6', 'clavicle_l', 'clavicle_r', 'thorax'],
    ['front', 'chin'],
  )
})

async function checkCoverage(
  page: Page,
  names: string[],
  views: ('front' | 'back' | 'chin' | 'hips' | 'side')[],
) {
  const shots = await page.evaluate(
    ({ names, views }) => {
      const scene = window.__scholScene!,
        renderer = window.__scholRenderer!
      const camera = window.__scholCamera!.clone() as PerspectiveCamera
      camera.clearViewOffset()
      const skin = scene.getObjectByName('body-skin') as SkinnedMesh
      const bones = names.map((name) => {
        const bone = scene.getObjectByName('skeletal:' + name)
        if (!bone?.visible) throw new Error('Missing ' + name)
        return bone
      })
      const gl = renderer.getContext()
      const w = gl.drawingBufferWidth,
        h = gl.drawingBufferHeight
      const render = (showBones: boolean, showSkin: boolean) => {
        for (const bone of bones) bone.visible = showBones
        skin.visible = showSkin
        renderer.render(scene, camera)
        const data = new Uint8Array(w * h * 4)
        gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, data)
        return data
      }
      const difference = (a: Uint8Array, b: Uint8Array) => {
        let count = 0
        for (let i = 0; i < a.length; i += 4) {
          if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 24)
            count++
        }
        return count
      }
      try {
        return views.map((view) => {
          const chin = view === 'chin'
          const hips = view === 'hips' || view === 'side'
          const joint = skin.skeleton.getBoneByName(chin ? 'cervical_c5' : hips ? 'pelvis' : 'thorax')!
          const center = skin.position.clone().setFromMatrixPosition(joint.matrixWorld)
          center.y += chin ? 0.012 : hips ? -0.078 : 0.12
          if (chin) center.z += 0.056
          camera.position.copy(center)
          if (view === 'side') camera.position.x += 1.37
          else camera.position.z += chin ? 0.31 : hips ? 1.37 : view === 'back' ? -1.15 : 1.15
          if (chin) camera.position.y -= 0.13
          camera.lookAt(center)
          camera.updateMatrixWorld(true)
          // Removing the bones should make no visible difference at the
          // surface. Repeat without skin to prove the test could see them.
          const exposed = difference(render(true, true), render(false, true))
          const control = difference(render(true, false), render(false, false))
          return { view, exposed, control }
        })
      } finally {
        skin.visible = true
        for (const bone of bones) bone.visible = true
        renderer.render(scene, window.__scholCamera!)
      }
    },
    { names, views },
  )
  for (const { view, exposed, control } of shots) {
    expect(control, view).toBeGreaterThan(200)
    expect(exposed, view + ' ' + names.join(', ')).toBeLessThan(16)
  }
}

test('a neck component exports the animated jaw fold during a walk', async ({ page }) => {
  test.setTimeout(150000)
  await page.setViewportSize({ width: 1370, height: 877 })
  await page.goto(
    '/schol/?mode=head&camera=front&playing=0&expression=mouth-stretch&time=0.42&movement=walking&cycle=1',
    { waitUntil: 'domcontentloaded' },
  )
  await page.waitForFunction(
    () =>
      window.__scholBody?.getFaceStats().projection.path === 'exact' &&
      (window.__scholBody.getFace()?.jawDeg ?? 0) > 34 &&
      window.__scholFocus?.getState().settled &&
      window.__scholScene?.getObjectByName('body-skin')?.visible,
  )
  const sample = await page.evaluate(() => {
    const mesh = window.__scholScene!.getObjectByName('body-skin') as SkinnedMesh
    const area = window.__scholRenderer!.domElement.getBoundingClientRect()
    // Pick the visible neck patch near the join of the muscular and sternocleidomastoid regions.
    const anchor = mesh.getVertexPosition(24315, mesh.position.clone()).applyMatrix4(mesh.matrixWorld)
    const screen = anchor.project(window.__scholCamera!)
    const x = Math.floor((screen.x + 1) * area.width * 0.5)
    const y = Math.floor((1 - screen.y) * area.height * 0.5)
    const hit = window.__scholBody!.pickAt(x, y)
    if (hit?.layer !== 'skin') throw new Error('The neck surface was not picked')
    const part = mesh.userData.parts[hit.partIndex]
    const indices = mesh.geometry.index!.array.slice(part.indexStart, part.indexStart + part.indexCount)
    const vertices = [...new Set(Array.from(indices))]
    // Use the most displaced vertex so a skeleton-only export cannot pass by coincidence.
    const rest = mesh.position.clone()
    const posed = mesh.position.clone()
    let offset = 0
    let shift = 0
    for (const [n, index] of vertices.entries()) {
      rest.fromBufferAttribute(mesh.geometry.getAttribute('position'), index)
      mesh.applyBoneTransform(index, rest)
      mesh.getVertexPosition(index, posed)
      const delta = rest.distanceTo(posed)
      if (delta > shift) {
        shift = delta
        offset = n
      }
    }
    const world = mesh.getVertexPosition(vertices[offset], posed).applyMatrix4(mesh.matrixWorld).toArray()
    return { x: area.x + x, y: area.y + y, shift, world, offset }
  })
  expect(sample.shift).toBeGreaterThan(0.005)
  await page.mouse.click(sample.x, sample.y)
  await page.getByRole('button', { name: 'Export', exact: true }).click()
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: /3D component/ }).click(),
  ])
  const data = await (await import('node:fs/promises')).readFile(await file.path())
  const end = 20 + data.readUInt32LE(12)
  const doc = JSON.parse(data.toString('utf8', 20, end))
  const pos = doc.accessors[doc.meshes[0].primitives[0].attributes.POSITION]
  const view = doc.bufferViews[pos.bufferView]
  const start = end + 8 + (view.byteOffset ?? 0) + (pos.byteOffset ?? 0)
  const vertex = start + sample.offset * (view.byteStride ?? 12)
  const errors = sample.world.map((value, i) => data.readFloatLE(vertex + i * 4) - value)
  expect(Math.hypot(...errors)).toBeLessThan(0.00001)
})


test('both nostrils stay shaded as the head turns during a smile', async ({ page }) => {
  test.setTimeout(150000)
  await openFace(page, 'smile')
  for (const seconds of [0.8, 1.6]) {
    await page.evaluate((t) => window.__scholStore!.getState().setTimeSec(t), seconds)
    await page.waitForFunction(
      (t) =>
        Math.abs(window.__scholBody!.getTimeSec() - t) < 0.01 &&
        window.__scholBody!.getFaceStats().projection.path === 'exact',
      seconds,
    )
    const values = await page.evaluate(() => {
      const scene = window.__scholScene!,
        renderer = window.__scholRenderer!,
        camera = window.__scholCamera!.clone() as PerspectiveCamera
      const skin = scene.getObjectByName('body-skin') as SkinnedMesh
      const shade = scene.getObjectByName('face-cavities')!
      if (!shade?.visible) throw new Error('Missing cavity shading')
      // Look up at the live nose from below. Sample the centre of each opening
      // with the lining enabled and with the unshaded atlas as a control.
      const centres = ['Skin.l#28', 'Skin.r#28'].map((id) => {
        const part = skin.userData.parts.findIndex((p: { id: string }) => p.id === id)
        const rim = window.__scholBody!.readFaceVertices('skin' as AnatomyLayer, part, [
          180, 181, 182, 183, 184, 185, 186, 187, 188, 189, 190, 195,
        ])
        if ('error' in rim) throw new Error(rim.error)
        const centre = skin.position.clone().setScalar(0)
        for (const v of rim.gpu) centre.add(skin.position.clone().fromArray(v))
        return centre.divideScalar(rim.gpu.length)
      })
      const target = centres[0].clone().lerp(centres[1], 0.5)
      const head = skin.skeleton.bones.findIndex((bone) => bone.name === 'head')
      const axis = skin.skeleton.bones[head].matrixWorld.clone().multiply(skin.skeleton.boneInverses[head])
      const offset = target.clone().set(0, -1, 1).transformDirection(axis).multiplyScalar(0.16)
      camera.clearViewOffset()
      camera.position.copy(target).add(offset)
      camera.near = 0.001
      camera.lookAt(target)
      camera.updateProjectionMatrix()
      camera.updateMatrixWorld(true)
      const canvas = document.createElement('canvas')
      canvas.width = renderer.domElement.width
      canvas.height = renderer.domElement.height
      const ctx = canvas.getContext('2d', { willReadFrequently: true })!
      try {
        return [true, false].map((visible) => {
          shade.visible = visible
          renderer.render(scene, camera)
          ctx.clearRect(0, 0, canvas.width, canvas.height)
          ctx.drawImage(renderer.domElement, 0, 0)
          return centres.map((centre) => {
            const p = centre.clone().project(camera)
            const x = Math.round(((1 + p.x) * canvas.width) / 2)
            const y = Math.round(((1 - p.y) * canvas.height) / 2)
            const pixels = ctx.getImageData(x - 3, y - 3, 7, 7).data
            let dark = 0
            for (let i = 0; i < pixels.length; i += 4)
              if (pixels[i + 3] > 240 && pixels[i] < 115 && pixels[i] > pixels[i + 1]) dark++
            return dark / 49
          })
        })
      } finally {
        shade.visible = true
        renderer.render(scene, window.__scholCamera!)
      }
    })
    for (const side of [0, 1]) {
      expect(values[0][side]).toBeGreaterThan(0.85)
      expect(values[0][side] - values[1][side]).toBeGreaterThan(0.6)
    }
  }
})
