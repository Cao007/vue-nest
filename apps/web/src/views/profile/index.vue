<template>
  <div class="profile-grid">
    <div class="page-card">
      <div class="table-toolbar">
        <span class="page-title" style="margin: 0">个人信息</span>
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
          <div class="avatar-tip">点击更换头像</div>
        </el-upload>
        <div>
          <div class="profile-name">{{ nickname }}</div>
          <div class="text-muted">账号：{{ profile?.user.username }}</div>
          <div class="profile-roles">
            <el-tag v-for="role in profile?.roles ?? []" :key="role" size="small">{{ role }}</el-tag>
          </div>
        </div>
      </div>

      <el-descriptions :column="1" border class="profile-desc">
        <el-descriptions-item label="昵称">{{ profile?.user.nickname || '-' }}</el-descriptions-item>
        <el-descriptions-item label="邮箱">{{ profile?.user.email || '-' }}</el-descriptions-item>
        <el-descriptions-item label="手机号">{{ profile?.user.phone || '-' }}</el-descriptions-item>
        <el-descriptions-item label="最近登录">{{
          formatDateTime(profile?.user.lastLoginAt)
        }}</el-descriptions-item>
        <el-descriptions-item label="创建时间">{{
          formatDateTime(profile?.user.createdAt)
        }}</el-descriptions-item>
        <el-descriptions-item label="权限数量">{{ profile?.permissions.length ?? 0 }}</el-descriptions-item>
      </el-descriptions>
    </div>

    <div class="page-card">
      <div class="table-toolbar">
        <span class="page-title" style="margin: 0">修改密码</span>
      </div>

      <el-alert
        type="warning"
        :closable="false"
        show-icon
        title="修改成功后当前登录状态会失效，需要重新登录。"
        style="margin-bottom: 20px"
      />

      <el-form ref="formRef" :model="form" :rules="rules" label-width="90px" style="max-width: 420px">
        <el-form-item label="原密码" prop="oldPassword">
          <el-input v-model="form.oldPassword" type="password" show-password placeholder="请输入原密码" />
        </el-form-item>
        <el-form-item label="新密码" prop="newPassword">
          <el-input v-model="form.newPassword" type="password" show-password placeholder="至少 6 位" />
        </el-form-item>
        <el-form-item label="确认密码" prop="confirmPassword">
          <el-input
            v-model="form.confirmPassword"
            type="password"
            show-password
            placeholder="再次输入新密码"
          />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" :loading="submitting" @click="handleSubmit">保存修改</el-button>
        </el-form-item>
      </el-form>
    </div>
  </div>
</template>

<script setup lang="ts">
import { changePassword, updateProfile } from '@/api/auth';
import { uploadFile } from '@/api/file';
import type { ProfileResult } from '@/api/types';
import { useUserStore } from '@/store/user';
import { formatDateTime } from '@/utils/format';
import { ElMessage, type FormInstance, type FormRules, type UploadRequestOptions } from 'element-plus';
import { computed, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';

const userStore = useUserStore();
const router = useRouter();

const profile = computed<ProfileResult | null>(() => userStore.profile);
const nickname = computed(() => profile.value?.user.nickname || profile.value?.user.username || '未登录');

const formRef = ref<FormInstance>();
const submitting = ref(false);
const uploading = ref(false);
const form = reactive({ oldPassword: '', newPassword: '', confirmPassword: '' });

/** 头像上限比通用上传更严格，避免大图拖慢首屏 */
const AVATAR_MAX_SIZE = 2 * 1024 * 1024;

async function handleAvatarUpload(options: UploadRequestOptions): Promise<void> {
  const file = options.file;
  if (file.size > AVATAR_MAX_SIZE) {
    ElMessage.warning('头像不能超过 2MB');
    return;
  }

  uploading.value = true;
  try {
    const { url } = await uploadFile(file);
    await updateProfile({ avatar: url });
    await userStore.fetchProfile();
    ElMessage.success('头像已更新');
  } finally {
    uploading.value = false;
  }
}

const rules: FormRules = {
  oldPassword: [{ required: true, message: '请输入原密码', trigger: 'blur' }],
  newPassword: [
    { required: true, message: '请输入新密码', trigger: 'blur' },
    { min: 6, max: 64, message: '新密码长度为 6-64 位', trigger: 'blur' }
  ],
  confirmPassword: [
    { required: true, message: '请再次输入新密码', trigger: 'blur' },
    {
      validator: (_rule, value, callback) => {
        if (value !== form.newPassword) callback(new Error('两次输入的密码不一致'));
        else callback();
      },
      trigger: 'blur'
    }
  ]
};

async function handleSubmit(): Promise<void> {
  if (!formRef.value) return;
  const valid = await formRef.value.validate().catch(() => false);
  if (!valid) return;

  submitting.value = true;
  try {
    await changePassword({ oldPassword: form.oldPassword, newPassword: form.newPassword });
    ElMessage.success('密码修改成功，请重新登录');
    userStore.resetLocal();
    await router.replace('/login');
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

  .avatar-tip {
    margin-top: 6px;
    font-size: 12px;
    color: var(--el-text-color-secondary);
    text-align: center;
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
