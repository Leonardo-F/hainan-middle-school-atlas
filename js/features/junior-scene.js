import { containsPoint, pointDistance, polylineDistance } from '../core/geometry.js';
import {
  Group, MeshStandardMaterial, DoubleSide, Mesh, BoxGeometry, CylinderGeometry,
  RingGeometry, SphereGeometry, TorusGeometry, LineDashedMaterial, LineBasicMaterial, Line,
  LineSegments, BufferGeometry, Vector3, RepeatWrapping
} from 'three';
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

  // 红色外圈与独立的青绿色活动带按卫星影像估绘；分道数量与活动带图案仍待实拍核对。
  const sports = new Group();
  sports.add(flatPolygon(JUNIOR_TRACK.outline, trackGround, 0.052));
  sports.add(flatPolygon(JUNIOR_SITE.field, pitchGround, 0.064));
  sports.add(footprintOutline(JUNIOR_SITE.field, 0.072, M.courtLine));
  sports.add(flatPolygon(JUNIOR_SITE.activityStrip, activityGround, 0.055));
  sports.add(footprintOutline(JUNIOR_SITE.activityStrip, 0.066, M.courtLine));

  // 分道线：与跑道同心的体育场环线，位于红色跑道之上、绿色内场之下（内场会遮住多余部分）。
  // 画面按 4 条分道估绘，实际道数待核；另在靠活动带的直道上加一条起终点线。
  const { center: trackCenter, angle: trackAngle, straight: trackStraight, radius: trackRadius } = JUNIOR_TRACK;
  const trackCos = Math.cos(trackAngle);
  const trackSin = Math.sin(trackAngle);
  const trackWorld = (x, z) => [trackCenter[0] + x * trackCos - z * trackSin, trackCenter[1] + x * trackSin + z * trackCos];
  const stadiumLoop = (straight, radius) => {
    const points = [];
    const push = (x, z) => points.push(trackWorld(x, z));
    const segments = 20;
    for (let i = 0; i <= segments; i += 1) {
      const a = -Math.PI / 2 + (Math.PI * i) / segments;
      push(straight + Math.cos(a) * radius, Math.sin(a) * radius);
    }
    for (let i = 0; i <= segments; i += 1) {
      const a = Math.PI / 2 + (Math.PI * i) / segments;
      push(-straight + Math.cos(a) * radius, Math.sin(a) * radius);
    }
    return points;
  };
  const laneVerts = [];
  const addTrackLoop = (points, y) => {
    for (let i = 0; i < points.length; i += 1) {
      const a = points[i];
      const b = points[(i + 1) % points.length];
      laneVerts.push(new Vector3(a[0], y, a[1]), new Vector3(b[0], y, b[1]));
    }
  };
  for (const factor of [0.95, 0.90, 0.85]) {
    addTrackLoop(stadiumLoop(trackStraight * factor, trackRadius * factor), 0.058);
  }
  {
    const laneY = 0.058;
    const innerZ = -(trackRadius * 0.87);
    const [ax, az] = trackWorld(2.4, -(trackRadius - 0.1));
    const [bx, bz] = trackWorld(2.4, innerZ);
    laneVerts.push(new Vector3(ax, laneY, az), new Vector3(bx, laneY, bz));
  }
  sports.add(new LineSegments(
    new BufferGeometry().setFromPoints(laneVerts),
    new LineBasicMaterial({ color: 0xf4ead6, transparent: true, opacity: 0.6 })
  ));

  // 活动带涂装：沿青绿色活动带错落布置的浅色圆环，参考 Esri 影像中的环形图案。
  const strip = JUNIOR_SITE.activityStrip;
  const stripCenter = strip.reduce((sum, p) => [sum[0] + p[0] / strip.length, sum[1] + p[1] / strip.length], [0, 0]);
  const stripEdge = [strip[2][0] - strip[1][0], strip[2][1] - strip[1][1]];
  const stripEdgeLen = Math.hypot(stripEdge[0], stripEdge[1]);
  const stripAlong = [stripEdge[0] / stripEdgeLen, stripEdge[1] / stripEdgeLen];
  const stripAcross = [-stripAlong[1], stripAlong[0]];
  const ringMaterial = new MeshStandardMaterial({ color: 0xd6cdae, roughness: 0.96 });
  const addStripRing = (along, across, outer, inner) => {
    const ring = new Mesh(new RingGeometry(inner, outer, 20), ringMaterial);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(
      stripCenter[0] + stripAlong[0] * along + stripAcross[0] * across, 0.06,
      stripCenter[1] + stripAlong[1] * along + stripAcross[1] * across
    );
    ring.receiveShadow = true;
    sports.add(ring);
  };
  // 步道（JUNIOR_ROADS.fieldWalk）沿活动带中线穿过，圆环布置在步道两侧，避免被铺装压住。
  for (const [along, across, outer, inner] of [
    [-17.6, -2.55, 1.2, 0.93], [-9.2, 2.5, 0.98, 0.74], [-1.0, -2.6, 1.3, 1.0],
    [7.0, 2.55, 0.92, 0.7], [15.4, -2.45, 1.14, 0.88]
  ]) addStripRing(along, across, outer, inner);
  for (const [along, across, outer] of [[-13.4, 2.0, 0.44], [-4.9, -2.0, 0.38], [3.1, 2.05, 0.42], [11.4, -1.95, 0.36]]) {
    addStripRing(along, across, outer, outer * 0.68);
  }

  // 球门：按内场长轴两端各设一座白色门框，尺寸取 7.32 m × 2.5 m 的常规球门近似。
  const field = JUNIOR_SITE.field;
  const fieldCenter = field.reduce((sum, p) => [sum[0] + p[0] / field.length, sum[1] + p[1] / field.length], [0, 0]);
  const fieldAxis = [Math.cos(trackAngle), Math.sin(trackAngle)];
  const fieldNormal = [-fieldAxis[1], fieldAxis[0]];
  const halfFieldLength = Math.max(...field.map(([x, z]) => Math.abs((x - fieldCenter[0]) * fieldAxis[0] + (z - fieldCenter[1]) * fieldAxis[1])));
  const goalMaterial = new MeshStandardMaterial({ color: 0xf3eee1, roughness: 0.55, metalness: 0.04 });
  const goalWidth = 3.66;
  const goalHeight = 1.28;
  for (const side of [-1, 1]) {
    const goal = new Group();
    const distance = halfFieldLength - 0.72;
    goal.position.set(fieldCenter[0] + fieldAxis[0] * distance * side, 0.066, fieldCenter[1] + fieldAxis[1] * distance * side);
    // 门框开口朝向场地中心：+1 端门背朝 +x，-1 端门背朝 -x。
    goal.rotation.y = -trackAngle + (side < 0 ? Math.PI : 0);
    const post = 0.085;
    const back = 0.62;
    for (const zSign of [-1, 1]) {
      placeBox(goal, post, goalHeight, post, goalMaterial, 0, 0, zSign * goalWidth / 2);
      placeBox(goal, post * 0.8, 0.62, post * 0.8, goalMaterial, back, 0, zSign * goalWidth / 2);
    }
    placeBox(goal, post, post, goalWidth + post * 2, goalMaterial, 0, goalHeight - post, 0);
    placeBox(goal, post * 0.8, post * 0.8, goalWidth + post * 2, goalMaterial, back, 0.62 - post * 0.8, 0);
    placeBox(goal, 0.07, 0.07, goalWidth + post * 2, goalMaterial, back, 0.02, 0);
    sports.add(goal);
  }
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
        style: 'junior',
        base: '#eee4cc', stone: '#d8c8a8', accent: '#a87852', glass: '#2f463d', frame: '#f5f0e2',
        seed
      }));
    }
    return facadeCache.get(key);
  };
  // 初中部坡屋顶：Esri 影像中三栋东侧条形楼为深褐/深灰瓦面，保持暗色，不用旧图库的红色屋顶。
  const juniorPitchedRoof = new MeshStandardMaterial({ color: 0x584a3d, roughness: 0.86, side: DoubleSide });
  const pitchedRoofMats = {
    ...M, roof: juniorPitchedRoof, roofEdge: M.stoneDark, roofRidge: M.stoneDark
  };
  const juniorRoofDeck = new MeshStandardMaterial({ color: 0xd8d4c9, roughness: 0.92 });
  const towerWindow = new MeshStandardMaterial({ color: 0x3f4940, roughness: 0.6 });
  // 米色小方砖：柱、梯间与门廊的贴面，按面尺寸缩放 UV 以保持砖块尺度一致。
  const tileTexture = makeCanvasTexture(128, 128, (g, w, h) => {
    g.fillStyle = '#e9dfc8';
    g.fillRect(0, 0, w, h);
    const cells = [[0, 0, 1.05], [0.5, 0, 0.95], [0, 0.5, 0.97], [0.5, 0.5, 1.03]];
    for (const [cx, cy, shade] of cells) {
      const r = Math.min(255, Math.round(231 * shade + 6));
      g.fillStyle = `rgb(${r}, ${Math.min(255, r - 8)}, ${Math.round(r * 0.86)})`;
      g.fillRect(cx * w, cy * h, w / 2, h / 2);
    }
    g.strokeStyle = 'rgba(108, 90, 62, .46)';
    g.lineWidth = 2;
    for (const x of [0, w / 2, w]) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, h);
      g.stroke();
    }
    for (const y of [0, h / 2, h]) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(w, y);
      g.stroke();
    }
    g.fillStyle = 'rgba(255, 252, 240, .20)';
    for (let i = 0; i < 64; i += 1) g.fillRect((i * 37) % w, (i * 23) % h, 2, 2);
  });
  tileTexture.wrapS = RepeatWrapping;
  tileTexture.wrapT = RepeatWrapping;
  const tileColumn = new MeshStandardMaterial({ map: tileTexture, color: 0xffffff, roughness: 0.82, metalness: 0.02 });
  // 贴图含 2×2 块方砖，UV 周期取 2 倍砖边长，使砖块在世界尺度上约 0.09 场景单位（≈18 cm）。
  const placeTiledBox = (parent, w, h, d, x, y, z, tile = 0.09) => {
    const mesh = placeBox(parent, w, h, d, tileColumn, x, y, z);
    const uv = mesh.geometry.attributes.uv;
    const period = tile * 2;
    // BoxGeometry 面序：+x, -x, +y, -y, +z, -z；每面 4 个顶点。
    const faces = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (let face = 0; face < 6; face += 1) {
      const [fu, fv] = faces[face];
      for (let i = 0; i < 4; i += 1) {
        const index = face * 4 + i;
        uv.setXY(index, uv.getX(index) * (fu / period), uv.getY(index) * (fv / period));
      }
    }
    uv.needsUpdate = true;
    return mesh;
  };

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
      // 首层架空柱廊、米色小方砖柱与白色井格梁参考 2026 年报到与中考照片。
      const colonnade = (w, d, x, z) => {
        slab(w, d, x, z, true);
        flatRoof(w, d, x, z);
        placeBox(group, w, 0.16, d, M.plasterPale, x, FLOOR, z);
        const bays = Math.max(2, Math.round(w / 3.1));
        const colZ = d / 2 - 0.4;
        const beamY = FLOOR - 0.16;
        // 白色井格梁：横梁对齐柱列，纵梁压住两排柱与中轴，梁底比楼板低 0.16。
        for (let i = 0; i <= bays; i += 1) {
          const colX = x + (w - 0.8) * (i / bays - 0.5);
          placeBox(group, 0.26, 0.16, d - 0.66, M.plasterPale, colX, beamY, z);
        }
        for (let i = 0; i <= bays; i += 1) {
          const colX = x + (w - 0.8) * (i / bays - 0.5);
          for (const edge of [-1, 1]) {
            placeTiledBox(group, 0.43, FLOOR, 0.43, colX, 0.16, z + edge * colZ);
          }
        }
        for (const edge of [-1, 1]) {
          placeBox(group, w - 0.66, 0.16, 0.26, M.plasterPale, x, beamY, z + edge * colZ);
        }
        placeBox(group, w - 0.66, 0.14, 0.2, M.plasterPale, x, beamY, z);
      };
      const { wingDepth: t, wingZ, spineX, connectorWidth, yardDepth } = juniorTeachingLayout(length, depth);
      colonnade(length, t, 0, -wingZ);
      colonnade(length, t, 0, wingZ);
      for (const x of [-spineX, spineX]) {
        colonnade(connectorWidth, yardDepth, x, 0);
        // 临街立面的双梯间与挑出屋顶的方框，见中考报道封面。
        placeTiledBox(group, 2.6, height + 0.5, 2.4, x, 0.16, depth / 2 - 0.26);
        for (let floor = 1; floor < storeys; floor += 1) {
          for (const panelX of [-0.54, 0.54]) {
            placeBox(group, 0.43, FLOOR * 0.68, 0.07, towerWindow,
              x + panelX, floor * FLOOR + 0.32, depth / 2 + 0.96);
          }
        }
        for (const post of [-1.12, 1.12]) {
          placeTiledBox(group, 0.3, 1.35, 0.4, x + post, height + 0.56, depth / 2 + 0.68);
        }
        placeBox(group, 2.6, 0.24, 1.8, M.plasterPale, x, height + 1.89, depth / 2 + 0.03);
      }
      // 檐下红字校训：尚德 睿智 唯实 创新，位于临街前翼三层与四层窗间墙（见 2026 年考点照片）。
      const mottoTexture = makeCanvasTexture(1024, 108, (g, w, h) => {
        g.clearRect(0, 0, w, h);
        g.fillStyle = '#b2382b';
        g.font = '700 84px "Songti SC", "STSong", "Noto Serif CJK SC", serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        const characters = [...'尚德睿智唯实创新'];
        const charW = 88;
        const pairGap = 36;
        const centers = [];
        let cursor = 0;
        characters.forEach((_, i) => {
          centers.push(cursor + charW / 2);
          cursor += charW;
          if (i % 2 === 1) cursor += pairGap;
        });
        const offset = (w - cursor) / 2;
        characters.forEach((character, i) => g.fillText(character, offset + centers[i], h / 2 + 5));
      });
      const mottoMaterial = new MeshStandardMaterial({
        map: mottoTexture, transparent: true, alphaTest: 0.02, depthWrite: false,
        roughness: 0.74, metalness: 0.01, side: DoubleSide,
        polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2
      });
      const motto = plane(6.6, 0.72, mottoMaterial);
      motto.position.set(0, 5.68, depth / 2 + 0.035);
      group.add(motto);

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
      // 中庭雕塑：2026 年迎新照片中的白色抽象石雕，置于深绿色弧面石座与浅色台阶上。
      // 基座铭文仅局部可辨「向桂……」，全称与作者待核，此处不刻字。
      const sculpture = new Group();
      sculpture.name = '中庭雕塑';
      const pedestalGreen = new MeshStandardMaterial({ color: 0x3d4f3f, roughness: 0.72, metalness: 0.06 });
      const pedestalTrim = new MeshStandardMaterial({ color: 0x7d8869, roughness: 0.88 });
      const marble = new MeshStandardMaterial({ color: 0xf1ede1, roughness: 0.56, metalness: 0.02 });
      const marbleShade = new MeshStandardMaterial({ color: 0xd7d2c1, roughness: 0.66 });
      const baseStep = new Mesh(new CylinderGeometry(1.18, 1.24, 0.1, 18), pedestalTrim);
      baseStep.scale.z = 0.72;
      baseStep.position.y = 0.05;
      baseStep.castShadow = true;
      baseStep.receiveShadow = true;
      sculpture.add(baseStep);
      const plinth = new Mesh(new CylinderGeometry(1.06, 1.12, 0.38, 18), pedestalGreen);
      plinth.scale.z = 0.72;
      plinth.position.y = 0.29;
      plinth.castShadow = true;
      plinth.receiveShadow = true;
      sculpture.add(plinth);
      // 主石：圆润的浪/云形，前侧叠一道弧形石脊，呼应照片中的白色弧面。
      const boulder = new Mesh(new SphereGeometry(0.58, 14, 10), marble);
      boulder.scale.set(1.22, 0.88, 0.78);
      boulder.position.set(-0.28, 0.98, 0);
      boulder.rotation.z = 0.22;
      boulder.castShadow = true;
      boulder.receiveShadow = true;
      sculpture.add(boulder);
      const crest = new Mesh(new SphereGeometry(0.46, 12, 8), marble);
      crest.scale.set(1.3, 0.38, 0.6);
      crest.position.set(0.04, 1.24, 0.12);
      crest.rotation.z = -0.38;
      crest.castShadow = true;
      sculpture.add(crest);
      const groove = new Mesh(new TorusGeometry(0.5, 0.028, 5, 16, Math.PI * 0.95), marbleShade);
      groove.position.set(-0.24, 1.02, 0.4);
      groove.rotation.set(0.12, 0.1, Math.PI * 0.62);
      sculpture.add(groove);
      // 高耸的抽象石峰：位于圆石之后，钝顶、略呈片状，呼应照片中数片竖向石形。
      for (const [px, pz, peakH, radius, tilt, spin] of [
        [-0.42, -0.36, 1.42, 0.24, 0.1, 0.3],
        [0.04, -0.5, 1.72, 0.22, -0.07, 0.8],
        [0.48, -0.32, 1.12, 0.18, -0.15, 0.2]
      ]) {
        const peak = new Mesh(new CylinderGeometry(0.06, radius, peakH, 6), marble);
        peak.scale.z = 0.82;
        peak.position.set(px, 0.48 + peakH / 2, pz);
        peak.rotation.z = tilt;
        peak.rotation.y = spin;
        peak.castShadow = true;
        sculpture.add(peak);
      }
      sculpture.position.set(-1.7, 0.145, 1.8);
      sculpture.rotation.y = 0.62;
      group.add(sculpture);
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
  // 照壁红字：从左至右为「夢中南海」，与 1988 年高中部老校门额题一致（华图考点照片、2023 年校庆门额）。
  // 注：2026 年中考现场照片里另有一处高石墙题「學中南海」，与本模型所建的低矮照壁不是同一处。
  const plaqueTex = makeCanvasTexture(1024, 140, (g, w, h) => {
    g.fillStyle = '#e6dbc2';
    g.fillRect(0, 0, w, h);
    // 细石缝与四角压边，避免大面积纯色。
    g.strokeStyle = 'rgba(160, 140, 104, .26)';
    g.lineWidth = 2;
    g.strokeRect(5, 5, w - 10, h - 10);
    g.fillStyle = '#b2382b';
    g.font = '700 108px "Songti SC", "STSong", "Noto Serif CJK SC", serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    [...'夢中南海'].forEach((character, i) => g.fillText(character, (i + 0.5) * w / 4 + 8, h / 2 + 6));
    // 左侧小印（照壁原物有题款与印章，此处仅示意）。
    g.fillStyle = '#a4372c';
    g.fillRect(34, h / 2 - 20, 22, 40);
    g.fillStyle = '#e6dbc2';
    g.fillRect(38, h / 2 - 15, 14, 4);
    g.fillRect(38, h / 2 - 4, 14, 4);
    g.fillRect(38, h / 2 + 7, 14, 4);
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
