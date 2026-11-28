// Ba nhóm sản phẩm dựng 3D theo ảnh trên trang chính: xích đu / võng khung thép, mái che khung kèo, lan can ban công.
// Quy ước như gate-builder: mặt trước +Z, chiều rộng dọc trục X, nền y = 0, đơn vị mét.
// ctx = { metal, concrete, lamp } (metal đổi được màu sơn).
import * as THREE from 'three';

const shadowed = (m) => {
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
};
const mat = (color, rough = 0.8, metal = 0, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra });

function box(parent, w, h, d, material, x, y, z) {
  const m = shadowed(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material));
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}
function cyl(parent, r, h, material, x, y, z, seg = 16) {
  const m = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), material));
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}
// Thanh vuông tiết diện tw × td nối hai điểm a → b
function beam(parent, a, b, tw, td, material) {
  const va = new THREE.Vector3(...a);
  const vb = new THREE.Vector3(...b);
  const len = va.distanceTo(vb);
  const m = shadowed(new THREE.Mesh(new THREE.BoxGeometry(tw, len, td), material));
  m.position.copy(va).add(vb).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), vb.clone().sub(va).normalize());
  parent.add(m);
  return m;
}
function plant(parent, x, z, s = 1, potMat) {
  const pot = cyl(parent, 0.2 * s, 0.34 * s, potMat, x, 0.17 * s, z, 20);
  pot.scale.x = 1;
  const leaf = mat('#3f7a3a', 0.9);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const l = shadowed(new THREE.Mesh(new THREE.SphereGeometry(0.13 * s, 10, 8), leaf));
    l.scale.set(0.8, 2.2, 0.8);
    l.position.set(x + Math.cos(a) * 0.12 * s, 0.34 * s + 0.3 * s, z + Math.sin(a) * 0.12 * s);
    l.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5);
    parent.add(l);
  }
}
const paving = () => mat('#b9bcbc', 0.95);

