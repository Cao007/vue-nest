# 开发指南

本文覆盖本地环境搭建、环境变量、常用脚本、开发约定、测试与 CI。架构分层与模块扩展步骤见 [架构设计](./architecture.md)，各业务模块的实现流程见 [模块实现文档](./modules/index.md)，接口管理见 [接口文档](./api.md)，上线流程见 [部署运维](./deployment.md)。

## 环境要求

- Node.js >= 20、pnpm >= 9、Docker（含 Compose v2）
- 推荐安装 VS Code 的 ESLint、Prettier 扩展并开启保存时格式化

## 首次启动

```bash
# 1. 安装依赖
pnpm install

# 2. 准备后端环境变量（.env 不入库，首次克隆必做）
cp apps/server/.env.example apps/server/.env

# 3. 启动 MySQL、Redis 与 RustFS（首次会拉取镜像）
pnpm db:up

# 4. 初始化表结构与基础数据（管理员、角色、菜单、字典、参数、示例任务）
pnpm seed

# 5. 并行启动前后端
pnpm dev
```

| 入口          | 地址                                                             |
| ------------- | ---------------------------------------------------------------- |
| 前端          | `http://localhost:5173`                                          |
| 文档站        | `http://localhost:5174`（`pnpm docs:dev`，与前端端口错开）       |
| 后端          | http://127.0.0.1:3000/api                                        |
| Swagger       | http://127.0.0.1:3000/api/docs                                   |
| 健康检查      | http://127.0.0.1:3000/api/health                                 |
| RustFS 控制台 | http://127.0.0.1:9001（账号 `rustfsadmin` / 密码 `admin123456`） |

默认账号：

| 账号  | 密码         | 角色        | 说明                               |
| ----- | ------------ | ----------- | ---------------------------------- |
| admin | Admin@123456 | super_admin | 超级管理员，拥有全部权限           |
| demo  | Demo@123456  | common      | 仅首页与个人中心，用于验证权限隔离 |

> 账号密码可在 `apps/server/.env` 中通过 `SEED_ADMIN_PASSWORD` / `SEED_DEMO_PASSWORD` 覆盖。开发环境保留上述默认值以便本地联调；生产环境首次初始化必须显式配置强度至少 12 位的 `SEED_ADMIN_PASSWORD`，且不会创建 `demo` 演示账号。

## 环境变量

`apps/server/.env.example` 内含逐项注释，关键项如下（完整清单以该文件为准）：

| 分组   | 变量                                                                   | 说明                                                          |
| ------ | ---------------------------------------------------------------------- | ------------------------------------------------------------- |
| 应用   | `NODE_ENV` / `PORT` / `API_PREFIX` / `CORS_ORIGIN` / `SWAGGER_ENABLED` | 运行环境、端口、全局前缀、跨域来源、Swagger 开关              |
| MySQL  | `DB_*`                                                                 | 连接信息；`DB_SYNCHRONIZE=true` 仅用于开发期自动建表          |
| Redis  | `REDIS_*`                                                              | 会话、验证码、权限缓存、队列共用                              |
| JWT    | `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET`                             | 两套密钥必须不同，生产环境务必替换                            |
| JWT    | `JWT_ACCESS_EXPIRES_IN` / `JWT_REFRESH_EXPIRES_IN`                     | 支持 `2h`、`7d` 等写法                                        |
| 验证码 | `CAPTCHA_ENABLED`                                                      | 是否开启登录图形验证码；接口冒烟要求为 `false`                |
| 会话   | `TRUST_PROXY_HOPS` / `SESSION_MAX_AGE`                                 | 信任的反向代理跳数（决定真实客户端 IP）、会话绝对最长存活时间 |
| 存储   | `STORAGE_TYPE`                                                         | `local` 本地磁盘 / `oss` 对象存储（默认对接 RustFS）          |
| 存储   | `UPLOAD_DIR` / `UPLOAD_MAX_SIZE`                                       | 本地上传目录与单文件大小上限（默认 10MB）                     |
| 存储   | `OSS_*`                                                                | 对象存储 endpoint / bucket / 密钥、公读策略、访问域名         |

