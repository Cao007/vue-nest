<template>
  <div class="error-page">
    <div class="error-code">403</div>
    <p class="error-text">{{ t('error.forbiddenText') }}</p>
    <div class="error-actions">
      <el-button type="primary" @click="router.replace('/')">{{ t('error.backHome') }}</el-button>
      <el-button @click="router.back()">{{ t('error.backPrev') }}</el-button>
    </div>
  </div>
</template>

<script setup lang="ts">
// 403 无权限页：已登录但缺少目标路由所需权限时由路由守卫跳转至此。
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';

const router = useRouter();
const { t } = useI18n();
</script>

<style scoped lang="scss">
.error-page {
  min-height: 60vh;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
}

.error-code {
  font-size: 72px;
  font-weight: 800;
  color: var(--el-color-primary);
}

.error-text {
  color: var(--el-text-color-secondary);
  margin: 0;
}

.error-actions {
  display: flex;
  gap: 10px;
  margin-top: 8px;
}
</style>
