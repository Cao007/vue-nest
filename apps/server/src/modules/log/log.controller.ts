/** 系统日志接口层：操作日志/登录日志的分页查询与清空（清空操作同样会被 @Log 记录）。 */
import { Log, Perms } from '@/common/decorators/auth.decorators';
import { Controller, Delete, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { LoginLogQueryDto, OperationLogQueryDto } from './dto/log-query.dto';
import { LogService } from './log.service';

@ApiTags('系统日志')
@ApiBearerAuth()
@Controller('system/logs')
export class LogController {
  constructor(private readonly logService: LogService) {}

  @Get('operations')
  @Perms('system:log:list')
  @ApiOperation({ summary: '分页查询操作日志' })
  listOperations(@Query() query: OperationLogQueryDto) {
    return this.logService.listOperations(query);
  }

  @Delete('operations')
  @Perms('system:log:delete')
  @Log('日志管理', '清空操作日志')
  @ApiOperation({ summary: '清空操作日志' })
  clearOperations() {
    return this.logService.clearOperations();
  }

  @Get('logins')
  @Perms('system:log:list')
  @ApiOperation({ summary: '分页查询登录日志' })
  listLogins(@Query() query: LoginLogQueryDto) {
    return this.logService.listLogins(query);
  }

  @Delete('logins')
  @Perms('system:log:delete')
  @Log('日志管理', '清空登录日志')
  @ApiOperation({ summary: '清空登录日志' })
  clearLogins() {
    return this.logService.clearLogins();
  }
}
