import { getDictData } from '@/api/dict';
import type { DictDataEntry } from '@/api/types';
import { defineStore } from 'pinia';
import { ref } from 'vue';

/** 字典缓存：同一编码在一次会话内只请求一次 */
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

  function find(code: string, value: string | number): DictDataEntry | undefined {
    return cache.value[code]?.find((item) => item.value === String(value));
  }

  function label(code: string, value: string | number): string {
    return find(code, value)?.label ?? String(value ?? '');
  }

  function tagType(code: string, value: string | number): string {
    return find(code, value)?.tagType ?? 'info';
  }

  function clear(): void {
    cache.value = {};
  }

  return { cache, load, find, label, tagType, clear };
});
