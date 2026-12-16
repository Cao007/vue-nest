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

# 2. 构建并启动
if [ "${SKIP_BUILD:-0}" = "1" ]; then
  info "跳过构建，直接启动服务"
  docker compose -f "$COMPOSE_FILE" up -d
else
  info "构建镜像并启动服务（首次构建耗时较长）"
  docker compose -f "$COMPOSE_FILE" up -d --build
fi

# 3. 输出结果
if [ "$WEB_PORT" = "80" ]; then
  WEB_URL="http://127.0.0.1"
else
  WEB_URL="http://127.0.0.1:${WEB_PORT}"
fi

info "当前服务状态："
docker compose -f "$COMPOSE_FILE" ps

info "访问地址：${WEB_URL}/  （接口前缀 /api）"
info "健康检查：curl -sf ${WEB_URL}/api/health"
info "查看日志：docker compose -f $COMPOSE_FILE logs -f server"
info "停止服务：docker compose -f $COMPOSE_FILE down   （加 -v 会一并删除数据卷，慎用）"
