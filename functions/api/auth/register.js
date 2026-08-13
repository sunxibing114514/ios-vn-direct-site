const { ok, fail, methods, corsHeaders, handleOptions } = require('../../_lib/response');
const {
  randomHex,
  hashPassword,
  createUserToken,
  getUserByLogin,
  getUserByEmail,
  saveUser,
  rateLimit
} = require('../../_lib/security');

const USERNAME_RE = /^[\w\u4e00-\u9fa5]{2,20}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function validate(body) {
  const errors = [];
  const username = String(body.username || '').trim();
  const email = String(body.email || '').trim().toLowerCase();
  const password = String(body.password || '');
  const confirm = String(body.confirmPassword ?? body.confirm ?? '');

  if (!username) errors.push('用户名不能为空');
  else if (!USERNAME_RE.test(username)) errors.push('用户名需为 2-20 位字母、数字、下划线或中文');

  if (!email) errors.push('邮箱不能为空');
  else if (!EMAIL_RE.test(email)) errors.push('邮箱格式不正确');

  if (!password) errors.push('密码不能为空');
  else if (password.length < 8) errors.push('密码至少 8 位');
  else if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) errors.push('密码需同时包含字母和数字');

  if (!confirm) errors.push('请再次输入密码');
  else if (password !== confirm) errors.push('两次输入的密码不一致');

  return { errors, username, email, password };
}

export async function onRequest(context) {
  const { request, env } = context;
  const pre = handleOptions(request);
  if (pre) return pre;
  const m = methods(request, ['POST']);
  if (m) return m;

  if (!(await rateLimit(env, request, 'register'))) {
    return fail('请求过于频繁，请稍后再试', 429, 'RATE_LIMITED');
  }

  let body;
  try {
    body = await request.json();
  } catch (e) {
    return fail('请求体格式错误', 400, 'INVALID_JSON');
  }

  const { errors, username, email, password } = validate(body);
  if (errors.length) return fail(errors[0], 400, 'VALIDATION_ERROR', { errors });

  if (await getUserByLogin(env, username)) {
    return fail('用户名已存在', 409, 'USERNAME_TAKEN');
  }
  if (await getUserByEmail(env, email)) {
    return fail('邮箱已被注册', 409, 'EMAIL_TAKEN');
  }

  const user = {
    id: randomHex(16),
    username,
    email,
    salt: randomHex(16),
    passwordHash: '',
    status: 'active',
    role: 'user',
    createdAt: Date.now(),
    lastLoginAt: 0
  };
  user.passwordHash = await hashPassword(password, user.salt);
  await saveUser(env, user);

  const session = await createUserToken(env, user.id, 'user');
  return ok({
    token: session.token,
    expiresAt: session.expiresAt,
    user: {
      id: user.id,
      username: user.username,
      email: user.email,
      status: user.status,
      role: user.role,
      createdAt: user.createdAt
    }
  });
}