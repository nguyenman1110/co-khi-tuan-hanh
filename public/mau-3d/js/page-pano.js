// Trang chi tiết cổng pano: cảnh biệt thự, mở/đóng, chốt, góc nhìn cận chi tiết, bảng số đo.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { mountChrome, esc, bindRange, fmtM, quoteUrl } from './common.js';
import { SITE } from '../site.config.js';
import { CATEGORIES, STYLES, COLORS, MODELS, getModel, getColor, labelOf } from '../data/models.js';
import { disposeGroup } from './gate-builder.js';
import { hasWebGL } from './viewer.js';
import { buildPanoGate, buildDimensions, mm } from './pano/pano-gate.js';
import { buildVilla } from './pano/villa-scene.js';
import { makeRenderer, createWorldScene, makeTimer } from './pano/scene-setup.js';
import { buildFenceDimensions, FENCE_STYLES } from './pano/fence-detail.js';
import { getHidden } from './hidden.js';

mountChrome('gallery');
const $ = (id) => document.getElementById(id);

const hiddenIds = await getHidden();
const found0 = getModel(new URLSearchParams(location.search).get('id'));
const found = found0 && !hiddenIds.has(found0.id) ? found0 : null; // mẫu đã ẩn → về thư viện
if (found && found.trang === 'pano') init(found);
else location.replace('./');

// Trên điện thoại cột tuỳ chọn chia thành tab; trên máy tính các khối hiện liền nhau (CSS ẩn thanh tab).
function setupTabs(noOps) {
  const bar = $('tabs');
  const show = (name) => {
    for (const b of bar.querySelectorAll('button')) b.setAttribute('aria-selected', String(b.dataset.tab === name));
    for (const pane of document.querySelectorAll('.tab-pane')) pane.classList.toggle('on', pane.dataset.pane === name);
  };
  if (noOps) bar.querySelector('[data-tab="ops"]').hidden = true;
  bar.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-tab]');
    if (!b) return;
    show(b.dataset.tab);
    // chỉ cuộn thanh tab (scrollIntoView sẽ cuộn cả trang)
    bar.scrollTo({ left: b.offsetLeft - (bar.clientWidth - b.offsetWidth) / 2, behavior: 'smooth' });
  });
  show(noOps ? 'views' : 'ops');
}

function init(model) {
  const p = model.params;
  document.title = `${model.ten} — ${SITE.name}`;
  $('name').textContent = model.ten;
  $('crumb-cat').textContent = labelOf(CATEGORIES, model.loai);
  $('crumb-cat').href = `./?loai=${encodeURIComponent(model.loai)}`;
  $('desc').textContent = model.moTa;
  $('quote-cta').href = quoteUrl(model.ten);
  $('w').innerHTML = `${mm(p.w)} <em>mm</em>`;
  $('h').innerHTML = `${mm(p.h)} <em>mm</em>`;
  $('dim-badge').textContent = `${mm(p.w)} × ${mm(p.h)} mm`;
  $('tags').innerHTML = `<span class="tag accent">${esc(labelOf(CATEGORIES, model.loai))}</span>
    <span class="tag">${esc(labelOf(STYLES, model.phongCach))}</span>
    ${p.kind === 'fence-detail'
      ? `<span class="tag h-tag">Cao ${Math.round(p.h * 100)} cm</span><span class="tag">${p.panels} tấm × ${mm(p.panelW)}</span>`
      : `<span class="tag">${p.layout === 'swing2' ? '2 cánh mở quay' : '4 cánh gập đôi'}</span><span class="tag">Bản lề mặt trong</span>`}`;
  setupTabs(p.kind === 'fence-detail');
  if (p.kind === 'fence-detail') {
    $('ops').hidden = true;
    $('villa').closest('.opt').hidden = true;
    $('fence-opt').hidden = true;
  } else {
    $('gate-opt').hidden = true;
  }

  if (!hasWebGL()) {
    $('loading').innerHTML = '<b>Trình duyệt chưa hỗ trợ đồ hoạ 3D</b><span>Hãy mở bằng Chrome hoặc Edge và bật tăng tốc đồ hoạ.</span>';
    return;
  }
  // Nhường một khung hình để thông báo "Đang dựng" hiện ra trước khi dựng mô hình nặng.
  requestAnimationFrame(() =>
    setTimeout(() => {
      try {
        start(model);
      } catch (e) {
        console.error(e);
        $('loading').innerHTML = '<b>Chưa khởi tạo được đồ hoạ 3D</b><span>Hãy tải lại trang hoặc mở bằng Chrome / Edge.</span>';
      }
    }, 30),
  );
}

