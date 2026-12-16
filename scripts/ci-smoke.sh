#!/usr/bin/env bash
#
# 接口冒烟测试：CI 门禁与本地联调共用。
# 前置条件：MySQL/Redis 已就绪、后端已启动、CAPTCHA_ENABLED=false。
# 用法：API_BASE=http://127.0.0.1:3000/api bash scripts/ci-smoke.sh
#
set -euo pipefail

API="${API_BASE:-http://127.0.0.1:3000/api}"

log() { printf '\n== %s ==\n' "$1"; }
fail() {
  printf 'FAIL: %s\n' "$1" >&2
  exit 1
}

# 从 stdin 的 JSON 中取值，用法：printf '%s' "$JSON" | json_value 'd["data"]["status"]'
json_value() {
  python3 -c "import sys,json;d=json.load(sys.stdin);print($1)" 2>/dev/null
}

# 断言接口返回的业务码为 0
assert_code_zero() {
  local body="$1"
  local label="$2"
  local code
  code=$(printf '%s' "$body" | json_value 'd["code"]')
  [ "$code" = "0" ] || fail "$label 业务码非 0：$body"
}

log '1/7 健康检查'
HEALTH=$(curl -fsS "$API/health") || fail '健康检查接口不可达'
STATUS=$(printf '%s' "$HEALTH" | json_value 'd["data"]["status"]')
[ "$STATUS" = "ok" ] || fail "健康检查状态异常：$HEALTH"

log '2/7 登录并校验权限快照'
CAPTCHA_ENABLED=$(curl -fsS "$API/auth/captcha" | json_value 'd["data"]["enabled"]')
[ "$CAPTCHA_ENABLED" = "False" ] || fail "冒烟测试要求关闭验证码（CAPTCHA_ENABLED=false），当前：$CAPTCHA_ENABLED"

LOGIN=$(curl -fsS -X POST "$API/auth/login" -H 'Content-Type: application/json' \
  -d '{"username":"admin","password":"Admin@123456"}')
assert_code_zero "$LOGIN" 'admin 登录'
TOKEN=$(printf '%s' "$LOGIN" | json_value 'd["data"]["accessToken"]')
[ -n "$TOKEN" ] || fail "未获取到 accessToken：$LOGIN"
AUTH="Authorization: Bearer $TOKEN"

PROFILE=$(curl -fsS "$API/auth/profile" -H "$AUTH")
assert_code_zero "$PROFILE" '获取个人信息'
PERMISSION_COUNT=$(printf '%s' "$PROFILE" | json_value 'len(d["data"]["permissions"])')
MENU_COUNT=$(printf '%s' "$PROFILE" | json_value 'len(d["data"]["menus"])')
[ "$PERMISSION_COUNT" -gt 0 ] || fail '管理员权限码为空'
[ "$MENU_COUNT" -gt 0 ] || fail '管理员菜单为空'
printf '权限码 %s 项，顶级菜单 %s 个\n' "$PERMISSION_COUNT" "$MENU_COUNT"

log '3/7 管理员接口访问'
USERS=$(curl -fsS "$API/system/users?page=1&pageSize=5" -H "$AUTH")
assert_code_zero "$USERS" '用户列表'
USER_TOTAL=$(printf '%s' "$USERS" | json_value 'd["data"]["total"]')
[ "$USER_TOTAL" -ge 2 ] || fail "初始用户数量异常：$USER_TOTAL"

DICT=$(curl -fsS "$API/system/dict/data/user_status" -H "$AUTH")
assert_code_zero "$DICT" '字典数据'
DICT_SIZE=$(printf '%s' "$DICT" | json_value 'len(d["data"])')
[ "$DICT_SIZE" -ge 2 ] || fail "字典 user_status 数据异常：$DICT_SIZE"

log '4/7 写操作（新增并删除用户）'
USERNAME="ci_smoke_$(date +%s)"
CREATE=$(curl -fsS -X POST "$API/system/users" -H "$AUTH" -H 'Content-Type: application/json' \
  -d "{\"username\":\"$USERNAME\",\"password\":\"Ci@123456\",\"nickname\":\"CI 冒烟用户\",\"status\":1}")
assert_code_zero "$CREATE" '新增用户'
NEW_ID=$(printf '%s' "$CREATE" | json_value 'd["data"]["id"]')
[ -n "$NEW_ID" ] || fail "新增用户未返回 id：$CREATE"

DELETE_CODE=$(curl -s -o /dev/null -w '%{http_code}' -X DELETE "$API/system/users/$NEW_ID" -H "$AUTH")
[ "$DELETE_CODE" = "200" ] || fail "删除用户失败，HTTP $DELETE_CODE"

log '5/7 权限隔离（demo 账号应被拒绝）'
DEMO_LOGIN=$(curl -fsS -X POST "$API/auth/login" -H 'Content-Type: application/json' \
  -d '{"username":"demo","password":"Demo@123456"}')
assert_code_zero "$DEMO_LOGIN" 'demo 登录'
DEMO_TOKEN=$(printf '%s' "$DEMO_LOGIN" | json_value 'd["data"]["accessToken"]')
FORBIDDEN_CODE=$(curl -s -o /dev/null -w '%{http_code}' "$API/system/users" \
  -H "Authorization: Bearer $DEMO_TOKEN")
[ "$FORBIDDEN_CODE" = "403" ] || fail "demo 访问用户管理应为 403，实际 $FORBIDDEN_CODE"

UNAUTH_CODE=$(curl -s -o /dev/null -w '%{http_code}' "$API/system/users")
[ "$UNAUTH_CODE" = "401" ] || fail "未登录访问应为 401，实际 $UNAUTH_CODE"

log '6/7 定时任务入队'
JOB_RUN=$(curl -fsS -X POST "$API/system/jobs/1/run" -H "$AUTH")
assert_code_zero "$JOB_RUN" '手动执行任务'
QUEUED=$(printf '%s' "$JOB_RUN" | json_value 'd["data"]["queued"]')
[ "$QUEUED" = "True" ] || fail "任务未入队：$JOB_RUN"

log '7/7 操作日志落库'
sleep 1
LOGS=$(curl -fsS "$API/system/logs/operations?page=1&pageSize=5" -H "$AUTH")
assert_code_zero "$LOGS" '操作日志'
LOG_TOTAL=$(printf '%s' "$LOGS" | json_value 'd["data"]["total"]')
[ "$LOG_TOTAL" -ge 1 ] || fail '操作日志为空，@Log 拦截器可能未生效'

printf '\n全部冒烟用例通过 ✅\n'
