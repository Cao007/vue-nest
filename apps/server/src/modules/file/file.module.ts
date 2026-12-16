/** 文件模块：同时注册本地与 OSS 适配器，由 StorageService 按配置二选一。 */
import { Module } from '@nestjs/common';
import { FileController } from './file.controller';
import { LocalStorageAdapter } from './storage/local-storage.adapter';
import { OssStorageAdapter } from './storage/oss-storage.adapter';
import { StorageService } from './storage/storage.service';

@Module({
  controllers: [FileController],
  providers: [LocalStorageAdapter, OssStorageAdapter, StorageService],
  exports: [StorageService]
})
export class FileModule {}
