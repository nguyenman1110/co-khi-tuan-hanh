// Thẻ mẫu dùng chung cho trang chủ, thư viện và mẫu tương tự.
// Ảnh xem trước là file tĩnh thumbs/<id>.webp (tạo bằng tools/thumbs.html + scripts/make-thumbs.mjs khi đổi mẫu).
import { CATEGORIES, STYLES, labelOf } from '../data/models.js';
import { esc } from './common.js';

export function cardHTML(m) {
  const page = m.trang === 'pano' ? 'pano.html' : 'chi-tiet.html';
  return `<a class="card" href="${page}?id=${encodeURIComponent(m.id)}" data-card="${esc(m.id)}">
    <div class="thumb done"><img class="ready" src="thumbs/${esc(m.id)}.webp" alt="Mẫu 3D ${esc(m.ten)}" width="480" height="315" loading="lazy" decoding="async"></div>
    <div class="body">
      <h3>${esc(m.ten)}</h3>
      <div class="tags">
        <span class="tag accent">${esc(labelOf(CATEGORIES, m.loai))}</span>
        <span class="tag">${esc(labelOf(STYLES, m.phongCach))}</span>
      </div>
      <div class="size">${esc(m.kichThuoc)}</div>
    </div></a>`;
}
