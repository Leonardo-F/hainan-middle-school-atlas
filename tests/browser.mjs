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
const snapshot = (page) => page.evaluate(() => {
  const { state, controls, camera } = window.__campusDebug;
  return {
    part: document.querySelector('#app').dataset.part,
    spot: state.activeId,
    title: document.querySelector('#sceneTitle').textContent,
    picker: document.querySelector('#buildingPicker')?.value ?? null,
    position: camera.position.toArray(),
    target: controls.target.toArray()
  };
});
const closeTo = (a, b, epsilon = 1e-4) => a.length === b.length && a.every((value, index) => Math.abs(value - b[index]) <= epsilon);
const sameCamera = (a, b) => closeTo(a.position, b.position) && closeTo(a.target, b.target);

async function layout(page) {
  await wait(page, () => {
    const header = document.querySelector('.site-header');
    const stage = document.querySelector('.stage');
    const panel = document.querySelector('.campus-mode:not([hidden])')?.getBoundingClientRect();
    const scene = document.querySelector('#scene').getBoundingClientRect();
    // The shell fades in after the loader; wait until the header and stage are
    // actually opaque before asserting the tool stays inside the normal atlas.
    return header && stage && Number(getComputedStyle(header).opacity) > 0.99
      && Number(getComputedStyle(stage).opacity) > 0.99
      && panel && panel.width >= 275 && panel.height >= 120 && panel.right <= innerWidth + 1
      && panel.bottom <= innerHeight + 1 && scene.width >= 140 && scene.height >= 130;
  });
  const shell = await page.evaluate(() => {
    const box = (selector) => {
      const el = document.querySelector(selector);
      if (!el) return null;
      const style = getComputedStyle(el);
      const rect = el.getBoundingClientRect();
      return {
        x: rect.x, y: rect.y, width: rect.width, height: rect.height, right: rect.right, bottom: rect.bottom,
        display: style.display, visibility: style.visibility, opacity: Number(style.opacity)
      };
    };
    const buttons = [...document.querySelectorAll('.stage-navigation .division-picker [data-division]')].map((button) => {
      const rect = button.getBoundingClientRect();
      return {
        part: button.dataset.division, pressed: button.getAttribute('aria-pressed'),
        x: rect.x, y: rect.y, width: rect.width, height: rect.height, right: rect.right, bottom: rect.bottom
      };
    });
    return {
      width: innerWidth, height: innerHeight,
      portrait: matchMedia('(max-width: 680px) and (orientation: portrait)').matches,
      wide: innerWidth > 900,
      header: box('.site-header'), narrative: box('.narrative'), index: box('#index'),
      stage: box('.stage'), scene: box('#scene'), panel: box('.campus-mode:not([hidden])'),
      title: box('.stage-title'), division: box('.stage-navigation .division-picker'), tools: box('.stage-tools'),
      buttons
    };
  });
  const visible = (box) => box && box.display !== 'none' && box.visibility !== 'hidden' && box.opacity > 0.5 && box.width > 0 && box.height > 0;
  assert(visible(shell.header), 'site header stays visible while a tool is open');
  assert(shell.header.y >= -1 && shell.header.bottom <= shell.height + 1, 'site header stays inside the viewport');
  assert(shell.stage.y >= shell.header.bottom - 1, 'the tool stage sits below the site header instead of covering it');
  assert(visible(shell.title) && visible(shell.division), 'stage title and division picker stay visible');
  assert.equal(shell.tools.display, 'none', 'the 取景簿/编辑校园 buttons are hidden while a tool is open');
  assert.equal(shell.buttons.length, 3, 'all three division buttons stay available');
  assert.equal(shell.buttons.filter((button) => button.pressed === 'true').length, 1, 'exactly one division is pressed');
  for (const button of shell.buttons) {
    assert(button.width >= 30 && button.height >= 24, `division button ${button.part} keeps a usable target`);
    assert(button.x >= 0 && button.right <= shell.width + 1 && button.bottom <= shell.height + 1,
      `division button ${button.part} stays on screen`);
    assert(button.y >= shell.header.bottom - 1, `division button ${button.part} starts below the header`);
    if (!shell.portrait) assert(button.right <= shell.panel.x + 1, `division button ${button.part} stays clear of the panel`);
  }
  assert(visible(shell.panel), 'the tool panel is visible');
  if (shell.portrait) {
    assert(shell.scene.y >= shell.header.bottom - 1, 'portrait scene starts below the site header');
    assert(shell.panel.y >= shell.header.bottom - 1, 'portrait panel starts below the site header');
    assert(shell.scene.bottom <= shell.panel.y + 1, 'portrait panel sits below the scene');
    assert(shell.panel.x >= 0 && shell.panel.right <= shell.width + 1 && shell.panel.bottom <= shell.height + 1,
      'portrait panel stays inside the viewport');
    assert(shell.scene.x >= shell.panel.x - 1 && shell.scene.right <= shell.panel.right + 1,
      'portrait scene shares the panel width');
  } else {
    assert(shell.scene.y >= shell.header.bottom - 1, 'scene starts below the site header');
    assert(shell.panel.x >= shell.scene.right - 1, 'tool panel docks to the right of the scene');
    assert(shell.panel.right <= shell.width + 1, 'docked panel stays inside the viewport');
    assert(shell.panel.x > shell.width * 0.15, 'tool panel does not replace the whole interface');
  }
  if (shell.wide) {
    assert(visible(shell.narrative), 'left narrative stays visible on desktop');
    assert(visible(shell.index), 'left index stays visible on desktop while a tool is open');
    assert(shell.narrative.right <= shell.scene.x + 1, 'left narrative sits beside the stage');
  } else {
    assert.equal(shell.narrative.display, 'none', 'phones keep the split view below the header without the narrative column');
  }
}

