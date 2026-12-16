# 通用中后台全栈脚手架

一套可以直接承载业务的通用中后台基础工程：后端提供认证、RBAC 权限、字典、参数、日志、文件、定时任务等通用能力，前端提供布局、动态路由、权限指令、请求封装与系统管理页面。业务方向无关，新增模块只需按既有分层复制。

## 技术栈

| 层   | 选型                                                                                   |
| ---- | -------------------------------------------------------------------------------------- |
| 前端 | Vue 3.5、Element Plus、Vite 7、Pinia、Vue Router、vue-i18n、TypeScript、Axios、ECharts |
| 后端 | NestJS 11、TypeORM 0.3、MySQL 8、Redis 7、BullMQ、JWT（双 Token）                      |
| 存储 | 本地磁盘 / S3 兼容对象存储（RustFS、MinIO、阿里云 OSS），`@aws-sdk/client-s3`          |
| 工程 | pnpm workspace（monorepo）、Docker Compose、Swagger                                    |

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
│           ├── locales        # i18n 语言包与菜单标题映射
│           ├── router         # 静态路由 + 菜单驱动动态路由
│           ├── store          # user/permission/app/dict/tagsView
│           ├── styles         # 全局样式（index.scss + variables.scss）
│           ├── utils          # token/格式化/树工具
│           └── views          # 登录、仪表盘、系统管理、日志、个人中心
├── packages
│   └── shared                 # 前后端共享类型与常量（响应结构、错误码、分页）
├── docker-compose.yml         # MySQL + Redis + RustFS（对象存储）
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

# 2. 启动 MySQL、Redis 与 RustFS（首次会拉取镜像）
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
- RustFS 控制台：http://127.0.0.1:9001（账号 `rustfsadmin` / `admin123456`）

### 默认账号

| 账号  | 密码         | 角色        | 说明                               |
| ----- | ------------ | ----------- | ---------------------------------- |
| admin | Admin@123456 | super_admin | 超级管理员，拥有全部权限           |
| demo  | Demo@123456  | common      | 仅首页与个人中心，用于验证权限隔离 |

> 账号密码可在 `apps/server/.env` 中通过 `SEED_ADMIN_PASSWORD` / `SEED_DEMO_PASSWORD` 覆盖；生产环境务必修改并关闭验证码以外的默认项。

### 配置环境变量

```bash
cp apps/server/.env.example apps/server/.env   # 首次克隆必做，.env 不入库
```

关键项（`apps/server/.env`）：

| 变量                                               | 说明                                                   |
| -------------------------------------------------- | ------------------------------------------------------ |
| `DB_*`                                             | MySQL 连接；`DB_SYNCHRONIZE=true` 仅用于开发期自动建表 |
| `REDIS_*`                                          | Redis 连接，会话/验证码/缓存/队列共用                  |
| `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET`         | 两套密钥必须不同，生产环境务必替换                     |
| `JWT_ACCESS_EXPIRES_IN` / `JWT_REFRESH_EXPIRES_IN` | 支持 `2h`、`7d` 等写法                                 |
| `CAPTCHA_ENABLED`                                  | 是否开启登录图形验证码                                 |
| `STORAGE_TYPE`                                     | `local` 本地磁盘 / `oss` 对象存储（默认对接 RustFS）   |
| `OSS_*`                                            | 对象存储连接：endpoint/bucket/密钥、公读策略、访问域名 |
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
- **文件上传**：`StorageService` 统一校验大小与扩展名，再交给 `StorageAdapter` 实现——`local` 写本地磁盘并由静态中间件提供访问，`oss` 走 S3 协议（RustFS / MinIO / 云 OSS），首次上传自动建 bucket。新增存储只需再实现一个适配器，业务代码不变。

### 前端

```
登录 → 保存双 token → 拉取 /auth/profile（用户 + 权限码 + 菜单树）
 → 菜单树生成动态路由挂载到 Layout → 侧边栏由菜单树渲染
 → 按钮级权限使用 v-perms 指令
```

