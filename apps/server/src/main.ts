/**
 * 服务启动入口：全局前缀 / CORS / 静态文件 / 校验管道 / Swagger 配置。
 * 业务相关的全局守卫、拦截器、异常过滤器在 AppModule 中注册。
 */
import { BusinessCode } from '@admin/shared';
import { AppModule } from './app.module';
import { BusinessException } from './common/exceptions/business.exception';
import { assertProductionConfig } from './config/configuration';
import { Logger, ValidationPipe, ValidationError } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { mkdirSync } from 'node:fs';
import { relative, resolve } from 'node:path';

/** 递归收集校验错误信息，优先返回中文提示 */
function flattenValidationErrors(errors: ValidationError[], prefix = ''): string[] {
  return errors.flatMap((error) => {
    const path = prefix ? `${prefix}.${error.property}` : error.property;
    const current = error.constraints ? Object.values(error.constraints) : [];
    const children = error.children?.length ? flattenValidationErrors(error.children, path) : [];
    return [...current, ...children];
  });
}

async function bootstrap(): Promise<void> {
  // 生产环境先校验敏感配置（JWT 密钥、CORS），不合规直接失败，不带着默认值上线
  assertProductionConfig();

  // 关闭默认 body 解析并在下方显式注册：大屏配置 JSON 可能超过默认 100kb 限制
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { bodyParser: false });
  app.useBodyParser('json', { limit: '2mb' });
  app.useBodyParser('urlencoded', { limit: '2mb', extended: true });
  const configService = app.get(ConfigService);

  const port = configService.get<number>('app.port') ?? 3000;
  const prefix = configService.get<string>('app.apiPrefix') ?? 'api';
  const uploadDir = resolve(process.cwd(), configService.get<string>('storage.uploadDir') ?? 'uploads');
  // 静态目录不能是进程工作目录本身或其上级目录，否则 /uploads/ 会把源码与 .env 一起对外暴露
  const cwdFromUploadDir = relative(uploadDir, process.cwd());
  if (cwdFromUploadDir === '' || !cwdFromUploadDir.startsWith('..')) {
    throw new Error(`UPLOAD_DIR 不能指向项目根目录或其上级目录：${uploadDir}`);
  }
  mkdirSync(uploadDir, { recursive: true });

  app.setGlobalPrefix(prefix);
  // 按配置的跳数信任反向代理，req.ip 才能拿到真实客户端 IP（限流与审计日志依赖它）
  app.set('trust proxy', configService.get<number>('app.trustProxyHops') ?? 1);
  const corsOrigin = configService.get<string>('app.corsOrigin') ?? '*';
  app.enableCors({
    // 支持单个域名或逗号分隔的多个域名；'*' 时回显请求 Origin，便于配合 credentials 使用
    origin:
      corsOrigin === '*'
        ? true
        : corsOrigin
            .split(',')
            .map((item) => item.trim())
            .filter(Boolean),
    credentials: true,
    // 导出接口通过 Content-Disposition 下发文件名，跨域场景下需显式暴露该响应头
    exposedHeaders: ['Content-Disposition']
  });
  // 本地上传文件的静态访问：/uploads/2026/01/xxx.png
  // 禁止目录索引与点文件，并附加 nosniff + CSP 沙箱，避免上传文件被当作脚本执行
  app.useStaticAssets(uploadDir, {
    prefix: '/uploads/',
    index: false,
    dotfiles: 'deny',
    setHeaders: (res) => {
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
    }
  });
  app.enableShutdownHooks();

  app.useGlobalPipes(
    new ValidationPipe({
      // whitelist 剔除 DTO 未声明字段；校验失败统一转成业务异常，走 BusinessCode.VALIDATION_FAILED
      whitelist: true,
      transform: true,
      // 关闭隐式类型转换：它会把 "false"/"0" 之类字符串按 Boolean(value) 转成 true，导致开关类字段语义反转；
      // 需要转换的字段一律在 DTO 上用 @Type / @Transform 显式声明
      transformOptions: { enableImplicitConversion: false },
      exceptionFactory: (errors: ValidationError[]) => {
        const messages = flattenValidationErrors(errors);
        return new BusinessException(
          BusinessCode.VALIDATION_FAILED,
          messages.length > 0 ? messages.join('；') : '请求参数校验失败'
        );
      }
    })
  );

  if (configService.get<boolean>('app.swaggerEnabled')) {
    const swaggerConfig = new DocumentBuilder()
      .setTitle('通用中后台脚手架 API')
      .setDescription('认证、RBAC、字典、参数、日志、文件、定时任务等通用能力')
      .setVersion('0.1.0')
      .addBearerAuth({ type: 'http', scheme: 'bearer', bearerFormat: 'JWT' }, 'bearer')
      .build();
    const document = SwaggerModule.createDocument(app, swaggerConfig);
    SwaggerModule.setup(`${prefix}/docs`, app, document, {
      swaggerOptions: { persistAuthorization: true }
    });
  }

  await app.listen(port);

  const logger = new Logger('Bootstrap');
  logger.log(`服务已启动：http://127.0.0.1:${port}/${prefix}`);
  if (configService.get<boolean>('app.swaggerEnabled')) {
    logger.log(`接口文档：http://127.0.0.1:${port}/${prefix}/docs`);
  }
}

bootstrap().catch((error: unknown) => {
  new Logger('Bootstrap').error(`服务启动失败：${(error as Error).message}`);
  process.exit(1);
});
