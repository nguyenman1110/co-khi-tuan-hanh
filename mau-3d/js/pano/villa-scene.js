// Cảnh biệt thự hiện đại sân vườn bao quanh cổng (ban ngày).
// Cổng đặt ở gốc toạ độ; mặt đường +Z, sân và nhà phía −Z.
import * as THREE from 'three';
import { std, box, cyl, makeNoiseTexture } from './parts.js';
import { buildGate, setGateColor, disposeGroup } from '../gate-builder.js';
import { buildDetailFence } from './fence-detail.js';

function gridLines(cells, color) {
  return (ctx, size) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    const step = size / cells;
    for (let i = 0; i <= cells; i++) {
      ctx.beginPath();
      ctx.moveTo(i * step, 0);
      ctx.lineTo(i * step, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i * step);
      ctx.lineTo(size, i * step);
      ctx.stroke();
    }
  };
}

function planks(count, color) {
  return (ctx, size) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    for (let i = 0; i <= count; i++) {
      ctx.beginPath();
      ctx.moveTo(0, (i * size) / count);
      ctx.lineTo(size, (i * size) / count);
      ctx.stroke();
    }
  };
}

// Vật liệu có texture lặp theo kích thước thật (tileSize mét mỗi lần lặp).
function texMat(seed, base, variance, tileSize, w, d, draw, roughness = 0.9) {
  const map = makeNoiseTexture(seed, base, variance, { repeat: [w / tileSize, d / tileSize], draw });
  return new THREE.MeshStandardMaterial({ map, roughness, metalness: 0 });
}

function tree(parent, x, z, s, leafMats, trunkMat) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  cyl(g, 0.08 * s, 1.7 * s, trunkMat, 0, 0.85 * s, 0, 'y', 10);
  const blobs = [
    [0, 2.1, 0, 0.95],
    [0.45, 1.85, 0.2, 0.7],
    [-0.4, 1.95, -0.25, 0.75],
    [0.1, 2.55, -0.1, 0.62],
  ];
  blobs.forEach(([bx, by, bz, r], i) => {
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r * s, 1), leafMats[i % leafMats.length]);
    m.position.set(bx * s, by * s, bz * s);
    m.castShadow = true;
    m.receiveShadow = true;
    g.add(m);
  });
  parent.add(g);
}

function shrub(parent, x, z, r, mat, y0 = 0) {
  const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), mat);
  m.scale.set(1.2, 0.8, 1);
  m.position.set(x, y0 + r * 0.7, z);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
}

