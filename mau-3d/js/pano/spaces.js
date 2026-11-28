// Không gian đặt sản phẩm để khách dễ hình dung: sân vườn sau nhà, phòng khách.
// Sản phẩm đặt ở gốc toạ độ, mặt nhìn chính +Z. Tường dùng mặt phẳng một mặt (nhìn từ ngoài vào thì trong suốt),
// nên xoay camera ra sau tường vẫn thấy sản phẩm.
import * as THREE from 'three';
import { makeNoiseTexture } from './parts.js';

const shadowed = (m) => {
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
};
const mat = (color, rough = 0.85, metal = 0, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra });
function box(parent, w, h, d, material, x, y, z) {
  const m = shadowed(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material));
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}
function cyl(parent, r1, r2, h, material, x, y, z, seg = 16) {
  const m = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, seg), material));
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}
// mặt phẳng tường nhìn từ một phía; normal: hướng mặt nhìn thấy
function wallPlane(parent, w, h, material, x, y, z, rotY) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
  m.position.set(x, y, z);
  m.rotation.y = rotY;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}
function texMat(seed, base, variance, repeat, draw, roughness = 0.9) {
  const map = makeNoiseTexture(seed, base, variance, { repeat, draw });
  return new THREE.MeshStandardMaterial({ map, roughness, metalness: 0 });
}
const planks = (count, color) => (ctx, size) => {
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  for (let i = 0; i <= count; i++) {
    ctx.beginPath();
    ctx.moveTo(0, (i * size) / count);
    ctx.lineTo(size, (i * size) / count);
    ctx.stroke();
  }
  for (let i = 0; i < count; i++) {
    const x = ((i * 97) % 100) / 100 * size;
    ctx.beginPath();
    ctx.moveTo(x, (i * size) / count);
    ctx.lineTo(x, ((i + 1) * size) / count);
    ctx.stroke();
  }
};
const grid = (n, color) => (ctx, size) => {
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  for (let i = 0; i <= n; i++) {
    const s = (i * size) / n;
    ctx.beginPath(); ctx.moveTo(s, 0); ctx.lineTo(s, size); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, s); ctx.lineTo(size, s); ctx.stroke();
  }
};

function tree(parent, x, z, s) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  cyl(g, 0.07 * s, 0.1 * s, 1.8 * s, mat('#5b4635', 0.9), 0, 0.9 * s, 0, 10);
  const leaves = [mat('#4f7a3c', 0.85), mat('#5f8d45', 0.85), mat('#3f6a33', 0.85)];
  leaves.forEach((m) => (m.flatShading = true));
  [[0, 2.15, 0, 0.95], [0.45, 1.9, 0.2, 0.7], [-0.4, 2.0, -0.25, 0.75], [0.1, 2.6, -0.1, 0.62]].forEach(([bx, by, bz, r], i) => {
    const m = shadowed(new THREE.Mesh(new THREE.IcosahedronGeometry(r * s, 1), leaves[i % 3]));
    m.position.set(bx * s, by * s, bz * s);
    g.add(m);
  });
  parent.add(g);
}
function shrub(parent, x, z, r, y0 = 0) {
  const m = mat('#3f6b35', 0.9);
  m.flatShading = true;
  const s = shadowed(new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), m));
  s.scale.set(1.25, 0.8, 1);
  s.position.set(x, y0 + r * 0.7, z);
  parent.add(s);
}
function potPlant(parent, x, z, s = 1) {
  cyl(parent, 0.17 * s, 0.13 * s, 0.36 * s, mat('#6f7476', 0.9), x, 0.18 * s, z, 20);
  const leaf = mat('#3f7a3a', 0.85);
  leaf.flatShading = true;
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const l = shadowed(new THREE.Mesh(new THREE.ConeGeometry(0.05 * s, 0.55 * s, 5), leaf));
    l.position.set(x + Math.cos(a) * 0.07 * s, 0.36 * s + 0.24 * s, z + Math.sin(a) * 0.07 * s);
    l.rotation.set(Math.sin(a) * 0.45, 0, -Math.cos(a) * 0.45);
    parent.add(l);
  }
}

