<template>
  <div class="tags-view">
    <el-scrollbar>
      <div class="tags-view__wrap">
        <el-tag
          v-for="tag in tags"
          :key="tag.path"
          :type="tag.path === route.path ? 'primary' : 'info'"
          :effect="tag.path === route.path ? 'dark' : 'plain'"
          :closable="tag.path !== '/dashboard'"
          @click="router.push(tag.path)"
          @close="closeTag(tag.path)"
        >
          {{ translateMenuTitle(tag.path, tag.title) }}
        </el-tag>
      </div>
    </el-scrollbar>
  </div>
</template>

<script setup lang="ts">
import { useTagsViewStore } from '@/store/tags-view';
import { translateMenuTitle } from '@/utils/i18n';
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';

const tagsViewStore = useTagsViewStore();
const route = useRoute();
const router = useRouter();

const tags = computed(() => tagsViewStore.visitedViews);

function closeTag(path: string): void {
  const index = tags.value.findIndex((tag) => tag.path === path);
  tagsViewStore.delView(path);

  if (path !== route.path) return;

  // 关闭当前页后跳到相邻标签，没有标签则回首页
  const next = tags.value[index] ?? tags.value[index - 1];
  router.push(next ? next.path : '/');
}
</script>