function start(model) {
  const p = model.params;
  const host = $('view');
  const renderer = makeRenderer({ preserveDrawingBuffer: true });
  const canvas = renderer.domElement;
  canvas.style.cssText = 'display:block;width:100%;height:100%;touch-action:none;';
  host.appendChild(canvas);

  const { scene, followShadow: followSun } = createWorldScene(renderer);

  let colorId = getColor(model.mauMacDinh).id;
  const hex = () => getColor(colorId).hex;
  const isFence = p.kind === 'fence-detail';
  // Trang hàng rào: rào nằm trong sân biệt thự, đi kèm một cổng chọn được.
  // Trang cổng: hàng rào hai bên sân chọn được trong FENCE_STYLES.
  const gateModels = MODELS.filter((m) => m.trang === 'pano' && m.params.kind === 'pano' && (!hiddenIds.has(m.id) || m.id === model.id));
  let gateModelId = isFence ? (gateModels.find((m) => m.id === 'phoi-sen-4-canh') || gateModels[0] || { id: 'phoi-sen-4-canh' }).id : model.id;
  let fenceStyle = isFence ? p.style : 'qua-tram-2';
  // Chiều cao chỉnh được: rào, tường chân rào (bệ), tường bao
  let fenceH = isFence ? p.h : 1.0;
  let baseH = isFence ? (p.baseH ?? 0.5) : 0.5;
  let wallH = 1.9;
  let gate = null;
  let villa = null;
  let main = null;
  let dims = null;
  const A = {};

  $('fence-style').innerHTML = Object.entries(FENCE_STYLES)
    .map(([k, ten]) => `<option value="${k}"${k === fenceStyle ? ' selected' : ''}>${esc(ten)}</option>`)
    .join('') + '<option value="cu">Rào thanh đứng cao (đơn giản)</option>';
  $('gate-pick').innerHTML = gateModels
    .map((m) => `<option value="${m.id}"${m.id === gateModelId ? ' selected' : ''}>${esc(m.ten)}</option>`)
    .join('');
  $('shield').checked = !!(isFence ? false : p.shield);

  const plainGround = new THREE.Mesh(
    new THREE.CircleGeometry(9, 64),
    new THREE.MeshStandardMaterial({ color: '#c4c8c0', roughness: 0.95 }),
  );
  plainGround.rotation.x = -Math.PI / 2;
  plainGround.position.y = -0.002;
  plainGround.receiveShadow = true;
  plainGround.visible = false;
  scene.add(plainGround);

  const drop = (o) => {
    if (!o) return;
    o.parent?.remove(o);
    disposeGroup(o);
  };

  function renderParts() {
    const rows = [...main.partsRows];
    if (main === gate && gate.shieldRow && $('shield').checked) rows.push(gate.shieldRow);
    const subject = isFence ? `${model.ten} (đoạn rào trong sân)` : model.ten;
    $('parts-sub').textContent = `${subject}.`;
    $('parts-body').innerHTML = rows
      .map((r, i) => `<tr><td>${i + 1}</td><td>${esc(r[0])}</td><td>${esc(r[1])}</td><td>${esc(r[2])}</td><td>${esc(r[3])}</td><td>${esc(r[4])}</td></tr>`)
      .join('');
  }

  function buildWorld(rebuildGate) {
    if (rebuildGate || !gate) {
      if (gate) drop(gate.group);
      gate = buildPanoGate(getModel(gateModelId).params, hex());
      scene.add(gate.group);
    }
    gate.setShield($('shield').checked);
    $('shield-opt').hidden = !gate.hasShield;
    drop(villa && villa.group);
    villa = buildVilla({ gateW: gate.dims.w, pillarOuter: gate.dims.pillarOuter, colorHex: hex(), fenceStyle, fenceH, baseH, wallH });
    scene.add(villa.group);
    refreshMain();
    applyVilla();
  }
  // Gắn lại "đối tượng chính" (cổng hoặc đoạn rào), đường kích thước, mốc camera, bảng số đo
  function refreshMain() {
    drop(dims);
    if (isFence) {
      main = villa.detailFences.find((f) => f.side === -1).api;
      dims = buildFenceDimensions(main);
      main.group.add(dims);
      const total = baseH + fenceH;
      $('h').innerHTML = `${mm(fenceH)} <em>mm</em>`;
      $('w').innerHTML = `${mm(main.dims.w)} <em>mm</em>`;
      $('dim-badge').textContent = `${mm(main.dims.w)} × ${mm(fenceH)} mm · cao tổng ${mm(total)}`;
      $('tags').querySelector('.h-tag').textContent = `Cao ${Math.round(fenceH * 100)} cm`;
    } else {
      main = gate;
      dims = buildDimensions(gate);
      scene.add(dims);
    }
    dims.visible = $('dims').checked;
    gate.setOpening(0);
    scene.updateMatrixWorld(true);
    for (const k of ['hinge', 'foldHinge', 'latch', 'shoot', 'center', 'handle', 'lock', 'ornament', 'post', 'base']) A[k] = main.getAnchor(k);
    renderParts();
  }
  function applyVilla() {
    const on = isFence || $('villa').checked;
    if (villa) villa.group.visible = on;
    plainGround.visible = !on;
  }

  const camera = new THREE.PerspectiveCamera(38, 1, 0.01, 250);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.screenSpacePanning = true;
  controls.minDistance = 0.15;
  controls.maxDistance = 42;
  controls.maxPolarAngle = Math.PI / 2 - 0.015;

  function resize() {
    const w = Math.max(1, host.clientWidth);
    const h = Math.max(1, host.clientHeight);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(host);
  resize();

  buildWorld(true);

  // ---------- Góc nhìn ----------
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  function fitDist(width, height) {
    const vfov = THREE.MathUtils.degToRad(camera.fov);
    const hfov = 2 * Math.atan(Math.tan(vfov / 2) * camera.aspect);
    return Math.max(height / 2 / Math.tan(vfov / 2), width / 2 / Math.tan(hfov / 2)) * 1.1;
  }
  const gateFit = () => fitDist(gate.dims.pillarOuter * 2 + 0.4, gate.dims.h + 0.7);
  const gateCenter = () => V(0, gate.dims.h * 0.5, 0);
  const fenceFit = () => fitDist(main.dims.w * 0.7, main.dims.h + 0.5);
  const overview = ['overview', 'Toàn cảnh nhà', () => ({ t: V(0.6, 1.8, -7), p: V(11, 9.5, 14), villa: true })];
  const FENCE_VIEWS = [
    ['perspective', 'Phối cảnh rào', () => ({ t: A.center, p: A.center.clone().addScaledVector(V(0.45, 0.2, 1).normalize(), fenceFit()) })],
    ['front', 'Mặt ngoài', () => ({ t: A.center, p: A.center.clone().add(V(0, 0.15, fenceFit())) })],
    ['inside', 'Mặt trong', () => ({ t: A.center, p: A.center.clone().add(V(0.8, 0.4, -fenceFit())) })],
    ['withgate', 'Rào cùng cổng', () => {
      const t = V(-gate.dims.pillarOuter - 1.4, 0.8, 0);
      return { t, p: V(gate.dims.pillarOuter * 0.4 + 1.2, 1.9, 6.8) };
    }],
    overview,
    ['ornament', 'Cận hoa văn', () => ({ t: A.ornament, p: A.ornament.clone().add(V(0.12, 0.08, 0.55)) })],
    ['post', 'Cận chóp trụ', () => ({ t: A.post, p: A.post.clone().add(V(0.25, 0.18, 0.4)) })],
    ['base', 'Cận đế trụ', () => ({ t: A.base, p: A.base.clone().add(V(0.22, 0.2, 0.38)) })],
  ];
  const GATE_VIEWS = [
    ['perspective', 'Phối cảnh cổng', () => ({ t: gateCenter(), p: gateCenter().addScaledVector(V(0.38, 0.14, 1).normalize(), gateFit()) })],
    ['front', 'Mặt ngoài', () => ({ t: gateCenter(), p: gateCenter().add(V(0, 0.1, gateFit())) })],
    ['inside', 'Mặt trong sân', () => ({ t: gateCenter(), p: gateCenter().add(V(-1.0, 0.45, -gateFit())) })],
    ['withfence', 'Cổng cùng hàng rào', () => ({ t: V(0, 0.9, 0), p: V(5.5, 2.6, 9.5), villa: true })],
    overview,
    ['hinge', 'Cận bản lề', () => ({ t: A.hinge, p: A.hinge.clone().add(V(0.34, 0.12, -0.42)) })],
    ['foldHinge', 'Cận bản lề gập', () => (A.foldHinge ? { t: A.foldHinge, p: A.foldHinge.clone().add(V(-0.16, 0.12, -0.5)), close: true } : null)],
    ['handle', 'Cận tay nắm', () => (A.handle ? { t: A.handle, p: A.handle.clone().add(V(0.3, 0.05, 0.75)), close: true } : null)],
    ['lock', 'Cận khóa điện tử', () => (A.lock ? { t: A.lock, p: A.lock.clone().add(V(0.22, 0.05, 0.5)), close: true } : null)],
    ['latch', 'Cận chốt ngang', () => ({ t: A.latch, p: A.latch.clone().add(V(0.16, 0.12, -0.5)), close: true })],
    ['shoot', 'Cận chốt nền', () => ({ t: A.shoot, p: A.shoot.clone().add(V(-0.22, 0.22, -0.5)), close: true })],
  ];
  let VIEWS = [];
  function renderViews() {
    VIEWS = (isFence ? FENCE_VIEWS : GATE_VIEWS).filter(([key]) => !['foldHinge', 'handle', 'lock'].includes(key) || A[key]);
    $('views').innerHTML = VIEWS.map(([key, label]) => `<button type="button" data-view="${key}">${label}</button>`).join('');
  }
  renderViews();

  let fly = null;
  function goView(key, instant = false) {
    const def = VIEWS.find((v) => v[0] === key);
    const v = def && def[2]();
    if (!v) return;
    if (v.close) setDestination(0);
    if (v.villa && !$('villa').checked) {
      $('villa').checked = true;
      applyVilla();
    }
    if (instant) {
      camera.position.copy(v.p);
      controls.target.copy(v.t);
      controls.update();
      return;
    }
    fly = { p0: camera.position.clone(), t0: controls.target.clone(), p1: v.p, t1: v.t, k: 0 };
  }
  $('views').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-view]');
    if (b) goView(b.dataset.view);
  });
  controls.addEventListener('start', () => (fly = null));
  goView('perspective', true);

  // Chỉnh chiều cao: chỉ dựng lại phần rào / tường, giữ nguyên góc nhìn
  const rngFence = bindRange('rng-fence', (v) => {
    fenceH = v;
    villa.rebuildFences({ fenceH, baseH });
    refreshMain();
  });
  const rngBase = bindRange('rng-base', (v) => {
    baseH = v;
    villa.rebuildFences({ fenceH, baseH });
    refreshMain();
  });
  bindRange('rng-wall', (v) => {
    wallH = v;
    villa.rebuildWalls(v);
  });
  rngFence.set(fenceH);
  rngBase.set(baseH);
  document.getElementById('rng-wall').value = wallH;
  document.getElementById('rng-wall-v').textContent = fmtM(wallH);

  // Đổi kiểu rào / cổng đi kèm → dựng lại sân
  $('fence-style').onchange = () => {
    fenceStyle = $('fence-style').value;
    villa.rebuildFences({ style: fenceStyle, fenceH, baseH });
    refreshMain();
  };
  $('gate-pick').onchange = () => {
    gateModelId = $('gate-pick').value;
    buildWorld(true);
    renderViews();
    goView('perspective', true);
  };
  $('shield').onchange = () => {
    gate.setShield($('shield').checked);
    renderParts();
  };

  // ---------- Mở / đóng ----------
  let opening = 0;
  let destination = 0;
  let auto = false;
  let cycle = 0;
  let manual = false;
  let manualK = 0;
  const amount = $('amount');
  function setDestination(v) {
    destination = Math.max(0, Math.min(1, v));
    amount.value = Math.round(destination * 100);
    $('toggle').textContent = destination > 0.5 ? 'Đóng cổng' : 'Mở cổng';
    auto = false;
    $('auto').textContent = 'Tự động trình diễn';
  }
  $('toggle').onclick = () => setDestination(destination > 0.5 ? 0 : 1);
  amount.oninput = () => setDestination(+amount.value / 100);
  $('bolt').onclick = () => {
    if (opening > 0.005 || destination > 0 || auto) return;
    manual = !manual;
  };
  $('auto').onclick = () => {
    auto = !auto;
    cycle = 0;
    $('auto').textContent = auto ? 'Dừng trình diễn' : 'Tự động trình diễn';
  };

  // ---------- Màu, hiển thị ----------
  const swatchesEl = $('swatches');
  swatchesEl.innerHTML = COLORS.map(
    (c) => `<button type="button" class="swatch" data-id="${c.id}" aria-pressed="${c.id === colorId}" title="${esc(c.ten)}"><i style="background:${c.hex}"></i>${esc(c.ten)}</button>`,
  ).join('');
  swatchesEl.addEventListener('click', (e) => {
    const b = e.target.closest('.swatch');
    if (!b) return;
    colorId = b.dataset.id;
    for (const s of swatchesEl.querySelectorAll('.swatch')) s.setAttribute('aria-pressed', String(s.dataset.id === colorId));
    gate.setColor(hex());
    villa.setColor(hex());
  });
  $('villa').onchange = applyVilla;
  $('dims').onchange = () => (dims.visible = $('dims').checked);

  // ---------- Bảng số đo ----------
  $('parts-open').onclick = () => $('parts-dialog').showModal();
  $('parts-close').onclick = () => $('parts-dialog').close();
  $('parts-print').onclick = () => window.print();

  $('capture').onclick = () => {
    renderer.render(scene, camera);
    const a = document.createElement('a');
    a.download = `${model.id}-phoi-canh.png`;
    a.href = canvas.toDataURL('image/png');
    a.click();
  };
  $('fullscreen').onclick = () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else $('stage').requestFullscreen?.();
  };

  // ---------- Vòng lặp ----------
  const clock = makeTimer();
  let lastUI = '';
  const followShadow = () => followSun(camera, controls.target);
  function updateUI() {
    const pct = Math.round(opening * 100);
    const boltLocked = opening > 0.005 || destination > 0 || auto;
    const face = camera.position.z - controls.target.z;
    const key = `${pct}|${boltLocked}|${manual}|${face > 0.15 ? 1 : face < -0.15 ? -1 : 0}`;
    if (key === lastUI) return;
    lastUI = key;
    $('percent').textContent = `${pct}%`;
    $('state').textContent = opening < 0.005 ? 'Cổng đang đóng' : opening > 0.995 ? 'Cổng mở hoàn toàn' : 'Đang mở / đóng';
    $('bolt').disabled = boltLocked;
    $('bolt').textContent = boltLocked ? 'Chốt ngang đã rút' : manual ? 'Gài chốt ngang' : 'Rút chốt ngang';
    $('face-label').textContent = face > 0.15 ? 'MẶT NGOÀI · NHÌN TỪ ĐƯỜNG VÀO' : face < -0.15 ? 'MẶT TRONG · NHÌN TỪ SÂN RA' : 'GÓC NHÌN NGANG';
  }

  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.delta(), 0.05);
    if (auto) {
      cycle += dt;
      destination = (1 - Math.cos(cycle * 0.55)) / 2;
      amount.value = Math.round(destination * 100);
    }
    opening += (destination - opening) * (1 - Math.exp(-dt * 3.2));
    manualK += ((manual ? 1 : 0) - manualK) * (1 - Math.exp(-dt * 10));
    gate.setOpening(opening, manualK);

    if (fly) {
      fly.k = Math.min(1, fly.k + dt / 0.9);
      const e = fly.k < 0.5 ? 2 * fly.k * fly.k : 1 - Math.pow(-2 * fly.k + 2, 2) / 2;
      camera.position.lerpVectors(fly.p0, fly.p1, e);
      controls.target.lerpVectors(fly.t0, fly.t1, e);
      if (fly.k >= 1) fly = null;
    }
    controls.update();
    if (controls.target.y < 0.02) controls.target.y = 0.02;
    followShadow();
    updateUI();
    renderer.render(scene, camera);
  });
  $('loading').hidden = true;}
