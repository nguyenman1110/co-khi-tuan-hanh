// Hoa văn cắt CNC vẽ trên canvas (dùng làm map + alphaTest: chỗ cắt = trong suốt).
// Đơn vị vẽ: chiều rộng ô = 1, chiều cao = A (= cao / rộng). Gốc ở góc trái-dưới, y hướng lên.
// Giữa các phần cắt luôn chừa "cầu nối" như tấm cắt laser thật, để tấm vẫn liền khối.

const rad = (d) => (d * Math.PI) / 180;

function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function painter(ctx, S, A, color, bridge) {
  const X = (u) => u * S;
  const Y = (v) => (A - v) * S;
  const solid = () => {
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = color;
    ctx.strokeStyle = color;
  };
  const hole = () => {
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = '#000';
    ctx.strokeStyle = '#000';
  };
  const P = {
    ctx, S, A, B: bridge,
    X, Y,
    m: (p) => [X(p[0]), Y(p[1])],
    cut(path) { hole(); ctx.beginPath(); path(); ctx.fill(); },
    cutLine(path, w) { hole(); ctx.lineWidth = w * S; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath(); path(); ctx.stroke(); },
    keep(path, w) { solid(); ctx.lineWidth = w * S; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath(); path(); ctx.stroke(); },
    keepFill(path) { solid(); ctx.beginPath(); path(); ctx.fill(); },
  };
  return P;
}

// ---------- Hình cơ bản ----------
// Hình thấu kính (cánh hoa / lá): gốc (bx, by), hướng a (0 = lên, + = nghiêng phải), dài len, nửa rộng ~wid.
function lensPath(P, bx, by, a, len, wid) {
  const dx = Math.sin(a);
  const dy = Math.cos(a);
  const nx = dy;
  const ny = -dx;
  const pt = (t, o) => P.m([bx + dx * len * t + nx * o, by + dy * len * t + ny * o]);
  return () => {
    P.ctx.moveTo(...P.m([bx, by]));
    P.ctx.bezierCurveTo(...pt(0.12, wid), ...pt(0.62, wid * 0.95), ...pt(1, 0));
    P.ctx.bezierCurveTo(...pt(0.62, -wid * 0.95), ...pt(0.12, -wid), ...P.m([bx, by]));
    P.ctx.closePath();
  };
}

function linePath(P, pts) {
  return () => {
    P.ctx.moveTo(...P.m(pts[0]));
    if (pts.length === 4) P.ctx.bezierCurveTo(...P.m(pts[1]), ...P.m(pts[2]), ...P.m(pts[3]));
    else for (let i = 1; i < pts.length; i++) P.ctx.lineTo(...P.m(pts[i]));
  };
}

function polyPath(P, pts) {
  return () => {
    P.ctx.moveTo(...P.m(pts[0]));
    for (let i = 1; i < pts.length; i++) P.ctx.lineTo(...P.m(pts[i]));
    P.ctx.closePath();
  };
}

function circlePath(P, x, y, r) {
  return () => P.ctx.arc(P.X(x), P.Y(y), r * P.S, 0, Math.PI * 2);
}

function petal(P, bx, by, a, len, wid) {
  const path = lensPath(P, bx, by, a, len, wid);
  P.cut(path);
  P.keep(path, P.B);
}

function stem(P, pts, w) {
  P.cutLine(linePath(P, pts), w);
}

function longLeaf(P, x, y, angDeg, len, wid = 0.065) {
  const a = rad(angDeg);
  petal(P, x, y, a, len, wid);
  P.keep(linePath(P, [[x + Math.sin(a) * len * 0.12, y + Math.cos(a) * len * 0.12], [x + Math.sin(a) * len * 0.84, y + Math.cos(a) * len * 0.84]]), P.B * 0.6);
}

