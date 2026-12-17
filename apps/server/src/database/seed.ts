/**
 * 数据库种子脚本（pnpm seed）：初始化菜单/权限资源、内置角色、内置账号、字典、系统参数与示例任务。
 * 幂等设计：按编码/账号/configKey 存在性判断，重复执行不会覆盖已有数据；
 * 菜单按路径/权限码增量补插缺失项且不覆盖已有配置，定时任务仅在表为空时整体初始化。
 * 新增菜单/权限点需同步维护 MENU_SEEDS。
 */
import 'dotenv/config';
import Redis from 'ioredis';
import { hashPassword } from '@/common/utils/password.util';
import { SysConfig } from '@/modules/config/entities/config.entity';
import { SysDictItem } from '@/modules/dict/entities/dict-item.entity';
import { SysDictType } from '@/modules/dict/entities/dict-type.entity';
import { SysJob } from '@/modules/job/entities/job.entity';
import { SysMenu, MenuType } from '@/modules/menu/entities/menu.entity';
import { SysRole } from '@/modules/role/entities/role.entity';
import { SysUser } from '@/modules/user/entities/user.entity';
import { AppDataSource } from './data-source';

interface MenuSeed {
  key: string;
  parentKey?: string;
  name: string;
  type: MenuType;
  path?: string;
  component?: string;
  icon?: string;
  permission?: string;
  sort?: number;
  visible?: number;
  redirect?: string;
  remark?: string;
}

/**
 * 初始化菜单：修改前端页面后同步调整这里即可。
 * 权限码约定：模块:资源:动作，与后端 @Perms() 和前端 v-perms 保持一致。
 */
