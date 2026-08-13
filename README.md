# iOS VN Direct — Cloudflare Workers v3 部署说明

## 本版本修复

本版本已修复首页访问时 `env.ASSETS` 为 `undefined` 导致的：

`TypeError: Cannot read properties of undefined (reading 'fetch')`

`wrangler.jsonc` 已包含 Workers Assets 配置，并保留 5 个真实 KV Namespace ID。

## GitHub / Cloudflare 部署

1. 用本 ZIP 的全部文件覆盖 GitHub 仓库。
2. Commit + Push。
3. Cloudflare Workers 的 Git 部署命令使用：

```text
npx wrangler deploy
```

4. 不要只复制 `src/worker.js` 到 Dashboard 编辑器；必须让 Wrangler 根据仓库中的 `wrangler.jsonc` 完整部署。
5. 部署日志中应看到 Assets/static assets 上传，并应看到 `ASSETS` binding。
6. KV bindings 应为 `USERS`、`SESSIONS`、`GAMES`、`SUBMISSIONS`、`RATE_LIMIT`。

如果部署后仍然出现 `env.ASSETS` 缺失，请检查 Cloudflare 的该 Worker 是否确实是从这个 GitHub 仓库重新部署，而不是仍在运行旧版本。

## KV Namespace

- USERS: `2ffda9da5a35470089aef83664ebfda3`
- SESSIONS: `bca14b317932412fbe85aca29a5c9998`
- GAMES: `59e418ca80fa48c093f974b1012afb35`
- SUBMISSIONS: `2af68790222c4385a1810034fd099694`
- RATE_LIMIT: `43268ec4740d494c92be24f77fb3c700`

# iOS VN Direct — Cloudflare Workers + KV

一个淡黑 / 淡灰、iOS 深色模式质感的视觉小说直装站。前端使用原生 HTML/CSS/JavaScript，后端使用 Cloudflare Workers，数据使用 KV。无需 Node 依赖即可理解和维护。

## 目录

```text
.
├─ public/
│  ├─ index.html
│  ├─ app.js
│  ├─ styles.css
│  ├─ config.js
│  └─ data/
│     ├─ games.json
│     └─ friend-links.json
├─ src/
│  └─ worker.js
├─ wrangler.jsonc
├─ package.json
└─ README.md
```

## 功能

- 游客无需登录即可：首页、游戏库、搜索、详情、下载、复制提取码、友链。
- 注册：用户名 + 邮箱 + 密码。
- 登录：用户名或邮箱 + 密码。
- 普通用户：可投稿，投稿进入“待审核”。
- 管理员：独立登录入口 `/hjymanage`，审核投稿、增删改游戏、启用/禁用用户。
- 密码：Workers Web Crypto PBKDF2 + 随机盐，不保存明文。
- Session：普通用户与管理员使用不同 Cookie 名称和 KV key 前缀。
- 登录、注册、投稿、管理员登录均有限频。
- 游戏数据：管理员审核通过或后台编辑后保存到 KV。
- 首次没有游戏 KV 数据时，公开接口会回退读取 `public/data/games.json`。
- 友链从 `public/data/friend-links.json` 读取。
- Umami：支持页面访问统计，以及下载按钮的 `download_click` 自定义事件。

## 一、GitHub 上传

1. 新建一个 GitHub 仓库。
2. 将本 ZIP 解压后，把全部文件上传到仓库根目录。
3. 不要把任何密码、Token、KV Secret 或数据库密钥写进 `public/`。
4. `public/config.js` 中的 Umami Website ID 和统计脚本地址不是秘密，可作为公开站点配置；真正的私密配置使用 Cloudflare Secret。

## 二、Cloudflare Workers 创建

推荐使用 Cloudflare Dashboard 的 Workers & Pages / Workers Builds 连接 GitHub 仓库：

1. 登录 Cloudflare Dashboard。
2. 创建 Worker，并连接上面的 GitHub 仓库。
3. 构建方式选择与仓库源码直接部署相匹配的配置。
4. Worker 入口为 `src/worker.js`。
5. 静态资源目录为 `public/`。
6. 本项目附带 `wrangler.jsonc` 作为配置参考；如果 Dashboard 已生成自己的 Worker 配置，请把 KV binding 和 Assets 配置按本 README 补齐。

