// Use the same WebGL backend for the atlas, its organ layers and the curve editor.
// Headless Chromium's default software renderer can stall the camera fit on macOS.
export const scholLaunchOptions = {
  args:
    process.platform === 'darwin'
      ? ['--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist']
      : ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
}
