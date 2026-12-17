<template>
  <div class="profile-grid">
    <div class="page-card">
      <div class="table-toolbar">
        <span class="page-title" style="margin: 0">{{ t('profile.title') }}</span>
      </div>

      <div class="profile-head">
        <el-upload
          class="avatar-upload"
          :show-file-list="false"
          :http-request="handleAvatarUpload"
          accept="image/png,image/jpeg,image/gif,image/webp"
        >
          <el-avatar v-loading="uploading" :size="72" :src="profile?.user.avatar">
            {{ nickname.charAt(0) }}
          </el-avatar>
          <div class="avatar-tip">{{ t('profile.changeAvatar') }}</div>
        </el-upload>
        <div>
          <div class="profile-name">{{ nickname }}</div>
          <div class="text-muted">
            {{ t('profile.account', { username: profile?.user.username ?? '' }) }}
          </div>
          <div class="profile-roles">
            <el-tag v-for="role in profile?.roles ?? []" :key="role" size="small">{{ role }}</el-tag>
          </div>
        </div>
      </div>

      <el-descriptions :column="1" border class="profile-desc">
        <el-descriptions-item :label="t('profile.nickname')">
          {{ profile?.user.nickname || '-' }}
        </el-descriptions-item>
        <el-descriptions-item :label="t('profile.email')">
          {{ profile?.user.email || '-' }}
        </el-descriptions-item>
        <el-descriptions-item :label="t('profile.phone')">
          {{ profile?.user.phone || '-' }}
        </el-descriptions-item>
        <el-descriptions-item :label="t('profile.lastLogin')">
          {{ formatDateTime(profile?.user.lastLoginAt) }}
        </el-descriptions-item>
        <el-descriptions-item :label="t('profile.createdAt')">
          {{ formatDateTime(profile?.user.createdAt) }}
        </el-descriptions-item>
        <el-descriptions-item :label="t('profile.permissionCount')">
          {{ profile?.permissions.length ?? 0 }}
        </el-descriptions-item>
      </el-descriptions>
    </div>

    <div class="page-card">
      <div class="table-toolbar">
        <span class="page-title" style="margin: 0">{{ t('profile.passwordTitle') }}</span>
      </div>

      <el-alert
        type="warning"
        :closable="false"
        show-icon
        :title="t('profile.passwordAlert')"
        style="margin-bottom: 20px"
      />

      <el-form ref="formRef" :model="form" :rules="rules" label-width="140px" style="max-width: 500px">
        <el-form-item :label="t('profile.oldPassword')" prop="oldPassword">
          <el-input
            v-model="form.oldPassword"
            type="password"
            show-password
            :placeholder="t('profile.oldPasswordPlaceholder')"
          />
        </el-form-item>
        <el-form-item :label="t('profile.newPassword')" prop="newPassword">
          <el-input
            v-model="form.newPassword"
            type="password"
            show-password
            :placeholder="t('profile.newPasswordPlaceholder')"
          />
        </el-form-item>
        <el-form-item :label="t('profile.confirmPassword')" prop="confirmPassword">
          <el-input
            v-model="form.confirmPassword"
            type="password"
            show-password
            :placeholder="t('profile.confirmPasswordPlaceholder')"
          />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" :loading="submitting" @click="handleSubmit">
            {{ t('profile.submit') }}
          </el-button>
        </el-form-item>
      </el-form>
    </div>
  </div>
</template>

<script setup lang="ts">
// 个人中心：展示当前账号资料与角色，支持头像上传、资料刷新以及修改密码（改密后强制重新登录）。
import { changePassword, updateProfile } from '@/api/auth';
import { uploadFile } from '@/api/file';
import type { ProfileResult } from '@/api/types';
import { useUserStore } from '@/store/user';
import { formatDateTime } from '@/utils/format';
import { ElMessage, type FormInstance, type FormRules, type UploadRequestOptions } from 'element-plus';
import { computed, reactive, ref } from 'vue';
import { useI18n } from 'vue-i18n';

const userStore = useUserStore();
const { t } = useI18n();

