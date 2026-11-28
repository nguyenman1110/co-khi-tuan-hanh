// Ẩn các mẫu 3D mà admin đã tắt ở trang /admin/ khỏi trang chủ và trang sản phẩm (các thẻ được dựng sẵn trong HTML).
// Lỗi mạng / hết giờ → giữ nguyên, không ẩn gì (trang vẫn dùng bình thường).
import { MODELS, groupOf } from '/mau-3d/data/models.js';

async function loadHidden() {
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 2500);
    const r = await fetch('/api/hidden', { signal: ctrl.signal, cache: 'no-store' });
    clearTimeout(t);
    if (!r.ok) return [];
    const j = await r.json();
    return Array.isArray(j.hidden) ? j.hidden : [];
  } catch {
    return [];
  }
}

const hidden = new Set(await loadHidden());
if (hidden.size) {
  const shown = MODELS.filter((m) => !hidden.has(m.id));

  // 1) bỏ thẻ mẫu bị ẩn, rồi bù bằng thẻ dự phòng cho đủ số lượng
  for (const grid of document.querySelectorAll('.grid3d[data-want]')) {
    for (const c of grid.querySelectorAll('.card3d')) if (hidden.has(c.dataset.id)) c.remove();
    const want = Number(grid.dataset.want);
    let have = grid.querySelectorAll('.card3d:not(.extra)').length;
    for (const c of grid.querySelectorAll('.card3d.extra')) {
      if (have >= want) break;
      c.classList.remove('extra');
      have++;
    }
    for (const c of grid.querySelectorAll('.card3d.extra')) c.remove();
    // khu không còn mẫu nào → ẩn cả khu
    if (!have) grid.closest('[data-section3d]')?.setAttribute('hidden', '');
  }

  // 2) cập nhật số lượng ở nút lọc và liên kết "Xem tất cả N mẫu"
  for (const chip of document.querySelectorAll('[data-group3d]')) {
    const n = shown.filter((m) => groupOf(m.loai) === chip.dataset.group3d).length;
    chip.textContent = `${chip.dataset.name} (${n})`;
    if (!n) chip.hidden = true;
  }
  for (const el of document.querySelectorAll('[data-tpl]')) el.textContent = el.dataset.tpl.replace('{n}', shown.length);
}
