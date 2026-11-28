// Hàng rào sắt chi tiết (cao 60 cm trên bệ đá): trụ vuông có chóp, đế trụ bắt bulông nở,
// thanh ngang, song có mũi giáo, hoa văn (quả trám, hoa văn uốn, vòng tròn, chữ khoá, vòm),
// mối hàn ở mọi điểm nối. Gốc toạ độ: giữa đoạn rào, mặt đất y = 0, mặt ngoài +Z.
import * as THREE from 'three';
import { std, box, cyl, makeNoiseTexture, createBatch } from './parts.js';

export const mm = (v) => Math.round(v * 1000).toLocaleString('vi-VN');

const POST = 0.08;
const RAIL_H = 0.035;
const RAIL_D = 0.025;
const BAR = 0.02;
const FLAT = 0.012; // bản dẹt hoa văn
const FLAT_D = 0.018;

export const FENCE_STYLES = {
  'qua-tram-2': 'Song mũi giáo · 2 quả trám',
  'hoa-van-uon': 'Song mũi giáo · 4 hoa văn uốn',
  'vong-tron': 'Song mũi giáo · dải vòng tròn',
  'vom-qua-tram': 'Đỉnh vòm · quả trám giữa',
  'chu-khoa': 'Song mũi giáo · dải chữ khoá',
  'qua-tram-3': 'Song mũi giáo · 3 quả trám',
};

