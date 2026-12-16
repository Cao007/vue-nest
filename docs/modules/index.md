# 模块实现文档

本目录按业务域说明各模块的具体实现：关键文件、数据流、缓存与边界处理。整体分层与全局请求链路见 [架构设计](../architecture.md)，接口清单见 [接口文档](../api.md)。

> 本文档中的流程图使用 [Mermaid](https://mermaid.js.org/) 编写，GitHub、GitLab 与主流 Markdown 预览器可直接渲染，修改时保持纯文本即可随代码一起评审。

## 模块导航

| 模块                | 文档                                   | 核心职责                                                                 | 关键文件                                                            |
| ------------------- | -------------------------------------- | ------------------------------------------------------------------------ | ------------------------------------------------------------------- |
| 认证 `auth`         | [auth.md](./auth.md)                   | 登录、图形验证码、双 Token 签发与刷新、会话与退出、个人资料              | `apps/server/src/modules/auth/`、`apps/web/src/api/auth.ts`         |
| 权限与用户 `rbac`   | [rbac.md](./rbac.md)                   | 用户 / 角色 / 菜单管理，权限聚合与版本缓存，全局守卫                     | `modules/{user,role,menu,permission}/`、`common/guards/`            |
| 字典与参数 `system` | [dict-config.md](./dict-config.md)     | 数据字典与系统参数的管理、读取缓存与版本失效                             | `modules/{dict,config}/`、`apps/web/src/store/dict.ts`              |
| 文件 `file`         | [file.md](./file.md)                   | 上传校验、本地磁盘与 S3 对象存储适配、静态访问                           | `modules/file/`、`deploy/nginx.conf`                                |
| 定时任务 `job`      | [job.md](./job.md)                     | Cron 注册、BullMQ 入队、Worker 执行与处理器注册                          | `modules/job/`                                                      |
| 日志 `log`          | [log.md](./log.md)                     | `@Log` 操作日志拦截、登录日志、查询与清理                                | `modules/log/`                                                      |
| 仪表盘 `dashboard`  | [dashboard.md](./dashboard.md)         | 概览统计、在线人数、登录趋势与最近动态                                   | `modules/dashboard/`                                                |
| 前端公共机制        | [frontend-core.md](./frontend-core.md) | 请求封装与 401 静默刷新、动态路由、权限指令、表格列偏好、i18n            | `apps/web/src/api/request.ts`、`permission.ts`、`router/dynamic.ts` |
| 前端组件            | [components.md](../components.md)      | DataTable / TableColumnSetting / Pagination / DictTag 与 useTableColumns | `apps/web/src/components/`、`src/composables/useTableColumns.ts`    |

## 模块依赖关系

```mermaid
flowchart LR
    Auth["auth 认证"] --> Permission["permission 权限聚合"]
    User["user 用户 / role 角色 / menu 菜单"] --> Permission
    Permission --> Redis[("Redis")]
    Permission --> MySQL[("MySQL")]
    Auth --> Session[("Redis 会话 / 验证码")]
    Dict["dict 字典"] --> Redis
    Config["config 参数"] --> Redis
    Log["log 日志"] --> MySQL
    Auth -.->|"登录日志"| Log
    Job["job 定时任务"] -.->|"清理日志 / 刷新权限缓存"| Log
    Job -.-> Permission
    Job --> Bus[["BullMQ 队列"]]
    File["file 文件"] --> Storage["StorageAdapter<br/>local / oss"]
    Dashboard["dashboard 统计"] --> MySQL
    Dashboard --> Redis
```

## 阅读约定

- 每个模块文档按「职责与入口 → 实现流程 → 关键设计 → 扩展方式」组织。
- 新增模块时，按 [架构设计 · 新增一个业务模块](../architecture.md#新增一个业务模块) 的步骤落地，并参照已有模块补充本文档。
