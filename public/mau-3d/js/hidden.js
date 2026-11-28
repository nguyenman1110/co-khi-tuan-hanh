// Danh sách mã mẫu đang bị ẩn (admin bật / tắt ở trang quản lý của website chính, lưu trên Cloudflare KV).
// Lỗi mạng, hết giờ hoặc chưa có API (ví dụ bản chạy riêng trên Vercel khi website chính chưa cập nhật) → coi như không ẩn mẫu nào.
import { SITE } from '../site.config.js';

let cache;
export function getHidden() {
  cache ??= (async () => {
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 1800);
      const r = await fetch(`${SITE.apiBase || ''}/api/hidden`, { signal: ctrl.signal, cache: 'no-store' });
      clearTimeout(t);
      if (!r.ok) return new Set();
      const j = await r.json();
      return new Set(Array.isArray(j.hidden) ? j.hidden : []);
    } catch {
      return new Set();
    }
  })();
  return cache;
}