async function editor(page, deep = false) {
  const beforeOpen = deep ? null : await snapshot(page);
  if (!deep) await click(page, '#editorButton');
  await shown(page, '#buildingPicker');
  await layout(page);
  const opened = await snapshot(page);
  const optionFor = (part) => page.evaluate((prefix) => [...document.querySelectorAll('#buildingPicker option')]
    .find((option) => option.value.startsWith(prefix))?.value ?? null, `${part}:`);
  assert.equal(opened.picker, await optionFor(opened.part), 'editor defaults to the first building of the current division');
  if (beforeOpen) {
    assert.equal(opened.part, beforeOpen.part, 'opening the editor keeps the visible division');
    assert(sameCamera(opened, beforeOpen), 'opening the editor does not move the camera');
    assert.equal(opened.title, beforeOpen.title, 'opening the editor keeps the scene heading');
  }
  // The stage division picker stays usable while editing: it switches the
  // visible division and the editor picker without moving the camera.
  const other = opened.part === 'junior' ? 'senior' : 'junior';
  await click(page, `.stage-navigation .division-picker [data-division="${other}"]`);
  await division(page, other);
  await wait(page, (part) => document.querySelector('#buildingPicker').value.startsWith(`${part}:`), other);
  const switched = await snapshot(page);
  const switchView = await page.evaluate(() => ({
    pressed: [...document.querySelectorAll('.stage-navigation .division-picker [data-division]')]
      .filter((button) => button.getAttribute('aria-pressed') === 'true').map((button) => button.dataset.division),
    index: [...document.querySelectorAll('#indexList [data-spot]')].map((button) => button.dataset.spot)
  }));
  assert.equal(switched.picker, await optionFor(other), 'stage division switch selects the first building in that division');
  assert.deepEqual(switchView.pressed, [other], 'division buttons follow the stage picker while editing');
  assert(switchView.index.length > 0 && switchView.index.every((id) => id.startsWith('junior') === (other === 'junior')),
    'index follows the stage division while editing');
  assert(sameCamera(switched, opened), 'stage division switch leaves the camera in place');
  await click(page, `.stage-navigation .division-picker [data-division="${opened.part}"]`);
  await division(page, opened.part);
  await wait(page, (part) => document.querySelector('#buildingPicker').value.startsWith(`${part}:`), opened.part);
  const returned = await snapshot(page);
  assert.equal(returned.picker, opened.picker, 'returning to the prior division restores its first building');
  assert(sameCamera(returned, opened), 'returning to the prior division keeps the camera still');

  await page.locator('#buildingPicker').selectOption('junior:teaching');
  await division(page, 'junior');
  await wait(page, () => Boolean(document.querySelector('#indexList [data-spot="junior-teaching"]'))
    && !document.querySelector('#indexList [data-spot="gate"]'));
  const focused = await snapshot(page);
  assert(focused.position.some((value, index) => Math.abs(value - opened.position[index]) > 0.01),
    'choosing a building in the editor picker focuses the camera');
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
  await wait(page, () => !document.documentElement.classList.contains('has-campus-mode'));
  const closed = await snapshot(page);
  const closedIndex = await page.evaluate(() => [...document.querySelectorAll('#indexList [data-spot]')].map((button) => button.dataset.spot));
  assert.equal(closed.part, opened.part, 'closing the editor restores the pre-open division');
  assert.equal(closed.spot, opened.spot, 'closing the editor restores the selection');
  assert.equal(closed.title, opened.title, 'closing the editor restores the scene heading');
  assert(sameCamera(closed, opened), 'closing the editor restores the camera');
  if (opened.part !== 'both') {
    assert(closedIndex.length > 0 && closedIndex.every((id) => id.startsWith('junior') === (opened.part === 'junior')),
      'closing the editor restores the division index');
  }
}

