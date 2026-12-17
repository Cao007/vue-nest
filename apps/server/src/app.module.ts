import configuration from '@/config/configuration';
import { AllExceptionsFilter } from '@/common/filters/all-exceptions.filter';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { PermissionGuard } from '@/common/guards/permission.guard';
import { TransformInterceptor } from '@/common/interceptors/transform.interceptor';
import { AuthModule } from '@/modules/auth/auth.module';
import { SystemConfigModule } from '@/modules/config/config.module';
import { DashboardModule } from '@/modules/dashboard/dashboard.module';
import { DictModule } from '@/modules/dict/dict.module';
import { FileModule } from '@/modules/file/file.module';
import { GeneratorModule } from '@/modules/generator/generator.module';
import { HealthModule } from '@/modules/health/health.module';
import { JobModule } from '@/modules/job/job.module';
import { LogModule } from '@/modules/log/log.module';
import { OperationLogInterceptor } from '@/modules/log/interceptors/operation-log.interceptor';
import { MenuModule } from '@/modules/menu/menu.module';
import { PermissionModule } from '@/modules/permission/permission.module';
import { RoleModule } from '@/modules/role/role.module';
import { ScreenModule } from '@/modules/screen/screen.module';
import { UserModule } from '@/modules/user/user.module';
import { RedisModule } from '@/redis/redis.module';
import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { ScheduleModule } from '@nestjs/schedule';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AdvancedConsoleLogger, type LoggerOptions, type QueryRunner } from 'typeorm';

/**
 * 关闭 SQL 参数输出的日志器：默认日志会把绑定参数以注释形式拼到 SQL 后面，
 * 失败语句的密码散列、令牌等敏感值会随之落盘。
 */
class NoParamsLogger extends AdvancedConsoleLogger {
  logQuery(query: string, parameters?: unknown[], queryRunner?: QueryRunner): void {
    super.logQuery(query, undefined, queryRunner);
  }

  // 基类签名把 error 声明为 string，运行时 TypeORM 可能传入 Error 对象，这里按基类签名声明即可
  logQueryError(error: string, query: string, parameters?: unknown[], queryRunner?: QueryRunner): void {
    super.logQueryError(error, query, undefined, queryRunner);
  }

  logQuerySlow(time: number, query: string, parameters?: unknown[], queryRunner?: QueryRunner): void {
    super.logQuerySlow(time, query, undefined, queryRunner);
  }
}

/** 应用根模块：基础设施 + 业务模块装配 */
@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, cache: true, load: [configuration] }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        const logging: LoggerOptions = configService.get<boolean>('database.logging') ? 'all' : ['error'];
        return {
          type: 'mysql' as const,
          host: configService.get<string>('database.host'),
          port: configService.get<number>('database.port'),
          username: configService.get<string>('database.username'),
          password: configService.get<string>('database.password'),
          database: configService.get<string>('database.database'),
          charset: 'utf8mb4',
          timezone: '+08:00',
          autoLoadEntities: true,
          // 开发环境自动同步表结构；生产请关闭并使用迁移
          synchronize: configService.get<boolean>('database.synchronize') ?? false,
          logging,
          // 自定义日志器实例必须自行携带 logging 选项（LoggerFactory 不会再注入）
          logger: new NoParamsLogger(logging),
          extra: { connectionLimit: 10 }
        };
      }
    }),
    // 秘钥在签发/校验时按 token 类型分别传入，这里只做全局注册
    JwtModule.registerAsync({
      global: true,
      inject: [ConfigService],
      useFactory: () => ({})
    }),
    BullModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        connection: {
          host: configService.get<string>('redis.host'),
          port: configService.get<number>('redis.port'),
          password: configService.get<string>('redis.password'),
          db: configService.get<number>('redis.db')
        }
      })
    }),
    ScheduleModule.forRoot(),
    RedisModule,
    PermissionModule,
    AuthModule,
    UserModule,
    RoleModule,
    MenuModule,
    DictModule,
    SystemConfigModule,
    LogModule,
    FileModule,
    GeneratorModule,
    JobModule,
    ScreenModule,
    DashboardModule,
    HealthModule
  ],
  providers: [
    // 全局守卫：先认证，再鉴权
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: PermissionGuard },
    // 全局拦截器：统一响应结构 + 操作日志
    { provide: APP_INTERCEPTOR, useClass: TransformInterceptor },
    { provide: APP_INTERCEPTOR, useClass: OperationLogInterceptor },
    // 全局异常处理
    { provide: APP_FILTER, useClass: AllExceptionsFilter }
  ]
})
export class AppModule {}