// =====================================================================================
// XÍCH ĐU / VÕNG KHUNG THÉP
// =====================================================================================
export function buildSwingSeat(ctx, p) {
  const g = new THREE.Group();
  const metal = ctx.metal;
  const w = p.w || 2.4;
  const d = p.d || 1.7;
  const h = p.h || 2.1;
  const fabric = mat('#4d5256', 0.95);
  const fabric2 = mat('#8a8f92', 0.95);

  box(g, w + 1.4, 0.05, d + 1.2, paving(), 0, -0.025, 0);

  // khung chữ A hai bên
  for (const sx of [-1, 1]) {
    const x = sx * (w / 2);
    for (const sz of [-1, 1]) beam(g, [x, 0.0, sz * (d / 2)], [x, h, sz * 0.03], 0.07, 0.07, metal);
    box(g, 0.06, 0.06, d, metal, x, 0.03, 0); // thanh đáy dọc
    box(g, 0.05, 0.05, 0.05, metal, x, h + 0.01, 0);
  }
  box(g, w + 0.2, 0.09, 0.09, metal, 0, h + 0.03, 0); // xà ngang
  for (const sz of [-1, 1]) box(g, w, 0.05, 0.05, metal, 0, 0.12, sz * (d / 2) * 0.86); // giằng đáy

  // phần ghế treo — quay quanh xà ngang
  const pivot = new THREE.Group();
  pivot.position.set(0, h, 0);
  g.add(pivot);

  const seatW = Math.min(w - 0.55, p.seatW || 1.7);
  const seatY = 0.5 - h; // cao 0,5 m so với nền
  const armY = seatY + 0.3;
  const ex = seatW / 2 + 0.04;

  // dây xích: 2 sợi mỗi đầu ghế, hơi loe ra
  const linkGeo = new THREE.TorusGeometry(0.012, 0.0034, 6, 10);
  const links = [];
  const chainDefs = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) chainDefs.push([new THREE.Vector3(sx * ex, 0, sz * 0.05), new THREE.Vector3(sx * ex, armY, sz * 0.27)]);
  for (const [a, b] of chainDefs) {
    const len = a.distanceTo(b);
    const n = Math.round(len / 0.03);
    const dir = b.clone().sub(a).normalize();
    for (let i = 0; i < n; i++) links.push({ pos: a.clone().lerp(b, (i + 0.5) / n), dir, odd: i % 2 });
  }
  const chainMat = mat('#2b2e30', 0.5, 0.7);
  const inst = new THREE.InstancedMesh(linkGeo, chainMat, links.length);
  inst.castShadow = true;
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const qTwist = new THREE.Quaternion();
  links.forEach((l, i) => {
    q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), l.dir);
    if (l.odd) q.multiply(qTwist.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2));
    m4.compose(l.pos, q, new THREE.Vector3(1, 1.55, 1));
    inst.setMatrixAt(i, m4);
  });
  pivot.add(inst);

  // khung ghế + đệm
  box(pivot, seatW, 0.05, 0.64, metal, 0, seatY, 0);
  for (const sx of [-1, 1]) {
    box(pivot, 0.05, 0.05, 0.64, metal, sx * (seatW / 2), seatY + 0.045, 0);
    for (const sz of [-1, 1]) box(pivot, 0.04, 0.3, 0.04, metal, sx * (seatW / 2), seatY + 0.17, sz * 0.27); // chân tay vịn
    box(pivot, 0.07, 0.04, 0.62, metal, sx * (seatW / 2), armY, -0.01); // tay vịn
    // sườn lưng nghiêng
    beam(pivot, [sx * (seatW / 2 - 0.02), seatY + 0.04, -0.29], [sx * (seatW / 2 - 0.02), seatY + 0.66, -0.4], 0.04, 0.04, metal);
  }
  box(pivot, seatW, 0.04, 0.04, metal, 0, seatY + 0.66, -0.4);
  box(pivot, seatW - 0.16, 0.14, 0.56, fabric, 0, seatY + 0.1, 0.02);
  const back = box(pivot, seatW - 0.2, 0.5, 0.12, fabric, 0, seatY + 0.42, -0.33);
  back.rotation.x = -0.2;
  const pillowMat = [fabric2, fabric, fabric2];
  [-0.5, 0, 0.5].forEach((k, i) => {
    const pl = box(pivot, 0.38, 0.36, 0.1, pillowMat[i], (seatW / 4) * k * 1.6, seatY + 0.37, -0.22);
    pl.rotation.set(-0.35, k * 0.25, k * 0.12);
  });

  // chậu cây trang trí
  const pot = mat('#7b7f80', 0.9);
  plant(g, -(w / 2 + 0.55), -0.4, 1.3, pot);
  plant(g, w / 2 + 0.55, 0.45, 1.1, pot);

  // chuyển động: nút "Đưa xích đu" làm ghế đưa qua lại và tắt dần
  let amp = 0;
  let phase = 0;
  g.userData.motion = {
    labelOff: 'Đưa xích đu',
    labelOn: 'Dừng xích đu',
    update(on, dt) {
      amp += ((on ? 0.2 : 0) - amp) * Math.min(1, dt * (on ? 2.5 : 1.2));
      phase += dt * 2.2;
      pivot.rotation.x = amp * Math.sin(phase);
    },
  };
  return g;
}

