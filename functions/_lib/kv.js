const NAMESPACES = {
  USERS: 'USERS',
  SESSIONS: 'SESSIONS',
  GAMES: 'GAMES',
  SUBMISSIONS: 'SUBMISSIONS',
  RATE_LIMIT: 'RATE_LIMIT'
};

function getNamespace(env, key) {
  const ns = env[NAMESPACES[key]];
  if (!ns) throw new Error(`KV namespace ${key} is not bound`);
  return ns;
}

async function kvGet(env, nsKey, k) {
  return getNamespace(env, nsKey).get(k);
}

async function kvPut(env, nsKey, k, v, opts) {
  const value = typeof v === 'string' ? v : JSON.stringify(v);
  return getNamespace(env, nsKey).put(k, value, opts || {});
}

async function kvDelete(env, nsKey, k) {
  return getNamespace(env, nsKey).delete(k);
}

async function kvList(env, nsKey, opts) {
  return getNamespace(env, nsKey).list(opts || {});
}

module.exports = { NAMESPACES, getNamespace, kvGet, kvPut, kvDelete, kvList };