/** 定时任务接口层：任务 CRUD、启停与手动执行，写操作通过 @Log 记录审计日志。 */
import { Log, Perms } from '@/common/decorators/auth.decorators';
import { Body, Controller, Delete, Get, Param, ParseIntPipe, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CreateJobDto, QueryJobDto, UpdateJobDto, UpdateJobStatusDto } from './dto/job.dto';
import { JobService } from './job.service';

@ApiTags('系统-定时任务')
@ApiBearerAuth()
@Controller('system/jobs')
export class JobController {
  constructor(private readonly jobService: JobService) {}

  @Get()
  @Perms('system:job:list')
  @ApiOperation({ summary: '分页查询定时任务' })
  list(@Query() query: QueryJobDto) {
    return this.jobService.list(query);
  }

  @Get('handlers')
  @Perms('system:job:list')
  @ApiOperation({ summary: '获取可用的任务处理器列表' })
  handlers() {
    return this.jobService.handlers();
  }

  @Post()
  @Perms('system:job:create')
  @Log('定时任务', '新增任务')
  @ApiOperation({ summary: '新增定时任务' })
  create(@Body() dto: CreateJobDto) {
    return this.jobService.create(dto);
  }

  @Put(':id')
  @Perms('system:job:update')
  @Log('定时任务', '修改任务')
  @ApiOperation({ summary: '修改定时任务' })
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateJobDto) {
    return this.jobService.update(id, dto);
  }

  @Delete(':id')
  @Perms('system:job:delete')
  @Log('定时任务', '删除任务')
  @ApiOperation({ summary: '删除定时任务' })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.jobService.remove(id);
  }

  @Put(':id/status')
  @Perms('system:job:update')
  @Log('定时任务', '启停任务')
  @ApiOperation({ summary: '启用/停用任务' })
  changeStatus(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateJobStatusDto) {
    return this.jobService.changeStatus(id, dto.status);
  }

  /** 手动触发只负责入队并立即返回，实际执行由队列消费者异步完成 */
  @Post(':id/run')
  @Perms('system:job:run')
  @Log('定时任务', '手动执行任务')
  @ApiOperation({ summary: '手动执行一次任务' })
  run(@Param('id', ParseIntPipe) id: number) {
    return this.jobService.run(id);
  }
}
