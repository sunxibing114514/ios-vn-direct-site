# KV 配置说明

本项目的 Cloudflare KV 命名空间（绑定变量名固定，勿改）：

| 绑定变量名 | 建议命名空间名 | 用途 | 键格式 |
| --- | --- | --- | --- |
| `USERS` | USERS | 用户账号 | `user:<16位hex id>`、`login:<用户名小写>`、`email:<邮箱小写>` |
| `SESSIONS` | SESSIONS | 登录会话 | `session:<64位hex token>`（带 TTL 自动过期） |
| `GAMES` | GAMES | 游戏数据 | `game:<id>`、`index:<id>`、`stamp:latest` |
| `SUBMISSIONS` | SUBMISSIONS | 投稿数据 | `sub:<id>`、`index:<id>` |
| `RATE_LIMIT` | RATE_LIMIT | 接口限流 | `login:<ip>:<窗口>` 等，TTL 120 秒 |
| `STATS` | STATS | 访问 / 下载统计（可选） | `d:page:home:<日期>`、`t:page:home`、`r:...` |

## 用户 JSON 结构

```json
{
  "id": "16位hex",
  "username": "用户名",
  "email": "user@example.com",
  "salt": "16位hex随机盐",
  "passwordHash": "sha256(salt:明文密码) 64位hex",
  "status": "active",
  "role": "user",
  "createdAt": 1700000000000,
  "lastLoginAt": 0
}
```

- 添加用户时需同时写 `user:<id>` 与 `login:<用户名小写>` 两个键（内容相同）。
- 邮箱键 `email:<邮箱>` 可选（登录时若输入包含 @ 会先按邮箱查，再按用户名查）。
- `status`：`active` / `disabled`；`role`：`user` / `admin`。

## 游戏 JSON 结构

```json
{
  "id": "唯一id",
  "name": "游戏名称",
  "image": "封面图直链",
  "producer": "生产商",
  "author": "移植作者",
  "zzauthor": "直装作者(选填)",
  "download": "下载链接",
  "password": "提取码(选填)",
  "description": "简介",
  "status": "approved",
  "source": "admin | submission | seed",
  "createdAt": 1700000000000,
  "updatedAt": 1700000000000
}
```

- 同时写 `index:<id>`（值 `1`）以便后台列表识别。
- `stamp:latest`：写任意时间戳，用于版本变更标识（前端可选轮询）。

## 投稿 JSON 结构

```json
{
  "id": "唯一id",
  "name": "游戏名称",
  "image": "封面图",
  "producer": "生产商",
  "author": "移植作者",
  "zzauthor": "直装作者(选填)",
  "download": "下载链接",
  "password": "提取码(选填)",
  "description": "简介",
  "status": "pending | approved | rejected",
  "submitterId": "提交者用户id",
  "submitterName": "提交者用户名",
  "submitterEmail": "提交者邮箱",
  "submittedAt": 1700000000000,
  "reviewedAt": 0,
  "reviewedBy": ""
}
```

- 同时写 `index:<id>`（值 `1`）。

## 会话说明

- 键 `session:<token>`，值为 JSON：`{ "token": "...", "userId": "...", "role": "user|admin", "createdAt": ..., "expiresAt": ... }`。
- 用户会话 TTL 7 天，管理员会话 TTL 12 小时，由代码写入时设置 `expirationTtl`。
- 普通用户与管理员会话相互隔离（role 字段区分），后台接口只接受 `role: admin` 的会话。

## 统计键说明（STATS 命名空间，可选）

- `d:page:home:<YYYY-MM-DD>` / `d:download:home:<YYYY-MM-DD>`：每日计数
- `t:page:home` / `t:download:home`：累计计数
- `r:page:home`：最近 200 条访问记录（含时间与 IP 哈希）
- 全部键由 `/api/stats` 自动写入；前台首页每访问一次 +1，每次点击下载 +1。
- 若不绑定 STATS，统计接口自动跳过写入，不影响其他功能。