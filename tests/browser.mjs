import assert from 'node:assert/strict';
import path from 'node:path';
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { launchBrowser, localSite, ready, root, watchErrors } from '../tools/browser-runtime.mjs';
import { campusConflicts } from '../js/core/campus-check.js';

const output = process.env.ATLAS_SCREENSHOTS;
if (output) await mkdir(output, { recursive: true });
const app = await localSite();
const browser = await launchBrowser();
const report = { browser: browser.version(), samples: [] };
const only = process.argv[2];
const gentle = 'env=off&detail=off';
const wait = (page, condition, data) => page.waitForFunction(condition, data, { timeout: 65000 });
const shown = (page, sel) => page.locator(sel).first().waitFor({ state: 'visible' });
const click = (page, sel) => page.locator(sel).click();
const spot = (page, id) => wait(page, (value) => window.__campusDebug.state.activeId === value, id);
const division = (page, id) => wait(page, (value) => document.querySelector('#app').dataset.part === value, id);
const screenshot = (page, name) => output && page.screenshot({ path: path.join(output, `${name}.jpg`), type: 'jpeg', quality: 85, timeout: 90000 });
const state = (page) => page.evaluate(() => {
  const { state, controls, camera, renderer, sceneApi } = window.__campusDebug;
  return {
    division: document.querySelector('#app').dataset.part, spot: state.activeId, weather: state.weatherId, hour: state.hour,
    position: camera.position.toArray(), target: controls.target.toArray(), campusHour: sceneApi.getTime(), ...renderer.info.memory
  };
});

async function layout(page) {
  await wait(page, () => {
    const panel = document.querySelector('.campus-mode:not([hidden])')?.getBoundingClientRect();
    const scene = document.querySelector('#scene').getBoundingClientRect();
    return panel && panel.width >= 275 && panel.height >= 120 && panel.right <= innerWidth + 1
      && panel.bottom <= innerHeight + 1 && scene.width >= 140 && scene.height >= 130;
  });
}

async function editor(page, deep = false) {
  if (!deep) await click(page, '#editorButton');
  await shown(page, '#buildingPicker');
  await layout(page);
  await page.locator('#buildingPicker').selectOption('junior:teaching');
  const x = page.locator('#buildingForm input[name="x"]');
  const original = await x.inputValue();
  await x.fill('-100');
  await x.press('Tab');
  await wait(page, () => document.querySelector('#editorWarnings').childElementCount > 0);
  await click(page, '#editorUndo');
  assert.equal(await x.inputValue(), original);
  await click(page, '#editorRedo');
  assert.equal(Number(await x.inputValue()), -100);
  const [download] = await Promise.all([page.waitForEvent('download'), click(page, '#editorExport')]);
  const buffer = await readFile(await download.path());
  assert.equal(JSON.parse(buffer).edits['junior:teaching'].x, -50);
  await click(page, '#editorReset');
  assert.equal(await x.inputValue(), original);
  const upload = page.locator('#editorImport');
  await upload.setInputFiles({ name: 'fucheng.json', mimeType: 'application/json', buffer });
  await wait(page, () => document.querySelector('[name="x"]').value === '-100.0000');
  await upload.setInputFiles({ name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{}') });
  await wait(page, () => document.querySelector('#editorStatus').textContent.includes('导入失败'));
  assert.equal(Number(await x.inputValue()), -100);
  await click(page, '#editorReset');
  if (!deep) await screenshot(page, 'campus-editor');
  await click(page, '#editorExit');
}

async function postcards(page, context, { touch = false, deep = false, screenshots = false } = {}) {
  const press = (sel) => touch ? page.locator(sel).tap() : click(page, sel);
  if (!deep) await press('#gameButton');
  await layout(page);
  await press('#postcardBegin');
  for (const id of ['junior-teaching', 'gate', 'fengqi']) {
    await press(`[data-postcard-task="${id}"]`);
    if (id === 'junior-teaching') {
      await press('[data-postcard-spot="junior-field"]');
      assert.match(await page.locator('#postcardFeedback').textContent(), /田径场/);
      if (screenshots && !touch) await screenshot(page, 'postcard-map');
    }
    await press(`[data-postcard-spot="${id}"]`);
    if (id === 'junior-teaching') {
      await press('#postcardPause');
      await shown(page, '#postcardResume');
      await press('#postcardResume');
      if (touch) {
        const session = await context.newCDPSession(page);
        const rect = await page.locator('#scene').boundingBox();
        const x = Math.round(rect.x + rect.width / 2);
        const y = Math.round(rect.y + rect.height / 2);
        const before = (await state(page)).position;
        await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
        await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + 36, y: y + 8 }] });
        await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await wait(page, (pos) => window.__campusDebug.camera.position.toArray().some((v, i) => Math.abs(v - pos[i]) > 0.05), before);
        await session.detach();
      }
      await press('#postcardResetFrame');
      await page.locator('#postcardLight').selectOption('10');
      if (screenshots) await screenshot(page, touch ? 'postcard-mobile' : 'postcard-compose');
    }
    await press('#postcardCapture');
    await shown(page, '#postcardAlbum img');
    if (id !== 'fengqi') await press('#postcardAnother');
  }
  assert.equal(await page.locator('#postcardAlbum img').count(), 3);
  assert.equal(await page.locator('#postcardResultTitle').textContent(), '府城取景簿已完成');
  const colours = await page.locator('#postcardAlbum img').first().evaluate(async (img) => {
    await img.decode();
    const canvas = document.createElement('canvas');
    canvas.width = 32;
    canvas.height = 24;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0, 32, 24);
    return new Set(ctx.getImageData(0, 0, 32, 24).data).size;
  });
  assert(colours > 25, 'captured JPEG contains the scene');
  if (screenshots && !touch) await screenshot(page, 'postcard-album');
  await press('#postcardExit');
}