- 后端菜单的 `component` 字段对应 `src/views` 下的相对路径（如 `system/user/index`），由 `import.meta.glob` 解析。
- 请求统一走 `src/api/request.ts`：自动附加 Bearer token；401 时用 refreshToken 静默刷新并重放请求（并发请求共享一次刷新）；刷新失败跳转登录。
- 统一响应解包：调用方直接拿到 `data`，失败由拦截器统一提示。
- **国际化**：基于 `vue-i18n` 内置简体中文（`zh-CN`）与英文（`en-US`），语言偏好存入 `localStorage` 的 `app_locale`，首次访问按浏览器语言自动选择。顶栏与登录页可随时切换，切换后 Element Plus 组件、dayjs、页面标题、表格列标题、侧边栏/面包屑/页签菜单名同步生效；后端返回的菜单仍以中文 `name` 作为兜底，内置菜单通过 `src/locales/menu.ts` 的 `path → i18n key` 映射翻译。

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

## 接口文档与 Apifox 同步

后端用 `@nestjs/swagger` 统一产出 OpenAPI 3 文档，Apifox 通过「导入 OpenAPI」接管接口管理，避免前后端各自维护一份接口定义。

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

导入后补充两项配置即可直接调试：

1. **环境**：新建「本地」环境，前置 URL 填 `http://127.0.0.1:3000`（文档路径已含 `/api` 前缀）。
2. **鉴权**：先调 `POST /api/auth/login` 拿到 `accessToken`，在「目录 → 认证」选 Bearer Token 并引用环境变量 `{{accessToken}}`；刷新 Token 走 `POST /api/auth/refresh`。
3. **响应断言**：所有接口都包在 `{ code, message, data, timestamp }` 里，`code = 0` 才算成功；Swagger 中的响应模型对应 `data` 部分。

> 接口定义以代码为准：改了 DTO 或 Controller 后重新执行 `pnpm openapi:export` 再导入，不要直接在 Apifox 里手改接口，否则下次同步会被覆盖。

## 生产部署要点

1. `DB_SYNCHRONIZE=false`，表结构由 TypeORM 迁移管理（见下节）。
2. 替换 JWT 密钥、数据库与 Redis 密码，关闭 `SWAGGER_ENABLED`。
3. 前端 `pnpm --filter @admin/web build` 产物在 `apps/web/dist`，history 路由需要 Web 服务器把未匹配路径回退到 `index.html`；`/api` 与 `/uploads` 反向代理到后端。
4. 对象存储：生产环境把 `STORAGE_TYPE` 切到 `oss`，替换 `OSS_ACCESS_KEY` / `OSS_SECRET_KEY`，并设 `OSS_PUBLIC_READ=false`，改用 CDN 域名（`OSS_PUBLIC_URL`）或私有读 + 预签名访问；RustFS 多节点与 TLS 配置见官方文档。
5. 密码散列使用 Node 内置 scrypt，无需额外原生依赖。

### 数据库迁移

```bash
pnpm --filter @admin/server build        # CLI 读 dist，改完实体必须先构建
pnpm --filter @admin/server migration:run
pnpm --filter @admin/server migration:show
pnpm --filter @admin/server migration:revert
pnpm --filter @admin/server migration:generate src/database/migrations/AddXxx
```

- 初始迁移 `InitSchema` 由空库生成，覆盖全部 11 张业务表；迁移后 `migration:generate` 应提示无差异。
- `migrationsRun` 保持关闭，迁移统一由 CLI 或容器入口执行，避免多实例启动时并发跑迁移。
- `pnpm seed` 只在 `DB_SYNCHRONIZE=true` 时自动补表，生产环境不会改结构。

### Docker Compose 部署

仓库提供一体化生产编排，镜像内含 Node 运行环境与 Nginx，MySQL/Redis/RustFS 均不对外暴露端口：

