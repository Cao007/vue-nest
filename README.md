# 通用中后台全栈脚手架

一套可以直接承载业务的通用中后台基础工程：后端提供认证、RBAC 权限、字典、参数、日志、文件、定时任务等通用能力，前端提供布局、动态路由、权限指令、请求封装与系统管理页面。业务方向无关，新增模块只需按既有分层复制。

## 技术栈

| 层   | 选型                                                                         |
| ---- | ---------------------------------------------------------------------------- |
| 前端 | Vue 3.5、Element Plus、Vite 7、Pinia、Vue Router、TypeScript、Axios、ECharts |
| 后端 | NestJS 11、TypeORM 0.3、MySQL 8、Redis 7、BullMQ、JWT（双 Token）            |
| 工程 | pnpm workspace（monorepo）、Docker Compose、Swagger                          |

## 目录结构

```
.
├── apps
│   ├── server                 # NestJS 后端
│   │   └── src
│   │       ├── common         # 装饰器/守卫/拦截器/异常/分页/工具
│   │       ├── config         # 环境变量 -> 结构化配置
│   │       ├── database       # 独立数据源 + 初始化脚本（seed）
│   │       ├── modules        # 业务模块（auth/user/role/menu/dict/...）
│   │       ├── redis          # Redis 访问封装
│   │       ├── app.module.ts
│   │       └── main.ts
│   └── web                    # Vue3 前端
│       └── src
│           ├── api            # 接口封装（request 统一拦截）
│           ├── components     # Pagination、DictTag 等通用组件
│           ├── directives     # v-perms 按钮权限指令
│           ├── layout         # 侧边栏/顶栏/多页签/内容区
│           ├── router         # 静态路由 + 菜单驱动动态路由
│           ├── store          # user/permission/app/dict/tagsView
│           ├── styles         # 全局样式
│           ├── utils          # token/格式化/树工具
│           └── views          # 登录、仪表盘、系统管理、日志、个人中心
├── packages
│   └── shared                 # 前后端共享类型与常量（响应结构、错误码、分页）
├── docker-compose.yml         # MySQL + Redis
├── eslint.config.mjs          # ESLint 扁平配置（server / web 分环境）
├── .prettierrc.json           # Prettier 统一格式
├── .github/workflows/ci.yml   # CI 门禁（质量检查 + 接口冒烟）
├── scripts/ci-smoke.sh        # 可复用的接口冒烟脚本
└── pnpm-workspace.yaml
```

## 快速开始

前置：Node.js >= 20、pnpm >= 9、Docker。

```bash
# 1. 安装依赖
pnpm install

# 2. 启动 MySQL 与 Redis（首次会拉取镜像）
pnpm db:up

# 3. 初始化表结构与基础数据（管理员、角色、菜单、字典、参数、示例任务）
pnpm seed

# 4. 同时启动前后端
pnpm dev
```

- 前端：http://localhost:5173
- 后端：http://127.0.0.1:3000/api
- 接口文档（Swagger）：http://127.0.0.1:3000/api/docs
- 健康检查：http://127.0.0.1:3000/api/health

### 默认账号

| 账号  | 密码         | 角色        | 说明                               |
| ----- | ------------ | ----------- | ---------------------------------- |
| admin | Admin@123456 | super_admin | 超级管理员，拥有全部权限           |
| demo  | Demo@123456  | common      | 仅首页与个人中心，用于验证权限隔离 |

> 账号密码可在 `apps/server/.env` 中通过 `SEED_ADMIN_PASSWORD` / `SEED_DEMO_PASSWORD` 覆盖；生产环境务必修改并关闭验证码以外的默认项。

### 配置环境变量

```bash
cp apps/server/.env.example apps/server/.env   # 仓库已附带开发用 .env
```

关键项（`apps/server/.env`）：

| 变量                                               | 说明                                                   |
| -------------------------------------------------- | ------------------------------------------------------ |
| `DB_*`                                             | MySQL 连接；`DB_SYNCHRONIZE=true` 仅用于开发期自动建表 |
| `REDIS_*`                                          | Redis 连接，会话/验证码/缓存/队列共用                  |
| `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET`         | 两套密钥必须不同，生产环境务必替换                     |
| `JWT_ACCESS_EXPIRES_IN` / `JWT_REFRESH_EXPIRES_IN` | 支持 `2h`、`7d` 等写法                                 |
| `CAPTCHA_ENABLED`                                  | 是否开启登录图形验证码                                 |
| `STORAGE_TYPE`                                     | `local` 本地磁盘 / `oss` 对象存储适配层                |
| `SWAGGER_ENABLED`                                  | 是否暴露 Swagger 文档（建议生产关闭）                  |

## 架构与请求链路

