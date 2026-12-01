import { Matrix4, Vector3 } from 'three';
import { BUILDINGS_BY_ID } from '../campus-data.js';

function frame([x, z], angle, sx = 1, sy = 1, sz = 1) {
  return new Matrix4().makeTranslation(x, 0, z)
    .multiply(new Matrix4().makeRotationY(-angle))
    .scale(new Vector3(sx, sy, sz));
}

// Apply an affine transform in campus coordinates. Matrix multiplication
// preserves facade geometry even when a rotated model is scaled unevenly.
export function createBuildingInstances() {
  const entries = new Map();
  const changed = new Set();
  function register(id, roots) {
    for (const root of roots) root.updateMatrix();
    entries.set(id, roots.map((root) => ({ root, matrix: root.matrix.clone(), auto: root.matrixAutoUpdate })));
  }
  function preview(edits) {
    for (const id of changed) {
      for (const { root, matrix, auto } of entries.get(id)) {
        root.matrix.copy(matrix);
        root.matrixAutoUpdate = auto;
        root.matrixWorldNeedsUpdate = true;
      }
    }
    changed.clear();
    for (const [id, edit] of Object.entries(edits)) {
      if (!edit || !entries.has(id)) continue;
      const b = BUILDINGS_BY_ID.get(id);
      const old = frame(b.center, b.angle).invert();
      const next = frame([edit.x, edit.z], edit.angle, edit.length / b.length, edit.height / b.height, edit.width / b.width);
      next.multiply(old);
      for (const { root, matrix } of entries.get(id)) {
        root.matrixAutoUpdate = false;
        root.matrix.multiplyMatrices(next, matrix);
        root.matrixWorldNeedsUpdate = true;
      }
      changed.add(id);
    }
  }
  return { register, preview, ids: () => [...entries.keys()] };
}
