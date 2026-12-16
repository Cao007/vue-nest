# DictTag 字典标签

按字典编码与值渲染 `el-tag`，自动按需加载字典数据。文件：`apps/web/src/components/DictTag.vue`。

## 基础用法

传入字典类型编码与当前值即可，组件挂载时会调用 `dictStore.load(code)`：

```vue
<template>
  <DictTag code="sys_user_status" :value="row.status" />
</template>
```

## API

### Attributes

| 属性名  | 说明                                      | 类型               | 默认值 |
| ------- | ----------------------------------------- | ------------------ | ------ |
| `code`  | 字典类型编码，对应「字典管理」中的 `code` | `string`           | —      |
| `value` | 当前值（字符串或数字）                    | `string \| number` | —      |

### Events

无自定义事件。

### Slots

无自定义插槽。

### Exposes

无额外暴露。

## 渲染规则

- 字典加载后按字典项的 `tagType` 渲染 `el-tag`（`size="small"`、`effect="light"`）。
- `tagType` 仅接受 `primary` / `success` / `info` / `warning` / `danger`，非法值回退为 `info`。
- 未命中字典项时回退为直接显示原始值。
- 同一编码在同一会话内只请求一次、并发调用自动去重，详见 [字典与参数模块 · 前端使用](../modules/dict-config.md#前端使用)。
