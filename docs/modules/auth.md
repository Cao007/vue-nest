# 认证模块（auth）

负责登录、图形验证码、JWT 双 Token 签发与刷新、Redis 会话管理、退出与个人资料维护。登录态同时出现在服务端 `AuthService` 与前端 `request.ts` 两段逻辑中。

## 快速使用

认证模块通常不需要改代码，按场景调整配置或复用已有方法即可：

| 场景             | 做法                                                                                                          |
| ---------------- | ------------------------------------------------------------------------------------------------------------- |
| 新增登录方式     | 在 `AuthService` 中复用 `issueTokens` 与写入 `auth:session:{userId}` 的逻辑，自动兼容守卫、踢人下线与前端刷新 |
| 调整登录态时长   | 修改 `JWT_ACCESS_EXPIRES_IN`、`JWT_REFRESH_EXPIRES_IN`，会话 TTL 与前端 `expiresIn` 自动跟随；无需改代码      |
| 开关图形验证码   | 修改 `CAPTCHA_ENABLED`，接口冒烟脚本要求被测实例为 `false`                                                    |
| 保护业务接口     | 全局默认要求登录；公开接口在 Controller 方法加 `@Public()`；登录用户额外校验权限时加 `@Perms()`               |
| 获取当前登录用户 | 在 Controller 参数中使用 `@CurrentUser('userId') userId: number`                                              |

## 关键文件

| 文件                                              | 说明                                                                |
| ------------------------------------------------- | ------------------------------------------------------------------- |
| `apps/server/src/modules/auth/auth.controller.ts` | 认证接口：`captcha / login / refresh / logout / profile / password` |
| `apps/server/src/modules/auth/auth.service.ts`    | 登录校验、会话读写、双 Token 签发、刷新与改密                       |
| `apps/server/src/modules/auth/captcha.service.ts` | `svg-captcha` 生成验证码，答案存 Redis 120 秒                       |
| `apps/server/src/common/guards/jwt-auth.guard.ts` | 全局登录守卫：校验 accessToken 并比对 Redis 会话                    |
| `apps/server/src/common/utils/password.util.ts`   | 基于 Node 内置 scrypt 的密码散列与校验                              |
| `apps/web/src/api/request.ts`                     | 前端自动携带 token，401 时静默刷新并重放请求                        |
| `apps/web/src/store/user.ts`                      | 前端登录、拉取 profile、退出与本地状态清理                          |

## 登录流程

```mermaid
sequenceDiagram
    autonumber
    participant C as 客户端
    participant AC as AuthController
    participant AS as AuthService
    participant Cap as CaptchaService
    participant DB as MySQL / 日志
    participant R as Redis
    C->>AC: POST /auth/login { username, password, captchaId?, captchaCode? }
    AC->>AS: login(dto, request)
    AS->>Cap: verify(captchaId, captchaCode)
    alt CAPTCHA_ENABLED=false
        Cap-->>AS: 直接跳过
    else 验证码缺失 / 过期 / 错误
        Cap-->>AS: CAPTCHA_INVALID（验证码错误或过期）
    end
    AS->>DB: 按 username 查用户并 verifyPassword（scrypt）
    alt 用户不存在或密码错误
        AS->>DB: 写失败登录日志（status=0）
        AS-->>C: 400 LOGIN_FAILED
    else 用户被禁用（status != 1）
        AS->>DB: 写失败登录日志（status=0，账号已禁用）
        AS-->>C: 403 ACCOUNT_DISABLED
    else 校验通过
        AS->>AS: issueTokens(user, sessionId)
        AS->>R: SET auth:session:{userId} = sessionId（TTL = refresh 有效期）
        AS->>DB: 更新 lastLoginAt / lastLoginIp，写成功登录日志
        AS-->>C: { accessToken, refreshToken, expiresIn, user }
    end
```

密码散列格式为 `scrypt$<salt>$<hash>`，校验时使用 `timingSafeEqual` 防时序攻击，不引入需要本地编译的原生依赖。

## Token 与会话

- 双 Token 使用两套不同密钥（`JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET`），payload 均为 `{ sub, username, sid, type }`，其中 `type` 区分 `access` / `refresh`。
- 登录时生成 `sessionId = randomUUID()`，写入 Redis `auth:session:{userId}`，TTL 等于 refreshToken 有效期。**同一用户再次登录会覆盖旧 sessionId**，旧 token 随即失效，实现单点登录 / 踢人下线。
- 每次请求由 `JwtAuthGuard` 先校验 accessToken 签名与 `type`，再比对 Redis 中的 sessionId 是否一致；退出登录、改密、管理员重置密码、删除用户都会删除该会话，使 accessToken 立即失效。
- 会话另有绝对最长存活时间（`SESSION_MAX_AGE`，默认 30 天）：登录时写入 `auth:session-start:{userId}`，刷新只延长 `auth:session:{userId}` 而不续期起点标记，超时后必须重新登录，限制 refreshToken 泄露后的可用窗口。
- 图形验证码答错不会立即作废，但会累计该验证码的校验次数，超过 3 次即作废并要求刷新；校验通过后删除答案与计数。`GET /auth/captcha` 在功能关闭时返回 `{ enabled: false }`。
- 登录、刷新、获取验证码接口均按客户端 IP 限流（真实 IP 由 `TRUST_PROXY_HOPS` 决定）；同一 IP + 账号连续 5 次密码错误锁定 15 分钟，账号不存在时同样计数以避免枚举。

## 刷新流程

```mermaid
sequenceDiagram
    autonumber
    participant C as 客户端
    participant AC as AuthController
    participant AS as AuthService
    participant R as Redis
    participant DB as MySQL
    C->>AC: POST /auth/refresh { refreshToken }
    AC->>AS: refresh(dto)
    AS->>AS: 用 JWT_REFRESH_SECRET 验签并检查 type=refresh
    alt token 过期 / 伪造 / 类型错误
        AS-->>C: 401 重新登录
    end
    AS->>R: GET auth:session:{userId}
    alt 会话不存在或 sid 不一致
        AS-->>C: 401 登录状态已失效
    end
    AS->>DB: 查用户并校验 status=1
    AS->>AS: 用原 sid 重新签发双 Token
    AS->>R: 滑动续期会话 TTL
    AS-->>C: { accessToken, refreshToken, expiresIn }
```

- 刷新采用**滑动续期**：只要在 refreshToken 有效期内持续使用，会话随之延长。
- 刷新不会更换 sessionId，因此不会把其他已登录设备踢下线。
- 前端的 401 静默刷新与并发重放逻辑见 [前端公共机制 · 请求与静默刷新](./frontend-core.md#请求与静默刷新)。

## 退出、改密与个人资料

- `POST /auth/logout`：删除 `auth:session:{userId}`，当前 accessToken 立即失效；前端随后清空本地 token 并整页跳转 `/login`，确保动态路由被彻底清理。
- `PUT /auth/password`：校验原密码 → 校验新旧密码不同 → 更新散列 → 删除会话强制重新登录。
- `GET /auth/profile`：调用 `PermissionService.getUserAccess` 返回用户信息、角色编码、是否超管、权限码与菜单树；权限聚合细节见 [权限与用户模块](./rbac.md)。
- `PUT /auth/profile`：仅允许更新当前登录用户的头像字段，接口带 `@Log('个人中心', '更新头像')`。
