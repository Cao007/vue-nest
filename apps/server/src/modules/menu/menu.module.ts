import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SysMenu } from './entities/menu.entity';
import { MenuController } from './menu.controller';
import { MenuService } from './menu.service';

/** 菜单模块：菜单/权限资源 CRUD 与菜单树构建 */
@Module({
  imports: [TypeOrmModule.forFeature([SysMenu])],
  controllers: [MenuController],
  providers: [MenuService],
  exports: [MenuService]
})
export class MenuModule {}
