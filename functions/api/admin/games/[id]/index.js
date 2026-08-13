const { ok, fail, methods, corsHeaders, handleOptions } = require('../../../../_lib/response');
const { requireAdmin } = require('../../../../_lib/security');
const {
  getGameById,
  saveGame,
  deleteGame,
  validateGameInput,
  publicGame,
  touchStamp,
  newId
} = require('../../../../_lib/data');

export async function onRequest(context) {
  const { request, env } = context;
  const pre = handleOptions(request);
  if (pre) return pre;
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(request.method)) {
    return fail('Method not allowed', 405, 'METHOD_NOT_ALLOWED');
  }

  const auth = await requireAdmin(env, request);
  if (auth.error) return fail(auth.error.message, auth.error.status, auth.error.code);

  const parts = new URL(request.url).pathname.split('/').filter(Boolean);
  const id = parts[parts.length - 1];

  if (request.method === 'DELETE') {
    const game = await getGameById(env, id);
    if (!game) return fail('游戏不存在', 404, 'NOT_FOUND');
    await deleteGame(env, id);
    await touchStamp(env);
    return ok({ deleted: true, id });
  }

  let body;
  try {
    body = await request.json();
  } catch (e) {
    return fail('请求体格式错误', 400, 'INVALID_JSON');
  }

  const { errors, data } = validateGameInput(body, { requireAll: true });
  if (errors) return fail(errors[0], 400, 'VALIDATION_ERROR', { errors });

  let game = await getGameById(env, id);
  if (!game) {
    game = {
      id: newId(),
      createdAt: Date.now(),
      status: 'approved',
      source: 'admin'
    };
  }
  const updated = {
    ...game,
    ...data,
    updatedAt: Date.now(),
    status: 'approved',
    source: game.source || 'admin'
  };
  await saveGame(env, updated);
  await touchStamp(env);
  return ok(publicGame(updated));
}