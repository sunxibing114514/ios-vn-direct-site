const { ok, fail, methods, corsHeaders, handleOptions } = require('../../_lib/response');
const { listGames, publicGame, getStamp } = require('../../_lib/data');

export async function onRequest(context) {
  const { request, env } = context;
  const pre = handleOptions(request);
  if (pre) return pre;
  const m = methods(request, ['GET']);
  if (m) return m;

  const url = new URL(request.url);
  const q = (url.searchParams.get('q') || '').trim().toLowerCase();
  const stamp = await getStamp(env);

  let games = await listGames(env);
  games = games.filter((g) => g.status === 'approved');

  if (q) {
    games = games.filter((g) => {
      const hay = [g.name, g.producer, g.author, g.zzauthor, g.description]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }

  games.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  const data = {
    stamp,
    total: games.length,
    games: games.map(publicGame)
  };
  return ok(data, { 'Cache-Control': 'public, max-age=60' });
}