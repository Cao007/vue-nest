<template>
  <el-tag v-if="matched" :type="tagType" size="small" effect="light">{{ matched.label }}</el-tag>
  <span v-else>{{ props.value }}</span>
</template>

<script setup lang="ts">
/**
 * 字典标签：按字典编码 code 查找 value 对应的 label 与 tagType 渲染 el-tag。
 * 字典未加载时会触发懒加载（store 内按 code 缓存）；未命中字典时回退显示原始 value。
 */
import { useDictStore } from '@/store/dict';
import { computed, onMounted } from 'vue';

type TagType = 'primary' | 'success' | 'info' | 'warning' | 'danger';

const props = defineProps<{
  code: string;
  value: string | number;
}>();

const dictStore = useDictStore();

onMounted(() => {
  // 加载失败由请求拦截器统一提示，这里吞掉异常，避免留下未捕获的 Promise
  void dictStore.load(props.code).catch(() => undefined);
});

const matched = computed(() => dictStore.find(props.code, props.value));

// 后端字典的 tagType 是自由字符串，只放行 el-tag 支持的合法值，否则回退 info
const tagType = computed<TagType>(() => {
  const type = matched.value?.tagType;
  const allowed: TagType[] = ['primary', 'success', 'info', 'warning', 'danger'];
  return allowed.includes(type as TagType) ? (type as TagType) : 'info';
});
</script>
