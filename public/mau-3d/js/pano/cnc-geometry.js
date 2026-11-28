// Biến hoa văn CNC (vẽ trên canvas) thành HÌNH HỌC THẬT: tấm thép có lỗ cắt xuyên,
// có chiều dày và thành cắt, nhìn được hoa văn ở cả mặt trước lẫn mặt sau.
// Cách làm: vẽ mặt nạ cắt ~1,5 mm/pixel → dò đường viền (marching squares) → rút gọn điểm
// → xếp lồng (viền tấm / lỗ cắt / đảo giữ lại trong lỗ) → ExtrudeGeometry.
import * as THREE from 'three';
import { motifCanvas } from './motifs.js';

const RES = 0.0015; // mét mỗi pixel mặt nạ
const cache = new Map();

function marchingSquares(v, GW, GH) {
  const T = 0.5;
  const N = GW * GH;
  const adjA = new Int32Array(2 * N).fill(-1);
  const adjB = new Int32Array(2 * N).fill(-1);
  const link = (a, b) => {
    if (adjA[a] < 0) adjA[a] = b; else adjB[a] = b;
    if (adjA[b] < 0) adjA[b] = a; else adjB[b] = a;
  };
  const hId = (i, j) => j * GW + i;
  const vId = (i, j) => N + j * GW + i;
  for (let j = 0; j < GH - 1; j++) {
    for (let i = 0; i < GW - 1; i++) {
      const tl = v[j * GW + i];
      const tr = v[j * GW + i + 1];
      const br = v[(j + 1) * GW + i + 1];
      const bl = v[(j + 1) * GW + i];
      const c = (tl >= T ? 8 : 0) | (tr >= T ? 4 : 0) | (br >= T ? 2 : 0) | (bl >= T ? 1 : 0);
      if (c === 0 || c === 15) continue;
      const top = hId(i, j);
      const bottom = hId(i, j + 1);
      const left = vId(i, j);
      const right = vId(i + 1, j);
      const centerIn = (tl + tr + br + bl) / 4 >= T;
      switch (c) {
        case 1: case 14: link(left, bottom); break;
        case 2: case 13: link(bottom, right); break;
        case 3: case 12: link(left, right); break;
        case 4: case 11: link(top, right); break;
        case 6: case 9: link(top, bottom); break;
        case 7: case 8: link(top, left); break;
        case 5:
          if (centerIn) { link(top, left); link(bottom, right); } else { link(top, right); link(left, bottom); }
          break;
        case 10:
          if (centerIn) { link(top, right); link(left, bottom); } else { link(top, left); link(bottom, right); }
          break;
        default: break;
      }
    }
  }
  const point = (id) => {
    if (id < N) {
      const j = Math.floor(id / GW);
      const i = id % GW;
      const a = v[j * GW + i];
      const b = v[j * GW + i + 1];
      return [i + (T - a) / (b - a || 1e-6), j];
    }
    const k = id - N;
    const j = Math.floor(k / GW);
    const i = k % GW;
    const a = v[j * GW + i];
    const b = v[(j + 1) * GW + i];
    return [i, j + (T - a) / (b - a || 1e-6)];
  };
  const visited = new Uint8Array(2 * N);
  const loops = [];
  for (let id = 0; id < 2 * N; id++) {
    if (adjA[id] < 0 || visited[id]) continue;
    const loop = [];
    let prev = -1;
    let cur = id;
    while (!visited[cur]) {
      visited[cur] = 1;
      loop.push(point(cur));
      const next = adjA[cur] !== prev ? adjA[cur] : adjB[cur];
      prev = cur;
      cur = next;
      if (cur < 0) break;
    }
    if (loop.length >= 4) loops.push(loop);
  }
  return loops;
}

function rdp(pts, eps) {
  if (pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    const [ax, ay] = pts[a];
    const [bx, by] = pts[b];
    const dx = bx - ax;
    const dy = by - ay;
    const len = Math.hypot(dx, dy) || 1e-9;
    let maxD = -1;
    let idx = -1;
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs((pts[i][0] - ax) * dy - (pts[i][1] - ay) * dx) / len;
      if (d > maxD) { maxD = d; idx = i; }
    }
    if (maxD > eps) {
      keep[idx] = 1;
      stack.push([a, idx], [idx, b]);
    }
  }
  return pts.filter((_, i) => keep[i]);
}

