const { ok, fail, methods, corsHeaders, handleOptions } = require('../../../../_lib/response');
const { requireAdmin, getUserById, saveUser, sanitizeUser } = require('../../../../_lib/security');

export async function onRequest(context) {
  const { request, env } = context;
  const pre = handleOptions(request);
  if (pre) return pre;
  if (!['PATCH', 'DELETE'].includes(request.method)) {
    return fail('Method not allowed', 405, 'METHOD_NOT_ALLOWED');
  }

  const auth = await requireAdmin(env, request);
  if (auth.error) return fail(auth.error.message, auth.error.status, auth.error.code);

  const parts = new URL(request.url).pathname.split('/').filter(Boolean);
  const id = parts[parts.length - 1];
  const user = await getUserById(env, id);
  if (!user) return fail('用户不存在', 404, 'NOT_FOUND');

  if (request.method === 'PATCH') {
    let body;
    try {
      body = await request.json();
    } catch (e) {
      return fail('请求体格式错误', 400, 'INVALID_JSON');
    }
    if (body.status === 'active' || body.status === 'disabled') {
      user.status = body.status;
    }
    if (typeof body.role === 'string' && ['user', 'admin'].includes(body.role)) {
      user.role = body.role;
    }
    await saveUser(env, user);
    return ok(sanitizeUser(user));
  }

  if (request.method === 'DELETE') {
    user.status = 'disabled';
    await saveUser(env, user);
    return ok(sanitizeUser(user));
  }
}