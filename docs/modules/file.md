# 文件模块（file）

提供统一的文件上传能力：校验文件大小与扩展名后，按 `STORAGE_TYPE` 交给本地磁盘或 S3 兼容对象存储适配器保存，并返回可直接访问的 URL。

## 快速使用

### 上传文件

前端直接复用 `apps/web/src/api/file.ts` 的 `uploadFile(file)`，后端对应接口为 `POST /system/files/upload`（multipart 字段 `file`），返回 `{ url, path, name, size, mimeType }`。

### 切换存储方式

修改 `STORAGE_TYPE`：`local` 写本地 `UPLOAD_DIR` 并由后端静态中间件 / Nginx 提供 `/uploads/` 访问；`oss` 走 S3 兼容对象存储（RustFS / MinIO / 云 OSS）。`oss` 模式下浏览器可达地址由 `OSS_PUBLIC_URL` 决定，生产必须配置公网域名或 CDN；走同域 `/oss` 时由 Nginx `location ^~ /oss/` 反代到 RustFS，且桶需公读。

### 新增存储类型

1. 实现 `StorageAdapter` 接口的 `save` 与 `remove` 方法；
2. 在 `FileModule` 中注册适配器，并在 `StorageService` 构造时按配置选择；
3. 补充对应的环境变量与配置映射。

不要在 Controller 或业务 Service 中判断存储类型，也不要绕过 `StorageService` 直接写文件。

## 关键文件

| 文件                                                            | 说明                                                                 |
| --------------------------------------------------------------- | -------------------------------------------------------------------- |
| `apps/server/src/modules/file/file.controller.ts`               | `POST /system/files/upload`，接收 multipart 字段 `file`              |
| `apps/server/src/modules/file/storage/storage.service.ts`       | 大小 / 扩展名白名单校验，按配置选择适配器                            |
| `apps/server/src/modules/file/storage/storage.interface.ts`     | `StorageAdapter` 抽象接口与上传结果结构                              |
| `apps/server/src/modules/file/storage/local-storage.adapter.ts` | 本地磁盘存储（按年月分目录）                                         |
| `apps/server/src/modules/file/storage/oss-storage.adapter.ts`   | S3 兼容对象存储（RustFS / MinIO / 云 OSS）                           |
| `apps/server/src/main.ts`                                       | `useStaticAssets(uploadDir, ...)`，附加 nosniff/CSP 响应头           |
| `deploy/nginx.conf`                                             | 生产环境 `/uploads/` 反代到 server 并设置缓存、`/oss/` 反代到 RustFS |
| `apps/web/src/api/file.ts`                                      | 前端上传封装与头像回显                                               |

## 上传流程

```mermaid
flowchart TD
    Start["客户端 POST /system/files/upload（multipart: file）"] --> Guard["全局守卫：登录 + @Perms('system:file:upload')"]
    Guard --> Mw["FileInterceptor('file') 读取到内存 buffer"]
    Mw --> Empty{"文件存在且 size > 0？"}
    Empty -->|"否"| BadReq["400 请选择要上传的文件"]
    Empty -->|"是"| Size{"size <= UPLOAD_MAX_SIZE？"}
    Size -->|"否"| TooBig["400 文件大小超出限制"]
    Size -->|"是"| Ext{"扩展名在白名单内？"}
    Ext -->|"否"| BadType["400 不支持的文件类型"]
    Ext -->|"是"| Switch{"STORAGE_TYPE"}
    Switch -->|"local（默认）"| Local["LocalStorageAdapter.save"]
    Switch -->|"oss"| Oss["OssStorageAdapter.save"]
    Local --> Result["返回 { url, path, name, size, mimeType }"]
    Oss --> Result
```

