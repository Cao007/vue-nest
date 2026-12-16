<template>
  <div class="login-page">
    <section class="login-brand">
      <h1 class="login-brand__title">{{ t('login.brandTitle1') }}<br />{{ t('login.brandTitle2') }}</h1>
      <p class="login-brand__desc">{{ t('login.brandDesc') }}</p>
      <div class="login-brand__features">
        <span v-for="feature in features" :key="feature" class="login-brand__feature">
          {{ feature }}
        </span>
      </div>
    </section>

    <section class="login-panel">
      <el-dropdown class="login-locale" trigger="click" @command="handleLocaleChange">
        <span class="login-locale__trigger">{{ localeLabel }}</span>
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

      <div class="login-card">
        <h2 class="login-card__title">{{ t('login.welcome') }}</h2>
        <p class="login-card__subtitle">{{ t('login.subtitle') }}</p>

        <el-form
          ref="formRef"
          :model="form"
          :rules="rules"
          size="large"
          label-position="top"
          @keyup.enter="handleSubmit"
        >
          <el-form-item prop="username">
            <el-input
              v-model="form.username"
              :placeholder="t('login.usernamePlaceholder')"
              :prefix-icon="User"
              clearable
            />
          </el-form-item>
          <el-form-item prop="password">
            <el-input
              v-model="form.password"
              type="password"
              show-password
              :placeholder="t('login.passwordPlaceholder')"
              :prefix-icon="Lock"
            />
          </el-form-item>
          <el-form-item v-if="captcha.enabled && captchaStatus !== 'error'" prop="captchaCode">
            <div class="login-captcha">
              <el-input
                v-model="form.captchaCode"
                :placeholder="t('login.captchaPlaceholder')"
                :prefix-icon="Key"
              />
              <img
                v-if="captcha.img"
                :src="captcha.img"
                class="login-captcha__img"
                :title="t('login.captchaRefresh')"
                :alt="t('login.captchaAlt')"
                @click="loadCaptcha"
              />
            </div>
          </el-form-item>
          <el-form-item v-else-if="captchaStatus === 'loading' || captchaStatus === 'error'">
            <el-button type="primary" link :loading="captchaStatus === 'loading'" @click="loadCaptcha">
              {{ t('login.captchaRefresh') }}
            </el-button>
          </el-form-item>

          <el-button class="login-submit" type="primary" :loading="loading" @click="handleSubmit">
            {{ t('login.submit') }}
          </el-button>
        </el-form>

        <div class="login-tip">
          {{ t('login.tipLine1') }}<br />
          {{ t('login.tipLine2') }}
        </div>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
// 登录页：账号密码登录，验证码是否启用由后端配置决定；登录成功后优先回跳 redirect 目标页。
import { getCaptcha } from '@/api/auth';
import type { CaptchaResult } from '@/api/types';
import type { AppLocale } from '@/locales';
import { useAppStore } from '@/store/app';
import { useUserStore } from '@/store/user';
import { Key, Lock, User } from '@element-plus/icons-vue';
import { ElMessage, type FormInstance, type FormRules } from 'element-plus';
import { computed, onMounted, reactive, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';

const appStore = useAppStore();
const { t } = useI18n();

const features = computed(() => [
  t('login.featureRbac'),
  t('login.featureMenu'),
  t('login.featureToken'),
  t('login.featureDict'),
  t('login.featureAudit'),
  t('login.featureJob')
]);
const localeLabel = computed(() => (appStore.locale === 'zh-CN' ? '简体中文' : 'English'));

const router = useRouter();
const route = useRoute();
const userStore = useUserStore();

const formRef = ref<FormInstance>();
const loading = ref(false);
const captcha = reactive<CaptchaResult>({ enabled: false, captchaId: '', img: '' });
const captchaStatus = ref<'loading' | 'ready' | 'disabled' | 'error'>('loading');
let latestCaptchaRequest = 0;

const form = reactive({
  username: 'admin',
  password: '',
  captchaCode: ''
});

// 校验规则依赖 t()，使用 computed 保证切换语言后提示文案同步更新
const rules = computed<FormRules>(() => ({
  username: [{ required: true, message: t('login.usernameRequired'), trigger: 'blur' }],
  password: [{ required: true, message: t('login.passwordRequired'), trigger: 'blur' }],
  captchaCode: [{ required: true, message: t('login.captchaRequired'), trigger: 'blur' }]
}));

function handleLocaleChange(locale: AppLocale): void {
  appStore.setLocale(locale);
}

/** 拉取验证码配置与图片：明确区分后端关闭与请求失败，失败后保留可点击的重试入口 */
async function loadCaptcha(): Promise<void> {
  const requestId = ++latestCaptchaRequest;
  captchaStatus.value = 'loading';
  form.captchaCode = '';
  try {
    const data = await getCaptcha();
    if (requestId !== latestCaptchaRequest) return;
    Object.assign(captcha, data);
    captchaStatus.value = data.enabled ? 'ready' : 'disabled';
  } catch {
    if (requestId !== latestCaptchaRequest) return;
    Object.assign(captcha, { enabled: false, captchaId: '', img: '' });
    captchaStatus.value = 'error';
  }
}

function resolveRedirect(redirect: unknown): string {
  if (typeof redirect !== 'string' || !redirect.startsWith('/') || redirect.startsWith('//')) return '/';
  const pathEnd = redirect.search(/[?#]/);
  const pathname = pathEnd === -1 ? redirect : redirect.slice(0, pathEnd);
  if (pathname === '/login' || pathname.startsWith('/login/')) return '/';
  return redirect;
}

async function handleSubmit(): Promise<void> {
  if (!formRef.value) return;
  const valid = await formRef.value.validate().catch(() => false);
  if (!valid) return;
  if (captchaStatus.value !== 'disabled' && (captchaStatus.value !== 'ready' || !captcha.captchaId)) {
    ElMessage.warning(t('login.captchaRefresh'));
    return;
  }

  loading.value = true;
  try {
    await userStore.login({
      username: form.username.trim(),
      password: form.password,
      captchaId: captcha.enabled ? captcha.captchaId : undefined,
      captchaCode: captcha.enabled ? form.captchaCode : undefined
    });
    ElMessage.success(t('login.loginSuccess'));
    // 未登录被路由守卫拦截时会附带 redirect 查询参数，仅接受站内路径并避免回跳登录页
    await router.replace(resolveRedirect(route.query.redirect));
  } catch {
    // 错误提示已在请求拦截器统一处理，这里只需刷新验证码
    if (captchaStatus.value === 'ready') await loadCaptcha();
  } finally {
    loading.value = false;
  }
}

onMounted(() => {
  // 进入页面先探测验证码开关并加载验证码图片
  loadCaptcha();
});
</script>

<style scoped lang="scss">
.login-panel {
  position: relative;
}

.login-locale {
  position: absolute;
  top: 16px;
  right: 20px;

  &__trigger {
    font-size: 13px;
    color: var(--el-text-color-regular);
    cursor: pointer;
    outline: none;

    &:hover {
      color: var(--el-color-primary);
    }
  }
}

.login-submit {
  width: 100%;
  margin-top: 4px;
}
</style>
