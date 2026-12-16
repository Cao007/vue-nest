import { fileURLToPath, URL } from 'node:url';
import { defineConfig, loadEnv } from 'vite';
import vue from '@vitejs/plugin-vue';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd());
  const target = env.VITE_API_TARGET || 'http://127.0.0.1:3000';

  return {
    plugins: [vue()],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
        // 直接引用共享包源码：避免 CJS 产物在 Rollup 中的解析问题，同时支持 HMR
        '@admin/shared': fileURLToPath(new URL('../../packages/shared/src/index.ts', import.meta.url))
      }
    },
    css: {
      preprocessorOptions: {
        scss: {
          // 组件内 <style lang="scss"> 自动注入断点、字体栈等编译期常量；
          // styles 目录下的文件自行 @use，避免模块自引用
          additionalData: (content: string, filename: string): string =>
            filename.replace(/\\/g, '/').includes('/styles/')
              ? content
              : `@use "@/styles/variables" as *;\n${content}`
        }
      }
    },
    server: {
      host: '0.0.0.0',
      port: 5173,
      open: false,
      proxy: {
        // 后端接口
        '/api': {
          target,
          changeOrigin: true
        },
        // 本地上传文件的静态访问
        '/uploads': {
          target,
          changeOrigin: true
        }
      }
    },
    build: {
      outDir: 'dist',
      sourcemap: false,
      chunkSizeWarningLimit: 2000,
      rollupOptions: {
        output: {
          manualChunks: {
            vue: ['vue', 'vue-router', 'pinia'],
            'element-plus': ['element-plus', '@element-plus/icons-vue'],
            echarts: ['echarts']
          }
        }
      }
    }
  };
});