// ---------------- Sân vườn sau nhà ----------------
export function buildGarden({ w = 2.6, d = 1.8 } = {}) {
  const g = new THREE.Group();
  g.name = 'khong-gian-san-vuon';
  const back = -Math.max(2.4, d / 2 + 1.6);
  // cỏ + sân lát đá dưới sản phẩm
  box(g, 16, 0.06, 13, texMat(23, [92, 130, 68], 36, [8, 6.5]), 0, -0.04, -1.2);
  box(g, w + 2.0, 0.04, d + 1.6, texMat(91, [178, 176, 170], 14, [(w + 2) / 1.2, (d + 1.6) / 1.2], grid(2, '#8d8a82')), 0, -0.02, 0);
  // đường đá bước tới cửa
  for (let i = 0; i < 3; i++) box(g, 0.6, 0.03, 0.4, mat('#c4c1b8', 0.9), -w / 2 - 0.6, -0.015, back + 1.1 + i * 0.6);
  // mặt sau nhà: tường trắng + cửa kính lùa + ốp gỗ
  const plaster = mat('#efede7', 0.92);
  box(g, 9, 3.3, 0.25, plaster, 0, 1.65, back - 0.12);
  box(g, 9.4, 0.18, 1.4, mat('#3a3e42', 0.7, 0.2), 0, 3.35, back + 0.45); // ô văng mái
  const glass = new THREE.MeshStandardMaterial({ color: '#30414a', metalness: 0.8, roughness: 0.1 });
  const frame = mat('#1c1f21', 0.5, 0.5);
  box(g, 3.6, 2.4, 0.04, glass, -1.2, 1.25, back + 0.02);
  for (let i = 0; i <= 3; i++) box(g, 0.05, 2.45, 0.07, frame, -3.0 + i * 1.2, 1.25, back + 0.04);
  for (const y of [0.05, 2.45]) box(g, 3.65, 0.05, 0.07, frame, -1.2, y, back + 0.04);
  const wood = texMat(57, [150, 106, 70], 18, [3, 1], planks(10, '#6b4a2d55'), 0.7);
  box(g, 2.2, 3.0, 0.06, wood, 2.6, 1.5, back + 0.03);
  box(g, 9, 0.15, 0.6, mat('#bdbab2', 0.85), 0, 0.075, back + 0.3); // bậc thềm
  // tường rào thấp hai bên + bụi cây
  for (const sx of [-1, 1]) {
    box(g, 0.2, 1.6, 9, plaster, sx * 6.5, 0.8, back + 4.5);
    for (let z = back + 0.6; z < back + 8.5; z += 0.9) shrub(g, sx * 5.9, z, 0.42 + 0.05 * Math.sin(z * 3));
  }
  tree(g, -4.6, back + 1.4, 1.1);
  tree(g, 4.4, back + 2.6, 0.95);
  potPlant(g, w / 2 + 0.7, -d / 2 + 0.1, 1.3);
  potPlant(g, -w / 2 - 0.6, d / 2 - 0.1, 1.1);
  // đèn sân vườn
  const lamp = new THREE.MeshStandardMaterial({ color: '#fff0c8', emissive: '#ffcf70', emissiveIntensity: 0.6 });
  for (const x of [-w / 2 - 1.2, w / 2 + 1.2]) {
    cyl(g, 0.03, 0.03, 0.7, frame, x, 0.35, d / 2 + 0.6, 8);
    cyl(g, 0.07, 0.07, 0.12, lamp, x, 0.76, d / 2 + 0.6, 12);
  }
  return g;
}

