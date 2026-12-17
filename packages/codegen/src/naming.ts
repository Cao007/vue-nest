/** 命名转换工具：表名/列名与各类标识符之间的确定性转换。 */

/** 下划线/中划线转大驼峰：product_type / product-type → ProductType */
export function toPascalCase(input: string): string {
  return input
    .replace(/[^a-zA-Z0-9]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('');
}

/** 任意分隔符转小驼峰：product_name / product-type → productName */
export function toCamelCase(input: string): string {
  const pascal = toPascalCase(input);
  return pascal ? pascal.charAt(0).toLowerCase() + pascal.slice(1) : '';
}

/** 大驼峰/下划线转短横线：ProductType → product-type */
export function toKebabCase(input: string): string {
  return input
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replace(/[_\s]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .toLowerCase();
}

/** 去掉常见表前缀，得到业务资源名：sys_notice → notice */
export function stripTablePrefix(tableName: string): string {
  return tableName.replace(/^(sys|biz|tb|t|app)_/, '');
}

/** 简单复数形式，仅用于接口函数命名：Product → Products */
export function pluralizeEntity(entityName: string): string {
  if (/[sxz]$/i.test(entityName) || /(ch|sh)$/i.test(entityName)) return `${entityName}es`;
  if (/[^aeiou]y$/i.test(entityName)) return `${entityName.slice(0, -1)}ies`;
  return `${entityName}s`;
}
