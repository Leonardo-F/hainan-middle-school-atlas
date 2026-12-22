// Outdoor, ground-level movement in the atlas's X/Z coordinate system.
import { createNavigation } from '../core/geometry.js';
export const PLAYER_RADIUS = 0.24;
export const EYE_HEIGHT = 0.85;
export function playerNavigation(district, trees = []) {
  return createNavigation({
    ...district, obstacles: [...district.obstacles, ...trees.map(t => ({ point: t.point, radius: t.trunk }))]
  });
}
export function gateSpawn(district, navigation, part) {
  const road = district.roads.find(r => r.id === (part === 'junior' ? 'junior-entrance' : 'senior-north-approach'));
  const [a,b] = road.pts, dx = b[0]-a[0], dz = b[1]-a[1];
  const length = Math.hypot(dx,dz), yaw = Math.atan2(-dx,-dz);
  // Spawn just inside the gate facing into campus, never in the gate shell.
  for (let d=2; d<=length+6; d+=0.25) {
    const point = [a[0]+dx*d/length, a[1]+dz*d/length];
    const ahead = [point[0]+dx/length,point[1]+dz/length];
    if (navigation.clearPoint(point,PLAYER_RADIUS) && navigation.clearSegment(point,ahead,PLAYER_RADIUS)) return {point,yaw};
  }
  return null;
}
export function walkPlayer(point, yaw, forward, strafe, running, dt, navigation) {
  const norm = Math.max(1,Math.hypot(forward,strafe));
  // One scene unit is about two metres; 1.5 m/s walk, 3.2 m/s run.
  const distance = Math.max(0,Math.min(dt,0.055)) * (running ? 1.6 : 0.75) / norm;
  const dx = (-Math.sin(yaw)*forward + Math.cos(yaw)*strafe)*distance;
  const dz = (-Math.cos(yaw)*forward - Math.sin(yaw)*strafe)*distance;
  if (!distance || (!dx && !dz)) return point;
  const full = [point[0]+dx,point[1]+dz];
  if (navigation.clearSegment(point,full,PLAYER_RADIUS)) return full;
  // World-axis sliding gets stuck on an oblique wall (both single-axis steps
  // can point into it). Sweep small turns to either side and keep the
  // tangential projection (cosine) of the step. This also slides along axis
  // walls, while pushes within 30° of a head-on hit still stop.
  const length = Math.hypot(dx,dz), angle = Math.atan2(dz,dx);
  for (let degrees = 5; degrees <= 60; degrees += 5) {
    for (const sign of [1,-1]) {
      const turn = sign * degrees * Math.PI / 180, scale = Math.cos(turn);
      const candidate = [
        point[0] + Math.cos(angle + turn) * length * scale,
        point[1] + Math.sin(angle + turn) * length * scale
      ];
      if (navigation.clearSegment(point,candidate,PLAYER_RADIUS)) return candidate;
    }
  }
  return point;
}
