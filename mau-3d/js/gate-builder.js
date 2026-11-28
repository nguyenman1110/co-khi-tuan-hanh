// Biến thông số mẫu (data/models.js) thành mô hình 3D. Đơn vị: mét.
// Mặt trước của cổng hướng về +Z, chiều rộng dọc trục X, mặt đất ở y = 0.
import * as THREE from 'three';
import { buildPanoGate } from './pano/pano-gate.js';
import { buildDetailFence } from './pano/fence-detail.js';
import { buildSwingSeat, buildPergola, buildBalcony } from './pano/extras.js';
import { buildHammock } from './pano/hammock.js';
import { buildGarden, buildLivingRoom } from './pano/spaces.js';
import { buildVilla } from './pano/villa-scene.js';

const T = 0.05; // bề dày khung cánh
const FRAME_D = 0.045; // độ sâu khung cánh

function box(w, h, d, mat, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function shadowed(mesh) {
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

// ---------- Đầu thanh ----------
// Trả về { object, height }: object gốc ở chân đầu thanh (y = 0).
function makeFinial(kind, mat, scale = 1) {
  const g = new THREE.Group();
  let height = 0;
  if (kind === 'spear') {
    const cone = shadowed(new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.11, 4), mat));
    cone.rotation.y = Math.PI / 4;
    cone.position.y = 0.055 + 0.012;
    const collar = box(0.036, 0.024, 0.036, mat, 0, 0.012, 0);
    g.add(collar, cone);
    height = 0.122;
  } else if (kind === 'ball') {
    const ball = shadowed(new THREE.Mesh(new THREE.SphereGeometry(0.03, 16, 12), mat));
    ball.position.y = 0.03;
    g.add(ball);
    height = 0.06;
  } else if (kind === 'flower') {
    const core = shadowed(new THREE.Mesh(new THREE.SphereGeometry(0.017, 12, 10), mat));
    core.position.y = 0.05;
    g.add(core);
    const petalGeo = new THREE.SphereGeometry(0.012, 8, 6);
    for (let k = 0; k < 6; k++) {
      const pivot = new THREE.Group();
      pivot.position.y = 0.025;
      pivot.rotation.y = (k / 6) * Math.PI * 2;
      const tilt = new THREE.Group();
      tilt.rotation.z = 0.55;
      const petal = shadowed(new THREE.Mesh(petalGeo, mat));
      petal.scale.set(1, 3.2, 1);
      petal.position.y = 0.036;
      tilt.add(petal);
      pivot.add(tilt);
      g.add(pivot);
    }
    height = 0.08;
  }
  g.scale.setScalar(scale);
  return { object: g, height: height * scale };
}

// ---------- Hoa văn uốn ----------
function spiralTube(mat, cx, cy, r0, mirrorX, flipY, turns = 1.2) {
  const pts = [];
  const steps = 28;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const ang = Math.PI + t * turns * Math.PI * 2;
    const r = r0 * (1 - 0.8 * t);
    let dx = Math.cos(ang) * r;
    let dy = Math.sin(ang) * r;
    if (mirrorX) dx = -dx;
    if (flipY) dy = -dy;
    pts.push(new THREE.Vector3(cx + dx, cy + dy, 0));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  return shadowed(new THREE.Mesh(new THREE.TubeGeometry(curve, 48, 0.0075, 6, false), mat));
}

function ringTube(mat, cx, cy, r) {
  const m = shadowed(new THREE.Mesh(new THREE.TorusGeometry(r, 0.0065, 6, 28), mat));
  m.position.set(cx, cy, 0);
  return m;
}

// ---------- Tấm CNC ----------
function ellipsePts(cx, cy, rx, ry, rot, n = 22) {
  const pts = [];
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const x = Math.cos(a) * rx;
    const y = Math.sin(a) * ry;
    pts.push(new THREE.Vector2(cx + x * c - y * s, cy + x * s + y * c));
  }
  return pts;
}

