import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BUILDINGS, BUILDINGS_BY_ID, FUCHENG, LANDMARKS_BY_ID, METRES_PER_UNIT } from '../js/campus-data.js';
import { campusConflicts } from '../js/core/campus-check.js';
import { area, containsPoint, createNavigation, distance, polygonsOverlap, simplePolygon, withinBoundary } from '../js/core/geometry.js';
import { exportEdits, importEdits, originalEdit, previewData } from '../js/features/editor-data.js';
import { MAP_SPOTS, POSTCARDS } from '../js/features/postcard-data.js';

const square = (x, z, length) => [[x, z], [x + length, z], [x + length, z + length], [x, z + length]];

test('geometry catches crossings and overlapping interiors, and allows shared boundaries', () => {
  assert.equal(area(square(0, 0, 10)), 100);
  assert(polygonsOverlap(square(0, 0, 2), square(1, 1, 2)));
  assert(polygonsOverlap(square(0, 0, 2), square(0, 0, 2)));
  assert(!polygonsOverlap(square(0, 0, 2), square(2, 0, 2)));
  assert(!simplePolygon([[0, 0], [4, 4], [0, 4], [4, 0]]));
  assert(!withinBoundary(square(9, 9, 2), square(0, 0, 10)));
  const nav = createNavigation({
    outline: square(0, 0, 10), buildings: [{ footprints: [square(4, 4, 2)] }],
    obstacles: [{ point: [2, 2], radius: 0.5 }]
  });
  assert(nav.clearPoint([1, 1]));
  assert(!nav.clearPoint([2, 2]));
  assert(!nav.clearPoint([4.01, 5.01]));
  assert(!nav.clearSegment([3, 4], [7, 4]));
  assert(nav.clearSegment([3, 3], [7, 3]));
  assert(!nav.clearPoint([0.05, 5]));
});

test('both divisions share valid scene units, stable references and spatial clearance', () => {
  assert.equal(METRES_PER_UNIT, 2);
  assert.equal(BUILDINGS.length, BUILDINGS_BY_ID.size);
  assert.equal(FUCHENG.landmarks.length, LANDMARKS_BY_ID.size);
  for (const [id, district] of Object.entries(FUCHENG.districts)) {
    assert(simplePolygon(district.outline), id);
    for (const b of district.buildings) {
      assert(b.id.startsWith(`${id}:`));
      assert([b.width, b.length, b.height, b.areaMetres].every((n) => Number.isFinite(n) && n > 0), b.id);
      assert(simplePolygon(b.polygon), b.id);
      assert(b.footprints.every(simplePolygon), b.id);
      if (b.landmarkId) assert.equal(LANDMARKS_BY_ID.get(b.landmarkId).district, id);
    }
    for (const spot of district.tour) assert.equal(LANDMARKS_BY_ID.get(spot).district, id);
    for (const road of district.roads) {
      assert(road.width > 0 && road.pts.length >= 2);
      assert(road.pts.every((p) => containsPoint(district.outline, ...p)
        || district.gates.some((gate) => distance(gate, p) < 0.15)), road.id);
    }
  }
  assert.equal(FUCHENG.link.walkable, false);
  assert.equal(FUCHENG.link.distanceMetres, distance(FUCHENG.link.from, FUCHENG.link.to) * METRES_PER_UNIT);
  assert.deepEqual(campusConflicts(), []);
});

test('draft validation is atomic and leaves the defaults untouched', () => {
  const building = BUILDINGS_BY_ID.get('senior:1165596682');
  const original = originalEdit(building);
  const edit = {
    ...original, x: -120, z: 150, width: original.width * 1.25, angle: original.angle + 0.5,
    name: '草稿楼', evidenceNote: '公开地图待核'
  };
  const raw = exportEdits({ [building.id]: edit });
  const imported = importEdits(raw);
  assert.deepEqual(imported, { [building.id]: edit });
  const preview = previewData(imported);
  assert.equal(preview.landmarks.find(({ id }) => id === building.landmarkId).name, edit.name);
  assert.equal(preview.districts.senior.buildings.find(({ id }) => id === building.id).note, edit.evidenceNote);
  assert(campusConflicts(preview).some(({ code, ids }) => code === 'outside' && ids.includes(building.id)));
  assert.deepEqual(original, originalEdit(building));
  assert.throws(() => importEdits(raw.replace(FUCHENG.sourceRevision, 'old')));
  assert.throws(() => importEdits(exportEdits({ [building.id]: { ...edit, evidenceUrl: 'mailto:test@example.org' } })));
  assert.throws(() => importEdits(exportEdits({ [building.id]: edit, 'junior:missing': edit })));
  assert.throws(() => importEdits(exportEdits({ [building.id]: { ...edit, height: -1 } })));
});