```bash
cp deploy/.env.prod.example deploy/.env.prod   # 替换所有 CHANGE_ME_*（密钥、密码、公网域名）
bash scripts/deploy.sh                          # 等价于 pnpm prod:up，含前置校验
pnpm prod:logs / pnpm prod:down                 # 看日志 / 停止（保留数据卷）
```

| 文件                                               | 作用                                                             |
| -------------------------------------------------- | ---------------------------------------------------------------- |
| [apps/server/Dockerfile](apps/server/Dockerfile)   | 两阶段构建；运行时仅装生产依赖，非 root 运行，入口先跑迁移再启动 |
| [apps/web/Dockerfile](apps/web/Dockerfile)         | 构建前端产物，交给 `nginx:alpine` 托管                           |
| [deploy/nginx.conf](deploy/nginx.conf)             | SPA 回退、`/api` 与 `/uploads` 反向代理、静态资源长缓存、gzip    |
| [docker-compose.prod.yml](docker-compose.prod.yml) | server + web + MySQL + Redis + RustFS，含健康检查与命名卷        |

首次部署需初始化数据（迁移在容器启动时自动执行，种子数据需手动跑一次）：

```bash
docker compose -f docker-compose.prod.yml exec server node dist/database/seed.js
```

> 若 `STORAGE_TYPE=oss`，`OSS_ENDPOINT` 在集群内用 `http://rustfs:9000`，但 `OSS_PUBLIC_URL` 必须填浏览器可访问的公网域名或 CDN，否则前端拿到的图片地址是内部服务名。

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
| `pnpm openapi:export`               | 导出 OpenAPI 文档到 `docs/openapi.json`        |
| `pnpm smoke`                        | 接口冒烟（需后端已运行）                       |
| `pnpm db:up` / `pnpm db:down`       | 启停 MySQL 与 Redis                            |
| `pnpm prod:up` / `pnpm prod:down`   | 生产编排（Docker Compose）启停                 |
| `pnpm prod:logs`                    | 查看生产容器日志                               |

## 代码规范

- **ESLint**：根目录 [eslint.config.mjs](eslint.config.mjs) 为扁平配置统一入口，按环境区分规则——`apps/server`、`packages/shared` 使用 Node 全局变量，`apps/web` 使用浏览器全局变量并启用 `eslint-plugin-vue` + TypeScript 解析；`eslint-config-prettier` 关闭与格式化冲突的规则。
- **Prettier**：[.prettierrc.json](.prettierrc.json) 统一格式（单引号、分号、110 列宽、无尾逗号）；`.prettierignore` 排除构建产物、锁文件、上传目录与环境变量。
- **提交前**：执行 `pnpm check`（等价于 `pnpm lint && pnpm typecheck`）；CI 可追加 `pnpm format:check` 与 `pnpm build`。
- **编辑器**：安装 VS Code 的 ESLint、Prettier 扩展并开启保存时格式化，工作区规则会自动生效。

### 样式约定

- 全部样式使用 **SCSS**（组件 `<style scoped lang="scss">`，全局入口 `apps/web/src/styles/index.scss`），推荐 BEM 风格的 `&__element` / `&--modifier` 嵌套。
- **编译期常量**（媒体查询断点、字体栈、过渡时长）放在 `apps/web/src/styles/variables.scss`；组件内无需 import，[vite.config.ts](apps/web/vite.config.ts) 的 `css.preprocessorOptions.scss.additionalData` 会自动注入。
- **运行时可变量**（颜色、圆角、背景）用 CSS 自定义属性定义在 `index.scss` 的 `:root`，这样 Element Plus 暗色模式（`html.dark`）能实时生效——Sass 变量在编译期就被替换，无法换肤。
- 断点统一引用 `$breakpoint-sm/md/lg`，不要在组件里写死 `max-width` 数值。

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
- 多语言：前端已接入 `vue-i18n`（`zh-CN` / `en-US`），新增语言包可实现更多语言；后端错误消息与动态菜单表 `name` 目前仍为中文，如需全链路多语言，可扩展后端返回 `i18nKey` 并按 `Accept-Language` 翻译提示消息。
