const { ok, fail, methods, corsHeaders, handleOptions } = require('../../_lib/response');
const {
  sha256Hex,
  createUserToken,
  getUserByLogin,
  rateLimit
} = require('../../_lib/security');

export async function onRequest(context) {
  const { request, env } = context;
  const pre = handleOptions(request);
  if (pre) return pre;
  const m = methods(request, ['POST']);
  if (m) return m;

  if (!(await rateLimit(env, request, 'admin-login'))) {
    return fail('请求过于频繁，请稍后再试', 429, 'RATE_LIMITED');
  }

  let body;
  try {
    body = await request.json();
  } catch (e) {
    return fail('请求体格式错误', 400, 'INVALID_JSON');
  }

  const username = String(body.username || body.account || '').trim();
  const password = String(body.password || '');
  const adminHash = env.ADMIN_PASSWORD_HASH || '';

  if (!username || !password) {
    return fail('请输入管理员账号和密码', 400, 'VALIDATION_ERROR');
  }

  const expected = sha256Hex(`hjymanage-admin:${password}`);
  const validHash = adminHash && expected === adminHash;

  let validUser = false;
  const adminUsername = env.ADMIN_USERNAME || 'admin';
  if (username === adminUsername && validHash) validUser = true;

  if (!validUser) {
    const adminUser = await getUserByLogin(env, username).catch(() => null);
    if (adminUser && adminUser.role === 'admin' && adminUser.status === 'active') {
      const { hashPassword } = require('../../_lib/security');
      const h = await hashPassword(password, adminUser.salt);
      if (h === adminUser.passwordHash) validUser = true;
    }
  }

  if (!validUser) {
    return fail('管理员账号或密码错误', 401, 'ADMIN_AUTH_FAILED');
  }

  const session = await createUserToken(env, username, 'admin');
  return ok({
    token: session.token,
    expiresAt: session.expiresAt,
    role: 'admin',
    username
  });
}