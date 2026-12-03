import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { launchBrowser, localSite, ready, watchErrors } from '../tools/browser-runtime.mjs';

const browser = await launchBrowser();
const site = await localSite(process.env.ATLAS_PROFILE_ROOT);
const shots = process.env.ATLAS_MOBILE_SHOTS;
if (shots) await mkdir(shots, { recursive: true });
const report = [];
try {
  for (const [width, height] of [[320, 640], [390, 780], [430, 900]]) {
    const page = await browser.newPage({ viewport: { width, height }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
    const errors = watchErrors(page);
    await ready(page, `${site.url}/?nointro=1&env=off&detail=off&still=1`, true);
    const measure = () => page.evaluate(() => {
      const canvas = document.querySelector('#scene');
      const r = canvas.getBoundingClientRect();
      const blocked = [];
      for (const xf of [.15, .5, .85]) for (const yf of [.25, .5, .75]) {
        const el = document.elementFromPoint(r.left + xf * r.width, r.top + yf * r.height);
        if (el !== canvas && !el?.closest('#markers')) blocked.push(el?.className?.baseVal ?? el?.className ?? null);
      }
      const selectors = ['.stage-navigation', '.stage-rail', '.light-panel', '.command-dock', '#petPanel'];
      return { width: r.width, height: r.height, blocked, covering: selectors.filter((selector) => {
        const box = document.querySelector(selector).getBoundingClientRect();
        return box.width > 0 && box.height > 0 && box.top < r.bottom - 1 && box.bottom > r.top + 1;
      }), horizontalOverflow: document.documentElement.scrollWidth > innerWidth };
    });
    const closed = await measure();
    if (shots) await page.screenshot({ path: join(shots, `${width}-closed.png`), fullPage: false });
    await page.locator('#petButton').evaluate((button) => button.click());
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    const open = await measure();
    if (shots) await page.locator('.stage').screenshot({ path: join(shots, `${width}-pet.png`), timeout: 90000 });
    console.log(JSON.stringify({ width, height, closed, open }));
    if (!process.env.ATLAS_MEASURE_ONLY) {
      for (const [mode, result] of Object.entries({ closed, open })) {
        assert.deepEqual(result.covering, [], `${width} ${mode}: tools overlap the 3D map`);
        assert.deepEqual(result.blocked, [], `${width} ${mode}: map points cannot receive touch`);
        assert.ok(result.height >= 300);
        assert.equal(result.horizontalOverflow, false);
      }
      assert.equal(open.height, closed.height, 'pet controls do not resize the map');
      await page.locator('#petClose').tap();
      await page.locator('.stage-rail [data-action=map]').tap();
      await page.locator('#planDialog').waitFor({ state: 'visible' });
      await page.locator('#planJuniorMap').tap();
      await page.locator('#planLandmarks button:nth-child(2)').tap();
      await page.waitForFunction(() => window.__campusDebug.state.activeId === 'junior-teaching');
      await page.locator('#planDialog').waitFor({ state: 'hidden' });
      await page.locator('[data-division=both]').tap();
      await page.waitForFunction(() => document.querySelector('#app').dataset.part === 'both');
      assert.deepEqual(errors, []);
    }
    report.push(width);
    await page.close();
  }
} finally {
  await browser.close();
  site.close();
}
console.log('Portrait cases:', report.join(', '));
