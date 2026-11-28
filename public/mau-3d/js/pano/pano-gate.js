// Cổng pano dựng chi tiết: khung, tấm, ô trang trí, thanh giằng, ô luồn tay,
// bản lề cối, chốt ngang, chốt nền, mối hàn, ốc vít; mở gập (fold4) hoặc mở quay (swing2) vào sân.
//
// Quy ước: mặt đường +Z, trong sân −Z, nền y = 0, đơn vị mét.
// Mỗi bên cổng dựng trong một nhóm "side"; bên phải là bản soi gương (scale.x = −1) của bên trái.
//
// TOÀN BỘ bản lề (bản lề trụ và bản lề gập giữa hai cánh) nằm ở mặt trong (phía sân):
// mặt đường không lộ cối bản lề. Vì vậy cổng 4 cánh mở 2 nhịp:
//   nhịp 1 — cánh giữa gập 180° ra phía sau cánh ngoài (về phía sân);
//   nhịp 2 — cả cặp cánh quay 90° vào sân, xếp gọn sát trụ.
// Trục bản lề trụ đặt lệch vào trong (bát lệch tâm) để cặp cánh đã gập không chạm trụ.
import * as THREE from 'three';
import {
  std, box, cyl, rectShape, rectHole, polyHole, circlePts, ellipsePts,
  extrude, rimRect, makeNoiseTexture, createBatch,
} from './parts.js';
import { MOTIF_NAMES } from './motifs.js';
import { cncGeometry } from './cnc-geometry.js';

const D = 0.055; // chiều sâu khung cánh
const R = 0.014; // bán kính cối bản lề
const STILE = 0.055; // bản thanh đứng
const RAIL = 0.065; // bản thanh ngang
const JOINT = 0.008; // khe giữa hai cánh
const BOTTOM = 0.018; // khe chân cánh
const JAMB_GAP = 0.004; // khe cánh – trụ khung bao
// AXIS_X_OFF: trục bản lề trụ cách mặt trụ khung bao; GJ: trục → mặt trong cánh ngoài. Giá trị theo từng kiểu mở, đặt trong buildPanoGate.
// Khe giữa cánh đã mở 90° và trụ khung bao = AXIS_X_OFF + (mặt sau cánh so với trục): 4 cánh gập 7 mm, 2 cánh 33 mm (trước đây 27 / 130 mm).
const GF = 0.024; // trục bản lề gập → mặt trong cánh
const SHEET_T = 0.003;
const SHEET_Z = 0.0165; // mặt sau tấm pano
const SHEET_FRONT = SHEET_Z + SHEET_T;
const BACK = -D / 2; // mặt trong (phía sân) của khung cánh
const BAR_Z = 0.006; // tâm chiều sâu lam hở
const JAMB_W = 0.05;
const JAMB_D = 0.07;
const JAMB_Z = 0.025;
const DIV = 0.04; // thanh chia ô
const BOLT_TRAVEL = 0.07;
const SHOOT_TRAVEL = 0.09;
const FOLD_END = 0.54; // độ mở kết thúc nhịp gập
const HAND = { w: 0.14, h: 0.13 };

export const mm = (v) => Math.round(v * 1000).toLocaleString('vi-VN');
const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
const clamp01 = (t) => Math.min(1, Math.max(0, t));

function stoneTexture() {
  return makeNoiseTexture(42, [176, 180, 174], 30, {
    repeat: [1, 2],
    draw(ctx, size) {
      ctx.strokeStyle = '#ffffff22';
      for (let i = 0; i < 8; i++) {
        ctx.beginPath();
        ctx.moveTo(i * 38, 0);
        ctx.bezierCurveTo(i * 38 - 30, size * 0.35, i * 38 + 45, size * 0.6, i * 38 - 20, size);
        ctx.stroke();
      }
    },
  });
}

function woodTexture(vertical) {
  const tex = makeNoiseTexture(vertical ? 58 : 57, [150, 102, 64], 18, {
    draw(ctx, size) {
      for (let i = 0; i < 26; i++) {
        ctx.strokeStyle = i % 3 ? '#5a3a2033' : '#ffffff1c';
        ctx.lineWidth = 1 + (i % 4);
        ctx.beginPath();
        const y = (i / 26) * size;
        ctx.moveTo(0, y);
        ctx.bezierCurveTo(size * 0.3, y + 6, size * 0.6, y - 6, size, y + 3);
        ctx.stroke();
      }
    },
  });
  if (vertical) {
    tex.center.set(0.5, 0.5);
    tex.rotation = Math.PI / 2;
  }
  return tex;
}

