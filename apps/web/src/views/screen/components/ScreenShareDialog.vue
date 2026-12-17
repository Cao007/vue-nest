<template>
  <el-dialog
    :model-value="modelValue"
    :title="screen ? t('screen.shareDialog.title', { name: screen.name }) : ''"
    width="560px"
    destroy-on-close
    @update:model-value="emit('update:modelValue', $event)"
  >
    <template v-if="screen">
      <el-alert type="info" :closable="false" :title="t('screen.shareDialog.tip')" class="share-tip" />

      <el-form label-width="110px" class="share-form" @submit.prevent>
        <el-form-item :label="t('screen.shareDialog.enabled')">
          <el-switch v-model="form.enabled" />
        </el-form-item>
        <el-form-item :label="t('screen.shareDialog.expireAt')">
          <el-date-picker
            v-model="form.expireAt"
            type="datetime"
            value-format="YYYY-MM-DDTHH:mm:ss"
            :placeholder="t('screen.shareDialog.expireAtPlaceholder')"
            :disabled="!form.enabled"
            clearable
            style="width: 100%"
          />
        </el-form-item>
        <el-form-item
          v-if="shareInfo.shareEnabled === 1 && shareInfo.shareToken"
          :label="t('screen.shareDialog.link')"
        >
          <div class="share-link">
            <el-input :model-value="link" readonly>
              <template #append>
                <el-button :icon="CopyDocument" @click="copyLink" />
              </template>
            </el-input>
            <div class="share-link__actions">
              <el-button type="primary" link :icon="Link" @click="openLink">
                {{ t('screen.openLink') }}
              </el-button>
              <el-button type="warning" link :icon="Refresh" @click="regenerateLink">
                {{ t('screen.shareDialog.regenerate') }}
              </el-button>
            </div>
            <div class="share-link__status">{{ statusText }}</div>
          </div>
        </el-form-item>
        <el-form-item v-else>
          <span class="share-disabled">{{ t('screen.shareDialog.linkDisabled') }}</span>
        </el-form-item>
      </el-form>
    </template>

    <template #footer>
      <el-button @click="emit('update:modelValue', false)">{{ t('common.cancel') }}</el-button>
      <el-button type="primary" :loading="submitting" @click="handleSave">
        {{ t('screen.shareDialog.save') }}
      </el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
// 大屏分享设置弹窗：开启/关闭公开分享、设置过期时间、复制链接与重置链接（旧链接立即失效）。
import type { ScreenShareInfo } from '@/api/screen';
import { updateScreenShare } from '@/api/screen';
import { CopyDocument, Link, Refresh } from '@element-plus/icons-vue';
import dayjs from 'dayjs';
import { ElMessage, ElMessageBox } from 'element-plus';
import { computed, reactive, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';

/** 分享弹窗所需的大屏摘要信息（与 ScreenListItem 字段结构兼容） */
interface ShareDialogScreen {
  id: number;
  name: string;
  shareEnabled: number;
  shareToken: string | null;
  shareExpireAt: string | null;
}

const props = defineProps<{
  modelValue: boolean;
  screen: ShareDialogScreen | null;
}>();

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void;
  (e: 'saved', info: ScreenShareInfo): void;
}>();

const { t } = useI18n();

const submitting = ref(false);
// 本地保存当前生效的分享信息：保存成功后无需等父组件刷新即可展示新链接
const shareInfo = reactive<ScreenShareInfo>({
  id: 0,
  shareEnabled: 0,
  shareToken: null,
  shareExpireAt: null
});

const form = reactive({
  enabled: false,
  expireAt: '' as string | null
});

/** 弹窗打开或切换大屏时，用最新的分享状态初始化表单 */
watch(
  () => [props.modelValue, props.screen] as const,
  ([visible, screen]) => {
    if (!visible || !screen) return;
    shareInfo.id = screen.id;
    shareInfo.shareEnabled = screen.shareEnabled;
    shareInfo.shareToken = screen.shareToken;
    shareInfo.shareExpireAt = screen.shareExpireAt;
    form.enabled = screen.shareEnabled === 1;
    // 后端返回 UTC ISO 时间，转成本地时间字符串以匹配日期选择器格式
    form.expireAt = screen.shareExpireAt ? dayjs(screen.shareExpireAt).format('YYYY-MM-DDTHH:mm:ss') : null;
  },
  { immediate: true }
);

const link = computed(() =>
  shareInfo.shareToken ? `${window.location.origin}/screen/view/${shareInfo.shareToken}` : ''
);

/** 分享状态文案：兼容过期但尚未关闭的场景 */
const statusText = computed(() => {
  if (!shareInfo.shareToken) return t('screen.shareDialog.linkDisabled');
  if (shareInfo.shareExpireAt && dayjs(shareInfo.shareExpireAt).valueOf() <= Date.now()) {
    return t('screen.shareExpired');
  }
  return t('screen.shareDialog.linkReady');
});

/** 表单过期时间转 ISO 字符串，供后端校验与存储 */
function toIsoExpireAt(): string | null {
  return form.expireAt ? dayjs(form.expireAt).toISOString() : null;
}

async function handleSave(): Promise<void> {
  if (!props.screen) return;
  if (form.enabled && form.expireAt && dayjs(form.expireAt).valueOf() <= Date.now()) {
    ElMessage.warning(t('screen.shareDialog.expireMustFuture'));
    return;
  }

  submitting.value = true;
  try {
    const info = await updateScreenShare(props.screen.id, {
      enabled: form.enabled,
      expireAt: form.enabled ? toIsoExpireAt() : null
    });
    Object.assign(shareInfo, info);
    // 关闭分享清空过期时间，同步回表单方便再次开启
    if (!form.enabled) form.expireAt = null;
    emit('saved', info);
    ElMessage.success(t('screen.shareDialog.saved'));
  } finally {
    submitting.value = false;
  }
}

/** 重置分享令牌：先确认，再以当前表单的过期时间重新生成 */
async function regenerateLink(): Promise<void> {
  if (!props.screen) return;
  try {
    await ElMessageBox.confirm(t('screen.shareDialog.regenerateConfirm'), t('common.tip'), {
      type: 'warning',
      confirmButtonText: t('common.confirm'),
      cancelButtonText: t('common.cancel')
    });
  } catch {
    return;
  }

  submitting.value = true;
  try {
    const info = await updateScreenShare(props.screen.id, {
      enabled: true,
      expireAt: toIsoExpireAt(),
      regenerate: true
    });
    Object.assign(shareInfo, info);
    form.enabled = true;
    emit('saved', info);
    ElMessage.success(t('screen.shareDialog.saved'));
  } finally {
    submitting.value = false;
  }
}

/** 复制分享链接：优先 Clipboard API，不支持或被拒绝时退回临时 textarea 方案 */
async function copyLink(): Promise<void> {
  if (!link.value) return;
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(link.value);
    } else {
      const textarea = document.createElement('textarea');
      textarea.value = link.value;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    ElMessage.success(t('screen.linkCopied'));
  } catch {
    ElMessage.error(t('screen.copyFailed'));
  }
}

function openLink(): void {
  if (link.value) window.open(link.value, '_blank', 'noopener');
}
</script>

<style scoped lang="scss">
.share-tip {
  margin-bottom: 16px;
}

.share-link {
  width: 100%;

  &__actions {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-top: 4px;
  }

  &__status {
    font-size: 12px;
    color: var(--el-text-color-secondary);
    line-height: 1.5;
  }
}

.share-disabled {
  font-size: 13px;
  color: var(--el-text-color-secondary);
}
</style>
