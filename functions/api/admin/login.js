import { json, makeToken, safeEqual, cookieHeader, SESSION_SECONDS, sameOrigin } from '../../_lib/auth.js';

const MAX_FAILS = 8; // sai quá 8 lần trong 15 phút (theo IP) thì tạm khoá
const WINDOW = 900;

export async function onRequestPost({ request, env }) {
  if (!env.ADMIN_PASSWORD) return json({ error: 'Chưa cấu hình mật khẩu admin.' }, 500);
  if (!sameOrigin(request)) return json({ error: 'Yêu cầu không hợp lệ.' }, 403);

  const ip = request.headers.get('cf-connecting-ip') || 'unknown';
  const key = `fail:${ip}`;
  const fails = Number((await env.HIDDEN_MODELS?.get(key)) || 0);
  if (fails >= MAX_FAILS) return json({ error: 'Sai mật khẩu quá nhiều lần. Thử lại sau 15 phút.' }, 429);

  let body = {};
  try {
    body = await request.json();
  } catch {
    /* body rỗng */
  }
  const ok = typeof body.password === 'string' && (await safeEqual(env, body.password, env.ADMIN_PASSWORD));
  if (!ok) {
    await env.HIDDEN_MODELS?.put(key, String(fails + 1), { expirationTtl: WINDOW });
    await new Promise((r) => setTimeout(r, 600)); // làm chậm dò mật khẩu
    return json({ error: 'Mật khẩu chưa đúng.' }, 401);
  }
  await env.HIDDEN_MODELS?.delete(key);
  return json({ ok: true }, 200, { 'set-cookie': cookieHeader(await makeToken(env), SESSION_SECONDS) });
}
