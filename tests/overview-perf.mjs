import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { launchBrowser, localSite, ready, watchErrors } from '../tools/browser-runtime.mjs';

const browser = await launchBrowser();
const site = await localSite(process.env.ATLAS_PROFILE_ROOT);
const shots = process.env.ATLAS_OVERVIEW_SHOTS;
try {
  for (const [label, options] of [
    ['desktop', { viewport: { width: 1160, height: 792 } }],
    ['touch', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }]
  ]) {
    const page = await browser.newPage({ reducedMotion: 'reduce', ...options });
    const errors = watchErrors(page);
    await ready(page, `${site.url}/?nointro=1&part=both&env=off&detail=off&still=1`, true);
    const { vegetation, interior, ...perf } = await page.evaluate(() => {
      const { renderer, scene, camera, sceneApi } = window.__campusDebug;
      const { calls, triangles } = renderer.info.render;
      const gl = renderer.getContext();
      const info = gl.getExtension('WEBGL_debug_renderer_info');
      const samples = [];
      gl.finish();
      for (let i = 0; i < 12; i += 1) {
        const start = performance.now();
        renderer.render(scene, camera);
        gl.finish();
        if (i >= 3) samples.push(performance.now() - start);
      }
      samples.sort((a, b) => a - b);
      const interiorMeshes = (() => {
        const group = scene.getObjectByName('interiors');
        let total = 0;
        let visible = 0;
        group?.traverse((object) => {
          if (!object.isMesh) return;
          total += 1;
          if (object.visible) visible += 1;
        });
        return { total, visible };
      })();
      return {
        calls,
        triangles,
        renderMedianMs: Number(samples[4].toFixed(2)),
        gpu: info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : null,
        viewport: [innerWidth, innerHeight],
        vegetation: sceneApi.vegetation(),
        interior: interiorMeshes
      };
    });
    assert.equal(await page.locator('#app').getAttribute('data-part'), 'both');
    assert.deepEqual(errors, []);
    assert.ok(interior.total > 0, `${label}: no interior meshes found`);
    assert.equal(interior.visible, 0, `${label}: exterior view still draws interior rooms`);
    const placementHash = createHash('sha256').update(JSON.stringify(vegetation)).digest('hex');
    console.log(JSON.stringify({ label, browser: browser.version(), ...perf, placementHash }));
    if (shots) {
      await page.locator('#scene').screenshot({ timeout: 90000, path: `${shots}-${label}.png` });
    }
    if (!process.env.ATLAS_MEASURE_ONLY) {
      assert.ok(perf.calls < 2050, `${label}: ${perf.calls} draw calls`);
    }
    await page.close();
  }
} finally {
  await browser.close();
  site.close();
}