// 用户信息统一取自全局 store，修改头像并刷新后可同步更新顶部导航栏
const profile = computed<ProfileResult | null>(() => userStore.profile);
const nickname = computed(
  () => profile.value?.user.nickname || profile.value?.user.username || t('profile.notLoggedIn')
);

const formRef = ref<FormInstance>();
const submitting = ref(false);
const uploading = ref(false);
const form = reactive({ oldPassword: '', newPassword: '', confirmPassword: '' });

/** 头像上限比通用上传更严格，避免大图拖慢首屏 */
const AVATAR_MAX_SIZE = 2 * 1024 * 1024;
const AVATAR_MIME_TYPES = new Set(['image/png', 'image/jpeg', 'image/gif', 'image/webp']);
const AVATAR_EXTENSION_RE = /\.(png|jpe?g|gif|webp)$/i;

/** 自定义 el-upload 上传逻辑：先校验类型与大小，再传文件拿到 URL，最后写回用户资料并刷新 store */
async function handleAvatarUpload(options: UploadRequestOptions): Promise<void> {
  const file = options.file;
  if (!AVATAR_MIME_TYPES.has(file.type) || !AVATAR_EXTENSION_RE.test(file.name)) {
    ElMessage.warning(t('profile.avatarTypeInvalid'));
    return;
  }
  if (file.size > AVATAR_MAX_SIZE) {
    ElMessage.warning(t('profile.avatarTooLarge'));
    return;
  }

  uploading.value = true;
  try {
    const { url } = await uploadFile(file);
    await updateProfile({ avatar: url });
    await userStore.fetchProfile();
    ElMessage.success(t('profile.avatarUpdated'));
  } finally {
    uploading.value = false;
  }
}

// 校验规则依赖 t()，使用 computed 保证切换语言后提示文案同步更新
const rules = computed<FormRules>(() => ({
  oldPassword: [{ required: true, message: t('profile.oldPasswordRequired'), trigger: 'blur' }],
  newPassword: [
    { required: true, message: t('profile.newPasswordRequired'), trigger: 'blur' },
    { min: 6, max: 64, message: t('profile.newPasswordLength'), trigger: 'blur' }
  ],
  confirmPassword: [
    { required: true, message: t('profile.confirmPasswordRequired'), trigger: 'blur' },
    {
      validator: (_rule, value, callback) => {
        if (value !== form.newPassword) callback(new Error(t('profile.passwordMismatch')));
        else callback();
      },
      trigger: 'blur'
    }
  ]
}));

/** 提交修改密码：成功后服务端会注销当前会话，需清理本地登录态并回到登录页 */
async function handleSubmit(): Promise<void> {
  if (!formRef.value) return;
  const valid = await formRef.value.validate().catch(() => false);
  if (!valid) return;

  submitting.value = true;
  try {
    await changePassword({ oldPassword: form.oldPassword, newPassword: form.newPassword });
    ElMessage.success(t('profile.passwordChanged'));
    userStore.resetLocal();
    // 整页跳转以清除已注册的动态路由，避免同一 SPA 内重新登录时沿用旧权限路由
    window.location.href = '/login';
  } finally {
    submitting.value = false;
  }
}
</script>

<style scoped lang="scss">
.profile-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;

  @media (max-width: $breakpoint-md) {
    grid-template-columns: 1fr;
  }
}

.profile-head {
  display: flex;
  align-items: center;
  gap: 18px;
  margin-bottom: 20px;
}

.avatar-upload {
  cursor: pointer;

  // el-upload 默认横向内联排版，改为纵向让提示文案显示在头像下方
  :deep(.el-upload) {
    display: flex;
    flex-direction: column;
    align-items: center;
  }

  .avatar-tip {
    margin-top: 6px;
    font-size: 12px;
    color: var(--el-text-color-secondary);
    text-align: center;
    white-space: nowrap;
  }
}

.profile-name {
  font-size: 18px;
  font-weight: 600;
  margin-bottom: 4px;
}

.profile-roles {
  display: flex;
  gap: 6px;
  margin-top: 8px;
}
</style>
