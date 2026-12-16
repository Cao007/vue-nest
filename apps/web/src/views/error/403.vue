<template>
  <div class="error-page">
    <div class="error-code">403</div>
    <p class="error-text">抱歉，你没有访问该页面的权限</p>
    <div class="error-actions">
      <el-button type="primary" @click="router.replace('/')">返回首页</el-button>
      <el-button @click="router.back()">返回上一页</el-button>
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

.error-actions {
  display: flex;
  gap: 10px;
  margin-top: 8px;
}
</style>
