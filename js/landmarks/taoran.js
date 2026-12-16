/**
 * 府城校区 · 陶然亭（校园亭子，位于一号教学楼与北门之间的思园）。
 *
 * 局部坐标：+z 为亭子正面（亭额、对联与台阶一侧），+x 为面宽，y 向上，地面 y=0。
 * 尺度单位：米，最后调用 finalize() 缩放到场景单位（0.5）。
 *
 * 形制依据：
 *   - 2023-10-27 校友实拍（美篇《母校恩重，同窗情深》，图片 GPS 约 19.99878 N, 110.34237 E）；
 *   - 海南中学官网《学校简介》中的陶然亭照片；
 *   - 微信公众号转载的海南中学校园网《海南中学的校园文化景观》（2013-10-28）：
 *     陶然亭在海中大门东侧陶行知像旁，是当时校园里唯一的一座亭子，悬两幅对联；
 *     其一为「在践行中思考意义，于求学里陶冶情操」。
 *   - 2023 年照片正面柱上可辨的另一幅对联：
 *     自古無邪以養正氣 / 迄今有心而育真人；亭额由右至左书「陶然亭」。
 *
 * 写意范围：柱距、檐口与亭身高度按 2023 年照片比例推演，非测绘；亭额、
 * 对联的书法笔形与匾牌尺寸均为近似。位置（TAORAN_LOCATION）取照片 GPS，
 * 可能与亭心相差数米，待实测校正。
 */
import * as THREE from 'three';
import {
  addBox, addBall, addCylinder, addTube, addQuadSurface, makePalette, finalize
} from './parts.js';

const PLATFORM_HALF = 2.25;
const PLATFORM_H = 0.32;
const COL = 1.46;
const COL_TOP = 3.34;
const EAVE_HALF = 2.55;
const EAVE_Y = 3.72;
const ROOF_H = 1.22;
const UPTURN = 0.24;
const ROOF_POWER = 1.42;

function canvasTexture(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  draw(ctx, width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function plaqueTexture() {
  return canvasTexture(768, 220, (g, w, h) => {
    g.fillStyle = '#1c1712';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#b7924e';
    g.lineWidth = 8;
    g.strokeRect(12, 12, w - 24, h - 24);
    g.strokeStyle = 'rgba(183,146,78,.45)';
    g.lineWidth = 2;
    g.strokeRect(26, 26, w - 52, h - 52);
    g.fillStyle = '#e3c37d';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = '700 138px "Kaiti SC", "STKaiti", "Songti SC", "STSong", serif';
    // 照片中匾额自右向左读作「陶然亭」，画面从左侧起写作「亭然陶」。
    [...'亭然陶'].forEach((character, index) => {
      g.fillText(character, 265 + index * 142, h / 2 + 10);
    });
    // 左侧题款只保留一个小形制，不臆写人名。
    g.fillStyle = 'rgba(227,195,125,.8)';
    g.font = '500 34px "Kaiti SC", "STKaiti", serif';
    g.fillText('题', 96, 96);
    g.fillText('记', 96, 138);
    g.fillStyle = '#9d2f27';
    g.fillRect(78, 154, 36, 28);
  });
}

function coupletTexture(text) {
  return canvasTexture(128, 760, (g, w, h) => {
    g.fillStyle = '#8f261f';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#d4ae66';
    g.lineWidth = 5;
    g.strokeRect(7, 7, w - 14, h - 14);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = '#f1d697';
    g.font = '700 83px "Kaiti SC", "STKaiti", "Songti SC", "STSong", serif';
    [...text].forEach((character, index) => {
      g.fillText(character, w / 2, 66 + index * 88);
    });
  });
}

/** 曲面四坡攒尖顶：每面从檐口收向顶部，翼角起翘；材质沿用校园绿瓦。 */
function roofPoint(u, v, side, front) {
  const vv = Math.max(v, 0.028);
  const radius = EAVE_HALF * vv;
  const y = EAVE_Y + ROOF_H * Math.pow(1 - vv, ROOF_POWER)
    + UPTURN * Math.pow(Math.abs(u), 6) * Math.pow(vv, 3);
  return front
    ? [u * radius, y, side * radius]
    : [side * radius, y, u * radius];
}

function addRoof(group, mats) {
  for (const side of [-1, 1]) {
    addQuadSurface(group, mats.greenRoof, (u, v) => roofPoint(u * 2 - 1, v, side, true), 26, 12);
    addQuadSurface(group, mats.greenRoof, (u, v) => roofPoint(u * 2 - 1, v, side, false), 26, 12);
  }
  // 檐口白边与绿色瓦沿
  for (const side of [-1, 1]) {
    const edge = [];
    const tileEdge = [];
    for (let i = 0; i <= 20; i += 1) {
      const u = (i / 20) * 2 - 1;
      const [x, y, z] = roofPoint(u, 1, side, true);
      edge.push([x, y - 0.03, z]);
      tileEdge.push([x, y + 0.055, z + side * 0.025]);
    }
    addTube(group, mats.white, edge, 0.06, 36, 6);
    addTube(group, mats.roofEdge, tileEdge, 0.045, 36, 6);
    const sideEdge = [];
    const sideTileEdge = [];
    for (let i = 0; i <= 20; i += 1) {
      const u = (i / 20) * 2 - 1;
      const [x, y, z] = roofPoint(u, 1, side, false);
      sideEdge.push([x, y - 0.03, z]);
      sideTileEdge.push([x + side * 0.025, y + 0.055, z]);
    }
    addTube(group, mats.white, sideEdge, 0.06, 36, 6);
    addTube(group, mats.roofEdge, sideTileEdge, 0.045, 36, 6);
  }

  // 四条戗脊与翘角
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const ridge = [];
      for (const v of [0.04, 0.2, 0.4, 0.62, 0.82, 1]) {
        const [x, y, z] = roofPoint(sx, v, sz, true);
        ridge.push([x, y + 0.045, z]);
      }
      addTube(group, mats.roofEdge, ridge, 0.06, 24, 6);
      const corner = roofPoint(sx, 1, sz, true);
      const tip = [
        [corner[0], corner[1] + 0.04, corner[2]],
        [corner[0] + sx * 0.16, corner[1] + 0.16, corner[2] + sz * 0.16],
        [corner[0] + sx * 0.30, corner[1] + 0.38, corner[2] + sz * 0.30],
        [corner[0] + sx * 0.38, corner[1] + 0.62, corner[2] + sz * 0.38]
      ];
      addTube(group, mats.roofEdge, tip, 0.055, 18, 6);
      addBall(group, mats.gold, [tip.at(-1)[0], tip.at(-1)[1] + 0.02, tip.at(-1)[2]], [0.05, 0.05, 0.05], 0);
    }
  }

  // 顶部宝瓶与小刹
  const top = EAVE_Y + ROOF_H;
  addCylinder(group, mats.roofRidge, [0, top + 0.07, 0], 0.18, 0.24, 0.14, 12);
  addCylinder(group, mats.gold, [0, top + 0.17, 0], 0.15, 0.16, 0.06, 12);
  addCylinder(group, mats.roofRidge, [0, top + 0.35, 0], 0.11, 0.17, 0.32, 12);
  addCylinder(group, mats.gold, [0, top + 0.53, 0], 0.15, 0.13, 0.06, 12);
  addCylinder(group, mats.roofRidge, [0, top + 0.73, 0], 0.035, 0.11, 0.34, 10);
  addBall(group, mats.gold, [0, top + 0.93, 0], [0.065, 0.09, 0.065], 0);
}