export function buildDetailFence(p, colorHex) {
  const style = p.style || 'qua-tram-2';
  const panels = p.panels || 3;
  const panelW = p.panelW || 1.8;
  const H = p.h || 1.0; // cao từ mặt bệ tới đỉnh chóp trụ (chỉnh được: 0,6 – 2,0 m)
  const baseH = p.baseH ?? 0.5; // chiều cao tường / bệ chân rào (chỉnh được)
  const totalW = panels * panelW;
  const y0 = baseH; // mặt bệ

  const mats = {
    steel: std(colorHex, 0.5, 0.55),
    frame: std(colorHex, 0.55, 0.5),
    hardware: std(colorHex, 0.45, 0.6),
    weld: std(colorHex, 0.78, 0.35),
    satin: std('#a3aba9', 0.3, 0.88),
    dark: std('#0f1416', 0.8, 0.2),
    granite: std('#a9aca8', 0.75, 0.05),
    stone: new THREE.MeshStandardMaterial({
      map: makeNoiseTexture(64, [132, 136, 134], 26, {
        repeat: [totalW / 0.6, 1],
        draw(ctx, s) {
          ctx.strokeStyle = '#00000030';
          ctx.lineWidth = 2;
          for (const y of [s * 0.5]) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(s, y); ctx.stroke(); }
          for (const x of [0, s * 0.5]) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, s * 0.5); ctx.stroke(); }
          for (const x of [s * 0.25, s * 0.75]) { ctx.beginPath(); ctx.moveTo(x, s * 0.5); ctx.lineTo(x, s); ctx.stroke(); }
        },
      }),
      roughness: 0.9,
    }),
  };
  function setColor(hex) {
    const c = new THREE.Color(hex);
    mats.steel.color.copy(c);
    mats.frame.color.copy(c).multiplyScalar(0.88);
    mats.hardware.color.copy(c).multiplyScalar(0.75);
    mats.weld.color.copy(c).multiplyScalar(0.6).lerp(new THREE.Color('#7d7670'), 0.35);
  }
  setColor(colorHex);

  const batch = createBatch(mats);
  const root = new THREE.Group();
  root.name = 'hang-rao';
  const anchors = {};
  const marker = (parent, name, x, y, z) => {
    if (anchors[name]) return;
    const o = new THREE.Object3D();
    o.position.set(x, y, z);
    parent.add(o);
    anchors[name] = o;
  };
  const count = { bars: 0, spears: 0, ornaments: 0, rails: 0, railLen: 0, midRails: 0 };

  // ---------- Bệ đá ----------
  box(root, totalW + 0.3, baseH - 0.04, 0.4, mats.stone, 0, (baseH - 0.04) / 2, 0, 'be-da');
  box(root, totalW + 0.36, 0.04, 0.46, mats.granite, 0, baseH - 0.02, 0, 'mat-be');

  // ---------- Trụ ----------
  const postTop = y0 + H - 0.055; // đỉnh thân trụ, chóp phía trên
  for (let k = 0; k <= panels; k++) {
    const x = -totalW / 2 + k * panelW;
    const ph = postTop - y0;
    box(root, POST, ph, POST, mats.frame, x, y0 + ph / 2, 0, 'tru-rao');
    box(root, POST + 0.016, 0.008, POST + 0.016, mats.frame, x, postTop + 0.004, 0, 'nap-tru');
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.066, 0.047, 4), mats.frame);
    cone.rotation.y = Math.PI / 4;
    cone.position.set(x, postTop + 0.008 + 0.0235, 0);
    cone.castShadow = true;
    root.add(cone);
    // đế trụ + bulông nở
    box(root, 0.14, 0.008, 0.14, mats.hardware, x, y0 + 0.004, 0, 'de-tru');
    for (const dx of [-0.05, 0.05]) for (const dz of [-0.05, 0.05]) batch.bolt(root, x + dx, y0 + 0.008, dz, [0, 1, 0]);
    // hàn chân trụ + nắp trụ
    for (const [a, b, nrm] of [
      [[x - POST / 2, y0 + 0.0095, POST / 2], [x + POST / 2, y0 + 0.0095, POST / 2], [0, 0.6, 0.8]],
      [[x - POST / 2, y0 + 0.0095, -POST / 2], [x + POST / 2, y0 + 0.0095, -POST / 2], [0, 0.6, -0.8]],
      [[x - POST / 2, y0 + 0.0095, -POST / 2], [x - POST / 2, y0 + 0.0095, POST / 2], [-0.8, 0.6, 0]],
      [[x + POST / 2, y0 + 0.0095, -POST / 2], [x + POST / 2, y0 + 0.0095, POST / 2], [0.8, 0.6, 0]],
    ]) batch.seam(root, a, b, nrm);
    batch.seam(root, [x - POST / 2, postTop - 0.001, POST / 2], [x + POST / 2, postTop - 0.001, POST / 2], [0, 0, 1]);
    if (k === 1) {
      marker(root, 'post', x, postTop, 0);
      marker(root, 'base', x, y0 + 0.01, 0);
    }
  }

  // ---------- Hình hoa văn ----------
  function quaTram(g, cx, cy, size) {
    // khung vuông xoay 45°, lưới 3 × 3 bên trong
    const d = new THREE.Group();
    d.position.set(cx, cy, 0);
    d.rotation.z = Math.PI / 4;
    g.add(d);
    const a = size;
    for (const s of [-1, 1]) {
      box(d, a + FLAT, FLAT, FLAT_D, mats.steel, 0, (s * a) / 2, 0);
      box(d, FLAT, a + FLAT, FLAT_D, mats.steel, (s * a) / 2, 0, 0);
    }
    for (const t of [-a / 6, a / 6]) {
      box(d, a, FLAT * 0.8, FLAT_D * 0.9, mats.steel, 0, t, 0);
      box(d, FLAT * 0.8, a, FLAT_D * 0.9, mats.steel, t, 0, 0);
    }
    // hàn 4 đỉnh vào song
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const r = (a * Math.SQRT2) / 2 + FLAT * 0.5;
      const px = cx + dx * r * 0.98;
      const py = cy + dy * r * 0.98;
      for (const zs of [1, -1]) batch.seam(g, [px - 0.006, py, (zs * FLAT_D) / 2], [px + 0.006, py, (zs * FLAT_D) / 2], [0, 0, zs]);
    }
    count.ornaments++;
  }

  function spiral(g, cx, cy, r0, mirrorX, flipY, turns = 1.3) {
    const pts = [];
    for (let i = 0; i <= 30; i++) {
      const t = i / 30;
      const ang = Math.PI + t * turns * Math.PI * 2;
      const r = r0 * (1 - 0.78 * t);
      let dx = Math.cos(ang) * r;
      let dy = Math.sin(ang) * r;
      if (mirrorX) dx = -dx;
      if (flipY) dy = -dy;
      pts.push(new THREE.Vector3(cx + dx, cy + dy, 0));
    }
    const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.0055, 8, false), mats.steel);
    m.castShadow = true;
    m.receiveShadow = true;
    g.add(m);
  }

  function hoaVanUon(g, cx, cy) {
    // 4 cuốn chữ C quay lưng vào song: 2 cuốn trên, 2 cuốn dưới
    const r = 0.034;
    for (const side of [-1, 1]) {
      spiral(g, cx + side * (r + 0.004), cy + 0.03, r, side < 0, false);
      spiral(g, cx + side * (r + 0.004), cy - 0.03, r, side < 0, true);
    }
    for (const dy of [0.03, -0.03]) for (const zs of [1, -1]) batch.seam(g, [cx - 0.012, cy + dy, zs * 0.007], [cx + 0.012, cy + dy, zs * 0.007], [0, 0, zs]);
    count.ornaments++;
  }

  // ---------- Từng tấm rào ----------
  const railLowY = y0 + 0.075;
  const railTopY = y0 + H - Math.min(0.3, Math.max(0.2, H * 0.32)); // phần mũi giáo phía trên giữ 20–30 cm
  const barTop = y0 + H - 0.1; // chân mũi giáo
  for (let k = 0; k < panels; k++) {
    const g = new THREE.Group();
    g.name = `tam-rao-${k + 1}`;
    root.add(g);
    const xa = -totalW / 2 + k * panelW + POST / 2;
    const xb = xa + panelW - POST;
    const span = xb - xa;
    const nBars = Math.max(6, Math.round(span / 0.15) - 1);
    const pitch = span / (nBars + 1);
    const barX = Array.from({ length: nBars }, (_, i) => xa + pitch * (i + 1));
    const gapX = [xa + pitch / 2, ...barX.map((x) => x + pitch / 2)];
    const mid = (xa + xb) / 2;
    const arch = style === 'vom-qua-tram';
    const topAt = (x) => (arch ? railTopY - 0.03 + 0.11 * Math.sin((Math.PI * (x - xa)) / span) : railTopY);

    // thanh ngang dưới
    box(g, span, RAIL_H, RAIL_D, mats.frame, mid, railLowY, 0, 'thanh-ngang');
    count.rails++;
    count.railLen = span;
    // thanh ngang trên (thẳng hoặc vòm)
    if (arch) {
      const pts = [];
      for (let i = 0; i <= 24; i++) {
        const x = xa + (span * i) / 24;
        pts.push(new THREE.Vector3(x, topAt(x), 0));
      }
      const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 64, 0.016, 10, false), mats.frame);
      m.castShadow = true;
      m.name = 'thanh-vom';
      g.add(m);
      box(g, span, RAIL_H, RAIL_D, mats.frame, mid, railTopY - 0.03, 0);
    } else {
      box(g, span, RAIL_H, RAIL_D, mats.frame, mid, railTopY, 0, 'thanh-ngang');
    }
    count.rails++;
    // hàn thanh ngang vào trụ
    for (const [x, s] of [[xa, 1], [xb, -1]]) {
      for (const y of arch ? [railLowY, railTopY - 0.03] : [railLowY, railTopY]) {
        for (const zs of [1, -1]) batch.seam(g, [x + s * 0.0015, y - RAIL_H / 2 + 0.003, (zs * RAIL_D) / 2], [x + s * 0.0015, y + RAIL_H / 2 - 0.003, (zs * RAIL_D) / 2], [s * 0.5, 0, zs * 0.85]);
      }
    }

    // thanh ngang giữa cho dải trang trí
    let bandLow = null;
    if (style === 'vong-tron' || style === 'chu-khoa') {
      bandLow = railTopY - 0.115;
      box(g, span, RAIL_H * 0.8, RAIL_D, mats.frame, mid, bandLow, 0, 'thanh-ngang-giua');
      count.midRails++;
      for (const [x, s] of [[xa, 1], [xb, -1]]) for (const zs of [1, -1]) batch.seam(g, [x + s * 0.0015, bandLow - 0.01, (zs * RAIL_D) / 2], [x + s * 0.0015, bandLow + 0.01, (zs * RAIL_D) / 2], [s * 0.5, 0, zs * 0.85]);
    }

    // Rào cao: thêm thanh ngang trung gian, chia thành nhiều hàng ô trang trí (kiểu quả trám / hoa văn uốn)
    const band = railTopY - railLowY;
    const multi = !arch && !bandLow && (style === 'qua-tram-2' || style === 'qua-tram-3' || style === 'hoa-van-uon');
    const nRows = multi ? Math.max(1, Math.round(band / 0.42)) : 1;
    const midYs = [];
    for (let r = 1; r < nRows; r++) {
      const ym = railLowY + (r * band) / nRows;
      midYs.push(ym);
      box(g, span, RAIL_H * 0.8, RAIL_D, mats.frame, mid, ym, 0, 'thanh-ngang-giua');
      count.midRails++;
      for (const [x, s] of [[xa, 1], [xb, -1]]) for (const zs of [1, -1]) batch.seam(g, [x + s * 0.0015, ym - 0.01, (zs * RAIL_D) / 2], [x + s * 0.0015, ym + 0.01, (zs * RAIL_D) / 2], [s * 0.5, 0, zs * 0.85]);
    }

    // song + mũi giáo
    for (const x of barX) {
      const top = arch ? topAt(x) + 0.075 : barTop;
      const len = top - (railLowY - RAIL_H / 2);
      box(g, BAR, len, BAR, mats.steel, x, railLowY - RAIL_H / 2 + len / 2, 0, 'song');
      box(g, 0.026, 0.01, 0.026, mats.steel, x, top + 0.005, 0);
      const sp = new THREE.Mesh(new THREE.ConeGeometry(0.019, 0.062, 4), mats.steel);
      sp.rotation.y = Math.PI / 4;
      sp.position.set(x, top + 0.01 + 0.031, 0);
      sp.castShadow = true;
      g.add(sp);
      count.bars++;
      count.spears++;
      const ys = (arch ? [railLowY, topAt(x)] : bandLow ? [railLowY, bandLow, railTopY] : [railLowY, railTopY]).concat(midYs);
      for (const y of ys) {
        for (const zs of [1, -1]) batch.seam(g, [x - BAR / 2 + 0.002, y + RAIL_H / 2 + 0.0015, (zs * BAR) / 2], [x + BAR / 2 - 0.002, y + RAIL_H / 2 + 0.0015, (zs * BAR) / 2], [0, 0.6, zs * 0.8]);
      }
      if (k === 0 && x === barX[1]) marker(g, 'weld', x, railTopY + RAIL_H / 2, BAR / 2);
    }

    // hoa văn
    const ornY = (railLowY + (arch ? railTopY - 0.03 : railTopY)) / 2 + 0.01;
    const nearestGap = (u) => gapX.reduce((best, x) => (Math.abs(x - (xa + u * span)) < Math.abs(best - (xa + u * span)) ? x : best), gapX[0]);
    const nearestBar = (u) => barX.reduce((best, x) => (Math.abs(x - (xa + u * span)) < Math.abs(best - (xa + u * span)) ? x : best), barX[0]);
    const size = Math.min(0.13, pitch * 0.95);
    const ornRows = nRows > 1 ? Array.from({ length: nRows }, (_, r) => railLowY + ((r + 0.5) * band) / nRows + 0.005) : [ornY];
    if (style === 'qua-tram-2') {
      for (const oy of ornRows) for (const u of [0.25, 0.75]) quaTram(g, nearestGap(u), oy, size);
    } else if (style === 'qua-tram-3') {
      for (const oy of ornRows) for (const u of [0.2, 0.5, 0.8]) quaTram(g, nearestGap(u), oy, size);
    } else if (style === 'vom-qua-tram') {
      quaTram(g, nearestGap(0.5), ornY - 0.01, size);
    } else if (style === 'hoa-van-uon') {
      for (const oy of ornRows) for (const u of [0.14, 0.38, 0.62, 0.86]) hoaVanUon(g, nearestBar(u), oy + 0.04);
    } else if (style === 'vong-tron') {
      const cyR = (bandLow + railTopY) / 2;
      const r = Math.min(0.04, (railTopY - bandLow - RAIL_H) / 2 - 0.004, pitch / 2 - 0.012);
      for (const x of gapX) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.006, 8, 32), mats.steel);
        ring.position.set(x, cyR, 0);
        ring.castShadow = true;
        g.add(ring);
        for (const s of [-1, 1]) for (const zs of [1, -1]) batch.seam(g, [x + s * (r + 0.004) - 0.003, cyR, zs * 0.006], [x + s * (r + 0.004) + 0.003, cyR, zs * 0.006], [0, 0, zs]);
        count.ornaments++;
      }
    } else if (style === 'chu-khoa') {
      const yL = bandLow + 0.035;
      const yH = railTopY - 0.035;
      gapX.forEach((x, i) => {
        const y = i % 2 ? yH : yL;
        box(g, pitch - BAR, FLAT, FLAT_D, mats.steel, x, y, 0, 'chu-khoa');
        const ex = x + ((i % 2 ? 1 : -1) * (pitch - BAR)) / 2;
        for (const zs of [1, -1]) batch.seam(g, [ex, y - 0.005, (zs * FLAT_D) / 2], [ex, y + 0.005, (zs * FLAT_D) / 2], [0, 0, zs]);
        count.ornaments++;
      });
    }
    if (k === 0) marker(g, 'ornament', style === 'vong-tron' ? gapX[2] : style === 'chu-khoa' ? gapX[2] : style === 'hoa-van-uon' ? nearestBar(0.14) : nearestGap(style === 'qua-tram-3' ? 0.2 : style === 'vom-qua-tram' ? 0.5 : 0.25), ornY, 0);
  }
  marker(root, 'center', 0, y0 + H * 0.5, 0);

  batch.flush();

  // ---------- Bảng linh kiện ----------
  const stats = batch.stats;
  const bars = count.bars / panels;
  const rows = [
    ['Tổng thể đoạn rào', 1, `${mm(totalW)} × ${mm(H)}`, mm(POST), `${panels} tấm × ${mm(panelW)} (tim trụ); rào cao ${mm(H)} tính từ mặt bệ, bệ tường cao ${mm(baseH)} → tổng cao ${mm(H + baseH)}.`],
    ['Trụ rào thép hộp', panels + 1, `${mm(postTop - y0)} × ${mm(POST)}`, mm(POST), 'Thép hộp vuông, hàn kín chân vào đế.'],
    ['Nắp + chóp trụ', panels + 1, `${mm(POST + 0.016)} × ${mm(POST + 0.016)}`, '8 + chóp 47', 'Chóp kim tự tháp hàn lên nắp.'],
    ['Đế trụ', panels + 1, '140 × 140', '8', '4 bulông nở mỗi đế, bắt xuống bệ.'],
    ['Thanh ngang trên / dưới', count.rails, `${mm(count.railLen)} × ${mm(RAIL_H)}`, mm(RAIL_D), style === 'vom-qua-tram' ? 'Thanh trên uốn vòm cao 110 mm ở giữa + thanh đỡ thẳng.' : 'Đột lỗ cho song xuyên qua, hàn hai đầu vào trụ.'],
  ];
  if (count.midRails) rows.push(['Thanh ngang giữa (dải trang trí)', count.midRails, `${mm(count.railLen)} × ${mm(RAIL_H * 0.8)}`, mm(RAIL_D), 'Giới hạn dải vòng tròn / chữ khoá.']);
  rows.push(['Song đứng', count.bars, `Dài tới ${mm(barTop - railLowY + RAIL_H / 2 + (style === 'vom-qua-tram' ? 0.12 : 0))}`, `${mm(BAR)} × ${mm(BAR)}`, `${bars} song mỗi tấm, bước ${mm((panelW - POST) / (bars + 1))}.`]);
  rows.push(['Mũi giáo + đai', count.spears, 'Cao 62', 'Đáy 27', 'Đúc gang / thép, hàn lên đầu song.']);
  const orn = {
    'qua-tram-2': ['Quả trám lưới 3 × 3', 'Khung vuông xoay 45°, bản dẹt 12 × 18.'],
    'qua-tram-3': ['Quả trám lưới 3 × 3', 'Khung vuông xoay 45°, bản dẹt 12 × 18.'],
    'vom-qua-tram': ['Quả trám lưới 3 × 3', 'Đặt giữa tấm, dưới đỉnh vòm.'],
    'hoa-van-uon': ['Bộ hoa văn uốn (4 cuốn C)', 'Sắt đặc Ø11 uốn nguội, hàn vào song.'],
    'vong-tron': ['Vòng tròn trang trí', 'Sắt đặc Ø12 uốn tròn, hàn hai bên vào song.'],
    'chu-khoa': ['Thanh chữ khoá', 'Bản dẹt 12 × 18, so le trên / dưới tạo hoa văn chữ khoá.'],
  }[style];
  rows.push([orn[0], count.ornaments, '—', '—', orn[1]]);
  rows.push(['Tường / bệ chân rào', 1, `${mm(totalW + 0.36)} × ${mm(baseH)}`, '460', 'Xây gạch ốp đá, mặt bệ đá granite 40 mm; chiều cao chỉnh được.']);
  rows.push(['Bulông nở + long đen', stats.bolts, 'M10', '—', 'Bắt đế trụ xuống bệ.']);
  rows.push(['Đường hàn', stats.seams, `Tổng ≈ ${mm(stats.weldLength)} mm`, '—', 'Chân trụ, nắp trụ, thanh ngang – trụ, song – thanh ngang, hoa văn.']);

  // ---------- Phông nền: tường nhà + bụi cây ----------
  const backdrop = new THREE.Group();
  backdrop.name = 'phong-nen';
  const hedge = std('#3f6b35', 0.9, 0);
  hedge.flatShading = true;
  for (let x = -totalW / 2; x <= totalW / 2; x += 0.55) {
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.34, 1), hedge);
    m.scale.set(1.25, 0.85, 1);
    m.position.set(x, 0.32, -0.75);
    m.castShadow = true;
    m.receiveShadow = true;
    backdrop.add(m);
  }
  box(backdrop, totalW + 6, 3.2, 0.2, std('#efede7', 0.92, 0), 0, 1.6, -3.2);
  box(backdrop, 1.4, 2.3, 0.05, std('#3b4045', 0.4, 0.4), -1.4, 1.15, -3.08);
  box(backdrop, 1.6, 1.5, 0.05, new THREE.MeshStandardMaterial({ color: '#2c3b44', metalness: 0.85, roughness: 0.08 }), 1.6, 1.6, -3.08);
  box(backdrop, totalW + 6, 0.02, 4, std('#c4c6c0', 0.95, 0), 0, -0.01, -1.4);

  root.userData.setColor = setColor;
  root.userData.groundY = 0;

  return {
    group: root,
    backdrop,
    setOpening() {},
    setColor,
    getAnchor(name) {
      const o = anchors[name];
      if (!o) return null;
      o.updateWorldMatrix(true, false);
      return o.getWorldPosition(new THREE.Vector3());
    },
    dims: { w: totalW, h: y0 + H, fenceH: H, baseH, panelW, pillarOuter: totalW / 2 + 0.2 },
    partsRows: rows,
    stats,
  };
}

