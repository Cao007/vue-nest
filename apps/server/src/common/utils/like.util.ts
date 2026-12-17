/**
 * 模糊查询关键字处理工具。
 * MySQL 的 LIKE 默认以反斜杠为转义符，这里把用户输入中的通配符转义，
 * 避免 % 与 _ 改变筛选语义（参数仍走占位符绑定，不存在 SQL 注入）。
 */

/** 转义 LIKE 通配符：\ % _ 三个字符前置反斜杠 */
export function escapeLikeKeyword(keyword: string): string {
  return keyword.replace(/[\\%_]/g, (char) => `\\${char}`);
}
