// Võng xếp khung thép — dựng theo cấu tạo võng xếp phổ biến ở Việt Nam (Thái Sơn, Đại Thành, Minh Quốc…):
//
//   • Chân đế: hai thanh dọc nối giữa bằng ống lồng + chốt bấm (gập đôi được), hai đầu là chân ngang
//     rộng ~0,75 m, bịt cao su chống trượt.
//   • Cọc võng: mỗi đầu một khung chữ A gồm hai ống Ø32 bẻ khuỷu, chân cọc bắt chốt xoay vào chân ngang,
//     đỉnh cọc chụm lại, có hộp móc bạc đạn để treo võng.
//   • Thanh chống Ø27: từ bát giữa chân đế lên bát răng cưa 3 nấc trên cọc — đổi nấc là đổi độ nghiêng cọc,
//     tức chiều dài võng (khoảng 2,1–2,7 m).
//   • Lưới võng: thân lưới đan sọc màu, viền dây giềng; hai đầu có cây chặn (thanh căng) giữ lưới mở rộng,
//     từ cây chặn các sợi dây chụm hình quạt lên vòng treo ở móc.
//
// Kích thước mặc định theo thông số hãng công bố: dài 2,59 m × rộng 0,745 m × cao 0,79 m (khung Ø32 dày 1,2 mm).
// Trục: chiều dài võng dọc X, chiều rộng dọc Z, nền y = 0.
import * as THREE from 'three';

const shadowed = (m) => {
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
};
const mat = (color, rough = 0.8, metal = 0, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra });
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// Ống tròn hoặc hộp vuông nối hai điểm
function tube(parent, a, b, r, material, square = false) {
  const len = a.distanceTo(b);
  const geo = square ? new THREE.BoxGeometry(r * 2, len, r * 2) : new THREE.CylinderGeometry(r, r, len, 18);
  const m = shadowed(new THREE.Mesh(geo, material));
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize());
  parent.add(m);
  return m;
}
// Ống uốn qua nhiều điểm (mỗi khúc một ống + khớp tròn để che mối nối)
function bentTube(parent, pts, r, material, square = false) {
  for (let i = 0; i < pts.length - 1; i++) tube(parent, pts[i], pts[i + 1], r, material, square);
  if (!square) for (let i = 1; i < pts.length - 1; i++) {
    const j = shadowed(new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), material));
    j.position.copy(pts[i]);
    parent.add(j);
  }
}
function box(parent, w, h, d, material, x, y, z) {
  const m = shadowed(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material));
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

