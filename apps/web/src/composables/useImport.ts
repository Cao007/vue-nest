import { ref } from 'vue';

/**
 * 导入任务组合式函数：统一维护导入提交中的 loading 状态，避免各页面重复编写。
 * 任务异常继续向上抛出（错误提示由全局请求拦截器统一处理）。
 */
export function useImport() {
  const importing = ref(false);

  /** 执行一次导入任务并返回其结果，执行期间 importing 为 true */
  async function runImport<T>(task: () => Promise<T>): Promise<T> {
    importing.value = true;
    try {
      return await task();
    } finally {
      importing.value = false;
    }
  }

  return { importing, runImport };
}
