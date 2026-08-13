# iOS 视觉小说直装站

纯前端资源站 + Cloudflare Pages Functions 轻后端，淡黑色 / 淡灰色 iOS 深色质感主题。
包含：用户注册登录、投稿审核、游戏库、友链、管理后台 `/hjymanage`、访问统计。

## 一、技术栈

- 前端：HTML / CSS / 原生 JavaScript（无构建步骤）
- 后端：Cloudflare Pages Functions（`/functions` 目录）
- 存储：Cloudflare KV（5 个命名空间）
- 部署：GitHub 仓库 + Cloudflare Pages 自动构建

## 二、目录结构

```
vn-direct-site/
├── index.html              # 前台单页（首页/游戏库/投稿/友链）
├── 404.html
├── _headers                # 响应头规则
├── _redirects              # 重定向规则
├── css/
│   ├── main.css            # 样式入口
│   ├── style.css           # 基础主题与布局
│   ├── components.css      # 组件（按钮/表单/弹窗/Toast）
│   └── admin.css           # 管理后台样式
├── js/
│   ├── app.js              # 全局工具（导航/Toast/API/统计）
│   ├── auth.js             # 登录注册与用户状态
│   ├── games.js            # 游戏库加载与搜索
│   ├── submit.js           # 投稿表单
│   ├── friends.js          # 友链渲染
│   └── admin.js            # 管理后台逻辑
├── data/
│   ├── games.json          # 静态种子数据（可选，正式数据在 KV）
│   └── friends.json        # 友链数据
├── hjymanage/
│   └── index.html          # 管理后台入口 /hjymanage
├── functions/              # Pages Functions（Cloudflare 自动路由 /api/*）
│   ├── _lib/               # 共享库（KV/响应/安全/数据）
│   └── api/
│       ├── auth/           # register / login / logout / me
│       ├── games/          # 公开游戏列表与详情
│       ├── submissions/    # 投稿写入（需登录）
│       ├── stats.js        # 访问统计记录
│       ├── site.js         # 站点信息
│       └── admin/          # 后台全部接口（需管理员会话）
├── scripts/
│   ├── seed-data.js        # 种子数据
│   ├── seed-games.js       # 把种子数据写入 KV 的 Worker 脚本
│   ├── hash-password.js    # 密码哈希工具
│   └── cli-hash.js         # 命令行调用入口（npm run hash-password）
├── package.json
└── README.md
```

## 三、部署步骤（全程 Web 端操作，无需命令行）

### 1. GitHub 上传代码

1. 注册 / 登录 GitHub，新建仓库（Public 或 Private 均可），例如 `vn-direct-site`。
2. 将本目录内全部文件上传（网页上传或拖拽即可，保留目录结构）。
3. 完成后仓库地址形如 `https://github.com/<你的用户名>/vn-direct-site`。

### 2. 创建 KV 命名空间（5 个）

进入 Cloudflare Dashboard → **Workers & Pages** → **KV**：

| 命名空间名称（绑定变量名） | 用途 |
| --- | --- |
| `USERS` | 用户数据（`user:<id>`、`login:<用户名>`、`email:<邮箱>`） |
| `SESSIONS` | 用户 / 管理员会话（`session:<token>`） |
| `GAMES` | 游戏数据（`game:<id>`、`stamp:latest`） |
| `SUBMISSIONS` | 投稿数据（`sub:<id>`） |
| `RATE_LIMIT` | 接口限流（按 IP + 时间窗口） |
| `STATS` | 访问 / 下载统计（可选，不绑定则统计自动跳过） |

> 说明：本项目的 KV 绑定**变量名**固定为 `USERS / SESSIONS / GAMES / SUBMISSIONS / RATE_LIMIT / STATS`，
> 与命名空间的显示名称可以不同，你新建时建议直接同名，避免混淆。
> 如果你已按题目文档提前创建了命名空间（USERS=2ffda9…、SESSIONS=bca14b…、GAMES=59e418…、SUBMISSIONS=2af687…、RATE_LIMIT=43268e…），直接使用即可，绑定变量名仍用上述名称。

