# NestJS 后端生产镜像：多阶段构建，构建上下文为仓库根目录
#   docker build -f apps/server/Dockerfile -t admin-scaffold/server .

############################
# 构建阶段：装全量依赖并编译 @admin/shared + @admin/server
############################
FROM node:22-alpine AS builder

# 依赖下载源默认走国内镜像；海外环境可覆盖：
#   docker build --build-arg NPM_REGISTRY=https://registry.npmjs.org ...
ARG NPM_REGISTRY=https://registry.npmmirror.com
ENV npm_config_registry=${NPM_REGISTRY} \
  COREPACK_NPM_REGISTRY=${NPM_REGISTRY}

RUN corepack enable
WORKDIR /app

# 先只拷贝 workspace 清单，最大化利用依赖层缓存
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/shared/package.json packages/shared/
COPY packages/codegen/package.json packages/codegen/
COPY apps/server/package.json apps/server/
COPY apps/web/package.json apps/web/

RUN pnpm install --frozen-lockfile

COPY packages/shared packages/shared
COPY packages/codegen packages/codegen
COPY apps/server apps/server

# shared 与 codegen 必须先构建：后端运行时依赖二者的 dist 产物
RUN pnpm shared:build && pnpm codegen:build && pnpm --filter @admin/server build

############################
# 运行阶段：只保留生产依赖与编译产物
############################
FROM node:22-alpine AS runner

ARG NPM_REGISTRY=https://registry.npmmirror.com
ENV npm_config_registry=${NPM_REGISTRY} \
  COREPACK_NPM_REGISTRY=${NPM_REGISTRY}

ENV NODE_ENV=production
RUN corepack enable
WORKDIR /app

# 生产依赖：@admin/server 及其 workspace 依赖（@admin/shared）
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/shared/package.json packages/shared/
COPY packages/codegen/package.json packages/codegen/
COPY apps/server/package.json apps/server/
COPY apps/web/package.json apps/web/

RUN pnpm install --frozen-lockfile --prod --filter @admin/server... && pnpm store prune

COPY --from=builder /app/packages/shared/dist packages/shared/dist
COPY --from=builder /app/packages/codegen/dist packages/codegen/dist
COPY --from=builder /app/apps/server/dist apps/server/dist

# 非 root 运行；uploads 目录供 STORAGE_TYPE=local 时落盘
RUN addgroup -S -g 1001 nodeapp \
  && adduser -S -u 1001 -G nodeapp nodeapp \
  && mkdir -p /app/apps/server/uploads \
  && chown -R nodeapp:nodeapp /app/apps/server /app/packages

USER nodeapp
WORKDIR /app/apps/server

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/api/health >/dev/null || exit 1

# 先跑迁移（读 dist/database/migrations/*.js）再启动应用
CMD ["sh", "-c", "node ./node_modules/typeorm/cli.js migration:run -d dist/database/data-source.js && node dist/main.js"]
