import { containsPoint, pointDistance, polylineDistance } from '../core/geometry.js';
import { Group, MeshStandardMaterial, DoubleSide, Mesh, BoxGeometry, LineDashedMaterial, Line, BufferGeometry, Vector3 } from 'three';
import { mulberry32, markSpot, placeBox, plane, createCanopyTree, createHipRoof, addPath, createPalm } from '../scene-kit.js';
import { JUNIOR_SITE, JUNIOR_TRACK, JUNIOR_GATE } from '../fucheng-districts.js';
import { juniorTeachingLayout, JUNIOR_ROADS, FUCHENG } from '../campus-data.js';

const TAU = Math.PI * 2;
const FLOOR = 1.8;
const pointInPoly = (x, z, poly) => containsPoint(poly, x, z);

export function buildJuniorDivision({ M, plinthSide, pickables, flatPolygon, extrudePolygon, footprintOutline, makeCanvasTexture, instances, vegetation }) {
  const junior = new Group();
  junior.name = '府城校区初中部';
  const juniorRandom = mulberry32(20261123);
  const jrand = (a, b) => a + (b - a) * juniorRandom();

  /* ------------------------ 场地与田径场 ------------------------ */
  const districtGround = new MeshStandardMaterial({ color: 0xa7b18d, roughness: 1 });
  const pitchGround = new MeshStandardMaterial({ color: 0x5e8a58, roughness: 0.98 });
  const trackGround = new MeshStandardMaterial({ color: 0xa9583f, roughness: 0.95, side: DoubleSide });
  const activityGround = new MeshStandardMaterial({ color: 0x537d6f, roughness: 0.95 });

  const base = extrudePolygon(JUNIOR_SITE.outline, 0.77, districtGround, plinthSide);
  base.position.y = -0.735;
  base.receiveShadow = false;
  junior.add(markSpot(base, 'junior', pickables));
  junior.add(footprintOutline(JUNIOR_SITE.outline, 0.042, M.courtLine));

  // 影像可见红色外圈与独立的青绿色活动带，分道线数量待实拍核对。
  const sports = new Group();
  sports.add(flatPolygon(JUNIOR_TRACK.outline, trackGround, 0.052));
  sports.add(flatPolygon(JUNIOR_SITE.field, pitchGround, 0.064));
  sports.add(footprintOutline(JUNIOR_SITE.field, 0.072, M.courtLine));
  sports.add(flatPolygon(JUNIOR_SITE.activityStrip, activityGround, 0.055));
  sports.add(footprintOutline(JUNIOR_SITE.activityStrip, 0.066, M.courtLine));
  junior.add(markSpot(sports, 'junior-field', pickables));

  /* ------------------------ 教学区与附属楼 ------------------------ */
  // 立面贴图按「宽度 × 层数」缓存，同尺寸的翼楼共用一张，控制纹理数量。
  const facadeCache = new Map();
  const facadeFor = (width, height, storeys, seed) => {
    const key = `${Math.round(width * 2)}|${Math.round(height * 2)}|${storeys}|${seed}`;
    if (!facadeCache.has(key)) {
      facadeCache.set(key, M.facade({
        width, height, floors: storeys,
        bays: Math.min(26, Math.max(4, Math.round(width / 2.7))),
        style: 'modern',
        base: '#eee5d3', stone: '#cdbfa5', accent: '#8f5b45', glass: '#2c423a',
        seed
      }));
    }
    return facadeCache.get(key);
  };
  const pitchedRoofMats = {
    ...M, roof: M.genericRoofs[1], roofEdge: M.stoneDark, roofRidge: M.stoneDark
  };
  const juniorRoofDeck = new MeshStandardMaterial({ color: 0xd8d4c9, roughness: 0.92 });
  const tileColumn = new MeshStandardMaterial({ color: 0xd7c6a6, roughness: 0.87 });
  const towerWindow = new MeshStandardMaterial({ color: 0x3f4940, roughness: 0.6 });

  for (const building of JUNIOR_SITE.buildings) {
    const { length, depth, angle, center: pivot } = building.obb;
    const storeys = building.storeys;
    const height = storeys * FLOOR;
    const group = new Group();
    group.position.set(pivot[0], 0.06, pivot[1]);
    group.rotation.y = -angle;
    const seed = (building.osm % 89) + 11;

    const slab = (w, d, x, z, openGround = false) => {
      const base = 0.16 + (openGround ? FLOOR : 0);
      const blockHeight = height + 0.16 - base;
      const floors = storeys - Number(openGround);
      const front = facadeFor(w, blockHeight, floors, seed);
      const side = facadeFor(d, blockHeight, floors, seed + 7);
      const mesh = new Mesh(new BoxGeometry(w, blockHeight, d), [
        side, side, M.plasterPale, M.plasterPale, front, front
      ]);
      mesh.position.set(x, base + blockHeight / 2, z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
      placeBox(group, w + 0.18, 0.1, d + 0.18, M.stoneLight, x, 0.16 + height - 0.05, z);
      return mesh;
    };
    const flatRoof = (w, d, x, z) => {
      placeBox(group, w - 0.16, 0.08, d - 0.16, juniorRoofDeck, x, 0.16 + height + 0.02, z);
      const t = 0.13;
      const y = 0.16 + height + 0.04;
      placeBox(group, w, 0.36, t, M.plasterPale, x, y, z - d / 2 + t / 2);
      placeBox(group, w, 0.36, t, M.plasterPale, x, y, z + d / 2 - t / 2);
      placeBox(group, t, 0.36, d - 2 * t, M.plasterPale, x - w / 2 + t / 2, y, z);
      placeBox(group, t, 0.36, d - 2 * t, M.plasterPale, x + w / 2 - t / 2, y, z);
    };

    if (building.id === 'teaching') {
      // 首层架空柱廊与浅色面砖参考 2026 年迎新照片。
      const colonnade = (w, d, x, z) => {
        slab(w, d, x, z, true);
        flatRoof(w, d, x, z);
        placeBox(group, w, 0.16, d, M.plasterPale, x, FLOOR, z);
        const bays = Math.max(2, Math.round(w / 3.1));
        for (let i = 0; i <= bays; i += 1) {
          const colX = x + (w - 0.8) * (i / bays - 0.5);
          for (const edge of [-1, 1]) {
            placeBox(group, 0.43, FLOOR, 0.43, tileColumn, colX, 0.16, z + edge * (d / 2 - 0.4));
          }
        }
      };
      const { wingDepth: t, wingZ, spineX, connectorWidth, yardDepth } = juniorTeachingLayout(length, depth);
      colonnade(length, t, 0, -wingZ);
      colonnade(length, t, 0, wingZ);
      for (const x of [-spineX, spineX]) {
        colonnade(connectorWidth, yardDepth, x, 0);
        // 临街立面的双梯间与挑出屋顶的方框，见中考报道封面。
        placeBox(group, 2.6, height + 0.5, 2.4, tileColumn, x, 0.16, depth / 2 - 0.26);
        for (let floor = 1; floor < storeys; floor += 1) {
          for (const panelX of [-0.54, 0.54]) {
            placeBox(group, 0.43, FLOOR * 0.68, 0.07, towerWindow,
              x + panelX, floor * FLOOR + 0.32, depth / 2 + 0.96);
          }
        }
        for (const post of [-1.12, 1.12]) {
          placeBox(group, 0.3, 1.35, 0.4, tileColumn, x + post, height + 0.56, depth / 2 + 0.68);
        }
        placeBox(group, 2.6, 0.24, 1.8, M.plasterPale, x, height + 1.89, depth / 2 + 0.03);
      }
      const yardWidth = spineX * 2 - connectorWidth;
      const yard = plane(yardWidth, yardDepth, M.plaza);
      yard.rotation.x = -Math.PI / 2;
      yard.position.set(0, 0.13, 0);
      yard.receiveShadow = true;
      group.add(yard);
      const garden = plane(yardWidth * 0.64, yardDepth * 0.72, M.lawnDark);
      garden.rotation.x = -Math.PI / 2;
      garden.position.y = 0.145;
      group.add(garden);
      for (const [fx, fz] of [[-0.19, -0.21], [0.2, 0.2], [0.16, -0.2]]) {
        const tree = createCanopyTree(M, {
          height: jrand(3.4, 5.0), spread: jrand(1.6, 2.3), phase: jrand(0, TAU)
        });
        tree.position.set(fx * yardWidth, 0.15, fz * yardDepth);
        group.add(tree);
      }
    } else {
      slab(length, depth, 0, 0);
      if (building.roof === 'pitched') {
        const roof = createHipRoof({
          w: length + 1.1, d: depth + 1.1, h: 0.9, upturn: 0.12,
          materials: pitchedRoofMats, detail: false
        });
        roof.position.set(0, 0.16 + height, 0);
        group.add(roof);
      } else {
        flatRoof(length, depth, 0, 0);
        placeBox(group, 1.7, 0.6, 1.2, M.plasterPale, length * 0.2, 0.16 + height + 0.02, 0);
      }
    }
    junior.add(markSpot(group, building.id === 'teaching' ? 'junior-teaching' : 'junior', pickables));
    instances.register(`junior:${building.id}`, [group]);
  }

  /* ------------------------ 围墙与校门 ------------------------ */
  const outline = JUNIOR_SITE.outline;
  const cx = outline.reduce((sum, [x]) => sum + x, 0) / outline.length;
  const cz = outline.reduce((sum, [, z]) => sum + z, 0) / outline.length;
  for (const road of Object.values(JUNIOR_ROADS)) {
    addPath(junior, road.pts, road.width, M.path, 0.071, 4);
  }
  const addWall = (a, b) => {
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const length = Math.hypot(dx, dz);
    if (length < 0.4) return;
    const mesh = placeBox(junior, length, 0.86, 0.2, M.plasterPale,
      (a[0] + b[0]) / 2, 0.12, (a[1] + b[1]) / 2, -Math.atan2(dz, dx));
    mesh.castShadow = true;
  };
  // 在靠近 v 的位置留出缺口（供高初中通道穿墙）。
  const addWallCut = (a, b, v, radius) => {
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const length = Math.hypot(dx, dz);
    if (length < 0.4) return;
    const ux = dx / length;
    const uz = dz / length;
    const tv = (v[0] - a[0]) * ux + (v[1] - a[1]) * uz;
    if (tv - radius > 0.4) addWall(a, [a[0] + ux * (tv - radius), a[1] + uz * (tv - radius)]);
    if (tv + radius < length - 0.4) addWall([a[0] + ux * (tv + radius), a[1] + uz * (tv + radius)], b);
  };
  for (let i = 0; i < outline.length; i += 1) {
    const a = outline[i];
    const b = outline[(i + 1) % outline.length];
    if (a === JUNIOR_GATE.point || b === JUNIOR_GATE.point) {
      addWallCut(a, b, JUNIOR_GATE.point, JUNIOR_GATE.width / 2);

    } else {
      addWall(a, b);
    }
  }

  const gateGroup = new Group();
  gateGroup.position.set(JUNIOR_GATE.point[0], 0.06, JUNIOR_GATE.point[1]);
  gateGroup.rotation.y = -JUNIOR_GATE.angle;
  const gateWidth = JUNIOR_GATE.width;
  // 面向校园，左侧为浅色题字墙，右侧为伸缩门与低矮门卫房。
  const signX = -gateWidth * 0.28;
  const signWidth = gateWidth * 0.44;
  const signHeight = 1.6;
  placeBox(gateGroup, signWidth, signHeight, 0.43, M.stoneLight, signX, 0.04, 0);
  placeBox(gateGroup, signWidth + 0.1, 0.12, 0.55, M.plasterPale, signX, signHeight + 0.04, 0);
  for (const x of [signX - signWidth / 2 + 0.2, signX + signWidth / 2 - 0.2]) {
    placeBox(gateGroup, 0.39, signHeight + 0.16, 0.54, M.stoneLight, x, 0.04, 0.04);
  }
  const plaqueTex = makeCanvasTexture(640, 200, (g, w, h) => {
    g.fillStyle = '#ded3be';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#c5b7a2';
    for (let x = w / 4; x < w; x += w / 4) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, h);
      g.stroke();
    }
    g.fillStyle = '#8f392f';
    g.font = '700 95px "Songti SC", "STSong", serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    [...'學中南海'].forEach((character, i) => g.fillText(character, (i + 0.5) * w / 4, h / 2 + 3));
  });
  const plaque = plane(signWidth - 0.76, signHeight - 0.27, M.signMaterial(plaqueTex));
  plaque.position.set(signX, 0.87, 0.224);
  gateGroup.add(plaque);
  const guardX = gateWidth / 2 - 1.35;
  placeBox(gateGroup, 2.7, 1.3, 1.9, M.stoneLight, guardX, 0.06, -1.16);
  placeBox(gateGroup, 2.86, 0.18, 2.06, M.plasterPale, guardX, 1.36, -1.16);
  placeBox(gateGroup, 1.13, 0.52, 0.07, towerWindow, guardX - 0.46, 0.62, -0.18);
  const gateMetal = new MeshStandardMaterial({ color: 0xaeb4b0, roughness: 0.5, metalness: 0.65 });
  const brace = new BoxGeometry(0.047, Math.hypot(0.65, 0.6), 0.05);
  for (let i = 0; i < 3; i += 1) {
    const x = 3.35 + i * 0.35;
    for (const direction of [-1, 1]) {
      const bar = new Mesh(brace, gateMetal);
      bar.rotation.z = direction * Math.atan2(0.65, 0.6);
      bar.position.set(x, 0.44, -0.3 + direction * 0.034);
      gateGroup.add(bar);
    }
  }
  placeBox(gateGroup, 1.4, 0.07, 0.12, gateMetal, 3.75, 0.13, -0.3);
  junior.add(markSpot(gateGroup, 'junior-gate', pickables));

  // Historical map annotation; it has no ground surface or entrance.
  const linkGroup = new Group();
  linkGroup.name = '历史考点图连接示意';
  const { from, to } = FUCHENG.link;
  const lines = new LineDashedMaterial({ color: 0x9c5738, dashSize: 2.4, gapSize: 1.65 });
  const annotation = new Line(new BufferGeometry().setFromPoints([
    new Vector3(from[0], 1.45, from[1]), new Vector3(to[0], 1.45, to[1])
  ]), lines);
  annotation.computeLineDistances();
  linkGroup.add(annotation);
  junior.add(linkGroup);
  junior.userData.link = linkGroup;

  const plaza = JUNIOR_SITE.entrancePlaza;
  junior.add(flatPolygon(plaza, M.plaza, 0.077));
  const treeClear = (p, crown) => {
    const district = FUCHENG.districts.junior;
    return district.buildings.every((b) => b.footprints.every((poly) => pointDistance(p, poly) > crown))
      && district.roads.every((road) => polylineDistance(p, road.pts) > road.width / 2 + 0.35);
  };
  for (const [x, z] of plaza.slice(2)) {
    if (!treeClear([x, z], 2.8)) continue;
    const tree = createPalm(M, { height: 5.4, lean: 0.24, phase: jrand(0, TAU) });
    tree.position.set(x, 0.085, z);
    junior.add(tree);
    vegetation.junior.push({ point: [x, z], crown: 2.8, trunk: 0.3 });
  }

  for (let i = 0; i < outline.length; i += 1) {
    const a = outline[i];
    const b = outline[(i + 1) % outline.length];
    const count = Math.max(2, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 7.5));
    for (let k = 0; k < count; k += 1) {
      const t = (k + 0.5) / count;
      const x = a[0] + (b[0] - a[0]) * t;
      const z = a[1] + (b[1] - a[1]) * t;
      // 收进校界内约 6–8 m，避开围墙与跑道。
      const tx = x + (cx - x) * 0.055;
      const tz = z + (cz - z) * 0.055;
      if (Math.hypot(tx - JUNIOR_GATE.point[0], tz - JUNIOR_GATE.point[1]) < JUNIOR_GATE.width * 0.72) continue;
      if (pointInPoly(tx, tz, JUNIOR_SITE.field) || pointInPoly(tx, tz, plaza)) continue;
      if (!treeClear([tx, tz], 3.4)) continue;
      const tree = createCanopyTree(M, {
        height: jrand(4.2, 7.2),
        spread: jrand(2.2, 3.4),
        phase: jrand(0, TAU),
        palette: juniorRandom() > 0.6 ? 'olive' : 'deep'
      });
      tree.position.set(tx, 0.12, tz);
      tree.scale.setScalar(0.9);
      junior.add(tree);
      vegetation.junior.push({ point: [tx, tz], crown: 3.4, trunk: 0.3 });
    }
  }
  return junior;
}