// Hoa sen nở
function bloom(P, x, y, s, rotDeg) {
  const petals = [[-100, 0.19, 0.07], [100, 0.19, 0.07], [-66, 0.27, 0.085], [66, 0.27, 0.085], [-33, 0.31, 0.09], [33, 0.31, 0.09], [0, 0.34, 0.095]];
  for (const [ang, len, wid] of petals) {
    const a = rad(ang + rotDeg);
    const r0 = 0.035 * s;
    petal(P, x + Math.sin(a) * r0, y + Math.cos(a) * r0, a, len * s, wid * s);
  }
  const cup = () => P.ctx.ellipse(P.X(x), P.Y(y - 0.025 * s), 0.15 * s * P.S, 0.055 * s * P.S, rad(rotDeg), 0, Math.PI, false);
  P.cut(() => { cup(); P.ctx.closePath(); });
  P.keep(() => { cup(); P.ctx.closePath(); }, P.B);
}

// Nụ sen
function bud(P, x, y, s, rotDeg) {
  const a = rad(rotDeg);
  for (const side of [-1, 1]) petal(P, x, y, a + side * rad(48), 0.09 * s, 0.032 * s);
  petal(P, x, y, a, 0.24 * s, 0.085 * s);
  const t0 = 0.3 * 0.24 * s;
  const t1 = 0.72 * 0.24 * s;
  P.keep(linePath(P, [[x + Math.sin(a) * t0, y + Math.cos(a) * t0], [x + Math.sin(a) * t1, y + Math.cos(a) * t1]]), P.B * 0.7);
}

// Lá sen tròn (nhìn nghiêng): cắt elip rồi chừa gân toả tròn
function lotusLeaf(P, x, y, r, squash, rotDeg) {
  const rot = rad(rotDeg);
  const ell = () => P.ctx.ellipse(P.X(x), P.Y(y), r * P.S, r * squash * P.S, -rot, 0, Math.PI * 2);
  P.cut(ell);
  P.keep(ell, P.B);
  for (let k = 0; k < 9; k++) {
    const t = (k / 9) * Math.PI * 2 + 0.3;
    const ex = Math.cos(t) * r * 0.97;
    const ey = Math.sin(t) * r * squash * 0.97;
    const px = x + ex * Math.cos(rot) - ey * Math.sin(rot);
    const py = y + ex * Math.sin(rot) + ey * Math.cos(rot);
    P.keep(linePath(P, [[x, y], [px, py]]), P.B * 0.85);
  }
  P.keepFill(circlePath(P, x, y, 0.035));
}

// Hoa 5 cánh (mai)
function flower5(P, x, y, s, rotDeg) {
  for (let k = 0; k < 5; k++) {
    const a = rad(rotDeg + k * 72);
    const cx = x + Math.sin(a) * 0.058 * s;
    const cy = y + Math.cos(a) * 0.058 * s;
    const c = circlePath(P, cx, cy, 0.052 * s);
    P.cut(c);
    P.keep(c, P.B);
  }
  P.keepFill(circlePath(P, x, y, 0.03 * s));
  P.cut(circlePath(P, x, y, 0.011 * s));
}

function drawSlots(P, A) {
  const slot = (y, w) => {
    const h = 0.055;
    const x0 = 0.5 - w / 2;
    const path = () => {
      const c = P.ctx;
      const r = (h / 2) * P.S;
      c.moveTo(P.X(x0) + r, P.Y(y + h / 2));
      c.lineTo(P.X(x0 + w) - r, P.Y(y + h / 2));
      c.arc(P.X(x0 + w) - r, P.Y(y), r, -Math.PI / 2, Math.PI / 2);
      c.lineTo(P.X(x0) + r, P.Y(y - h / 2));
      c.arc(P.X(x0) + r, P.Y(y), r, Math.PI / 2, (Math.PI * 3) / 2);
      c.closePath();
    };
    P.cut(path);
  };
  slot(A - 0.24, 0.74);
  slot(A - 0.37, 0.74);
  slot(0.17, 0.74);
  slot(0.3, 0.74);
  slot(0.43, 0.74);
}

