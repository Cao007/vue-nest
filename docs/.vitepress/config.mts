import path from 'node:path';
import { defineConfig, type DefaultTheme, type MarkdownRenderer } from 'vitepress';
import { withMermaid } from 'vitepress-plugin-mermaid';

/** 仓库地址与分支：用于把文档中指向源码/配置的相对链接改写为 GitHub 链接 */
const REPO_URL = process.env.DOCS_REPO_URL || 'https://github.com/Cao007/vue-nest';
const REPO_BRANCH = process.env.DOCS_REPO_BRANCH || 'main';
const REPO_BLOB = `${REPO_URL}/blob/${REPO_BRANCH}/`;

/**
 * 文档站在 docs/ 内构建，而部分文档链接指向 docs 之外的源码、Dockerfile、脚本等。
 * 这里只改写「指向 docs 之外」以及生成的 openapi.json 链接，其余站内链接仍交给 VitePress 解析。
 */
function rewriteRepoLinks(md: MarkdownRenderer): void {
  md.core.ruler.after('inline', 'rewrite-repo-links', (state) => {
    const relativePath = (state.env as { relativePath?: string }).relativePath;
    if (!relativePath) return;
    const pageDir = path.posix.dirname(relativePath);

    for (const token of state.tokens) {
      if (token.type !== 'inline' || !token.children) continue;
      for (const child of token.children) {
        if (child.type !== 'link_open') continue;
        const href = child.attrGet('href');
        if (!href || href.startsWith('#') || /^(https?:|mailto:)/.test(href)) continue;

        const [rawTarget, anchor] = href.split('#');
        if (!rawTarget) continue;

        const resolved = path.posix.normalize(path.posix.join(pageDir, rawTarget));
        const isRepoFile = resolved.startsWith('..') || resolved === 'openapi.json';
        if (!isRepoFile) continue;

        const repoPath =
          resolved === 'openapi.json' ? 'docs/openapi.json' : resolved.replace(/^(\.\.\/)+/, '');
        const hash = anchor ? `#${anchor}` : '';
        child.attrSet('href', `${REPO_BLOB}${repoPath}${hash}`);
      }
    }
  });
}

const sidebar: DefaultTheme.SidebarItem[] = [
  {
    text: '总览',
    items: [
      { text: '文档首页', link: '/' },
      { text: '架构设计', link: '/architecture' },
      { text: '开发指南', link: '/development' },
      { text: '接口文档', link: '/api' },
      { text: '部署运维', link: '/deployment' }
    ]
  },
  {
    text: '后端模块',
    items: [
      { text: '开发入门与模板', link: '/modules/' },
      { text: '认证 auth', link: '/modules/auth' },
      { text: '权限与用户 rbac', link: '/modules/rbac' },
      { text: '字典与参数 dict-config', link: '/modules/dict-config' },
      { text: '文件 file', link: '/modules/file' },
      { text: '定时任务 job', link: '/modules/job' },
      { text: '日志 log', link: '/modules/log' },
      { text: '仪表盘 dashboard', link: '/modules/dashboard' }
    ]
  },
  {
    text: '前端',
    items: [
      { text: '页面开发入门', link: '/modules/frontend-dev' },
      { text: '公共机制', link: '/modules/frontend-core' },
      { text: '组件总览', link: '/components/' },
      { text: 'DataTable', link: '/components/data-table' },
      { text: 'TableColumnSetting', link: '/components/table-column-setting' },
      { text: 'Pagination', link: '/components/pagination' },
      { text: 'DictTag', link: '/components/dict-tag' },
      { text: 'IconPicker', link: '/components/icon-picker' },
      { text: 'useTableColumns', link: '/components/use-table-columns' }
    ]
  },
  {
    text: '参与项目',
    items: [
      { text: '贡献指南', link: `${REPO_URL}/blob/${REPO_BRANCH}/CONTRIBUTING.md` },
      { text: 'AGENTS.md（AI 协作约定）', link: `${REPO_URL}/blob/${REPO_BRANCH}/AGENTS.md` },
      { text: 'README', link: `${REPO_URL}/blob/${REPO_BRANCH}/README.md` }
    ]
  }
];

const vitepressConfig = withMermaid(
  defineConfig({
    lang: 'zh-CN',
    title: '通用中后台全栈脚手架',
    description: 'Vue 3 + Element Plus + NestJS + MySQL + Redis 的全栈中后台脚手架文档',
    // 本地预览与独立域名部署使用 /；挂载到既有站点的 /docs/ 子路径时设置 DOCS_BASE=/docs/ 重新构建
    base: process.env.DOCS_BASE || '/',
    vite: {
      optimizeDeps: {
        // mermaid 内部混合了 ESM 与 CJS 依赖，dev 模式必须整体预构建，否则会出现 default export 缺失
        include: ['mermaid']
      }
    },
    markdown: {
      config(md) {
        rewriteRepoLinks(md);
      }
    },
    themeConfig: {
      nav: [
        { text: '架构', link: '/architecture' },
        { text: '开发', link: '/development' },
        { text: '接口', link: '/api' },
        { text: '模块', link: '/modules/' },
        { text: '前端', link: '/modules/frontend-dev' },
        { text: '部署', link: '/deployment' },
        { text: 'GitHub', link: REPO_URL }
      ],
      sidebar,
      outline: { level: [2, 3], label: '本页目录' },
      search: { provider: 'local' },
      docFooter: { prev: '上一页', next: '下一页' },
      returnToTopLabel: '回到顶部',
      sidebarMenuLabel: '菜单',
      darkModeSwitchLabel: '外观',
      lightModeSwitchTitle: '切换到浅色模式',
      darkModeSwitchTitle: '切换到深色模式',
      editLink: {
        pattern: `${REPO_URL}/edit/${REPO_BRANCH}/docs/:path`,
        text: '在 GitHub 上编辑此页'
      },
      notFound: {
        title: '页面不存在',
        quote: '请检查链接是否正确，或通过左侧菜单查找文档。',
        linkText: '返回首页',
        linkLabel: '返回首页'
      },
      footer: {
        message: '内部技术文档，请勿对外公开传播'
      }
    }
  })
);

// vitepress-plugin-mermaid 会把 mermaid 的部分传递依赖追加到 optimizeDeps.include；
// pnpm 严格依赖布局下根目录无法解析这些传递依赖，会触发启动告警并把 CJS 模块以原始形态提供给浏览器。
// 这里统一改为整体预构建 mermaid，移除插件追加的零散依赖项。
if (vitepressConfig.vite?.optimizeDeps?.include) {
  vitepressConfig.vite.optimizeDeps.include = ['mermaid'];
}

export default vitepressConfig;
