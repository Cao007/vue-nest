# 接口文档

后端基于 `@nestjs/swagger` 统一产出 OpenAPI 3 文档，所有接口以 `/api` 为全局前缀（由 `API_PREFIX` 控制）。

| 入口         | 地址                                                          |
| ------------ | ------------------------------------------------------------- |
| Swagger UI   | `http://127.0.0.1:3000/api/docs`（需 `SWAGGER_ENABLED=true`） |
| OpenAPI JSON | `http://127.0.0.1:3000/api/docs-json`                         |
| 健康检查     | `GET /api/health`                                             |
| 仓库内快照   | [docs/openapi.json](./openapi.json)（由脚本生成，勿手动编辑） |

## 统一响应与错误码

除文件下载等特殊端点外，接口统一返回：

```json
{ "code": 0, "message": "ok", "data": {}, "timestamp": 1730000000000 }
```

| 业务码        | 含义                    |
| ------------- | ----------------------- |
| 0             | 成功                    |
| 10000 / 10001 | 参数错误 / 参数校验失败 |
| 10100 / 10101 | 未登录 / token 过期     |
| 10102         | 验证码错误或过期        |
| 10300         | 已登录但无权限          |
| 10400 / 10409 | 资源不存在 / 冲突       |
| 10429         | 请求过于频繁（限流）    |
| 10500 / 10503 | 服务器异常 / 业务失败   |

错误码定义在 `packages/shared/src/index.ts`，前后端共用。Swagger 中的响应模型对应 `data` 部分。

## 认证流程

1. 需要图形验证码时先调用 `GET /auth/captcha`（`CAPTCHA_ENABLED` 控制是否开启）。
2. `POST /auth/login` 登录，拿到 `accessToken` 与 `refreshToken`。
3. 后续请求携带 `Authorization: Bearer <accessToken>`。
4. `accessToken` 过期后调用 `POST /auth/refresh` 静默刷新；`POST /auth/logout` 注销并删除 Redis 会话。
5. 未登录访问返回 HTTP 401；已登录但无权限返回 HTTP 403（业务码 10300）。

## 内置接口一览

前缀均为 `/api`：

| 模块   | 主要接口                                                                                                                                                                                            |
| ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 健康   | `GET /health`                                                                                                                                                                                       |
| 认证   | `GET /auth/captcha`、`POST /auth/login`、`POST /auth/refresh`、`POST /auth/logout`、`GET/PUT /auth/profile`、`PUT /auth/password`                                                                   |
| 用户   | `GET/POST /system/users`、`GET/PUT/DELETE /system/users/:id`、`PUT /system/users/:id/password`、`PUT /system/users/:id/roles`                                                                       |
| 角色   | `GET/POST /system/roles`、`GET /system/roles/all`、`PUT/DELETE /system/roles/:id`、`GET/PUT /system/roles/:id/menus`                                                                                |
| 菜单   | `GET /system/menus`、`GET /system/menus/tree`、`POST /system/menus`、`PUT/DELETE /system/menus/:id`                                                                                                 |
| 字典   | `GET/POST /system/dict/types`、`GET /system/dict/types/all`、`PUT/DELETE /system/dict/types/:id`、`GET/POST /system/dict/items`、`PUT/DELETE /system/dict/items/:id`、`GET /system/dict/data/:code` |
| 参数   | `GET/POST /system/configs`、`GET /system/configs/value/:key`、`PUT/DELETE /system/configs/:id`                                                                                                      |
| 日志   | `GET/DELETE /system/logs/operations`、`GET/DELETE /system/logs/logins`                                                                                                                              |
| 文件   | `POST /system/files/upload`（multipart，字段名 `file`）                                                                                                                                             |
| 任务   | `GET/POST /system/jobs`、`GET /system/jobs/handlers`、`PUT/DELETE /system/jobs/:id`、`PUT /system/jobs/:id/status`、`POST /system/jobs/:id/run`                                                     |
| 仪表盘 | `GET /dashboard/overview`、`GET /dashboard/login-trend`、`GET /dashboard/recent-logins`、`GET /dashboard/recent-operations`                                                                         |

完整的请求/响应模型见 Swagger 或 `docs/openapi.json`。

## OpenAPI 导出与 Apifox 同步

Apifox 通过「导入 OpenAPI」接管接口管理，避免前后端各自维护一份接口定义。

```bash
pnpm db:up          # 1. 起依赖
pnpm dev:server     # 2. 起后端（.env 中 SWAGGER_ENABLED=true）
pnpm openapi:export # 3. 导出 docs/openapi.json（另开终端执行）
```

脚本从 `http://127.0.0.1:3000/api/docs-json` 拉取并格式化，输出形如 `已导出 57 个接口 -> docs/openapi.json`；可用 `API_BASE`、`API_PREFIX`、`OUT_FILE` 覆盖默认值。

在 Apifox 中二选一：

| 方式                | 操作                                                                                           | 适用场景                                 |
| ------------------- | ---------------------------------------------------------------------------------------------- | ---------------------------------------- |
| URL 导入 + 定时同步 | 项目 → 导入数据 → OpenAPI/Swagger → 填 `http://127.0.0.1:3000/api/docs-json`，开启「定时同步」 | 日常开发，接口改动自动回流               |
| 文件导入            | 导入数据 → 上传仓库中的 `docs/openapi.json`                                                    | 团队成员本地没起服务、或需要评审接口快照 |

导入后补充以下配置即可直接调试：

1. **环境**：新建「本地」环境，前置 URL 填 `http://127.0.0.1:3000`（文档路径已含 `/api` 前缀）。
2. **鉴权**：先调用 `POST /api/auth/login` 拿到 `accessToken`，在「目录 → 认证」选 Bearer Token 并引用环境变量 `{{accessToken}}`；刷新 Token 走 `POST /api/auth/refresh`。
3. **响应断言**：所有接口都包在 `{ code, message, data, timestamp }` 里，`code = 0` 才算成功。

> 接口定义以代码为准：修改 DTO 或 Controller 后重新执行 `pnpm openapi:export` 再导入，不要直接在 Apifox 里手改接口，也不要在仓库中手工编辑 `docs/openapi.json`，否则下次同步会被覆盖。`docs/openapi.json` 已加入 `.prettierignore`，以保持与导出内容一致。
