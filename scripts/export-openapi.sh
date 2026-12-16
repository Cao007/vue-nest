#!/usr/bin/env bash
# 从运行中的后端导出 OpenAPI 文档，供 Apifox「导入 OpenAPI / 定时同步」使用。
# 用法：
#   pnpm db:up && pnpm dev:server   # 另开终端保持后端运行（需 SWAGGER_ENABLED=true）
#   pnpm openapi:export             # 生成 docs/openapi.json
# 可通过环境变量覆盖：API_BASE、API_PREFIX、OUT_FILE
set -euo pipefail

API_BASE="${API_BASE:-http://127.0.0.1:3000}"
API_PREFIX="${API_PREFIX:-api}"
OUT_FILE="${OUT_FILE:-docs/openapi.json}"
SOURCE_URL="${API_BASE%/}/${API_PREFIX}/docs-json"

TMP_FILE="$(mktemp -t openapi).json"
trap 'rm -f "$TMP_FILE"' EXIT

if ! curl -sf --max-time 10 "$SOURCE_URL" -o "$TMP_FILE"; then
  echo "无法从 $SOURCE_URL 读取 OpenAPI 文档。" >&2
  echo "请确认：1) MySQL/Redis 已启动（pnpm db:up）2) 后端已运行（pnpm dev:server）3) apps/server/.env 中 SWAGGER_ENABLED=true" >&2
  exit 1
fi

mkdir -p "$(dirname "$OUT_FILE")"

node -e '
const fs = require("node:fs");
const [src, dest] = process.argv.slice(1);
const doc = JSON.parse(fs.readFileSync(src, "utf8"));
if (!doc.openapi) {
  console.error("响应不是 OpenAPI 文档，请检查 SWAGGER_ENABLED 配置");
  process.exit(1);
}
fs.writeFileSync(dest, JSON.stringify(doc, null, 2) + "\n");
const routes = Object.values(doc.paths || {}).reduce((sum, item) => sum + Object.keys(item).length, 0);
console.log(`已导出 ${routes} 个接口 -> ${dest}`);
' "$TMP_FILE" "$OUT_FILE"
