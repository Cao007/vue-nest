/**
 * 字典项 Excel 导出列与导入列定义。
 * 导出、模板、导入校验共用同一套表头，保证导出文件可直接作为导入模板使用。
 */
import type { ExcelExportColumn, ExcelImportColumn } from '@/common/excel/excel.types';
import type { SysDictItem } from './entities/dict-item.entity';

/** 标签样式可选值（与前端 tagTypeOptions 保持一致） */
const TAG_TYPES = ['primary', 'success', 'warning', 'danger', 'info'];

/** 字典项导出列白名单：只导出这里声明的字段，不接受请求方自定义字段 */
export const DICT_ITEM_EXPORT_COLUMNS: ExcelExportColumn<SysDictItem>[] = [
  { key: 'label', header: '标签', width: 24 },
  { key: 'value', header: '键值', width: 24 },
  { key: 'sort', header: '排序', width: 10 },
  {
    key: 'status',
    header: '状态',
    width: 12,
    formatter: (row) => (row.status === 1 ? '启用' : '禁用')
  },
  { key: 'tagType', header: '标签样式', width: 14 },
  { key: 'remark', header: '备注', width: 32 }
];

/**
 * 构造字典项导入列定义。
 * 闭包持有 existingValues / seenValues 用于跨行校验（与已有字典项重复、文件内重复），
 * 因此每次导入请求都需要重新调用，不能跨请求复用同一个列定义对象。
 */
export function buildDictItemImportColumns(
  existingValues: Set<string>,
  seenValues: Map<string, number>
): ExcelImportColumn[] {
  return [
    {
      key: 'label',
      header: '标签',
      width: 24,
      required: true,
      note: '展示文本，如：男，最长 64 个字符',
      validate: (value) => (value.length > 64 ? '标签长度不能超过 64 个字符' : undefined)
    },
    {
      key: 'value',
      header: '键值',
      width: 24,
      required: true,
      note: '存储值，如：1；同一字典内不可重复，最长 64 个字符',
      validate: (value, _row, rowNumber) => {
        if (value.length > 64) return '键值长度不能超过 64 个字符';
        if (existingValues.has(value)) return `键值「${value}」已存在于当前字典`;
        const previousRow = seenValues.get(value);
        if (previousRow) return `键值「${value}」与第 ${previousRow} 行重复`;
        seenValues.set(value, rowNumber);
        return undefined;
      }
    },
    {
      key: 'sort',
      header: '排序',
      width: 10,
      note: '0-9999 的整数，越小越靠前，留空按 0 处理',
      validate: (value) =>
        /^\d+$/.test(value) && Number(value) <= 9999 ? undefined : '排序必须为 0-9999 的整数'
    },
    {
      key: 'status',
      header: '状态',
      width: 12,
      note: '填写 1/0 或 启用/禁用，留空默认启用',
      validate: (value) =>
        ['1', '0', '启用', '禁用'].includes(value) ? undefined : '状态只能填写 1、0、启用 或 禁用'
    },
    {
      key: 'tagType',
      header: '标签样式',
      width: 14,
      note: `可选值：${TAG_TYPES.join(' / ')}，留空表示默认`,
      validate: (value) =>
        TAG_TYPES.includes(value)
          ? undefined
          : '标签样式只能填写 primary、success、warning、danger、info 或留空'
    },
    {
      key: 'remark',
      header: '备注',
      width: 32,
      note: '最长 255 个字符',
      validate: (value) => (value.length > 255 ? '备注长度不能超过 255 个字符' : undefined)
    }
  ];
}
