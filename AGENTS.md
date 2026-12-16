# AGENTS.md

面向 AI 编程代理的协作约定。项目定位与快速开始见 [README.md](README.md)，架构、开发、接口与部署细节见 [docs/architecture.md](docs/architecture.md) 等文档，本文只记录动手时容易踩空的点。

## 验证顺序

改动完成后按序执行，任一步失败即视为未完成：

```bash
pnpm check        # ESLint + 全量 typecheck
pnpm build        # shared → server → web
pnpm format:check # Prettier（CI 同款）
```

涉及接口、实体或权限变更时追加：

```bash
pnpm db:up && pnpm seed   # MySQL/Redis + 建表与基础数据（幂等）
pnpm dev:server           # 另开进程启动后端
pnpm smoke                # 7 组接口断言
```

`pnpm smoke` 默认打 `http://127.0.0.1:3000/api`，且要求该实例 `CAPTCHA_ENABLED=false`；换端口用 `API_BASE=http://127.0.0.1:3001/api pnpm smoke`。

涉及 `docs/` 文档改动时追加 `pnpm docs:build`，VitePress 构建会校验站内死链与 Mermaid 配置。

## 硬约束

- `apps/server` 的 `cron` 必须锁 `4.4.0`：`@nestjs/schedule@6.1.3` 精确依赖该版本，升级会产生类型冲突。
- `@admin/shared` 是双路径消费：后端读 CJS `dist`，前端由 Vite 别名直连 `src/index.ts`。改完 shared，后端必须 `pnpm shared:build`，前端 HMR 自动生效。
- 统一响应由 `TransformInterceptor` 生成，新 Controller 只返回业务数据，不要手写 `{ code, message, data }`。
- 全局 `JwtAuthGuard` 默认鉴权，公开接口必须标 `@Public()`；权限用 `@Perms('模块:资源:动作')`，超管直通。
- 新增菜单/权限要同时改 `apps/server/src/database/seed.ts` 与 `sys_menu` 表，只改一处会导致 `v-perms` 与动态路由不生效。
- 开发期依赖 `DB_SYNCHRONIZE=true` 自动建表，不要手写 DDL；生产必须 `false` 并走迁移：改完实体先 `pnpm --filter @admin/server build`（CLI 读 `dist`），再 `migration:generate` / `migration:run`，提交生成的迁移文件。
- 文件存储走 `StorageAdapter` 抽象：`STORAGE_TYPE=local` 写磁盘，`oss` 走 S3 协议（RustFS/MinIO/云 OSS）。新增存储实现接口即可，不要在 `file` 模块里判断存储类型。
- 样式统一 `<style scoped lang="scss">`：断点只用 `$breakpoint-sm/md/lg`，颜色与圆角用 CSS 变量（暗色模式依赖它），不要把断点写死成数字。

## 代码归属

- 后端模块：`apps/server/src/modules/<name>/{entities,dto,service,controller,module}`，按 `user` 模块的分层复制。
- 前端页面：`apps/web/src/views/<name>/index.vue` + `apps/web/src/api/<name>.ts`；路由由菜单的 `component` 字段驱动，不要手写路由表。
- 跨端类型与错误码：`packages/shared/src/index.ts`。
- 前端文案统一走 `vue-i18n`：新增文案需同时补充 `apps/web/src/locales/zh-CN.ts` 与 `en-US.ts`（键结构由类型约束），组件内用 `useI18n()` 的 `t()`，组件外用 `utils/i18n.ts` 的 `translate()`；表格列标题传 `labelKey`，内置菜单翻译在 `apps/web/src/locales/menu.ts` 维护 `path → key` 映射。

## 不要做

- 不要提交 `apps/server/.env`、`dist/`、`uploads/`、`node_modules/`。
- 不要绕过 `@Perms` 用角色名判权限，也不要把权限判断下沉到 Service。
- 不要手工编辑 `docs/openapi.json`（由 `pnpm openapi:export` 生成），也不要在 Apifox 里手改接口——以代码为准，改完重新导出再同步。
- 不要在 `packages/shared` 中引入浏览器或 Node 专属 API，保持前后端同构。
