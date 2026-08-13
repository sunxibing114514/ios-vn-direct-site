const { ok, fail, methods, corsHeaders, handleOptions } = require('../../../_lib/response');
const { requireAdmin } = require('../../../_lib/security');
const { listSubmissions, sanitizeSubmission } = require('../../../_lib/data');

export async function onRequest(context) {
  const { request, env } = context;
  const pre = handleOptions(request);
  if (pre) return pre;
  const m = methods(request, ['GET']);
  if (m) return m;

  const auth = await requireAdmin(env, request);
  if (auth.error) return fail(auth.error.message, auth.error.status, auth.error.code);

  const list = await listSubmissions(env);
  list.sort((a, b) => (b.submittedAt || 0) - (a.submittedAt || 0));
  return ok({ submissions: list.map(sanitizeSubmission) });
}