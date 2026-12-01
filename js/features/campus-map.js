import { MathUtils, Color } from 'three';
import { FUCHENG_BOUNDS, JUNIOR_BOUNDS, JUNIOR_SITE, JUNIOR_TRACK, JUNIOR_LINK } from '../fucheng-districts.js';
import { FUCHENG, BUILDINGS_BY_ID } from '../campus-data.js';

const clamp = MathUtils.clamp;
const degToRad = MathUtils.degToRad;

function drawWalkways(ctx, transform, roads, paper) {
  ctx.strokeStyle = alphaColor(paper, 0.9);
  for (const road of roads) {
    ctx.lineWidth = Math.max(1, road.width * transform.s);
    traceMapPath(ctx, transform, road.pts);
    ctx.stroke();
  }
}

export function mapTransform(width, height, bounds) {
  const pad = 12;
  const w = bounds.xMax - bounds.xMin;
  const h = bounds.zMax - bounds.zMin;
  const s = Math.min((width - pad * 2) / w, (height - pad * 2) / h);
  const cx = (bounds.xMin + bounds.xMax) / 2;
  const cz = (bounds.zMin + bounds.zMax) / 2;
  return {
    s,
    px: (x) => width / 2 + (x - cx) * s,
    py: (z) => height / 2 + (z - cz) * s,
    xz: (x, y) => [cx + (x - width / 2) / s, cz + (y - height / 2) / s]
  };
}

