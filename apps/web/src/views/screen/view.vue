<template>
  <div class="screen-view">
    <div v-if="loading" class="screen-view__state">
      <el-icon class="is-loading" :size="36"><Loading /></el-icon>
      <span>{{ t('screen.view.loading') }}</span>
    </div>

    <div v-else-if="error" class="screen-view__state">
      <el-icon :size="48"><WarningFilled /></el-icon>
      <p>{{ t('screen.view.invalid') }}</p>
      <el-button type="primary" @click="goHome">{{ t('screen.view.backHome') }}</el-button>
    </div>

    <template v-else-if="screen">
      <ScreenCanvas :config="screen.config" />
      <el-button
        class="screen-view__fullscreen"
        circle
        :icon="FullScreen"
        :title="t('screen.view.fullscreen')"
        @click="toggleFullscreen"
      />
    </template>
  </div>
</template>

<script setup lang="ts">
// 数据大屏公开查看页：凭分享令牌免登录加载配置，铺满视口等比缩放展示，不依赖后台布局与权限。
import { getPublicScreen, type PublicScreen } from '@/api/screen';
import { FullScreen, Loading, WarningFilled } from '@element-plus/icons-vue';
import { onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import ScreenCanvas from './components/ScreenCanvas.vue';
import { normalizeScreenConfig } from './presets';

defineOptions({ name: 'ScreenViewPage' });

const route = useRoute();
const router = useRouter();
const { t } = useI18n();

const loading = ref(true);
const error = ref(false);
const screen = ref<PublicScreen | null>(null);

async function loadScreen(): Promise<void> {
  loading.value = true;
  error.value = false;
  try {
    const data = await getPublicScreen(String(route.params.token));
    screen.value = { ...data, config: normalizeScreenConfig(data.config) };
    document.title = data.name;
  } catch {
    // 令牌不存在、分享已关闭或已过期都展示同一失效提示
    error.value = true;
  } finally {
    loading.value = false;
  }
}

function goHome(): void {
  router.push('/');
}

function toggleFullscreen(): void {
  if (document.fullscreenElement) {
    void document.exitFullscreen();
  } else {
    void document.documentElement.requestFullscreen?.();
  }
}

onMounted(loadScreen);
</script>

<style scoped lang="scss">
.screen-view {
  position: relative;
  width: 100vw;
  height: 100vh;
  overflow: hidden;
  background: #000;

  &__state {
    width: 100%;
    height: 100%;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 14px;
    color: rgba(226, 232, 240, 0.85);
    font-size: 15px;

    p {
      margin: 0;
    }
  }

  &__fullscreen {
    position: absolute;
    top: 16px;
    right: 16px;
    opacity: 0.35;
    transition: opacity 0.2s ease;

    &:hover,
    &:focus-visible {
      opacity: 1;
    }
  }
}
</style>
