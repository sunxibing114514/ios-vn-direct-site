const { ok, fail, methods, corsHeaders, handleOptions } = require('../../../../_lib/response');
const { requireAdmin } = require('../../../../_lib/security');
const {
  getSubmissionById,
  saveSubmission,
  saveGame,
  deleteSubmission,
  sanitizeSubmission,
  publicGame,
  touchStamp,
  newId
} = require('../../../../_lib/data');

export async function onRequest(context) {
  const { request, env } = context;
  const pre = handleOptions(request);
  if (pre) return pre;
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(request.method)) {
    return fail('Method not allowed', 405, 'METHOD_NOT_ALLOWED');
  }

  const auth = await requireAdmin(env, request);
  if (auth.error) return fail(auth.error.message, auth.error.status, auth.error.code);

  const parts = new URL(request.url).pathname.split('/').filter(Boolean);
  const id = parts[parts.length - 1];
  const action = new URL(request.url).searchParams.get('action');

  const submission = await getSubmissionById(env, id);
  if (!submission) return fail('投稿不存在', 404, 'NOT_FOUND');

  if (request.method === 'DELETE') {
    await deleteSubmission(env, id);
    return ok({ deleted: true, id });
  }

  if (request.method === 'PATCH' && action === 'approve') {
    await approve(env, submission, auth.session);
    return ok(sanitizeSubmission(submission));
  }

  if (request.method === 'PATCH' && action === 'reject') {
    submission.status = 'rejected';
    submission.reviewedAt = Date.now();
    submission.reviewedBy = auth.session.userId || 'admin';
    await saveSubmission(env, submission);
    return ok(sanitizeSubmission(submission));
  }

  if (request.method === 'PUT' || request.method === 'POST') {
    let body;
    try {
      body = await request.json();
    } catch (e) {
      return fail('请求体格式错误', 400, 'INVALID_JSON');
    }
    const { validateGameInput } = require('../../../../_lib/data');
    const { errors, data } = validateGameInput(body, { requireAll: true });
    if (errors) return fail(errors[0], 400, 'VALIDATION_ERROR', { errors });

    Object.assign(submission, data, {
      reviewedAt: Date.now(),
      reviewedBy: auth.session.userId || 'admin'
    });
    await saveSubmission(env, submission);
    return ok(sanitizeSubmission(submission));
  }

  return fail('Method not allowed', 405, 'METHOD_NOT_ALLOWED');
}

async function approve(env, submission, session) {
  submission.status = 'approved';
  submission.reviewedAt = Date.now();
  submission.reviewedBy = session.userId || 'admin';
  await saveSubmission(env, submission);

  const game = {
    id: newId(),
    name: submission.name,
    image: submission.image || '',
    producer: submission.producer,
    author: submission.author,
    zzauthor: submission.zzauthor || '',
    download: submission.download,
    password: submission.password || '',
    description: submission.description,
    status: 'approved',
    source: 'submission',
    submissionId: submission.id,
    submitterName: submission.submitterName,
    createdAt: Date.now(),
    updatedAt: Date.now()
  };
  await saveGame(env, game);
  await touchStamp(env);
  return game;
}