# iOS-Gal-Install-Site

纯前端 iOS 视觉小说直装站：Cloudflare Pages + Pages Functions + KV。

## 1. GitHub
把整个项目上传到 GitHub，保持 `public` 与 `functions` 位于仓库根目录。

## 2. Cloudflare Pages
Dashboard → Workers & Pages → Create → Pages → Connect to Git。
Framework preset 选择 None；Build command 留空；Build output directory 填 `public`。

## 3. KV
创建以下 5 个 KV Namespace，然后在 Pages → Settings → Functions → Bindings 中绑定，变量名必须完全一致：
- USERS
- SESSIONS
- GAMES
- SUBMISSIONS
- RATE_LIMIT

你提供的 namespace ID：
- USERS: `2ffda9da5a35470089aef83664ebfda3`
- SESSIONS: `bca14b317932412fbe85aca29a5c9998`
- GAMES: `59e418ca80fa48c093f974b1012afb35`
- SUBMISSIONS: `2af68790222c4385a1810034fd099694`
- RATE_LIMIT: `43268ec4740d494c92be24f77fb3c700`

## 4. 管理员
管理员不使用普通用户表的 role 来登录后台，而使用 Pages Secret：
- `ADMIN_USERNAME`
- `ADMIN_PASSWORD`

建议使用高强度随机密码。后台地址：`/hjymanage/`。

## 5. Umami
在 `public/assets/js/app.js` 的配置区填写 Umami 网站 ID；或者直接把 Umami 官方 script 放入页面 head。资源跳转统计使用 `/api/stats/click`，页面统计由 Umami 负责。

## 6. 数据模型
GAMES 使用 KV key `game:<id>`，另有 `games:index` 保存 ID 数组。
USERS 使用 `user:<id>`、`user:username:<normalized>`、`user:email:<normalized>`。
SESSIONS 使用 `session:<token>`。
SUBMISSIONS 使用 `submission:<id>`，另有 `submissions:index`。
RATE_LIMIT 使用 IP + action key。

## 7. 首次使用
第一次管理员进入后台后，在“游戏管理”新增游戏。投稿审核通过后会自动写入游戏库。
普通用户注册后即可投稿；游客仍可浏览、搜索、复制提取码和下载。

## 8. 安全
密码使用 Web Crypto PBKDF2 + 随机 salt；Session 使用 HttpOnly、Secure、SameSite=Lax Cookie。敏感值只读取 Cloudflare Secrets，不写入前端。所有管理与投稿写接口均在 Functions 端重新鉴权。

## 9. 注意
下载地址本身属于公开资源链接，因此无法通过本站 KV 对第三方下载服务器实施访问控制。若资源提供方支持防盗链/签名 URL，应在资源侧配置。