> Cloudflare Dashboard 的界面名称可能随产品版本调整。核心要求只有两个：Worker 执行 `src/worker.js`，并把 `public/` 作为静态 Assets。

## 三、创建 KV

在 Cloudflare Dashboard 中创建 5 个 KV Namespace：

| Binding | 用途 |
|---|---|
| `USERS` | 用户、管理员索引和密码哈希 |
| `SESSIONS` | 普通用户 / 管理员 Session |
| `GAMES` | 正式游戏数据 |
| `SUBMISSIONS` | 投稿及审核状态 |
| `RATE_LIMIT` | 登录、注册、投稿等请求频率限制 |

然后在 Worker 的 Settings / Bindings 中分别绑定这些 KV，变量名必须完全一致。

### GAMES

正式游戏数据使用 key：

```text
games:index
```

值是 JSON 数组，每个对象：

```json
{
  "id": "game-001",
  "name": "游戏名称",
  "image": "https://example.com/cover.jpg",
  "producer": "游戏生产商",
  "author": "移植作者",
  "zzauthor": "直装作者",
  "download": "https://example.com/download",
  "password": "123456",
  "description": "简介"
}
```

其中 `producer`、`author`、`download`、`description` 必填，`zzauthor`、`password` 选填。

如果 `games:index` 尚未创建，网站第一次会读取 `public/data/games.json`，因此部署后仍能正常展示示例内容。

### SUBMISSIONS

key：

```text
submissions:index
```

首次不存在时会自动按空数组处理，无需手工创建。

### USERS

普通用户会产生：

```text
user:<id>
user:username:<lowercase username>
user:email:<lowercase email>
```

管理员会产生：

```text
admin:<id>
admin:index
admin:username:<lowercase username>
```

### SESSIONS

Session key 使用：

```text
user:session:<token>
admin:session:<token>
```

Session 默认有效期 7 天。

## 四、管理员初始化

为了避免把管理员密码放进前端代码，本项目使用一次性的 Bootstrap Secret。

### 1. 在 Worker Secrets / Variables 中配置

创建 Secret：

```text
ADMIN_BOOTSTRAP_TOKEN
```

值使用一串随机高强度字符串。

不要把它写入 GitHub。

### 2. 部署后初始化管理员

向：

```text
POST /api/admin/bootstrap
```

发送：

```json
{
  "username": "你的管理员用户名",
  "password": "你的管理员密码"
}
```

请求 Header：

```text
x-bootstrap-token: 你设置的 ADMIN_BOOTSTRAP_TOKEN
content-type: application/json
```

例如可以使用浏览器开发者工具、Postman、Hoppscotch 等发送一次请求。

成功后会返回：

```json
{
  "ok": true,
  "message": "管理员初始化完成，请删除或轮换 ADMIN_BOOTSTRAP_TOKEN"
}
```

初始化成功后，建议立即删除 `ADMIN_BOOTSTRAP_TOKEN` Secret，或至少更换它。管理员本身保存在 KV 后，正常登录不再依赖 Bootstrap Token。

### 3. 管理后台

访问：

```text
/hjymanage
```

使用刚刚初始化的管理员账号密码。

后台未登录时只能看到管理员登录页面。普通用户 Session 不会被当作管理员 Session。

## 五、域名

Cloudflare Worker 部署成功后，可以：

1. 先使用 `workers.dev` 地址测试。
2. 在 Worker 的 Domains / Routes 中添加自己的域名或子域名。
3. 确认 HTTPS 正常。
4. 再配置 Umami。

## 六、Umami 统计

本项目不会把任何私密 Umami API Key 写入前端。

在 `public/config.js`：

```js
window.SITE_CONFIG = {
  name: "iOS VN Direct",
  umami: {
    scriptUrl: "https://你的-umami-域名/script.js",
    websiteId: "你的-website-id"
  }
};
```

Umami Website ID 和 script URL 属于前端公开配置，可以出现在网页源码中。

网站会：

- 统计页面访问人数和访问次数；
- 点击下载按钮时发送 `download_click` 事件；
- 事件附带 `gameId`、`gameName`；
- 点击复制提取码发送 `copy_password`；
- 注册、登录、投稿成功发送对应事件。

