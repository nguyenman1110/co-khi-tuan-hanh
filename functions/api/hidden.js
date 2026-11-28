// Danh sách mã mẫu 3D đang bị ẩn. Công khai (trang web đọc để lọc), cho phép trang 3D chạy riêng trên Vercel đọc chéo.
import { json } from '../_lib/auth.js';

const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, OPTIONS' };

export async function onRequestGet({ env }) {
  let hidden = [];
  try {
    const v = await env.HIDDEN_MODELS?.get('hidden', 'json');
    if (Array.isArray(v)) hidden = v;
  } catch {
    /* KV lỗi → coi như không ẩn mẫu nào */
  }
  return json({ hidden }, 200, CORS);
}

export const onRequestOptions = () => new Response(null, { status: 204, headers: CORS });
