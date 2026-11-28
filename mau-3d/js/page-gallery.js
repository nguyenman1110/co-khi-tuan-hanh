import { mountChrome, esc } from './common.js';
import { MODELS, CATEGORIES, STYLES } from '../data/models.js';
import { cardHTML } from './cards.js';

mountChrome('gallery');

const params = new URLSearchParams(location.search);
const state = {
  loai: CATEGORIES.some((c) => c.id === params.get('loai')) ? params.get('loai') : 'all',
  style: STYLES.some((s) => s.id === params.get('phongcach')) ? params.get('phongcach') : 'all',
};

const filtersEl = document.getElementById('filters');
const grid = document.getElementById('grid');
const countEl = document.getElementById('count');
const emptyEl = document.getElementById('empty');

function chipRow(group, label, items) {
  const all = [{ id: 'all', ten: 'Tất cả' }, ...items];
  return `<div class="filter-row" role="group" aria-label="${esc(label)}"><span class="label">${esc(label)}</span>${all
    .map((it) => `<button type="button" class="chip" data-group="${group}" data-id="${it.id}" aria-pressed="${state[group] === it.id}">${esc(it.ten)}</button>`)
    .join('')}</div>`;
}

filtersEl.innerHTML = chipRow('loai', 'Loại', CATEGORIES) + chipRow('style', 'Phong cách', STYLES);
filtersEl.addEventListener('click', (e) => {
  const btn = e.target.closest('.chip');
  if (!btn) return;
  state[btn.dataset.group] = btn.dataset.id;
  for (const b of filtersEl.querySelectorAll('.chip')) {
    b.setAttribute('aria-pressed', String(state[b.dataset.group] === b.dataset.id));
  }
  render();
});

function render() {
  const list = MODELS.filter(
    (m) => (state.loai === 'all' || m.loai === state.loai) && (state.style === 'all' || m.phongCach === state.style),
  );
  grid.innerHTML = list.map(cardHTML).join('');
  countEl.textContent = `${list.length} mẫu`;
  emptyEl.hidden = list.length > 0;
}

render();
