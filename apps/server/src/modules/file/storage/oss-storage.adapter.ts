/** OSS 存储适配器：基于 S3 协议对接 RustFS/MinIO/云 OSS，负责 bucket 初始化、上传、删除与 URL 拼接。 */
import { BusinessCode } from '@admin/shared';
import { BusinessException } from '@/common/exceptions/business.exception';
import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  CreateBucketCommand,
  DeleteObjectCommand,
  HeadBucketCommand,
  PutBucketPolicyCommand,
  PutObjectCommand,
  S3Client
} from '@aws-sdk/client-s3';
import { randomUUID } from 'node:crypto';
import { extname } from 'node:path';
import { StorageAdapter, StorageFile, UploadResult } from './storage.interface';

interface OssOptions {
  endpoint: string;
  region: string;
  bucket: string;
  accessKey: string;
  secretKey: string;
  forcePathStyle: boolean;
  publicUrl: string;
  publicRead: boolean;
}

/**
 * S3 兼容对象存储适配器：RustFS / MinIO / 阿里云 OSS(S3 兼容模式) 均可直接使用。
 * 首次使用时自动创建 bucket，按年月分目录存储，返回可直接访问的 URL。
 */
@Injectable()
export class OssStorageAdapter implements StorageAdapter, OnModuleInit {
  private readonly logger = new Logger(OssStorageAdapter.name);
  private readonly options: OssOptions;
  private readonly client: S3Client;
  /** bucket 初始化结果；失败后置空，下次请求重试 */
  private bucketReady: Promise<void> | null = null;

  constructor(private readonly configService: ConfigService) {
    this.options = this.configService.get<OssOptions>('storage.oss') as OssOptions;
    this.client = new S3Client({
      endpoint: this.options.endpoint,
      region: this.options.region,
      forcePathStyle: this.options.forcePathStyle,
      credentials: {
        accessKeyId: this.options.accessKey,
        secretAccessKey: this.options.secretKey
      }
    });
  }

  /** 仅当 STORAGE_TYPE=oss 时预初始化 bucket，失败不阻断应用启动 */
  async onModuleInit(): Promise<void> {
    if (this.configService.get<string>('storage.type') !== 'oss') return;

    try {
      await this.ensureBucket();
      this.logger.log(`对象存储就绪：${this.options.endpoint}/${this.options.bucket}`);
    } catch (error) {
      // 存储暂不可用不应阻断整个应用启动，上传时再抛出明确错误
      this.logger.error(`对象存储初始化失败：${(error as Error).message}`);
    }
  }

  /** 上传对象：key 规则与本地一致（YYYY/MM/uuid.ext），失败统一转业务异常 */
  async save(file: StorageFile): Promise<UploadResult> {
    if (!this.options.accessKey || !this.options.secretKey) {
      throw new BusinessException(
        BusinessCode.BUSINESS_ERROR,
        '对象存储缺少访问密钥，请配置 OSS_ACCESS_KEY / OSS_SECRET_KEY'
      );
    }

    const now = new Date();
    const folder = `${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, '0')}`;
    const extension = extname(file.originalname).toLowerCase() || '.bin';
    const key = `${folder}/${randomUUID()}${extension}`;

    try {
      await this.ensureBucket();
      await this.client.send(
        new PutObjectCommand({
          Bucket: this.options.bucket,
          Key: key,
          Body: file.buffer,
          ContentType: file.mimetype
        })
      );
    } catch (error) {
      this.logger.error(`写入对象存储失败：${(error as Error).message}`);
      throw new BusinessException(BusinessCode.BUSINESS_ERROR, '文件上传失败，请检查对象存储配置');
    }

    return {
      url: this.buildUrl(key),
      path: key,
      name: file.originalname,
      size: file.size,
      mimeType: file.mimetype
    };
  }

  async remove(path: string): Promise<void> {
    try {
      await this.client.send(new DeleteObjectCommand({ Bucket: this.options.bucket, Key: path }));
    } catch (error) {
      this.logger.warn(`删除对象失败：${path} ${(error as Error).message}`);
    }
  }

  /** 懒初始化 bucket：并发调用共享同一个 Promise，失败后置空以便下次请求重试 */
  private ensureBucket(): Promise<void> {
    if (!this.bucketReady) {
      this.bucketReady = this.createBucketIfAbsent().catch((error: unknown) => {
        this.bucketReady = null;
        throw error;
      });
    }
    return this.bucketReady;
  }

  private async createBucketIfAbsent(): Promise<void> {
    try {
      await this.client.send(new HeadBucketCommand({ Bucket: this.options.bucket }));
    } catch (error) {
      if (!this.isBucketNotFound(error)) throw error;
      await this.client.send(new CreateBucketCommand({ Bucket: this.options.bucket }));
      this.logger.log(`已创建 bucket：${this.options.bucket}`);
    }

    if (this.options.publicRead) {
      await this.applyPublicReadPolicy();
    }
  }

  private isBucketNotFound(error: unknown): boolean {
    const s3Error = error as {
      name?: string;
      code?: string;
      Code?: string;
      $metadata?: { httpStatusCode?: number };
    };
    return (
      s3Error.$metadata?.httpStatusCode === 404 ||
      s3Error.name === 'NoSuchBucket' ||
      s3Error.code === 'NoSuchBucket' ||
      s3Error.Code === 'NoSuchBucket'
    );
  }

  /** 开发期默认公读，前端才可以直接回显；生产可设 OSS_PUBLIC_READ=false 改用 CDN 或预签名 */
  private async applyPublicReadPolicy(): Promise<void> {
    await this.client.send(
      new PutBucketPolicyCommand({
        Bucket: this.options.bucket,
        Policy: JSON.stringify({
          Version: '2012-10-17',
          Statement: [
            {
              Effect: 'Allow',
              Principal: { AWS: ['*'] },
              Action: ['s3:GetObject'],
              Resource: [`arn:aws:s3:::${this.options.bucket}/*`]
            }
          ]
        })
      })
    );
  }

  /** 优先使用 publicUrl（CDN/自定义域名），未配置时回退到 endpoint/bucket */
  private buildUrl(key: string): string {
    const base = this.options.publicUrl || `${this.options.endpoint}/${this.options.bucket}`;
    return `${base.replace(/\/+$/, '')}/${key}`;
  }
}