async function sample(page, label) {
  const row = await page.evaluate(async () => {
    const { renderer, scene } = window.__campusDebug;
    const gl = renderer.getContext();
    const debug = gl.getExtension('WEBGL_debug_renderer_info');
    const frames = [];
    let last = await new Promise(requestAnimationFrame);
    for (let i = 0; i < 12; i += 1) {
      const next = await new Promise(requestAnimationFrame);
      frames.push(next - last);
      last = next;
    }
    frames.sort((a, b) => a - b);
    return {
      viewport: [innerWidth, innerHeight], p50Ms: Math.round(frames[5]), p95Ms: Math.round(frames[11]),
      calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, ...renderer.info.memory, sceneRoots: scene.children.length,
      gpu: debug ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : null
    };
  });
  report.samples.push({ label, ...row });
}

async function run(name, options, test) {
  if (only && only !== name) return;
  const context = await browser.newContext({ reducedMotion: 'reduce', acceptDownloads: true, ...options });
  const page = await context.newPage();
  page.setDefaultTimeout(65000);
  const errors = watchErrors(page);
  try {
    await test(page, context);
    assert.deepEqual(errors, []);
    console.log(`PASS ${name}`);
  } finally {
    if (errors.length) console.error(errors);
    await context.close();
  }
}

