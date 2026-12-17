import 'reflect-metadata';
import 'dotenv/config';
import { join } from 'node:path';
import { SysConfig } from '@/modules/config/entities/config.entity';
import { SysDictItem } from '@/modules/dict/entities/dict-item.entity';
import { SysDictType } from '@/modules/dict/entities/dict-type.entity';
import { SysJob } from '@/modules/job/entities/job.entity';
import { SysLoginLog } from '@/modules/log/entities/login-log.entity';
import { SysOperationLog } from '@/modules/log/entities/operation-log.entity';
import { SysMenu } from '@/modules/menu/entities/menu.entity';
import { SysRole } from '@/modules/role/entities/role.entity';
import { SysScreen } from '@/modules/screen/entities/screen.entity';
import { SysUser } from '@/modules/user/entities/user.entity';
import { DataSource } from 'typeorm';

/**
 * 独立数据源：供 `pnpm seed` 与 TypeORM 迁移 CLI（migration:generate/run/revert/show）使用，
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
  // 表结构同步仍由 DB_SYNCHRONIZE 决定（仅开发期开启），生产走迁移
  synchronize: false,
  // 不要开启：迁移统一由迁移 CLI 执行，避免多实例启动时并发跑迁移
  migrationsRun: false,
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
    SysJob,
    SysScreen
  ],
  // __dirname 在源码下是 src/database、在编译产物下是 dist/database，
  // 同时匹配 .ts 与 .js，保证 ts-node 与 dist 两种运行方式都能找到迁移文件
  migrations: [join(__dirname, 'migrations', '*.{ts,js}')]
});
