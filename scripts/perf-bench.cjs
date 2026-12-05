/* eslint-disable @typescript-eslint/no-require-imports, no-empty */
// Core Web Vitals benchmark: LCP, FCP, CLS, TTFB, JS/CSS/bytes transferred per page type.
// Usage: node .cache/perf-bench.cjs [label] — writes .cache/perf-<label>.json
const { chromium } = require('playwright');
const fs = require('fs');

const PAGES = {
  'home': '/',
  'study-chapter-nocharts': '/study/vol3/20-conclusion/',
  'study-chapter-katex': '/study/vol3/19-agent-economics/',
  'blog-post': '/blog/every-number-has-a-boundary/',
  'lab-index': '/lab/',
  'learning-index': '/learning/ml-systems/',
};

(async () => {
  const label = process.argv[2] || 'run';
  const results = {};
  for (const [name, path] of Object.entries(PAGES)) {
    const browser = await chromium.launch();
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    const bytes = { js: 0, css: 0, html: 0, img: 0, font: 0, other: 0 };
    let jsCount = 0;
    page.on('response', async (res) => {
      try {
        const url = res.url();
        const body = await res.body().catch(() => null);
        const len = body ? body.length : 0;
        if (url.endsWith('.js')) { bytes.js += len; jsCount++; }
        else if (url.endsWith('.css')) bytes.css += len;
        else if (/\.(png|jpg|webp|avif|svg)/.test(url)) bytes.img += len;
        else if (/\.(woff2?|ttf|otf)/.test(url)) bytes.font += len;
        else if (res.request().resourceType() === 'document') bytes.html += len;
        else bytes.other += len;
      } catch {}
    });
    const t0 = Date.now();
    await page.goto('http://localhost:4321' + path, { waitUntil: 'networkidle', timeout: 40000 });
    // collect paint metrics
    const metrics = await page.evaluate(() => new Promise((resolve) => {
      const out = {};
      const nav = performance.getEntriesByType('navigation')[0];
      out.ttfb = nav ? Math.round(nav.responseStart) : null;
      out.domContentLoaded = nav ? Math.round(nav.domContentLoadedEventEnd) : null;
      out.load = nav ? Math.round(nav.loadEventEnd) : null;
      const paints = performance.getEntriesByType('paint');
      const fcp = paints.find(p => p.name === 'first-contentful-paint');
      out.fcp = fcp ? Math.round(fcp.startTime) : null;
      // LCP via observer — replay buffered entries
      let lcp = null;
      try {
        new PerformanceObserver((list) => {
          const entries = list.getEntries();
          if (entries.length) lcp = Math.round(entries[entries.length - 1].startTime);
        }).observe({ type: 'largest-contentful-paint', buffered: true });
      } catch {}
      let cls = 0;
      try {
        new PerformanceObserver((list) => {
          for (const e of list.getEntries()) if (!e.hadRecentInput) cls += e.value;
        }).observe({ type: 'layout-shift', buffered: true });
      } catch {}
      setTimeout(() => {
        out.lcp = lcp;
        out.cls = Math.round(cls * 1000) / 1000;
        out.longTasks = performance.getEntriesByType('longtask').length;
        resolve(out);
      }, 1200);
    }));
    await page.waitForTimeout(300);
    results[name] = { ...metrics, bytes, jsCount, wallMs: Date.now() - t0 };
    await browser.close();
    console.log(`${name}: LCP=${metrics.lcp}ms FCP=${metrics.fcp}ms CLS=${metrics.cls} TTFB=${metrics.ttfb}ms js=${(bytes.js/1000).toFixed(0)}KB css=${(bytes.css/1000).toFixed(0)}KB img=${(bytes.img/1000).toFixed(0)}KB font=${(bytes.font/1000).toFixed(0)}KB`);
  }
  fs.writeFileSync(`.cache/perf-${label}.json`, JSON.stringify(results, null, 1));
  console.log(`written .cache/perf-${label}.json`);
})();
