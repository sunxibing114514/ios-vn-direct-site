const { ok, fail, methods, corsHeaders, handleOptions } = require('../../_lib/response');
const {
  hashPassword,
  createUserToken,
  getUserByLogin,
  getUserByEmail,
  saveUser,
  sanitizeUser,
  rateLimit
} = require('../../_lib/security');

export async function onRequest(context) {
  const { request, env } = context;
  const pre = handleOptions(request);
  if (pre) return pre;
  const m = methods(request, ['POST']);
  if (m) return m;

  if (!(await rateLimit(env, request, 'login'))) {
    return fail('请求过于频繁，请稍后再试', 429, 'RATE_LIMITED');
  }

  let body;
  try {
    body = await request.json();
  } catch (e) {
    return fail('请求体格式错误', 400, 'INVALID_JSON');
  }

  const account = String(body.account || '').trim();
  const password = String(body.password || '');
  if (!account || !password) {
    return fail('请输入账号和密码', 400, 'VALIDATION_ERROR');
  }

  let user = await getUserByLogin(env, account);
  if (!user && /@/.test(account)) {
    user = await getUserByEmail(env, account);
  }
  if (!user) {
    return fail('账号不存在', 404, 'ACCOUNT_NOT_FOUND');
  }
  if (user.status !== 'active') {
    return fail('账号已被禁用，请联系管理员', 403, 'ACCOUNT_DISABLED');
  }

  const hash = await hashPassword(password, user.salt);
  if (hash !== user.passwordHash) {
    return fail('密码错误', 401, 'WRONG_PASSWORD');
  }

  user.lastLoginAt = Date.now();
  await saveUser(env, user);

  const session = await createUserToken(env, user.id, 'user');
  return ok({
    token: session.token,
    expiresAt: session.expiresAt,
    user: sanitizeUser(user)
  });
}