const MENU_SEEDS: MenuSeed[] = [
  {
    key: 'dashboard',
    name: '首页',
    type: 'menu',
    path: '/dashboard',
    component: 'dashboard/index',
    icon: 'Odometer',
    sort: 1
  },

  {
    key: 'screen',
    name: '数据大屏',
    type: 'menu',
    path: '/screen',
    component: 'screen/index',
    icon: 'Monitor',
    permission: 'system:screen:list',
    sort: 4
  },
  {
    key: 'screen-create',
    parentKey: 'screen',
    name: '新增数据大屏',
    type: 'button',
    permission: 'system:screen:create',
    sort: 1
  },
  {
    key: 'screen-update',
    parentKey: 'screen',
    name: '编辑数据大屏',
    type: 'button',
    permission: 'system:screen:update',
    sort: 2
  },
  {
    key: 'screen-delete',
    parentKey: 'screen',
    name: '删除数据大屏',
    type: 'button',
    permission: 'system:screen:delete',
    sort: 3
  },
  {
    key: 'screen-share',
    parentKey: 'screen',
    name: '分享数据大屏',
    type: 'button',
    permission: 'system:screen:share',
    sort: 4
  },

  {
    key: 'system',
    name: '系统管理',
    type: 'dir',
    path: '/system',
    icon: 'Setting',
    sort: 2,
    redirect: '/system/user'
  },
  {
    key: 'system-user',
    parentKey: 'system',
    name: '用户管理',
    type: 'menu',
    path: '/system/user',
    component: 'system/user/index',
    icon: 'User',
    permission: 'system:user:list',
    sort: 1
  },
  {
    key: 'system-user-create',
    parentKey: 'system-user',
    name: '新增用户',
    type: 'button',
    permission: 'system:user:create',
    sort: 1
  },
  {
    key: 'system-user-update',
    parentKey: 'system-user',
    name: '编辑用户',
    type: 'button',
    permission: 'system:user:update',
    sort: 2
  },
  {
    key: 'system-user-delete',
    parentKey: 'system-user',
    name: '删除用户',
    type: 'button',
    permission: 'system:user:delete',
    sort: 3
  },
  {
    key: 'system-user-reset',
    parentKey: 'system-user',
    name: '重置密码',
    type: 'button',
    permission: 'system:user:reset-password',
    sort: 4
  },
  {
    key: 'system-user-assign',
    parentKey: 'system-user',
    name: '分配角色',
    type: 'button',
    permission: 'system:user:assign-role',
    sort: 5
  },
  {
    key: 'system-role',
    parentKey: 'system',
    name: '角色管理',
    type: 'menu',
    path: '/system/role',
    component: 'system/role/index',
    icon: 'UserFilled',
    permission: 'system:role:list',
    sort: 2
  },
  {
    key: 'system-role-create',
    parentKey: 'system-role',
    name: '新增角色',
    type: 'button',
    permission: 'system:role:create',
    sort: 1
  },
  {
    key: 'system-role-update',
    parentKey: 'system-role',
    name: '编辑角色',
    type: 'button',
    permission: 'system:role:update',
    sort: 2
  },
  {
    key: 'system-role-delete',
    parentKey: 'system-role',
    name: '删除角色',
    type: 'button',
    permission: 'system:role:delete',
    sort: 3
  },
  {
    key: 'system-role-assign',
    parentKey: 'system-role',
    name: '分配权限',
    type: 'button',
    permission: 'system:role:assign-menu',
    sort: 4
  },
  {
    key: 'system-menu',
    parentKey: 'system',
    name: '菜单管理',
    type: 'menu',
    path: '/system/menu',
    component: 'system/menu/index',
    icon: 'Menu',
    permission: 'system:menu:list',
    sort: 3
  },
  {
    key: 'system-menu-create',
    parentKey: 'system-menu',
    name: '新增菜单',
    type: 'button',
    permission: 'system:menu:create',
    sort: 1
  },
  {
    key: 'system-menu-update',
    parentKey: 'system-menu',
    name: '编辑菜单',
    type: 'button',
    permission: 'system:menu:update',
    sort: 2
  },
  {
    key: 'system-menu-delete',
    parentKey: 'system-menu',
    name: '删除菜单',
    type: 'button',
    permission: 'system:menu:delete',
    sort: 3
  },
  {
    key: 'system-dict',
    parentKey: 'system',
    name: '数据字典',
    type: 'menu',
    path: '/system/dict',
    component: 'system/dict/index',
    icon: 'Collection',
    permission: 'system:dict:list',
    sort: 4
  },
  {
    key: 'system-dict-create',
    parentKey: 'system-dict',
    name: '新增字典',
    type: 'button',
    permission: 'system:dict:create',
    sort: 1
  },
  {
    key: 'system-dict-update',
    parentKey: 'system-dict',
    name: '编辑字典',
    type: 'button',
    permission: 'system:dict:update',
    sort: 2
  },
  {
    key: 'system-dict-delete',
    parentKey: 'system-dict',
    name: '删除字典',
    type: 'button',
    permission: 'system:dict:delete',
    sort: 3
  },
  {
    key: 'system-dict-export',
    parentKey: 'system-dict',
    name: '导出字典',
    type: 'button',
    permission: 'system:dict:export',
    sort: 4
  },
  {
    key: 'system-dict-import',
    parentKey: 'system-dict',
    name: '导入字典',
    type: 'button',
    permission: 'system:dict:import',
    sort: 5
  },
  {
    key: 'system-config',
    parentKey: 'system',
    name: '参数配置',
    type: 'menu',
    path: '/system/config',
    component: 'system/config/index',
    icon: 'Tools',
    permission: 'system:config:list',
    sort: 5
  },
  {
    key: 'system-config-create',
    parentKey: 'system-config',
    name: '新增参数',
    type: 'button',
    permission: 'system:config:create',
    sort: 1
  },
  {
    key: 'system-config-update',
    parentKey: 'system-config',
    name: '编辑参数',
    type: 'button',
    permission: 'system:config:update',
    sort: 2
  },
  {
    key: 'system-config-delete',
    parentKey: 'system-config',
    name: '删除参数',
    type: 'button',
    permission: 'system:config:delete',
    sort: 3
  },
  {
    key: 'system-job',
    parentKey: 'system',
    name: '定时任务',
    type: 'menu',
    path: '/system/job',
    component: 'system/job/index',
    icon: 'Timer',
    permission: 'system:job:list',
    sort: 6
  },
  {
    key: 'system-job-create',
    parentKey: 'system-job',
    name: '新增任务',
    type: 'button',
    permission: 'system:job:create',
    sort: 1
  },
  {
    key: 'system-job-update',
    parentKey: 'system-job',
    name: '编辑任务',
    type: 'button',
    permission: 'system:job:update',
    sort: 2
  },
  {
    key: 'system-job-delete',
    parentKey: 'system-job',
    name: '删除任务',
    type: 'button',
    permission: 'system:job:delete',
    sort: 3
  },
  {
    key: 'system-job-run',
    parentKey: 'system-job',
    name: '执行任务',
    type: 'button',
    permission: 'system:job:run',
    sort: 4
  },

  {
    key: 'system-generator',
    parentKey: 'system',
    name: '代码生成',
    type: 'menu',
    path: '/system/generator',
    component: 'system/generator/index',
    icon: 'MagicStick',
    permission: 'system:generator:list',
    sort: 7
  },
  {
    key: 'system-generator-preview',
    parentKey: 'system-generator',
    name: '预览生成',
    type: 'button',
    permission: 'system:generator:preview',
    sort: 1
  },
  {
    key: 'system-generator-apply',
    parentKey: 'system-generator',
    name: '写入项目',
    type: 'button',
    permission: 'system:generator:apply',
    sort: 2
  },
  {
    key: 'system-generator-download',
    parentKey: 'system-generator',
    name: '下载代码',
    type: 'button',
    permission: 'system:generator:download',
    sort: 3
  },
  {
    key: 'system-generator-rollback',
    parentKey: 'system-generator',
    name: '撤销生成',
    type: 'button',
    permission: 'system:generator:rollback',
    sort: 4
  },

  {
    key: 'log',
    name: '日志管理',
    type: 'dir',
    path: '/log',
    icon: 'Document',
    sort: 3,
    redirect: '/log/operation'
  },
  {
    key: 'log-operation',
    parentKey: 'log',
    name: '操作日志',
    type: 'menu',
    path: '/log/operation',
    component: 'log/operation/index',
    icon: 'Tickets',
    permission: 'system:log:list',
    sort: 1
  },
  {
    key: 'log-delete',
    parentKey: 'log-operation',
    name: '清空日志',
    type: 'button',
    permission: 'system:log:delete',
    sort: 1
  },
  {
    key: 'log-login',
    parentKey: 'log',
    name: '登录日志',
    type: 'menu',
    path: '/log/login',
    component: 'log/login/index',
    icon: 'Clock',
    permission: 'system:log:list',
    sort: 2
  },

  {
    key: 'profile',
    name: '个人中心',
    type: 'menu',
    path: '/profile',
    component: 'profile/index',
    icon: 'Avatar',
    sort: 9,
    visible: 0
  },
  {
    key: 'profile-upload',
    parentKey: 'profile',
    name: '上传头像',
    type: 'button',
    permission: 'system:file:upload',
    sort: 1
  }
];

