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

  private get rootDir(): string {
    return resolve(process.cwd(), this.configService.get<string>('storage.uploadDir') ?? 'uploads');
  }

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

  async remove(path: string): Promise<void> {
    await unlink(join(this.rootDir, path)).catch(() => undefined);
  }
}
