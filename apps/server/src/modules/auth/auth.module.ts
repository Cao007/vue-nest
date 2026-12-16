import { LogModule } from '@/modules/log/log.module';
import { SysLoginLog } from '@/modules/log/entities/login-log.entity';
import { SysUser } from '@/modules/user/entities/user.entity';
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { CaptchaService } from './captcha.service';

/** 认证模块：注册认证与验证码服务，依赖用户、登录日志实体及日志模块 */
@Module({
  imports: [TypeOrmModule.forFeature([SysUser, SysLoginLog]), LogModule],
  controllers: [AuthController],
  providers: [AuthService, CaptchaService],
  exports: [AuthService]
})
export class AuthModule {}
