import { SysRole } from '@/modules/role/entities/role.entity';
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SysUser } from './entities/user.entity';
import { UserController } from './user.controller';
import { UserService } from './user.service';

/** 用户模块：用户 CRUD、重置密码、分配角色 */
@Module({
  imports: [TypeOrmModule.forFeature([SysUser, SysRole])],
  controllers: [UserController],
  providers: [UserService],
  exports: [UserService]
})
export class UserModule {}