export function buildHammock(ctx, p) {
  const g = new THREE.Group();
  const metal = ctx.metal;
  const L = p.w || 3.4; // chiều dài khung
  const W = p.d || 1.0;
  const hk = p.h || 1.25; // cao điểm treo
  box(g, L + 1.0, 0.05, W + 1.2, paving(), 0, -0.025, 0);

  // hai đầu khung chữ A + thanh đáy dọc
  for (const sx of [-1, 1]) {
    const x = sx * (L / 2);
    for (const sz of [-1, 1]) beam(g, [x, 0, sz * (W / 2)], [x, hk, 0], 0.06, 0.06, metal);
    box(g, 0.08, 0.06, 0.08, metal, x, hk + 0.015, 0);
    cyl(g, 0.012, 0.09, metal, x, hk - 0.04, 0, 10); // móc treo
  }
  for (const sz of [-1, 1]) box(g, L, 0.05, 0.05, metal, 0, 0.03, sz * (W / 2));
  box(g, 0.05, 0.05, W, metal, -L / 2, 0.03, 0);
  box(g, 0.05, 0.05, W, metal, L / 2, 0.03, 0);
  box(g, L, 0.045, 0.045, metal, 0, 0.42, 0); // thanh giằng giữa (đỡ hai đầu)

  // tấm võng căng giữa hai móc (võng vải, độ trũng hình xích đạo)
  const segX = 40;
  const segZ = 10;
  const geo = new THREE.PlaneGeometry(1, 1, segX, segZ);
  const pos = geo.attributes.position;
  const hw = 0.42; // nửa bề rộng tấm võng
  const span = L - 0.3;
  const sag = 0.62;
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i) + 0.5; // 0..1 dọc chiều dài
    const v = pos.getY(i); // -0.5..0.5 ngang
    const x = (u - 0.5) * span;
    const t = (u - 0.5) * 2;
    const y = hk - 0.08 - sag * (1 - t * t) - 0.1 * (1 - Math.pow(2 * v, 2)) * (1 - t * t);
    const z = v * 2 * hw * (0.55 + 0.45 * (1 - t * t));
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  const cloth = new THREE.MeshStandardMaterial({ color: '#d9cdb4', roughness: 0.95, side: THREE.DoubleSide });
  // tấm võng + gối nằm trong nhóm quay quanh đường móc treo
  const swingG = new THREE.Group();
  swingG.position.set(0, hk, 0);
  g.add(swingG);
  const sheet = shadowed(new THREE.Mesh(geo, cloth));
  sheet.position.y = -hk;
  swingG.add(sheet);
  const pillow = shadowed(new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 10), mat('#6c7377', 0.95)));
  pillow.scale.set(1.4, 0.55, 1);
  pillow.position.set(-span * 0.27, -0.08 - sag * 0.74 + 0.1, 0);
  swingG.add(pillow);

  let phase = 0;
  let amp = 0;
  g.userData.motion = {
    labelOff: 'Đưa võng',
    labelOn: 'Dừng võng',
    update(on, dt) {
      amp += ((on ? 0.06 : 0) - amp) * Math.min(1, dt * (on ? 2 : 1.2));
      phase += dt * 2.0;
      swingG.rotation.x = amp * Math.sin(phase);
    },
  };
  plant(g, -(L / 2 + 0.6), 0.3, 1.2, mat('#7b7f80', 0.9));
  return g;
}