// fenceStyle: một kiểu trong FENCE_STYLES (hàng rào chi tiết 60 cm trên bệ đá) hoặc 'cu' (rào thanh đứng cao kiểu cũ).
// fenceH: cao hàng rào phía trên tường chân rào; baseH: cao tường / bệ chân rào; wallH: cao tường bao hai bên và phía sau.
export function buildVilla({ gateW, pillarOuter, colorHex, fenceStyle = 'qua-tram-2', fenceH = 1.0, baseH = 0.5, wallH = 1.9, hedgeSides = [-1, 1] }) {
  const g = new THREE.Group();
  g.name = 'canh-biet-thu';
  const XL = 12;
  let fences = [];
  let detailFences = [];
  const fenceGroup = new THREE.Group();
  fenceGroup.name = 'hang-rao-san';
  const wallGroup = new THREE.Group();
  wallGroup.name = 'tuong-bao';
  g.add(fenceGroup, wallGroup);
  let curColor = colorHex;

  const plaster = std('#efede7', 0.92, 0);
  const plasterShade = std('#e2dfd7', 0.92, 0);
  const fascia = std('#3a3e42', 0.7, 0.2);
  const glass = new THREE.MeshStandardMaterial({ color: '#2c3b44', metalness: 0.85, roughness: 0.08 });
  const clearGlass = new THREE.MeshStandardMaterial({
    color: '#d3e6ec', metalness: 0.1, roughness: 0.05, transparent: true, opacity: 0.28, depthWrite: false,
  });
  const blackFrame = std('#1c1f21', 0.5, 0.5);
  const satin = std('#a7adab', 0.3, 0.85);
  const trunk = std('#5b4635', 0.9, 0);
  const leaves = [std('#4f7a3c', 0.85, 0), std('#5f8d45', 0.85, 0), std('#3f6a33', 0.85, 0)];
  leaves.forEach((m) => (m.flatShading = true));
  const hedge = std('#3f6b35', 0.9, 0);
  hedge.flatShading = true;
  const stoneMat = texMat(42, [176, 180, 174], 30, 1.2, 1, 1, null, 0.93);
  const warmLight = new THREE.MeshStandardMaterial({ color: '#fff3d6', emissive: '#ffe1a0', emissiveIntensity: 0.6 });

  // ---------- Mặt đường, bó vỉa, vỉa hè ----------
  box(g, 60, 0.1, 9.6, texMat(7, [62, 64, 66], 22, 3, 60, 9.6), 0, -0.21, 8.2);
  for (let x = -27; x <= 27; x += 6) box(g, 3, 0.004, 0.14, std('#e8e6dc', 0.8, 0), x, -0.158, 8.2);
  box(g, 60, 0.18, 0.2, std('#cfcbc0', 0.9, 0), 0, -0.11, 3.3);
  box(g, 60, 0.1, 3.0, texMat(11, [192, 188, 178], 14, 1.2, 60, 3.0, gridLines(3, '#9c978c')), 0, -0.07, 1.8);

  // ---------- Ngưỡng cổng, sân, lối xe ----------
  box(g, pillarOuter * 2 + 0.3, 0.06, 0.7, std('#bdbab2', 0.85, 0), 0, -0.03, 0);
  box(g, 2 * XL, 0.1, 20, texMat(23, [88, 126, 66], 38, 2, 2 * XL, 20), 0, -0.08, -10.3);
  const drive = gateW + 0.8;
  box(g, drive, 0.1, 10.4, texMat(91, [158, 156, 150], 16, 2.4, drive, 10.4, gridLines(4, '#8d8a82')), 0, -0.05, -5.5);
  box(g, 6.4, 0.1, 0.9, texMat(92, [158, 156, 150], 16, 2.4, 6.4, 0.9, gridLines(4, '#8d8a82')), 1.6, -0.05, -10.75);
  for (const sx of [-1, 1]) box(g, 0.08, 0.06, 10.4, std('#d0ccc2', 0.85, 0), sx * (drive / 2 + 0.04), -0.01, -5.5);

  // ---------- Rào sắt + trụ đá hai bên cổng (dựng lại được khi đổi kiểu / chiều cao) ----------
  const span = XL - pillarOuter;
  const segLen = (span - 2 * 0.36) / 2;
  function rebuildFences(o = {}) {
    if (o.style) fenceStyle = o.style;
    if (o.fenceH != null) fenceH = o.fenceH;
    if (o.baseH != null) baseH = o.baseH;
    for (const c of [...fenceGroup.children]) {
      fenceGroup.remove(c);
      disposeGroup(c);
    }
    fences = [];
    detailFences = [];
    const pillarH = baseH + fenceH + 0.15;
    const smallPillar = (x) => {
      box(fenceGroup, 0.36, pillarH, 0.36, stoneMat, x, pillarH / 2, 0);
      box(fenceGroup, 0.44, 0.07, 0.44, stoneMat, x, pillarH + 0.035, 0);
    };
    for (const sx of [-1, 1]) {
      if (fenceStyle !== 'cu') {
        // Hàng rào chi tiết: một đoạn liền từ trụ cổng tới tường bao
        const run = span - 0.1;
        const panels = Math.max(2, Math.round(run / 1.9));
        const f = buildDetailFence({ style: fenceStyle, panels, panelW: run / panels, h: fenceH, baseH }, curColor);
        f.group.position.set(sx * (pillarOuter + 0.05 + run / 2), 0, 0);
        fenceGroup.add(f.group);
        fences.push(f.group);
        detailFences.push({ side: sx, api: f });
      } else {
        let cursor = pillarOuter;
        for (let k = 0; k < 2; k++) {
          const panels = Math.max(2, Math.round(segLen / 1.9));
          const { group: fence } = buildGate(
            { kind: 'fence', w: segLen, h: fenceH, baseH, panels, bars: { dir: 'v', spacing: 0.11, size: 0.02 }, finial: 'none', ornament: 'none', cnc: null },
            curColor,
          );
          fence.position.set(sx * (cursor + segLen / 2), 0, 0);
          fenceGroup.add(fence);
          fences.push(fence);
          cursor += segLen;
          smallPillar(sx * (cursor + 0.18));
          cursor += 0.36;
        }
      }
      if (hedgeSides.includes(sx)) for (let x = pillarOuter + 0.7; x < XL - 0.6; x += 0.85) shrub(fenceGroup, sx * x, -0.75, 0.38 + 0.06 * Math.sin(x * 3), hedge);
    }
  }
  rebuildFences();

  // ---------- Tường bao hai bên + phía sau (chiều cao chỉnh được) ----------
  function rebuildWalls(h = wallH) {
    wallH = h;
    for (const c of [...wallGroup.children]) {
      wallGroup.remove(c);
      c.geometry?.dispose();
    }
    for (const sx of [-1, 1]) {
      box(wallGroup, 0.2, wallH, 20.2, plaster, sx * (XL + 0.1), wallH / 2, -10.2);
      box(wallGroup, 0.26, 0.06, 20.2, plasterShade, sx * (XL + 0.1), wallH + 0.03, -10.2);
    }
    box(wallGroup, 2 * XL + 0.4, wallH, 0.2, plaster, 0, wallH / 2, -20.4);
  }
  rebuildWalls();

  // ---------- Nhà 2 tầng hiện đại ----------
  const hx = 0.8;
  const front = -11.2;
  box(g, 12.4, 0.3, 8.2, std('#c9c6bd', 0.9, 0), hx, 0.12, -15);
  box(g, 12, 3.2, 7.6, plaster, hx, 0.27 + 1.6, -15);
  // kính tầng trệt
  box(g, 6.8, 2.7, 0.06, glass, hx - 2.2, 0.27 + 1.45, front + 0.01);
  for (let i = 0; i <= 5; i++) box(g, 0.05, 2.7, 0.09, blackFrame, hx - 5.6 + i * 1.36, 0.27 + 1.45, front + 0.03);
  for (const y of [0.27 + 0.1, 0.27 + 2.8]) box(g, 6.9, 0.06, 0.09, blackFrame, hx - 2.2, y, front + 0.03);
  // cửa chính gỗ + tay nắm dài
  const wood = texMat(57, [150, 106, 70], 18, 1.2, 1, 1, planks(10, '#6b4a2d55'), 0.7);
  box(g, 1.3, 2.7, 0.08, wood, hx + 2.9, 0.27 + 1.35, front + 0.02);
  cyl(g, 0.012, 0.9, satin, hx + 2.42, 0.27 + 1.2, front + 0.1, 'y', 12);
  box(g, 2.4, 0.15, 0.9, std('#bdbab2', 0.85, 0), hx + 2.9, 0.07, front + 0.45);
  for (const dx of [-0.85, 0.85]) box(g, 0.1, 0.22, 0.06, warmLight, hx + 2.9 + dx, 0.27 + 2.2, front + 0.04);
  // tường ốp đá
  box(g, 1.3, 6.6, 0.4, stoneMat, hx + 5.35, 0.27 + 3.3, front + 0.1);
  // tầng lầu đua ra
  const up = front + 0.3;
  box(g, 12.6, 3.1, 8.6, plaster, hx, 0.27 + 3.2 + 1.55, -15.2);
  box(g, 6.6, 3.1, 0.06, texMat(58, [150, 106, 70], 18, 1.2, 6.6, 3.1, planks(12, '#6b4a2d55'), 0.7), hx + 1.6, 0.27 + 3.2 + 1.55, up + 0.03);
  box(g, 4.2, 1.9, 0.05, glass, hx - 3.6, 0.27 + 3.2 + 1.4, up + 0.03);
  for (let i = 0; i <= 3; i++) box(g, 0.05, 1.9, 0.08, blackFrame, hx - 5.7 + i * 1.4, 0.27 + 3.2 + 1.4, up + 0.05);
  box(g, 4.3, 0.06, 0.08, blackFrame, hx - 3.6, 0.27 + 3.2 + 2.35, up + 0.05);
  // ban công kính
  const by = 0.27 + 3.2;
  box(g, 4.8, 0.18, 1.5, plasterShade, hx - 3.6, by + 0.09, up + 0.75);
  box(g, 4.8, 1.0, 0.02, clearGlass, hx - 3.6, by + 0.68, up + 1.48);
  for (const sx of [-1, 1]) box(g, 0.02, 1.0, 1.5, clearGlass, hx - 3.6 + sx * 2.39, by + 0.68, up + 0.75);
  box(g, 4.84, 0.04, 0.05, satin, hx - 3.6, by + 1.2, up + 1.48);
  for (let i = 0; i < 4; i++) cyl(g, 0.05, 0.01, warmLight, hx - 5.1 + i * 1.0, by - 0.005, up + 0.7, 'y', 16);
  // mái bằng
  box(g, 13.4, 0.3, 9.4, fascia, hx, 0.27 + 3.2 + 3.1 + 0.15, -15.2);

  // ---------- Cây xanh ----------
  tree(g, -6.6, -4.6, 1.1, leaves, trunk);
  tree(g, 7.2, -3.9, 1.0, leaves, trunk);
  tree(g, -9.6, -13.2, 1.3, leaves, trunk);
  tree(g, 10.0, -12.8, 1.2, leaves, trunk);
  for (const sx of [-1, 1]) {
    box(g, 1.1, 0.06, 1.1, std('#8b8578', 0.9, 0), sx * 10.6, -0.03, 2.0);
    tree(g, sx * 10.6, 2.0, 0.95, leaves, trunk);
  }
  // bồn cây trước nhà
  for (const x of [hx - 5.0, hx - 7.0]) {
    box(g, 1.6, 0.45, 0.6, std('#d8d5cc', 0.9, 0), x, 0.225, front + 0.7);
    for (const dx of [-0.45, 0, 0.45]) shrub(g, x + dx, front + 0.7, 0.28, hedge, 0.35);
  }

  function setColor(hex) {
    curColor = hex;
    fences.forEach((f) => setGateColor(f, hex));
  }

  return {
    group: g,
    setColor,
    rebuildFences,
    rebuildWalls,
    get detailFences() {
      return detailFences;
    },
  };
}