// ---------- Bố cục từng hoa văn ----------
function sen(P, o) {
  const { y0, y1, variant } = o;
  const y = (f) => y0 + f * (y1 - y0);
  const W = o.stemW;
  if (variant === 'B') {
    stem(P, [[0.45, y(0)], [0.3, y(0.3)], [0.62, y(0.6)], [0.46, y(0.82)]], W);
    stem(P, [[0.53, y(0)], [0.72, y(0.24)], [0.4, y(0.4)], [0.5, y(0.48)]], W);
    stem(P, [[0.4, y(0.2)], [0.27, y(0.32)], [0.36, y(0.45)], [0.3, y(0.62)]], W * 0.85);
    lotusLeaf(P, 0.52, y(0.15), 0.42, 0.55, 10);
    longLeaf(P, 0.62, y(0.66), 35, 0.36, 0.075);
    longLeaf(P, 0.33, y(0.33), -40, 0.32, 0.075);
    bud(P, 0.3, y(0.63), 1.2, -18);
    bloom(P, 0.5, y(0.5), 1.15, -8);
    bloom(P, 0.47, y(0.84), 1.25, 5);
  } else {
    stem(P, [[0.4, y(0)], [0.15, y(0.25)], [0.62, y(0.45)], [0.46, y(0.62)]], W);
    stem(P, [[0.48, y(0)], [0.58, y(0.08)], [0.52, y(0.14)], [0.52, y(0.22)]], W);
    stem(P, [[0.3, y(0.4)], [0.2, y(0.62)], [0.62, y(0.74)], [0.58, y(0.86)]], W * 0.85);
    stem(P, [[0.52, y(0.3)], [0.7, y(0.34)], [0.72, y(0.4)], [0.7, y(0.44)]], W * 0.8);
    lotusLeaf(P, 0.5, y(0.27), 0.38, 0.55, -12);
    longLeaf(P, 0.3, y(0.5), -38, 0.36, 0.075);
    longLeaf(P, 0.62, y(0.76), 40, 0.32, 0.075);
    longLeaf(P, 0.34, y(0.05), -32, 0.26);
    longLeaf(P, 0.6, y(0.04), 30, 0.24);
    bud(P, 0.7, y(0.45), 0.9, 28);
    bloom(P, 0.47, y(0.64), 1.25, -6);
    bud(P, 0.58, y(0.88), 1.25, 14);
  }
}

function mai(P, o) {
  const { y0, y1, variant } = o;
  const r = rng(variant === 'B' ? 77 : 31);
  const H = y1 - y0;
  const startX = variant === 'B' ? 0.6 : 0.42;
  const pts = [];
  const n = 14;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    pts.push([startX + 0.16 * Math.sin(t * 5.2 + (variant === 'B' ? 1.3 : 0)) * (1 - t * 0.4), y0 + t * H * 0.96]);
  }
  for (let i = 0; i < n; i++) stem(P, [pts[i], pts[i + 1]], 0.075 - 0.045 * (i / n));
  const flowers = [];
  let side = variant === 'B' ? -1 : 1;
  for (let f = 0.14; f < 0.92; f += 0.12 + r() * 0.05) {
    const i = Math.floor(f * n);
    const [bx, by] = pts[i];
    const len = 0.26 + r() * 0.12;
    const ex = Math.min(0.88, Math.max(0.12, bx + side * len));
    const ey = by + 0.18 + r() * 0.1;
    const mx = (bx + ex) / 2;
    stem(P, [[bx, by], [mx, by + 0.02], [mx + side * 0.03, ey - 0.05], [ex, ey]], 0.032);
    const tx = Math.min(0.9, Math.max(0.1, mx + side * 0.02));
    stem(P, [[mx, by + 0.06], [tx, by + 0.12], [tx, by + 0.15], [tx - side * 0.05, by + 0.2]], 0.018);
    flowers.push([ex, ey, 0.95 + r() * 0.25], [tx - side * 0.05, by + 0.22, 0.6 + r() * 0.15]);
    side = -side;
  }
  flowers.push([pts[n][0], pts[n][1] + 0.06, 1.0]);
  for (const [fx, fy, s] of flowers) {
    if (fy > y1 - 0.06 || fx < 0.1 || fx > 0.9) continue;
    if (s < 0.7) {
      const c = circlePath(P, fx, fy, 0.04 * s);
      P.cut(c);
      P.keep(c, P.B);
    } else flower5(P, fx, fy, s, r() * 72);
  }
}

