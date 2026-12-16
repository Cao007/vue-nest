# 权限与用户模块（user / role / menu / permission）

实现菜单 / 按钮级 RBAC：用户关联角色、角色关联菜单，菜单中的 `permission` 字段作为权限码，由 `PermissionService` 聚合后供后端守卫与前端页面共同消费。

## 快速使用

### 给接口加权限

1. Controller 方法加 `@Perms('模块:资源:动作')`，可传多个权限码，满足任意一个即可。
2. 在「系统管理 → 菜单管理」新增 `button` 类型菜单，或在 `apps/server/src/database/seed.ts` 的 `MENU_SEEDS` 中补充（两者需保持一致）。
3. 在「角色管理 → 分配权限」勾选该按钮并重新登录；超管无需授权，直接放行。

新增业务模块的完整菜单与权限写法见 [后端模块开发 · 配置菜单与权限](./index.md#新增一个业务模块)。

### 前端按钮权限

```html
<el-button v-perms="'system:user:create'">新增</el-button>
<el-button v-perms="['system:user:update', 'system:user:reset']">编辑</el-button>
```

### 权限数据变更后刷新缓存

用户、角色、菜单及其关联关系变化时需调用 `PermissionService.bumpVersion()` 自增权限版本号（管理端各 Service 已内置调用）；自定义模块若改动权限相关表，也要在写操作后调用。

### 数据权限（预留）

当前仅做菜单 / 按钮级校验；如需部门数据范围，可在 `PermissionService` 的权限快照中增加数据范围字段，并在 Service 层拼接查询条件。

## 关键文件

| 文件                                                        | 说明                                                    |
| ----------------------------------------------------------- | ------------------------------------------------------- |
| `apps/server/src/modules/permission/permission.service.ts`  | 权限快照聚合、Redis 缓存与版本失效                      |
| `apps/server/src/common/guards/permission.guard.ts`         | 全局权限守卫：检查 `@Perms()` 声明，超管直通            |
| `apps/server/src/modules/user/user.service.ts`              | 用户 CRUD、重置密码、分配角色，变更后 bump 权限版本     |
| `apps/server/src/modules/role/role.service.ts`              | 角色 CRUD、菜单授权，内置超管角色保护                   |
| `apps/server/src/modules/menu/menu.service.ts`              | 目录 / 页面 / 按钮三级菜单、树构建、环检测与引用校验    |
| `apps/server/src/common/utils/cache-key.ts`                 | 会话、验证码、权限版本、权限快照等 Redis Key 的统一收口 |
| `apps/web/src/store/permission.ts`、`src/router/dynamic.ts` | 前端保存权限码、由菜单树生成动态路由                    |
| `apps/web/src/directives/index.ts`                          | `v-perms` 按钮级权限指令                                |
| `apps/server/src/database/seed.ts`                          | 初始化菜单、角色与管理员账号                            |

## 数据模型

```mermaid
erDiagram
    SYS_USER ||--o{ SYS_USER_ROLE : "关联"
    SYS_ROLE ||--o{ SYS_USER_ROLE : "关联"
    SYS_ROLE ||--o{ SYS_ROLE_MENU : "授权"
    SYS_MENU ||--o{ SYS_ROLE_MENU : "被分配"
    SYS_MENU ||--o{ SYS_MENU : "父子目录"
```

- 菜单 `type` 分为 `dir`（目录）、`menu`（页面）、`button`（按钮）；`button` 不参与前端路由与侧边栏渲染，只提供权限码。
- 菜单主要字段：`path`、`component`、`permission`、`icon`、`sort`、`status`、`visible`、`keepAlive`、`parentId`。页面类型必须填 `path` 与 `component`，目录必须填 `path`，按钮必须填 `permission`。
- 权限判定只看 `status=1` 的角色与菜单；角色编码 `super_admin` 被识别为超级管理员。

## 权限聚合与缓存

```mermaid
flowchart TD
    Req["请求进入 PermissionGuard"] --> HasMeta{"接口是否声明 @Perms？"}
    HasMeta -->|"否"| Pass["放行"]
    HasMeta -->|"是"| Access["PermissionService.getUserAccess(userId)"]
    Access --> Ver["读取 Redis perm:version"]
    Ver --> Cache{"perm:user:{userId}:v{version} 命中？"}
    Cache -->|"是"| Check
    Cache -->|"否"| Query["查询用户 + 启用角色 + 启用菜单"]
    Query --> Super{"含 super_admin 角色？"}
    Super -->|"是"| AllMenus["额外收集全部启用菜单"]
    Super -->|"否"| RoleMenus["收集该用户角色关联的启用菜单"]
    AllMenus --> Build["提取权限码 + buildTree 生成菜单树"]
    RoleMenus --> Build
    Build --> Save["写入 Redis，TTL 300 秒"]
    Save --> Check{"isSuperAdmin 或 拥有任一 required 权限？"}
    Check -->|"是"| Pass
    Check -->|"否"| Deny["403 FORBIDDEN"]
```

- `@Perms()` 支持声明多个权限码，满足任意一个即可访问。
- 超级管理员直接跳过权限码比对，并在聚合时额外拿到全部启用菜单，因此无需逐个授权。
- 缓存 Key 带版本号：`perm:user:{userId}:v{version}`。角色、菜单、用户及其关联关系发生变化时调用 `PermissionService.bumpVersion()` 自增 `perm:version`，旧快照自然失效，无需遍历删除缓存。

触发 `bumpVersion()` 的操作：

| 模块     | 操作                                                               |
| -------- | ------------------------------------------------------------------ |
| `user`   | 新增、更新、删除用户，分配角色                                     |
| `role`   | 更新、删除角色，分配菜单                                           |
| `menu`   | 新增、更新、删除菜单                                               |
| 定时任务 | 内置处理器 `refresh-permission-cache` 可手动或定时刷新权限缓存版本 |

## 管理端业务规则

### 用户管理（UserService）

- 创建与改名校验 `username` 唯一；创建时密码经 scrypt 散列入库；输出统一通过 `toVO` 剔除密码字段。
- 删除限制：不能删除当前登录账号、内置 `admin` 账号、拥有 `super_admin` 角色的账号；删除后同时删除该用户会话。
- 重置密码：更新散列后删除 `auth:session:{id}`，强制该用户重新登录。

### 角色管理（RoleService）

- 角色编码 `code` 唯一；内置 `super_admin` 的编码不可修改、角色不可删除。
- 角色下仍有关联用户时禁止删除，提示先解除关联（直接统计 `sys_user_role`）。

### 菜单管理（MenuService）

- 创建 / 更新时按类型校验必填字段；父级必须是存在的非按钮菜单。
- 更新父级时校验不能指向自己，也不能指向自己的子孙节点（防止树形成环）。
- 删除前校验是否存在子菜单、是否已分配给角色，存在则拒绝删除。
- 菜单变更后 bump 权限版本，并使前端重新拉取 profile 后生效。

> 新增菜单 / 权限必须同时修改 `apps/server/src/database/seed.ts` 与数据库 `sys_menu` 表；只改一处会导致 `v-perms` 与动态路由不一致。

## 前端实现

### 动态路由与路由守卫

```mermaid
flowchart TD
    Nav["触发路由跳转"] --> Token{"本地存在 accessToken？"}
    Token -->|"否"| ToLogin["跳转 /login?redirect=原路径"]
    Token -->|"是"| OnLogin{"目标是 /login？"}
    OnLogin -->|"是"| ToHome["跳转 /"]
    OnLogin -->|"否"| Loaded{"permissionStore.loaded？"}
    Loaded -->|"是"| Allow["放行"]
    Loaded -->|"否"| Fetch["GET /auth/profile 拉取用户 + 权限码 + 菜单树"]
    Fetch -->|"失败"| Clear["清空 token 与权限状态"]
    Clear --> ToLogin
    Fetch -->|"成功"| Build["setProfile：buildDynamicRoutes 拍平非按钮菜单"]
    Build --> Add["router.addRoute('Layout', route) 并挂载 CatchAll → /404"]
    Add --> Reenter["return { ...to, replace: true } 重新进入目标路由"]
```

- `buildDynamicRoutes` 使用 `import.meta.glob('../views/**/*.vue')` 解析菜单的 `component`，支持 `system/user/index` 或 `system/user` 写法；找不到组件时只打印警告并跳过。
- 路由统一挂到 `Layout` 下，路径直接使用后端绝对路径，避免多级菜单嵌套带来的相对路径换算；路由 `meta` 携带 `title / icon / keepAlive / hidden / menuId`。
- 退出登录采用整页跳转 `window.location.href = '/login'`，确保已注册的动态路由和内存状态被彻底重置。

### 按钮级权限指令

`v-perms` 在元素挂载时读取 `permissionStore`：超管直接保留元素；否则支持字符串或数组（任意一个满足即可），无权限时从 DOM 移除元素。用法见上方 [快速使用 · 前端按钮权限](#前端按钮权限)。