export function buildPanoGate(p, colorHex, opts = {}) {
  const withPillars = opts.pillars !== false;
  const layout = p.layout === 'swing2' ? 'swing2' : 'fold4';
  const perSide = layout === 'fold4' ? 2 : 1;
  const n = perSide * 2;
  const AXIS_X_OFF = layout === 'fold4' ? 0.05 : 0.014;
  const GJ = layout === 'fold4' ? 0.06 : 0.0235;
  const w = p.w;
  const h = p.h;
  const H = h - BOTTOM;
  const L = perSide === 2 ? (w / 2 - JAMB_GAP - 1.5 * JOINT) / 2 : w / 2 - JAMB_GAP - JOINT / 2;
  const isLayout = p.infill === 'layout';
  const hasHand = !isLayout && p.handAccess !== false;
  const handY = Math.min(1.14, H * 0.5);
  const handX = L - 0.145;
  const boltY = p.lock === 'smart' ? 0.78 : handY - 0.105;
  const hingeYs = [BOTTOM + 0.38, BOTTOM + H / 2, BOTTOM + H - 0.3];

  const mats = {
    steel: std(colorHex, 0.62, 0.45),
    trim: std(colorHex, 0.58, 0.5),
    frame: std(colorHex, 0.6, 0.5),
    hardware: std(colorHex, 0.45, 0.6),
    weld: std(colorHex, 0.78, 0.35),
    satin: std('#a3aba9', 0.3, 0.88),
    brass: std('#b8933f', 0.3, 0.9),
    dark: std('#0f1416', 0.8, 0.2),
    lockBody: std('#1d2124', 0.35, 0.6),
    keypad: new THREE.MeshStandardMaterial({ color: '#9fd3ff', emissive: '#4aa3ff', emissiveIntensity: 0.6, roughness: 0.3 }),
    mortar: std('#d6d8d0', 0.9, 0),
    stone: new THREE.MeshStandardMaterial({ map: stoneTexture(), roughness: 0.93 }),
    lampBody: std('#2b3134', 0.5, 0.6),
    diffuser: new THREE.MeshStandardMaterial({ color: '#efeee2', emissive: '#f0dfae', emissiveIntensity: 0.25, roughness: 0.4 }),
  };
  const accentCache = {};
  function accentMat(name, vertical = false) {
    const key = `${name}|${vertical}`;
    if (accentCache[key]) return accentCache[key];
    let m;
    if (name === 'go') m = new THREE.MeshStandardMaterial({ map: woodTexture(vertical), roughness: 0.7, metalness: 0.05 });
    else if (name === 'dong') m = std('#a9622f', 0.42, 0.6);
    else if (name === 'trang') m = std('#e7e8e4', 0.6, 0.2);
    else m = mats.steel;
    accentCache[key] = m;
    return m;
  }
  const ACCENT_NAME = { go: 'vân gỗ', dong: 'màu đồng', trang: 'màu trắng' };

  function setColor(hex) {
    const c = new THREE.Color(hex);
    mats.steel.color.copy(c);
    mats.trim.color.copy(c).multiplyScalar(0.9);
    mats.frame.color.copy(c).multiplyScalar(0.82);
    mats.hardware.color.copy(c).multiplyScalar(0.72);
    mats.weld.color.copy(c).multiplyScalar(0.6).lerp(new THREE.Color('#7d7670'), 0.32);
  }
  setColor(colorHex);

  const batch = createBatch(mats);
  const root = new THREE.Group();
  root.name = 'pano-gate';
  const anchors = {};
  const lockParts = [];
  const sides = [];
  const count = { holes: 0, cnc: 0, ribs: 0, slats: 0, ribLen: 0, hand: 0 };
  const tallies = new Map();
  let decor = null;
  let passiveInfo = null;

  function tally(key, name, qty, size, thick, note) {
    const t = tallies.get(key);
    if (t) t.qty += qty;
    else tallies.set(key, { name, qty, size, thick, note });
  }

  function marker(parent, name, x, y, z) {
    const o = new THREE.Object3D();
    o.position.set(x, y, z);
    parent.add(o);
    anchors[name] = o;
  }

  // Khoen dẫn (chữ U) ôm thanh chốt nằm ngang tại (x, y, z).
  function guide(parent, x, y, z, width) {
    const depth = Math.abs(z - (BACK - 0.006)) + 0.0115;
    const zc = BACK - 0.006 - depth / 2;
    box(parent, width, 0.005, depth, mats.hardware, x, y + 0.009, zc);
    box(parent, width, 0.005, depth, mats.hardware, x, y - 0.009, zc);
    box(parent, width, 0.023, 0.005, mats.hardware, x, y, BACK - 0.006 - depth + 0.0025);
    batch.screw(parent, x, y + 0.019, BACK - 0.006, [0, 0, -1]);
    batch.screw(parent, x, y - 0.019, BACK - 0.006, [0, 0, -1]);
  }

  // Nửa bản lề cối. faceSign: thành viên được hàn nằm phía +z (1) hay −z (−1) so với trục;
  // gap: khoảng cách trục → mặt thành viên (lớn hơn R thì bát dày thành bát lệch tâm).
  function hingeHalf(parent, x, y, z, plateDir, faceSign, moving, gap = R, plateLen = 0.05) {
    const KH = 0.05;
    const ky = moving ? y + 0.026 : y - 0.026;
    cyl(parent, R, KH, mats.hardware, x, ky, z, 'y', 20);
    const depth = Math.max(0.006, gap - R + 0.006);
    const pz = z + faceSign * (gap - depth / 2);
    box(parent, plateLen, KH, depth, mats.hardware, x + (plateDir * plateLen) / 2, ky, pz);
    batch.bolt(parent, x + plateDir * (plateLen - 0.016), ky, z + faceSign * (gap - depth), [0, 0, -faceSign]);
    batch.seam(
      parent,
      [x + plateDir * (plateLen + 0.0005), ky - KH / 2 + 0.003, z + faceSign * (gap - 0.002)],
      [x + plateDir * (plateLen + 0.0005), ky + KH / 2 - 0.003, z + faceSign * (gap - 0.002)],
      [plateDir, 0, -faceSign],
    );
    if (!moving) {
      cyl(parent, 0.0055, 0.118, mats.satin, x, y, z, 'y', 12);
      cyl(parent, R * 1.06, 0.005, mats.hardware, x, y + 0.0545, z, 'y', 20);
      cyl(parent, R * 1.06, 0.005, mats.hardware, x, y - 0.0545, z, 'y', 20);
    }
  }

  // Nửa cố định của bản lề trụ: bát chữ L hàn vào mặt trong trụ khung bao, đỡ cối nằm sau cánh.
  function jambHingeFixed(side, axisX, y, axisZ) {
    const KH = 0.05;
    const ky = y - 0.026;
    cyl(side, R, KH, mats.hardware, axisX, ky, axisZ, 'y', 20);
    cyl(side, 0.0055, 0.118, mats.satin, axisX, y, axisZ, 'y', 12);
    cyl(side, R * 1.06, 0.005, mats.hardware, axisX, y + 0.0545, axisZ, 'y', 20);
    cyl(side, R * 1.06, 0.005, mats.hardware, axisX, y - 0.0545, axisZ, 'y', 20);
    // 4 cánh: bát nằm phía cánh (+z) của cối; 2 cánh (cối sát cánh): bát chuyển ra sau cối để không chạm khung cánh.
    const behind = layout !== 'fold4';
    const z1 = behind ? axisZ - R + 0.004 : axisZ + R - 0.004 + 0.012;
    const z0 = z1 - 0.012;
    const xEnd = -w / 2 - JAMB_W / 2 - 0.012;
    box(side, axisX - xEnd, KH, z1 - z0, mats.hardware, (axisX + xEnd) / 2, ky, (z0 + z1) / 2, 'bat-ban-le-tru');
    const jb = JAMB_Z - JAMB_D / 2;
    const sx0 = -w / 2 - JAMB_W + 0.006;
    const sx1 = -w / 2 - 0.006;
    box(side, sx1 - sx0, KH, jb - z1, mats.hardware, (sx0 + sx1) / 2, ky, (z1 + jb) / 2);
    batch.bolt(side, axisX - 0.03, ky, z0, [0, 0, -1]);
    batch.bolt(side, (sx0 + sx1) / 2, ky, z0, [0, 0, -1]);
    for (const [sx, nx] of [[sx0, -1], [sx1, 1]]) {
      batch.seam(side, [sx, ky - KH / 2 + 0.003, jb - 0.0015], [sx, ky + KH / 2 - 0.003, jb - 0.0015], [nx, 0, -1]);
    }
  }

  // ---------- Vật liệu tấm CNC: màu sáng riêng, hoặc cùng màu sơn khung ----------
  const panelMats = {};
  const shieldMeshes = [];
  const shieldArea = { n: 0, size: '' };
  function panelMat(fill) {
    if (fill.panel === 'paint') return mats.steel;
    const c = fill.panel || p.panelColor || '#e9ebe9';
    return (panelMats[c] ||= std(c, 0.55, 0.25));
  }

  // ---------- Một ô trong cánh (hệ chia ô) ----------
  function fillZone(g, role, fill, x0, y0, x1, y1) {
    const zw = x1 - x0;
    const zh = y1 - y0;
    const cx = (x0 + x1) / 2;
    const cy = (y0 + y1) / 2;
    const t = fill.type;
    const size = `${mm(zh)} × ${mm(zw)}`;
    if (t === 'solid' || t === 'accent') {
      const mat = t === 'solid' ? mats.steel : accentMat(fill.color || 'dong');
      box(g, zw, zh, SHEET_T, mat, cx, cy, SHEET_Z + SHEET_T / 2, t === 'solid' ? 'tam-kin' : 'tam-op');
      if (t === 'solid') tally('solid', 'Tấm thép kín', 1, size, '3', 'Hàn kín vào khung / thanh chia.');
      else tally(`accent-${fill.color}`, `Tấm ốp ${ACCENT_NAME[fill.color] || 'màu'}`, 1, size, '3', 'Tấm phối màu, bắt vít / dán keo kết cấu lên nền thép.');
    } else if (t === 'ribs-v' || t === 'ribs-h') {
      box(g, zw, zh, SHEET_T, mats.steel, cx, cy, SHEET_Z + SHEET_T / 2);
      const vertical = t === 'ribs-v';
      const sp = fill.spacing || 0.07;
      const span = vertical ? zw : zh;
      const nR = Math.max(1, Math.round(span / sp) - 1);
      for (let i = 1; i <= nR; i++) {
        const pos = (vertical ? x0 : y0) + (i * span) / (nR + 1);
        if (vertical) {
          box(g, 0.028, zh - 0.01, 0.012, mats.trim, pos, cy, SHEET_FRONT + 0.006);
          for (const [yy, s] of [[y0 + 0.005, -1], [y1 - 0.005, 1]]) batch.seam(g, [pos - 0.012, yy + s * 0.002, SHEET_FRONT + 0.002], [pos + 0.012, yy + s * 0.002, SHEET_FRONT + 0.002], [0, s * 0.5, 0.85]);
        } else {
          box(g, zw - 0.01, 0.028, 0.012, mats.trim, cx, pos, SHEET_FRONT + 0.006);
          for (const [xx, s] of [[x0 + 0.005, -1], [x1 - 0.005, 1]]) batch.seam(g, [xx + s * 0.002, pos - 0.012, SHEET_FRONT + 0.002], [xx + s * 0.002, pos + 0.012, SHEET_FRONT + 0.002], [s * 0.5, 0, 0.85]);
        }
      }
      tally(t, vertical ? 'Gân sọc đứng trên tấm kín' : 'Gân sọc ngang trên tấm kín', nR, vertical ? `${mm(zh - 0.01)} × 28` : `${mm(zw - 0.01)} × 28`, '12', 'Hàn hai đầu lên tấm nền.');
    } else if (t === 'bars-v' || t === 'slats-v') {
      const bw = fill.size || (t === 'bars-v' ? 0.022 : 0.075);
      const gap = fill.gap ?? (t === 'bars-v' ? 0.03 : 0.012);
      const nB = Math.max(2, Math.floor((zw + gap) / (bw + gap)));
      const pitch = zw / nB;
      const mat = fill.color && fill.color !== 'paint' ? accentMat(fill.color, true) : mats.steel;
      for (let i = 0; i < nB; i++) {
        const x = x0 + pitch * (i + 0.5);
        box(g, bw, zh, 0.024, mat, x, cy, BAR_Z, 'lam-dung');
        for (const [yy, s] of [[y0, 1], [y1, -1]]) {
          for (const zs of [1, -1]) batch.seam(g, [x - bw / 2 + 0.002, yy + s * 0.0015, BAR_Z + zs * 0.012], [x + bw / 2 - 0.002, yy + s * 0.0015, BAR_Z + zs * 0.012], [0, s * 0.6, zs * 0.8]);
        }
      }
      const nm = t === 'bars-v' ? 'Lam đứng thép hộp dẹt' : `Lam đứng bản rộng ${ACCENT_NAME[fill.color] || 'sơn'}`;
      tally(`${t}-${fill.color || 'paint'}`, nm, nB, `${mm(zh)} × ${mm(bw)}`, '24', `Khe hở ${mm(pitch - bw)}; hàn hai đầu.`);
    } else if (t === 'slats-h') {
      const sh = fill.size || 0.05;
      const gap = fill.gap ?? 0.025;
      const nS = Math.max(2, Math.floor((zh + gap) / (sh + gap)));
      const pitch = zh / nS;
      const mat = fill.color && fill.color !== 'paint' ? accentMat(fill.color, false) : mats.steel;
      for (let i = 0; i < nS; i++) {
        const y = y0 + pitch * (i + 0.5);
        box(g, zw, sh, 0.02, mat, cx, y, BAR_Z, 'lam-ngang');
        for (const [xx, s] of [[x0, 1], [x1, -1]]) {
          for (const zs of [1, -1]) batch.seam(g, [xx + s * 0.0015, y - sh / 2 + 0.003, BAR_Z + zs * 0.01], [xx + s * 0.0015, y + sh / 2 - 0.003, BAR_Z + zs * 0.01], [s * 0.6, 0, zs * 0.8]);
        }
      }
      tally(`slats-h-${fill.color || 'paint'}`, `Lam ngang ${ACCENT_NAME[fill.color] || 'thép sơn'}`, nS, `${mm(zw)} × ${mm(sh)}`, '20', `Khe hở ${mm(pitch - sh)}; hàn / bắt pát hai đầu.`);
    } else if (t === 'perf') {
      const a = fill.size || 0.024;
      const pitchP = fill.pitch || 0.048;
      const shape = rectShape(x0, y0, zw, zh);
      const cols = Math.max(1, Math.floor((zw - 0.06) / pitchP));
      const rows = Math.max(1, Math.floor((zh - 0.06) / pitchP));
      const ox = cx - ((cols - 1) / 2) * pitchP;
      const oy = cy - ((rows - 1) / 2) * pitchP;
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) rectHole(shape, ox + c * pitchP - a / 2, oy + r * pitchP - a / 2, a, a);
      extrude(g, shape, SHEET_T, fill.color ? accentMat(fill.color) : mats.steel, SHEET_Z).name = 'tam-duc-lo';
      tally(`perf-${fill.color || 'paint'}`, 'Tấm đục lỗ vuông', 1, size, '3', `${rows * cols} lỗ ${mm(a)} × ${mm(a)}, bước ${mm(pitchP)}.`);
    } else if (t === 'motif') {
      // Tấm thép cắt xuyên thật (có chiều dày, thành cắt), đặt giữa chiều sâu khung:
      // mặt ngoài và mặt trong nhìn thấy cùng một hoa văn.
      const variant = fill.variant || role.variant || 'A';
      const { geometry, holes } = cncGeometry({ motif: fill.motif, variant, corner: fill.corner, slots: fill.slots }, zw, zh, SHEET_T);
      const m = new THREE.Mesh(geometry, panelMat(fill));
      m.position.set(cx, cy, 0);
      m.castShadow = true;
      m.receiveShadow = true;
      m.name = 'tam-cnc';
      g.add(m);
      // Tấm chắn mặt trong (tuỳ chọn): tấm kín sơn màu khung, cách sau tấm CNC 3 mm về phía sân.
      // Bật lên: từ sân không thấy hoa văn; từ đường nhìn hoa văn trên nền sẫm.
      const shield = box(g, zw, zh, SHEET_T, mats.steel, cx, cy, -0.006, 'tam-chan-trong');
      shield.visible = !!p.shield;
      shieldMeshes.push(shield);
      shieldArea.n++;
      shieldArea.size = size;
      for (const [yy, s] of [[y0, 1], [y1, -1]]) {
        for (const zs of [1, -1]) batch.seam(g, [x0 + 0.004, yy + s * 0.0015, zs * 0.0015], [x1 - 0.004, yy + s * 0.0015, zs * 0.0015], [0, s * 0.6, zs * 0.8]);
      }
      const nm = MOTIF_NAMES[fill.motif] || fill.motif;
      tally(`motif-${fill.motif}`, `Tấm CNC ${nm} cắt xuyên`, 1, size, '3', `Cắt laser xuyên tấm (${holes} lỗ cắt/tấm), hoa văn thấy được cả hai mặt; hàn chấm vào khung.`);
    }
  }

  function buildLayout(g, role, lay) {
    const ix0 = STILE;
    const ix1 = L - STILE;
    const iy0 = RAIL;
    const iy1 = H - RAIL;
    const rows = lay.rows || [{ h: 1, cols: lay.cols }];
    const totalH = iy1 - iy0 - DIV * (rows.length - 1);
    let y = iy0;
    rows.forEach((row, ri) => {
      const rh = totalH * row.h;
      const cols = row.cols || [{ w: 1, fill: row.fill }];
      const totalW = ix1 - ix0 - DIV * (cols.length - 1);
      let x = ix0;
      cols.forEach((col, ci) => {
        const cw = totalW * col.w;
        fillZone(g, role, col.fill, x, y, x + cw, y + rh);
        x += cw;
        if (ci < cols.length - 1) {
          box(g, DIV, rh, D, mats.frame, x + DIV / 2, y + rh / 2, 0, 'thanh-chia');
          for (const [yy, s] of [[y, 1], [y + rh, -1]]) {
            for (const zs of [1, -1]) batch.seam(g, [x + 0.003, yy + s * 0.0015, zs * D / 2], [x + DIV - 0.003, yy + s * 0.0015, zs * D / 2], [0, s * 0.5, zs * 0.85]);
          }
          tally('div-v', 'Thanh chia ô đứng', 1, `${mm(rh)} × ${mm(DIV)}`, mm(D), 'Thép hộp, hàn hai đầu.');
          x += DIV;
        }
      });
      y += rh;
      if (ri < rows.length - 1) {
        box(g, ix1 - ix0, DIV, D, mats.frame, (ix0 + ix1) / 2, y + DIV / 2, 0, 'thanh-chia');
        for (const [xx, s] of [[ix0, 1], [ix1, -1]]) {
          for (const zs of [1, -1]) batch.seam(g, [xx + s * 0.0015, y + 0.003, zs * D / 2], [xx + s * 0.0015, y + DIV - 0.003, zs * D / 2], [s * 0.5, 0, zs * 0.85]);
        }
        tally('div-h', 'Thanh chia ô ngang', 1, `${mm(ix1 - ix0)} × ${mm(DIV)}`, mm(D), 'Thép hộp, hàn hai đầu.');
        y += DIV;
      }
    });
  }

  // ---------- Phụ kiện ----------
  function addHandle(g, kind) {
    const mat = kind === 'dong' ? mats.brass : mats.satin;
    const hx = L - STILE / 2;
    const len = Math.min(0.75, H * 0.3);
    const yc = H * 0.5 + 0.06;
    const zf = D / 2;
    for (const yy of [yc - len / 2 + 0.04, yc + len / 2 - 0.04]) {
      cyl(g, 0.016, 0.004, mat, hx, yy, zf + 0.002, 'z', 20);
      cyl(g, 0.008, 0.032, mat, hx, yy, zf + 0.018, 'z', 14);
    }
    cyl(g, 0.0135, len, mat, hx, yc, zf + 0.034 + 0.0135, 'y', 24);
    return { x: hx, y: yc, z: zf, len };
  }

  function addSmartLock(g) {
    const x = L - STILE / 2;
    const yc = 1.05;
    const zf = D / 2;
    box(g, 0.062, 0.3, 0.02, mats.lockBody, x, yc, zf + 0.01, 'khoa-dien-tu');
    for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) box(g, 0.011, 0.011, 0.002, mats.keypad, x - 0.016 + c * 0.016, yc + 0.045 + r * 0.018, zf + 0.021);
    box(g, 0.03, 0.012, 0.003, mats.dark, x, yc - 0.03, zf + 0.0205);
    box(g, 0.016, 0.016, 0.03, mats.satin, x, yc - 0.09, zf + 0.035);
    box(g, 0.11, 0.016, 0.016, mats.satin, x - 0.047, yc - 0.09, zf + 0.05, 'tay-gat-khoa');
    box(g, 0.062, 0.24, 0.02, mats.lockBody, x, yc, BACK - 0.01);
    box(g, 0.016, 0.016, 0.03, mats.satin, x, yc - 0.09, BACK - 0.035);
    box(g, 0.11, 0.016, 0.016, mats.satin, x - 0.047, yc - 0.09, BACK - 0.05);
    for (const dy of [-0.13, 0.13]) {
      batch.screw(g, x, yc + dy, zf + 0.02, [0, 0, 1]);
      batch.screw(g, x, yc + dy * 0.88, BACK - 0.02, [0, 0, -1]);
    }
    return { x, y: yc, z: zf };
  }

  // ---------- Thân một cánh: gốc góc trái-dưới, x ∈ [0, L], y ∈ [0, H], tâm chiều sâu z = 0 ----------
  function leafBody(parent, role) {
    const g = new THREE.Group();
    g.name = role.name;
    parent.add(g);

    // Khung thép hộp + nắp bịt đầu
    box(g, STILE, H, D, mats.frame, STILE / 2, H / 2, 0, 'khung-dung');
    box(g, STILE, H, D, mats.frame, L - STILE / 2, H / 2, 0, 'khung-dung');
    box(g, L - 2 * STILE, RAIL, D, mats.frame, L / 2, RAIL / 2, 0, 'khung-ngang');
    box(g, L - 2 * STILE, RAIL, D, mats.frame, L / 2, H - RAIL / 2, 0, 'khung-ngang');
    for (const x of [STILE / 2, L - STILE / 2]) box(g, STILE + 0.002, 0.003, D + 0.002, mats.frame, x, H + 0.0015, 0);
    for (const x of [STILE, L - STILE]) {
      for (const [y0, y1] of [[0, RAIL], [H - RAIL, H]]) {
        for (const zs of [1, -1]) batch.seam(g, [x, y0 + 0.004, zs * D / 2], [x, y1 - 0.004, zs * D / 2], [0, 0, zs]);
      }
    }
    for (const x of [STILE / 2, L - STILE / 2]) {
      batch.seam(g, [x - STILE / 2, H + 0.0032, D / 2], [x + STILE / 2, H + 0.0032, D / 2], [0, 0.6, 0.8]);
    }

    let braceZ = SHEET_Z - 0.015;
    let braceD = 0.03;
    let blockFrontZ = SHEET_Z;

    if (isLayout) {
      buildLayout(g, role, (role.meeting ? p.leafMeeting : null) || p.leaf);
      braceZ = BACK + 0.01;
      braceD = 0.02;
      blockFrontZ = BACK + 0.02;
    } else {
      // Tấm pano liền (các mẫu pano cũ)
      const sx0 = 0.05;
      const sx1 = L - 0.05;
      const sy0 = 0.06;
      const sy1 = H - 0.06;
      const sheet = rectShape(sx0, sy0, sx1 - sx0, sy1 - sy0);
      const cx = L / 2;
      const cy = H * 0.5;
      if (p.infill === 'slats-v') {
        const ww = Math.min(0.255, L * 0.28);
        const wh = H * 0.53;
        decor = { ww, wh };
        const cols = Math.max(3, Math.min(7, Math.floor((sx1 - sx0 - 0.12) / 0.0975) + 1));
        decor.cols = cols;
        const x0 = cx - ((cols - 1) / 2) * 0.0975;
        for (const base of [0.2, H - 0.37]) {
          for (let r = 0; r < 3; r++) {
            for (let c = 0; c < cols; c++) {
              polyHole(sheet, circlePts(x0 + c * 0.0975, base + r * 0.085, 0.008));
              count.holes++;
            }
          }
        }
        const pitch = (ww - 0.008) / 4;
        for (let i = 0; i < 4; i++) {
          box(g, pitch * 0.78, wh - 0.006, 0.026, mats.steel, cx + (i - 1.5) * pitch, cy, SHEET_FRONT + 0.013, 'lam');
          count.slats++;
        }
        rimRect(g, cx, cy, ww + 0.035, wh + 0.035, 0.018, SHEET_FRONT, 0.013, mats.trim);
        rimRect(g, cx, cy, ww + 0.035, wh + 0.035, 0.018, SHEET_Z - 0.012, 0.012, mats.trim);
      } else if (p.infill === 'cnc') {
        const ww = L * 0.44;
        const wh = H * 0.52;
        const wcx = L / 2 - 0.02;
        const cell = 0.07;
        const cols = Math.floor(ww / cell);
        const rows = Math.floor(wh / cell);
        decor = { ww, wh, perLeaf: cols * rows };
        const ox = wcx - ((cols - 1) / 2) * cell;
        const oy = cy - ((rows - 1) / 2) * cell;
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const rot = (r + c) % 2 ? Math.PI / 4 : -Math.PI / 4;
            polyHole(sheet, ellipsePts(ox + c * cell, oy + r * cell, cell * 0.42, cell * 0.15, rot));
            count.cnc++;
          }
        }
        rimRect(g, wcx, cy, ww + 0.035, wh + 0.035, 0.018, SHEET_FRONT, 0.013, mats.trim);
        rimRect(g, wcx, cy, ww + 0.035, wh + 0.035, 0.018, SHEET_Z - 0.012, 0.012, mats.trim);
      }
      if (role.meeting && hasHand) rectHole(sheet, handX - HAND.w / 2, handY - HAND.h / 2, HAND.w, HAND.h);
      extrude(g, sheet, SHEET_T, mats.steel, SHEET_Z).name = 'tam-pano';

      if (p.infill === 'slats-h') {
        const rx0 = sx0 + 0.03;
        const rx1 = sx1 - 0.03;
        decor = { pitch: 0.115 };
        for (let y = 0.16; y <= H - 0.16; y += 0.115) {
          const segs = role.meeting && hasHand && Math.abs(y - handY) < HAND.h / 2 + 0.035 ? [[rx0, handX - 0.084 - 0.012]] : [[rx0, rx1]];
          for (const [a, b] of segs) {
            box(g, b - a, 0.028, 0.012, mats.trim, (a + b) / 2, y, SHEET_FRONT + 0.006, 'gan-soc');
            count.ribs++;
            count.ribLen = Math.max(count.ribLen, b - a);
            batch.seam(g, [a - 0.002, y - 0.011, SHEET_FRONT + 0.002], [a - 0.002, y + 0.011, SHEET_FRONT + 0.002], [-0.5, 0, 0.85]);
            batch.seam(g, [b + 0.002, y - 0.011, SHEET_FRONT + 0.002], [b + 0.002, y + 0.011, SHEET_FRONT + 0.002], [0.5, 0, 0.85]);
          }
        }
      }

      // Ô luồn tay (cánh giữa), viền hai mặt + lòng xuyên suốt
      if (role.meeting && hasHand) {
        count.hand++;
        const a = new THREE.Group();
        a.name = 'o-luon-tay';
        g.add(a);
        rimRect(a, handX, handY, HAND.w + 0.028, HAND.h + 0.028, 0.014, SHEET_FRONT, 0.012, mats.trim);
        rimRect(a, handX, handY, HAND.w + 0.028, HAND.h + 0.028, 0.014, BACK - 0.01, 0.01, mats.trim);
        rimRect(a, handX, handY, HAND.w + 0.006, HAND.h + 0.006, 0.003, BACK, SHEET_FRONT - BACK, mats.trim);
        for (const dy of [-0.072, 0.072]) {
          for (const dx of [-0.077, 0.077]) {
            batch.screw(a, handX + dx, handY + dy, SHEET_FRONT + 0.012, [0, 0, 1]);
            batch.screw(a, handX + dx, handY + dy, BACK - 0.01, [0, 0, -1]);
          }
        }
      }
    }

    // Thanh giằng mặt trong
    const braceBack = braceZ - braceD / 2;
    for (const y of [H * 0.8, H * 0.2]) {
      box(g, L - 2 * STILE, 0.04, braceD, mats.frame, L / 2, y, braceZ, 'thanh-giang');
      for (const [x, nx] of [[STILE, 1], [L - STILE, -1]]) {
        batch.seam(g, [x + nx * 0.0015, y - 0.017, braceBack], [x + nx * 0.0015, y + 0.017, braceBack], [nx * 0.5, 0, -0.85]);
      }
    }

    // Phụ kiện mặt ngoài cánh giữa
    if (role.meeting && p.handle) {
      const hd = addHandle(g, p.handle);
      if (role.active) marker(g, 'handle', hd.x, hd.y, hd.z);
    }
    if (role.meeting && role.active && p.lock === 'smart') {
      const lk = addSmartLock(g);
      marker(g, 'lock', lk.x, lk.y, lk.z);
    }

    // Chốt ngang (cánh chủ động) — gắn mặt trong
    const zBar = BACK - 0.006 - 0.0115;
    if (role.active) {
      box(g, 0.15, 0.064, blockFrontZ - BACK, mats.frame, L - 0.13, boltY, (blockFrontZ + BACK) / 2, 'bat-ma-khoa');
      for (const dy of [-0.032, 0.032]) {
        batch.seam(g, [L - 0.203, boltY + dy, BACK + 0.001], [L - 0.057, boltY + dy, BACK + 0.001], [0, Math.sign(dy) * 0.6, -0.8]);
      }
      box(g, 0.195, 0.052, 0.006, mats.hardware, L - 0.1025, boltY, BACK - 0.003, 'de-chot-ngang');
      for (const gx of [L - 0.19, L - 0.03]) guide(g, gx, boltY, zBar, 0.025);
      const mv = new THREE.Group();
      mv.name = 'chot-ngang';
      const closedX = L - 0.04;
      mv.position.x = closedX;
      g.add(mv);
      cyl(mv, 0.0065, 0.18, mats.satin, 0, boltY, zBar, 'x', 16);
      box(mv, 0.012, 0.044, 0.013, mats.satin, -0.05, boltY + 0.026, zBar, 'tay-keo-chot');
      box(mv, 0.026, 0.012, 0.02, mats.hardware, -0.05, boltY + 0.05, zBar - 0.004);
      lockParts.push({ obj: mv, axis: 'x', closed: closedX, delta: -BOLT_TRAVEL, type: 'slide' });
      marker(g, 'latch', L - 0.07, boltY, BACK);
    }

    // Bát nhận chốt ngang + chốt nền (cánh bị động)
    if (role.passive) {
      box(g, 0.055, 0.052, 0.006, mats.hardware, L - 0.0325, boltY, BACK - 0.003, 'bat-nhan-chot');
      guide(g, L - 0.0325, boltY, zBar, 0.036);

      const sx = L - 0.035;
      const zr = BACK - 0.011;
      for (const gy of [0.06, 0.14]) {
        box(g, 0.034, 0.025, 0.022, mats.hardware, sx, gy, zr);
        batch.screw(g, sx - 0.012, gy, zr - 0.011, [0, 0, -1]);
        batch.screw(g, sx + 0.012, gy, zr - 0.011, [0, 0, -1]);
      }
      const rod = new THREE.Group();
      rod.name = 'chot-nen';
      const closedY = -(BOTTOM + 0.03) + 0.12;
      rod.position.y = closedY;
      g.add(rod);
      cyl(rod, 0.0055, 0.24, mats.satin, sx, 0, zr, 'y', 14);
      box(rod, 0.012, 0.012, 0.03, mats.satin, sx, 0.17 - closedY, zr - 0.018, 'tay-gat-chot-nen');
      lockParts.push({ obj: rod, axis: 'y', closed: closedY, delta: SHOOT_TRAVEL, type: 'shoot' });
      marker(g, 'shoot', sx, 0.12, BACK);
      passiveInfo = { body: g, point: new THREE.Vector3(sx, -BOTTOM, zr) };
    }
    return g;
  }

  // ---------- Hai bên cổng ----------
  for (const dir of [1, -1]) {
    const left = dir === 1;
    const side = new THREE.Group();
    side.name = left ? 'ben-trai' : 'ben-phai';
    side.scale.x = dir;
    root.add(side);

    const axisX = -w / 2 + AXIS_X_OFF;
    const zAxis = -(GJ + D / 2);
    const s = -w / 2 + JAMB_GAP - axisX;
    const outer = new THREE.Group();
    outer.name = 'canh-ngoai-truc';
    outer.position.set(axisX, 0, zAxis);
    side.add(outer);

    const outerRole = perSide === 2
      ? { name: 'canh-ngoai', meeting: false, variant: 'A' }
      : { name: 'canh-giua', meeting: true, active: left, passive: !left, variant: 'A' };
    const ob = leafBody(outer, outerRole);
    ob.position.set(s, BOTTOM, GJ + D / 2);
    if (left) marker(ob, 'weld', STILE, H - RAIL / 2, D / 2);

    // Bản lề trụ: cối nằm sau cánh (mặt trong), bát lệch tâm
    for (const y of hingeYs) {
      jambHingeFixed(side, axisX, y, zAxis);
      hingeHalf(outer, 0, y, 0, -1, 1, true, GJ);
    }
    if (left) marker(side, 'hinge', axisX, hingeYs[1], zAxis);

    let fold = null;
    if (perSide === 2) {
      // Bản lề gập: cối nằm sau mặt trong của hai cánh
      const xf = s + L + JOINT / 2;
      const zf = GJ - GF;
      fold = new THREE.Group();
      fold.name = 'canh-giua-truc';
      fold.position.set(xf, 0, zf);
      outer.add(fold);
      const ib = leafBody(fold, { name: 'canh-giua', meeting: true, active: left, passive: !left, variant: 'B' });
      ib.position.set(JOINT / 2, BOTTOM, GF + D / 2);
      for (const y of hingeYs) {
        hingeHalf(outer, xf, y, zf, -1, 1, false, GF);
        hingeHalf(fold, 0, y, 0, 1, 1, true, GF);
      }
      if (left) marker(outer, 'foldHinge', xf, hingeYs[1], zf);
    }
    sides.push({ outer, fold });
  }

  // ---------- Khung bao: 2 trụ thép + dầm trên ----------
  const jambH = h + 0.02;
  for (const sx of [-1, 1]) {
    const x = sx * (w / 2 + JAMB_W / 2);
    box(root, JAMB_W, jambH, JAMB_D, mats.frame, x, jambH / 2, JAMB_Z, 'tru-khung-bao');
    box(root, 0.09, 0.006, 0.11, mats.hardware, x, 0.003, JAMB_Z, 'de-tru');
    for (const dz of [-0.038, 0.038]) batch.bolt(root, x + sx * 0.022, 0.006, JAMB_Z + dz, [0, 1, 0]);
    for (const zs of [1, -1]) {
      const zf = JAMB_Z + (zs * JAMB_D) / 2;
      batch.seam(root, [x - JAMB_W / 2, 0.0075, zf], [x + JAMB_W / 2, 0.0075, zf], [0, 0.6, zs * 0.8]);
      batch.seam(root, [x - JAMB_W / 2, jambH, zf], [x + JAMB_W / 2, jambH, zf], [0, 0, zs]);
    }
  }
  box(root, w + 2 * JAMB_W, 0.07, JAMB_D, mats.frame, 0, jambH + 0.035, JAMB_Z, 'dam-tren');
  marker(root, 'center', 0, h * 0.55, 0);

  // ---------- Trụ đá ốp + đèn trụ ----------
  const pw = 0.4;
  const pd = 0.45;
  const ph = h + 0.42;
  if (withPillars) {
    for (const sx of [-1, 1]) {
      const x = sx * (w / 2 + JAMB_W + pw / 2);
      box(root, pw, ph, pd, mats.stone, x, ph / 2, -0.005, 'tru-da');
      box(root, pw + 0.07, 0.09, pd + 0.06, mats.stone, x, ph + 0.045, -0.005);
      box(root, pw + 0.02, 0.07, pd + 0.02, mats.stone, x, 0.035, -0.005);
      for (let y = 0.68; y < ph - 0.1; y += 0.66) box(root, pw + 0.002, 0.003, pd + 0.002, mats.mortar, x, y, -0.005);
      const lz = -0.005 + pd / 2;
      const ly = ph - 0.62;
      box(root, 0.11, 0.25, 0.055, mats.lampBody, x, ly, lz + 0.0275);
      box(root, 0.085, 0.14, 0.014, mats.diffuser, x, ly + 0.005, lz + 0.059);
      for (let k = 0; k < 4; k++) box(root, 0.09, 0.012, 0.02, mats.lampBody, x, ly - 0.05 + k * 0.035, lz + 0.068);
    }
  }

  // ---------- Đế nhận chốt nền âm sàn ----------
  root.updateMatrixWorld(true);
  if (passiveInfo) {
    const wp = passiveInfo.body.localToWorld(passiveInfo.point.clone());
    box(root, 0.045, 0.012, 0.045, mats.hardware, wp.x, 0.006, wp.z, 'de-nhan-chot-nen');
    cyl(root, 0.0068, 0.0025, mats.dark, wp.x, 0.0125, wp.z, 'y', 16);
    batch.screw(root, wp.x - 0.016, 0.012, wp.z, [0, 1, 0]);
    batch.screw(root, wp.x + 0.016, 0.012, wp.z, [0, 1, 0]);
  }

  batch.flush();

  // ---------- Hoạt cảnh ----------
  function setOpening(t, manualBolt = 0) {
    const tt = clamp01(t);
    const released = Math.min(1, tt / 0.08);
    for (const lp of lockParts) {
      const k = lp.type === 'slide' ? Math.max(released, manualBolt) : released;
      lp.obj.position[lp.axis] = lp.closed + lp.delta * k;
    }
    if (layout === 'fold4') {
      const fold = ease(clamp01((tt - 0.08) / (FOLD_END - 0.08)));
      const swing = ease(clamp01((tt - FOLD_END) / (1 - FOLD_END)));
      for (const sd of sides) {
        sd.fold.rotation.y = fold * Math.PI;
        sd.outer.rotation.y = (swing * Math.PI) / 2;
      }
    } else {
      const swing = ease(clamp01((tt - 0.08) / 0.92));
      for (const sd of sides) sd.outer.rotation.y = (swing * Math.PI) / 2;
    }
  }
  setOpening(0);

  function getAnchor(name) {
    const o = anchors[name];
    if (!o) return null;
    o.updateWorldMatrix(true, false);
    return o.getWorldPosition(new THREE.Vector3());
  }

  const dims = { w, h, H, L, n, layout, pillarOuter: w / 2 + JAMB_W + (withPillars ? pw : 0), leafX0: -w / 2 + JAMB_GAP, handY, boltY, hingeYs };
  const stats = batch.stats;

  // ---------- Bảng linh kiện ----------
  const hingeJoints = layout === 'fold4' ? 4 : 2;
  const rows = [
    ['Tổng thể cổng', 1, `${mm(w)} × ${mm(h)}`, mm(D), 'Khổ thông thủy giữa hai trụ khung bao; chiều sâu là sâu khung cánh.'],
    ['Cánh cổng', n, `${mm(H)} × ${mm(L)}`, mm(D), `${layout === 'fold4' ? 'Mỗi bên 2 cánh: cánh giữa gập ra sau cánh ngoài rồi cả cặp quay' : 'Mỗi bên 1 cánh mở quay'} vào trong sân. Khe chân ${mm(BOTTOM)}, khe giữa cánh ${mm(JOINT)}.`],
    ['Thanh khung đứng', 2 * n, `${mm(H)} × ${mm(STILE)}`, mm(D), 'Thép hộp; độ dày thành hộp chưa chốt.'],
    ['Thanh khung ngang', 2 * n, `${mm(L - 2 * STILE)} × ${mm(RAIL)}`, mm(D), 'Hàn góc vào thanh đứng, hàn cả hai mặt.'],
    ['Nắp bịt đầu thanh đứng', 2 * n, '57 × 57', '3', 'Hàn kín chống nước đọng.'],
  ];
  if (!isLayout) rows.push(['Tấm pano', n, `${mm(H - 0.12)} × ${mm(L - 0.1)}`, '3', 'Thép tấm; độ dày dùng để dựng minh hoạ.']);
  if (p.infill === 'slats-v') {
    rows.push(['Lam trang trí đứng', 4 * n, `${mm(decor.wh - 0.006)} × ${mm(((decor.ww - 0.008) / 4) * 0.78)}`, '26', 'Nền thép kín phía sau lam.']);
    rows.push(['Viền ô trang trí (2 mặt)', 2 * n, `${mm(decor.wh + 0.035)} × ${mm(decor.ww + 0.035)}`, '13 / 12', 'Bản viền 18 mm, vát cạnh 1,5 mm.']);
    rows.push(['Lỗ tròn trang trí', count.holes, 'Ø16', 'Xuyên tấm', `Mỗi cánh 2 cụm × 3 hàng × ${decor.cols} lỗ.`]);
  } else if (p.infill === 'cnc') {
    rows.push(['Ô hoa văn CNC', n, `${mm(decor.wh)} × ${mm(decor.ww)}`, 'Cắt xuyên tấm', `${decor.perLeaf} lỗ hình lá mỗi cánh, tổng ${count.cnc} lỗ.`]);
    rows.push(['Viền ô CNC (2 mặt)', 2 * n, `${mm(decor.wh + 0.035)} × ${mm(decor.ww + 0.035)}`, '13 / 12', 'Bản viền 18 mm.']);
  } else if (p.infill === 'slats-h') {
    rows.push(['Gân sọc ngang', count.ribs, `Dài tới ${mm(count.ribLen)} × 28`, '12', `Bước ${mm(decor.pitch)}; hàn hai đầu lên mặt tấm.`]);
  }
  for (const t of tallies.values()) rows.push([t.name, t.qty, t.size, t.thick, t.note]);
  rows.push(['Thanh giằng mặt trong', 2 * n, `${mm(L - 2 * STILE)} × 40`, isLayout ? '20' : '30', `Tâm cao ${mm(BOTTOM + H * 0.2)} / ${mm(BOTTOM + H * 0.8)}; hàn hai đầu.`]);
  if (count.hand) {
    rows.push(['Ô luồn tay', count.hand, `${mm(HAND.w)} × ${mm(HAND.h)}`, 'Xuyên cánh', `Trên các cánh giữa; tâm cao ${mm(BOTTOM + handY)}.`]);
    rows.push(['Viền ô luồn tay (2 mặt) + lòng', count.hand, `${mm(HAND.w + 0.028)} × ${mm(HAND.h + 0.028)}`, '12 / 10 / lòng 3', '4 vít mỗi mặt.']);
  }
  if (p.handle) rows.push([`Tay nắm ${p.handle === 'dong' ? 'đồng' : 'inox'} dài`, 2, `Dài ${mm(Math.min(0.75, H * 0.3))}`, 'Ø27', 'Chân Ø16, đế Ø32; lắp mặt ngoài hai cánh giữa.']);
  if (p.lock === 'smart') rows.push(['Khóa điện tử mặt ngoài + thân trong', 1, '300 × 62', '20', 'Bàn phím số, tay gạt hai mặt; chốt ngang cơ hạ thấp xuống dưới khóa.']);
  rows.push(['Bản lề cối có bát lệch tâm', hingeJoints * 3, 'Cối Ø28 × 100', 'Chốt Ø11', `Toàn bộ gắn MẶT TRONG (phía sân), không lộ ra mặt đường. 3 bộ × ${hingeJoints} mối nối; tâm cao ${hingeYs.map(mm).join(' / ')}.`]);
  rows.push(['Bát bản lề trụ (chữ L)', 6, `${mm(AXIS_X_OFF + JAMB_W / 2 + 0.012)} × 50`, '12', 'Hàn vào mặt trong trụ khung bao, đưa trục bản lề lùi sau cánh.']);
  rows.push(['Chốt ngang', 1, 'Dài 180', 'Ø13', `Hành trình ${mm(BOLT_TRAVEL)}; tâm cao ${mm(BOTTOM + boltY)}; tự rút trước khi mở.`]);
  rows.push(['Đế chốt ngang + 2 khoen dẫn', 1, '195 × 52', '6', 'Bắt 4 vít qua khoen vào bát mã hàn sau cánh.']);
  rows.push(['Bát mã đỡ khóa', 1, '150 × 64', mm(blockDepth()), 'Thép đặc, hàn trên và dưới.']);
  rows.push(['Bát nhận chốt ngang', 1, '55 × 52', '6', 'Trên cánh đối diện, cùng trục chốt.']);
  rows.push(['Chốt nền', 1, 'Dài 240', 'Ø11', `Hành trình ${mm(SHOOT_TRAVEL)}; 2 khoen dẫn, tay gạt.`]);
  rows.push(['Đế nhận chốt nền âm sàn', 1, '45 × 45', '12', 'Bắt 2 vít xuống nền.']);
  rows.push(['Khung bao (2 trụ + dầm)', 1, `${mm(w + 2 * JAMB_W)} × ${mm(jambH + 0.07)}`, mm(JAMB_D), 'Trụ thép 50 × 70, đế bắt bulông nở.']);
  rows.push(['Bulông lục giác + long đen', stats.bolts, 'M8', '—', 'Bản lề và đế trụ khung bao.']);
  rows.push(['Vít đầu tròn inox', stats.screws, 'M5', '—', 'Đế chốt, khoen dẫn, khóa, viền ô luồn tay.']);
  rows.push(['Đường hàn', stats.seams, `Tổng ≈ ${mm(stats.weldLength)} mm`, '—', 'Góc khung, thanh chia, lam, thanh giằng, bản lề, khung bao.']);

  function blockDepth() {
    return isLayout ? 0.02 : SHEET_Z - BACK;
  }

  root.userData.setColor = setColor;
  root.userData.groundY = 0;

  const shieldRow = shieldMeshes.length
    ? ['Tấm chắn mặt trong (tuỳ chọn)', shieldArea.n, shieldArea.size, '3', 'Tấm kín sơn màu khung, cách sau tấm CNC 3 mm: che hoa văn phía sân, hoa văn mặt ngoài nổi trên nền sẫm.']
    : null;
  function setShield(on) {
    for (const m of shieldMeshes) m.visible = on;
  }

  return { group: root, setOpening, setColor, getAnchor, dims, partsRows: rows, stats, hasShield: shieldMeshes.length > 0, setShield, shieldRow };
}

