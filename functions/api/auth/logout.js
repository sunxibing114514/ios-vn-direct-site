const { ok, methods, corsHeaders, handleOptions } = require('../../_lib/response');
const { extractToken, destroySession } = require('../../_lib/security');

export async function onRequest(context) {
  const { request, env } = context;
  const pre = handleOptions(request);
  if (pre) return pre;
  const m = methods(request, ['POST']);
  if (m) return m;

  const token = extractToken(request);
  if (token) await destroySession(env, token);
  return ok({ loggedOut: true });
}