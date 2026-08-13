const { kvGet, kvPut, kvDelete, kvList } = require('./kv');
const { randomHex } = require('./security');

function newId() {
  return randomHex(16);
}

function now() {
  return Date.now();
}

function cleanText(v, maxLen) {
  if (v == null) return '';
  return String(v).replace(/<[^>]*>/g, '').replace(/[<>"']/g, '').trim().slice(0, maxLen);
}

function cleanUrl(v, maxLen = 2048) {
  if (v == null) return '';
  const s = String(v).trim().slice(0, maxLen);
  if (/^(https?|ftp):\/\//i.test(s) && !/[\s<>"'`]/.test(s)) return s;
  return '';
}

function validateGameInput(body, { requireAll = true } = {}) {
  const errors = [];
  const name = cleanText(body.name, 120);
  const producer = cleanText(body.producer, 120);
  const author = cleanText(body.author, 120);
  const zzauthor = cleanText(body.zzauthor, 120);
  const download = cleanUrl(body.download);
  const password = cleanText(body.password, 50);
  const image = cleanUrl(body.image, 2048);
  const description = cleanText(body.description, 2000);

  if (!name) errors.push('游戏名称不能为空');
  if (!producer) errors.push('游戏生产商不能为空');
  if (!author) errors.push('移植作者不能为空');
  if (!download) errors.push('下载链接不能为空或格式不正确');
  if (!image) errors.push('封面图链接不能为空或格式不正确');
  if (!description) errors.push('游戏简介不能为空');

  if (requireAll && errors.length) return { errors };
  if (!requireAll && !name && !producer && !author && !download && !image && !description) {
    return { errors: ['至少需要填写一个有效字段'] };
  }
  if (errors.length) return { errors };
  return { data: { name, producer, author, zzauthor, download, password, image, description } };
}

async function getGameById(env, id) {
  const raw = await kvGet(env, 'GAMES', `game:${id}`);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch (e) {
    return null;
  }
}

async function saveGame(env, game) {
  await kvPut(env, 'GAMES', `game:${game.id}`, game);
  await kvPut(env, 'GAMES', `index:${game.id}`, '1');
}

async function deleteGame(env, id) {
  await kvDelete(env, 'GAMES', `game:${id}`);
  await kvDelete(env, 'GAMES', `index:${id}`);
  await kvDelete(env, 'GAMES', `stamp:${id}`);
}

async function listGames(env, limit = 2000) {
  const out = [];
  let cursor;
  for (;;) {
    const res = await kvList(env, 'GAMES', { prefix: 'game:', limit: 1000, cursor });
    for (const k of res.keys) {
      const raw = await kvGet(env, 'GAMES', k.name);
      if (raw) out.push(JSON.parse(raw));
      if (out.length >= limit) return out;
    }
    cursor = res.cursor;
    if (!cursor) break;
  }
  return out;
}

function publicGame(game) {
  return {
    id: game.id,
    name: game.name,
    image: game.image || '',
    producer: game.producer || '',
    author: game.author || '',
    zzauthor: game.zzauthor || '',
    download: game.download || '',
    password: game.password || '',
    description: game.description || '',
    status: game.status || 'approved',
    createdAt: game.createdAt || 0,
    updatedAt: game.updatedAt || 0
  };
}

async function getStamp(env) {
  const raw = await kvGet(env, 'GAMES', 'stamp:latest') || '0';
  return parseInt(raw, 10) || 0;
}

async function touchStamp(env) {
  const v = now();
  await kvPut(env, 'GAMES', 'stamp:latest', String(v));
  return v;
}

function sanitizeSubmission(s) {
  return {
    id: s.id,
    name: s.name,
    producer: s.producer,
    author: s.author,
    zzauthor: s.zzauthor || '',
    download: s.download,
    password: s.password || '',
    image: s.image || '',
    description: s.description,
    status: s.status,
    submitterId: s.submitterId,
    submitterName: s.submitterName,
    submitterEmail: s.submitterEmail || '',
    submittedAt: s.submittedAt,
    reviewedAt: s.reviewedAt || 0,
    reviewedBy: s.reviewedBy || ''
  };
}

async function getSubmissionById(env, id) {
  const raw = await kvGet(env, 'SUBMISSIONS', `sub:${id}`);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch (e) {
    return null;
  }
}

async function saveSubmission(env, sub) {
  await kvPut(env, 'SUBMISSIONS', `sub:${sub.id}`, sub);
  await kvPut(env, 'SUBMISSIONS', `index:${sub.id}`, '1');
}

async function deleteSubmission(env, id) {
  await kvDelete(env, 'SUBMISSIONS', `sub:${id}`);
  await kvDelete(env, 'SUBMISSIONS', `index:${id}`);
}

async function listSubmissions(env, limit = 1000) {
  const out = [];
  let cursor;
  for (;;) {
    const res = await kvList(env, 'SUBMISSIONS', { prefix: 'sub:', limit: 1000, cursor });
    for (const k of res.keys) {
      const raw = await kvGet(env, 'SUBMISSIONS', k.name);
      if (raw) out.push(JSON.parse(raw));
      if (out.length >= limit) return out;
    }
    cursor = res.cursor;
    if (!cursor) break;
  }
  return out;
}

module.exports = {
  newId,
  now,
  cleanText,
  cleanUrl,
  validateGameInput,
  getGameById,
  saveGame,
  deleteGame,
  listGames,
  publicGame,
  getStamp,
  touchStamp,
  sanitizeSubmission,
  getSubmissionById,
  saveSubmission,
  deleteSubmission,
  listSubmissions
};