// ---------- Đường kích thước ----------
function makeLabel(text, width) {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = 'rgba(251,247,238,0.95)';
  ctx.fillRect(0, 0, 1024, 128);
  ctx.fillStyle = '#5c4524';
  ctx.font = '600 56px Segoe UI, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(text, 512, 84);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false }));
  sprite.scale.set(width, (width * 128) / 1024, 1);
  sprite.renderOrder = 11;
  return sprite;
}

export function buildDimensions(gate) {
  const { w, h, L, pillarOuter, leafX0 } = gate.dims;
  const g = new THREE.Group();
  g.name = 'duong-kich-thuoc';
  const mat = new THREE.LineBasicMaterial({ color: 0xb4874a, depthTest: false, transparent: true });
  const z = 0.4;
  const seg = (a, b) => {
    const geo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(...a), new THREE.Vector3(...b)]);
    const line = new THREE.Line(geo, mat);
    line.renderOrder = 10;
    g.add(line);
  };
  const dimH = (x0, x1, y, text, width) => {
    seg([x0, y, z], [x1, y, z]);
    for (const x of [x0, x1]) seg([x, y - 0.05, z], [x, y + 0.05, z]);
    const lb = makeLabel(text, width);
    lb.position.set((x0 + x1) / 2, y + 0.08, z);
    g.add(lb);
  };
  dimH(-w / 2, w / 2, h + 0.32, `Rộng ${mm(w)} mm`, 0.75);
  dimH(leafX0, leafX0 + L, 0.22, `Cánh ${mm(L)} mm`, 0.62);
  const x = -pillarOuter - 0.25;
  seg([x, 0, z], [x, h, z]);
  for (const y of [0, h]) seg([x - 0.05, y, z], [x + 0.05, y, z]);
  const lb = makeLabel(`Cao ${mm(h)} mm`, 0.62);
  lb.position.set(x - 0.05, h / 2, z);
  g.add(lb);
  return g;
}
