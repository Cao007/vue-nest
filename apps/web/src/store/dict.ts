import { getDictData } from '@/api/dict';
import type { DictDataEntry } from '@/api/types';
import { defineStore } from 'pinia';
import { ref } from 'vue';

/**
 * 字典缓存：同一编码在一次会话内只请求一次。
 * loading 保存进行中的请求 Promise，使并发调用 load(code) 复用同一请求，避免组件批量挂载时重复请求。
 */
export const useDictStore = defineStore('dict', () => {
  const cache = ref<Record<string, DictDataEntry[]>>({});
  const loading = ref<Record<string, Promise<DictDataEntry[]> | undefined>>({});

  async function load(code: string): Promise<DictDataEntry[]> {
    if (cache.value[code]) return cache.value[code];
    if (!loading.value[code]) {
      loading.value[code] = getDictData(code)
        .then((data) => {
          cache.value[code] = data;
          return data;
        })
        .finally(() => {
          loading.value[code] = undefined;
        });
    }
    return loading.value[code] as Promise<DictDataEntry[]>;
  }

  // 字典值统一按字符串比较，兼容调用方传入 number 的情况
  function find(code: string, value: string | number): DictDataEntry | undefined {
    return cache.value[code]?.find((item) => item.value === String(value));
  }

  function label(code: string, value: string | number): string {
    return find(code, value)?.label ?? String(value ?? '');
  }

  function tagType(code: string, value: string | number): string {
    return find(code, value)?.tagType ?? 'info';
  }

  /** 清空缓存（字典数据被修改后调用以重新拉取） */
  function clear(): void {
    cache.value = {};
    // 同步清掉在途请求，否则旧请求返回后会把已过期的数据重新写回缓存
    loading.value = {};
  }

  return { cache, load, find, label, tagType, clear };
});
