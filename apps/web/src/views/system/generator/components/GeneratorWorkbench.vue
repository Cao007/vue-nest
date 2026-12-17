<template>
  <el-drawer
    :model-value="modelValue"
    :title="t('system.generator.workbenchTitle', { table: schema?.tableName || table?.name || '' })"
    size="94%"
    destroy-on-close
    class="generator-drawer"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <div v-loading="loadingSchema" class="workbench">
      <el-steps :active="step" finish-status="success" align-center class="workbench__steps">
        <el-step :title="t('system.generator.steps.basic')" />
        <el-step :title="t('system.generator.steps.fields')" />
        <el-step :title="t('system.generator.steps.preview')" />
      </el-steps>

      <!-- 第一步：基础配置 -->
      <div v-if="schema && step === 0" class="workbench__body">
        <el-form
          ref="basicFormRef"
          :model="schema"
          :rules="basicRules"
          label-width="120px"
          class="basic-form"
        >
          <el-form-item :label="t('system.generator.basic.tableName')" prop="tableName">
            <el-input v-model="schema.tableName" disabled />
          </el-form-item>
          <el-form-item :label="t('system.generator.basic.businessName')" prop="businessName">
            <el-input v-model="schema.businessName" />
          </el-form-item>
          <el-form-item :label="t('system.generator.basic.businessNameEn')" prop="businessNameEn">
            <el-input v-model="schema.businessNameEn" />
          </el-form-item>
          <el-form-item :label="t('system.generator.basic.moduleName')" prop="moduleName">
            <el-input v-model="schema.moduleName" />
            <div class="form-tip">{{ t('system.generator.basic.moduleNameTip') }}</div>
          </el-form-item>
          <el-form-item :label="t('system.generator.basic.resourceName')" prop="resourceName">
            <el-input v-model="schema.resourceName" />
            <div class="form-tip">{{ t('system.generator.basic.resourceNameTip') }}</div>
          </el-form-item>
          <el-form-item :label="t('system.generator.basic.entityName')" prop="entityName">
            <el-input v-model="schema.entityName" />
            <div class="form-tip">{{ t('system.generator.basic.entityNameTip') }}</div>
          </el-form-item>
          <el-form-item :label="t('system.generator.basic.apiPath')" prop="apiPath">
            <el-input v-model="schema.apiPath" />
            <div class="form-tip">{{ t('system.generator.basic.apiPathTip') }}</div>
          </el-form-item>
          <el-form-item :label="t('system.generator.basic.routePath')" prop="routePath">
            <el-input v-model="schema.routePath" />
            <div class="form-tip">{{ t('system.generator.basic.routePathTip') }}</div>
          </el-form-item>
          <el-form-item :label="t('system.generator.basic.parentMenu')" prop="parentMenuPath">
            <el-tree-select
              v-model="schema.parentMenuPath"
              :data="menuOptions"
              :props="{ label: 'label', children: 'children' }"
              node-key="value"
              check-strictly
              clearable
              :render-after-expand="false"
              :placeholder="t('system.generator.basic.parentMenuPlaceholder')"
              style="width: 100%"
              @change="handleParentMenuChange"
            />
          </el-form-item>
          <el-form-item :label="t('system.generator.basic.menuIcon')" prop="menuIcon">
            <IconPicker v-model="schema.menuIcon" />
          </el-form-item>
          <el-form-item :label="t('system.generator.basic.menuSort')" prop="menuSort">
            <el-input-number v-model="schema.menuSort" :min="0" :max="9999" controls-position="right" />
          </el-form-item>
          <el-form-item :label="t('system.generator.basic.excel')">
            <el-switch v-model="schema.excel" />
            <div class="form-tip">{{ t('system.generator.basic.excelTip') }}</div>
          </el-form-item>
          <el-form-item :label="t('system.generator.basic.tree')">
            <el-switch v-model="treeEnabled" :disabled="hasChildren" />
            <div class="form-tip">{{ t('system.generator.basic.treeTip') }}</div>
          </el-form-item>
          <template v-if="schema.tree">
            <el-form-item :label="t('system.generator.basic.treeParentField')">
              <el-select v-model="schema.tree.parentField" style="width: 100%">
                <el-option
                  v-for="field in numberFieldOptions"
                  :key="field.name"
                  :label="`${field.label} (${field.name})`"
                  :value="field.name"
                />
              </el-select>
            </el-form-item>
            <el-form-item :label="t('system.generator.basic.treeLabelField')">
              <el-select v-model="schema.tree.labelField" style="width: 100%">
                <el-option
                  v-for="field in stringFieldOptions"
                  :key="field.name"
                  :label="`${field.label} (${field.name})`"
                  :value="field.name"
                />
              </el-select>
            </el-form-item>
          </template>
        </el-form>

        <div class="m2-section">
          <div class="m2-section__header">
            <span class="m2-section__title">{{ t('system.generator.basic.children') }}</span>
            <el-button
              link
              type="primary"
              :icon="Plus"
              :disabled="!!schema.tree || hasChildren"
              @click="openChildDialog"
            >
              {{ t('system.generator.basic.addChild') }}
            </el-button>
          </div>
          <div class="form-tip">{{ t('system.generator.basic.childrenTip') }}</div>
          <el-table v-if="hasChildren" :data="schema.children" border size="small" class="child-config-table">
            <el-table-column
              :label="t('system.generator.basic.childTable')"
              prop="tableName"
              min-width="160"
            />
            <el-table-column :label="t('system.generator.basic.childForeignKey')" min-width="160">
              <template #default="{ row }">{{ row.foreignKeyColumn }} → {{ row.foreignKey }}</template>
            </el-table-column>
            <el-table-column :label="t('system.generator.basic.childResource')" min-width="180">
              <template #default="{ row }">{{ row.businessName }} ({{ row.resourceName }})</template>
            </el-table-column>
            <el-table-column :label="t('common.actions')" width="90" align="center">
              <template #default="{ $index }">
                <el-button link type="danger" @click="removeChildConfig($index)">
                  {{ t('common.delete') }}
                </el-button>
              </template>
            </el-table-column>
          </el-table>
        </div>
      </div>

      <!-- 第二步：字段配置 -->
      <div v-else-if="schema && step === 1" class="workbench__body">
        <el-alert
          class="field-tip"
          type="info"
          :closable="false"
          show-icon
          :title="t('system.generator.fields.tip')"
        />
        <el-table :data="schema.fields" border stripe class="field-table">
          <el-table-column
            :label="t('system.generator.fields.columnName')"
            prop="columnName"
            min-width="140"
          />
          <el-table-column :label="t('system.generator.fields.name')" min-width="140">
            <template #default="{ row }">
              <el-input v-model="row.name" size="small" :disabled="row.system" />
            </template>
          </el-table-column>
          <el-table-column :label="t('system.generator.fields.label')" min-width="150">
            <template #default="{ row }">
              <el-input v-model="row.label" size="small" :disabled="row.system" />
            </template>
          </el-table-column>
          <el-table-column :label="t('system.generator.fields.labelEn')" min-width="150">
            <template #default="{ row }">
              <el-input v-model="row.labelEn" size="small" :disabled="row.system" />
            </template>
          </el-table-column>
          <el-table-column :label="t('system.generator.fields.component')" width="140">
            <template #default="{ row }">
              <el-select v-model="row.component" size="small" :disabled="row.system || row.tsType === 'Date'">
                <el-option
                  v-for="option in componentOptionsFor(row as CodegenFieldConfig)"
                  :key="option.value"
                  :label="option.label"
                  :value="option.value"
                />
              </el-select>
            </template>
          </el-table-column>
          <el-table-column :label="t('system.generator.fields.dict')" width="150">
            <template #default="{ row }">
              <el-select
                v-model="row.dictCode"
                size="small"
                clearable
                filterable
                :disabled="row.system"
                :placeholder="t('system.generator.fields.dictPlaceholder')"
              >
                <el-option
                  v-for="dict in dictOptions"
                  :key="dict.code"
                  :label="`${dict.name} (${dict.code})`"
                  :value="dict.code"
                />
              </el-select>
            </template>
          </el-table-column>
          <el-table-column :label="t('system.generator.fields.relation')" width="150">
            <template #default="{ row }">
              <el-tag
                v-if="row.relation"
                type="success"
                size="small"
                closable
                @close="clearRelation(row as CodegenFieldConfig)"
              >
                {{ row.relation.tableName }}
              </el-tag>
              <el-button
                v-else
                link
                type="primary"
                :disabled="row.system"
                @click="openRelationDialog(row as CodegenFieldConfig)"
              >
                {{ t('system.generator.fields.setRelation') }}
              </el-button>
            </template>
          </el-table-column>
          <el-table-column :label="t('system.generator.fields.list')" width="78" align="center">
            <template #default="{ row }">
              <el-switch v-model="row.list" size="small" :disabled="row.system" />
            </template>
          </el-table-column>
          <el-table-column :label="t('system.generator.fields.query')" width="78" align="center">
            <template #default="{ row }">
              <el-switch v-model="row.query" size="small" :disabled="row.system || !row.form" />
            </template>
          </el-table-column>
          <el-table-column :label="t('system.generator.fields.form')" width="78" align="center">
            <template #default="{ row }">
              <el-switch
                v-model="row.form"
                size="small"
                :disabled="row.system || row.tsType === 'Date'"
                @change="handleFormToggle(row as CodegenFieldConfig)"
              />
            </template>
          </el-table-column>
          <el-table-column :label="t('system.generator.fields.required')" width="78" align="center">
            <template #default="{ row }">
              <el-switch v-model="row.required" size="small" :disabled="row.system || !row.form" />
            </template>
          </el-table-column>
          <el-table-column :label="t('system.generator.fields.systemField')" width="96" align="center">
            <template #default="{ row }">
              <el-tag v-if="row.system" type="info" size="small">
                {{ t('system.generator.fields.systemField') }}
              </el-tag>
              <span v-else class="text-muted">-</span>
            </template>
          </el-table-column>
        </el-table>
      </div>

      <!-- 第三步：预览生成 -->
      <div v-else-if="schema" v-loading="previewLoading" class="workbench__body workbench__body--preview">
        <el-alert
          v-if="meta && !meta.canApply"
          class="preview-tip"
          type="warning"
          :closable="false"
          show-icon
          :title="t('system.generator.preview.applyDisabledTip')"
        />
        <el-alert
          v-if="preview && preview.warnings.length > 0"
          class="preview-tip"
          type="warning"
          show-icon
          :title="t('system.generator.preview.warnings')"
          :description="preview.warnings.join('；')"
        />
        <div class="preview-toolbar">
          <div class="preview-toolbar__left">
            <el-button :icon="Refresh" :loading="previewLoading" @click="loadPreview">
              {{ t('system.generator.preview.refresh') }}
            </el-button>
            <el-radio-group v-if="activeFile" v-model="viewMode" size="small">
              <el-radio-button value="diff" :disabled="!activeFile.diff">
                {{ t('system.generator.preview.viewDiff') }}
              </el-radio-button>
              <el-radio-button value="full">{{ t('system.generator.preview.viewFull') }}</el-radio-button>
            </el-radio-group>
          </div>
          <div class="preview-toolbar__right">
            <el-button
              v-perms="'system:generator:download'"
              :icon="Download"
              :loading="exporting"
              @click="handleDownload"
            >
              {{ t('system.generator.preview.download') }}
            </el-button>
            <el-button
              v-perms="'system:generator:apply'"
              type="primary"
              :icon="Upload"
              :loading="applying"
              :disabled="!meta?.canApply || !preview"
              @click="handleApply"
            >
              {{ t('system.generator.preview.apply') }}
            </el-button>
            <el-button
              v-if="lastRecordId"
              v-perms="'system:generator:rollback'"
              type="warning"
              plain
              :loading="rollingBack"
              @click="handleRollback"
            >
              {{ t('system.generator.preview.rollbackLast') }}
            </el-button>
          </div>
        </div>

        <div v-if="preview" class="preview-layout">
          <div class="preview-files">
            <div class="preview-files__title">
              {{ t('system.generator.preview.files') }}
              <span class="text-muted">({{ preview.files.length }})</span>
            </div>
            <el-scrollbar>
              <div
                v-for="file in preview.files"
                :key="file.path"
                class="preview-file"
                :class="{ 'is-active': file.path === selectedPath }"
                @click="selectFile(file)"
              >
                <div class="preview-file__main">
                  <div class="preview-file__name">{{ fileName(file.path) }}</div>
                  <div class="preview-file__dir">{{ dirName(file.path) }}</div>
                </div>
                <el-tag :type="statusTagType(file.status)" size="small" effect="plain">
                  {{ t(`system.generator.preview.status.${file.status}`) }}
                </el-tag>
              </div>
            </el-scrollbar>
          </div>

          <div class="preview-code">
            <div class="preview-code__header">
              <span class="preview-code__path">{{
                activeFile?.path || t('system.generator.preview.noFile')
              }}</span>
              <el-button v-if="activeFile" link type="primary" :icon="CopyDocument" @click="handleCopy">
                {{ t('system.generator.preview.copy') }}
              </el-button>
            </div>
            <pre v-if="activeFile && viewMode === 'diff'" class="code-view"><code><div
              v-for="(line, index) in diffLines"
              :key="index"
              class="code-view__line"
              :class="`is-${line.type}`"
            >{{ line.text }}</div></code></pre>
            <pre v-else-if="activeFile" class="code-view"><code><div
              v-for="(line, index) in contentLines"
              :key="index"
              class="code-view__line"
            >{{ line }}</div></code></pre>
            <el-empty v-else :description="t('system.generator.preview.noFile')" />
          </div>
        </div>
        <el-empty v-else-if="!previewLoading" :description="t('system.generator.preview.emptyPreview')" />
      </div>

      <div class="workbench__footer">
        <el-button @click="close">
          {{ step === 2 ? t('system.generator.drawer.close') : t('system.generator.drawer.cancel') }}
        </el-button>
        <div class="workbench__footer-right">
          <el-button v-if="step > 0" @click="step -= 1">
            {{ t('system.generator.drawer.prev') }}
          </el-button>
          <el-button v-if="step < 2" type="primary" :loading="nextLoading" @click="handleNext">
            {{ t('system.generator.drawer.next') }}
          </el-button>
        </div>
      </div>
    </div>

    <!-- 字段关联配置 -->
    <el-dialog
      v-model="relationDialogVisible"
      :title="t('system.generator.relation.title')"
      width="560px"
      append-to-body
      destroy-on-close
    >
      <el-form label-width="130px">
        <el-form-item :label="t('system.generator.relation.field')">
          {{ relationField?.label }} ({{ relationField?.name }})
        </el-form-item>
        <el-form-item :label="t('system.generator.relation.table')">
          <el-select
            v-model="relationForm.tableName"
            filterable
            style="width: 100%"
            @change="handleRelationTableChange"
          >
            <el-option
              v-for="table in relationTableOptions"
              :key="table.name"
              :label="`${table.name}${table.comment ? ` - ${table.comment}` : ''}`"
              :value="table.name"
            />
          </el-select>
        </el-form-item>
        <el-form-item :label="t('system.generator.relation.apiPath')">
          <el-input v-model="relationForm.apiPath" />
          <div class="form-tip">{{ t('system.generator.relation.apiPathTip') }}</div>
        </el-form-item>
        <el-form-item :label="t('system.generator.relation.labelField')">
          <el-select v-model="relationForm.labelField" filterable style="width: 100%">
            <el-option
              v-for="column in relationLabelColumns"
              :key="column.property"
              :label="`${column.label} (${column.property})`"
              :value="column.property"
            />
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="relationDialogVisible = false">{{ t('common.cancel') }}</el-button>
        <el-button type="primary" @click="saveRelation">{{ t('common.confirm') }}</el-button>
      </template>
    </el-dialog>

    <!-- 主子表配置 -->
    <el-dialog
      v-model="childDialogVisible"
      :title="t('system.generator.child.title')"
      width="620px"
      append-to-body
      destroy-on-close
    >
      <el-form label-width="130px">
        <el-form-item :label="t('system.generator.child.table')">
          <el-select
            v-model="childForm.tableName"
            filterable
            style="width: 100%"
            @change="handleChildTableChange"
          >
            <el-option
              v-for="table in childTableOptions"
              :key="table.name"
              :label="`${table.name}${table.comment ? ` - ${table.comment}` : ''}`"
              :value="table.name"
            />
          </el-select>
        </el-form-item>
        <el-form-item :label="t('system.generator.child.foreignKey')">
          <el-select
            v-model="childForm.foreignKeyColumn"
            filterable
            style="width: 100%"
            :disabled="!childForm.tableName"
          >
            <el-option
              v-for="column in childFkColumns"
              :key="column.name"
              :label="`${column.label} (${column.name})`"
              :value="column.name"
            />
          </el-select>
          <div class="form-tip">{{ t('system.generator.child.foreignKeyTip') }}</div>
        </el-form-item>
        <el-form-item v-if="childDraft" :label="t('system.generator.child.resource')">
          {{ childDraft.businessName }} ({{ childDraft.resourceName }} / {{ childDraft.entityName }})
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="childDialogVisible = false">{{ t('common.cancel') }}</el-button>
        <el-button
          type="primary"
          :disabled="!childDraft || !childForm.foreignKeyColumn"
          @click="saveChildConfig"
        >
          {{ t('common.confirm') }}
        </el-button>
      </template>
    </el-dialog>
  </el-drawer>
