/** 文件存储抽象层：定义适配器契约与上传结果结构，file 模块不感知具体存储实现。 */
/** 上传结果，前端拿到 url 即可预览/回显 */
export interface UploadResult {
  /** 可直接访问的地址：本地为 /uploads/xxx，OSS 为完整 URL */
  url: string;
  /** 存储路径，删除文件时使用 */
  path: string;
  /** 原始文件名 */
  name: string;
  size: number;
  mimeType: string;
}

export interface StorageFile {
  buffer: Buffer;
  originalname: string;
  mimetype: string;
  size: number;
}

/**
 * 存储适配器接口：新增 OSS / COS / S3 只需实现该接口并在 StorageService 中注册。
 */
export interface StorageAdapter {
  save(file: StorageFile): Promise<UploadResult>;
  remove(path: string): Promise<void>;
}
