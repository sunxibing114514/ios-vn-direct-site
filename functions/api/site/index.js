const { ok, methods, corsHeaders, handleOptions } = require('../../_lib/response');
const { getStamp } = require('../../_lib/data');

export async function onRequest(context) {
  const { request, env } = context;
  const pre = handleOptions(request);
  if (pre) return pre;
  const m = methods(request, ['GET']);
  if (m) return m;

  const name = env.SITE_NAME || 'iOS 视觉小说直装站';
  const bilibili = env.BILIBILI_UID || '1592153837';
  const bilibiliName = env.BILIBILI_NAME || '花间逢月';
  return ok({
    name,
    bilibili: { name: bilibiliName, uid: bilibili },
    stamp: await getStamp(env)
  }, { 'Cache-Control': 'public, max-age=300' });
}