### 后端

```
请求
 → JwtAuthGuard（全局：@Public 放行；校验 accessToken + Redis 会话）
 → PermissionGuard（全局：@Perms 声明的权限码，超管直通）
 → ValidationPipe（DTO 校验，错误转业务码 10001）
 → Controller → Service → Repository / Redis / Queue
 → TransformInterceptor（包装 { code, message, data, timestamp }）
 → AllExceptionsFilter（业务异常/HTTP 异常/数据库异常统一输出）
```

- **双 Token**：登录签发 accessToken（短）+ refreshToken（长），两者都绑定 Redis 中的 `sessionId`。退出登录或重置密码时删除会话，accessToken 立即失效，同时支持“单点登录 / 踢人下线”。
- **权限缓存**：用户权限快照按 `perm:user:{id}:v{version}` 缓存 5 分钟；角色/菜单/授权变更时自增 `perm:version`，旧缓存自然失效。
- **操作日志**：`@Log('模块', '动作')` 标注接口后，由全局拦截器异步落库，参数自动脱敏，失败请求同样记录。
- **定时任务**：任务定义存 `sys_job`，启动时注册为 CronJob，到点只负责入队（BullMQ），由 worker 执行，天然支持多实例；支持管理端手动触发。
- **文件上传**：`StorageService` + 适配器（`local` / `oss`），新增对象存储只需实现 `StorageAdapter`，业务代码不变。

### 前端

```
登录 → 保存双 token → 拉取 /auth/profile（用户 + 权限码 + 菜单树）
 → 菜单树生成动态路由挂载到 Layout → 侧边栏由菜单树渲染
 → 按钮级权限使用 v-perms 指令
```

- 后端菜单的 `component` 字段对应 `src/views` 下的相对路径（如 `system/user/index`），由 `import.meta.glob` 解析。
- 请求统一走 `src/api/request.ts`：自动附加 Bearer token；401 时用 refreshToken 静默刷新并重放请求（并发请求共享一次刷新）；刷新失败跳转登录。
- 统一响应解包：调用方直接拿到 `data`，失败由拦截器统一提示。

### 统一响应与错误码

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
| 10500 / 10503 | 服务器异常 / 业务失败   |

错误码定义在 `packages/shared/src/index.ts`，前后端共用。

## 新增一个业务模块的标准步骤

以「公告管理」为例：

1. **后端**：在 `apps/server/src/modules` 下新建 `notice`，按 `user` 模块的结构拆分 `entities / dto / service / controller / module`。
2. **注册**：把 `NoticeModule` 加入 `app.module.ts` 的 `imports`。
3. **权限码**：Controller 上使用 `@Perms('notice:notice:list')` 等；写操作加 `@Log('公告管理', '新增公告')`。
4. **菜单**：登录 admin，在「系统管理 → 菜单管理」新增目录/页面/按钮，页面组件填 `notice/index`，按钮填权限码；或直接修改 `apps/server/src/database/seed.ts` 后重置数据库。
5. **前端**：新建 `apps/web/src/views/notice/index.vue`，接口写到 `src/api/notice.ts`，按钮加 `v-perms`。
6. **授权**：在「角色管理 → 分配权限」勾选新菜单，重新登录即可看到。

> 前端不需要维护路由表：只要菜单配置的 `path` 与 `component` 正确，路由会在登录后自动挂载。

## 内置接口一览（前缀 /api）

| 模块   | 主要接口                                                                                                                      |
| ------ | ----------------------------------------------------------------------------------------------------------------------------- |
| 认证   | `POST /auth/login`、`POST /auth/refresh`、`POST /auth/logout`、`GET /auth/profile`、`PUT /auth/password`、`GET /auth/captcha` |
| 用户   | `GET/POST /system/users`、`PUT/DELETE /system/users/:id`、`PUT /system/users/:id/password`、`PUT /system/users/:id/roles`     |
| 角色   | `GET/POST /system/roles`、`GET /system/roles/all`、`GET/PUT /system/roles/:id/menus`                                          |
| 菜单   | `GET /system/menus`、`GET /system/menus/tree`、`POST/PUT/DELETE /system/menus`                                                |
| 字典   | `GET/POST /system/dict/types`、`GET /system/dict/items`、`GET /system/dict/data/:code`                                        |
| 参数   | `GET/POST /system/configs`、`GET /system/configs/value/:key`                                                                  |
| 日志   | `GET/DELETE /system/logs/operations`、`GET/DELETE /system/logs/logins`                                                        |
| 文件   | `POST /system/files/upload`（multipart，字段名 `file`）                                                                       |
| 任务   | `GET/POST /system/jobs`、`PUT /system/jobs/:id/status`、`POST /system/jobs/:id/run`、`GET /system/jobs/handlers`              |
| 仪表盘 | `GET /dashboard/overview`、`GET /dashboard/login-trend`、`GET /dashboard/recent-logins`                                       |

