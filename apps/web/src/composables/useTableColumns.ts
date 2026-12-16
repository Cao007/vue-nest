import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';

/**
 * 表格列管理：把“列定义”与“用户偏好（显隐、顺序）”分离。
 * 持久化只存顺序与隐藏项两个 key 数组，读取时再与默认定义合并，这样代码里新增的列自动追加在末尾且默认可见。
 */
/** 表格列定义：既描述渲染方式，也承载显隐与顺序状态 */
export interface TableColumn {
  /** 唯一键，同时作为表格插槽名 */
  key: string;
  /** 列标题；传入 labelKey 时忽略该值，始终按当前语言翻译 */
  label?: string;
  /** 列标题的 i18n key，支持运行时切换语言 */
  labelKey?: string;
  prop?: string;
  width?: number | string;
  minWidth?: number | string;
  align?: 'left' | 'center' | 'right';
  fixed?: boolean | 'left' | 'right';
  sortable?: boolean | 'custom';
  showOverflowTooltip?: boolean;
  /** 默认是否显示，不传为显示 */
  visible?: boolean;
}

interface StoredColumnState {
  order: string[];
  hidden: string[];
}

const STORAGE_PREFIX = 'admin:table-columns:';

function readState(tableId: string): StoredColumnState | null {
  try {
    const raw = localStorage.getItem(STORAGE_PREFIX + tableId);
    if (!raw) return null;

    const parsed = JSON.parse(raw) as StoredColumnState;
    return Array.isArray(parsed.order) && Array.isArray(parsed.hidden) ? parsed : null;
  } catch {
    // 存储被清空或内容损坏时退回默认列，不影响页面渲染
    return null;
  }
}

/** 按存储的顺序与隐藏项合并默认定义，新加的列追加在末尾 */
function mergeStored(defs: TableColumn[], state: StoredColumnState | null): TableColumn[] {
  const hidden = new Set(state?.hidden ?? []);
  const pending = new Map(defs.map((item) => [item.key, item]));
  const merged: TableColumn[] = [];

  for (const key of state?.order ?? []) {
    const item = pending.get(key);
    if (!item) continue;

    merged.push({ ...item, visible: !hidden.has(key) });
    pending.delete(key);
  }

  for (const item of pending.values()) {
    merged.push({ ...item, visible: item.visible !== false && !hidden.has(item.key) });
  }

  return merged;
}

/**
 * 管理表格列的显隐与排序，按表名把用户偏好存入 localStorage。
 * 传 visibleColumns 给 DataTable 渲染，columns 给 TableColumnSetting 展示全部列。
 */
export function useTableColumns(tableId: string, defaults: TableColumn[]) {
  const { t } = useI18n();
  const rawColumns = ref<TableColumn[]>(mergeStored(defaults, readState(tableId)));

  // 标题按当前语言实时翻译，切换语言时表格与列设置同步更新
  const columns = computed<TableColumn[]>(() =>
    rawColumns.value.map((col) => ({
      ...col,
      label: col.labelKey ? t(col.labelKey) : (col.label ?? col.key)
    }))
  );

  const visibleColumns = computed(() => columns.value.filter((col) => col.visible !== false));

  // 只持久化顺序与隐藏项，不整份保存列定义，避免默认列配置变更后无法生效
  function persist(): void {
    const state: StoredColumnState = {
      order: rawColumns.value.map((col) => col.key),
      hidden: rawColumns.value.filter((col) => col.visible === false).map((col) => col.key)
    };
    localStorage.setItem(STORAGE_PREFIX + tableId, JSON.stringify(state));
  }

  function setVisible(key: string, visible: boolean): void {
    const target = rawColumns.value.find((col) => col.key === key);
    if (!target) return;

    target.visible = visible;
    persist();
  }

  function move(from: number, to: number): void {
    if (from === to || from < 0 || to < 0 || from >= rawColumns.value.length) return;

    const [item] = rawColumns.value.splice(from, 1);
    rawColumns.value.splice(to, 0, item);
    persist();
  }

  /** 清除本地偏好并恢复默认列定义与默认显隐 */
  function reset(): void {
    rawColumns.value = mergeStored(defaults, null);
    localStorage.removeItem(STORAGE_PREFIX + tableId);
  }

  return { columns, visibleColumns, setVisible, move, reset };
}