function pillPts(cx, cy, width, length, n = 8) {
  const r = width / 2;
  const hl = Math.max(0, length / 2 - r);
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI;
    pts.push(new THREE.Vector2(cx + Math.cos(a) * r, cy + hl + Math.sin(a) * r));
  }
  for (let i = 0; i <= n; i++) {
    const a = Math.PI + (i / n) * Math.PI;
    pts.push(new THREE.Vector2(cx + Math.cos(a) * r, cy - hl + Math.sin(a) * r));
  }
  return pts;
}

function diamondPts(cx, cy, r) {
  return [
    new THREE.Vector2(cx, cy + r),
    new THREE.Vector2(cx - r, cy),
    new THREE.Vector2(cx, cy - r),
    new THREE.Vector2(cx + r, cy),
  ];
}

function cncPlate(mat, iw, ih, pattern) {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(iw, 0);
  shape.lineTo(iw, ih);
  shape.lineTo(0, ih);
  shape.closePath();

  const margin = 0.07;
  const addHole = (pts) => shape.holes.push(new THREE.Path(pts));

  if (pattern === 'leaf' || pattern === 'geo') {
    const cell = pattern === 'leaf' ? 0.2 : 0.17;
    const cols = Math.max(1, Math.floor((iw - 2 * margin) / cell));
    const rows = Math.max(1, Math.floor((ih - 2 * margin) / cell));
    const ox = (iw - cols * cell) / 2 + cell / 2;
    const oy = (ih - rows * cell) / 2 + cell / 2;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const cx = ox + c * cell;
        const cy = oy + r * cell;
        if (pattern === 'leaf') {
          const rot = (r + c) % 2 === 0 ? Math.PI / 4 : -Math.PI / 4;
          addHole(ellipsePts(cx, cy, cell * 0.42, cell * 0.15, rot));
        } else {
          addHole(diamondPts(cx, cy, cell * 0.36));
        }
      }
    }
  } else if (pattern === 'wave') {
    const spacing = 0.085;
    const cols = Math.max(1, Math.floor((iw - 2 * margin) / spacing));
    const ox = (iw - (cols - 1) * spacing) / 2;
    for (let c = 0; c < cols; c++) {
      const len = ih * (0.42 + 0.28 * Math.abs(Math.sin(c * 0.55)));
      const cy = ih / 2 + 0.1 * Math.sin(c * 0.55 + 0.6);
      const clamped = Math.min(len, ih - 2 * margin);
      addHole(pillPts(ox + c * spacing, Math.min(Math.max(cy, margin + clamped / 2), ih - margin - clamped / 2), 0.032, clamped));
    }
  }

  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.012, bevelEnabled: false, curveSegments: 6 });
  const mesh = shadowed(new THREE.Mesh(geo, mat));
  mesh.position.z = -0.006;
  return mesh;
}

