# 贡献指南

感谢参与改进本项目。开始前请先阅读 [README.md](./README.md)、[开发指南](./docs/development.md) 与 [AGENTS.md](./AGENTS.md)（AI 编程代理必读）。

## 开发流程

1. Fork 仓库或从 `main` 创建特性分支，分支名体现意图，如 `feat/notice-module`、`fix/uploads-404`、`docs/restructure-docs`。
2. 完成开发并按 [开发指南 · 提交前检查](./docs/development.md#提交前检查) 执行校验。
3. 提交时遵循 Conventional Commits，并带上模块 scope：

   ```text
   feat(web): 新增公告管理页面
   fix(deploy): 修正 nginx uploads 路由
   docs: 拆分并整理项目文档
   chore(deploy): 调整容器端口映射
   ```

4. 推送分支并创建 Pull Request 到 `main`，在描述中说明变更目的、影响范围和验证方式。

## 提交前检查

改动完成后按序执行 [开发指南 · 提交前检查](./docs/development.md#提交前检查) 中的命令（`pnpm check`、`pnpm build`、`pnpm format:check`）；涉及接口、实体或权限变更时追加接口冒烟。CI 运行 `quality` 与 `api-smoke` 两个 Job，详见 [CI 门禁](./docs/development.md#ci-门禁)。

## Pull Request 检查清单

- [ ] 改动聚焦单一目的，未夹带无关重构或格式化噪声
- [ ] 新增/修改的接口、实体或权限已同步更新对应文档
- [ ] 前端新增文案已同时补充 `zh-CN.ts` 与 `en-US.ts`
- [ ] 新增菜单/权限已同时更新 `apps/server/src/database/seed.ts` 与 `sys_menu`
- [ ] 实体变更已生成并提交 TypeORM 迁移文件
- [ ] 未提交 `.env`、`deploy/.env.prod`、`dist/`、`uploads/` 等敏感或生成文件
- [ ] 未手工修改 `docs/openapi.json`（由 `pnpm openapi:export` 生成）

## 安全

请勿在 Issue、PR 或日志中暴露密钥、密码与生产环境地址；发现安全问题时请私下联系维护者处理。
