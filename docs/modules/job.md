# 定时任务模块（job）

任务定义保存在数据库 `sys_job`，应用启动时把启用任务注册为 CronJob；到点触发时只负责入队 BullMQ，由队列 Worker 统一执行处理器并回写执行统计。

## 快速使用

### 新增一个定时任务处理器

1. 在 `apps/server/src/modules/job/job-handler.registry.ts` 的 `JobHandlerRegistry.onModuleInit()` 中注册：

   ```ts
   this.register('my-handler', async ({ job, params }) => {
     const days = Number(params.days ?? 7);
     // 通过注入的 Service 完成业务
     return `任务 ${job.id} 执行完成，参数 days=${days}`;
   });
   ```

2. 处理器内部通过注入的 Service 完成业务；返回值会写入日志，异常直接抛出即可被 Worker 捕获。
3. 在管理端「定时任务」新增任务，选择该 handler，填写 6 位 Cron 表达式（秒 分 时 日 月 周）与可选 JSON 参数。
4. 如需默认随环境初始化，同步补充 `apps/server/src/database/seed.ts` 中的示例任务。

### 在业务代码中执行/清理

- 管理端可随时启停任务或手动触发 `POST /system/jobs/:id/run`，与 Cron 到点走同一入队路径。
- 内置处理器已覆盖心跳、清理操作日志、清理登录日志与刷新权限缓存，可直接在管理端选用，见 [内置处理器](#内置处理器)。

## 关键文件

| 文件                                                  | 说明                                                   |
| ----------------------------------------------------- | ------------------------------------------------------ |
| `apps/server/src/modules/job/job.controller.ts`       | 任务 CRUD、启停、手动执行、处理器列表接口              |
| `apps/server/src/modules/job/job.service.ts`          | 任务管理、Cron 注册 / 注销、同步调度与入队             |
| `apps/server/src/modules/job/job.processor.ts`        | BullMQ Worker：解析参数、调用处理器、更新执行统计      |
| `apps/server/src/modules/job/job-handler.registry.ts` | 任务处理器注册表与内置处理器                           |
| `apps/server/src/modules/job/job.constants.ts`        | 队列名 `system-jobs` 与任务载荷定义                    |
| `apps/server/src/modules/job/entities/job.entity.ts`  | `sys_job` 表：`cron`、`handler`、`params`、`status` 等 |

## 执行流程

```mermaid
sequenceDiagram
    autonumber
    participant App as 应用启动
    participant JS as JobService
    participant DB as MySQL
    participant Cron as SchedulerRegistry / CronJob
    participant Q as BullMQ 队列 system-jobs
    participant W as JobProcessor（Worker）
    participant H as JobHandlerRegistry

    App->>JS: onApplicationBootstrap → syncSchedules()
    JS->>Cron: 停止并删除旧的 sys-job:* 定时器
    JS->>DB: 查询 status=1 的任务
    JS->>Cron: 逐个注册 CronJob("sys-job:{id}")

    Note over Cron: 到达 cron 时间
    Cron->>Q: enqueue(id) → add('run', { jobId })
    Note over Q: 管理端手动触发 POST /system/jobs/:id/run 也走同一入队路径
    W->>Q: 消费任务
    W->>DB: 查询任务记录并解析 params JSON（非法则按空对象）
    W->>H: get(handler) 并执行 handler({ job, params })
    alt 执行成功
        W->>DB: 更新 lastRunAt，runCount + 1
    else 执行失败
        W->>W: 记录错误日志并向上抛出（失败任务保留最近 100 条）
    end
```

- 入队参数：`{ removeOnComplete: true, removeOnFail: 100 }`。
- 所有节点的触发都只入队，真正执行由共享队列的 Worker 消费，HTTP 实例重启不会影响已入队任务。
- 每个应用实例启动时都会注册启用中的 CronJob。若部署多 Web 实例且要求同一时刻只触发一次，应改用 BullMQ repeatable jobs 或在入队处增加分布式锁（当前未实现）。
- `cron` 表达式使用 6 位格式（秒 分 时 日 月 周），创建 / 修改时会通过构造 `CronJob` 做语法校验；处理器标识必须在注册表中存在。

## 管理操作与调度同步

| 操作                     | 对调度器的影响                                            |
| ------------------------ | --------------------------------------------------------- |
| 新增任务且 `status=1`    | 保存后立即注册 CronJob                                    |
| 修改任务                 | 注销旧定时器，`status=1` 时按新配置重新注册               |
| 启停任务                 | 注销后按新状态决定是否注册                                |
| 删除任务                 | 注销定时器并删除记录                                      |
| 启动同步 `syncSchedules` | 清理内存中全部 `sys-job:*` 定时器后，按数据库启用任务重建 |

## 内置处理器

| handler                    | 行为                                                    |
| -------------------------- | ------------------------------------------------------- |
| `heartbeat`                | 输出心跳日志，返回执行结果                              |
| `clean-operation-log`      | 按 `params.days`（默认 90）删除更早的操作日志           |
| `clean-login-log`          | 按 `params.days`（默认 180）删除更早的登录日志          |
| `refresh-permission-cache` | 调用 `PermissionService.bumpVersion()` 刷新权限缓存版本 |

`GET /system/jobs/handlers` 返回当前可选的处理器标识，供管理端下拉选择。

> `apps/server` 的 `cron` 依赖锁定 `4.4.0`，不要升级，否则会与 `@nestjs/schedule` 产生类型冲突。
