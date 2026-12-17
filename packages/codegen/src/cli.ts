#!/usr/bin/env node
/**
 * 代码生成 CLI：与 Web 工作台共用同一套生成引擎。
 * 用法：pnpm gen --schema schema.json [--write] [--overwrite] [--zip out.zip] [--cwd 项目根] [--json]
 */
import type { CodegenSchema } from '@admin/shared';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { applyGeneration, buildZip, previewGeneration, resolveWorkspaceRoot } from './engine';

interface CliOptions {
  schemaPath?: string;
  write: boolean;
  overwrite: boolean;
  zipPath?: string;
  cwd?: string;
  json: boolean;
}

function parseArgs(argv: string[]): CliOptions {
  const options: CliOptions = { write: false, overwrite: false, json: false };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === '--write') options.write = true;
    else if (arg === '--overwrite') options.overwrite = true;
    else if (arg === '--json') options.json = true;
    else if (arg === '--schema') options.schemaPath = argv[++index];
    else if (arg === '--zip') options.zipPath = argv[++index];
    else if (arg === '--cwd') options.cwd = argv[++index];
  }
  return options;
}

async function main(): Promise<void> {
  const options = parseArgs(process.argv.slice(2));
  if (!options.schemaPath) {
    console.error(
      '用法：pnpm gen --schema <schema.json> [--write] [--overwrite] [--zip <out.zip>] [--cwd <dir>]'
    );
    process.exitCode = 1;
    return;
  }

  const schema = JSON.parse(readFileSync(resolve(options.schemaPath), 'utf8')) as CodegenSchema;
  const workspaceRoot = resolveWorkspaceRoot(options.cwd ? resolve(options.cwd) : process.cwd());

  if (options.zipPath) {
    const zip = await buildZip(schema, workspaceRoot);
    writeFileSync(resolve(options.zipPath), Buffer.from(zip));
    console.log(`已打包：${resolve(options.zipPath)}`);
    return;
  }

  if (options.write) {
    const result = await applyGeneration(schema, workspaceRoot, { overwrite: options.overwrite });
    if (options.json) {
      console.log(JSON.stringify(result, null, 2));
    } else {
      console.log(`已写入 ${result.record.files.length} 个文件，记录编号：${result.record.id}`);
      for (const file of result.record.files) {
        console.log(`  [${file.action === 'create' ? '新增' : '修改'}] ${file.path}`);
      }
      console.log('下一步：执行 pnpm seed 同步菜单与权限，并重启后端服务。');
    }
    return;
  }

  const preview = await previewGeneration(schema, workspaceRoot);
  if (options.json) {
    console.log(JSON.stringify(preview, null, 2));
    return;
  }

  const statusLabel: Record<string, string> = {
    create: '新增',
    update: '修改',
    unchanged: '无变化',
    conflict: '冲突'
  };
  for (const file of preview.files) {
    console.log(`[${statusLabel[file.status] ?? file.status}] ${file.path}`);
  }
  for (const warning of preview.warnings) console.log(`警告：${warning}`);
  console.log('预览模式未写入文件，追加 --write 可写入项目源码。');
}

main().catch((error: Error) => {
  console.error(`生成失败：${error.message}`);
  process.exitCode = 1;
});
