import { SITE } from './site.js';
import { orientedBox, vertices, area, boundsOf, distance } from './core/geometry.js';
import { JUNIOR_SITE, JUNIOR_GATE, JUNIOR_TRACK, JUNIOR_LINK } from './fucheng-districts.js';
import { SOURCES, LANDMARKS, TOUR_ORDER } from './data.js';

export const METRES_PER_UNIT = 1 / SITE.scale;
export const DIVISION_NAMES = { senior: '高中部', junior: '初中部', both: '两区总览' };
const FLOOR = 1.8;
const osmid = /^\d+$/;
const corridors = new Set(['1165596684', '1165596685', '1165596686']);
const seniorSpot = {
  '1165596671': 'gym', '1165596678': 'yanlin', '1165596679': 'fengqi',
  '1165596682': 'hall1', '1165596683': 'hall2', '1165596687': 'science',
  '1165596688': 'hall3', 'art-imagery': 'art', 'library-assumed': 'library'
};
const namedHeights = { gym: 8, yanlin: 5.8, fengqi: 5.2, hall1: 11.25, hall2: 6.8, science: 11.1, hall3: 9, art: 11.75, library: 6 };

export const SENIOR_ROADS = {
  northApproach: { id: 'senior-north-approach', pts: [SITE.northGate.p, [-31, -66], [-22, -56], [-19.6, -49], [-19, -43], [-13.6, -38], [-8.5, -36.4]], width: 4.3 },
  heritage: { id: 'senior-heritage-walk', pts: [[-42, -41.5], [12, -72.56]], width: 3.2 }
};
export const SENIOR_OBSTACLES = [
  { id: 'taihu-stone', point: [-11.49, -43.24], radius: 2.8 },
  { id: 'banyan-seats', point: [-4.41, -45.79], radius: 1.9 },
  { id: 'banyan-trunk', point: SITE.heroTree, radius: 1.8 }
];

export function juniorMassing(building) {
  const { length, depth, angle, center } = building.obb;
  if (building.id !== 'teaching') return [orientedBox(center, length, depth, angle)];
  // 教学区在 OSM 中是一个围合中庭的整块轮廓；2021 年考点图画成两处「初中部教学区」，
  // 2026 年照片可见南北两排教学翼、两侧连廊与首层架空柱廊。这里把整块轮廓拆成
  // 两翼 + 两条连廊 + 两处临街梯间，作为体量估算，不是测绘分栋。
  const model = juniorTeachingLayout(length, depth);
  const boxAt = (x, z, w, d) => orientedBox([
    center[0] + x * Math.cos(angle) - z * Math.sin(angle),
    center[1] + x * Math.sin(angle) + z * Math.cos(angle)
  ], w, d, angle);
  return [
    ...[-model.wingZ, model.wingZ].map((z) => boxAt(0, z, length, model.wingDepth)),
    ...[-model.spineX, model.spineX].map((x) => boxAt(x, 0, model.connectorWidth, model.yardDepth)),
    ...[-model.spineX, model.spineX].map((x) => boxAt(x, depth / 2 - 0.26, 2.6, 2.4))
  ];
}

export function juniorTeachingLayout(length, depth) {
  const wingDepth = Math.min(6.4, depth * 0.24);
  return {
    wingDepth, wingZ: (depth - wingDepth) / 2, spineX: length * 0.25,
    connectorWidth: wingDepth * 0.68, yardDepth: depth - 2 * wingDepth
  };
}