- 允许的扩展名白名单：图片（jpg/jpeg/png/gif/webp）、文档（pdf/doc/docx/xls/xlsx/ppt/pptx/txt/md/csv）与 zip；出于 XSS 防护不接收 SVG 等可承载脚本的类型。
- 上传大小由 `UPLOAD_MAX_SIZE` 在 Multer 层与 `StorageService` 双重限制；MIME 类型由服务端按扩展名映射，不信任客户端 `Content-Type`。
- `StorageService` 在构造时根据 `storage.type` 选定适配器，业务代码不感知存储类型。
- 本地上传文件由静态中间件附加 `X-Content-Type-Options: nosniff` 与 `Content-Security-Policy: default-src 'none'; sandbox`。
- 上传接口带 `@Log('文件管理', '上传文件')`，会记录到操作日志。

## 本地存储（local）

```mermaid
sequenceDiagram
    autonumber
    participant C as 客户端
    participant L as LocalStorageAdapter
    participant FS as 本地磁盘 uploadDir
    participant N as main.ts 静态中间件
    C->>L: save(file)
    L->>L: 生成相对路径 {YYYY}/{MM}/{uuid}{ext}
    L->>FS: mkdir -p 并 writeFile
    L-->>C: url = /uploads/{YYYY}/{MM}/{uuid}{ext}
    C->>N: GET /uploads/...
    N->>FS: 读取 uploadDir 下对应文件并返回
```

- 落盘根目录为 `resolve(process.cwd(), UPLOAD_DIR)`，开发环境即 `apps/server/uploads`；生产环境映射到 Docker 命名卷 `uploads`（容器内路径 `/app/apps/server/uploads`）。
- 返回的 URL 为站内相对路径 `/uploads/...`。开发环境由后端静态中间件直接响应；生产环境由 Nginx `location ^~ /uploads/` 反代到 `server:3000`。
- Nginx 中 `/uploads/` 的 `^~` 不可去掉，否则会被静态资源正则截获导致 404。

## 对象存储（oss）

```mermaid
sequenceDiagram
    autonumber
    participant C as 客户端
    participant O as OssStorageAdapter
    participant S3 as S3 兼容存储
    C->>O: save(file)
    O->>O: ensureBucket()（复用同一 Promise，失败后下次重试）
    O->>S3: HeadBucket(bucket)
    alt bucket 不存在
        O->>S3: CreateBucket(bucket)
    end
    opt OSS_PUBLIC_READ=true
        O->>S3: PutBucketPolicy 允许 s3:GetObject 公读
    end
    O->>S3: PutObject({ Bucket, Key: {YYYY}/{MM}/{uuid}{ext}, Body, ContentType })
    O-->>C: url = {OSS_PUBLIC_URL 或 endpoint/bucket}/{key}
```

- 应用启动时 `OssStorageAdapter.onModuleInit` 仅在 `STORAGE_TYPE=oss` 时尝试初始化 bucket；初始化失败只记录错误、不阻断启动，真正上传时再抛出明确错误。
- `OSS_PUBLIC_READ` 默认 `false`，避免上传对象默认暴露公网；仅确认需要公开读时显式设为 `true`。
- `OSS_FORCE_PATH_STYLE`：RustFS / MinIO 为 `true`，云厂商 OSS（S3 兼容模式）通常为 `false`。
- URL 拼接：优先 `OSS_PUBLIC_URL`，为空时回退为 `{OSS_ENDPOINT}/{OSS_BUCKET}/{key}`。生产环境 `OSS_ENDPOINT` 是集群内部地址（如 `http://rustfs:9000`），必须配置浏览器可达的 `OSS_PUBLIC_URL`（公网域名或 CDN），否则前端拿到的图片地址无法访问；`STORAGE_TYPE=local` 时该变量请置空以通过部署占位符校验。
- `OSS_PUBLIC_URL` 走同域 `/oss` 时，`deploy/nginx.conf` 的 `location ^~ /oss/` 会把 `/oss/<bucket>/<key>` 反代到 `rustfs:9000/<bucket>/<key>`（`^~` 不可去掉，否则会被静态资源正则截获而 404），且桶必须公读（`OSS_PUBLIC_READ=true`）才能匿名访问；不想公开读就改用 CDN 域名或签名 URL。
- `remove(path)` 删除对应对象，失败只记录警告。
