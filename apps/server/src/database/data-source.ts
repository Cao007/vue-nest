import 'reflect-metadata';
import { SysConfig } from '@/modules/config/entities/config.entity';
import { SysDictItem } from '@/modules/dict/entities/dict-item.entity';
import { SysDictType } from '@/modules/dict/entities/dict-type.entity';
import { SysJob } from '@/modules/job/entities/job.entity';
import { SysLoginLog } from '@/modules/log/entities/login-log.entity';
import { SysOperationLog } from '@/modules/log/entities/operation-log.entity';
import { SysMenu } from '@/modules/menu/entities/menu.entity';
import { SysRole } from '@/modules/role/entities/role.entity';
import { SysUser } from '@/modules/user/entities/user.entity';
import { DataSource } from 'typeorm';

/**
 * 独立数据源：供 `pnpm seed` 与后续 TypeORM 迁移脚本使用，
 * 与 Nest 运行时的连接配置保持一致的读取方式。
 */
export const AppDataSource = new DataSource({
  type: 'mysql',
  host: process.env.DB_HOST ?? '127.0.0.1',
  port: Number(process.env.DB_PORT ?? 3306),
  username: process.env.DB_USERNAME ?? 'root',
  password: process.env.DB_PASSWORD ?? '',
  database: process.env.DB_DATABASE ?? 'admin_scaffold',
  charset: 'utf8mb4',
  timezone: '+08:00',
  synchronize: false,
  logging: false,
  entities: [
    SysUser,
    SysRole,
    SysMenu,
    SysDictType,
    SysDictItem,
    SysConfig,
    SysOperationLog,
    SysLoginLog,
    SysJob
  ]
});