如果没有填写 Umami 配置，页面不会加载统计脚本，也不会影响网站核心功能。

## 七、友链

编辑：

```text
public/data/friend-links.json
```

格式：

```json
[
  {
    "image": "https://example.com/logo.png",
    "link": "https://example.com/",
    "name": "友链名称"
  }
]
```

友链接口 `/api/links` 会从当前 Assets 读取这个 JSON。

## 八、下载与资源说明

游戏下载地址属于公开数据，游客即可点击。

下载按钮会先发送 Umami `download_click` 事件，然后在新窗口打开游戏的 `download` URL。

提取码不会因为用户未登录而隐藏；游客也可以复制。

建议只收录你有权整理、索引或分享的内容。网站页脚已经包含：

- 资源来源于网络；
- 仅供学习与交流；
- 权利问题联系处理；
- 下载后 24 小时内删除。

这些文字可按实际运营情况修改。

## 九、安全说明

### 密码

使用 Web Crypto：

- PBKDF2
- SHA-256
- 150,000 iterations
- 每个账号随机 16-byte salt

只保存 hash + salt。

### Session

普通用户：

```text
vn_user_session
```

管理员：

```text
vn_admin_session
```

二者不会互相充当鉴权凭证。

### 输入校验

Workers 会再次校验：

- 用户名
- 邮箱
- 密码
- URL
- 游戏必填字段
- 投稿登录状态
- 管理员权限

前端校验只能改善体验，不能作为安全边界。

### 频率限制

默认每个 IP 每 60 秒：

- 注册最多 5 次
- 普通登录最多 10 次
- 管理员登录最多 10 次
- 投稿最多 10 次

如站点流量较大，可修改 `src/worker.js` 中的 `RATE_LIMITS`。

## 十、重要的 Cloudflare KV 注意事项

KV 是最终一致性存储，不适合拿来做严格的强一致计数器或高频交易型数据。

本项目将 KV 用于：

- 用户数据
- Session
- 游戏列表
- 投稿
- 简单限频

对于普通资源站规模通常足够。如果未来需要复杂搜索、强一致审核流水、海量统计或大量并发写入，建议升级到 D1 / Durable Objects 等更合适的存储。

## 十一、开发检查

本项目没有前端框架和第三方 npm 依赖。

如果本地安装 Node.js，可以运行：

```bash
node --check src/worker.js
```

用于检查 Worker JavaScript 语法。

## 十二、上线前检查清单

- [ ] 5 个 KV 均已绑定，名称与代码一致
- [ ] 已部署 Worker
- [ ] 已测试 `/api/games`
- [ ] 已测试注册
- [ ] 已测试登录
- [ ] 已测试退出
- [ ] 已初始化管理员
- [ ] 已测试 `/hjymanage`
- [ ] 已测试投稿
- [ ] 已测试审核通过
- [ ] 已测试后台新增 / 编辑 / 删除游戏
- [ ] 已测试用户禁用 / 启用
- [ ] 已配置 Umami
- [ ] 已测试下载按钮统计事件
- [ ] 已修改示例游戏和示例友链
- [ ] 已绑定正式域名
- [ ] 已删除或轮换 Bootstrap Secret
- [ ] 未将任何私密 Secret 上传到 GitHub

## 十三、关于 Dashboard 部署

如果 Cloudflare Dashboard 当前版本不允许直接从现有仓库页面编辑 KV binding，请先完成 Worker 部署，再进入 Worker 的 Settings / Bindings 添加 KV。

KV namespace 的实际 ID 不应写死为可提交到 GitHub 的敏感信息；生产环境建议使用 Dashboard 中的正式绑定配置。

`wrangler.jsonc` 中的 `REPLACE_*_KV_ID` 是占位符，不是有效 KV ID。使用 Dashboard Git 集成时，以 Dashboard 中实际的 Binding 为准。

## 十四、已知边界

1. 公开游戏搜索在浏览器端进行，数据规模很大时需要改为服务端分页 / 搜索。
2. Umami 下载事件统计的是“点击跳转”，不是第三方服务器最终下载成功次数。
3. Cloudflare KV 不保证所有地区瞬时读取到最新写入。
4. 后台目前提供核心审核、游戏 CRUD、用户启用/禁用；如果以后需要批量导入、操作日志、角色系统，可继续扩展。
