# 后端模块开发

本篇面向新同学：先告诉你**代码写在哪、怎么复制模板跑起来**，再看各模块的实现细节。整体分层与请求链路见 [架构设计](../architecture.md)，前端页面写法见 [前端组件](../components/index.md)。

## 三个默认约定

- Controller 只返回业务数据，不要手写 `{ code, message, data }`，统一响应由 `TransformInterceptor` 包装。
- 需要登录的接口默认走全局 `JwtAuthGuard`；公开接口标注 `@Public()`；权限用 `@Perms('模块:资源:动作')` 声明，超管直通。
- 写操作加 `@Log('中文模块名', '动作')` 自动记录操作日志；参数校验用 DTO + `class-validator`，业务错误抛 `BusinessException`。

## 新增一个业务模块

以「公告管理」为例，后端 5 个文件 + 2 处注册即可跑通接口，再补菜单权限和前端页面。

### 文件放哪里

```
apps/server/src/modules/notice/
├── entities/notice.entity.ts   # 数据表实体（继承 BaseEntity）
├── dto/notice.dto.ts           # 查询 / 新增 / 修改 DTO
├── notice.service.ts           # 业务逻辑与数据库访问
├── notice.controller.ts        # 路由、权限码、操作日志
└── notice.module.ts            # Nest 模块装配
```

