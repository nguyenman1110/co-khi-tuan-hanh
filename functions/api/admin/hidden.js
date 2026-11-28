// Lưu danh sách mẫu bị ẩn (chỉ admin).
import { json, requireAdmin, sameOrigin } from '../../_lib/auth.js';

const ID = /^[a-z0-9][a-z0-9-]{0,79}$/;

export async function onRequestPut(ctx) {
  const denied = await requireAdmin(ctx);
  if (denied) return denied;
  if (!sameOrigin(ctx.request)) return json({ error: 'Yêu cầu không hợp lệ.' }, 403);
  let body;
  try {
    body = await ctx.request.json();
  } catch {
    return json({ error: 'Dữ liệu không hợp lệ.' }, 400);
  }
  const list = Array.isArray(body.hidden) ? body.hidden : null;
  if (!list || list.length > 300 || !list.every((x) => typeof x === 'string' && ID.test(x))) return json({ error: 'Danh sách mẫu không hợp lệ.' }, 400);
  const hidden = [...new Set(list)].sort();
  await ctx.env.HIDDEN_MODELS.put('hidden', JSON.stringify(hidden));
  return json({ ok: true, hidden });
}