// =====================================================================================
// MÁI CHE KHUNG KÈO
// =====================================================================================
export function buildPergola(ctx, p) {
  const g = new THREE.Group();
  const metal = ctx.metal;
  const w = p.w || 4.2;
  const d = p.d || 3.2;
  const h = p.h || 2.7; // cao trụ phía trước
  const rise = p.rise ?? 0.3; // phía sau cao hơn → mái dốc ra trước
  const wallMount = p.mount === 'wall';
  const roofMat = new THREE.MeshPhysicalMaterial({
    color: p.roof === 'glass' ? '#a9d4e0' : '#c9d9e0', roughness: 0.15, metalness: 0, transparent: true, opacity: p.roof === 'glass' ? 0.38 : 0.5,
    side: THREE.DoubleSide, clearcoat: 0.6,
  });

  box(g, w + 1.2, 0.1, d + 1.2, paving(), 0, -0.05, 0);
  const zB = -d / 2;
  const zF = d / 2;
  const hB = h + rise;

  if (wallMount) {
    const wall = mat('#f0eee8', 0.92);
    box(g, w + 1.4, hB + 0.9, 0.28, wall, 0, (hB + 0.9) / 2, zB - 0.14);
    box(g, 1.1, 1.5, 0.05, mat('#1c2023', 0.3, 0.4), -w * 0.22, 1.55, zB + 0.005); // cửa kính sau tường
    box(g, 1.1, 1.5, 0.05, mat('#1c2023', 0.3, 0.4), w * 0.22, 1.55, zB + 0.005);
  }

  // trụ
  const postPos = [];
  const nx = w > 5.2 ? 3 : 2;
  for (let i = 0; i < nx; i++) {
    const x = -w / 2 + (w * i) / (nx - 1);
    postPos.push([x, zF, h]);
    if (!wallMount) postPos.push([x, zB, hB]);
  }
  for (const [x, z, ph] of postPos) {
    box(g, 0.11, ph, 0.11, metal, x, ph / 2, z);
    box(g, 0.2, 0.012, 0.2, metal, x, 0.006, z);
  }
  // xà dọc trước/sau
  box(g, w + 0.5, 0.18, 0.1, metal, 0, h + 0.09, zF);
  box(g, w + 0.5, 0.18, 0.1, metal, 0, hB + 0.09, zB);
  // xà ngang liên kết trụ phía sau với trước (bên hông)
  if (!wallMount) for (const x of [-w / 2, w / 2]) beam(g, [x, hB + 0.06, zB], [x, h + 0.06, zF], 0.09, 0.14, metal);

  // kèo: hai đầu thò ra, độ dốc theo xà
  const slope = (hB - h) / d;
  const over = 0.35;
  const yAt = (z) => h + 0.19 + (zF - z) * slope;
  const nR = Math.max(6, Math.round(w / 0.55));
  for (let i = 0; i <= nR; i++) {
    const x = -w / 2 - 0.2 + ((w + 0.4) * i) / nR;
    beam(g, [x, yAt(zB - (wallMount ? 0 : over)), zB - (wallMount ? 0 : over)], [x, yAt(zF + over), zF + over], 0.055, 0.1, metal);
  }
  // xà gồ ngang đỡ tấm lợp
  const nP = 4;
  for (let i = 0; i <= nP; i++) {
    const z = zB + ((d + over) * i) / nP;
    box(g, w + 0.45, 0.04, 0.045, metal, 0, yAt(z) + 0.07, z);
  }
  // tấm lợp
  const roofLen = Math.hypot(d + over + (wallMount ? 0 : over), (hB - h) * (1 + (over * 2) / d));
  const roof = shadowed(new THREE.Mesh(new THREE.BoxGeometry(w + 0.45, 0.012, roofLen), roofMat));
  const zMid = (zB - (wallMount ? 0 : over) + zF + over) / 2;
  roof.position.set(0, yAt(zMid) + 0.1, zMid);
  roof.rotation.x = Math.atan(slope);
  roof.castShadow = false;
  g.add(roof);

  // đèn thả
  const lampBody = mat('#2d3033', 0.5, 0.6);
  const glow = new THREE.MeshStandardMaterial({ color: '#fff0c8', emissive: '#ffcf70', emissiveIntensity: 0.9 });
  for (const x of [-w * 0.2, w * 0.2]) {
    const z = 0.1;
    cyl(g, 0.004, 0.5, lampBody, x, yAt(z) - 0.15, z, 6);
    cyl(g, 0.08, 0.2, lampBody, x, yAt(z) - 0.5, z, 6);
    cyl(g, 0.055, 0.14, glow, x, yAt(z) - 0.5, z, 12);
  }

  // bàn ghế
  if (p.furniture !== false) {
    const wood = mat('#8b6b49', 0.7);
    const seat = mat('#3a3f42', 0.8);
    const tw = Math.min(1.8, w * 0.42);
    box(g, tw, 0.05, 0.95, wood, 0, 0.75, 0.1);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(g, 0.06, 0.73, 0.06, metal, sx * (tw / 2 - 0.08), 0.365, 0.1 + sz * 0.38);
    const chair = (x, z, rot) => {
      const c = new THREE.Group();
      box(c, 0.46, 0.05, 0.46, seat, 0, 0.45, 0);
      box(c, 0.46, 0.5, 0.04, seat, 0, 0.72, -0.21);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(c, 0.04, 0.44, 0.04, metal, sx * 0.2, 0.22, sz * 0.2);
      c.position.set(x, 0, z);
      c.rotation.y = rot;
      g.add(c);
    };
    for (const x of [-tw / 4 - 0.1, tw / 4 + 0.1]) {
      chair(x, 0.1 + 0.72, Math.PI);
      chair(x, 0.1 - 0.72, 0);
    }
    chair(-tw / 2 - 0.45, 0.1, Math.PI / 2);
    chair(tw / 2 + 0.45, 0.1, -Math.PI / 2);
  }
  const pot = mat('#4b4f52', 0.9);
  plant(g, -w / 2 - 0.45, zF - 0.2, 1.5, pot);
  plant(g, w / 2 + 0.4, zF - 0.5, 1.2, pot);
  return g;
}