// Lưới võng đan: texture có lỗ (alphaTest), sọc màu chạy dọc thân võng
function netTexture(colors) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 256);
  const band = 256 / colors.length;
  const cell = 16; // 16 ô mỗi chiều texture
  ctx.lineWidth = 3.2;
  for (let b = 0; b < colors.length; b++) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, b * band, 256, band);
    ctx.clip();
    ctx.strokeStyle = colors[b];
    for (let k = -256; k <= 512; k += cell) {
      ctx.beginPath();
      ctx.moveTo(k, 0);
      ctx.lineTo(k + 256, 256);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(k, 256);
      ctx.lineTo(k + 256, 0);
      ctx.stroke();
    }
    // nút thắt ở giao điểm
    ctx.fillStyle = colors[b];
    for (let x = 0; x <= 256; x += cell) for (let y = 0; y <= 256; y += cell) {
      ctx.beginPath();
      ctx.arc(x + ((y / cell) % 2 ? cell / 2 : 0), y, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

const NET_COLORS = {
  'sac-mau': ['#d8343c', '#2f6fd1', '#27a35a', '#e36fa6', '#f2b632', '#2f6fd1', '#d8343c', '#27a35a'],
  do: ['#b5222c', '#c9303a', '#b5222c', '#d0a35a', '#b5222c', '#c9303a', '#b5222c', '#d0a35a'],
  xanh: ['#1f5fa8', '#2c74c4', '#1f5fa8', '#e8e3d6', '#1f5fa8', '#2c74c4', '#1f5fa8', '#e8e3d6'],
};

export function buildHammock(ctx, p) {
  const g = new THREE.Group();
  const metal = ctx.metal;
  const square = p.frame === 'vuong';
  const R = square ? 0.016 : 0.016; // Ø32 / hộp 32
  const Rs = 0.0135; // thanh chống Ø27
  const rubber = mat('#151617', 0.9);
  const dark = mat('#1d1f21', 0.5, 0.5);
  const zinc = mat('#b8bcbc', 0.35, 0.85);

  const L = p.w || 2.59; // dài tổng
  const W = p.d || 0.745; // rộng chân đế
  const H = p.h || 0.79; // cao đỉnh cọc
  const baseX = 0.62; // nửa dài chân đế
  const railZ = 0.16;
  const footY = 0.035;

  if (!p.scene) box(g, L + 0.9, 0.05, W + 1.0, mat('#b9bcbc', 0.95), 0, -0.025, 0);

  // ---------- Chân đế ----------
  for (const sz of [-1, 1]) {
    const z = sz * railZ;
    for (const sx of [-1, 1]) tube(g, V(sx * 0.07, footY + 0.01, z), V(sx * baseX, footY + 0.01, z), 0.02, metal, true); // hai nửa thanh dọc hộp 40
    box(g, 0.16, 0.048, 0.048, metal, 0, footY + 0.01, z); // ống lồng giữa
    const pin = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.07, 10), zinc)); // chốt bấm
    pin.rotation.x = Math.PI / 2;
    pin.position.set(0.04, footY + 0.01, z);
    g.add(pin);
  }
  for (const sx of [-1, 1]) {
    const x = sx * baseX;
    tube(g, V(x, footY, -W / 2 + 0.03), V(x, footY, W / 2 - 0.03), 0.02, metal, true); // chân ngang hộp 40
    for (const sz of [-1, 1]) box(g, 0.05, 0.045, 0.06, rubber, x, 0.0225, sz * (W / 2 - 0.02)); // cao su chân
    box(g, 0.1, 0.006, railZ * 2 + 0.06, metal, sx * 0.3, footY + 0.036, 0); // bát giữa đỡ thanh chống
  }

  // ---------- Cọc võng chữ A (mỗi đầu) ----------
  const hookY = H - 0.02;
  const apexX = L / 2 - 0.04;
  const notch = []; // vị trí bát răng cưa
  for (const sx of [-1, 1]) {
    const legZ = 0.3;
    for (const sz of [-1, 1]) {
      const p0 = V(sx * baseX, footY + 0.01, sz * legZ);
      const knee = V(sx * (baseX + 0.17), 0.3, sz * 0.24);
      const top = V(sx * (apexX - 0.03), hookY - 0.02, sz * 0.045);
      bentTube(g, [p0, knee, top], R, metal, square);
      // chốt xoay chân cọc (bulông xuyên)
      const bolt = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.075, 10), zinc));
      bolt.rotation.x = Math.PI / 2;
      bolt.position.copy(p0).add(V(0, 0.02, 0));
      g.add(bolt);
      box(g, 0.05, 0.05, 0.012, metal, p0.x, p0.y + 0.02, p0.z + sz * 0.03); // tai bắt chốt
    }
    // đầu cọc: ống ngang chụm + hộp móc bạc đạn
    tube(g, V(sx * (apexX - 0.03), hookY - 0.02, -0.06), V(sx * (apexX - 0.03), hookY - 0.02, 0.06), R * 0.9, metal, square);
    const cap = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.05, 22), dark));
    cap.rotation.z = Math.PI / 2;
    cap.position.set(sx * apexX, hookY, 0);
    g.add(cap);
    const hook = shadowed(new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.005, 8, 16, Math.PI * 1.4), zinc));
    hook.rotation.set(0, Math.PI / 2, -Math.PI / 2);
    hook.position.set(sx * (apexX - 0.045), hookY - 0.03, 0);
    g.add(hook);

    // giằng ngang giữa hai ống + bát răng cưa 3 nấc
    const nx = sx * (baseX + 0.38);
    const ny = 0.52;
    tube(g, V(nx, ny, -0.17), V(nx, ny, 0.17), R * 0.85, metal, square);
    const plate = box(g, 0.13, 0.012, 0.05, metal, nx - sx * 0.04, ny - 0.03, 0);
    plate.rotation.z = sx * 0.85;
    for (let k = 0; k < 3; k++) {
      const t = box(g, 0.016, 0.03, 0.05, metal, nx - sx * (0.085 - k * 0.04) * Math.cos(0.85), ny - 0.03 - (0.085 - k * 0.04) * Math.sin(0.85) * 1 + 0.012, 0);
      t.rotation.z = sx * 0.85;
    }
    notch.push(V(nx - sx * 0.045, ny - 0.035, 0));
  }
  // thanh chống: từ bát giữa chân đế lên nấc giữa của răng cưa
  for (const [i, sx] of [[0, -1], [1, 1]]) {
    const a = V(sx * 0.3, footY + 0.05, 0);
    tube(g, a, notch[i], Rs, metal, false);
    box(g, 0.05, 0.04, 0.03, metal, a.x, a.y, 0); // bát xoay chân chống
  }

  // ---------- Lưới võng (nhóm quay quanh đường hai móc) ----------
  const swing = new THREE.Group();
  swing.position.set(0, hookY - 0.04, 0);
  g.add(swing);
  const y0 = -(hookY - 0.04); // đổi về toạ độ nền trong nhóm võng
  const hx = apexX - 0.045;
  const sx0 = hx - 0.3; // vị trí cây chặn
  const sY = hookY - 0.24; // cao cây chặn
  const sag = p.sag ?? 0.24;
  const hw0 = 0.28; // nửa rộng lưới ở cây chặn

  const wood = mat('#8a5a32', 0.7);
  const rope = mat(p.net === 'xanh' ? '#e8e3d6' : '#e9e1cf', 0.95);
  for (const sx of [-1, 1]) {
    box(swing, 0.028, 0.03, hw0 * 2 + 0.06, wood, sx * sx0, sY + y0, 0); // cây chặn
    const ring = shadowed(new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.004, 6, 14), zinc));
    ring.rotation.y = Math.PI / 2;
    ring.position.set(sx * hx, -0.01, 0);
    swing.add(ring);
    // dây quạt: từ vòng treo xuống các điểm trên cây chặn
    const n = 11;
    for (let k = 0; k < n; k++) {
      const z = -hw0 + (2 * hw0 * k) / (n - 1);
      tube(swing, V(sx * hx, -0.02, 0), V(sx * sx0, sY + y0 + 0.012, z), 0.0025, rope);
    }
  }

  // thân lưới: mặt cong trũng giữa, mép cao hơn lòng (dáng võng khi chưa có người nằm)
  const segX = 48;
  const segZ = 14;
  const geo = new THREE.PlaneGeometry(1, 1, segX, segZ);
  const pos = geo.attributes.position;
  const edgeL = [];
  const edgeR = [];
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i) + 0.5;
    const v = pos.getY(i); // −0,5..0,5
    const t = (u - 0.5) * 2;
    const bell = 1 - t * t;
    const x = t * sx0;
    const hw = hw0 + 0.09 * bell;
    const z = v * 2 * hw;
    const cup = 0.03 + 0.13 * bell;
    const y = sY - sag * bell - cup * (1 - Math.pow(2 * v, 2)) + y0;
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  const tex = netTexture(NET_COLORS[p.net] || NET_COLORS['sac-mau']);
  tex.repeat.set((2 * sx0) / 0.36, 1);
  const net = new THREE.MeshStandardMaterial({ map: tex, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.95 });
  const netMesh = new THREE.Mesh(geo, net);
  netMesh.castShadow = true;
  netMesh.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tex, alphaTest: 0.45 });
  swing.add(netMesh);
  // dây giềng hai mép
  for (const v of [-0.5, 0.5]) {
    const pts = [];
    for (let i = 0; i <= 24; i++) {
      const t = -1 + (2 * i) / 24;
      const bell = 1 - t * t;
      const hw = hw0 + 0.09 * bell;
      pts.push(V(t * sx0, sY - sag * bell + y0, v * 2 * hw));
    }
    swing.add(shadowed(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.006, 6), rope)));
  }
  // tua rua hai mép giữa thân
  for (const v of [-0.5, 0.5]) {
    for (let i = 3; i <= 21; i++) {
      const t = -1 + (2 * i) / 24;
      const bell = 1 - t * t;
      const hw = hw0 + 0.09 * bell;
      const a = V(t * sx0, sY - sag * bell + y0, v * 2 * hw);
      tube(swing, a, a.clone().add(V(0, -0.11, v * 0.03)), 0.0022, rope);
    }
  }

  let phase = 0;
  let amp = 0;
  g.userData.motion = {
    labelOff: 'Đưa võng',
    labelOn: 'Dừng võng',
    update(on, dt) {
      amp += ((on ? 0.16 : 0) - amp) * Math.min(1, dt * (on ? 1.6 : 1));
      phase += dt * 2.4;
      swing.rotation.x = amp * Math.sin(phase);
    },
  };
  return g;
}
