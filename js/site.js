// JS nhỏ cho trang chính: menu điện thoại, hiện dần khi cuộn, lightbox dự án, form báo giá (gửi qua Zalo / SMS).
(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  // Menu điện thoại
  const nav = $('#mh-nav');
  const menu = $('.mh-menu');
  if (nav && menu) {
    menu.addEventListener('click', () => {
      const open = nav.classList.toggle('open');
      menu.setAttribute('aria-expanded', String(open));
    });
    $$('.mh-links a').forEach((a) => a.addEventListener('click', () => nav.classList.remove('open')));
  }

  // Hiện dần khi cuộn
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('show'); io.unobserve(e.target); } }), { threshold: 0.08 });
    $$('.fade').forEach((e) => io.observe(e));
  } else {
    $$('.fade').forEach((e) => e.classList.add('show'));
  }

  // Lightbox: mở ảnh khổ lớn (1600px, không phải ảnh gốc nặng vài MB)
  const box = $('#lightbox');
  if (box) {
    const bi = $('img', box);
    const close = () => { box.classList.remove('open'); bi.removeAttribute('src'); };
    $$('[data-full]').forEach((el) => el.addEventListener('click', () => {
      bi.src = el.dataset.full;
      bi.alt = el.dataset.alt || '';
      box.classList.add('open');
    }));
    $('button', box).addEventListener('click', close);
    box.addEventListener('click', (e) => { if (e.target === box) close(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
  }

  // Thông báo nhỏ
  const toast = $('#toast');
  let tt;
  function say(msg) {
    if (!toast) return;
    toast.textContent = msg;
    toast.classList.add('on');
    clearTimeout(tt);
    tt = setTimeout(() => toast.classList.remove('on'), 4200);
  }

  // Form báo giá: ghép nội dung → sao chép + mở Zalo, hoặc SMS
  const form = $('#quote-form');
  if (form) {
    const cfg = form.dataset;
    const params = new URLSearchParams(location.search);
    if (params.get('mau')) {
      form.elements.mau.value = params.get('mau');
      form.elements.sp.value = 'Cổng sắt';
    }
    const build = () => {
      const f = form.elements;
      const lines = ['BÁO GIÁ — Cơ khí Tuân Hạnh'];
      if (f.ten.value.trim()) lines.push('Tên: ' + f.ten.value.trim());
      if (f.sdt.value.trim()) lines.push('SĐT: ' + f.sdt.value.trim());
      if (f.sp.value) lines.push('Sản phẩm: ' + f.sp.value);
      if (f.mau.value.trim()) lines.push('Mẫu quan tâm: ' + f.mau.value.trim());
      const size = [f.rong.value && 'rộng ' + f.rong.value + ' m', f.cao.value && 'cao ' + f.cao.value + ' m'].filter(Boolean).join(' × ');
      if (size) lines.push('Kích thước: ' + size);
      if (f.ghichu.value.trim()) lines.push('Ghi chú: ' + f.ghichu.value.trim());
      return lines.join('\n');
    };
    const valid = () => {
      if (!form.elements.sdt.value.trim() && !form.elements.ten.value.trim()) {
        form.elements.sdt.focus();
        say('Anh/chị cho em xin tên hoặc số điện thoại để bên em liên hệ lại nhé.');
        return false;
      }
      return true;
    };
    $('[data-send="zalo"]', form).addEventListener('click', async () => {
      if (!valid()) return;
      const text = build();
      try { await navigator.clipboard.writeText(text); say('Đã sao chép nội dung. Dán vào khung chat Zalo rồi gửi giúp em nhé (có thể gửi kèm ảnh hiện trạng).'); }
      catch { say('Mở Zalo — anh/chị nhắn kích thước và gửi kèm ảnh hiện trạng nhé.'); }
      window.open(cfg.zalo, '_blank', 'noopener');
    });
    $('[data-send="sms"]', form).addEventListener('click', () => {
      if (!valid()) return;
      location.href = 'sms:' + cfg.phone + '?&body=' + encodeURIComponent(build());
    });
  }
})();