</template>

<script setup lang="ts">
// 代码生成工作台：三步完成基础配置、字段调整与预览写入；同一份 Schema 驱动预览、下载与写入。
import IconPicker from '@/components/IconPicker.vue';
import { useExport } from '@/composables/useExport';
import {
  applyGenerator,
  buildGeneratorDownloadRequest,
  getGeneratorMeta,
  getTableSchema,
  listGeneratorMenus,
  previewGenerator,
  rollbackGenerator
} from '@/api/generator';
import type {
  CodegenChildConfig,
  CodegenFieldConfig,
  CodegenFileResult,
  CodegenMenuNode,
  CodegenMeta,
  CodegenPreviewResult,
  CodegenSchema,
  CodegenTableItem
} from '@admin/shared';
import { CopyDocument, Download, Plus, Refresh, Upload } from '@element-plus/icons-vue';
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus';
import { computed, reactive, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';

defineOptions({ name: 'GeneratorWorkbench' });

interface MenuOption {
  value: string;
  label: string;
  children?: MenuOption[];
}

const props = defineProps<{
  modelValue: boolean;
  table: CodegenTableItem | null;
  /** 从生成记录升级预览时直接带入已有 Schema */
  presetSchema?: CodegenSchema | null;
}>();

const emit = defineEmits<{
  (event: 'update:modelValue', value: boolean): void;
  (event: 'applied'): void;
}>();

const { t } = useI18n();
const { exporting, exportFile } = useExport();

const step = ref(0);
const loadingSchema = ref(false);
const previewLoading = ref(false);
const applying = ref(false);
const rollingBack = ref(false);
const nextLoading = ref(false);

const schema = ref<CodegenSchema | null>(null);
const meta = ref<CodegenMeta | null>(null);
const menuOptions = ref<MenuOption[]>([]);
const preview = ref<CodegenPreviewResult | null>(null);
const selectedPath = ref('');
const viewMode = ref<'diff' | 'full'>('full');
const lastRecordId = ref<string | null>(null);
const basicFormRef = ref<FormInstance>();

// M2：字典、关联字段、主子表配置状态
const relationDialogVisible = ref(false);
const relationField = ref<CodegenFieldConfig | null>(null);
const relationForm = reactive({ tableName: '', apiPath: '', labelField: '' });
const childDialogVisible = ref(false);
const childDraft = ref<CodegenSchema | null>(null);
const childForm = reactive({ tableName: '', foreignKeyColumn: '' });

const dictOptions = computed(() => meta.value?.dicts ?? []);
const relationTableOptions = computed(() => meta.value?.relationTables ?? []);
const hasChildren = computed(() => (schema.value?.children?.length ?? 0) > 0);
const numberFieldOptions = computed(
  () => schema.value?.fields.filter((field) => !field.system && field.tsType === 'number') ?? []
);
const stringFieldOptions = computed(
  () => schema.value?.fields.filter((field) => !field.system && field.tsType === 'string') ?? []
);
const treeEnabled = computed({
  get: () => Boolean(schema.value?.tree),
  set: (value: boolean) => {
    const current = schema.value;
    if (!current) return;
    if (!value) {
      current.tree = null;
      return;
    }
    if (hasChildren.value) return;
    const parentCandidate =
      current.fields.find(
        (field) => !field.system && (field.columnName === 'parent_id' || field.name === 'parentId')
      ) ?? current.fields.find((field) => !field.system && field.tsType === 'number');
    if (!parentCandidate) {
      ElMessage.warning(t('system.generator.basic.treeNoParentField'));
      return;
    }
    const labelCandidate =
      current.fields.find((field) => !field.system && field.name === 'name') ??
      current.fields.find(
        (field) => !field.system && field.tsType === 'string' && field.component === 'input'
      );
    if (!labelCandidate) {
      ElMessage.warning(t('system.generator.basic.treeNoLabelField'));
      return;
    }
    parentCandidate.required = false;
    parentCandidate.query = false;
    parentCandidate.form = true;
    current.tree = { parentField: parentCandidate.name, labelField: labelCandidate.name };
  }
});

const relationLabelColumns = computed(() => {
  const table = relationTableOptions.value.find((item) => item.name === relationForm.tableName);
  return (table?.columns ?? []).map((column) => ({
    ...column,
    property: toCamel(column.name)
  }));
});

const childTableOptions = computed(() =>
  relationTableOptions.value.filter((table) => table.name !== schema.value?.tableName)
);
const childFkColumns = computed(() => {
  const table = relationTableOptions.value.find((item) => item.name === childForm.tableName);
  return table?.columns ?? [];
});

function toCamel(value: string): string {
  return value.replace(/_([a-z0-9])/g, (_, char: string) => char.toUpperCase());
}

function guessApiPath(tableName: string): string {
  const base = tableName.replace(/^(biz|sys)_/, '').replace(/_/g, '-');
  return `${tableName.startsWith('sys_') ? 'system' : 'business'}/${base}s`;
}

const componentOptions = computed(() => [
  { label: t('system.generator.fields.components.input'), value: 'input' },
  { label: t('system.generator.fields.components.textarea'), value: 'textarea' },
  { label: t('system.generator.fields.components.number'), value: 'number' },
  { label: t('system.generator.fields.components.switch'), value: 'switch' },
  { label: t('system.generator.fields.components.datetime'), value: 'datetime' }
]);

const basicRules = computed<FormRules>(() => {
  const required = (fieldKey: string) => ({
    required: true,
    message: t('system.generator.basic.required', { field: t(fieldKey) }),
    trigger: 'blur'
  });
  const pattern = (regular: RegExp) => ({
    pattern: regular,
    message: t('system.generator.basic.patternTip'),
    trigger: 'blur'
  });
  return {
    businessName: [required('system.generator.basic.businessName')],
    moduleName: [required('system.generator.basic.moduleName'), pattern(/^[a-z][a-z0-9]*$/)],
    resourceName: [required('system.generator.basic.resourceName'), pattern(/^[a-z][a-z0-9-]*$/)],
    entityName: [required('system.generator.basic.entityName'), pattern(/^[A-Z][A-Za-z0-9]*$/)],
    apiPath: [required('system.generator.basic.apiPath'), pattern(/^[a-z][a-z0-9-]*(?:\/[a-z][a-z0-9-]*)+$/)],
    routePath: [required('system.generator.basic.routePath'), pattern(/^\/[a-z][a-z0-9/-]*$/)]
  };
});

const activeFile = computed<CodegenFileResult | null>(
  () => preview.value?.files.find((file) => file.path === selectedPath.value) ?? null
);

const diffLines = computed(() => {
  const diff = activeFile.value?.diff ?? '';
  if (!diff) return [];
  return diff.split('\n').map((line) => {
    let type = 'context';
    if (line.startsWith('+++') || line.startsWith('---') || line.startsWith('@@')) type = 'meta';
    else if (line.startsWith('+')) type = 'add';
    else if (line.startsWith('-')) type = 'del';
    return { type, text: line };
  });
});

const contentLines = computed(() => (activeFile.value?.content ?? '').replace(/\n$/, '').split('\n'));

/** 按字段类型返回可选组件：日期字段固定为 datetime，其余字段只允许常见输入类组件 */
function componentOptionsFor(field: CodegenFieldConfig) {
  if (field.tsType === 'Date') {
    return [{ label: t('system.generator.fields.components.datetime'), value: 'datetime' as const }];
  }
  return componentOptions.value.filter((option) => option.value !== 'datetime');
}

/** 递归把菜单树转换为 tree-select 选项 */
function toMenuOptions(items: CodegenMenuNode[]): MenuOption[] {
  return items.map((item) => ({
    value: item.path,
    label: item.name,
    children: item.children?.length ? toMenuOptions(item.children) : undefined
  }));
}

function findMenuLabel(items: MenuOption[], path: string): string {
  for (const item of items) {
    if (item.value === path) return item.label;
    const matched = item.children ? findMenuLabel(item.children, path) : '';
    if (matched) return matched;
  }
  return '';
}

function handleParentMenuChange(path: string | undefined): void {
  if (!schema.value) return;
  schema.value.parentMenuName = path ? findMenuLabel(menuOptions.value, path) : '';
}

function normalizeSchema(input: CodegenSchema): CodegenSchema {
  return {
    ...input,
    parentMenuPath: input.parentMenuPath || '',
    parentMenuName: input.parentMenuName || '',
    menuIcon: input.menuIcon || 'Document',
    businessNameEn: input.businessNameEn || input.businessName,
    menuSort: Number(input.menuSort) || 0,
    excel: Boolean(input.excel),
    tree: input.tree ?? null,
    children: input.children ?? [],
    fields: input.fields.map((field) => ({
      ...field,
      labelEn: field.labelEn || field.label,
      dictCode: field.dictCode || undefined,
      relation: field.relation ?? null
    }))
  };
}

function openRelationDialog(field: CodegenFieldConfig): void {
  relationField.value = field;
  relationForm.tableName = field.relation?.tableName ?? '';
  relationForm.apiPath = field.relation?.apiPath ?? '';
  relationForm.labelField = field.relation?.labelField ?? '';
  relationDialogVisible.value = true;
}

function handleRelationTableChange(tableName: string): void {
  relationForm.apiPath = guessApiPath(tableName);
  const table = relationTableOptions.value.find((item) => item.name === tableName);
  const labelColumn = table?.columns.find((column) => column.name === 'name') ?? table?.columns[0];
  relationForm.labelField = labelColumn ? toCamel(labelColumn.name) : '';
}

function saveRelation(): void {
  if (!relationField.value) return;
  if (!relationForm.tableName || !relationForm.apiPath || !relationForm.labelField) {
    ElMessage.warning(t('system.generator.relation.invalidTip'));
    return;
  }
  relationField.value.relation = {
    tableName: relationForm.tableName,
    apiPath: relationForm.apiPath,
    labelField: relationForm.labelField
  };
  relationDialogVisible.value = false;
}

function clearRelation(field: CodegenFieldConfig): void {
  field.relation = null;
}

function openChildDialog(): void {
  childForm.tableName = '';
  childForm.foreignKeyColumn = '';
  childDraft.value = null;
  childDialogVisible.value = true;
}

async function handleChildTableChange(tableName: string): Promise<void> {
  childDraft.value = null;
  childForm.foreignKeyColumn = '';
  if (!tableName) return;
  childDraft.value = normalizeSchema(await getTableSchema(tableName));
  const table = relationTableOptions.value.find((item) => item.name === tableName);
  const fkColumn = table?.columns.find((column) => column.name.endsWith('_id'));
  childForm.foreignKeyColumn = fkColumn?.name ?? '';
}

function saveChildConfig(): void {
  const draft = childDraft.value;
  if (!draft || !childForm.tableName || !childForm.foreignKeyColumn) return;
  const table = relationTableOptions.value.find((item) => item.name === childForm.tableName);
  const fkColumn = table?.columns.find((column) => column.name === childForm.foreignKeyColumn);
  const dataType = fkColumn?.dataType ?? 'int';
  const foreignKeyType = ['bigint', 'smallint', 'mediumint', 'int', 'tinyint'].includes(dataType)
    ? dataType
    : 'int';
  const foreignKey = toCamel(childForm.foreignKeyColumn);
  const child: CodegenChildConfig = {
    tableName: childForm.tableName,
    resourceName: draft.resourceName,
    entityName: draft.entityName,
    businessName: draft.businessName,
    businessNameEn: draft.businessNameEn,
    foreignKey,
    foreignKeyColumn: childForm.foreignKeyColumn,
    foreignKeyType,
    fields: draft.fields.filter(
      (field) => !field.system && field.columnName !== childForm.foreignKeyColumn && field.name !== foreignKey
    )
  };
  if (!schema.value) return;
  schema.value.children = [child];
  childDialogVisible.value = false;
}

function removeChildConfig(index: number): void {
  schema.value?.children?.splice(index, 1);
}

/** 提交前补齐可选字段的默认值，保证与后端校验规则一致 */
function buildSchema(): CodegenSchema {
  const current = schema.value as CodegenSchema;
  return normalizeSchema({
    ...current,
    fields: current.fields.map((field) => ({
      ...field,
      dictCode: field.dictCode || undefined,
      relation: field.relation ?? null
    })),
    children: (current.children ?? []).map((child) => ({
      ...child,
      fields: child.fields.map((field) => ({
        ...field,
        dictCode: field.dictCode || undefined,
        relation: field.relation ?? null
      }))
    }))
  });
}

function fileName(path: string): string {
  return path.split('/').pop() ?? path;
}

function dirName(path: string): string {
  const segments = path.split('/');
  segments.pop();
  return segments.join('/');
}

function statusTagType(status: string): 'success' | 'warning' | 'info' | 'danger' | 'primary' {
  if (status === 'create') return 'success';
  if (status === 'update') return 'warning';
  if (status === 'conflict') return 'danger';
  return 'info';
}

function handleFormToggle(row: CodegenFieldConfig): void {
  if (!row.form) {
    row.required = false;
    row.query = false;
  }
}

async function init(): Promise<void> {
  if (!props.table && !props.presetSchema) return;
  step.value = 0;
  schema.value = null;
  preview.value = null;
  selectedPath.value = '';
  lastRecordId.value = null;
  relationDialogVisible.value = false;
  childDialogVisible.value = false;
  loadingSchema.value = true;
  try {
    const [draft, environment, menus] = await Promise.all([
      props.presetSchema ? Promise.resolve(props.presetSchema) : getTableSchema(props.table!.name),
      getGeneratorMeta(),
      listGeneratorMenus()
    ]);
    schema.value = normalizeSchema(JSON.parse(JSON.stringify(draft)) as CodegenSchema);
    meta.value = environment;
    menuOptions.value = toMenuOptions(menus);
  } finally {
    loadingSchema.value = false;
  }
  // 从记录进入升级预览时直接进入预览步骤，复用现有 diff 能力
  if (props.presetSchema && schema.value) {
    step.value = 2;
    await loadPreview();
  }
}

async function loadPreview(): Promise<void> {
  if (!schema.value) return;
  previewLoading.value = true;
  try {
    const result = await previewGenerator(buildSchema());
    preview.value = result;
    const preferred =
      result.files.find((file) => file.status === 'conflict') ??
      result.files.find((file) => file.status === 'update') ??
      result.files.find((file) => file.status === 'create') ??
      result.files[0];
    if (preferred) {
      selectFile(preferred);
    } else {
      selectedPath.value = '';
    }
  } finally {
    previewLoading.value = false;
  }
}

function selectFile(file: CodegenFileResult): void {
  selectedPath.value = file.path;
  viewMode.value = file.status !== 'create' && file.diff ? 'diff' : 'full';
}

/** 字段配置页的轻量校验：字段名小驼峰且唯一、标签非空 */
function validateFields(): boolean {
  const current = schema.value;
  if (!current) return false;
  const names = new Set<string>();
  for (const field of current.fields) {
    if (!/^[a-z][A-Za-z0-9]*$/.test(field.name) || !field.label.trim() || names.has(field.name)) {
      ElMessage.warning(t('system.generator.fields.invalidTip'));
      return false;
    }
    names.add(field.name);
  }
  return true;
}

async function handleNext(): Promise<void> {
  if (step.value === 0) {
    const valid = await basicFormRef.value?.validate().catch(() => false);
    if (!valid) return;
    step.value = 1;
    return;
  }
  if (step.value === 1) {
    if (!validateFields()) return;
    step.value = 2;
    nextLoading.value = true;
    try {
      await loadPreview();
    } finally {
      nextLoading.value = false;
    }
  }
}

function close(): void {
  emit('update:modelValue', false);
}

async function handleCopy(): Promise<void> {
  if (!activeFile.value) return;
  try {
    await navigator.clipboard.writeText(activeFile.value.content);
    ElMessage.success(t('system.generator.preview.copied'));
  } catch {
    ElMessage.warning(t('system.generator.preview.copyFailed'));
  }
}

async function handleDownload(): Promise<void> {
  if (!schema.value) return;
  try {
    const current = buildSchema();
    await exportFile(buildGeneratorDownloadRequest(current), `${current.resourceName}-codegen.zip`);
    ElMessage.success(t('system.generator.preview.downloadSuccess'));
  } catch {
    // 失败提示已由请求拦截器统一处理
  }
}

async function handleApply(): Promise<void> {
  const current = buildSchema();
  const conflictCount = preview.value?.files.filter((file) => file.status === 'conflict').length ?? 0;
  try {
    await ElMessageBox.confirm(
      conflictCount > 0
        ? t('system.generator.preview.applyConflictConfirm')
        : t('system.generator.preview.applyConfirm'),
      t('common.tip'),
      {
        type: conflictCount > 0 ? 'warning' : 'info',
        confirmButtonText: t('common.confirm'),
        cancelButtonText: t('common.cancel')
      }
    );
  } catch {
    return;
  }

  applying.value = true;
  try {
    const result = await applyGenerator(current, conflictCount > 0);
    lastRecordId.value = result.record.id;
    emit('applied');
    ElMessage.success(t('system.generator.preview.applySuccess', { count: result.record.files.length }));
    await loadPreview();
  } finally {
    applying.value = false;
  }
}

async function handleRollback(): Promise<void> {
  if (!lastRecordId.value) return;
  try {
    await ElMessageBox.confirm(t('system.generator.rollbackConfirm'), t('common.tip'), {
      type: 'warning',
      confirmButtonText: t('common.confirm'),
      cancelButtonText: t('common.cancel')
    });
  } catch {
    return;
  }
  rollingBack.value = true;
  try {
    await rollbackGenerator(lastRecordId.value);
    lastRecordId.value = null;
    emit('applied');
    ElMessage.success(t('system.generator.rollbackSuccess'));
    await loadPreview();
  } finally {
    rollingBack.value = false;
  }
}

watch(
  () => props.modelValue,
  (visible) => {
    if (visible) void init();
  }
);
</script>

<style scoped lang="scss">
.generator-drawer {
  :deep(.el-drawer__body) {
    padding: 0;
  }
}

.workbench {
  display: flex;
  flex-direction: column;
  height: calc(100vh - 56px);
  min-height: 520px;
  padding: 20px 24px 16px;

  &__steps {
    flex-shrink: 0;
    margin-bottom: 20px;
  }

  &__body {
    flex: 1;
    min-height: 0;
    overflow: auto;
    padding-right: 4px;

    &--preview {
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }
  }

  &__footer {
    flex-shrink: 0;
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding-top: 16px;
    margin-top: 12px;
    border-top: 1px solid var(--el-border-color-lighter);
  }

  &__footer-right {
    display: flex;
    gap: 8px;
  }
}

.basic-form {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  column-gap: 24px;

  @media (max-width: $breakpoint-md) {
    grid-template-columns: 1fr;
  }
}

.form-tip {
  width: 100%;
  font-size: 12px;
  line-height: 18px;
  color: var(--el-text-color-secondary);
}

.field-tip,
.preview-tip {
  margin-bottom: 12px;
}

.field-table {
  width: 100%;
}

.m2-section {
  margin-top: 16px;
  padding: 12px 16px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: var(--el-border-radius-base);

  &__header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 4px;
  }

  &__title {
    font-size: 14px;
    font-weight: 600;
  }
}