const makeBuilding = (district, b) => {
  const junior = district === 'junior';
  const landmarkId = junior ? (b.id === 'teaching' ? 'junior-teaching' : null) : seniorSpot[b.id] ?? null;
  const center = junior ? b.obb.center : b.center;
  const [length, width, angle] = junior ? [b.obb.length, b.obb.depth, b.obb.angle] : [b.obb[0], b.obb[1], b.obb[2] * Math.PI / 180];
  const polygon = vertices(b.poly);
  const sourceWay = junior ? b.osm : osmid.test(b.id) ? b.id : null;
  return {
    id: `${district}:${b.id}`, district, sourceId: b.id, name: b.name || '未命名楼栋',
    model: junior ? b.id === 'teaching' ? 'teaching-wings' : b.roof : corridors.has(b.id) ? 'open-corridor' : b.style,
    center, length, width, angle, height: junior ? b.storeys * FLOOR : corridors.has(b.id) ? (b.id === '1165596686' ? 4 : 6.66) : namedHeights[landmarkId] ?? Math.max(2.8, b.floors * FLOOR * 0.92),
    polygon, footprints: junior ? juniorMassing(b) : [polygon], areaMetres: area(polygon) * METRES_PER_UNIT ** 2,
    openPassage: corridors.has(b.id), landmarkId,
    evidence: sourceWay ? { level: 'mapped', id: `osm-way-${sourceWay}`, url: `https://www.openstreetmap.org/way/${sourceWay}` }
      : { level: 'estimated', id: b.id, url: 'https://doc.arcgis.com/en/data-appliance/latest/imagery-elevation/world-imagery.htm' },
    note: b.note || (b.id === '1444498442' ? '场景中的楼栋向校界内微调 2 米。' : b.id === 'library-assumed' ? '位置推定，待实地核对。' : '模型高度及细部为估绘。')
  };
};

const plaza = JUNIOR_SITE.entrancePlaza;
const plazaEntrance = [(plaza[2][0] + plaza[3][0]) / 2, (plaza[2][1] + plaza[3][1]) / 2];
const alongGate = [Math.cos(JUNIOR_GATE.angle), Math.sin(JUNIOR_GATE.angle)];
const gateInner = JUNIOR_GATE.point.map((p, i) => p + JUNIOR_GATE.entryOffset * alongGate[i]
  + (plazaEntrance[i] - p) * 0.2);
export const JUNIOR_ROADS = {
  // 校道为影像估绘：fieldWalk 自校门广场经活动带通往田径场，entrance 连接校门与入口铺装。
  // 三栋坡屋顶附属楼（block-north / block-south / block-east）的用途仅 2021 年考点图给出
  // 「学生宿舍」「第二食堂」等名称，对应关系待核，详见 js/fucheng-districts.js 的楼栋说明。
  fieldWalk: { id: 'junior-field-walk', pts: [[-121, 185], [-144, 191], [-157, 190], [-166, 175], [-172, 159], [-181, 153], [-198, 148]], width: 2.2 },
  entrance: { id: 'junior-entrance', pts: [gateInner, plazaEntrance], width: 4.6 }
};

const juniorTour = ['junior-gate', 'junior-teaching', 'junior-field'];
const juniorLandmarks = new Set(['junior', ...juniorTour]);

export const FUCHENG = {
  id: 'fucheng', metresPerUnit: METRES_PER_UNIT, sourceRevision: '2026-12-22-dev',
  center: SITE.center, sources: SOURCES,
  landmarks: LANDMARKS.map((spot) => ({ ...spot, district: juniorLandmarks.has(spot.id) ? 'junior' : 'senior' })),
  districts: {
    senior: {
      outline: vertices(SITE.campusOutline), bounds: SITE.bounds,
      buildings: SITE.buildings.map((b) => makeBuilding('senior', b)),
      roads: Object.values(SENIOR_ROADS), obstacles: SENIOR_OBSTACLES,
      gates: [SITE.northGate.p, SITE.southGate.p], track: SITE.track, tour: TOUR_ORDER
    },
    junior: {
      outline: JUNIOR_SITE.outline, bounds: boundsOf(JUNIOR_SITE.outline),
      buildings: JUNIOR_SITE.buildings.map((b) => makeBuilding('junior', b)),
      roads: Object.values(JUNIOR_ROADS), obstacles: [],
      gates: [JUNIOR_GATE.point], track: JUNIOR_TRACK, tour: juniorTour
    }
  },
  link: {
    ...JUNIOR_LINK, historical: true, walkable: false,
    distanceMetres: distance(JUNIOR_LINK.from, JUNIOR_LINK.to) * METRES_PER_UNIT,
    source: 'https://noi.ccf.org.cn/gs/xw/hn/2021-10-22/745653.shtml'
  }
};

export const BUILDINGS = Object.values(FUCHENG.districts).flatMap((district) => district.buildings);
export const BUILDINGS_BY_ID = new Map(BUILDINGS.map((b) => [b.id, b]));
export const LANDMARKS_BY_ID = new Map(FUCHENG.landmarks.map((spot) => [spot.id, spot]));
export const isJuniorLandmark = (id) => LANDMARKS_BY_ID.get(id)?.district === 'junior';
