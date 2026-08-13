const { ok, methods, corsHeaders, handleOptions } = require('../../_lib/response');
const { kvPut } = require('../../_lib/kv');

export async function onRequest(context) {
  const { request, env } = context;
  const pre = handleOptions(request);
  if (pre) return pre;
  const m = methods(request, ['POST']);
  if (m) return m;

  let body;
  try {
    body = await request.json();
  } catch (e) {
    body = {};
  }
  const type = body.type === 'download' ? 'download' : 'page';
  const page = String(body.page || 'unknown').slice(0, 64);
  const gameId = String(body.gameId || '').slice(0, 64);
  const key = `${type}:${page}${gameId ? ':' + gameId : ''}`;
  const now = Date.now();

  const dayKey = `d:${key}:${new Date(now).toISOString().slice(0, 10)}`;
  const totalKey = `t:${key}`;
  const recentKey = `r:${key}`;

  const dayRaw = await safeGet(env, dayKey);
  const day = dayRaw ? parseInt(dayRaw, 10) || 0 : 0;
  await safePut(env, dayKey, String(day + 1), 60 * 60 * 48);

  const totalRaw = await safeGet(env, totalKey);
  const total = totalRaw ? parseInt(totalRaw, 10) || 0 : 0;
  await safePut(env, totalKey, String(total + 1), 60 * 60 * 24 * 90);

  const recentRaw = await safeGet(env, recentKey) || '[]';
  let recent = [];
  try { recent = JSON.parse(recentRaw); } catch (e) { recent = []; }
  recent.push({ t: now, ip: String(body.ip || '').slice(0, 45) });
  if (recent.length > 200) recent = recent.slice(-200);
  await safePut(env, recentKey, JSON.stringify(recent), 60 * 60 * 24 * 7);

  return ok({ day: day + 1, total: total + 1 }, { 'Cache-Control': 'no-store' });
}

async function safeGet(env, key) {
  const ns = env.STATS;
  if (!ns) return null;
  try { return await ns.get(key); } catch (e) { return null; }
}

async function safePut(env, key, value, ttl) {
  const ns = env.STATS;
  if (!ns) return;
  try { await ns.put(key, value, { expirationTtl: ttl }); } catch (e) { /* ignore */ }
}