// ---------------- Phòng khách ----------------
export function buildLivingRoom({ w = 2.6, d = 1.8 } = {}) {
  const g = new THREE.Group();
  g.name = 'khong-gian-phong-khach';
  const RW = Math.max(6.4, w + 3.6);
  const RD = Math.max(5.2, d + 3.2);
  const backZ = -RD / 2;
  const leftX = -RW / 2;
  // sàn gỗ
  const floor = texMat(58, [168, 128, 92], 16, [RW / 1.6, RD / 1.6], planks(8, '#5d3f2655'), 0.6);
  box(g, RW, 0.04, RD, floor, 0, -0.02, 0);
  // tường sau + tường trái (một mặt)
  const paint = new THREE.MeshStandardMaterial({ color: '#f1ede4', roughness: 0.95, side: THREE.FrontSide });
  wallPlane(g, RW, 3.0, paint, 0, 1.5, backZ, 0);
  wallPlane(g, RD, 3.0, paint, leftX, 1.5, 0, Math.PI / 2);
  // phào chân tường
  const skirt = mat('#e4ded2', 0.8);
  box(g, RW, 0.1, 0.02, skirt, 0, 0.05, backZ + 0.01);
  box(g, 0.02, 0.1, RD, skirt, leftX + 0.01, 0.05, 0);
  // cửa sổ lớn tường sau + rèm
  const sky = new THREE.MeshStandardMaterial({ color: '#dceefa', emissive: '#cfe6f7', emissiveIntensity: 0.55, roughness: 0.4 });
  const frame = mat('#2a2d2f', 0.5, 0.4);
  const wx = RW * 0.18;
  box(g, 2.4, 1.8, 0.02, sky, wx, 1.45, backZ + 0.012);
  for (const x of [wx - 1.2, wx, wx + 1.2]) box(g, 0.05, 1.85, 0.05, frame, x, 1.45, backZ + 0.03);
  for (const y of [0.55, 2.35]) box(g, 2.45, 0.05, 0.05, frame, wx, y, backZ + 0.03);
  const curtain = mat('#e8e0cf', 0.95);
  for (const sx of [-1, 1]) {
    const c = box(g, 0.45, 2.5, 0.08, curtain, wx + sx * 1.45, 1.35, backZ + 0.1);
    c.scale.z = 1;
  }
  cyl(g, 0.015, 0.015, 3.6, frame, wx, 2.62, backZ + 0.12, 8).rotation.z = Math.PI / 2;
  // tranh treo tường trái
  box(g, 0.03, 0.7, 1.1, mat('#2b2d2e', 0.6), leftX + 0.02, 1.6, -0.4);
  box(g, 0.02, 0.6, 1.0, mat('#a7b7a2', 0.8), leftX + 0.04, 1.6, -0.4);
  // kệ tủ thấp tường trái + đèn cây + cây cảnh
  const woodDark = texMat(59, [110, 78, 52], 14, [1, 1], planks(4, '#3d281955'), 0.6);
  box(g, 0.42, 0.5, 1.8, woodDark, leftX + 0.23, 0.25, 0.9);
  box(g, 0.25, 0.3, 0.25, mat('#c9c3b5', 0.8), leftX + 0.23, 0.65, 0.4);
  cyl(g, 0.012, 0.012, 1.5, frame, RW / 2 - 0.6, 0.75, backZ + 0.5, 8);
  cyl(g, 0.16, 0.22, 0.3, new THREE.MeshStandardMaterial({ color: '#f4ead2', emissive: '#ffe3a8', emissiveIntensity: 0.5 }), RW / 2 - 0.6, 1.6, backZ + 0.5, 20);
  cyl(g, 0.15, 0.15, 0.03, frame, RW / 2 - 0.6, 0.015, backZ + 0.5, 20);
  potPlant(g, leftX + 0.4, backZ + 0.45, 1.5);
  // thảm dưới sản phẩm
  box(g, w + 1.0, 0.012, d + 0.6, mat('#c9bfae', 1), 0, 0.006, 0);
  box(g, w + 0.8, 0.013, d + 0.4, mat('#d9d0bf', 1), 0, 0.007, 0);
  // đèn trần (chỉ thân treo, không trần nhà để camera nhìn từ trên vẫn thấy)
  return g;
}
