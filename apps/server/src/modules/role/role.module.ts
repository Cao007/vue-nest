import { SysMenu } from '@/modules/menu/entities/menu.entity';
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SysRole } from './entities/role.entity';
import { RoleController } from './role.controller';
import { RoleService } from './role.service';

/** 角色模块：角色 CRUD 与角色-菜单授权 */
@Module({
  imports: [TypeOrmModule.forFeature([SysRole, SysMenu])],
  controllers: [RoleController],
  providers: [RoleService],
  exports: [RoleService]
})
export class RoleModule {}
