const { ok, fail, methods, corsHeaders, handleOptions } = require('../../_lib/response');
const { requireUser, rateLimit } = require('../../_lib/security');
const { newId, validateGameInput, saveSubmission, sanitizeSubmission } = require('../../_lib/data');

export async function onRequest(context) {
  const { request, env } = context;
  const pre = handleOptions(request);
  if (pre) return pre;
  const m = methods(request, ['POST']);
  if (m) return m;

  if (!(await rateLimit(env, request, 'submit'))) {
    return fail('提交过于频繁，请稍后再试', 429, 'RATE_LIMITED');
  }

  const auth = await requireUser(env, request);
  if (auth.error) {
    return fail(auth.error.message, auth.error.status, auth.error.code);
  }
  const user = auth.user;

  let body;
  try {
    body = await request.json();
  } catch (e) {
    return fail('请求体格式错误', 400, 'INVALID_JSON');
  }

  const { errors, data } = validateGameInput(body, { requireAll: true });
  if (errors) return fail(errors[0], 400, 'VALIDATION_ERROR', { errors });

  const submission = {
    id: newId(),
    ...data,
    status: 'pending',
    submitterId: user.id,
    submitterName: user.username,
    submitterEmail: user.email,
    submittedAt: Date.now(),
    reviewedAt: 0,
    reviewedBy: ''
  };
  await saveSubmission(env, submission);
  return ok(sanitizeSubmission(submission));
}