function tre(P, o) {
  const { y0, y1, variant } = o;
  const r = rng(variant === 'B' ? 19 : 5);
  const culms = variant === 'B' ? [[0.24, 0.05], [0.52, -0.04], [0.78, 0.03]] : [[0.32, -0.05], [0.64, 0.05]];
  const H = y1 - y0;
  for (const [cx, lean] of culms) {
    let y = y0;
    let k = 0;
    while (y < y1 - 0.1) {
      const seg = 0.46 + r() * 0.16;
      const ya = y + 0.014;
      const yb = Math.min(y1, y + seg) - 0.014;
      const xa = cx + (lean * (ya - y0)) / H;
      const xb = cx + (lean * (yb - y0)) / H;
      const w = 0.045;
      P.cut(polyPath(P, [[xa - w, ya], [xa + w, ya], [xb + w, yb], [xb - w, yb]]));
      if (k % 2 === 1 && yb < y1 - 0.3) {
        const side = k % 4 === 1 ? 1 : -1;
        const nx = xb + side * 0.05;
        for (let j = 0; j < 3; j++) {
          const ang = side * (95 + j * 22 + r() * 8);
          const len = 0.34 + r() * 0.1;
          const a = rad(ang);
          const tipX = nx + Math.sin(a) * len;
          const L = tipX < 0.04 || tipX > 0.96 ? len * 0.6 : len;
          longLeaf(P, nx, yb + 0.02, ang, L, 0.055);
        }
      }
      y += seg;
      k++;
    }
  }
}

function la(P, o) {
  const { A, y0, y1, variant, corner } = o;
  if (A >= 1.3 && !corner) {
    const y = (f) => y0 + f * (y1 - y0);
    stem(P, [[0.5, y(0)], [0.35, y(0.35)], [0.65, y(0.65)], [0.5, y(0.96)]], o.stemW);
    let side = variant === 'B' ? -1 : 1;
    for (let f = 0.08; f < 0.9; f += 0.11) {
      const t = f;
      const bx = 0.5 + 0.11 * Math.sin(t * 6.2);
      longLeaf(P, bx + side * 0.03, y(f), side * (48 + 10 * Math.sin(f * 9)), 0.34, 0.085);
      side = -side;
    }
    longLeaf(P, 0.5, y(0.96) - 0.02, 0, 0.2, 0.06);
    return;
  }
  // Cụm lá ở góc (dùng cho dải trên / dưới)
  const c = corner || 'bl';
  const ox = c.includes('r') ? 0.94 : 0.06;
  const oy = c.includes('t') ? A - 0.05 : 0.05;
  const sx = c.includes('r') ? -1 : 1;
  const sy = c.includes('t') ? -1 : 1;
  const size = Math.min(0.95, Math.max(A, 0.4) * 1.05);
  const leaves = [[12, 1], [30, 0.9], [48, 1], [66, 0.85], [82, 0.75]];
  for (const [deg, k] of leaves) {
    const a = rad(deg);
    const dirx = Math.cos(a) * sx;
    const diry = Math.sin(a) * sy;
    const ang = Math.atan2(dirx, diry);
    longLeaf(P, ox + dirx * 0.06, oy + diry * 0.06, (ang * 180) / Math.PI, size * 0.72 * k, 0.075 * Math.min(1, size + 0.2));
  }
  flower5(P, ox + sx * size * 0.62, oy + sy * size * 0.5, Math.min(1, size), 10);
  flower5(P, ox + sx * size * 0.3, oy + sy * size * 0.72, Math.min(0.8, size * 0.8), 40);
}

function dayHoa(P, o) {
  const { A, x0, x1 } = o;
  const mid = A / 2;
  const amp = A * 0.22;
  const span = x1 - x0;
  const waves = Math.max(2, Math.round(span / Math.max(0.3, A * 0.85)));
  const fx = (t) => x0 + t * span;
  const fy = (t) => mid + amp * Math.sin(t * waves * Math.PI * 2);
  const pts = [];
  for (let i = 0; i <= 48; i++) pts.push([fx(i / 48), fy(i / 48)]);
  for (let i = 0; i < 48; i++) stem(P, [pts[i], pts[i + 1]], 0.022);
  const s = Math.min(1.15, A * 1.9);
  for (let k = 0; k < waves * 2; k++) {
    const t = (k + 0.25) / (waves * 2);
    const up = Math.sin(t * waves * Math.PI * 2) > 0;
    const px = fx(t);
    const py = fy(t);
    // tua cuốn
    const tp = [];
    for (let i = 0; i <= 16; i++) {
      const u = i / 16;
      const ang = u * Math.PI * 1.6;
      const rr = 0.09 * s * (1 - u * 0.75);
      tp.push([px + 0.06 * s + Math.cos(ang) * rr, py + (up ? -1 : 1) * (0.05 * s + Math.sin(ang) * rr)]);
    }
    for (let i = 0; i < 16; i++) stem(P, [tp[i], tp[i + 1]], 0.014);
    longLeaf(P, px - 0.03, py, up ? -130 : -50, 0.16 * s, 0.045 * s);
    longLeaf(P, px + 0.05, py, up ? 140 : 40, 0.13 * s, 0.04 * s);
    flower5(P, px, py + (up ? 1 : -1) * 0.12 * s, 0.75 * s, k * 20);
  }
}

