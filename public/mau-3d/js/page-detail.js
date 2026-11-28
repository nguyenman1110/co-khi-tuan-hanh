import { mountChrome, markNoWebGL, esc, bindRange, quoteUrl } from './common.js';
import { SITE } from '../site.config.js';
import { MODELS, CATEGORIES, STYLES, COLORS, getModel, getColor, labelOf } from '../data/models.js';
import { hasWebGL, createViewer } from './viewer.js';
import { SCENES_FOR } from './gate-builder.js';
import { cardHTML } from './cards.js';
import { getHidden } from './hidden.js';

mountChrome('gallery');

const hiddenIds = await getHidden();
const found0 = getModel(new URLSearchParams(location.search).get('id'));
const found = found0 && !hiddenIds.has(found0.id) ? found0 : null; // mẫu đã ẩn → về thư viện
if (found && found.trang === 'pano') location.replace(`pano.html?id=${encodeURIComponent(found.id)}`);
else if (found) init(found);
else location.replace('./'); // mã mẫu không tồn tại → về thư viện

function init(model) {
document.title = `${model.ten} — ${SITE.name}`;
document.getElementById('crumb-name').textContent = model.ten;
document.getElementById('name').textContent = model.ten;
document.getElementById('desc').textContent = model.moTa;
document.getElementById('quote-cta').href = quoteUrl(model.ten);
document.getElementById('tags').innerHTML = `
  <span class="tag accent">${esc(labelOf(CATEGORIES, model.loai))}</span>
  <span class="tag">${esc(labelOf(STYLES, model.phongCach))}</span>`;
document.getElementById('specs').innerHTML = `
  <dt>Kích thước</dt><dd>${esc(model.kichThuoc)}</dd>
  <dt>Vật liệu</dt><dd>${esc(model.vatLieu)}</dd>
  <dt>Phong cách</dt><dd>${esc(labelOf(STYLES, model.phongCach))}</dd>
  <dt>Nhóm</dt><dd>${esc(labelOf(CATEGORIES, model.loai))}</dd>`;

// Khung 3D
const stage = document.getElementById('stage');
const swatchesEl = document.getElementById('swatches');
const rotateBtn = document.getElementById('rotate');
let viewer = null;
let colorId = getColor(model.mauMacDinh).id;
// Không gian đặt sản phẩm (cổng trong khuôn viên nhà, xích đu / võng trong sân vườn hoặc phòng khách)
const SCENE_LABEL = { villa: 'Trong khuôn viên nhà', garden: 'Sân vườn', room: 'Phòng khách', none: 'Chỉ sản phẩm' };
const sceneOptions = SCENES_FOR[model.params.kind] ? [...SCENES_FOR[model.params.kind], 'none'] : [];
let scene = model.params.defaultScene || sceneOptions[0] || null;
function setupScene() {
  if (!sceneOptions.length) return;
  const pick = document.getElementById('scene-pick');
  const paint = () => {
    pick.innerHTML = sceneOptions.map((s) => `<button type="button" class="chip" data-s="${s}" aria-pressed="${s === scene}">${SCENE_LABEL[s]}</button>`).join('');
  };
  paint();
  document.getElementById('scene-ctl').hidden = false;
  pick.addEventListener('click', (e) => {
    const b = e.target.closest('[data-s]');
    if (!b || b.dataset.s === scene) return;
    scene = b.dataset.s;
    paint();
    viewer.show(model.params, getColor(colorId).hex, { scene: scene === 'none' ? null : scene });
  });
}

function paintSwatches() {
  swatchesEl.innerHTML = COLORS.map(
    (c) => `<button type="button" class="swatch" data-id="${c.id}" aria-pressed="${c.id === colorId}" title="${esc(c.ten)}"><i style="background:${c.hex}"></i>${esc(c.ten)}</button>`,
  ).join('');
}
paintSwatches();

swatchesEl.addEventListener('click', (e) => {
  const btn = e.target.closest('.swatch');
  if (!btn) return;
  colorId = btn.dataset.id;
  for (const b of swatchesEl.querySelectorAll('.swatch')) b.setAttribute('aria-pressed', String(b.dataset.id === colorId));
  if (viewer) viewer.setColor(getColor(colorId).hex);
});

if (!hasWebGL()) {
  markNoWebGL(stage);
  rotateBtn.hidden = true;
} else {
  try {
    viewer = createViewer(document.getElementById('view'));
    viewer.show(model.params, getColor(colorId).hex, { scene });
    setupHeight();
    setupScene();
  } catch (e) {
    console.error(e);
    markNoWebGL(stage);
    rotateBtn.hidden = true;
  }
}

// Chỉnh chiều cao rào / lan can (và tường chân rào) — dựng lại mô hình, giữ nguyên góc nhìn
function setupHeight() {
  const kind = model.params.kind;
  if (kind !== 'fence' && kind !== 'rail') return;
  const params = { ...model.params };
  const isFence = kind === 'fence';
  const rngH = document.getElementById('rng-h');
  if (isFence) {
    rngH.min = '0.8'; rngH.max = '2.4';
    document.getElementById('rng-h-label').textContent = 'Chiều cao rào (trên tường chân rào)';
  } else {
    rngH.min = '0.9'; rngH.max = '1.5';
    document.getElementById('rng-h-label').textContent = 'Chiều cao lan can';
    document.getElementById('rng-base-wrap').hidden = true;
  }
  rngH.value = String(params.h);
  document.getElementById('rng-base').value = String(params.baseH ?? 0.35);
  document.getElementById('height-ctl').hidden = false;
  const apply = () => viewer.show(params, getColor(colorId).hex, { keepCamera: true, scene });
  bindRange('rng-h', (v) => {
    params.h = v;
    apply();
  });
  bindRange('rng-base', (v) => {
    params.baseH = v;
    apply();
  });
}

// Chuyển động của mô hình (mở cổng lùa, đưa xích đu / võng)
const motionBtn = document.getElementById('motion');
let motionOn = false;
let lastT = performance.now();
let lastLabel = '';
function motionLoop(now) {
  const dt = Math.min(0.05, (now - lastT) / 1000);
  lastT = now;
  const m = viewer?.getGroup()?.userData.motion;
  if (m) {
    const label = motionOn ? m.labelOn : m.labelOff;
    if (label !== lastLabel) { motionBtn.textContent = label; lastLabel = label; }
    motionBtn.hidden = false;
    m.update(motionOn, dt);
  } else motionBtn.hidden = true;
  requestAnimationFrame(motionLoop);
}
if (viewer) {
  motionBtn.addEventListener('click', () => { motionOn = !motionOn; });
  requestAnimationFrame(motionLoop);
}

rotateBtn.addEventListener('click', () => {
  if (!viewer) return;
  const on = !viewer.isAutoRotate();
  viewer.setAutoRotate(on);
  rotateBtn.setAttribute('aria-pressed', String(on));
  rotateBtn.textContent = `Tự xoay: ${on ? 'bật' : 'tắt'}`;
});

// Mẫu tương tự (cùng nhóm, tối đa 3)
const similar = MODELS.filter((m) => m.loai === model.loai && m.id !== model.id && !hiddenIds.has(m.id)).slice(0, 3);
if (similar.length) {
  const grid = document.getElementById('similar');
  grid.innerHTML = similar.map(cardHTML).join('');
  document.getElementById('similar-section').hidden = false;
}
}
