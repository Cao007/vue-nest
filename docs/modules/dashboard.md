# 仪表盘模块（dashboard）

为首页仪表盘提供只读统计数据：概览卡片、在线人数、最近 N 天登录趋势与最近登录 / 操作动态。

## 快速使用

- **新增概览指标**：在 `DashboardService.overview()` 的 `Promise.all` 中增加查询并补充返回字段，再在前端 `apps/web/src/views/dashboard/index.vue` 增加对应卡片；保持并行查询，避免串行拖慢首屏。
- **新增趋势维度**：参照 `loginTrend` 的「SQL 分组 + 内存补零」写法，并对时间范围参数做上下限校验。
- **按权限控制访问**：接口当前仅要求登录；如需权限控制，在 Controller 方法补充 `@Perms()` 并在菜单中配置对应权限码。

## 关键文件

| 文件                                                        | 说明                                                |
| ----------------------------------------------------------- | --------------------------------------------------- |
| `apps/server/src/modules/dashboard/dashboard.controller.ts` | 4 个只读接口（登录后即可访问，未额外声明 `@Perms`） |
| `apps/server/src/modules/dashboard/dashboard.service.ts`    | 统计聚合与趋势补零逻辑                              |
| `apps/web/src/views/dashboard/index.vue`                    | 前端概览卡片与 ECharts 登录趋势图                   |

## 接口与实现

### 概览统计 `GET /dashboard/overview`

```mermaid
flowchart LR
    Req["GET /dashboard/overview"] --> Parallel["Promise.all 并行查询：用户 / 角色 / 菜单 / 任务总数、今日成功登录数、操作日志总数"]
    Parallel --> Scan["Redis SCAN auth:session:* 统计存活会话数"]
    Scan --> Merge["组装响应（含 onlineCount）"]
```

- 今日登录数以服务端当天 00:00 为起点，仅统计 `status=1`。
- 在线人数通过 `scanKeys('auth:session:*')` 统计 Redis 中仍存活的登录会话数量，不使用 `KEYS` 避免阻塞；会话 TTL 与 refreshToken 有效期一致，因此该值是「会话未过期」的用户数而非实时在线连接数。

### 登录趋势 `GET /dashboard/login-trend?days=7`

- `days` 通过 `DefaultValuePipe(7)` 默认为 7，Clamp 到 `1–30` 天。
- 以 `DATE_FORMAT(created_at, '%Y-%m-%d')` 分组统计 `status=1` 的登录记录，并在内存中把起始日期到今天的每一天补齐——没有数据的日期为 0。
- 返回数组元素：`{ date: 'MM-DD', fullDate: 'YYYY-MM-DD', count }`，按日期升序，前端直接用于 ECharts 折线图。

### 最近动态

- `GET /dashboard/recent-logins`：最近 6 条登录日志（按 id 倒序）。
- `GET /dashboard/recent-operations`：最近 6 条操作日志（按 id 倒序）。
