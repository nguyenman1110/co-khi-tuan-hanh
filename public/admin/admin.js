// Trang quản lý: ẩn / hiện mẫu 3D. Danh sách ẩn lưu ở Cloudflare KV qua /api/admin/hidden.
import { MODELS, GROUPS, CATEGORIES, groupOf, labelOf } from '/mau-3d/data/models.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const state = { hidden: new Set(), group: 'all', q: '' };
let toastTimer;

function toast(msg, bad = false) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.toggle('bad', bad);
  t.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('on'), 2600);
}

async function api(path, opts = {}) {
  const r = await fetch(path, { credentials: 'same-origin', ...opts, headers: { 'content-type': 'application/json', ...(opts.headers || {}) } });
  let data = {};
  try {
    data = await r.json();
  } catch {
    /* không có nội dung */
  }
  return { ok: r.ok, status: r.status, data };
}

// ---------- Đăng nhập ----------
function showLogin() {
  $('app').hidden = true;
  $('logout').hidden = true;
  $('login').hidden = false;
  $('pw').focus();
}
async function showApp() {
  $('login').hidden = true;
  $('app').hidden = false;
  $('logout').hidden = false;
  const r = await api('/api/hidden');
  state.hidden = new Set(r.data.hidden || []);
  render();
}
$('login-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  $('login-err').textContent = '';
  $('login-btn').disabled = true;
  const r = await api('/api/admin/login', { method: 'POST', body: JSON.stringify({ password: $('pw').value }) });
  $('login-btn').disabled = false;
  if (r.ok) {
    $('pw').value = '';
    showApp();
  } else $('login-err').textContent = r.data.error || 'Không đăng nhập được.';
});
$('logout').addEventListener('click', async () => {
  await api('/api/admin/logout', { method: 'POST' });
  showLogin();
});

// ---------- Lưu ----------
async function save(ids, makeHidden, cards) {
  const before = new Set(state.hidden);
  for (const id of ids) (makeHidden ? state.hidden.add(id) : state.hidden.delete(id));
  cards.forEach((c) => c.classList.add('saving'));
  const r = await api('/api/admin/hidden', { method: 'PUT', body: JSON.stringify({ hidden: [...state.hidden] }) });
  if (r.status === 401) {
    state.hidden = before;
    toast('Phiên đăng nhập đã hết hạn.', true);
    return showLogin();
  }
  if (!r.ok) {
    state.hidden = before;
    toast(r.data.error || 'Không lưu được, thử lại nhé.', true);
  } else {
    state.hidden = new Set(r.data.hidden);
    toast(ids.length === 1 ? (makeHidden ? 'Đã ẩn mẫu.' : 'Đã hiện mẫu.') : `Đã ${makeHidden ? 'ẩn' : 'hiện'} ${ids.length} mẫu.`);
  }
  render();
}

// ---------- Hiển thị ----------
const visibleList = () => MODELS.filter((m) => (state.group === 'all' || groupOf(m.loai) === state.group) && (!state.q || m.ten.toLowerCase().includes(state.q)));

function render() {
  const total = MODELS.length;
  const nh = MODELS.filter((m) => state.hidden.has(m.id)).length;
  $('n-shown').textContent = total - nh;
  $('n-hidden').textContent = nh;

  const chip = (id, label, ms) => {
    const h = ms.filter((m) => state.hidden.has(m.id)).length;
    return `<button type="button" class="chip" data-g="${id}" aria-pressed="${state.group === id}">${esc(label)}<i>${ms.length}</i>${h ? `<i class="h">· ẩn ${h}</i>` : ''}</button>`;
  };
  $('chips').innerHTML = chip('all', 'Tất cả', MODELS) + GROUPS.map((g) => chip(g.id, g.ten, MODELS.filter((m) => groupOf(m.loai) === g.id))).join('');

  const list = visibleList();
  $('count').textContent = `${list.length} mẫu`;
  $('grid').innerHTML = list.length
    ? list.map((m) => {
      const off = state.hidden.has(m.id);
      return `<article class="card${off ? ' off' : ''}" data-id="${esc(m.id)}">
        <div class="th"><img src="/mau-3d/thumbs/${esc(m.id)}.webp" width="480" height="315" alt="" loading="lazy"></div>
        <div class="body"><h3>${esc(m.ten)}</h3><div class="meta">${esc(labelOf(CATEGORIES, m.loai))}</div>
          <label class="sw"><span>${off ? 'Đang ẩn' : 'Đang hiện'}</span><input type="checkbox" ${off ? '' : 'checked'} aria-label="Hiển thị: ${esc(m.ten)}"><span class="track"></span></label></div></article>`;
    }).join('')
    : '<p class="empty">Không có mẫu nào khớp.</p>';
}

$('chips').addEventListener('click', (e) => {
  const b = e.target.closest('[data-g]');
  if (b) { state.group = b.dataset.g; render(); }
});
$('q').addEventListener('input', (e) => { state.q = e.target.value.trim().toLowerCase(); render(); });
$('grid').addEventListener('change', (e) => {
  const card = e.target.closest('.card');
  if (card) save([card.dataset.id], !e.target.checked, [card]);
});
const bulk = (makeHidden) => {
  const ids = visibleList().map((m) => m.id).filter((id) => state.hidden.has(id) !== makeHidden);
  if (!ids.length) return toast('Không có gì để đổi.');
  if (makeHidden && !confirm(`Ẩn ${ids.length} mẫu đang hiển thị trong danh sách này?`)) return;
  save(ids, makeHidden, [...$('grid').querySelectorAll('.card')]);
};
$('hide-all').addEventListener('click', () => bulk(true));
$('show-all').addEventListener('click', () => bulk(false));

// ---------- Khởi động ----------
(async () => {
  const r = await api('/api/admin/session');
  if (r.ok) showApp();
  else if (r.status === 500) {
    showLogin();
    $('login-err').textContent = r.data.error || 'Máy chủ chưa sẵn sàng.';
  } else showLogin();
})();
