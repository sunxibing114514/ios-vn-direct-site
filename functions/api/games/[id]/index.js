const { ok, fail, methods, corsHeaders, handleOptions } = require('../../../_lib/response');
const { getGameById, publicGame } = require('../../../_lib/data');

export async function onRequest(context) {
  const { request, env } = context;
  const pre = handleOptions(request);
  if (pre) return pre;
  const m = methods(request, ['GET']);
  if (m) return m;

  const id = new URL(request.url).pathname.split('/').filter(Boolean).pop();
  const game = await getGameById(env, id);
  if (!game || game.status !== 'approved') {
    return fail('游戏不存在', 404, 'NOT_FOUND');
  }
  return ok(publicGame(game), { 'Cache-Control': 'public, max-age=60' });
}