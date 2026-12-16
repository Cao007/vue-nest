<template>
  <div class="navbar-left">
    <el-icon class="navbar-icon" @click="appStore.toggleCollapsed()">
      <Expand v-if="appStore.collapsed" />
      <Fold v-else />
    </el-icon>
    <Breadcrumb />
  </div>

  <div class="navbar-right">
    <el-dropdown trigger="click" @command="handleLocaleChange">
      <span class="navbar-locale" :title="t('navbar.language')">
        <el-icon class="navbar-icon"><Switch /></el-icon>
        <span class="navbar-locale__text">{{ localeShortLabel }}</span>
      </span>
      <template #dropdown>
        <el-dropdown-menu>
          <el-dropdown-item command="zh-CN" :disabled="appStore.locale === 'zh-CN'">
            {{ t('navbar.zhCN') }}
          </el-dropdown-item>
          <el-dropdown-item command="en-US" :disabled="appStore.locale === 'en-US'">
            {{ t('navbar.enUS') }}
          </el-dropdown-item>
        </el-dropdown-menu>
      </template>
    </el-dropdown>

    <el-tooltip :content="appStore.dark ? t('navbar.light') : t('navbar.dark')" placement="bottom">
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
          <el-dropdown-item command="profile">{{ t('navbar.profile') }}</el-dropdown-item>
          <el-dropdown-item command="logout" divided>{{ t('navbar.logout') }}</el-dropdown-item>
        </el-dropdown-menu>
      </template>
    </el-dropdown>
  </div>
</template>

<script setup lang="ts">
import { useAppStore } from '@/store/app';
import { useUserStore } from '@/store/user';
import type { AppLocale } from '@/locales';
import { ElMessageBox } from 'element-plus';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import Breadcrumb from './Breadcrumb.vue';

const appStore = useAppStore();
const userStore = useUserStore();
const router = useRouter();
const { t } = useI18n();

const nickname = computed(
  () => userStore.profile?.user.nickname || userStore.profile?.user.username || t('navbar.notLoggedIn')
);
const avatar = computed(() => userStore.profile?.user.avatar || '');
const initial = computed(() => nickname.value.charAt(0).toUpperCase());
const localeShortLabel = computed(() => (appStore.locale === 'zh-CN' ? '中文' : 'EN'));

function handleLocaleChange(locale: AppLocale): void {
  appStore.setLocale(locale);
}

async function handleCommand(command: string): Promise<void> {
  if (command === 'profile') {
    router.push('/profile');
    return;
  }
  if (command === 'logout') {
    try {
      await ElMessageBox.confirm(t('navbar.logoutConfirm'), t('common.tip'), {
        type: 'warning',
        confirmButtonText: t('navbar.logoutConfirmButton'),
        cancelButtonText: t('common.cancel')
      });
    } catch {
      return;
    }
    await userStore.logout();
  }
}
</script>
