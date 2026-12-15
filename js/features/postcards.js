import { POSTCARDS, MAP_SPOTS } from './postcard-data.js';
import { FUCHENG, DIVISION_NAMES, LANDMARKS_BY_ID } from '../campus-data.js';
import { mapTransform } from './campus-map.js';
import { boundsOf } from '../core/geometry.js';
import { Vector3 } from 'three';

const albumKey = 'fucheng-postcards-v1';
const svgNS = 'http://www.w3.org/2000/svg';

function readAlbum() {
  try {
    const source = JSON.parse(localStorage.getItem(albumKey)) ?? {};
    return Object.fromEntries(POSTCARDS.flatMap(({ id }) => {
      const photo = source[id];
      return typeof photo === 'string' && photo.startsWith('data:image/jpeg;base64,') && photo.length < 400000 ? [[id, photo]] : [];
    }));
  } catch {
    return {};
  }
}

export function createPostcards(panel, view) {
  const get = (id) => panel.querySelector(`#${id}`);
  const map = get('postcardMap');
  const choiceList = get('postcardChoices');
  const checklist = get('postcardTasks');
  const frame = document.getElementById('postcardFrame');
  const marks = [...frame.querySelectorAll('i')];
  const canvas = document.getElementById('scene');
  let album = readAlbum();
  let phase = 'intro';
  let task = null;
  let framed = false;
  let lastFrameStatus = '';

  function persist() {
    try {
      localStorage.setItem(albumKey, JSON.stringify(album));
      return true;
    } catch {
      return false;
    }
  }

  function setPhase(next) {
    phase = next;
    for (const section of panel.querySelectorAll('[data-postcard-phase]')) section.hidden = section.dataset.postcardPhase !== next;
    get('postcardPause').hidden = !['map', 'compose'].includes(phase);
    frame.hidden = phase !== 'compose';
    view.orbit(phase === 'compose');
    get('postcardProgress').textContent = `${Object.keys(album).length} / ${POSTCARDS.length} 张`;
    panel.querySelector(`[data-postcard-phase="${next}"] h3`)?.focus({ preventScroll: true });
  }

  function drawMap() {
    const points = Object.values(FUCHENG.districts).flatMap(({ outline }) => outline);
    const project = mapTransform(400, 246, boundsOf(points));
    const draw = (name, attributes) => {
      const node = document.createElementNS(svgNS, name);
      for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
      map.append(node);
      return node;
    };
    const coords = (poly) => poly.map(([x, z]) => `${project.px(x)},${project.py(z)}`).join(' ');
    map.replaceChildren();
    choiceList.replaceChildren();
    for (const [name, district] of Object.entries(FUCHENG.districts)) {
      draw('polygon', { points: coords(district.outline), class: 'postcard-map-ground' });
      for (const building of district.buildings) for (const polygon of building.footprints) draw('polygon', { points: coords(polygon), class: 'postcard-map-building' });
      for (const road of district.roads) draw('polyline', { points: coords(road.pts), class: 'postcard-map-road' });
      const bounds = district.bounds;
      const label = draw('text', { x: project.px((bounds.xMin + bounds.xMax) / 2), y: project.py(bounds.zMax) + 15, 'text-anchor': 'middle' });
      label.textContent = DIVISION_NAMES[name];
    }
    draw('polyline', { points: coords([FUCHENG.link.from, FUCHENG.link.to]), class: 'postcard-map-history' });
    MAP_SPOTS.forEach((spot, index) => {
      const [x, z] = spot.map;
      draw('circle', { cx: project.px(x), cy: project.py(z), r: 7, class: 'postcard-map-pin' });
      const label = draw('text', { x: project.px(x), y: project.py(z) + 3.2, class: 'postcard-map-index' });
      label.textContent = index + 1;
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.postcardSpot = spot.id;
      button.textContent = `${index + 1}. ${spot.name}`;
      button.addEventListener('click', () => pickSpot(spot));
      choiceList.append(button);
    });
  }

  function showTasks() {
    checklist.replaceChildren();
    for (const item of POSTCARDS) {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.postcardTask = item.id;
      button.textContent = album[item.id] ? `${item.title} · 已完成` : item.title;
      button.addEventListener('click', () => {
        task = item;
        get('postcardHint').textContent = item.hint;
        get('postcardFeedback').textContent = '';
        setPhase('map');
      });
      checklist.append(button);
    }
    setPhase('tasks');
  }

  function pickSpot(spot) {
    view.division(spot.district);
    view.landmark(spot);
    if (spot.id !== task.id) {
      get('postcardFeedback').textContent = `正在看${spot.name}。参照地图和线索，再选一处。`;
      return;
    }
    get('postcardSubject').textContent = spot.name;
    get('postcardComposition').textContent = task.composition;
    get('postcardClue').textContent = spot.summary;
    framed = false;
    lastFrameStatus = '';
    setPhase('compose');
    frameView();
  }

  function frameView() {
    const spot = LANDMARKS_BY_ID.get(task.id);
    const camera = view.camera();
    const pos = new Vector3(...spot.camera.position);
    const target = new Vector3(...spot.camera.target);
    const center = new Vector3(...task.subjects[0]).lerp(new Vector3(...task.subjects[1]), 0.5);
    const direction = pos.sub(target).normalize();
    const distance = Math.max(task.width / (2 * Math.tan(Math.PI / 9) * Math.min(camera.aspect, 1.6)), task.width * 0.85);
    view.point(center.clone().addScaledVector(direction, distance).toArray(), center.toArray(), 40);
  }

  function tick() {
    if (phase !== 'compose') return;
    const camera = view.camera();
    camera.updateMatrixWorld();
    const points = task.subjects.map((p, i) => {
      const projected = new Vector3(...p).project(camera);
      marks[i].style.left = `${(projected.x + 1) * 50}%`;
      marks[i].style.top = `${(1 - projected.y) * 50}%`;
      marks[i].hidden = Math.abs(projected.x) > 0.99 || Math.abs(projected.y) > 0.99 || Math.abs(projected.z) > 1;
      return projected;
    });
    const spread = Math.hypot((points[0].x - points[1].x) * Math.min(camera.aspect, 1), points[0].y - points[1].y);
    framed = points.every(({ x, y, z }) => Math.abs(x) < 0.76 && Math.abs(y) < 0.72 && Math.abs(z) < 1) && spread > 0.065;
    const message = framed ? '两个标记均在框内，可以拍摄。' : '调整镜头，把两个标记放进框内。';
    if (message !== lastFrameStatus) {
      get('postcardFrameStatus').textContent = message;
      get('postcardCapture').disabled = !framed;
      frame.classList.toggle('is-aligned', framed);
      lastFrameStatus = message;
    }
  }

  function results() {
    const photos = get('postcardAlbum');
    photos.replaceChildren();
    for (const { id, title } of POSTCARDS) {
      if (!album[id]) continue;
      const link = document.createElement('a');
      link.href = album[id];
      link.download = `府城取景簿-${title}.jpg`;
      const img = document.createElement('img');
      img.src = album[id];
      img.alt = LANDMARKS_BY_ID.get(id).name;
      link.append(img, title);
      photos.append(link);
    }
    get('postcardResultTitle').textContent = Object.keys(album).length === POSTCARDS.length ? '府城取景簿已完成' : '我的取景簿';
    setPhase('album');
  }

  get('postcardCapture').addEventListener('click', () => {
    tick();
    if (!framed) return;
    view.render();
    const photo = document.createElement('canvas');
    const scale = Math.min(1, 680 / Math.max(canvas.width, canvas.height));
    photo.width = Math.max(1, Math.round(canvas.width * scale));
    photo.height = Math.max(1, Math.round(canvas.height * scale));
    photo.getContext('2d').drawImage(canvas, 0, 0, photo.width, photo.height);
    album[task.id] = photo.toDataURL('image/jpeg', 0.82);
    const saved = persist();
    results();
    get('postcardSaveStatus').textContent = saved ? '已保存到此浏览器。点照片可下载。' : '照片保留在当前页面。点照片可下载。';
  });
  get('postcardBegin').addEventListener('click', showTasks);
  get('postcardShowAlbum').addEventListener('click', results);
  get('postcardAnother').addEventListener('click', showTasks);
  get('postcardBackTasks').addEventListener('click', showTasks);
  get('postcardBackMap').addEventListener('click', () => setPhase('map'));
  get('postcardResetFrame').addEventListener('click', frameView);
  get('postcardLight').addEventListener('change', (event) => view.hour(Number(event.target.value)));
  let previous = 'map';
  function togglePause() {
    if (phase === 'paused') setPhase(previous);
    else if (phase === 'compose' || phase === 'map') {
      previous = phase;
      setPhase('paused');
    } else view.close();
  }
  get('postcardPause').addEventListener('click', togglePause);
  get('postcardResume').addEventListener('click', togglePause);
  get('postcardExit').addEventListener('click', () => view.close());
  get('postcardRestart').addEventListener('click', () => {
    get('postcardResetConfirm').hidden = false;
    get('postcardKeep').focus();
  });
  get('postcardKeep').addEventListener('click', () => { get('postcardResetConfirm').hidden = true; get('postcardRestart').focus(); });
  get('postcardClear').addEventListener('click', () => {
    album = {};
    persist();
    get('postcardResetConfirm').hidden = true;
    showTasks();
  });

  return {
    open() {
      drawMap();
      get('postcardResetConfirm').hidden = true;
      get('postcardLight').value = '';
      // Keep the visitor's current camera and division: the game map covers
      // both divisions, and choosing a spot still navigates to it.
      setPhase('intro');
    },
    close() { frame.hidden = true; task = null; phase = 'intro'; },
    tick,
    escape: togglePause
  };
}
