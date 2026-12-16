# 通用中后台全栈脚手架

一套可以直接承载业务的通用中后台基础工程：后端提供认证、RBAC 权限、字典、参数、日志、文件、定时任务等通用能力，前端提供布局、动态路由、权限指令、国际化、请求封装与系统管理页面。业务方向无关，新增模块按既有分层复制即可。

## 核心能力

- **认证与会话**：JWT 双 Token + Redis 会话，支持无感刷新、退出即失效、单点登录 / 踢人下线。
- **权限体系**：菜单 / 按钮级 RBAC，后端 `@Perms` + 前端 `v-perms`，权限快照缓存并随变更自动失效。
- **系统管理**：用户、角色、菜单、字典、参数、操作日志、登录日志、定时任务。
- **文件存储**：`StorageAdapter` 抽象，支持本地磁盘与 S3 兼容对象存储（RustFS / MinIO / 云 OSS）。
- **国际化**：前端内置简体中文与英文，支持运行时切换。
- **工程化**：pnpm monorepo、ESLint + Prettier、全量 TypeScript 检查、Docker Compose 开发与生产编排、GitHub Actions CI 与接口冒烟。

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
│   ├── server                 # NestJS 后端（common / config / database / modules / redis）
│   └── web                    # Vue 3 前端（api / components / layout / locales / store / views ...）
├── packages
│   └── shared                 # 前后端共享类型与常量（响应结构、错误码、分页）
├── docs                       # 架构、开发、接口、部署文档与 OpenAPI 快照
├── deploy                     # 生产环境变量模板与 nginx 配置
├── scripts                    # 接口冒烟、OpenAPI 导出、一键部署脚本
├── docker-compose.yml         # 开发依赖：MySQL + Redis + RustFS
├── docker-compose.prod.yml    # 生产编排：web + server + MySQL + Redis + RustFS
├── AGENTS.md                  # AI 编程代理协作约定
└── CONTRIBUTING.md            # 贡献指南
```

完整目录说明见 [架构设计](./docs/architecture.md)。

## 快速开始

前置：Node.js >= 20、pnpm >= 9、Docker。完整步骤、环境变量、默认账号与端口说明见 [开发指南 · 首次启动](./docs/development.md#首次启动)。

```bash
pnpm install
cp apps/server/.env.example apps/server/.env
pnpm db:up && pnpm seed
pnpm dev
```

启动后前端访问 http://localhost:5173，后端接口位于 http://127.0.0.1:3000/api，接口文档见 http://127.0.0.1:3000/api/docs。首次启动或部署前请至少替换 JWT 密钥与默认密码。

## 文档导航

| 文档                                           | 内容                                                                                         |
| ---------------------------------------------- | -------------------------------------------------------------------------------------------- |
| [架构设计](./docs/architecture.md)             | 前后端请求链路、鉴权与缓存、国际化、新增业务模块步骤、已知扩展点                             |
| [后端模块开发](./docs/modules/index.md)        | 新增模块步骤与代码模板、代码归属，以及各模块使用与实现流程（认证、权限、文件、任务、日志等） |
| [前端页面开发](./docs/modules/frontend-dev.md) | 新增页面步骤、接口封装、列表页模板、文案与样式约定                                           |
| [前端组件](./docs/components/index.md)         | DataTable、TableColumnSetting、Pagination、DictTag 与 useTableColumns                        |
| [文档站（VitePress）](./docs/index.md)         | 本地执行 `pnpm docs:dev`（http://localhost:5174）启动带搜索与 Mermaid 渲染的在线预览         |
| [开发指南](./docs/development.md)              | 环境变量、常用脚本、数据库与迁移、代码与样式约定、冒烟测试、CI 门禁                          |
| [接口文档](./docs/api.md)                      | 统一响应与错误码、认证流程、接口一览、OpenAPI 导出与 Apifox 同步                             |
| [部署运维](./docs/deployment.md)               | 生产编排、环境配置、首次初始化、域名与 HTTPS、发布回滚、SSH 隧道、排障                       |
| [贡献指南](./CONTRIBUTING.md)                  | 分支与提交规范、提交前检查、Pull Request 检查清单                                            |
| [AGENTS.md](./AGENTS.md)                       | 面向 AI 编程代理的协作约定                                                                   |
| [docs/openapi.json](./docs/openapi.json)       | 由 `pnpm openapi:export` 生成的 OpenAPI 3 快照                                               |

## 贡献

欢迎提交 Issue 与 Pull Request。参与方式、提交规范与检查清单见 [贡献指南](./CONTRIBUTING.md)。
