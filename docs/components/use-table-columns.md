# useTableColumns 表格列管理

管理表格列定义、显隐与顺序，并将用户偏好按表名持久化到 `localStorage`。文件：`apps/web/src/composables/useTableColumns.ts`。

## 基础用法

```ts
import { useTableColumns } from '@/composables/useTableColumns';

const { columns, visibleColumns, setVisible, move, reset } = useTableColumns('system:notice', [
  { key: 'title', prop: 'title', labelKey: 'system.notice.columns.title', minWidth: 160 },
  { key: 'status', prop: 'status', labelKey: 'system.notice.columns.status', width: 100, align: 'center' },
  { key: 'actions', labelKey: 'table.actions', width: 140, align: 'center', fixed: 'right' }
]);
```

- `visibleColumns` 传给 [DataTable](./data-table.md) 渲染。
- `columns` 传给 [TableColumnSetting](./table-column-setting.md) 展示全部列。
- `setVisible` / `move` / `reset` 直接绑定到 `TableColumnSetting` 的 `toggle` / `move` / `reset` 事件。

## API

### 参数

| 参数名     | 说明                                                                   | 类型            | 默认值 |
| ---------- | ---------------------------------------------------------------------- | --------------- | ------ |
| `tableId`  | 表格唯一标识，用于 `localStorage` 键名 `admin:table-columns:{tableId}` | `string`        | —      |
| `defaults` | 默认列定义                                                             | `TableColumn[]` | —      |

### 返回值

| 字段             | 说明                                             | 类型                                      |
| ---------------- | ------------------------------------------------ | ----------------------------------------- |
| `columns`        | 全部列定义（已合并本地偏好并按当前语言翻译标题） | `ComputedRef<TableColumn[]>`              |
| `visibleColumns` | 过滤掉隐藏列后的列定义，传给 `DataTable`         | `ComputedRef<TableColumn[]>`              |
| `setVisible`     | 设置某列显隐并持久化                             | `(key: string, visible: boolean) => void` |
| `move`           | 调整列顺序并持久化                               | `(from: number, to: number) => void`      |
| `reset`          | 恢复默认列定义并清除本地存储                     | `() => void`                              |

### TableColumn 字段

| 字段名                | 说明                                          | 类型                            | 默认值  |
| --------------------- | --------------------------------------------- | ------------------------------- | ------- |
| `key`                 | 唯一键，同时作为 `DataTable` 的插槽名（必填） | `string`                        | —       |
| `label`               | 列标题；传入 `labelKey` 时忽略该值            | `string`                        | —       |
| `labelKey`            | 列标题的 i18n key，随语言切换实时翻译         | `string`                        | —       |
| `prop`                | 字段路径，未提供插槽时回退显示该字段值        | `string`                        | —       |
| `width` / `minWidth`  | 透传给 `el-table-column`                      | `number \| string`              | —       |
| `align`               | 对齐方式                                      | `'left' \| 'center' \| 'right'` | —       |
| `fixed`               | 固定列                                        | `boolean \| 'left' \| 'right'`  | —       |
| `sortable`            | 排序                                          | `boolean \| 'custom'`           | —       |
| `showOverflowTooltip` | 超长省略提示                                  | `boolean`                       | `false` |
| `visible`             | 默认是否显示，缺省为显示                      | `boolean`                       | `true`  |

## 行为约定

- **持久化**：按 `tableId` 将 `{ order, hidden }` 差异写入 `localStorage` 的 `admin:table-columns:{tableId}`；读取时与默认列定义合并，**新增列自动追加到末尾**，不会因旧偏好丢失。
- **标题翻译**：`columns` 是计算属性，`labelKey` 通过 `useI18n().t()` 实时翻译，`TableColumnSetting` 与表头会随语言切换同步更新。
- **顺序调整**：`move(from, to)` 同时被拖拽排序与 `TableColumnSetting` 使用；`reset()` 恢复默认并清除本地存储。
- **空值异常**：本地存储损坏或清空时会自动回退默认列定义。