// ---------- Một cánh / một tấm ----------
// Gốc của nhóm ở góc trái-dưới: x ∈ [0, W], y ∈ [0, H].
function buildLeaf(ctx, W, H, p) {
  const { metal } = ctx;
  const g = new THREE.Group();

  g.add(box(W, T, FRAME_D, metal, W / 2, T / 2, 0));
  g.add(box(W, T, FRAME_D, metal, W / 2, H - T / 2, 0));
  g.add(box(T, H - 2 * T, FRAME_D, metal, T / 2, H / 2, 0));
  g.add(box(T, H - 2 * T, FRAME_D, metal, W - T / 2, H / 2, 0));

  const ix0 = T;
  const iy0 = T;
  const iw = W - 2 * T;
  const ih = H - 2 * T;
  const bars = p.bars || { dir: 'v', spacing: 0.13 };
  const size = bars.size ?? 0.02;
  const finialKind = p.finial && p.finial !== 'none' ? p.finial : null;

  if (p.cnc) {
    const plate = cncPlate(metal, iw, ih, p.cnc);
    plate.position.x = ix0;
    plate.position.y = iy0;
    g.add(plate);
    if (finialKind) addStileFinials(g, ctx, finialKind, W, H);
    return g;
  }

  const verticalXs = [];
  let cellW = 0;
  if (bars.dir === 'v' || bars.dir === 'grid') {
    const n = Math.max(1, Math.round(iw / bars.spacing) - 1);
    cellW = iw / (n + 1);
    for (let i = 1; i <= n; i++) verticalXs.push(ix0 + cellW * i);
  }

  const useBarFinials = bars.dir === 'v' && finialKind;

  // thanh đứng
  const barTop = useBarFinials ? H + 0.03 : H - T;
  for (const x of verticalXs) {
    const len = barTop - iy0;
    g.add(box(size, len, size, metal, x, iy0 + len / 2, 0));
    if (useBarFinials) {
      const f = makeFinial(finialKind, metal, 1).object;
      f.position.set(x, barTop, 0);
      g.add(f);
    }
  }

  // thanh ngang
  if (bars.dir === 'h' || bars.dir === 'grid') {
    const n = Math.max(1, Math.round(ih / bars.spacing) - 1);
    const s = ih / (n + 1);
    const th = bars.dir === 'h' ? size * 1.5 : size;
    for (let i = 1; i <= n; i++) {
      g.add(box(iw, th, bars.dir === 'h' ? 0.03 : size, metal, ix0 + iw / 2, iy0 + s * i, 0));
    }
  }

  // hoa văn
  if (bars.dir === 'v' && p.ornament && p.ornament !== 'none') {
    const edges = [ix0, ...verticalXs, ix0 + iw];
    const r0 = Math.min(cellW / 2 - size / 2 - 0.002, 0.12);
    for (let i = 0; i < edges.length - 1; i++) {
      const cx = (edges[i] + edges[i + 1]) / 2;
      if (p.ornament === 'scroll') {
        const upper = iy0 + ih * 0.8;
        const lower = iy0 + ih * 0.2;
        g.add(spiralTube(metal, cx, upper, r0, i % 2 === 1, false));
        g.add(spiralTube(metal, cx, lower, r0, i % 2 === 1, true));
      } else if (p.ornament === 'circle') {
        g.add(ringTube(metal, cx, iy0 + ih * 0.8, r0 * 0.85));
        g.add(ringTube(metal, cx, iy0 + ih * 0.2, r0 * 0.85));
      }
    }
  }

  // đầu thanh trên trụ khung khi không có thanh đứng
  if (finialKind && !useBarFinials) addStileFinials(g, ctx, finialKind, W, H);

  return g;
}

function addStileFinials(g, ctx, kind, W, H) {
  for (const x of [T / 2, W - T / 2]) {
    const f = makeFinial(kind, ctx.metal, 1.1).object;
    f.position.set(x, H, 0);
    g.add(f);
  }
}

// ---------- Trụ xi măng ----------
function pillar(ctx, x, height) {
  const { concrete, lamp } = ctx;
  const g = new THREE.Group();
  g.add(box(0.46, 0.18, 0.46, concrete, 0, 0.09, 0));
  g.add(box(0.4, height - 0.18, 0.4, concrete, 0, 0.18 + (height - 0.18) / 2, 0));
  g.add(box(0.5, 0.07, 0.5, concrete, 0, height + 0.035, 0));
  g.add(box(0.34, 0.05, 0.34, concrete, 0, height + 0.095, 0));
  const ball = shadowed(new THREE.Mesh(new THREE.SphereGeometry(0.11, 20, 14), lamp));
  ball.position.y = height + 0.12 + 0.1;
  g.add(ball);
  g.position.x = x;
  return g;
}

