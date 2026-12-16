/** 本地存储适配器：文件落盘到 uploadDir，相对路径形如 YYYY/MM/uuid.ext。 */
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { mkdir, unlink, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { extname, join, resolve } from 'node:path';
import { StorageAdapter, StorageFile, UploadResult } from './storage.interface';

/**
 * 本地磁盘存储：按年月分目录，URL 由 main.ts 中的静态资源中间件提供访问。
 */
@Injectable()
export class LocalStorageAdapter implements StorageAdapter {
  constructor(private readonly configService: ConfigService) {}

  /** 上传根目录：相对进程工作目录解析，需与 main.ts 静态资源中间件目录一致 */
  private get rootDir(): string {
    return resolve(process.cwd(), this.configService.get<string>('storage.uploadDir') ?? 'uploads');
  }

  /** 保存到磁盘：按年月分目录，文件名用 UUID 避免重名与泄露原始文件名 */
  async save(file: StorageFile): Promise<UploadResult> {
    const now = new Date();
    const folder = `${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, '0')}`;
    const extension = extname(file.originalname).toLowerCase() || '.bin';
    const filename = `${randomUUID()}${extension}`;
    const absoluteDir = join(this.rootDir, folder);

    await mkdir(absoluteDir, { recursive: true });
    await writeFile(join(absoluteDir, filename), file.buffer);

    const relativePath = `${folder}/${filename}`;
    return {
      url: `/uploads/${relativePath}`,
      path: relativePath,
      name: file.originalname,
      size: file.size,
      mimeType: file.mimetype
    };
  }

  /** 删除文件：文件不存在或无权限时静默忽略，不阻塞调用方 */
  async remove(path: string): Promise<void> {
    await unlink(join(this.rootDir, path)).catch(() => undefined);
  }
}
