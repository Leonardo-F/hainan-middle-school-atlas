import { FUCHENG, BUILDINGS_BY_ID } from '../campus-data.js';
import { area, distance } from '../core/geometry.js';

const FORMAT = 'fucheng-building-edits';
const VERSION = 1;
const limits = {
  x: [-500, 500], z: [-500, 500], angle: [-2 * Math.PI, 2 * Math.PI],
  length: [0.5, 120], width: [0.5, 120], height: [0.5, 60]
};
const textLimits = { name: 80, landmarkSummary: 240, evidenceNote: 500, evidenceUrl: 500 };
const editKeys = [...Object.keys(limits), ...Object.keys(textLimits)];
const landmarkMap = new Map(FUCHENG.landmarks.map((spot) => [spot.id, spot]));

export function originalEdit(b) {
  const { center: [x, z], angle, length, width, height, name } = b;
  return {
    x, z, angle, length, width, height, name,
    landmarkSummary: landmarkMap.get(b.landmarkId)?.summary ?? '',
    evidenceNote: b.note, evidenceUrl: b.evidence.url
  };
}

export function validateEdit(edit, b) {
  if (!edit || typeof edit !== 'object' || Array.isArray(edit) || Object.keys(edit).length !== editKeys.length) {
    throw new Error('楼栋记录字段不完整。');
  }
  for (const [key, [low, high]] of Object.entries(limits)) {
    if (!Number.isFinite(edit[key]) || edit[key] < low || edit[key] > high) throw new Error(`数值超出范围 · ${key}`);
  }
  for (const [key, max] of Object.entries(textLimits)) {
    if (typeof edit[key] !== 'string' || edit[key].length > max) throw new Error(`文字格式错误 · ${key}`);
  }
  if (!edit.name.trim() || (!b.landmarkId && edit.landmarkSummary.trim())) throw new Error('请核对楼栋名称和地景说明。');
  const url = edit.evidenceUrl.trim();
  if (url && (!URL.canParse(url) || !['https:', 'http:'].includes(new URL(url).protocol))) {
    throw new Error('证据链接须使用 HTTP 或 HTTPS。');
  }
  return Object.fromEntries(editKeys.map((key) => [key, edit[key]]));
}

export function exportEdits(edits) {
  return JSON.stringify({ format: FORMAT, version: VERSION, campus: FUCHENG.id, base: FUCHENG.sourceRevision, units: 'scene', edits }, null, 2) + '\n';
}

export function importEdits(raw, editable = new Set(BUILDINGS_BY_ID.keys())) {
  if (typeof raw !== 'string' || raw.length > 140000) throw new Error('文件过大。');
  const patch = JSON.parse(raw);
  if (patch?.format !== FORMAT || patch.version !== VERSION || patch.campus !== FUCHENG.id
    || patch.base !== FUCHENG.sourceRevision || patch.units !== 'scene' || !patch.edits
    || typeof patch.edits !== 'object' || Array.isArray(patch.edits)) throw new Error('补丁格式或基础数据版本不匹配。');
  return Object.fromEntries(Object.entries(patch.edits).map(([id, edit]) => {
    const b = BUILDINGS_BY_ID.get(id);
    if (!b || b.openPassage || !editable.has(id)) throw new Error(`当前版本无法编辑楼栋 ${id}`);
    return [id, validateEdit(edit, b)];
  }));
}

export function previewData(edits) {
  const landmarks = new Map();
  const districts = Object.fromEntries(Object.entries(FUCHENG.districts).map(([key, district]) => [key, {
    ...district,
    buildings: district.buildings.map((building) => {
      const edit = edits[building.id];
      if (!edit) return building;
      const { angle, length, width, height, name, x, z } = edit;
      const a = building.angle;
      const c = Math.cos(angle);
      const s = Math.sin(angle);
      const transform = ([px, pz]) => {
        const dx = px - building.center[0];
        const dz = pz - building.center[1];
        const u = (dx * Math.cos(a) + dz * Math.sin(a)) * length / building.length;
        const v = (-dx * Math.sin(a) + dz * Math.cos(a)) * width / building.width;
        return [x + u * c - v * s, z + u * s + v * c];
      };
      const polygon = building.polygon.map(transform);
      if (building.landmarkId) {
        const spot = landmarkMap.get(building.landmarkId);
        landmarks.set(spot.id, { ...spot, name, map: transform(spot.map), summary: edit.landmarkSummary });
      }
      return {
        ...building, center: [x, z], angle, length, width, height, name, polygon,
        note: edit.evidenceNote, evidence: { ...building.evidence, url: edit.evidenceUrl },
        areaMetres: area(polygon) * FUCHENG.metresPerUnit ** 2,
        footprints: building.footprints.map((poly) => poly.map(transform))
      };
    })
  }]));
  return { ...FUCHENG, districts, landmarks: FUCHENG.landmarks.map((spot) => landmarks.get(spot.id) ?? spot) };
}

export function hasGeometryEdit(b, edit) {
  return distance(b.center, [edit.x, edit.z]) > 1e-7 ||
    ['angle', 'length', 'width', 'height'].some((key) => Math.abs(edit[key] - b[key]) > 1e-7);
}
