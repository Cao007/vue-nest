<template>
  <div class="tags-view">
    <el-scrollbar>
      <div ref="wrapRef" class="tags-view__wrap" :class="{ 'is-sorting': !!draggingPath }">
        <el-tag
          v-for="tag in tags"
          :key="tag.path"
          :data-path="tag.path"
          :class="{ 'is-dragging': tag.path === draggingPath }"
          :type="tag.path === route.path ? 'primary' : 'info'"
          :effect="tag.path === route.path ? 'dark' : 'plain'"
          :closable="isClosable(tag)"
          @pointerdown="handlePointerDown($event, tag.path)"
          @click="handleTagClick(tag.path)"
          @close="closeTag(tag.path)"
          @contextmenu.stop.prevent="openContextMenu($event, tag)"
        >
          {{ translateMenuTitle(tag.path, tag.title) }}
        </el-tag>
      </div>
    </el-scrollbar>

    <Teleport to="body">
      <div
        v-if="contextMenu.visible"
        class="tags-view__context-menu"
        :style="{ left: `${contextMenu.x}px`, top: `${contextMenu.y}px` }"
      >
        <div
          class="tags-view__context-menu-item"
          :class="{ 'is-disabled': !contextMenuTag || !isClosable(contextMenuTag) }"
          @click="closeCurrent"
        >
          {{ t('tagsView.closeCurrent') }}
        </div>
        <div class="tags-view__context-menu-item" @click="closeOthers">
          {{ t('tagsView.closeOthers') }}
        </div>
        <div class="tags-view__context-menu-item" @click="closeAll">
          {{ t('tagsView.closeAll') }}
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
/**
 * 多页签导航：展示/切换/关闭已访问页面，支持右键快捷关闭与拖拽排序。
 * 标签列表及 sessionStorage 持久化由 useTagsViewStore 维护；
 * 拖拽使用 Pointer Events 而非原生 HTML5 拖拽，以便实时换位并用 FLIP 动画平滑过渡。
 */
import { useTagsViewStore, type TagView } from '@/store/tags-view';
import { translateMenuTitle } from '@/utils/i18n';
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';

// 首页标签固定存在且不可关闭
const HOME_PATH = '/dashboard';

const tagsViewStore = useTagsViewStore();
const route = useRoute();
const router = useRouter();
const { t } = useI18n();

const tags = computed(() => tagsViewStore.visitedViews);

function isClosable(tag: TagView): boolean {
  return tag.path !== HOME_PATH;
}

function handleTagClick(path: string): void {
  // 刚结束拖拽时忽略浏览器补发的 click，避免误跳转
  if (suppressClick) return;
  router.push(path);
}

function closeTag(path: string): void {
  const index = tags.value.findIndex((tag) => tag.path === path);
  tagsViewStore.delView(path);

  if (path !== route.path) return;

  // 关闭当前页后跳到相邻标签，没有标签则回首页
  const next = tags.value[index] ?? tags.value[index - 1];
  router.push(next ? next.path : '/');
}

/* ---------- 拖拽排序（指针事件 + 实时换位） ----------
 * pointerdown 记录起点（移动超过 5px 才算开始拖拽，避免与点击冲突），
 * pointermove 根据各标签中心点与指针的左右关系计算目标下标并实时调用 store 换位与持久化。 */
const wrapRef = ref<HTMLElement>();
const draggingPath = ref('');
let suppressClick = false;
let dragState: { path: string; startX: number; startY: number; started: boolean } | null = null;

function handlePointerDown(event: PointerEvent, path: string): void {
  if (event.button !== 0) return;
  // 点在关闭按钮上不触发拖拽
  if ((event.target as HTMLElement).closest('.el-tag__close')) return;
  hideContextMenu();
  dragState = { path, startX: event.clientX, startY: event.clientY, started: false };
  document.addEventListener('pointermove', handlePointerMove);
  document.addEventListener('pointerup', handlePointerUp);
  document.addEventListener('pointercancel', handlePointerUp);
}

function handlePointerMove(event: PointerEvent): void {
  if (!dragState) return;
  if (!dragState.started) {
    const distance = Math.max(
      Math.abs(event.clientX - dragState.startX),
      Math.abs(event.clientY - dragState.startY)
    );
    if (distance < 5) return;
    dragState.started = true;
    draggingPath.value = dragState.path;
  }
  const elements = wrapRef.value?.querySelectorAll<HTMLElement>('.el-tag');
  if (!elements?.length) return;
  // 计算插入位置：跳过被拖拽标签本身，统计中心点在指针左侧的标签数量
  let targetIndex = 0;
  for (const element of elements) {
    if (element.dataset.path === dragState.path) continue;
    const rect = element.getBoundingClientRect();
    if (event.clientX > rect.left + rect.width / 2) {
      targetIndex++;
    } else {
      break;
    }
  }
  const currentPath = dragState.path;
  if (tags.value.findIndex((tag) => tag.path === currentPath) !== targetIndex) {
    reorderWithAnimation(currentPath, targetIndex);
  }
}

