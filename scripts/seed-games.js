/**
 * 将示例游戏数据写入 GAMES KV 的 Worker 脚本。
 * 使用方式（纯 Web 端）：
 *   1. Cloudflare Dashboard -> Workers & Pages -> 创建 Worker，粘贴本文件内容。
 *   2. Worker 设置 -> 绑定 KV：变量名 GAMES -> 选择 GAMES 命名空间。
 *   3. Worker 设置 -> 环境变量：SEED_TOKEN = 任意随机字符串。
 *   4. 部署后访问：https://<worker域名>/?seed=<SEED_TOKEN> 即可触发写入。
 */
const SEED = [
  {
    name: '【直装】夏日狂想曲',
    image: 'https://placehold.co/640x853/2a2f38/ffffff?text=Cover',
    producer: '示例厂商A',
    author: '示例移植作者A',
    zzauthor: '',
    download: 'https://example.com/download/a',
    password: 'abcd',
    description: '示例游戏：经典休闲养成视觉小说，多结局可玩性高。'
  },
  {
    name: '【直装】美好的一天',
    image: 'https://placehold.co/640x853/2a2f38/ffffff?text=Cover',
    producer: '示例厂商B',
    author: '示例移植作者B',
    zzauthor: '花间逢月',
    download: 'https://example.com/download/b',
    password: '',
    description: '示例游戏：温馨治愈的日常系作品，画面清新，音乐舒缓。'
  }
];

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.searchParams.get('seed') !== (env.SEED_TOKEN || '')) {
      return new Response('forbidden', { status: 403 });
    }

    let count = 0;
    const now = Date.now();
    for (const [i, item] of SEED.entries()) {
      const id = `seed-${i}`;
      const game = {
        id,
        ...item,
        status: 'approved',
        source: 'seed',
        createdAt: now + i,
        updatedAt: now + i
      };
      await env.GAMES.put(`game:${id}`, JSON.stringify(game));
      await env.GAMES.put(`index:${id}`, '1');
      count++;
    }
    await env.GAMES.put('stamp:latest', String(now));

    return new Response(JSON.stringify({ ok: true, seeded: count }), {
      headers: { 'Content-Type': 'application/json' }
    });
  }
};