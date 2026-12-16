<template>
  <div class="navbar-left">
    <el-icon class="navbar-icon" @click="appStore.toggleCollapsed()">
      <Expand v-if="appStore.collapsed" />
      <Fold v-else />
    </el-icon>
    <Breadcrumb />
  </div>

  <div class="navbar-right">
    <el-tooltip :content="appStore.dark ? '切换亮色' : '切换暗色'" placement="bottom">
      <el-icon class="navbar-icon" @click="appStore.toggleDark()">
        <Sunny v-if="appStore.dark" />
        <Moon v-else />
      </el-icon>
    </el-tooltip>

    <el-dropdown trigger="click" @command="handleCommand">
      <span class="navbar-user">
        <el-avatar :size="28" :src="avatar">{{ initial }}</el-avatar>
        <span class="navbar-user__name">{{ nickname }}</span>
        <el-icon class="navbar-icon"><CaretBottom /></el-icon>
      </span>
      <template #dropdown>
        <el-dropdown-menu>
          <el-dropdown-item command="profile">个人中心</el-dropdown-item>
          <el-dropdown-item command="logout" divided>退出登录</el-dropdown-item>
        </el-dropdown-menu>
      </template>
    </el-dropdown>
  </div>
</template>

<script setup lang="ts">
import { useAppStore } from '@/store/app';
import { useUserStore } from '@/store/user';
import { ElMessageBox } from 'element-plus';
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import Breadcrumb from './Breadcrumb.vue';

const appStore = useAppStore();
const userStore = useUserStore();
const router = useRouter();

const nickname = computed(
  () => userStore.profile?.user.nickname || userStore.profile?.user.username || '未登录'
);
const avatar = computed(() => userStore.profile?.user.avatar || '');
const initial = computed(() => nickname.value.charAt(0).toUpperCase());

async function handleCommand(command: string): Promise<void> {
  if (command === 'profile') {
    router.push('/profile');
    return;
  }
  if (command === 'logout') {
    try {
      await ElMessageBox.confirm('确定要退出登录吗？', '提示', {
        type: 'warning',
        confirmButtonText: '退出',
        cancelButtonText: '取消'
      });
    } catch {
      return;
    }
    await userStore.logout();
  }
}
</script>