function hinhHoc(P, o) {
  const { A, y0, y1 } = o;
  const cell = 0.42;
  const cols = 2;
  const cw = 0.84 / cols;
  const rows = Math.max(1, Math.floor((y1 - y0) / cell));
  const ch = (y1 - y0) / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const xa = 0.08 + c * cw;
      const ya = y0 + r * ch;
      const xb = xa + cw;
      const yb = ya + ch;
      const cx = (xa + xb) / 2;
      const cy = (ya + yb) / 2;
      if ((r + c) % 2 === 0) {
        // 4 tam giác quanh tâm
        const tris = [[[xa, ya], [xb, ya], [cx, cy]], [[xb, ya], [xb, yb], [cx, cy]], [[xb, yb], [xa, yb], [cx, cy]], [[xa, yb], [xa, ya], [cx, cy]]];
        for (const t of tris) {
          P.cut(polyPath(P, t));
          P.keep(polyPath(P, t), P.B * 1.4);
        }
      } else {
        // hình thoi lồng nhau
        for (const k of [1, 0.62, 0.28]) {
          const hw = (cw / 2) * k * 0.92;
          const hh = (ch / 2) * k * 0.92;
          const d = [[cx, cy + hh], [cx + hw, cy], [cx, cy - hh], [cx - hw, cy]];
          P.cut(polyPath(P, d));
          P.keep(polyPath(P, d), P.B * 1.4);
        }
        P.keepFill(polyPath(P, [[cx, cy + 0.04], [cx + 0.04, cy], [cx, cy - 0.04], [cx - 0.04, cy]]));
      }
    }
  }
  void A;
}

function chevron(P, o) {
  const { y0, y1 } = o;
  const t = 0.075;
  const rise = 0.22;
  for (let y = y0; y + rise + t < y1; y += 0.24) {
    P.cut(polyPath(P, [[0.1, y], [0.5, y + rise], [0.9, y], [0.9, y + t], [0.5, y + rise + t], [0.1, y + t]]));
  }
}

const MOTIFS = { sen, mai, tre, la, 'day-hoa': dayHoa, 'hinh-hoc': hinhHoc, chevron };
export const MOTIF_NAMES = {
  sen: 'hoa sen', mai: 'hoa mai', tre: 'cây tre', la: 'cành lá', 'day-hoa': 'dây hoa', 'hinh-hoc': 'hình học', chevron: 'sóng chữ V',
};

// pw, ph tính bằng mét. Trả về canvas RGBA (alpha = 0 ở chỗ cắt).
export function motifCanvas({ motif, variant = 'A', corner = null, pw, ph, color = '#e9ebe9', slots = false, pxPerMeter = 0 }) {
  const A = ph / pw;
  const S = pxPerMeter ? Math.round(pw * pxPerMeter) : Math.max(160, Math.min(640, Math.floor(3800 / Math.max(A, 1))));
  const c = document.createElement('canvas');
  c.width = Math.round(S);
  c.height = Math.max(16, Math.round(A * S));
  const ctx = c.getContext('2d');
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, c.width, c.height);
  const P = painter(ctx, S, A, color, 0.0055 / pw);
  const o = { A, variant, corner, x0: 0.06, x1: 0.94, y0: 0.08, y1: A - 0.08, stemW: 0.011 / pw };
  if (slots) {
    drawSlots(P, A);
    o.y0 = 0.6;
    o.y1 = A - 0.5;
  }
  (MOTIFS[motif] || la)(P, o);
  ctx.globalCompositeOperation = 'source-over';
  return c;
}
