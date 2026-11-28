import { mountChrome, markNoWebGL, ICONS, esc } from './common.js';
import { SITE } from '../site.config.js';
import { MODELS, CATEGORIES, getModel } from '../data/models.js';
import { hasWebGL } from './viewer.js';
import { cardHTML } from './cards.js';

mountChrome('home');

document.getElementById('hero-main').href = SITE.mainSite;

// Danh mục
const DESC = {
  'cong-phoi': 'Lam, tấm CNC hoa sen, mai, tre, ốp gỗ',
  'cong-pano': 'Pano kín, gập đôi, bản lề mặt trong',
  'cong-4-canh': 'Cổ điển, hoa văn uốn, thanh ngang',
  'cong-lua': 'Cổng lùa trượt ray gọn gàng',
  'rao-sat': 'Rào cao chỉnh được, mũi giáo, hoa văn',
  'lan-can': 'Lan can ban công, cầu thang',
};
document.getElementById('cats').innerHTML = CATEGORIES.map((c) => {
  const n = MODELS.filter((m) => m.loai === c.id).length;
  return `<a class="cat" href="mau.html?loai=${c.id}"><div><b>${esc(c.ten)}</b><span>${esc(DESC[c.id] || '')} · ${n} mẫu</span></div><i>${ICONS.arrow}</i></a>`;
}).join('');

// Nổi bật
const featured = MODELS.filter((m) => m.noiBat);
const grid = document.getElementById('featured');
grid.innerHTML = featured.map(cardHTML).join('');

// Hero: biệt thự + cổng hoa sen, có nút mở / đóng cổng
const stage = document.getElementById('hero-stage');
const HERO_ID = 'phoi-sen-4-canh';
const heroModel = getModel(HERO_ID);
document.getElementById('hero-badge').textContent = heroModel.ten;
document.getElementById('hero-detail').href = `pano.html?id=${HERO_ID}`;
const loading = document.getElementById('hero-loading');
const toggleBtn = document.getElementById('hero-toggle');

if (!hasWebGL()) {
  loading.hidden = true;
  markNoWebGL(stage);
  toggleBtn.hidden = true;
} else {
  // Nhường một khung hình để thấy chữ "Đang dựng" trước khi dựng cảnh nặng.
  requestAnimationFrame(() =>
    setTimeout(async () => {
      try {
        const { createHeroVilla } = await import('./hero-villa.js');
        const hero = createHeroVilla(document.getElementById('hero-view'), {
          modelId: HERO_ID,
          onOpenChange: (open) => (toggleBtn.textContent = open ? 'Đóng cổng' : 'Mở cổng'),
        });
        toggleBtn.onclick = () => hero.toggle();
        loading.hidden = true;
      } catch (e) {
        console.error(e);
        loading.hidden = true;
        markNoWebGL(stage);
        toggleBtn.hidden = true;
      }
    }, 40),
  );
}
