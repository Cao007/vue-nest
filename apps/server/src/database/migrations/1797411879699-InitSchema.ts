/**
 * 初始化表结构迁移（由 migration:generate 基于实体生成）。
 * 生产环境 DB_SYNCHRONIZE=false，通过 migration:run 应用；不要手工修改已有迁移，结构变更请生成新迁移。
 */
import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitSchema1797411879699 implements MigrationInterface {
  name = 'InitSchema1797411879699';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE \`sys_config\` (\`id\` int UNSIGNED NOT NULL AUTO_INCREMENT, \`created_at\` datetime(6) NOT NULL COMMENT '创建时间' DEFAULT CURRENT_TIMESTAMP(6), \`updated_at\` datetime(6) NOT NULL COMMENT '更新时间' DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6), \`name\` varchar(64) NOT NULL COMMENT '参数名称', \`config_key\` varchar(64) NOT NULL COMMENT '参数键', \`configValue\` text NOT NULL COMMENT '参数值', \`builtin\` tinyint NOT NULL COMMENT '是否内置：1 内置（不可删除）' DEFAULT '0', \`remark\` varchar(255) NOT NULL COMMENT '备注' DEFAULT '', UNIQUE INDEX \`IDX_018d62dc9e7496d36994292299\` (\`config_key\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`
    );
    await queryRunner.query(
      `CREATE TABLE \`sys_dict_item\` (\`id\` int UNSIGNED NOT NULL AUTO_INCREMENT, \`created_at\` datetime(6) NOT NULL COMMENT '创建时间' DEFAULT CURRENT_TIMESTAMP(6), \`updated_at\` datetime(6) NOT NULL COMMENT '更新时间' DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6), \`type_id\` int UNSIGNED NOT NULL COMMENT '所属字典类型 ID', \`label\` varchar(64) NOT NULL COMMENT '展示文本', \`value\` varchar(64) NOT NULL COMMENT '存储值', \`sort\` int NOT NULL COMMENT '排序' DEFAULT '0', \`status\` tinyint NOT NULL COMMENT '状态：1 启用 0 禁用' DEFAULT '1', \`tag_type\` varchar(16) NOT NULL COMMENT '标签颜色：success/warning/danger/info/primary' DEFAULT '', \`remark\` varchar(255) NOT NULL COMMENT '备注' DEFAULT '', INDEX \`IDX_d68ea74fcb041c8cfd1fd65984\` (\`type_id\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`
    );
    await queryRunner.query(
      `CREATE TABLE \`sys_dict_type\` (\`id\` int UNSIGNED NOT NULL AUTO_INCREMENT, \`created_at\` datetime(6) NOT NULL COMMENT '创建时间' DEFAULT CURRENT_TIMESTAMP(6), \`updated_at\` datetime(6) NOT NULL COMMENT '更新时间' DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6), \`name\` varchar(64) NOT NULL COMMENT '字典名称', \`code\` varchar(64) NOT NULL COMMENT '字典编码，前端按此取值', \`status\` tinyint NOT NULL COMMENT '状态：1 启用 0 禁用' DEFAULT '1', \`remark\` varchar(255) NOT NULL COMMENT '备注' DEFAULT '', UNIQUE INDEX \`IDX_74d0045ff7fab9f67adc0b1bda\` (\`code\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`
    );
    await queryRunner.query(
      `CREATE TABLE \`sys_job\` (\`id\` int UNSIGNED NOT NULL AUTO_INCREMENT, \`created_at\` datetime(6) NOT NULL COMMENT '创建时间' DEFAULT CURRENT_TIMESTAMP(6), \`updated_at\` datetime(6) NOT NULL COMMENT '更新时间' DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6), \`name\` varchar(64) NOT NULL COMMENT '任务名称', \`handler\` varchar(64) NOT NULL COMMENT '任务处理器标识', \`cron\` varchar(64) NOT NULL COMMENT 'Cron 表达式（秒 分 时 日 月 周）' DEFAULT '0 0 2 * * *', \`params\` varchar(500) NOT NULL COMMENT '任务参数（JSON 字符串）' DEFAULT '', \`status\` tinyint NOT NULL COMMENT '状态：1 启用 0 停用' DEFAULT '1', \`remark\` varchar(255) NOT NULL COMMENT '备注' DEFAULT '', \`last_run_at\` datetime NULL COMMENT '最近执行时间', \`run_count\` int NOT NULL COMMENT '累计执行次数' DEFAULT '0', PRIMARY KEY (\`id\`)) ENGINE=InnoDB`
    );
    await queryRunner.query(
      `CREATE TABLE \`sys_login_log\` (\`id\` int UNSIGNED NOT NULL AUTO_INCREMENT, \`created_at\` datetime(6) NOT NULL COMMENT '创建时间' DEFAULT CURRENT_TIMESTAMP(6), \`updated_at\` datetime(6) NOT NULL COMMENT '更新时间' DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6), \`username\` varchar(32) NOT NULL COMMENT '登录账号' DEFAULT '', \`ip\` varchar(64) NOT NULL COMMENT '客户端 IP' DEFAULT '', \`user_agent\` varchar(500) NOT NULL COMMENT 'User-Agent' DEFAULT '', \`status\` tinyint NOT NULL COMMENT '状态：1 成功 0 失败' DEFAULT '1', \`message\` varchar(255) NOT NULL COMMENT '提示信息' DEFAULT '', INDEX \`IDX_4ff20cf23837b52780c852029b\` (\`username\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`
    );
    await queryRunner.query(
      `CREATE TABLE \`sys_operation_log\` (\`id\` int UNSIGNED NOT NULL AUTO_INCREMENT, \`created_at\` datetime(6) NOT NULL COMMENT '创建时间' DEFAULT CURRENT_TIMESTAMP(6), \`updated_at\` datetime(6) NOT NULL COMMENT '更新时间' DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6), \`user_id\` int UNSIGNED NOT NULL COMMENT '操作人 ID' DEFAULT '0', \`username\` varchar(32) NOT NULL COMMENT '操作人账号' DEFAULT '', \`module\` varchar(64) NOT NULL COMMENT '业务模块' DEFAULT '', \`action\` varchar(64) NOT NULL COMMENT '操作动作' DEFAULT '', \`method\` varchar(8) NOT NULL COMMENT 'HTTP 方法' DEFAULT '', \`path\` varchar(255) NOT NULL COMMENT '请求路径' DEFAULT '', \`ip\` varchar(64) NOT NULL COMMENT '客户端 IP' DEFAULT '', \`user_agent\` varchar(500) NOT NULL COMMENT 'User-Agent' DEFAULT '', \`params\` text NULL COMMENT '请求参数（已脱敏）', \`status\` tinyint NOT NULL COMMENT '状态：1 成功 0 失败' DEFAULT '1', \`error_msg\` varchar(1000) NOT NULL COMMENT '错误信息' DEFAULT '', \`duration\` int NOT NULL COMMENT '耗时（毫秒）' DEFAULT '0', INDEX \`IDX_fab1f687eb318cce2a0b80ae31\` (\`user_id\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`
    );
    await queryRunner.query(
      `CREATE TABLE \`sys_menu\` (\`id\` int UNSIGNED NOT NULL AUTO_INCREMENT, \`created_at\` datetime(6) NOT NULL COMMENT '创建时间' DEFAULT CURRENT_TIMESTAMP(6), \`updated_at\` datetime(6) NOT NULL COMMENT '更新时间' DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6), \`parent_id\` int UNSIGNED NOT NULL COMMENT '父级 ID，0 表示根' DEFAULT '0', \`name\` varchar(32) NOT NULL COMMENT '菜单名称', \`type\` varchar(16) NOT NULL COMMENT '类型：dir/menu/button' DEFAULT 'menu', \`path\` varchar(128) NOT NULL COMMENT '路由路径' DEFAULT '', \`component\` varchar(128) NOT NULL COMMENT '前端组件路径，如 system/user/index' DEFAULT '', \`icon\` varchar(64) NOT NULL COMMENT '图标名（Element Plus 图标）' DEFAULT '', \`permission\` varchar(64) NOT NULL COMMENT '权限标识，如 system:user:create' DEFAULT '', \`sort\` int NOT NULL COMMENT '排序，越小越靠前' DEFAULT '0', \`visible\` tinyint NOT NULL COMMENT '是否在侧边栏显示：1 显示 0 隐藏' DEFAULT '1', \`keep_alive\` tinyint NOT NULL COMMENT '是否缓存页面：1 是 0 否' DEFAULT '1', \`status\` tinyint NOT NULL COMMENT '状态：1 启用 0 禁用' DEFAULT '1', \`redirect\` varchar(128) NOT NULL COMMENT '重定向地址' DEFAULT '', \`remark\` varchar(255) NOT NULL COMMENT '备注' DEFAULT '', INDEX \`IDX_7cef4adcf9b01b2c6f14d52b0f\` (\`parent_id\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`
    );
    await queryRunner.query(
      `CREATE TABLE \`sys_user\` (\`id\` int UNSIGNED NOT NULL AUTO_INCREMENT, \`created_at\` datetime(6) NOT NULL COMMENT '创建时间' DEFAULT CURRENT_TIMESTAMP(6), \`updated_at\` datetime(6) NOT NULL COMMENT '更新时间' DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6), \`username\` varchar(32) NOT NULL COMMENT '登录账号', \`password\` varchar(200) NOT NULL COMMENT '密码散列（scrypt）', \`nickname\` varchar(32) NOT NULL COMMENT '昵称' DEFAULT '', \`email\` varchar(64) NOT NULL COMMENT '邮箱' DEFAULT '', \`phone\` varchar(20) NOT NULL COMMENT '手机号' DEFAULT '', \`avatar\` varchar(255) NOT NULL COMMENT '头像地址' DEFAULT '', \`status\` tinyint NOT NULL COMMENT '状态：1 启用 0 禁用' DEFAULT '1', \`last_login_at\` datetime NULL COMMENT '最后登录时间', \`last_login_ip\` varchar(64) NOT NULL COMMENT '最后登录 IP' DEFAULT '', \`remark\` varchar(255) NOT NULL COMMENT '备注' DEFAULT '', UNIQUE INDEX \`IDX_9e7164b2f1ea1348bc0eb0a7da\` (\`username\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`
    );
    await queryRunner.query(
      `CREATE TABLE \`sys_role\` (\`id\` int UNSIGNED NOT NULL AUTO_INCREMENT, \`created_at\` datetime(6) NOT NULL COMMENT '创建时间' DEFAULT CURRENT_TIMESTAMP(6), \`updated_at\` datetime(6) NOT NULL COMMENT '更新时间' DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6), \`name\` varchar(32) NOT NULL COMMENT '角色名称', \`code\` varchar(64) NOT NULL COMMENT '角色编码', \`sort\` int NOT NULL COMMENT '排序，越小越靠前' DEFAULT '0', \`status\` tinyint NOT NULL COMMENT '状态：1 启用 0 禁用' DEFAULT '1', \`remark\` varchar(255) NOT NULL COMMENT '备注' DEFAULT '', UNIQUE INDEX \`IDX_cf51756dc07761fea6b351e061\` (\`code\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`
    );
    await queryRunner.query(
      `CREATE TABLE \`sys_user_role\` (\`user_id\` int UNSIGNED NOT NULL, \`role_id\` int UNSIGNED NOT NULL, INDEX \`IDX_71b4edf9aedbd3e5707156e80a\` (\`user_id\`), INDEX \`IDX_e8300bfcf561ed417f5f02c677\` (\`role_id\`), PRIMARY KEY (\`user_id\`, \`role_id\`)) ENGINE=InnoDB`
    );
    await queryRunner.query(
      `CREATE TABLE \`sys_role_menu\` (\`role_id\` int UNSIGNED NOT NULL, \`menu_id\` int UNSIGNED NOT NULL, INDEX \`IDX_b65fa84413c357d7282153b4a8\` (\`role_id\`), INDEX \`IDX_543ffcaa38d767909d9022f252\` (\`menu_id\`), PRIMARY KEY (\`role_id\`, \`menu_id\`)) ENGINE=InnoDB`
    );
    await queryRunner.query(
      `ALTER TABLE \`sys_user_role\` ADD CONSTRAINT \`FK_71b4edf9aedbd3e5707156e80a2\` FOREIGN KEY (\`user_id\`) REFERENCES \`sys_user\`(\`id\`) ON DELETE CASCADE ON UPDATE CASCADE`
    );
    await queryRunner.query(
      `ALTER TABLE \`sys_user_role\` ADD CONSTRAINT \`FK_e8300bfcf561ed417f5f02c6776\` FOREIGN KEY (\`role_id\`) REFERENCES \`sys_role\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`
    );
    await queryRunner.query(
      `ALTER TABLE \`sys_role_menu\` ADD CONSTRAINT \`FK_b65fa84413c357d7282153b4a88\` FOREIGN KEY (\`role_id\`) REFERENCES \`sys_role\`(\`id\`) ON DELETE CASCADE ON UPDATE CASCADE`
    );
    await queryRunner.query(
      `ALTER TABLE \`sys_role_menu\` ADD CONSTRAINT \`FK_543ffcaa38d767909d9022f2522\` FOREIGN KEY (\`menu_id\`) REFERENCES \`sys_menu\`(\`id\`) ON DELETE CASCADE ON UPDATE CASCADE`
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE \`sys_role_menu\` DROP FOREIGN KEY \`FK_543ffcaa38d767909d9022f2522\``
    );
    await queryRunner.query(
      `ALTER TABLE \`sys_role_menu\` DROP FOREIGN KEY \`FK_b65fa84413c357d7282153b4a88\``
    );
    await queryRunner.query(
      `ALTER TABLE \`sys_user_role\` DROP FOREIGN KEY \`FK_e8300bfcf561ed417f5f02c6776\``
    );
    await queryRunner.query(
      `ALTER TABLE \`sys_user_role\` DROP FOREIGN KEY \`FK_71b4edf9aedbd3e5707156e80a2\``
    );
    await queryRunner.query(`DROP INDEX \`IDX_543ffcaa38d767909d9022f252\` ON \`sys_role_menu\``);
    await queryRunner.query(`DROP INDEX \`IDX_b65fa84413c357d7282153b4a8\` ON \`sys_role_menu\``);
    await queryRunner.query(`DROP TABLE \`sys_role_menu\``);
    await queryRunner.query(`DROP INDEX \`IDX_e8300bfcf561ed417f5f02c677\` ON \`sys_user_role\``);
    await queryRunner.query(`DROP INDEX \`IDX_71b4edf9aedbd3e5707156e80a\` ON \`sys_user_role\``);
    await queryRunner.query(`DROP TABLE \`sys_user_role\``);
    await queryRunner.query(`DROP INDEX \`IDX_cf51756dc07761fea6b351e061\` ON \`sys_role\``);
    await queryRunner.query(`DROP TABLE \`sys_role\``);
    await queryRunner.query(`DROP INDEX \`IDX_9e7164b2f1ea1348bc0eb0a7da\` ON \`sys_user\``);
    await queryRunner.query(`DROP TABLE \`sys_user\``);
    await queryRunner.query(`DROP INDEX \`IDX_7cef4adcf9b01b2c6f14d52b0f\` ON \`sys_menu\``);
    await queryRunner.query(`DROP TABLE \`sys_menu\``);
    await queryRunner.query(`DROP INDEX \`IDX_fab1f687eb318cce2a0b80ae31\` ON \`sys_operation_log\``);
    await queryRunner.query(`DROP TABLE \`sys_operation_log\``);
    await queryRunner.query(`DROP INDEX \`IDX_4ff20cf23837b52780c852029b\` ON \`sys_login_log\``);
    await queryRunner.query(`DROP TABLE \`sys_login_log\``);
    await queryRunner.query(`DROP TABLE \`sys_job\``);
    await queryRunner.query(`DROP INDEX \`IDX_74d0045ff7fab9f67adc0b1bda\` ON \`sys_dict_type\``);
    await queryRunner.query(`DROP TABLE \`sys_dict_type\``);
    await queryRunner.query(`DROP INDEX \`IDX_d68ea74fcb041c8cfd1fd65984\` ON \`sys_dict_item\``);
    await queryRunner.query(`DROP TABLE \`sys_dict_item\``);
    await queryRunner.query(`DROP INDEX \`IDX_018d62dc9e7496d36994292299\` ON \`sys_config\``);
    await queryRunner.query(`DROP TABLE \`sys_config\``);
  }
}
