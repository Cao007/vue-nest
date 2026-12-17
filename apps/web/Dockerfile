# 前端生产镜像：Vite 构建 + nginx 静态托管与反向代理
#   docker build -f apps/web/Dockerfile -t admin-scaffold/web .

############################
# 构建阶段
############################
FROM node:22-alpine AS builder

# 依赖下载源默认走国内镜像；海外环境可覆盖：
#   docker build --build-arg NPM_REGISTRY=https://registry.npmjs.org ...
ARG NPM_REGISTRY=https://registry.npmmirror.com
ENV npm_config_registry=${NPM_REGISTRY} \
  COREPACK_NPM_REGISTRY=${NPM_REGISTRY}

RUN corepack enable
WORKDIR /app

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/shared/package.json packages/shared/
COPY packages/codegen/package.json packages/codegen/
COPY apps/server/package.json apps/server/
COPY apps/web/package.json apps/web/

RUN pnpm install --frozen-lockfile --filter @admin/web...

# 前端通过 Vite 别名直连 shared 源码，需要复制 packages/shared/src
COPY packages/shared packages/shared
COPY apps/web apps/web

RUN pnpm --filter @admin/web build

############################
# 运行阶段
############################
FROM nginx:alpine AS runner

COPY deploy/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/apps/web/dist /usr/share/nginx/html

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1/ >/dev/null || exit 1

CMD ["nginx", "-g", "daemon off;"]