### 3. 创建 Pages 项目并关联仓库

1. Cloudflare Dashboard → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**。
2. 选择 GitHub 并授权，选中刚创建的仓库。
3. 构建设置：
   - **Framework preset：None**
   - **Build command：留空**
   - **Build output directory：`/`**（或留空，默认为仓库根目录）
4. 点击 **Save and Deploy**，首次部署即完成。

### 4. 绑定 KV 到 Pages 项目

1. Pages 项目 → **Settings** → **Bindings** → **KV namespace bindings** → **Add binding**。
2. 依次添加 6 个绑定：
   - `USERS` → USERS 命名空间
   - `SESSIONS` → SESSIONS 命名空间
   - `GAMES` → GAMES 命名空间
   - `SUBMISSIONS` → SUBMISSIONS 命名空间
   - `RATE_LIMIT` → RATE_LIMIT 命名空间
   - `STATS` → STATS 命名空间（可选）
3. 保存后 **重新部署**（Deployments → 重跑最新一次部署），使绑定生效。

### 5. 环境变量配置

Pages 项目 → **Settings** → **Environment variables** → **Add variable**（Production 环境）：

| 变量名 | 说明 |
| --- | --- |
| `ADMIN_USERNAME` | 管理员用户名，默认 `admin` |
| `ADMIN_PASSWORD_HASH` | 管理员密码哈希（必配，见下方「管理员账号初始化」） |
| `UMAMI_WEBSITE_ID` | umami 统计站点 ID（可选） |
| `UMAMI_HOST` | umami 服务地址（可选） |

> 注意：`ADMIN_PASSWORD_HASH` 是敏感值，仅存在于 Cloudflare 环境变量中，
> 不会写入仓库 / 前端代码。修改后需重新部署。

### 6. 自定义域名（可选）

Pages 项目 → **Custom domains** → **Add custom domain**，按提示添加并完成 DNS 解析即可。

## 四、管理员账号初始化

> 方式 A（推荐，纯 Web 端）：

1. 在任意现代浏览器控制台（F12）执行以下代码，得到哈希值：
   ```js
   (async () => {
     const pwd = '你的管理员密码'; // 改成强密码
     const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('hjymanage-admin:' + pwd));
     console.log([...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join(''));
   })()
   ```
2. 把输出的 64 位十六进制字符串填入环境变量 `ADMIN_PASSWORD_HASH`。
3. 登录路径：`https://<你的域名>/hjymanage`，用户名填 `ADMIN_USERNAME`（默认 `admin`），密码为你刚才设置的密码。

> 方式 B（本地 Node，可选）：

```bash
npm install
npm run hash-password
```
脚本会打印管理员用户名、初始密码、`ADMIN_PASSWORD_HASH` 值，以及一个示例普通用户（可直接写入 KV 进行演示）。

> 方式 C：如果希望把管理员做成普通用户记录（显示在用户管理列表中），
> 可在 KV `USERS` 中手动添加键 `user:<id>`，值为包含
> `{"id":"<id>","username":"admin","email":"admin@example.com","salt":"<随机>","passwordHash":"<sha256(salt:password)>","status":"active","role":"admin"}` 的 JSON，
> 同时添加键 `login:admin` 指向同一 JSON。后台登录接口同时支持环境变量与 KV 用户两种校验。

## 五、初始数据

### 游戏数据写入 KV（两种方式任选）

- 方式 1（推荐，纯 Web 端）：把 `scripts/seed-games.js` 内容粘贴到
  Cloudflare Dashboard → **Workers & Pages** → **Create Worker** 中，
  Worker 设置里绑定 `GAMES` 命名空间（变量名 `GAMES`），并设置环境变量 `SEED_TOKEN`（任意字符串），
  部署后访问 `https://<worker域名>/?seed=<SEED_TOKEN>` 即可写入示例游戏。