function addBench(group, mats, side) {
  const x = side * 1.34;
  const backX = side * 1.53;
  // 坐板
  addBox(group, mats.red, [x, PLATFORM_H + 0.44, 0], [0.46, 0.09, 1.62]);
  // 靠背横板与两端立柱
  addBox(group, mats.red, [backX, PLATFORM_H + 0.84, 0], [0.08, 0.42, 1.62]);
  addBox(group, mats.red, [backX, PLATFORM_H + 0.64, 0], [0.09, 0.08, 1.66]);
  addBox(group, mats.red, [backX, PLATFORM_H + 1.04, 0], [0.1, 0.09, 1.66]);
  for (const z of [-0.74, 0, 0.74]) {
    addBox(group, mats.red, [x - side * 0.18, PLATFORM_H + 0.23, z], [0.09, 0.46, 0.09]);
  }
  for (const z of [-0.72, 0.72]) {
    addBox(group, mats.red, [backX, PLATFORM_H + 0.53, z], [0.1, 0.42, 0.1]);
  }
  // 扶手的水平杆
  for (const z of [-0.72, 0.72]) {
    addBox(group, mats.red, [side * 1.43, PLATFORM_H + 0.64, z], [0.46, 0.07, 0.07]);
  }
}

function addPillarPanel(group, M, map, x, z) {
  const material = M.signMaterial(map);
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 1.22), material);
  panel.position.set(x, 1.78, z);
  group.add(panel);
}

