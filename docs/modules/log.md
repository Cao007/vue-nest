# 日志模块（log）

提供操作日志与登录日志两类审计记录：操作日志由 `@Log()` 装饰器配合全局拦截器异步落库；登录日志在登录成功 / 失败分支由 `AuthService` 主动记录。写入路径全部为「fire and forget」，日志失败不影响主流程。

## 快速使用

### 给接口加操作日志

在 Controller 的**写操作**或敏感读操作上标注 `@Log('模块中文名', '动作')`，由全局拦截器自动记录成功与失败请求：

```ts
@Post()
@Perms('business:notice:create')
@Log('公告管理', '新增公告')
create(@Body() dto: CreateNoticeDto) {
  return this.noticeService.create(dto);
}
```

- 仅写操作与敏感读操作标注即可，避免给高频列表查询增加无意义日志量。
- 请求参数会自动脱敏（`password`、`token`、`secret`、`credential` 等字段替换为 `******`）；新增敏感字段不在覆盖范围时，在 `apps/server/src/common/utils/request.util.ts` 的 `maskSensitive` 中补充规则。
- 登录日志无需手动标注，由 `AuthService` 在登录成功 / 失败分支自动记录。

### 查看与清理

在「系统管理 → 操作日志 / 登录日志」按条件分页查询或清空；定时清理见 [定时任务模块 · 内置处理器](./job.md#内置处理器)。日志写入是异步的，对时序敏感的场景（如自动化断言）请稍候再查。

## 关键文件

| 文件                                                                       | 说明                                                  |
| -------------------------------------------------------------------------- | ----------------------------------------------------- |
| `apps/server/src/common/decorators/auth.decorators.ts`                     | `@Log(module, action)` 装饰器与元数据定义             |
| `apps/server/src/modules/log/interceptors/operation-log.interceptor.ts`    | 全局拦截器：仅处理带 `@Log` 的接口，成功 / 失败均记录 |
| `apps/server/src/modules/log/log.service.ts`                               | 日志写入、分页查询、清空与按时间清理                  |
| `apps/server/src/common/utils/request.util.ts`                             | 客户端 IP 解析、UA 截断、敏感字段脱敏                 |
| `apps/server/src/modules/log/entities/{operation-log,login-log}.entity.ts` | `sys_operation_log`、`sys_login_log` 两张表           |
| `apps/server/src/modules/auth/auth.service.ts`                             | 登录成功 / 失败时调用 `recordLogin`                   |

## 操作日志流程

```mermaid
sequenceDiagram
    autonumber
    participant C as 客户端
    participant I as OperationLogInterceptor
    participant Ctrl as Controller / Service
    participant LS as LogService
    participant DB as MySQL

    C->>I: 请求带 @Log('模块','动作') 的接口
    I->>I: 读取 @Log 元数据，记录 startedAt
    alt 未标注 @Log
        I-->>C: 直接放行，不记录
    else 已标注 @Log
        I->>Ctrl: next.handle()
        alt 处理成功
            Ctrl-->>I: 返回业务数据
            I->>LS: recordOperation(status=1, errorMsg='')
        else 处理抛出异常
            Ctrl-->>I: 抛出异常
            I->>LS: recordOperation(status=0, errorMsg=异常消息)
            I-->>C: 继续抛出，由全局异常过滤器输出
        end
    end
    LS-->>I: 异步 insert（不 await，失败仅 warn）
    LS->>DB: INSERT sys_operation_log
```

记录字段：

- `userId / username`：来自 `request.user`（`JwtAuthGuard` 写入），匿名接口为空。
- `module / action`：来自 `@Log()` 参数；`method / path` 取原请求（不含查询串）。
- `ip / userAgent`：`X-Forwarded-For` 首段优先，其次 `X-Real-IP`，兼容反向代理；UA 截断至 500 字符。
- `params`：交给 `maskSensitive` 序列化，Key 匹配 `password | token | secret | credential`（忽略大小写）的值替换为 `******`，整体截断至 4000 字符。
- `status`：`1` 成功、`0` 失败；`errorMsg` 截断至 1000 字符；`duration` 为耗时毫秒数。

> 日志写入是异步 fire-and-forget，请求返回时落库可能尚未完成，接口冒烟脚本在写操作后等待 1 秒再查询日志；对时序敏感的场景请直接查库确认。

## 登录日志

`AuthService.login` 在各分支调用 `LogService.recordLogin`（内部 try/catch，仅失败告警）：

| 场景                      | status | message        |
| ------------------------- | ------ | -------------- |
| 账号或密码错误            | 0      | 账号或密码错误 |
| 账号被禁用（status != 1） | 0      | 账号已被禁用   |
| 登录成功                  | 1      | 登录成功       |

## 查询与清理

- `GET /system/logs/operations`、`GET /system/logs/logins`：支持 `username`、`path`（仅操作日志）、`status`、`startTime`、`endTime` 与分页参数，按 id 倒序返回。
- `DELETE /system/logs/operations`、`DELETE /system/logs/logins`：清空对应表全部记录。
- 定时清理：内置任务处理器 `clean-operation-log`（默认保留 90 天）与 `clean-login-log`（默认保留 180 天），见 [定时任务模块](./job.md#内置处理器)。
- 仪表盘统计的「今日登录数」与「登录趋势」直接基于 `sys_login_log` 中 `status=1` 的记录，见 [仪表盘模块](./dashboard.md)。
- 日志表随时间增长较快，生产环境建议配置清理任务或定期归档。
