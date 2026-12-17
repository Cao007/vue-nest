import vue from 'eslint-plugin-vue';
import prettier from 'eslint-config-prettier';
import globals from 'globals';
import tseslint from 'typescript-eslint';

/**
 * ESLint 扁平配置（monorepo 统一入口）：
 * - apps/server、packages/shared：Node 环境 + TypeScript
 * - apps/web：浏览器环境 + Vue3 + TypeScript
 * - 关闭与 Prettier 冲突的格式类规则（最后一项）
 */
export default tseslint.config(
  {
    ignores: [
      '**/dist/**',
      '**/node_modules/**',
      '**/uploads/**',
      '**/coverage/**',
      '**/.codegen/**',
      '**/.vitepress/cache/**',
      '**/.vitepress/.temp/**',
      '**/.vitepress/dist/**',
      '**/*.d.ts',
      'pnpm-lock.yaml'
    ]
  },

  ...tseslint.configs.recommended,

  {
    files: ['apps/server/**/*.ts', 'packages/shared/**/*.ts'],
    languageOptions: {
      globals: { ...globals.node },
      parserOptions: {
        ecmaVersion: 'latest',
        sourceType: 'module'
      }
    },
    rules: {
      // NestJS 的装饰器/反射场景不可避免会用到 any，交由类型系统兜底
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrors: 'none' }
      ],
      '@typescript-eslint/no-empty-object-type': 'off',
      'no-debugger': 'error',
      'no-console': 'off'
    }
  },

  ...vue.configs['flat/essential'],

  {
    files: ['apps/web/**/*.{ts,vue}'],
    languageOptions: {
      globals: { ...globals.browser },
      parserOptions: {
        // .vue 内 <script lang="ts"> 交给 TS 解析器
        parser: tseslint.parser,
        ecmaVersion: 'latest',
        sourceType: 'module',
        extraFileExtensions: ['.vue']
      }
    },
    rules: {
      // 页面组件按目录命名（如 views/system/user/index.vue），无需强制多词
      'vue/multi-word-component-names': 'off',
      'vue/no-mutating-props': 'error',
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrors: 'none' }
      ],
      'no-debugger': 'error'
    }
  },

  {
    files: ['**/*.config.{js,mjs,cjs,ts}', 'eslint.config.mjs'],
    languageOptions: {
      globals: { ...globals.node }
    }
  },

  prettier
);