// ---------- Các loại công trình ----------
// Cổng mở quay vào sân: 2 cánh (mỗi bên 1 cánh) hoặc 4 cánh (mỗi bên 2 cánh gập đôi rồi quay vào sân).
// Bên phải là bản soi gương của bên trái (scale.x = −1) nên chuyển động hai bên đối xứng.
function buildSwing(ctx, p) {
  const { w, h } = p;
  const group = new THREE.Group();
  const clearance = 0.08;
  const leafH = h - clearance;
  const gap = 0.02; // khe giữa hai cánh gặp nhau
  const edge = 0.012; // khe cánh – trụ
  const joint = 0.012; // khe bản lề gập giữa hai cánh một bên
  const four = p.leaves === 4;
  const halfW = w / 2 - gap / 2 - edge;
  const leafW = four ? (halfW - joint) / 2 : halfW;

  group.add(pillar(ctx, -(w / 2 + 0.2), h + 0.55));
  group.add(pillar(ctx, w / 2 + 0.2, h + 0.55));

  const sides = [];
  for (const dir of [1, -1]) {
    const side = new THREE.Group();
    side.scale.x = dir;
    group.add(side);
    const outer = new THREE.Group(); // trục bản lề trụ
    outer.position.set(-w / 2 + edge, 0, 0);
    side.add(outer);
    const a = buildLeaf(ctx, leafW, leafH, p);
    a.position.set(0, clearance, 0);
    outer.add(a);
    let fold = null;
    if (four) {
      fold = new THREE.Group(); // trục bản lề gập, lùi nhẹ về phía sân
      fold.position.set(leafW + joint / 2, 0, -0.032);
      outer.add(fold);
      const b = buildLeaf(ctx, leafW, leafH, p);
      b.position.set(joint / 2, clearance, 0.032);
      fold.add(b);
    }
    // cối bản lề
    for (const y of [clearance + 0.25, h - 0.25]) {
      const hinge = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.12, 12), ctx.metal));
      hinge.position.set(-w / 2 + edge - 0.006, y, -0.03);
      side.add(hinge);
      if (four) {
        const fh = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.1, 12), ctx.metal));
        fh.position.set(leafW + joint / 2, y, -0.032);
        outer.add(fh);
      }
    }
    sides.push({ outer, fold });
  }

  let t = 0;
  const ease = (x) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2);
  const clamp = (x) => Math.min(1, Math.max(0, x));
  group.userData.motion = {
    labelOff: 'Mở cổng',
    labelOn: 'Đóng cổng',
    update(on, dt) {
      const target = on ? 1 : 0;
      t += Math.sign(target - t) * Math.min(Math.abs(target - t), dt * 0.3);
      for (const sd of sides) {
        if (sd.fold) {
          sd.fold.rotation.y = ease(clamp(t / 0.5)) * Math.PI;
          sd.outer.rotation.y = (ease(clamp((t - 0.5) / 0.5)) * Math.PI) / 2;
        } else sd.outer.rotation.y = (ease(t) * Math.PI) / 2;
      }
    },
  };
  return group;
}

// Cổng lùa: cánh chạy trên ray phía trong sân, SAU hai trụ; bên phải có đoạn tường nhận cánh khi mở.
// (Trước đây cánh và ray nằm lọt trong thân trụ nên khi lùa sẽ xuyên qua trụ.)
function buildSlide(ctx, p) {
  const { w, h } = p;
  const group = new THREE.Group();
  const clearance = 0.16; // gầm cánh: xe lăn + ray
  const pillarX = w / 2 + 0.2;
  const zLeaf = -0.3; // sau mặt trong của trụ (z = −0,23) một khoảng hở
  const overlap = 0.1; // cánh gối ra sau mỗi trụ
  const leafW = w + 2 * overlap;
  const travel = w + overlap; // quãng lùa để mép cánh vượt khỏi khung cổng
  const railY = 0.075;

  group.add(pillar(ctx, -pillarX, h + 0.55), pillar(ctx, pillarX, h + 0.55));

  // tường nhận cánh phía bên phải + đoạn tường ngắn bên trái
  const wallH = Math.min(1.1, h * 0.6);
  const parkLen = travel + overlap + 0.35;
  const wallX0 = w / 2 + 0.4;
  if (!p.inScene) {
    group.add(box(parkLen, wallH, 0.22, ctx.concrete, wallX0 + parkLen / 2, wallH / 2, 0));
    group.add(box(parkLen + 0.04, 0.05, 0.28, ctx.concrete, wallX0 + parkLen / 2, wallH + 0.025, 0));
    group.add(box(0.6, wallH, 0.22, ctx.concrete, -(w / 2 + 0.4 + 0.3), wallH / 2, 0));
    group.add(box(0.64, 0.05, 0.28, ctx.concrete, -(w / 2 + 0.4 + 0.3), wallH + 0.025, 0));
  }

  // ray + dầm bê tông chạy suốt từ đầu cổng tới hết đoạn tường nhận cánh
  const x0 = -w / 2 - 0.5;
  const x1 = wallX0 + parkLen - 0.1;
  group.add(box(x1 - x0, 0.045, 0.16, ctx.concrete, (x0 + x1) / 2, 0.0225, zLeaf));
  group.add(box(x1 - x0, 0.03, 0.045, ctx.metal, (x0 + x1) / 2, 0.06, zLeaf));

  // bát dẫn hướng ở hai trụ (hai con lăn kẹp hai bên cánh)
  for (const gx of [-w / 2 - 0.05, w / 2 + 0.05]) {
    group.add(box(0.14, 0.14, 0.04, ctx.metal, gx, 0.62, -0.25));
    for (const s of [-1, 1]) {
      const roller = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.12, 12), ctx.metal));
      roller.position.set(gx, 0.62, zLeaf + s * 0.04);
      group.add(roller);
    }
  }

  const leaf = buildLeaf(ctx, leafW, h - clearance, p);
  leaf.position.set(-w / 2 - overlap, clearance, zLeaf);
  group.add(leaf);
  // xe lăn dưới cánh
  for (const lx of [0.35, leafW - 0.35]) {
    leaf.add(box(0.2, 0.05, 0.07, ctx.metal, lx, -0.01, 0));
    for (const wx of [-0.06, 0.06]) {
      const wheel = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.04, 16), ctx.metal));
      wheel.rotation.x = Math.PI / 2;
      wheel.position.set(lx + wx, railY + 0.034 - clearance, 0);
      leaf.add(wheel);
    }
  }

  const baseX = leaf.position.x;
  let t = 0;
  group.userData.motion = {
    labelOff: 'Mở cổng',
    labelOn: 'Đóng cổng',
    update(on, dt) {
      const target = on ? 1 : 0;
      t += Math.sign(target - t) * Math.min(Math.abs(target - t), dt * 0.35);
      const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      leaf.position.x = baseX + e * travel;
    },
  };
  // camera lấy khung theo phần cổng + một đoạn tường, không phải cả quãng lùa
  group.userData.fit = { minX: -w / 2 - 0.9, maxX: w / 2 + 0.4 + 1.6 };
  return group;
}

