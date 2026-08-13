const { ok, fail, methods, corsHeaders, handleOptions } = require('../../_lib/response');
const { requireAdmin } = require('../../_lib/security');

export async function onRequest(context) {
  const { request, env } = context;
  const pre = handleOptions(request);
  if (pre) return pre;
  const m = methods(request, ['GET']);
  if (m) return m;

  const auth = await requireAdmin(env, request);
  if (auth.error) return fail(auth.error.message, auth.error.status, auth.error.code);

  const ns = env.STATS;
  const out = { pageView: 0, download: 0, todayPage: 0, todayDownload: 0, recent: [] };
  if (ns) {
    try {
      const now = new Date();
      const today = now.toISOString().slice(0, 10);
      const getNum = async (k) => {
        const raw = await ns.get(k);
        return raw ? parseInt(raw, 10) || 0 : 0;
      };
      out.pageView = await getNum('t:page:home');
      out.download = await getNum('t:download:home');
      out.todayPage = await getNum(`d:page:home:${today}`);
      out.todayDownload = await getNum(`d:download:home:${today}`);
      const recentRaw = await ns.get('r:page:home') || '[]';
      try {
        out.recent = JSON.parse(recentRaw);
      } catch (e) {
        out.recent = [];
      }
    } catch (e) {
      /* ignore */
    }
  }
  return ok(out);
}