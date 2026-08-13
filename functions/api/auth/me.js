const { ok, methods, corsHeaders, handleOptions } = require('../../_lib/response');
const { getSession, getUserById, sanitizeUser } = require('../../_lib/security');

export async function onRequest(context) {
  const { request, env } = context;
  const pre = handleOptions(request);
  if (pre) return pre;
  const m = methods(request, ['GET']);
  if (m) return m;

  const token = new URL(request.url).searchParams.get('token') || '';
  const session = await getSession(env, token);
  if (!session || session.role !== 'user') {
    return ok({ authenticated: false });
  }
  const user = await getUserById(env, session.userId);
  if (!user || user.status !== 'active') {
    return ok({ authenticated: false });
  }
  return ok({ authenticated: true, user: sanitizeUser(user) });
}