try {
  await run('desktop', { viewport: { width: 1160, height: 792 } }, async (page, context) => {
    const start = Date.now();
    await ready(page, `${app.url}/?${gentle}`);
    report.desktopBootMs = Date.now() - start;
    await click(page, '#coverEnter');
    await click(page, '[data-action=cover]');
    assert.match(await page.locator('#coverEnterLabel').textContent(), /返回图志/);
    await click(page, '#coverEnter');
    console.log('cover');
    await click(page, '[data-division=junior]');
    await division(page, 'junior');
    await screenshot(page, 'junior-overview');
    await click(page, '#tourButton');
    await spot(page, 'junior-gate');
    await screenshot(page, 'junior-gate');
    await click(page, '#tourButton');
    await click(page, '.stage-rail [data-action=map]');
    await click(page, '#planJuniorMap');
    await click(page, '#planLandmarks button:nth-child(2)');
    await spot(page, 'junior-teaching');
    await screenshot(page, 'junior-teaching');
    await click(page, '#closeInfo');
    await click(page, '#indexList [data-spot=junior-field]');
    await spot(page, 'junior-field');
    await screenshot(page, 'junior-field');
    const vegetation = await page.evaluate(() => window.__campusDebug.sceneApi.vegetation());
    report.vegetation = Object.fromEntries(Object.entries(vegetation).map(([key, trees]) => [key, trees.length]));
    report.vegetationWarnings = campusConflicts(undefined, vegetation);
    assert.deepEqual(report.vegetationWarnings.filter(({ code }) => code !== 'canopy'), []);
    await click(page, '[data-division=both]');
    await division(page, 'both');
    await screenshot(page, 'fucheng-overview');
    await sample(page, 'desktop both divisions');
    console.log('campus switches and tour');
    await click(page, '[data-division=senior]');
    await click(page, '#indexList [data-spot=classroom]');
    await spot(page, 'classroom');
    await wait(page, () => Boolean(window.__campusDebug.lookMode));
    const inside = await page.evaluate(() => window.__campusDebug.lookMode?.yaw);
    await click(page, '#gameButton');
    await shown(page, '#postcardBegin');
    await click(page, '#postcardExit');
    assert.equal(await page.evaluate(() => window.__campusDebug.lookMode?.yaw), inside);
    await page.keyboard.press('Escape');
    await click(page, '#nightButton');
    await wait(page, () => document.body.dataset.night === 'true');
    await page.locator('#weatherRange').fill('1');
    await wait(page, () => window.__campusDebug.weatherId === 'light-rain');
    await click(page, '#petButton');
    await shown(page, '#petPanel');
    await click(page, '#petClose');
    await click(page, '#studentButton');
    await shown(page, '#studentPickHint');
    await page.evaluate(() => window.__campusDebug.startStudentView(0));
    await shown(page, '#studentView');
    await click(page, '#changeStudentView');
    await click(page, '#exitStudentView');
    console.log('interior, climate, pet and student');
    await click(page, '#filmButton');
    await shown(page, '#filmExit');
    report.recordingSupported = await page.evaluate(() => typeof MediaRecorder === 'function' && typeof document.querySelector('#scene').captureStream === 'function');
    if (report.recordingSupported) {
      await click(page, '#filmRecord');
      await wait(page, () => window.__campusDebug.state.filmRecording);
      await page.waitForTimeout(1400);
      const [download] = await Promise.all([page.waitForEvent('download'), click(page, '#filmRecord')]);
      report.recordingBytes = (await stat(await download.path())).size;
      assert(report.recordingBytes > 100);
    }
    await click(page, '#filmExit');
    console.log('film');
    await click(page, '#indexList [data-spot=gate]');
    await spot(page, 'gate');
    const before = await state(page);
    await editor(page);
    console.log('editor');
    await postcards(page, context, { screenshots: true });
    const after = await state(page);
    for (const key of ['division','spot','weather','hour','campusHour']) assert.equal(after[key], before[key]);
    for (const key of ['position','target']) assert(after[key].every((v, i) => Math.abs(v - before[key][i]) < 1e-5), key);
    await sample(page, 'desktop senior after mode switches');
    const warm = await state(page);
    await click(page, '#editorButton');
    await shown(page, '#buildingPicker');
    await click(page, '#editorExit');
    await click(page, '#gameButton');
    await shown(page, '#postcardBegin');
    await click(page, '#postcardExit');
    const repeated = await state(page);
    report.modeResources = [[warm.geometries, warm.textures], [repeated.geometries, repeated.textures]];
    assert(repeated.geometries <= warm.geometries + 12 && repeated.textures <= warm.textures + 12);
  });

  await run('mobile', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }, async (page, context) => {
    const start = Date.now();
    await ready(page, `${app.url}/?part=junior&spot=junior-teaching&${gentle}`);
    report.mobileBootMs = Date.now() - start;
    await spot(page, 'junior-teaching');
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await screenshot(page, 'junior-mobile');
    await postcards(page, context, { touch: true, screenshots: true });
    await page.locator('#gameButton').tap();
    await page.locator('#postcardShowAlbum').tap();
    assert.equal(await page.locator('#postcardAlbum img').count(), 3);
    await page.setViewportSize({ width: 844, height: 390 });
    await layout(page);
    await screenshot(page, 'postcard-landscape');
    await page.locator('#postcardRestart').tap();
    await page.locator('#postcardClear').tap();
    assert.equal(await page.locator('#postcardProgress').textContent(), '0 / 3 张');
    await page.locator('#postcardExit').tap();
    await sample(page, 'touch emulation junior landscape');
  });

  await run('offline', { viewport: { width: 1024, height: 700 }, offline: true }, async (page, context) => {
    const requests = [];
    await context.route(/^https?:/, (route) => {
      requests.push(route.request().url());
      return route.abort();
    });
    const file = pathToFileURL(path.join(root, 'hainan-middle-school.html')).href;
    await ready(page, `${file}?game=1&${gentle}`);
    await postcards(page, context, { deep: true });
    await ready(page, `${file}?editor=1&${gentle}`);
    await editor(page, true);
    await click(page, '#indexList [data-spot=gate]');
    await wait(page, () => {
      const photo = document.querySelector('#infoPhotoImg');
      return photo.complete && photo.naturalWidth > 0;
    });
    report.offlineExternalRequests = requests.length;
    assert.deepEqual(requests, []);
  });
} finally {
  console.log(JSON.stringify(report, null, 2));
  if (process.env.ATLAS_BROWSER_REPORT) await writeFile(process.env.ATLAS_BROWSER_REPORT, JSON.stringify(report, null, 2) + '\n');
  await browser.close();
  app.close();
}