async function seedMenus(): Promise<number> {
  const menuRepository = AppDataSource.getRepository(SysMenu);
  const existingMenus = await menuRepository.find();

  // 种子用 key 表达父子关系，落库后记录 key -> 自增 id 以解析 parentKey（父节点需排在子节点之前）
  const idMap = new Map<string, number>();
  let inserted = 0;

  for (const seed of MENU_SEEDS) {
    const parentId = seed.parentKey ? (idMap.get(seed.parentKey) ?? 0) : 0;
    // 目录/页面按 path 匹配，按钮按权限码 + 所属页面匹配；已存在的菜单保留运维配置不覆盖
    const existing =
      seed.type === 'button'
        ? existingMenus.find(
            (menu) =>
              menu.type === 'button' && menu.permission === seed.permission && menu.parentId === parentId
          )
        : existingMenus.find((menu) => menu.type === seed.type && menu.path === seed.path);

    if (existing) {
      idMap.set(seed.key, existing.id);
      continue;
    }

    const saved = await menuRepository.save(
      menuRepository.create({
        parentId,
        name: seed.name,
        type: seed.type,
        path: seed.path ?? '',
        component: seed.component ?? '',
        icon: seed.icon ?? '',
        permission: seed.permission ?? '',
        sort: seed.sort ?? 0,
        visible: seed.visible ?? 1,
        keepAlive: 1,
        status: 1,
        redirect: seed.redirect ?? '',
        remark: seed.remark ?? ''
      })
    );
    idMap.set(seed.key, saved.id);
    inserted += 1;
  }

  if (inserted > 0) {
    console.log(`• 已补充 ${inserted} 条缺失菜单/权限资源`);
  } else {
    console.log('• 菜单数据已是最新，无需补充');
  }
  return inserted;
}

/** 菜单变化后自增权限缓存版本，避免前端在缓存过期前拿不到新菜单 */
async function bumpPermissionVersion(): Promise<void> {
  const client = new Redis({
    host: process.env.REDIS_HOST ?? '127.0.0.1',
    port: Number(process.env.REDIS_PORT ?? 6379),
    password: process.env.REDIS_PASSWORD || undefined,
    db: Number(process.env.REDIS_DB ?? 0),
    lazyConnect: true,
    maxRetriesPerRequest: 1,
    retryStrategy: () => null
  });
  try {
    await client.connect();
    await client.incr('perm:version');
    console.log('• 已刷新权限缓存版本');
  } catch (error) {
    console.warn('• 刷新权限缓存版本失败（缓存将在 5 分钟内自动失效）：', (error as Error).message);
  } finally {
    client.disconnect();
  }
}

