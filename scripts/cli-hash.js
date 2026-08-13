const { main } = require('./hash-password');

(async () => {
  const out = main();
  console.log('=================================');
  console.log('管理员账号初始化信息（只用于首次配置）');
  console.log('=================================');
  console.log('管理员用户名 :', out.admin.username);
  console.log('初始密码     :', out.admin.password);
  console.log('把以下值填入 Cloudflare Pages 环境变量 ADMIN_PASSWORD_HASH：');
  console.log(out.admin.ADMIN_PASSWORD_HASH);
  console.log('');
  console.log('=================================');
  console.log('示例普通用户（可写入 KV 用于演示）：');
  console.log('=================================');
  console.log('用户名       :', out.sampleUser.username);
  console.log('邮箱         :', out.sampleUser.email);
  console.log('密码         :', out.sampleUser.password);
  console.log('salt         :', out.sampleUser.salt);
  console.log('passwordHash :', out.sampleUser.passwordHash);
  console.log('');
  console.log('将以上 salt/passwordHash 内容放入用户 KV 中键 "user:<id>" 与 "login:<username>" 所指向的 JSON 即可。');
})().catch((e) => {
  console.error(e);
  process.exit(1);
});