<template>
  <div class="login-page">
    <section class="login-brand">
      <h1 class="login-brand__title">通用中后台<br />全栈脚手架</h1>
      <p class="login-brand__desc">
        Vue3 + Element Plus + NestJS + MySQL + Redis，内置 RBAC
        权限、字典、参数、操作日志、文件上传与定时任务， 开箱即可承载业务开发。
      </p>
      <div class="login-brand__features">
        <span v-for="feature in features" :key="feature" class="login-brand__feature">{{ feature }}</span>
      </div>
    </section>

    <section class="login-panel">
      <div class="login-card">
        <h2 class="login-card__title">欢迎回来</h2>
        <p class="login-card__subtitle">请使用账号密码登录管理后台</p>

        <el-form
          ref="formRef"
          :model="form"
          :rules="rules"
          size="large"
          label-position="top"
          @keyup.enter="handleSubmit"
        >
          <el-form-item prop="username">
            <el-input v-model="form.username" placeholder="请输入账号" :prefix-icon="User" clearable />
          </el-form-item>
          <el-form-item prop="password">
            <el-input
              v-model="form.password"
              type="password"
              show-password
              placeholder="请输入密码"
              :prefix-icon="Lock"
            />
          </el-form-item>
          <el-form-item v-if="captcha.enabled" prop="captchaCode">
            <div class="login-captcha">
              <el-input v-model="form.captchaCode" placeholder="请输入验证码" :prefix-icon="Key" />
              <img
                v-if="captcha.img"
                :src="captcha.img"
                class="login-captcha__img"
                title="点击刷新验证码"
                alt="验证码"
                @click="loadCaptcha"
              />
            </div>
          </el-form-item>

          <el-button class="login-submit" type="primary" :loading="loading" @click="handleSubmit">
            登 录
          </el-button>
        </el-form>

        <div class="login-tip">
          默认账号：admin / Admin@123456（超级管理员）<br />
          演示账号：demo / Demo@123456（仅首页与个人中心）
        </div>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { getCaptcha } from '@/api/auth';
import type { CaptchaResult } from '@/api/types';
import { useUserStore } from '@/store/user';
import { Key, Lock, User } from '@element-plus/icons-vue';
import { ElMessage, type FormInstance, type FormRules } from 'element-plus';
import { onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';

const features = ['RBAC 权限', '动态菜单', 'JWT 双 Token', '数据字典', '操作审计', '定时任务'];

const router = useRouter();
const route = useRoute();
const userStore = useUserStore();

const formRef = ref<FormInstance>();
const loading = ref(false);
const captcha = reactive<CaptchaResult>({ enabled: false, captchaId: '', img: '' });

const form = reactive({
  username: 'admin',
  password: '',
  captchaCode: ''
});

const rules: FormRules = {
  username: [{ required: true, message: '请输入账号', trigger: 'blur' }],
  password: [{ required: true, message: '请输入密码', trigger: 'blur' }],
  captchaCode: [{ required: true, message: '请输入验证码', trigger: 'blur' }]
};

async function loadCaptcha(): Promise<void> {
  try {
    const data = await getCaptcha();
    Object.assign(captcha, data);
    form.captchaCode = '';
  } catch {
    // 验证码开启失败时允许继续尝试（后端会返回具体原因）
  }
}

async function handleSubmit(): Promise<void> {
  if (!formRef.value) return;
  const valid = await formRef.value.validate().catch(() => false);
  if (!valid) return;

  loading.value = true;
  try {
    await userStore.login({
      username: form.username.trim(),
      password: form.password,
      captchaId: captcha.enabled ? captcha.captchaId : undefined,
      captchaCode: captcha.enabled ? form.captchaCode : undefined
    });
    ElMessage.success('登录成功');
    const redirect = (route.query.redirect as string) || '/';
    await router.replace(redirect);
  } catch {
    // 错误提示已在请求拦截器统一处理，这里只需刷新验证码
    if (captcha.enabled) await loadCaptcha();
  } finally {
    loading.value = false;
  }
}

onMounted(() => {
  loadCaptcha();
});
</script>

<style scoped lang="scss">
.login-submit {
  width: 100%;
  margin-top: 4px;
}
</style>
