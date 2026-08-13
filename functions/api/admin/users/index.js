const { ok, fail, methods, corsHeaders, handleOptions } = require('../../../_lib/response');
const { requireAdmin, listUsers, sanitizeUser, getUserById, saveUser } = require('../../../_lib/security');

export async function onRequest(context) {
  const { request, env } = context;
  const pre = handleOptions(request);
  if (pre) return pre;
  const m = methods(request, ['GET']);
  if (m) return m;

  const auth = await requireAdmin(env, request);
  if (auth.error) return fail(auth.error.message, auth.error.status, auth.error.code);

  const users = await listUsers(env);
  users.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  return ok({ users: users.map(sanitizeUser) });
}