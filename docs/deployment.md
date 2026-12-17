# 部署运维

本文说明生产环境的一键部署、首次初始化、日常发布、迁移、安全访问与故障排查。接口与迁移的通用说明分别见 [接口文档](./api.md)、[开发指南 · 数据库与迁移](./development.md#数据库与迁移)。

## 部署架构

生产环境由 [docker-compose.prod.yml](../docker-compose.prod.yml) 编排 5 个容器，Compose 项目名为 `admin-prod`：

| 服务     | 镜像 / 构建              | 对外端口                | 说明                                                                        |
| -------- | ------------------------ | ----------------------- | --------------------------------------------------------------------------- |
| `web`    | `apps/web/Dockerfile`    | `${WEB_PORT:-80}:80`    | Nginx 托管前端静态资源，反代 `/api`、`/uploads` 到 server，`/oss` 到 rustfs |
| `server` | `apps/server/Dockerfile` | 仅集群内 `expose: 3000` | 两阶段构建，非 root 运行，入口先跑迁移再启动                                |
| `mysql`  | `mysql:8.0`              | `127.0.0.1:3306`        | 仅本机回环，供 SSH 隧道访问                                                 |
| `redis`  | `redis:7-alpine`         | `127.0.0.1:6379`        | 仅本机回环，开启密码与 AOF                                                  |
| `rustfs` | `rustfs/rustfs:latest`   | `127.0.0.1:9000/9001`   | 仅本机回环：9000 为 S3 API、9001 为控制台                                   |

- 命名卷：`mysql-data`、`redis-data`、`rustfs-data`、`uploads`（`STORAGE_TYPE=local` 时的落盘位置）。
- 关键文件：[apps/server/Dockerfile](../apps/server/Dockerfile)、[apps/web/Dockerfile](../apps/web/Dockerfile)、[deploy/nginx.conf](../deploy/nginx.conf)、[deploy/.env.prod.example](../deploy/.env.prod.example)、[scripts/deploy.sh](../scripts/deploy.sh)。
- 变量注入范围：`server` 读取整份 `deploy/.env.prod`；`mysql` / `redis` / `rustfs` 只注入各自需要的变量（数据库口令、Redis 密码、`RUSTFS_*`），JWT 密钥、`SEED_ADMIN_PASSWORD`、应用侧 `OSS_*` 不再进入这三个容器。
- 基础服务的变量由 Compose 插值提供，因此所有 `up` 类命令必须带 `--env-file deploy/.env.prod`（`deploy.sh` 已内置）；漏带会导致变量为空，`mysql` 与 `redis` 会直接启动失败。

> 安全红线：公网只开放 `80`（以及启用 HTTPS 后的 `443`）。MySQL、Redis、RustFS 的端口仅绑定 `127.0.0.1`，任何时候都不要改成 `0.0.0.0` 或对公网暴露。

## 服务器准备

1. Linux 服务器，已安装 Docker Engine 与 Docker Compose v2（`docker compose version` 可用）。
2. 内存 2GB 及以上；内存偏小时建议配置 2GB swap，避免构建镜像时 OOM。
3. 防火墙 / 云安全组只放行 `22`、`80`、`443`，不要放行 `3306`、`6379`、`9000`、`9001`。
4. 私有仓库需为服务器配置只读 SSH Deploy Key 后再 `git clone` / `git pull`。

## 配置环境变量

```bash
cp deploy/.env.prod.example deploy/.env.prod
```

逐项替换 `deploy/.env.prod` 中所有 `CHANGE_ME_*` 占位符（可用 `openssl rand -hex 32` 生成密钥）：

| 配置项                                     | 要求                                                                                                   |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------ |
| `CORS_ORIGIN`                              | 必填且不能为 `*`，填写前端实际访问域名（多个用逗号分隔）                                               |
| `MYSQL_ROOT_PASSWORD` / `DB_PASSWORD`      | 两者必须完全一致，且不能使用弱口令/示例口令                                                            |
| `REDIS_PASSWORD`                           | 必填强密码                                                                                             |
| `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET` | 两者不同，长度至少 32 位，且不能使用示例/默认密钥                                                      |
| `DB_SYNCHRONIZE`                           | 必须为 `false`，表结构由迁移维护                                                                       |
| `SWAGGER_ENABLED`                          | 必须为 `false`，避免接口文档外泄                                                                       |
| `CAPTCHA_ENABLED`                          | 生产建议 `true`                                                                                        |
| `TRUST_PROXY_HOPS`                         | nginx 反代部署填 `1`；后端直接对外暴露填 `0`，影响限流与审计日志取到的真实客户端 IP                    |
| `SESSION_MAX_AGE`                          | 会话绝对最长存活时间，超过后即使一直刷新也必须重新登录（默认 `30d`）                                   |
| `STORAGE_TYPE`                             | `local` 写 uploads 卷；`oss` 走 RustFS（默认模板为 `oss`）                                             |
| `OSS_ACCESS_KEY` / `OSS_SECRET_KEY`        | 需与 `RUSTFS_ACCESS_KEY` / `RUSTFS_SECRET_KEY` 保持一致                                                |
| `OSS_PUBLIC_URL`                           | `oss` 模式填浏览器可达的公网域名或 CDN，禁止本机/内部服务地址；走同域 `/oss` 时由 Nginx 反代且桶需公读 |
| `OSS_PUBLIC_READ`                          | 默认 `false`；仅需公开读对象时显式开启                                                                 |
| `RUSTFS_CONSOLE_ENABLE`                    | `true` 开启控制台（仅经 SSH 隧道访问）                                                                 |
| `SEED_ADMIN_PASSWORD`                      | 必填，首次初始化超管账号的强密码（至少 12 位，禁止默认密码）                                           |

注意事项：

- 文件中不要留行尾注释，值也不要带引号（`docker env_file` 按字面量读取）。
- `STORAGE_TYPE=local` 时，即使 OSS 配置不生效，`OSS_PUBLIC_URL` 也必须清空——否则占位符校验会因为其仍含 `CHANGE_ME_` 而拦截部署。
- `OSS_ENDPOINT` 在集群内使用服务名 `http://rustfs:9000`；`OSS_PUBLIC_URL` 必须是浏览器可访问的地址，否则前端拿到的图片地址会指向内部服务名。
- `OSS_PUBLIC_URL` 走同域 `/oss`（模板默认值）时，[deploy/nginx.conf](../deploy/nginx.conf) 的 `location ^~ /oss/` 会把 `/oss/<bucket>/<key>` 反代到 `rustfs:9000/<bucket>/<key>`，此时桶必须公读（`OSS_PUBLIC_READ=true`）才能匿名访问；不想公开读就改用 CDN 域名或签名 URL。
- `deploy.sh` 会在启动前校验占位符、弱口令、JWT 密钥长度与差异、`DB_SYNCHRONIZE`/`SWAGGER_ENABLED`、`CORS_ORIGIN`、`SEED_ADMIN_PASSWORD` 及 `OSS_PUBLIC_URL` 等关键项，任一项不合规会直接中止部署。

## 启动与验证

```bash
# 方式一：一键部署脚本（含占位符校验）
bash scripts/deploy.sh
SKIP_BUILD=1 bash scripts/deploy.sh   # 镜像已构建过，仅启动

# 方式二：直接使用 Compose（必须带 --env-file，基础服务靠它做变量插值）
docker compose --env-file deploy/.env.prod -f docker-compose.prod.yml up -d --build
```

脚本会在启动前校验非注释行中的占位符与关键安全配置。首次构建耗时较长，启动后确认容器状态与健康检查：

```bash
docker compose -f docker-compose.prod.yml ps
curl -sf http://127.0.0.1/api/health
```

所有容器应进入 `healthy`；`web` 会在 `server` 健康检查通过后才启动，启动后可能短暂显示 `health: starting`，等待 10–30 秒属正常现象。

## 首次初始化数据

迁移会在 `server` 容器启动时自动执行，种子数据需手动执行一次：

```bash
docker compose -f docker-compose.prod.yml exec server node dist/database/seed.js
```

生产环境初始化会使用 `deploy/.env.prod` 中配置的 `SEED_ADMIN_PASSWORD` 创建 `admin` 账号，且不会创建 `demo` 演示账号；请确认该变量已设置为强密码并妥善保管。

## 域名与 HTTPS

- 将域名 A 记录解析到服务器公网 IP；`web` 容器监听 `80`，宿主机端口由 `WEB_PORT` 决定（默认 `80`，与 `deploy.sh` 打印的访问地址一致）。
- HTTPS 可在云负载均衡 / CDN 层终止，或在宿主机前置 Caddy / Nginx / Certbot 反向代理到 `127.0.0.1:80`。
- [deploy/nginx.conf](../deploy/nginx.conf) 已包含：SPA history 回退、`/api` 与 `/uploads` 反向代理、`/oss` 反向代理到 RustFS、带 hash 静态资源长缓存、`index.html` 不缓存、gzip、安全响应头（`X-Frame-Options`、`X-Content-Type-Options`、`Referrer-Policy`、`Permissions-Policy`），以及 `client_max_body_size 20m`（与后端 10MB 上传上限留余量）。
- `/uploads/`、`/oss/` 与 `/api/` 的 `location ^~` 修饰符必须保留：普通前缀 location 会被后续静态资源正则优先匹配，导致 `/uploads/xxx.jpg`、`/oss/xxx.png`、`/api` 下带扩展名的路径被误判为静态文件而 404。
- 自带 `add_header` 的 location（静态资源正则、`index.html`）已同步补齐安全响应头；新增此类 location 时也要一并补上，否则会丢掉 server 级安全头。

## 日常运维

### 更新代码与发布

```bash
git pull
# 仅前端或 Nginx 改动
docker compose --env-file deploy/.env.prod -f docker-compose.prod.yml up -d --build web
# 仅后端改动
docker compose --env-file deploy/.env.prod -f docker-compose.prod.yml up -d --build server
# 两者都有改动
docker compose --env-file deploy/.env.prod -f docker-compose.prod.yml up -d --build
```

> 仅执行 `docker restart` 不会更新代码、前端构建产物或 Nginx 配置，拉取代码后必须用 `up -d --build` 重建对应镜像。发布后浏览器强刷以清除旧缓存。

### 配置变更

修改 `deploy/.env.prod` 后执行 `docker compose --env-file deploy/.env.prod -f docker-compose.prod.yml up -d`，让受影响的容器以新环境变量重建；仅 `restart` 不会重新读取 `env_file` 与插值变量。

### 日志与启停

```bash
pnpm prod:logs                                   # 跟踪全部日志
docker compose -f docker-compose.prod.yml logs -f server
pnpm prod:down                                   # 停止，保留数据卷
docker compose -f docker-compose.prod.yml down -v # 停止并删除数据卷（慎用，会清空数据）
```

### 备份建议

```bash
# MySQL 逻辑备份
docker compose -f docker-compose.prod.yml exec mysql \
  sh -c 'mysqldump -uroot -p"$MYSQL_ROOT_PASSWORD" "$MYSQL_DATABASE"' > backup.sql

# 本地上传文件（STORAGE_TYPE=local）
docker compose -f docker-compose.prod.yml cp server:/app/apps/server/uploads ./uploads-backup
```

`rustfs-data` 与 `mysql-data` 卷按需定期快照；恢复前请先停止写入。

## 远程访问数据库与 RustFS

MySQL、Redis、RustFS 控制台的端口只绑定在服务器本机回环，推荐通过本地 SSH 隧道访问，禁止在服务器上部署 GUI 容器或在安全组放行这些端口。

```bash
# MySQL → 本地 13306
ssh -N -L 13306:127.0.0.1:3306 <user>@<server>
# Redis → 本地 16379
ssh -N -L 16379:127.0.0.1:6379 <user>@<server>
# RustFS 控制台 → 本地 19001
ssh -N -L 19001:127.0.0.1:9001 <user>@<server>
```

- Navicat 等工具既可连接隧道映射后的 `127.0.0.1:13306`（账号密码为 `deploy/.env.prod` 中的数据库配置），也可直接使用工具内置的「SSH 隧道」页签。
- SSH 登录时密码无回显是正常现象；隧道建立后保持终端窗口开启。
- 访问 RustFS 控制台前确认 `deploy/.env.prod` 中 `RUSTFS_CONSOLE_ENABLE=true` 并已重建 `rustfs` 容器；浏览器打开 `http://127.0.0.1:19001`，账号密码为 `RUSTFS_ACCESS_KEY` / `RUSTFS_SECRET_KEY`。
- 当 `STORAGE_TYPE=local` 时文件保存在 `uploads` 卷中，RustFS 控制台内没有文件属正常现象。

## 内部文档站

仓库内 `docs/` 可直接用 VitePress 构建为带全文搜索与 Mermaid 渲染的静态站点。站内包含部署架构与安全细节，**请仅在内网访问**，不要直接暴露公网。

`docs/.vitepress/dist` 属于构建产物，已加入 `.gitignore`、`.prettierignore` 与 `.dockerignore`，不提交也不会打进业务镜像。

```bash
pnpm docs:build                      # 独立域名或内网端口，部署在根路径 /
DOCS_BASE=/docs/ pnpm docs:build     # 挂载到既有 Nginx 的 /docs/ 子路径（base 必须与访问路径一致）
```

将构建产物同步到宿主机后，在既有 Nginx 中增加访问受控的配置（示例挂载在 `/docs/`）：

```bash
rsync -a --delete docs/.vitepress/dist/ /var/www/docs/
```

```nginx
location ^~ /docs/ {
    root /var/www;                 # 构建产物位于 /var/www/docs/
    index index.html;
    try_files $uri $uri.html $uri/ /docs/index.html;

    # 方式一：按来源网段限制（按实际内网网段调整）
    allow 10.0.0.0/8;
    allow 192.168.0.0/16;
    allow 127.0.0.1;
    deny all;

    # 方式二：改用 HTTP Basic Auth（启用时删除上方 allow / deny）
    # auth_basic "Internal Docs";
    # auth_basic_user_file /etc/nginx/.htpasswd_docs;
}
```

- 不挂载子路径时，把产物作为独立内网站点的根目录即可，无需设置 `DOCS_BASE`。
- 不要把文档站放进 `docker-compose.prod.yml` 的公开 `web` 容器，除非同时配置了访问限制。
- 文档中指向源码与配置的相对链接在站点构建时会自动改写为 GitHub 仓库地址（默认 `https://github.com/Cao007/vue-nest/blob/main/`）；仓库地址或默认分支变化时可设置 `DOCS_REPO_URL` / `DOCS_REPO_BRANCH` 后重新构建。

## 故障排查

| 现象                               | 原因与处理                                                                                                               |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `/uploads/xxx.jpg` 返回 404        | 检查 Nginx 是否保留 `location ^~ /uploads/`；代码更新后需 `up -d --build web` 重建镜像                                   |
| `/oss/xxx.png` 返回 403 / 404      | 检查 Nginx 是否保留 `location ^~ /oss/`；走同域 `/oss` 时桶需公读（`OSS_PUBLIC_READ=true`），否则改用 CDN 域名或签名 URL |
| `mysql` / `redis` 启动即退出       | 直接执行 Compose 时漏带 `--env-file deploy/.env.prod`，基础服务变量为空；补上参数后重试                                  |
| 前端改动未生效                     | `docker restart` 不会更新镜像，需重建 `web`；再对浏览器强制刷新                                                          |
| `web` 容器一直 `health: starting`  | 健康检查有启动宽限期，等待 10–30 秒后复查 `docker compose ... ps`                                                        |
| `deploy.sh` 报仍有 `CHANGE_ME_*`   | 检查 `deploy/.env.prod` 非注释行；`STORAGE_TYPE=local` 时记得把 `OSS_PUBLIC_URL` 置空                                    |
| 前端拿到的图片地址是 `rustfs:9000` | `OSS_PUBLIC_URL` 未配置为浏览器可达的公网域名或 CDN                                                                      |
| 80 / 443 端口被占用                | 用 `ss -lntp` 或 `docker ps` 排查宿主机已有 Nginx / Web 服务，释放端口或调整映射                                         |
| 容器频繁重启 / 构建时进程被杀      | 内存不足，检查 `docker logs <container>` 与 `dmesg`，增加 swap 或内存                                                    |
| `rustfs` 容器无法启动              | 确认 `deploy/.env.prod` 中 `RUSTFS_ACCESS_KEY` / `RUSTFS_SECRET_KEY` 已替换且与 OSS 配置一致                             |

## 生产上线检查清单

- [ ] `DB_SYNCHRONIZE=false`、`SWAGGER_ENABLED=false`
- [ ] MySQL / Redis 使用强密码，`DB_PASSWORD` 与 `MYSQL_ROOT_PASSWORD` 一致
- [ ] 两套 JWT 密钥已替换且互不相同（≥ 32 位）
- [ ] 默认账号密码已修改，`CAPTCHA_ENABLED=true`
- [ ] 对象存储密钥已替换；走同域 `/oss` 时 `OSS_PUBLIC_READ=true`，使用 CDN 或私有读时保持 `false`
- [ ] 安全组 / 防火墙仅放行 22、80、443，数据库、Redis、RustFS 端口未对公网暴露
- [ ] 已配置数据库与上传目录备份，并验证过恢复流程
- [ ] 若部署了文档站，已限制为内网网段或启用 Basic Auth，未对公网开放