.child-config-table {
  margin-top: 8px;
}

.preview-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;

  &__left,
  &__right {
    display: flex;
    align-items: center;
    gap: 8px;
  }
}

.preview-layout {
  flex: 1;
  min-height: 0;
  display: grid;
  grid-template-columns: 300px minmax(0, 1fr);
  gap: 12px;

  @media (max-width: $breakpoint-md) {
    grid-template-columns: 1fr;
  }
}

.preview-files {
  display: flex;
  flex-direction: column;
  min-height: 0;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: var(--el-border-radius-base);
  padding: 8px;

  &__title {
    padding: 4px 8px 8px;
    font-size: 13px;
    font-weight: 600;
  }

  :deep(.el-scrollbar) {
    flex: 1;
    min-height: 0;
  }
}

.preview-file {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 10px;
  border-radius: var(--el-border-radius-base);
  cursor: pointer;
  transition: background-color 0.2s ease;

  &:hover {
    background: var(--el-fill-color-light);
  }

  &.is-active {
    background: var(--el-color-primary-light-9);
  }

  &__main {
    min-width: 0;
    flex: 1;
  }

  &__name {
    font-size: 13px;
    color: var(--el-text-color-primary);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__dir {
    font-size: 12px;
    color: var(--el-text-color-secondary);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.preview-code {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: var(--el-border-radius-base);

  &__header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 6px 12px;
    border-bottom: 1px solid var(--el-border-color-lighter);
  }

  &__path {
    font-size: 13px;
    color: var(--el-text-color-regular);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.code-view {
  flex: 1;
  min-height: 0;
  margin: 0;
  padding: 12px;
  overflow: auto;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 13px;
  line-height: 20px;
  color: var(--el-text-color-regular);
  background: var(--el-fill-color-lighter);

  &__line {
    white-space: pre;
    padding: 0 4px;

    &.is-add {
      color: var(--el-color-success);
      background: var(--el-color-success-light-9);
    }

    &.is-del {
      color: var(--el-color-danger);
      background: var(--el-color-danger-light-9);
    }

    &.is-meta {
      color: var(--el-text-color-secondary);
    }
  }
}
</style>