function makeLabel(text, width) {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = 'rgba(251,247,238,0.95)';
  ctx.fillRect(0, 0, 1024, 128);
  ctx.fillStyle = '#b3261e';
  ctx.font = '700 60px Segoe UI, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(text, 512, 86);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false }));
  s.scale.set(width, (width * 128) / 1024, 1);
  s.renderOrder = 11;
  return s;
}

export function buildFenceDimensions(f) {
  const { w, fenceH, baseH, panelW } = f.dims;
  const g = new THREE.Group();
  const mat = new THREE.LineBasicMaterial({ color: 0xd0302a, depthTest: false });
  const z = 0.2;
  const seg = (a, b) => {
    const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(...a), new THREE.Vector3(...b)]), mat);
    l.renderOrder = 10;
    g.add(l);
  };
  const x = w / 2 + 0.18;
  seg([x, baseH, z], [x, baseH + fenceH, z]);
  for (const y of [baseH, baseH + fenceH]) seg([x - 0.04, y, z], [x + 0.04, y, z]);
  const lb = makeLabel(`${Math.round(fenceH * 100)} cm`, 0.34);
  lb.position.set(x + 0.2, baseH + fenceH / 2, z);
  g.add(lb);
  const y = baseH + fenceH + 0.12;
  seg([-w / 2, y, z], [-w / 2 + panelW, y, z]);
  for (const xx of [-w / 2, -w / 2 + panelW]) seg([xx, y - 0.03, z], [xx, y + 0.03, z]);
  const lb2 = makeLabel(`${mm(panelW)} mm`, 0.42);
  lb2.position.set(-w / 2 + panelW / 2, y + 0.06, z);
  g.add(lb2);
  return g;
}
