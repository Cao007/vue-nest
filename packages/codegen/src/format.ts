/** 代码格式化：复用仓库 Prettier 配置，保证生成与合并后的文件通过 format:check。 */
import prettier from 'prettier';

// 与根目录 .prettierrc.json 保持一致
const PRETTIER_OPTIONS = {
  semi: true,
  singleQuote: true,
  printWidth: 110,
  tabWidth: 2,
  trailingComma: 'none' as const,
  arrowParens: 'always' as const,
  endOfLine: 'lf' as const,
  vueIndentScriptAndStyle: false
};

/** 按文件类型格式化代码 */
export async function formatCode(content: string, parser: 'typescript' | 'vue'): Promise<string> {
  try {
    return await prettier.format(content, { ...PRETTIER_OPTIONS, parser });
  } catch (error) {
    throw new Error(`生成代码格式化失败：${(error as Error).message}`);
  }
}

/** 合并共享文件后按 TypeScript 解析器格式化 */
export function formatTypeScript(content: string): Promise<string> {
  return formatCode(content, 'typescript');
}
