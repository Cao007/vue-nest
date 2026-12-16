---
layout: home
hero:
  name: 通用中后台全栈脚手架
  text: Vue 3 + Element Plus + NestJS 全栈基础工程
  tagline: 认证、RBAC、字典、参数、日志、文件、定时任务等通用能力开箱可用，新增业务按既有分层复制即可。
  actions:
    - theme: brand
      text: 快速开始
      link: /development
    - theme: alt
      text: 模块实现
      link: /modules/
    - theme: alt
      text: 部署运维
      link: /deployment
features:
  - title: 认证与权限
    details: JWT 双 Token + Redis 会话，支持无感刷新与踢人下线；菜单 / 按钮级 RBAC，权限快照按版本号自动失效。
  - title: 系统能力
    details: 用户、角色、菜单、字典、参数、操作与登录日志、文件存储（本地 / S3 兼容）、定时任务与仪表盘均已实现。
  - title: 工程化
    details: pnpm monorepo、ESLint + Prettier、全量 TypeScript 检查、Docker Compose 开发与生产编排、GitHub Actions CI 与接口冒烟。
  - title: 模块文档
    details: 每个业务模块都有实现说明与 Mermaid 流程图，覆盖数据流、缓存、边界处理与扩展方式。
---

## 文档站点

本文档站由 [VitePress](https://vitepress.dev/) 构建，**仓库内 `docs/` 下的 Markdown 是唯一事实来源**，在 GitHub 上也能直接浏览；Mermaid 流程图由插件在浏览器端渲染。

```bash
pnpm docs:dev      # 本地预览 http://localhost:5174（与前端 5173 错开），支持热更新与全文搜索
pnpm docs:build    # 构建静态站点到 docs/.vitepress/dist
pnpm docs:preview  # 预览构建产物 http://localhost:4173
```

> 本文档包含部署架构、端口约束与安全访问方式，部署到线上时请仅限内网或增加访问鉴权，不要直接暴露到公网。具体做法见 [部署运维 · 内部文档站](./deployment.md#内部文档站)。

## 文档入口

| 文档                                                                     | 说明                                                                               |
| ------------------------------------------------------------------------ | ---------------------------------------------------------------------------------- |
| [架构设计](./architecture.md)                                            | 前后端请求链路、鉴权与缓存、国际化、新增业务模块步骤、扩展点                       |
| [开发指南](./development.md)                                             | 环境变量、常用脚本、数据库与迁移、代码与样式约定、冒烟测试、CI                     |
| [接口文档](./api.md)                                                     | 统一响应与错误码、认证流程、接口一览、OpenAPI 与 Apifox 同步                       |
| [后端模块开发](./modules/index.md)                                       | 新增模块步骤与代码模板、代码归属，以及各模块使用与实现流程                         |
| [前端页面开发](./modules/frontend-dev.md)                                | 新增页面步骤、接口封装、列表页模板、文案与样式约定                                 |
| [前端组件](./components/index.md)                                        | DataTable、TableColumnSetting、Pagination、DictTag 与 useTableColumns 的使用与 API |
| [部署运维](./deployment.md)                                              | 生产编排、环境配置、首次初始化、发布回滚、SSH 隧道、排障与文档站部署               |
| [贡献指南](https://github.com/Cao007/vue-nest/blob/main/CONTRIBUTING.md) | 分支与提交规范、提交前检查、PR 检查清单                                            |
