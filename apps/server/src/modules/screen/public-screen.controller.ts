/** 数据大屏公开接口：通过分享令牌免登录读取只读配置，供分享页外部访客访问。 */
import { Public } from '@/common/decorators/auth.decorators';
import { Controller, Get, Param } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { ScreenService } from './screen.service';

@ApiTags('公开-数据大屏')
@Controller('public/screens')
export class PublicScreenController {
  constructor(private readonly screenService: ScreenService) {}

  @Public()
  @Get(':token')
  @ApiOperation({ summary: '按分享令牌获取大屏配置（免登录）' })
  detail(@Param('token') token: string) {
    return this.screenService.findPublic(token);
  }
}