export function build({ M } = {}) {
  if (!M) throw new Error('taoran.js: build 需要 M（材质库）');
  const mats = makePalette(M);
  const group = new THREE.Group();
  group.name = 'taoran';

  /* 台基、铺地与台阶 ------------------------------------------------ */
  addBox(group, mats.stoneLight, [0, PLATFORM_H / 2, 0], [PLATFORM_HALF * 2, PLATFORM_H, PLATFORM_HALF * 2]);
  addBox(group, mats.paving, [0, 0.035, 0], [5.25, 0.07, 5.25]);
  addBox(group, mats.darkStone, [0, PLATFORM_H + 0.015, 0], [PLATFORM_HALF * 2 - 0.14, 0.03, PLATFORM_HALF * 2 - 0.14]);
  for (let i = 0; i < 3; i += 1) {
    const top = 0.24 - i * 0.1;
    addBox(group, mats.stoneLight, [0, top / 2, PLATFORM_HALF + 0.16 + i * 0.32],
      [2.5 - i * 0.2, top, 0.32]);
  }
  // 台基四角的浅色压边
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      addBox(group, mats.stoneLight, [sx * PLATFORM_HALF, PLATFORM_H + 0.02, sz * PLATFORM_HALF],
        [0.24, 0.08, 0.24]);
    }
  }

  /* 柱、柱础与额枋 ------------------------------------------------ */
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      addBox(group, mats.stoneLight, [sx * COL, PLATFORM_H + 0.09, sz * COL], [0.42, 0.18, 0.42]);
      addCylinder(group, mats.granite, [sx * COL, PLATFORM_H + 0.22, sz * COL], 0.18, 0.21, 0.12, 14);
      addCylinder(group, mats.red, [sx * COL, (PLATFORM_H + 0.26 + COL_TOP) / 2, sz * COL],
        0.135, 0.155, COL_TOP - (PLATFORM_H + 0.26), 16);
      addCylinder(group, mats.gold, [sx * COL, COL_TOP - 0.34, sz * COL], 0.15, 0.15, 0.05, 16);
      addCylinder(group, mats.gold, [sx * COL, PLATFORM_H + 0.36, sz * COL], 0.15, 0.15, 0.05, 16);
    }
  }
  // 四面额枋 + 金线
  for (const side of [-1, 1]) {
    addBox(group, mats.red, [0, COL_TOP + 0.05, side * COL], [COL * 2 + 0.34, 0.3, 0.23]);
    addBox(group, mats.red, [side * COL, COL_TOP + 0.05, 0], [0.23, 0.3, COL * 2 + 0.34]);
    addBox(group, mats.gold, [0, COL_TOP + 0.205, side * (COL + 0.1)], [COL * 2 + 0.22, 0.03, 0.03]);
    addBox(group, mats.gold, [side * (COL + 0.1), COL_TOP + 0.205, 0], [0.03, 0.03, COL * 2 + 0.22]);
  }
  // 雀替式金色角饰与梁下托木
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      addBox(group, mats.gold, [sx * (COL - 0.17), COL_TOP - 0.22, sz * COL], [0.3, 0.18, 0.12]);
      addBox(group, mats.gold, [sx * COL, COL_TOP - 0.22, sz * (COL - 0.17)], [0.12, 0.18, 0.3]);
    }
  }
  // 廊下顶棚与井字梁
  addBox(group, mats.white, [0, COL_TOP + 0.26, 0], [COL * 2 + 0.1, 0.07, COL * 2 + 0.1]);
  addBox(group, mats.red, [0, COL_TOP + 0.19, 0], [0.16, 0.12, COL * 2 + 0.1]);
  addBox(group, mats.red, [0, COL_TOP + 0.19, 0], [COL * 2 + 0.1, 0.12, 0.16]);

  /* 屋顶 ------------------------------------------------------------ */
  addRoof(group, mats);

  /* 亭额与对联 ------------------------------------------------------ */
  addBox(group, mats.darkWood, [0, 3.0, COL + 0.06], [1.4, 0.46, 0.06]);
  const plaque = new THREE.Mesh(new THREE.PlaneGeometry(1.36, 0.38), M.signMaterial(plaqueTexture()));
  plaque.position.set(0, 3.0, COL + 0.1);
  group.add(plaque);
  addPillarPanel(group, M, coupletTexture('迄今有心而育真人'), -COL, COL + 0.143);
  addPillarPanel(group, M, coupletTexture('自古無邪以養正氣'), COL, COL + 0.143);

  /* 亭内坐凳与庭院植物 -------------------------------------------- */
  addBench(group, mats, -1);
  addBench(group, mats, 1);

  // 亭后白色观赏石（低面数不规则石形，避免圆形球体像云）
  const rockGeometry = new THREE.DodecahedronGeometry(1, 0);
  const rock = (x, y, z, sx, sy, sz, ry) => {
    const mesh = new THREE.Mesh(rockGeometry, mats.stoneLight);
    mesh.position.set(x, y, z);
    mesh.scale.set(sx, sy, sz);
    mesh.rotation.y = ry;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  };
  rock(0.7, 0.55, -2.95, 0.62, 0.7, 0.48, 0.4);
  rock(0.05, 0.36, -3.15, 0.38, 0.4, 0.34, 1.1);
  // 台基外沿的低矮灌木
  for (const [x, z, s] of [
    [-2.7, -2.55, 0.48], [2.7, -2.55, 0.52], [-2.7, 2.0, 0.4], [2.7, 2.0, 0.42],
    [-1.5, 3.05, 0.34], [1.5, 3.05, 0.32]
  ]) {
    addBall(group, mats.leaf, [x, 0.34, z], [s, 0.35, s], 1);
  }

  return finalize(group);
}