test('each postcard has a distinct mapped outdoor location and two points', () => {
  assert.equal(new Set(POSTCARDS.map(({ id }) => id)).size, 3);
  for (const card of POSTCARDS) {
    assert(MAP_SPOTS.some(({ id }) => id === card.id));
    assert(!LANDMARKS_BY_ID.get(card.id).indoor);
    assert.equal(card.subjects.length, 2);
    assert(card.subjects.every((point) => point.length === 3 && point.every(Number.isFinite)));
  }
});

test('Taoranting is indexed with a distinct number and map metadata', () => {
  const indices = [...LANDMARKS_BY_ID.values()].map(({ index }) => index);
  assert.equal(new Set(indices).size, indices.length, 'landmark index numbers must be unique');
  const spot = LANDMARKS_BY_ID.get('taoran');
  assert(spot, 'Taoranting landmark is present');
  assert.equal(spot.diagram, 'pavilion');
  assert(spot.map.every(Number.isFinite));
  assert(spot.camera.position.every(Number.isFinite));
  assert(spot.camera.target.every(Number.isFinite));
  assert.equal(spot.photo.src, 'assets/photos/taoranting.jpg');
});

test('the Lin Yuhao sculpture and Yancheng pond carry their identified names', () => {
  assert.equal(LANDMARKS_BY_ID.get('hand').name, '摇篮·爱');
  assert.equal(LANDMARKS_BY_ID.get('hand').diagram, 'sculpture');
  assert(LANDMARKS_BY_ID.get('hand').references.some(({ url }) => url.includes('hinews.cn/news/system/2021/10/18')));
  assert.equal(LANDMARKS_BY_ID.get('stream').name, '砚池');
  assert.equal(LANDMARKS_BY_ID.get('stream').diagram, 'water');
  assert(LANDMARKS_BY_ID.get('stream').references.some(({ url }) => url.includes('2024-03/12')));
});

test('jackfruit avenue has paired trunks clear of roads, buildings and monuments', async () => {
  const { SITE, ART_BUILDING, TAORAN_LOCATION } = await import('../js/site.js');
  const { SENIOR_ROADS, SENIOR_OBSTACLES } = await import('../js/campus-data.js');
  const { JACKFRUIT, jackfruitAvenue } = await import('../js/core/jackfruit-avenue.js');
  const detailZones=[[21,-8,4],[...ART_BUILDING.garden.center,7],[35.5,-20.2,6.5],[-2.6,-47.6,8],[7,-25.6,7.2],[...TAORAN_LOCATION,4.2]];
  const trees=jackfruitAvenue(SITE,SENIOR_ROADS,SENIOR_OBSTACLES,detailZones);
  assert(trees.length>=6 && trees.length%2===0);
  for(let i=0;i<trees.length;i+=2) {
    assert.equal(trees[i].station,trees[i+1].station);
    assert.equal(trees[i].side,-trees[i+1].side);
  }
  const reports=campusConflicts(FUCHENG,{senior:trees.map(t=>({point:t.point,crown:JACKFRUIT.crown,trunk:JACKFRUIT.trunk}))});
  assert.deepEqual(reports,[]);
  assert(LANDMARKS_BY_ID.has('jackfruit'));
  const links=['1165596684','1165596685'].map(id=>SITE.buildings.find(b=>b.id===id));
  assert(links.every(b=>b.floors===4));
  assert.equal(SITE.buildings.find(b=>b.id==='1165596686').floors,2);
});
