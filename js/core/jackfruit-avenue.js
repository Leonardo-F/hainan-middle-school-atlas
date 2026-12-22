import { containsPoint, distance, nearestEdge, pointDistance, polylineDistance } from './geometry.js';

// Scene units (1 = 2 m). Trunks are outside the existing road and canopy
// may overhang it; neither the road nor a building footprint is relocated.
export const JACKFRUIT = Object.freeze({ offset: 3.7, crown: 4.1, trunk: 0.38, spacing: 4.7 });
export function jackfruitAvenue(site, roads, obstacles, exclusions = []) {
  const road = roads.northApproach;
  const points = road.pts;
  const length = points.slice(1).reduce((sum, b, i) => sum + distance(points[i], b), 0);
  const output = [];
  const clear = (p) => containsPoint(site.campusOutline, ...p)
    && nearestEdge(p, site.campusOutline).distance >= JACKFRUIT.crown
    && site.buildings.every(b => pointDistance(p, b.poly) >= JACKFRUIT.crown + 0.2)
    && Object.values(roads).every(r => polylineDistance(p, r.pts) >= r.width / 2 + JACKFRUIT.trunk + 0.25)
    && obstacles.every(o => distance(p, o.point) >= o.radius + JACKFRUIT.trunk + 0.6)
    && exclusions.every(([x,z,r]) => distance(p, [x,z]) >= r + JACKFRUIT.trunk)
    && distance(p, site.track.center) >= 48
    && site.courts.every(c => Math.abs(p[0]-c.center[0]) >= c.size[0]/2 + 2
      || Math.abs(p[1]-c.center[1]) >= c.size[1]/2 + 2)
    && output.every(t => distance(t.point, p) >= JACKFRUIT.spacing - 0.25);
  for (let d = 7; d < length - 8; d += JACKFRUIT.spacing) {
    let acc = 0;
    for (let i = 1; i < points.length; i += 1) {
      const a = points[i-1], b = points[i], len = distance(a,b);
      if (d <= acc + len && len > 0) {
        const dx = (b[0]-a[0])/len, dz = (b[1]-a[1])/len;
        const center = [a[0]+dx*(d-acc),a[1]+dz*(d-acc)];
        const pair = [-1,1].map(side => ({
          point: [center[0]-dz*JACKFRUIT.offset*side, center[1]+dx*JACKFRUIT.offset*side],
          side, station: d, facing: Math.atan2(dx, -dz)
        }));
        // Plant only complete pairs. Keep the crossing and monuments clear.
        if (pair.every(t => clear(t.point))) output.push(...pair);
        break;
      }
      acc += len;
    }
  }
  return output;
}