- 方式 2：在 KV `GAMES` 中手动添加键 `game:<id>`，值为下面的 JSON（替换 id 与字段）
  ```json
  {
    "id": "demo1",
    "name": "示例游戏",
    "image": "https://example.com/cover.jpg",
    "producer": "示例厂商",
    "author": "示例移植作者",
    "zzauthor": "",
    "download": "https://example.com/download",
    "password": "abcd",
    "description": "示例简介",
    "status": "approved",
    "createdAt": 1700000000000,
    "updatedAt": 1700000000000
  }
  ```
  同时添加键 `index:demo1`（值为 `1`）。

> 前台游戏接口只展示 `status === "approved"` 的游戏；投稿审核通过后会自动写入 GAMES。

### 示例普通用户（可选）

运行 `npm run hash-password` 后会打印 demo 用户（demo / Demo123456）的 salt 与 passwordHash，
按上述「方式 C」的 JSON 结构写入 KV 即可直接体验登录与投稿。

## 六、Pages Functions 说明

- `functions/api/*` 由 Cloudflare Pages 自动映射为 `/api/*` 路由。
- 所有接口返回统一 JSON：`{ "ok": true, "data": … }` 或 `{ "ok": false, "code": …, "message": … }`。
- 接口鉴权：
  - 公开只读：`GET /api/games`（支持 `?q=` 搜索）、`GET /api/games/:id`、`GET /api/site`
  - 用户登录：`POST /api/auth/register`、`POST /api/auth/login`、`POST /api/auth/logout`、`GET /api/auth/me`
  - 用户写入：`POST /api/submissions`（需 `Authorization: Bearer <用户token>`）
  - 管理员：`POST /api/admin/auth`、`GET /api/admin/session`、`GET /api/admin/stats`
  - 管理员数据接口（均需管理员 token）：`/api/admin/games`、`/api/admin/games/:id`、
    `/api/admin/submissions`、`/api/admin/submissions/:id`（`?action=approve|reject`）、
    `/api/admin/users`、`/api/admin/users/:id`
- 本地开发（可选）：安装 wrangler 后运行 `npx wrangler pages dev`（需要本地绑定 KV，详见 Cloudflare 文档）。

## 七、安全说明

- 密码使用「随机盐 + SHA-256」加盐哈希存储，不保存明文，不回传前端。
- 用户会话与管理员会话分别存储于 `SESSIONS`，均有过期时间（用户 7 天 / 管理员 12 小时）。
- 注册 / 登录 / 投稿接口带 IP 频率限制（RATE_LIMIT，每 60 秒 30 次）。
- 所有输入均在服务端清理（去 HTML 标签、限制长度、校验 URL 协议），前端亦做转义输出，防 XSS / 注入。
- 敏感配置（管理员哈希、umami 信息）只存在于环境变量，不写入仓库。
- 后台路径 `/hjymanage` 不在前台导航暴露；普通用户 Token 无法访问后台接口。

## 八、日常维护

- 发游戏：登录 `/hjymanage` → 游戏管理 → 新增游戏（或审核通过投稿）。
- 管理用户：用户管理 → 禁用 / 启用。
- 改友链：直接编辑 `data/friends.json`（前台会优先读取该文件，其次使用内嵌数据）。
- 看统计：后台「访问统计」标签页（需绑定 STATS）。

## 九、常见问题

- **游戏库一直加载失败**：检查 GAMES KV 是否已绑定；检查 `_redirects` 是否把 `/api/*` 正确保留（根目录 `_redirects` 内容为 `/api/* 200`，不要删除）。
- **登录后投稿仍提示未登录**：确认 `SESSIONS` 已绑定；确认代码部署的是最新版本。
- **后台登录提示账号或密码错误**：检查 `ADMIN_PASSWORD_HASH` 是否已配置并重新部署；确认用户名与 `ADMIN_USERNAME` 一致。
- **图片不显示**：封面图为外链，若源站有防盗链可自行替换 image 字段；站内已设置 `referrerpolicy="no-referrer"`。