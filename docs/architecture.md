# 架构设计

本文说明项目的分层结构、请求链路与关键机制。各模块的具体实现流程与流程图见 [模块实现文档](./modules/index.md)，本地启动步骤见 [开发指南](./development.md)，接口约定见 [接口文档](./api.md)。

## 总体结构

仓库是 pnpm workspace 管理的 monorepo，三个包职责清晰：

| 包                | 职责                                                     | 消费方式                                               |
| ----------------- | -------------------------------------------------------- | ------------------------------------------------------ |
| `apps/server`     | NestJS 后端：认证、RBAC、系统管理、文件、定时任务        | 编译为 `dist` 后由 Node 运行                           |
| `apps/web`        | Vue 3 前端：布局、动态路由、权限指令、i18n、系统管理页面 | Vite 构建为静态资源                                    |
| `packages/shared` | 前后端共享类型、响应结构、错误码、分页约定               | 后端读 CJS `dist`，前端由 Vite 别名直连 `src/index.ts` |

> 修改 `packages/shared` 后，后端需执行 `pnpm shared:build` 才能读到最新产物；前端 HMR 自动生效。shared 中不要引入浏览器或 Node 专属 API，保持前后端同构。

## 后端

### 请求链路

```
请求
 → JwtAuthGuard（全局：@Public 放行；校验 accessToken + Redis 会话）
 → PermissionGuard（全局：@Perms 声明的权限码，超管直通）
 → ValidationPipe（DTO 校验，错误转业务码 10001）
 → Controller → Service → Repository / Redis / Queue
 → TransformInterceptor（包装 { code, message, data, timestamp }）
 → AllExceptionsFilter（业务异常 / HTTP 异常 / 数据库异常统一输出）
```

