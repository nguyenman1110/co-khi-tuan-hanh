import { mountChrome, esc } from './common.js';
import { MODELS, CATEGORIES, GROUPS, STYLES, groupOf } from '../data/models.js';
import { cardHTML } from './cards.js';
import { getHidden } from './hidden.js';

const hiddenIds = await getHidden();
const SHOWN = MODELS.filter((m) => !hiddenIds.has(m.id)); // mẫu admin đã ẩn không hiện ở thư viện

mountChrome('gallery');

// Bộ lọc 2 tầng: Loại (Cổng / Hàng rào / Lan can) → Kiểu cổng (chỉ khi chọn Cổng) → Phong cách.
// ?loai= nhận cả mã nhóm (cong, rao-sat, lan-can) lẫn mã kiểu cũ (cong-phoi, cong-pano, …) để link cũ vẫn chạy.
const params = new URLSearchParams(location.search);
const state = { nhom: 'all', kieu: 'all', style: STYLES.some((s) => s.id === params.get('phongcach')) ? params.get('phongcach') : 'all' };
const q = params.get('loai');
if (GROUPS.some((g) => g.id === q)) state.nhom = q;
const sub = CATEGORIES.find((c) => c.id === q);
if (sub && groupOf(sub.id) === 'cong') { state.nhom = 'cong'; state.kieu = sub.id; }

const filtersEl = document.getElementById('filters');
const grid = document.getElementById('grid');
const countEl = document.getElementById('count');
const emptyEl = document.getElementById('empty');

const inGroup = (m, nhom) => nhom === 'all' || groupOf(m.loai) === nhom;
const count = (fn) => SHOWN.filter(fn).length;

function row(group, label, items, total) {
  const all = [{ id: 'all', ten: 'Tất cả', n: total }, ...items];
  return `<div class="filter-row" role="group" aria-label="${esc(label)}"><span class="label">${esc(label)}</span>${all
    .map((it) => `<button type="button" class="chip" data-group="${group}" data-id="${it.id}" aria-pressed="${state[group] === it.id}">${esc(it.ten)}<span class="n">${it.n}</span></button>`)
    .join('')}</div>`;
}

function renderFilters() {
  const nhomItems = GROUPS.map((g) => ({ id: g.id, ten: g.ten, n: count((m) => groupOf(m.loai) === g.id) })).filter((g) => g.n > 0);
  let html = row('nhom', 'Loại', nhomItems, SHOWN.length);
  if (state.nhom === 'cong') {
    const kieu = GROUPS.find((g) => g.id === 'cong').loai.map((id) => ({ id, ten: CATEGORIES.find((c) => c.id === id).ten, n: count((m) => m.loai === id) })).filter((k) => k.n > 0);
    html += row('kieu', 'Kiểu cổng', kieu, count((m) => groupOf(m.loai) === 'cong'));
  }
  const base = (m) => inGroup(m, state.nhom) && (state.kieu === 'all' || m.loai === state.kieu);
  html += row('style', 'Phong cách', STYLES.map((s) => ({ id: s.id, ten: s.ten, n: count((m) => base(m) && m.phongCach === s.id) })).filter((s) => s.n > 0), count(base));
  filtersEl.innerHTML = html;
}

filtersEl.addEventListener('click', (e) => {
  const btn = e.target.closest('.chip');
  if (!btn) return;
  state[btn.dataset.group] = btn.dataset.id;
  if (btn.dataset.group === 'nhom') state.kieu = 'all'; // đổi loại → bỏ lọc kiểu cổng
  render();
});

function render() {
  renderFilters();
  const list = SHOWN.filter(
    (m) => inGroup(m, state.nhom) && (state.kieu === 'all' || m.loai === state.kieu) && (state.style === 'all' || m.phongCach === state.style),
  );
  grid.innerHTML = list.map(cardHTML).join('');
  countEl.textContent = `${list.length} mẫu`;
  emptyEl.hidden = list.length > 0;
  // giữ địa chỉ trang khớp với bộ lọc để chia sẻ link
  const u = new URL(location.href);
  const v = state.kieu !== 'all' ? state.kieu : state.nhom !== 'all' ? state.nhom : '';
  v ? u.searchParams.set('loai', v) : u.searchParams.delete('loai');
  state.style !== 'all' ? u.searchParams.set('phongcach', state.style) : u.searchParams.delete('phongcach');
  history.replaceState(null, '', u);
}

render();
