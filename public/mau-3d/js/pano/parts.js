// Thư viện linh kiện nhỏ cho cổng pano: hình khối, vít, bulông, hạt hàn, texture.
// Vít / bulông / hạt hàn số lượng rất lớn → gom thành InstancedMesh theo từng nhóm cha
// (mỗi cánh một nhóm) để cánh quay thì linh kiện quay theo, mà số lệnh vẽ vẫn ít.
import * as THREE from 'three';

const UP = new THREE.Vector3(0, 1, 0);

export function std(hex, roughness = 0.6, metalness = 0.4) {
  return new THREE.MeshStandardMaterial({ color: hex, roughness, metalness });
}

export function box(parent, w, h, d, mat, x, y, z, name) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  if (name) m.name = name;
  parent.add(m);
  return m;
}

// axis: 'x' | 'y' | 'z' — trục dọc của trụ tròn.
export function cyl(parent, r, len, mat, x, y, z, axis = 'y', seg = 20) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, seg), mat);
  if (axis === 'x') m.rotation.z = Math.PI / 2;
  if (axis === 'z') m.rotation.x = Math.PI / 2;
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

export function rectShape(x, y, w, h) {
  const s = new THREE.Shape();
  s.moveTo(x, y);
  s.lineTo(x + w, y);
  s.lineTo(x + w, y + h);
  s.lineTo(x, y + h);
  s.closePath();
  return s;
}

export function rectHole(shape, x, y, w, h) {
  const p = new THREE.Path();
  p.moveTo(x, y);
  p.lineTo(x, y + h);
  p.lineTo(x + w, y + h);
  p.lineTo(x + w, y);
  p.closePath();
  shape.holes.push(p);
}

export function polyHole(shape, pts) {
  shape.holes.push(new THREE.Path(pts));
}

export function circlePts(cx, cy, r, n = 16) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    pts.push(new THREE.Vector2(cx + Math.cos(a) * r, cy + Math.sin(a) * r));
  }
  return pts;
}

export function ellipsePts(cx, cy, rx, ry, rot, n = 20) {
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

// Đùn một Shape theo trục Z, mặt sau ở z, mặt trước ở z + depth.
export function extrude(parent, shape, depth, mat, z, bevel = 0) {
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevel > 0,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 1,
    curveSegments: 12,
  });
  const m = new THREE.Mesh(geo, mat);
  m.position.z = z;
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

// Viền chữ nhật (khung bản dẹt) tâm (cx, cy), bản rộng t.
export function rimRect(parent, cx, cy, w, h, t, z, depth, mat) {
  const s = rectShape(cx - w / 2, cy - h / 2, w, h);
  rectHole(s, cx - w / 2 + t, cy - h / 2 + t, w - 2 * t, h - 2 * t);
  return extrude(parent, s, depth, mat, z, 0.0015);
}

export function makeNoiseTexture(seed, base, variance, opts = {}) {
  const size = opts.size || 256;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  let n = seed >>> 0;
  for (let i = 0; i < img.data.length; i += 4) {
    n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
    const v = (n / 4294967296 - 0.5) * variance;
    img.data[i] = base[0] + v;
    img.data[i + 1] = base[1] + v;
    img.data[i + 2] = base[2] + v;
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  if (opts.draw) opts.draw(ctx, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  if (opts.repeat) tex.repeat.set(opts.repeat[0], opts.repeat[1]);
  return tex;
}

// Bộ gom linh kiện nhỏ. mats: { satin, dark, hardware, weld }.
export function createBatch(mats) {
  const geos = {
    screwHead: new THREE.CylinderGeometry(0.0042, 0.0046, 0.0026, 14),
    screwSlot: new THREE.BoxGeometry(0.0064, 0.0008, 0.0011),
    boltHead: new THREE.CylinderGeometry(0.0068, 0.0068, 0.0055, 6),
    washer: new THREE.CylinderGeometry(0.0096, 0.0096, 0.0016, 18),
    bead: new THREE.SphereGeometry(0.0034, 8, 6),
  };
  const matOf = {
    screwHead: mats.satin,
    screwSlot: mats.dark,
    boltHead: mats.hardware,
    washer: mats.hardware,
    bead: mats.weld,
  };
  const buckets = new Map();
  const stats = { screws: 0, bolts: 0, seams: 0, weldLength: 0 };
  let seed = 12345;
  const rand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const ONE = new THREE.Vector3(1, 1, 1);

  function push(parent, type, matrix) {
    let b = buckets.get(parent);
    if (!b) {
      b = {};
      buckets.set(parent, b);
    }
    (b[type] ||= []).push(matrix);
  }

  function vec(a) {
    return Array.isArray(a) ? new THREE.Vector3(a[0], a[1], a[2]) : a.clone();
  }

  // Vít đầu tròn có rãnh, mặt đầu vít hướng theo normal.
  function screw(parent, x, y, z, normal = [0, 0, 1]) {
    const n = vec(normal).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(UP, n);
    const spin = new THREE.Quaternion().setFromAxisAngle(UP, rand() * Math.PI);
    const p = new THREE.Vector3(x, y, z).addScaledVector(n, 0.0013);
    push(parent, 'screwHead', new THREE.Matrix4().compose(p, q, ONE));
    const ps = p.clone().addScaledVector(n, 0.00115);
    push(parent, 'screwSlot', new THREE.Matrix4().compose(ps, q.clone().multiply(spin), ONE));
    stats.screws++;
  }

  // Bulông lục giác + long đen.
  function bolt(parent, x, y, z, normal = [0, 0, 1]) {
    const n = vec(normal).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(UP, n);
    const spin = new THREE.Quaternion().setFromAxisAngle(UP, rand() * Math.PI);
    const base = new THREE.Vector3(x, y, z);
    push(parent, 'washer', new THREE.Matrix4().compose(base.clone().addScaledVector(n, 0.0008), q, ONE));
    push(parent, 'boltHead', new THREE.Matrix4().compose(base.clone().addScaledVector(n, 0.0016 + 0.00275), q.clone().multiply(spin), ONE));
    stats.bolts++;
  }

  // Đường hàn: chuỗi hạt dẹt nằm áp lên bề mặt có pháp tuyến normal, chạy từ a tới b.
  function seam(parent, a, b, normal = [0, 0, 1]) {
    const A = vec(a);
    const B = vec(b);
    const len = A.distanceTo(B);
    if (len < 1e-4) return;
    const count = Math.max(2, Math.round(len / 0.0031));
    const n = vec(normal).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(UP, n);
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count;
      const p = new THREE.Vector3().lerpVectors(A, B, t).addScaledVector(n, 0.0009);
      const s = 0.85 + 0.3 * rand();
      push(parent, 'bead', new THREE.Matrix4().compose(p, q, new THREE.Vector3(1.15 * s, 0.5 * s, 1.15 * s)));
    }
    stats.seams++;
    stats.weldLength += len;
  }

  function flush() {
    for (const [parent, b] of buckets) {
      for (const [type, list] of Object.entries(b)) {
        const im = new THREE.InstancedMesh(geos[type], matOf[type], list.length);
        list.forEach((m, i) => im.setMatrixAt(i, m));
        im.instanceMatrix.needsUpdate = true;
        im.computeBoundingBox();
        im.computeBoundingSphere();
        im.receiveShadow = true;
        im.castShadow = type === 'boltHead' || type === 'washer';
        im.name = `batch-${type}`;
        parent.add(im);
      }
    }
    buckets.clear();
  }

  return { screw, bolt, seam, flush, stats };
}