- 新 Controller 只返回业务数据，不要手写 `{ code, message, data }`，统一响应由 `TransformInterceptor` 生成。
- 全局 `JwtAuthGuard` 默认鉴权，公开接口必须标注 `@Public()`。
- 权限使用 `@Perms('模块:资源:动作')` 声明，超管直通；不要用角色名判断权限，也不要把权限判断下沉到 Service。
- 统一响应结构与错误码见 [接口文档 · 统一响应与错误码](./api.md#统一响应与错误码)。

### 关键机制

各机制的实现流程与边界处理在模块文档中展开，这里只列一句话定位：

- **双 Token 与会话**：accessToken + refreshToken 绑定 Redis `sessionId`，退出或改密即失效，支持踢人下线，见 [认证模块](./modules/auth.md)。
- **权限缓存**：用户权限快照带版本号缓存，角色 / 菜单 / 授权变更时版本自增使旧缓存失效，见 [权限与用户模块](./modules/rbac.md)。
- **操作日志**：`@Log('模块', '动作')` 由全局拦截器异步落库并脱敏，失败请求同样记录，见 [日志模块](./modules/log.md)。
- **定时任务**：Cron 到点只负责入队 BullMQ，由 worker 执行，管理端可手动触发，见 [定时任务模块](./modules/job.md)。
- **文件上传**：`StorageService` 统一校验后交给 `StorageAdapter`（`local` / `oss`），业务代码不判断存储类型，见 [文件模块](./modules/file.md)。

### 后端目录

```
apps/server/src
├── common       # 装饰器 / 守卫 / 拦截器 / 异常 / 分页 / 工具
├── config       # 环境变量 -> 结构化配置
├── database     # 独立数据源、迁移、初始化脚本（seed）
├── modules      # 业务模块：auth / user / role / menu / dict / config / log / file / job / dashboard / health / permission
├── redis        # Redis 访问封装
├── app.module.ts
└── main.ts
```

业务模块统一按 `apps/server/src/modules/<name>/{entities,dto,service,controller,module}` 分层，新模块建议直接复制 `user` 模块的结构。

## 前端

### 登录与权限链路

```
登录 → 保存双 token → 拉取 /auth/profile（用户 + 权限码 + 菜单树）
 → 菜单树生成动态路由挂载到 Layout → 侧边栏由菜单树渲染
 → 按钮级权限使用 v-perms 指令
```

- 后端菜单的 `component` 字段对应 `src/views` 下的相对路径（如 `system/user/index`），由 `import.meta.glob` 解析；前端不维护静态路由表。
- 请求统一走 `src/api/request.ts`：自动附加 Bearer token；401 时用 refreshToken 静默刷新并重放请求（并发请求共享一次刷新）；刷新失败跳转登录。
- 统一响应解包：调用方直接拿到 `data`，失败由拦截器统一提示。
- 菜单的 `path` 与 `component` 必须与前端页面一致；新增菜单/权限要同时修改 `apps/server/src/database/seed.ts` 与 `sys_menu` 表，只改一处会导致 `v-perms` 与动态路由不生效。

### 国际化

前端基于 `vue-i18n` 内置 `zh-CN` / `en-US`，语言偏好持久化并在切换后同步 Element Plus、dayjs、菜单与表格列标题；开发约定见 [开发指南 · 前端约定](./development.md#前端约定)，机制细节见 [前端公共机制 · 国际化](./modules/frontend-core.md#国际化)。

### 前端目录

```
apps/web/src
├── api            # 接口封装（request 统一拦截）
├── components     # DataTable、TableColumnSetting、Pagination、DictTag 等通用组件
├── composables    # useTableColumns 等组合式函数
├── directives     # v-perms 按钮权限指令
├── layout         # 侧边栏 / 顶栏 / 多页签 / 内容区
├── locales        # i18n 语言包与菜单标题映射
├── router         # 静态路由 + 菜单驱动动态路由
├── store          # user / permission / app / dict / tagsView
├── styles         # 全局样式（index.scss + variables.scss）
├── utils          # token / 格式化 / 树工具
└── views          # 登录、仪表盘、系统管理、日志、个人中心、错误页
```

## 扩展指南

### 新增一个业务模块

以「公告管理」为例：

1. **后端**：在 `apps/server/src/modules` 下新建 `notice`，按 `user` 模块拆分 `entities / dto / service / controller / module`。
2. **注册**：把 `NoticeModule` 加入 `app.module.ts` 的 `imports`。
3. **权限码**：Controller 上使用 `@Perms('notice:notice:list')` 等；写操作加 `@Log('公告管理', '新增公告')`。
4. **菜单**：登录 admin，在「系统管理 → 菜单管理」新增目录/页面/按钮，页面组件填 `notice/index`，按钮填权限码；或直接修改 `apps/server/src/database/seed.ts` 后重置数据库。
5. **前端**：新建 `apps/web/src/views/notice/index.vue`，接口写到 `src/api/notice.ts`，按钮加 `v-perms`，文案同时补充 `zh-CN.ts` 与 `en-US.ts`。
6. **授权**：在「角色管理 → 分配权限」勾选新菜单，重新登录即可看到。

> 前端不需要维护路由表：只要菜单配置的 `path` 与 `component` 正确，路由会在登录后自动挂载。

### 已知扩展点

- **页面缓存**：`AppMain.vue` 已预留 keep-alive 接入位置，菜单的 `keepAlive` 字段已持久化。
- **数据权限**：当前为菜单/按钮级 RBAC，如需部门数据范围，可在 `PermissionService` 中加入数据范围快照并在 Service 层拼接查询条件。
- **多语言**：前端已接入 `vue-i18n`（`zh-CN` / `en-US`），新增语言包即可支持更多语言；后端错误消息与动态菜单表 `name` 目前仍为中文，如需全链路多语言，可扩展后端返回 `i18nKey` 并按 `Accept-Language` 翻译提示消息。

## 模块实现文档

各业务模块的实现细节按域拆分在 `docs/modules/` 下，包含关键文件、数据流与 Mermaid 流程图，入口见 [模块实现总览](./modules/index.md)；通用组件 API 见 [前端组件](./components.md)。

## 数据库与迁移

开发期用 `DB_SYNCHRONIZE=true` 自动建表，生产关闭同步并统一走 TypeORM 迁移，独立数据源 `apps/server/src/database/data-source.ts` 供迁移 CLI 与 `pnpm seed` 共用。完整流程见 [开发指南 · 数据库与迁移](./development.md#数据库与迁移)。
