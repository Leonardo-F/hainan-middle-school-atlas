import { FUCHENG } from '../campus-data.js';
import { withinBoundary, polygonsOverlap, segmentPolygonDistance, polylineDistance, pointDistance, distance } from './geometry.js';

const codes = {
  outside: '超出校界',
  overlap: '楼栋重叠',
  roadBuilding: '校道与楼栋冲突',
  blockedRoad: '校道被障碍占用',
  canopy: '树冠与楼栋接近',
  treeRoad: '树干进入校道'
};

export function campusConflicts(model = FUCHENG, vegetation = {}) {
  const issues = [];
  function add(code, district, items) {
    issues.push({ code, district, ids: items.map(({ id }) => id), text: `${codes[code]} · ${items.map((item) => item.name ?? item.id).join(' / ')}` });
  }
  for (const [key, district] of Object.entries(model.districts)) {
    const { buildings, roads, outline, obstacles } = district;
    for (const [i, b] of buildings.entries()) {
      if (b.footprints.some((poly) => !withinBoundary(poly, outline))) add('outside', key, [b]);
      if (b.openPassage) continue;
      for (const other of buildings.slice(i + 1)) {
        if (other.openPassage) continue;
        if (b.footprints.some((p) => other.footprints.some((q) => polygonsOverlap(p, q)))) add('overlap', key, [b, other]);
      }
      for (const road of roads) {
        if (b.footprints.some((poly) => road.pts.slice(1).some((point, j) =>
          segmentPolygonDistance(road.pts[j], point, poly) < road.width / 2 - 0.09))) add('roadBuilding', key, [b, road]);
      }
    }
    for (const road of roads) {
      for (const obstacle of obstacles) {
        if (polylineDistance(obstacle.point, road.pts) < obstacle.radius + road.width / 2) add('blockedRoad', key, [road, obstacle]);
      }
    }
    for (const [i, tree] of (vegetation[key] ?? []).entries()) {
      const item = { id: `tree-${i + 1}` };
      for (const b of buildings) {
        if (b.openPassage || tree.parentBuilding === b.sourceId) continue;
        if (b.footprints.some((poly) => pointDistance(tree.point, poly) < tree.crown - 0.08)) add('canopy', key, [b, item]);
      }
      if (tree.landmark && obstacles.some((ob) => distance(tree.point, ob.point) < 0.02)) continue;
      for (const road of roads) {
        if (polylineDistance(tree.point, road.pts) < road.width / 2 + tree.trunk) add('treeRoad', key, [road, item]);
      }
    }
  }
  return issues;
}
