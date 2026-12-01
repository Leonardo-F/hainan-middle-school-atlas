

// X grows east and Z south. All distances here are scene units.
const EPS = 1e-7;
const cross = ([ax, az], [bx, bz], [cx, cz]) => (bx - ax) * (cz - az) - (bz - az) * (cx - ax);
export const distance = ([ax, az], [bx, bz]) => Math.hypot(ax - bx, az - bz);

export function vertices(poly) {
  return distance(poly[0], poly.at(-1)) < EPS ? poly.slice(0, -1) : poly;
}

export function area(poly) {
  return Math.abs(poly.reduce((sum, [x, z], i) => {
    const [nx, nz] = poly[(i + 1) % poly.length];
    return sum + x * nz - z * nx;
  }, 0)) / 2;
}

export function closestOnSegment([x, z], [ax, az], [bx, bz]) {
  const dx = bx - ax;
  const dz = bz - az;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
  return [ax + t * dx, az + t * dz];
}

export function nearestEdge(point, poly) {
  let best = { distance: Infinity, point: null };
  for (let i = 0; i < poly.length; i += 1) {
    const candidate = closestOnSegment(point, poly[i], poly[(i + 1) % poly.length]);
    const gap = distance(point, candidate);
    if (gap < best.distance) best = { distance: gap, point: candidate };
  }
  return best;
}

export function containsPoint(poly, x, z) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i, i += 1) {
    const [ax, az] = poly[i];
    const [bx, bz] = poly[j];
    if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) inside = !inside;
  }
  return inside;
}

export function pointDistance(point, poly) {
  return containsPoint(poly, ...point) ? 0 : nearestEdge(point, poly).distance;
}

export function polylineDistance(point, points) {
  let gap = Infinity;
  for (let i = 1; i < points.length; i += 1) {
    gap = Math.min(gap, distance(point, closestOnSegment(point, points[i - 1], points[i])));
  }
  return gap;
}

function properIntersection(a, b, c, d) {
  const sides = (p, q) => (p > EPS && q < -EPS) || (p < -EPS && q > EPS);
  return sides(cross(a, b, c), cross(a, b, d)) && sides(cross(c, d, a), cross(c, d, b));
}

export function segmentDistance(a, b, c, d) {
  if (properIntersection(a, b, c, d)) return 0;
  return Math.min(
    distance(a, closestOnSegment(a, c, d)), distance(b, closestOnSegment(b, c, d)),
    distance(c, closestOnSegment(c, a, b)), distance(d, closestOnSegment(d, a, b))
  );
}

export function segmentPolygonDistance(a, b, poly) {
  if (containsPoint(poly, ...a) || containsPoint(poly, ...b)) return 0;
  return Math.min(...poly.map((point, i) => segmentDistance(a, b, point, poly[(i + 1) % poly.length])));
}

// Ignore shared edges and sub-decimetre digitisation noise.
export function polygonsOverlap(a, b, tolerance = 0.04) {
  const interior = (from, into) => from.some((p, i) => {
    const q = from[(i + 1) % from.length];
    const midpoint = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    return [p, midpoint].some((v) => containsPoint(into, ...v) && nearestEdge(v, into).distance > tolerance);
  });
  if (interior(a, b) || interior(b, a)) return true;
  if (a.some((p, i) => b.some((q, j) => properIntersection(p, a[(i + 1) % a.length], q, b[(j + 1) % b.length])))) return true;
  // Coincident rings, where every sample is on the other ring's boundary.
  return a.every((p) => nearestEdge(p, b).distance < EPS) && b.every((p) => nearestEdge(p, a).distance < EPS);
}

export function withinBoundary(poly, boundary, tolerance = 0.12) {
  const inside = (p) => containsPoint(boundary, ...p) || nearestEdge(p, boundary).distance <= tolerance;
  return poly.every((a, i) => {
    const b = poly[(i + 1) % poly.length];
    if (!inside(a) || !inside([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2])) return false;
    return !boundary.some((c, j) => properIntersection(a, b, c, boundary[(j + 1) % boundary.length]))
      || Math.max(nearestEdge(a, boundary).distance, nearestEdge(b, boundary).distance) <= tolerance;
  });
}

export function orientedBox([x, z], length, width, angle = 0) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => [
    x + u * length / 2 * c - v * width / 2 * s,
    z + u * length / 2 * s + v * width / 2 * c
  ]);
}

export function boundsOf(points) {
  return points.reduce((b, [x, z]) => ({
    xMin: Math.min(b.xMin, x), xMax: Math.max(b.xMax, x),
    zMin: Math.min(b.zMin, z), zMax: Math.max(b.zMax, z)
  }), { xMin: Infinity, xMax: -Infinity, zMin: Infinity, zMax: -Infinity });
}

export function createNavigation({ outline, buildings, obstacles }) {
  const footprints = buildings.filter((b) => !b.openPassage).flatMap((b) => b.footprints)
    .map((poly) => ({ poly, ...boundsOf(poly) }));
  const near = (minX, maxX, minZ, maxZ, bounds, radius) => bounds.xMax + radius >= minX
    && bounds.xMin - radius <= maxX && bounds.zMax + radius >= minZ && bounds.zMin - radius <= maxZ;
  const inCampus = (p, radius) => containsPoint(outline, ...p) && nearestEdge(p, outline).distance >= radius;
  const clearPoint = (p, radius = 0.14) => inCampus(p, radius)
    && !footprints.some((b) => near(p[0], p[0], p[1], p[1], b, radius) && pointDistance(p, b.poly) <= radius)
    && !obstacles.some((obstacle) => distance(p, obstacle.point) <= obstacle.radius + radius);
  const clearSegment = (a, b, radius = 0.14) => {
    if (!inCampus(a, radius) || !inCampus(b, radius)) return false;
    if (outline.some((p, i) => segmentDistance(a, b, p, outline[(i + 1) % outline.length]) < radius)) return false;
    const minX = Math.min(a[0], b[0]);
    const maxX = Math.max(a[0], b[0]);
    const minZ = Math.min(a[1], b[1]);
    const maxZ = Math.max(a[1], b[1]);
    return !footprints.some((item) => near(minX, maxX, minZ, maxZ, item, radius)
        && segmentPolygonDistance(a, b, item.poly) <= radius)
      && !obstacles.some((obstacle) => distance(obstacle.point, closestOnSegment(obstacle.point, a, b)) <= obstacle.radius + radius);
  };
  return { clearPoint, clearSegment };
}

export function simplePolygon(poly) {
  return poly.length >= 3 && area(poly) > EPS && poly.every((a, i) => {
    const b = poly[(i + 1) % poly.length];
    return Number.isFinite(a[0]) && Number.isFinite(a[1]) && distance(a, b) > EPS
      && !poly.some((c, j) => j > i + 1 && !(i === 0 && j === poly.length - 1)
        && segmentDistance(a, b, c, poly[(j + 1) % poly.length]) < EPS);
  });
}
