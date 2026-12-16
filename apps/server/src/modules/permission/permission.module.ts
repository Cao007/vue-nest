import { Global, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SysMenu } from '@/modules/menu/entities/menu.entity';
import { SysUser } from '@/modules/user/entities/user.entity';
import { PermissionService } from './permission.service';

/** 权限聚合模块，全局可用（守卫、认证、用户模块都会依赖） */
@Global()
@Module({
  imports: [TypeOrmModule.forFeature([SysUser, SysMenu])],
  providers: [PermissionService],
  exports: [PermissionService]
})
export class PermissionModule {}
