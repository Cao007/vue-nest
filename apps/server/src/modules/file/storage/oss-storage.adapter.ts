import { BusinessCode } from '@admin/shared';
import { BusinessException } from '@/common/exceptions/business.exception';
import { Injectable, Logger } from '@nestjs/common';
import { StorageAdapter, StorageFile, UploadResult } from './storage.interface';

/**
 * 对象存储适配器（占位实现）。
 * 接入方式：安装 ali-oss / cos-nodejs-sdk-v5 / @aws-sdk/client-s3 之一，
 * 在这里实现 save/remove，并把 STORAGE_TYPE 设为 oss 即可，业务代码无需改动。
 */
@Injectable()
export class OssStorageAdapter implements StorageAdapter {
  private readonly logger = new Logger(OssStorageAdapter.name);

  async save(_file: StorageFile): Promise<UploadResult> {
    this.logger.warn('OSS 存储适配器尚未实现，当前请求被拒绝');
    throw new BusinessException(
      BusinessCode.BUSINESS_ERROR,
      '对象存储尚未配置，请实现 OssStorageAdapter 或改用 local 存储'
    );
  }

  async remove(_path: string): Promise<void> {
    // 接入对象存储后实现
  }
}
