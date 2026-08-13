const crypto = require('crypto');

function sha256HexSync(str) {
  return crypto.createHash('sha256').update(str, 'utf8').digest('hex');
}

function randomHexSync(n) {
  return crypto.randomBytes(n).toString('hex');
}

function main() {
  const out = { admin: {}, sampleUser: {} };

  out.admin.username = 'admin';
  out.admin.salt = randomHexSync(16);
  out.admin.password = 'Admin@12345';
  out.admin.ADMIN_PASSWORD_HASH = sha256HexSync(`hjymanage-admin:${out.admin.password}`);
  out.admin.recommendedEnv = 'ADMIN_PASSWORD_HASH';
  out.admin.loginNote =
    '把 ADMIN_PASSWORD_HASH 的值填入 Cloudflare Pages 环境变量（生产环境）后重新部署即可。';

  out.sampleUser.username = 'demo';
  out.sampleUser.email = 'demo@example.com';
  out.sampleUser.password = 'Demo123456';
  out.sampleUser.salt = randomHexSync(16);
  out.sampleUser.passwordHash = sha256HexSync(`${out.sampleUser.salt}:${out.sampleUser.password}`);
  out.sampleUser.seedNote =
    '如需把 demo 用户写入 KV，请在 Cloudflare Dashboard 的 KV 编辑器添加对应键（见 docs/KV-配置说明.md）。';

  return out;
}

module.exports = { sha256HexSync, randomHexSync, main };