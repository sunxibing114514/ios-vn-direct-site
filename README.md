# iOS-Gal-Install-Site v1.0 Final

## 已检查与修复
- 顶部桌面导航：首页、游戏、投稿、友链、登录/注册保持同一行。
- 移动端导航允许横向滚动，不会把导航项目强制换成纵向菜单。
- 注册密码规则统一为 8–72 位，并要求至少一个英文字母和一个数字。
- `Sbc114514` 为 9 位，符合规则，可以注册。
- 后端邮箱格式校验同步增强。
- 普通用户与管理员 Session 使用不同 Cookie 名称和 KV key 前缀。
- 密码使用 Web Crypto PBKDF2 + salt。
- 投稿与管理写接口均在服务端重新鉴权。

## Cloudflare Pages
Build command 留空，Build output directory 为 `public`。

## KV bindings
在 Pages → Settings → Functions → Bindings 绑定：
- USERS
- SESSIONS
- GAMES
- SUBMISSIONS
- RATE_LIMIT

## Secrets
设置：
- ADMIN_USERNAME
- ADMIN_PASSWORD

不要将管理员密码提交到 GitHub。

## 后台
`/hjymanage/`

## 重要说明
请在首次正式上线前为生产环境设置强管理员密码，并在 Cloudflare Dashboard 检查 Functions 的 KV binding 是否全部正确。