## 常用脚本

| 命令                                | 说明                                                      |
| ----------------------------------- | --------------------------------------------------------- |
| `pnpm dev`                          | 并行启动前后端（先构建 shared）                           |
| `pnpm dev:web` / `pnpm dev:server`  | 单独启动前端 / 后端                                       |
| `pnpm shared:build`                 | 单独构建 `@admin/shared`                                  |
| `pnpm build`                        | 按依赖顺序构建 shared → server → web                      |
| `pnpm typecheck`                    | 先构建 shared，再全量类型检查                             |
| `pnpm lint` / `pnpm lint:fix`       | ESLint 检查 / 自动修复                                    |
| `pnpm format` / `pnpm format:check` | Prettier 格式化 / 校验格式                                |
| `pnpm check`                        | 提交前门禁：lint + typecheck                              |
| `pnpm seed`                         | 初始化表结构与基础数据（幂等，已有数据会跳过）            |
| `pnpm openapi:export`               | 导出 OpenAPI 文档到 `docs/openapi.json`                   |
| `pnpm docs:dev`                     | 本地预览 VitePress 文档站（5174 端口，热更新 + 全文搜索） |
| `pnpm docs:build`                   | 构建文档站到 `docs/.vitepress/dist`（含死链校验）         |
| `pnpm docs:preview`                 | 预览文档站构建产物                                        |
| `pnpm smoke`                        | 接口冒烟（需后端已运行）                                  |
| `pnpm db:up` / `pnpm db:down`       | 启停开发环境 MySQL / Redis / RustFS                       |
| `pnpm db:logs`                      | 查看开发环境依赖日志                                      |
| `pnpm prod:up` / `pnpm prod:down`   | 生产编排（Docker Compose）启停，等价于部署脚本            |
| `pnpm prod:logs`                    | 查看生产容器日志                                          |

## 数据库与迁移

- **开发期**：保持 `DB_SYNCHRONIZE=true`，由 TypeORM 自动建表，不要手写 DDL。`pnpm seed` 幂等，只在 `DB_SYNCHRONIZE=true` 时自动补表；生产环境不会修改表结构。
- **生产与结构变更**：`DB_SYNCHRONIZE=false`，表结构一律通过 TypeORM 迁移管理。

修改实体后的迁移流程：

```bash
pnpm --filter @admin/server build             # CLI 读 dist，改完实体必须先构建（shared 需已构建）
pnpm --filter @admin/server migration:generate src/database/migrations/AddXxx
pnpm --filter @admin/server migration:run     # 执行迁移
pnpm --filter @admin/server migration:show    # 查看迁移状态
pnpm --filter @admin/server migration:revert  # 回滚最后一次迁移
```

- 初始迁移 `InitSchema` 由空库生成，覆盖全部 11 张表；迁移后 `migration:generate` 应提示无差异。
- `migrationsRun` 保持关闭，迁移统一由 CLI 或生产容器入口执行，避免多实例启动时并发跑迁移。
- 生成的迁移文件需要一并提交。

## 开发约定

### 代码规范

- **ESLint**：根目录 [eslint.config.mjs](../eslint.config.mjs) 为扁平配置统一入口，按环境区分规则——`apps/server`、`packages/shared` 使用 Node 全局变量，`apps/web` 使用浏览器全局变量并启用 `eslint-plugin-vue` + TypeScript 解析；`eslint-config-prettier` 关闭与格式化冲突的规则。
- **Prettier**：[.prettierrc.json](../.prettierrc.json) 统一格式（单引号、分号、110 列宽、无尾逗号）；`.prettierignore` 排除构建产物、锁文件、上传目录、环境变量与生成的 OpenAPI 快照。
- 修改 `@admin/shared` 后后端必须 `pnpm shared:build`，前端由 Vite 别名直连源码自动生效。
- `apps/server` 的 `cron` 锁定 `4.4.0`，不要升级（`@nestjs/schedule@6.1.3` 精确依赖该版本，升级会产生类型冲突）。

### 样式约定