function buildFence(ctx, p) {
  const { w, h } = p;
  const n = p.panels || 3;
  const panelW = w / n;
  const baseH = p.baseH ?? 0.35; // chiều cao tường chân rào (chỉnh được)
  const postW = 0.07;
  const group = new THREE.Group();

  group.add(box(w + 0.12, baseH, 0.22, ctx.concrete, 0, baseH / 2, 0));
  for (let i = 0; i <= n; i++) {
    const x = -w / 2 + i * panelW;
    group.add(box(postW, h + 0.04, postW, ctx.metal, x, baseH + (h + 0.04) / 2, 0));
    group.add(box(postW + 0.025, 0.03, postW + 0.025, ctx.metal, x, baseH + h + 0.055, 0));
  }
  for (let i = 0; i < n; i++) {
    const leaf = buildLeaf(ctx, panelW - postW, h - 0.02, p);
    leaf.position.set(-w / 2 + i * panelW + postW / 2, baseH + 0.01, 0);
    group.add(leaf);
  }
  return group;
}

function buildRail(ctx, p) {
  const { w, h } = p;
  const n = p.panels || 2;
  const panelW = w / n;
  const postW = 0.05;
  const handR = 0.03;
  const floorY = 0.04;
  const group = new THREE.Group();
  group.userData.groundY = -0.15;

  group.add(box(w + 0.3, 0.15, 0.55, ctx.concrete, 0, -0.075, 0));

  for (let i = 0; i <= n; i++) {
    const x = -w / 2 + i * panelW;
    group.add(box(postW, h, postW, ctx.metal, x, h / 2, 0));
    if (p.finial && p.finial !== 'none') {
      const f = makeFinial(p.finial, ctx.metal, 1.3).object;
      f.position.set(x, h + handR, 0);
      group.add(f);
    }
  }
  const hand = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(handR, handR, w + postW, 20), ctx.metal));
  hand.rotation.z = Math.PI / 2;
  hand.position.set(0, h + handR * 0.2, 0);
  group.add(hand);

  const leafParams = { ...p, finial: 'none' };
  for (let i = 0; i < n; i++) {
    const leaf = buildLeaf(ctx, panelW - postW, h - floorY - handR, leafParams);
    leaf.position.set(-w / 2 + i * panelW + postW / 2, floorY, 0);
    group.add(leaf);
  }
  return group;
}