/** FLIP：记录换位前各标签位置，换位后把其余标签从旧位置平滑过渡到新位置 */
function reorderWithAnimation(path: string, targetIndex: number): void {
  const container = wrapRef.value;
  if (!container) return;
  const beforeLeft = new Map<string, number>();
  container.querySelectorAll<HTMLElement>('.el-tag').forEach((element) => {
    const tagPath = element.dataset.path;
    if (tagPath && tagPath !== path) {
      beforeLeft.set(tagPath, element.getBoundingClientRect().left);
    }
  });
  tagsViewStore.moveViewTo(path, targetIndex);
  void nextTick(() => {
    container.querySelectorAll<HTMLElement>('.el-tag').forEach((element) => {
      const tagPath = element.dataset.path;
      if (!tagPath || tagPath === path) return;
      const prevLeft = beforeLeft.get(tagPath);
      if (prevLeft === undefined) return;
      const delta = prevLeft - element.getBoundingClientRect().left;
      if (!delta) return;
      element.animate([{ transform: `translateX(${delta}px)` }, { transform: 'translateX(0)' }], {
        duration: 180,
        easing: 'ease'
      });
    });
  });
}

function handlePointerUp(): void {
  document.removeEventListener('pointermove', handlePointerMove);
  document.removeEventListener('pointerup', handlePointerUp);
  document.removeEventListener('pointercancel', handlePointerUp);
  if (dragState?.started) {
    // 拖拽结束后浏览器可能补发 click，避免误触发跳转
    suppressClick = true;
    setTimeout(() => {
      suppressClick = false;
    }, 0);
  }
  draggingPath.value = '';
  dragState = null;
}

/* ---------- 右键快捷关闭 ---------- */
const contextMenu = reactive({ visible: false, x: 0, y: 0 });
const contextMenuTag = ref<TagView | null>(null);

// 右键菜单通过 Teleport 挂到 body，按鼠标位置 fixed 定位；x 做右边界钳制避免溢出屏幕
function openContextMenu(event: MouseEvent, tag: TagView): void {
  contextMenuTag.value = tag;
  contextMenu.x = Math.min(event.clientX, window.innerWidth - 140);
  contextMenu.y = event.clientY;
  contextMenu.visible = true;
}

function hideContextMenu(): void {
  contextMenu.visible = false;
  contextMenuTag.value = null;
}

function closeCurrent(): void {
  const tag = contextMenuTag.value;
  if (!tag || !isClosable(tag)) return;
  hideContextMenu();
  closeTag(tag.path);
}

function closeOthers(): void {
  const tag = contextMenuTag.value;
  if (!tag) return;
  hideContextMenu();
  // 保留目标标签与不可关闭的固定标签
  tags.value
    .filter((item) => item.path !== tag.path && isClosable(item))
    .forEach((item) => tagsViewStore.delView(item.path));
  if (!tags.value.some((item) => item.path === route.path)) {
    router.push(tag.path);
  }
}

function closeAll(): void {
  hideContextMenu();
  tags.value.filter((item) => isClosable(item)).forEach((item) => tagsViewStore.delView(item.path));
  if (!tags.value.some((item) => item.path === route.path)) {
    const home = tags.value.find((item) => item.path === HOME_PATH);
    router.push(home ? home.path : '/');
  }
}

function handleDocumentClick(): void {
  if (contextMenu.visible) hideContextMenu();
}

function handleKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape' && contextMenu.visible) hideContextMenu();
}

onMounted(() => {
  document.addEventListener('click', handleDocumentClick);
  document.addEventListener('keydown', handleKeydown);
});

onBeforeUnmount(() => {
  document.removeEventListener('click', handleDocumentClick);
  document.removeEventListener('keydown', handleKeydown);
  // 拖拽中途离开页面时 pointerup 不会再触发，必须在卸载时把挂在 document 上的拖拽监听一并移除
  document.removeEventListener('pointermove', handlePointerMove);
  document.removeEventListener('pointerup', handlePointerUp);
  document.removeEventListener('pointercancel', handlePointerUp);
});
</script>