async function seedRoles(): Promise<{ superRole: SysRole; commonRole: SysRole }> {
  const roleRepository = AppDataSource.getRepository(SysRole);
  const menuRepository = AppDataSource.getRepository(SysMenu);
  const allMenus = await menuRepository.find();

  // super_admin 授权全部菜单；common 仅在首次（无任何授权）时给首页与个人中心
  let superRole = await roleRepository.findOne({
    where: { code: 'super_admin' },
    relations: { menus: true }
  });
  if (!superRole) {
    superRole = await roleRepository.save(
      roleRepository.create({
        name: '超级管理员',
        code: 'super_admin',
        sort: 1,
        status: 1,
        remark: '内置角色，拥有全部权限'
      })
    );
  }
  // 按 id 集合增量补齐：只比较数量会漏掉「删一个旧菜单 + 加一个新菜单」这类等量变更
  const superOwnedIds = new Set((superRole.menus ?? []).map((menu) => menu.id));
  const superMissing = allMenus.filter((menu) => !superOwnedIds.has(menu.id));
  if (superMissing.length > 0) {
    superRole.menus = [...(superRole.menus ?? []), ...superMissing];
    await roleRepository.save(superRole);
  }

  let commonRole = await roleRepository.findOne({
    where: { code: 'common' },
    relations: { menus: true }
  });
  if (!commonRole) {
    commonRole = await roleRepository.save(
      roleRepository.create({
        name: '普通用户',
        code: 'common',
        sort: 2,
        status: 1,
        remark: '仅可访问首页与个人中心'
      })
    );
  }
  // 普通角色至少保留首页、个人中心与头像上传权限；增量补齐，不覆盖已有额外授权
  const baselineMenus = allMenus.filter(
    (menu) => ['首页', '个人中心'].includes(menu.name) || menu.permission === 'system:file:upload'
  );
  const existingMenuIds = new Set((commonRole.menus ?? []).map((menu) => menu.id));
  const missingBaseline = baselineMenus.filter((menu) => !existingMenuIds.has(menu.id));
  if (missingBaseline.length > 0) {
    commonRole.menus = [...(commonRole.menus ?? []), ...missingBaseline];
    await roleRepository.save(commonRole);
  }

  console.log('• 角色数据就绪：super_admin / common');
  return { superRole, commonRole };
}

async function seedUsers(superRole: SysRole, commonRole: SysRole): Promise<void> {
  const userRepository = AppDataSource.getRepository(SysUser);
  const isProduction = process.env.NODE_ENV === 'production';
  // 初始密码可通过环境变量覆盖；已存在的账号不会被重置密码，避免覆盖线上修改
  const adminPassword = process.env.SEED_ADMIN_PASSWORD?.trim() ?? '';
  const demoPassword = process.env.SEED_DEMO_PASSWORD?.trim() || 'Demo@123456';

  const admin = await userRepository.findOne({ where: { username: 'admin' }, relations: { roles: true } });
  if (!admin) {
    if (!adminPassword) {
      if (isProduction) {
        throw new Error('生产环境首次初始化 admin 账号必须通过 SEED_ADMIN_PASSWORD 指定强密码');
      }
    }
    const initialAdminPassword = adminPassword || 'Admin@123456';
    if (isProduction && (initialAdminPassword === 'Admin@123456' || initialAdminPassword.length < 12)) {
      throw new Error('生产环境 SEED_ADMIN_PASSWORD 不能使用默认密码，且长度至少 12 位');
    }
    await userRepository.save(
      userRepository.create({
        username: 'admin',
        password: await hashPassword(initialAdminPassword),
        nickname: '超级管理员',
        email: 'admin@example.com',
        status: 1,
        remark: '内置管理员账号',
        roles: [superRole]
      })
    );
    console.log('• 已创建管理员账号 admin');
  } else if (!admin.roles?.length) {
    admin.roles = [superRole];
    await userRepository.save(admin);
  }

  // 生产环境不创建演示账号，避免弱口令 + 公开账号组合暴露
  if (isProduction) return;

  const demo = await userRepository.findOne({ where: { username: 'demo' }, relations: { roles: true } });
  if (!demo) {
    await userRepository.save(
      userRepository.create({
        username: 'demo',
        password: await hashPassword(demoPassword),
        nickname: '演示账号',
        email: 'demo@example.com',
        status: 1,
        remark: '用于验证最小权限效果',
        roles: [commonRole]
      })
    );
    console.log('• 已创建演示账号 demo');
  }
}

