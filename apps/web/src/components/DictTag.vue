<template>
  <el-tag v-if="matched" :type="tagType" size="small" effect="light">{{ matched.label }}</el-tag>
  <span v-else>{{ props.value }}</span>
</template>

<script setup lang="ts">
import { useDictStore } from '@/store/dict';
import { computed, onMounted } from 'vue';

type TagType = 'primary' | 'success' | 'info' | 'warning' | 'danger';

const props = defineProps<{
  code: string;
  value: string | number;
}>();

const dictStore = useDictStore();

onMounted(() => {
  dictStore.load(props.code);
});

const matched = computed(() => dictStore.find(props.code, props.value));

const tagType = computed<TagType>(() => {
  const type = matched.value?.tagType;
  const allowed: TagType[] = ['primary', 'success', 'info', 'warning', 'danger'];
  return allowed.includes(type as TagType) ? (type as TagType) : 'info';
});
</script>
