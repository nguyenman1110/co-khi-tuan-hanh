import { json, requireAdmin } from '../../_lib/auth.js';

export async function onRequestGet(ctx) {
  return (await requireAdmin(ctx)) || json({ ok: true });
}