| 要改的东西          | 位置                                                                                      |
| ------------------- | ----------------------------------------------------------------------------------------- |
| 新模块              | `apps/server/src/modules/<name>/` + 加入 `apps/server/src/app.module.ts` 的 `imports`     |
| 新接口              | `<name>.controller.ts` + DTO + Service 方法                                               |
| 新权限码            | Controller 的 `@Perms()` + `apps/server/src/database/seed.ts` 与 `sys_menu` 表            |
| 字段/新表           | `entities/*.entity.ts`；结构变更走迁移，见 [数据库与迁移](../development.md#数据库与迁移) |
| 跨端类型与业务码    | `packages/shared/src/index.ts`（改完后端执行 `pnpm shared:build`）                        |
| 新环境变量          | `apps/server/.env.example` + `apps/server/src/config/configuration.ts`                    |
| 前端页面 / 接口封装 | `apps/web/src/views/<name>/index.vue`、`apps/web/src/api/<name>.ts`                       |
| 前端文案            | `apps/web/src/locales/zh-CN.ts` 与 `en-US.ts` 同时补充                                    |

### 实体：`entities/notice.entity.ts`

```ts
import { BaseEntity } from '@/common/entities/base.entity';
import { Column, Entity } from 'typeorm';

/** 公告 */
@Entity('biz_notice')
export class BizNotice extends BaseEntity {
  @Column({ length: 120, comment: '标题' })
  title: string;

  @Column({ type: 'text', nullable: true, comment: '内容' })
  content: string | null;

  @Column({ type: 'tinyint', default: 1, comment: '状态：1 启用 0 停用' })
  status: number;
}
```

`BaseEntity` 已包含自增主键 `id` 与 `createdAt` / `updatedAt`，时间列由数据库维护。

### DTO：`dto/notice.dto.ts`

```ts
import { PageQueryDto } from '@/common/dto/page.dto';
import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export class QueryNoticeDto extends PageQueryDto {
  @ApiPropertyOptional({ description: '标题关键字' })
  @IsOptional()
  @IsString()
  keyword?: string;

  @ApiPropertyOptional({ description: '状态：1 启用 0 停用' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @IsIn([0, 1])
  status?: number;
}

export class CreateNoticeDto {
  @ApiProperty({ description: '标题' })
  @IsString()
  @IsNotEmpty({ message: '请输入标题' })
  @MaxLength(120)
  title: string;

  @ApiPropertyOptional({ description: '内容' })
  @IsOptional()
  @IsString()
  content?: string;

  @ApiPropertyOptional({ description: '状态：1 启用 0 停用', default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @IsIn([0, 1])
  status?: number;
}

export class UpdateNoticeDto extends PartialType(CreateNoticeDto) {}
```

- 列表查询继承 `PageQueryDto`，自带 `page` / `pageSize` 校验与 `skip` / `take` getter。
- 可选字段加 `@IsOptional()`；需要类型转换时用 `@Type(() => Number)` 等。
- 每个字段补 `@ApiProperty` / `@ApiPropertyOptional`，Swagger 与 `docs/openapi.json` 才能导出完整模型。

### Service：`notice.service.ts`

```ts
import { toPageResult } from '@/common/dto/page.dto';
import { BusinessException } from '@/common/exceptions/business.exception';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CreateNoticeDto, QueryNoticeDto, UpdateNoticeDto } from './dto/notice.dto';
import { BizNotice } from './entities/notice.entity';

@Injectable()
export class NoticeService {
  constructor(@InjectRepository(BizNotice) private readonly noticeRepository: Repository<BizNotice>) {}

  async list(query: QueryNoticeDto) {
    const builder = this.noticeRepository
      .createQueryBuilder('notice')
      .orderBy('notice.id', 'DESC')
      .skip(query.skip)
      .take(query.take);

    if (query.keyword) {
      builder.andWhere('notice.title LIKE :keyword', { keyword: `%${query.keyword}%` });
    }
    if (query.status !== undefined) {
      builder.andWhere('notice.status = :status', { status: query.status });
    }

    const [list, total] = await builder.getManyAndCount();
    return toPageResult(list, total, query);
  }

  async detail(id: number) {
    const notice = await this.noticeRepository.findOne({ where: { id } });
    if (!notice) throw BusinessException.notFound('公告不存在');
    return notice;
  }

  async create(dto: CreateNoticeDto) {
    return this.noticeRepository.save(this.noticeRepository.create(dto));
  }

  async update(id: number, dto: UpdateNoticeDto) {
    const notice = await this.detail(id);
    Object.assign(notice, dto);
    return this.noticeRepository.save(notice);
  }

  async remove(id: number) {
    const notice = await this.detail(id);
    await this.noticeRepository.remove(notice);
    return { success: true };
  }
}
```

- 列表统一用 `toPageResult(list, total, query)` 返回 `{ list, total, page, pageSize }`。
- 查不到数据抛 `BusinessException.notFound()`，唯一键冲突抛 `conflict()`，其余可用 `badRequest` / `forbidden` / `business`。
- Service 不依赖请求上下文；需要当前用户等信息由 Controller 通过参数传入。

### Controller：`notice.controller.ts`

```ts
import { Log, Perms } from '@/common/decorators/auth.decorators';
import { Body, Controller, Delete, Get, Param, ParseIntPipe, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CreateNoticeDto, QueryNoticeDto, UpdateNoticeDto } from './dto/notice.dto';
import { NoticeService } from './notice.service';

@ApiTags('业务-公告管理')
@ApiBearerAuth()
@Controller('business/notices')
export class NoticeController {
  constructor(private readonly noticeService: NoticeService) {}

  @Get()
  @Perms('business:notice:list')
  @ApiOperation({ summary: '分页查询公告' })
  list(@Query() query: QueryNoticeDto) {
    return this.noticeService.list(query);
  }

  @Get(':id')
  @Perms('business:notice:list')
  @ApiOperation({ summary: '查询公告详情' })
  detail(@Param('id', ParseIntPipe) id: number) {
    return this.noticeService.detail(id);
  }

  @Post()
  @Perms('business:notice:create')
  @Log('公告管理', '新增公告')
  @ApiOperation({ summary: '新增公告' })
  create(@Body() dto: CreateNoticeDto) {
    return this.noticeService.create(dto);
  }

  @Put(':id')
  @Perms('business:notice:update')
  @Log('公告管理', '修改公告')
  @ApiOperation({ summary: '修改公告' })
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateNoticeDto) {
    return this.noticeService.update(id, dto);
  }

  @Delete(':id')
  @Perms('business:notice:delete')
  @Log('公告管理', '删除公告')
  @ApiOperation({ summary: '删除公告' })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.noticeService.remove(id);
  }
}
```

### Module 与注册：`notice.module.ts`

```ts
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BizNotice } from './entities/notice.entity';
import { NoticeController } from './notice.controller';
import { NoticeService } from './notice.service';

@Module({
  imports: [TypeOrmModule.forFeature([BizNotice])],
  controllers: [NoticeController],
  providers: [NoticeService],
  exports: [NoticeService]
})
export class NoticeModule {}
```

然后把 `NoticeModule` 加进 `apps/server/src/app.module.ts` 的 `imports`。开发期保持 `DB_SYNCHRONIZE=true` 会自动建表；生产或已上线环境按 [数据库与迁移](../development.md#数据库与迁移) 生成并执行迁移。

### 配置菜单与权限

在 `apps/server/src/database/seed.ts` 的 `MENU_SEEDS` 中补充目录、页面与按钮（`key` 仅用于 seed 内部关联，`parentKey` 指向父级 `key`）：

```ts
// 目录
{ key: 'business', name: '业务管理', type: 'dir', path: '/business', icon: 'Document', sort: 3, redirect: '/business/notice' },
// 页面：component 对应 apps/web/src/views 下的相对路径
{
  key: 'business-notice',
  parentKey: 'business',
  name: '公告管理',
  type: 'menu',
  path: '/business/notice',
  component: 'business/notice/index',
  icon: 'Bell',
  permission: 'business:notice:list',
  sort: 1
},
// 按钮：type=button 不渲染路由，只提供权限码
{ key: 'business-notice-create', parentKey: 'business-notice', name: '新增公告', type: 'button', permission: 'business:notice:create', sort: 1 },
{ key: 'business-notice-update', parentKey: 'business-notice', name: '编辑公告', type: 'button', permission: 'business:notice:update', sort: 2 },
{ key: 'business-notice-delete', parentKey: 'business-notice', name: '删除公告', type: 'button', permission: 'business:notice:delete', sort: 3 }
```

修改后执行 `pnpm seed`：脚本会按 `path`（目录 / 页面）或权限码（按钮）**增量补充缺失菜单**，不会覆盖已有配置，并自动刷新权限缓存版本；也可以直接在「系统管理 → 菜单管理」中手动新增，再到「角色管理 → 分配权限」勾选并重新登录。页面 `path`、`component` 与权限码必须与前端、Controller 保持一致。

### 前端页面与接口

- 按 [前端页面开发](./frontend-dev.md) 复制页面模板：接口写到 `apps/web/src/api/notice.ts`，页面建在 `apps/web/src/views/business/notice/index.vue`。
- 按钮用 `v-perms="'business:notice:create'"`，新增文案同时补充 `apps/web/src/locales/zh-CN.ts` 与 `en-US.ts`。
- 前端不维护路由表，菜单配置正确即自动挂载路由，详见 [架构设计 · 前端](../architecture.md#前端)。

### 自测

```bash
pnpm check && pnpm build && pnpm format:check
```

接口或权限变更时按 [开发指南 · 接口冒烟测试](../development.md#接口冒烟测试) 追加本地冒烟；接口定义变化后执行 `pnpm openapi:export` 更新快照。

## 常用开发片段

| 场景                 | 写法                                                                                                     |
| -------------------- | -------------------------------------------------------------------------------------------------------- |
| 公开接口（无需登录） | Controller 或方法加 `@Public()`                                                                          |
| 获取当前登录用户 ID  | `remove(@Param('id', ParseIntPipe) id: number, @CurrentUser('userId') userId: number)`                   |
| 声明权限             | `@Perms('模块:资源:动作')`，可传多个权限码，满足任意一个即可                                             |
| 记录操作日志         | 写操作加 `@Log('模块中文名', '动作')`，参数自动脱敏                                                      |
| 抛出业务异常         | `BusinessException.notFound('...')` / `conflict` / `badRequest` / `forbidden` / `business`               |
| 读取系统参数         | 注入 `ConfigService`，调用 `await configService.getValue('参数键')`（自带缓存）                          |
| 权限缓存失效         | 权限数据变更后调用 `await permissionService.bumpVersion()`                                               |
| 新增 Redis Key       | 在 `apps/server/src/common/utils/cache-key.ts` 的 `CacheKey` 中统一命名                                  |
| 新增定时任务处理器   | 在 `JobHandlerRegistry.onModuleInit()` 中 `this.register('name', handler)`，见 [定时任务](./job.md)      |
| 复用文件上传         | 前端调 `POST /system/files/upload`，后端返回 `{ url, path, name, size, mimeType }`，见 [文件](./file.md) |

## 模块文档导航

各模块文档均先给出**使用与扩展方式**，再展开实现流程与关键设计：

| 模块                | 文档                                   | 核心职责                                                                 | 关键文件                                                            |
| ------------------- | -------------------------------------- | ------------------------------------------------------------------------ | ------------------------------------------------------------------- |
| 认证 `auth`         | [auth.md](./auth.md)                   | 登录、图形验证码、双 Token 签发与刷新、会话与退出、个人资料              | `apps/server/src/modules/auth/`、`apps/web/src/api/auth.ts`         |
| 权限与用户 `rbac`   | [rbac.md](./rbac.md)                   | 用户 / 角色 / 菜单管理，权限聚合与版本缓存，全局守卫                     | `modules/{user,role,menu,permission}/`、`common/guards/`            |
| 字典与参数 `system` | [dict-config.md](./dict-config.md)     | 数据字典与系统参数的管理、读取缓存与版本失效                             | `modules/{dict,config}/`、`apps/web/src/store/dict.ts`              |
| 文件 `file`         | [file.md](./file.md)                   | 上传校验、本地磁盘与 S3 对象存储适配、静态访问                           | `modules/file/`、`deploy/nginx.conf`                                |
| 定时任务 `job`      | [job.md](./job.md)                     | Cron 注册、BullMQ 入队、Worker 执行与处理器注册                          | `modules/job/`                                                      |
| 日志 `log`          | [log.md](./log.md)                     | `@Log` 操作日志拦截、登录日志、查询与清理                                | `modules/log/`                                                      |
| 仪表盘 `dashboard`  | [dashboard.md](./dashboard.md)         | 概览统计、在线人数、登录趋势与最近动态                                   | `modules/dashboard/`                                                |
| 前端页面开发        | [frontend-dev.md](./frontend-dev.md)   | 新增页面步骤、接口封装、列表页模板、文案与样式约定                       | `apps/web/src/views/`、`src/api/`、`src/locales/`                   |
| 前端公共机制        | [frontend-core.md](./frontend-core.md) | 请求封装与 401 静默刷新、动态路由、权限指令、表格列偏好、i18n            | `apps/web/src/api/request.ts`、`permission.ts`、`router/dynamic.ts` |
| 前端组件            | [components/](../components/index.md)  | DataTable / TableColumnSetting / Pagination / DictTag 与 useTableColumns | `apps/web/src/components/`、`src/composables/useTableColumns.ts`    |

## 模块依赖关系

```mermaid
flowchart LR
    Auth["auth 认证"] --> Permission["permission 权限聚合"]
    User["user 用户 / role 角色 / menu 菜单"] --> Permission
    Permission --> Redis[("Redis")]
    Permission --> MySQL[("MySQL")]
    Auth --> Session[("Redis 会话 / 验证码")]
    Dict["dict 字典"] --> Redis
    Config["config 参数"] --> Redis
    Log["log 日志"] --> MySQL
    Auth -.->|"登录日志"| Log
    Job["job 定时任务"] -.->|"清理日志 / 刷新权限缓存"| Log
    Job -.-> Permission
    Job --> Bus[["BullMQ 队列"]]
    File["file 文件"] --> Storage["StorageAdapter<br/>local / oss"]
    Dashboard["dashboard 统计"] --> MySQL
    Dashboard --> Redis
```

> 模块文档中的流程图使用 [Mermaid](https://mermaid.js.org/) 编写，GitHub、GitLab 与主流 Markdown 预览器可直接渲染，修改时保持纯文本即可随代码一起评审。
