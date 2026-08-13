const { kvGet, kvPut, kvDelete, kvList } = require('./kv');

const SESSION_TTL = 60 * 60 * 24 * 7;
const ADMIN_SESSION_TTL = 60 * 60 * 12;
const RATE_WINDOW = 60 * 1000;
const RATE_MAX = 30;

const HEX = '0123456789abcdef';

function hexBytes(bytes) {
  let s = '';
  for (const b of bytes) s += HEX[b >> 4] + HEX[b & 15];
  return s;
}

function randomHex(n) {
  const arr = new Uint8Array(n);
  crypto.getRandomValues(arr);
  return hexBytes(arr);
}

async function sha256Hex(str) {
  const data = new TextEncoder().encode(str);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return hexBytes(new Uint8Array(digest));
}

async function hashPassword(password, salt) {
  return sha256Hex(`${salt}:${password}`);
}

async function createUserToken(env, userId, role) {
  const token = randomHex(32);
  const ttl = role === 'admin' ? ADMIN_SESSION_TTL : SESSION_TTL;
  const session = {
    token,
    userId,
    role,
    createdAt: Date.now(),
    expiresAt: Date.now() + ttl * 1000
  };
  await kvPut(env, 'SESSIONS', `session:${token}`, session, {
    expirationTtl: ttl
  });
  return session;
}

async function getSession(env, token) {
  if (!token) return null;
  const raw = await kvGet(env, 'SESSIONS', `session:${token}`);
  if (!raw) return null;
  try {
    const session = JSON.parse(raw);
    if (session.expiresAt && session.expiresAt < Date.now()) return null;
    return session;
  } catch (e) {
    return null;
  }
}

async function destroySession(env, token) {
  if (!token) return;
  await kvDelete(env, 'SESSIONS', `session:${token}`);
}

function extractToken(req) {
  const auth = req.headers.get('Authorization') || '';
  if (auth.startsWith('Bearer ')) return auth.slice(7).trim();
  const url = new URL(req.url);
  return url.searchParams.get('token') || '';
}

async function requireUser(env, req) {
  const token = extractToken(req);
  const session = await getSession(env, token);
  if (!session || session.role !== 'user') return { error: { message: '登录已失效，请重新登录', status: 401, code: 'UNAUTHORIZED' } };
  const user = await getUserById(env, session.userId);
  if (!user || user.status !== 'active') {
    return { error: { message: '账号不可用或已被禁用', status: 403, code: 'ACCOUNT_DISABLED' } };
  }
  return { user, session };
}

async function requireAdmin(env, req) {
  const token = extractToken(req);
  const session = await getSession(env, token);
  if (!session || session.role !== 'admin') return { error: { message: '管理员登录已失效，请重新登录', status: 401, code: 'UNAUTHORIZED' } };
  return { session };
}

async function getUserByLogin(env, login) {
  const lower = String(login || '').trim().toLowerCase();
  if (!lower) return null;
  const byName = await kvGet(env, 'USERS', `login:${lower}`);
  if (byName) return JSON.parse(byName);
  return null;
}

async function getUserByEmail(env, email) {
  const lower = String(email || '').trim().toLowerCase();
  if (!lower) return null;
  const raw = await kvGet(env, 'USERS', `email:${lower}`);
  return raw ? JSON.parse(raw) : null;
}

async function getUserById(env, id) {
  const raw = await kvGet(env, 'USERS', `user:${id}`);
  return raw ? JSON.parse(raw) : null;
}

async function saveUser(env, user) {
  await kvPut(env, 'USERS', `user:${user.id}`, user);
  const loginKey = `login:${user.username.toLowerCase()}`;
  if (user.username !== user.email) {
    await kvPut(env, 'USERS', `email:${user.email.toLowerCase()}`, user);
  }
  await kvPut(env, 'USERS', loginKey, user);
}

async function listUsers(env, limit = 200) {
  const out = [];
  let cursor;
  for (;;) {
    const res = await kvList(env, 'USERS', { prefix: 'user:', limit: 1000, cursor });
    for (const k of res.keys) {
      const raw = await kvGet(env, 'USERS', k.name);
      if (raw) out.push(JSON.parse(raw));
      if (out.length >= limit) return out;
    }
    cursor = res.cursor;
    if (!cursor) break;
  }
  return out;
}

function sanitizeUser(user) {
  if (!user) return null;
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    status: user.status,
    role: user.role || 'user',
    createdAt: user.createdAt,
    lastLoginAt: user.lastLoginAt
  };
}

async function rateLimit(env, req, keyPrefix) {
  const ip = req.headers.get('CF-Connecting-IP') || req.headers.get('x-forwarded-for') || 'unknown';
  const now = Date.now();
  const windowKey = Math.floor(now / RATE_WINDOW);
  const k = `${keyPrefix}:${ip}:${windowKey}`;
  const raw = await kvGet(env, 'RATE_LIMIT', k);
  let count = raw ? parseInt(raw, 10) || 0 : 0;
  if (count >= RATE_MAX) return false;
  count += 1;
  await kvPut(env, 'RATE_LIMIT', k, String(count), { expirationTtl: 120 });
  return true;
}

module.exports = {
  randomHex,
  sha256Hex,
  hashPassword,
  createUserToken,
  getSession,
  destroySession,
  extractToken,
  requireUser,
  requireAdmin,
  getUserByLogin,
  getUserByEmail,
  getUserById,
  saveUser,
  listUsers,
  sanitizeUser,
  rateLimit,
  SESSION_TTL,
  RATE_WINDOW,
  RATE_MAX
};