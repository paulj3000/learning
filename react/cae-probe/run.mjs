// Runs the CAE probe in headless Chromium (WebGL via SwiftShader when there is no GPU) and prints
// JSON. Usage: node cae-probe/run.mjs [outDir]. Developer tool; not part of any build.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

const here = dirname(fileURLToPath(import.meta.url));
const out = resolve(process.argv[2] ?? resolve(here, 'out'));
mkdirSync(out, { recursive: true });

const server = await createServer({
  root: here,
  configFile: false,
  logLevel: 'error',
  assetsInclude: ['**/*.gltf'],
  server: { port: 5199, strictPort: true, fs: { strict: false } },
  resolve: { alias: {} },
});
await server.listen();
const browser = await chromium.launch({
  args: [
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--ignore-gpu-blocklist',
    '--enable-precise-memory-info',
    '--js-flags=--expose-gc',
  ],
});
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.goto('http://localhost:5199/index.html');
  await page.waitForFunction(() => window.__cae, null, { timeout: 30000 });
  await page.evaluate(() => window.__cae.ready);
  const gl = await page.evaluate(() => {
    const c = document.createElement('canvas');
    const g = c.getContext('webgl2');
    const ext = g?.getExtension('WEBGL_debug_renderer_info');
    return g
      ? { webgl2: true, renderer: ext ? g.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'unknown' }
      : { webgl2: false };
  });
  const result = { gl };
  const two = await page.evaluate(() => window.__cae.twoCharacters());
  writeFileSync(resolve(out, 'two-characters.png'), Buffer.from(two.shot.split(',')[1], 'base64'));
  delete two.shot;
  result.twoCharacters = two;
  result.crowd = {};
  for (const n of [2, 8, 24])
    result.crowd[n] = await page.evaluate((c) => window.__cae.crowd(c), n);
  result.fallbacks = await page.evaluate(() => window.__cae.fallbacks());
  result.reducedMotion = await page.evaluate(() => window.__cae.reducedMotion());
  const preview = await page.evaluate(() => window.__cae.preview());
  writeFileSync(resolve(out, 'preview-hat.png'), Buffer.from(preview.shot.split(',')[1], 'base64'));
  delete preview.shot;
  result.preview = preview;
  result.leakCycle = await page.evaluate(() => window.__cae.leakCycle(200));
  // Slope: three more identical cycles. A leak grows each time; a one-off retained cache does not.
  result.leakSlope = [];
  for (let i = 0; i < 3; i += 1) {
    const r = await page.evaluate(() => window.__cae.leakCycle(200));
    result.leakSlope.push({
      geometries: r.after.geometries,
      textures: r.after.textures,
      heapMb: Number(r.after.heap.toFixed(2)),
    });
  }
  result.pageErrors = errors;
  writeFileSync(resolve(out, 'probe-results.json'), JSON.stringify(result, null, 2));
  process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
} finally {
  await browser.close();
  await server.close();
}
