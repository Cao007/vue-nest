/**
 * 集中式配置：把环境变量解析成带默认值的结构化配置，
 * 业务代码统一通过 ConfigService 读取，避免散落的 process.env。
 * 默认值仅面向本地开发，生产必须通过环境变量覆盖 JWT 密钥等敏感项。
 */
const toInt = (value: string | undefined, fallback: number): number => {
  const parsed = Number.parseInt(value ?? '', 10);
  return Number.isNaN(parsed) ? fallback : parsed;
};

const toBool = (value: string | undefined, fallback: boolean): boolean => {
  if (value === undefined || value === '') return fallback;
  return value === 'true' || value === '1';
};

export default () => ({
  app: {
    env: process.env.NODE_ENV ?? 'development',
    port: toInt(process.env.PORT, 3000),
    apiPrefix: process.env.API_PREFIX ?? 'api',
    corsOrigin: process.env.CORS_ORIGIN ?? '*',
    // 生产默认关闭接口文档：未显式配置时不能对外暴露 /api/docs，开发环境仍默认开启
    swaggerEnabled: toBool(process.env.SWAGGER_ENABLED, process.env.NODE_ENV !== 'production'),
    // 信任的反向代理跳数：决定 req.ip 是否取 X-Forwarded-For，部署在 nginx 之后时为 1
    trustProxyHops: toInt(process.env.TRUST_PROXY_HOPS, 1)
  },
  auth: {
    // 会话绝对最长存活时间：超过后即使一直刷新也必须重新登录，限制 refreshToken 泄露后的续期窗口
    sessionMaxAge: process.env.SESSION_MAX_AGE ?? '30d'
  },
  database: {
    host: process.env.DB_HOST ?? '127.0.0.1',
    port: toInt(process.env.DB_PORT, 3306),
    username: process.env.DB_USERNAME ?? 'root',
    password: process.env.DB_PASSWORD ?? '',
    database: process.env.DB_DATABASE ?? 'admin_scaffold',
    synchronize: toBool(process.env.DB_SYNCHRONIZE, false),
    logging: toBool(process.env.DB_LOGGING, false)
  },
  redis: {
    host: process.env.REDIS_HOST ?? '127.0.0.1',
    port: toInt(process.env.REDIS_PORT, 6379),
    password: process.env.REDIS_PASSWORD || undefined,
    db: toInt(process.env.REDIS_DB, 0)
  },
  jwt: {
    accessSecret: process.env.JWT_ACCESS_SECRET ?? 'dev_access_secret',
    refreshSecret: process.env.JWT_REFRESH_SECRET ?? 'dev_refresh_secret',
    accessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN ?? '2h',
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN ?? '7d'
  },
  captcha: {
    enabled: toBool(process.env.CAPTCHA_ENABLED, true)
  },
  storage: {
    type: process.env.STORAGE_TYPE ?? 'local',
    uploadDir: process.env.UPLOAD_DIR ?? 'uploads',
    maxSize: toInt(process.env.UPLOAD_MAX_SIZE, 10 * 1024 * 1024),
    // S3 兼容对象存储（RustFS / MinIO / OSS 均可），仅 STORAGE_TYPE=oss 时生效
    oss: {
      endpoint: process.env.OSS_ENDPOINT ?? 'http://127.0.0.1:9000',
      region: process.env.OSS_REGION ?? 'us-east-1',
      bucket: process.env.OSS_BUCKET ?? 'admin-scaffold',
      accessKey: process.env.OSS_ACCESS_KEY ?? '',
      secretKey: process.env.OSS_SECRET_KEY ?? '',
      forcePathStyle: toBool(process.env.OSS_FORCE_PATH_STYLE, true),
      // 对外访问域名（CDN / 公读域名）；留空则按 endpoint/bucket 拼路径
      publicUrl: process.env.OSS_PUBLIC_URL ?? '',
      publicRead: toBool(process.env.OSS_PUBLIC_READ, false)
    }
  }
});

/**
 * 生产环境启动前置校验：敏感配置缺失或仍是仓库内置默认值时直接失败，
 * 避免绕过 deploy.sh（docker run / pm2 / systemd 直启）时带着公开密钥或全开放 CORS 上线。
 */
export function assertProductionConfig(): void {
  if ((process.env.NODE_ENV ?? 'development') !== 'production') return;

  const problems: string[] = [];
  const accessSecret = process.env.JWT_ACCESS_SECRET ?? '';
  const refreshSecret = process.env.JWT_REFRESH_SECRET ?? '';
  const devDefaults = ['dev_access_secret', 'dev_refresh_secret'];

  const secrets: Array<[string, string]> = [
    ['JWT_ACCESS_SECRET', accessSecret],
    ['JWT_REFRESH_SECRET', refreshSecret]
  ];
  for (const [name, value] of secrets) {
    if (value.length < 32) problems.push(`${name} 未设置或长度不足 32 位`);
    else if (devDefaults.includes(value)) problems.push(`${name} 不能使用仓库内置的开发默认值`);
  }
  if (accessSecret && accessSecret === refreshSecret) {
    problems.push('JWT_ACCESS_SECRET 与 JWT_REFRESH_SECRET 必须不同');
  }
  // 接口开启了 credentials，回显任意 Origin 等于允许任意站点跨域携带凭证
  if (!process.env.CORS_ORIGIN || process.env.CORS_ORIGIN.trim() === '*') {
    problems.push('CORS_ORIGIN 未设置或为 *（接口开启了 credentials）');
  }

  if (problems.length > 0) {
    throw new Error(`生产环境配置校验失败：\n- ${problems.join('\n- ')}`);
  }
}
