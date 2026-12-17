/** 数据大屏模块：注册 SysScreen 仓储，提供管理端与大屏公开分享接口。 */
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SysScreen } from './entities/screen.entity';
import { PublicScreenController } from './public-screen.controller';
import { ScreenController } from './screen.controller';
import { ScreenService } from './screen.service';

@Module({
  imports: [TypeOrmModule.forFeature([SysScreen])],
  controllers: [ScreenController, PublicScreenController],
  providers: [ScreenService]
})
export class ScreenModule {}
