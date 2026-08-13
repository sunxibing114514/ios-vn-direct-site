const { ok, fail, methods, corsHeaders, handleOptions } = require('../../../_lib/response');
const { requireAdmin } = require('../../../_lib/security');
const {
  listGames,
  publicGame,
  getStamp,
  validateGameInput,
  saveGame,
  touchStamp,
  newId
} = require('../../../_lib/data');

export async function onRequest(context) {
  const { request, env } = context;
  const pre = handleOptions(request);
  if (pre) return pre;
  if (!['GET', 'POST'].includes(request.method)) {
    return fail('Method not allowed', 405, 'METHOD_NOT_ALLOWED');
  }

  const auth = await requireAdmin(env, request);
  if (auth.error) return fail(auth.error.message, auth.error.status, auth.error.code);

  if (request.method === 'POST') {
    let body;
    try {
      body = await request.json();
    } catch (e) {
      return fail('请求体格式错误', 400, 'INVALID_JSON');
    }
    const { errors, data } = validateGameInput(body, { requireAll: true });
    if (errors) return fail(errors[0], 400, 'VALIDATION_ERROR', { errors });

    const game = {
      id: newId(),
      ...data,
      status: 'approved',
      source: 'admin',
      createdAt: Date.now(),
      updatedAt: Date.now()
    };
    await saveGame(env, game);
    await touchStamp(env);
    return ok(publicGame(game));
  }

  const games = await listGames(env);
  games.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  return ok({ games: games.map(publicGame), stamp: await getStamp(env) });
}