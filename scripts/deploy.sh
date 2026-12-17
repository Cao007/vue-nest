#!/usr/bin/env bash
# 一键部署：构建镜像并以生产编排启动全部服务
# 用法：
#   bash scripts/deploy.sh            # 构建 + 启动
#   SKIP_BUILD=1 bash scripts/deploy.sh   # 仅启动（镜像已构建过）
set -euo pipefail

cd "$(dirname "$0")/.."
ROOT_DIR=$(pwd)
COMPOSE_FILE="docker-compose.prod.yml"
ENV_FILE="deploy/.env.prod"
WEB_PORT="${WEB_PORT:-80}"

info() { printf '\033[32m[deploy]\033[0m %s\n' "$*"; }
fail() { printf '\033[31m[deploy]\033[0m %s\n' "$*" >&2; exit 1; }

# 1. 前置检查
command -v docker >/dev/null 2>&1 || fail "未找到 docker 命令，请先安装 Docker"
docker info >/dev/null 2>&1 || fail "Docker 未运行或当前用户无权限，请先启动 Docker"
docker compose version >/dev/null 2>&1 || fail "未找到 docker compose 插件（需要 Docker Compose v2+）"
[ -f "$COMPOSE_FILE" ] || fail "未找到编排文件 ${ROOT_DIR}/${COMPOSE_FILE}"

if [ ! -f "$ENV_FILE" ]; then
  fail "缺少环境变量文件 ${ROOT_DIR}/${ENV_FILE}，请先执行：
        cp deploy/.env.prod.example deploy/.env.prod
      然后替换其中所有 CHANGE_ME_* 占位符"
fi

# 只校验生效行，忽略注释里的示例占位符
if grep -v '^[[:space:]]*#' "$ENV_FILE" | grep -q 'CHANGE_ME_'; then
  fail "${ENV_FILE} 中仍有未替换的 CHANGE_ME_* 占位符，请先补全密钥后再部署"
fi

# 读取 .env 中某个 key 的值（忽略注释行，取第一个匹配）
env_value() {
  awk -F= -v key="$1" '
    /^[[:space:]]*#/ { next }
    $1 == key { sub(/^[^=]*=/, ""); print; exit }
  ' "$ENV_FILE"
}

# 弱口令/示例口令校验：过短、纯字母数字组合或包含常见弱口令片段
is_weak_secret() {
  local value="$1"
  local min_length="${2:-12}"
  [ "${#value}" -lt "$min_length" ] && return 0
  printf '%s' "$value" | grep -Eiq '(password|passwd|123456|qwerty|admin|changeme|change_me|prod_test|prod_redis|rustfs|example)' && return 0
  return 1
}

DB_SYNCHRONIZE_VALUE=$(env_value DB_SYNCHRONIZE)
[ "$DB_SYNCHRONIZE_VALUE" = "false" ] || fail "生产环境必须设置 DB_SYNCHRONIZE=false，表结构由迁移维护"

SWAGGER_ENABLED_VALUE=$(env_value SWAGGER_ENABLED)
[ "$SWAGGER_ENABLED_VALUE" = "false" ] || fail "生产环境必须设置 SWAGGER_ENABLED=false，避免接口文档外泄"

CORS_ORIGIN_VALUE=$(env_value CORS_ORIGIN)
[ -n "$CORS_ORIGIN_VALUE" ] && [ "$CORS_ORIGIN_VALUE" != "*" ] || fail "生产环境 CORS_ORIGIN 不能为空或 *，请填写前端实际域名"

MYSQL_ROOT_PASSWORD_VALUE=$(env_value MYSQL_ROOT_PASSWORD)
DB_PASSWORD_VALUE=$(env_value DB_PASSWORD)
[ "$MYSQL_ROOT_PASSWORD_VALUE" = "$DB_PASSWORD_VALUE" ] || fail "MYSQL_ROOT_PASSWORD 与 DB_PASSWORD 必须保持一致"
is_weak_secret "$DB_PASSWORD_VALUE" 12 && fail "MYSQL_ROOT_PASSWORD / DB_PASSWORD 过于简单，请更换为强随机密码"

REDIS_PASSWORD_VALUE=$(env_value REDIS_PASSWORD)
[ -n "$REDIS_PASSWORD_VALUE" ] || fail "生产环境必须设置 REDIS_PASSWORD"
is_weak_secret "$REDIS_PASSWORD_VALUE" 12 && fail "REDIS_PASSWORD 过于简单，请更换为强随机密码"

