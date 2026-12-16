import zhCN from './zh-CN';

/**
 * 以 zh-CN 为基准生成键结构类型：DeepString 把字面量类型放宽为 string，
 * 用于约束其他语言包拥有完全一致的键结构，漏键/多键会在编译期报错（en-US.ts 显式标注了 MessageSchema）。
 */
type DeepString<T> = T extends string
  ? string
  : T extends readonly (infer U)[]
    ? DeepString<U>[]
    : T extends Record<string, unknown>
      ? { [K in keyof T]: DeepString<T[K]> }
      : T;

export type MessageSchema = DeepString<typeof zhCN>;