export function drawCampusMap(canvas, {
  width, height, dpr, expanded, scope, site: SITE, landmarks: LANDMARKS, activeId,
  controls, camera, planColors, juniorPlanColors
}) {
  if (!width || !height) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const css = getComputedStyle(document.body);
  const ink = css.getPropertyValue('--ink').trim() || '#18261f';
  const accent = css.getPropertyValue('--accent').trim() || '#b34c31';
  const paper = css.getPropertyValue('--paper').trim() || '#f2e9da';
  const both = scope === 'both';
  const juniorOnly = scope === 'junior';
  const t = mapTransform(width, height, both ? FUCHENG_BOUNDS : juniorOnly ? JUNIOR_BOUNDS : SITE.bounds);

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = alphaColor(paper, 0.18);
  ctx.fillRect(0, 0, width, height);

  const grid = expanded ? 30 : 18;
  ctx.strokeStyle = alphaColor(ink, 0.06);
  ctx.lineWidth = 0.5;
  for (let x = 0; x < width; x += grid) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }
  for (let y = 0; y < height; y += grid) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  if (both || juniorOnly) {
    traceMapPath(ctx, t, JUNIOR_SITE.outline, true);
    ctx.fillStyle = alphaColor('#738d65', 0.21);
    ctx.fill();
    ctx.strokeStyle = alphaColor(ink, 0.38);
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#aa6c57';
    traceMapPath(ctx, t, JUNIOR_TRACK.outline, true);
    ctx.fill();
    ctx.fillStyle = '#92a489';
    traceMapPath(ctx, t, JUNIOR_SITE.field, true);
    ctx.fill();
    ctx.fillStyle = '#6a8f83';
    traceMapPath(ctx, t, JUNIOR_SITE.activityStrip, true);
    ctx.fill();
    ctx.fillStyle = '#dbccae';
    traceMapPath(ctx, t, JUNIOR_SITE.entrancePlaza, true);
    ctx.fill();
    ctx.fillStyle = '#a2957e';
    for (const building of FUCHENG.districts.junior.buildings) {
      for (const poly of building.footprints) {
        traceMapPath(ctx, t, poly, true);
        ctx.fill();
      }
    }
    drawWalkways(ctx, t, FUCHENG.districts.junior.roads, paper);
  }

  if (juniorOnly) {
    drawMapPins(ctx, t, juniorPlanColors, expanded, LANDMARKS, activeId);
    return;
  }

  // campus outline
  const outline = SITE.campusOutline;
  ctx.beginPath();
  outline.forEach(([x, z], i) => {
    if (i === 0) ctx.moveTo(t.px(x), t.py(z));
    else ctx.lineTo(t.px(x), t.py(z));
  });
  ctx.closePath();
  ctx.fillStyle = alphaColor('#738d65', 0.16);
  ctx.fill();
  ctx.strokeStyle = alphaColor(ink, 0.34);
  ctx.lineWidth = 0.8;
  ctx.stroke();

  // roads
  ctx.strokeStyle = alphaColor(paper, 0.86);
  for (const road of SITE.roads) {
    if (!road.pts || road.pts.length < 2) continue;
    ctx.lineWidth = road.class === 'service' ? 0.8 : 1.4;
    ctx.beginPath();
    road.pts.forEach(([x, z], i) => {
      if (i === 0) ctx.moveTo(t.px(x), t.py(z));
      else ctx.lineTo(t.px(x), t.py(z));
    });
    ctx.stroke();
  }

  drawWalkways(ctx, t, FUCHENG.districts.senior.roads, paper);

  // track
  ctx.save();
  ctx.translate(t.px(SITE.track.center[0]), t.py(SITE.track.center[1]));
  ctx.rotate(degToRad(SITE.track.angle));
  ctx.strokeStyle = alphaColor('#9d5a43', 0.82);
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.ellipse(0, 0, (SITE.track.size[1] / 2) * t.s, (SITE.track.size[0] / 2) * t.s, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = alphaColor(ink, 0.18);
  ctx.lineWidth = 0.6;
  ctx.beginPath();
  ctx.ellipse(0, 0, (SITE.track.size[1] / 2 - 2) * t.s, (SITE.track.size[0] / 2 - 2) * t.s, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // courts
  for (const court of SITE.courts) {
    ctx.save();
    ctx.translate(t.px(court.center[0]), t.py(court.center[1]));
    ctx.rotate(degToRad(court.angle));
    ctx.fillStyle = alphaColor(court.kind === 'volleyball' ? '#769064' : '#64838a', 0.6);
    ctx.fillRect(-court.size[0] * t.s / 2, -court.size[1] * t.s / 2, court.size[0] * t.s, court.size[1] * t.s);
    ctx.restore();
  }

  // 连廊走向与各栋地标并列，艺术楼用虚线标出估绘边界。
  for (const building of SITE.buildings) {
    const id = BUILDINGS_BY_ID.get(`senior:${building.id}`)?.landmarkId;
    const spot = LANDMARKS.find((item) => item.id === id);
    const active = spot?.id === activeId;
    const color = planColors[spot?.id];
    ctx.beginPath();
    building.poly.forEach(([x, z], i) => {
      if (i === 0) ctx.moveTo(t.px(x), t.py(z));
      else ctx.lineTo(t.px(x), t.py(z));
    });
    ctx.closePath();
    const historic = ['凤栖堂', '衍林堂'].includes(building.name);
    ctx.fillStyle = active ? accent : color ? alphaColor(color, 0.52)
      : historic ? alphaColor('#9d5b43', 0.5) : alphaColor(ink, 0.26);
    ctx.strokeStyle = active ? accent : color || alphaColor(ink, 0.32);
    ctx.lineWidth = active || color ? 1.05 : 0.5;
    if (building.source === 'imagery') ctx.setLineDash(expanded ? [4, 3] : [2, 2]);
    ctx.fill();
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // gates
  for (const gate of [SITE.northGate, SITE.southGate]) {
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(t.px(gate.p[0]), t.py(gate.p[1]), 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  if (both) {
    // Historical diagram, not a routable road.
    ctx.strokeStyle = '#a46642';
    ctx.lineWidth = Math.max(1.5, 1.4 * t.s);
    ctx.lineCap = 'round';
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(t.px(JUNIOR_LINK.from[0]), t.py(JUNIOR_LINK.from[1]));
    ctx.lineTo(t.px(JUNIOR_LINK.to[0]), t.py(JUNIOR_LINK.to[1]));
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.font = '600 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    mapLabel(ctx, '高中部', t.px(0), t.py(-16), '#274535', paper);
    mapLabel(ctx, '初中部', t.px(JUNIOR_SITE.center[0]), t.py(JUNIOR_SITE.center[1]), '#274535', paper);
    return;
  }

  // active point
  const active = LANDMARKS.find((spot) => spot.id === activeId);
  if (active) {
    const x = t.px(active.map[0]);
    const y = t.py(active.map[1]);
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(x, y, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = alphaColor(accent, 0.5);
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.arc(x, y, 6.5, 0, Math.PI * 2);
    ctx.stroke();
  }

  // view cone from current target toward the camera
  const tx = clamp(controls.target.x, SITE.bounds.xMin + 5, SITE.bounds.xMax - 5);
  const tz = clamp(controls.target.z, SITE.bounds.zMin + 5, SITE.bounds.zMax - 5);
  const angle = Math.atan2(camera.position.x - tx, camera.position.z - tz);
  const px = t.px(tx);
  const py = t.py(tz);
  ctx.fillStyle = alphaColor(accent, 0.1);
  ctx.beginPath();
  ctx.moveTo(px, py);
  ctx.arc(px, py, 25, angle - Math.PI / 2 - 0.44, angle - Math.PI / 2 + 0.44);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = alphaColor(accent, 0.75);
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(px, py);
  ctx.lineTo(px + Math.sin(angle) * 15, py + Math.cos(angle) * 15);
  ctx.stroke();
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(px, py, 2, 0, Math.PI * 2);
  ctx.fill();

  if (expanded) drawMapPins(ctx, t, planColors, true, LANDMARKS, activeId);
}

function drawMapPins(ctx, transform, colors, expanded, LANDMARKS, activeId) {
  ctx.font = '10px "DM Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const spot of LANDMARKS) {
    const color = colors[spot.id];
    if (!color) continue;
    const x = transform.px(spot.map[0]);
    const y = transform.py(spot.map[1]);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, expanded ? 10 : 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fffdf6';
    ctx.lineWidth = activeId === spot.id ? 2 : 1;
    ctx.stroke();
    if (expanded) {
      ctx.fillStyle = '#fff';
      ctx.fillText(spot.index, x, y + 0.4);
    }
  }
}

function traceMapPath(ctx, transform, points, closed = false) {
  ctx.beginPath();
  const [[x, z], ...rest] = points;
  ctx.moveTo(transform.px(x), transform.py(z));
  for (const [x, z] of rest) ctx.lineTo(transform.px(x), transform.py(z));
  if (closed) ctx.closePath();
}

function mapLabel(ctx, text, x, y, color, paper) {
  ctx.lineWidth = 5;
  ctx.strokeStyle = paper;
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function alphaColor(hex, alpha) {
  const color = new Color(hex);
  return `rgba(${Math.round(color.r * 255)}, ${Math.round(color.g * 255)}, ${Math.round(color.b * 255)}, ${alpha})`;
}
