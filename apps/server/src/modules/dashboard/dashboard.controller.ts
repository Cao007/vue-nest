/** 仪表盘接口层：概览、登录趋势仅需登录；最近登录/操作记录需日志查看权限。 */
import { Perms } from '@/common/decorators/auth.decorators';
import { Controller, DefaultValuePipe, Get, ParseIntPipe, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { DashboardService } from './dashboard.service';

@ApiTags('仪表盘')
@ApiBearerAuth()
@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get('overview')
  @ApiOperation({ summary: '概览统计' })
  overview() {
    return this.dashboardService.overview();
  }

  @Get('login-trend')
  @ApiOperation({ summary: '登录趋势（默认最近 7 天）' })
  loginTrend(@Query('days', new DefaultValuePipe(7), ParseIntPipe) days: number) {
    return this.dashboardService.loginTrend(days);
  }

  @Get('recent-logins')
  @Perms('system:log:list')
  @ApiOperation({ summary: '最近登录记录' })
  recentLogins() {
    return this.dashboardService.recentLogins();
  }

  @Get('recent-operations')
  @Perms('system:log:list')
  @ApiOperation({ summary: '最近操作记录' })
  recentOperations() {
    return this.dashboardService.recentOperations();
  }
}
