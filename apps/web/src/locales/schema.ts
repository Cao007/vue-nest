import zhCN from './zh-CN';

/** 把语言包的字面量类型放宽为 string，用于约束其他语言包拥有完全一致的键结构 */
type DeepString<T> = T extends string
  ? string
  : T extends readonly (infer U)[]
    ? DeepString<U>[]
    : T extends Record<string, unknown>
      ? { [K in keyof T]: DeepString<T[K]> }
      : T;

export type MessageSchema = DeepString<typeof zhCN>;
