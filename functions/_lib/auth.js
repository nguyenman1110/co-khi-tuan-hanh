// Xác thực admin không cần cơ sở dữ liệu: phiên là một chuỗi "hạn.chữ-ký" ký bằng HMAC từ mật khẩu admin.
// Đổi mật khẩu = mọi phiên cũ hết hiệu lực. Mật khẩu chỉ nằm ở biến bí mật ADMIN_PASSWORD của Cloudflare.
const enc = new TextEncoder();
const SALT = 'co-khi-tuan-hanh-admin-v1';
export const COOKIE = 'adm';
export const SESSION_SECONDS = 12 * 3600;

const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

async function hmacKey(env) {
  return crypto.subtle.importKey('raw', enc.encode(`${env.ADMIN_PASSWORD}|${SALT}`), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
}
async function sign(env, msg) {
  return b64u(await crypto.subtle.sign('HMAC', await hmacKey(env), enc.encode(msg)));
}

// So sánh không rò rỉ độ dài / thời gian: băm cả hai về cùng độ dài rồi so từng byte.
export async function safeEqual(env, a, b) {
  const key = await hmacKey(env);
  const ha = new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(`eq|${a}`)));
  const hb = new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(`eq|${b}`)));
  let d = 0;
  for (let i = 0; i < ha.length; i++) d |= ha[i] ^ hb[i];
  return d === 0;
}

export async function makeToken(env) {
  const exp = Math.floor(Date.now() / 1000) + SESSION_SECONDS;
  return `${exp}.${await sign(env, `v1.${exp}`)}`;
}

export async function verifyToken(env, token) {
  if (!env.ADMIN_PASSWORD || !token) return false;
  const [exp, sig] = String(token).split('.');
  if (!exp || !sig || Number(exp) < Date.now() / 1000) return false;
  return safeEqual(env, sig, await sign(env, `v1.${exp}`));
}

export function getCookie(request, name) {
  const m = (request.headers.get('cookie') || '').match(new RegExp(`(?:^|;\\s*)${name}=([^;]+)`));
  return m ? m[1] : '';
}

export const cookieHeader = (token, maxAge) => `${COOKIE}=${token}; Path=/api/admin; HttpOnly; Secure; SameSite=Strict; Max-Age=${maxAge}`;

export function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers } });
}

// Gọi đầu mỗi API admin: trả Response lỗi nếu chưa đăng nhập, null nếu hợp lệ.
export async function requireAdmin({ request, env }) {
  if (!env.ADMIN_PASSWORD) return json({ error: 'Chưa cấu hình mật khẩu admin.' }, 500);
  if (!(await verifyToken(env, getCookie(request, COOKIE)))) return json({ error: 'Chưa đăng nhập.' }, 401);
  return null;
}

// Chỉ nhận yêu cầu ghi từ chính trang này (chặn gửi chéo trang).
export function sameOrigin(request) {
  const o = request.headers.get('origin');
  return !o || o === new URL(request.url).origin;
}
