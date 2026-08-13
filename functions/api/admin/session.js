const { ok, methods, corsHeaders, handleOptions } = require('../../_lib/response');
const { getSession } = require('../../_lib/security');

export async function onRequest(context) {
  const { request, env } = context;
  const pre = handleOptions(request);
  if (pre) return pre;
  const m = methods(request, ['GET']);
  if (m) return m;

  const token = new URL(request.url).searchParams.get('token') || '';
  const session = await getSession(env, token);
  if (!session || session.role !== 'admin') {
    return ok({ authenticated: false });
  }
  return ok({ authenticated: true, role: 'admin', username: session.userId, expiresAt: session.expiresAt });
}