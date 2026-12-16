<template>
  <div class="error-page">
    <div class="error-code">404</div>
    <p class="error-text">页面不存在，可能已被移除或地址有误</p>
    <div class="error-actions">
      <el-button type="primary" @click="router.replace('/')">返回首页</el-button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useRouter } from 'vue-router';

const router = useRouter();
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
</style>