- 全部样式使用 **SCSS**：组件 `<style scoped lang="scss">`，全局入口 `apps/web/src/styles/index.scss`，推荐 BEM 风格的 `&__element` / `&--modifier` 嵌套。
- **编译期常量**（媒体查询断点、字体栈、过渡时长）放在 `apps/web/src/styles/variables.scss`；组件内无需 import，[vite.config.ts](../apps/web/vite.config.ts) 的 `css.preprocessorOptions.scss.additionalData` 会自动注入。
- **运行时可变量**（颜色、圆角、背景）用 CSS 自定义属性定义在 `index.scss` 的 `:root`，这样 Element Plus 暗色模式（`html.dark`）能实时生效——Sass 变量在编译期就被替换，无法换肤。
- 断点统一引用 `$breakpoint-sm/md/lg`，不要在组件里写死 `max-width` 数值。

### 前端约定

新增页面的完整步骤与代码模板见 [前端页面开发](./modules/frontend-dev.md)。

- **国际化**：新增文案需同时补充 `apps/web/src/locales/zh-CN.ts` 与 `en-US.ts`（键结构由类型约束）；组件内用 `useI18n()` 的 `t()`，组件外用 `utils/i18n.ts` 的 `translate()`；表格列标题传 `labelKey`；内置菜单翻译在 `locales/menu.ts` 维护 `path → key` 映射。
- **列表页**：统一使用 `DataTable` 组件配合 `useTableColumns` composable 实现列显示隐藏与拖拽排序，列名即插槽名，其余属性透传给 `el-table`。列偏好按表名仅将差异持久化到 `localStorage`，新增列自动追加到末尾。
- **空行守卫**：Element Plus 会使用空 row 预渲染列插槽，插槽内容需加空值守卫，避免组件拿到 `undefined` 报错或误发请求。
- **菜单与权限**：新增菜单/权限要同时修改 `apps/server/src/database/seed.ts` 与 `sys_menu` 表；前端不手写路由表。

## 接口冒烟测试

`scripts/ci-smoke.sh` 覆盖 7 组断言：健康检查、管理员登录与权限快照、管理员接口访问、新增并删除用户、权限隔离（未登录 401 / demo 403）、定时任务入队、操作日志落库。

```bash
pnpm db:up && pnpm seed
CAPTCHA_ENABLED=false pnpm dev:server   # 另开终端
pnpm smoke                              # 默认请求 http://127.0.0.1:3000/api
```

- 后端换端口时：`API_BASE=http://127.0.0.1:3001/api pnpm smoke`。
- 冒烟要求被测实例 `CAPTCHA_ENABLED=false`，脚本会先通过 `/auth/captcha` 校验。

## 提交前检查

改动完成后按序执行，任一步失败即视为未完成：

```bash
pnpm check        # ESLint + 全量 typecheck
pnpm build        # shared → server → web
pnpm format:check # Prettier（CI 同款）
```

涉及接口、实体或权限变更时追加：

```bash
pnpm db:up && pnpm seed
pnpm dev:server
pnpm smoke
```

## CI 门禁

仓库内置 [.github/workflows/ci.yml](../.github/workflows/ci.yml)，在 push / PR 到 `main`、`master`、`develop` 时触发，也支持手动 `workflow_dispatch`：

| Job         | 内容                                                                                              |
| ----------- | ------------------------------------------------------------------------------------------------- |
| `quality`   | `pnpm install --frozen-lockfile` → ESLint → Prettier 格式校验 → typecheck → 全量构建 → 文档站构建 |
| `api-smoke` | 启动 MySQL 8 / Redis 7 服务容器 → 构建后端 → `pnpm seed` 初始化 → 启动服务 → 执行接口冒烟脚本     |

- CI 使用独立的 test 环境变量（JWT 密钥、数据库口令均为测试占位），不依赖仓库中的 `.env`。
- 流水线失败时会自动输出后端日志与 MySQL 表清单，便于定位；同分支新提交会取消上一次未完成的运行。
- 本地可用上述检查命令完整复现 `quality` 与 `api-smoke`。