function simplifyLoop(loop, eps) {
  // tách vòng kín ở điểm xa nhất để RDP ổn định
  let far = 0;
  let best = -1;
  for (let i = 1; i < loop.length; i++) {
    const d = (loop[i][0] - loop[0][0]) ** 2 + (loop[i][1] - loop[0][1]) ** 2;
    if (d > best) { best = d; far = i; }
  }
  const a = rdp(loop.slice(0, far + 1), eps);
  const b = rdp(loop.slice(far).concat([loop[0]]), eps);
  return a.slice(0, -1).concat(b.slice(0, -1));
}

function area(p) {
  let s = 0;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) s += (p[j].x + p[i].x) * (p[j].y - p[i].y);
  return s / 2;
}

function inside(pt, poly) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i];
    const b = poly[j];
    if ((a.y > pt.y) !== (b.y > pt.y) && pt.x < ((b.x - a.x) * (pt.y - a.y)) / (b.y - a.y) + a.x) c = !c;
  }
  return c;
}

// spec: { motif, variant, corner, slots }; pw, ph: kích thước tấm (m). Tâm hình học ở (0, 0, 0).
export function cncGeometry(spec, pw, ph, thickness = 0.003) {
  const key = [spec.motif, spec.variant || 'A', spec.corner || '', spec.slots ? 1 : 0, pw.toFixed(3), ph.toFixed(3), thickness].join('|');
  const hit = cache.get(key);
  if (hit) return hit;

  const canvas = motifCanvas({ ...spec, pw, ph, color: '#ffffff', pxPerMeter: 1 / RES });
  const W = canvas.width;
  const Hp = canvas.height;
  const data = canvas.getContext('2d').getImageData(0, 0, W, Hp).data;
  const GW = W + 2;
  const GH = Hp + 2;
  const val = new Float32Array(GW * GH);
  for (let y = 0; y < Hp; y++) for (let x = 0; x < W; x++) val[(y + 1) * GW + x + 1] = data[(y * W + x) * 4 + 3] / 255;

  const sx = pw / W;
  const sy = ph / Hp;
  const loops = marchingSquares(val, GW, GH)
    .map((l) => simplifyLoop(l, 0.45).map(([gx, gy]) => new THREE.Vector2((gx - 0.5) * sx, ph - (gy - 0.5) * sy)))
    .filter((l) => l.length >= 3)
    .map((pts) => {
      let minX = Infinity; let minY = Infinity; let maxX = -Infinity; let maxY = -Infinity;
      for (const q of pts) {
        if (q.x < minX) minX = q.x; if (q.x > maxX) maxX = q.x;
        if (q.y < minY) minY = q.y; if (q.y > maxY) maxY = q.y;
      }
      return { pts, a: Math.abs(area(pts)), box: [minX, minY, maxX, maxY], depth: 0, parent: null, kids: [] };
    })
    .filter((l) => l.a > 4e-6)
    .sort((p, q) => q.a - p.a);

  for (let k = 0; k < loops.length; k++) {
    const me = loops[k];
    for (let m = k - 1; m >= 0; m--) {
      const o = loops[m];
      if (me.box[0] < o.box[0] || me.box[1] < o.box[1] || me.box[2] > o.box[2] || me.box[3] > o.box[3]) continue;
      if (inside(me.pts[0], o.pts)) {
        me.parent = o;
        me.depth = o.depth + 1;
        o.kids.push(me);
        break;
      }
    }
  }

  const shapes = [];
  for (const l of loops) {
    if (l.depth % 2) continue;
    const pts = l.depth === 0 && l === loops[0]
      ? [new THREE.Vector2(0, 0), new THREE.Vector2(pw, 0), new THREE.Vector2(pw, ph), new THREE.Vector2(0, ph)]
      : l.pts;
    const shape = new THREE.Shape(pts);
    for (const hole of l.kids) shape.holes.push(new THREE.Path(hole.pts));
    shapes.push(shape);
  }
  const geo = new THREE.ExtrudeGeometry(shapes, { depth: thickness, bevelEnabled: false, curveSegments: 1 });
  geo.translate(-pw / 2, -ph / 2, -thickness / 2);
  const holes = loops.filter((l) => l.depth % 2).length;
  const result = { geometry: geo, holes };
  cache.set(key, result);
  return result;
}
