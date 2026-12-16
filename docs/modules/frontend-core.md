# 前端公共机制

前端除页面外的核心机制：统一请求与静默刷新、动态路由与守卫、权限指令、表格列偏好、字典缓存、国际化。新增页面的步骤与代码模板见 [前端页面开发](./frontend-dev.md)，页面开发约定见 [开发指南 · 前端约定](../development.md#前端约定)。

## 请求与静默刷新

文件：`apps/web/src/api/request.ts`、`apps/web/src/utils/auth.ts`。

```mermaid
flowchart TD
    Req["业务调用 request(config)"] --> Attach["请求拦截器附加 Authorization: Bearer accessToken"]
    Attach --> Resp["响应拦截器"]
    Resp --> BizOk{"HTTP 2xx 且 code = 0？"}
    BizOk -->|"是"| Unwrap["直接返回 payload.data"]
    BizOk -->|"否"| BizErr["ElMessage 提示 message 并 reject"]
    Resp -->|"HTTP 401"| IsAuth{"登录 / 刷新接口本身？"}
    IsAuth -->|"是"| Fail["提示并 reject"]
    IsAuth -->|"否"| Retried{"已重放过（_retry）？"}
    Retried -->|"是"| SessionErr["提示会话过期，清 token 跳转 /login"]
    Retried -->|"否"| Refreshing{"正在刷新中？"}
    Refreshing -->|"是"| Wait["加入等待队列 waiters"]
    Refreshing -->|"否"| DoRefresh["用原生 axios 调 POST /auth/refresh"]
    DoRefresh --> Success{"刷新成功？"}
    Success -->|"是"| Save["保存新双 Token 并唤醒等待队列"]
    Success -->|"否"| SessionErr
    Save --> Replay["用新 token 重放原请求"]
    Wait --> Replay
    Replay --> Resp
```

要点：

- `responseType === 'blob'` 的请求直接返回原始响应，不做统一解包。
- 401 刷新使用原生 `axios` 直连 `/auth/refresh`，避免进入拦截器造成递归；并发 401 通过 `waiters` 队列共享同一次刷新结果。
- 刷新失败会清理本地 token 并跳转 `/login`；成功则保留原请求配置重放一次。
- 业务失败（`code !== 0`）与网络错误由拦截器统一用 `ElMessage` 提示，业务层只需处理成功数据。

## 动态路由与权限指令

实现细节与流程图见 [权限与用户模块 · 前端实现](./rbac.md#前端实现)。简要分工：

- `store/user.ts`：保存双 Token、拉取 profile、退出时清理本地状态并整页跳转登录。
- `store/permission.ts`：保存菜单、权限码、`isSuperAdmin` 与动态路由，提供 `hasPermission()`。
- `router/dynamic.ts`：把菜单树拍平为 `Layout` 子路由，按钮类型忽略。
- `permission.ts`：全局路由守卫，首次进入拉取 profile 并挂载路由。
- `directives/index.ts`：`v-perms` 指令在无权限时移除 DOM 元素。

## 通用组件

`DataTable`、`TableColumnSetting`、`Pagination`、`DictTag` 与 `useTableColumns` 的职责、API、列偏好持久化与列表页标准示例，统一见 [前端组件文档](../components/index.md)。

## 字典缓存

```mermaid
flowchart TD
    Use["组件 / DictTag 调用 dictStore.load(code)"] --> Hit{"内存 cache 有该编码？"}
    Hit -->|"是"| Return["直接返回"]
    Hit -->|"否"| Loading{"已有进行中的请求？"}
    Loading -->|"是"| Wait["复用同一个 Promise"]
    Loading -->|"否"| Fetch["GET /system/dict/data/:code"]
    Fetch --> Store["写入 cache 并返回"]
    Store --> Return
    Wait --> Return
```

- 同一编码在一次页面会话内只请求一次；并发调用通过 `loading` Promise 去重。
- 后端 `DictService.dataByCode` 使用 `dict:version` 版本号缓存 10 分钟，字典项变更时自增版本令旧缓存失效；详见 [字典与参数模块](./dict-config.md)。
- 退出登录或切换语言不需要清空字典（值与语言无关，展示文案来自字典表）；如需强制刷新可调用 `dictStore.clear()`。

## 国际化

- 语言包位于 `src/locales/zh-CN.ts` 与 `en-US.ts`，键结构由 `schema.ts` 类型约束，新增文案必须同时补齐两种语言。
- 组件内用 `useI18n()` 的 `t()`，组件外（如路由守卫、拦截器）用 `utils/i18n.ts` 的 `translate()`；表格列通过 `labelKey` 延迟翻译。
- 语言偏好持久化在 `localStorage` 的 `app_locale`，首次访问按浏览器语言选择；切换后同步更新 Element Plus、dayjs、页面标题、菜单与面包屑。
- 后端菜单返回中文 `name` 作为兜底，内置菜单通过 `locales/menu.ts` 的 `path → key` 映射翻译。

## 布局与多页签

- `layout/index.vue` 由侧边栏、顶栏、多页签与内容区组成，侧边栏完全由权限 store 的菜单树渲染。
- `store/tags-view.ts` 维护已访问页签，路由 `afterEach` 自动添加；`AppMain.vue` 已预留 keep-alive 接入位置。
- 页签支持拖拽调整顺序（`moveViewTo`），右键可快捷关闭当前 / 其他 / 全部，首页等固定页签不可关闭。