async function seedDictionaries(): Promise<void> {
  const typeRepository = AppDataSource.getRepository(SysDictType);
  const itemRepository = AppDataSource.getRepository(SysDictItem);

  const dictionaries = [
    {
      code: 'user_status',
      name: '用户状态',
      items: [
        { label: '启用', value: '1', tagType: 'success', sort: 1 },
        { label: '禁用', value: '0', tagType: 'danger', sort: 2 }
      ]
    },
    {
      code: 'job_status',
      name: '任务状态',
      items: [
        { label: '启用', value: '1', tagType: 'success', sort: 1 },
        { label: '停用', value: '0', tagType: 'info', sort: 2 }
      ]
    },
    {
      code: 'notice_type',
      name: '通知类型',
      items: [
        { label: '通知', value: 'notice', tagType: 'primary', sort: 1 },
        { label: '公告', value: 'announcement', tagType: 'warning', sort: 2 }
      ]
    }
  ];

  // 字典类型按 code 幂等；字典项仅在该类型下没有任何项时初始化，不覆盖已有项
  for (const dictionary of dictionaries) {
    let type = await typeRepository.findOne({ where: { code: dictionary.code } });
    if (!type) {
      type = await typeRepository.save(
        typeRepository.create({ name: dictionary.name, code: dictionary.code, status: 1 })
      );
    }
    const itemCount = await itemRepository.count({ where: { typeId: type.id } });
    if (itemCount === 0) {
      await itemRepository.save(
        dictionary.items.map((item) =>
          itemRepository.create({ ...item, typeId: type.id, status: 1, remark: '' })
        )
      );
    }
  }
  console.log(`• 字典数据就绪：${dictionaries.map((item) => item.code).join('、')}`);
}

async function seedConfigs(): Promise<void> {
  const repository = AppDataSource.getRepository(SysConfig);
  const configs = [
    {
      name: '站点名称',
      configKey: 'site.name',
      configValue: '通用中后台脚手架',
      remark: '显示在登录页与侧边栏'
    },
    { name: '站点描述', configKey: 'site.description', configValue: '开箱即用的中后台基础能力', remark: '' },
    { name: '备案信息', configKey: 'site.record_no', configValue: '京ICP备00000000号', remark: '页脚展示' }
  ];

  // 内置参数按 configKey 幂等，已存在则保留运行期修改过的值
  for (const config of configs) {
    const exists = await repository.exists({ where: { configKey: config.configKey } });
    if (!exists) {
      await repository.save(repository.create({ ...config, builtin: 1 }));
    }
  }
  console.log('• 系统参数就绪：site.name、site.description、site.record_no');
}

async function seedJobs(): Promise<void> {
  const repository = AppDataSource.getRepository(SysJob);
  // 与菜单一致：仅空表时初始化示例任务
  if ((await repository.count()) > 0) {
    console.log('• 定时任务已存在，跳过初始化');
    return;
  }

  const jobs = [
    {
      name: '清理操作日志',
      handler: 'clean-operation-log',
      cron: '0 0 3 * * *',
      params: JSON.stringify({ days: 90 }),
      status: 1,
      remark: '每天 03:00 清理 90 天前的操作日志'
    },
    {
      name: '清理登录日志',
      handler: 'clean-login-log',
      cron: '0 30 3 * * *',
      params: JSON.stringify({ days: 180 }),
      status: 1,
      remark: '每天 03:30 清理 180 天前的登录日志'
    },
    {
      name: '心跳检测',
      handler: 'heartbeat',
      cron: '0 */10 * * * *',
      params: '{}',
      status: 0,
      remark: '示例任务，默认停用'
    }
  ];

  await repository.save(jobs.map((job) => repository.create(job)));
  console.log(`• 已初始化 ${jobs.length} 个定时任务`);
}

async function main(): Promise<void> {
  console.log('开始初始化数据库…');
  try {
    await AppDataSource.initialize();
    // 仅显式开启 DB_SYNCHRONIZE=true/1 时补表，与应用配置默认 false 保持一致；生产依赖迁移
    if (process.env.DB_SYNCHRONIZE === 'true' || process.env.DB_SYNCHRONIZE === '1') {
      await AppDataSource.synchronize();
    }

    // 顺序有依赖：先初始化菜单，再建角色并授权，最后创建关联角色的用户
    const insertedMenus = await seedMenus();
    const { superRole, commonRole } = await seedRoles();
    await seedUsers(superRole, commonRole);
    await seedDictionaries();
    await seedConfigs();
    await seedJobs();
    if (insertedMenus > 0) await bumpPermissionVersion();

    console.log('数据库初始化完成。');
  } finally {
    // 失败时也要释放连接池，否则进程会挂住不退出
    if (AppDataSource.isInitialized) await AppDataSource.destroy();
  }
}

main().catch((error: Error) => {
  console.error('数据库初始化失败：', error);
  process.exitCode = 1;
});