JWT_ACCESS_SECRET_VALUE=$(env_value JWT_ACCESS_SECRET)
JWT_REFRESH_SECRET_VALUE=$(env_value JWT_REFRESH_SECRET)
[ "${#JWT_ACCESS_SECRET_VALUE}" -ge 32 ] || fail "JWT_ACCESS_SECRET 长度至少 32 位"
[ "${#JWT_REFRESH_SECRET_VALUE}" -ge 32 ] || fail "JWT_REFRESH_SECRET 长度至少 32 位"
[ "$JWT_ACCESS_SECRET_VALUE" != "$JWT_REFRESH_SECRET_VALUE" ] || fail "JWT_ACCESS_SECRET 与 JWT_REFRESH_SECRET 不能相同"
printf '%s' "$JWT_ACCESS_SECRET_VALUE" | grep -Eiq '(change_me|dev_access_secret|prod_access_secret|prod_refresh_secret)' && fail "JWT_ACCESS_SECRET 使用了示例或默认密钥"
printf '%s' "$JWT_REFRESH_SECRET_VALUE" | grep -Eiq '(change_me|dev_refresh_secret|prod_access_secret|prod_refresh_secret)' && fail "JWT_REFRESH_SECRET 使用了示例或默认密钥"

SEED_ADMIN_PASSWORD_VALUE=$(env_value SEED_ADMIN_PASSWORD)
[ -n "$SEED_ADMIN_PASSWORD_VALUE" ] || fail "生产环境必须设置 SEED_ADMIN_PASSWORD（首次初始化超管账号使用）"
is_weak_secret "$SEED_ADMIN_PASSWORD_VALUE" 12 && fail "SEED_ADMIN_PASSWORD 过于简单或使用了默认密码"

OSS_ACCESS_KEY_VALUE=$(env_value OSS_ACCESS_KEY)
OSS_SECRET_KEY_VALUE=$(env_value OSS_SECRET_KEY)
RUSTFS_ACCESS_KEY_VALUE=$(env_value RUSTFS_ACCESS_KEY)
RUSTFS_SECRET_KEY_VALUE=$(env_value RUSTFS_SECRET_KEY)
[ -n "$OSS_ACCESS_KEY_VALUE" ] && [ -n "$OSS_SECRET_KEY_VALUE" ] || fail "必须配置 OSS_ACCESS_KEY / OSS_SECRET_KEY"
[ "$OSS_ACCESS_KEY_VALUE" = "$RUSTFS_ACCESS_KEY_VALUE" ] || fail "OSS_ACCESS_KEY 与 RUSTFS_ACCESS_KEY 必须保持一致"
[ "$OSS_SECRET_KEY_VALUE" = "$RUSTFS_SECRET_KEY_VALUE" ] || fail "OSS_SECRET_KEY 与 RUSTFS_SECRET_KEY 必须保持一致"
is_weak_secret "$OSS_SECRET_KEY_VALUE" 12 && fail "OSS_SECRET_KEY / RUSTFS_SECRET_KEY 过于简单，请更换为强随机密钥"

OSS_PUBLIC_URL_VALUE=$(env_value OSS_PUBLIC_URL)
[ -n "$OSS_PUBLIC_URL_VALUE" ] || fail "OSS_PUBLIC_URL 不能为空"
printf '%s' "$OSS_PUBLIC_URL_VALUE" | grep -Eiq '^(https?://)?(127\.0\.0\.1|localhost)([:/]|$)|rustfs:' && fail "OSS_PUBLIC_URL 不能指向本机或内部服务地址，请填写浏览器可访问的公网地址"

# 2. 构建并启动
# --env-file 供 compose 做变量插值（基础服务只注入各自需要的变量），不能省略
if [ "${SKIP_BUILD:-0}" = "1" ]; then
  info "跳过构建，直接启动服务"
  docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" up -d
else
  info "构建镜像并启动服务（首次构建耗时较长）"
  docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" up -d --build
fi

# 3. 输出结果
if [ "$WEB_PORT" = "80" ]; then
  WEB_URL="http://127.0.0.1"
else
  WEB_URL="http://127.0.0.1:${WEB_PORT}"
fi

info "当前服务状态："
docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" ps

info "访问地址：${WEB_URL}/  （接口前缀 /api）"
info "健康检查：curl -sf ${WEB_URL}/api/health"
info "查看日志：docker compose -f $COMPOSE_FILE logs -f server"
info "停止服务：docker compose -f $COMPOSE_FILE down   （加 -v 会一并删除数据卷，慎用）"