// =====================================================================================
// LAN CAN BAN CÔNG
// =====================================================================================
export function buildBalcony(ctx, p) {
  const g = new THREE.Group();
  g.userData.groundY = -0.22;
  const metal = ctx.metal;
  const w = p.w || 4.2;
  const h = p.h || 1.1;
  const white = mat('#f3f1ec', 0.92);
  const dark = mat('#2a2c2e', 0.6, 0.3);

  // sàn ban công + mép trắng + chắn nước
  box(g, w + 0.5, 0.22, 1.3, white, 0, -0.11, -0.1);
  box(g, w + 0.5, 0.04, 1.3, mat('#85888a', 0.9), 0, 0.02, -0.1);
  box(g, w + 0.56, 0.05, 0.16, dark, 0, 0.045, 0.5);
  // tường nhà phía sau + cửa kính
  box(g, w + 0.5, 3.0, 0.3, white, 0, 1.5, -0.9);
  const glass = new THREE.MeshStandardMaterial({ color: '#1d262b', roughness: 0.15, metalness: 0.4 });
  const fx = [-w * 0.25, w * 0.25];
  for (const x of fx) {
    box(g, 1.05, 1.9, 0.04, glass, x, 1.2, -0.74);
    for (const sx of [-1, 1]) box(g, 0.05, 1.96, 0.07, dark, x + sx * 0.54, 1.2, -0.735);
    box(g, 1.15, 0.05, 0.07, dark, x, 2.17, -0.735);
    box(g, 1.15, 0.05, 0.07, dark, x, 0.27, -0.735);
  }
  box(g, w + 0.5, 0.12, 0.5, white, 0, 2.95, -0.75); // mái đua

  // lan can
  const zR = 0.42;
  const nPost = Math.max(2, Math.ceil(w / 1.5) + 1);
  for (let i = 0; i < nPost; i++) {
    const x = -w / 2 + (w * i) / (nPost - 1);
    box(g, 0.07, h, 0.07, metal, x, 0.065 + h / 2, zR);
    box(g, 0.1, 0.012, 0.1, metal, x, 0.07, zR); // đế
  }
  const top = 0.065 + h;
  box(g, w + 0.07, 0.04, 0.12, metal, 0, top - 0.02, zR); // tay vịn bản rộng
  box(g, w, 0.045, 0.045, metal, 0, 0.065 + 0.07, zR); // thanh dưới

  if (p.bars === 'h') {
    const n = 5;
    const y0 = 0.065 + 0.07;
    const y1 = top - 0.04;
    for (let i = 1; i <= n; i++) box(g, w, 0.028, 0.028, metal, 0, y0 + ((y1 - y0) * i) / (n + 1), zR);
  } else {
    const sp = p.spacing || 0.11;
    const y0 = 0.065 + 0.09;
    const y1 = top - 0.04;
    const cnt = Math.floor(w / sp);
    for (let i = 0; i <= cnt; i++) {
      const x = -w / 2 + sp / 2 + i * ((w - sp) / cnt);
      if (nPost && Math.abs(((x + w / 2) / (w / (nPost - 1))) % 1) < 0.03) continue;
      box(g, 0.022, y1 - y0, 0.022, metal, x, (y0 + y1) / 2, zR);
    }
  }
  return g;
}