async function postcards(page, context, { touch = false, deep = false, screenshots = false } = {}) {
  const press = (sel) => touch ? page.locator(sel).tap() : click(page, sel);
  const beforeOpen = deep ? null : await snapshot(page);
  if (!deep) await press('#gameButton');
  await layout(page);
  if (beforeOpen) {
    const opened = await snapshot(page);
    assert.equal(opened.part, beforeOpen.part, 'opening the photo game keeps the visible division');
    assert.equal(opened.title, beforeOpen.title, 'opening the photo game keeps the scene heading');
    assert(sameCamera(opened, beforeOpen), 'opening the photo game preserves the current camera');
    // The stage division picker stays usable while the game is open.
    const other = opened.part === 'junior' ? 'senior' : 'junior';
    await press(`.stage-navigation .division-picker [data-division="${other}"]`);
    await division(page, other);
    const switched = await snapshot(page);
    assert.equal(switched.part, other, 'the stage picker switches division while the game is open');
    assert(sameCamera(switched, opened), 'switching division during the game does not move the camera');
    assert.equal(await page.locator('#postcardPanel').isVisible(), true, 'the game panel stays open across a division switch');
    await press(`.stage-navigation .division-picker [data-division="${opened.part}"]`);
    await division(page, opened.part);
  }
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
  await wait(page, () => !document.documentElement.classList.contains('has-campus-mode'));
  if (beforeOpen) {
    const closed = await snapshot(page);
    assert.equal(closed.part, beforeOpen.part, 'closing the photo game restores the pre-open division');
    assert.equal(closed.spot, beforeOpen.spot, 'closing the photo game restores the selection');
    assert.equal(closed.title, beforeOpen.title, 'closing the photo game restores the scene heading');
    assert(sameCamera(closed, beforeOpen), 'closing the photo game restores the camera');
  }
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

    // Click-away: a click in the left index or the site header closes the tool
    // first and then lets the clicked control's normal action run.
    await click(page, '#gameButton');
    await shown(page, '#postcardBegin');
    await page.locator('#indexList [data-spot="gate"]').click();
    await wait(page, () => !document.documentElement.classList.contains('has-campus-mode')
      && window.__campusDebug.state.activeId === 'gate');
    assert.equal(await page.locator('#postcardPanel').isHidden(), true, 'index click-away closes the game');
    assert.equal(await page.locator('#infoCard').getAttribute('aria-hidden'), 'false', 'index click-away opens the plate card');
    await click(page, '#editorButton');
    await shown(page, '#buildingPicker');
    await page.locator('.site-header [data-action=about]').click();
    await shown(page, '#aboutDialog');
    assert.equal(await page.evaluate(() => document.documentElement.classList.contains('has-campus-mode')), false,
      'header click-away closes the editor');
    assert.equal(await page.locator('#editorPanel').isHidden(), true, 'header click-away hides the editor panel');
    await click(page, '#closeAbout');
    await wait(page, () => !document.querySelector('#aboutDialog').open);

    // From a clean atlas state the whole left index stays in view beside the
    // open tool (a plate card remains visible when it was open before).
    await click(page, '#closeInfo');
    await wait(page, () => window.__campusDebug.state.activeId === null);
    await click(page, '#editorButton');
    await shown(page, '#buildingPicker');
    await layout(page);
    const indexView = await page.evaluate(() => {
      const header = document.querySelector('.site-header').getBoundingClientRect();
      const index = document.querySelector('#index').getBoundingClientRect();
      return { top: index.top, bottom: index.bottom, viewport: innerHeight, headerBottom: header.bottom };
    });
    assert(indexView.top >= indexView.headerBottom - 1 && indexView.bottom <= indexView.viewport + 1,
      'the left index stays in view beside the open editor');
    if (output) await screenshot(page, 'campus-editor-clean');
    await click(page, '#editorExit');
    await wait(page, () => !document.documentElement.classList.contains('has-campus-mode'));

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
    await wait(page, () => !document.documentElement.classList.contains('has-campus-mode'));

    // Editor on the junior page: defaults to the first junior building, keeps
    // the camera and restores the division and camera on close.
    const beforeEditor = await snapshot(page);
    await page.locator('#editorButton').tap();
    await shown(page, '#buildingPicker');
    await layout(page);
    const openedEditor = await snapshot(page);
    assert.equal(openedEditor.part, 'junior', 'mobile editor keeps the current division');
    assert.equal(openedEditor.picker, await page.evaluate(() => [...document.querySelectorAll('#buildingPicker option')]
      .find((option) => option.value.startsWith('junior:'))?.value), 'mobile editor defaults to the first junior building');
    assert(sameCamera(openedEditor, beforeEditor), 'opening the mobile editor keeps the camera');
    await page.locator('#editorExit').tap();
    await wait(page, () => !document.documentElement.classList.contains('has-campus-mode'));
    const closedEditor = await snapshot(page);
    assert.equal(closedEditor.part, 'junior', 'closing the mobile editor restores the division');
    assert(sameCamera(closedEditor, beforeEditor), 'closing the mobile editor restores the camera');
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
