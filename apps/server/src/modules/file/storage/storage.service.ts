/** 文件存储服务：统一做大小与扩展名白名单校验，再委托给 local/oss 适配器。 */
import { BusinessException } from '@/common/exceptions/business.exception';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { extname } from 'node:path';
import { LocalStorageAdapter } from './local-storage.adapter';
import { OssStorageAdapter } from './oss-storage.adapter';
import { StorageAdapter, StorageFile, UploadResult } from './storage.interface';

/** 允许上传的扩展名白名单 */
const ALLOWED_EXTENSIONS = new Set([
  '.jpg',
  '.jpeg',
  '.png',
  '.gif',
  '.webp',
  '.svg',
  '.pdf',
  '.doc',
  '.docx',
  '.xls',
  '.xlsx',
  '.ppt',
  '.pptx',
  '.txt',
  '.md',
  '.csv',
  '.zip'
]);

/** 文件服务：校验大小/类型后交给具体存储适配器 */
@Injectable()
export class StorageService {
  private readonly adapter: StorageAdapter;
  private readonly maxSize: number;

  constructor(
    private readonly configService: ConfigService,
    localAdapter: LocalStorageAdapter,
    ossAdapter: OssStorageAdapter
  ) {
    // 启动时按 STORAGE_TYPE 选定适配器，运行期不再切换
    this.adapter = this.configService.get<string>('storage.type') === 'oss' ? ossAdapter : localAdapter;
    this.maxSize = this.configService.get<number>('storage.maxSize') ?? 10 * 1024 * 1024;
  }

  /** 上传入口：校验非空、大小上限与扩展名白名单后交给当前适配器保存 */
  async upload(file: StorageFile): Promise<UploadResult> {
    if (!file || !file.buffer || file.size === 0) {
      throw BusinessException.badRequest('请选择要上传的文件');
    }
    if (file.size > this.maxSize) {
      throw BusinessException.badRequest(`文件大小不能超过 ${Math.round(this.maxSize / 1024 / 1024)}MB`);
    }

    const extension = extname(file.originalname).toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(extension)) {
      throw BusinessException.badRequest(`不支持的文件类型：${extension || '未知'}`);
    }

    return this.adapter.save(file);
  }

  async remove(path: string): Promise<void> {
    await this.adapter.remove(path);
  }
}