const BUILDERS = { swing: buildSwing, slide: buildSlide, fence: buildFence, rail: buildRail, swingseat: buildSwingSeat, hammock: buildHammock, pergola: buildPergola, balcony: buildBalcony };

// ---------- Không gian đặt sản phẩm ----------
// scene: 'villa' (cổng trong khuôn viên biệt thự) | 'garden' (sân vườn) | 'room' (phòng khách)
export const SCENES_FOR = { swing: ['villa'], slide: ['villa'], swingseat: ['garden', 'room'], hammock: ['room', 'garden'] };
function wrapScene(product, params, scene, ctx, colorHex) {
  const outer = new THREE.Group();
  outer.add(product);
  product.updateMatrixWorld(true);
  const fb = new THREE.Box3().setFromObject(product);
  if (product.userData.fit) {
    fb.min.x = product.userData.fit.minX;
    fb.max.x = product.userData.fit.maxX;
  }
  const size = fb.getSize(new THREE.Vector3());
  let villa = null;
  if (scene === 'villa') {
    villa = buildVilla({ gateW: params.w, pillarOuter: params.w / 2 + 0.4, colorHex, fenceStyle: 'qua-tram-2', fenceH: 1.0, baseH: 0.5, hedgeSides: params.kind === 'slide' ? [-1] : [-1, 1] });
    outer.add(villa.group);
    fb.expandByVector(new THREE.Vector3(0.6, 0, 0.4));
  } else if (scene === 'room') outer.add(buildLivingRoom({ w: size.x, d: size.z }));
  else outer.add(buildGarden({ w: size.x, d: size.z }));
  outer.userData.fitBox = fb;
  outer.userData.hideFloor = true;
  outer.userData.wide = true;
  outer.userData.motion = product.userData.motion;
  outer.userData.metal = ctx.metal;
  outer.userData.setColor = (hex) => {
    ctx.metal.color.set(hex);
    if (villa) villa.setColor(hex);
  };
  outer.userData.groundY = 0;
  return outer;
}

// ---------- API ----------
export function buildGate(params, colorHex, opts = {}) {
  if (params.kind === 'fence-detail') {
    const f = buildDetailFence(params, colorHex);
    return { group: f.group, size: { w: params.w, h: params.h } };
  }
  if (params.kind === 'pano') {
    const pano = buildPanoGate(params, colorHex);
    return { group: pano.group, size: { w: params.w, h: params.h }, pano };
  }
  const builder = BUILDERS[params.kind];
  if (!builder) throw new Error(`Loại công trình không hỗ trợ: ${params.kind}`);

  const ctx = {
    metal: new THREE.MeshStandardMaterial({ color: colorHex, metalness: 0.55, roughness: 0.42 }),
    concrete: new THREE.MeshStandardMaterial({ color: 0xd9d3c7, roughness: 0.92, metalness: 0 }),
    lamp: new THREE.MeshStandardMaterial({ color: 0xfff2d4, emissive: 0xffe2a0, emissiveIntensity: 0.4, roughness: 0.4 }),
  };
  const scene = opts.scene && (SCENES_FOR[params.kind] || []).includes(opts.scene) ? opts.scene : null;
  const p2 = scene ? { ...params, scene, inScene: true } : params;
  let group = builder(ctx, p2);
  group.userData.metal = ctx.metal;
  if (group.userData.groundY === undefined) group.userData.groundY = 0;
  if (scene) group = wrapScene(group, params, scene, ctx, colorHex);
  return { group, size: { w: params.w, h: params.h } };
}

export function setGateColor(group, hex) {
  if (!group) return;
  if (group.userData.setColor) group.userData.setColor(hex);
  else if (group.userData.metal) group.userData.metal.color.set(hex);
}

export function disposeGroup(group) {
  if (!group) return;
  const mats = new Set();
  group.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) mats.add(o.material);
    if (o.customDepthMaterial) mats.add(o.customDepthMaterial);
  });
  mats.forEach((m) => {
    if (m.map) m.map.dispose();
    m.dispose();
  });
}