完整的请求/响应模型见 Swagger。

## 生产部署要点

1. `DB_SYNCHRONIZE=false`，改用迁移：`data-source.ts` 已预留 `migrations` 目录接入位置。
2. 替换 JWT 密钥、数据库与 Redis 密码，关闭 `SWAGGER_ENABLED`。
3. 前端 `pnpm --filter @admin/web build` 产物在 `apps/web/dist`，history 路由需要 Web 服务器把未匹配路径回退到 `index.html`；`/api` 与 `/uploads` 反向代理到后端。
4. `STORAGE_TYPE=oss` 前先实现 `OssStorageAdapter`，否则上传会明确报错提示。
5. 密码散列使用 Node 内置 scrypt，无需额外原生依赖。

## 常用脚本

| 命令                                | 说明                                           |
| ----------------------------------- | ---------------------------------------------- |
| `pnpm dev`                          | 并行启动前后端                                 |
| `pnpm dev:web` / `pnpm dev:server`  | 单独启动前端 / 后端                            |
| `pnpm build`                        | 按依赖顺序构建 shared → server → web           |
| `pnpm typecheck`                    | 全量类型检查                                   |
| `pnpm lint` / `pnpm lint:fix`       | ESLint 检查 / 自动修复                         |
| `pnpm format` / `pnpm format:check` | Prettier 格式化 / 校验格式                     |
| `pnpm check`                        | 提交前门禁：lint + typecheck                   |
| `pnpm seed`                         | 初始化表结构与基础数据（幂等，已有数据会跳过） |
| `pnpm db:up` / `pnpm db:down`       | 启停 MySQL 与 Redis                            |

## 代码规范

- **ESLint**：根目录 [eslint.config.mjs](eslint.config.mjs) 为扁平配置统一入口，按环境区分规则——`apps/server`、`packages/shared` 使用 Node 全局变量，`apps/web` 使用浏览器全局变量并启用 `eslint-plugin-vue` + TypeScript 解析；`eslint-config-prettier` 关闭与格式化冲突的规则。
- **Prettier**：[.prettierrc.json](.prettierrc.json) 统一格式（单引号、分号、110 列宽、无尾逗号）；`.prettierignore` 排除构建产物、锁文件、上传目录与环境变量。
- **提交前**：执行 `pnpm check`（等价于 `pnpm lint && pnpm typecheck`）；CI 可追加 `pnpm format:check` 与 `pnpm build`。
- **编辑器**：安装 VS Code 的 ESLint、Prettier 扩展并开启保存时格式化，工作区规则会自动生效。

## CI 门禁

仓库内置 [.github/workflows/ci.yml](.github/workflows/ci.yml)，在 push / PR 到 `main`、`master`、`develop` 时触发，也支持手动 `workflow_dispatch`：

| Job         | 内容                                                                                          |
| ----------- | --------------------------------------------------------------------------------------------- |
| `quality`   | `pnpm install --frozen-lockfile` → ESLint → Prettier 格式校验 → typecheck → 全量构建          |
| `api-smoke` | 启动 MySQL 8 / Redis 7 服务容器 → 构建后端 → `pnpm seed` 初始化 → 启动服务 → 执行接口冒烟脚本 |

`api-smoke` 使用的 [scripts/ci-smoke.sh](scripts/ci-smoke.sh) 覆盖：健康检查、管理员登录与权限快照、用户列表、字典读取、新增/删除用户、未登录 401 与 demo 账号 403、定时任务入队、操作日志落库。

- 本地复现：`pnpm db:up && pnpm seed`，以 `CAPTCHA_ENABLED=false pnpm dev:server` 启动后端，再执行 `pnpm smoke`（默认请求 `http://127.0.0.1:3000/api`，可用 `API_BASE` 覆盖）。
- CI 使用独立的 test 环境变量（JWT 密钥、数据库口令均为测试占位），不依赖仓库中的 `.env`。
- 流水线失败时会自动输出后端日志与 MySQL 表清单，便于定位；同分支新提交会取消上一次未完成的运行。

## 已知扩展点

- 页面缓存：`AppMain.vue` 已预留 keep-alive 接入位置，菜单的 `keepAlive` 字段已持久化。
- 数据权限：当前为菜单/按钮级 RBAC，如需部门数据范围，可在 `PermissionService` 中加入数据范围快照并在 Service 层拼接查询条件。
- 多语言：菜单名、文案目前为中文，接入 i18n 后可由菜单的 `name` 字段改为 `i18nKey`。
