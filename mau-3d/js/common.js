// Header, footer và nút liên hệ nổi dùng chung cho mọi trang.
import { SITE } from '../site.config.js';
import { CATEGORIES } from '../data/models.js';

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

// "1,80 m"
export const fmtM = (v) => `${Number(v).toFixed(2).replace('.', ',')} m`;

// Ô kéo chỉnh số: tự cập nhật nhãn giá trị. onInput(giá trị số).
export function bindRange(id, onInput) {
  const el = document.getElementById(id);
  const out = document.getElementById(`${id}-v`);
  const sync = () => {
    if (out) out.textContent = fmtM(el.value);
  };
  el.addEventListener('input', () => {
    sync();
    onInput(Number(el.value));
  });
  sync();
  return {
    set(v) {
      el.value = v;
      sync();
    },
    get: () => Number(el.value),
  };
}

const I = {
  arrow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9"/></svg>',
  phone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/></svg>',
  chat: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2C6.5 2 2 6 2 11c0 2.7 1.3 5 3.4 6.7L4.7 22l4.4-2.4c.9.2 1.9.4 2.9.4 5.5 0 10-4 10-9S17.5 2 12 2z"/></svg>',
  pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12z"/><circle cx="12" cy="10" r="2.6"/></svg>',
  fb: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M14 8.5V6.9c0-.8.2-1.2 1.4-1.2H17V3h-2.5C11.8 3 10.7 4.5 10.7 6.7v1.8H8.5V11h2.2v10H14V11h2.5l.4-2.5z"/></svg>',
};
export const ICONS = I;

import { mountMainChrome } from './main-chrome.js';
export function mountChrome(active) {
  if (SITE.embedded) { mountMainChrome(); return; }
  const q = new URLSearchParams(location.search).get('loai') || '';
  const links = [
    ['home', 'index.html', SITE.homeLabel || 'Trang chủ'],
    ['gallery', 'mau.html', 'Tất cả mẫu'],
    ['fence', 'mau.html?loai=rao-sat', 'Hàng rào'],
    ['rail', 'mau.html?loai=lan-can', 'Lan can'],
  ];
  let act = active;
  if (active === 'gallery' && q === 'rao-sat') act = 'fence';
  else if (active === 'gallery' && q === 'lan-can') act = 'rail';

  const header = document.getElementById('site-header');
  if (header) {
    header.className = 'site-header';
    header.innerHTML = `<div class="wrap hd">
      <a class="brand" href="${esc(SITE.brandHref || 'index.html')}" aria-label="${esc(SITE.name)}">
        <img src="${esc(SITE.logo)}" alt="${esc(SITE.name)}" height="56" onerror="this.replaceWith(Object.assign(document.createElement('b'),{textContent:'${esc(SITE.name)}'}))">
      </a>
      <nav class="nav" aria-label="Điều hướng chính">
        ${links.map(([id, href, label]) => `<a href="${href}"${id === act ? ' aria-current="page"' : ''}>${label}</a>`).join('')}
      </nav>
      <a class="main-pill" href="${esc(SITE.mainSite)}"><span>Trang chính</span><i>${I.arrow}</i></a>
    </div>`;
    // Chiều cao header (2 dòng trên điện thoại) → CSS dùng để canh khung 3D cố định
    const setHdr = () => document.documentElement.style.setProperty('--hdr', `${header.offsetHeight}px`);
    new ResizeObserver(setHdr).observe(header);
    setHdr();
  }

  const footer = document.getElementById('site-footer');
  if (footer) {
    footer.className = 'site-footer';
    footer.innerHTML = `<div class="wrap foot-simple">
      <p>© ${new Date().getFullYear()} ${esc(SITE.name)}. Hình ảnh 3D mang tính minh hoạ, kích thước và chi tiết thực tế theo công trình.</p>
      <a href="${esc(SITE.mainSite)}">Về trang chính ${I.arrow}</a>
    </div>`;
  }
}

// Gắn thông báo khi trình duyệt không hỗ trợ WebGL.
export function markNoWebGL(stageEl) {
  stageEl.classList.add('no-webgl');
}

// Link tới form báo giá ở trang chính, kèm tên mẫu để điền sẵn.
export function quoteUrl(modelName) {
  return `${SITE.mainSite}?mau=${encodeURIComponent(modelName)}#bao-gia`;
}
